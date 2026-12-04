// Priest Staff (weapon 17): holy orbs, the Consecrate passive, Holy Orb and Power Shield (both charged by holding their key)
// and Holy Novas. Silence, the crowd control of the first nova, lives here too.
// PRIEST is defined in balance_orcs.js. Times there are in seconds (multiplied by TS when used); lists are values per skill level.
// Player state: pr* fields. P.chg (charge in progress, see charge.js), prSh / prShT / prShEmp (shield, on whoever receives it; empowered one),
// prRegT / prRegHp / prRegMp / prRegBy (regeneration of an empowered shield: time left, per second, caster), prCN / prCK / prCT
// (Consecrate speed: stacks, speed per stack, time left), prMp (extra mana regeneration while that buff lasts), prSilD (silence left),
// prEmpN / prEmpT (empowerment of the next Holy Orb or Power Shield: rival orcs silenced, time left).
// Target state (monsters and arena proxies): prSlow / prSlowK (slow, speed kept), sil (silence) and consT (consecrated mark).
// PRB: basic orbs and Holy Orbs flying in a straight line, PRH: Holy Orbs bouncing, PRN: nova casts (host/solo only).
// PRV: per player visuals, PRM: marks over enemies (everyone).
const PRB=[],PRH=[],PRN=[],PRV=new Map(),PRM=new Map();
const PRW=0xffffff,PRY=0xffe27a,PRG=0xffc83a,PRO=0xffb060,PRP=0xc09aff,PRGR=0x8affa8;
// Snapshot kinds of the projectiles and status bits of enemyBits (fx/vfxplay.js).
const PR_BASIC=30,PR_ORB=31,PR_EMP_ORB=32,PR_SIL_BIT=1<<25,PR_CONS_BIT=1<<26,PR_CHARGE_BIT=1<<27;
// Violets of the empowered priest, Holy Orb and Power Shield.
const PRVI=0x8a30e0,PRVL=0xd9a8ff,PRVD=0x5a14a0;
// Health and mana regeneration tints of the empowered Power Shield.
const PRRR=0xff4a5e,PRRB=0x4aa0ff,PRRG=0x4cff8a;
// Nova kinds.
const NOVA_SLOW=0,NOVA_SILENCE=1,NOVA_HEAL=2,NOVA_SMALL=3,NOVA_FEAR=4;
// Colour of each nova kind.
const PRC=[PRO,PRP,PRGR,PRGR,PRVI];

// --- Values shared by the code and the tooltips (acting player = P unless given) ---
const prLerp=(a,b,k)=>a+(b-a)*k;
const priestDmg=(base,ap)=>(base+apAdd(ap))*skillDmgMult();
// Holy Orb and Power Shield at charge k (0 = just pressed, 1 = full).
const priestOrbDmg=k=>{const c=nv(PRIEST.orb,0);return priestDmg(prLerp(c.damage,c.damageMax,k),prLerp(c.ap,c.apMax,k))};
const priestBounceDmg=k=>{const c=nv(PRIEST.orb,0);return priestDmg(prLerp(c.bounce,c.bounceMax,k),c.apBounce)};
const priestShieldVal=k=>{const c=nv(PRIEST.shield,1);return priestDmg(prLerp(c.shield,c.shieldMax,k),prLerp(c.ap,c.apMax,k))*arHeal()};
const priestNovaDmg=()=>{const c=nv(PRIEST.nova,2);return priestDmg(c.damage,c.apDamage)};
const priestSlowLost=()=>{const c=nv(PRIEST.nova,2);return Math.min(c.slowMax,c.slow+apAdd(c.apSlow))};
const priestHeal=()=>{const c=nv(PRIEST.nova,2);return priestDmg(c.heal,c.apHeal)*arHeal()};
const priestSmallHeal=()=>{const c=nv(PRIEST.nova,2).small;return priestDmg(c.heal,c.apHeal)*arHeal()};
// Holy Orb empowerment, per rival orc caught by the silence nova: damage fraction and flat damage (both grow with Holy Novas).
const priestEmpPct=()=>nv(PRIEST.nova,2).empower.damage;
const priestEmpFlat=()=>priestDmg(0,nv(PRIEST.nova,2).empower.ap);
// Damage of one Holy Orb hit empowered by n orcs (n = 0 leaves it unchanged).
const priestEmpDmg=(d,n)=>n?d*(1+n*priestEmpPct())+n*priestEmpFlat():d;
const priestEmpowered=pl=>pl.prEmpT>0||!!(pl.chg&&pl.chg.emp);
// Empowered Power Shield (values grow with Holy Novas): extra points and share of the missing health it regenerates.
const priestEmpShield=(pl=P)=>nv(PRIEST.nova,2,pl).empower.shield;
const priestEmpShieldBonus=()=>{const c=priestEmpShield();return priestDmg(c.bonus,c.ap)*arHeal()};
const priestEmpHpShare=()=>priestEmpShield().hpRegen*arHeal();
// Damage multiplier of whatever enemy e deals: reduced while it carries the Consecrate mark.
const consDmg=e=>e&&e.consT>0?1-PRIEST.passive.weaken:1;
// Consecrate: speed per stack and extra mana regeneration, both growing with the hero level.
const priestStackK=(pl=P)=>PRIEST.passive.speed+PRIEST.passive.speedLv*pl.lvl;
const priestManaK=(pl=P)=>PRIEST.passive.manaRegen+PRIEST.passive.manaRegenLv*pl.lvl;
const priestSpd=pl=>pl.prCT>0?1+pl.prCN*pl.prCK:1;
const priestCost=()=>P.mmp*PRIEST.basic.mp;
const silenced=pl=>NET.role=='guest'?!!(pl.prSt&PR_SNAP_SIL):!!(pl.pvpE&&pl.pvpE._sil>0);

// --- Consecrate, slows and silence ---
// The acting priest consecrates enemy e: every enemy gets the mark; rival orcs feed the buff, and so does any enemy hit by the Holy Orb.
function consecrate(e,orb){if(P.w!=17||e.t.crate||e.tot||e.skel)return;e.consT=PRIEST.passive.mark*TS;if(!e.pvp&&!orb)return;
 const c=PRIEST.passive;P.prCN=Math.min(c.max,(P.prCT>0?P.prCN:0)+1);P.prCK=priestStackK();P.prMp=priestManaK();P.prCT=c.dur*TS}
