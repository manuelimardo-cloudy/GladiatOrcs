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
    500, // health
    550, // mana
    66, // health per level
    50, // mana per level
    0, // AD per level
    5, // AD
    5.5, // health regen
    10, // mana regen
    1.375, // health regen per level
    1.5, // mana regen per level
    20, // armor
    26, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Fireball',
      [8, 7.4, 6.9, 6.4, 5.8], // cooldown
      [110, 125, 145, 160, 180], // mana cost
    ],
    ['Conflagrate',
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
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.025, ap: 1 },
  big: { r: 5, size: 0.94, sp: 15.5, rng: 15, damage: [70, 90, 120, 140, 175], ap: 1.25, core: { r: 1.2, mult: 2 }, ground: { dur: 5, every: 3 } },
  passive: { dur: 3.3, ap: 0.75, max: 3, tick: 0.5 },
  conflag: { base: 46.4, ap: 1, pendingMult: 2, range: 14, pick: 3, slowDur: 3, slowWith1: 0.2, slowWith2: 0.4, stun: 2 },
  feet: { ms: [0.4, 0.43, 0.46, 0.5, 0.56], drain: [0.0375, 0.03, 0.0225, 0.015, 0], ramp: 0.01, max: 0.075, dur: [5, 5.4, 5.8, 6.2, 7], cd: [15, 13.8, 12.6, 11.4, 9.8], slowShare: 0.5 },
};
defBalance('FIRE', FIRE, ['big', 'feet']);
const FIRE_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  p: { type: 'AP', scaling: 'AP' },
};
defBalance('FIRE_DAMAGE', FIRE_DAMAGE);
