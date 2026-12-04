// Mud Cultist (weapon 18): slow circular mud punches, permanent max health stacks that cake him in mud, and the Living
// Shield every one of his abilities casts. No mana, and his dash recharges slower.
// MUD is defined in class_stats/mud.js (times in seconds). Player state: mudN (stacks), mudSh (total shield points left),
// mudL (one layer per cast: points v, time left t, full duration d), mudShT / mudShD (time left / full duration of the
// layer that ends last), P.chg (Mud Exposure being charged), mudRing (its radius, for guests),
// mudRoll (Dirt Charge in progress: direction and distance left), mudRolling (the same as a flag, for guests),
// mudCone (Mud Tide being channeled), mudCn (its cone length, for guests).
// Target state (monsters and arena proxies): mudSlow (time left), mudSlowK (speed kept) and mudSlowF (frame it was set).
// MUDZ: mud puddles on the ground; MUDQ: Mud Tide waves on their way; MUDS: enemies slowed by them (all host/solo only).
// MUDW: mud walls standing (host and guests; ow is only known on the host).
const MUDZ=[],MUDQ=[],MUDS=[],MUDW=[];let MUDID=0;
// Radius of each block of a mud wall and the most space between two of them (as the common walls).
const MUD_WR=.75,MUD_WGAP=1.2;
const MUDC=0x7a5230,MUDD=0x4a301c,MUDL=0xa8784a;
// Seconds the slow outlives the last frame an enemy spent inside the aura.
const MUD_LINGER=.15;

// --- Values shared by the code and the tooltips ---
const mudShieldVal=(pl=P)=>(MUD.shield.base+MUD.shield.perStack*(pl.mudN|0))*arHeal();
const mudShieldDur=(pl=P)=>MUD.shield.dur+MUD.shield.durLv*pl.lvl;
const mudRadius=()=>MUD.shield.radius;
const mudRange=()=>WPN[18].rng;
const mudHealK=()=>MUD.shield.heal*arHeal();

// --- Stacks ---
// The acting cultist hit enemy e: permanent max health. Crates, totems and skeletons give nothing.
function mudStack(e){if(P.w!=18||e.t.crate||e.tot||e.skel||e.pvp&&(e.pl.dash>0||e.pl.inv>0))return false;mudGain(1);return true}
// Adds n stacks to the acting cultist.
function mudGain(n){if(!(n>0))return;P.mudN=(P.mudN|0)+n;P.max+=MUD.stack.hp*n;if(!P.down)P.hp+=MUD.stack.hp*n}
// Removes up to n stacks (and their max health, never killing) and returns how many were taken.
function mudSpend(n){n=Math.min(n,P.mudN|0);if(!(n>0))return 0;P.mudN-=n;P.max-=MUD.stack.hp*n;if(!P.down)P.hp=Math.max(1,P.hp-MUD.stack.hp*n);return n}

// --- Basic attack: both fists full of mud, hitting all around ---
function mudAttack(){const w=WPN[18],r=mudRange();slash({...w,rng:r});SFX.mudpunch();V_('mudslam',P.p.x,P.p.z,r);
 arcHit(w.arc,r,atkDmg(),MUD.basic.spread,MUD.basic.knockback,mudStack,true)}

// --- Abilities: all of them cast the Living Shield ---
function mudSkill(i){if(i==0){mudExposure();return}mudShield('s'+i);if(i==1)mudCharge();else mudTide()}
// Shields stack their points only: every cast is its own layer with its own duration.
function mudShield(src){mudShieldSync(P);const v=mudShieldVal(),t=mudShieldDur()*TS,l={v,t,d:t};tmShield(P,v,src);
 P.mudL.push(l);P.mudSh+=v;P.mudSrc=src;mudShieldClock(P);V_('mudshield',pid());return l}
// Damage, thefts and shield breaks only lower the total (mudSh): take what is missing from the layers that end first.
// The layer of a Mud Exposure being charged is kept even when empty.
function mudShieldSync(pl){const keep=mudChargeLayer(pl);pl.mudSh=Math.max(0,pl.mudSh||0);pl.mudL=pl.mudL||[];
 let lost=pl.mudL.reduce((s,l)=>s+l.v,0)-pl.mudSh;
 for(const l of[...pl.mudL].sort((a,b)=>a.t-b.t)){if(!(lost>0))break;const n=Math.min(l.v,lost);l.v-=n;lost-=n}
 pl.mudL=pl.mudL.filter(l=>l.v>1e-6||l===keep)}
function mudShieldClock(pl){let top=null;for(const l of pl.mudL)if(!top||l.t>top.t)top=l;pl.mudShT=top?top.t:0;pl.mudShD=top?top.d:0}
// Runs the clock of every layer; one that ends takes only its own remaining points with it.
function mudShieldTick(dt){mudShieldSync(P);const keep=mudChargeLayer(P);
 P.mudL=P.mudL.filter(l=>{l.t-=dt;if(l.t>0||l===keep)return true;P.mudSh-=l.v;return false});
 P.mudSh=P.mudL.length?Math.max(0,P.mudSh):0;mudShieldClock(P)}

// Slows enemy e, removing the share "lost" of its speed. Of everything applied in one frame the strongest wins.
function mudSlowApply(e,lost){if(e.dead||e.t.crate||e.tot||e.skel)return;const k=1-lost;e.mudSlowK=e.mudSlowF===T?Math.min(e.mudSlowK,k):k;e.mudSlowF=T;e.mudSlow=MUD_LINGER*TS}
const mudInside=(e,x,z,r)=>!e.dead&&!wlkDodged(e)&&Math.hypot(e.g.position.x-x,e.g.position.z-z)<r+e.cr;

