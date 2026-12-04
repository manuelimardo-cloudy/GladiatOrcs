// Warlock grimoire (weapon 14): piercing blood bolt, curse stacks, blood orb, mark detonation and dread leap (fear).
// WARLOCK is defined in balance_orcs.js. Times there are in seconds (multiplied by TS when used); "damage" is the damage (a list per level for skills).
// Curses live on the target, one entry per warlock: e.cu=[{ow,n,t,nx}]. The blood orb's damage over time is e.bdot.
// Fear is e.fear / e.fearSrc: monsters flee in enemyStep, players (arena) in updPlayer. The Priest's empowered shield uses it too.
// BRB: blood shots in flight, BRT: blood trails (host/solo only). BRV: per player visuals, BRS: skulls over targets (everyone).
const BRB=[],BRT=[],BRV=new Map(),BRS=new Map();
// Blood clots dropped by detonated targets. BLB: simulation (host/solo), BLV: meshes (everyone, created and removed by effects).
const BLB=[],BLV=new Map(),BLJ=.55,BLB2=.28,BLSC=1.6;let BLID=0;
// Heals the warlock (scaled in the arena like every heal).
const wlkHeal=(pl,h,src)=>pl.down||pl.gone?0:tmHeal(pl,h*arHeal(),src,pl);
const BLOOD=0xc01020,BLOODL=0xff4050,BLOODD=0x5a0410,VIOLET=0x3a1250;

// Skill damage ("damage" already at the skill's level) plus AP, for the acting player.
const wlkDmg=(base,ap)=>(base+(P.ap||0)*ap)*skillDmgMult();
// A rival dashing, invulnerable or frozen by the countdown isn't hit by anything.
const wlkDodged=e=>!!(e.pvp&&e.pl&&(e.pl.dash>0||e.pl.inv>0||e.pl.cube>0||ARENA.frz>0));

// --- Passive: warlock's curse ---
function curseAdd(e,k=1){if(e.dead||e.t.crate||wlkDodged(e))return;const c=WARLOCK.curse,L=e.cu||(e.cu=[]);let q=L.find(o=>o.ow===P);
 if(!q)L.push(q={ow:P,n:0,t:0,nx:c.tick*TS});q.n=Math.min(c.max,q.n+k);q.t=c.dur*TS}
const curseOf=(e,pl)=>{const q=e.cu&&e.cu.find(o=>o.ow===pl);return q?q.n:0};
const curseMax=e=>e.cu?e.cu.reduce((m,q)=>Math.max(m,q.n),0):0;
// Progress (1..15) of a detonation being channelled on e, 0 if none (or if the channel was cancelled).
const wlkDetK=e=>{const d=e.det;return d&&d.ow.chan===d?1+Math.floor(14*Math.max(0,Math.min(1,1-d.t/d.dur))):0};
// Per target, per frame (enemyStep / arenaTick): fear and trail slow timers, orb damage and curse ticks.
function wlkStatus(e,dt){if(e.slowW>0)e.slowW-=dt;
 if(e.pvp){if(e._fear>0)e._fear=Math.max(0,e._fear-dt)}else if(e.fear>0)e.fear-=dt;
 if(e.bdot&&e.bdot.length){for(const o of e.bdot){o.t-=dt;while(o.t<=1e-6&&o.n>0){o.n--;o.t+=o.iv;withPS(o.ow,'s0',()=>hurt(e,o.per,false,1));if(!e.pvp&&e.dead)return}}e.bdot=e.bdot.filter(o=>o.n>0)}
 if(!e.cu||!e.cu.length)return;const c=WARLOCK.curse;
 for(const q of e.cu){q.t-=dt;q.nx-=dt;
  // Marks being detonated don't run out before the channel ends.
  if(wlkDetK(e)&&e.det.ow===q.ow)q.t=Math.max(q.t,c.tick*TS);
  if(q.nx<=1e-6){q.nx+=c.tick*TS;const d=(c.damage+(q.ow.ap||0)*c.ap)*c.tick/c.dur*q.n;withPS(q.ow,'p',()=>hurt(e,d,false,1));if(!e.pvp&&e.dead)return}}
 e.cu=e.cu.filter(q=>q.t>1e-6)}

// --- Blood shots: both pierce every enemy but stop at walls and pillars ---
function bloodMesh(x,y,z,big){const g=new THREE.Group(),r=big?.72:.2;
 g.add(mesh(geo('Sphere',r,10,8),0,0,0,0,MB(big?0x8a0612:BLOOD)),mesh(geo('Sphere',r*.55,8,6),0,r*.3,r*.35,r*.4,MB(BLOODL)));
 for(let i=0;i<(big?7:3);i++){const a=i*2.4;g.add(mesh(geo('Sphere',r*(.38-i*.03),6,5),0,Math.cos(a)*r*.8,Math.sin(a*1.7)*r*.6,Math.sin(a)*r*.8-r*.4,MB(i%2?BLOOD:BLOODD)))}
 // Translucent liquid shell, glowing halo and droplets orbiting the core (spun by wlkShotFx).
 // Shared materials: guests drop shot meshes without disposing them.
 const veil=(rad,c,op)=>mesh(geo('Sphere',rad,14,10),0,0,0,0,memo('veil'+c+'_'+op,()=>new THREE.MeshBasicMaterial({color:c,opacity:op,transparent:true,depthWrite:false})));
 g.add(veil(r*1.3,0xc01020,.35),veil(r*1.7,0xff2030,.13));
 const orb=new THREE.Group();orb.name='orbit';
 for(let i=0;i<(big?9:3);i++){const a=i/(big?9:3)*PI*2;orb.add(mesh(geo('Sphere',r*(.12+(i%3)*.05),6,5),Math.cos(a)*r*1.45,Math.sin(a*2)*r*.5,Math.sin(a)*r*1.45,0,MB(i%2?BLOODL:BLOOD)))}
 g.add(orb);g.position.set(x,y,z);return g}
function wlkShot(big,d){const c=big?nv(WARLOCK.ball,0):WARLOCK.orb,a=P.g.rotation.y,m=bloodMesh(P.p.x,1.4,P.p.z,big);m.rotation.y=a;S.add(m);
 BRB.push({m,k:big?23:22,v:V(Math.sin(a)*c.vel,0,Math.cos(a)*c.vel),life:c.range/c.vel,r:c.radius,big,d,c,h:new Set(),ow:P,src:big?'s0':'b',tx:m.position.x,tz:m.position.z})}
