defClassBalance('illusion', {
  wire: 13,
  kind: { illu: 1 },
  difficulty: 'expert',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Illusion Orb',             1.36,     0,   8,      0.05,    0,      1,   0.75,  500,  350,    49.5,       75,      13.75,       110,       0,   8.25,     6.65,    0.825,         0.6 ],
  abilities: [
    ['Soulmate',                  [7, 6.5, 6, 5.6, 5],             [200, 215, 225, 235, 245]     ],
    ['Shooting Star',             [3.8, 3.5, 3.2, 3.4, 3.2],         [50, 60, 75, 85, 95]     ],
    ['Magic Nova',                [12, 11, 10, 9.9, 8.5],        [125, 135, 145, 155, 165]     ],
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
