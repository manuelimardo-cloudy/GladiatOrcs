// Druid skills and skill dispatch.
// Skill numbers (STONESKIN, TRANCE, DRUIDA, HACHA...) live in balance_orcos.js.
const NOVA_R=TOTEMS.fuego.mejorado.novaRadio; // empowered fire totem nova radius
// Ally under the druid's cursor (within 16), otherwise the druid.
function allyAim(){let tg=P;if(ptype=='mouse'){let bd=2.5;for(const pl of PL){if(pl===P||pl.down||!ally(pl,P))continue;const q=Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z);if(q<bd&&Math.hypot(pl.p.x-P.p.x,pl.p.z-P.p.z)<16){bd=q;tg=pl}}}return tg}
function allyLink(tg,c,ic,col){const p=P.p;if(tg===P)return;FLS.push({m:lInd(p,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),c,.8),t:0});emit('fls',[p.x,p.z,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),c]);pop(tg.p,ic,col)}
// The armor explodes around its wearer when it breaks or runs out; the damage belongs to the druid.
function skinTick(dt){const s=P.skin;if(s){s.t-=dt;if(s.t>0&&s.t<STONESKIN.aviso*TS){s.wn=(s.wn||0)-dt;if(s.wn<=0){SFX.skinwarn();s.wn=Math.max(.12*TS,s.t*.3)}}if(s.t<=0||s.hp<=0){P.skin=null;const{x,z}=P.p,at=P.p.clone();
 if(state!='over')withPS(s.ow,'s2',()=>{ring(x,z,s.r,0xc8b890);V_('rocks',x,z,s.r);burst(at,0x9a9488,18);burst(at,0x9cff7a,8);SFX.skinboom();let n=0;eachE(x,z,s.r,e=>{n++;hurt(e,s.d,false)});if(n)druidPow(P)})}}
 P.skinOn=!!P.skin}
const spark=(x,y,z,c,vy,life)=>{SPARKS.add(particle(x,y,z,c,{vy:vy/TS,grav:0,spin:4/TS,fade:1.2/TS,life,life0:1}));glow(x,y,z,c,{vy,size:.45,life:life/1.2,alpha:.5})};
function trail(p){for(let j=0;j<2;j++)spark(p.x+rnd(-.15,.15),p.y+rnd(-.15,.15),p.z+rnd(-.15,.15),j?0xffffff:0x7fe8ff,.1,.7)}
// Rejuvenecer: a glowing seed of light flies in an arc to the ally, wrapped by two spiralling leaf motes and a sparkle trail;
// on arrival glowing motes orbit the target for the HoT's duration, three per active stack (one of them violet), leaving short sparkle trails (cosmetic; guests replay it from the 'rjb'/'rjs' events).
const RJB=[],RJS=[],RJM=[new THREE.MeshBasicMaterial({color:0xeaffc8}),new THREE.MeshBasicMaterial({color:0x9cff7a,transparent:true,opacity:.35,depthWrite:false})],RJG=[new THREE.OctahedronGeometry(.17,0),new THREE.SphereGeometry(.36,10,8)];
function rjBolt(from,tg){const g=new THREE.Group();g.add(new THREE.Mesh(RJG[0],RJM[0]),new THREE.Mesh(RJG[1],RJM[1]));g.position.set(from.x,1.3,from.z);S.add(g);RJB.push({g,fx:from.x,fz:from.z,tg,t:0,d:Math.max(.28,Math.hypot(tg.p.x-from.x,tg.p.z-from.z)/20),ph:rnd(0,PI*2)})}
// RJN motes per stack; the graphics stop growing at RJMAX stacks.
const RJD=10,RJN=3,RJMAX=6,RJV=0xb478ff,RJVM=new THREE.MeshBasicMaterial({color:RJV,transparent:true,opacity:.35,depthWrite:false});
const rjStacks=pl=>Math.max(1,Math.min(RJMAX,pl.rjs?pl.rjs.length:0));
function rjMote(k){const g=new THREE.Group();g.add(new THREE.Mesh(RJG[0],RJM[0]),new THREE.Mesh(RJG[1],k%RJN==2?RJVM:RJM[1]));g.scale.setScalar(.01);S.add(g);return g}
function rjSpiral(tg){const o=RJS.find(r=>r.tg===tg);if(o){o.t=Math.min(o.t,.4);return}
 RJS.push({tg,t:0,acc:0,ms:[],ph:rnd(0,PI*2)})}
