// Online menu (host/join) and waiting room. Player-provided text is always set via textContent.
(()=>{
function loadName(){try{return String(localStorage.getItem('gcsName')||'').slice(0,16)}catch(_){return''}}
const WN=['🪓 Hacha guerrera','🔨 Mazo de chamán','🏹 Arco de cazador','🌿 Báculo de druida','🐾 Garras','🛡️ Escudo de guardián','🔥 Báculo de fuego','⚗️ Pociones de alquimia','⚒️ Martillo a dos manos','🔱 Lanza a dos manos','❄️ Báculo de hielo','💀 Vara de nigromante','🗡️ Dagas dobles','🔮 Orbe de ilusiones','📕 Libro del brujo','🌪️ Windblade Master'],COL=['#40ff60','#40a0ff','#ffc040','#ff60e0','#ff8030','#40e8e0','#a070ff','#e8e8e8'];
const WHY={notfound:'No existe una sala con ese código.',full:'La sala está llena.',started:'La partida ya empezó.',version:'Tu versión del juego es distinta a la de la sala. Recargá la página.',offline:'No se pudo conectar. Revisá tu conexión e intentá de nuevo.',error:'Ocurrió un error de conexión.',host:'El anfitrión cerró la sala.',timeout:'Se perdió la conexión con el anfitrión.',name:'Nombre ya en uso en la sala.'};
const me={name:loadName(),fem:0,w:0,ready:false,team:0};let live=false,priv=false,players=[],mode=0,win=3,map=0,root,scr,sendT=0,chat=[],chatLog=null,chatIn=null;const chatT={};
root=document.createElement('div');root.id='lobby';document.body.appendChild(root);
try{const w=+localStorage.getItem('gcsClass');if(Number.isInteger(w)&&w>=0&&w<WN.length)me.w=w;me.fem=localStorage.getItem('gcsFem')=='1'?1:0}catch(_){}
const el=(t,txt,cls,ch)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(ch)for(const c of ch)e.appendChild(c);return e};
const btn=(txt,fn,cls)=>{const b=el('button',txt,cls);b.addEventListener('pointerdown',e=>{e.stopPropagation();if(!b.disabled)fn()});return b};

// Hover card for the class buttons: a short hero blurb plus its three skills.
// FUENTE DE VERDAD: los números salen de las tablas de balance (CLASES/WPN, balance_orcos.js), nunca escritos a mano acá. Si una skill
// cambia, cambiá su valor en el balance (o en su código) y este resumen lo sigue solo; si cambia una mecánica, reescribí la frase.
// Se arma al pasar el mouse (clsInfo()), no al cargar. Un valor que sube de nivel se muestra como rango (nivel 1 – nivel 5).
const clsInfo=()=>{const f=x=>String(+(+x).toFixed(1)).replace('.',','),pc=x=>f(x*100)+'%',L=o=>lvAt(o,1),ar=w=>WPN[w].arc+'°',
 R=(o,k,g=f)=>{const a=o._lv&&o._lv[k];return a?(a[0]==a[a.length-1]?g(a[0]):g(a[0])+'–'+g(a[a.length-1])):g(o[k])};
return[
['Guerrero cuerpo a cuerpo rápido. Golpe en arco de '+ar(0)+', ideal contra grupos. Pasiva Sangre de guerra: los golpes que recibe suben su daño y, al máximo, retrasan parte del daño recibido.',[['Torbellino','Girás golpeando '+HACHA.torbellino.golpes+' veces a todos a tu alrededor mientras te movés.'],['Trance de guerra','Más daño, velocidad de movimiento y de ataque, y te curás con parte del daño que recibís, pero recibís más daño.'],['Grito','Aturde y empuja a los enemigos cercanos.']]],
['Chamán lento y pesado: golpe de '+ar(1)+' con más daño y rango. Apoya con tótems; cada '+TOTEMS.pasiva.cada+'.º sale mejorado.',[['Tótem de fuego','Dispara al enemigo más cercano.'],['Tótem sanador','Cura a los aliados en su radio.'],['Tótem de garra de piedra','Da escudo a los aliados en su radio.']]],
['Tirador a distancia: proyectil que frena '+pc(1-PERSONAJE.frenaLeve)+' durante '+f(ARCO.flecha.frenaDur)+' s.',[['Lluvia de flechas','Zona en el cursor que daña durante varios segundos.'],['Flecha penetrante','Atraviesa a todos los enemigos en su camino.'],['Flechas envenenadas','Durante un tiempo tus flechas envenenan (acumulable) y al principio disparás más rápido.']]],
['Soporte híbrido: golpe de '+ar(3)+' con orbe que ralentiza. Cura y protege aliados.',[['Raíces enredadoras','Marca una zona en el piso y, a los '+f(L(DRUIDA.raices.cast))+' s, inmoviliza y daña a los enemigos que sigan dentro.'],['Rejuvenecer','Cura progresivamente a un aliado (o a vos).'],['Stoneskin','Armadura de piedra que absorbe daño y explota al romperse o al terminar.']]],
['Asesino muy rápido: zarpazo de '+ar(4)+' con ataques veloces y sangrientos.',[['Sed de sangre','Te curás con parte del daño que infligís durante un tiempo.'],['Rasgar',GARRAS.rasgar.golpes+' zarpazos rápidos hacia el cursor sin frenarte.'],['Golpe punzante','Mantené para cargar y soltá para una estocada en línea recta: más carga, más daño y alcance. Si conecta, te acerca al enemigo (y ralentiza a los jugadores rivales).']]],
['Tanque de golpe de '+ar(5)+' muy rápido. Protege al equipo y aguanta el frente.',[['Golpe de escudo','Pequeño dash y golpe en '+GOLPE_ESCUDO.arco+'° que aturde (mucho más contra una pared); el daño depende de tu vida máxima.'],['Círculo defensivo','Un círculo que te sigue y bloquea parte del daño. Con un clic a tiempo devolvés proyectiles.'],['Posición defensiva','Recibís mucho menos daño y regenerás vida por un tiempo.']]],
['Mago de fuego: esfera lenta y potente que explota en área. Gasta maná.',[['Esfera de fuego','Esfera grande hacia el cursor que explota en área y deja el piso en llamas.'],['Nova de fuego','Canalizás sin moverte y lanzás varias novas de fuego a tu alrededor.'],['Pies en llamas','Se activa y desactiva: ganás velocidad de movimiento, pero consume maná cada vez más rápido.']]],
['Alquimista: lanza pociones que explotan en área con efectos variados.',[['Poción de curación','Humo curativo para los aliados.'],['Poción de stuneo','Aturde a los enemigos en el área.'],['Poción de guerra','Vos y los aliados en el área reciben menos daño y un escudo, se mueven y atacan más rápido y su golpe básico pega más fuerte.']]],
['Martillo pesado: golpe de '+ar(8)+' lento que controla el campo de batalla.',[['Pisotón eléctrico','Aturde y daña a los enemigos a tu alrededor.'],['Golpe de mazo','Golpe amplio hacia el cursor que ralentiza muchísimo.'],['Ruptura','Golpe en línea (los pilares y muros bajos lo cortan) que deja un muro de piedra infranqueable para los enemigos.']]],
['Lancero: estocada recta de largo alcance. Pasiva: cada golpe a un orco rival le da velocidad de movimiento acumulable.',[['Lounge attack','Dash corto hacia el cursor seguido de una estocada.'],['Estocada múltiple','Muchas estocadas en cono hacia el cursor mientras te movés.'],['Embestida lancera','Ganás velocidad; al chocar con un enemigo girás la lanza y aturdís alrededor.']]],
['Mago de hielo: bola lenta que explota en área. Pasiva: +'+pc(ICE.passive)+' de daño a los enemigos enfriados. Gasta maná.',[['Ola de frío','Lanza '+ICE.wave.golpes+' proyectiles seguidos hacia el cursor (se detienen en pilares y muros bajos) que dañan e inmovilizan en área; después quedan enfriados.'],['Ventisca','Tormenta de hielo en el cursor que daña, frena y enfría.'],['Cubo de hielo','Te encerrás en hielo, invulnerable y sin actuar, con una nova de frío al entrar y al salir; podés salir antes apretando de nuevo la habilidad. Recuperás hasta el '+pc(ICE.cube.mana)+' de tu maná al lanzarlo.']]],
['Nigromante: estacas de hueso veloces e invocaciones. Gasta maná. Pasiva: cada '+NECRO.passive.golpes+'º golpe seguido al mismo blanco hace daño extra ('+pc(NECRO.passive.pct)+' de su vida máx, mín. '+NECRO.passive.minExtra+').',[['Escudo de hueso','Un escudo que absorbe daño (más grande con poca vida). Si lo rompen, estalla en una nova de hueso que daña e inmoviliza.'],['Invocar esqueletos','De '+R(NECRO.skel,'cantidad',x=>x)+' esqueletos veloces que atacan por vos.'],['Encierro sombrío','Inmoviliza a un enemigo y tus esqueletos saltan sobre él.']]],
['Asesino veloz: corta en arco de '+ar(12)+'. Pasiva: +'+pc(DAGAS.espalda.extra)+' de daño a los enemigos golpeados por la espalda.',[['Cuchilla maligna','Cuchilla arrojadiza: ganás velocidad, ralentiza al objetivo, le quita parte de su vida máxima e interrumpe la canalización de un orco rival.'],['Stealth','Te volvés invisible. Al salir, tu próximo ataque y tu próximo poder pegan mucho más.'],['Stab & slash','Tajo en cono; en PvP, si impacta aparecés a espaldas del rival.']]],
['Ilusionista: tajo fino a distancia que tarda '+f(ILUSION.corte.demora)+' s en pegar. Su clon repite sus golpes; si los dos tajos alcanzan a un enemigo, lo ralentizan.',[['Alma gemela','Invocás un clon inmóvil e indestructible que imita tu ataque y tus otros dos poderes con el '+R(ILUSION.clon,'dm',pc)+' del daño. Volvé a usarla para moverlo: daña lo que choca en el camino y donde aterriza, y cada orco rival golpeado te devuelve '+pc(ILUSION.clon.manaOrco)+' de maná máximo. Si golpea a un orco rival, vos y los aliados cercanos ganan un escudo temporal.'],['Estrella fugaz','Estrella que explota en área y marca: +'+pc(ILUSION.estrella.extra)+' de daño recibido, hasta '+ILUSION.estrella.max+' veces. El clon lanza otra.'],['Nova de magia','Aura de daño alrededor tuyo y del clon. Enemigos dentro de las dos te curan.']]],
['Brujo: bolas de sangre rápidas que se detienen en pilares y muros. Sus poderes cuestan vida, no maná. Pasiva: cada impacto acumula una maldición que daña con el tiempo (hasta '+BRUJO.maldicion.max+').',[['Bola de sangre','Bola gruesa que atraviesa a todos los enemigos, daña en pulsos, aplica '+BRUJO.bola.cargas+' maldiciones y deja un rastro de sangre que frena.'],['Detonar marcas','Canalizás y hacés explotar las maldiciones: cuantas más cargas, más daño.'],['Salto de miedo','Embestida que explota al chocar, maldice y atemoriza; deja un rastro de sangre que frena.']]],
['Espadachín veloz de la espada de viento: dos tajos que devuelven un proyectil (con recarga) y un corte que atraviesa, hace sangrar y te cura. Pasiva: roba velocidad a los orcos.',[['Clon de corte','Dash cortante; un clon de viento te sigue '+f(VIENTO.clon.demora)+' s después cortando de nuevo. Ralentiza.'],['Cortes de viento','Hasta '+VIENTO.cortes.ataques+' cortes de viento seguidos con más sangrado.'],['Salto de viento','Salto intocable que golpea al caer e invoca un clon por cada orco golpeado.']]]]};
let clsTip=null;
function hideClassTip(){if(clsTip){clsTip.remove();clsTip=null}}
function classTip(b,i){hideClassTip();const[d,sk]=clsInfo()[i];
 const t=el('div',null,'cls-tip',[el('b',WN[i]),el('p',d),...sk.map(([n,x],k)=>el('div',null,'cls-sk',[el('b',(k+1)+'. '+n),el('span',x)]))]);
 document.body.appendChild(t);clsTip=t;
 const r=b.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;
 t.style.left=Math.max(8,r.left-w-12)+'px';t.style.top=Math.max(8,Math.min(innerHeight-h-8,r.top+r.height/2-h/2))+'px'}
const show=(...c)=>{hideClassTip();scr=el('div',null,'lb',c);root.replaceChildren(scr);root.classList.add('on');document.getElementById('main').classList.add('h')};
window.lobbyClose=()=>{hideClassTip();roomScreen.draw=null;root.classList.remove('on');root.replaceChildren()};
function hide(){hideClassTip();roomScreen.draw=null;root.classList.remove('on');root.replaceChildren();document.getElementById('main').classList.remove('h')}
const clean=o=>{const n=String(o&&o.name||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,16);return{name:n,fem:o&&o.fem?1:0,w:Number.isInteger(o&&o.w)&&o.w>=0&&o.w<WN.length?o.w:0,ready:!!(o&&o.ready),team:o&&o.team?1:0}};
// Game mode chosen by the host: 0 co-op waves, 1 arena free-for-all, 2 arena red vs blue teams.
const MODES=[['🛡️ Cooperativo','Oleadas de monstruos'],['⚔️ Arena','Combate entre gladiadores']],FMTS=[['⚔️ Todos contra todos','Cada uno por su cuenta'],['🚩 Por equipos','Dos equipos']],TCOL=['#ff5040','#40a0ff'],WINS=[1,3,5,7],MAPS=[['🏟️ Clásica','Anillo abierto'],['🏰 Fuerte','Fuerte central con 4 salidas']];
const teamN=t=>players.filter(p=>p.team===t).length,lessTeam=()=>teamN(1)<teamN(0)?1:0;
// Why the arena can't start yet ('' when it can).
function arenaErr(){if(!mode)return'';if(players.length<2)return'Se necesitan al menos 2 jugadores';if(mode==2&&(!teamN(0)||!teamN(1)))return'Cada equipo necesita al menos 1 jugador';return''}
// Host: switching mode deals players into alternating teams by slot.
function setMode(m){if(NET.role!='host'||NET.started)return;mode=m;players.slice().sort((a,b)=>a.slot-b.slot).forEach((p,i)=>p.team=i%2);const h=players.find(p=>p.slot==0);if(h)me.team=h.team;pubLobby()}
function setTeam(slot,t){if(NET.role=='host'){const p=players.find(q=>q.slot==slot);if(!p)return;p.team=t;if(slot==0)me.team=t;pubLobby()}else if(slot==NET.slot){me.team=t;sendPick();if(roomScreen.draw)roomScreen.draw()}}
function setBotLevel(slot,lv){const p=players.find(q=>q.slot==slot&&q.bot);if(NET.role!='host'||NET.started||!p||!BOT_LV[lv])return;p.lv=lv;pubLobby()}
function setBotClass(slot,w){const p=players.find(q=>q.slot==slot&&q.bot);if(NET.role!='host'||NET.started||!p)return;p.w=w;pubLobby()}
const myName=()=>me.name.trim()||'Gladiador';
// The name is chosen on the main menu and kept in localStorage; every name field writes back to it.
const mIn=document.getElementById('m-name');mIn.value=me.name;
function setName(v){me.name=String(v||'').slice(0,16);if(mIn.value!==me.name)mIn.value=me.name;try{localStorage.setItem('gcsName',me.name)}catch(_){}}
mIn.addEventListener('input',()=>setName(mIn.value));
mIn.addEventListener('keydown',e=>{e.stopPropagation();if(e.key=='Enter'||e.key=='Escape')mIn.blur()});
mIn.addEventListener('pointerdown',e=>e.stopPropagation());
// Play/Join need a name: if it's empty, shake the field and focus it instead.
function needName(){if(me.name.trim())return false;mIn.focus();mIn.classList.remove('bad');void mIn.offsetWidth;mIn.classList.add('bad');setTimeout(()=>mIn.classList.remove('bad'),600);return true}
// Class + gender: one modal shared by the main menu and the room. The choice lives in localStorage and is what the room (and solo) uses.
const mCls=document.getElementById('m-class');
function pickLabel(){return WN[me.w]+' · '+(me.fem?'♀️ Orca':'♂️ Orco')}
function savePick(){try{localStorage.setItem('gcsClass',me.w);localStorage.setItem('gcsFem',me.fem)}catch(_){}GENDER=me.fem?'f':'m';mCls.textContent=pickLabel();if(roomScreen.draw){sendPick();roomScreen.draw()}}
// The picker itself (gender + class grid) is built once here: the room embeds it inline, the main menu shows it in a modal.
function classPicker(after){
 const gs=['♂️ Orco','♀️ Orca'].map((t,i)=>btn(t,()=>{me.fem=i;savePick();draw()}));
 const ws=WN.map((t,i)=>{const k=t.indexOf(' '),b=btn(null,()=>{me.w=i;savePick();draw();if(after)after()});b.append(el('span',t.slice(0,k),'cls-ico'),el('span',t.slice(k+1),'cls-nm'));
  b.addEventListener('pointerenter',e=>{if(e.pointerType=='mouse')classTip(b,i)});b.addEventListener('pointerleave',hideClassTip);return b});
 const draw=()=>{gs.forEach((b,k)=>b.classList.toggle('on',me.fem==k));ws.forEach((b,k)=>b.classList.toggle('on',me.w==k))};
 draw();return{draw,els:[el('h2','Elige tu orco'),el('div',null,'gpick',gs),el('div',null,'cls-grid',ws)]}}
function classModal(){
 const bg=el('div',null,'cls-modal'),close=()=>{hideClassTip();bg.remove();removeEventListener('keydown',key,true)},key=e=>{if(e.key=='Escape'){e.stopPropagation();close()}};
 const box=el('div',null,'cls-box',[...classPicker(close).els,btn('Cerrar',close,'cls-close')]);
 bg.appendChild(box);bg.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===bg)close()});addEventListener('keydown',key,true);document.body.appendChild(bg)}
