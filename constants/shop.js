// =====================================================================
//  SHOP: ITEMS
//  Change the numbers or texts, save the file and reload the game (F5).
//  Decimals use a DOT (1.5, not 1,5). Do not delete commas, quotes or braces.
//  In multiplayer, everyone must have the same shop.js.
// =====================================================================
//
//  EACH ITEM
//    id         = internal name. Do NOT change it on existing items (visible gear, some effects and translations use it).
//    icon       = emoji
//    name       = name shown in the shop (English)
//    price      = gold cost
//    stats      = what it gives while you own it (see list below)
//    text       = description of a special effect (optional, English)
//    active     = ability when used (optional, see below)
//    consumable = true if it is spent on use and can be bought many times
//
//  TRANSLATIONS: name, text and active.text here are the English texts. Other languages take them from js/i18n/<lang>.js
//    under the keys item.<id>.name, item.<id>.text, item.<id>.active (categories: shop_cat.<category id>), with the same
//    {placeholders}. If you change a text here, update those keys too (js/i18n/en and es). A key that is missing falls back
//    to the text written here.
//
//  STATS (percentages are fractions: 0.25 = 25 %)
//    damage              = attack damage (AD): added directly, the same for all classes
//    power               = ability power (AP): improves ability damage
//    armor               = reduces physical damage (weapon-class basic hits, enemy melee and arrows)
//    magicResist         = reduces magic damage (abilities, caster basic hits, damage over time, sorcerer attacks)
//    crit                = critical hit chance, for basic hits and abilities (CHARACTER.critMult in constants/orc_stats.js)
//    health, mana        = max health and mana
//    moveSpeed           = % movement speed
//    attackSpeed         = % attack speed
//    healthPerSecond     = health regenerated per second
//    manaPerSecond       = mana regenerated per second
//
//  ACTIVES: { type, cooldown (seconds), ...data, text }
//    type 'potion'        data: health, mana (recovered instantly)
//    type 'regeneration'  data: duration, health, mana (per second)
//    type 'charges'       data: manaPerCharge, chargesMax   (only works on the Mana Amulet)
//    type 'heal'          data: percent (of max health)
//    type 'roll'          data: duration (seconds untargetable)
//    type 'flash'         data: distance
//
//  NUMBERS INSIDE TEXTS
//    {duration} is replaced by the number in "duration". With a trailing %, {percent%}, shows 0.3 as 30%.
//    So when you change the number, the description updates itself.
//
//  ADDING AN ITEM: copy a line, give it a new id (no spaces) and change whatever you want.
//  A new item works, but it does not show on the orc. Maximum 31 non-consumable items.

const SHOP_SETTINGS = {
  sale: 0.65,        // selling recovers 65 % of the price
};

