// Market village between waves (Warcraft 3 style): cobblestone plaza, five shops on an arc, fountain, palisade, pines.
// Layout is in screen coordinates (u = right, v = up as seen by the isometric camera), converted with mktW.
const MKT_R = 15.2,
  MKT_FLAMES = [],
  MKT_ANIM = [];
const mktFlame = (r, h, c, x, y, z, parent = S) => {
  const m = CN(r, h, 6, 0, x, y, z, MB(c));
  m.add(CN(r * 0.55, h * 0.7, 5, 0, 0, -h * 0.08, 0, MB(0xffe890)));
  parent.add(m);
  MKT_FLAMES.push(m);
  return m;
};
const pole = (r, c, x, y, z, h, seg = 6) => CY(r, r, h, seg, c, x, y, z);
const turn = (m, x = 0, y = 0, z = 0) => (m.rotation.set(x, y, z), m);

// ---------- Painted ground ----------
function mktGround() {
  const HALF = 26,
    N = 2048,
    s = N / (HALF * 2),
    px = (x) => (x + HALF) * s;
  const tex = tileTex(N, (cx) => {
    const dot = (x, z, rx, rz, c, a = 0) => {
      cx.fillStyle = c;
      cx.beginPath();
      cx.ellipse(px(x), px(z), rx * s, rz * s, a, 0, PI * 2);
      cx.fill();
    };
    const glow = (x, z, r, c0, c1) => {
      const g = cx.createRadialGradient(px(x), px(z), 0, px(x), px(z), r * s);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      cx.fillStyle = g;
      cx.fillRect(px(x - r), px(z - r), r * 2 * s, r * 2 * s);
    };
    cx.fillStyle = '#3f5a24';
    cx.fillRect(0, 0, N, N);
    // Grass blotches and blades.
    for (let i = 0; i < 1400; i++) {
      dot(
        rnd(-HALF, HALF),
        rnd(-HALF, HALF),
        rnd(0.2, 1.1),
        rnd(0.2, 0.9),
        ['rgba(100,134,42,.35)', 'rgba(40,66,22,.4)', 'rgba(140,150,60,.22)'][i % 3],
        rnd(0, 3)
      );
    }
    cx.lineWidth = 2;
    for (let i = 0; i < 7000; i++) {
      const x = px(rnd(-HALF, HALF)),
        y = px(rnd(-HALF, HALF));
      cx.strokeStyle = i % 2 ? 'rgba(155,180,70,.6)' : 'rgba(35,55,18,.6)';
      cx.beginPath();
      cx.moveTo(x, y);
      cx.lineTo(x + rnd(-4, 4), y - rnd(5, 11));
      cx.stroke();
    }
    // Beaten earth under the plaza, with a ragged edge.
    glow(0, 0, 18.5, 'rgba(122,84,48,1)', 'rgba(122,84,48,0)');
    dot(0, 0, 14.6, 14.6, '#76512f');
    for (let i = 0; i < 360; i++) {
      const a = rnd(0, PI * 2),
        r = rnd(13.6, 15.8);
      dot(Math.cos(a) * r, Math.sin(a) * r, rnd(0.2, 0.8), rnd(0.2, 0.6), i % 3 ? '#76512f' : '#8a6238', rnd(0, 3));
    }
    for (let i = 0; i < 2600; i++) {
      const a = rnd(0, PI * 2),
        r = Math.sqrt(Math.random()) * 14.5;
      dot(
        Math.cos(a) * r,
        Math.sin(a) * r,
        rnd(0.04, 0.14),
        rnd(0.03, 0.1),
        i % 2 ? 'rgba(50,30,14,.45)' : 'rgba(190,150,100,.4)',
        rnd(0, 3)
      );
    }
    // Cobblestones: mortar shadow, stone and top highlight.
    const stone = (x, z, r, a) => {
      const l = rnd(-14, 14) | 0,
        w = rnd(-6, 10) | 0,
        rz = r * rnd(0.68, 0.88);
      dot(x + 0.05, z + 0.08, r * 1.08, rz * 1.12, 'rgba(30,20,12,.7)', a);
      dot(x, z, r, rz, 'rgb(' + (128 + l + w) + ',' + (117 + l) + ',' + (100 + l - w) + ')', a);
      dot(x - r * 0.16, z - rz * 0.22, r * 0.62, rz * 0.46, 'rgba(235,220,185,.22)', a);
    };
    const disc = (ox, oz, R) => {
      for (let r = 0.34; r < R; r += 0.52) {
        const n = Math.floor((PI * 2 * r) / 0.58);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * PI * 2 + r * 2;
          stone(
            ox + Math.cos(a) * r + rnd(-0.05, 0.05),
            oz + Math.sin(a) * r + rnd(-0.05, 0.05),
            rnd(0.23, 0.29),
            a + PI / 2
          );
        }
      }
    };
    for (const p of MKT_POS) {
      const len = Math.hypot(p.x, p.z),
        dx = p.x / len,
        dz = p.z / len;
      for (let d = 3.8; d < len - 1.5; d += 0.46) {
        for (let k = -2; k <= 2; k++) {
          const j = k * 0.5 + (((d / 0.46) | 0) % 2) * 0.22;
          stone(
            (p.x / len) * d - dz * j + rnd(-0.06, 0.06),
            dz * d + dx * j + rnd(-0.06, 0.06),
            rnd(0.21, 0.28),
            Math.atan2(dz, dx) + rnd(-0.2, 0.2)
          );
        }
      }
      disc(p.x, p.z, 3.1);
    }
    disc(0, 0, 4.6);
    // Central mosaic: gold rings and a five-pointed star aimed at the shops.
    const ring = (r, w, c) => {
      cx.strokeStyle = c;
      cx.lineWidth = w * s;
      cx.beginPath();
      cx.arc(px(0), px(0), r * s, 0, PI * 2);
      cx.stroke();
    };
    dot(0, 0, 2.9, 2.9, '#4a2620');
    ring(2.9, 0.3, '#2a1a10');
    ring(2.9, 0.16, '#c9a24a');
    ring(2.35, 0.07, '#c9a24a');
    const a0 = Math.atan2(MKT_POS[2].z, MKT_POS[2].x);
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k * PI * 2) / 5,
        P_ = (r, b) => [px(Math.cos(a + b) * r), px(Math.sin(a + b) * r)];
      for (const [side, c] of [
        [-1, '#e6c470'],
        [1, '#8a6a2a'],
      ]) {
        cx.fillStyle = c;
        cx.beginPath();
        cx.moveTo(...P_(0, 0));
        cx.lineTo(...P_(2.3, 0));
        cx.lineTo(...P_(0.85, (side * PI) / 5));
        cx.closePath();
        cx.fill();
      }
    }
    dot(0, 0, 0.5, 0.5, '#c9a24a');
    dot(0, 0, 0.32, 0.32, '#8a2a1e');
    // Colored magic circle in front of every shop and warm pools of lantern light.
    MKT_POS.forEach((p, i) => {
      const c = new THREE.Color(MKT_C[i]),
        rgb = [c.r, c.g, c.b].map((v) => (v * 255) | 0).join(',');
      glow(p.x, p.z, 4.4, 'rgba(' + rgb + ',.42)', 'rgba(' + rgb + ',0)');
    });
    for (const [x, z] of MKT_LAMPS) {
      glow(x, z, 3.6, 'rgba(255,176,70,.5)', 'rgba(255,150,40,0)');
    }
    // Darkened edges.
    const v = cx.createRadialGradient(N / 2, N / 2, 13 * s, N / 2, N / 2, HALF * s);
    v.addColorStop(0, 'rgba(8,14,6,0)');
    v.addColorStop(1, 'rgba(8,14,6,.75)');
    cx.fillStyle = v;
    cx.fillRect(0, 0, N, N);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshLambertMaterial({ map: tex }));
  m.rotation.x = -PI / 2;
  m.position.set(MX, 0, 0);
  S.add(m);
  S.add(flat(geo('Plane', 90, 90), M(0x1c2a12), MX, -0.05, 0));
}

