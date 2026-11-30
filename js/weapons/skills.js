// Druid skills and skill dispatch.
const spark=(x,y,z,c,vy,life)=>SPARKS.add(particle(x,y,z,c,{vy:vy/TS,grav:0,spin:4/TS,fade:1.2/TS,life,life0:1}));
function trail(p){for(let j=0;j<2;j++)spark(p.x+rnd(-.15,.15),p.y+rnd(-.15,.15),p.z+rnd(-.15,.15),j?0xffffff:0x7fe8ff,.1,.7)}
// Rejuvenecer: a glowing seed of light flies in an arc to the ally, wrapped by two spiralling leaf motes and a sparkle trail;
// on arrival three glowing motes orbit the target for the HoT's duration, leaving short sparkle trails (cosmetic; guests replay it from the 'rjb'/'rjs' events).
const RJB=[],RJS=[],RJM=[new THREE.MeshBasicMaterial({color:0xeaffc8}),new THREE.MeshBasicMaterial({color:0x9cff7a,transparent:true,opacity:.35,depthWrite:false})],RJG=[new THREE.OctahedronGeometry(.17,0),new THREE.SphereGeometry(.36,10,8)];
function rjBolt(from,tg){const g=new THREE.Group();g.add(new THREE.Mesh(RJG[0],RJM[0]),new THREE.Mesh(RJG[1],RJM[1]));g.position.set(from.x,1.3,from.z);S.add(g);RJB.push({g,fx:from.x,fz:from.z,tg,t:0,d:Math.max(.28,Math.hypot(tg.p.x-from.x,tg.p.z-from.z)/20),ph:rnd(0,PI*2)})}
const RJD=10,RJN=3;
function rjSpiral(tg){const o=RJS.find(r=>r.tg===tg);if(o){o.t=Math.min(o.t,.4);return}
 const ms=[];for(let k=0;k<RJN;k++){const g=new THREE.Group();g.add(new THREE.Mesh(RJG[0],RJM[0]),new THREE.Mesh(RJG[1],RJM[1]));g.scale.setScalar(.01);S.add(g);ms.push(g)}
 RJS.push({tg,t:0,acc:0,ms,ph:rnd(0,PI*2)})}
function rjTick(dt){const s=dt/TS;
 for(let i=RJB.length-1;i>=0;i--){const b=RJB[i],tp=b.tg.p;b.t+=s;const u=Math.min(1,b.t/b.d),x=b.fx+(tp.x-b.fx)*u,z=b.fz+(tp.z-b.fz)*u,y=1.3+Math.sin(u*PI)*1.6;
  b.g.position.set(x,y,z);b.g.rotation.y+=s*9;b.g.rotation.x+=s*6;b.g.children[1].scale.setScalar(1+Math.sin(b.t*30)*.15);
  const a=b.ph+b.t*22;for(let k=0;k<2;k++){const q=a+k*PI;spark(x+Math.cos(q)*.42,y+Math.sin(q)*.42,z+Math.sin(q)*.3,k?0xe0ff90:0x6fe04a,.15,.55)}
  if(Math.random()<.8)spark(x+rnd(-.12,.12),y+rnd(-.12,.12),z+rnd(-.12,.12),Math.random()<.4?0xffffff:0x9cff7a,-.3,.7);
  if(u>=1){kill(b.g);RJB.splice(i,1);const go=()=>{burst(tp,0x9cff7a,14);ring(tp.x,tp.z,2.5,0x9cff7a)};typeof localOnly=='function'?localOnly(go):go();rjSpiral(b.tg)}}
 for(let i=RJS.length-1;i>=0;i--){const r=RJS[i],tp=r.tg.p;r.t+=s;
  if(r.t>=RJD||r.tg.down){for(const g of r.ms)kill(g);RJS.splice(i,1);continue}
  // grow in over .3s, shrink out over the last .5s; the orbit starts wide/fast and settles into a calm loop
  const sc=Math.min(1,r.t/.3,(RJD-r.t)/.5)*.55,e=Math.min(1,r.t/.6),rad=1.35-e*.6,base=r.ph+r.t*(3.2+(1-e)*6);
  r.acc+=s*22;const em=r.acc>=1;if(em)r.acc-=Math.floor(r.acc);
  r.ms.forEach((g,k)=>{const q=base+k*PI*2/RJN,y=1+Math.sin(r.t*2.4+k*2.1)*.28;
   g.position.set(tp.x+Math.cos(q)*rad,y,tp.z+Math.sin(q)*rad);g.scale.setScalar(sc);g.rotation.y+=s*7;g.rotation.x+=s*5;
   if(em&&sc>.2)spark(g.position.x,y,g.position.z,k?0xe0ff90:0x6fe04a,0,.35)})}}