// Stretch of blood on the floor. It always slows; it only curses (once per target) when given a "hit" set.
// caps: which rounded ends the area indicator draws (1 = start, 2 = end, 3 = both).
function wlkTrail(x0,z0,x1,z1,hit,caps){const c=nv(WARLOCK.jump,2);BRT.push({x0,z0,x1,z1,t:c.trailDur*TS,c,hit,ow:P});V_('wlktrail',x0,z0,x1,z1,c.trailDur,caps,c.trailWidth)}
function wlkAttack(){wlkShot(0,atkDmg());V_('wlklit',pid(),.35);SFX.wlkshot()}
function wlkHit(f,e){const p=e.g.position;V_('wlkhit',p.x,p.z,f.big);
 if(f.big){wlkClot(p.x,p.z);const c=f.c,iv=c.dur*TS/c.pulses;(e.bdot||(e.bdot=[])).push({n:c.pulses,iv,t:iv,per:f.d/c.pulses,ow:f.ow});curseAdd(e,c.charges)}
 else{const crit=Math.random()<CHARACTER.crit;curseAdd(e,1);basicHurt(e,f.d*rnd(.9,1.1)*(crit?CHARACTER.critMult:1),crit)}}

// --- Skills ---
const wlkMarked=pl=>E.filter(e=>!e.dead&&curseOf(e,pl)>0);
function wlkSkill(i){
 if(i==0){const c=nv(WARLOCK.ball,0);wlkShot(1,wlkDmg(c.damage,c.ap));return}
 if(i==1){const c=nv(WARLOCK.detonate,1),dur=c.channel*TS,ch={k:'deton',t:dur,dur,ow:P,list:wlkMarked(P),extra:c.extra,d:wlkDmg(c.damage,c.ap)};
  for(const e of ch.list)e.det=ch;P.chan=ch;P.dest=null;pop(P.p,lk('float.channeling'),'#ff5060');return}
 const c=nv(WARLOCK.jump,2),a=P.g.rotation.y;P.wj={sx:Math.sin(a),sz:Math.cos(a),left:c.dist,x0:P.p.x,z0:P.p.z,d:wlkDmg(c.damage,c.ap)};P.dest=null;P.dash=0;V_('wlklit',pid(),.6)}

// Detonation channel (called from chanTick). Dashing doesn't cancel it; falling or being feared does.
function detonTick(dt){const ch=P.chan;ch.t-=dt;P.cast={k:'raise',t:Math.max(ch.dur*.5,ch.t),d:ch.dur};if(ch.t>0)return;
 P.chan=null;P.cast=null;let any=false,dealt=0;
 for(const e of ch.list){if(e.det===ch)e.det=null;const n=curseOf(e,P);
  // Dodged: the marks stay on the target.
  if(!n||e.dead||wlkDodged(e))continue;
  const p=e.g.position,d=ch.d*(1+ch.extra*(n-1));V_('wlkdet',p.x,p.z,n);e.cu=e.cu.filter(q=>q.ow!==P);any=true;dealt+=d;hurt(e,d,false);for(let k=0;k<n;k++)wlkClot(p.x,p.z)}
 // Part of the damage dealt by the explosion heals the warlock.
 if(dealt>0)wlkHeal(P,dealt*WARLOCK.healMark,'s1');
 if(any)SFX.wlkboom()}

// --- Blood clots: each detonated target leaves one on the floor. The warlock picks it up to heal over time; an enemy orc destroys it by stepping on it ---
function wlkClot(x,z){const c=WARLOCK.clot,id=++BLID,a=rnd(0,PI*2),d=rnd(1.4,2.8),sx=x,sz=z;x+=Math.cos(a)*d;z+=Math.sin(a)*d;
 BLB.push({id,x,z,t:c.dur*TS,ow:P});V_('wlkblob',id,x,z,sx,sz)}
function wlkClotEnd(i,how){const b=BLB[i];BLB.splice(i,1);V_('wlkblobend',b.id,b.x,b.z,how)}
// Arena: whether a rival orc is standing on a clot. One still flying out of the corpse can't be stepped on.
const wlkStomped=b=>{const c=WARLOCK.clot;return ARENA.on&&c.dur*TS-b.t>=BLJ*TS&&PL.some(pl=>!pl.down&&!pl.gone&&pl!==b.ow&&pl.team!==b.ow.team&&Math.hypot(pl.p.x-b.x,pl.p.z-b.z)<c.stompRadius+PCR)};
// Host/solo: lifetime, pick-up by the warlock that dropped it, and the heal over time that follows.
function wlkClotTick(dt){const c=WARLOCK.clot;
 for(let i=BLB.length-1;i>=0;i--){const b=BLB[i],o=b.ow;b.t-=dt;
  if(b.t<=0){wlkClotEnd(i,0);continue}
  if(!o.down&&!o.gone&&PL.includes(o)&&Math.hypot(o.p.x-b.x,o.p.z-b.z)<c.radius+PCR){(o.bhl||(o.bhl=[])).push({t:c.healDur*TS,rate:o.max*c.health/(c.healDur*TS)});wlkClotEnd(i,1);continue}
  if(wlkStomped(b))wlkClotEnd(i,2)}
 for(const pl of PL){if(!pl.bhl||!pl.bhl.length)continue;
  for(const r of pl.bhl){const k=Math.min(dt,r.t);r.t-=dt;wlkHeal(pl,r.rate*k,'p')}
  pl.bhl=pl.bhl.filter(r=>r.t>0)}}

// Dread leap: a fast charge that bursts on the first enemy or wall; if it touches nothing it just stops at full range.
function wlkLeapTick(dt){const j=P.wj,c=nv(WARLOCK.jump,2),p=P.p,step=Math.min(j.left,CHARACTER.speed*c.vel*dt),n=Math.max(1,Math.ceil(step/.25));let hit=false;
 for(let s=0;s<n&&!hit;s++){p.x+=j.sx*step/n;p.z+=j.sz*step/n;
  hit=E.some(e=>!e.dead&&!e.t.crate&&!wlkDodged(e)&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<e.cr+PCR+.15);
  const q={x:p.x,z:p.z};pushOut(nWL(q.x,q.z),q,.45);pushOut(nOB(q.x,q.z),q,.45);
  if(Math.hypot(q.x-p.x,q.z-p.z)>.02){p.x=q.x;p.z=q.z;hit=true}
  if(state!='shop'){const lim=ARENA.on?ARENA.R-PCR:AR-1,r=Math.hypot(p.x,p.z);if(r>lim){p.x*=lim/r;p.z*=lim/r;hit=true}}}
 j.left-=step;if(hit)wlkBlast(j.d);if(hit||j.left<=1e-6)wlkLand()}
