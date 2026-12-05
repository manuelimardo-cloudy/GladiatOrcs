// Visual effects engine: additive glows, spark streaks, ground decals, light pillars and bolts.
// Cosmetic only, real seconds. Only V_() emits to guests (see vfxplay.js).
const VFXC = { glows: 1600, streaks: 420, objs: 170 }; // pool caps: glow particles, spark streaks, short-lived meshes
// --- Soft glow particles (one draw call) ---
const GL = {
  n: 0,
  L: [],
  pos: new Float32Array(VFXC.glows * 3), // xyz per particle (GPU attribute)
  col: new Float32Array(VFXC.glows * 3), // rgb per particle
  size: new Float32Array(VFXC.glows), // point size per particle
  al: new Float32Array(VFXC.glows), // alpha per particle
  u: { uScale: { value: 50 } }, // shader uniform: pixels per world unit
};
{
  const g = new THREE.BufferGeometry(),
    att = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  att('position', GL.pos, 3);
  att('aColor', GL.col, 3);
  att('aSize', GL.size, 1);
  att('aAlpha', GL.al, 1);
  g.setDrawRange(0, 0);
  GL.g = g;
  const m = new THREE.ShaderMaterial({
    uniforms: GL.u,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader:
      [
        'uniform float uScale;',
        'attribute vec3 aColor;',
        'attribute float aSize;',
        'attribute float aAlpha;',
        'varying vec3 vC;',
        'varying float vA;',
        'void main(){',
        'vC=aColor;',
        'vA=aAlpha;',
        'gl_PointSize=aSize*uScale;',
        'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
        '}',
      ].join('\n'),
    fragmentShader:
      [
        'varying vec3 vC;',
        'varying float vA;',
        'void main(){',
        'float d=length(gl_PointCoord-.5)*2.;',
        'if(d>1.)discard;',
        'float h=1.-d;',
        'float a=vA*min(1.,h*h*1.8);',
        'gl_FragColor=vec4((vC*1.15+vec3(pow(h,5.))*.6)*a,a*.72);',
        '}',
      ].join('\n'),
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  S.add(pts);
}
const _vc = new THREE.Color();
function glow(x, y, z, c, o = {}) {
  if (GL.L.length >= VFXC.glows) {
    GL.L.shift();
  }
  const life = o.life || 0.4;
  GL.L.push({
    x,
    y,
    z,
    c,
    vx: o.vx || 0,
    vy: o.vy || 0,
    vz: o.vz || 0,
    g: o.grav || 0,
    drag: o.drag || 0,
    s: o.size || 0.4,
    grow: o.grow == null ? -0.7 : o.grow,
    a: o.alpha == null ? 0.85 : o.alpha,
    t: 0,
    life,
  });
}
function glowTick(dt) {
  let n = 0;
  const L = GL.L;
  for (const q of L) {
    q.t += dt;
    if (q.t >= q.life) {
      continue;
    }
    const k = q.t / q.life;
    if (q.drag) {
      const f = Math.max(0, 1 - q.drag * dt);
      q.vx *= f;
      q.vy *= f;
      q.vz *= f;
    }
    q.vy -= q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    if (q.y < 0.08) {
      q.y = 0.08;
      q.vy *= -0.3;
    }
    GL.pos[n * 3] = q.x;
    GL.pos[n * 3 + 1] = q.y;
    GL.pos[n * 3 + 2] = q.z;
    _vc.setHex(q.c);
    GL.col[n * 3] = _vc.r;
    GL.col[n * 3 + 1] = _vc.g;
    GL.col[n * 3 + 2] = _vc.b;
    GL.size[n] = Math.max(0.02, q.s * (1 + q.grow * k));
    GL.al[n] = q.a * Math.min(1, k * 8 + 0.3) * (1 - k * k);
    L[n++] = q;
  }
  L.length = n;
  GL.g.setDrawRange(0, n);
  if (n) {
    for (const a in GL.g.attributes) {
      GL.g.attributes[a].needsUpdate = true;
    }
  }
  GL.u.uScale.value = R.domElement.height / (cam.top - cam.bottom);
}
// --- Spark streaks stretched along their velocity ---
const STK = { L: [], o: new THREE.Object3D(), col: new THREE.Color() };
{
  const im = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false }),
    VFXC.streaks
  );
  im.setColorAt(0, STK.col);
  im.count = 0;
  im.frustumCulled = false;
  im.renderOrder = 6;
  S.add(im);
  STK.im = im;
}
function streak(x, y, z, c, vx, vy, vz, o = {}) {
  if (STK.L.length >= VFXC.streaks) {
    STK.L.shift();
  }
  STK.L.push({
    x,
    y,
    z,
    c,
    vx,
    vy,
    vz,
    g: o.grav == null ? 12 : o.grav,
    w: o.w || 0.055,
    len: o.len || 0.06,
    t: 0,
    life: o.life || 0.35,
  });
}
function streakTick(dt) {
  let n = 0;
  const L = STK.L,
    o = STK.o,
    im = STK.im;
  for (const q of L) {
    q.t += dt;
    if (q.t >= q.life) {
      continue;
    }
    q.vy -= q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    if (q.y < 0.08) {
      q.y = 0.08;
      q.vy *= -0.35;
      q.vx *= 0.6;
      q.vz *= 0.6;
    }
    const k = 1 - q.t / q.life,
      sp = Math.hypot(q.vx, q.vy, q.vz) || 1;
    o.position.set(q.x, q.y, q.z);
    o.lookAt(q.x + q.vx, q.y + q.vy, q.z + q.vz);
    o.scale.set(q.w * k, q.w * k, Math.max(q.w, sp * q.len * k));
    o.updateMatrix();
    im.setMatrixAt(n, o.matrix);
    im.setColorAt(n, STK.col.setHex(q.c));
    L[n++] = q;
  }
  L.length = n;
  im.count = n;
  if (n) {
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
  }
}
// --- Painted textures ---
// noMip: face-on-only textures (Sprites) skip mipmaps (-33% VRAM); ground decals keep them to avoid shimmer.
const noMip = (t) => ((t.generateMipmaps = false), (t.minFilter = THREE.LinearFilter), t);
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  draw(g, size / 2);
  return new THREE.CanvasTexture(c);
}
const radial = (g, R0, stops) => {
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, R0);
  for (const [k, a] of stops) {
    gr.addColorStop(k, 'rgba(255,255,255,' + a + ')');
  }
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, R0, 0, 7);
  g.fill();
};
const TEX = {
  wave: canvasTex(128, (g, r) =>
    radial(g, r, [
      [0, 0],
      [0.55, 0],
      [0.84, 0.35],
      [0.93, 1],
      [1, 0],
    ])
  ),
  glow: canvasTex(128, (g, r) =>
    radial(g, r, [
      [0, 0.9],
      [0.35, 0.45],
      [1, 0],
    ])
  ),
  rune: canvasTex(256, (g, r) => {
    radial(g, r, [
      [0, 0],
      [0.6, 0.05],
      [0.95, 0.2],
      [1, 0],
    ]);
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    for (const k of [0.93, 0.72]) {
      g.beginPath();
      g.arc(0, 0, r * k, 0, 7);
      g.stroke();
    }
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i * 4 * Math.PI) / 6;
      g.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
    }
    g.stroke();
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i * Math.PI) / 6);
      g.beginPath();
      g.moveTo(r * 0.76, -6);
      g.lineTo(r * 0.89, 0);
      g.lineTo(r * 0.76, 6);
      g.moveTo(r * 0.82, -7);
      g.lineTo(r * 0.82, 7);
      g.stroke();
      g.restore();
    }
  }),
  scorch: canvasTex(128, (g, r) => {
    radial(g, r * 0.8, [
      [0, 0.95],
      [0.6, 0.6],
      [1, 0],
    ]);
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 3;
    for (let i = 0; i < 11; i++) {
      let a = i * 0.57 + hsh(i, 3) * 0.4;
      g.beginPath();
      g.moveTo(0, 0);
      for (let k = 1; k <= 4; k++) {
        a += (hsh(i, k) - 0.5) * 0.6;
        g.lineTo(Math.cos(a) * r * k * 0.24, Math.sin(a) * r * k * 0.24);
      }
      g.stroke();
    }
  }),
  // Soft vertical beam: bright centre, feathered sides, fading upwards.
  beam: canvasTex(64, (g, r) => {
    for (let i = 0; i < r * 2; i++) {
      const u = (i + 0.5 - r) / r,
        side = Math.pow(Math.max(0, 1 - u * u), 1.6),
        gr = g.createLinearGradient(0, r, 0, -r);
      for (const [k, a] of [
        [0, 0],
        [0.2, 1],
        [0.45, 0.55],
        [1, 0],
      ]) {
        gr.addColorStop(k, 'rgba(255,255,255,' + (a * side).toFixed(3) + ')');
      }
      g.fillStyle = gr;
      g.fillRect(i - r, -r, 1, r * 2);
    }
  }),
};
// --- Short-lived meshes (decals, pillars, crescents, bolt segments) ---
const VOB = [];
function vobj(mesh0, life, upd) {
  if (VOB.length >= VFXC.objs) {
    const o = VOB.shift();
    kill(o.m);
  }
  S.add(mesh0);
  const o = { m: mesh0, t: 0, life, upd };
  VOB.push(o);
  upd(o, 0);
  return o;
}
// Normal (not additive) blending keeps hues true over the bright sand.
const tintMat = (c, map, extra) =>
  own(
    new THREE.MeshBasicMaterial({ color: c, map: map || null, transparent: true, depthWrite: false, side: 2, ...extra })
  );
