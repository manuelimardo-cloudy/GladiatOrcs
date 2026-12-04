defClassBalance('guardian', {
  wire: 5,
  kind: { shield: 1 },
  difficulty: 'hard',
  stats: ['Guardian Shield',
    3.0036, // hits per second
    140, // melee arc
    2.4, // range
    0, // extra move speed
    0, // extra attack speed
    1, // dash bars
    900, // health
    450, // mana
    88, // health per level
    60, // mana per level
    15.95, // AD per level
    22, // AD
    10.45, // health regen
    7, // mana regen
    1.65, // health regen per level
    1, // mana regen per level
    39, // armor
    39, // magic resist
    0, // ability power
    0, // ability power per level
    0, // crit chance
  ],
  abilities: [
    ['Shield Bash',
      [5, 4.8, 4.5, 4.2, 4], // cooldown
      [150, 170, 195, 220, 250], // mana cost
    ],
    ['Defensive Circle',
      [7, 6.5, 6, 5.6, 5], // cooldown
      [125, 145, 160, 180, 205], // mana cost
    ],
    ['Defensive Stance',
      [15, 13.8, 12.6, 11.4, 9.8], // cooldown
      [200, 230, 260, 290, 330], // mana cost
    ],
  ],
});

const SHIELD_BASH = {
  healthMax: [0.18, 0.23, 0.26, 0.30, 0.34],
  damage: [22, 24.75, 27.5, 33, 38.5],
  ap: 0.5,
  arc: 180,
  stun: 1.5,
  wall: 4.5,
  knockback: 3.5,
  dash: 2.5,
  dashVel: 22,
  hitMana: [4, 5, 6, 7, 8],
  warn: 0.1,
};
defBalance('SHIELD_BASH', SHIELD_BASH);
const DEFLECT = { window: 0.19, wait: 0.8, extra: 0.3, onlineMargin: 0.15, dm: 1.1 };
defBalance('DEFLECT', DEFLECT);
const GCIR = { r: [3.5, 3.64, 3.78, 3.92, 4.2], dur: 2, block: [0.45, 0.48, 0.51, 0.55, 0.6], apBlock: 0, unitMana: [2, 3, 4, 5, 6] };
defBalance('GCIR', GCIR);
const DSTANCE = {
  dur: 13,
  regen: [27.5, 30.8, 34.65, 39.05, 45.1],
  apHeal: 0,
  cut: { melee: 0.40, proj: 0.7, skill: 0.3 },
  hitMana: [1, 2, 3, 4, 5],
  hitHeal: [2, 3, 4, 5, 6],
  hitRadius: 4,
};
defBalance('DSTANCE', DSTANCE);
const TEMPLE_LINK = {
  radius: 4,
  linkTime: 1,
  linger: 3,
  maxLinks: 5,
  manaRegen: 3,
  hpRegen: 1.5,
  damageCut: 0.03,
  ccResist: 0.1,
};
defBalance('TEMPLE_LINK', TEMPLE_LINK);