function wlkLand(){const j=P.wj,{x,z}=P.p;P.wj=null;
 wlkTrail(j.x0,j.z0,x,z,new Set(),3)}
function wlkBlast(d){const c=nv(WARLOCK.jump,2),{x,z}=P.p;V_('wlkblast',x,z,c.radius);SFX.wlkblast();
 eachE(x,z,c.radius,e=>{if(wlkDodged(e))return;curseAdd(e,c.charges);hurt(e,d,false);if(!e.dead)fearApply(e,P,c.fear);const q=e.g.position;wlkClot(q.x,q.z);wlkClot(q.x,q.z)},true)}

// --- Fear ---
const feared=pl=>!!(pl&&pl.pvpE&&pl.pvpE._fear>0);
function fearApply(e,src,secs,vel){if(e.dead||e.t.crate)return;e.fear=Math.max(e.fear||0,secs*TS);e.fearSrc=src;e.fearK=vel??nv(WARLOCK.jump,2,src).fearVel;const p=e.g.position;V_('wlkfear',p.x,p.z);SFX.wlkfear();pop(p,lk('float.fear'),'#c070ff');
 // Whatever the target was doing is interrupted.
 if(e.pvp){withP(e.pl,()=>{P.chan=null;P.cast=null;P.chg=null;P.rg=null;P.flur=null;P.bash=null;P.wh=null;P.wj=null;P.spin=0;P.dash=0;P.dest=null;P.aimT=0});return}
 e.ap=0;e.apT=null;if(e.ls==1)endLeap(e,NPC_ABILITIES.slimeJump.cooldownInterrupted*TS);
 if(e.ws){if(e.t.mino)minoEnd(e);else{cancelW(e);e.wc=TS}}}
// A feared monster runs from the source of the fear, slowed. Returns whether it moved.
function wlkFlee(e,dt){const p=e.g.position,s=e.fearSrc.p,dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz)||.01,u=steer(e,dx/d,dz/d),sp=e.t.sp*e.fearK*(e.root>0?0:1)*dt;
 e.g.rotation.y=Math.atan2(u.x,u.z);return sp>0&&tryMove(e,p,e.cr,u.x*sp,u.z*sp)}

function wlkEnd(pl){pl.wj=null;pl.bhl=null}

// Host/solo simulation: blood shots and trails.
function wlkTick(dt){wlkClotTick(dt);
 for(let i=BRB.length-1;i>=0;i--){const f=BRB[i];withPS(f.ow,f.src,()=>{const p=f.m.position,t=Math.min(dt,Math.max(0,f.life)),n=Math.max(1,Math.ceil(f.v.length()*t/.4));let wall=false;
  for(let s=0;s<n&&!wall;s++){p.addScaledVector(f.v,t/n);wall=inGround(p);
   for(const e of E)if(!e.dead&&!f.h.has(e)&&!wlkDodged(e)&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<f.r+e.cr){f.h.add(e);wlkHit(f,e)}}
  f.life-=dt;const end=wall||f.life<=0;
  // The blood orb paints a slow-only trail behind it (same look as the leap's), in short stretches as it advances.
  if(f.big&&(end||Math.hypot(p.x-f.tx,p.z-f.tz)>=1.6)){wlkTrail(f.tx,f.tz,p.x,p.z,null,(f.joined?0:1)|(end?2:0));f.tx=p.x;f.tz=p.z;f.joined=true}
  if(end){kill(f.m);BRB.splice(i,1)}})}
 for(let i=BRT.length-1;i>=0;i--){const q=BRT[i],c=q.c;withPS(q.ow,'s2',()=>{const vx=q.x1-q.x0,vz=q.z1-q.z0,l2=vx*vx+vz*vz||1;
  for(const e of E){if(e.dead||e.t.crate||wlkDodged(e))continue;const ex=e.g.position.x,ez=e.g.position.z,u=Math.max(0,Math.min(1,((ex-q.x0)*vx+(ez-q.z0)*vz)/l2));
   if(Math.hypot(ex-q.x0-vx*u,ez-q.z0-vz*u)>c.trailWidth+e.cr)continue;
   e.slowW=c.trailSlowDur*TS;e.slowWk=c.trailSlow;
   // One curse stack per target and trail; the slow is refreshed while it stays on the blood.
   if(q.hit&&!q.hit.has(e)){q.hit.add(e);curseAdd(e,c.trailCharges)}}});
  q.t-=dt;if(q.t<=0)BRT.splice(i,1)}}
function wlkReset(){for(const f of BRB)kill(f.m);for(const m of BRS.values())kill(m);for(const v of BLV.values())kill(v.m);BRB.length=BRT.length=BLB.length=0;BRS.clear();BLV.clear();for(const pl of PL)pl.bhl=null}

// --- Visuals (host and guests) ---
// What travels in the snapshot for each warlock: 100 while leaping, 1..99 channel progress, else 0.
const wlkStateOf=pl=>pl.wj?100:pl.chan&&pl.chan.k=='deton'?1+Math.floor(98*Math.max(0,Math.min(1,1-pl.chan.t/pl.chan.dur))):0;
// Red skull orbiting a cursed target, one per stack.
const BRSK=new THREE.Group();{const RD=0xe01828,DK=0x1a0206,glo=m=>(m.material=MB(m.material.color.getHex()),m);
 BRSK.add(glo(SP(.17,RD,0,.02,0,[1,.95,.95])),glo(B(.17,.09,.13,RD,0,-.14,.04)),glo(SP(.052,DK,.065,.01,.135)),glo(SP(.052,DK,-.065,.01,.135)),glo(CN(.028,.06,3,DK,0,-.06,.16).rotateX(PI)));
 for(let i=-1;i<=1;i++)BRSK.add(glo(B(.016,.06,.02,DK,i*.045,-.15,.11)));bake(BRSK,'bruSkull')}