// --- Skill 1: Mud Exposure ---
// It channels by itself; pressing the key again (see skillCast) releases it early. He can attack and cast Dirt Charge meanwhile.
// The radius grows with the charge k (see mudChgK).
const mudExpRadius=(k,pl=P)=>nv(MUD.exposure,0,pl).radius*(1+(MUD.exposure.radiusMax-1)*k);
const mudExpDmg=()=>{const c=nv(MUD.exposure,0);return abilityDmg(c.damage,c.ap)*skillDmgMult()};
// Charge k goes from 0 (just pressed) to 1 (full).
const mudChgK=pl=>pl.chg&&pl.chg.kind=='mud_exposure'?chargeK(pl):0;
const mudExpMult=k=>1+(MUD.exposure.shieldMax-1)*k;
const mudExpSlow=k=>MUD.exposure.slowMin+(MUD.exposure.slowMax-MUD.exposure.slowMin)*k;
const mudSpd=pl=>pl.mudCone?MUD.tide.vel:1;
// Shield layer of the Mud Exposure that pl is charging (null when it is not charging one).
const mudChargeLayer=pl=>pl.chg&&pl.chg.kind=='mud_exposure'?pl.chg.l:null;
function mudExposure(){const spent=mudSpend(MUD.exposure.stackCost),layer=mudShield('s0');P.dest=null;chargeStart('mud_exposure',{l:layer,spent})}
// Its own shield layer grows with the charge (damage taken stays taken) and rivals in reach lose part of theirs to it.
function mudChargeTick(ch,step){const c=MUD.exposure,max=ch.mx;
 mudShieldSync(P);const grow=ch.base*(c.shieldMax-1)*step/max;ch.l.v+=grow;P.mudSh+=grow;tmShield(P,grow,'s0');
 ch.l.t=ch.l.d=mudShieldDur()*TS;mudShieldClock(P);
 // The channeling pose gives way to the punch while one is swinging.
 P.cast=P.sw>0?null:{k:'raise',t:.2,d:.38};
 const r=mudExpRadius(mudChgK(P));for(const o of E)if(o.pvp&&!o.tot&&!o.skel&&!ch.robbed.has(o.pl)&&mudInside(o,P.p.x,P.p.z,r))mudSteal(ch,o.pl);
}
// Takes the same share from every shield pl is carrying and adds it to the cultist's.
function mudSteal(ch,pl){const had=shieldOf(pl);if(had<1)return;const keep=1-MUD.exposure.steal;
 for(const s of SHIELDS)s.scale(pl,keep);
 const got=had-shieldOf(pl);ch.robbed.add(pl);ch.l.v+=got;P.mudSh+=got;tmShield(P,got,'s0');pop(pl.p,'-'+nr(got)+' 🛡','#d8a870');pop(P.p,'+'+nr(got)+' 🛡','#d8a870');V_('mudsteal',pid(pl),pid())}
// Explosion, puddle, and its shield layer now lasts longer the longer it was charged.
function mudRelease(k,ch){P.cast={k:'shout',t:.38,d:.38};
 ch.l.t=ch.l.d=mudShieldDur()*mudExpMult(k)*TS;mudShieldClock(P);
 tmRun('s0',null,()=>{const r=mudExpRadius(k),x=P.p.x,z=P.p.z,d=mudExpDmg(),du=MUD.exposure.puddle;
  MUDZ.push({x,z,r,t:du*TS,lost:mudExpSlow(k),ow:P});V_('mudboom',x,z,r,du);SFX.mudboom();
  let hit=false;for(const e of E)if(mudInside(e,x,z,r)){hurt(e,d,false);if(mudStack(e))hit=true}
  if(hit)mudGain(ch.spent*MUD.exposure.stackReturn)})}
// Host/solo: Mud Tide and the puddles.
function mudTick(dt){mudTideWaves(dt);for(let i=MUDZ.length-1;i>=0;i--){const q=MUDZ[i];q.t-=dt;if(q.t<=0||!PL.includes(q.ow)){MUDZ.splice(i,1);continue}
 withP(q.ow,()=>{for(const e of E)if(mudInside(e,q.x,q.z,q.r))mudSlowApply(e,q.lost)})}}

// --- Skill 2: Dirt Charge ---
const mudRollRadius=wall=>MUD.charge.radius*(wall?1+MUD.charge.wall.radiusBonus:1);
const mudRollDmg=wall=>{const c=nv(MUD.charge,1),d=wall?c.wall:c;return(abilityDmg(d.damage,d.ap)+d.perStack*(P.mudN|0))*skillDmgMult()};
function mudCharge(){faceCur();P.mudRoll={a:P.g.rotation.y,left:MUD.charge.dist,turns:MUD.charge.redirect.max};P.dest=null;SFX.mudroll()}
// Dash button while rolling: turns the ball (toward dir, else the cursor) and restarts the roll with its full distance.
function mudRedirect(dir){const q=P.mudRoll,cost=MUD.charge.redirect.cost;if(!(q.turns>0)||dashBars()<cost-1e-9)return;
 spendDash(cost);q.turns--;q.left=MUD.charge.dist;if(dir)P.g.rotation.y=Math.atan2(dir.x,dir.z);else faceCur();q.a=P.g.rotation.y}
// True when a ball at (x,z) heading (sx,sz) runs into a pillar or a wall. The edge of the map or ring is not one.
const mudAhead=(o,x,z,sx,sz,r)=>Math.hypot(o.x-x,o.z-z)<o.r+r&&(o.x-x)*sx+(o.z-z)*sz>0;
const mudWall=(x,z,sx,sz,r)=>[...nOB(x,z),...nWL(x,z)].some(o=>mudAhead(o,x,z,sx,sz,r));
// Dirt Charge destroys the cultist's own mud wall on contact.
function mudBreakOwn(x,z,sx,sz,r){for(let i=MUDW.length-1;i>=0;i--){const w=MUDW[i];if(w.ow===P&&w.pts.some(o=>mudAhead(o,x,z,sx,sz,r)))V_('mudwallbreak',w.id)}}
function mudRollTick(dt){const q=P.mudRoll,c=MUD.charge,e=P.pvpE;
 // A stun, a root or a fear stops the ball without exploding.
 if(e&&(e._st>0||e._rt>0||e._fear>0)){P.mudRoll=null;return}
 const sx=Math.sin(q.a),sz=Math.cos(q.a),len=Math.min(q.left,c.vel*dt/TS),n=Math.max(1,Math.ceil(len/.3)),s=len/n;
 P.g.rotation.y=q.a;q.left-=len;
 for(let i=0;i<n;i++){
  if(E.some(o=>!o.t.crate&&mudInside(o,P.p.x,P.p.z,PCR))){mudCrash(false);return}
  const x=P.p.x+sx*s,z=P.p.z+sz*s;
  if(mudWall(x,z,sx,sz,PCR)){mudBreakOwn(x,z,sx,sz,PCR);mudCrash(true);return}
  if(Math.hypot(x,z)>(ARENA.on?ARENA.R-PCR:AR-1)){P.mudRoll=null;return}
  P.p.x=x;P.p.z=z}
 if(q.left<=0)P.mudRoll=null}
function mudCrash(wall){P.mudRoll=null;P.cast={k:'shout',t:.38,d:.38};if(wall)P.cd[1]*=1-MUD.charge.wall.cdCut;
 tmRun('s1',null,()=>{const c=nv(MUD.charge,1),r=mudRollRadius(wall),x=P.p.x,z=P.p.z,d=mudRollDmg(wall);MUDZ.push({x,z,r,t:c.puddle*TS,lost:c.slow,ow:P});V_('mudcrash',x,z,r,wall?1:0);V_('mudpuddle',x,z,r,c.puddle);SFX.mudboom();
  for(const e of E)if(mudInside(e,x,z,r)){hurt(e,d,false);mudStack(e)}})}

