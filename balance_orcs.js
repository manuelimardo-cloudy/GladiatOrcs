// =====================================================================
//  ORC AND WEAPON BALANCE
//  Enemies and waves are in balance_monsters.js.
//  Change the numbers, save the file and reload the game (F5).
//  Decimals use a DOT (1.5, not 1,5). Do not delete commas or brackets.
// =====================================================================

// #####################################################################
//  CLASSES
//
//  HOW TO READ THE NUMBERS
//  - Times in seconds. Distances and radii in game units. Angles in degrees.
//  - Percentages as fractions: 0.25 = 25 %.
//  - Attack damage (AD) is NOT multiplied by class: it is the number in the "AD" column,
//    and items and potions add to it directly.
//  - Abilities: "damage" is the REAL damage of the ability; on hit, Ability Power (AP) x "ap" is added. They do not depend on AD.
//  - "dm" (only on basic hits, clone and deflected projectiles) = multiplier.
//
//  AP % (everything starting with "ap")
//  - The share of Ability Power each power adds, as a fraction: 1 = 100 % of AP, 0.5 = 50 %, 0 = adds nothing.
//  - It sits next to the number it accompanies and counts the same way: if that number is per hit, per second, per pulse or
//    total, so is the "ap".
//  - ap, apNova, apBurn, apMin, apMax, apHit, apDot = damage.
//  - apHeal, apShield = health / shield POINTS added per point of AP (0.5 = +50 % of AP).
//  - apSteal, apBlock = add to the adjacent PERCENTAGE per point of AP
//    (0.001 = +0.1 percentage points per point of AP, i.e. +5 % at 50 AP).
//  - The basic hit uses AD, not AP.
//  - "slow" and "frena" = fraction of speed the enemy KEEPS (0.2 = slows 80 %).
//  ABILITY LEVELS (1 to 5, CHARACTER.levelMaxAbility)
//  - A single number is the same at every level.  radius: 4
//  - A list gives one value per level, 1 to 5.          damage: [18.9, 21.2, 23.8, 26.8, 31.2]
//  - What is written is what is used: there are no hidden multipliers.
//  - Any number of an ability can be a list (also "ap", cooldown and mana). Lists have 5 entries.
//  - Basic hits and passives do not level up: use a single number there.
//  - The main menu and lobby texts describing each class are NOT updated automatically.
//  - If a comma or bracket is missing in this file, the game will not start.
// #####################################################################

// ===== CHARACTER (same for all classes) =====
//  Health, mana and AD (initial and per level) are per class: they are in the last columns of CLASSES.
// Fraction of damage that bypasses a block (item 'block' stat). Damage and tooltips read this value.
const BLOCK_REDUCE = 0.8;

const CHARACTER = {
  speed: 8.25,           // movement speed
  crit: 0.10,             // critical hit chance
  critMult: 1.8,            // critical hit damage multiplier
  dashCooldown: 4.5,          // seconds to recover one dash bar
  dashTime: 0.20,             // seconds a dash lasts
  dashSpeed: 23,              // dash speed (units per second); distance = dashTime * dashSpeed
  velOnAttack: 0.33,          // movement speed multiplier while attacking or casting abilities (1 = no penalty)
  velOnAttackClawsDaggers: 0.63, // same, but only for Claws and Double Daggers (they lose less speed)
  slowLight: 0.75,          // bow arrows and piercing strike (against players)
  slowMedium: 0.5,           // druid orb

  // On level up
  healPerLevel: 0.08,        // health and mana restored
  xpFirstLevel: 40,
  xpGrowth: 1.4,        // each level requires x1.4 experience

  // Abilities
  levelMaxAbility: 5,      // max level of each ability; per-level lists have this many values
};

// ===== ATTRIBUTES: what each point adds =====
//  max = health, hpR = health per second, def = defense, as = attack speed, mmp = mana, mpR = mana per second
const ATTR_PER = {
  str: { max: 5, hpR: 0.3 },     // strength
  agi: { def: 1, as: 0.03 },     // agility
  int: { mmp: 10, mpR: 0.3 },    // intelligence
};

// ===== BASE STATS OF EACH CLASS =====
//  hits     = basic hits per second
//  arc   = melee hit angle (0 = does not hit in an arc)
//  range = melee reach; for ranged classes it is only what the AI uses
//            (the real shot range is in each class's block)
//  mSpd / aSpd = extra movement / attack speed
//  stl      = life steal
//  dashes  = dash bars
//  str, agi, int = initial attribute points
//  arena   = class damage multiplier in the arena (PvP)
//  hp / mana = initial max health and mana (str and int points are added on top)
//  hp/lvl, mana/lvl, AD/lvl = max health, max mana and AD gained per level up
//  AD      = attack damage at level 1 (what the basic hit deals, before items)
//  arena skl = extra multiplier on ABILITY damage in the arena (stacks with "arena": they multiply)
//  hp/s, mana/s = base health and mana regeneration per second at level 1 (items and attributes add on top)
//  hp/s lvl, mana/s lvl = how much each level up adds to that per-second regeneration
//  Do NOT change the order of the rows.
const CLASSES = [
// name                        hits     arc   range    mSpd  aSpd  stl   dashes  str agi int  arena  hp    mana  hp/lvl    mana/lvl  AD/lvl    AD    arena skl   hp/s   mana/s  hp/s lvl - mana/s lvl
  ['Warrior Axe',              1.6018,  130,   2.7,    0,  0,  0,   1,     0,  0,  0,   0.76,  150,  80,    19,       4,      3,       18,       0,   2,     1.5,    0.25,         0.35 ],
  ['Shaman Mace',              1.0909,   90,   3.32,   0,    0,    0,      1,     0,  0,  0,   0.85,  100,  110,    11,       10,      4,       15,       0,   1.8,     2.1,    0.25,         0.35 ],
  ["Hunter's Bow",             1.287,       0,  16,      0.1,    0.1,    0,      2,     0,  0,  0,   0.90,  90,  100,    10,       7,      3.8,       11,       1.3,   1.4,     0.24,    0.25,         0.4 ],
  ['Druid Staff',              1.33333, 100,   2.9,    0,    0,    0,      1,     0,  0,  0,   1,     90,  95,    10,       11,      4,       20,       0,   1.35,     1.2,    0.25,         0.27 ],
  ['Claws',                    1.8,      120,   3.2,    0.2,  0.1,  0,      2,     0,  0,  0,   0.70,  120,  110,    12,       5,      4,       18,       0,   1.7,     1.55,    0.3,         0.30 ],
  ['Guardian Shield',          3.0036,  140,   2.4,    0,    0,    0,      1,     0,  0,  0,   1.1,   165,  90,    16,       12,      2.9,       4,        0,   1.9,     1.4,    0.3,         0.20 ],
  ['Fire Staff',               0.9009,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.58,  90,  110,    12,       10,      5,       31,       0,   1,     2,    0.25,         0.30 ],
  ['Alchemy Potions',          1.327,     0,  13,      0,    0,    0,      1,     0,  0,  0,   1,   80,  100,    10,       10,      3,       13,       0,   1.5,     1.4,    0.15,         0.30 ],
  ['Two-Handed Hammer',        0.98144, 150,   3,      0,    0,    0,      1,     0,  0,  0,   0.8,  110,  90,    9,       5,      4,       20,      0,   1.1,     1.6,    0.32,         0.25 ],
  ['Two-Handed Spear',         1.72162,   0,   3,      0,    0,    0,      1,     0,  0,  0,   0.8,   90,  85,    10,       5,      5,       24,       0,   1.6,     1,    0.30,         0.3 ],
  ['Ice Staff',                0.9012,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.6,   90,  115,    10,       11,      6,       31,       0,   1.4,     1.4,    0.20,         0.25 ],
  ['Necromancer Rod',          1.84234,   0,  17,      0,    0,    0,      1,     0,  0,  0,   0.58,   70,  105,    8,       6,      2,       12,       0,   1.3,     1.8,    0.15,         0.25 ],
  ['Dual Daggers',             3.5,  70,   2.3,      0.15,    0,    0,      3,     0,  0,  0,   0.32,   90,  80,    11,       10,      5.1,       24,       0,   1.8,     1.9,    0.3,         0.30 ],
  ['Illusion Orb',             1.36,     0,   8,      0.05,    0,    0.05,      1,     0,  0,  0,   0.75,  90,  70,    9,       15,      2.5,       20,       0,   1.5,     1.33,    0.15,         0.12 ],
  ["Warlock's Book",           1.1,     0,  14,      0,      0,    0,        1,     0,  0,  0,   0.55,  85,  100,    8.5,       8,      2,       1,        0,   1.2,     1.6,    0.3,         0 ],
  ['Windblade Master',         1.9,     100,   2.8,    0.1,    0,    0,        2,     0,  0,  0,   0.45,  74,  105,    12,       10,      4.2,       20,       0,   1.1,     0.2,    0.25,         0.23 ],
  ['Bard Guitar',              1.3,       0,  11,      0,    0,    0,      2,     0,  0,  0,   0.65,   76,  110,    9,       9,      3,       14,       0,   1,     1.35,    0.25,         0.25 ],
  ['Priest Staff',             1.112,    0,  11,      0,    0,    0,      1,     0,  0,  0,   0.40,   70,  115,    9,       11,      3,       24,       0,   1.2,     1.55,    0.21,         0.25 ],
  ['Mud Cultist',              0.66,    360,  4.3,    0,    0,    0,      1,     0,  0,  0,   0.85,   80,   0,     11,        0,      3,       13,       0,   2.2,     0,       0.25,     0 ],
];

