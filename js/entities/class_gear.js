// Class outfits: each class dresses the orc in its own gear. Coordinates are in fig()'s bone spaces: torso (up, origin
// at the hips), head (hd), arms (aL/wp, hand at y -.69), legs (lL/lR, foot at y -.6); +z is front.
const _GY = V(0, 1, 0);
// A tapered cylinder from a to b (radius ra at a, rb at b).
function rod(par, a, b, ra, rb, c, s = 6) {
  const A = V(...a),
    d = V(...b).sub(A),
    l = d.length() || 1e-3,
    m = TC(rb == null ? ra : rb, ra, l, c, A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2, s);
  m.quaternion.setFromUnitVectors(_GY, d.divideScalar(l));
  par.add(m);
  return m;
}
// A bent limb (horn, antler, strap) through several points, tapering from r0 to r1.
function bend(par, pts, r0, r1, c, s) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    rod(par, pts[i], pts[i + 1], r0 + ((r1 - r0) * i) / n, r0 + ((r1 - r0) * (i + 1)) / n, c, s);
  }
}
const gGlow = (m, c) => ((m.material = MB(c)), m);
const rotY = (m, a) => ((m.rotation.y = a), m);
// Shared body-fitting pieces; sizes adapt to the female build (narrower torso, thinner limbs).
function gearKit(o, up, hd, aL, wp, lL, lR) {
  const f = !!o.fem,
    fo = f && o.tusk && !o.skel,
    th = f ? 0.88 : 1,
    W = f ? 0.9 : 1,
    Z = f ? 0.88 : 1,
    ax = f ? 0.56 : 0.62,
    arms = [aL, wp],
    legs = [lL, lR];
  const K = {
    f, // female build
    th, // limb thickness scale
    W, // torso width scale
    Z, // torso depth scale
    ax, // shoulder x offset
    arms, // [left, right] arm bones
    legs, // [left, right] leg bones
    // Chest shell over the pecs and a waist shell over the tunic.
    chest: (c, k = 1) =>
      fo
        ? up.add(
            SP(0.2 * k, c, -0.15, 0.84, 0.2, [1, 1.05, 0.95], [0.3, 0, 0]),
            SP(0.2 * k, c, 0.15, 0.84, 0.2, [1, 1.05, 0.95], [0.3, 0, 0]),
            TC(0.4 * k, 0.37 * k, 0.2, c, 0, 0.82, 0.05, 10, [1, 1, 0.7]),
            TC(0.34 * k, 0.4 * k, 0.1, c, 0, 0.95, 0.05, 10, [1, 1, 0.7]),
            TC(0.32 * k, 0.31 * k, 0.05, c, 0, 0.71, 0.05, 10, [1, 1, 0.7])
          )
        : up.add(
            f
              ? SP(0.52 * k, c, 0, 0.8, 0.05, [1, 0.7, 0.78], [0.12, 0, 0])
              : SP(0.55 * k, c, 0, 0.8, 0.08, [1.06, 0.62, 0.7], [0.22, 0, 0])
          ),
    waist: (c, k = 1) =>
      up.add(
        fo
          ? TC(0.26 * k, 0.37 * k, 0.5, c, 0, 0.32, 0, 10, [1, 1, 0.74])
          : f
            ? TC(0.31 * k, 0.36 * k, 0.52, c, 0, 0.32, 0, 9, [1, 1, 0.76])
            : TC(0.39 * k, 0.44 * k, 0.52, c, 0, 0.32, 0, 9, [1, 1, 0.72])
      ),
    // Open robe skirt hanging from the belt.
    skirt: (c, len, rt = 0.44, rb = 0.6, y = 0.08) => {
      const m = mesh(geo('Cylinder', rt * W, rb * W, len, 14, 1, true), c, 0, y - len / 2, 0);
      m.scale.z = 0.82;
      up.add(m);
      return m;
    },
    hem: (c, y, r, t = 0.05) => {
      const m = mesh(geo('Torus', r, t, 5, 16), c, 0, y, 0);
      m.rotation.x = PI / 2;
      m.scale.set(W, 0.82 * W, 1);
      up.add(m);
      return m;
    },
    // Iron slave collar with a ring at the throat; chain: a few broken links down the chest.
    slave: (c, chain) => {
      up.add(
        TC(0.25 * W, 0.27 * W, 0.11, c, 0, 1.15, 0.01, 10, [1.05, 1, 0.95]),
        TC(0.276 * W, 0.276 * W, 0.03, 0x3a3c42, 0, 1.12, 0.01, 10, [1.05, 1, 0.95]),
        mesh(geo('Torus', 0.05, 0.016, 4, 8), c, 0, 1.07, 0.27 * Z)
      );
      if (chain) {
        [
          [1.01, 0.34],
          [0.94, 0.385],
          [0.87, 0.41],
          [0.8, 0.425],
        ].forEach(([y, z], i) =>
          up.add(
            TC(0.045, 0.045, 0.022, c, (i % 2) * 0.015, y, z * Z, 6, null, [i % 2 ? 0 : PI / 2, 0, i % 2 ? PI / 2 : 0])
          )
        );
      }
    },
    cape: (c, len = 1.15, w = 0.42) =>
      up.add(TC(w * 0.85 * W, w * 1.3 * W, len, c, 0, 1.02 - len / 2, -0.47 * Z, 8, [1, 1, 0.18], [0.13, 0, 0])),
    collar: (c, r = 0.5, y = 1.1, h = 0.2) => up.add(TC(r * 0.72 * W, r * W, h, c, 0, y, -0.03, 10, [1.08, 1, 0.86])),
    // Ring of fur/moss/bone lumps around the shoulders, leaving the chest open.
    mantle: (cols, r = 0.17, n = 16, gap = 0.28) => {
      for (let i = 0; i < n; i++) {
        const a = (i * PI * 2) / n,
          x = Math.sin(a) * 0.54 * W,
          z = Math.cos(a) * 0.36 * Z - 0.05;
        if (z > 0.2 && Math.abs(x) < gap) {
          continue;
        }
        up.add(SP(r, cols[i % cols.length], x, z > 0 ? 0.98 : 1.04, z, [1, 0.7, 1]));
      }
    },
    hood: (c, trim, peak = 0.45, tilt = -1.1) => {
      hd.add(HS(0.34, c, 0, 0.1, -0.03, [1.04, 1.08, 1.1]), SP(0.33, c, 0, -0.02, -0.11, [1.04, 1, 1]));
      if (trim != null) {
        hd.add(TC(0.352, 0.356, 0.05, trim, 0, 0.1, -0.03, 12, [1.04, 1, 1.1]));
      }
      if (peak) {
        hd.add(CN(0.15, peak, 6, c, 0, 0.3, -0.3).rotateX(tilt));
      }
    },
    sleeves: (c, cuff = c) => {
      for (const a of arms) {
        a.add(TC(0.18 * th, 0.2 * th, 0.38, c, 0, -0.21, 0, 8), TC(0.21 * th, 0.28 * th, 0.24, cuff, 0, -0.47, 0, 8));
      }
    },
    bracers: (c, y = -0.47, h = 0.26) => {
      for (const a of arms) {
        a.add(TC(0.155 * th, 0.185 * th, h, c, 0, y, 0, 8));
      }
    },
    gloves: (c, k = 1.12) => {
      for (const a of arms) {
        a.add(SP(0.17 * k, c, 0, -0.69, 0.01, [1, 1.05, 1.05]));
      }
    },
    pants: (c) => {
      for (const l of legs) {
        l.add(TC(0.185 * th, 0.155 * th, 0.4, c, 0, -0.19, 0, 8));
      }
    },
    greaves: (c, knee = c) => {
      for (const l of legs) {
        l.add(TC(0.15 * th, 0.172 * th, 0.26, c, 0, -0.45, 0, 8), SP(0.1, knee, 0, -0.31, 0.12, [1, 1, 0.8]));
      }
    },
    boots: (c, k = 1.08) => {
      for (const l of legs) {
        l.add(
          SP(0.17 * k, c, 0, -0.6, 0.06, [1, 0.72, 1.35]),
          SP(0.1 * k, c, 0, -0.64, 0.24, [1.1, 0.6, 1]),
          TC(0.16 * th, 0.17 * th, 0.2, c, 0, -0.47, 0, 8)
        );
      }
    },
    // Layered plate pauldron (top plate, trim rim, two lames below) on side sx.
    pauldron: (sx, c, trim, s = 1, lame = c) => {
      s *= fo ? 0.82 : 1;
      const x = sx * (ax + 0.04),
        r = [0, 0, -sx * 0.32];
      up.add(
        HS(0.33 * s, c, x, 0.97, 0, [1.15, 1, 1.15], r),
        TC(0.345 * s, 0.355 * s, 0.06, trim, x, 0.965, 0, 10, [1.15, 1, 1.15], r),
        HS(0.29 * s, lame, sx * (ax + 0.11), 0.83, 0, [1.05, 0.8, 1.1], [0, 0, -sx * 0.58]),
        HS(0.25 * s, c, sx * (ax + 0.16), 0.71, 0, [1, 0.7, 1.05], [0, 0, -sx * 0.78])
      );
    },
  };
  K.fo = fo;
  return K;
}
// Priest outfit colours, also read by priestDyeMarks to find the clothes.
const PRIEST_DRESS = { WH: 0xf6f2e8, SH: 0xd8d2c4, GD: 0xe8c45a, GL: 0xfff2b0 };
// Violet dye of the empowered priest. Figures bake into shared geometry, so clothes (1) and glowing bits (2) are
// tagged before baking; each priest then gets its own materials with a dye strength.
function priestDyeMarks(g, o, leather) {
  const { WH, SH, GD, GL } = PRIEST_DRESS,
    cloth = new Set([WH, SH, GD, leather, new THREE.Color(leather).multiplyScalar(0.6).getHex()]),
    glows = new Set([o.eye, GL]);
  (function walk(n) {
    if (n.userData.hand) {
      return;
    }
    if (n.isMesh) {
      const c = n.material.color.getHex();
      if (n.material.isMeshBasicMaterial) {
        if (glows.has(c)) {
          n.userData.dye = 2;
        }
      } else if (cloth.has(c)) {
        n.userData.dye = 1;
      }
    }
    for (const ch of n.children) {
      walk(ch);
    }
  })(g);
}
function priestDyeMat(src, u) {
  const m = own(src.clone()),
    base = src.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(src, s, r);
    s.uniforms.prDye = u;
    s.vertexShader =
      'attribute float dye;\nuniform float prDye;\n' +
      s.vertexShader.replace(
        '#include <color_vertex>',
        [
          '#include <color_vertex>',
          'if(dye>.5){',
          'float l=dot(vColor.rgb,vec3(.3,.59,.11));',
          'vColor.rgb=mix(vColor.rgb,dye>1.5?vec3(.72,.25,1.):vec3(.2,.035,.34)*(.4+.9*l),prDye);',
          '}',
        ].join('\n')
      );
  };
  m.customProgramCacheKey = () => 'priest_dye_' + src.type;
  return m;
}
// Gives a priest figure its own dye materials; the strength lives in g.userData.dye.
function priestDyeSetup(g) {
  const u = { value: 0 },
    mats = new Map();
  g.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.dye) {
      return;
    }
    let d = mats.get(m.material);
    if (!d) {
      mats.set(m.material, (d = priestDyeMat(m.material, u)));
    }
    m.material = d;
  });
  g.userData.dye = u;
}
const priestDyeSet = (pl, k) => {
  const u = pl.g && pl.g.userData.dye;
  if (u) {
    u.value = k;
  }
};
// Class gear by class id; the figure builder looks it up with CLASS_IDS[o.cls].
const CLASS_GEAR = {
  // Warrior axe — berserker: horned iron helm, war paint, wolf-fur mantle, crossed harness, spiked bracers.
  axe: (K, o, up, hd) => {
    const IR = 0x5c5f66,
      BZ = 0xb07a3a,
      FU = 0x8f8678,
      FD = 0x5a544c,
      LT = 0x5a3820,
      BN = 0xeee4cc,
      RD = 0xb81e1e,
      Z = K.Z;
    hd.add(
      HS(0.315, IR, 0, 0.1, -0.02, [1.03, 1.05, 1.1]),
      TC(0.325, 0.33, 0.075, BZ, 0, 0.11, -0.02, 12, [1.03, 1, 1.1]),
      B(0.06, 0.24, 0.05, IR, 0, 0.03, 0.33),
      B(0.035, 0.12, 0.02, RD, 0.11, -0.04, 0.215),
      B(0.035, 0.12, 0.02, RD, -0.11, -0.04, 0.215),
      B(0.03, 0.09, 0.02, RD, 0, -0.15, 0.3)
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      hd.add(SP(0.024, 0xd8c080, Math.sin(a) * 0.34 * 1.03, 0.11, -0.02 + Math.cos(a) * 0.34 * 1.1));
    }
    for (const sx of [-1, 1]) {
      bend(
        hd,
        [
          [sx * 0.27, 0.2, -0.02],
          [sx * 0.42, 0.29, 0.02],
          [sx * 0.53, 0.46, 0.07],
          [sx * 0.52, 0.64, 0.14],
          [sx * 0.45, 0.77, 0.2],
        ],
        0.085,
        0.018,
        BN
      );
      hd.add(TC(0.095, 0.095, 0.06, BZ, sx * 0.29, 0.215, -0.015, 8, null, [0, 0, -sx * 1.1]));
      bend(
        up,
        [
          [sx * 0.36, 1.06, 0.2 * Z],
          [sx * 0.12, 0.8, 0.43 * Z],
          [-sx * 0.14, 0.55, 0.36 * Z],
          [-sx * 0.3, 0.3, 0.3],
          [-sx * 0.4, 0.1, 0.3],
        ],
        0.04,
        0.04,
        LT,
        5
      );
    }
    K.mantle([FU, FD], 0.18);
    up.add(
      TC(0.32 * K.W, 0.46 * K.W, 0.85, FU, 0, 0.58, -0.45 * Z, 7, [1, 1, 0.2], [0.14, 0, 0]),
      TC(0.1, 0.1, 0.05, IR, 0, 0.68, 0.41 * Z, 8, null, [PI / 2 - 0.3, 0, 0]),
      SP(0.045, BZ, 0, 0.69, 0.44 * Z),
      B(0.2, 0.17, 0.05, BZ, 0, 0.05, 0.3),
      SP(0.05, IR, 0, 0.05, 0.33)
    );
    K.bracers(LT);
    [
      [K.arms[0], -1],
      [K.arms[1], 1],
    ].forEach(([a, sx]) => {
      a.add(
        TC(0.17 * K.th, 0.2 * K.th, 0.04, IR, 0, -0.38, 0, 8),
        TC(0.18 * K.th, 0.21 * K.th, 0.04, IR, 0, -0.57, 0, 8)
      );
      for (const y of [-0.42, -0.52]) {
        a.add(CN(0.03, 0.12, 4, 0xd0d0d0, sx * 0.2 * K.th, y, 0).rotateZ((-sx * PI) / 2));
      }
    });
    for (const l of K.legs) {
      l.add(SP(0.17, FU, 0, -0.5, 0, [1.2 * K.th, 0.5, 1.2 * K.th]));
    }
  },
  // Shaman mace — keeps the feathered headdress; adds bone armlets and painted anklets.
  shaman: (K) => {
    const BN = 0xe8dcc0,
      RD = 0xd8402a,
      TQ = 0x2a9ab0;
    for (const a of K.arms) {
      for (const y of [-0.38, -0.56]) {
        a.add(TC(0.165 * K.th, 0.18 * K.th, 0.05, BN, 0, y, 0, 8));
      }
      a.add(SP(0.04, TQ, 0, -0.47, 0.17 * K.th), B(0.2 * K.th, 0.03, 0.02, 0xf0e8d0, 0, -0.15, 0.16 * K.th));
    }
    for (const l of K.legs) {
      l.add(
        TC(0.165 * K.th, 0.17 * K.th, 0.06, RD, 0, -0.36, 0, 8),
        CN(0.035, 0.2, 4, BN, 0.1, -0.42, 0.12).rotateZ(PI),
        CN(0.035, 0.2, 4, BN, -0.1, -0.42, 0.12).rotateZ(PI)
      );
    }
  },
  // Hunter's bow — ranger: pointed hood, capelet, leather jerkin, quiver on the back, archer's bracer.
  bow: (K, o, up, hd, aL) => {
    const HG = 0x5a4228,
      HD = 0x3a2a1a,
      LT = 0x7a5230,
      LD = 0x4a3220,
      FE = 0xe8e0c8,
      RD = 0xc03028,
      MT = 0x9a9ca4,
      Z = K.Z;
    K.hood(HG, HD, 0.5, -1.15);
    K.collar(HG, 0.52, 1.08, 0.24);
    K.chest(LT, 0.98);
    K.waist(LT);
    for (const y of [0.18, 0.3, 0.42]) {
      up.add(B(0.13, 0.022, 0.025, LD, 0, y, 0.31 * Z));
    }
    bend(
      up,
      [
        [-0.34, 1.08, 0.18 * Z],
        [-0.12, 0.82, 0.44 * Z],
        [0.16, 0.52, 0.35 * Z],
        [0.36, 0.2, 0.29],
      ],
      0.04,
      0.04,
      LD,
      5
    );
    const q = new THREE.Group();
    q.position.set(0.22 * K.W, 0.64, -0.54 * Z);
    q.rotation.set(-0.15, 0, -0.38);
    q.scale.setScalar(1.25);
    q.add(
      TC(0.12, 0.1, 0.75, LT, 0, 0, 0, 8),
      TC(0.13, 0.13, 0.05, LD, 0, 0.36, 0, 8),
      TC(0.115, 0.115, 0.05, LD, 0, -0.36, 0, 8),
      B(0.03, 0.6, 0.02, LD, 0, 0, 0.12)
    );
    for (let i = 0; i < 5; i++) {
      const dx = ((i % 3) - 1) * 0.05,
        dz = i < 3 ? 0.03 : -0.04;
      q.add(TC(0.012, 0.012, 0.3, 0xc8a870, dx, 0.5, dz, 4), B(0.012, 0.11, 0.07, i % 2 ? RD : FE, dx, 0.6, dz));
    }
    up.add(q);
    up.add(
      B(0.16, 0.18, 0.12, LT, 0.42 * K.W, -0.04, 0.17),
      B(0.17, 0.06, 0.13, LD, 0.42 * K.W, 0.05, 0.17),
      TC(0.035, 0.035, 0.2, LD, -0.43 * K.W, -0.04, 0.14, 6),
      CN(0.035, 0.24, 4, MT, -0.43 * K.W, -0.26, 0.14).rotateZ(PI)
    );
    aL.add(TC(0.16 * K.th, 0.2 * K.th, 0.34, LT, 0, -0.47, 0, 8));
    for (const y of [-0.36, -0.47, -0.58]) {
      aL.add(TC(0.205 * K.th * (1 + (y + 0.58) * 0.3), 0.205 * K.th, 0.03, LD, 0, y, 0, 8));
    }
    K.gloves(LD, 1.06);
    for (const l of K.legs) {
      l.add(
        TC(0.16 * K.th, 0.168 * K.th, 0.24, 0xb8a888, 0, -0.44, 0, 8),
        TC(0.17 * K.th, 0.17 * K.th, 0.03, LD, 0, -0.38, 0, 8),
        TC(0.17 * K.th, 0.17 * K.th, 0.03, LD, 0, -0.5, 0, 8)
      );
    }
    K.boots(LD);
  },
  // Druid staff — antler crown with a leaf wreath, moss mantle, leaf skirt, bark bracers, a glowing seed.
  druid: (K, o, up, hd) => {
    const LV = [0x8a4a22, 0xa8682e, 0x6e3a1c],
      BK = 0x6a4a2e,
      BD = 0x4a3420,
      AN = 0xd8c8a0,
      MO = 0x6a5a40,
      GL = 0xffb060,
      Z = K.Z;
    hd.add(TC(0.29, 0.3, 0.06, BK, 0, 0.17, -0.01, 10, [1.02, 1, 1.08]), gGlow(SP(0.035, 0, 0, 0.25, 0.19), GL));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2,
        l = I(0.065, LV[i % 3], Math.sin(a) * 0.31, 0.2, -0.01 + Math.cos(a) * 0.33);
      l.scale.set(1, 0.6, 1.5);
      l.rotation.y = a;
      hd.add(l);
    }
    for (const sx of [-1, 1]) {
      bend(
        hd,
        [
          [sx * 0.17, 0.25, -0.05],
          [sx * 0.28, 0.45, -0.08],
          [sx * 0.36, 0.66, -0.04],
          [sx * 0.48, 0.84, -0.1],
        ],
        0.05,
        0.018,
        AN
      );
      rod(hd, [sx * 0.29, 0.48, -0.08], [sx * 0.2, 0.68, 0.06], 0.03, 0.012, AN);
      rod(hd, [sx * 0.37, 0.68, -0.05], [sx * 0.32, 0.88, 0.05], 0.025, 0.01, AN);
      rod(hd, [sx * 0.42, 0.75, -0.07], [sx * 0.62, 0.82, -0.02], 0.022, 0.01, AN);
    }
    K.mantle([MO, LV[2], 0x5a4a30], 0.16);
    for (let i = 0; i < 16; i += 2) {
      const a = (i * PI) / 8,
        x = Math.sin(a) * 0.6 * K.W,
        z = Math.cos(a) * 0.4 * Z - 0.05;
      if (z > 0.2 && Math.abs(x) < 0.3) {
        continue;
      }
      up.add(CN(0.09, 0.3, 4, LV[i % 3], x, 0.84, z).rotateX(PI));
    }
    K.waist(0x5a5a34);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8,
        x = Math.sin(a) * 0.48 * K.W,
        z = Math.cos(a) * 0.38 * Z;
      up.add(SP(0.5, LV[i % 3], x, -0.18, z, [0.15, 0.4, 0.05], [0, a, 0]));
    }
    up.add(
      TC(0.49, 0.47, 0.09, BD, 0, 0.07, 0, 10, [1, 1, 0.66]),
      TC(0.1, 0.1, 0.04, BK, 0, 0.66, 0.42 * Z, 8, null, [PI / 2 - 0.3, 0, 0]),
      gGlow(I(0.055, 0, 0, 0.67, 0.45 * Z), GL)
    );
    bend(
      up,
      [
        [-0.2, 1.06, 0.2 * Z],
        [-0.08, 0.82, 0.42 * Z],
        [0, 0.72, 0.43 * Z],
      ],
      0.012,
      0.012,
      BD,
      4
    );
    bend(
      up,
      [
        [0.2, 1.06, 0.2 * Z],
        [0.08, 0.82, 0.42 * Z],
        [0, 0.72, 0.43 * Z],
      ],
      0.012,
      0.012,
      BD,
      4
    );
    up.add(
      TC(0.03, 0.04, 0.1, 0xf0e8d0, -0.46 * K.W, 1.08, -0.14, 6),
      HS(0.08, 0xc03028, -0.46 * K.W, 1.12, -0.14, [1, 0.7, 1]),
      TC(0.02, 0.03, 0.07, 0xf0e8d0, -0.38 * K.W, 1.1, -0.24, 6),
      HS(0.055, 0xd8a030, -0.38 * K.W, 1.13, -0.24, [1, 0.7, 1])
    );
    K.bracers(BK);
    for (const a of K.arms) {
      for (const y of [-0.4, -0.54]) {
        a.add(TC(0.19 * K.th, 0.19 * K.th, 0.03, BD, 0, y, 0, 8));
      }
      for (let j = 0; j < 7; j++) {
        const t = j * 1.3;
        a.add(
          SP(0.04, LV[j % 3], Math.sin(t) * 0.17 * K.th, -0.06 - j * 0.05, Math.cos(t) * 0.17 * K.th, [1, 0.7, 1.4])
        );
      }
    }
    for (const l of K.legs) {
      l.add(TC(0.15 * K.th, 0.16 * K.th, 0.2, 0x8a7a5a, 0, -0.44, 0, 8));
      for (let j = 0; j < 6; j++) {
        const a = (j * PI) / 3;
        l.add(SP(0.5, LV[j % 3], Math.sin(a) * 0.17, -0.36, Math.cos(a) * 0.17, [0.09, 0.18, 0.03], [0, a, 0]));
      }
    }
  },
  // Claws — feral punk: mohawk and spiked pads, claw scars, fang necklace, wraps, knee spikes.
  claws: (K, o, up, hd) => {
    const BN = 0xeee4cc,
      WR = 0xd8d0c0,
      BL = 0x8a1a1a,
      DK = 0x18181b,
      ST = 0xd8dce4,
      Z = K.Z;
    for (let i = 0; i < 3; i++) {
      const m = B(0.022, 0.22, 0.02, 0x5a1414, -0.07 - i * 0.05, 0.06, 0.25 - i * 0.012);
      m.rotation.z = -0.5;
      hd.add(m);
    }
    hd.add(B(0.12, 0.03, 0.02, 0x101010, 0.12, -0.03, 0.22), B(0.12, 0.03, 0.02, 0x101010, -0.12, -0.03, 0.22));
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.2,
        x = Math.sin(a) * 0.4 * K.W,
        z = Math.cos(a) * 0.42 * Z - 0.02,
        y = 1.0 - Math.abs(i) * 0.01;
      up.add(i % 2 ? SP(0.04, BL, x, y, z) : CN(0.04, 0.17, 5, BN, x, y - 0.07, z).rotateZ(PI));
    }
    bend(
      up,
      [
        [-0.42 * K.W, 1.0, 0.15 * Z],
        [-0.2 * K.W, 1.0, 0.38 * Z],
        [0, 1.0, 0.42 * Z],
        [0.2 * K.W, 1.0, 0.38 * Z],
        [0.42 * K.W, 1.0, 0.15 * Z],
      ],
      0.02,
      0.02,
      0x2a2a2e,
      4
    );
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3;
      up.add(
        TC(0.035, 0.035, 0.02, 0x8c8f96, Math.sin(a) * 0.47, -0.02 - Math.cos(i) * 0.02, Math.cos(a) * 0.3, 6, null, [
          i % 2 ? PI / 2 : 0,
          a,
          0,
        ])
      );
    }
    K.bracers(WR, -0.48, 0.3);
    for (const a of K.arms) {
      a.add(
        B(0.08, 0.05, 0.02, BL, 0, -0.43, 0.17 * K.th),
        TC(0.195 * K.th, 0.195 * K.th, 0.03, 0xb8b0a0, 0, -0.38, 0, 8),
        TC(0.2 * K.th, 0.2 * K.th, 0.03, 0xb8b0a0, 0, -0.55, 0, 8)
      );
    }
    K.pants(0x2a2a35);
    for (const l of K.legs) {
      l.add(
        SP(0.11, DK, 0, -0.3, 0.13, [1, 1, 0.8]),
        CN(0.04, 0.16, 4, ST, 0, -0.3, 0.24).rotateX(PI / 2),
        TC(0.19 * K.th, 0.19 * K.th, 0.03, 0x5a1a1a, 0, -0.08, 0, 8)
      );
    }
  },
  // Guardian shield — arena slave: whip scars, collar with broken chain, headband, one pauldron, straps, rope belt.
  guardian: (K, o, up, hd) => {
    const IR = 0x5c6068,
      RU = 0x8a5a34,
      LT = 0x5a3a20,
      LD = 0x3e2814,
      WR = 0xc8bca0,
      CL = o.cloth,
      Z = K.Z,
      W = K.W;
    hd.add(TC(0.29, 0.3, 0.06, CL, 0, 0.15, -0.02, 10, [1.02, 1, 1.08]));
    for (const sx of [-1, 1]) {
      hd.add(SP(0.5, CL, sx * 0.06, 0.06, -0.33, [0.07, 0.2, 0.04], [0.3, 0, sx * 0.35]));
    }
    hd.add(B(0.025, 0.2, 0.02, 0x3a2418, 0.13, 0.06, 0.255).rotateZ(0.45));
    K.slave(IR, 1);
    {
      const x = -(K.ax + 0.03),
        r = [0, 0, 0.35];
      up.add(
        HS(0.28, LT, x, 0.95, 0, [1.1, 0.9, 1.1], r),
        TC(0.29, 0.3, 0.04, LD, x, 0.945, 0, 10, [1.1, 1, 1.1], r),
        HS(0.24, IR, x - 0.08, 0.82, 0, [1, 0.7, 1.05], [0, 0, 0.6]),
        SP(0.04, RU, x + 0.04, 1.12, 0.14),
        SP(0.04, RU, x + 0.06, 1.1, -0.14)
      );
    }
    bend(
      up,
      [
        [-0.42 * W, 1.02, 0.2 * Z],
        [-0.15, 0.84, 0.43 * Z],
        [0.15, 0.54, 0.37 * Z],
        [0.38 * W, 0.24, 0.3],
      ],
      0.035,
      0.035,
      LD,
      5
    );
    bend(
      up,
      [
        [-0.42 * W, 1.02, -0.2 * Z],
        [-0.15, 0.84, -0.38 * Z],
        [0.15, 0.54, -0.34 * Z],
        [0.38 * W, 0.24, -0.28],
      ],
      0.035,
      0.035,
      LD,
      5
    );
    if (!K.f) {
      for (const [x, y, z, a] of [
        [0.16, 0.9, 0.39, 0.6],
        [0.24, 0.82, 0.38, 0.5],
        [-0.2, 0.66, 0.36, -0.5],
      ]) {
        up.add(B(0.028, 0.2, 0.02, 0x4a3220, x, y, z).rotateZ(a));
      }
    }
    {
      const rp = mesh(geo('Torus', 0.475, 0.035, 4, 16), 0xa08a60, 0, 0.14, 0);
      rp.rotation.x = PI / 2;
      rp.scale.set(1, 0.64, 1);
      up.add(rp, SP(0.06, 0xa08a60, 0.12, 0.13, 0.31), SP(0.5, 0xa08a60, 0.15, 0.02, 0.31, [0.05, 0.18, 0.03]));
    }
    K.bracers(WR, -0.47, 0.24);
    for (const a of K.arms) {
      for (const y of [-0.4, -0.53]) {
        a.add(TC(0.19 * K.th, 0.19 * K.th, 0.025, LD, 0, y, 0, 8));
      }
    }
    for (const l of K.legs) {
      l.add(
        TC(0.15 * K.th, 0.165 * K.th, 0.2, WR, 0, -0.45, 0, 8),
        TC(0.168 * K.th, 0.168 * K.th, 0.025, LD, 0, -0.4, 0, 8),
        TC(0.168 * K.th, 0.168 * K.th, 0.025, LD, 0, -0.5, 0, 8)
      );
    }
  },
  // Fire staff — pyromancer: tall crimson hood, burning brazier pauldrons, robe with gold trim, grimoire.
  fire: (K, o, up, hd) => {
    const RB = 0x7a1810,
      RD = 0x4a0e0a,
      GD = 0xd8a040,
      CH = 0x2a2220,
      FL = [0xff4a10, 0xff8a20, 0xffd040],
      EM = 0xff6a10,
      Z = K.Z;
    K.hood(RB, GD, 0);
    hd.add(CN(0.22, 0.62, 7, RB, 0, 0.5, -0.12).rotateX(-0.5), gGlow(I(0.045, 0, 0, 0.3, 0.29), EM));
    up.add(
      TC(0.3, 0.44, 0.26, RD, 0, 1.15, -0.04, 10, [1.1, 1, 0.9]),
      TC(0.305, 0.305, 0.03, GD, 0, 1.28, -0.04, 10, [1.1, 1, 0.9])
    );
    for (const sx of [-1, 1]) {
      const x = sx * (K.ax + 0.02);
      up.add(
        HS(0.27, CH, x, 0.96, 0, [1.1, 0.9, 1.1], [0, 0, -sx * 0.35]),
        TC(0.29, 0.3, 0.05, GD, x, 0.955, 0, 10, [1.1, 1, 1.1], [0, 0, -sx * 0.35])
      );
      [
        [0, 0.06, 0.32, 0],
        [-0.08, -0.06, 0.22, 1],
        [0.08, -0.05, 0.24, 1],
        [0, -0.08, 0.16, 2],
        [0.02, 0.1, 0.14, 2],
      ].forEach(([dx, dz, h, c]) =>
        up.add(CN((0.07 * h) / 0.3 + 0.02, h, 5, 0, x + dx - sx * 0.04, 1.14 + h / 2, dz, MB(FL[c])))
      );
    }
    K.chest(RB, 0.97);
    K.waist(RB);
    K.skirt(RB, 0.58, 0.44, 0.6);
    K.hem(GD, -0.5, 0.6 * 0.96, 0.035);
    up.add(
      TC(0.48, 0.47, 0.13, o.cloth, 0, 0.08, 0, 10, [1, 1, 0.66]),
      B(0.1, 0.38, 0.03, o.cloth, 0.14, -0.16, 0.34),
      B(0.1, 0.3, 0.03, o.cloth, 0.26, -0.13, 0.31)
    );
    up.add(
      TC(0.11, 0.11, 0.04, GD, 0, 0.72, K.f ? 0.43 : 0.47, 8, null, [PI / 2 - 0.3, 0, 0]),
      gGlow(I(0.07, 0, 0, 0.725, K.f ? 0.45 : 0.49), EM)
    );
    const bk = new THREE.Group();
    bk.position.set(-0.5 * K.W, -0.06, 0.1);
    bk.rotation.y = -1.2;
    bk.add(
      B(0.22, 0.28, 0.09, 0x5a1010, 0, 0, 0),
      B(0.2, 0.26, 0.095, 0xe8dcc0, 0.012, 0, 0),
      B(0.05, 0.05, 0.1, GD, -0.09, 0.12, 0),
      B(0.05, 0.05, 0.1, GD, -0.09, -0.12, 0),
      gGlow(B(0.07, 0.07, 0.02, 0, 0, 0, 0.05), EM)
    );
    up.add(bk);
    K.sleeves(RB, RD);
    for (const a of K.arms) {
      a.add(TC(0.285 * K.th, 0.285 * K.th, 0.04, GD, 0, -0.59, 0, 8));
    }
    K.gloves(CH, 1.05);
    K.boots(CH);
  },
  // Alchemy potions — keeps the potion satchel; adds brass goggles, leather apron, thick gloves.
  alchemy: (K, o, up, hd) => {
    const BR = 0xb08a3a,
      LT = 0x8a6040,
      LD = 0x5a3a22,
      GV = 0x4a2228,
      Z = K.Z;
    hd.add(TC(0.285, 0.29, 0.05, 0x3a2a1a, 0, 0.2, -0.02, 10, [1.02, 1, 1.08]));
    for (const sx of [-1, 1]) {
      hd.add(
        TC(0.075, 0.075, 0.08, BR, sx * 0.1, 0.23, 0.2, 8, null, [PI / 2 - 0.6, 0, 0]),
        gGlow(TC(0.058, 0.058, 0.02, 0, sx * 0.1, 0.255, 0.235, 8, null, [PI / 2 - 0.6, 0, 0]), 0x70e0c0)
      );
    }
    hd.add(B(0.06, 0.03, 0.03, BR, 0, 0.23, 0.24));
    up.add(
      B(0.46 * K.W, 1.0, 0.04, LT, 0, 0.05, 0.33 * Z),
      B(0.22, 0.16, 0.03, LD, 0, -0.18, 0.36 * Z),
      TC(0.03, 0.03, 0.18, 0xd8f0ff, -0.05, -0.08, 0.36 * Z, 6),
      gGlow(TC(0.025, 0.025, 0.08, 0, -0.05, -0.13, 0.36 * Z, 6), 0x50ff80),
      TC(0.03, 0.03, 0.16, 0xd8f0ff, 0.05, -0.09, 0.36 * Z, 6),
      gGlow(TC(0.025, 0.025, 0.07, 0, 0.05, -0.14, 0.36 * Z, 6), 0xff5040)
    );
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [sx * 0.2 * K.W, 0.54, 0.33 * Z],
          [sx * 0.17, 0.8, 0.43 * Z],
          [sx * 0.12, 1.12, 0.24 * Z],
          [sx * 0.06, 1.18, -0.1],
        ],
        0.025,
        0.025,
        LD,
        4
      );
    }
    K.gloves(GV, 1.14);
    for (const a of K.arms) {
      a.add(
        TC(0.17 * K.th, 0.22 * K.th, 0.18, GV, 0, -0.55, 0, 8),
        TC(0.185 * K.th, 0.185 * K.th, 0.07, 0x8a7a6a, 0, -0.12, 0, 8)
      );
    }
    K.pants(0x4a4038);
    K.boots(LD);
  },
  // Two-handed hammer — forge juggernaut: braided beard, iron headband, huge riveted pauldrons, chain, apron.
  hammer: (K, o, up, hd) => {
    const IR = 0x4a4c52,
      ID = 0x2e3034,
      BZ = 0xa86a2a,
      LT = 0x4a2e1a,
      HC = 0x1a1410,
      Z = K.Z;
    hd.add(TC(0.285, 0.29, 0.06, BZ, 0, 0.16, -0.02, 10, [1.02, 1, 1.08]));
    {
      const s = B(0.025, 0.26, 0.02, 0x8a4a3a, -0.11, 0.05, 0.28);
      s.rotation.z = 0.5;
      hd.add(s);
    }
    if (!K.f) {
      hd.add(SP(0.2, HC, 0, -0.3, 0.18, [1.15, 0.8, 0.8]));
      bend(
        hd,
        [
          [0, -0.4, 0.24],
          [0, -0.55, 0.22],
          [0, -0.7, 0.17],
        ],
        0.07,
        0.04,
        HC
      );
      hd.add(TC(0.075, 0.075, 0.05, BZ, 0, -0.5, 0.23, 8), TC(0.06, 0.06, 0.05, BZ, 0, -0.63, 0.2, 8));
    } else {
      hd.add(B(0.04, 0.12, 0.02, 0xd8a030, 0.11, -0.04, 0.215), B(0.04, 0.12, 0.02, 0xd8a030, -0.11, -0.04, 0.215));
    }
    K.chest(IR, 1.02);
    for (const sx of [-1, 1]) {
      const x = sx * (K.ax + 0.06),
        r = [0, 0, -sx * 0.3];
      up.add(
        HS(0.38, IR, x, 1.0, 0, [1.1, 0.85, 1.15], r),
        TC(0.39, 0.4, 0.08, BZ, x, 0.99, 0, 10, [1.1, 1, 1.15], r),
        HS(0.32, ID, sx * (K.ax + 0.14), 0.82, 0, [1, 0.7, 1.1], [0, 0, -sx * 0.6]),
        SP(0.08, BZ, x + sx * 0.04, 1.3, 0)
      );
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        up.add(SP(0.03, 0xd8a050, x + Math.sin(a) * 0.3, 1.02 - sx * Math.sin(a) * 0.1, Math.cos(a) * 0.42));
      }
    }
    const ch = [
      // Chain path points [x, y, z] across the torso
      [0.5, 1.05, 0.25 * Z],
      [0.25, 0.86, 0.46 * Z],
      [0, 0.66, 0.44 * Z],
      [-0.25, 0.45, 0.36 * Z],
      [-0.42, 0.22, 0.3],
    ];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const t = j / 4,
          a = ch[i],
          b = ch[i + 1];
        up.add(
          TC(
            0.05,
            0.05,
            0.025,
            0x8a8c92,
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t,
            6,
            null,
            [(i * 4 + j) % 2 ? PI / 2 : 0, 0, (i * 4 + j) % 2 ? 0 : PI / 2]
          )
        );
      }
    }
    up.add(
      TC(0.49, 0.47, 0.2, LT, 0, 0.06, 0, 10, [1, 1, 0.64]),
      B(0.22, 0.2, 0.06, BZ, 0, 0.06, 0.31),
      B(0.1, 0.1, 0.065, ID, 0, 0.06, 0.32),
      B(0.5 * K.W, 0.55, 0.05, LT, 0, -0.25, 0.31)
    );
    for (const sx of [-1, 1]) {
      for (const y of [-0.12, -0.38]) {
        up.add(SP(0.03, 0x8a8c92, sx * 0.17, y, 0.34));
      }
    }
    K.pants(0x3a3028);
    K.bracers(ID, -0.45, 0.32);
    K.gloves(IR, 1.24);
    for (const a of K.arms) {
      for (let j = -1; j <= 1; j++) {
        a.add(SP(0.035, BZ, j * 0.08, -0.72, 0.19));
      }
    }
    K.boots(ID, 1.16);
    for (const l of K.legs) {
      l.add(HS(0.11, BZ, 0, -0.62, 0.27, [1.1, 0.8, 1]));
    }
  },
  // Two-handed spear — slave hoplite: collar, bronze headband with red crest, lead-arm guards, pteruges, one greave.
  spear: (K, o, up, hd) => {
    const BZ = 0xc08a3a,
      BD = 0x8a5a24,
      RD = 0xa81c1c,
      LT = 0x6a4424,
      LD = 0x4a2e18,
      WR = 0xc8bca0,
      Z = K.Z,
      W = K.W;
    hd.add(
      TC(0.29, 0.3, 0.07, BZ, 0, 0.15, -0.02, 10, [1.02, 1, 1.08]),
      SP(0.035, BD, 0, 0.16, 0.29),
      ARC(0.33, 0.07, 0.55, 2.05, RD, 0, 0.06, -0.04, null, [0, 0, PI / 2]),
      ARC(0.335, 0.04, 0.55, 2.05, 0x5a0e0e, 0, 0.06, -0.04, [1, 0.5, 1], [0, 0, PI / 2])
    );
    K.slave(0x5c6068, 0);
    {
      const x = -(K.ax + 0.02);
      up.add(
        HS(0.27, BZ, x, 0.97, 0, [1.12, 0.85, 1.1], [0, 0, 0.4]),
        TC(0.28, 0.29, 0.04, BD, x, 0.965, 0, 10, [1.12, 1, 1.1], [0, 0, 0.4]),
        SP(0.04, BD, x, 1.18, 0)
      );
    }
    bend(
      up,
      [
        [-0.42 * W, 1.02, 0.2 * Z],
        [-0.12, 0.84, 0.43 * Z],
        [0.2, 0.5, 0.36 * Z],
        [0.4 * W, 0.2, 0.28],
      ],
      0.035,
      0.035,
      LD,
      5
    );
    K.arms[0].add(TC(0.165 * K.th, 0.15 * K.th, 0.26, LT, 0, -0.2, 0, 8));
    for (const y of [-0.1, -0.18, -0.26]) {
      K.arms[0].add(TC(0.17 * K.th, 0.17 * K.th, 0.035, BZ, 0, y, 0, 8));
    }
    K.arms[0].add(
      TC(0.15 * K.th, 0.19 * K.th, 0.26, LT, 0, -0.47, 0, 8),
      TC(0.2 * K.th, 0.2 * K.th, 0.035, BZ, 0, -0.4, 0, 8),
      TC(0.2 * K.th, 0.2 * K.th, 0.035, BZ, 0, -0.55, 0, 8)
    );
    K.arms[1].add(
      TC(0.165 * K.th, 0.165 * K.th, 0.06, RD, 0, -0.12, 0, 8),
      SP(0.5, RD, 0.14 * K.th, -0.2, 0.06, [0.05, 0.16, 0.04], [0, 0, -0.3])
    );
    K.bracers(WR, -0.48, 0.22);
    up.add(TC(0.48, 0.46, 0.08, BD, 0, 0.08, 0, 10, [1, 1, 0.64]));
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8,
        x = Math.sin(a) * 0.45 * W,
        z = Math.cos(a) * 0.34 * Z;
      up.add(
        rotY(B(0.1, 0.3, 0.03, i % 2 ? LT : 0x7a5030, x, -0.11, z), a),
        rotY(B(0.1, 0.04, 0.035, BZ, x, -0.25, z), a)
      );
    }
    K.legs[0].add(TC(0.15 * K.th, 0.172 * K.th, 0.26, BZ, 0, -0.45, 0, 8), SP(0.1, BD, 0, -0.31, 0.12, [1, 1, 0.8]));
    K.legs[1].add(
      TC(0.15 * K.th, 0.165 * K.th, 0.2, WR, 0, -0.45, 0, 8),
      TC(0.168 * K.th, 0.168 * K.th, 0.025, LD, 0, -0.4, 0, 8),
      TC(0.168 * K.th, 0.168 * K.th, 0.025, LD, 0, -0.5, 0, 8)
    );
  },
  // Ice staff — frost mage: fur-trimmed hood with an ice crown, glowing crystal pauldrons, frost beard.
  ice: (K, o, up, hd) => {
    const RB = 0x3a6aa8,
      RL = 0x5a8ac8,
      FUR = 0xeef4fa,
      FG = 0xc8d4e0,
      IC = 0xb8f0ff,
      IL = 0x9ad8f0,
      SV = 0xc8d4e0,
      Z = K.Z;
    K.hood(RB, null, 0.4, -1.2);
    hd.add(TC(0.36, 0.365, 0.09, FUR, 0, 0.1, -0.03, 12, [1.04, 1, 1.1]));
    for (let j = -2; j <= 2; j++) {
      hd.add(
        CN(
          0.045,
          0.24 - Math.abs(j) * 0.05,
          4,
          0,
          j * 0.08,
          0.43 - Math.abs(j) * 0.04,
          0.17 - Math.abs(j) * 0.02,
          MB(j % 2 ? 0xe8fcff : IC)
        ).rotateZ(-j * 0.28)
      );
    }
    if (!K.f) {
      for (let j = -2; j <= 2; j++) {
        hd.add(
          CN(0.055, 0.24 - Math.abs(j) * 0.04, 4, j % 2 ? FG : FUR, j * 0.075, -0.4, 0.24 - Math.abs(j) * 0.03).rotateX(
            PI
          )
        );
      }
    }
    K.mantle([FUR, FG], 0.17);
    for (const sx of [-1, 1]) {
      const x = sx * (K.ax + 0.02);
      up.add(HS(0.25, SV, x, 0.95, 0, [1.1, 0.85, 1.1], [0, 0, -sx * 0.35]));
      [
        [0, 0, 0.38, -0.25, 0],
        [0.08, 0.1, 0.26, -0.6, 1],
        [-0.06, -0.1, 0.28, -0.1, 1],
        [0.12, -0.06, 0.2, -0.9, 0],
        [-0.1, 0.1, 0.2, 0.2, 2],
      ].forEach(([dx, dz, h, tz, c]) => {
        const m = CN(
          0.06 + h * 0.12,
          h,
          4,
          c == 2 ? IL : 0,
          x + sx * dx,
          1.12 + h * 0.35,
          dz,
          c == 2 ? undefined : MB(c ? 0xe8fcff : IC)
        );
        m.rotation.z = sx * tz;
        up.add(m);
      });
    }
    K.chest(RB, 0.97);
    K.waist(RB);
    K.skirt(RB, 0.6, 0.44, 0.62);
    K.hem(FUR, -0.52, 0.62 * 0.96, 0.06);
    up.add(
      TC(0.48, 0.47, 0.1, SV, 0, 0.08, 0, 10, [1, 1, 0.66]),
      B(0.12, 0.8, 0.03, RL, 0, -0.12, 0.34 * Z),
      gGlow(I(0.07, 0, 0, 0.72, K.f ? 0.45 : 0.49), IC),
      TC(0.11, 0.11, 0.04, SV, 0, 0.72, K.f ? 0.43 : 0.47, 6, null, [PI / 2 - 0.3, 0, 0])
    );
    for (let i = 0; i < 3; i++) {
      up.add(gGlow(rotY(B(0.02, 0.18, 0.02, 0, 0, 0.08, 0.33), 0), IC).rotateZ((i * PI) / 3));
    }
    K.sleeves(RB, RB);
    for (const a of K.arms) {
      a.add(SP(0.5, FUR, 0, -0.6, 0, [0.3 * K.th, 0.08, 0.3 * K.th]));
    }
    K.gloves(0x2a3a5a, 1.05);
    K.boots(0x2a3a5a);
    for (const l of K.legs) {
      l.add(SP(0.5, FUR, 0, -0.37, 0, [0.4 * K.th, 0.1, 0.4 * K.th]));
    }
  },
  // Necromancer staff — necromancer: dark hood with green eyes, skull pauldrons, ribcage plate, bone collar.
  necro: (K, o, up, hd) => {
    const RB = 0x2a2232,
      RD = 0x1a1420,
      BN = 0xe8dcc0,
      BD = 0xb8a888,
      GR = 0x60ff90,
      PU = 0x5a3a7a,
      Z = K.Z;
    K.hood(RB, PU, 0.55, -1.35);
    for (const sx of [-1, 1]) {
      hd.add(gGlow(B(0.105, 0.065, 0.02, 0, sx * 0.11, 0.05, 0.28), GR));
    }
    hd.add(
      SP(0.06, BN, 0, 0.36, 0.25, [1, 0.9, 0.8]),
      B(0.07, 0.03, 0.03, BN, 0, 0.31, 0.27),
      SP(0.016, 0x100810, 0.022, 0.37, 0.3),
      SP(0.016, 0x100810, -0.022, 0.37, 0.3)
    );
    for (const sx of [-1, 1]) {
      const x = sx * (K.ax + 0.03);
      up.add(HS(0.27, RD, x, 0.95, 0, [1.1, 0.85, 1.1], [0, 0, -sx * 0.35]));
      const s = new THREE.Group();
      s.position.set(x, 1.12, 0.02);
      s.rotation.set(-0.2, sx * 0.7, -sx * 0.3);
      s.add(
        SP(0.16, BN, 0, 0, 0, [1, 0.95, 1.08]),
        B(0.15, 0.07, 0.11, BD, 0, -0.13, 0.05),
        SP(0.045, 0x100810, 0.06, 0.01, 0.14),
        SP(0.045, 0x100810, -0.06, 0.01, 0.14),
        gGlow(SP(0.018, 0, 0.06, 0.01, 0.17), GR),
        gGlow(SP(0.018, 0, -0.06, 0.01, 0.17), GR),
        CN(0.025, 0.05, 3, 0x100810, 0, -0.05, 0.16).rotateX(PI)
      );
      for (let i = -1; i <= 1; i++) {
        s.add(B(0.025, 0.03, 0.02, BN, i * 0.04, -0.1, 0.12));
      }
      up.add(s);
    }
    K.chest(RB, 0.97);
    K.waist(RB);
    K.skirt(RB, 0.52, 0.44, 0.6);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      up.add(CN(0.08, 0.2, 4, RB, Math.sin(a) * 0.58 * K.W, -0.52, Math.cos(a) * 0.58 * 0.82 * K.W).rotateX(PI));
    }
    const zs = K.f ? [0.43, 0.43, 0.37] : [0.46, 0.46, 0.41],
      ys = K.f ? [0.86, 0.76, 0.66] : [0.88, 0.76, 0.64];
    up.add(B(0.05, 0.42, 0.04, BN, 0, 0.74, K.f ? 0.42 : 0.45));
    ys.forEach((y, i) => {
      const z = zs[i];
      for (const sx of [-1, 1]) {
        bend(
          up,
          [
            [0, y, z + 0.01],
            [sx * 0.15, y - 0.03, z * 0.96],
            [sx * 0.28, y - 0.09, z * 0.84],
          ],
          0.026,
          0.02,
          BN,
          5
        );
      }
    });
    for (let j = -2; j <= 2; j++) {
      up.add(CN(0.05, 0.36 - Math.abs(j) * 0.06, 4, BD, j * 0.12, 1.3 - Math.abs(j) * 0.04, -0.3).rotateX(-0.3));
    }
    for (let i = 0; i < 4; i++) {
      up.add(SP(0.065, BN, 0, 1.18 - i * 0.14, -0.36 - i * 0.01, [1.2, 0.7, 1]));
    }
    up.add(TC(0.48, 0.47, 0.09, PU, 0, 0.08, 0, 10, [1, 1, 0.66]));
    for (const [x, z] of [
      [0.18, 0.32],
      [0.3, 0.27],
    ]) {
      up.add(
        TC(0.008, 0.008, 0.12, 0x3a2a1a, x, -0.02, z, 4),
        SP(0.055, BN, x, -0.1, z + 0.02, [1, 0.95, 1]),
        SP(0.016, 0x100810, x - 0.02, -0.09, z + 0.07),
        SP(0.016, 0x100810, x + 0.02, -0.09, z + 0.07)
      );
    }
    {
      const l = new THREE.Group();
      l.position.set(-0.48 * K.W, -0.12, 0.12);
      l.add(
        TC(0.05, 0.07, 0.04, 0x2a2a2e, 0, 0.13, 0, 6),
        TC(0.07, 0.07, 0.04, 0x2a2a2e, 0, -0.08, 0, 6),
        gGlow(SP(0.055, 0, 0, 0.03, 0), GR)
      );
      for (const a of [0, PI / 2, PI, PI * 1.5]) {
        l.add(B(0.015, 0.2, 0.015, 0x2a2a2e, Math.sin(a) * 0.065, 0.03, Math.cos(a) * 0.065));
      }
      up.add(l);
    }
    K.sleeves(RB, RD);
    K.gloves(0x3a3040, 1.05);
    for (const a of K.arms) {
      for (let i = 0; i < 5; i++) {
        const t = (i / 5) * PI * 2;
        a.add(CN(0.04, 0.12, 3, RD, Math.sin(t) * 0.26 * K.th, -0.62, Math.cos(t) * 0.26 * K.th).rotateX(PI));
      }
    }
    K.boots(RD);
  },
  // Dual daggers — assassin: deep hood and mask, leather vest, crossed straps with throwing blades, wraps.
  daggers: (K, o, up, hd) => {
    const HG = 0x24202e,
      LT = 0x4a3424,
      LD = 0x2a1c14,
      ST = 0xd8dce4,
      PU = 0x6a3a9a,
      Z = K.Z;
    K.hood(HG, PU, 0.3, -1.3);
    hd.add(B(0.4, 0.17, 0.13, HG, 0, -0.11, 0.265), B(0.3, 0.08, 0.11, HG, 0, -0.21, 0.255));
    K.collar(HG, 0.48, 1.1, 0.18);
    K.chest(LT, 0.97);
    K.waist(LD);
    up.add(TC(0.48, 0.47, 0.09, PU, 0, 0.08, 0, 10, [1, 1, 0.66]));
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [sx * 0.36, 1.06, 0.2 * Z],
          [sx * 0.12, 0.82, 0.44 * Z],
          [-sx * 0.12, 0.58, 0.38 * Z],
          [-sx * 0.32, 0.24, 0.3],
        ],
        0.032,
        0.032,
        LD,
        5
      );
      up.add(
        CN(0.03, 0.16, 4, ST, sx * 0.13, 0.72, 0.46 * Z).rotateZ(PI),
        TC(0.018, 0.018, 0.08, LD, sx * 0.13, 0.84, 0.46 * Z, 5)
      );
    }
    K.cape(HG, 0.8, 0.34);
    K.bracers(LD, -0.47, 0.3);
    for (const a of K.arms) {
      for (const y of [-0.4, -0.54]) {
        a.add(TC(0.19 * K.th, 0.19 * K.th, 0.025, PU, 0, y, 0, 8));
      }
    }
    K.gloves(HG, 1.05);
    K.pants(HG);
    K.boots(LD);
  },
  // Illusion orb — illusionist: muted rose robes with gold trim, gem hood, mantle, cape, wide sleeves, sash.
  illusion: (K, o, up, hd) => {
    const RB = 0x9a6e80,
      RL = 0xbc929e,
      PL = 0x57394c,
      GD = 0xd8b070,
      GM = 0xff9ad8,
      Z = K.Z,
      W = K.W;
    K.hood(RB, GD, 0.5, -1.25);
    hd.add(gGlow(I(0.065, 0, 0, 0.34, 0.3), GM), SP(0.04, GD, 0, 0.27, 0.31));
    K.collar(PL, 0.54, 1.1, 0.2);
    K.mantle([RL, RB], 0.14, 14, 0.32);
    K.cape(PL, 1.15, 0.42);
    K.chest(RB, 0.97);
    K.waist(RB);
    K.skirt(RB, 0.62, 0.44, 0.64);
    K.hem(GD, -0.53, 0.64 * 0.96, 0.035);
    K.hem(PL, -0.45, 0.6 * 0.96, 0.045);
    up.add(
      TC(0.48, 0.47, 0.12, PL, 0, 0.08, 0, 10, [1, 1, 0.66]),
      TC(0.485, 0.485, 0.03, GD, 0, 0.08, 0, 10, [1, 1, 0.66]),
      B(0.18, 0.74, 0.03, RL, 0, -0.22, 0.36 * Z),
      B(0.2, 0.05, 0.035, GD, 0, -0.58, 0.36 * Z)
    );
    up.add(
      gGlow(I(0.085, 0, 0, 0.74, K.f ? 0.46 : 0.5), GM),
      TC(0.12, 0.12, 0.035, GD, 0, 0.74, K.f ? 0.43 : 0.47, 8, null, [PI / 2 - 0.3, 0, 0])
    );
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [sx * 0.34 * W, 1.06, 0.22 * Z],
          [sx * 0.16, 0.9, 0.44 * Z],
          [0, 0.76, 0.45 * Z],
        ],
        0.022,
        0.022,
        GD,
        5
      );
    }
    K.sleeves(RB, RL);
    for (const a of K.arms) {
      a.add(TC(0.285 * K.th, 0.285 * K.th, 0.035, GD, 0, -0.59, 0, 8));
    }
    K.gloves(PL, 1.05);
    K.pants(PL);
    K.boots(PL);
  },
  // Warlock book — warlock: barely dressed, tattooed (userData.tat meshes, dyn = not baked: wlkFxTick lights them).
  warlock: (K, o, up, hd, aL) => {
    const VI = 0x1e0a30,
      VL = 0x34144e,
      GD = 0x6a5a80,
      Z = K.Z,
      W = K.W,
      f = K.f;
    const tat = (m) => ((m.userData.dyn = 1), (m.userData.tat = 1), (m.material = MB(0x6a1038)), m),
      line = (par, w, h, x, y, z, rz = 0, rx = 0) => {
        const m = tat(B(w, h, 0.016, 0, x, y, z));
        m.rotation.set(rx, 0, rz);
        par.add(m);
      };
    // Face: forehead sigil, tear lines under the eyes and cheek hooks.
    line(hd, 0.022, 0.1, 0, 0.2, 0.245);
    line(hd, 0.075, 0.02, 0, 0.215, 0.248);
    line(hd, 0.05, 0.018, 0, 0.17, 0.255, 0.8);
    for (const sx of [-1, 1]) {
      line(hd, 0.02, 0.13, sx * 0.11, -0.05, 0.258);
      line(hd, 0.018, 0.09, sx * 0.19, -0.03, 0.222, sx * 0.6);
      line(hd, 0.06, 0.018, sx * 0.16, 0.13, 0.252, sx * 0.4);
      line(hd, 0.016, 0.06, sx * 0.06, -0.17, f ? 0.26 : 0.34, -sx * 0.3);
    }
    // Chest and belly.
    const cz = f ? 0.34 : 0.43,
      bz = f ? 0.245 : 0.3;
    for (const sx of [-1, 1]) {
      line(up, 0.028, 0.2, sx * 0.14 * W, 0.82, cz, sx * 0.7, 0.2);
      line(up, 0.026, 0.13, sx * 0.27 * W, 0.76, cz - 0.04, -sx * 0.9, 0.2);
      line(up, 0.022, 0.22, sx * 0.12 * W, 0.34, bz, -sx * 0.28);
      line(up, 0.1, 0.022, sx * 0.15 * W, 0.24, bz, sx * 0.5);
    }
    line(up, 0.03, 0.2, 0, 0.5, bz + 0.03);
    line(up, 0.11, 0.024, 0, 0.55, bz + 0.035);
    up.add(tat(mesh(geo('Octahedron', 0.06, 0), 0, 0, 0.72, cz + 0.03)));
    // Back, arms and thighs.
    line(up, 0.03, 0.5, 0, 0.62, -0.34 * Z);
    for (const sx of [-1, 1]) {
      line(up, 0.026, 0.22, sx * 0.15, 0.72, -0.33 * Z, sx * 0.8);
    }
    for (const a of K.arms) {
      for (const y of [-0.17, -0.28]) {
        a.add(tat(TC(0.15 * K.th - (y + 0.17) * -0.05, 0.15 * K.th - (y + 0.17) * -0.05, 0.022, 0, 0, y, 0, 8)));
      }
      line(a, 0.022, 0.14, 0, -0.5, 0.17 * K.th);
      line(a, 0.07, 0.018, 0, -0.55, 0.172 * K.th, 0.5);
    }
    for (const l of K.legs) {
      l.add(tat(TC(0.168 * K.th, 0.168 * K.th, 0.022, 0, 0, -0.16, 0, 8)));
      line(l, 0.02, 0.14, 0, -0.25, 0.155 * K.th);
    }
    // Very little clothing: choker, hip cord, long narrow loincloth, wrist and ankle wraps.
    up.add(TC(0.25 * W, 0.27 * W, 0.08, VI, 0, 1.15, 0.01, 10, [1.05, 1, 0.95]), SP(0.055, 0xc01028, 0, 1.1, 0.27 * Z));
    up.add(
      TC(0.47 * W, 0.46 * W, 0.12, VI, 0, 0.08, 0, 10, [1, 1, 0.66]),
      TC(0.475 * W, 0.475 * W, 0.028, GD, 0, 0.13, 0, 10, [1, 1, 0.66]),
      SP(0.07, 0xe8dcc0, 0, 0.07, 0.33 * Z, [1, 0.9, 0.7])
    );
    up.add(
      B(0.3, 0.66, 0.04, VI, 0, -0.3, 0.33),
      B(0.34, 0.07, 0.045, VL, 0, -0.6, 0.332),
      B(0.4, 0.55, 0.04, VI, 0, -0.24, -0.32)
    );
    for (const sx of [-1, 1]) {
      up.add(B(0.1, 0.34, 0.18, VL, sx * 0.4 * W, -0.13, 0.02).rotateZ(sx * 0.12));
    }
    up.add(
      TC(0.19 * W, 0.19 * W, 0.07, VL, -0.6 * W, 0.97, 0, 8, null, [0, 0, 0.5]),
      CN(0.045, 0.22, 5, 0xc8b8d8, -0.66 * W, 1.13, 0).rotateZ(0.45)
    );
    K.bracers(VI, -0.52, 0.16);
    for (const a of K.arms) {
      a.add(TC(0.19 * K.th, 0.19 * K.th, 0.025, VL, 0, -0.46, 0, 8));
    }
    for (const l of K.legs) {
      l.add(TC(0.162 * K.th, 0.17 * K.th, 0.12, VI, 0, -0.5, 0, 8));
    }
  },
  // Windblade Master — swordmaster: swept-back pointed helmet with fins, one shoulder guard, sash, flying scarf.
  windblade: (K, o, up, hd) => {
    const ST = 0xb8d4d0,
      DK = 0x2a3445,
      TE = 0x8ab4d8,
      PA = 0xe8fff6,
      Z = K.Z,
      W = K.W;
    // Helmet: close cap, a long blade-like crest and two fins raking backwards.
    hd.add(
      HS(0.31, ST, 0, 0.09, -0.03, [1.02, 1, 1.08]),
      TC(0.318, 0.322, 0.05, DK, 0, 0.11, -0.03, 12, [1.02, 1, 1.08]),
      CN(0.07, 0.2, 4, PA, 0, 0.2, 0.28).rotateX(PI / 2 + 0.5)
    );
    bend(
      hd,
      [
        [0, 0.32, 0.06],
        [0, 0.43, -0.22],
        [0, 0.45, -0.55],
        [0, 0.4, -0.92],
      ],
      0.12,
      0.012,
      ST,
      4
    );
    bend(
      hd,
      [
        [0, 0.4, 0.0],
        [0, 0.5, -0.24],
        [0, 0.52, -0.5],
      ],
      0.045,
      0.008,
      TE,
      4
    );
    for (const sx of [-1, 1]) {
      bend(
        hd,
        [
          [sx * 0.27, 0.13, 0.04],
          [sx * 0.33, 0.22, -0.25],
          [sx * 0.36, 0.34, -0.66],
        ],
        0.085,
        0.008,
        ST,
        4
      );
      bend(
        hd,
        [
          [sx * 0.28, 0.04, -0.04],
          [sx * 0.34, 0.07, -0.3],
          [sx * 0.37, 0.12, -0.55],
        ],
        0.05,
        0.006,
        PA,
        4
      );
      hd.add(B(0.05, 0.2, 0.07, ST, sx * 0.25, -0.04, 0.13));
    }
    // Scarf streaming behind.
    up.add(TC(0.26 * W, 0.29 * W, 0.12, TE, 0, 1.13, 0.0, 10, [1.05, 1, 0.95]));
    for (const [sx, len] of [
      [-0.1, 0.7],
      [0.12, 0.5],
    ]) {
      bend(
        up,
        [
          [sx, 1.14, -0.22],
          [sx * 1.8, 1.1, -0.5],
          [sx * 2.6, 1.18, -0.5 - len],
        ],
        0.07,
        0.02,
        TE,
        4
      );
    }
    // One shoulder guard with its strap; the rest of the torso stays bare.
    K.pauldron(-1, ST, TE, 0.78, DK);
    bend(
      up,
      [
        [-0.42 * W, 1.04, 0.18 * Z],
        [-0.1, 0.82, 0.44 * Z],
        [0.2, 0.55, 0.36 * Z],
        [0.38 * W, 0.18, 0.24 * Z],
      ],
      0.035,
      0.035,
      DK,
      5
    );
    up.add(
      TC(0.48, 0.47, 0.14, TE, 0, 0.08, 0, 10, [1, 1, 0.66]),
      TC(0.485, 0.485, 0.035, PA, 0, 0.1, 0, 10, [1, 1, 0.66]),
      B(0.17, 0.55, 0.04, TE, 0.14, -0.24, 0.34 * Z),
      B(0.14, 0.38, 0.04, PA, -0.12, -0.16, 0.335 * Z)
    );
    K.bracers(DK, -0.48, 0.22);
    for (const a of K.arms) {
      for (const y of [-0.4, -0.57]) {
        a.add(TC(0.19 * K.th, 0.19 * K.th, 0.025, TE, 0, y, 0, 8));
      }
    }
    for (const l of K.legs) {
      l.add(
        TC(0.162 * K.th, 0.17 * K.th, 0.2, DK, 0, -0.46, 0, 8),
        TC(0.175 * K.th, 0.175 * K.th, 0.025, TE, 0, -0.37, 0, 8)
      );
    }
    K.boots(DK, 1.02);
  },
  // Bard — street war musician: feathered beret, green/orange motley, hip drum, backpack of instruments.
  bard: (K, o, up, hd) => {
    const GN = 0x3f7a32,
      GD2 = 0x27501f,
      OR = 0xd86a1a,
      OD = 0x9a4410,
      LT = 0x6a4422,
      LD = 0x3e2712,
      CR = 0xe8dcbc,
      BR2 = 0xb8903a,
      WD = 0xa86a30,
      Z = K.Z,
      W = K.W;
    // Beret: slouched to one side, with a patch, a worn band and an orange feather.
    hd.add(
      HS(0.34, GN, 0.04, 0.19, -0.04, [1.2, 0.62, 1.16], [-0.12, 0, -0.24]),
      TC(0.3, 0.31, 0.06, GD2, 0, 0.19, -0.02, 14, [1.04, 1, 1.06], [-0.1, 0, -0.08]),
      SP(0.05, OD, 0.14, 0.42, -0.08),
      B(0.13, 0.02, 0.11, OD, -0.13, 0.34, 0.1).rotateX(0.4).rotateZ(0.2),
      B(0.09, 0.02, 0.08, LT, 0.2, 0.3, -0.2)
    );
    bend(
      hd,
      [
        [0.28, 0.24, 0.05],
        [0.4, 0.42, -0.1],
        [0.44, 0.58, -0.32],
        [0.4, 0.62, -0.55],
      ],
      0.05,
      0.008,
      OR,
      5
    );
    bend(
      hd,
      [
        [0.3, 0.26, 0.04],
        [0.45, 0.36, -0.14],
        [0.52, 0.44, -0.34],
      ],
      0.032,
      0.006,
      CR,
      4
    );
    // Motley doublet: half green, half orange, laced down the middle, patches, scalloped hem.
    K.chest(GN, 1.02);
    K.waist(GD2, 1.03);
    up.add(
      B(0.27, 0.62, 0.05, GN, -0.145, 0.55, 0.4 * Z),
      B(0.27, 0.62, 0.05, OR, 0.145, 0.55, 0.4 * Z),
      B(0.14, 0.14, 0.02, OD, 0.2, 0.4, 0.435 * Z).rotateZ(0.2),
      B(0.11, 0.11, 0.02, GD2, -0.22, 0.68, 0.435 * Z).rotateZ(-0.3)
    );
    for (let i = 0; i < 4; i++) {
      up.add(B(0.1, 0.018, 0.02, CR, 0, 0.34 + i * 0.14, 0.44 * Z).rotateZ(i % 2 ? 0.5 : -0.5));
    }
    K.collar(CR, 0.42, 1.1, 0.1);
    up.add(
      TC(0.47 * W, 0.47 * W, 0.11, LD, 0, 0.1, 0, 12, [1, 1, 0.7]),
      B(0.13, 0.12, 0.04, BR2, 0, 0.1, 0.34 * Z),
      SP(0.12, LT, 0.34 * W, -0.02, 0.24, [1, 1.15, 0.7])
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      up.add(CN(0.1, 0.24, 4, i % 2 ? OR : GN, Math.sin(a) * 0.45 * W, -0.08, Math.cos(a) * 0.32).rotateX(PI));
    }
    // Puffed sleeves, leather cuffs, mismatched hose and soft curled boots.
    K.arms.forEach((a, i) =>
      a.add(
        SP(0.21 * K.th, i ? OR : GN, 0, -0.1, 0, [1, 1.15, 1]),
        TC(0.17 * K.th, 0.15 * K.th, 0.14, i ? GN : OR, 0, -0.29, 0, 8)
      )
    );
    K.bracers(LT, -0.5, 0.2);
    K.legs.forEach((l, i) =>
      l.add(
        TC(0.188 * K.th, 0.158 * K.th, 0.4, i ? GN : OR, 0, -0.19, 0, 8),
        TC(0.168 * K.th, 0.168 * K.th, 0.035, CR, 0, -0.36, 0, 8)
      )
    );
    K.boots(LT, 1.06);
    for (const l of K.legs) {
      bend(
        l,
        [
          [0, -0.64, 0.24],
          [0, -0.62, 0.37],
          [0, -0.54, 0.4],
        ],
        0.06,
        0.015,
        LT,
        5
      );
    }
    // Small side drum hanging from a diagonal strap: wooden shell, cream skins, rope tension.
    const dx = -0.6 * W,
      dy = 0.02,
      dz = 0.12;
    up.add(
      TC(0.23, 0.23, 0.3, OD, dx, dy, dz, 14),
      TC(0.245, 0.245, 0.045, CR, dx, dy + 0.165, dz, 14),
      TC(0.245, 0.245, 0.045, CR, dx, dy - 0.165, dz, 14),
      TC(0.255, 0.255, 0.022, LD, dx, dy + 0.14, dz, 14),
      TC(0.255, 0.255, 0.022, LD, dx, dy - 0.14, dz, 14)
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      up.add(
        B(0.018, 0.3, 0.018, CR, dx + Math.sin(a) * 0.24, dy, dz + Math.cos(a) * 0.24).rotateZ(i % 2 ? 0.35 : -0.35)
      );
    }
    bend(
      up,
      [
        [dx, 0.2, 0.18],
        [-0.28, 0.45, 0.42 * Z],
        [0.1, 0.75, 0.45 * Z],
        [0.42 * W, 1.08, 0.1],
      ],
      0.035,
      0.035,
      LD,
      5
    );
    guitarStrap(up, Z);
    // Backpack: leather bag with a bedroll, pan pipes, a lute neck, a war horn and a tambourine.
    up.add(
      B(0.62, 0.6, 0.28, LT, 0, 0.62, -0.52),
      B(0.64, 0.2, 0.3, LD, 0, 0.86, -0.52),
      B(0.09, 0.62, 0.02, LD, -0.18, 0.62, -0.67),
      B(0.09, 0.62, 0.02, LD, 0.18, 0.62, -0.67),
      B(0.08, 0.08, 0.03, BR2, -0.18, 0.76, -0.685),
      B(0.08, 0.08, 0.03, BR2, 0.18, 0.76, -0.685),
      TC(0.13, 0.13, 0.72, GN, 0, 1.05, -0.52, 10, null, [0, 0, PI / 2]),
      TC(0.137, 0.137, 0.06, OR, -0.22, 1.05, -0.52, 10, null, [0, 0, PI / 2]),
      TC(0.137, 0.137, 0.06, OR, 0.22, 1.05, -0.52, 10, null, [0, 0, PI / 2])
    );
    for (let i = 0; i < 4; i++) {
      rod(
        up,
        [-0.34 - i * 0.055, 0.62, -0.58],
        [-0.36 - i * 0.065, 1.4 - i * 0.09, -0.62],
        0.026,
        0.026,
        i % 2 ? WD : CR,
        6
      );
    }
    rod(up, [0.1, 0.7, -0.6], [0.42, 1.5, -0.64], 0.036, 0.03, LD, 6);
    up.add(B(0.14, 0.17, 0.06, WD, 0.45, 1.57, -0.645).rotateZ(-0.38));
    for (const s of [-1, 1]) {
      for (const k of [0, 1]) {
        up.add(SP(0.026, CR, 0.45 + s * 0.09 + k * 0.025, 1.54 + k * 0.07 - s * 0.035, -0.645));
      }
    }
    bend(
      up,
      [
        [-0.08, 0.42, -0.7],
        [0.2, 0.34, -0.74],
        [0.44, 0.46, -0.7],
        [0.54, 0.66, -0.64],
      ],
      0.035,
      0.1,
      BR2,
      8
    );
    up.add(mesh(geo('Torus', 0.105, 0.022, 5, 14), CR, 0.55, 0.69, -0.63).rotateX(PI / 2 - 0.3));
    up.add(mesh(geo('Torus', 0.17, 0.04, 5, 16), WD, -0.1, 0.52, -0.71));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      up.add(SP(0.032, BR2, -0.1 + Math.cos(a) * 0.17, 0.52 + Math.sin(a) * 0.17, -0.75, [1, 1, 0.5]));
    }
  },
  // Priest — white and gold: low cap, collar mantle, stole, loincloth panels, bands; barefoot (ORC_BAREFOOT).
  priest: (K, o, up, hd) => {
    const { WH, SH, GD, GL } = PRIEST_DRESS,
      Z = K.Z,
      W = K.W;
    // Cap: a low two-pointed mitre with a gold band and a small shining cross.
    hd.add(
      TC(0.3, 0.315, 0.1, WH, 0, 0.2, -0.02, 14, [1.02, 1, 1.05]),
      TC(0.322, 0.326, 0.035, GD, 0, 0.165, -0.02, 14, [1.02, 1, 1.05]),
      TC(0.13, 0.29, 0.2, WH, 0, 0.34, -0.02, 4, [1, 1, 0.62]),
      TC(0.04, 0.14, 0.12, SH, 0, 0.49, -0.02, 4, [1, 1, 0.6])
    );
    hd.add(
      B(0.035, 0.17, 0.02, GD, 0, 0.31, 0.205).rotateX(-0.45),
      B(0.1, 0.032, 0.02, GD, 0, 0.33, 0.2).rotateX(-0.45),
      gGlow(I(0.026, 0, 0, 0.33, 0.225), GL)
    );
    for (const sx of [-1, 1]) {
      hd.add(
        B(0.07, 0.34, 0.025, WH, sx * 0.27, -0.04, -0.12).rotateZ(sx * 0.12),
        B(0.072, 0.04, 0.03, GD, sx * 0.29, -0.2, -0.12).rotateZ(sx * 0.12)
      );
    }
    // Collar and a narrow stole running down the bare chest.
    K.collar(WH, 0.4, 1.11, 0.09);
    up.add(
      TC(0.3 * W, 0.3 * W, 0.025, GD, 0, 1.07, -0.02, 12, [1.1, 1, 0.9]),
      gGlow(I(0.05, 0, 0, 0.95, 0.43 * Z), GL)
    );
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [sx * 0.22 * W, 1.08, 0.2 * Z],
          [sx * 0.19, 0.84, 0.43 * Z],
          [sx * 0.15, 0.5, 0.37 * Z],
          [sx * 0.13, 0.14, 0.34 * Z],
        ],
        0.05,
        0.045,
        WH,
        4
      );
      up.add(B(0.1, 0.05, 0.03, GD, sx * 0.13, 0.2, 0.375 * Z));
    }
    // Sash, front and back panels.
    up.add(
      TC(0.47 * W, 0.46 * W, 0.13, WH, 0, 0.08, 0, 10, [1, 1, 0.68]),
      TC(0.478 * W, 0.478 * W, 0.03, GD, 0, 0.13, 0, 10, [1, 1, 0.68]),
      SP(0.07, GD, 0, 0.08, 0.33 * Z, [1, 1, 0.6])
    );
    up.add(
      B(0.32, 0.7, 0.04, WH, 0, -0.31, 0.34),
      B(0.34, 0.05, 0.046, GD, 0, -0.63, 0.342),
      B(0.05, 0.52, 0.046, GD, 0, -0.27, 0.344),
      B(0.46, 0.62, 0.04, WH, 0, -0.28, -0.32),
      B(0.48, 0.05, 0.046, GD, 0, -0.57, -0.322)
    );
    // One light cape strip, gold arm bands, wrist wraps and ankle rings.
    K.cape(WH, 0.95, 0.3);
    for (const a of K.arms) {
      a.add(
        TC(0.172 * K.th, 0.172 * K.th, 0.045, GD, 0, -0.17, 0, 8),
        TC(0.158 * K.th, 0.182 * K.th, 0.16, WH, 0, -0.55, 0, 8),
        TC(0.188 * K.th, 0.188 * K.th, 0.025, GD, 0, -0.48, 0, 8)
      );
    }
    for (const l of K.legs) {
      l.add(TC(0.112 * K.th, 0.112 * K.th, 0.035, GD, 0, -0.55, 0, 8));
    }
  },
  // Mud Cultist — barefoot and bare headed: only a tiny loincloth; the mud on the body comes from mudCoat.
  mud: (K, o, up) => {
    const CD = 0x24180e,
      CM = 0x3a2818,
      W = K.W;
    // Cord on the hips and two short flaps.
    up.add(
      TC(0.345 * W, 0.35 * W, 0.05, CD, 0, 0.04, 0, 12, [1.06, 1, 0.8]),
      B(0.24, 0.24, 0.04, CM, 0, -0.1, 0.27),
      B(0.24, 0.2, 0.04, CM, 0, -0.08, -0.26),
      SP(0.05, CD, 0, 0.04, 0.28, [1.2, 0.9, 0.6])
    );
  },
};
// Mud on a figure, o.mud = 0..MUD.coat.steps: patches climb from feet to head and clumps stick to the body;
// the last step covers all but weapons, glowing eyes and tusks. The stain is painted per vertex (see mudTint).
const MUD_SKIN = [0x6a4628, 0x4a301c, 0x8a6038],
  MUD_TOP = 2.4,
  MUD_EDGE = 0.08;
