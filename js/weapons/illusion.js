// Illusion orb (weapon 13): delayed thin cut, soul twin (clone), shooting star and magic nova.
// ILLUSION is defined in balance_orcs.js. The clone is not an entity: it lives on its owner (clOn, clx, clz, clr), so it can't be
// hit or targeted. It repeats the basic attack, the star and the nova toward the same aim point at ILLUSION.clone.dm damage.
// ISL: cuts waiting to land, ISS: stars in flight (host/solo only). ICV: clone / tether / aura visuals per player (everyone).
const ISL=[],ISS=[],ICV=new Map();
const PINK=0xff8ac8,PINKL=0xffd0ec,PINKD=0xb0407c;
// Damage taken multiplier from the star marks.
const illuAmp=e=>e.starT>0?1+e.starX*e.starN:1;
function starMark(e,c){if(e.t.crate)return;e.starX=c.extra;e.starN=Math.min(c.max,(e.starT>0?e.starN||0:0)+1);e.starT=c.dur*TS}
// Enemy timers: star marks and the double-cut slow.
function illuStatus(e,dt){if(e.starT>0)e.starT-=dt;if(e.slowI>0)e.slowI-=dt}
// The clone only exists in the arena grounds: it waits (hidden) while its owner is at the market.
const cloneOn=pl=>!!pl.clOn&&state!='shop'&&!pl.down&&!pl.gone;
// Point both the illusionist and the clone aim at: the cursor (mouse), else straight ahead of the illusionist.
const illuAim=rng=>cursorAim()?{x:CUR.x,z:CUR.z}:aimFar(rng);
function cloneAct(a){P.clr=a;V_('illuact',pid())}

// --- Basic attack: a thin straight cut that lands after a delay. The owner's and the clone's share `hits`.
function illuAttack(){const c=ILLUSION.cut,a=P.g.rotation.y,hits=new Set(),t=illuAim(c.len),d=atkDmg()*c.dm;
 const add=(x,z,a,d,cl)=>{ISL.push({x,z,a,d,cl,hits,t:c.delay*TS,ow:P});V_('illumark',x,z,a,c.len,c.delay)};
 add(P.p.x,P.p.z,a,d,0);
 if(cloneOn(P)){const ca=Math.atan2(t.x-P.clx,t.z-P.clz);cloneAct(ca);add(P.clx,P.clz,ca,d*nv(ILLUSION.clone,0).dm,1)}
 SFX.illucast()}
function illuCut(s){const c=ILLUSION.cut,fx=Math.sin(s.a),fz=Math.cos(s.a);V_('illucut',s.x,s.z,s.a,c.len,s.cl);SFX.illuhit();
 for(const e of E){if(e.dead)continue;const dx=e.g.position.x-s.x,dz=e.g.position.z-s.z,u=dx*fx+dz*fz,v=Math.abs(dx*fz-dz*fx);
  if(u<-e.cr||u>c.len+e.cr||v>c.width+e.cr)continue;
  const crit=Math.random()<CHARACTER.crit;basicHurt(e,s.d*rnd(.9,1.1)*(crit?CHARACTER.critMult:1),crit);
  // Hit by both cuts of the same attack: slowed.
  if(!s.hits.has(e))s.hits.add(e);else if(!e.dead&&!e.t.crate){e.slowI=c.slowDur*TS;burst(e.g.position,PINK,5)}}}

// --- Skills
function starShot(x,z,t,d,c,grp){let dx=t.x-x,dz=t.z-z;const l=Math.hypot(dx,dz)||1,len=Math.max(1,Math.min(c.range,l));dx/=l;dz/=l;
 const m=starMesh(x,1.4,z);m.rotation.y=Math.atan2(dx,dz);S.add(m);ISS.push({m,v:V(dx*c.vel,0,dz*c.vel),life:len/c.vel,d,c,ow:P,src:'s1',grp})}
