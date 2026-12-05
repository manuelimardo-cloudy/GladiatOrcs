defClassBalance('windblade', {
  wire: 15,
  kind: { wind: 1 },
  difficulty: 'normal',
  stats: ['Windblade Master',
    2.2, // hits per second
    80, // melee arc
    3.6, // range
    0.15, // extra move speed
    0, // extra attack speed
    2, // dash bars
    375, // health
    200, // mana
    59, // health per level
    10, // mana per level
    4.698, // AD per level
    23.2, // AD
    4, // health regen
    8, // mana regen
    1.075, // health regen per level
    1, // mana regen per level
    17, // armor
    18, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Cut Clone',
      [14, 12.2, 10.5, 8.8, 6.2], // cooldown
      [70, 70, 80, 80, 80], // mana cost
    ],
    ['Wind Cuts',
      [11, 10, 9, 8, 7], // cooldown
      [70, 70, 80, 80, 80], // mana cost
    ],
    ['Wind Leap',
      [16, 14.7, 13.4, 12.2, 10.4], // cooldown
      [100, 100, 110, 110, 120], // mana cost
    ],
  ],
});

const WINDBLADE = {
  combo: { dm: [1, 1, 1.55], window: 2.4, cooldown: 0.39, warning: 0.2 },
  cut: { range: 17.5, vel: 20.5, width: 0.55 },
  bleed: { damage: 52.6, ap: 0.097, dur: 4, every: 0.5, healOrc: 0.45, healMonster: 0.15 },
  passive: { apVel: 0.0015, steal: 0.04, apSteal: 0.001, stealDur: 3 },
  deflect: { active: true, cooldown: 9, window: 0.22, rangeExtra: 0.4, dm: 0.8 },
  clone: { dist: 10, vel: 60, width: 1.4, delay: 0.8, velClone: 105, damage1: [69.6, 85.8, 95.1, 101.5, 127], ap1: 0.116, damage2: [178.6, 204.7, 236.6, 265.6, 294.6], ap2: 0.319, slow: 0.7, slowDur: 3 },
  cuts: { dur: 6, attacks: 3, extra: [0.04, 0.07, 0.1, 0.13, 0.16], apExtra: 0.0015 },
  jump: { def: 7, max: 12, air: 0.6, radius: 5, damage: [85.8, 117.7, 149.6, 178.6, 208.2], ap: 1, cloneDamage: [31.9, 35.1, 41.5, 44.7, 51], cloneAp: 0.45, strikes: 4, apStrikes: 0, every: 0.5, velClone: 2, rangeClone: 3.2, cloneHealth: 30 },
};
defBalance('WINDBLADE', WINDBLADE, ['clone', 'cuts', 'jump']);
const WINDBLADE_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AP', scaling: 'AP' },
  s2: { type: 'AD', scaling: 'AD' },
  p: { type: 'AP', scaling: 'AP' },
};
defBalance('WINDBLADE_DAMAGE', WINDBLADE_DAMAGE);
