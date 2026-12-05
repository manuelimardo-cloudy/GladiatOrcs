defClassBalance('bard', {
  wire: 16,
  kind: { bard: 1 },
  difficulty: 'expert',
  stats: ['Bard Guitar',
    1.2, // hits per second
    0, // melee arc
    11, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    360, // health
    550, // mana
    60.5, // health per level
    40, // mana per level
    5.99, // AD per level
    3.6, // AD
    6.5, // health regen
    4.95, // mana regen
    1.275, // health regen per level
    1.35, // mana regen per level
    6, // armor
    6, // magic resist
    50, // ability power
    20, // ability power per level
    0, // crit chance
    4, // armor per level
    4, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Magic Song',
      [6, 5, 4, 4, 3.3], // cooldown
      [110, 110, 110, 110, 110], // mana cost
    ],
    ['War Drums',
      [15, 15, 15, 15, 10], // cooldown
      [125, 125, 125, 125, 125], // mana cost
    ],
    ['Musical Leap',
      [12, 11, 10, 9, 8], // cooldown
      [125, 125, 125, 125, 125], // mana cost
    ],
  ],
});

const BARD = {
  combo: { dm: [0.9, 1.4, 1.3], window: 1.4, cooldown: 0.1, ap: 0.5 },
  wave: { sp: 22, range: 14, width: 0.4 },
  drum: { arc: 160, radius: 5 },
  finale: { sp: 18, range: 5.6, width: 2.8, slow: 0.3, slowDur: 2.8 },
  passive: { max: 10, dur: 13, regen: 2.1, apRegen: 0.0035, manaRegen: 0.05, radius: 4.2 },
  war: { length: 16, width: 2, vel: 30, damage: [100, 120.4, 149.3, 169.2, 180.1], ap: 1, slow: 0.5, slowDur: 2, flare: 1.2 },
  heal: { radius: 4.5, heal: [100.6, 134.2, 167.8, 201.3, 234.8], ap: 0.61, healDur: 6, shield: [100.6, 126.2, 147.8, 191.3, 234.8], apShield: 0.9, shieldBelow: 0.7, shieldDur: 2.5 },
  dance: { radius: 5, speed: [0.2, 0.225, 0.225, 0.225, 0.3], apSpeed: 0.00045, dur: 3.8, attacks: 3, attackDur: 3 },
  drums: { channel: 0.4, vel: 1.4, radius: 7, boost: [0.15, 0.18, 0.21, 0.24, 0.275], boostDur: 9, resist: 0.4, resistDur: 8, calm: [0.25, 0.25, 0.3, 0.3, 0.35], calmDur: 6 },
  leap: { range: [13, 14, 15, 16, 17], pick: 2.5, air: 0.25, radius: 5, reduction: [0.04, 0.06, 0.08, 0.1, 0.12], apReduction: 0.0014, reductionDur: 5, passDur: 6, vulnerable: [0.15, 0.175, 0.19, 0.22, 0.25], vulnerableDur: 4.5, songCdCut: 0.6 },
};
defBalance('BARD', BARD, ['war', 'heal', 'dance', 'drums', 'leap']);
const BARD_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  p: { supportScaling: 'AP' },
};
defBalance('BARD_DAMAGE', BARD_DAMAGE);
