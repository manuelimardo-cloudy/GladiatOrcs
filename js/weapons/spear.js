// Two-handed spear (weapon 9): straight thrust, lunge attack, multi thrust and lancer's charge.
// Times are in seconds (multiplied by TS when used); ability damage is abilityDmg(damage,ap): "damage" at the skill's level + AP x ap.
// w: half-width of a straight thrust. speed: units per game-time unit, like the dash (22).
// SPEAR is defined in balance_orcs.js. charge.msIn replaces charge.ms while heading (within cone°) to an enemy up to seek away.
// Passive: every thrust or spin that damages a rival orc gives a stack of move speed; a new stack restarts the timer.
// spearHurt returns whether the hit landed on a rival orc (not dodged or immune).
function spearHurt(e,d,crit,basic){const b=P.dd||0;if(basic)basicHurt(e,d,crit,true);else hurt(e,d,crit);return !!e.pvp&&(P.dd||0)>b}
function spearStack(){const c=SPEAR.passive;P.lzS=Math.min(c.max,(P.lzT>0?P.lzS||0:0)+1);P.lzT=c.dur*TS}
const spearMs=pl=>pl.lzT>0?pl.lzS*SPEAR.passive.ms:0;
// Damages every enemy within half-width w of the segment of length len that starts at the player, facing forward.
function lineHit(len,w,dmg,kb,canCrit){const v=canCrit?.15:.05;const a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a);let hit=false;
 for(const e of E){if(e.dead)continue;const rx=e.g.position.x-P.p.x,rz=e.g.position.z-P.p.z,al=rx*sx+rz*sz;
  if(al>-.3&&al<len+e.cr&&Math.abs(rx*sz-rz*sx)<w+e.cr){const c=canCrit&&Math.random()<CHARACTER.crit;if(spearHurt(e,dmg*rnd(1-v,1+v)*(c?CHARACTER.critMult:1),c,canCrit))hit=true;knock(e,P.p,kb)}}
 if(hit)spearStack()}
function spearAttack(){const c=SPEAR.basic;SFX.swing();V_('thrust',P.p.x,P.p.z,P.g.rotation.y,c.len);lineHit(c.len,c.w,atkDmg(),.8,true)}
function spearSkill(i){const p=P.p,D=c=>abilityDmg(c.damage,c.ap)*skillDmgMult();
 // The lunge uses the channel slot: no casting until it strikes. The caster can attack, and walk once the dash ends.
 // Dashing cancels it, and so does being stunned, rooted or feared (see ccSet).
 if(i==0){const c=nv(SPEAR.lunge,0),t=aimPoint(c.dash,c.dash),dx=t.x-p.x,dz=t.z-p.z,l=Math.hypot(dx,dz);
  P.chan={k:'lunge',x:l?dx/l:0,z:l?dz/l:0,left:l,t:c.delay*TS,d:D(c)};P.dest=null;P.cast=null}
 // The flurry doesn't pin the caster: it can walk, and every thrust goes toward the cursor.
 if(i==1){const c=nv(SPEAR.multi,1);P.flur={n:c.n,iv:c.dur*TS/c.n,t:.001,d:D(c)/c.n,st:0}}
 if(i==2){const c=nv(SPEAR.charge,2);P.emb=c.dur*TS;P.embD=D(c);ring(p.x,p.z,2,0x60e0ff);burst(p,0x60e0ff,18);pop(p,lk('float.charge'),'#80e8ff')}}
// Faces the cursor during the lunge. The dash usually ends right on top of the cursor, where the angle is erratic, so
// a cursor that close keeps the dash direction. Clearing aimT stops the regular aiming from overriding it.
function lungeFace(c){let x=c.x,z=c.z;
 if(c.left<=0&&cursorAim()){const dx=CUR.x-P.p.x,dz=CUR.z-P.p.z;if(Math.hypot(dx,dz)>1.5){x=dx;z=dz}}
 if(x||z)P.g.rotation.y=Math.atan2(x,z);P.aimT=0}
