// Character and weapon models.
const ORBS=[];
function weapon(k){const g=new THREE.Group(),y=-.65;
 if(ORC_WEAPONS[k]){ORC_WEAPONS[k](g,y);return g}
 const ZR=[PI/2,0,0];
 if(k==1){g.add(TC(.035,.04,.35,0x5a3a20,0,y,.18,5,null,ZR),B(.22,.06,.06,0x8a7a50,0,y,.36));const bl=mesh(geo('Cone',.07,.55,4),0xc8ccd4,0,y,.66);bl.scale.set(1,1,.45);bl.rotation.x=PI/2;g.add(bl)}
 if(k==2)g.add(B(.06,.1,1.2,0xdadada,0,y,.6));
 if(k==3){g.add(TC(.07,.09,1.25,0x6b4a2a,0,y,.55,6,null,ZR),SP(.34,0x6a6a72,0,y,1.22),TC(.36,.36,.1,0x4a4a52,0,y,1.22,8,null,ZR));for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const s=mesh(geo('Cone',.08,.3,5),0xd0d0d0,a*.34,y+b*.34,1.22);s.rotation.z=a?-a*PI/2:(b<0?PI:0);g.add(s)}}
 if(k==7)g.add(TC(.025,.03,.9,0x8a7a40,0,y,.3,5,null,ZR),TC(.045,.045,.08,0x4a3020,0,y,.75,5,null,ZR));
 if(k==8)g.add(TC(.04,.045,.3,0x4a3020,0,y,.15,5,null,ZR),B(.3,.06,.06,0x6a6a6a,0,y,.32),TC(.025,.065,.9,0x9a948a,0,y,.8,4,[.45,1,1],ZR));
 // Illusion orb: floats over the open hand (dyn: not baked, so illuFxTick can bob and spin it).
 if(k==18){const orb=new THREE.Group(),dyn=m=>(m.userData.dyn=1,m);orb.position.set(0,y+.34,.3);orb.userData.orb=1;
  const halo=dyn(mesh(geo('Icosahedron',.27,1),0,0,0,0,own(new THREE.MeshBasicMaterial({color:0xff9ad8,opacity:.35,transparent:true,depthWrite:false}))));
  const r1=dyn(mesh(geo('Torus',.31,.018,5,22),0,0,0,0,MB(0xe8c070))),r2=dyn(mesh(geo('Torus',.36,.012,5,22),0,0,0,0,MB(0xffd0ec)));r1.rotation.x=PI/2.4;r2.rotation.set(-PI/3,.6,0);
  orb.add(dyn(mesh(geo('Icosahedron',.17,1),0,0,0,0,MB(0xff6ab8))),dyn(mesh(geo('Octahedron',.09,0),0,.05,.06,.1,MB(0xfff2fa))),halo,r1,r2);g.add(orb)}
 // Warlock grimoire: an open book floating beside the hand (dyn: wlkFxTick bobs it and flips the pages).
 if(k==19){const book=new THREE.Group(),dyn=m=>(m.userData.dyn=1,m);book.position.set(.22,y+.3,.34);book.rotation.x=-.5;book.userData.book=1;
  for(const s of[-1,1]){const side=new THREE.Group();side.rotation.z=s*.32;side.add(dyn(B(.34,.05,.48,0x2a0c40,s*.17,0,0)),dyn(B(.3,.04,.43,0xe8d8c0,s*.165,.04,0)),dyn(B(.05,.06,.05,0xc9a24a,s*.32,.01,.22)),dyn(B(.05,.06,.05,0xc9a24a,s*.32,.01,-.22)));
   for(let i=0;i<3;i++)side.add(dyn(mesh(geo('Box',.2,.006,.025),0,s*.16,.064,-.12+i*.11,MB(0xc01028))));book.add(side)}
  book.add(dyn(B(.07,.08,.5,0x14061e,0,0,0)));
  for(let i=0;i<3;i++){const pg=new THREE.Group();pg.userData.page=1;pg.position.y=.05;pg.add(dyn(B(.012,.24,.38,0xf2e6d0,0,.12,0)));book.add(pg)}
  book.add(dyn(mesh(geo('Octahedron',.09,0),0,0,.38,0,MB(0xff2840))));g.add(book)}
 // Wind sword: only a hilt; the blade is see-through wind (userData.wblade: windFxTick spins it and hides it while recharging).
 if(k==20){g.add(TC(.05,.055,.34,0x1e4a44,0,y,.06,6,null,ZR),TC(.07,.07,.06,0xd8ece6,0,y,-.13,6,null,ZR),B(.3,.07,.08,0xd8ece6,0,y,.27));
  for(const s of[-1,1])g.add(CN(.045,.2,4,0xd8ece6,s*.19,y,.34).rotateX(PI/2).rotateZ(-s*.6));
  const blade=new THREE.Group();blade.position.set(0,y,.3);blade.userData.wblade=1;
  const wm=(c,op)=>memo('wblade'+c,()=>new THREE.MeshBasicMaterial({color:c,opacity:op,transparent:true,depthWrite:false}));
  for(const[r,len,c,op]of[[.14,1.75,0xf4fffc,.95],[.24,1.6,0x58ffd0,.6],[.34,1.3,0x18c8a0,.3]]){const m=mesh(geo('Cone',r,len,4),0,0,0,len/2,wm(c,op));m.rotation.x=PI/2;m.scale.z=.35;blade.add(m)}
  for(const z of[.4,.8,1.2]){const m=mesh(geo('Torus',.3-z*.1,.018,4,14,PI*1.5),0,0,0,z,wm(0xc0fff0,.6));m.rotation.z=z*5;blade.add(m)}
  g.add(blade)}
 return g}
