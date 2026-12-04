// Ice mage staff (weapon 10): exploding ice ball, cold wave, blizzard and ice cube.
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// slow: fraction of speed enemies keep (.2 = 80% slow). passive: extra damage the ice mage deals to chilled enemies.
// ICE is defined in balance_orcs.js.
// IBL: ice balls and cold wave shots in flight, IWQ: cold wave casts with shots left, IZN: blizzards (host/solo only). IFZ: blizzard visuals, ISH: ice shells (everyone).
const IBL=[],IWQ=[],IZN=[],IFZ=[],ISH=new Map();
// Damage bonus of the passive for attacker pl against enemy e.
const iceBonus=(pl,e)=>pl.w==10&&e.chill>0?1+ICE.passive:1;
// Basic ball hit: each hit stacks a slow (ICE.ball.slow each, up to ICE.ball.stacks) and refreshes its timer.
function iceStack(e){if(e.t.crate)return;e.iceSt=Math.min(ICE.ball.stacks,(e.iceT>0?e.iceSt||0:0)+1);e.iceT=ICE.ball.slowDur*TS}
// Speed multiplier from the stacked slow.
const iceStk=e=>e.iceT>0?1-ICE.ball.slow*(e.iceSt||0):1;
function chillE(e){if(!e.t.crate)e.chill=ICE.chill.dur*TS}
// Enemy chill timers. chillIn: time left frozen by the cold wave; the chill starts when it runs out.
function iceStatus(e,dt){if(e.chill>0)e.chill-=dt;if(e.slowB>0)e.slowB-=dt;if(e.iceT>0)e.iceT-=dt;if(e.chillIn>0){e.chillIn-=dt;if(e.chillIn<=0)chillE(e)}}
const iceMesh=(x,y,z)=>mesh(geo('Icosahedron',ICE.ball.size,0),0,x,y,z,M(0xb8f0ff,0x2a7ab0));
// Cold wave front: a curved wall of frost with its frost line on the ground and ice shards on the crest, facing +z. Not the basic ball.
// w: half angle of the arc; the vertices fade out towards the tips.
const waveGeo=(key,R0,w,rows)=>memo(key,()=>{const n=20,pos=[],col=[],idx=[],m=rows.length;
 for(let i=0;i<=n;i++){const u=i/n,a=-w+2*w*u,side=Math.sin(PI*u);
  for(const[back,y,al]of rows){const r=R0-back;pos.push(Math.sin(a)*r,-1.32+(y+1.32)*(.35+.65*side),Math.cos(a)*r-R0);col.push(1,1,1,al*Math.min(1,side*2.2))}
  if(i<n)for(let j=0;j<m-1;j++){const p=i*m+j;idx.push(p,p+m,p+1,p+1,p+m,p+m+1)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,4));g.setIndex(idx);return g});
const waveMat=(c,o)=>memo('wave'+c+'_'+o,()=>new THREE.MeshBasicMaterial({color:c,opacity:o,vertexColors:true,transparent:true,depthWrite:false,side:2}));
const WAVEW=2; // half width in world units, close to the impact radius
function waveMesh(x,y,z){const g=new THREE.Group(),R0=2.4,w=Math.asin(WAVEW/R0);g.position.set(x,y,z);
 // Rows are [distance behind the front, height from the wave centre, alpha].
 g.add(mesh(waveGeo('wvWall',R0,w,[[.5,-1.32,.6],[0,-.5,1],[.15,.2,.9],[.55,.5,0]]),0,0,0,0,waveMat(0x8fd8ff,1)),
  mesh(waveGeo('wvCrest',R0+.06,w,[[0,-.62,0],[0,-.45,1],[0,-.28,0]]),0,0,0,0,waveMat(0xffffff,1)),
  mesh(waveGeo('wvFloor',R0+.2,w,[[0,-1.32,.9],[.45,-1.32,.5],[1.6,-1.32,0]]),0,0,0,0,waveMat(0x50a8f0,.8)));
 for(let i=0;i<7;i++){const a=w*(i-3)/3.5,h=.75-Math.abs(i-3)*.09,s=mesh(geo('Cone',.14,1,4),0,Math.sin(a)*R0,-1.35+h/2,Math.cos(a)*R0-R0-.15,M(0xd8f8ff,0x2a7ab0));
  s.scale.y=h;s.rotation.set(.45,0,-a*.8);g.add(s)}
 return g}
