defClassBalance('alchemy', {
  wire: 7,
  kind: { alc: 1 },
  difficulty: 'easy',
  stats: ['Alchemy Potions',
    1.127, // hits per second
    0, // melee arc
    12, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    440, // health
    400, // mana
    45, // health per level
    45, // mana per level
    8.5, // AD per level
    71.5, // AD
    5.25, // health regen
    4, // mana regen
    0.825, // health regen per level
    1.9, // mana regen per level
    19, // armor
    26, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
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
  basic: { r: 2.9 },
  passive: { slow: 0.018, dur: 8, stunStacks: 4, dotStacks: 6, dotDamage: 27.5, dotAp: 0.15, dotTick: 1,
    manaBase: 20, manaPerLevel: 1, manaCd: 6 },
  heal: { r: 6, dur: 6, tick: 0.5, pct: [0.08, 0.09, 0.101, 0.114, 0.132], apHeal: 0 },
  stun: { r: 4.5, dur: [2, 2, 2, 2, 3], damage: [150, 175, 200, 225, 300], ap: 2.4 },
  war: { r: 5, dur: [6, 6, 7, 7, 8], cut: 0.4, as: 0.2, dmg: 0.2,
    shield: [180, 220, 250, 270, 330], shieldAp: 0.3, ms: [0.10, 0.11, 0.12, 0.13, 0.14], msAp: 0.001 },
};
defBalance('ALC', ALC, ['heal', 'stun', 'war']);
