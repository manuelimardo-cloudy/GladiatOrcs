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
    P.dstH = balanceRow.regen + apAdd(balanceRow.apHeal);
    ring(playerPos.x, playerPos.z, 2, 0xffd860);
    burst(playerPos, 0xffd860, 14);
    pop(playerPos, lk('float.defensive_stance'), '#ffd860');
  }
}
// --- Shield bash: a short dash (stops on the first body) and then the blow, which stuns ---
function bashTick(dt) {
  const bash = P.bash;
  const balanceRow = nv(SHIELD_BASH, 0);
  const stepDistance = Math.min(dt, bash.t) * balanceRow.dashVel;
  const x = P.p.x + Math.sin(bash.a) * stepDistance;
  const z = P.p.z + Math.cos(bash.a) * stepDistance;
  const isBlocked = blockedAt(x, z, P.p.x, P.p.z, PCR, P);
  bash.t -= dt;
  P.g.rotation.y = bash.a;
  if (!isBlocked) {
    P.p.x = x;
    P.p.z = z;
    solid(P.p, PCR);
  }
  if (isBlocked || bash.t <= 0) {
    P.bash = null;
    tmRun('s0', null, () => bashHit(bash));
  }
}
// The blow at the end of the dash: arc hit that shoves and stuns.
function bashHit(bash) {
  const weapon = WPN[P.w];
  P.g.rotation.y = bash.a;
  slash(weapon);
  P.sw = 0.16;
  arcHit(nv(SHIELD_BASH, 0).arc, weapon.rng, bash.d, 0, 0, bashShove);
  V_('bash', pid());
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
// Per-frame for each guardian: runs the bash dash, the circle timer and the stance regeneration.
function guardTick(dt) {
  if (P.bash) {
    bashTick(dt);
  }
  if (P.gcT > 0) {
    P.gcT -= dt;
    if (P.gcT <= 0) {
      P.gcR = 0;
    }
  }
  if (P.dstT > 0) {
    const healTime = Math.min(dt, P.dstT);
    P.dstT -= dt;
    tmHeal(P, (P.dstH * arHeal() * healTime) / TS, 's2');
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
// Class lifecycle: end and per-player tick.
classHooks({ end: guardEnd, playerTick: guardTick });
classHooks({
  // A stun cancels the shield bash dash.
  interrupt: (pl) => {
    pl.bash = null;
  },
});
defClass(5, { skill: guardSkill, pose: [0, 'raise', 'shout'] });
// Incoming damage multiplier from the stance and any covering circle.
defDamage({ in: (pl, kind) => guardMult(kind) });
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
  tips: ({ SHIELD_BASH, DEFLECT, GCIR, DSTANCE, ARENA_SETTINGS, D, sk, f }) => [
    [
      tl('skill.shield_bash'),
      tl('skill.dash_of_toward_the_cursor_stops', [
        f(SHIELD_BASH.dash),
        SHIELD_BASH.arc,
        f(WPN[5].rng),
        f(SHIELD_BASH.knockback),
        rt(SHIELD_BASH.stun),
        rt(SHIELD_BASH.wall),
        nr(ARENA_SETTINGS.controls * 100),
        nr(bashDmg()),
        dec(100 * SHIELD_BASH.healthMax * sk),
        nr(D(SHIELD_BASH.damage, SHIELD_BASH.ap) * sk),
        apTxt(SHIELD_BASH.ap * sk),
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
      ]),
    ],
    [
      tl('skill.defensive_stance'),
      tl('skill.for_s_you_take_melee_damage', [
        rt(DSTANCE.dur),
        nr(stanceCut().melee * 100),
        nr(stanceCut().proj * 100),
        nr(stanceCut().skill * 100),
        f((DSTANCE.regen + apAdd(DSTANCE.apHeal)) * arHeal()),
        apTxt(DSTANCE.apHeal * arHeal()),
      ]),
    ],
  ],
});
// Damaging skill slots that deal physical damage (armor) instead of magic.
defClass(5, { physicalSkills: [true, false, false] });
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
    const healPerSecond = f1(P.dstH * arHeal());
    L.push({
      id: 'ds',
      ic: '🛡️',
      n: tl('skill.defensive_stance'),
      v: '+' + healPerSecond + '/s',
      t: P.dstT,
      T: nv(DSTANCE, 2).dur * TS,
      c: '#ffd860',
      tip: tl('buff.defensive_stance_melee_damage_projectile_damage', [
        nr(cut.melee * 100),
        nr(cut.proj * 100),
        nr(cut.skill * 100),
        healPerSecond,
        s(P.dstT),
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