mCls.textContent=pickLabel();mCls.addEventListener('pointerdown',e=>{e.stopPropagation();classModal()});
const link=()=>location.href.split(/[?#]/)[0]+'?room='+NET.code;
// The address bar mirrors the room: ?room=CODE while in one; netClose() puts the plain URL back.
function setUrl(code){try{const u=location.pathname+(code?'?room='+code:'');if(location.pathname+location.search!==u)history.replaceState(null,'',u)}catch(_){}}

function msgScreen(txt,back){show(el('h2','⚔️ Orc Gladiators'),el('p',txt,'err'),btn('Volver',back||toMain))}
function toMain(){netClose();players=[];chat=[];mode=0;me.ready=false;hide()}
// Room chat: guests send {t:'chat',x} to the host, who stamps slot+name and relays to everyone.
const CHAT_MAX=200,cleanChat=x=>String(x||'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,CHAT_MAX);
// The sender's name is looked up live by slot, so renaming updates past messages too (falls back to the name sent if they left).
const chatName=c=>{const p=!c.gone&&players.find(q=>q.slot==c.s);return(p&&p.name||c.n)+': '};
function chatLine(c){if(c.kf)return killLine(c.kf);const nm=el('b',chatName(c));nm.style.color=COL[c.s]||'#f5d58a';nm._c=c;return el('div',null,'chat-l',[nm,el('span',c.x)])}
function killLine(kf){const[a,v]=kf.map(([n,col])=>{const b=el('b',n);b.style.color=col;return b});return el('div',null,'chat-l kill',[el('span','⚔ '),a,el('span','asesinó a '),v])}
// When a slot is vacated, freeze the name on its old messages so a newcomer in that slot doesn't inherit them.
function chatLeft(p){if(p)for(const c of chat)if(c.s==p.slot&&!c.gone){if(p.name)c.n=p.name;c.gone=1}}
function chatNames(){if(chatLog&&chatLog.isConnected)for(const b of chatLog.querySelectorAll('b'))if(b._c)b.textContent=chatName(b._c)}
// Last message per slot, shown as a small bubble over that player's head in game (see nameTags).
// Exposed on window: this file is an IIFE and update.js reads it from outside.
const chatHead=window.chatHead={};
function chatAdd(c){chatHead[c.s]={x:c.x,t:performance.now()};if(typeof SFX!='undefined')SFX.chat();chatPush(c)}
// Arena kill line (see killShow in arena.js): no sound or overhead bubble; names and team colours are frozen at the time of the kill.
function chatPush(c){chat.push(c);if(chat.length>100)chat.shift();gchatAdd(c);
 if(chatLog&&chatLog.isConnected){const atEnd=chatLog.scrollHeight-chatLog.scrollTop-chatLog.clientHeight<30;chatLog.appendChild(chatLine(c));while(chatLog.children.length>101)chatLog.children[1].remove();if(atEnd)chatLog.scrollTop=chatLog.scrollHeight}}
window.chatKill=(a,v)=>chatPush({kf:[a,v].map(p=>[plName(p),teamCss(p)])});
function chatHost(slot,x){x=cleanChat(x);if(!x)return;const now=performance.now();if(now-(chatT[slot]||0)<250)return;chatT[slot]=now;
 const p=players.find(q=>q.slot==slot);const c={t:'chat',s:slot,n:p&&p.name||'Gladiador',x};netBroadcast(c);chatAdd(c)}
function chatSend(x){x=cleanChat(x);if(!x)return;if(NET.role=='host')chatHost(0,x);else if(NET.role=='guest')netSend(NET.conn,{t:'chat',x})}
// First line of the chat while a match runs and we're waiting to get in; shown/hidden by the room's draw().
let chatWarn=null;
function chatPanel(){chatWarn=el('div','⏳ Esperá a que termine el combate. Entrás en la próxima partida (arena) o cuando lleguen a la tienda (cooperativo).','chat-l warn');chatLog=el('div',null,'chat-log',[chatWarn,...chat.map(chatLine)]);chatIn=el('input');chatIn.maxLength=CHAT_MAX;chatIn.placeholder='Escribí un mensaje y presioná Enter…';
 chatIn.addEventListener('keydown',e=>{e.stopPropagation();if(e.key=='Enter'){chatSend(chatIn.value);chatIn.value=''}else if(e.key=='Escape')chatIn.blur()});
 chatIn.addEventListener('pointerdown',e=>e.stopPropagation());chatLog.addEventListener('pointerdown',e=>e.stopPropagation());
 setTimeout(()=>{chatLog.scrollTop=chatLog.scrollHeight});
 return el('div',null,'chat',[el('h2','Chat'),chatLog,chatIn])}
// Enter anywhere in the waiting room focuses the chat box.
addEventListener('keydown',e=>{if(e.key!='Enter'||!roomScreen.draw||!chatIn||!chatIn.isConnected||document.activeElement===chatIn)return;
 const t=e.target.tagName;if(t=='INPUT'||t=='SELECT'||t=='TEXTAREA'||root.querySelector('.modal-bg'))return;e.preventDefault();chatIn.focus()});
// In-game chat overlay (bottom-left): same history as the room chat. Faint by default, bright while typing or for a few seconds after a new message.
const gch=el('div',null,null),gLog=el('div',null,'gc-log'),gIn=el('input');gch.id='gchat';gIn.maxLength=CHAT_MAX;gIn.placeholder='Escribí y presioná Enter · Esc para cerrar';
gch.append(gLog,gIn);document.body.appendChild(gch);let gHot=0;
const gOn=()=>NET.role!='solo'&&NET.started&&state!='menu'&&!root.classList.contains('on');
// Pin to the newest line; run again next frame so it also holds after the box resizes (open/close changes max-height).
function gScroll(){gLog.scrollTop=gLog.scrollHeight;requestAnimationFrame(()=>{gLog.scrollTop=gLog.scrollHeight})}
function gchatAdd(c){gLog.appendChild(chatLine(c));while(gLog.children.length>50)gLog.firstChild.remove();gScroll();
 gch.classList.add('hot');clearTimeout(gHot);gHot=setTimeout(()=>gch.classList.remove('hot'),5000)}
function gOpen(){gch.classList.add('act');for(const b of gLog.querySelectorAll('b'))if(b._c)b.textContent=chatName(b._c);gScroll();gIn.focus()}
function gClose(){gIn.value='';gch.classList.remove('act');if(document.activeElement===gIn)gIn.blur();gScroll()}
gIn.addEventListener('keydown',e=>{e.stopPropagation();if(e.key=='Enter'){chatSend(gIn.value);gClose()}else if(e.key=='Escape')gClose()});
gIn.addEventListener('blur',()=>{gch.classList.remove('act');gScroll()});
gch.addEventListener('pointerdown',e=>e.stopPropagation());
addEventListener('keydown',e=>{if(e.key!='Enter'||!gOn()||document.activeElement===gIn)return;
 const t=e.target.tagName;if(t=='INPUT'||t=='SELECT'||t=='TEXTAREA')return;e.preventDefault();gOpen()});
// Visibility follows the match state (start, back to room, disconnect); the history is rebuilt when the overlay appears.
setInterval(()=>{const on=gOn();if(on==gch.classList.contains('on'))return;gch.classList.toggle('on',on);
 if(on){gLog.replaceChildren(...chat.slice(-50).map(chatLine));gScroll()}else gClose()},250);
function nameField(){const i=el('input');i.maxLength=16;i.placeholder='Tu nombre';i.value=me.name;i.addEventListener('input',()=>{setName(i.value);if(NET.role!='solo'){clearTimeout(sendT);sendT=setTimeout(sendPick,300)}});return i}
// Joining from a shared link: the code is fixed (read only); only the name is asked, with an arrow to go in.
// Join by code from anywhere (list, code prompt, main-menu field); onOk runs after a successful join, before the room screen.
function joinCode(code,onOk){if(!me.name.trim())return joinScreen(code);msgScreen('Conectando…');
 netJoin(code,myName(),er=>{if(er=='name')joinScreen(code,WHY.name);else if(er)msgScreen(WHY[er]||WHY.error);else{if(onOk)onOk();roomScreen()}})}
function joinScreen(code,err){
 const n=nameField(),e=el('p',err||'','err'),b=el('button','➜'),box=el('div',null,'nmjoin',[n,b]);b.setAttribute('aria-label','Unirse');
 let busy=false;const go=()=>{if(busy)return;setName(n.value);if(!me.name.trim()){e.textContent='Escribí tu nombre.';n.focus();box.classList.remove('bad');void box.offsetWidth;box.classList.add('bad');setTimeout(()=>box.classList.remove('bad'),600);return}
  busy=true;e.textContent='Conectando…';netJoin(code,myName(),er=>{busy=false;if(er){e.textContent=WHY[er]||WHY.error;return}roomScreen()})};
 b.addEventListener('pointerdown',ev=>{ev.stopPropagation();ev.preventDefault();go()});
 n.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key=='Enter'){ev.preventDefault();go()}});
 show(el('h2','Unirse a sala'),el('div',null,'code',[el('span',code,'code-r')]),el('h3','Tu nombre'),box,e,btn('Menú principal',toMain));n.focus()}
