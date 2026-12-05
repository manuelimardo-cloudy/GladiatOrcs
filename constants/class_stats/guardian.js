defClassBalance('guardian', {
  wire: 5,
  kind: { shield: 1 },
  difficulty: 'hard',
  stats: ['Guardian Shield',
    2.9036, // hits per second
    130, // melee arc
    2.1, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    800, // health
    440, // mana
    88, // health per level
    77, // mana per level
    8.091, // AD per level
    8.7, // AD
    5.45, // health regen
    5, // mana regen
    1.05, // health regen per level
    1.65, // mana regen per level
    38, // armor
    38, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Shield Bash',
      [5, 4.8, 4.5, 4.2, 4], // cooldown
      [180, 210, 225, 240, 300], // mana cost
    ],
    ['Defensive Circle',
      [7, 6.5, 6, 5.6, 5], // cooldown
      [160, 170, 180, 190, 200], // mana cost
    ],
    ['Defensive Stance',
      [14, 14, 14, 14, 13], // cooldown
      [250, 260, 270, 280, 350], // mana cost
    ],
  ],
});

const SHIELD_BASH = {
  healthMax: [0.1044, 0.1334, 0.1508, 0.174, 0.1972],
  damage: [12.8, 14.4, 16, 19.1, 22.3],
  ap: 0.5,
  arc: 180,
  stun: 1.33,
  wall: 3.15,
  knockback: 3.5,
  dash: 4.5,
  dashVel: 27,
  hitMana: [20, 22, 24, 26, 40],
  warn: 0.15,
};
defBalance('SHIELD_BASH', SHIELD_BASH);
const DEFLECT = {
  window: 0.25,
  wait: 0.6,
  extra: 0.3,
  onlineMargin: 0.15,
  dm: 1.2,
};
defBalance('DEFLECT', DEFLECT);
const GCIR = {
  r: [4, 4.2, 4.5, 4.7, 5],
  dur: 4,
  block: [0.35, 0.38, 0.41, 0.45, 0.49],
  apBlock: 0,
  unitMana: [6, 7, 8, 9, 10],
};
defBalance('GCIR', GCIR);
const DSTANCE = {
  dur: 13,
  regen: [16.8, 18.8, 19.9, 20.4, 24.5],
  apHeal: 0,
  manaRegen: [16, 16, 16, 18, 25],
  cut: { melee: 0.40, proj: 0.7, skill: 0.3 },
  hitMana: [2, 3, 4, 5, 6],
  hitHeal: [1.83, 2.44, 3.05, 3.66, 4.27],
  hitRadius: 7,
  maxHit: 0.25,
};
defBalance('DSTANCE', DSTANCE);
const TEMPLE_LINK = {
  radius: 6,
  linkTime: 0.2,
  linger: 5,
  maxLinks: 5,
  manaRegen: 8,
  hpRegen: 3.965,
  damageCut: 0.03,
  ccResist: 0.15,
};
defBalance('TEMPLE_LINK', TEMPLE_LINK);
const GUARDIAN_DAMAGE = {
  b: { type: 'AD', scaling: 'AD', apRatio: 1 },
  s0: { type: 'AD', scaling: 'AD' },
  s1: { type: 'AP' },
  s2: { supportScaling: 'AP' },
};
defBalance('GUARDIAN_DAMAGE', GUARDIAN_DAMAGE);
