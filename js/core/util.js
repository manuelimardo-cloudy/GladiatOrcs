// Shared helpers.
const $ = (i) => document.getElementById(i),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  rnd = (a, b) => a + Math.random() * (b - a),
  PI = Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function nearest(list, from, posOf, maxD = 1e9) {
  let best = null,
    bd = maxD;
  for (const o of list) {
    const p = posOf(o);
    if (!p) {
      continue;
    }
    const q = dist(p, from);
    if (q < bd) {
      bd = q;
      best = o;
    }
  }
  return best;
}
const posP = (pl) => (pl.down ? null : pl.p),
  posE = (e) => (e.dead || e.t.crate || (e.pvp && (e.pl.stl > 0 || e.pl.cube > 0)) ? null : e.g.position);
const txt = (el, v) => {
    if (el._t !== v) {
      el.textContent = el._t = v;
    }
  },
  css = (el, k, v) => {
    const c = '_' + k;
    if (el[c] !== v) {
      el.style[k] = el[c] = v;
    }
  };
