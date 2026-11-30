// Global game state, item modifiers and gold.
const ONLINE=()=>NET.role!='solo'&&NET.started;
// P: acting player, LP: local player, PL: all players.
let P,LP,PL=[],E=[],Q=[],FX=[],wave,state,kills,T=0,spawnT=0,restT=0,overT=0,mt,shopT=0,collectT=0;
const MOD_KEYS=['str','agi','int','dmg','max','mmp','def','msB','as','hpR','mpR','mpRp','xpB','block','manaHit'];
function applyMods(m,k){addMods(P,m,k)}
// goldWho/goldSeen: último oro mostrado, para el "+N" (no salta al cambiar de jugador observado ni al reiniciar).
let goldWho=null,goldSeen=0;
function goldHud(){const who=LP?viewPl():null,g=who?who.gold||0:0;txt($('gold'),'🪙 '+g);txt($('sh-gold'),g);
 if(who===goldWho&&g>goldSeen)goldPlus(g-goldSeen);goldWho=who;goldSeen=g}
function goldPlus(n){const el=document.createElement('span');el.className='gold-plus';el.textContent='+'+n;el.style.right=(4+Math.random()*18)+'px';$('gold-row').appendChild(el);setTimeout(()=>el.remove(),800)}
function addGold(n,pl=P){pl.gold+=n;if(LP&&pl===viewPl())goldHud()}
