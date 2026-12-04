// Druid skills and skill dispatch.
// Skill numbers (STONESKIN, TRANCE, DRUID, AXE...) live in balance_orcs.js.
const NOVA_R=TOTEMS.fire.empowered.novaRadius; // empowered fire totem nova radius
// Ally under the druid's cursor (within 16), otherwise the druid.
function allyAim(){let tg=P;if(cursorAim()){let bd=2.5;for(const pl of PL){if(pl===P||pl.down||!ally(pl,P))continue;const q=Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z);if(q<bd&&Math.hypot(pl.p.x-P.p.x,pl.p.z-P.p.z)<16){bd=q;tg=pl}}}return tg}
function allyLink(tg,c,ic,col){const p=P.p;if(tg===P)return;FLS.push({m:lInd(p,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),c,.8),t:0});emit('fls',[p.x,p.z,tg.p.x-p.x,tg.p.z-p.z,dist(tg.p,p),c]);pop(tg.p,ic,col)}
// The armor explodes around its wearer when it breaks or runs out; the damage belongs to the druid.
function skinTick(dt){const s=P.skin;if(s){s.t-=dt;if(s.t>0&&s.t<STONESKIN.warning*TS){s.wn=(s.wn||0)-dt;if(s.wn<=0){SFX.skinwarn();s.wn=Math.max(.12*TS,s.t*.3)}}if(s.t<=0||s.hp<=0){P.skin=null;const{x,z}=P.p,at=P.p.clone();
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
  for(const e of E){if(withPS(q.ow,'s0',()=>e.dead)||e.pl&&ally(q.ow,e.pl)||q.tp.distanceTo(e.g.position)>=q.r)continue;e.root=Math.max(e.root||0,q.hold);e.dots.push({n:q.n,iv:q.iv,t:q.iv,per:q.per,ow:q.ow,src:'s0'});burst(e.g.position,0x7a5a2a,6);rootEnemy(e,q.hold);hit.push(e.id)}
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
// Druid passive (Nature's Song): two independent buffs on the druid (same duration and cap):
//  - Power (violet/dark orange): each time one of its abilities DAMAGES enemies it adds 1 charge; each charge gives +bonus to ability damage and healing.
//  - Flow (light blue): each time it HEALS or SHIELDS an ally it adds 1 charge; each charge regenerates mana per second.
const druidStacks=pl=>pl.dpT>0?pl.dpS||0:0;
const druidMana=pl=>{const c=DRUID.passive;return druidStacks(pl)*(c.mana+apAdd(c.ap,pl))};
const druidPower=pl=>pl.bnT>0?pl.bnS||0:0;
const druidBonus=pl=>1+druidPower(pl)*DRUID.passive.bonus;   // multiplier for ability damage and healing
function druidFlow(pl){const c=DRUID.passive;pl.dpS=Math.min(c.max,druidStacks(pl)+1);pl.dpT=c.dur*TS}
function druidPow(pl){const c=DRUID.passive;pl.bnS=Math.min(c.max,druidPower(pl)+1);pl.bnT=c.dur*TS}
function druidEnd(pl){pl.dpS=pl.dpT=pl.dpK=pl.dpF=pl.bnS=pl.bnT=pl.bnK=pl.bnF=0}
// Particle auras (no rings): light blue for mana, violet and dark orange for power; denser with each charge.
// Drawn for every player (host and guests); the guest reads the charges from the snapshot (pl.dpK / pl.bnK).
const DPX=3;   // particle count multiplier (more noticeable)
function druidAura(pl,dt){if(pl.down||pl.gone||stlHidden(pl))return;const gu=NET.role=='guest',n=gu?pl.dpK|0:druidStacks(pl),b=gu?pl.bnK|0:druidPower(pl),p=pl.p,rs=dt/TS;
 for(let j=0;j<DPX;j++)for(let k=0;k<n;k++)if(Math.random()<rs*14){const a=T*(2+k)+k*PI/2,r=.9+k*.28;spark(p.x+Math.cos(a)*r,.2+k*.32+rnd(0,.5),p.z+Math.sin(a)*r,k%2?0x2a5cff:0x5cdcff,rnd(.6,1.4),.9)}
 for(let j=0;j<DPX;j++)if(n&&Math.random()<rs*n*10){const a=rnd(0,PI*2),r=rnd(.3,.8);spark(p.x+Math.cos(a)*r,rnd(.1,1.2),p.z+Math.sin(a)*r,Math.random()<.5?0xb8f4ff:0x3a7cff,rnd(.8,1.6),1)}
 for(let j=0;j<DPX;j++)for(let k=0;k<b;k++)if(Math.random()<rs*14){const a=-T*(2+k)+k*PI/2+PI/4,r=.9+k*.28;spark(p.x+Math.cos(a)*r,.2+k*.32+rnd(0,.5),p.z+Math.sin(a)*r,k%2?0xb85a10:0xa060ff,rnd(.6,1.4),.9)}
 for(let j=0;j<DPX;j++)if(b&&Math.random()<rs*b*10){const a=rnd(0,PI*2),r=rnd(.3,.8);spark(p.x+Math.cos(a)*r,rnd(.1,1.2),p.z+Math.sin(a)*r,Math.random()<.5?0xc8691a:0x8a3cff,rnd(.8,1.6),1)}}
// Warrior Axe passive (Blood of War): damage stacks on taking hits and, at max, part of the damage
// taken is stored (pl.dif) and paid out in parts (warTick; the payout is in difHurt, damage.js).
const warStacks=pl=>pl.w==0&&pl.sgT>0?pl.sgS||0:0;
const warStackBonus=(pl=P)=>AXE.passive.damage+apAdd(AXE.passive.apDamage,pl);
const warBonus=pl=>1+warStacks(pl)*warStackBonus(pl);   // multiplier for all damage dealt
function warRefresh(pl){if(warStacks(pl))pl.sgT=AXE.passive.dur*TS}
function warGain(pl){if(pl.w!=0)return;const c=AXE.passive;pl.sgS=Math.min(c.max,warStacks(pl)+1);pl.sgT=c.dur*TS}
const warParts=()=>Math.max(1,Math.round(AXE.passive.deferredDur/AXE.passive.deferredEvery));
// Takes the deferred share out of d (damage about to cost pl life) and returns what lands right away.
function warDefer(pl,d){const c=AXE.passive;if(!(d>0)||warStacks(pl)<c.max)return d;const h=d*c.deferred,n=warParts(),iv=c.deferredEvery*TS;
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
const rejTotal=pl=>{const c=nv(DRUID.rejuvenate,1,pl);return(c.heal+apAdd(c.apHeal,pl))*skillDmgMult()*druidBonus(pl)};
function druidSkill(i){const p=P.p,sm=skillDmgMult()*druidBonus(P);
 if(i==0){const c=nv(DRUID.roots,0),r=c.radius,n=c.pulses,iv=c.dur*TS/n,hold=c.root*TS,per=abilityDmg(c.damage,c.ap)*sm/n,{x:tx,z:tz}=aimPoint(c.def,c.max),tp=V(tx,0,tz);V_('rootZone',tx,tz,r,c.cast,pid());burst(tp,0x7a5a2a,10);
  RTP.push({t:c.cast*TS,tp,r,hold,n,iv,per,ow:P})}
 if(i==1){const tg=allyAim();
  const c=nv(DRUID.rejuvenate,1),n=c.pulses,iv=c.dur*TS/n,tot=rejTotal(P);(tg.rjs||(tg.rjs=[])).push({n,iv,t:iv,per:tot/n,ow:P});druidFlow(P);
  if(tg!==P){rjBolt(p,tg);emit('rjb',[p.x,p.z,PL.indexOf(tg)])}else{rjArrive(tg);rjSpiral(tg);emit('rjs',[PL.indexOf(tg)])}}
 if(i==2){const c=nv(STONESKIN,2),tg=allyAim(),hp=(c.shield+apAdd(c.apShield))*sm*arHeal(),du=c.dur*TS;
  tg.skin={hp,max:hp,t:du,dur:du,r:c.r,d:abilityDmg(c.damage,c.ap)*sm,ow:P};tg.skinOn=true;tmShield(P,hp,'s2');druidFlow(P);burst(tg.p,0x9a9488,14);ring(tg.p.x,tg.p.z,2.5,0xc8b890);
  allyLink(tg,0xc8b890,'🪨','#d8d0b8')}}
function skill(i){tmRun('s'+i,null,()=>skillCast(i))}
function skillCast(i){if(P.w==18&&i==0&&P.mudChg){if(!paused&&!P.down)mudRelease();return}if(P.w==10&&i==2&&P.cube>0){if(!paused&&!P.down)cubeCancel();return}if(silenced(P)){if(P===LP&&!P.down)pop(P.p,lk('float.silenced'),'#c09aff');return}if(P.w==16&&P.brSong){bardSong(i);return}if(paused||(state!='play'&&state!='rest'&&state!='shop')||(P.cd[i]>0&&!(P.w==6&&i==2&&P.ffOn))||P.down||P.chan||P.prChg||P.mudChg&&i!=1||P.mudRoll||P.mudCone||P.wj||P.wbW||windBusy(P)||P.cube>0)return;if(P.w==9&&i==1&&P.flur)return;if(P.w==14&&i==1&&P.up[i]&&!wlkMarked(P).length){if(P===LP)pop(P.p,lk('passive.no_marks'),'#c9a0ff');return}if(P.w==13&&i==0&&state=='shop'){if(P===LP)pop(P.p,lk('passive.not_in_the_market'),'#c9a0ff');return}if(!P.up[i]){if(P===LP)pop(P.p,lk('passive.not_learned'),'#c9a0ff');return}if(P.w==4&&i==2&&P.chg)return;if(P.w==16&&i==2&&!bardLeapTarget()){if(P===LP)pop(P.p,lk('float.no_ally_target'),'#ffd84a');return}if(P.w==12&&i==1&&P.noStl>0){if(P===LP)pop(P.p,lk('passive.you_were_recently_damaged'),'#c9a0ff');return}{const mc=mcost(P.w,i,P.up[i]);if(P.w==14||P.w==18&&i==0){if(P.hp<=mc){if(P===LP)pop(P.p,lk('passive.not_enough_health'),'#ff5060');return}P.hp-=mc;pop(P.p,'-'+mc,'#ff5060')}else{if(P.mp<mc){if(P===LP)pop(P.p,lk('passive.no_mana'),'#7fb0ff');return}P.mp-=mc}}tmOf(P).casts[i]++;onCast();aimCur(.4);if(P.w==4&&i==2){SFX.w4_2();clawCharge();return}P.cd[i]=P.cmx[i]=CDM[i]*cdm(i);const p=P.p;const sm=skillDmgMult();{const ck=[[0,'shout','shout'],['raise','raise','raise'],['raise','bow','shout'],['raise','shout','raise'],['shout',0,0],[0,'raise','shout'],['shout',0,'raise'],['raise','raise','raise'],['shout','raise','raise'],[0,0,'shout'],['shout','raise','raise'],['raise','shout',0],[0,0,0],['raise','raise','shout'],['raise',0,0],[0,'raise',0],['raise','shout',0],['raise','raise','shout'],['shout','shout','shout']][P.w][i];if(ck=='bow')P.sw=.3;else if(ck)P.cast={k:ck,t:.38,d:.38}}SFX['w'+P.w+'_'+i]();V_('cast',pid(),P.w,i);if(P.w==1){totem(i);return}if(P.w==2){bowSkill(i);return}if(P.w==3){druidSkill(i);return}if(P.w==4){clawSkill(i);return}if(P.w==5){guardSkill(i);return}if(P.w==6){fireSkill(i);return}if(P.w==7){alcSkill(i);return}if(P.w==8){hammerSkill(i);return}if(P.w==9){spearSkill(i);return}if(P.w==10){iceSkill(i);return}if(P.w==11){necroSkill(i);return}if(P.w==12){dagSkill(i);return}if(P.w==13){illuSkill(i);return}if(P.w==14){wlkSkill(i);return}if(P.w==15){windSkill(i);return}if(P.w==16){bardSkill(i);return}if(P.w==17){priestSkill(i);return}if(P.w==18){mudSkill(i);return}
 if(i==0){const c=nv(AXE.whirlwind,0);P.spin=c.dur*TS;P.spinA=P.g.rotation.y;P.wh={n:c.strikes,iv:P.spin/c.strikes,t:.001,r:c.radius,d:abilityDmg(c.damage,c.ap)*sm}}
 if(i==1){warCleanse(P);const c=nv(TRANCE,1);P.trT=c.dur*TS;P.trH=c.heal+apAdd(c.apSteal);P.trD=c.dealt;ring(p.x,p.z,2,0xff5030);burst(p,0xff5030,18);pop(p,lk('passive.war_trance'),'#ff7a50')}
 if(i==2){const c=nv(AXE.shout,2),r=c.radius;ring(p.x,p.z,r,0xf5d58a);for(const e of E){const d=p.distanceTo(e.g.position);if(d<r&&!e.dead){e.stun=e.dz=c.stun*TS*sm;e.shSil=Math.max(e.shSil||0,c.silence);kbShove(e,p,c.knockback*Math.sqrt(e.ms||1))}}}}
const TO=[],FB=[];let paused=false,chooseOn=false,lvlWait=0;
function setKit(w){CDM=CDM_BASE[w].slice();skillButtons(w)}
let shownKit=-1,shownSong=false;
// Passive slot (#s3), indexed by class. null = no passive yet. st(P) -> {v: counter text, f: 0..1 fill} while it is active.
const PASSIVES=[
 {ic:'🩸',n:tl('passive.war_blood'),d:()=>{const c=AXE.passive,b=warStackBonus();return tl('passive.each_hit_that_takes_health_from',[c.dur,c.max,dec(100*b),dec(100*c.damage),apPt(c.apDamage),dec(100*warStacks(P)*b),c.max,nr(100*c.deferred),warParts(),c.deferredDur,c.max,nr(warPool(P))])},st:p=>warStacks(p)||warPool(p)>0?{v:'×'+warStacks(p),f:warStacks(p)?p.sgT/(AXE.passive.dur*TS):0}:null},
 {ic:'🗿',n:tl('passive.totemic_fury'),d:()=>{const c=TOTEMS.passive;return tl('passive.every_nth_totem_comes_out_empowered',[c.every,dec(100*c.speed),c.maxStacks,dec(100*c.speed*c.maxStacks),c.speedDur,totemNext(P)?tl('passive.the_next_totem_is_empowered'):tl('passive.empowered_in_totems',[c.every-(P.tfN|0)]),dec(100*totemMs(P)),tl('passive.totem_rules',[dec(TOTEMS.deathDelay),ARENA.on?tl('passive.arena_totem_rules'):''])])},st:p=>p.tfS>0||p.tfN>0?{v:(totemNext(p)?'⚡':'')+(p.tfS>0?'×'+p.tfS:''),f:((p.tfN|0)+1)/TOTEMS.passive.every}:null},
 null,
 {ic:'🎶',n:tl('passive.song_of_nature'),d:()=>{const c=DRUID.passive;return tl('passive.power_every_time_one_of_your',[c.dur,c.max,dec(100*c.bonus),dec(100*druidPower(P)*c.bonus),c.dur,c.max,dec(c.mana),dec(100*c.ap),dec(c.mana+apAdd(c.ap))])},st:p=>druidStacks(p)||druidPower(p)?{v:'×'+(druidPower(p)+'|'+druidStacks(p)),f:Math.max(p.dpT>0?p.dpT:0,p.bnT>0?p.bnT:0)/(DRUID.passive.dur*TS)}:null},
 null,null,null,
 {ic:'🧪',n:tl('passive.potions'),d:()=>tl('passive.each_attack_potion_that_hits_stacks',[ALC.passive.stunStacks,String(+(ALC.passive.slow*100).toFixed(2)).replace('.',I18N.dec),ALC.passive.dur,ALC.passive.dotStacks,nr(ALC.passive.dotDamage),dec(100*ALC.passive.dotAp)])},
 {ic:'🔨',n:tl('passive.bonebreaker'),d:()=>{const k=skillDmgMult();return tl('passive.each_stun_on_a_rival_orc',[dec(HAMMER.passive.damage*k),hammerStacks(P),dec(hammerBonus()*k),HAMMER.rupture.breakStacks])},st:p=>hammerStacks(p)?{v:'×'+hammerStacks(p),f:1}:null},
 {ic:'💨',n:tl('passive.momentum'),d:()=>tl('passive.every_basic_attack_or_power_that',[nr(SPEAR.passive.ms*100),SPEAR.passive.dur,SPEAR.passive.max]),st:p=>p.lzT>0?{v:'×'+p.lzS,f:p.lzT/(SPEAR.passive.dur*TS)}:null},
 {ic:'❄️',n:tl('passive.frost'),d:()=>tl('passive.damage_to_chilled_enemies',[nr(ICE.passive*100)])},
 {ic:'💀',n:tl('passive.death_touch'),d:()=>tl('passive.every_th_spike_of_your_basic',[NECRO.passive.strikes,nr(NECRO.passive.pct*100),NECRO.passive.minExtra,NECRO.passive.markDur])},
 {ic:'🗡️',n:tl('passive.backstab'),d:()=>tl('passive.damage_to_enemies_you_hit_from',[nr(DAGGERS.back.extra*100)])},
 null,
 {ic:'☠️',n:tl('passive.curse'),d:()=>tl('passive.your_basic_attack_blood_ball_and',[nr(WARLOCK.curse.damage+(P.ap||0)*WARLOCK.curse.ap),apTxt(WARLOCK.curse.ap),WARLOCK.curse.dur,WARLOCK.curse.max])},
 {ic:'🌪️',n:tl('passive.wind'),d:()=>tl('passive.your_basic_attacks_on_rival_orcs',[dec(windStealK()*100),WINDBLADE.passive.stealDur,dec(WINDBLADE.passive.apSteal*100),String(+(WINDBLADE.passive.apVel*100).toFixed(2)).replace('.',I18N.dec),dec((P.ap||0)*WINDBLADE.passive.apVel*100)]),st:p=>p.wbsT>0?{v:'+',f:p.wbsT/(WINDBLADE.passive.stealDur*TS)}:null},
 {ic:'🎼',n:tl('passive.musical_sonata'),d:()=>{const c=BARD.passive,k=arHeal();return tl('passive.every_unit_hit_by_your_skills',[c.max,c.dur,dec(c.regen*k),dec(c.apRegen*100*k),dec(bardStackRegen(P)),dec(c.radius),dec(bardStacks(P)*bardStackRegen(P)),nr(bardStackMana(1)*100),nr(bardStackMana(c.max)*100),nr(bardStackMana(bardStacks(P))*100)])},st:p=>bardStacks(p)?{v:'×'+bardStacks(p),f:p.brPT/(BARD.passive.dur*TS)}:null},
 {ic:'✨',n:tl('passive.priest_consecrate'),d:()=>priestPassiveText(),st:p=>p.prCT>0?{v:'×'+p.prCN,f:p.prCT/(PRIEST.passive.dur*TS)}:null},
 {ic:'🟤',n:tl('passive.living_mud'),d:()=>mudPassiveText(),st:p=>p.mudN>0?{v:'×'+p.mudN,f:Math.min(1,p.mudN/MUD.coat.full)}:null}];
// song: the Bard is choosing a song, so the three keys show the songs.
function skillButtons(w,song=false){shownKit=w;shownSong=song;SS[w].forEach((t,i)=>$('s'+i).innerHTML=(i+1)+'<small>'+(song?tl('skill_short.'+SONG_KEYS[i]):t)+'</small><em>'+(song?tl('hud.free'):mtxt(w,i))+'</em><u></u>');const a=PASSIVES[w];$('s3').innerHTML=(a?a.ic:'—')+'<small>'+(a?a.n:tl('passive.passive'))+'</small><b></b><u></u>';$('s3').classList.toggle('nopas',!a)}
function fireNova(tx,tz,dmg,r=NOVA_R,onHit){V_('totemNova',tx,tz,r);eachE(tx,tz,r,e=>{if(!blocked({x:tx,z:tz},e.g.position)){if(onHit)onHit(e);hurt(e,dmg,false)}});ring(tx,tz,r,0xff6a20);burst(V(tx,1,tz),0xff6a20,8);SFX.fire()}
