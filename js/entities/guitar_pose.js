// The Bard's guitar hangs across the torso (one arm holds the neck, the other strums), like the spear
// (weapons/spear.js): mounted on the torso, arms reach it with armTo(). Purely cosmetic.
// Positions are in torso coordinates.
const GUITAR_GRIP = {
  pos: [0.22, 0.34, 0.48], // sound hole
  strum: 0.42, // sound hole along the model
  neck: 0.7, // distance from the sound hole to the fretting hand
  pitch: 0.5, // neck angle above the horizon
  out: 0.12, // how far the neck leans away from the chest
  face: 0.19, // how far the strumming hand floats over the sound hole
  fret: [0.1, -0.07], // fretting hand relative to the neck (down, back)
  shoulder: [0.12, 0.05, 0.18], // strumming shoulder rolled forward so its elbow clears the guitar body
  elbow: { strum: [1, 0.9, 0.4], fret: [-0.6, -1, -0.1] }, // direction each elbow sticks out to
  stretch: { strum: 1.3, fret: 1 }, // extra arm length, so the strumming elbow can bend
  hand: 0.74, // shoulder-to-hand-centre length of an unscaled arm (see orcArm)
};
const _gtX = V(),
  _gtY = V(),
  _gtZ = V(),
  _gtA = V(),
  _gtM = new THREE.Matrix4();
// Neck points to the off-hand side, face looks forward; mount-local +x runs down across the strings.
function guitarAim(g, x, y, z, pitch) {
  _gtZ.set(-Math.cos(pitch), Math.sin(pitch), GUITAR_GRIP.out).normalize();
  _gtY.set(0, 0, 1).addScaledVector(_gtZ, -_gtZ.z).normalize();
  _gtX.crossVectors(_gtY, _gtZ);
  g.quaternion.setFromRotationMatrix(_gtM.makeBasis(_gtX, _gtY, _gtZ));
  g.position.set(x, y, z);
}
function guitarMount(model) {
  const g = new THREE.Group();
  g.userData.bone = 1;
  model.position.set(0, 0.65, -GUITAR_GRIP.strum);
  g.add(model);
  guitarAim(g, ...GUITAR_GRIP.pos, GUITAR_GRIP.pitch);
  return g;
}
// Leather strap: neck heel, over the off-hand shoulder, down the back and round to the body end.
function guitarStrap(up, Z) {
  const LT = 0x6a4422;
  bend(
    up,
    [
      [-0.04, 0.52, 0.5],
      [-0.3, 0.86, 0.47 * Z],
      [-0.36, 1.12, 0.14],
      [-0.24, 0.98, -0.34],
      [0.16, 0.52, -0.4],
      [0.44, 0.22, -0.2],
      [0.5, 0.15, 0.16],
      [0.62, 0.14, 0.44],
    ],
    0.032,
    0.032,
    LT,
    5
  );
}
// Arms back to their shoulders and own length (the guitar stays hanging from the strap).
function guitarRelease(u) {
  for (const [a, x] of [
    [u.aL, -u.ax],
    [u.wp, u.ax],
  ]) {
    a.position.set(x, 0.87, 0);
    a.scale.y = u.armS;
    a.rotation.y = 0;
  }
}
// A point of the guitar (mount coordinates) in torso coordinates.
const guitarPoint = (g, x, y, z) => _gtA.set(x, y, z).applyQuaternion(g.quaternion).add(g.position);
const _gaD = V(),
  _gaP = V(),
  _gaU = V(),
  _gaX = V(),
  _gaY = V(),
  _gaZ = V();
