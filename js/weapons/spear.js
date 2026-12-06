// Two-handed spear (weapon 9): straight thrust, arcane lance, multi thrust and heroic charge.
// Times are in seconds (x TS when used); ability damage = abilityDmg(damage, ap) = skill-level damage + AD/AP x ratio.
// w: half-width of a straight thrust or throw. speed: units per game-time unit, like the dash (22).
// SPEAR is in constants/class_stats/spear.js.
// Passive: every thrust or spin that damages a rival orc gives a stack of move speed; a new stack restarts the timer.
// spearHurt returns whether the hit landed on a rival orc (not dodged or immune).
function spearHurt(e, damage, isBasic) {
  const damageDealtBefore = P.dd || 0;
  if (isBasic) {
    basicHurt(e, damage, true);
  } else {
    hurt(e, damage);
  }
  return !!e.pvp && (P.dd || 0) > damageDealtBefore;
}
// Adds one passive move speed stack (up to the max) and restarts its timer.
function spearStack() {
  const balanceRow = SPEAR.passive;
  P.lzS = Math.min(balanceRow.max, (P.lzT > 0 ? P.lzS || 0 : 0) + 1);
  P.lzT = balanceRow.dur * TS;
}
// Move speed bonus (fraction) of the passive stacks of player pl.
const spearMs = (pl) => (pl.lzT > 0 ? pl.lzS * SPEAR.passive.ms : 0);
// Damages every enemy within half-width w of the segment of length len that starts at the player, facing forward.
// kb: knockback strength; isBasic: basic attack (wider damage spread, basic damage path).
function lineHit(len, halfWidth, damage, knockback, isBasic) {
  const spread = isBasic ? 0.15 : 0.05;
  const facingAngle = P.g.rotation.y;
  const dirX = Math.sin(facingAngle);
  const dirZ = Math.cos(facingAngle);
  let hitRivalOrc = false;
  for (const e of E) {
    if (e.dead) {
      continue;
    }
    const relX = e.g.position.x - P.p.x;
    const relZ = e.g.position.z - P.p.z;
    const alongLine = relX * dirX + relZ * dirZ;
    const sideOffset = Math.abs(relX * dirZ - relZ * dirX);
    if (alongLine > -0.3 && alongLine < len + e.cr && sideOffset < halfWidth + e.cr) {
      const hitDamage = damage * rnd(1 - spread, 1 + spread);
      if (spearHurt(e, hitDamage, isBasic)) {
        hitRivalOrc = true;
      }
      knock(e, P.p, knockback);
    }
  }
  if (hitRivalOrc) {
    spearStack();
  }
}
// Basic attack: straight thrust.
function spearAttack() {
  P.lanceThrow = 0;
  const balanceRow = SPEAR.basic;
  SFX.swing();
  V_('thrust', P.p.x, P.p.z, P.g.rotation.y, balanceRow.len);
  lineHit(balanceRow.len, balanceRow.w, atkDmg(), 0.8, true);
}
// Casts skill number skillIndex (1 multi thrust, 2 heroic charge). The arcane lance (0) is the 'spear_lance' charge.
function spearSkill(skillIndex) {
  P.lanceThrow = 0;
  // The flurry doesn't pin the caster: it can walk, and every thrust goes toward the cursor.
  if (skillIndex == 1) {
    const balanceRow = nv(SPEAR.multi, 1);
    P.flur = {
      n: balanceRow.n,
      iv: (balanceRow.dur * TS) / balanceRow.n,
      t: 0.001,
      d: (abilityDmg(balanceRow.damage, balanceRow.ap, 's1') * skillDmgMult()) / balanceRow.n,
      st: 0,
      total: balanceRow.n, // thrusts of this cast
      hits: new Map(), // enemy -> thrusts of this cast that damaged it
    };
  }
  if (skillIndex == 2) {
    heroicStart();
  }
}

