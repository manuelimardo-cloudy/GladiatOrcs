// Druid skills and skill dispatch.
// Skill numbers (STONESKIN, TRANCE, DRUID, AXE...) live in constants/orc_stats.js.
const novaRadius = () => TOTEMS.fire.empowered.novaRadius; // empowered fire totem nova radius
// Ally under the druid's cursor (within 16), otherwise the druid.
function allyAim() {
  let target = P;
  if (cursorAim()) {
    let bestDistance = 2.5;
    for (const pl of PL) {
      if (pl === P || pl.down || !ally(pl, P)) {
        continue;
      }
      const cursorDistance = Math.hypot(pl.p.x - CUR.x, pl.p.z - CUR.z);
      const isInRange = Math.hypot(pl.p.x - P.p.x, pl.p.z - P.p.z) < 16;
      if (cursorDistance < bestDistance && isInRange) {
        bestDistance = cursorDistance;
        target = pl;
      }
    }
  }
  return target;
}
// Draws a link line from the druid to an ally (local and for guests) plus a floating icon on the ally.
function allyLink(target, color, icon, iconColor) {
  const p = P.p;
  if (target === P) {
    return;
  }
  FLS.push({ m: lInd(p, target.p.x - p.x, target.p.z - p.z, dist(target.p, p), color, 0.8), t: 0 });
  emit('fls', [p.x, p.z, target.p.x - p.x, target.p.z - p.z, dist(target.p, p), color]);
  pop(target.p, icon, iconColor);
}
// The armor explodes around its wearer when it breaks or runs out; the damage belongs to the druid.
function skinTick(dt) {
  const skin = P.skin;
  if (skin) {
    skin.t -= dt;
    if (skin.t > 0 && skin.t < STONESKIN.warning * TS) {
      skin.wn = (skin.wn || 0) - dt;
      if (skin.wn <= 0) {
        SFX.skinwarn();
        skin.wn = Math.max(0.12 * TS, skin.t * 0.3);
      }
    }
    if (skin.t <= 0 || skin.hp <= 0) {
      P.skin = null;
      const { x, z } = P.p;
      const position = P.p.clone();
      if (state != 'over') {
        withPS(skin.ow, 's2', () => {
          ring(x, z, skin.r, 0xc8b890);
          V_('rocks', x, z, skin.r);
          burst(position, 0x9a9488, 18);
          burst(position, 0x9cff7a, 8);
          SFX.skinboom();
          let enemiesHit = 0;
          eachE(x, z, skin.r, (e) => {
            enemiesHit++;
            hurt(e, skin.d);
          });
          if (enemiesHit) {
            druidAddFlow(P);
          }
        });
      }
    }
  }
  P.skinOn = !!P.skin;
}
// One rising colored particle with a soft glow, used by most druid effects.
const spark = (x, y, z, color, vy, life) => {
  SPARKS.add(particle(x, y, z, color, { vy: vy / TS, grav: 0, spin: 4 / TS, fade: 1.2 / TS, life, life0: 1 }));
  glow(x, y, z, color, { vy, size: 0.45, life: life / 1.2, alpha: 0.5 });
};
// Two sparks at position p (a point with x,y,z).
function trail(p) {
  for (let sparkIndex = 0; sparkIndex < 2; sparkIndex++) {
    const color = sparkIndex ? 0xffffff : 0x7fe8ff;
    spark(p.x + rnd(-0.15, 0.15), p.y + rnd(-0.15, 0.15), p.z + rnd(-0.15, 0.15), color, 0.1, 0.7);
  }
}
// Rejuvenecer: a seed of light flies in an arc to the ally with two spiralling leaf motes; on arrival glowing motes orbit
// the target for the HoT duration, three per stack (one violet). Cosmetic; guests replay it from 'rjb'/'rjs' events.
const RJB = [];
const RJS = [];
const REJUVENATE_MATERIALS = [
  new THREE.MeshBasicMaterial({ color: 0xeaffc8 }),
  new THREE.MeshBasicMaterial({ color: 0x9cff7a, transparent: true, opacity: 0.35, depthWrite: false }),
];
const REJUVENATE_GEOMETRIES = [new THREE.OctahedronGeometry(0.17, 0), new THREE.SphereGeometry(0.36, 10, 8)];
// Launches the seed of light from (from.x, from.z) toward player target.
function rjBolt(from, target) {
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(REJUVENATE_GEOMETRIES[0], REJUVENATE_MATERIALS[0]),
    new THREE.Mesh(REJUVENATE_GEOMETRIES[1], REJUVENATE_MATERIALS[1])
  );
  group.position.set(from.x, 1.3, from.z);
  S.add(group);
  RJB.push({
    g: group,
    fx: from.x,
    fz: from.z,
    tg: target,
    t: 0,
    d: Math.max(0.28, Math.hypot(target.p.x - from.x, target.p.z - from.z) / 20),
    ph: rnd(0, PI * 2),
  });
}
// Orbiting motes last ORBIT_DURATION seconds, MOTES_PER_STACK per stack; the graphics stop growing at MAX_MOTE_STACKS stacks.
const ORBIT_DURATION = 10;
const MOTES_PER_STACK = 3;
const MAX_MOTE_STACKS = 6;
const RJV = 0xb478ff;
const VIOLET_MOTE_MATERIAL = new THREE.MeshBasicMaterial({
  color: RJV,
  transparent: true,
  opacity: 0.35,
  depthWrite: false,
});
const rjStacks = (pl) => Math.max(1, Math.min(MAX_MOTE_STACKS, pl.rjs ? pl.rjs.length : 0));
// Orbiting mote number moteIndex; every third one is violet.
function rejuvenateMote(moteIndex) {
  const group = new THREE.Group();
  const isViolet = moteIndex % MOTES_PER_STACK == 2;
  group.add(
    new THREE.Mesh(REJUVENATE_GEOMETRIES[0], REJUVENATE_MATERIALS[0]),
    new THREE.Mesh(REJUVENATE_GEOMETRIES[1], isViolet ? VIOLET_MOTE_MATERIAL : REJUVENATE_MATERIALS[1])
  );
  group.scale.setScalar(0.01);
  S.add(group);
  return group;
}
// Starts the orbiting motes on target, or refreshes them if they already orbit it.
function rjSpiral(target) {
  const existing = RJS.find((spiral) => spiral.tg === target);
  if (existing) {
    existing.t = Math.min(existing.t, 0.4);
    return;
  }
  RJS.push({ tg: target, t: 0, acc: 0, ms: [], ph: rnd(0, PI * 2) });
}
// Splash on whoever receives it, bigger with each stack.
function rejuvenateArrive(target) {
  const p = target.p;
  const stacks = rjStacks(target);
  burst(p, 0x9cff7a, 28 * stacks);
  burst(p, RJV, 7 * stacks);
  for (let stackIndex = 0; stackIndex < stacks; stackIndex++) {
    ring(p.x, p.z, 2.5 + stackIndex * 0.4, 0x9cff7a);
  }
  ring(p.x, p.z, 1.8, RJV);
}
const RTP = []; // Entangling Roots casts in progress
const ROOT_FIELDS = []; // rooting zones left on the ground after a cast
const ROOT_FIELD_LINGER = 0.1; // seconds the zone effects outlast the last frame a unit stood on it
// Whether e is a living rival of the zone owner.
function isRootFoe(zone, e) {
  const isDead = withPS(zone.ow, 's0', () => e.dead);
  const isAlly = e.pl && ally(zone.ow, e.pl);
  return !isDead && !isAlly;
}
// Resolves pending Entangling Roots casts: roots the enemies inside and leaves a rooting zone behind.
function rootsTick(dt) {
  for (let zoneIndex = RTP.length - 1; zoneIndex >= 0; zoneIndex--) {
    const zone = RTP[zoneIndex];
    zone.t -= dt;
    if (zone.t > 0) {
      continue;
    }
    RTP.splice(zoneIndex, 1);
    const hitIds = [];
    const rooted = new Set();
    V_('roots', zone.tp.x, zone.tp.z, zone.r, zone.dur / TS);
    V_('rootField', zone.tp.x, zone.tp.z, zone.r, zone.dur / TS, PL.indexOf(zone.ow));
    SFX.rootburst();
    for (const e of E) {
      if (!isRootFoe(zone, e) || zone.tp.distanceTo(e.g.position) >= zone.r) {
        continue;
      }
      e.root = Math.max(e.root || 0, zone.hold);
      burst(e.g.position, 0x7a5a2a, 6);
      rootEnemy(e, zone.hold);
      rooted.add(e);
      hitIds.push(e.id);
    }
    if (hitIds.length) {
      SFX.rootgrab();
      druidAddFlow(zone.ow);
    }
    ROOT_FIELDS.push({
      ...zone,
      rooted, // caught by the cast: no zone damage until their root ends
      ticksLeft: zone.ticks,
      nextTick: zone.interval,
      gaveFlow: hitIds.length > 0,
    });
    emit('roots', [hitIds, zone.hold]);
  }
}
// Refreshes the slow and the healing / shield cut on e while it stands on the zone.
function rootFieldTouch(zone, e) {
  const linger = ROOT_FIELD_LINGER * TS;
  const slowFactor = 1 - zone.slow;
  const sustainFactor = 1 - zone.sustainCut;
  e.rootFieldK = e.rootFieldT > 0 ? Math.min(e.rootFieldK, slowFactor) : slowFactor;
  e.rootFieldT = linger;
  e.rootWoundK = e.rootWoundT > 0 ? Math.min(e.rootWoundK, sustainFactor) : sustainFactor;
  e.rootWoundT = linger;
}
// Per frame: applies each rooting zone to the rivals standing on it and deals its periodic damage.
function rootFieldsTick(dt) {
  for (let zoneIndex = ROOT_FIELDS.length - 1; zoneIndex >= 0; zoneIndex--) {
    const zone = ROOT_FIELDS[zoneIndex];
    for (const e of zone.rooted) {
      if (!(e.root > 0)) {
        zone.rooted.delete(e);
      }
    }
    zone.nextTick -= dt;
    const isDamageTick = zone.nextTick <= 0;
    if (isDamageTick) {
      zone.nextTick += zone.interval;
      zone.ticksLeft--;
    }
    for (const e of E) {
      if (!isRootFoe(zone, e) || zone.tp.distanceTo(e.g.position) >= zone.r) {
        continue;
      }
      rootFieldTouch(zone, e);
      if (!isDamageTick || zone.rooted.has(e)) {
        continue;
      }
      withPS(zone.ow, 's0', () => hurt(e, zone.damage, true));
      if (!zone.gaveFlow) {
        zone.gaveFlow = true;
        druidAddFlow(zone.ow);
      }
    }
    if (zone.ticksLeft <= 0) {
      ROOT_FIELDS.splice(zoneIndex, 1);
    }
  }
}
// Drops every pending cast and rooting zone (new arena round).
function rootsReset() {
  const hasStandingZones = ROOT_FIELDS.length > 0;
  RTP.length = 0;
  ROOT_FIELDS.length = 0;
  // Skipped without zones: the boot reset runs before the network event queue exists.
  if (hasStandingZones) {
    V_('rootsClear');
  }
}
// Per-frame update of the roots zones and the Rejuvenecer visuals: flying seeds and orbiting motes (dt in game time).
function rjTick(dt) {
  rootsTick(dt);
  rootFieldsTick(dt);
  const seconds = dt / TS;
  for (let boltIndex = RJB.length - 1; boltIndex >= 0; boltIndex--) {
    const bolt = RJB[boltIndex];
    const targetPos = bolt.tg.p;
    bolt.t += seconds;
    const progress = Math.min(1, bolt.t / bolt.d);
    const x = bolt.fx + (targetPos.x - bolt.fx) * progress;
    const z = bolt.fz + (targetPos.z - bolt.fz) * progress;
    const y = 1.3 + Math.sin(progress * PI) * 1.6;
    bolt.g.position.set(x, y, z);
    bolt.g.rotation.y += seconds * 9;
    bolt.g.rotation.x += seconds * 6;
    bolt.g.children[1].scale.setScalar(1 + Math.sin(bolt.t * 30) * 0.15);
    const spiralAngle = bolt.ph + bolt.t * 22;
    for (let moteIndex = 0; moteIndex < 2; moteIndex++) {
      const angle = spiralAngle + moteIndex * PI;
      const color = moteIndex ? 0xe0ff90 : 0x6fe04a;
      spark(x + Math.cos(angle) * 0.42, y + Math.sin(angle) * 0.42, z + Math.sin(angle) * 0.3, color, 0.15, 0.55);
    }
    if (Math.random() < 0.8) {
      spark(
        x + rnd(-0.12, 0.12),
        y + rnd(-0.12, 0.12),
        z + rnd(-0.12, 0.12),
        Math.random() < 0.4 ? 0xffffff : 0x9cff7a,
        -0.3,
        0.7
      );
    }
    if (progress >= 1) {
      kill(bolt.g);
      RJB.splice(boltIndex, 1);
      const arrive = () => rejuvenateArrive(bolt.tg);
      if (typeof localOnly == 'function') {
        localOnly(arrive);
      } else {
        arrive();
      }
      rjSpiral(bolt.tg);
    }
  }
  for (let spiralIndex = RJS.length - 1; spiralIndex >= 0; spiralIndex--) {
    const spiral = RJS[spiralIndex];
    const targetPos = spiral.tg.p;
    spiral.t += seconds;
    if (spiral.t >= ORBIT_DURATION || spiral.tg.down) {
      for (const mote of spiral.ms) {
        kill(mote);
      }
      RJS.splice(spiralIndex, 1);
      continue;
    }
    // grow in over .3s, shrink out over the last .5s; the orbit starts wide/fast and settles into a calm loop
    const moteScale = Math.min(1, spiral.t / 0.3, (ORBIT_DURATION - spiral.t) / 0.5) * 0.55;
    const settle = Math.min(1, spiral.t / 0.6);
    const orbitRadius = 1.35 - settle * 0.6;
    const baseAngle = spiral.ph + spiral.t * (3.2 + (1 - settle) * 6);
    spiral.acc += seconds * 22;
    const emitSparks = spiral.acc >= 1;
    if (emitSparks) {
      spiral.acc -= Math.floor(spiral.acc);
    }
    const wantedMotes = rjStacks(spiral.tg) * MOTES_PER_STACK;
    while (spiral.ms.length < wantedMotes) {
      spiral.ms.push(rejuvenateMote(spiral.ms.length));
    }
    while (spiral.ms.length > wantedMotes) {
      kill(spiral.ms.pop());
    }
    // Each stack is its own ring: another height, a bit wider, alternating direction.
    spiral.ms.forEach((mote, moteIndex) => {
      const stackIndex = (moteIndex / MOTES_PER_STACK) | 0;
      const moteInStack = moteIndex % MOTES_PER_STACK;
      const angle = baseAngle * (stackIndex % 2 ? -1 : 1) + (moteInStack * PI * 2) / MOTES_PER_STACK + stackIndex * 0.7;
      const radius = orbitRadius + stackIndex * 0.15;
      const y = [1, 0.45, 1.6][stackIndex % 3] + Math.sin(spiral.t * 2.4 + moteIndex * 2.1) * 0.28;
      mote.position.set(targetPos.x + Math.cos(angle) * radius, y, targetPos.z + Math.sin(angle) * radius);
      mote.scale.setScalar(moteScale * 1.25);
      mote.rotation.y += seconds * 7;
      mote.rotation.x += seconds * 5;
      if (emitSparks && moteScale > 0.2) {
        let sparkColor = 0x6fe04a;
        if (moteInStack == 2) {
          sparkColor = RJV;
        } else if (moteInStack) {
          sparkColor = 0xe0ff90;
        }
        spark(mote.position.x, y, mote.position.z, sparkColor, 0, 0.4);
      }
    });
  }
}
// Druid passive (Nature's Song): two independent buffs on the druid (same duration and cap):
//  - Power (violet/dark orange): +1 charge per heal or shield on an ally or self; each charge gives +bonus ability damage and healing.
//  - Flow (light blue): +1 charge per ability that damages enemies; each charge regenerates mana per second.
//    A basic attack on an enemy orc restarts the Flow timer without adding a charge.
// Active Flow charges of pl (mana regeneration).
const druidStacks = (pl) => (pl.dpT > 0 ? pl.dpS || 0 : 0);
// Mana per second given by the Flow charges of pl.
const druidMana = (pl) => {
  const balanceRow = DRUID.passive;
  return druidStacks(pl) * (balanceRow.mana + apAdd(balanceRow.ap, pl));
};
// Active Power charges of pl (ability damage and healing).
const druidPower = (pl) => (pl.bnT > 0 ? pl.bnS || 0 : 0);
const druidBonus = (pl) => 1 + druidPower(pl) * DRUID.passive.bonus; // multiplier for ability damage and healing
// Adds a Flow charge to pl and restarts its timer.
function druidAddFlow(pl) {
  const balanceRow = DRUID.passive;
  pl.dpS = Math.min(balanceRow.max, druidStacks(pl) + 1);
  pl.dpT = balanceRow.dur * TS;
}
// Restarts the Flow timer of pl without adding a charge; does nothing with no active charges.
function druidRefreshFlow(pl) {
  if (druidStacks(pl)) {
    pl.dpT = DRUID.passive.dur * TS;
  }
}
// Adds a Power charge to pl and restarts its timer.
function druidAddPower(pl) {
  const balanceRow = DRUID.passive;
  pl.bnS = Math.min(balanceRow.max, druidPower(pl) + 1);
  pl.bnT = balanceRow.dur * TS;
}
// Clears every passive charge and its snapshot copies (fall or new round).
function druidEnd(pl) {
  pl.dpS = 0;
  pl.dpT = 0;
  pl.dpK = 0;
  pl.dpF = 0;
  pl.bnS = 0;
  pl.bnT = 0;
  pl.bnK = 0;
  pl.bnF = 0;
}
// Particle auras (no rings): light blue for mana, violet and dark orange for power; denser with each charge.
// Drawn for every player (host and guests); the guest reads the charges from the snapshot (pl.dpK / pl.bnK).
const AURA_PARTICLE_MULTIPLIER = 3; // particle count multiplier (more noticeable)
function druidAura(pl, dt) {
  if (pl.down || pl.gone || stlHidden(pl)) {
    return;
  }
  const isGuest = NET.role == 'guest';
  const flowCharges = isGuest ? pl.dpK | 0 : druidStacks(pl);
  const powerCharges = isGuest ? pl.bnK | 0 : druidPower(pl);
  const p = pl.p;
  const seconds = dt / TS;
  // Flow: orbiting blue sparks, one ring per charge.
  for (let pass = 0; pass < AURA_PARTICLE_MULTIPLIER; pass++) {
    for (let charge = 0; charge < flowCharges; charge++) {
      if (Math.random() < seconds * 14) {
        const angle = T * (2 + charge) + (charge * PI) / 2;
        const radius = 0.9 + charge * 0.28;
        spark(
          p.x + Math.cos(angle) * radius,
          0.2 + charge * 0.32 + rnd(0, 0.5),
          p.z + Math.sin(angle) * radius,
          charge % 2 ? 0x2a5cff : 0x5cdcff,
          rnd(0.6, 1.4),
          0.9
        );
      }
    }
  }
  // Flow: loose sparks close to the body.
  for (let pass = 0; pass < AURA_PARTICLE_MULTIPLIER; pass++) {
    if (flowCharges && Math.random() < seconds * flowCharges * 10) {
      const angle = rnd(0, PI * 2);
      const radius = rnd(0.3, 0.8);
      spark(
        p.x + Math.cos(angle) * radius,
        rnd(0.1, 1.2),
        p.z + Math.sin(angle) * radius,
        Math.random() < 0.5 ? 0xb8f4ff : 0x3a7cff,
        rnd(0.8, 1.6),
        1
      );
    }
  }
  // Power: orbiting violet and orange sparks, one ring per charge, turning the other way.
  for (let pass = 0; pass < AURA_PARTICLE_MULTIPLIER; pass++) {
    for (let charge = 0; charge < powerCharges; charge++) {
      if (Math.random() < seconds * 14) {
        const angle = -T * (2 + charge) + (charge * PI) / 2 + PI / 4;
        const radius = 0.9 + charge * 0.28;
        spark(
          p.x + Math.cos(angle) * radius,
          0.2 + charge * 0.32 + rnd(0, 0.5),
          p.z + Math.sin(angle) * radius,
          charge % 2 ? 0xb85a10 : 0xa060ff,
          rnd(0.6, 1.4),
          0.9
        );
      }
    }
  }
  // Power: loose sparks close to the body.
  for (let pass = 0; pass < AURA_PARTICLE_MULTIPLIER; pass++) {
    if (powerCharges && Math.random() < seconds * powerCharges * 10) {
      const angle = rnd(0, PI * 2);
      const radius = rnd(0.3, 0.8);
      spark(
        p.x + Math.cos(angle) * radius,
        rnd(0.1, 1.2),
        p.z + Math.sin(angle) * radius,
        Math.random() < 0.5 ? 0xc8691a : 0x8a3cff,
        rnd(0.8, 1.6),
        1
      );
    }
  }
}
// Total healing of one Rejuvenate cast by pl. Shared with the tooltip.
const rejTotal = (pl) => {
  const balanceRow = nv(DRUID.rejuvenate, 1, pl);
  return (balanceRow.heal + supportAdd(balanceRow.apHeal, 's1', pl)) * skillDmgMult() * druidBonus(pl);
};
// A Rejuvenate pulse on a low-health target cuts the remaining Rejuvenate cooldown of its caster.
function rejuvenatePulseCooldown(target, caster) {
  const balance = DRUID.rejuvenate;
  const isLowHealth = target.hp < target.max * balance.lowHp;
  if (!isLowHealth || !caster || caster.gone) {
    return;
  }
  caster.cd[1] = Math.max(0, caster.cd[1] - balance.cdCut * TS);
}
// Casts skill number skillIndex (0 entangling roots, 1 rejuvenate, 2 stoneskin).
function druidSkill(skillIndex) {
  const p = P.p;
  const damageMult = skillDmgMult() * druidBonus(P);
  if (skillIndex == 0) {
    const balanceRow = nv(DRUID.roots, 0);
    const radius = balanceRow.radius;
    const holdTime = balanceRow.root * TS;
    const damagePerTick = abilityDmg(balanceRow.dps, balanceRow.apDps) * damageMult * balanceRow.tick;
    const { x: targetX, z: targetZ } = aimPoint(balanceRow.def, balanceRow.max);
    const targetPoint = V(targetX, 0, targetZ);
    V_('rootZone', targetX, targetZ, radius, balanceRow.cast, pid());
    burst(targetPoint, 0x7a5a2a, 10);
    RTP.push({
      t: balanceRow.cast * TS,
      tp: targetPoint,
      r: radius,
      hold: holdTime,
      dur: balanceRow.dur * TS,
      interval: balanceRow.tick * TS,
      ticks: Math.round(balanceRow.dur / balanceRow.tick),
      damage: damagePerTick,
      slow: balanceRow.slow,
      sustainCut: balanceRow.sustainCut,
      ow: P,
    });
  }
  if (skillIndex == 1) {
    const target = allyAim();
    const balanceRow = nv(DRUID.rejuvenate, 1);
    const pulses = balanceRow.pulses;
    const pulseInterval = (balanceRow.dur * TS) / pulses;
    const totalHeal = rejTotal(P);
    if (!target.rjs) {
      target.rjs = [];
    }
    target.rjs.push({ n: pulses, iv: pulseInterval, t: pulseInterval, per: totalHeal / pulses, ow: P });
    druidAddPower(P);
    if (target !== P) {
      rjBolt(p, target);
      emit('rjb', [p.x, p.z, PL.indexOf(target)]);
    } else {
      rejuvenateArrive(target);
      rjSpiral(target);
      emit('rjs', [PL.indexOf(target)]);
    }
  }
  if (skillIndex == 2) {
    const balanceRow = nv(STONESKIN, 2);
    const target = allyAim();
    const shieldHp = (balanceRow.shield + supportAdd(balanceRow.apShield, 's2')) * damageMult * sustainMult(target);
    const duration = balanceRow.dur * TS;
    target.skin = {
      hp: shieldHp,
      max: shieldHp,
      t: duration,
      dur: duration,
      r: balanceRow.r,
      d: abilityDmg(balanceRow.damage, balanceRow.ap) * damageMult,
      ow: P,
    };
    target.skinOn = true;
    tmShield(P, shieldHp, 's2');
    druidAddPower(P);
    burst(target.p, 0x9a9488, 14);
    ring(target.p.x, target.p.z, 2.5, 0xc8b890);
    allyLink(target, 0xc8b890, '🪨', '#d8d0b8');
  }
}
// Casts skill slot skillIndex of the current player P under that slot's team-match scope.
function skill(skillIndex) {
  tmRun('s' + skillIndex, null, () => skillCast(skillIndex));
}
// Whether the player cannot start skill skillIndex right now (paused, wrong state, cooldown, channeling, busy...).
function isSkillBlocked(skillIndex, classApi) {
  const isStateAllowed = state == 'play' || state == 'rest' || state == 'shop';
  const isOnCooldown = P.cd[skillIndex] > 0 && !(classApi.cdFree && classApi.cdFree(skillIndex));
  const isBlockedByChannel = P.chan && !(classApi.castInChannel && classApi.castInChannel(skillIndex));
  if (paused || !isStateAllowed || isOnCooldown || P.down || isBlockedByChannel) {
    return true;
  }
  return chargeBlocks(skillIndex) || !!(classApi.busy && classApi.busy(skillIndex));
}
// Pays the mana (or health, for classes that pay with it) of skill skillIndex; returns false if the player can't afford it.
function paySkillCost(skillIndex, classApi) {
  const cost = mcost(P.w, skillIndex, P.up[skillIndex]);
  if (classApi.payHp && classApi.payHp(skillIndex)) {
    if (P.hp <= cost) {
      if (P === LP) {
        pop(P.p, lk('passive.not_enough_health'), '#ff5060');
      }
      return false;
    }
    P.hp -= cost;
    pop(P.p, '-' + cost, '#ff5060');
    return true;
  }
  if (P.mp < cost) {
    if (P === LP) {
      pop(P.p, lk(noResourceKey(P.w)), '#7fb0ff');
    }
    return false;
  }
  P.mp -= cost;
  return true;
}
// Handles a press of skill key skillIndex: validates, pays, starts the cooldown and calls the class skill.
function skillCast(skillIndex) {
  if (P.chg && P.chg.slot == skillIndex && CHARGE[P.chg.kind].repress) {
    if (!paused && !P.down) {
      chargeRelease();
    }
    return;
  }
  const classApi = CLASS_API[P.w] || {};
  if (classApi.early && classApi.early(skillIndex)) {
    return;
  }
  if (silenced(P)) {
    if (P === LP && !P.down) {
      pop(P.p, lk('float.silenced'), '#c09aff');
    }
    return;
  }
  if (isSkillBlocked(skillIndex, classApi)) {
    return;
  }
  if (!P.up[skillIndex]) {
    if (P === LP) {
      pop(P.p, lk('passive.not_learned'), '#c9a0ff');
    }
    return;
  }
  if (P.chg && P.chg.slot == skillIndex) {
    return;
  }
  if (classApi.guard && classApi.guard(skillIndex)) {
    return;
  }
  if (!paySkillCost(skillIndex, classApi)) {
    return;
  }
  tmOf(P).casts[skillIndex]++;
  onCast();
  aimCur(0.4);
  const chargeKind = chargeKindOf(P.w, skillIndex);
  if (chargeKind && CHARGE[chargeKind].cdOnRelease) {
    chargeStart(chargeKind);
    return;
  }
  const cooldown = CDM[skillIndex] * cdm(skillIndex);
  P.cd[skillIndex] = cooldown;
  P.cmx[skillIndex] = cooldown;
  const poseKind = classApi.pose && classApi.pose[skillIndex];
  if (poseKind == 'bow') {
    P.sw = 0.3;
  } else if (poseKind) {
    P.cast = { k: poseKind, t: 0.38, d: 0.38 };
  }
  const castSound = SFX['w' + P.w + '_' + skillIndex]; // generic synth cast; classes with recorded sounds have none
  if (castSound) {
    castSound();
  }
  V_('cast', pid(), P.w, skillIndex);
  classApi.skill(skillIndex);
}
const TO = [];
const FB = [];
let paused = false;
let chooseOn = false;
let lvlWait = 0;
// Loads the cooldown multipliers of weapon w and draws its skill buttons.
function setKit(w) {
  CDM = CDM_BASE[w].slice();
  skillButtons(w);
}
let shownKit = -1;
let shownAlt = null;

