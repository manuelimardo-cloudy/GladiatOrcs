// Fire mage staff (weapon 6): fireball basic attack (costs mana), great fireball, fire novas and burning feet (toggle).
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// FIRE is defined in balance_orcs.js.
// FBL: fireballs in flight, FZN: damaging fire areas (host/solo only), FFX: their visuals (everyone).
const FBL=[],FZN=[],FFX=[];
const fireMesh=(big,x,y,z)=>mesh(geo('Icosahedron',(big?FIRE.big:FIRE.ball).size,1),0,x,y,z,MB(big?0xff5a10:0xff8a20));
function fireShot(big,dmg,life,burn){const c=big?nv(FIRE.big,0):FIRE.ball,a=P.g.rotation.y,m=fireMesh(big,P.p.x,1.4,P.p.z);S.add(m);
 FBL.push({m,v:V(Math.sin(a)*c.sp,0,Math.cos(a)*c.sp),life,d:dmg,big,burn,c,ow:P,src:TSRC})}
// Basic attack: flies up to its range and explodes on the first thing it touches.
const fireCost=()=>P.mmp*FIRE.ball.mp;
function fireAttack(){P.mp=Math.max(0,P.mp-fireCost());fireShot(0,atkDmg()*FIRE.ball.dm,FIRE.ball.rng/FIRE.ball.sp);SFX.fire()}
function fireBoom(f){const c=f.c,{x,z}=f.m.position;
 ring(x,z,c.r,0xff6a20);V_('boom',x,z,c.r,f.big?1:0);burst(V(x,0,z),0xff7a20,f.big?22:10);burst(V(x,0,z),0xffd040,f.big?10:4);if(f.big)SFX.fireboom();
 eachE(x,z,c.r,e=>{const crit=Math.random()<CHARACTER.crit,d=f.d*rnd(.85,1.15)*(crit?CHARACTER.critMult:1);if(f.big)hurt(e,d,crit);else basicHurt(e,d,crit);knock(e,V(x,0,z),.5);
  if(f.big&&!e.dead&&e.dots){const k=c.dot,n=Math.round(k.dur/k.tick);e.dots.push({n,iv:k.tick*TS,t:k.tick*TS,per:d*k.pct/n,ow:f.ow,src:f.src})}},true);
 if(f.burn){const b=c.burn,dur=b.dur*TS,n=Math.round(b.dur/b.tick);
  FZN.push({x,z,r:c.r,t:dur,iv:b.tick*TS,nx:b.tick*TS,n,d:f.burn/n,ow:f.ow,src:f.src});burnFx(x,z,c.r,dur);emit('burn',[x,z,c.r,dur])}}
function fireSkill(i){const p=P.p,sk=skillDmgMult();
 if(i==0){const c=nv(FIRE.big,0),t=aimFar(c.rng),d=Math.max(1,Math.hypot(t.x-p.x,t.z-p.z));fireShot(1,abilityDmg(c.damage,c.ap)*sk,d/c.sp,abilityDmg(c.burn.damage,c.burn.ap)*sk)}
 if(i==1){const c=nv(FIRE.nova,1),iv=c.chan*TS/c.n;P.chan={n:c.n,iv,t:iv,r:c.r,d:abilityDmg(c.damage,c.ap)*sk};P.dest=null;pop(p,lk('float.channeling'),'#ffb040')}
 if(i==2){if(P.ffOn)feetOff(lk('float.feet_off'));else{P.ffOn=true;P.ffT=0;P.cd[2]=0;feetClear();pop(p,lk('float.feet_on'),'#ff8a30')}}}
// Burning feet last at most FIRE.feet.dur s; the cooldown starts when they go out (by hand, timeout or no mana). They also break every root and remove every movement slow.
function feetOff(msg){P.ffOn=false;P.cd[2]=P.cmx[2]=nv(FIRE.feet,2).cd*TS;if(msg)pop(P.p,msg,'#c0a080')}
// Breaks every root and removes every slow on a player's arena proxy; true if there was any.
function clearHolds(e){let had=false;if(e._rt>0){had=true;e._rt=0;for(const r of ROOTS)if(r.e===e)r.t=0}
 for(const k of['slow','slow2','slowH','slowB','chill','chillIn','slowD','iceT','slowI','slowW','slowC','slowF','wbsT','alcT','slowBd','prSlow','mudSlow']){if(e[k]>0)had=true;e[k]=0}e.alcN=0;return had}
