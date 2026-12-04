defClassBalance('hammer', {
  wire: 8,
  kind: {},
  difficulty: 'hard',
  stats: ['Two-Handed Hammer',
    0.98144, // hits per second
    150, // melee arc
    3, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.8, // arena damage mult
    600, // health
    450, // mana
    49.5, // health per level
    25, // mana per level
    22, // AD per level
    110, // AD
    0, // arena skill mult
    6.05, // health regen
    8, // mana regen
    1.76, // health regen per level
    1.25, // mana regen per level
    35, // armor
    35, // magic resist
    0, // ability power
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
  passive: { damage: 33 },
  stomp: { r: 3.6, stun: 1.9, damage: [165, 193, 220, 248, 275], ap: 2.5 },
  mace: { arc: 180, r: 4, damage: [220, 248, 275, 303, 330], ap: 3, slow: 0.4, dur: 2, knockback: 6.5, stunWall: 2.2,
    ms: [0.20, 0.25, 0.30, 0.35, 0.40], msDur: [1.3, 1.4, 1.5, 1.6, 1.7] },
  rupture: { len: [7, 9, 11, 13, 15], r: 1.5, damage: [88, 110, 143, 176, 220], ap: 2, wall: 3, from: 1.1, thick: 0.45, stun: 0.15, ms: 0.1, msDur: 2,
    breakMs: [0.20, 0.25, 0.30, 0.35, 0.40], breakMsDur: [1.3, 1.4, 1.5, 1.6, 1.7], breakStacks: 2 },
};
defBalance('HAMMER', HAMMER);
