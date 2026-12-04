// Dual daggers (weapon 12): backstab passive, malign blade, stealth and stab & slash.
// Times in seconds (x TS when used); ability damage = abilityDmg(damage, ap) at the skill's level.
const DKN = []; // thrown blades in flight (host/solo only)
const DSKULL = new Map(); // skulls over marked targets (everyone)
// True while the malign blade ticks, so arena multipliers don't shrink its "% of max health".
let DGPURE = false;

// --- Stealth state (guests only know what travels in the snapshot flags) ---
const isStl = (pl) => (NET.role == 'guest' ? !!(pl.fxb & FXB.stl) : pl.stl > 0);
// Invisible to enemies only: the viewed player and their allies still see it (see-through).
const stlHidden = (pl) => isStl(pl) && !ally(pl, viewPl());
// Share of the missing health recovered on entering stealth (shared with the tooltip).
const stealthHealPct = (pl = P) => {
  const balanceRow = nv(DAGGERS.stealth, 1, pl);
  return Math.min(1, balanceRow.heal + apAdd(balanceRow.apHeal, pl));
};
// The total is fixed on entering and keeps healing even if stealth ends early. stlHr: health per time unit.
function stealthHealOn() {
  const healDuration = nv(DAGGERS.stealth, 1).healDur * TS;
  P.stlH = healDuration;
  P.stlHr = ((P.max - P.hp) * stealthHealPct() * arHeal()) / healDuration;
}
// Enters stealth: starts the heal-over-time and clears any armed ambush bonuses.
function stealthOn() {
  const { x, z } = P.p;
  stealthHealOn();
  P.stl = nv(DAGGERS.stealth, 1).dur * TS;
  P.ambAtk = 0;
  P.ambSk = 0;
  V_('stealth', x, z);
  SFX.stealth();
}
// Leaving stealth (attacking, using a power or running out) arms one empowered attack and one empowered power.
function stealthOff() {
  if (!(P.stl > 0)) {
    return;
  }
  P.stl = 0;
  P.ambAtk = 1;
  P.ambSk = 1;
  V_('shadow', P.p.x, P.p.z);
}
// Forced out of stealth by damage, stun or root: no ambush bonus.
function stealthBreak(pl) {
  if (!(pl.stl > 0)) {
    return;
  }
  pl.stl = 0;
  V_('shadow', pl.p.x, pl.p.z);
}
// Class end hook: clears all stealth and blade state of the player.
function dagEnd(pl) {
  pl.stl = 0;
  pl.stlH = 0;
  pl.stlHr = 0;
  pl.ambAtk = 0;
  pl.ambSk = 0;
  pl.mvB = 0;
  pl.noStl = 0;
}
// Per player, from updPlayer: ticks the stealth heal, blade speed bonus, stealth lockout and stealth timer.
function dagTick(dt) {
  if (P.stlH > 0) {
    const healTime = Math.min(dt, P.stlH);
    P.stlH -= dt;
    tmHeal(P, P.stlHr * healTime, 's1');
  }
  if (P.mvB > 0) {
    P.mvB -= dt;
  }
  if (P.noStl > 0) {
    P.noStl -= dt;
  }
  if (P.stl > 0) {
    if (P.stl > dt) {
      P.stl -= dt;
    } else {
      stealthOff();
    }
  }
}

// --- Passive: extra damage when the attacker stands behind the target ---
// True when attacker A is a daggers player standing behind enemy e.
function backstab(A, e) {
  if (A.w != 12 || e.t.crate) {
    return false;
  }
  const targetPos = e.g.position;
  const dx = A.p.x - targetPos.x;
  const dz = A.p.z - targetPos.z;
  const distance = Math.hypot(dx, dz) || 1;
  const targetYaw = e.g.rotation.y;
  return (dx * Math.sin(targetYaw) + dz * Math.cos(targetYaw)) / distance <= -Math.cos((DAGGERS.back.arc * PI) / 360);
}