// ===== PLAY DIFFICULTY OF EACH CLASS =====
//  Shown in the class picker so new players know what to expect. It changes no stats.
//  One row per class, in the same order as CLASSES. Values: 'easy', 'normal', 'hard' or 'expert'.
const CLASS_DIFFICULTY = [
  'easy',   // Warrior Axe
  'normal',   // Shaman Mace
  'easy',   // Hunter's Bow
  'easy',   // Druid Staff
  'easy',   // Claws
  'hard',   // Guardian Shield
  'normal',   // Fire Staff
  'easy',   // Alchemy Potions
  'hard',   // Two-Handed Hammer
  'normal',   // Two-Handed Spear
  'expert',   // Ice Staff
  'normal',   // Necromancer Rod
  'hard',   // Dual Daggers
  'expert',   // Illusion Orb
  'hard',   // Warlock's Book
  'normal',   // Windblade Master
  'expert',   // Bard Guitar
  'expert',   // Priest Staff
  'hard',   // Mud Cultist
];

// ===== COOLDOWN AND MANA OF THE ABILITIES =====
//  Three rows per class, in the same order as CLASSES. Do NOT change the order.
//  Each column can be a number (same at all levels) or a list [level 1, 2, 3, 4, 5].
const ABILITIES = [
// ability                      cooldown (levels 1 to 5)         mana (levels 1 to 5)
  // Warrior axe
  ['Whirlwind',                 [8, 7, 6, 5, 4],         [22.5, 26, 29, 33, 37]   ],
  ['War Trance',                [15, 13.8, 12.6, 11.4, 9.8],     [20, 23, 26, 29, 33]     ],
  ['Shout',                     [11, 10.2, 9.5, 8.8, 7.9],       [25, 29, 32, 36, 41]     ],
  // Shaman mace
  ['Fire Totem',                [5, 4.5, 4, 3.5, 3],             [22.5, 26, 29, 33, 37]   ],
  ['Healing Totem',             [12, 10, 8, 7, 6],               [25, 29, 32, 36, 41]     ],
  ['Stone Claw Totem',          [10, 9.3, 8.6, 8, 7.2],          [25, 29, 32, 36, 41]     ],
  // Hunter bow
  ['Arrow Rain',                [8, 7.4, 6.9, 6.4, 5.8],         [25, 29, 32, 36, 41]     ],
  ['Piercing Arrow',            [4.6, 4.3, 4, 3.5, 3],           [12, 13, 14, 15, 16]      ],
  ['Poisoned Arrows',           [35, 32.2, 29.4, 26.6, 22.8],    [31.25, 36, 41, 45, 52]  ],
  // Druid staff
  ['Entangling Roots',          [4.16667, 4, 3.8, 3.5, 3.3],     [26, 28, 30, 32, 34]     ],
  ['Rejuvenate',                [5, 4.5, 4, 3.5, 3],             [14, 16, 18, 20, 22]     ],
  ['Stoneskin',                 [8, 7.5, 7, 6, 5],         [13, 15, 17, 19, 21]     ],
  // Claws
  ['Bloodthirst',               [20, 18.4, 16.8, 15.2, 13],      [31.25, 36, 41, 45, 52]  ],
  ['Rip',                       [6, 5.7, 5.4, 5.1, 4.8],         [18.75, 22, 24, 27, 31]  ],
  ['Piercing Strike',           [5, 4, 3.5, 3.2, 3],         [20.5, 24, 25, 26, 28]   ],
  // Guardian shield
  ['Shield Bash',               [5, 4.8, 4.5, 4.2, 4],           [30, 34, 39, 44, 50]     ],
  ['Defensive Circle',          [7, 6.5, 6, 5.6, 5],             [25, 29, 32, 36, 41]     ],
  ['Defensive Stance',          [15, 13.8, 12.6, 11.4, 9.8],     [40, 46, 52, 58, 66]     ],
  // Fire mage
  ['Fireball',                  [8, 7.4, 6.9, 6.4, 5.8],         [22, 25, 29, 32, 36]     ],
  ['Fire Nova',                 [10, 9.3, 8.6, 8, 7.2],          [28, 32, 36, 41, 46]     ],
  ['Flaming Feet',              1,                               0                        ],   // its cooldown and mana are configured in FIRE.feet
  // Alchemy
  ['Healing Potion',            [9, 8.4, 7.7, 7.2, 6.5],         [20, 23, 26, 29, 33]     ],
  ['Stun Potion',               [9, 8.4, 7.7, 7.2, 6.5],         [20, 23, 26, 29, 33]     ],
  ['War Potion',                [9, 8.4, 7.7, 7.2, 6.5],         [20, 23, 26, 29, 33]     ],
  // Hammer
  ['Electric Stomp',            [9, 8.4, 7.7, 7.2, 6.5],         [17, 20, 22, 25, 28]     ],
  ['Mace Strike',               [5, 4.8, 4.5, 4.2, 4],           [12, 14, 16, 17, 20]     ],
  ['Rupture',                   [14, 12.9, 11.8, 10.6, 9.1],     [20, 23, 26, 29, 33]     ],
  // Spear
  ['Lunge Attack',              [6, 5.7, 5.4, 5.1, 4.8],         [18, 21, 23, 26, 30]     ],
  ['Multi Thrust',              [14, 12.9, 11.8, 10.6, 9.1],     [21, 24, 27, 30, 35]     ],
  ['Lancer Charge',             [19, 17.5, 16, 14.4, 12.3],      [18, 21, 23, 26, 30]     ],
  // Ice mage
  ['Cold Wave',                 [6, 5.7, 5.4, 5.1, 4.8],         [20, 23, 26, 29, 33]     ],
  ['Blizzard',                  [14, 12.9, 11.8, 10.6, 9.1],     [25, 29, 32, 36, 41]     ],
  ['Ice Cube',                  [20, 18.4, 16.8, 15.2, 13],      [35, 40, 46, 51, 58]     ],
  // Necromancer
  ['Bone Shield',               [10, 9.3, 8.6, 8, 7.2],          [20, 23, 26, 29, 33]     ],
  ['Summon Skeletons',          [18, 16.6, 15.1, 13.7, 11.7],    [22, 25, 29, 32, 36]     ],
  ['Shadow Hook',             [20, 18.4, 16.8, 15.2, 13],      [25, 29, 32, 36, 41]     ],
  // Double daggers
  ['Evil Blade',                [11, 10.2, 9.5, 8.8, 7.9],       [18, 20, 23, 26, 29]     ],
  ['Stealth',                   [14, 12.9, 11.8, 10.6, 9.1],     [24, 26, 28, 32, 36]     ],
  ['Stab & Slash',              [25, 23, 21, 19, 16.2],          [25, 29, 32, 36, 41]     ],
  // Illusionist (the mana to MOVE the clone is configured in ILLUSION.clone.manaMover)
  ['Soulmate',                  [7, 6.5, 6, 5.6, 5],             [40, 43, 45, 47, 49]     ],
  ['Shooting Star',             [3.8, 3.5, 3.2, 3.4, 3.2],         [10, 12, 15, 17, 19]     ],
  ['Magic Nova',                [12, 11, 10, 9.9, 8.5],        [25, 27, 29, 31, 33]     ],
  // Warlock
  ['Blood Ball',                [7.5, 7, 6, 5, 4.5],         [20, 23, 26, 29, 33]     ],
  ['Detonate Marks',            [16, 15, 14, 13, 12.1],          [25, 29, 32, 36, 41]     ],
  ['Fear Leap',                 [11, 10.2, 9.5, 8.8, 7.9],       [35, 40, 46, 51, 58]     ],
  // Windblade Master
  ['Cut Clone',                 [14, 10.2, 9.5, 8.8, 7.9],       [20, 25, 28, 29, 33]     ],
  ['Wind Cuts',                 [9, 6.5, 6, 5.6, 5],             [20, 23, 25, 26, 30]     ],
  ['Wind Leap',                 [16, 14.7, 13.4, 12.2, 10.4],    [30, 34, 40, 44, 50]     ],
  // Bard Guitar
  ['Magic Song',                [4, 4, 4, 4, 4],             [22, 22, 22, 22, 22]     ],
  ['War Drums',                 [16, 16, 16, 16, 16],        [25, 25, 25, 25, 25]     ],
  ['Musical Leap',              [14, 14, 14, 14, 14],        [25, 25, 25, 25, 25]     ],
  // Priest staff
  ['Holy Orb',                  [11, 10, 9, 8, 7],          [18, 20, 23, 26, 29]        ],
  ['Power Shield',              [8.5, 8, 7.5, 7, 6.5],       [18, 20, 23, 26, 29]       ],
  ['Holy Novas',                [8.5, 8, 7.5, 7, 6.5],        [18, 20, 23, 26, 29]       ],
  // Mud Cultist
  ['Mud Exposure',              [10, 9, 8, 7, 6 ],      0                        ],   // costs health, see MUD.exposure.hpCost
  ['Dirt Charge',               [14, 12, 10, 8, 7],      0                        ],
  ['Mud Tide',                  [14, 13, 12, 11, 10],    0                        ],
];

