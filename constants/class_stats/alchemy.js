defClassBalance('alchemy', {
  wire: 7,
  kind: { alc: 1 },
  difficulty: 'easy',
  stats: ['Alchemy Potions',
    1.1, // hits per second
    0, // melee arc
    12, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    440, // health
    400, // mana
    45, // health per level
    45, // mana per level
    1.93, // AD per level
    5.5, // AD
    5.25, // health regen
    4, // mana regen
    0.825, // health regen per level
    1.9, // mana regen per level
    19, // armor
    24, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Healing Potion',
      [9, 8.4, 7.7, 7.2, 6.5], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Stun Potion',
      [9, 8.4, 7.7, 7.2, 6.5], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['War Potion',
      [9, 8.4, 7.7, 7.2, 6.5], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
  ],
});

const ALC = {
  sp: 14, def: 7, rng: 12, min: 1,
  basic: { r: 3.1, ap: 0.65 },
  passive: { slow: 0.018, dur: 8, stunStacks: 4, dotStacks: 6, dotDamage: 26, dotAp: 0.387, dotTick: 0.6,
    manaBase: 35, manaPerLevel: 1, manaCd: 5 },
  heal: { r: 5, dur: 6.6, tick: 0.6, pct: [0.005, 0.006, 0.008, 0.009, 0.012], apHeal: 0.4 },
  stun: { r: 4.5, dur: [1.6, 1.6, 2, 2.2, 2.5], damage: [67, 87, 135, 150, 186], ap: 0.3922 },
  war: { r: 4, dur: [8, 8, 9, 9, 10], cut: 0.2, as: 0.15, dmg: 0.15,
    shield: [129.8, 149, 185, 225, 260], shieldAp: 0.25, ms: [0.10, 0.11, 0.12, 0.13, 0.14], msAp: 0.0015 },
};
defBalance('ALC', ALC, ['heal', 'stun', 'war']);
const ALCHEMY_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { supportScaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { supportScaling: 'AP' },
  p: { type: 'AP', scaling: 'AP' },
};
defBalance('ALCHEMY_DAMAGE', ALCHEMY_DAMAGE);
