// Monster models in a Warcraft 3 style: chunky, hand-painted (vertex gradients plus shader brush noise).
// Purely cosmetic: sizes, radii and stats stay in types.js.
// Humanoids expose the same bones as fig() so anim() and the ragdolls drive them; +z is the front.

// --- Painted material ---
const PAINT_GLSL = `varying vec3 vP;
float mh(vec3 p){
 p=fract(p*.3183099+.1);
 p*=17.;
 return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float mn(vec3 x){
 vec3 i=floor(x),f=fract(x);
 f=f*f*(3.-2.*f);
 float a=mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y);
 float b=mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y);
 return mix(a,b,f.z);
}
`;
// Orc skin/leather: soft blotches, pore grain and a fake emboss (noise sampled offset toward the light).
const ORC_GLSL = `{
 float b=mn(vP*4.5),n=mn(vP*22.);
 float bump=(mn(vP*22.+vec3(.3,.45,.2))-n)*2.2;
 diffuseColor.rgb*=(.92+.16*b)*(1.+.3*bump)*(.94+.12*n);
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.07,1.,.88),n*.5);
}
 `;
function paintMat(m, K = 1, key = 'paint', frag) {
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 vP;\n' +
      s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;')
        .replace(
          '#include <lights_lambert_vertex>',
          [
            '#include <lights_lambert_vertex>',
            '{',
            'float rr=1.-clamp(normalize(transformedNormal).z,0.,1.);',
            'vLightFront+=vec3(1.,.8,.5)*(.7*rr*rr*rr);',
            'vLightFront=vLightFront*.9+vec3(.05,.065,.11)*(1.-vLightFront);',
            '}',
          ].join('\n')
        );
    s.fragmentShader =
      PAINT_GLSL +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' +
          (frag || 'diffuseColor.rgb*=1.+' + K.toFixed(2) + '*(.42*mn(vP*9.)+.18*mn(vP*vec3(26.,11.,26.))-.3);')
      );
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const MPT = paintMat(new THREE.MeshLambertMaterial({ vertexColors: true })),
  MPF = paintMat(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: HIT_FLASH })),
  MPO = paintMat(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.35, 'paintO2', ORC_GLSL),
  MPR = paintMat(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xff6a5a, emissive: 0x550800 }));
// Warm light from above, cool shadows underneath, soft blotches of pigment.
function monTint(v, n, c) {
  sat(c, 0.72);
  c.multiplyScalar(0.92);
  const m = fbm(v.x * 5 + v.y * 3 + 11, v.z * 5 - v.y * 4 + 7, 3),
    up = Math.max(0, n.y),
    dn = Math.max(0, -n.y);
  c.multiplyScalar(0.48 + m * 1.0 + Math.max(-0.12, Math.min(0.12, v.y * 0.18)));
  c.r *= 1 + up * 0.2 - dn * 0.34;
  c.g *= 1 + up * 0.15 - dn * 0.34;
  c.b *= 1 + up * 0.04 - dn * 0.22;
  if (n.z > 0) {
    c.multiplyScalar(1 + n.z * 0.05);
  }
  // Heavier painted shading: darker near the ground, shadowed far side, deep crevices under overhangs.
  c.multiplyScalar((0.7 + 0.3 * Math.min(1, Math.max(0, v.y / 1.7))) * 1.3);
  if (n.x > 0) {
    c.multiplyScalar(1 - n.x * 0.22);
  }
  if (n.y < 0.2) {
    c.multiplyScalar(0.86 + (0.14 * Math.max(0, n.y + 0.5)) / 0.7);
  }
  c.r *= 1.04;
  c.b *= 0.96;
}
// Orc look: flat saturated colors with a gentle top light, so the faceted normals carry the shading.
function orcTint(v, n, c) {
  sat(c, 1.12);
  const m = fbm(v.x * 4 + 3, v.z * 4 - v.y * 3 + 9, 2);
  c.multiplyScalar(0.9 + m * 0.2);
  c.multiplyScalar(n.y > 0 ? 1 + n.y * 0.12 : 1 + n.y * 0.3);
  c.multiplyScalar(0.82 + 0.28 * Math.min(1, Math.max(0, v.y / 1.7)));
}
const faceted = (G) => {
  const F = G.toNonIndexed();
  F.computeVertexNormals();
  return F;
};
// Merges every opaque piece of each bone into one painted mesh (plus one unlit mesh for glowing bits).
function monBake(root, key, facet, tint) {
  const bones = [root];
  root.traverse((o) => {
    if (o.userData.bone) {
      bones.push(o);
    }
  });
  bones.forEach((bone, bi) => {
    const lit = [],
      unlit = [];
    (function walk(o, mx) {
      for (const ch of o.children) {
        if (ch.userData.bone) {
          continue;
        }
        ch.updateMatrix();
        const m = mx.clone().multiply(ch.matrix);
        if (bakeable(ch)) {
          (ch.material.isMeshBasicMaterial ? unlit : lit).push([ch, m]);
        }
        walk(ch, m);
      }
    })(bone, new THREE.Matrix4());
    for (const [parts, mat] of [
      [lit, facet ? MPO : MPT],
      [unlit, VB],
    ]) {
      if (!parts.length) {
        continue;
      }
      const lm = mat !== VB;
      const G = memo('mon' + key + '_' + bi + mat.type + (facet ? 'F' : ''), () => {
        let bakeTint = null;
        if (lm) {
          bakeTint = tint || (facet ? orcTint : monTint);
        }
        const g = merge(parts, bakeTint);
        return facet === 'f' && lm ? faceted(g) : g;
      });
      for (const [m] of parts) {
        m.parent.remove(m);
      }
      const baked = casts(new THREE.Mesh(G, mat));
      baked.userData.baked = 1;
      bone.add(baked);
    }
  });
}
// A single translucent mesh made of many pieces (ghost robes, slime), so the whole shape fades together.
function veil(key, pieces, opacity, emissive, tint, depthWrite = false) {
  const G = memo('veil' + key, () => {
    const parts = pieces().map((m) => {
      m.updateMatrix();
      return [m, m.matrix];
    });
    return merge(parts, tint || monTint);
  });
  const mat = own(
    new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity, emissive, depthWrite })
  );
  mat.userData.em = emissive;
  return new THREE.Mesh(G, mat);
}

// --- Shape helpers ---
const ball = (r, c, x, y, z, sc, rot) => shp(mesh(geo('Sphere', r, 14, 10), c, x, y, z), sc, rot);
const rock = (r, c, x, y, z, sc, rot) => shp(mesh(geo('Dodecahedron', r, 0), c, x, y, z), sc, rot);
const spike = (par, a, dir, len, r, c, s = 6) => {
  const A = V(...a),
    d = V(...dir).normalize(),
    m = CN(r, len, s, c, A.x + (d.x * len) / 2, A.y + (d.y * len) / 2, A.z + (d.z * len) / 2);
  m.quaternion.setFromUnitVectors(_GY, d);
  par.add(m);
  return m;
};
const glowBit = (r, c, x, y, z, sc) => shp(mesh(geo('Sphere', r, 6, 5), 0, x, y, z, MB(c)), sc);
const boneG = (x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.bone = 1;
  return g;
};
const shade_ = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
// Curved blade: a flat tapered strip along pts (in the y/z plane of the weapon).
function blade(par, pts, w, c, edge) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [y0, z0] = pts[i],
      [y1, z1] = pts[i + 1],
      dy = y1 - y0,
      dz = z1 - z0,
      l = Math.hypot(dy, dz),
      a = Math.atan2(-dy, dz),
      k = 1 - (i / pts.length) * 0.55,
      my = (y0 + y1) / 2,
      mz = (z0 + z1) / 2;
    par.add(
      shp(B(0.035, w * k, l + 0.04, c, 0, my, mz), null, [a, 0, 0]),
      shp(B(0.02, 0.025, l + 0.04, edge, 0, my + ((w * k) / 2) * Math.cos(a), mz + ((w * k) / 2) * Math.sin(a)), null, [
        a,
        0,
        0,
      ])
    );
  }
  const [y1, z1] = pts[n],
    [y0, z0] = pts[n - 1];
  spike(par, [0, y1, z1], [0, y1 - y0, z1 - z0], 0.2, w * 0.32, edge, 4);
}

// Stand-in for userData.body on models with nothing that swells or fades (the AI still resets its scale).
const bodyStub = () => mesh(geo('Box', 0.01, 0.01, 0.01), 0);
// --- Hand weapons (grip at y -.65 of the arm bone, pointing +z) ---
const WY = -0.65;
const MWEAP = {
  // Goblin's jagged, rusty cleaver-dagger.
  shiv(g) {
    g.add(
      rod(g, [0, WY, -0.08], [0, WY, 0.18], 0.045, 0.045, 0x4a2c18),
      TC(0.06, 0.06, 0.05, 0x8a6a30, 0, WY, 0.2, 8, null, [PI / 2, 0, 0]),
      ball(0.065, 0x8a6a30, 0, WY, -0.1)
    );
    blade(
      g,
      [
        [WY, 0.2],
        [WY - 0.01, 0.45],
        [WY + 0.03, 0.66],
        [WY + 0.12, 0.8],
      ],
      0.15,
      0x8a8478,
      0xd8d4c8
    );
    for (const z of [0.35, 0.52]) {
      spike(g, [0, WY - 0.07, z], [0, -0.5, -1], 0.1, 0.035, 0x9a948a, 4);
    }
    g.add(ball(0.03, 0x7a3a1a, 0.02, WY, 0.5));
  },
  // Skeleton warrior's ancient notched sword.
  rustSword(g) {
    rod(g, [0, WY, -0.1], [0, WY, 0.2], 0.045, 0.04, 0x3a2418);
    g.add(ball(0.07, 0x6a5028, 0, WY, -0.12), B(0.09, 0.34, 0.07, 0x8a6a30, 0, WY, 0.23));
    for (const s of [-1, 1]) {
      spike(g, [0, WY + s * 0.16, 0.23], [0, s, 0.7], 0.16, 0.04, 0x8a6a30, 5);
    }
    g.add(
      B(0.04, 0.17, 0.78, 0x7c786e, 0, WY, 0.66),
      B(0.05, 0.04, 0.74, 0x4a4640, 0, WY, 0.64),
      B(0.02, 0.025, 0.76, 0xcfd4d8, 0, WY + 0.09, 0.66),
      B(0.02, 0.025, 0.76, 0xcfd4d8, 0, WY - 0.09, 0.66),
      ball(0.04, 0x8a4a22, 0.025, WY + 0.04, 0.5),
      ball(0.035, 0x8a4a22, -0.02, WY - 0.03, 0.85)
    );
    const t = CN(0.095, 0.3, 4, 0xb8bcc0, 0, WY, 1.2);
    t.rotation.x = PI / 2;
    t.scale.z = 0.25;
    g.add(t);
  },
  // Ogre's tree-trunk club with iron bands and spikes.
  club(g) {
    rod(g, [0, WY, -0.2], [0, WY, 0.55], 0.08, 0.12, 0x5a3a20, 8);
    rod(g, [0, WY, 0.55], [0, WY, 1.45], 0.13, 0.3, 0x6b4626, 9);
    g.add(ball(0.3, 0x6b4626, 0, WY, 1.45, [1, 1, 0.8]), ball(0.1, 0x4a2e16, 0, WY, -0.22));
    for (const [z, r] of [
      [0.82, 0.205],
      [1.38, 0.31],
    ]) {
      g.add(TC(r, r, 0.12, 0x54565e, 0, WY, z, 10, null, [PI / 2, 0, 0]));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      spike(
        g,
        [Math.cos(a) * 0.27, WY + Math.sin(a) * 0.27, 1.38],
        [Math.cos(a), Math.sin(a), 0.1],
        0.24,
        0.065,
        0xc8c4b8
      );
      spike(
        g,
        [Math.cos(a + 0.5) * 0.22, WY + Math.sin(a + 0.5) * 0.22, 1.1],
        [Math.cos(a + 0.5), Math.sin(a + 0.5), 0],
        0.14,
        0.045,
        0xb0ac9c
      );
    }
    spike(g, [0, WY, 1.66], [0, 0, 1], 0.28, 0.08, 0xc8c4b8);
    for (let i = 0; i < 4; i++) {
      g.add(TC(0.095, 0.095, 0.045, 0x2e1c10, 0, WY, -0.1 + i * 0.08, 8, null, [PI / 2, 0, 0]));
    }
  },
  // Minotaur's double-bladed great axe.
  greatAxe(g) {
    rod(g, [0, WY, -0.35], [0, WY, 1.35], 0.065, 0.075, 0x4a2c18, 8);
    for (const z of [-0.3, -0.05, 0.2, 0.95]) {
      g.add(TC(0.095, 0.095, 0.07, 0x8a6a30, 0, WY, z, 8, null, [PI / 2, 0, 0]));
    }
    for (const s of [-1, 1]) {
      blade(
        g,
        [
          [WY + s * 0.12, 0.9],
          [WY + s * 0.3, 1],
          [WY + s * 0.34, 1.2],
          [WY + s * 0.2, 1.42],
        ],
        0.34,
        0x62666e,
        0xd0d4dc
      );
    }
    g.add(B(0.09, 0.3, 0.3, 0x54565e, 0, WY, 1.15));
    spike(g, [0, WY, 1.34], [0, 0, 1], 0.3, 0.07, 0xc8c4b8);
  },
  // Dart goblin's long carved blowpipe with feathers.
  blowpipe(g) {
    rod(g, [0, WY, -0.25], [0, WY, 0.95], 0.035, 0.045, 0x9a8038, 8);
    for (const z of [-0.2, 0.1, 0.5, 0.9]) {
      g.add(TC(0.058, 0.058, 0.05, 0x5a2a4a, 0, WY, z, 8, null, [PI / 2, 0, 0]));
    }
    for (const [sx, c] of [
      [1, 0xd84028],
      [-1, 0x30a0b0],
    ]) {
      rod(g, [0, WY, 0.5], [sx * 0.08, WY - 0.14, 0.5], 0.008, 0.008, 0x2a1a10, 4);
      g.add(ball(0.5, c, sx * 0.09, WY - 0.27, 0.5, [0.06, 0.28, 0.12], [0, 0, sx * 0.25]));
    }
  },
  // Skeleton archer's bone-reinforced bow.
  boneBow(g) {
    const y = WY - 0.07;
    g.add(B(0.1, 0.12, 0.26, 0x3a2414, 0, y, 0));
    for (const s of [1, -1]) {
      bend(
        g,
        [
          [0, y, s * 0.12],
          [0, y + 0.06, s * 0.4],
          [0, y + 0.2, s * 0.64],
          [0, y + 0.3, s * 0.78],
          [0, y + 0.24, s * 0.9],
        ],
        0.055,
        0.022,
        0x6a4428,
        6
      );
      spike(g, [0, y + 0.06, s * 0.4], [0, -1, s * 0.3], 0.14, 0.04, 0xd8ccac, 5);
      spike(g, [0, y + 0.2, s * 0.64], [0, -1, s * 0.5], 0.12, 0.032, 0xd8ccac, 5);
      g.add(ball(0.05, 0xd8ccac, 0, y + 0.3, s * 0.78));
    }
    g.add(B(0.012, 0.012, 1.76, 0xe8e8d8, 0, y + 0.25, 0));
  },
};

