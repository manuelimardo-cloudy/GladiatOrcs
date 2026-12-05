defClassBalance('claws', {
  wire: 4,
  kind: { claw: 1 },
  difficulty: 'easy',
  stats: ['Claws',
    1.945, // hits per second
    120, // melee arc
    3.2, // range
    0.1, // extra move speed
    0, // extra attack speed
    2, // dash bars
    500, // health
    200, // mana
    58, // health per level
    10, // mana per level
    17.5, // AD per level
    80, // AD
    4.35, // health regen
    10, // mana regen
    1.15, // health regen per level
    1, // mana regen per level
    22, // armor
    21, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.37, // movement speed reduction while attacking
  ],
  abilities: [
    ['Bloodthirst',
      [20, 18.4, 16.8, 15.2, 13], // cooldown
      [50, 50, 60, 60, 70], // mana cost
    ],
    ['Rip',
      [5, 5, 4, 4, 2.5], // cooldown
      [40, 60, 80, 100, 125], // mana cost
    ],
    ['Piercing Strike',
      [5, 4, 3.5, 3.2, 3], // cooldown
      [110, 120, 130, 140, 150], // mana cost
    ],
  ],
});

const CLAWS = {
  passive: { maxStacks: 4, dur: 3.5, slow: 0.25, maxHpPct: 0.01, adRatio: 0.06 },
  sed: { dur: [12, 13, 14, 15, 16], steal: [0.2, 0.23, 0.26, 0.29, 0.32], apSteal: 0.001 },
  rip: { strikes: 7, every: 0.15, damage: [45, 50, 80, 90, 100], ap: 0.18, arc: 130, range: 4.2 },
  stab: {
    charge: 1.3,
    damageMin: [93.5, 105, 116, 132, 154],
    apMin: 0.21,
    damageMax: [220, 230, 300, 350, 400],
    apMax: 0.8,
    lenMin: 4,
    lenMax: 12,
    width: 0.5,
    velCharging: 0.3,
    slowDur: 3.5,
    dashSpeed: 40,
    fuse: 1.6,
    burstShare: 0.5,
    knockMin: 1,
    knockMax: 1.6,
  },
};
defBalance('CLAWS', CLAWS);
const CLAWS_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s1: { type: 'AD', scaling: 'AD' },
  s2: { type: 'AD', scaling: 'AD' },
  p: { type: 'AD', scaling: 'AD' },
};
defBalance('CLAWS_DAMAGE', CLAWS_DAMAGE);
