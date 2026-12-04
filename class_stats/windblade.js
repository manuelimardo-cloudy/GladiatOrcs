defClassBalance('windblade', {
  wire: 15,
  kind: { wind: 1 },
  difficulty: 'normal',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Windblade Master',         1.9,     100,   2.8,    0.1,    0,    0,        2,     0,  0,  0,   0.45,  74,  105,    12,       10,      4.2,       20,       0,   1.1,     0.2,    0.25,         0.23 ],
  abilities: [
    ['Cut Clone',                 [14, 10.2, 9.5, 8.8, 7.9],       [20, 25, 28, 29, 33]     ],
    ['Wind Cuts',                 [9, 6.5, 6, 5.6, 5],             [20, 23, 25, 26, 30]     ],
    ['Wind Leap',                 [16, 14.7, 13.4, 12.2, 10.4],    [30, 34, 40, 44, 50]     ],
  ],
});

const WINDBLADE = {
  combo: { dm: [1, 0.7, 1.6], window: 1.8, cooldown: 0.6, warning: 0.15 },
  cut: { range: 15, vel: 28, width: 0.75 },
  bleed: { damage: 65, ap: 0.15, dur: 3, every: 0.5, healOrc: 0.6, healMonster: 0.15 },
  passive: { apVel: 0.0005, steal: 0.04, apSteal: 0.001, stealDur: 3 },
  deflect: { active: true, cooldown: 8, window: 0.18, rangeExtra: 0.4, dm: 1 },
  clone: { dist: 12, vel: 60, width: 1.8, delay: 1, velClone: 95, damage1: [40, 45, 48, 50, 58], ap1: 0.2, damage2: [65, 75, 85, 95, 105], ap2: 0.55, slow: 0.8, slowDur: 2 },
  cuts: { dur: 6, attacks: 5, extra: [0.1, 0.14, 0.18, 0.22, 0.25], apExtra: 0.003 },
  jump: { def: 7, max: 11, air: 1, radius: 4.5, damage: [45, 55, 60, 85, 99], ap: 1, cloneDamage: [10, 11, 13, 14, 16], cloneAp: 0.15, strikes: 4, apStrikes: 0.02, every: 0.5, velClone: 2, rangeClone: 1.4, cloneHealth: 25 },
};
defBalance('WINDBLADE', WINDBLADE, ['clone', 'cuts', 'jump']);