// --- Skill 3: Mud Tide ---
const mudTideRange=()=>MUD.tide.range;
const mudTideDmg=()=>{const c=nv(MUD.tide,2);return(abilityDmg(c.damage,c.ap)+c.perStack*(P.mudN|0))*skillDmgMult()};
function mudTide(){P.mudCone={t:0};P.dest=null;aimCur(.2)}
// The cultist keeps facing the cursor; the cone goes wherever they aim when the channel ends.
function mudTideTick(dt){const q=P.mudCone,e=P.pvpE,max=MUD.tide.channel*TS;q.t+=dt;aimCur(.2);P.cast={k:'raise',t:.2,d:.38};
 // A stun, a fear or a silence sets it off early.
 if(q.t>=max||e&&(e._st>0||e._fear>0||e._sil>0))mudTideRelease()}
function mudTideRelease(){P.mudCone=null;faceCur();P.cast={k:'shout',t:.38,d:.38};const c=nv(MUD.tide,2);
 MUDQ.push({ow:P,x:P.p.x,z:P.p.z,a:P.g.rotation.y,len:mudTideRange(),n:0,t:0,d:mudTideDmg(),slow:c.slow,hit:new Set()})}
// Wave n covers its band of the cone; the last one leaves the wall behind.
function mudWave(q){const c=MUD.tide,band=q.len/c.waves,r0=band*q.n,r1=r0+band,half=c.angle*PI/360;V_('mudwave',q.x,q.z,q.a,r0,r1,half);SFX.mudboom();
 tmRun('s2',null,()=>{for(const e of E){if(!mudInside(e,q.x,q.z,r1))continue;const dx=e.g.position.x-q.x,dz=e.g.position.z-q.z,da=Math.atan2(dx,dz)-q.a;
  if(Math.hypot(dx,dz)<r0-e.cr||Math.abs(Math.atan2(Math.sin(da),Math.cos(da)))>half)continue;
  const again=q.hit.has(e);q.hit.add(e);hurt(e,q.d*(again?c.repeat:1),false);if(!again)mudStack(e);
  MUDS.push({e,ow:P,t:c.slowDur*TS,lost:q.slow})}});
 if(++q.n<c.waves)return;const id=++MUDID;V_('mudwall',id,q.x,q.z,q.a,q.len,half,c.wall);const w=MUDW.find(w=>w.id==id);if(w)w.ow=P}
function mudTideWaves(dt){for(let i=MUDQ.length-1;i>=0;i--){const q=MUDQ[i];if(!PL.includes(q.ow)){MUDQ.splice(i,1);continue}
  q.t-=dt;if(q.t>0)continue;q.t+=MUD.tide.gap*TS;withP(q.ow,()=>mudWave(q));if(q.n>=MUD.tide.waves)MUDQ.splice(i,1)}
 for(let i=MUDS.length-1;i>=0;i--){const s=MUDS[i];s.t-=dt;if(s.t<=0||s.e.dead||!PL.includes(s.ow)){MUDS.splice(i,1);continue}withP(s.ow,()=>mudSlowApply(s.e,s.lost))}}
// Blocks of a wall along the arc of radius len; the ones that would fall outside the map or ring are left out.
function mudWallPts(x,z,a,len,half){const n=Math.max(1,Math.ceil(len*half*2/MUD_WGAP)),lim=(ARENA.on?ARENA.R:AR)-.5,pts=[];
 for(let i=0;i<=n;i++){const b=a-half+half*2*i/n,px=x+Math.sin(b)*len,pz=z+Math.cos(b)*len;if(Math.hypot(px,pz)<lim)pts.push({x:px,z:pz,r:MUD_WR})}return pts}
function mudWallDrop(i){const w=MUDW.splice(i,1)[0];kill(w.g);for(const o of w.pts){const j=WL.indexOf(o);if(j>=0)WL.splice(j,1)}wallsChanged(w.pts);return w}
function mudWallCrumble(w){for(const o of w.pts){puff(o.x,o.z,.8,MUDC,5);for(let i=0;i<5;i++)BITS.add(particle(o.x+rnd(-.5,.5),rnd(.3,1.4),o.z+rnd(-.5,.5),i%2?MUDC:MUDD,{size:rnd(.15,.32),vx:rnd(-3,3),vy:rnd(1,5),vz:rnd(-3,3)}))}}
// Host and guests: the walls rise, stand and crumble.
function mudWallTick(dtGame){for(let i=MUDW.length-1;i>=0;i--){const w=MUDW[i];w.t-=dtGame;w.age+=dtGame/TS;w.g.position.y=-1.6*Math.max(0,1-w.age/.18);if(w.t<=0)mudWallCrumble(mudWallDrop(i))}}

// --- Per frame for the acting player (updPlayer) ---
function mudPlayerTick(dt){if(P.w!=18)return;
 if(P.mudRoll)mudRollTick(dt);
 if(P.mudCone)mudTideTick(dt);
 P.mudCn=P.mudCone?mudTideRange():0;
 P.mudRolling=P.mudRoll?1:0;
 P.mudRing=P.chg?mudExpRadius(mudChgK(P)):0;
 if(!(P.mudShT>0))return;mudShieldTick(dt);
 // Every layer ran out or the shield was destroyed: the aura ends with it (a charge in progress rebuilds it).
 if(!(P.mudSh>0))return;
 const c=MUD.shield,r=mudRadius();let n=0;
 for(const e of E){if(e.t.crate||e.tot||e.skel||!mudInside(e,P.p.x,P.p.z,r))continue;n++;mudSlowApply(e,c.slow)}
 if(n&&!P.down)tmHeal(P,P.max*mudHealK()*n*dt/TS,P.mudSrc||'p')}
// Per target, per frame (enemyStep / arenaTick).
function mudStatus(e,dt){if(e.mudSlow>0)e.mudSlow-=dt}
// Drops the shield; the stacks are permanent.
function mudEnd(pl){pl.mudL=[];pl.mudSh=pl.mudShT=pl.mudRing=pl.mudRolling=pl.mudCn=0;pl.mudRoll=pl.mudCone=null}