// ===== WARRIOR AXE =====
const AXE = {
  whirlwind: { strikes: 5, dur: [0.91667, 0.99, 1.06, 1.14, 1.28], radius: 3.5, damage: [11.9, 13.2, 15.8, 17.8, 19.2], ap: 1 },   // damage and ap = per spin
  // silence = seconds of silence applied when the stun ends
  shout: { radius: [5, 5.5, 6, 6.5, 7], stun: [2.05, 2.1, 2.15, 2.2, 2.25], silence: [1, 1.5, 2, 2.5, 3], knockback: 1.1 },
  // passive (War blood): each hit that removes health (not damage over time) adds 1 stack of "dur" s, up to "max";
  // dealing or taking damage resets the duration. Each gives +damage (fraction) of damage; apDamage adds to "damage" per point of AP (0.0003 = +0.03 percentage points).
  // At "max" stacks, the "deferred" fraction of damage that would remove health is charged in parts every "deferredEvery" s over "deferredDur" s. War trance clears it.
  passive: { dur: 4, max: 5, damage: 0.03, apDamage: 0.0003, deferred: 0.55, deferredDur: 4, deferredEvery: 1 },
};
//  apSteal = what each point of AP adds to "heal"
//  heal = taken damage that heals, taken = extra damage taken, dealt = extra damage dealt, ms / as = move / attack speed
const TRANCE = { dur: 7, heal: [0.45, 0.50, 0.55, 0.60, 0.65], apSteal: 0, taken: 0.30, dealt: [0.30, 0.35, 0.40, 0.45, 0.50], ms: 0.23, as: 0.1 };

// ===== SHAMAN MACE =====
const TOTEMS = {
  place: { def: 4.5, max: 5 },                                    // distance at which they are placed
  deathDelay: 1,                                                  // seconds a totem still lasts after its owner dies
  // SIZE (all three totems). height / width = scale of the model (width also sizes the depth); hitbox = collision radius (arena).
  // empowered: scale = size of the empowered totem relative to the normal one (1.3 = 30 % bigger); hitbox = its collision
  // radius, used both to be hit and to block the way.
  size: { height: 0.625, width: 0.4375, hitbox: 0.306, empowered: { scale: 1.3, hitbox: 0.398 } },
  // PASSIVE (Totemic fury): every "every"-th totem summoned (any of the three counts) comes out EMPOWERED.
  // The shaman also gains +speed (fraction) movement speed per own totem, up to "maxStacks"; when a
  // totem disappears, its stack lasts "speedDur" s more.
  passive: { every: 3, speed: 0.05, maxStacks: 4, speedDur: 4 },
  // In the "empowered" blocks (lists = level of that totem's ability): health = multiplier of the totem's health
  // (only matters in the arena, where they can be broken) and novaRadius = radius of the nova on placement.
  // damage and ap = per shot; every = seconds between shots
  fire: { dur: 25, every: [0.9, 0.8, 0.7, 0.6, 0.5], range: [8, 8.5, 9, 9.5, 10], damage: [13.096, 14, 16, 17.8, 20], ap: 0.4,
    // damage nova (novaDamage + apNova) that slows "slow" (fraction) for "slowDur" s;
    // damage = extra damage of its shots (fraction), speed = how much faster it fires (fraction)
    empowered: { health: 1.5, novaRadius: 7, novaDamage: [24, 28, 31, 33, 35], apNova: 0.7,
      slow: [0.10, 0.15, 0.20, 0.25, 0.30], slowDur: 3, damage: [0.16, 0.19, 0.22, 0.25, 0.28], speed: [0.05, 0.06, 0.07, 0.08, 0.09] } },
  // heal = max health per second; apHeal = per second
  healer: { dur: [11, 11.8, 12.6, 13.4, 14.2], radius: [6.6, 7.2, 8, 7.4, 7.9], heal: [0.055, 0.060, 0.065, 0.070, 0.075], apHeal: 0.3,
    // novaHeal + apNova = instant heal on placement; boost = extra healing of the totem while it lasts (fraction)
    empowered: { health: 2, novaRadius: [6.6, 7.2, 8, 7.4, 7.9], novaHeal: [15, 25, 30, 35, 40], apNova: 0.35, boost: 0.15 } },
  // shield and apShield = total points over the whole totem duration
  stone: { dur: [7, 6, 5, 4, 3], radius: [5, 5, 5, 5.3, 5.5], shield: [65, 73, 80, 85, 99], apShield: 0.3,
    // nova on placement: stuns "stun" s and deals damage + ap
    empowered: { health: 2, novaRadius: [5, 5, 5, 5.7, 6.1], stun: [1.7, 1.9, 2.1, 2.3, 2.5], damage: [35, 40, 45, 50, 55], ap: 1 } },
};

