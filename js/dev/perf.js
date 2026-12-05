// Performance tools, both opened from the dev menu:
//  - "FPS / ping": one-line overlay (bottom-left).
//  - "Performance": profiler panel. Times each game system (self time), reads renderer stats, JS heap, DOM size,
//    entity counts, network and audio, and guesses the bottleneck. "Copy" puts it all on the clipboard as JSON.
// Timing wrappers are installed when the panel first opens, so normal play pays nothing. ?prof=1 opens it on load.
const pnow = () => performance.now();
// Traffic-light color for an fps value (green >= 50, yellow >= 30, red below).
function fpsColor(fps) {
  if (fps >= 50) {
    return '#9f9';
  }
  if (fps >= 30) {
    return '#fd6';
  }
  return '#f77';
}
// Traffic-light color for a duration in ms: red above `redAbove`, yellow above `yellowAbove`, green otherwise.
function msColor(ms, redAbove, yellowAbove) {
  if (ms > redAbove) {
    return '#f77';
  }
  if (ms > yellowAbove) {
    return '#fd6';
  }
  return '#7fd060';
}
// Emoji marker for a diagnostic level (2 red, 1 yellow, 0 green).
function diagMarker(level) {
  if (level == 2) {
    return '🔴 ';
  }
  if (level == 1) {
    return '🟡 ';
  }
  return '🟢 ';
}
// Label of the quality-override button: auto / low / high.
function qualityLabel(force) {
  if (force == null) {
    return 'Quality: auto';
  }
  return force ? 'Quality: low' : 'Quality: high';
}
// Next quality override in the cycle auto -> low -> high -> auto.
function nextQualityForce(force) {
  if (force == null) {
    return true;
  }
  return force ? false : null;
}
const PF = {
  on: false, // panel open
  installed: false, // timing wrappers installed
  sys: {}, // label -> {ms, n} self time and calls in this window
  stk: [], // timing stack (child time to subtract)
  frames: 0, // frames in this window
  sumMs: 0, // total frame time, ms
  maxMs: 0, // slowest frame, ms
  jank: 0, // frames over 34 ms
  draws: 0, // draw calls summed over renders
  tris: 0, // triangles summed over renders
  renders: 0, // render calls
  long: 0, // long tasks
  longMs: 0, // long task time, ms
  hist: new Float32Array(240), // frame-time ring buffer (sparkline)
  hi: 0, // ring buffer write index
  heap: [], // JS heap samples {t, u (MB)}
  gcs: [], // times of detected GCs (last 60 s)
  t0: pnow(), // window start
  last: null, // last window summary
  net: { bIn: 0, bOut: 0, nIn: 0, nOut: 0 }, // network counters at window start
  gpu: '', // GPU renderer name
};

