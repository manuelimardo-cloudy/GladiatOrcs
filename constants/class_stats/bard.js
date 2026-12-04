defClassBalance('bard', {
  wire: 16,
  kind: { bard: 1 },
  difficulty: 'expert',
  // name                        hits     arc   range    mSpd  aSpd  dashes  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Bard Guitar',              1.2,       0,  11,      0,    0,      1,   0.65,   340,  550,    51.5,       40,      15.5,       70,       0,   6.5,     4.95,    1.275,         1.35 ],
  abilities: [
    ['Magic Song',                [4, 4, 4, 4, 3.3],             [110, 110, 110, 110, 110]     ],
    ['War Drums',                 [16, 16, 16, 16, 16],        [125, 125, 125, 125, 125]     ],
    ['Musical Leap',              [14, 14, 14, 14, 14],        [125, 125, 125, 125, 125]     ],
  ],
});

const BARD = {
  combo: { dm: [0.95, 2.0, 1.7], window: 1.5, cooldown: 0.6 },
  wave: { sp: 22, range: 14, width: 0.4 },
  drum: { arc: 200, radius: 5.5 },
  finale: { sp: 16, range: 14, width: 1.25, slow: 0.4, slowDur: 2.6 },
  passive: { max: 10, dur: 13, regen: 2.64, apRegen: 0.0025, manaRegen: 0.05, radius: 4.2 },
  war: { length: 14, width: 2.4, vel: 30, damage: [275, 330, 385, 440, 495], ap: 1.2, slow: 0.5, slowDur: 2, flare: 1.2 },
  heal: { radius: 4.5, heal: [165, 220, 275, 330, 385], ap: 1, healDur: 6, shield: [165, 220, 275, 330, 385], apShield: 0.3, shieldBelow: 0.6, shieldDur: 2.5 },
  dance: { radius: 5, speed: [0.2, 0.25, 0.3, 0.35, 0.4], apSpeed: 0.002, dur: 6, attacks: 5, attackDur: 8 },
  drums: { channel: 1, vel: 1.4, radius: 6, boost: [0.1, 0.15, 0.2, 0.25, 0.3], boostDur: 4, resist: 0.5, resistDur: 5, calm: [0.15, 0.17, 0.19, 0.21, 0.23], calmDur: 5 },
  leap: { range: [10, 11, 12, 13, 15], pick: 2.5, air: 0.15, radius: 5, reduction: [0.03, 0.05, 0.07, 0.09, 0.11], apReduction: 0.0015, reductionDur: 5, passDur: 5, vulnerable: [0.1, 0.12, 0.14, 0.16, 0.18], vulnerableDur: 4, songCdCut: 0.5 },
};
defBalance('BARD', BARD, ['war', 'heal', 'dance', 'drums', 'leap']);
