// Adds (k=1) or removes (k=-1) the stats of m on a player; every stat source goes through here.
// Rounds to 4 decimals so float error doesn't accumulate when buying/selling.
function addMods(pl, m, k = 1) {
  if (!m) {
    return;
  }
  for (const key of MOD_KEYS) {
    if (m[key]) {
      pl[key] = Math.round(((pl[key] || 0) + k * m[key]) * 1e4) / 1e4;
    }
  }
  pl.hp = Math.min(pl.max, pl.hp + ((k > 0 && m.max) || 0));
  pl.mp = Math.min(pl.mmp, pl.mp + ((k > 0 && m.mmp) || 0));
}
