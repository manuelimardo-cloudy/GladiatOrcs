defClassBalance('guardian', {
  wire: 5,
  kind: { shield: 1 },
  difficulty: 'hard',
  stats: ['Guardian Shield',
    2.2736, // hits per second
    130, // melee arc
    2.1, // range
    -0.11, // extra move speed
    0, // extra attack speed
    1, // dash bars
    600, // health
    440, // mana
    120, // health per level
    67, // mana per level
    6.091, // AD per level
    9.7, // AD
    4.05, // health regen
    3, // mana regen
    0.85, // health regen per level
    1.05, // mana regen per level
    35, // armor
    31, // magic resist
    50, // ability power
    5, // ability power per level
    0, // crit chance
    0, // armor per level
    0, // magic resist per level
    0.67, // movement speed reduction while attacking
  ],
  abilities: [
    ['Shield Bash',
      [6, 6, 5, 5, 4], // cooldown
      [180, 210, 225, 240, 300], // mana cost
    ],
    ['Defensive Circle',
      [7, 7, 6, 6, 5], // cooldown
      [160, 170, 180, 190, 200], // mana cost
    ],
    ['Defensive Stance',
      [18, 17, 14, 14, 13], // cooldown
      [265, 265, 250, 230, 215], // mana cost
    ],
  ],
});

const SHIELD_BASH = {
  healthMax: [0.1144, 0.1334, 0.2008, 0.221, 0.256],
  damage: [13.8, 15, 23, 27, 31],
  ap: 0.5,
  arc: 180,
  stun: 1.33,
  wall: 2.8,
  knockback: 3.9,
  dash: 2.7,
  dashVel: 65,
  hitMana: [20, 22, 24, 26, 40],
  warn: 0.04,
};
defBalance('SHIELD_BASH', SHIELD_BASH);
const DEFLECT = {
  window: 0.25,
  wait: 0.7,
  extra: 0.3,
  onlineMargin: 0.15,
  dm: 1.2,
};
defBalance('DEFLECT', DEFLECT);
const GCIR = {
  r: [5, 5, 6, 6, 7],
  dur: 4.5,
  block: [0.25, 0.28, 0.35, 0.4, 0.45],
  apBlock: 0.0015,
  unitMana: [6, 7, 8, 9, 10],
};
defBalance('GCIR', GCIR);
const DSTANCE = {
  dur: 11,
  regen: [18, 20, 23, 26, 30],
  apHeal: 0.02,
  manaRegen: [16, 16, 17, 18, 25],
  cut: { melee: 0.40, proj: 0.7, skill: 0.3 },
  hitMana: [2, 3, 4, 5, 6],
  hitHeal: [4, 5, 6, 7, 8],
  hitRadius: 5,
  maxHit: 0.25,
};
defBalance('DSTANCE', DSTANCE);
const TEMPLE_LINK = {
  radius: 5.5,
  linkTime: 0.3,
  linger: 3,
  maxLinks: 5,
  manaRegen: 6.5,
  hpRegen: 3.965,
  damageCut: 0.03,
  ccResist: 0.18,
};
defBalance('TEMPLE_LINK', TEMPLE_LINK);
const GUARDIAN_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AD', scaling: 'AP' },
  s1: { type: 'AP' },
  s2: { supportScaling: 'AP' },
};
defBalance('GUARDIAN_DAMAGE', GUARDIAN_DAMAGE);
