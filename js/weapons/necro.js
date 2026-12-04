// Necromancer staff (weapon 11): bone bolt, bone shield, skeletons and spectral hook.
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// passive: deadly touch (strikes, pct, minExtra, markDur), see necroHit.
// NECRO is defined in balance_orcs.js. shield.lowBonus applies below `low` health; skel.spd is times the necromancer's speed;
// hook.w is the half-width of the hitbox. The bolt stops on the first target.
// NSK: skeletons, NHK: hooks in flight, NPL: enemies being dragged (host/solo only).
const NSK=[],NHK=[],NPL=[];
// SKHIT: set while a skeleton strikes, so that hit counts as melee and doesn't move the necromancer's focus.
let NSKID=0,SKHIT=false;

// --- Basic attack ---
function boneBolt(x,y,z){const g=new THREE.Group(),tip=mesh(geo('Cone',.12,.5,5),0xf0e8d0,0,0,.5);tip.rotation.x=PI/2;
 g.add(B(.09,.09,.7,0xd8cca8,0,0,0),tip,B(.22,.1,.1,0xd8cca8,0,0,-.38));g.position.set(x,y,z);return g}
// Travels with the arrows (PA): no pierce, so it stops on the first target. k: look and snapshot code.
const necroCost=()=>P.mmp*NECRO.bolt.mp;
function necroAttack(){P.mp=Math.max(0,P.mp-necroCost());const c=NECRO.bolt,a=P.g.rotation.y,m=boneBolt(P.p.x,1.4,P.p.z);m.rotation.y=a;S.add(m);
 PA.push({m,k:15,v:V(Math.sin(a)*c.sp,0,Math.cos(a)*c.sp),life:c.rng/c.sp,d:atkDmg(),pierce:0,slow:0,bas:0,pen:0,h:[],ow:P});SFX.boneshot()}
// Every NECRO.passive.strikes-th consecutive bolt on the same target deals extra damage: max(minExtra, pct x target's max health). Runs as the necromancer (P).
// The count lives on the target (e.nm = {n,t,ow}) so everyone can see it; it expires after NECRO.passive.markDur seconds without a hit.
function necroHit(e){const c=NECRO.passive,n=e.nm&&e.nm.ow===P?e.nm.n+1:1;
 if(n<c.strikes){e.nm={n,t:c.markDur*TS,ow:P};return}
 e.nm=null;{const q=e.g.position,y=e.pvp?1.4:1.3*e.t.s;for(let k=0;k<c.strikes;k++){const[x,yy,z]=nmPos(q,k,y);glow(x,yy,z,0xfff4d8,{size:1,life:.25,grow:1.2,alpha:.9});burst({x,z},NMC,6)}}
 if(e.dead&&!e.pvp)return;const x=Math.max(c.minExtra,c.pct*(e.max||e.hp||0));
 hurt(e,x,false,true);SFX.necropop();const q=e.g.position;burst(q,0xe8dcc0,12);pop(q,lk('float.death_touch'),'#f0e8d0')}
// Host/solo: expires marks and clears those of dead targets. An arena proxy's "dead" depends on the acting player, so it is read as the mark's owner.
function necroMarkTick(dt){for(const e of E){const m=e.nm;if(!m)continue;m.t-=dt;if(m.t<=0||m.ow.down||m.ow.gone||withP(m.ow,()=>e.dead))e.nm=null}}
// Every client: three circles around the target, slowly orbiting. Each hit fills one; the 3rd one pops (see necroHit).
const NMC=0xe8dcc0,NMR=.8,NMS=.26;
const nmPos=(p,k,y)=>{const a=T/TS*1.6+k*PI*2/NECRO.passive.strikes;return[p.x+Math.cos(a)*NMR,y,p.z+Math.sin(a)*NMR]};
function necroMarkFx(){const mk=(p,n,y)=>{if(!n)return;
  for(let k=0;k<NECRO.passive.strikes;k++){const[x,yy,z]=nmPos(p,k,y),on=k<n,m=LOWFX?4:7;
   for(let j=0;j<m;j++){const b=j/m*PI*2;glow(x+Math.cos(b)*NMS,yy+Math.sin(b)*NMS,z,on?NMC:0x8a8068,{size:on?.2:.13,alpha:on?.95:.35,life:.1,grow:0})}
   if(on)glow(x,yy,z,0xfff4d8,{size:.34,alpha:.6,life:.1,grow:0})}};
 const g=NET.role=='guest';
 for(const e of E)if(!e.dead&&!e.pvp&&e.g.visible)mk(e.g.position,g?e.nmN|0:e.nm?e.nm.n:0,1.3*e.t.s);
 for(const pl of PL)if(!pl.down&&!pl.gone)mk(pl.p,g?pl.necroN|0:pl.pvpE&&pl.pvpE.nm?pl.pvpE.nm.n:0,1.4)}

