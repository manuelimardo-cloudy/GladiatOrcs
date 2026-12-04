defClassBalance('mud', {
  wire: 18,
  kind: { mud: 1 },
  difficulty: 'hard',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Mud Cultist',              0.66,    360,  4.3,    0,    0,      1,   0.85,   440,   0,     60.5,        0,      16.5,       71.5,       0,   12.1,     0,       1.375,     0 ],
  abilities: [
    ['Mud Exposure',              [10, 9, 8, 7, 6 ],      0                        ],
    ['Dirt Charge',               [14, 12, 10, 8, 7],      0                        ],
    ['Mud Tide',                  [14, 13, 12, 11, 10],    0                        ],
  ],
});

const MUD = {
  basic: { spread: 0.15, knockback: 0.6 },
  stack: { hp: 5.5 },
  dash: { cooldownMult: 1.6 },
  coat: { full: 100, steps: 10 },
  shield: { base: 82.5, perStack: 5.5, dur: 2.5, durLv: 0.1, radius: 4, slow: 0.40, heal: 0.025 },
  exposure: { stackCost: 1, stackReturn: 2, charge: 2, vel: 0.78, shieldMax: 4, radiusMax: 2, steal: 0.75, radius: [3.15, 3.25, 3.35, 3.45, 3.55], damage: [165, 193, 220, 248, 275], ap: 0.2,
    slowMin: 0.20, slowMax: 0.70, puddle: 3, hpCost: 0.1 },
  charge: { redirect: { max: 2, cost: 0.5 }, dist: 14, vel: 12, radius: 5, damage: [110, 138, 165, 193, 220], perStack: 8.25, ap: 0.35, slow: [0.30, 0.40, 0.50, 0.60, 0.70], puddle: 2,
    wall: { radiusBonus: 0.6, damage: [165, 193, 220, 248, 275], perStack: 13.75, ap: 0.45, cdCut: 0.5 } },
  tide: { channel: 0.4, vel: 0.9, range: 6, angle: 45, waves: 3, gap: 0.35, damage: [82.5, 110, 138, 165, 193], perStack: 11, ap: 0.25,
    repeat: 0.55, slow: [0.30, 0.35, 0.40, 0.45, 0.50], slowDur: 1.5, wall: 5 },
  particles: { max: 60, drip: 0.15, dripMax: 65 },
};
defBalance('MUD', MUD, ['exposure', 'charge', 'tide']);
