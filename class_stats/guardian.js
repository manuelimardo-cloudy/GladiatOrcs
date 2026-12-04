defClassBalance('guardian', {
  wire: 5,
  kind: { shield: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Guardian Shield',          3.0036,  140,   2.4,    0,    0,    0,      1,     0,  0,  0,   1.1,   165,  90,    16,       12,      2.9,       4,        0,   1.9,     1.4,    0.3,         0.20 ],
  abilities: [
    ['Shield Bash',               [5, 4.8, 4.5, 4.2, 4],           [30, 34, 39, 44, 50]     ],
    ['Defensive Circle',          [7, 6.5, 6, 5.6, 5],             [25, 29, 32, 36, 41]     ],
    ['Defensive Stance',          [15, 13.8, 12.6, 11.4, 9.8],     [40, 46, 52, 58, 66]     ],
  ],
});

const SHIELD_BASH = { healthMax: [0.18, 0.23, 0.26, 0.30, 0.34], damage: [4, 4.5, 5, 6, 7], ap: 0.5, arc: 180, stun: 1.5, wall: 4.5, knockback: 3.5, dash: 2.5, dashVel: 22 };
defBalance('SHIELD_BASH', SHIELD_BASH);
const DEFLECT = { window: 0.19, wait: 0.8, extra: 0.3, onlineMargin: 0.15, dm: 1.1 };
defBalance('DEFLECT', DEFLECT);
const GCIR = { r: [3.5, 3.64, 3.78, 3.92, 4.2], dur: 2, block: [0.45, 0.48, 0.51, 0.55, 0.6], apBlock: 0 };
defBalance('GCIR', GCIR);
const DSTANCE = { dur: 13, regen: [5, 5.6, 6.3, 7.1, 8.2], apHeal: 0, cut: { melee: 0.40, proj: 0.7, skill: 0.3 } };
defBalance('DSTANCE', DSTANCE);