// --- Basic attack ---
// Basic attack hook: leaves stealth and spends the ambush attack bonus.
function dagAttack() {
  const weapon = WPN[12];
  stealthOff();
  const ambushMult = P.ambAtk ? nv(DAGGERS.stealth, 1).attack : 1;
  P.ambAtk = 0;
  slash(weapon);
  SFX.swing();
  arcHit(weapon.arc, weapon.rng, atkDmg() * ambushMult, 0.15, 0.3, null, true);
}

// --- Skills ---
// 0: malign blade · 1: stealth · 2: stab & slash. Attacking powers leave stealth and spend the power bonus.
// Skill hook: takes the skill index and uses the matching power.
function dagSkill(skillIndex) {
  if (skillIndex == 1) {
    stealthOn();
    return;
  }
  stealthOff();
  const ambushMult = P.ambSk ? nv(DAGGERS.stealth, 1).power : 1;
  P.ambSk = 0;
  if (skillIndex == 0) {
    dagThrow(ambushMult);
  } else {
    dagStab(ambushMult);
  }
}
// Stab & slash: hits everything in the arc, then blinks behind the closest rival orc that was hit.
function dagStab(mult) {
  const balanceRow = nv(DAGGERS.slash, 2);
  const { x, z } = P.p;
  const facingAngle = P.g.rotation.y;
  const damage = abilityDmg(balanceRow.damage, balanceRow.ap, 's2') * skillDmgMult() * mult;
  P.sw = 0.3;
  V_('slash', x, z, facingAngle, balanceRow.range, balanceRow.arc);
  let closestRival = null;
  let closestDistance = 1e9;
  for (const e of E) {
    if (e.dead) {
      continue;
    }
    const dx = e.g.position.x - x;
    const dz = e.g.position.z - z;
    const angleOffset = Math.atan2(dx, dz) - facingAngle;
    const distance = Math.hypot(dx, dz);
    const isOutOfRange = distance >= balanceRow.range + e.cr;
    const isOutOfArc = Math.abs(Math.atan2(Math.sin(angleOffset), Math.cos(angleOffset))) > (balanceRow.arc * PI) / 360;
    if (isOutOfRange || isOutOfArc) {
      continue;
    }
    // A rival dodging or invulnerable isn't "hit": no teleport to them.
    const isBlinkTarget = e.pvp && e.pl && !(e.pl.dash > 0 || e.pl.inv > 0) && !(ARENA.frz > 0);
    hurt(e, damage * rnd(0.95, 1.05));
    if (isBlinkTarget && distance < closestDistance) {
      closestDistance = distance;
      closestRival = e.pl;
    }
  }
  if (closestRival) {
    dagBlink(closestRival);
  }
}
// Teleport behind a rival orc; if taken, the closest free spot around their back.
function dagBlink(target) {
  const gap = PCR * 2 + 0.2;
  const targetYaw = target.g.rotation.y;
  for (const angleOffset of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
    const behindAngle = targetYaw + PI + angleOffset;
    const x = target.p.x + Math.sin(behindAngle) * gap;
    const z = target.p.z + Math.cos(behindAngle) * gap;
    if (Math.hypot(x, z) > ARENA.R - PCR || !ptFree(x, z, PCR)) {
      continue;
    }
    V_('shadowstep', P.p.x, P.p.z, x, z);
    P.p.x = x;
    P.p.z = z;
    P.dest = null;
    P.aimT = 0;
    P.g.rotation.y = Math.atan2(target.p.x - x, target.p.z - z);
    return;
  }
}

