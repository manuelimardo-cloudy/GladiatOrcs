defClassBalance('hammer', {
  wire: 8,
  kind: {},
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Two-Handed Hammer',        0.98144, 150,   3,      0,    0,    0,      1,     0,  0,  0,   0.8,  110,  90,    9,       5,      4,       20,      0,   1.1,     1.6,    0.32,         0.25 ],
  abilities: [
    ['Electric Stomp',            [9, 8.4, 7.7, 7.2, 6.5],         [17, 20, 22, 25, 28]     ],
    ['Mace Strike',               [5, 4.8, 4.5, 4.2, 4],           [12, 14, 16, 17, 20]     ],
    ['Rupture',                   [14, 12.9, 11.8, 10.6, 9.1],     [20, 23, 26, 29, 33]     ],
  ],
});

const HAMMER = {
  passive: { damage: 6 },
  stomp: { r: 3.6, stun: 1.9, damage: [30, 35, 40, 45, 50], ap: 2.5 },
  mace: { arc: 180, r: 4, damage: [40, 45, 50, 55, 60], ap: 3, slow: 0.4, dur: 2, knockback: 6.5, stunWall: 2.2,
    ms: [0.20, 0.25, 0.30, 0.35, 0.40], msDur: [1.3, 1.4, 1.5, 1.6, 1.7] },
  rupture: { len: [7, 9, 11, 13, 15], r: 1.5, damage: [16, 20, 26, 32, 40], ap: 2, wall: 3, from: 1.1, thick: 0.45, stun: 0.15, ms: 0.1, msDur: 2,
    breakMs: [0.20, 0.25, 0.30, 0.35, 0.40], breakMsDur: [1.3, 1.4, 1.5, 1.6, 1.7], breakStacks: 2 },
};
defBalance('HAMMER', HAMMER);