// Splash on whoever receives it, bigger with each stack.
function rjArrive(tg){const p=tg.p,n=rjStacks(tg);burst(p,0x9cff7a,28*n);burst(p,RJV,7*n);for(let i=0;i<n;i++)ring(p.x,p.z,2.5+i*.4,0x9cff7a);ring(p.x,p.z,1.8,RJV)}
const RTP=[];
function rootsTick(dt){for(let i=RTP.length-1;i>=0;i--){const q=RTP[i];q.t-=dt;if(q.t>0)continue;RTP.splice(i,1);const hit=[];V_('roots',q.tp.x,q.tp.z,q.r,.6);
  for(const e of E){if(e.dead||e.pl&&ally(q.ow,e.pl)||q.tp.distanceTo(e.g.position)>=q.r)continue;e.root=Math.max(e.root||0,q.hold);e.dots.push({n:q.n,iv:q.iv,t:q.iv,per:q.per,ow:q.ow,src:'s0'});burst(e.g.position,0x7a5a2a,6);rootEnemy(e,q.hold);hit.push(e.id)}
  if(hit.length){SFX.rootgrab();druidPow(q.ow)}emit('roots',[hit,q.hold])}}
function rjTick(dt){rootsTick(dt);const s=dt/TS;
 for(let i=RJB.length-1;i>=0;i--){const b=RJB[i],tp=b.tg.p;b.t+=s;const u=Math.min(1,b.t/b.d),x=b.fx+(tp.x-b.fx)*u,z=b.fz+(tp.z-b.fz)*u,y=1.3+Math.sin(u*PI)*1.6;
  b.g.position.set(x,y,z);b.g.rotation.y+=s*9;b.g.rotation.x+=s*6;b.g.children[1].scale.setScalar(1+Math.sin(b.t*30)*.15);
  const a=b.ph+b.t*22;for(let k=0;k<2;k++){const q=a+k*PI;spark(x+Math.cos(q)*.42,y+Math.sin(q)*.42,z+Math.sin(q)*.3,k?0xe0ff90:0x6fe04a,.15,.55)}
  if(Math.random()<.8)spark(x+rnd(-.12,.12),y+rnd(-.12,.12),z+rnd(-.12,.12),Math.random()<.4?0xffffff:0x9cff7a,-.3,.7);
  if(u>=1){kill(b.g);RJB.splice(i,1);const go=()=>rjArrive(b.tg);typeof localOnly=='function'?localOnly(go):go();rjSpiral(b.tg)}}
 for(let i=RJS.length-1;i>=0;i--){const r=RJS[i],tp=r.tg.p;r.t+=s;
  if(r.t>=RJD||r.tg.down){for(const g of r.ms)kill(g);RJS.splice(i,1);continue}
  // grow in over .3s, shrink out over the last .5s; the orbit starts wide/fast and settles into a calm loop
  const sc=Math.min(1,r.t/.3,(RJD-r.t)/.5)*.55,e=Math.min(1,r.t/.6),rad=1.35-e*.6,base=r.ph+r.t*(3.2+(1-e)*6);
  r.acc+=s*22;const em=r.acc>=1;if(em)r.acc-=Math.floor(r.acc);
  const want=rjStacks(r.tg)*RJN;while(r.ms.length<want)r.ms.push(rjMote(r.ms.length));while(r.ms.length>want)kill(r.ms.pop());
  // Each stack is its own ring: another height, a bit wider, alternating direction.
  r.ms.forEach((g,k)=>{const st=k/RJN|0,j=k%RJN,q=base*(st%2?-1:1)+j*PI*2/RJN+st*.7,rr=rad+st*.15,y=[1,.45,1.6][st%3]+Math.sin(r.t*2.4+k*2.1)*.28;
   g.position.set(tp.x+Math.cos(q)*rr,y,tp.z+Math.sin(q)*rr);g.scale.setScalar(sc*1.25);g.rotation.y+=s*7;g.rotation.x+=s*5;
   if(em&&sc>.2)spark(g.position.x,y,g.position.z,j==2?RJV:j?0xe0ff90:0x6fe04a,0,.4)})}}
