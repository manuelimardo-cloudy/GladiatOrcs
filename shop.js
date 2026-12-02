// =====================================================================
//  SHOP: ITEMS
//  Change the numbers or texts, save the file and reload the game (F5).
//  Decimals use a DOT (1.5, not 1,5). Do not delete commas, quotes or braces.
//  In multiplayer, everyone must have the same shop.js.
// =====================================================================
//
//  EACH ITEM
//    id         = internal name. Do NOT change it on existing items (visible gear and some effects use it).
//    icon      = emoji
//    name     = name shown in the shop
//    price     = gold cost
//    stats      = what it gives while you own it (see list below)
//    text      = description of a special effect (optional)
//    active     = ability when used (optional, see below)
//    consumable = true if it is spent on use and can be bought many times
//
//  STATS (percentages are fractions: 0.25 = 25 %)
//    damage                = attack damage (AD): added directly, the same for all classes
//    power               = ability power (AP): improves ability damage
//    fuerza, agilidad, intelligence = attribute points (what each one adds: ATTR_PER in balance_orcs.js)
//    defense             = defense
//    vida, mana          = max health and mana
//    velMov              = % movement speed
//    velAttack           = % attack speed
//    healthPerSecond      = health regenerated per second
//    manaPerSecond      = mana regenerated per second
//    regenMana           = % mana regeneration
//    experience         = % extra experience
//    block             = block chance (a block ignores the % of damage given by BLOCK_REDUCE in balance_orcs.js; in texts use {BLOCK_REDUCE%})
//    manaPerStrike        = mana recovered on each attack
//    stealHealthAura        = % of damage nearby allies (and you) steal as health
//    damageAura            = % extra damage for all allies
//  stealHealthAura and damageAura do NOT show up in the description by themselves: write them in "text".
//
//  ACTIVES: { tipo, recarga (seconds), ...data, texto }
//    tipo 'potion'        data: vida, mana (recovered instantly)
//    tipo 'regeneration'  data: duracion, vida, mana (per second)
//    tipo 'charges'        data: manaPerCharge, chargesMax   (only works on the Mana Amulet)
//    tipo 'heal'         data: porcentaje (of max health)
//    tipo 'roll'         data: duracion (seconds untargetable)
//    tipo 'flash'         data: distancia
//
//  NUMBERS INSIDE TEXTS
//    {duration} is replaced by the number in "duration". With a trailing %, {percent%}, shows 0.3 as 30%.
//    So when you change the number, the description updates itself.
//
//  ADDING AN ITEM: copy a line, give it a new id (no spaces) and change whatever you want.
//  A new item works, but it does not show on the orc. Maximum 31 non-consumable items.

const SHOP_SETTINGS = {
  sale: 0.65,        // selling recovers 65 % of the price
  radiusAura: 10,      // range of stealHealthAura
};

