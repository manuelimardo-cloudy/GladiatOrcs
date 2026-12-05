// Illusion orb (weapon 13): delayed thin cut, soul twin (clone), shooting star and magic nova.
// Balance table ILLUSION lives in constants/class_stats/illusion.js. The clone is not an entity: it lives on its owner
// (clOn, clx, clz, clr), so it can't be hit or targeted. It repeats the basic attack, star and nova at ILLUSION.clone.dm damage.
// PENDING_CUTS: cuts waiting to land; ISS: stars in flight (host/solo only). CLONE_VISUALS: clone/tether/aura visuals per player (everyone).
const PENDING_CUTS = [];
const ISS = [];
const CLONE_VISUALS = new Map();
const PINK = 0xff8ac8;
const PINK_LIGHT = 0xffd0ec;
const PINK_DARK = 0xb0407c;
// Damage taken multiplier from the star marks.
const illuAmp = (enemy) => (enemy.starT > 0 ? 1 + enemy.starX * enemy.starN : 1);
// Adds one star mark stack to an enemy (crates are ignored) and refreshes its duration.
function starMark(enemy, starRow) {
  if (enemy.t.crate) {
    return;
  }
  enemy.starX = starRow.extra;
  enemy.starN = Math.min(starRow.max, (enemy.starT > 0 ? enemy.starN || 0 : 0) + 1);
  enemy.starT = starRow.dur * TS;
}
// Enemy timers: star marks and the double-cut slow.
function illuStatus(enemy, dt) {
  if (enemy.starT > 0) {
    enemy.starT -= dt;
  }
  if (enemy.slowI > 0) {
    enemy.slowI -= dt;
  }
}
// The clone only exists in the arena grounds: it waits (hidden) while its owner is at the market.
const cloneOn = (pl) => !!pl.clOn && state != 'shop' && !pl.down && !pl.gone;
// Point both the illusionist and the clone aim at: the cursor (mouse), else straight ahead of the illusionist.
const illuAim = (range) => (cursorAim() ? { x: CUR.x, z: CUR.z } : aimFar(range));
// Makes the clone face angle `facingAngle` and plays its action flash.
function cloneAct(facingAngle) {
  P.clr = facingAngle;
  V_('illuact', pid());
}

// --- Basic attack: a thin straight cut that lands after a delay. The owner's and the clone's share `hits`.
function illuAttack() {
  const cutRow = ILLUSION.cut;
  const facingAngle = P.g.rotation.y;
  const hits = new Set();
  const target = illuAim(cutRow.len);
  const damage = atkDmg() * cutRow.dm;
  // Queues a cut starting at (x, z); isClone marks the twin's cut.
  const queueCut = (x, z, angle, cutDamage, isClone) => {
    PENDING_CUTS.push({ x, z, a: angle, d: cutDamage, cl: isClone, hits, t: cutRow.delay * TS, ow: P });
    V_('illumark', x, z, angle, cutRow.len, cutRow.delay);
  };
  queueCut(P.p.x, P.p.z, facingAngle, damage, 0);
  if (cloneOn(P)) {
    const cloneAngle = Math.atan2(target.x - P.clx, target.z - P.clz);
    cloneAct(cloneAngle);
    queueCut(P.clx, P.clz, cloneAngle, damage * nv(ILLUSION.clone, 0).dm, 1);
  }
  SFX.illucast();
}
// Resolves a pending cut `pendingCut`: damages every enemy inside the strip, slowing those hit by both cuts.
function illuCut(pendingCut) {
  const cutRow = ILLUSION.cut;
  const forwardX = Math.sin(pendingCut.a);
  const forwardZ = Math.cos(pendingCut.a);
  V_('illucut', pendingCut.x, pendingCut.z, pendingCut.a, cutRow.len, pendingCut.cl);
  SFX.illuhit();
  for (const enemy of E) {
    if (enemy.dead) {
      continue;
    }
    const offsetX = enemy.g.position.x - pendingCut.x;
    const offsetZ = enemy.g.position.z - pendingCut.z;
    const alongCut = offsetX * forwardX + offsetZ * forwardZ;
    const acrossCut = Math.abs(offsetX * forwardZ - offsetZ * forwardX);
    if (alongCut < -enemy.cr || alongCut > cutRow.len + enemy.cr || acrossCut > cutRow.width + enemy.cr) {
      continue;
    }
    basicHurt(enemy, pendingCut.d * rnd(0.9, 1.1));
    // Hit by both cuts of the same attack: slowed.
    if (!pendingCut.hits.has(enemy)) {
      pendingCut.hits.add(enemy);
    } else if (!enemy.dead && !enemy.t.crate) {
      enemy.slowI = cutRow.slowDur * TS;
      burst(enemy.g.position, PINK, 5);
    }
  }
}

