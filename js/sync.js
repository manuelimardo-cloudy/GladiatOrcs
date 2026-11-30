// sync.js: el anfitrión arma snapshots a 20 Hz; el invitado los aplica e interpola (sin simular nada).
// Formato: números redondeados en arrays. Jugadores [puesto,x,z,rot,hp,max,sw*100,flags(1 caído,2 dash,4 torbellino)],
// enemigos [id,tipo,x,z,rot,hp,max,sw*100]. Etapa 3A: solo jugadores, enemigos, oleada, fase y bajas.
const SYNC_HZ=20,INTERP_MS=100,STC=['play','rest','shop','over'];
let snapSeq=0,snapT=0;const GM=new Map(),GS={q:0,wave:0};
const r2=v=>Math.round(v*100)/100,fin=v=>typeof v=='number'&&isFinite(v);

// ---------- inicio de partida (los dos lados construyen el mismo mundo desde el roster) ----------
function beginOnline(roster){
 if(typeof lobbyClose=='function')lobbyClose();
 GM.clear();GS.q=0;GS.wave=0;
 reset(0,roster.map(r=>({slot:r.slot,w:r.w,fem:r.fem,name:r.name,local:r.slot==NET.slot})));
 paused=false;camF.copy(LP.p);dirty=true}

// ---------- anfitrión ----------
function syncHost(){const now=performance.now();if(now-snapT<1000/SYNC_HZ)return;snapT=now;
 const m={t:'snap',q:++snapSeq,w:wave,s:Math.max(0,STC.indexOf(state)),k:kills,
  p:PL.map(p=>[p.id,r2(p.p.x),r2(p.p.z),r2(p.g.rotation.y),Math.round(p.hp),p.max,Math.round(Math.max(0,p.sw)*100),(p.down?1:0)|(p.dash>0?2:0)|(p.spin>0?4:0)]),
  e:E.filter(e=>!e.dead).map(e=>[e.id,e.ti,r2(e.g.position.x),r2(e.g.position.z),r2(e.g.rotation.y),Math.round(e.hp),Math.round(e.max),Math.round(Math.max(0,e.sw)*100)])};
 for(const pl of PL)if(pl.slot&&pl.lastIn&&now-pl.lastIn>1000){pl.inp.mv.set(0,0,0);pl.inp.atk=false} // invitado mudo: se frena
 for(const c of NET.conns.values()){const dc=c.dataChannel;if(dc&&dc.bufferedAmount>65536)continue; // conexión atrasada: se saltea este snapshot
  const pl=PL.find(o=>o.slot==c._slot);netSend(c,pl?{...m,me:meBlock(pl)}:m)}}
// bloque privado del invitado: lo que lee su interfaz (HUD, buffs, inventario, oro)
const ME_N=['hp','max','mp','mmp','sh','st','sm','stt','pend','lvl','xp','nx','dmg','atk','dc','pois','poisAtkBoost','berserk','tempDmg','tempDmgT','ls','lsr','stR','msB','skillDmg','dmgReduce','killHeal','gold'],ME_A=['cd','cmx','CDM','up'];
function meBlock(pl){const o={};for(const k of ME_N)o[k]=r2(pl[k]||0);for(const k of ME_A)o[k]=(pl[k]||[]).map(r2);
 o.items=pl.items?pl.items.slice():[];o.rj=(pl.rjs||[]).map(r=>[r.per,r.n,r.iv,r.t]);
 o.hl=pl.inHeal?[r2(pl.inHeal.life),r2(pl.inHeal.life_total||0)]:0;o.sn=pl.inStone?[r2(pl.inStone.life),r2(pl.inStone.life_total||0)]:0;o.ch=pl.chg?1:0;return o}