function hostScreen(){msgScreen('Creando sala…');
 netHost((er,code)=>{if(er)return msgScreen(WHY[er]||WHY.error);mode=0;priv=false;me.team=0;players=[{slot:0,...clean({...me,name:myName()}),ready:true}];regSync();roomScreen()})}
// All rooms are listed in "Ver partidas" (see the directory in net.js); private ones show a padlock, hide their code and are joined by typing it.
function regSync(){if(NET.role=='host')regSet({code:priv?'':NET.code,p:priv?1:0,host:myName(),mode,map,n:players.length,c:NET.cap,live:NET.started,v:NET_VER})}
// Last list seen: "Ver partidas" opens with it right away and refreshes behind it. A background fetch fills it once the page has loaded.
let cache=null;
function preload(){if(typeof Peer=='undefined'||NET.role!='solo'||REG.want)return;
 const cb=rs=>{cache=rs;if(REG.cb===cb)regStop()};regList(cb);setTimeout(()=>{if(REG.cb===cb)regStop()},8000)}
const ROOMS_PER_PAGE=10;
// Signal bars from the estimated ping to the host (ms; -1 = unknown shows empty bars).
const SIGNAL=[60,120,200];
function signal(ms){const lv=ms<0?0:SIGNAL.reduce((l,t)=>ms>t?l-1:l,4),s=el('span',null,'sig l'+lv,[1,2,3,4].map(()=>el('i')));s.title=ms<0?'Ping desconocido':'Ping estimado: '+ms+' ms';return s}
// Locked (private) rooms from the list: their code is never published, so the player types it.
function codeScreen(err){
 const i=el('input',null,'code-in'),e=el('p',err||'','err');i.maxLength=5;i.placeholder='Código';
 const go=()=>{const c=netCleanCode(i.value);if(c.length!=5){e.textContent='El código tiene 5 caracteres.';i.focus();return}joinCode(c)};
 i.addEventListener('input',()=>{const c=netCleanCode(i.value);if(i.value!==c)i.value=c});
 i.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key=='Enter'){ev.preventDefault();go()}else if(ev.key=='Escape')listScreen()});i.addEventListener('pointerdown',ev=>ev.stopPropagation());
 show(el('h2','🔒 Sala privada'),el('p','Pedile el código al anfitrión.','mut'),i,e,btn('Unirse',go),btn('Volver',listScreen));i.focus()}