// --- Arcane Lance (skill 1): hold to charge, release to throw ---
// The charge state runs for the whole allowed hold (maxHold); full power is reached after `time` of it.
// Share 0..1 of full power reached at holdShare (0..1 of the allowed hold, as chargeK gives it).
function lanceChargeOf(holdShare) {
  const lanceRow = SPEAR.lance;
  return Math.min(1, (holdShare * lanceRow.maxHold) / lanceRow.time);
}
// Throw range at chargeShare (0..1 of full power).
function lanceRange(lanceRow, chargeShare) {
  return lanceRow.rangeMin + (lanceRow.rangeMax - lanceRow.rangeMin) * chargeShare;
}
// Full damage of a throw at chargeShare, AD ratio included; the impact deals half and a wall the other half.
function lanceDamage(lanceRow, chargeShare) {
  const baseDamage = lanceRow.damageMin + (lanceRow.damageMax - lanceRow.damageMin) * chargeShare;
  return abilityDmg(baseDamage, lanceRow.ad, 's0') * skillDmgMult();
}
// Extra charge state: remembers whether the charge began during the multi thrust.
function lanceChargeStart() {
  return { duringFlurry: !!P.flur };
}
// Per frame while charging: a charge begun during the multi thrust throws itself at its cap (multiCharge share of
// full power). Otherwise it rings once at full power, and bots throw as soon as it is reached.
function lanceChargeTick(charge) {
  if (charge.duringFlurry) {
    const cappedTime = SPEAR.lance.multiCharge * SPEAR.lance.time * TS;
    if (charge.t >= cappedTime) {
      charge.t = cappedTime; // a long frame can't add power past the cap
      chargeRelease();
    }
    return;
  }
  const isFull = lanceChargeOf(charge.t / charge.mx) >= 1;
  if (!isFull || charge.full) {
    return;
  }
  charge.full = true;
  ring(P.p.x, P.p.z, 1.5, 0x60e0ff);
  SFX.charged();
  if (P.bot) {
    chargeRelease();
  }
}
// Key released, or the allowed hold ran out (holdShare 1): throws the lance, or cancels it with the mana back.
function lanceRelease(holdShare) {
  P.cd[0] = P.cmx[0] = CDM[0] * cdm(0);
  if (holdShare >= 1) {
    P.mp = Math.min(P.mmp, P.mp + mcost(P.w, 0, P.up[0]));
    pop(P.p, lk('float.lance_fizzled'), '#80e8ff');
    return;
  }
  const lanceRow = nv(SPEAR.lance, 0);
  const chargeShare = lanceChargeOf(holdShare);
  const facingAngle = P.g.rotation.y;
  const range = lanceRange(lanceRow, chargeShare);
  P.lanceShot = {
    x: P.p.x,
    z: P.p.z,
    dirX: Math.sin(facingAngle),
    dirZ: Math.cos(facingAngle),
    travelled: 0,
    range,
    damage: lanceDamage(lanceRow, chargeShare),
  };
  P.sw = 0.3;
  P.lanceThrow = LANCE_THROW_TIME * TS;
  SFX.pierce();
  V_('lancethrow', pid(), P.p.x, P.p.z, facingAngle, range, lanceRow.speed);
}
const LANCE_THROW_TIME = 0.5; // seconds of the javelin throw animation
// Progress 0..1 of the throw animation (0 = not throwing). The host reads the timer; guests and replays the synced value (ltW).
function lanceThrowProgress(pl) {
  if (pl.lanceThrow === undefined) {
    return pl.ltW || 0;
  }
  if (!(pl.lanceThrow > 0)) {
    return 0;
  }
  return Math.max(0.01, 1 - pl.lanceThrow / (LANCE_THROW_TIME * TS));
}
defPlayerSync(
  (pl) => Math.round(lanceThrowProgress(pl) * 100), // throw progress x100
  (pl, value) => {
    pl.ltW = (value | 0) / 100;
  }
);
// Counts down the throw animation; runs as the lancer.
function lanceThrowTick(dt) {
  if (P.lanceThrow > 0) {
    P.lanceThrow = Math.max(0, P.lanceThrow - dt);
  }
}
// First enemy the lance at (x,z) touches, or null.
function lanceTargetAt(x, z, halfWidth) {
  for (const e of E) {
    if (e.dead || e.t.crate) {
      continue;
    }
    if (Math.hypot(e.g.position.x - x, e.g.position.z - z) < halfWidth + e.cr) {
      return e;
    }
  }
  return null;
}
// True when the lance at (x,z) hits a pillar, a half wall or the arena edge.
function lanceBlocked(x, z) {
  const arenaRadius = ARENA.on ? ARENA.R : AR;
  return inGround({ x, z }) || Math.hypot(x, z) > arenaRadius;
}
// Flies the thrown lance in short steps (so a slow frame can't skip a body); runs as its owner P.
function lanceShotTick(dt) {
  const shot = P.lanceShot;
  if (!shot) {
    return;
  }
  const lanceRow = nv(SPEAR.lance, 0);
  let remaining = Math.min(shot.range - shot.travelled, lanceRow.speed * dt);
  while (remaining > 0) {
    const step = Math.min(remaining, 0.4);
    remaining -= step;
    const nextX = shot.x + shot.dirX * step;
    const nextZ = shot.z + shot.dirZ * step;
    if (lanceBlocked(nextX, nextZ)) {
      lanceStop(shot);
      return;
    }
    shot.x = nextX;
    shot.z = nextZ;
    shot.travelled += step;
    const target = lanceTargetAt(shot.x, shot.z, lanceRow.w);
    if (target) {
      tmRun('s0', null, () => lanceImpact(shot, target));
      lanceStop(shot);
      return;
    }
  }
  if (shot.travelled >= shot.range - 1e-6) {
    lanceStop(shot);
  }
}
// Ends the flight (hit, wall or full range) for everyone.
function lanceStop(shot) {
  P.lanceShot = null;
  V_('lancestop', pid(), shot.x, shot.z);
}
// The lance hits target: half the damage, then a push over the rest of the range; a wall at the end of the push
// deals the other half, stuns and starts the heal.
function lanceImpact(shot, target) {
  const lanceRow = nv(SPEAR.lance, 0);
  const halfDamage = shot.damage / 2;
  let hitRivalOrc = spearHurt(target, halfDamage * rnd(0.95, 1.05), false);
  const pushDistance = shot.range - shot.travelled;
  const pushFrom = { x: target.g.position.x - shot.dirX, z: target.g.position.z - shot.dirZ };
  kbShove(target, pushFrom, pushDistance, () => {
    tmRun('s0', null, () => {
      if (spearHurt(target, halfDamage * rnd(0.95, 1.05), false)) {
        spearStack();
      }
      lanceWallStun(target, lanceRow.stun);
      lanceHealStart(lanceRow);
      pop(target.g.position, lk('float.lance_wall'), '#80e8ff');
    });
  });
  if (hitRivalOrc) {
    spearStack();
  }
}
// Stuns e for seconds (a regular stun: crowd control reduction shortens it on rival orcs).
function lanceWallStun(e, seconds) {
  if (e.dead || e.t.crate) {
    return;
  }
  e.stun = Math.max(e.stun || 0, seconds * TS);
  e.dz = e.stun;
  e.ap = 0;
}
// Heal per second of the wall hit: level value + AP ratio.
function lanceHealRate(lanceRow) {
  return lanceRow.heal + supportAdd(lanceRow.healAp, 's0');
}
// Starts the heal over time on the lancer and every ally near the lancer right now.
function lanceHealStart(lanceRow) {
  const perSecond = lanceHealRate(lanceRow);
  const allies = PL.filter((pl) => {
    if (pl.down || pl.gone || !ally(pl, P) || pl.cube > 0) {
      return false;
    }
    return Math.hypot(pl.p.x - P.p.x, pl.p.z - P.p.z) <= lanceRow.healR;
  });
  P.lanceHeals = (P.lanceHeals || []).concat(
    allies.map((pl) => ({ pl, left: lanceRow.healDur * TS, rate: perSecond / TS }))
  );
  V_('lanceheal', P.p.x, P.p.z, lanceRow.healR);
}
// Ticks the heals over time the lancer started; runs as the lancer.
function lanceHealTick(dt) {
  if (!P.lanceHeals || !P.lanceHeals.length) {
    return;
  }
  for (const heal of P.lanceHeals) {
    const step = Math.min(dt, heal.left);
    heal.left -= step;
    if (!heal.pl.down && !heal.pl.gone) {
      tmHeal(heal.pl, heal.rate * step, 's0', P);
    }
  }
  P.lanceHeals = P.lanceHeals.filter((heal) => heal.left > 0);
}
// Aim preview while charging (everyone sees it): the throw line, growing with the charge.
function lanceViewMake() {
  const group = new THREE.Group();
  const addQuad = (color, opacity, x, z, width, quadLength) => {
    const quad = flat(geo('Plane', 1, 1), fx(color, opacity, { depthWrite: false }), x, 0, z);
    quad.scale.set(width, quadLength, 1);
    group.add(quad);
  };
  addQuad(0x60e0ff, 0.22, 0, 0.5, 1, 1);
  for (const x of [-0.5, 0.5]) {
    addQuad(0xe0ffff, 0.9, x, 0.5, 0.06, 1);
  }
  S.add(group);
  return [group];
}
// Places the preview at the charging player, scaled to the range at its current charge (holdShare).
function lanceViewUpdate(meshes, pl, holdShare) {
  const group = meshes[0];
  const lanceRow = nv(SPEAR.lance, 0, pl);
  group.position.set(pl.p.x, 0.12, pl.p.z);
  group.rotation.y = pl.g.rotation.y;
  group.scale.set(lanceRow.w * 2, 1, lanceRange(lanceRow, lanceChargeOf(holdShare)));
}
defCharge('spear_lance', {
  w: 9,
  slot: 0,
  dashCancel: true, // dashing cuts the charge
  cdOnRelease: true, // cooldown starts when the lance leaves
  hold: 1, // keeps facing the cursor
  time: () => SPEAR.lance.maxHold, // the whole allowed hold; full power comes at SPEAR.lance.time
  vel: () => SPEAR.lance.moveMult, // walks slower while charging
  start: lanceChargeStart,
  tick: lanceChargeTick,
  release: lanceRelease,
  view: { own: false, make: lanceViewMake, update: lanceViewUpdate },
});
// Charge progress 0..1 for the javelin pose (0 = not charging). The host reads the charge; guests and replays the synced value (lzW).
function lanceWind(pl) {
  if (!pl.chg) {
    return pl.lzW || 0;
  }
  if (pl.chg.kind != 'spear_lance') {
    return 0;
  }
  return Math.max(0.01, lanceChargeOf(chargeK(pl)));
}
defPlayerSync(
  (pl) => Math.round(lanceWind(pl) * 100), // lance charge x100
  (pl, value) => {
    pl.lzW = (value | 0) / 100;
  }
);

