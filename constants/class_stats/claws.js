defClassBalance('claws', {
  wire: 4,
  kind: { claw: 1 },
  difficulty: 'easy',
  stats: ['Claws',
    1.8, // hits per second
    120, // melee arc
    3.2, // range
    0.2, // extra move speed
    0.1, // extra attack speed
    2, // dash bars
    0.70, // arena damage mult
    650, // health
    550, // mana
    66, // health per level
    25, // mana per level
    22, // AD per level
    99, // AD
    0, // arena skill mult
    9.35, // health regen
    7.75, // mana regen
    1.65, // health regen per level
    1.5, // mana regen per level
    35, // armor
    35, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Bloodthirst',
      [20, 18.4, 16.8, 15.2, 13], // cooldown
      [157, 180, 205, 225, 260], // mana cost
    ],
    ['Rip',
      [6, 5.7, 5.4, 5.1, 4.8], // cooldown
      [94, 110, 120, 135, 155], // mana cost
    ],
    ['Piercing Strike',
      [5, 4, 3.5, 3.2, 3], // cooldown
      [103, 120, 125, 130, 140], // mana cost
    ],
  ],
});

const CLAWS = {
  sed: { dur: [13, 14, 15.1, 16.1, 18.2], steal: [0.25, 0.28, 0.32, 0.35, 0.41], apSteal: 0 },
  rip: { strikes: 6, every: 0.15, damage: [165, 187, 209, 231, 253], ap: 1.7, arc: 110, range: 5.5 },
  stab: { charge: 0.9, damageMin: [93.5, 105, 116, 132, 154], apMin: 1, damageMax: [468, 523, 589, 666, 770], apMax: 5, lenMin: 5, lenMax: 13, width: 0.6, velCharging: 0.5, slowDur: 2 },
};
defBalance('CLAWS', CLAWS);