function listScreen(){
 const box=el('div',null,'rooms',[el('p','Buscando partidas…','mut')]);let alive=true,t=0;
 const stop=()=>{alive=false;clearInterval(t);regStop()};
 const join=code=>{stop();joinCode(code)},lockJoin=()=>{stop();codeScreen()};
 let page=0,last=[];
 const draw=rs=>{load(false);cache=rs;last=rs.filter(r=>r.v==NET_VER);const pages=Math.max(1,Math.ceil(last.length/ROOMS_PER_PAGE));page=Math.min(page,pages-1);
  const rows=last.slice(page*ROOMS_PER_PAGE,(page+1)*ROOMS_PER_PAGE).map(r=>{const cp=r.c||4,full=r.n>=cp,b=btn(full?'Llena':'Unirse',()=>{if(!full)r.p?lockJoin():join(r.code)},'room-j');b.disabled=full;
   return el('div',null,'room',[signal(regPing(r)),el('b',r.host||'Gladiador'),...(r.p?[el('span','🔒','lock')]:[]),el('span',MODES[r.mode?1:0][0]+' · '+r.n+'/'+cp+(r.live?' · en partida':'')),b])});
  const go=d=>{page+=d;draw(last)};
  box.replaceChildren(...(rows.length?rows:[el('p','No hay partidas por ahora.','mut')]),...(pages>1?[el('div',null,'pager',[Object.assign(btn('◀',()=>go(-1),'pg'),{disabled:!page}),el('span','Página '+(page+1)+' / '+pages),Object.assign(btn('▶',()=>go(1),'pg'),{disabled:page>=pages-1})])]:[]))};
 let hold=0;const poll=()=>regList(rs=>{const d=hold-Date.now();if(d>0)setTimeout(()=>alive&&draw(rs),d);else if(alive)draw(rs)});
 let lt=0;const load=on=>{clearTimeout(lt);rb.disabled=on;rb.classList.toggle('ld',on);rb.firstChild.textContent=on?'Actualizando':'Actualizar';if(on)lt=setTimeout(()=>load(false),8000)};
 const refresh=()=>{box.replaceChildren(el('p','Buscando partidas…','mut'));hold=Date.now()+500;load(true);poll()};
 const rb=btn('Actualizar',refresh);
 show(el('h2','Partidas'),box,rb,btn('Menú principal',()=>{stop();toMain()}));if(cache){draw(cache);load(true);poll()}else refresh();t=setInterval(poll,4000)}


