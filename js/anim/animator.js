// Clip animator for the playable orcs. Layers, from bottom to top:
//  1. locomotion (idle / walk / run), played at the rate that matches the real move speed;
//  2. an action (attack combo, cast, dash, hit, emote, get up) over the upper body, or the whole body when standing
//     still or when the action needs the legs;
//  3. a fading snapshot of the last pose, so every switch crossfades instead of snapping;
//  4. the procedural pose of anim() for whatever has no clip yet (and for crowd control: stun, fear, knockback...),
//     faded in and out.
// With no clips loaded every orc runs anim() exactly as before. localStorage gcsAnimV2 = '0' turns clips off.
const ANIM_ENABLED = localStorage.getItem('gcsAnimV2') !== '0';
const ANIM_POSE_SIZE = ANIM_BONES.length * 4 + 3; // bone quaternions, then the hip offset
const ANIM_ROOT = ANIM_BONES.length * 4; // index of the hip offset in a pose
const ANIM_ROOT_LIMIT = 0.6; // max sideways / forward hip offset, so a lunge doesn't leave the selection ring
const ANIM_TORSO_Y = 0.75; // rest height of the torso pivot (fig())
const ANIM_LEG_Y = 0.72; // rest height of the hip joints (fig())
const ANIM_RECOVERY_RATE = 1.3; // playback rate of an attack or cast after its impact
// Locomotion rate = (move speed / clip speed) ^ this. 1 would keep the feet planted, but orcs move about three
// times faster than a mocap run, so a softer curve keeps the legs readable (some foot slide, like most action games).
const ANIM_CADENCE_EXPONENT = 0.5;
const ANIM_RATE_MIN = 0.6; // slowest locomotion playback rate
const ANIM_RATE_MAX = 2.2; // fastest locomotion playback rate
const ANIM_ATTACK_IMPACT = 0.4; // fraction of the swing window where the clip's hit marker lands
const ANIM_CAST_IMPACT = 0.5; // fraction of the cast window where the clip's release marker lands
const ANIM_COMBO_RESET = 1.2; // seconds without attacking that restart the combo
const ANIM_CLIP_HUNCH_SHARE = 0.35; // share of the orc hunch kept under clips (see animClipHunch)
const ANIM_HUNCH_HEAD = 0.9; // share of the orc hunch the head takes back, to keep looking forward
const _animQuat = new THREE.Quaternion();
const _animAxisX = new THREE.Vector3(1, 0, 0);
const _animAxisZ = new THREE.Vector3(0, 0, 1);

// Animator state of a figure, created on first use. Reads family (animSet), class id and gender from the figure.
function animState(g) {
  const u = g.userData;
  if (!u.animator) {
    u.animator = {
      family: u.animSet || 'common',
      classId: u.animClass || null, // class id, for per-class clips
      fem: !!(u.opts && u.opts.fem),
      lastT: T, // game time of the previous update
      lastX: g.position.x,
      lastZ: g.position.z,
      speed: 0, // smoothed horizontal speed, figure units per real second
      loco: null, // {clip, femStyle, time}
      action: null, // {kind, clip, femStyle, time, elapsed, window, full}
      swingBefore: 0,
      castKindBefore: null,
      castLeftBefore: 0,
      dashBefore: 0,
      hitBefore: 0,
      emoteBefore: null,
      combo: 0,
      comboT: -99,
      legWeight: 1, // how much of the legs the action drives (0 while walking)
      procWeight: 1, // weight of anim()'s procedural pose
      pose: new Float32Array(ANIM_POSE_SIZE),
      actionPose: new Float32Array(ANIM_POSE_SIZE),
      procPose: new Float32Array(ANIM_POSE_SIZE),
      lastPose: animIdentityPose(),
      snap: new Float32Array(ANIM_POSE_SIZE),
      snapWeight: 0,
      snapFade: 0.15,
      restUpX: u.up.position.x,
      restUpZ: u.up.position.z,
      restLegX: u.lR.position.x,
    };
  }
  return u.animator;
}

// A pose with every bone at rest.
function animIdentityPose() {
  const pose = new Float32Array(ANIM_POSE_SIZE);
  for (let i = 3; i < ANIM_ROOT; i += 4) {
    pose[i] = 1;
  }
  return pose;
}