// --- Timing ---
// [label, targets]: a target is a function name or [() => object, method]; several may share a label (self times add up).
const PF_SYS = [
  ['Render WebGL (CPU)', [[() => R, 'render']]],
  ['Frame: rest', ['step']],
  ['Sim: rest', ['upd', 'tick']],
  ['Guest: interpolate', ['gUpd']],
  ['Enemies: AI', ['enemyStep', 'specialAI', 'leapStep']],
  ['Enemies: navigation', ['navDir', 'flow', 'bigField']],
  ['Animation', ['anim', 'downAnim']],
  ['Players', ['updPlayer', 'localInput', 'botThink']],
  ['Collisions', ['collide']],
  ['Projectiles', ['projTick', 'totemsTick']],
  [
    'Particles',
    [
      [() => BITS, 'tick'],
      [() => RAIN, 'tick'],
      [() => SPARKS, 'tick'],
      [() => BUBBLES, 'tick'],
      [() => PLUS, 'tick'],
    ],
  ],
  [
    'Effects',
    [
      'vfx',
      'slTick',
      'rjTick',
      'gearTick',
      'guardFx',
      'auraTick',
      'itemFx',
      'revFx',
      'rdTick',
      'rootTick',
      'dzTick',
      'flsTick',
    ],
  ],
  ['Camera', ['view', 'camFocus']],
  ['HUD (DOM)', ['hud']],
  ['Minimap', ['mmDraw']],
  ['Names/chat (DOM)', ['nameTags']],
  ['Damage numbers (DOM)', ['pop']],
  ['Enemy spawning', ['spawn', 'enemyView']],
  ['Net: build snapshot', ['syncHost']],
  ['Net: apply snapshot', ['applySnap']],
  ['Market', ['marketTick', 'marketUI']],
  ['This panel', ['pfWindow']],
];
function pfWrap(label, obj, key) {
  const f = obj && obj[key];
  if (typeof f != 'function' || f._pf) {
    return;
  }
  const st = PF.sys[label] || (PF.sys[label] = { ms: 0, n: 0 });
  const w = function () {
    if (!PF.on) {
      return f.apply(this, arguments);
    }
    PF.stk.push(0);
    const t = pnow();
    try {
      return f.apply(this, arguments);
    } finally {
      const el = pnow() - t,
        ch = PF.stk.pop();
      st.ms += el - ch;
      st.n++;
      if (PF.stk.length) {
        PF.stk[PF.stk.length - 1] += el;
      }
    }
  };
  w._pf = 1;
  obj[key] = w;
}
function pfInstall() {
  if (PF.installed) {
    return;
  }
  PF.installed = true;
  for (const [label, fns] of PF_SYS) {
    for (const f of fns) {
      if (typeof f == 'string') {
        pfWrap(label, window, f);
      } else {
        let o = null;
        try {
          o = f[0]();
        } catch (e) {}
        pfWrap(label, o, f[1]);
      }
    }
  }
  // Draw calls / triangles of each render (R.info resets per render call).
  const r = R.render;
  R.render = function () {
    const v = r.apply(this, arguments);
    if (PF.on) {
      PF.draws += R.info.render.calls;
      PF.tris += R.info.render.triangles;
      PF.renders++;
    }
    return v;
  };
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        PF.long++;
        PF.longMs += e.duration;
      }
    }).observe({ type: 'longtask', buffered: false });
  } catch (e) {}
  try {
    const gl = R.getContext(),
      x = gl.getExtension('WEBGL_debug_renderer_info');
    PF.gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch (e) {}
}

// --- Per-frame hook (from step) ---
let perfEl = null,
  ovN = 0,
  ovT = 0,
  ovNet = null;
function devPerf(ms) {
  if (DEV.perf) {
    ovN++;
    ovT += ms;
    if (ovT >= 500) {
      ovTick();
    }
  }
  if (!PF.on) {
    return;
  }
  PF.frames++;
  PF.sumMs += ms;
  if (ms > PF.maxMs) {
    PF.maxMs = ms;
  }
  if (ms > 34) {
    PF.jank++;
  }
  PF.hist[PF.hi++ % PF.hist.length] = ms;
  if (pnow() - PF.t0 >= 1000) {
    pfWindow();
  }
}

// --- FPS / ping overlay ---
function devPerfShow(on) {
  DEV.perf = on;
  if (!perfEl) {
    perfEl = document.createElement('div');
    perfEl.id = 'perf';
    document.body.appendChild(perfEl);
  }
  perfEl.style.display = on ? 'block' : 'none';
  ovN = ovT = 0;
  ovNet = { bIn: NET.bIn, bOut: NET.bOut };
  perfEl.textContent = '… fps';
}
function ovTick() {
  const fps = Math.round((ovN * 1000) / ovT),
    s = ovT / 1000,
    net =
      NET.role != 'solo'
        ? ' · ' +
          NET.role +
          ' · ping ' +
          NET.rtt +
          ' ms · ↓' +
          ((NET.bIn - ovNet.bIn) / 1024 / s).toFixed(1) +
          ' ↑' +
          ((NET.bOut - ovNet.bOut) / 1024 / s).toFixed(1) +
          ' KB/s'
        : ' · ping — (solo)';
  perfEl.textContent =
    fps +
    ' fps' +
    net +
    ' · ' +
    PL.length +
    ' players · ' +
    E.length +
    ' enemies' +
    (LOWFX ? ' · low' : QI ? ' · q' + QI : '');
  perfEl.style.color = fpsColor(fps);
  ovNet = { bIn: NET.bIn, bOut: NET.bOut };
  ovN = ovT = 0;
}

