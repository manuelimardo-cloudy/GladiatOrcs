defClassBalance('shaman', {
  wire: 1,
  kind: {},
  difficulty: 'normal',
  stats: ['Shaman Mace',
    1.0909, // hits per second
    90, // melee arc
    3.32, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    550, // health
    550, // mana
    60.5, // health per level
    50, // mana per level
    12.8, // AD per level
    47.8, // AD
    9.9, // health regen
    10.5, // mana regen
    1.375, // health regen per level
    1.75, // mana regen per level
    30, // armor
    29, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Fire Totem',
      [5, 4.5, 4, 3.5, 3], // cooldown
      [113, 130, 145, 165, 185], // mana cost
    ],
    ['Healing Totem',
      [12, 10, 8, 7, 6], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
    ['Stone Claw Totem',
      [10, 9.3, 8.6, 8, 7.2], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const TOTEMS = {
  place: { def: 4.5, max: 5.5 },
  deathDelay: 1,
  size: { height: 0.625, width: 0.4375, hitbox: 0.286, empowered: { scale: 1.4, hitbox: 0.398 } },
  basic: { manaFromDamage: 0.32 },
  passive: { every: 3, speed: 0.05, maxStacks: 4, speedDur: 4 },
  fire: { hits: 1, dur: 25, every: [0.9, 0.8, 0.7, 0.6, 0.5], range: [8, 8.5, 9, 9.5, 10], damage: [45.2, 49.3, 55.1, 60.9, 66.7], ap: 0.261,
    empowered: { hits: 2, novaRadius: 7, novaDamage: [82.4, 89.3, 99.2, 105.6, 111.9], apNova: 0.406,
      slow: [0.10, 0.15, 0.20, 0.25, 0.30], slowDur: 3, damage: [0.16, 0.19, 0.22, 0.25, 0.28], speed: [0.05, 0.06, 0.07, 0.08, 0.09] } },
  healer: { hits: 1, dur: [11, 11.8, 12.6, 13.4, 14.2], radius: [6.6, 7.2, 8, 7.4, 7.9], heal: [0.0335, 0.0366, 0.0397, 0.0427, 0.0458], apHeal: 0.183,
    empowered: { hits: 2, novaRadius: [6.6, 7.2, 8, 7.4, 7.9], novaHeal: [64.4, 88.5, 106.8, 122, 140.3], apNova: 0.2745, boost: 0.25 } },
  stone: { hits: 2, dur: [7, 6, 5, 4, 3], radius: [5, 5, 5, 5.3, 5.5], shield: [218.4, 245.2, 268.4, 285.5, 332.5], apShield: 0.183,
    empowered: { hits: 4, novaRadius: [5, 5, 5, 5.7, 6.1], stun: [1.19, 1.33, 1.47, 1.61, 1.75], damage: [111.9, 127.6, 143.8, 159.5, 175.7], ap: 0.58 } },
};
defBalance('TOTEMS', TOTEMS);
const SHAMAN_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('SHAMAN_DAMAGE', SHAMAN_DAMAGE);
