// Bow skills, per-frame ability ticks and DoT/HoT effects.
const GD=[],PA=[],ZN=[],RD=[],FLS=[],cdm=i=>{const c=CD_LV[P.w][i];return c[skLv(i)-1]/c[0]},dec=x=>String(+x.toFixed(1)).replace('.',I18N.dec),rt=x=>x.toFixed(1).replace('.',I18N.dec),nr=Math.round;
// Mana cost per ability level (balance_orcs.js, ABILITIES). cdm: cooldown of the current level relative to level 1.
// The illusionist pays less to move the clone than to summon it.
const mcost=(w,i,lv=0)=>w==18&&i==0?Math.ceil((P&&P.max||100)*MUD.exposure.hpCost):w==14?Math.ceil((P&&P.max||100)*WARLOCK.healthCost[i]):Math.round(w==13&&i==0&&P&&P.clOn?lvAt(ILLUSION.clone,lv).manaMover:MC_LV[w][i][lvClamp(lv)-1])+(w==2&&i==0?lvAt(BOW.rain,lv).manaExtra:0),
 // Mana label for the HUD and tooltips: burning feet drains a share of max mana per second instead of a flat cost.
 mtxt=(w,i,lv=0)=>w==18?(i?'—':mcost(w,i,lv)+' ♥'):w==6&&i==2?dec((P.ffOn?feetRate():nv(FIRE.feet,2).drain)*100)+'%/s':w==14?mcost(w,i,lv)+' ♥':''+mcost(w,i,lv);
// rainMark: sc scales the circle relative to the level-1 radius (guests get it from the snapshot).

// Skill names per class (full: SN, short for the hotbar/scoreboard: SS); the text comes from js/i18n.
const SK_KEYS=[['whirlwind','war_trance','shout'],['fire_totem','healing_totem','stone_claw_totem'],['arrow_rain','piercing_arrow','poisoned_arrows'],['entangling_roots','rejuvenate','stoneskin'],['bloodthirst','rip','piercing_strike'],['shield_bash','defensive_circle','defensive_stance'],['fireball','fire_nova','flaming_feet'],['healing_potion','stun_potion','war_potion'],['electric_stomp','mace_strike','rupture'],['lunge_attack','multi_thrust','lancer_charge'],['cold_wave','blizzard','ice_cube'],['bone_shield','summon_skeletons','shadow_hook'],['evil_blade','stealth','stab_slash'],['soulmate','shooting_star','magic_nova'],['blood_ball','detonate_marks','fear_leap'],['cut_clone','wind_cuts','wind_leap'],['magic_song','war_drums','musical_leap'],['holy_orb','power_shield','holy_novas'],['mud_exposure','dirt_charge','mud_tide']],SS=SK_KEYS.map(r=>r.map(k=>tl('skill_short.'+k))),SN=SK_KEYS.map(r=>r.map(k=>tl('skill.'+k)));
let CID=0;
function drop(p){const m=mesh(geo('Cylinder',.22,.22,.07,8),0,p.x,.4,p.z,M(0xffd23a,0x886600));m.rotation.order='YXZ';m.rotation.x=PI/2;m.ph=rnd(0,6);m.nid=++CID;S.add(m);GD.push(m)}
function tickPoison(e,dt){e.pt-=dt;let s=0;e.pz=e.pz.filter(p=>{const x=Math.min(dt,p.t);p.t-=x;s+=p.r*x;tmPa(e,p.ow||P,'s2',p.r*x);return p.t>0});e.pa+=s;if(e.pt<=0&&e.pa>0){tmPaRun(e,()=>hurt(e,e.pa,false,1));e.pa=0;e.pt=.5}}
function parrow(d,pierce,slow,bas,sp,life){aimCur();const a=P.g.rotation.y,m=pierce?mesh(geo('Box',.16,.16,1.5),0,P.p.x,1.4,P.p.z,M(0x7fe8ff,0x2a8aaa)):B(.08,.08,.9,0xe8d8a8,P.p.x,1.4,P.p.z);m.rotation.y=a;S.add(m);PA.push({m,v:V(Math.sin(a)*sp,0,Math.cos(a)*sp),life,d,pierce,slow,bas,pen:pierce,h:[],ow:P,src:TSRC})}
// Poisoned arrows: extra damage on hit and total poison damage at the skill's level, plus AP.
const venomHit=()=>{const c=nv(BOW.poison,2);return c.damageHit+apAdd(c.apHit)},venomTot=()=>{const c=nv(BOW.poison,2);return c.damageDot+apAdd(c.apDot)};
const venomDot=()=>{const t=nv(BOW.poison,2).dotDur*TS;return{t,r:venomTot()/t,ow:P}};
function rainMark(x,z,sc){const m=marker(x,z,BOW.rain.radius,.5,0xfff0c0,.85,.15,32);m.position.y=.08;m.scale.setScalar(sc);return m}
function bowSkill(i){const p=P.p;
 if(i==0){const c=nv(BOW.rain,0),{x,z}=aimPoint(c.def,c.max);V_('rain',x,z);const m=rainMark(x,z,c.radius/BOW.rain.radius),du=c.dur*TS;ZN.push({x,z,r:c.radius,t:du,dur:du,sp:0,rate:abilityDmg(c.damage,c.ap)/du,m,ow:P})}
 if(i==1){const c=nv(BOW.piercing,1);P.chan={k:'bowpen',t:BOW.piercing.cast*TS,dur:BOW.piercing.cast*TS,c};P.dest=null}
 if(i==2){const c=nv(BOW.poison,2);P.pois=c.dur*TS;P.poisAtkBoost=ARENA.on?round4(nv(ARENA_SETTINGS,2).frenzyDur*TS):c.frenzyDur*TS;burst(P.p,0x6fe04a,14);ring(p.x,p.z,2,0x6fe04a)}}
