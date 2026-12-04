// Alchemy potions (weapon 7): thrown potion basic attack, healing, stun and war potions.
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// ALC is defined in balance_orcs.js.
// Potion kinds: 0 basic, 1 healing, 2 stun, 3 war.
const POTC=[0xb060ff,0x50e070,0xffe040,0xff5040];
// PTL: potions in flight, PHZ: healing clouds (host/solo only), PSM: smoke visuals (everyone).
const PTL=[],PHZ=[],PSM=[];
// War potion buff on the acting player's attack speed and basic attack damage.
// Damage cut of the war potion: weaker in the arena. warL = level of the potion that buffed this player (the thrower's).
const warC=()=>lvAt(ALC.war,P.warL),warCut=()=>ARENA.on?lvAt(ARENA_SETTINGS,P.warL).potionWarReduction:warC().cut;
const warAs=()=>P.warT>0?1+warC().as:1,atkDmg=()=>P.dmg*(P.warT>0?1+warC().dmg:1);
// War potion shield points and movement speed (fraction) at the thrower's (pl) AP; c = ALC.war at the skill's level. Also used by the tooltip.
const potShield=(c,pl=P)=>(c.shield+apAdd(c.shieldAp,pl))*arHeal(),potSpeed=(c,pl=P)=>c.ms+apAdd(c.msAp,pl);
// Movement speed the war potion is giving pl right now (fixed when it hit).
const potMsOf=pl=>pl.warT>0?pl.potMs||0:0;
// Passive: each basic/stun potion hit stacks a slow (multiplicative, no cap) on the target and refreshes its timer.
const alcStk=e=>e.alcT>0?Math.pow(1-ALC.passive.slow,e.alcN):1,alcLvl=e=>e.alcT>0?Math.min(15,e.alcN|0):0;
// At ALC.passive.dotStacks stacks the target takes dotDamage + dotAp x thrower AP every dotTick seconds (AP and owner are saved when applied).
function alcApply(e,n){e.alcN=(e.alcT>0?e.alcN||0:0)+n;e.alcT=ALC.passive.dur*TS;e.alcAp=P.ap||0;e.alcOw=P}
function alcStatus(e,dt){if(e.alcT>0){e.alcT-=dt;if(e.alcT<=0){e.alcN=0;e.alcD=0;return}
 if(e.alcN>=ALC.passive.dotStacks){e.alcD=(e.alcD||0)+dt;const iv=ALC.passive.dotTick*TS;
  while(e.alcD>=iv&&!e.dead){e.alcD-=iv;tmRun('b',e.alcOw,()=>hurt(e,(ALC.passive.dotDamage+(e.alcAp||0)*ALC.passive.dotAp)*ALC.passive.dotTick,false,1))}}
 else e.alcD=0}}
function potionMesh(k,x,y,z){const g=new THREE.Group(),s=k?1.3:1;
 g.add(mesh(geo('Sphere',.24,8,6),0,0,0,0,MB(POTC[k])),mesh(geo('Cylinder',.08,.08,.2,6),0xd8f0ff,0,.28,0),mesh(geo('Cylinder',.095,.095,.09,6),0x8a5a2a,0,.41,0));
 g.scale.setScalar(s);g.position.set(x,y,z);return g}
// Lobs a potion to the cursor; it flies over enemies and breaks where it lands.
function throwPotion(k,d){const t=aimClamp(ALC.rng,ALC.min),x=P.p.x,z=P.p.z,m=potionMesh(k,x,1.6,z),l=Math.hypot(t.x-x,t.z-z);S.add(m);
 PTL.push({m,k,d,lv:k?skLv(k-1):1,fx:x,fz:z,tx:t.x,tz:t.z,t:0,dur:Math.max(.3,l/ALC.sp),h:1+l*.18,ow:P})}
