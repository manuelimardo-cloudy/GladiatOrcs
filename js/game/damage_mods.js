// Class modifiers on damage and speed: classes register them and the engine multiplies them, never naming a class.
//   defDamage({out(A,e,q), objects, in(pl,kind), vamp(pl), basicMana(pl), onHurt(pl,kind), hitCap(pl)})
//     out     damage multiplier of attacker A vs target e (q = DoT tick); objects:true also applies it to totems/skeletons
//     in      multiplier on the damage player pl receives (kind: 'melee' | 'proj' | 'dot')
//     vamp    share of the damage dealt that heals the attacker
//     basicMana  share of the basic-attack damage dealt to an enemy orc that returns as mana
//     onHurt  runs when the player takes a hit
//     hitCap  largest share of pl's max health a single hit can take (Infinity = no cap)
//   defSpeed((pl, headingX, headingZ) => multiplier)  movement speed multiplier of pl moving along that unit vector
//   defAttackSpeed(pl => multiplier)  attack speed multiplier of player pl
//   defCcResist(pl => share)  share of the duration of stuns, roots, fears and silences that player pl shrugs off
//   defRegen({label(), hp(pl), mp(pl)})  extra health / mana per second shown in the regen breakdown (the class applies it)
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
// Total multiplier of A's damage on e from every class modifier.
function outMult(A, e, q, object = false) {
  let k = 1;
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
// Health the acting player loses to one hit of the given damage, after the tightest class cap.
const capHit = (damage) => {
  let share = Infinity;
  for (const mod of DMG_MODS) {
    if (mod.hitCap) {
      share = Math.min(share, mod.hitCap(P));
    }
  }
  return Math.min(damage, P.max * share);
};
// Share of the damage dealt that heals pl through its class.
const vampOf = (pl) => {
  let v = 0;
  for (const m of DMG_MODS) {
    if (m.vamp) {
      v += m.vamp(pl);
    }
  }
  return v;
};
// Share of pl's basic-attack damage on enemy orcs that returns as mana through its class.
const basicManaOf = (pl) => {
  let share = 0;
  for (const mod of DMG_MODS) {
    if (mod.basicMana) {
      share += mod.basicMana(pl);
    }
  }
  return share;
};
const attackSpeedMult = (pl) => {
  let k = 1;
  for (const f of ATK_MODS) {
    k *= f(pl);
  }
  return k;
};
const CC_RESISTS = [],
  REGEN_MODS = [];
const defCcResist = (resist) => {
  CC_RESISTS.push(resist);
};
const defRegen = (regen) => {
  REGEN_MODS.push(regen);
};
// Multiplier on the duration of a crowd control landing on player pl; every resistance stacks multiplicatively.
const ccDurationMult = (pl) => {
  let multiplier = 1;
  for (const resist of CC_RESISTS) {
    multiplier *= 1 - Math.min(1, resist(pl));
  }
  return multiplier;
};
// [source label, amount per second] rows of every class regen for pl; key is 'hp' or 'mp'.
const classRegenParts = (pl, key) => REGEN_MODS.filter((regen) => regen[key]).map((regen) => [regen.label(), regen[key](pl)]);
// Total movement speed multiplier of pl moving along the unit vector (headingX, headingZ).
const moveMult = (pl, headingX, headingZ) => {
  let total = 1;
  for (const speedMod of SPEED_MODS) {
    total *= speedMod(pl, headingX, headingZ);
  }
  return total;
};
