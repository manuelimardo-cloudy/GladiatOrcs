defClassBalance('windblade', {
  wire: 15,
  kind: { wind: 1 },
  difficulty: 'normal',
  stats: ['Windblade Master',
    1.9, // hits per second
    100, // melee arc
    2.8, // range
    0.1, // extra move speed
    0, // extra attack speed
    2, // dash bars
    0.45, // arena damage mult
    410, // health
    525, // mana
    66, // health per level
    50, // mana per level
    23.1, // AD per level
    110, // AD
    0, // arena skill mult
    6.05, // health regen
    1, // mana regen
    1.375, // health regen per level
    1.15, // mana regen per level
    24, // armor
    20, // magic resist
    0, // ability power
    0, // crit chance
  ],
  abilities: [
    ['Cut Clone',
      [14, 10.2, 9.5, 8.8, 7.9], // cooldown
      [100, 125, 140, 145, 165], // mana cost
    ],
    ['Wind Cuts',
      [9, 6.5, 6, 5.6, 5], // cooldown
      [100, 115, 125, 130, 150], // mana cost
    ],
    ['Wind Leap',
      [16, 14.7, 13.4, 12.2, 10.4], // cooldown
      [150, 170, 200, 220, 250], // mana cost
    ],
  ],
});

const WINDBLADE = {
  combo: { dm: [1, 0.7, 1.6], window: 1.8, cooldown: 0.6, warning: 0.15 },
  cut: { range: 15, vel: 28, width: 0.75 },
  bleed: { damage: 358, ap: 0.15, dur: 3, every: 0.5, healOrc: 0.6, healMonster: 0.15 },
  passive: { apVel: 0.0005, steal: 0.04, apSteal: 0.001, stealDur: 3 },
  deflect: { active: true, cooldown: 8, window: 0.18, rangeExtra: 0.4, dm: 1 },
  clone: { dist: 12, vel: 60, width: 1.8, delay: 1, velClone: 95, damage1: [220, 248, 264, 275, 319], ap1: 0.2, damage2: [358, 413, 468, 523, 578], ap2: 0.55, slow: 0.8, slowDur: 2 },
  cuts: { dur: 6, attacks: 5, extra: [0.1, 0.14, 0.18, 0.22, 0.25], apExtra: 0.003 },
  jump: { def: 7, max: 11, air: 1, radius: 4.5, damage: [248, 303, 330, 468, 545], ap: 1, cloneDamage: [55, 60.5, 71.5, 77, 88], cloneAp: 0.15, strikes: 4, apStrikes: 0.02, every: 0.5, velClone: 2, rangeClone: 1.4, cloneHealth: 25 },
};
defBalance('WINDBLADE', WINDBLADE, ['clone', 'cuts', 'jump']);
