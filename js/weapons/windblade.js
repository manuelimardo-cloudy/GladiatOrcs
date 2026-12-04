// Windblade Master (weapon 15): three-hit combo with a piercing wind cut, wind clones and an airborne leap.
// WINDBLADE is defined in balance_orcs.js. Times there are in seconds (multiplied by TS when used); "damage" is the damage (a list per level for skills).
// "Orcs" are rival players (arena proxies, e.pvp); everything else is a monster.
// Bleeds live on the target, one entry per stack: e.wbb=[{ow,src,n,iv,t,per}]. Stolen speed is e.wbsT / e.wbsK.
// WBS: wind cuts in flight, WBK: returning dash clones, WBG: leap clones (host/solo only). WBV, WBM: visuals (everyone).
const WBS=[],WBK=[],WBG=[],WBV=new Map(),WBM=new Map();
const WIND=0x80ffd0,WINDL=0xe8fff6,WINDD=0x2aa882,WRED=0xff4050,WGRN=0x50ff80;

const wbDmg=(base,ap)=>(base+(P.ap||0)*ap)*skillDmgMult();
// Total damage of one bleed stack; empowered cuts (skill 2) multiply it.
const windBleedTot=(emp=false)=>(WINDBLADE.bleed.damage+(P.ap||0)*WINDBLADE.bleed.ap)*(emp?1+(P.wbB||0):1);
const windBuffExtra=()=>{const c=nv(WINDBLADE.cuts,1);return c.extra+apAdd(c.apExtra)};
const windStealK=(pl=P)=>Math.min(.9,WINDBLADE.passive.steal+(pl.ap||0)*WINDBLADE.passive.apSteal);
// Movement speed bonus: the passive (AP) plus whatever speed is currently stolen.
const windMs=pl=>(pl.w==15?(pl.ap||0)*WINDBLADE.passive.apVel:0)+(pl.wbsT>0?pl.wbsK||0:0);
const windBusy=pl=>!!(pl.wbd||airborne(pl));

// --- Basic attack: two plain slashes, then a wind cut that leaves the blade recharging ---
// The combo's third hit is channelled first (P.wbW={t,a}): the Windblade can keep moving, but stays aimed at a locked angle that
// everyone sees marked on the ground, and the cut flies when it ends. Empowered cuts (skill 2) come out at once.
function windAttack(){const c=WINDBLADE.combo,emp=P.wbN>0;
 if(!(P.wbT>0))P.wbC=0;
 if(emp){if(--P.wbN<=0)P.wbBT=0;windRelease(true);return}
 if(P.wbC==2){const t=c.warning*TS;P.wbW={t,a:P.g.rotation.y};
  // The combo is kept until the cut flies, so a cancelled channel doesn't lose the third hit.
  P.atk=t;P.wbT=t+c.window*TS;P.sw=P.aimT=0;P.dest=null;P.cast={k:'raise',t,d:t};SFX.windwarn();return}
 const w=WPN[P.w];slash(w);SFX.swing();
 arcHit(w.arc,w.rng,atkDmg()*c.dm[P.wbC],.15,.8,windSteal,true);
 P.wbC=(P.wbC|0)+1;P.wbT=c.window*TS;
 if(WINDBLADE.deflect.active){P.wbP=WINDBLADE.deflect.window*TS;windDeflect()}}

// The wind cut leaves the blade: the combo starts over and the blade recharges.
function windRelease(emp){P.wbC=0;P.wbT=0;P.atk=P.wbR=WINDBLADE.combo.cooldown*TS;windShot(emp)}
function windChannelTick(dt){const w=P.wbW;P.g.rotation.y=w.a;w.t-=dt;if(w.t>1e-6)return;
 P.wbW=0;P.cast=null;P.sw=.3;windRelease(false)}
// Dashing, falling or being stunned, rooted or feared cancels the channel.
function windCancel(pl){if(pl.wbW){pl.wbW=0;pl.cast=null}}
// Channel progress (1..100), 0 if not channelling.
const windW=pl=>pl.wbW?1+Math.floor(99*Math.max(0,Math.min(1,1-pl.wbW.t/(WINDBLADE.combo.warning*TS)))):0;

// Passive: basic attacks on rival orcs steal movement speed.
function windSteal(e){if(!e.pl||e.dead||wlkDodged(e))return;const k=windStealK(),t=WINDBLADE.passive.stealDur*TS;
 const fresh=!(e.wbsT>0);e.wbsK=k;e.wbsT=t;P.wbsK=k;P.wbsT=t;
 if(fresh){const p=e.g.position;V_('windsteal',p.x,p.z);pop(p,lk('float.wind_stolen'),'#60ffd0')}}

function windBleed(e,total,src){if(e.dead||e.t.crate||wlkDodged(e))return;const c=WINDBLADE.bleed,n=Math.round(c.dur/c.every),iv=c.every*TS;
 (e.wbb||(e.wbb=[])).push({n,iv,t:iv,per:total/n,ow:P,src})}