// ---------- Props ----------
function barrel(g, x, z, s = 1) {
  g.add(
    CY(0.3 * s, 0.3 * s, 0.8 * s, 9, 0x7a4e28, x, 0.4 * s, z),
    CY(0.36 * s, 0.36 * s, 0.3 * s, 9, 0x865830, x, 0.4 * s, z)
  );
  for (const y of [0.12, 0.4, 0.68]) {
    g.add(CY(0.37 * s, 0.37 * s, 0.06 * s, 9, 0x3a3a40, x, y * s, z));
  }
}
function crate(g, x, z, s = 0.7, y = 0, ry = 0.2) {
  const c = new THREE.Group();
  c.position.set(x, y, z);
  c.rotation.y = ry;
  c.add(B(s, s, s, 0x8a6034, 0, s / 2, 0));
  for (const k of [-1, 1]) {
    c.add(
      B(s * 1.04, s * 0.12, s * 1.04, 0x5a3a1e, 0, s / 2 + k * s * 0.44, 0),
      B(s * 0.12, s * 1.02, s * 1.04, 0x5a3a1e, k * s * 0.44, s / 2, 0)
    );
  }
  g.add(c);
}
function sack(g, x, z, c = 0xb09860) {
  g.add(
    SP(0.34, c, x, 0.28, z, [1, 0.95, 0.9]),
    CY(0.08, 0.14, 0.18, 7, c, x, 0.62, z),
    CY(0.1, 0.1, 0.05, 7, 0x5a3a20, x, 0.57, z)
  );
}
function bottle(g, x, y, z, c, s = 1) {
  g.add(
    mesh(geo('Sphere', 0.13 * s, 7, 5), 0, x, y + 0.13 * s, z, MB(c)),
    CY(0.04 * s, 0.05 * s, 0.13 * s, 6, 0xd8f0ff, x, y + 0.3 * s, z),
    CY(0.055 * s, 0.055 * s, 0.06 * s, 6, 0x7a4a24, x, y + 0.39 * s, z)
  );
}
function sword(g, x, y, z, tilt = 0) {
  const s = new THREE.Group();
  s.position.set(x, y, z);
  s.rotation.z = tilt;
  s.add(
    B(0.13, 1.05, 0.04, 0xdce2ec, 0, 0.2, 0),
    turn(CN(0.09, 0.2, 4, 0xeef2f8, 0, 0.82, 0), 0, PI / 4),
    B(0.4, 0.08, 0.09, 0xc9a24a, 0, -0.34, 0),
    pole(0.045, 0x4a2a18, 0, -0.52, 0, 0.3),
    SP(0.07, 0xc9a24a, 0, -0.7, 0)
  );
  g.add(s);
}
function axe(g, x, y, z, tilt = 0) {
  const s = new THREE.Group();
  s.position.set(x, y, z);
  s.rotation.z = tilt;
  s.add(pole(0.05, 0x6a4224, 0, 0, 0, 1.5), CN(0.07, 0.2, 5, 0x8c8f96, 0, 0.85, 0));
  for (const k of [-1, 1]) {
    s.add(ARC(0.4, 0.07, k > 0 ? PI * 0.2 : PI * 1.2, PI * 0.6, 0xc8ccd6, 0, 0.5, 0, null, [PI / 2, 0, 0]));
  }
  g.add(s);
}
function shield(g, x, y, z, c, r = 0.45) {
  g.add(
    turn(CY(r, r, 0.1, 10, 0xc9a24a, x, y, z), PI / 2),
    turn(CY(r * 0.82, r * 0.82, 0.14, 10, c, x, y, z), PI / 2),
    B(r * 0.16, r * 1.5, 0.05, 0xe8d8a0, x, y, z + 0.08),
    B(r * 1.3, r * 0.16, 0.05, 0xe8d8a0, x, y + r * 0.12, z + 0.08),
    SP(r * 0.2, 0x9a9ea8, x, y + r * 0.12, z + 0.11)
  );
}
function mktBoot(g, x, y, z, c, s = 1, ry = 0) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  b.rotation.y = ry;
  b.scale.setScalar(s);
  b.add(
    CY(0.14, 0.12, 0.4, 8, c, 0, 0.3, 0),
    CY(0.17, 0.17, 0.09, 8, 0xd8c090, 0, 0.52, 0),
    SP(0.15, c, 0, 0.12, 0.1, [1, 0.75, 1.6]),
    B(0.3, 0.07, 0.52, 0x2a1a10, 0, 0.035, 0.09)
  );
  g.add(b);
}
function banner(g, x, y, z, c, w = 0.55, h = 1.5) {
  g.add(
    turn(pole(0.04, 0xc9a24a, x, y, z, w + 0.2), 0, 0, PI / 2),
    B(w, h, 0.04, c, x, y - h / 2, z),
    B(w * 0.8, 0.07, 0.05, 0xe8c860, x, y - 0.16, z),
    turn(B(w * 0.32, w * 0.32, 0.05, 0xe8c860, x, y - h * 0.52, z), 0, 0, PI / 4),
    turn(CN(w * 0.5, 0.35, 4, c, x, y - h - 0.17, z), PI, PI / 4)
  );
  for (const k of [-1, 1]) {
    g.add(SP(0.07, 0xc9a24a, x + k * (w / 2 + 0.12), y, z));
  }
}

