// Spawn points, collision helpers and melee/ranged attacks.
function anyP() {
  const a = PL.filter((o) => !o.down);
  return (a.length ? a[(Math.random() * a.length) | 0] : LP).p;
}
function spawnPt() {
  const c = anyP();
  for (let t = 0; t < 40; t++) {
    const a = rnd(0, PI * 2),
      d = rnd(20, 28),
      x = c.x + Math.cos(a) * d,
      z = c.z + Math.sin(a) * d;
    if (ptFree(x, z, 1)) {
      return { x, z };
    }
  }
  const a = rnd(0, PI * 2);
  return { x: Math.cos(a) * (AR - 3), z: Math.sin(a) * (AR - 3) };
}
function cratePt() {
  const c = anyP();
  for (let t = 0; t < 60; t++) {
    const a = rnd(0, PI * 2),
      d = rnd(5, 30),
      x = c.x + Math.cos(a) * d,
      z = c.z + Math.sin(a) * d;
    if (ptFree(x, z, 1.2) && !E.some((e) => Math.hypot(e.g.position.x - x, e.g.position.z - z) < 2)) {
      return { x, z };
    }
  }
  return null;
}
function pushOut(list, p, rad) {
  for (const o of list) {
    const dx = p.x - o.x,
      dz = p.z - o.z,
      q = o.r + rad;
    if (Math.abs(dx) >= q || Math.abs(dz) >= q) {
      continue;
    }
    const d = Math.hypot(dx, dz) || 0.01;
    if (d < q) {
      p.x = o.x + (dx / d) * q;
      p.z = o.z + (dz / d) * q;
    }
  }
}
function solid(p, rad) {
  pushOut(nWL(p.x, p.z), p, rad);
  pushOut(nOB(p.x, p.z), p, rad);
  pushOut(nWT(p.x, p.z), p, rad * 0.6);
}
function clampArena(p, margin) {
  const r = Math.hypot(p.x, p.z),
    lim = AR - margin;
  if (r > lim) {
    p.x *= lim / r;
    p.z *= lim / r;
  }
}
const inPillar = (p) => nOB(p.x, p.z).some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r);
// Ground-level blockers: pillars plus the half-height walls. Spells that travel along the floor stop on these.
const inGround = (p) => inPillar(p) || nWL(p.x, p.z).some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r);
// How far a floor-level line from (x,z) along (sx,sz) gets, up to len, before a pillar or half wall.
function groundReach(x, z, sx, sz, len) {
  const q = { x, z };
  for (let s = 0.4; s < len; s += 0.4) {
    q.x = x + sx * s;
    q.z = z + sz * s;
    if (inGround(q)) {
      return s;
    }
  }
  return len;
}
const canAct = () => !paused && (state == 'play' || state == 'shop');
function slash(w) {
  const ar = (w.arc * PI) / 180,
    sc = SWINGC[P.w],
    mk = (g, c) => {
      const grp = new THREE.Group(),
        m = flat(g, fx(c));
      grp.add(m);
      S.add(grp);
      return { g: grp, m };
    },
    f = mk(geo('Circle', w.rng, 20, -ar / 2, ar), sc),
    c = mk(geo('Ring', w.rng - 0.7, w.rng, 16, 1, -0.3, 0.6), 0xffe2a0);
  crescent(P.p, P.g.rotation.y, w.arc, w.rng * 1.04, sc, { y: 1, life: 0.26 });
  {
    const a = P.g.rotation.y;
    for (let i = 0; i < 7; i++) {
      const q = a + rnd(-ar / 2, ar / 2),
        v = rnd(3, 8);
      streak(
        P.p.x + Math.sin(q) * w.rng * 0.8,
        rnd(0.6, 1.4),
        P.p.z + Math.cos(q) * w.rng * 0.8,
        sc,
        Math.sin(q) * v,
        rnd(0, 3),
        Math.cos(q) * v,
        { life: 0.22 }
      );
    }
  }
  c.m.position.y = 0.03;
  SL.push({ f, c, t: 0, a: P.g.rotation.y, ar, ow: P });
}
// Damages every enemy inside the swing arc in front of the player. Returns how many were hit.
function arcHit(arc, rng, dmg, spread, kb, onHit, basic) {
  let hitCount = 0;
  for (const e of E) {
    if (e.dead) {
      continue;
    }
    const dx = e.g.position.x - P.p.x;
    const dz = e.g.position.z - P.p.z;
    if (Math.hypot(dx, dz) >= rng + e.cr) {
      continue;
    }
    const a = Math.atan2(dx, dz) - P.g.rotation.y;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > (arc * PI) / 360) {
      continue;
    }
    const hitDamage = dmg * rnd(1 - spread, 1 + spread);
    if (basic) {
      basicHurt(e, hitDamage, true);
    } else {
      hurt(e, hitDamage);
    }
    if (onHit) {
      onHit(e);
    }
    knock(e, P.p, kb);
    hitCount++;
  }
  return hitCount;
}
function eachE(x, z, r, fn, withBody) {
  for (const e of E) {
    if (!e.dead && Math.hypot(e.g.position.x - x, e.g.position.z - z) < r + (withBody ? e.cr : 0)) {
      fn(e);
    }
  }
}
function attack() {
  const cl = CLASS_API[P.w] || {};
  if (
    !canAct() ||
    P.atk > 0 ||
    P.spin > 0 ||
    P.down ||
    (P.chan && P.chan.k != 'lunge') ||
    (cl.busy && cl.busy()) ||
    (cl.noAttack && cl.noAttack()) ||
    chargeLocksAttack()
  ) {
    return;
  }
  const w = WPN[P.w];
  if (cl.attackCost && P.mp < cl.attackCost()) {
    const now = performance.now();
    if (P === LP && !(now < P.nmT)) {
      P.nmT = now + 800;
      pop(P.p, lk('passive.no_mana'), '#7fb0ff');
    }
    return;
  }
  P.atk =
    (w.cd * (cl.atkInterval ? cl.atkInterval() : 1) * (P.berserk > 0 ? 0.7 : 1)) /
    (1 + (P.as || 0)) /
    attackSpeedMult(P) /
    (1 + (w.as || 0));
  tmOf(P).atk++;
  P.sw = w.shield ? 0.16 : 0.3;
  aimCur(Math.max(0.3, P.atk + 0.1));
  if (cl.attack) {
    cl.attack();
    return;
  }
  slash(w);
  SFX[cl.swingSfx || 'swing']();
  if (cl.onSwing) {
    cl.onSwing();
  }
  const hitCount = arcHit(w.arc, w.rng, atkDmg(), 0.15, w.shield ? 0.4 : 0.8, null, true);
  if (hitCount > 0 && cl.onSwingHit) {
    cl.onSwingHit();
  }
}
function blocked(a, b) {
  const vx = b.x - a.x,
    vz = b.z - a.z,
    l2 = vx * vx + vz * vz || 1;
  return OB.some((o) => {
    const t = Math.max(0, Math.min(1, ((o.x - a.x) * vx + (o.z - a.z) * vz) / l2));
    return Math.hypot(a.x + vx * t - o.x, a.z + vz * t - o.z) < o.r;
  });
}
function steer(e, x, z) {
  return steerP(e.g.position, e.cr, e.side, x, z);
}
function steerP(p, rad, side, x, z) {
  let ux = x,
    uz = z;
  for (const o of nOBW(p.x, p.z)) {
    const dx = p.x - o.x,
      dz = p.z - o.z;
    if (Math.abs(dx) > o.r + rad + 1.2 || Math.abs(dz) > o.r + rad + 1.2) {
      continue;
    }
    const d = Math.hypot(dx, dz) || 0.01;
    if (d < o.r + rad + 0.6) {
      const nx = dx / d,
        nz = dz / d,
        q = ux * nx + uz * nz;
      if (q < 0) {
        ux -= nx * q;
        uz -= nz * q;
        const l = Math.hypot(ux, uz);
        if (l < 0.35) {
          ux = -nz * side;
          uz = nx * side;
        } else {
          ux /= l;
          uz /= l;
        }
      }
    }
  }
  return { x: ux, z: uz };
}
function knock(e, f, d) {
  if (d >= 1) {
    kbShove(e, f, d);
  }
}
function shoot(a, b, d, src, vel, range) {
  SFX.shoot();
  const v = V(b.x - a.x, 0, b.z - a.z).normalize(),
    dart = !!src && src.ti == 8,
    m = (dart ? dartMesh : arrowMesh)(a.x, 1.4, a.z);
  m.rotation.y = Math.atan2(v.x, v.z);
  S.add(m);
  AW.push({ m, v: v.multiplyScalar(vel), d, life: range / vel, src, dart });
}