// ===== HUNTER BOW =====
const BOW = {
  arrow: { vel: 29, range: 20.3, slowDur: 5 },                  // basic hit (does not level up)
  rain: { def: 6, max: 12, radius: 4, dur: [3.75, 4.12, 4.5, 4.88, 5.44], damage: [102.06, 114, 129, 145, 168], ap: 6, manaExtra: 2 },   // damage and ap = total damage
  piercing: { damage: [54.432, 61, 69, 77, 90], ap: 3.2, cast: 0.5, vel: 57, range: [25, 26, 27, 28, 30], pillarMult: 0.5 },   // pillarMult = damage multiplier after crossing a pillar
  // damageHit = extra damage on hit; damageDot = total poison over dotDur s. frenzyInterval = time between arrows (0.45 = 55 % less)
  poison: { dur: [30, 32.4, 34.8, 37.2, 42], damageHit: [4.725, 5.3, 6, 6.7, 7.8], apHit: 0.3375, damageDot: [6.615, 7.4, 8.3, 9.4, 10.9], apDot: 0.4725,
    dotDur: 3, frenzyInterval: 0.45, frenzyDur: 11.66667 },
};

// ===== DRUID STAFF =====
const DRUID = {
  orb: { dm: 0.58, vel: 24, range: 12.15, radius: 2.2, slowDur: 0.2 },   // basic hit: dm = fraction of AD (does not level up)
  // damage and ap = total damage
  roots: { def: 7, max: 14, radius: [3, 3.12, 3.5, 3.36, 3.6], damage: [52, 60, 68, 66, 77], ap: 3, dur: 6, pulses: 10, root: [3, 3.24, 3.48, 3.72, 4.2], cast: 1.2 },
  rejuvenate: { heal: [36, 42, 48, 54, 60], apHeal: 0.4, dur: 10, pulses: 20 },   // heal and apHeal = total health points
  // passive (Song of nature): two buffs with the same dur and max. Flow: each heal or shield on an ally adds 1 charge; each charge regenerates mana + AP x ap of mana per second.
  // Power: each ability that damages enemies adds 1 charge; each charge gives +bonus (fraction) of ability damage and healing.
  passive: { dur: 9, max: 4, mana: 1.3, ap: 0.005, bonus: 0.04 },
};
const STONESKIN = { dur: 3.5, warning: 1.5, shield: [35, 40, 45, 50, 55], apShield: 0, r: 6, damage: [34, 36, 38, 40, 42], ap: 2.5 };   // shield and apShield = shield points; r, damage and ap = explosion

// ===== CLAWS =====
const CLAWS = {
  sed: { dur: [13, 14, 15.1, 16.1, 18.2], steal: [0.25, 0.28, 0.32, 0.35, 0.41], apSteal: 0 },
  rip: { strikes: 6, every: 0.15, damage: [30, 34, 38, 42, 46], ap: 1.7, arc: 110, range: 5.5 },   // damage and ap = per swipe
  stab: { charge: 0.9, damageMin: [17.01, 19, 21, 24, 28], apMin: 1, damageMax: [85.05, 95, 107, 121, 140], apMax: 5, lenMin: 5, lenMax: 13, width: 0.6, velCharging: 0.5, slowDur: 2 },   // slowDur: in game units (not multiplied by TS; the tooltip divides it by TS)
};

// ===== GUARDIAN SHIELD =====
// stun / wall = seconds stunned (wall: if the push slams it into a wall, pillar or edge); knockback = push distance; dash = distance before the hit
// damage = healthMax (fraction of your max health) + damage + AP x aP
const SHIELD_BASH = { healthMax: [0.18, 0.23, 0.26, 0.30, 0.34], damage: [4, 4.5, 5, 6, 7], ap: 0.5, arc: 180, stun: 1.5, wall: 4.5, knockback: 3.5, dash: 2.5, dashVel: 22 };
// Deflect projectiles with a click during the Defensive circle. window = margin (s) between the click and the projectile entering the circle;
// wait = minimum between attempts; extra = seconds the circle gains per projectile; onlineMargin = extra margin for guests (lag); dm = multiplier of the returned damage
const DEFLECT = { window: 0.19, wait: 0.8, extra: 0.3, onlineMargin: 0.15, dm: 1.1 };
const GCIR = { r: [3.5, 3.64, 3.78, 3.92, 4.2], dur: 2, block: [0.45, 0.48, 0.51, 0.55, 0.6], apBlock: 0 };      // defensive circle
const DSTANCE = { dur: 13, regen: [5, 5.6, 6.3, 7.1, 8.2], apHeal: 0, cut: { melee: 0.40, proj: 0.7, skill: 0.3 } };   // defensive stance; regen and apHeal = health per second

// ===== FIRE MAGE =====
const FIRE = {
  ball: { r: 2.5, size: 0.42, sp: 18, rng: 12, dm: 1, mp: 0.025 },   // basic hit (does not level up); mp = % of max mana per shot
  big: { r: 5, size: 0.94, sp: 19, rng: 12, damage: [161, 180, 203, 229, 266], ap: 1, burn: { dur: 3, damage: [64.4, 72, 81, 91, 106], ap: 2, tick: 0.5 }, dot: { pct: 0.1, dur: 5, tick: 0.5 } },  // dot: on impact, 10% of the damage dealt as a burn over 5 s
  nova: { r: 10, n: 4, chan: 1.5, damage: [54.74, 61, 69, 78, 90], ap: 1.7 },        // n novas over chan seconds; damage and ap each
  // drains drain of max mana per second, ramps up to max; cd = cooldown when switched off
  feet: { ms: [0.4, 0.43, 0.46, 0.5, 0.56], drain: 0.0375, ramp: 0.01, max: 0.075, dur: [5, 5.4, 5.8, 6.2, 7], cd: [15, 13.8, 12.6, 11.4, 9.8] },
};

