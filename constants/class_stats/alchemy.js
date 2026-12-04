defClassBalance('alchemy', {
  wire: 7,
  kind: { alc: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Alchemy Potions',          1.327,     0,  13,      0,    0,      1,   1,   440,  500,    55,       50,      16.5,       71.5,       0,   8.25,     7,    0.825,         1.5 ],
  abilities: [
    ['Healing Potion',            [9, 8.4, 7.7, 7.2, 6.5],         [100, 115, 130, 145, 165]     ],
    ['Stun Potion',               [9, 8.4, 7.7, 7.2, 6.5],         [100, 115, 130, 145, 165]     ],
    ['War Potion',                [9, 8.4, 7.7, 7.2, 6.5],         [100, 115, 130, 145, 165]     ],
  ],
});

const ALC = {
  sp: 14, def: 7, rng: 12, min: 1,
  basic: { r: 2.9 },
  passive: { slow: 0.018, dur: 8, stunStacks: 4, dotStacks: 6, dotDamage: 27.5, dotAp: 0.15, dotTick: 1 },
  heal: { r: 6, dur: 6, tick: 0.5, pct: [0.08, 0.09, 0.101, 0.114, 0.132], apHeal: 0 },
  stun: { r: 4.5, dur: [2, 2.24, 2.58, 2.72, 3.2], damage: [193, 220, 248, 275, 303], ap: 2.4 },
  war: { r: 6, dur: [7, 8.1, 9.2, 10.4, 12.4], cut: 0.4, as: 0.25, dmg: 0.25,
    shield: [193, 248, 303, 358, 413], shieldAp: 0.3, ms: [0.10, 0.11, 0.12, 0.13, 0.14], msAp: 0.001 },
};
defBalance('ALC', ALC, ['heal', 'stun', 'war']);
