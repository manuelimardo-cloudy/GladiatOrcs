// Two-handed hammer (weapon 8): electric stomp, mace blow and rupture, plus the stone wall rupture leaves behind.
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// slow: fraction of speed enemies keep (.2 = 80% slow). Rupture hits half-width r on each side of the line.
// HAMMER is defined in balance_orcs.js.
// SWALLS: live walls (host/solo only), HWV: wall visuals (everyone).
const SWALLS=[],HWV=[];
// Passive: every stun the hammer lands on a rival orc is a permanent stack (pl.hmS, kept for the whole match) that adds mace damage.
const hammerStacks=pl=>pl.hmS||0;
const hammerBonus=(pl=P)=>hammerStacks(pl)*HAMMER.passive.damage;
// Mace damage before the skill damage multiplier. Shared with the tooltip.
const maceDmg=c=>abilityDmg(c.damage,c.ap)+hammerBonus();
// Extra move speed (fraction) left by a mace blow that threw nobody into a wall. Shared with movement and stats.
const maceMs=pl=>pl.maceT>0?nv(HAMMER.mace,1,pl).ms:0;
// Extra move speed (fraction) left by a rupture that shattered a shield. Shared with movement and stats.
const breakMs=pl=>pl.brkT>0?nv(HAMMER.rupture,2,pl).breakMs:0;
// Whether a hit on e would really land and e carries a shield to shatter (only rival orcs have shields).
const canBreak=e=>!!e.pl&&!e.dead&&!(ARENA.frz>0||e.pl.dash>0||e.pl.inv>0||e.pl.dv&&e.pl.dv.god)&&shieldOf(e.pl)>0;
// Stuns e for secs as the acting player. Crates and totems (crate flag) are immune; only rival orcs (pvp proxies) give stacks.
function hammerStun(e,secs,stacks=1){if(e.t.crate)return false;e.stun=Math.max(e.stun||0,secs*TS);e.dz=e.stun;e.ap=0;if(e.pvp)P.hmS=hammerStacks(P)+stacks;return true}
function hammerSkill(i){const p=P.p,D=c=>abilityDmg(c.damage,c.ap)*skillDmgMult();
 if(i==0){const c=nv(HAMMER.stomp,0);ring(p.x,p.z,c.r,0xffe860);V_('stomp',p.x,p.z,c.r);
  eachE(p.x,p.z,c.r,e=>{if(hammerStun(e,c.stun))burst(e.g.position,0xfff6a0,4);hurt(e,D(c)*rnd(.95,1.05),false)},true)}
 if(i==1){const c=nv(HAMMER.mace,1),a=P.g.rotation.y;P.sw=.3;V_('smash',p.x,p.z,a,c.r);
  let wall=false;
  for(const e of E){if(e.dead)continue;const dx=e.g.position.x-p.x,dz=e.g.position.z-p.z,q=Math.atan2(dx,dz)-a;
   if(Math.hypot(dx,dz)>=c.r+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
   e.slowH=Math.max(e.slowH||0,c.dur*TS);e.slowHk=c.slow;hurt(e,maceDmg(c)*skillDmgMult()*rnd(.95,1.05),false);
   if(kbShove(e,p,c.knockback,(ux,uz)=>hammerSlam(e,ux,uz,c.stunWall)))wall=true}
  // Decided on cast: kbShove already knows whether the push ends against something solid.
  if(!wall)P.maceT=c.msDur*TS}
 if(i==2){const c=nv(HAMMER.rupture,2),a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a),{x,z}=p;P.sw=.3;
  let orc=false,broke=false;
  const reach=groundReach(x,z,sx,sz,c.len); // the rupture runs along the floor: pillars and half walls cut it short
  for(const e of E){if(e.dead)continue;const rx=e.g.position.x-x,rz=e.g.position.z-z,al=rx*sx+rz*sz;
   if(!(al>-.3&&al<reach+e.cr&&Math.abs(rx*sz-rz*sx)<c.r+e.cr))continue;
   const br=canBreak(e);if(br){withP(e.pl,breakShields);broke=true} // before the damage, so all of it reaches health
   hammerStun(e,c.stun,br?c.breakStacks:1);
   const b=P.dd||0;hurt(e,D(c)*rnd(.95,1.05),false);if(e.pl&&(P.dd||0)>b)orc=true}
  // Only a rival orc that actually took damage counts (not monsters, totems, skeletons or a dodged hit). Once per cast.
  if(orc){P.st=Math.min(P.sm,P.st+1);P.rupT=c.msDur*TS;pop(p,lk('float.momentum'),'#c8b890')}
  if(broke)P.brkT=c.breakMsDur*TS;
  const wx=x+sx*c.from,wz=z+sz*c.from,len=reach-c.from;
  if(len>.5)SWALLS.push({x:wx,z:wz,sx,sz,len,thick:c.thick,t:c.wall*TS,ow:P,side:new Map()}),V_('wall',wx,wz,sx,sz,len,c.wall*TS)}}
// The mace blow threw e into a wall: long stun, with its own sound and crash so it can't be mistaken.
function hammerSlam(e,ux,uz,secs){hammerStun(e,secs);
 const a=[e.pvp?1:0,e.pvp?PL.indexOf(e.pl):e.id,r2(ux),r2(uz)];slamFx(...a);emit('slam',a);
 SFX.wallslam();pop(e.g.position,lk('float.crack'),'#ffe040');burst(e.g.position,0xfff6a0,10)}
// Whether moving from (ox,oz) to p runs into the rupture wall w.
function crossesWall(w,ox,oz,p,rad){const al=(p.x-w.x)*w.sx+(p.z-w.z)*w.sz;if(al<=-rad||al>=w.len+rad)return false;
 const a=(ox-w.x)*w.sz-(oz-w.z)*w.sx,b=(p.x-w.x)*w.sz-(p.z-w.z)*w.sx;
 return a*b<0||Math.abs(b)<w.thick+rad&&Math.abs(b)<Math.abs(a)}
// Keeps one body on the side of the wall it was on: walking, dashing, leaping or blinking never crosses it.
function wallBlock(w,key,p,rad){const rx=p.x-w.x,rz=p.z-w.z,al=rx*w.sx+rz*w.sz,pp=rx*w.sz-rz*w.sx,gap=w.thick+rad,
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
// HUD (left edge, like the Windblade's): passive stacks and the extra mace damage (own or watched player). Arena only: stacks need rival orcs.
function hammerHud(){const box=$('hmhud'),on=P.w==8&&ARENA.on&&!P.down;css(box,'display',on?'':'none');if(!on)return;
 txt(box.querySelector('b'),'🔨 ×'+hammerStacks(P));
 txt(box.querySelector('span'),tl('hud.mace_bonus',[dec(hammerBonus()*skillDmgMult())]))}
// Falling and new arena rounds keep the passive stacks (a new match builds new players).
function hammerEnd(pl){pl.rupT=pl.maceT=pl.brkT=0}
function hammerReset(){kbReset();for(const w of HWV)kill(w.g);HWV.length=SWALLS.length=0}