// --- Humanoid rig shared by goblins, skeletons and the ogre ---
function rig(y, key, o, build) {
  const g = new THREE.Group(),
    up = boneG(0, 0.75),
    hd = boneG(0, 1.3),
    ax = o.ax || 0.56;
  const lL = boneG(-(o.lx || 0.22), 0.72),
    lR = boneG(o.lx || 0.22, 0.72),
    aL = boneG(-ax, 0.87),
    wp = boneG(ax, 0.87);
  g.add(blob(o.shadow || 0.7), lL, lR, up);
  up.add(hd, aL, wp);
  const w = new THREE.Group();
  w.userData.hand = 1;
  if (o.weapon) {
    MWEAP[o.weapon](w);
    wp.add(w);
  }
  build({
    g,
    up,
    hd,
    aL,
    wp,
    lL,
    lR,
    arms: [
      [aL, -1],
      [wp, 1],
    ],
    legs: [
      [lL, -1],
      [lR, 1],
    ],
  });
  const fL = joint(aL, ELBOW),
    fR = joint(wp, ELBOW),
    sL = joint(lL, KNEE),
    sR = joint(lR, KNEE);
  g.scale.setScalar(y.s);
  monBake(g, key);
  g.userData = { lL, lR, wp, aL, up, hd, lance: null, ax, fL, fR, sL, sR };
  return g;
}
// Muscular limbs. Pieces above y -.33 (arm) / -.28 (leg) stay on the upper bone, the rest follows the joint.
function brawnArm(a, sx, sk, t = 1, hand = 1) {
  a.add(
    ball(0.19 * t, sk, sx * 0.02, -0.02, 0, [1, 1.05, 1]),
    rod(a, [0, -0.02, 0], [0, -0.36, 0], 0.15 * t, 0.1 * t, sk, 8),
    ball(0.14 * t, sk, sx * 0.02, -0.18, 0.03, [1, 1.3, 1]),
    ball(0.105 * t, sk, 0, -0.37, 0),
    rod(a, [0, -0.37, 0], [0, -0.6, 0], 0.13 * t, 0.1 * t, sk, 8),
    ball(0.15 * t, sk, 0, -0.44, 0, [1, 1.3, 1]),
    ball(0.145 * hand, sk, 0, -0.68, 0.01, [1, 1.05, 1.1]),
    ball(0.07 * hand, sk, -sx * 0.1 * hand, -0.64, 0.1 * hand)
  );
  for (let i = -1; i <= 1; i++) {
    a.add(ball(0.052 * hand, sk, i * 0.075 * hand, -0.76, 0.09 * hand));
    spike(a, [i * 0.075 * hand, -0.78, 0.12 * hand], [0, -0.6, 1], 0.09 * hand, 0.024 * hand, 0x2a2014, 4);
  }
}
function brawnLeg(l, sk, t = 1) {
  l.add(
    rod(l, [0, 0, 0], [0, -0.31, 0.02], 0.18 * t, 0.11 * t, sk, 8),
    ball(0.15 * t, sk, 0, -0.12, 0.03, [1, 1.4, 1]),
    ball(0.11 * t, sk, 0, -0.34, 0.04),
    rod(l, [0, -0.36, 0.02], [0, -0.6, 0], 0.12 * t, 0.085 * t, sk, 8),
    ball(0.13 * t, sk, 0, -0.43, -0.03, [1, 1.3, 1]),
    ball(0.15 * t, sk, 0, -0.63, 0.08, [1.05, 0.65, 1.45])
  );
  for (let i = -1; i <= 1; i++) {
    l.add(ball(0.062 * t, sk, i * 0.085 * t, -0.66, 0.27 * t));
    spike(l, [i * 0.085 * t, -0.66, 0.3 * t], [0, -0.2, 1], 0.1, 0.028, 0x2a2014, 4);
  }
}
// Ragged cloth flaps hanging all around a belt.
function rags(up, c, rx, rz, y, len, n = 9) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2,
      h = len * (0.65 + hsh(i, n) * 0.6),
      m = B((rx * 1.8 * PI) / n, h, 0.035, i % 2 ? c : shade_(c, 0.75), Math.sin(a) * rx, y - h / 2, Math.cos(a) * rz);
    m.rotation.order = 'YXZ';
    m.rotation.set(-0.18, a, 0);
    up.add(m);
    const t = CN(
      (rx * 0.9 * PI) / n,
      0.14,
      3,
      i % 2 ? c : shade_(c, 0.75),
      Math.sin(a) * (rx + h * 0.18),
      y - h - 0.05,
      Math.cos(a) * (rz + h * 0.18)
    );
    t.rotation.order = 'YXZ';
    t.rotation.set(PI, a, 0);
    t.scale.z = 0.15;
    up.add(t);
  }
}

