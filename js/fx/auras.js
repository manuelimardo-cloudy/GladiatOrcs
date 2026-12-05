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

  if (P.inHeal) {
    em(0x4cd964, 14);
    em(0xffffff, 4);
  }
  if (P.warT > 0) {
    em(0xff5040, 8);
    em(0xd8dce4, 4);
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
const ROOTS = [];
const ROOT = new THREE.Group(); // cage that closes over a caught enemy
const ROOT_SPIKE = new THREE.Group(); // thorny root that erupts from the ground when the cast ends
const ROOT_BARK = 0x5a3a1a;
const ROOT_BARK_LIGHT = 0x80562c;
const ROOT_VINE = 0x4f6a24;
const ROOT_THORN = 0xe6d6a0;
const ROOT_LEAF = 0x6fd040;
const ROOT_UP = V(0, 1, 0);
// Adds to group a tapered branch from point `from` to point `to`.
function rootLimb(group, from, to, baseRadius, tipRadius, color) {
  const span = to.clone().sub(from);
  const limb = mesh(geo('Cylinder', tipRadius, baseRadius, span.length(), 6), color);
  limb.position.copy(from).addScaledVector(span, 0.5);
  limb.quaternion.setFromUnitVectors(ROOT_UP, span.normalize());
  group.add(limb);
}
// Adds to group a pale thorn at point `at`, pointing along `direction`.
function rootThorn(group, at, direction, length) {
  const heading = direction.clone().normalize();
  const thorn = mesh(geo('Cone', 0.05, length, 4), ROOT_THORN);
  thorn.position.copy(at).addScaledVector(heading, length / 2 + 0.04);
  thorn.quaternion.setFromUnitVectors(ROOT_UP, heading);
  group.add(thorn);
}
// Adds to group a flat leaf at point `at`, turned by `angle`.
function rootLeaf(group, at, angle, size) {
  const leaf = mesh(geo('Icosahedron', 0.15, 0), ROOT_LEAF, at.x, at.y, at.z);
  leaf.scale.set(size * 1.4, size * 0.45, size * 0.85);
  leaf.rotation.set(0.5, -angle, 0.4);
  group.add(leaf);
}
// Adds to group a chain of branches through `points`, thinning from baseRadius, with a thorn on every joint.
function rootStem(group, points, baseRadius, color) {
  const segments = points.length - 1;
  for (let segment = 0; segment < segments; segment++) {
    const radius = baseRadius * (1 - (segment / segments) * 0.75);
    const nextRadius = baseRadius * (1 - ((segment + 1) / segments) * 0.75);
    rootLimb(group, points[segment], points[segment + 1], radius, nextRadius, color);
    if (segment > 0) {
      const joint = points[segment];
      const outward = V(joint.x, 0.25, joint.z);
      rootThorn(group, joint, outward, 0.22);
    }
  }
}
// Builds the cage: ground tendrils, thick twisted trunks closing over the target and two crossing vines.
function buildRootCage() {
  const trunks = 7;
  const groundRing = flat(geo('Torus', 1, 0.12, 5, 22), M(ROOT_BARK), 0, 0.08, 0);
  groundRing.rotation.x = PI / 2;
  ROOT.add(groundRing);
  for (let trunk = 0; trunk < trunks; trunk++) {
    const angle = (trunk / trunks) * PI * 2;
    const at = (turn, radius, height) => V(Math.cos(angle + turn) * radius, height, Math.sin(angle + turn) * radius);
    const isTall = trunk % 2 == 0;
    const trunkPoints = [
      at(0, 1.18, 0),
      at(0.2, 1, 0.45),
      at(0.65, 0.78, 0.82),
      at(1.2, 0.7, 1.15),
      at(1.75, 0.52, isTall ? 1.62 : 1.35),
      at(2.3, 0.22, isTall ? 1.75 : 1.5),
    ];
    rootStem(ROOT, trunkPoints, 0.2, isTall ? ROOT_BARK : ROOT_BARK_LIGHT);
    const tendrilPoints = [at(0, 1.1, 0.14), at(0.2, 1.45, 0.1), at(0.12, 1.75, 0.07), at(0.34, 2.05, 0.02)];
    rootStem(ROOT, tendrilPoints, 0.12, ROOT_BARK_LIGHT);
    rootLeaf(ROOT, at(1.2, 0.84, 1.22), angle, 1);
    rootLeaf(ROOT, at(0.45, 0.98, 0.62), angle + 1, 0.75);
  }
  // Two vines wrapping the trunks in the opposite direction.
  for (let vine = 0; vine < 2; vine++) {
    const vinePoints = [];
    for (let step = 0; step <= 9; step++) {
      const angle = vine * PI - step * 0.72;
      const radius = 1.05 - step * 0.045;
      vinePoints.push(V(Math.cos(angle) * radius, 0.1 + step * 0.13, Math.sin(angle) * radius));
    }
    rootStem(ROOT, vinePoints, 0.085, ROOT_VINE);
  }
  bake(ROOT, 'roots');
}
// Builds one erupting root, about 2 units tall and curling toward +x.
function buildRootSpike() {
  const mainPoints = [V(0, -0.1, 0), V(-0.14, 0.55, 0.07), V(-0.05, 1.1, -0.05), V(0.22, 1.6, 0.02), V(0.62, 1.9, 0)];
  rootStem(ROOT_SPIKE, mainPoints, 0.23, ROOT_BARK);
  const sidePoints = [V(0.1, 0, 0.16), V(0.28, 0.5, 0.28), V(0.2, 0.95, 0.2), V(0.34, 1.25, 0.05)];
  rootStem(ROOT_SPIKE, sidePoints, 0.12, ROOT_VINE);
  rootThorn(ROOT_SPIKE, mainPoints[4], V(1, 0.15, 0), 0.34);
  rootLeaf(ROOT_SPIKE, V(-0.24, 0.8, 0.08), 2, 1);
  rootLeaf(ROOT_SPIKE, V(0.34, 1.28, 0.1), 0.5, 0.8);
  bake(ROOT_SPIKE, 'rootspike');
}
buildRootCage();
buildRootSpike();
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
// Shows the cage (druid roots, or kind 'bone') on target e for t game-time units, extending one already there.
function rootEnemy(e, t, kind) {
  if (!e || targetGone(e) || e.t.crate) {
    return;
  }
  let r = ROOTS.find((o) => o.e === e || (e.free && o.e.g === e.g));
  if (!r) {
    r = { e, g: (kind === 'bone' ? BONECAGE : ROOT).clone(), t: 0, age: 0, kind };
    S.add(r.g);
    ROOTS.push(r);
    if (kind !== 'bone') {
      rootSnapFx(e.g.position);
    }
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
// Dirt, leaves and a green ring where a root cage snaps shut at position.
function rootSnapFx(position) {
  const { x, z } = position;
  decal('wave', x, z, 2, 0x90e060, { from: 0.2, life: 0.35 });
  puff(x, z, 1, 0x6a4a2a, 10);
  spray(x, 0.3, z, 0xb0ff70, 10, 5, { lo: 0.4, hi: 1.4 });
}
// Overshooting ease from 0 to 1, for roots that snap out of the ground.
function rootSnap(progress) {
  const rest = progress - 1;
  return 1 + 2.7 * rest * rest * rest + 1.7 * rest * rest;
}
// Places cage r on its target: snaps up over .22 s (druid roots overshoot) and sinks during the last .2 s.
function rootPose(r) {
  const target = r.e;
  const position = target.g.position;
  const width = target.cr + 0.2;
  let grow = Math.min(1, r.age / 0.15);
  if (r.kind !== 'bone') {
    grow = rootSnap(Math.min(1, r.age / 0.22));
  }
  const height = Math.max(0.05, Math.min(grow, r.t / 0.2));
  r.g.position.set(position.x, 0, position.z);
  r.g.scale.set(width, height * Math.max(0.6, target.t.s), width);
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
  DZ_ORBIT_SPEED = 12, // radians per second around the head
  DZ_SPIN_SPEED = 16, // radians per second of each star on itself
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
// Adds, animates and removes the stun effect of every enemy; dt is the frame time in seconds.
function dzTick(dt) {
  for (const enemy of E) {
    const hasEffect = DZS.some((effect) => effect.e === enemy);
    if (dzOn(enemy) && !targetGone(enemy) && !enemy.t.crate && !hasEffect) {
      const stars = DZST.clone();
      const ring = DZRG.clone();
      ring.material = DZRG.material.clone();
      S.add(stars);
      S.add(ring);
      DZS.push({ e: enemy, g: stars, rg: ring, age: 0 });
    }
  }
  for (let effectIndex = DZS.length - 1; effectIndex >= 0; effectIndex--) {
    const effect = DZS[effectIndex];
    const enemy = effect.e;
    if (targetGone(enemy) || !dzOn(enemy) || !E.includes(enemy)) {
      S.remove(effect.g);
      S.remove(effect.rg);
      DZS.splice(effectIndex, 1);
      continue;
    }
    effect.age += dt;
    const enemyPosition = enemy.g.position;
    const headHeight = (enemyPosition.y || 0) + 2.1 * enemy.t.s + 0.15;
    const sizeScale = Math.max(0.7, enemy.t.s);
    const orbitAngle = T * DZ_ORBIT_SPEED + (enemy.ph || 0);
    const fadeIn = Math.min(1, effect.age / 0.15);
    effect.g.position.set(enemyPosition.x, headHeight, enemyPosition.z);
    effect.g.scale.setScalar(sizeScale * fadeIn);
    effect.g.children.forEach((star, starIndex) => {
      const starAngle = orbitAngle + (starIndex * PI * 2) / DZN;
      star.position.set(Math.cos(starAngle) * 0.6, Math.sin(starAngle * 2) * 0.08, Math.sin(starAngle) * 0.6);
      star.rotation.y = -starAngle;
      star.rotation.z += dt * DZ_SPIN_SPEED;
    });
    const ringSize = (enemy.cr || 0.6) + 0.4 + Math.sin(T * 8) * 0.1;
    effect.rg.position.set(enemyPosition.x, 0.07, enemyPosition.z);
    effect.rg.scale.set(ringSize, ringSize, 1);
    effect.rg.material.opacity = 0.45 + Math.sin(T * 8) * 0.2;
  }
}
classHooks({ reset: stoneBubbleReset });