// --- Skills
// Launches a star from (x, z) toward `target`; `castGroup` is shared by the owner's and the clone's stars (or null).
function starShot(x, z, target, damage, starRow, castGroup) {
  let directionX = target.x - x;
  let directionZ = target.z - z;
  const distance = Math.hypot(directionX, directionZ) || 1;
  const travelLength = Math.max(1, Math.min(starRow.range, distance));
  directionX /= distance;
  directionZ /= distance;
  const starObject = starMesh(x, 1.4, z);
  starObject.rotation.y = Math.atan2(directionX, directionZ);
  S.add(starObject);
  ISS.push({
    m: starObject,
    v: V(directionX * starRow.vel, 0, directionZ * starRow.vel),
    life: travelLength / starRow.vel,
    d: damage,
    c: starRow,
    ow: P,
    src: 's1',
    grp: castGroup,
  });
}
// Star `star` explodes: damages and marks enemies in the radius; the owner recovers mana once per cast if both stars hit one enemy.
function starBoom(star) {
  const starRow = star.c;
  const { x, z } = star.m.position;
  V_('starboom', x, z, starRow.radius);
  SFX.starboom();
  const castGroup = star.grp;
  eachE(
    x,
    z,
    starRow.radius,
    (enemy) => {
      hurt(enemy, star.d);
      if (!enemy.dead) {
        starMark(enemy, starRow);
      }
      // Enemy hit by both stars of the same cast: the owner recovers mana (once per cast).
      if (castGroup && !enemy.t.crate) {
        if (castGroup.has(enemy) && !castGroup.paid && P.mp < P.mmp) {
          castGroup.paid = 1;
          const manaGain = Math.min(P.mmp - P.mp, P.mmp * starRow.mana);
          P.mp += manaGain;
          pop(P.p, lk('float.plus_mana', [Math.round(manaGain)]), '#7fb0ff');
        }
        castGroup.add(enemy);
      }
    },
    true
  );
}
// Put the clone at the aimed point (pushed out of walls and water, kept inside the arena).
function clonePlace() {
  const cloneRow = nv(ILLUSION.clone, 0);
  const aimed = aimPoint(cloneRow.def, cloneRow.max);
  const destination = V(aimed.x, 0, aimed.z);
  solid(destination, PCR);
  clampArena(destination, 1);
  if (ARENA.on) {
    const distanceFromCenter = Math.hypot(destination.x, destination.z);
    const limit = ARENA.R - PCR;
    if (distanceFromCenter > limit) {
      destination.x *= limit / distanceFromCenter;
      destination.z *= limit / distanceFromCenter;
    }
  }
  // Moved again before arriving: the new trip starts where the twin is right now.
  const wasAlreadyOut = P.clOn;
  const origin = P.cmv ? cloneAt(P.cmv, P.cmv.s) : { x: P.clx, z: P.clz };
  const originX = origin.x;
  const originZ = origin.z;
  if (wasAlreadyOut) {
    V_('illupuff', originX, originZ);
  }
  P.clOn = 1;
  P.clx = destination.x;
  P.clz = destination.z;
  P.clr = P.g.rotation.y;
  V_('illuspawn', destination.x, destination.z);
  if (wasAlreadyOut) {
    cloneStrike(originX, originZ, destination.x, destination.z, cloneRow);
  } else {
    pop(destination, lk('skill.soulmate'), '#ffa0d8');
  }
}
// The moved twin travels to the new spot at strikeVel, hitting each enemy once on the way and on landing (so it can be
// dodged). P.cmv is the trip in progress (host/solo only).
function cloneStrike(startX, startZ, endX, endZ, cloneRow) {
  P.cmv = {
    x0: startX,
    z0: startZ,
    x1: endX,
    z1: endZ,
    len: Math.hypot(endX - startX, endZ - startZ),
    s: 0,
    c: cloneRow,
    d: (cloneRow.strike + scaleAdd(cloneRow.strikeAp, 's0')) * skillDmgMult(),
    hits: new Set(),
  };
  SFX.illucast();
}
// Where a travelling twin is after covering `distanceCovered` units of its trip `trip`.
const cloneAt = (trip, distanceCovered) => {
  const progress = trip.len ? distanceCovered / trip.len : 1;
  return { x: trip.x0 + (trip.x1 - trip.x0) * progress, z: trip.z0 + (trip.z1 - trip.z0) * progress };
};
// Hits `enemy` once per trip; the first rival orc hurt shields the team and each one hurt returns mana.
function cloneHit(trip, enemy) {
  if (trip.hits.has(enemy)) {
    return;
  }
  trip.hits.add(enemy);
  const damageDealtBefore = P.dd || 0;
  hurt(enemy, trip.d);
  if (!enemy.pvp || !((P.dd || 0) > damageDealtBefore)) {
    return;
  }
  // The first rival orc hurt on a trip shields the team; each one hurt gives mana back.
  if (!trip.shielded) {
    trip.shielded = 1;
    soulShield(trip.c);
  }
  const manaGain = Math.min(P.mmp - P.mp, P.mmp * trip.c.manaOrc);
  if (manaGain > 0) {
    P.mp += manaGain;
    pop(P.p, lk('float.plus_mana', [Math.round(manaGain)]), '#7fb0ff');
  }
}
// Points of the shield granted when the travelling twin hurts a rival orc (also used by the tooltip).
const soulAmount = (cloneRow) => cloneRow.shield + supportAdd(cloneRow.shieldAp, 's0');
// P and every ally within Magic Nova's radius of P get a timed shield. A new one replaces the old one.
function soulShield(cloneRow) {
  const shieldHp = soulAmount(cloneRow);
  const duration = cloneRow.shieldDur * TS;
  const novaRadius = nv(ILLUSION.nova, 2).radius;
  const shieldedIndexes = [];
  for (const player of PL) {
    const isFarAlly = Math.hypot(player.p.x - P.p.x, player.p.z - P.p.z) > novaRadius + PCR;
    const isOutOfReach = player !== P && (!ally(player, P) || isFarAlly);
    if (player.down || player.gone || isOutOfReach) {
      continue;
    }
    const receivedShield = shieldHp * sustainMult(player);
    player.soul = { hp: receivedShield, max: receivedShield, t: duration, dur: duration };
    tmShield(P, receivedShield, 's0');
    shieldedIndexes.push(PL.indexOf(player));
    pop(player.p, lk('float.plus_shield', [Math.round(receivedShield)]), '#d8a0ff');
  }
  V_('soulcast', pid(), novaRadius, shieldedIndexes);
}
// Ticks P's soul shield timer and removes it when it expires or is depleted.
function soulTick(dt) {
  const soulShieldState = P.soul;
  if (!soulShieldState) {
    return;
  }
  soulShieldState.t -= dt;
  if (soulShieldState.t <= 0 || soulShieldState.hp <= 0) {
    P.soul = null;
    V_('soulpop', pid());
  }
}
// Advances P's travelling twin: hits along the stretch covered in this step, and the landing zone on arrival.
function cloneRun(dt) {
  const trip = P.cmv;
  const cloneRow = trip.c;
  const stepStart = cloneAt(trip, trip.s);
  trip.s = Math.min(trip.len, trip.s + (cloneRow.strikeVel * dt) / TS);
  const stepEnd = cloneAt(trip, trip.s);
  const stepX = stepEnd.x - stepStart.x;
  const stepZ = stepEnd.z - stepStart.z;
  const stepLengthSquared = stepX * stepX + stepZ * stepZ;
  for (const enemy of E) {
    if (enemy.dead) {
      continue;
    }
    const offsetX = enemy.g.position.x - stepStart.x;
    const offsetZ = enemy.g.position.z - stepStart.z;
    const closestFraction = stepLengthSquared
      ? Math.max(0, Math.min(1, (offsetX * stepX + offsetZ * stepZ) / stepLengthSquared))
      : 0;
    if (Math.hypot(offsetX - stepX * closestFraction, offsetZ - stepZ * closestFraction) < cloneRow.strikeWidth + enemy.cr) {
      cloneHit(trip, enemy);
    }
  }
  if (trip.s < trip.len) {
    return;
  }
  P.cmv = null;
  V_('illuland', trip.x1, trip.z1, cloneRow.strikeRadius);
  SFX.illuhit();
  for (const enemy of E) {
    const enemyDistance = Math.hypot(enemy.g.position.x - trip.x1, enemy.g.position.z - trip.z1);
    if (!enemy.dead && enemyDistance < cloneRow.strikeRadius + enemy.cr) {
      cloneHit(trip, enemy);
    }
  }
}
// True while pl can recast Magic Nova to swap places with the twin (once per nova).
const canSwap = (pl) => pl.nvT > 0 && !!pl.nvSw && cloneOn(pl);
// Swaps P with the twin (a travelling twin is taken where it is now) and bursts a pink nova on both new spots; they stack.
function novaSwap() {
  const novaRow = nv(ILLUSION.nova, 2);
  const twinSpot = P.cmv ? cloneAt(P.cmv, P.cmv.s) : { x: P.clx, z: P.clz };
  const ownerX = P.p.x;
  const ownerZ = P.p.z;
  P.nvSw = 0;
  P.cmv = null;
  P.p.x = twinSpot.x;
  P.p.z = twinSpot.z;
  P.dest = null;
  P.clx = ownerX;
  P.clz = ownerZ;
  V_('illuswap', pid(), P.p.x, P.p.z, ownerX, ownerZ, novaRow.swapRadius);
  SFX.illuhit();
  const damage = (novaRow.swapDamage + scaleAdd(novaRow.swapAp, 's2')) * skillDmgMult();
  eachE(P.p.x, P.p.z, novaRow.swapRadius, (enemy) => hurt(enemy, damage), true);
  eachE(P.clx, P.clz, novaRow.swapRadius, (enemy) => hurt(enemy, damage), true);
}
// Casts skill `skillIndex` (0 soul twin, 1 shooting star, 2 magic nova) for P.
function illuSkill(skillIndex) {
  const skillMultiplier = skillDmgMult();
  const cloneDamageMultiplier = nv(ILLUSION.clone, 0).dm;
  if (skillIndex == 0) {
    clonePlace();
    return;
  }
  if (skillIndex == 1) {
    const starRow = nv(ILLUSION.star, 1);
    const starDamage = (starRow.damage + scaleAdd(starRow.ap, 's1')) * skillMultiplier;
    const ownerTarget = aimPoint(starRow.range, starRow.range);
    const cloneTarget = illuAim(starRow.range);
    const castGroup = cloneOn(P) ? new Set() : null;
    starShot(P.p.x, P.p.z, ownerTarget, starDamage, starRow, castGroup);
    if (castGroup) {
      cloneAct(Math.atan2(cloneTarget.x - P.clx, cloneTarget.z - P.clz));
      starShot(P.clx, P.clz, cloneTarget, starDamage * cloneDamageMultiplier, starRow, castGroup);
    }
  }
  if (skillIndex == 2) {
    const novaRow = nv(ILLUSION.nova, 2);
    P.nvT = novaRow.dur * TS;
    P.nvN = Math.round(novaRow.dur / novaRow.tick);
    P.nvNx = novaRow.tick * TS;
    P.nvD = (novaRow.damage + scaleAdd(novaRow.ap, 's2')) * novaRow.tick * skillMultiplier;
    P.nvOn = 1;
    P.nvSw = 1;
    V_('novacast', P.p.x, P.p.z, novaRow.radius);
    if (cloneOn(P)) {
      cloneAct(P.clr || 0);
      V_('novacast', P.clx, P.clz, novaRow.radius);
    }
  }
}
// One nova tick for P: its own aura and the clone's; enemies inside both heal the illusionist.
function novaPulse() {
  const novaRow = nv(ILLUSION.nova, 2);
  const radius = novaRow.radius;
  const hasClone = cloneOn(P);
  const isInside = (enemy, x, z) => Math.hypot(enemy.g.position.x - x, enemy.g.position.z - z) < radius + enemy.cr;
  let hitByBoth = false;
  for (const enemy of E) {
    if (enemy.dead) {
      continue;
    }
    const insideOwnerAura = isInside(enemy, P.p.x, P.p.z);
    const insideCloneAura = hasClone && isInside(enemy, P.clx, P.clz);
    if (insideOwnerAura && insideCloneAura && !enemy.t.crate) {
      hitByBoth = true;
    }
    if (insideOwnerAura) {
      hurt(enemy, P.nvD);
    }
    if (insideCloneAura && !enemy.dead) {
      hurt(enemy, P.nvD * nv(ILLUSION.clone, 0).dm);
    }
  }
  if (!hitByBoth) {
    return;
  }
  tmHeal(P, (P.max * novaRow.heal + supportAdd(novaRow.apHeal, 's2')) * novaRow.tick, 's2');
  if (P.mp < P.mmp) {
    const manaGain = Math.min(P.mmp - P.mp, P.mmp * novaRow.mana * novaRow.tick);
    P.mp += manaGain;
    P.nvM = (P.nvM || 0) + manaGain;
    if (P.nvM >= 1) {
      pop(P.p, lk('float.plus_mana', [Math.floor(P.nvM)]), '#7fb0ff');
      P.nvM %= 1;
    }
  }
}
// The nova ends when its owner falls.
function illuEnd(pl) {
  pl.nvT = 0;
  pl.nvN = 0;
  pl.nvOn = 0;
  pl.nvSw = 0;
}