// One bleed tick (acting player = the Windblade): heals a share of what was really taken from the target.
function windBleedTick(e,d){
 const pool=()=>e.pvp?e.pl.hp+shieldOf(e.pl):Math.max(0,e.hp);
 const before=pool();hurt(e,d,false,1);const dealt=Math.max(0,before-pool());
 if(!dealt||P.down||P.gone)return;const c=WINDBLADE.bleed;
 tmHeal(P,dealt*(e.pvp?c.healOrc:c.healMonster),'p')}
// Per target, per frame (enemyStep / arenaTick): slow and stolen speed timers, bleed ticks.
function windStatus(e,dt){if(e.slowC>0)e.slowC-=dt;if(e.wbsT>0)e.wbsT-=dt;
 if(!e.wbb||!e.wbb.length)return;
 for(const o of e.wbb){o.t-=dt;while(o.t<=1e-6&&o.n>0){o.n--;o.t+=o.iv;withPS(o.ow,o.src,()=>windBleedTick(e,o.per));if(!e.pvp&&e.dead)return}}
 if(e.wbb)e.wbb=e.wbb.filter(o=>o.n>0)}

// --- The wind cut: flies straight, pierces every enemy, stops on pillars ---
function windCutMesh(x,y,z,emp){const g=new THREE.Group(),r=WINDBLADE.cut.width*.85;
 const mat=(c,op)=>memo('wcut'+c+'_'+op,()=>new THREE.MeshBasicMaterial({color:c,opacity:op,transparent:true,depthWrite:false}));
 for(const[rad,tube,col,op,off]of[[r,.17,emp?WRED:WIND,.9,0],[r*.85,.1,emp?WGRN:WINDL,.85,-.22],[r*.68,.07,emp?WRED:WINDD,.6,-.45]]){
  const m=mesh(geo('Torus',rad,tube,5,18,PI),0,0,0,off,mat(col,op));m.rotation.x=PI/2;m.scale.set(1,.6,1);g.add(m)}
 g.position.set(x,y,z);return g}
function windShot(emp){const c=WINDBLADE.cut,a=P.g.rotation.y,m=windCutMesh(P.p.x,1.2,P.p.z,emp),src=emp?'s1':'b';m.rotation.y=a;S.add(m);
 WBS.push({m,k:emp?25:24,v:V(Math.sin(a)*c.vel,0,Math.cos(a)*c.vel),life:c.range/c.vel,d:atkDmg()*WINDBLADE.combo.dm[2],bleed:windBleedTot(emp),h:new Set(),ow:P,src});
 V_('windshot',pid(),a,emp?1:0);SFX.windshot()}
function windHit(f,e){const crit=Math.random()<CHARACTER.crit;
 basicHurt(e,f.d*rnd(.9,1.1)*(crit?CHARACTER.critMult:1),crit);
 windBleed(e,f.bleed,f.src);windSteal(e)}

// --- Returning projectiles with the plain slashes ---
function windDeflect(){if(P.wbDef>0)return;const c=WINDBLADE.deflect,w=WPN[15],R=w.rng+c.rangeExtra,half=w.arc*PI/360,a0=P.g.rotation.y;
 const inArc=q=>{const dx=q.m.position.x-P.p.x,dz=q.m.position.z-P.p.z,a=Math.atan2(dx,dz)-a0;return Math.hypot(dx,dz)<=R&&Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<=half};
 const done=q=>{P.wbDef=c.cooldown*TS;P.wbP=0;const p=q.m.position;ring(p.x,p.z,1.2,WIND);burst(p,WIND,10);SFX.hit()};
 for(const q of AW)if(!q.back&&inArc(q)){turnBack(q,q.src&&!q.src.dead?q.src.g.position:null);q.back=P;q.d*=c.dm;done(q);return}
 if(!ARENA.on)return;
 for(const L of[PA,FB,FBL,IBL,ISS,BRB,BDW,PRB])for(const q of L){if(!q.ow||ally(q.ow,P)||!inArc(q))continue;
  turnBack(q,q.ow.down||q.ow.gone?null:q.ow.p);q.ow=P;q.d*=c.dm;if(q.db)q.db*=c.dm;q.src='b';
  if(q.h)q.h=q.h instanceof Set?new Set():[];if(L===FB){q.tg=null;q.tot=0}done(q);return}}

// --- Wind clones (see-through figures; not entities, so they can't be hit) ---
const windCloneMat=new THREE.MeshLambertMaterial({color:0x9cffe0,emissive:0x1c7a60,transparent:true,opacity:.55,depthWrite:false});
function windCloneFig(x,z,ry){const g=fig({skin:0x5e7a46,cloth:0x2a3445,eye:0xffffff,w:20,tusk:1,cls:15,s:.95});
 g.traverse(m=>{if(m.isMesh&&m.material!==SHADOW_MAT)m.material=windCloneMat});g.rotation.order='YXZ';g.position.set(x,0,z);g.rotation.y=ry;return g}
