defClassBalance('hammer', {
  wire: 8,
  kind: {},
  difficulty: 'hard',
  stats: ['Two-Handed Hammer',
    0.98144, // hits per second
    140, // melee arc
    3.1, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    610, // health
    400, // mana
    49.5, // health per level
    40, // mana per level
    23, // AD per level
    100, // AD
    5.05, // health regen
    6, // mana regen
    1.76, // health regen per level
    1.35, // mana regen per level
    35, // armor
    25, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Electric Stomp',
      [9, 8.4, 7.7, 7.2, 6.5], // cooldown
      [85, 100, 110, 125, 140], // mana cost
    ],
    ['Mace Strike',
      [5, 4.8, 4.5, 4.2, 4], // cooldown
      [60, 70, 80, 85, 100], // mana cost
    ],
    ['Rupture',
      [14, 12.9, 11.8, 10.6, 9.1], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
  ],
});

const HAMMER = {
  passive: { damage: 12 },
  stomp: { r: 3.5, stun: 1.9, damage: [115, 125, 135, 150, 160], ap: 0.5 },
  mace: { arc: 180, r: 4, damage: [100, 115, 135, 150, 180], ap: 0.9, slow: 0.4, dur: 2, knockback: 7, stunWall: 2.2,
    ms: [0.20, 0.25, 0.30, 0.35, 0.40], msDur: [1.3, 1.4, 1.5, 1.6, 1.7] },
  rupture: { len: [7, 9, 11, 13, 15], r: 1.2, damage: [88, 110, 143, 176, 220], ap: 0.9, wall: 3, from: 1.1, thick: 0.45, stun: 0.15, ms: 0.1, msDur: 2,
    breakMs: [0.20, 0.25, 0.30, 0.35, 0.40], breakMsDur: [1.3, 1.4, 1.5, 1.6, 1.7], breakStacks: 2 },
};
defBalance('HAMMER', HAMMER);
