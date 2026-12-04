defClassBalance('illusion', {
  wire: 13,
  kind: { illu: 1 },
  difficulty: 'expert',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Illusion Orb',             1.36,     0,   8,      0.05,    0,    0.05,      1,     0,  0,  0,   0.75,  90,  70,    9,       15,      2.5,       20,       0,   1.5,     1.33,    0.15,         0.12 ],
  abilities: [
    ['Soulmate',                  [7, 6.5, 6, 5.6, 5],             [40, 43, 45, 47, 49]     ],
    ['Shooting Star',             [3.8, 3.5, 3.2, 3.4, 3.2],         [10, 12, 15, 17, 19]     ],
    ['Magic Nova',                [12, 11, 10, 9.9, 8.5],        [25, 27, 29, 31, 33]     ],
  ],
});

const ILLUSION = {
  cut: { len: 7, width: 0.45, delay: 0.65, dm: 1, slow: 0.5, slowDur: 0.75 },
  clone: { dm: [0.55, 0.58, 0.62, 0.66, 0.73], def: 6, max: 12, manaMover: [10, 12, 13, 14, 16],
    strike: [30, 35, 40, 45, 50], strikeAp: 1.8, strikeWidth: 1.5, strikeRadius: 2.8, manaOrc: 0.08, strikeVel: 24,
    shield: [20, 30, 40, 50, 60], shieldAp: 0.7, shieldDur: 6 },
  star: { damage: [45, 50, 57, 64, 74], ap: 1, range: 14, vel: 45, radius: 2.5, extra: 0.10, dur: 8, max: 4, mana: 0.15 },
  nova: { damage: [30, 40, 50, 60, 70], ap: 1.7, radius: 5.2, dur: 6, tick: 0.3, heal: 0.15, apHeal: 0.3, mana: 0.10 },
};
defBalance('ILLUSION', ILLUSION, ['clone', 'star', 'nova']);
