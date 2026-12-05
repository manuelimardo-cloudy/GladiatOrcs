// Ice mage staff (weapon 10): exploding ice ball, cold wave, blizzard and ice cube.
// Times are in seconds (x TS when used); ability damage = abilityDmg(damage, ap) = skill-level damage + AP x ap.
// slow: fraction of speed enemies keep (.2 = 80% slow). passive: extra damage the ice mage deals to chilled enemies.
// Balance table ICE lives in constants/class_stats/ice.js.
// IBL: balls and wave shots in flight; IWQ: wave casts with shots left; IZN: blizzards (host/solo only).
// IFZ: blizzard visuals; ISH: ice shells (everyone).
const IBL = [];
const IWQ = [];
const IZN = [];
const IFZ = [];
const ISH = new Map();
// Damage bonus of the passive for attacker pl against enemy e.
const iceBonus = (pl, e) => (pl.w == 10 && e.chill > 0 ? 1 + ICE.passive : 1);
// Basic ball hit: each hit stacks a slow (ICE.ball.slow each, up to ICE.ball.stacks) and refreshes its timer.
function iceStack(e) {
  if (e.t.crate) {
    return;
  }
  e.iceSt = Math.min(ICE.ball.stacks, (e.iceT > 0 ? e.iceSt || 0 : 0) + 1);
  e.iceT = ICE.ball.slowDur * TS;
}
// Speed multiplier from the stacked slow.
const iceStk = (e) => (e.iceT > 0 ? 1 - ICE.ball.slow * (e.iceSt || 0) : 1);
// Starts (or refreshes) the chill on enemy e; crates and totems are immune.
function applyChill(e) {
  if (!e.t.crate) {
    e.chill = ICE.chill.dur * TS;
  }
}
// Enemy chill timers. chillIn: time left frozen by the cold wave; the chill starts when it runs out.
// Ticks down the chill, blizzard slow and ball stack timers of enemy e by dt.
function iceStatus(e, dt) {
  if (e.chill > 0) {
    e.chill -= dt;
  }
  if (e.slowB > 0) {
    e.slowB -= dt;
  }
  if (e.iceT > 0) {
    e.iceT -= dt;
  }
  if (e.chillIn > 0) {
    e.chillIn -= dt;
    if (e.chillIn <= 0) {
      applyChill(e);
    }
  }
}
// Ice ball mesh at (x,y,z).
const iceMesh = (x, y, z) => mesh(geo('Icosahedron', ICE.ball.size, 0), 0, x, y, z, M(0xb8f0ff, 0x2a7ab0));
// Cold wave front: curved wall of frost with a ground line and ice shards on the crest, facing +z.
// halfAngle: half angle of the arc; the vertices fade out towards the tips. rows: see waveMesh.
function waveGeo(key, frontRadius, halfAngle, rows) {
  return memo(key, () => {
    const segments = 20;
    const positions = [];
    const colors = [];
    const indices = [];
    const rowCount = rows.length;
    for (let segmentIndex = 0; segmentIndex <= segments; segmentIndex++) {
      const along = segmentIndex / segments;
      const angle = -halfAngle + 2 * halfAngle * along;
      const side = Math.sin(PI * along);
      for (const [back, height, alpha] of rows) {
        const radius = frontRadius - back;
        positions.push(
          Math.sin(angle) * radius,
          -1.32 + (height + 1.32) * (0.35 + 0.65 * side),
          Math.cos(angle) * radius - frontRadius
        );
        colors.push(1, 1, 1, alpha * Math.min(1, side * 2.2));
      }
      if (segmentIndex < segments) {
        for (let rowIndex = 0; rowIndex < rowCount - 1; rowIndex++) {
          const vertex = segmentIndex * rowCount + rowIndex;
          indices.push(vertex, vertex + rowCount, vertex + 1, vertex + 1, vertex + rowCount, vertex + rowCount + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geometry.setIndex(indices);
    return geometry;
  });
}
// Shared translucent material of the wave, keyed by color and opacity.
function waveMat(color, opacity) {
  return memo(
    'wave' + color + '_' + opacity,
    () =>
      new THREE.MeshBasicMaterial({
        color,
        opacity,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: 2,
      })
  );
}
const WAVEW = 2; // half width in world units, close to the impact radius
// Builds the cold wave front at (x,y,z): three frost layers plus a crest of ice shards.
function waveMesh(x, y, z) {
  const group = new THREE.Group();
  const frontRadius = 2.4;
  const halfAngle = Math.asin(WAVEW / frontRadius);
  group.position.set(x, y, z);
  // Rows are [distance behind the front, height from the wave centre, alpha].
  group.add(
    mesh(
      waveGeo('wvWall', frontRadius, halfAngle, [
        [0.5, -1.32, 0.6],
        [0, -0.5, 1],
        [0.15, 0.2, 0.9],
        [0.55, 0.5, 0],
      ]),
      0,
      0,
      0,
      0,
      waveMat(0x8fd8ff, 1)
    ),
    mesh(
      waveGeo('wvCrest', frontRadius + 0.06, halfAngle, [
        [0, -0.62, 0],
        [0, -0.45, 1],
        [0, -0.28, 0],
      ]),
      0,
      0,
      0,
      0,
      waveMat(0xffffff, 1)
    ),
    mesh(
      waveGeo('wvFloor', frontRadius + 0.2, halfAngle, [
        [0, -1.32, 0.9],
        [0.45, -1.32, 0.5],
        [1.6, -1.32, 0],
      ]),
      0,
      0,
      0,
      0,
      waveMat(0x50a8f0, 0.8)
    )
  );
  for (let shardIndex = 0; shardIndex < 7; shardIndex++) {
    const angle = (halfAngle * (shardIndex - 3)) / 3.5;
    const shardHeight = 0.75 - Math.abs(shardIndex - 3) * 0.09;
    const shard = mesh(
      geo('Cone', 0.14, 1, 4),
      0,
      Math.sin(angle) * frontRadius,
      -1.35 + shardHeight / 2,
      Math.cos(angle) * frontRadius - frontRadius - 0.15,
      M(0xd8f8ff, 0x2a7ab0)
    );
    shard.scale.y = shardHeight;
    shard.rotation.set(0.45, 0, -angle * 0.8);
    group.add(shard);
  }
  return group;
}
// Snow and mist shed along the whole front while it travels (host and guests, from shotFx).
function waveTrail(waveMeshObj, dt) {
  const position = waveMeshObj.position;
  const facingAngle = waveMeshObj.rotation.y;
  const forwardX = Math.sin(facingAngle);
  const forwardZ = Math.cos(facingAngle);
  for (let particleCount = Math.floor(dt * 90 + Math.random()); particleCount > 0; particleCount--) {
    const sideOffset = rnd(-1, 1) * WAVEW;
    const backOffset = sideOffset * sideOffset * 0.22 + rnd(0, 0.5);
    const x = position.x + forwardZ * sideOffset - forwardX * backOffset;
    const z = position.z - forwardX * sideOffset - forwardZ * backOffset;
    glow(x, rnd(0.15, 1.5), z, Math.random() < 0.45 ? 0xffffff : 0x90d8ff, {
      vy: rnd(-0.3, 0.8),
      size: rnd(0.18, 0.4),
      life: rnd(0.25, 0.55),
    });
    if (Math.random() < 0.3) {
      glow(x - forwardX * 0.5, 0.25, z - forwardZ * 0.5, 0x70c0f0, {
        size: rnd(0.9, 1.5),
        life: 0.5,
        alpha: 0.3,
        grow: 0.5,
      });
    }
  }
}
// Cold wave collision along its whole arc (runs on the floor, so half walls stop it): circles of ICE.wave.size, tip to tip.
// f: the wave projectile; returns true if any circle along the arc touches a pillar, wall or enemy.
function waveHit(f) {
  const circleRadius = f.c.size;
  const position = f.m.position;
  const facingAngle = f.m.rotation.y;
  const forwardX = Math.sin(facingAngle);
  const forwardZ = Math.cos(facingAngle);
  const arcRadius = 2.4;
  for (let circleIndex = -3; circleIndex <= 3; circleIndex++) {
    const sideOffset = (circleIndex / 3) * (WAVEW - circleRadius);
    // How far the arc trails behind its front.
    const trailBehind = arcRadius - Math.sqrt(arcRadius * arcRadius - sideOffset * sideOffset);
    const circleCenter = V(
      position.x + forwardZ * sideOffset - forwardX * trailBehind,
      0,
      position.z - forwardX * sideOffset - forwardZ * trailBehind
    );
    const touchesEnemy = E.some(
      (e) => !e.dead && Math.hypot(circleCenter.x - e.g.position.x, circleCenter.z - e.g.position.z) < circleRadius + e.cr
    );
    if (inGround(circleCenter) || touchesEnemy) {
      return true;
    }
  }
  return false;
}
// Basic attack (costs mana): flies to the cursor (up to its range), exploding there or on the first enemy/pillar.
const iceCost = () => P.mmp * ICE.ball.mp;
function iceAttack() {
  P.mp = Math.max(0, P.mp - iceCost());
  const balanceRow = ICE.ball;
  const target = aimFar(balanceRow.rng);
  const distance = Math.max(1, Math.hypot(target.x - P.p.x, target.z - P.p.z));
  const facingAngle = P.g.rotation.y;
  const ballMesh = iceMesh(P.p.x, 1.4, P.p.z);
  S.add(ballMesh);
  IBL.push({
    m: ballMesh,
    v: V(Math.sin(facingAngle) * balanceRow.sp, 0, Math.cos(facingAngle) * balanceRow.sp),
    life: distance / balanceRow.sp,
    d: atkDmg() * balanceRow.dm,
    ow: P,
  });
  SFX.iceshot();
}
// Ice ball explosion at the ball's position: damages, stacks the slow and pushes back every enemy in radius.
function iceBoom(f) {
  const balanceRow = ICE.ball;
  const { x, z } = f.m.position;
  ring(x, z, balanceRow.r, 0x80d8ff);
  V_('iceboom', x, z, balanceRow.r);
  burst(V(x, 0, z), 0xb8f0ff, 10);
  SFX.iceboom();
  eachE(
    x,
    z,
    balanceRow.r,
    (e) => {
      basicHurt(e, f.d * rnd(0.85, 1.15));
      iceStack(e);
      knock(e, V(x, 0, z), 0.5);
    },
    true
  );
}
// Cold wave shot: flies its full range toward the cursor; on impact damages and roots, chill starts when the root ends.
// damage: per-shot damage; balanceRow: the wave table row.
function waveShot(damage, balanceRow) {
  aimCur(0.3);
  P.sw = 0.3;
  const facingAngle = P.g.rotation.y;
  const waveMeshObj = waveMesh(P.p.x, 1.4, P.p.z);
  waveMeshObj.rotation.y = facingAngle;
  S.add(waveMeshObj);
  IBL.push({
    m: waveMeshObj,
    v: V(Math.sin(facingAngle) * balanceRow.sp, 0, Math.cos(facingAngle) * balanceRow.sp),
    life: balanceRow.rng / balanceRow.sp,
    d: damage,
    c: balanceRow,
    ow: P,
    wave: 1,
    src: 's0',
  });
  SFX.coldwave();
}
// Cold wave impact: damages and roots everything in radius; chillIn reads the root back.
function waveBoom(f) {
  const balanceRow = f.c;
  const { x, z } = f.m.position;
  ring(x, z, balanceRow.r, 0x80d8ff);
  V_('coldburst', x, z, balanceRow.r);
  burst(V(x, 0, z), 0xb8f0ff, 14);
  SFX.coldhit();
  eachE(
    x,
    z,
    balanceRow.r,
    (e) => {
      hurt(e, f.d * rnd(0.95, 1.05));
      if (!e.dead && !e.t.crate) {
        e.root = Math.max(e.root || 0, balanceRow.root * TS);
        e.chillIn = e.root;
        burst(e.g.position, 0xb8f0ff, 6);
      }
    },
    true
  );
}
// Chill (no damage) around the caster: played on entering and on leaving the ice cube.
function iceNova() {
  const { x, z } = P.p;
  const radius = nv(ICE.cube, 2).r;
  ring(x, z, radius, 0x80d8ff);
  V_('icenova', x, z, radius);
  burst(P.p, 0xb8f0ff, 16);
  SFX.iceboom();
  eachE(
    x,
    z,
    radius,
    (e) => {
      applyChill(e);
    },
    true
  );
}
// Casts skill number skillIndex (0 cold wave, 1 blizzard, 2 ice cube).
function iceSkill(skillIndex) {
  const p = P.p;
  const skillDamage = (balanceRow) => abilityDmg(balanceRow.damage, balanceRow.ap) * skillDmgMult();
  if (skillIndex == 0) {
    const balanceRow = nv(ICE.wave, 0);
    // the shots leave from iceTick
    IWQ.push({ n: balanceRow.strikes, t: 0, d: skillDamage(balanceRow), c: balanceRow, ow: P });
  }
  if (skillIndex == 1) {
    const balanceRow = nv(ICE.blizzard, 1);
    const { x, z } = aimPoint(balanceRow.def, balanceRow.rng);
    const duration = balanceRow.dur * TS;
    IZN.push({
      x,
      z,
      r: balanceRow.r, // radius
      t: duration, // time left
      iv: balanceRow.tick * TS, // seconds between damage ticks
      nx: balanceRow.tick * TS, // time until the next tick
      n: Math.round(balanceRow.dur / balanceRow.tick), // ticks left
      d: skillDamage(balanceRow) * balanceRow.tick, // damage per tick
      slow: balanceRow.slow, // speed fraction kept
      slowDur: balanceRow.slowDur, // slow duration (s, x TS)
      ow: P, // owner
    });
    V_('blizzard', x, z, balanceRow.r, duration);
  }
  // The cube pins the caster (no move/attack/cast/dash/items); it takes no damage and can't be targeted.
  if (skillIndex == 2) {
    P.cube = nv(ICE.cube, 2).dur * TS;
    P.cubeIn = 0;
    P.dash = 0;
    P.dest = null;
    P.cast = null;
    P.aimT = 0;
    pop(p, lk('float.ice_cube'), '#a0e8ff');
    purgeDebuffs(P);
    iceNova();
    const manaGained = Math.min(P.mmp - P.mp, P.mmp * ICE.cube.mana);
    if (manaGained > 0) {
      P.mp += manaGained;
      pop(p, lk('float.plus_mana', [Math.round(manaGained)]), '#7fb0ff');
    }
  }
}
// Called from updPlayer while the cube is up.
function cubeTick(dt) {
  P.cube -= dt;
  P.cubeIn += dt;
  if (P.cube <= 0) {
    cubeEnd();
  }
}
// Leaving the cube: timeout, or the skill pressed again after ICE.cube.min. The cooldown keeps running.
function cubeEnd() {
  P.cube = 0;
  iceNova();
}
// Skill pressed again while in the cube: leaves it once the minimum time has passed.
function cubeCancel() {
  if (P.cubeIn >= ICE.cube.min * TS) {
    cubeEnd();
  }
}
// Per-frame update of pending wave shots, flying balls/waves and blizzards (dt in game time).
function iceTick(dt) {
  // Pending cold wave shots, each aimed at the cursor at that moment; going down or into the cube cancels the rest.
  for (let queueIndex = IWQ.length - 1; queueIndex >= 0; queueIndex--) {
    const queued = IWQ[queueIndex];
    withPS(queued.ow, 's0', () => {
      const isDisabled = P.down || P.gone || P.cube > 0 || (P.pvpE && (P.pvpE._st > 0 || P.pvpE._fear > 0));
      if (isDisabled) {
        queued.n = 0;
        return;
      }
      queued.t -= dt;
      if (queued.t <= 0) {
        queued.n--;
        queued.t += queued.c.every * TS;
        waveShot(queued.d, queued.c);
      }
    });
    if (queued.n <= 0) {
      IWQ.splice(queueIndex, 1);
    }
  }
  for (let projectileIndex = IBL.length - 1; projectileIndex >= 0; projectileIndex--) {
    const projectile = IBL[projectileIndex];
    withPS(projectile.ow, projectile.src, () => {
      const position = projectile.m.position;
      const substeps = Math.max(1, Math.ceil((projectile.v.length() * dt) / 0.4));
      const stepTime = Math.min(dt, Math.max(0, projectile.life)) / substeps;
      let hit = false;
      for (let substep = 0; substep < substeps && !hit; substep++) {
        position.addScaledVector(projectile.v, stepTime);
        if (projectile.wave) {
          hit = waveHit(projectile);
        } else {
          const touchesEnemy = E.some(
            (e) => !e.dead && Math.hypot(position.x - e.g.position.x, position.z - e.g.position.z) < ICE.ball.size + e.cr
          );
          hit = inPillar(position) || touchesEnemy;
        }
      }
      projectile.life -= dt;
      if (hit || projectile.life <= 0) {
        if (projectile.wave) {
          waveBoom(projectile);
        } else {
          iceBoom(projectile);
        }
        kill(projectile.m);
        IBL.splice(projectileIndex, 1);
      }
    });
  }
  for (let blizzardIndex = IZN.length - 1; blizzardIndex >= 0; blizzardIndex--) {
    const blizzard = IZN[blizzardIndex];
    withPS(blizzard.ow, 's1', () => {
      blizzard.t -= dt;
      blizzard.nx -= dt;
      for (const e of E) {
        if (!e.dead && !e.t.crate && inFire(blizzard, e)) {
          e.slowB = blizzard.slowDur * TS;
          e.slowBk = blizzard.slow;
          applyChill(e);
        }
      }
      while (blizzard.nx <= 1e-6 && blizzard.n > 0) {
        blizzard.n--;
        blizzard.nx += blizzard.iv;
        for (const e of E) {
          if (!e.dead && inFire(blizzard, e)) {
            quietHit(() => hurt(e, blizzard.d));
          }
        }
      }
      if (blizzard.n <= 0 && blizzard.t <= 0) {
        IZN.splice(blizzardIndex, 1);
      }
    });
  }
}

// --- Visuals (host and guests) ---
const iceShellMat = new THREE.MeshLambertMaterial({
  color: 0xbfeeff,
  emissive: 0x1c4a6a,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
});
// Blizzard area, replayed by guests from the 'blizzard' effect.
function blizzardFx(x, z, r, dur) {
  IFZ.push({ m: marker(x, z, r, 0.25, 0x90d8ff, 0.8, 0.18), x, z, r, t: dur, acc: 0 });
}
// Translucent block around a frozen enemy (width wide, height tall) or a cubed player.
function iceShell(key, position, width, height, seen) {
  let shell = ISH.get(key);
  if (!shell) {
    shell = mesh(geo('Box', 1, 1, 1), 0, 0, 0, 0, iceShellMat);
    shell.rotation.y = rnd(0, 1.5);
    S.add(shell);
    ISH.set(key, shell);
  }
  shell.scale.set(width, height, width);
  shell.position.set(position.x, height / 2, position.z);
  seen.add(key);
}
// Per-frame visuals (host and guests): blizzard snow, plus ice shells around cubed players and frozen enemies.
function iceFxTick(dt) {
  for (let zoneIndex = IFZ.length - 1; zoneIndex >= 0; zoneIndex--) {
    const zone = IFZ[zoneIndex];
    zone.t -= dt;
    zone.acc += (dt / TS) * 34;
    while (zone.acc >= 1) {
      zone.acc--;
      const angle = rnd(0, PI * 2);
      const distance = zone.r * Math.sqrt(Math.random());
      const x = zone.x + Math.cos(angle) * distance;
      const z = zone.z + Math.sin(angle) * distance;
      RAIN.add(particle(x, 8, z, 0xc8f4ff, { vy: -22 }));
      if (Math.random() < 0.35) {
        BITS.add(
          particle(x, 5, z, Math.random() < 0.5 ? 0xb8f0ff : 0x70c0f0, {
            vy: -8 / TS,
            size: rnd(0.18, 0.34),
            spin: 6 / TS,
          })
        );
        glow(x, 0.3, z, 0xd8f8ff, { size: 0.7, life: 0.25, alpha: 0.5 });
      }
    }
    if (zone.t <= 0) {
      kill(zone.m);
      IFZ.splice(zoneIndex, 1);
    }
  }
  const seen = new Set();
  for (const pl of PL) {
    const statusBits = pl.fxb | 0;
    if (pl.down || pl.gone) {
      continue;
    }
    if (statusBits & FXB.cube) {
      iceShell(pl, pl.p, 2, 3, seen);
    } else if (statusBits & FXB.froz) {
      iceShell(pl, pl.p, 1.7, 1.4, seen);
    }
  }
  for (const e of E) {
    const isFrozen = ((NET.role == 'guest' ? e.vst | 0 : enemyBits(e)) & 32) !== 0;
    if (!e.dead && !e.pvp && isFrozen) {
      iceShell(e, e.g.position, e.cr * 2.1, 1.5 * e.t.s, seen);
    }
  }
  for (const [key, shell] of ISH) {
    if (!seen.has(key)) {
      kill(shell);
      ISH.delete(key);
    }
  }
}
// Arena reset: removes projectiles, blizzard visuals and ice shells, and empties every list.
function iceReset() {
  for (const projectile of IBL) {
    kill(projectile.m);
  }
  for (const zone of IFZ) {
    kill(zone.m);
  }
  for (const shell of ISH.values()) {
    kill(shell);
  }
  IBL.length = 0;
  IWQ.length = 0;
  IZN.length = 0;
  IFZ.length = 0;
  ISH.clear();
}
classHooks({ tick: iceTick, reset: iceReset });
// Registers the skill, cast poses and the "early" hook that lets the cube skill key leave the cube.
defClass(10, {
  skill: iceSkill,
  pose: ['shout', 'raise', 'raise'],
  // Returns true when the key press was consumed by leaving the cube.
  early: (skillIndex) => {
    if (skillIndex == 2 && P.cube > 0) {
      if (!paused && !P.down) {
        cubeCancel();
      }
      return true;
    }
  },
});
defDamage({ out: (A, e) => iceBonus(A, e) });
defStatus({
  fields: { chill: 0, chillIn: 0, slowB: 0, iceT: 0 },
  holds: ['slowB', 'chill', 'chillIn', 'iceT'],
  tick: iceStatus,
  slow: (e) => Math.min(e.slowB > 0 ? (e.slowBk ?? ICE.blizzard.slow) : 1, e.chill > 0 ? ICE.chill.slow : 1),
  mul: iceStk,
});
defClass(10, { attack: iceAttack, attackCost: () => iceCost(), busy: () => P.cube > 0, noDash: () => P.cube > 0 });
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(10, {
  tips: ({ ICE, D, sk }) => [
    [
      tl('skill.cold_wave'),
      tl('skill.fires_projectiles_one_every_s_each', [
        ICE.wave.strikes,
        rt(ICE.wave.every),
        ICE.wave.rng,
        String(ICE.wave.r).replace('.', I18N.dec),
        nr(D(ICE.wave.damage, ICE.wave.ap) * sk),
        apTxt(ICE.wave.ap * sk),
        rt(ICE.wave.root),
        ICE.chill.dur,
        nr((1 - ICE.chill.slow) * 100),
      ]),
    ],
    [
      tl('skill.blizzard'),
      tl('skill.storm_at_the_cursor_max_with', [
        ICE.blizzard.rng,
        ICE.blizzard.r,
        rt(ICE.blizzard.dur),
        nr(D(ICE.blizzard.damage, ICE.blizzard.ap) * sk),
        apTxt(ICE.blizzard.ap * sk),
        nr((1 - ICE.blizzard.slow) * 100),
        ICE.chill.dur,
      ]),
    ],
    [
      tl('skill.ice_cube'),
      tl('skill.for_s_you_are_invulnerable_and', [
        rt(ICE.cube.dur),
        rt(ICE.cube.min),
        ICE.cube.r,
        ICE.chill.dur,
        Math.round(ICE.cube.mana * 100),
      ]),
    ],
  ],
});
defClass(10, {
  basicTip: () =>
    tl('levelup.throws_a_slow_ice_ball_toward', [
      ICE.ball.rng,
      String(ICE.ball.r).replace('.', I18N.dec),
      nr(ICE.ball.slow * 100),
      ICE.ball.stacks,
      ICE.ball.slowDur,
      String(ICE.ball.mp * 100).replace('.', I18N.dec),
      String(+iceCost().toFixed(1)).replace('.', I18N.dec),
    ]),
});
defClass(10, { atkMul: () => ICE.ball.dm });
defClass(10, { weaponName: 'levelup.ice_staff' });
defClass(10, { animSet: 'caster' }); // weapon family of the animation clips
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(10, { damageStyle: ICE_DAMAGE, basicAp: () => ICE.ball.ap });

// Aim preview: the wave is a line that keeps firing, the blizzard is a ground circle. Returns null for the cube.
function iceAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const wave = nv(ICE.wave, 0);
    return { line: wave.rng, wide: wave.size * 2, follow: (wave.strikes - 1) * wave.every, c: 0x90d8ff };
  }
  if (skillIndex === 1) {
    const blizzard = nv(ICE.blizzard, 1);
    return { def: blizzard.def, max: blizzard.rng, r: blizzard.r, c: 0x90d8ff };
  }
  return null;
}

// Glow of the third skill button while the ice cube is on.
function iceButtonGlow(skillIndex) {
  return skillIndex === 2 && P.cube > 0 ? '0 0 12px 3px #a0e8ff' : '';
}

defClass(10, {
  mesh: 15,
  aim: iceAimSpec,
  glow: iceButtonGlow,
  // The cube skill toggles, so holding its key must not re-cast it.
  noRepeat: (skillIndex) => skillIndex === 2,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(10, {
  passive: {
    ic: '❄️',
    n: tl('passive.frost'),
    d: () => tl('passive.damage_to_chilled_enemies', [nr(ICE.passive * 100)]),
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(31, (L, s, f1) => {
  if (P.cube > 0) {
    L.push({
      id: 'cube',
      ic: '🧊',
      n: tl('skill.ice_cube'),
      v: '',
      t: P.cube,
      T: nv(ICE.cube, 2).dur * TS,
      c: '#a0e8ff',
      tip: tl('buff.ice_cube_invulnerable_and_untargetable_you', [nr(ICE.cube.min), s(P.cube)]),
    });
  }
});
// Debuff icon: chilled by an ice mage.
defDebuff({
  id: 'chill',
  read: (proxy) => (proxy.chill > 0 ? [proxy.chill] : null),
  view: (values, formatSeconds, timeLeft) => ({
    ic: '❄️',
    n: tl('debuff.chill_name'),
    v: '',
    c: '#a0e8ff',
    tip: tl('debuff.chill', [nr(ICE.passive * 100), nr((1 - ICE.chill.slow) * 100), formatSeconds(timeLeft)]),
  }),
});
