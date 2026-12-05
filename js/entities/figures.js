// Character and weapon models.
const ORBS = [];
function weapon(k) {
  const g = new THREE.Group(),
    y = -0.65;
  if (ORC_WEAPONS[k]) {
    ORC_WEAPONS[k](g, y);
    return g;
  }
  const ZR = [PI / 2, 0, 0];
  if (k == 1) {
    g.add(TC(0.035, 0.04, 0.35, 0x5a3a20, 0, y, 0.18, 5, null, ZR), B(0.22, 0.06, 0.06, 0x8a7a50, 0, y, 0.36));
    const bl = mesh(geo('Cone', 0.07, 0.55, 4), 0xc8ccd4, 0, y, 0.66);
    bl.scale.set(1, 1, 0.45);
    bl.rotation.x = PI / 2;
    g.add(bl);
  }
  if (k == 2) {
    g.add(B(0.06, 0.1, 1.2, 0xdadada, 0, y, 0.6));
  }
  if (k == 3) {
    g.add(
      TC(0.07, 0.09, 1.25, 0x6b4a2a, 0, y, 0.55, 6, null, ZR),
      SP(0.34, 0x6a6a72, 0, y, 1.22),
      TC(0.36, 0.36, 0.1, 0x4a4a52, 0, y, 1.22, 8, null, ZR)
    );
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const s = mesh(geo('Cone', 0.08, 0.3, 5), 0xd0d0d0, a * 0.34, y + b * 0.34, 1.22);
      if (a) {
        s.rotation.z = (-a * PI) / 2;
      } else if (b < 0) {
        s.rotation.z = PI;
      } else {
        s.rotation.z = 0;
      }
      g.add(s);
    }
  }
  if (k == 7) {
    g.add(
      TC(0.025, 0.03, 0.9, 0x8a7a40, 0, y, 0.3, 5, null, ZR),
      TC(0.045, 0.045, 0.08, 0x4a3020, 0, y, 0.75, 5, null, ZR)
    );
  }
  if (k == 8) {
    g.add(
      TC(0.04, 0.045, 0.3, 0x4a3020, 0, y, 0.15, 5, null, ZR),
      B(0.3, 0.06, 0.06, 0x6a6a6a, 0, y, 0.32),
      TC(0.025, 0.065, 0.9, 0x9a948a, 0, y, 0.8, 4, [0.45, 1, 1], ZR)
    );
  }
  // Wind sword: hilt only; the see-through wind blade (userData.wblade) is spun/hidden by windFxTick.
  if (k == 20) {
    g.add(
      TC(0.05, 0.055, 0.34, 0x1e4a44, 0, y, 0.06, 6, null, ZR),
      TC(0.07, 0.07, 0.06, 0xd8ece6, 0, y, -0.13, 6, null, ZR),
      B(0.3, 0.07, 0.08, 0xd8ece6, 0, y, 0.27)
    );
    for (const s of [-1, 1]) {
      g.add(
        CN(0.045, 0.2, 4, 0xd8ece6, s * 0.19, y, 0.34)
          .rotateX(PI / 2)
          .rotateZ(-s * 0.6)
      );
    }
    const blade = new THREE.Group();
    blade.position.set(0, y, 0.3);
    blade.userData.wblade = 1;
    const wm = (c, op) =>
      memo(
        'wblade' + c,
        () => new THREE.MeshBasicMaterial({ color: c, opacity: op, transparent: true, depthWrite: false })
      );
    for (const [r, len, c, op] of [
      [0.14, 1.75, 0xf4fffc, 0.95],
      [0.24, 1.6, 0x58ffd0, 0.6],
      [0.34, 1.3, 0x18c8a0, 0.3],
    ]) {
      const m = mesh(geo('Cone', r, len, 4), 0, 0, 0, len / 2, wm(c, op));
      m.rotation.x = PI / 2;
      m.scale.z = 0.35;
      blade.add(m);
    }
    for (const z of [0.4, 0.8, 1.2]) {
      const m = mesh(geo('Torus', 0.3 - z * 0.1, 0.018, 4, 14, PI * 1.5), 0, 0, 0, z, wm(0xc0fff0, 0.6));
      m.rotation.z = z * 5;
      blade.add(m);
    }
    g.add(blade);
  }
  return g;
}
function shamanGear(o, up, hd) {
  const BN = 0xe8dcc0,
    FUR = 0x7a6248,
    FD = 0x54412e,
    PL = [0xd8402a, 0xe8a030, 0xf0e8d0, 0x2a9ab0];
  hd.add(TC(0.285, 0.295, 0.09, 0x8a2e1e, 0, 0.2, -0.01, 9));
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.34,
      h = 0.62 - Math.abs(i) * 0.05,
      f = new THREE.Group();
    f.position.set(Math.sin(a) * 0.24, 0.22, -0.14);
    f.rotation.set(-0.35, 0, -a);
    f.add(
      SP(0.5, PL[Math.abs(i)], 0, h / 2, 0, [0.17, h, 0.06]),
      SP(0.5, 0x1a1410, 0, h * 0.93, 0, [0.1, h * 0.22, 0.07])
    );
    hd.add(f);
  }
  hd.add(SP(0.13, BN, 0, 0.29, 0.22, [1, 0.8, 0.8]), TC(0.075, 0.045, 0.17, BN, 0, 0.2, 0.3, 6, null, [-0.35, 0, 0]));
  for (const sx of [-1, 1]) {
    hd.add(
      B(0.045, 0.045, 0.03, 0x1a1410, sx * 0.055, 0.3, 0.325),
      CN(0.045, 0.2, 5, 0xc8b890, sx * 0.17, 0.37, 0.2).rotateZ(-sx),
      B(0.12, 0.028, 0.02, 0xf0e8d0, sx * 0.13, -0.03, 0.27),
      B(0.028, 0.1, 0.02, 0xd8402a, sx * 0.2, -0.11, 0.27),
      SP(0.05, 0x2a9ab0, sx * 0.3, -0.13, 0),
      SP(0.5, 0xf0e8d0, sx * 0.31, -0.28, 0, [0.05, 0.24, 0.1])
    );
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * PI * 2) / 14,
      x = Math.sin(a) * 0.55,
      z = Math.cos(a) * 0.36 - 0.04;
    if (z > 0.2 && Math.abs(x) < 0.3) {
      continue;
    }
    up.add(SP(0.19, i % 2 ? FUR : FD, x, z > 0 ? 0.96 : 1.04, z, [1, 0.7, 1]));
  }
  up.add(TC(0.36, 0.5, 0.8, FD, 0, 0.6, -0.4, 7, [1, 1, 0.22], [0.14, 0, 0]));
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.11,
      y = 0.86 + i * i * 0.018,
      z = (o.fem ? 0.4 : 0.46) - Math.abs(i) * 0.012;
    up.add(i % 2 ? SP(0.055, i > 0 ? 0x2a9ab0 : 0xd8402a, x, y, z) : CN(0.04, 0.18, 5, BN, x, y - 0.05, z).rotateZ(PI));
  }
  if (!o.tusk) {
    up.add(
      B(0.36, 0.34, 0.05, o.cloth, 0, -0.4, 0.3),
      B(0.38, 0.07, 0.06, 0xe8a030, 0, -0.5, 0.31),
      B(0.4, 0.46, 0.05, FD, 0, -0.3, -0.31)
    );
  } // orcs already wear their own loincloth
  for (const [x, c] of [
    [-0.38, 0x8a6a3a],
    [0.38, 0x4a3020],
  ]) {
    up.add(SP(0.12, c, x, -0.1, 0.2, [1, 1.15, 0.8]), TC(0.05, 0.07, 0.06, 0xc9a24a, x, 0.03, 0.2, 6));
  }
}
// Alchemist's satchel: a strap across the torso and a bag full of potions on the off-hand hip.
function alchemyBag(up) {
  const LT = 0x8a5a2a,
    DK = 0x4a2e18,
    GD = 0xc9a24a;
  const strap = (pts) => {
    for (let i = 1; i < pts.length; i++) {
      const a = V(...pts[i - 1]),
        d = V(...pts[i]).sub(a),
        l = d.length(),
        m = TC(0.045, 0.045, l + 0.04, DK, a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2, 5);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l));
      up.add(m);
    }
  };
  strap([
    [0.36, 1.12, 0.08],
    [0.16, 0.86, 0.44],
    [-0.18, 0.4, 0.35],
    [-0.46, 0.02, 0.3],
  ]);
  strap([
    [0.36, 1.12, 0.08],
    [0.28, 1.04, -0.37],
    [-0.18, 0.45, -0.35],
    [-0.46, 0.02, 0.08],
  ]);
  up.add(
    B(0.4, 0.36, 0.28, LT, -0.5, -0.17, 0.22),
    SP(0.2, LT, -0.5, -0.34, 0.22, [1, 0.55, 0.72]),
    B(0.43, 0.14, 0.31, DK, -0.5, -0.04, 0.23),
    B(0.2, 0.09, 0.04, DK, -0.5, -0.14, 0.38),
    B(0.07, 0.09, 0.03, GD, -0.5, -0.16, 0.405)
  );
  for (const [x, h, c] of [
    [-0.62, 0.13, 0x50ff80],
    [-0.5, 0.18, 0xffe040],
    [-0.38, 0.12, 0xff5040],
  ]) {
    up.add(
      SP(0.068, c, x, h - 0.06, 0.19),
      TC(0.028, 0.032, 0.08, c, x, h + 0.02, 0.19, 6),
      TC(0.036, 0.036, 0.045, DK, x, h + 0.075, 0.19, 6)
    );
  }
}
// Leg thickness scale: skeletons are thinnest, then female figures (slimmer for orcs), then the default.
function figureLegScale(o, isOrc) {
  if (o.skel) {
    return 0.62;
  }
  if (o.fem) {
    return isOrc ? 0.8 : 0.88;
  }
  return 1;
}
// Arm x offset: female figures have narrower shoulders (narrowest for orcs).
function figureArmX(o, isOrc) {
  if (o.fem) {
    return isOrc ? 0.5 : 0.56;
  }
  return 0.62;
}
// Forward hunch of the torso: only orcs hunch, females less.
function figureHunch(o, isOrc) {
  if (!isOrc) {
    return 0;
  }
  return o.fem ? 0.06 : 0.14;
}
function fig(o) {
  const g = new THREE.Group(),
    up = new THREE.Group(),
    hd = new THREE.Group();
  up.userData.bone = hd.userData.bone = 1;
  up.position.y = 0.75;
  hd.position.y = 1.3;
  const dk = (c) => new THREE.Color(c).multiplyScalar(0.68).getHex(),
    SK = o.skin,
    DS = dk(o.skin),
    PK = o.punk,
    LE = PK ? 0x1c1c20 : 0x4a3020,
    BT = PK ? 0x121214 : 0x2e2218,
    MT = 0x8c8f96,
    PD = PK ? 0xb81e24 : MT,
    CL = PK ? 0x18181b : o.cloth,
    BR = o.cls != null && CLASS_BARE[CLASS_IDS[o.cls]],
    ORC = o.tusk && !o.skel,
    th = figureLegScale(o, ORC);
  g.add(blob(0.7));
  const leg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.72, 0);
    p.userData.bone = 1;
    if (ORC) {
      orcLeg(p, SK, th, LE, BT, o.cls);
    } else {
      p.add(
        TC(0.17 * th, 0.135 * th, 0.38, SK, 0, -0.19, 0),
        SP(0.135 * th, SK, 0, -0.36, 0.01),
        TC(0.14 * th, 0.155 * th, 0.17, o.skel ? SK : LE, 0, -0.44, 0),
        SP(0.17, o.skel ? SK : BT, 0, -0.6, 0.06, [1, 0.72, 1.35]),
        SP(0.1, o.skel ? SK : BT, 0, -0.64, 0.24, [1.1, 0.6, 1])
      );
    }
    return p;
  };
  const arm = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.87, 0);
    p.userData.bone = 1;
    if (ORC) {
      orcArm(p, Math.sign(x), SK, th, LE, ORC_SLEEVED[CLASS_IDS[o.cls]], ORC_NAKED[CLASS_IDS[o.cls]]);
    } else {
      p.add(
        SP(0.16 * th, SK, 0, -0.04, 0),
        TC(0.15 * th, 0.12 * th, 0.36, SK, 0, -0.2, 0),
        SP(0.12 * th, SK, 0, -0.36, 0),
        TC(0.13 * th, 0.175 * th, 0.25, o.skel ? SK : LE, 0, -0.47, 0),
        SP(0.17, SK, 0, -0.69, 0.01, [1, 1.05, 1.05])
      );
    }
    return p;
  };
  const ax = figureArmX(o, ORC),
    lx = o.fem && ORC ? 0.25 : 0.22,
    lL = leg(-lx),
    lR = leg(lx),
    aL = arm(-ax),
    wp = arm(ax);
  // Each class sets how its weapon is held: in hand, on a mount group (spear, guitar) and/or in the off hand.
  const figureClass = classApi(o.cls);
  const weaponMesh = weapon(o.w);
  const mount = figureClass.mount ? figureClass.mount(weaponMesh) : null;
  weaponMesh.userData.hand = 1;
  if (mount) {
    up.add(mount);
  } else {
    wp.add(weaponMesh);
  }
  if (figureClass.offhand) {
    const offhandMesh = weapon(o.w);
    offhandMesh.userData.hand = 1;
    aL.add(offhandMesh);
  }
  const mountedParts = mount ? { [figureClass.mountKey]: mount } : {};
  if (o.bowS) {
    weaponMesh.children[0].scale.setScalar(o.bowS);
  }
  if (ORC) {
    orcTorso(o, up, SK, CL, LE, BR);
  } else {
    up.add(
      TC(0.47, 0.45, 0.15, LE, 0, 0.05, 0, 8, [1, 1, 0.62]),
      B(0.42, 0.42, 0.06, CL, 0, -0.18, 0.28),
      B(0.42, 0.36, 0.06, CL, 0, -0.16, -0.28)
    );
    if (o.skel) {
      up.add(TC(0.09, 0.11, 0.6, SK, 0, 0.45, 0, 5), SP(0.3, SK, 0, 0.8, 0, [1.05, 0.75, 0.65]));
      for (let r = 0; r < 3; r++) {
        up.add(TC(0.36 - r * 0.03, 0.36 - r * 0.03, 0.05, DS, 0, 0.6 + r * 0.13, 0, 8, [1, 1, 0.6]));
      }
    } else if (o.fem) {
      up.add(
        TC(0.29, 0.34, 0.5, BR ? SK : CL, 0, 0.32, 0, 7, [1, 1, 0.72]),
        SP(0.43, SK, 0, 0.78, 0.04, [1, 0.6, 0.66], [0.12, 0, 0]),
        TC(0.45, 0.41, 0.25, o.shaman ? 0x7a5a3a : BR ? LE : MT, 0, 0.84, 0.06, 8, [1, 1, 0.68]),
        TC(0.06, 0.06, 0.72, LE, 0, 0.62, 0.02, 5, [1, 1, 5])
      );
    } else {
      up.add(
        TC(0.37, 0.42, 0.5, BR ? SK : CL, 0, 0.32, 0, 7, [1, 1, 0.68]),
        SP(0.52, SK, 0, 0.8, 0.07, [1.05, 0.6, 0.66], [0.22, 0, 0]),
        SP(0.3, SK, 0, 1.06, -0.08, [1.35, 0.55, 1]),
        TC(0.075, 0.075, 1, LE, 0, 0.62, 0.02, 5, [1, 1, 4.6], [0, 0, 0.6])
      );
    }
  }
  up.add(hd, aL, wp);
  g.add(lL, lR, up);
  // Orcs: broad shoulders, long heavy arms, thick legs and a forward hunch (head sits low and forward).
  if (ORC) {
    const m = !o.fem;
    up.scale.set(m ? 1.04 : 0.98, 1, m ? 1.06 : 1.02);
    hd.scale.set(0.92 / up.scale.x, 0.92, 0.92 / up.scale.z);
    hd.position.set(0, m ? 1.22 : 1.24, m ? 0.1 : 0.08);
    aL.scale.y = wp.scale.y = m ? 1.28 : 1.14;
    lL.scale.x = lR.scale.x = m ? 1.12 : 1.08;
  }
  if (ORC) {
    orcHead(o, hd);
  } else {
    hd.add(
      SP(0.27, SK, 0, 0.05, -0.02, [1, 0.9, 1]),
      o.fem
        ? TC(0.19, 0.16, 0.15, SK, 0, -0.17, 0.07, 6, [1, 1, 0.85])
        : TC(0.25, 0.21, 0.22, SK, 0, -0.19, 0.09, 6, [1.05, 1, 0.85]),
      TC(0.09, 0.09, 0.56, DS, 0, 0.12, 0.2, 3, [0.7, 1, 1], [0, 0, PI / 2])
    );
  }
  for (const sx of [-1, 1]) {
    if (!ORC) {
      const e = new THREE.Mesh(geo('Box', 0.1, 0.06, 0.05), MB(o.eye));
      e.position.set(sx * 0.11, 0.05, 0.25);
      hd.add(e);
      if (o.tusk) {
        const t = mesh(
          geo('Cone', o.fem ? 0.04 : 0.06, o.fem ? 0.16 : 0.26, 5),
          0xf0e8d0,
          sx * 0.15,
          -0.1,
          o.fem ? 0.24 : 0.3
        );
        t.rotation.z = sx * 0.25;
        hd.add(t);
      }
      if (o.ear || o.tusk) {
        const ea = mesh(geo('Cone', 0.08, o.ear ? 0.55 : 0.3, 5), SK, sx * (o.ear ? 0.4 : 0.3), 0.08, 0);
        ea.rotation.z = -sx * (o.ear ? 1.3 : 1.1);
        hd.add(ea);
      }
      if (o.horn) {
        const h = mesh(geo('Cone', 0.1, 0.55, 5), 0xe8e0c8, sx * 0.28, 0.38, 0);
        h.rotation.z = -sx * 0.5;
        hd.add(h);
      }
    }
    if (o.pad) {
      if (ORC) {
        orcPad(o, up, sx, PD);
      } else {
        up.add(
          HS(0.3, PD, sx * 0.64, 0.96, 0, [1.15, 1, 1.1], [0, 0, -sx * 0.35]),
          SP(0.08, 0xc9a24a, sx * 0.64, 1.02, 0.27),
          TC(0.32, 0.34, 0.07, 0x5a3a20, sx * 0.62, 0.94, 0, 8, [1.1, 1, 1.05], [0, 0, -sx * 0.35])
        );
        const sp = mesh(geo('Cone', 0.08, 0.42, 5), 0xe0e0e0, sx * 0.74, 1.3, 0);
        sp.rotation.z = -sx * 0.4;
        up.add(sp);
      }
    }
  }
  if (PK && !o.fem) {
    for (const [z, h] of [
      [0.2, 0.26],
      [0.11, 0.36],
      [0.02, 0.42],
      [-0.07, 0.4],
      [-0.16, 0.34],
      [-0.24, 0.24],
    ]) {
      const t = 0.05 + 0.9 * Math.sqrt(Math.max(0, 0.0729 - z * z));
      {
        const m = CN(0.065, h, 4, 0xd8202a, 0, t + h * 0.4, z);
        m.scale.set(0.55, 1, 1.3);
        m.rotation.x = z * 2.4;
        hd.add(m);
      }
    }
    for (let i = -2; i <= 2; i++) {
      up.add(SP(0.03, 0xd8dce4, i * 0.09, 0.62 + i * 0.05, 0.47));
    }
  } else if (o.hair && !o.fem) {
    hd.add(
      TC(0.06, 0.08, 0.26, 0x1a1410, 0, 0.36, -0.08, 5),
      mesh(geo('Cone', 0.09, 0.42, 5), 0x1a1410, 0, 0.62, -0.14)
    );
  }
  if (o.fem) {
    const hc = 0x1a1410;
    hd.add(
      HS(0.29, hc, 0, 0.12, -0.03, [1, 0.9, 1.05]),
      SP(0.1, hc, 0, 0.12, -0.3),
      TC(0.06, 0.05, 0.45, hc, 0, -0.15, -0.34, 5),
      TC(0.05, 0.04, 0.35, hc, 0, -0.5, -0.36, 5),
      I(0.06, 0xc9a24a, 0, -0.72, -0.36)
    );
    for (const sx of [-1, 1]) {
      hd.add(I(0.045, 0xc9a24a, sx * 0.29, -0.05, 0));
    }
  }
  if (o.shaman) {
    shamanGear(o, up, hd);
  }
  if (figureClass.dress) {
    figureClass.dress(o, up);
  }
  if (o.cls != null && CLASS_GEAR[CLASS_IDS[o.cls]]) {
    CLASS_GEAR[CLASS_IDS[o.cls]](gearKit(o, up, hd, aL, wp, lL, lR), o, up, hd, aL);
  }
  if (o.quiver) {
    boneQuiver(up);
  }
  if (ORC && figureClass.figureDone) {
    figureClass.figureDone(g, o, LE);
  }
  const fL = joint(aL, ELBOW),
    fR = joint(wp, ELBOW),
    sL = joint(lL, KNEE),
    sR = joint(lR, KNEE);
  if (figureClass.forearmGear) {
    for (const gear of figureClass.forearmGear(o)) {
      if (gear.hand) {
        strapForearmGear(fR, gear, wp.scale.y);
      } else {
        strapForearmGear(fL, gear, aL.scale.y);
      }
    }
  }
  if (figureClass.coat) {
    figureClass.coat(g, o, { up, hd, legs: [lL, lR], arms: [aL, wp] });
  }
  g.scale.setScalar(o.s);
  monBake(g, 'fig' + JSON.stringify({ ...o, s: 0 }), ORC ? 'o' : 0, figureClass.bakeTint || null);
  const skin = [];
  if (figureClass.bakeTint) {
    g.traverse((m) => {
      if (m.userData.baked) {
        skin.push(m);
      }
    });
  }
  g.userData = {
    opts: o,
    skin,
    lL,
    lR,
    wp,
    aL,
    up,
    hd,
    ...mountedParts,
    armS: wp.scale.y,
    ax,
    fL,
    fR,
    sL,
    sR,
    hunch: figureHunch(o, ORC),
  };
  return g;
}
// Marks a mesh as dynamic (not baked), so per-frame effects can move it. Returns the mesh.
function dynamicMesh(part) {
  part.userData.dyn = 1;
  return part;
}

