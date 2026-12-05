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
    53.5, // health per level
    40, // mana per level
    15.3, // AD per level
    58, // AD
    3.05, // health regen
    3.7, // mana regen
    1.3, // health regen per level
    0.4, // mana regen per level
    31, // armor
    23, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Electric Stomp',
      [9, 9, 7, 7, 5], // cooldown
      [100, 110, 125, 135, 150], // mana cost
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
  passive: { damage: 9, mana: 25, manaAp: 0.3 },
  stomp: { r: 3.5, stun: 2.3, damage: [67, 97, 140, 180, 220], ap: 0.6 },
  mace: { arc: 180, r: 3.9, damage: [38, 42.7, 78.3, 87, 110.4], ap: 1, slow: 0.35, dur: 1.8, knockback: 6.2, stunWall: 1.55, wallReward: 2,
    ms: [0.20, 0.25, 0.30, 0.35, 0.40], msDur: [1.3, 1.4, 1.5, 1.6, 1.7] },
  rupture: { len: [8, 8, 12, 12, 16], r: 0.9, damage: [51, 63.8, 82.9, 102.1, 127.6], ap: 0.9, wall: 3, from: 1.1, thick: 0.8, stun: 0.105, ms: 0.2, msDur: 2.5,
    breakMs: [0.20, 0.25, 0.30, 0.35, 0.40], breakMsDur: [1.3, 1.4, 1.5, 1.6, 1.7], breakStacks: 3 },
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