// Main entry for orcs, in place of anim(g, mov, sw, o): same arguments, same flags in o.
function animOrc(g, mov, sw, o) {
  if (!ANIM_ENABLED || animClipCount == 0) {
    anim(g, mov, sw, o);
    return;
  }
  const u = g.userData;
  const a = animState(g);
  const dt = animClock(a, g);
  animUpdateLocomotion(a, g, mov, dt);
  animUpdateAction(a, sw, o, mov, dt);
  const legTarget = mov ? 0 : 1;
  a.legWeight = animApproach(a.legWeight, legTarget, dt / 0.15);
  const procTarget = animNeedsProcedural(a, u, sw, o) ? 1 : 0;
  a.procWeight = a.loco ? animApproach(a.procWeight, procTarget, dt / 0.15) : 1;
  a.snapWeight = Math.max(0, a.snapWeight - dt / a.snapFade);

  const pose = a.pose;
  animComposeClips(a, o, pose);
  if (a.procWeight > 0) {
    animResetBones(u, a);
    anim(g, mov, sw, o);
    animReadPose(u, a, a.procPose);
    animBlend(pose, pose, a.procPose, a.procWeight, null);
  }
  if (a.procWeight < 1) {
    animWritePose(u, a, pose);
    if (u.lance) {
      spearPose(u, mov, sw, o);
    }
    if (u.guitar) {
      guitarPose(u, mov, sw, o);
    }
  }
  a.lastPose.set(pose);
}

// Real seconds since the last update (follows slow motion, like T) and the smoothed move speed.
function animClock(a, g) {
  const dt = Math.min(0.1, Math.max(0, (T - a.lastT) / TS));
  a.lastT = T;
  const moved = Math.hypot(g.position.x - a.lastX, g.position.z - a.lastZ);
  a.lastX = g.position.x;
  a.lastZ = g.position.z;
  const isTeleport = moved > 3;
  if (dt > 0 && !isTeleport) {
    const instantSpeed = moved / dt / (g.scale.x || 1);
    a.speed += (instantSpeed - a.speed) * Math.min(1, dt * 10);
  }
  return dt;
}

// Moves value toward target by at most step.
function animApproach(value, target, step) {
  if (value < target) {
    return Math.min(target, value + step);
  }
  return Math.max(target, value - step);
}

// Starts a crossfade from the pose shown last frame, lasting the given seconds.
function animSnapshot(a, seconds) {
  a.snap.set(a.lastPose);
  a.snapWeight = 1;
  a.snapFade = seconds;
}

// Natural speed of a locomotion clip, figure units per second (0 when it isn't locomotion).
function animClipSpeed(clip) {
  return clip.stride > 0 ? clip.stride / clip.dur : 0;
}

// Picks idle / walk / run for the current speed, crossfading on change; walk and run keep their step phase.
function animUpdateLocomotion(a, g, mov, dt) {
  const next = animPickLocomotion(a, mov);
  const current = a.loco;
  if (!next) {
    a.loco = null;
    return;
  }
  if (!current || current.clip !== next.clip) {
    let time = 0;
    if (current && current.clip.stride > 0 && next.clip.stride > 0) {
      time = (current.time / current.clip.dur) * next.clip.dur;
    }
    if (current) {
      animSnapshot(a, 0.2);
    }
    a.loco = { clip: next.clip, femStyle: next.femStyle, time };
  }
  const loco = a.loco;
  let rate = 1;
  const naturalSpeed = animClipSpeed(loco.clip);
  if (naturalSpeed > 0) {
    const cadence = Math.pow(a.speed / naturalSpeed, ANIM_CADENCE_EXPONENT);
    rate = Math.min(ANIM_RATE_MAX, Math.max(ANIM_RATE_MIN, cadence));
  }
  loco.time = (loco.time + dt * rate) % loco.clip.dur;
}

// Locomotion clip for the speed: idle when still, else the walk or run whose natural speed is closer; null if missing.
function animPickLocomotion(a, mov) {
  if (!mov || a.speed < 0.3) {
    return animClipFor(a.family, a.fem, 'idle', a.classId);
  }
  const walk = animClipFor(a.family, a.fem, 'walk', a.classId);
  const run = animClipFor(a.family, a.fem, 'run', a.classId);
  if (walk && run) {
    const walkGap = Math.abs(animClipSpeed(walk.clip) - a.speed);
    const runGap = Math.abs(animClipSpeed(run.clip) - a.speed);
    return runGap < walkGap ? run : walk;
  }
  return walk || run;
}

