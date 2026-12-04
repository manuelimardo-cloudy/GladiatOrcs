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
    10, // AD per level
    26, // AD
    7.15, // health regen
    7, // mana regen
    0.825, // health regen per level
    1.15, // mana regen per level
    19, // armor
    26, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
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
  passive: { strikes: 4, pct: 0.23, minExtra: 70, markDur: 7 },
  bolt: { sp: 45, rng: 18.5, mp: 0.012 },
  shield: { dur: 9, shield: [220, 275, 330, 385, 440], apShield: 0.7, low: 0.5, lowBonus: 0.5, r: 5, damage: [220, 264, 308, 352, 413], ap: 2, root: 1.5 },
  skel: { amount: [1, 2, 3, 4, 5], hp: 120, dur: 8.7, damage: 85, ap: 1.6, iv: 1.6, seek: 19, spd: 1.3, size: 0.7375, rad: 0.875, reach: 0.6 },
  hook: { sp: 12.9, rng: 35, w: 0.8, damage: [385, 440, 495, 550, 578], ap: 1.5, root: 4.5, boost: 1.52, boostBy: 0.4, leap: 0.4 },
};
defBalance('NECRO', NECRO, ['shield', 'skel', 'hook']);