function starBoom(f){const c=f.c,{x,z}=f.m.position;V_('starboom',x,z,c.radius);SFX.starboom();
 const g=f.grp;
 eachE(x,z,c.radius,e=>{hurt(e,f.d,false);if(!e.dead)starMark(e,c);
  // Enemy hit by both stars of the same cast: the owner recovers mana (once per cast).
  if(g&&!e.t.crate){if(g.has(e)&&!g.paid&&P.mp<P.mmp){g.paid=1;const m=Math.min(P.mmp-P.mp,P.mmp*c.mana);P.mp+=m;pop(P.p,lk('float.plus_mana',[Math.round(m)]),'#7fb0ff')}g.add(e)}},true)}
// Put the clone at the aimed point (pushed out of walls and water, kept inside the arena).
function clonePlace(){const c=nv(ILLUSION.clone,0),t=aimPoint(c.def,c.max),q=V(t.x,0,t.z);solid(q,PCR);clampArena(q,1);
 if(ARENA.on){const r=Math.hypot(q.x,q.z),lim=ARENA.R-PCR;if(r>lim){q.x*=lim/r;q.z*=lim/r}}
 // Moved again before arriving: the new trip starts where the twin is right now.
 const moved=P.clOn,from=P.cmv?cloneAt(P.cmv,P.cmv.s):{x:P.clx,z:P.clz},ox=from.x,oz=from.z;if(moved)V_('illupuff',ox,oz);
 P.clOn=1;P.clx=q.x;P.clz=q.z;P.clr=P.g.rotation.y;V_('illuspawn',q.x,q.z);
 if(moved)cloneStrike(ox,oz,q.x,q.z,c);else pop(q,lk('skill.soulmate'),"#ffa0d8")}
// The twin was moved: it travels to the new spot at strikeVel, hitting once every enemy it runs into on the way and, when it
// arrives, every enemy where it lands. So the hit can be dodged. P.cmv is the trip in progress (host/solo only).
function cloneStrike(x0,z0,x1,z1,c){P.cmv={x0,z0,x1,z1,len:Math.hypot(x1-x0,z1-z0),s:0,c,d:(c.strike+apAdd(c.strikeAp))*skillDmgMult(),hits:new Set};SFX.illucast()}
// Where a travelling twin is after covering s units of its trip.
const cloneAt=(m,s)=>{const k=m.len?s/m.len:1;return{x:m.x0+(m.x1-m.x0)*k,z:m.z0+(m.z1-m.z0)*k}};
function cloneHit(m,e){if(m.hits.has(e))return;m.hits.add(e);const before=P.dd||0;hurt(e,m.d,false);
 if(!e.pvp||!((P.dd||0)>before))return;
 // The first rival orc hurt on a trip shields the team; each one hurt gives mana back.
 if(!m.shielded){m.shielded=1;soulShield(m.c)}
 const mp=Math.min(P.mmp-P.mp,P.mmp*m.c.manaOrc);if(mp>0){P.mp+=mp;pop(P.p,lk('float.plus_mana',[Math.round(mp)]),'#7fb0ff')}}
// Points of the shield granted when the travelling twin hurts a rival orc (also used by the tooltip).
const soulAmount=c=>(c.shield+apAdd(c.shieldAp))*arHeal();
// P and every ally within Magic Nova's radius of P get a timed shield. A new one replaces the old one.
function soulShield(c){const hp=soulAmount(c),du=c.shieldDur*TS,R=nv(ILLUSION.nova,2).radius,ids=[];
 for(const pl of PL){if(pl.down||pl.gone||(pl!==P&&(!ally(pl,P)||Math.hypot(pl.p.x-P.p.x,pl.p.z-P.p.z)>R+PCR)))continue;
  pl.soul={hp,max:hp,t:du,dur:du};tmShield(P,hp,'s0');ids.push(PL.indexOf(pl));pop(pl.p,lk('float.plus_shield',[Math.round(hp)]),'#d8a0ff')}
 V_('soulcast',pid(),R,ids)}
