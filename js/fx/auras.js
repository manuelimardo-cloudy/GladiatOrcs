// Buff auras over characters.
const SHD=new THREE.Group();{const face=mesh(geo('Cylinder',.55,.55,.1,8),0,0,0,0,M(0x7a8ea8,0x1a2a40));face.rotation.x=PI/2;SHD.add(face,mesh(geo('Torus',.55,.07,4,8),0xc9a24a),I(.17,0xd8c070,0,0,.08),B(.08,.7,.03,0x9aa6b8,0,0,.06),B(.7,.08,.03,0x9aa6b8,0,0,.06));bake(SHD,'shield')}SHD.visible=false;
function aura(c){const a=rnd(0,PI*2),r=rnd(.3,.8);spark(P.p.x+Math.cos(a)*r,rnd(.1,1.2),P.p.z+Math.sin(a)*r,c,rnd(.8,1.6),1)}
function auraTick(dt){const rs=dt/TS,em=(c,n)=>{if(!(P.stl>0)&&Math.random()<rs*n)aura(c)};
 if(P.rjs&&P.rjs.length){const q=rjStacks(P);em(0x9cff7a,30*q);em(0xe0ff90,14*q);em(RJV,8*q)}

 if(P.pois>0){em(0x6fe04a,10);em(0xa040c0,6)}
 if(P.inHeal){em(0x4cd964,14);em(0xffffff,4)}
 {const SH=P.shd||(P.shd=SHD.clone());if(!SH.parent)S.add(SH);if(P.sh>=1&&!P.down){SH.visible=true;const a=T*2.2;SH.position.set(P.p.x+Math.sin(a)*1.05,1.3+Math.sin(T*4)*.08,P.p.z+Math.cos(a)*1.05);SH.rotation.y=a;SH.scale.setScalar(.85+Math.min(1,P.sh/150)*.5+(P.inStone?Math.sin(T*10)*.05:0))}else SH.visible=false}
 if(P.warT>0){em(0xff5040,8);em(0xd8dce4,4)}
 if(P.dstT>0){em(0x6ab0ff,6);em(0xffd860,4)}
 if(P.tempDmgT>0){em(0xff8a50,10);em(0xffd070,4)}
 if(P.berserk>0){em(0xff5a4a,12);em(0xffa040,6)}
 if(P.trT>0){em(0xff5030,12);em(0xffb040,6)}
 if(P.ls>0){em(0xff2020,12);em(0x800000,6)}
 if(P.chg){const q=Math.min(1,P.chg.t/(.7*TS));em(0xff3030,6+24*q)}
}
// Entangling roots drawn around enemies caught by the druid's root skill.
const ROOTS=[],ROOT=new THREE.Group();{const up=V(0,1,0),limb=(a,b,r0,r1,c)=>{const d=b.clone().sub(a),m=mesh(geo('Cylinder',r1,r0,d.length(),5),c);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(up,d.normalize());ROOT.add(m)};
 const ring0=flat(geo('Torus',1,.09,4,18),M(0x5a3a1a),0,.08,0);ring0.rotation.x=PI/2;ROOT.add(ring0);
 for(let i=0;i<7;i++){const a=i/7*PI*2,at=(da,r,y)=>V(Math.cos(a+da)*r,y,Math.sin(a+da)*r),p=[at(0,1.15,0),at(.5,.75,.4),at(1.35,.6,.75),at(2.3,.52,1.1+(i%2)*.35)],c=i%2?0x6b4423:0x4f6a24;
  for(let k=0;k<3;k++)limb(p[k],p[k+1],.14-k*.04,.1-k*.04,c);
  ROOT.add(mesh(geo('Icosahedron',.13,0),0x6fd040,p[2].x,p[2].y+.08,p[2].z,M(0x6fd040,0x205010)))}
 bake(ROOT,'roots')}
// Necromancer root: a prison of bone — a ring of leaning ribs/bars closing over the target, studded with skulls.
const BONECAGE=new THREE.Group();{const up=V(0,1,0),BN=0xe8dcc0,BD=0xcfc2a2,DK=0x100810,
 limb=(a,b,r0,r1,c)=>{const d=b.clone().sub(a),m=mesh(geo('Cylinder',r1,r0,d.length(),5),c);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(up,d.normalize());BONECAGE.add(m)},
 skull=(x,y,z,ry,s)=>{const g=new THREE.Group();
  g.add(mesh(geo('Sphere',.17,7,5),BN,0,0,0,undefined),mesh(geo('Box',.17,.08,.13),BD,0,-.14,.04));
  for(const sx of[-1,1]){g.add(mesh(geo('Sphere',.05,5,4),DK,sx*.065,.01,.135));g.add(mesh(geo('Sphere',.024,5,4),0,sx*.065,.01,.165,MB(0x60ff90)))}
  g.add(mesh(geo('Cone',.028,.06,3),DK,0,-.06,.16));
  g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);BONECAGE.add(g)};
 const N=10,H=1.9;
 const r0=flat(geo('Torus',1,.1,5,20),M(BD),0,.1,0);r0.rotation.x=PI/2;BONECAGE.add(r0);
 const r1=flat(geo('Torus',.62,.07,5,16),M(BN),0,H,0);r1.rotation.x=PI/2;BONECAGE.add(r1);
 const rm=flat(geo('Torus',.9,.05,4,18),M(BD),0,.95,0);rm.rotation.x=PI/2;BONECAGE.add(rm);
 for(let i=0;i<N;i++){const a=i/N*PI*2,c=Math.cos(a),s=Math.sin(a),at=(r,y)=>V(c*r,y,s*r),mid=at(.93,.95),c0=i%2?BN:BD;
  limb(at(1,0),mid,.1,.08,c0);limb(mid,at(.62,H),.08,.05,c0);
  BONECAGE.add(mesh(geo('Sphere',.1,5,4),BD,c*1,.06,s*1)); // knuckle at the base of each bar
  skull(c*1.04,.34,s*1.04,Math.atan2(c,s),.9+(i%3)*.12); // skull on the ground ring, facing out
  if(i%2===0)skull(c*.66,H+.08,s*.66,Math.atan2(c,s),.8)} // skulls crowning the top ring
 for(let i=0;i<N/2;i++){const a=(i+.5)/(N/2)*PI*2;skull(Math.cos(a)*.9,1.12,Math.sin(a)*.9,Math.atan2(Math.cos(a),Math.sin(a)),.7)} // mid-height skulls between bars
 bake(BONECAGE,'bonecage')}