// A shield or heal while Consecrate is active restarts its duration. On another ally it also shares the stacks and the
// mana regeneration.
function priestShare(tg){if(P.w!=17||!(P.prCT>0))return;const t=PRIEST.passive.dur*TS,mp=priestManaK();
 if(tg===P){P.prCT=t;return}
 tg.prCN=Math.max(tg.prCT>0?tg.prCN:0,P.prCN);tg.prCK=P.prCK;tg.prCT=P.prCT=t;tg.prMp=P.prMp=mp;V_('prbless',pid(tg),0)}
// lost = share of speed removed. The strongest slow wins while one is running.
function priestSlow(e,lost,dur){if(e.dead||e.t.crate||e.tot||e.skel)return;e.prSlowK=e.prSlow>0?Math.min(e.prSlowK,1-lost):1-lost;e.prSlow=Math.max(e.prSlow||0,dur*TS)}
function silence(e,dur){if(e.dead||e.t.crate||e.tot||e.skel)return;e.sil=Math.max(e.sil||0,dur*TS);pop(e.g.position,lk('float.silenced'),'#c09aff')}
// A silenced orc loses whatever it was charging or channeling (see pvpProxy).
function silenceCut(pl){if(pl.chan){pl.chan=null;pl.cast=null}chargeCancel(pl);pl.brSong=0}

// True while e holds the first basic hit of some priest: the next one in a row consecrates it.
const priestCharged=e=>PL.some(pl=>pl.prHitE===e&&pl.prHitT>0&&!pl.down&&!pl.gone);

// --- Basic attack ---
function priestAttack(){const c=PRIEST.basic,a=P.g.rotation.y;P.mp=Math.max(0,P.mp-priestCost());
 priestShot(PR_BASIC,a,c.sp,c.range,{d:atkDmg()*c.dm,half:c.radius,src:'b'});SFX.prshot()}
function priestShot(k,a,sp,range,o){const m=priestMesh(k,P.p.x,1.3,P.p.z);m.rotation.y=a;S.add(m);
 PRB.push({m,k,v:V(Math.sin(a)*sp,0,Math.cos(a)*sp),life:range/sp,h:new Set(),ow:P,...o})}
function priestBasicHit(f,e){const c=PRIEST.basic,p=e.g.position,crit=Math.random()<CHARACTER.crit;V_('prhit',p.x,p.z,0);
 basicHurt(e,f.d*rnd(.9,1.1)*(crit?CHARACTER.critMult:1),crit);if(e.t.crate)return;
 // Second orb in a row on the same enemy: slow and Consecrate.
 if(P.prHitE===e&&P.prHitT>0){priestSlow(e,c.slow,c.slowDur);consecrate(e);P.prHitE=null;P.prHitT=0}
 else{P.prHitE=e;P.prHitT=c.window*TS}}

// --- Skills 1 and 2: charged while the key is held ---
// Orb (skill 0) and Power Shield (skill 1) charge while the key is held; mana is paid on press, a stun/fear/silence cuts the charge.
function priestSkill(i){if(i<2){P.dest=null;chargeStart(i?'priest_shield':'priest_orb')}else priestNova()}
const priestChargeStart=i=>()=>({i,tg:null,paid:mcost(P.w,i,P.up[i]),emp:P.prEmpT>0?P.prEmpN:0});
function priestChargeTick(){P.cast={k:'raise',t:.2,d:.38}}
function priestRelease(k,ch){faceCur();aimCur(.3);P.cast={k:ch.i?'shout':'raise',t:.3,d:.38};
 // The skill takes the empowerment running now, or the one it started charging with, and uses it up.
 const emp=P.prEmpT>0?P.prEmpN:ch.emp;P.prEmpT=P.prEmpN=0;
 tmRun('s'+ch.i,null,()=>ch.i?priestShield(k,ch.tg,emp):priestOrb(k,ch.paid,emp))}
// emp = rival orcs that empowered it (0 = normal orb).
function priestOrb(k,paid,emp){const c=nv(PRIEST.orb,0),b=nv(PRIEST.nova,2).empower,sp=c.sp*(emp?b.speed:1);
 priestShot(emp?PR_EMP_ORB:PR_ORB,P.g.rotation.y,sp,c.range,{d:priestEmpDmg(priestOrbDmg(k),emp),db:priestEmpDmg(priestBounceDmg(k),emp),sp,left:c.bounces,paid,half:c.radius*(emp?b.size:1),src:'s0',holy:true});SFX.prorb()}
// tgt: ally chosen by a bot; players use the ally under the cursor (themselves if there is none).
// emp = rival orcs that empowered it (0 = normal shield).
function priestShield(k,tgt,emp){const c=nv(PRIEST.shield,1),tg=tgt&&!tgt.down&&!tgt.gone?tgt:allyAim(),sh=priestShieldVal(k)+(emp?priestEmpShieldBonus():0);
 tg.prSh=sh;tg.prShT=c.dur*TS;tg.prShBy=P;tg.prShEmp=emp?1:0;tmShield(P,sh,'s1');V_('prshield',pid(),pid(tg),emp?1:0);SFX.prshield();priestShare(tg);
 if(emp)priestShieldBurst(tg)}
// The extras of an empowered shield on tg: regeneration of what it is missing now, and a fear nova around it.
function priestShieldBurst(tg){const c=priestEmpShield();
 tg.prRegT=c.regenDur*TS;tg.prRegHp=Math.max(0,tg.max-tg.hp)*priestEmpHpShare()/c.regenDur;tg.prRegMp=Math.max(0,tg.mmp-tg.mp)*c.mpRegen/c.regenDur;tg.prRegBy=P;
 V_('prnova',tg.p.x,tg.p.z,c.radius,NOVA_FEAR);
 for(const e of priestFoes(tg.p.x,tg.p.z,c.radius))if(!e.tot&&!e.skel)fearApply(e,tg,c.fear,c.fearVel)}
function priestRegenTick(dt){if(!(P.prRegT>0))return;const s=Math.min(dt,P.prRegT)/TS;
 tmHeal(P,P.prRegHp*s,'s1',P.prRegBy||P);P.mp=Math.min(P.mmp,P.mp+P.prRegMp*s);
 P.prRegT-=dt;if(P.prRegT<=0){P.prRegT=P.prRegHp=P.prRegMp=0;P.prRegBy=null}}