// --- Goblins ---
function goblinHead(hd, sk, eye, o = {}) {
  const dk = shade_(sk, 0.7),
    Y = -0.06,
    Z = 0.14;
  hd.add(
    ball(0.32, sk, 0, Y + 0.1, Z - 0.04, [1.05, 0.95, 1]),
    ball(0.2, sk, 0, Y - 0.12, Z + 0.1, [1.2, 0.75, 1]),
    rod(hd, [-0.24, Y + 0.17, Z + 0.2], [0, Y + 0.12, Z + 0.28], 0.055, 0.075, dk),
    rod(hd, [0, Y + 0.12, Z + 0.28], [0.24, Y + 0.17, Z + 0.2], 0.075, 0.055, dk)
  );
  // Long hooked nose.
  bend(
    hd,
    [
      [0, Y + 0.1, Z + 0.27],
      [0, Y + 0.02, Z + 0.43],
      [0, Y - 0.08, Z + 0.5],
    ],
    0.065,
    0.028,
    sk,
    7
  );
  hd.add(ball(0.045, sk, 0, Y - 0.06, Z + 0.47), ball(0.025, 0x7a9a30, 0.04, Y + 0.03, Z + 0.4));
  // Wide grin with crooked fangs.
  hd.add(ball(0.14, 0x2a0c08, 0, Y - 0.14, Z + 0.22, [1.35, 0.38, 0.55]));
  for (const [x, h, u] of [
    [-0.13, 0.1, 1],
    [-0.07, 0.055, -1],
    [-0.02, 0.05, 1],
    [0.05, 0.055, -1],
    [0.12, 0.11, 1],
    [0.09, 0.04, -1],
  ]) {
    spike(hd, [x, Y - 0.14 - u * 0.045, Z + 0.3], [0, u, 0.15], h, 0.024, 0xf0e4c0, 4);
  }
  for (const sx of [-1, 1]) {
    hd.add(
      ball(0.065, 0x180a04, sx * 0.12, Y + 0.07, Z + 0.24, [1.2, 0.85, 0.6]),
      glowBit(0.045, eye, sx * 0.12, Y + 0.07, Z + 0.28, [1.15, 0.8, 0.6]),
      glowBit(0.016, 0x200800, sx * 0.115, Y + 0.07, Z + 0.31)
    );
    // Huge notched ears.
    bend(
      hd,
      [
        [sx * 0.26, Y + 0.08, Z - 0.04],
        [sx * 0.48, Y + 0.16, Z - 0.1],
        [sx * 0.72, Y + 0.3, Z - 0.2],
      ],
      0.1,
      0.012,
      sk,
      7
    );
    bend(
      hd,
      [
        [sx * 0.3, Y + 0.08, Z],
        [sx * 0.48, Y + 0.14, Z - 0.05],
        [sx * 0.62, Y + 0.22, Z - 0.1],
      ],
      0.055,
      0.008,
      0xb87858,
      5
    );
    spike(hd, [sx * 0.4, Y + 0.08, Z - 0.07], [sx * 0.5, -1, 0], 0.14, 0.06, sk, 5);
    const r = mesh(geo('Torus', 0.055, 0.014, 5, 10), 0xd8b040, sx * 0.45, Y, Z - 0.07);
    hd.add(r);
    hd.add(ball(0.075, dk, sx * 0.2, Y - 0.05, Z + 0.16));
  }
  if (!o.bald) {
    for (let i = 0; i < 5; i++) {
      spike(
        hd,
        [0, Y + 0.36 - i * i * 0.012, Z + 0.08 - i * 0.09],
        [0, 1, -0.5 - i * 0.15],
        0.22 - i * 0.018,
        0.045,
        0x241408,
        4
      );
    }
  }
}
function goblinBody(R, sk, cloth, eye, o) {
  const { up, hd, lL, lR, arms, legs } = R,
    LT = 0x5a3418,
    LD = 0x34200e,
    GD = 0xc89a40;
  for (const [l] of legs) {
    brawnLeg(l, sk, 0.85);
    l.add(
      TC(0.17, 0.14, 0.2, cloth, 0, -0.1, 0, 8),
      TC(0.125, 0.11, 0.17, LT, 0, -0.48, 0, 8),
      TC(0.132, 0.132, 0.03, LD, 0, -0.43, 0, 8),
      TC(0.122, 0.122, 0.03, LD, 0, -0.53, 0, 8)
    );
  }
  // Scrawny belly, hunched back and a stitched leather vest.
  up.add(
    ball(0.28, sk, 0, 0.18, 0.04, [1, 1, 0.85]),
    ball(0.36, sk, 0, 0.52, 0.06, [1.15, 1, 0.82], [0.3, 0, 0]),
    ball(0.3, sk, 0, 0.72, -0.12, [1.3, 0.8, 0.9]),
    TC(0.37, 0.31, 0.46, LT, 0, 0.42, -0.07, 10, [1.1, 1, 0.78], [0.18, 0, 0]),
    rod(up, [0, 0.7, 0.14], [0, 1.2, 0.12], 0.17, 0.13, sk, 8),
    TC(0.33, 0.34, 0.11, LD, 0, 0.12, 0.01, 10, [1, 1, 0.85]),
    B(0.15, 0.12, 0.06, GD, 0, 0.12, 0.31),
    B(0.07, 0.05, 0.03, LD, 0, 0.12, 0.35)
  );
  bend(
    up,
    [
      [-0.34, 0.88, 0.12],
      [-0.1, 0.62, 0.36],
      [0.16, 0.36, 0.31],
      [0.3, 0.14, 0.24],
    ],
    0.045,
    0.045,
    LD,
    5
  );
  for (let i = 0; i < 4; i++) {
    up.add(ball(0.028, GD, -0.2 + i * 0.13, 0.72 - i * 0.14, 0.35 - i * i * 0.006));
  }
  rags(up, cloth, 0.33, 0.27, 0.07, 0.3, 9);
  up.add(
    ball(0.13, LT, -0.33, 0.02, 0.18, [1, 1.15, 0.8]),
    ball(0.1, 0x7a6a48, 0.32, 0.01, 0.2, [1, 1.2, 0.9]),
    TC(0.05, 0.07, 0.05, LD, -0.33, 0.15, 0.18, 6)
  );
  for (const [a, sx] of arms) {
    brawnArm(a, sx, sk, 0.82, 0.95);
    a.add(TC(0.12, 0.11, 0.16, LT, 0, -0.55, 0, 8), TC(0.128, 0.128, 0.03, GD, 0, -0.49, 0, 8));
  }
  // One spiked scrap-iron shoulder guard.
  up.add(
    HS(0.23, 0x6a6c72, -0.58, 0.94, 0, [1.15, 1, 1.15], [0, 0, 0.4]),
    TC(0.24, 0.25, 0.045, 0x8a6a30, -0.58, 0.93, 0, 10, [1.15, 1, 1.15], [0, 0, 0.4])
  );
  spike(up, [-0.62, 1.1, 0], [-0.6, 1, 0], 0.26, 0.06, 0xd8d0bc);
  spike(up, [-0.7, 1.02, 0.12], [-1, 0.7, 0.4], 0.18, 0.045, 0xd8d0bc);
  goblinHead(hd, sk, eye, o);
}
function goblinFig(y) {
  const sk = 0x55802c;
  return rig(y, 'goblin', { weapon: 'shiv' }, (R) => goblinBody(R, sk, y.o.cloth, y.o.eye, {}));
}
// Dart blower: hooded in purple, painted face, dart quiver on the back.
function dartFig(y) {
  const sk = 0x688a34,
    CL = y.o.cloth;
  return rig(y, 'dart', { weapon: 'blowpipe' }, (R) => {
    goblinBody(R, sk, CL, y.o.eye, { bald: 1 });
    const { up, hd } = R;
    hd.add(
      HS(0.35, CL, 0, 0.06, 0.07, [1.08, 1.05, 1.12], [-0.25, 0, 0]),
      TC(0.355, 0.37, 0.06, 0xc89a40, 0, 0.12, 0.1, 12, [1.08, 1, 1.1], [-0.25, 0, 0])
    );
    spike(hd, [0, 0.3, -0.08], [0, 0.3, -1], 0.45, 0.17, CL, 7);
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Group();
      f.position.set(i * 0.12, 0.34 - Math.abs(i) * 0.03, 0.2);
      f.rotation.set(-0.55, 0, -i * 0.28);
      f.add(
        ball(0.5, [0xd84028, 0xe8b030, 0x30a0b0][Math.abs(i)], 0, 0.2, 0, [0.1, 0.42, 0.04]),
        ball(0.5, 0x201008, 0, 0.38, 0, [0.06, 0.12, 0.045])
      );
      hd.add(f);
    }
    for (const sx of [-1, 1]) {
      hd.add(
        B(0.14, 0.028, 0.02, 0xf0e8d0, sx * 0.18, -0.08, 0.37),
        B(0.028, 0.1, 0.02, 0xd84028, sx * 0.23, -0.14, 0.36)
      );
    }
    const q = new THREE.Group();
    q.position.set(0.2, 0.62, -0.36);
    q.rotation.set(-0.2, 0, -0.45);
    q.add(TC(0.12, 0.09, 0.55, 0x5a3418, 0, 0, 0, 9), TC(0.13, 0.13, 0.05, 0xc89a40, 0, 0.26, 0, 9));
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9,
        x = Math.cos(a) * 0.065,
        z = Math.sin(a) * 0.065;
      q.add(
        TC(0.012, 0.012, 0.26, 0xc8a870, x, 0.36, z, 4),
        ball(0.035, i % 2 ? 0x60e030 : 0xd84028, x, 0.5, z, [1, 1.8, 1])
      );
    }
    up.add(q);
  });
}

// --- Skeletons ---
const BONE = 0xd9cfb2,
  BONE_D = 0x9a8c6c;
