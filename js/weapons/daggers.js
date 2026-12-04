// Dual daggers (weapon 12): backstab passive, malign blade, stealth and stab & slash.
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// DAGGERS is defined in balance_orcs.js.
// DKN: thrown blades in flight (host/solo only). DSKULL: skulls over marked targets (everyone).
// DGPURE: set while the malign blade's damage ticks, so the arena multipliers don't shrink a "% of max health".
const DKN=[],DSKULL=new Map();
let DGPURE=false;

// --- Stealth state (guests only know what travels in the snapshot flags) ---
const isStl=pl=>NET.role=='guest'?!!(pl.fxb&FXB.stl):pl.stl>0;
// Invisible to enemies only: the player whose view is on screen and their allies still see it (see-through).
const stlHidden=pl=>isStl(pl)&&!ally(pl,viewPl());
// Share of the missing health recovered on entering stealth (shared with the tooltip).
const stealthHealPct=(pl=P)=>{const c=nv(DAGGERS.stealth,1,pl);return Math.min(1,c.heal+apAdd(c.apHeal,pl))};
// The total is fixed on entering and keeps going even if stealth ends earlier. stlHr = health per time unit.
function stealthHealOn(){const d=nv(DAGGERS.stealth,1).healDur*TS;P.stlH=d;P.stlHr=(P.max-P.hp)*stealthHealPct()*arHeal()/d}
function stealthOn(){const{x,z}=P.p;stealthHealOn();P.stl=nv(DAGGERS.stealth,1).dur*TS;P.ambAtk=P.ambSk=0;V_('stealth',x,z);SFX.stealth()}
// Leaving stealth (attacking, using a power or running out) arms one empowered attack and one empowered power.
function stealthOff(){if(!(P.stl>0))return;P.stl=0;P.ambAtk=P.ambSk=1;V_('shadow',P.p.x,P.p.z)}
// Forced out of stealth by damage, stun or root: no ambush bonus.
function stealthBreak(pl){if(!(pl.stl>0))return;pl.stl=0;V_('shadow',pl.p.x,pl.p.z)}
function dagEnd(pl){pl.stl=pl.stlH=pl.stlHr=pl.ambAtk=pl.ambSk=pl.mvB=pl.noStl=0}
// Per player, from updPlayer.
function dagTick(dt){if(P.stlH>0){const t=Math.min(dt,P.stlH);P.stlH-=dt;tmHeal(P,P.stlHr*t,'s1')}if(P.mvB>0)P.mvB-=dt;if(P.noStl>0)P.noStl-=dt;if(P.stl>0){if(P.stl>dt)P.stl-=dt;else stealthOff()}}

// --- Passive: extra damage when the attacker stands behind the target ---
function backstab(A,e){if(A.w!=12||e.t.crate)return false;const p=e.g.position,dx=A.p.x-p.x,dz=A.p.z-p.z,l=Math.hypot(dx,dz)||1,ry=e.g.rotation.y;
 return(dx*Math.sin(ry)+dz*Math.cos(ry))/l<=-Math.cos(DAGGERS.back.arc*PI/360)}

// --- Basic attack ---
function dagAttack(){const w=WPN[12];stealthOff();const m=P.ambAtk?nv(DAGGERS.stealth,1).attack:1;P.ambAtk=0;
 slash(w);SFX.swing();arcHit(w.arc,w.rng,atkDmg()*m,.15,.3,null,true)}

// --- Skills ---
// 0: malign blade · 1: stealth · 2: stab & slash. Attacking powers leave stealth and spend the power bonus.
function dagSkill(i){if(i==1){stealthOn();return}
 stealthOff();const m=P.ambSk?nv(DAGGERS.stealth,1).power:1;P.ambSk=0;
 if(i==0)dagThrow(m);else dagStab(m)}
