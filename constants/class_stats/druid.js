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
    500, // health
    475, // mana
    50, // health per level
    50, // mana per level
    21, // AD per level
    95, // AD
    3.425, // health regen
    3, // mana regen
    1, // health regen per level
    0.65, // mana regen per level
    25, // armor
    30, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Entangling Roots',
      [5.16667, 4.8, 4.2, 3.8, 3.5], // cooldown
      [90, 100, 110, 120, 130], // mana cost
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
  roots: { def: 7, max: 14, radius: [3, 3.12, 3.5, 3.36, 3.6], dps: [30, 40, 50, 60, 70], apDps: 0.2, dur: 6, tick: 0.5, slow: [0.4, 0.45, 0.5, 0.55, 0.6], sustainCut: 0.25, root: [3, 3.24, 3.48, 3.72, 4.2], cast: 1.2 },
  rejuvenate: { heal: [198, 231, 264, 297, 330], apHeal: 0.4, dur: 10, pulses: 20, lowHp: 0.5, cdCut: 0.5 },
  passive: { dur: 9, max: 4, mana: 6.5, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [153, 187, 235, 285, 323], apShield: 0, r: 6.5, damage: [140, 150, 165, 175, 190], ap: 2.5 };
defBalance('STONESKIN', STONESKIN);
