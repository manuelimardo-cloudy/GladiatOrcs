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
    340, // health
    550, // mana
    51.5, // health per level
    40, // mana per level
    8.99, // AD per level
    40.6, // AD
    6.5, // health regen
    4.95, // mana regen
    1.275, // health regen per level
    1.35, // mana regen per level
    19, // armor
    19, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Magic Song',
      [4, 4, 4, 4, 3.3], // cooldown
      [110, 110, 110, 110, 110], // mana cost
    ],
    ['War Drums',
      [16, 16, 16, 16, 16], // cooldown
      [125, 125, 125, 125, 125], // mana cost
    ],
    ['Musical Leap',
      [14, 14, 14, 14, 14], // cooldown
      [125, 125, 125, 125, 125], // mana cost
    ],
  ],
});

const BARD = {
  combo: { dm: [0.95, 2.0, 1.7], window: 1.5, cooldown: 0.6, ap: 0.6 },
  wave: { sp: 22, range: 14, width: 0.4 },
  drum: { arc: 200, radius: 5.5 },
  finale: { sp: 16, range: 14, width: 1.25, slow: 0.4, slowDur: 2.6 },
  passive: { max: 10, dur: 13, regen: 1.6104, apRegen: 0.0015, manaRegen: 0.05, radius: 4.2 },
  war: { length: 14, width: 2.4, vel: 30, damage: [159.5, 191.4, 223.3, 255.2, 287.1], ap: 0.696, slow: 0.5, slowDur: 2, flare: 1.2 },
  heal: { radius: 4.5, heal: [100.6, 134.2, 167.8, 201.3, 234.8], ap: 0.61, healDur: 6, shield: [100.6, 134.2, 167.8, 201.3, 234.8], apShield: 0.183, shieldBelow: 0.6, shieldDur: 2.5 },
  dance: { radius: 5, speed: [0.2, 0.25, 0.3, 0.35, 0.4], apSpeed: 0.002, dur: 6, attacks: 5, attackDur: 8 },
  drums: { channel: 1, vel: 1.4, radius: 6, boost: [0.1, 0.15, 0.2, 0.25, 0.3], boostDur: 4, resist: 0.5, resistDur: 5, calm: [0.15, 0.17, 0.19, 0.21, 0.23], calmDur: 5 },
  leap: { range: [10, 11, 12, 13, 15], pick: 2.5, air: 0.15, radius: 5, reduction: [0.03, 0.05, 0.07, 0.09, 0.11], apReduction: 0.0015, reductionDur: 5, passDur: 5, vulnerable: [0.1, 0.12, 0.14, 0.16, 0.18], vulnerableDur: 4, songCdCut: 0.5 },
};
defBalance('BARD', BARD, ['war', 'heal', 'dance', 'drums', 'leap']);
const BARD_DAMAGE = {
  b: { type: 'AP', scaling: 'AP' },
  s0: { type: 'AP', scaling: 'AP', supportScaling: 'AP' },
  p: { supportScaling: 'AP' },
};
defBalance('BARD_DAMAGE', BARD_DAMAGE);
