defClassBalance('axe', {
  wire: 0,
  kind: {},
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Warrior Axe',              1.61,  130,   2.7,    0,  0,   1,   0.76,  825,  400,    105,       20,      16.5,       99,       0,   11,     7.5,    1.375,         1.75 ],
  abilities: [
    ['Whirlwind',                 8,                               [113, 130, 145, 165, 185]   ],
    ['War Trance',                20,                              [100, 115, 130, 145, 165]     ],
    ['Shout',                     12,                              [125, 145, 160, 180, 205]     ],
  ],
});

const AXE = {
  whirlwind: { spins: [4, 4, 4, 4, 5], dur: 1.2, radius: 3.5, damageMult: [1, 1.07, 1.2, 1.3, 1.3] },
  shout: {
    stun: [2, 2.1, 2.2, 2.3, 2.4],
    radius: [5, 5.91, 6.9, 7.96, 9.1],
    radiusMin: 3.2,
    charge: [1, 0.9, 0.8, 0.7, 0.6],
  },
  passive: { min: 0.05, max: 0.20, fullAt: 0.10 },
};
defBalance('AXE', AXE);
const TRANCE = {
  dur: 5,
  dealt: [0.30, 0.35, 0.40, 0.45, 0.50],
  taken: [0.30, 0.35, 0.40, 0.45, 0.50],
  ms: [0.30, 0.35, 0.40, 0.45, 0.50],
  cdCut: 1,
  chaseRange: 11,
  chaseCone: 60,
};
defBalance('TRANCE', TRANCE);
