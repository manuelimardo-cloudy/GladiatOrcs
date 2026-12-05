defClassBalance('ice', {
  wire: 10,
  kind: { ice: 1 },
  difficulty: 'normal',
  stats: ['Ice Staff',
    0.9012, // hits per second
    0, // melee arc
    11, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    450, // health
    550, // mana
    50, // health per level
    55, // mana per level
    1, // AD per level
    5, // AD
    5.7, // health regen
    6, // mana regen
    1.1, // health regen per level
    1.15, // mana regen per level
    21, // armor
    26.5, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Cold Wave',
      [9, 9, 8, 8, 7], // cooldown
      [120, 135, 150, 165, 180], // mana cost
    ],
    ['Blizzard',
      [14, 12.9, 11.8, 10.6, 9.1], // cooldown
      [180, 190, 200, 210, 220], // mana cost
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
  ball: { r: 2.3, size: 0.42, sp: 14, rng: 12, dm: 1, mp: 0.025, ap: 1, slow: 0.05, stacks: 3, slowDur: 4 },
  wave: { strikes: 3, every: 1.2, sp: 23, rng: 14, size: 0.5, r: 2, damage: [70, 75, 80, 85, 90], ap: 0.15, root: 0.9 },
  blizzard: { r: 4.4, def: 6, rng: 14, dur: 5.5, damage: [40, 50, 75, 90, 125], ap: 0.07, tick: 0.3, slow: 0.45, slowDur: 0.1 },
  cube: { dur: [3.5, 3.78, 4.06, 4.34, 4.9], r: 2, mana: 0.45, min: 0.5 },
};
defBalance('ICE', ICE, ['wave', 'blizzard', 'cube']);
const ICE_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
};
defBalance('ICE_DAMAGE', ICE_DAMAGE);
