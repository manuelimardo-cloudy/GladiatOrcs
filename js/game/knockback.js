// Knockback: the target is thrown back over a few frames instead of jumping to its landing spot.
// The path (and any early stop) is decided on impact; kbTick slides the body along it.
// KBS: live slides (host/solo only); kbFx/slamFx are visuals that guests and replays get as events.
const KBS = [];
// Seconds of a slide of len units.
const kbSecs = (len) => 0.07 + len * 0.03;
// Walks the push in short steps (no tunnelling through walls, pillars, arena edge, rupture walls); returns the end and whether it was blocked.
function kbPath(e, f, d) {
  const s = e.g.position,
    dx = s.x - f.x,
    dz = s.z - f.z,
    l = Math.hypot(dx, dz),
    p = { x: s.x, z: s.z };
  if (!l) {
    return { x: p.x, z: p.z, wall: false };
  }
  const n = Math.ceil(d / 0.2),
    mx = ((dx / l) * d) / n,
    mz = ((dz / l) * d) / n,
    lim = ARENA.on ? ARENA.R - e.cr : AR - 0.6;
  for (let i = 0; i < n; i++) {
    const ox = p.x,
      oz = p.z,
      q = { x: ox + mx, z: oz + mz };
    pushOut(nWL(q.x, q.z), q, e.cr);
    pushOut(nOB(q.x, q.z), q, e.cr);
    // An obstacle only counts if it opposes the movement (a body already touching it can be shoved away).
    if ((q.x - ox - mx) * mx + (q.z - oz - mz) * mz < -1e-6) {
      return { x: q.x, z: q.z, wall: true };
    }
    p.x = ox + mx;
    p.z = oz + mz;
    const r = Math.hypot(p.x, p.z);
    if (r > lim && r > Math.hypot(ox, oz)) {
      return { x: (p.x * lim) / r, z: (p.z * lim) / r, wall: true };
    }
    if (SWALLS.some((w) => !(e.pl && ally(e.pl, w.ow)) && crossesWall(w, ox, oz, p, e.cr))) {
      return { x: ox, z: oz, wall: true };
    }
  }
  return { x: p.x, z: p.z, wall: false };
}
// Throws e away from f, d units (heavier enemies move less). Returns true if it is going to hit a wall;
// onWall runs on the crash, as the attacker, with the push direction.
function kbShove(e, f, d, onWall) {
  if (e.dead || e.t.crate || !(d > 0)) {
    return false;
  }
  d /= Math.sqrt(e.ms || 1);
  const p = e.g.position,
    end = kbPath(e, f, d),
    dx = p.x - f.x,
    dz = p.z - f.z,
    l = Math.hypot(dx, dz);
  if (!l) {
    return false;
  }
  const sec = kbSecs(Math.hypot(end.x - p.x, end.z - p.z)),
    ux = dx / l,
    uz = dz / l;
  for (let i = KBS.length - 1; i >= 0; i--) {
    if (KBS[i].e === e) {
      KBS.splice(i, 1);
    }
  }
  e.kb = 1;
  e.ap = 0;
  KBS.push({
    e,
    x0: p.x,
    z0: p.z,
    x1: end.x,
    z1: end.z,
    lx: p.x,
    lz: p.z,
    ux,
    uz,
    t: 0,
    dur: sec * TS,
    wall: end.wall,
    onWall,
    ow: P,
  });
  const a = [e.pvp ? 1 : 0, e.pvp ? PL.indexOf(e.pl) : e.id, r2(ux), r2(uz), r2(sec)];
  kbFx(...a);
  emit('kb', a);
  return end.wall;
}
const kbOn = (pl) => !!(pl.pvpE && pl.pvpE.kb);
// Runs after movement and collisions, so nothing the target does moves it off the path.
function kbTick(dt) {
  for (let i = KBS.length - 1; i >= 0; i--) {
    const k = KBS[i],
      e = k.e,
      p = e.g.position;
    // Dropped if the target died, or was moved far away by something else (a blink).
    if ((e.pvp ? e.pl.down || e.pl.gone : e.dead) || Math.hypot(p.x - k.lx, p.z - k.lz) > 2) {
      e.kb = 0;
      KBS.splice(i, 1);
      continue;
    }
    k.t += dt;
    const u = Math.min(1, k.t / k.dur),
      q = k.wall ? u : 1 - (1 - u) * (1 - u); // into a wall it arrives at full speed
    p.x = k.lx = k.x0 + (k.x1 - k.x0) * q;
    p.z = k.lz = k.z0 + (k.z1 - k.z0) * q;
    if (u < 1) {
      continue;
    }
    e.kb = 0;
    KBS.splice(i, 1);
    if (k.wall && k.onWall) {
      withP(k.ow, () => k.onWall(k.ux, k.uz));
    }
  }
}
function kbReset() {
  for (const k of KBS) {
    k.e.kb = 0;
  }
  KBS.length = 0;
}
// Body of a knockback event: kind 1 is a player (id = index in PL), 0 an enemy.
function kbBody(kind, id) {
  if (kind) {
    const pl = PL[id];
    return pl && pl.g;
  }
  const e = NET.role == 'guest' ? GM.get(id) : E.find((o) => !o.pvp && o.id === id);
  return e && e.g;
}
// The throw: impact flash, then speed lines, after-images and a dust trail that follow the body.
function kbFx(kind, id, ux, uz, sec) {
  const g = kbBody(kind, id);
  if (!g) {
    return;
  }
  const p = g.position,
    x = p.x,
    z = p.z;
  // Pose read by anim(): thrown back, facing where the blow came from.
  g.userData.kbT = T + (sec + 0.08) * TS;
  g.userData.kbA = Math.atan2(-ux, -uz);
  g.userData.slamT = 0;
  glow(x, 1.2, z, 0xffffff, { size: 2.6, life: 0.16, grow: 0.7 });
  decal('wave', x, z, 2, 0xfff0c0, { from: 0.15, life: 0.28, alpha: 1 });
  for (let i = 0; i < 10; i++) {
    const v = rnd(8, 18);
    streak(x, rnd(0.4, 1.9), z, i % 2 ? 0xffffff : 0xffd080, ux * v + rnd(-3, 3), rnd(-1, 3), uz * v + rnd(-3, 3), {
      grav: 0,
      life: 0.2,
      len: 0.09,
      w: 0.09,
    });
  }
  let last = 0;
  vobj(new THREE.Group(), sec + 0.1, (q) => {
    if (q.t - last < 0.02) {
      return;
    }
    last = q.t;
    for (const h of [0.5, 1.1, 1.7]) {
      glow(p.x, h, p.z, 0xffe8c0, { size: h == 1.1 ? 1.2 : 0.8, life: 0.22, alpha: 0.45 });
    }
    for (let i = 0; i < 3; i++) {
      streak(p.x + rnd(-0.5, 0.5), rnd(0.3, 2), p.z + rnd(-0.5, 0.5), 0xffffff, -ux * rnd(6, 12), 0, -uz * rnd(6, 12), {
        grav: 0,
        life: 0.18,
        len: 0.12,
        w: 0.06,
      });
    }
    puff(p.x, p.z, 0.4, 0x9a8868, 3);
    decal('scorch', p.x, p.z, 0.5, 0x4a3a24, { life: 1.4, alpha: 0.5 });
  });
}
// The crash against a wall: cracked impact on the surface, flying rubble and the body pinned flat for a moment.
function slamFx(kind, id, ux, uz) {
  const g = kbBody(kind, id);
  if (!g) {
    return;
  }
  const p = g.position,
    x = p.x,
    z = p.z,
    wx = x + ux * 0.6,
    wz = z + uz * 0.6,
    a = Math.atan2(ux, uz);
  g.userData.kbT = 0;
  g.userData.slamT = T + 0.45 * TS;
  g.userData.kbA = Math.atan2(-ux, -uz);
  // Star-shaped crack and shock ring standing upright where the body hit.
  for (const [tex, c, s, life, al] of [
    [TEX.scorch, 0x140c04, 3.6, 1.8, 0.95], // texture, colour, size, life (s), opacity
    [TEX.wave, 0xffffff, 4.6, 0.3, 1], // shock ring
    [TEX.rune, 0xffe040, 3, 0.5, 0.9], // glow
  ]) {
    const m = new THREE.Mesh(geo('Plane', 1, 1), tintMat(c, tex));
    m.position.set(x + ux * 0.4, 1.35, z + uz * 0.4);
    m.rotation.y = a;
    m.renderOrder = 5;
    vobj(m, life, (q, k) => {
      const e = Math.min(1, (k * life) / 0.1),
        w = s * (0.3 + 0.7 * e);
      m.scale.set(w, w, 1);
      m.material.opacity = al * Math.min(1, (1 - k) * 2);
    });
  }
  glow(wx, 1.4, wz, 0xffffff, { size: 4.5, life: 0.18, grow: 0.6, alpha: 1 });
  glow(wx, 1.4, wz, 0xffb020, { size: 3, life: 0.4 });
  decal('wave', x, z, 3.4, 0xffe860, { from: 0.1, life: 0.45, alpha: 1 });
  for (let i = 0; i < 22; i++) {
    const s = (i / 22) * PI * 2,
      c = Math.cos(s) * 11,
      v = Math.sin(s) * 11;
    streak(wx, 1.4, wz, i % 2 ? 0xffffff : 0xffd030, uz * c - ux * 2, v, -ux * c - uz * 2, {
      grav: 8,
      life: 0.3,
      len: 0.08,
      w: 0.1,
    });
  }
  // Rubble bouncing back off the wall.
  for (let i = 0; i < 18; i++) {
    const side = rnd(-4, 4),
      back = rnd(1, 6);
    BITS.add(
      particle(wx, rnd(0.6, 2), wz, i % 2 ? 0x8a8e98 : 0x6a6e76, {
        vx: (-ux * back + uz * side) / TS,
        vy: rnd(1, 7) / TS,
        vz: (-uz * back - ux * side) / TS,
        grav: 22 / TS / TS,
        size: rnd(0.12, 0.32),
        life: 0.9,
        life0: 0.9,
        fade: 1 / TS,
        spin: 9 / TS,
      })
    );
  }
  puff(wx, wz, 1.1, 0xb0a080, 16);
  quake(x, z, 0.65);
}