// ===== ALCHEMY =====
const ALC = {
  sp: 14, def: 7, rng: 12, min: 1,
  basic: { r: 2.9 },
  // passive: each basic potion slows by `slow` (multiplicative, uncapped) for `dur` s and refreshes the duration; the stun potion applies `stunStacks` charges
  // on reaching `dotStacks` charges the target takes `dotDamage` + `dotAp` x caster AP per second (one every `dotTick` s) while it keeps the charges
  passive: { slow: 0.018, dur: 8, stunStacks: 4, dotStacks: 6, dotDamage: 5, dotAp: 0.15, dotTick: 1 },
  heal: { r: 6, dur: 6, tick: 0.5, pct: [0.08, 0.09, 0.101, 0.114, 0.132], apHeal: 0 },   // pct = max health healed per pulse; apHeal = points per pulse
  stun: { r: 4.5, dur: [2, 2.24, 2.58, 2.72, 3.2], damage: [35, 40, 45, 50, 55], ap: 2.4 },
  // shield = points; shieldAp = share of Ability Power added. ms = extra move speed (fraction); msAp adds to "ms" per point of AP (0.001 = +0.1 percentage points).
  // The shield and the speed last as long as the potion; a new one replaces the previous shield.
  war: { r: 6, dur: [7, 8.1, 9.2, 10.4, 12.4], cut: 0.4, as: 0.25, dmg: 0.25,
    shield: [35, 45, 55, 65, 75], shieldAp: 0.3, ms: [0.10, 0.11, 0.12, 0.13, 0.14], msAp: 0.001 },
};

// ===== TWO-HANDED HAMMER =====
const HAMMER = {
  // passive (arena): each stun landed on a rival orc grants a permanent stack; damage = flat mace damage per stack (no cap)
  passive: { damage: 6 },
  stomp: { r: 3.6, stun: 1.9, damage: [30, 35, 40, 45, 50], ap: 2.5 },
  // knockback = knockback units; stunWall = seconds of stun if the pushed target hits a wall
  // ms / msDur = extra move speed (fraction) and its duration when the blow throws nobody into a wall (a miss counts)
  mace: { arc: 180, r: 4, damage: [40, 45, 50, 55, 60], ap: 3, slow: 0.4, dur: 2, knockback: 6.5, stunWall: 2.2,
    ms: [0.20, 0.25, 0.30, 0.35, 0.40], msDur: [1.3, 1.4, 1.5, 1.6, 1.7] },
  // stun = stun on impact; ms / msDur = extra move speed and its duration when hitting a rival orc (also recovers 1 stamina bar)
  // breakMs / breakMsDur = extra move speed and its duration when it shatters a rival shield (stacks with ms)
  // breakStacks = passive stacks granted by each orc whose shield it shatters (instead of 1)
  rupture: { len: [7, 9, 11, 13, 15], r: 1.5, damage: [16, 20, 26, 32, 40], ap: 2, wall: 3, from: 1.1, thick: 0.45, stun: 0.15, ms: 0.1, msDur: 2,
    breakMs: [0.20, 0.25, 0.30, 0.35, 0.40], breakMsDur: [1.3, 1.4, 1.5, 1.6, 1.7], breakStacks: 2 },
};

// ===== TWO-HANDED SPEAR =====
const SPEAR = {
  passive: { ms: 0.145, dur: 4.5, max: 4 },                                // passive: move speed per stack when hitting a rival orc
  basic: { len: 4.5, w: 1.2 },
  lunge: { dash: 6, speed: 70, delay: 0.4, len: 6, w: 0.3, damage: [70.8, 80, 90, 100, 111], ap: 2 },
  multi: { arc: 100, r: 7, dur: 4, n: 16, damage: [198.6, 220, 235, 245, 255], ap: 7, stacks: 2 },                // damage and ap = total damage
  charge: { dur: 10, ms: 0.15, msIn: 0.30, seek: 12, cone: 180, r: 5, stun: 1.8, damage: [35, 40, 45, 55, 60], ap: 2, spin: 0.45 },
};

// ===== ICE MAGE =====
const ICE = {
  passive: 0.15,                                        // extra damage to chilled enemies
  chill: { dur: 8, slow: 0.85 },                        // chilled (shared by all powers; does not level up)
  ball: { r: 2.5, size: 0.42, sp: 13, rng: 12, dm: 1, mp: 0.025, slow: 0.05, stacks: 3, slowDur: 4 },   // basic hit; mp = % of max mana per shot
  // Cold wave: strikes = projectiles, every = seconds between each, rng = range, r = area radius, damage and ap = damage of EACH one, root = seconds rooted
  wave: { strikes: 3, every: 1.1, sp: 27, rng: 18, size: 0.7, r: 2.6, damage: [24, 26, 29, 32, 37], ap: 0.65, root: 1.1 },
  blizzard: { r: 3, def: 6, rng: 12, dur: 7, damage: [58.716, 66, 74, 83, 97], ap: 1.8, tick: 0.5, slow: 0.2, slowDur: 0.2 },   // damage and ap = per second
  cube: { dur: [3.5, 3.78, 4.06, 4.34, 4.9], r: 2, mana: 0.4, min: 0.5 },   // min = seconds inside before being able to exit by pressing the ability again
};

// ===== NECROMANCER =====
const NECRO = {
  // Deadly touch passive: every "strikes"-th consecutive basic hit on the same target deals max(minExtra, pct*target max health) extra damage;
  // markDur = seconds without hitting the target before the count is lost
  passive: { strikes: 3, pct: 0.06, minExtra: 25, markDur: 5 },
  bolt: { sp: 50, rng: 16.5, mp: 0.01 },   // mp = % of max mana per shot
  // shield and apShield = shield points; cast below "low" health it comes out with +lowBonus.
  // If it breaks (not if time runs out): nova of radius r dealing damage + AP x ap and rooting for root seconds
  shield: { dur: 14, shield: [40, 50, 60, 70, 80], apShield: 0.6, low: 0.5, lowBonus: 0.5, r: 5, damage: [40, 48, 56, 64, 75], ap: 2, root: 1.5 },
  // amount = skeletons per summon; hp = health of each; iv = seconds between hits
  // size = scale of the model; rad = hitbox radius (it also sets how close they have to get to strike)
  skel: { amount: [2, 3, 4, 5, 6], hp: 35, dur: 9, damage: 26.086, ap: 1.6, iv: 1.4, seek: 15, spd: 1.4, size: 0.9375, rad: 0.875, reach: 0.5 },
  hook: { sp: 13.5, rng: 30, w: 0.7, damage: [70, 80, 90, 100, 105], ap: 1.5, root: 4.5, boost: 1, boostBy: 0.30, leap: 0.3 },
};

