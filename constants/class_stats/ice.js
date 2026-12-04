defClassBalance('ice', {
  wire: 10,
  kind: { ice: 1 },
  difficulty: 'expert',
  stats: ['Ice Staff',
    0.9012, // hits per second
    0, // melee arc
    11, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.6, // arena damage mult
    500, // health
    575, // mana
    55, // health per level
    55, // mana per level
    33, // AD per level
    171, // AD
    0, // arena skill mult
    7.7, // health regen
    7, // mana regen
    1.1, // health regen per level
    1.25, // mana regen per level
    20, // armor
    26, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Cold Wave',
      [6, 5.7, 5.4, 5.1, 4.8], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Blizzard',
      [14, 12.9, 11.8, 10.6, 9.1], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
    ['Ice Cube',
      [20, 18.4, 16.8, 15.2, 13], // cooldown
      [175, 200, 230, 255, 290], // mana cost
    ],
  ],
});

const ICE = {
  passive: 0.15,
  chill: { dur: 8, slow: 0.85 },
  ball: { r: 2.5, size: 0.42, sp: 13, rng: 12, dm: 1, mp: 0.025, slow: 0.05, stacks: 3, slowDur: 4 },
  wave: { strikes: 3, every: 1.1, sp: 27, rng: 18, size: 0.7, r: 2.6, damage: [132, 143, 160, 176, 204], ap: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, damage: [323, 363, 407, 457, 534], ap: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },
  cube: { dur: [3.5, 3.78, 4.06, 4.34, 4.9], r: 2, mana: 0.4, min: 0.5 },
};
defBalance('ICE', ICE, ['wave', 'blizzard', 'cube']);