function soulTick(dt){const s=P.soul;if(!s)return;s.t-=dt;if(s.t<=0||s.hp<=0){P.soul=null;V_('soulpop',pid())}}
// Advances P's travelling twin: hits along the stretch covered in this step, and the landing zone on arrival.
function cloneRun(dt){const m=P.cmv,c=m.c,a=cloneAt(m,m.s);m.s=Math.min(m.len,m.s+c.strikeVel*dt/TS);const b=cloneAt(m,m.s),dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;
 for(const e of E){if(e.dead)continue;const ex=e.g.position.x-a.x,ez=e.g.position.z-a.z,u=l2?Math.max(0,Math.min(1,(ex*dx+ez*dz)/l2)):0;
  if(Math.hypot(ex-dx*u,ez-dz*u)<c.strikeWidth+e.cr)cloneHit(m,e)}
 if(m.s<m.len)return;
 P.cmv=null;V_('illuland',m.x1,m.z1,c.strikeRadius);SFX.illuhit();
 for(const e of E)if(!e.dead&&Math.hypot(e.g.position.x-m.x1,e.g.position.z-m.z1)<c.strikeRadius+e.cr)cloneHit(m,e)}
function illuSkill(i){const sk=skillDmgMult(),k=nv(ILLUSION.clone,0).dm;
 if(i==0){clonePlace();return}
 if(i==1){const c=nv(ILLUSION.star,1),d=(c.damage+apAdd(c.ap))*sk,t=aimPoint(c.range,c.range),ct=illuAim(c.range);
  const grp=cloneOn(P)?new Set:null;starShot(P.p.x,P.p.z,t,d,c,grp);
  if(grp){cloneAct(Math.atan2(ct.x-P.clx,ct.z-P.clz));starShot(P.clx,P.clz,ct,d*k,c,grp)}}
 if(i==2){const c=nv(ILLUSION.nova,2);P.nvT=c.dur*TS;P.nvN=Math.round(c.dur/c.tick);P.nvNx=c.tick*TS;P.nvD=(c.damage+(P.ap||0)*c.ap)*c.tick*sk;P.nvOn=1;
  V_('novacast',P.p.x,P.p.z,c.radius);if(cloneOn(P)){cloneAct(P.clr||0);V_('novacast',P.clx,P.clz,c.radius)}}}
// One nova tick for P: its own aura and the clone's; enemies inside both heal the illusionist.
function novaPulse(){const c=nv(ILLUSION.nova,2),r=c.radius,two=cloneOn(P),inR=(e,x,z)=>Math.hypot(e.g.position.x-x,e.g.position.z-z)<r+e.cr;let both=false;
 for(const e of E){if(e.dead)continue;const a=inR(e,P.p.x,P.p.z),b=two&&inR(e,P.clx,P.clz);if(a&&b&&!e.t.crate)both=true;
  if(a)hurt(e,P.nvD,false);if(b&&!e.dead)hurt(e,P.nvD*nv(ILLUSION.clone,0).dm,false)}
 if(!both)return;
 tmHeal(P,(P.max*c.heal+apAdd(c.apHeal))*c.tick*arHeal(),'s2');
 if(P.mp<P.mmp){const m=Math.min(P.mmp-P.mp,P.mmp*c.mana*c.tick);P.mp+=m;P.nvM=(P.nvM||0)+m;if(P.nvM>=1){pop(P.p,lk('float.plus_mana',[Math.floor(P.nvM)]),'#7fb0ff');P.nvM%=1}}}
// The nova ends when its owner falls.
function illuEnd(pl){pl.nvT=0;pl.nvN=0;pl.nvOn=0}

// Host/solo simulation.
function illuTick(dt){
 for(let i=ISL.length-1;i>=0;i--){const s=ISL[i];s.t-=dt;if(s.t>0)continue;ISL.splice(i,1);if(!s.ow.down&&!s.ow.gone)withPS(s.ow,'b',()=>illuCut(s))}
 for(let i=ISS.length-1;i>=0;i--){const f=ISS[i];withPS(f.ow,f.src,()=>{const p=f.m.position,n=Math.max(1,Math.ceil(f.v.length()*dt/.4)),step=Math.min(dt,Math.max(0,f.life))/n;let hit=false;
  for(let s=0;s<n&&!hit;s++){p.addScaledVector(f.v,step);hit=inPillar(p)||E.some(e=>!e.dead&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<.4+e.cr)}
  f.life-=dt;if(hit||f.life<=0){starBoom(f);kill(f.m);ISS.splice(i,1)}})}
 for(const pl of PL){if(!pl.cmv)continue;if(!cloneOn(pl)){pl.cmv=null;continue}withPS(pl,'s0',()=>cloneRun(dt))}
 for(const pl of PL){if(!(pl.nvT>0))continue;if(pl.down||pl.gone){illuEnd(pl);continue}
  withPS(pl,'s2',()=>{P.nvT-=dt;P.nvNx-=dt;while(P.nvNx<=1e-6&&P.nvN>0){P.nvN--;P.nvNx+=nv(ILLUSION.nova,2).tick*TS;novaPulse()}
   if(P.nvT<=0&&P.nvN<=0)illuEnd(P)})}}

