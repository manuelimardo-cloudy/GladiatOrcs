// Orc body in the monsters' Warcraft 3 style, built on fig()'s bones and envelope so class_gear.js, gear.js and
// anim() keep fitting. Material and bake come from monsters.js (monBake). Cosmetic only.
const TUSK = 0xf0e6c8,
  ORC_GOLD = 0xc9a24a,
  ORC_SOLE = 0x16100c;
// Orc primitives (same smooth look as before).
const oHS = (r, c, x, y, z, sc, rot) => shp(mesh(geo('Sphere', r, 12, 5, 0, PI * 2, 0, PI / 2), c, x, y, z), sc, rot);
const oSeg = (s) => (s < 5 ? s : Math.min(14, Math.round(s * 1.5)));
// Sphere geometry whose detail grows with the radius.
function oSphereGeo(r) {
  if (r < 0.05) {
    return geo('Sphere', r, 7, 5);
  }
  if (r < 0.1) {
    return geo('Sphere', r, 10, 7);
  }
  return geo('Sphere', r, 14, 10);
}
const oball = (r, c, x, y, z, sc, rot) => shp(mesh(oSphereGeo(r), c, x, y, z), sc, rot);
const oTC = (rt, rb, h, c, x, y, z, seg = 7, sc, rot) =>
  shp(mesh(geo('Cylinder', rt, rb, h, oSeg(seg)), c, x, y, z), sc, rot);
function orod(par, a, b, ra, rb, c, s = 6) {
  const A = V(...a),
    d = V(...b).sub(A),
    l = d.length() || 1e-3,
    m = oTC(rb == null ? ra : rb, ra, l, c, A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2, s);
  m.quaternion.setFromUnitVectors(_GY, d.divideScalar(l));
  par.add(m);
  return m;
}
function obend(par, pts, r0, r1, c, s) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    orod(par, pts[i], pts[i + 1], r0 + ((r1 - r0) * i) / n, r0 + ((r1 - r0) * (i + 1)) / n, c, s);
  }
}
// Smooth tube through elliptical rings [y,rx,rz,x,z]; muscle swells come from the ring radii.
// The mesh sits at the middle ring so joint() in figures.js sorts it onto the right bone by its position.y.
function otube(c, rings, seg = 14, ymid) {
  const n = rings.length;
  ymid = ymid == null ? (rings[0][0] + rings[n - 1][0]) / 2 : ymid;
  const pos = [],
    idx = [],
    dn = rings[0][0] > rings[n - 1][0];
  for (const [y, rx, rz, x = 0, z = 0] of rings) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * PI * 2;
      pos.push(x + Math.cos(a) * rx, y - ymid, z + Math.sin(a) * rz);
    }
  }
  const b0 = pos.length / 3;
  pos.push(rings[0][3] || 0, rings[0][0] - ymid, rings[0][4] || 0);
  const t0 = pos.length / 3;
  pos.push(rings[n - 1][3] || 0, rings[n - 1][0] - ymid, rings[n - 1][4] || 0);
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i,
        b = j * seg + ((i + 1) % seg),
        cc = (j + 1) * seg + i,
        d = (j + 1) * seg + ((i + 1) % seg);
      dn ? idx.push(a, b, cc, b, d, cc) : idx.push(a, cc, b, b, cc, d);
    }
  }
  for (let i = 0; i < seg; i++) {
    const o = (n - 1) * seg;
    if (dn) {
      idx.push(b0, (i + 1) % seg, i, t0, o + i, o + ((i + 1) % seg));
    } else {
      idx.push(b0, i, (i + 1) % seg, t0, o + ((i + 1) % seg), o + i);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  G.setIndex(idx);
  G.computeVertexNormals();
  const m = new THREE.Mesh(G, M(c));
  m.position.y = ymid;
  return m;
}
const oscale = (rings, k, kz = k) => rings.map(([y, rx, rz, x, z]) => [y, rx * k, rz * kz, x, z]);
// Small low-poly skull (trophy necklace / belt), facing +z.
function oskull(par, x, y, z, k, c = 0xe9b985, rot) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (rot) {
    g.rotation.set(...rot);
  }
  g.add(
    oball(0.1 * k, c, 0, 0, 0, [1, 0.9, 0.95]),
    oball(0.06 * k, c, 0, -0.085 * k, 0.03 * k, [1.1, 0.8, 1]),
    oball(0.03 * k, 0x1a0e08, -0.04 * k, 0.01 * k, 0.085 * k, [1.3, 1.1, 0.5]),
    oball(0.03 * k, 0x1a0e08, 0.04 * k, 0.01 * k, 0.085 * k, [1.3, 1.1, 0.5]),
    oball(0.014 * k, 0x1a0e08, 0, -0.03 * k, 0.1 * k)
  );
  par.add(g);
  return g;
}

