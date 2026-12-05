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
    375, // health
    525, // mana
    58, // health per level
    30, // mana per level
    5.8, // AD per level
    15.1, // AD
    4.15, // health regen
    7, // mana regen
    0.725, // health regen per level
    1.05, // mana regen per level
    19, // armor
    26, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Bone Shield',
      [10, 9.3, 8.6, 8, 7.2], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Summon Skeletons',
      [30, 28, 26, 24, 22], // cooldown
      [160, 180, 200, 220, 240], // mana cost
    ],
    ['Shadow Hook',
      [20, 18.4, 16.8, 15.2, 13], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const NECRO = {
  passive: { strikes: 4, pct: 0.1334, minExtra: 40.6, markDur: 7 },
  bolt: { sp: 45, rng: 18.5, mp: 0.012, ap: 0.6 },
  shield: { dur: 9, shield: [134.2, 167.8, 201.3, 234.9, 268.4], apShield: 0.427, low: 0.5, lowBonus: 0.5, r: 5, damage: [127.6, 153.1, 178.6, 204.2, 239.5], ap: 1.16, root: 1.05 },
  skel: { amount: [1, 2, 3, 4, 5], hp: 120, dur: 8.7, damage: 49.3, ap: 0.928, iv: 1.6, seek: 19, spd: 1.3, size: 0.7375, rad: 0.875, reach: 0.6 },
  hook: { sp: 12.9, rng: 35, w: 0.8, damage: [223.3, 255.2, 287.1, 319, 335.2], ap: 0.87, root: 3.15, boost: 1.52, boostBy: 0.4, leap: 0.4 },
};
defBalance('NECRO', NECRO, ['shield', 'skel', 'hook']);
const NECRO_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP' },
};
defBalance('NECRO_DAMAGE', NECRO_DAMAGE);
