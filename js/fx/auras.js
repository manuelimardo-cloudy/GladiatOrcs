// Buff auras over characters.
// Stone claw totem shield: swamp green/grey bubble on whoever holds that shield pool (FXB.sh, host and guests).
// Intensity grows STONE_BOOST.gain per STONE_BOOST.step shield points (x2 at 275).
const STB = new Map(),
  STONE_R = 1.3, // bubble radius
  STONE_BOOST = { step: 55, gain: 0.2, halo: 0.45 }; // shield points per step; intensity gain per step; halo opacity
const stoneIntensity = (sh) => 1 + STONE_BOOST.gain * Math.floor(Math.max(0, sh || 0) / STONE_BOOST.step);
// Sets each material to its base opacity times k; near-opaque rings get the extra intensity as additive halos.
function stoneBubbleBoost(b, k) {
  if (b.userData.k === k) {
    return;
  }
  b.userData.k = k;
  b.traverse((m) => {
    const mt = m.material;
    if (!mt) {
      return;
    }
    const u = m.userData;
    if (u.halo) {
      mt.opacity = Math.min(1, STONE_BOOST.halo * (k - 1));
      m.visible = k > 1;
    } else {
      if (u.base == null) {
        u.base = mt.opacity;
      }
      mt.opacity = Math.min(1, u.base * k);
    }
  });
}
function stoneHalo(g, c) {
  const m = mesh(g, 0, 0, 0, 0, fx(c, 0, { depthWrite: false, blending: THREE.AdditiveBlending }));
  m.userData.halo = 1;
  return m;
}
function stoneBubbleMesh() {
  const g = new THREE.Group(),
    shell = (r, c, o, extra) =>
      mesh(geo('Sphere', r, 24, 16), 0, 0, 0, 0, fx(c, o, { depthWrite: false, side: 0, ...extra }));
  g.add(
    shell(1, 0x56682e, 0.22),
    shell(1.06, 0x9aa0a8, 0.12),
    shell(0.96, 0xcfe8ff, 0.07, { blending: THREE.AdditiveBlending })
  );
  // Three bands (earth, bone, totem crystal) turning around the bubble.
  const bands = new THREE.Group();
  [
    [0x8a7a68, PI / 2, 0, 0.035],
    [0xcfc5a8, 0.5, 0.6, 0.028],
    [0xcfe8ff, -0.7, -0.4, 0.022],
  ].forEach(([c, rx, rz, w]) => {
    const m = mesh(geo('Torus', 1.05, w, 5, 40), 0, 0, 0, 0, fx(c, 0.7, { depthWrite: false }));
    m.rotation.set(rx, 0, rz);
    const halo = stoneHalo(geo('Torus', 1.05, w * 2.4, 5, 40), c);
    halo.rotation.copy(m.rotation);
    bands.add(m, halo);
  });
  // Stone plates riding on the surface.
  for (let i = 0; i < 10; i++) {
    const y = 1 - (2 * (i + 0.5)) / 10,
      r = Math.sqrt(1 - y * y),
      a = i * 2.4;
    bands.add(
      mesh(
        geo('Icosahedron', 0.11, 0),
        Math.cos(a) * r * 1.05,
        y * 1.05 * 0.8,
        Math.sin(a) * r * 1.05,
        0,
        fx(i % 2 ? 0x6a6e76 : 0x8a7a68, 0.85, { depthWrite: false })
      )
    );
  }
  const base = flat(geo('Ring', 0.95, 1.15, 36), fx(0x9c9082, 0.7, { depthWrite: false }), 0, -0.85, 0),
    baseHalo = stoneHalo(geo('Ring', 0.88, 1.24, 36), 0xd8dce4);
  baseHalo.rotation.x = -PI / 2;
  baseHalo.position.y = -0.84;
  g.add(bands, base, baseHalo);
  g.userData.bands = bands;
  S.add(g);
  return g;
}
function stoneBubbleReset() {
  for (const b of STB.values()) {
    kill(b);
  }
  STB.clear();
}
function stoneBubbleBreak(p) {
  chunks(p.x, 1.2, p.z, SHD_DUST, 18, 6, 0.13);
  decal('wave', p.x, p.z, 2, 0x9c9082, { from: 0.5, life: 0.35, alpha: 0.8 });
}
function stoneBubbleTick(dtGame) {
  const dt = dtGame / TS,
    t = T / TS;
  for (const pl of PL) {
    let b = STB.get(pl);
    const away = pl.down || pl.gone || state == 'menu',
      on = !!(pl.fxb & FXB.sh) && !away;
    if (!on) {
      if (b) {
        if (!away && !stlHidden(pl)) {
          stoneBubbleBreak(pl.p);
        }
        kill(b);
        STB.delete(pl);
      }
      continue;
    }
    if (!b) {
      STB.set(pl, (b = stoneBubbleMesh()));
    }
    const p = pl.p;
    b.visible = pl.g.visible && !stlHidden(pl);
    if (!b.visible) {
      continue;
    }
    stoneBubbleBoost(b, stoneIntensity(pl.sh));
    const k = STONE_R * (1 + Math.sin(t * 5) * 0.03);
    b.position.set(p.x, 1.2, p.z);
    b.scale.setScalar(k);
    b.userData.bands.rotation.y = t * 1.4;
    // Earth chips crumbling off the surface, plus soft motes.
    if (often(12, dt)) {
      const a = rnd(0, PI * 2),
        y = rnd(-0.5, 0.9),
        r = k * Math.sqrt(1 - y * y);
      chunks(p.x + Math.cos(a) * r, 1.2 + y * k, p.z + Math.sin(a) * r, SHD_DUST, 1, 1.6, 0.09);
    }
    if (often(9, dt)) {
      const a = rnd(0, PI * 2);
      glow(
        p.x + Math.cos(a) * k,
        rnd(0.4, 1.9),
        p.z + Math.sin(a) * k,
        SHD_GLOW[(Math.random() * SHD_GLOW.length) | 0],
        { size: rnd(0.24, 0.38), life: 0.45, vy: rnd(0.2, 0.8) }
      );
    }
  }
  for (const [pl, b] of STB) {
    if (!PL.includes(pl)) {
      kill(b);
      STB.delete(pl);
    }
  }
}
// Shield particle colors: brown earth mixed with the totem's stone grey and crystal blue.
const SHD_DUST = [0x8a7a68, 0x6e6254, 0x9c9082, 0x9aa0a8],
  SHD_GLOW = [0xb0a090, 0x9a8874, 0xcfe8ff];
