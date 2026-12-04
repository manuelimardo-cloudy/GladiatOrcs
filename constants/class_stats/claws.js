defClassBalance('claws', {
  wire: 4,
  kind: { claw: 1 },
  difficulty: 'easy',
  stats: ['Claws',
    1.8, // hits per second
    120, // melee arc
    3.2, // range
    0.1, // extra move speed
    0, // extra attack speed
    2, // dash bars
    600, // health
    450, // mana
    56, // health per level
    28, // mana per level
    24, // AD per level
    80, // AD
    8.35, // health regen
    6, // mana regen
    1.45, // health regen per level
    1.3, // mana regen per level
    24, // armor
    20, // magic resist
    0, // ability power
    0, // ability power per level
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
  rip: { strikes: 5, every: 0.2, damage: [90, 100, 110, 120, 135], ap: 1.7, arc: 100, range: 5 },
  stab: { charge: 1.3, damageMin: [93.5, 105, 116, 132, 154], apMin: 1, damageMax: [220, 230, 240, 250, 280], apMax: 5, lenMin: 4, lenMax: 12, width: 0.5, velCharging: 0.4, slowDur: 2 },
};
defBalance('CLAWS', CLAWS);
