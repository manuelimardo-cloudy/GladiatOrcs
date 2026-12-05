// Special monster attacks.
function startLeap(e) {
  const c = NPC_ABILITIES.slimeJump;
  e.ls = 1;
  e.lt = c.charge * TS;
  e.lx = P.p.x;
  e.lz = P.p.z;
  e.ind = marker(e.lx, e.lz, c.radius, 0.5, 0xff3b2f, 0.8, 0.25);
  e.ind.children[0].scale.setScalar(0.05);
  SFX.leap();
}
function endLeap(e, cd) {
  e.ls = 0;
  e.lc = cd;
  if (e.ind) {
    kill(e.ind);
    e.ind = null;
  }
  e.g.position.y = 0;
  e.g.userData.body.scale.set(1.15, 0.8, 1.15);
}
function leapStep(e, dt) {
  const ep = e.g.position,
    c = NPC_ABILITIES.slimeJump;
  if (e.ls == 1) {
    e.lt -= dt;
    const k = 1 - Math.max(0, e.lt) / (c.charge * TS);
    e.g.rotation.y = Math.atan2(e.lx - ep.x, e.lz - ep.z);
    e.g.userData.body.scale.set(1.15 + 0.3 * k, 0.8 - 0.35 * k, 1.15 + 0.3 * k);
    if (e.ind) {
      e.ind.children[0].scale.setScalar(Math.max(0.05, k));
    }
    if (e.lt <= 0) {
      e.ls = 2;
      e.lt = c.flight * TS;
      e.sx = ep.x;
      e.sz = ep.z;
      e.g.userData.body.scale.set(0.95, 1.1, 0.95);
    }
  } else {
    e.lt -= dt;
    const k = 1 - Math.max(0, e.lt) / (c.flight * TS);
    ep.x = e.sx + (e.lx - e.sx) * k;
    ep.z = e.sz + (e.lz - e.sz) * k;
    ep.y = Math.sin(k * PI) * 3;
    if (e.lt <= 0) {
      ring(e.lx, e.lz, c.radius, 0x5ad66a);
      V_('splat', e.lx, e.lz);
      burst(V(e.lx, 0, e.lz), 0x5ad66a, 20);
      SFX.splat();
      hitPlayers(e.lx, e.lz, c.radius, c.damage * e.pw * consDmg(e), MONSTER_ABILITY_TYPES.slimeJump);
      endLeap(e, (c.cooldown * TS) / e.cdk);
    }
  }
}
function gInd(x, z, r, c) {
  const m = marker(x, z, r, 0.35, c, 0.85, 0.25);
  m.children[0].scale.setScalar(0.05);
  return m;
}
function cancelW(e) {
  e.ws = 0;
  if (e.ind) {
    kill(e.ind);
    e.ind = null;
  }
  const b = e.g.userData.body;
  b.scale.setScalar(1);
  if (b.material.transparent) {
    b.material.opacity = e.t.spec ? 0.7 : 0.9;
  }
  if (e.g.userData.fuse) {
    e.g.userData.fuse.material.color.setHex(0xffa040);
  }
}
// Teleporting costs the wraith part of its max health; if that kills it, it drops coins/XP but gives no kill credit.
function specCost(e) {
  const d = e.max * NPC_ABILITIES.ghostTeleport.healthCost;
  if (!d) {
    return;
  }
  e.hp -= d;
  e.fl = 0.1;
  pop(e.g.position, Math.round(d), '#a080ff', '');
  if (e.hp > 0.5) {
    return;
  }
  e.dead = 1;
  SFX.die();
  for (let i = 0, n = coinsFor(e.ti); i < n; i++) {
    drop(i ? e.g.position.clone().add(V(rnd(-0.8, 0.8), 0, rnd(-0.8, 0.8))) : e.g.position);
  }
  kills++;
  gain(e.t.xp);
  burst(e.g.position, e.t.c);
  ragdoll(e);
  removeEnemy(e, true);
}
// Shadow sorcerer: warning strip, instant line damage and the splash orb.
function shadeInd(p, ax, az) {
  const g = lInd(p, ax, az, NPC_ABILITIES.shadowRay.len, 0xa040ff);
  g.children[0].scale.x = NPC_ABILITIES.shadowRay.width;
  return g;
}
function inLine(p, x, z, ax, az, len, w) {
  const rx = p.x - x,
    rz = p.z - z,
    al = rx * ax + rz * az;
  return al > 0 && al < len && Math.abs(rx * az - rz * ax) < w;
}
function hitLine(x, z, ax, az, len, w, d, damageType) {
  for (const s of NSK) {
    if (s.hp > 0 && inLine(s.g.position, x, z, ax, az, len, w)) {
      skelDamage(s, d, DAMAGE_COLORS[damageType]);
    }
  }
  for (const pl of PL) {
    if (!pl.down && inLine(pl.p, x, z, ax, az, len, w)) {
      withP(pl, () => hurtP(d, 'skill', damageType));
    }
  }
}
// The orb flies to where the target stood and bursts there (or earlier, on contact).
function shadeOrb(e, to) {
  const c = NPC_ABILITIES.sorcerer,
    ep = e.g.position,
    dx = to.x - ep.x,
    dz = to.z - ep.z,
    d = Math.hypot(dx, dz) || 0.01,
    m = shadeOrbMesh(ep.x, 1.4, ep.z);
  S.add(m);
  SFX.shadoworb();
  AW.push({ m, v: V((dx / d) * c.vel, 0, (dz / d) * c.vel), d: e.dmg, r: c.radius, life: d / c.vel, src: e });
}
function shadeBoom(a) {
  const { x, z } = a.m.position;
  ring(x, z, a.r, 0xa040ff);
  V_('shadowboom', x, z, a.r);
  SFX.shadowboom();
  const d = a.d * consDmg(a.src);
  const damageType = MONSTER_ABILITY_TYPES.sorcerer;
  for (const s of NSK) {
    if (s.hp > 0 && Math.hypot(s.g.position.x - x, s.g.position.z - z) < a.r) {
      skelDamage(s, d, DAMAGE_COLORS[damageType]);
    }
  }
  for (const pl of PL) {
    if (!pl.down && Math.hypot(pl.p.x - x, pl.p.z - z) < a.r) {
      withP(pl, () => {
        necroFocus(a.src);
        hurtP(d, 'proj', damageType);
      });
    }
  }
}
// Minotaur "Estampida": ws=1 casting (strip on the floor), ws=2 charging along it.
function minoInd(p, ax, az) {
  const g = lInd(p, ax, az, NPC_ABILITIES.stampede.len, 0xff3b2f);
  g.children[0].scale.x = NPC_ABILITIES.stampede.width;
  return g;
}
function minoEnd(e) {
  if (e.ws) {
    e.wc = (NPC_ABILITIES.stampede.cooldown * TS) / e.cdk;
    e.atk = Math.max(e.atk, 0.6 * TS);
  }
  e.ws = 0;
  if (e.ind) {
    kill(e.ind);
    e.ind = null;
  }
}
function minoHit(e, x0, z0) {
  const c = NPC_ABILITIES.stampede,
    p = e.g.position,
    vx = p.x - x0,
    vz = p.z - z0,
    l2 = vx * vx + vz * vz || 1,
    d = c.damage * e.pw * consDmg(e);
  const damageType = MONSTER_ABILITY_TYPES.stampede;
  const touch = (q) => {
    const t = Math.max(0, Math.min(1, ((q.x - x0) * vx + (q.z - z0) * vz) / l2));
    return Math.hypot(q.x - x0 - vx * t, q.z - z0 - vz * t) < c.width / 2;
  };
  const first = (o) => !e.hits.has(o) && !!e.hits.add(o);
  for (const s of NSK) {
    if (s.hp > 0 && touch(s.g.position) && first(s)) {
      skelDamage(s, d, DAMAGE_COLORS[damageType]);
    }
  }
  // A player is checked off on first contact, so dashing through the charge dodges it.
  for (const pl of PL) {
    if (!pl.down && touch(pl.p) && first(pl)) {
      SFX.boom();
      burst(V(pl.p.x, 0, pl.p.z), 0xff6a30, 14);
      withP(pl, () => {
        necroFocus(e);
        hurtP(d, 'skill', damageType);
      });
    }
  }
}
function minoAI(e, dt) {
  const c = NPC_ABILITIES.stampede,
    ep = e.g.position,
    dx = P.p.x - ep.x,
    dz = P.p.z - ep.z,
    d = Math.hypot(dx, dz) || 0.01;
  // Where the target is walking, from how far it moved since the last frame (jumps like dashes are ignored).
  if (e.tp === P && dt > 0) {
    const vx = (P.p.x - e.tpx) / dt,
      vz = (P.p.z - e.tpz) / dt,
      k = Math.min(1, dt * 20);
    if (Math.hypot(vx, vz) < CHARACTER.speed * 2) {
      e.tvx += (vx - e.tvx) * k;
      e.tvz += (vz - e.tvz) * k;
    }
  } else {
    e.tvx = e.tvz = 0;
  }
  e.tp = P;
  e.tpx = P.p.x;
  e.tpz = P.p.z;
  if (!e.ws) {
    e.wc -= dt;
    if (e.wc > 0 || e.stun > 0 || e.root > 0 || d > c.distMax || d < c.distMin || blocked(ep, P.p)) {
      return false;
    }
    // Lead the target: aim at where it will be when the charge reaches it.
    const cast = c.charge * TS,
      sp = e.t.sp * c.vel;
    let lx = dx,
      lz = dz;
    for (let i = 0; i < 3; i++) {
      const t = cast + Math.hypot(lx, lz) / sp;
      lx = dx + e.tvx * t;
      lz = dz + e.tvz * t;
    }
    const l = Math.hypot(lx, lz) || 0.01;
    e.ax = lx / l;
    e.az = lz / l;
    e.ws = 1;
    e.wt = e.wm = cast;
    e.ap = 0;
    e.g.rotation.y = Math.atan2(e.ax, e.az);
    e.ind = minoInd(ep, e.ax, e.az);
    SFX.rage();
    return true;
  }
  if (e.stun > 0) {
    minoEnd(e);
    return false;
  }
  e.g.rotation.y = Math.atan2(e.ax, e.az);
  if (e.ws == 1) {
    e.wt -= dt;
    e.ind.children[0].material.opacity = 0.15 + 0.45 * (1 - Math.max(0, e.wt) / e.wm);
    if (e.wt <= 0) {
      e.ws = 2;
      e.left = c.len;
      e.hits = new Set();
      SFX.leap();
    }
    return true;
  }
  if (e.root > 0) {
    minoEnd(e);
    return true;
  }
  const step = Math.min(e.left, e.t.sp * c.vel * dt),
    x0 = ep.x,
    z0 = ep.z;
  ep.x += e.ax * step;
  ep.z += e.az * step;
  solid(ep, e.cr);
  clampArena(ep, 0.6);
  minoHit(e, x0, z0);
  e.left -= step;
  // Ends after its full run, or when a wall or pillar stops it.
  if (e.left <= 0 || (ep.x - x0) * e.ax + (ep.z - z0) * e.az < step * 0.4) {
    minoEnd(e);
  }
  return true;
}
function specialAI(e, dt) {
  if (e.t.mino) {
    return minoAI(e, dt);
  }
  const ep = e.g.position,
    dx = P.p.x - ep.x,
    dz = P.p.z - ep.z,
    d = Math.hypot(dx, dz) || 0.01,
    b = e.g.userData.body,
    bo = NPC_ABILITIES.bombExplosion,
    es = NPC_ABILITIES.ghostTeleport,
    sc = NPC_ABILITIES.scorpionStinger,
    ry = NPC_ABILITIES.shadowRay;
  if (e.stun > 0) {
    if (e.ws) {
      cancelW(e);
    }
    return false;
  }
  if (!e.ws) {
    e.wc -= dt;
    if (e.wc > 0) {
      return false;
    }
    if (e.t.bomb && d < bo.distMax) {
      e.ws = 1;
      e.wt = e.wm = bo.charge * TS;
      e.ind = gInd(ep.x, ep.z, bo.radius, 0xff6a10);
      SFX.fuse();
      return true;
    }
    if (e.t.spec && d < es.distMax && d > es.distMin) {
      e.ws = 1;
      e.wt = e.wm = es.charge * TS;
      e.tx = P.p.x;
      e.tz = P.p.z;
      e.ind = gInd(e.tx, e.tz, es.radius, 0xa080ff);
      SFX.phase();
      return true;
    }
    if (e.t.scorp && d < sc.distMax && d > sc.distMin) {
      e.ws = 1;
      e.wt = e.wm = sc.charge * TS;
      e.ax = dx / d;
      e.az = dz / d;
      e.ind = lInd(ep, e.ax, e.az, sc.range);
      SFX.aim();
      return true;
    }
    if (e.t.shade && d < ry.distMax && !blocked(ep, P.p)) {
      e.ws = 1;
      e.wt = e.wm = ry.charge * TS;
      e.ax = dx / d;
      e.az = dz / d;
      e.ind = shadeInd(ep, e.ax, e.az);
      SFX.shadowaim();
      return true;
    }
    return false;
  }
  e.wt -= dt;
  const k = 1 - Math.max(0, e.wt) / e.wm;
  if (e.t.bomb) {
    b.scale.setScalar(1 + k * 0.35 + Math.sin(T * 40) * 0.06);
    e.g.userData.fuse.material.color.setHex(Math.sin(T * 30) > 0 ? 0xffffff : 0xff2200);
    e.ind.children[0].scale.setScalar(Math.max(0.05, k));
    if (e.wt <= 0) {
      const x = ep.x,
        z = ep.z;
      ring(x, z, bo.radius, 0xff6a10);
      V_('bomb', x, z);
      burst(V(x, 0, z), 0xff6a10, 22);
      SFX.boom();
      hitPlayers(x, z, bo.radius, e.dmg * bo.dm * consDmg(e), MONSTER_ABILITY_TYPES.bombExplosion);
      e.dead = 1;
      removeEnemy(e);
      const blastHit = (o) => hurt(o, e.dmg * bo.dmgToEnemies, false, false);
      eachE(x, z, bo.radius, (o) => withDamageType(MONSTER_ABILITY_TYPES.bombExplosion, () => blastHit(o)));
    }
    return true;
  }
  if (e.t.spec) {
    e.g.rotation.y = Math.atan2(e.tx - ep.x, e.tz - ep.z);
    b.material.opacity = 0.7 - 0.6 * k;
    e.ind.children[0].scale.setScalar(Math.max(0.05, k));
    if (e.wt <= 0) {
      burst(V(ep.x, 1, ep.z), 0x8060e0, 8);
      V_('warp', ep.x, ep.z, e.tx, e.tz);
      if (!(e.root > 0)) {
        ep.x = e.tx;
        ep.z = e.tz;
      }
      ring(e.tx, e.tz, es.radius, 0xa080ff);
      burst(V(e.tx, 1, e.tz), 0xa080ff, 14);
      SFX.blink();
      hitPlayers(e.tx, e.tz, es.radius, e.dmg * es.dm * consDmg(e), MONSTER_ABILITY_TYPES.ghostTeleport);
      cancelW(e);
      e.wc = (es.cooldown * TS) / e.cdk;
      specCost(e);
    }
    return true;
  }
  if (e.t.shade) {
    e.g.rotation.y = Math.atan2(e.ax, e.az);
    e.ind.children[0].material.opacity = 0.15 + 0.45 * k;
    if (e.wt <= 0) {
      SFX.shadowray();
      V_('shadowray', ep.x, ep.z, e.ax, e.az);
      const rayDamage = e.dmg * ry.dm * consDmg(e);
      hitLine(ep.x, ep.z, e.ax, e.az, ry.len, ry.width / 2, rayDamage, MONSTER_ABILITY_TYPES.shadowRay);
      e.sw = 0.3;
      cancelW(e);
      e.wc = (ry.cooldown * TS) / e.cdk;
      e.atk = Math.max(e.atk, 0.8 * TS);
    }
    return true;
  }
  if (e.t.scorp) {
    e.g.rotation.y = Math.atan2(e.ax, e.az);
    e.ind.children[0].material.opacity = 0.15 + 0.45 * k;
    if (e.wt <= 0) {
      SFX.sting();
      V_('sting', ep.x, ep.z, e.ax, e.az);
      const m = stingMesh(ep.x, 1.2, ep.z);
      m.rotation.y = Math.atan2(e.ax, e.az);
      S.add(m);
      AW.push({
        m,
        v: V(e.ax, 0, e.az).multiplyScalar(sc.vel),
        d: e.dmg * sc.dm,
        life: sc.range / sc.vel,
        k: 1,
        damageType: MONSTER_ABILITY_TYPES.scorpionStinger,
        src: e,
      });
      cancelW(e);
      e.wc = (sc.cooldown * TS) / e.cdk;
    }
    return true;
  }
  return false;
}