// --- Holy Orb bounces ---
// Closest enemy around the last target. It may be one hit before, never the same twice in a row. With no other enemy in
// reach the orb bounces off the priest (never twice in a row either), who can then send it back.
function priestNext(last){const r=nv(PRIEST.orb,0).bounceRadius,q=last.g.position;let best=null,bd=r;
 for(const e of E){if(e===last||e.dead||e.t.crate||wlkDodged(e))continue;const d=Math.hypot(e.g.position.x-q.x,e.g.position.z-q.z)-e.cr;if(d<=bd){bd=d;best=e}}
 if(!best&&!last.pr&&!P.down&&!P.gone&&Math.hypot(P.p.x-q.x,P.p.z-q.z)<=r)best=priestSelf(P);
 return best}
// The priest as a bounce target, shaped like an enemy for the flight code. pr marks it.
const priestSelf=pl=>({pr:true,g:{position:pl.p},cr:.6,get dead(){return!!(pl.down||pl.gone)}});
const PR_HOP=.12; // shortest time of one bounce, so close enemies still show the orb travelling
function priestOrbHit(f,e,d){const p=e.g.position;V_('prhit',p.x,p.z,f.k==PR_EMP_ORB?2:1);hurt(e,d,false);consecrate(e,true)}
// Sends the orb on to its next victim, or ends it.
function priestBounce(f,from){const tg=f.left>0?priestNext(from):null;if(!tg){S.remove(f.m);return false}
 f.left--;f.tg=tg;f.last=from;f.t=0;return true}

// The orb landed its last bounce on e: the mana it cost comes back and a healing nova bursts there.
function priestOrbFull(f,e){const a=Math.min(f.paid||0,P.mmp-P.mp),q=e.g.position;if(a>0&&!P.down){P.mp+=a;pop(P.p,'+'+Math.round(a),'#7fb0ff')}
 priestHealNova(P,q,NOVA_HEAL,'s0')}
// A single healing nova of kind k at q, cast by the priest ow. src = skill credited in the stats.
function priestHealNova(ow,q,k,src){PRN.push({x:q.x,z:q.z,t:0,seq:[k],ow,src})}
// The Power Shield on pl was destroyed before running out (damage or a shield breaker).
// Its caster also gets back part of the remaining Power Shield cooldown.
function priestShieldBroke(pl){const by=pl.prShBy;pl.prSh=pl.prShT=pl.prShEmp=0;pl.prShBy=null;if(!by||by.gone)return;
 if(by.cd[1]>0)by.cd[1]*=1-PRIEST.shield.brokeCdCut;priestHealNova(by,pl.p,NOVA_SMALL,'s1')}

// Host/solo simulation of the orbs and novas.
function priestTick(dt){
 for(let i=PRB.length-1;i>=0;i--){const f=PRB[i];withPS(f.ow,f.src,()=>{const p=f.m.position,t=Math.min(dt,Math.max(0,f.life)),n=Math.max(1,Math.ceil(f.v.length()*t/.4));let done=false,hit=null;
  for(let s=0;s<n&&!done;s++){p.addScaledVector(f.v,t/n);
   // The Holy Orb flies through pillars and walls.
   if(!f.holy&&inPillar(p))done=true;
   else for(const e of E){if(e.dead||wlkDodged(e)||Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)>=f.half+e.cr)continue;hit=e;done=true;break}}
  f.life-=dt;
  if(hit&&f.holy){PRB.splice(i,1);const q=hit.g.position;p.x=q.x;p.z=q.z;priestOrbHit(f,hit,f.d);if(priestBounce(f,hit))PRH.push(f);return}
  if(hit){if(hit.tot)tmRun('b',null,()=>priestBasicHit(f,hit));else priestBasicHit(f,hit)}
  if(done||f.life<=0){S.remove(f.m);PRB.splice(i,1)}})}
 for(let i=PRH.length-1;i>=0;i--){const f=PRH[i];withPS(f.ow,f.src,()=>{const p=f.m.position;f.t+=dt;
  // The target vanished: look for another one around where the orb is now.
  if(f.tg.dead){const tg=priestNext({g:f.m,pr:f.last.pr});if(!tg||f.t>4*TS){S.remove(f.m);PRH.splice(i,1);return}f.tg=tg}
  const q=f.tg.g.position,dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz),step=Math.min(l,f.sp*dt);
  if(l>.01){p.x+=dx/l*step;p.z+=dz/l*step;f.m.rotation.y=Math.atan2(dx,dz)}
  if(l-step>f.tg.cr*.5||f.t<PR_HOP*TS)return;
  const e=f.tg;
  // On the priest it deals nothing: it spends the bounce and restarts Consecrate.
  if(e.pr){priestShare(P);V_('prbless',pid(),0)}else priestOrbHit(f,e,f.db);
  if(!f.left)priestOrbFull(f,e);if(!priestBounce(f,e))PRH.splice(i,1)})}
 for(let i=PRN.length-1;i>=0;i--){const n=PRN[i];const src=n.src||'s2';withPS(n.ow,src,()=>{
  if(n.pl&&!n.pl.down&&!n.pl.gone){n.x=n.pl.p.x;n.z=n.pl.p.z}
  n.t-=dt;if(n.warn)priestWarn(n);if(n.t>0)return;
  const k=n.seq.shift(),c=nv(PRIEST.nova,2),r=priestNovaRadius(k);n.t=c.every*TS;n.warned=false;
  V_('prnova',n.x,n.z,r,k);
  if(k==NOVA_SILENCE){let hits=0,orcs=0;SFX.prsilence();
   for(const e of priestFoes(n.x,n.z,r)){hits++;if(e.pvp&&!e.tot&&!e.skel)orcs++;silence(e,c.silence);consecrate(e)}
   // Rival orcs caught empower the next Holy Orb or Power Shield; a new empowerment replaces the previous one.
   if(orcs&&!P.down){P.prEmpN=orcs;P.prEmpT=c.empower.dur*TS}
   // Nobody caught: the slow and the big heal become small healing novas.
   n.seq=hits?[NOVA_SLOW,NOVA_HEAL]:Array(c.small.count).fill(NOVA_SMALL)}
  else if(k==NOVA_SLOW){const lost=priestSlowLost();SFX.prslow();for(const e of priestFoes(n.x,n.z,r)){priestSlow(e,lost,c.slowDur);consecrate(e)}}
  else{const h=k==NOVA_HEAL?priestHeal():priestSmallHeal();SFX.prheal();
   for(const pl of priestAllies(n.x,n.z,r)){const a=tmHeal(pl,h,src,P);if(a>0)healShow(pl,a);priestShare(pl)}}
  // Every nova hurts the enemies inside, after its own effect.
  const dmg=priestNovaDmg();for(const e of priestFoes(n.x,n.z,r))hurt(e,dmg,false);
  if(!n.seq.length)PRN.splice(i,1)})}}