// alt: SS keys of an alternate button set (the Bard choosing a song): the three keys show them and cost nothing.
function skillButtons(w, alt = null) {
  shownKit = w;
  shownAlt = alt;
  SS[w].forEach((shortName, skillIndex) => {
    const label = alt ? tl('skill_short.' + alt[skillIndex]) : shortName;
    const cost = alt ? tl('hud.free') : mtxt(w, skillIndex);
    $('s' + skillIndex).innerHTML = skillIndex + 1 + '<small>' + label + '</small><em>' + cost + '</em><u></u>';
  });
  const passive = CLASS_API[w].passive;
  $('s3').innerHTML = (passive ? '✦' : '—') + '<small>' + tl('passive.passive') + '</small><b></b><u></u>';
  $('s3').classList.toggle('nopas', !passive);
}
// Fire totem nova at (tx,tz): damages every enemy in radius r not behind a wall; onHit(e) runs first on each.
function fireNova(tx, tz, dmg, r = novaRadius(), onHit) {
  V_('totemNova', tx, tz, r);
  eachE(tx, tz, r, (e) => {
    if (!blocked({ x: tx, z: tz }, e.g.position)) {
      if (onHit) {
        onHit(e);
      }
      hurt(e, dmg);
    }
  });
  ring(tx, tz, r, 0xff6a20);
  burst(V(tx, 1, tz), 0xff6a20, 8);
  SFX.fire();
}
classHooks({ end: druidEnd, reset: rootsReset });
// Rooting zone: rootField* is its slow (a cleanse removes it); rootWound* is its healing / shield cut.
defStatus({
  fields: { rootFieldT: 0, rootFieldK: 1, rootWoundT: 0, rootWoundK: 1 },
  timers: ['rootFieldT', 'rootWoundT'],
  holds: ['rootFieldT'],
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target.rootWoundT = 0;
  },
  slow: (e) => (e.rootFieldT > 0 ? e.rootFieldK : null),
});
defSustain((pl) => {
  const proxy = pl.pvpE;
  const isWounded = proxy && proxy.rootWoundT > 0;
  return isWounded ? proxy.rootWoundK : 1;
});
defClass(3, { skill: druidSkill, pose: ['raise', 'shout', 'raise'] });
defClass(3, {
  // Basic hit on enemy: an enemy orc (arena player proxy, not a totem) restarts the druid's Flow timer.
  onBasicHit: (enemy) => {
    const isEnemyOrc = enemy.pvp && !enemy.t.crate;
    if (isEnemyOrc) {
      druidRefreshFlow(P);
    }
  },
  // Basic attack side effect: also launches a nature orb toward the facing direction.
  onSwing: () => {
    const balanceRow = DRUID.orb;
    const facingAngle = P.g.rotation.y;
    const orbMesh = mesh(geo('Icosahedron', 0.42, 0), 0, P.p.x, 1.4, P.p.z, M(0x40e060, 0x20a030));
    S.add(orbMesh);
    FB.push({
      m: orbMesh,
      v: V(Math.sin(facingAngle) * balanceRow.vel, 0, Math.cos(facingAngle) * balanceRow.vel),
      life: balanceRow.range / balanceRow.vel,
      d: atkDmg() * balanceRow.dm,
      nat: 1,
      ow: P,
    });
  },
});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(3, {
  tips: ({ DRUID, STONESKIN, D, sk, sd, f }) => [
    [
      tl('skill.entangling_roots'),
      tl('skill.marks_an_area_on_the_ground', [
        f(DRUID.roots.radius),
        DRUID.roots.max,
        f(DRUID.roots.cast),
        rt(DRUID.roots.root),
        f(DRUID.roots.dur),
        nr(DRUID.roots.slow * 100),
        nr(D(DRUID.roots.dps, DRUID.roots.apDps) * sd),
        apTxt(DRUID.roots.apDps * sd),
        f(DRUID.roots.tick),
        nr(DRUID.roots.sustainCut * 100),
      ]),
    ],
    [
      tl('skill.rejuvenate'),
      tl('skill.aim_the_cursor_at_an_ally', [
        f(rejTotal(P)),
        supportTxt(DRUID.rejuvenate.apHeal * sk * druidBonus(P), 's1'),
        DRUID.rejuvenate.pulses,
        f(DRUID.rejuvenate.pulses / DRUID.rejuvenate.dur),
        f(DRUID.rejuvenate.dur),
        nr(DRUID.rejuvenate.lowHp * 100),
        f(DRUID.rejuvenate.cdCut),
      ]),
    ],
    [
      tl('skill.stoneskin'),
      tl('skill.stone_armor_on_the_ally_under', [
        rt(STONESKIN.dur),
        f((STONESKIN.shield + supportAdd(STONESKIN.apShield, 's2')) * sd),
        supportTxt(STONESKIN.apShield * sd, 's2'),
        rt(STONESKIN.warning),
        f(STONESKIN.r),
        nr(D(STONESKIN.damage, STONESKIN.ap) * sd),
        apTxt(STONESKIN.ap * sd),
      ]),
    ],
  ],
});
defClass(3, {
  basicExtra: () =>
    tl('levelup.it_also_launches_an_orb_range', [
      String(DRUID.orb.range).replace('.', I18N.dec),
      String(DRUID.orb.radius).replace('.', I18N.dec),
      nr(atkDmg() * DRUID.orb.dm),
      nr(DRUID.orb.dm * 100),
      nr((1 - CHARACTER.slowMedium) * 100),
      String(DRUID.orb.slowDur).replace('.', I18N.dec),
    ]),
});
defClass(3, { weaponName: 'levelup.druid_staff' });
defClass(3, { animSet: 'caster' }); // weapon family of the animation clips
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(3, { damageStyle: DRUID_DAMAGE, basicAp: () => DRUID.basic.ap });

