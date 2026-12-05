// Character animation. Arm poses give the forearm/hand direction (aLx, wpx), which keeps weapons aimed;
// the elbow bend (eL, eR; <0 = forward) is taken out of the shoulder; knees (kL, kR; >0 = back) bend the shins.
const POUNCE_HEIGHT = 1.15; // peak height of the leap pose
// Key poses of the leap.
const POUNCE_TAKEOFF = {
  lean: 0.45, // torso pitch toward the heading
  armX: 0.95, // arm swing (<0 = ahead)
  armZ: 0.5, // arm spread
  elbow: -0.65, // elbow bend
  legL: -0.55, // left leg (>0 = trailing)
  legR: 0.25, // right leg
  kneeL: 1.15, // left knee
  kneeR: 1.05, // right knee
  twist: 0, // torso turn
  bob: -0.18, // hip offset
};
const POUNCE_FLIGHT = {
  lean: 1.05, // torso pitch toward the heading
  armX: -2.6, // arm swing (<0 = ahead)
  armZ: 0.32, // arm spread
  elbow: -0.12, // elbow bend
  legL: 1.2, // left leg (>0 = trailing)
  legR: 0.7, // right leg
  kneeL: 0.25, // left knee
  kneeR: 0.85, // right knee
  twist: 0.18, // torso turn
  bob: 0, // hip offset
};
const POUNCE_LANDING = {
  lean: 0.3, // torso pitch toward the heading
  armX: 0.6, // arm swing (<0 = ahead)
  armZ: 0.95, // arm spread
  elbow: -0.2, // elbow bend
  legL: -0.5, // left leg (>0 = trailing)
  legR: 0.3, // right leg
  kneeL: 1.1, // left knee
  kneeR: 1.05, // right knee
  twist: -0.22, // torso turn
  bob: -0.06, // hip offset
};
// Returns the pose between two key poses; amount 0..1 is clamped and eased.
function mixPose(from, to, amount) {
  const clamped = Math.max(0, Math.min(1, amount));
  const eased = clamped * clamped * (3 - 2 * clamped);
  const pose = {};
  for (const key in from) {
    pose[key] = from[key] + (to[key] - from[key]) * eased;
  }
  return pose;
}
// Pose of the leap at progress (0..1), touching the ground at fraction touch; standing is the pose it recovers into.
function leapPose(progress, touch, standing) {
  const takeoffEnd = touch * 0.22;
  const slashStart = touch * 0.72;
  const slashEnd = touch + (1 - touch) * 0.25;
  const recoveryStart = touch + (1 - touch) * 0.55;
  if (progress < takeoffEnd) {
    return mixPose(POUNCE_TAKEOFF, POUNCE_FLIGHT, progress / takeoffEnd);
  }
  if (progress < slashStart) {
    return POUNCE_FLIGHT;
  }
  if (progress < slashEnd) {
    return mixPose(POUNCE_FLIGHT, POUNCE_LANDING, (progress - slashStart) / (slashEnd - slashStart));
  }
  return mixPose(POUNCE_LANDING, standing, (progress - recoveryStart) / (1 - recoveryStart));
}
const BOW_DRAW_HELD_LEFT = 0.01; // cast time left that a fully drawn bow stays at while held
// Bow draw pose at progress (0..1): wide braced stance, torso leaning back and the string hand pulled to the cheek.
// isHeld (fully drawn) adds the tremor of the tension.
function bowDrawPose(progress, isHeld) {
  const clamped = Math.max(0, Math.min(1, progress));
  const draw = clamped * clamped * (3 - 2 * clamped);
  const mix = (from, to) => from + (to - from) * draw;
  let tremor = 0;
  if (isHeld) {
    tremor = Math.sin(T * 55) * 0.04;
  }
  return {
    stringArmX: mix(-1.9, -2.65) + tremor, // string arm swing
    bowArmX: mix(-0.55, -1.45) + tremor * 0.5, // bow arm swing
    stringElbow: mix(-0.35, -1.8), // string arm elbow bend
    twist: mix(-0.2, -0.45), // torso turn
    lean: mix(0.12, -0.22), // torso pitch (<0 = back)
    sway: tremor * 0.6, // torso roll
    bob: mix(0, -0.06), // hip offset
    legL: mix(0, -0.55), // left leg (<0 = ahead)
    legR: mix(0, 0.45), // right leg (>0 = trailing)
    kneeL: mix(0.1, 0.6), // left knee
    kneeR: mix(0.1, 0.3), // right knee
  };
}
function anim(g, mov, sw, o) {
  const u = g.userData,
    ph = T * 12,
    k = mov ? Math.sin(ph) * 0.75 : 0,
    L = (a, b, t) => a + (b - a) * t;
  u.lL.rotation.x = k;
  u.lR.rotation.x = -k;
  // Walk cycle: a knee folds while its leg swings forward (peak mid-swing) and stays soft when planted.
  let kL = mov ? 0.12 + Math.max(0, -Math.cos(ph)) * 1.05 : 0.05,
    kR = mov ? 0.12 + Math.max(0, Math.cos(ph)) * 1.05 : 0.05;
  if (!u.up) {
    if (sw > 0) {
      u.wp.rotation.x = 2.4 - (1 - sw / 0.3) * 3.6;
    } else if (o && o.dz) {
      u.wp.rotation.x = 0.5 + Math.sin(T * 5 + o.ph) * 0.2;
    } else {
      u.wp.rotation.x = -0.3;
    }
    if (u.sL) {
      u.sL.rotation.x = kL;
      u.sR.rotation.x = kR;
    }
    return;
  }
  let bob = mov ? Math.abs(Math.sin(ph)) * 0.1 : Math.sin(T * 3) * 0.025;
  let lean = mov ? 0.16 : 0,
    twist = mov ? Math.sin(ph) * 0.12 : 0,
    sway = mov ? Math.sin(ph) * 0.05 : Math.sin(T * 2) * 0.02,
    aLx = mov ? -k * 0.8 : 0.1 + Math.sin(T * 3) * 0.04,
    aLz = -0.12,
    wpx = mov ? k * 0.5 - 0.3 : -0.3,
    wpz = 0.12;
  // Relaxed elbows: a little bent at rest (breathing), more when the arm swings forward while running.
  let eL = mov ? -0.3 - Math.max(0, -aLx) * 0.7 : -0.22 - Math.sin(T * 3) * 0.04,
    eR = mov ? -0.4 - Math.max(0, -(wpx + 0.3)) * 0.6 : -0.42;
  if (sw > 0 && o && o.shield) {
    const q = Math.sin(PI * Math.max(0, Math.min(1, 1 - sw / 0.16)));
    wpx = -0.3 - q;
    wpz = 0.12 + 0.3 * q;
    twist = -0.45 * q;
    lean = 0.1 + 0.25 * q;
    eR = L(-1.1, -0.1, q);
    kL = L(kL, 0.35, q);
    kR = L(kR, 0.15, q);
  } else if (sw > 0) {
    const s = 1 - sw / 0.3;
    if (o && o.bow) {
      const rel = s < 0.35 ? 0 : (s - 0.35) / 0.65;
      aLx = -1.55;
      aLz = -0.05;
      wpx = -1.45 + rel * 0.9;
      wpz = -0.4 + rel * 0.5;
      twist = -0.35 + rel * 0.15;
      lean = 0.05 - rel * 0.08;
      // Bow arm locked straight; the string hand draws back to the cheek, then springs open on release.
      eR = -0.06;
      eL = L(-1.5, -0.35, rel);
      aLx = L(-2.6, -1.9, rel);
      kL = 0.18;
      kR = 0.1;
    } else {
      const wind = s < 0.3 ? s / 0.3 : 1,
        str = s < 0.3 ? 0 : Math.min(1, (s - 0.3) / 0.45);
      wpx = L(-0.3, 2.6, wind) - 3.9 * str;
      wpz = 0.25;
      twist = L(0, 0.55, wind) - 1.15 * str;
      lean = L(lean, -0.12, wind) + 0.5 * str;
      aLx = L(aLx, -0.7, wind) + 1 * str;
      aLz = -0.45;
      // Wind-up: elbow folded behind the head; strike: whipped straight, body sinks into the front knee.
      eR = L(L(eR, -1.25, wind), -0.08, str);
      eL = L(-0.5, -1.1, str);
      kL = L(kL, 0.1, wind) + 0.45 * str;
      kR = L(kR, 0.3, wind) - 0.15 * str;
      // Dual daggers: the off hand slashes across with the main one.
      if (o && o.dual) {
        aLx = wpx * 0.85;
        aLz = -0.5 + 0.8 * str;
        wpz = 0.5 - 0.8 * str;
        eL = eR;
        twist *= 0.25;
      }
    }
  }
  if (o && o.cast) {
    const c = o.cast,
      p = Math.min(1, 1 - c.t / c.d);
    if (c.k == 'raise') {
      const upk = p < 0.5 ? p / 0.5 : 1,
        dn = p < 0.5 ? 0 : (p - 0.5) / 0.5;
      wpx = aLx = L(-0.3, -3, upk) + 2.4 * dn;
      wpz = 0.25;
      aLz = -0.25;
      lean = L(0, -0.3, upk) + 0.65 * dn;
      eL = eR = L(-0.7, -0.1, upk) - 0.6 * dn;
      kL = kR = 0.08 + 0.55 * dn;
    } else if (c.k == 'draw') {
      const pose = bowDrawPose(p, c.t <= BOW_DRAW_HELD_LEFT);
      aLx = pose.stringArmX;
      aLz = -0.05;
      wpx = pose.bowArmX;
      wpz = -0.4;
      twist = pose.twist;
      lean = pose.lean;
      sway = pose.sway;
      bob = pose.bob;
      eR = -0.06;
      eL = pose.stringElbow;
      kL = pose.kneeL;
      kR = pose.kneeR;
      u.lL.rotation.x = pose.legL;
      u.lR.rotation.x = pose.legR;
    } else if (c.k == 'drink') {
      const q = Math.sin(p * PI);
      wpz = L(0.12, -0.7, q);
      lean = -0.25 * q;
      aLx = 0.2;
      eR = L(-0.45, -1.9, q);
      wpx = L(-0.3, -2.9, q);
    } else if (c.k == 'shout') {
      const q = Math.sin(Math.min(1, p * 1.8) * PI * 0.5) * (p > 0.75 ? 1 - (p - 0.75) * 2 : 1);
      aLz = -1.5 * q;
      wpz = 1.5 * q;
      aLx = wpx = -0.5 * q;
      lean = -0.4 * q;
      eL = eR = L(-0.3, -1.2, q);
      kL = kR = 0.05 + 0.35 * q;
    }
  }
  let hdR = null; // head rotation override
  // Leap (o.pounce = progress 0..1, o.pounceTouch = fraction spent airborne): dive toward the heading, then land.
  let leapHeight = 0;
  const isLeaping = !!o && o.pounce > 0;
  const isRecoverySwing = isLeaping && o.pounce >= o.pounceTouch && sw > 0;
  if (isLeaping && !isRecoverySwing) {
    const standing = {
      lean, // torso pitch
      armX: aLx, // arm swing
      armZ: -aLz, // arm spread
      elbow: eL, // elbow bend
      legL: u.lL.rotation.x, // left leg
      legR: u.lR.rotation.x, // right leg
      kneeL: kL, // left knee
      kneeR: kR, // right knee
      twist, // torso turn
      bob, // hip offset
    };
    const pose = leapPose(Math.min(1, o.pounce), o.pounceTouch, standing);
    lean = pose.lean;
    aLx = wpx = pose.armX;
    aLz = -pose.armZ;
    wpz = pose.armZ;
    eL = eR = pose.elbow;
    u.lL.rotation.x = pose.legL;
    u.lR.rotation.x = pose.legR;
    kL = pose.kneeL;
    kR = pose.kneeR;
    twist = pose.twist;
    bob = pose.bob;
    sway = 0;
    // The head stays up, looking where the leap goes.
    hdR = [-lean * 0.72 - (u.hunch || 0) * 0.9, -twist * 0.5, 0];
    if (o.pounce < o.pounceTouch) {
      leapHeight = Math.sin((o.pounce / o.pounceTouch) * PI) * POUNCE_HEIGHT;
    }
  }
  // Reviving an ally: crouch over them, arms reaching down with a slow pulse.
  if (o && o.rev && !(sw > 0) && !o.cast) {
    const q = Math.sin(T * 6) * 0.08;
    bob = -0.16;
    lean = 0.55;
    twist = 0;
    sway = 0;
    aLx = wpx = -1.25 + q;
    aLz = -0.35;
    wpz = 0.35;
    u.lL.rotation.x = -0.75;
    u.lR.rotation.x = 0.35;
    kL = 1.05;
    kR = 1.1;
    eL = eR = -0.35 + q;
  }
  if (o && o.chgOn) {
    const q = o.chg;
    wpx = 1.6 + 0.6 * q;
    aLx = 1.2 + 0.4 * q;
    aLz = -0.3;
    wpz = 0.3;
    lean = -0.1 - 0.15 * q;
    twist = 0.45 * q;
    eR = -0.7 - 0.4 * q;
    eL = -0.5;
    kL = kR = 0.25 + 0.2 * q;
  }
  if (o && o.spin > 0) {
    aLz = -1.35;
    wpz = 1.35;
    aLx = wpx = -0.15;
    lean = 0.12;
    eL = eR = -0.12;
    kL = kR = 0.35;
  }
  if (o && o.dash > 0) {
    lean = 0.7;
    aLx = 1.3;
    wpx = 1.3;
    aLz = -0.35;
    wpz = 0.35;
    twist = 0;
    eL = eR = -0.45;
    kL = 0.75;
    kR = 0.35;
  }
  if (o && o.hit > 0) {
    lean -= (0.4 * o.hit) / 0.15;
    kL += (0.2 * o.hit) / 0.15;
    kR += (0.2 * o.hit) / 0.15;
  }
  // Dazed (axe stun): torso circles drunkenly, arms and weapon droop, head lolls, legs stagger.
  let dz = null;
  if (o && o.dz) {
    const a = T * 5 + (o.ph || 0);
    dz = a;
    lean = 0.2 + Math.sin(a) * 0.12;
    sway = Math.cos(a) * 0.2;
    twist = 0;
    bob = -0.05 + Math.abs(Math.sin(a)) * 0.03;
    aLx = 0.35 + Math.sin(a + 1) * 0.15;
    aLz = -0.4 + Math.cos(a) * 0.12;
    wpx = 0.45 + Math.sin(a + 2) * 0.15;
    wpz = 0.4 - Math.cos(a) * 0.12;
    u.lL.rotation.x = Math.sin(a) * 0.18;
    u.lR.rotation.x = -Math.sin(a) * 0.18;
    eL = -0.15 - Math.max(0, Math.sin(a + 1)) * 0.3;
    eR = -0.15 - Math.max(0, Math.sin(a + 2)) * 0.3;
    kL = 0.2 + Math.max(0, Math.sin(a)) * 0.35;
    kR = 0.2 + Math.max(0, -Math.sin(a)) * 0.35;
  }
  // Stunned orc: dozes off standing (slumped torso, head to one side, limp arms, soft knees, slow breathing).
  if (o && o.zz) {
    const br = Math.sin(T * 2.2),
      hn = u.hunch || 0;
    lean = 0.45 + br * 0.05;
    twist = 0;
    sway = 0.07 + Math.sin(T * 1.1) * 0.04;
    bob = -0.07 + br * 0.025;
    aLx = wpx = -lean - hn + 0.05;
    aLz = -0.16;
    wpz = 0.16;
    eL = eR = -0.1;
    u.lL.rotation.x = u.lR.rotation.x = -0.3;
    kL = 0.6;
    kR = 0.55;
    hdR = [0.62 + br * 0.07, 0, 0.38];
  }
  // Feared orc: runs in panic with both arms up, flailing, and the head shaking.
  else if (o && o.fear) {
    const f = T * 19,
      q = Math.sin(f);
    lean = -0.1;
    twist = Math.sin(T * 12) * 0.18;
    sway = Math.sin(T * 9) * 0.1;
    aLx = -2.75 + q * 0.35;
    wpx = -2.75 - q * 0.35;
    aLz = -0.42 - Math.sin(f * 0.5) * 0.2;
    wpz = 0.42 - Math.sin(f * 0.5) * 0.2;
    eL = -0.35 - Math.max(0, q) * 0.5;
    eR = -0.35 - Math.max(0, -q) * 0.5;
    if (mov) {
      u.lL.rotation.x = k * 1.2;
      u.lR.rotation.x = -k * 1.2;
    }
    hdR = [-0.28, Math.sin(T * 15) * 0.4, Math.sin(T * 11) * 0.15];
  }
  // Knocked back: torso thrown back, limbs trailing. Wall crash: pinned spread-eagle, then slides down.
  u.lL.rotation.z = u.lR.rotation.z = 0;
  if (u.kbT > T) {
    g.rotation.y = u.kbA;
    dz = hdR = null;
    lean = -0.75;
    twist = 0;
    sway = Math.sin(T * 18) * 0.08;
    bob = 0.12;
    aLx = wpx = -1.5;
    aLz = -0.7;
    wpz = 0.7;
    eL = eR = -0.35;
    u.lL.rotation.x = -0.95;
    u.lR.rotation.x = -0.55;
    kL = 0.5;
    kR = 0.9;
  } else if (u.slamT > T) {
    const q = Math.min(1, Math.max(0, 1 - (u.slamT - T) / (0.45 * TS))),
      d = Math.max(0, (q - 0.45) / 0.55);
    g.rotation.y = u.kbA;
    dz = hdR = null;
    lean = -0.3 + 0.8 * d;
    twist = 0;
    sway = Math.sin(q * 40) * 0.1 * (1 - q);
    bob = 0.25 * (1 - d) - 0.3 * d;
    aLx = wpx = -0.2;
    aLz = -1.5 + 1.1 * d;
    wpz = 1.5 - 1.1 * d;
    eL = eR = -0.1;
    u.lL.rotation.x = u.lR.rotation.x = -0.2 - 0.5 * d;
    u.lL.rotation.z = -0.4 * (1 - d);
    u.lR.rotation.z = 0.4 * (1 - d);
    kL = kR = 0.15 + d;
  }
  u.aL.rotation.x = aLx - eL;
  u.aL.rotation.z = aLz;
  u.wp.rotation.x = wpx - eR;
  u.wp.rotation.z = wpz;
  if (u.fL) {
    u.fL.rotation.x = eL;
    u.fR.rotation.x = eR;
    u.sL.rotation.x = kL;
    u.sR.rotation.x = kR;
  }
  // Bent knees shorten the legs: lower hips and torso together so the planted foot stays on the ground.
  const sink = u.sL ? Math.min(0.36 * (1 - Math.cos(Math.min(kL, kR))), 0.2) : 0;
  if (u.sL) {
    u.lL.position.y = u.lR.position.y = 0.72 - sink + leapHeight;
  }
  u.up.position.y = 0.75 + bob - sink + leapHeight;
  const hn = u.hunch || 0;
  u.up.rotation.set(lean + hn, twist, sway);
  if (hdR) {
    u.hd.rotation.set(...hdR);
  } else if (dz != null) {
    u.hd.rotation.set(0.3 + Math.sin(dz + 0.6) * 0.18, 0, Math.cos(dz + 0.6) * 0.4);
  } else {
    u.hd.rotation.set(-lean * 0.35 - hn * 0.9, twist * 0.4, 0);
  }
  if (u.lance) {
    spearPose(u, mov, sw, o);
  }
  if (u.guitar) {
    guitarPose(u, mov, sw, o);
  }
}