const priestNovaRadius=k=>{const c=nv(PRIEST.nova,2);return k==NOVA_SMALL?c.small.radius:c.radius};
// Marks the area of the coming nova once, "warning" seconds before it hits. It follows the same ally as the nova.
function priestWarn(n){if(n.warned||n.t>nv(PRIEST.nova,2).warning*TS)return;n.warned=true;const k=n.seq[0];
 V_('prwarn',n.x,n.z,priestNovaRadius(k),k,n.pl&&!n.pl.down&&!n.pl.gone?pid(n.pl):-1,Math.max(0,n.t)/TS)}
const priestFoes=(x,z,r)=>E.filter(e=>!e.dead&&!e.t.crate&&!wlkDodged(e)&&Math.hypot(e.g.position.x-x,e.g.position.z-z)<r+e.cr);
const priestAllies=(x,z,r)=>PL.filter(pl=>!pl.down&&!pl.gone&&!(pl.cube>0)&&ally(pl,P)&&Math.hypot(pl.p.x-x,pl.p.z-z)<=r);

// --- Skill 3: Holy Novas ---
// Ally (the priest included) under the cursor and within reach: the novas follow it.
function priestNovaAlly(){if(!cursorAim())return null;const c=nv(PRIEST.nova,2);let tg=null,bd=c.pick;
 for(const pl of PL){if(pl.down||pl.gone||pl.cube>0||!ally(pl,P)||dist(pl.p,P.p)>c.range)continue;const q=Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z);if(q<bd){bd=q;tg=pl}}
 return tg}
function priestNova(){const c=nv(PRIEST.nova,2),pl=priestNovaAlly(),q=pl?pl.p:aimPoint(c.def,c.range);
 PRN.push({pl,x:q.x,z:q.z,t:c.warning*TS,warn:true,seq:[NOVA_SILENCE],ow:P})}

// --- Bots ---
// Plays as a support: shields whoever is most hurt, keeps the novas for fights or wounded allies, throws the orb in range.
function priestBot(me,tg,td){const ready=i=>me.up[i]&&!(me.cd[i]>0)&&!me.chg&&me.mp>=mcost(me.w,i,me.up[i]),at=(q,i)=>{const c=CUR.clone();CUR.copy(q);skill(i);CUR.copy(c)};
 const low=PL.filter(pl=>!pl.down&&!pl.gone&&ally(pl,me)&&dist(pl.p,me.p)<14).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
 // The empowerment is short-lived: spend it first, on a shield for a hurt ally or else on the orb.
 if(me.prEmpT>0&&ready(1)&&low&&low.hp<low.max*.75){at(low.p,1);if(me.chg)me.chg.tg=low;return}
 if(me.prEmpT>0&&ready(0)&&tg&&td<nv(PRIEST.orb,0,me).range-1){const q=posE(tg);if(q){at(q,0);return}}
 if(ready(1)&&low&&(low.hp<low.max*.75||tg&&td<9)){at(low.p,1);if(me.chg)me.chg.tg=low;return}
 if(ready(2)){if(low&&low.hp<low.max*.5){at(low.p,2);return}if(tg&&td<nv(PRIEST.nova,2,me).range){at(posE(tg)||me.p,2);return}}
 if(ready(0)&&tg&&td<nv(PRIEST.orb,0,me).range-1){const q=posE(tg);if(q)at(q,0)}}

// --- Timers ---
// Per target, per frame (enemyStep / arenaTick).
function priestStatus(e,dt){if(e.prSlow>0)e.prSlow-=dt;if(e.consT>0)e.consT-=dt;if(e.pvp){if(e._sil>0)e._sil=Math.max(0,e._sil-dt)}else if(e.sil>0)e.sil-=dt}
function priestEnd(pl){pl.prShBy=pl.prRegBy=null;pl.prShEmp=pl.prRegT=pl.prRegHp=pl.prRegMp=0;pl.prSh=pl.prShT=pl.prCN=pl.prCK=pl.prCT=pl.prMp=pl.prSilD=pl.prHitT=pl.prEmpT=pl.prEmpN=0;pl.prHitE=null}
// Per frame for the acting player (updPlayer).
function priestPlayerTick(dt){
 // Mirrored on the player for its own buff list (guests have no arena proxy).
 P.prSilD=P.pvpE?P.pvpE._sil||0:0;
 if(P.prShT>0){P.prShT-=dt;if(P.prShT<=0)P.prSh=P.prShT=P.prShEmp=0}
 priestRegenTick(dt);
 if(P.prCT>0){P.prCT-=dt;if(P.prCT<=0)P.prCT=P.prCN=P.prCK=P.prMp=0}
 if(P.prHitT>0)P.prHitT-=dt;
 if(P.prEmpT>0){P.prEmpT-=dt;if(P.prEmpT<=0)P.prEmpT=P.prEmpN=0}
}
function priestReset(){for(const f of PRB)S.remove(f.m);for(const f of PRH)S.remove(f.m);PRB.length=PRH.length=PRN.length=0;
 for(const[pl,v]of PRV)priestDropFx(v,pl);PRV.clear();for(const m of PRM.values())S.remove(m);PRM.clear()}

// --- Texts: every number comes from the same helpers and tables the code uses ---
const prDec=x=>String(+x.toFixed(2)).replace('.',I18N.dec);
const prPct=x=>prDec(100*x);
function priestOrbText(){const c=nv(PRIEST.orb,0),n=nv(PRIEST.nova,2),sk=skillDmgMult();
 return tl('skill.priest_orb_desc',[rt(PRIEST.charge.max),prPct(PRIEST.charge.vel),c.range,c.bounces,c.bounceRadius,
  nr(priestOrbDmg(0)),apTxt(c.ap*sk),nr(priestOrbDmg(1)),apTxt(c.apMax*sk),nr(priestBounceDmg(0)),nr(priestBounceDmg(1)),apTxt(c.apBounce*sk),
  prDec(n.radius),nr(priestHeal()),apTxt(n.apHeal*sk*arHeal()),nr(priestNovaDmg()),apTxt(n.apDamage*sk)])}
