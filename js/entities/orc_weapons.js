// Orc class weapons, chunky like the monsters'. weapon(k) (figures.js) calls ORC_WEAPONS[k](g,y); y = hand height,
// +z forward. Purely cosmetic.
const STEEL = 0x686c76,
  EDGE = 0xdce0e8,
  WIRON = 0x42444c,
  WOOD = 0x5a3a20,
  HIDE = 0x2e1c10,
  WBONE = 0xe8dcc0,
  BRONZE = 0xa8743a,
  WGOLD = 0xc9a24a;
// Band around a shaft that runs along z.
const ring_ = (g, y, z, r, w, c, s = 8) => g.add(TC(r, r, w, c, 0, y, z, s, null, [PI / 2, 0, 0]));
// Leather-wrapped grip.
const wrap_ = (g, y, z, n, r) => {
  for (let i = 0; i < n; i++) {
    ring_(g, y, z + i * 0.075, r, 0.045, i % 2 ? HIDE : 0x6a4426);
  }
};
const shaft_ = (g, y, z0, z1, r0, r1, c) => rod(g, [0, y, z0], [0, y, z1], r0, r1, c, 8);

// Shaman's off-hand shield: hide on a wooden disc, stone rim, fangs, crystal, skull, horns, rags (totem palette).
function shamanShield() {
  const g = new THREE.Group(),
    BONE = 0xcfc5a8,
    PAINT = 0x8a2e14,
    tilt = (m, z) => shp(m, null, [0, 0, z]),
    disc = (r, h, c, z) => shp(mesh(geo('Cylinder', r, r, h, 9), c, 0, 0, z), null, [PI / 2, 0, 0]);
  g.add(
    disc(0.55, 0.09, 0x4a3a2c, 0),
    disc(0.45, 0.05, 0x7a6a58, 0.055),
    mesh(geo('Torus', 0.55, 0.075, 5, 9), 0x6a6e76),
    mesh(geo('Torus', 0.27, 0.028, 4, 9), PAINT, 0, 0, 0.085),
    shp(mesh(geo('Icosahedron', 0.13, 0), 0, 0, -0.03, 0.13, M(0xcfe8ff, 0x507090)), [0.8, 1.4, 0.7])
  );
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4 + PI / 8,
      c = Math.cos(a),
      s = Math.sin(a);
    g.add(
      tilt(CN(0.065, 0.27, 4, BONE, c * 0.68, s * 0.68, 0), a - PI / 2),
      I(0.075, j % 2 ? 0x8a8e98 : 0x72767e, c * 0.55, s * 0.55, 0.04),
      tilt(B(0.15, 0.045, 0.03, j % 2 ? PAINT : 0x2a2018, c * 0.37, s * 0.37, 0.09), a)
    );
  }
  for (const s of [-1, 1]) {
    g.add(
      tilt(CN(0.09, 0.42, 5, 0xe8e0c8, s * 0.42, 0.62, 0), -s * 0.75),
      SP(0.035, 0x0a0604, s * 0.055, 0.31, 0.14),
      tilt(B(0.11, 0.34, 0.025, s < 0 ? 0x4a1414 : 0x6e6254, s * 0.2, -0.72, 0), s * 0.16),
      tilt(B(0.07, 0.24, 0.025, 0x2a2018, s * 0.34, -0.64, -0.02), s * 0.3)
    );
  }
  g.add(SP(0.12, BONE, 0, 0.3, 0.07, [1, 0.95, 0.7]), B(0.11, 0.06, 0.07, 0xb8ad90, 0, 0.2, 0.1));
  return g;
}
// Size of the shield on the arm, relative to the model above.
const SHAMAN_SHIELD_SCALE = 0.5;

