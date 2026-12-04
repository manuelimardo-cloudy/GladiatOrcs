// Guardian shield skills, defensive buffs and the protective circle.
// GCIR (defensive circle), DSTANCE (defensive stance) and SHIELD_BASH (shield bash) are defined in balance_orcs.js.
// Damage cut of the defensive stance per damage kind: weaker in the arena.
const stanceCut=()=>ARENA.on?nv(ARENA_SETTINGS,2).positionDefensive:nv(DSTANCE,2).cut;
const bashDmg=()=>{const c=nv(SHIELD_BASH,0);return(P.max*c.healthMax+abilityDmg(c.damage,c.ap))*skillDmgMult()};
function guardSkill(i){const p=P.p;
 if(i==0){const c=nv(SHIELD_BASH,0);P.bash={t:c.dash/c.dashVel,a:P.g.rotation.y,d:bashDmg()};P.dest=null;burst(p,0x6ab0ff,8)}
 if(i==1){const c=nv(GCIR,1);P.gcT=c.dur*TS;P.gcR=c.r;ring(p.x,p.z,P.gcR,0x6ab0ff);burst(p,0x6ab0ff,14)}
 if(i==2){const c=nv(DSTANCE,2);P.dstT=c.dur*TS;P.dstH=c.regen+apAdd(c.apHeal);ring(p.x,p.z,2,0xffd860);burst(p,0xffd860,14);pop(p,lk('float.defensive_stance'),'#ffd860')}}
// --- Shield bash: a short dash (stops on the first body) and then the blow, which stuns ---
function bashTick(dt){const b=P.bash,c=nv(SHIELD_BASH,0);if(ARENA.on&&P.pvpE&&P.pvpE._st>0){P.bash=null;return}
 const s=Math.min(dt,b.t)*c.dashVel,x=P.p.x+Math.sin(b.a)*s,z=P.p.z+Math.cos(b.a)*s,stop=blockedAt(x,z,P.p.x,P.p.z,PCR,P);b.t-=dt;P.g.rotation.y=b.a;
 if(!stop){P.p.x=x;P.p.z=z;solid(P.p,PCR)}
 if(stop||b.t<=0){P.bash=null;tmRun('s0',null,()=>bashHit(b))}}
function bashHit(b){const w=WPN[P.w];P.g.rotation.y=b.a;slash(w);P.sw=.16;arcHit(nv(SHIELD_BASH,0).arc,w.rng,b.d,0,0,bashShove);V_('bash',pid())}
// Knockback and stun. kbShove (knockback.js) throws the target and reports whether a wall, pillar or arena edge will stop it;
// the longer wall stun lands when it crashes.
function bashShove(e){const c=nv(SHIELD_BASH,0),free=!(e.dead||e.t.crate||e.pvp&&(e.pl.dash>0||e.pl.inv>0||ARENA.frz>0));
 const stun=s=>{const d=s*TS;e.stun=Math.max(e.stun||0,d);e.dz=Math.max(e.dz||0,d);e.ap=0};
 const wall=kbShove(e,P.p,c.knockback,()=>{if(!free)return;stun(c.wall);pop(e.g.position,lk('float.into_the_wall'),'#ffe860');burst(e.g.position,0xfff6a0,14)});
 if(free&&!wall)stun(c.stun)}
// --- Parry: a click while the defensive circle is up sends back the projectiles that enter it at that moment ---
function guardParry(){if(P.w!=5||!(P.gcR>0)||P.down||P.cube>0||ARENA.on&&(ARENA.frz>0||P.pvpE&&P.pvpE._st>0))return;
 if(P.parryT!=null&&T-P.parryT<nv(DEFLECT,1).wait*TS)return;P.parryT=T}
// true when projectile a entered g's circle close enough (before or after) to g's click.
function parried(a,g,tol){const p=a.m.position;if(Math.hypot(p.x-g.p.x,p.z-g.p.z)>g.gcR){if(a.gcIn)a.gcIn.delete(g);return false}
 const m=a.gcIn||(a.gcIn=new Map());if(!m.has(g))m.set(g,T);return g.parryT!=null&&Math.abs(g.parryT-m.get(g))<=tol}