// ===== DOUBLE DAGGERS =====
const DAGGERS = {
  // passive: extra damage when hitting from behind. arc = degrees behind the target that count as behind
  back: { extra: 0.45, arc: 180 },
  // flies at the same speed as the necromancer's bolt (NECRO.bolt.sp). width = half width of the impact
  // dur = seconds of the debuff (and of the speed gained); vel = speed gained by the dagger user; slow = speed the target KEEPS
  // healthMax = fraction of the target's max health removed, spread over "pulses" during "damageDur" seconds
  // ap = TOTAL extra damage (AP x ap) spread over the same pulses; added to the % of health
  blade: { range: 15, width: 0.4, dur: 10, vel: 0.2, slow: 0.80, healthMax: [0.225, 0.25, 0.275, 0.3, 0.325], ap: 0.5, damageDur: 5, pulses: 10 },
  // sinDamage = seconds without taking damage required to use it; vel = speed KEPT; attack / power = multiplier on exit
  // On entering: recovers (heal + AP x apHeal) of the health missing at that moment, spread evenly over healDur seconds
  stealth: { dur: 8, sinDamage: 5, vel: 0.64, attack: [5, 6, 6.5, 7, 7.5], power: 2,
    heal: [0.2, 0.225, 0.25, 0.275, 0.3], apHeal: 0.001, healDur: 3 },
  slash: { arc: 180, range: 7, damage: [84, 94, 104, 114, 124], ap: 2 },
};

// ===== ILLUSIONIST (orb of illusions) =====
const ILLUSION = {
  // basic hit: thin slash in a straight line toward the cursor that lands "delay" seconds later. width = half width.
  // If your own slash and the clone's hit the same enemy, they slow it (slow = speed KEPT)
  cut: { len: 7, width: 0.45, delay: 0.65, dm: 1, slow: 0.5, slowDur: 0.75 },
  // Soulmate. dm = fraction of damage the clone mimics (basic attack, Star and Nova). def / max = distance at which it is placed.
  // manaMover = mana to move it
  // When moved (not when summoned) it travels to the new point and hits each enemy it collides with on the way once and, on arrival,
  // those where it lands (can be dodged):
  // strikeVel = units per second it travels at (lower = easier to dodge); strike = damage; strikeAp = share of Ability Power added; strikeWidth = half width of the path;
  // strikeRadius = radius of the landing zone; manaOrc = % of max mana you recover per rival orc hit
  // If that hit removes health or shield from a rival orc: you and allies within "radius" of Magic Nova gain a shield (once per move):
  // shield = points; shieldAp = share of Ability Power added; shieldDur = seconds it lasts
  clone: { dm: [0.55, 0.58, 0.62, 0.66, 0.73], def: 6, max: 12, manaMover: [10, 12, 13, 14, 16],
    strike: [30, 35, 40, 45, 50], strikeAp: 1.8, strikeWidth: 1.5, strikeRadius: 2.8, manaOrc: 0.08, strikeVel: 24,
    shield: [20, 30, 40, 50, 60], shieldAp: 0.7, shieldDur: 6 },
  // damage = damage; ap = share of Ability Power added. extra = extra damage taken per mark
  star: { damage: [45, 50, 57, 64, 74], ap: 1, range: 14, vel: 45, radius: 2.5, extra: 0.10, dur: 8, max: 4, mana: 0.15 },   // mana = % of max mana you recover (once per cast) if an enemy takes the explosion of both stars
  // damage = damage per second; ap = share of Ability Power added per second.
  // apHeal = health points per second per point of AP, with the same condition as "heal".
  // heal = max health per second recovered while any enemy is inside BOTH auras at once
  // mana = max mana per second recovered under that same condition
  nova: { damage: [30, 40, 50, 60, 70], ap: 1.7, radius: 5.2, dur: 6, tick: 0.3, heal: 0.15, apHeal: 0.3, mana: 0.10 },
};

// ===== WARLOCK (floating book) =====
//  "damage" = damage; "ap" = share of Ability Power added (0.2 = 20 %). The basic hit uses the "AD" column.
const WARLOCK = {
  // basic hit: small blood ball that passes through enemies but is stopped by pillars and low walls. Each impact applies 1 curse charge
  orb: { vel: 22.5, range: 15, radius: 0.42 },
  // passive: each charge deals "damage" over "dur" seconds (one hit every "tick"). A new charge refreshes the duration
  curse: { damage: 35, ap: 0.2, dur: 6, tick: 0.5, max: 6 },
  // Blood ball: passes through enemies (pillars stop it). damage = total, spread over "pulses" during "dur" seconds
  ball: { damage: [60, 67, 76, 85, 99], ap: 0, dur: 3, pulses: 10, vel: 13, range: 16, radius: 1.8, charges: 2 },
  // Detonate marks: channel = channel seconds; vel = speed KEPT while channeling; with 1 charge it deals "damage" and each extra charge adds "extra" (0.8 = 80 % of that damage)
  detonate: { damage: [65, 70, 75, 80, 85], ap: 0.65, extra: 0.79, channel: 1.4, vel: 0.68 },
  // Fear leap: dist = travel distance; vel = x movement speed; radius = explosion; fear = seconds of fear;
  // fearVel = speed the feared target KEEPS (0.2 = slows 80 %). trailSlow = speed KEPT by whoever steps on the blood
  jump: { dist: 8, vel: 10, radius: 6, damage: [10, 11, 13, 14, 16], ap: 1, charges: 2, fear: 3, fearVel: 0.3,
    trailDur: 4.5, trailWidth: 1.6, trailSlow: 0.65, trailSlowDur: 1, trailCharges: 1 },
  // The warlock uses no mana: each ability (Ball, Detonate, Leap) costs this % of his max health (it cannot kill him; if he lacks enough it is not cast)
  healthCost: [0.10, 0.035, 0.10],
  // Detonate marks: healMark = share of the damage dealt by the explosion that heals the warlock.
  // Each detonated target leaves a blood clot on the ground: the warlock picks it up (radius) and heals health (% of his max health) over healDur sec.
  // The clot lasts "dur" seconds and is destroyed when an enemy orc steps on it (stompRadius, smaller than the pick-up radius).
  healMark: 0.29,
  clot: { health: 0.15, healDur: 1, dur: 9, radius: 1.8, stompRadius: 2.0 },
};

// ===== WINDBLADE MASTER (wind sword) =====
//  "damage" = damage; "ap" = share of Ability Power added (0.15 = 15 %).
//  "orcos" = rivals (arena); "monstruos" = wave enemies. Its passive and the leap clones only act against orcs.
//  vel / velClone = units per game time unit, as in the other classes.
const WINDBLADE = {
  // combo basic hit. dm = AD multiplier of each hit (the first two are arc slashes; the third is the flying cut).
  // window = seconds since the last slash, without attacking, after which the combo restarts; cooldown = seconds without attacking after the cut
  // warning = channel seconds before the cut is released (standing still, with the direction already fixed and marked on the ground)
  combo: { dm: [1, 0.7, 1.6], window: 1.8, cooldown: 0.6, warning: 0.15 },     // NOTE: dm is per combo hit, not per level
  cut: { range: 15, vel: 28, width: 0.75 },
  // cut bleed (TOTAL damage of each charge, stackable). healOrc / healMonster = share of damage dealt that heals
  bleed: { damage: 65, ap: 0.15, dur: 3, every: 0.5, healOrc: 0.6, healMonster: 0.15 },
  // passive. apVel = movement speed per point of AP (0.001 = +0.1 %); steal = speed stolen with basic hits on orcs (+ apSteal per AP)
  passive: { apVel: 0.0005, steal: 0.04, apSteal: 0.001, stealDur: 3 },
  // the two slashes deflect ONE projectile. active: false turns it off; cooldown = seconds until another can be deflected; window = seconds it lasts; dm = multiplier of the returned damage
  deflect: { active: true, cooldown: 8, window: 0.18, rangeExtra: 0.4, dm: 1 },
  // Cut clone: dist = dash length; delay = seconds before the clone comes after you; slow = speed KEPT
  clone: { dist: 12, vel: 60, width: 1.8, delay: 1, velClone: 95, damage1: [40, 45, 48, 50, 58], ap1: 0.2, damage2: [65, 75, 85, 95, 105], ap2: 0.55, slow: 0.8, slowDur: 2 },
  // Wind cuts: extra = extra bleed damage (+ apExtra per point of AP: 0.003 = +0.3 %)
  cuts: { dur: 6, attacks: 5, extra: [0.1, 0.14, 0.18, 0.22, 0.25], apExtra: 0.003 },
  // Wind leap. strikes = attacks of each clone (+ apStrikes per point of AP, rounded down);
  // velClone = times YOUR speed; cloneHealth = max seconds a clone lasts
  jump: { def: 7, max: 11, air: 1, radius: 4.5, damage: [45, 55, 60, 85, 99], ap: 1, cloneDamage: [10, 11, 13, 14, 16], cloneAp: 0.15, strikes: 4, apStrikes: 0.02, every: 0.5, velClone: 2, rangeClone: 1.4, cloneHealth: 25 },
};

