defClassBalance('spear', {
  wire: 9,
  kind: { spear: 1 },
  difficulty: 'normal',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Two-Handed Spear',         1.72162,   0,   3,      0,    0,    0,      1,     0,  0,  0,   0.8,   90,  85,    10,       5,      5,       24,       0,   1.6,     1,    0.30,         0.3 ],
  abilities: [
    ['Lunge Attack',              [6, 5.7, 5.4, 5.1, 4.8],         [18, 21, 23, 26, 30]     ],
    ['Multi Thrust',              [14, 12.9, 11.8, 10.6, 9.1],     [21, 24, 27, 30, 35]     ],
    ['Lancer Charge',             [19, 17.5, 16, 14.4, 12.3],      [18, 21, 23, 26, 30]     ],
  ],
});

const SPEAR = {
  passive: { ms: 0.145, dur: 4.5, max: 4 },
  basic: { len: 4.5, w: 1.2 },
  lunge: { dash: 6, speed: 70, delay: 0.4, len: 6, w: 0.3, damage: [70.8, 80, 90, 100, 111], ap: 2 },
  multi: { arc: 100, r: 7, dur: 4, n: 16, damage: [198.6, 220, 235, 245, 255], ap: 7, stacks: 2 },
  charge: { dur: 10, ms: 0.15, msIn: 0.30, seek: 12, cone: 180, r: 5, stun: 1.8, damage: [35, 40, 45, 55, 60], ap: 2, spin: 0.45 },
};
defBalance('SPEAR', SPEAR, ['lunge', 'multi', 'charge']);
