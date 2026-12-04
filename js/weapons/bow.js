// Hunter's Bow skills.
function parrow(d,pierce,slow,bas,sp,life){aimCur();const a=P.g.rotation.y,m=pierce?mesh(geo('Box',.16,.16,1.5),0,P.p.x,1.4,P.p.z,M(0x7fe8ff,0x2a8aaa)):B(.08,.08,.9,0xe8d8a8,P.p.x,1.4,P.p.z);m.rotation.y=a;S.add(m);PA.push({m,v:V(Math.sin(a)*sp,0,Math.cos(a)*sp),life,d,pierce,slow,bas,pen:pierce,h:[],ow:P,src:TSRC})}
// Poisoned arrows: extra damage on hit and total poison damage at the skill's level, plus AP.
const venomHit=()=>{const c=nv(BOW.poison,2);return c.damageHit+apAdd(c.apHit)},venomTot=()=>{const c=nv(BOW.poison,2);return c.damageDot+apAdd(c.apDot)};
const venomDot=()=>{const t=nv(BOW.poison,2).dotDur*TS;return{t,r:venomTot()/t,ow:P}};
function rainMark(x,z,sc){const m=marker(x,z,BOW.rain.radius,.5,0xfff0c0,.85,.15,32);m.position.y=.08;m.scale.setScalar(sc);return m}
function bowSkill(i){const p=P.p;
 if(i==0){const c=nv(BOW.rain,0),{x,z}=aimPoint(c.def,c.max);V_('rain',x,z);const m=rainMark(x,z,c.radius/BOW.rain.radius),du=c.dur*TS;ZN.push({x,z,r:c.radius,t:du,dur:du,sp:0,rate:abilityDmg(c.damage,c.ap)/du,m,ow:P})}
 if(i==1){const c=nv(BOW.piercing,1);P.chan={k:'bowpen',t:BOW.piercing.cast*TS,dur:BOW.piercing.cast*TS,c};P.dest=null}
 if(i==2){const c=nv(BOW.poison,2);P.pois=c.dur*TS;P.poisAtkBoost=ARENA.on?round4(nv(ARENA_SETTINGS,2).frenzyDur*TS):c.frenzyDur*TS;burst(P.p,0x6fe04a,14);ring(p.x,p.z,2,0x6fe04a)}}
defClass(2,{skill:bowSkill,pose:['raise','bow','shout']});
defClass(2,{attack:bowAttack,atkInterval:()=>(P.poisAtkBoost||0)>0?(ARENA.on?nv(ARENA_SETTINGS,2).frenzyInterval:nv(BOW.poison,2).frenzyInterval):1});
function bowAttack(){parrow(atkDmg(),0,1,1,BOW.arrow.vel,BOW.arrow.range/BOW.arrow.vel);SFX.shoot()}
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(2,{tips:({BOW,ARENA_SETTINGS,D,f})=>[
[tl('skill.arrow_rain'),tl('skill.area_of_radius_at_the_cursor',[f(BOW.rain.radius),BOW.rain.max,nr(D(BOW.rain.damage,BOW.rain.ap)),apTxt(BOW.rain.ap),rt(BOW.rain.dur)])],
[tl('skill.piercing_arrow'),tl('skill.s_cast_standing_still_dash_cancels',[f(BOW.piercing.cast),f(BOW.piercing.range),nr(D(BOW.piercing.damage,BOW.piercing.ap)),apTxt(BOW.piercing.ap),nr(BOW.piercing.pillarMult*100)])],
[tl('skill.poisoned_arrows'),tl('skill.for_s_your_arrows_basic_and',[rt(BOW.poison.dur),nr(venomHit()),apTxt(BOW.poison.apHit),nr(venomTot()),apTxt(BOW.poison.apDot),rt(BOW.poison.dotDur),rt(ARENA.on?ARENA_SETTINGS.frenzyDur:BOW.poison.frenzyDur),nr((1-(ARENA.on?ARENA_SETTINGS.frenzyInterval:BOW.poison.frenzyInterval))*100)])]]});
defClass(2,{basicTip:()=>tl('levelup.fires_a_projectile_toward_the_cursor',[String(BOW.arrow.range).replace('.',I18N.dec),nr((1-CHARACTER.slowLight)*100),BOW.arrow.slowDur])});
defClass(2,{weaponName:'levelup.hunter_s_bow'});

// Aim preview: Rain of Arrows is a ground circle, Piercing Arrow is a line. Returns null for the other skill.
function bowAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { def: BOW.rain.def, max: BOW.rain.max, r: nv(BOW.rain, 0).radius, c: 0xfff0c0 };
  }
  if (skillIndex === 1) {
    return { line: nv(BOW.piercing, 1).range, c: 0x7fe8ff };
  }
  return null;
}

// Mana cost override: Rain of Arrows costs its table value plus the extra mana of its level. Returns null for the other skills (table value).
function bowSkillCost(skillIndex, level) {
  if (skillIndex !== 0) {
    return null;
  }
  return Math.round(mcBase(2, 0, level)) + lvAt(BOW.rain, level).manaExtra;
}

// Attack-interval multiplier of the poison frenzy, read from a stat snapshot (stats panel).
function bowStatAttackMult(stats) {
  return stats.pois ? BOW.poison.frenzyInterval : 1;
}

defClass(2, {
  mesh: 4,
  weaponScale: 1.35,
  anim: { bow: 1 },
  aim: bowAimSpec,
  cost: bowSkillCost,
  statAtkMul: bowStatAttackMult,
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(7,(L,s,f1)=>{
 if(P.pois>0){const c=nv(BOW.poison,2);L.push({id:'po',ic:'🧪',n:tl('buff.poison'),v:'',t:P.pois,T:c.dur*TS,c:'#6fe04a',tip:tl('buff.poisoned_arrows_your_arrows_deal_damage',[nr(venomHit()),apTxt(c.apHit),nr(venomTot()),apTxt(c.apDot),c.dotDur,s(P.pois)])})}
 if(P.w==2&&P.poisAtkBoost>0)L.push({id:'pa',ic:'⚡',n:tl('buff.frenzy'),v:'−'+nr((1-(ARENA.on?nv(ARENA_SETTINGS,2).frenzyInterval:nv(BOW.poison,2).frenzyInterval))*100)+'%',t:P.poisAtkBoost,T:ARENA.on?nv(ARENA_SETTINGS,2).frenzyDur*TS:nv(BOW.poison,2).frenzyDur*TS,c:'#ffd24a',tip:tl('buff.venomous_frenzy_your_basic_attack_recharges',[nr((1-(ARENA.on?nv(ARENA_SETTINGS,2).frenzyInterval:nv(BOW.poison,2).frenzyInterval))*100),s(P.poisAtkBoost)])});});