// Classes that walk barefoot: the strapped boot is replaced by a bare foot with toes.
const ORC_BAREFOOT = { priest: 1, mud: 1, warlock: 1 };
// Classes with only their own outfit: no arm wraps, chest strap, tooth necklace, belt or default loincloth.
const ORC_NAKED = { mud: 1 };
function orcLeg(p, SK, th, LE, BT, cls) {
  const LD = shade_(LE, 0.6);
  p.add(
    otube(
      SK,
      oscale(
        [
          [0.05, 0.14, 0.14, 0, 0],
          [-0.02, 0.205, 0.2, 0, 0.01],
          [-0.12, 0.215, 0.21, 0, 0.02],
          [-0.24, 0.16, 0.16, 0, 0.025],
          [-0.34, 0.118, 0.12, 0, 0.025],
        ],
        th
      )
    ),
    otube(
      SK,
      oscale(
        [
          [-0.31, 0.125, 0.125, 0, 0.02],
          [-0.39, 0.145, 0.15, 0, -0.015],
          [-0.48, 0.1, 0.1, 0, 0],
          [-0.54, 0.085, 0.085, 0, 0],
        ],
        th
      ),
      14,
      -0.43
    ),
    oball(0.122 * th, SK, 0, -0.34, 0.025)
  );
  if (ORC_BAREFOOT[CLASS_IDS[cls]]) {
    p.add(
      otube(
        SK,
        oscale(
          [
            [-0.52, 0.088, 0.088, 0, 0],
            [-0.6, 0.095, 0.095, 0, 0],
            [-0.66, 0.11, 0.1, 0, 0.02],
          ],
          th
        ),
        12,
        -0.6
      ),
      oball(0.13, SK, 0, -0.655, 0.08, [1, 0.55, 1.45])
    );
    for (let i = -1; i <= 1; i++) {
      p.add(oball(0.047, SK, i * 0.07, -0.675, 0.27 - Math.abs(i) * 0.025, [1, 0.85, 1.2]));
    }
    return;
  }
  p.add(
    // Heavy strapped boot with a thick sole.
    oTC(0.14 * th, 0.157 * th, 0.2, LE, 0, -0.48, 0, 8),
    oTC(0.162 * th, 0.158 * th, 0.05, LD, 0, -0.39, 0, 8),
    oTC(0.162 * th, 0.162 * th, 0.03, LD, 0, -0.5, 0, 8),
    oball(0.035, ORC_GOLD, 0, -0.5, 0.16 * th, [1, 1, 0.6]),
    oball(0.17, BT, 0, -0.6, 0.06, [1.05, 0.72, 1.35]),
    oball(0.11, BT, 0, -0.635, 0.24, [1.15, 0.66, 1]),
    oTC(0.155, 0.168, 0.05, ORC_SOLE, 0, -0.695, 0.09, 10, [1, 1, 1.5])
  );
}

