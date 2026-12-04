defClassBalance('priest', {
  wire: 17,
  kind: { priest: 1 },
  difficulty: 'expert',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Priest Staff',             1.112,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.40,   70,  115,    9,       11,      3,       24,       0,   1.2,     1.55,    0.21,         0.25 ],
  abilities: [
    ['Holy Orb',                  [11, 10, 9, 8, 7],          [18, 20, 23, 26, 29]        ],
    ['Power Shield',              [8.5, 8, 7.5, 7, 6.5],       [18, 20, 23, 26, 29]       ],
    ['Holy Novas',                [8.5, 8, 7.5, 7, 6.5],        [18, 20, 23, 26, 29]       ],
  ],
});

const PRIEST = {
  basic: { sp: 28, range: 14, radius: 0.45, dm: 1, mp: 0.006, window: 5, slow: 0.3, slowDur: 2.5 },
  passive: { mark: 10, weaken: 0.15, speed: 0.05, speedLv: 0.01, max: 3, dur: 10, manaRegen: 0.3, manaRegenLv: 0.01 },
  charge: { max: 0.9, vel: 0.85 },
  orb: { sp: 13, range: 14, radius: 0.9, bounces: [2, 3, 4, 5, 6], bounceRadius: 8,
    damage: [10, 15, 25, 30, 35], ap: 0.35, damageMax: [40, 50, 60, 70, 80], apMax: 0.75,
    bounce: [5, 10, 15, 20, 25], bounceMax: [20, 25, 30, 35, 40], apBounce: 0.45 },
  shield: { dur: 9, shield: [20, 25, 30, 35, 40], ap: 0.35, shieldMax: [63, 73, 83, 93, 103], apMax: 0.65, brokeCdCut: 0.5 },
  nova: { range: [10, 11, 12, 13, 15], def: 6, radius: 6, every: 0.7, warning: 0.4, pick: 1.8,
    slow: [0.22, 0.27, 0.32, 0.37, 0.42], apSlow: 0.003, slowMax: 0.8, slowDur: 3.5,
    silence: [1.9, 2.5, 3.4, 4, 4.5],
    heal: [40, 50, 60, 70, 80], apHeal: 0.3,
    damage: [20, 30, 40, 50, 60], apDamage: 0.45,
    small: { count: 3, radius: 4.5, heal: [25, 35, 45, 55, 65], apHeal: 0.15 },
    empower: { dur: 3, damage: [0.15, 0.175, 0.225, 0.25, 0.275], ap: 0.15, speed: 1.15, size: 1.1,
      shield: { bonus: [20, 25, 30, 35, 40], ap: 0.25, radius: 4.0, fear: [1.3, 1.5, 1.7, 1.9, 2.1], fearVel: 0.3, hpRegen: 0.2, mpRegen: 0.25, regenDur: 2.5 } } },
};
defBalance('PRIEST', PRIEST, ['orb', 'shield', 'nova']);