function skull(hd, eye) {
  const Y = 0.02;
  hd.add(
    ball(0.27, BONE, 0, Y + 0.1, -0.02, [1, 0.98, 1.08]),
    ball(0.19, BONE, 0, Y - 0.04, 0.11, [1.15, 0.75, 1]),
    rod(hd, [-0.21, Y + 0.13, 0.19], [0, Y + 0.09, 0.25], 0.045, 0.055, BONE),
    rod(hd, [0, Y + 0.09, 0.25], [0.21, Y + 0.13, 0.19], 0.055, 0.045, BONE)
  );
  for (const sx of [-1, 1]) {
    hd.add(
      ball(0.08, 0x07080c, sx * 0.1, Y + 0.03, 0.2, [1.1, 1, 0.7]),
      glowBit(0.034, eye, sx * 0.1, Y + 0.03, 0.26),
      glowBit(0.015, 0xffffff, sx * 0.1, Y + 0.03, 0.29),
      ball(0.075, BONE, sx * 0.17, Y - 0.06, 0.16, [1, 0.7, 1])
    );
  }
  spike(hd, [0, Y - 0.09, 0.27], [0, 1, 0.05], 0.09, 0.038, 0x07080c, 3);
  // Upper teeth and a hanging jaw.
  hd.add(ball(0.12, 0x14100c, 0, Y - 0.15, 0.15, [1.2, 0.5, 0.8]));
  for (let i = -3; i <= 3; i++) {
    hd.add(
      B(0.028, 0.05, 0.025, 0xf0e8d0, i * 0.036, Y - 0.125, 0.27 - i * i * 0.004),
      B(0.026, 0.04, 0.025, 0xe0d4b8, i * 0.034, Y - 0.2, 0.26 - i * i * 0.004)
    );
  }
  hd.add(
    rod(hd, [-0.17, Y - 0.1, 0.05], [-0.11, Y - 0.23, 0.2], 0.035, 0.035, BONE),
    rod(hd, [0.17, Y - 0.1, 0.05], [0.11, Y - 0.23, 0.2], 0.035, 0.035, BONE),
    rod(hd, [-0.11, Y - 0.23, 0.22], [0.11, Y - 0.23, 0.22], 0.045, 0.045, BONE)
  );
  rod(hd, [0.04, Y + 0.35, 0.06], [0.13, Y + 0.22, 0.2], 0.008, 0.008, 0x4a3c28, 4);
  rod(hd, [0.13, Y + 0.22, 0.2], [0.09, Y + 0.15, 0.25], 0.008, 0.008, 0x4a3c28, 4);
}
function skelBody(R, eye) {
  const { up, hd, arms, legs } = R;
  for (const [l] of legs) {
    l.add(
      ball(0.1, BONE, 0, 0, 0),
      rod(l, [0, 0, 0], [0, -0.3, 0.02], 0.065, 0.05, BONE),
      ball(0.085, BONE, 0, -0.33, 0.03),
      ball(0.05, BONE_D, 0, -0.33, 0.11),
      rod(l, [-0.025, -0.36, 0.02], [-0.025, -0.6, 0], 0.045, 0.035, BONE),
      rod(l, [0.045, -0.36, 0], [0.02, -0.6, -0.02], 0.025, 0.022, BONE_D),
      ball(0.065, BONE, 0, -0.61, 0),
      B(0.17, 0.065, 0.14, BONE, 0, -0.65, 0.07)
    );
    for (let i = -1; i <= 1; i++) {
      rod(l, [i * 0.045, -0.66, 0.1], [i * 0.075, -0.68, 0.27], 0.027, 0.017, BONE, 5);
    }
  }
  // Pelvis, spine and a real ribcage.
  for (const sx of [-1, 1]) {
    up.add(
      ball(0.15, BONE, sx * 0.13, 0.03, 0, [1, 0.8, 0.55], [0, 0, sx * 0.5]),
      ball(0.07, 0x1a1410, sx * 0.12, 0.02, 0.07, [1, 1, 0.4])
    );
  }
  up.add(B(0.13, 0.15, 0.11, BONE_D, 0, -0.02, 0));
  for (let i = 0; i < 9; i++) {
    const yy = 0.1 + i * 0.11;
    up.add(ball(0.065, i % 2 ? BONE : BONE_D, 0, yy, -0.07 - Math.sin((i / 8) * PI) * 0.07, [1.1, 0.8, 1]));
    spike(up, [0, yy, -0.12 - Math.sin((i / 8) * PI) * 0.07], [0, -0.2, -1], 0.09, 0.03, BONE_D, 4);
  }
  for (let r = 0; r < 4; r++) {
    const yy = 0.52 + r * 0.13,
      w = 0.25 + Math.sin(((r + 1) / 5) * PI) * 0.12;
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [sx * 0.05, yy + 0.03, -0.17],
          [sx * w * 0.9, yy, -0.1],
          [sx * w, yy - 0.04, 0.08],
          [sx * w * 0.55, yy - 0.08, 0.22],
          [sx * 0.04, yy - 0.04, 0.24],
        ],
        0.037,
        0.024,
        BONE,
        5
      );
    }
  }
  up.add(
    rod(up, [0, 0.48, 0.23], [0, 0.9, 0.23], 0.035, 0.05, BONE_D),
    ball(0.12, 0x120e0a, 0, 0.66, -0.03, [1.2, 1.5, 0.7]),
    glowBit(0.045, eye, 0, 0.66, 0.05),
    rod(up, [0, 0.94, -0.08], [0, 1.2, 0], 0.06, 0.055, BONE)
  );
  for (const sx of [-1, 1]) {
    rod(up, [0, 0.97, 0.18], [sx * 0.46, 0.95, 0.02], 0.045, 0.04, BONE);
  }
  for (const [a, sx] of arms) {
    a.add(
      ball(0.115, BONE, 0, 0, 0),
      rod(a, [0, 0, 0], [0, -0.34, 0], 0.055, 0.045, BONE),
      ball(0.075, BONE, 0, -0.36, 0),
      rod(a, [-0.028, -0.38, 0], [-0.028, -0.62, 0], 0.038, 0.03, BONE),
      rod(a, [0.032, -0.38, 0], [0.028, -0.62, 0], 0.028, 0.024, BONE_D),
      ball(0.075, BONE, 0, -0.66, 0, [1.1, 0.8, 0.8])
    );
    for (let i = -1; i <= 1; i++) {
      bend(
        a,
        [
          [i * 0.045, -0.68, 0.02],
          [i * 0.06, -0.76, 0.08],
          [i * 0.055, -0.74, 0.14],
        ],
        0.024,
        0.012,
        BONE,
        5
      );
    }
    rod(a, [-sx * 0.05, -0.66, 0.02], [-sx * 0.1, -0.69, 0.11], 0.026, 0.016, BONE, 5);
  }
  skull(hd, eye);
}
// Skeleton archer: rotten hood and cloak, bone quiver.
function archerFig(y) {
  return rig(y, 'archer', { weapon: 'boneBow', ax: 0.56 }, (R) => {
    skelBody(R, y.o.eye);
    const { up, hd, aL } = R,
      HC = 0x3a4228,
      HD = 0x252a1a,
      LT = 0x5a3a22;
    hd.add(
      HS(0.34, HC, 0, 0.14, -0.04, [1.05, 1.1, 1.12], [-0.18, 0, 0]),
      ball(0.32, HC, 0, 0.02, -0.14, [1.05, 1.05, 0.95]),
      TC(0.35, 0.36, 0.045, HD, 0, 0.15, -0.04, 12, [1.05, 1, 1.12], [-0.18, 0, 0])
    );
    spike(hd, [0, 0.34, -0.2], [0, 0.2, -1], 0.4, 0.15, HC, 6);
    up.add(
      TC(0.34, 0.52, 0.28, HC, 0, 0.98, -0.1, 10, [1.15, 1, 0.75]),
      TC(0.36, 0.56, 1.05, HD, 0, 0.4, -0.3, 9, [1, 1, 0.16], [0.16, 0, 0])
    );
    for (let i = -3; i <= 3; i++) {
      spike(up, [i * 0.14, -0.1 + hsh(i, 2) * 0.12, -0.4], [i * 0.05, -1, 0], 0.24, 0.07, HD, 3);
    }
    up.add(TC(0.24, 0.27, 0.09, LT, 0, 0.11, 0, 10, [1, 1, 0.75]), B(0.1, 0.09, 0.04, 0x8a6a30, 0, 0.11, 0.2));
    rags(up, HC, 0.25, 0.19, 0.08, 0.34, 7);
    boneQuiver(up);
    aL.add(
      TC(0.085, 0.075, 0.2, LT, 0, -0.5, 0, 8),
      TC(0.092, 0.092, 0.025, 0x8a6a30, 0, -0.43, 0, 8),
      TC(0.083, 0.083, 0.025, 0x8a6a30, 0, -0.57, 0, 8)
    );
  });
}
// Skeleton warrior: horned rusty helm, one pauldron, torn tabard, notched sword and round shield.
function warriorFig(y) {
  return rig(y, 'warrior', { weapon: 'rustSword', ax: 0.56 }, (R) => {
    skelBody(R, y.o.eye);
    const { up, hd, aL, wp, legs } = R,
      IR = 0x5e6068,
      RU = 0x7a4a2a,
      BZ = 0x8a6a30,
      RD = 0x7a1c18;
    hd.add(
      HS(0.31, IR, 0, 0.17, -0.02, [1.04, 1, 1.12]),
      TC(0.32, 0.325, 0.065, BZ, 0, 0.18, -0.02, 12, [1.04, 1, 1.12]),
      B(0.055, 0.2, 0.04, IR, 0, 0.1, 0.33),
      ball(0.06, RU, 0.16, 0.32, 0.14, [1, 0.5, 1])
    );
    bend(
      hd,
      [
        [0, 0.46, 0.2],
        [0, 0.52, -0.02],
        [0, 0.42, -0.26],
      ],
      0.045,
      0.03,
      BZ,
      5
    );
    for (const sx of [-1, 1]) {
      bend(
        hd,
        [
          [sx * 0.28, 0.24, 0],
          [sx * 0.46, 0.3, 0.02],
          [sx * 0.55, 0.47, 0.08],
          [sx * 0.5, 0.62, 0.15],
        ],
        0.08,
        0.012,
        0xe0d4b0,
        6
      );
    }
    up.add(
      HS(0.27, IR, 0.6, 0.96, 0, [1.2, 1, 1.2], [0, 0, -0.38]),
      TC(0.28, 0.29, 0.05, BZ, 0.6, 0.95, 0, 10, [1.2, 1, 1.2], [0, 0, -0.38]),
      HS(0.22, RU, 0.68, 0.82, 0, [1.1, 0.8, 1.15], [0, 0, -0.65])
    );
    spike(up, [0.64, 1.17, 0], [0.5, 1, 0], 0.3, 0.065, 0xd8d0bc);
    up.add(
      TC(0.24, 0.28, 0.09, 0x3a2414, 0, 0.1, 0, 10, [1, 1, 0.78]),
      ball(0.075, BONE, 0, 0.1, 0.22, [1, 1, 0.7]),
      B(0.3, 0.56, 0.035, RD, 0, -0.22, 0.23),
      B(0.3, 0.5, 0.035, RD, 0, -0.19, -0.2),
      B(0.05, 0.5, 0.02, BZ, 0, -0.2, 0.255)
    );
    for (let i = -1; i <= 1; i++) {
      spike(up, [i * 0.1, -0.5, 0.23], [0, -1, 0], 0.16 + (i ? 0 : 0.07), 0.055, RD, 3);
    }
    bend(
      up,
      [
        [0.4, 0.98, 0.12],
        [0.12, 0.66, 0.3],
        [-0.2, 0.28, 0.22],
      ],
      0.04,
      0.04,
      0x3a2414,
      5
    );
    for (const a of [aL, wp]) {
      a.add(TC(0.095, 0.085, 0.2, IR, 0, -0.5, 0, 8), TC(0.1, 0.1, 0.03, BZ, 0, -0.42, 0, 8));
    }
    for (const [l] of legs) {
      l.add(TC(0.09, 0.075, 0.22, IR, 0, -0.49, 0.01, 8), ball(0.075, BZ, 0, -0.33, 0.11, [1, 1, 0.7]));
    }
    // Battered round shield on the off hand.
    const s = new THREE.Group();
    s.userData.hand = 1;
    s.position.set(-0.13, -0.55, 0.12);
    s.rotation.y = -0.55;
    const F = [PI / 2, 0, 0];
    s.add(
      TC(0.43, 0.43, 0.06, 0x5a3a20, 0, 0, 0, 14, null, F),
      mesh(geo('Torus', 0.42, 0.045, 6, 18), IR, 0, 0, 0.02),
      TC(0.17, 0.17, 0.08, RD, 0, 0, 0.03, 12, null, F),
      ball(0.12, IR, 0, 0, 0.07, [1, 1, 0.75])
    );
    spike(s, [0, 0, 0.13], [0, 0, 1], 0.18, 0.05, 0xd8d0bc);
    for (const x of [-0.22, 0, 0.22]) {
      s.add(B(0.015, 0.72 - Math.abs(x), 0.01, 0x2e1c10, x + 0.09, 0, 0.036));
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      s.add(ball(0.035, BZ, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.065));
    }
    aL.add(s);
  });
}

// --- Ogre brute ---
function ogreFig(y) {
  const sk = 0x765262,
    dk = shade_(sk, 0.7),
    BL = 0x96747a,
    LT = 0x4a2c1a,
    IR = 0x585a64,
    GD = 0xb88a38,
    BN = 0xe4d8b8;
  return rig(y, 'ogre', { weapon: 'club', ax: 0.8, lx: 0.28, shadow: 1 }, ({ up, hd, arms, legs }) => {
    for (const [l, sx] of legs) {
      brawnLeg(l, sk, 1.25);
      l.add(
        TC(0.25, 0.2, 0.24, y.o.cloth, 0, -0.1, 0, 9),
        TC(0.16, 0.14, 0.2, LT, 0, -0.5, 0, 9),
        TC(0.17, 0.17, 0.04, IR, 0, -0.44, 0, 9)
      );
    }
    // Huge gut and a barrel chest over a hunched back.
    up.add(
      ball(0.47, sk, 0, 0.28, 0.06, [1.05, 0.95, 0.95]),
      ball(0.35, BL, 0, 0.24, 0.22, [1, 0.95, 0.8]),
      ball(0.06, dk, 0, 0.2, 0.5),
      ball(0.34, sk, -0.24, 0.76, 0.06, [1.1, 0.85, 0.9]),
      ball(0.34, sk, 0.24, 0.76, 0.06, [1.1, 0.85, 0.9]),
      ball(0.52, sk, 0, 0.8, -0.14, [1.35, 0.95, 0.88]),
      ball(0.3, sk, -0.38, 1.04, -0.12, [1.2, 0.8, 1]),
      ball(0.3, sk, 0.38, 1.04, -0.12, [1.2, 0.8, 1])
    );
    for (let i = 0; i < 6; i++) {
      up.add(ball(0.07, dk, (hsh(i, 5) - 0.5) * 0.8, 0.7 + hsh(i, 9) * 0.45, -0.56 + hsh(i, 2) * 0.06, [1, 1, 0.5]));
    }
    // War harness, chain and a skull buckle.
    bend(
      up,
      [
        [0.56, 1.12, 0.14],
        [0.24, 0.88, 0.39],
        [-0.16, 0.56, 0.45],
        [-0.42, 0.24, 0.35],
      ],
      0.04,
      0.04,
      LT,
      6
    );
    bend(
      up,
      [
        [0.56, 1.12, 0.14],
        [0.3, 1, -0.54],
        [-0.2, 0.55, -0.57],
        [-0.42, 0.2, -0.27],
      ],
      0.04,
      0.04,
      LT,
      6
    );
    [
      [-0.4, 1.02, 0.28],
      [-0.28, 0.89, 0.38],
      [-0.14, 0.8, 0.42],
      [0.02, 0.76, 0.44],
      [0.18, 0.8, 0.42],
    ].forEach(([x, yy, z], i) => up.add(mesh(geo('Torus', 0.07, 0.022, 5, 9), IR, x, yy, z).rotateY((i % 2) * 1.2)));
    up.add(
      TC(0.47, 0.49, 0.17, LT, 0, 0.04, 0.01, 12, [1.05, 1, 0.98]),
      ball(0.15, BN, 0, 0.05, 0.5, [1, 1.05, 0.65]),
      B(0.13, 0.07, 0.06, BN, 0, -0.08, 0.52),
      ball(0.04, 0x14080c, -0.055, 0.07, 0.595),
      ball(0.04, 0x14080c, 0.055, 0.07, 0.595)
    );
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [sx * 0.1, 0.14, 0.55],
          [sx * 0.24, 0.2, 0.54],
          [sx * 0.3, 0.34, 0.5],
        ],
        0.045,
        0.008,
        BN,
        5
      );
    }
    rags(up, y.o.cloth, 0.47, 0.43, 0, 0.4, 11);
    for (const [a, sx] of arms) {
      brawnArm(a, sx, sk, 1.4, 1.4);
      a.add(
        TC(0.2, 0.18, 0.24, LT, 0, -0.52, 0, 10),
        TC(0.215, 0.215, 0.05, IR, 0, -0.43, 0, 10),
        TC(0.195, 0.195, 0.05, IR, 0, -0.62, 0, 10),
        TC(0.175, 0.19, 0.07, IR, 0, -0.19, 0, 10)
      );
      for (let i = 0; i < 4; i++) {
        const q = (i * PI) / 2 + 0.4;
        spike(a, [Math.cos(q) * 0.19, -0.52, Math.sin(q) * 0.19], [Math.cos(q), 0, Math.sin(q)], 0.17, 0.045, BN);
      }
    }
    // One massive spiked iron pauldron, a trophy-skull one on the other side.
    up.add(
      HS(0.44, IR, -0.82, 1.02, 0, [1.15, 1, 1.2], [0, 0, 0.4]),
      mesh(geo('Torus', 0.45, 0.05, 6, 18), GD, -0.82, 1.02, 0)
        .rotateY(0.0)
        .rotateX(PI / 2)
        .rotateY(0.4),
      HS(0.36, 0x44464e, -0.96, 0.86, 0, [1.1, 0.8, 1.15], [0, 0, 0.7])
    );
    for (const [dx, dy, dz, l] of [
      [-0.5, 1, 0, 0.48],
      [-1, 0.55, 0.4, 0.36],
      [-1, 0.55, -0.4, 0.36],
      [0, 1, 0.5, 0.28],
    ]) {
      spike(up, [-0.82 + dx * 0.3, 1.1 + dy * 0.24, dz * 0.34], [dx, dy, dz], l, 0.095, BN);
    }
    up.add(
      ball(0.24, BN, 0.82, 1.12, 0.04, [1, 0.95, 1.05]),
      B(0.2, 0.12, 0.14, BN, 0.82, 0.95, 0.17),
      ball(0.065, 0x120608, 0.75, 1.13, 0.26),
      ball(0.065, 0x120608, 0.9, 1.13, 0.26),
      HS(0.36, LT, 0.8, 0.98, 0, [1.15, 0.7, 1.2], [0, 0, -0.4])
    );
    for (const sx of [-1, 1]) {
      bend(
        up,
        [
          [0.82 + sx * 0.18, 1.22, 0],
          [0.82 + sx * 0.34, 1.38, 0.04],
          [0.82 + sx * 0.34, 1.56, 0.14],
        ],
        0.065,
        0.01,
        0xc8b890,
        6
      );
    }
    // Small brutish head sunk between the shoulders.
    const Y = -0.1,
      Z = 0.24;
    hd.add(
      ball(0.29, sk, 0, Y + 0.12, Z - 0.04, [1.02, 0.95, 0.98]),
      ball(0.28, sk, 0, Y - 0.1, Z + 0.08, [1.25, 0.72, 1]),
      rod(hd, [-0.25, Y + 0.18, Z + 0.17], [0, Y + 0.12, Z + 0.27], 0.075, 0.1, dk),
      rod(hd, [0, Y + 0.12, Z + 0.27], [0.25, Y + 0.18, Z + 0.17], 0.1, 0.075, dk),
      ball(0.09, sk, 0, Y + 0.01, Z + 0.31, [1.25, 0.9, 1]),
      ball(0.03, 0x2a1018, -0.05, Y - 0.02, Z + 0.39),
      ball(0.03, 0x2a1018, 0.05, Y - 0.02, Z + 0.39),
      mesh(geo('Torus', 0.055, 0.016, 5, 10), GD, 0, Y - 0.06, Z + 0.4),
      ball(0.15, 0x2a0a0c, 0, Y - 0.12, Z + 0.31, [1.4, 0.35, 0.5]),
      ball(0.19, sk, 0, Y - 0.2, Z + 0.2, [1.25, 0.55, 1])
    );
    for (let i = -2; i <= 2; i++) {
      spike(hd, [i * 0.06, Y - 0.085, Z + 0.37], [0, -1, 0], 0.05, 0.022, BN, 4);
    }
    for (const sx of [-1, 1]) {
      hd.add(
        ball(0.055, 0x180608, sx * 0.11, Y + 0.08, Z + 0.24, [1.2, 0.8, 0.6]),
        glowBit(0.034, y.o.eye, sx * 0.11, Y + 0.08, Z + 0.285, [1.2, 0.75, 0.6])
      );
      bend(
        hd,
        [
          [sx * 0.15, Y - 0.17, Z + 0.34],
          [sx * 0.2, Y - 0.04, Z + 0.43],
          [sx * 0.19, Y + 0.08, Z + 0.43],
        ],
        0.055,
        0.01,
        BN,
        6
      );
      bend(
        hd,
        [
          [sx * 0.2, Y + 0.28, Z - 0.04],
          [sx * 0.43, Y + 0.36, Z - 0.04],
          [sx * 0.56, Y + 0.52, Z + 0.06],
          [sx * 0.52, Y + 0.68, Z + 0.2],
        ],
        0.095,
        0.012,
        0xb8a47c,
        7
      );
      for (let i = 0; i < 3; i++) {
        hd.add(
          TC(
            0.1 - i * 0.015,
            0.1 - i * 0.015,
            0.025,
            0x6a5838,
            sx * (0.27 + i * 0.075),
            Y + 0.31 + i * 0.025,
            Z - 0.04,
            8,
            null,
            [0, 0, -sx * 1.25]
          )
        );
      }
      spike(hd, [sx * 0.27, Y + 0.07, Z - 0.06], [sx, 0.4, -0.3], 0.22, 0.08, sk, 5);
    }
    for (let i = 0; i < 4; i++) {
      spike(hd, [0, Y + 0.38 - i * i * 0.014, Z + 0.02 - i * 0.11], [0, 1, -0.5 - i * 0.18], 0.2, 0.06, 0x1a0c10, 5);
    }
  });
}