function orcArm(p, sx, SK, th, LE, sleeved, naked) {
  const LD = shade_(LE, 0.6),
    DS = shade_(SK, 0.7),
    u = sleeved ? th * 0.9 : th;
  // Shoulder, bicep and tricep on the upper bone; a thick forearm with a leather wrap below the elbow.
  p.add(
    otube(
      SK,
      oscale(
        [
          [0.1, 0.11, 0.11, 0, 0],
          [0.04, 0.21, 0.2, sx * 0.012, 0],
          [-0.1, 0.215, 0.2, sx * 0.01, 0.01],
          [-0.22, 0.18, 0.18, 0, 0.035],
          [-0.33, 0.125, 0.125, 0, 0.01],
          [-0.38, 0.108, 0.108, 0, 0],
        ],
        u
      )
    ),
    otube(
      SK,
      oscale(
        [
          [-0.34, 0.13, 0.13, 0, 0],
          [-0.43, 0.165, 0.155, 0, 0.01],
          [-0.53, 0.155, 0.145, 0, 0],
          [-0.61, 0.12, 0.115, 0, 0],
          [-0.67, 0.1, 0.095, 0, 0],
        ],
        th
      ),
      14,
      -0.5
    ),
    oball(0.108 * th, SK, 0, -0.36, 0),
    // Inner lat/armpit filler that keeps the arm joined to the flank.
    ...(sleeved ? [] : [oball(0.19 * u, SK, -sx * (0.16 * u + (1 - th) * 0.55), -0.14, 0, [0.85, 1.5, 0.9])]),
    ...(naked
      ? []
      : [
          oTC(0.185 * th, 0.14 * th, 0.19, LE, 0, -0.53, 0, 8),
          oTC(0.195 * th, 0.195 * th, 0.028, LD, 0, -0.45, 0, 8),
          oTC(0.148 * th, 0.148 * th, 0.028, LD, 0, -0.61, 0, 8),
        ]),
    // Big hand: broad palm, curled fingers and a thumb on the inner side.
    otube(
      SK,
      oscale(
        [
          [-0.62, 0.12, 0.1],
          [-0.7, 0.15, 0.115, 0, 0.01],
          [-0.78, 0.145, 0.105, 0, 0.03],
          [-0.86, 0.1, 0.075, 0, 0.05],
        ],
        1
      ),
      12,
      -0.74
    ),
    otube(
      SK,
      [
        [-0.76, 0.135, 0.045, 0, 0.1],
        [-0.82, 0.125, 0.05, 0, 0.125],
        [-0.88, 0.09, 0.045, 0, 0.12],
      ],
      10,
      -0.82
    ),
    oball(0.07, SK, -sx * 0.1, -0.69, 0.07, [1, 1.5, 1], [0.3, 0, sx * 0.2])
  );
}

// Classes whose own chest shell (K.chest) covers the torso: no muscle relief. ORC_SLEEVED: slimmer arm under sleeves.
const ORC_ARMORED = { bow: 1, fire: 1, hammer: 1, ice: 1, necro: 1, daggers: 1, illusion: 1 },
  ORC_SLEEVED = { fire: 1, ice: 1, necro: 1, illusion: 1 };