const notReady=n=>n==1?'1 jugador no está listo':n+' jugadores no están listos';
// Host confirmation before starting with players who are not ready.
function forceModal(nr,ok){const bg=el('div',null,'modal-bg'),close=()=>{bg.remove();removeEventListener('keydown',key,true)},
  key=e=>{if(e.key=='Escape'){e.stopPropagation();close()}};
 const box=el('div',null,'modal',[el('h2','⚠ Forzar inicio'),el('p',notReady(nr.length)+':'),el('ul',null,null,nr.map(p=>el('li',p.name||'Gladiador'))),
  el('p','La partida va a empezar igual y van a entrar sin haber confirmado.','mut'),
  el('div',null,'row',[btn('Cancelar',close),btn('Forzar inicio',()=>{close();ok()},'force')])]);
 bg.appendChild(box);bg.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===bg)close()});addEventListener('keydown',key,true);root.appendChild(bg)}

// Small bottom-right notice; one at a time, replaced if called again.
function toast(msg){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t)}
 t.textContent=msg;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),1600)}

function roomScreen(){setUrl(NET.code);
 const picker=classPicker();
 const cp=btn('Copiar link',()=>{const done=()=>{cp.textContent='¡Copiado!';setTimeout(()=>cp.textContent='Copiar link',1500)};try{navigator.clipboard.writeText(link()).then(done,()=>li.select())}catch(e){li.select()}}),li=el('input');li.readOnly=true;li.value=link();
 const list=el('div',null,'pls'),isH=NET.role=='host';let editing=false;
 const togRd=()=>{me.ready=!me.ready;sendPick();draw()},start=()=>{if(players.length<1||NET.started||arenaErr())return;NET.started=true;players.forEach(p=>p.wait=0);const roster=players.slice().sort((a,b)=>a.slot-b.slot).map(p=>({slot:p.slot,name:p.name,fem:p.fem,w:p.w,bot:p.bot?1:0,lv:p.lv|0,team:mode==1?p.slot:p.team|0}));netBroadcast({t:'start',roster,mode,win,map});beginOnline(roster,mode,win,map)},
  go=btn('Iniciar partida',()=>{const nr=players.filter(p=>!p.ready);if(nr.length)forceModal(nr,start);else start()},'startbtn');
 // Own name is edited in place: click it, type, Enter or click away to save.
 const editName=()=>{editing=true;draw();const n=nameField();n.className='pl-name';
  const done=()=>{if(!editing)return;editing=false;setName(n.value);sendPick();draw()};
  n.addEventListener('keydown',e=>{e.stopPropagation();if(e.key=='Enter'||e.key=='Escape')n.blur()});n.addEventListener('blur',done);n.addEventListener('pointerdown',e=>e.stopPropagation());
  const b=list.children[NET.slot].querySelector('b');if(b){b.replaceWith(n);setTimeout(()=>{n.focus();n.select()})}};
 const row=(s,p)=>{if(!p)return el('div','— libre —','pl free');const mine=s==NET.slot;
  const nm=el('b',(p.bot?'🤖 ':'')+(p.name||'Gladiador')+(mine?' (vos)':''));
  // The host is always ready: starting the match is their confirmation.
  // Ready state (the host shows a crown instead: always ready): green ✓ LISTO or red NO LISTO; on your own row (non-host) clicking toggles it.
  const rd=(on,e)=>{e.classList.add('rd',on?'on':'off');e.textContent=on?'✓ LISTO':'NO LISTO';return e};
  const st=p.bot?el('span','IA · '+BOT_LV[p.lv|0][1],'pl-st'):s==0?el('span','👑','pl-host'):mine?rd(me.ready,btn('',togRd,'rdy')):rd(p.ready,el('span',null,'pl-st'));
  const cls=el('span',null,'pl-cls',[el('span',WN[p.w].split(' ')[0]+' '+(p.fem?'♀️':'♂️'),'cl-a')]);
  // Host picks each bot's class from a dropdown on its row.
  if(isH&&p.bot){const sel=el('select',null,'pl-sel',WN.map((t,i)=>{const o=el('option',t);o.value=i;return o}));sel.value=p.w;sel.title='Clase de la IA';
   sel.addEventListener('pointerdown',e=>e.stopPropagation());sel.addEventListener('keydown',e=>e.stopPropagation());sel.addEventListener('change',()=>{sel.blur();setBotClass(s,+sel.value)});
   cls.replaceChildren(sel,el('span',' '+(p.fem?'♀️':'♂️')))}
  // ...and its level (Principiante / Intermedio / Avanzado) from another one.
  if(isH&&p.bot){const lv=el('select',null,'pl-sel',BOT_LV.map((t,i)=>{const o=el('option',t[1]);o.value=i;return o}));lv.value=p.lv|0;lv.title='Nivel de la IA';
   lv.addEventListener('pointerdown',e=>e.stopPropagation());lv.addEventListener('keydown',e=>e.stopPropagation());lv.addEventListener('change',()=>{lv.blur();setBotLevel(s,+lv.value)});
   st.replaceChildren(lv)}
  if(mine){cls.classList.add('mine');cls.append(el('span','Cambiar clase','cl-h'));cls.addEventListener('pointerdown',e=>{e.stopPropagation();classes.scrollIntoView({behavior:'smooth',block:'start'});classes.classList.remove('flash');void classes.offsetWidth;classes.classList.add('flash')})}
  const canT=mine||isH&&p.bot,tch=mode!=2?[]:[canT?btn(TEAMI[p.team]+' '+TEAMN[p.team],()=>setTeam(s,p.team?0:1),'pl-team t'+p.team):el('span',TEAMI[p.team]+' '+TEAMN[p.team],'pl-team t'+p.team)];
  if(canT&&mode==2)tch[0].title='Clic para cambiar de equipo';
  const r=el('div',null,'pl',[el('i'),cls,nm,...tch,st,...(isH&&p.bot?[btn('✕',()=>lobbyBot(false,s),'pl-x')]:[])]);
  r.firstChild.style.background=mode==2?TCOL[p.team]:COL[s];
  if(mine){r.classList.add('me');nm.title='Clic para cambiar tu nombre';nm.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();if(!editing)editName()});r.addEventListener('pointerdown',e=>{e.stopPropagation();if(!isH)togRd()})}
  return r};
 const draw=()=>{picker.draw();if(isH)pv.textContent=priv?'🔒 Sala privada: aparece con candado, se entra con código o link':'🌐 Sala pública: aparece en Ver partidas';
  while(list.children.length<NET_MAXP)list.appendChild(el('div'));
  // Rows are replaced one by one so the name being edited keeps its focus.
  for(let s=0;s<NET_MAXP;s++){if(!(editing&&s==NET.slot))list.children[s].replaceWith(row(s,players.find(q=>q.slot==s)));list.children[s].style.display=s<NET.cap?'':'none'}
  capV.textContent=NET.cap;capM.disabled=!isH||NET.started||NET.cap<=capMin();capP.disabled=!isH||NET.started||NET.cap>=NET_MAXP;
  chatNames();
  chatWarn.style.display=!isH&&live&&!NET.started?'':'none';
  ms.forEach((b,i)=>{b.classList.toggle('on',(mode?1:0)==i);only(b,(mode?1:0)==i)});fb.forEach((b,i)=>{b.classList.toggle('on',mode==i+1);only(b,mode==i+1)});gm2.style.display=gm4.style.display=!isH&&!mode?'none':'';gm3.style.display=isH?'':'none';mapLbl.textContent='Mapa: '+MAPS[map][0];mapLbl.style.display=!isH&&mode?'':'none';fmrow.style.display=fmh.style.display=wrow.style.display=wh.style.display=mmh.style.display=mmrow.style.display=mode?'':'none';mpb.forEach((b,i)=>{b.classList.toggle('on',map==i);only(b,map==i)});wb.forEach((b,i)=>{b.classList.toggle('on',win==WINS[i]);only(b,win==WINS[i])});addB.style.display=isH&&mode&&players.length<NET.cap?'':'none';
  if(isH){const n=players.filter(p=>!p.ready).length,ae=arenaErr();go.disabled=!!ae;go.textContent=ae?'⚠ '+ae:n?'⚠ Forzar inicio · '+notReady(n):'Iniciar '+(mode?'arena':'partida');go.classList.toggle('force',n>0&&!ae)}};
 roomScreen.draw=draw;
 // Guests only see the option the host picked; the host sees them all.
 const only=(b,sel)=>{b.disabled=!isH&&!sel;b.style.display=!isH&&!sel?'none':''};
 const ms=MODES.map(([t,d],i)=>{const b=btn(t,()=>{if(i!=(mode?1:0))setMode(i)});b.appendChild(el('small',d));return b}),fb=FMTS.map(([t,d],i)=>{const b=btn(t,()=>{if(mode&&i+1!=mode)setMode(i+1)});b.appendChild(el('small',d));return b}),fmh=el('h2','Formato de arena'),fmrow=el('div',null,'modes',fb),addB=btn('🤖 Agregar IA',()=>toast(lobbyBot(true)));
 const wb=WINS.map(n=>btn(n+(n>1?' rondas':' ronda'),()=>{if(isH&&!NET.started){win=n;pubLobby()}})),wrow=el('div',null,'modes wins',wb),wh=el('h2','Rondas para ganar');
 const mpb=MAPS.map(([t,d],i)=>{const b=btn(t,()=>{if(isH&&!NET.started){map=i;pubLobby()}});b.appendChild(el('small',d));return b}),mmrow=el('div',null,'modes',mpb),mmh=el('h2','Mapa');
 const cv=el('span',NET.code,'code-v');cv.title='Clic para copiar el código';
 cv.addEventListener('pointerdown',e=>{e.stopPropagation();const done=()=>toast('Código copiado');try{navigator.clipboard.writeText(NET.code).then(done,()=>{})}catch(e){}});
 const code=el('div',null,'code',[el('span','Código de sala: ','code-l'),cv]);
 const pv=btn('',()=>{priv=!priv;regSync();draw()},'privbtn');
 const head=el('div',null,'head',[code,el('div','Compartí este link o el código','mut'),el('div',null,'row link',[li,cp]),...(isH?[pv]:[])]);
 const capMin=()=>Math.max(2,players.reduce((m,p)=>Math.max(m,p.slot+1),0)),setCap=d=>{if(NET.role!='host'||NET.started)return;NET.cap=Math.max(capMin(),Math.min(NET_MAXP,NET.cap+d));pubLobby()},capM=btn('−',()=>setCap(-1),'cap-b'),capP=btn('+',()=>setCap(1),'cap-b'),capV=el('b','4','cap-v'),caprow=el('div',null,'caps',[capM,el('span','Máx. jugadores: ','cap-t',[capV]),capP]);
 // Groups are transparent for the host (vertical list); guests get them side by side (css .gl), without the map: it goes in the players header.
 const gm=(...c)=>el('div',null,'gm-g',c),gm2=gm(fmh,fmrow),gm3=gm(mmh,mmrow),gm4=gm(wh,wrow),mapLbl=el('span','','cap-t');
 const top=el('div',null,'gmode'+(isH?'':' gl'),[el('div',null,'gm-row',[gm(el('h2','Modo de juego'),el('div',null,'modes',ms)),gm2,gm3,gm4])]);
 const left=el('div',null,'col',[el('div',null,'plhead',[el('h2','Jugadores'),caprow,mapLbl]),list,addB,el('div','Clic en tu nombre para cambiarlo','mut'),...(isH?[go]:[])]);
 const right=el('div',null,'col',[chatPanel()]);
 const classes=el('div',null,'classes',picker.els);
 show(btn('← Salir de la sala',toMain,'exitbtn'),...(isH?[btn('🛠 Dev tools',devToggle,'devbtn')]:[]),head,top,el('div',null,'cols room',[left,right]),classes);scr.classList.add('wide');
 draw()}