// --- Minotaur: bull head with long horns, shaggy mane, hooves and a great axe. ---
function minoFig(y) {
  const fur = 0x6a3a22,
    dk = 0x2e180c,
    mz = 0xa87860,
    LT = 0x3a2414,
    IR = 0x585a64,
    GD = 0xc89a40,
    HN = 0xe4d8b8;
  return rig(y, 'mino', { weapon: 'greatAxe', ax: 0.76, lx: 0.26, shadow: 1 }, ({ up, hd, arms, legs }) => {
    for (const [l] of legs) {
      l.add(
        rod(l, [0, 0, 0], [0, -0.31, 0.06], 0.22, 0.13, fur, 8),
        ball(0.18, fur, 0, -0.12, 0.04, [1, 1.35, 1]),
        rod(l, [0, -0.33, 0.06], [0, -0.58, -0.04], 0.13, 0.1, dk, 8),
        TC(0.12, 0.18, 0.16, 0x16100c, 0, -0.64, 0.02, 9),
        TC(0.135, 0.14, 0.05, IR, 0, -0.53, -0.02, 9)
      );
    }
    // Wide chest, narrow waist and a hump of dark mane.
    up.add(
      ball(0.34, fur, 0, 0.24, 0.02, [1, 0.95, 0.85]),
      ball(0.36, fur, -0.23, 0.78, 0.08, [1.1, 0.9, 0.9]),
      ball(0.36, fur, 0.23, 0.78, 0.08, [1.1, 0.9, 0.9]),
      ball(0.5, fur, 0, 0.76, -0.12, [1.3, 1, 0.85]),
      ball(0.42, dk, 0, 1.06, -0.18, [1.35, 0.85, 0.95])
    );
    for (let i = 0; i < 14; i++) {
      spike(
        up,
        [(hsh(i, 3) - 0.5) * 0.9, 0.95 + hsh(i, 7) * 0.3, -0.38],
        [(hsh(i, 5) - 0.5) * 0.6, 0.3, -1],
        0.28,
        0.08,
        dk,
        4
      );
    }
    bend(
      up,
      [
        [0.54, 1.1, 0.16],
        [0.2, 0.82, 0.42],
        [-0.2, 0.5, 0.4],
        [-0.34, 0.18, 0.28],
      ],
      0.045,
      0.045,
      LT,
      6
    );
    up.add(
      TC(0.34, 0.37, 0.16, LT, 0, 0.06, 0.01, 12, [1.05, 1, 0.9]),
      ball(0.12, GD, 0, 0.07, 0.33, [1, 1, 0.6]),
      B(0.3, 0.5, 0.035, y.o.cloth, 0, -0.2, 0.34)
    );
    rags(up, y.o.cloth, 0.35, 0.3, 0.02, 0.3, 10);
    for (const [a, sx] of arms) {
      brawnArm(a, sx, fur, 1.3, 1.25);
      a.add(TC(0.19, 0.17, 0.22, IR, 0, -0.52, 0, 10), TC(0.2, 0.2, 0.04, GD, 0, -0.43, 0, 10));
    }
    for (const sx of [-1, 1]) {
      up.add(HS(0.3, IR, sx * 0.7, 1.04, 0, [1.15, 1, 1.15], [0, 0, -sx * 0.4]));
      spike(up, [sx * 0.74, 1.22, 0], [sx * 0.6, 1, 0], 0.3, 0.07, HN);
    }
    // Bull head: long muzzle, nose ring and sweeping horns.
    const Y = 0.02,
      Z = 0.2;
    hd.add(
      ball(0.3, fur, 0, Y + 0.1, Z, [1.05, 1, 1]),
      ball(0.2, fur, 0, Y - 0.06, Z + 0.22, [1, 0.9, 1.15]),
      ball(0.17, mz, 0, Y - 0.12, Z + 0.37, [1.2, 0.85, 0.9]),
      ball(0.035, 0x1a0a08, -0.08, Y - 0.09, Z + 0.52),
      ball(0.035, 0x1a0a08, 0.08, Y - 0.09, Z + 0.52),
      mesh(geo('Torus', 0.08, 0.022, 5, 12), GD, 0, Y - 0.2, Z + 0.51),
      rod(hd, [-0.24, Y + 0.2, Z + 0.2], [0, Y + 0.13, Z + 0.29], 0.07, 0.095, dk),
      rod(hd, [0, Y + 0.13, Z + 0.29], [0.24, Y + 0.2, Z + 0.2], 0.095, 0.07, dk),
      ball(0.14, dk, 0, Y + 0.34, Z + 0.04, [1.4, 0.8, 1])
    );
    for (const sx of [-1, 1]) {
      hd.add(
        ball(0.055, 0x180608, sx * 0.13, Y + 0.09, Z + 0.24, [1.2, 0.8, 0.6]),
        glowBit(0.034, y.o.eye, sx * 0.13, Y + 0.09, Z + 0.285, [1.2, 0.75, 0.6])
      );
      bend(
        hd,
        [
          [sx * 0.22, Y + 0.28, Z],
          [sx * 0.52, Y + 0.32, Z],
          [sx * 0.72, Y + 0.5, Z + 0.08],
          [sx * 0.7, Y + 0.72, Z + 0.24],
        ],
        0.12,
        0.012,
        HN,
        8
      );
      spike(hd, [sx * 0.27, Y + 0.12, Z - 0.04], [sx, -0.15, -0.2], 0.24, 0.09, fur, 5);
    }
    for (let i = 0; i < 5; i++) {
      spike(hd, [(i - 2) * 0.06, Y - 0.2, Z + 0.18], [0, -1, 0.1], 0.18, 0.05, dk, 4);
    }
  });
}

