// Dev tools: the dev menu (toggled from the pause menu). The FPS/ping overlay and the performance panel live in dev/perf.js.
// Cheats act on the player who used them. Guests send them to the host (t:'dev'), who runs them and announces the cheat to everyone in the big message.
const DEV_SAVED=(()=>{try{return JSON.parse(localStorage.getItem('gcsDev'))||{}}catch(_){return {}}})();
const DEV={god:!!DEV_SAVED.god,noCd:!!DEV_SAVED.noCd,mana:!!DEV_SAVED.mana,spd:1,prof:false,perf:new URLSearchParams(location.search).get('debug')=='1'};
const devCan=()=>!!LP&&state!='menu';
let devEl=null;

// Per-frame cheat effects, run after the simulation step.
function devTick(){if(state=='menu')return;
 for(const pl of PL){const d=pl.dv;if(!d)continue;
  if(d.noCd){pl.cd.fill(0);pl.dc=0;pl.st=pl.sm}
  if(d.mana)pl.mp=pl.mmp}}

// Puts a player down through the normal damage path (bypasses god/dash/shield).
function devDown(pl){if(state!='play'&&state!='shop')return devNote('Solo en partida');if(pl.down)return devNote('Ya está caído');withP(pl,()=>{P.inv=0;P.dash=0;P.cube=0;P.sh=0;const def=P.def,block=P.block;P.def=0;P.block=0;const dv=P.dv,g=dv&&dv.god;if(dv)dv.god=false;hurtP(P.hp/(1-(P.dmgReduce||0))+1);if(dv)dv.god=g;P.def=def;P.block=block})}
function devNote(t){showMsg('🛠 '+t,1100)}
function devKillAll(){for(const e of E.slice())if(!e.dead&&!e.t.crate)withP(LP,()=>hurt(e,e.hp+1,false,true))}
function devClearField(){for(const e of E)removeEnemy(e);E=[];Q=[]}
function devGoWave(n){n=Math.max(1,Math.min(TOTAL_WAVES,n|0));if(state=='over')return devNote('Partida terminada');
 if(state=='shop'){wave=n-1;closeShop()}else{devClearField();wave=n-1;nextWave()}}
const DEV_LBL={shop:'Ir a la tienda',leave:'Salir de la tienda',next:'Siguiente oleada',wave:'Ir a la oleada',kill:'Matar enemigos',gold:'Fijar oro',gold1k:'+1000 de oro',heal:'Curar / revivir',lvl:'Subir nivel',spawn:'Spawn de enemigos',die:'Caer (espectar)',downAlly:'Tumbar aliado',god:'Invulnerable',noCd:'Sin cooldowns',mana:'Maná infinito',spd:'Velocidad'};
const DEV_ACT={
 shop(){if(state=='shop')return devNote('Ya estás en el mercado');if(state!='play')return;devClearField();openShop()},
 leave(){if(state=='shop')closeShop();else devNote('No estás en el mercado')},
 next(){devGoWave(wave+1)},
 wave(pl,v){devGoWave(v)},
 kill(){devKillAll()},
 gold(pl,v){const n=Math.max(0,Math.floor(+v||0));pl.gold=n;if(pl===LP){goldHud();refreshVendor()}},
 gold1k(pl){addGold(1000,pl);if(pl===LP)refreshVendor()},
 heal(pl){withP(pl,()=>{if(P.down&&!P.gone&&state!='over'){P.down=false;P.rev=0;unDown()}P.hp=P.max;P.mp=P.mmp;P.st=P.sm})},
 lvl(pl){withP(pl,()=>gain1(P.nx-P.xp))},
 spawn(pl,v){const t=v&&v.t|0,n=Math.max(1,Math.min(50,v&&v.n|0));if(state!='play'||!TY[t])return devNote('Solo en combate');for(let i=0;i<n;i++)spawn(t)},
 die(pl){if(!PL.some(o=>o!==pl&&!o.down&&!o.gone))devNote('Sin aliados vivos: perderías la partida (agregá IA en la sala)');else devDown(pl)},
 downAlly(pl){const al=PL.filter(o=>o!==pl&&!o.down&&!o.gone);if(!al.length)return devNote('No hay aliados vivos');const t=pl===LP&&specOk(SPEC)?SPEC:al[Math.random()*al.length|0];devDown(t);devNote('Cayó '+(t.name||'aliado'))},
 // Toggles receive the desired state (v) so they stay in sync with the persisted DEV flags.
 god(pl,v){pl.dv.god=!!v},
 noCd(pl,v){pl.dv.noCd=!!v},
 mana(pl,v){pl.dv.mana=!!v},
 spd(pl,v){DEV.spd=[.25,.5,1,2,4].includes(+v)?+v:1}};
