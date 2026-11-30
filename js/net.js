// net.js: transporte PeerJS aislado (el resto del juego solo usa NET, netHost, netJoin, netSend, netBroadcast, netClose)
// Los datos van P2P por WebRTC; el PeerServer público solo sirve para que los jugadores se encuentren.
const NET_VER=1,NET_MAXP=4,NET_ID='orcg-v1-',NET_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// STUN/TURN: configurable (etapa 6). Estos son los públicos por defecto de PeerJS.
const ICE_SERVERS=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:global.stun.twilio.com:3478'}];
const NET_TYPES=new Set(['hello','welcome','reject','lobby','pick','start','in','cmd','snap','end','bye','ping','pong','pause','lobbyback']);
const NET={role:'solo',code:'',slot:0,peer:null,conn:null,conns:new Map(),started:false,rtt:0,bIn:0,bOut:0,
 lag:Math.max(0,Math.min(2000,+new URLSearchParams(location.search).get('lag')||0)),
 on:{msg(){},join(){},leave(){},closed(){}}}; // la capa de arriba (lobby/juego) se engancha acá
const netCode=()=>Array.from({length:5},()=>NET_CHARS[Math.random()*NET_CHARS.length|0]).join('');
const netCleanCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
const netDbg=()=>typeof DBG!='undefined'&&DBG;
function netSize(m){return netDbg()?JSON.stringify(m).length:0}
function netSend(c,m){if(!c)return;const go=()=>{try{if(c.open){c.send(m);NET.bOut+=netSize(m)}}catch(e){}};NET.lag?setTimeout(go,NET.lag):go()}
function netBroadcast(m){for(const c of NET.conns.values())netSend(c,m)}
// valida lo que llega de la red: objeto con tipo conocido y tamaño acotado
function netParse(d){if(!d||typeof d!='object'||typeof d.t!='string'||!NET_TYPES.has(d.t))return null;try{if(JSON.stringify(d).length>60000)return null}catch(e){return null}NET.bIn+=netSize(d);return d}
const netOpts=()=>({config:{iceServers:ICE_SERVERS}});
const netErr=e=>e&&(e.type=='network'||e.type=='server-error'||e.type=='socket-error'||e.type=='socket-closed'||e.type=='browser-incompatible')?'offline':'error';
// 'ping'/'pong' sirven de latido y miden la latencia (la usa ?debug=1)
function netCommon(m,from,c){if(m.t=='ping'){netSend(c,{t:'pong',n:m.n});return true}if(m.t=='pong'){if(typeof m.n=='number')NET.rtt=Math.round(performance.now()-m.n);return true}return false}

// --- Anfitrión: crea la sala. cb(err, codigo) una sola vez; los errores posteriores van a NET.on.closed
function netHost(cb){
 if(typeof Peer=='undefined')return cb('offline');
 let tries=0,done=false;
 const open=()=>{const code=netCode(),peer=new Peer(NET_ID+code,netOpts());
  peer.on('open',()=>{done=true;NET.role='host';NET.peer=peer;NET.code=code;NET.slot=0;NET.started=false;cb(null,code)});
  peer.on('error',e=>{if(!done&&e.type=='unavailable-id'&&tries++<5){try{peer.destroy()}catch(x){}open();return}
   if(!done){done=true;try{peer.destroy()}catch(x){}cb(netErr(e))}else NET.on.closed('error')});
  peer.on('disconnected',()=>{if(done&&!peer.destroyed)try{peer.reconnect()}catch(e){}});
  peer.on('connection',hostAccept)};
 open()}
function hostAccept(conn){
 let slot=0;const reject=why=>{netSend(conn,{t:'reject',why});setTimeout(()=>{try{conn.close()}catch(e){}},300)};
 const wait=setTimeout(()=>{if(!slot)try{conn.close()}catch(e){}},8000); // si no manda hello, se descarta
 conn.on('data',d=>{const m=netParse(d);if(!m)return;
  if(!slot){if(m.t!='hello')return;clearTimeout(wait);
   if(m.v!==NET_VER)return reject('version');
   if(NET.started)return reject('started');
   for(let s=1;s<NET_MAXP;s++)if(!NET.conns.has(s)){slot=s;break}
   if(!slot)return reject('full');
   NET.conns.set(slot,conn);conn._slot=slot;netSend(conn,{t:'welcome',slot,code:NET.code});NET.on.join(slot,m);return}
  if(netCommon(m,slot,conn))return;
  NET.on.msg(slot,m)});
 conn.on('close',()=>{clearTimeout(wait);if(slot&&NET.conns.get(slot)===conn){NET.conns.delete(slot);NET.on.leave(slot)}});
 conn.on('error',()=>{})}

// --- Invitado: se une a una sala. cb(err, slot) una sola vez. err: notfound, offline, full, started, version, error
function netJoin(code,name,cb){
 if(typeof Peer=='undefined')return cb('offline');
 let done=false,timer=0;const fin=(err,slot)=>{if(done)return;done=true;clearTimeout(timer);if(err){netClose();cb(err)}else cb(null,slot)};
 const peer=new Peer(netOpts());NET.peer=peer;
 timer=setTimeout(()=>fin('offline'),12000);
 peer.on('error',e=>{if(!done)fin(e.type=='peer-unavailable'?'notfound':netErr(e));else NET.on.closed('error')});
 peer.on('open',()=>{const conn=peer.connect(NET_ID+code,{reliable:true,serialization:'json'});NET.conn=conn;
  conn.on('open',()=>netSend(conn,{t:'hello',v:NET_VER,name}));
  conn.on('data',d=>{const m=netParse(d);if(!m)return;
   if(!done){if(m.t=='welcome'&&Number.isInteger(m.slot)&&m.slot>0&&m.slot<NET_MAXP){NET.role='guest';NET.code=code;NET.slot=m.slot;netStartPing();fin(null,m.slot)}else if(m.t=='reject')fin(typeof m.why=='string'?m.why:'error');return}
   if(netCommon(m,0,conn))return;
   NET.on.msg(0,m)});
  conn.on('close',()=>{if(!done)fin('offline');else if(NET.role=='guest')NET.on.closed('host')});
  conn.on('error',()=>{})})}
let netPingT=0;
function netStartPing(){clearInterval(netPingT);netPingT=setInterval(()=>{if(NET.conn)netSend(NET.conn,{t:'ping',n:performance.now()})},2000)}

// --- Cierra todo y vuelve a modo solo
function netClose(){clearInterval(netPingT);const c=NET.conn;if(c)try{netSend(c,{t:'bye'});setTimeout(()=>{try{c.close()}catch(e){}},50)}catch(e){}
 for(const k of NET.conns.values())try{netSend(k,{t:'bye'});setTimeout(()=>{try{k.close()}catch(e){}},50)}catch(e){}
 const p=NET.peer;if(p)setTimeout(()=>{try{p.destroy()}catch(e){}},100);
 NET.role='solo';NET.code='';NET.slot=0;NET.peer=NET.conn=null;NET.conns=new Map();NET.started=false;NET.rtt=0}