function alcAttack(){throwPotion(0,atkDmg());SFX.flask()}
function alcSkill(i){const c=nv([ALC.heal,ALC.stun,ALC.war][i],i);throwPotion(i+1,i==0?c.pct:i==1?abilityDmg(c.damage,c.ap)*skillDmgMult():c.dur)}
// Runs as the thrower (P) when the potion lands.
function potionBreak(f){const{tx:x,tz:z,k}=f,c=lvAt([ALC.basic,ALC.heal,ALC.stun,ALC.war][k],f.lv),r=c.r,at=V(x,0,z);
 ring(x,z,r,POTC[k]);V_('flask',x,z,r,k);burst(at,POTC[k],k?20:10);SFX.shatter();
 if(k==0)eachE(x,z,r,e=>{const crit=Math.random()<CHARACTER.crit;basicHurt(e,f.d*rnd(.85,1.15)*(crit?CHARACTER.critMult:1),crit);alcApply(e,1)},true);
 if(k==1){const dur=c.dur*TS;PHZ.push({x,z,r,t:dur,iv:c.tick*TS,nx:c.tick*TS,n:Math.round(c.dur/c.tick),pct:f.d,flat:apAdd(c.apHeal),ow:P});smokeFx(x,z,r,dur);emit('smoke',[x,z,r,dur])}
 if(k==2)eachE(x,z,r,e=>{if(!e.t.crate){e.stun=Math.max(e.stun||0,c.dur*TS);e.dz=e.stun;e.ap=0;burst(e.g.position,0xfff6a0,4)}hurt(e,f.d*rnd(.95,1.05),false);alcApply(e,ALC.passive.stunStacks)},true);
 if(k==3){const sh=potShield(c),ms=potSpeed(c);
  for(const pl of PL){if(pl.down||!ally(pl,P)||Math.hypot(pl.p.x-x,pl.p.z-z)>r+PCR)continue;pl.warT=pl.warD=f.d*TS;pl.warL=f.lv;pl.potSh=sh;pl.potMs=ms;tmShield(P,sh,'s2');V_('potcast',PL.indexOf(pl));burst(pl.p,0xff5040,12);pop(pl.p,lk('fx.war_potion_shield',[Math.round(sh)]),'#ff7a60')}}}
function alcTick(dt){
 for(let i=PTL.length-1;i>=0;i--){const f=PTL[i];f.t+=dt;const u=Math.min(1,f.t/f.dur);
  f.m.position.set(f.fx+(f.tx-f.fx)*u,1.6-1.4*u+Math.sin(u*PI)*f.h,f.fz+(f.tz-f.fz)*u);f.m.rotation.x+=dt*9;
  if(u>=1){PTL.splice(i,1);kill(f.m);withPS(f.ow,f.k?'s'+(f.k-1):'b',()=>potionBreak(f))}}
 for(let i=PHZ.length-1;i>=0;i--){const z=PHZ[i];z.t-=dt;z.nx-=dt;
  while(z.nx<=1e-6&&z.n>0){z.n--;z.nx+=z.iv;if(state!='over')for(const pl of PL){if(pl.down||!ally(pl,z.ow)||Math.hypot(pl.p.x-z.x,pl.p.z-z.z)>z.r+PCR)continue;const h=Math.min((pl.max*z.pct+z.flat)*arHeal(),pl.max-pl.hp);if(h>0){pl.hp+=h;tmHealed(pl,h,'s0',z.ow)}}}
  if(z.n<=0)PHZ.splice(i,1)}}
// Healing smoke, replayed by guests from the 'smoke' event.
function smokeFx(x,z,r,dur){PSM.push({m:marker(x,z,r,.2,0x50e070,.7,.18),x,z,r,t:dur,acc:0})}
function smokeTick(dt){for(let i=PSM.length-1;i>=0;i--){const s=PSM[i];s.t-=dt;s.acc+=dt/TS*40;
 while(s.acc>=1){s.acc--;const a=rnd(0,PI*2),d=s.r*Math.sqrt(Math.random());BUBBLES.add(particle(s.x+Math.cos(a)*d,rnd(.1,.7),s.z+Math.sin(a)*d,Math.random()<.5?0x6fe08a:0xb8ffc8,{size:rnd(.18,.42),vy:rnd(.3,.9)/TS,grav:0,fade:1/TS}))}
 if(s.t<=0){kill(s.m);PSM.splice(i,1)}}}