// Called from chanTick: dash first, then wind up and strike toward wherever the cursor is by then.
// The dash moves in short steps so a slow frame can't carry it through a wall.
function lungeTick(dt){const c=P.chan,k=nv(SPEAR.lunge,0);
 if(c.left>0){let s=Math.min(c.left,k.speed*dt);c.left-=s;for(;s>0;s-=.4){const q=Math.min(s,.4);P.p.x+=c.x*q;P.p.z+=c.z*q;solid(P.p,.5)}lungeFace(c);return}
 c.t-=dt;lungeFace(c);if(c.t>0)return;
 P.chan=null;P.sw=.3;SFX.pierce();V_('thrust',P.p.x,P.p.z,P.g.rotation.y,k.len);lineHit(k.len,k.w,c.d,1,false)}
// Wind-up progress (0 = not lunging). The host reads it from the channel; guests and replays get it in the snapshot (lgW).
const lungeW=pl=>pl.chan&&pl.chan.k=='lunge'?Math.max(.01,Math.min(1,1-pl.chan.t/(nv(SPEAR.lunge,0,pl).delay*TS))):pl.lgW||0;
// Ground telegraph of the coming thrust, seen by everyone: the whole hit area, a fill that reaches the tip when it strikes, and its edges.
const LUNGE_IND=new Map();
function lungeMark(){const g=new THREE.Group(),L=SPEAR.lunge.len;
 const part=(c,op,x,z,w,l)=>{const m=flat(geo('Plane',1,1),fx(c,op,{depthWrite:false}),x,0,z);m.scale.set(w,l,1);g.add(m);return m};
 part(0x60e0ff,.22,0,L/2,1,L);g.userData.fill=part(0x60e0ff,.4,0,0,1,.01);
 for(const x of[-.5,.5])part(0xe0ffff,.9,x,L/2,.06,L);
 part(0xe0ffff,.9,0,L,1.06,.2);g.scale.x=SPEAR.lunge.w*2;S.add(g);return g}
function lungeFx(){for(const[pl,g]of LUNGE_IND)if(!PL.includes(pl)){kill(g);LUNGE_IND.delete(pl)}
 for(const pl of PL){const q=state=='over'||pl.down||pl.gone?0:lungeW(pl);let g=LUNGE_IND.get(pl);
  if(!q){if(g){kill(g);LUNGE_IND.delete(pl)}continue}
  if(!g)LUNGE_IND.set(pl,g=lungeMark());
  const c=nv(SPEAR.lunge,0,pl);g.position.set(pl.p.x,.12,pl.p.z);g.rotation.y=pl.g.rotation.y;g.scale.x=c.w*2;g.scale.z=c.len/SPEAR.lunge.len;
  const f=g.userData.fill,l=SPEAR.lunge.len*q;f.position.set(0,.005,l/2);f.scale.y=l}}
function flurryTick(dt){const f=P.flur,c=nv(SPEAR.multi,1);f.t-=dt;
 while(f.t<=0&&f.n>0){f.n--;f.t+=f.iv;aimCur(f.iv+.05);P.rgSw=.3;const a=P.g.rotation.y;SFX.swing();V_('stab',P.p.x,P.p.z,a,c.r,c.arc);let hit=false;
  for(const e of E){if(e.dead)continue;const dx=e.g.position.x-P.p.x,dz=e.g.position.z-P.p.z,q=Math.atan2(dx,dz)-a;
   if(Math.hypot(dx,dz)>=c.r+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
   if(spearHurt(e,f.d*rnd(.95,1.05),false))hit=true;knock(e,P.p,.15)}
  // One cast of the flurry only grants so many stacks.
  if(hit&&f.st<c.stacks){f.st++;spearStack()}}
 if(f.n<=0)P.flur=null}
// Move speed bonus of the charge while walking in direction (ux,uz).
function chargeMs(ux,uz){if(!(P.emb>0))return 0;const c=nv(SPEAR.charge,2),min=Math.cos(c.cone*PI/180);
 for(const e of E){if(e.dead||e.t.crate||e.pvp&&e.pl.stl>0)continue;const dx=e.g.position.x-P.p.x,dz=e.g.position.z-P.p.z,d=Math.hypot(dx,dz);
  if(d<c.seek&&dx*ux+dz*uz>=d*min)return c.msIn}
 return c.ms}
// Runs after the player's movement. Bumping into an enemy while moving spends the charge on a stunning spin.
function spearEmberTick(dt,mov){P.emb-=dt;if(!mov)return;const c=nv(SPEAR.charge,2),p=P.p;
 if(!E.some(e=>!e.dead&&!e.t.crate&&Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z)<e.cr+PCR+.2))return;
 P.emb=0;P.spin=c.spin;P.spinA=P.g.rotation.y;ring(p.x,p.z,c.r,0x60e0ff);V_('lancespin',p.x,p.z,c.r);SFX.whirl();
 let hit=false;eachE(p.x,p.z,c.r,e=>{if(!e.t.crate){e.stun=Math.max(e.stun||0,c.stun*TS);e.dz=e.stun;e.ap=0}if(spearHurt(e,P.embD*rnd(.95,1.05),false))hit=true},true);if(hit)spearStack()}
