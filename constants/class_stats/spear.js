defClassBalance('spear', {
  wire: 9,
  kind: { spear: 1 },
  difficulty: 'normal',
  stats: ['Two-Handed Spear',
    1.72162, // hits per second
    0, // melee arc
    3, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.8, // arena damage mult
    500, // health
    425, // mana
    55, // health per level
    25, // mana per level
    27.5, // AD per level
    132, // AD
    0, // arena skill mult
    8.8, // health regen
    5, // mana regen
    1.65, // health regen per level
    1.5, // mana regen per level
    35, // armor
    35, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Lunge Attack',
      [6, 5.7, 5.4, 5.1, 4.8], // cooldown
      [90, 105, 115, 130, 150], // mana cost
    ],
    ['Multi Thrust',
      [14, 12.9, 11.8, 10.6, 9.1], // cooldown
      [105, 120, 135, 150, 175], // mana cost
    ],
    ['Lancer Charge',
      [19, 17.5, 16, 14.4, 12.3], // cooldown
      [90, 105, 115, 130, 150], // mana cost
    ],
  ],
});

const SPEAR = {
  passive: { ms: 0.145, dur: 4.5, max: 4 },
  basic: { len: 4.5, w: 1.2 },
  lunge: { dash: 6, speed: 70, delay: 0.4, len: 6, w: 0.3, damage: [390, 440, 495, 550, 611], ap: 2 },
  multi: { arc: 100, r: 7, dur: 4, n: 16, damage: [1093, 1210, 1293, 1348, 1403], ap: 7, stacks: 2 },
  charge: { dur: 10, ms: 0.15, msIn: 0.30, seek: 12, cone: 180, r: 5, stun: 1.8, damage: [193, 220, 248, 303, 330], ap: 2, spin: 0.45 },
};
defBalance('SPEAR', SPEAR, ['lunge', 'multi', 'charge']);
