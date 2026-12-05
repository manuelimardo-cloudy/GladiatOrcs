// Touch HUD controls (html.touch only, see css/touch.css), Wild Rift style:
// - floating move joystick in the left half of the screen;
// - basic attack: any touch on the free right half. A tap attacks toward the touched point, a swipe in the swipe's
//   direction from the player, holding keeps attacking. Nothing fires until the gesture is known.
//   Point-landing basic attacks (basicAimSpec in aim.js) aim like a skill: a tap throws at the touched point, a swipe
//   previews range/landing (swipe length = distance) and releasing throws;
// - skills: tap = auto-aimed cast, drag from the button = aim with the preview (aim.js), release casts,
//   release over the cancel zone (the old basic attack button spot, only while aiming) cancels;
//   skills that keep firing after the cast (aimSpec().follow) keep the aimed direction and the button re-aims them;
// - dash button (follows the joystick): tap = dash where you walk; hold or drag = line preview, release dashes;
//   double tap anywhere on the free screen (any finger but the joystick's) = dash toward that point;
//   level-up arrows over the skills, top-right buttons (stats, scoreboard, chat, menu).
// ptype is 'stick' and CUR is always set here (never by raycasting the finger), so helpers reading CUR
// (cursorAim() in cursor.js) get a real target. Guests send that same CUR to the host.
const TOUCH_IN = { mv: V(), atk: false, ak: null, joy: null, sk: null };
// 1% of the logical height, capped: same unit as --u in css/touch.css.
const tcU = () => Math.min(innerHeight / 100, 5);
const tcLive = () =>
  TOUCH() &&
  LP &&
  !SPEC &&
  !REPLAY.on &&
  !LP.down &&
  !paused &&
  (state == 'play' || state == 'rest' || state == 'shop');