// Detects the start of attacks, casts, dashes, hits and emotes from the flags, and advances the running action.
function animUpdateAction(a, sw, o, mov, dt) {
  const flags = o || {};
  const swingStarted = sw > a.swingBefore + 0.01;
  a.swingBefore = sw;
  const cast = flags.cast;
  const castStarted = !!cast && (cast.k !== a.castKindBefore || cast.t > a.castLeftBefore + 0.01);
  a.castKindBefore = cast ? cast.k : null;
  a.castLeftBefore = cast ? cast.t : 0;
  const dash = flags.dash || 0;
  const dashStarted = dash > 0 && !(a.dashBefore > 0);
  a.dashBefore = dash;
  const hit = flags.hit || 0;
  const hitStarted = hit > a.hitBefore + 0.01;
  a.hitBefore = hit;
  const emote = flags.emote || null;
  const emoteStarted = !!emote && emote !== a.emoteBefore;
  a.emoteBefore = emote;
  if (a.action && a.action.kind == 'death') {
    animEndAction(a);
  }

  if (swingStarted) {
    animStartAttack(a, sw);
  } else if (castStarted) {
    animStartAction(a, 'cast', 'cast_' + cast.k, { window: cast.d / TS, full: false });
  } else if (dashStarted) {
    animStartAction(a, 'dash', 'dash', { full: true });
  } else if (hitStarted && animActionIsInterruptible(a)) {
    animStartAction(a, 'hit', 'hit', { full: false });
  } else if (emoteStarted) {
    animStartAction(a, 'emote', emote, { full: true });
  }
  const action = a.action;
  if (!action) {
    return;
  }
  const dashEnded = action.kind == 'dash' && !(dash > 0) && action.elapsed > 0.1;
  const emoteCancelled = action.kind == 'emote' && (mov || !emote);
  if (dashEnded || emoteCancelled) {
    animEndAction(a);
    return;
  }
  action.elapsed += dt;
  action.time = animActionTime(action);
  if (action.time >= action.clip.dur) {
    if (action.clip.loop) {
      action.time %= action.clip.dur;
    } else if (action.kind != 'death') {
      animEndAction(a);
    }
  }
}

// True when a hit flinch may replace the running action (nothing running, or an emote or another flinch).
function animActionIsInterruptible(a) {
  return !a.action || a.action.kind == 'hit' || a.action.kind == 'emote';
}

// Starts the next attack of the combo; sw is the swing window just set by the game (game time).
function animStartAttack(a, sw) {
  const variants = animVariantsFor(a.family, a.fem, 'attack', a.classId);
  if (!variants.length) {
    return;
  }
  const comboContinues = T - a.comboT < ANIM_COMBO_RESET * TS;
  a.combo = comboContinues ? a.combo + 1 : 0;
  a.comboT = T;
  const found = variants[a.combo % variants.length];
  animSnapshot(a, 0.08);
  a.action = { kind: 'attack', clip: found.clip, femStyle: found.femStyle, time: 0, elapsed: 0, window: sw / TS };
}

// Starts a one-shot action if its clip exists. options: {window: seconds to the end of the impact, full: legs too}.
function animStartAction(a, kind, clipAction, options) {
  const found = animClipFor(a.family, a.fem, clipAction, a.classId);
  if (!found) {
    return false;
  }
  animSnapshot(a, kind == 'dash' ? 0.06 : 0.12);
  a.action = {
    kind,
    clip: found.clip,
    femStyle: found.femStyle,
    time: 0,
    elapsed: 0,
    window: options.window || 0,
    full: !!options.full,
  };
  return true;
}

// Ends the running action, crossfading back to locomotion.
function animEndAction(a) {
  animSnapshot(a, 0.2);
  a.action = null;
}

