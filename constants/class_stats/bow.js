defClassBalance('bow', {
  wire: 2,
  kind: { bow: 1 },
  difficulty: 'easy',
  stats: ["Hunter's Bow",
    1.287, // hits per second
    0, // melee arc
    16, // range
    0.1, // extra move speed
    0.1, // extra attack speed
    2, // dash bars
    500, // health
    500, // mana
    55, // health per level
    35, // mana per level
    12.1, // AD per level
    35.1, // AD
    7.7, // health regen
    1.2, // mana regen
    1.375, // health regen per level
    2, // mana regen per level
    20, // armor
    26, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Arrow Rain',
      [8, 7.4, 6.9, 6.4, 5.8], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
    ['Piercing Arrow',
      [4.6, 4.3, 4, 3.5, 3], // cooldown
      [60, 65, 70, 75, 80], // mana cost
    ],
    ['Poisoned Arrows',
      [35, 32.2, 29.4, 26.6, 22.8], // cooldown
      [157, 180, 205, 225, 260], // mana cost
    ],
  ],
});

const BOW = {
  arrow: { vel: 29, range: 20.3, slowDur: 5 },
  rain: { def: 6, max: 12, radius: 4, dur: [3.75, 4.12, 4.5, 4.88, 5.44], damage: [326, 363.7, 411.8, 462.8, 535.9], ap: 6, manaExtra: 10 },
  piercing: { damage: [174, 194.9, 220.4, 245.9, 287.1], ap: 3.2, cast: 0.5, vel: 57, range: [25, 26, 27, 28, 30], pillarMult: 0.5 },
  poison: { dur: [30, 32.4, 34.8, 37.2, 42], damageHit: [15.1, 16.9, 19.1, 21.4, 24.9], apHit: 0.3375, damageDot: [21.1, 23.6, 26.5, 29.9, 34.8], apDot: 0.4725,
    dotDur: 3, frenzyInterval: 0.45, frenzyDur: 11.66667 },
};
defBalance('BOW', BOW);
const BOW_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AD', scaling: 'AD' },
  s1: { type: 'AD', scaling: 'AD' },
  s2: { type: 'AD', scaling: 'AD' },
};
defBalance('BOW_DAMAGE', BOW_DAMAGE);