function druidSkill(i){const p=P.p,sm=skillDmgMult();
 if(i==0){const r=6*um(0),per=P.dmg*WPN[3].dm*3*um(0)*sm/10,{x:tx,z:tz}=aimPoint(7,14),tp=V(tx,0,tz);ring(tx,tz,r,0x40c060);burst(tp,0x7a5a2a,14);const hit=[];
  for(const e of E){if(e.dead||tp.distanceTo(e.g.position)>=r)continue;e.stun=Math.max(e.stun,6*TS*um(0));e.dots.push({n:10,iv:.6*TS,t:.6*TS,per});burst(e.g.position,0x7a5a2a,6);rootEnemy(e,6*TS*um(0));hit.push(e.id)}
  emit('roots',[hit,6*TS*um(0)])}
 if(i==1){let tg=P;if(ptype=='mouse'){let bd=2.5;for(const pl of PL){if(pl===P||pl.down)continue;const q=Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z);if(q<bd&&Math.hypot(pl.p.x-p.x,pl.p.z-p.z)<16){bd=q;tg=pl}}}
  const tot=(tg.max-tg.hp)*.2*um(1)*sm;(tg.rjs||(tg.rjs=[])).push({n:60,iv:10*TS/60,t:10*TS/60,per:tot/60});
  if(tg!==P){rjBolt(p,tg);emit('rjb',[p.x,p.z,PL.indexOf(tg)])}else{burst(tg.p,0x9cff7a,14);ring(tg.p.x,tg.p.z,2.5,0x9cff7a);rjSpiral(tg);emit('rjs',[PL.indexOf(tg)])}}
 if(i==2){LS.push({n:4,iv:TS,t:.01,per:P.dmg*WPN[3].dm*um(2)*sm,ow:P})}}
function skill(i){if(paused||(state!='play'&&state!='rest'&&state!='shop')||P.cd[i]>0||P.down)return;if(!P.up[i]){if(P===LP)pop(P.p,'Sin aprender','#c9a0ff');return}if(P.w==4&&i==2&&P.chg)return;{const mc=mcost(P.w,i,P.up[i]);if(P.mp<mc){if(P===LP)pop(P.p,'Sin maná','#7fb0ff');return}P.mp-=mc}onCast();aimCur(.4);if(P.w==4&&i==2){clawCharge();return}P.cd[i]=P.cmx[i]=CDM[i]*cdm(i);const p=P.p;const sm=skillDmgMult();{const ck=[[0,'drink','shout'],['raise','raise','raise'],['raise','bow','shout'],['raise','shout',0],['shout',0,0],[0,'raise','shout']][P.w][i];if(ck=='bow')P.sw=.3;else if(ck)P.cast={k:ck,t:.38,d:.38}}SFX[P.w==1?'totem':'skill']();if(P.w==1){totem(i);return}if(P.w==2){bowSkill(i);return}if(P.w==3){druidSkill(i);return}if(P.w==4){clawSkill(i);return}if(P.w==5){guardSkill(i);return}
 if(i==0){P.spin=.55*um(0);P.spinA=P.g.rotation.y;P.wh={n:3,iv:P.spin/3,t:.001,r:4,d:P.dmg*WPN[0].dm*um(0)*sm}}
 if(i==1){const h=Math.round(P.max*.4*um(1)*sm);P.hp=Math.min(P.max,P.hp+h);pop(p,'+'+h,'#6fe07a');ring(p.x,p.z,2,0x6fe07a)}
 if(i==2){ring(p.x,p.z,7*um(2),0xf5d58a);for(const e of E){const d=p.distanceTo(e.g.position);if(d<7*um(2)&&!e.dead){e.stun=e.dz=2.2*TS*um(2)*sm;const k=e.g.position.clone().sub(p).setY(0).normalize().multiplyScalar(2);e.g.position.add(k)}}}}
const TO=[],FB=[],WPN=[{arc:140,rng:2.6,dm:1.35,cd:.333},{arc:90,rng:3.12,dm:2.16,cd:.55},{arc:0,rng:15,dm:1.215,cd:1/3,bow:1},{arc:100,rng:2.8,dm:1.08,cd:.45,druid:1},{arc:120,rng:2.6,dm:1.215,cd:.3,claw:1},{arc:180,rng:2.6,dm:1.35*.45,cd:.333/2,shield:1}];let paused=false,chooseOn=false,lvlWait=0;
function setKit(w){const n=SS[w];CDM=CDM_BASE[w].slice();n.forEach((t,i)=>$('s'+i).innerHTML=(i+1)+'<small>'+t+'</small><em>'+mcost(w,i)+'</em><u></u>')}
function fireNova(tx,tz,dmg){eachE(tx,tz,9,e=>hurt(e,dmg,false));ring(tx,tz,9,0xff6a20);burst(V(tx,1,tz),0xff6a20,16);SFX.fire()}
