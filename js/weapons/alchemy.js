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
 if(k==0)eachE(x,z,r,e=>{const crit=Math.random()<CHARACTER.crit;hurt(e,f.d*rnd(.85,1.15)*(crit?CHARACTER.critMult:1),crit);alcApply(e,1)},true);
 if(k==1){const dur=c.dur*TS;PHZ.push({x,z,r,t:dur,iv:c.tick*TS,nx:c.tick*TS,n:Math.round(c.dur/c.tick),pct:f.d,flat:apAdd(c.apHeal),ow:P});smokeFx(x,z,r,dur);emit('smoke',[x,z,r,dur])}
 if(k==2)eachE(x,z,r,e=>{if(!e.t.crate){e.stun=Math.max(e.stun||0,c.dur*TS);e.dz=e.stun;e.ap=0;burst(e.g.position,0xfff6a0,4)}hurt(e,f.d*rnd(.95,1.05),false);alcApply(e,ALC.passive.stunStacks)},true);
 if(k==3)for(const pl of PL){if(pl.down||!ally(pl,P)||Math.hypot(pl.p.x-x,pl.p.z-z)>r+PCR)continue;pl.warT=pl.warD=f.d*TS;pl.warL=f.lv;burst(pl.p,0xff5040,12);pop(pl.p,'¡Poción de guerra!','#ff7a60')}}
function alcTick(dt){
 for(let i=PTL.length-1;i>=0;i--){const f=PTL[i];f.t+=dt;const u=Math.min(1,f.t/f.dur);
  f.m.position.set(f.fx+(f.tx-f.fx)*u,1.6-1.4*u+Math.sin(u*PI)*f.h,f.fz+(f.tz-f.fz)*u);f.m.rotation.x+=dt*9;
  if(u>=1){PTL.splice(i,1);kill(f.m);withPS(f.ow,f.k?'s'+(f.k-1):'b',()=>potionBreak(f))}}
 for(let i=PHZ.length-1;i>=0;i--){const z=PHZ[i];z.t-=dt;z.nx-=dt;
  while(z.nx<=1e-6&&z.n>0){z.n--;z.nx+=z.iv;if(state!='over')for(const pl of PL){if(pl.down||!ally(pl,z.ow)||Math.hypot(pl.p.x-z.x,pl.p.z-z.z)>z.r+PCR)continue;const h=Math.min((pl.max*z.pct+z.flat)*arHeal(),pl.max-pl.hp);if(h>0){pl.hp+=h;tmHealed(pl,h,'s0',z.ow);pop(pl.p,'+'+Math.max(1,nr(h)),'#9cff7a')}}}
  if(z.n<=0)PHZ.splice(i,1)}}
// Healing smoke, replayed by guests from the 'smoke' event.
function smokeFx(x,z,r,dur){PSM.push({m:marker(x,z,r,.2,0x50e070,.7,.18),x,z,r,t:dur,acc:0})}
function smokeTick(dt){for(let i=PSM.length-1;i>=0;i--){const s=PSM[i];s.t-=dt;s.acc+=dt/TS*40;
 while(s.acc>=1){s.acc--;const a=rnd(0,PI*2),d=s.r*Math.sqrt(Math.random());BUBBLES.add(particle(s.x+Math.cos(a)*d,rnd(.1,.7),s.z+Math.sin(a)*d,Math.random()<.5?0x6fe08a:0xb8ffc8,{size:rnd(.18,.42),vy:rnd(.3,.9)/TS,grav:0,fade:1/TS}))}
 if(s.t<=0){kill(s.m);PSM.splice(i,1)}}}
function alcReset(){for(const f of PTL)kill(f.m);for(const s of PSM)kill(s.m);PTL.length=PHZ.length=PSM.length=0}