function shamanGear(o,up,hd){const BN=0xe8dcc0,FUR=0x7a6248,FD=0x54412e,PL=[0xd8402a,0xe8a030,0xf0e8d0,0x2a9ab0];
 hd.add(TC(.285,.295,.09,0x8a2e1e,0,.2,-.01,9));
 for(let i=-3;i<=3;i++){const a=i*.34,h=.62-Math.abs(i)*.05,f=new THREE.Group();f.position.set(Math.sin(a)*.24,.22,-.14);f.rotation.set(-.35,0,-a);
  f.add(SP(.5,PL[Math.abs(i)],0,h/2,0,[.17,h,.06]),SP(.5,0x1a1410,0,h*.93,0,[.1,h*.22,.07]));hd.add(f)}
 hd.add(SP(.13,BN,0,.29,.22,[1,.8,.8]),TC(.075,.045,.17,BN,0,.2,.3,6,null,[-.35,0,0]));
 for(const sx of[-1,1]){hd.add(B(.045,.045,.03,0x1a1410,sx*.055,.3,.325),CN(.045,.2,5,0xc8b890,sx*.17,.37,.2).rotateZ(-sx),
   B(.12,.028,.02,0xf0e8d0,sx*.13,-.03,.27),B(.028,.1,.02,0xd8402a,sx*.2,-.11,.27),SP(.05,0x2a9ab0,sx*.3,-.13,0),SP(.5,0xf0e8d0,sx*.31,-.28,0,[.05,.24,.1]))}
 for(let i=0;i<14;i++){const a=i*PI*2/14,x=Math.sin(a)*.55,z=Math.cos(a)*.36-.04;if(z>.2&&Math.abs(x)<.3)continue;up.add(SP(.19,i%2?FUR:FD,x,z>0?.96:1.04,z,[1,.7,1]))}
 up.add(TC(.36,.5,.8,FD,0,.6,-.4,7,[1,1,.22],[.14,0,0]));
 for(let i=-3;i<=3;i++){const x=i*.11,y=.86+i*i*.018,z=(o.fem?.4:.46)-Math.abs(i)*.012;up.add(i%2?SP(.055,i>0?0x2a9ab0:0xd8402a,x,y,z):CN(.04,.18,5,BN,x,y-.05,z).rotateZ(PI))}
 if(!o.tusk)up.add(B(.36,.34,.05,o.cloth,0,-.4,.3),B(.38,.07,.06,0xe8a030,0,-.5,.31),B(.4,.46,.05,FD,0,-.3,-.31));// orcs already wear their own loincloth
 for(const[x,c]of[[-.38,0x8a6a3a],[.38,0x4a3020]])up.add(SP(.12,c,x,-.1,.2,[1,1.15,.8]),TC(.05,.07,.06,0xc9a24a,x,.03,.2,6))}
