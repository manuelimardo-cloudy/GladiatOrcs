defClassBalance('bow', {
  wire: 2,
  kind: { bow: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ["Hunter's Bow",             1.287,       0,  16,      0.1,    0.1,      2,   0.90,  500,  500,    55,       35,      20.9,       60.5,       1.3,   7.7,     1.2,    1.375,         2 ],
  abilities: [
    ['Arrow Rain',                [8, 7.4, 6.9, 6.4, 5.8],         [125, 145, 160, 180, 205]     ],
    ['Piercing Arrow',            [4.6, 4.3, 4, 3.5, 3],           [60, 65, 70, 75, 80]      ],
    ['Poisoned Arrows',           [35, 32.2, 29.4, 26.6, 22.8],    [157, 180, 205, 225, 260]  ],
  ],
});

const BOW = {
  arrow: { vel: 29, range: 20.3, slowDur: 5 },
  rain: { def: 6, max: 12, radius: 4, dur: [3.75, 4.12, 4.5, 4.88, 5.44], damage: [562, 627, 710, 798, 924], ap: 6, manaExtra: 10 },
  piercing: { damage: [300, 336, 380, 424, 495], ap: 3.2, cast: 0.5, vel: 57, range: [25, 26, 27, 28, 30], pillarMult: 0.5 },
  poison: { dur: [30, 32.4, 34.8, 37.2, 42], damageHit: [25.988, 29.15, 33, 36.85, 42.9], apHit: 0.3375, damageDot: [36.383, 40.7, 45.65, 51.5, 60], apDot: 0.4725,
    dotDur: 3, frenzyInterval: 0.45, frenzyDur: 11.66667 },
};
defBalance('BOW', BOW);
