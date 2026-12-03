// The Bard's guitar hangs across the torso instead of sitting in a hand: one arm holds the neck, the other strums.
// Same approach as the spear (weapons/spear.js): mounted on the torso, arms reach it with armTo(). Purely cosmetic.
// Positions are in torso coordinates. pos: sound hole; strum: sound hole along the model; neck: distance from the
// sound hole to the fretting hand; pitch: neck angle above the horizon; out: how far the neck leans away from the chest.
// face: how far the strumming hand floats over the sound hole. fret: fretting hand relative to the neck (down, back).
// shoulder: the strumming shoulder rolls forward so its elbow clears the body of the guitar.
// elbow: direction each elbow sticks out to. stretch: extra arm length of the strumming arm, so its elbow can bend.
// hand: shoulder-to-hand-centre length of an unscaled arm (see orcArm).
const GUITAR_GRIP={pos:[.22,.34,.48],strum:.42,neck:.7,pitch:.5,out:.12,face:.19,fret:[.1,-.07],
 shoulder:[.12,.05,.18],elbow:{strum:[1,.9,.4],fret:[-.6,-1,-.1]},stretch:{strum:1.3,fret:1},hand:.74};
const _gtX=V(),_gtY=V(),_gtZ=V(),_gtA=V(),_gtM=new THREE.Matrix4();
// The neck points to the off hand's side and the face looks forward. Local +x of the mount runs down across the strings.
function guitarAim(g,x,y,z,pitch){_gtZ.set(-Math.cos(pitch),Math.sin(pitch),GUITAR_GRIP.out).normalize();
 _gtY.set(0,0,1).addScaledVector(_gtZ,-_gtZ.z).normalize();_gtX.crossVectors(_gtY,_gtZ);
 g.quaternion.setFromRotationMatrix(_gtM.makeBasis(_gtX,_gtY,_gtZ));g.position.set(x,y,z)}
function guitarMount(model){const g=new THREE.Group();g.userData.bone=1;model.position.set(0,.65,-GUITAR_GRIP.strum);g.add(model);
 guitarAim(g,...GUITAR_GRIP.pos,GUITAR_GRIP.pitch);return g}
// Leather strap: from the neck heel over the off-hand shoulder, down the back and round to the end of the body.
function guitarStrap(up,Z){const LT=0x6a4422;
 bend(up,[[-.04,.52,.5],[-.3,.86,.47*Z],[-.36,1.12,.14],[-.24,.98,-.34],[.16,.52,-.4],[.44,.22,-.2],[.5,.15,.16],[.62,.14,.44]],.032,.032,LT,5)}
// Arms back to their shoulders and own length (the guitar stays hanging from the strap).
function guitarRelease(u){for(const[a,x]of[[u.aL,-u.ax],[u.wp,u.ax]]){a.position.set(x,.87,0);a.scale.y=u.armS;a.rotation.y=0}}
// A point of the guitar (mount coordinates) in torso coordinates.
const guitarPoint=(g,x,y,z)=>_gtA.set(x,y,z).applyQuaternion(g.quaternion).add(g.position);
const _gaD=V(),_gaP=V(),_gaU=V(),_gaX=V(),_gaY=V(),_gaZ=V();
// Two-bone IK with a chosen elbow direction: the upper arm goes to an elbow bent towards hint, the forearm from there to
// the hand (torso coordinates). Orc arms are scaled along y, which also squashes a bent forearm, so the bend that gives
// the needed reach is searched for.
function guitarArm(arm,fore,hand,hint,stretch,armS){const a=-ELBOW.y,b=GUITAR_GRIP.hand-a;
 _gaD.copy(hand).sub(arm.position);const l=_gaD.length()||1e-3;_gaD.divideScalar(l);
 // Never so short that the arm ends up locked straight.
 const s=Math.max(armS*stretch,l/(a+b)*1.04),A=a*s,reach=q=>Math.hypot(A+b*s*Math.cos(q),b*Math.sin(q));
 let lo=0,hi=2.6;for(let i=0;i<18;i++){const m=(lo+hi)/2;if(reach(m)>l)lo=m;else hi=m}
 // off: angle between the upper arm and the shoulder-to-hand line.
 const bend=lo,off=Math.atan2(b*Math.sin(bend),A+b*s*Math.cos(bend));
 _gaP.set(...hint);_gaP.addScaledVector(_gaD,-_gaP.dot(_gaD)).normalize();
 _gaU.copy(_gaD).multiplyScalar(Math.cos(off)).addScaledVector(_gaP,Math.sin(off));
 _gaZ.copy(_gaD).multiplyScalar(Math.sin(off)).addScaledVector(_gaP,-Math.cos(off)).normalize();
 _gaY.copy(_gaU).negate();_gaX.crossVectors(_gaY,_gaZ);
 arm.quaternion.setFromRotationMatrix(_gtM.makeBasis(_gaX,_gaY,_gaZ));arm.scale.y=s;fore.rotation.x=-bend}
