defClassBalance('axe', {
  wire: 0,
  kind: {},
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Warrior Axe',              1.6018,  130,   2.7,    0,  0,  0,   1,     0,  0,  0,   0.76,  150,  80,    19,       4,      3,       18,       0,   2,     1.5,    0.25,         0.35 ],
  abilities: [
    ['Whirlwind',                 6,                               [22.5, 26, 29, 33, 37]   ],
    ['War Trance',                20,                              [20, 23, 26, 29, 33]     ],
    ['Shout',                     12,                              [25, 29, 32, 36, 41]     ],
  ],
});

const AXE = {
  whirlwind: { spins: 4, dur: 1.2, radius: 3.5 },
  shout: { stun: 2, radius: [5, 5.5, 6, 6.5, 7], radiusMin: 3.2, charge: 1 },
  passive: { min: 0.05, max: 0.20, fullAt: 0.10 },
};
defBalance('AXE', AXE);
const TRANCE = { dur: 5, dealt: 0.30, taken: 0.30, ms: 0.30, cdCut: 1 };
defBalance('TRANCE', TRANCE);
