// Procedural noise and hand-painted shading helpers.
const hsh = (i, j) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function vnoise(x, y, per) {
  const i = Math.floor(x),
    j = Math.floor(y),
    fx = x - i,
    fy = y - j,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    w = (k) => (per ? ((k % per) + per) % per : k);
  const a = hsh(w(i), w(j)),
    b = hsh(w(i + 1), w(j)),
    c = hsh(w(i), w(j + 1)),
    d = hsh(w(i + 1), w(j + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, o = 4, per) => {
  let s = 0,
    a = 0.5,
    t = 0;
  for (let k = 0; k < o; k++) {
    s += vnoise(x, y, per) * a;
    t += a;
    x *= 2;
    y *= 2;
    if (per) {
      per *= 2;
    }
    a *= 0.5;
  }
  return s / t;
};
const _hsl = {};
function sat(c, k) {
  c.getHSL(_hsl);
  c.setHSL(_hsl.h, Math.min(1, _hsl.s * k), _hsl.l);
}
function rimMat(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <lights_lambert_vertex>',
      [
        '#include <lights_lambert_vertex>',
        '{',
        'float rr=1.-clamp(normalize(transformedNormal).z,0.,1.);',
        'vLightFront+=vec3(1.,.82,.55)*(.55*rr*rr*rr);',
        'vLightFront=vLightFront*.9+vec3(.05,.065,.11)*(1.-vLightFront);',
        '}',
      ].join('\n')
    );
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}
