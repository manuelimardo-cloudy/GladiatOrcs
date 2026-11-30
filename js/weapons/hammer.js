// Two-handed hammer (weapon 8): electric stomp, mace blow and rupture, plus the stone wall rupture leaves behind.
// Times are in seconds (multiplied by TS when used); dm is a multiple of the weapon damage (DA).
// slow: fraction of speed enemies keep (.2 = 80% slow). Rupture hits half-width r on each side of the line.
const HAMMER={
 stomp:{r:3,stun:3,dm:2},
 mace:{arc:180,r:4,dm:3,slow:.2,dur:10},
 rupture:{len:12,r:2,dm:4,wall:3,from:1.2,thick:.45}};
// SWALLS: live walls (host/solo only), HWV: wall visuals (everyone).
const SWALLS=[],HWV=[];
function hammerSkill(i){const p=P.p,u=um(i),D=DA()*u*skillDmgMult();
 if(i==0){const c=HAMMER.stomp;ring(p.x,p.z,c.r,0xffe860);V_('stomp',p.x,p.z,c.r);
  eachE(p.x,p.z,c.r,e=>{if(!e.t.crate){e.stun=Math.max(e.stun||0,c.stun*TS);e.ap=0;burst(e.g.position,0xfff6a0,4)}hurt(e,D*c.dm*rnd(.95,1.05),false)},true)}
 if(i==1){const c=HAMMER.mace,a=P.g.rotation.y;P.sw=.3;V_('smash',p.x,p.z,a,c.r);
  for(const e of E){if(e.dead)continue;const dx=e.g.position.x-p.x,dz=e.g.position.z-p.z,q=Math.atan2(dx,dz)-a;
   if(Math.hypot(dx,dz)>=c.r+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
   e.slowH=Math.max(e.slowH||0,c.dur*TS);hurt(e,D*c.dm*rnd(.95,1.05),false);knock(e,p,1)}}
 if(i==2){const c=HAMMER.rupture,a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a),{x,z}=p;P.sw=.3;
  for(const e of E){if(e.dead)continue;const rx=e.g.position.x-x,rz=e.g.position.z-z,al=rx*sx+rz*sz;
   if(al>-.3&&al<c.len+e.cr&&Math.abs(rx*sz-rz*sx)<c.r+e.cr)hurt(e,D*c.dm*rnd(.95,1.05),false)}
  const wx=x+sx*c.from,wz=z+sz*c.from,len=c.len-c.from;
  SWALLS.push({x:wx,z:wz,sx,sz,len,t:c.wall*TS,ow:P,side:new Map()});V_('wall',wx,wz,sx,sz,len,c.wall*TS)}}
// Keeps one body on the side of the wall it was on: walking, dashing, leaping or blinking never crosses it.
function wallBlock(w,key,p,rad){const rx=p.x-w.x,rz=p.z-w.z,al=rx*w.sx+rz*w.sz,pp=rx*w.sz-rz*w.sx,gap=HAMMER.rupture.thick+rad,
  was=w.side.get(key),side=was||(pp<0?-1:1);
 if(al>-rad&&al<w.len+rad&&pp*side<gap){const push=side*gap-pp;p.x+=push*w.sz;p.z-=push*w.sx;w.side.set(key,side)}
 else w.side.set(key,pp<0?-1:1)}
// Runs after movement and collisions. Only the caster's enemies are blocked: monsters, and rival players in the arena.
function wallTick(dt){for(let i=SWALLS.length-1;i>=0;i--){const w=SWALLS[i];w.t-=dt;if(w.t<=0){SWALLS.splice(i,1);continue}
  for(const e of E)if(!e.pvp&&!e.dead&&!e.t.crate)wallBlock(w,e,e.g.position,e.cr);
  for(const pl of PL)if(!pl.down&&!pl.gone&&!(pl.cube>0)&&!ally(pl,w.ow))wallBlock(w,pl,pl.p,PCR)}}
// Row of stone slabs along the wall; it rises quickly and sinks just before it stops blocking.
function wallFx(x,z,sx,sz,len,dur){const g=new THREE.Group(),n=Math.ceil(len/.8),step=len/n;
 for(let i=0;i<n;i++){const d=(i+.5)*step,h=1.3+(i%3)*.3,m=B(.8,h,step+.1,i%2?0x8a8e98:0x6a6e76,x+sx*d,h/2,z+sz*d);m.rotation.y=Math.atan2(sx,sz);g.add(m)}
 g.scale.y=.05;S.add(g);HWV.push({g,t:dur,age:0})}
function wallFxTick(dt){for(let i=HWV.length-1;i>=0;i--){const w=HWV[i];w.t-=dt;w.age+=dt;
  if(w.t<=0){kill(w.g);HWV.splice(i,1);continue}w.g.scale.y=Math.max(.05,Math.min(1,w.age/.1,w.t/.15))}}
function hammerReset(){for(const w of HWV)kill(w.g);HWV.length=SWALLS.length=0}