// --- Visuals (host and guests) ---
function starMesh(x,y,z){const m=mesh(geo('Octahedron',.38,0),0,x,y,z,MB(0xfff2fa));m.add(mesh(geo('Octahedron',.24,0),0,0,0,0,MB(PINK)));m.children[0].scale.set(2.2,.35,.35);return m}
const cloneMat=new THREE.MeshLambertMaterial({color:0xff78c4,emissive:0x8a1a58,transparent:true,opacity:.82});
// The clone: the same orc and outfit as its owner, painted entirely pink.
function cloneFig(pl){const g=fig({skin:pl.fem?0x6a8450:0x5e7a46,cloth:PCLOTH[pl.slot|0],eye:0xffd24a,w:18,tusk:1,cls:13,fem:pl.fem,s:pl.fem?1:1.14});
 g.traverse(m=>{if(m.isMesh&&m.material!==SHADOW_MAT)m.material=cloneMat});S.add(g);g.rotation.order='YXZ';return g}
function auraMesh(){const g=new THREE.Group(),R=ILLUSION.nova.radius,mat=o=>own(new THREE.MeshBasicMaterial({color:PINK,transparent:true,opacity:o,side:2,depthWrite:false,blending:THREE.AdditiveBlending}));
 const fill=flat(geo('Circle',R,48),mat(.08),0,.08,0),edge=flat(geo('Ring',R-.14,R,64),mat(.5),0,.1,0),mid=flat(geo('Ring',R*.62,R*.68,5),mat(.18),0,.09,0);
 g.add(fill,edge,mid);g.userData={fill,edge,mid};S.add(g);return g}
// Cosmic violet-pink for the owner and allies, red for enemies of the owner.
function auraStep(m,x,z,foe,dt,R){m.position.set(x,0,z);m.scale.set(R/ILLUSION.nova.radius,1,R/ILLUSION.nova.radius);const u=m.userData,c=foe?0xff3020:0xc070ff;
 u.fill.material.color.setHex(c);u.edge.material.color.setHex(foe?0xff5040:PINK);u.mid.material.color.setHex(c);
 u.mid.rotation.z=T/TS*.8;u.fill.material.opacity=.08+Math.sin(T/TS*4)*.025;

 if(often(30,dt)){const a=rnd(0,PI*2),d=R*Math.sqrt(Math.random());glow(x+Math.cos(a)*d,rnd(.2,1.8),z+Math.sin(a)*d,Math.random()<.35?0xffffff:c,{vy:rnd(.1,.7),size:rnd(.12,.3),life:rnd(.4,.9),alpha:.7})}
 if(often(18,dt)){const a=T/TS*1.6+rnd(-.2,.2);glow(x+Math.cos(a)*R,.35,z+Math.sin(a)*R,foe?0xff6040:0xffa0e0,{size:.5,life:.5,alpha:.7})}}
// Violet bubble around whoever holds the twin's shield.
function bubbleMesh(){const g=new THREE.Group(),mat=(c,o)=>fx(c,o,{depthWrite:false,blending:THREE.AdditiveBlending});
 g.add(mesh(geo('Sphere',1,24,16),0,0,0,0,fx(0x9040e0,.2,{depthWrite:false,side:0})),mesh(geo('Sphere',1.06,24,16),0,0,0,0,mat(0xb060ff,.12)));
 const rim=flat(geo('Ring',.92,1.06,40),mat(0xd090ff,.55),0,-1.05,0);g.add(rim);S.add(g);return g}