// Snow and mist shed along the whole front while it travels (host and guests, from shotFx).
function waveTrail(m,dt){const p=m.position,a=m.rotation.y,fx=Math.sin(a),fz=Math.cos(a);
 for(let i=Math.floor(dt*90+Math.random());i>0;i--){const u=rnd(-1,1)*WAVEW,b=u*u*.22+rnd(0,.5),x=p.x+fz*u-fx*b,z=p.z-fx*u-fz*b;
  glow(x,rnd(.15,1.5),z,Math.random()<.45?0xffffff:0x90d8ff,{vy:rnd(-.3,.8),size:rnd(.18,.4),life:rnd(.25,.55)});
  if(Math.random()<.3)glow(x-fx*.5,.25,z-fz*.5,0x70c0f0,{size:rnd(.9,1.5),life:.5,alpha:.3,grow:.5})}}
// Collision of a cold wave along its whole arc (it runs along the floor, so half walls stop it too): circles of radius ICE.wave.size spread from tip to tip, matching the drawing.
function waveHit(f){const r=f.c.size,p=f.m.position,a=f.m.rotation.y,fx=Math.sin(a),fz=Math.cos(a);
 for(let k=-3;k<=3;k++){const u=k/3*(WAVEW-r),b=2.4-Math.sqrt(2.4*2.4-u*u),q=V(p.x+fz*u-fx*b,0,p.z-fx*u-fz*b); // b: how far the arc trails behind its front at u
  if(inGround(q)||E.some(e=>!e.dead&&Math.hypot(q.x-e.g.position.x,q.z-e.g.position.z)<r+e.cr))return true}
 return false}
// Basic attack (costs mana): flies to the cursor (up to its range) and explodes there, or on the first enemy or pillar it touches.
const iceCost=()=>P.mmp*ICE.ball.mp;
function iceAttack(){P.mp=Math.max(0,P.mp-iceCost());const c=ICE.ball,t=aimFar(c.rng),d=Math.max(1,Math.hypot(t.x-P.p.x,t.z-P.p.z)),a=P.g.rotation.y,m=iceMesh(P.p.x,1.4,P.p.z);S.add(m);
 IBL.push({m,v:V(Math.sin(a)*c.sp,0,Math.cos(a)*c.sp),life:d/c.sp,d:atkDmg()*c.dm,ow:P});SFX.iceshot()}
function iceBoom(f){const c=ICE.ball,{x,z}=f.m.position;ring(x,z,c.r,0x80d8ff);V_('iceboom',x,z,c.r);burst(V(x,0,z),0xb8f0ff,10);SFX.iceboom();
 eachE(x,z,c.r,e=>{const crit=Math.random()<CHARACTER.crit;basicHurt(e,f.d*rnd(.85,1.15)*(crit?CHARACTER.critMult:1),crit);iceStack(e);knock(e,V(x,0,z),.5)},true)}
// Cold wave shot: flies its full range toward the cursor; on impact damages and roots an area, and the chill starts when the root ends.
function waveShot(d,c){aimCur(.3);P.sw=.3;const a=P.g.rotation.y,m=waveMesh(P.p.x,1.4,P.p.z);m.rotation.y=a;S.add(m);
 IBL.push({m,v:V(Math.sin(a)*c.sp,0,Math.cos(a)*c.sp),life:c.rng/c.sp,d,c,ow:P,wave:1,src:'s0'});SFX.coldwave()}
function waveBoom(f){const c=f.c,{x,z}=f.m.position;ring(x,z,c.r,0x80d8ff);V_('coldburst',x,z,c.r);burst(V(x,0,z),0xb8f0ff,14);SFX.coldhit();
 eachE(x,z,c.r,e=>{hurt(e,f.d*rnd(.95,1.05),false);
  if(!e.dead&&!e.t.crate){e.root=Math.max(e.root||0,c.root*TS);e.chillIn=e.root;burst(e.g.position,0xb8f0ff,6)}},true)} // chillIn reads root back: halved in the arena
// Chill (no damage) around the caster: played on entering and on leaving the ice cube.
function iceNova(){const{x,z}=P.p,r=nv(ICE.cube,2).r;ring(x,z,r,0x80d8ff);V_('icenova',x,z,r);burst(P.p,0xb8f0ff,16);SFX.iceboom();
 eachE(x,z,r,e=>{chillE(e)},true)}
function iceSkill(i){const p=P.p,D=c=>abilityDmg(c.damage,c.ap)*skillDmgMult();
 if(i==0){const c=nv(ICE.wave,0);IWQ.push({n:c.strikes,t:0,d:D(c),c,ow:P})} // the shots leave from iceTick
 if(i==1){const c=nv(ICE.blizzard,1),{x,z}=aimPoint(c.def,c.rng),dur=c.dur*TS;
  IZN.push({x,z,r:c.r,t:dur,iv:c.tick*TS,nx:c.tick*TS,n:Math.round(c.dur/c.tick),d:D(c)*c.tick,slow:c.slow,slowDur:c.slowDur,ow:P});V_('blizzard',x,z,c.r,dur)}
 // The cube pins the caster: no moving, attacking, casting, dashing or items; it takes no damage and can't be targeted.
 if(i==2){P.cube=nv(ICE.cube,2).dur*TS;P.cubeIn=0;P.dash=0;P.dest=null;P.cast=null;P.aimT=0;pop(p,lk('float.ice_cube'),'#a0e8ff');iceNova();const m=Math.min(P.mmp-P.mp,P.mmp*ICE.cube.mana);if(m>0){P.mp+=m;pop(p,lk('float.plus_mana',[Math.round(m)]),'#7fb0ff')}}}