// Classes whose outfit (robe skirt / waist shell) already covers the hips: no belt or loincloth.
const ORC_DRESSED = { druid: 1, fire: 1, ice: 1, necro: 1, daggers: 1, illusion: 1, bard: 1, priest: 1, mud: 1 };
// Female chest band colour for classes whose outfit sets its own.
const ORC_BAND = { priest: PRIEST_DRESS.WH, mud: 0x4a301c };
function orcTorso(o, up, SK, CL, LE, BR) {
  const DR = ORC_DRESSED[CLASS_IDS[o.cls]],
    DS = shade_(SK, 0.72),
    LD = shade_(LE, 0.6),
    f = !!o.fem,
    AR = ORC_ARMORED[CLASS_IDS[o.cls]];
  // Under armor the torso is slimmed a little so it stays inside the shell.
  const k_ = AR ? 0.93 : 1,
    NK = ORC_NAKED[CLASS_IDS[o.cls]];
  up.add(orod(up, [0, 0.96, 0.02], [0, 1.3, 0.07], f || AR ? 0.15 : 0.19, f || AR ? 0.12 : 0.15, SK, 9));
  if (!f) {
    if (!AR) {
      for (const sx of [-1, 1]) {
        up.add(oball(0.2, SK, sx * 0.25, 1.05, -0.07, [1.35, 0.7, 1]));
      }
    }
    up.add(
      otube(
        BR ? SK : CL,
        oscale(
          [
            [-0.04, 0.33, 0.24],
            [0.1, 0.4, 0.27],
            [0.3, 0.34, 0.25],
            [0.5, 0.38, 0.28],
            [0.64, 0.38, 0.27],
          ],
          0.88,
          0.95
        )
      ),
      otube(
        SK,
        oscale(
          [
            [0.42, 0.36, 0.25],
            [0.58, 0.5, 0.31, 0, 0.04],
            [0.78, 0.6, 0.37, 0, 0.07],
            [0.95, 0.6, 0.34, 0, 0.04],
            [1.08, 0.52, 0.27, 0, -0.03],
            [1.18, 0.3, 0.22, 0, -0.05],
            [1.26, 0.15, 0.15, 0, -0.05],
          ],
          k_ * 0.86,
          k_ * 0.95
        )
      )
    );
    if (!AR && !NK) {
      up.add(oTC(0.075, 0.075, 1, LE, 0, 0.62, 0.02, 5, [1, 1, 4.6], [0, 0, 0.6]));
    }
    if (!AR) {
      for (const sx of [-1, 1]) {
        up.add(
          oball(0.26, SK, sx * 0.2, 0.835, 0.19, [1.12, 0.76, 0.8], [0.22, 0, 0]),
          oball(0.2, SK, sx * 0.23, 0.82, -0.14, [1.2, 1.05, 0.75]),
          oball(0.025, DS, sx * 0.23, 0.8, 0.392)
        );
      }
      orod(up, [0, 1, 0.365], [0, 0.7, 0.4], 0.011, 0.014, DS, 5);
    }
  } else {
    // Female build: wide hips, narrow waist, softer shoulders and a bust.
    const BC = ORC_BAND[CLASS_IDS[o.cls]] || (o.shaman ? 0x7a5a3a : BR ? LE : 0x8c8f96);
    up.add(
      otube(SK, [
        [-0.04, 0.36, 0.25],
        [0.1, 0.39, 0.26],
        [0.22, 0.31, 0.23],
        [0.34, 0.24, 0.2],
        [0.44, 0.22, 0.19],
        [0.54, 0.25, 0.2],
        [0.64, 0.29, 0.22],
      ]),
      otube(
        SK,
        oscale(
          [
            [0.46, 0.22, 0.17],
            [0.6, 0.33, 0.25, 0, 0.03],
            [0.78, 0.4, 0.27, 0, 0.03],
            [0.95, 0.41, 0.26, 0, 0.02],
            [1.08, 0.37, 0.22, 0, -0.03],
            [1.18, 0.24, 0.19, 0, -0.04],
            [1.26, 0.13, 0.13, 0, -0.04],
          ],
          k_
        )
      ),
      oTC(0.4 * k_, 0.37 * k_, 0.25, BC, 0, 0.84, 0.05, 10, [1, 1, 0.7]),
      ...(NK
        ? []
        : [
            oTC(0.41, 0.4, 0.04, LD, 0, 0.955, 0.05, 10, [1, 1, 0.7]),
            oTC(0.34, 0.33, 0.04, LD, 0, 0.71, 0.05, 10, [1, 1, 0.7]),
            oTC(0.06, 0.06, 0.72, LE, 0, 0.62, 0.02, 5, [1, 1, 5]),
          ])
    );
    // Bust: rounded cups over the chest band (the armor shell covers them for armored classes).
    if (!AR) {
      for (const sx of [-1, 1]) {
        up.add(
          oball(0.17, BC, sx * 0.15, 0.83, 0.24, [1, 1.05, 0.95], [0.3, 0, 0]),
          oball(0.03, DS, sx * 0.15, 0.8, 0.41)
        );
      }
    }
    if (!AR) {
      for (const sx of [-1, 1]) {
        up.add(oball(0.15, SK, sx * 0.22, 1.04, -0.05, [1.35, 0.65, 1]));
      }
    }
  }
  if (BR || (f && !AR)) {
    // Bare belly: abs and side muscles for males; the female keeps a smooth midriff (navel only).
    if (!f) {
      for (const [y, z] of [
        [0.52, 0.228],
        [0.39, 0.242],
        [0.26, 0.254],
      ]) {
        for (const sx of [-1, 1]) {
          up.add(oball(0.09, SK, sx * 0.09, y, z, [1.1, 0.78, 0.42]));
        }
      }
      for (const sx of [-1, 1]) {
        up.add(oball(0.14, SK, sx * 0.26, 0.5, 0.05, [0.9, 1.6, 1]));
      }
    }
    up.add(oball(0.02, DS, 0, 0.16, 0.285 * (f ? 0.9 : 1)));
  } else if (!AR) {
    // Laced tunic.
    const z = f ? 0.255 : 0.27;
    for (const sx of [-1, 1]) {
      orod(up, [sx * 0.14, 0.58, z - 0.025], [0, 0.42, z + 0.008], 0.016, 0.016, LD, 5);
    }
    for (let i = 0; i < 3; i++) {
      up.add(B(0.1, 0.018, 0.02, TUSK, 0, 0.37 - i * 0.075, z + 0.015 + i * 0.006).rotateZ(i % 2 ? 0.45 : -0.45));
    }
  }
  if (!AR && !NK) {
    const k = f ? 0.8 : 1;
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3,
        x = Math.sin(a) * 0.3 * k,
        z = (f ? 0.08 : 0.1) + Math.cos(a) * 0.2 * k;
      spike(
        up,
        [x, (f ? 1.0 : 1.12) - Math.abs(a) * 0.12, z],
        [x * 0.6, -1, 0.5],
        0.12 * k,
        0.035,
        i == 3 ? 0xcfc5a8 : TUSK,
        4
      );
    }
  }
  // Necklace of skulls on the chest and a big skull on the belt.
  if (!AR && !NK) {
    const n = f ? 0.8 : 1;
    for (const [x, y, z, k] of [
      [-0.2, 0.92, 0.34, 0.6],
      [0, 0.84, 0.4, 0.8],
      [0.2, 0.92, 0.34, 0.6],
    ]) {
      oskull(up, x * n, y, z * (f ? 0.9 : 1), k * n, 0xe9b985, [0.5, 0, 0]);
    }
  }
  if (!DR) {
    const W0 = f && !AR; // W0: unarmored female, loincloth hangs from the waist belt
    up.add(oTC(0.2, 0.18, 0.3, LE, 0, W0 ? 0.14 : 0.0, W0 ? 0.27 : 0.29, 5, [1.15, 1, 0.22]));
    oskull(up, 0, W0 ? 0.12 : -0.04, W0 ? 0.3 : 0.325, W0 ? 0.7 : 0.85);
    for (let i = 0; i < 7; i++) {
      up.add(
        mesh(geo('Torus', 0.036, 0.011, 5, 8), 0x5a3a22, 0.46, 0.0 - i * 0.07, 0.08 + (i % 2 ? 0.012 : 0)).rotateY(
          i % 2 ? 0 : PI / 2
        )
      );
    }
    // Wide war belt with a bone buckle and a ragged loincloth.
    const trim = shade_(CL, 0.62);
    const hw = f ? 1.18 : 1,
      WB = f && !AR; // unarmored female: belt on the waist (narrowest point), only a thin strap on the hips
    up.add(
      ...(WB
        ? [
            oTC(0.252, 0.25, 0.11, LE, 0, 0.4, 0, 10, [1, 1, 0.86]),
            oTC(0.258, 0.257, 0.025, LD, 0, 0.46, 0, 10, [1, 1, 0.86]),
            oTC(0.256, 0.254, 0.025, LD, 0, 0.34, 0, 10, [1, 1, 0.86]),
            oball(0.07, TUSK, 0, 0.4, 0.2, [1.15, 1, 0.45]),
            oball(0.018, ORC_SOLE, -0.026, 0.41, 0.232),
            oball(0.018, ORC_SOLE, 0.026, 0.41, 0.232),
          ]
        : [
            oTC(0.47, 0.45, 0.15, LE, 0, 0.05, 0, 10, [hw, 1, 0.62]),
            oTC(0.478, 0.474, 0.028, LD, 0, 0.11, 0, 10, [hw, 1, 0.62]),
            oTC(0.462, 0.458, 0.028, LD, 0, -0.01, 0, 10, [hw, 1, 0.62]),
            oball(0.085, TUSK, 0, 0.05, 0.28, [1.15, 1, 0.45]),
            oball(0.022, ORC_SOLE, -0.032, 0.065, 0.318),
            oball(0.022, ORC_SOLE, 0.032, 0.065, 0.318),
          ]),
      ...(WB
        ? [
            B(0.5, 0.2, 0.055, CL, 0, 0.3, 0.235),
            B(0.5, 0.2, 0.055, CL, 0, 0.1, 0.29),
            B(0.5, 0.2, 0.055, CL, 0, 0.3, -0.235),
            B(0.5, 0.24, 0.055, CL, 0, 0.08, -0.29),
            B(0.51, 0.04, 0.065, trim, 0, 0.0, 0.295),
            B(0.51, 0.04, 0.065, trim, 0, -0.04, -0.29),
          ]
        : [
            B(0.42 * hw, f ? 0.14 : 0.3, 0.055, CL, 0, f ? -0.04 : -0.12, 0.275),
            B(0.42 * hw, f ? 0.18 : 0.26, 0.055, CL, 0, f ? -0.06 : -0.1, -0.275),
            B(0.43 * hw, 0.04, 0.065, trim, 0, f ? -0.12 : -0.25, 0.275),
            B(0.43 * hw, 0.04, 0.065, trim, 0, f ? -0.15 : -0.21, -0.275),
          ])
    );
    for (const sx of [-1, 1]) {
      up.add(
        WB
          ? oball(0.026, ORC_GOLD, sx * 0.17, 0.4, 0.19, [1, 1, 0.6])
          : oball(0.032, ORC_GOLD, sx * 0.22, 0.05, 0.26, [1, 1, 0.6])
      );
      spike(up, WB ? [sx * 0.06, 0.34, 0.25] : [sx * 0.062, 0.0, 0.29], [sx * 0.55, -1, 0], 0.1, 0.03, TUSK, 4);
    }
    for (let i = -1; i <= 1; i++) {
      for (const [y, z] of WB
        ? [
            [0.01, 0.295],
            [-0.04, -0.29],
          ]
        : f
          ? [
              [-0.17, 0.275],
              [-0.2, -0.275],
            ]
          : [
              [-0.29, 0.275],
              [-0.25, -0.275],
            ]) {
        spike(up, [i * 0.14, y, z], [0, -1, 0], i ? 0.07 : 0.11, 0.075, CL, 3).scale.z = 0.3;
      }
    }
  }
}