// Hits every enemy near (x,z) not hit yet on this pass, and slows it.
function windSweep(x,z,hit,d){const c=nv(WINDBLADE.clone,0);
 for(const e of E){if(e.dead||hit.has(e)||wlkDodged(e))continue;const p=e.g.position;if(Math.hypot(p.x-x,p.z-z)>c.width+e.cr)continue;
  hit.add(e);V_('windhit',p.x,p.z);hurt(e,d,false);if(!e.dead&&!e.t.crate){e.slowC=c.slowDur*TS;e.slowCk=c.slow}}}

// --- Skills ---
function windSkill(i){
 if(i==0){const c=nv(WINDBLADE.clone,0),a=P.g.rotation.y,{x,z}=P.p;
  P.wbd={sx:Math.sin(a),sz:Math.cos(a),left:c.dist,x0:x,z0:z,d:wbDmg(c.damage1,c.ap1),hit:new Set()};P.dest=null;P.dash=0;
  const m=windCloneFig(x,z,a);S.add(m);
  WBK.push({m,t:c.delay*TS,d:wbDmg(c.damage2,c.ap2),hit:new Set(),far:0,ow:P,src:'s0'});return}
 if(i==1){const c=nv(WINDBLADE.cuts,1);P.wbN=c.attacks;P.wbBT=c.dur*TS;P.wbB=windBuffExtra();V_('windbuff',pid());return}
 const c=nv(WINDBLADE.jump,2),t=aimPoint(c.def,c.max),q=V(t.x,0,t.z);solid(q,PCR);clampArena(q,1);
 if(ARENA.on){const r=Math.hypot(q.x,q.z),lim=ARENA.R-PCR;if(r>lim){q.x*=lim/r;q.z*=lim/r}}
 P.wbj={x0:P.p.x,z0:P.p.z,x1:q.x,z1:q.z,a:Math.hypot(q.x-P.p.x,q.z-P.p.z)>.1?Math.atan2(q.x-P.p.x,q.z-P.p.z):P.g.rotation.y,t:0,dur:c.air*TS,d:wbDmg(c.damage,c.ap),
  cd:wbDmg(c.cloneDamage,c.cloneAp),hits:c.strikes+Math.floor((P.ap||0)*c.apStrikes)};
 P.dest=null;P.dash=0;P.wbd=null;
 // Takes off even if rooted.
 if(P.pvpE)P.pvpE._rt=0;
 V_('windjump',P.p.x,P.p.z,q.x,q.z,c.radius,c.air)}

// Skill 1 dash: cuts everything on the way; walls and pillars stop it.
function windDashTick(dt){const j=P.wbd,c=nv(WINDBLADE.clone,0),p=P.p,step=Math.min(j.left,c.vel*dt),n=Math.max(1,Math.ceil(step/.25));let stop=false;
 for(let s=0;s<n&&!stop;s++){p.x+=j.sx*step/n;p.z+=j.sz*step/n;
  const q={x:p.x,z:p.z};pushOut(nWL(q.x,q.z),q,.45);pushOut(nOB(q.x,q.z),q,.45);
  if(Math.hypot(q.x-p.x,q.z-p.z)>.02){p.x=q.x;p.z=q.z;stop=true}
  if(state!='shop'){const lim=ARENA.on?ARENA.R-PCR:AR-1,r=Math.hypot(p.x,p.z);if(r>lim){p.x*=lim/r;p.z*=lim/r;stop=true}}
  windSweep(p.x,p.z,j.hit,j.d)}
 P.g.rotation.y=Math.atan2(j.sx,j.sz);j.left-=step;
 if(stop||j.left<=1e-6){P.wbd=null;V_('winddash',j.x0,j.z0,p.x,p.z)}}
// Skill 3: airborne (untouchable) from the take-off spot to the target.
function windJumpTick(dt){const j=P.wbj;j.t+=dt;const u=Math.min(1,j.t/j.dur);
 P.p.x=j.x0+(j.x1-j.x0)*u;P.p.z=j.z0+(j.z1-j.z0)*u;P.g.rotation.y=j.a;
 if(u<1)return;P.wbj=null;windLand(j)}
function windLand(j){const c=nv(WINDBLADE.jump,2),{x,z}=P.p;V_('windland',x,z,c.radius);SFX.windland();P.sw=.3;
 for(const e of E){if(e.dead||wlkDodged(e))continue;const p=e.g.position;if(Math.hypot(p.x-x,p.z-z)>c.radius+e.cr)continue;
  const orc=!!e.pl;hurt(e,j.d,false);
  if(orc)windCloneSpawn(e,j)}}
function windCloneSpawn(e,j){const c=nv(WINDBLADE.jump,2),n=WBG.length,a=n*2.4,x=P.p.x+Math.cos(a)*1.2,z=P.p.z+Math.sin(a)*1.2,m=windCloneFig(x,z,j.a);S.add(m);
 WBG.push({m,tg:e,hits:j.hits,d:j.cd,t:.25*TS,sw:0,life:c.cloneHealth*TS,ow:P,src:'s2'});V_('windpuff',x,z)}

