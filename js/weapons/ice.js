// Ice mage staff (weapon 10): exploding ice ball, ice cone, blizzard and ice cube.
// Times are in seconds (multiplied by TS when used); dm is a multiple of the weapon damage (DA).
// slow: fraction of speed enemies keep (.2 = 80% slow). passive: extra damage the ice mage deals to chilled enemies.
const ICE={passive:.15,
 chill:{dur:8,slow:.8},
 ball:{r:2.5,size:.42,sp:9,rng:12,dm:1}, // sp: half of a regular arrow (18)
 cone:{arc:80,r:4,dm:1.9,root:1.8},
 blizzard:{r:3,def:6,rng:12,dur:7,dm:1.8,tick:.5,slow:.2,slowDur:.2}, // dm: per second
 cube:{dur:4,r:3,dm:1.3}};
// IBL: ice balls in flight, IZN: blizzards (host/solo only). IFZ: blizzard visuals, ISH: ice shells (everyone).
const IBL=[],IZN=[],IFZ=[],ISH=new Map();
// Damage bonus of the passive for attacker pl against enemy e.
const iceBonus=(pl,e)=>pl.w==10&&e.chill>0?1+ICE.passive:1;
function chillE(e){if(!e.t.crate)e.chill=ICE.chill.dur*TS}
// Enemy chill timers. chillIn: time left frozen by the cone; the chill starts when it runs out.
function iceStatus(e,dt){if(e.chill>0)e.chill-=dt;if(e.slowB>0)e.slowB-=dt;if(e.chillIn>0){e.chillIn-=dt;if(e.chillIn<=0)chillE(e)}}
const iceMesh=(x,y,z)=>mesh(geo('Icosahedron',ICE.ball.size,0),0,x,y,z,M(0xb8f0ff,0x2a7ab0));
// Basic attack: flies to the cursor (up to its range) and explodes there, or on the first enemy or pillar it touches.
function iceAttack(){const c=ICE.ball,t=aimPoint(c.rng,c.rng),d=Math.max(1,Math.hypot(t.x-P.p.x,t.z-P.p.z)),a=P.g.rotation.y,m=iceMesh(P.p.x,1.4,P.p.z);S.add(m);
 IBL.push({m,v:V(Math.sin(a)*c.sp,0,Math.cos(a)*c.sp),life:d/c.sp,d:atkDmg()*c.dm,ow:P});SFX.iceshot()}
function iceBoom(f){const c=ICE.ball,{x,z}=f.m.position;ring(x,z,c.r,0x80d8ff);V_('iceboom',x,z,c.r);burst(V(x,0,z),0xb8f0ff,10);SFX.iceboom();
 eachE(x,z,c.r,e=>{const crit=Math.random()<.18;hurt(e,f.d*rnd(.85,1.15)*(crit?2:1),crit);knock(e,V(x,0,z),.5)},true)}
// Damage and chill around the caster: played on entering and on leaving the ice cube.
function iceNova(d){const{x,z}=P.p,r=ICE.cube.r;ring(x,z,r,0x80d8ff);V_('icenova',x,z,r);burst(P.p,0xb8f0ff,16);SFX.iceboom();
 eachE(x,z,r,e=>{hurt(e,d*rnd(.95,1.05),false);chillE(e)},true)}
function iceSkill(i){const p=P.p,D=DA()*um(i)*skillDmgMult();
 if(i==0){const c=ICE.cone,a=P.g.rotation.y;P.sw=.3;V_('icecone',p.x,p.z,a,c.r,c.arc);
  for(const e of E){if(e.dead)continue;const dx=e.g.position.x-p.x,dz=e.g.position.z-p.z,q=Math.atan2(dx,dz)-a;
   if(Math.hypot(dx,dz)>=c.r+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
   hurt(e,D*c.dm*rnd(.95,1.05),false);
   if(!e.dead&&!e.t.crate){e.root=Math.max(e.root||0,c.root*TS);e.chillIn=e.root;burst(e.g.position,0xb8f0ff,6)}}} // chillIn reads root back: halved in the arena
 if(i==1){const c=ICE.blizzard,{x,z}=aimPoint(c.def,c.rng),dur=c.dur*TS;
  IZN.push({x,z,r:c.r,t:dur,iv:c.tick*TS,nx:c.tick*TS,n:Math.round(c.dur/c.tick),d:D*c.dm*c.tick,ow:P});V_('blizzard',x,z,c.r,dur)}
 // The cube pins the caster: no moving, attacking, casting, dashing or items; it takes no damage and can't be targeted.
 if(i==2){P.cube=ICE.cube.dur*TS;P.cubeD=D*ICE.cube.dm;P.dash=0;P.dest=null;P.cast=null;P.aimT=0;pop(p,'¡Cubo de hielo!','#a0e8ff');iceNova(P.cubeD)}}
// Called from updPlayer while the cube is up.
function cubeTick(dt){P.cube-=dt;if(P.cube<=0){P.cube=0;iceNova(P.cubeD)}}
function iceTick(dt){
 for(let i=IBL.length-1;i>=0;i--){const f=IBL[i];withP(f.ow,()=>{const p=f.m.position,n=Math.max(1,Math.ceil(f.v.length()*dt/.4)),step=Math.min(dt,Math.max(0,f.life))/n;let hit=false;
  for(let s=0;s<n&&!hit;s++){p.addScaledVector(f.v,step);hit=inPillar(p)||E.some(e=>!e.dead&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<ICE.ball.size+e.cr)}
  f.life-=dt;if(hit||f.life<=0){iceBoom(f);kill(f.m);IBL.splice(i,1)}})}
 for(let i=IZN.length-1;i>=0;i--){const z=IZN[i];withPS(z.ow,'s1',()=>{const c=ICE.blizzard;z.t-=dt;z.nx-=dt;
  for(const e of E)if(!e.dead&&!e.t.crate&&inFire(z,e)){e.slowB=c.slowDur*TS;chillE(e)}
  while(z.nx<=1e-6&&z.n>0){z.n--;z.nx+=z.iv;for(const e of E)if(!e.dead&&inFire(z,e))hurt(e,z.d,false)}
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
function iceReset(){for(const f of IBL)kill(f.m);for(const f of IFZ)kill(f.m);for(const m of ISH.values())kill(m);IBL.length=IZN.length=IFZ.length=0;ISH.clear()}
