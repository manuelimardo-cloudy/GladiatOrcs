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
    1, // dash bars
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
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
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
    ['Bear Trap',
      [30, 29, 28, 24, 20], // cooldown
      [157, 180, 205, 225, 260], // mana cost
    ],
  ],
});

const BOW = {
  arrow: { vel: 29, range: 20.3, slowDur: 5 },
  rain: { def: 6, max: 12, radius: 4, dur: [3.75, 4.12, 4.5, 4.88, 5.44], damage: [140, 160, 180, 200, 220], ap: 3, manaExtra: 10 },
  piercing: { damage: [100, 110, 120, 130, 140], ap: 1.5, cast: 0.5, vel: 57, range: [25, 26, 27, 28, 30], pillarMult: 0.5, backJump: 4, resistIgnore: 0.5 },
  trap: { armDelay: 1, root: 2, duration: 20, radius: 1.1, focusStacks: 3, basicCdReduce: 1 },
  passive: { attackSpeed: 0.1, dur: 4, maxStacks: 5 },
};
defBalance('BOW', BOW);
const BOW_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AD', scaling: 'AD' },
  s1: { type: 'AP', scaling: 'AD' },
};
defBalance('BOW_DAMAGE', BOW_DAMAGE);
