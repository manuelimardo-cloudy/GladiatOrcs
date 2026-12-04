defClassBalance('necro', {
  wire: 11,
  kind: { necro: 1 },
  difficulty: 'normal',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Necromancer Rod',          1.84234,   0,  17,      0,    0,    0,      1,     0,  0,  0,   0.58,   70,  105,    8,       6,      2,       12,       0,   1.3,     1.8,    0.15,         0.25 ],
  abilities: [
    ['Bone Shield',               [10, 9.3, 8.6, 8, 7.2],          [20, 23, 26, 29, 33]     ],
    ['Summon Skeletons',          [18, 16.6, 15.1, 13.7, 11.7],    [22, 25, 29, 32, 36]     ],
    ['Shadow Hook',             [20, 18.4, 16.8, 15.2, 13],      [25, 29, 32, 36, 41]     ],
  ],
});

const NECRO = {
  passive: { strikes: 3, pct: 0.06, minExtra: 25, markDur: 5 },
  bolt: { sp: 50, rng: 16.5, mp: 0.01 },
  shield: { dur: 14, shield: [40, 50, 60, 70, 80], apShield: 0.6, low: 0.5, lowBonus: 0.5, r: 5, damage: [40, 48, 56, 64, 75], ap: 2, root: 1.5 },
  skel: { amount: [2, 3, 4, 5, 6], hp: 35, dur: 9, damage: 26.086, ap: 1.6, iv: 1.4, seek: 15, spd: 1.4, size: 0.9375, rad: 0.875, reach: 0.5 },
  hook: { sp: 13.5, rng: 30, w: 0.7, damage: [70, 80, 90, 100, 105], ap: 1.5, root: 4.5, boost: 1, boostBy: 0.30, leap: 0.3 },
};
defBalance('NECRO', NECRO, ['shield', 'skel', 'hook']);
