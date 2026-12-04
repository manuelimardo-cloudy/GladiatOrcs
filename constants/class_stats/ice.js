defClassBalance('ice', {
  wire: 10,
  kind: { ice: 1 },
  difficulty: 'expert',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Ice Staff',                0.9012,    0,  11,      0,    0,      1,   0.6,   500,  575,    55,       55,      33,       171,       0,   7.7,     7,    1.1,         1.25 ],
  abilities: [
    ['Cold Wave',                 [6, 5.7, 5.4, 5.1, 4.8],         [100, 115, 130, 145, 165]     ],
    ['Blizzard',                  [14, 12.9, 11.8, 10.6, 9.1],     [125, 145, 160, 180, 205]     ],
    ['Ice Cube',                  [20, 18.4, 16.8, 15.2, 13],      [175, 200, 230, 255, 290]     ],
  ],
});

const ICE = {
  passive: 0.15,
  chill: { dur: 8, slow: 0.85 },
  ball: { r: 2.5, size: 0.42, sp: 13, rng: 12, dm: 1, mp: 0.025, slow: 0.05, stacks: 3, slowDur: 4 },
  wave: { strikes: 3, every: 1.1, sp: 27, rng: 18, size: 0.7, r: 2.6, damage: [132, 143, 160, 176, 204], ap: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, damage: [323, 363, 407, 457, 534], ap: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },
  cube: { dur: [3.5, 3.78, 4.06, 4.34, 4.9], r: 2, mana: 0.4, min: 0.5 },
};
defBalance('ICE', ICE, ['wave', 'blizzard', 'cube']);