// --- One-second window: aggregate, diagnose, render ---
const mb = (b) => b / 1048576;
function pfScene() {
  let all = 0,
    mesh = 0,
    vis = 0;
  S.traverse((o) => {
    all++;
    if (o.isMesh || o.isPoints || o.isInstancedMesh) {
      mesh++;
    }
  });
  S.traverseVisible((o) => {
    if (o.isMesh || o.isPoints) {
      vis++;
    }
  });
  return { all, mesh, vis };
}
function pfWindow() {
  const now = pnow(),
    secs = (now - PF.t0) / 1000,
    f = Math.max(1, PF.frames);
  const sys = Object.entries(PF.sys)
    .map(([k, v]) => ({ k, ms: v.ms / f, n: Math.round(v.n / f) }))
    .filter((s) => s.ms > 0.005)
    .sort((a, b) => b.ms - a.ms);
  const cpu = sys.reduce((a, s) => a + s.ms, 0),
    mem = performance.memory,
    net = NET,
    dn = (k) => (net[k] - PF.net[k]) / secs;
  if (mem) {
    const u = mb(mem.usedJSHeapSize),
      h = PF.heap;
    if (h.length && h[h.length - 1].u - u > 3) {
      PF.gcs.push(now);
    }
    h.push({ t: now, u });
    if (h.length > 60) {
      h.shift();
    }
    PF.gcs = PF.gcs.filter((t) => now - t < 60000);
  }
  const h = PF.heap,
    trend = h.length > 10 ? (h[h.length - 1].u - h[0].u) / ((h[h.length - 1].t - h[0].t) / 60000) : 0,
    conns = [...NET.conns.values()].map((c) => (c.dataChannel ? c.dataChannel.bufferedAmount : 0));
  const parts = PSYS.reduce((a, L) => a + L.length, 0),
    inf = R.info;
  const W = {
    t: new Date().toISOString(),
    fps: PF.frames / secs,
    avg: PF.sumMs / f,
    max: PF.maxMs,
    jank: PF.jank,
    long: PF.long,
    longMs: PF.longMs,
    cpu,
    sys,
    draws: PF.renders ? PF.draws / PF.renders : 0,
    tris: PF.renders ? PF.tris / PF.renders : 0,
    geo: inf.memory.geometries,
    tex: inf.memory.textures,
    prog: (inf.programs || []).length,
    res: R.domElement.width + '×' + R.domElement.height,
    scale: resScale,
    step: QI,
    post: POST.active(),
    shadow: GFX.shadow,
    dpr: devicePixelRatio,
    low: LOWFX,
    force: QUAL.force,
    gpu: PF.gpu,
    scene: pfScene(),
    heap: mem
      ? {
          used: mb(mem.usedJSHeapSize),
          total: mb(mem.totalJSHeapSize),
          limit: mb(mem.jsHeapSizeLimit),
          trend,
          gcMin: PF.gcs.length,
        }
      : null,
    dom: document.getElementsByTagName('*').length,
    pops,
    cache: CACHE.size,
    ent: {
      enemies: E.length,
      players: PL.length,
      ragdolls: RD.length,
      fx: FX.length,
      slash: SL.length,
      arrows: AW.length,
      orbs: FB.length,
      totems: TO.length,
      gold: GD.length,
      roots: ROOTS.length,
      particles: parts,
    },
    net: {
      role: NET.role,
      rtt: NET.rtt,
      inKB: dn('bIn') / 1024,
      outKB: dn('bOut') / 1024,
      inMsg: dn('nIn'),
      outMsg: dn('nOut'),
      buf: conns,
    },
    audio: typeof AV != 'undefined' ? AV : 0,
    state,
    wave,
  };
  W.diag = pfDiag(W);
  PF.last = W;
  for (const k in PF.sys) {
    PF.sys[k].ms = PF.sys[k].n = 0;
  }
  PF.frames = PF.sumMs = PF.maxMs = PF.jank = PF.draws = PF.tris = PF.renders = PF.long = PF.longMs = 0;
  PF.t0 = now;
  PF.net = { bIn: NET.bIn, bOut: NET.bOut, nIn: NET.nIn, nOut: NET.nOut };
  pfRender(W);
}
// Rules of thumb, worst first. [level 2=bad 1=warn 0=ok, text]
function pfDiag(W) {
  const D = [],
    slow = W.fps < 50,
    top = W.sys[0];
  if (slow && W.cpu < W.avg * 0.55) {
    D.push([
      2,
      'GPU or browser maxed out: the CPU uses ' +
        W.cpu.toFixed(1) +
        ' of ' +
        W.avg.toFixed(1) +
        ' ms per frame. Lower the resolution / low mode, or close other tabs.',
    ]);
  }
  if (slow && top && W.cpu >= W.avg * 0.55) {
    D.push([2, 'CPU: the most expensive is «' + top.k + '» (' + top.ms.toFixed(2) + ' ms/frame).']);
  }
  if (W.draws > 700) {
    D.push([slow ? 2 : 1, Math.round(W.draws) + ' draw calls per frame: too many visible objects (ideal < 400).']);
  }
  if (W.max > 100) {
    D.push([
      1,
      'Hitch of ' +
        Math.round(W.max) +
        ' ms in the last second' +
        (W.long ? ' (' + W.long + ' long tasks)' : '') +
        (W.heap && W.heap.gcMin > 6 ? '; many garbage collections' : '') +
        '.',
    ]);
  }
  if (W.heap && W.heap.trend > 8 && W.state != 'menu') {
    D.push([1, 'JS memory growing ' + W.heap.trend.toFixed(1) + ' MB/min: possible leak.']);
  }
  if (W.dom > 2500) {
    D.push([1, W.dom + ' DOM nodes: the UI is heavy.']);
  }
  if (W.net.role != 'solo' && W.net.rtt > 180) {
    D.push([1, 'High ping (' + W.net.rtt + ' ms): the lag is network, not performance.']);
  }
  if (W.net.buf.some((b) => b > 65536)) {
    D.push([2, 'Network saturated: a guest is not getting snapshots in time.']);
  }
  if (W.audio >= 28) {
    D.push([1, 'Audio at the voice cap (' + W.audio + ').']);
  }
  if (!D.length) {
    D.push([0, slow ? 'No clear cause. Try forcing low mode.' : 'All good: ' + Math.round(W.fps) + ' fps.']);
  }
  return D;
}

