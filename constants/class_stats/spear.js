defClassBalance('spear', {
  wire: 9,
  kind: { spear: 1 },
  difficulty: 'normal',
  stats: ['Two-Handed Spear',
    1.72162, // hits per second
    0, // melee arc
    3, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    500, // health
    425, // mana
    55, // health per level
    25, // mana per level
    15.9, // AD per level
    76.6, // AD
    8.8, // health regen
    5, // mana regen
    1.65, // health regen per level
    1.5, // mana regen per level
    29, // armor
    22, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Arcane Lance',
      [6, 5.7, 5.4, 5.1, 4.8], // cooldown
      [90, 105, 115, 130, 150], // mana cost
    ],
    ['Multi Thrust',
      [14, 12.9, 11.8, 10.6, 9.1], // cooldown
      [105, 120, 135, 150, 175], // mana cost
    ],
    ['Heroic Charge',
      [19, 17.5, 16, 14.4, 12.3], // cooldown
      [90, 105, 115, 130, 150], // mana cost
    ],
  ],
});

const SPEAR = {
  passive: { ms: 0.145, dur: 4.5, max: 4 },
  basic: { len: 4.5, w: 1.2 },
  lance: { time: 1.5, maxHold: 3, multiCharge: 0.1, moveMult: 0.6, rangeMin: 10, rangeMax: 20, speed: 40, w: 0.6, damageMin: [20, 30, 40, 50, 60], damageMax: [80, 100, 120, 140, 160], ad: 0.5, stun: [1.5, 1.5, 1.75, 1.75, 2], heal: [10, 11, 12, 13, 14], healAp: 0.3, healDur: 5, healR: 3.5 },
  multi: { arc: 100, r: 7, dur: 4, n: 16, damage: [633.9, 701.8, 749.9, 781.8, 813.7], ap: 7, stacks: 2, rewardMana: [30, 40, 50, 60, 70], rewardManaAp: 0.2, rewardHeal: [20, 30, 40, 50, 60], rewardHealAp: 0.2, rewardR: 4, rewardDur: 1 },
  heroic: { dash: 8, speed: 70, crouch: 1.5, r: 4, up: [1.5, 1.6, 1.7, 1.8, 1.9], apScale: 0.03, healthPct: [0.16, 0.18, 0.22, 0.26, 0.3], slow: 0.4, slowDur: 2 },
};
defBalance('SPEAR', SPEAR, ['lance', 'multi', 'heroic']);
const SPEAR_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AD', scaling: 'AD', supportScaling: 'AP' },
  s1: { type: 'AD', scaling: 'AD', supportScaling: 'AP' },
  s2: { type: 'TRUE', scaling: 'AP' },
};
defBalance('SPEAR_DAMAGE', SPEAR_DAMAGE);
