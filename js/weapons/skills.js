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
function skillCast(i){if(P.chg&&P.chg.slot==i&&CHARGE[P.chg.kind].repress){if(!paused&&!P.down)chargeRelease();return}const cl=CLASS_API[P.w]||{};if(cl.early&&cl.early(i))return;if(silenced(P)){if(P===LP&&!P.down)pop(P.p,lk('float.silenced'),'#c09aff');return}if(paused||(state!='play'&&state!='rest'&&state!='shop')||(P.cd[i]>0&&!(cl.cdFree&&cl.cdFree(i)))||P.down||P.chan||chargeBlocks(i)||cl.busy&&cl.busy())return;if(!P.up[i]){if(P===LP)pop(P.p,lk('passive.not_learned'),'#c9a0ff');return}if(P.chg&&P.chg.slot==i)return;if(cl.guard&&cl.guard(i))return;{const mc=mcost(P.w,i,P.up[i]);if(cl.payHp&&cl.payHp(i)){if(P.hp<=mc){if(P===LP)pop(P.p,lk('passive.not_enough_health'),'#ff5060');return}P.hp-=mc;pop(P.p,'-'+mc,'#ff5060')}else{if(P.mp<mc){if(P===LP)pop(P.p,lk('passive.no_mana'),'#7fb0ff');return}P.mp-=mc}}tmOf(P).casts[i]++;onCast();aimCur(.4);const ck=chargeKindOf(P.w,i);if(ck&&CHARGE[ck].cdOnRelease){chargeStart(ck);return}P.cd[i]=P.cmx[i]=CDM[i]*cdm(i);{const ck=cl.pose&&cl.pose[i];if(ck=='bow')P.sw=.3;else if(ck)P.cast={k:ck,t:.38,d:.38}}SFX['w'+P.w+'_'+i]();V_('cast',pid(),P.w,i);cl.skill(i)}
const TO=[],FB=[];let paused=false,chooseOn=false,lvlWait=0;
function setKit(w){CDM=CDM_BASE[w].slice();skillButtons(w)}
let shownKit=-1,shownAlt=null;

// alt: SS keys of an alternate button set (the Bard choosing a song): the three keys show them and cost nothing.
function skillButtons(w,alt=null){shownKit=w;shownAlt=alt;SS[w].forEach((t,i)=>$('s'+i).innerHTML=(i+1)+'<small>'+(alt?tl('skill_short.'+alt[i]):t)+'</small><em>'+(alt?tl('hud.free'):mtxt(w,i))+'</em><u></u>');const a=CLASS_API[w].passive;$('s3').innerHTML=(a?'✦':'—')+'<small>'+tl('passive.passive')+'</small><b></b><u></u>';$('s3').classList.toggle('nopas',!a)}
function fireNova(tx,tz,dmg,r=NOVA_R,onHit){V_('totemNova',tx,tz,r);eachE(tx,tz,r,e=>{if(!blocked({x:tx,z:tz},e.g.position)){if(onHit)onHit(e);hurt(e,dmg,false)}});ring(tx,tz,r,0xff6a20);burst(V(tx,1,tz),0xff6a20,8);SFX.fire()}
classHooks({end:druidEnd});
defClass(3,{skill:druidSkill,pose:['raise','shout','raise']});
defClass(3,{onSwing:()=>{const c=DRUID.orb,a=P.g.rotation.y,m=mesh(geo('Icosahedron',.42,0),0,P.p.x,1.4,P.p.z,M(0x40e060,0x20a030));S.add(m);FB.push({m,v:V(Math.sin(a)*c.vel,0,Math.cos(a)*c.vel),life:c.range/c.vel,d:atkDmg()*c.dm,nat:1,ow:P})}});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(3,{tips:({DRUID,STONESKIN,ARENA_SETTINGS,D,sk,sd,f})=>[
[tl('skill.entangling_roots'),tl('skill.marks_an_area_on_the_ground',[f(DRUID.roots.radius),DRUID.roots.max,f(DRUID.roots.cast),rt(DRUID.roots.root),nr(ARENA_SETTINGS.controls*100),nr(D(DRUID.roots.damage,DRUID.roots.ap)*sd),apTxt(DRUID.roots.ap*sd),DRUID.roots.pulses,f(DRUID.roots.dur)])],
[tl('skill.rejuvenate'),tl('skill.aim_the_cursor_at_an_ally',[f(rejTotal(P)*arHeal()),apTxt(DRUID.rejuvenate.apHeal*sk*druidBonus(P)*arHeal()),DRUID.rejuvenate.pulses,f(DRUID.rejuvenate.pulses/DRUID.rejuvenate.dur),f(DRUID.rejuvenate.dur)])],
[tl('skill.stoneskin'),tl('skill.stone_armor_on_the_ally_under',[rt(STONESKIN.dur),f((STONESKIN.shield+apAdd(STONESKIN.apShield))*sd*arHeal()),apTxt(STONESKIN.apShield*sd*arHeal()),rt(STONESKIN.warning),f(STONESKIN.r),nr(D(STONESKIN.damage,STONESKIN.ap)*sd),apTxt(STONESKIN.ap*sd)])]]});
defClass(3,{basicExtra:()=>tl('levelup.it_also_launches_an_orb_range',[String(DRUID.orb.range).replace('.',I18N.dec),String(DRUID.orb.radius).replace('.',I18N.dec),nr(atkDmg()*DRUID.orb.dm),nr(DRUID.orb.dm*100),nr((1-CHARACTER.slowMedium)*100),String(DRUID.orb.slowDur).replace('.',I18N.dec)])});
defClass(3,{weaponName:'levelup.druid_staff'});

