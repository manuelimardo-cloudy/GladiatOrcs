defClassBalance('axe', {
  wire: 0,
  kind: {},
  difficulty: 'easy',
  stats: ['Warrior Axe',
    1.61, // hits per second
    130, // melee arc
    2.7, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    825, // health
    400, // mana
    95, // health per level
    20, // mana per level
    9.57, // AD per level
    63.8, // AD
    4, // health regen
    6.5, // mana regen
    1.075, // health regen per level
    1.45, // mana regen per level
    31, // armor
    30, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Whirlwind',
      8, // cooldown
      [113, 130, 145, 165, 185], // mana cost
    ],
    ['War Trance',
      20, // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Shout',
      12, // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const AXE = {
  whirlwind: { spins: [4, 4, 4, 4, 5], dur: 1.2, radius: 3.5, damageMult: [1, 1.07, 1.2, 1.3, 1.3] },
  shout: {
    stun: [1.4, 1.47, 1.54, 1.61, 1.68],
    radius: [5, 5.91, 6.9, 7.96, 9.1],
    radiusMin: 3.2,
    charge: [1, 0.9, 0.8, 0.7, 0.6],
  },
  passive: { min: 0.05, max: 0.20, fullAt: 0.10 },
};
defBalance('AXE', AXE);
const TRANCE = {
  dur: 5,
  dealt: [0.30, 0.35, 0.40, 0.45, 0.50],
  taken: [0.30, 0.35, 0.40, 0.45, 0.50],
  ms: [0.30, 0.35, 0.40, 0.45, 0.50],
  cdCut: 1,
  chaseRange: 11,
  chaseCone: 60,
};
defBalance('TRANCE', TRANCE);
const AXE_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AD', scaling: 'AD', apRatio: 1 },
};
defBalance('AXE_DAMAGE', AXE_DAMAGE);