// There are 5 categories, one per vendor, in this order. Do not add or remove categories.
const SHOP = [
  // ===== VENDOR 1: WEAPONS =====
  { id: 'wpn', name: '⚔️ Armas', items: [
    { id: 'orc_gauntlet', icon: '🥊', name: 'Guantelete orco', price: 40,
      stats: { damage: 11, strength: 5 } },
    { id: 'strength_bracelet', icon: '💪', name: 'Brazalete de fuerza', price: 100,
      stats: { strength: 8, damage: 16 } },
    { id: 'fighter_chestplate', icon: '🦾', name: 'Pechera del luchador', price: 250,
      stats: { defense: 25, damage: 18 } },
    { id: 'skirmisher_belt', icon: '🎗️', name: 'Cinturón del escaramuzador', price: 150,
      stats: { defense: 12, damage: 6, strength: 6, agility: 12 } },
    { id: 'voodoo_head', icon: '🪆', name: 'Cabeza de muñeco vudú', price: 150,
      stats: { stealHealthAura: 0.08 },
      text: 'Aura: los aliados cercanos (y vos) roban {stealHealthAura%} del daño infligido como vida' },
    { id: 'victory_banner', icon: '🚩', name: 'Banner de la victoria', price: 300,
      stats: { damageAura: 0.18 },
      text: 'Aura: todos los aliados hacen +{damageAura%} de daño' },
  ]},

  // ===== VENDOR 2: ARMOR =====
  { id: 'arm', name: '🛡️ Armaduras', items: [
    { id: 'crude_shield', icon: '🛡️', name: 'Escudo tosco', price: 30,
      stats: { defense: 8, block: 0.09 },
      text: '{block%} de probabilidad de ignorar el {BLOCK_REDUCE%} del daño de un ataque' },
    { id: 'light_leather', icon: '🦺', name: 'Armadura de cuero liviano', price: 150,
      stats: { defense: 18 },
      active: { type: 'roll', cooldown: 14, duration: 1.5, text: 'rodás hacia el cursor y quedás inapuntable {duration} s' } },
    { id: 'health_stone', icon: '🪨', name: 'Piedra de salud', price: 200,
      stats: { health: 100, healthPerSecond: 2 } },
    { id: 'heavy_mail', icon: '⛓️', name: 'Armadura de malla pesada', price: 300,
      stats: { defense: 55 } },
    { id: 'life_gem', icon: '❤️', name: 'Gema de vida', price: 325,
      stats: { healthPerSecond: 7 } },
  ]},

  // ===== VENDOR 3: MAGIC ITEMS =====
  { id: 'mag', name: '✨ Objetos mágicos', items: [
    { id: 'regen_ring', icon: '💍', name: 'Anillo de regeneración', price: 25,
      stats: { manaPerSecond: 1.2 } },
    { id: 'sustain_gem', icon: '💠', name: 'Gema del sustain', price: 125,
      stats: { healthPerSecond: 2, manaPerSecond: 3 } },
    { id: 'mana_amulet', icon: '📿', name: 'Amuleto de maná', price: 125,
      text: 'Gana una carga cada vez que lanzás un hechizo (máx. {chargesMax})',
      active: { type: 'charges', cooldown: 5, manaPerCharge: 12, chargesMax: 10, text: 'consume las cargas y recupera {manaPerCharge} de maná por cada una' } },
    { id: 'caster_gauntlet', icon: '🧤', name: 'Guantelete del caster', price: 150,
      stats: { velAttack: 0.15, manaPerStrike: 2.8 } },
    { id: 'tiara', icon: '👑', name: 'Tiara del mantenimiento', price: 500,
      stats: { healthPerSecond: 4, manaPerSecond: 3 },
      active: { type: 'regeneration', cooldown: 45, duration: 6, health: 15, mana: 10, text: 'regenera {health} de vida y {mana} de maná por segundo durante {duration} s' } },
    { id: 'healing_scepter', icon: '🪄', name: 'Cetro de curación', price: 500,
      stats: { regenMana: 0.5 },
      active: { type: 'heal', cooldown: 30, percent: 0.3, text: 'cura al aliado bajo el cursor (o a vos) el {percent%} de su vida máxima' } },
  ]},

  // ===== VENDOR 4: CONSUMABLES =====
  { id: 'con', name: '🧪 Consumibles', items: [
    { id: 'prison_potion', icon: '🧃', name: 'Poción de cárcel', price: 10, consumable: true,
      active: { type: 'potion', cooldown: 1, health: 40, text: 'regenera {health} de vida' } },
    { id: 'tank_potion', icon: '🍷', name: 'Poción del tank', price: 75, consumable: true,
      active: { type: 'potion', cooldown: 1, health: 200, text: 'regenera {health} de vida' } },
    { id: 'mage_potion', icon: '🧪', name: 'Poción del mago', price: 75, consumable: true,
      active: { type: 'potion', cooldown: 1, mana: 100, text: 'regenera {mana} de maná' } },
  ]},

  // ===== VENDOR 5: BOOTS =====
  { id: 'bot', name: '👢 Zapatería', items: [
    { id: 'torn_boots', icon: '🩴', name: 'Botas desgarradas', price: 10,
      stats: { velMov: 0.04 } },
    { id: 'worn_boots', icon: '🥾', name: 'Botas usadas', price: 50,
      stats: { velMov: 0.07, defense: 8 } },
    { id: 'learner_boots', icon: '🎓', name: 'Botas del aprendizaje', price: 50,
      stats: { velMov: 0.07, experience: 0.10 } },
    { id: 'regen_boots', icon: '💧', name: 'Botas de regeneración', price: 100,
      stats: { velMov: 0.10 },
      active: { type: 'regeneration', cooldown: 30, duration: 5, mana: 12, text: 'regenera {mana} de maná por segundo durante {duration} s' } },
    { id: 'escapist_boots', icon: '⚡', name: 'Botas del escapista', price: 100,
      stats: { velMov: 0.10 },
      active: { type: 'flash', cooldown: 25, distance: 8, text: 'flash de hasta {distance} de distancia hacia el cursor' } },
    { id: 'defender_boots', icon: '👢', name: 'Botas del defensor', price: 100,
      stats: { velMov: 0.10, defense: 20 } },
    { id: 'shooter_boots', icon: '👟', name: 'Botas del tirador', price: 100,
      stats: { velMov: 0.10, velAttack: 0.15 } },
  ]},
];