const DEV_LOCAL={perf(){devPerfShow(!DEV.perf)},prof(){profToggle()},lang(){setLang(I18N.lang=='es'?'en':'es')}};
const DEV_TOG=['god','noCd','mana'];

// Small stacked notice seen by everyone; its timer only runs while the game is not paused, so a pause never hides it.
function devAnnounce(t,slot){let box=$('dvn');if(!box){box=document.createElement('div');box.id='dvn';document.body.appendChild(box)}
 const el=document.createElement('div');el.textContent='🛠 '+t;el.dataset.t=4500;box.appendChild(el);while(box.children.length>4)box.firstChild.remove()}
setInterval(()=>{const box=$('dvn');if(!box||(typeof paused!='undefined'&&paused)||(typeof GS!='undefined'&&GS.hostPaused))return;
 for(const el of [...box.children]){el.dataset.t-=250;if(el.dataset.t<=0)el.remove();else if(el.dataset.t<500)el.style.opacity=el.dataset.t/500}},250);

// Runs a cheat for pl (host / solo only), announcing it to everyone in online games.
function devExec(pl,a,v){if(!DEV_ACT[a]||!pl||state=='menu')return;
 if(!pl.dv)pl.dv={};
 DEV_ACT[a](pl,v)
 if(NET.role){const t=String(pl.name||'Jugador').replace(/[\u0000-\u001f<>]/g,'').slice(0,16)+' usó: '+DEV_LBL[a]+(a=='wave'?' '+(+v||''):a=='spd'?' ×'+(+v||''):'')+(DEV_TOG.includes(a)?(pl.dv[a]?' (on)':' (off)'):'');devAnnounce(t,pl.slot);if(NET.role=='host')netBroadcast({t:'dvn',x:t,s:pl.slot})}}
// Entry point of the dev menu: local on solo/host, over the net on guests.
function devRun(a,v){if(DEV_LOCAL[a])return DEV_LOCAL[a]();
 if(DEV_TOG.includes(a)){DEV[a]=!DEV[a];v=DEV[a]?1:0;try{localStorage.setItem('gcsDev',JSON.stringify({god:DEV.god,noCd:DEV.noCd,mana:DEV.mana}))}catch(_){}}
 if(NET.role=='guest')netSend(NET.conn,{t:'dev',a,v});else devExec(LP,a,v)}
function devRecv(slot,m){const pl=PL.find(o=>o.slot==slot);if(!pl||pl.bot||pl.gone||!NET.started||typeof m.a!='string'||!rl(slot,'dev',4,6))return;
 const a=m.a;if(!Object.hasOwn(DEV_ACT,a))return;let v=m.v;
 if(a=='spawn')v=v&&typeof v=='object'?{t:v.t|0,n:v.n|0}:null;else if(typeof v!='number')v=0;
 devExec(pl,a,v)}