// --- Bots: cast any ready ability when an enemy is close ---
function mudBot(me,tg,td){if(!tg||me.mudRoll||me.mudCone)return;const near=td<mudRadius(me)+2&&!(me.mudSh>0);
 const i=[1,2,0].find(i=>me.up[i]&&!(me.cd[i]>0)&&(!me.chg||i==1)&&(i==1?td<MUD.charge.dist-2:i==2?td<mudTideRange(me)-1:near&&(i!=0||me.hp>mcost(me.w,0,me.up[0]))));if(i!=null)skill(i)}

// --- Texts: every number comes from the same helpers and tables the code uses ---
const mudDec=x=>String(+x.toFixed(2)).replace('.',I18N.dec);
function mudShieldText(){const c=MUD.shield;return tl('passive.mud_shield_desc',[mudDec(c.base*arHeal()),mudDec(c.perStack*arHeal()),nr(mudShieldVal()),mudDec(c.dur),mudDec(c.durLv),mudDec(mudShieldDur()),mudDec(mudRadius()),mudDec(100*c.slow),mudDec(100*mudHealK()),mudDec(P.max*mudHealK())])}
function mudTideText(){const x=MUD.tide,c=nv(x,2),sk=skillDmgMult(),d=mudTideDmg();
 return tl('skill.mud_tide_desc',[mudDec(x.channel),mudDec(100*x.vel),x.waves,mudDec(mudTideRange()),mudDec(x.angle),mudDec(x.gap),nr(d),mudDec(x.perStack*sk),P.mudN|0,apTxt(x.ap*sk),
  nr(d*x.repeat),mudDec(100*x.repeat),mudDec(100*c.slow),mudDec(x.slowDur),mudDec(x.wall),MUD.stack.hp])}
function mudExposureText(){const x=MUD.exposure,c=nv(x,0),sk=skillDmgMult();
 return tl('skill.mud_exposure_desc',[mudDec(100*x.hpCost),mudDec(x.charge),mudDec(100*x.vel),mudDec(x.shieldMax),mudDec(mudExpRadius(0)),mudDec(100*x.steal),
  nr(mudExpDmg()),apTxt(x.ap*sk),mudDec(x.puddle),mudDec(100*x.slowMin),mudDec(100*x.slowMax),MUD.stack.hp,mudDec(mudExpRadius(1)),mudDec(x.radiusMax),x.stackCost,x.stackCost*x.stackReturn])}
function mudChargeText(){const x=MUD.charge,c=nv(x,1),w=c.wall,sk=skillDmgMult(),n=P.mudN|0;
 return tl('skill.mud_charge_desc',[x.dist,mudDec(x.vel),mudDec(mudRollRadius(false)),nr(mudRollDmg(false)),mudDec(x.perStack*sk),n,apTxt(x.ap*sk),
  mudDec(mudRollRadius(true)),nr(mudRollDmg(true)),mudDec(x.wall.perStack*sk),apTxt(x.wall.ap*sk),mudDec(100*x.wall.cdCut),MUD.stack.hp,mudDec(c.puddle),mudDec(100*c.slow),x.redirect.max,mudDec(x.redirect.cost)])}
function mudPassiveText(){return tl('passive.living_mud_desc',[MUD.stack.hp,MUD.coat.full,P.mudN|0,mudDec(MUD.dash.cooldownMult),mudDec(stRT()/TS),mudShieldText()])}
function mudBasicText(){return tl('levelup.mud_basic',[nr(atkDmg()),mudDec(mudRange()),MUD.stack.hp])}

// --- Visuals (host and guests) ---
// Per player: the clumps of mud stuck on the figure and the Living Shield aura.
const MUDV=new Map();
// Clump i sits on a golden-angle spiral around the body, so new ones never move the old ones.
function mudClump(i){const a=i*2.39996,u=(i*.61803)%1,y=.25+u*1.75,r=(y>1.7?.3:.44)+((i*.37)%1)*.08,s=.07+((i*.53)%1)*.07;
 const m=mesh(geo('Icosahedron',1,0),0,Math.sin(a)*r,y,Math.cos(a)*r*.8,M([MUDC,MUDD,MUDL][i%3]));m.scale.set(s,s*.75,s);m.rotation.set(a,u*6,0);return m}
// The ball of mud the cultist becomes while charging.
function mudBall(){const g=new THREE.Group(),core=new THREE.Group();core.add(mesh(geo('Icosahedron',1,2),0,0,0,0,M(MUDC)));
 for(let i=0;i<22;i++){const y=1-2*(i+.5)/22,q=Math.sqrt(1-y*y),a=i*2.39996,s=.22+((i*.53)%1)*.16,m=mesh(geo('Icosahedron',1,1),0,Math.cos(a)*q*.82,y*.82,Math.sin(a)*q*.82,M([MUDD,MUDC,MUDD,MUDL][i%4]));m.scale.set(s,s*.8,s);core.add(m)}
 g.add(core);g.userData.core=core;S.add(g);return g}
// Flat sector of radius len pointing along +z, with its edge marked by dots.
function mudCone(len){const g=new THREE.Group(),h=MUD.tide.angle*PI/360;g.add(flat(geo('Circle',1,24,-PI/2-h,h*2),fx(MUDD,.3,{depthWrite:false})));g.children[0].scale.set(len,len,1);
 for(let k=1;k<=MUD.tide.waves;k++){const r=len*k/MUD.tide.waves;g.add(flat(geo('Ring',.97,1,24,1,-PI/2-h,h*2),fx(MUDL,.9,{depthWrite:false}),0,.01,0));g.children[k].scale.set(r,r,1)}
 S.add(g);return g}
// Rolls the ball along the path and leaves the ground muddy behind it. Returns true while it replaces the figure.
function mudRollFx(pl,v){const on=!!pl.mudRolling&&!pl.down&&!pl.gone&&!stlHidden(pl),p=pl.p;
 if(!on){if(v.ball){kill(v.ball);v.ball=null;pl.g.visible=!pl.gone&&!stlHidden(pl)}return false}
 const r=1.1;if(!v.ball){v.ball=mudBall();v.last={x:p.x,z:p.z};v.trail=0;decal('splat',p.x,p.z,r*1.2,MUDD,{life:3,alpha:.9})}
 const dx=p.x-v.last.x,dz=p.z-v.last.z,d=Math.hypot(dx,dz),b=v.ball;v.last={x:p.x,z:p.z};b.position.set(p.x,r,p.z);b.scale.setScalar(r);
 if(d>.001){b.rotation.y=Math.atan2(dx,dz);b.userData.core.rotation.x+=d/r;v.trail+=d}
 while(v.trail>.8){v.trail-=.8;decal('splat',p.x+rnd(-.3,.3),p.z+rnd(-.3,.3),r*rnd(.8,1.2),MUDD,{life:3,alpha:1});
  for(let i=0;i<4;i++)BITS.add(particle(p.x,.3,p.z,i%2?MUDC:MUDD,{size:rnd(.1,.2),vx:rnd(-4,4),vy:rnd(2,5),vz:rnd(-4,4)}))}
 pl.g.visible=false;return true}