const BUBBLE_R=1.45;
function bubbleStep(v,pl,dt){if(!(pl.soul&&pl.soul.hp>0)||pl.down||pl.gone){illuDrop(v,'bub');return}
 const b=v.bub||(v.bub=bubbleMesh()),p=pl.p,tt=T/TS;b.visible=pl.g.visible;if(!b.visible)return;
 b.position.set(p.x,1.2,p.z);b.scale.setScalar(BUBBLE_R*(1+Math.sin(tt*5)*.035));
 if(often(14,dt)){const a=rnd(0,PI*2),h=rnd(-.8,1),r=BUBBLE_R*Math.sqrt(1-h*h);glow(p.x+Math.cos(a)*r,1.2+h*BUBBLE_R,p.z+Math.sin(a)*r,Math.random()<.5?PINKL:0xc070ff,{vy:rnd(.1,.6),size:rnd(.16,.32),life:rnd(.3,.6)})}}
// Light pink orbs leaping out of a character.
function pinkLeap(p,n){for(let i=0;i<n;i++){const a=rnd(0,PI*2),v=rnd(1,5);glow(p.x,rnd(.6,1.8),p.z,i%3?PINKL:0xffa8da,{vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:rnd(2.5,8),grav:11,size:rnd(.28,.62),life:rnd(.6,1.2),grow:-.4,alpha:.95})}}
function illuVis(pl){let v=ICV.get(pl);if(!v)ICV.set(pl,v={});return v}
function illuDrop(v,k){if(v[k]){kill(v[k]);v[k]=null}}
function illuFxTick(dtGame){const dt=dtGame/TS;
 for(const pl of PL){if(pl.w!=13)continue;const v=illuVis(pl),p=pl.p;
  // The orb floats and turns over the hand.
  if(!v.orb)pl.g.traverse(o=>{if(o.userData.orb){v.orb=o;v.oy=o.position.y}});
  if(v.orb){v.orb.position.y=v.oy+Math.sin(T/TS*3)*.07;v.orb.rotation.y=T/TS*2.4}
  if(v.sw>0)v.sw=Math.max(0,v.sw-dt);
  const on=cloneOn(pl);
  if(on){if(!v.fig){v.fig=cloneFig(pl);v.tether=mesh(geo('Box',1,1,1),0,0,0,0,fx(PINK,.28,{depthWrite:false,blending:THREE.AdditiveBlending}));
    v.tether.add(mesh(geo('Box',1,1,1),0,0,0,0,fx(0xffffff,.8,{depthWrite:false,blending:THREE.AdditiveBlending})));v.tether.children[0].scale.set(.3,.3,1);S.add(v.tether);v.vx=v.tx=pl.clx;v.vz=v.tz=pl.clz;v.dT=1}
   // The twin was moved: the figure is dragged to the new spot, leaving a trail of sparks and a glowing groove.
   if(Math.hypot(pl.clx-v.tx,pl.clz-v.tz)>.05){v.fx0=v.vx;v.fz0=v.vz;v.tx=pl.clx;v.tz=pl.clz;v.dT=0;v.dLen=Math.hypot(v.tx-v.fx0,v.tz-v.fz0)}
   const drag=v.dT<1;
   // Same constant speed as the hit (cloneRun), so what you see is what hits.
   if(drag){const px=v.vx,pz=v.vz;v.dT=Math.min(1,v.dT+dt*ILLUSION.clone.strikeVel/v.dLen);v.vx=v.fx0+(v.tx-v.fx0)*v.dT;v.vz=v.fz0+(v.tz-v.fz0)*v.dT;
    const mx=v.vx-px,mz=v.vz-pz,ml=Math.hypot(mx,mz);
    if(ml>.001){const bx=-mx/ml,bz=-mz/ml;
     for(let k=0;k<3;k++)glow(v.vx+rnd(-.35,.35),rnd(.1,1.7),v.vz+rnd(-.35,.35),k?PINK:PINKL,{vy:rnd(.2,1),size:rnd(.2,.5),life:rnd(.25,.55),alpha:.8});
     if(often(40,dt))streak(v.vx,rnd(.3,1.5),v.vz,PINKL,bx*rnd(3,8)+rnd(-1,1),rnd(0,2),bz*rnd(3,8)+rnd(-1,1),{life:.3,w:.06});
     if(often(22,dt))glow(v.vx,.12,v.vz,PINKD,{size:1.5,life:.6,alpha:.5});
     if(often(16,dt))decal('wave',v.vx,v.vz,1.3,PINK,{from:.3,life:.35})}
    if(v.dT>=1){puff(v.tx,v.tz,.8,PINKD,10);decal('wave',v.tx,v.tz,2.4,PINK,{from:.2,life:.4})}}
   v.fig.position.set(v.vx,0,v.vz);v.fig.rotation.y=drag?Math.atan2(v.tx-v.fx0,v.tz-v.fz0):v.sw>0?pl.clr||0:pl.g.rotation.y;anim(v.fig,drag,v.sw>0?v.sw:0,null);
   // Tether: a soft glow with a white-hot core, crackling lightning along it, energy pulses and flares at both ends.
   const dx=v.vx-p.x,dz=v.vz-p.z,l=Math.hypot(dx,dz),t=v.tether,tt=T/TS,pw=1+(drag?.9:0);
   t.position.set(p.x+dx/2,1.1,p.z+dz/2);t.rotation.y=Math.atan2(dx,dz);t.scale.set((.14+Math.sin(tt*7)*.03)*pw,(.14+Math.sin(tt*9)*.03)*pw,Math.max(.01,l));t.material.opacity=(.22+Math.sin(tt*5)*.06)*pw;
   if(often(drag?34:14,dt))bolt(p.x,1.1,p.z,v.vx,1.1,v.vz,Math.random()<.5?PINKL:PINK,{n:Math.max(2,Math.round(l/.9)),jit:drag?.35:.16,w:drag?.1:.05,life:.12});
   for(let k=0,n=Math.min(6,Math.ceil(l/2.2));k<n;k++){const u=(tt*.9+k/n)%1;glow(p.x+dx*u,1.1+Math.sin(u*PI*4+tt*6)*.1,p.z+dz*u,0xffffff,{size:.5,life:.1,alpha:.9})}
   for(let k=0,n=Math.min(14,Math.ceil(l/1.4));k<n;k++){const u=(tt*.7+k/n)%1;if(often(14,dt))glow(p.x+dx*u+rnd(-.1,.1),1.1+Math.sin(u*PI*4+tt*6)*.22+rnd(-.1,.1),p.z+dz*u+rnd(-.1,.1),k%3?PINK:PINKL,{size:.26,life:.22,alpha:.8})}
   glow(p.x,1.1,p.z,PINKL,{size:.7+Math.sin(tt*8)*.15,life:.08,alpha:.6});glow(v.vx,1.1,v.vz,PINKL,{size:.8+Math.sin(tt*8+1)*.15,life:.08,alpha:.6});
   if(often(8,dt))rise(v.vx,v.vz,.6,PINK,1)}
  else{illuDrop(v,'fig');illuDrop(v,'tether')}
  if(pl.nvOn&&!pl.down&&!pl.gone){const viewer=viewPl(),foe=!!viewer&&viewer!==pl&&!ally(viewer,pl);
   if(!v.aura)v.aura=auraMesh();const R=nv(ILLUSION.nova,2,pl).radius;auraStep(v.aura,p.x,p.z,foe,dt,R);
   if(on){if(!v.aura2)v.aura2=auraMesh();auraStep(v.aura2,v.vx,v.vz,foe,dt,R)}else illuDrop(v,'aura2')}
  else{illuDrop(v,'aura');illuDrop(v,'aura2')}}
 for(const[pl,v]of ICV)if(!PL.includes(pl)){for(const k of['fig','tether','aura','aura2','bub'])illuDrop(v,k);ICV.delete(pl)}
 // The shield can be on anyone, not only illusionists.
 for(const pl of PL)bubbleStep(illuVis(pl),pl,dt);
 // Star marks: one orbiting spark per stack.
 const marks=(p,n,y)=>{for(let k=0;k<n;k++){const a=T/TS*3+k*PI*2/n;glow(p.x+Math.cos(a)*.7,y,p.z+Math.sin(a)*.7,0xffb0e0,{size:.32,life:.12})}};
 for(const e of E)if(!e.dead&&!e.pvp){const n=NET.role=='guest'?(e.vst|0)>>7&7:e.starT>0?e.starN:0;if(n&&e.g.visible)marks(e.g.position,n,2.2*e.t.s)}
 for(const pl of PL){const n=NET.role=='guest'?pl.starFx|0:pl.pvpE&&pl.pvpE.starT>0?pl.pvpE.starN:0;if(n&&!pl.down&&!pl.gone)marks(pl.p,n,2.4)}}
