// Point-based waves; the numbers live in constants/mob_stats.js, this file validates and applies them.
const balError = (m) => {
  if (typeof gameError == 'function') {
    gameError('constants/mob_stats.js: ' + m);
  } else {
    console.error('constants/mob_stats.js: ' + m);
  }
};

// Fallbacks used if a value in constants/mob_stats.js (GENERAL) is missing or mistyped.
const BAL = {
  pointsBase: 140, // wave 1 points
  growth: 0.12, // extra points per wave
  variation: 0.08, // random +/- share of the wave points
  extraPerPlayer: 0.6, // extra points per additional player (bots included)
  distanceCap: 35, // max % of the budget for archers + dart throwers
  healthPerWave: 0.27, // enemy health per wave
  damagePerWave: 0.135, // enemy damage per wave
  healthBoxPerWave: 0.18, // crate health per wave
  healthPerHumanExtra: 0.25, // enemy health per additional human
  damagePerHumanExtra: 0.15, // enemy damage per additional human
  abilitiesPerHumanExtra: 0.1, // enemy ability rate per additional human
  secondsBetweenEnemies: 0.45, // gate spawn interval
  maxEnemiesAlive: 70, // alive-enemy cap
  ptsPerCoin: 5, // enemy points per coin dropped
};
if (typeof GENERAL == 'undefined') {
  balError('could not read GENERAL; using the default values');
} else {
  for (const [k, v] of Object.entries(GENERAL)) {
    if (!(k in BAL)) {
      balError('GENERAL: unknown option "' + k + '"');
    } else if (!Number.isFinite(v) || v < 0 || (k == 'ptsPerCoin' && !v)) {
      balError('GENERAL: invalid value for "' + k + '"');
    } else {
      BAL[k] = v;
    }
  }
}

// Enemy rows by TY index. Valid rows also overwrite the stats in TY.
const FOES = new Map();
if (typeof ENEMIES == 'undefined') {
  balError('could not read the ENEMIES table');
} else {
  for (const row of ENEMIES) {
    const [name, pts, weight, maxCopies, fromWave, hp, dmg, sp, xp] = row,
      i = TY.findIndex((t) => !t.crate && t.n == name);
    if (i < 0) {
      balError('ENEMIES: unknown enemy "' + name + '"');
      continue;
    }
    if (row.length != 9 || !row.slice(1).every((v) => Number.isFinite(v) && v >= 0) || !pts || !hp) {
      balError('ENEMIES: check the numbers in row "' + name + '"');
      continue;
    }
    FOES.set(i, { pts, weight, maxCopies, fromWave });
    Object.assign(TY[i], { hp, dmg, sp, xp });
  }
}
// Without a usable table every enemy stays playable.
if (!FOES.size) {
  TY.forEach((t, i) => {
    if (!t.crate) {
      FOES.set(i, { pts: 10, weight: 1, maxCopies: 100, fromWave: 1 });
    }
  });
}

let ROUNDS = [];
if (typeof WAVES != 'undefined') {
  WAVES.forEach((row, i) => {
    const [, mult, types] = row;
    const ok = row.length == 3 && mult > 0 && types >= 1;
    if (!ok) {
      balError('WAVES: check row ' + (i + 1));
    }
    ROUNDS.push(ok ? { mult, types } : { mult: 1, types: 3 });
  });
}
if (!ROUNDS.length) {
  balError('could not read the WAVES table');
  ROUNDS = Array.from({ length: 16 }, () => ({ mult: 1, types: 3 }));
}
const TOTAL_WAVES = ROUNDS.length;

// Dev menu: TY index that makes up the whole first wave.
let DIFF_FORCE = null;

const waveRow = (n) => ROUNDS[Math.min(n, TOTAL_WAVES) - 1];
function waveBudget(n, players = 1, rand = Math.random) {
  return Math.round(
    BAL.pointsBase *
      (1 + BAL.growth * (n - 1)) *
      waveRow(n).mult *
      (1 + BAL.extraPerPlayer * (players - 1)) *
      (1 + BAL.variation * (rand() * 2 - 1))
  );
}