// Living Shield aura (in the style of the Bard's songs): the edge is the real reach of the slow; inside it arcs turn
// and pulses travel to the edge, and small balls of mud circle it. The fill is faint so the puddles stay visible.
const MUD_BALLS=7;
// A small ball of mud: a core with two lumps stuck on it.
function mudOrb(i){const g=new THREE.Group(),lump=(x,y,z,s,c)=>{const m=mesh(geo('Icosahedron',1,1),0,x,y,z,M(c));m.scale.set(s,s*.85,s);g.add(m)};
 lump(0,0,0,.18,i%2?MUDC:MUDD);lump(.13,.07,.02,.09,MUDL);lump(-.1,-.06,.09,.08,i%2?MUDD:MUDC);return g}
// The ground part is built with radius 1 and scaled to the reach; the balls stay outside it so they keep their shape.
function mudAura(){const g=new THREE.Group(),ground=new THREE.Group();g.add(ground);
 const add=(parent,geom,col,op,y)=>{const m=flat(geom,fx(col,op,{depthWrite:false}),0,y,0);m.userData.op=op;parent.add(m);return m};
 const ring=(a,b,arc=PI*2,start=0)=>geo('Ring',a,b,64,1,start,arc);
 add(ground,geo('Circle',1,64),MUDL,.06,0);
 add(ground,ring(.955,1),MUDL,.85,.01);add(ground,ring(.935,.955),MUDD,.7,.012);
 const spin=new THREE.Group();ground.add(spin);
 for(let i=0;i<3;i++)add(spin,ring(.85,.87,PI*.45,i*PI*2/3),MUDC,.55,.02);
 const pulses=[0,1].map(()=>add(ground,ring(.9,1),MUDL,.35,.015));
 const balls=[];for(let i=0;i<MUD_BALLS;i++){const m=mudOrb(i);balls.push(m);g.add(m)}
 S.add(g);return{g,ground,spin,pulses,balls,age:0}}
// r = reach of the aura.
function mudAuraStep(a,p,r,dt){const t=T/TS;a.age+=dt;const grow=Math.min(1,a.age/.22),orbit=r-.12;
 a.g.position.set(p.x,.13,p.z);a.g.scale.set(grow,1,grow);a.ground.scale.set(r,1,r);
 a.spin.rotation.y=t*1.1;
 a.pulses.forEach((m,i)=>{const u=(t*.9+i*.5)%1,s=.15+.85*u;m.scale.set(s,s,1);m.material.opacity=m.userData.op*(1-u)});
 a.balls.forEach((m,i)=>{const q=t*1.2+i*PI*2/a.balls.length;
  m.position.set(Math.cos(q)*orbit,.6+.25*Math.sin(t*3.5+i*1.9),Math.sin(q)*orbit);m.rotation.set(t*3+i,-q,t*2+i*2)});
 // Drops falling off the balls.
 if(often(9,dt)){const m=a.balls[Math.floor(Math.random()*a.balls.length)].position;BITS.add(particle(p.x+m.x*grow,m.y,p.z+m.z*grow,Math.random()<.5?MUDC:MUDD,{size:rnd(.06,.11),vx:0,vy:0,vz:0}))}}
const mudUnstick=m=>{if(m.parent)m.parent.remove(m)};
function mudDropFx(v){if(v.cone)kill(v.cone);v.cone=null;v.clumps.forEach(mudUnstick);if(v.ball)kill(v.ball);v.ball=null;if(v.reach)kill(v.reach);v.reach=null;if(v.aura)kill(v.aura.g);v.clumps.length=0;v.aura=null}
// Bare footprints left while walking, only for looks: one every MUD_FOOT_STEP of ground, MUD_FOOT_SIDE to each side
// of the path, gone after MUD_FOOT_LIFE seconds. A longer move than MUD_FOOT_JUMP in one frame is a teleport.
const MUD_FOOT_LIFE=2,MUD_FOOT_STEP=.6,MUD_FOOT_SIDE=.2,MUD_FOOT_JUMP=1.5;
// Sole and toes pointing to the top of the canvas; painted white and tinted by the material.
const mudFootTex=()=>memo('mudfoot',()=>canvasTex(64,g=>{g.fillStyle='#fff';const oval=(x,y,rx,ry)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,PI*2);g.fill()};
 oval(0,-3,13,12);oval(0,8,9,11);oval(0,19,10,10);for(let i=0;i<4;i++)oval(-11+i*7.3,-21+Math.abs(i-1)*2.4,3.4,4.4)}));
// a = heading; side = offset to the right (negative) or left of the path, which also mirrors the foot.
function mudFootprint(x,z,a,side){const m=flat(geo('Plane',2,2),tintMat(MUDD,mudFootTex()),x+Math.cos(a)*side,.075,z-Math.sin(a)*side);
 m.rotation.z=a+PI;m.scale.set(side<0?-.3:.3,.3,1);m.renderOrder=1;vobj(m,MUD_FOOT_LIFE,(q,u)=>{m.material.opacity=.85*Math.min(1,(1-u)*2.5)})}
function mudFootFx(pl,v){const p=pl.p;
 if(pl.down||pl.gone||stlHidden(pl)||pl.mudRolling||pl.dash>0||airborne(pl)){v.foot=null;return}
 const f=v.foot;if(!f){v.foot={x:p.x,z:p.z,d:0,side:1};return}
 const dx=p.x-f.x,dz=p.z-f.z,d=Math.hypot(dx,dz);f.x=p.x;f.z=p.z;
 if(d>MUD_FOOT_JUMP){f.d=0;return}
 f.d+=d;if(f.d<MUD_FOOT_STEP||d<.001)return;
 f.d%=MUD_FOOT_STEP;f.side=-f.side;mudFootprint(p.x,p.z,Math.atan2(dx,dz),f.side*MUD_FOOT_SIDE)}
// Swaps in the body meshes of the mud stage that matches the stacks. Only geometries change, so materials, bones and
// gear stay as they are.
function mudDress(pl){const u=pl.g.userData,c=MUD.coat,stage=Math.min(c.steps,Math.floor((pl.mudN|0)*c.steps/c.full));
 if(!u.skin||stage===(u.mudStage|0))return;u.mudStage=stage;
 const src=fig({...u.opts,mud:stage}).userData.skin;u.skin.forEach((m,i)=>m.geometry=src[i].geometry)}