// --- Goblin sapper: carries a live powder bomb (userData.body, so it swells before blowing). ---
function sapperFig(y) {
  const sk = 0x5c8030,
    CL = 0x5a3416;
  const body = new THREE.Mesh(
    geo('Sphere', 0.46, 14, 11),
    own(new THREE.MeshLambertMaterial({ color: 0x2c2a30, emissive: 0x140804 }))
  );
  body.material.userData.em = 0x140804;
  body.userData.bone = 1;
  body.position.set(0, 0.62, -0.52);
  for (const r of [
    [PI / 2, 0, 0],
    [0, 0, 0],
    [0, PI / 2, 0],
  ]) {
    body.add(
      mesh(geo('Torus', 0.465, 0.045, 6, 22), 0x7a5a30, 0, 0, 0)
        .rotateX(r[0])
        .rotateY(r[1])
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    body.add(ball(0.045, 0xd0b060, Math.cos(a) * 0.49, 0, Math.sin(a) * 0.49));
  }
  body.add(
    ball(0.14, 0xc03018, 0, 0.02, -0.43, [1, 1, 0.35]),
    B(0.18, 0.04, 0.03, 0xf0d040, 0, 0.02, -0.49),
    B(0.04, 0.18, 0.03, 0xf0d040, 0, 0.02, -0.49),
    TC(0.13, 0.16, 0.14, 0x8a6a30, 0, 0.48, 0, 10),
    glowBit(0.05, 0xff6a10, 0, -0.1, -0.45)
  );
  bend(
    body,
    [
      [0, 0.54, 0],
      [0.03, 0.68, -0.05],
      [0.12, 0.78, -0.04],
      [0.18, 0.82, 0.04],
    ],
    0.028,
    0.024,
    0xc8a870,
    5
  );
  const fuse = mesh(
    geo('Icosahedron', 0.1, 0),
    0,
    0.19,
    0.84,
    0.06,
    own(new THREE.MeshBasicMaterial({ color: 0xffa040 }))
  );
  fuse.userData.dyn = 1;
  body.add(fuse);
  const g = rig(y, 'sapper', {}, (R) => {
    goblinBody(R, sk, CL, 0xffff30, { bald: 1 });
    const { hd, arms } = R;
    // Leather cap, brass goggles, scorched face.
    hd.add(
      HS(0.34, CL, 0, 0.08, 0.08, [1.07, 1, 1.1], [-0.2, 0, 0]),
      TC(0.355, 0.355, 0.07, 0x34200e, 0, 0.13, 0.11, 12, [1.06, 1, 1.08], [-0.2, 0, 0])
    );
    for (const sx of [-1, 1]) {
      hd.add(
        mesh(geo('Torus', 0.085, 0.025, 6, 12), 0xc89a40, sx * 0.12, 0.18, 0.43),
        ball(0.07, 0x40b8c0, sx * 0.12, 0.18, 0.42, [1, 1, 0.4])
      );
    }
    for (const [a] of arms) {
      a.add(ball(0.11, 0x34200e, 0, -0.68, 0.02));
    }
  });
  const u = g.userData;
  u.up.add(body);
  for (const sx of [-1, 1]) {
    bend(
      u.up,
      [
        [sx * 0.22, 0.95, -0.3],
        [sx * 0.3, 1, 0.05],
        [sx * 0.28, 0.66, 0.3],
        [sx * 0.24, 0.28, 0.2],
      ],
      0.04,
      0.04,
      0x34200e,
      5
    );
  }
  monBake(body, 'sapperbomb');
  u.body = body;
  u.fuse = fuse;
  return g;
}

// --- Slime: layered translucent jelly with a dark nucleus, swallowed bones and heavy-lidded eyes. ---
function slimeFig(y) {
  const g = new THREE.Group(),
    c = y.c;
  const b = veil(
    'slime',
    () => {
      const L = [shp(mesh(geo('Sphere', 0.74, 18, 13), c), [1, 1, 1])];
      for (let i = 0; i < 9; i++) {
        const a = (i * PI * 2) / 9,
          r = 0.2 + hsh(i, 4) * 0.12;
        L.push(
          shp(
            mesh(
              geo('Sphere', r, 10, 8),
              i % 2 ? c : 0x3fae52,
              Math.cos(a) * 0.62,
              -0.5 + hsh(i, 8) * 0.14,
              Math.sin(a) * 0.62
            ),
            [1.2, 0.75, 1.2]
          )
        );
      }
      L.push(mesh(geo('Sphere', 0.5, 14, 10), c, 0.08, 0.3, -0.12));
      for (let i = 0; i < 4; i++) {
        const a = i * 2.4;
        L.push(
          mesh(
            geo('Sphere', 0.09 + hsh(i, 1) * 0.06, 10, 8),
            0x86ee86,
            Math.cos(a) * 0.4,
            0.42 + hsh(i, 6) * 0.2,
            Math.sin(a) * 0.4 - 0.1
          )
        );
      }
      return L;
    },
    0.74,
    0x0c3a14,
    null,
    true
  );
  b.position.set(0, 0.65, 0);
  b.scale.set(1.15, 0.8, 1.15);
  b.userData.bone = 1;
  b.renderOrder = 3;
  // Inside: nucleus, a half-digested skull, bones and a rusty blade.
  b.add(
    rock(0.25, 0x14501e, 0, -0.08, -0.05, [1, 0.85, 1], [0.4, 0.7, 0]),
    glowBit(0.11, 0xc8ff70, 0, -0.05, -0.03),
    ball(0.15, 0xd8d0a8, -0.27, 0.04, 0.12, [1, 0.95, 1]),
    B(0.12, 0.08, 0.09, 0xd8d0a8, -0.27, -0.09, 0.2),
    ball(0.042, 0x10180c, -0.32, 0.05, 0.25),
    ball(0.042, 0x10180c, -0.22, 0.05, 0.25)
  );
  rod(b, [0.12, -0.3, 0.2], [0.44, 0.05, -0.05], 0.035, 0.035, 0xd8d0a8);
  b.add(ball(0.065, 0xd8d0a8, 0.44, 0.05, -0.05), ball(0.065, 0xd8d0a8, 0.12, -0.3, 0.2));
  rod(b, [0.2, 0.12, -0.2], [0.4, 0.62, -0.34], 0.03, 0.03, 0x8a7a60);
  spike(b, [0.4, 0.62, -0.34], [0.2, 0.5, -0.14], 0.22, 0.05, 0xa8acb0, 4);
  // Face.
  for (const sx of [-1, 1]) {
    b.add(
      ball(0.14, 0x0c2a10, sx * 0.27, 0.2, 0.64, [1, 1.05, 0.6]),
      glowBit(0.085, 0xeaff60, sx * 0.27, 0.2, 0.7, [1, 0.9, 0.6]),
      glowBit(0.032, 0x102008, sx * 0.26, 0.19, 0.755, [0.6, 1.5, 0.5])
    );
    rod(b, [sx * 0.46, 0.42, 0.6], [sx * 0.1, 0.3, 0.72], 0.05, 0.065, 0x2e8a3c);
  }
  b.add(ball(0.2, 0x0c2a10, 0, -0.14, 0.68, [1.45, 0.5, 0.4]));
  for (const [x, u] of [
    [-0.17, -1],
    [-0.05, 1],
    [0.08, -1],
    [0.18, 1],
  ]) {
    spike(b, [x, -0.14 - u * 0.07, 0.75], [0, u, 0], 0.09, 0.035, 0xcaf8c0, 4);
  }
  for (const [x, yy, z, r] of [
    [-0.3, 0.5, 0.4, 0.14],
    [-0.14, 0.62, 0.3, 0.065],
    [0.42, 0.2, 0.5, 0.05],
  ]) {
    const s = mesh(
      geo('Sphere', r, 8, 6),
      0,
      x,
      yy,
      z,
      memo(
        'slimeShine',
        () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false })
      )
    );
    s.renderOrder = 4;
    b.add(s);
  }
  // Puddle left around its base.
  const pm = own(
    new THREE.MeshLambertMaterial({
      color: 0x2e9a3e,
      emissive: 0x0c3a14,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  pm.userData.em = 0x0c3a14;
  const pud = flat(geo('Circle', 1.05, 18), pm, 0, 0.06, 0);
  pud.userData.dyn = 1;
  g.add(blob(0.9), pud, b);
  monBake(g, 'slime');
  return blobFig(g, y, b, { pud });
}

// --- Wraith: hooded skull, tattered translucent shroud, grasping bone claws and broken chains. ---
function specFig(y) {
  const g = new THREE.Group(),
    float = boneG();
  const b = veil(
    'spec',
    () => {
      const L = [],
        P2 = (m) => (L.push(m), m);
      P2(mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.8, 12, 3, true), 0x7a62c0, 0, 0.08, 0));
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6,
          h = 0.35 + hsh(i, 11) * 0.5,
          m = P2(CN(0.13, h, 4, i % 2 ? 0x5a46a0 : 0x8a72d0, Math.sin(a) * 0.4, -0.32 - h / 2, Math.cos(a) * 0.4));
        m.rotation.order = 'YXZ';
        m.rotation.set(PI + 0.12, a, 0);
        m.scale.z = 0.25;
      }
      P2(ball(0.4, 0x9078d0, 0, 0.42, -0.02, [1.35, 0.75, 0.85]));
      P2(ball(0.37, 0x46348a, 0, 0.82, -0.08, [1, 1.1, 1.05]));
      P2(CN(0.22, 0.6, 8, 0x46348a, 0, 1.05, -0.36)).rotation.x = -1.15;
      for (const s of [-1, 1]) {
        const w = P2(CN(0.17, 0.85, 6, 0x6a52b0, s * 0.5, 0.12, -0.14));
        w.rotation.z = s * 2.75;
        w.scale.z = 0.25;
        for (let k = 0; k < 3; k++) {
          const t = P2(
            CN(0.06, 0.55 - k * 0.08, 4, 0x8a72d0, s * (0.52 + k * 0.14), -0.02 - k * 0.04, -0.2 - k * 0.04)
          );
          t.rotation.set(-0.3, 0, PI + s * 0.25);
          t.scale.z = 0.3;
        }
      }
      return L;
    },
    0.7,
    0x241450
  );
  b.position.y = 0.9;
  b.userData.bone = 1;
  b.renderOrder = 3;
  // Solid bits: skull face, ribs, claws, chains and the soul in its chest.
  const face = new THREE.Group();
  face.position.set(0, 0.78, 0.16);
  face.scale.setScalar(0.9);
  skull(face, 0x9af0ff);
  b.add(face);
  b.add(
    ball(0.2, 0x07040f, 0, 0.82, 0.04, [1.2, 1.3, 0.9]),
    glowBit(0.1, 0xb090ff, 0, 0.3, 0.14),
    glowBit(0.05, 0xffffff, 0, 0.3, 0.2)
  );
  for (let r = 0; r < 3; r++) {
    for (const s of [-1, 1]) {
      bend(
        b,
        [
          [s * 0.04, 0.42 - r * 0.11, 0.34],
          [s * 0.22, 0.4 - r * 0.11, 0.3],
          [s * 0.28, 0.34 - r * 0.11, 0.12],
        ],
        0.028,
        0.016,
        0xb8b0d0,
        5
      );
    }
  }
  for (const s of [-1, 1]) {
    bend(
      b,
      [
        [s * 0.46, 0.44, 0],
        [s * 0.72, 0.2, 0.14],
        [s * 0.6, 0.06, 0.46],
      ],
      0.065,
      0.035,
      0xc4bcdc,
      6
    );
    b.add(ball(0.075, 0xc4bcdc, s * 0.72, 0.2, 0.14), ball(0.075, 0xc4bcdc, s * 0.6, 0.05, 0.48));
    for (let i = -1; i <= 1; i++) {
      bend(
        b,
        [
          [s * 0.6 + i * 0.045, 0.04, 0.52],
          [s * 0.58 + i * 0.1, 0.02, 0.66],
          [s * 0.56 + i * 0.11, -0.11, 0.7],
        ],
        0.026,
        0.006,
        0xe8e0f8,
        5
      );
    }
    b.add(TC(0.095, 0.095, 0.1, 0x585a68, s * 0.64, 0.1, 0.36, 8, null, [1.1, 0, s * 0.3]));
    for (let k = 0; k < 5; k++) {
      b.add(
        mesh(
          geo('Torus', 0.05, 0.016, 5, 8),
          0x585a68,
          s * 0.64 + s * Math.sin(k) * 0.03,
          0.02 - k * 0.085,
          0.32 - k * 0.015
        ).rotateY((k % 2) * 1.4)
      );
    }
  }
  float.add(b);
  g.add(blob(0.55), float);
  monBake(g, 'spec');
  return blobFig(g, y, b, { hover: float });
}

