// Command layer, pointer and keyboard input.
let down = false;
const pl = new THREE.Plane(V(0, 1, 0), 0),
  rc = new THREE.Raycaster(),
  mv = new THREE.Vector2();
function command(pl, type, d) {
  if (REPLAY.on || (isSpectator() && pl === LP)) {
    return;
  }
  // The on-screen inventory is the spectated player's: don't act on your own with its slots.
  if (SPEC && pl === LP && (type == 'use' || type == 'move' || type == 'sell')) {
    return;
  }
  if (NET.role == 'guest') {
    if (pl === LP) {
      guestCmd(type, d);
    }
    return;
  }
  withP(pl, () => {
    if (feared(P) && (type == 'attack' || type == 'skill' || type == 'dash' || type == 'use')) {
      return;
    }
    switch (type) {
      case 'attack':
        if (d && d.aim) {
          CUR.copy(d.aim);
          P.cur.copy(d.aim);
          P.g.rotation.y = Math.atan2(d.aim.x - P.p.x, d.aim.z - P.p.z);
        }
        guardParry();
        attack();
        break;
      case 'skill':
        skill(d.i);
        if (P.chg && P.chg.slot == d.i && d.btn) {
          P.chg.btn = 1;
        }
        break;
      case 'release': {
        const i = d && d.i != null ? d.i : null,
          ok = (c) => !d || !d.btn || c.btn;
        if (P.chg && (i == null || i == P.chg.slot) && ok(P.chg)) {
          tmRun('s' + P.chg.slot, null, chargeRelease);
        }
        break;
      }
      case 'dash':
        dash(d && d.dir);
        break;
      case 'dest':
        P.tg = null;
        P.dest = d.hit;
        break;
      case 'buy':
        buyItem(d);
        break;
      case 'lvl':
        applyLvl(d);
        break;
      case 'sell':
        sellItem(d);
        break;
      case 'undo':
        undoSell();
        break;
      case 'move':
        moveItem(d.a, d.b);
        break;
      case 'use':
        if (d.aim) {
          CUR.copy(d.aim);
          P.cur.copy(d.aim);
        }
        useItem(d.i);
        break;
      case 'ready':
        P.shopReady = true;
        checkShopGo();
        break;
      case 'taunt':
        startTaunt();
        break;
    }
  });
}
function pick(ev, first) {
  mv.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  rc.setFromCamera(mv, cam);
  const hit = V();
  if (!rc.ray.intersectPlane(pl, hit)) {
    return;
  }
  let best = null;
  if (ev.pointerType == 'mouse' && state != 'shop') {
    if (first) {
      command(LP, 'attack', { aim: hit });
    }
  } else {
    command(LP, 'dest', { hit });
  }
}
R.domElement.addEventListener('pointerdown', (e) => {
  if (state == 'over') {
    if (T - overT > 0.8) {
      if (!ONLINE()) {
        showMenu();
      } else if (NET.role == 'host') {
        backToRoom();
      }
    }
    return;
  }
  if (LP && LP.down && state != 'menu') {
    specCycle();
    return;
  }
  if (tcCanvas(e)) {
    return;
  }
  if (AIM) {
    if (e.button == 0) {
      aimCast();
    } else {
      aimOff();
    }
    return;
  }
  down = true;
  pick(e, true);
});
// Block the browser context menu except in text fields (keeps copy/paste).
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('input,textarea,[contenteditable]')) {
    e.preventDefault();
  }
});
addEventListener('pointermove', (e) => {
  if (down && !P.tg && state != 'over') {
    pick(e, false);
  }
});
addEventListener('pointerup', (e) => {
  down = false;
  if (TOUCH() && e.pointerType != 'mouse') {
    return;
  }
  if (AIM && AIM.s.hold && AIM.src == 'b') {
    aimCast();
  }
  if (LP) {
    command(LP, 'release', { btn: 1 });
  }
});
[0, 1, 2].forEach((i) =>
  $('s' + i).addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!aimKey(i, 'b')) {
      command(LP, 'skill', { i, btn: 1 });
    }
  })
);
const K = {};
addEventListener('keydown', (e) => {
  if (e.target.tagName == 'INPUT' || e.target.tagName == 'SELECT') {
    return;
  }
  const k = e.key.toLowerCase();
  K[k] = 1;
  if (k == 'escape' && AIM) {
    aimOff();
    return;
  }
  if (k == 'p') {
    pause();
  } else if (k == 'escape' && !(state == 'shop' && !$('vendor').classList.contains('h'))) {
    pause(true);
  }
  if (k == 'm') {
    mute = !mute;
  }
  if (paused) {
    return;
  }
  if (k == 'shift') {
    command(LP, 'dash');
  }
  if (k == ' ') {
    command(LP, 'attack');
  }
  if (k == 't' && !e.repeat) {
    command(LP, 'taunt');
  }
  const n = '123'.indexOf(k);
  if (n >= 0 && !(e.repeat && ((aimOk(n) && aimSpec(n)) || (LP && classBlocksKeyRepeat(LP.w, n)))) && !aimKey(n, 'k')) {
    command(LP, 'skill', { i: n });
  }
  const u = k.length == 1 ? '456789'.indexOf(k) : -1;
  if (u >= 0 && LP && !e.repeat) {
    command(LP, 'use', { i: u });
  }
  if (BIND_K.includes(k) && LP && !e.repeat) {
    if (bindKey(k)) {
      return;
    }
    const bi = boundIdx(k);
    if (bi >= 0 && !(k == 'e' && state == 'shop' && nearVendor >= 0)) {
      command(LP, 'use', { i: bi });
    }
  }
  if (state == 'shop' && nearVendor >= 0) {
    if (k == 'e') {
      vDismiss = -1;
      showVendorItems(nearVendor);
    }
    if (k == 'escape') {
      vDismiss = nearVendor;
      hideVendor();
    }
  }
});
addEventListener('keyup', (e) => {
  K[e.key.toLowerCase()] = 0;
  if (AIM && AIM.s.hold && AIM.src == 'k' && e.key == AIM.i + 1) {
    aimCast();
  }
  const n = '123'.indexOf(e.key);
  if (n >= 0 && e.key && LP) {
    command(LP, 'release', { i: n });
  }
});
function localInput() {
  if (!LP || isSpectator()) {
    return;
  }
  tcTick();
  LP.inp.mv.copy(moveDir());
  LP.inp.atk = (down && ptype == 'mouse') || TOUCH_IN.atk;
}
// Keyboard first, then the touch joystick.
function moveDir() {
  const k = kdir();
  return k.x || k.z ? k : TOUCH_IN.mv;
}
function kdir() {
  let x = 0,
    z = 0;
  if (K.w || K.arrowup) {
    x--;
    z--;
  }
  if (K.s || K.arrowdown) {
    x++;
    z++;
  }
  if (K.a || K.arrowleft) {
    x--;
    z++;
  }
  if (K.d || K.arrowright) {
    x++;
    z--;
  }
  const l = Math.hypot(x, z);
  return l ? V(x / l, 0, z / l) : V();
}
// Base dash distance (walking adds a little); the touch dash preview draws this length.
const dashLen = () => CHARACTER.dashTime * CHARACTER.dashSpeed;
// dir: optional unit ground vector (touch double-tap); otherwise the move input, else facing.
function dash(dir) {
  if (silenced(P)) {
    return;
  }
  const cl = CLASS_API[P.w] || {};
  if (paused || state == 'menu' || state == 'over' || feared(P) || P.down) {
    return;
  }
  if (cl.dashRedirect && cl.dashRedirect(dir)) {
    return;
  }
  if (P.dc > 0 || P.dash > 0 || (cl.noDash && cl.noDash()) || P.st < 1) {
    return;
  }
  if (P.chan && P.chan.k != 'deton') {
    P.chan = null;
    P.cast = null;
  }
  if (cl.onDash) {
    cl.onDash();
  }
  if (P.chg && CHARGE[P.chg.kind].dashCancel) {
    chargeCancel(P);
    P.cast = null;
  }
  P.st--;
  P.dc = 0.5 * TS;
  P.dash = CHARACTER.dashTime;
  P.inv = 0.3;
  const k = dir ? dir.clone() : P.inp.mv.clone();
  P.dashV = k.x || k.z ? k : V(Math.sin(P.g.rotation.y), 0, Math.cos(P.g.rotation.y));
  P.dest = null;
  if (!(P.stl > 0)) {
    ring(P.p.x, P.p.z, 1.6, 0x4fc3f7);
    V_('dash', pid());
  }
  SFX.dash();
}
// The old Dash square is now the passive slot; touch without the touch HUD taps it to dash (no Shift key), mouse clicks do nothing.
// With html.touch, touch.js handles every skill-bar press first and has its own dash button.
$('s3').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (e.pointerType != 'mouse') {
    command(LP, 'dash');
  }
});
$('s4').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  command(LP, 'attack');
});