// --- Malign blade ---
// Builds the malign blade model at the given position.
function knifeMesh(x, y, z) {
  const group = new THREE.Group();
  const tip = mesh(geo('Cone', 0.14, 0.55, 4), 0, 0, 0, 0.38, MB(0x80ff50));
  tip.rotation.x = PI / 2;
  group.add(
    tip,
    B(0.08, 0.05, 0.45, 0xb050ff, 0, 0, -0.05),
    B(0.34, 0.08, 0.09, 0x6a2a9a, 0, 0, -0.3),
    B(0.08, 0.08, 0.28, 0x2a1a30, 0, 0, -0.46)
  );
  group.position.set(x, y, z);
  return group;
}
// Throws the malign blade along the facing direction; mult is the ambush power bonus.
function dagThrow(mult) {
  const facingAngle = P.g.rotation.y;
  const mesh = knifeMesh(P.p.x, 1.3, P.p.z);
  mesh.rotation.y = facingAngle;
  S.add(mesh);
  P.sw = 0.3;
  DKN.push({
    m: mesh,
    x: P.p.x,
    z: P.p.z,
    sx: Math.sin(facingAngle),
    sz: Math.cos(facingAngle),
    s: 0,
    c: nv(DAGGERS.blade, 0),
    pow: skillDmgMult() * mult,
    ow: P,
  });
}
// Marks the target: slowed for the whole debuff, and a share of its max health spread over the first seconds.
function malApply(e, pow, balanceRow) {
  const pulseInterval = (balanceRow.damageDur * TS) / balanceRow.pulses;
  e.slowD = balanceRow.dur * TS;
  e.slowDk = balanceRow.slow;
  e.mal = {
    t: balanceRow.dur * TS,
    n: balanceRow.pulses,
    iv: pulseInterval,
    nx: pulseInterval,
    per: (e.max * balanceRow.healthMax * pow) / balanceRow.pulses,
    apPer: (apAdd(balanceRow.ap) * pow) / balanceRow.pulses,
    ow: P,
  };
}
// Called for every marked enemy and rival (enemyStep / arenaTick): ticks the slow and the malign damage pulses.
function malTick(e, dt) {
  if (e.slowD > 0) {
    e.slowD -= dt;
  }
  const mark = e.mal;
  if (!mark) {
    return;
  }
  mark.t -= dt;
  mark.nx -= dt;
  while (mark.n > 0 && mark.nx <= 1e-6) {
    mark.n--;
    mark.nx += mark.iv;
    DGPURE = true;
    try {
      withPS(mark.ow, 's0', () => hurt(e, mark.per, true));
    } finally {
      DGPURE = false;
    }
    if (mark.apPer > 0 && !e.dead) {
      withPS(mark.ow, 's0', () => hurt(e, mark.apPer, true));
    }
  }
  if (mark.t <= 0) {
    e.mal = null;
  }
}
// A blade reached enemy e: grants the owner's speed bonus, marks it and interrupts rival casts.
function knifeHit(knife, e) {
  const { x, z } = e.g.position;
  P.mvB = knife.c.dur * TS;
  V_('malhit', x, z);
  SFX.knifehit();
  if (!e.t.crate) {
    malApply(e, knife.pow, knife.c);
  }
  if (e.pl) {
    const rival = e.pl;
    rival.chan = null;
    rival.cast = null;
    windCancel(rival);
  }
}
// Advances a blade and stops it on the first enemy inside the strip it swept this frame. Returns true when it is spent.
function knifeStep(knife, dt) {
  const balanceRow = knife.c;
  const position = knife.m.position;
  const startDistance = knife.s;
  const wantedDistance = Math.min(balanceRow.range, startDistance + NECRO.bolt.sp * dt);
  let hitWall = false;
  while (knife.s < wantedDistance && !hitWall) {
    knife.s = Math.min(wantedDistance, knife.s + 0.4);
    position.x = knife.x + knife.sx * knife.s;
    position.z = knife.z + knife.sz * knife.s;
    hitWall = inPillar(position);
  }
  let hitEnemy = null;
  let closestAlong = 1e9;
  for (const e of E) {
    if (e.dead || e.t.crate || (e.pl && (e.pl.dash > 0 || e.pl.inv > 0))) {
      continue;
    }
    const relX = e.g.position.x - knife.x;
    const relZ = e.g.position.z - knife.z;
    const along = relX * knife.sx + relZ * knife.sz;
    const isInsideStrip = along > -0.3 && along <= knife.s + e.cr && along < closestAlong;
    if (isInsideStrip && Math.abs(relX * knife.sz - relZ * knife.sx) < balanceRow.width + e.cr) {
      hitEnemy = e;
      closestAlong = along;
    }
  }
  if (hitEnemy) {
    knifeHit(knife, hitEnemy);
  }
  return !!hitEnemy || hitWall || knife.s >= balanceRow.range;
}
// Host/solo, once per frame: advances every blade in flight and removes the spent ones.
function dagWorldTick(dt) {
  for (let knifeIndex = DKN.length - 1; knifeIndex >= 0; knifeIndex--) {
    const knife = DKN[knifeIndex];
    withPS(knife.ow, 's0', () => {
      if (knifeStep(knife, dt)) {
        kill(knife.m);
        DKN.splice(knifeIndex, 1);
      }
    });
  }
}
// Class reset hook: removes all blades and skulls.
function dagReset() {
  for (const knife of DKN) {
    kill(knife.m);
  }
  for (const skull of DSKULL.values()) {
    kill(skull);
  }
  DKN.length = 0;
  DSKULL.clear();
}

