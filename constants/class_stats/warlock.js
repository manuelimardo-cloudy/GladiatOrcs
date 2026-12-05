defClassBalance('warlock', {
  wire: 14,
  kind: { lock: 1 },
  difficulty: 'hard',
  stats: ["Warlock's Book",
    1.3, // hits per second
    0, // melee arc
    13, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    470, // health
    500, // mana
    46.75, // health per level
    40, // mana per level
    0, // AD per level
    1, // AD
    6.6, // health regen
    8, // mana regen
    1.65, // health regen per level
    0, // mana regen per level
    17, // armor
    22, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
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
  orb: { vel: 20.5, range: 13, radius: 0.32, ap: 0 },
  curse: { damage: 88.7, ap: 0.116, dur: 4.5, tick: 0.3, max: 5 },
  ball: { damage: [133.4, 156, 184.4, 213.4, 261], ap: 0.174, dur: 3, pulses: 10, vel: 13, range: 16, radius: 1.8, charges: 2 },
  detonate: { damage: [87, 95.7, 104.4, 121.2, 136.3], ap: 0.377, extra: 0.65, channel: 1.4, vel: 0.69 },
  jump: { dist: 7.5, vel: 11, radius: 6, damage: [31.9, 35.1, 41.5, 44.7, 51], ap: 0.58, charges: 2, fear: 1.96, fearVel: 0.35,
    trailDur: 4.5, trailWidth: 1.6, trailSlow: 0.65, trailSlowDur: 1, trailCharges: 1 },
  healthCost: [0.10, 0.04, 0.10],
  healMark: 0.1769,
  clot: { health: 0.061, healDur: 0.4, dur: 9, radius: 1.8, stompRadius: 1.5 },
};
defBalance('WARLOCK', WARLOCK, ['ball', 'detonate', 'jump']);
const WARLOCK_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP' },
  p: { type: 'AP', scaling: 'AP' },
};
defBalance('WARLOCK_DAMAGE', WARLOCK_DAMAGE);
