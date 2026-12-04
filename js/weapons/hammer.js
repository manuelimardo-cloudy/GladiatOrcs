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
// --- Rupture wall visuals: jagged rock slabs with molten seams that burst out of the ground in a wave from the caster,
// tremble when the wall is about to expire and sink back into the earth, fully buried the moment it stops blocking.
// Times in real seconds. RWALL.warn: trembling starts this long before the end; RWALL.sink: the final descent.
const RWALL={seg:.8,rise:.18,stagger:.022,warn:.9,sink:.45,variants:6};
const RWALL_STONE=[0x7a7266,0x625c54,0x8a8174,0x514c45];
// Irregular tapered prism: n-sided rings jittered by hash, flat shaded, with a slanted broken top ending in a point.
function rockGeo(seed,n,rx,rz,h,lean){let k=0;const j=(a,b)=>a+hsh(seed,++k)*(b-a),rings=[];
 for(const[u,w]of[[0,1.08],[.38,.92],[.72,.82],[1,.5]]){const r=[];for(let i=0;i<n;i++){const a=(i+j(-.22,.22))/n*PI*2,q=w*j(.82,1.12);
   r.push([Math.cos(a)*rx*q+lean*u,h*u+(u?j(-.09,.09)*h*(u<1?1:1.6):-.15),Math.sin(a)*rz*q])}rings.push(r)}
 const pos=[],tri=(a,b,c)=>pos.push(...a,...b,...c),tip=[lean*1.15+j(-.5,.5)*rx,h*j(1.1,1.28),j(-.4,.4)*rz];
 for(let l=0;l<rings.length-1;l++)for(let i=0;i<n;i++){const m=(i+1)%n,a=rings[l][i],b=rings[l][m],c=rings[l+1][m],d=rings[l+1][i];tri(a,c,b);tri(a,d,c)}
 for(let i=0;i<n;i++)tri(rings[3][i],tip,rings[3][(i+1)%n]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
// One slab of the wall (local +z runs along the wall): main rock, side shards, rubble at the foot and glowing seams.
// Baked once per variant into a lit and an unlit mesh; "top" is how deep it has to go to disappear.
function rwallVariant(v){return memo('rwall'+v,()=>{let k=0;const d=(a,b)=>a+hsh(977+v*31,++k)*(b-a),lit=[],glowing=[],tmp=[];
 const put=(list,g,c,x,y,z,rx=0,ry=0,rz=0,sc)=>{const m=mesh(g,c,x,y,z);m.rotation.set(rx,ry,rz);if(sc)m.scale.set(...sc);m.updateMatrix();list.push([m,m.matrix])};
 const rock=(c,n,rx,rz,h,lean,x,y,z,ax,ay,az)=>{const g=rockGeo(v*113+(++k),n,rx,rz,h,lean);tmp.push(g);put(lit,g,c,x,y,z,ax,ay,az)};
 const h=[1.65,1.3,1.85,1.45,1.7,1.2][v];
 rock(RWALL_STONE[v%4],6,.36,.5,h,d(-.07,.07),0,0,0,d(-.07,.07),d(-.25,.25),d(-.05,.05));
 for(const side of[-1,1]){rock(RWALL_STONE[(v+(side>0?1:2))%4],5,.19,.27,h*d(.42,.68),side*.08,side*.27,0,side*d(.12,.34),d(-.12,.12),d(0,3),-side*d(.1,.22));
  for(let i=0;i<2;i++)put(lit,geo('Dodecahedron',1,0),RWALL_STONE[(v+i)%4],side*d(.36,.55),.05,d(-.42,.42),d(0,3),d(0,3),d(0,3),[d(.1,.19),d(.07,.13),d(.1,.19)]);
  // Molten seam zigzagging up the face, plus embers pooled where the slab broke the ground.
  let y=.06,z=d(-.2,.2);for(let i=0;i<3;i++){const len=h*d(.16,.24),tilt=(i%2?-1:1)*d(.35,.75),x=side*(.37-i*.035);
   put(glowing,geo('Box',1,1,1),i?0xff8a20:0xffc050,x,y+Math.cos(tilt)*len/2,z+Math.sin(tilt)*len/2,tilt,0,side*.09,[.035,len*1.08,.065-i*.016]);
   y+=Math.cos(tilt)*len;z+=Math.sin(tilt)*len}
  put(glowing,geo('Box',1,1,1),0xd85a10,side*.4,.045,d(-.15,.15),0,d(-.3,.3),0,[.09,.03,d(.35,.6)])}
 const shade=(p,n,c)=>c.multiplyScalar((.62+.5*Math.min(1,Math.max(0,p.y)/1.5))*(.92+hsh(p.x*53|0,(p.y*37+p.z*71)|0)*.16));
 const out={lit:merge(lit,shade),glow:merge(glowing),top:0};for(const g of tmp)g.dispose();
 out.lit.computeBoundingBox();out.top=out.lit.boundingBox.max.y+.2;return out})}
function wallFx(x,z,sx,sz,len,dur){const g=new THREE.Group(),n=Math.max(1,Math.ceil(len/RWALL.seg)),step=len/n,ang=Math.atan2(sx,sz),parts=[];
 g.position.set(x,0,z);g.rotation.y=ang;
 for(let i=0;i<n;i++){const v=(i*5+(Math.abs(Math.round(x*7+z*13))%RWALL.variants))%RWALL.variants,q=rwallVariant(v),o=new THREE.Group(),d=(i+.5)*step,flip=hsh(i,v+3)<.5?PI:0;
  o.add(casts(new THREE.Mesh(q.lit,VL)),new THREE.Mesh(q.glow,VB));o.rotation.y=flip;o.scale.set(1,.9+hsh(i,v)*.2,Math.min(1.1,step/RWALL.seg*1.04));
  o.position.set(0,-q.top*1.2,d);g.add(o);parts.push({o,d,top:q.top*1.1,x:x+sx*d,z:z+sz*d,up:false})}
 for(let d=.6;d<len+.5;d+=1.7){const k=Math.min(d,len-.3);decal('crack',x+sx*k,z+sz*k,1.15,0x1c140c,{life:dur/TS+.5,alpha:.7})}
 S.add(g);HWV.push({g,parts,t:dur,age:0,sinking:false})}
// Dust and pebbles kicked up where a slab breaks or re-enters the ground.
function rwallDust(p,n){smoke(p.x+rnd(-.2,.2),.3,p.z+rnd(-.2,.2),0xa89470,{size:rnd(.9,1.3),life:rnd(.45,.7),alpha:.55});chunks(p.x,.25,p.z,RWALL_STONE,n,3.2,.07)}
function wallFxTick(dtGame){const dt=dtGame/TS;for(let i=HWV.length-1;i>=0;i--){const w=HWV[i];w.t-=dtGame;w.age+=dtGame;
  if(w.t<=0){kill(w.g);HWV.splice(i,1);continue}
  const age=w.age/TS,left=w.t/TS,warn=Math.max(0,Math.min(1,1-(left-RWALL.sink)/(RWALL.warn-RWALL.sink))),down=Math.max(0,1-left/RWALL.sink);
  const startSink=down>0&&!w.sinking;if(startSink)w.sinking=true;
  w.parts.forEach((p,j)=>{const u=Math.max(0,Math.min(1,(age-j*RWALL.stagger)/RWALL.rise)),e=u-1,rise=1+2.4*e*e*e+1.4*e*e; // overshoots, then settles
   if(u>0&&!p.up){p.up=true;rwallDust(p,2);spray(p.x,.2,p.z,0xffa030,3,5,{lo:.5,hi:1.2,life:.35})}
   const shake=left<RWALL.warn?.35+.65*warn:0,wob=age*TS*118+j*2.3;
   p.o.position.set(Math.sin(wob)*.07*shake,-p.top*(1-rise)-p.top*down*down,p.d+Math.sin(wob*1.37+1)*.04*shake);
   p.o.rotation.x=Math.sin(wob*.83+j)*.035*shake;p.o.rotation.z=Math.sin(wob*1.13)*.06*shake;
   if(startSink)rwallDust(p,1);
   else if(shake&&often(5*shake,dt)){chunks(p.x,.15,p.z,RWALL_STONE,1,2,.06);glow(p.x+rnd(-.3,.3),rnd(.2,1),p.z+rnd(-.3,.3),0xffa030,{vy:rnd(.6,1.6),size:rnd(.18,.34),life:.45})}})}}
// HUD (left edge, like the Windblade's): passive stacks and the extra mace damage (own or watched player). Arena only: stacks need rival orcs.
function hammerHud(){const box=$('hmhud'),on=P.w==8&&ARENA.on&&!P.down;css(box,'display',on?'':'none');if(!on)return;
 txt(box.querySelector('b'),'🔨 ×'+hammerStacks(P));
 txt(box.querySelector('span'),tl('hud.mace_bonus',[dec(hammerBonus()*skillDmgMult())]))}
// Falling and new arena rounds keep the passive stacks (a new match builds new players).
function hammerEnd(pl){pl.rupT=pl.maceT=pl.brkT=0}
function hammerReset(){kbReset();for(const w of HWV)kill(w.g);HWV.length=SWALLS.length=0}
classHooks({end:hammerEnd,reset:hammerReset});
defClass(8,{skill:hammerSkill,pose:['shout','raise','raise']});
defSpeed(pl=>(pl.rupT>0?1+nv(HAMMER.rupture,2).ms:1)*(1+maceMs(pl))*(1+breakMs(pl)));
defStatus({fields:{slowH:0},timers:['slowH'],holds:['slowH'],override:true,slow:e=>e.slowH>0?e.slowHk??HAMMER.mace.slow:null});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(8,{tips:({HAMMER,ARENA_SETTINGS,L,D,sk,f})=>[
[tl('skill.electric_stomp'),tl('skill.stuns_enemies_in_radius_around_you',[rt(HAMMER.stomp.stun),HAMMER.stomp.r,nr(D(HAMMER.stomp.damage,HAMMER.stomp.ap)*sk),apTxt(HAMMER.stomp.ap*sk),nr(ARENA_SETTINGS.controls*100)])],
[tl('skill.mace_strike'),tl('skill.strikes_in_toward_the_cursor_range',[HAMMER.mace.arc,HAMMER.mace.r,nr(maceDmg(HAMMER.mace)*sk),apTxt(HAMMER.mace.ap*sk),nr((1-HAMMER.mace.slow)*100),rt(HAMMER.mace.dur),HAMMER.mace.knockback,rt(HAMMER.mace.stunWall),nr(ARENA_SETTINGS.controls*100),dec(HAMMER.passive.damage*sk),dec(hammerBonus()*sk),nr(HAMMER.mace.ms*100),rt(HAMMER.mace.msDur)])],
[tl('skill.rupture'),tl('skill.strikes_in_a_straight_line_toward',[L(HAMMER.rupture.len),HAMMER.rupture.r,nr(D(HAMMER.rupture.damage,HAMMER.rupture.ap)*sk),apTxt(HAMMER.rupture.ap*sk),f(HAMMER.rupture.from),rt(HAMMER.rupture.wall),rt(HAMMER.rupture.stun),nr(HAMMER.rupture.ms*100),rt(HAMMER.rupture.msDur),HAMMER.rupture.breakStacks,nr(HAMMER.rupture.breakMs*100),rt(HAMMER.rupture.breakMsDur)])]]});
defClass(8,{weaponName:'levelup.two_handed_hammer'});

// Aim preview: the mace is a cone, the rupture is a wide line. Returns null for the first skill.
function hammerAimSpec(skillIndex) {
  if (skillIndex === 1) {
    const mace = nv(HAMMER.mace, 1);
    return { cone: mace.arc, r: mace.r, c: 0xffb050 };
  }
  if (skillIndex === 2) {
    const rupture = nv(HAMMER.rupture, 2);
    return { line: rupture.len, wide: rupture.r * 2, c: 0xc8b890 };
  }
  return null;
}

defClass(8, {
  mesh: 13,
  look: { hair: 1 },
  aim: hammerAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(8,{passive:{ic:'🔨',n:tl('passive.bonebreaker'),d:()=>{const k=skillDmgMult();return tl('passive.each_stun_on_a_rival_orc',[dec(HAMMER.passive.damage*k),hammerStacks(P),dec(hammerBonus()*k),HAMMER.rupture.breakStacks])},st:p=>hammerStacks(p)?{v:'×'+hammerStacks(p),f:1}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(23,(L,s,f1)=>{
 if(P.maceT>0){const c=nv(HAMMER.mace,1),v=nr(maceMs(P)*100);L.push({id:'mace',ic:'🔨',n:tl('buff.mace_momentum'),v:'+'+v+'%',t:P.maceT,T:c.msDur*TS,c:'#ffb050',tip:tl('buff.mace_momentum_movement_speed_remaining_s',[v,s(P.maceT)])})}
 if(P.brkT>0){const c=nv(HAMMER.rupture,2),v=nr(breakMs(P)*100);L.push({id:'brk',ic:'💥',n:tl('buff.shield_breaker'),v:'+'+v+'%',t:P.brkT,T:c.breakMsDur*TS,c:'#ffe040',tip:tl('buff.shield_breaker_movement_speed_remaining_s',[v,s(P.brkT)])})}
 if(P.rupT>0){const c=nv(HAMMER.rupture,2);L.push({id:'rup',ic:'🔨',n:tl('buff.rupture_momentum'),v:'+'+nr(c.ms*100)+'%',t:P.rupT,T:c.msDur*TS,c:'#c8b890',tip:tl('buff.rupture_momentum_movement_speed_remaining_s',[nr(c.ms*100),s(P.rupT)])})}});
