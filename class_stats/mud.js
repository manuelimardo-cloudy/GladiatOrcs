defClassBalance('mud', {
  wire: 18,
  kind: { mud: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Mud Cultist',              0.65,    360,  3.5,    0,    0,    0,      0,     0,  0,  0,   0.85,   100,   0,     7,        0,      3,       13,       0,   1,     0,       0.2,     0 ],
  abilities: [
    ['Mud Exposure',              [10, 9, 8, 7, 6 ],      0                        ],
    ['Dirt Charge',               [14, 12, 10, 8, 7],      0                        ],
    ['Mud Tide',                  [14, 13, 12, 11, 10],    0                        ],
  ],
});

const MUD = {
  basic: { spread: 0.10, knockback: 0.7 },
  stack: { hp: 1 },
  growth: { every: 10, pct: 0.055, max: 1.0 },
  shield: { base: 12, perStack: 1, dur: 1.6, durLv: 0.1, radius: 4.8, slow: 0.20, heal: 0.015 },
  exposure: { charge: 2, vel: 0.58, shieldMax: 3, radiusMax: 2, steal: 0.35, radius: [1.5, 2, 2.5, 3, 3.5], damage: [20, 25, 30, 35, 40], ap: 0.2,
    slowMin: 0.10, slowMax: 0.70, puddle: 4, hpCost: 0.10 },
  charge: { dist: 12, vel: 10, radius: 4, damage: [20, 25, 30, 35, 40], perStack: 1, ap: 0.35, slow: [0.30, 0.40, 0.50, 0.60, 0.70], puddle: 4,
    wall: { radiusBonus: 0.5, damage: [30, 35, 40, 45, 50], perStack: 2, ap: 0.45, cdCut: 0.5 } },
  tide: { channel: 0.4, vel: 0.9, range: 6, angle: 45, waves: 3, gap: 0.35, damage: [15, 20, 25, 30, 35], perStack: 2, ap: 0.25,
    repeat: 0.55, slow: [0.30, 0.35, 0.40, 0.45, 0.50], slowDur: 1.5, wall: 5 },
  particles: { max: 60, drip: 0.15, dripMax: 65 },
};
defBalance('MUD', MUD, ['exposure', 'charge', 'tide']);
