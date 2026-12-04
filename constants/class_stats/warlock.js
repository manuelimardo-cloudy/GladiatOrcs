defClassBalance('warlock', {
  wire: 14,
  kind: { lock: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ["Warlock's Book",           1.1,     0,  14,      0,      0,        1,   0.55,  470,  500,    46.75,       40,      11,       5.5,        0,   6.6,     8,    1.65,         0 ],
  abilities: [
    ['Blood Ball',                [7.5, 7, 6, 5, 4.5],         [100, 115, 130, 145, 165]     ],
    ['Detonate Marks',            [16, 15, 14, 13, 12.1],          [125, 145, 160, 180, 205]     ],
    ['Fear Leap',                 [11, 10.2, 9.5, 8.8, 7.9],       [175, 200, 230, 255, 290]     ],
  ],
});

const WARLOCK = {
  orb: { vel: 22.5, range: 15, radius: 0.42 },
  curse: { damage: 193, ap: 0.2, dur: 6, tick: 0.5, max: 6 },
  ball: { damage: [330, 369, 418, 468, 545], ap: 0, dur: 3, pulses: 10, vel: 13, range: 16, radius: 1.8, charges: 2 },
  detonate: { damage: [358, 385, 413, 440, 468], ap: 0.65, extra: 0.79, channel: 1.4, vel: 0.68 },
  jump: { dist: 8, vel: 10, radius: 6, damage: [55, 60.5, 71.5, 77, 88], ap: 1, charges: 2, fear: 3, fearVel: 0.3,
    trailDur: 4.5, trailWidth: 1.6, trailSlow: 0.65, trailSlowDur: 1, trailCharges: 1 },
  healthCost: [0.10, 0.035, 0.10],
  healMark: 0.29,
  clot: { health: 0.15, healDur: 1, dur: 9, radius: 1.8, stompRadius: 2.0 },
};
defBalance('WARLOCK', WARLOCK, ['ball', 'detonate', 'jump']);
