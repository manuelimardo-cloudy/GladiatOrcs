defClassBalance('fire', {
  wire: 6,
  kind: { fire: 1 },
  difficulty: 'normal',
  stats: ['Fire Staff',
    0.9009, // hits per second
    0, // melee arc
    11, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.58, // arena damage mult
    500, // health
    550, // mana
    66, // health per level
    50, // mana per level
    27.5, // AD per level
    171, // AD
    0, // arena skill mult
    5.5, // health regen
    10, // mana regen
    1.375, // health regen per level
    1.5, // mana regen per level
    35, // armor
    35, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Fireball',
      [8, 7.4, 6.9, 6.4, 5.8], // cooldown
      [110, 125, 145, 160, 180], // mana cost
    ],
    ['Fire Nova',
      [10, 9.3, 8.6, 8, 7.2], // cooldown
      [140, 160, 180, 205, 230], // mana cost
    ],
    ['Flaming Feet',
      1, // cooldown
      0, // mana cost
    ],
  ],
});

const FIRE = {
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.025 },
  big: { r: 5, size: 0.94, sp: 19, rng: 12, damage: [886, 990, 1117, 1260, 1463], ap: 1, burn: { dur: 3, damage: [354, 396, 446, 501, 583], ap: 2, tick: 0.5 }, dot: { pct: 0.1, dur: 5, tick: 0.5 } },
  nova: { r: 10, n: 4, chan: 1.5, damage: [301, 336, 380, 429, 495], ap: 1.7 },
  feet: { ms: [0.4, 0.43, 0.46, 0.5, 0.56], drain: 0.0375, ramp: 0.01, max: 0.075, dur: [5, 5.4, 5.8, 6.2, 7], cd: [15, 13.8, 12.6, 11.4, 9.8] },
};
defBalance('FIRE', FIRE, ['big', 'nova', 'feet']);