function priestShieldText(){const c=nv(PRIEST.shield,1),n=nv(PRIEST.nova,2),s=n.small,sk=skillDmgMult()*arHeal(),m=priestEmpShield();
 return tl('skill.priest_shield_desc',[rt(PRIEST.charge.max),prPct(PRIEST.charge.vel),rt(c.dur),nr(priestShieldVal(0)),apTxt(c.ap*sk),nr(priestShieldVal(1)),apTxt(c.apMax*sk),prDec(s.radius),nr(priestSmallHeal()),apTxt(s.apHeal*sk),nr(priestNovaDmg()),apTxt(n.apDamage*skillDmgMult()),prPct(c.brokeCdCut),
  nr(priestEmpShieldBonus()),apTxt(m.ap*sk),prDec(m.radius),rt(m.fear),ARENA.on?tl('skill.against_rival_orcs_s',[rt(m.fear*ARENA_SETTINGS.controls)]):'',prPct(1-m.fearVel),prPct(priestEmpHpShare()),prPct(m.mpRegen),prDec(m.regenDur)])}
function priestNovaText(){const c=nv(PRIEST.nova,2),s=c.small,b=c.empower,sk=skillDmgMult()*arHeal();
 return tl('skill.priest_nova_desc',[c.range,prDec(c.radius),prDec(c.every),prPct(priestSlowLost()),apPt(c.apSlow),prPct(c.slowMax),rt(c.slowDur),
  rt(c.silence),ARENA.on?tl('skill.against_rival_orcs_s',[rt(c.silence*ARENA_SETTINGS.controls)]):'',nr(priestHeal()),apTxt(c.apHeal*sk),
  s.count,prDec(s.radius),nr(priestSmallHeal()),apTxt(s.apHeal*sk),nr(priestNovaDmg()),apTxt(c.apDamage*skillDmgMult()),rt(c.warning),
  rt(b.dur),prPct(priestEmpPct()),nr(priestEmpFlat()),apTxt(b.ap*skillDmgMult()),prPct(b.speed-1),prPct(b.size-1)])}
function priestPassiveText(){const c=PRIEST.passive,n=P.prCT>0?P.prCN:0;
 return tl('passive.priest_consecrate_desc',[rt(c.mark),prPct(c.speed),prPct(c.speedLv),prPct(priestStackK()),c.max,rt(c.dur),prPct(c.manaRegen),prPct(c.manaRegenLv),prPct(priestManaK()),prPct(n*(P.prCK||0)),prPct(c.weaken)])}
function priestBasicText(){const c=PRIEST.basic;return tl('levelup.priest_basic',[nr(atkDmg()*c.dm),c.range,prDec(c.mp*100),rt(c.window),prPct(c.slow),rt(c.slowDur)])}

// --- Visuals (host and guests) ---
const prMat=(c,op)=>memo('priest'+c+'_'+op,()=>new THREE.MeshBasicMaterial({color:c,opacity:op,transparent:true,depthWrite:false}));
// Basic orb: white core in a golden shell. The Holy Orb is thicker and carries two spinning halos.
function priestMesh(k,x,y,z){const g=new THREE.Group(),emp=k==PR_EMP_ORB,big=emp||k==PR_ORB,r=big?PRIEST.orb.radius*.62:PRIEST.basic.radius*.75;
 g.add(mesh(geo('Sphere',r*.62,10,8),0,0,0,0,prMat(emp?PRVL:PRW,1)),mesh(geo('Sphere',r,12,9),0,0,0,0,prMat(emp?PRVI:PRY,emp?.7:big?.55:.45)));
 if(emp)g.scale.setScalar(PRIEST.nova.empower.size);
 if(big)for(const[rx,rz,c]of[[PI/2,0,emp?PRVD:PRG],[.6,.9,emp?PRVL:PRW]]){const m=mesh(geo('Torus',r*1.35,.055,5,22),0,0,0,0,prMat(c,.8));m.rotation.set(rx,0,rz);g.add(m)}
 g.position.set(x,y,z);return g}
// What travels in the snapshot per player: charge progress (bits 0-6), which skill charges (7), shield (8), Consecrate stacks (9-11), silenced (12),
// empowerment ready or charging (13), empowered shield (14).
const PR_SNAP_SIL=4096,PR_SNAP_EMP=8192,PR_SNAP_ESH=16384;
const priestSnap=pl=>(pl.w==17&&pl.chg?1+Math.floor(99*chargeK(pl))+(pl.chg.slot?128:0):0)+(pl.prSh>0?256:0)+512*Math.min(7,pl.prCT>0?pl.prCN:0)+(silenced(pl)?PR_SNAP_SIL:0)+(priestEmpowered(pl)?PR_SNAP_EMP:0)+(pl.prSh>0&&pl.prShEmp?PR_SNAP_ESH:0);
const priestSt=pl=>NET.role=='guest'?pl.prSt|0:priestSnap(pl);
// Aim preview of the charge in progress, local only. An empowered shield previews the area of its fear nova.
const priestEmpKey=pl=>!!(priestSt(pl)&PR_SNAP_EMP);
const priestView={own:true,key:priestEmpKey,
 make:(pl,foe,emp=priestEmpKey(pl))=>[pl.chgSlot==1||pl.chg&&pl.chg.slot==1?marker(0,0,emp?priestEmpShield(pl).radius:1,.12,emp?PRVI:PRY,.9,emp?.15:.25):lInd(pl.p,0,1,1,emp?PRVI:PRY,.2)],
 update:([m],pl,k)=>{const emp=priestEmpKey(pl),p=pl.p;
  if(pl.chg?pl.chg.slot:pl.chgSlot){const tg=withP(pl,allyAim);m.position.set(tg.p.x,.11,tg.p.z);m.scale.setScalar(emp?1:1+.6*k)}
  else{const c=nv(PRIEST.orb,0,pl),a=cursorAim()?Math.atan2(CUR.x-p.x,CUR.z-p.z):pl.g.rotation.y;
   m.position.set(p.x,.1,p.z);m.rotation.y=a;m.scale.set(c.radius*2*(emp?PRIEST.nova.empower.size:1),1,c.range);m.children[0].material.opacity=.15+.35*k}}};
for(const[kind,slot]of[['priest_orb',0],['priest_shield',1]])defCharge(kind,{w:17,slot,time:()=>PRIEST.charge.max,vel:()=>PRIEST.charge.vel,hold:.2,
 start:priestChargeStart(slot),tick:priestChargeTick,release:priestRelease,cc:'cancel',dashCancel:true,view:priestView});