// Illusion orb, centred on its origin; held over the palm by the 'illusion_orb' gear mount (illuFxTick bobs and spins it).
function illusionOrbModel() {
  const orb = new THREE.Group();
  orb.userData.orb = 1;
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xff9ad8, opacity: 0.35, transparent: true, depthWrite: false });
  const halo = dynamicMesh(mesh(geo('Icosahedron', 0.27, 1), 0, 0, 0, 0, own(haloMaterial)));
  const innerRing = dynamicMesh(mesh(geo('Torus', 0.31, 0.018, 5, 22), 0, 0, 0, 0, MB(0xe8c070)));
  innerRing.rotation.x = PI / 2.4;
  const outerRing = dynamicMesh(mesh(geo('Torus', 0.36, 0.012, 5, 22), 0, 0, 0, 0, MB(0xffd0ec)));
  outerRing.rotation.set(-PI / 3, 0.6, 0);
  const core = dynamicMesh(mesh(geo('Icosahedron', 0.17, 1), 0, 0, 0, 0, MB(0xff6ab8)));
  const spark = dynamicMesh(mesh(geo('Octahedron', 0.09, 0), 0, 0.05, 0.06, 0.1, MB(0xfff2fa)));
  orb.add(core, spark, halo, innerRing, outerRing);
  return orb;
}

