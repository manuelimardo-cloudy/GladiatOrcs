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
    1, // AD per level
    5, // AD
    3.425, // health regen
    3, // mana regen
    1, // health regen per level
    0.65, // mana regen per level
    22, // armor
    19, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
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
  basic: { ap: 1 },
  orb: { dm: 0.58, vel: 25, range: 13.15, radius: 2, slowDur: 0.19 },
  roots: { def: 7, max: 13, radius: [3, 3, 3, 3, 3.6], dps: [36, 39, 45, 52, 85], apDps: 0.17, dur: 5.1, tick: 0.33, slow: [0.51, 0.51, 0.61, 0.61, 0.7], sustainCut: 0.25, root: [2.1, 2.225, 2.35, 2.504, 2.8], cast: 1.1 },
  rejuvenate: { heal: [120.8, 140, 160, 180, 215], apHeal: 1, dur: 10, pulses: 20, lowHp: 0.5, cdCut: 0.5 },
  passive: { dur: 9, max: 4, mana: 6.5, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [100, 130, 150, 170, 220], apShield: 0.28, r: 6.8, damage: [111.2, 140, 165, 189, 235], ap: 0.45 };
defBalance('STONESKIN', STONESKIN);
const DRUID_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('DRUID_DAMAGE', DRUID_DAMAGE);
