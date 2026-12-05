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
    525, // mana
    45.5, // health per level
    50, // mana per level
    8.41, // AD per level
    40.8, // AD
    6.6, // health regen
    8.05, // mana regen
    1.155, // health regen per level
    1.55, // mana regen per level
    19, // armor
    25, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Holy Orb',
      [11, 10, 9, 8, 7], // cooldown
      [90, 100, 115, 130, 145], // mana cost
    ],
    ['Power Shield',
      [8.5, 8, 7.5, 7, 6.5], // cooldown
      [90, 100, 115, 130, 145], // mana cost
    ],
    ['Holy Novas',
      [8.5, 8, 7.5, 7, 6.5], // cooldown
      [90, 100, 115, 130, 145], // mana cost
    ],
  ],
});

const PRIEST = {
  basic: { sp: 28, range: 13, radius: 0.4, dm: 1, mp: 0.006, window: 5, slow: 0.3, slowDur: 2.5, ap: 0.6 },
  passive: { mark: 10, weaken: 0.18, speed: 0.05, speedLv: 0.01, max: 3, dur: 10, manaRegen: 0.35, manaRegenLv: 0.01 },
  charge: { max: 0.9, vel: 0.85 },
  orb: { sp: 13, range: 14, radius: 0.9, bounces: [2, 3, 4, 5, 6], bounceRadius: 8,
    damage: [31.9, 47.8, 80, 95.7, 111.9], ap: 0.203, damageMax: [104.4, 127.6, 145, 171.1, 203], apMax: 0.435,
    bounce: [16, 31.9, 47.8, 63.8, 80], bounceMax: [58, 68.4, 78.3, 87, 98.6], apBounce: 0.261 },
  shield: { dur: 9, shield: [54.9, 67.1, 76.3, 84.2, 97.6], ap: 0.2135, shieldMax: [211.7, 245.2, 278.8, 312.3, 345.9], apMax: 0.3965, brokeCdCut: 0.5 },
  nova: { range: [10, 11, 12, 13, 15], def: 6, radius: 6, every: 0.7, warning: 0.4, pick: 1.8,
    slow: [0.22, 0.27, 0.32, 0.37, 0.42], apSlow: 0.003, slowMax: 0.8, slowDur: 3.5,
    silence: [1.61, 1.82, 2.03, 2.45, 3.15],
    heal: [134.2, 167.8, 201.3, 234.9, 268.4], apHeal: 0.183,
    damage: [63.8, 95.7, 127.6, 159.5, 191.4], apDamage: 0.261,
    small: { count: 3, radius: 4.5, heal: [84.2, 117.7, 151.3, 184.8, 218.4], apHeal: 0.0915 },
    empower: { dur: 3, damage: [0.15, 0.175, 0.225, 0.25, 0.275], ap: 0.087, speed: 1.15, size: 1.1,
      shield: { bonus: [67.1, 84.2, 100.6, 117.7, 134.2], ap: 0.1525, radius: 4.0, fear: [0.91, 1.05, 1.19, 1.33, 1.47], fearVel: 0.3, hpRegen: 0.122, mpRegen: 0.25, regenDur: 2.5 } } },
};
defBalance('PRIEST', PRIEST, ['orb', 'shield', 'nova']);
const PRIEST_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('PRIEST_DAMAGE', PRIEST_DAMAGE);