// --- Panel ---
let profEl = null,
  profCv = null;
const QL_TXT = () => qualityLabel(QUAL.force);
function profBuild() {
  profEl = document.createElement('div');
  profEl.id = 'prof';
  profEl.innerHTML =
    '<h4>📊 Performance <span><button data-p="ql"></button><button data-p="copy" title="Copies every metric as JSON">Copy</button><button data-p="close">✕</button></span></h4><div id="prof-d"></div><canvas width="300" height="46"></canvas><div id="prof-b">Measuring…</div>';
  document.body.appendChild(profEl);
  profCv = profEl.querySelector('canvas');
  profEl.querySelector('[data-p="ql"]').textContent = QL_TXT();
  profEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) {
      return;
    }
    const a = b.dataset.p;
    if (a == 'close') {
      profToggle(false);
    } else if (a == 'ql') {
      qualForce(nextQualityForce(QUAL.force));
      b.textContent = QL_TXT();
    } else if (a == 'copy') {
      const t = JSON.stringify(
        { ua: navigator.userAgent, cores: navigator.hardwareConcurrency, mem: navigator.deviceMemory, ...PF.last },
        null,
        1
      );
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
        () => devNote('Report copied'),
        () => {
          console.log(t);
          devNote('Report in the console');
        }
      );
    }
  });
}
function profToggle(on) {
  if (on == null) {
    on = !PF.on;
  }
  if (on) {
    pfInstall();
    if (!profEl) {
      profBuild();
    }
    PF.t0 = pnow();
    PF.net = { bIn: NET.bIn, bOut: NET.bOut, nIn: NET.nIn, nOut: NET.nOut };
    for (const k in PF.sys) {
      PF.sys[k].ms = PF.sys[k].n = 0;
    }
    PF.frames = PF.sumMs = PF.maxMs = 0;
  }
  PF.on = DEV.prof = on;
  if (profEl) {
    profEl.style.display = on ? 'block' : 'none';
  }
  if (typeof devSync == 'function') {
    devSync();
  }
}
const pfRow = (label, val, k, c) =>
  '<div class="pr"><span>' +
  label +
  '</span><i style="width:' +
  Math.min(100, k * 100).toFixed(0) +
  '%;background:' +
  c +
  '"></i><b>' +
  val +
  '</b></div>';
const pfKV = (o) =>
  Object.entries(o)
    .filter(([, v]) => v)
    .map(([k, v]) => k + ' ' + v)
    .join(' · ');
