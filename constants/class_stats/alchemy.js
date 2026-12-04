defClassBalance('alchemy', {
  wire: 7,
  kind: { alc: 1 },
  difficulty: 'easy',
  stats: ['Alchemy Potions',
    1.327, // hits per second
    0, // melee arc
    13, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    1, // arena damage mult
    440, // health
    500, // mana
    55, // health per level
    50, // mana per level
    16.5, // AD per level
    71.5, // AD
    0, // arena skill mult
    8.25, // health regen
    7, // mana regen
    0.825, // health regen per level
    1.5, // mana regen per level
    35, // armor
    35, // magic resist
    0, // ability power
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
  passive: { slow: 0.018, dur: 8, stunStacks: 4, dotStacks: 6, dotDamage: 27.5, dotAp: 0.15, dotTick: 1 },
  heal: { r: 6, dur: 6, tick: 0.5, pct: [0.08, 0.09, 0.101, 0.114, 0.132], apHeal: 0 },
  stun: { r: 4.5, dur: [2, 2.24, 2.58, 2.72, 3.2], damage: [193, 220, 248, 275, 303], ap: 2.4 },
  war: { r: 6, dur: [7, 8.1, 9.2, 10.4, 12.4], cut: 0.4, as: 0.25, dmg: 0.25,
    shield: [193, 248, 303, 358, 413], shieldAp: 0.3, ms: [0.10, 0.11, 0.12, 0.13, 0.14], msAp: 0.001 },
};
defBalance('ALC', ALC, ['heal', 'stun', 'war']);
