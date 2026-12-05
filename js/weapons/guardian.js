// Guardian shield skills, defensive buffs and the protective circle.
// Damage cut of the defensive stance per damage kind: weaker in the arena.
const stanceCut = () => (ARENA.on ? nv(ARENA_SETTINGS, 2).positionDefensive : nv(DSTANCE, 2).cut);
// Shield bash damage: a share of max health plus the ability damage.
const bashDmg = () => {
  const balanceRow = nv(SHIELD_BASH, 0);
  return (P.max * balanceRow.healthMax + abilityDmg(balanceRow.damage, balanceRow.ap, 's0')) * skillDmgMult();
};
// Skill hook: 0 shield bash, 1 defensive circle, 2 defensive stance.
function guardSkill(skillIndex) {
  const playerPos = P.p;
  if (skillIndex == 0) {
    const balanceRow = nv(SHIELD_BASH, 0);
    P.bash = { t: balanceRow.dash / balanceRow.dashVel, a: P.g.rotation.y, d: bashDmg() };
    P.dest = null;
    burst(playerPos, 0x6ab0ff, 8);
  }
  if (skillIndex == 1) {
    const balanceRow = nv(GCIR, 1);
    P.gcT = balanceRow.dur * TS;
    P.gcR = balanceRow.r;
    ring(playerPos.x, playerPos.z, P.gcR, 0x6ab0ff);
    burst(playerPos, 0x6ab0ff, 14);
  }
  if (skillIndex == 2) {
    const balanceRow = nv(DSTANCE, 2);
    P.dstT = balanceRow.dur * TS;
    P.dstH = balanceRow.regen + supportAdd(balanceRow.apHeal, 's2');
    ring(playerPos.x, playerPos.z, 2, 0xffd860);
    burst(playerPos, 0xffd860, 14);
    pop(playerPos, lk('float.defensive_stance'), '#ffd860');
  }
}
// --- Shield bash: a short dash (stops on the first body), a brief warning over the area and then the blow ---
const BASH_SWING = 0.16; // length of the shield swing animation (game time)
// Per-frame while bashing: keeps the guardian facing the bash direction and runs the dash or the warning.
function bashTick(dt) {
  const bash = P.bash;
  P.g.rotation.y = bash.a;
  P.aimT = 0;
  if (bash.warn == null) {
    bashDash(bash, dt);
  } else {
    bashWait(bash, dt);
  }
}
// Moves the dash forward; when it ends or hits something, the warning starts.
function bashDash(bash, dt) {
  const balanceRow = nv(SHIELD_BASH, 0);
  const stepDistance = Math.min(dt, bash.t) * balanceRow.dashVel;
  const x = P.p.x + Math.sin(bash.a) * stepDistance;
  const z = P.p.z + Math.cos(bash.a) * stepDistance;
  const isBlocked = blockedAt(x, z, P.p.x, P.p.z, PCR, P);
  bash.t -= dt;
  if (!isBlocked) {
    P.p.x = x;
    P.p.z = z;
    solid(P.p, PCR);
  }
  if (isBlocked || bash.t <= 0) {
    bashWarnStart(bash);
  }
}
// Starts the warning: shows the area about to be hit and plays its sound.
function bashWarnStart(bash) {
  const balanceRow = nv(SHIELD_BASH, 0);
  bash.warn = balanceRow.warn * TS;
  V_('bashWarn', P.p.x, P.p.z, bash.a, balanceRow.arc, WPN[P.w].rng, balanceRow.warn);
  SFX.bash_warn();
}
// Counts the warning down and then lands the blow.
function bashWait(bash, dt) {
  bash.warn -= dt;
  if (bash.warn > 0) {
    return;
  }
  P.bash = null;
  tmRun('s0', null, () => bashHit(bash));
}
// The blow after the warning: arc hit that shoves and stuns. Basic attacks wait for the swing to finish.
function bashHit(bash) {
  const weapon = WPN[P.w];
  P.g.rotation.y = bash.a;
  slash(weapon);
  P.sw = BASH_SWING;
  P.atk = Math.max(P.atk, BASH_SWING);
  arcHit(nv(SHIELD_BASH, 0).arc, weapon.rng, bash.d, 0, 0, bashImpact);
  V_('bash', pid());
}
// Per enemy hit by the bash: restores the guardian's mana (crates give none), then shoves and stuns.
function bashImpact(e) {
  if (!e.t.crate) {
    P.mp = Math.min(P.mmp, P.mp + nv(SHIELD_BASH, 0).hitMana);
  }
  bashShove(e);
}
// Knockback and stun. kbShove (knockback.js) reports whether a wall, pillar or arena edge stops the target;
// if so, the longer wall stun lands on the crash.
function bashShove(e) {
  const balanceRow = nv(SHIELD_BASH, 0);
  const isStunnable = !(e.dead || e.t.crate || (e.pvp && (e.pl.dash > 0 || e.pl.inv > 0 || ARENA.frz > 0)));
  // Stuns the target for the given time units.
  const applyStun = (stunTime) => {
    const stunDuration = stunTime * TS;
    e.stun = Math.max(e.stun || 0, stunDuration);
    e.dz = Math.max(e.dz || 0, stunDuration);
    e.ap = 0;
  };
  const hitWall = kbShove(e, P.p, balanceRow.knockback, () => {
    if (!isStunnable) {
      return;
    }
    applyStun(balanceRow.wall);
    pop(e.g.position, lk('float.into_the_wall'), '#ffe860');
    burst(e.g.position, 0xfff6a0, 14);
  });
  if (isStunnable && !hitWall) {
    applyStun(balanceRow.stun);
  }
}
// --- Parry: a click while the defensive circle is up sends back the projectiles that enter it at that moment ---
// Click while the circle is up: records the parry time (respecting the wait between parries).
function guardParry() {
  const isArenaLocked = ARENA.on && (ARENA.frz > 0 || (P.pvpE && P.pvpE._st > 0));
  if (P.w != 5 || !(P.gcR > 0) || P.down || P.cube > 0 || isArenaLocked) {
    return;
  }
  if (P.parryT != null && T - P.parryT < nv(DEFLECT, 1).wait * TS) {
    return;
  }
  P.parryT = T;
}
// True when the projectile entered guardian's circle close enough (before or after) to the guardian's click.
function parried(projectile, guardian, tolerance) {
  const position = projectile.m.position;
  if (Math.hypot(position.x - guardian.p.x, position.z - guardian.p.z) > guardian.gcR) {
    if (projectile.gcIn) {
      projectile.gcIn.delete(guardian);
    }
    return false;
  }
  if (!projectile.gcIn) {
    projectile.gcIn = new Map();
  }
  const entryTimes = projectile.gcIn;
  if (!entryTimes.has(guardian)) {
    entryTimes.set(guardian, T);
  }
  return guardian.parryT != null && Math.abs(guardian.parryT - entryTimes.get(guardian)) <= tolerance;
}
// Unit direction and distance from position back to the shooter; straight back if the shooter is gone.
function backDir(position, shooterPos, velocityX, velocityZ) {
  const dx = shooterPos ? shooterPos.x - position.x : -velocityX;
  const dz = shooterPos ? shooterPos.z - position.z : -velocityZ;
  const length = Math.hypot(dx, dz) || 1;
  return { x: dx / length, z: dz / length, d: shooterPos ? length : 10 };
}
// Projectiles with a velocity vector: monster shots (AW) and rival arrows, orbs, fireballs, ice, stars.
function turnBack(projectile, shooterPos) {
  const position = projectile.m.position;
  const speed = projectile.v.length();
  const backDirection = backDir(position, shooterPos, projectile.v.x, projectile.v.z);
  projectile.v.set(backDirection.x * speed, 0, backDirection.z * speed);
  projectile.life = backDirection.d / speed + 0.3;
  projectile.m.rotation.y = Math.atan2(backDirection.x, backDirection.z);
}
// Finishes a parry: clears the entry record, extends the circle and plays the feedback.
function parryDone(projectile, guardian) {
  projectile.gcIn = null;
  guardian.gcT += nv(DEFLECT, 1, guardian).extra * TS;
  const position = projectile.m.position;
  ring(position.x, position.z, 1.2, 0xbfe0ff);
  burst(position, 0xbfe0ff, 10);
  pop(guardian.p, lk('float.reflected'), '#bfe0ff');
  SFX.hit();
}
// Host/solo, before any projectile moves: sends back every parried projectile of every guardian's circle.
function reflectTick() {
  for (const guardian of PL) {
    if (guardian.w != 5 || !(guardian.gcR > 0) || guardian.down || guardian.gone) {
      continue;
    }
    const deflectRow = nv(DEFLECT, 1, guardian);
    const isLocalOrBot = guardian === LP || guardian.bot;
    const tolerance = (deflectRow.window + (isLocalOrBot ? 0 : deflectRow.onlineMargin)) * TS;
    const isRivalShot = (projectile) => ARENA.on && projectile.ow && !ally(projectile.ow, guardian);
    const shooterPosOf = (projectile) => {
      if (projectile.ow.down || projectile.ow.gone) {
        return null;
      }
      return projectile.ow.p;
    };
    for (const shot of AW) {
      if (!shot.back && parried(shot, guardian, tolerance)) {
        const hasLiveSource = shot.src && !shot.src.dead;
        turnBack(shot, hasLiveSource ? shot.src.g.position : null);
        shot.back = guardian;
        shot.d *= deflectRow.dm;
        parryDone(shot, guardian);
      }
    }
    for (const projectileList of [PA, FB, FBL, IBL, ISS, BDW, PRB]) {
      for (const projectile of projectileList) {
        if (isRivalShot(projectile) && parried(projectile, guardian, tolerance)) {
          turnBack(projectile, shooterPosOf(projectile));
          projectile.ow = guardian;
          projectile.d *= deflectRow.dm;
          if (projectile.db) {
            projectile.db *= deflectRow.dm;
          }
          projectile.src = 's1';
          if (projectile.h) {
            projectile.h = projectile.h instanceof Set ? new Set() : [];
          }
          if (projectileList === FB) {
            projectile.tg = null;
            projectile.tot = 0;
          }
          parryDone(projectile, guardian);
        }
      }
    }
    // Potions (only the harmful ones) are lobbed back to their thrower.
    for (const potion of PTL) {
      if ((potion.k == 0 || potion.k == 2) && isRivalShot(potion) && parried(potion, guardian, tolerance)) {
        const position = potion.m.position;
        const throwerPos = potion.ow.p;
        const distance = Math.hypot(throwerPos.x - position.x, throwerPos.z - position.z);
        potion.fx = position.x;
        potion.fz = position.z;
        potion.tx = throwerPos.x;
        potion.tz = throwerPos.z;
        potion.t = 0;
        potion.dur = Math.max(0.3, distance / ALC.sp);
        potion.h = 1 + distance * 0.18;
        potion.ow = guardian;
        parryDone(potion, guardian);
      }
    }
    // Hooks and blades advance along a line from their origin.
    for (const lineProjectiles of [NHK, DKN]) {
      for (const projectile of lineProjectiles) {
        if (isRivalShot(projectile) && parried(projectile, guardian, tolerance)) {
          const position = projectile.m.position;
          const backDirection = backDir(position, shooterPosOf(projectile), projectile.sx, projectile.sz);
          projectile.x = position.x;
          projectile.z = position.z;
          projectile.sx = backDirection.x;
          projectile.sz = backDirection.z;
          projectile.s = 0;
          projectile.ow = guardian;
          projectile.m.rotation.y = Math.atan2(backDirection.x, backDirection.z);
          parryDone(projectile, guardian);
        }
      }
    }
  }
}
// A returned monster shot hits monsters instead of players. Returns true when it is spent.
function backShot(shot, dt) {
  return withPS(shot.back, 's1', () => {
    const position = shot.m.position;
    const subSteps = Math.max(1, Math.ceil((shot.v.length() * dt) / 0.4));
    shot.life -= dt;
    let isSpent = false;
    let hitEnemy = null;
    for (let subStep = 0; subStep < subSteps && !isSpent; subStep++) {
      position.addScaledVector(shot.v, dt / subSteps);
      hitEnemy = E.find((e) => !e.dead && Math.hypot(position.x - e.g.position.x, position.z - e.g.position.z) < 0.25 + e.cr);
      isSpent = !!hitEnemy || inPillar(position);
    }
    isSpent = isSpent || shot.life <= 0;
    if (isSpent && shot.r) {
      ring(position.x, position.z, shot.r, 0xa040ff);
      V_('shadowboom', position.x, position.z, shot.r);
      SFX.shadowboom();
      eachE(position.x, position.z, shot.r, (e) => hurt(e, shot.d));
    } else if (hitEnemy) {
      hurt(hitEnemy, shot.d);
    }
    return isSpent;
  });
}
// Returns how many living allies (not the guardian) and enemies (no crates or summons) are inside the circle.
function circleUnits() {
  const isInside = (position) => dist(P.p, position) <= P.gcR;
  const allies = PL.filter((pl) => pl !== P && ally(P, pl) && !pl.down && !pl.gone && isInside(pl.p));
  const enemies = E.filter((e) => !e.dead && !e.t.crate && isInside(e.g.position));
  return allies.length + enemies.length;
}
// Restores the guardian's mana for every unit inside the circle during activeTime.
function circleMana(activeTime) {
  const manaPerSecond = nv(GCIR, 1).unitMana * circleUnits();
  P.mp = Math.min(P.mmp, P.mp + (manaPerSecond * activeTime) / TS);
}
// Mana per second the defensive stance gives pl, 0 while it is down.
function stanceMana(pl) {
  if (!(pl.dstT > 0)) {
    return 0;
  }
  return nv(DSTANCE, 2, pl).manaRegen;
}
// Per-frame for each guardian: runs the bash dash, the circle timer, its mana and the stance health and mana regeneration.
function guardTick(dt) {
  if (P.bash) {
    bashTick(dt);
  }
  if (P.gcT > 0) {
    circleMana(Math.min(dt, P.gcT));
    P.gcT -= dt;
    if (P.gcT <= 0) {
      P.gcR = 0;
    }
  }
  if (P.dstT > 0) {
    const activeTime = Math.min(dt, P.dstT);
    P.mp = Math.min(P.mmp, P.mp + (stanceMana(P) * activeTime) / TS);
    P.dstT -= dt;
    tmHeal(P, (P.dstH * activeTime) / TS, 's2');
  }
}
// --- Defensive stance orbs: on each hit, light orbs drop from the guardian and fly to everyone it heals ---
const STANCE_ORBS = {
  balls: 5, // orbs per healed player
  style: {
    colors: [0xfff3a0, 0xffffff, 0x6fe87a], // light yellow, white, green
    radius: [0.1, 0.16], // orb size range
    motes: 8, // small sparks per healed player
    moteRadius: [0.04, 0.07], // spark size range
  },
};
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // Orbs dropped by the guardian at (x,z) that return to player number targetIndex.
  guardorbs(x, z, targetIndex) {
    ballStealFx(x, z, targetIndex, STANCE_ORBS.balls, STANCE_ORBS.style);
  },
});
// Stance heals travelling with their orbs (host only): { player, giver, amount, timeLeft (real seconds) }
const STANCE_HEALS = [];
// Drops the orbs from the guardian toward player pl and splits the health into one pending heal per orb.
function stanceSendHeal(guardian, pl, amount) {
  V_('guardorbs', guardian.p.x, guardian.p.z, pid(pl));
  for (let ballIndex = 0; ballIndex < STANCE_ORBS.balls; ballIndex++) {
    STANCE_HEALS.push({
      player: pl,
      giver: guardian,
      amount: amount / STANCE_ORBS.balls,
      timeLeft: ballStealArrival(ballIndex),
    });
  }
}
// lateTick hook: pays the heals whose orb arrived, unless the player is down or gone. Takes the frame time.
function stanceHealTick(dtGame) {
  for (let index = STANCE_HEALS.length - 1; index >= 0; index--) {
    const pending = STANCE_HEALS[index];
    pending.timeLeft -= dtGame / TS;
    if (pending.timeLeft > 0) {
      continue;
    }
    if (!pending.player.down && !pending.player.gone) {
      tmHeal(pending.player, pending.amount, 's2', pending.giver);
    }
    STANCE_HEALS.splice(index, 1);
  }
}
// end hook: drops the heals flying toward player pl (death, respawn, new arena round).
function stanceHealDrop(pl) {
  for (let index = STANCE_HEALS.length - 1; index >= 0; index--) {
    if (STANCE_HEALS[index].player === pl) {
      STANCE_HEALS.splice(index, 1);
    }
  }
}
// reset hook: drops all heals in flight.
function stanceHealReset() {
  STANCE_HEALS.length = 0;
}
classHooks({ lateTick: stanceHealTick, end: stanceHealDrop, reset: stanceHealReset });
// onHurt hook: a direct hit on a guardian in stance restores mana at once and sends health orbs to itself and nearby allies.
function stanceOnHit(guardian, kind) {
  const isStanceUp = guardian.dstT > 0;
  if (!isStanceUp || kind === 'dot') {
    return;
  }
  const balanceRow = nv(DSTANCE, 2, guardian);
  for (const pl of PL) {
    const isInReach = ally(guardian, pl) && dist(guardian.p, pl.p) <= balanceRow.hitRadius;
    if (!isInReach || pl.down || pl.gone) {
      continue;
    }
    stanceSendHeal(guardian, pl, balanceRow.hitHeal);
    pl.mp = Math.min(pl.mmp, pl.mp + balanceRow.hitMana);
  }
}
// Class end hook: clears circle, stance, bash and parry state.
function guardEnd(pl) {
  pl.gcT = 0;
  pl.gcR = 0;
  pl.dstT = 0;
  pl.bash = null;
  pl.parryT = null;
}
// true if the player stands inside any living guardian's circle (circles do not stack).
const inGuardCircle = (pl) => PL.some((g) => ally(g, pl) && g.gcR > 0 && !g.down && dist(g.p, pl.p) <= g.gcR);
// Block of a guardian's circle (grows with its AP): best circle covering pl, 0 outside all.
const circleBlock = (guardian) => {
  const balanceRow = nv(GCIR, 1, guardian);
  return Math.min(1, balanceRow.block + apAdd(balanceRow.apBlock, guardian));
};
// Best circle block covering the player (0 outside all circles).
const guardBlock = (pl) => {
  let bestBlock = 0;
  for (const guardian of PL) {
    const isCovering = ally(guardian, pl) && guardian.gcR > 0 && !guardian.down && dist(guardian.p, pl.p) <= guardian.gcR;
    if (isCovering) {
      bestBlock = Math.max(bestBlock, circleBlock(guardian));
    }
  }
  return bestBlock;
};
// Damage multiplier for the acting player; kind is 'melee', 'proj' or 'skill'.
function guardMult(kind) {
  let multiplier = 1;
  if (P.dstT > 0) {
    multiplier *= 1 - (stanceCut()[kind] || 0);
  }
  return multiplier * (1 - guardBlock(P));
}
// Circle visual, driven by pl.gcR so host and guests draw it the same way.
function guardFx() {
  skinFx();
  stanceFx();
  for (const pl of PL) {
    const isActive = pl.gcR > 0 && !pl.down && !pl.gone;
    if (isActive && !pl.gcm) {
      pl.gcm = marker(pl.p.x, pl.p.z, 1, 0.06, 0x6ab0ff, 0.85, 0.18);
    }
    if (!pl.gcm) {
      continue;
    }
    pl.gcm.visible = isActive;
    if (isActive) {
      pl.gcm.position.set(pl.p.x, 0.08, pl.p.z);
      pl.gcm.scale.setScalar(pl.gcR);
    }
  }
}
// Stoneskin visual, driven by pl.skinOn so host and guests draw it the same way.
// skinStone is also what the break effect (VX.rocks) throws, so stones fly off from their orbit.
const SKIN_N = 28; // stones orbiting
const SKIN_R = 0.85; // orbit radius
const SKIN_SPIN = 2; // spin speed (radians per second)
const SKIN_FAST = 5; // extra spin multiplier reached at the moment of explosion
// Builds stone number stoneIndex of the orbiting ring.
const skinStone = (stoneIndex) => {
  const orbitAngle = (stoneIndex * PI * 2) / SKIN_N;
  return I(
    stoneIndex % 2 ? 0.22 : 0.3,
    stoneIndex % 2 ? 0x8a8e98 : 0x6a6e76,
    Math.cos(orbitAngle) * SKIN_R,
    0.6 + (stoneIndex % 3) * 0.55,
    Math.sin(orbitAngle) * SKIN_R
  );
};
// Per-frame: creates, shows, spins (faster when about to break) and hides each player's stone ring.
function skinFx() {
  for (const pl of PL) {
    const isActive = pl.skinOn && !pl.down && !pl.gone;
    if (isActive && !pl.skm) {
      const stoneGroup = new THREE.Group();
      pl.skm = stoneGroup;
      for (let stoneIndex = 0; stoneIndex < SKIN_N; stoneIndex++) {
        stoneGroup.add(skinStone(stoneIndex));
      }
      S.add(stoneGroup);
    }
    if (!pl.skm) {
      continue;
    }
    pl.skm.visible = isActive;
    if (isActive) {
      const userData = pl.skm.userData;
      const skin = pl.skin;
      const warningTime = STONESKIN.warning * TS;
      const isBreaking = skin && skin.t < warningTime;
      const spinBoost = isBreaking ? 1 + SKIN_FAST * (1 - Math.max(0, skin.t) / warningTime) : 1;
      userData.a = (userData.a || 0) + (userData.T0 == null ? 0 : Math.max(0, T - userData.T0)) * SKIN_SPIN * spinBoost;
      userData.T0 = T;
      pl.skm.position.set(pl.p.x, 0, pl.p.z);
      pl.skm.rotation.y = userData.a;
    } else {
      pl.skm.userData.T0 = null;
    }
  }
}
// Defensive stance visual, driven by the FXB.def bit so host and guests draw it the same way.
const STANCE_PLATES = 4; // shields orbiting the guardian
const STANCE_RADIUS = 1.25; // orbit radius of the shields
const STANCE_SPIN = 1.6; // orbit speed (radians per real second)
const STANCE_GOLD = 0xffd860;
const STANCE_BLUE = 0x6ab0ff;
const STANCE_MESHES = new Map(); // player -> stance group
// Builds one floating shield facing outward at the given orbit angle: gold rim, steel face and boss.
function stancePlate(angle) {
  const plate = new THREE.Group();
  const rim = mesh(geo('Cylinder', 0.46, 0.46, 0.07, 6), 0, 0, 0, 0, fx(STANCE_GOLD, 0.9, { depthWrite: false }));
  const face = mesh(geo('Cylinder', 0.36, 0.36, 0.1, 6), 0, 0, 0, 0, fx(STANCE_BLUE, 0.75, { depthWrite: false }));
  const boss = mesh(geo('Sphere', 0.12, 8, 6), 0, 0, 0, 0.07, fx(0xfff4c0, 0.95, { depthWrite: false }));
  rim.rotation.x = PI / 2;
  face.rotation.x = PI / 2;
  plate.add(rim, face, boss);
  plate.scale.y = 1.3;
  plate.position.set(Math.sin(angle) * STANCE_RADIUS, 1.05, Math.cos(angle) * STANCE_RADIUS);
  plate.rotation.y = angle;
  return plate;
}
// Builds the whole stance group (orbiting shields, ground rings and a faint dome) and adds it to the scene.
function stanceMesh() {
  const group = new THREE.Group();
  const plates = new THREE.Group();
  for (let plateIndex = 0; plateIndex < STANCE_PLATES; plateIndex++) {
    plates.add(stancePlate((plateIndex * PI * 2) / STANCE_PLATES));
  }
  const additive = { depthWrite: false, blending: THREE.AdditiveBlending };
  const innerRing = flat(geo('Ring', 1.05, 1.2, 6), fx(STANCE_GOLD, 0.85, additive), 0, 0.1, 0);
  const outerRing = flat(geo('Ring', 1.5, 1.6, 40), fx(STANCE_GOLD, 0.6, additive), 0, 0.09, 0);
  const dome = mesh(geo('Sphere', 1.4, 24, 12, 0, PI * 2, 0, PI / 2), 0, 0, 0, 0, fx(STANCE_GOLD, 0.13, additive));
  group.add(plates, innerRing, outerRing, dome);
  group.userData = { plates, innerRing, outerRing };
  S.add(group);
  return group;
}
// Sparks rising around the guardian and a periodic ground pulse; elapsed is in real seconds.
function stanceParticles(position, userData, elapsed) {
  if (often(26, elapsed)) {
    const angle = rnd(0, PI * 2);
    const x = position.x + Math.cos(angle) * STANCE_RADIUS;
    const z = position.z + Math.sin(angle) * STANCE_RADIUS;
    glow(x, rnd(0.1, 0.5), z, STANCE_GOLD, { vy: rnd(1.6, 3), size: rnd(0.22, 0.42), life: rnd(0.5, 0.8) });
  }
  userData.pulse = (userData.pulse || 0) - elapsed;
  if (userData.pulse <= 0) {
    userData.pulse = 0.8;
    decal('rune', position.x, position.z, 1.9, STANCE_GOLD, { life: 0.9, spin: 1.5, follow: position, alpha: 0.7 });
    decal('wave', position.x, position.z, 2.2, STANCE_BLUE, { from: 0.4, life: 0.6, follow: position, alpha: 0.6 });
  }
}
// Places and animates one player's stance group.
function stancePose(group, pl) {
  const userData = group.userData;
  const seconds = T / TS;
  const elapsed = userData.last == null ? 0 : Math.max(0, seconds - userData.last);
  userData.last = seconds;
  group.position.set(pl.p.x, 0, pl.p.z);
  userData.plates.rotation.y = seconds * STANCE_SPIN;
  userData.plates.position.y = Math.sin(seconds * 3) * 0.07;
  userData.innerRing.rotation.z = -seconds;
  userData.outerRing.scale.setScalar(1 + Math.sin(seconds * 5) * 0.06);
  stanceParticles(pl.p, userData, elapsed);
}
// Removes every stance group from the scene.
function stanceReset() {
  for (const group of STANCE_MESHES.values()) {
    kill(group);
  }
  STANCE_MESHES.clear();
}
// Per-frame: creates, animates and removes the stance group of each player.
function stanceFx() {
  for (const pl of PL) {
    const isActive = !!(pl.fxb & FXB.def) && !pl.down && !pl.gone && state != 'menu' && !stlHidden(pl);
    let group = STANCE_MESHES.get(pl);
    if (!isActive) {
      if (group) {
        kill(group);
        STANCE_MESHES.delete(pl);
      }
      continue;
    }
    if (!group) {
      group = stanceMesh();
      STANCE_MESHES.set(pl, group);
    }
    group.visible = pl.g.visible;
    stancePose(group, pl);
  }
  for (const [pl, group] of STANCE_MESHES) {
    if (!PL.includes(pl)) {
      kill(group);
      STANCE_MESHES.delete(pl);
    }
  }
}
// --- Temple Link (passive): enemies that stay close get tied to the guardian by a halo of light that feeds it ---
// Every client runs this tracker from the positions it already has, so nothing extra travels over the network.
// pl.templeLinks: Map target -> { nearTime, isLinked, lingerTime, mesh }.
const TEMPLE_GOLD = 0xffe9a0;
// Position of a link target: rival orcs keep it in p, monsters in their figure.
const templeTargetPos = (target) => (PL.includes(target) ? target.p : target.g.position);
// Living enemies of the guardian that can be linked: monsters and visible rival orcs.
function templeTargets(guardian) {
  const monsters = E.filter((e) => !e.dead && !e.pvp && !e.tot && !e.skel && !e.t.crate);
  const rivals = PL.filter((pl) => !ally(guardian, pl) && !pl.down && !pl.gone && !isStl(pl));
  return monsters.concat(rivals);
}
// Advances one link; inRange tells whether its target is close enough. Returns false once the link can be forgotten.
function templeLinkStep(link, inRange, dt) {
  if (inRange) {
    link.nearTime += dt;
    if (link.nearTime >= TEMPLE_LINK.linkTime * TS) {
      link.isLinked = true;
      link.lingerTime = 0;
    }
  } else {
    link.nearTime = 0;
    if (link.isLinked) {
      link.isLinked = false;
      link.lingerTime = TEMPLE_LINK.linger * TS;
      templeShatter(link);
    }
  }
  if (!link.isLinked) {
    link.lingerTime = Math.max(0, link.lingerTime - dt);
  }
  return inRange || link.lingerTime > 0;
}
// Updates every link of one guardian.
function templeTrack(guardian, dt) {
  if (!guardian.templeLinks) {
    guardian.templeLinks = new Map();
  }
  const links = guardian.templeLinks;
  const isLinkable = (target) => dist(guardian.p, templeTargetPos(target)) <= TEMPLE_LINK.radius;
  const nearby = new Set(templeTargets(guardian).filter(isLinkable));
  for (const target of nearby) {
    if (!links.has(target)) {
      links.set(target, { nearTime: 0, isLinked: false, lingerTime: 0, mesh: null });
    }
  }
  for (const [target, link] of links) {
    if (!templeLinkStep(link, nearby.has(target), dt)) {
      templeHide(link);
      links.delete(target);
    }
  }
}
// Links that currently grant the bonus (tied or lingering), capped at the maximum.
function templeCount(pl) {
  if (!pl.templeLinks) {
    return 0;
  }
  const feeding = [...pl.templeLinks.values()].filter((link) => link.isLinked || link.lingerTime > 0);
  return Math.min(TEMPLE_LINK.maxLinks, feeding.length);
}
// Totals granted by the current links of pl.
const templeMana = (pl) => templeCount(pl) * TEMPLE_LINK.manaRegen;
const templeHeal = (pl) => templeCount(pl) * TEMPLE_LINK.hpRegen;
const templeCut = (pl) => templeCount(pl) * TEMPLE_LINK.damageCut;
const templeResist = (pl) => templeCount(pl) * TEMPLE_LINK.ccResist;
// Seconds-left share of the longest linger, or 1 while any link is tied.
function templeFill(pl) {
  const links = [...pl.templeLinks.values()];
  if (links.some((link) => link.isLinked)) {
    return 1;
  }
  return Math.max(...links.map((link) => link.lingerTime)) / (TEMPLE_LINK.linger * TS);
}
// Per-frame for the acting guardian: applies the mana and health of its links.
function templeRegen(dt) {
  if (!templeCount(P)) {
    return;
  }
  P.mp = Math.min(P.mmp, P.mp + (templeMana(P) * dt) / TS);
  tmHeal(P, (templeHeal(P) * dt) / TS, 'p');
}
// Builds the visual of one link: a thin beam of light and a small halo under the target.
function templeMesh() {
  const group = new THREE.Group();
  const additive = { depthWrite: false, blending: THREE.AdditiveBlending };
  const beam = mesh(geo('Cylinder', 0.05, 0.05, 1, 6), 0, 0, 0, 0, fx(TEMPLE_GOLD, 0.75, additive));
  const aura = mesh(geo('Cylinder', 0.14, 0.14, 1, 8), 0, 0, 0, 0, fx(TEMPLE_GOLD, 0.2, additive));
  const halo = flat(geo('Ring', 0.55, 0.7, 28), fx(TEMPLE_GOLD, 0.8, additive), 0, 0.1, 0);
  group.add(beam, aura, halo);
  group.userData = { beam, aura, halo };
  S.add(group);
  return group;
}
// Stretches the beam from the guardian to the target and pulses the halo.
function templePose(link, from, to) {
  if (!link.mesh) {
    link.mesh = templeMesh();
  }
  const start = new THREE.Vector3(from.x, 1.1, from.z);
  const end = new THREE.Vector3(to.x, 0.9, to.z);
  const direction = end.clone().sub(start);
  const length = direction.length() || 0.01;
  const { beam, aura, halo } = link.mesh.userData;
  for (const part of [beam, aura]) {
    part.position.copy(start).addScaledVector(direction, 0.5);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    part.scale.set(1, length, 1);
  }
  halo.position.set(to.x, 0.1, to.z);
  halo.scale.setScalar(1 + Math.sin((T / TS) * 6) * 0.1);
  link.from = start;
  link.to = end;
}
// Removes the visual of a link.
function templeHide(link) {
  if (link.mesh) {
    kill(link.mesh);
    link.mesh = null;
  }
}
// The halo breaks: shards of light jump off the whole beam and fall.
function templeShatter(link) {
  if (!link.mesh) {
    return;
  }
  const SHARDS = 14;
  for (let shard = 0; shard <= SHARDS; shard++) {
    const point = link.from.clone().lerp(link.to, shard / SHARDS);
    glow(point.x, point.y, point.z, TEMPLE_GOLD, { vy: rnd(-3, 2), size: rnd(0.2, 0.4), life: rnd(0.35, 0.65) });
  }
  burst(link.to, TEMPLE_GOLD, 10);
  templeHide(link);
}
// Draws the tied links of a guardian, never more than the ones that count.
function templeDraw(guardian) {
  const isHidden = state == 'menu' || stlHidden(guardian);
  let drawn = 0;
  for (const [target, link] of guardian.templeLinks) {
    if (!link.isLinked || isHidden || drawn >= TEMPLE_LINK.maxLinks) {
      templeHide(link);
      continue;
    }
    templePose(link, guardian.p, templeTargetPos(target));
    drawn++;
  }
}
// Drops every link of pl and its visuals.
function templeClear(pl) {
  if (!pl.templeLinks) {
    return;
  }
  for (const link of pl.templeLinks.values()) {
    templeHide(link);
  }
  pl.templeLinks = null;
}
// Per-frame on host and guests: tracks and draws the links of every standing guardian.
function templeTick(dt) {
  for (const pl of PL) {
    if (pl.w != 5 || pl.down || pl.gone) {
      templeClear(pl);
      continue;
    }
    templeTrack(pl, dt);
    templeDraw(pl);
  }
}
classHooks({ end: templeClear, playerTick: templeRegen, fxTick: templeTick, reset: () => PL.forEach(templeClear) });
defDamage({ in: (pl) => 1 - templeCut(pl) });
defCcResist(templeResist);
defRegen({ label: () => tl('passive.temple_link'), hp: templeHeal, mp: templeMana });
defRegen({ label: () => tl('skill.defensive_stance'), mp: stanceMana });
// Percentage and decimal formats of the passive texts.
const templePct = (share) => nr(share * 100);
const templeDec = (value) => ('' + Math.round(value * 10) / 10).replace('.', I18N.dec);
// Passive tooltip.
function templeText() {
  return tl('passive.temple_link_desc', [
    templeDec(TEMPLE_LINK.linkTime),
    templeDec(TEMPLE_LINK.radius),
    templeDec(TEMPLE_LINK.manaRegen),
    templeDec(TEMPLE_LINK.hpRegen),
    templePct(TEMPLE_LINK.damageCut),
    templePct(TEMPLE_LINK.ccResist),
    TEMPLE_LINK.maxLinks,
    templeDec(TEMPLE_LINK.linger),
  ]);
}
defClass(5, {
  passive: {
    ic: '🔗',
    n: tl('passive.temple_link'),
    d: templeText,
    st: (pl) => {
      const count = templeCount(pl);
      if (!count) {
        return null;
      }
      return { v: '×' + count, f: templeFill(pl) };
    },
  },
});
// Buff icon of Temple Link with the current totals.
defBuffs(22, (buffList) => {
  const count = templeCount(P);
  if (!count) {
    return;
  }
  buffList.push({
    id: 'tlink',
    ic: '🔗',
    n: tl('passive.temple_link'),
    v: '×' + count,
    t: null,
    c: '#ffe9a0',
    tip: tl('buff.temple_link', [
      count,
      templeDec(templeMana(P)),
      templeDec(templeHeal(P)),
      templePct(templeCut(P)),
      templePct(templeResist(P)),
    ]),
  });
});
// Class lifecycle: end and per-player tick.
classHooks({ end: guardEnd, playerTick: guardTick, reset: stanceReset });
classHooks({
  // A stun cancels the shield bash dash.
  interrupt: (pl) => {
    pl.bash = null;
  },
});
defClass(5, { skill: guardSkill, pose: [0, 'raise', 'shout'] });
// Incoming damage multiplier from the stance and any covering circle.
defDamage({ in: (pl, kind) => guardMult(kind) });
defDamage({ onHurt: stanceOnHit });
// hitCap hook: while in stance, returns the largest share of max health one hit can take.
defDamage({ hitCap: (pl) => (pl.dstT > 0 ? nv(DSTANCE, 2, pl).maxHit : Infinity) });
defShield(hpShield('skin', { order: 4, color: '#d8d0b8' }));
defClass(5, {
  // Cannot attack while bashing.
  noAttack: () => !!P.bash,
  // Dashing cancels the bash.
  onDash: () => {
    P.bash = null;
  },
});
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(5, {
  tips: ({ SHIELD_BASH, DEFLECT, GCIR, DSTANCE, D, sk, f }) => [
    [
      tl('skill.shield_bash'),
      tl('skill.dash_of_toward_the_cursor_stops', [
        f(SHIELD_BASH.dash),
        SHIELD_BASH.arc,
        f(WPN[5].rng),
        f(SHIELD_BASH.knockback),
        rt(SHIELD_BASH.stun),
        rt(SHIELD_BASH.wall),
        nr(bashDmg()),
        dec(100 * SHIELD_BASH.healthMax * sk),
        nr(D(SHIELD_BASH.damage, SHIELD_BASH.ap) * sk),
        apTxt(SHIELD_BASH.ap * sk),
        nr(SHIELD_BASH.hitMana),
        rt(SHIELD_BASH.warn),
      ]),
    ],
    [
      tl('skill.defensive_circle'),
      tl('skill.for_s_a_circle_of_radius', [
        rt(GCIR.dur),
        f(GCIR.r),
        nr(circleBlock(P) * 100),
        apPt(GCIR.apBlock),
        nr((DEFLECT.dm - 1) * 100),
        rt(DEFLECT.wait),
        dec(DEFLECT.extra),
        f(GCIR.unitMana),
      ]),
    ],
    [
      tl('skill.defensive_stance'),
      tl('skill.for_s_you_take_melee_damage', [
        rt(DSTANCE.dur),
        nr(stanceCut().melee * 100),
        nr(stanceCut().proj * 100),
        nr(stanceCut().skill * 100),
        f(DSTANCE.regen + supportAdd(DSTANCE.apHeal, 's2')),
        supportTxt(DSTANCE.apHeal, 's2'),
        nr(DSTANCE.hitMana),
        f(DSTANCE.hitHeal),
        f(DSTANCE.hitRadius),
        f(DSTANCE.manaRegen),
        nr(DSTANCE.maxHit * 100),
      ]),
    ],
  ],
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(5, { damageStyle: GUARDIAN_DAMAGE });
defClass(5, { weaponName: 'levelup.guardian_shield' });
defClass(5, { animSet: 'shield' }); // weapon family of the animation clips

// Aim preview: the cone and dash of the shield bash. Returns null for the other skills.
function guardianAimSpec(skillIndex) {
  if (skillIndex !== 0) {
    return null;
  }
  const bash = nv(SHIELD_BASH, 0);
  return { cone: bash.arc, r: WPN[5].rng, fwd: bash.dash, c: 0x6ab0ff };
}

defClass(5, {
  mesh: 10,
  anim: { shield: 1 },
  aim: guardianAimSpec,
  // Melee hits of the guardian freeze the screen with the shield's own hit-stop value.
  holdAt: () => HIT_FX.hold.shieldAt,
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(12, (L, s, f1) => {
  if (P.skin && P.skin.hp > 0) {
    const skin = P.skin;
    L.push({
      id: 'ss',
      ic: '🪨',
      n: tl('skill.stoneskin'),
      v: '' + nr(skin.hp),
      t: skin.t,
      T: skin.dur,
      c: '#c8b890',
      tip: tl('buff.stoneskin_absorbs_the_next_damage_when', [nr(skin.hp), rt(STONESKIN.warning), s(skin.t)]),
    });
  }
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(20, (L, s, f1) => {
  if (P.dstT > 0) {
    const cut = stanceCut();
    const healPerSecond = f1(P.dstH);
    const balanceRow = nv(DSTANCE, 2);
    L.push({
      id: 'ds',
      ic: '🛡️',
      n: tl('skill.defensive_stance'),
      v: '+' + healPerSecond + '/s',
      t: P.dstT,
      T: balanceRow.dur * TS,
      c: '#ffd860',
      tip: tl('buff.defensive_stance_melee_damage_projectile_damage', [
        nr(cut.melee * 100),
        nr(cut.proj * 100),
        nr(cut.skill * 100),
        healPerSecond,
        s(P.dstT),
        nr(balanceRow.hitMana),
        dec(balanceRow.hitHeal),
        nr(balanceRow.hitRadius),
        nr(stanceMana(P)),
        nr(balanceRow.maxHit * 100),
      ]),
    });
  }
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(57, (L, s, f1) => {
  if (inGuardCircle(P)) {
    L.push({
      id: 'gc',
      ic: '🔵',
      n: tl('skill.defensive_circle'),
      v: '−' + nr(guardBlock(P) * 100) + '%',
      t: null,
      c: '#6ab0ff',
      tip: tl('buff.defensive_circle_blocks_of_the_damage', [nr(guardBlock(P) * 100)]),
    });
  }
});
