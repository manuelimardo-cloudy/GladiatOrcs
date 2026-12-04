// Renderer, scene, camera, view culling and adaptive quality.
const R = new THREE.WebGLRenderer({ antialias: true, stencil: false, powerPreference: 'high-performance' });
const BASE_DPR = Math.min(devicePixelRatio || 1, 1.5);
R.setPixelRatio(BASE_DPR);
document.body.prepend(R.domElement);
const S = new THREE.Scene();
S.background = new THREE.Color(0x07070a);
S.fog = new THREE.Fog(0x07070a, 42, 105);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
let dirty = true;
function rs() {
  const w = innerWidth,
    h = innerHeight,
    a = w / h,
    hh = a < 1 ? 9 / a : 9;
  R.setSize(w, h);
  cam.left = -hh * a;
  cam.right = hh * a;
  cam.top = hh;
  cam.bottom = -hh;
  cam.updateProjectionMatrix();
  dirty = true;
}
addEventListener('resize', rs);
rs();
// View frustum, refreshed once per frame after the camera moves (see view()). onScreen(p,r): sphere of radius r at p visible?
const FRU = new THREE.Frustum(),
  _fm = new THREE.Matrix4(),
  _fs = new THREE.Sphere();
function camCull() {
  cam.updateMatrixWorld();
  _fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  FRU.setFromProjectionMatrix(_fm);
}
const onScreen = (p, r = 2) => {
  _fs.center.set(p.x, (p.y || 0) + 1, p.z);
  _fs.radius = r;
  return FRU.intersectsSphere(_fs);
};
// Hidden groups skip their (and their children's) matrix updates and catch up when visible again.
const _umw = THREE.Object3D.prototype.updateMatrixWorld;
function cullable(g) {
  g.updateMatrixWorld = function (f) {
    if (this.visible) {
      _umw.call(this, f);
    }
  };
  return g;
}
// Adaptive quality ladder (QI = current step, 0 = best). Shed in order: AO, full-rate shadows, bloom, resolution (1 -> .6),
// then LOWFX (blob shadows, no outline/post, thinner particles, embers and damage numbers).
// Step fields: sh shadow tier (2 = 1024 map every frame, 1 = 512 every 2nd frame, 0 = off), ao, bl bloom, ed outlines,
// po post pipeline on, res resolution scale. QUAL.force: null = automatic, true = lowest step, false = best step.
const QUAL = { force: null };
const QLAD = [
    { sh: 2, ao: 1, bl: 1, ed: 1, po: 1, res: 1 },
    { sh: 2, ao: 0, bl: 1, ed: 1, po: 1, res: 1 },
    { sh: 1, ao: 0, bl: 1, ed: 1, po: 1, res: 1 },
    { sh: 1, ao: 0, bl: 0, ed: 1, po: 1, res: 1 },
    { sh: 1, ao: 0, bl: 0, ed: 1, po: 1, res: 0.9 },
    { sh: 1, ao: 0, bl: 0, ed: 1, po: 1, res: 0.8 },
    { sh: 1, ao: 0, bl: 0, ed: 1, po: 1, res: 0.7 },
    { sh: 1, ao: 0, bl: 0, ed: 1, po: 1, res: 0.6 },
    { sh: 0, ao: 0, bl: 0, ed: 0, po: 0, res: 0.6 },
  ],
  QLAST = QLAD.length - 1;
let resScale = 1,
  fpsT = 0,
  fpsN = 0,
  fpsGood = 0,
  LOWFX = false;
// Starting step from the hardware (software GL, touch, low RAM/cores, integrated GPU); the last settled step wins.
const GPU = (() => {
  try {
    const gl = R.getContext(),
      x = gl.getExtension('WEBGL_debug_renderer_info');
    return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch (e) {
    return '';
  }
})();
const QKEY = GPU + '|' + BASE_DPR;
let QI = (() => {
  if (/swiftshader|llvmpipe|software|basic render/i.test(GPU)) {
    return 6;
  }
  let w = 0;
  try {
    if (matchMedia('(pointer:coarse)').matches) {
      w += 2;
    }
  } catch (e) {}
  if (navigator.deviceMemory && navigator.deviceMemory <= 4) {
    w++;
  }
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) {
    w++;
  }
  if (/Intel.*(HD|UHD|Iris)|Mali|Adreno|PowerVR|Videocore/i.test(GPU)) {
    w++;
  }
  let q = w >= 3 ? 3 : w;
  try {
    const v = JSON.parse(localStorage.getItem('gcs_q') || 'null');
    if (v && v.k === QKEY && v.q >= 0 && v.q < QLAST) {
      q = v.q;
    }
  } catch (e) {}
  return q;
})();
// Applies the current step: resolution, LOWFX, post-processing and shadows. Safe to call on every step change.
function applyQ() {
  const q = QLAD[QI],
    low = QI === QLAST;
  if (q.res !== resScale) {
    resScale = q.res;
    R.setPixelRatio(BASE_DPR * resScale);
  }
  if (low !== LOWFX) {
    LOWFX = low;
    if (typeof EM != 'undefined') {
      EM.visible = !low;
    }
  }
  POST.cfg(q);
  setShadowTier(q.sh);
  if (QUAL.force == null) {
    try {
      localStorage.setItem('gcs_q', JSON.stringify({ k: QKEY, q: Math.min(QI, QLAST - 1) }));
    } catch (e) {}
  }
}
// Dev panel: null = auto, true = lowest quality, false = best quality.
function qualForce(f) {
  QUAL.force = f;
  if (f === true) {
    QI = QLAST;
  } else if (f === false) {
    QI = 0;
  }
  applyQ();
}
// refMs: fastest average frame time seen so far = the display refresh (8.3 ms on 120 Hz); the frame budget follows it,
// so a 120 Hz screen sheds quality well before 45 fps while a 60 Hz one keeps a ~22 ms budget.
// A step just climbed back to and failed is blocked for a growing time (QHOLD) so quality doesn't oscillate (hitches).
let refMs = 33;
const QHOLD = [],
  QHN = [];
