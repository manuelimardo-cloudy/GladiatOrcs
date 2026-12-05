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
    490, // health
    475, // mana
    60, // health per level
    50, // mana per level
    12.2, // AD per level
    53.1, // AD
    3.425, // health regen
    3, // mana regen
    1, // health regen per level
    0.65, // mana regen per level
    22, // armor
    28, // magic resist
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
  basic: { ap: 0.6 },
  orb: { dm: 0.58, vel: 25, range: 13.15, radius: 2, slowDur: 0.19 },
  roots: { def: 7, max: 13, radius: [3, 3.1, 3.2, 3.3, 3.5], dps: [32, 36, 40, 44, 48], apDps: 0.16, dur: 5, tick: 0.5, slow: [0.4, 0.45, 0.5, 0.55, 0.6], sustainCut: 0.25, root: [2.1, 2.225, 2.35, 2.504, 2.8], cast: 1.1 },
  rejuvenate: { heal: [130.8, 160, 190, 215, 250], apHeal: 1, dur: 10, pulses: 20, lowHp: 0.5, cdCut: 0.5 },
  passive: { dur: 9, max: 4, mana: 6.5, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [145, 160, 175, 190, 230], apShield: 0, r: 6.5, damage: [101.2, 128, 150, 172, 196], ap: 1.45 };
defBalance('STONESKIN', STONESKIN);
const DRUID_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('DRUID_DAMAGE', DRUID_DAMAGE);