// --- Heroic Charge (skill 3): dash, crouch, spin and knock up ---
const HEROIC_SPIN_POSE = 0.45; // seconds of the spin pose after the crouch
// Dashes toward the cursor (up to the dash range) and then crouches before the spin.
function heroicStart() {
  const heroicRow = nv(SPEAR.heroic, 2);
  const target = aimPoint(heroicRow.dash, heroicRow.dash);
  const dx = target.x - P.p.x;
  const dz = target.z - P.p.z;
  const distance = Math.hypot(dx, dz);
  P.heroic = {
    dirX: distance ? dx / distance : 0,
    dirZ: distance ? dz / distance : 0,
    left: distance,
    t: heroicRow.crouch * TS,
  };
  P.dest = null;
  P.cast = null;
}
// Per frame: the dash in short steps (no tunnelling through walls), then the crouch countdown and the spin.
function heroicTick(dt) {
  const heroic = P.heroic;
  if (!heroic) {
    return;
  }
  const heroicRow = nv(SPEAR.heroic, 2);
  if (heroic.dirX || heroic.dirZ) {
    P.g.rotation.y = Math.atan2(heroic.dirX, heroic.dirZ);
  }
  P.aimT = 0;
  if (heroic.left > 0) {
    let remaining = Math.min(heroic.left, heroicRow.speed * dt);
    heroic.left -= remaining;
    for (; remaining > 0; remaining -= 0.4) {
      const step = Math.min(remaining, 0.4);
      P.p.x += heroic.dirX * step;
      P.p.z += heroic.dirZ * step;
      solid(P.p, 0.5);
    }
    return;
  }
  heroic.t -= dt;
  if (heroic.t <= 0) {
    tmRun('s2', null, heroicSpin);
  }
}
// Knock-up time of the heroic charge: the level value, +apScale of it per 100 AP of the caster.
function heroicUpTime(heroicRow, pl = P) {
  return heroicRow.up * (1 + (heroicRow.apScale * (pl.ap || 0)) / 100);
}
// The spin: knocks up every enemy around; they take the max health damage and the slow when they land.
function heroicSpin() {
  const heroicRow = nv(SPEAR.heroic, 2);
  const { x, z } = P.p;
  P.heroic = null;
  P.spin = HEROIC_SPIN_POSE;
  P.spinA = P.g.rotation.y;
  ring(x, z, heroicRow.r, 0x60e0ff);
  V_('lancespin', x, z, heroicRow.r);
  SFX.whirl();
  const upTime = heroicUpTime(heroicRow);
  let hitRivalOrc = false;
  eachE(
    x,
    z,
    heroicRow.r,
    (e) => {
      if (e.t.crate) {
        return;
      }
      applyKnockUp(e, upTime, heroicLand);
      if (e.pvp) {
        hitRivalOrc = true;
      }
    },
    true
  );
  if (hitRivalOrc) {
    spearStack();
  }
}
// A knocked-up enemy lands: true damage of a share of its max health and the slow. Runs as the lancer.
function heroicLand(e) {
  const heroicRow = nv(SPEAR.heroic, 2);
  tmRun('s2', null, () => hurt(e, e.max * heroicRow.healthPct, false, false));
  e.heroicSlowTime = heroicRow.slowDur * TS;
  e.heroicSlowPower = heroicRow.slow;
}
// Movement multiplier of the landing slow, or null when it is over.
function heroicSlowFactor(e) {
  if (!(e.heroicSlowTime > 0)) {
    return null;
  }
  return 1 - e.heroicSlowPower;
}
// Removes the landing slow from a purged unit.
function heroicSlowPurge(e) {
  e.heroicSlowTime = 0;
}
defStatus({
  fields: { heroicSlowTime: 0, heroicSlowPower: 0 },
  timers: ['heroicSlowTime'],
  holds: ['heroicSlowTime'],
  slow: heroicSlowFactor,
  purge: heroicSlowPurge,
});
// Crouch progress 0..1 (0 = not crouching). The host reads the state; guests and replays the synced value (hcW).
function heroicW(pl) {
  const heroic = pl.heroic;
  if (!heroic) {
    return pl.hcW || 0;
  }
  if (heroic.left > 0) {
    return 0;
  }
  const crouchTime = nv(SPEAR.heroic, 2, pl).crouch * TS;
  return Math.max(0.01, Math.min(1, 1 - heroic.t / crouchTime));
}
defPlayerSync(
  (pl) => Math.round(heroicW(pl) * 100), // crouch progress x100
  (pl, value) => {
    pl.hcW = (value | 0) / 100;
  }
);
// Ground telegraph of the coming spin (everyone): the radius and a fill that reaches the edge on the spin.
const HEROIC_IND = new Map();
function heroicMark() {
  const group = new THREE.Group();
  const edge = flat(geo('Ring', 0.94, 1, 48), fx(0xe0ffff, 0.9, { depthWrite: false }));
  const area = flat(geo('Circle', 1, 48), fx(0x60e0ff, 0.18, { depthWrite: false }));
  const fill = flat(geo('Circle', 1, 48), fx(0x60e0ff, 0.35, { depthWrite: false }));
  group.add(edge, area, fill);
  group.userData.fill = fill;
  S.add(group);
  return group;
}
// Creates, updates and removes the spin telegraph of every player.
function heroicFx() {
  for (const [pl, indicator] of HEROIC_IND) {
    if (!PL.includes(pl)) {
      kill(indicator);
      HEROIC_IND.delete(pl);
    }
  }
  for (const pl of PL) {
    const isHidden = state == 'over' || pl.down || pl.gone;
    const crouch = isHidden ? 0 : heroicW(pl);
    let indicator = HEROIC_IND.get(pl);
    if (!crouch) {
      if (indicator) {
        kill(indicator);
        HEROIC_IND.delete(pl);
      }
      continue;
    }
    if (!indicator) {
      indicator = heroicMark();
      HEROIC_IND.set(pl, indicator);
    }
    const radius = nv(SPEAR.heroic, 2, pl).r;
    indicator.position.set(pl.p.x, 0.12, pl.p.z);
    indicator.scale.set(radius, 1, radius);
    indicator.userData.fill.scale.set(crouch, crouch, 1);
  }
}
classHooks({ fxTick: heroicFx });
// Runs the multi thrust: every f.iv seconds one cone thrust toward the cursor; stops when all thrusts are out.
function flurryTick(dt) {
  const flurry = P.flur;
  const balanceRow = nv(SPEAR.multi, 1);
  flurry.t -= dt;
  while (flurry.t <= 0 && flurry.n > 0) {
    flurry.n--;
    flurry.t += flurry.iv;
    aimCur(flurry.iv + 0.05);
    P.rgSw = 0.3;
    const facingAngle = P.g.rotation.y;
    SFX.swing();
    V_('stab', P.p.x, P.p.z, facingAngle, balanceRow.r, balanceRow.arc);
    let hitRivalOrc = false;
    for (const e of E) {
      if (e.dead) {
        continue;
      }
      const dx = e.g.position.x - P.p.x;
      const dz = e.g.position.z - P.p.z;
      const angleOffset = Math.atan2(dx, dz) - facingAngle;
      const isOutOfReach = Math.hypot(dx, dz) >= balanceRow.r + e.cr;
      const isOutOfArc = Math.abs(Math.atan2(Math.sin(angleOffset), Math.cos(angleOffset))) > (balanceRow.arc * PI) / 360;
      if (isOutOfReach || isOutOfArc) {
        continue;
      }
      const damageDealtBefore = P.dd || 0;
      if (spearHurt(e, flurry.d * rnd(0.95, 1.05), false)) {
        hitRivalOrc = true;
      }
      const isDamaged = e.t.dummy || (P.dd || 0) > damageDealtBefore;
      if (isDamaged) {
        flurry.hits.set(e, (flurry.hits.get(e) || 0) + 1);
      }
      knock(e, P.p, 0.15);
    }
    // One cast of the flurry only grants so many stacks.
    if (hitRivalOrc && flurry.st < balanceRow.stacks) {
      flurry.st++;
      spearStack();
    }
  }
  if (flurry.n <= 0) {
    P.flur = null;
    const isPerfect = [...flurry.hits.values()].includes(flurry.total);
    if (isPerfect) {
      flurryRewardStart(balanceRow);
    }
  }
}
// Total health the perfect multi thrust restores to each target: level value + AP ratio.
function flurryRewardHeal(multiRow) {
  return multiRow.rewardHeal + supportAdd(multiRow.rewardHealAp, 's1');
}
// Total mana the perfect multi thrust restores to each target: level value + AP ratio.
function flurryRewardMana(multiRow) {
  return multiRow.rewardMana + apAdd(multiRow.rewardManaAp);
}
// Starts the restore over time and the aura on the lancer and every ally near the lancer right now.
function flurryRewardStart(multiRow) {
  const duration = multiRow.rewardDur * TS;
  const healRate = flurryRewardHeal(multiRow) / duration;
  const manaRate = flurryRewardMana(multiRow) / duration;
  const allies = PL.filter((pl) => {
    if (pl.down || pl.gone || !ally(pl, P) || pl.cube > 0) {
      return false;
    }
    return Math.hypot(pl.p.x - P.p.x, pl.p.z - P.p.z) <= multiRow.rewardR;
  });
  P.flurryRewards = P.flurryRewards || [];
  for (const pl of allies) {
    P.flurryRewards.push({
      pl,
      left: duration,
      healRate, // health per game-time unit
      manaRate: classUsesEnergy(pl.w) ? 0 : manaRate, // mana per game-time unit; energy bars get none
    });
    V_('flurryaura', pid(pl), duration);
  }
}
// Ticks the restores the lancer started; runs as the lancer.
function flurryRewardTick(dt) {
  if (!P.flurryRewards || !P.flurryRewards.length) {
    return;
  }
  for (const reward of P.flurryRewards) {
    const step = Math.min(dt, reward.left);
    reward.left -= step;
    const target = reward.pl;
    if (target.down || target.gone) {
      continue;
    }
    tmHeal(target, reward.healRate * step, 's1', P);
    target.mp = Math.min(target.mmp, target.mp + reward.manaRate * step);
  }
  P.flurryRewards = P.flurryRewards.filter((reward) => reward.left > 0);
}
// Aura colors of the perfect multi thrust: green, light blue and light orange.
const FLURRY_AURA_COLORS = [0x50e070, 0x80d8ff, 0xffc080];
// Draws the three-color aura that follows player playerIndex for duration (game time).
function flurryAuraFx(playerIndex, duration) {
  const pl = PL[playerIndex];
  if (!pl || stlHidden(pl)) {
    return;
  }
  FLURRY_AURA_COLORS.forEach((color, colorIndex) => {
    const radius = 1.7 - colorIndex * 0.4;
    const spin = colorIndex % 2 ? -3 : 3;
    decal('glow', pl.p.x, pl.p.z, radius, color, { follow: pl.p, life: duration, spin, from: 0.6 });
    decal('rune', pl.p.x, pl.p.z, radius, color, { follow: pl.p, life: duration, spin: -spin, from: 0.6 });
  });
  let nextSpark = 0;
  vobj(new THREE.Group(), duration, (effect) => {
    if (effect.t < nextSpark) {
      return;
    }
    nextSpark = effect.t + duration / 20;
    for (const color of FLURRY_AURA_COLORS) {
      const angle = rnd(0, PI * 2);
      const x = pl.p.x + Math.cos(angle) * 0.8;
      const z = pl.p.z + Math.sin(angle) * 0.8;
      glow(x, 0.3, z, color, { vy: rnd(1.5, 3), size: 0.35, life: 0.45 });
    }
  });
}
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, { flurryaura: flurryAuraFx });
// Clears the flurry and its restores, thrown lance, heals, heroic charge and passive stacks (fall or new round).
function spearEnd(pl) {
  pl.flur = null;
  pl.flurryRewards = null;
  pl.lanceShot = null;
  pl.lanceThrow = undefined;
  pl.ltW = 0;
  pl.lanceHeals = null;
  pl.heroic = null;
  pl.lzS = 0;
  pl.lzT = 0;
  pl.lzK = 0;
}
// Passive stacks; guests and replays read them from the snapshot (lzK).
function spearStacks(pl) {
  if (NET.role == 'guest') {
    return pl.lzK | 0;
  }
  return pl.lzT > 0 ? pl.lzS || 0 : 0;
}
// One small spear per stack circling the lancer, seen by everyone, so rivals can read the charge. Cosmetic.
// LZ_ORB: orbit radius and height, spear scale and turns in radians per second.
const LZ_ORB = { r: 1.5, y: 1.2, s: 1.4, w: 3.4 };
const LANCES = new Map();
// Builds one small decorative spear (shaft, tip, collar and tassel) and adds it to the scene.
function miniLance() {
  const group = new THREE.Group();
  const addPart = (type, args, color, z) => {
    const partMesh = mesh(geo(type, ...args), 0, 0, 0, z, MB(color));
    partMesh.rotation.x = PI / 2;
    group.add(partMesh);
  };
  addPart('Cylinder', [0.028, 0.028, 0.72, 6], 0x8a5a30, 0);
  addPart('Cone', [0.095, 0.3, 4], 0xe0ffff, 0.5);
  addPart('Cylinder', [0.058, 0.058, 0.07, 6], 0x80e8ff, 0.33);
  addPart('Cone', [0.07, 0.16, 5], 0xd8402a, 0.24);
  group.scale.setScalar(LZ_ORB.s);
  S.add(group);
  return group;
}
// Keeps one small spear per passive stack circling each lancer; creates and removes them as stacks change.
function lanceFx() {
  for (const [pl, lances] of LANCES) {
    if (!PL.includes(pl)) {
      lances.forEach(kill);
      LANCES.delete(pl);
    }
  }
  for (const pl of PL) {
    const isHidden = state == 'over' || pl.down || pl.gone || stlHidden(pl);
    const stackCount = isHidden ? 0 : spearStacks(pl);
    let lances = LANCES.get(pl);
    if (!lances) {
      if (!stackCount) {
        continue;
      }
      lances = [];
      LANCES.set(pl, lances);
    }
    while (lances.length < stackCount) {
      lances.push(miniLance());
    }
    while (lances.length > stackCount) {
      kill(lances.pop());
    }
    if (!stackCount) {
      LANCES.delete(pl);
      continue;
    }
    // Evenly spaced, each one pointing the way it flies.
    lances.forEach((lance, lanceIndex) => {
      const orbitAngle = (T / TS) * LZ_ORB.w + (lanceIndex * PI * 2) / stackCount;
      lance.position.set(
        pl.p.x + Math.sin(orbitAngle) * LZ_ORB.r,
        LZ_ORB.y + Math.sin((T / TS) * 4 + lanceIndex * 1.7) * 0.07,
        pl.p.z + Math.cos(orbitAngle) * LZ_ORB.r
      );
      lance.rotation.y = orbitAngle + PI / 2;
    });
  }
}

