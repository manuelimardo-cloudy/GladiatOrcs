defClassBalance('illusion', {
  wire: 13,
  kind: { illu: 1 },
  difficulty: 'expert',
  stats: ['Illusion Orb',
    1.26, // hits per second
    0, // melee arc
    6, // range
    0.025, // extra move speed
    0, // extra attack speed
    1, // dash bars
    400, // health
    350, // mana
    61.5, // health per level
    40, // mana per level
    10.75, // AD per level
    90, // AD
    5.25, // health regen
    4.65, // mana regen
    0.925, // health regen per level
    0.8, // mana regen per level
    21, // armor
    28, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Soulmate',
      [7, 6.5, 6, 5.6, 5], // cooldown
      [200, 215, 225, 235, 245], // mana cost
    ],
    ['Shooting Star',
      [3.8, 3.5, 3.2, 3.4, 3.2], // cooldown
      [50, 60, 75, 85, 95], // mana cost
    ],
    ['Magic Nova',
      [12, 11, 10, 9.9, 8.5], // cooldown
      [125, 135, 145, 155, 165], // mana cost
    ],
  ],
});

const ILLUSION = {
  cut: { len: 6, width: 0.35, delay: 0.7, dm: 1, slow: 0.5, slowDur: 0.75, ap: 0.6 },
  clone: { dm: [0.55, 0.58, 0.62, 0.66, 0.73], def: 6, max: 12, manaMover: [70, 80, 90, 100, 110],
    strike: [185, 210, 240, 268, 290], strikeAp: 1.8, strikeWidth: 1.5, strikeRadius: 2.8, manaOrc: 0.08, strikeVel: 20,
    shield: [130, 190, 250, 300, 350], shieldAp: 0.8, shieldDur: 6 },
  star: { damage: [168, 188, 228, 268, 300], ap: 1, range: 14, vel: 45, radius: 2.5, extra: 0.10, dur: 8, max: 4, mana: 0.15 },
  nova: { damage: [145, 165, 185, 205, 250], ap: 1.7, radius: 5, dur: 5, tick: 0.45, heal: 0.2, apHeal: 0.3, mana: 0.10,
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