// --- Visuals (host and guests) ---
// Green and violet skull floating over anyone under the malign blade.
const MSKULL = new THREE.Group();
{
  const VIOLET = 0x9a40e0;
  const GREEN = 0x70ff40;
  const DARK = 0x14081c;
  // Gives a part a glowing material of the given color and returns it.
  const glowing = (part, color) => {
    part.material = MB(color);
    return part;
  };
  MSKULL.add(
    glowing(SP(0.2, 0, 0, 0.02, 0, [1, 0.95, 0.9]), VIOLET),
    glowing(B(0.2, 0.1, 0.16, 0, 0, -0.17, 0.03), GREEN),
    glowing(SP(0.062, 0, 0.075, 0.01, 0.155), DARK),
    glowing(SP(0.062, 0, -0.075, 0.01, 0.155), DARK),
    glowing(SP(0.03, 0, 0.075, 0.01, 0.2), GREEN),
    glowing(SP(0.03, 0, -0.075, 0.01, 0.2), GREEN),
    glowing(CN(0.035, 0.07, 3, 0, 0, -0.065, 0.18).rotateX(PI), DARK)
  );
  for (let toothIndex = -1; toothIndex <= 1; toothIndex++) {
    MSKULL.add(glowing(B(0.022, 0.075, 0.02, 0, toothIndex * 0.05, -0.17, 0.12), DARK));
  }
}
// Per-frame visuals: keeps one floating skull over every marked player and enemy and removes stale ones.
function dagFxTick() {
  const seen = new Set();
  const yaw = Math.atan2(off.x, off.z);
  // Places (creating if needed) the skull for a key at a position, height and scale, with occasional sparks.
  const put = (key, position, height, scale) => {
    let skull = DSKULL.get(key);
    if (!skull) {
      skull = MSKULL.clone();
      S.add(skull);
      DSKULL.set(key, skull);
    }
    skull.position.set(position.x, height + Math.sin(T * 6) * 0.08, position.z);
    skull.rotation.y = yaw;
    skull.scale.setScalar(scale * (1 + Math.sin(T * 9) * 0.06));
    seen.add(key);
    if (Math.random() < 0.12) {
      glow(position.x + rnd(-0.3, 0.3), height - 0.2, position.z + rnd(-0.3, 0.3), Math.random() < 0.5 ? 0x70ff40 : 0xb050ff, {
        vy: 0.8,
        size: 0.3,
        life: 0.45,
      });
    }
  };
  for (const pl of PL) {
    if (!pl.down && !pl.gone && pl.fxb & FXB.mal && !stlHidden(pl)) {
      put(pl, pl.p, 4.1, 1.7);
    }
  }
  for (const e of E) {
    if (!e.dead && !e.pvp && (NET.role == 'guest' ? e.vst | 0 : enemyBits(e)) & 64) {
      put(e, e.g.position, 2.5 * e.t.s + 1, 1.5);
    }
  }
  for (const [key, skull] of DSKULL) {
    if (!seen.has(key)) {
      kill(skull);
      DSKULL.delete(key);
    }
  }
}