function tcCur(x, z) {
  CUR.set(x, 0, z);
  if (LP) {
    LP.cur.copy(CUR);
  }
}
// Screen vector (logical px, y down) to a ground direction, using the camera's own axes (isometric view).
function tcWorld(dx, dy) {
  cam.updateMatrixWorld();
  const e = cam.matrixWorld.elements,
    rl = Math.hypot(e[0], e[2]) || 1,
    ul = Math.hypot(e[4], e[6]) || 1;
  const x = (dx * e[0]) / rl - (dy * e[4]) / ul,
    z = (dx * e[2]) / rl - (dy * e[6]) / ul,
    l = Math.hypot(x, z) || 1;
  return V(x / l, 0, z / l);
}
// Nearest hostile position within range of the local player (monsters, or enemy players in the arena).
function tcFoe(range) {
  if (!LP) {
    return null;
  }
  const p = LP.p;
  let best = null,
    bd = range;
  for (const e of E) {
    const q = posE(e);
    if (!q || (e.pvp && (e.pl === LP || ally(e.pl, LP)))) {
      continue;
    }
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
}
const tcFacing = () => V(Math.sin(LP.g.rotation.y), 0, Math.cos(LP.g.rotation.y));
// Points CUR at the nearest enemy within range, else straight ahead at `ahead` units. Used by items and quick casts.
function tcAutoAim(range, ahead = 4) {
  if (!LP) {
    return;
  }
  const p = LP.p,
    f = tcFoe(range);
  if (f) {
    tcCur(f.x, f.z);
    return true;
  }
  const d = tcFacing();
  tcCur(p.x + d.x * ahead, p.z + d.z * ahead);
  return false;
}
const tcAtkRange = () => {
  const r = WPN[LP.w].rng;
  return r < 5 ? r + 2.5 : r;
};
// Every frame (localInput / sendInput): keeps CUR meaningful while no skill is being aimed.
function tcTick() {
  if (!TOUCH() || !LP || ptype != 'stick' || SPEC || REPLAY.on) {
    return;
  }
  tcDashTick();
  tcJoyWake();
  tcAtkTick();
  tcFuTick();
  if ((AIM && AIM.src == 't') || TOUCH_IN.sk) {
    return;
  }
  const p = LP.p;
  if (tcFu) {
    tcCur(p.x + tcFu.dx, p.z + tcFu.dz);
    return;
  }
  if (TOUCH_IN.atk) {
    const k = TOUCH_IN.ak;
    if (k && k.s) {
      const t = tcAtkPt(k);
      tcCur(t.x, t.z);
      return;
    }
    const d = (k && (k.dir || k.tap)) || tcFacing(),
      r = tcAtkRange();
    tcCur(p.x + d.x * r, p.z + d.z * r);
    return;
  }
  const d = tcFacing();
  tcCur(p.x + d.x * 3, p.z + d.z * 3);
}

// --- Move joystick ---
const tcJoy = $('tc-joy'),
  tcKnob = tcJoy.querySelector('i');
function tcJoyAt(x, y, kx, ky) {
  tcJoy.classList.add('on');
  css(tcJoy, 'left', x + 'px');
  css(tcJoy, 'top', y + 'px');
  tcKnob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
}
function tcJoyOff() {
  TOUCH_IN.joy = null;
  TOUCH_IN.mv.set(0, 0, 0);
  tcJoy.classList.remove('on');
  tcJoy.style.left = tcJoy.style.top = '';
  tcKnob.style.transform = '';
}
// --- Double tap = dash toward the tapped point ---
// A tap is a touch released quickly without moving; a second touch close to it soon after its release dashes.
// Multi-touch: the joystick's finger never takes part, so another finger can double tap while moving.
// Returns true when the touch dashed (it then starts nothing else, not even the joystick).
const tcTap = { id: null, t: -1e9, x: 0, y: 0, ok: false },
  tcNdc = new THREE.Vector2(),
  tcHit = V();
const TC_TAP_HOLD = 250, // ms: longest press still counted as a tap
  TC_TAP_GAP = 300, // ms: max time between taps of a double tap
  TC_TAP_MOVE = 3, // tcU: finger travel that ends a tap
  TC_TAP_NEAR = 10; // tcU: max distance between the two taps
// Logical screen point to the ground plane (same raycast as the mouse cursor).
function tcGround(q) {
  tcNdc.set((q.x / innerWidth) * 2 - 1, (-q.y / innerHeight) * 2 + 1);
  rc.setFromCamera(tcNdc, cam);
  return rc.ray.intersectPlane(pl, tcHit);
}
function tcTapDown(e, q) {
  const k = tcTap,
    now = performance.now();
  if (k.ok && now - k.t < TC_TAP_GAP && Math.hypot(q.x - k.x, q.y - k.y) < TC_TAP_NEAR * tcU()) {
    k.ok = false;
    k.id = null;
    const h = tcGround(q);
    if (h) {
      const d = V(h.x - LP.p.x, 0, h.z - LP.p.z);
      if (d.lengthSq() > 0.01) {
        command(LP, 'dash', { dir: d.normalize() });
      }
    }
    return true;
  }
  k.id = e.pointerId;
  k.t = now;
  k.x = q.x;
  k.y = q.y;
  k.ok = false;
  return false;
}
function tcTapMove(e) {
  const k = tcTap,
    q = lpt(e);
  if (Math.hypot(q.x - k.x, q.y - k.y) > TC_TAP_MOVE * tcU()) {
    k.id = null;
  }
}
function tcTapUp(e, c) {
  const k = tcTap,
    now = performance.now();
  k.ok = !c && now - k.t < TC_TAP_HOLD;
  k.t = now;
  k.id = null;
}

// --- Basic attack: touches on the free right half ---
// Down only records the gesture: attacking right away would fire toward the touched point before a swipe is known.
// - the finger moves past the slop: attacks in the swipe's direction (it keeps following the swipe while held);
// - held still longer than a tap: attacks toward the touched point;
// - released before either, or a quick flick released right after it started attacking: the attack is kept on for a
//   short pulse so it still fires (and reaches the host), toward the swipe or the touched point.
// Point-landing attacks (k.s): a swipe only aims (preview + cancel zone); releasing throws once at its direction/distance,
// over the cancel zone cancels. A still hold keeps throwing at the touched point.
const TC_ATK_PULSE = 120; // ms an attack stays on after a quick tap/flick, so it still fires and reaches the host
function tcAtkDown(e, q) {
  const h = tcGround(q),
    p = LP.p,
    d = h ? V(h.x - p.x, 0, h.z - p.z) : null,
    tap = d && d.lengthSq() > 0.01 ? d.normalize() : tcFacing();
  TOUCH_IN.ak = {
    id: e.pointerId,
    x: q.x,
    y: q.y,
    t: performance.now(),
    tap,
    pt: h && d.lengthSq() > 0.01 ? { x: h.x, z: h.z } : { x: p.x + tap.x * 4, z: p.z + tap.z * 4 },
    s: basicAimSpec(LP),
    dir: null,
    f: 0,
    g: null,
    on: 0,
    until: 0,
  };
}
function tcAtkMove(e) {
  const k = TOUCH_IN.ak,
    q = lpt(e),
    dx = q.x - k.x,
    dy = q.y - k.y,
    l = Math.hypot(dx, dy);
  if (l < 2.5 * tcU()) {
    return;
  }
  k.dir = tcWorld(dx, dy);
  // Same feel as dragging a skill: the full reach takes 18u of swipe.
  if (k.s) {
    k.f = Math.min(1, l / (18 * tcU()));
    if (!k.g) {
      k.g = [marker(0, 0, 1, 0.03, 0xffffff, 0.4, 0.03), marker(0, 0, 1, 0.1, k.s.c, 0.9, 0.25)];
      tcCancelOn();
    }
    tcCancel.classList.toggle('hot', tcOverCancel(e));
    tcAtkTick();
    return;
  }
  if (!TOUCH_IN.atk) {
    TOUCH_IN.atk = true;
    k.on = performance.now();
  }
  tcTick();
}
// Where a point-landing attack goes: the swipe's direction and distance, else the touched point (clamped to its range).
function tcAtkPt(k) {
  const p = LP.p,
    s = k.s;
  let dx, dz, l;
  if (k.dir) {
    dx = k.dir.x;
    dz = k.dir.z;
    l = s.min + (s.max - s.min) * k.f;
  } else {
    dx = k.pt.x - p.x;
    dz = k.pt.z - p.z;
    l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
  }
  l = Math.max(s.min, Math.min(s.max, l));
  return { x: p.x + dx * l, z: p.z + dz * l };
}
function tcAtkUp(e) {
  const k = TOUCH_IN.ak,
    now = performance.now();
  if (!tcLive()) {
    tcAtkOff();
    return;
  }
  if (k.g) {
    const no = tcOverCancel(e);
    tcAtkPreviewOff();
    if (no) {
      tcAtkOff();
      return;
    }
  }
  if (TOUCH_IN.atk && now - k.on >= TC_ATK_PULSE) {
    tcAtkOff();
    return;
  }
  k.id = null;
  k.until = (TOUCH_IN.atk ? k.on : now) + TC_ATK_PULSE;
  TOUCH_IN.atk = true;
  tcTick();
}
// Every frame: starts the hold attack, ends the release pulse.
function tcAtkTick() {
  const k = TOUCH_IN.ak;
  if (!k) {
    return;
  }
  if (!tcLive()) {
    tcAtkOff();
    return;
  }
  const now = performance.now();
  if (k.g) {
    const p = LP.p,
      t = tcAtkPt(k);
    k.g[0].position.set(p.x, 0.09, p.z);
    k.g[0].scale.setScalar(k.s.max);
    k.g[1].position.set(t.x, 0.1, t.z);
    k.g[1].scale.setScalar(k.s.r);
  }
  if (k.until) {
    if (now > k.until) {
      tcAtkOff();
    }
  } else if (!TOUCH_IN.atk && !k.g && now - k.t >= TC_TAP_HOLD) {
    TOUCH_IN.atk = true;
    k.on = now;
  }
}
function tcAtkPreviewOff() {
  const k = TOUCH_IN.ak;
  if (!k || !k.g) {
    return;
  }
  k.g.forEach(kill);
  k.g = null;
  tcCancelFree();
}
function tcAtkOff() {
  tcAtkPreviewOff();
  TOUCH_IN.atk = false;
  TOUCH_IN.ak = null;
}

// Canvas touches (input.js): double tap dashes; else left half = joystick, right half = attack.
// The first tap of a double tap on the right still attacks (can't wait for a second tap).
// The joystick sleeps (hidden, no movement) while the touch may still be a tap, so a left-half double tap never jolts it.
function tcCanvas(e) {
  if (!TOUCH() || e.pointerType == 'mouse') {
    return false;
  }
  if (!tcLive()) {
    return true;
  }
  const q = lpt(e);
  if (tcTapDown(e, q)) {
    return true;
  }
  if (q.x >= innerWidth * 0.5) {
    if (!TOUCH_IN.ak || TOUCH_IN.ak.until) {
      tcAtkDown(e, q);
    }
    return true;
  }
  if (!TOUCH_IN.joy) {
    TOUCH_IN.joy = { id: e.pointerId, x: q.x, y: q.y, t: performance.now(), z: true };
  }
  return true;
}
function tcJoyWake() {
  const j = TOUCH_IN.joy;
  if (j && j.z && performance.now() - j.t >= TC_TAP_HOLD) {
    j.z = false;
    tcJoyAt(j.x, j.y, 0, 0);
  }
}
function tcJoyMove(e) {
  const j = TOUCH_IN.joy,
    q = lpt(e),
    R = 13 * tcU();
  let dx = q.x - j.x,
    dy = q.y - j.y,
    l = Math.hypot(dx, dy);
  if (j.z) {
    if (l <= TC_TAP_MOVE * tcU()) {
      return;
    }
    j.z = false;
  }
  // Past the rim the base follows the finger, so changing direction never needs a long swipe back.
  if (l > R) {
    j.x += (dx / l) * (l - R);
    j.y += (dy / l) * (l - R);
    dx = q.x - j.x;
    dy = q.y - j.y;
    l = R;
  }
  tcJoyAt(j.x, j.y, dx, dy);
  if (l < R * 0.2) {
    TOUCH_IN.mv.set(0, 0, 0);
  } else {
    TOUCH_IN.mv.copy(tcWorld(dx, dy));
  }
}

// --- Skills (drag to aim) ---
// While a skill or the dash is aimed, #s4 (hidden otherwise) is the cancel zone: drag onto it and release.
const tcCancel = $('s4');
const tcOverCancel = (e) => {
  const t = document.elementFromPoint(e.clientX, e.clientY);
  return !!(t && t.closest && t.closest('#s4'));
};
const tcCancelOn = () => {
  tcCancel.dataset.cx = tl('ui.cancel_cast');
  tcCancel.classList.add('cx');
};
const tcCancelOff = () => tcCancel.classList.remove('cx', 'hot');
// Hides the cancel zone unless a skill, the dash or a basic attack is still being aimed.
const tcCancelFree = () => {
  if (!TOUCH_IN.sk && !(tcDsh && tcDsh.g) && !(TOUCH_IN.ak && TOUCH_IN.ak.g)) {
    tcCancelOff();
  }
};
// How far a skill reaches when auto-aimed (no spec = instant skill: just face the nearest enemy close by).
function tcReach(s) {
  if (!s) {
    return 8;
  }
  if (s.ally) {
    return 0;
  }
  if (s.max) {
    return s.max;
  }
  if (s.line) {
    return s.line + (s.dash || 0);
  }
  return (s.r || 4) + (s.fwd || 0) + 1;
}
// Quick-cast target: nearest enemy in reach (ground circles clamp to max), else ahead at default distance; ally skills target self.
function tcQuick(s) {
  const p = LP.p;
  if (s && s.ally) {
    const a = s.near && withP(LP, s.near),
      q = a ? a.p : p;
    tcCur(q.x, q.z);
    return;
  }
  const f = tcFoe(tcReach(s));
  if (f) {
    tcCur(f.x, f.z);
    return;
  }
  const d = tcFacing(),
    k = s ? s.def || (s.line ? 2 : 3) : 4;
  tcCur(p.x + d.x * k, p.z + d.z * k);
}
// Drag-aim: direction of the drag on screen, distance = how far the finger went (up to 18u) times the skill's reach.
function tcDrag(e) {
  const k = TOUCH_IN.sk,
    q = lpt(e),
    dx = q.x - k.x,
    dy = q.y - k.y,
    l = Math.hypot(dx, dy);
  if (!k.m) {
    if (l < 2.5 * tcU()) {
      return;
    }
    k.m = 1;
  }
  const d = tcWorld(dx, dy),
    f = Math.min(1, l / (18 * tcU())),
    s = k.s,
    p = LP.p;
  const r = !s ? 6 : s.ally ? f * 10 : s.max ? Math.max(0.5, f * s.max) : s.dash ? Math.max(0.3, f * s.dash) : 4;
  tcCur(p.x + d.x * r, p.z + d.z * r);
  tcCancel.classList.toggle('hot', tcOverCancel(e));
}
function tcSkillDown(e, i) {
  if (!tcLive()) {
    return;
  }
  const s = aimSpec(i),
    q = lpt(e);
  // Pressed again while its shots are still coming out: re-aim them (it is on cooldown, so no new cast).
  if (tcFu && tcFu.i == i) {
    TOUCH_IN.sk = { i, id: e.pointerId, x: q.x, y: q.y, s: tcFu.s, m: 0, re: 1 };
    aimOff();
    AIM = { i, s: tcFu.s, src: 't', re: 1 };
    $('s' + i).classList.add('aim');
    tcCancelOn();
    return;
  }
  tcQuick(s);
  TOUCH_IN.sk = { i, id: e.pointerId, x: q.x, y: q.y, s: null, m: 0 };
  if (s && aimKey(i, 't')) {
    TOUCH_IN.sk.s = s;
    tcCancelOn();
    return;
  }
  // Charged skills start on press and keep the drag aim until released.
  if (s && s.charge) {
    TOUCH_IN.sk.s = s;
  }
  // Instant skill (or not castable: cooldown, no mana... the normal cast shows why).
  command(LP, 'skill', { i, btn: 1 });
}
function tcSkillUp(e, cancel) {
  const k = TOUCH_IN.sk;
  TOUCH_IN.sk = null;
  const no = cancel || tcOverCancel(e);
  tcCancelFree();
  if (k.re) {
    if (AIM && AIM.re) {
      aimOff();
    }
    if (!no && k.m && tcFu) {
      tcFuAim();
    }
    return;
  }
  if (AIM && AIM.src == 't' && AIM.i == k.i) {
    if (no) {
      aimOff();
      return;
    }
    const f = AIM.s.follow;
    aimCast();
    if (f) {
      tcFu = { i: k.i, s: aimSpec(k.i), until: performance.now() + f * 1000 + TC_FU_PAD };
      tcFuAim();
    }
  }
  // Releasing a held skill (Claws' charge) ends it, like letting go of the key.
  else if ((!k.s || k.s.charge) && LP) {
    command(LP, 'release', { btn: 1 });
  }
}

// Follow-up shots (aimSpec().follow): while they last, CUR stays at the aimed direction from the player (tcTick).
let tcFu = null;
const TC_FU_PAD = 350; // ms: covers the first shot's frame and the trip to the host
function tcFuAim() {
  const p = LP.p;
  let dx = CUR.x - p.x,
    dz = CUR.z - p.z,
    l = Math.hypot(dx, dz);
  if (l < 0.01) {
    const d = tcFacing();
    dx = d.x;
    dz = d.z;
    l = 1;
  }
  tcFu.dx = (dx / l) * 4;
  tcFu.dz = (dz / l) * 4;
}
function tcFuOff() {
  tcFu = null;
  const k = TOUCH_IN.sk;
  if (k && k.re) {
    TOUCH_IN.sk = null;
    if (AIM && AIM.re) {
      aimOff();
    }
    tcCancelFree();
  }
}
function tcFuTick() {
  if (tcFu && (!tcLive() || performance.now() > tcFu.until)) {
    tcFuOff();
  }
}
// Capture on #skills: runs before the desktop handlers on the buttons (input.js) and stops them on touch.
$('skills').addEventListener(
  'pointerdown',
  (e) => {
    if (!TOUCH() || e.pointerType == 'mouse') {
      return;
    }
    const b = e.target.closest('button');
    if (!b) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    const i = +b.id.slice(1);
    if (i < 3) {
      if (!TOUCH_IN.sk) {
        tcSkillDown(e, i);
      }
    }
  },
  true
);
addEventListener('pointermove', (e) => {
  if (tcDsh && e.pointerId == tcDsh.id) {
    tcDashMove(e);
  }
  if (tcTap.id != null && e.pointerId == tcTap.id) {
    tcTapMove(e);
  }
  if (TOUCH_IN.ak && e.pointerId == TOUCH_IN.ak.id) {
    tcAtkMove(e);
  }
  if (TOUCH_IN.joy && e.pointerId == TOUCH_IN.joy.id) {
    tcJoyMove(e);
  } else if (TOUCH_IN.sk && e.pointerId == TOUCH_IN.sk.id && LP) {
    tcDrag(e);
  }
});
function tcUp(e) {
  const c = e.type == 'pointercancel';
  if (tcDsh && e.pointerId == tcDsh.id) {
    tcDashUp(e, c);
  }
  if (tcTap.id != null && e.pointerId == tcTap.id) {
    tcTapUp(e, c);
  }
  if (TOUCH_IN.joy && e.pointerId == TOUCH_IN.joy.id) {
    tcJoyOff();
  }
  if (TOUCH_IN.sk && e.pointerId == TOUCH_IN.sk.id) {
    tcSkillUp(e, c);
  }
  if (TOUCH_IN.ak && e.pointerId == TOUCH_IN.ak.id) {
    if (c) {
      tcAtkOff();
    } else {
      tcAtkUp(e);
    }
  }
  if (tcTabId != null && e.pointerId == tcTabId) {
    tcTabId = null;
    setTab(false);
  }
  if (tcStatsId != null && e.pointerId == tcStatsId) {
    tcStatsId = null;
    $('char').classList.remove('tc-open');
  }
}
addEventListener('pointerup', tcUp);
addEventListener('pointercancel', tcUp);

// --- Buttons ---
const tcBtn = (id, fn) =>
  (typeof id == 'string' ? $(id) : id).addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    fn(e);
  });