function mudPlayerFx(pl,dt){mudDress(pl);let v=MUDV.get(pl);if(!v){v={clumps:[]};MUDV.set(pl,v);for(let i=0;i<MUD_VARIANTS;i++)mudTex(i)}
 const n=pl.mudN|0,p=pl.p;mudFootFx(pl,v);
 const want=Math.min(MUD.particles.max,n);
 while(v.clumps.length<want){const m=mudClump(v.clumps.length);pl.g.add(m);v.clumps.push(m)}
 while(v.clumps.length>want)mudUnstick(v.clumps.pop());
 const hidden=pl.down||pl.gone||stlHidden(pl),rolling=mudRollFx(pl,v),on=!hidden&&!rolling&&pl.mudSh>0;
 if(on){const r=mudRadius(pl);if(!v.aura)v.aura=mudAura();mudAuraStep(v.aura,p,r,dt);
  if(often(18,dt)){const a=rnd(0,PI*2),d=rnd(.3,r);BITS.add(particle(p.x+Math.cos(a)*d,.15,p.z+Math.sin(a)*d,Math.random()<.5?MUDC:MUDL,{size:rnd(.08,.15),vy:rnd(1.5,3),vx:0,vz:0}))}}
 else if(v.aura){kill(v.aura.g);v.aura=null}
 // Reach of the Mud Exposure being charged, shown to everyone.
 const rr=hidden?0:pl.mudRing||0;
 if(rr){if(!v.reach)v.reach=marker(0,0,1,.1,MUDD,.95,.22);v.reach.position.set(p.x,.12,p.z);v.reach.scale.setScalar(rr);
  if(often(30,dt)){const a=rnd(0,PI*2),life=.35;glow(p.x+Math.cos(a)*rr,rnd(.2,.8),p.z+Math.sin(a)*rr,MUDL,{vx:-Math.cos(a)*rr/life,vz:-Math.sin(a)*rr/life,size:.3,life})}}
 else if(v.reach){kill(v.reach);v.reach=null}
 // Cone of the Mud Tide being channeled, shown to everyone; it follows the aim.
 const cl=hidden?0:pl.mudCn||0;
 if(cl){if(!v.cone||v.cl!==cl){if(v.cone)kill(v.cone);v.cl=cl;v.cone=mudCone(cl)}v.cone.position.set(p.x,.13,p.z);v.cone.rotation.y=pl.g.rotation.y}
 else if(v.cone){kill(v.cone);v.cone=null}
 // Mud dripping off the body, more with every stack.
 if(!hidden&&n&&often(Math.min(MUD.particles.dripMax,n*MUD.particles.drip),dt)){const a=rnd(0,PI*2),d=rnd(.3,.6);BITS.add(particle(p.x+Math.cos(a)*d,rnd(.6,1.9),p.z+Math.sin(a)*d,Math.random()<.6?MUDC:MUDD,{size:rnd(.07,.13),vy:0,vx:0,vz:0}))}}
function mudFxTick(dtGame){mudWallTick(dtGame);const dt=dtGame/TS;for(const pl of PL)if(pl.w==18)mudPlayerFx(pl,dt);
 for(const[pl,v]of MUDV)if(!PL.includes(pl)){mudDropFx(v);MUDV.delete(pl)}}
function mudReset(){MUDZ.length=MUDQ.length=MUDS.length=0;while(MUDW.length)mudWallDrop(0);for(const v of MUDV.values())mudDropFx(v);MUDV.clear()}

// --- Muddy ground of the puddles ---
// Half side of the painted square, in puddle radii: leaves room for the ragged edge and the stray drops.
const MUD_PAD=1.2,MUD_VARIANTS=2;
const mudStep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const mudMix=(a,b,t)=>a+(b-a)*t;
// Paints variant n once: churned wet earth with a ragged edge (on average at the real radius), standing water,
// footprints and pebbles.
function mudPaint(n,g,half){const N=half*2,im=g.createImageData(N,N),d=im.data,H=new Float32Array(N*N),W=new Float32Array(N*N),o=n*17.3,
  at=i=>(i-half)/half*MUD_PAD;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=at(x),v=at(y),i=y*N+x;if(u*u+v*v>1.7)continue;
  const wet=mudStep(.52,.565,fbm(u*2.1+o+9,v*2.1+o+4,3)),
  p=u*3.4+(fbm(u*2+o,v*2+7,2)-.5)*2.4,q=v*3.4+(fbm(u*2+5,v*2+o,2)-.5)*2.4;
  W[i]=wet;H[i]=mudMix(fbm(p+o,q+o,3)+.07*fbm(u*15+o,v*15-o,2),.42,wet)}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=at(x),v=at(y),i=y*N+x,q=Math.hypot(u,v),a=Math.atan2(v,u),
   edge=1+(fbm(Math.cos(a)*2.4+o,Math.sin(a)*2.4+o,3)-.5)*.3+(fbm(u*11+o,v*11+o,2)-.5)*.12,al=1-mudStep(edge-.07,edge+.025,q);
  if(al<=0)continue;
  const h=H[i],slope=(H[y>1?i-2*N:i]-H[y<N-2?i+2*N:i])+(H[x>1?i-2:i]-H[x<N-2?i+2:i]),wet=W[i],
   tone=mudStep(.35,.85,h),rim=mudStep(.62,.98,q/edge),grain=(hsh(x+n*977,y)-.5)*6,light=1+Math.max(-.5,Math.min(.75,slope*4.5)),gloss=mudStep(.047,.113,slope)*62,
   lip=mudStep(.74,.86,q/edge)*(1-mudStep(.9,.97,q/edge)),soak=mudStep(.89,.95,q/edge);
  // A darker soaked middle, a raised churned lip and wet glints on the slopes facing the light.
  let r=(mudMix(44,98,tone)+lip*42-rim*4)*light+grain+gloss,gr=(mudMix(26,61,tone)+lip*28-rim*3)*light+grain*.8+gloss*.82,b=(mudMix(14,33,tone)+lip*17-rim*2)*light+grain*.6+gloss*.62;
  r*=1-soak*.42;gr*=1-soak*.44;b*=1-soak*.46;
  if(wet>0){// Water: dark and smooth, reflecting the sky in streaks, with a bright line along the near bank.
   const sky=mudStep(.52,.74,fbm(u*3+v*1.5+o,v*9-u*2+o,3)),bank=Math.max(0,wet-W[y>4?i-5*N-(x>4?5:0):i]);
   r=mudMix(r,mudMix(46,112,sky)+bank*105,wet);gr=mudMix(gr,mudMix(28,92,sky)+bank*96,wet);b=mudMix(b,mudMix(16,76,sky)+bank*80,wet)}
  d[i*4]=r;d[i*4+1]=gr;d[i*4+2]=b;d[i*4+3]=255*al*mudMix(.98,.9,rim)}
 g.putImageData(im,0,0);
 const k=half/MUD_PAD,R=(i,j)=>hsh(i+n*131,j),oval=(x,y,rx,ry,a,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,a,0,PI*2);g.fill()},
  spot=(i,j,lo,hi)=>{const a=R(i,j)*PI*2,q=(lo+(hi-lo)*Math.sqrt(R(i,j+1)))*k;return[Math.cos(a)*q,Math.sin(a)*q]};
 // Two trails of footprints stamped into the mud: a lit lip below a dark hollow.
 for(let t=0;t<2;t++){const[sx,sy]=spot(t,31,.2,.55),a=R(t,35)*PI*2;
  for(let s=0;s<4;s++){const f=(s-1.5)*.17*k,w=(s%2?.055:-.055)*k,x=sx+Math.cos(a)*f-Math.sin(a)*w,y=sy+Math.sin(a)*f+Math.cos(a)*w;
   if(Math.hypot(x,y)>.82*k)continue;
   for(const[dy,c]of[[3,'rgba(168,122,80,.6)'],[0,'rgba(18,9,4,.8)']]){oval(x,y+dy,.056*k,.036*k,a,c);oval(x+Math.cos(a)*.08*k,y+Math.sin(a)*.08*k+dy,.024*k,.031*k,a,c)}}}
 for(let i=0;i<26;i++){const[x,y]=spot(i,41,0,.9),s=(.008+R(i,45)*.019)*k,a=R(i,47)*PI;
  oval(x+2,y+3,s,s*.7,a,'rgba(20,11,5,.55)');oval(x,y,s,s*.7,a,i%3?'#5e4631':'#7c6549');oval(x-s*.25,y-s*.25,s*.4,s*.25,a,'rgba(255,232,196,.5)')}
 // Drops thrown past the edge.
 for(let i=0;i<34;i++){const[x,y]=spot(i,51,1.03,1.15),s=(.008+R(i,55)*.022)*k;
  oval(x,y,s,s*.8,R(i,57)*PI,'rgba(74,48,28,.85)');oval(x-s*.3,y-s*.3,s*.3,s*.2,0,'rgba(190,150,105,.6)')}}
