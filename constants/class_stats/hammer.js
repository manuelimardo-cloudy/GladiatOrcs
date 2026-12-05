defClassBalance('hammer', {
  wire: 8,
  kind: {},
  difficulty: 'hard',
  stats: ['Two-Handed Hammer',
    1.03144, // hits per second
    140, // melee arc
    3.4, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    610, // health
    400, // mana
    93.5, // health per level
    40, // mana per level
    13.3, // AD per level
    58, // AD
    5.05, // health regen
    4, // mana regen
    1.76, // health regen per level
    0.8, // mana regen per level
    33, // armor
    23, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Electric Stomp',
      [9, 9, 7.5, 7.5, 5], // cooldown
      [85, 100, 125, 140, 165], // mana cost
    ],
    ['Mace Strike',
      [6, 6, 5, 5, 4], // cooldown
      [70, 80, 100, 110, 130], // mana cost
    ],
    ['Rupture',
      [14, 13, 12, 11, 10], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
  ],
});

const HAMMER = {
  passive: { damage: 6.96, mana: 15, manaAp: 0.1 },
  stomp: { r: 3.5, stun: 1.33, damage: [66.7, 72.5, 78.3, 87, 92.8], ap: 0.5 },
  mace: { arc: 180, r: 4, damage: [58, 66.7, 78.3, 87, 104.4], ap: 0.9, slow: 0.4, dur: 2, knockback: 7, stunWall: 1.54,
    ms: [0.20, 0.25, 0.30, 0.35, 0.40], msDur: [1.3, 1.4, 1.5, 1.6, 1.7] },
  rupture: { len: [7, 9, 11, 13, 15], r: 1.2, damage: [51, 63.8, 82.9, 102.1, 127.6], ap: 0.9, wall: 3, from: 1.1, thick: 0.45, stun: 0.105, ms: 0.1, msDur: 2,
    breakMs: [0.20, 0.25, 0.30, 0.35, 0.40], breakMsDur: [1.3, 1.4, 1.5, 1.6, 1.7], breakStacks: 2 },
};
defBalance('HAMMER', HAMMER);
const HAMMER_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AP', scaling: 'AD' },
  s1: { type: 'AP', scaling: 'AD' },
  s2: { type: 'AP', scaling: 'AD' },
  p: { supportScaling: 'AP' },
};
defBalance('HAMMER_DAMAGE', HAMMER_DAMAGE);
