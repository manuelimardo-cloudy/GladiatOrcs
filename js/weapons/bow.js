// Hunter's Bow skills.
// Fires an arrow from the player toward the cursor. Takes damage, piercing flag, slow flag, basic-attack flag, speed and lifetime.
function fireArrow(damage, pierce, slow, isBasicAttack, speed, life) {
  aimCur();
  const facingAngle = P.g.rotation.y;
  let arrowMesh;
  if (pierce) {
    arrowMesh = mesh(geo('Box', 0.16, 0.16, 1.5), 0, P.p.x, 1.4, P.p.z, M(0x7fe8ff, 0x2a8aaa));
  } else {
    arrowMesh = B(0.08, 0.08, 0.9, 0xe8d8a8, P.p.x, 1.4, P.p.z);
  }
  arrowMesh.rotation.y = facingAngle;
  S.add(arrowMesh);
  PA.push({
    m: arrowMesh,
    v: V(Math.sin(facingAngle) * speed, 0, Math.cos(facingAngle) * speed), // velocity
    life, // seconds left
    d: damage, // damage
    pierce, // goes through enemies
    slow, // applies the arrow slow on hit
    bas: isBasicAttack, // basic attack (counts as a basic hit)
    pen: pierce, // piercing arrow (ignores pillars)
    h: [], // enemies already hit
    ow: P, // owner
    src: TSRC, // damage source tag
  });
}
// Poisoned arrows: extra damage on hit and total poison damage at the skill's level, plus AD.
const venomHit = () => {
  const balanceRow = nv(BOW.poison, 2);
  return balanceRow.damageHit + scaleAdd(balanceRow.apHit, 's2');
};
const venomTot = () => {
  const balanceRow = nv(BOW.poison, 2);
  return balanceRow.damageDot + scaleAdd(balanceRow.apDot, 's2');
};
const venomDot = () => {
  const duration = nv(BOW.poison, 2).dotDur * TS;
  return { t: duration, r: venomTot() / duration, ow: P };
};
// Ground marker of an Arrow Rain zone, scaled relative to the base radius.
function rainMark(x, z, scale) {
  const marker_ = marker(x, z, BOW.rain.radius, 0.5, 0xfff0c0, 0.85, 0.15, 32);
  marker_.position.y = 0.08;
  marker_.scale.setScalar(scale);
  return marker_;
}
// Casts the bow skill at skillIndex: Arrow Rain (0), Piercing Arrow (1), Poisoned Arrows (2).
function bowSkill(skillIndex) {
  const playerPos = P.p;
  if (skillIndex == 0) {
    const balanceRow = nv(BOW.rain, 0);
    const { x, z } = aimPoint(balanceRow.def, balanceRow.max);
    V_('rain', x, z);
    const zoneMarker = rainMark(x, z, balanceRow.radius / BOW.rain.radius);
    const duration = balanceRow.dur * TS;
    ZN.push({
      x,
      z,
      r: balanceRow.radius,
      t: duration,
      dur: duration,
      sp: 0,
      rate: abilityDmg(balanceRow.damage, balanceRow.ap, 's0') / duration,
      m: zoneMarker,
      ow: P,
    });
  }
  if (skillIndex == 1) {
    const balanceRow = nv(BOW.piercing, 1);
    P.chan = { k: 'bowpen', t: BOW.piercing.cast * TS, dur: BOW.piercing.cast * TS, c: balanceRow };
    P.dest = null;
  }
  if (skillIndex == 2) {
    const balanceRow = nv(BOW.poison, 2);
    P.pois = balanceRow.dur * TS;
    if (ARENA.on) {
      P.poisAtkBoost = round4(nv(ARENA_SETTINGS, 2).frenzyDur * TS);
    } else {
      P.poisAtkBoost = balanceRow.frenzyDur * TS;
    }
    burst(P.p, 0x6fe04a, 14);
    ring(playerPos.x, playerPos.z, 2, 0x6fe04a);
  }
}
defClass(2, { skill: bowSkill, pose: ['raise', 'bow', 'shout'] });
defClass(2, {
  attack: bowAttack,
  // Attack-interval multiplier: poison frenzy shortens it, otherwise 1.
  atkInterval: () => {
    if ((P.poisAtkBoost || 0) <= 0) {
      return 1;
    }
    if (ARENA.on) {
      return nv(ARENA_SETTINGS, 2).frenzyInterval;
    }
    return nv(BOW.poison, 2).frenzyInterval;
  },
});
// Basic attack: fires a slowing arrow toward the cursor.
function bowAttack() {
  fireArrow(atkDmg(), 0, 1, 1, BOW.arrow.vel, BOW.arrow.range / BOW.arrow.vel);
  SFX.shoot();
}
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(2, {
  tips: ({ BOW, ARENA_SETTINGS, D, f }) => [
    [
      tl('skill.arrow_rain'),
      tl('skill.area_of_radius_at_the_cursor', [
        f(BOW.rain.radius),
        BOW.rain.max,
        nr(D(BOW.rain.damage, BOW.rain.ap)),
        apTxt(BOW.rain.ap),
        rt(BOW.rain.dur),
      ]),
    ],
    [
      tl('skill.piercing_arrow'),
      tl('skill.s_cast_standing_still_dash_cancels', [
        f(BOW.piercing.cast),
        f(BOW.piercing.range),
        nr(D(BOW.piercing.damage, BOW.piercing.ap)),
        apTxt(BOW.piercing.ap),
        nr(BOW.piercing.pillarMult * 100),
      ]),
    ],
    [
      tl('skill.poisoned_arrows'),
      tl('skill.for_s_your_arrows_basic_and', [
        rt(BOW.poison.dur),
        nr(venomHit()),
        apTxt(BOW.poison.apHit),
        nr(venomTot()),
        apTxt(BOW.poison.apDot),
        rt(BOW.poison.dotDur),
        rt(ARENA.on ? ARENA_SETTINGS.frenzyDur : BOW.poison.frenzyDur),
        nr((1 - (ARENA.on ? ARENA_SETTINGS.frenzyInterval : BOW.poison.frenzyInterval)) * 100),
      ]),
    ],
  ],
});
defClass(2, {
  basicTip: () =>
    tl('levelup.fires_a_projectile_toward_the_cursor', [
      String(BOW.arrow.range).replace('.', I18N.dec),
      nr((1 - CHARACTER.slowLight) * 100),
      BOW.arrow.slowDur,
    ]),
});
// Damaging skill slots that deal physical damage (armor) instead of magic.
defClass(2, { physicalSkills: [true, true, true] });
defClass(2, { weaponName: 'levelup.hunter_s_bow' });
defClass(2, { animSet: 'bow' }); // weapon family of the animation clips

