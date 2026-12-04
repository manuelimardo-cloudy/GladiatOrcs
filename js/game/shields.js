// Shields in the order damage takes them. Classes register with defShield; the engine loops the list, never naming a class.
//   get(pl)       points left                  take(pl,a)  remove a points
//   scale(pl,k)   multiply what is left by k   clear(pl)   drop it
//   order         absorption order (lower first)
//   timed         counts in tmpShield (everything but the permanent pool)
//   color, vfx    damage number colour and V_('absorb') kind
//   broke(pl)     runs when it was destroyed
const SHIELDS = [];
function defShield(s) {
  SHIELDS.push(s);
  SHIELDS.sort((a, b) => a.order - b.order);
}
// A shield kept as a number in pl[key].
const numShield = (key, o) => ({
  get: (pl) => (pl[key] > 0 ? pl[key] : 0),
  take: (pl, a) => {
    pl[key] -= a;
  },
  scale: (pl, k) => {
    if (pl[key] > 0) {
      pl[key] *= k;
    }
  },
  clear: (pl) => {
    pl[key] = 0;
  },
  timed: true,
  vfx: 0,
  ...o,
});
// A shield kept as pl[key].hp.
const hpShield = (key, o) => ({
  get: (pl) => (pl[key] && pl[key].hp > 0 ? pl[key].hp : 0),
  take: (pl, a) => {
    pl[key].hp -= a;
  },
  scale: (pl, k) => {
    if (pl[key] && pl[key].hp > 0) {
      pl[key].hp *= k;
    }
  },
  clear: (pl) => {
    if (pl[key]) {
      pl[key].hp = 0;
    }
  },
  timed: true,
  vfx: 0,
  ...o,
});
// Takes d points of damage off the shields of the acting player; returns what is left to hurt.
function absorbDamage(d) {
  for (const s of SHIELDS) {
    const h = s.get(P);
    if (h <= 0) {
      continue;
    }
    const a = Math.min(h, d);
    s.take(P, a);
    d -= a;
    tmOf(P).abs += a;
    V_('absorb', pid(), s.vfx);
    pop(P.p, Math.round(a), s.color);
    if (s.broke && s.get(P) <= 0) {
      s.broke(P);
    }
    if (d <= 0) {
      return 0;
    }
  }
  return d;
}
// The permanent pool (not a class shield).
defShield({
  order: 99,
  get: (pl) => (pl.sh > 0 ? pl.sh : 0),
  take: (pl, a) => {
    pl.sh -= a;
  },
  scale: (pl, k) => {
    if (pl.sh > 0) {
      pl.sh *= k;
    }
  },
  clear: (pl) => {
    pl.sh = 0;
  },
  timed: false,
  vfx: 1,
  color: '#6ab0ff',
});
