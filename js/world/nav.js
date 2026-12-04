// Navigation grid and flow fields for enemy pathing.
const GN = 128,
  GO = 64,
  GN2 = GN * GN,
  INF = 0x3fffffff,
  GB = new Uint8Array(GN2),
  GC = new Float32Array(GN2),
  FD = new Int32Array(GN2).fill(INF),
  FDB = new Int32Array(GN2).fill(INF),
  HK = new Int32Array(GN2 * 9),
  HV = new Int32Array(GN2 * 9),
  BIGR = 1.05,
  BIGC = 2.5,
  HOLDC = 4;
let ftT = 0;
const cellOf = (x, z) => {
  const i = Math.floor(x + GO),
    j = Math.floor(z + GO);
  return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i;
};
function gridCell(i, j) {
  const x = i - GO + 0.5,
    z = j - GO + 0.5;
  GB[j * GN + i] =
    Math.hypot(x, z) > AR - 1.2 ||
    touches(OB, x, z, (o) => o.r + 0.35) ||
    touches(WL, x, z, (o) => o.r + 0.3) ||
    touches(WT, x, z, (o) => o.r * 0.6 + 0.6)
      ? 1
      : 0;
}
function buildGrid() {
  for (let j = 0; j < GN; j++) {
    for (let i = 0; i < GN; i++) {
      gridCell(i, j);
    }
  }
  clearance();
}
// Recomputes only the cells around the given obstacles and forces new flow fields.
function patchGrid(list) {
  for (const o of list) {
    const q = o.r + 1,
      at = (v) => Math.max(0, Math.min(GN - 1, Math.floor(v + GO)));
    for (let j = at(o.z - q); j <= at(o.z + q); j++) {
      for (let i = at(o.x - q); i <= at(o.x + q); i++) {
        gridCell(i, j);
      }
    }
  }
  clearance();
  flowKey = null;
}
function clearance() {
  const Q2 = 1.4142;
  for (let c = 0; c < GN2; c++) {
    GC[c] = GB[c] ? 0 : 1e9;
  }
  for (let j = 0; j < GN; j++) {
    for (let i = 0; i < GN; i++) {
      const c = j * GN + i;
      let v = GC[c];
      if (!v) {
        continue;
      }
      if (i > 0) {
        v = Math.min(v, GC[c - 1] + 1);
      }
      if (j > 0) {
        v = Math.min(v, GC[c - GN] + 1);
        if (i > 0) {
          v = Math.min(v, GC[c - GN - 1] + Q2);
        }
        if (i < GN - 1) {
          v = Math.min(v, GC[c - GN + 1] + Q2);
        }
      }
      GC[c] = v;
    }
  }
  for (let j = GN - 1; j >= 0; j--) {
    for (let i = GN - 1; i >= 0; i--) {
      const c = j * GN + i;
      let v = GC[c];
      if (!v) {
        continue;
      }
      if (i < GN - 1) {
        v = Math.min(v, GC[c + 1] + 1);
      }
      if (j < GN - 1) {
        v = Math.min(v, GC[c + GN] + 1);
        if (i < GN - 1) {
          v = Math.min(v, GC[c + GN + 1] + Q2);
        }
        if (i > 0) {
          v = Math.min(v, GC[c + GN - 1] + Q2);
        }
      }
      GC[c] = v;
    }
  }
}
function field(D, src, minC = 0, sv = null) {
  D.fill(INF);
  let n = 0;
  const push = (k, v) => {
    let i = n++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (HK[p] <= k) {
        break;
      }
      HK[i] = HK[p];
      HV[i] = HV[p];
      i = p;
    }
    HK[i] = k;
    HV[i] = v;
  };
  for (const s of src) {
    const v = sv ? sv[s] * 3 : 0;
    if (v < D[s]) {
      D[s] = v;
      push(v, s);
    }
  }
  while (n) {
    const k = HK[0],
      c = HV[0];
    n--;
    if (n) {
      const lk = HK[n],
        lv = HV[n];
      let i = 0;
      for (;;) {
        let l = 2 * i + 1;
        if (l >= n) {
          break;
        }
        if (l + 1 < n && HK[l + 1] < HK[l]) {
          l++;
        }
        if (HK[l] >= lk) {
          break;
        }
        HK[i] = HK[l];
        HV[i] = HV[l];
        i = l;
      }
      HK[i] = lk;
      HV[i] = lv;
    }
    if (k > D[c]) {
      continue;
    }
    const ci = c % GN,
      cj = (c / GN) | 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) {
          continue;
        }
        const ni = ci + di,
          nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) {
          continue;
        }
        const m = nj * GN + ni;
        if (GB[m] || GC[m] < minC) {
          continue;
        }
        if (di && dj && (GB[cj * GN + ni] || GB[nj * GN + ci])) {
          continue;
        }
        const g = GC[m],
          nk = k + (di && dj ? 14 : 10) + (g < 1.5 ? 14 : g < 2.5 ? 4 : 0);
        if (nk < D[m]) {
          D[m] = nk;
          push(nk, m);
        }
      }
    }
  }
}
let flowKey = null,
  bigDirty = true;