// Unit direction and distance from p back to the shooter; straight back if the shooter is gone.
function backDir(p,to,vx,vz){const dx=to?to.x-p.x:-vx,dz=to?to.z-p.z:-vz,l=Math.hypot(dx,dz)||1;return{x:dx/l,z:dz/l,d:to?l:10}}
// Projectiles with a velocity vector: monster shots (AW) and rival arrows, orbs, fireballs, ice and stars.
function turnBack(a,to){const p=a.m.position,s=a.v.length(),u=backDir(p,to,a.v.x,a.v.z);a.v.set(u.x*s,0,u.z*s);a.life=u.d/s+.3;a.m.rotation.y=Math.atan2(u.x,u.z)}
function parryDone(a,g){a.gcIn=null;g.gcT+=nv(DEFLECT,1,g).extra*TS;const p=a.m.position;ring(p.x,p.z,1.2,0xbfe0ff);burst(p,0xbfe0ff,10);pop(g.p,lk('float.reflected'),'#bfe0ff');SFX.hit()}
// Host/solo, before any projectile moves.
function reflectTick(){for(const g of PL){if(g.w!=5||!(g.gcR>0)||g.down||g.gone)continue;
 const dv=nv(DEFLECT,1,g),tol=(dv.window+(g===LP||g.bot?0:dv.onlineMargin))*TS,rival=a=>ARENA.on&&a.ow&&!ally(a.ow,g),from=a=>a.ow.down||a.ow.gone?null:a.ow.p;
 for(const a of AW)if(!a.back&&parried(a,g,tol)){turnBack(a,a.src&&!a.src.dead?a.src.g.position:null);a.back=g;a.d*=dv.dm;parryDone(a,g)}
 for(const L of[PA,FB,FBL,IBL,ISS,BDW,PRB])for(const a of L)if(rival(a)&&parried(a,g,tol)){turnBack(a,from(a));a.ow=g;a.d*=dv.dm;if(a.db)a.db*=dv.dm;a.src='s1';if(a.h)a.h=a.h instanceof Set?new Set():[];if(L===FB){a.tg=null;a.tot=0}parryDone(a,g)}
 // Potions (only the harmful ones) are lobbed back to their thrower.
 for(const a of PTL)if((a.k==0||a.k==2)&&rival(a)&&parried(a,g,tol)){const p=a.m.position,to=a.ow.p,l=Math.hypot(to.x-p.x,to.z-p.z);
  a.fx=p.x;a.fz=p.z;a.tx=to.x;a.tz=to.z;a.t=0;a.dur=Math.max(.3,l/ALC.sp);a.h=1+l*.18;a.ow=g;parryDone(a,g)}
 // Hooks and blades advance along a line from their origin.
 for(const L of[NHK,DKN])for(const a of L)if(rival(a)&&parried(a,g,tol)){const p=a.m.position,u=backDir(p,from(a),a.sx,a.sz);
  a.x=p.x;a.z=p.z;a.sx=u.x;a.sz=u.z;a.s=0;a.ow=g;a.m.rotation.y=Math.atan2(u.x,u.z);parryDone(a,g)}}}
// A returned monster shot hits monsters instead of players. Returns true when it is spent.
function backShot(a,dt){return withPS(a.back,'s1',()=>{const p=a.m.position,n=Math.max(1,Math.ceil(a.v.length()*dt/.4));a.life-=dt;let x=false,hit=null;
 for(let s=0;s<n&&!x;s++){p.addScaledVector(a.v,dt/n);hit=E.find(e=>!e.dead&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<.25+e.cr);x=!!hit||inPillar(p)}
 x=x||a.life<=0;
 if(x&&a.r){ring(p.x,p.z,a.r,0xa040ff);V_('shadowboom',p.x,p.z,a.r);SFX.shadowboom();eachE(p.x,p.z,a.r,e=>hurt(e,a.d,false))}else if(hit)hurt(hit,a.d,false);
 return x})}
function guardTick(dt){
 if(P.bash)bashTick(dt);
 if(P.gcT>0){P.gcT-=dt;if(P.gcT<=0)P.gcR=0}
 if(P.dstT>0){const t=Math.min(dt,P.dstT);P.dstT-=dt;tmHeal(P,P.dstH*arHeal()*t/TS,'s2')}}
function guardEnd(pl){pl.gcT=pl.gcR=pl.dstT=0;pl.bash=pl.parryT=null}
// true if the player stands inside any living guardian's circle (circles do not stack).
const inGuardCircle=pl=>PL.some(g=>ally(g,pl)&&g.gcR>0&&!g.down&&dist(g.p,pl.p)<=g.gcR);
// Block of a guardian's circle (grows with its AP); the best of the circles covering pl, 0 outside all of them.
const circleBlock=g=>{const c=nv(GCIR,1,g);return Math.min(1,c.block+apAdd(c.apBlock,g))};
const guardBlock=pl=>PL.reduce((m,g)=>ally(g,pl)&&g.gcR>0&&!g.down&&dist(g.p,pl.p)<=g.gcR?Math.max(m,circleBlock(g)):m,0);
// Damage multiplier for the acting player; kind is 'melee', 'proj' or 'skill'.
function guardMult(kind){let m=1;if(P.dstT>0)m*=1-(stanceCut()[kind]||0);return m*(1-guardBlock(P))}
// Circle visual, driven by pl.gcR so host and guests draw it the same way.
function guardFx(){skinFx();for(const pl of PL){const on=pl.gcR>0&&!pl.down&&!pl.gone;
 if(on&&!pl.gcm)pl.gcm=marker(pl.p.x,pl.p.z,1,.06,0x6ab0ff,.85,.18);
 if(!pl.gcm)continue;pl.gcm.visible=on;
 if(on){pl.gcm.position.set(pl.p.x,.08,pl.p.z);pl.gcm.scale.setScalar(pl.gcR)}}}
