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
    0.40, // arena damage mult
    385, // health
    575, // mana
    49.5, // health per level
    55, // mana per level
    16.5, // AD per level
    132, // AD
    0, // arena skill mult
    6.6, // health regen
    7.75, // mana regen
    1.155, // health regen per level
    1.25, // mana regen per level
    20, // armor
    26, // magic resist
    0, // ability power
    0, // crit chance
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
  basic: { sp: 28, range: 14, radius: 0.45, dm: 1, mp: 0.006, window: 5, slow: 0.3, slowDur: 2.5 },
  passive: { mark: 10, weaken: 0.15, speed: 0.05, speedLv: 0.01, max: 3, dur: 10, manaRegen: 0.3, manaRegenLv: 0.01 },
  charge: { max: 0.9, vel: 0.85 },
  orb: { sp: 13, range: 14, radius: 0.9, bounces: [2, 3, 4, 5, 6], bounceRadius: 8,
    damage: [55, 82.5, 138, 165, 193], ap: 0.35, damageMax: [220, 275, 330, 385, 440], apMax: 0.75,
    bounce: [27.5, 55, 82.5, 110, 138], bounceMax: [110, 138, 165, 193, 220], apBounce: 0.45 },
  shield: { dur: 9, shield: [110, 138, 165, 193, 220], ap: 0.35, shieldMax: [347, 402, 457, 512, 567], apMax: 0.65, brokeCdCut: 0.5 },
  nova: { range: [10, 11, 12, 13, 15], def: 6, radius: 6, every: 0.7, warning: 0.4, pick: 1.8,
    slow: [0.22, 0.27, 0.32, 0.37, 0.42], apSlow: 0.003, slowMax: 0.8, slowDur: 3.5,
    silence: [1.9, 2.5, 3.4, 4, 4.5],
    heal: [220, 275, 330, 385, 440], apHeal: 0.3,
    damage: [110, 165, 220, 275, 330], apDamage: 0.45,
    small: { count: 3, radius: 4.5, heal: [138, 193, 248, 303, 358], apHeal: 0.15 },
    empower: { dur: 3, damage: [0.15, 0.175, 0.225, 0.25, 0.275], ap: 0.15, speed: 1.15, size: 1.1,
      shield: { bonus: [110, 138, 165, 193, 220], ap: 0.25, radius: 4.0, fear: [1.3, 1.5, 1.7, 1.9, 2.1], fearVel: 0.3, hpRegen: 0.2, mpRegen: 0.25, regenDur: 2.5 } } },
};
defBalance('PRIEST', PRIEST, ['orb', 'shield', 'nova']);