// Big skull of the detonation: its jaw starts wide open and closes while the warlock channels.
const BRBIG=new THREE.Group();{const RD=0xe0121e,RL=0xff5a50,DK=0x120104,glo=m=>(m.material=MB(m.material.color.getHex()),m),jaw=new THREE.Group();jaw.name='jaw';jaw.userData.bone=1;jaw.position.set(0,-.28,0);
 BRBIG.add(glo(SP(.55,RD,0,.2,0,[1.05,.95,.95])),glo(B(.62,.24,.42,RD,0,-.14,.18)),glo(SP(.17,DK,.21,.14,.43)),glo(SP(.17,DK,-.21,.14,.43)),glo(SP(.06,RL,.21,.14,.58)),glo(SP(.06,RL,-.21,.14,.58)),glo(CN(.09,.17,3,DK,0,-.07,.52).rotateX(PI)));
 for(let i=-2;i<=2;i++){BRBIG.add(glo(CN(.045,.17,4,0xffe0d0,i*.12,-.31,.35).rotateX(PI)));jaw.add(glo(CN(.045,.17,4,0xffe0d0,i*.12,.06,.35)))}
 jaw.add(glo(B(.6,.15,.45,0xa80c18,0,-.08,.15)),glo(B(.34,.1,.2,0xa80c18,0,-.17,.28)));BRBIG.add(jaw);bake(BRBIG,'bruBig');
 // Drawn over the target's body (no depth test) so the moment to dodge is always readable.
 const ov=new Map();BRBIG.traverse(o=>{if(o.isMesh){let c=ov.get(o.material);if(!c){c=o.material.clone();c.depthTest=false;ov.set(o.material,c)}o.material=c;o.renderOrder=15}})}
// Blood clot on the floor: dark wet blob with a bright core and droplets.
const BLOBM=new THREE.Group();{const glo=m=>(m.material=MB(m.material.color.getHex()),m);
 BLOBM.add(glo(SP(.34,0x9a0a1a,0,.22,0,[1.15,.7,1.15])),glo(SP(.18,0xff4050,.06,.34,.08,[1,.8,1])),glo(SP(.1,0xffb0b8,.12,.42,.12)),glo(SP(.12,0x6a0612,.4,.08,.1,[1,.6,1])),glo(SP(.09,0x6a0612,-.34,.07,-.18,[1,.6,1])),glo(SP(.07,0xc01020,.1,.06,-.4,[1,.6,1])));bake(BLOBM,'bruBlob')}
const TAT_DIM=new THREE.Color(0x6a1038),TAT_HOT=new THREE.Color(0xff3050);
// Body turns redder with k (0..1); cloned materials are per player so only that warlock glows.
function wlkTint(pl,v,k){if(!k&&!v.tinted)return;v.mats||(v.mats=new Map());
 pl.g.traverse(m=>{if(!m.isMesh||m===pl.g.userData.sel||m.userData.tat||m.material.transparent)return;const u=m.userData;
  if(k){if(!u.wlkSrc){u.wlkSrc=m.material;let r=v.mats.get(m.material);if(!r){r=m.material.clone();r.onBeforeCompile=m.material.onBeforeCompile;r.customProgramCacheKey=m.material.customProgramCacheKey;r.userData={base:r.color.clone()};v.mats.set(m.material,r)}m.material=r}}
  else if(u.wlkSrc){m.material=u.wlkSrc;delete u.wlkSrc}});
 // Green and blue are dimmed too: just adding red light to green skin would look golden.
 for(const r of v.mats.values()){const b=r.userData.base;r.color.setRGB(b.r,b.g*(1-.85*k),b.b*(1-.75*k));if(r.emissive)r.emissive.setRGB(.45*k,0,.03*k)}v.tinted=!!k}
// Feared targets (monsters and players) turn dark violet. Materials are swapped only while the frame is drawn
// (fearTint before the render, fearUntint after), so it stacks with hit flashes, rage, stealth, etc.
const FEARM=new WeakMap(),FEARSW=[],FEARC=new THREE.Color(.5,.22,.8),FEARE=new THREE.Color(0x24064a);
function fearMat(src){let r=FEARM.get(src);
 if(!r){r=src.clone();r.userData={};r.onBeforeCompile=src.onBeforeCompile;r.customProgramCacheKey=src.customProgramCacheKey;FEARM.set(src,r);src.addEventListener('dispose',()=>r.dispose())}
 if(r.color)r.color.copy(src.color).multiply(FEARC);if(r.emissive)r.emissive.copy(src.emissive).add(FEARE);r.opacity=src.opacity;return r}
function fearTintOne(g){g.traverse(m=>{if(!m.isMesh||m===g.userData.sel||m.material===SHADOW_MAT)return;FEARSW.push(m,m.material);m.material=fearMat(m.material)})}
function fearTint(){if(state=='menu')return;
 for(const e of E)if(!e.dead&&!e.pvp&&e.g.visible&&(NET.role=='guest'?e.vst|0:enemyBits(e))&1<<13)fearTintOne(e.g);
 for(const pl of PL){if(pl.down||pl.gone||stlHidden(pl))continue;const code=NET.role=='guest'?pl.wlkE|0:pl.pvpE?enemyBits(pl.pvpE)>>10:0;if(code&8)fearTintOne(pl.g)}}
function fearUntint(){for(let i=0;i<FEARSW.length;i+=2)FEARSW[i].material=FEARSW[i+1];FEARSW.length=0}
// Terrified face floating over a feared target.
const FEARFACE=new THREE.Sprite(new THREE.SpriteMaterial({depthTest:false,depthWrite:false,transparent:true,opacity:.65,map:canvasTex(128,(g,r)=>{
 const oval=(x,y,rx,ry,fill,line)=>{g.beginPath();g.ellipse(x*r,y*r,rx*r,ry*r,0,0,Math.PI*2);g.fillStyle=fill;g.fill();if(line){g.lineWidth=line*r;g.strokeStyle='#1c0630';g.stroke()}};
 oval(0,0,.84,.9,'#b78ae8',.09);
 // Wide eyes with tiny pupils, raised worried brows and a gaping mouth.
 for(const s of[-1,1]){oval(s*.33,-.17,.23,.28,'#ffffff',.06);oval(s*.3,-.15,.06,.07,'#1c0630');
  g.beginPath();g.moveTo(s*.1*r,-.67*r);g.quadraticCurveTo(s*.28*r,-.5*r,s*.6*r,-.48*r);g.lineWidth=.09*r;g.lineCap='round';g.strokeStyle='#1c0630';g.stroke()}
 oval(0,.46,.25,.31,'#2a0440',.07);oval(0,.62,.15,.1,'#8a2a6a');
 // Cold sweat drop.
 g.beginPath();g.moveTo(.72*r,-.78*r);g.quadraticCurveTo(.98*r,-.38*r,.76*r,-.32*r);g.quadraticCurveTo(.52*r,-.38*r,.72*r,-.78*r);g.fillStyle='#8ad8ff';g.fill();g.lineWidth=.05*r;g.stroke()})}));