const devArg=a=>a=='gold'?+$('dev-gold').value||0:a=='wave'?+$('dev-wave').value:a=='spawn'?{t:+$('dev-ety').value,n:+$('dev-ecnt').value}:0;
function devBuild(){devEl=document.createElement('div');devEl.id='dev';
 const b=(a,l)=>'<button data-a="'+a+'">'+l+'</button>';
 devEl.innerHTML='<h4>🛠 Dev <button data-a="close">✕</button></h4><div id="dev-st"></div>'+
  '<fieldset><legend>Toggles</legend>'+b('god','Invulnerable')+b('noCd','No cooldowns')+b('mana','Maná infinito')+b('perf','FPS / ping')+b('prof','📊 Rendimiento')+b('lang','🌐 Idioma ES / EN')+'</fieldset>'+
  '<fieldset><legend>Flujo</legend>'+b('shop','Ir a la tienda')+b('leave','Salir de la tienda')+b('next','Siguiente oleada')+b('kill','Matar enemigos')+
  '<label>Oleada <input id="dev-wave" type="number" min="1" max="'+TOTAL_WAVES+'" value="1">'+b('wave','Ir')+'</label></fieldset>'+
  '<fieldset><legend>Jugador</legend><label>Oro <input id="dev-gold" type="number" min="0" step="50">'+b('gold','Fijar')+b('gold1k','+1000')+'</label>'+b('heal','Curar / revivir')+b('lvl','Subir nivel')+'</fieldset>'+
  '<fieldset><legend>Espectador</legend>'+b('die','Caer (espectar)')+b('downAlly','Tumbar aliado')+b('heal','Revivir')+'</fieldset>'+
  '<fieldset><legend>Enemigos</legend><label><select id="dev-ety">'+TY.map((t,i)=>'<option value="'+i+'">'+mobName(t)+'</option>').join('')+'</select> × <input id="dev-ecnt" type="number" min="1" max="50" value="1">'+b('spawn','Spawn')+'</label></fieldset>'+
  '<fieldset><legend>IA (sala coop)</legend>'+b('botAdd','Agregar IA')+b('botDel','Quitar IA')+'<div id="dev-bn"></div><div id="dev-bots"></div></fieldset>'+
  '<fieldset><legend>Velocidad</legend>'+[.25,.5,1,2,4].map(s=>'<button data-spd="'+s+'">×'+s+'</button>').join('')+'</fieldset>';
 document.body.appendChild(devEl);
 devEl.addEventListener('pointerdown',e=>{e.stopPropagation();const el=e.target.closest('button');if(!el)return;
  if(el.dataset.spd){if(devCan())devRun('spd',+el.dataset.spd);DEV.spd=+el.dataset.spd}else if(el.dataset.a=='botAdd'||el.dataset.a=='botDel')$('dev-bn').textContent=lobbyBot(el.dataset.a=='botAdd');else if(el.dataset.a=='close')devToggle();else if(DEV_LOCAL[el.dataset.a])devRun(el.dataset.a);else if(!devCan())return devNote('Empezá una partida');else devRun(el.dataset.a,devArg(el.dataset.a));devSync()});
 devEl.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.id){const a={'dev-gold':'gold','dev-wave':'wave','dev-ecnt':'spawn'}[e.target.id];if(a&&devCan()){devRun(a,devArg(a));devSync()}}})}

// Refresh toggle highlights and the status line.
function devSync(){if(!devEl||devEl.style.display=='none')return;
 for(const k of['god','noCd','mana','perf','prof'])devEl.querySelector('[data-a="'+k+'"]').classList.toggle('on',!!DEV[k]);
 devEl.querySelectorAll('[data-spd]').forEach(x=>x.classList.toggle('on',+x.dataset.spd==DEV.spd));
 $('dev-st').textContent='estado: '+state+' · oleada '+(wave||0)+' · '+(NET.role)+(LP?' · 🪙'+LP.gold+' · nv '+LP.lvl:'');
 const bots=state!='menu'?PL.filter(p=>p.bot):[];$('dev-bots').textContent=bots.length?bots.map(p=>'🤖 '+(p.name||'IA')+': '+botLvl(p)+' '+Math.round((p.sk??BOT_SK0)*100)+'%').join('\n'):'Se agregan desde la sala de espera. Se elige el nivel en la sala (arrancan en '+BOT_LV[1][1]+') y se ajustan cada oleada.'}

const devOpen=()=>!!devEl&&devEl.style.display=='block';
function devToggle(){if(!devEl)devBuild();const on=!devOpen();devEl.style.display=on?'block':'none';
 if(on){if(LP)$('dev-gold').value=LP.gold;if(wave)$('dev-wave').value=Math.min(TOTAL_WAVES,wave+1);devSync()}}

setInterval(devSync,500);
// Persisted toggles are re-applied once to each new match's local player (their dv is created empty every game).
setInterval(()=>{if(!devCan()||LP.devInit||(NET.role=='guest'&&!NET.started))return;LP.devInit=true;
 for(const k of DEV_TOG)if(DEV[k]){if(NET.role=='guest')netSend(NET.conn,{t:'dev',a:k,v:1});else devExec(LP,k,1)}},500);