const ORC_WEAPONS = {
  // 0 · Double-bladed war axe.
  0(g, y) {
    shaft_(g, y, -0.2, 1.12, 0.05, 0.055, WOOD);
    wrap_(g, y, -0.1, 4, 0.063);
    ring_(g, y, 0.72, 0.07, 0.07, BRONZE);
    g.add(ball(0.075, BRONZE, 0, y, -0.23));
    spike(g, [0, y, -0.27], [0, 0, -1], 0.14, 0.045, WBONE);
    for (const a0 of [PI / 2, PI * 1.5]) {
      g.add(
        ARC(0.5, 0.035, a0 - 0.74, 1.48, EDGE, 0, y, 1.03, null, [0, 0, PI / 2]),
        ARC(0.43, 0.08, a0 - 0.7, 1.4, STEEL, 0, y, 1.03, null, [0, 0, PI / 2]),
        ARC(0.24, 0.11, a0 - 0.66, 1.32, WIRON, 0, y, 1.03, null, [0, 0, PI / 2])
      );
    }
    g.add(B(0.14, 0.2, 0.3, WIRON, 0, y, 1.03));
    ring_(g, y, 0.86, 0.085, 0.06, WGOLD);
    ring_(g, y, 1.2, 0.085, 0.06, WGOLD);
    for (const sx of [-1, 1]) {
      g.add(
        ball(0.075, WBONE, sx * 0.08, y, 1.03, [0.6, 1, 1]),
        ball(0.02, HIDE, sx * 0.125, y + 0.028, 1.045),
        ball(0.02, HIDE, sx * 0.125, y - 0.028, 1.045)
      );
    }
    spike(g, [0, y, 1.2], [0, 0, 1], 0.32, 0.065, EDGE, 4);
  },
  // 4 · Recurve war bow reinforced with bone. The first child is the whole bow (scaled by bowS).
  4(g, y) {
    const b = new THREE.Group();
    b.position.y = y - 0.07;
    b.add(
      B(0.11, 0.13, 0.28, HIDE, 0, 0, 0),
      B(0.12, 0.14, 0.05, WGOLD, 0, 0, 0.13),
      B(0.12, 0.14, 0.05, WGOLD, 0, 0, -0.13)
    );
    for (const s of [1, -1]) {
      bend(
        b,
        [
          [0, 0, s * 0.13],
          [0, 0.035, s * 0.36],
          [0, 0.15, s * 0.57],
          [0, 0.25, s * 0.72],
          [0, 0.22, s * 0.82],
        ],
        0.058,
        0.022,
        0x7a4c26,
        7
      );
      spike(b, [0, 0.035, s * 0.36], [0, -1, s * 0.4], 0.15, 0.042, WBONE, 5);
      spike(b, [0, 0.15, s * 0.57], [0, -1, s * 0.6], 0.12, 0.034, WBONE, 5);
      b.add(ball(0.048, WBONE, 0, 0.22, s * 0.82));
      spike(b, [0, 0.22, s * 0.82], [0, 0.7, s], 0.11, 0.03, WBONE, 5);
    }
    b.add(B(0.014, 0.014, 1.62, 0xf0f0e0, 0, 0.225, 0));
    g.add(b);
  },
  // 5 · Druid staff: knotted living wood, claws of root around the seed, leaves.
  5(g, y) {
    bend(
      g,
      [
        [0, y, -0.14],
        [0.025, y, 0.2],
        [-0.02, y + 0.01, 0.55],
        [0.02, y, 0.86],
        [0, y, 1.06],
      ],
      0.05,
      0.062,
      0x6a4a28,
      7
    );
    wrap_(g, y, -0.02, 3, 0.065);
    g.add(
      ball(0.075, 0x5a3a18, 0, y, -0.15),
      ball(0.07, 0x5a3a18, 0.035, y + 0.025, 0.5),
      ball(0.06, 0x5a3a18, -0.035, y - 0.02, 0.82)
    );
    for (const [sx, sy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      bend(
        g,
        [
          [sx * 0.03, y + sy * 0.03, 1.0],
          [sx * 0.2, y + sy * 0.2, 1.1],
          [sx * 0.23, y + sy * 0.23, 1.3],
          [sx * 0.1, y + sy * 0.1, 1.45],
        ],
        0.045,
        0.01,
        0x7a5a32,
        6
      );
    }
    for (const [x, dy, z, a] of [
      [0.1, 0.05, 0.9, 0.6],
      [-0.1, 0.04, 0.98, -0.7],
      [0.07, -0.06, 0.66, 0.3],
    ]) {
      g.add(ball(0.07, 0x8a5a2a, x, y + dy, z, [1.1, 0.3, 1.7], [0, a, 0.3]));
    }
    const orb = mesh(geo('Icosahedron', 0.16, 0), 0, 0, y, 1.25, MB(0x40e060));
    orb.userData.dyn = 1;
    g.add(orb);
    ORBS.push(orb);
  },
  // 6 · Claws: iron-knuckled gauntlet with three long hooked blades.
  6(g) {
    const c = new THREE.Group();
    c.position.set(0, -0.5, 0.17);
    c.rotation.x = -0.12;
    c.add(
      B(0.3, 0.18, 0.08, 0x5a3a20, 0, 0, 0),
      B(0.31, 0.045, 0.1, WIRON, 0, 0.07, 0),
      B(0.31, 0.05, 0.1, STEEL, 0, -0.07, 0)
    );
    for (const x of [-0.1, 0, 0.1]) {
      c.add(ball(0.03, WGOLD, x, -0.01, 0.05));
      bend(
        c,
        [
          [x, -0.08, 0.045],
          [x, -0.36, 0.085],
          [x, -0.62, 0.1],
          [x, -0.82, 0.06],
        ],
        0.036,
        0.014,
        0xd0d4dc,
        5
      );
      spike(c, [x, -0.82, 0.06], [0, -1, -0.4], 0.15, 0.018, 0xf4f6fa, 4);
      spike(c, [x, -0.28, 0.08], [0, 0.2, 1], 0.07, 0.018, 0xd0d4dc, 4);
    }
    g.add(c);
  },
  // 9 · Shaman maul: stone head bound with bronze, a small skull on the front and two feathers.
  9(g, y) {
    shaft_(g, y, -0.14, 0.66, 0.045, 0.058, 0x6b4a2a);
    wrap_(g, y, -0.07, 3, 0.067);
    ring_(g, y, 0.5, 0.08, 0.09, BRONZE);
    g.add(ball(0.065, WBONE, 0, y, -0.16));
    g.add(rock(0.22, 0x7a766e, 0, y, 0.75, [1, 1.15, 0.95]));
    for (const s of [-1, 1]) {
      g.add(
        ball(0.16, 0x8a867c, 0, y + s * 0.17, 0.75, [1, 0.65, 1]),
        TC(0.17, 0.17, 0.05, BRONZE, 0, y + s * 0.11, 0.75, 9)
      );
    }
    ring_(g, y, 0.62, 0.16, 0.05, BRONZE);
    g.add(
      ball(0.095, WBONE, 0, y, 0.95, [1, 1, 0.85]),
      B(0.08, 0.05, 0.05, WBONE, 0, y - 0.085, 0.99),
      ball(0.027, HIDE, -0.035, y + 0.012, 1.025),
      ball(0.027, HIDE, 0.035, y + 0.012, 1.025)
    );
    for (const sx of [-1, 1]) {
      spike(g, [sx * 0.18, y, 0.75], [sx, 0, 0], 0.17, 0.055, WBONE);
    }
    for (const [sx, c] of [
      [1, 0xd8402a],
      [-1, 0x2a9ab0],
    ]) {
      rod(g, [0, y, 0.5], [sx * 0.09, y - 0.15, 0.5], 0.009, 0.009, HIDE, 4);
      g.add(
        ball(0.5, c, sx * 0.1, y - 0.28, 0.5, [0.07, 0.3, 0.14], [0, 0, sx * 0.2]),
        ball(0.5, HIDE, sx * 0.128, y - 0.42, 0.5, [0.05, 0.08, 0.1], [0, 0, sx * 0.2])
      );
    }
  },
  // 10 · Guardian shield: riveted heavy steel with a spiked boss.
  10(g, y) {
    const s = new THREE.Group(),
      R = [PI / 2, 0, 0],
      sc = [0.85, 1, 1.15];
    s.position.set(-0.06, y + 0.12, 0.27);
    s.add(
      TC(0.58, 0.58, 0.07, WGOLD, 0, 0, 0, 10, sc, R),
      TC(0.5, 0.5, 0.095, 0x4e5e7c, 0, 0, 0.015, 10, sc, R),
      TC(0.34, 0.34, 0.11, 0x62728e, 0, 0, 0.02, 10, sc, R),
      B(0.1, 0.96, 0.035, WGOLD, 0, 0, 0.077),
      B(0.74, 0.1, 0.035, WGOLD, 0, 0.08, 0.077),
      ball(0.17, STEEL, 0, 0.08, 0.09, [1, 1, 0.65]),
      TC(0.19, 0.19, 0.04, WIRON, 0, 0.08, 0.085, 10, null, R)
    );
    spike(s, [0, 0.08, 0.17], [0, 0, 1], 0.2, 0.06, EDGE);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + PI / 10;
      s.add(ball(0.038, WBONE, Math.sin(a) * 0.45, Math.cos(a) * 0.6, 0.05));
    }
    for (const [x, yy, a] of [
      [0.2, -0.24, 0.7],
      [-0.2, 0.34, 0.6],
      [-0.24, -0.2, -0.5],
    ]) {
      s.add(B(0.018, 0.17, 0.012, 0x28303e, x, yy, 0.075).rotateZ(a));
    }
    for (const sx of [-1, 1]) {
      spike(s, [sx * 0.46, 0, 0], [sx, 0, 0.15], 0.17, 0.06, EDGE);
    }
    g.add(s);
  },
  // 11 · Fire staff: charred wood, dragon claws holding a burning core.
  11(g, y) {
    shaft_(g, y, -0.1, 1.12, 0.06, 0.08, 0x3a2018);
    wrap_(g, y, -0.02, 3, 0.085);
    for (const z of [0.22, 0.62, 0.92]) {
      ring_(g, y, z, 0.095, 0.05, WGOLD);
    }
    g.add(ball(0.085, WGOLD, 0, y, -0.12));
    spike(g, [0, y, -0.16], [0, 0, -1], 0.13, 0.045, 0x8a2e14, 4);
    bend(
      g,
      [
        [0, y, 0.25],
        [0.07, y, 0.45],
        [0, y + 0.075, 0.65],
        [-0.075, y, 0.85],
        [0, y - 0.08, 1.02],
      ],
      0.022,
      0.022,
      0x8a2e14,
      5
    );
    ring_(g, y, 1.15, 0.12, 0.12, WGOLD);
    for (const [sx, sy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      bend(
        g,
        [
          [sx * 0.08, y + sy * 0.08, 1.14],
          [sx * 0.23, y + sy * 0.23, 1.28],
          [sx * 0.21, y + sy * 0.21, 1.46],
          [sx * 0.09, y + sy * 0.09, 1.56],
        ],
        0.05,
        0.008,
        0x2a1810,
        5
      );
    }
    const core = mesh(geo('Icosahedron', 0.19, 0), 0, 0, y, 1.36, MB(0xff6a10)),
      tip = mesh(geo('Cone', 0.1, 0.34, 5), 0, 0, y, 1.62, MB(0xffc030));
    tip.rotation.x = PI / 2;
    g.add(core, tip);
  },
  // 12 · Alchemy flask: corked glass in a rope net.
  12(g, y) {
    g.add(
      SP(0.2, 0xd8f0ff, 0, y, 0.3, [1, 1, 1.05]),
      TC(0.062, 0.072, 0.22, 0xd8f0ff, 0, y, 0.54, 8, null, [PI / 2, 0, 0])
    );
    ring_(g, y, 0.66, 0.088, 0.07, 0x8a5a2a);
    ring_(g, y, 0.74, 0.06, 0.1, 0xb08050);
    ring_(g, y, 0.3, 0.208, 0.055, WGOLD, 10);
    g.add(
      mesh(geo('Torus', 0.208, 0.014, 5, 16), 0x8a6a40, 0, y, 0.3).rotateY(PI / 2),
      mesh(geo('Torus', 0.208, 0.014, 5, 16), 0x8a6a40, 0, y, 0.3).rotateX(PI / 2)
    );
    g.add(mesh(geo('Sphere', 0.17, 8, 6), 0, 0, y + 0.05, 0.3, MB(0xb060ff)));
    for (const [x, dy, z, r] of [
      [0.05, 0.2, 0.36, 0.035],
      [-0.06, 0.22, 0.26, 0.022],
      [0.01, 0.24, 0.2, 0.015],
    ]) {
      g.add(glowBit(r, 0xe0b0ff, x, y + dy, z));
    }
  },
  // 13 · Two-handed war hammer: ironbound block with rune plates and spikes.
  13(g, y) {
    shaft_(g, y, -0.2, 1.1, 0.055, 0.07, 0x4a3020);
    wrap_(g, y, -0.1, 5, 0.082);
    g.add(ball(0.095, WGOLD, 0, y, -0.24));
    spike(g, [0, y, -0.3], [0, 0, -1], 0.13, 0.05, WIRON);
    ring_(g, y, 1.05, 0.1, 0.12, WGOLD);
    ring_(g, y, 0.72, 0.08, 0.07, BRONZE);
    g.add(B(0.4, 0.7, 0.44, 0x6a6e78, 0, y, 1.35));
    for (const s of [-1, 1]) {
      g.add(
        B(0.47, 0.11, 0.51, WIRON, 0, y + s * 0.3, 1.35),
        B(0.48, 0.035, 0.52, WGOLD, 0, y + s * 0.235, 1.35),
        B(0.34, 0.08, 0.38, 0x8a8e98, 0, y + s * 0.385, 1.35),
        B(0.03, 0.3, 0.3, WIRON, s * 0.205, y, 1.35),
        mesh(geo('Box', 0.012, 0.2, 0.035), 0, s * 0.225, y, 1.35, MB(0xffa030)),
        mesh(geo('Box', 0.012, 0.1, 0.035), 0, s * 0.225, y + 0.03, 1.4, MB(0xffa030)).rotateX(0.8)
      );
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          g.add(ball(0.038, WGOLD, sx * 0.24, y + s * 0.3, 1.35 + sz * 0.19));
        }
      }
    }
    spike(g, [0, y, 1.57], [0, 0, 1], 0.3, 0.09, EDGE, 4);
  },
  // 14 · Long war spear: leaf blade with back barbs and a red tassel.
  14(g, y) {
    shaft_(g, y, -0.5, 2.0, 0.047, 0.047, 0x6b4a2a);
    wrap_(g, y, -0.06, 4, 0.066);
    ring_(g, y, 0.8, 0.062, 0.1, HIDE);
    spike(g, [0, y, -0.5], [0, 0, -1], 0.2, 0.055, STEEL);
    ring_(g, y, -0.48, 0.065, 0.07, BRONZE);
    ring_(g, y, 1.95, 0.085, 0.13, WGOLD);
    g.add(B(0.38, 0.055, 0.08, WGOLD, 0, y, 2.05), ball(0.075, BRONZE, 0, y, 2.06));
    for (const s of [-1, 1]) {
      spike(g, [0, y + s * 0.05, 2.12], [0, s, -0.75], 0.24, 0.055, STEEL, 4);
      spike(g, [s * 0.18, y, 2.05], [s, 0, 0.4], 0.11, 0.028, WGOLD, 4);
    }
    for (const [w, h, len, z, c] of [
      [0.075, 0.17, 0.26, 2.18, STEEL],
      [0.04, 0.19, 0.42, 2.43, EDGE],
    ]) {
      const m = mesh(geo('Cone', 1, 1, 4), c, 0, y, z);
      m.rotation.x = PI / 2;
      m.scale.set(w, c == EDGE ? len : 0.22, h);
      g.add(m);
    }
    g.add(B(0.09, 0.05, 0.4, STEEL, 0, y, 2.2));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      rod(
        g,
        [0, y, 1.88],
        [Math.cos(a) * 0.1, y - 0.09 + Math.sin(a) * 0.07, 1.62],
        0.022,
        0.008,
        i % 2 ? 0xd8402a : 0x9a2418,
        4
      );
    }
  },
  // 15 · Ice staff: frozen shaft crowned with a cluster of crystals.
  15(g, y) {
    shaft_(g, y, -0.1, 1.12, 0.05, 0.075, 0xd8e4f0);
    wrap_(g, y, -0.02, 3, 0.078);
    for (const z of [0.22, 0.7, 1.14]) {
      ring_(g, y, z, 0.105, 0.065, 0x5a8ac0);
    }
    bend(
      g,
      [
        [0, y, 0.28],
        [0.07, y, 0.46],
        [0, y + 0.072, 0.64],
        [-0.07, y, 0.82],
        [0, y - 0.075, 1.0],
      ],
      0.018,
      0.018,
      0x7ab0e0,
      5
    );
    spike(g, [0, y, -0.1], [0, 0, -1], 0.18, 0.055, 0xb8f0ff, 4);
    for (const [sx, sy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      spike(g, [sx * 0.08, y + sy * 0.08, 1.2], [sx * 0.55, sy * 0.55, 1], 0.42, 0.065, 0xb8f0ff, 4);
      spike(g, [sx * 0.07, y + sy * 0.07, 1.14], [sx, sy, -0.15], 0.2, 0.045, 0xe8fcff, 4);
    }
    const core = mesh(geo('Icosahedron', 0.2, 0), 0, 0, y, 1.4, MB(0x70d0ff)),
      tip = mesh(geo('Cone', 0.09, 0.4, 4), 0, 0, y, 1.7, MB(0xe8fcff));
    tip.rotation.x = PI / 2;
    g.add(core, tip);
  },
  // 16 · Necromancer rod: vertebrae shaft topped by a horned skull.
  16(g, y) {
    const DK = 0xb8a888,
      EY = 0x60ff90;
    shaft_(g, y, -0.14, 1.12, 0.042, 0.052, DK);
    wrap_(g, y, -0.04, 3, 0.062);
    for (const z of [0.28, 0.43, 0.58, 0.73, 0.88, 1.03]) {
      g.add(ball(0.075, WBONE, 0, y, z, [1, 1, 0.62]));
      spike(g, [0, y + 0.04, z], [0, 1, -0.5], 0.1, 0.03, DK, 4);
    }
    g.add(
      ball(0.19, WBONE, 0, y, 1.25, [1, 0.95, 1.05]),
      B(0.17, 0.09, 0.12, DK, 0, y - 0.15, 1.3),
      ball(0.026, 0x100810, 0, y - 0.045, 1.44)
    );
    for (const x of [-0.055, 0, 0.055]) {
      g.add(B(0.025, 0.04, 0.02, 0xf0e8d0, x, y - 0.105, 1.395));
    }
    for (const s of [-1, 1]) {
      g.add(
        ball(0.06, 0x100810, s * 0.075, y + 0.03, 1.405, [1, 1, 0.5]),
        glowBit(0.036, EY, s * 0.075, y + 0.03, 1.435)
      );
      bend(
        g,
        [
          [s * 0.14, y + 0.07, 1.22],
          [s * 0.32, y + 0.14, 1.2],
          [s * 0.4, y + 0.3, 1.27],
          [s * 0.34, y + 0.42, 1.36],
        ],
        0.058,
        0.008,
        DK,
        6
      );
    }
    spike(g, [0, y, -0.16], [0, 0, -1], 0.18, 0.045, WBONE, 5);
  },
  // 21 · Bard's rustic guitar: patched wooden body lying flat, long neck, pegs and strings.
  21(g, y) {
    const BODY = 0xb87a38,
      RIM = 0x5a3416,
      NECK = 0x4a2a14,
      PATCH = 0x8a5a2a,
      STR = 0xf0e8c8;
    for (const [r, z] of [
      [0.34, 0.16],
      [0.25, 0.6],
    ]) {
      g.add(TC(r, r, 0.12, RIM, 0, y, z, 16), TC(r - 0.035, r - 0.035, 0.135, BODY, 0, y, z, 16));
    }
    g.add(
      B(0.28, 0.13, 0.24, BODY, 0, y, 0.4),
      TC(0.085, 0.085, 0.012, 0x1c1008, 0, y + 0.071, 0.42, 12),
      mesh(geo('Torus', 0.104, 0.014, 4, 14), WGOLD, 0, y + 0.072, 0.42).rotateX(PI / 2),
      B(0.22, 0.035, 0.06, NECK, 0, y + 0.078, 0.07)
    );
    g.add(
      B(0.095, 0.065, 0.74, NECK, 0, y + 0.025, 1.02),
      B(0.17, 0.06, 0.24, RIM, 0, y + 0.025, 1.48),
      B(0.11, 0.012, 0.12, PATCH, 0.13, y + 0.069, 0.1),
      B(0.07, 0.012, 0.09, 0x3f6a30, -0.14, y + 0.069, 0.24)
    );
    for (let i = 0; i < 5; i++) {
      g.add(B(0.1, 0.012, 0.012, WGOLD, 0, y + 0.062, 0.76 + i * 0.13));
    }
    for (const x of [-0.03, 0, 0.03]) {
      g.add(B(0.007, 0.007, 1.34, STR, x, y + 0.085, 0.79));
    }
    for (const s of [-1, 1]) {
      for (const z of [1.4, 1.52]) {
        g.add(ball(0.032, WBONE, s * 0.11, y + 0.025, z));
      }
    }
    rod(g, [0.07, y + 0.03, 1.55], [0.13, y - 0.2, 1.58], 0.014, 0.008, 0xd86a1a, 4);
  },
  // 22 · Priest staff: ivory shaft with gold bands, a halo around a glowing white orb and two short wings.
  22(g, y) {
    const IV = 0xf4efe0,
      GD = 0xe8c45a,
      GL = 0xfff2b0;
    shaft_(g, y, -0.16, 1.1, 0.042, 0.052, IV);
    wrap_(g, y, -0.04, 3, 0.062);
    for (const z of [0.26, 0.62, 0.98]) {
      ring_(g, y, z, 0.075, 0.05, GD);
    }
    g.add(ball(0.07, GD, 0, y, -0.18));
    spike(g, [0, y, -0.2], [0, 0, -1], 0.12, 0.04, GD, 5);
    ring_(g, y, 1.12, 0.1, 0.1, GD);
    for (const s of [-1, 1]) {
      bend(
        g,
        [
          [s * 0.07, y, 1.14],
          [s * 0.24, y, 1.22],
          [s * 0.28, y, 1.42],
          [s * 0.2, y, 1.6],
          [s * 0.07, y, 1.68],
        ],
        0.045,
        0.016,
        GD,
        6
      );
      bend(
        g,
        [
          [s * 0.22, y, 1.2],
          [s * 0.4, y, 1.26],
          [s * 0.46, y, 1.44],
        ],
        0.032,
        0.006,
        IV,
        5
      );
    }
    g.add(
      mesh(geo('Torus', 0.2, 0.016, 5, 20), 0, 0, y, 1.38, MB(GL)),
      mesh(geo('Icosahedron', 0.13, 1), 0, 0, y, 1.38, MB(0xffffff)),
      glowBit(0.045, GL, 0, y, 1.74)
    );
    spike(g, [0, y, 1.66], [0, 0, 1], 0.16, 0.035, GD, 4);
  },
  // 23 · Mud Cultist (one per hand): a heavy glob of mud swallowing the fist.
  23(g, y) {
    g.add(
      ball(0.25, 0x7a5230, 0, y - 0.05, 0.04, [1, 0.95, 1.1]),
      ball(0.14, 0x4a301c, 0.13, y + 0.05, 0.1),
      ball(0.12, 0xa8784a, -0.12, y - 0.1, 0.14),
      ball(0.09, 0x4a301c, -0.05, y + 0.15, -0.06),
      ball(0.07, 0x7a5230, 0.04, y - 0.3, 0.08, [1, 1.5, 1])
    );
  },
  // 17 · Dual daggers (one per hand): wicked curved blade with a violet edge and a notched spine.
  17(g, y) {
    shaft_(g, y, -0.07, 0.17, 0.042, 0.045, 0x2a1a30);
    wrap_(g, y, -0.04, 3, 0.052);
    g.add(B(0.1, 0.1, 0.06, 0x8c8f96, 0, y, 0.19), ball(0.058, 0x70ff40, 0, y, -0.1));
    for (const s of [-1, 1]) {
      spike(g, [s * 0.04, y, 0.19], [s, 0, 0.6], 0.16, 0.035, 0x8c8f96, 4);
    }
    blade(
      g,
      [
        [y, 0.22],
        [y - 0.015, 0.44],
        [y + 0.01, 0.66],
        [y + 0.08, 0.82],
      ],
      0.16,
      0xb8bcc8,
      0xb878f0
    );
    for (const z of [0.34, 0.5]) {
      spike(g, [0, y + 0.07, z], [0, 0.6, -1], 0.09, 0.028, 0xd8dce4, 4);
    }
  },
};
