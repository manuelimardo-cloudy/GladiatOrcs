defClassBalance('fire', {
  wire: 6,
  kind: { fire: 1 },
  difficulty: 'normal',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Fire Staff',               0.9009,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.58,  90,  110,    12,       10,      5,       31,       0,   1,     2,    0.25,         0.30 ],
  abilities: [
    ['Fireball',                  [8, 7.4, 6.9, 6.4, 5.8],         [22, 25, 29, 32, 36]     ],
    ['Fire Nova',                 [10, 9.3, 8.6, 8, 7.2],          [28, 32, 36, 41, 46]     ],
    ['Flaming Feet',              1,                               0                        ],
  ],
});

const FIRE = {
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.025 },
  big: { r: 5, size: 0.94, sp: 19, rng: 12, damage: [161, 180, 203, 229, 266], ap: 1, burn: { dur: 3, damage: [64.4, 72, 81, 91, 106], ap: 2, tick: 0.5 }, dot: { pct: 0.1, dur: 5, tick: 0.5 } },
  nova: { r: 10, n: 4, chan: 1.5, damage: [54.74, 61, 69, 78, 90], ap: 1.7 },
  feet: { ms: [0.4, 0.43, 0.46, 0.5, 0.56], drain: 0.0375, ramp: 0.01, max: 0.075, dur: [5, 5.4, 5.8, 6.2, 7], cd: [15, 13.8, 12.6, 11.4, 9.8] },
};
defBalance('FIRE', FIRE, ['big', 'nova', 'feet']);