// Pasiva del druida (Canción de la naturaleza), dos buffs independientes sobre el druida (misma duración y tope):
//  - Poder (violeta/naranja oscuro): cada vez que una habilidad suya DAÑA enemigos suma 1 carga; cada carga da +bonus de daño con habilidades y de curación.
//  - Flujo (celeste): cada vez que CURA o ESCUDA a un aliado suma 1 carga; cada carga regenera maná por segundo.
const druidStacks=pl=>pl.dpT>0?pl.dpS||0:0;
const druidMana=pl=>{const c=DRUIDA.pasiva;return druidStacks(pl)*(c.mana+apAdd(c.ap,pl))};
const druidPower=pl=>pl.bnT>0?pl.bnS||0:0;
const druidBonus=pl=>1+druidPower(pl)*DRUIDA.pasiva.bonus;   // multiplicador de daño con habilidades y curación
function druidFlow(pl){const c=DRUIDA.pasiva;pl.dpS=Math.min(c.max,druidStacks(pl)+1);pl.dpT=c.dur*TS}
function druidPow(pl){const c=DRUIDA.pasiva;pl.bnS=Math.min(c.max,druidPower(pl)+1);pl.bnT=c.dur*TS}
function druidEnd(pl){pl.dpS=pl.dpT=pl.dpK=pl.dpF=pl.bnS=pl.bnT=pl.bnK=pl.bnF=0}
// Auras de partículas (sin anillos): celeste para el maná, violeta y naranja oscuro para el poder; más densas con cada carga.
// Se dibuja para cada jugador (host e invitados); el invitado lee las cargas del snapshot (pl.dpK / pl.bnK).
const DPX=3;   // multiplicador de cantidad de partículas (más notorio)
function druidAura(pl,dt){if(pl.down||pl.gone||stlHidden(pl))return;const gu=NET.role=='guest',n=gu?pl.dpK|0:druidStacks(pl),b=gu?pl.bnK|0:druidPower(pl),p=pl.p,rs=dt/TS;
 for(let j=0;j<DPX;j++)for(let k=0;k<n;k++)if(Math.random()<rs*14){const a=T*(2+k)+k*PI/2,r=.9+k*.28;spark(p.x+Math.cos(a)*r,.2+k*.32+rnd(0,.5),p.z+Math.sin(a)*r,k%2?0x2a5cff:0x5cdcff,rnd(.6,1.4),.9)}
 for(let j=0;j<DPX;j++)if(n&&Math.random()<rs*n*10){const a=rnd(0,PI*2),r=rnd(.3,.8);spark(p.x+Math.cos(a)*r,rnd(.1,1.2),p.z+Math.sin(a)*r,Math.random()<.5?0xb8f4ff:0x3a7cff,rnd(.8,1.6),1)}
 for(let j=0;j<DPX;j++)for(let k=0;k<b;k++)if(Math.random()<rs*14){const a=-T*(2+k)+k*PI/2+PI/4,r=.9+k*.28;spark(p.x+Math.cos(a)*r,.2+k*.32+rnd(0,.5),p.z+Math.sin(a)*r,k%2?0xb85a10:0xa060ff,rnd(.6,1.4),.9)}
 for(let j=0;j<DPX;j++)if(b&&Math.random()<rs*b*10){const a=rnd(0,PI*2),r=rnd(.3,.8);spark(p.x+Math.cos(a)*r,rnd(.1,1.2),p.z+Math.sin(a)*r,Math.random()<.5?0xc8691a:0x8a3cff,rnd(.8,1.6),1)}}
// Pasiva del Hacha guerrera (Sangre de guerra): acumulaciones de daño al recibir golpes y, al máximo, parte del daño
// recibido queda guardada (pl.dif) y se cobra de a partes (warTick; el cobro está en difHurt, damage.js).
const warStacks=pl=>pl.w==0&&pl.sgT>0?pl.sgS||0:0;
const warStackBonus=(pl=P)=>HACHA.pasiva.dano+apAdd(HACHA.pasiva.apDano,pl);
const warBonus=pl=>1+warStacks(pl)*warStackBonus(pl);   // multiplicador de todo el daño que inflige
function warRefresh(pl){if(warStacks(pl))pl.sgT=HACHA.pasiva.dur*TS}
function warGain(pl){if(pl.w!=0)return;const c=HACHA.pasiva;pl.sgS=Math.min(c.max,warStacks(pl)+1);pl.sgT=c.dur*TS}
const warParts=()=>Math.max(1,Math.round(HACHA.pasiva.difDur/HACHA.pasiva.difCada));
// Takes the deferred share out of d (damage about to cost pl life) and returns what lands right away.
function warDefer(pl,d){const c=HACHA.pasiva;if(!(d>0)||warStacks(pl)<c.max)return d;const h=d*c.diferido,n=warParts(),iv=c.difCada*TS;
 (pl.dif||(pl.dif=[])).push({n,iv,t:iv,per:h/n,ow:ARENA.on?pl.lastBy:null,src:TSRC,tow:TOWN});return d-h}
