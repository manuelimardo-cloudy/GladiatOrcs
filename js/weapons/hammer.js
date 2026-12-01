// Two-handed hammer (weapon 8): electric stomp, mace blow and rupture, plus the stone wall rupture leaves behind.
// Times are in seconds (multiplied by TS when used); dm multiplies the ability base (habDmg: CLASES "base hab" + AP).
// slow: fraction of speed enemies keep (.2 = 80% slow). Rupture hits half-width r on each side of the line.
// HAMMER is defined in balance.js.
// SWALLS: live walls (host/solo only), HWV: wall visuals (everyone).
const SWALLS=[],HWV=[];
function hammerSkill(i){const p=P.p,u=um(i),D=habDmg()*u*skillDmgMult();
 if(i==0){const c=HAMMER.stomp;ring(p.x,p.z,c.r,0xffe860);V_('stomp',p.x,p.z,c.r);
  eachE(p.x,p.z,c.r,e=>{if(!e.t.crate){e.stun=Math.max(e.stun||0,c.stun*TS);e.ap=0;burst(e.g.position,0xfff6a0,4)}hurt(e,D*c.dm*rnd(.95,1.05),false)},true)}
 if(i==1){const c=HAMMER.mace,a=P.g.rotation.y;P.sw=.3;V_('smash',p.x,p.z,a,c.r);
  for(const e of E){if(e.dead)continue;const dx=e.g.position.x-p.x,dz=e.g.position.z-p.z,q=Math.atan2(dx,dz)-a;
   if(Math.hypot(dx,dz)>=c.r+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
   e.slowH=Math.max(e.slowH||0,c.dur*TS);hurt(e,D*c.dm*rnd(.95,1.05),false);
   if(maceShove(e,p,c.empuje)&&!e.dead){e.stun=Math.max(e.stun||0,c.stunPared*TS);e.ap=0;burst(e.g.position,0xfff6a0,6)}}}
 if(i==2){const c=HAMMER.rupture,a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a),{x,z}=p;P.sw=.3;
  let orc=false;
  const reach=groundReach(x,z,sx,sz,c.len); // the rupture runs along the floor: pillars and half walls cut it short
  for(const e of E){if(e.dead)continue;const rx=e.g.position.x-x,rz=e.g.position.z-z,al=rx*sx+rz*sz;
   if(!(al>-.3&&al<reach+e.cr&&Math.abs(rx*sz-rz*sx)<c.r+e.cr))continue;
   if(!e.t.crate){e.stun=Math.max(e.stun||0,c.stun*TS);e.ap=0}
   const b=P.dd||0;hurt(e,D*c.dm*rnd(.95,1.05),false);if(e.pl&&(P.dd||0)>b)orc=true}
  // Only a rival orc that actually took damage counts (not monsters, totems, skeletons or a dodged hit). Once per cast.
  if(orc){P.st=Math.min(P.sm,P.st+1);P.rupT=c.msDur*TS;pop(p,'¡Impulso!','#c8b890')}
  const wx=x+sx*c.from,wz=z+sz*c.from,len=reach-c.from;
  if(len>.5)SWALLS.push({x:wx,z:wz,sx,sz,len,t:c.wall*TS,ow:P,side:new Map()}),V_('wall',wx,wz,sx,sz,len,c.wall*TS)}}
// Knockback of the mace blow, in short steps so it can't jump over an obstacle. Returns true if a wall stopped it:
// map walls, pillars, the edge of the arena or a rupture wall that blocks this enemy. Like knock(), heavier enemies move less.
function maceShove(e,f,d){if(e.t.crate||!(d>0))return false;d/=Math.sqrt(e.ms||1);
 const p=e.g.position,dx=p.x-f.x,dz=p.z-f.z,l=Math.hypot(dx,dz);if(!l)return false;
 const n=Math.ceil(d/.2),mx=dx/l*d/n,mz=dz/l*d/n,lim=ARENA.on?ARENA.R-e.cr:AR-.6;
 for(let i=0;i<n;i++){const ox=p.x,oz=p.z,q={x:ox+mx,z:oz+mz};
  pushOut(nWL(q.x,q.z),q,e.cr);pushOut(nOB(q.x,q.z),q,e.cr);
  // An obstacle only counts if it pushed back against the movement (a body already touching it can be shoved away).
  if((q.x-ox-mx)*mx+(q.z-oz-mz)*mz<-1e-6){p.x=q.x;p.z=q.z;return true}
  p.x=ox+mx;p.z=oz+mz;
  const r=Math.hypot(p.x,p.z);if(r>lim&&r>Math.hypot(ox,oz)){p.x*=lim/r;p.z*=lim/r;return true}
  if(SWALLS.some(w=>!(e.pl&&ally(e.pl,w.ow))&&crossesWall(w,ox,oz,p,e.cr))){p.x=ox;p.z=oz;return true}}
 return false}
// Whether moving from (ox,oz) to p runs into the rupture wall w.
function crossesWall(w,ox,oz,p,rad){const al=(p.x-w.x)*w.sx+(p.z-w.z)*w.sz;if(al<=-rad||al>=w.len+rad)return false;
 const a=(ox-w.x)*w.sz-(oz-w.z)*w.sx,b=(p.x-w.x)*w.sz-(p.z-w.z)*w.sx;
 return a*b<0||Math.abs(b)<HAMMER.rupture.thick+rad&&Math.abs(b)<Math.abs(a)}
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
function hammerEnd(pl){pl.rupT=0}
function hammerReset(){for(const w of HWV)kill(w.g);HWV.length=SWALLS.length=0}