function rootEnemy(e,t,kind){if(!e||targetGone(e)||e.t.crate)return;let r=ROOTS.find(o=>o.e===e||(e.free&&o.e.g===e.g));if(!r){r={e,g:(kind==='bone'?BONECAGE:ROOT).clone(),t:0,age:0,kind};S.add(r.g);ROOTS.push(r)}r.t=Math.max(r.t,t);rootPose(r);
 if(kind==='bone'&&Number.isInteger(e.id)&&e.id!==0)emit('roots',[[e.id],t,1])} // host -> guests: bone cage over monster (id>0), rival player (-1-slot) or skeleton (-1000-nid)
// Guest side: resolves an id sent by the host into something rootEnemy can follow ({free}: not part of E, ends when its mesh goes away).
function rootTarget(id){if(id>0)return GM.get(id);
 if(id<=-1000){const o=GSK.get(-1000-id);return o&&{g:o.g,cr:.5,t:{s:1},dead:0,free:1,id}}
 if(id<=-100)return null;
 const pl=PL.find(q=>q.slot===-1-id);return pl&&pl.g&&{g:pl.g,cr:PCR,t:{s:1},dead:0,free:1,pl,id}}
// Grows in over .15 s and sinks back during the last .2 s.
function rootPose(r){const e=r.e,p=e.g.position,w=e.cr+.2,k=Math.max(.05,Math.min(1,r.age/.15,r.t/.2));r.g.position.set(p.x,0,p.z);r.g.scale.set(w,k*Math.max(.6,e.t.s),w)}
// Whether a target is really out of play, for visuals. An arena proxy's "dead" is also true for the acting player's team, so proxies expose "gone".
const targetGone=e=>e.pvp?e.gone:e.dead;
function rootTick(dt){for(let i=ROOTS.length-1;i>=0;i--){const r=ROOTS[i];r.t-=dt;r.age+=dt;if(r.t<=0||targetGone(r.e)||(r.e.free?!r.e.g.parent||(r.e.pl&&r.e.pl.down):!E.includes(r.e))){S.remove(r.g);ROOTS.splice(i,1)}else rootPose(r)}}
// Dizzy stars orbiting the head of enemies dazed by the axe stun.
// Any stun (axe, guardian, potion...) shows: 5 big stars over the head plus a pulsing yellow ring on the ground.
const DZN=5,DZS=[],DZST=new THREE.Group();for(let i=0;i<DZN;i++){const m=mesh(geo('Octahedron',.2,0),0,0,0,0,M(0xffe040,0xffa000));m.scale.set(1,1,.45);DZST.add(m)}
const DZRG=mesh(geo('Ring',.9,1.1,32),0,0,0,0,new THREE.MeshBasicMaterial({color:0xffe040,transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false}));DZRG.rotation.x=-PI/2;
const dzOn=e=>e.stun>0||e.dz>0;
function dzTick(dt){for(const e of E)if(dzOn(e)&&!targetGone(e)&&!e.t.crate&&!DZS.some(o=>o.e===e)){const g=DZST.clone(),rg=DZRG.clone();rg.material=DZRG.material.clone();S.add(g);S.add(rg);DZS.push({e,g,rg,age:0})}
 for(let i=DZS.length-1;i>=0;i--){const o=DZS[i],e=o.e;if(targetGone(e)||!dzOn(e)||!E.includes(e)){S.remove(o.g);S.remove(o.rg);DZS.splice(i,1);continue}
  o.age+=dt;const p=e.g.position,s=Math.max(.7,e.t.s),a=T*6+(e.ph||0),k=Math.min(1,o.age/.15);o.g.position.set(p.x,(p.y||0)+2.1*e.t.s+.15,p.z);o.g.scale.setScalar(s*k);
  o.g.children.forEach((m,j)=>{const q=a+j*PI*2/DZN;m.position.set(Math.cos(q)*.6,Math.sin(q*2)*.08,Math.sin(q)*.6);m.rotation.y=-q;m.rotation.z+=dt*8});
  const w=(e.cr||.6)+.4+Math.sin(T*8)*.1;o.rg.position.set(p.x,.07,p.z);o.rg.scale.set(w,w,1);o.rg.material.opacity=.45+Math.sin(T*8)*.2}}