// Damage still stored; guests read it from the snapshot.
const warPool=pl=>NET.role=='guest'?pl.sgP||0:(pl.dif||[]).reduce((a,o)=>a+o.per*o.n,0);
function warTick(dt){const L=P.dif;if(!L||!L.length||state=='over'||ARENA.on&&ARENA.next>0)return;
 for(const o of L){o.t-=dt;while(o.t<=1e-6&&o.n>0){o.n--;o.t+=o.iv;difHurt(o);if(P.down)return}}
 P.dif=P.dif.filter(o=>o.n>0)}
// Trance de guerra wipes whatever is still stored.
function warCleanse(pl){const h=warPool(pl);if(!(h>0))return;pl.dif=[];V_('cleanse',pid(pl));popHeal(pl.p,h)}
function warEnd(pl){pl.sgS=pl.sgT=pl.sgK=pl.sgP=0;pl.dif=[]}
// Red and strong-orange balls jumping out of the warrior's head, more with each stack. Drawn for every player on host and guests.
function warBloodFx(pl,dt){if(pl.down||pl.gone||stlHidden(pl))return;const n=NET.role=='guest'?pl.sgK|0:warStacks(pl);if(!n)return;const p=pl.p,y=2.1*pl.g.scale.y;
 for(let i=Math.floor(n*7*dt+Math.random());i>0;i--){const a=rnd(0,PI*2),s=rnd(.6,1.9),l=rnd(.6,.85);
  WARBALLS.add(particle(p.x+Math.cos(a)*.2,y,p.z+Math.sin(a)*.2,Math.random()<.5?0xff1408:0xff6a00,{size:rnd(.11,.17),vx:Math.cos(a)*s/TS,vz:Math.sin(a)*s/TS,vy:rnd(3,4.8)/TS,grav:13/(TS*TS),fade:1/TS,life:l,life0:l}))}}
// Total healing of one Rejuvenecer cast by pl (the arena reduction applies on each pulse). Shared with the tooltip.
const rejTotal=pl=>{const c=nv(DRUIDA.rejuvenecer,1,pl);return(c.cura+apAdd(c.apCura,pl))*skillDmgMult()*druidBonus(pl)};
function druidSkill(i){const p=P.p,sm=skillDmgMult()*druidBonus(P);
 if(i==0){const c=nv(DRUIDA.raices,0),r=c.radio,n=c.pulsos,iv=c.dur*TS/n,hold=c.inmoviliza*TS,per=habDmg(c.dano,c.ap)*sm/n,{x:tx,z:tz}=aimPoint(c.def,c.max),tp=V(tx,0,tz);V_('rootZone',tx,tz,r,c.cast,pid());burst(tp,0x7a5a2a,10);
  RTP.push({t:c.cast*TS,tp,r,hold,n,iv,per,ow:P})}
 if(i==1){const tg=allyAim();
  const c=nv(DRUIDA.rejuvenecer,1),n=c.pulsos,iv=c.dur*TS/n,tot=rejTotal(P);(tg.rjs||(tg.rjs=[])).push({n,iv,t:iv,per:tot/n,ow:P});druidFlow(P);
  if(tg!==P){rjBolt(p,tg);emit('rjb',[p.x,p.z,PL.indexOf(tg)])}else{rjArrive(tg);rjSpiral(tg);emit('rjs',[PL.indexOf(tg)])}}
 if(i==2){const c=nv(STONESKIN,2),tg=allyAim(),hp=(c.shield+apAdd(c.apEscudo))*sm*arHeal(),du=c.dur*TS;
  tg.skin={hp,max:hp,t:du,dur:du,r:c.r,d:habDmg(c.dano,c.ap)*sm,ow:P};tg.skinOn=true;tmShield(P,hp,'s2');druidFlow(P);burst(tg.p,0x9a9488,14);ring(tg.p.x,tg.p.z,2.5,0xc8b890);
  allyLink(tg,0xc8b890,'🪨','#d8d0b8')}}