// Alchemist's satchel: a strap across the torso and a bag full of potions on the off-hand hip.
function alchemyBag(up){const LT=0x8a5a2a,DK=0x4a2e18,GD=0xc9a24a;
 const strap=pts=>{for(let i=1;i<pts.length;i++){const a=V(...pts[i-1]),d=V(...pts[i]).sub(a),l=d.length(),m=TC(.045,.045,l+.04,DK,a.x+d.x/2,a.y+d.y/2,a.z+d.z/2,5);m.quaternion.setFromUnitVectors(V(0,1,0),d.divideScalar(l));up.add(m)}};
 strap([[.36,1.12,.08],[.16,.86,.44],[-.18,.4,.35],[-.46,.02,.3]]);
 strap([[.36,1.12,.08],[.28,1.04,-.37],[-.18,.45,-.35],[-.46,.02,.08]]);
 up.add(B(.4,.36,.28,LT,-.5,-.17,.22),SP(.2,LT,-.5,-.34,.22,[1,.55,.72]),B(.43,.14,.31,DK,-.5,-.04,.23),B(.2,.09,.04,DK,-.5,-.14,.38),B(.07,.09,.03,GD,-.5,-.16,.405));
 for(const[x,h,c]of[[-.62,.13,0x50ff80],[-.5,.18,0xffe040],[-.38,.12,0xff5040]])up.add(SP(.068,c,x,h-.06,.19),TC(.028,.032,.08,c,x,h+.02,.19,6),TC(.036,.036,.045,DK,x,h+.075,.19,6))}
