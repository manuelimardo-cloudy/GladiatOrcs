// Main loop and boot.
let last = performance.now();
function step(now, draw) {
  const ms = now - last,
    dt = Math.min(0.05, ms / 1000) * (NET.role == 'guest' ? 1 : DEV.spd);
  last = now;
  if (draw) {
    devPerf(ms);
  }
  if (lvlWait > 0) {
    lvlWait -= dt;
    vfx(dt * TS);
    if (lvlWait <= 0) {
      $('msg').style.opacity = 0;
      $('up').classList.remove('h');
    }
  } else if (!paused && state != 'menu') {
    if (!ONLINE() && !TOUCH() && LP && LP.pend > 0 && (state == 'play' || state == 'rest' || state == 'shop')) {
      P = LP;
      levelUp();
      return;
    }
    if (draw && ptype == 'mouse') {
      rc.setFromCamera(mv, cam);
      rc.ray.intersectPlane(pl, CUR);
    }
    const sm = slowT > 0 ? 0.3 + 0.7 * (1 - slowT / 0.9) ** 2 : 1;
    slowT -= dt;
    T += dt * TS * sm;
    if (REPLAY.on) {
      replayTick(dt * TS * sm, dt);
    } else if (NET.role == 'guest') {
      gUpd(dt * TS * sm);
    } else {
      upd(dt * TS * sm);
      devTick();
    }
    if (draw) {
      autoRes(ms);
    }
  } else if (!dirty) {
    return;
  }
  if (!draw) {
    return;
  }
  aimUpdate();
  stealthView();
  fearTint();
  hitTint();
  dirty = false;
  sunUpdate(camF);
  POST.render(S, cam);
  hitUntint();
  fearUntint();
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!document.hidden) {
    step(now, true);
  }
}
// Hidden tabs get no rAF and throttled timers: an online host ticks from a Web Worker clock so guests don't stall.
const bgTick = (() => {
  try {
    return new Worker(
      URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000/30)'], { type: 'text/javascript' }))
    );
  } catch (e) {
    return null;
  }
})();
if (bgTick) {
  bgTick.onmessage = () => {
    if (document.hidden && NET.role == 'host' && ONLINE()) {
      step(performance.now(), false);
    }
  };
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    for (const k in K) {
      K[k] = 0;
    }
    down = false;
  }
  last = performance.now();
});
// On the menu: bakes every enemy model and compiles shaders once, so new enemy types don't hitch mid-wave.
function prewarm() {
  try {
    const vs = TY.map((_, i) => enemyView(i, 0, 0)),
      ms = [VC, VCF, VCR, VL, VF, VB, fx(0xffffff, 0.5)].map((m) => {
        const x = new THREE.Mesh(geo('Box', 1, 1, 1), m);
        S.add(x);
        return x;
      });
    R.compile(S, cam);
    {
      const sh = GFX.shadow;
      setShadowTier(sh ? 0 : 1);
      R.compile(S, cam);
      setShadowTier(sh);
    }
    POST.warm(S, cam);
    for (const v of vs) {
      removeEnemy(v);
    }
    for (const x of ms) {
      kill(x);
    }
  } catch (e) {
    console.warn('prewarm', e);
  }
}
buildMarketRoom();
_s = 1337;
genMap();
buildGround();
bakeWorld();
reset();
showMenu();
camF.copy(P.p);
applyQ();
requestAnimationFrame(loop);
setTimeout(prewarm, 200);
