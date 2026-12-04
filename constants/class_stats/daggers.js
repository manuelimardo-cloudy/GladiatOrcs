defClassBalance('daggers', {
  wire: 12,
  kind: { dagger: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Dual Daggers',             3.5,  70,   2.3,      0.15,    0,      3,   0.32,   500,  400,    60.5,       50,      28.05,       132,       0,   9.9,     9.5,    1.65,         1.5 ],
  abilities: [
    ['Evil Blade',                [11, 10.2, 9.5, 8.8, 7.9],       [90, 100, 115, 130, 145]     ],
    ['Stealth',                   [14, 12.9, 11.8, 10.6, 9.1],     [120, 130, 140, 160, 180]     ],
    ['Stab & Slash',              [25, 23, 21, 19, 16.2],          [125, 145, 160, 180, 205]     ],
  ],
});

const DAGGERS = {
  back: { extra: 0.45, arc: 180 },
  blade: { range: 15, width: 0.4, dur: 10, vel: 0.2, slow: 0.80, healthMax: [0.225, 0.25, 0.275, 0.3, 0.325], ap: 0.5, damageDur: 5, pulses: 10 },
  stealth: { dur: 8, sinDamage: 5, vel: 0.64, attack: [5, 6, 6.5, 7, 7.5], power: 2,
    heal: [0.2, 0.225, 0.25, 0.275, 0.3], apHeal: 0.001, healDur: 3 },
  slash: { arc: 180, range: 7, damage: [462, 517, 572, 627, 682], ap: 2 },
};
defBalance('DAGGERS', DAGGERS, ['blade', 'stealth', 'slash']);
