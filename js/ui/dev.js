// Dev tools: the dev menu (toggled from the pause menu) and the FPS/ping overlay (toggled from the dev menu).
// Cheats act on the local player and only work where this client runs the simulation (solo or host).
const DEV={god:false,noCd:false,mana:false,spd:1,perf:new URLSearchParams(location.search).get('debug')=='1'};
const devCan=()=>NET.role!='guest'&&LP&&state!='menu';
let devEl=null,perfEl=null,perfT=0,perfN=0;

function devPerfShow(on){DEV.perf=on;if(!perfEl){perfEl=document.createElement('div');perfEl.id='perf';document.body.appendChild(perfEl)}perfEl.style.display=on?'block':'none';perfT=perfN=0;perfEl.textContent='… fps'}
// Called every animation frame from the main loop with the frame time in ms.
function devPerf(ms){if(!DEV.perf)return;perfN++;perfT+=ms;if(perfT<500)return;
 const fps=Math.round(perfN*1000/perfT),net=NET.role!='solo'?' · '+NET.role+' · ping '+NET.rtt+' ms · ↓'+(NET.bIn/perfT).toFixed(1)+' ↑'+(NET.bOut/perfT).toFixed(1)+' KB/s':' · ping — (solo)';
 perfEl.textContent=fps+' fps'+net+' · '+PL.length+' jug · '+E.length+' enem';perfEl.style.color=fps>=50?'#9f9':fps>=30?'#fd6':'#f77';NET.bIn=NET.bOut=0;perfN=perfT=0}

// Per-frame cheat effects, run after the simulation step.
function devTick(){if(!devCan())return;
 if(DEV.noCd){LP.cd.fill(0);LP.dc=0;LP.st=LP.sm}
 if(DEV.mana)LP.mp=LP.mmp}

// Puts a player down through the normal damage path (bypasses god/dash/shield).
function devDown(pl){if(state!='play'&&state!='shop')return devNote('Solo en partida');if(pl.down)return devNote('Ya está caído');withP(pl,()=>{P.inv=0;P.dash=0;P.sh=0;P.def=0;P.block=0;const g=DEV.god;DEV.god=false;hurtP(P.hp/(1-(P.dmgReduce||0))+1);DEV.god=g;P.def=itemSum(P,'def');P.block=itemSum(P,'block')})}
function devNote(t){showMsg('🛠 '+t,1100)}
function devKillAll(){for(const e of E.slice())if(!e.dead&&!e.t.crate)withP(LP,()=>hurt(e,e.hp+1,false,true))}
function devClearField(){for(const e of E)removeEnemy(e);E=[];Q=[]}
function devGoWave(n){n=Math.max(1,Math.min(16,n|0));if(state=='over')return devNote('Partida terminada');
 if(state=='shop'){wave=n-1;closeShop()}else{devClearField();wave=n-1;nextWave()}}
const DEV_ACT={
 shop(){if(state=='shop')return devNote('Ya estás en el mercado');if(state!='play')return;devClearField();openShop()},
 leave(){if(state=='shop')closeShop();else devNote('No estás en el mercado')},
 next(){devGoWave(wave+1)},
 wave(){devGoWave(+$('dev-wave').value)},
 kill(){devKillAll()},
 gold(){const n=Math.max(0,Math.floor(+$('dev-gold').value||0));LP.gold=n;goldHud();if(state=='shop'&&nearVendor>=0&&!$('vendor').classList.contains('h'))showVendorItems(nearVendor);devNote('Oro: '+n)},
 gold1k(){addGold(1000,LP);$('dev-gold').value=LP.gold;if(state=='shop'&&nearVendor>=0&&!$('vendor').classList.contains('h'))showVendorItems(nearVendor)},
 heal(){withP(LP,()=>{if(P.down&&!P.gone&&state!='over'){P.down=false;P.rev=0;unDown()}P.hp=P.max;P.mp=P.mmp;P.st=P.sm})},
 lvl(){withP(LP,()=>gain1(P.nx-P.xp))},
 spawn(){const t=+$('dev-ety').value,n=Math.max(1,Math.min(50,+$('dev-ecnt').value|0));if(state!='play')return devNote('Solo en combate');for(let i=0;i<n;i++)spawn(t)},
 die(){if(!PL.some(o=>o!==LP&&!o.down&&!o.gone))devNote('Sin aliados vivos: perderías la partida (agregá IA en la sala)');else devDown(LP)},
 downAlly(){const al=PL.filter(o=>o!==LP&&!o.down&&!o.gone);if(!al.length)return devNote('No hay aliados vivos');const t=specOk(SPEC)?SPEC:al[Math.random()*al.length|0];devDown(t);devNote('Cayó '+(t.name||'aliado'))},
 god(){DEV.god=!DEV.god},
 noCd(){DEV.noCd=!DEV.noCd},
 mana(){DEV.mana=!DEV.mana},
 perf(){devPerfShow(!DEV.perf)}};