// --- Giant scorpion: chitin plates, eight legs, two pincers and a segmented stinger tail. ---
function scorpFig(y) {
  const g = new THREE.Group(),
    c = 0xa07c28,
    dk = 0x4a300e,
    md = 0x7a581a,
    pale = 0xc8b070;
  const core = boneG(),
    legsA = boneG(),
    legsB = boneG(),
    clawL = boneG(-0.34, 0.5, 0.8),
    clawR = boneG(0.34, 0.5, 0.8),
    tail = boneG(0, 0.62, -0.62);
  g.add(blob(0.85), core, legsA, legsB, clawL, clawR, tail);
  core.add(ball(0.42, md, 0, 0.48, 0, [1.1, 0.55, 1.5]), ball(0.4, pale, 0, 0.4, 0, [0.85, 0.4, 1.35]));
  for (let i = 0; i < 5; i++) {
    const z = 0.34 - i * 0.22,
      w = 0.46 + Math.sin(((i + 0.6) / 5.2) * PI) * 0.12;
    core.add(
      ball(w, i % 2 ? c : md, 0, 0.57 + i * 0.008, z, [1.05, 0.46, 0.34], [-0.14, 0, 0]),
      ball(w * 0.7, dk, 0, 0.7 + i * 0.006, z - 0.03, [0.5, 0.24, 0.4], [-0.14, 0, 0])
    );
    for (const s of [-1, 1]) {
      spike(core, [s * w * 0.98, 0.57, z], [s, 0.35, -0.5], 0.17, 0.055, dk, 4);
    }
    spike(core, [0, 0.77, z - 0.04], [0, 1, -0.7], 0.13, 0.045, pale, 4);
  }
  // Head shield, eye cluster and mandibles.
  core.add(ball(0.34, c, 0, 0.52, 0.68, [1.15, 0.55, 0.95]), ball(0.22, dk, 0, 0.66, 0.62, [1, 0.35, 1]));
  for (const [x, yy, z, r] of [
    [-0.09, 0.66, 0.93, 0.055],
    [0.09, 0.66, 0.93, 0.055],
    [-0.21, 0.62, 0.89, 0.033],
    [0.21, 0.62, 0.89, 0.033],
    [-0.05, 0.71, 0.84, 0.026],
    [0.05, 0.71, 0.84, 0.026],
  ]) {
    core.add(ball(r * 1.35, 0x1a0c04, x, yy, z - 0.015), glowBit(r, y.o.eye, x, yy, z + 0.01));
  }
  for (const s of [-1, 1]) {
    bend(
      core,
      [
        [s * 0.1, 0.46, 0.94],
        [s * 0.16, 0.4, 1.1],
        [s * 0.04, 0.34, 1.2],
      ],
      0.07,
      0.012,
      dk,
      6
    );
    spike(core, [s * 0.2, 0.45, 0.95], [s * 0.4, -0.7, 1], 0.18, 0.032, pale, 4);
  }
  [
    [-1, 0],
    [1, 0],
  ].forEach(([s]) => {
    for (let i = 0; i < 4; i++) {
      const par = (i + (s > 0 ? 1 : 0)) % 2 ? legsA : legsB,
        z = 0.46 - i * 0.3,
        spread = (1.5 - i) * 0.2,
        hip = [s * 0.38, 0.46, z],
        knee = [s * 0.84, 0.78, z + spread * 0.6],
        ank = [s * 1.06, 0.34, z + spread],
        toe = [s * 1.16, 0.02, z + spread * 1.25];
      rod(par, hip, knee, 0.085, 0.065, md, 7);
      rod(par, knee, ank, 0.065, 0.045, c, 7);
      rod(par, ank, toe, 0.045, 0.012, dk, 6);
      par.add(ball(0.09, dk, ...hip), ball(0.08, dk, ...knee), ball(0.052, dk, ...ank));
      spike(par, knee, [s * 0.3, 1, 0], 0.14, 0.04, pale, 4);
      spike(par, ank, [s, 0.4, 0], 0.09, 0.028, dk, 4);
    }
  });
  for (const [cl, s] of [
    [clawL, -1],
    [clawR, 1],
  ]) {
    rod(cl, [0, 0, 0], [s * 0.34, 0.06, 0.24], 0.11, 0.095, md, 8);
    cl.add(ball(0.125, dk, s * 0.34, 0.06, 0.24));
    rod(cl, [s * 0.34, 0.06, 0.24], [s * 0.24, 0.04, 0.6], 0.095, 0.11, c, 8);
    cl.add(ball(0.24, c, s * 0.22, 0.05, 0.76, [1, 0.68, 1.25]), ball(0.15, md, s * 0.22, 0.15, 0.72, [1, 0.5, 1.2]));
    bend(
      cl,
      [
        [s * 0.34, 0.06, 0.88],
        [s * 0.4, 0.07, 1.14],
        [s * 0.3, 0.06, 1.34],
        [s * 0.17, 0.05, 1.4],
      ],
      0.11,
      0.012,
      md,
      7
    );
    bend(
      cl,
      [
        [s * 0.08, 0.03, 0.88],
        [s * 0.03, 0.01, 1.1],
        [s * 0.12, 0.02, 1.3],
      ],
      0.085,
      0.012,
      dk,
      7
    );
    for (let i = 0; i < 3; i++) {
      spike(cl, [s * (0.3 - i * 0.02), 0.06, 1 + i * 0.11], [-s, 0, 0.2], 0.09, 0.03, pale, 4);
      spike(cl, [s * (0.09 - i * 0.008), 0.02, 0.96 + i * 0.1], [s, 0, 0.2], 0.07, 0.025, pale, 4);
    }
    spike(cl, [s * 0.44, 0.1, 0.76], [s, 0.5, 0], 0.16, 0.055, pale, 4);
  }
  // Tail, in the tail bone's space (it pivots at the rear of the body).
  const pts = [
    [0, 0, 0],
    [0, 0.3, -0.3],
    [0, 0.68, -0.42],
    [0, 1.05, -0.32],
    [0, 1.27, -0.02],
    [0, 1.26, 0.34],
    [0, 1.12, 0.6],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      q = pts[i + 1],
      r = 0.2 - i * 0.016;
    rod(tail, a, q, r * 0.8, r * 0.68, i % 2 ? c : md, 8);
    tail.add(
      ball(r, i % 2 ? md : c, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2, [1, 1, 1]),
      ball(r * 0.62, dk, ...q)
    );
    spike(
      tail,
      [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2 + r * 0.5, (a[2] + q[2]) / 2 - r * 0.55],
      [0, 1, -0.9],
      0.14,
      0.04,
      pale,
      4
    );
  }
  tail.add(
    ball(0.19, 0x8a5a18, 0, 1.06, 0.7, [1, 1, 1.2]),
    glowBit(0.075, 0x9aff30, 0.1, 1.08, 0.73),
    glowBit(0.075, 0x9aff30, -0.1, 1.08, 0.73)
  );
  bend(
    tail,
    [
      [0, 1, 0.84],
      [0, 0.86, 0.98],
      [0, 0.68, 1],
    ],
    0.085,
    0.008,
    0x2a1808,
    7
  );
  tail.add(glowBit(0.04, 0xc8ff40, 0, 0.67, 1));
  monBake(g, 'scorp');
  return blobFig(g, y, bodyStub(), { parts: { legsA, legsB, clawL, clawR, tail, core } });
}

// --- Shadow sorcerer: floating robe, skull pauldrons, deep hood, horned staff and orbiting runestones. ---
function shadeFig(y) {
  const g = new THREE.Group(),
    h = boneG(),
    wp = boneG(0.66, 1.1, 0.18),
    orbitG = boneG(0, 1.05, 0),
    RB = 0x2a1844,
    RM = 0x452468,
    TR = 0xa8843c,
    BN = 0xcfc4ac;
  g.add(blob(0.65), h);
  h.add(
    TC(0.22, 0.46, 0.95, RB, 0, 0.88, 0, 12),
    TC(0.25, 0.5, 0.18, RM, 0, 0.5, 0, 12),
    TC(0.5, 0.52, 0.04, TR, 0, 0.43, 0, 16)
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      len = 0.28 + hsh(i, 13) * 0.3,
      m = CN(0.13, len, 4, i % 2 ? RB : RM, Math.sin(a) * 0.45, 0.42 - len / 2, Math.cos(a) * 0.45);
    m.rotation.order = 'YXZ';
    m.rotation.set(PI + 0.08, a, 0);
    m.scale.z = 0.25;
    h.add(m);
  }
  h.add(
    B(0.2, 0.95, 0.04, RM, 0, 0.82, 0.37),
    B(0.035, 0.95, 0.02, TR, -0.11, 0.82, 0.395),
    B(0.035, 0.95, 0.02, TR, 0.11, 0.82, 0.395)
  );
  for (let i = 0; i < 3; i++) {
    h.add(shp(mesh(geo('Octahedron', 0.05, 0), 0, 0, 0.55 + i * 0.24, 0.41, MB(0xc070ff)), [1, 1.4, 0.5]));
  }
  h.add(
    ball(0.33, RB, 0, 1.34, 0, [1.25, 1, 0.85]),
    TC(0.27, 0.3, 0.1, 0x181020, 0, 1.1, 0, 12, [1, 1, 0.85]),
    ball(0.08, BN, 0, 1.1, 0.27, [1, 1, 0.7]),
    ball(0.02, 0x080410, -0.028, 1.11, 0.33),
    ball(0.02, 0x080410, 0.028, 1.11, 0.33)
  );
  // Skull pauldrons with curved spikes.
  for (const s of [-1, 1]) {
    h.add(
      HS(0.28, 0x34303e, s * 0.5, 1.45, 0, [1.15, 1, 1.15], [0, 0, -s * 0.4]),
      TC(0.29, 0.3, 0.045, TR, s * 0.5, 1.44, 0, 12, [1.15, 1, 1.15], [0, 0, -s * 0.4]),
      ball(0.12, BN, s * 0.56, 1.5, 0.24),
      B(0.09, 0.06, 0.07, BN, s * 0.56, 1.41, 0.3),
      glowBit(0.028, 0xc070ff, s * 0.52, 1.5, 0.345),
      glowBit(0.028, 0xc070ff, s * 0.6, 1.5, 0.345)
    );
    bend(
      h,
      [
        [s * 0.55, 1.65, 0],
        [s * 0.76, 1.86, -0.02],
        [s * 0.78, 2.1, 0.06],
      ],
      0.08,
      0.008,
      BN,
      6
    );
    bend(
      h,
      [
        [s * 0.68, 1.52, -0.1],
        [s * 0.94, 1.62, -0.16],
        [s * 1.02, 1.8, -0.14],
      ],
      0.05,
      0.006,
      BN,
      5
    );
    rod(h, [s * 0.46, 1.36, 0], [s * 0.64, 1.12, 0.14], 0.12, 0.17, RM, 9);
    h.add(TC(0.18, 0.18, 0.03, TR, s * 0.66, 1.1, 0.15, 10, null, [-0.4, 0, s * 0.6]));
    for (let i = -1; i <= 1; i++) {
      bend(
        h,
        [
          [s * 0.66 + i * 0.035, 1.08, 0.18],
          [s * 0.68 + i * 0.06, 0.98, 0.25],
          [s * 0.67 + i * 0.065, 0.92, 0.31],
        ],
        0.022,
        0.006,
        0x8a7aa0,
        4
      );
    }
  }
  // Hood, void face and high collar.
  h.add(
    HS(0.34, RM, 0, 1.74, -0.03, [1.05, 1.15, 1.15], [-0.15, 0, 0]),
    ball(0.31, RB, 0, 1.66, -0.12, [1.05, 1.1, 0.95]),
    TC(0.35, 0.36, 0.045, TR, 0, 1.75, -0.03, 14, [1.05, 1, 1.15], [-0.15, 0, 0]),
    ball(0.23, 0x05020a, 0, 1.68, 0.1, [1, 1.15, 0.95]),
    TC(0.4, 0.24, 0.34, RB, 0, 1.5, -0.2, 10, [1.1, 1, 0.45], [-0.2, 0, 0])
  );
  spike(h, [0, 1.98, -0.14], [0, 0.7, -1], 0.45, 0.14, RM, 7);
  for (const s of [-1, 1]) {
    bend(
      h,
      [
        [s * 0.24, 1.96, 0],
        [s * 0.4, 2.12, -0.02],
        [s * 0.4, 2.34, 0.07],
      ],
      0.055,
      0.006,
      0x1a1420,
      6
    );
    h.add(
      glowBit(0.05, 0xd080ff, s * 0.085, 1.71, 0.31, [1.3, 0.7, 0.6]),
      glowBit(0.018, 0xffffff, s * 0.085, 1.71, 0.345)
    );
  }
  // Staff with a floating soul crystal in a claw of horns.
  rod(wp, [0, -0.86, 0], [0, 1.08, 0], 0.04, 0.05, 0x3a2434, 8);
  spike(wp, [0, -0.86, 0], [0, -1, 0], 0.2, 0.05, 0x8c8f96);
  for (const yy of [-0.4, 0.1, 0.55, 1.02]) {
    wp.add(TC(0.07, 0.07, 0.06, TR, 0, yy, 0, 10));
  }
  wp.add(
    ball(0.11, BN, 0, 1.12, 0.02),
    ball(0.028, 0x080410, -0.04, 1.13, 0.11),
    ball(0.028, 0x080410, 0.04, 1.13, 0.11)
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    bend(
      wp,
      [
        [Math.cos(a) * 0.07, 1.12, Math.sin(a) * 0.07],
        [Math.cos(a) * 0.24, 1.3, Math.sin(a) * 0.24],
        [Math.cos(a) * 0.2, 1.52, Math.sin(a) * 0.2],
        [Math.cos(a) * 0.06, 1.64, Math.sin(a) * 0.06],
      ],
      0.04,
      0.006,
      BN,
      5
    );
  }
  wp.add(
    shp(mesh(geo('Octahedron', 0.16, 0), 0, 0, 1.38, 0, MB(0xb050ff)), [1, 1.45, 1]),
    shp(mesh(geo('Octahedron', 0.07, 0), 0, 0, 1.38, 0, MB(0xf4e0ff)), [1, 1.45, 1])
  );
  h.add(wp);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      x = Math.cos(a) * 0.86,
      z = Math.sin(a) * 0.86;
    orbitG.add(
      rock(0.1, 0x3a2c50, x, (i % 2) * 0.2 - 0.1, z, [0.8, 1.5, 0.8], [0.3, a, 0.2]),
      glowBit(0.032, 0xc070ff, x * 1.09, (i % 2) * 0.2 - 0.1, z * 1.09)
    );
  }
  h.add(orbitG);
  // Wisps fading out under the robe.
  const wm = veil(
    'shadewisp',
    () => {
      const L = [];
      for (const [x, z, len, r] of [
        [0, 0, 0.75, 0.2],
        [-0.24, 0.1, 0.45, 0.12],
        [0.24, 0.06, 0.5, 0.12],
        [0.05, -0.25, 0.58, 0.13],
        [-0.1, 0.22, 0.35, 0.09],
      ]) {
        const t = CN(r, len, 6, 0x6a30a8, x, 0.42 - len * 0.4, z);
        t.rotation.x = PI;
        L.push(t);
      }
      return L;
    },
    0.5,
    0x2a0a50
  );
  h.add(wm);
  monBake(g, 'shade');
  return blobFig(g, y, bodyStub(), { wp, hover: h, orbit: orbitG });
}

