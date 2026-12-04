defClassBalance('shaman', {
  wire: 1,
  kind: {},
  difficulty: 'normal',
  // name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  stats: ['Shaman Mace',              1.0909,   90,   3.32,   0,    0,    0,      1,     0,  0,  0,   0.85,  100,  110,    11,       10,      4,       15,       0,   1.8,     2.1,    0.25,         0.35 ],
  abilities: [
    ['Fire Totem',                [5, 4.5, 4, 3.5, 3],             [22.5, 26, 29, 33, 37]   ],
    ['Healing Totem',             [12, 10, 8, 7, 6],               [25, 29, 32, 36, 41]     ],
    ['Stone Claw Totem',          [10, 9.3, 8.6, 8, 7.2],          [25, 29, 32, 36, 41]     ],
  ],
});

const TOTEMS = {
  place: { def: 4.5, max: 5 },
  deathDelay: 1,
  size: { height: 0.625, width: 0.4375, hitbox: 0.306, empowered: { scale: 1.3, hitbox: 0.398 } },
  passive: { every: 3, speed: 0.05, maxStacks: 4, speedDur: 4 },
  fire: { dur: 25, every: [0.9, 0.8, 0.7, 0.6, 0.5], range: [8, 8.5, 9, 9.5, 10], damage: [13.096, 14, 16, 17.8, 20], ap: 0.4,
    empowered: { health: 1.5, novaRadius: 7, novaDamage: [24, 28, 31, 33, 35], apNova: 0.7,
      slow: [0.10, 0.15, 0.20, 0.25, 0.30], slowDur: 3, damage: [0.16, 0.19, 0.22, 0.25, 0.28], speed: [0.05, 0.06, 0.07, 0.08, 0.09] } },
  healer: { dur: [11, 11.8, 12.6, 13.4, 14.2], radius: [6.6, 7.2, 8, 7.4, 7.9], heal: [0.055, 0.060, 0.065, 0.070, 0.075], apHeal: 0.3,
    empowered: { health: 2, novaRadius: [6.6, 7.2, 8, 7.4, 7.9], novaHeal: [15, 25, 30, 35, 40], apNova: 0.35, boost: 0.15 } },
  stone: { dur: [7, 6, 5, 4, 3], radius: [5, 5, 5, 5.3, 5.5], shield: [65, 73, 80, 85, 99], apShield: 0.3,
    empowered: { health: 2, novaRadius: [5, 5, 5, 5.7, 6.1], stun: [1.7, 1.9, 2.1, 2.3, 2.5], damage: [35, 40, 45, 50, 55], ap: 1 } },
};
defBalance('TOTEMS', TOTEMS);