function orcHead(o, hd) {
  const SK = o.skin,
    DS = shade_(SK, 0.68),
    DK = 0x1c0c06,
    f = !!o.fem;
  hd.add(
    otube(SK, [
      [0.36, 0.1, 0.1, 0, -0.03],
      [0.3, 0.2, 0.21, 0, -0.03],
      [0.18, 0.265, 0.265, 0, -0.02],
      [0.05, 0.27, 0.27, 0, 0],
      [-0.06, 0.26, 0.26, 0, 0],
      [-0.15, f ? 0.2 : 0.27, 0.25, 0, 0.01],
      [-0.23, f ? 0.14 : 0.18, 0.18, 0, 0.03],
      [-0.29, 0.09, 0.1, 0, 0.04],
    ])
  );
  // Heavy jaw: chin and underbite.
  hd.add(oball(f ? 0.075 : 0.095, SK, 0, -0.205, f ? 0.17 : 0.2, f ? [1.3, 0.8, 0.9] : [1.45, 0.8, 0.95]));
  // Brow ridge, cheekbones and a broad flat nose.
  const br = f ? 0.95 : 1.3;
  orod(hd, [-0.23, 0.17, 0.178], [0, 0.115, 0.262], 0.056 * br, 0.075 * br, DS, 7);
  orod(hd, [0, 0.115, 0.262], [0.23, 0.17, 0.178], 0.075 * br, 0.056 * br, DS, 7);
  orod(hd, [-0.2, 0.19, 0.2], [-0.07, -0.05, f ? 0.27 : 0.3], 0.012, 0.012, 0x7a3a30, 4);
  if (!f) {
    orod(hd, [0.14, 0.2, 0.215], [0.2, 0.05, 0.2], 0.012, 0.012, 0x7a3a30, 4);
  }
  hd.add(oball(0.05, DS, 0, 0.2, 0.255, f ? [1.4, 0.6, 0.6] : [1.6, 0.7, 0.7]));
  orod(hd, [0, 0.1, 0.252], [0, 0.0, 0.29], 0.032, 0.046, SK, 6);
  hd.add(oball(0.062, SK, 0, -0.015, 0.278, f ? [1.1, 0.85, 0.9] : [1.35, 0.95, 1]));
  for (const sx of [-1, 1]) {
    hd.add(
      oball(0.019, DK, sx * 0.038, -0.04, 0.325),
      oball(0.072, SK, sx * 0.175, -0.025, 0.145, [1, 0.8, 1]),
      // Deep sockets with glowing eyes.
      oball(0.06, DK, sx * 0.11, 0.052, 0.228, [1.3, 0.82, 0.6]),
      glowBit(0.039, o.eye, sx * 0.11, 0.052, 0.256, [1.25, 0.72, 0.65]),
      glowBit(0.014, 0x2a1200, sx * 0.104, 0.05, 0.281)
    );
  }
  // Mouth, lower lip and small teeth.
  hd.add(oball(0.115, 0x2a0c08, 0, -0.118, 0.258, [1.45, 0.28, 0.55]));
  const lip = f ? 0xa84458 : DS,
    lt = f ? 1.3 : 1;
  orod(hd, [-0.15, -0.155, 0.245], [0, -0.145, 0.305], 0.022 * lt, 0.032 * lt, lip, 6);
  orod(hd, [0, -0.145, 0.305], [0.15, -0.155, 0.245], 0.032 * lt, 0.022 * lt, lip, 6);
  for (const x of [-0.07, -0.025, 0.025, 0.07]) {
    spike(hd, [x, -0.14, 0.31], [0, 1, 0.1], f ? 0.032 : 0.042, 0.016, TUSK, 4);
  }
  for (const sx of [-1, 1]) {
    // Curved tusks growing out of the lower jaw.
    if (f) {
      obend(
        hd,
        [
          [sx * 0.118, -0.15, 0.27],
          [sx * 0.155, -0.09, 0.33],
          [sx * 0.17, -0.01, 0.352],
          [sx * 0.155, 0.06, 0.34],
        ],
        0.04,
        0.006,
        0xd8ccaa,
        6
      );
    } else {
      obend(
        hd,
        [
          [sx * 0.135, -0.17, 0.265],
          [sx * 0.18, -0.115, 0.35],
          [sx * 0.2, -0.01, 0.385],
          [sx * 0.18, 0.09, 0.37],
        ],
        0.066,
        0.008,
        0xd8ccaa,
        7
      );
      hd.add(oball(0.056, DS, sx * 0.135, -0.168, 0.262, [1, 0.8, 1]));
    }
    // Long pointed ears.
    obend(
      hd,
      [
        [sx * 0.24, 0.04, -0.03],
        [sx * 0.37, 0.09, -0.065],
        [sx * 0.5, 0.21, -0.12],
      ],
      f ? 0.07 : 0.085,
      0.006,
      SK,
      7
    );
    obend(
      hd,
      [
        [sx * 0.28, 0.045, 0],
        [sx * 0.37, 0.09, -0.025],
        [sx * 0.44, 0.15, -0.07],
      ],
      0.036,
      0.005,
      0xb07a5a,
      5
    );
    hd.add(oball(0.05, SK, sx * 0.265, 0.0, -0.025, [0.9, 1.2, 0.8]));
  }
  if (!f) {
    hd.add(
      mesh(geo('Torus', 0.048, 0.013, 5, 10), ORC_GOLD, -0.39, 0.04, -0.07),
      B(0.018, 0.1, 0.02, 0x8a5a48, 0.17, 0.15, 0.242).rotateZ(0.5),
      oball(0.02, DS, 0.05, 0.215, 0.222)
    );
    for (const sx of [-1, 1]) {
      orod(hd, [sx * 0.05, 0.2, 0.21], [sx * 0.1, 0.29, 0.11], 0.022, 0.012, DS, 5);
    }
  }
}

