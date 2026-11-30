// Two-handed spear (weapon 9): straight thrust, lunge attack, multi thrust and lancer's charge.
// Times are in seconds (multiplied by TS when used); dm is a multiple of the weapon damage (DA).
// w: half-width of a straight thrust. speed: units per game-time unit, like the dash (22).
const SPEAR={basic:{len:3,w:.6},
 lunge:{dash:3,speed:40,delay:.2,len:4,w:.8,dm:2.8},
 multi:{arc:100,r:6,dur:4,n:12,dm:6}, // dm: total over all n thrusts
 charge:{dur:7,ms:.25,msIn:.55,seek:12,cone:35,r:3,stun:.9,dm:1.8,spin:.35}}; // msIn replaces ms while heading (within cone°) to an enemy up to seek away
// Damages every enemy within half-width w of the segment of length len that starts at the player, facing forward.
function lineHit(len,w,dmg,kb,canCrit){const v=canCrit?.15:.05;const a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a);
 for(const e of E){if(e.dead)continue;const rx=e.g.position.x-P.p.x,rz=e.g.position.z-P.p.z,al=rx*sx+rz*sz;
  if(al>-.3&&al<len+e.cr&&Math.abs(rx*sz-rz*sx)<w+e.cr){const c=canCrit&&Math.random()<.18;hurt(e,dmg*rnd(1-v,1+v)*(c?2:1),c);knock(e,P.p,kb)}}}
function spearAttack(){const c=SPEAR.basic;SFX.swing();V_('thrust',P.p.x,P.p.z,P.g.rotation.y,c.len);lineHit(c.len,c.w,atkDmg(),.8,true)}
function spearSkill(i){const p=P.p,D=DA()*um(i)*skillDmgMult();
 // The lunge uses the channel slot: no walking, attacking or casting until it strikes; dashing cancels it.
 if(i==0){const c=SPEAR.lunge,t=aimPoint(c.dash,c.dash),dx=t.x-p.x,dz=t.z-p.z,l=Math.hypot(dx,dz);
  P.chan={k:'lunge',x:l?dx/l:0,z:l?dz/l:0,left:l,t:c.delay*TS,d:D*c.dm};P.dest=null;P.cast=null}
 // The flurry doesn't pin the caster: it can walk, and every thrust goes toward the cursor.
 if(i==1){const c=SPEAR.multi;P.flur={n:c.n,iv:c.dur*TS/c.n,t:.001,d:D*c.dm/c.n}}
 if(i==2){P.emb=SPEAR.charge.dur*TS;P.embD=D*SPEAR.charge.dm;ring(p.x,p.z,2,0x60e0ff);burst(p,0x60e0ff,18);pop(p,'¡Embestida!','#80e8ff')}}
// Called from chanTick: dash first, then wait and strike toward wherever the cursor is by then.
function lungeTick(dt){const c=P.chan,k=SPEAR.lunge;
 if(c.left>0){const s=Math.min(c.left,k.speed*dt);c.left-=s;P.p.x+=c.x*s;P.p.z+=c.z*s;solid(P.p,.5);aimCur(.1);return}
 c.t-=dt;aimCur(.1);if(c.t>0)return;
 P.chan=null;aimCur(.3);P.sw=.3;SFX.pierce();V_('thrust',P.p.x,P.p.z,P.g.rotation.y,k.len);lineHit(k.len,k.w,c.d,1,false)}
function flurryTick(dt){const f=P.flur,c=SPEAR.multi;f.t-=dt;
 while(f.t<=0&&f.n>0){f.n--;f.t+=f.iv;aimCur(f.iv+.05);P.rgSw=.3;const a=P.g.rotation.y;SFX.swing();V_('stab',P.p.x,P.p.z,a,c.r,c.arc);
  for(const e of E){if(e.dead)continue;const dx=e.g.position.x-P.p.x,dz=e.g.position.z-P.p.z,q=Math.atan2(dx,dz)-a;
   if(Math.hypot(dx,dz)>=c.r+e.cr||Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))>c.arc*PI/360)continue;
   hurt(e,f.d*rnd(.95,1.05),false);knock(e,P.p,.15)}}
 if(f.n<=0)P.flur=null}
// Move speed bonus of the charge while walking in direction (ux,uz).
function chargeMs(ux,uz){if(!(P.emb>0))return 0;const c=SPEAR.charge,min=Math.cos(c.cone*PI/180);
 for(const e of E){if(e.dead||e.t.crate)continue;const dx=e.g.position.x-P.p.x,dz=e.g.position.z-P.p.z,d=Math.hypot(dx,dz);
  if(d<c.seek&&dx*ux+dz*uz>=d*min)return c.msIn}
 return c.ms}
// Runs after the player's movement. Bumping into an enemy while moving spends the charge on a stunning spin.
function chargeTick(dt,mov){P.emb-=dt;if(!mov)return;const c=SPEAR.charge,p=P.p;
 if(!E.some(e=>!e.dead&&!e.t.crate&&Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z)<e.cr+PCR+.2))return;
 P.emb=0;P.spin=c.spin;P.spinA=P.g.rotation.y;ring(p.x,p.z,c.r,0x60e0ff);V_('lancespin',p.x,p.z,c.r);SFX.whirl();
 eachE(p.x,p.z,c.r,e=>{if(!e.t.crate){e.stun=Math.max(e.stun||0,c.stun*TS);e.ap=0}hurt(e,P.embD*rnd(.95,1.05),false)},true)}
function spearEnd(pl){pl.flur=null;pl.emb=0}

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
function spearPose(u,mov,sw,o){const L=(a,b,t)=>a+(b-a)*t,s=u.lanza,ax=u.ax,bob=mov?Math.sin(T*24)*.02:Math.sin(T*3)*.015;
 let x=.42,y=.42+bob,z=.24,yaw=-.42,pitch=.12,tw=.5,reach=0,two=true;
 if(o&&o.spin>0){x=.45;y=.55;z=.5;yaw=-1.45;pitch=0;tw=0}
 else if(o&&(o.rev||o.dz)){two=false;x=ax+.12;y=.2;z=.35;yaw=0;pitch=o.rev?1.35:-.35;tw=0}
 else if(o&&o.dash>0){x=.4;y=.4;z=.18;yaw=-.28;pitch=0;tw=.4}
 else if(sw>0){const t=Math.max(0,Math.min(1,1-sw/.3)),back=t<.2?t/.2:Math.max(0,1-(t-.2)/.2),out=t<.2?0:Math.min(1,(t-.2)/.2)*(t>.7?(1-t)/.3:1);
  z+=-.2*back+.42*out;x-=.1*out;yaw=L(yaw,-.16,out);pitch=L(pitch,0,Math.max(back,out));tw+=.25*back-.35*out;reach=out}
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