// Stoneskin visual, driven by pl.skinOn so host and guests draw it the same way.
// skinStone is also what the break effect (VX.rocks) throws, so the stones fly off from where they were orbiting.
const SKIN_N=28,SKIN_R=.85,SKIN_SPIN=2,SKIN_FAST=5; // SKIN_FAST: extra spin multiplier reached at the moment of explosion
const skinStone=j=>{const a=j*PI*2/SKIN_N;return I(j%2?.22:.3,j%2?0x8a8e98:0x6a6e76,Math.cos(a)*SKIN_R,.6+(j%3)*.55,Math.sin(a)*SKIN_R)};
function skinFx(){for(const pl of PL){const on=pl.skinOn&&!pl.down&&!pl.gone;
 if(on&&!pl.skm){const g=pl.skm=new THREE.Group();for(let j=0;j<SKIN_N;j++)g.add(skinStone(j));S.add(g)}
 if(!pl.skm)continue;pl.skm.visible=on;
 if(on){const u=pl.skm.userData,k=pl.skin,w=STONESKIN.warning*TS,fast=k&&k.t<w?1+SKIN_FAST*(1-Math.max(0,k.t)/w):1;
  u.a=(u.a||0)+(u.T0==null?0:Math.max(0,T-u.T0))*SKIN_SPIN*fast;u.T0=T;
  pl.skm.position.set(pl.p.x,0,pl.p.z);pl.skm.rotation.y=u.a}else pl.skm.userData.T0=null}}
classHooks({end:guardEnd,playerTick:guardTick});
defClass(5,{skill:guardSkill,pose:[0,'raise','shout']});
defDamage({in:(pl,kind)=>guardMult(kind)});
defShield(hpShield('skin',{order:4,color:'#d8d0b8'}));
defClass(5,{noAttack:()=>!!P.bash,onDash:()=>{P.bash=null}});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(5,{tips:({SHIELD_BASH,DEFLECT,GCIR,DSTANCE,ARENA_SETTINGS,D,sk,f})=>[
[tl('skill.shield_bash'),tl('skill.dash_of_toward_the_cursor_stops',[f(SHIELD_BASH.dash),SHIELD_BASH.arc,f(WPN[5].rng),f(SHIELD_BASH.knockback),rt(SHIELD_BASH.stun),rt(SHIELD_BASH.wall),nr(ARENA_SETTINGS.controls*100),nr(bashDmg()),dec(100*SHIELD_BASH.healthMax*sk),nr(D(SHIELD_BASH.damage,SHIELD_BASH.ap)*sk),apTxt(SHIELD_BASH.ap*sk)])],
[tl('skill.defensive_circle'),tl('skill.for_s_a_circle_of_radius',[rt(GCIR.dur),f(GCIR.r),nr(circleBlock(P)*100),apPt(GCIR.apBlock),nr((DEFLECT.dm-1)*100),rt(DEFLECT.wait),dec(DEFLECT.extra)])],
[tl('skill.defensive_stance'),tl('skill.for_s_you_take_melee_damage',[rt(DSTANCE.dur),nr(stanceCut().melee*100),nr(stanceCut().proj*100),nr(stanceCut().skill*100),f((DSTANCE.regen+apAdd(DSTANCE.apHeal))*arHeal()),apTxt(DSTANCE.apHeal*arHeal())])]]});
defClass(5,{weaponName:'levelup.guardian_shield'});

// Aim preview: the cone and dash of the shield bash. Returns null for the other skills.
function guardianAimSpec(skillIndex) {
  if (skillIndex !== 0) {
    return null;
  }
  const bash = nv(SHIELD_BASH, 0);
  return { cone: bash.arc, r: WPN[5].rng, fwd: bash.dash, c: 0x6ab0ff };
}

defClass(5, {
  mesh: 10,
  anim: { shield: 1 },
  aim: guardianAimSpec,
  // Melee hits of the guardian freeze the screen with the shield's own hit-stop value.
  holdAt: () => HIT_FX.hold.shieldAt,
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(12,(L,s,f1)=>{
 if(P.skin&&P.skin.hp>0){const k=P.skin;L.push({id:'ss',ic:'🪨',n:tl('skill.stoneskin'),v:''+nr(k.hp),t:k.t,T:k.dur,c:'#c8b890',tip:tl('buff.stoneskin_absorbs_the_next_damage_when',[nr(k.hp),rt(STONESKIN.warning),s(k.t)])})}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(20,(L,s,f1)=>{
 if(P.dstT>0){const c=stanceCut(),h=f1(P.dstH*arHeal());L.push({id:'ds',ic:'🛡️',n:tl('skill.defensive_stance'),v:'+'+h+'/s',t:P.dstT,T:nv(DSTANCE,2).dur*TS,c:'#ffd860',tip:tl('buff.defensive_stance_melee_damage_projectile_damage',[nr(c.melee*100),nr(c.proj*100),nr(c.skill*100),h,s(P.dstT)])})}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(57,(L,s,f1)=>{
 if(inGuardCircle(P))L.push({id:'gc',ic:'🔵',n:tl('skill.defensive_circle'),v:'−'+nr(guardBlock(P)*100)+'%',t:null,c:'#6ab0ff',tip:tl('buff.defensive_circle_blocks_of_the_damage',[nr(guardBlock(P)*100)])});});