// Two-bone IK (torso coordinates): upper arm to an elbow bent towards hint, forearm to the hand.
// Orc arms are scaled along y, which also squashes a bent forearm, so the bend that gives the needed reach is searched.
function guitarArm(arm, fore, hand, hint, stretch, armS) {
  const a = -ELBOW.y,
    b = GUITAR_GRIP.hand - a;
  _gaD.copy(hand).sub(arm.position);
  const l = _gaD.length() || 1e-3;
  _gaD.divideScalar(l);
  // Never so short that the arm ends up locked straight.
  const s = Math.max(armS * stretch, (l / (a + b)) * 1.04),
    A = a * s,
    reach = (q) => Math.hypot(A + b * s * Math.cos(q), b * Math.sin(q));
  let lo = 0,
    hi = 2.6;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (reach(m) > l) {
      lo = m;
    } else {
      hi = m;
    }
  }
  // off: angle between the upper arm and the shoulder-to-hand line.
  const bend = lo,
    off = Math.atan2(b * Math.sin(bend), A + b * s * Math.cos(bend));
  _gaP.set(...hint);
  _gaP.addScaledVector(_gaD, -_gaP.dot(_gaD)).normalize();
  _gaU.copy(_gaD).multiplyScalar(Math.cos(off)).addScaledVector(_gaP, Math.sin(off));
  _gaZ.copy(_gaD).multiplyScalar(Math.sin(off)).addScaledVector(_gaP, -Math.cos(off)).normalize();
  _gaY.copy(_gaU).negate();
  _gaX.crossVectors(_gaY, _gaZ);
  arm.quaternion.setFromRotationMatrix(_gtM.makeBasis(_gaX, _gaY, _gaZ));
  arm.scale.y = s;
  fore.rotation.x = -bend;
}
// Runs after anim()'s regular pose and replaces torso, arms and guitar.
// Strumming hand offset over a basic attack, t in [0, 1]: rises, slashes down, then returns.
function guitarStrumAcross(t) {
  if (t < 0.25) {
    return (-0.24 * t) / 0.25;
  }
  if (t < 0.55) {
    return -0.24 + (0.4 * (t - 0.25)) / 0.3;
  }
  return 0.16 * (1 - (t - 0.55) / 0.45);
}
function guitarPose(u, mov, sw, o) {
  const G = GUITAR_GRIP,
    g = u.guitar,
    [x, py, z] = G.pos;
  // Hands busy elsewhere: anim()'s pose stays.
  if (u.kbT > T || u.slamT > T || (o && (o.fear || o.zz || o.dz || o.rev))) {
    guitarAim(g, x, py - 0.06, z, G.pitch - 0.15);
    guitarRelease(u);
    // Loose arms open up a little so they hang beside the guitar.
    u.aL.rotation.z -= 0.35;
    u.wp.rotation.z += 0.35;
    return;
  }
  const hn = u.hunch || 0;
  // across: strumming hand over the strings (+ is down); lift: how far it leaves the face of the guitar.
  let y = py + (mov ? Math.abs(Math.sin(T * 12)) * 0.035 : Math.sin(T * 3) * 0.012),
    pitch = G.pitch + (mov ? Math.sin(T * 12) * 0.04 : 0),
    across = mov ? Math.sin(T * 12) * 0.09 : Math.sin(T * 3) * 0.05,
    lift = 0,
    tw = 0.12 + (mov ? Math.sin(T * 12) * 0.07 : 0),
    lean = mov ? 0.14 : 0;
  if (o && o.dash > 0) {
    pitch = 0.35;
    across = 0;
    tw = 0.1;
    lean = 0.55;
  }
  // Basic attack: the hand rises, slashes down through the strings and comes back.
  else if (sw > 0) {
    const t = Math.max(0, Math.min(1, 1 - sw / 0.3)),
      q = Math.sin(PI * t);
    across = guitarStrumAcross(t);
    lift = 0.07 * q;
    pitch += 0.2 * q;
    tw -= 0.25 * q;
    lean += 0.16 * q;
  }
  // Songs and drums: neck raised, fast wide strumming; a held channel keeps a steady cast value.
  else if (o && o.cast) {
    const c = o.cast,
      q = Math.sin(PI * Math.max(0.05, Math.min(0.95, 1 - c.t / c.d)));
    across = (Math.sin(T * 22) * 0.22 - 0.06) * q;
    lift = (0.5 + 0.5 * Math.cos(T * 22)) * 0.12 * q;
    pitch += 0.34 * q;
    y += 0.08 * q;
    tw -= 0.1 * q;
    lean -= 0.22 * q;
  }
  if (o && o.hit > 0) {
    lean -= (0.4 * o.hit) / 0.15;
  }
  u.up.rotation.set(lean + hn, tw, u.up.rotation.z * 0.5);
  u.hd.rotation.set(-lean * 0.35 - hn * 0.9, -tw * 0.7, Math.sin(T * (mov ? 12 : 3)) * 0.05);
  guitarAim(g, x, y, z, pitch);
  const [hx, hy, hz] = G.shoulder;
  u.wp.position.set(u.ax + hx, 0.87 + hy, hz);
  u.aL.position.set(-u.ax, 0.87, 0);
  guitarArm(u.wp, u.fR, guitarPoint(g, across, G.face + lift, 0), G.elbow.strum, G.stretch.strum, u.armS);
  guitarArm(u.aL, u.fL, guitarPoint(g, ...G.fret, G.neck), G.elbow.fret, G.stretch.fret, u.armS);
}
// A downed bard hugs the guitar: both hands back on it at its rest spot. The torso is left to the death clip, so the
// guitar falls with the chest. Takes the figure's userData.
function guitarHoldWhileDown(u) {
  const grip = GUITAR_GRIP;
  const guitar = u.guitar;
  guitarAim(guitar, ...grip.pos, grip.pitch);
  const [shoulderX, shoulderY, shoulderZ] = grip.shoulder;
  u.wp.position.set(u.ax + shoulderX, 0.87 + shoulderY, shoulderZ);
  u.aL.position.set(-u.ax, 0.87, 0);
  const strumPoint = guitarPoint(guitar, 0, grip.face, 0);
  guitarArm(u.wp, u.fR, strumPoint, grip.elbow.strum, grip.stretch.strum, u.armS);
  const fretPoint = guitarPoint(guitar, ...grip.fret, grip.neck);
  guitarArm(u.aL, u.fL, fretPoint, grip.elbow.fret, grip.stretch.fret, u.armS);
}
