// Status effects on units (monsters and a player's arena proxy). Classes register theirs with defStatus; the engine
// loops them (init, reset, tick, slow, cleanse) and never names a class.
//   fields      {name: default}: status fields on the unit, restored on reset
//   timers      fields counted down every frame (> 0 = active)
//   tick(e,dt)  extra per-frame work (DoT, expiry...)
//   holds       timer fields a cleanse removes (see clearHolds); onClear(e): extra clean-up on cleanse
//   purge(e)    removes the class's other harmful effects when a unit is purged (see purgeDebuffs)
//   slow(e)     movement multiplier while active, or null (strongest wins); override: replaces generic slows
//   mul(e)      multiplier on top of the strongest slow (stacking slows); pvp: only for a player's arena proxy
const STATUS = [];
function defStatus(s) {
  STATUS.push(s);
}
// Multipliers on the healing and new shields a player receives; classes register theirs with defSustain.
const SUSTAIN_MODS = [];
function defSustain(mod) {
  SUSTAIN_MODS.push(mod);
}
// Total multiplier on the healing and shields player pl receives right now.
function sustainMult(pl) {
  let total = 1;
  for (const mod of SUSTAIN_MODS) {
    total *= mod(pl);
  }
  return total;
}
// Field defaults of every status, for a fresh arena proxy.
function statusDefaults() {
  const o = {};
  for (const s of STATUS) {
    Object.assign(o, s.fields);
  }
  return o;
}
// Wipes every class status of e.
function statusReset(e) {
  for (const s of STATUS) {
    Object.assign(e, s.fields);
  }
}
function statusTick(e, dt) {
  for (const s of STATUS) {
    if (s.timers) {
      for (const k of s.timers) {
        if (e[k] > 0) {
          e[k] -= dt;
        }
      }
    }
    if (s.tick) {
      s.tick(e, dt);
    }
  }
}
// Movement multiplier of e from all its slows (generic ones included).
function moveSlow(e) {
  let g = e.slow2 > 0 ? CHARACTER.slowMedium : e.slow > 0 ? CHARACTER.slowLight : 1,
    k = 1,
    m = 1;
  for (const s of STATUS) {
    if (s.slow) {
      const f = s.slow(e);
      if (f != null) {
        if (s.override) {
          g = f;
        } else {
          k = Math.min(k, f);
        }
      }
    }
    if (s.mul && (e.pvp || !s.pvp)) {
      m *= s.mul(e);
    }
  }
  return Math.min(g, k) * m;
}
// Class modifiers of the slows a player suffers: fn(pl, factor) -> factor, where factor is the movement multiplier (< 1 = slowed).
const SLOW_RESISTS = [];
function defSlowResist(resist) {
  SLOW_RESISTS.push(resist);
}
// Movement multiplier player pl really moves at, once every class slow modifier has changed `factor`.
function slowResisted(pl, factor) {
  let resisted = factor;
  for (const resist of SLOW_RESISTS) {
    resisted = resist(pl, resisted);
  }
  return resisted;
}
// Whether anything is slowing e right now.
function isSlowed(e) {
  if (e.slow > 0 || e.slow2 > 0) {
    return true;
  }
  for (const s of STATUS) {
    if (s.holds) {
      for (const k of s.holds) {
        if (e[k] > 0) {
          return true;
        }
      }
    }
  }
  return false;
}
// A cleanse: breaks every root (unless roots is false) and removes every slow (unless slows is false) on a unit; true if there was any.
function clearHolds(e, roots = true, slows = true) {
  let had = false;
  if (roots && e._rt > 0) {
    had = true;
    e._rt = 0;
    for (const r of ROOTS) {
      if (r.e === e) {
        r.t = 0;
      }
    }
  }
  if (!slows) {
    return had;
  }
  for (const k of ['slow', 'slow2']) {
    if (e[k] > 0) {
      had = true;
    }
    e[k] = 0;
  }
  for (const s of STATUS) {
    if (s.holds) {
      for (const k of s.holds) {
        if (e[k] > 0) {
          had = true;
        }
        e[k] = 0;
      }
    }
    if (s.onClear) {
      s.onClear(e);
    }
  }
  return had;
}
// Removes every debuff on player pl's arena proxy; true if it had any control effect or slow.
function purgeDebuffs(pl) {
  const proxy = pl.pvpE;
  if (!proxy) {
    return false;
  }
  const hadHold = clearHolds(proxy);
  const hadControl = proxy._st > 0 || proxy._fear > 0 || proxy._sil > 0;
  proxy._st = 0;
  proxy._dz = 0;
  proxy.dots = [];
  proxy.pz = [];
  proxy.pa = 0;
  proxy.tpa = null;
  for (const status of STATUS) {
    if (status.purge) {
      status.purge(proxy);
    }
  }
  return hadHold || hadControl;
}
