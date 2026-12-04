defClassBalance('druid', {
  wire: 3,
  kind: { druid: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Druid Staff',              1.33333, 100,   2.9,    0,    0,    0,      1,     0,  0,  0,   1,     90,  95,    10,       11,      4,       20,       0,   1.35,     1.2,    0.25,         0.27 ],
  abilities: [
    ['Entangling Roots',          [4.16667, 4, 3.8, 3.5, 3.3],     [26, 28, 30, 32, 34]     ],
    ['Rejuvenate',                [5, 4.5, 4, 3.5, 3],             [14, 16, 18, 20, 22]     ],
    ['Stoneskin',                 [8, 7.5, 7, 6, 5],         [13, 15, 17, 19, 21]     ],
  ],
});

const DRUID = {
  orb: { dm: 0.58, vel: 24, range: 12.15, radius: 2.2, slowDur: 0.2 },
  roots: { def: 7, max: 14, radius: [3, 3.12, 3.5, 3.36, 3.6], damage: [52, 60, 68, 66, 77], ap: 3, dur: 6, pulses: 10, root: [3, 3.24, 3.48, 3.72, 4.2], cast: 1.2 },
  rejuvenate: { heal: [36, 42, 48, 54, 60], apHeal: 0.4, dur: 10, pulses: 20 },
  passive: { dur: 9, max: 4, mana: 1.3, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [35, 40, 45, 50, 55], apShield: 0, r: 6, damage: [34, 36, 38, 40, 42], ap: 2.5 };
defBalance('STONESKIN', STONESKIN);
