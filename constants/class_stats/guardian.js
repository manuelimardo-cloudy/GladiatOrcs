defClassBalance('guardian', {
  wire: 5,
  kind: { shield: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Guardian Shield',          3.0036,  140,   2.4,    0,    0,      1,   1.1,   900,  450,    88,       60,      15.95,       22,        0,   10.45,     7,    1.65,         1 ],
  abilities: [
    ['Shield Bash',               [5, 4.8, 4.5, 4.2, 4],           [150, 170, 195, 220, 250]     ],
    ['Defensive Circle',          [7, 6.5, 6, 5.6, 5],             [125, 145, 160, 180, 205]     ],
    ['Defensive Stance',          [15, 13.8, 12.6, 11.4, 9.8],     [200, 230, 260, 290, 330]     ],
  ],
});

const SHIELD_BASH = { healthMax: [0.18, 0.23, 0.26, 0.30, 0.34], damage: [22, 24.75, 27.5, 33, 38.5], ap: 0.5, arc: 180, stun: 1.5, wall: 4.5, knockback: 3.5, dash: 2.5, dashVel: 22 };
defBalance('SHIELD_BASH', SHIELD_BASH);
const DEFLECT = { window: 0.19, wait: 0.8, extra: 0.3, onlineMargin: 0.15, dm: 1.1 };
defBalance('DEFLECT', DEFLECT);
const GCIR = { r: [3.5, 3.64, 3.78, 3.92, 4.2], dur: 2, block: [0.45, 0.48, 0.51, 0.55, 0.6], apBlock: 0 };
defBalance('GCIR', GCIR);
const DSTANCE = { dur: 13, regen: [27.5, 30.8, 34.65, 39.05, 45.1], apHeal: 0, cut: { melee: 0.40, proj: 0.7, skill: 0.3 } };
defBalance('DSTANCE', DSTANCE);
