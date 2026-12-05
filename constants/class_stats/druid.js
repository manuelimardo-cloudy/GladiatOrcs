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
    12.2, // AD per level
    55.1, // AD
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
  basic: { ap: 0.6 },
  orb: { dm: 0.58, vel: 24, range: 12.15, radius: 2.2, slowDur: 0.2 },
  roots: { def: 7, max: 14, radius: [3, 3.12, 3.5, 3.36, 3.6], dps: [17.4, 23.2, 29, 34.8, 40.6], apDps: 0.116, dur: 6, tick: 0.5, slow: [0.4, 0.45, 0.5, 0.55, 0.6], sustainCut: 0.25, root: [2.1, 2.268, 2.436, 2.604, 2.94], cast: 1.2 },
  rejuvenate: { heal: [120.8, 140.9, 161, 181.2, 201.3], apHeal: 0.244, dur: 10, pulses: 20, lowHp: 0.5, cdCut: 0.5 },
  passive: { dur: 9, max: 4, mana: 6.5, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [93.3, 114.1, 143.4, 173.9, 197], apShield: 0, r: 6.5, damage: [81.2, 87, 95.7, 101.5, 110.2], ap: 1.45 };
defBalance('STONESKIN', STONESKIN);
const DRUID_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('DRUID_DAMAGE', DRUID_DAMAGE);
