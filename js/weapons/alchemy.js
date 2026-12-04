// Alchemy potions (weapon 7): thrown potion basic attack, healing, stun and war potions.
// Times in seconds (x TS when used); ability damage = abilityDmg(damage, ap) at the skill's level.
// Potion kinds: 0 basic, 1 healing, 2 stun, 3 war.
const POTION_COLORS = [0xb060ff, 0x50e070, 0xffe040, 0xff5040]; // by kind: purple, green, yellow, red
const PTL = []; // potions in flight
const HEALING_CLOUDS = []; // healing clouds (host/solo only)
const PSM = []; // smoke visuals (everyone)
// War potion row (ALC.war at the level of the potion that buffed P: the thrower's).
const warRow = () => lvAt(ALC.war, P.warL);
// War potion damage cut (weaker in the arena).
const warDamageCut = () => (ARENA.on ? lvAt(ARENA_SETTINGS, P.warL).potionWarReduction : warRow().cut);
// War potion buff on the acting player's attack speed and basic attack damage.
const warAttackSpeed = () => (P.warT > 0 ? 1 + warRow().as : 1);
const atkDmg = () => P.dmg * (P.warT > 0 ? 1 + warRow().dmg : 1);
// War potion shield and move speed (fraction) at pl's AP; warPotionRow = ALC.war at the skill's level. Shared with the tooltip.
const potShield = (warPotionRow, pl = P) => (warPotionRow.shield + apAdd(warPotionRow.shieldAp, pl)) * arHeal();
const potSpeed = (warPotionRow, pl = P) => warPotionRow.ms + apAdd(warPotionRow.msAp, pl);
// Movement speed the war potion is giving pl right now (fixed when it hit).
const potMsOf = (pl) => (pl.warT > 0 ? pl.potMs || 0 : 0);
// Passive: each basic/stun potion hit stacks a multiplicative slow (no cap) and refreshes the timer.
const alcStk = (enemy) => (enemy.alcT > 0 ? Math.pow(1 - ALC.passive.slow, enemy.alcN) : 1);
const alcLvl = (enemy) => (enemy.alcT > 0 ? Math.min(15, enemy.alcN | 0) : 0);
// At ALC.passive.dotStacks stacks: dotDamage + dotAp x thrower AP every dotTick s (AP and owner saved on apply).
function alcApply(enemy, stackCount) {
  enemy.alcN = (enemy.alcT > 0 ? enemy.alcN || 0 : 0) + stackCount;
  enemy.alcT = ALC.passive.dur * TS;
  enemy.alcAp = P.ap || 0;
  enemy.alcOw = P;
}
// Enemy timer of the passive: expires the stacks and applies the damage over time at full stacks.
function alcStatus(enemy, dt) {
  if (enemy.alcT > 0) {
    enemy.alcT -= dt;
    if (enemy.alcT <= 0) {
      enemy.alcN = 0;
      enemy.alcD = 0;
      return;
    }
    if (enemy.alcN >= ALC.passive.dotStacks) {
      enemy.alcD = (enemy.alcD || 0) + dt;
      const tickInterval = ALC.passive.dotTick * TS;
      while (enemy.alcD >= tickInterval && !enemy.dead) {
        enemy.alcD -= tickInterval;
        tmRun('b', enemy.alcOw, () =>
          hurt(enemy, (ALC.passive.dotDamage + (enemy.alcAp || 0) * ALC.passive.dotAp) * ALC.passive.dotTick, false, 1)
        );
      }
    } else {
      enemy.alcD = 0;
    }
  }
}
// Builds the potion mesh of `kind` at (x, y, z); skill potions are 30% bigger.
function potionMesh(kind, x, y, z) {
  const group = new THREE.Group();
  const scale = kind ? 1.3 : 1;
  group.add(
    mesh(geo('Sphere', 0.24, 8, 6), 0, 0, 0, 0, MB(POTION_COLORS[kind])),
    mesh(geo('Cylinder', 0.08, 0.08, 0.2, 6), 0xd8f0ff, 0, 0.28, 0),
    mesh(geo('Cylinder', 0.095, 0.095, 0.09, 6), 0x8a5a2a, 0, 0.41, 0)
  );
  group.scale.setScalar(scale);
  group.position.set(x, y, z);
  return group;
}
// Lobs a potion of `kind` to the cursor; it flies over enemies and breaks where it lands. `value` is its damage/pct/duration.
function throwPotion(kind, value) {
  const target = aimClamp(ALC.rng, ALC.min);
  const startX = P.p.x;
  const startZ = P.p.z;
  const potionObject = potionMesh(kind, startX, 1.6, startZ);
  const distance = Math.hypot(target.x - startX, target.z - startZ);
  S.add(potionObject);
  PTL.push({
    m: potionObject,
    k: kind,
    d: value,
    lv: kind ? skLv(kind - 1) : 1,
    fx: startX,
    fz: startZ,
    tx: target.x,
    tz: target.z,
    t: 0,
    dur: Math.max(0.3, distance / ALC.sp),
    h: 1 + distance * 0.18,
    ow: P,
  });
}
// Basic attack: throws a basic potion.
function alcAttack() {
  throwPotion(0, atkDmg());
  SFX.flask();
}
// Casts skill `skillIndex` (0 healing, 1 stun, 2 war potion) for P.
function alcSkill(skillIndex) {
  const potionRow = nv([ALC.heal, ALC.stun, ALC.war][skillIndex], skillIndex);
  let potionValue = potionRow.dur;
  if (skillIndex == 0) {
    potionValue = potionRow.pct;
  } else if (skillIndex == 1) {
    potionValue = abilityDmg(potionRow.damage, potionRow.ap) * skillDmgMult();
  }
  throwPotion(skillIndex + 1, potionValue);
}
// Runs as the thrower (P) when the potion lands.
function potionBreak(potion) {
  const { tx: x, tz: z, k: kind } = potion;
  const potionRow = lvAt([ALC.basic, ALC.heal, ALC.stun, ALC.war][kind], potion.lv);
  const radius = potionRow.r;
  const groundPoint = V(x, 0, z);
  ring(x, z, radius, POTION_COLORS[kind]);
  V_('flask', x, z, radius, kind);
  burst(groundPoint, POTION_COLORS[kind], kind ? 20 : 10);
  SFX.shatter();
  if (kind == 0) {
    eachE(
      x,
      z,
      radius,
      (enemy) => {
        const crit = Math.random() < CHARACTER.crit;
        basicHurt(enemy, potion.d * rnd(0.85, 1.15) * (crit ? CHARACTER.critMult : 1), crit);
        alcApply(enemy, 1);
      },
      true
    );
  }
  if (kind == 1) {
    const cloudDuration = potionRow.dur * TS;
    HEALING_CLOUDS.push({
      x,
      z,
      r: radius,
      t: cloudDuration,
      iv: potionRow.tick * TS,
      nx: potionRow.tick * TS,
      n: Math.round(potionRow.dur / potionRow.tick),
      pct: potion.d,
      flat: apAdd(potionRow.apHeal),
      ow: P,
    });
    smokeFx(x, z, radius, cloudDuration);
    emit('smoke', [x, z, radius, cloudDuration]);
  }
  if (kind == 2) {
    eachE(
      x,
      z,
      radius,
      (enemy) => {
        if (!enemy.t.crate) {
          enemy.stun = Math.max(enemy.stun || 0, potionRow.dur * TS);
          enemy.dz = enemy.stun;
          enemy.ap = 0;
          burst(enemy.g.position, 0xfff6a0, 4);
        }
        hurt(enemy, potion.d * rnd(0.95, 1.05), false);
        alcApply(enemy, ALC.passive.stunStacks);
      },
      true
    );
  }
  if (kind == 3) {
    const shieldPoints = potShield(potionRow);
    const speedBonus = potSpeed(potionRow);
    for (const pl of PL) {
      if (pl.down || !ally(pl, P) || Math.hypot(pl.p.x - x, pl.p.z - z) > radius + PCR) {
        continue;
      }
      pl.warT = potion.d * TS;
      pl.warD = pl.warT;
      pl.warL = potion.lv;
      pl.potSh = shieldPoints;
      pl.potMs = speedBonus;
      tmShield(P, shieldPoints, 's2');
      V_('potcast', PL.indexOf(pl));
      burst(pl.p, 0xff5040, 12);
      pop(pl.p, lk('fx.war_potion_shield', [Math.round(shieldPoints)]), '#ff7a60');
    }
  }
}
// Host/solo: moves potions in flight (breaking them on landing) and pulses the healing clouds.
function alcTick(dt) {
  for (let potionIndex = PTL.length - 1; potionIndex >= 0; potionIndex--) {
    const potion = PTL[potionIndex];
    potion.t += dt;
    const progress = Math.min(1, potion.t / potion.dur);
    potion.m.position.set(
      potion.fx + (potion.tx - potion.fx) * progress,
      1.6 - 1.4 * progress + Math.sin(progress * PI) * potion.h,
      potion.fz + (potion.tz - potion.fz) * progress
    );
    potion.m.rotation.x += dt * 9;
    if (progress >= 1) {
      PTL.splice(potionIndex, 1);
      kill(potion.m);
      withPS(potion.ow, potion.k ? 's' + (potion.k - 1) : 'b', () => potionBreak(potion));
    }
  }
  for (let cloudIndex = HEALING_CLOUDS.length - 1; cloudIndex >= 0; cloudIndex--) {
    const cloud = HEALING_CLOUDS[cloudIndex];
    cloud.t -= dt;
    cloud.nx -= dt;
    while (cloud.nx <= 1e-6 && cloud.n > 0) {
      cloud.n--;
      cloud.nx += cloud.iv;
      if (state != 'over') {
        for (const pl of PL) {
          if (pl.down || !ally(pl, cloud.ow) || Math.hypot(pl.p.x - cloud.x, pl.p.z - cloud.z) > cloud.r + PCR) {
            continue;
          }
          const healAmount = Math.min((pl.max * cloud.pct + cloud.flat) * arHeal(), pl.max - pl.hp);
          if (healAmount > 0) {
            pl.hp += healAmount;
            tmHealed(pl, healAmount, 's0', cloud.ow);
          }
        }
      }
    }
    if (cloud.n <= 0) {
      HEALING_CLOUDS.splice(cloudIndex, 1);
    }
  }
}
// Healing smoke, replayed by guests from the 'smoke' event.
function smokeFx(x, z, radius, duration) {
  PSM.push({ m: marker(x, z, radius, 0.2, 0x50e070, 0.7, 0.18), x, z, r: radius, t: duration, acc: 0 });
}
// Per frame: emits smoke bubbles inside each cloud and removes the finished ones.
function smokeTick(dt) {
  for (let smokeIndex = PSM.length - 1; smokeIndex >= 0; smokeIndex--) {
    const smoke = PSM[smokeIndex];
    smoke.t -= dt;
    smoke.acc += (dt / TS) * 40;
    while (smoke.acc >= 1) {
      smoke.acc--;
      const angle = rnd(0, PI * 2);
      const distance = smoke.r * Math.sqrt(Math.random());
      BUBBLES.add(
        particle(
          smoke.x + Math.cos(angle) * distance,
          rnd(0.1, 0.7),
          smoke.z + Math.sin(angle) * distance,
          Math.random() < 0.5 ? 0x6fe08a : 0xb8ffc8,
          { size: rnd(0.18, 0.42), vy: rnd(0.3, 0.9) / TS, grav: 0, fade: 1 / TS }
        )
      );
    }
    if (smoke.t <= 0) {
      kill(smoke.m);
      PSM.splice(smokeIndex, 1);
    }
  }
}
// Arena reset: removes potions, smoke and shield bubbles and clears the war potion shields.
function alcReset() {
  for (const potion of PTL) {
    kill(potion.m);
  }
  for (const smoke of PSM) {
    kill(smoke.m);
  }
  PTL.length = 0;
  HEALING_CLOUDS.length = 0;
  PSM.length = 0;
  for (const pl of PL) {
    pl.potSh = 0;
  }
  for (const bubble of POTION_BUBBLES.values()) {
    kill(bubble);
  }
  POTION_BUBBLES.clear();
}
// --- War potion shield visuals (host and guests): red and grey bubble with balls sprouting from the holder. ---
const POTION_BUBBLES = new Map(); // player -> shield bubble mesh
const POTION_BUBBLE_RADIUS = 1.32;
const POTION_BALL_COLORS = [0xff2818, 0xd01008, 0x9a9ea8, 0xd8dce4];
// Sprays `count` small balls up and out from position `position`; `speedScale` scales their speed.
function potBalls(position, count, speedScale) {
  for (let ballIndex = 0; ballIndex < count; ballIndex++) {
    const angle = rnd(0, PI * 2);
    const outSpeed = rnd(0.8, 2.4) * speedScale;
    const life = rnd(0.6, 0.95);
    WARBALLS.add(
      particle(
        position.x + Math.cos(angle) * 0.25,
        rnd(0.7, 1.7),
        position.z + Math.sin(angle) * 0.25,
        POTION_BALL_COLORS[(Math.random() * POTION_BALL_COLORS.length) | 0],
        {
          size: rnd(0.1, 0.18),
          vx: (Math.cos(angle) * outSpeed) / TS,
          vz: (Math.sin(angle) * outSpeed) / TS,
          vy: (rnd(2.5, 5) * speedScale) / TS,
          grav: 13 / (TS * TS),
          fade: 1 / TS,
          life,
          life0: life,
        }
      )
    );
  }
}
// Builds the war potion bubble: two translucent shells and three turning bands.
function potBubbleMesh() {
  const group = new THREE.Group();
  const makeShell = (radius, color, opacity) =>
    mesh(geo('Sphere', radius, 24, 16), 0, 0, 0, 0, fx(color, opacity, { depthWrite: false, side: 0 }));
  group.add(makeShell(1, 0xe02818, 0.2), makeShell(1.05, 0xa8acb8, 0.12));
  // Three grey and red bands turning around the bubble.
  const bands = new THREE.Group();
  [
    [0xc8ccd4, PI / 2, 0],
    [0xff3828, 0.5, 0.6],
    [0x8a8e98, -0.7, -0.4],
  ].forEach(([bandColor, rotationX, rotationZ]) => {
    const band = mesh(geo('Torus', 1.04, 0.025, 5, 40), 0, 0, 0, 0, fx(bandColor, 0.6, { depthWrite: false }));
    band.rotation.set(rotationX, 0, rotationZ);
    bands.add(band);
  });
  group.add(bands);
  group.userData.bands = bands;
  S.add(group);
  return group;
}
// Per frame: shows/animates the war potion bubble of every shielded player and pops it when the shield is gone.
function potBubbleTick(dtGame) {
  const dt = dtGame / TS;
  for (const pl of PL) {
    let bubble = POTION_BUBBLES.get(pl);
    const isShielded = pl.potSh > 0 && !pl.down && !pl.gone && state != 'menu';
    if (!isShielded) {
      if (bubble) {
        if (!pl.down && !pl.gone) {
          potBalls(pl.p, 18, 1.4);
        }
        kill(bubble);
        POTION_BUBBLES.delete(pl);
      }
      continue;
    }
    if (!bubble) {
      bubble = potBubbleMesh();
      POTION_BUBBLES.set(pl, bubble);
    }
    const position = pl.p;
    const seconds = T / TS;
    bubble.visible = pl.g.visible && !stlHidden(pl);
    if (!bubble.visible) {
      continue;
    }
    bubble.position.set(position.x, 1.2, position.z);
    bubble.scale.setScalar(POTION_BUBBLE_RADIUS * (1 + Math.sin(seconds * 6) * 0.035));
    bubble.userData.bands.rotation.y = seconds * 1.8;
    for (let ballCount = Math.floor(16 * dt + Math.random()); ballCount > 0; ballCount--) {
      potBalls(position, 1, 1.35);
    }
  }
  for (const [pl, bubble] of POTION_BUBBLES) {
    if (!PL.includes(pl)) {
      kill(bubble);
      POTION_BUBBLES.delete(pl);
    }
  }
}
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  potcast(playerIndex) {
    onPl(playerIndex, (position) => {
      potBalls(position, 34, 1.5);
      decal('wave', position.x, position.z, 2.4, 0xff3828, { from: 0.2, life: 0.45, follow: position });
      glow(position.x, 1.2, position.z, 0xff5040, { size: 3, life: 0.25 });
    });
  },
});
classHooks({ tick: alcTick, fxTick: smokeTick, reset: alcReset });
// skill(i) throws potion i; pose: cast animation per skill.
defClass(7, { skill: alcSkill, pose: ['raise', 'raise', 'raise'] });
// Movement speed multiplier from the war potion.
defSpeed((pl) => 1 + potMsOf(pl));
// Damage taken multiplier while under the war potion.
defDamage({ in: () => (P.warT > 0 ? 1 - warDamageCut() : 1) });
defShield(numShield('potSh', { order: 6, color: '#ff9a8a', vfx: 2 }));
defStatus({
  fields: { alcT: 0, alcN: 0 },
  holds: ['alcT'],
  onClear: (e) => {
    e.alcN = 0;
  },
  tick: alcStatus,
  mul: alcStk,
});
// Basic attack: thrown potion; attack speed bonus from the war potion.
defClass(7, { attack: alcAttack });
defAttackSpeed(() => warAttackSpeed());
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(7, {
  tips: ({ ALC, ARENA_SETTINGS, D, sk, f, apx }) => [
    [
      tl('skill.healing_potion'),
      tl('skill.throws_a_potion_at_the_cursor', [
        ALC.rng,
        ALC.heal.r,
        rt(ALC.heal.dur),
        Math.round(ALC.heal.dur / ALC.heal.tick),
        f(ALC.heal.pct * 100 * arHeal()),
        apx(ALC.heal.apHeal, arHeal()),
        rt(ALC.heal.tick),
      ]),
    ],
    [
      tl('skill.stun_potion'),
      tl('skill.throws_a_potion_at_the_cursor_2', [
        ALC.rng,
        rt(ALC.stun.dur),
        ALC.stun.r,
        nr(D(ALC.stun.damage, ALC.stun.ap) * sk),
        apTxt(ALC.stun.ap * sk),
        nr(ARENA_SETTINGS.controls * 100),
        ALC.passive.stunStacks,
      ]),
    ],
    [
      tl('skill.war_potion'),
      tl('skill.throws_a_potion_at_the_cursor_3', [
        ALC.rng,
        ALC.war.r,
        nr((ARENA.on ? ARENA_SETTINGS.potionWarReduction : ALC.war.cut) * 100),
        nr(ALC.war.as * 100),
        nr(ALC.war.dmg * 100),
        rt(ALC.war.dur),
        nr(potShield(ALC.war)),
        apTxt(ALC.war.shieldAp * arHeal()),
        dec(potSpeed(ALC.war) * 100),
        apTxt(ALC.war.msAp * 100),
      ]),
    ],
  ],
});
defClass(7, {
  basicTip: () =>
    tl('levelup.throws_a_potion_that_flies_slowly', [
      ALC.min,
      ALC.rng,
      String(ALC.basic.r).replace('.', I18N.dec),
      String(ALC.passive.slow * 100).replace('.', I18N.dec),
      ALC.passive.dur,
      ALC.passive.stunStacks,
    ]),
});
defClass(7, { weaponName: 'levelup.alchemy_potions' });

