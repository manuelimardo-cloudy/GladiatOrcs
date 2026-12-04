defClassBalance('bow', {
  wire: 2,
  kind: { bow: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ["Hunter's Bow",             1.287,       0,  16,      0.1,    0.1,    0,      2,     0,  0,  0,   0.90,  90,  100,    10,       7,      3.8,       11,       1.3,   1.4,     0.24,    0.25,         0.4 ],
  abilities: [
    ['Arrow Rain',                [8, 7.4, 6.9, 6.4, 5.8],         [25, 29, 32, 36, 41]     ],
    ['Piercing Arrow',            [4.6, 4.3, 4, 3.5, 3],           [12, 13, 14, 15, 16]      ],
    ['Poisoned Arrows',           [35, 32.2, 29.4, 26.6, 22.8],    [31.25, 36, 41, 45, 52]  ],
  ],
});

const BOW = {
  arrow: { vel: 29, range: 20.3, slowDur: 5 },
  rain: { def: 6, max: 12, radius: 4, dur: [3.75, 4.12, 4.5, 4.88, 5.44], damage: [102.06, 114, 129, 145, 168], ap: 6, manaExtra: 2 },
  piercing: { damage: [54.432, 61, 69, 77, 90], ap: 3.2, cast: 0.5, vel: 57, range: [25, 26, 27, 28, 30], pillarMult: 0.5 },
  poison: { dur: [30, 32.4, 34.8, 37.2, 42], damageHit: [4.725, 5.3, 6, 6.7, 7.8], apHit: 0.3375, damageDot: [6.615, 7.4, 8.3, 9.4, 10.9], apDot: 0.4725,
    dotDur: 3, frenzyInterval: 0.45, frenzyDur: 11.66667 },
};
defBalance('BOW', BOW);
