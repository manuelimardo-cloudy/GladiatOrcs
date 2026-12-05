defClassBalance('shaman', {
  wire: 1,
  kind: {},
  difficulty: 'normal',
  stats: ['Shaman Mace',
    1.1909, // hits per second
    90, // melee arc
    3.32, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    525, // health
    550, // mana
    40.5, // health per level
    50, // mana per level
    10.8, // AD per level
    49.8, // AD
    6.1, // health regen
    6.9, // mana regen
    1.375, // health regen per level
    1.75, // mana regen per level
    26, // armor
    20, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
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
  fire: { hits: 1, dur: 25, every: [1.1, 0.9, 0.7, 0.7, 0.5], range: [7, 8.5, 9, 9.5, 10], damage: [20.2, 35.3, 50, 65, 80], ap: 0.061,
    empowered: { hits: 2, novaRadius: 8, novaDamage: [70, 75, 80, 85, 110], apNova: 0.706,
      slow: [0.10, 0.15, 0.20, 0.25, 0.30], slowDur: 3, damage: [0.16, 0.19, 0.22, 0.25, 0.28], speed: [0.05, 0.06, 0.07, 0.08, 0.09] } },
  healer: { hits: 1, dur: [10, 11, 15, 20, 22], radius: [7, 7.5, 8, 8.5, 9], heal: [0.02, 0.024, 0.03, 0.034, 0.04], apHeal: 0.183,
    empowered: { hits: 2, novaRadius: [6.6, 7.2, 8, 7.4, 7.9], novaHeal: [54.4, 78.5, 106.8, 122, 140.3], apNova: 0.3745, boost: 0.3 } },
  stone: { hits: 2, dur: [6, 6, 5, 5, 5], radius: [5, 5, 5, 5.3, 5.5], shield: [188.4, 200, 255, 285, 340], apShield: 0.18,
    empowered: { hits: 4, novaRadius: [5, 5, 5, 5.7, 6.1], stun: [1.25, 1.5, 1.75, 2, 2.25], damage: [105.9, 130, 150, 165, 180], ap: 0.4 } },
};
defBalance('TOTEMS', TOTEMS);
const SHAMAN_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { supportScaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('SHAMAN_DAMAGE', SHAMAN_DAMAGE);