// Clip time of an action from its elapsed seconds. Attacks and casts are time-warped so their impact marker lands
// on the game's strike moment, then recover at a steady rate; the rest play at a fixed rate.
function animActionTime(action) {
  const clip = action.clip;
  if (action.kind == 'attack' || action.kind == 'cast') {
    const isAttack = action.kind == 'attack';
    const impactShare = isAttack ? ANIM_ATTACK_IMPACT : ANIM_CAST_IMPACT;
    const impactClip = isAttack ? animMarker(clip, 'hit', 0.35) : animMarker(clip, 'release', 0.5);
    const impactReal = Math.max(0.05, action.window * impactShare);
    if (action.elapsed < impactReal) {
      return (action.elapsed / impactReal) * impactClip;
    }
    return impactClip + (action.elapsed - impactReal) * ANIM_RECOVERY_RATE;
  }
  if (action.kind == 'dash') {
    return Math.min(action.elapsed * 1.25, clip.dur - 1e-3);
  }
  if (action.kind == 'hit') {
    return action.elapsed * 1.2;
  }
  return action.elapsed;
}

// True when part of the pose still has to come from anim(): crowd control, or a state with no clip yet.
function animNeedsProcedural(a, u, sw, o) {
  const flags = o || {};
  const kind = a.action ? a.action.kind : null;
  const crowdControl = flags.dz || flags.zz || flags.fear || u.kbT > T || u.slamT > T;
  const proceduralOnly = flags.rev || flags.chgOn || flags.spin > 0;
  const missingClip =
    (flags.dash > 0 && kind != 'dash') || (flags.cast && kind != 'cast') || (sw > 0 && kind != 'attack');
  return !!(crowdControl || proceduralOnly || missingClip);
}

// Samples locomotion, then lays the action and the crossfade snapshot over it. Writes into pose.
function animComposeClips(a, o, pose) {
  if (a.loco) {
    animSample(a.loco.clip, a.loco.time, pose);
    if (a.loco.femStyle) {
      animFemaleGait(pose, a.loco.time / a.loco.clip.dur);
    }
  } else {
    pose.set(a.lastPose);
  }
  const action = a.action;
  if (action) {
    animSample(action.clip, Math.min(action.time, action.clip.dur), a.actionPose);
    const legWeight = action.full ? 1 : a.legWeight;
    animBlend(pose, pose, a.actionPose, 1, legWeight);
  }
  const hit = (o && o.hit) || 0;
  const hasHitClip = action && action.kind == 'hit';
  if (hit > 0 && !hasHitClip) {
    animAddLean(pose, (-0.4 * hit) / 0.15);
  }
  if (a.snapWeight > 0) {
    animBlend(pose, pose, a.snap, a.snapWeight, null);
  }
}

// Reads one clip frame (interpolated) into out.
function animSample(clip, time, out) {
  const frame = Math.min(Math.max(0, time) * clip.fps, clip.frames - 1);
  const frameA = Math.floor(frame);
  const frameB = Math.min(frameA + 1, clip.frames - 1);
  const k = frame - frameA;
  const quatsPerFrame = ANIM_BONES.length * 4;
  for (let i = 0; i < ANIM_ROOT; i += 4) {
    animNlerp(clip.rot, frameA * quatsPerFrame + i, clip.rot, frameB * quatsPerFrame + i, k, out, i);
  }
  for (let axis = 0; axis < 3; axis++) {
    const rootA = clip.root[frameA * 3 + axis];
    const rootB = clip.root[frameB * 3 + axis];
    out[ANIM_ROOT + axis] = rootA + (rootB - rootA) * k;
  }
}

// Normalized lerp of the quaternions at a[ia] and b[ib] (shortest way round), written to out[io].
function animNlerp(a, ia, b, ib, k, out, io) {
  const sign = a[ia] * b[ib] + a[ia + 1] * b[ib + 1] + a[ia + 2] * b[ib + 2] + a[ia + 3] * b[ib + 3] < 0 ? -1 : 1;
  const x = a[ia] + (b[ib] * sign - a[ia]) * k;
  const y = a[ia + 1] + (b[ib + 1] * sign - a[ia + 1]) * k;
  const z = a[ia + 2] + (b[ib + 2] * sign - a[ia + 2]) * k;
  const w = a[ia + 3] + (b[ib + 3] * sign - a[ia + 3]) * k;
  const length = Math.hypot(x, y, z, w) || 1;
  out[io] = x / length;
  out[io + 1] = y / length;
  out[io + 2] = z / length;
  out[io + 3] = w / length;
}