function tick(dt){rdTick(dt);flsTick(dt);rootTick(dt);dzTick(dt);fireTick(dt);fireFxTick(dt);iceTick(dt);illuTick(dt);wlkTick(dt);windTick(dt);bardTick(dt);priestTick(dt);mudTick(dt);alcTick(dt);smokeTick(dt);
 for(let i=GD.length-1;i>=0;i--){const c=GD[i];const np=nearest(PL,c.position,posP)||LP,dx=np.p.x-c.position.x,dz=np.p.z-c.position.z,d=Math.hypot(dx,dz);c.rotation.y+=dt*4;c.position.y=.4+Math.sin(T*3+c.ph)*.1;if(collectT>0){const k=Math.min(1,dt*7);c.position.x+=dx*k;c.position.z+=dz*k}else if(d<2.5){c.position.x+=dx*dt*4;c.position.z+=dz*dt*4}if(d<1){S.remove(c);GD.splice(i,1);for(const pl of PL)addGold(1,pl);SFX.coin()}}
 for(let i=PA.length-1;i>=0;i--){const a=PA[i],p=a.m.position;withPS(a.ow||LP,a.src,()=>{p.addScaledVector(a.v,dt);a.life-=dt;const ip=inPillar(p);let x=a.life<=0||(!a.pen&&ip);if(a.pen){trail(p);if(ip&&!a.thru){a.thru=1;a.d*=BOW.piercing.pillarMult}}// the piercing arrow goes through pillars, weakened
  if(!x)for(const e of E){if(e.dead||a.h.includes(e))continue;const ex=e.g.position.x-p.x,ez=e.g.position.z-p.z,st=Math.max(-dt,Math.min(0,(ex*a.v.x+ez*a.v.z)/a.v.lengthSq()));// swept over this frame's path so fast arrows don't skip enemies
   if(Math.hypot(a.v.x*st-ex,a.v.z*st-ez)<.25+e.cr){a.h.push(e);const c=Math.random()<CHARACTER.crit;let d=a.d*rnd(.85,1.15)*(c?CHARACTER.critMult:1),pb=0;if((a.bas||a.pen)&&P.pois>0){pb=venomHit();d+=pb;e.pz.push(venomDot())}tmSplit(pb?[['s2',pb/d]]:null,()=>a.bas||a.k==15?basicHurt(e,d,c):hurt(e,d,c));if(a.k==15)necroHit(e);knock(e,p,.4);if(a.slow)e.slow=BOW.arrow.slowDur*TS;if(!a.pierce){x=true;break}}}
  if(x){S.remove(a.m);PA.splice(i,1)}})}
 for(let i=ZN.length-1;i>=0;i--){const z=ZN[i];withP(z.ow||LP,()=>{z.t-=dt;z.sn=(z.sn||0)-dt;if(z.sn<=0){z.sn=.16*TS;SFX.rain()}for(const e of E)if(!e.dead&&Math.hypot(e.g.position.x-z.x,e.g.position.z-z.z)<z.r){e.pa+=z.rate*dt;tmPa(e,P,'s0',z.rate*dt);if(P.pois>0&&Math.random()<dt*4)e.pz.push(venomDot())}
  z.sp+=dt*150/z.dur;while(z.sp>=1){z.sp--;const a=rnd(0,PI*2),r=z.r*Math.sqrt(Math.random());RAIN.add(particle(z.x+Math.cos(a)*r,9,z.z+Math.sin(a)*r,P.pois>0?0x8be04a:0xfff0c0,{vy:-24}))}
  if(z.t<=0){kill(z.m);ZN.splice(i,1)}})}}
function rejTick(dt){const L=P.rjs;if(!L||!L.length||state=='over'||P.down)return;for(const r of L){r.t-=dt;while(r.t<=0&&r.n>0){r.n--;r.t+=r.iv;const h=Math.min(r.per*arHeal(),P.max-P.hp);P.hp+=h;tmHealed(P,h,'s1',r.ow)}}P.rjs=L.filter(r=>r.n>0)}
function dotTick(e,dt){if(!e.dots.length)return;if(Math.random()<dt*6/TS)burst(e.g.position,0x7a5a2a,1);for(const o of e.dots){o.t-=dt;while(o.t<=0&&o.n>0){o.n--;o.t+=o.iv;tmRun(o.src,o.ow,()=>hurt(e,o.per,false,1));if(e.dead)return}}e.dots=e.dots.filter(o=>o.n>0)}