// Called from updPlayer while the cube is up.
function cubeTick(dt){P.cube-=dt;P.cubeIn+=dt;if(P.cube<=0)cubeEnd()}
// Leaving the cube, when it runs out or when the caster presses the skill again (after ICE.cube.min). The cooldown keeps running.
function cubeEnd(){P.cube=0;iceNova()}
function cubeCancel(){if(P.cubeIn>=ICE.cube.min*TS)cubeEnd()}
function iceTick(dt){
 // Pending cold wave shots, each aimed at the cursor at that moment; going down or into the cube cancels the rest.
 for(let i=IWQ.length-1;i>=0;i--){const q=IWQ[i];withPS(q.ow,'s0',()=>{if(P.down||P.gone||P.cube>0||P.pvpE&&(P.pvpE._st>0||P.pvpE._fear>0)){q.n=0;return}q.t-=dt;if(q.t<=0){q.n--;q.t+=q.c.every*TS;waveShot(q.d,q.c)}});if(q.n<=0)IWQ.splice(i,1)}
 for(let i=IBL.length-1;i>=0;i--){const f=IBL[i];withPS(f.ow,f.src,()=>{const p=f.m.position,n=Math.max(1,Math.ceil(f.v.length()*dt/.4)),step=Math.min(dt,Math.max(0,f.life))/n;let hit=false;
  for(let s=0;s<n&&!hit;s++){p.addScaledVector(f.v,step);hit=f.wave?waveHit(f):inPillar(p)||E.some(e=>!e.dead&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<ICE.ball.size+e.cr)}
  f.life-=dt;if(hit||f.life<=0){(f.wave?waveBoom:iceBoom)(f);kill(f.m);IBL.splice(i,1)}})}
 for(let i=IZN.length-1;i>=0;i--){const z=IZN[i];withPS(z.ow,'s1',()=>{z.t-=dt;z.nx-=dt;
  for(const e of E)if(!e.dead&&!e.t.crate&&inFire(z,e)){e.slowB=z.slowDur*TS;e.slowBk=z.slow;chillE(e)}
  while(z.nx<=1e-6&&z.n>0){z.n--;z.nx+=z.iv;for(const e of E)if(!e.dead&&inFire(z,e))quietHit(()=>hurt(e,z.d,false))}
  if(z.n<=0&&z.t<=0)IZN.splice(i,1)})}}

// --- Visuals (host and guests) ---
const iceShellMat=new THREE.MeshLambertMaterial({color:0xbfeeff,emissive:0x1c4a6a,transparent:true,opacity:.42,depthWrite:false});
// Blizzard area, replayed by guests from the 'blizzard' effect.
function blizzardFx(x,z,r,dur){IFZ.push({m:marker(x,z,r,.25,0x90d8ff,.8,.18),x,z,r,t:dur,acc:0})}
// Translucent block around a frozen enemy (w wide, h tall) or a cubed player.
function iceShell(key,p,w,h,seen){let m=ISH.get(key);if(!m){m=mesh(geo('Box',1,1,1),0,0,0,0,iceShellMat);m.rotation.y=rnd(0,1.5);S.add(m);ISH.set(key,m)}
 m.scale.set(w,h,w);m.position.set(p.x,h/2,p.z);seen.add(key)}
function iceFxTick(dt){
 for(let i=IFZ.length-1;i>=0;i--){const f=IFZ[i];f.t-=dt;f.acc+=dt/TS*34;
  while(f.acc>=1){f.acc--;const a=rnd(0,PI*2),d=f.r*Math.sqrt(Math.random()),x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d;
   RAIN.add(particle(x,8,z,0xc8f4ff,{vy:-22}));if(Math.random()<.35){BITS.add(particle(x,5,z,Math.random()<.5?0xb8f0ff:0x70c0f0,{vy:-8/TS,size:rnd(.18,.34),spin:6/TS}));glow(x,.3,z,0xd8f8ff,{size:.7,life:.25,alpha:.5})}}
  if(f.t<=0){kill(f.m);IFZ.splice(i,1)}}
 const seen=new Set();
 for(const pl of PL){const b=pl.fxb|0;if(pl.down||pl.gone)continue;
  if(b&FXB.cube)iceShell(pl,pl.p,2,3,seen);else if(b&FXB.froz)iceShell(pl,pl.p,1.7,1.4,seen)}
 for(const e of E)if(!e.dead&&!e.pvp&&(NET.role=='guest'?e.vst|0:enemyBits(e))&32)iceShell(e,e.g.position,e.cr*2.1,1.5*e.t.s,seen);
 for(const[key,m]of ISH)if(!seen.has(key)){kill(m);ISH.delete(key)}}