function illuReset(){for(const pl of PL)pl.cmv=pl.soul=null;for(const f of ISS)kill(f.m);for(const v of ICV.values())for(const k of['fig','tether','aura','aura2','bub'])illuDrop(v,k);ISL.length=ISS.length=0;ICV.clear()}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX,{
 // Telegraph of a pending cut: a thin line that fills until it lands.
 illumark(x,z,a,len,dur){for(let i=1;i<=14;i++){const u=i/14*len;glow(x+Math.sin(a)*u,.25,z+Math.cos(a)*u,PINK,{size:.28,life:dur*(.35+.65*i/14),alpha:.5})}},
 illucut(x,z,a,len,clone){const sx=Math.sin(a),sz=Math.cos(a);bolt(x,1.2,z,x+sx*len,1.2,z+sz*len,clone?PINK:0xffffff,{n:8,jit:.04,w:clone?.09:.13,life:.22});
  bolt(x,1.05,z,x+sx*len,1.05,z+sz*len,clone?PINKD:PINK,{n:8,jit:.1,w:.06,life:.3});
  for(let i=1;i<=12;i++){const u=i/12*len;glow(x+sx*u,1.2,z+sz*u,i%2?PINK:PINKL,{size:.55,life:.16+i*.008,alpha:.7})}},
 illuact(i){onPl(i,(p,pl)=>{illuVis(pl).sw=.3;if(pl.clOn)glow(pl.clx,1.4,pl.clz,PINK,{size:1.8,life:.25})})},
 illuspawn(x,z){pillar(x,z,PINK,{r:.8,h:4,life:.5});decal('rune',x,z,1.8,PINK,{life:.8,spin:5,from:.3});implode({x,y:0,z},PINKL,22,2.2)},
 soulcast(i,r,ids){onPl(i,p=>{decal('wave',p.x,p.z,r,0xc070ff,{from:.15,life:.55});pinkLeap(p,70)});for(const j of ids)if(j!==i)onPl(j,p=>pinkLeap(p,30))},
 soulpop(i){onPl(i,p=>spray(p.x,1.3,p.z,0xc070ff,16,5))},
 illupuff(x,z){puff(x,z,.9,PINKD,12);spray(x,1.2,z,PINKL,10,5)},
 illuland(x,z,r){decal('wave',x,z,r,PINK,{from:.2,life:.45});spray(x,1.1,z,PINKL,14,6)},
 starboom(x,z,r){explosion(x,z,r,0xff60b0,0xffe8f6);decal('rune',x,z,r*.8,PINK,{life:.7,spin:6,from:.3});for(let i=0;i<10;i++){const a=i*PI/5;streak(x,1,z,i%2?0xffffff:PINK,Math.cos(a)*11,rnd(1,6),Math.sin(a)*11,{life:.35,w:.08})}},
 novacast(x,z,r){decal('wave',x,z,r,0xc070ff,{from:.1,life:.5});decal('rune',x,z,r*.6,PINK,{life:.8,spin:3,from:.3})}});
