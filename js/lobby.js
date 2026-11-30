// lobby.js: menú online (crear sala / unirse) y sala de espera. Todo el texto de jugadores se muestra con textContent.
(()=>{
const WN=['🪓 Hacha guerrera','🔨 Mazo de chamán','🏹 Arco de cazador','🌿 Báculo de druida','🐾 Garras'],COL=['#40ff60','#40a0ff','#ffc040','#ff60e0'];
const WHY={notfound:'No existe una sala con ese código.',full:'La sala está llena (máximo 4 jugadores).',started:'La partida ya empezó.',version:'Tu versión del juego es distinta a la de la sala. Recargá la página.',offline:'No se pudo conectar. Revisá tu conexión e intentá de nuevo.',error:'Ocurrió un error de conexión.',host:'El anfitrión cerró la sala.',timeout:'Se perdió la conexión con el anfitrión.'};
const me={name:'',fem:0,w:0,ready:false};let players=[],root,scr,sendT=0;
const css=document.createElement('style');css.textContent=`
#lobby{position:fixed;inset:0;z-index:7;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(60,40,24,.96),rgba(14,11,9,.99));overflow-y:auto;text-align:center}
#lobby.on{display:flex}#lobby .lb{margin:auto;padding:16px;width:min(440px,94vw);display:flex;flex-direction:column;gap:10px;align-items:stretch}
#lobby h2{margin:0;color:#f5d58a;font-size:26px}#lobby h3{margin:6px 0 0;color:#f5d58a;font-size:15px}
#lobby button{width:auto;height:auto;padding:9px 12px;font-size:16px}#lobby button small{display:inline;margin-left:6px}
#lobby button.on{border-color:#f5d58a;background:rgba(130,95,40,.9)}#lobby button:disabled{opacity:.45}
#lobby input{pointer-events:auto;font:16px Georgia,serif;padding:8px;border:2px solid #9a7e4c;border-radius:8px;background:#1d1712;color:#f2e8d5;min-width:0;width:100%;box-sizing:border-box;user-select:text;-webkit-user-select:text}
#lobby .row{display:flex;gap:8px}#lobby .row>*{flex:1}#lobby .code{font-size:34px;letter-spacing:6px;color:#f5d58a;font-weight:bold}
#lobby .pl{display:flex;gap:8px;align-items:center;padding:6px 10px;border:1px solid #6b5636;border-radius:8px;background:rgba(52,43,34,.82);text-align:left}
#lobby .pl i{width:12px;height:12px;border-radius:50%;flex:none}#lobby .pl b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lobby .pl.free{opacity:.4}#lobby .err{color:#ff9a8a;min-height:1.3em}#lobby .mut{opacity:.7;font-size:13px}`;
document.head.appendChild(css);
root=document.createElement('div');root.id='lobby';document.body.appendChild(root);
const el=(t,txt,cls,ch)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(ch)for(const c of ch)e.appendChild(c);return e};
const btn=(txt,fn,cls)=>{const b=el('button',txt,cls);b.addEventListener('pointerdown',e=>{e.stopPropagation();if(!b.disabled)fn()});return b};
const show=(...c)=>{scr=el('div',null,'lb',c);root.replaceChildren(scr);root.classList.add('on');document.getElementById('main').classList.add('h')};
// cierra la sala al empezar la partida (sin volver al menú principal)
window.lobbyClose=()=>{roomScreen.draw=null;root.classList.remove('on');root.replaceChildren()};
function hide(){roomScreen.draw=null;root.classList.remove('on');root.replaceChildren();document.getElementById('main').classList.remove('h')}
const clean=o=>{const n=String(o&&o.name||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,16);return{name:n,fem:o&&o.fem?1:0,w:Number.isInteger(o&&o.w)&&o.w>=0&&o.w<5?o.w:0,ready:!!(o&&o.ready)}};
const myName=()=>me.name.trim()||'Gladiador';
const link=()=>location.href.split(/[?#]/)[0]+'?sala='+NET.code;

// ---------- pantallas ----------
function msgScreen(txt,back){show(el('h2','⚔️ Orc Gladiators'),el('p',txt,'err'),btn('Volver',back||toMain))}
function toMain(){netClose();players=[];me.ready=false;hide()}
function nameField(){const i=el('input');i.maxLength=16;i.placeholder='Tu nombre';i.value=me.name;i.addEventListener('input',()=>{me.name=i.value;if(NET.role!='solo'){clearTimeout(sendT);sendT=setTimeout(sendPick,300)}});return i}
function joinScreen(pre,err){
 const n=nameField(),c=el('input');c.maxLength=5;c.placeholder='Código de sala';c.value=pre||'';c.style.textTransform='uppercase';c.addEventListener('input',()=>{c.value=netCleanCode(c.value)});
 const e=el('p',err||'','err'),go=()=>{const code=netCleanCode(c.value);if(code.length!=5){e.textContent='El código tiene 5 caracteres.';return}
  e.textContent='Conectando…';b.disabled=true;me.name=n.value;
  netJoin(code,myName(),(er,slot)=>{if(er){b.disabled=false;e.textContent=WHY[er]||WHY.error;return}roomScreen()})},b=btn('Unirse',go);
 show(el('h2','Unirse a una sala'),el('h3','Tu nombre'),n,el('h3','Código'),c,e,b,btn('Volver',toMain));if(!pre)c.focus();else n.focus()}
function hostScreen(){msgScreen('Creando sala…');
 netHost((er,code)=>{if(er)return msgScreen(WHY[er]||WHY.error);players=[{slot:0,...clean({...me,name:myName()})}];roomScreen()})}

function roomScreen(){
 const cp=btn('Copiar link',()=>{const done=()=>{cp.textContent='¡Copiado!';setTimeout(()=>cp.textContent='Copiar link',1500)};try{navigator.clipboard.writeText(link()).then(done,()=>li.select())}catch(e){li.select()}}),li=el('input');li.readOnly=true;li.value=link();
 const list=el('div',null,null),n=nameField(),isH=NET.role=='host';
 const gs=['♂ Orco','♀ Orca'].map((t,i)=>btn(t,()=>{me.fem=i;sendPick();draw()}));
 const ws=WN.map((t,i)=>btn(t,()=>{me.w=i;sendPick();draw()}));
 const rd=btn('',()=>{me.ready=!me.ready;sendPick();draw()}),go=btn('Iniciar partida',()=>{if(!players.every(p=>p.ready)||players.length<1)return;NET.started=true;const roster=players.slice().sort((a,b)=>a.slot-b.slot).map(p=>({slot:p.slot,name:p.name,fem:p.fem,w:p.w}));netBroadcast({t:'start',roster});beginOnline(roster)});
 const draw=()=>{gs.forEach((b,i)=>b.classList.toggle('on',me.fem==i));ws.forEach((b,i)=>b.classList.toggle('on',me.w==i));rd.textContent=me.ready?'✓ Listo':'Marcar listo';rd.classList.toggle('on',me.ready);
  const rows=[];for(let s=0;s<NET_MAXP;s++){const p=players.find(q=>q.slot==s);
   rows.push(p?el('div',null,'pl',[el('i'),el('b',(s==0?'👑 ':'')+(p.name||'Gladiador')+(s==NET.slot?' (vos)':'')),el('span',(p.fem?'♀ ':'♂ ')+WN[p.w].split(' ')[0]),el('span',p.ready?'✓ Listo':'…')]):el('div','— libre —','pl free'));
   if(p)rows[s].firstChild.style.background=COL[s]}
  list.replaceChildren(...rows);if(isH){const ok=players.every(p=>p.ready);go.disabled=!ok;go.textContent=ok?'Iniciar partida':'Iniciar (faltan jugadores listos)'}};
 roomScreen.draw=draw;
 show(...[el('h2','Sala'),el('div',NET.code,'code'),el('div','Compartí este link o el código','mut'),el('div',null,'row',[li,cp]),list,el('h3','Tu nombre'),n,el('h3','Tu orco'),el('div',null,'row',gs),...ws.map(w=>w),rd,...(isH?[go]:[]),btn('Salir de la sala',toMain)]);
 draw()}

// ---------- estado compartido ----------
// el anfitrión es la fuente de verdad: valida cada 'pick' y manda 'lobby' a todos
function pubLobby(){netBroadcast({t:'lobby',players});if(roomScreen.draw)roomScreen.draw()}
function sendPick(){const q=clean({...me,name:myName()});
 if(NET.role=='host'){const p=players.find(x=>x.slot==0);if(p)Object.assign(p,q);pubLobby()}
 else if(NET.role=='guest')netSend(NET.conn,{t:'pick',...q})}
NET.on.join=(slot,m)=>{const q=clean(m);if(!q.name)q.name='Gladiador '+(slot+1);players.push({slot,...q});pubLobby()};
NET.on.leave=slot=>{if(NET.started)dropPlayer(slot);
 players=players.filter(p=>p.slot!=slot);pubLobby()};
NET.on.msg=(slot,m)=>{
 if(NET.role=='host'&&(m.t=='in'||m.t=='cmd')){hostRecv(slot,m)}
 else if(NET.role=='host'&&m.t=='pick'){const p=players.find(x=>x.slot==slot);if(p){const q=clean(m);if(!q.name)q.name=p.name;Object.assign(p,q);pubLobby()}}
 else if(NET.role=='guest'&&m.t=='lobby'&&Array.isArray(m.players)){players=m.players.slice(0,NET_MAXP).filter(p=>p&&Number.isInteger(p.slot)&&p.slot>=0&&p.slot<NET_MAXP).map(p=>({slot:p.slot,...clean(p)}));if(roomScreen.draw)roomScreen.draw()}
 else if(NET.role=='guest'&&m.t=='start'&&Array.isArray(m.roster)){const ro=m.roster.slice(0,NET_MAXP).map(p=>({slot:p.slot,...clean(p)})).filter(p=>Number.isInteger(p.slot)&&p.slot>=0&&p.slot<NET_MAXP);if(ro.some(p=>p.slot==NET.slot))beginOnline(ro)}
 else if(NET.role=='guest'&&m.t=='snap'){applySnap(m)}
 else if(NET.role=='guest'&&m.t=='pause'){onHostPause(m.on|0)}
 else if(NET.role=='guest'&&m.t=='lobbyback'){toRoom()}
 else if(m.t=='bye'&&NET.role=='guest'){NET.on.closed('host')}};
NET.on.closed=why=>{const was=NET.started;netClose();players=[];me.ready=false;if(was||state!='menu')showMenu(true);if(typeof onHostPause=='function')onHostPause(0);msgScreen(WHY[why]||WHY.error)};

// ---------- volver a la sala al terminar la partida (lo decide el anfitrión) ----------
function toRoom(){NET.started=false;me.ready=false;players.forEach(p=>p.ready=false);if(typeof onHostPause=='function')onHostPause(false);showMenu(true);roomScreen()}
window.backToRoom=()=>{if(NET.role!='host')return;netBroadcast({t:'lobbyback'});toRoom();pubLobby()};
// ---------- menú principal ----------
$('m-host').addEventListener('pointerdown',()=>{if(typeof Peer=='undefined')return msgScreen(WHY.offline);hostScreen()});
$('m-join').addEventListener('pointerdown',()=>{if(typeof Peer=='undefined')return msgScreen(WHY.offline);joinScreen()});
const q=netCleanCode(new URLSearchParams(location.search).get('sala'));
if(q.length==5&&typeof Peer!='undefined')joinScreen(q);
})();