function pfRender(W) {
  if (!profEl) {
    return;
  }
  profEl.querySelector('#prof-d').innerHTML = W.diag
    .map(([l, t]) => '<p class="l' + l + '">' + diagMarker(l) + t + '</p>')
    .join('');
  const fc = fpsColor(W.fps),
    bud = 16.7,
    h = W.heap;
  let s =
    '<fieldset><legend>Frame</legend><b style="color:' +
    fc +
    '">' +
    Math.round(W.fps) +
    ' fps</b> · avg ' +
    W.avg.toFixed(1) +
    ' ms · worst ' +
    Math.round(W.max) +
    ' ms · hitches ' +
    W.jank +
    '/s<br>measured CPU ' +
    W.cpu.toFixed(1) +
    ' ms/frame' +
    (W.long ? ' · long tasks ' + W.long + ' (' + Math.round(W.longMs) + ' ms)' : '') +
    '</fieldset>';
  s +=
    '<fieldset><legend>CPU per system · ms/frame (bar = % of 16.7 ms)</legend>' +
    W.sys
      .slice(0, 14)
      .map((x) =>
        pfRow(
          x.k,
          x.ms.toFixed(2) + (x.n > 1 ? ' <small>×' + x.n + '</small>' : ''),
          x.ms / bud,
          msColor(x.ms, 4, 1.5)
        )
      )
      .join('') +
    '</fieldset>';
  s +=
    '<fieldset><legend>GPU / drawing</legend>' +
    Math.round(W.draws) +
    ' draw calls · ' +
    (W.tris / 1000).toFixed(0) +
    'k triangles<br>' +
    W.res +
    ' px (scale ' +
    W.scale.toFixed(1) +
    ', dpr ' +
    W.dpr +
    ')' +
    (W.low ? ' · <b style="color:#fd6">low mode</b>' : '') +
    '<br>objects ' +
    W.scene.all +
    ' · meshes ' +
    W.scene.mesh +
    ' (visible ' +
    W.scene.vis +
    ')<br>on GPU: ' +
    W.geo +
    ' geometries · ' +
    W.tex +
    ' textures · ' +
    W.prog +
    ' shaders<br><small>' +
    (W.gpu || 'unknown GPU') +
    '</small></fieldset>';
  s +=
    '<fieldset><legend>Memory</legend>' +
    (h
      ? 'JS ' +
        h.used.toFixed(0) +
        ' / ' +
        h.limit.toFixed(0) +
        ' MB · ' +
        (h.trend >= 0 ? '+' : '') +
        h.trend.toFixed(1) +
        ' MB/min · GC ' +
        h.gcMin +
        '/min'
      : 'JS: not available in this browser (Chrome only)') +
    '<br>DOM ' +
    W.dom +
    ' nodes · damage numbers ' +
    W.pops +
    ' · cache ' +
    W.cache +
    '<br>' +
    pfKV(W.ent) +
    '</fieldset>';
  const n = W.net;
  s +=
    '<fieldset><legend>Network</legend>' +
    (n.role == 'solo'
      ? 'Solo (no network)'
      : n.role +
        ' · ping ' +
        n.rtt +
        ' ms · ↓ ' +
        n.inKB.toFixed(1) +
        ' KB/s (' +
        Math.round(n.inMsg) +
        ' msg) · ↑ ' +
        (DEV.prof ? n.outKB.toFixed(1) : '?') +
        ' KB/s (' +
        Math.round(n.outMsg) +
        ' msg)' +
        (n.buf.length ? '<br>queue per guest: ' + n.buf.map((b) => (b / 1024).toFixed(0) + ' KB').join(', ') : '')) +
    '</fieldset>';
  s +=
    '<fieldset><legend>Audio</legend>' +
    W.audio +
    ' active voices (max ' +
    (typeof AV_MAX != 'undefined' ? AV_MAX : '?') +
    ')</fieldset>';
  profEl.querySelector('#prof-b').innerHTML = s;
  pfSpark();
}
// Frame-time sparkline (last 240 frames); lines at 16.7 ms (60 fps) and 33 ms (30 fps).
function pfSpark() {
  const g = profCv.getContext('2d'),
    W = profCv.width,
    H = profCv.height,
    n = PF.hist.length,
    y = (ms) => H - Math.min(H, (ms / 50) * H);
  g.clearRect(0, 0, W, H);
  g.strokeStyle = '#ffffff22';
  for (const ms of [16.7, 33.3]) {
    g.beginPath();
    g.moveTo(0, y(ms));
    g.lineTo(W, y(ms));
    g.stroke();
  }
  for (let i = 0; i < n; i++) {
    const ms = PF.hist[(PF.hi + i) % n];
    if (!ms) {
      continue;
    }
    g.fillStyle = msColor(ms, 34, 18);
    const x = (i * W) / n;
    g.fillRect(x, y(ms), W / n + 0.5, H - y(ms));
  }
}

if (DEV.perf) {
  devPerfShow(true);
}
if (new URLSearchParams(location.search).get('prof') == '1') {
  addEventListener('load', () => profToggle(true));
}
