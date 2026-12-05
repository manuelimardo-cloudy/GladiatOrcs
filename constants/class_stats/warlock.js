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
    500, // health
    500, // mana
    46.75, // health per level
    40, // mana per level
    0, // AD per level
    1, // AD
    5.6, // health regen
    8, // mana regen
    1.45, // health regen per level
    0, // mana regen per level
    18, // armor
    16, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    2, // armor per level
    0, // magic resist per level
    0.35, // movement speed reduction while attacking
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
  orb: { vel: 14.5, range: 13, radius: 0.42, ap: 0 },
  curse: { damage: 70.7, ap: 0.3, dur: 4.5, tick: 0.3, max: 5 },
  ball: { damage: [143.4, 156, 204.4, 244.4, 300], ap: 0.112, dur: 3, pulses: 10, vel: 13, range: 16, radius: 1.8, charges: 2 },
  detonate: { damage: [87, 100.7, 125.4, 140.2, 168.3], ap: 0.177, extra: 0.6, channel: 1.3, vel: 0.7 },
  jump: { dist: 7.5, vel: 11, radius: 6, damage: [30, 40, 60, 75, 90], ap: 0.68, charges: 2, fear: 2.6, fearVel: 0.35,
    trailDur: 4.5, trailWidth: 1.6, trailSlow: 0.65, trailSlowDur: 1, trailCharges: 1 },
  healthCost: [0.10, 0.04, 0.10],
  healMark: 0.1769,
  markSpeed: { perStack: 0.06, maxStacks: 6 },
  clot: { health: 0.061, healDur: 0.4, dur: 9, radius: 1.8, stompRadius: 1, scatterMin: 3.4, scatterMax: 4.8 },
};
defBalance('WARLOCK', WARLOCK, ['ball', 'detonate', 'jump']);
const WARLOCK_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AD', scaling: 'AP' },
  p: { type: 'AP', scaling: 'AP' },
};
defBalance('WARLOCK_DAMAGE', WARLOCK_DAMAGE);
