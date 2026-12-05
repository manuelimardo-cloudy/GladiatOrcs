// Two-handed hammer (weapon 8): electric stomp, mace blow and rupture, plus the stone wall rupture leaves behind.
// Times in seconds (x TS when used); ability damage = abilityDmg(damage, ap) at the skill's level.
// slow: fraction of speed enemies keep (.2 = 80% slow). Rupture hits half-width r on each side of the line.
const SWALLS = []; // live walls (host/solo only)
const HWV = []; // wall visuals (everyone)
// Passive: every stun restores mana as its orbs arrive; each stun on a rival orc is also a permanent stack (pl.hmS) adding mace damage.
const hammerStacks = (pl) => pl.hmS || 0;
const hammerBonus = (pl = P) => hammerStacks(pl) * HAMMER.passive.damage;
// Mana restored per stunned enemy. Shared with the tooltip.
const stunMana = (pl = P) => HAMMER.passive.mana + apAdd(HAMMER.passive.manaAp, pl);
// Mace damage before the skill damage multiplier. Shared with the tooltip.
const maceDmg = (balanceRow) => abilityDmg(balanceRow.damage, balanceRow.ap, 's1') + hammerBonus();
// Extra move speed (fraction) after a mace blow that threw nobody into a wall. Shared with movement and stats.
const maceMs = (pl) => (pl.maceT > 0 ? nv(HAMMER.mace, 1, pl).ms : 0);
// Extra move speed (fraction) after a rupture that shattered a shield. Shared with movement and stats.
const breakMs = (pl) => (pl.brkT > 0 ? nv(HAMMER.rupture, 2, pl).breakMs : 0);
// Whether a hit on e would really land and e carries a shield to shatter (only rival orcs have shields).
function canBreak(e) {
  if (!e.pl || e.dead) {
    return false;
  }
  const isUntouchable = ARENA.frz > 0 || e.pl.dash > 0 || e.pl.inv > 0 || (e.pl.dv && e.pl.dv.god);
  if (isUntouchable) {
    return false;
  }
  return shieldOf(e.pl) > 0;
}
// Stuns e for secs as the acting player, who gets manaMult times the stun mana back with the orbs. Crates and totems are immune; only rival orcs give stacks.
function hammerStun(e, secs, stacks = 1, manaMult = 1) {
  if (e.t.crate) {
    return false;
  }
  e.stun = Math.max(e.stun || 0, secs * TS);
  e.dz = e.stun;
  e.ap = 0;
  if (e.pvp) {
    P.hmS = hammerStacks(P) + stacks;
  }
  const orbBatches = e.pvp ? stacks : manaMult; // monsters give no charges: their orbs only follow the mana
  V_('hmsteal', e.g.position.x, e.g.position.z, pid(P), orbBatches);
  stunSendMana(P, orbBatches, manaMult);
  return true;
}
// Electric stomp: stuns and damages everything around the player.
function hammerStomp() {
  const p = P.p;
  const balanceRow = nv(HAMMER.stomp, 0);
  ring(p.x, p.z, balanceRow.r, 0xffe860);
  V_('stomp', p.x, p.z, balanceRow.r);
  eachE(
    p.x,
    p.z,
    balanceRow.r,
    (e) => {
      if (hammerStun(e, balanceRow.stun)) {
        burst(e.g.position, 0xfff6a0, 4);
      }
      hurt(e, abilityDmg(balanceRow.damage, balanceRow.ap, 's0') * skillDmgMult() * rnd(0.95, 1.05));
    },
    true
  );
}
// Mace blow: cone hit with slow and knockback; a target thrown into a wall is stunned long instead of speeding the player.
function hammerMace() {
  const p = P.p;
  const balanceRow = nv(HAMMER.mace, 1);
  const facingAngle = P.g.rotation.y;
  P.sw = 0.3;
  V_('smash', p.x, p.z, facingAngle, balanceRow.r);
  let anyHitWall = false;
  for (const e of E) {
    if (e.dead) {
      continue;
    }
    const dx = e.g.position.x - p.x;
    const dz = e.g.position.z - p.z;
    const angleOffset = Math.atan2(dx, dz) - facingAngle;
    const isOutOfReach = Math.hypot(dx, dz) >= balanceRow.r + e.cr;
    const isOutOfArc = Math.abs(Math.atan2(Math.sin(angleOffset), Math.cos(angleOffset))) > (balanceRow.arc * PI) / 360;
    if (isOutOfReach || isOutOfArc) {
      continue;
    }
    e.slowH = Math.max(e.slowH || 0, balanceRow.dur * TS);
    e.slowHk = balanceRow.slow;
    hurt(e, maceDmg(balanceRow) * skillDmgMult() * rnd(0.95, 1.05));
    const hitWall = kbShove(e, p, balanceRow.knockback, (ux, uz) => hammerSlam(e, ux, uz, balanceRow.stunWall));
    if (hitWall) {
      anyHitWall = true;
    }
  }
  // Decided on cast: kbShove already knows whether the push ends against something solid.
  if (!anyHitWall) {
    P.maceT = balanceRow.msDur * TS;
  }
}
// Rupture: line of stun and damage that shatters shields and leaves a stone wall behind.
function hammerRupture() {
  const p = P.p;
  const balanceRow = nv(HAMMER.rupture, 2);
  const facingAngle = P.g.rotation.y;
  const dirX = Math.sin(facingAngle);
  const dirZ = Math.cos(facingAngle);
  const { x, z } = p;
  P.sw = 0.3;
  let hitRivalOrc = false;
  let brokeShield = false;
  // The rupture runs along the floor: pillars and half walls cut it short.
  const reach = groundReach(x, z, dirX, dirZ, balanceRow.len);
  for (const e of E) {
    if (e.dead) {
      continue;
    }
    const relX = e.g.position.x - x;
    const relZ = e.g.position.z - z;
    const alongLine = relX * dirX + relZ * dirZ;
    const sideOffset = Math.abs(relX * dirZ - relZ * dirX);
    const isOnLine = alongLine > -0.3 && alongLine < reach + e.cr && sideOffset < balanceRow.r + e.cr;
    if (!isOnLine) {
      continue;
    }
    const canBreakShield = canBreak(e);
    if (canBreakShield) {
      // before the damage, so all of it reaches health
      withP(e.pl, breakShields);
      brokeShield = true;
    }
    hammerStun(e, balanceRow.stun, canBreakShield ? balanceRow.breakStacks : 1);
    const damageDealtBefore = P.dd || 0;
    hurt(e, abilityDmg(balanceRow.damage, balanceRow.ap, 's2') * skillDmgMult() * rnd(0.95, 1.05));
    if (e.pl && (P.dd || 0) > damageDealtBefore) {
      hitRivalOrc = true;
    }
  }
  // Only a rival orc that took damage counts (not monsters, totems, skeletons or a dodged hit). Once per cast.
  if (hitRivalOrc) {
    P.st = Math.min(P.sm, P.st + 1);
    P.rupT = balanceRow.msDur * TS;
    pop(p, lk('float.momentum'), '#c8b890');
  }
  if (brokeShield) {
    P.brkT = balanceRow.breakMsDur * TS;
  }
  const wallX = x + dirX * balanceRow.from;
  const wallZ = z + dirZ * balanceRow.from;
  const wallLen = reach - balanceRow.from;
  if (wallLen > 0.5) {
    SWALLS.push({
      x: wallX,
      z: wallZ,
      sx: dirX,
      sz: dirZ,
      len: wallLen,
      thick: balanceRow.thick,
      t: balanceRow.wall * TS,
      ow: P,
      side: new Map(),
    });
    V_('wall', wallX, wallZ, dirX, dirZ, wallLen, balanceRow.wall * TS);
  }
}
// Casts skill number skillIndex (0 stomp, 1 mace, 2 rupture).
function hammerSkill(skillIndex) {
  if (skillIndex == 0) {
    hammerStomp();
  }
  if (skillIndex == 1) {
    hammerMace();
  }
  if (skillIndex == 2) {
    hammerRupture();
  }
}
// The mace blow threw e into a wall: long stun with multiplied mana, charges and orbs, with its own sound and crash so it can't be mistaken.
function hammerSlam(e, ux, uz, secs) {
  const rewardMult = HAMMER.mace.wallReward;
  hammerStun(e, secs, rewardMult, rewardMult);
  const slamArgs = [e.pvp ? 1 : 0, e.pvp ? PL.indexOf(e.pl) : e.id, r2(ux), r2(uz)];
  slamFx(...slamArgs);
  emit('slam', slamArgs);
  SFX.wallslam();
  pop(e.g.position, lk('float.crack'), '#ffe040');
  burst(e.g.position, 0xfff6a0, 10);
}
// Whether moving from (ox,oz) to p runs into the rupture wall w.
function crossesWall(w, ox, oz, p, rad) {
  const alongWall = (p.x - w.x) * w.sx + (p.z - w.z) * w.sz;
  if (alongWall <= -rad || alongWall >= w.len + rad) {
    return false;
  }
  const sideBefore = (ox - w.x) * w.sz - (oz - w.z) * w.sx;
  const sideAfter = (p.x - w.x) * w.sz - (p.z - w.z) * w.sx;
  const switchedSide = sideBefore * sideAfter < 0;
  const endsInsideWall = Math.abs(sideAfter) < w.thick + rad && Math.abs(sideAfter) < Math.abs(sideBefore);
  return switchedSide || endsInsideWall;
}
// Keeps one body on the side of the wall it was on: walking, dashing, leaping or blinking never crosses it.
function wallBlock(w, key, p, rad) {
  const relX = p.x - w.x;
  const relZ = p.z - w.z;
  const alongWall = relX * w.sx + relZ * w.sz;
  const sideOffset = relX * w.sz - relZ * w.sx;
  const gap = w.thick + rad;
  const rememberedSide = w.side.get(key);
  const currentSide = sideOffset < 0 ? -1 : 1;
  const side = rememberedSide || currentSide;
  if (alongWall > -rad && alongWall < w.len + rad && sideOffset * side < gap) {
    const push = side * gap - sideOffset;
    p.x += push * w.sz;
    p.z -= push * w.sx;
    w.side.set(key, side);
  } else {
    w.side.set(key, currentSide);
  }
}
// Runs after movement and collisions. Only the caster's enemies are blocked: monsters, and rival players in the arena.
function wallTick(dt) {
  for (let wallIndex = SWALLS.length - 1; wallIndex >= 0; wallIndex--) {
    const w = SWALLS[wallIndex];
    w.t -= dt;
    if (w.t <= 0) {
      SWALLS.splice(wallIndex, 1);
      continue;
    }
    for (const e of E) {
      if (!e.pvp && !e.dead && !e.t.crate) {
        wallBlock(w, e, e.g.position, e.cr);
      }
    }
    for (const pl of PL) {
      const isBlockable = !pl.down && !pl.gone && !(pl.cube > 0) && !ally(pl, w.ow);
      if (isBlockable) {
        wallBlock(w, pl, pl.p, PCR);
      }
    }
  }
}
// --- Rupture wall visuals: rock slabs burst out in a wave from the caster, tremble before expiring, then sink. ---
// Times in real seconds. RWALL.warn: trembling starts this long before the end; RWALL.sink: the final descent.
const RWALL = { seg: 0.8, rise: 0.18, stagger: 0.022, warn: 0.9, sink: 0.45, variants: 6 };
const RWALL_STONE = [0x7a7266, 0x625c54, 0x8a8174, 0x514c45];
// Irregular tapered prism: n-sided rings jittered by hash, flat shaded, with a slanted broken top ending in a point.
function rockGeo(seed, sides, radiusX, radiusZ, height, lean) {
  let hashCounter = 0;
  const jitter = (min, max) => min + hsh(seed, ++hashCounter) * (max - min);
  const rings = [];
  // [height fraction, radius scale] of each ring, bottom to top
  const ringProfile = [
    [0, 1.08],
    [0.38, 0.92],
    [0.72, 0.82],
    [1, 0.5],
  ];
  for (const [heightFraction, radiusScale] of ringProfile) {
    const ring = [];
    for (let sideIndex = 0; sideIndex < sides; sideIndex++) {
      const angle = ((sideIndex + jitter(-0.22, 0.22)) / sides) * PI * 2;
      const scale = radiusScale * jitter(0.82, 1.12);
      const x = Math.cos(angle) * radiusX * scale + lean * heightFraction;
      let verticalJitter = -0.15;
      if (heightFraction) {
        const jitterScale = heightFraction < 1 ? 1 : 1.6;
        verticalJitter = jitter(-0.09, 0.09) * height * jitterScale;
      }
      const y = height * heightFraction + verticalJitter;
      const z = Math.sin(angle) * radiusZ * scale;
      ring.push([x, y, z]);
    }
    rings.push(ring);
  }
  const positions = [];
  const addTriangle = (a, b, c) => positions.push(...a, ...b, ...c);
  const tip = [lean * 1.15 + jitter(-0.5, 0.5) * radiusX, height * jitter(1.1, 1.28), jitter(-0.4, 0.4) * radiusZ];
  for (let ringIndex = 0; ringIndex < rings.length - 1; ringIndex++) {
    for (let sideIndex = 0; sideIndex < sides; sideIndex++) {
      const nextSide = (sideIndex + 1) % sides;
      const lowerA = rings[ringIndex][sideIndex];
      const lowerB = rings[ringIndex][nextSide];
      const upperB = rings[ringIndex + 1][nextSide];
      const upperA = rings[ringIndex + 1][sideIndex];
      addTriangle(lowerA, upperB, lowerB);
      addTriangle(lowerA, upperA, upperB);
    }
  }
  for (let sideIndex = 0; sideIndex < sides; sideIndex++) {
    addTriangle(rings[3][sideIndex], tip, rings[3][(sideIndex + 1) % sides]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
// One slab of the wall (local +z runs along the wall): main rock, side shards, rubble at the foot and glowing seams.
// Baked once per variant into a lit and an unlit mesh; "top" is how deep it has to go to disappear.
function rwallVariant(variant) {
  return memo('rwall' + variant, () => {
    let hashCounter = 0;
    const jitter = (min, max) => min + hsh(977 + variant * 31, ++hashCounter) * (max - min);
    const litParts = [];
    const glowingParts = [];
    const tempGeometries = [];
    const addPart = (list, geometry, color, x, y, z, rotX = 0, rotY = 0, rotZ = 0, scale) => {
      const partMesh = mesh(geometry, color, x, y, z);
      partMesh.rotation.set(rotX, rotY, rotZ);
      if (scale) {
        partMesh.scale.set(...scale);
      }
      partMesh.updateMatrix();
      list.push([partMesh, partMesh.matrix]);
    };
    const addRock = (color, sides, radiusX, radiusZ, height, lean, x, y, z, rotX, rotY, rotZ) => {
      const geometry = rockGeo(variant * 113 + ++hashCounter, sides, radiusX, radiusZ, height, lean);
      tempGeometries.push(geometry);
      addPart(litParts, geometry, color, x, y, z, rotX, rotY, rotZ);
    };
    const slabHeight = [1.65, 1.3, 1.85, 1.45, 1.7, 1.2][variant];
    const mainLean = jitter(-0.07, 0.07);
    const mainRotX = jitter(-0.07, 0.07);
    const mainRotY = jitter(-0.25, 0.25);
    const mainRotZ = jitter(-0.05, 0.05);
    addRock(RWALL_STONE[variant % 4], 6, 0.36, 0.5, slabHeight, mainLean, 0, 0, 0, mainRotX, mainRotY, mainRotZ);
    for (const side of [-1, 1]) {
      const shardColor = RWALL_STONE[(variant + (side > 0 ? 1 : 2)) % 4];
      const shardHeight = slabHeight * jitter(0.42, 0.68);
      const shardZ = side * jitter(0.12, 0.34);
      const shardRotX = jitter(-0.12, 0.12);
      const shardRotY = jitter(0, 3);
      const shardRotZ = -side * jitter(0.1, 0.22);
      addRock(shardColor, 5, 0.19, 0.27, shardHeight, side * 0.08, side * 0.27, 0, shardZ, shardRotX, shardRotY, shardRotZ);
      for (let rubbleIndex = 0; rubbleIndex < 2; rubbleIndex++) {
        const rubbleX = side * jitter(0.36, 0.55);
        const rubbleZ = jitter(-0.42, 0.42);
        const rubbleRotX = jitter(0, 3);
        const rubbleRotY = jitter(0, 3);
        const rubbleRotZ = jitter(0, 3);
        const rubbleScale = [jitter(0.1, 0.19), jitter(0.07, 0.13), jitter(0.1, 0.19)];
        addPart(
          litParts,
          geo('Dodecahedron', 1, 0),
          RWALL_STONE[(variant + rubbleIndex) % 4],
          rubbleX,
          0.05,
          rubbleZ,
          rubbleRotX,
          rubbleRotY,
          rubbleRotZ,
          rubbleScale
        );
      }
      // Molten seam zigzagging up the face, plus embers pooled where the slab broke the ground.
      let seamY = 0.06;
      let seamZ = jitter(-0.2, 0.2);
      for (let segmentIndex = 0; segmentIndex < 3; segmentIndex++) {
        const segmentLen = slabHeight * jitter(0.16, 0.24);
        const tilt = (segmentIndex % 2 ? -1 : 1) * jitter(0.35, 0.75);
        const segmentX = side * (0.37 - segmentIndex * 0.035);
        addPart(
          glowingParts,
          geo('Box', 1, 1, 1),
          segmentIndex ? 0xff8a20 : 0xffc050,
          segmentX,
          seamY + (Math.cos(tilt) * segmentLen) / 2,
          seamZ + (Math.sin(tilt) * segmentLen) / 2,
          tilt,
          0,
          side * 0.09,
          [0.035, segmentLen * 1.08, 0.065 - segmentIndex * 0.016]
        );
        seamY += Math.cos(tilt) * segmentLen;
        seamZ += Math.sin(tilt) * segmentLen;
      }
      const emberZ = jitter(-0.15, 0.15);
      const emberRotY = jitter(-0.3, 0.3);
      const emberScale = [0.09, 0.03, jitter(0.35, 0.6)];
      addPart(glowingParts, geo('Box', 1, 1, 1), 0xd85a10, side * 0.4, 0.045, emberZ, 0, emberRotY, 0, emberScale);
    }
    // Vertex shading: darker at the foot, with a little per-vertex noise.
    const shade = (position, normal, color) =>
      color.multiplyScalar(
        (0.62 + 0.5 * Math.min(1, Math.max(0, position.y) / 1.5)) *
          (0.92 + hsh((position.x * 53) | 0, (position.y * 37 + position.z * 71) | 0) * 0.16)
      );
    const variantGeometry = { lit: merge(litParts, shade), glow: merge(glowingParts), top: 0 };
    for (const geometry of tempGeometries) {
      geometry.dispose();
    }
    variantGeometry.lit.computeBoundingBox();
    variantGeometry.top = variantGeometry.lit.boundingBox.max.y + 0.2;
    return variantGeometry;
  });
}
// Spawns the rock slabs of a rupture wall from (x,z) along direction (sx,sz) for len, lasting dur game time.
function wallFx(x, z, sx, sz, len, dur) {
  const group = new THREE.Group();
  const slabCount = Math.max(1, Math.ceil(len / RWALL.seg));
  const step = len / slabCount;
  const angle = Math.atan2(sx, sz);
  const parts = [];
  group.position.set(x, 0, z);
  group.rotation.y = angle;
  for (let slabIndex = 0; slabIndex < slabCount; slabIndex++) {
    const variant = (slabIndex * 5 + (Math.abs(Math.round(x * 7 + z * 13)) % RWALL.variants)) % RWALL.variants;
    const variantGeometry = rwallVariant(variant);
    const slab = new THREE.Group();
    const offset = (slabIndex + 0.5) * step;
    const flip = hsh(slabIndex, variant + 3) < 0.5 ? PI : 0;
    slab.add(casts(new THREE.Mesh(variantGeometry.lit, VL)), new THREE.Mesh(variantGeometry.glow, VB));
    slab.rotation.y = flip;
    slab.scale.set(1, 0.9 + hsh(slabIndex, variant) * 0.2, Math.min(1.1, (step / RWALL.seg) * 1.04));
    slab.position.set(0, -variantGeometry.top * 1.2, offset);
    group.add(slab);
    parts.push({ o: slab, d: offset, top: variantGeometry.top * 1.1, x: x + sx * offset, z: z + sz * offset, up: false });
  }
  for (let crackOffset = 0.6; crackOffset < len + 0.5; crackOffset += 1.7) {
    const clamped = Math.min(crackOffset, len - 0.3);
    decal('crack', x + sx * clamped, z + sz * clamped, 1.15, 0x1c140c, { life: dur / TS + 0.5, alpha: 0.7 });
  }
  S.add(group);
  HWV.push({ g: group, parts, t: dur, age: 0, sinking: false });
}
// Dust and pebbles kicked up where a slab breaks or re-enters the ground.
function rwallDust(position, chunkCount) {
  smoke(position.x + rnd(-0.2, 0.2), 0.3, position.z + rnd(-0.2, 0.2), 0xa89470, {
    size: rnd(0.9, 1.3),
    life: rnd(0.45, 0.7),
    alpha: 0.55,
  });
  chunks(position.x, 0.25, position.z, RWALL_STONE, chunkCount, 3.2, 0.07);
}
// Animates every wall visual: slabs rise in a wave, tremble before expiring, then sink; removes finished walls.
function wallFxTick(dtGame) {
  const dt = dtGame / TS;
  for (let wallIndex = HWV.length - 1; wallIndex >= 0; wallIndex--) {
    const wall = HWV[wallIndex];
    wall.t -= dtGame;
    wall.age += dtGame;
    if (wall.t <= 0) {
      kill(wall.g);
      HWV.splice(wallIndex, 1);
      continue;
    }
    const age = wall.age / TS;
    const left = wall.t / TS;
    const warn = Math.max(0, Math.min(1, 1 - (left - RWALL.sink) / (RWALL.warn - RWALL.sink)));
    const down = Math.max(0, 1 - left / RWALL.sink);
    const startSink = down > 0 && !wall.sinking;
    if (startSink) {
      wall.sinking = true;
    }
    wall.parts.forEach((part, partIndex) => {
      const riseProgress = Math.max(0, Math.min(1, (age - partIndex * RWALL.stagger) / RWALL.rise));
      const eased = riseProgress - 1;
      const rise = 1 + 2.4 * eased * eased * eased + 1.4 * eased * eased; // overshoots, then settles
      if (riseProgress > 0 && !part.up) {
        part.up = true;
        rwallDust(part, 2);
        spray(part.x, 0.2, part.z, 0xffa030, 3, 5, { lo: 0.5, hi: 1.2, life: 0.35 });
      }
      const shake = left < RWALL.warn ? 0.35 + 0.65 * warn : 0;
      const wobble = age * TS * 118 + partIndex * 2.3;
      part.o.position.set(
        Math.sin(wobble) * 0.07 * shake,
        -part.top * (1 - rise) - part.top * down * down,
        part.d + Math.sin(wobble * 1.37 + 1) * 0.04 * shake
      );
      part.o.rotation.x = Math.sin(wobble * 0.83 + partIndex) * 0.035 * shake;
      part.o.rotation.z = Math.sin(wobble * 1.13) * 0.06 * shake;
      if (startSink) {
        rwallDust(part, 1);
      } else if (shake && often(5 * shake, dt)) {
        chunks(part.x, 0.15, part.z, RWALL_STONE, 1, 2, 0.06);
        glow(part.x + rnd(-0.3, 0.3), rnd(0.2, 1), part.z + rnd(-0.3, 0.3), 0xffa030, {
          vy: rnd(0.6, 1.6),
          size: rnd(0.18, 0.34),
          life: 0.45,
        });
      }
    });
  }
}
// --- Stun orb visuals: yellow balls knocked out of a stunned enemy fly back to the hammer (see fx/ball_steal.js). ---
const HSTEAL = {
  ballsPerStack: 6, // balls knocked out per batch (one per charge on rivals)
  maxBalls: 20, // cap per stun
  style: {
    colors: [0xffe030, 0xfff27a, 0xffc400], // ball and spark colors
    radius: [0.11, 0.18], // ball size range
  },
};
// Returns how many balls "stacks" batches knock out. Shared by the effect and the mana they carry.
const stunBallCount = (stacks) => Math.min(HSTEAL.maxBalls, stacks * HSTEAL.ballsPerStack);
// Plays "stacks" batches of balls knocked out at (x,z) that return to player number playerIndex.
function hammerStealFx(x, z, playerIndex, stacks) {
  ballStealFx(x, z, playerIndex, stunBallCount(stacks), HSTEAL.style);
}
// Stun mana travelling with its balls (host only): { player, amount, timeLeft (real seconds) }
const STUN_MANA = [];
// Splits the mana of one stun by player pl (times manaMult) into one pending gain per ball.
function stunSendMana(pl, orbBatches, manaMult) {
  const ballCount = stunBallCount(orbBatches);
  const totalMana = stunMana(pl) * manaMult;
  for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
    STUN_MANA.push({
      player: pl,
      amount: totalMana / ballCount,
      timeLeft: ballStealArrival(ballIndex),
    });
  }
}
// lateTick hook: pays the mana whose ball arrived, unless the player is down or gone. Takes the frame time.
function stunManaTick(dtGame) {
  for (let index = STUN_MANA.length - 1; index >= 0; index--) {
    const pending = STUN_MANA[index];
    pending.timeLeft -= dtGame / TS;
    if (pending.timeLeft > 0) {
      continue;
    }
    const player = pending.player;
    if (!player.down && !player.gone) {
      player.mp = Math.min(player.mmp, player.mp + pending.amount);
    }
    STUN_MANA.splice(index, 1);
  }
}
// Drops the mana flying toward player pl (death, respawn, new arena round).
function stunManaDrop(pl) {
  for (let index = STUN_MANA.length - 1; index >= 0; index--) {
    if (STUN_MANA[index].player === pl) {
      STUN_MANA.splice(index, 1);
    }
  }
}
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, { hmsteal: hammerStealFx });
// HUD (left edge, like the Windblade's): passive stacks and extra mace damage (own or watched player). Arena only.
function hammerHud() {
  const box = $('hmhud');
  const isVisible = P.w == 8 && ARENA.on && !P.down;
  css(box, 'display', isVisible ? '' : 'none');
  if (!isVisible) {
    return;
  }
  txt(box.querySelector('b'), '🔨 ×' + hammerStacks(P));
  txt(box.querySelector('span'), tl('hud.mace_bonus', [dec(hammerBonus() * skillDmgMult())]));
}
// Falling and new arena rounds keep the passive stacks (a new match builds new players).
function hammerEnd(pl) {
  stunManaDrop(pl);
  pl.rupT = 0;
  pl.maceT = 0;
  pl.brkT = 0;
}
// Arena reset: clears knockback state, wall visuals and live walls.
function hammerReset() {
  kbReset();
  for (const wall of HWV) {
    kill(wall.g);
  }
  HWV.length = 0;
  SWALLS.length = 0;
  STUN_MANA.length = 0;
}
classHooks({ lateTick: stunManaTick, end: hammerEnd, reset: hammerReset });
// Registers the skill dispatcher and cast poses.
defClass(8, { skill: hammerSkill, pose: ['shout', 'raise', 'raise'] });
defSpeed((pl) => (pl.rupT > 0 ? 1 + nv(HAMMER.rupture, 2).ms : 1) * (1 + maceMs(pl)) * (1 + breakMs(pl)));
defStatus({
  fields: { slowH: 0 },
  timers: ['slowH'],
  holds: ['slowH'],
  override: true,
  slow: (e) => (e.slowH > 0 ? (e.slowHk ?? HAMMER.mace.slow) : null),
});
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(8, {
  tips: ({ HAMMER, L, D, sk, f }) => [
    [
      tl('skill.electric_stomp'),
      tl('skill.stuns_enemies_in_radius_around_you', [
        rt(HAMMER.stomp.stun),
        HAMMER.stomp.r,
        nr(D(HAMMER.stomp.damage, HAMMER.stomp.ap) * sk),
        apTxt(HAMMER.stomp.ap * sk),
      ]),
    ],
    [
      tl('skill.mace_strike'),
      tl('skill.strikes_in_toward_the_cursor_range', [
        HAMMER.mace.arc,
        HAMMER.mace.r,
        nr(maceDmg(HAMMER.mace) * sk),
        apTxt(HAMMER.mace.ap * sk),
        nr((1 - HAMMER.mace.slow) * 100),
        rt(HAMMER.mace.dur),
        HAMMER.mace.knockback,
        rt(HAMMER.mace.stunWall),
        nr(HAMMER.mace.ms * 100),
        rt(HAMMER.mace.msDur),
        tipNum(HAMMER.mace.wallReward),
      ]),
    ],
    [
      tl('skill.rupture'),
      tl('skill.strikes_in_a_straight_line_toward', [
        L(HAMMER.rupture.len),
        HAMMER.rupture.r,
        nr(D(HAMMER.rupture.damage, HAMMER.rupture.ap) * sk),
        apTxt(HAMMER.rupture.ap * sk),
        f(HAMMER.rupture.from),
        rt(HAMMER.rupture.wall),
        rt(HAMMER.rupture.stun),
        nr(HAMMER.rupture.ms * 100),
        rt(HAMMER.rupture.msDur),
        HAMMER.rupture.breakStacks,
        nr(HAMMER.rupture.breakMs * 100),
        rt(HAMMER.rupture.breakMsDur),
      ]),
    ],
  ],
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(8, { damageStyle: HAMMER_DAMAGE });
defClass(8, { weaponName: 'levelup.two_handed_hammer' });
defClass(8, { animSet: 'heavy' }); // weapon family of the animation clips
defClass(8, { twoHanded: true }); // both hands on the weapon in idle and walk

// Aim preview: the mace is a cone, the rupture is a wide line. Returns null for the first skill.
function hammerAimSpec(skillIndex) {
  if (skillIndex === 1) {
    const mace = nv(HAMMER.mace, 1);
    return { cone: mace.arc, r: mace.r, c: 0xffb050 };
  }
  if (skillIndex === 2) {
    const rupture = nv(HAMMER.rupture, 2);
    return { line: rupture.len, wide: rupture.r * 2, c: 0xc8b890 };
  }
  return null;
}

defClass(8, {
  mesh: 13,
  look: { hair: 1 },
  aim: hammerAimSpec,
});
// Passive slot: ic icon, n name, d() text, st(p) -> {v: counter, f: 0..1 fill} while active, else null.
defClass(8, {
  passive: {
    ic: '🔨',
    n: tl('passive.bonebreaker'),
    d: () => {
      const damageMult = skillDmgMult();
      return tl('passive.each_stun_on_a_rival_orc', [
        dec(HAMMER.passive.damage * damageMult),
        hammerStacks(P),
        dec(hammerBonus() * damageMult),
        tipNum(HAMMER.rupture.breakStacks),
        tipNum(dec(stunMana())),
        supportTxt(HAMMER.passive.manaAp, 'p'),
        tipNum(HAMMER.mace.wallReward),
      ]);
    },
    st: (p) => (hammerStacks(p) ? { v: '×' + hammerStacks(p), f: 1 } : null),
  },
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(23, (L, s, f1) => {
  if (P.maceT > 0) {
    const balanceRow = nv(HAMMER.mace, 1);
    const speedPercent = nr(maceMs(P) * 100);
    L.push({
      id: 'mace',
      ic: '🔨',
      n: tl('buff.mace_momentum'),
      v: '+' + speedPercent + '%',
      t: P.maceT,
      T: balanceRow.msDur * TS,
      c: '#ffb050',
      tip: tl('buff.mace_momentum_movement_speed_remaining_s', [speedPercent, s(P.maceT)]),
    });
  }
  if (P.brkT > 0) {
    const balanceRow = nv(HAMMER.rupture, 2);
    const speedPercent = nr(breakMs(P) * 100);
    L.push({
      id: 'brk',
      ic: '💥',
      n: tl('buff.shield_breaker'),
      v: '+' + speedPercent + '%',
      t: P.brkT,
      T: balanceRow.breakMsDur * TS,
      c: '#ffe040',
      tip: tl('buff.shield_breaker_movement_speed_remaining_s', [speedPercent, s(P.brkT)]),
    });
  }
  if (P.rupT > 0) {
    const balanceRow = nv(HAMMER.rupture, 2);
    L.push({
      id: 'rup',
      ic: '🔨',
      n: tl('buff.rupture_momentum'),
      v: '+' + nr(balanceRow.ms * 100) + '%',
      t: P.rupT,
      T: balanceRow.msDur * TS,
      c: '#c8b890',
      tip: tl('buff.rupture_momentum_movement_speed_remaining_s', [nr(balanceRow.ms * 100), s(P.rupT)]),
    });
  }
});