classHooks({end:illuEnd,tick:illuTick,reset:illuReset});
defClass(13,{skill:illuSkill,pose:['raise','raise','shout'],guard:i=>{if(i==0&&state=='shop'){if(P===LP)pop(P.p,lk('passive.not_in_the_market'),'#c9a0ff');return true}}});
defDamage({out:(A,e)=>illuAmp(e)});
defShield(hpShield('soul',{order:7,color:'#d8a0ff',vfx:1}));
defStatus({fields:{slowI:0,starT:0,starN:0},holds:['slowI'],tick:illuStatus,slow:e=>e.slowI>0?ILLUSION.cut.slow:null});
defClass(13,{attack:illuAttack});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(13,{tips:({ILLUSION,lv,CL,sk,f,apx})=>[
[tl('skill.soulmate'),tl('skill.summon_at_the_cursor_max_an',[ILLUSION.clone.max,nr(ILLUSION.clone.dm*100),Math.round(ILLUSION.clone.manaMover),Math.round(MC_LV[13][0][lv-1]),f(ILLUSION.clone.strikeVel),f(ILLUSION.clone.strikeWidth),f(ILLUSION.clone.strikeRadius),nr((ILLUSION.clone.strike+apAdd(ILLUSION.clone.strikeAp))*sk),apTxt(ILLUSION.clone.strikeAp*sk),f(ILLUSION.clone.manaOrc*100),f(ILLUSION.nova.radius),rt(ILLUSION.clone.shieldDur),nr(soulAmount(CL)),apTxt(ILLUSION.clone.shieldAp*arHeal())])],
[tl('skill.shooting_star'),tl('skill.throws_a_star_at_the_cursor',[ILLUSION.star.range,f(ILLUSION.star.radius),nr((ILLUSION.star.damage+apAdd(ILLUSION.star.ap))*sk),apTxt(ILLUSION.star.ap*sk),rt(ILLUSION.star.dur),nr(ILLUSION.star.extra*100),ILLUSION.star.max,nr(CL.dm*100),f(ILLUSION.star.mana*100)])],
[tl('skill.magic_nova'),tl('skill.aura_of_radius_that_follows_you',[ILLUSION.nova.radius,rt(ILLUSION.nova.dur),nr((ILLUSION.nova.damage+(P.ap||0)*ILLUSION.nova.ap)*sk),apTxt(ILLUSION.nova.ap*sk),nr(CL.dm*100),f(ILLUSION.nova.heal*100*arHeal()),apx(ILLUSION.nova.apHeal,arHeal()),f(ILLUSION.nova.mana*100)])]]});
defClass(13,{basicTip:()=>tl('levelup.thin_slash_in_a_straight_line',[ILLUSION.cut.len,rt(ILLUSION.cut.delay),nr(nv(ILLUSION.clone,0).dm*100),nr((1-ILLUSION.cut.slow)*100),rt(ILLUSION.cut.slowDur)])});
defClass(13,{weaponName:'levelup.illusion_orb'});

