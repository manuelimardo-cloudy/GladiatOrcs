defClassBalance('druid', {
  wire: 3,
  kind: { druid: 1 },
  difficulty: 'easy',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Druid Staff',              1.33333, 100,   2.9,    0,    0,      1,   1,     500,  475,    55,       55,      22,       110,       0,   7.425,     6,    1.375,         1.35 ],
  abilities: [
    ['Entangling Roots',          [4.16667, 4, 3.8, 3.5, 3.3],     [130, 140, 150, 160, 170]     ],
    ['Rejuvenate',                [5, 4.5, 4, 3.5, 3],             [70, 80, 90, 100, 110]     ],
    ['Stoneskin',                 [8, 7.5, 7, 6, 5],         [65, 75, 85, 95, 105]     ],
  ],
});

const DRUID = {
  orb: { dm: 0.58, vel: 24, range: 12.15, radius: 2.2, slowDur: 0.2 },
  roots: { def: 7, max: 14, radius: [3, 3.12, 3.5, 3.36, 3.6], damage: [286, 330, 374, 363, 424], ap: 3, dur: 6, pulses: 10, root: [3, 3.24, 3.48, 3.72, 4.2], cast: 1.2 },
  rejuvenate: { heal: [198, 231, 264, 297, 330], apHeal: 0.4, dur: 10, pulses: 20 },
  passive: { dur: 9, max: 4, mana: 6.5, ap: 0.005, bonus: 0.04 },
};
defBalance('DRUID', DRUID, ['roots', 'rejuvenate']);
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [193, 220, 248, 275, 303], apShield: 0, r: 6, damage: [187, 198, 209, 220, 231], ap: 2.5 };
defBalance('STONESKIN', STONESKIN);