noMip(FEARFACE.material.map);FEARFACE.renderOrder=20;
// Floating grimoire, tattoos that light up and the channel / leap look.
function wlkPlayerFx(pl,dt){let v=BRV.get(pl);
 if(!v){v={lit:0,tat:own(new THREE.MeshBasicMaterial({color:TAT_DIM.getHex()})),tats:[]};BRV.set(pl,v);
  pl.g.traverse(o=>{if(o.userData.book){v.book=o;v.by=o.position.y}if(o.userData.tat){o.material=v.tat;v.tats.push(o)}if(o.userData.page)(v.pages||(v.pages=[])).push(o)})}
 const p=pl.p,t=T/TS,st=NET.role=='guest'?pl.wlkSt|0:wlkStateOf(pl),alive=!pl.down&&!pl.gone,leap=alive&&st==100,ch=alive&&st>0&&st<100?st/99:0;
 if(v.lit>0)v.lit-=dt;
 const hot=!alive?0:leap?1:ch?.35+.65*ch:v.lit>0?Math.min(1,v.lit*3):.08+.06*Math.sin(t*2);
 v.tat.color.copy(TAT_DIM).lerp(TAT_HOT,hot);
 if(v.book){v.book.position.y=v.by+Math.sin(t*2.6)*.1;v.book.rotation.z=Math.sin(t*1.7)*.12;
  if(v.pages)v.pages.forEach((q,i)=>q.rotation.z=(i-1)*.35+Math.sin(t*(ch?22:3)+i*2)*.22)}
 wlkTint(pl,v,leap?1:ch);
 if(!alive||stlHidden(pl))return;
 if(v.book&&often(hot>.5?24:7,dt))glow(p.x+Math.sin(pl.g.rotation.y+.7)*.9+rnd(-.2,.2),rnd(1,1.7),p.z+Math.cos(pl.g.rotation.y+.7)*.9+rnd(-.2,.2),Math.random()<.5?BLOODL:0x9040d0,{vy:.7,size:.25,life:.45});
 if(ch){
  // Red energy drawn in from all around, thicker and brighter as the channel advances.
  for(let i=Math.floor(dt*(25+110*ch)+Math.random());i>0;i--){const a=rnd(0,PI*2),d=rnd(2,4.5),life=rnd(.25,.45),y=rnd(.1,2.6);
   glow(p.x+Math.cos(a)*d,y,p.z+Math.sin(a)*d,Math.random()<.3?BLOODD:BLOOD,{vx:-Math.cos(a)*d/life,vz:-Math.sin(a)*d/life,vy:(1.2-y)/life,size:rnd(.25,.5),life,grow:-.4})}
  if(often(30,dt))glow(p.x,1.2,p.z,BLOOD,{size:1.2+2.6*ch,life:.12,alpha:.25+.4*ch})}
 if(leap){for(let i=0;i<5;i++)glow(p.x+rnd(-.5,.5),rnd(.2,2),p.z+rnd(-.5,.5),i%2?BLOOD:BLOODD,{size:rnd(.6,1.2),life:rnd(.25,.5),alpha:.9});spray(p.x,1,p.z,BLOOD,2,4)}}
function wlkFxTick(dtGame){const dt=dtGame/TS,t=T/TS,seen=new Set(),yaw=Math.atan2(off.x,off.z);
 for(const pl of PL)if(pl.w==14)wlkPlayerFx(pl,dt);
 for(const pl of BRV.keys())if(!PL.includes(pl))BRV.delete(pl);
 const put=(key,base)=>{let m=BRS.get(key);if(!m){m=base.clone();S.add(m);BRS.set(key,m)}seen.add(key);return m};
 // code = enemyBits>>10: curse stacks (3 bits), feared (1 bit), detonation progress (4 bits).
 const marks=(key,p,code,r,y,top)=>{const n=code&7,det=code>>4&15;
  for(let i=0;i<n;i++){const m=put(key.bs?key.bs[i]:(key.bs=Array.from({length:6},()=>({})))[i],BRSK),a=t*2.2+i*PI*2/n;
   m.position.set(p.x+Math.cos(a)*r,y+Math.sin(t*5+i)*.08,p.z+Math.sin(a)*r);m.rotation.y=yaw;m.scale.setScalar(1.15);
   if(often(14,dt))glow(m.position.x,m.position.y,m.position.z,Math.random()<.5?BLOOD:BLOODD,{vy:.5,size:rnd(.25,.45),life:.35,alpha:.6})}
  // The big skull grows with the stacks: 1 stack = small, 6 = huge.
  if(det){const k=(det-1)/14,m=put(key.bb||(key.bb={}),BRBIG),open=1-k,jaw=m.getObjectByName('jaw'),sz=(.5+.2*Math.max(1,n))*(1+.25*k),hy=top-1.1+(sz-1)*.45,u=m.userData;
   m.position.set(p.x+(k>.7?rnd(-.06,.06):0),hy,p.z);m.rotation.y=yaw;m.scale.setScalar(sz);jaw.position.y=-.28-.55*open;jaw.rotation.x=.55*open;
   glow(p.x,hy,p.z,0x8a0612,{size:2.2*sz,life:.1,alpha:.25+.3*k});
   if(often(14+30*k,dt))glow(p.x+rnd(-.8,.8)*sz,hy+rnd(-.7,.7)*sz,p.z+rnd(-.8,.8)*sz,BLOOD,{vy:.5,size:rnd(.3,.7)*sz,life:.35});
   // Blood spiralling up from the ground into the skull, over a shrinking summoning circle.
   for(let i=0;i<2;i++){const h=(t*1.4+i*.5)%1,a=t*7+i*PI,rr=(1-h)*(.6+.12*n);glow(p.x+Math.cos(a)*rr,.15+h*(hy-.5),p.z+Math.sin(a)*rr,i?BLOODL:BLOOD,{size:.45,life:.3})}
   if(!(t<u.nx&&u.nx-t<1)){u.nx=t+.3;decal('rune',p.x,p.z,1.1+.22*n,0xb00818,{life:.45,spin:5,from:1.25,alpha:.75})}}
  // Feared: trembling face of terror above the head (higher while the detonation skull is there).
  if(code&8){const m=put(key.ff||(key.ff={}),FEARFACE),s=.95*(1+Math.sin(t*14)*.07);
   m.position.set(p.x+Math.sin(t*37)*.07,top+(det?1.6:-.35)+Math.sin(t*6)*.08,p.z);m.scale.set(s,s,1);
   if(often(16,dt))glow(p.x+rnd(-.4,.4),y+.5,p.z+rnd(-.4,.4),Math.random()<.5?0xc070ff:0x30104a,{vy:1.6,size:rnd(.3,.55),life:.45})}};
 for(const e of E)if(!e.dead&&!e.pvp&&e.g.visible){const code=(NET.role=='guest'?e.vst|0:enemyBits(e))>>10;if(code)marks(e,e.g.position,code,e.cr+.55,1.3*e.t.s+.4,2.4*e.t.s+1.7)}
 for(const pl of PL){if(pl.down||pl.gone||stlHidden(pl))continue;const code=NET.role=='guest'?pl.wlkE|0:pl.pvpE?enemyBits(pl.pvpE)>>10:0;if(code)marks(pl,pl.p,code,1.15,2,4.3)}
 for(const[key,m]of BRS)if(!seen.has(key)){kill(m);BRS.delete(key)}
 // Blood clots: bob, pulse, blink when about to vanish; guests also drop them on their own timer.
 for(const[id,v]of BLV){v.t-=dtGame;if(v.t<=0){kill(v.m);BLV.delete(id);continue}
  const left=v.t/TS,blink=left<1.5&&Math.sin(t*22)>0;v.jt+=dt;
  // Hop out of the corpse to the side, land, bounce once and settle; a sound on each take-off and landing.
  if(v.jt<0){v.m.visible=false;continue}
  let y=.05+Math.sin(t*3+id)*.05,px=v.x,pz=v.z;
  if(v.jt<BLJ){if(v.ph<1){v.ph=1;SFX.wlkhop()}const k=v.jt/BLJ;px=v.sx+(v.x-v.sx)*k;pz=v.sz+(v.z-v.sz)*k;y=.05+4*2.2*k*(1-k)}
  else if(v.jt<BLJ+BLB2){if(v.ph<2){v.ph=2;SFX.wlkland();glow(v.x,.2,v.z,BLOODL,{size:1.3,life:.2});wlkGore(v.x,v.z,.5,2)}const k=(v.jt-BLJ)/BLB2;y=.05+4*.55*k*(1-k)}
  else if(v.ph<3){v.ph=3;SFX.wlkland()}
  v.m.visible=!blink;
  v.m.position.set(px,y,pz);v.m.rotation.y=t*.8+id;v.m.scale.setScalar(BLSC*(1+Math.sin(t*6+id)*.07));
  if(v.jt>=BLJ+BLB2&&often(5,dt))glow(v.x+rnd(-.2,.2),.3,v.z+rnd(-.2,.2),Math.random()<.5?BLOOD:BLOODL,{vy:rnd(.6,1.2),size:rnd(.18,.3),life:.6,alpha:.7})}
 wlkShotFx(dt,t)}