// Spiked war pauldrons for the classes that don't build their own on top.
function orcPad(o, up, sx, PD0) {
  const PK = o.punk,
    PD = PK ? PD0 : 0x7a4a2a,
    r = [0, 0, -sx * 0.35],
    G = new THREE.Group(),
    fk = o.fem ? 0.8 : 1;
  G.scale.setScalar(fk);
  G.position.y = 0.96 * (1 - fk);
  G.add(
    oHS(0.3, PD, sx * 0.64, 0.96, 0, [1.15, 1, 1.1], r),
    oTC(0.32, 0.34, 0.07, 0x5a3a20, sx * 0.62, 0.94, 0, 10, [1.1, 1, 1.05], r),
    oTC(0.306, 0.31, 0.03, ORC_GOLD, sx * 0.636, 0.972, 0, 10, [1.15, 1, 1.1], r),
    oHS(0.25, shade_(PD, 0.72), sx * 0.74, 0.82, 0, [1.05, 0.8, 1.1], [0, 0, -sx * 0.62]),
    oball(0.085, ORC_GOLD, sx * 0.64, 1.02, 0.28, [1, 1, 0.7])
  );
  spike(G, [sx * 0.68, 1.16, 0], [sx * 0.45, 1, 0], 0.4, 0.09, TUSK, 7);
  for (const z of [-0.16, 0.16]) {
    spike(G, [sx * 0.74, 1.08, z], [sx * 0.8, 0.8, z * 2.2], PK ? 0.3 : 0.22, 0.055, PK ? 0xd8dce4 : TUSK, 6);
  }
  if (PK) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 5) * PI - PI / 2;
      G.add(oball(0.035, 0xd8dce4, sx * (0.62 + Math.sin(a) * 0.05), 0.94, Math.sin(a) * 0.34));
    }
  }
  up.add(G);
}