function flow() {
  const s = [];
  for (const pl of PL) {
    if (pl.down) {
      continue;
    }
    const c = cellOf(pl.p.x, pl.p.z);
    if (c >= 0) {
      s.push(c);
    }
  }
  const k = s.join();
  if (k === flowKey) {
    return;
  }
  flowKey = k;
  field(FD, s);
  bigDirty = true;
}
function bigField() {
  if (bigDirty) {
    bigDirty = false;
    const hs = [];
    for (let c = 0; c < GN2; c++) {
      if (GC[c] >= HOLDC && FD[c] < INF) {
        hs.push(c);
      }
    }
    field(FDB, hs, BIGC, FD);
  }
  return FDB;
}
function navNeed(p, rad) {
  const c = cellOf(p.x, p.z);
  return c < 0 ? 0 : Math.min(rad - 0.25, GC[c]);
}
function navLOS(ax, az, bx, bz, need) {
  const dx = bx - ax,
    dz = bz - az,
    n = Math.ceil(Math.hypot(dx, dz) / 0.35);
  for (let k = 1; k <= n; k++) {
    const c = cellOf(ax + (dx * k) / n, az + (dz * k) / n);
    if (c < 0 || GB[c] || GC[c] < need) {
      return false;
    }
  }
  return true;
}
function pathDir(D, p, rad, minC = 0) {
  const c0 = cellOf(p.x, p.z);
  if (c0 < 0) {
    return null;
  }
  const need = navNeed(p, rad);
  let cur = c0,
    cd = D[c0],
    best = -1;
  for (let s = 0; s < 10; s++) {
    let nb = -1,
      nd = cd;
    const ci = cur % GN,
      cj = (cur / GN) | 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) {
          continue;
        }
        const ni = ci + di,
          nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) {
          continue;
        }
        const m = nj * GN + ni;
        if (minC && GC[m] < minC && GC[m] <= GC[cur]) {
          continue;
        }
        if (D[m] < nd) {
          nd = D[m];
          nb = m;
        }
      }
    }
    if (nb < 0) {
      break;
    }
    cur = nb;
    cd = nd;
    if (best < 0 || navLOS(p.x, p.z, (cur % GN) - GO + 0.5, ((cur / GN) | 0) - GO + 0.5, need)) {
      best = cur;
    } else {
      break;
    }
  }
  if (best < 0) {
    return null;
  }
  const tx = (best % GN) - GO + 0.5,
    tz = ((best / GN) | 0) - GO + 0.5,
    dx = tx - p.x,
    dz = tz - p.z,
    l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l, d: D[c0] >= INF ? 99 : D[c0] / 10, tx, tz };
}
// Enemy steering toward (tx,tz). The costly part (line of sight + flow-field walk) runs every ~.1-.16 s per enemy,
// staggered; in between it keeps the cached waypoint. Returns null (go straight), NAV_HOLD (wait) or a unit direction.
const NAV_HOLD = { x: 0, z: 0 },
  _nd = { x: 0, z: 0 };