// ---------- Shop buildings (local space: the counter faces +z) ----------
// Gabled roof with shingle rows over the back half only, so the vendor and counter stay visible from above.
function mktRoof(g, col, trim) {
  const base = new THREE.Color(col),
    shade = (k) => base.clone().multiplyScalar(k).getHex(),
    cz = -1.8,
    half = 1.35,
    rise = 1.15,
    eave = 3.15,
    slope = Math.atan2(rise, half),
    len = Math.hypot(rise, half),
    rows = 5;
  for (const side of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const t = (r + 0.5) / rows,
        w = 4.9 - r * 0.1,
        y = eave + rise * t,
        z = cz + side * half * (1 - t);
      for (let k = 0; k < 8; k++) {
        g.add(
          turn(
            B(
              w / 8 - 0.03,
              0.13,
              len / rows + 0.16,
              shade([1.12, 0.88, 1, 0.78][(k + r * 3 + (side > 0 ? 0 : 1)) % 4]),
              -w / 2 + ((k + 0.5) * w) / 8,
              y + 0.02 * (k % 2),
              z
            ),
            side * slope
          )
        );
      }
    }
  }
  g.add(turn(pole(0.13, trim, 0, eave + rise + 0.06, cz, 4.9, 8), 0, 0, PI / 2));
  for (const x of [-2.35, 2.35]) {
    for (const side of [1, -1]) {
      g.add(turn(B(0.17, 0.19, len + 0.15, trim, x, eave + rise / 2 + 0.07, cz + (side * half) / 2), side * slope));
    }
    g.add(SP(0.17, 0xe8c860, x, eave + rise + 0.14, cz), CN(0.09, 0.4, 6, 0xe8c860, x, eave + rise + 0.45, cz));
    for (const side of [1, -1]) {
      g.add(turn(CN(0.09, 0.45, 5, 0xe8dcc0, x, eave + 0.03, cz + side * (half + 0.16)), side * 2.1));
    }
  }
}
// Common structure: stone base, timber posts, plank back wall and counter with a colored cloth.
function mktStall(g, c) {
  g.add(B(5, 0.12, 4, 0x524c46, 0, 0.06, -1.1), B(4.7, 0.06, 3.7, 0x605850, 0, 0.14, -1.1));
  for (let k = 0; k < 9; k++) {
    g.add(B(0.54, 0.16, 0.34, k % 2 ? 0x7a7268 : 0x5e5850, -2.24 + k * 0.56, 0.09, 0.95));
  }
  for (const x of [-2.1, 2.1]) {
    for (const z of [-0.25, -2.85]) {
      g.add(
        B(0.5, 0.45, 0.5, 0x857c72, x, 0.35, z),
        B(0.26, 3.15, 0.26, 0x6a4224, x, 1.75, z),
        B(0.34, 0.14, 0.34, 0x3a3a40, x, 1.2, z),
        B(0.34, 0.14, 0.34, 0x3a3a40, x, 3, z)
      );
    }
  }
  for (let k = 0; k < 11; k++) {
    g.add(
      B(0.37, 2.1 + (k % 3) * 0.07, 0.14, k % 2 ? 0x7a4e2a : 0x6a4022, -1.9 + k * 0.38, 1.2 + (k % 3) * 0.035, -2.9)
    );
  }
  for (const y of [0.55, 2]) {
    g.add(B(4.2, 0.14, 0.1, 0x4a2e18, 0, y, -2.8));
  }
  for (const z of [-0.25, -2.85]) {
    g.add(B(4.6, 0.22, 0.24, 0x5a3820, 0, 3.18, z));
  }
  for (const x of [-2.1, 2.1]) {
    g.add(
      B(0.2, 0.22, 2.8, 0x5a3820, x, 3.18, -1.55),
      turn(B(0.14, 0.9, 0.14, 0x5a3820, x * 0.86, 2.85, -0.25), 0, 0, x > 0 ? 0.75 : -0.75)
    );
  }
  for (let k = 0; k < 8; k++) {
    g.add(B(0.38, 0.88, 0.62, k % 2 ? 0x8a5a30 : 0x7a4c28, -1.37 + k * 0.39, 0.6, 0));
  }
  g.add(
    B(3.35, 0.14, 0.86, 0xa8743c, 0, 1.1, 0.02),
    B(3.4, 0.06, 0.9, 0x5a3820, 0, 1.02, 0.02),
    B(1.2, 0.7, 0.05, c, 0, 0.68, 0.34),
    B(1.2, 0.08, 0.06, 0xe8c860, 0, 0.94, 0.35),
    turn(B(0.3, 0.3, 0.05, 0xe8c860, 0, 0.62, 0.36), 0, 0, PI / 4),
    turn(CN(0.6, 0.3, 4, c, 0, 0.19, 0.34), PI, PI / 4)
  );
  // Pennants under the front eave.
  for (let k = 0; k < 9; k++) {
    g.add(turn(CN(0.17, 0.36, 4, k % 2 ? c : 0xe8d8b0, -1.76 + k * 0.44, 2.9, -0.12), PI, PI / 4));
  }
}

