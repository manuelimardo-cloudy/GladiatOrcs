// Player context, health bars and movement.
// P is the acting player; withP temporarily switches P (and its cursor/cooldowns) to another player.
function withP(pl, fn) {
  if (pl === P) {
    return fn();
  }
  const sP = P,
    x = CUR.x,
    y = CUR.y,
    z = CUR.z,
    sPt = ptype;
  sP.CDM = CDM;
  P = pl;
  CDM = pl.CDM;
  CUR.copy(pl.cur);
  ptype = pl.ptype;
  try {
    return fn();
  } finally {
    pl.CDM = CDM;
    P = sP;
    CDM = sP.CDM;
    CUR.set(x, y, z);
    ptype = sPt;
  }
}
function makeBar(w, h, half, fillW, fills) {
  const bar = new THREE.Group(),
    part = (pw, ph, c, y, z, order) => {
      const m = mesh(
        geo('Plane', pw, ph),
        0,
        0,
        y,
        z,
        memo('bar' + c, () => new THREE.MeshBasicMaterial({ color: c, depthTest: false }))
      );
      m.renderOrder = order;
      bar.add(m);
      return m;
    };
  part(w, h, 0, 0, 0, 10);
  bar.half = half;
  [bar.fg, bar.mg, bar.sg] = fills.map(([fh, c, y]) => part(fillW, fh, c, y, 0.01, 11));
  S.add(bar);
  return bar;
}
function setBar(bar, fill, k) {
  fill.scale.x = Math.max(0.001, k);
  fill.position.x = -(1 - k) * bar.half;
}
// Dash (stamina) pips drawn just above a player's overhead bar; rebuilt when the max count changes.
function stPips(bar, pl) {
  if (bar.stN !== pl.sm) {
    if (bar.pips) {
      bar.pips.forEach(([b, f]) => {
        bar.remove(b);
        bar.remove(f);
      });
    }
    const n = pl.sm,
      gap = 0.05,
      w = (1.24 - gap * (n - 1)) / n,
      mat = (c) => memo('bar' + c, () => new THREE.MeshBasicMaterial({ color: c, depthTest: false }));
    bar.pips = [];
    for (let i = 0; i < n; i++) {
      const x = -0.62 + w / 2 + i * (w + gap),
        b = mesh(geo('Plane', w, 0.07), 0, x, 0.18, 0, mat(0x1a1612)),
        f = mesh(geo('Plane', w - 0.02, 0.05), 0, x, 0.18, 0.01, mat(0x4fc3f7));
      b.renderOrder = 10;
      f.renderOrder = 11;
      f.half = (w - 0.02) / 2;
      f.x0 = x;
      bar.add(b, f);
      bar.pips.push([b, f]);
    }
    bar.stN = n;
  }
  bar.pips.forEach(([, f], i) => {
    const k = i < pl.st ? 1 : i == pl.st ? Math.min(1, pl.stt / stRT(pl)) : 0;
    f.visible = k > 0;
    f.scale.x = Math.max(0.001, k);
    f.position.x = f.x0 - (1 - k) * f.half;
  });
}
function placeBar(bar, p, y) {
  bar.position.set(p.x, y, p.z);
  bar.quaternion.copy(cam.quaternion);
}
// Orc figure of class w (not added to the scene): the class decides its weapon model (mesh), model size and look
// flags; the figure also learns its animation family (animSet) and class id (animClass, for per-class clips).
function orcFigure(w, fem, cloth) {
  const orcClass = classApi(w);
  const g = fig({
    skin: fem ? 0x7bb04a : 0x6fae3c,
    cloth,
    eye: 0xff3020,
    w: orcClass.mesh || 0,
    bowS: orcClass.weaponScale,
    tusk: 1,
    cls: w,
    ...orcClass.look,
    fem,
    s: fem ? 1 : 1.14,
  });
  g.rotation.order = 'YXZ';
  g.userData.animSet = orcClass.animSet || 'common';
  g.userData.animClass = CLASS_IDS[w];
  g.userData.twoHanded = !!orcClass.twoHanded;
  if (orcClass.onMake) {
    orcClass.onMake(g);
  }
  return g;
}
function makeOrc(w, fem, cloth, local, col = local ? 0x40ff60 : 0x40a0ff) {
  const g = orcFigure(w, fem, cloth);
  S.add(g);
  {
    const sel = flat(geo('Ring', PCR - 0.08, PCR, 28), fx(col, 0.7, { depthWrite: false }), 0, 0.05, 0);
    g.add(sel);
    g.userData.sel = sel;
  }
  // Fills as [height, colour, y] for bar.fg, bar.mg, bar.sg.
  const resourceColor = classUsesEnergy(w) ? 0xe8c52a : 0x3a7bd5;
  const bar = makeBar(1.3, 0.24, 0.62, 1.24, [
    [0.12, local ? 0x40d040 : col, 0.04],
    [0.06, resourceColor, -0.07],
    [0.12, 0xb4bcc6, 0.04],
  ]);
  const B0 = CHARACTER,
    { hp, mp, dmg } = CLASS_BASE[w],
    pl = {
      g,
      bar,
      mp,
      mmp: mp,
      hpR: CLASS_BASE[w].hpR,
      mpBase: CLASS_BASE[w].mpR,
      p: g.position,
      hp,
      max: hp,
      lvl: 1,
      xp: 0,
      nx: B0.xpFirstLevel,
      dmg,
      atk: 0,
      sw: 0,
      tg: null,
      dest: null,
      cd: [0, 0, 0],
      spin: 0,
      dash: 0,
      dc: 0,
      st: WPN[w].sm,
      sm: WPN[w].sm,
      stt: 0,
      msB: 0,
      as: 0,
      armor: CLASS_BASE[w].armor,
      mr: CLASS_BASE[w].mr,
      crit: CLASS_BASE[w].crit,
      stR: 0,
      cmx: [0, 0, 0],
      sh: 0,
      skin: null,
      w,
      up: [0, 0, 0],
      pend: 1,
      tfN: 0,
      tfS: 0,
      tfL: [],
      ap: CLASS_BASE[w].ap,
      skillDmg: 1,
      dmgReduce: 0,
      killHeal: 0,
      berserk: 0,
      tempDmg: 0,
      tempDmgT: 0,
      warT: 0,
      warD: 0,
      cur: V(),
      ptype: 'mouse',
      inp: { mv: V(), atk: false },
      down: false,
      rev: 0,
      fem,
      local,
      col,
      gold: 0,
      CDM: CDM_BASE[w].slice(),
    };
  return pl;
}
function hitPlayers(x, z, r, d, damageType) {
  skelArea(x, z, r, d, DAMAGE_COLORS[damageType]);
  for (const pl of PL) {
    if (!pl.down && Math.hypot(pl.p.x - x, pl.p.z - z) < r) {
      withP(pl, () => hurtP(d, 'skill', damageType));
    }
  }
}
function blockedAt(x, z, ox, oz, r, self) {
  const chk = (bx, bz, q) => {
    const dn = (x - bx) ** 2 + (z - bz) ** 2;
    return dn < q * q && dn < (ox - bx) ** 2 + (oz - bz) ** 2;
  };
  if (self && (self.brPassT > 0 || (self.g && classPhasing(self)))) {
    return null;
  }
  if (state == 'play') {
    for (const pl of PL) {
      if (pl === self || pl.down || pl.inv > 0 || pl.brPassT > 0 || airborne(pl) || classPhasing(pl)) {
        continue;
      }
      if (chk(pl.p.x, pl.p.z, r + PCR - 0.02)) {
        return pl.p;
      }
    }
  }
  // Only empowered totems block the way; units walk through regular ones (arena proxies, see totProxy).
  for (const o of E) {
    if (o === self || o.skel || o.dead || o.ls == 2 || (o.tot && !o.tot.em) || (o.pl && o.pl.brPassT > 0)) {
      continue;
    }
    const op = o.g.position;
    if (Math.abs(x - op.x) > r + o.cr || Math.abs(z - op.z) > r + o.cr) {
      continue;
    }
    if (chk(op.x, op.z, r + o.cr - 0.02)) {
      return op;
    }
  }
  return null;
}
function tryMove(self, p, r, mx, mz) {
  const b = blockedAt(p.x + mx, p.z + mz, p.x, p.z, r, self);
  if (!b) {
    p.x += mx;
    p.z += mz;
    return true;
  }
  let ux = p.x - b.x,
    uz = p.z - b.z;
  const l = Math.hypot(ux, uz) || 1;
  ux /= l;
  uz /= l;
  const dot = mx * ux + mz * uz,
    m = Math.hypot(mx, mz);
  if (dot < 0) {
    const sx = mx - ux * dot,
      sz = mz - uz * dot;
    if (Math.hypot(sx, sz) > m * 0.3 && !blockedAt(p.x + sx, p.z + sz, p.x, p.z, r, self)) {
      p.x += sx;
      p.z += sz;
      return true;
    }
  }
  if (self && self.inp && !self.bot) {
    return false;
  }
  const tc = -mx * uz + mz * ux,
    s = tc > m * 0.05 ? 1 : tc < -m * 0.05 ? -1 : (self && self.side) || 1,
    tx = -uz * s * m * 0.8,
    tz = ux * s * m * 0.8;
  if (!blockedAt(p.x + tx, p.z + tz, p.x, p.z, r, self)) {
    p.x += tx;
    p.z += tz;
    return true;
  }
  return false;
}
