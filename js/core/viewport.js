/* Viewport: forces a landscape layout and derives a UI scale from the viewport size.
   - Portrait devices get the whole page rotated 90deg (html.rot), so it always looks landscape.
   - innerWidth / innerHeight are overridden to report the LOGICAL (landscape) size, so the renderer and the UI math keep working.
   - --vw / --vh are 1% of the logical width / height in px (use them instead of vw / vh, which are physical).
   - --s is the menu scale factor: 1 at the 800x520 design size (capped at 1.1), smaller on phones, larger on big screens. */
(function () {
  var d = document.documentElement,
    pw = Object.getOwnPropertyDescriptor(window, 'innerWidth'),
    ph = Object.getOwnPropertyDescriptor(window, 'innerHeight');
  var rw = function () {
      return pw && pw.get ? pw.get.call(window) : window.innerWidth;
    },
    rh = function () {
      return ph && ph.get ? ph.get.call(window) : window.innerHeight;
    };
  var L = { w: 0, h: 0, rot: false };
  function measure() {
    var w = rw(),
      h = rh(),
      vv = window.visualViewport;
    if (vv && vv.scale <= 1.01) {
      w = Math.round(vv.width);
      h = Math.round(vv.height);
    }
    var rot = h > w;
    L.rot = rot;
    L.pw = w;
    L.ph = h;
    L.w = rot ? h : w;
    L.h = rot ? w : h;
    return L;
  }
  function apply() {
    measure();
    var s = d.style,
      k = Math.min(L.w / 800, L.h / 520);
    k = Math.max(0.45, Math.min(1.1, k));
    s.setProperty('--vw', L.w / 100 + 'px');
    s.setProperty('--vh', L.h / 100 + 'px');
    s.setProperty('--s', k.toFixed(3));
    s.setProperty('--lw', L.w + 'px');
    s.setProperty('--lh', L.h + 'px');
    s.setProperty('--pw', L.pw + 'px');
    d.classList.toggle('rot', L.rot);
    d.classList.toggle('nrw', L.w / k < 720);
    d.classList.toggle('sh', L.h < 520);
  }
  try {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      get: function () {
        return L.w || rw();
      },
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      get: function () {
        return L.h || rh();
      },
    });
  } catch (e) {}
  apply();
  addEventListener('resize', apply);
  addEventListener('orientationchange', function () {
    setTimeout(apply, 60);
    setTimeout(apply, 350);
  });
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', apply);
  }
  window.VIEWPORT = L;
  /* Touch devices (coarse pointer) get the touch HUD (html.touch, css/touch.css + js/input/touch.js); desktop keeps the classic HUD. */
  var mq = window.matchMedia ? matchMedia('(pointer:coarse)') : null;
  function touch() {
    d.classList.toggle('touch', !!(mq && mq.matches));
  }
  touch();
  if (mq) {
    if (mq.addEventListener) {
      mq.addEventListener('change', touch);
    } else if (mq.addListener) {
      mq.addListener(touch);
    }
  }
  window.TOUCH = function () {
    return d.classList.contains('touch');
  };
  /* Pointer position in LOGICAL (landscape) px: undoes the html.rot rotation. */
  window.lpt = function (e) {
    return L.rot ? { x: e.clientY, y: L.pw - e.clientX } : { x: e.clientX, y: e.clientY };
  };
  /* Real orientation lock where the browser allows it (installed PWA / fullscreen on Android); the CSS rotation is the fallback. */
  function lock() {
    try {
      var o = screen.orientation;
      if (o && o.lock) {
        o.lock('landscape').catch(function () {});
      }
    } catch (e) {}
  }
  lock();
  addEventListener('pointerdown', lock, { once: true });
})();