// out = from blended toward to by weight. legWeight null: every bone and the hips use weight; a number: the upper
// body uses weight and the legs and hips use weight * legWeight.
function animBlend(out, from, to, weight, legWeight) {
  for (let bone = 0; bone < ANIM_BONES.length; bone++) {
    const isLeg = legWeight != null && !ANIM_UPPER[bone];
    const k = isLeg ? weight * legWeight : weight;
    animNlerp(from, bone * 4, to, bone * 4, k, out, bone * 4);
  }
  const rootK = legWeight == null ? weight : weight * legWeight;
  for (let axis = 0; axis < 3; axis++) {
    const i = ANIM_ROOT + axis;
    out[i] = from[i] + (to[i] - from[i]) * rootK;
  }
}

// Tilts the torso forward (positive) or back (negative) by the given angle, in radians.
function animAddLean(pose, angle) {
  _animQuat.setFromAxisAngle(_animAxisX, angle);
  animPremultiply(pose, 0, _animQuat);
}

// pose quaternion at index = q * pose quaternion.
function animPremultiply(pose, index, q) {
  const x = pose[index];
  const y = pose[index + 1];
  const z = pose[index + 2];
  const w = pose[index + 3];
  pose[index] = q.w * x + q.x * w + q.y * z - q.z * y;
  pose[index + 1] = q.w * y - q.x * z + q.y * w + q.z * x;
  pose[index + 2] = q.w * z + q.x * y - q.y * x + q.z * w;
  pose[index + 3] = q.w * w - q.x * x - q.y * y - q.z * z;
}

// Female gait for a male clip: shorter stride, swaying hips, arms closer to the body. phase: 0..1 of the loop.
function animFemaleGait(pose, phase) {
  const legBones = [2, 3, 4, 5];
  for (const bone of legBones) {
    animScaleRotation(pose, bone * 4, 0.85);
  }
  const hipSway = Math.sin(phase * PI * 4) * 0.05;
  _animQuat.setFromAxisAngle(_animAxisZ, hipSway);
  animPremultiply(pose, 0, _animQuat);
  _animQuat.setFromAxisAngle(_animAxisZ, 0.08);
  animPremultiply(pose, 6 * 4, _animQuat);
  _animQuat.setFromAxisAngle(_animAxisZ, -0.08);
  animPremultiply(pose, 8 * 4, _animQuat);
}

// Scales the angle of the quaternion at index (k < 1 moves it toward rest).
const ANIM_REST_QUAT = [0, 0, 0, 1];
function animScaleRotation(pose, index, k) {
  animNlerp(ANIM_REST_QUAT, 0, pose, index, k, pose, index);
}

// Clears the bones before anim(), which only writes some rotation axes and heights.
function animResetBones(u, a) {
  for (const name of ANIM_BONES) {
    u[name].rotation.set(0, 0, 0);
  }
  u.up.position.x = a.restUpX;
  u.up.position.z = a.restUpZ;
  u.lL.position.x = -a.restLegX;
  u.lR.position.x = a.restLegX;
  u.lL.position.z = u.lR.position.z = 0;
}

// Forward hunch (radians) added to clip poses: a share of the figure's hunch, so clip-driven orcs stand straighter
// than the procedural ones (Mixamo stances already lean in). Read and write use the same value, so anim()'s poses
// keep their full hunch.
function animClipHunch(u) {
  return (u.hunch || 0) * ANIM_CLIP_HUNCH_SHARE;
}

// Reads the figure's bones into a pose, taking the orc hunch back out (clips are authored without it); the exact
// inverse of the hunch handling in animWritePose().
function animReadPose(u, a, out) {
  for (let bone = 0; bone < ANIM_BONES.length; bone++) {
    const q = u[ANIM_BONES[bone]].quaternion;
    out[bone * 4] = q.x;
    out[bone * 4 + 1] = q.y;
    out[bone * 4 + 2] = q.z;
    out[bone * 4 + 3] = q.w;
  }
  const hunch = animClipHunch(u);
  if (hunch) {
    _animQuat.setFromAxisAngle(_animAxisX, -hunch);
    animPostmultiply(out, 0, _animQuat);
    _animQuat.setFromAxisAngle(_animAxisX, hunch * ANIM_HUNCH_HEAD);
    animPremultiply(out, 4, _animQuat);
    _animQuat.setFromAxisAngle(_animAxisX, hunch);
    animPremultiply(out, ANIM_BONES.indexOf('aL') * 4, _animQuat);
    animPremultiply(out, ANIM_BONES.indexOf('wp') * 4, _animQuat);
  }
  out[ANIM_ROOT] = u.up.position.x - a.restUpX;
  out[ANIM_ROOT + 1] = u.up.position.y - ANIM_TORSO_Y;
  out[ANIM_ROOT + 2] = u.up.position.z - a.restUpZ;
}