function devBuild(){devEl=document.createElement('div');devEl.id='dev';
 const b=(a,l)=>'<button data-a="'+a+'">'+l+'</button>';
 devEl.innerHTML='<h4>🛠 Dev <button data-a="close">✕</button></h4><div id="dev-st"></div>'+
  '<fieldset><legend>Toggles</legend>'+b('god','Invulnerable')+b('noCd','No cooldowns')+b('mana','Maná infinito')+b('perf','FPS / ping')+'</fieldset>'+
  '<fieldset><legend>Flujo</legend>'+b('shop','Ir a la tienda')+b('leave','Salir de la tienda')+b('next','Siguiente oleada')+b('kill','Matar enemigos')+
  '<label>Oleada <input id="dev-wave" type="number" min="1" max="16" value="1">'+b('wave','Ir')+'</label></fieldset>'+
  '<fieldset><legend>Jugador</legend><label>Oro <input id="dev-gold" type="number" min="0" step="50">'+b('gold','Fijar')+b('gold1k','+1000')+'</label>'+b('heal','Curar / revivir')+b('lvl','Subir nivel')+'</fieldset>'+
  '<fieldset><legend>Espectador</legend>'+b('die','Caer (espectar)')+b('downAlly','Tumbar aliado')+b('heal','Revivir')+'</fieldset>'+
  '<fieldset><legend>Enemigos</legend><label><select id="dev-ety">'+TY.map((t,i)=>'<option value="'+i+'">'+t.n+'</option>').join('')+'</select> × <input id="dev-ecnt" type="number" min="1" max="50" value="1">'+b('spawn','Spawn')+'</label></fieldset>'+
  '<fieldset><legend>IA (sala coop)</legend>'+b('botAdd','Agregar IA')+b('botDel','Quitar IA')+'<div id="dev-bn"></div><div id="dev-bots"></div></fieldset>'+
  '<fieldset><legend>Velocidad</legend>'+[.25,.5,1,2,4].map(s=>'<button data-spd="'+s+'">×'+s+'</button>').join('')+'</fieldset>';
 document.body.appendChild(devEl);
 devEl.addEventListener('pointerdown',e=>{e.stopPropagation();const el=e.target.closest('button');if(!el)return;
  if(el.dataset.spd){DEV.spd=+el.dataset.spd}else if(el.dataset.a=='botAdd'||el.dataset.a=='botDel')$('dev-bn').textContent=lobbyBot(el.dataset.a=='botAdd');else if(el.dataset.a=='perf')DEV_ACT.perf();else if(el.dataset.a=='close')devToggle();else if(!devCan())return devNote(NET.role=='guest'?'Solo el anfitrión puede usar trucos':'Empezá una partida');else DEV_ACT[el.dataset.a]();devSync()});
 devEl.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.id){const a={'dev-gold':'gold','dev-wave':'wave','dev-ecnt':'spawn'}[e.target.id];if(a&&devCan()){DEV_ACT[a]();devSync()}}})}

// Refresh toggle highlights and the status line.
function devSync(){if(!devEl||devEl.style.display=='none')return;
 for(const k of['god','noCd','mana','perf'])devEl.querySelector('[data-a="'+k+'"]').classList.toggle('on',!!DEV[k]);
 devEl.querySelectorAll('[data-spd]').forEach(x=>x.classList.toggle('on',+x.dataset.spd==DEV.spd));
 $('dev-st').textContent='estado: '+state+' · oleada '+(wave||0)+' · '+(NET.role)+(LP?' · 🪙'+LP.gold+' · nv '+LP.lvl:'');
 const bots=state!='menu'?PL.filter(p=>p.bot):[];$('dev-bots').textContent=bots.length?bots.map(p=>'🤖 '+(p.name||'IA')+': '+botLvl(p)+' '+Math.round((p.sk??BOT_SK0)*100)+'%').join('\n'):'Se agregan desde la sala de espera. Arrancan en '+BOT_LV[0][1]+' y se ajustan cada oleada.'}

const devOpen=()=>!!devEl&&devEl.style.display=='block';
function devToggle(){if(!devEl)devBuild();const on=!devOpen();devEl.style.display=on?'block':'none';
 if(on){if(LP)$('dev-gold').value=LP.gold;if(wave)$('dev-wave').value=Math.min(16,wave+1);devSync()}}

setInterval(devSync,500);
if(DEV.perf)devPerfShow(true);
