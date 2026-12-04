defClassBalance('druid', {
  wire: 3,
  kind: { druid: 1 },
  difficulty: 'easy',
  stats: ['Druid Staff',
    1.33333, // hits per second
    100, // melee arc
    2.8, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    1, // arena damage mult
    500, // health
    475, // mana
    50, // health per level
    50, // mana per level
    21, // AD per level
    95, // AD
    0, // arena skill mult
    5.425, // health regen
    3, // mana regen
    1.075, // health regen per level
    0.65, // mana regen per level
    25, // armor
    30, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Entangling Roots',
      [5.16667, 4.8, 4.2, 3.8, 3.5], // cooldown
      [130, 140, 150, 160, 170], // mana cost
    ],
    ['Rejuvenate',
      [5, 4.5, 4, 3.5, 3], // cooldown
      [70, 80, 90, 100, 110], // mana cost
    ],
    ['Stoneskin',
      [8, 7.5, 7, 6, 5], // cooldown
      [65, 75, 85, 95, 105], // mana cost
    ],
  ],
});

const DRUID = {
  orb: { dm: 0.58, vel: 24, range: 12.15, radius: 2.2, slowDur: 0.2 },
  roots: { def: 7, max: 14, radius: [3, 3.12, 3.5, 3.36, 3.6], damage: [286, 330, 374, 363, 424], ap: 3, dur: 6, pulses: 10, root: [3, 3.24, 3.48, 3.72, 4.2], cast: 1.2 },
  rejuvenate: { heal: [198, 231, 264, 297, 330], apHeal: 0.4, dur: 10, pulses: 20 },
  passive: { dur: 9, max: 4, mana: 6.5, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [153, 187, 235, 285, 323], apShield: 0, r: 6.5, damage: [140, 150, 165, 175, 190], ap: 2.5 };
defBalance('STONESKIN', STONESKIN);