// --- Skills ---
function necroSkill(i){const p=P.p;
 if(i==0){const hp=boneAmount(P.hp<P.max*nv(NECRO.shield,0).low);P.bone=nv(NECRO.shield,0).dur*TS;P.boneSh=hp;tmShield(P,hp,'s0');ring(p.x,p.z,2,0xe8dcc0);burst(p,0xe8dcc0,54);pop(p,lk('float.bone_shield'),'#f0e8d0')}
 if(i==1)summonSkels(nv(NECRO.skel,1).amount);
 if(i==2){const c=nv(NECRO.hook,2),a=P.g.rotation.y,m=hookMesh(p.x,1.2,p.z);m.rotation.y=a;S.add(m);
  NHK.push({m,x:p.x,z:p.z,sx:Math.sin(a),sz:Math.cos(a),s:0,d:abilityDmg(c.damage,c.ap)*skillDmgMult(),c,ow:P})}}

// --- Bone shield ---
// P.bone = time left, P.boneSh = shield points left. Casting it again replaces the shield.
// Points of a new shield; low: cast below NECRO.shield.low health. Shared with the tooltip.
const boneAmount=low=>{const c=nv(NECRO.shield,0);return(c.shield+apAdd(c.apShield))*(low?1+c.lowBonus:1)*arHeal()};
// The shield was destroyed by damage (running as its owner, inside hurtP): the nova goes off on the next necroTick,
// so nobody is hurt from inside another hit, and it still happens if that same hit kills the necromancer.
const NBN=[];
function boneBreak(){P.bone=P.boneSh=0;NBN.push({ow:P,x:P.p.x,z:P.p.z})}
function boneNova(x,z){const c=nv(NECRO.shield,0),d=abilityDmg(c.damage,c.ap)*skillDmgMult(),hit=[];V_('bonenova',x,z,c.r);SFX.necropop();
 eachE(x,z,c.r,e=>hit.push(e),true);
 for(const e of hit){if(e.dead)continue;hurt(e,d*rnd(.95,1.05),false);if(e.dead||e.t.crate)continue;
  e.root=Math.max(e.root||0,c.root*TS);e.ap=0;if(e.ls)endLeap(e,3*TS);if(e.t.mino)minoEnd(e);rootEnemy(e,c.root*TS,'bone');pop(e.g.position,lk('fx.rooted'),'#f0e8d0')}}
// The enemy the skeletons go after when nothing is near them: the last one P hit or was hit by.
function necroFocus(e){if(P.w==11&&e&&!e.t.crate)P.nfoc=e}
function necroEnd(pl){pl.bone=pl.boneSh=0;pl.nfoc=null;for(const e of E)if(e.nm&&e.nm.ow===pl)e.nm=null}