const MKT_DECOR = [
  // Orc forge: weapon rack, anvil, burning furnace with chimney.
  (g, L) => {
    mktRoof(g, 0x9a3424, 0x4a2a18);
    axe(g, -1.35, 1.95, -2.7, 0.25);
    sword(g, -0.7, 1.9, -2.7, PI);
    sword(g, 0.7, 1.9, -2.7, PI);
    axe(g, 1.35, 1.95, -2.7, -0.25);
    shield(g, 0, 2.2, -2.72, 0x8a2418, 0.42);
    sword(g, -1.05, 1.22, 0.05, PI / 2);
    axe(g, 0.75, 1.24, 0.1, PI / 2);
    crate(g, -1.45, -0.02, 0.4, 1.17, 0.4);
    g.add(
      B(1, 1.2, 1, 0x6a6058, 2.85, 0.6, -1.5),
      B(1.15, 0.18, 1.15, 0x857a6c, 2.85, 1.26, -1.5),
      B(0.56, 0.5, 0.1, 0x1a100c, 2.85, 0.55, -0.98),
      B(0.6, 3, 0.6, 0x5a524a, 2.95, 2.8, -1.8),
      B(0.75, 0.2, 0.75, 0x857a6c, 2.95, 4.35, -1.8)
    );
    L.flame(0.3, 0.75, 0xff6a18, 2.85, 1.7, -1.4);
    L.flame(0.14, 0.34, 0xff8a20, 2.85, 0.5, -0.9);
    g.add(
      CY(0.3, 0.4, 0.45, 8, 0x6a4a2a, -2.75, 0.22, 0.35),
      B(0.5, 0.2, 0.4, 0x4a4c54, -2.75, 0.55, 0.35),
      B(0.9, 0.2, 0.42, 0x6a6e78, -2.75, 0.74, 0.35),
      turn(CN(0.16, 0.45, 5, 0x6a6e78, -3.4, 0.74, 0.35), 0, 0, PI / 2)
    );
    barrel(g, 2.75, 0.1);
    sword(g, 2.65, 1.2, 0.05, 0.2);
    sword(g, 2.9, 1.15, 0.1, -0.25);
    for (const x of [-2.1, 2.1]) {
      banner(g, x, 2.85, -0.02, 0xa82a1c);
    }
  },
  // Armorer: shields, armor stands and blue banners.
  (g, L) => {
    mktRoof(g, 0x2c5a9a, 0xb8b0a0);
    shield(g, -1.25, 2.05, -2.72, 0x2a5aa8);
    shield(g, 0, 2.25, -2.72, 0x2a5aa8, 0.55);
    shield(g, 1.25, 2.05, -2.72, 0x8a2a2a);
    for (const x of [-2.85, 2.85]) {
      g.add(
        CY(0.4, 0.46, 0.12, 8, 0x5a3820, x, 0.06, 0.1),
        pole(0.07, 0x5a3820, x, 0.6, 0.1, 1.1),
        CY(0.42, 0.28, 0.75, 8, 0xaab2c0, x, 1.4, 0.1),
        B(0.2, 0.55, 0.05, 0xc9a24a, x, 1.45, 0.46),
        SP(0.2, 0x8c94a4, x - 0.45, 1.68, 0.1),
        SP(0.2, 0x8c94a4, x + 0.45, 1.68, 0.1),
        SP(0.25, 0xb8c0cc, x, 2.08, 0.1),
        B(0.34, 0.07, 0.1, 0x1a1a20, x, 2.08, 0.33),
        CN(0.08, 0.42, 5, 0xa82a1c, x, 2.48, 0.1)
      );
    }
    for (const x of [-1, 1]) {
      g.add(HS(0.27, 0xb8c0cc, x, 1.16, 0.02), CY(0.29, 0.29, 0.07, 8, 0xc9a24a, x, 1.19, 0.02));
      for (const k of [-1, 1]) {
        g.add(turn(CN(0.06, 0.32, 5, 0xe8dcc0, x + k * 0.3, 1.34, 0.02), 0, 0, -k * 0.9));
      }
    }
    shield(g, -0.35, 1.38, 0.18, 0x3a7a3a, 0.24);
    for (const x of [-2.1, 2.1]) {
      banner(g, x, 2.85, -0.02, 0x2a52a0);
    }
  },
  // Arcane vault: spell books, glowing crystals and a floating orb.
  (g, L) => {
    mktRoof(g, 0x6a38a0, 0xc9a24a);
    for (const y of [1.45, 2.15]) {
      g.add(B(3.4, 0.09, 0.32, 0x4a2e18, 0, y, -2.68));
      for (let k = 0; k < 17; k++) {
        if (k % 6 != 4) {
          g.add(
            B(
              0.13,
              0.36 + (k % 3) * 0.07,
              0.24,
              [0x8a2a3a, 0x2a4a8a, 0x3a6a3a, 0xc9a24a, 0x6a2a7a][(k + (y > 2 ? 2 : 0)) % 5],
              -1.5 + k * 0.18,
              y + 0.23 + (k % 3) * 0.035,
              -2.66
            )
          );
        }
      }
    }
    g.add(
      turn(B(0.6, 0.09, 0.46, 0x4a1a60, -0.95, 1.22, 0.02), 0, 0.3),
      turn(B(0.52, 0.05, 0.4, 0xf0e6c8, -0.95, 1.29, 0.02), 0, 0.3),
      CY(0.2, 0.28, 0.16, 8, 0xc9a24a, 0.9, 1.25, 0)
    );
    const orb = L.live(mesh(geo('Icosahedron', 0.27, 1), 0, 0.9, 1.65, 0, MB(0xc890ff)));
    orb.add(mesh(geo('Torus', 0.4, 0.025, 5, 24), 0, 0, 0, 0, MB(0xffd870)));
    L.anim((t) => {
      orb.position.y = 1.68 + Math.sin(t * 2) * 0.08;
      orb.rotation.set(t * 0.9, t * 1.3, 0);
    });
    for (const x of [-2.9, 2.9]) {
      g.add(CY(0.4, 0.55, 0.5, 6, 0x6a627a, x, 0.25, 0), CY(0.46, 0.46, 0.12, 6, 0x8a82a0, x, 0.55, 0));
      const cr = L.live(mesh(geo('Octahedron', 0.34, 0), 0, x, 1.5, 0, MB(0xb070ff)));
      cr.scale.y = 1.8;
      cr.add(mesh(geo('Octahedron', 0.17, 0), 0, 0, 0, 0, MB(0xf0e0ff)));
      L.anim((t) => {
        cr.position.y = 1.55 + Math.sin(t * 2.4 + x) * 0.16;
        cr.rotation.y = t * 1.5;
      });
      for (const [dx, dz, h] of [
        [0.45, 0.25, 0.6],
        [-0.4, 0.35, 0.4],
        [0.2, -0.45, 0.5],
      ]) {
        g.add(turn(mesh(geo('Cone', 0.13, h, 5), 0, x + dx, h / 2, dz, MB(0x8a50d8)), dz * 0.5, 0, -dx * 0.5));
      }
    }
    for (const x of [-2.1, 2.1]) {
      banner(g, x, 2.85, -0.02, 0x52248a);
    }
  },
  // Alchemist: bubbling cauldron, potion shelves and giant mushrooms.
  (g, L) => {
    mktRoof(g, 0x3a7a34, 0x5a3a20);
    for (const y of [1.45, 2.15]) {
      g.add(B(3.4, 0.09, 0.34, 0x4a2e18, 0, y, -2.66));
      for (let k = 0; k < 9; k++) {
        bottle(
          g,
          -1.5 + k * 0.375,
          y + 0.04,
          -2.63,
          [0x50ff70, 0xff5050, 0x50a0ff, 0xffe040, 0xc060ff][(k + (y > 2 ? 3 : 0)) % 5],
          0.9
        );
      }
    }
    [
      [-1.3, 0x50ff70, 1.2],
      [-0.95, 0xff5050, 0.9],
      [-0.65, 0x50a0ff, 1],
      [0.75, 0xffe040, 1],
      [1.1, 0xc060ff, 1.3],
    ].forEach(([x, c, s]) => bottle(g, x, 1.17, 0.05, c, s));
    g.add(
      SP(0.62, 0x2e2e36, 2.95, 0.72, 0.2, [1, 0.85, 1]),
      turn(mesh(geo('Torus', 0.48, 0.09, 6, 16), 0x4a4a54, 2.95, 1.18, 0.2), PI / 2),
      mesh(geo('Circle', 0.46, 16), 0, 2.95, 1.17, 0.2, MB(0x60ff60))
    );
    g.children[g.children.length - 1].rotation.x = -PI / 2;
    for (let k = 0; k < 3; k++) {
      const a = (k * PI * 2) / 3;
      g.add(
        turn(
          pole(0.08, 0x2e2e36, 2.95 + Math.cos(a) * 0.45, 0.2, 0.2 + Math.sin(a) * 0.45, 0.45),
          0,
          0,
          Math.cos(a) * 0.3
        )
      );
    }
    L.flame(0.22, 0.45, 0xff7a20, 2.95, 0.2, 0.62);
    for (let k = 0; k < 6; k++) {
      const b = L.live(mesh(geo('Sphere', 0.1, 6, 5), 0, 2.95, 1.2, 0.2, MB(0xa0ff90))),
        o = k * 0.37;
      L.anim((t) => {
        const p = (t * 0.55 + o) % 1;
        b.position.set(2.95 + Math.sin(k * 2.3 + p * 3) * 0.28, 1.2 + p * 1.3, 0.2 + Math.cos(k * 1.7) * 0.28);
        b.scale.setScalar(Math.sin(p * PI) * (0.6 + (k % 3) * 0.3) + 0.01);
      });
    }
    for (const [x, z, s] of [
      [-2.9, 0.3, 1],
      [-3.25, -0.45, 0.65],
      [-2.55, 0.85, 0.45],
    ]) {
      g.add(
        CY(0.14 * s, 0.22 * s, 1 * s, 7, 0xe8dcc0, x, 0.5 * s, z),
        HS(0.55 * s, 0xb03428, x, 0.95 * s, z, [1, 0.85, 1]),
        CY(0.55 * s, 0.55 * s, 0.05, 8, 0xd8c8a0, x, 0.95 * s, z)
      );
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3;
        g.add(SP(0.08 * s, 0xf4ecd8, x + Math.cos(a) * 0.36 * s, 1.27 * s, z + Math.sin(a) * 0.36 * s));
      }
    }
    barrel(g, -2.85, -1.5);
    for (const x of [-2.1, 2.1]) {
      banner(g, x, 2.85, -0.02, 0x2c6a28);
    }
  },
  // Cobbler: boots on display, stretched hides and bolts of leather.
  (g, L) => {
    mktRoof(g, 0xb07a30, 0x5a3418);
    g.add(B(3.4, 0.09, 0.34, 0x4a2e18, 0, 1.55, -2.66));
    for (let k = 0; k < 5; k++) {
      mktBoot(g, -1.4 + k * 0.7, 1.6, -2.66, [0x7a4a24, 0x4a2e1a, 0x9a6a34, 0x5a2a1a, 0x3a3a44][k], 0.85, 0.5);
    }
    for (const x of [-1, 0, 1]) {
      g.add(turn(B(0.7, 0.55, 0.05, x ? 0xc09a64 : 0x8a5a34, x * 1.15, 2.4, -2.7), 0, 0, x * 0.15));
    }
    mktBoot(g, -1.15, 1.17, 0.05, 0x8a5028, 1.1, 0.7);
    mktBoot(g, -0.8, 1.17, 0.05, 0x8a5028, 1.1, 0.4);
    mktBoot(g, 0.95, 1.17, 0.05, 0x4a3a30, 1.1, -0.5);
    g.add(
      turn(pole(0.11, 0xa86a3a, 0.4, 1.28, 0.1, 0.6, 8), 0, 0, PI / 2),
      turn(pole(0.1, 0x6a3a24, 0.42, 1.46, 0.02, 0.55, 8), 0, 0, PI / 2)
    );
    for (const x of [2.65, 3.55]) {
      g.add(pole(0.07, 0x5a3820, x, 0.9, 0.1, 1.8));
    }
    g.add(
      turn(pole(0.06, 0x5a3820, 3.1, 1.75, 0.1, 1.15), 0, 0, PI / 2),
      B(0.7, 1.1, 0.06, 0xb8905c, 3.1, 1.15, 0.1),
      B(0.9, 0.2, 0.07, 0xb8905c, 3.1, 1.5, 0.1),
      B(0.3, 0.3, 0.08, 0x8a6038, 3.2, 1, 0.1)
    );
    crate(g, -2.9, 0.1, 0.75);
    mktBoot(g, -3.05, 0.75, 0.15, 0x6a3a1c, 1, 0.9);
    crate(g, -2.85, -0.85, 0.6, 0, -0.3);
    sack(g, -3.4, 0.75);
    for (const x of [-2.1, 2.1]) {
      banner(g, x, 2.85, -0.02, 0x8a5a22);
    }
  },
];