function windEnd(pl){windCancel(pl);pl.wbd=pl.wbj=null;pl.wbN=pl.wbBT=pl.wbsT=pl.wbsD=pl.wbR=pl.wbT=pl.wbC=pl.wbP=pl.wbDef=0}
// Per frame for the acting player (updPlayer): timers and the projectile-return window.
function windPlayerTick(dt){
 const e=P.pvpE;P.wbsD=e&&e.wbsT>0?e.wbsT:0;P.wbsDK=P.wbsD?e.wbsK:0;
 if(P.wbsT>0)P.wbsT-=dt;if(P.w!=15)return;
 if(P.wbT>0){P.wbT-=dt;if(P.wbT<=0)P.wbC=0}if(P.wbR>0)P.wbR-=dt;if(P.wbDef>0)P.wbDef-=dt;
 if(P.wbBT>0){P.wbBT-=dt;if(P.wbBT<=0)P.wbN=0}
 if(P.wbP>0){P.wbP-=dt;windDeflect()}
 if(P.wbW)windChannelTick(dt)}

// Host/solo simulation: cuts and clones.
function windTick(dt){
 for(let i=WBS.length-1;i>=0;i--){const f=WBS[i];withPS(f.ow,f.src,()=>{const p=f.m.position,t=Math.min(dt,Math.max(0,f.life)),n=Math.max(1,Math.ceil(f.v.length()*t/.4));let wall=false;
  for(let s=0;s<n&&!wall;s++){p.addScaledVector(f.v,t/n);wall=inPillar(p);
   const cut=e=>{if(!e.dead&&!f.h.has(e)&&!wlkDodged(e)&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<WINDBLADE.cut.width+e.cr){f.h.add(e);windHit(f,e)}};
   // An empowered cut is tagged as a skill, but it is still the basic attack: totems take it as one.
   for(const e of E)e.tot?tmRun('b',null,()=>cut(e)):cut(e)}
  f.life-=dt;if(wall||f.life<=0){S.remove(f.m);WBS.splice(i,1)}})}
 // The clone left behind by the dash flies back to its owner, cutting on the way.
 for(let i=WBK.length-1;i>=0;i--){const k=WBK[i];if(k.ow.down||k.ow.gone){kill(k.m);WBK.splice(i,1);continue}
  if(k.t>0){k.t-=dt;continue}
  withPS(k.ow,k.src,()=>{const c=nv(WINDBLADE.clone,0),p=k.m.position,dx=P.p.x-p.x,dz=P.p.z-p.z,d=Math.hypot(dx,dz),step=Math.min(d,c.velClone*dt),n=Math.max(1,Math.ceil(step/.25)),x0=p.x,z0=p.z;
   if(d>.01){k.m.rotation.y=Math.atan2(dx,dz);for(let s=0;s<n;s++){p.x+=dx/d*step/n;p.z+=dz/d*step/n;windSweep(p.x,p.z,k.hit,k.d)}}
   k.far+=step;if(step>.05)V_('winddash',x0,z0,p.x,p.z);
   if(d-step<.4||k.far>60){V_('windpuff',p.x,p.z);kill(k.m);WBK.splice(i,1)}})}
 // Leap clones chase their orc (or the closest one) and strike a few times before fading.
 for(let i=WBG.length-1;i>=0;i--){const k=WBG[i];withPS(k.ow,k.src,()=>{const c=nv(WINDBLADE.jump,2),p=k.m.position;k.life-=dt;k.t-=dt;k.sw=Math.max(0,k.sw-dt);
  if(!k.tg||k.tg.dead)k.tg=nearest(E,p,posE);
  const e=k.tg;let mov=false;
  if(e&&!e.dead){const dx=e.g.position.x-p.x,dz=e.g.position.z-p.z,d=Math.hypot(dx,dz)||.01,reach=c.rangeClone+e.cr;k.m.rotation.y=Math.atan2(dx,dz);
   if(d>reach){const sp=CHARACTER.speed*(1+(P.msB||0))*(1+(WPN[15].ms||0))*(1+windMs(P))*c.velClone,step=Math.min(d-reach*.8,sp*dt);p.x+=dx/d*step;p.z+=dz/d*step;mov=true}
   else if(k.t<=0&&k.hits>0&&!wlkDodged(e)){k.hits--;k.t=c.every*TS;k.sw=.3;V_('windhit',e.g.position.x,e.g.position.z);hurt(e,k.d,false)}}
  anim(k.m,mov,k.sw);
  if(P.down||P.gone||k.life<=0||k.hits<=0&&k.sw<=0){V_('windpuff',p.x,p.z);kill(k.m);WBG.splice(i,1)}})}}
function windReset(){for(const v of WBV.values())if(v.mark)kill(v.mark);for(const f of WBS)S.remove(f.m);for(const k of[...WBK,...WBG])kill(k.m);WBS.length=WBK.length=WBG.length=0;for(const m of WBM.values())kill(m);WBM.clear();WBV.clear()}