const mudTex=n=>memo('mudtex'+n,()=>canvasTex(384,(g,half)=>mudPaint(n,g,half)));
// A random spot inside the puddle, away from its edge.
const mudSpot=(r,far)=>{const a=rnd(0,PI*2),d=far*r*Math.sqrt(Math.random());return{x:Math.cos(a)*d,z:Math.sin(a)*d}};
// The whole puddle: painted ground, lumps and stones in relief and bubbles that swell and burst.
function mudGround(x,z,r,du){const root=new THREE.Group(),ground=flat(geo('Plane',2,2),tintMat(0xffffff,mudTex(Math.floor(Math.random()*MUD_VARIANTS))),0,.07,0),
  few=LOWFX?.5:1,lumps=[],bubbles=[];
 root.position.set(x,0,z);ground.scale.set(r*MUD_PAD,r*MUD_PAD,1);ground.rotation.z=rnd(0,PI*2);ground.renderOrder=1;root.add(ground);
 for(let i=0,n=Math.round(Math.min(30,6+r*r*.7)*few);i<n;i++){const p=mudSpot(r,.9),s=rnd(.08,.19),m=mesh(geo('Dodecahedron',1,0),0,p.x,.07,p.z,M(i%3?MUDD:MUDC,0x160c05));
  m.rotation.y=rnd(0,PI*2);root.add(m);lumps.push({m,s})}
 const newBubble=(b,t)=>{const p=mudSpot(r,.8);b.m.position.set(p.x,.07,p.z);b.s=rnd(.2,.42);b.t=t+rnd(0,.9);b.d=rnd(.45,1.1)};
 for(let i=0,n=Math.round(Math.min(14,4+r*1.4)*few);i<n;i++){const m=mesh(geo('Sphere',1,10,5,0,PI*2,0,PI/2),0,0,0,0,M(MUDD,i%3?0x140a04:0x1e1108)),b={m},glint=mesh(geo('Sphere',.22,6,4),0,-.35,.82,-.35,MB(0xf2dcc0));m.add(glint);root.add(m);newBubble(b,0);bubbles.push(b)}
 vobj(root,du,(q,u)=>{const f=Math.min(1,(1-u)*du/.5),spread=.7+.3*mudStep(0,.15,q.t);
  root.scale.set(spread,1,spread);ground.material.opacity=f;
  for(const{m,s}of lumps)m.scale.set(s*f,s*.5*f,s*f);
  for(const b of bubbles){let k=(q.t-b.t)/b.d;
   if(k>=1){if(f>=1){const p=b.m.position;for(let i=0;i<3;i++)BITS.add(particle(x+p.x,.2,z+p.z,i%2?MUDC:MUDL,{size:b.s*.35,vx:rnd(-1.5,1.5),vy:rnd(1.5,3.5),vz:rnd(-1.5,1.5)}))}newBubble(b,q.t);k=-1}
   const s=k<0?0:b.s*Math.sqrt(k)*f;b.m.visible=s>0;b.m.scale.set(s,s*.8,s)}})}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX,{
 mudslam(x,z,r){decal('wave',x,z,r,MUDC,{from:.25,life:.4,alpha:.85});quake(x,z,.12);for(let i=0;i<18;i++){const a=rnd(0,PI*2),d=rnd(.5,r);BITS.add(particle(x+Math.cos(a)*d,.3,z+Math.sin(a)*d,i%2?MUDC:MUDD,{size:rnd(.1,.2),vx:Math.cos(a)*2,vy:rnd(2,5),vz:Math.sin(a)*2}))}},
 mudsteal(i,j){onPl(i,a=>onPl(j,b=>{for(let n=1;n<12;n++){const u=n/12;glow(a.x+(b.x-a.x)*u,1.3+Math.sin(PI*u),a.z+(b.z-a.z)*u,MUDL,{size:.35,life:.2+u*.2})}}))},
 mudboom(x,z,r,du){decal('wave',x,z,r*1.1,MUDL,{from:.1,life:.45,alpha:.95});quake(x,z,.3);puff(x,z,r*.6,MUDC,20);
  for(let i=0;i<30;i++){const a=rnd(0,PI*2),d=rnd(0,r);BITS.add(particle(x+Math.cos(a)*d,.4,z+Math.sin(a)*d,i%2?MUDC:MUDD,{size:rnd(.14,.3),vx:Math.cos(a)*3,vy:rnd(4,9),vz:Math.sin(a)*3}))}
  VX.mudpuddle(x,z,r,du)},
 // A slowing puddle; it fades out during its last half second.
 mudpuddle(x,z,r,du){mudGround(x,z,r,du)},
 mudcrash(x,z,r,wall){decal('wave',x,z,r*1.1,MUDL,{from:.1,life:.45,alpha:.95});decal('splat',x,z,r*.9,MUDD,{life:3,alpha:.9});puff(x,z,r*.6,MUDC,wall?34:20);quake(x,z,wall?.45:.25);
  for(let i=0;i<(wall?44:26);i++){const a=rnd(0,PI*2),d=rnd(0,r*.6);BITS.add(particle(x+Math.cos(a)*d,.5,z+Math.sin(a)*d,i%2?MUDC:MUDD,{size:rnd(.14,wall?.4:.28),vx:Math.cos(a)*rnd(3,7),vy:rnd(4,wall?12:8),vz:Math.sin(a)*rnd(3,7)}))}},
 // One wave of Mud Tide: mud bursting along its band of the cone.
 mudwave(x,z,a,r0,r1,h){quake(x,z,.15);const n=Math.ceil(r1*h*2.2);
  for(let i=0;i<=n;i++){const b=a-h+h*2*i/n,r=rnd(r0+(r1-r0)*.4,r1),px=x+Math.sin(b)*r,pz=z+Math.cos(b)*r;decal('splat',px,pz,rnd(.6,1),MUDD,{life:1.2,alpha:.85});puff(px,pz,.6,MUDC,3);
   for(let j=0;j<3;j++)BITS.add(particle(px,.3,pz,j%2?MUDC:MUDL,{size:rnd(.13,.28),vx:Math.sin(b)*rnd(1,4),vy:rnd(4,9),vz:Math.cos(b)*rnd(1,4)}))}},
 // A temporary wall: its blocks join the common walls (collision, pathing and minimap) for "du" seconds.
 mudwall(id,x,z,a,len,h,du){const pts=mudWallPts(x,z,a,len,h),g=new THREE.Group();
  pts.forEach((o,i)=>{const m=mesh(geo('Cylinder',.62,.8,1.5,7),0,o.x,.72,o.z,M(i%2?MUDC:MUDD));m.rotation.y=i;g.add(m);const top=mesh(geo('Dodecahedron',.55,0),0,o.x+((i*.37)%1-.5)*.3,1.45+((i*.61)%1)*.25,o.z,M(i%3?MUDC:MUDL));top.rotation.set(i,i*2,0);g.add(top);decal('splat',o.x,o.z,1.2,MUDD,{life:du,alpha:.9})});
  g.position.y=-1.6;S.add(g);MUDW.push({id,pts,g,t:du*TS,age:0});WL.push(...pts);wallsChanged(pts);quake(x,z,.3)},
 mudwallbreak(id){const i=MUDW.findIndex(w=>w.id==id);if(i>=0)mudWallCrumble(mudWallDrop(i))},
 mudshield(i){onPl(i,p=>{decal('wave',p.x,p.z,2.4,MUDL,{from:.2,life:.45,follow:p});burst(p,MUDC,12)})}});