// Host/solo simulation: lands pending cuts, moves stars, runs twin trips and nova ticks.
function illuTick(dt) {
  for (let cutIndex = PENDING_CUTS.length - 1; cutIndex >= 0; cutIndex--) {
    const pendingCut = PENDING_CUTS[cutIndex];
    pendingCut.t -= dt;
    if (pendingCut.t > 0) {
      continue;
    }
    PENDING_CUTS.splice(cutIndex, 1);
    if (!pendingCut.ow.down && !pendingCut.ow.gone) {
      withPS(pendingCut.ow, 'b', () => illuCut(pendingCut));
    }
  }
  for (let starIndex = ISS.length - 1; starIndex >= 0; starIndex--) {
    const star = ISS[starIndex];
    withPS(star.ow, star.src, () => {
      const position = star.m.position;
      const subSteps = Math.max(1, Math.ceil((star.v.length() * dt) / 0.4));
      const subStepTime = Math.min(dt, Math.max(0, star.life)) / subSteps;
      let hasHit = false;
      for (let subStep = 0; subStep < subSteps && !hasHit; subStep++) {
        position.addScaledVector(star.v, subStepTime);
        const isInsidePillar = inPillar(position);
        const isTouchingEnemy = E.some(
          (enemy) => !enemy.dead && Math.hypot(position.x - enemy.g.position.x, position.z - enemy.g.position.z) < 0.4 + enemy.cr
        );
        hasHit = isInsidePillar || isTouchingEnemy;
      }
      star.life -= dt;
      if (hasHit || star.life <= 0) {
        starBoom(star);
        kill(star.m);
        ISS.splice(starIndex, 1);
      }
    });
  }
  for (const player of PL) {
    if (!player.cmv) {
      continue;
    }
    if (!cloneOn(player)) {
      player.cmv = null;
      continue;
    }
    withPS(player, 's0', () => cloneRun(dt));
  }
  for (const player of PL) {
    if (!(player.nvT > 0)) {
      continue;
    }
    if (player.down || player.gone) {
      illuEnd(player);
      continue;
    }
    withPS(player, 's2', () => {
      P.nvT -= dt;
      P.nvNx -= dt;
      while (P.nvNx <= 1e-6 && P.nvN > 0) {
        P.nvN--;
        P.nvNx += nv(ILLUSION.nova, 2).tick * TS;
        novaPulse();
      }
      if (P.nvT <= 0 && P.nvN <= 0) {
        illuEnd(P);
      }
    });
  }
}