function autoRes(ms) {
  if (ms > 250) {
    return;
  }
  fpsT += ms;
  if (++fpsN < 30) {
    return;
  }
  const avg = fpsT / fpsN;
  fpsT = fpsN = 0;
  refMs = Math.max(6, Math.min(refMs, avg));
  const budget = Math.min(22, refMs * 1.4);
  fpsGood = avg < refMs * 1.15 ? fpsGood + 1 : 0;
  if (QUAL.force != null) {
    return;
  }
  let n = QI;
  const now = performance.now();
  if (avg > budget && QI < QLAST && (QI < QLAST - 1 || avg > 22)) {
    n = QI + 1;
    QHN[QI] = Math.min(8, (QHN[QI] || 0) + 1);
    QHOLD[QI] = now + 15000 * 2 ** QHN[QI];
  } else if (fpsGood >= 6 && QI > 0 && !(QHOLD[QI - 1] > now)) {
    n = QI - 1;
  }
  if (n !== QI) {
    QI = n;
    fpsGood = 0;
    applyQ();
  }
}
S.add(new THREE.HemisphereLight(0x8d9bb8, 0x2e2218, 0.56));
// Sun + shadows. The shadow frustum is a fixed-size window following the camera, snapped to shadow-map texels (no shimmer).
// GFX.shadow: 0 = off (blob shadows only), 1 = 512 map every 2nd frame, 2 = 1024 map every frame. GFX.* come from ?fx=
// (0 = all off, or a list like shadows,bloom).
const FXQ = new URLSearchParams(location.search).get('fx'),
  FXON = (k) => FXQ == null || (FXQ !== '0' && (FXQ === '' || FXQ.split(',').includes(k)));
const SUN_DIR = new THREE.Vector3(-6, 15, 12).normalize(),
  SUN_D = 30,
  SH_R = 18;
const sun = new THREE.DirectionalLight(0xe8b878, 1.15);
sun.position.copy(SUN_DIR).multiplyScalar(SUN_D);
S.add(sun, sun.target);
{
  const c = sun.shadow.camera;
  c.left = c.bottom = -SH_R;
  c.right = c.top = SH_R;
  c.near = 2;
  c.far = SUN_D + 24;
  c.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.autoUpdate = false;
  sun.shadow.mapSize.set(1024, 1024);
}
R.shadowMap.enabled = FXON('shadows');
R.shadowMap.type = THREE.PCFShadowMap;
const GFX = { shadow: 2, shN: 0 };
const _sr = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize(),
  _su = new THREE.Vector3().crossVectors(SUN_DIR, _sr);
function setShadowTier(t) {
  if (!R.shadowMap.enabled) {
    t = 0;
  }
  if (t === GFX.shadow && sun.shadow.map) {
    return;
  }
  const was = GFX.shadow;
  GFX.shadow = t;
  sun.castShadow = t > 0;
  if (t > 0) {
    const sz = t == 2 ? 1024 : 512;
    if (sun.shadow.mapSize.x !== sz) {
      sun.shadow.mapSize.set(sz, sz);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
  }
  SHADOW_MAT.visible = t == 0;
  GFX.shN = 0;
}
// Once per frame before rendering: re-centres the shadow window on the camera focus and schedules a shadow-map refresh.
function sunUpdate(f) {
  if (!GFX.shadow) {
    return;
  }
  if (GFX.shadow == 1 && GFX.shN++ & 1) {
    return;
  }
  const tx = (2 * SH_R) / sun.shadow.mapSize.x,
    x = Math.round(f.dot(_sr) / tx) * tx,
    y = Math.round(f.dot(_su) / tx) * tx,
    dx = f.dot(_sr) - x,
    dy = f.dot(_su) - y;
  sun.target.position.copy(f).addScaledVector(_sr, -dx).addScaledVector(_su, -dy);
  sun.target.position.y = 0;
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, SUN_D);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
  sun.shadow.needsUpdate = true;
}
