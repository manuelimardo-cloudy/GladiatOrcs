// Static arena scenery, baked into sector meshes.
const AR = 63;
const W = new THREE.Group(),
  TORCH = [];
const torch = (c, int, range, x, y, z) =>
  TORCH.push({ c: new THREE.Color(c).multiplyScalar(int / 1.3), range, p: V(x, y, z) });
const flame = (r, h, c, x, y, z) => W.add(CN(r, h, 5, 0, x, y, z, MB(c)));
function bakeWorld() {
  const buckets = new Map(),
    d = V();
  const tint = (v, n, c) => {
    sat(c, 0.8);
    c.multiplyScalar(0.78);
    if (n.y < 0.5 && v.y < 1.6) {
      c.multiplyScalar(0.7 + (0.3 * Math.max(0, v.y)) / 1.6);
    }
    let r = 1,
      g = 1,
      b = 1;
    for (const t of TORCH) {
      d.subVectors(t.p, v);
      const l = d.length();
      if (l >= t.range) {
        continue;
      }
      const k = Math.max(0, n.dot(d) / (l || 1)) * (1 - l / t.range);
      r += t.c.r * k;
      g += t.c.g * k;
      b += t.c.b * k;
    }
    c.r *= r;
    c.g *= g;
    c.b *= b;
  };
  W.updateMatrixWorld(true);
  W.traverse((m) => {
    if (!m.isMesh) {
      return;
    }
    const mat = m.material.isMeshBasicMaterial ? VB : VL,
      e = m.matrixWorld.elements,
      k = Math.floor(e[12] / 32) + ',' + Math.floor(e[14] / 32) + mat.uuid;
    let b = buckets.get(k);
    if (!b) {
      buckets.set(k, (b = { mat, parts: [] }));
    }
    b.parts.push([m, m.matrixWorld]);
  });
  for (const { mat, parts } of buckets.values()) {
    const m = new THREE.Mesh(merge(parts, mat === VL ? tint : null), mat);
    m.matrixAutoUpdate = false;
    m.castShadow = m.receiveShadow = true;
    S.add(m);
  }
}
function tileTex(N, paint) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const cx = cv.getContext('2d');
  paint(cx, N);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
  return t;
}
const wrapDraw = (N, x, y, r, fn) => {
  for (const ox of [-N, 0, N]) {
    for (const oy of [-N, 0, N]) {
      if (x + ox > -r && x + ox < N + r && y + oy > -r && y + oy < N + r) {
        fn(x + ox, y + oy);
      }
    }
  }
};
const gtex = tileTex(256, (cx, N) => {
  const im = cx.createImageData(N, N),
    d = im.data;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const n = fbm(x / 32, y / 32, 4, 8),
        f = fbm(x / 6, y / 6, 2, 43),
        v = 0.5 + n * 0.55 + (f - 0.5) * 0.26,
        i = (y * N + x) * 4;
      d[i] = Math.min(255, v * 255);
      d[i + 1] = Math.min(255, v * 244);
      d[i + 2] = Math.min(255, v * 222);
      d[i + 3] = 255;
    }
  }
  cx.putImageData(im, 0, 0);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * N,
      y = Math.random() * N,
      r = 1 + Math.random() * 2.6;
    wrapDraw(N, x, y, r + 2, (a, b) => {
      cx.fillStyle = 'rgba(60,40,20,.45)';
      cx.beginPath();
      cx.ellipse(a + 0.6, b + 0.9, r, r * 0.75, 0, 0, PI * 2);
      cx.fill();
      cx.fillStyle = 'rgba(255,240,210,.28)';
      cx.beginPath();
      cx.ellipse(a, b, r * 0.8, r * 0.6, 0, 0, PI * 2);
      cx.fill();
    });
  }
  cx.lineWidth = 1.6;
  cx.strokeStyle = 'rgba(8,4,2,.62)';
  for (let i = 0; i < 22; i++) {
    let x = Math.random() * N,
      y = Math.random() * N;
    const pts = [[x, y]];
    for (let j = 0; j < 5; j++) {
      x += rnd(-14, 14);
      y += rnd(-14, 14);
      pts.push([x, y]);
    }
    for (const ox of [-N, 0, N]) {
      for (const oy of [-N, 0, N]) {
        cx.beginPath();
        pts.forEach(([a, b], k) => (k ? cx.lineTo(a + ox, b + oy) : cx.moveTo(a + ox, b + oy)));
        cx.stroke();
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * N,
      y = Math.random() * N,
      r = 4 + Math.random() * 10;
    wrapDraw(N, x, y, r, (a, b) => {
      const g = cx.createRadialGradient(a, b, 0, a, b, r);
      g.addColorStop(0, 'rgba(0,0,0,.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g;
      cx.fillRect(a - r, b - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * N,
      y = Math.random() * N,
      l = 3 + Math.random() * 5,
      a0 = Math.random() * PI;
    wrapDraw(N, x, y, l + 2, (a, b) => {
      cx.strokeStyle = 'rgba(8,4,2,.5)';
      cx.lineWidth = 2.6;
      cx.lineCap = 'round';
      cx.beginPath();
      cx.moveTo(a - Math.cos(a0) * l, b - Math.sin(a0) * l + 0.8);
      cx.lineTo(a + Math.cos(a0) * l, b + Math.sin(a0) * l + 0.8);
      cx.stroke();
      cx.strokeStyle = 'rgba(205,195,165,.5)';
      cx.lineWidth = 1.7;
      cx.beginPath();
      cx.moveTo(a - Math.cos(a0) * l, b - Math.sin(a0) * l);
      cx.lineTo(a + Math.cos(a0) * l, b + Math.sin(a0) * l);
      cx.stroke();
    });
  }
});
gtex.repeat.set(26, 26);
function buildGround() {
  const SZ = (AR + 14) * 2,
    SEG = 110,
    G = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG);
  G.rotateX(-PI / 2);
  const p = G.attributes.position,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color(),
    k = new THREE.Color(),
    d = V(),
    up = V(0, 1, 0),
    v = V();
  const DIRT = new THREE.Color(0x5a4430),
    DARK = new THREE.Color(0x30241a),
    SAND = new THREE.Color(0x7a6448),
    DRY = new THREE.Color(0x4e4c2c),
    GRASS = new THREE.Color(0x34421f),
    FOREST = new THREE.Color(0x182210),
    MUD = new THREE.Color(0x201810),
    ASH = new THREE.Color(0x3c3a38),
    BLOOD = new THREE.Color(0x3a0c08);
  const near = (list, x, z, pad) => {
    let m = 1;
    for (const o of list) {
      const q = Math.hypot(x - o.x, z - o.z) - o.r;
      if (q < pad) {
        m = Math.min(m, Math.max(0, q) / pad);
      }
    }
    return m;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z),
      n1 = fbm(x * 0.045 + 7, z * 0.045 + 3, 4),
      n2 = fbm(x * 0.13, z * 0.13, 3),
      n3 = fbm(x * 0.02 - 5, z * 0.02 + 9, 2);
    c.copy(DIRT).lerp(DARK, Math.max(0, 0.55 - n2) * 1.6);
    c.lerp(SAND, Math.max(0, 1 - r / (AR * 0.5)) * 0.6 * (0.6 + n3 * 0.6));
    const gr = Math.min(1, Math.max(0, (n1 - 0.47) * 4.5 + (r / AR - 0.75) * 2.5));
    c.lerp(k.copy(DRY).lerp(GRASS, n2), gr * 0.85);
    if (r > AR - 1) {
      c.lerp(FOREST, Math.min(1, (r - AR + 1) / 4) * (0.75 + n2 * 0.25));
    }
    let ao = Math.min(near(nOB(x, z), x, z, 1.8), near(nWL(x, z), x, z, 1.1));
    if (Math.abs(r - AR) < 3) {
      ao = Math.min(ao, Math.abs(r - AR) / 3);
    }
    c.multiplyScalar(0.55 + 0.45 * ao);
    const wt = near(nWT(x, z), x, z, 1.4);
    if (wt < 1) {
      c.lerp(MUD, (1 - wt) * 0.7);
    }
    sat(c, 0.78);
    c.multiplyScalar(0.82);
    const ash = Math.max(0, fbm(x * 0.07 + 31, z * 0.07 - 17, 3) - 0.56) * 5,
      bl = Math.max(0, fbm(x * 0.16 - 9, z * 0.16 + 23, 3) - 0.64) * 5;
    c.lerp(ASH, Math.min(0.65, ash));
    c.lerp(BLOOD, Math.min(0.7, bl));
    c.multiplyScalar((0.93 + hsh(i, 7) * 0.14) * (0.72 + 0.5 * fbm(x * 0.9, z * 0.9, 2)));
    v.set(x, 0, z);
    let lr = 1,
      lg = 1,
      lb = 1;
    for (const t of TORCH) {
      d.subVectors(t.p, v);
      const l = d.length();
      if (l >= t.range) {
        continue;
      }
      const q = Math.max(0, up.dot(d) / (l || 1)) * (1 - l / t.range);
      lr += t.c.r * q;
      lg += t.c.g * q;
      lb += t.c.b * q;
    }
    col[i * 3] = c.r * lr;
    col[i * 3 + 1] = c.g * lg;
    col[i * 3 + 2] = c.b * lb;
  }
  G.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ map: gtex, vertexColors: true }));
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  S.add(m);
  for (let i = 0; i < 150; i++) {
    const a = rnd(0, PI * 2),
      rr = AR + rnd(2.2, 12),
      x = Math.cos(a) * rr,
      z = Math.sin(a) * rr;
    if (GATES.some(([gx, gz]) => Math.hypot(x - gx, z - gz) < 8)) {
      continue;
    }
    const s = rnd(0.8, 1.5),
      tc = [0x1a2a16, 0x22331b, 0x2a3a1e][i % 3];
    W.add(CY(0.18 * s, 0.26 * s, 1.2 * s, 5, 0x4a3020, x, 0.6 * s, z));
    for (let j = 0; j < 3; j++) {
      W.add(CN((1.5 - j * 0.38) * s, (1.6 - j * 0.2) * s, 7, tc, x, (1.3 + j * 1) * s, z));
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = rnd(0, PI * 2),
      rr = AR + rnd(2, 10),
      k2 = mesh(geo('Dodecahedron', rnd(0.6, 1.4), 0), 0x4a4540, Math.cos(a) * rr, 0.3, Math.sin(a) * rr);
    k2.rotation.set(rnd(0, 3), rnd(0, 3), 0);
    k2.scale.y = 0.6;
    W.add(k2);
  }
}
for (let i = 0; i < 150; i++) {
  const a = rnd(0, PI * 2),
    r = rnd(3, AR - 2),
    k = mesh(geo('Dodecahedron', rnd(0.15, 0.4), 0), 0x3c3630, Math.cos(a) * r, 0.12, Math.sin(a) * r);
  k.rotation.set(rnd(0, 3), rnd(0, 3), 0);
  W.add(k);
}
for (let i = 0; i < 260; i++) {
  const a = rnd(0, PI * 2),
    r = rnd(4, AR - 1.5),
    x = Math.cos(a) * r,
    z = Math.sin(a) * r;
  for (let j = 0; j < 3; j++) {
    const t = CN(0.07, 0.45, 3, i % 2 ? 0x5c5a2c : 0x3c4a22, x + rnd(-0.2, 0.2), 0.2, z + rnd(-0.2, 0.2));
    t.rotation.set(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3));
    t.scale.y = rnd(0.7, 1.4);
    W.add(t);
  }
}
function gateM(x, z, a, tx, tz) {
  const ry = -a - PI / 2,
    ix = -Math.cos(a),
    iz = -Math.sin(a),
    turned = (m, r = ry) => {
      m.rotation.y = r;
      W.add(m);
      return m;
    },
    ST = [0x7a746b, 0x686259, 0x8a8479],
    BONE = 0xcfc5a8;
  for (const s of [-1, 1]) {
    const px = x + tx * s * 3.4,
      pz = z + tz * s * 3.4;
    // Stone watchtower: plinth, mortared shaft, corbelled crown, merlons, spikes, burning brazier.
    turned(B(3, 1.1, 3, 0x3a3632, px, 0.55, pz));
    turned(B(2.2, 4.3, 2.2, ST[0], px, 3.2, pz));
    turned(B(2.8, 0.55, 2.8, ST[1], px, 5.6, pz));
    for (const yy of [1.8, 2.7, 3.6, 4.5]) {
      turned(B(2.26, 0.07, 2.26, 0x24211e, px, yy, pz));
    }
    for (const yy of [2.2, 3.1, 4.0]) {
      turned(B(0.07, 0.9, 2.26, 0x24211e, px + tx * s * 0.2, yy, pz + tz * s * 0.2));
    }
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        turned(
          B(
            0.65,
            0.85,
            0.65,
            ST[(cx + cz + 2) % 3],
            px + tx * cx * 1.1 + ix * cz * 1.1,
            6.3,
            pz + tz * cx * 1.1 + iz * cz * 1.1
          )
        );
      }
    }
    for (const cx of [-1, 1]) {
      W.add(CN(0.16, 1.5, 4, 0x2a2724, px + tx * cx * 1.1 + ix * 1.1, 7.4, pz + tz * cx * 1.1 + iz * 1.1));
    }
    W.add(
      CY(0.7, 0.45, 0.35, 7, 0x1e1a16, px, 6.3, pz),
      CN(0.5, 1.3, 5, 0, px, 7.2, pz, MB(0xff6a24)),
      CN(0.28, 0.9, 5, 0, px, 7.35, pz, MB(0xffc060))
    );
    torch(0xff6a24, 1.5, 17, px, 7, pz);
    // Hanging skull trophies on chains and a tattered banner.
    for (const o of [-0.55, 0.55]) {
      turned(B(0.04, 1, 0.04, 0x2a2724, px + ix * 1.2 + tx * o, 4.9, pz + iz * 1.2 + tz * o));
      W.add(SP(0.24, BONE, px + ix * 1.2 + tx * o, 4.2, pz + iz * 1.2 + tz * o, [1, 1.1, 1]));
    }
    turned(B(2.7, 3.6, 0.2, 0x3a2616, x + tx * s * 2.2 + ix * 1.2, 1.8, z + tz * s * 2.2 + iz * 1.2), ry + s * 1.1);
    for (let r = 0; r < 5; r++) {
      turned(
        B(0.12, 0.12, 2.3, 0x1c1410, x + tx * s * 2.2 + ix * 1.2, 0.5 + r * 0.7, z + tz * s * 2.2 + iz * 1.2),
        ry + s * 1.1
      ).rotation.x = 0;
    }
  }
  turned(B(8.6, 0.9, 1.6, 0x3a2616, x, 4.6, z));
  for (let i = -3; i <= 3; i++) {
    W.add(CN(0.15, 0.8, 4, 0x2a2724, x + tx * i * 1.2, 5.35, z + tz * i * 1.2));
  }
  turned(B(2.2, 1.8, 0.08, 0x5a1414, x + ix * 0.85, 3.5, z + iz * 0.85));
  for (const o of [-0.8, 0, 0.8]) {
    turned(B(0.4, 0.7, 0.06, 0x5a1414, x + tx * o + ix * 0.85, 2.35, z + tz * o + iz * 0.85));
  }
  W.add(
    SP(0.45, BONE, x + ix * 0.85, 4.9, z + iz * 0.85, [1, 1.1, 1.1]),
    SP(0.1, 0x0a0604, x + ix * 1.2 + tx * 0.16, 4.95, z + iz * 1.2 + tz * 0.16),
    SP(0.1, 0x0a0604, x + ix * 1.2 - tx * 0.16, 4.95, z + iz * 1.2 - tz * 0.16)
  );
  flame(0.35, 0.9, 0xff5a2a, x + ix * 1.2, 5.4, z + iz * 1.2);
  torch(0xff5a2a, 1.4, 18, x * 0.93, 5, z * 0.93);
}
for (let i = 0; i < 60; i++) {
  const a = (i / 60) * PI * 2,
    x = Math.cos(a) * AR,
    z = Math.sin(a) * AR,
    h = 4.4,
    tx = -Math.sin(a),
    tz = Math.cos(a);
  if (i % 15 == 0) {
    gateM(x, z, a, tx, tz);
    continue;
  }
  const wl = B(6.9, 1.3, 1.3, 0x403930, x, 0.65, z);
  wl.rotation.y = -a - PI / 2;
  W.add(wl);
  for (const of2 of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const lh = rnd(2.2, 3),
      lx = x + tx * of2 + Math.cos(a) * 0.25,
      lz = z + tz * of2 + Math.sin(a) * 0.25;
    W.add(
      CY(0.32, 0.36, lh, 6, [0x3e2c1c, 0x4a3622][((i + of2 * 2) | 0) & 1], lx, 1.3 + lh / 2, lz),
      CN(0.32, 0.9, 6, 0x2e2218, lx, 1.3 + lh + 0.4, lz)
    );
  }
  if (i % 10 == 0) {
    W.add(
      B(0.3, h, 0.3, 0x2e2018, x * 0.97, h / 2, z * 0.97),
      CY(0.62, 0.38, 0.5, 7, 0x1e1a16, x * 0.97, h + 0.1, z * 0.97),
      B(0.5, 0.08, 0.5, 0x4a4640, x * 0.97, h * 0.45, z * 0.97),
      SP(0.17, 0xcfc5a8, x * 0.97, h * 0.7, z * 0.97, [1, 1.1, 1])
    );
    flame(0.4, 1, 0xffa23a, x, h + 0.9, z);
    torch(0xff8a30, 1, 16, x * 0.9, h + 1.2, z * 0.9);
  }
}