// --- Skeletons ---
// Model size = NECRO.skel.size (balance_orcs.js); the team ring and the health bar follow it (k, relative to 0.75).
// g.userData.view: the skeleton seen as a monster by the hit feedback (flash, squash, death ragdoll). Its id is -nid in 'hit' and 'rd' events.
function skelFig(oi,nid){const pl=PL[oi],c=nv(NECRO.skel,1,pl||null),s=c.size,k=s/.75,g=fig({...TY[9].o,eye:0x60ff90,s}),col=pl?(ARENA.on?teamCol(pl.team):PCOL[pl.slot]):0x60ff90,lit=[];
 g.traverse(o=>{if(o.material===MPT)lit.push(o)});
 // The ring is a child of the scaled figure, so it grows with it.
 const mark=g.userData.sel=flat(geo('Ring',.62,.74,20),fx(col,.7,{depthWrite:false}),0,.06,0);g.add(mark);S.add(g);
 g.userData.view={g,id:-nid,cr:c.rad,t:{s,c:0xe3dcc8,o:{skel:1}},lit,fl:0};
 const bar=g.userData.hpBar=makeBar(1,.13,.5,1,[[.09,col,0]]);bar.visible=false;g.userData.hpMax=c.hp;g.userData.hpY=2.2*k;return g}
// Host and guests, per frame: red flash and squash after a hit, as on monsters.
function skelFxTick(g,dt){const v=g.userData.view;v.fl-=dt;setFlash(v,v.fl>0);hitSquash(v)}
// A skeleton killed by damage falls like a monster (the body is then owned by the ragdolls).
function skelCorpse(g,from){S.remove(g.userData.hpBar);ragdoll(g.userData.view,from)}
// Health bar (host and guests): like the enemies', only while hurt. It lives in the scene, so skeletons go away through skelKill.
function skelBar(g,hp){const b=g.userData.hpBar,max=g.userData.hpMax,on=hp<max&&hp>0;b.visible=on;if(on){placeBar(b,g.position,g.userData.hpY+g.position.y);setBar(b,b.fg,hp/max)}}
function skelKill(g){S.remove(g.userData.hpBar);kill(g)}
function summonSkels(n){const c=nv(NECRO.skel,1),p=P.p,d=abilityDmg(c.damage,c.ap)*skillDmgMult();
 for(let i=NSK.length-1;i>=0;i--)if(NSK[i].ow===P)skelRemove(i);
 for(let k=0;k<n;k++){const a=P.g.rotation.y+(k-(n-1)/2)*1.2,nid=++NSKID,g=skelFig(pid(),nid);g.position.set(p.x+Math.sin(a)*1.4,0,p.z+Math.cos(a)*1.4);solid(g.position,c.rad);g.rotation.y=a;
  const s={nid,g,c,ow:P,oi:pid(),hp:c.hp,t:c.dur*TS,d,atk:0,sw:0,side:k%2?1:-1,mark:null,boost:0,leap:null};NSK.push(s);if(ARENA.on&&NET.role!='guest')E.push(s.proxy=skelProxy(s));V_('bonerise',g.position.x,g.position.z)}}
// s.from: where the killing blow came from; without it (monster hits) the body falls backwards.
function skelRemove(i){const s=NSK[i],q=s.g.position;
 if(s.hp<=0){const a=s.g.rotation.y;skelCorpse(s.g,s.from||{x:q.x+Math.sin(a),z:q.z+Math.cos(a)})}else{V_('bonerise',q.x,q.z);skelKill(s.g)}NSK.splice(i,1);if(s.proxy){const j=E.indexOf(s.proxy);if(j>=0)E.splice(j,1)}}

