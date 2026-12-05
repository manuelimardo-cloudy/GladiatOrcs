defClassBalance('mud', {
  wire: 18,
  kind: { mud: 1 },
  difficulty: 'hard',
  stats: ['Mud Cultist',
    0.66, // hits per second
    360, // melee arc
    4.3, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    400, // health
    0, // mana
    68.5, // health per level
    0, // mana per level
    6.67, // AD per level
    35.7, // AD
    8.1, // health regen
    0, // mana regen
    1.275, // health regen per level
    0, // mana regen per level
    21, // armor
    32, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Mud Exposure',
      [10, 9, 8, 7, 6], // cooldown
      0, // mana cost
    ],
    ['Dirt Charge',
      [14, 12, 10, 8, 7], // cooldown
      0, // mana cost
    ],
    ['Mud Tide',
      [14, 13, 12, 11, 10], // cooldown
      0, // mana cost
    ],
  ],
});

const MUD = {
  basic: { spread: 0.15, knockback: 0.6, ap: 0.6 },
  stack: { hp: 5.5 },
  dash: { cooldownMult: 1.6 },
  coat: { full: 100, steps: 10 },
  shield: { base: 50.3, perStack: 3.355, dur: 2.5, durLv: 0.1, radius: 4, slow: 0.40, heal: 0.0153 },
  exposure: { stackCost: 1, stackReturn: 2, charge: 2, vel: 0.78, shieldMax: 4, durMax: 2, radiusMax: 2, steal: 0.75, radius: [3.15, 3.25, 3.35, 3.45, 3.55], damage: [95.7, 111.9, 127.6, 143.8, 159.5], ap: 0.116,
    slowMin: 0.20, slowMax: 0.70, puddle: 3, hpCost: 0.1 },
  charge: { redirect: { max: 2, cost: 0.5 }, dist: 14, vel: 12, radius: 5, damage: [63.8, 80, 95.7, 111.9, 127.6], perStack: 4.785, ap: 0.203, slow: [0.30, 0.40, 0.50, 0.60, 0.70], puddle: 2,
    wall: { radiusBonus: 0.6, damage: [95.7, 111.9, 127.6, 143.8, 159.5], perStack: 7.975, ap: 0.261, cdCut: 0.5 } },
  tide: { channel: 0.4, vel: 0.9, range: 6, angle: 45, waves: 3, gap: 0.35, damage: [47.8, 63.8, 80, 95.7, 111.9], perStack: 6.38, ap: 0.145,
    repeat: 0.55, slow: [0.30, 0.35, 0.40, 0.45, 0.50], slowDur: 1.5, wall: 5 },
  particles: { max: 60, drip: 0.15, dripMax: 65 },
};
defBalance('MUD', MUD, ['exposure', 'charge', 'tide']);
const MUD_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP' },
  s1: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AP', scaling: 'AP' },
};
defBalance('MUD_DAMAGE', MUD_DAMAGE);
