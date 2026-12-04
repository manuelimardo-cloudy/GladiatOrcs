defClassBalance('ice', {
  wire: 10,
  kind: { ice: 1 },
  difficulty: 'expert',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Ice Staff',                0.9012,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.6,   90,  115,    10,       11,      6,       31,       0,   1.4,     1.4,    0.20,         0.25 ],
  abilities: [
    ['Cold Wave',                 [6, 5.7, 5.4, 5.1, 4.8],         [20, 23, 26, 29, 33]     ],
    ['Blizzard',                  [14, 12.9, 11.8, 10.6, 9.1],     [25, 29, 32, 36, 41]     ],
    ['Ice Cube',                  [20, 18.4, 16.8, 15.2, 13],      [35, 40, 46, 51, 58]     ],
  ],
});

const ICE = {
  passive: 0.15,
  chill: { dur: 8, slow: 0.85 },
  ball: { r: 2.5, size: 0.42, sp: 13, rng: 12, dm: 1, mp: 0.025, slow: 0.05, stacks: 3, slowDur: 4 },
  wave: { strikes: 3, every: 1.1, sp: 27, rng: 18, size: 0.7, r: 2.6, damage: [24, 26, 29, 32, 37], ap: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, damage: [58.716, 66, 74, 83, 97], ap: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },
  cube: { dur: [3.5, 3.78, 4.06, 4.34, 4.9], r: 2, mana: 0.4, min: 0.5 },
};
defBalance('ICE', ICE, ['wave', 'blizzard', 'cube']);