// A host that refreshes the page gets its room back (same code, mode, map, bots...) if it returns within 30 s; see resumeHost.
function saveHost(){if(NET.role!='host')return;try{sessionStorage.setItem(NET_HOSTKEY,JSON.stringify({code:NET.code,gen:NET.gen,p:priv?1:0,mode,win,map,cap:NET.cap,bots:players.filter(p=>p.bot),t:Date.now()}))}catch(e){}}
addEventListener('pagehide',saveHost);
function pubLobby(){saveHost();netBroadcast({t:'lobby',players,mode,win,map,cap:NET.cap,live:NET.started,p:priv?1:0});regSync();if(roomScreen.draw)roomScreen.draw()}
function sendPick(){const q=clean({...me,name:myName()});
 if(NET.role=='host'){q.ready=true;const p=players.find(x=>x.slot==0);if(p)Object.assign(p,q);pubLobby()}
 else if(NET.role=='guest')netSend(NET.conn,{t:'pick',...q})}
// Host side: a newcomer can't take a name already in the room (case-insensitive); they're sent back to pick another.
NET.nameTaken=n=>{const k=clean({name:n}).name.toLowerCase();return!!k&&players.some(p=>String(p.name||'').trim().toLowerCase()==k)};
NET.on.join=(slot,m)=>{const q=clean(m);if(!q.name)q.name='Gladiador '+(slot+1);q.team=lessTeam();players.push({slot,...q,wait:NET.started?1:0});pubLobby();if(NET.started&&state!='menu')showMsg(q.name.replace(/[<>&"']/g,'')+' está esperando en el lobby',2500)};
NET.on.leave=slot=>{if(NET.started)dropPlayer(slot);
 chatLeft(players.find(p=>p.slot==slot));players=players.filter(p=>p.slot!=slot);pubLobby()};
NET.on.msg=(slot,m)=>{
 if(NET.role=='host'&&(m.t=='in'||m.t=='cmd')){hostRecv(slot,m)}
 else if(NET.role=='host'&&m.t=='dev'){devRecv(slot,m)}
 else if(NET.role=='host'&&m.t=='vote'){voteHostRecv(slot,m)}
 else if(NET.role=='guest'&&m.t=='vote'){voteGuestRecv(m)}
 else if(NET.role=='host'&&m.t=='chat'){chatHost(slot,m.x)}
 else if(NET.role=='guest'&&m.t=='chat'&&Number.isInteger(m.s)&&m.s>=0&&m.s<NET_MAXP){const x=cleanChat(m.x);if(x)chatAdd({s:m.s,n:String(m.n||'Gladiador').replace(/[\u0000-\u001f<>]/g,'').slice(0,16),x})}
 else if(NET.role=='host'&&m.t=='pick'){const p=players.find(x=>x.slot==slot);if(p){const q=clean(m);if(!q.name)q.name=p.name;Object.assign(p,q);pubLobby()}}
 else if(NET.role=='guest'&&m.t=='lobby'&&Array.isArray(m.players)){const old=players;players=m.players.slice(0,NET_MAXP).filter(p=>p&&Number.isInteger(p.slot)&&p.slot>=0&&p.slot<NET_MAXP).map(p=>({slot:p.slot,...clean(p),bot:p.bot?1:0,lv:p.lv|0}));live=!!m.live;NET.cap=Number.isInteger(m.cap)&&m.cap>=2&&m.cap<=NET_MAXP?m.cap:4;mode=[0,1,2].includes(m.mode)?m.mode:0;win=WINS.includes(m.win)?m.win:3;map=m.map==1?1:0;priv=!!m.p;const mine=players.find(p=>p.slot==NET.slot);if(mine)me.team=mine.team;for(const o of old)if(!players.some(p=>p.slot==o.slot))chatLeft(o);if(roomScreen.draw)roomScreen.draw()}
 else if(NET.role=='guest'&&m.t=='start'&&Array.isArray(m.roster)){const ro=m.roster.slice(0,NET_MAXP).map(p=>({slot:p.slot,...clean(p),bot:p.bot?1:0,team:Number.isInteger(p.team)&&p.team>=0&&p.team<NET_MAXP?p.team:0})).filter(p=>Number.isInteger(p.slot)&&p.slot>=0&&p.slot<NET_MAXP);if(ro.some(p=>p.slot==NET.slot))beginOnline(ro,[0,1,2].includes(m.mode)?m.mode:0,WINS.includes(m.win)?m.win:3,m.map==1?1:0)}
 else if(NET.role=='guest'&&m.t=='addp'){addLate(m.p)}
 else if(NET.role=='guest'&&m.t=='snap'){if(NET.started){applySnap(m);recSnap(m)}}
 else if(NET.role=='guest'&&m.t=='dvn'){if(NET.started&&typeof m.x=='string')devAnnounce(String(m.x).replace(/[\u0000-\u001f<>]/g,'').slice(0,80),m.s)}
 else if(NET.role=='guest'&&m.t=='pause'){if(NET.started)onHostPause(m.on|0)}
 else if(NET.role=='guest'&&m.t=='lobbyback'){toRoom()}
 else if(m.t=='bye'&&NET.role=='guest'){NET.on.closed('host',true)}};
// Host lost: if a successor order is known, the room moves on (see netMigrate in net.js) instead of closing.
let migrating=false;
function migrateRoom(left){migrating=true;const was=NET.started,bots=players.filter(p=>p.bot),name=myName();
 live=false;me.ready=false;if(was||state!='menu')showMenu(true);if(typeof onHostPause=='function')onHostPause(0);
 msgScreen('Se perdió la conexión con el anfitrión. Reconectando…');
 netMigrate(name,(er,role)=>{migrating=false;
  if(er){players=[];chat=[];return msgScreen(WHY[er]||WHY.host)}
  if(role=='host'){me.team=0;players=[{slot:0,...clean({...me,name}),ready:true},...bots];regSync();roomScreen();pubLobby();toast('Ahora sos el anfitrión de la sala')}
  else{players=[];sendPick();roomScreen();toast(role=='back'?(was?'El anfitrión volvió: la partida se canceló':'Reconectado a la sala'):(was?'Nuevo anfitrión: la partida se canceló':'Nuevo anfitrión'))}},left)}
NET.on.closed=(why,left)=>{if(migrating)return;if(NET.role=='guest')return migrateRoom(left);const was=NET.started;live=false;netClose();players=[];chat=[];me.ready=false;if(was||state!='menu')showMenu(true);if(typeof onHostPause=='function')onHostPause(0);msgScreen(WHY[why]||WHY.error)};

function toRoom(){live=false;NET.started=false;me.ready=false;players.forEach(p=>p.ready=!!p.bot||p.slot==0);if(typeof onHostPause=='function')onHostPause(false);showMenu(true);roomScreen()}
// Late joiners: a player who connects while a match runs waits in the lobby. Arena: they play from the next match. Co-op: the host adds
// them when the market opens (lateJoin), sending the newcomer the full roster and everyone else an 'addp'.
window.lateJoin=()=>{if(NET.role!='host'||!NET.started||ARENA.on)return;
 for(const p of players.filter(q=>q.wait&&!q.bot)){const c=NET.conns.get(p.slot);if(!c||PL.length>=NET.cap||PL.some(o=>o.slot==p.slot))continue;
  p.wait=0;const hs=PL.filter(o=>!o.bot&&!o.gone),o={slot:p.slot,name:p.name,fem:p.fem,w:p.w,bot:0,team:0},pl=addPlayer(o,PL.length);
  pl.gold=hs.length?Math.round(hs.reduce((s,x)=>s+(x.gold||0),0)/hs.length):0;marketSpawn(pl,PL.length-1);
  const roster=PL.map(x=>({slot:x.slot,name:x.name,fem:x.fem?1:0,w:x.w,bot:x.bot?1:0,team:0}));
  for(const [s,k] of NET.conns)netSend(k,s==p.slot?{t:'start',roster,mode:0,win,map}:{t:'addp',p:o});
  showMsg(String(p.name||'Un jugador').replace(/[<>&"']/g,'')+' se unió a la partida',2500)}
 pubLobby()};
// Guest: another player joined mid-match (same append order as the host, so ids match).
function addLate(p){if(!NET.started||!p||state=='menu'||!Number.isInteger(p.slot)||p.slot<0||p.slot>=NET_MAXP||PL.length>=NET_MAXP||PL.some(o=>o.slot==p.slot))return;
 const q=clean(p);addPlayer({slot:p.slot,name:q.name||'Gladiador '+(p.slot+1),fem:q.fem,w:q.w,bot:0,team:0},PL.length)}
// Dev: add/remove AI bots in the host's waiting room. Bots take a free slot, are always ready and never connect.
NET.isBot=s=>players.some(p=>p.slot==s&&p.bot);
window.lobbyBot=(add,slot)=>{if(NET.role!='host'||NET.started||!roomScreen.draw)return'Abrí una sala como anfitrión';
 if(add){let s=1;while(s<NET.cap&&players.some(p=>p.slot==s))s++;if(s>=NET.cap)return'La sala está llena';
  players.push({slot:s,name:'IA '+(s+1),fem:Math.random()<.5?1:0,w:Math.random()*5|0,ready:true,bot:1,lv:1,team:lessTeam()});pubLobby();return'IA agregada ('+BOT_LV[1][1]+')'}
 const b=slot!=null?players.find(p=>p.slot==slot&&p.bot):players.filter(p=>p.bot).pop();if(!b)return'No hay IA en la sala';
 players=players.filter(p=>p!==b);pubLobby();return b.name+' quitada'};
window.remakeNow=()=>{if(NET.role!='host'||!NET.started)return;players.forEach(p=>p.wait=0);const roster=players.slice().sort((a,b)=>a.slot-b.slot).map(p=>({slot:p.slot,name:p.name,fem:p.fem,w:p.w,bot:p.bot?1:0,lv:p.lv|0,team:mode==1?p.slot:p.team|0}));netBroadcast({t:'start',roster,mode,win,map});beginOnline(roster,mode,win,map)};
window.backToRoom=()=>{if(NET.role!='host')return;netBroadcast({t:'lobbyback'});toRoom();pubLobby()};
$('m-host').addEventListener('pointerdown',e=>{if(needName())return e.preventDefault();if(typeof Peer=='undefined')return soloMenu();hostScreen()});
$('m-list').addEventListener('pointerdown',e=>{e.stopPropagation();if(typeof Peer=='undefined')return msgScreen(WHY.offline);listScreen()});
// Main-menu join field: 5-char room code only (links are opened in the browser); Enter or the arrow joins.
const mCode=$('m-code');
function mJoin(){if(needName())return;const code=netCleanCode(mCode.value);if(code.length!=5){mCode.focus();mCode.classList.add('bad');setTimeout(()=>mCode.classList.remove('bad'),600);return}
 if(typeof Peer=='undefined')return msgScreen(WHY.offline);mCode.blur();joinCode(code,()=>{mCode.value=''})}
mCode.addEventListener('keydown',e=>{e.stopPropagation();if(e.key=='Enter'){e.preventDefault();mJoin()}else if(e.key=='Escape')mCode.blur()});
mCode.addEventListener('input',()=>{const c=netCleanCode(mCode.value);if(mCode.value!==c)mCode.value=c});
mCode.addEventListener('pointerdown',e=>e.stopPropagation());
$('m-go').addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();mJoin()});
function resumeHost(o){msgScreen('Reabriendo la sala…');
 netHost((er)=>{if(er){netForget();return msgScreen(WHY[er]||WHY.error)}
  NET.gen=Number.isInteger(o.gen)?o.gen:0;NET.cap=Number.isInteger(o.cap)&&o.cap>=2&&o.cap<=NET_MAXP?o.cap:4;priv=!!o.p;mode=[0,1,2].includes(o.mode)?o.mode:0;win=WINS.includes(o.win)?o.win:3;map=o.map==1?1:0;me.team=0;
  const bots=(Array.isArray(o.bots)?o.bots:[]).filter(b=>b&&Number.isInteger(b.slot)&&b.slot>0&&b.slot<NET.cap).map(b=>({slot:b.slot,...clean(b),bot:1,lv:b.lv|0,ready:true}));
  players=[{slot:0,...clean({...me,name:myName()}),ready:true},...bots];regSync();roomScreen();pubLobby();toast('Sala reabierta')},o.code)}
const lazy=()=>setTimeout(preload,800);document.readyState=='complete'?lazy():addEventListener('load',lazy);
const q=netCleanCode(new URLSearchParams(location.search).get('room'));
const hs=(()=>{try{const o=JSON.parse(sessionStorage.getItem(NET_HOSTKEY)||'null');return o&&netCleanCode(o.code).length==5&&Date.now()-o.t<30000&&me.name.trim()?o:null}catch(e){return null}})();
if(hs&&typeof Peer!='undefined')resumeHost(hs);
else if(q.length==5&&typeof Peer!='undefined'){
 // Opened from a shared link: join straight into the lobby; the form only shows up if it fails.
 // Without a saved name, ask for it first (the code comes prefilled).
 if(!me.name.trim())joinScreen(q);else{msgScreen('Conectando…');
 netJoin(q,myName(),(er)=>{if(er)joinScreen(q,WHY[er]||WHY.error);else roomScreen()})}}
})();
