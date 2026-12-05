defClassBalance('daggers', {
  wire: 12,
  kind: { dagger: 1 },
  difficulty: 'hard',
  stats: ['Dual Daggers',
    3, // hits per second
    75, // melee arc
    2.3, // range
    0.1, // extra move speed
    0, // extra attack speed
    2, // dash bars
    400, // health
    360, // mana
    41.5, // health per level
    40, // mana per level
    7.149, // AD per level
    60.8, // AD
    5, // health regen
    4.2, // mana regen
    1.15, // health regen per level
    1.3, // mana regen per level
    16, // armor
    16, // magic resist
    50, // ability power
    5, // ability power per level
    0.25, // crit chance
    1, // armor per level
    2, // magic resist per level
    0.22, // movement speed reduction while attacking
  ],
  abilities: [
    ['Evil Blade',
      [11, 10.2, 9.5, 8.8, 7.9], // cooldown
      [90, 100, 115, 130, 145], // mana cost
    ],
    ['Stealth',
      [20, 20, 18, 18, 15], // cooldown
      [160, 180, 240, 260, 300], // mana cost
    ],
    ['Stab & Slash',
      [25, 23, 21, 19, 16.2], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const DAGGERS = {
  back: {
    extra: 0.35,
    arc: 160,
    slow: 0.2,
    apSlow: 0.001,
    slowDur: 1.5,
  },
  blade: { range: 14, width: 0.28, dur: 10, vel: 0.2, slow: 0.75, healthMax: [0.2, 0.2, 0.225, 0.225, 0.25], ap: 0.7, damageDur: 7, pulses: 10 },
  stealth: { dur: 7.5, sinDamage: 5, vel: 0.65, attack: [3.5, 4, 4.5, 5, 5.5], power: 2,
    heal: [0.122, 0.1373, 0.1525, 0.1678, 0.183], apHeal: 0.001, healDur: 4 },
  manaBack: { missing: 0.45, dur: 5 },
  slash: { range: 7, width: 0.8, channel: 0.2, markDur: 5, expiredShare: 0.5, damage: [69.6, 87, 98.6, 110.2, 133.4], ap: 2 },
};
defBalance('DAGGERS', DAGGERS, ['blade', 'stealth', 'slash']);
const DAGGERS_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AD', scaling: 'AD' },
};
defBalance('DAGGERS_DAMAGE', DAGGERS_DAMAGE);