// Power Shield: a white and gold bubble; the empowered one is dark violet with green, red (health) and blue (mana) rings.
function priestBubble(emp){const g=new THREE.Group();
 g.add(mesh(geo('Sphere',1.25,18,14),0,0,1.1,0,prMat(emp?PRVD:PRY,emp?.36:.16)),mesh(geo('Sphere',1.18,18,14),0,0,1.1,0,prMat(emp?0x1c0630:PRW,emp?.22:.09)));
 const rings=new THREE.Group();rings.position.y=1.1;
 for(const[rx,rz,c]of[[PI/2,0,emp?PRRG:PRY],[.35,.5,emp?PRRR:PRW],[-.4,-.6,emp?PRRB:PRG]]){const m=mesh(geo('Torus',1.26,.028,5,40),0,0,0,0,prMat(c,.65));m.rotation.set(rx,0,rz);rings.add(m)}
 g.add(rings,flat(geo('Ring',1.05,1.3,36),fx(emp?PRVI:PRY,.8,{depthWrite:false}),0,.12,0));g.userData.rings=rings;S.add(g);return g}
function priestDropFx(v,pl){priestDyeSet(pl,v.dye=0);if(v.bubble)kill(v.bubble);if(v.charge)kill(v.charge);v.bubble=v.charge=null}
function priestPlayerFx(pl,dt){let v=PRV.get(pl);if(!v){v={};PRV.set(pl,v)}
 const st=priestSt(pl),p=pl.p,t=T/TS,hidden=pl.down||pl.gone||stlHidden(pl),prog=hidden?0:st&127;
 const esh=!!(st&PR_SNAP_ESH);if(v.bubble&&v.bubbleEmp!=esh){kill(v.bubble);v.bubble=null}
 if(!hidden&&st&256){const b=v.bubble||(v.bubbleEmp=esh,v.bubble=priestBubble(esh));b.position.set(p.x,0,p.z);b.userData.rings.rotation.y=t*1.8;b.scale.setScalar(1+.03*Math.sin(t*5));
  if(often(16,dt)){const a=rnd(0,PI*2),d=rnd(.3,1.2);glow(p.x+Math.cos(a)*d,rnd(.1,1.4),p.z+Math.sin(a)*d,esh?[PRRG,PRRR,PRRB,PRVI][Math.random()*4|0]:Math.random()<.5?PRW:PRY,{vy:rnd(1.4,2.8),size:rnd(.16,.3),life:rnd(.6,1)})}}
 else if(v.bubble){kill(v.bubble);v.bubble=null;if(!hidden){const c=v.bubbleEmp?PRVI:PRY;burst(p,c,10);decal('wave',p.x,p.z,1.7,c,{from:.5,life:.35,alpha:.7})}}
 // Empowerment: clothes and eyes fade to violet quickly and back to normal slowly, with a violet aura of the same strength.
 const empOn=!!(st&PR_SNAP_EMP);v.dye=pl.down||pl.gone?0:empOn?Math.min(1,(v.dye||0)+dt/PR_DYE_IN):Math.max(0,(v.dye||0)-dt/PR_DYE_OUT);
 priestDyeSet(pl,v.dye);
 if(v.dye>0&&!hidden)priestAura(p,v.dye,dt,t);
 // Light gathering over the staff while charging.
 if(v.charge&&v.chargeEmp!=empOn){kill(v.charge);v.charge=null}
 if(prog){const k=(prog-1)/99,emp=empOn,c=v.charge||(v.chargeEmp=emp,v.charge=(()=>{const m=priestMesh(emp?PR_EMP_ORB:PR_ORB,0,0,0);S.add(m);return m})());
  c.position.set(p.x,3.1,p.z);c.scale.setScalar((.25+.75*k)*(emp?PRIEST.nova.empower.size:1));c.rotation.y=t*6;
  if(often(20+30*k,dt)){const a=rnd(0,PI*2),d=rnd(1,1.8),life=.3;glow(p.x+Math.cos(a)*d,rnd(1.5,3.5),p.z+Math.sin(a)*d,Math.random()<.5?(emp?PRVL:PRW):(emp?PRVI:PRY),{vx:-Math.cos(a)*d/life,vz:-Math.sin(a)*d/life,size:.2,life})}}
 else if(v.charge){kill(v.charge);v.charge=null}
 if(hidden)return;
 const n=st>>9&7;
 if(n&&often(5*n,dt))glow(p.x+rnd(-.5,.5),rnd(.05,.5),p.z+rnd(-.5,.5),Math.random()<.6?PRY:PRW,{vy:.9,size:.22,life:.45});
 if(pl.w==17&&often(5,dt)){const a=pl.g.rotation.y;glow(p.x+Math.sin(a)*1.1-Math.cos(a)*.7+rnd(-.2,.2),1.9+rnd(-.3,.4),p.z+Math.cos(a)*1.1+Math.sin(a)*.7+rnd(-.2,.2),Math.random()<(v.dye||0)?PRVI:Math.random()<.6?PRW:PRY,{vy:.7,size:.18,life:.5,alpha:.8})}}
// Seconds the violet takes to cover the priest and to fade away.
const PR_DYE_IN=.2,PR_DYE_OUT=.8;
function priestAura(p,k,dt,t){glow(p.x,.2,p.z,PRVD,{size:3.2+.25*Math.sin(t*7),life:.1,alpha:.5*k,grow:0});
 glow(p.x,1.3,p.z,PRVI,{size:2.6,life:.1,alpha:.16*k,grow:0});
 if(often(30*k,dt)){const a=rnd(0,PI*2),d=rnd(.45,1.05);glow(p.x+Math.cos(a)*d,rnd(.1,1.6),p.z+Math.sin(a)*d,Math.random()<.7?PRVI:PRVL,{vy:rnd(1,2.4),size:rnd(.22,.45),life:rnd(.45,.8),alpha:.9*k})}}
// Marks over enemies: a golden halo on the ground and a haloed cross overhead (consecrated), two orbiting circles of
// which one is lit (one basic hit landed, see priestCharged) and a crossed violet ring overhead (silenced).
const prMark=(build)=>{const g=new THREE.Group();build(g);return g};
const PR_HALO=prMark(g=>{const m=new THREE.Mesh(new THREE.RingGeometry(.72,.86,28),new THREE.MeshBasicMaterial({color:PRY,transparent:true,opacity:.8,depthWrite:false,side:2}));m.rotation.x=-PI/2;m.position.y=.14;g.add(m)});
const PR_SIGIL=prMark(g=>{const gold=new THREE.MeshBasicMaterial({color:PRG,transparent:true,opacity:.95,depthWrite:false}),
  pale=new THREE.MeshBasicMaterial({color:PRW,transparent:true,opacity:.95,depthWrite:false});
 const v=new THREE.Mesh(new THREE.BoxGeometry(.17,.92,.12),gold),h=new THREE.Mesh(new THREE.BoxGeometry(.6,.17,.12),gold),
  core=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),pale),r=new THREE.Mesh(new THREE.TorusGeometry(.4,.045,5,28),pale);
 h.position.y=core.position.y=r.position.y=.17;core.position.z=.05;g.add(v,h,core,r)});