function fig(o){const g=new THREE.Group(),up=new THREE.Group(),hd=new THREE.Group();up.userData.bone=hd.userData.bone=1;up.position.y=.75;hd.position.y=1.3;
 const dk=c=>new THREE.Color(c).multiplyScalar(.68).getHex(),SK=o.skin,DS=dk(o.skin),PK=o.punk,LE=PK?0x1c1c20:0x4a3020,BT=PK?0x121214:0x2e2218,MT=0x8c8f96,PD=PK?0xb81e24:MT,CL=PK?0x18181b:o.cloth,BR=o.cls!=null&&CLASS_BARE[CLASS_IDS[o.cls]],ORC=o.tusk&&!o.skel,th=o.skel?.62:o.fem?(ORC?.8:.88):1;
 g.add(blob(.7));
 const leg=x=>{const p=new THREE.Group();p.position.set(x,.72,0);p.userData.bone=1;
  if(ORC)orcLeg(p,SK,th,LE,BT,o.cls);else p.add(TC(.17*th,.135*th,.38,SK,0,-.19,0),SP(.135*th,SK,0,-.36,.01),TC(.14*th,.155*th,.17,o.skel?SK:LE,0,-.44,0),SP(.17,o.skel?SK:BT,0,-.6,.06,[1,.72,1.35]),SP(.1,o.skel?SK:BT,0,-.64,.24,[1.1,.6,1]));return p};
 const arm=x=>{const p=new THREE.Group();p.position.set(x,.87,0);p.userData.bone=1;
  if(ORC)orcArm(p,Math.sign(x),SK,th,LE,ORC_SLEEVED[o.cls],ORC_NAKED[o.cls]);else p.add(SP(.16*th,SK,0,-.04,0),TC(.15*th,.12*th,.36,SK,0,-.2,0),SP(.12*th,SK,0,-.36,0),TC(.13*th,.175*th,.25,o.skel?SK:LE,0,-.47,0),SP(.17,SK,0,-.69,.01,[1,1.05,1.05]));return p};
 const ax=o.fem?(ORC?.5:.56):.62,lx=o.fem&&ORC?.25:.22,lL=leg(-lx),lR=leg(lx),aL=arm(-ax),wp=arm(ax);
 // The class decides how its weapon is held: in the hand, on a mount group (spear, guitar) and/or also in the other hand.
 const figureClass=classApi(o.cls);
 const weaponMesh=weapon(o.w);
 const mount=figureClass.mount?figureClass.mount(weaponMesh):null;
 weaponMesh.userData.hand=1;
 if(mount){
  up.add(mount);
 }else{
  wp.add(weaponMesh);
 }
 if(figureClass.offhand){
  const offhandMesh=weapon(o.w);
  offhandMesh.userData.hand=1;
  aL.add(offhandMesh);
 }
 const mountedParts=mount?{[figureClass.mountKey]:mount}:{};
 // Shaman: shield strapped to the off hand. Its height scale undoes the longer orc arms (aL.scale.y below).
 if(o.shaman&&o.cls==1){const sh=shamanShield(),k=SHAMAN_SHIELD_SCALE;sh.position.set(-.13,-.62,.2);sh.rotation.y=-.6;sh.scale.set(k,k/(ORC?(o.fem?1.14:1.28):1),k);sh.userData.hand=1;aL.add(sh)}
 if(o.bowS)weaponMesh.children[0].scale.setScalar(o.bowS);
 if(ORC)orcTorso(o,up,SK,CL,LE,BR);else{
 up.add(TC(.47,.45,.15,LE,0,.05,0,8,[1,1,.62]),B(.42,.42,.06,CL,0,-.18,.28),B(.42,.36,.06,CL,0,-.16,-.28));
 if(o.skel){up.add(TC(.09,.11,.6,SK,0,.45,0,5),SP(.3,SK,0,.8,0,[1.05,.75,.65]));for(let r=0;r<3;r++)up.add(TC(.36-r*.03,.36-r*.03,.05,DS,0,.6+r*.13,0,8,[1,1,.6]))}
 else if(o.fem){up.add(TC(.29,.34,.5,BR?SK:CL,0,.32,0,7,[1,1,.72]),SP(.43,SK,0,.78,.04,[1,.6,.66],[.12,0,0]),TC(.45,.41,.25,o.shaman?0x7a5a3a:BR?LE:MT,0,.84,.06,8,[1,1,.68]),TC(.06,.06,.72,LE,0,.62,.02,5,[1,1,5]))}
 else{up.add(TC(.37,.42,.5,BR?SK:CL,0,.32,0,7,[1,1,.68]),SP(.52,SK,0,.8,.07,[1.05,.6,.66],[.22,0,0]),SP(.3,SK,0,1.06,-.08,[1.35,.55,1]),TC(.075,.075,1,LE,0,.62,.02,5,[1,1,4.6],[0,0,.6]))}}
 up.add(hd,aL,wp);g.add(lL,lR,up);
 // Orcs: broad shoulders, long heavy arms, thick legs and a forward hunch (head sits low and forward).
 if(ORC){const m=!o.fem;up.scale.set(m?1.04:.98,1,m?1.06:1.02);hd.scale.set(.92/up.scale.x,.92,.92/up.scale.z);hd.position.set(0,m?1.22:1.24,m?.1:.08);aL.scale.y=wp.scale.y=m?1.28:1.14;lL.scale.x=lR.scale.x=m?1.12:1.08}
 if(ORC)orcHead(o,hd);else{
 hd.add(SP(.27,SK,0,.05,-.02,[1,.9,1]),o.fem?TC(.19,.16,.15,SK,0,-.17,.07,6,[1,1,.85]):TC(.25,.21,.22,SK,0,-.19,.09,6,[1.05,1,.85]),TC(.09,.09,.56,DS,0,.12,.2,3,[.7,1,1],[0,0,PI/2]));
 }
 for(const sx of[-1,1]){if(!ORC){const e=new THREE.Mesh(geo('Box',.1,.06,.05),MB(o.eye));e.position.set(sx*.11,.05,.25);hd.add(e);
  if(o.tusk){const t=mesh(geo('Cone',o.fem?.04:.06,o.fem?.16:.26,5),0xf0e8d0,sx*.15,-.1,o.fem?.24:.3);t.rotation.z=sx*.25;hd.add(t)}
  if(o.ear||o.tusk){const ea=mesh(geo('Cone',.08,o.ear?.55:.3,5),SK,sx*(o.ear?.4:.3),.08,0);ea.rotation.z=-sx*(o.ear?1.3:1.1);hd.add(ea)}
  if(o.horn){const h=mesh(geo('Cone',.1,.55,5),0xe8e0c8,sx*.28,.38,0);h.rotation.z=-sx*.5;hd.add(h)}}
  if(o.pad){if(ORC)orcPad(o,up,sx,PD);else{up.add(HS(.3,PD,sx*.64,.96,0,[1.15,1,1.1],[0,0,-sx*.35]),SP(.08,0xc9a24a,sx*.64,1.02,.27),TC(.32,.34,.07,0x5a3a20,sx*.62,.94,0,8,[1.1,1,1.05],[0,0,-sx*.35]));const sp=mesh(geo('Cone',.08,.42,5),0xe0e0e0,sx*.74,1.3,0);sp.rotation.z=-sx*.4;up.add(sp)}}}
 if(PK&&!o.fem){for(const[z,h]of[[.2,.26],[.11,.36],[.02,.42],[-.07,.4],[-.16,.34],[-.24,.24]]){const t=.05+.9*Math.sqrt(Math.max(0,.0729-z*z));{const m=CN(.065,h,4,0xd8202a,0,t+h*.4,z);m.scale.set(.55,1,1.3);m.rotation.x=z*2.4;hd.add(m)}}
  for(let i=-2;i<=2;i++)up.add(SP(.03,0xd8dce4,i*.09,.62+i*.05,.47))}
 else if(o.hair&&!o.fem){hd.add(TC(.06,.08,.26,0x1a1410,0,.36,-.08,5),mesh(geo('Cone',.09,.42,5),0x1a1410,0,.62,-.14))}
 if(o.fem){const hc=0x1a1410;hd.add(HS(.29,hc,0,.12,-.03,[1,.9,1.05]),SP(.1,hc,0,.12,-.3),TC(.06,.05,.45,hc,0,-.15,-.34,5),TC(.05,.04,.35,hc,0,-.5,-.36,5),I(.06,0xc9a24a,0,-.72,-.36));for(const sx of[-1,1])hd.add(I(.045,0xc9a24a,sx*.29,-.05,0))}
 if(o.shaman)shamanGear(o,up,hd);
 if(figureClass.dress)figureClass.dress(o,up);
 if(o.cls!=null&&CLASS_GEAR[CLASS_IDS[o.cls]])CLASS_GEAR[CLASS_IDS[o.cls]](gearKit(o,up,hd,aL,wp,lL,lR),o,up,hd,aL);
 if(o.quiver)boneQuiver(up);
 if(ORC&&figureClass.figureDone)figureClass.figureDone(g,o,LE);
 const fL=joint(aL,ELBOW),fR=joint(wp,ELBOW),sL=joint(lL,KNEE),sR=joint(lR,KNEE);
 if(figureClass.coat)figureClass.coat(g,o,{up,hd,legs:[lL,lR],arms:[aL,wp]});
 g.scale.setScalar(o.s);monBake(g,'fig'+JSON.stringify({...o,s:0}),ORC?'o':0,figureClass.bakeTint||null);
 const skin=[];if(figureClass.bakeTint)g.traverse(m=>{if(m.userData.baked)skin.push(m)});g.userData={opts:o,skin,lL,lR,wp,aL,up,hd,...mountedParts,armS:wp.scale.y,ax,fL,fR,sL,sR,hunch:ORC?(o.fem?.06:.14):0};return g}