function dagStab(mult){const c=nv(DAGGERS.slash,2),{x,z}=P.p,a=P.g.rotation.y,d=abilityDmg(c.damage,c.ap)*skillDmgMult()*mult;P.sw=.3;V_('slash',x,z,a,c.range,c.arc);
 let best=null,bd=1e9;
 for(const e of E){if(e.dead)continue;const dx=e.g.position.x-x,dz=e.g.position.z-z,q=Math.atan2(dx,dz)-a,r=Math.hypot(dx,dz);
  if(r>=c.range+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
  // A rival dodging or invulnerable isn't "hit": no teleport to them.
  const hit=e.pvp&&e.pl&&!(e.pl.dash>0||e.pl.inv>0)&&!(ARENA.frz>0);
  hurt(e,d*rnd(.95,1.05),false);if(hit&&r<bd){bd=r;best=e.pl}}
 if(best)dagBlink(best)}
// Teleport behind a rival orc; if that spot is taken, the closest free one around their back.
function dagBlink(t){const gap=PCR*2+.2,ry=t.g.rotation.y;
 for(const off of[0,.6,-.6,1.2,-1.2,1.9,-1.9]){const q=ry+PI+off,x=t.p.x+Math.sin(q)*gap,z=t.p.z+Math.cos(q)*gap;
  if(Math.hypot(x,z)>ARENA.R-PCR||!ptFree(x,z,PCR))continue;
  V_('shadowstep',P.p.x,P.p.z,x,z);P.p.x=x;P.p.z=z;P.dest=null;P.aimT=0;P.g.rotation.y=Math.atan2(t.p.x-x,t.p.z-z);return}}

// --- Malign blade ---
function knifeMesh(x,y,z){const g=new THREE.Group(),tip=mesh(geo('Cone',.14,.55,4),0,0,0,.38,MB(0x80ff50));tip.rotation.x=PI/2;
 g.add(tip,B(.08,.05,.45,0xb050ff,0,0,-.05),B(.34,.08,.09,0x6a2a9a,0,0,-.3),B(.08,.08,.28,0x2a1a30,0,0,-.46));g.position.set(x,y,z);return g}
function dagThrow(mult){const a=P.g.rotation.y,m=knifeMesh(P.p.x,1.3,P.p.z);m.rotation.y=a;S.add(m);P.sw=.3;
 DKN.push({m,x:P.p.x,z:P.p.z,sx:Math.sin(a),sz:Math.cos(a),s:0,c:nv(DAGGERS.blade,0),pow:skillDmgMult()*mult,ow:P})}
// Marks the target: slowed for the whole debuff, and a share of its max health spread over the first seconds.
function malApply(e,pow,c){const iv=c.damageDur*TS/c.pulses;
 e.slowD=c.dur*TS;e.slowDk=c.slow;e.mal={t:c.dur*TS,n:c.pulses,iv,nx:iv,per:e.max*c.healthMax*pow/c.pulses,apPer:apAdd(c.ap)*pow/c.pulses,ow:P}}
// Called for every marked enemy and rival (enemyStep / arenaTick).
function malTick(e,dt){if(e.slowD>0)e.slowD-=dt;const m=e.mal;if(!m)return;m.t-=dt;m.nx-=dt;
 while(m.n>0&&m.nx<=1e-6){m.n--;m.nx+=m.iv;DGPURE=true;try{withPS(m.ow,'s0',()=>hurt(e,m.per,false,1))}finally{DGPURE=false}if(m.apPer>0&&!e.dead)withPS(m.ow,'s0',()=>hurt(e,m.apPer,false,1))}
 if(m.t<=0)e.mal=null}
function knifeHit(k,e){const{x,z}=e.g.position;P.mvB=k.c.dur*TS;V_('malhit',x,z);SFX.knifehit();
 if(!e.t.crate)malApply(e,k.pow,k.c);
 if(e.pl){const o=e.pl;o.chan=null;o.cast=null;windCancel(o)}}
// Advances a blade and stops it on the first enemy inside the strip it swept this frame.
function knifeStep(k,dt){const c=k.c,p=k.m.position,s0=k.s,want=Math.min(c.range,s0+NECRO.bolt.sp*dt);let wall=false;
 while(k.s<want&&!wall){k.s=Math.min(want,k.s+.4);p.x=k.x+k.sx*k.s;p.z=k.z+k.sz*k.s;wall=inPillar(p)}
 let hit=null,best=1e9;
 for(const e of E){if(e.dead||e.t.crate||(e.pl&&(e.pl.dash>0||e.pl.inv>0)))continue;const rx=e.g.position.x-k.x,rz=e.g.position.z-k.z,al=rx*k.sx+rz*k.sz;
  if(al>-.3&&al<=k.s+e.cr&&al<best&&Math.abs(rx*k.sz-rz*k.sx)<c.width+e.cr){hit=e;best=al}}
 if(hit)knifeHit(k,hit);
 return!!hit||wall||k.s>=c.range}
// Host/solo, once per frame.
function dagWorldTick(dt){for(let i=DKN.length-1;i>=0;i--){const k=DKN[i];withPS(k.ow,'s0',()=>{if(knifeStep(k,dt)){kill(k.m);DKN.splice(i,1)}})}}
function dagReset(){for(const k of DKN)kill(k.m);for(const m of DSKULL.values())kill(m);DKN.length=0;DSKULL.clear()}

// --- Visuals (host and guests) ---
// Green and violet skull floating over anyone under the malign blade.
const MSKULL=new THREE.Group();{const VI=0x9a40e0,GR=0x70ff40,DK=0x14081c,glo=(m,c)=>(m.material=MB(c),m);
 MSKULL.add(glo(SP(.2,0,0,.02,0,[1,.95,.9]),VI),glo(B(.2,.1,.16,0,0,-.17,.03),GR),
  glo(SP(.062,0,.075,.01,.155),DK),glo(SP(.062,0,-.075,.01,.155),DK),glo(SP(.03,0,.075,.01,.2),GR),glo(SP(.03,0,-.075,.01,.2),GR),
  glo(CN(.035,.07,3,0,0,-.065,.18).rotateX(PI),DK));
 for(let i=-1;i<=1;i++)MSKULL.add(glo(B(.022,.075,.02,0,i*.05,-.17,.12),DK))}
function dagFxTick(){const seen=new Set(),yaw=Math.atan2(off.x,off.z);
 const put=(key,p,y,s)=>{let m=DSKULL.get(key);if(!m){m=MSKULL.clone();S.add(m);DSKULL.set(key,m)}
  m.position.set(p.x,y+Math.sin(T*6)*.08,p.z);m.rotation.y=yaw;m.scale.setScalar(s*(1+Math.sin(T*9)*.06));seen.add(key);
  if(Math.random()<.12)glow(p.x+rnd(-.3,.3),y-.2,p.z+rnd(-.3,.3),Math.random()<.5?0x70ff40:0xb050ff,{vy:.8,size:.3,life:.45})};
 for(const pl of PL)if(!pl.down&&!pl.gone&&pl.fxb&FXB.mal&&!stlHidden(pl))put(pl,pl.p,4.1,1.7);
 for(const e of E)if(!e.dead&&!e.pvp&&(NET.role=='guest'?e.vst|0:enemyBits(e))&64)put(e,e.g.position,2.5*e.t.s+1,1.5);
 for(const[key,m]of DSKULL)if(!seen.has(key)){kill(m);DSKULL.delete(key)}}

// Stealth look, applied right before each render: see-through for yourself and allies, gone (body, bars, name) for enemies.
const GHOSTM=new Map();
const ghostOf=m=>{let g=GHOSTM.get(m);if(!g){g=m.clone();g.onBeforeCompile=m.onBeforeCompile;g.customProgramCacheKey=m.customProgramCacheKey;g.transparent=true;g.opacity=m.opacity*.35;g.depthWrite=false;GHOSTM.set(m,g)}return g};
function ghostSet(pl,on){pl.g.traverse(m=>{if(!m.isMesh)return;const u=m.userData;
  if(on){if(!u.solidMat){u.solidMat=m.material;m.material=ghostOf(m.material)}}else if(u.solidMat){m.material=u.solidMat;delete u.solidMat}});pl.ghosted=on}
// War Trance: whole body glows red (Kyuubi-style aura), pulsing. Cloned materials are cached per original.
const REDM=new Map(),REDC=new THREE.Color(1,.28,.2);
const redOf=m=>{let r=REDM.get(m);if(!r){r=m.clone();r.onBeforeCompile=m.onBeforeCompile;r.customProgramCacheKey=m.customProgramCacheKey;if(r.color)r.color.multiply(REDC);r.userData={};REDM.set(m,r)}return r};
function tranceTint(pl,on){let sel=pl.g.userData.sel;
 if(on){const k=.45+.25*Math.sin(T*9);for(const r of REDM.values())if(r.emissive)r.emissive.setRGB(.9*k,.06*k,.02*k)}
 pl.g.traverse(m=>{if(!m.isMesh||m===sel||m.material.transparent&&!m.userData.redSrc)return;const u=m.userData;
  if(on){if(!u.redSrc){u.redSrc=m.material;m.material=redOf(m.material)}}else if(u.redSrc){m.material=u.redSrc;delete u.redSrc}});pl.tinted=on}
function stealthView(){if(!LP)return;
 for(const pl of PL){const s=!pl.down&&!pl.gone&&state!='menu'&&isStl(pl),mine=ally(pl,viewPl());
  const tr=!s&&!pl.down&&!pl.gone&&state!='menu'&&(pl.fxb&FXB.trance);if(tr||pl.tinted)tranceTint(pl,!!tr);
  if(s&&mine)ghostSet(pl,true);else if(pl.ghosted)ghostSet(pl,false);
  if(s&&!mine){pl.hid=1;pl.g.visible=pl.bar.visible=false;for(const o of[pl.bsk,pl.irune,pl.rvBar])if(o)o.visible=false;if(pl.nt)css(pl.nt,'display','none')}
  else if(pl.hid){pl.hid=0;if(!pl.gone)pl.g.visible=pl.bar.visible=true}}}
classHooks({end:dagEnd,playerTick:dagTick,lateTick:dagWorldTick,reset:dagReset});
defClass(12,{skill:dagSkill,pose:[0,0,0],guard:i=>{if(i==1&&P.noStl>0){if(P===LP)pop(P.p,lk('passive.you_were_recently_damaged'),'#c9a0ff');return true}}});
defDamage({out:(A,e,q)=>{if(q||!backstab(A,e))return 1;V_('backstab',e.g.position.x,e.g.position.z);return 1+DAGGERS.back.extra},onHurt:(pl,kind)=>{if(kind!='dot')pl.noStl=nv(DAGGERS.stealth,1).sinDamage*TS}});
defSpeed(pl=>(pl.stl>0?nv(DAGGERS.stealth,1).vel:1)*(pl.mvB>0?1+nv(DAGGERS.blade,0).vel:1));
defClass(12,{swingVel:CHARACTER.velOnAttackClawsDaggers});
defStatus({fields:{slowD:0,mal:null},holds:['slowD'],tick:malTick,slow:e=>e.slowD>0?e.slowDk??DAGGERS.blade.slow:null});
defClass(12,{attack:dagAttack});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(12,{tips:({DAGGERS,D,sk,f})=>[
[tl('skill.evil_blade'),tl('skill.throws_a_blade_in_a_straight',[DAGGERS.blade.range,nr(DAGGERS.blade.vel*100),nr((1-DAGGERS.blade.slow)*100),rt(DAGGERS.blade.dur),f(100*DAGGERS.blade.healthMax*sk),DAGGERS.blade.ap?tl('skill.damage',[nr(apAdd(DAGGERS.blade.ap)*sk),apTxt(DAGGERS.blade.ap*sk)]):'',DAGGERS.blade.pulses,rt(DAGGERS.blade.damageDur)])],
[tl('skill.stealth'),tl('skill.for_s_you_are_invisible_to',[rt(DAGGERS.stealth.dur),nr(DAGGERS.stealth.vel*100),f(DAGGERS.stealth.attack),f(DAGGERS.stealth.power),rt(DAGGERS.stealth.sinDamage),f(100*stealthHealPct()),apPt(DAGGERS.stealth.apHeal),rt(DAGGERS.stealth.healDur)])],
[tl('skill.stab_slash'),tl('skill.strikes_in_a_arc_toward_the',[DAGGERS.slash.arc,DAGGERS.slash.range,nr(D(DAGGERS.slash.damage,DAGGERS.slash.ap)*sk),apTxt(DAGGERS.slash.ap*sk)])]]});
defClass(12,{basicTip:()=>{const w=WPN[P.w];return tl('levelup.cuts_in_a_arc_toward_the',[w.arc,w.rng,nr(DAGGERS.back.extra*100)])}});
defClass(12,{weaponName:'levelup.dual_daggers'});

// Aim preview: the blade throw is a line, the slash is a cone. Returns null for the other skill.
function daggersAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const blade = nv(DAGGERS.blade, 0);
    return { line: blade.range, wide: blade.width * 2, c: 0x80ff50 };
  }
  if (skillIndex === 2) {
    const slash = nv(DAGGERS.slash, 2);
    return { cone: slash.arc, r: slash.range, c: 0xb050ff };
  }
  return null;
}