function spearEnd(pl){pl.flur=null;pl.emb=pl.lzS=pl.lzT=pl.lzK=0}
// Passive stacks; guests and replays read them from the snapshot (lzK).
const spearStacks=pl=>NET.role=='guest'?pl.lzK|0:pl.lzT>0?pl.lzS||0:0;
// One small spear per stack circling the lancer, seen by everyone, so rivals can read the charge. Cosmetic.
// LZ_ORB: orbit radius and height, spear scale and turns in radians per second.
const LZ_ORB={r:1.5,y:1.2,s:1.4,w:3.4},LANCES=new Map();
function miniLance(){const g=new THREE.Group(),part=(type,args,c,z)=>{const m=mesh(geo(type,...args),0,0,0,z,MB(c));m.rotation.x=PI/2;g.add(m)};
 part('Cylinder',[.028,.028,.72,6],0x8a5a30,0);part('Cone',[.095,.3,4],0xe0ffff,.5);part('Cylinder',[.058,.058,.07,6],0x80e8ff,.33);part('Cone',[.07,.16,5],0xd8402a,.24);
 g.scale.setScalar(LZ_ORB.s);S.add(g);return g}
function lanceFx(){for(const[pl,L]of LANCES)if(!PL.includes(pl)){L.forEach(kill);LANCES.delete(pl)}
 for(const pl of PL){const n=state=='over'||pl.down||pl.gone||stlHidden(pl)?0:spearStacks(pl);let L=LANCES.get(pl);
  if(!L){if(!n)continue;LANCES.set(pl,L=[])}
  while(L.length<n)L.push(miniLance());while(L.length>n)kill(L.pop());
  if(!n){LANCES.delete(pl);continue}
  // Evenly spaced, each one pointing the way it flies.
  L.forEach((g,i)=>{const a=T/TS*LZ_ORB.w+i*PI*2/n;g.position.set(pl.p.x+Math.sin(a)*LZ_ORB.r,LZ_ORB.y+Math.sin(T/TS*4+i*1.7)*.07,pl.p.z+Math.cos(a)*LZ_ORB.r);g.rotation.y=a+PI/2})}}

// --- Two-handed grip ---
// The spear hangs from the torso (not from a hand) and each arm is aimed at its grip point on the shaft every frame.
// SPEAR_GRIP: distance from the shoulder to the hand, where the rear hand sits along the model, and the front hand's range.
const SPEAR_GRIP={arm:.69,rear:.15,front:[.35,.85]};
function spearMount(model){const g=new THREE.Group();g.userData.bone=1;model.position.set(0,.65,-SPEAR_GRIP.rear);g.add(model);g.rotation.order='YXZ';g.position.set(.4,.42,.24);return g}
const _spA=V(),_spB=V(),_spH=V();
// Two-bone IK: bends the elbow (fore) just enough for the hand to reach target (torso coordinates), then turns the
// shoulder so the hand lands on it. Out of reach, the arm straightens and stretches a little.
const ARM_UP=-ELBOW.y,ARM_LO=SPEAR_GRIP.arm-ARM_UP;
function armTo(arm,fore,target){const d=_spA.copy(target).sub(arm.position),l=d.length()||1e-3,a=ARM_UP,b=ARM_LO,
  r=Math.min(l,a+b),bend=fore?Math.acos(Math.max(-1,Math.min(1,(r*r-a*a-b*b)/(2*a*b)))):0;
 if(fore)fore.rotation.x=-bend;
 _spH.set(0,-a-b*Math.cos(bend),b*Math.sin(bend)).normalize();arm.quaternion.setFromUnitVectors(_spH,d.divideScalar(l));
 arm.scale.y=fore?Math.min(1.35,Math.max(1,l/(a+b))):Math.max(.75,Math.min(1.35,l/SPEAR_GRIP.arm))}