// ---------- anfitrión: entradas y órdenes de los invitados (nunca se confía en lo que llega) ----------
const RL={};function rl(slot,kind,rate,burst){const k=slot+kind,now=performance.now(),b=RL[k]||(RL[k]={t:burst,at:now});b.t=Math.min(burst,b.t+(now-b.at)*rate/1000);b.at=now;if(b.t<1)return false;b.t--;return true}
const okPt=a=>Array.isArray(a)&&a.length==2&&fin(a[0])&&fin(a[1])&&Math.abs(a[0])<300&&Math.abs(a[1])<300;
function hostRecv(slot,m){const pl=PL.find(o=>o.slot==slot);if(!pl||pl.bot||!NET.started)return;
 if(m.t=='in'){if(!rl(slot,'in',40,10)||!okPt(m.mv))return;let x=m.mv[0],z=m.mv[1];const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}
  pl.inp.mv.set(x,0,z);pl.inp.atk=m.atk==1;if(okPt(m.a))pl.cur.set(m.a[0],0,m.a[1]);pl.lastIn=performance.now();return}
 if(m.t!='cmd'||!rl(slot,'cmd',30,20))return;
 const aim=okPt(m.a)?V(m.a[0],0,m.a[1]):null;if(aim)pl.cur.copy(aim);
 switch(m.c){
  case'attack':command(pl,'attack',{aim});break;
  case'skill':if(Number.isInteger(m.i)&&m.i>=0&&m.i<3)command(pl,'skill',{i:m.i,btn:m.b==1});break;
  case'release':command(pl,'release',{btn:m.b==1});break;
  case'dash':command(pl,'dash');break;
  case'buy':{const it=typeof m.id=='string'?ITEM_BY_ID[m.id]:null;if(it&&state=='shop'&&MKT_POS.some(q=>Math.hypot(pl.p.x-MX-q.x,pl.p.z-q.z)<4))command(pl,'buy',it);break}
  case'lvl':if(Number.isInteger(m.i))command(pl,'lvl',m.i);break}}

// ---------- invitado: manda su entrada (30 Hz, solo si cambió o cada 250 ms) y sus órdenes ----------
let inT=0,inLast='',atkT=0;
function sendInput(){const now=performance.now();if(now-inT<33||!NET.conn)return;const k=kdir(),a=[r2(CUR.x),r2(CUR.z)],atk=down&&ptype=='mouse'?1:0,key=r2(k.x)+','+r2(k.z)+','+atk+','+a;
 if(key==inLast&&now-inT<250)return;inT=now;inLast=key;netSend(NET.conn,{t:'in',mv:[r2(k.x),r2(k.z)],a,atk})}
function guestCmd(type,d){const m={t:'cmd',c:type},a=[r2(CUR.x),r2(CUR.z)];
 if(type=='attack'){const now=performance.now();if(now-atkT<100)return;atkT=now;m.a=d&&d.aim?[r2(d.aim.x),r2(d.aim.z)]:a}
 else if(type=='skill'){m.i=d.i;m.b=d.btn?1:0;m.a=a}
 else if(type=='release'){if(!LP.chgOn)return;m.b=d&&d.btn?1:0}
 else if(type=='buy'){m.id=d.id}
 else if(type=='lvl'){m.i=d}
 else if(type!='dash')return;
 netSend(NET.conn,m)}

// ---------- invitado ----------
const addSmp=(o,x,z,ry)=>{(o.smp||(o.smp=[])).push({t:performance.now(),x,z,ry});if(o.smp.length>6)o.smp.shift()};
function applySnap(m){
 if(!Number.isInteger(m.q)||m.q<=GS.q||!Array.isArray(m.p)||!Array.isArray(m.e))return; // viejo o mal formado
 GS.q=m.q;
 if(fin(m.k))kills=m.k;
 const st=STC[m.s];if(st&&st!=state){state=st;dirty=true;if(st=='over')overT=T}
 if(Number.isInteger(m.w)&&m.w!=wave){wave=m.w;if(wave>0)showMsg('Oleada '+wave,2000)}
 if(m.me)applyMe(m.me);
 for(const a of m.p){if(!Array.isArray(a)||a.length<8||!a.every(fin))continue;const pl=PL.find(o=>o.id==a[0]);if(!pl)continue;
  addSmp(pl,a[1],a[2],a[3]);pl.hp=a[4];pl.max=a[5]||pl.max;pl.sw=a[6]/100;pl.fl=a[7]}
 const seen=new Set();
 for(const a of m.e){if(!Array.isArray(a)||a.length<8||!a.every(fin)||!TY[a[1]])continue;
  let e=GM.get(a[0]);
  if(!e){e={...enemyView(a[1],a[2],a[3]),id:a[0],ti:a[1],dead:0,sw:0,ph:rnd(0,6),ls:0};GM.set(a[0],e);E.push(e)}
  addSmp(e,a[2],a[3],a[4]);e.hp=a[5];e.max=a[6]||1;e.sw=a[7]/100;seen.add(a[0])}
 for(const [id,e] of GM)if(!seen.has(id)){GM.delete(id);e.dead=1;removeEnemy(e)}
 E=E.filter(e=>!e.dead)}