// HUD (left edge): combo pips and projectile-return recharge (own or watched player), plus your own "no wind" warning.
function windHud(){const box=$('wbhud'),on=P.w==15&&!P.down;css(box,'display',on?'':'none');
 css($('wbnowind'),'display',on&&P===LP&&P.wbR>0?'block':'none');if(!on)return;
 const c=WINDBLADE.combo,emp=P.wbN>0,n=P.wbT>0?P.wbC|0:0;
 box.querySelectorAll('b').forEach((el,i)=>{const k=emp?'next':i<n?'done':i==n?'next':'';if(el.className!==k)el.className=k});
 txt(box.querySelector('span'),emp?tl('windblade.wind_cuts',[P.wbN]):n==2?tl('windblade.next_wind_cut'):tl('windblade.next_slash',[n+1,c.dm.length]));
 // Time left to chain the next hit before the combo starts over.
 css(box.querySelector('i'),'width',(!emp&&n?Math.max(0,Math.min(1,P.wbT/(c.window*TS)))*100:0).toFixed(1)+'%');windDeflectHud()}
// Projectile return: ready, or seconds left with a bar that fills back up.
function windDeflectHud(){const d=WINDBLADE.deflect,el=$('wbdef'),left=Math.max(0,P.wbDef||0),k=left>0?'cd':'';
 css(el,'display',d.active?'':'none');if(el.className!==k)el.className=k;
 txt(el.querySelector('span'),left>0?tl('windblade.return_cooldown',[(left/TS).toFixed(1).replace('.',I18N.dec)]):tl('windblade.return_ready'));
 css(el.querySelector('i'),'width',(100*Math.max(0,1-left/(d.cooldown*TS))).toFixed(1)+'%')}

// --- Visuals (host and guests) ---
// What travels in the snapshot per player: leap progress (bits 0-6), empowered cuts left (7-9), blade recharge left (10-16),
// third-hit channel progress (17+).
const windSnap=pl=>(pl.wbj?1+Math.floor(99*Math.min(1,pl.wbj.t/pl.wbj.dur)):0)+128*Math.min(7,pl.wbN|0)+1024*Math.round(100*Math.max(0,Math.min(1,(pl.wbR||0)/(WINDBLADE.combo.cooldown*TS))))+131072*windW(pl);
// Ground warning of the coming third hit: the strip the cut will cover, a fill that reaches the tip when it flies, and its edges.
// Red for rivals, wind green for yourself and your allies.
function windMark(foe){const g=new THREE.Group(),c=WINDBLADE.cut,w=c.width*2,L=c.range,col=foe?0xff3020:WIND,edge=foe?0xffb0a0:WINDL;
 const part=(c,op,x,z,w,l)=>{const m=flat(geo('Plane',1,1),fx(c,op,{depthWrite:false}),x,0,z);m.scale.set(w,l,1);g.add(m);return m};
 part(col,.25,0,L/2,w,L);g.userData.fill=part(col,.5,0,0,w,.01);
 for(const x of[-w/2,w/2])part(edge,.95,x,L/2,.12,L);
 part(edge,.95,0,L,w+.12,.2);S.add(g);return g}
function windWarnFx(pl,v,q){
 if(!q){if(v.mark){kill(v.mark);v.mark=null}return}
 if(!v.mark)v.mark=windMark(ARENA.on&&!!LP&&!ally(pl,LP));
 const g=v.mark,p=pl.p,a=pl.wbW?pl.wbW.a:pl.g.rotation.y,l=WINDBLADE.cut.range*q/100,f=g.userData.fill;
 g.position.set(p.x,.13,p.z);g.rotation.y=a;f.position.set(0,.005,l/2);f.scale.y=Math.max(.01,l);
 // Wind gathering on the hilt.
 for(let i=0;i<2;i++){const b=rnd(0,PI*2),r=1.7*(1-q/100)+.3;glow(p.x+Math.cos(b)*r,rnd(.6,2),p.z+Math.sin(b)*r,i?WINDL:WIND,{size:.35+q/200,life:.12})}}
// Debuff marker over an orc whose speed was stolen: spinning wind rings at the legs and a "slowed" arrow overhead.
const WBDEB=new THREE.Group();{const mat=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.9,depthWrite:false});
 for(const[r,y,c]of[[.95,.3,0x40ffd0],[.75,.75,0xc0fff0],[.55,1.15,0x20c8a0]]){const m=new THREE.Mesh(new THREE.TorusGeometry(r,.07,5,24,PI*1.4),mat(c));m.rotation.x=PI/2;m.position.y=y;m.userData.ring=1;WBDEB.add(m)}
 const icon=new THREE.Sprite(new THREE.SpriteMaterial({depthTest:false,depthWrite:false,transparent:true,map:canvasTex(64,(g,r)=>{g.beginPath();g.arc(0,0,r*.9,0,7);g.fillStyle='#06382c';g.fill();g.lineWidth=r*.12;g.strokeStyle='#60ffd0';g.stroke();
  g.beginPath();for(const y of[-.4,.1]){g.moveTo(-r*.45,y*r);g.lineTo(0,(y+.38)*r);g.lineTo(r*.45,y*r)}g.lineWidth=r*.17;g.lineCap='round';g.strokeStyle='#e8fff6';g.stroke()})}));
 noMip(icon.material.map);icon.renderOrder=20;icon.position.y=3.5;icon.scale.set(.8,.8,1);WBDEB.add(icon)}
