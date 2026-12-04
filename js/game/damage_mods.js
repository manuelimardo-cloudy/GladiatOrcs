// Class modifiers on damage and speed: classes register them and the engine multiplies them, never naming a class.
//   defDamage({out(A,e,q), objects, in(pl,kind), vamp(pl), onHurt(pl,kind)})
//     out     damage multiplier of attacker A vs target e (q = DoT tick); objects:true also applies it to totems/skeletons
//     in      multiplier on the damage player pl receives (kind: 'melee' | 'proj' | 'dot')
//     vamp    share of the damage dealt that heals the attacker (added to the weapon's own vampirism)
//     onHurt  runs when the player takes a hit
//   defSpeed(pl => multiplier)  movement speed multiplier of player pl
//   defAttackSpeed(pl => multiplier)  attack speed multiplier of player pl
const DMG_MODS = [],
  SPEED_MODS = [],
  ATK_MODS = [];
const defDamage = (m) => {
    DMG_MODS.push(m);
  },
  defSpeed = (f) => {
    SPEED_MODS.push(f);
  },
  defAttackSpeed = (f) => {
    ATK_MODS.push(f);
  };
// Total multiplier of A's damage on e: the banner aura plus every class modifier.
function outMult(A, e, q, object = false) {
  let k = 1 + auraVal(A, 'banner');
  for (const m of DMG_MODS) {
    if (m.out && (!object || m.objects)) {
      k *= m.out(A, e, q);
    }
  }
  return k;
}
const inMult = (kind) => {
  let k = 1;
  for (const m of DMG_MODS) {
    if (m.in) {
      k *= m.in(P, kind);
    }
  }
  return k;
};
const onHurtMods = (kind) => {
  for (const m of DMG_MODS) {
    if (m.onHurt) {
      m.onHurt(P, kind);
    }
  }
};
// Share of the damage dealt that heals pl: the weapon's vampirism plus whatever its class adds.
const vampOf = (pl) => {
  let v = WPN[pl.w].vamp || 0;
  for (const m of DMG_MODS) {
    if (m.vamp) {
      v += m.vamp(pl);
    }
  }
  return v;
};
const attackSpeedMult = (pl) => {
  let k = 1;
  for (const f of ATK_MODS) {
    k *= f(pl);
  }
  return k;
};
const moveMult = (pl) => {
  let k = 1;
  for (const f of SPEED_MODS) {
    k *= f(pl);
  }
  return k;
};