// Aim preview: each potion lands on a ground circle of its own radius.
function alchemyAimSpec(skillIndex) {
  const potion = [ALC.heal, ALC.stun, ALC.war][skillIndex];
  return { def: ALC.def, max: ALC.rng, r: nv(potion, skillIndex).r, c: POTION_COLORS[skillIndex + 1] };
}

// Aim spec of the basic attack (a thrown potion that lands at the cursor); used by the touch controls.
function alchemyBasicAimSpec() {
  return { min: ALC.min, max: ALC.rng, r: lvAt(ALC.basic, 1).r, c: POTION_COLORS[0] };
}

defClass(7, {
  mesh: 12,
  look: { hair: 1 },
  // Adds the potion satchel to the figure.
  dress: (orc, torso) => alchemyBag(torso),
  aim: alchemyAimSpec,
  basicAim: alchemyBasicAimSpec,
});
// Passive slot: ic icon, n name, d() text, st(p) -> {v: counter, f: 0..1 fill} while active, else null.
defClass(7, {
  passive: {
    ic: '🧪',
    n: tl('passive.potions'),
    d: () =>
      tl('passive.each_attack_potion_that_hits_stacks', [
        ALC.passive.stunStacks,
        String(+(ALC.passive.slow * 100).toFixed(2)).replace('.', I18N.dec),
        ALC.passive.dur,
        ALC.passive.dotStacks,
        nr(ALC.passive.dotDamage),
        dec(100 * ALC.passive.dotAp),
      ]),
  },
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(15, (buffList, formatSeconds, formatOne) => {
  if (P.tempDmgT > 0) {
    buffList.push({
      id: 'td',
      ic: '🗡',
      n: tl('buff.damage_potion'),
      v: '+' + P.tempDmg,
      t: P.tempDmgT,
      T: 60 * TS,
      c: '#ff8a50',
      tip: tl('buff.damage_potion_damage_remaining_s', [P.tempDmg, formatSeconds(P.tempDmgT)]),
    });
  }
  if (P.berserk > 0) {
    buffList.push({
      id: 'bk',
      ic: '🔥',
      n: tl('buff.berserker'),
      v: '+15',
      t: P.berserk,
      T: 90 * TS,
      c: '#ff5a4a',
      tip: tl('buff.berserker_elixir_15_damage_and_30', [formatSeconds(P.berserk)]),
    });
  }
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(19, (buffList, formatSeconds, formatOne) => {
  if (P.warT > 0) {
    const warPotionRow = warRow();
    buffList.push({
      id: 'war',
      ic: '⚗️',
      n: tl('skill.war_potion'),
      v: '+' + nr(warPotionRow.dmg * 100) + '%',
      t: P.warT,
      T: P.warD,
      c: '#ff5040',
      tip: tl('buff.war_potion_you_take_damage_and', [
        nr(warDamageCut() * 100),
        nr(warPotionRow.as * 100),
        nr(warPotionRow.dmg * 100),
        nr(potMsOf(P) * 100),
        P.potSh > 0 ? tl('buff.shield_absorbs_next', [nr(P.potSh)]) : tl('buff.shield_already_broken'),
        formatSeconds(P.warT),
      ]),
    });
  }
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(55, (buffList, formatSeconds, formatOne) => {
  if (P.pvpE && P.pvpE.alcT > 0) {
    const enemy = P.pvpE;
    const passiveRow = ALC.passive;
    const slowMultiplier = alcStk(enemy);
    buffList.push({
      id: 'alc',
      ic: '⚗️',
      n: tl('buff.potions') + (enemy.alcN | 0),
      v: '−' + nr((1 - slowMultiplier) * 100) + '%',
      t: enemy.alcT,
      T: passiveRow.dur * TS,
      c: '#b0e060',
      tip: tl('buff.alchemy_potions_charges_movement_speed_each', [
        enemy.alcN | 0,
        nr((1 - slowMultiplier) * 100),
        (enemy.alcN | 0) >= passiveRow.dotStacks
          ? tl('buff.with_or_more_charges_you_take', [passiveRow.dotStacks])
          : tl('buff.with_or_more_charges_you_would', [passiveRow.dotStacks]),
        formatSeconds(enemy.alcT),
      ]),
    });
  }
});