// Warlock grimoire: an open book, pages up (+y) and spine along z, resting on the palm by the 'warlock_book' gear
// mount (warlockPlayerFx sways it and flips the pages).
function warlockGrimoireModel() {
  const book = new THREE.Group();
  book.userData.book = 1;
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    half.rotation.z = side * 0.32;
    half.add(
      dynamicMesh(B(0.34, 0.05, 0.48, 0x2a0c40, side * 0.17, 0, 0)), // cover
      dynamicMesh(B(0.3, 0.04, 0.43, 0xe8d8c0, side * 0.165, 0.04, 0)), // paper
      dynamicMesh(B(0.05, 0.06, 0.05, 0xc9a24a, side * 0.32, 0.01, 0.22)), // corner clasp
      dynamicMesh(B(0.05, 0.06, 0.05, 0xc9a24a, side * 0.32, 0.01, -0.22)) // corner clasp
    );
    for (let line = 0; line < 3; line++) {
      const ink = mesh(geo('Box', 0.2, 0.006, 0.025), 0, side * 0.16, 0.064, -0.12 + line * 0.11, MB(0xc01028));
      half.add(dynamicMesh(ink));
    }
    book.add(half);
  }
  book.add(dynamicMesh(B(0.07, 0.08, 0.5, 0x14061e, 0, 0, 0))); // spine
  for (let pageIndex = 0; pageIndex < 3; pageIndex++) {
    const page = new THREE.Group();
    page.userData.page = 1;
    page.position.y = 0.05;
    page.add(dynamicMesh(B(0.012, 0.24, 0.38, 0xf2e6d0, 0, 0.12, 0)));
    book.add(page);
  }
  book.add(dynamicMesh(mesh(geo('Octahedron', 0.09, 0), 0, 0, 0.38, 0, MB(0xff2840)))); // gem
  return book;
}