// Runs after anim()'s regular pose and replaces torso twist, arms and spear. Poses are written facing forward:
// x,y,z: rear hand; yaw: negative angles the tip across the body; pitch: positive raises the tip; tw: torso twist.
function spearPose(u,mov,sw,o){const L=(a,b,t)=>a+(b-a)*t,s=u.lance,ax=u.ax,bob=mov?Math.sin(T*24)*.02:Math.sin(T*3)*.015;
 let x=.42,y=.42+bob,z=.24,yaw=-.42,pitch=.12,tw=.5,reach=0,two=true;
 if(o&&o.spin>0){x=.45;y=.55;z=.5;yaw=-1.45;pitch=0;tw=0}
 else if(o&&(o.rev||o.dz||o.zz)){two=false;x=ax+.12;y=.2;z=.35;yaw=0;pitch=o.rev?1.35:-.35;tw=0}
 // Feared: the spear is waved overhead in one hand, the free arm keeps flailing.
 else if(o&&o.fear){two=false;x=ax+.14;y=1.55+Math.sin(T*19)*.1;z=.2;yaw=0;pitch=1.25+Math.sin(T*9.5)*.25;tw=0}
 else if(o&&o.dash>0){x=.4;y=.4;z=.18;yaw=-.28;pitch=0;tw=.4}
 else if(sw>0){const t=Math.max(0,Math.min(1,1-sw/.3)),back=t<.2?t/.2:Math.max(0,1-(t-.2)/.2),out=t<.2?0:Math.min(1,(t-.2)/.2)*(t>.7?(1-t)/.3:1);
  z+=-.2*back+.42*out;x-=.1*out;yaw=L(yaw,-.16,out);pitch=L(pitch,0,Math.max(back,out));tw+=.25*back-.35*out;reach=out}
 else if(o&&o.wind>0){const q=Math.min(1,o.wind*3);y=.46+bob;z=.24-.4*q;yaw=-.42+.34*q;pitch=.12-.12*q;tw=.5+.4*q}
 else if(o&&o.cast){const c=o.cast,q=Math.sin(Math.max(0,Math.min(1,1-c.t/c.d))*PI);y+=.6*q;pitch+=.45*q}
 u.up.rotation.y=tw;u.hd.rotation.y=-tw*.85;
 // The torso is twisted, so undo that turn to keep the spear where the pose asks.
 const cs=Math.cos(tw),sn=Math.sin(tw);s.position.set(x*cs-z*sn,y,x*sn+z*cs);s.rotation.set(-pitch,yaw-tw,0);
 u.wp.position.set(ax,.87,.2*reach);u.aL.position.set(two?-ax+.12:-ax,two?.84:.87,two?.2:0);
 armTo(u.wp,u.fR,s.position);
 if(!two){u.aL.scale.y=1;u.aL.rotation.y=0;return}
 const dir=_spB.set(0,0,1).applyEuler(s.rotation),k=Math.max(SPEAR_GRIP.front[0],Math.min(SPEAR_GRIP.front[1],_spA.copy(u.aL.position).sub(s.position).dot(dir)));
 armTo(u.aL,u.fL,dir.multiplyScalar(k).add(s.position))}