function aura(c) {
  const a = rnd(0, PI * 2),
    r = rnd(0.3, 0.8);
  spark(P.p.x + Math.cos(a) * r, rnd(0.1, 1.2), P.p.z + Math.sin(a) * r, c, rnd(0.8, 1.6), 1);
}
function auraTick(dt) {
  const rs = dt / TS,
    em = (c, n) => {
      if (!(P.stl > 0) && Math.random() < rs * n) {
        aura(c);
      }
    };
  if (P.rjs && P.rjs.length) {
    const q = rjStacks(P);
    em(0x9cff7a, 30 * q);
    em(0xe0ff90, 14 * q);
    em(RJV, 8 * q);
  }

  if (P.pois > 0) {
    em(0x6fe04a, 10);
    em(0xa040c0, 6);
  }
  if (P.inHeal) {
    em(0x4cd964, 14);
    em(0xffffff, 4);
  }
  if (P.warT > 0) {
    em(0xff5040, 8);
    em(0xd8dce4, 4);
  }
  if (P.dstT > 0) {
    em(0x6ab0ff, 6);
    em(0xffd860, 4);
  }
  if (P.tempDmgT > 0) {
    em(0xff8a50, 10);
    em(0xffd070, 4);
  }
  if (P.berserk > 0) {
    em(0xff5a4a, 12);
    em(0xffa040, 6);
  }
  if (P.trT > 0) {
    em(0xff5030, 12);
    em(0xffb040, 6);
  }
  if (P.ls > 0) {
    em(0xff2020, 12);
    em(0x800000, 6);
  }
  if (chargePose(P)) {
    em(CHARGE[P.chg.kind].color, 6 + 24 * chargeK(P));
  }
}
// Entangling roots drawn around enemies caught by the druid's root skill.
const ROOTS = [],
  ROOT = new THREE.Group();
{
  const up = V(0, 1, 0),
    limb = (a, b, r0, r1, c) => {
      const d = b.clone().sub(a),
        m = mesh(geo('Cylinder', r1, r0, d.length(), 5), c);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(up, d.normalize());
      ROOT.add(m);
    };
  const ring0 = flat(geo('Torus', 1, 0.09, 4, 18), M(0x5a3a1a), 0, 0.08, 0);
  ring0.rotation.x = PI / 2;
  ROOT.add(ring0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2,
      at = (da, r, y) => V(Math.cos(a + da) * r, y, Math.sin(a + da) * r),
      p = [at(0, 1.15, 0), at(0.5, 0.75, 0.4), at(1.35, 0.6, 0.75), at(2.3, 0.52, 1.1 + (i % 2) * 0.35)],
      c = i % 2 ? 0x6b4423 : 0x4f6a24;
    for (let k = 0; k < 3; k++) {
      limb(p[k], p[k + 1], 0.14 - k * 0.04, 0.1 - k * 0.04, c);
    }
    ROOT.add(mesh(geo('Icosahedron', 0.13, 0), 0x6fd040, p[2].x, p[2].y + 0.08, p[2].z, M(0x6fd040, 0x205010)));
  }
  bake(ROOT, 'roots');
}
// Necromancer root: a prison of bone — a ring of leaning ribs/bars closing over the target, studded with
// skulls.
const BONECAGE = new THREE.Group();
{
  const up = V(0, 1, 0),
    BN = 0xe8dcc0,
    BD = 0xcfc2a2,
    DK = 0x100810,
    limb = (a, b, r0, r1, c) => {
      const d = b.clone().sub(a),
        m = mesh(geo('Cylinder', r1, r0, d.length(), 5), c);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(up, d.normalize());
      BONECAGE.add(m);
    },
    skull = (x, y, z, ry, s) => {
      const g = new THREE.Group();
      g.add(
        mesh(geo('Sphere', 0.17, 7, 5), BN, 0, 0, 0, undefined),
        mesh(geo('Box', 0.17, 0.08, 0.13), BD, 0, -0.14, 0.04)
      );
      for (const sx of [-1, 1]) {
        g.add(mesh(geo('Sphere', 0.05, 5, 4), DK, sx * 0.065, 0.01, 0.135));
        g.add(mesh(geo('Sphere', 0.024, 5, 4), 0, sx * 0.065, 0.01, 0.165, MB(0x60ff90)));
      }
      g.add(mesh(geo('Cone', 0.028, 0.06, 3), DK, 0, -0.06, 0.16));
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(s);
      BONECAGE.add(g);
    };
  const N = 10,
    H = 1.9;
  const r0 = flat(geo('Torus', 1, 0.1, 5, 20), M(BD), 0, 0.1, 0);
  r0.rotation.x = PI / 2;
  BONECAGE.add(r0);
  const r1 = flat(geo('Torus', 0.62, 0.07, 5, 16), M(BN), 0, H, 0);
  r1.rotation.x = PI / 2;
  BONECAGE.add(r1);
  const rm = flat(geo('Torus', 0.9, 0.05, 4, 18), M(BD), 0, 0.95, 0);
  rm.rotation.x = PI / 2;
  BONECAGE.add(rm);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2,
      c = Math.cos(a),
      s = Math.sin(a),
      at = (r, y) => V(c * r, y, s * r),
      mid = at(0.93, 0.95),
      c0 = i % 2 ? BN : BD;
    limb(at(1, 0), mid, 0.1, 0.08, c0);
    limb(mid, at(0.62, H), 0.08, 0.05, c0);
    BONECAGE.add(mesh(geo('Sphere', 0.1, 5, 4), BD, c * 1, 0.06, s * 1)); // knuckle at the base of each bar
    skull(c * 1.04, 0.34, s * 1.04, Math.atan2(c, s), 0.9 + (i % 3) * 0.12); // skull on the ground ring, facing out
    if (i % 2 === 0) {
      skull(c * 0.66, H + 0.08, s * 0.66, Math.atan2(c, s), 0.8);
    }
  } // skulls crowning the top ring
  for (let i = 0; i < N / 2; i++) {
    const a = ((i + 0.5) / (N / 2)) * PI * 2;
    skull(Math.cos(a) * 0.9, 1.12, Math.sin(a) * 0.9, Math.atan2(Math.cos(a), Math.sin(a)), 0.7);
  } // mid-height skulls between bars
  bake(BONECAGE, 'bonecage');
}
function rootEnemy(e, t, kind) {
  if (!e || targetGone(e) || e.t.crate) {
    return;
  }
  let r = ROOTS.find((o) => o.e === e || (e.free && o.e.g === e.g));
  if (!r) {
    r = { e, g: (kind === 'bone' ? BONECAGE : ROOT).clone(), t: 0, age: 0, kind };
    S.add(r.g);
    ROOTS.push(r);
  }
  r.t = Math.max(r.t, t);
  rootPose(r);
  if (kind === 'bone' && Number.isInteger(e.id) && e.id !== 0) {
    emit('roots', [[e.id], t, 1]);
  }
} // host -> guests: bone cage over monster (id>0), rival player (-1-slot) or skeleton (-1000-nid)
// Guest: resolves a host-sent id into something rootEnemy can follow ({free}: not in E, ends when its mesh
// goes).
function rootTarget(id) {
  if (id > 0) {
    return GM.get(id);
  }
  if (id <= -1000) {
    const o = GSK.get(-1000 - id);
    return o && { g: o.g, cr: 0.5, t: { s: 1 }, dead: 0, free: 1, id };
  }
  if (id <= -100) {
    return null;
  }
  const pl = PL.find((q) => q.slot === -1 - id);
  return pl && pl.g && { g: pl.g, cr: PCR, t: { s: 1 }, dead: 0, free: 1, pl, id };
}
// Grows in over .15 s and sinks back during the last .2 s.
function rootPose(r) {
  const e = r.e,
    p = e.g.position,
    w = e.cr + 0.2,
    k = Math.max(0.05, Math.min(1, r.age / 0.15, r.t / 0.2));
  r.g.position.set(p.x, 0, p.z);
  r.g.scale.set(w, k * Math.max(0.6, e.t.s), w);
}
// True if a target is out of play, for visuals. An arena proxy's "dead" is also true for the acting team: use
// "gone".
const targetGone = (e) => (e.pvp ? e.gone : e.dead);
function rootTick(dt) {
  for (let i = ROOTS.length - 1; i >= 0; i--) {
    const r = ROOTS[i];
    r.t -= dt;
    r.age += dt;
    if (r.t <= 0 || targetGone(r.e) || (r.e.free ? !r.e.g.parent || (r.e.pl && r.e.pl.down) : !E.includes(r.e))) {
      S.remove(r.g);
      ROOTS.splice(i, 1);
    } else {
      rootPose(r);
    }
  }
}
// Dizzy stars on stunned enemies (axe, guardian, potion...): 5 big stars over the head plus a pulsing ground
// ring.
const DZN = 5, // number of dizzy stars
  DZS = [],
  DZST = new THREE.Group();
