defClassBalance('claws', {
  wire: 4,
  kind: { claw: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Claws',                    1.8,      120,   3.2,    0.2,  0.1,      2,   0.70,  650,  550,    66,       25,      22,       99,       0,   9.35,     7.75,    1.65,         1.5 ],
  abilities: [
    ['Bloodthirst',               [20, 18.4, 16.8, 15.2, 13],      [157, 180, 205, 225, 260]  ],
    ['Rip',                       [6, 5.7, 5.4, 5.1, 4.8],         [94, 110, 120, 135, 155]  ],
    ['Piercing Strike',           [5, 4, 3.5, 3.2, 3],         [103, 120, 125, 130, 140]   ],
  ],
});

const CLAWS = {
  sed: { dur: [13, 14, 15.1, 16.1, 18.2], steal: [0.25, 0.28, 0.32, 0.35, 0.41], apSteal: 0 },
  rip: { strikes: 6, every: 0.15, damage: [165, 187, 209, 231, 253], ap: 1.7, arc: 110, range: 5.5 },
  stab: { charge: 0.9, damageMin: [93.5, 105, 116, 132, 154], apMin: 1, damageMax: [468, 523, 589, 666, 770], apMax: 5, lenMin: 5, lenMax: 13, width: 0.6, velCharging: 0.5, slowDur: 2 },
};
defBalance('CLAWS', CLAWS);
