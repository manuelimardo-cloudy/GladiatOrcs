defClassBalance('illusion', {
  wire: 13,
  kind: { illu: 1 },
  difficulty: 'expert',
  stats: ['Illusion Orb',
    1.29, // hits per second
    0, // melee arc
    6, // range
    0.025, // extra move speed
    0, // extra attack speed
    1, // dash bars
    390, // health
    360, // mana
    58, // health per level
    45, // mana per level
    9, // AD per level
    62, // AD
    5.25, // health regen
    4.65, // mana regen
    0.925, // health regen per level
    1.3, // mana regen per level
    20, // armor
    25, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Soulmate',
      [7, 6.5, 6, 5.6, 5], // cooldown
      [200, 215, 225, 235, 245], // mana cost
    ],
    ['Shooting Star',
      [4.5, 4.3, 4.1, 3.8, 3.5], // cooldown
      [60, 70, 80, 90, 100], // mana cost
    ],
    ['Magic Nova',
      [12, 11, 10, 9.9, 8.5], // cooldown
      [125, 135, 145, 155, 165], // mana cost
    ],
  ],
});

const ILLUSION = {
  cut: { len: 7, width: 0.28, delay: 0.8, dm: 1, slow: 0.5, slowDur: 0.75, ap: 0.6 },
  clone: { dm: [0.55, 0.58, 0.62, 0.66, 0.73], def: 6, max: 12, manaMover: [70, 80, 90, 100, 110],
    strike: [100, 130, 160, 190, 220], strikeAp: 1, strikeWidth: 3, strikeRadius: 2.8, manaOrc: 0.09, strikeVel: 21,
    shield: [120, 150, 170, 190, 230], shieldAp: 0.8, shieldDur: 6 },
  star: { damage: [130, 165, 200, 235, 270], ap: 0.6, range: 13.5, vel: 49, radius: 2.3, extra: 0.10, dur: 8, max: 4, mana: 0.15 },
  nova: { damage: [145, 170, 195, 225, 250], ap: 1, radius: 5, dur: 5, tick: 0.45, heal: 0.2, apHeal: 0.3, mana: 0.10,
    swapDamage: [20, 30, 40, 50, 60], swapAp: 0.3, swapRadius: 5 },
};
defBalance('ILLUSION', ILLUSION, ['clone', 'star', 'nova']);
const ILLUSION_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('ILLUSION_DAMAGE', ILLUSION_DAMAGE);
