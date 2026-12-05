// =====================================================================
//  MONSTER BALANCE
//  Enemies, their abilities, the waves and general settings.
//  Orcs and their weapons are in constants/orc_stats.js.
//  Change the numbers, save the file and reload the game (F5).
//  Decimals use a DOT (1.5, not 1,5). Do not delete commas or brackets.
// =====================================================================

// ===== ENEMIES =====
//  pts   = wave cost (more pts = fewer spawn and they drop more gold)
//  weight  = how often it spawns (0 = never)
//  maxCopies  = max % of the wave points it can take up (100 = filler, no limit)
//  fromWave = first wave it can appear in
//  health, damage, vel, xp = stats at wave 1
const ENEMIES = [
// name                    pts  weight cap  from   health damage vel    xp
  ['mob_goblin',                3,   10,   100,    1,    239.5,   38.5,     6.2,   1.4],
  ['mob_skeleton_warrior',    6,    8,   100,    1,   462.8,   71.5,    5,   2.4],
  ['mob_goblin_dart_thrower',    4,    6,    40,    1,    159.5,   10.725,  5.5,   1.4],
  ['mob_archer',               7,    5,    40,    1,   414.7,   21.45,   3.8,   2.4],
  ['mob_bomb',                8,    5,    20,    1,    287.1,   209,    4.8,   5],
  ['mob_slime',                12,    5,    60,    1,   638,   55,    4,     8],
  ['mob_spectre',             12,    4,    55,    1,   446.6,   99,    4,     8],
  ['mob_scorpion',            10,    3,    55,    1,   957,   138,    6.1,  8],
  ['mob_brute',                9,    3,    35,    1,   1339.8,   165,    4,    12],
  ['mob_dark_sorcerer',    7,    4,    50,    1,   574.2,   60.5,    3.9,  2.6],
  ['mob_minotaur',            18,    3,    30,    1,   1595,   165,    5,    15],
];

// ===== ENEMY ABILITIES =====
//  - Times in seconds. Distances and radii in game units. "vel" uses the same scale as the ENEMIES table.
//  - dm = enemy damage multiplier ("damage" column of ENEMIES, which grows with the waves).
//  - charge = warning time before the hit. cooldown = wait until it can be used again.
//  - distMin / distMax = distance from the target at which they dare to use it.
//  - Cooldown is shortened by "abilitiesPerHumanExtra" (GENERAL).
//  - If a comma or a number is missing, the game does not start or the ability fails.
const NPC_ABILITIES = {
  // Goblin, Skeleton warrior, Brute and other melee units. charge = delay between the gesture and the hit
  melee: { charge: 0.35, every: 1.83333 },

  // range = distance they shoot from; flight = how far the projectile travels
  archer:      { range: 12, every: 3, vel: 22, flight: 66 },
  dartThrower:  { range: 12, every: 3, vel: 22, flight: 66 },

  // Dark sorcerer. Orb that explodes in an area (damage = "damage" column) where the target was or on touching someone
  sorcerer:    { range: 11, every: 3.2, vel: 13, radius: 2.2 },

  // Sorcerer beam: warns on the ground and hits the whole line after "charge". Damage = damage x dm (60.5 x 4.5 = 272 at wave 1)
  shadowRay: { distMax: 15, charge: 0.63, dm: 4.5, len: 16, width: 1.8, cooldown: 10 },

  // How the archer, dart thrower and sorcerer move: they close in up to "approach" and back off if you are closer than "near"
  // (up to "far"). reaction = delay before backing off, duration = max time backing off, speed = x their vel
  retreat: { approach: 10, near: 5, far: 7, reaction: 1, duration: 1.16667, rest: 5, speed: 1.2 },

  // Slime. damage = fixed points (does NOT use the "damage" column nor grow with the waves)
  slimeJump: { damage: 550, distMin: 2.2, distMax: 8, charge: 1.2, flight: 0.83333, radius: 3.2, cooldown: 6, cooldownInterrupted: 3 },

  // Bomb. dmgToEnemies = damage its explosion deals to other enemies
  bombExplosion: { distMax: 3, charge: 1, radius: 4, dm: 4.5, dmgToEnemies: 0.5 },

  // Spectre. healthCost = fraction of its max health lost when teleporting (0 = none)
  ghostTeleport: { distMin: 2.5, distMax: 10, charge: 1.1, radius: 2.4, dm: 3.2, cooldown: 4.5, healthCost: 0.35 },

  // Scorpion
  scorpionStinger: { distMin: 3, distMax: 15, charge: 0.9, dm: 3, vel: 70, range: 17.6, cooldown: 2.6 },

  // Brute. health = gets enraged below that fraction; vel = x speed; damageReceived = x damage taken
  bruteFury: { health: 0.3, vel: 1.5, damageReceived: 0.7 },

  // Minotaur: Stampede. Charges toward where the target is walking. damage = fixed points (does not grow with the waves)
  // vel = x its vel while charging; len = distance travelled; width = width of the strip it hits
  stampede: { damage: 468, distMin: 3, distMax: 12, charge: 0.4, vel: 5, len: 18, width: 3.2, cooldown: 8 },
};