function feetClear(){const e=P.pvpE;if(e)clearHolds(e)}
// Burning feet: drains mana every frame while on and switches itself off when mana runs out.
const feetRate=()=>{const c=nv(FIRE.feet,2);return Math.min(c.max,c.drain+c.ramp*Math.floor(P.ffT||0))};
function feetTick(dt){P.ffT=(P.ffT||0)+dt/TS;feetClear();if(P.ffT>=nv(FIRE.feet,2).dur){feetOff(lk('float.feet_off'));return}P.mp-=P.mmp*feetRate()*dt/TS;if(P.mp<=0){P.mp=0;feetOff();if(P===LP)pop(P.p,lk('passive.no_mana'),'#7fb0ff')}}
// Nova channel: the caster can't move, attack or cast; dashing cancels it.
function chanTick(dt){const c=P.chan;if(c.k=='lunge'){lungeTick(dt);return}if(c.k=='drums'){drumTick(dt);return}if(c.k=='deton'){detonTick(dt);return}if(c.k=='bowpen'){c.t-=dt;P.cast={k:'raise',t:Math.max(.01,c.t),d:c.dur};if(c.t<=0){P.chan=null;P.cast=null;const q=c.c;parrow(abilityDmg(q.damage,q.ap),1,0,0,q.vel,q.range/q.vel)}return}c.t-=dt;P.cast={k:'raise',t:Math.max(.01,c.t),d:c.iv};
 while(c.t<=0&&c.n>0){c.n--;c.t+=c.iv;const{x,z}=P.p,r=c.r;ring(x,z,r,0xff6a20);V_('nova',x,z,r);burst(P.p,0xff7a20,16);SFX.nova();eachE(x,z,r,e=>{hurt(e,c.d*rnd(.95,1.05),false);knock(e,P.p,.4)},true)}
 if(c.n<=0){P.chan=null;P.cast=null}}
// Enemies inside a burning ground circle.
function inFire(z,e){const p=e.g.position;return Math.hypot(p.x-z.x,p.z-z.z)<z.r+e.cr}
function fireTick(dt){
 for(let i=FBL.length-1;i>=0;i--){const f=FBL[i];withPS(f.ow,f.src,()=>{const p=f.m.position,c=f.c,n=Math.max(1,Math.ceil(f.v.length()*dt/.4)),step=Math.min(dt,Math.max(0,f.life))/n;let hit=false;
  for(let s=0;s<n&&!hit;s++){p.addScaledVector(f.v,step);hit=inPillar(p)||E.some(e=>!e.dead&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<c.size+e.cr)}
  f.life-=dt;if(hit||f.life<=0){fireBoom(f);kill(f.m);FBL.splice(i,1)}})}
 for(let i=FZN.length-1;i>=0;i--){const z=FZN[i];withPS(z.ow,z.src,()=>{z.t-=dt;z.nx-=dt;
  while(z.nx<=0&&z.n>0){z.n--;z.nx+=z.iv;for(const e of E)if(!e.dead&&inFire(z,e))quietHit(()=>hurt(e,z.d,false))}
  if(z.n<=0&&z.t<=0)FZN.splice(i,1)})}}
// Visuals, replayed by guests from the 'burn' event.
function burnFx(x,z,r,dur){FFX.push({m:marker(x,z,r,.3,0xff5a10,.8,.3),t:dur,at:()=>{const a=rnd(0,PI*2),d=r*Math.sqrt(Math.random());return{x:x+Math.cos(a)*d,z:z+Math.sin(a)*d}},rate:45,h:2,acc:0})}
function fireFxTick(dt){for(let i=FFX.length-1;i>=0;i--){const f=FFX[i];f.t-=dt;f.acc+=dt/TS*f.rate;
 while(f.acc>=1){f.acc--;const q=f.at();spark(q.x,rnd(.1,.6),q.z,Math.random()<.3?0xffd040:0xff6a10,f.h*rnd(.6,1.2),rnd(.5,1))}
 if(f.t<=0){kill(f.m);FFX.splice(i,1)}}}
function fireReset(){for(const f of FBL)kill(f.m);for(const f of FFX)kill(f.m);FBL.length=FZN.length=FFX.length=0}