// Elbows and knees: every limb bone is split at its joint once all its gear is on. Pieces below the cut (and the
// weapon held in the hand) move to a child bone (forearm / shin) that pivots at the joint, so limbs can bend.
const ELBOW={y:-.36,cut:-.33},KNEE={y:-.36,cut:-.28};
function joint(limb,J,into){const j=into||new THREE.Group();j.position.y=J.y;j.userData.bone=1;
 for(const c of[...limb.children]){if(c.userData.bone)continue;if(c.userData.hand||c.position.y<J.cut){limb.remove(c);c.position.y-=J.y;j.add(c)}}
 if(!into)limb.add(j);return j}
// Skeleton archer's quiver: rotten leather tube full of fletched arrows slung across the back, strap over the ribs.
function boneQuiver(up){const LT=0x5a3a22,LD=0x3a2414,BN=0xcfc2a2,FE=[0xd8402a,0xe8e0c8,0x2a2a2e];
 const q=new THREE.Group();q.position.set(.16,.72,-.3);q.rotation.set(-.2,0,-.42);
 q.add(TC(.13,.11,.8,LT,0,0,0,8),TC(.14,.14,.06,LD,0,.38,0,8),TC(.125,.125,.06,LD,0,-.38,0,8),TC(.135,.135,.04,BN,0,.1,0,8),B(.035,.66,.02,LD,0,0,.13),SP(.05,BN,0,-.44,0));
 for(let i=0;i<6;i++){const dx=(i%3-1)*.05,dz=i<3?.035:-.04;q.add(TC(.012,.012,.34,0xb8a070,dx,.52,dz,4),B(.012,.12,.075,FE[i%3],dx,.64,dz),CN(.02,.05,4,0x8c8f96,dx,.7,dz))}
 up.add(q);bend(up,[[-.3,1.02,.12],[-.12,.86,.24],[.12,.6,.22],[.32,.36,.08]],.03,.03,LD,5);bend(up,[[-.3,1.02,.12],[-.24,.98,-.2],[.05,.95,-.3]],.03,.03,LD,5)}