// --- Two-handed grip ---
// The spear hangs from the torso (not from a hand) and each arm is aimed at its grip point on the shaft every frame.
// SPEAR_GRIP: distance from the shoulder to the hand, where the rear hand sits along the model, and the front hand's range.
const SPEAR_GRIP = { arm: 0.69, rear: 0.15, front: [0.35, 0.85] };
// Wraps the spear model in a torso-mounted group and returns it.
function spearMount(model) {
  const mount = new THREE.Group();
  mount.userData.bone = 1;
  model.position.set(0, 0.65, -SPEAR_GRIP.rear);
  mount.add(model);
  mount.rotation.order = 'YXZ';
  mount.position.set(0.4, 0.42, 0.24);
  return mount;
}
const _spA = V();
const _spB = V();
const _spH = V();
// Two-bone IK: bends the elbow (fore) just enough for the hand to reach target (torso coordinates), then turns the
// shoulder so the hand lands on it. Out of reach, the arm straightens and stretches a little.
// elbowPole (optional): direction the elbow should point to.
const ARM_UP = -ELBOW.y;
const ARM_LO = SPEAR_GRIP.arm - ARM_UP;
function armTo(arm, fore, target, elbowPole) {
  const toTarget = _spA.copy(target).sub(arm.position);
  const distance = toTarget.length() || 1e-3;
  const upperLen = ARM_UP;
  const lowerLen = ARM_LO;
  const reachDistance = Math.min(distance, upperLen + lowerLen);
  let bend = 0;
  if (fore) {
    const bendCosine = (reachDistance * reachDistance - upperLen * upperLen - lowerLen * lowerLen) / (2 * upperLen * lowerLen);
    bend = Math.acos(Math.max(-1, Math.min(1, bendCosine)));
    fore.rotation.x = -bend;
  }
  _spH.set(0, -upperLen - lowerLen * Math.cos(bend), lowerLen * Math.sin(bend)).normalize();
  const aimDir = toTarget.divideScalar(distance);
  arm.quaternion.setFromUnitVectors(_spH, aimDir);
  if (elbowPole) {
    turnElbow(arm, aimDir, elbowPole);
  }
  if (fore) {
    arm.scale.y = Math.min(1.35, Math.max(1, distance / (upperLen + lowerLen)));
  } else {
    arm.scale.y = Math.max(0.75, Math.min(1.35, distance / SPEAR_GRIP.arm));
  }
}
const _spElbow = V();
const _spPole = V();
const _spCross = V();
const _spRoll = new THREE.Quaternion();
// Rolls the arm around the shoulder-to-hand axis (aimDir) until the elbow points toward pole.
function turnElbow(arm, aimDir, pole) {
  _spElbow.set(0, -1, 0).applyQuaternion(arm.quaternion).projectOnPlane(aimDir);
  const wanted = pole.clone().projectOnPlane(aimDir);
  const sine = aimDir.dot(_spCross.crossVectors(_spElbow, wanted));
  const cosine = _spElbow.dot(wanted);
  arm.quaternion.premultiply(_spRoll.setFromAxisAngle(aimDir, Math.atan2(sine, cosine)));
}
// Javelin hold of the charging arcane lance, in torso coordinates. hand: rear hand over the shoulder (x is added to the
// shoulder's).
const SPEAR_JAVELIN = {
  start: { y: 0.5, z: 0.24 }, // hand height and depth where the lift begins
  hand: { x: 0.3, y: 1.52, z: -0.08 }, // hand over the shoulder
  drawBack: 0.16, // how much further back the hand goes at full charge
  pitch: 0.12, // tip raise, radians
  twist: 0.55, // torso turn that draws the throwing shoulder back
  twistCharge: 0.25, // extra torso turn at full charge
  aimHand: { x: 0.12, y: 1.02, z: 0.85 }, // free hand, facing forward (x is added to its shoulder's)
  liftShare: 0.2, // share of the charge it takes to get the spear up
};
// Holds the lance over the shoulder with one hand while the free arm aims forward. charge: 0..1 of full power.
function javelinPose(figure, charge) {
  const hold = SPEAR_JAVELIN;
  const lifted = Math.min(1, charge / hold.liftShare);
  const torsoTwist = hold.twist + hold.twistCharge * charge;
  const shoulderX = figure.ax;
  figure.up.rotation.y = torsoTwist;
  figure.hd.rotation.y = -torsoTwist * 0.85;
  const spearGroup = figure.lance;
  const raisedZ = hold.hand.z - hold.drawBack * charge;
  spearGroup.position.set(
    shoulderX + hold.hand.x * lifted,
    hold.start.y + (hold.hand.y - hold.start.y) * lifted,
    hold.start.z + (raisedZ - hold.start.z) * lifted
  );
  // The torso is twisted, so the spear turns back to keep pointing forward.
  spearGroup.rotation.set(-hold.pitch * lifted, -torsoTwist, 0);
  figure.wp.position.set(shoulderX, 0.87, 0);
  armTo(figure.wp, figure.fR, spearGroup.position, _spPole.set(0.6, -1, 0.3));
  figure.aL.position.set(-shoulderX, 0.87, 0);
  const aimHand = { ...hold.aimHand, x: -shoulderX + hold.aimHand.x };
  armTo(figure.aL, figure.fL, torsoPoint(aimHand, torsoTwist), _spPole.set(-0.5, -1, 0));
}
// Converts a point written facing forward into the coordinates of a torso twisted by torsoTwist.
function torsoPoint(point, torsoTwist) {
  const cosTwist = Math.cos(torsoTwist);
  const sinTwist = Math.sin(torsoTwist);
  return _spB.set(point.x * cosTwist - point.z * sinTwist, point.y, point.x * sinTwist + point.z * cosTwist);
}
// Keyframes of the javelin throw, from the fully charged hold to the two-handed guard.
// at: share of the animation; twist: torso turn; hand: rear hand in torso coordinates (x is added to its shoulder's);
// free: free hand facing forward (x is added to its shoulder's); yaw, pitch: lance direction.
const SPEAR_THROW = [
  // cocked
  { at: 0, twist: 0.8, hand: { x: 0.3, y: 1.52, z: -0.24 }, free: { x: 0.12, y: 1.02, z: 0.85 }, yaw: 0, pitch: 0.12 },
  // release, arm stretched forward
  { at: 0.2, twist: -0.3, hand: { x: 0.05, y: 1.32, z: 0.68 }, free: { x: -0.12, y: 0.85, z: 0.3 }, yaw: 0, pitch: 0 },
  // follow through, arm down across the body
  { at: 0.4, twist: -0.6, hand: { x: -0.4, y: 0.55, z: 0.5 }, free: { x: -0.2, y: 0.7, z: -0.3 }, yaw: -0.2, pitch: -0.2 },
  // a new lance in hand
  { at: 0.65, twist: -0.4, hand: { x: -0.35, y: 0.5, z: 0.48 }, free: { x: -0.15, y: 0.65, z: -0.15 }, yaw: -0.3, pitch: -0.1 },
  // guard
  { at: 1, twist: 0.5, hand: { x: -0.35, y: 0.42, z: 0.41 }, free: { x: 0.88, y: 0.42, z: 0.56 }, yaw: -0.42, pitch: 0.12 },
];
const SPEAR_THROW_REGRIP = 0.65; // share of the animation where the lance shows up in hand again
// Mix of the two throw keyframes around progress (0..1).
function throwFrame(progress) {
  let next = 1;
  while (next < SPEAR_THROW.length - 1 && SPEAR_THROW[next].at < progress) {
    next++;
  }
  const from = SPEAR_THROW[next - 1];
  const to = SPEAR_THROW[next];
  const share = Math.max(0, Math.min(1, (progress - from.at) / (to.at - from.at)));
  const mix = (a, b) => a + (b - a) * share;
  const mixPoint = (a, b) => ({ x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z) });
  return {
    twist: mix(from.twist, to.twist),
    hand: mixPoint(from.hand, to.hand),
    free: mixPoint(from.free, to.free),
    yaw: mix(from.yaw, to.yaw),
    pitch: mix(from.pitch, to.pitch),
  };
}
// Throws the lance like a javelin: whip forward, follow through (empty-handed), then back to the guard.
function throwPose(figure, progress) {
  const frame = throwFrame(progress);
  const shoulderX = figure.ax;
  figure.up.rotation.y = frame.twist;
  figure.hd.rotation.y = -frame.twist * 0.85;
  const spearGroup = figure.lance;
  const hasLance = progress >= SPEAR_THROW_REGRIP;
  spearGroup.visible = hasLance;
  spearGroup.position.set(shoulderX + frame.hand.x, frame.hand.y, frame.hand.z);
  spearGroup.rotation.set(-frame.pitch, frame.yaw - frame.twist, 0);
  figure.wp.position.set(shoulderX, 0.87, 0);
  // The elbow is steered only while empty-handed, so the arm ends like the guard's.
  const elbowPole = hasLance ? null : _spPole.set(0.6, -1, 0.3);
  armTo(figure.wp, figure.fR, spearGroup.position, elbowPole);
  figure.aL.position.set(-shoulderX, 0.87, 0);
  const freeHand = { ...frame.free, x: -shoulderX + frame.free.x };
  armTo(figure.aL, figure.fL, torsoPoint(freeHand, frame.twist));
}
// True when a state with its own spear pose (spin, crouch, revive, stun, fear, dash) overrides the javelin ones.
function hasOtherSpearPose(figureState) {
  return !!(
    figureState.spin > 0 ||
    figureState.crouch > 0 ||
    figureState.rev ||
    figureState.dz ||
    figureState.zz ||
    figureState.fear ||
    figureState.dash > 0
  );
}
// Runs after anim()'s regular pose and replaces torso twist, arms and spear. Poses are written facing forward:
// x,y,z: rear hand; yaw: negative angles the tip across the body; pitch: positive raises the tip; torsoTwist: torso twist.
function spearPose(figure, mov, swing, figureState) {
  figure.lance.visible = true;
  if (figureState && !hasOtherSpearPose(figureState)) {
    if (figureState.toss > 0) {
      throwPose(figure, figureState.toss);
      return;
    }
    if (figureState.wind > 0 && !(swing > 0)) {
      javelinPose(figure, figureState.wind);
      return;
    }
  }
  const lerp = (from, to, amount) => from + (to - from) * amount;
  const spearGroup = figure.lance;
  const armX = figure.ax;
  const bob = mov ? Math.sin(T * 24) * 0.02 : Math.sin(T * 3) * 0.015;
  let x = 0.42;
  let y = 0.42 + bob;
  let z = 0.24;
  let yaw = -0.42;
  let pitch = 0.12;
  let torsoTwist = 0.5;
  let reach = 0;
  let isTwoHanded = true;
  if (figureState && figureState.spin > 0) {
    x = 0.45;
    y = 0.55;
    z = 0.5;
    yaw = -1.45;
    pitch = 0;
    torsoTwist = 0;
  } else if (figureState && figureState.crouch > 0) {
    // Heroic charge crouch: the spear is held low and level, drawn back for the spin.
    x = 0.45;
    y = 0.22;
    z = 0.1;
    yaw = -1.2;
    pitch = -0.05;
    torsoTwist = 0.5 + 0.4 * figureState.crouch;
  } else if (figureState && (figureState.rev || figureState.dz || figureState.zz)) {
    isTwoHanded = false;
    x = armX + 0.12;
    y = 0.2;
    z = 0.35;
    yaw = 0;
    pitch = figureState.rev ? 1.35 : -0.35;
    torsoTwist = 0;
  } else if (figureState && figureState.fear) {
    // Feared: the spear is waved overhead in one hand, the free arm keeps flailing.
    isTwoHanded = false;
    x = armX + 0.14;
    y = 1.55 + Math.sin(T * 19) * 0.1;
    z = 0.2;
    yaw = 0;
    pitch = 1.25 + Math.sin(T * 9.5) * 0.25;
    torsoTwist = 0;
  } else if (figureState && figureState.dash > 0) {
    x = 0.4;
    y = 0.4;
    z = 0.18;
    yaw = -0.28;
    pitch = 0;
    torsoTwist = 0.4;
  } else if (swing > 0) {
    const progress = Math.max(0, Math.min(1, 1 - swing / 0.3));
    const pullback = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.2);
    const thrustFade = progress > 0.7 ? (1 - progress) / 0.3 : 1;
    const thrustOut = progress < 0.2 ? 0 : Math.min(1, (progress - 0.2) / 0.2) * thrustFade;
    z += -0.2 * pullback + 0.42 * thrustOut;
    x -= 0.1 * thrustOut;
    yaw = lerp(yaw, -0.16, thrustOut);
    pitch = lerp(pitch, 0, Math.max(pullback, thrustOut));
    torsoTwist += 0.25 * pullback - 0.35 * thrustOut;
    reach = thrustOut;
  } else if (figureState && figureState.cast) {
    const cast = figureState.cast;
    const castPulse = Math.sin(Math.max(0, Math.min(1, 1 - cast.t / cast.d)) * PI);
    y += 0.6 * castPulse;
    pitch += 0.45 * castPulse;
  }
  figure.up.rotation.y = torsoTwist;
  figure.hd.rotation.y = -torsoTwist * 0.85;
  // The torso is twisted, so undo that turn to keep the spear where the pose asks.
  const cosTwist = Math.cos(torsoTwist);
  const sinTwist = Math.sin(torsoTwist);
  spearGroup.position.set(x * cosTwist - z * sinTwist, y, x * sinTwist + z * cosTwist);
  spearGroup.rotation.set(-pitch, yaw - torsoTwist, 0);
  figure.wp.position.set(armX, 0.87, 0.2 * reach);
  figure.aL.position.set(isTwoHanded ? -armX + 0.12 : -armX, isTwoHanded ? 0.84 : 0.87, isTwoHanded ? 0.2 : 0);
  armTo(figure.wp, figure.fR, spearGroup.position);
  if (!isTwoHanded) {
    figure.aL.scale.y = 1;
    figure.aL.rotation.y = 0;
    return;
  }
  const shaftDir = _spB.set(0, 0, 1).applyEuler(spearGroup.rotation);
  const gripAlongShaft = _spA.copy(figure.aL.position).sub(spearGroup.position).dot(shaftDir);
  const frontGrip = Math.max(SPEAR_GRIP.front[0], Math.min(SPEAR_GRIP.front[1], gripAlongShaft));
  armTo(figure.aL, figure.fL, shaftDir.multiplyScalar(frontGrip).add(spearGroup.position));
}
// Falling: arms back to their resting shoulders and size.
function spearDrop(figure) {
  figure.lance.visible = true;
  for (const [arm, x] of [
    [figure.aL, -figure.ax],
    [figure.wp, figure.ax],
  ]) {
    arm.position.set(x, 0.87, 0);
    arm.scale.y = 1;
    arm.rotation.y = 0;
  }
}
classHooks({ end: spearEnd });
classHooks({
  // A stun cancels the multi thrust and the heroic charge (the thrown lance keeps flying).
  interrupt: (pl) => {
    pl.flur = null;
    pl.heroic = null;
    if (pl.lanceThrow > 0) {
      pl.lanceThrow = 0;
    }
  },
  // Any crowd control (stun, root, fear, silence) on the lancer cancels the heroic charge before its spin.
  cc: (pl) => {
    pl.heroic = null;
  },
  // Per frame, as the lancer: the thrown lance, the heals and restores it started and the heroic charge.
  playerTick: (dt) => {
    tmRun('s0', null, () => lanceShotTick(dt));
    tmRun('s0', null, () => lanceHealTick(dt));
    tmRun('s1', null, () => flurryRewardTick(dt));
    heroicTick(dt);
    lanceThrowTick(dt);
  },
});
// Registers the skill, cast poses and the guard that blocks recasting the flurry while it runs.
defClass(9, { skill: spearSkill, pose: [0, 0, 'shout'], guard: (skillIndex) => skillIndex == 1 && !!P.flur });
defSpeed((pl) => 1 + spearMs(pl));
defClass(9, { attack: spearAttack, noAttack: () => !!P.flur });
defClass(9, {
  busy: () => !!P.heroic, // no skills, basic attacks or dash while dashing or crouching
  moveLocked: (pl) => !!pl.heroic, // the heroic charge steers the lancer
  animState: (pl) => ({ wind: lanceWind(pl), toss: lanceThrowProgress(pl), crouch: heroicW(pl) }), // charging, throwing and crouching poses
});
// Formatted tooltip values of the arcane lance at its resolved level row (lanceRow) and skill multiplier sk.
function lanceTipArgs(lanceRow, sk, apx) {
  const halfRatio = (lanceRow.ad / 2) * sk;
  const lowDamage = (abilityDmg(lanceRow.damageMin, lanceRow.ad) * sk) / 2;
  const highDamage = (abilityDmg(lanceRow.damageMax, lanceRow.ad) * sk) / 2;
  return [
    tipNum(rt(lanceRow.time)),
    tipNum(lanceRow.rangeMin),
    tipNum(lanceRow.rangeMax),
    tipNum(rt(lanceRow.maxHold)),
    tipDmg(lowDamage, halfRatio),
    tipDmg(highDamage, halfRatio),
    tipNum(rt(lanceRow.stun)),
    tipNum(rt(lanceRow.healR)),
    tipNum(nr(lanceRow.heal)) + apx(lanceRow.healAp),
    tipNum(nr(lanceRow.healDur)),
  ];
}
// Formatted tooltip values of the multi thrust at its resolved level row; totalDamage already includes sk.
function multiTipArgs(multiRow, totalDamage, sk, apx) {
  return [
    tipNum(rt(multiRow.dur)),
    tipNum(multiRow.n),
    tipNum(multiRow.arc + '°'),
    tipNum(multiRow.r),
    tipDmg(totalDamage, multiRow.ap * sk),
    tipNum(multiRow.stacks),
    tipNum(nr(SPEAR.lance.multiCharge * 100) + '%'),
    tipNum(nr(multiRow.rewardMana)) + apx(multiRow.rewardManaAp),
    tipNum(nr(multiRow.rewardHeal)) + apx(multiRow.rewardHealAp),
    tipNum(multiRow.rewardR),
    tipNum(nr(multiRow.rewardDur)),
  ];
}
// Formatted tooltip values of the heroic charge at its resolved level row.
function heroicTipArgs(heroicRow) {
  return [
    tipNum(heroicRow.dash),
    tipNum(rt(heroicRow.crouch)),
    tipNum(heroicRow.r),
    tipNum(rt(heroicUpTime(heroicRow))),
    tipApPer100(heroicRow.apScale * 100),
    tipNum(nr(heroicRow.healthPct * 100) + '%'),
    tipNum(nr(heroicRow.slow * 100) + '%'),
    tipNum(rt(heroicRow.slowDur)),
  ];
}
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(9, {
  tips: ({ SPEAR, D, sk, apx }) => [
    [tl('skill.arcane_lance'), tl('skill.arcane_lance_desc', lanceTipArgs(SPEAR.lance, sk, apx))],
    [
      tl('skill.multi_thrust'),
      tl('skill.for_s_you_launch_thrusts_in', multiTipArgs(SPEAR.multi, D(SPEAR.multi.damage, SPEAR.multi.ap) * sk, sk, apx)),
    ],
    [tl('skill.heroic_charge'), tl('skill.heroic_charge_desc', heroicTipArgs(SPEAR.heroic))],
  ],
});
defClass(9, {
  basicTip: () =>
    tl('levelup.thrust_in_a_straight_line_toward', [
      SPEAR.basic.len,
      nr(SPEAR.passive.ms * 100),
      SPEAR.passive.dur,
      SPEAR.passive.max,
    ]),
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(9, { damageStyle: SPEAR_DAMAGE });
defClass(9, { weaponName: 'levelup.two_handed_spear' });
defClass(9, { animSet: 'spear' }); // weapon family of the animation clips

// Aim preview: the heroic charge lands on a circle; the arcane lance shows its own line while charging (defCharge view).
function spearAimSpec(skillIndex) {
  if (skillIndex === 1) {
    const multi = nv(SPEAR.multi, 1);
    return { cone: multi.arc, r: multi.r, c: 0x60e0ff };
  }
  if (skillIndex === 2) {
    const heroicRow = nv(SPEAR.heroic, 2);
    return { def: heroicRow.dash, max: heroicRow.dash, r: heroicRow.r, c: 0x60e0ff };
  }
  return null;
}

defClass(9, {
  mesh: 14, // weapon model id
  // The spear hangs from a mount group instead of the hand; the figure keeps it as userData.lance.
  mount: spearMount, // returns the group holding the model
  mountKey: 'lance', // figure userData key for the mount
  aim: spearAimSpec, // aim preview spec
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(9, {
  passive: {
    ic: '💨',
    n: tl('passive.momentum'),
    d: () =>
      tl('passive.every_basic_attack_or_power_that', [
        nr(SPEAR.passive.ms * 100),
        SPEAR.passive.dur,
        SPEAR.passive.max,
      ]),
    st: (p) => (p.lzT > 0 ? { v: '×' + p.lzS, f: p.lzT / (SPEAR.passive.dur * TS) } : null),
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(21, (L, s, f1) => {
  if (P.lzT > 0) {
    const balanceRow = SPEAR.passive;
    const speedPercent = nr(spearMs(P) * 100);
    L.push({
      id: 'lz',
      ic: '💨',
      n: tl('buff.momentum') + P.lzS,
      v: '+' + speedPercent + '%',
      t: P.lzT,
      T: balanceRow.dur * TS,
      c: '#80e8ff',
      tip: tl('buff.lancer_momentum_movement_speed_each_hit', [P.lzS, balanceRow.max, speedPercent, s(P.lzT)]),
    });
  }
});