// Aim preview: Entangling Roots is a ground circle; the others target an ally (self-cast when none is aimed).
function druidAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { def: DRUID.roots.def, max: DRUID.roots.max, r: nv(DRUID.roots, 0).radius, c: 0x40c060 };
  }
  const allyColor = skillIndex === 1 ? 0x9cff7a : 0xc8b890;
  return { ally: 1, c: allyColor };
}

defClass(3, {
  mesh: 5,
  aim: druidAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(3, {
  passive: {
    ic: '🎶',
    n: tl('passive.song_of_nature'),
    d: () => {
      const balanceRow = DRUID.passive;
      return tl('passive.power_every_time_one_of_your', [
        balanceRow.dur,
        balanceRow.max,
        dec(100 * balanceRow.bonus),
        dec(100 * druidPower(P) * balanceRow.bonus),
        balanceRow.dur,
        balanceRow.max,
        dec(balanceRow.mana),
        dec(100 * balanceRow.ap),
        dec(balanceRow.mana + apAdd(balanceRow.ap)),
      ]);
    },
    st: (p) => {
      if (!druidStacks(p) && !druidPower(p)) {
        return null;
      }
      const longestTimer = Math.max(p.dpT > 0 ? p.dpT : 0, p.bnT > 0 ? p.bnT : 0);
      return {
        v: '×' + (druidPower(p) + '|' + druidStacks(p)),
        f: longestTimer / (DRUID.passive.dur * TS),
      };
    },
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(4, (L, s, f1) => {
  if (P.rjs && P.rjs.length) {
    const heals = P.rjs;
    const remainingHeal = heals.reduce((sum, heal) => sum + heal.per * heal.n, 0);
    const timeLeft = Math.max(...heals.map((heal) => (heal.n - 1) * heal.iv + heal.t));
    const healPerPulse = heals.reduce((sum, heal) => sum + heal.per, 0);
    const pulsesPerSecond = TS / heals[0].iv;
    const isStacked = heals.length > 1;
    L.push({
      id: 'rj',
      ic: '🌿',
      n: tl('skill.rejuvenate') + (isStacked ? ' ×' + heals.length : ''),
      v: '+' + nr(remainingHeal),
      t: timeLeft,
      T: Math.max(timeLeft, DRUID.rejuvenate.dur * TS),
      c: '#9cff7a',
      tip: tl('buff.rejuvenate_healing_remaining_health_per_pulse', [
        isStacked ? ' (' + heals.length + tl('buff.stacked') : '',
        nr(remainingHeal),
        f1(healPerPulse),
        f1(pulsesPerSecond),
        s(timeLeft),
      ]),
    });
  }
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(5, (L, s, f1) => {
  if (druidStacks(P)) {
    const balanceRow = DRUID.passive;
    const charges = druidStacks(P);
    const manaPerSecond = dec(druidMana(P));
    L.push({
      id: 'dp',
      ic: '🌀',
      n: tl('buff.song_flow', [charges]),
      v: '+' + manaPerSecond + '/s',
      t: P.dpT,
      T: balanceRow.dur * TS,
      c: '#5cdcff',
      tip: tl('buff.song_of_nature_flow_you_regenerate', [
        charges,
        balanceRow.max,
        manaPerSecond,
        dec(balanceRow.mana + apAdd(balanceRow.ap)),
        s(P.dpT),
      ]),
    });
  }
  if (druidPower(P)) {
    const balanceRow = DRUID.passive;
    const charges = druidPower(P);
    const bonusPercent = dec(100 * charges * balanceRow.bonus);
    L.push({
      id: 'dw',
      ic: '🎶',
      n: tl('buff.song_power', [charges]),
      v: '+' + bonusPercent + '%',
      t: P.bnT,
      T: balanceRow.dur * TS,
      c: '#c07a3a',
      tip: tl('buff.song_of_nature_power_ability_damage', [
        charges,
        balanceRow.max,
        bonusPercent,
        dec(100 * balanceRow.bonus),
        s(P.bnT),
      ]),
    });
  }
});
// Debuff icon: reduced healing and shields from the rooting zone.
defDebuff({
  id: 'wound',
  read: (proxy) => (proxy.rootWoundT > 0 ? [proxy.rootWoundT, 1 - proxy.rootWoundK] : null),
  view: ([lost], formatSeconds, timeLeft) => ({
    ic: '🥀',
    n: tl('debuff.wound_name'),
    v: '−' + nr(lost * 100) + '%',
    c: '#80a050',
    tip: tl('debuff.wound', [nr(lost * 100), formatSeconds(timeLeft)]),
  }),
});