// The second skill's button is greyed out while the player was recently damaged (it cannot be used).
function daggersButtonDimmed(skillIndex) {
  return skillIndex === 1 && P.noStl > 0;
}

defClass(12, {
  mesh: 17,
  offhand: 1,
  anim: { dual: 1 },
  aim: daggersAimSpec,
  dim: daggersButtonDimmed,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(12,{passive:{ic:'🗡️',n:tl('passive.backstab'),d:()=>tl('passive.damage_to_enemies_you_hit_from',[nr(DAGGERS.back.extra*100)])}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(27,(L,s,f1)=>{
 if(P.stl>0)L.push({id:'stl',ic:'👤',n:tl('skill.stealth'),v:'',t:P.stl,T:nv(DAGGERS.stealth,1).dur*TS,c:'#9a70d0',tip:tl('buff.stealth_invisible_to_others_and_you',[nr(nv(DAGGERS.stealth,1).vel*100),s(P.stl)])});
 if(P.stlH>0){const v=dec(P.stlHr*TS);L.push({id:'stlh',ic:'💚',n:tl('buff.stealth_recovery_name'),v:'+'+v+'/s',t:P.stlH,T:nv(DAGGERS.stealth,1).healDur*TS,c:'#4cd964',tip:tl('buff.stealth_recovery',[v,dec(P.stlHr*P.stlH),s(P.stlH)])})}
 if(P.ambAtk||P.ambSk)L.push({id:'amb',ic:'🗡️',n:tl('buff.ambush'),v:[P.ambAtk?tl('buff.ambush_attack',[String(nv(DAGGERS.stealth,1).attack).replace('.',I18N.dec)]):'',P.ambSk?tl('buff.ambush_power',[String(nv(DAGGERS.stealth,1).power).replace('.',I18N.dec)]):''].filter(Boolean).join(' · '),t:null,c:'#d060ff',tip:tl('buff.ambush_bonus_on_leaving_stealth_spent')});
 if(P.mvB>0)L.push({id:'mvb',ic:'☠️',n:tl('skill.evil_blade'),v:'+'+nr(nv(DAGGERS.blade,0).vel*100)+'%',t:P.mvB,T:nv(DAGGERS.blade,0).dur*TS,c:'#80ff50',tip:tl('buff.evil_blade_movement_speed_remaining_s',[nr(nv(DAGGERS.blade,0).vel*100),s(P.mvB)])});});