// There are 5 categories, one per vendor, in this order. Do not add or remove categories.
const SHOP = [
  // ===== VENDOR 1: WEAPONS =====
  { id: 'wpn', name: '⚔️ Weapons', items: [
    { id: 'orc_gauntlet', icon: '🥊', name: 'Orc Gauntlet', price: 40,
      stats: { damage: 35.1, health: 137.5, healthPerSecond: 8.25 } },
    { id: 'strength_bracelet', icon: '💪', name: 'Bracelet of Strength', price: 100,
      stats: { damage: 51, health: 220, healthPerSecond: 13.2 } },
    { id: 'fighter_chestplate', icon: '🦾', name: "Fighter's Chestplate", price: 250,
      stats: { armor: 25, damage: 57.4 } },
    { id: 'skirmisher_belt', icon: '🎗️', name: "Skirmisher's Belt", price: 150,
      stats: { armor: 24, damage: 19.1, health: 165, healthPerSecond: 9.9, attackSpeed: 0.36 } },
    { id: 'voodoo_head', icon: '🪆', name: 'Voodoo Doll Head', price: 150,
      stats: { damage: 28.7, healthPerSecond: 16.5 } },
    { id: 'victory_banner', icon: '🚩', name: 'Banner of Victory', price: 300,
      stats: { damage: 63.8, power: 75 } },
  ]},

  // ===== VENDOR 2: ARMOR =====
  { id: 'arm', name: '🛡️ Armor', items: [
    { id: 'crude_shield', icon: '🛡️', name: 'Crude Shield', price: 30,
      stats: { armor: 12 } },
    { id: 'light_leather', icon: '🦺', name: 'Light Leather Armor', price: 150,
      stats: { armor: 18 },
      active: { type: 'roll', cooldown: 14, duration: 1.5, text: 'you roll toward the cursor and become untargetable for {duration} s' } },
    { id: 'health_stone', icon: '🪨', name: 'Health Stone', price: 200,
      stats: { health: 550, healthPerSecond: 11 } },
    { id: 'heavy_mail', icon: '⛓️', name: 'Heavy Chainmail', price: 300,
      stats: { armor: 55 } },
    { id: 'life_gem', icon: '❤️', name: 'Gem of Life', price: 325,
      stats: { healthPerSecond: 38.5 } },
  ]},

  // ===== VENDOR 3: MAGIC ITEMS =====
  { id: 'mag', name: '✨ Magic Items', items: [
    { id: 'regen_ring', icon: '💍', name: 'Ring of Regeneration', price: 25,
      stats: { manaPerSecond: 6 } },
    { id: 'sustain_gem', icon: '💠', name: 'Gem of Sustain', price: 125,
      stats: { healthPerSecond: 11, manaPerSecond: 15 } },
    { id: 'mana_amulet', icon: '📿', name: 'Mana Amulet', price: 125,
      text: 'Gains a charge each time you cast a spell (max. {chargesMax})',
      active: { type: 'charges', cooldown: 5, manaPerCharge: 60, chargesMax: 10, text: 'consumes the charges and restores {manaPerCharge} mana for each one' } },
    { id: 'caster_gauntlet', icon: '🧤', name: "Caster's Gauntlet", price: 150,
      stats: { attackSpeed: 0.15, manaPerSecond: 10 } },
    { id: 'tiara', icon: '👑', name: 'Tiara of Upkeep', price: 500,
      stats: { healthPerSecond: 22, manaPerSecond: 15 },
      active: { type: 'regeneration', cooldown: 45, duration: 6, health: 82.5, mana: 50, text: 'regenerates {health} health and {mana} mana per second for {duration} s' } },
    { id: 'healing_scepter', icon: '🪄', name: 'Healing Scepter', price: 500,
      stats: { manaPerSecond: 10 },
      active: { type: 'heal', cooldown: 30, percent: 0.3, text: 'heals the ally under the cursor (or you) for {percent%} of their max health' } },
  ]},

  // ===== VENDOR 4: CONSUMABLES =====
  { id: 'con', name: '🧪 Consumables', items: [
    { id: 'prison_potion', icon: '🧃', name: 'Prison Potion', price: 10, consumable: true,
      active: { type: 'potion', cooldown: 1, health: 220, text: 'restores {health} health' } },
    { id: 'tank_potion', icon: '🍷', name: "Tank's Potion", price: 75, consumable: true,
      active: { type: 'potion', cooldown: 1, health: 1100, text: 'restores {health} health' } },
    { id: 'mage_potion', icon: '🧪', name: "Mage's Potion", price: 75, consumable: true,
      active: { type: 'potion', cooldown: 1, mana: 500, text: 'restores {mana} mana' } },
  ]},

  // ===== VENDOR 5: BOOTS =====
  { id: 'bot', name: '👢 Bootmaker', items: [
    { id: 'torn_boots', icon: '🩴', name: 'Torn Boots', price: 10,
      stats: { moveSpeed: 0.04 } },
    { id: 'worn_boots', icon: '🥾', name: 'Worn Boots', price: 50,
      stats: { moveSpeed: 0.07, armor: 8 } },
    { id: 'learner_boots', icon: '🎓', name: "Learner's Boots", price: 50,
      stats: { moveSpeed: 0.07, healthPerSecond: 5.5 } },
    { id: 'regen_boots', icon: '💧', name: 'Boots of Regeneration', price: 100,
      stats: { moveSpeed: 0.10 },
      active: { type: 'regeneration', cooldown: 30, duration: 5, mana: 60, text: 'regenerates {mana} mana per second for {duration} s' } },
    { id: 'escapist_boots', icon: '⚡', name: "Escapist's Boots", price: 100,
      stats: { moveSpeed: 0.10 },
      active: { type: 'flash', cooldown: 25, distance: 8, text: 'you flash up to {distance} distance toward the cursor' } },
    { id: 'defender_boots', icon: '👢', name: "Defender's Boots", price: 100,
      stats: { moveSpeed: 0.10, armor: 20 } },
    { id: 'shooter_boots', icon: '👟', name: "Shooter's Boots", price: 100,
      stats: { moveSpeed: 0.10, attackSpeed: 0.15 } },
  ]},
];