for (let i = 0; i < DZN; i++) {
  const m = mesh(geo('Octahedron', 0.2, 0), 0, 0, 0, 0, M(0xffe040, 0xffa000));
  m.scale.set(1, 1, 0.45);
  DZST.add(m);
}
const DZRG = mesh(
  geo('Ring', 0.9, 1.1, 32),
  0,
  0,
  0,
  0,
  new THREE.MeshBasicMaterial({
    color: 0xffe040,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
);
DZRG.rotation.x = -PI / 2;
const dzOn = (e) => e.stun > 0 || e.dz > 0;
function dzTick(dt) {
  for (const e of E) {
    if (dzOn(e) && !targetGone(e) && !e.t.crate && !DZS.some((o) => o.e === e)) {
      const g = DZST.clone(),
        rg = DZRG.clone();
      rg.material = DZRG.material.clone();
      S.add(g);
      S.add(rg);
      DZS.push({ e, g, rg, age: 0 });
    }
  }
  for (let i = DZS.length - 1; i >= 0; i--) {
    const o = DZS[i],
      e = o.e;
    if (targetGone(e) || !dzOn(e) || !E.includes(e)) {
      S.remove(o.g);
      S.remove(o.rg);
      DZS.splice(i, 1);
      continue;
    }
    o.age += dt;
    const p = e.g.position,
      s = Math.max(0.7, e.t.s),
      a = T * 6 + (e.ph || 0),
      k = Math.min(1, o.age / 0.15);
    o.g.position.set(p.x, (p.y || 0) + 2.1 * e.t.s + 0.15, p.z);
    o.g.scale.setScalar(s * k);
    o.g.children.forEach((m, j) => {
      const q = a + (j * PI * 2) / DZN;
      m.position.set(Math.cos(q) * 0.6, Math.sin(q * 2) * 0.08, Math.sin(q) * 0.6);
      m.rotation.y = -q;
      m.rotation.z += dt * 8;
    });
    const w = (e.cr || 0.6) + 0.4 + Math.sin(T * 8) * 0.1;
    o.rg.position.set(p.x, 0.07, p.z);
    o.rg.scale.set(w, w, 1);
    o.rg.material.opacity = 0.45 + Math.sin(T * 8) * 0.2;
  }
}
classHooks({ reset: stoneBubbleReset });
