// Minimap.
const MMC = $('mm'),
  MMX = MMC.getContext('2d'),
  MMS = document.createElement('canvas');
MMS.width = MMS.height = 170;
function mmP(x, z) {
  const s = 81 / AR;
  return [85 + (x - z) * 0.7071 * s, 85 + (x + z) * 0.7071 * s];
}
function mmBuild() {
  const g = MMS.getContext('2d'),
    s = 81 / AR;
  g.clearRect(0, 0, 170, 170);
  g.fillStyle = '#6b5434';
  g.beginPath();
  g.arc(85, 85, 81, 0, PI * 2);
  g.fill();
  const dot = (x, z, r, c) => {
    const [a, b] = mmP(x, z);
    g.fillStyle = c;
    g.beginPath();
    g.arc(a, b, Math.max(1, r * s), 0, PI * 2);
    g.fill();
  };
  for (const o of WT) {
    dot(o.x, o.z, o.r, '#3d6272');
  }
  for (const o of WL) {
    dot(o.x, o.z, o.r, '#d8b878');
  }
  for (const o of OB) {
    dot(o.x, o.z, o.r, '#a8a296');
  }
  g.fillStyle = '#ff5a2a';
  for (const [gx, gz] of GATES) {
    const [a, b] = mmP(gx, gz);
    g.fillRect(a - 4, b - 4, 8, 8);
  }
}
function mmDraw() {
  if (state != 'play') {
    MMC.style.display = 'none';
    return;
  }
  MMC.style.display = 'block';
  const g = MMX,
    s = 81 / AR;
  g.clearRect(0, 0, 170, 170);
  g.drawImage(MMS, 0, 0);
  for (const e of E) {
    if (e.dead || e.pvp) {
      continue;
    }
    const [a, b] = mmP(e.g.position.x, e.g.position.z);
    g.fillStyle = e.t.crate ? '#e0b060' : '#ff3a2a';
    g.beginPath();
    g.arc(a, b, Math.max(1.8, e.cr * s), 0, PI * 2);
    g.fill();
  }
  const [a, b] = mmP(P.p.x, P.p.z),
    ry = P.g.rotation.y,
    fx = Math.sin(ry),
    fz = Math.cos(ry),
    u = (fx - fz) * 0.7071,
    v = (fx + fz) * 0.7071;
  for (const pl of PL) {
    if (pl === LP || pl.gone || stlHidden(pl)) {
      continue;
    }
    const [qa, qb] = mmP(pl.p.x, pl.p.z);
    g.fillStyle = pl.down ? '#ff9090' : ARENA.on ? '#' + teamCol(pl.team).toString(16).padStart(6, '0') : '#40a0ff';
    g.beginPath();
    g.arc(qa, qb, 3.4, 0, PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,.35)';
  const w = ((cam.right - cam.left) / 2) * s,
    h = ((cam.top - cam.bottom) / 2) * s * 1.7;
  g.strokeRect(a - w, b - h, w * 2, h * 2);
  g.fillStyle = '#40ff60';
  g.beginPath();
  g.moveTo(a + u * 7, b + v * 7);
  g.lineTo(a - u * 3 - v * 4, b - v * 3 + u * 4);
  g.lineTo(a - u * 3 + v * 4, b - v * 3 - u * 4);
  g.closePath();
  g.fill();
}
function ptFree(x, z, r) {
  const q = (o) => o.r + r;
  return (
    Math.hypot(x, z) < AR - 2 - r &&
    ![OB, WT, WL].some((l) => touches(l, x, z, q)) &&
    !AVO.some((a) => Math.hypot(x - a[0], z - a[1]) < a[2])
  );
}