// Elbows and knees: once gear is on, each limb bone is split at its joint; pieces below the cut (and the held
// weapon) move to a child bone (forearm / shin) so limbs can bend.
const ELBOW = { y: -0.36, cut: -0.33 },
  KNEE = { y: -0.36, cut: -0.28 };
function joint(limb, J, into) {
  const j = into || new THREE.Group();
  j.position.y = J.y;
  j.userData.bone = 1;
  for (const c of [...limb.children]) {
    if (c.userData.bone) {
      continue;
    }
    if (c.userData.hand || c.position.y < J.cut) {
      limb.remove(c);
      c.position.y -= J.y;
      j.add(c);
    }
  }
  if (!into) {
    limb.add(j);
  }
  return j;
}
// Straps gear ({mount, model, scale}) to a forearm at GEAR_MOUNTS[mount]. A wrapper undoes the arm's length
// scale so the model keeps its shape; the holder is its own bone (baked apart) so the anim lab can move it.
function strapForearmGear(forearm, gear, armScaleY) {
  const mount = GEAR_MOUNTS[gear.mount];
  const unscaled = new THREE.Group();
  unscaled.userData.bone = 1;
  unscaled.scale.y = 1 / armScaleY;
  const holder = new THREE.Group();
  holder.userData.bone = 1;
  holder.userData.gearMount = gear.mount;
  holder.position.fromArray(mount.position);
  holder.rotation.set(
    (mount.rotation[0] * PI) / 180,
    (mount.rotation[1] * PI) / 180,
    (mount.rotation[2] * PI) / 180
  );
  holder.scale.setScalar(gear.scale);
  holder.add(gear.model);
  unscaled.add(holder);
  forearm.add(unscaled);
}
// Skeleton archer's quiver: rotten leather tube of arrows slung across the back.
function boneQuiver(up) {
  const LT = 0x5a3a22,
    LD = 0x3a2414,
    BN = 0xcfc2a2,
    FE = [0xd8402a, 0xe8e0c8, 0x2a2a2e];
  const q = new THREE.Group();
  q.position.set(0.16, 0.72, -0.3);
  q.rotation.set(-0.2, 0, -0.42);
  q.add(
    TC(0.13, 0.11, 0.8, LT, 0, 0, 0, 8),
    TC(0.14, 0.14, 0.06, LD, 0, 0.38, 0, 8),
    TC(0.125, 0.125, 0.06, LD, 0, -0.38, 0, 8),
    TC(0.135, 0.135, 0.04, BN, 0, 0.1, 0, 8),
    B(0.035, 0.66, 0.02, LD, 0, 0, 0.13),
    SP(0.05, BN, 0, -0.44, 0)
  );
  for (let i = 0; i < 6; i++) {
    const dx = ((i % 3) - 1) * 0.05,
      dz = i < 3 ? 0.035 : -0.04;
    q.add(
      TC(0.012, 0.012, 0.34, 0xb8a070, dx, 0.52, dz, 4),
      B(0.012, 0.12, 0.075, FE[i % 3], dx, 0.64, dz),
      CN(0.02, 0.05, 4, 0x8c8f96, dx, 0.7, dz)
    );
  }
  up.add(q);
  bend(
    up,
    [
      [-0.3, 1.02, 0.12],
      [-0.12, 0.86, 0.24],
      [0.12, 0.6, 0.22],
      [0.32, 0.36, 0.08],
    ],
    0.03,
    0.03,
    LD,
    5
  );
  bend(
    up,
    [
      [-0.3, 1.02, 0.12],
      [-0.24, 0.98, -0.2],
      [0.05, 0.95, -0.3],
    ],
    0.03,
    0.03,
    LD,
    5
  );
}