// --- Visuals (host and guests) ---
// Builds the shooting star mesh at (x, y, z): a white octahedron with a stretched pink core.
function starMesh(x, y, z) {
  const starObject = mesh(geo('Octahedron', 0.38, 0), 0, x, y, z, MB(0xfff2fa));
  starObject.add(mesh(geo('Octahedron', 0.24, 0), 0, 0, 0, 0, MB(PINK)));
  starObject.children[0].scale.set(2.2, 0.35, 0.35);
  return starObject;
}
const cloneMat = new THREE.MeshLambertMaterial({
  color: 0xff78c4,
  emissive: 0x8a1a58,
  transparent: true,
  opacity: 0.82,
});
// The clone: the same orc and outfit as its owner, painted entirely pink.
function cloneFig(pl) {
  const figure = fig({
    skin: pl.fem ? 0x6a8450 : 0x5e7a46,
    cloth: PCLOTH[pl.slot | 0],
    eye: 0xffd24a,
    w: 18,
    tusk: 1,
    cls: 13,
    fem: pl.fem,
    s: pl.fem ? 1 : 1.14,
  });
  figure.traverse((node) => {
    if (node.isMesh && node.material !== SHADOW_MAT) {
      node.material = cloneMat;
    }
  });
  S.add(figure);
  figure.rotation.order = 'YXZ';
  return figure;
}
// Builds the nova aura group (fill disc, edge ring and spinning inner ring) at the nova radius.
function auraMesh() {
  const group = new THREE.Group();
  const radius = ILLUSION.nova.radius;
  const makeMaterial = (opacity) =>
    own(
      new THREE.MeshBasicMaterial({
        color: PINK,
        transparent: true,
        opacity,
        side: 2,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
  const fill = flat(geo('Circle', radius, 48), makeMaterial(0.08), 0, 0.08, 0);
  const edge = flat(geo('Ring', radius - 0.14, radius, 64), makeMaterial(0.5), 0, 0.1, 0);
  const mid = flat(geo('Ring', radius * 0.62, radius * 0.68, 5), makeMaterial(0.18), 0, 0.09, 0);
  group.add(fill, edge, mid);
  group.userData = { fill, edge, mid };
  S.add(group);
  return group;
}
// Cosmic violet-pink for the owner and allies, red for enemies of the owner.
function auraStep(auraGroup, x, z, isFoe, dt, radius) {
  auraGroup.position.set(x, 0, z);
  auraGroup.scale.set(radius / ILLUSION.nova.radius, 1, radius / ILLUSION.nova.radius);
  const parts = auraGroup.userData;
  const auraColor = isFoe ? 0xff3020 : 0xc070ff;
  parts.fill.material.color.setHex(auraColor);
  parts.edge.material.color.setHex(isFoe ? 0xff5040 : PINK);
  parts.mid.material.color.setHex(auraColor);
  parts.mid.rotation.z = (T / TS) * 0.8;
  parts.fill.material.opacity = 0.08 + Math.sin((T / TS) * 4) * 0.025;

  if (often(30, dt)) {
    const angle = rnd(0, PI * 2);
    const distance = radius * Math.sqrt(Math.random());
    const auraX = x + Math.cos(angle) * distance;
    const auraZ = z + Math.sin(angle) * distance;
    const sparkColor = Math.random() < 0.35 ? 0xffffff : auraColor;
    glow(auraX, rnd(0.2, 1.8), auraZ, sparkColor, {
      vy: rnd(0.1, 0.7),
      size: rnd(0.12, 0.3),
      life: rnd(0.4, 0.9),
      alpha: 0.7,
    });
  }
  if (often(18, dt)) {
    const angle = (T / TS) * 1.6 + rnd(-0.2, 0.2);
    glow(x + Math.cos(angle) * radius, 0.35, z + Math.sin(angle) * radius, isFoe ? 0xff6040 : 0xffa0e0, {
      size: 0.5,
      life: 0.5,
      alpha: 0.7,
    });
  }
}
// Violet bubble around whoever holds the twin's shield.
function bubbleMesh() {
  const group = new THREE.Group();
  const makeMaterial = (color, opacity) => fx(color, opacity, { depthWrite: false, blending: THREE.AdditiveBlending });
  group.add(
    mesh(geo('Sphere', 1, 24, 16), 0, 0, 0, 0, fx(0x9040e0, 0.2, { depthWrite: false, side: 0 })),
    mesh(geo('Sphere', 1.06, 24, 16), 0, 0, 0, 0, makeMaterial(0xb060ff, 0.12))
  );
  const rim = flat(geo('Ring', 0.92, 1.06, 40), makeMaterial(0xd090ff, 0.55), 0, -1.05, 0);
  group.add(rim);
  S.add(group);
  return group;
}
const BUBBLE_RADIUS = 1.45;
const CLONE_VISUAL_KEYS = ['fig', 'tether', 'aura', 'aura2', 'bub']; // visual objects owned per player
// Shows/animates the soul-shield bubble of player `pl` (creates it on demand, drops it when the shield is gone).
function bubbleStep(visuals, pl, dt) {
  if (!(pl.soul && pl.soul.hp > 0) || pl.down || pl.gone) {
    illuDrop(visuals, 'bub');
    return;
  }
  if (!visuals.bub) {
    visuals.bub = bubbleMesh();
  }
  const bubble = visuals.bub;
  const position = pl.p;
  const seconds = T / TS;
  bubble.visible = pl.g.visible;
  if (!bubble.visible) {
    return;
  }
  bubble.position.set(position.x, 1.2, position.z);
  bubble.scale.setScalar(BUBBLE_RADIUS * (1 + Math.sin(seconds * 5) * 0.035));
  if (often(14, dt)) {
    const angle = rnd(0, PI * 2);
    const height = rnd(-0.8, 1);
    const ringRadius = BUBBLE_RADIUS * Math.sqrt(1 - height * height);
    const glowX = position.x + Math.cos(angle) * ringRadius;
    const glowY = 1.2 + height * BUBBLE_RADIUS;
    const glowZ = position.z + Math.sin(angle) * ringRadius;
    const glowColor = Math.random() < 0.5 ? PINK_LIGHT : 0xc070ff;
    glow(glowX, glowY, glowZ, glowColor, {
      vy: rnd(0.1, 0.6),
      size: rnd(0.16, 0.32),
      life: rnd(0.3, 0.6),
    });
  }
}
// Light pink orbs leaping out of a character.
function pinkLeap(position, count) {
  for (let orbIndex = 0; orbIndex < count; orbIndex++) {
    const angle = rnd(0, PI * 2);
    const speed = rnd(1, 5);
    glow(position.x, rnd(0.6, 1.8), position.z, orbIndex % 3 ? PINK_LIGHT : 0xffa8da, {
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      vy: rnd(2.5, 8),
      grav: 11,
      size: rnd(0.28, 0.62),
      life: rnd(0.6, 1.2),
      grow: -0.4,
      alpha: 0.95,
    });
  }
}
// Returns (creating if needed) the visuals record of player `pl`.
function illuVis(pl) {
  let visuals = CLONE_VISUALS.get(pl);
  if (!visuals) {
    visuals = {};
    CLONE_VISUALS.set(pl, visuals);
  }
  return visuals;
}
// Removes the visual object stored under `key` in `visuals`, if any.
function illuDrop(visuals, key) {
  if (visuals[key]) {
    kill(visuals[key]);
    visuals[key] = null;
  }
}
// Per-frame visuals for every illusionist: floating orb, twin figure + tether, nova auras, shield bubbles and star marks.
function illuFxTick(dtGame) {
  const dt = dtGame / TS;
  for (const pl of PL) {
    if (pl.w != 13) {
      continue;
    }
    const visuals = illuVis(pl);
    const ownerPosition = pl.p;
    // The orb floats and turns over the hand.
    if (!visuals.orb) {
      pl.g.traverse((node) => {
        if (node.userData.orb) {
          visuals.orb = node;
          visuals.oy = node.position.y;
        }
      });
    }
    if (visuals.orb) {
      visuals.orb.position.y = visuals.oy + Math.sin((T / TS) * 3) * 0.07;
      visuals.orb.rotation.y = (T / TS) * 2.4;
    }
    if (visuals.sw > 0) {
      visuals.sw = Math.max(0, visuals.sw - dt);
    }
    const hasClone = cloneOn(pl);
    // After a swap the twin jumps to its new spot instead of being dragged there.
    if (hasClone && visuals.fig && visuals.jump > 0) {
      visuals.jump -= dt;
      visuals.vx = pl.clx;
      visuals.vz = pl.clz;
      visuals.tx = pl.clx;
      visuals.tz = pl.clz;
      visuals.dT = 1;
    }
    if (hasClone) {
      if (!visuals.fig) {
        visuals.fig = cloneFig(pl);
        visuals.tether = mesh(
          geo('Box', 1, 1, 1),
          0,
          0,
          0,
          0,
          fx(PINK, 0.28, { depthWrite: false, blending: THREE.AdditiveBlending })
        );
        visuals.tether.add(
          mesh(
            geo('Box', 1, 1, 1),
            0,
            0,
            0,
            0,
            fx(0xffffff, 0.8, { depthWrite: false, blending: THREE.AdditiveBlending })
          )
        );
        visuals.tether.children[0].scale.set(0.3, 0.3, 1);
        S.add(visuals.tether);
        visuals.vx = pl.clx;
        visuals.tx = pl.clx;
        visuals.vz = pl.clz;
        visuals.tz = pl.clz;
        visuals.dT = 1;
      }
      // The twin was moved: the figure is dragged to the new spot, leaving a trail of sparks and a glowing groove.
      if (Math.hypot(pl.clx - visuals.tx, pl.clz - visuals.tz) > 0.05) {
        visuals.fx0 = visuals.vx;
        visuals.fz0 = visuals.vz;
        visuals.tx = pl.clx;
        visuals.tz = pl.clz;
        visuals.dT = 0;
        visuals.dLen = Math.hypot(visuals.tx - visuals.fx0, visuals.tz - visuals.fz0);
      }
      const isDragging = visuals.dT < 1;
      // Same constant speed as the hit (cloneRun), so what you see is what hits.
      if (isDragging) {
        const previousX = visuals.vx;
        const previousZ = visuals.vz;
        visuals.dT = Math.min(1, visuals.dT + (dt * ILLUSION.clone.strikeVel) / visuals.dLen);
        visuals.vx = visuals.fx0 + (visuals.tx - visuals.fx0) * visuals.dT;
        visuals.vz = visuals.fz0 + (visuals.tz - visuals.fz0) * visuals.dT;
        const movedX = visuals.vx - previousX;
        const movedZ = visuals.vz - previousZ;
        const movedLength = Math.hypot(movedX, movedZ);
        if (movedLength > 0.001) {
          const backwardX = -movedX / movedLength;
          const backwardZ = -movedZ / movedLength;
          for (let sparkIndex = 0; sparkIndex < 3; sparkIndex++) {
            glow(
              visuals.vx + rnd(-0.35, 0.35),
              rnd(0.1, 1.7),
              visuals.vz + rnd(-0.35, 0.35),
              sparkIndex ? PINK : PINK_LIGHT,
              {
                vy: rnd(0.2, 1),
                size: rnd(0.2, 0.5),
                life: rnd(0.25, 0.55),
                alpha: 0.8,
              }
            );
          }
          if (often(40, dt)) {
            streak(
              visuals.vx,
              rnd(0.3, 1.5),
              visuals.vz,
              PINK_LIGHT,
              backwardX * rnd(3, 8) + rnd(-1, 1),
              rnd(0, 2),
              backwardZ * rnd(3, 8) + rnd(-1, 1),
              { life: 0.3, w: 0.06 }
            );
          }
          if (often(22, dt)) {
            glow(visuals.vx, 0.12, visuals.vz, PINK_DARK, { size: 1.5, life: 0.6, alpha: 0.5 });
          }
          if (often(16, dt)) {
            decal('wave', visuals.vx, visuals.vz, 1.3, PINK, { from: 0.3, life: 0.35 });
          }
        }
        if (visuals.dT >= 1) {
          puff(visuals.tx, visuals.tz, 0.8, PINK_DARK, 10);
          decal('wave', visuals.tx, visuals.tz, 2.4, PINK, { from: 0.2, life: 0.4 });
        }
      }
      visuals.fig.position.set(visuals.vx, 0, visuals.vz);
      visuals.fig.rotation.y = cloneFacing(visuals, pl, isDragging);
      anim(visuals.fig, isDragging, visuals.sw > 0 ? visuals.sw : 0, null);
      // Tether: soft glow with a white-hot core, lightning along it, pulses and flares at both ends.
      const tetherX = visuals.vx - ownerPosition.x;
      const tetherZ = visuals.vz - ownerPosition.z;
      const tetherLength = Math.hypot(tetherX, tetherZ);
      const tether = visuals.tether;
      const seconds = T / TS;
      const powerScale = 1 + (isDragging ? 0.9 : 0);
      tether.position.set(ownerPosition.x + tetherX / 2, 1.1, ownerPosition.z + tetherZ / 2);
      tether.rotation.y = Math.atan2(tetherX, tetherZ);
      tether.scale.set(
        (0.14 + Math.sin(seconds * 7) * 0.03) * powerScale,
        (0.14 + Math.sin(seconds * 9) * 0.03) * powerScale,
        Math.max(0.01, tetherLength)
      );
      tether.material.opacity = (0.22 + Math.sin(seconds * 5) * 0.06) * powerScale;
      if (often(isDragging ? 34 : 14, dt)) {
        bolt(
          ownerPosition.x,
          1.1,
          ownerPosition.z,
          visuals.vx,
          1.1,
          visuals.vz,
          Math.random() < 0.5 ? PINK_LIGHT : PINK,
          {
            n: Math.max(2, Math.round(tetherLength / 0.9)),
            jit: isDragging ? 0.35 : 0.16,
            w: isDragging ? 0.1 : 0.05,
            life: 0.12,
          }
        );
      }
      const pulseCount = Math.min(6, Math.ceil(tetherLength / 2.2));
      for (let pulseIndex = 0; pulseIndex < pulseCount; pulseIndex++) {
        const fraction = (seconds * 0.9 + pulseIndex / pulseCount) % 1;
        glow(
          ownerPosition.x + tetherX * fraction,
          1.1 + Math.sin(fraction * PI * 4 + seconds * 6) * 0.1,
          ownerPosition.z + tetherZ * fraction,
          0xffffff,
          { size: 0.5, life: 0.1, alpha: 0.9 }
        );
      }
      const sparkCount = Math.min(14, Math.ceil(tetherLength / 1.4));
      for (let sparkIndex = 0; sparkIndex < sparkCount; sparkIndex++) {
        const fraction = (seconds * 0.7 + sparkIndex / sparkCount) % 1;
        if (often(14, dt)) {
          glow(
            ownerPosition.x + tetherX * fraction + rnd(-0.1, 0.1),
            1.1 + Math.sin(fraction * PI * 4 + seconds * 6) * 0.22 + rnd(-0.1, 0.1),
            ownerPosition.z + tetherZ * fraction + rnd(-0.1, 0.1),
            sparkIndex % 3 ? PINK : PINK_LIGHT,
            { size: 0.26, life: 0.22, alpha: 0.8 }
          );
        }
      }
      glow(ownerPosition.x, 1.1, ownerPosition.z, PINK_LIGHT, {
        size: 0.7 + Math.sin(seconds * 8) * 0.15,
        life: 0.08,
        alpha: 0.6,
      });
      glow(visuals.vx, 1.1, visuals.vz, PINK_LIGHT, {
        size: 0.8 + Math.sin(seconds * 8 + 1) * 0.15,
        life: 0.08,
        alpha: 0.6,
      });
      if (often(8, dt)) {
        rise(visuals.vx, visuals.vz, 0.6, PINK, 1);
      }
    } else {
      illuDrop(visuals, 'fig');
      illuDrop(visuals, 'tether');
    }
    if (pl.nvOn && !pl.down && !pl.gone) {
      const viewer = viewPl();
      const isFoe = !!viewer && viewer !== pl && !ally(viewer, pl);
      if (!visuals.aura) {
        visuals.aura = auraMesh();
      }
      const radius = nv(ILLUSION.nova, 2, pl).radius;
      auraStep(visuals.aura, ownerPosition.x, ownerPosition.z, isFoe, dt, radius);
      if (hasClone) {
        if (!visuals.aura2) {
          visuals.aura2 = auraMesh();
        }
        auraStep(visuals.aura2, visuals.vx, visuals.vz, isFoe, dt, radius);
      } else {
        illuDrop(visuals, 'aura2');
      }
    } else {
      illuDrop(visuals, 'aura');
      illuDrop(visuals, 'aura2');
    }
  }
  for (const [pl, visuals] of CLONE_VISUALS) {
    if (!PL.includes(pl)) {
      for (const key of CLONE_VISUAL_KEYS) {
        illuDrop(visuals, key);
      }
      CLONE_VISUALS.delete(pl);
    }
  }
  // The shield can be on anyone, not only illusionists.
  for (const pl of PL) {
    bubbleStep(illuVis(pl), pl, dt);
  }
  // Star marks: one orbiting spark per stack, drawn around `position` at height `height`.
  const drawMarks = (position, stackCount, height) => {
    for (let stackIndex = 0; stackIndex < stackCount; stackIndex++) {
      const angle = (T / TS) * 3 + (stackIndex * PI * 2) / stackCount;
      glow(position.x + Math.cos(angle) * 0.7, height, position.z + Math.sin(angle) * 0.7, 0xffb0e0, {
        size: 0.32,
        life: 0.12,
      });
    }
  };
  for (const enemy of E) {
    if (enemy.dead || enemy.pvp) {
      continue;
    }
    let stackCount = 0;
    if (NET.role == 'guest') {
      stackCount = ((enemy.vst | 0) >> 7) & 7;
    } else if (enemy.starT > 0) {
      stackCount = enemy.starN;
    }
    if (stackCount && enemy.g.visible) {
      drawMarks(enemy.g.position, stackCount, 2.2 * enemy.t.s);
    }
  }
  for (const pl of PL) {
    let stackCount = 0;
    if (NET.role == 'guest') {
      stackCount = pl.starFx | 0;
    } else if (pl.pvpE && pl.pvpE.starT > 0) {
      stackCount = pl.pvpE.starN;
    }
    if (stackCount && !pl.down && !pl.gone) {
      drawMarks(pl.p, stackCount, 2.4);
    }
  }
}
// Facing of the twin figure: along its trip while dragged, toward its last action target while acting, else like its owner.
function cloneFacing(visuals, pl, isDragging) {
  if (isDragging) {
    return Math.atan2(visuals.tx - visuals.fx0, visuals.tz - visuals.fz0);
  }
  if (visuals.sw > 0) {
    return pl.clr || 0;
  }
  return pl.g.rotation.y;
}
// Resets every illusionist state (twins, shields, stars, cuts and visuals) at arena reset.
function illuReset() {
  for (const pl of PL) {
    pl.cmv = null;
    pl.soul = null;
  }
  for (const star of ISS) {
    kill(star.m);
  }
  for (const visuals of CLONE_VISUALS.values()) {
    for (const key of CLONE_VISUAL_KEYS) {
      illuDrop(visuals, key);
    }
  }
  PENDING_CUTS.length = 0;
  ISS.length = 0;
  CLONE_VISUALS.clear();
}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // Telegraph of a pending cut: a thin line that fills until it lands.
  illumark(x, z, angle, length, duration) {
    for (let markIndex = 1; markIndex <= 14; markIndex++) {
      const distance = (markIndex / 14) * length;
      glow(x + Math.sin(angle) * distance, 0.25, z + Math.cos(angle) * distance, PINK, {
        size: 0.28,
        life: duration * (0.35 + (0.65 * markIndex) / 14),
        alpha: 0.5,
      });
    }
  },
  illucut(x, z, angle, length, isClone) {
    const directionX = Math.sin(angle);
    const directionZ = Math.cos(angle);
    bolt(x, 1.2, z, x + directionX * length, 1.2, z + directionZ * length, isClone ? PINK : 0xffffff, {
      n: 8,
      jit: 0.04,
      w: isClone ? 0.09 : 0.13,
      life: 0.22,
    });
    bolt(x, 1.05, z, x + directionX * length, 1.05, z + directionZ * length, isClone ? PINK_DARK : PINK, {
      n: 8,
      jit: 0.1,
      w: 0.06,
      life: 0.3,
    });
    for (let sparkIndex = 1; sparkIndex <= 12; sparkIndex++) {
      const distance = (sparkIndex / 12) * length;
      glow(x + directionX * distance, 1.2, z + directionZ * distance, sparkIndex % 2 ? PINK : PINK_LIGHT, {
        size: 0.55,
        life: 0.16 + sparkIndex * 0.008,
        alpha: 0.7,
      });
    }
  },
  illuact(playerIndex) {
    onPl(playerIndex, (position, pl) => {
      illuVis(pl).sw = 0.3;
      if (pl.clOn) {
        glow(pl.clx, 1.4, pl.clz, PINK, { size: 1.8, life: 0.25 });
      }
    });
  },
  illuspawn(x, z) {
    pillar(x, z, PINK, { r: 0.8, h: 4, life: 0.5 });
    decal('rune', x, z, 1.8, PINK, { life: 0.8, spin: 5, from: 0.3 });
    implode({ x, y: 0, z }, PINK_LIGHT, 22, 2.2);
  },
  soulcast(playerIndex, radius, shieldedIndexes) {
    onPl(playerIndex, (position) => {
      decal('wave', position.x, position.z, radius, 0xc070ff, { from: 0.15, life: 0.55 });
      pinkLeap(position, 70);
    });
    for (const shieldedIndex of shieldedIndexes) {
      if (shieldedIndex !== playerIndex) {
        onPl(shieldedIndex, (position) => pinkLeap(position, 30));
      }
    }
  },
  soulpop(playerIndex) {
    onPl(playerIndex, (position) => spray(position.x, 1.3, position.z, 0xc070ff, 16, 5));
  },
  illupuff(x, z) {
    puff(x, z, 0.9, PINK_DARK, 12);
    spray(x, 1.2, z, PINK_LIGHT, 10, 5);
  },
  illuland(x, z, radius) {
    decal('wave', x, z, radius, PINK, { from: 0.2, life: 0.45 });
    spray(x, 1.1, z, PINK_LIGHT, 14, 6);
  },
  starboom(x, z, radius) {
    explosion(x, z, radius, 0xff60b0, 0xffe8f6);
    decal('rune', x, z, radius * 0.8, PINK, { life: 0.7, spin: 6, from: 0.3 });
    for (let rayIndex = 0; rayIndex < 10; rayIndex++) {
      const angle = (rayIndex * PI) / 5;
      streak(x, 1, z, rayIndex % 2 ? 0xffffff : PINK, Math.cos(angle) * 11, rnd(1, 6), Math.sin(angle) * 11, {
        life: 0.35,
        w: 0.08,
      });
    }
  },
  illuswap(playerIndex, newX, newZ, twinX, twinZ, radius) {
    onPl(playerIndex, (position, pl) => {
      illuVis(pl).jump = 0.25;
    });
    bolt(newX, 1.1, newZ, twinX, 1.1, twinZ, PINK_LIGHT, { n: 8, jit: 0.3, w: 0.12, life: 0.25 });
    explosion(newX, newZ, radius, PINK, PINK_LIGHT);
    decal('wave', newX, newZ, radius, PINK, { from: 0.1, life: 0.5 });
    explosion(twinX, twinZ, radius, PINK, PINK_LIGHT);
    decal('wave', twinX, twinZ, radius, PINK, { from: 0.1, life: 0.5 });
    pillar(twinX, twinZ, PINK, { r: 0.8, h: 4, life: 0.5 });
    puff(twinX, twinZ, 0.9, PINK_DARK, 12);
  },
  novacast(x, z, radius) {
    decal('wave', x, z, radius, 0xc070ff, { from: 0.1, life: 0.5 });
    decal('rune', x, z, radius * 0.6, PINK, { life: 0.8, spin: 3, from: 0.3 });
  },
});
classHooks({ end: illuEnd, tick: illuTick, reset: illuReset });
defClass(13, {
  skill: illuSkill, // casts skill i
  pose: ['raise', 'raise', 'shout'],
  // Magic Nova can be pressed during its cooldown while the swap is available.
  cdFree: (skillIndex) => skillIndex == 2 && canSwap(P),
  // Holding the Magic Nova key must not spend the swap by itself.
  noRepeat: (skillIndex) => skillIndex == 2,
  // Swaps instead of recasting Magic Nova; blocks the soul twin skill (index 0) while at the market.
  guard: (skillIndex) => {
    if (skillIndex == 2 && canSwap(P)) {
      novaSwap();
      return true;
    }
    if (skillIndex == 0 && state == 'shop') {
      if (P === LP) {
        pop(P.p, lk('passive.not_in_the_market'), '#c9a0ff');
      }
      return true;
    }
  },
});
// Outgoing damage multiplier from the star marks on the target enemy.
defDamage({ out: (attacker, enemy) => illuAmp(enemy) });
defShield(hpShield('soul', { order: 7, color: '#d8a0ff', vfx: 1 }));
defStatus({
  fields: { slowI: 0, starT: 0, starN: 0 },
  holds: ['slowI'],
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target.starT = 0;
    target.starN = 0;
  },
  tick: illuStatus,
  slow: (e) => (e.slowI > 0 ? ILLUSION.cut.slow : null),
});
// Basic attack: the delayed thin cut.
defClass(13, { attack: illuAttack });
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(13, {
  tips: ({ ILLUSION, lv, CL, sk, f, apx }) => [
    [
      tl('skill.soulmate'),
      tl('skill.summon_at_the_cursor_max_an', [
        ILLUSION.clone.max,
        nr(ILLUSION.clone.dm * 100),
        Math.round(ILLUSION.clone.manaMover),
        Math.round(MC_LV[13][0][lv - 1]),
        f(ILLUSION.clone.strikeWidth),
        f(ILLUSION.clone.strikeRadius),
        nr((ILLUSION.clone.strike + scaleAdd(ILLUSION.clone.strikeAp, 's0')) * sk),
        apTxt(ILLUSION.clone.strikeAp * sk, 's0'),
        f(ILLUSION.clone.manaOrc * 100),
        f(ILLUSION.nova.radius),
        rt(ILLUSION.clone.shieldDur),
        nr(soulAmount(CL)),
        supportTxt(ILLUSION.clone.shieldAp, 's0'),
      ]),
    ],
    [
      tl('skill.shooting_star'),
      tl('skill.throws_a_star_at_the_cursor', [
        ILLUSION.star.range,
        f(ILLUSION.star.radius),
        nr((ILLUSION.star.damage + scaleAdd(ILLUSION.star.ap, 's1')) * sk),
        apTxt(ILLUSION.star.ap * sk, 's1'),
        rt(ILLUSION.star.dur),
        nr(ILLUSION.star.extra * 100),
        ILLUSION.star.max,
        nr(CL.dm * 100),
        f(ILLUSION.star.mana * 100),
      ]),
    ],
    [
      tl('skill.magic_nova'),
      tl('skill.aura_of_radius_that_follows_you', [
        ILLUSION.nova.radius,
        rt(ILLUSION.nova.dur),
        nr((ILLUSION.nova.damage + scaleAdd(ILLUSION.nova.ap, 's2')) * sk),
        apTxt(ILLUSION.nova.ap * sk, 's2'),
        nr(CL.dm * 100),
        f(ILLUSION.nova.heal * 100),
        apx(ILLUSION.nova.apHeal),
        f(ILLUSION.nova.mana * 100),
        nr((ILLUSION.nova.swapDamage + scaleAdd(ILLUSION.nova.swapAp, 's2')) * sk),
        apTxt(ILLUSION.nova.swapAp * sk, 's2'),
        f(ILLUSION.nova.swapRadius),
      ]),
    ],
  ],
});
defClass(13, {
  basicTip: () =>
    tl('levelup.thin_slash_in_a_straight_line', [
      ILLUSION.cut.len,
      rt(ILLUSION.cut.delay),
      nr(nv(ILLUSION.clone, 0).dm * 100),
      nr((1 - ILLUSION.cut.slow) * 100),
      rt(ILLUSION.cut.slowDur),
    ]),
});
defClass(13, { weaponName: 'levelup.illusion_orb' });
defClass(13, { animSet: 'caster' }); // weapon family of the animation clips
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(13, { damageStyle: ILLUSION_DAMAGE, basicAp: () => ILLUSION.cut.ap });