balanceOwner = 'monsters';

// ===== ARMOR AND MAGIC RESIST (players and enemies) =====
//  perPoint = damage reduction per point (0.01 = 1 %). cap = highest reduction reachable.
const RESISTANCE = {
  perPoint: 0.01,
  cap: 0.75,
};
defBalance('RESISTANCE', RESISTANCE);

//  armor reduces AD (physical) damage, magicResist reduces AP (magic) damage. attack = type of its basic attack or shot.
const MONSTER_DEFENSE = {
  mob_goblin: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_skeleton_warrior: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_goblin_dart_thrower: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_archer: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_bomb: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_slime: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_spectre: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_scorpion: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_brute: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_dark_sorcerer: { armor: 0, magicResist: 0, attack: 'AD' },
  mob_minotaur: { armor: 0, magicResist: 0, attack: 'AD' },
};
defBalance('MONSTER_DEFENSE', MONSTER_DEFENSE);

//  Damage type of each enemy ability: AD or AP.
const MONSTER_ABILITY_TYPES = {
  sorcerer: 'AP',
  shadowRay: 'AP',
  slimeJump: 'AP',
  bombExplosion: 'AP',
  ghostTeleport: 'AP',
  scorpionStinger: 'AP',
  stampede: 'AP',
};
defBalance('MONSTER_ABILITY_TYPES', MONSTER_ABILITY_TYPES);
balanceOwner = null;

// ===== WAVES =====
//  Each row is a wave: adding or removing rows changes how many waves the match has.
//  mult  = points multiplier (1 = normal, 1.4 = peak, marked with ⚠)
//  types = how many enemy kinds are mixed
const WAVES = [
// wave    mult  types
  [ 1,     1.0,   2],
  [ 2,     1.0,   3],
  [ 3,     1.4,   3],
  [ 4,     1.1,   3],
  [ 5,     1.1,   4],
  [ 6,     1.5,   4],
  [ 7,     1.2,   4],
  [ 8,     1.2,   4],
  [ 9,     1.6,   4],
  [10,     1.3,   4],
  [11,     1.3,   5],
  [12,     1.7,   5],
  [13,     1.4,   5],
  [14,     1.4,   5],
  [15,     1.8,   5],
  [16,     2.0,   5],   // reserved for the final boss
];

// ===== GENERAL =====
const GENERAL = {
  pointsBase: 180,                 // wave 1 points
  growth: 0.12,               // 0.12 = +12 % points per wave
  variation: 0.1,                 // ±8 % randomness in points
  extraPerPlayer: 0.35,            // +60 % points per additional player (includes AI)
  distanceCap: 30,              // max % between archers and dart throwers combined

  healthPerWave: 0.23,             // +27 % enemy health per wave
  damagePerWave: 0.135,            // +13.5 % damage per wave
  healthBoxPerWave: 0.18,

  healthPerHumanExtra: 0.22,        // per additional human player
  damagePerHumanExtra: 0.20,
  abilitiesPerHumanExtra: 0.10,  // enemies use their abilities more often

  secondsBetweenEnemies: 0.40,     // how often an enemy enters through the gates
  maxEnemiesAlive: 100,
  ptsPerCoin: 5,                 // an enemy drops pts / 5 coins (raise = less gold)
};
