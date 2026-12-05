// Registry of the balance tables that skills read. defBalance(name, table, levelledKeys) is called right after each table: classes.js
// turns the per-level lists of every registered table into skill levels, and telemetry/tooltips walk the same registry.
// levelledKeys = the sub-tables whose number lists are skill levels (omit it when the whole table is).
const BALANCE_TABLES = {};
let balanceOwner = null; // class id whose file is registering tables
function defBalance(name, table, levelledKeys) {
  BALANCE_TABLES[name] = { table, levelledKeys, owner: balanceOwner };
}

// =====================================================================
//  ORC AND WEAPON BALANCE
//  Enemies and waves are in constants/mob_stats.js.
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
//  - Abilities: "damage" is the REAL damage of the ability; on hit, "ap" x the scaling stat is added (AD or AP, see below).
//  - "dm" (only on basic hits, clone and deflected projectiles) = multiplier.
//
//  DAMAGE STYLE (<CLASS>_DAMAGE table of each class)
//  - One entry per damage source: b = basic attack, s0..s2 = skills, p = passive.
//  - type: 'AD' = physical (reduced by armor, red numbers); 'AP' = magic (reduced by magic resist, violet numbers).
//  - scaling: the stat the damage grows with, 'AD' or 'AP'. supportScaling: the same for heals and shields. apRatio = AP ratio of an attack-based source scaling with AP.
//
//  AP % (everything starting with "ap")
//  - The share of the scaling stat each point adds to damage, as a fraction: 1 = 100 %, 0.5 = 50 %, 0 = adds nothing.
//  - It sits next to the number it accompanies and counts the same way: if that number is per hit, per second, per pulse or
//    total, so is the "ap".
//  - ap, apNova, apBurn, apMin, apMax, apHit, apDot = damage.
//  - apHeal, apShield = health / shield POINTS added per point of AP (0.5 = +50 % of AP).
//  - apSteal, apBlock = add to the adjacent PERCENTAGE per point of AP
//    (0.001 = +0.1 percentage points per point of AP, i.e. +5 % at 50 AP).
//  - A basic hit scaling with AD uses the player's AD. Scaling with AP it uses the AD column (and AD/lvl) of the class,
//    without items, plus AP x the "ap" of the caster's basic-attack row (or apRatio for weapon classes).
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
//  Health, mana and AD (initial and per level) are per class: they are in the stats row of its class block (CLASS_BALANCE).
const CHARACTER = {
  speed: 8.25,           // movement speed
  critMult: 1.8,            // critical hit damage multiplier (basic hits and abilities)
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

// ===== BASE STATS OF EACH CLASS =====
//  hits     = basic hits per second
//  arc   = melee hit angle (0 = does not hit in an arc)
//  range = melee reach; for ranged classes it is only what the AI uses
//            (the real shot range is in each class's block)
//  mSpd / aSpd = extra movement / attack speed
//  dashes  = dash bars
//  hp / mana = initial max health and mana
//  hp/lvl, mana/lvl, AD/lvl, AP/lvl = max health, max mana, AD and ability power gained per level up
//  AD      = attack damage at level 1 (what the basic hit deals, before items); for casters, the base of their magic basic
//  hp/s, mana/s = base health and mana regeneration per second at level 1 (items add on top)
//  hp/s lvl, mana/s lvl = how much each level up adds to that per-second regeneration
// ===== CLASSES: STATS, DIFFICULTY AND ABILITY COOLDOWNS, ONE BLOCK PER CLASS =====
//  Each class is identified by its id (the key of the block). Adding, moving or deleting a block never renumbers the others.
//  wire     = the number the class travels as over the network and in logs/replays. NEVER change it once released;
//             a new class takes the next free number (a repeated number stops the game at load).
//  kind     = weapon flags the engine reads (not balance, do not tune).
//  difficulty = shown in the class picker so new players know what to expect (it changes no stats): easy, normal, hard or expert.
//  stats    = one value per line, each with its own comment naming the column.
//  abilities = the three skills: [name, cooldown (levels 1 to 5), mana (levels 1 to 5)]; each of the last two can be a number
//             (same at all levels) or a list [level 1, 2, 3, 4, 5].
const CLASS_BALANCE = {};
function defClassBalance(id, block) {
  CLASS_BALANCE[id] = block;
  balanceOwner = id;
}

// ===== ARENA (PvP) =====
const ARENA_SETTINGS = {
  levelsExtra: 2,           // stat levels you start with
  points: 2,                 // ability points to distribute
  levelsPerRound: 1,        // levels each orc gains at the end of a round (0 = none; each level gives stats + 1 ability point)
  positionDefensive: { melee: 0.3, proj: 0.5, skill: 0.2 },
  potionWarReduction: 0.25,
  frenzyInterval: 0.65,    // arc: time between arrows during the frenzy
  frenzyDur: 9,
  pickTime: 12,             // seconds at the start of a round to read and pick abilities
  readyTime: 3,             // big 3-2-1 countdown that follows the pick time
  radius: 22,               // radius of the fighting ring (both maps)
  bigPlayers: 5,            // from this many players (bots included) the ring uses bigRadius
  bigRadius: 26,            // larger ring for big matches; past ~26 the ring starts swallowing the world's walls around the centre
};
defBalance('ARENA_SETTINGS', ARENA_SETTINGS);
