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
    1, // AD per level
    5, // AD
    5.25, // health regen
    4.65, // mana regen
    0.925, // health regen per level
    1.4, // mana regen per level
    17, // armor
    23, // magic resist
    50, // ability power
    6, // ability power per level
    0, // crit chance
    0.3, // armor per level
    1, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Soulmate',
      [7, 6.5, 6, 5.6, 5], // cooldown
      [300, 315, 330, 345, 360], // mana cost
    ],
    ['Shooting Star',
      [4.5, 4.3, 4.1, 3.8, 3.5], // cooldown
      [50, 60, 80, 90, 110], // mana cost
    ],
    ['Magic Nova',
      [10, 10, 10, 10, 10], // cooldown
      [125, 135, 145, 155, 165], // mana cost
    ],
  ],
});

const ILLUSION = {
  cut: { len: 6, width: 0.29, delay: 1.3, dm: 1, slow: 0.5, slowDur: 1.6, ap: 1.3 },
  clone: { dm: [0.45, 0.48, 0.52, 0.56, 0.63], def: 6, max: 12.3, manaMover: [70, 80, 90, 100, 110],
    strike: [90, 110, 130, 150, 170], strikeAp: 0.6, strikeWidth: 2, strikeRadius: 2.8, manaOrc: 0.08, strikeVel: 25,
    shield: [120, 140, 160, 180, 200], shieldAp: 0.8, shieldDur: 6 },
  star: { damage: [90, 100, 110, 120, 160], ap: 0.25, range: 13.5, vel: 38, radius: 2.3, extra: 0.08, dur: 8, max: 6, mana: 0.15 },
  nova: { damage: [20, 22, 25, 28, 35], ap: 0.007, radius: 5, dur: 8.5, tick: 0.45, heal: 0.2, apHeal: 0.3, mana: 0.10,
    swapDamage: [60, 80, 125, 160, 200], swapAp: 0.6, swapRadius: 6 },
};
defBalance('ILLUSION', ILLUSION, ['clone', 'star', 'nova']);
const ILLUSION_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
};
defBalance('ILLUSION_DAMAGE', ILLUSION_DAMAGE);