// Living look of the blood shots in flight: spinning droplets, a throbbing core and drips falling to the floor.
function wlkShotFx(dt,t){for(const[k,m]of liveShots()){if(k!=22&&k!=23)continue;const big=k==23,p=m.position,o=m.getObjectByName('orbit');
 if(o){o.rotation.y=t*(big?9:14);o.rotation.x=Math.sin(t*5)*.5}m.scale.setScalar(1+Math.sin(t*18)*(big?.08:.12));
 if(often(big?40:10,dt))streak(p.x+rnd(-.5,.5),p.y,p.z+rnd(-.5,.5),Math.random()<.5?BLOOD:BLOODD,rnd(-1,1),rnd(-1,2),rnd(-1,1),{grav:18,life:.35,w:big?.1:.06});
 if(big){for(let i=0;i<2;i++){const a=t*12+i*PI;glow(p.x+Math.cos(a)*1.1,p.y+Math.sin(a)*.5,p.z+Math.sin(a)*1.1,BLOODL,{size:.45,life:.3})}
  if(often(14,dt))smoke(p.x,p.y,p.z,0x2a0208,{size:1,life:.5})}}}

// --- Painted blood and spell meshes (cosmetic) ---
// Irregular pool: dark clotted rim, wet red centre, droplets around it and a few glints.
const BRPOOL=[0,1,2].map(v=>canvasTex(256,(g,r)=>{
 const blob=(x,y,rad,col,wob,s)=>{g.fillStyle=col;g.beginPath();for(let i=0;i<=40;i++){const a=i%40/40*Math.PI*2,q=rad*(1-wob+wob*2*hsh(i%40+v*50,s));g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.fill()};
 blob(0,0,r*.74,'rgba(48,0,4,.92)',.2,1);blob(0,0,r*.6,'rgba(110,4,12,.95)',.18,2);blob(r*.08,-r*.05,r*.36,'rgba(165,10,22,.9)',.25,3);
 for(let i=0;i<16;i++){const a=hsh(i,v+4)*Math.PI*2,d=r*(.68+.24*hsh(i,v+5));blob(Math.cos(a)*d,Math.sin(a)*d,r*(.025+.06*hsh(i,v+6)),'rgba(80,2,8,.9)',.15,i+7)}
 for(let i=0;i<7;i++){g.fillStyle='rgba(255,150,150,'+(.25+.35*hsh(i,v+8))+')';g.beginPath();g.arc((hsh(i,v+9)-.5)*r*.8,(hsh(i,v+10)-.5)*r*.8,r*(.012+.022*hsh(i,v+11)),0,7);g.fill()}}));
// Trail on the floor: pools plus a translucent strip (and rounded ends) that marks exactly where it takes effect.
function wlkTrailMesh(x0,z0,x1,z1,dur,caps,wid=WARLOCK.jump.trailWidth){const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),w=wid,g=new THREE.Group();
 g.position.set((x0+x1)/2,0,(z0+z1)/2);g.rotation.y=Math.atan2(dx,dz);
 const mat=(c,op,extra)=>fx(c,op,{depthWrite:false,...extra}),fill=mat(0xff2438,.28),edge=mat(0xffd0d8,.85),pools=BRPOOL.map(map=>mat(0xffffff,1,{map}));
 const add=(ge,m,x,y,z,order,sx=1,sy=1)=>{const q=flat(ge,m,x,y,z);q.scale.set(sx,sy,1);q.renderOrder=order;g.add(q);return q};
 const n=Math.max(1,Math.ceil(l/.55));
 for(let i=0;i<n;i++){const s=w*rnd(.66,.84);add(geo('Plane',2,2),pools[(Math.random()*3)|0],rnd(-.15,.15),.045+Math.random()*.01,-l/2+(i+.5)*l/n,1,s,s).rotation.z=rnd(0,PI*2)}
 add(geo('Plane',1,1),fill,0,.12,0,2,w*2,l);
 for(const sx of[-1,1])add(geo('Plane',1,1),edge,sx*(w-.04),.13,0,2,.08,l);
 for(const[bit,a,z]of[[1,0,-l/2],[2,PI,l/2]])if(caps&bit){add(geo('Circle',w,20,a,PI),fill,0,.12,z,2);add(geo('Ring',w-.08,w,20,1,a,PI),edge,0,.13,z,2)}
 let last=0,acc=0;
 vobj(g,dur,(q,k)=>{const left=Math.min(1,(1-k)*12),pulse=.75+.25*Math.sin(q.t*6);
  fill.opacity=.28*pulse*left;edge.opacity=.85*pulse*left;for(const m of pools)m.opacity=Math.min(1,(1-k)*3);
  // Bubbles and red vapour while the blood is fresh.
  acc+=(q.t-last)*l*1.6;last=q.t;
  for(;acc>=1;acc--){const u=Math.random(),side=rnd(-w,w)*.7,x=x0+dx*u+dz/(l||1)*side,z=z0+dz*u-dx/(l||1)*side;
   glow(x,.12,z,Math.random()<.6?BLOOD:BLOODL,{vy:rnd(.3,1.1),size:rnd(.16,.38),life:rnd(.4,.8),alpha:.7*(1-k)})}})}
