// Attribute points: strength (str), agility (agi), intelligence (int); per-point gains are in ATTR_PER (orc_stats.js).
const ATTR_KEYS = Object.keys(ATTR_PER);
// Copy of m with the derived stats its attribute points add.
function withAttrs(m) {
  if (!m) {
    return m;
  }
  const o = { ...m };
  for (const a of ATTR_KEYS) {
    if (m[a]) {
      for (const k in ATTR_PER[a]) {
        o[k] = (o[k] || 0) + m[a] * ATTR_PER[a][k];
      }
    }
  }
  return o;
}
// Adds (k=1) or removes (k=-1) the stats of m on a player; every stat source goes through here.
// Rounds to 4 decimals so float error doesn't accumulate when buying/selling.
function addMods(pl, m, k = 1) {
  if (!m) {
    return;
  }
  const d = withAttrs(m);
  for (const a of MOD_KEYS) {
    if (d[a]) {
      pl[a] = Math.round(((pl[a] || 0) + k * d[a]) * 1e4) / 1e4;
    }
  }
  pl.hp = Math.min(pl.max, pl.hp + ((k > 0 && d.max) || 0));
  pl.mp = Math.min(pl.mmp, pl.mp + ((k > 0 && d.mmp) || 0));
}
