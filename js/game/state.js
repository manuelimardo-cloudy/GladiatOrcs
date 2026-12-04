// Global game state, item modifiers and gold.
const ONLINE = () => NET.role != 'solo' && NET.started;
// P: acting player, LP: local player, PL: all players.
let P,
  LP,
  PL = [],
  E = [],
  Q = [],
  FX = [],
  wave,
  state,
  kills,
  T = 0,
  spawnT = 0,
  restT = 0,
  overT = 0,
  mt,
  shopT = 0,
  collectT = 0;
const MOD_KEYS = [
  'str', // strength
  'agi', // agility
  'int', // intelligence
  'dmg', // damage
  'ap', // ability power
  'max', // max health
  'mmp', // max mana
  'def', // defense
  'msB', // move speed bonus
  'as', // attack speed
  'hpR', // health per second
  'mpR', // flat mana per second
  'mpRp', // mana regen multiplier
  'xpB', // experience bonus
  'block', // block chance
  'manaHit', // mana per strike
];
function applyMods(m, k) {
  addMods(P, m, k);
}
// Last gold shown, so "+N" doesn't fire when the spectated player changes or on restart.
let goldWho = null,
  goldSeen = 0;
function goldHud() {
  const who = LP ? viewPl() : null,
    g = who ? who.gold || 0 : 0;
  txt($('gold'), '🪙 ' + g);
  txt($('sh-gold'), g);
  if (who === goldWho && g > goldSeen) {
    goldPlus(g - goldSeen);
  }
  goldWho = who;
  goldSeen = g;
}
function goldPlus(n) {
  const el = document.createElement('span');
  el.className = 'gold-plus';
  el.textContent = '+' + n;
  el.style.right = 4 + Math.random() * 18 + 'px';
  $('gold-row').appendChild(el);
  setTimeout(() => el.remove(), 800);
}
function addGold(n, pl = P) {
  pl.gold += n;
  if (LP && pl === viewPl()) {
    goldHud();
  }
}
// Arena PvP state (arena.js). mode 1 = free-for-all (team = slot), 2 = teams (0 red / 1 blue); set before reset().
const ARENA = { on: false, mode: 0, map: 0, score: [0, 0, 0, 0, 0, 0, 0, 0], round: 0, frz: 0, next: 0, R: 22, WIN: 3 },
  TEAMC = [0xff5040, 0x40a0ff],
  TEAMN = [tl('team.red'), tl('team.blue')],
  TEAMI = ['🔴', '🔵'];
const teamCol = (t) => (ARENA.mode == 1 ? PCOL[t] : TEAMC[t]);
const ally = (a, b) => !ARENA.on || !a || !b || a.team === b.team;
