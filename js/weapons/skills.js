// Druid skills and skill dispatch.
const spark=(x,y,z,c,vy,life)=>SPARKS.add(particle(x,y,z,c,{vy:vy/TS,grav:0,spin:4/TS,fade:1.2/TS,life,life0:1}));
function trail(p){for(let j=0;j<2;j++)spark(p.x+rnd(-.15,.15),p.y+rnd(-.15,.15),p.z+rnd(-.15,.15),j?0xffffff:0x7fe8ff,.1,.7)}
function druidSkill(i){const p=P.p,sm=skillDmgMult();
 if(i==0){const r=6*um(0),per=P.dmg*WPN[3].dm*3*um(0)*sm/10,{x:tx,z:tz}=aimPoint(7,14),tp=V(tx,0,tz);ring(tx,tz,r,0x40c060);burst(tp,0x7a5a2a,14);const hit=[];
  for(const e of E){if(e.dead||tp.distanceTo(e.g.position)>=r)continue;e.stun=Math.max(e.stun,6*TS*um(0));e.dots.push({n:10,iv:.6*TS,t:.6*TS,per});burst(e.g.position,0x7a5a2a,6);rootEnemy(e,6*TS*um(0));hit.push(e.id)}
  emit('roots',[hit,6*TS*um(0)])}
 if(i==1){let tg=P;if(ptype=='mouse'){let bd=2.5;for(const pl of PL){if(pl===P||pl.down)continue;const q=Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z);if(q<bd&&Math.hypot(pl.p.x-p.x,pl.p.z-p.z)<16){bd=q;tg=pl}}}
  const tot=(tg.max-tg.hp)*.2*um(1)*sm;(tg.rjs||(tg.rjs=[])).push({n:60,iv:10*TS/60,t:10*TS/60,per:tot/60});burst(tg.p,0x9cff7a,14);ring(tg.p.x,tg.p.z,2.5,0x9cff7a);
  if(tg!==P){FLS.push({m:lInd(p,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),0x9cff7a,.8),t:0});emit('fls',[p.x,p.z,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),0x9cff7a]);pop(tg.p,'🌿','#9cff7a')}}
 if(i==2){LS.push({n:4,iv:TS,t:.01,per:P.dmg*WPN[3].dm*um(2)*sm,ow:P})}}
function skill(i){if(paused||(state!='play'&&state!='rest'&&state!='shop')||P.cd[i]>0||P.down)return;if(P.w==4&&i==2&&P.chg)return;{const mc=mcost(P.w,i,P.up[i]);if(P.mp<mc){if(P===LP)pop(P.p,'Sin maná','#7fb0ff');return}P.mp-=mc}onCast();aimCur(.4);if(P.w==4&&i==2){clawCharge();return}P.cd[i]=P.cmx[i]=CDM[i]*cdm(i);const p=P.p;const sm=skillDmgMult();{const ck=[[0,'drink','shout'],['raise','raise','raise'],['raise','bow','shout'],['raise','shout',0],['shout',0,0],[0,'raise','shout']][P.w][i];if(ck=='bow')P.sw=.3;else if(ck)P.cast={k:ck,t:.38,d:.38}}SFX[P.w==1?'totem':'skill']();if(P.w==1){totem(i);return}if(P.w==2){bowSkill(i);return}if(P.w==3){druidSkill(i);return}if(P.w==4){clawSkill(i);return}if(P.w==5){guardSkill(i);return}
 if(i==0){P.spin=.55*um(0);P.spinA=P.g.rotation.y;P.wh={n:3,iv:P.spin/3,t:.001,r:4,d:P.dmg*WPN[0].dm*um(0)*sm}}
 if(i==1){const h=Math.round(P.max*.4*um(1)*sm);P.hp=Math.min(P.max,P.hp+h);pop(p,'+'+h,'#6fe07a');ring(p.x,p.z,2,0x6fe07a)}
 if(i==2){ring(p.x,p.z,7*um(2),0xf5d58a);for(const e of E){const d=p.distanceTo(e.g.position);if(d<7*um(2)&&!e.dead){e.stun=2.2*TS*um(2)*sm;const k=e.g.position.clone().sub(p).setY(0).normalize().multiplyScalar(2);e.g.position.add(k)}}}}
const TO=[],FB=[],WPN=[{arc:140,rng:2.6,dm:1.35,cd:.333},{arc:90,rng:3.12,dm:2.16,cd:.55},{arc:0,rng:15,dm:1.215,cd:1/3,bow:1},{arc:100,rng:2.8,dm:1.08,cd:.45,druid:1},{arc:120,rng:2.6,dm:1.215,cd:.3,claw:1},{arc:180,rng:2.6,dm:1.35*.45,cd:.333/2,shield:1}];let paused=false,chooseOn=false,lvlWait=0;
function setKit(w){const n=SS[w];CDM=CDM_BASE[w].slice();n.forEach((t,i)=>$('s'+i).innerHTML=(i+1)+'<small>'+t+'</small><em>'+mcost(w,i)+'</em><u></u>')}
function fireNova(tx,tz,dmg){eachE(tx,tz,9,e=>hurt(e,dmg,false));ring(tx,tz,9,0xff6a20);burst(V(tx,1,tz),0xff6a20,16);SFX.fire()}
