// Global game state, item modifiers and gold.
const ONLINE=()=>NET.role!='solo'&&NET.started;
// P: acting player, LP: local player, PL: all players.
let P,LP,PL=[],E=[],Q=[],FX=[],wave,state,kills,T=0,spawnT=0,restT=0,overT=0,mt,shopT=0,collectT=0;
function applyMods(m,k){for(const a of['dmg','max','sm','killHeal','dmgReduce','skillDmg','msB','stR'])if(m[a])P[a]+=k*m[a];
 if(m.cd)CDM=CDM.map(c=>k>0?c*m.cd:c/m.cd);
 P.hp=Math.min(P.max,P.hp+(k>0&&m.heal||0));P.st=Math.min(P.st+(k>0&&m.sm||0),P.sm)}
function goldHud(){const g=LP?LP.gold:0;txt($('gold'),'🪙 '+g);txt($('sh-gold'),g)}
function addGold(n,pl=P){pl.gold+=n;if(pl===LP)goldHud()}