function alcReset(){for(const f of PTL)kill(f.m);for(const s of PSM)kill(s.m);PTL.length=PHZ.length=PSM.length=0;for(const pl of PL)pl.potSh=0;for(const b of PBV.values())kill(b);PBV.clear()}
// --- War potion shield visuals (host and guests): a red and grey bubble with balls sprouting from whoever holds it.
const PBV=new Map(),POT_R=1.32,POTBALL=[0xff2818,0xd01008,0x9a9ea8,0xd8dce4];
function potBalls(p,n,sp){for(let i=0;i<n;i++){const a=rnd(0,PI*2),s=rnd(.8,2.4)*sp,l=rnd(.6,.95);
  WARBALLS.add(particle(p.x+Math.cos(a)*.25,rnd(.7,1.7),p.z+Math.sin(a)*.25,POTBALL[Math.random()*POTBALL.length|0],{size:rnd(.1,.18),vx:Math.cos(a)*s/TS,vz:Math.sin(a)*s/TS,vy:rnd(2.5,5)*sp/TS,grav:13/(TS*TS),fade:1/TS,life:l,life0:l}))}}
function potBubbleMesh(){const g=new THREE.Group(),shell=(r,c,o)=>mesh(geo('Sphere',r,24,16),0,0,0,0,fx(c,o,{depthWrite:false,side:0}));
 g.add(shell(1,0xe02818,.2),shell(1.05,0xa8acb8,.12));
 // Three grey and red bands turning around the bubble.
 const bands=new THREE.Group();[[0xc8ccd4,PI/2,0],[0xff3828,.5,.6],[0x8a8e98,-.7,-.4]].forEach(([c,rx,rz])=>{const m=mesh(geo('Torus',1.04,.025,5,40),0,0,0,0,fx(c,.6,{depthWrite:false}));m.rotation.set(rx,0,rz);bands.add(m)});
 g.add(bands);g.userData.bands=bands;S.add(g);return g}
function potBubbleTick(dtGame){const dt=dtGame/TS;
 for(const pl of PL){let b=PBV.get(pl);const on=pl.potSh>0&&!pl.down&&!pl.gone&&state!='menu';
  if(!on){if(b){if(!pl.down&&!pl.gone)potBalls(pl.p,18,1.4);kill(b);PBV.delete(pl)}continue}
  if(!b)PBV.set(pl,b=potBubbleMesh());const p=pl.p,tt=T/TS;b.visible=pl.g.visible&&!stlHidden(pl);if(!b.visible)continue;
  b.position.set(p.x,1.2,p.z);b.scale.setScalar(POT_R*(1+Math.sin(tt*6)*.035));b.userData.bands.rotation.y=tt*1.8;
  for(let i=Math.floor(16*dt+Math.random());i>0;i--)potBalls(p,1,1.35)}
 for(const[pl,b]of PBV)if(!PL.includes(pl)){kill(b);PBV.delete(pl)}}
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX,{potcast(i){onPl(i,p=>{potBalls(p,34,1.5);decal('wave',p.x,p.z,2.4,0xff3828,{from:.2,life:.45,follow:p});glow(p.x,1.2,p.z,0xff5040,{size:3,life:.25})})}});
classHooks({tick:alcTick,fxTick:smokeTick,reset:alcReset});
defClass(7,{skill:alcSkill,pose:['raise','raise','raise']});
defSpeed(pl=>1+potMsOf(pl));
defDamage({in:()=>P.warT>0?1-warCut():1});
defShield(numShield('potSh',{order:6,color:'#ff9a8a',vfx:2}));
defStatus({fields:{alcT:0,alcN:0},holds:['alcT'],onClear:e=>{e.alcN=0},tick:alcStatus,mul:alcStk});
defClass(7,{attack:alcAttack});
defAttackSpeed(()=>warAs());
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(7,{tips:({ALC,ARENA_SETTINGS,D,sk,f,apx})=>[
[tl('skill.healing_potion'),tl('skill.throws_a_potion_at_the_cursor',[ALC.rng,ALC.heal.r,rt(ALC.heal.dur),Math.round(ALC.heal.dur/ALC.heal.tick),f(ALC.heal.pct*100*arHeal()),apx(ALC.heal.apHeal,arHeal()),rt(ALC.heal.tick)])],
[tl('skill.stun_potion'),tl('skill.throws_a_potion_at_the_cursor_2',[ALC.rng,rt(ALC.stun.dur),ALC.stun.r,nr(D(ALC.stun.damage,ALC.stun.ap)*sk),apTxt(ALC.stun.ap*sk),nr(ARENA_SETTINGS.controls*100),ALC.passive.stunStacks])],
[tl('skill.war_potion'),tl('skill.throws_a_potion_at_the_cursor_3',[ALC.rng,ALC.war.r,nr((ARENA.on?ARENA_SETTINGS.potionWarReduction:ALC.war.cut)*100),nr(ALC.war.as*100),nr(ALC.war.dmg*100),rt(ALC.war.dur),nr(potShield(ALC.war)),apTxt(ALC.war.shieldAp*arHeal()),dec(potSpeed(ALC.war)*100),apTxt(ALC.war.msAp*100)])]]});
defClass(7,{basicTip:()=>tl('levelup.throws_a_potion_that_flies_slowly',[ALC.min,ALC.rng,String(ALC.basic.r).replace('.',I18N.dec),String(ALC.passive.slow*100).replace('.',I18N.dec),ALC.passive.dur,ALC.passive.stunStacks])});
defClass(7,{weaponName:'levelup.alchemy_potions'});

