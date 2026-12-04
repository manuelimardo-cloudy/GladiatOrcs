defClassBalance('claws', {
  wire: 4,
  kind: { claw: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Claws',                    1.8,      120,   3.2,    0.2,  0.1,  0,      2,     0,  0,  0,   0.70,  120,  110,    12,       5,      4,       18,       0,   1.7,     1.55,    0.3,         0.30 ],
  abilities: [
    ['Bloodthirst',               [20, 18.4, 16.8, 15.2, 13],      [31.25, 36, 41, 45, 52]  ],
    ['Rip',                       [6, 5.7, 5.4, 5.1, 4.8],         [18.75, 22, 24, 27, 31]  ],
    ['Piercing Strike',           [5, 4, 3.5, 3.2, 3],         [20.5, 24, 25, 26, 28]   ],
  ],
});

const CLAWS = {
  sed: { dur: [13, 14, 15.1, 16.1, 18.2], steal: [0.25, 0.28, 0.32, 0.35, 0.41], apSteal: 0 },
  rip: { strikes: 6, every: 0.15, damage: [30, 34, 38, 42, 46], ap: 1.7, arc: 110, range: 5.5 },
  stab: { charge: 0.9, damageMin: [17.01, 19, 21, 24, 28], apMin: 1, damageMax: [85.05, 95, 107, 121, 140], apMax: 5, lenMin: 5, lenMax: 13, width: 0.6, velCharging: 0.5, slowDur: 2 },
};
defBalance('CLAWS', CLAWS);