// --- Supply crate: planked wood, iron corners and a branded mark. ---
function crateFig(y) {
  const g = new THREE.Group(),
    WD = 0x9a6a3a,
    DK = 0x5a3a1a,
    IR = 0x54565e,
    b = B(0.9, 0.9, 0.9, 0x3a2410, 0, 0.5, 0);
  g.add(b);
  for (let i = 0; i < 4; i++) {
    const o = -0.345 + i * 0.23,
      c = i % 2 ? WD : 0x86592e;
    g.add(
      B(0.2, 0.93, 0.04, c, o, 0.5, 0.45),
      B(0.2, 0.93, 0.04, c, o, 0.5, -0.45),
      B(0.04, 0.93, 0.2, c, 0.45, 0.5, o),
      B(0.04, 0.93, 0.2, c, -0.45, 0.5, o),
      B(0.2, 0.04, 0.93, c, o, 0.96, 0)
    );
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(B(0.13, 1, 0.13, DK, sx * 0.44, 0.5, sz * 0.44));
      for (const yy of [0.08, 0.92]) {
        g.add(B(0.17, 0.15, 0.17, IR, sx * 0.44, yy, sz * 0.44), ball(0.03, 0xc8c0a8, sx * 0.44, yy, sz * 0.53));
      }
    }
  }
  for (const yy of [0.08, 0.92]) {
    for (const s of [-1, 1]) {
      g.add(B(0.92, 0.11, 0.07, DK, 0, yy, s * 0.47), B(0.07, 0.11, 0.92, DK, s * 0.47, yy, 0));
    }
  }
  rod(g, [-0.36, 0.18, 0.49], [0.36, 0.82, 0.49], 0.045, 0.045, DK, 6);
  g.add(ball(0.13, 0x6a1c14, 0, 0.5, 0.49, [1, 1, 0.2]), ball(0.06, 0xd8b868, 0, 0.52, 0.52, [1, 1, 0.3]));
  g.rotation.y = rnd(0, PI);
  monBake(g, 'crate');
  return blobFig(g, y, bodyStub());
}

// --- Training dummy: wooden post with a straw-stuffed torso and a target mark. ---
function dummyFig(y) {
  const g = new THREE.Group(),
    wood = 0x7a5530,
    straw = 0xc9a85c,
    cloth = 0x8a6a3a;
  g.add(
    B(0.9, 0.12, 0.9, 0x4a3420, 0, 0.06, 0), // base
    B(0.16, 1.7, 0.16, wood, 0, 0.9, 0), // post
    B(1.1, 0.14, 0.14, wood, 0, 1.45, 0), // arms
    ball(0.38, straw, 0, 1.2, 0, [1, 1.3, 0.8]), // torso
    ball(0.24, cloth, 0, 1.95, 0), // head
    ball(0.15, 0x6a1c14, 0, 1.22, 0.3, [1, 1, 0.2]), // target mark
    ball(0.07, 0xd8b868, 0, 1.22, 0.33, [1, 1, 0.3])
  );
  monBake(g, 'dummy');
  return blobFig(g, y, bodyStub());
}

// Model factory used by enemyView(), in the order of TY.
const MONFIG = [
  goblinFig, // mob_goblin
  archerFig, // mob_archer
  ogreFig, // mob_brute
  slimeFig, // mob_slime
  sapperFig, // mob_bomb
  specFig, // mob_spectre
  scorpFig, // mob_scorpion
  crateFig, // mob_crate
  dartFig, // mob_goblin_dart_thrower
  warriorFig, // mob_skeleton_warrior
  shadeFig, // mob_dark_sorcerer
  minoFig, // mob_minotaur
  dummyFig, // mob_training_dummy
];
function monsterModel(t, y) {
  const g = MONFIG[t](y);
  g.userData.mon = 1;
  return g;
}

// Idle and attack motion of parts anim() doesn't know about; runs for visible enemies on host and guests.
function monAnim(e, mov) {
  const u = e.g.userData,
    ph = e.ph || 0,
    ty = e.tel && e.tel[0],
    sw = e.sw > 0 ? Math.sin(Math.min(1, 1 - e.sw / 0.3) * PI) : 0;
  if (u.parts) {
    const p = u.parts,
      w = mov ? 1 : 0,
      s = T * 22 + ph;
    p.legsA.position.set(0, Math.max(0, Math.sin(s)) * 0.13 * w, Math.cos(s) * 0.11 * w);
    p.legsB.position.set(0, Math.max(0, -Math.sin(s)) * 0.13 * w, -Math.cos(s) * 0.11 * w);
    p.core.position.y = mov ? Math.abs(Math.sin(s)) * 0.04 : Math.sin(T * 3 + ph) * 0.02;
    const snap = Math.sin(T * 2.4 + ph) * 0.09 + sw * 0.55,
      aim = e.ws == 1 || ty == 4;
    p.clawL.rotation.set(-sw * 0.35, 0.06 + snap - (aim ? 0.35 : 0), 0);
    p.clawR.rotation.set(-sw * 0.35, -0.06 - snap + (aim ? 0.35 : 0), 0);
    p.clawL.position.z = p.clawR.position.z = 0.8 + sw * 0.22;
    // The tail coils back while aiming and whips forward on the attack.
    p.tail.rotation.x = aim ? -0.34 + Math.sin(T * 34) * 0.03 : Math.sin(T * 2.1 + ph) * 0.08 + sw * 0.5;
    p.tail.rotation.y = aim ? 0 : Math.sin(T * 1.6 + ph) * 0.12;
    return;
  }
  if (u.orbit) {
    u.orbit.rotation.y = T * 2.2 + ph;
    u.orbit.position.y = 1.05 + Math.sin(T * 4 + ph) * 0.06;
    return;
  }
  if (e.t.spec && u.hover) {
    u.hover.position.y = 0.1 + Math.sin(T * 3.2 + ph) * 0.13;
    u.hover.rotation.set((mov ? 0.2 : 0) + sw * 0.4, 0, Math.sin(T * 2 + ph) * 0.07);
    return;
  }
  // Minotaur: paws the ground while casting, then charges with its head down.
  if (e.t.mino) {
    const run = e.ws == 2 || (ty == 6 && e.tel[3] >= 1);
    if (run) {
      u.up.rotation.x = 0.8;
      u.hd.rotation.x = -0.25;
    } else if (e.ws == 1 || ty == 6) {
      u.up.rotation.x = 0.5;
      u.hd.rotation.x = 0.15;
      u.lR.rotation.x = Math.sin(T * 30) * 0.55;
    }
    return;
  }
  if (u.pud) {
    const k = 1 + Math.sin(T * 5 + ph) * 0.07;
    u.pud.scale.set(k, 2 - k, 1);
  }
}

// --- Monster projectiles (one merged mesh each, shared geometry) ---
const projMesh = (key, build, x, y, z) => {
  const G = memo('proj' + key, () => {
    const g = new THREE.Group();
    build(g);
    const parts = [];
    g.updateMatrixWorld(true);
    g.traverse((m) => {
      if (m.isMesh) {
        parts.push([m, m.matrixWorld]);
      }
    });
    return merge(parts, null);
  });
  const m = new THREE.Mesh(G, VL);
  m.position.set(x, y, z);
  return m;
};
const arrowMesh = (x, y, z) =>
  projMesh(
    'arrow',
    (g) => {
      rod(g, [0, 0, -0.55], [0, 0, 0.4], 0.028, 0.028, 0xc8a070, 6);
      const t = CN(0.085, 0.26, 4, 0xd8dce4, 0, 0, 0.52);
      t.rotation.x = PI / 2;
      g.add(t, TC(0.045, 0.045, 0.07, 0x6a4a2a, 0, 0, 0.37, 6, null, [PI / 2, 0, 0]));
      for (let i = 0; i < 3; i++) {
        const a = (i * PI * 2) / 3,
          f = B(0.015, 0.15, 0.3, i ? 0xd8d0c0 : 0xc03028, Math.sin(a) * 0.08, Math.cos(a) * 0.08, -0.45);
        f.rotation.z = -a;
        g.add(f);
      }
    },
    x,
    y,
    z
  );
const dartMesh = (x, y, z) =>
  projMesh(
    'dart',
    (g) => {
      rod(g, [0, 0, -0.22], [0, 0, 0.24], 0.022, 0.022, 0x8a6a38, 5);
      const t = CN(0.045, 0.2, 5, 0x90ff50, 0, 0, 0.34);
      t.rotation.x = PI / 2;
      g.add(t);
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2,
          f = B(0.012, 0.13, 0.2, i % 2 ? 0x30a0b0 : 0xd84028, Math.sin(a) * 0.065, Math.cos(a) * 0.065, -0.24);
        f.rotation.z = -a;
        g.add(f);
      }
    },
    x,
    y,
    z
  );
const stingMesh = (x, y, z) =>
  projMesh(
    'sting',
    (g) => {
      bend(
        g,
        [
          [0, 0, -0.35],
          [0, 0.03, 0],
          [0, 0, 0.28],
          [0, -0.07, 0.55],
        ],
        0.13,
        0.008,
        0x3a2408,
        8
      );
      g.add(
        ball(0.18, 0x9a6a18, 0, 0, -0.35, [1, 1, 1.25]),
        ball(0.1, 0xb8ff40, 0, 0, -0.5),
        ball(0.06, 0xb8ff40, 0, 0.06, -0.18)
      );
    },
    x,
    y,
    z
  );
// Sorcerer's orb: a black heart in a violet shell with circling shards (spun by shotFx).
function shadeOrbMesh(x, y, z) {
  const m = mesh(geo('Icosahedron', 0.2, 1), 0, x, y, z, MB(0x16042a)),
    halo = mesh(
      geo('Icosahedron', 0.33, 1),
      0,
      0,
      0,
      0,
      own(new THREE.MeshBasicMaterial({ color: 0x9040ff, transparent: true, opacity: 0.45, depthWrite: false }))
    ),
    ringG = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      s = mesh(
        geo('Octahedron', 0.09, 0),
        0,
        Math.cos(a) * 0.46,
        Math.sin(a * 2) * 0.12,
        Math.sin(a) * 0.46,
        MB(0xe0b0ff)
      );
    s.scale.set(0.6, 1.7, 0.6);
    ringG.add(s);
  }
  m.add(halo, ringG);
  return m;
}