// Aim preview: Entangling Roots is a ground circle; the other two skills target an ally (self-cast when none is aimed).
function druidAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { def: DRUID.roots.def, max: DRUID.roots.max, r: nv(DRUID.roots, 0).radius, c: 0x40c060 };
  }
  const allyColor = skillIndex === 1 ? 0x9cff7a : 0xc8b890;
  return { ally: 1, c: allyColor };
}

defClass(3, {
  mesh: 5,
  aim: druidAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(3,{passive:{ic:'🎶',n:tl('passive.song_of_nature'),d:()=>{const c=DRUID.passive;return tl('passive.power_every_time_one_of_your',[c.dur,c.max,dec(100*c.bonus),dec(100*druidPower(P)*c.bonus),c.dur,c.max,dec(c.mana),dec(100*c.ap),dec(c.mana+apAdd(c.ap))])},st:p=>druidStacks(p)||druidPower(p)?{v:'×'+(druidPower(p)+'|'+druidStacks(p)),f:Math.max(p.dpT>0?p.dpT:0,p.bnT>0?p.bnT:0)/(DRUID.passive.dur*TS)}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(4,(L,s,f1)=>{
 if(P.rjs&&P.rjs.length){const R=P.rjs,left=R.reduce((a,r)=>a+r.per*r.n,0)*arHeal(),tt=Math.max(...R.map(r=>(r.n-1)*r.iv+r.t)),ps=R.reduce((a,r)=>a+r.per,0)*arHeal(),pps=TS/R[0].iv;L.push({id:'rj',ic:'🌿',n:tl('skill.rejuvenate')+(R.length>1?' ×'+R.length:''),v:'+'+nr(left),t:tt,T:Math.max(tt,DRUID.rejuvenate.dur*TS),c:'#9cff7a',tip:tl('buff.rejuvenate_healing_remaining_health_per_pulse',[R.length>1?' ('+R.length+tl('buff.stacked'):'',nr(left),f1(ps),f1(pps),s(tt)])})}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(5,(L,s,f1)=>{
 if(druidStacks(P)){const c=DRUID.passive,n=druidStacks(P),v=dec(druidMana(P));L.push({id:'dp',ic:'🌀',n:tl('buff.song_flow',[n]),v:'+'+v+'/s',t:P.dpT,T:c.dur*TS,c:'#5cdcff',tip:tl('buff.song_of_nature_flow_you_regenerate',[n,c.max,v,dec(c.mana+apAdd(c.ap)),s(P.dpT)])})}
 if(druidPower(P)){const c=DRUID.passive,n=druidPower(P),v=dec(100*n*c.bonus);L.push({id:'dw',ic:'🎶',n:tl('buff.song_power',[n]),v:'+'+v+'%',t:P.bnT,T:c.dur*TS,c:'#c07a3a',tip:tl('buff.song_of_nature_power_ability_damage',[n,c.max,v,dec(100*c.bonus),s(P.bnT)])})}});