// Stealth look, applied before each render: see-through for you and allies, hidden (body, bars, name) for enemies.
const GHOSTM = new Map();
// Returns the cached see-through copy of a material.
const ghostOf = (material) => {
  let ghost = GHOSTM.get(material);
  if (!ghost) {
    ghost = material.clone();
    ghost.onBeforeCompile = material.onBeforeCompile;
    ghost.customProgramCacheKey = material.customProgramCacheKey;
    ghost.transparent = true;
    ghost.opacity = material.opacity * 0.35;
    ghost.depthWrite = false;
    GHOSTM.set(material, ghost);
  }
  return ghost;
};
// Swaps every mesh of a player between its solid and see-through materials.
function ghostSet(pl, on) {
  pl.g.traverse((part) => {
    if (!part.isMesh) {
      return;
    }
    const userData = part.userData;
    if (on) {
      if (!userData.solidMat) {
        userData.solidMat = part.material;
        part.material = ghostOf(part.material);
      }
    } else if (userData.solidMat) {
      part.material = userData.solidMat;
      delete userData.solidMat;
    }
  });
  pl.ghosted = on;
}
// War Trance: whole body glows red (Kyuubi-style aura), pulsing. Cloned materials are cached per original.
const REDM = new Map();
const REDC = new THREE.Color(1, 0.28, 0.2);
// Returns the cached red-tinted copy of a material.
const redOf = (material) => {
  let redMaterial = REDM.get(material);
  if (!redMaterial) {
    redMaterial = material.clone();
    redMaterial.onBeforeCompile = material.onBeforeCompile;
    redMaterial.customProgramCacheKey = material.customProgramCacheKey;
    if (redMaterial.color) {
      redMaterial.color.multiply(REDC);
    }
    redMaterial.userData = {};
    REDM.set(material, redMaterial);
  }
  return redMaterial;
};
// Applies or removes the pulsing red glow on a player's whole body.
function tranceTint(pl, on) {
  const selectionRing = pl.g.userData.sel;
  if (on) {
    const pulse = 0.45 + 0.25 * Math.sin(T * 9);
    for (const redMaterial of REDM.values()) {
      if (redMaterial.emissive) {
        redMaterial.emissive.setRGB(0.9 * pulse, 0.06 * pulse, 0.02 * pulse);
      }
    }
  }
  pl.g.traverse((part) => {
    if (!part.isMesh || part === selectionRing || (part.material.transparent && !part.userData.redSrc)) {
      return;
    }
    const userData = part.userData;
    if (on) {
      if (!userData.redSrc) {
        userData.redSrc = part.material;
        part.material = redOf(part.material);
      }
    } else if (userData.redSrc) {
      part.material = userData.redSrc;
      delete userData.redSrc;
    }
  });
  pl.tinted = on;
}
// Applies the stealth (ghost / hidden) and War Trance (red tint) looks to every player before rendering.
function stealthView() {
  if (!LP) {
    return;
  }
  for (const pl of PL) {
    const isStealthed = !pl.down && !pl.gone && state != 'menu' && isStl(pl);
    const isAllied = ally(pl, viewPl());
    const isTranced = !isStealthed && !pl.down && !pl.gone && state != 'menu' && pl.fxb & FXB.trance;
    if (isTranced || pl.tinted) {
      tranceTint(pl, !!isTranced);
    }
    if (isStealthed && isAllied) {
      ghostSet(pl, true);
    } else if (pl.ghosted) {
      ghostSet(pl, false);
    }
    if (isStealthed && !isAllied) {
      pl.hid = 1;
      pl.g.visible = false;
      pl.bar.visible = false;
      for (const hiddenPart of [pl.bsk, pl.irune, pl.rvBar]) {
        if (hiddenPart) {
          hiddenPart.visible = false;
        }
      }
      if (pl.nt) {
        css(pl.nt, 'display', 'none');
      }
    } else if (pl.hid) {
      pl.hid = 0;
      if (!pl.gone) {
        pl.g.visible = true;
        pl.bar.visible = true;
      }
    }
  }
}
classHooks({ end: dagEnd, playerTick: dagTick, lateTick: dagWorldTick, reset: dagReset });
defClass(12, {
  skill: dagSkill,
  pose: [0, 0, 0],
  // Blocks stealth (skill 1) while recently damaged; returns true when blocked.
  guard: (skillIndex) => {
    if (skillIndex == 1 && P.noStl > 0) {
      if (P === LP) {
        pop(P.p, lk('passive.you_were_recently_damaged'), '#c9a0ff');
      }
      return true;
    }
  },
});
defDamage({
  // Outgoing damage multiplier: backstab bonus unless the hit is flagged (q) or not from behind.
  out: (A, e, q) => {
    if (q || !backstab(A, e)) {
      return 1;
    }
    V_('backstab', e.g.position.x, e.g.position.z);
    return 1 + DAGGERS.back.extra;
  },
  // Taking non-DoT damage locks stealth for a while.
  onHurt: (pl, kind) => {
    if (kind != 'dot') {
      pl.noStl = nv(DAGGERS.stealth, 1).sinDamage * TS;
    }
  },
});
// Speed multiplier: stealth speed and the malign blade speed bonus.
defSpeed((pl) => (pl.stl > 0 ? nv(DAGGERS.stealth, 1).vel : 1) * (pl.mvB > 0 ? 1 + nv(DAGGERS.blade, 0).vel : 1));
defClass(12, { swingVel: CHARACTER.velOnAttackClawsDaggers });
defStatus({
  fields: { slowD: 0, mal: null },
  holds: ['slowD'],
  tick: malTick,
  slow: (e) => (e.slowD > 0 ? (e.slowDk ?? DAGGERS.blade.slow) : null),
});
defClass(12, { attack: dagAttack });
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(12, {
  tips: ({ DAGGERS, D, sk, f }) => [
    [
      tl('skill.evil_blade'),
      tl('skill.throws_a_blade_in_a_straight', [
        DAGGERS.blade.range,
        nr(DAGGERS.blade.vel * 100),
        nr((1 - DAGGERS.blade.slow) * 100),
        rt(DAGGERS.blade.dur),
        f(100 * DAGGERS.blade.healthMax * sk),
        DAGGERS.blade.ap ? tl('skill.damage', [nr(apAdd(DAGGERS.blade.ap) * sk), apTxt(DAGGERS.blade.ap * sk)]) : '',
        DAGGERS.blade.pulses,
        rt(DAGGERS.blade.damageDur),
      ]),
    ],
    [
      tl('skill.stealth'),
      tl('skill.for_s_you_are_invisible_to', [
        rt(DAGGERS.stealth.dur),
        nr(DAGGERS.stealth.vel * 100),
        f(DAGGERS.stealth.attack),
        f(DAGGERS.stealth.power),
        rt(DAGGERS.stealth.sinDamage),
        f(100 * stealthHealPct()),
        apPt(DAGGERS.stealth.apHeal),
        rt(DAGGERS.stealth.healDur),
      ]),
    ],
    [
      tl('skill.stab_slash'),
      tl('skill.strikes_in_a_arc_toward_the', [
        DAGGERS.slash.arc,
        DAGGERS.slash.range,
        nr(D(DAGGERS.slash.damage, DAGGERS.slash.ap) * sk),
        apTxt(DAGGERS.slash.ap * sk),
      ]),
    ],
  ],
});
defClass(12, {
  basicTip: () => {
    const weapon = WPN[P.w];
    return tl('levelup.cuts_in_a_arc_toward_the', [weapon.arc, weapon.rng, nr(DAGGERS.back.extra * 100)]);
  },
});
// Damaging skill slots that deal physical damage (armor) instead of magic.
defClass(12, { physicalSkills: [false, false, true] });
defClass(12, { weaponName: 'levelup.dual_daggers' });
defClass(12, { animSet: 'dual' }); // weapon family of the animation clips