// Big spectral skull that surges upwards, snapping its jaw, and fades into the air.
function wlkSoul(x,z,size,y,rise,life){const m=BRBIG.clone(),jaw=m.getObjectByName('jaw');
 vobj(m,life,(q,k)=>{m.position.set(x,y+rise*(1-(1-k)*(1-k)),z);m.rotation.y=Math.atan2(off.x,off.z);m.scale.setScalar(size*Math.min(1,k*6+.3)*(1-k*k*k));jaw.position.y=-.28-.45*Math.abs(Math.sin(q.t*14))})}
// Ring of blood-crystal spikes bursting out of the ground.
function wlkSpikes(x,z,r,n,h,life){const g=new THREE.Group();g.position.set(x,0,z);
 for(let i=0;i<n;i++){const a=i/n*PI*2+rnd(-.2,.2),d=r*rnd(.8,1.05),s=h*rnd(.6,1.25),m=new THREE.Group();m.position.set(Math.sin(a)*d,0,Math.cos(a)*d);m.rotation.set(.4,a,0,'YXZ');
  m.add(mesh(geo('Cone',.22,1,5),0,0,.5,0,MB(i%2?0x8a0612:BLOODD)),mesh(geo('Cone',.09,.55,4),0,0,.85,0,MB(BLOODL)));m.userData.s=s;g.add(m)}
 vobj(g,life,(q,k)=>{const up=Math.min(1,q.t/.12)*Math.min(1,(1-k)*3);for(const m of g.children)m.scale.set(up,m.userData.s*up+.001,up)})}
// Droplets thrown in an arc that leave small pools where they land.
function wlkGore(x,z,r,n){spray(x,1.2,z,BLOOD,n*3,4+r*2,{grav:20,life:.6,w:.1});spray(x,1,z,BLOODD,n*2,3+r*1.5,{grav:22,life:.7,w:.13});
 for(let i=0;i<n;i++){const a=rnd(0,PI*2),d=r*rnd(.35,1.1);decal('splat',x+Math.cos(a)*d,z+Math.sin(a)*d,rnd(.25,.6),0x5a040c,{life:rnd(2,3.5),alpha:.85,from:.4})}}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX,{
 wlkblob(id,x,z,sx,sz){if(BLV.has(id))return;if(sx==null){sx=x;sz=z}const m=BLOBM.clone();m.position.set(sx,.05,sz);m.visible=false;S.add(m);BLV.set(id,{m,x,z,sx,sz,jt:-rnd(0,.2),t:WARLOCK.clot.dur*TS,ph:0});
  glow(sx,.4,sz,BLOODL,{size:1.2,life:.25});decal('splat',sx,sz,.7,BLOODD,{life:1.2,alpha:.7,from:.3})},
 // how: 0 expired, 1 picked up by the warlock, 2 stomped by an enemy.
 wlkblobend(id,x,z,how){const v=BLV.get(id);if(v){kill(v.m);BLV.delete(id)}
  if(how==1){glow(x,.6,z,0xff7080,{size:2.4,life:.3});decal('wave',x,z,1.3,0xff4050,{from:.2,life:.35});for(let i=0;i<6;i++)glow(x+rnd(-.3,.3),.3,z+rnd(-.3,.3),i%2?BLOODL:BLOOD,{vy:rnd(1.5,3),size:rnd(.25,.45),life:.5})}
  else if(how==2){wlkGore(x,z,.8,3);glow(x,.5,z,BLOODL,{size:1.6,life:.2})}
  else puff(x,z,.3,0x4a0810,4)},
 wlklit(i,dur){const pl=PL[i],v=pl&&BRV.get(pl);if(v)v.lit=Math.max(v.lit,dur)},
 wlkhit(x,z,big){glow(x,1.2,z,BLOODL,{size:big?2.6:1.2,life:.18});decal('wave',x,z,big?1.8:.9,0xff3040,{from:.2,life:.25});
  wlkGore(x,z,big?1.5:.7,big?6:2);if(big){pillar(x,z,BLOOD,{r:.55,h:3,life:.3});puff(x,z,.5,0x4a0810,6)}},
 wlkdet(x,z,n){const r=1.8+n*.22;explosion(x,z,r,0xd01020,0xff6050);pillar(x,z,BLOOD,{r:.8+n*.1,h:4+n*.9,life:.7});pillar(x,z,0xffb0a0,{r:.35,h:5+n,life:.35});
  decal('splat',x,z,r,BLOODD,{life:3,alpha:.85});decal('crack',x,z,r*1.1,0x1a0204,{life:3.5,alpha:.85,from:.5});decal('rune',x,z,r,0xff2030,{life:.9,spin:-6,from:.4});
  wlkSoul(x,z,.5+.2*n,2.2,2.5,.9);wlkSpikes(x,z,r*.6,5+n,.7+n*.14,.9);wlkGore(x,z,r,5+n);
  for(let i=0;i<12;i++){const a=i*PI/6;streak(x,2.6,z,i%2?0xffe0d0:BLOODL,Math.cos(a)*12,rnd(-2,7),Math.sin(a)*12,{life:.45,w:.11})}quake(x,z,.2+n*.06)},
 wlkblast(x,z,r){explosion(x,z,r,0xb00818,0xff5060);decal('splat',x,z,r*.75,BLOODD,{life:3,alpha:.8});decal('crack',x,z,r*.9,0x1a0204,{life:3.5,alpha:.85,from:.4});
  decal('rune',x,z,r,0x9030c0,{life:1.1,spin:7,from:.3});decal('wave',x,z,r*1.1,0xc070ff,{from:.05,life:.7,alpha:.8});
  wlkSpikes(x,z,r*.45,9,1.3,.9);wlkSpikes(x,z,r*.85,16,1,1.1);wlkSoul(x,z,1.7,1.8,2.2,.9);wlkGore(x,z,r*.7,10);
  puff(x,z,r*.4,0x4a0810,26);for(let i=0;i<26;i++){const a=i/26*PI*2;smoke(x+Math.cos(a)*r*.3,.4,z+Math.sin(a)*r*.3,i%2?0x2a0630:0x3a040a,{vx:Math.cos(a)*r*1.2,vz:Math.sin(a)*r*1.2,size:1.2,life:.65,vy:.8})}quake(x,z,.4)},
 wlktrail(x0,z0,x1,z1,dur,caps,wid){wlkTrailMesh(x0,z0,x1,z1,dur,caps,wid);spray((x0+x1)/2,.3,(z0+z1)/2,BLOOD,5,4,{grav:18})},
 wlkfear(x,z){implode(V(x,0,z),0x7030a0,18,1.8);glow(x,2.4,z,0xc070ff,{size:2,life:.35});wlkSoul(x,z,.6,2.4,1.3,.8);decal('rune',x,z,1.3,0x9030c0,{life:.8,spin:-8,from:1.5})}});