// Ground decal of radius r. kind: wave|glow|rune|scorch|crack|splat. o: from (start scale), spin (rad/s),
// follow.
function decal(kind, x, z, r, c, o = {}) {
  const dark = kind == 'scorch' || kind == 'crack' || kind == 'splat',
    m = flat(geo('Plane', 2, 2), tintMat(c, TEX[kind]), x, dark ? 0.045 : 0.13, z),
    from = o.from == null ? 1 : o.from,
    al = o.alpha == null ? 0.8 : o.alpha,
    spin = o.spin || 0;
  m.renderOrder = dark ? 1 : 2;
  return vobj(m, o.life || 0.5, (q, k) => {
    if (o.follow) {
      m.position.x = o.follow.x;
      m.position.z = o.follow.z;
    }
    const e = 1 - (1 - k) * (1 - k) * (1 - k),
      s = r * (from + (1 - from) * e);
    m.scale.set(s, s, 1);
    m.rotation.z = spin * q.t;
    m.material.opacity =
      al * (dark ? Math.min(1, (1 - k) * 2.5) : Math.min(1, (1 - k) * 1.8) * Math.min(1, k * 10 + 0.25));
  });
}
// Column of light.
function pillar(x, z, c, o = {}) {
  const r = o.r || 0.9,
    h = o.h || 5,
    al = o.alpha == null ? 0.85 : o.alpha,
    m = new THREE.Mesh(geo('Plane', 1, 1), tintMat(c, TEX.beam));
  m.renderOrder = 5;
  m.rotation.y = PI / 4;
  return vobj(m, o.life || 0.7, (q, k) => {
    const f = o.follow || { x, z },
      w = r * (1 - k * 0.55),
      hh = h * Math.min(1, k * 6 + 0.15);
    m.position.set(f.x, hh / 2, f.z);
    m.scale.set(w * 2.6, hh, 1);
    m.material.opacity = al * (1 - k * k);
  });
}
// Crescent sweep of a melee swing, fading from the trailing end to the leading edge.
function crescentGeo(ar) {
  return memo('cres' + ar.toFixed(2), () => {
    const n = 24,
      pos = [],
      col = [],
      idx = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = -ar / 2 + ar * u,
        w = 0.12 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)),
        b = Math.pow(u, 1.6);
      for (const [rad, l] of [
        [1 - w, 0],
        [1 - w * 0.28, b],
        [1, b * 0.35],
      ]) {
        pos.push(Math.sin(a) * rad, 0, Math.cos(a) * rad);
        const s = 0.75 + 0.25 * l;
        col.push(s, s, s, l);
      }
      if (i < n) {
        const p = i * 3;
        for (const j of [0, 1]) {
          idx.push(p + j, p + j + 3, p + j + 1, p + j + 1, p + j + 3, p + j + 4);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    return g;
  });
}
function crescent(pos, ang, arc, rng, c, o = {}) {
  const ar = Math.min(Math.PI * 1.9, (arc * Math.PI) / 180),
    m = new THREE.Mesh(crescentGeo(ar), tintMat(c, null, { vertexColors: true })),
    y = o.y || 1,
    dir = o.dir || 1;
  m.renderOrder = 5;
  m.scale.set(rng * dir, 1, rng);
  return vobj(m, o.life || 0.24, (q, k) => {
    const f = o.fixed || pos;
    m.position.set(f.x, y, f.z);
    m.rotation.y = ang + (k - 0.45) * ar * 0.55 * dir;
    m.material.opacity = (o.alpha || 1) * (1 - k * k);
  });
}
// Jagged lightning between two points.
function bolt(ax, ay, az, bx, by, bz, c, o = {}) {
  const n = o.n || 7,
    j = o.jit == null ? 0.35 : o.jit,
    w = o.w || 0.07;
  let px = ax,
    py = ay,
    pz = az;
  for (let i = 1; i <= n; i++) {
    const u = i / n,
      e = i == n ? 0 : j,
      x = ax + (bx - ax) * u + rnd(-e, e),
      y = ay + (by - ay) * u + rnd(-e, e),
      z = az + (bz - az) * u + rnd(-e, e),
      m = new THREE.Mesh(geo('Box', 1, 1, 1), tintMat(c));
    m.position.set((px + x) / 2, (py + y) / 2, (pz + z) / 2);
    m.lookAt(x, y, z);
    const len = Math.hypot(x - px, y - py, z - pz);
    vobj(m, o.life || 0.18, (q, k) => {
      m.scale.set(w * (1 - k), w * (1 - k), len);
      m.material.opacity = 1 - k * k;
    });
    px = x;
    py = y;
    pz = z;
  }
}
function objTick(dt) {
  for (let i = VOB.length - 1; i >= 0; i--) {
    const o = VOB[i];
    o.t += dt;
    if (o.t >= o.life) {
      kill(o.m);
      VOB.splice(i, 1);
    } else {
      o.upd(o, o.t / o.life);
    }
  }
}
// --- Emitters ---
// Sparks flying out in every direction from a point.
function spray(x, y, z, c, n, sp = 7, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      v = rnd(0.35, 1) * sp,
      up = rnd(o.lo == null ? 0.1 : o.lo, o.hi == null ? 0.9 : o.hi) * sp;
    streak(x, y, z, c, Math.cos(a) * v, up, Math.sin(a) * v, o);
  }
}
// Motes rising inside a circle.
function rise(x, z, r, c, n, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      d = r * Math.sqrt(Math.random());
    glow(x + Math.cos(a) * d, rnd(0.1, o.y || 0.8), z + Math.sin(a) * d, c, {
      vy: rnd(0.8, 2.6) * (o.v || 1),
      size: rnd(0.18, 0.42) * (o.s || 1),
      life: rnd(0.5, 1.1),
      grow: -0.8,
    });
  }
}
// Motes pulled into a point.
function implode(p, c, n = 18, r = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      d = r * rnd(0.7, 1.2),
      y = rnd(0.2, 2),
      life = rnd(0.3, 0.5);
    glow(p.x + Math.cos(a) * d, y, p.z + Math.sin(a) * d, c, {
      vx: (-Math.cos(a) * d) / life,
      vz: (-Math.sin(a) * d) / life,
      vy: (1.1 - y) / life,
      size: rnd(0.2, 0.4),
      life,
      grow: -0.4,
    });
  }
}
// Dark or tinted smoke puffs.
function puff(x, z, r, c, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      d = r * Math.sqrt(Math.random());
    BITS.add(
      particle(x + Math.cos(a) * d, rnd(0.15, 0.5), z + Math.sin(a) * d, c, {
        vx: (Math.cos(a) * rnd(0.5, 2)) / TS,
        vy: rnd(0.3, 1.4) / TS,
        vz: (Math.sin(a) * rnd(0.5, 2)) / TS,
        grav: 0,
        size: rnd(0.14, 0.3),
        life: 0.8,
        life0: 0.8,
        fade: 1.4 / TS,
        spin: 3 / TS,
      })
    );
  }
}
// Camera kick for the local player when something big happens close by.
function quake(x, z, a = 0.2) {
  if (LP && Math.hypot(LP.p.x - x, LP.p.z - z) < 14) {
    shk = Math.max(shk, a);
  }
}
// Explosion: flash, shockwave, embers and a burnt mark.
function explosion(x, z, r, c1, c2) {
  glow(x, 1, z, c1, { size: r * 2.4, life: 0.3, grow: 0.4, alpha: 0.9 });
  glow(x, 1, z, 0xffffff, { size: r, life: 0.14, grow: 0.8 });
  decal('wave', x, z, r * 1.15, c2, { from: 0.15, life: 0.45, alpha: 1 });
  decal('glow', x, z, r * 1.2, c1, { life: 0.6, alpha: 0.7 });
  spray(x, 0.8, z, c2, Math.round(10 + r * 5), 5 + r * 2, { life: 0.5, len: 0.07, w: 0.07 });
  for (let i = 0; i < r * 10; i++) {
    const a = rnd(0, PI * 2),
      v = rnd(1, r * 3);
    glow(x, rnd(0.4, 1.2), z, i % 2 ? c1 : c2, {
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: rnd(0.5, 4),
      drag: 3,
      size: rnd(0.35, 0.8),
      life: rnd(0.3, 0.7),
    });
  }
}
// Generic upgrades of the primitives every attack already uses (see ring/burst in effects.js).
function shockFx(x, z, r, c) {
  const rr = Math.min(r, 16);
  decal('wave', x, z, rr * 1.08, c, { from: 0.2, life: 0.42, alpha: 0.9 });
  decal('glow', x, z, rr, c, { life: 0.3, from: 0.5, alpha: 0.28 });
  const n = Math.min(26, Math.round(rr * 3.5));
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      v = rr * rnd(1.6, 2.6);
    streak(
      x + Math.cos(a) * rr * 0.3,
      0.25,
      z + Math.sin(a) * rr * 0.3,
      c,
      Math.cos(a) * v,
      rnd(0, 2),
      Math.sin(a) * v,
      { life: 0.28, grav: 4, len: 0.04, w: 0.045 }
    );
  }
}
function burstFx(x, z, c, n) {
  const k = Math.min(1, n / 20);
  glow(x, 1, z, c, { size: 0.7 + k * 1.4, life: 0.18 + k * 0.15, grow: 0.5, alpha: 0.75 });
  for (let i = 0; i < Math.min(14, Math.ceil(n * 0.7)); i++) {
    const a = rnd(0, PI * 2),
      v = rnd(3, 8);
    streak(x, 1, z, c, Math.cos(a) * v, rnd(1, 6), Math.sin(a) * v, { life: rnd(0.18, 0.4) });
  }
}
function vfxStep(dt) {
  glowTick(dt);
  streakTick(dt);
  objTick(dt);
}
function vfxClear() {
  for (const o of VOB) {
    kill(o.m);
  }
  VOB.length = 0;
  GL.L.length = 0;
  GL.g.setDrawRange(0, 0);
  STK.L.length = 0;
  STK.im.count = 0;
  vfxForget();
}