// pose quaternion at index = pose quaternion * q.
function animPostmultiply(pose, index, q) {
  const x = pose[index];
  const y = pose[index + 1];
  const z = pose[index + 2];
  const w = pose[index + 3];
  pose[index] = w * q.x + x * q.w + y * q.z - z * q.y;
  pose[index + 1] = w * q.y - x * q.z + y * q.w + z * q.x;
  pose[index + 2] = w * q.z + x * q.y - y * q.x + z * q.w;
  pose[index + 3] = w * q.w - x * q.x - y * q.y - z * q.z;
}

// Writes a pose to the figure's bones, adding the orc hunch and moving torso and hips by the hip offset.
function animWritePose(u, a, pose) {
  for (let bone = 0; bone < ANIM_BONES.length; bone++) {
    const i = bone * 4;
    u[ANIM_BONES[bone]].quaternion.set(pose[i], pose[i + 1], pose[i + 2], pose[i + 3]);
  }
  const hunch = animClipHunch(u);
  if (hunch) {
    _animQuat.setFromAxisAngle(_animAxisX, hunch);
    u.up.quaternion.multiply(_animQuat);
    _animQuat.setFromAxisAngle(_animAxisX, -hunch * ANIM_HUNCH_HEAD);
    u.hd.quaternion.premultiply(_animQuat);
    // Arms hang as the clip says instead of leaning with the hunch.
    _animQuat.setFromAxisAngle(_animAxisX, -hunch);
    u.aL.quaternion.premultiply(_animQuat);
    u.wp.quaternion.premultiply(_animQuat);
  }
  const offsetX = Math.max(-ANIM_ROOT_LIMIT, Math.min(ANIM_ROOT_LIMIT, pose[ANIM_ROOT]));
  const offsetY = pose[ANIM_ROOT + 1];
  const offsetZ = Math.max(-ANIM_ROOT_LIMIT, Math.min(ANIM_ROOT_LIMIT, pose[ANIM_ROOT + 2]));
  u.up.position.set(a.restUpX + offsetX, ANIM_TORSO_Y + offsetY, a.restUpZ + offsetZ);
  u.lL.position.set(-a.restLegX + offsetX, ANIM_LEG_Y + offsetY, offsetZ);
  u.lR.position.set(a.restLegX + offsetX, ANIM_LEG_Y + offsetY, offsetZ);
}

// Plays a full-body one-shot clip by action name (e.g. 'get_up' after a revive). False when the clip is missing.
function animPlay(g, clipAction) {
  if (!ANIM_ENABLED || animClipCount == 0) {
    return false;
  }
  return animStartAction(animState(g), clipAction, clipAction, { full: true });
}

// Death clip of a figure, or null (then the procedural fall of downAnim() is used).
function animDeathClip(g) {
  if (!ANIM_ENABLED || animClipCount == 0) {
    return null;
  }
  const a = animState(g);
  const found = animClipFor(a.family, a.fem, 'death', a.classId);
  return found ? found.clip : null;
}

// Poses a downed figure with its death clip at the given seconds since death, held on the last frame.
function animDeathPose(g, seconds) {
  const clip = animDeathClip(g);
  if (!clip) {
    return false;
  }
  const u = g.userData;
  const a = animState(g);
  const dt = animClock(a, g);
  if (!a.action || a.action.kind != 'death') {
    animSnapshot(a, 0.15);
    a.action = { kind: 'death', clip, femStyle: false, time: 0, elapsed: 0, window: 0, full: true };
  }
  a.snapWeight = Math.max(0, a.snapWeight - dt / a.snapFade);
  a.action.time = Math.min(seconds, clip.dur);
  animSample(clip, a.action.time, a.pose);
  if (a.snapWeight > 0) {
    animBlend(a.pose, a.pose, a.snap, a.snapWeight, null);
  }
  animWritePose(u, a, a.pose);
  a.lastPose.set(a.pose);
  a.procWeight = 0;
  return true;
}
