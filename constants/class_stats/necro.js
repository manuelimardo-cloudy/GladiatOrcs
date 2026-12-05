defClassBalance('necro', {
  wire: 11,
  kind: { necro: 1 },
  difficulty: 'normal',
  stats: ['Necromancer Rod',
    1.74234, // hits per second
    0, // melee arc
    17, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    365, // health
    525, // mana
    60, // health per level
    30, // mana per level
    1, // AD per level
    1, // AD
    4.15, // health regen
    7, // mana regen
    0.725, // health regen per level
    1.05, // mana regen per level
    14, // armor
    22, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    1, // armor per level
    1, // magic resist per level
    0.09, // movement speed reduction while attacking
  ],
  abilities: [
    ['Bone Shield',
      [9, 9, 8, 8, 7], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Summon Skeletons',
      [27, 25, 25, 22.5, 20], // cooldown
      [160, 180, 200, 220, 260], // mana cost
    ],
    ['Shadow Hook',
      [18, 18, 16, 16, 14], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const NECRO = {
  passive: { strikes: 3, pct: 0.124, minExtra: 30.6, markDur: 10 },
  bolt: { sp: 48, rng: 17, mp: 0.011, ap: 0.11 },
  shield: { dur: 11, shield: [114.2, 132.8, 188, 244, 310], apShield: 0.527, low: 0.5, lowBonus: 0.5, r: 5, damage: [180.6, 200.1, 250.6, 300.2, 350.5], ap: 0.11, root: 1.05 },
  skel: { amount: [2, 3, 4, 5, 6], hp: 150, dur: 7.5, damage: 10, ap: 0.15, iv: 1.8, seek: 22, spd: 1.2, size: 0.8375, rad: 0.875, reach: 0.9 },
  hook: { sp: 12.9, rng: 30, w: 1, damage: [150.3, 165.2, 250.1, 300, 350.2], ap: 0.87, root: 3.5, boost: 3.52, boostBy: 0.8, leap: 0.4 },
};
defBalance('NECRO', NECRO, ['shield', 'skel', 'hook']);
const NECRO_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP' },
};
defBalance('NECRO_DAMAGE', NECRO_DAMAGE);