// --- Skeleton health ---
// A skeleton at hp<=0 is removed by the next necroTick, so no list changes while it is being iterated.
function skelDamage(s,d,col,kind=''){if(s.hp<=0)return;s.hp-=d;const q=s.g.position;pop(V(q.x,1.5,q.z),Math.round(d),col,kind);if(s.hp<=0){burst(V(q.x,.8,q.z),0xe3dcc8,14);SFX.die()}}
// Waves: monsters' area attacks, and the skeleton within a monster's melee reach (extra = margin).
function skelArea(x,z,r,d){for(const s of NSK)if(Math.hypot(s.g.position.x-x,s.g.position.z-z)<r+s.c.rad)skelDamage(s,d,'#fff')}
const skelNear=(e,extra)=>NSK.find(s=>s.hp>0&&!s.leap&&Math.hypot(s.g.position.x-e.g.position.x,s.g.position.z-e.g.position.z)<e.cr+s.c.rad+extra);
// Arena: a proxy in E (like the totem ones) lets rivals' weapons, skills and zones hit a skeleton through hurt().
// It reads as dead to the owner's team. Crate flag: not auto-targeted, no stun, knockback or lifesteal.
function skelProxy(s){return{skel:s,pvp:1,id:-1000-s.nid,ti:-1,g:s.g,cr:s.c.rad,t:{s:1,pvp:1,crate:1},pz:[],pa:0,pt:0,dots:[],side:1,ph:0,fl:0,sw:0,ms:1,ap:0,slow:0,slow2:0,stun:0,root:0,dz:0,src:null,
 get gone(){return !NSK.includes(s)||s.hp<=0||!ARENA.on||state!='play'},
 get dead(){return this.gone||!P||ally(P,s.ow)},set dead(v){},
 get hp(){return s.hp},set hp(v){},get max(){return s.c.hp},set max(v){}}}
// The feedback mirrors hurt() on monsters.
function skelHurt(e,d,crit,q,hk){if(e.dead||ARENA.frz>0)return;const s=e.skel;
 d*=ARENA_DMG*(ARENA_CLS[P.w]||1)*outMult(P,s,q,true);const kill=d>=s.hp;if(kill)s.from={x:P.p.x,z:P.p.z};
 if(!q){s.g.userData.view.fl=.1;burst(s.g.position,0xffd070,3);if(hk)hitFx(e,hk,crit===true,kill);else SFX.hit()}
 skelDamage(s,d,q?'#8be04a':crit?'#ffd24a':'#fff',q?'dot':crit?'crit':'')}
// Runs as the owner (P), so proxies of teammates read as dead and damage is credited to the necromancer.
function skelStep(s,dt){const c=s.c,p=s.g.position;s.atk-=dt;s.sw=Math.max(0,s.sw-dt);if(s.boost>0)s.boost-=dt;
 if(s.leap){const l=s.leap;l.t+=dt;const k=Math.min(1,l.t/l.d);p.x=l.x0+(l.x1-l.x0)*k;p.z=l.z0+(l.z1-l.z0)*k;p.y=Math.sin(k*PI)*2.4;
  if(k>=1){s.leap=null;p.y=0;solid(p,c.rad)}anim(s.g,false,.15);return}
 const valid=e=>e&&!e.dead&&E.includes(e)&&!(e.pvp&&e.pl.stl>0);
 let e=s.boost>0&&valid(s.mark)?s.mark:nearest(E,p,posE,c.seek);
 if(!e&&valid(P.nfoc))e=P.nfoc;
 const mult=s.boost>0&&e&&e===s.mark?1+s.boostBy:1,goal=e?e.g.position:P.p,dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz)||.01,stop=e?e.cr+c.rad+c.reach:2;
 let mov=false;
 if(d>stop+.05){const spd=CHARACTER.speed*(1+(P.msB||0))*c.spd*mult,u0=stuckDir(s,p,dt,dx/d,dz/d,spd),u=steerP(p,c.rad,s.side,u0.x,u0.z),step=Math.min(spd*dt,d-stop);
  p.x+=u.x*step;p.z+=u.z*step;solid(p,c.rad);if(state!='shop')clampArena(p,1);s.g.rotation.y=Math.atan2(u.x,u.z);mov=true}
 else{s.g.rotation.y=Math.atan2(dx,dz);
  if(e&&s.atk<=0){s.atk=c.iv*TS;s.sw=.3;SKHIT=true;try{hurt(e,s.d*mult*rnd(.95,1.05),false)}finally{SKHIT=false}}}
 anim(s.g,mov,s.sw)}