// Dash button: a tap dashes where you walk (or face). Held past a tap or dragged, it aims like a skillshot:
// a line shows where it goes (drag direction, else walk direction); release dashes, over the cancel zone cancels.
let tcDsh = null;
const tcWalkDir = () => {
  const m = moveDir();
  return m.x || m.z ? V(m.x, 0, m.z).normalize() : tcFacing();
};
const tcDashAiming = (k) => k.dir || performance.now() - k.t >= TC_TAP_HOLD;
tcBtn('tc-dash', (e) => {
  if (!tcLive() || tcDsh) {
    return;
  }
  const q = lpt(e);
  tcDsh = { id: e.pointerId, x: q.x, y: q.y, t: performance.now(), dir: null, g: null };
});
function tcDashMove(e) {
  const k = tcDsh,
    q = lpt(e),
    dx = q.x - k.x,
    dy = q.y - k.y;
  if (Math.hypot(dx, dy) >= 2.5 * tcU()) {
    k.dir = tcWorld(dx, dy);
  }
  if (k.g) {
    tcCancel.classList.toggle('hot', tcOverCancel(e));
  }
}
function tcDashOff() {
  const k = tcDsh;
  tcDsh = null;
  if (k && k.g) {
    kill(k.g);
    tcCancelFree();
  }
}
// Every frame: draws the preview once aiming (the player moves, so it follows them).
function tcDashTick() {
  const k = tcDsh;
  if (!k) {
    return;
  }
  if (!tcLive()) {
    tcDashOff();
    return;
  }
  if (!tcDashAiming(k)) {
    return;
  }
  const d = k.dir || tcWalkDir(),
    p = LP.p;
  if (!k.g) {
    k.g = lInd(p, 0, 1, 1, 0x4fc3f7, 0.3);
    tcCancelOn();
  }
  k.g.position.set(p.x, 0.1, p.z);
  k.g.rotation.y = Math.atan2(d.x, d.z);
  k.g.scale.z = dashLen();
}
function tcDashUp(e, c) {
  const k = tcDsh,
    aim = tcDashAiming(k),
    no = c || (k.g && tcOverCancel(e));
  tcDashOff();
  if (no || !tcLive()) {
    return;
  }
  command(LP, 'dash', aim || LP.mudRolling ? { dir: k.dir || tcWalkDir() } : undefined);
}
// --- Info mode: the "i" button arms it; tapping a skill, level-up arrow, dash, item or buff then shows its tooltip
// (desktop hover text; skills show their next level with deltas) instead of using it.
// Tapping anything else disarms it and goes through normally; "i" again disarms it.
const tcInfoB = $('tc-info');
let tcInfoOn = false;
function tcInfo(on) {
  tcInfoOn = on;
  tcInfoB.classList.toggle('on', on);
  hideTip();
  if (on) {
    showMsg(tl('ui.info_tap_anything'), 1800);
    $('msg').classList.add('hint');
  }
}
// Tooltip for a touched element: [anchor, html, side] or null when it has none.
function tcInfoFor(t) {
  const who = viewPl();
  if (!who || !t.closest) {
    return null;
  }
  let b;
  if ((b = t.closest('#skills button'))) {
    const i = +b.id.slice(1);
    return [b, withP(who, () => (i == 4 ? tipB() : i == 3 ? tipD() : tipUp(i))), 'up'];
  }
  if ((b = t.closest('.tc-up'))) {
    return [b, withP(who, () => tipUp(+b.dataset.i)), 'up'];
  }
  if ((b = t.closest('#tc-dash'))) {
    return [b, tl('ui.dash_tip', [who.sm, rt(stRT(who) / TS)]), 'up'];
  }
  if ((b = t.closest('#inv-slots .isl.on'))) {
    const it = ITEM_BY_ID[inv(who)[+b.dataset.i]];
    return it ? [b, itemTip(it, false), 'down'] : null;
  }
  if ((b = t.closest('#buffs .bf, #debuffs .bf'))) {
    const id = Object.keys(BF).find((k) => BF[k] === b),
      f = id && withP(who, buffList).find((x) => x.id == id);
    return f ? [b, f.tip, 'down'] : null;
  }
  return null;
}
// Places #tip next to an element in logical px (undoes the html.rot rotation like lpt()): 'up' above, 'down' below.
function tcTipAt(el, html, side) {
  const T = $('tip'),
    r = el.getBoundingClientRect(),
    L = VIEWPORT,
    q = L.rot
      ? { l: r.top, r: r.bottom, t: L.pw - r.right, b: L.pw - r.left }
      : { l: r.left, r: r.right, t: r.top, b: r.bottom },
    m = 2 * tcU();
  T.innerHTML = html;
  T.style.display = 'block';
  T.style.transform = 'none';
  T.style.bottom = 'auto';
  const w = T.offsetWidth,
    h = T.offsetHeight;
  T.style.left = Math.max(m, Math.min((q.l + q.r - w) / 2, innerWidth - w - m)) + 'px';
  T.style.top = Math.max(m, Math.min(side == 'down' ? q.b + m : q.t - h - m, innerHeight - h - m)) + 'px';
}
// Window capture, registered before every other touch handler, so an armed tap never reaches the element.
addEventListener(
  'pointerdown',
  (e) => {
    if (!TOUCH() || e.pointerType == 'mouse') {
      return;
    }
    const t = e.target;
    if (t.closest && t.closest('#tc-info')) {
      e.stopImmediatePropagation();
      e.preventDefault();
      tcInfo(!tcInfoOn);
      return;
    }
    if (!tcInfoOn) {
      return;
    }
    const f = tcInfoFor(t);
    if (!f) {
      tcInfo(false);
      return;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    tcTipAt(f[0], f[1], f[2]);
  },
  true
);
tcBtn('tc-menu', () => pause());
// Scoreboard: shown while the button is held (like holding Tab), closed on release.
let tcTabId = null;
tcBtn('tc-tab', (e) => {
  tcTabId = e.pointerId;
  setTab(true);
});
// Stats: same hold-to-show, in the strip left of the top buttons.
let tcStatsId = null;
tcBtn('tc-stats', (e) => {
  tcStatsId = e.pointerId;
  $('char').classList.add('tc-open');
});
tcBtn('tc-chat', () => {
  if (gOn()) {
    gOpen();
  }
});
// Inventory: collapsed to gold + an arrow; tapping either opens it, any touch outside closes it.
const tcInv = $('inv');
tcBtn('inv-tog', () => tcInv.classList.toggle('open'));
$('gold-row').addEventListener('pointerdown', (e) => {
  if (TOUCH() && e.pointerType != 'mouse') {
    tcInv.classList.toggle('open');
  }
});
addEventListener(
  'pointerdown',
  (e) => {
    if (tcInv.classList.contains('open') && !(e.target.closest && e.target.closest('#inv'))) {
      tcInv.classList.remove('open');
    }
  },
  true
);
document.querySelectorAll('.tc-up').forEach((b) =>
  tcBtn(b, () => {
    if (LP && !SPEC) {
      command(LP, 'lvl', +b.dataset.i);
    }
  })
);

// --- HUD refresh (from hud(), every few frames) ---
let tcFirst = null;
function tcHud(who) {
  if (!TOUCH()) {
    return;
  }
  const live = LP && !SPEC && !REPLAY.on,
    up = live && !LP.down && state != 'over' && LP.pend > 0,
    first = up && LP.up.every((u) => !u);
  document.querySelectorAll('.tc-up').forEach((b) => {
    const i = +b.dataset.i;
    b.classList.toggle('on', !!up && LP.up[i] < SK_MAX);
    b.classList.toggle('first', !!first);
  });
  // First pick: say it once per character, the arrows pulse.
  if (first && tcFirst !== LP) {
    tcFirst = LP;
    showMsg(tl('levelup.choose_your_first_ability'), 2500);
  }
  css($('tc-chat'), 'display', typeof gOn == 'function' && gOn() ? '' : 'none');
  const st = $('tc-st'),
    n = Math.floor(who.st),
    v = n + '/' + who.sm;
  if (st._t !== v) {
    st._t = v;
    st.textContent = n;
  }
  const dash = $('tc-dash');
  dash.classList.toggle('off', who.mudRolling ? dashBars(who) < MUD.charge.redirect.cost : who.st < 1);
  dash.style.setProperty('--k', (who.st < who.sm ? who.stt / stRT() : 0).toFixed(2));
  $('tc').classList.toggle('dead', !live || LP.down || state == 'over');
  if (!live && TOUCH_IN.joy) {
    tcJoyOff();
  }
  if (!live && TOUCH_IN.ak) {
    tcAtkOff();
  }
}