function mktShop(i, p) {
  const g = new THREE.Group(),
    ry = Math.atan2(MKT_FOCUS.x - p.x, MKT_FOCUS.z - p.z);
  g.position.set(MX + p.x, 0, p.z);
  g.rotation.y = ry;
  g.updateMatrixWorld();
  const at = (x, y, z) => g.localToWorld(V(x, y, z));
  // The stall is baked into the static world; animated pieces go in a twin group in the scene (keeps local coordinates).
  const dyn = new THREE.Group();
  dyn.position.copy(g.position);
  dyn.rotation.y = ry;
  S.add(dyn);
  const L = {
    flame: (r, h, c, x, y, z) => mktFlame(r, h, c, x, y, z, dyn),
    live: (m) => (dyn.add(m), m),
    anim: (f) => MKT_ANIM.push(f),
  };
  mktStall(g, MKT_C[i]);
  MKT_DECOR[i](g, L);
  // Hanging lanterns on the front posts.
  for (const x of [-2.1, 2.1]) {
    g.add(
      B(0.08, 0.08, 0.5, 0x2a2a30, x, 2.35, 0.02),
      B(0.26, 0.06, 0.26, 0x2a2a30, x, 2.2, 0.25),
      mesh(geo('Box', 0.18, 0.24, 0.18), 0, x, 2.05, 0.25, MB(0xffc860)),
      B(0.24, 0.05, 0.24, 0x2a2a30, x, 1.92, 0.25)
    );
  }
  W.add(g);
  const q = at(0, 2.6, 0.8);
  torch(0xffb060, 0.18, 5, q.x, q.y, q.z);
  const gq = at(0, 1.6, -1.8);
  torch(MKT_C[i], 0.3, 4, gq.x, gq.y, gq.z);
}

