defClassBalance('daggers', {
  wire: 12,
  kind: { dagger: 1 },
  difficulty: 'hard',
  stats: ['Dual Daggers',
    3.5, // hits per second
    70, // melee arc
    2.3, // range
    0.15, // extra move speed
    0, // extra attack speed
    3, // dash bars
    500, // health
    400, // mana
    60.5, // health per level
    50, // mana per level
    28.05, // AD per level
    132, // AD
    9.9, // health regen
    9.5, // mana regen
    1.65, // health regen per level
    1.5, // mana regen per level
    18, // armor
    20, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Evil Blade',
      [11, 10.2, 9.5, 8.8, 7.9], // cooldown
      [90, 100, 115, 130, 145], // mana cost
    ],
    ['Stealth',
      [14, 12.9, 11.8, 10.6, 9.1], // cooldown
      [120, 130, 140, 160, 180], // mana cost
    ],
    ['Stab & Slash',
      [25, 23, 21, 19, 16.2], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const DAGGERS = {
  back: { extra: 0.45, arc: 180 },
  blade: { range: 15, width: 0.4, dur: 10, vel: 0.2, slow: 0.80, healthMax: [0.225, 0.25, 0.275, 0.3, 0.325], ap: 0.5, damageDur: 5, pulses: 10 },
  stealth: { dur: 8, sinDamage: 5, vel: 0.64, attack: [5, 6, 6.5, 7, 7.5], power: 2,
    heal: [0.2, 0.225, 0.25, 0.275, 0.3], apHeal: 0.001, healDur: 3 },
  slash: { range: 7, width: 0.8, delay: 0.1, markDur: 5, damage: [462, 517, 572, 627, 682], ap: 2 },
};
defBalance('DAGGERS', DAGGERS, ['blade', 'stealth', 'slash']);