// Aim preview: Rain of Arrows is a ground circle, Piercing Arrow a line. Returns null for other skills.
function bowAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { def: BOW.rain.def, max: BOW.rain.max, r: nv(BOW.rain, 0).radius, c: 0xfff0c0 };
  }
  if (skillIndex === 1) {
    return { line: nv(BOW.piercing, 1).range, c: 0x7fe8ff };
  }
  return null;
}

// Mana cost override: Rain of Arrows = table value + the level's manaExtra. Returns null for other skills.
function bowSkillCost(skillIndex, level) {
  if (skillIndex !== 0) {
    return null;
  }
  return Math.round(mcBase(2, 0, level)) + lvAt(BOW.rain, level).manaExtra;
}

// Attack-interval multiplier of the poison frenzy, read from a stat snapshot (stats panel).
function bowStatAttackMult(stats) {
  return stats.pois ? BOW.poison.frenzyInterval : 1;
}

defClass(2, {
  mesh: 4,
  weaponScale: 1.35,
  anim: { bow: 1 },
  aim: bowAimSpec,
  cost: bowSkillCost,
  statAtkMul: bowStatAttackMult,
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(7, (buffList, formatSeconds, f1) => {
  const frenzyInterval = ARENA.on ? nv(ARENA_SETTINGS, 2).frenzyInterval : nv(BOW.poison, 2).frenzyInterval;
  const frenzyDuration = ARENA.on ? nv(ARENA_SETTINGS, 2).frenzyDur * TS : nv(BOW.poison, 2).frenzyDur * TS;
  if (P.pois > 0) {
    const c = nv(BOW.poison, 2);
    buffList.push({
      id: 'po',
      ic: '🧪',
      n: tl('buff.poison'),
      v: '',
      t: P.pois,
      T: c.dur * TS,
      c: '#6fe04a',
      tip: tl('buff.poisoned_arrows_your_arrows_deal_damage', [
        nr(venomHit()),
        apTxt(c.apHit, 's2'),
        nr(venomTot()),
        apTxt(c.apDot, 's2'),
        c.dotDur,
        formatSeconds(P.pois),
      ]),
    });
  }
  if (P.w == 2 && P.poisAtkBoost > 0) {
    buffList.push({
      id: 'pa',
      ic: '⚡',
      n: tl('buff.frenzy'),
      v: '−' + nr((1 - frenzyInterval) * 100) + '%',
      t: P.poisAtkBoost,
      T: frenzyDuration,
      c: '#ffd24a',
      tip: tl('buff.venomous_frenzy_your_basic_attack_recharges', [
        nr((1 - frenzyInterval) * 100),
        formatSeconds(P.poisAtkBoost),
      ]),
    });
  }
});