// --- Spectral hook ---
function hookMesh(x,y,z){const g=new THREE.Group(),m=MB(0x60ffb0),part=(w,h,d,px,pz,ry=0)=>{const o=mesh(geo('Box',w,h,d),0,px,0,pz,m);o.rotation.y=ry;g.add(o)};
 part(1.5,.16,.2,0,0);for(const s of[-1,1]){part(.18,.16,.8,s*.82,-.28,s*.35);part(.14,.14,.4,s*.78,-.7,-s*.7)}part(.16,.16,.7,0,-.35);g.position.set(x,y,z);return g}
function hookHit(h,e){const c=h.c,p=P.p,t=e.g.position;V_('hookhit',p.x,p.z,t.x,t.z);SFX.hookhit();
 hurt(e,h.d*rnd(.95,1.05),false);if(e.dead)return;
 e.root=Math.max(e.root||0,c.root*TS);e.ap=0;if(e.ls)endLeap(e,3*TS);if(e.t.mino)minoEnd(e);rootEnemy(e,c.root*TS,'bone');pop(t,lk('float.immobilized'),'#60ffb0');
 // Every skeleton of this necromancer leaps onto the rooted target.
 const lx=t.x,lz=t.z,mine=NSK.filter(s=>s.ow===P);
 mine.forEach((s,k)=>{const a=k/mine.length*PI*2,r=e.cr+s.c.rad+.2,q=s.g.position;s.mark=e;s.boost=c.boost*TS;s.boostBy=c.boostBy;
  s.leap={t:0,d:c.leap*TS,x0:q.x,z0:q.z,x1:lx+Math.sin(a)*r,z1:lz+Math.cos(a)*r}})}
// Advances the hook and catches the first enemy inside the strip it swept this frame.
function hookStep(h,dt){const c=h.c,p=h.m.position,s0=h.s,want=Math.min(c.rng,s0+c.sp*dt);let wall=false;
 while(h.s<want&&!wall){h.s=Math.min(want,h.s+.4);p.x=h.x+h.sx*h.s;p.z=h.z+h.sz*h.s;wall=inPillar(p)}
 let hit=null,best=1e9;
 for(const e of E){if(e.dead||e.t.crate||(e.pl&&(e.pl.dash>0||e.pl.inv>0)))continue;const rx=e.g.position.x-h.x,rz=e.g.position.z-h.z,al=rx*h.sx+rz*h.sz;
  if(al>s0-.3&&al<=h.s+e.cr&&al<best&&Math.abs(rx*h.sz-rz*h.sx)<c.w+e.cr){hit=e;best=al}}
 if(hit)hookHit(h,hit);
 return!!hit||wall||h.s>=c.rng}

// Host/solo, after movement and collisions.
function necroTick(dt){necroMarkTick(dt);
 for(const q of NBN.splice(0))if(state!='over')withPS(q.ow,'s0',()=>boneNova(q.x,q.z));
 for(let i=NHK.length-1;i>=0;i--){const h=NHK[i];withPS(h.ow,'s2',()=>{if(hookStep(h,dt)){kill(h.m);NHK.splice(i,1)}})}
 for(let i=NPL.length-1;i>=0;i--){const q=NPL[i];withP(q.ow,()=>{const e=q.e;if(e.dead||!(q.left>0)){NPL.splice(i,1);return}
  const s=Math.min(q.left,q.v*dt),t=e.g.position;q.left-=s;t.x+=q.ux*s;t.z+=q.uz*s;solid(t,e.cr)})}
 for(let i=NSK.length-1;i>=0;i--){const s=NSK[i],ow=s.ow;s.t-=dt;
  if(s.t<=0||s.hp<=0||ow.down||ow.gone){skelRemove(i);continue}withPS(ow,'s1',()=>skelStep(s,dt));skelBar(s.g,s.hp);skelFxTick(s.g,dt)}}