function windPlayerFx(pl,dt){let v=WBV.get(pl);
 if(!v){v={};WBV.set(pl,v);pl.g.traverse(o=>{if(o.userData.wblade)v.blade=o})}
 const guest=NET.role=='guest',st=guest?pl.wbSt|0:windSnap(pl),air=st&127,n=st>>7&7,re=(st>>10&127)/100,p=pl.p,t=T/TS,alive=!pl.down&&!pl.gone;
 windWarnFx(pl,v,alive&&state!='over'&&!stlHidden(pl)?st>>17:0);
 // Frontflip arc. Height and tilt are only visual (collisions and aiming use x and z).
 if(air&&alive){const k=(air-1)/99;p.y=Math.sin(PI*k)*5+(1-Math.cos(PI*2*k));pl.g.rotation.x=PI*2*k;v.air=1;
  for(let i=0;i<3;i++)glow(p.x+rnd(-.5,.5),p.y+rnd(0,1.5),p.z+rnd(-.5,.5),i?WIND:WINDL,{size:rnd(.4,.9),life:.3,alpha:.6})}
 else if(v.air){v.air=0;p.y=0;pl.g.rotation.x=0}
 // The blade is gone right after a wind cut and regrows while it recharges.
 if(v.blade){const k=1-re;v.blade.scale.set(1+Math.sin(t*23)*.12,1+Math.sin(t*31)*.12,Math.max(.02,k));v.blade.rotation.z=Math.sin(t*6)*.3;v.blade.visible=k>.04}
 if(!alive||stlHidden(pl))return;
 if(v.blade&&re<.6&&often(14,dt)){const a=pl.g.rotation.y+.6;glow(p.x+Math.sin(a)*rnd(.8,1.5),p.y+rnd(.7,1.3),p.z+Math.cos(a)*rnd(.8,1.5),Math.random()<.5?WIND:WINDL,{size:.22,life:.3,vy:.5})}
 // Empowered cuts: a whirlwind that swings between red and green.
 if(n){const col=Math.sin(t*5)>0?WRED:WGRN;
  for(let k=0;k<5;k++){const u=(t*1.3+k/5)%1,a=t*11+k*PI*.4,r=.75+u*.7;glow(p.x+Math.cos(a)*r,.2+u*2.3,p.z+Math.sin(a)*r,k%2?col:(col==WRED?WGRN:WRED),{size:.45,life:.2})}
  if(often(30,dt))glow(p.x,1.2,p.z,col,{size:2.4,life:.14,alpha:.35})}}
