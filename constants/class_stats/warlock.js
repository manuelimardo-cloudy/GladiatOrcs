defClassBalance('warlock', {
  wire: 14,
  kind: { lock: 1 },
  difficulty: 'hard',
  stats: ["Warlock's Book",
    1.1, // hits per second
    0, // melee arc
    14, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.55, // arena damage mult
    470, // health
    500, // mana
    46.75, // health per level
    40, // mana per level
    11, // AD per level
    5.5, // AD
    0, // arena skill mult
    6.6, // health regen
    8, // mana regen
    1.65, // health regen per level
    0, // mana regen per level
    35, // armor
    35, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Blood Ball',
      [7.5, 7, 6, 5, 4.5], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Detonate Marks',
      [16, 15, 14, 13, 12.1], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
    ['Fear Leap',
      [11, 10.2, 9.5, 8.8, 7.9], // cooldown
      [175, 200, 230, 255, 290], // mana cost
    ],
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
