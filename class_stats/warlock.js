defClassBalance('warlock', {
  wire: 14,
  kind: { lock: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ["Warlock's Book",           1.1,     0,  14,      0,      0,    0,        1,     0,  0,  0,   0.55,  85,  100,    8.5,       8,      2,       1,        0,   1.2,     1.6,    0.3,         0 ],
  abilities: [
    ['Blood Ball',                [7.5, 7, 6, 5, 4.5],         [20, 23, 26, 29, 33]     ],
    ['Detonate Marks',            [16, 15, 14, 13, 12.1],          [25, 29, 32, 36, 41]     ],
    ['Fear Leap',                 [11, 10.2, 9.5, 8.8, 7.9],       [35, 40, 46, 51, 58]     ],
  ],
});

const WARLOCK = {
  orb: { vel: 22.5, range: 15, radius: 0.42 },
  curse: { damage: 35, ap: 0.2, dur: 6, tick: 0.5, max: 6 },
  ball: { damage: [60, 67, 76, 85, 99], ap: 0, dur: 3, pulses: 10, vel: 13, range: 16, radius: 1.8, charges: 2 },
  detonate: { damage: [65, 70, 75, 80, 85], ap: 0.65, extra: 0.79, channel: 1.4, vel: 0.68 },
  jump: { dist: 8, vel: 10, radius: 6, damage: [10, 11, 13, 14, 16], ap: 1, charges: 2, fear: 3, fearVel: 0.3,
    trailDur: 4.5, trailWidth: 1.6, trailSlow: 0.65, trailSlowDur: 1, trailCharges: 1 },
  healthCost: [0.10, 0.035, 0.10],
  healMark: 0.29,
  clot: { health: 0.15, healDur: 1, dur: 9, radius: 1.8, stompRadius: 2.0 },
};
defBalance('WARLOCK', WARLOCK, ['ball', 'detonate', 'jump']);