// ===== BARD GUITAR (war musician: rustic guitar and a small side drum) =====
//  Skill values with a list are per skill level. Percentages are fractions (0.4 = 40 %).
//  "ap" = share of Ability Power added. "apSomething" = fraction added per point of AP (0.002 = +0.2 %).
const BARD = {
  // Basic attack: a three-hit combo. dm = AD multiplier of each hit (thin sound wave, drum cone, big slowing wave).
  // window = seconds without attacking after which the combo restarts; cooldown = pause after the third hit
  combo: { dm: [0.95, 2.0, 1.7], window: 1.5, cooldown: 0.6 },
  // sp = units per game time unit. The thin wave stops at the first enemy; the big one pierces and slows.
  wave: { sp: 22, range: 14, width: 0.4 },
  drum: { arc: 200, radius: 5.5 },
  finale: { sp: 16, range: 14, width: 1.25, slow: 0.4, slowDur: 2.6 },   // slow = speed LOST
  // Passive, Musical Sonata: each skill that takes effect gives one stack for the bard itself, plus one per other
  // unit (ally or enemy) it reaches. Each stack regenerates health
  // for the bard and the allies within "radius" (regen = health per second, apRegen = share of AP per second) and
  // raises their mana regeneration (manaRegen = share per stack).
  passive: { max: 10, dur: 13, regen: 0.48, apRegen: 0.0025, manaRegen: 0.05, radius: 4.2 },
  // Skill 1, Magic Song: songs use the level of skill 1. The healing song and the dance are auras that follow the bard:
  // their buffs only work inside "radius", and a bard keeps one such aura at a time.
  // flare = seconds the war song colours stay around the bard (visual only, it gives no buff).
  war: { length: 14, width: 2.4, vel: 30, damage: [50, 60, 70, 80, 90], ap: 1.2, slow: 0.5, slowDur: 2, flare: 1.2 },
  // heal = TOTAL healing spread over healDur; the shield only reaches those below shieldBelow of their maximum health
  heal: { radius: 4.5, heal: [30, 40, 50, 60, 70], ap: 1, healDur: 6, shield: [30, 40, 50, 60, 70], apShield: 0.3, shieldBelow: 0.6, shieldDur: 2.5 },
  // Movement Dance: attacks = next basic attacks of the bard that become the third combo hit (they expire after attackDur)
  dance: { radius: 5, speed: [0.2, 0.25, 0.3, 0.35, 0.4], apSpeed: 0.002, dur: 6, attacks: 5, attackDur: 8 },
  // Skill 2, War Drums: vel = share of your speed while channelling. boost = extra damage and attack speed.
  // resist = share removed from the duration of stuns, roots and fear, and from the strength of slows.
  // calm = movement speed given only when no crowd control was removed from anyone.
  drums: { channel: 1, vel: 1.4, radius: 6, boost: [0.1, 0.15, 0.2, 0.25, 0.3], boostDur: 4, resist: 0.5, resistDur: 5, calm: [0.15, 0.17, 0.19, 0.21, 0.23], calmDur: 5 },
  // Skill 3, Musical Leap: needs an ally under the cursor ("pick" = how close). reduction = damage the ally stops taking;
  // vulnerable = extra damage taken by enemies within "radius" of the ally on landing; passDur = time both walk through units.
  // songCdCut = share of the remaining cooldown of this skill removed when leaping while the healing song or the dance plays
  // (that song also starts over), and again each time one of those songs is cast while this skill is recharging
  leap: { range: [10, 11, 12, 13, 15], pick: 2.5, air: 0.15, radius: 5, reduction: [0.03, 0.05, 0.07, 0.09, 0.11], apReduction: 0.0015, reductionDur: 5, passDur: 5, vulnerable: [0.1, 0.12, 0.14, 0.16, 0.18], vulnerableDur: 4, songCdCut: 0.5 },
};

// ===== PRIEST STAFF (support: heals, shields and a charged holy orb) =====
//  Skill values with a list are per skill level. Percentages are fractions (0.4 = 40 %).
const PRIEST = {
  // Basic attack: single-target holy orb. sp = units per game time unit; dm = AD multiplier; mp = % of max mana per shot.
  // A second hit in a row on the same enemy (within "window" seconds) slows it (slow = speed LOST) and consecrates it.
  basic: { sp: 28, range: 14, radius: 0.45, dm: 1, mp: 0.006, window: 5, slow: 0.3, slowDur: 2.5 },
  // Passive, Consecrate: mark = seconds an enemy stays consecrated. Each consecrating hit on a rival orc (and any Holy Orb hit) gives one speed
  // stack (speed + speedLv per hero level, up to "max") and extra mana regeneration (manaRegen + manaRegenLv per hero level)
  // for "dur" seconds. A shield or heal on the priest or on an ally renews it; on another ally it also shares both.
  // weaken = share of the damage a consecrated enemy deals that is removed while its mark lasts.
  passive: { mark: 10, weaken: 0.15, speed: 0.05, speedLv: 0.01, max: 3, dur: 10, manaRegen: 0.3, manaRegenLv: 0.01 },
  // Skills 1 and 2 charge while the key is held: max = seconds to full charge (then they fire); vel = speed KEPT meanwhile
  charge: { max: 0.9, vel: 0.85 },
  // Holy Orb (landing every bounce refunds its mana and casts a healing nova): damage / ap = first hit with no charge, damageMax / apMax = at full charge. bounce / bounceMax = the same
  // for every bounce, which adds apBounce at any charge. bounceRadius = how far it looks for the next enemy.
  orb: { sp: 13, range: 14, radius: 0.9, bounces: [2, 3, 4, 5, 6], bounceRadius: 8,
    damage: [10, 15, 25, 30, 35], ap: 0.35, damageMax: [40, 50, 60, 70, 80], apMax: 0.75,
    bounce: [5, 10, 15, 20, 25], bounceMax: [20, 25, 30, 35, 40], apBounce: 0.45 },
  // Power Shield (destroyed before running out = a small healing nova): shield / ap = points with no charge, shieldMax / apMax = at full charge
  // brokeCdCut = share of the remaining cooldown the caster gets back when the shield is destroyed.
  shield: { dur: 9, shield: [20, 25, 30, 35, 40], ap: 0.35, shieldMax: [63, 73, 83, 93, 103], apMax: 0.65, brokeCdCut: 0.5 },
  // Holy Novas: silence (seconds), then slow (speed LOST, apSlow per point of AP, up to slowMax), then heal.
  // Every nova deals damage (+ apDamage x AP) to the enemies inside. "small" replaces the last two when the first nova catches no enemy. pick = how close to the cursor an ally is followed.
  // warning = seconds each nova of the skill marks its area before hitting (the first one hits that long after the cast).
  nova: { range: [10, 11, 12, 13, 15], def: 6, radius: 6, every: 0.7, warning: 0.4, pick: 1.8,
    slow: [0.22, 0.27, 0.32, 0.37, 0.42], apSlow: 0.003, slowMax: 0.8, slowDur: 3.5,
    silence: [1.9, 2.5, 3.4, 4, 4.5],
    heal: [40, 50, 60, 70, 80], apHeal: 0.3,
    damage: [20, 30, 40, 50, 60], apDamage: 0.45,
    small: { count: 3, radius: 4.5, heal: [25, 35, 45, 55, 65], apHeal: 0.15 },
    // Empowerment of the next Holy Orb, granted for "dur" seconds when the silence nova catches rival orcs. Per orc caught, every hit
    // of that orb gets +damage (fraction, per nova level) plus flat damage of ap x AP. speed / size = its flight speed and size multipliers.
    // Instead of the orb, the next Power Shield can take the empowerment (whichever is cast first). "shield" is that empowered
    // shield, with flat values (any number of orcs), per nova level: bonus + ap x AP = extra points; radius / fear = area around the
    // shielded player and seconds its enemies flee; fearVel = speed the feared enemy KEEPS; hpRegen / mpRegen = share of the missing
    // health / mana (measured when the shield lands) restored over regenDur seconds.
    empower: { dur: 3, damage: [0.15, 0.175, 0.225, 0.25, 0.275], ap: 0.15, speed: 1.15, size: 1.1,
      shield: { bonus: [20, 25, 30, 35, 40], ap: 0.25, radius: 4.0, fear: [1.3, 1.5, 1.7, 1.9, 2.1], fearVel: 0.3, hpRegen: 0.2, mpRegen: 0.25, regenDur: 2.5 } } },
};