function windFxTick(dtGame){const dt=dtGame/TS,t=T/TS,seen=new Set();
 for(const pl of PL)if(pl.w==15)windPlayerFx(pl,dt);
 for(const[pl,v]of WBV)if(!PL.includes(pl)){if(v.mark)kill(v.mark);WBV.delete(pl)}
 // code = enemyBits>>10: bit 8 stolen speed, bit 9 wind bleed.
 const mark=(key,p,code)=>{
  if(code&256){let m=WBM.get(key);if(!m){m=WBDEB.clone();S.add(m);WBM.set(key,m)}seen.add(key);m.position.set(p.x,0,p.z);
   m.children.forEach((c,i)=>{if(c.userData.ring)c.rotation.z=t*(7+i*2)*(i%2?-1:1)});
   if(often(18,dt)){const a=rnd(0,PI*2);streak(p.x+Math.cos(a),rnd(.3,1.4),p.z+Math.sin(a),WIND,-Math.sin(a)*7,0,Math.cos(a)*7,{grav:0,life:.2})}}
  if(code&512&&often(14,dt))glow(p.x+rnd(-.4,.4),rnd(.6,1.8),p.z+rnd(-.4,.4),Math.random()<.7?0xd01828:WIND,{vy:-1.5,grav:5,size:.28,life:.5})};
 for(const pl of PL){if(pl.down||pl.gone||stlHidden(pl))continue;const code=NET.role=='guest'?pl.wlkE|0:pl.pvpE?enemyBits(pl.pvpE)>>10:0;if(code)mark(pl,pl.p,code)}
 for(const e of E)if(!e.dead&&!e.pvp&&e.g.visible){const code=(NET.role=='guest'?e.vst|0:enemyBits(e))>>10;if(code)mark(e,e.g.position,code)}
 for(const[key,m]of WBM)if(!seen.has(key)){S.remove(m);WBM.delete(key)}
 // Wind cuts in flight and clones.
 for(const[k,m]of liveShots()){if(k<24||k>26)continue;const p=m.position;
  if(k==26){if(often(20,dt))glow(p.x+rnd(-.5,.5),rnd(.2,2),p.z+rnd(-.5,.5),Math.random()<.5?WIND:WINDL,{size:rnd(.3,.6),life:.35,alpha:.7});if(NET.role=='guest')anim(m,true,0);continue}
  for(let i=0;i<3;i++){const s=rnd(-1,1)*WINDBLADE.cut.width,a=m.rotation.y;glow(p.x+Math.cos(a)*s,p.y+rnd(-.2,.2),p.z-Math.sin(a)*s,k==25?(i%2?WRED:WGRN):(i%2?WIND:WINDL),{size:.4,life:.18,alpha:.7})}}}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX,{
 windshot(i,a,emp){onPl(i,p=>{crescent(p,a,150,2.2,emp?WRED:WIND,{y:1.2,life:.22});crescent(p,a,120,1.7,emp?WGRN:WINDL,{y:1,life:.3,dir:-1})})},
 windhit(x,z){glow(x,1.2,z,WINDL,{size:1.3,life:.15});for(let i=0;i<7;i++){const a=rnd(0,PI*2);streak(x,rnd(.7,1.7),z,i%2?WIND:0xffffff,Math.cos(a)*9,rnd(-1,2),Math.sin(a)*9,{grav:0,life:.18})}},
 windsteal(x,z){decal('wave',x,z,2.4,0x40ffd0,{from:1,life:.45});implode(V(x,0,z),WIND,20,2.2)},
 winddash(x0,z0,x1,z1){const l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(l/.5));for(let i=0;i<=n;i++){const u=i/n,x=x0+(x1-x0)*u,z=z0+(z1-z0)*u;glow(x,1.1,z,i%2?WIND:WINDL,{size:.9,life:.18+u*.18,alpha:.55});if(i%3==0)puff(x,z,.4,0xb8e8d8,2)}if(l>2)bolt(x0,1.1,z0,x1,1.1,z1,WINDL,{n:8,jit:.15,w:.1,life:.25})},
 windpuff(x,z){puff(x,z,.9,0xb8e8d8,10);spray(x,1.1,z,WINDL,12,5)},
 windbuff(i){onPl(i,p=>{pillar(p.x,p.z,WRED,{r:1.1,h:4,life:.4,follow:p});pillar(p.x,p.z,WGRN,{r:.8,h:6,life:.6,follow:p});decal('rune',p.x,p.z,2.2,WGRN,{life:.9,spin:9,follow:p,from:.3})})},
 // Take-off, plus the landing warning everyone can see for the whole flight.
 windjump(x0,z0,x,z,r,dur){puff(x0,z0,1,0xb8e8d8,14);decal('wave',x0,z0,2.4,WIND,{from:.2,life:.35});
  vobj(marker(x,z,r,.16,0xff4030,.95,.2),dur,(q,k)=>{q.m.position.set(x,.1,z)});decal('rune',x,z,r,0xff6040,{life:dur,spin:5,from:1,alpha:.7});decal('wave',x,z,r,WINDL,{from:1,life:dur})},
 windland(x,z,r){explosion(x,z,r,0x30c898,0xe8fff6);for(let i=0;i<3;i++)decal('wave',x,z,r*(1+i*.18),i%2?0xffffff:WIND,{from:.05+i*.1,life:.35+i*.1});
  const p=V(x,0,z);for(let i=0;i<4;i++)crescent(p,i*PI/2,200,r*(.6+i*.13),i%2?WINDL:WIND,{y:.5+i*.3,life:.35});decal('crack',x,z,r*.8,0x1a2a24,{life:3,alpha:.7,from:.5});quake(x,z,.35)}});
classHooks({end:windEnd,tick:windTick,playerTick:windPlayerTick,reset:windReset});
defClass(15,{skill:windSkill,pose:[0,'raise',0]});
defSpeed(pl=>1+windMs(pl));
defStatus({fields:{slowC:0,wbsT:0,wbsK:0,wbb:null},holds:['slowC','wbsT'],tick:windStatus,slow:e=>e.slowC>0?e.slowCk??WINDBLADE.clone.slow:null,
 mul:e=>e.wbsT>0?1-e.wbsK:1,pvp:true});
