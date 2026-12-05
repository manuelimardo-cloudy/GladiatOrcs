// Fire mage staff (weapon 6): fireball basic attack (costs mana), great fireball, fire novas, burning feet (toggle).
// Times in seconds (x TS when used); ability damage = abilityDmg(damage, ap) at the skill's level.
const FBL = []; // fireballs in flight (host/solo only)
const FZN = []; // damaging fire areas (host/solo only)
const FFX = []; // fire area visuals (everyone)
// Builds the fireball model (big = great fireball) at the given position.
const fireMesh = (big, x, y, z) =>
  mesh(geo('Icosahedron', (big ? FIRE.big : FIRE.ball).size, 1), 0, x, y, z, MB(big ? 0xff5a10 : 0xff8a20));
// Launches a fireball along the facing direction; burn is the damage of the ground fire left on impact (0 = none).
function fireShot(big, damage, life, burn) {
  const balanceRow = big ? nv(FIRE.big, 0) : FIRE.ball;
  const facingAngle = P.g.rotation.y;
  const mesh = fireMesh(big, P.p.x, 1.4, P.p.z);
  S.add(mesh);
  FBL.push({
    m: mesh,
    v: V(Math.sin(facingAngle) * balanceRow.sp, 0, Math.cos(facingAngle) * balanceRow.sp),
    life,
    d: damage,
    big,
    burn,
    c: balanceRow,
    ow: P,
    src: TSRC,
  });
}
// Basic attack: flies up to its range and explodes on the first thing it touches.
const fireCost = () => P.mmp * FIRE.ball.mp;
// Basic attack hook: pays mana and fires a small fireball.
function fireAttack() {
  P.mp = Math.max(0, P.mp - fireCost());
  fireShot(0, atkDmg() * FIRE.ball.dm, FIRE.ball.rng / FIRE.ball.sp);
  SFX.fire();
}
// Explodes a fireball: damages and knocks back everything in the radius, adds the burn DoT and the ground fire.
function fireBoom(fireball) {
  const balanceRow = fireball.c;
  const { x, z } = fireball.m.position;
  ring(x, z, balanceRow.r, 0xff6a20);
  V_('boom', x, z, balanceRow.r, fireball.big ? 1 : 0);
  burst(V(x, 0, z), 0xff7a20, fireball.big ? 22 : 10);
  burst(V(x, 0, z), 0xffd040, fireball.big ? 10 : 4);
  if (fireball.big) {
    SFX.fireboom();
  }
  eachE(
    x,
    z,
    balanceRow.r,
    (e) => {
      const damage = fireball.d * rnd(0.85, 1.15);
      if (fireball.big) {
        hurt(e, damage);
      } else {
        basicHurt(e, damage);
      }
      knock(e, V(x, 0, z), 0.5);
      if (fireball.big && !e.dead && e.dots) {
        const dotRow = balanceRow.dot;
        const dotTicks = Math.round(dotRow.dur / dotRow.tick);
        e.dots.push({
          n: dotTicks,
          iv: dotRow.tick * TS,
          t: dotRow.tick * TS,
          per: (damage * dotRow.pct) / dotTicks,
          ow: fireball.ow,
          src: fireball.src,
        });
      }
    },
    true
  );
  if (fireball.burn) {
    const burnRow = balanceRow.burn;
    const burnDuration = burnRow.dur * TS;
    const burnTicks = Math.round(burnRow.dur / burnRow.tick);
    FZN.push({
      x,
      z,
      r: balanceRow.r,
      t: burnDuration,
      iv: burnRow.tick * TS,
      nx: burnRow.tick * TS,
      n: burnTicks,
      d: fireball.burn / burnTicks,
      ow: fireball.ow,
      src: fireball.src,
    });
    burnFx(x, z, balanceRow.r, burnDuration);
    emit('burn', [x, z, balanceRow.r, burnDuration]);
  }
}
// Skill hook: 0 great fireball, 1 fire nova channel, 2 burning feet toggle.
function fireSkill(skillIndex) {
  const playerPos = P.p;
  const skillMult = skillDmgMult();
  if (skillIndex == 0) {
    const balanceRow = nv(FIRE.big, 0);
    const target = aimFar(balanceRow.rng);
    const distance = Math.max(1, Math.hypot(target.x - playerPos.x, target.z - playerPos.z));
    fireShot(
      1,
      abilityDmg(balanceRow.damage, balanceRow.ap) * skillMult,
      distance / balanceRow.sp,
      abilityDmg(balanceRow.burn.damage, balanceRow.burn.ap) * skillMult
    );
  }
  if (skillIndex == 1) {
    const balanceRow = nv(FIRE.nova, 1);
    const pulseInterval = (balanceRow.chan * TS) / balanceRow.n;
    P.chan = {
      n: balanceRow.n,
      iv: pulseInterval,
      t: pulseInterval,
      r: balanceRow.r,
      d: abilityDmg(balanceRow.damage, balanceRow.ap) * skillMult,
    };
    P.dest = null;
    pop(playerPos, lk('float.channeling'), '#ffb040');
  }
  if (skillIndex == 2) {
    if (P.ffOn) {
      feetOff(lk('float.feet_off'));
    } else {
      P.ffOn = true;
      P.ffT = 0;
      P.cd[2] = 0;
      feetClear();
      pop(playerPos, lk('float.feet_on'), '#ff8a30');
    }
  }
}
// Burning feet: max FIRE.feet.dur s; cooldown starts when they go out (hand, timeout, no mana). Break roots and slows.
function feetOff(msg) {
  P.ffOn = false;
  const cooldown = nv(FIRE.feet, 2).cd * TS;
  P.cd[2] = cooldown;
  P.cmx[2] = cooldown;
  if (msg) {
    pop(P.p, msg, '#c0a080');
  }
}
// Breaks roots and slows on the player's own combat entity.
function feetClear() {
  const playerEntity = P.pvpE;
  if (playerEntity) {
    clearHolds(playerEntity);
  }
}
// Burning feet: drains mana every frame while on and switches itself off when mana runs out.
const feetRate = () => {
  const balanceRow = nv(FIRE.feet, 2);
  return Math.min(balanceRow.max, balanceRow.drain + balanceRow.ramp * Math.floor(P.ffT || 0));
};
// Per-frame while the feet are on: ramps the mana drain, ends them on timeout or no mana.
function feetTick(dt) {
  P.ffT = (P.ffT || 0) + dt / TS;
  feetClear();
  if (P.ffT >= nv(FIRE.feet, 2).dur) {
    feetOff(lk('float.feet_off'));
    return;
  }
  P.mp -= (P.mmp * feetRate() * dt) / TS;
  if (P.mp <= 0) {
    P.mp = 0;
    feetOff();
    if (P === LP) {
      pop(P.p, lk('passive.no_mana'), '#7fb0ff');
    }
  }
}
// Nova channel: the caster can't move, attack or cast; dashing cancels it.
// Per-frame channel dispatcher: routes other classes' channels and runs the nova pulses.
function chanTick(dt) {
  const channel = P.chan;
  // Channels that bring their own tick (it takes the frame time).
  if (channel.tick) {
    channel.tick(dt);
    return;
  }
  if (channel.k == 'lunge') {
    lungeTick(dt);
    return;
  }
  if (channel.k == 'drums') {
    drumTick(dt);
    return;
  }
  if (channel.k == 'deton') {
    detonTick(dt);
    return;
  }
  if (channel.k == 'bowpen') {
    channel.t -= dt;
    P.cast = { k: 'raise', t: Math.max(0.01, channel.t), d: channel.dur };
    if (channel.t <= 0) {
      P.chan = null;
      P.cast = null;
      const arrowRow = channel.c;
      fireArrow(abilityDmg(arrowRow.damage, arrowRow.ap, 's1'), 1, 0, 0, arrowRow.vel, arrowRow.range / arrowRow.vel);
    }
    return;
  }
  channel.t -= dt;
  P.cast = { k: 'raise', t: Math.max(0.01, channel.t), d: channel.iv };
  while (channel.t <= 0 && channel.n > 0) {
    channel.n--;
    channel.t += channel.iv;
    const { x, z } = P.p;
    const radius = channel.r;
    ring(x, z, radius, 0xff6a20);
    V_('nova', x, z, radius);
    burst(P.p, 0xff7a20, 16);
    SFX.nova();
    eachE(
      x,
      z,
      radius,
      (e) => {
        hurt(e, channel.d * rnd(0.95, 1.05));
        knock(e, P.p, 0.4);
      },
      true
    );
  }
  if (channel.n <= 0) {
    P.chan = null;
    P.cast = null;
  }
}
// Enemies inside a burning ground circle.
function inFire(zone, e) {
  const enemyPos = e.g.position;
  return Math.hypot(enemyPos.x - zone.x, enemyPos.z - zone.z) < zone.r + e.cr;
}
// Host/solo per frame: moves fireballs (exploding on contact or at end of range) and pulses the ground fires.
function fireTick(dt) {
  for (let fireballIndex = FBL.length - 1; fireballIndex >= 0; fireballIndex--) {
    const fireball = FBL[fireballIndex];
    withPS(fireball.ow, fireball.src, () => {
      const position = fireball.m.position;
      const balanceRow = fireball.c;
      const subSteps = Math.max(1, Math.ceil((fireball.v.length() * dt) / 0.4));
      const stepTime = Math.min(dt, Math.max(0, fireball.life)) / subSteps;
      let hit = false;
      for (let subStep = 0; subStep < subSteps && !hit; subStep++) {
        position.addScaledVector(fireball.v, stepTime);
        const hitsEnemy = E.some(
          (e) => !e.dead && Math.hypot(position.x - e.g.position.x, position.z - e.g.position.z) < balanceRow.size + e.cr
        );
        hit = inPillar(position) || hitsEnemy;
      }
      fireball.life -= dt;
      if (hit || fireball.life <= 0) {
        fireBoom(fireball);
        kill(fireball.m);
        FBL.splice(fireballIndex, 1);
      }
    });
  }
  for (let zoneIndex = FZN.length - 1; zoneIndex >= 0; zoneIndex--) {
    const zone = FZN[zoneIndex];
    withPS(zone.ow, zone.src, () => {
      zone.t -= dt;
      zone.nx -= dt;
      while (zone.nx <= 0 && zone.n > 0) {
        zone.n--;
        zone.nx += zone.iv;
        for (const e of E) {
          if (!e.dead && inFire(zone, e)) {
            quietHit(() => hurt(e, zone.d));
          }
        }
      }
      if (zone.n <= 0 && zone.t <= 0) {
        FZN.splice(zoneIndex, 1);
      }
    });
  }
}
// Visuals, replayed by guests from the 'burn' event.
function burnFx(x, z, radius, duration) {
  FFX.push({
    m: marker(x, z, radius, 0.3, 0xff5a10, 0.8, 0.3),
    t: duration,
    at: () => {
      const angle = rnd(0, PI * 2);
      const distance = radius * Math.sqrt(Math.random());
      return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
    },
    rate: 45,
    h: 2,
    acc: 0,
  });
}
// Per-frame: spawns sparks over every burning area and removes the expired ones.
function fireFxTick(dt) {
  for (let areaIndex = FFX.length - 1; areaIndex >= 0; areaIndex--) {
    const area = FFX[areaIndex];
    area.t -= dt;
    area.acc += (dt / TS) * area.rate;
    while (area.acc >= 1) {
      area.acc--;
      const sparkPos = area.at();
      spark(
        sparkPos.x,
        rnd(0.1, 0.6),
        sparkPos.z,
        Math.random() < 0.3 ? 0xffd040 : 0xff6a10,
        area.h * rnd(0.6, 1.2),
        rnd(0.5, 1)
      );
    }
    if (area.t <= 0) {
      kill(area.m);
      FFX.splice(areaIndex, 1);
    }
  }
}
// Class reset hook: removes all fireballs and fire areas.
function fireReset() {
  for (const fireball of FBL) {
    kill(fireball.m);
  }
  for (const area of FFX) {
    kill(area.m);
  }
  FBL.length = 0;
  FZN.length = 0;
  FFX.length = 0;
}
classHooks({
  // Turns the burning feet off when the fight ends.
  end: (pl) => {
    pl.ffOn = false;
  },
  // Ticks the burning feet while they are on.
  playerTick: (dt) => {
    if (P.ffOn) {
      feetTick(dt);
    }
  },
  // A stun puts the burning feet out and starts their cooldown.
  interrupt: () => {
    if (P.ffOn) {
      feetOff(lk('float.feet_off'));
    }
  },
  tick: fireTick,
  fxTick: fireFxTick,
  reset: fireReset,
});
// cdFree: the feet toggle shows no cooldown while on.
defClass(6, { skill: fireSkill, pose: ['shout', 0, 'raise'], cdFree: (skillIndex) => skillIndex == 2 && P.ffOn });
// Speed multiplier while the burning feet are on.
defSpeed((pl) => (pl.ffOn ? 1 + nv(FIRE.feet, 2).ms : 1));
defStatus({
  fields: { slowF: 0 },
  timers: ['slowF'],
  holds: ['slowF'],
  slow: (e) => {
    if (e.slowF > 0) {
      return e.slowFk;
    }
    return null;
  },
});
defClass(6, { attack: fireAttack, attackCost: () => fireCost() });
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(6, {
  tips: ({ FIRE, D, sk, f }) => [
    [
      tl('skill.fireball'),
      tl('skill.large_ball_toward_the_cursor_range', [
        FIRE.big.rng,
        FIRE.big.r,
        FIRE.ball.r,
        nr(D(FIRE.big.damage, FIRE.big.ap) * sk),
        apTxt(FIRE.big.ap * sk),
        rt(FIRE.big.burn.dur),
        nr(D(FIRE.big.burn.damage, FIRE.big.burn.ap) * sk),
        apTxt(FIRE.big.burn.ap * sk),
        rt(FIRE.big.dot.dur),
        nr(FIRE.big.dot.pct * 100),
      ]),
    ],
    [
      tl('skill.fire_nova'),
      tl('skill.you_channel_for_s_without_moving', [
        rt(FIRE.nova.chan),
        FIRE.nova.n,
        FIRE.nova.r,
        nr(D(FIRE.nova.damage, FIRE.nova.ap) * sk),
        apTxt(FIRE.nova.ap * sk),
      ]),
    ],
    [
      tl('skill.flaming_feet'),
      tl('skill.toggle_while_active_your_feet_burn', [
        nr(FIRE.feet.ms * 100),
        dec(FIRE.feet.drain * 100),
        nr(FIRE.feet.ramp * 100),
        nr(FIRE.feet.max * 100),
        f(FIRE.feet.dur),
        f(FIRE.feet.cd),
      ]),
    ],
  ],
});
defClass(6, {
  basicTip: () =>
    tl('levelup.fires_an_orb_toward_the_cursor', [
      FIRE.ball.rng,
      String(FIRE.ball.r).replace('.', I18N.dec),
      String(FIRE.ball.mp * 100).replace('.', I18N.dec),
      String(+fireCost().toFixed(1)).replace('.', I18N.dec),
    ]),
});
defClass(6, { atkMul: () => FIRE.ball.dm });
defClass(6, { weaponName: 'levelup.fire_staff' });