// Runs after anim()'s regular pose and replaces torso, arms and guitar.
function guitarPose(u,mov,sw,o){const G=GUITAR_GRIP,g=u.guitar,[x,py,z]=G.pos;
 // Hands busy elsewhere: anim()'s pose stays.
 if(u.kbT>T||u.slamT>T||o&&(o.fear||o.zz||o.dz||o.rev)){guitarAim(g,x,py-.06,z,G.pitch-.15);guitarRelease(u);
  // Loose arms open up a little so they hang beside the guitar.
  u.aL.rotation.z-=.35;u.wp.rotation.z+=.35;return}
 const hn=u.hunch||0;
 // across: strumming hand over the strings (+ is down); lift: how far it leaves the face of the guitar.
 let y=py+(mov?Math.abs(Math.sin(T*12))*.035:Math.sin(T*3)*.012),pitch=G.pitch+(mov?Math.sin(T*12)*.04:0),
  across=mov?Math.sin(T*12)*.09:Math.sin(T*3)*.05,lift=0,tw=.12+(mov?Math.sin(T*12)*.07:0),lean=mov?.14:0;
 if(o&&o.dash>0){pitch=.35;across=0;tw=.1;lean=.55}
 // Basic attack: the hand rises, slashes down through the strings and comes back.
 else if(sw>0){const t=Math.max(0,Math.min(1,1-sw/.3)),q=Math.sin(PI*t);
  across=t<.25?-.24*t/.25:t<.55?-.24+.4*(t-.25)/.3:.16*(1-(t-.55)/.45);
  lift=.07*q;pitch+=.2*q;tw-=.25*q;lean+=.16*q}
 // Songs and drums: neck raised high and fast, wide strumming. A held channel keeps a steady cast value.
 else if(o&&o.cast){const c=o.cast,q=Math.sin(PI*Math.max(.05,Math.min(.95,1-c.t/c.d)));
  across=(Math.sin(T*22)*.22-.06)*q;lift=(.5+.5*Math.cos(T*22))*.12*q;pitch+=.34*q;y+=.08*q;tw-=.1*q;lean-=.22*q}
 if(o&&o.hit>0)lean-=.4*o.hit/.15;
 u.up.rotation.set(lean+hn,tw,u.up.rotation.z*.5);u.hd.rotation.set(-lean*.35-hn*.9,-tw*.7,Math.sin(T*(mov?12:3))*.05);
 guitarAim(g,x,y,z,pitch);
 const[hx,hy,hz]=G.shoulder;u.wp.position.set(u.ax+hx,.87+hy,hz);u.aL.position.set(-u.ax,.87,0);
 guitarArm(u.wp,u.fR,guitarPoint(g,across,G.face+lift,0),G.elbow.strum,G.stretch.strum,u.armS);
 guitarArm(u.aL,u.fL,guitarPoint(g,...G.fret,G.neck),G.elbow.fret,G.stretch.fret,u.armS)}
