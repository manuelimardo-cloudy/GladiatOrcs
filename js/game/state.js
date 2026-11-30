// Global game state, item modifiers and gold.
const ONLINE=()=>NET.role!='solo'&&NET.started;
// P: acting player, LP: local player, PL: all players.
let P,LP,PL=[],E=[],Q=[],FX=[],wave,state,kills,T=0,spawnT=0,restT=0,overT=0,mt,shopT=0,collectT=0;
const MOD_KEYS=['dmg','max','def','msB','as','hpR','mpR','mpRp','xpB','block','manaHit'];
function applyMods(m,k){if(!m)return;for(const a of MOD_KEYS)if(m[a])P[a]=(P[a]||0)+k*m[a];
 P.hp=Math.min(P.max,P.hp+(k>0&&m.max||0))}
function goldHud(){const g=LP?viewPl().gold||0:0;txt($('gold'),'🪙 '+g);txt($('sh-gold'),g)}
function addGold(n,pl=P){pl.gold+=n;if(LP&&pl===viewPl())goldHud()}