// Falling: arms back to their resting shoulders and size.
function spearDrop(u){for(const[a,x]of[[u.aL,-u.ax],[u.wp,u.ax]]){a.position.set(x,.87,0);a.scale.y=1;a.rotation.y=0}}
classHooks({end:spearEnd});
defClass(9,{skill:spearSkill,pose:[0,0,'shout'],guard:i=>i==1&&!!P.flur});
defSpeed(pl=>1+spearMs(pl));
defClass(9,{attack:spearAttack,noAttack:()=>!!P.flur});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(9,{tips:({SPEAR,ARENA_SETTINGS,D,sk,f})=>[
[tl('skill.lunge_attack'),tl('skill.dash_of_up_to_toward_the',[SPEAR.lunge.dash,rt(SPEAR.lunge.delay),SPEAR.lunge.len,f(SPEAR.lunge.w*2),nr(D(SPEAR.lunge.damage,SPEAR.lunge.ap)*sk),apTxt(SPEAR.lunge.ap*sk)])],
[tl('skill.multi_thrust'),tl('skill.for_s_you_launch_thrusts_in',[rt(SPEAR.multi.dur),SPEAR.multi.n,SPEAR.multi.arc,SPEAR.multi.r,nr(D(SPEAR.multi.damage,SPEAR.multi.ap)*sk),apTxt(SPEAR.multi.ap*sk),SPEAR.multi.stacks])],
[tl('skill.lancer_charge'),tl('skill.for_s_you_gain_speed_with',[rt(SPEAR.charge.dur),nr(SPEAR.charge.ms*100),nr(SPEAR.charge.msIn*100),SPEAR.charge.seek,SPEAR.charge.cone>=180?tl('skill.regardless_of_which_way_you_go'):tl('skill.and_within_of_your_direction',[SPEAR.charge.cone]),rt(SPEAR.charge.spin),rt(SPEAR.charge.stun),SPEAR.charge.r,nr(D(SPEAR.charge.damage,SPEAR.charge.ap)*sk),apTxt(SPEAR.charge.ap*sk),nr(ARENA_SETTINGS.controls*100)])]]});
defClass(9,{basicTip:()=>tl('levelup.thrust_in_a_straight_line_toward',[SPEAR.basic.len,nr(SPEAR.passive.ms*100),SPEAR.passive.dur,SPEAR.passive.max])});
defClass(9,{weaponName:'levelup.two_handed_spear'});

// Aim preview: the lunge is a line with a dash, the multi-thrust is a cone. Returns null for the last skill.
function spearAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const lunge = nv(SPEAR.lunge, 0);
    return { line: lunge.len, dash: lunge.dash, wide: lunge.w * 2, c: 0x60e0ff };
  }
  if (skillIndex === 1) {
    const multi = nv(SPEAR.multi, 1);
    return { cone: multi.arc, r: multi.r, c: 0x60e0ff };
  }
  return null;
}

defClass(9, {
  mesh: 14,
  // The spear hangs from a mount group instead of the hand; the figure keeps it as userData.lance.
  mount: spearMount,
  mountKey: 'lance',
  aim: spearAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(9,{passive:{ic:'💨',n:tl('passive.momentum'),d:()=>tl('passive.every_basic_attack_or_power_that',[nr(SPEAR.passive.ms*100),SPEAR.passive.dur,SPEAR.passive.max]),st:p=>p.lzT>0?{v:'×'+p.lzS,f:p.lzT/(SPEAR.passive.dur*TS)}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(21,(L,s,f1)=>{
 if(P.emb>0){const c=nv(SPEAR.charge,2);L.push({id:'emb',ic:'🔱',n:tl('buff.charge'),v:'+'+nr(c.ms*100)+'%',t:P.emb,T:c.dur*TS,c:'#80e8ff',tip:tl('buff.lancer_charge_movement_speed_when_moving',[nr(c.ms*100),nr(c.msIn*100),s(P.emb)])})}
 if(P.lzT>0){const c=SPEAR.passive,v=nr(spearMs(P)*100);L.push({id:'lz',ic:'💨',n:tl('buff.momentum')+P.lzS,v:'+'+v+'%',t:P.lzT,T:c.dur*TS,c:'#80e8ff',tip:tl('buff.lancer_momentum_movement_speed_each_hit',[P.lzS,c.max,v,s(P.lzT)])})}});