function necroReset(){for(const s of NSK)skelKill(s.g);for(const h of NHK)kill(h.m);NSK.length=NHK.length=NPL.length=NBN.length=0}
classHooks({end:necroEnd,lateTick:necroTick,reset:necroReset});
defClass(11,{skill:necroSkill,pose:['raise','shout',0]});
defShield(numShield('boneSh',{order:5,color:'#f0e8d0',broke:()=>boneBreak()}));
defClass(11,{attack:necroAttack,attackCost:()=>necroCost()});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(11,{tips:({NECRO,ARENA_SETTINGS,D,sk,f})=>[
[tl('skill.bone_shield'),tl('skill.for_s_you_gain_a_bone_shield',[rt(NECRO.shield.dur),f(boneAmount(false)),apTxt(NECRO.shield.apShield*arHeal()),f(boneAmount(true)),nr(NECRO.shield.low*100),f(NECRO.shield.r),nr(D(NECRO.shield.damage,NECRO.shield.ap)*sk),apTxt(NECRO.shield.ap*sk),rt(NECRO.shield.root),nr(ARENA_SETTINGS.controls*100)])],
[tl('skill.summon_skeletons'),tl('skill.summons_skeleton_s_for_s_replaces',[NECRO.skel.amount,rt(NECRO.skel.dur),f(NECRO.skel.spd),NECRO.skel.hp,rt(NECRO.skel.iv),nr(D(NECRO.skel.damage,NECRO.skel.ap)*sk),apTxt(NECRO.skel.ap*sk),NECRO.skel.seek])],
[tl('skill.shadow_hook'),tl('skill.spectral_projectile_toward_the_cursor_range',[NECRO.hook.rng,NECRO.hook.w*2,nr(D(NECRO.hook.damage,NECRO.hook.ap)*sk),apTxt(NECRO.hook.ap*sk),rt(NECRO.hook.root),nr(ARENA_SETTINGS.controls*100),nr(NECRO.hook.boostBy*100),rt(NECRO.hook.boost)])]]});
defClass(11,{basicTip:()=>tl('levelup.throws_a_bone_spike_in_a',[NECRO.bolt.rng,String(+(NECRO.bolt.sp/BOW.arrow.vel).toFixed(1)).replace('.',I18N.dec),String(NECRO.bolt.mp*100).replace('.',I18N.dec),String(+necroCost().toFixed(1)).replace('.',I18N.dec),NECRO.passive.strikes,NECRO.passive.markDur,nr(NECRO.passive.pct*100),NECRO.passive.minExtra])});
defClass(11,{weaponName:'levelup.necromancer_rod'});

// Aim preview: the bone hook is a line. Returns null for the other skills.
function necroAimSpec(skillIndex) {
  if (skillIndex !== 2) {
    return null;
  }
  const hook = nv(NECRO.hook, 2);
  return { line: hook.rng, wide: hook.w * 2, c: 0x60ffb0 };
}

defClass(11, {
  mesh: 16,
  aim: necroAimSpec,
  // In the arena the necromancer remembers the last enemy it hit (its focus target).
  arenaHit: (attacker, enemy) => {
    attacker.nfoc = enemy;
  },
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(11,{passive:{ic:'💀',n:tl('passive.death_touch'),d:()=>tl('passive.every_th_spike_of_your_basic',[NECRO.passive.strikes,nr(NECRO.passive.pct*100),NECRO.passive.minExtra,NECRO.passive.markDur])}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(26,(L,s,f1)=>{
 if(P.bone>0&&P.boneSh>0){const c=nv(NECRO.shield,0),v=Math.ceil(P.boneSh);L.push({id:'bone',ic:'🦴',n:tl('skill.bone_shield'),v:''+v,t:P.bone,T:c.dur*TS,c:'#f0e8d0',tip:tl('buff.bone_shield_absorbs_next',[v,dec(c.r),nr(abilityDmg(c.damage,c.ap)*skillDmgMult()),rt(c.root),s(P.bone)])})}});