classHooks({end:mudEnd,tick:mudTick,playerTick:mudPlayerTick,reset:mudReset});
// Exposure: the shield grows while held (damage taken stays taken) and rivals in reach lose part of theirs to it; pressing the key again
// or a stun/fear/silence sets it off early. It does not use the charging pose.
defCharge('mud_exposure',{w:18,slot:0,time:()=>MUD.exposure.charge,vel:()=>MUD.exposure.vel,
 start:()=>({base:mudShieldVal(),robbed:new Set()}),tick:mudChargeTick,release:mudRelease,cc:'release',repress:true,free:[1],attack:true});
defClass(18,{skill:mudSkill,pose:['shout','shout','shout'],payHp:i=>i==0});
defSpeed(mudSpd);
defShield(numShield('mudSh',{order:1,color:'#d8a870'}));
defStatus({fields:{mudSlow:0,mudSlowK:1},holds:['mudSlow'],tick:mudStatus,slow:e=>e.mudSlow>0?e.mudSlowK:null});
defClass(18,{attack:mudAttack,busy:()=>!!(P.mudRoll||P.mudCone)});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(18,{tips:({})=>[
[tl('skill.mud_exposure'),mudExposureText()],
[tl('skill.dirt_charge'),mudChargeText()],
[tl('skill.mud_tide'),mudTideText()]]});
defClass(18,{basicTip:()=>mudBasicText()});
defClass(18,{weaponName:'levelup.mud_cultist'});

// Aim preview: the path of the rolling Dirt Charge ball. Returns null for the other skills.
function mudAimSpec(skillIndex) {
  if (skillIndex !== 1) {
    return null;
  }
  return { line: MUD.charge.dist, wide: 2 * PCR, c: 0xa8784a };
}

// The first skill costs a share of max health; the other two show no cost.
function mudSkillCost(skillIndex) {
  if (skillIndex !== 0) {
    return null;
  }
  const maxHealth = (P && P.max) || 100;
  return Math.ceil(maxHealth * MUD.exposure.hpCost);
}

defClass(18, {
  mesh: 23,
  offhand: 1,
  noMana: 1,
  // The first skill (Exposure) is a channel: holding its key must not re-cast it.
  noRepeat: (skillIndex) => skillIndex === 0,
  noCost: (skillIndex) => skillIndex > 0,
  aim: mudAimSpec,
  cost: mudSkillCost,
  bot: mudBot,
  coat: mudCoat,
  bakeTint: mudTint,
  // Dash button while rolling turns the ball instead of dashing; returns true when it handled the press.
  dashRedirect: (direction) => {
    if (!P.mudRoll) {
      return false;
    }
    mudRedirect(direction);
    return true;
  },
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(18,{passive:{ic:'🟤',n:tl('passive.living_mud'),d:()=>mudPassiveText(),st:p=>p.mudN>0?{v:'×'+p.mudN,f:Math.min(1,p.mudN/MUD.coat.full)}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(48,(L,s,f1)=>{
 if(P.mudSh>0)L.push({id:'mudsh',ic:'🟤',n:tl('buff.mud_shield_name'),v:''+nr(P.mudSh),t:P.mudShT,T:P.mudShD||mudShieldDur()*TS,c:'#a8784a',tip:tl('buff.mud_shield',[nr(P.mudSh),s(P.mudShT),mudDec(mudRadius()),mudDec(100*MUD.shield.slow),mudDec(100*mudHealK())])});});