// ===== MUD CULTIST (tank: grows without limit by stacking max health; no mana) =====
//  Punch damage, speed and range are in its row of CLASSES.
const MUD = {
  basic: { spread: 0.15, knockback: 0.6 },   // spread = random damage variation
  stack: { hp: 1 },                          // permanent max health per enemy hit
  dash: { cooldownMult: 1.6 },               // multiplies the time to recover a dash bar (CHARACTER.dashCooldown)
  // every = stacks per growth step; pct = size gained per step; max = most extra size (1 = double)
  growth: { every: 10, pct: 0.055, max: 1.0 },
  // Living Shield, cast by every ability: points = base + perStack x stacks; duration = dur + durLv x hero level.
  // While it holds, enemies within radius are slowed (slow = speed removed) and the cultist heals
  // "heal" (share of max health per second) for each of them.
  shield: { base: 15, perStack: 1, dur: 2.5, durLv: 0.1, radius: 4, slow: 0.40, heal: 0.025 },
  // Skill 1, Mud Exposure: channels up to "charge" seconds (pressing again releases it early). The Living Shield grows up to x shieldMax and keeps
  // "steal" (share) of each rival shield inside the radius (once per rival). On release it explodes and leaves a puddle
  // that slows from slowMin to slowMax (speed removed) by how long it was charged, which also multiplies how long the
  // shield lasts afterwards. vel = speed kept while charging; hpCost = share of max health paid. Radius (steal,
  // explosion and puddle) grows with the cultist's size and, while charging, up to x radiusMax.
  // stackCost = passive stacks removed when the channel starts; if the explosion hits an enemy, stackReturn times what was
  // removed comes back (once per cast).
  exposure: { stackCost: 1, stackReturn: 2, charge: 2, vel: 0.78, shieldMax: 4, radiusMax: 2, steal: 0.75, radius: [3.15, 3.25, 3.35, 3.45, 3.55], damage: [30, 35, 40, 45, 50], ap: 0.2,
    slowMin: 0.20, slowMax: 0.70, puddle: 3, hpCost: 0.1 },
  // Skill 2, Dirt Charge: rolls up to "dist" at "vel" and explodes on the first enemy; with nothing in the way it just stops.
  // damage = damage + perStack x stacks + AP x ap. Crashing into a wall or pillar uses the "wall" numbers, adds
  // radiusBonus (share) to the radius and removes cdCut (share) of the remaining cooldown. Radius grows with size.
  // The explosion leaves a mud puddle of its same radius for "puddle" seconds that removes "slow" of the speed.
  // While rolling, the dash button turns the ball toward the cursor and restarts its distance: max = turns per cast; cost = dash bars per turn.
  charge: { redirect: { max: 2, cost: 0.5 }, dist: 14, vel: 12, radius: 5, damage: [20, 25, 30, 35, 40], perStack: 1.5, ap: 0.35, slow: [0.30, 0.40, 0.50, 0.60, 0.70], puddle: 2,
    wall: { radiusBonus: 0.6, damage: [30, 35, 40, 45, 50], perStack: 2.5, ap: 0.45, cdCut: 0.5 } },
  // Skill 3, Mud Tide: channels "channel" seconds (vel = speed kept) and then releases "waves" waves, one every "gap"
  // seconds, covering a cone of "range" (grows with size) and "angle" degrees from the inside out. damage = damage +
  // perStack x stacks + AP x ap; waves after the first one that hits an enemy deal "repeat" of it. slow = speed removed
  // for slowDur seconds. The last wave raises a mud wall along the far edge of the cone for "wall" seconds.
  tide: { channel: 0.4, vel: 0.9, range: 6, angle: 45, waves: 3, gap: 0.35, damage: [15, 20, 25, 30, 35], perStack: 2, ap: 0.25,
    repeat: 0.55, slow: [0.30, 0.35, 0.40, 0.45, 0.50], slowDur: 1.5, wall: 5 },
  // Visuals: max = mud clumps stuck on the body (one per stack); drip = drops per second per stack, up to dripMax
  particles: { max: 60, drip: 0.15, dripMax: 65 },
};

// ===== ARENA (PvP) =====
//  Each class's damage multiplier is in the "arena" column of CLASSES.
const ARENA_SETTINGS = {
  damage: 0.58,                // multiplier of all damage between players
  healing: 0.61,             // multiplier of heals and shields
  controls: 0.7,            // duration of stuns and roots
  levelsExtra: 2,           // stat levels you start with
  points: 2,                 // ability points to distribute
  levelsPerRound: 1,        // levels each orc gains at the end of a round (0 = none; each level gives stats + 1 ability point)
  positionDefensive: { melee: 0.3, proj: 0.5, skill: 0.2 },
  potionWarReduction: 0.25,
  frenzyInterval: 0.65,    // arc: time between arrows during the frenzy
  frenzyDur: 9,
  radius: 22,               // radius of the fighting ring (both maps)
  bigPlayers: 5,            // from this many players (bots included) the ring uses bigRadius
  bigRadius: 26,            // larger ring for big matches; past ~26 the ring starts swallowing the world's walls around the centre
};