classHooks({end:wlkEnd,tick:wlkTick,reset:wlkReset});
defClass(14,{skill:wlkSkill,pose:['raise',0,0],payHp:()=>true,guard:i=>{if(i==1&&P.up[i]&&!wlkMarked(P).length){if(P===LP)pop(P.p,lk('passive.no_marks'),'#c9a0ff');return true}}});
defSpeed(pl=>pl.chan&&pl.chan.k=='deton'?nv(WARLOCK.detonate,1).vel:1);
defStatus({fields:{slowW:0,_fear:0,fearSrc:null,cu:null,bdot:null,det:null},holds:['slowW'],tick:wlkStatus,slow:e=>e.slowW>0?e.slowWk??WARLOCK.jump.trailSlow:null});
defClass(14,{attack:wlkAttack,busy:()=>!!P.wj,noDash:()=>!!P.wj});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(14,{tips:({WARLOCK,ARENA_SETTINGS,sk})=>[
[tl('skill.blood_ball'),tl('skill.thick_blood_ball_toward_the_cursor',[WARLOCK.ball.range,nr((WARLOCK.ball.damage+(P.ap||0)*WARLOCK.ball.ap)*sk),apTxt(WARLOCK.ball.ap*sk),WARLOCK.ball.pulses,rt(WARLOCK.ball.dur),WARLOCK.ball.charges,rt(WARLOCK.jump.trailDur),nr((1-WARLOCK.jump.trailSlow)*100)])],
[tl('skill.detonate_marks'),tl('skill.you_channel_for_s_while_moving',[rt(WARLOCK.detonate.channel),nr(WARLOCK.detonate.vel*100),nr((WARLOCK.detonate.damage+(P.ap||0)*WARLOCK.detonate.ap)*sk),apTxt(WARLOCK.detonate.ap*sk),nr(WARLOCK.detonate.extra*100),nr(WARLOCK.healMark*100*arHeal()),nr(WARLOCK.clot.health*100*arHeal()),rt(WARLOCK.clot.healDur),rt(WARLOCK.clot.dur)])],
[tl('skill.fear_leap'),tl('skill.you_charge_toward_the_cursor_on',[WARLOCK.jump.dist,WARLOCK.jump.radius,nr((WARLOCK.jump.damage+(P.ap||0)*WARLOCK.jump.ap)*sk),apTxt(WARLOCK.jump.ap*sk),WARLOCK.jump.charges,rt(WARLOCK.jump.fear),ARENA.on?tl('skill.against_rival_orcs_s',[rt(WARLOCK.jump.fear*ARENA_SETTINGS.controls)]):'',nr((1-WARLOCK.jump.fearVel)*100),rt(WARLOCK.jump.trailDur),WARLOCK.jump.trailCharges,nr((1-WARLOCK.jump.trailSlow)*100)])]]});
defClass(14,{basicTip:()=>tl('levelup.throws_a_blood_ball_toward_the',[WARLOCK.orb.range,nr(WARLOCK.curse.damage+(P.ap||0)*WARLOCK.curse.ap),apTxt(WARLOCK.curse.ap),WARLOCK.curse.dur,WARLOCK.curse.max])});
defClass(14,{weaponName:'levelup.warlock_s_book'});

// Aim preview: the blood ball is a line, the jump is a thin line. Returns null for the curse detonation.
function warlockAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const ball = nv(WARLOCK.ball, 0);
    return { line: ball.range, wide: ball.radius * 2, c: 0xc01020 };
  }
  if (skillIndex === 2) {
    return { line: nv(WARLOCK.jump, 2).dist, wide: 1.2, c: 0x9030c0 };
  }
  return null;
}

// Skills cost a share of max health instead of mana.
function warlockSkillCost(skillIndex) {
  const maxHealth = (P && P.max) || 100;
  return Math.ceil(maxHealth * WARLOCK.healthCost[skillIndex]);
}

// The generic bot holds the detonation back until the target carries at least 3 curses.
function warlockBotShouldSkip(bot, skillIndex, target) {
  const isDetonation = skillIndex === 1;
  const targetIsWellCursed = target && curseOf(target, bot) >= 3;
  return isDetonation && !targetIsWellCursed;
}

defClass(14, {
  mesh: 19,
  noMana: 1,
  aim: warlockAimSpec,
  cost: warlockSkillCost,
  botSkip: warlockBotShouldSkip,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(14,{passive:{ic:'☠️',n:tl('passive.curse'),d:()=>tl('passive.your_basic_attack_blood_ball_and',[nr(WARLOCK.curse.damage+(P.ap||0)*WARLOCK.curse.ap),apTxt(WARLOCK.curse.ap),WARLOCK.curse.dur,WARLOCK.curse.max])}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(32,(L,s,f1)=>{
 if(P.fearT>0)L.push({id:'fear',ic:'😱',n:tl('buff.feared'),v:'',t:P.fearT,T:Math.max(P.fearT,WARLOCK.jump.fear*TS),c:'#c070ff',tip:tl('buff.feared_desc',[nr((1-(P.pvpE&&P.pvpE.fearK||WARLOCK.jump.fearVel))*100),s(P.fearT)])});});
