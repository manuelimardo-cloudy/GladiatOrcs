// Two-handed spear (weapon 9): straight thrust, lunge attack, multi thrust and lancer's charge.
// Times are in seconds (x TS when used); ability damage = abilityDmg(damage, ap) = skill-level damage + AP x ap.
// w: half-width of a straight thrust. speed: units per game-time unit, like the dash (22).
// SPEAR is in constants/class_stats/spear.js. charge.msIn replaces charge.ms while heading (within cone°) at an enemy up to seek away.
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
  const balanceRow = SPEAR.basic;
  SFX.swing();
  V_('thrust', P.p.x, P.p.z, P.g.rotation.y, balanceRow.len);
  lineHit(balanceRow.len, balanceRow.w, atkDmg(), 0.8, true);
}
// Casts skill number skillIndex (0 lunge, 1 multi thrust, 2 lancer's charge).
function spearSkill(skillIndex) {
  const p = P.p;
  const skillDamage = (balanceRow, source) => abilityDmg(balanceRow.damage, balanceRow.ap, source) * skillDmgMult();
  // The lunge uses the channel slot: no casting until it strikes. The caster can attack, and walk once the dash ends.
  // Dashing cancels it, and so does being stunned, rooted or feared (see ccSet).
  if (skillIndex == 0) {
    const balanceRow = nv(SPEAR.lunge, 0);
    const target = aimPoint(balanceRow.dash, balanceRow.dash);
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const distance = Math.hypot(dx, dz);
    P.chan = {
      k: 'lunge',
      x: distance ? dx / distance : 0,
      z: distance ? dz / distance : 0,
      left: distance,
      t: balanceRow.delay * TS,
      d: skillDamage(balanceRow, 's0'),
    };
    P.dest = null;
    P.cast = null;
  }
  // The flurry doesn't pin the caster: it can walk, and every thrust goes toward the cursor.
  if (skillIndex == 1) {
    const balanceRow = nv(SPEAR.multi, 1);
    P.flur = {
      n: balanceRow.n,
      iv: (balanceRow.dur * TS) / balanceRow.n,
      t: 0.001,
      d: skillDamage(balanceRow, 's1') / balanceRow.n,
      st: 0,
    };
  }
  if (skillIndex == 2) {
    const balanceRow = nv(SPEAR.charge, 2);
    P.emb = balanceRow.dur * TS;
    P.embD = skillDamage(balanceRow, 's2');
    ring(p.x, p.z, 2, 0x60e0ff);
    burst(p, 0x60e0ff, 18);
    pop(p, lk('float.charge'), '#80e8ff');
  }
}
// Faces the cursor during the lunge. The dash usually ends right on top of the cursor, where the angle is erratic, so
// a cursor that close keeps the dash direction. Clearing aimT stops the regular aiming from overriding it.
// lunge: the channel state P.chan (x,z dash direction, left distance).
function lungeFace(lunge) {
  let faceX = lunge.x;
  let faceZ = lunge.z;
  if (lunge.left <= 0 && cursorAim()) {
    const dx = CUR.x - P.p.x;
    const dz = CUR.z - P.p.z;
    if (Math.hypot(dx, dz) > 1.5) {
      faceX = dx;
      faceZ = dz;
    }
  }
  if (faceX || faceZ) {
    P.g.rotation.y = Math.atan2(faceX, faceZ);
  }
  P.aimT = 0;
}
// Called from chanTick: dash first, then wind up and strike toward wherever the cursor is by then.
// The dash moves in short steps so a slow frame can't carry it through a wall.
function lungeTick(dt) {
  const lunge = P.chan;
  const balanceRow = nv(SPEAR.lunge, 0);
  if (lunge.left > 0) {
    let remaining = Math.min(lunge.left, balanceRow.speed * dt);
    lunge.left -= remaining;
    for (; remaining > 0; remaining -= 0.4) {
      const step = Math.min(remaining, 0.4);
      P.p.x += lunge.x * step;
      P.p.z += lunge.z * step;
      solid(P.p, 0.5);
    }
    lungeFace(lunge);
    return;
  }
  lunge.t -= dt;
  lungeFace(lunge);
  if (lunge.t > 0) {
    return;
  }
  P.chan = null;
  P.sw = 0.3;
  SFX.pierce();
  V_('thrust', P.p.x, P.p.z, P.g.rotation.y, balanceRow.len);
  lineHit(balanceRow.len, balanceRow.w, lunge.d, 1, false);
}
// Wind-up progress (0 = not lunging). The host reads the channel; guests and replays read the snapshot (lgW).
function lungeW(pl) {
  const isLunging = pl.chan && pl.chan.k == 'lunge';
  if (!isLunging) {
    return pl.lgW || 0;
  }
  const windUp = nv(SPEAR.lunge, 0, pl).delay * TS;
  return Math.max(0.01, Math.min(1, 1 - pl.chan.t / windUp));
}
// Ground telegraph of the coming thrust (everyone): hit area, a fill reaching the tip on impact, and its edges.
const LUNGE_IND = new Map();
function lungeMark() {
  const group = new THREE.Group();
  const length = SPEAR.lunge.len;
  // One flat colored quad of the telegraph, centered at (x,z) with size width x quadLength.
  const addQuad = (color, opacity, x, z, width, quadLength) => {
    const quad = flat(geo('Plane', 1, 1), fx(color, opacity, { depthWrite: false }), x, 0, z);
    quad.scale.set(width, quadLength, 1);
    group.add(quad);
    return quad;
  };
  addQuad(0x60e0ff, 0.22, 0, length / 2, 1, length);
  group.userData.fill = addQuad(0x60e0ff, 0.4, 0, 0, 1, 0.01);
  for (const x of [-0.5, 0.5]) {
    addQuad(0xe0ffff, 0.9, x, length / 2, 0.06, length);
  }
  addQuad(0xe0ffff, 0.9, 0, length, 1.06, 0.2);
  group.scale.x = SPEAR.lunge.w * 2;
  S.add(group);
  return group;
}
// Creates, updates and removes the lunge telegraph of every player (everyone sees it).
function lungeFx() {
  for (const [pl, indicator] of LUNGE_IND) {
    if (!PL.includes(pl)) {
      kill(indicator);
      LUNGE_IND.delete(pl);
    }
  }
  for (const pl of PL) {
    const isHidden = state == 'over' || pl.down || pl.gone;
    const windUp = isHidden ? 0 : lungeW(pl);
    let indicator = LUNGE_IND.get(pl);
    if (!windUp) {
      if (indicator) {
        kill(indicator);
        LUNGE_IND.delete(pl);
      }
      continue;
    }
    if (!indicator) {
      indicator = lungeMark();
      LUNGE_IND.set(pl, indicator);
    }
    const balanceRow = nv(SPEAR.lunge, 0, pl);
    indicator.position.set(pl.p.x, 0.12, pl.p.z);
    indicator.rotation.y = pl.g.rotation.y;
    indicator.scale.x = balanceRow.w * 2;
    indicator.scale.z = balanceRow.len / SPEAR.lunge.len;
    const fill = indicator.userData.fill;
    const fillLength = SPEAR.lunge.len * windUp;
    fill.position.set(0, 0.005, fillLength / 2);
    fill.scale.y = fillLength;
  }
}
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
      if (spearHurt(e, flurry.d * rnd(0.95, 1.05), false)) {
        hitRivalOrc = true;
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
  }
}
// Move speed bonus of the charge while walking in direction (ux,uz).
function chargeMs(ux, uz) {
  if (!(P.emb > 0)) {
    return 0;
  }
  const balanceRow = nv(SPEAR.charge, 2);
  const minCosine = Math.cos((balanceRow.cone * PI) / 180);
  for (const e of E) {
    if (e.dead || e.t.crate || (e.pvp && e.pl.stl > 0)) {
      continue;
    }
    const dx = e.g.position.x - P.p.x;
    const dz = e.g.position.z - P.p.z;
    const distance = Math.hypot(dx, dz);
    if (distance < balanceRow.seek && dx * ux + dz * uz >= distance * minCosine) {
      return balanceRow.msIn;
    }
  }
  return balanceRow.ms;
}
// Runs after the player's movement (mov: whether it moved). Bumping into an enemy while moving spends the charge on a stunning spin.
function spearEmberTick(dt, mov) {
  P.emb -= dt;
  if (!mov) {
    return;
  }
  const balanceRow = nv(SPEAR.charge, 2);
  const p = P.p;
  const touchesEnemy = E.some(
    (e) => !e.dead && !e.t.crate && Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z) < e.cr + PCR + 0.2
  );
  if (!touchesEnemy) {
    return;
  }
  P.emb = 0;
  P.spin = balanceRow.spin;
  P.spinA = P.g.rotation.y;
  ring(p.x, p.z, balanceRow.r, 0x60e0ff);
  V_('lancespin', p.x, p.z, balanceRow.r);
  SFX.whirl();
  let hitRivalOrc = false;
  eachE(
    p.x,
    p.z,
    balanceRow.r,
    (e) => {
      if (!e.t.crate) {
        e.stun = Math.max(e.stun || 0, balanceRow.stun * TS);
        e.dz = e.stun;
        e.ap = 0;
      }
      if (spearHurt(e, P.embD * rnd(0.95, 1.05), false)) {
        hitRivalOrc = true;
      }
    },
    true
  );
  if (hitRivalOrc) {
    spearStack();
  }
}
// Clears the flurry, charge and passive stacks (fall or new round).
function spearEnd(pl) {
  pl.flur = null;
  pl.emb = 0;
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
const ARM_UP = -ELBOW.y;
const ARM_LO = SPEAR_GRIP.arm - ARM_UP;
function armTo(arm, fore, target) {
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
  arm.quaternion.setFromUnitVectors(_spH, toTarget.divideScalar(distance));
  if (fore) {
    arm.scale.y = Math.min(1.35, Math.max(1, distance / (upperLen + lowerLen)));
  } else {
    arm.scale.y = Math.max(0.75, Math.min(1.35, distance / SPEAR_GRIP.arm));
  }
}
// Runs after anim()'s regular pose and replaces torso twist, arms and spear. Poses are written facing forward:
// x,y,z: rear hand; yaw: negative angles the tip across the body; pitch: positive raises the tip; torsoTwist: torso twist.
function spearPose(figure, mov, swing, figureState) {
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
  } else if (figureState && figureState.wind > 0) {
    const windProgress = Math.min(1, figureState.wind * 3);
    y = 0.46 + bob;
    z = 0.24 - 0.4 * windProgress;
    yaw = -0.42 + 0.34 * windProgress;
    pitch = 0.12 - 0.12 * windProgress;
    torsoTwist = 0.5 + 0.4 * windProgress;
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
  // A stun cancels the multi thrust and the lancer's charge.
  interrupt: (pl) => {
    pl.flur = null;
    pl.emb = 0;
  },
});
// Registers the skill, cast poses and the guard that blocks recasting the flurry while it runs.
defClass(9, { skill: spearSkill, pose: [0, 0, 'shout'], guard: (skillIndex) => skillIndex == 1 && !!P.flur });
defSpeed((pl) => 1 + spearMs(pl));
defClass(9, { attack: spearAttack, noAttack: () => !!P.flur });
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(9, {
  tips: ({ SPEAR, ARENA_SETTINGS, D, sk, f }) => [
    [
      tl('skill.lunge_attack'),
      tl('skill.dash_of_up_to_toward_the', [
        SPEAR.lunge.dash,
        rt(SPEAR.lunge.delay),
        SPEAR.lunge.len,
        f(SPEAR.lunge.w * 2),
        nr(D(SPEAR.lunge.damage, SPEAR.lunge.ap) * sk),
        apTxt(SPEAR.lunge.ap * sk),
      ]),
    ],
    [
      tl('skill.multi_thrust'),
      tl('skill.for_s_you_launch_thrusts_in', [
        rt(SPEAR.multi.dur),
        SPEAR.multi.n,
        SPEAR.multi.arc,
        SPEAR.multi.r,
        nr(D(SPEAR.multi.damage, SPEAR.multi.ap) * sk),
        apTxt(SPEAR.multi.ap * sk),
        SPEAR.multi.stacks,
      ]),
    ],
    [
      tl('skill.lancer_charge'),
      tl('skill.for_s_you_gain_speed_with', [
        rt(SPEAR.charge.dur),
        nr(SPEAR.charge.ms * 100),
        nr(SPEAR.charge.msIn * 100),
        SPEAR.charge.seek,
        SPEAR.charge.cone >= 180
          ? tl('skill.regardless_of_which_way_you_go')
          : tl('skill.and_within_of_your_direction', [SPEAR.charge.cone]),
        rt(SPEAR.charge.spin),
        rt(SPEAR.charge.stun),
        SPEAR.charge.r,
        nr(D(SPEAR.charge.damage, SPEAR.charge.ap) * sk),
        apTxt(SPEAR.charge.ap * sk),
        nr(ARENA_SETTINGS.controls * 100),
      ]),
    ],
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
// Damaging skill slots that deal physical damage (armor) instead of magic.
defClass(9, { physicalSkills: [true, true, true] });
defClass(9, { weaponName: 'levelup.two_handed_spear' });
defClass(9, { animSet: 'spear' }); // weapon family of the animation clips

// Aim preview: the lunge is a line with a dash, the multi-thrust is a cone. Returns null for the last skill.
function spearAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const lunge = nv(SPEAR.lunge, 0);
    return { line: lunge.len, dash: lunge.dash, wide: lunge.w * 2, c: 0x60e0ff };
  }
  if (skillIndex === 1) {
    const multi = nv(SPEAR.multi, 1);
    return { cone: multi.arc, r: multi.r, c: 0x60e0ff };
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
  if (P.emb > 0) {
    const balanceRow = nv(SPEAR.charge, 2);
    L.push({
      id: 'emb',
      ic: '🔱',
      n: tl('buff.charge'),
      v: '+' + nr(balanceRow.ms * 100) + '%',
      t: P.emb,
      T: balanceRow.dur * TS,
      c: '#80e8ff',
      tip: tl('buff.lancer_charge_movement_speed_when_moving', [nr(balanceRow.ms * 100), nr(balanceRow.msIn * 100), s(P.emb)]),
    });
  }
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
