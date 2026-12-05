// Warrior Axe skills that are not shared with other classes.
// Bloodlust: lifesteal on final damage; linear from passive.min at full health to passive.max at passive.fullAt (health fraction).
function warLifesteal(pl) {
  if (pl.w != 0) {
    return 0;
  }
  const balanceRow = AXE.passive;
  let healthFraction = 1;
  if (pl.max > 0) {
    healthFraction = Math.max(0, pl.hp) / pl.max;
  }
  const missingScale = (1 - healthFraction) / (1 - balanceRow.fullAt);
  return balanceRow.min + (balanceRow.max - balanceRow.min) * Math.min(1, Math.max(0, missingScale));
}
// Damage of one whirlwind spin: the skill's attack power times the skill level's multiplier.
const whirlwindSpinDamage = (balanceRow) => atkDmg('s0') * balanceRow.damageMult;
// Share of the scaling stat one spin adds, for the tooltip: all of the AD, or the AP ratio, times the multiplier.
const whirlwindSpinRatio = (balanceRow) => {
  const scalesWithAd = damageScalingOf(P.w, 's0') === 'AD';
  const attackRatio = scalesWithAd ? 1 : attackApRatio(P.w, 's0');
  return attackRatio * balanceRow.damageMult;
};
// War Trance movement speed bonus of player pl moving along the unit vector (headingX, headingZ).
// Returns 0 unless the trance is on and pl is heading toward an enemy in range.
function tranceMoveBonus(pl, headingX, headingZ) {
  if (!(pl.trT > 0)) {
    return 0;
  }
  const balanceRow = nv(TRANCE, 1, pl);
  const minCosine = Math.cos((balanceRow.chaseCone * PI) / 180);
  for (const enemy of E) {
    const enemyPos = posE(enemy);
    if (!enemyPos) {
      continue;
    }
    const offsetX = enemyPos.x - pl.p.x;
    const offsetZ = enemyPos.z - pl.p.z;
    const distance = Math.hypot(offsetX, offsetZ);
    const isInRange = distance <= balanceRow.chaseRange;
    const isAhead = offsetX * headingX + offsetZ * headingZ >= distance * minCosine;
    if (isInRange && isAhead) {
      return balanceRow.ms;
    }
  }
  return 0;
}
// Shout: hold to charge; radius grows from shout.radiusMin to the level's radius over the level's shout.charge s.
const shoutRadius = (chargeFraction, pl = P) => {
  const balanceRow = nv(AXE.shout, 2, pl);
  return balanceRow.radiusMin + (balanceRow.radius - balanceRow.radiusMin) * chargeFraction;
};
// Releases the shout: starts cooldown and stuns enemies within the charged radius. Takes the charge fraction (0..1).
function shoutRelease(chargeFraction) {
  const balanceRow = nv(AXE.shout, 2);
  const radius = shoutRadius(chargeFraction);
  const skillMult = skillDmgMult();
  const playerPos = P.p;
  P.cd[2] = P.cmx[2] = CDM[2] * cdm(2);
  P.cast = { k: 'shout', t: 0.38, d: 0.38 };
  SFX.w0_2();
  V_('shout', pid(), radius);
  ring(playerPos.x, playerPos.z, radius, 0xf5d58a);
  for (const enemy of E) {
    if (!enemy.dead && playerPos.distanceTo(enemy.g.position) < radius) {
      enemy.stun = enemy.dz = balanceRow.stun * TS * skillMult;
    }
  }
}
// The area it would reach now (solid) inside the maximum area (faint ring), centred on the charging warrior.
// Everyone sees it: gold for you and your team, red for rivals.
defCharge('shout', {
  w: 0,
  slot: 2,
  color: 0xf5d58a,
  free: true,
  attack: true,
  cdOnRelease: true,
  time: () => nv(AXE.shout, 2).charge,
  release: shoutRelease,
  view: {
    // Builds the max-radius ring and the live-radius marker; rivals are drawn red.
    make: (pl, isRival) => {
      let color = 0xf5d58a;
      if (isRival) {
        color = 0xff3030;
      }
      return [marker(0, 0, 1, 0.03, color, 0.4, 0.03), marker(0, 0, 1, 0.1, color, 0.9, 0.25)];
    },
    // Positions both markers on the player and scales the live one by the charge fraction.
    update: ([maxRing, liveMarker], pl, chargeFraction) => {
      const playerPos = pl.p;
      maxRing.position.set(playerPos.x, 0.09, playerPos.z);
      maxRing.scale.setScalar(nv(AXE.shout, 2, pl).radius);
      liveMarker.position.set(playerPos.x, 0.1, playerPos.z);
      liveMarker.scale.setScalar(shoutRadius(chargeFraction, pl));
      liveMarker.children[0].material.opacity = 0.12 + 0.2 * chargeFraction;
    },
  },
});
// Whirlwind (skill 0) and War Trance (skill 1).
// Casts the axe skill at skillIndex.
function axeSkill(skillIndex) {
  const playerPos = P.p;
  if (skillIndex == 0) {
    const balanceRow = nv(AXE.whirlwind, 0);
    P.spin = balanceRow.dur * TS;
    P.spinA = P.g.rotation.y;
    P.wh = {
      n: balanceRow.spins, // spins left
      iv: P.spin / balanceRow.spins, // time between spins
      t: 0.001, // time to the next spin
      r: balanceRow.radius, // hit radius
      d: whirlwindSpinDamage(balanceRow), // damage per spin
    };
  }
  if (skillIndex == 1) {
    if (P.pvpE) {
      clearHolds(P.pvpE, false);
    }
    const balanceRow = nv(TRANCE, 1);
    P.trT = balanceRow.dur * TS;
    P.trD = balanceRow.dealt;
    ring(playerPos.x, playerPos.z, 2, 0xff5030);
    burst(playerPos, 0xff5030, 18);
    pop(playerPos, lk('passive.war_trance'), '#ff7a50');
  }
}
defClass(0, { skill: axeSkill, pose: [0, 'shout', 'shout'] });
defDamage({
  out: (A) => (A.trT > 0 ? 1 + A.trD : 1),
  in: (pl) => (pl.trT > 0 ? 1 - nv(TRANCE, 1, pl).taken : 1),
  vamp: warLifesteal,
});
defSpeed((pl, headingX, headingZ) => 1 + tranceMoveBonus(pl, headingX, headingZ));
defClass(0, {
  swingSfx: 'axeswing',
  // A basic swing that hit at least one enemy shortens the War Trance cooldown.
  onSwingHit: () => {
    if (P.cd[1] > 0) {
      P.cd[1] = Math.max(0, P.cd[1] - nv(TRANCE, 1).cdCut * TS);
    }
  },
});
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(0, {
  tips: ({ AXE, TRANCE, sk, f }) => [
    [
      tl('skill.whirlwind'),
      tl('skill.you_spin_you_can_move_meanwhile', [
        AXE.whirlwind.spins,
        f(AXE.whirlwind.radius),
        nr(whirlwindSpinDamage(AXE.whirlwind)),
        nr(whirlwindSpinDamage(AXE.whirlwind) * AXE.whirlwind.spins),
        rt(AXE.whirlwind.dur),
        apTxt(whirlwindSpinRatio(AXE.whirlwind), 's0'),
      ]),
    ],
    [
      tl('skill.war_trance'),
      tl('skill.for_s_you_deal_damage_take', [
        rt(TRANCE.dur),
        nr(TRANCE.dealt * 100),
        nr(TRANCE.taken * 100),
        nr(TRANCE.ms * 100),
        rt(TRANCE.cdCut),
        f(TRANCE.chaseRange),
        nr(TRANCE.chaseCone),
      ]),
    ],
    [
      tl('skill.shout'),
      tl('skill.stuns_enemies_in_radius_for_s', [
        f(AXE.shout.charge),
        f(AXE.shout.radiusMin),
        f(AXE.shout.radius),
        rt(AXE.shout.stun * sk),
      ]),
    ],
  ],
});
defClass(0, {
  basicPassive: () =>
    tl('levelup.passive_hits_that_take_your_health', [dec(100 * AXE.passive.min), dec(100 * AXE.passive.max)]),
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(0, { damageStyle: AXE_DAMAGE });
defClass(0, { weaponName: 'levelup.warrior_axe' });
defClass(0, { animSet: 'heavy' }); // weapon family of the animation clips
defClass(0, { twoHanded: true }); // both hands on the weapon in idle and walk

// Figure: berserker look (shoulder pads).
defClass(0, {
  mesh: 0,
  look: { pad: 1 },
});
// Passive slot: ic icon, n name, d() text, st(p) -> {v: counter, f: 0..1 fill} while active, else null.
defClass(0, {
  passive: {
    ic: '🩸',
    n: tl('passive.bloodlust'),
    d: () => {
      const balanceRow = AXE.passive;
      return tl('passive.bloodlust_desc', [
        dec(100 * balanceRow.min),
        dec(100 * balanceRow.max),
        nr(100 * balanceRow.fullAt),
        dec(100 * warLifesteal(P)),
      ]);
    },
    st: (p) => {
      const balanceRow = AXE.passive;
      const lifesteal = warLifesteal(p);
      if (lifesteal <= balanceRow.min) {
        return null;
      }
      return {
        v: dec(100 * lifesteal) + '%',
        f: (lifesteal - balanceRow.min) / (balanceRow.max - balanceRow.min),
      };
    },
  },
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(18, (buffList, formatSeconds, f1) => {
  if (P.trT > 0) {
    buffList.push({
      id: 'tr',
      ic: '⚔️',
      n: tl('skill.war_trance'),
      v: '+' + nr(P.trD * 100) + '%',
      t: P.trT,
      T: nv(TRANCE, 1).dur * TS,
      c: '#ff7a50',
      tip: tl('buff.war_trance_you_deal_damage_and', [
        nr(P.trD * 100),
        nr(nv(TRANCE, 1).taken * 100),
        nr(nv(TRANCE, 1).ms * 100),
        formatSeconds(P.trT),
        dec(nv(TRANCE, 1).chaseRange),
        nr(nv(TRANCE, 1).chaseCone),
      ]),
    });
  }
});
