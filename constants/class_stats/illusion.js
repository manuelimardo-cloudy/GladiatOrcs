defClassBalance('illusion', {
  wire: 13,
  kind: { illu: 1 },
  difficulty: 'expert',
  stats: ['Illusion Orb',
    1.36, // hits per second
    0, // melee arc
    8, // range
    0.05, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.75, // arena damage mult
    500, // health
    350, // mana
    49.5, // health per level
    75, // mana per level
    13.75, // AD per level
    110, // AD
    0, // arena skill mult
    8.25, // health regen
    6.65, // mana regen
    0.825, // health regen per level
    0.6, // mana regen per level
    24, // armor
    28, // magic resist
    0, // ability power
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
  cut: { len: 7, width: 0.45, delay: 0.65, dm: 1, slow: 0.5, slowDur: 0.75 },
  clone: { dm: [0.55, 0.58, 0.62, 0.66, 0.73], def: 6, max: 12, manaMover: [50, 60, 65, 70, 80],
    strike: [165, 193, 220, 248, 275], strikeAp: 1.8, strikeWidth: 1.5, strikeRadius: 2.8, manaOrc: 0.08, strikeVel: 24,
    shield: [110, 165, 220, 275, 330], shieldAp: 0.7, shieldDur: 6 },
  star: { damage: [248, 275, 314, 352, 407], ap: 1, range: 14, vel: 45, radius: 2.5, extra: 0.10, dur: 8, max: 4, mana: 0.15 },
  nova: { damage: [165, 220, 275, 330, 385], ap: 1.7, radius: 5.2, dur: 6, tick: 0.3, heal: 0.15, apHeal: 0.3, mana: 0.10 },
};
defBalance('ILLUSION', ILLUSION, ['clone', 'star', 'nova']);