// Aim preview: each potion lands on a ground circle of its own radius.
function alchemyAimSpec(skillIndex) {
  const potion = [ALC.heal, ALC.stun, ALC.war][skillIndex];
  return { def: ALC.def, max: ALC.rng, r: nv(potion, skillIndex).r, c: POTC[skillIndex + 1] };
}

// Aim spec of the basic attack (a thrown potion that lands at the cursor); used by the touch controls.
function alchemyBasicAimSpec() {
  return { min: ALC.min, max: ALC.rng, r: lvAt(ALC.basic, 1).r, c: POTC[0] };
}

defClass(7, {
  mesh: 12,
  look: { hair: 1 },
  // Adds the potion satchel to the figure.
  dress: (orc, torso) => alchemyBag(torso),
  aim: alchemyAimSpec,
  basicAim: alchemyBasicAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(7,{passive:{ic:'🧪',n:tl('passive.potions'),d:()=>tl('passive.each_attack_potion_that_hits_stacks',[ALC.passive.stunStacks,String(+(ALC.passive.slow*100).toFixed(2)).replace('.',I18N.dec),ALC.passive.dur,ALC.passive.dotStacks,nr(ALC.passive.dotDamage),dec(100*ALC.passive.dotAp)])}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(15,(L,s,f1)=>{
 if(P.tempDmgT>0)L.push({id:'td',ic:'🗡',n:tl('buff.damage_potion'),v:'+'+P.tempDmg,t:P.tempDmgT,T:60*TS,c:'#ff8a50',tip:tl('buff.damage_potion_damage_remaining_s',[P.tempDmg,s(P.tempDmgT)])});
 if(P.berserk>0)L.push({id:'bk',ic:'🔥',n:tl('buff.berserker'),v:'+15',t:P.berserk,T:90*TS,c:'#ff5a4a',tip:tl('buff.berserker_elixir_15_damage_and_30',[s(P.berserk)])});});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(19,(L,s,f1)=>{
 if(P.warT>0){const c=warC();L.push({id:'war',ic:'⚗️',n:tl('skill.war_potion'),v:'+'+nr(c.dmg*100)+'%',t:P.warT,T:P.warD,c:'#ff5040',tip:tl('buff.war_potion_you_take_damage_and',[nr(warCut()*100),nr(c.as*100),nr(c.dmg*100),nr(potMsOf(P)*100),P.potSh>0?tl('buff.shield_absorbs_next',[nr(P.potSh)]):tl('buff.shield_already_broken'),s(P.warT)])})}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(55,(L,s,f1)=>{
 if(P.pvpE&&P.pvpE.alcT>0){const e=P.pvpE,A=ALC.passive,k=alcStk(e);L.push({id:'alc',ic:'⚗️',n:tl('buff.potions')+(e.alcN|0),v:'−'+nr((1-k)*100)+'%',t:e.alcT,T:A.dur*TS,c:'#b0e060',tip:tl('buff.alchemy_potions_charges_movement_speed_each',[e.alcN|0,nr((1-k)*100),(e.alcN|0)>=A.dotStacks?tl('buff.with_or_more_charges_you_take',[A.dotStacks]):tl('buff.with_or_more_charges_you_would',[A.dotStacks]),s(e.alcT)])})}});