function pickWeighted(ids, rand) {
  let r = rand() * ids.reduce((s, i) => s + FOES.get(i).weight, 0);
  for (const i of ids) {
    r -= FOES.get(i).weight;
    if (r < 0) {
      return i;
    }
  }
  return ids[ids.length - 1];
}

// Spends the wave budget on random enemies; returns TY indexes in spawn order (no scene changes).
function buildWave(n, players = 1, rand = Math.random) {
  const budget = waveBudget(n, players, rand),
    peak = waveRow(n).mult > 1,
    list = [],
    spent = new Map();
  let left = budget,
    ranged = 0;
  const buy = (i) => {
    const p = FOES.get(i).pts;
    list.push(i);
    left -= p;
    spent.set(i, (spent.get(i) || 0) + p);
    if (TY[i].rg) {
      ranged += p;
    }
  };
  if (n == 1 && DIFF_FORCE != null && FOES.has(DIFF_FORCE)) {
    do {
      buy(DIFF_FORCE);
    } while (left >= FOES.get(DIFF_FORCE).pts);
    return { list, budget, peak };
  }
  const pool = [...FOES.keys()].filter((i) => FOES.get(i).weight > 0 && FOES.get(i).fromWave <= n);
  if (!pool.length) {
    balError('no enemy can spawn in wave ' + n);
    return { list: [...FOES.keys()].slice(0, 1), budget, peak };
  }
  // One filler type (cap 100) first, so there is always melee and the budget gets spent.
  const fill = pool.filter((i) => FOES.get(i).maxCopies >= 100),
    chosen = [pickWeighted(fill.length ? fill : pool, rand)];
  while (chosen.length < waveRow(n).types) {
    const rest = pool.filter((i) => !chosen.includes(i));
    if (!rest.length) {
      break;
    }
    chosen.push(pickWeighted(rest, rand));
  }
  // The first unit of a type ignores its cap; the shared ranged cap lets only the first ranged unit through.
  const fits = (i) => {
    const f = FOES.get(i),
      s = spent.get(i) || 0;
    if (f.pts > left) {
      return false;
    }
    if (TY[i].rg && ranged && ranged + f.pts > (budget * BAL.distanceCap) / 100) {
      return false;
    }
    return !s || s + f.pts <= (budget * f.maxCopies) / 100;
  };
  for (const i of chosen) {
    if (fits(i)) {
      buy(i);
    }
  }
  for (let c = chosen.filter(fits); c.length; c = chosen.filter(fits)) {
    buy(pickWeighted(c, rand));
  }
  if (!list.length) {
    list.push(chosen[0]);
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0;
    [list[i], list[j]] = [list[j], list[i]];
  }
  return { list, budget, peak };
}

// "Goblin ×12 · Brute ×2", most numerous first.
function waveSummary(list) {
  const c = new Map();
  for (const i of list) {
    c.set(i, (c.get(i) || 0) + 1);
  }
  return [...c]
    .sort((a, b) => b[1] - a[1])
    .map(([i, k]) => mobName(TY[i]) + ' ×' + k)
    .join(' · ');
}

// Coins dropped by an enemy: pts / ptsPerCoin, with the fraction resolved by chance.
function coinsFor(ti) {
  const f = FOES.get(ti),
    v = f ? f.pts / BAL.ptsPerCoin : 1;
  return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0);
}

// Console balancing helper: previewWaves() or previewWaves(3) for three players.
function previewWaves(players = 1) {
  const force = DIFF_FORCE;
  DIFF_FORCE = null;
  console.table(
    ROUNDS.map((_, k) => {
      const w = buildWave(k + 1, players);
      return { wave: k + 1, peak: w.peak ? '⚠' : '', pts: w.budget, enemies: w.list.length, mix: waveSummary(w.list) };
    })
  );
  DIFF_FORCE = force;
}