// Aim preview: the fireball's ground circle. Returns null for the other skills.
function fireAimSpec(skillIndex) {
  if (skillIndex !== 0) {
    return null;
  }
  const fireball = nv(FIRE.big, 0);
  return { def: 8, max: fireball.rng, r: fireball.r, c: 0xff6a20 };
}

// Cost label: burning feet drain a share of max mana per second, not a flat cost. Returns null for other skills.
function fireCostText(skillIndex) {
  if (skillIndex !== 2) {
    return null;
  }
  const drainPerSecond = P.ffOn ? feetRate() : nv(FIRE.feet, 2).drain;
  return dec(drainPerSecond * 100) + '%/s';
}

// Glow of the skill button while the burning feet are on.
function fireButtonGlow(skillIndex) {
  return skillIndex === 2 && P.ffOn ? '0 0 12px 3px #ff7a20' : '';
}

defClass(6, {
  mesh: 11,
  aim: fireAimSpec,
  costText: fireCostText,
  glow: fireButtonGlow,
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(56, (L, s, f1) => {
  const feetRow = nv(FIRE.feet, 2);
  if (P.ffOn) {
    L.push({
      id: 'ff',
      ic: '🔥',
      n: tl('skill.flaming_feet'),
      v: '+' + nr(feetRow.ms * 100) + '%',
      t: Math.max(0, (feetRow.dur - (P.ffT || 0)) * TS),
      T: feetRow.dur * TS,
      c: '#ff7a20',
      tip: tl('buff.flaming_feet_movement_speed_consumes_of', [
        nr(feetRow.ms * 100),
        dec(feetRate() * 100),
        nr(feetRow.ramp * 100),
        nr(feetRow.max * 100),
        rt(feetRow.dur),
        rt(feetRow.cd),
        s(Math.max(0, (feetRow.dur - (P.ffT || 0)) * TS)),
      ]),
    });
  }
});
