defClassBalance('priest', {
  wire: 17,
  kind: { priest: 1 },
  difficulty: 'expert',
  stats: ['Priest Staff',
    1.112, // hits per second
    0, // melee arc
    11, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    385, // health
    455, // mana
    45.5, // health per level
    50, // mana per level
    1, // AD per level
    1, // AD
    4.5, // health regen
    6.05, // mana regen
    1.155, // health regen per level
    1, // mana regen per level
    15, // armor
    18, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0.75, // armor per level
    0.5, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Holy Orb',
      [12, 12, 11, 11, 10], // cooldown
      [130, 130, 150, 150, 170], // mana cost
    ],
    ['Power Shield',
      [8.5, 8, 7.5, 7, 6.5], // cooldown
      [90, 100, 115, 130, 145], // mana cost
    ],
    ['Holy Novas',
      [9, 9, 8, 8, 7], // cooldown
      [150, 160, 180, 190, 200], // mana cost
    ],
  ],
});

const PRIEST = {
  basic: { sp: 26, range: 13, radius: 0.4, dm: 1, mp: 0.016, window: 5, slow: 0.3, slowDur: 2.5, ap: 0.6 },
  passive: { mark: 10, weaken: 0.18, speed: 0.025, speedLv: 0.012, max: 3, dur: 11, manaRegen: 0.3, manaRegenLv: 0.075 },
  charge: { max: 0.9, vel: 0.85 },
  orb: { sp: 13, range: 14, radius: 0.9, bounces: [2, 3, 4, 5, 6], bounceRadius: 8,
    damage: [21.9, 31.8, 42, 52, 63], ap: 0.1, damageMax: [70.4, 90, 120, 150, 180], apMax: 0.2,
    bounce: [16, 26, 40, 45, 55], bounceMax: [38, 48, 58, 68, 80], apBounce: 0.13 },
  shield: { dur: 9, shield: [54.9, 67.1, 76.3, 84.2, 97.6], ap: 0.2, shieldMax: [211.7, 245.2, 278.8, 312.3, 345.9], apMax: 0.4, brokeCdCut: 0.5 },
  nova: { range: [10, 11, 12, 13, 15], def: 6, radius: 6, every: 0.7, warning: 0.4, pick: 1.8,
    slow: [0.22, 0.27, 0.32, 0.37, 0.42], apSlow: 0.003, slowMax: 0.8, slowDur: 3.5,
    silence: [1.6, 1.8, 2, 2.45, 3.15],
    heal: [80, 100, 140, 170, 210], apHeal: 0.1,
    damage: [60, 70, 85, 100, 150], apDamage: 0.26,
    small: { count: 3, radius: 4, heal: [84.2, 117.7, 151.3, 184.8, 218.4], apHeal: 0.1 },
    empower: { dur: 3.3, damage: [0.13, 0.15, 0.17, 0.19, 0.21], ap: 0.1, speed: 1.1, size: 1.3,
      shield: { bonus: [67.1, 76.2, 89, 105, 120], ap: 0.05, radius: 4.0, fear: [1, 1.1, 1.3, 1.5, 1.7], fearVel: 0.6, hpRegen: 0.122, mpRegen: 0.25, regenDur: 2.5 } } },
};
defBalance('PRIEST', PRIEST, ['orb', 'shield', 'nova']);
const PRIEST_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('PRIEST_DAMAGE', PRIEST_DAMAGE);
