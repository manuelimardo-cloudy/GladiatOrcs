// Druid skills and skill dispatch.
// STONESKIN: seconds, shield as a fraction of the target's max HP, explosion radius and damage (x druid weapon damage).
const STONESKIN={dur:3.5,shield:.35,r:5,dm:2.5};
// TRANCE (war axe): seconds, fraction of damage taken healed back, extra damage taken and extra damage dealt.
const TRANCE={dur:7,heal:.4,taken:.2,dealt:.35};
// Ally under the druid's cursor (within 16), otherwise the druid.
function allyAim(){let tg=P;if(ptype=='mouse'){let bd=2.5;for(const pl of PL){if(pl===P||pl.down)continue;const q=Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z);if(q<bd&&Math.hypot(pl.p.x-P.p.x,pl.p.z-P.p.z)<16){bd=q;tg=pl}}}return tg}
function allyLink(tg,c,ic,col){const p=P.p;if(tg===P)return;FLS.push({m:lInd(p,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),c,.8),t:0});emit('fls',[p.x,p.z,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),c]);pop(tg.p,ic,col)}
// The armor explodes around its wearer when it breaks or runs out; the damage belongs to the druid.
function skinTick(dt){const s=P.skin;if(s){s.t-=dt;if(s.t<=0||s.hp<=0){P.skin=null;const{x,z}=P.p,at=P.p.clone();
 if(state!='over')withP(s.ow,()=>{ring(x,z,s.r,0xc8b890);burst(at,0x9a9488,18);burst(at,0x9cff7a,8);SFX.skinboom();eachE(x,z,s.r,e=>hurt(e,s.d,false))})}}
 P.skinOn=!!P.skin}
const spark=(x,y,z,c,vy,life)=>SPARKS.add(particle(x,y,z,c,{vy:vy/TS,grav:0,spin:4/TS,fade:1.2/TS,life,life0:1}));
function trail(p){for(let j=0;j<2;j++)spark(p.x+rnd(-.15,.15),p.y+rnd(-.15,.15),p.z+rnd(-.15,.15),j?0xffffff:0x7fe8ff,.1,.7)}
function druidSkill(i){const p=P.p,sm=skillDmgMult();
 if(i==0){const r=6*um(0),per=P.dmg*WPN[3].dm*3*um(0)*sm/10,{x:tx,z:tz}=aimPoint(7,14),tp=V(tx,0,tz);ring(tx,tz,r,0x40c060);burst(tp,0x7a5a2a,14);const hit=[];
  for(const e of E){if(e.dead||tp.distanceTo(e.g.position)>=r)continue;e.stun=Math.max(e.stun,3*TS*um(0));e.dots.push({n:10,iv:.6*TS,t:.6*TS,per});burst(e.g.position,0x7a5a2a,6);rootEnemy(e,3*TS*um(0));hit.push(e.id)}
  emit('roots',[hit,3*TS*um(0)])}
 if(i==1){const tg=allyAim();
  const tot=(tg.max-tg.hp)*.2*um(1)*sm;(tg.rjs||(tg.rjs=[])).push({n:60,iv:10*TS/60,t:10*TS/60,per:tot/60});burst(tg.p,0x9cff7a,14);ring(tg.p.x,tg.p.z,2.5,0x9cff7a);
  allyLink(tg,0x9cff7a,'🌿','#9cff7a')}
 if(i==2){const tg=allyAim(),hp=tg.max*STONESKIN.shield*um(2)*sm,du=STONESKIN.dur*TS;
  tg.skin={hp,max:hp,t:du,dur:du,r:STONESKIN.r,d:P.dmg*WPN[3].dm*STONESKIN.dm*um(2)*sm,ow:P};tg.skinOn=true;burst(tg.p,0x9a9488,14);ring(tg.p.x,tg.p.z,2.5,0xc8b890);
  allyLink(tg,0xc8b890,'🪨','#d8d0b8')}}
function skill(i){if(paused||(state!='play'&&state!='rest'&&state!='shop')||P.cd[i]>0||P.down)return;if(P.w==4&&i==2&&P.chg)return;{const mc=mcost(P.w,i,P.up[i]);if(P.mp<mc){if(P===LP)pop(P.p,'Sin maná','#7fb0ff');return}P.mp-=mc}onCast();aimCur(.4);if(P.w==4&&i==2){SFX.w4_2();clawCharge();return}P.cd[i]=P.cmx[i]=CDM[i]*cdm(i);const p=P.p;const sm=skillDmgMult();{const ck=[[0,'shout','shout'],['raise','raise','raise'],['raise','bow','shout'],['raise','shout','raise'],['shout',0,0],[0,'raise','shout']][P.w][i];if(ck=='bow')P.sw=.3;else if(ck)P.cast={k:ck,t:.38,d:.38}}SFX['w'+P.w+'_'+i]();if(P.w==1){totem(i);return}if(P.w==2){bowSkill(i);return}if(P.w==3){druidSkill(i);return}if(P.w==4){clawSkill(i);return}if(P.w==5){guardSkill(i);return}
 if(i==0){P.spin=.55*um(0);P.spinA=P.g.rotation.y;P.wh={n:3,iv:P.spin/3,t:.001,r:4,d:P.dmg*WPN[0].dm*um(0)*sm}}
 if(i==1){P.trT=TRANCE.dur*TS;P.trH=TRANCE.heal*um(1);P.trD=TRANCE.dealt*um(1);ring(p.x,p.z,2,0xff5030);burst(p,0xff5030,18);pop(p,'¡Trance de guerra!','#ff7a50')}
 if(i==2){ring(p.x,p.z,7*um(2),0xf5d58a);for(const e of E){const d=p.distanceTo(e.g.position);if(d<7*um(2)&&!e.dead){e.stun=2.2*TS*um(2)*sm;const k=e.g.position.clone().sub(p).setY(0).normalize().multiplyScalar(2);e.g.position.add(k)}}}}
const TO=[],FB=[],WPN=[{arc:140,rng:2.6,dm:1.35,cd:.333},{arc:90,rng:3.12,dm:2.16,cd:.55},{arc:0,rng:15,dm:1.215,cd:1/3,bow:1},{arc:100,rng:2.8,dm:1.08,cd:.45,druid:1},{arc:120,rng:2.6,dm:1.215,cd:.3,claw:1},{arc:180,rng:2.6,dm:1.35*.45,cd:.333/2,shield:1}];let paused=false,chooseOn=false,lvlWait=0;
function setKit(w){const n=SS[w];CDM=CDM_BASE[w].slice();n.forEach((t,i)=>$('s'+i).innerHTML=(i+1)+'<small>'+t+'</small><em>'+mcost(w,i)+'</em><u></u>')}
function fireNova(tx,tz,dmg){eachE(tx,tz,9,e=>hurt(e,dmg,false));ring(tx,tz,9,0xff6a20);burst(V(tx,1,tz),0xff6a20,16);SFX.fire()}