function skill(i){tmRun('s'+i,null,()=>skillCast(i))}
function skillCast(i){if(P.w==10&&i==2&&P.cube>0){if(!paused&&!P.down)cubeCancel();return}if(paused||(state!='play'&&state!='rest'&&state!='shop')||(P.cd[i]>0&&!(P.w==6&&i==2&&P.ffOn))||P.down||P.chan||P.wj||P.wbW||windBusy(P)||P.cube>0)return;if(P.w==9&&i==1&&P.flur)return;if(P.w==14&&i==1&&P.up[i]&&!bruMarked(P).length){if(P===LP)pop(P.p,'Sin marcas','#c9a0ff');return}if(P.w==13&&i==0&&state=='shop'){if(P===LP)pop(P.p,'No en el mercado','#c9a0ff');return}if(!P.up[i]){if(P===LP)pop(P.p,'Sin aprender','#c9a0ff');return}if(P.w==4&&i==2&&P.chg)return;if(P.w==12&&i==1&&P.noStl>0){if(P===LP)pop(P.p,'Recibiste daño hace poco','#c9a0ff');return}{const mc=mcost(P.w,i,P.up[i]);if(P.w==14){if(P.hp<=mc){if(P===LP)pop(P.p,'Sin vida suficiente','#ff5060');return}P.hp-=mc;pop(P.p,'-'+mc,'#ff5060')}else{if(P.mp<mc){if(P===LP)pop(P.p,'Sin maná','#7fb0ff');return}P.mp-=mc}}tmOf(P).casts[i]++;onCast();aimCur(.4);if(P.w==4&&i==2){SFX.w4_2();clawCharge();return}P.cd[i]=P.cmx[i]=CDM[i]*cdm(i);const p=P.p;const sm=skillDmgMult();{const ck=[[0,'shout','shout'],['raise','raise','raise'],['raise','bow','shout'],['raise','shout','raise'],['shout',0,0],[0,'raise','shout'],['shout',0,'raise'],['raise','raise','raise'],['shout','raise','raise'],[0,0,'shout'],['shout','raise','raise'],['raise','shout',0],[0,0,0],['raise','raise','shout'],['raise',0,0],[0,'raise',0]][P.w][i];if(ck=='bow')P.sw=.3;else if(ck)P.cast={k:ck,t:.38,d:.38}}SFX['w'+P.w+'_'+i]();V_('cast',pid(),P.w,i);if(P.w==1){totem(i);return}if(P.w==2){bowSkill(i);return}if(P.w==3){druidSkill(i);return}if(P.w==4){clawSkill(i);return}if(P.w==5){guardSkill(i);return}if(P.w==6){fireSkill(i);return}if(P.w==7){alcSkill(i);return}if(P.w==8){hammerSkill(i);return}if(P.w==9){spearSkill(i);return}if(P.w==10){iceSkill(i);return}if(P.w==11){necroSkill(i);return}if(P.w==12){dagSkill(i);return}if(P.w==13){illuSkill(i);return}if(P.w==14){bruSkill(i);return}if(P.w==15){windSkill(i);return}
 if(i==0){const c=nv(HACHA.torbellino,0);P.spin=c.dur*TS;P.spinA=P.g.rotation.y;P.wh={n:c.golpes,iv:P.spin/c.golpes,t:.001,r:c.radio,d:habDmg(c.dano,c.ap)*sm}}
 if(i==1){warCleanse(P);const c=nv(TRANCE,1);P.trT=c.dur*TS;P.trH=c.heal+apAdd(c.apRobo);P.trD=c.dealt;ring(p.x,p.z,2,0xff5030);burst(p,0xff5030,18);pop(p,'¡Trance de guerra!','#ff7a50')}
 if(i==2){const c=nv(HACHA.grito,2),r=c.radio;ring(p.x,p.z,r,0xf5d58a);for(const e of E){const d=p.distanceTo(e.g.position);if(d<r&&!e.dead){e.stun=e.dz=c.stun*TS*sm;kbShove(e,p,c.empuje*Math.sqrt(e.ms||1))}}}}