function applyMe(o){if(!o||typeof o!='object'||!LP)return;
 for(const k of ME_N)if(fin(o[k]))LP[k]=o[k];
 for(const k of ME_A)if(Array.isArray(o[k])&&o[k].every(fin))LP[k]=o[k];
 CDM=LP.CDM;
 if(Array.isArray(o.items)&&o.items.every(x=>typeof x=='string')&&o.items.join()!=inv(LP).join()){LP.items=o.items;renderInv()}
 LP.rjs=Array.isArray(o.rj)?o.rj.filter(r=>Array.isArray(r)&&r.every(fin)).map(r=>({per:r[0],n:r[1],iv:r[2],t:r[3]})):[];
 LP.inHeal=Array.isArray(o.hl)?{life:o.hl[0],life_total:o.hl[1]}:null;LP.inStone=Array.isArray(o.sn)?{life:o.sn[0],life_total:o.sn[1]}:null;LP.chgOn=o.ch==1;goldHud()}
// posición interpolada de un objeto con muestras (retrasada INTERP_MS); salta directo si hubo teletransporte
function smpAt(o,rt){const a=o.smp;if(!a||!a.length)return null;if(rt<=a[0].t)return a[0];const l=a[a.length-1];if(rt>=l.t)return l;
 for(let i=a.length-1;i>0;i--){const s0=a[i-1],s1=a[i];if(rt>=s0.t){if(Math.hypot(s1.x-s0.x,s1.z-s0.z)>6)return s0;const k=(rt-s0.t)/(s1.t-s0.t||1);let d=s1.ry-s0.ry;d=Math.atan2(Math.sin(d),Math.cos(d));return{x:s0.x+(s1.x-s0.x)*k,z:s0.z+(s1.z-s0.z)*k,ry:s0.ry+d*k}}}
 return l}
function gUpd(dt){
 const rt=performance.now()-INTERP_MS;
 for(const pl of PL){const sm=smpAt(pl,rt);if(!sm)continue;const p=pl.p,mov=Math.hypot(sm.x-p.x,sm.z-p.z)>.004;p.x=sm.x;p.z=sm.z;pl.g.rotation.y=sm.ry;const f=pl.fl|0;
  withP(pl,()=>{
   if(f&1){if(!pl.down){pl.down=true;pDeath()}downAnim(dt)}
   else{if(pl.down){pl.down=false;unDown()}anim(pl.g,mov,pl.sw,{bow:pl.w==2,dash:f&2?1:0,spin:f&4?1:0})}
   pbar()})}
 for(const e of E){const sm=smpAt(e,rt);if(!sm)continue;const p=e.g.position,mov=Math.hypot(sm.x-p.x,sm.z-p.z)>.004;p.x=sm.x;p.z=sm.z;e.g.rotation.y=sm.ry;
  anim(e.g,mov,e.sw);
  if(e.t.crate){e.bar.visible=e.hp<e.max;placeBar(e.bar,p,1.6)}else placeBar(e.bar,p,2.5*e.t.s+.3);
  setBar(e.bar,e.bar.fg,Math.max(0,e.hp/e.max))}
 sendInput();view(dt);hud()}