// ---------- Plaza: fountain, lamp posts, palisade and forest ----------
function mktFountain() {
  const { x, z } = MKT_FOUNT,
    X = MX + x,
    g = new THREE.Group();
  g.position.set(X, 0, z);
  g.add(
    CY(1.7, 1.85, 0.3, 12, 0x6a645c, 0, 0.15, 0),
    CY(1.55, 1.55, 0.45, 12, 0x8a8478, 0, 0.45, 0),
    turn(mesh(geo('Torus', 1.45, 0.17, 6, 12), 0xaaa294, 0, 0.7, 0), PI / 2),
    CY(0.35, 0.5, 1.2, 8, 0x9a9286, 0, 1.1, 0),
    CY(0.75, 0.35, 0.3, 10, 0xaaa294, 0, 1.7, 0),
    CY(0.18, 0.22, 0.5, 8, 0x9a9286, 0, 2.05, 0)
  );
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2 + PI / 4;
    g.add(
      B(0.4, 0.55, 0.4, 0x7a7468, Math.cos(a) * 1.65, 0.5, Math.sin(a) * 1.65),
      SP(0.2, 0xc9a24a, Math.cos(a) * 1.65, 0.9, Math.sin(a) * 1.65)
    );
  }
  W.add(g);
  const water = flat(geo('Circle', 1.34, 24), fx(0x40c8ff, 0.8), X, 0.69, z),
    top = flat(geo('Circle', 0.66, 18), fx(0x80e0ff, 0.85), X, 1.87, z),
    orb = mesh(geo('Octahedron', 0.26, 0), 0, X, 2.65, z, MB(0xa0f0ff));
  S.add(water, top, orb);
  const drops = [];
  for (let k = 0; k < 28; k++) {
    const d = mesh(geo('Sphere', 0.06, 5, 4), 0, X, 2, z, MB(k % 3 ? 0x90e0ff : 0xe0fbff));
    S.add(d);
    drops.push(d);
  }
  MKT_ANIM.push((t) => {
    orb.position.y = 2.68 + Math.sin(t * 1.8) * 0.12;
    orb.rotation.y = t;
    water.material.opacity = 0.72 + 0.1 * Math.sin(t * 3);
    drops.forEach((d, k) => {
      const p = (t * 0.8 + k * 0.137) % 1,
        a = k * 2.4,
        r = 0.15 + p * 1.05;
      d.position.set(X + Math.cos(a) * r, 2.2 + p * 1.1 - p * p * 2.6, z + Math.sin(a) * r);
    });
  });
}
function mktLamp(x, z) {
  const X = MX + x;
  W.add(
    CY(0.28, 0.38, 0.35, 8, 0x6a645c, X, 0.17, z),
    B(0.2, 2.4, 0.2, 0x4a2e18, X, 1.4, z),
    B(0.34, 0.1, 0.34, 0x3a3a40, X, 2.2, z),
    CY(0.34, 0.18, 0.35, 8, 0x3a3a40, X, 2.75, z)
  );
  mktFlame(0.24, 0.6, 0xff9a24, X, 3.2, z);
  torch(0xffa044, 0.45, 7, X, 3.3, z);
}
function mktPine(x, z, s) {
  const c = [0x1e4a28, 0x275a2c, 0x336a2e, 0x244e36][rnd(0, 4) | 0];
  W.add(CY(0.18 * s, 0.3 * s, 1.3 * s, 6, 0x4a2e1c, x, 0.65 * s, z));
  for (let j = 0; j < 4; j++) {
    W.add(
      turn(
        CN(
          (1.55 - j * 0.32) * s,
          (1.5 - j * 0.12) * s,
          8,
          j % 2 ? c : new THREE.Color(c).multiplyScalar(1.18).getHex(),
          x,
          (1.5 + j * 0.78) * s,
          z
        ),
        0,
        rnd(0, 3)
      )
    );
  }
}
function mktRock(x, z, r) {
  const m = mesh(geo('Dodecahedron', r, 0), [0x77706a, 0x8a8278, 0x66605c][rnd(0, 3) | 0], x, r * 0.35, z);
  m.rotation.set(rnd(0, 3), rnd(0, 3), 0);
  m.scale.y = 0.65;
  W.add(m);
}
function mktPerimeter() {
  const RW = 16.7,
    down = V(1, 0, 1).normalize();
  // Tall sharpened logs behind the shops, a low stone wall on the camera side so it never hides anyone.
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * PI * 2,
      cx = Math.cos(a),
      cz = Math.sin(a),
      x = MX + cx * RW,
      z = cz * RW;
    if (cx * down.x + cz * down.z > 0.25) {
      if (i % 2 == 0) {
        W.add(turn(B(0.75, rnd(0.5, 0.75), 1.3, i % 4 ? 0x857c72 : 0x746c62, x, 0.3, z), 0, -a));
      }
      continue;
    }
    const h = rnd(2, 2.6);
    W.add(CY(0.3, 0.34, h, 7, i % 2 ? 0x6a4426 : 0x7a5030, x, h / 2, z), CN(0.31, 0.65, 7, 0xa88050, x, h + 0.32, z));
    if (i % 3 == 0) {
      W.add(turn(B(0.14, 0.2, 2.2, 0x3a2a1c, MX + cx * (RW - 0.34), 1.5, cz * (RW - 0.34)), 0, -a));
    }
  }
  for (const off of [-1.9, -1.05, 1.05, 1.9]) {
    const a = Math.atan2(-1, -1) + off,
      x = MX + Math.cos(a) * (RW - 0.5),
      z = Math.sin(a) * (RW - 0.5),
      g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(MX - x, -z);
    g.add(pole(0.13, 0x4a2e18, 0, 2.2, 0, 4.4), CN(0.18, 0.5, 6, 0xe8c860, 0, 4.65, 0));
    banner(g, 0, 4.1, 0.18, 0x9a2418, 0.9, 1.9);
    W.add(g);
  }
  for (let i = 0; i < 340; i++) {
    const a = rnd(0, PI * 2),
      rr = rnd(18, 29),
      front = Math.cos(a) * down.x + Math.sin(a) * down.z > 0.25;
    mktPine(MX + Math.cos(a) * rr, Math.sin(a) * rr, front ? rnd(0.55, 0.85) : rnd(0.9, 1.6));
  }
  for (let i = 0; i < 60; i++) {
    const a = rnd(0, PI * 2),
      rr = rnd(14.8, 19);
    mktRock(MX + Math.cos(a) * rr, Math.sin(a) * rr, rnd(0.2, 0.7));
  }
}