function iceReset(){for(const f of IBL)kill(f.m);for(const f of IFZ)kill(f.m);for(const m of ISH.values())kill(m);IBL.length=IWQ.length=IZN.length=IFZ.length=0;ISH.clear()}
classHooks({tick:iceTick,reset:iceReset});
defClass(10,{skill:iceSkill,pose:['shout','raise','raise'],early:i=>{if(i==2&&P.cube>0){if(!paused&&!P.down)cubeCancel();return true}}});
defDamage({out:(A,e)=>iceBonus(A,e)});
defStatus({fields:{chill:0,chillIn:0,slowB:0,iceT:0},holds:['slowB','chill','chillIn','iceT'],tick:iceStatus,
 slow:e=>Math.min(e.slowB>0?e.slowBk??ICE.blizzard.slow:1,e.chill>0?ICE.chill.slow:1),mul:iceStk});
defClass(10,{attack:iceAttack,attackCost:()=>iceCost(),busy:()=>P.cube>0,noDash:()=>P.cube>0});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(10,{tips:({ICE,ARENA_SETTINGS,D,sk})=>[
[tl('skill.cold_wave'),tl('skill.fires_projectiles_one_every_s_each',[ICE.wave.strikes,rt(ICE.wave.every),ICE.wave.rng,String(ICE.wave.r).replace('.',I18N.dec),nr(D(ICE.wave.damage,ICE.wave.ap)*sk),apTxt(ICE.wave.ap*sk),rt(ICE.wave.root),nr(ARENA_SETTINGS.controls*100),ICE.chill.dur,nr((1-ICE.chill.slow)*100)])],
[tl('skill.blizzard'),tl('skill.storm_at_the_cursor_max_with',[ICE.blizzard.rng,ICE.blizzard.r,rt(ICE.blizzard.dur),nr(D(ICE.blizzard.damage,ICE.blizzard.ap)*sk),apTxt(ICE.blizzard.ap*sk),nr((1-ICE.blizzard.slow)*100),ICE.chill.dur])],
[tl('skill.ice_cube'),tl('skill.for_s_you_are_invulnerable_and',[rt(ICE.cube.dur),rt(ICE.cube.min),ICE.cube.r,ICE.chill.dur,Math.round(ICE.cube.mana*100)])]]});
defClass(10,{basicTip:()=>tl('levelup.throws_a_slow_ice_ball_toward',[ICE.ball.rng,String(ICE.ball.r).replace('.',I18N.dec),nr(ICE.ball.slow*100),ICE.ball.stacks,ICE.ball.slowDur,nr(ICE.passive*100),String(ICE.ball.mp*100).replace('.',I18N.dec),String(+iceCost().toFixed(1)).replace('.',I18N.dec)])});
defClass(10,{atkMul:()=>ICE.ball.dm});
defClass(10,{weaponName:'levelup.ice_staff'});

// Aim preview: the wave is a line that keeps firing, the blizzard is a ground circle. Returns null for the cube.
function iceAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const wave = nv(ICE.wave, 0);
    return { line: wave.rng, wide: wave.size * 2, follow: (wave.strikes - 1) * wave.every, c: 0x90d8ff };
  }
  if (skillIndex === 1) {
    const blizzard = nv(ICE.blizzard, 1);
    return { def: blizzard.def, max: blizzard.rng, r: blizzard.r, c: 0x90d8ff };
  }
  return null;
}

// Glow of the third skill button while the ice cube is on.
function iceButtonGlow(skillIndex) {
  return skillIndex === 2 && P.cube > 0 ? '0 0 12px 3px #a0e8ff' : '';
}

defClass(10, {
  mesh: 15,
  aim: iceAimSpec,
  glow: iceButtonGlow,
  // The cube skill toggles, so holding its key must not re-cast it.
  noRepeat: (skillIndex) => skillIndex === 2,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(10,{passive:{ic:'❄️',n:tl('passive.frost'),d:()=>tl('passive.damage_to_chilled_enemies',[nr(ICE.passive*100)])}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(31,(L,s,f1)=>{
 if(P.cube>0)L.push({id:'cube',ic:'🧊',n:tl('skill.ice_cube'),v:'',t:P.cube,T:nv(ICE.cube,2).dur*TS,c:'#a0e8ff',tip:tl('buff.ice_cube_invulnerable_and_untargetable_you',[nr(ICE.cube.min),s(P.cube)])});});