const mudHeight = (y) => Math.max(0, Math.min(1, y / MUD_TOP));
function mudCoat(g, o, { up, hd, legs, arms }) {
  const L = (o.mud | 0) / MUD.coat.steps,
    keep = new Set([TUSK, 0xd8ccaa]),
    at = new THREE.Vector3();
  g.updateMatrixWorld(true);
  (function walk(n, base) {
    if (n.userData.hand) {
      return;
    }
    if (n.userData.bone) {
      base = n.getWorldPosition(at).y;
    }
    if (n.isMesh && !n.material.isMeshBasicMaterial && !keep.has(n.material.color.getHex())) {
      const k = Math.abs(Math.sin(n.position.x * 37 + n.position.y * 53 + n.position.z * 71));
      n.userData.mudMix = 0.8 + k * 0.15;
      n.userData.mudBase = base;
      n.userData.mudL = L;
    }
    for (const ch of n.children) {
      walk(ch, base);
    }
  })(g, 0);
  // A clump shows once the mud reaches its height; those flagged "first" are there from the start.
  const clump = (p, i, r, x, y, z, sc, first) => {
    if (first || L >= 0.1 + 0.85 * mudHeight(p.getWorldPosition(at).y + y)) {
      p.add(oball(r, MUD_SKIN[i % 3], x, y, z, sc));
    }
  };
  // Torso, shoulders and belly.
  [
    [0.12, -0.4, 1.03, 0.05, [1.2, 0.6, 1], 1],
    [0.1, 0.42, 1, -0.08, [1.2, 0.7, 1]],
    [0.09, 0.22, 0.86, 0.3, [1.2, 1, 0.35]],
    [0.07, -0.3, 0.72, 0.28, [1, 1.3, 0.4]],
    [0.08, -0.1, 0.4, 0.23, [1.3, 0.9, 0.35], 1],
    [0.06, 0.16, 0.2, 0.23, [1, 1.5, 0.35]],
    [0.13, 0.1, 0.84, -0.3, [1.3, 1, 0.4]],
    [0.1, -0.22, 0.55, -0.24, [1, 1.4, 0.4]],
  ].forEach(([r, x, y, z, sc, first], i) => clump(up, i, r, x, y, z, sc, first));
  // Crown of the head and drips down the brow and jaw.
  clump(hd, 1, 0.2, 0, 0.27, -0.07, [1.15, 0.55, 1.1]);
  clump(hd, 0, 0.09, -0.13, 0.3, 0.08, [1, 0.6, 1]);
  clump(hd, 2, 0.06, 0.17, 0.26, 0.12, [1, 0.8, 0.8]);
  clump(hd, 0, 0.035, 0.12, 0.19, 0.24, [0.8, 1.8, 0.5]);
  clump(hd, 1, 0.05, -0.2, -0.09, 0.17, [1, 1.2, 0.5]);
  arms.forEach((a, s) => {
    clump(a, s, 0.1, 0, -0.05, 0.13, [1.1, 1, 0.6]);
    clump(a, s + 1, 0.08, s ? 0.1 : -0.1, -0.45, 0.08, [0.8, 1.5, 0.8]);
  });
  legs.forEach((l, s) => {
    clump(l, s + 2, 0.09, 0, -0.2, 0.18, [1, 1.3, 0.5]);
    clump(l, s, 0.1, 0, -0.48, 0.06, [1, 1.2, 0.8]);
    clump(l, s + 1, 0.14, 0, -0.67, 0.08, [1.1, 0.45, 1.5], 1);
  });
}
// Bake tint of the Mud Cultist: a vertex turns muddy once the level passes its threshold (height plus noise).
const _mudC = new THREE.Color(MUD_SKIN[0]);
function mudTint(v, n, c, m) {
  const u = m.userData;
  if (u.mudMix) {
    const y = v.y + u.mudBase,
      q = Math.max(0, Math.min(1, (fbm(v.x * 6 + y * 2 + 5, v.z * 6 - y * 5 + 3, 2) - 0.25) * 2)),
      th = MUD_EDGE + (1 - 2 * MUD_EDGE) * (0.65 * mudHeight(y) + 0.35 * q),
      cov = Math.max(0, Math.min(1, (u.mudL - th) / MUD_EDGE));
    if (cov) {
      c.lerp(_mudC, u.mudMix * cov);
    }
  }
  orcTint(v, n, c);
}
// Nearly-naked arena slave classes: fig() leaves their belly bare instead of adding a tunic.
const CLASS_BARE = { guardian: 1, spear: 1, warlock: 1, windblade: 1, priest: 1, mud: 1 };