// Height of the consecrate sigil and of the charge circles: above the head of a monster or of an orc.
const prSigilY=e=>e.t?2.4*e.t.s+1.9:4.5,prChargeY=e=>e.t?2.4*e.t.s+.9:2.9;
// The sigil bobs facing the camera, with a soft glow and motes of light rising along the body.
function prSigilFx(e,key,p,dt){let m=PRM.get(key);if(!m){m=PR_SIGIL.clone();S.add(m);PRM.set(key,m)}
 const t=T/TS,y=prSigilY(e);m.position.set(p.x,y+Math.sin(t*3)*.1,p.z);m.rotation.y=Math.atan2(off.x,off.z);m.scale.setScalar(1+.06*Math.sin(t*6));
 glow(p.x,m.position.y+.15,p.z,PRG,{size:1.2,life:.1,alpha:.12,grow:0});
 if(often(14,dt)){const a=rnd(0,PI*2),d=rnd(.4,.85);glow(p.x+Math.cos(a)*d,rnd(.2,y-1.2),p.z+Math.sin(a)*d,Math.random()<.6?PRY:PRW,{vy:rnd(1,2),size:rnd(.18,.32),life:rnd(.45,.75)})}}
// Two circles orbiting the head: the lit one is the hit already landed, the dim one the hit still missing.
function prChargeFx(e,p){const y=prChargeY(e),r=.7,s=.26,n=LOWFX?7:11;
 for(let k=0;k<2;k++){const a=T/TS*2.4+k*PI,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,on=!k;
  for(let j=0;j<n;j++){const b=j/n*PI*2;glow(x+Math.cos(b)*s,y+Math.sin(b)*s,z,on?PRY:0xc8bc98,{size:on?.2:.16,alpha:on?.95:.75,life:.1,grow:0})}
  if(on){glow(x,y,z,PRW,{size:.46,alpha:.9,life:.1,grow:0});glow(x,y,z,PRG,{size:.9,alpha:.4,life:.1,grow:0})}}}
const PR_MUTE=prMark(g=>{const mt=new THREE.MeshBasicMaterial({color:PRP,transparent:true,opacity:.95,depthWrite:false});
 const r=new THREE.Mesh(new THREE.TorusGeometry(.38,.07,5,22),mt),s=new THREE.Mesh(new THREE.BoxGeometry(.72,.1,.1),mt);r.position.y=s.position.y=3.4;s.rotation.z=PI/4;g.add(r,s)});
function priestFxTick(dtGame){const dt=dtGame/TS,seen=new Set(),guest=NET.role=='guest';
 for(const pl of PL)priestPlayerFx(pl,dt);
 for(const[pl,v]of PRV)if(!PL.includes(pl)){priestDropFx(v,pl);PRV.delete(pl)}
 const mark=(e,base,key,p)=>{let m=PRM.get(key);if(!m){m=base.clone();S.add(m);PRM.set(key,m)}seen.add(key);m.position.set(p.x,0,p.z);if(cam)m.rotation.y=base===PR_MUTE?cam.rotation.y:0};
 const marks=(e,code,p)=>{let k=e.prKeys;if(!k)k=e.prKeys={c:{},s:{},g:{}};
  if(code&PR_CONS_BIT){mark(e,PR_HALO,k.c,p);prSigilFx(e,k.g,p,dt);seen.add(k.g)}
  if(code&PR_CHARGE_BIT)prChargeFx(e,p);
  if(code&PR_SIL_BIT){mark(e,PR_MUTE,k.s,p);if(often(6,dt))glow(p.x+rnd(-.4,.4),rnd(2.4,3.2),p.z+rnd(-.4,.4),PRP,{vy:.5,size:.22,life:.4})}};
 for(const pl of PL){if(pl.down||pl.gone||stlHidden(pl))continue;marks(pl,guest?(pl.wlkE|0)<<10:pl.pvpE?enemyBits(pl.pvpE):0,pl.p)}
 for(const e of E)if(!e.dead&&!e.pvp&&e.g.visible)marks(e,guest?e.vst|0:enemyBits(e),e.g.position);
 for(const[key,m]of PRM)if(!seen.has(key)){S.remove(m);PRM.delete(key)}
 // The Holy Orb throws balls of light all along its path.
 for(const[k,m]of liveShots()){if(k!=PR_ORB&&k!=PR_EMP_ORB)continue;const emp=k==PR_EMP_ORB,p=m.position;m.children[2].rotation.z+=dt*9;m.children[3].rotation.x+=dt*7;
  for(let i=Math.floor(40*dt+Math.random());i>0;i--)glow(p.x+rnd(-.4,.4),p.y+rnd(-.4,.4),p.z+rnd(-.4,.4),Math.random()<.5?(emp?PRVL:PRW):(emp?PRVI:PRY),{vx:rnd(-2.6,2.6),vy:rnd(-.5,2.4),vz:rnd(-2.6,2.6),grav:3,size:rnd(.18,.34),life:rnd(.45,.8)})}}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