// Aim preview: ground circle for the clone, and for the star at its fixed range. Returns null for the last skill.
function illusionAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const clone = nv(ILLUSION.clone, 0);
    return { def: clone.def, max: clone.max, r: 0.8, c: 0xff8ac8 };
  }
  if (skillIndex === 1) {
    const star = nv(ILLUSION.star, 1);
    return { def: star.range, max: star.range, r: star.radius, c: 0xff8ac8 };
  }
  return null;
}

// Mana cost override: the nova swap is free and moving an existing clone costs less. Returns null otherwise (table value).
function illusionSkillCost(skillIndex, level) {
  if (skillIndex === 2 && P && canSwap(P)) {
    return 0;
  }
  const isMovingClone = skillIndex === 0 && P && P.clOn;
  if (!isMovingClone) {
    return null;
  }
  return Math.round(lvAt(ILLUSION.clone, level).manaMover);
}

// Pink glow of the Magic Nova button while the swap is available; '' otherwise.
function illusionButtonGlow(skillIndex) {
  if (skillIndex !== 2 || !canSwap(P)) {
    return '';
  }
  return '0 0 12px 3px #ff8ac8, inset 0 0 20px rgba(255, 138, 200, 0.6)';
}
// Tooltip of the Magic Nova button while the swap is available; null when the normal tooltip applies.
function illusionSwapTip(skillIndex) {
  if (skillIndex !== 2 || !canSwap(P)) {
    return null;
  }
  const novaRow = nv(ILLUSION.nova, 2);
  const damage = (novaRow.swapDamage + scaleAdd(novaRow.swapAp, 's2')) * skillDmgMult();
  const description = tl('skill.swap_places_with_your_clone', [
    nr(damage),
    apTxt(novaRow.swapAp * skillDmgMult(), 's2'),
    String(+novaRow.swapRadius.toFixed(1)).replace('.', I18N.dec),
  ]);
  const manaLine = tl('skill.mana') + ': <b style="color:#8fc0ff">' + mtxt(13, 2, P.up[2]) + '</b>';
  const levelLine = tl('skill.level') + ' ' + P.up[2] + ' / ' + SK_MAX;
  const title = `<b class="tip-t" style="color:#ff8ac8">${tl('skill.magic_nova_swap')}</b>`;
  return `${title}${description}<br><span class="tip-gap"></span>${manaLine} · ${levelLine}`;
}

