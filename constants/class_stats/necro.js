defClassBalance('necro', {
  wire: 11,
  kind: { necro: 1 },
  difficulty: 'normal',
  stats: ['Necromancer Rod',
    1.84234, // hits per second
    0, // melee arc
    17, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    0.58, // arena damage mult
    385, // health
    525, // mana
    44, // health per level
    30, // mana per level
    11, // AD per level
    66, // AD
    0, // arena skill mult
    7.15, // health regen
    9, // mana regen
    0.825, // health regen per level
    1.25, // mana regen per level
    20, // armor
    26, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Bone Shield',
      [10, 9.3, 8.6, 8, 7.2], // cooldown
      [100, 115, 130, 145, 165], // mana cost
    ],
    ['Summon Skeletons',
      [18, 16.6, 15.1, 13.7, 11.7], // cooldown
      [110, 125, 145, 160, 180], // mana cost
    ],
    ['Shadow Hook',
      [20, 18.4, 16.8, 15.2, 13], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
  ],
});

const NECRO = {
  passive: { strikes: 3, pct: 0.06, minExtra: 138, markDur: 5 },
  bolt: { sp: 50, rng: 16.5, mp: 0.01 },
  shield: { dur: 14, shield: [220, 275, 330, 385, 440], apShield: 0.6, low: 0.5, lowBonus: 0.5, r: 5, damage: [220, 264, 308, 352, 413], ap: 2, root: 1.5 },
  skel: { amount: [2, 3, 4, 5, 6], hp: 193, dur: 9, damage: 144, ap: 1.6, iv: 1.4, seek: 15, spd: 1.4, size: 0.9375, rad: 0.875, reach: 0.5 },
  hook: { sp: 13.5, rng: 30, w: 0.7, damage: [385, 440, 495, 550, 578], ap: 1.5, root: 4.5, boost: 1, boostBy: 0.30, leap: 0.3 },
};
defBalance('NECRO', NECRO, ['shield', 'skel', 'hook']);