// Aim preview: the clone is a small ground circle, the star is a ground circle at its fixed range. Returns null for the last skill.
function illusionAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const clone = nv(ILLUSION.clone, 0);
    return { def: clone.def, max: clone.max, r: 0.8, c: 0xff8ac8 };
  }
  if (skillIndex === 1) {
    const star = nv(ILLUSION.star, 1);
    return { def: star.range, max: star.range, r: star.radius, c: 0xff8ac8 };
  }
  return null;
}

// Mana cost override: moving an existing clone costs less than summoning it. Returns null otherwise (table value).
function illusionSkillCost(skillIndex, level) {
  const isMovingClone = skillIndex === 0 && P && P.clOn;
  if (!isMovingClone) {
    return null;
  }
  return Math.round(lvAt(ILLUSION.clone, level).manaMover);
}

defClass(13, {
  mesh: 18,
  aim: illusionAimSpec,
  cost: illusionSkillCost,
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(13,(L,s,f1)=>{
 if(P.soul&&P.soul.hp>0){const k=P.soul;L.push({id:'soul',ic:'🫧',n:tl('buff.twin_shield'),v:''+nr(k.hp),t:k.t,T:k.dur,c:'#c070ff',tip:tl('buff.twin_shield_soulmate_absorbs_the_next',[nr(k.hp),s(k.t)])})}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(54,(L,s,f1)=>{
 if(P.nvT>0)L.push({id:'nova',ic:'🌌',n:tl('skill.magic_nova'),v:'',t:P.nvT,T:nv(ILLUSION.nova,2).dur*TS,c:'#e090ff',tip:tl('buff.magic_nova_damages_enemies_near_you',[s(P.nvT)])});});