// mesh: weapon model id; aim: preview spec; cost: mana cost override.
defClass(13, {
  mesh: 18,
  aim: illusionAimSpec,
  cost: illusionSkillCost,
  glow: illusionButtonGlow,
  tipAlt: illusionSwapTip,
});
// The orb floats over the palm of the weapon hand, placed by GEAR_MOUNTS.illusion_orb. Returns the gear list.
defClass(13, {
  forearmGear: () => [{ mount: 'illusion_orb', model: illusionOrbModel(), scale: 1, hand: true }],
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(13, (buffList, formatSeconds, formatOne) => {
  if (P.soul && P.soul.hp > 0) {
    const soulShieldState = P.soul;
    buffList.push({
      id: 'soul',
      ic: '🫧',
      n: tl('buff.twin_shield'),
      v: '' + nr(soulShieldState.hp),
      t: soulShieldState.t,
      T: soulShieldState.dur,
      c: '#c070ff',
      tip: tl('buff.twin_shield_soulmate_absorbs_the_next', [nr(soulShieldState.hp), formatSeconds(soulShieldState.t)]),
    });
  }
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(54, (buffList, formatSeconds, formatOne) => {
  if (P.nvT > 0) {
    buffList.push({
      id: 'nova',
      ic: '🌌',
      n: tl('skill.magic_nova'),
      v: '',
      t: P.nvT,
      T: nv(ILLUSION.nova, 2).dur * TS,
      c: '#e090ff',
      tip: tl('buff.magic_nova_damages_enemies_near_you', [formatSeconds(P.nvT)]),
    });
  }
});
// Debuff icon: star marks.
defDebuff({
  id: 'star_mark',
  read: (proxy) => (proxy.starT > 0 ? [proxy.starT, proxy.starN, illuAmp(proxy) - 1] : null),
  view: ([count, extra], formatSeconds, timeLeft) => ({
    ic: '⭐',
    n: tl('debuff.star_mark_name'),
    v: '×' + count,
    c: '#e090ff',
    tip: tl('debuff.star_mark', [count, nr(extra * 100), formatSeconds(timeLeft)]),
  }),
});