function navDir(e, p, tx, tz, d, dt) {
  if (d <= 2.5) {
    e.nvT = 0;
    e.nv = null;
    return null;
  }
  let w = e.nv;
  e.nvT = (e.nvT || 0) - dt;
  if (e.nvT <= 0 || (w && w !== NAV_HOLD && Math.hypot(w.tx - p.x, w.tz - p.z) < 0.35)) {
    e.nvT = 0.1 + Math.random() * 0.06;
    w = null;
    if (d > 20 || !navLOS(p.x, p.z, tx, tz, navNeed(p, e.cr))) {
      let f;
      if (e.cr > BIGR) {
        f = pathDir(bigField(), p, e.cr) || backOff(p, BIGC);
        if (!f) {
          w = NAV_HOLD;
        }
      } else {
        f = pathDir(FD, p, e.cr);
      }
      if (f && f.d > 2) {
        w = f.tx != null ? f : { tx: p.x + f.x, tz: p.z + f.z, once: 1 };
      }
    }
    e.nv = w;
  }
  if (!w || w === NAV_HOLD) {
    return w;
  }
  if (w.once) {
    e.nv = null;
    e.nvT = 0;
  }
  const dx = w.tx - p.x,
    dz = w.tz - p.z,
    l = Math.hypot(dx, dz) || 1;
  _nd.x = dx / l;
  _nd.z = dz / l;
  return _nd;
}
function backOff(p, minC) {
  const c0 = cellOf(p.x, p.z);
  if (c0 < 0 || GC[c0] >= minC) {
    return null;
  }
  let b = -1,
    bg = GC[c0];
  const ci = c0 % GN,
    cj = (c0 / GN) | 0;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const ni = ci + di,
        nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) {
        continue;
      }
      const m = nj * GN + ni;
      if (GC[m] > bg) {
        bg = GC[m];
        b = m;
      }
    }
  }
  if (b < 0) {
    return null;
  }
  const dx = (b % GN) - GO + 0.5 - p.x,
    dz = ((b / GN) | 0) - GO + 0.5 - p.z,
    l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l, d: 99 };
}
function avoid(self, p, r, ux, uz, side, maxD, skip) {
  let ax = 0,
    az = 0;
  const one = (q, qr) => {
    const dx = q.x - p.x,
      dz = q.z - p.z;
    if (Math.abs(dx) > 4 || Math.abs(dz) > 4) {
      return;
    }
    const d = Math.hypot(dx, dz) || 0.01;
    if (d > maxD) {
      return;
    }
    const gap = d - r - qr;
    if (gap > 1.6) {
      return;
    }
    const ah = (dx * ux + dz * uz) / d;
    if (ah < 0.3) {
      return;
    }
    const w = ah * Math.min(1, 1 - gap / 1.6),
      c = ux * dz - uz * dx,
      s = c > 0.08 ? -1 : c < -0.08 ? 1 : side;
    ax -= uz * s * w;
    az += ux * s * w;
  };
  for (const o of E) {
    if (o !== self && !o.dead && o.ls != 2 && o !== skip) {
      one(o.g.position, o.cr);
    }
  }
  for (const pl of PL) {
    if (pl !== self && !pl.down && pl !== skip) {
      one(pl.p, PCR);
    }
  }
  if (!ax && !az) {
    return { x: ux, z: uz };
  }
  const vx = ux + ax * 1.2,
    vz = uz + az * 1.2,
    l = Math.hypot(vx, vz) || 1;
  return { x: vx / l, z: vz / l };
}
function stuckDir(o, p, dt, ux, uz, spd) {
  if (T - (o.stL || 0) > 0.2) {
    o.stT = 0;
    o.stX = p.x;
    o.stZ = p.z;
  }
  o.stL = T;
  if (!(o.unT > 0)) {
    o.stT += dt;
    if (o.stT >= 0.45) {
      if (Math.hypot(p.x - o.stX, p.z - o.stZ) < spd * o.stT * 0.25) {
        o.unT = 0.6;
        o.side = -(o.side || 1);
      }
      o.stT = 0;
      o.stX = p.x;
      o.stZ = p.z;
    }
    return { x: ux, z: uz };
  }
  o.unT -= dt;
  const s = o.side,
    vx = ux * 0.4 - uz * s,
    vz = uz * 0.4 + ux * s,
    l = Math.hypot(vx, vz) || 1;
  return { x: vx / l, z: vz / l };
}