defClass(15,{attack:windAttack,busy:()=>!!P.wbW||windBusy(P),noDash:()=>windBusy(P),onDash:()=>windCancel(P)});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(15,{tips:({WINDBLADE,sk})=>[
[tl('skill.cut_clone'),tl('skill.dash_of_toward_the_cursor_stopped',[WINDBLADE.clone.dist,nr((WINDBLADE.clone.damage1+(P.ap||0)*WINDBLADE.clone.ap1)*sk),apTxt(WINDBLADE.clone.ap1*sk),rt(WINDBLADE.clone.delay),nr((WINDBLADE.clone.damage2+(P.ap||0)*WINDBLADE.clone.ap2)*sk),apTxt(WINDBLADE.clone.ap2*sk),nr((1-WINDBLADE.clone.slow)*100),rt(WINDBLADE.clone.slowDur)])],
[tl('skill.wind_cuts'),tl('skill.for_s_your_next_attacks_are',[rt(WINDBLADE.cuts.dur),WINDBLADE.cuts.attacks,nr((WINDBLADE.cuts.extra+apAdd(WINDBLADE.cuts.apExtra))*100),apPt(WINDBLADE.cuts.apExtra),rt(WINDBLADE.combo.cooldown)])],
[tl('skill.wind_leap'),tl('skill.you_leap_for_s_toward_the',[rt(WINDBLADE.jump.air),WINDBLADE.jump.max,dec(WINDBLADE.jump.radius),nr((WINDBLADE.jump.damage+(P.ap||0)*WINDBLADE.jump.ap)*sk),apTxt(WINDBLADE.jump.ap*sk),rt(WINDBLADE.jump.cloneHealth),nr(WINDBLADE.jump.velClone),WINDBLADE.jump.strikes+Math.floor((P.ap||0)*WINDBLADE.jump.apStrikes),nr((WINDBLADE.jump.cloneDamage+(P.ap||0)*WINDBLADE.jump.cloneAp)*sk),apTxt(WINDBLADE.jump.cloneAp*sk),rt(WINDBLADE.jump.every)])]]});
defClass(15,{basicTip:()=>{const w=WPN[P.w];return tl('levelup.3_hit_combo_two_slashes_in',[w.arc,nr(atkDmg()*WINDBLADE.combo.dm[0]),nr(atkDmg()*WINDBLADE.combo.dm[1]),WINDBLADE.deflect.cooldown,nr(atkDmg()*WINDBLADE.combo.dm[2]),rt(WINDBLADE.combo.warning),WINDBLADE.cut.range,rt(WINDBLADE.combo.cooldown),nr(windBleedTot()),apTxt(WINDBLADE.bleed.ap),WINDBLADE.bleed.dur,nr(WINDBLADE.bleed.healOrc*100),nr(WINDBLADE.bleed.healMonster*100),dec((P.ap||0)*WINDBLADE.passive.apVel*100),dec(windStealK()*100),WINDBLADE.passive.stealDur])}});
defClass(15,{weaponName:'levelup.windblade_master'});

// Aim preview: the clone dash is a line, the jump is a ground circle. Returns null for the other skill.
function windbladeAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const clone = nv(WINDBLADE.clone, 0);
    return { line: clone.dist, wide: clone.width * 2, c: 0x60ffd0 };
  }
  if (skillIndex === 2) {
    const jump = nv(WINDBLADE.jump, 2);
    return { def: jump.def, max: jump.max, r: jump.radius, c: 0x60ffd0 };
  }
  return null;
}

defClass(15, {
  mesh: 20,
  aim: windbladeAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(15,{passive:{ic:'🌪️',n:tl('passive.wind'),d:()=>tl('passive.your_basic_attacks_on_rival_orcs',[dec(windStealK()*100),WINDBLADE.passive.stealDur,dec(WINDBLADE.passive.apSteal*100),String(+(WINDBLADE.passive.apVel*100).toFixed(2)).replace('.',I18N.dec),dec((P.ap||0)*WINDBLADE.passive.apVel*100)]),st:p=>p.wbsT>0?{v:'+',f:p.wbsT/(WINDBLADE.passive.stealDur*TS)}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(33,(L,s,f1)=>{
 if(P.wbN>0&&P.wbBT>0){const c=nv(WINDBLADE.cuts,1);L.push({id:'wbc',ic:'🌪️',n:tl('skill.wind_cuts'),v:'×'+P.wbN,t:P.wbBT,T:c.dur*TS,c:'#80ffd0',tip:tl('buff.wind_cuts_your_next_attacks_are',[P.wbN,nr((P.wbB||0)*100),s(P.wbBT)])})}
 if(P.w==15&&P.wbsT>0)L.push({id:'wbs',ic:'💨',n:tl('buff.stolen_wind'),v:'+'+nr(P.wbsK*100)+'%',t:P.wbsT,T:WINDBLADE.passive.stealDur*TS,c:'#60ffd0',tip:tl('buff.stolen_wind_movement_speed_stolen_from',[nr(P.wbsK*100),s(P.wbsT)])});
 if(P.wbsD>0)L.push({id:'wbsd',ic:'🌀',n:tl('buff.wind_stolen_from_you'),v:'−'+nr((P.wbsDK||0)*100)+'%',t:P.wbsD,T:WINDBLADE.passive.stealDur*TS,c:'#ff7060',tip:tl('buff.wind_stolen_from_you_movement_speed',[nr((P.wbsDK||0)*100),s(P.wbsD)])});});