const prSparks=(x,z,r,c,n,core=PRW)=>{for(let i=0;i<n;i++){const a=rnd(0,PI*2),d=r*Math.sqrt(Math.random());glow(x+Math.cos(a)*d,rnd(.2,1),z+Math.sin(a)*d,i%3?c:core,{vy:rnd(1.4,3.2),size:rnd(.2,.4),life:rnd(.5,.9)})}};
Object.assign(VX,{
 // k: 0 basic orb, 1 Holy Orb, 2 empowered Holy Orb.
 prhit(x,z,k){const c=k==2?PRVI:PRY,w=k==2?PRVL:PRW,s=k==2?PRIEST.nova.empower.size:1;glow(x,1.3,z,c,{size:(k?2.4:1)*s,life:.2});glow(x,1.3,z,w,{size:(k?1.1:.5)*s,life:.12});prSparks(x,z,k?s:.4,c,k?16:5,w);if(k){decal('wave',x,z,1.8*s,c,{from:.2,life:.35});quake(x,z,.12)}},
 // e: 1 empowered shield.
 prshield(i,j,e){const c=e?PRVI:PRY,w=e?PRVL:PRW;onPl(j,p=>{pillar(p.x,p.z,c,{r:.9,h:4,life:.45,follow:p,alpha:.55});decal('wave',p.x,p.z,2,w,{from:.2,life:.45,follow:p});prSparks(p.x,p.z,1,c,18,w);if(e)for(const t of[PRRG,PRRR,PRRB])prSparks(p.x,p.z,1.2,t,8,t)});
  if(i!=j)onPl(i,a=>onPl(j,b=>{for(let n=1;n<14;n++){const u=n/14;glow(a.x+(b.x-a.x)*u,1.4+Math.sin(PI*u),a.z+(b.z-a.z)*u,n%2?c:w,{size:.32,life:.2+u*.2})}}))},
 prbless(i){onPl(i,p=>{decal('rune',p.x,p.z,1.7,PRY,{life:.7,spin:6,follow:p,from:.3});prSparks(p.x,p.z,.8,PRY,10)})},
 // Area warning of the coming Holy Nova: its edge at full size and a disc that reaches it when it hits. i = followed player (-1 = none).
 prwarn(x,z,r,k,i,dur){const c=PRC[k],pl=PL[i],m=marker(x,z,r,.14,c,.9,.1),f=flat(geo('Circle',1,36),fx(c,.22),x,.12,z);
  const at=o=>{if(pl){o.position.x=pl.p.x;o.position.z=pl.p.z}};
  vobj(m,dur,()=>at(m));vobj(f,dur,(q,u)=>{at(f);f.scale.setScalar(r*Math.max(.01,u))})},
 // Holy Novas, mostly white: violet tint (silence), orange (slow), green (the heals), deep violet (fear of the empowered shield).
 prnova(x,z,r,k){const c=PRC[k];
  decal('wave',x,z,r*1.04,PRW,{from:.12,life:.5,alpha:.95});decal('wave',x,z,r,c,{from:.08,life:.62,alpha:.85});decal('glow',x,z,r,c,{life:.45,from:.5,alpha:.3});decal('rune',x,z,r*.8,c,{life:.55,spin:k==1?-5:5,alpha:.55,from:.3});
  pillar(x,z,PRW,{r:.8,h:k==3?3:5,life:.4,alpha:.6});prSparks(x,z,r,c,k==3?22:34);quake(x,z,k==3?.08:.18)}});
classHooks({end:priestEnd,tick:priestTick,playerTick:priestPlayerTick,reset:priestReset});
defClass(17,{skill:priestSkill,pose:['raise','raise','shout']});
defDamage({out:A=>consDmg(A.pvpE),objects:true});
defSpeed(priestSpd);
defShield(numShield('prSh',{order:2,color:'#fff2b0',broke:priestShieldBroke}));
defStatus({fields:{prSlow:0,prSlowK:1,consT:0,_sil:0},holds:['prSlow'],tick:priestStatus,slow:e=>e.prSlow>0?e.prSlowK:null});
defClass(17,{attack:priestAttack,attackCost:()=>priestCost()});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(17,{tips:({})=>[
[tl('skill.holy_orb'),priestOrbText()],
[tl('skill.power_shield'),priestShieldText()],
[tl('skill.holy_novas'),priestNovaText()]]});
defClass(17,{basicTip:()=>priestBasicText()});
defClass(17,{weaponName:'levelup.priest_staff'});

// Aim preview: skills 1 and 2 charge on press (own preview, see charge.js; the flags drive the touch drag); the nova is a ground circle.
function priestAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { charge: 1, line: nv(PRIEST.orb, 0).range };
  }
  if (skillIndex === 1) {
    return { charge: 1, ally: 1 };
  }
  const nova = nv(PRIEST.nova, 2);
  return { def: nova.def, max: nova.range, r: nova.radius, snap: priestNovaAlly, c: 0xffe27a };
}

defClass(17, {
  mesh: 22,
  // Each priest gets its own dye materials (strength changes with the empowered state).
  onMake: priestDyeSetup,
  figureDone: (figure, options, leatherColor) => priestDyeMarks(figure, options, leatherColor),
  aim: priestAimSpec,
  bot: priestBot,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(17,{passive:{ic:'✨',n:tl('passive.priest_consecrate'),d:()=>priestPassiveText(),st:p=>p.prCT>0?{v:'×'+p.prCN,f:p.prCT/(PRIEST.passive.dur*TS)}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(49,(L,s,f1)=>{
 if(P.prSh>0)L.push({id:'prsh',ic:'🫧',n:tl('skill.power_shield'),v:''+nr(P.prSh),t:P.prShT,T:PRIEST.shield.dur*TS,c:P.prShEmp?'#a050f0':'#ffe27a',tip:tl('buff.priest_shield',[nr(P.prSh),s(P.prShT)])});
 if(P.prRegT>0)L.push({id:'prrg',ic:'💜',n:tl('buff.priest_regen_name'),v:'',t:P.prRegT,T:priestEmpShield().regenDur*TS,c:'#a050f0',tip:tl('buff.priest_regen',[prDec(P.prRegHp),prDec(P.prRegMp),s(P.prRegT)])});
 if(P.prCT>0)L.push({id:'prco',ic:'✨',n:tl('passive.priest_consecrate'),v:'+'+nr(P.prCN*P.prCK*100)+'%',t:P.prCT,T:PRIEST.passive.dur*TS,c:'#ffd860',tip:tl('buff.priest_speed',[nr(P.prCN*P.prCK*100),P.prCN,s(P.prCT)])+(P.prMp>0?'<br>'+tl('buff.priest_mana',[nr(P.prMp*100)]):'')});
 if(P.prEmpT>0){const b=nv(PRIEST.nova,2).empower,m=b.shield;L.push({id:'prem',ic:'🟣',n:tl('buff.priest_empower_name'),v:'×'+P.prEmpN,t:P.prEmpT,T:b.dur*TS,c:'#a050f0',tip:tl('buff.priest_empower',[P.prEmpN,prPct(P.prEmpN*priestEmpPct()),nr(P.prEmpN*priestEmpFlat()),prPct(b.speed-1),prPct(b.size-1),s(P.prEmpT),nr(priestEmpShieldBonus()),prDec(m.radius),rt(m.fear),prPct(priestEmpHpShare()),prPct(m.mpRegen),prDec(m.regenDur)])})}
 if(P.prSilD>0)L.push({id:'prsi',ic:'🔇',n:tl('buff.silenced_name'),v:'',t:P.prSilD,T:PRIEST.nova.silence[4]*TS,c:'#c09aff',tip:tl('buff.silenced',[s(P.prSilD)])});});