// Aim preview: the blade throw is a line, the slash is a cone. Returns null for the other skill.
function daggersAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const blade = nv(DAGGERS.blade, 0);
    return { line: blade.range, wide: blade.width * 2, c: 0x80ff50 };
  }
  if (skillIndex === 2) {
    const slash = nv(DAGGERS.slash, 2);
    return { cone: slash.arc, r: slash.range, c: 0xb050ff };
  }
  return null;
}

// The second skill's button is greyed out while the player was recently damaged (it cannot be used).
function daggersButtonDimmed(skillIndex) {
  return skillIndex === 1 && P.noStl > 0;
}

defClass(12, {
  mesh: 17,
  offhand: 1,
  anim: { dual: 1 },
  aim: daggersAimSpec,
  dim: daggersButtonDimmed,
});
// Passive slot: ic icon, n name, d() text, st(p) -> {v: counter, f: 0..1 fill} while active, else null.
defClass(12, {
  passive: {
    ic: '🗡️',
    n: tl('passive.backstab'),
    d: () => tl('passive.damage_to_enemies_you_hit_from', [nr(DAGGERS.back.extra * 100)]),
  },
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(27, (L, s, f1) => {
  if (P.stl > 0) {
    L.push({
      id: 'stl',
      ic: '👤',
      n: tl('skill.stealth'),
      v: '',
      t: P.stl,
      T: nv(DAGGERS.stealth, 1).dur * TS,
      c: '#9a70d0',
      tip: tl('buff.stealth_invisible_to_others_and_you', [nr(nv(DAGGERS.stealth, 1).vel * 100), s(P.stl)]),
    });
  }
  if (P.stlH > 0) {
    const healPerSecond = dec(P.stlHr * TS);
    L.push({
      id: 'stlh',
      ic: '💚',
      n: tl('buff.stealth_recovery_name'),
      v: '+' + healPerSecond + '/s',
      t: P.stlH,
      T: nv(DAGGERS.stealth, 1).healDur * TS,
      c: '#4cd964',
      tip: tl('buff.stealth_recovery', [healPerSecond, dec(P.stlHr * P.stlH), s(P.stlH)]),
    });
  }
  if (P.ambAtk || P.ambSk) {
    L.push({
      id: 'amb',
      ic: '🗡️',
      n: tl('buff.ambush'),
      v: [
        P.ambAtk ? tl('buff.ambush_attack', [String(nv(DAGGERS.stealth, 1).attack).replace('.', I18N.dec)]) : '',
        P.ambSk ? tl('buff.ambush_power', [String(nv(DAGGERS.stealth, 1).power).replace('.', I18N.dec)]) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      t: null,
      c: '#d060ff',
      tip: tl('buff.ambush_bonus_on_leaving_stealth_spent'),
    });
  }
  if (P.mvB > 0) {
    L.push({
      id: 'mvb',
      ic: '☠️',
      n: tl('skill.evil_blade'),
      v: '+' + nr(nv(DAGGERS.blade, 0).vel * 100) + '%',
      t: P.mvB,
      T: nv(DAGGERS.blade, 0).dur * TS,
      c: '#80ff50',
      tip: tl('buff.evil_blade_movement_speed_remaining_s', [nr(nv(DAGGERS.blade, 0).vel * 100), s(P.mvB)]),
    });
  }
});