function buildMarketRoom() {
  mktGround();
  mktPerimeter();
  mktFountain();
  for (const [x, z] of MKT_LAMPS) {
    mktLamp(x, z);
  }
  // Supplies, campfire and tufts between the shops.
  const clutter = (u, v, fn) => {
    const p = mktW(u, v),
      g = new THREE.Group();
    g.position.set(MX + p.x, 0, p.z);
    g.rotation.y = rnd(0, 6);
    fn(g);
    W.add(g);
  };
  clutter(-11, -8, (g) => {
    crate(g, 0, 0, 0.9);
    crate(g, 0.1, 0, 0.6, 0.9, 0.7);
    barrel(g, 1, 0.1);
    sack(g, 0.5, 0.8);
    sack(g, -0.8, 0.5, 0x9a8050);
  });
  clutter(11, -8, (g) => {
    barrel(g, 0, 0, 1.1);
    barrel(g, 0.85, 0.2);
    barrel(g, 0.4, 0.8, 0.8);
    crate(g, -1, 0.2, 0.7);
  });
  {
    const p = mktW(7, -9.5),
      X = MX + p.x;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * PI * 2;
      mktRock(X + Math.cos(a) * 0.8, p.z + Math.sin(a) * 0.8, 0.24);
    }
    for (let k = 0; k < 3; k++) {
      const l = turn(pole(0.13, 0x4a2e18, X, 0.2, p.z, 1.2), 0, (k * PI) / 3, PI / 2);
      l.rotation.order = 'YXZ';
      W.add(l);
    }
    mktFlame(0.42, 1, 0xff6a18, X, 0.75, p.z);
    torch(0xff8030, 1, 6, X, 1.5, p.z);
  }
  for (let i = 0; i < 220; i++) {
    const a = rnd(0, PI * 2),
      r = rnd(12.8, 16),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (MKT_POS.some((p) => Math.hypot(x - p.x, z - p.z) < 4.5)) {
      continue;
    }
    for (let j = 0; j < 3; j++) {
      const t = CN(0.07, 0.45, 3, i % 2 ? 0x8a9a38 : 0x5f8a2c, MX + x + rnd(-0.2, 0.2), 0.2, z + rnd(-0.2, 0.2));
      t.rotation.set(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3));
      W.add(t);
    }
    if (i % 7 == 0) {
      W.add(SP(0.09, [0xf0e060, 0xe86090, 0xf4f0e8][i % 3], MX + x, 0.35, z));
    }
  }
  // Shops, vendors and the interaction circle in front of each one.
  // Vendor look per shop: skin/cloth colours, w hand weapon id, s scale, other keys are model flags.
  const LOOK = [
    { skin: 0x5a8a30, cloth: 0x6a2018, w: 0, s: 0.95, tusk: 1, pad: 1, hair: 1 },
    { skin: 0xd09a70, cloth: 0x203a60, w: 13, s: 0.92, pad: 1 },
    { skin: 0x9ab0e0, cloth: 0x46206a, w: 15, s: 0.9, ear: 1, fem: 1 },
    { skin: 0x90c040, cloth: 0x24481c, w: 12, s: 0.8, ear: 1 },
    { skin: 0x8a5a34, cloth: 0x5a3a18, w: 1, s: 0.98, horn: 1, tusk: 1 },
  ];
  MKT_POS.forEach((p, i) => {
    mktShop(i, p);
    const ry = Math.atan2(MKT_FOCUS.x - p.x, MKT_FOCUS.z - p.z),
      v = fig({ eye: 0xffd24a, ...LOOK[i] });
    v.position.set(MX + p.x - Math.sin(ry) * 0.9, 0.15, p.z - Math.cos(ry) * 0.9);
    v.rotation.y = ry;
    S.add(v);
    MKT_ANIM.push((t) => {
      v.position.y = 0.15 + Math.abs(Math.sin(t * 1.6 + i)) * 0.05;
      v.userData.up.rotation.y = Math.sin(t * 0.7 + i * 2) * 0.18;
      v.userData.hd.rotation.y = Math.sin(t * 1.1 + i) * 0.3;
    });
    const c = MKT_C[i],
      rg = flat(geo('Ring', 3.05, 3.3, 40), fx(c, 0.45, { depthWrite: false }), MX + p.x, 0.19, p.z),
      spin = new THREE.Group();
    spin.position.set(MX + p.x, 0.2, p.z);
    const mat = fx(0xffe090, 0.5, { depthWrite: false });
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4,
        d = flat(geo('Circle', 0.16, 4), mat, Math.cos(a) * 3.17, 0, Math.sin(a) * 3.17);
      spin.add(d);
    }
    S.add(rg, spin);
    VND.push({ rg, spin });
  });
}
// Per-frame animation while the shop is open (called from marketUI on host and guests).
function mktAnimate(t) {
  for (const f of MKT_ANIM) {
    f(t);
  }
  MKT_FLAMES.forEach((m, i) => {
    m.scale.set(
      1 + 0.1 * Math.sin(t * 13 + i * 3),
      1 + 0.22 * Math.sin(t * 9 + i * 1.7),
      1 + 0.1 * Math.cos(t * 11 + i)
    );
    m.rotation.y = t * 3 + i;
  });
}