const TO=[],FB=[];let paused=false,chooseOn=false,lvlWait=0;
function setKit(w){CDM=CDM_BASE[w].slice();skillButtons(w)}
let shownKit=-1;
// Passive slot (#s3), indexed by class. null = no passive yet. st(P) -> {v: counter text, f: 0..1 fill} while it is active.
const PASIVAS=[
 {ic:'🩸',n:'SANGRE DE GUERRA',d:()=>{const c=HACHA.pasiva,b=warStackBonus();return `Cada golpe que te saca vida (no el daño con el tiempo) te da 1 acumulación durante ${c.dur} s, hasta ${c.max}. Infligir daño o recibirlo (también el daño con el tiempo y el que absorben los escudos) reinicia la duración. Todos ven las acumulaciones saltando de tu cabeza.<br>Cada acumulación da <b>+${dec(100*b)}%</b> de daño: ${dec(100*c.dano)}%${apPt(c.apDano)}. Ahora: <b>+${dec(100*warStacks(P)*b)}%</b>.<br><b>Con ${c.max}:</b> el <b>${nr(100*c.diferido)}%</b> del daño que te sacaría vida (después de defensas, bloqueos y escudos) queda guardado, en rosado en tu barra de vida, y lo recibís en ${warParts()} partes a lo largo de ${c.difDur} s, aunque pierdas las acumulaciones. Puede matarte. El golpe que te da la acumulación ${c.max} entra entero.<br><b>Trance de guerra</b> borra todo el daño guardado. Guardado ahora: <b>${nr(warPool(P))}</b>.`},st:p=>warStacks(p)||warPool(p)>0?{v:'×'+warStacks(p),f:warStacks(p)?p.sgT/(HACHA.pasiva.dur*TS):0}:null},
 {ic:'🗿',n:'FURIA TOTÉMICA',d:()=>{const c=TOTEMS.pasiva;return `Cada <b>${c.cada}.º</b> tótem que invocás (cuenta cualquiera de los tres) sale <b>mejorado</b>: más grande, con corona dorada, sonido propio y un efecto especial al colocarlo (se detalla en cada tótem). La cuenta se mantiene entre oleadas y se reinicia al caer y en cada ronda de arena.<br>Además ganás <b>+${dec(100*c.vel)}%</b> de velocidad de movimiento por cada tótem tuyo activo, hasta ${c.maxAcum} acumulaciones (+${dec(100*c.vel*c.maxAcum)}%). Cuando un tótem desaparece (se termina, lo rompen o lo retira el mercado), su acumulación dura ${c.velDur} s más. Al caer las perdés.<br>Ahora: ${totemNext(P)?'<b>el próximo tótem sale mejorado</b>':'el mejorado sale en <b>'+(c.cada-(P.tfN|0))+'</b> tótems'} · <b>+${dec(100*totemMs(P))}%</b> de velocidad.`},st:p=>p.tfS>0||p.tfN>0?{v:(totemNext(p)?'⚡':'')+(p.tfS>0?'×'+p.tfS:''),f:((p.tfN|0)+1)/TOTEMS.pasiva.cada}:null},
 null,
 {ic:'🎶',n:'CANCIÓN DE LA NATURALEZA',d:()=>{const c=DRUIDA.pasiva;return `<b>Poder:</b> cada vez que una habilidad tuya daña enemigos ganás 1 carga durante ${c.dur} s (hasta ${c.max}; cada carga nueva reinicia la duración). Cada carga da <b>+${dec(100*c.bonus)}%</b> de daño con habilidades y de curación (también al escudo de Piel de piedra). Ahora: <b>+${dec(100*druidPower(P)*c.bonus)}%</b>.<br><b>Flujo:</b> cada vez que curás o escudás a un aliado ganás 1 carga durante ${c.dur} s (hasta ${c.max}). Cada carga regenera <b>${dec(c.mana)}</b> de maná por segundo <span class="tip-ap">(+${dec(100*c.ap)}% AP)</span>. Ahora: <b>${dec(c.mana+apAdd(c.ap))}</b> de maná por segundo por carga.`},st:p=>druidStacks(p)||druidPower(p)?{v:'×'+(druidPower(p)+'|'+druidStacks(p)),f:Math.max(p.dpT>0?p.dpT:0,p.bnT>0?p.bnT:0)/(DRUIDA.pasiva.dur*TS)}:null},
 null,null,null,
 {ic:'🧪',n:'Pociones',d:()=>`Cada poción de ataque que impacta apila 1 carga en los enemigos (la poción de stun, ${ALC.pasiva.stunStacks}; la de curación y la de guerra, ninguna). Cada carga los ralentiza ${String(+(ALC.pasiva.slow*100).toFixed(2)).replace('.',',')}% (se multiplican, sin tope) durante ${ALC.pasiva.dur} s; cada impacto renueva la duración. Con ${ALC.pasiva.dotStacks} cargas o más reciben <b>${nr(ALC.pasiva.dotDano)}</b> <span class="tip-ap">(+${dec(100*ALC.pasiva.dotAp)}% AP)</span> de daño por segundo mientras conserven las cargas.`},
 null,
 {ic:'💨',n:'Impulso',d:()=>`Cada golpe o poder que daña a un orco rival te da +${nr(SPEAR.passive.ms*100)}% de velocidad de movimiento durante ${SPEAR.passive.dur} s, acumulable hasta ${SPEAR.passive.max} veces (cada stack nuevo reinicia la duración). Todos ven una lanza pequeña girando a tu alrededor por cada stack.`,st:p=>p.lzT>0?{v:'×'+p.lzS,f:p.lzT/(SPEAR.passive.dur*TS)}:null},
 {ic:'❄️',n:'Escarcha',d:()=>`+${nr(ICE.passive*100)}% de daño a los enemigos enfriados.`},
 {ic:'💀',n:'Toque mortal',d:()=>`Cada ${NECRO.passive.golpes}º golpe básico seguido al mismo blanco hace daño extra: ${nr(NECRO.passive.pct*100)}% de su vida máxima (mínimo ${NECRO.passive.minExtra}). La cuenta se pierde tras ${NECRO.passive.markDur} s sin golpearlo.`},
 {ic:'🗡️',n:'Espalda',d:()=>`+${nr(DAGAS.espalda.extra*100)}% de daño a los enemigos que golpeás por la espalda (golpe básico y poderes; no el daño con el tiempo).`},
 null,
 {ic:'☠️',n:'Maldición',d:()=>`Tu golpe básico, Bola de sangre y Salto de miedo aplican cargas de maldición. Cada carga hace <b>${nr(BRUJO.maldicion.dano+(P.ap||0)*BRUJO.maldicion.ap)}</b>${apTxt(BRUJO.maldicion.ap)} de daño en ${BRUJO.maldicion.dur} s; una carga nueva renueva la duración (hasta ${BRUJO.maldicion.max} por objetivo). Detonar marcas las consume.`},
 {ic:'🌪️',n:'Viento',d:()=>`Tus básicos a orcos rivales les roban un ${dec(windStealK()*100)}% de velocidad de movimiento durante ${VIENTO.pasiva.roboDur} s y la ganás vos (el robo sube ${dec(VIENTO.pasiva.apRobo*100)}% por punto de AP). Además ganás +${String(+(VIENTO.pasiva.apVel*100).toFixed(2)).replace('.',',')}% de velocidad de movimiento por punto de AP (ahora +${dec((P.ap||0)*VIENTO.pasiva.apVel*100)}%).`,st:p=>p.wbsT>0?{v:'+',f:p.wbsT/(VIENTO.pasiva.roboDur*TS)}:null}];
function skillButtons(w){shownKit=w;SS[w].forEach((t,i)=>$('s'+i).innerHTML=(i+1)+'<small>'+t+'</small><em>'+mtxt(w,i)+'</em><u></u>');const a=PASIVAS[w];$('s3').innerHTML=(a?a.ic:'—')+'<small>'+(a?a.n:'Pasiva')+'</small><b></b><u></u>';$('s3').classList.toggle('nopas',!a)}
function fireNova(tx,tz,dmg,r=NOVA_R,onHit){V_('totemNova',tx,tz,r);eachE(tx,tz,r,e=>{if(!blocked({x:tx,z:tz},e.g.position)){if(onHit)onHit(e);hurt(e,dmg,false)}});ring(tx,tz,r,0xff6a20);burst(V(tx,1,tz),0xff6a20,16);SFX.fire()}
