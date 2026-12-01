// Character and weapon models.
const ORBS=[];
function weapon(k){const g=new THREE.Group(),y=-.65;
 const ZR=[PI/2,0,0];
 if(k==0){g.add(TC(.045,.055,1.3,0x5a3a20,0,y,.45,6,null,ZR),TC(.08,.08,.24,0x3a3a3a,0,y,1.04,6,null,ZR),TC(.065,.065,.06,0xc9a24a,0,y,.2,6,null,ZR));
  for(const a0 of[PI/2,PI*1.5])g.add(ARC(.48,.05,a0-.72,1.44,0xc8ccd4,0,y,1.05,null,[0,0,PI/2]));
  const tp=mesh(geo('Cone',.06,.25,5),0xc8ccd4,0,y,1.3);tp.rotation.x=PI/2;g.add(tp)}
 if(k==1){g.add(TC(.035,.04,.35,0x5a3a20,0,y,.18,5,null,ZR),B(.22,.06,.06,0x8a7a50,0,y,.36));const bl=mesh(geo('Cone',.07,.55,4),0xc8ccd4,0,y,.66);bl.scale.set(1,1,.45);bl.rotation.x=PI/2;g.add(bl)}
 if(k==2)g.add(B(.06,.1,1.2,0xdadada,0,y,.6));
 if(k==3){g.add(TC(.07,.09,1.25,0x6b4a2a,0,y,.55,6,null,ZR),SP(.34,0x6a6a72,0,y,1.22),TC(.36,.36,.1,0x4a4a52,0,y,1.22,8,null,ZR));for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const s=mesh(geo('Cone',.08,.3,5),0xd0d0d0,a*.34,y+b*.34,1.22);s.rotation.z=a?-a*PI/2:(b<0?PI:0);g.add(s)}}
 if(k==4){const b=new THREE.Group();b.position.y=y-.07;b.add(B(.1,.1,.28,0x4a2e18,0,0,0));
  const seg=(z1,y1,z2,y2,t,c)=>{const dz=z2-z1,dy=y2-y1,m=TC(t*.6,t*.6,Math.hypot(dz,dy)+.03,c,0,(y1+y2)/2,(z1+z2)/2,5);m.rotation.x=Math.atan2(dz,dy);b.add(m)};
  for(const s of[1,-1]){seg(s*.12,0,s*.42,.08,.08,0x8a5a2a);seg(s*.42,.08,s*.66,.24,.065,0x8a5a2a);seg(s*.66,.24,s*.78,.22,.05,0xc9a24a)}
  b.add(B(.016,.016,1.34,0xeeeeee,0,.24,0));g.add(b)}
 if(k==5){
  g.add(TC(.035,.045,1.3,0x5a3a18,0,y,.55,5,null,ZR));g.add(I(.1,0x9aff9a,0,y,1.22));{const a1=TC(.02,.025,.38,0x6a4a28,.1,y+.14,1.08,4),a2=TC(.02,.025,.38,0x6a4a28,-.1,y+.14,1.08,4);a1.rotation.z=-.6;a2.rotation.z=.6;g.add(a1,a2)}const orb=mesh(geo('Icosahedron',.16,0),0,0,y,1.25,MB(0x40e060));orb.userData.dyn=1;g.add(orb);ORBS.push(orb)}
 if(k==6){
  const c=new THREE.Group();c.position.set(0,-.5,.17);c.rotation.x=-.12;
  c.add(B(.28,.17,.07,0x5a3a20,0,0,0),B(.29,.04,.085,0x8c8f96,0,-.07,0));
  for(const x of[-.09,0,.09])c.add(TC(.032,.032,.62,0xd8dce4,x,-.36,.045,4,[.7,1,1.2]),CN(.032,.22,4,0xf4f6fa,x,-.78,.045).rotateZ(PI));
  g.add(c)}
 if(k==10){const s=new THREE.Group(),R=[PI/2,0,0];s.position.set(-.06,y+.12,.27);
  s.add(TC(.56,.56,.07,0xc9a24a,0,0,0,8,[.85,1,1.15],R),TC(.49,.49,.09,0x5a6a86,0,0,.015,8,[.85,1,1.15],R),B(.09,.92,.03,0xc9a24a,0,0,.07),B(.7,.09,.03,0xc9a24a,0,.1,.07),SP(.15,0x8c8f96,0,.1,.09,[1,1,.7]));
  for(const[a,b]of[[.27,.36],[-.27,.36],[.27,-.36],[-.27,-.36]])s.add(SP(.045,0xf0e8d0,a,b,.07));g.add(s)}
 if(k==7)g.add(TC(.025,.03,.9,0x8a7a40,0,y,.3,5,null,ZR),TC(.045,.045,.08,0x4a3020,0,y,.75,5,null,ZR));
 if(k==8)g.add(TC(.04,.045,.3,0x4a3020,0,y,.15,5,null,ZR),B(.3,.06,.06,0x6a6a6a,0,y,.32),TC(.025,.065,.9,0x9a948a,0,y,.8,4,[.45,1,1],ZR));
 if(k==9){g.add(TC(.04,.05,.78,0x6b4a2a,0,y,.27,6,null,ZR),TC(.062,.062,.14,0x3a2414,0,y,.02,6,null,ZR),TC(.17,.17,.3,0x7a766e,0,y,.7,7),SP(.15,0x8a867c,0,y+.14,.7,[1,.6,1]),SP(.15,0x8a867c,0,y-.14,.7,[1,.6,1]),TC(.185,.185,.07,0xa8743a,0,y,.7,7),TC(.075,.075,.1,0xa8743a,0,y,.5,6,null,ZR));
  for(const[sx,c]of[[1,0xd8402a],[-1,0x2a9ab0]])g.add(TC(.008,.008,.14,0x3a2414,sx*.07,y-.07,.5,4),SP(.07,c,sx*.09,y-.23,.5,[.35,1.6,.8],[0,0,sx*.2]))}
 if(k==11){g.add(TC(.06,.085,1.25,0x3a2018,0,y,.55,6,null,ZR),TC(.1,.1,.07,0xc9a24a,0,y,.2,6,null,ZR),TC(.11,.09,.12,0xc9a24a,0,y,1.15,6,null,ZR));
  for(const s of[-1,1])g.add(CN(.05,.3,4,0x8a2e14,s*.15,y,1.28).rotateX(PI/2),CN(.05,.3,4,0x8a2e14,0,y+s*.15,1.28).rotateX(PI/2));
  const core=mesh(geo('Icosahedron',.19,0),0,0,y,1.36,MB(0xff6a10)),tip=mesh(geo('Cone',.1,.34,5),0,0,y,1.62,MB(0xffc030));tip.rotation.x=PI/2;g.add(core,tip)}
 if(k==12){g.add(SP(.2,0xd8f0ff,0,y,.3,[1,1,1.05]),TC(.06,.07,.22,0xd8f0ff,0,y,.54,6,null,ZR),TC(.075,.075,.09,0x8a5a2a,0,y,.69,6,null,ZR),TC(.205,.205,.07,0xc9a24a,0,y,.3,8,null,ZR));
  g.add(mesh(geo('Sphere',.17,8,6),0,0,y+.05,.3,MB(0xb060ff)))}
 if(k==13)g.add(TC(.055,.065,1.5,0x4a3020,0,y,.55,6,null,ZR),TC(.085,.085,.3,0x2e1e12,0,y,.05,6,null,ZR),B(.4,.78,.44,0x6a6e78,0,y,1.35),B(.46,.1,.5,0xc9a24a,0,y+.3,1.35),B(.46,.1,.5,0xc9a24a,0,y-.3,1.35),TC(.09,.09,.12,0xc9a24a,0,y,1.05,6,null,ZR));
 if(k==14){g.add(TC(.045,.05,2.5,0x6b4a2a,0,y,.75,6,null,ZR),TC(.07,.07,.2,0x3a2414,0,y,.05,6,null,ZR),TC(.08,.08,.12,0xc9a24a,0,y,1.95,6,null,ZR),B(.34,.05,.07,0xc9a24a,0,y,2.04),B(.05,.2,.4,0xd8402a,0,y-.12,1.7));const tp=mesh(geo('Cone',.13,.55,4),0xd8dce4,0,y,2.33);tp.rotation.x=PI/2;g.add(tp)}
 if(k==15){g.add(TC(.05,.075,1.3,0xd8e4f0,0,y,.55,6,null,ZR),TC(.095,.095,.07,0x5a8ac0,0,y,.2,6,null,ZR),TC(.11,.08,.14,0x5a8ac0,0,y,1.16,6,null,ZR));
  for(const s of[-1,1])g.add(CN(.055,.42,4,0xb8f0ff,s*.17,y,1.34).rotateX(PI/2).rotateZ(-s*.35),CN(.04,.26,4,0xb8f0ff,0,y+s*.15,1.28).rotateX(PI/2));
  const core=mesh(geo('Icosahedron',.2,0),0,0,y,1.4,MB(0x70d0ff)),tip=mesh(geo('Cone',.09,.4,4),0,0,y,1.7,MB(0xe8fcff));tip.rotation.x=PI/2;g.add(core,tip)}
 if(k==16){const BN=0xe8dcc0,DK=0xb8a888,EY=0x60ff90;g.add(TC(.045,.055,1.3,DK,0,y,.5,6,null,ZR),TC(.085,.085,.22,0x2a1c28,0,y,.06,6,null,ZR));
  for(const z of[.3,.55,.8])g.add(SP(.08,BN,0,y,z,[1,1,.7]));
  g.add(SP(.19,BN,0,y,1.24,[1,.95,1.05]),B(.2,.12,.12,BN,0,y-.14,1.28));
  for(const s of[-1,1]){const e=mesh(geo('Sphere',.045,6,4),0,s*.075,y+.02,1.41,MB(EY));g.add(e,CN(.05,.36,5,DK,s*.2,y+.1,1.2).rotateZ(-s*1.1))}}
 // Dual daggers (one in each hand): grip, guard and a narrow blade with a violet edge.
 if(k==17){g.add(TC(.04,.045,.24,0x2a1a30,0,y,.05,6,null,ZR),B(.24,.06,.06,0x8c8f96,0,y,.19),B(.1,.035,.55,0xd8dce4,0,y,.49),B(.03,.045,.5,0x9a50e0,0,y,.47),SP(.05,0x70ff40,0,y,-.09));const tp=mesh(geo('Cone',.07,.24,4),0xd8dce4,0,y,.88);tp.rotation.x=PI/2;tp.scale.z=.35;g.add(tp)}
 // Illusion orb: floats over the open hand (dyn: not baked, so illuFxTick can bob and spin it).
 if(k==18){const orb=new THREE.Group(),dyn=m=>(m.userData.dyn=1,m);orb.position.set(0,y+.34,.3);orb.userData.orb=1;
  const halo=dyn(mesh(geo('Icosahedron',.27,1),0,0,0,0,own(new THREE.MeshBasicMaterial({color:0xff9ad8,opacity:.35,transparent:true,depthWrite:false}))));
  const r1=dyn(mesh(geo('Torus',.31,.018,5,22),0,0,0,0,MB(0xe8c070))),r2=dyn(mesh(geo('Torus',.36,.012,5,22),0,0,0,0,MB(0xffd0ec)));r1.rotation.x=PI/2.4;r2.rotation.set(-PI/3,.6,0);
  orb.add(dyn(mesh(geo('Icosahedron',.17,1),0,0,0,0,MB(0xff6ab8))),dyn(mesh(geo('Octahedron',.09,0),0,.05,.06,.1,MB(0xfff2fa))),halo,r1,r2);g.add(orb)}
 // Warlock grimoire: an open book floating beside the hand (dyn: bruFxTick bobs it and flips the pages).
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
 up.add(B(.36,.34,.05,o.cloth,0,-.4,.3),B(.38,.07,.06,0xe8a030,0,-.5,.31),B(.4,.46,.05,FD,0,-.3,-.31));
 for(const[x,c]of[[-.38,0x8a6a3a],[.38,0x4a3020]])up.add(SP(.12,c,x,-.1,.2,[1,1.15,.8]),TC(.05,.07,.06,0xc9a24a,x,.03,.2,6))}
// Alchemist's satchel: a strap across the torso and a bag full of potions on the off-hand hip.
function alchemyBag(up){const LT=0x8a5a2a,DK=0x4a2e18,GD=0xc9a24a;
 const strap=pts=>{for(let i=1;i<pts.length;i++){const a=V(...pts[i-1]),d=V(...pts[i]).sub(a),l=d.length(),m=TC(.045,.045,l+.04,DK,a.x+d.x/2,a.y+d.y/2,a.z+d.z/2,5);m.quaternion.setFromUnitVectors(V(0,1,0),d.divideScalar(l));up.add(m)}};
 strap([[.36,1.12,.08],[.16,.86,.44],[-.18,.4,.35],[-.46,.02,.3]]);
 strap([[.36,1.12,.08],[.28,1.04,-.37],[-.18,.45,-.35],[-.46,.02,.08]]);
 up.add(B(.4,.36,.28,LT,-.5,-.17,.22),SP(.2,LT,-.5,-.34,.22,[1,.55,.72]),B(.43,.14,.31,DK,-.5,-.04,.23),B(.2,.09,.04,DK,-.5,-.14,.38),B(.07,.09,.03,GD,-.5,-.16,.405));
 for(const[x,h,c]of[[-.62,.13,0x50ff80],[-.5,.18,0xffe040],[-.38,.12,0xff5040]])up.add(SP(.068,c,x,h-.06,.19),TC(.028,.032,.08,c,x,h+.02,.19,6),TC(.036,.036,.045,DK,x,h+.075,.19,6))}
function fig(o){const g=new THREE.Group(),up=new THREE.Group(),hd=new THREE.Group();up.userData.bone=hd.userData.bone=1;up.position.y=.75;hd.position.y=1.3;
 const dk=c=>new THREE.Color(c).multiplyScalar(.68).getHex(),SK=o.skin,DS=dk(o.skin),PK=o.punk,LE=PK?0x1c1c20:0x4a3020,BT=PK?0x121214:0x2e2218,MT=0x8c8f96,PD=PK?0xb81e24:MT,CL=PK?0x18181b:o.cloth,BR=o.cls!=null&&CLASS_BARE[o.cls],th=o.skel?.62:o.fem?.88:1;
 g.add(blob(.7));
 const leg=x=>{const p=new THREE.Group();p.position.set(x,.72,0);p.userData.bone=1;
  p.add(TC(.17*th,.135*th,.38,SK,0,-.19,0),SP(.135*th,SK,0,-.36,.01),TC(.14*th,.155*th,.17,o.skel?SK:LE,0,-.44,0),SP(.17,o.skel?SK:BT,0,-.6,.06,[1,.72,1.35]),SP(.1,o.skel?SK:BT,0,-.64,.24,[1.1,.6,1]));return p};
 const arm=x=>{const p=new THREE.Group();p.position.set(x,.87,0);p.userData.bone=1;
  p.add(SP(.16*th,SK,0,-.04,0),TC(.15*th,.12*th,.36,SK,0,-.2,0),SP(.12*th,SK,0,-.36,0),TC(.13*th,.175*th,.25,o.skel?SK:LE,0,-.47,0),SP(.17,SK,0,-.69,.01,[1,1.05,1.05]));return p};
 const ax=o.fem?.56:.62,lL=leg(-.22),lR=leg(.22),aL=arm(-ax),wp=arm(ax);
 const arma=weapon(o.w),lanza=o.w==14?spearMount(arma):null;arma.userData.hand=1;if(lanza)up.add(lanza);else wp.add(arma);if(o.w==6||o.w==17){const c=weapon(o.w);c.userData.hand=1;aL.add(c)}
 if(o.w==4&&o.bowS)arma.children[0].scale.setScalar(o.bowS);
 up.add(TC(.47,.45,.15,LE,0,.05,0,8,[1,1,.62]),B(.42,.42,.06,CL,0,-.18,.28),B(.42,.36,.06,CL,0,-.16,-.28));
 if(o.skel){up.add(TC(.09,.11,.6,SK,0,.45,0,5),SP(.3,SK,0,.8,0,[1.05,.75,.65]));for(let r=0;r<3;r++)up.add(TC(.36-r*.03,.36-r*.03,.05,DS,0,.6+r*.13,0,8,[1,1,.6]))}
 else if(o.fem){up.add(TC(.29,.34,.5,BR?SK:CL,0,.32,0,7,[1,1,.72]),SP(.43,SK,0,.78,.04,[1,.6,.66],[.12,0,0]),TC(.45,.41,.25,o.shaman?0x7a5a3a:BR?LE:MT,0,.84,.06,8,[1,1,.68]),TC(.06,.06,.72,LE,0,.62,.02,5,[1,1,5]))}
 else{up.add(TC(.37,.42,.5,BR?SK:CL,0,.32,0,7,[1,1,.68]),SP(.52,SK,0,.8,.07,[1.05,.6,.66],[.22,0,0]),SP(.3,SK,0,1.06,-.08,[1.35,.55,1]),TC(.075,.075,1,LE,0,.62,.02,5,[1,1,4.6],[0,0,.6]))}
 up.add(hd,aL,wp);g.add(lL,lR,up);
 hd.add(SP(.27,SK,0,.05,-.02,[1,.9,1]),o.fem?TC(.19,.16,.15,SK,0,-.17,.07,6,[1,1,.85]):TC(.25,.21,.22,SK,0,-.19,.09,6,[1.05,1,.85]),TC(.09,.09,.56,DS,0,.12,.2,3,[.7,1,1],[0,0,PI/2]));
 const em=MB(o.eye);
 for(const sx of[-1,1]){const e=new THREE.Mesh(geo('Box',.1,.06,.05),em);e.position.set(sx*.11,.05,.25);hd.add(e);
  if(o.tusk){const t=mesh(geo('Cone',o.fem?.04:.06,o.fem?.16:.26,5),0xf0e8d0,sx*.15,-.1,o.fem?.24:.3);t.rotation.z=sx*.25;hd.add(t)}
  if(o.ear||o.tusk){const ea=mesh(geo('Cone',.08,o.ear?.55:.3,5),SK,sx*(o.ear?.4:.3),.08,0);ea.rotation.z=-sx*(o.ear?1.3:1.1);hd.add(ea)}
  if(o.horn){const h=mesh(geo('Cone',.1,.55,5),0xe8e0c8,sx*.28,.38,0);h.rotation.z=-sx*.5;hd.add(h)}
  if(o.pad){up.add(HS(.3,PD,sx*.64,.96,0,[1.15,1,1.1],[0,0,-sx*.35]),SP(.08,0xc9a24a,sx*.64,1.02,.27),TC(.32,.34,.07,0x5a3a20,sx*.62,.94,0,8,[1.1,1,1.05],[0,0,-sx*.35]));const sp=mesh(geo('Cone',.08,.42,5),0xe0e0e0,sx*.74,1.3,0);sp.rotation.z=-sx*.4;up.add(sp);
   if(PK){for(const z of[-.17,.17])up.add(CN(.06,.32,5,0xe0e0e0,sx*.7,1.22,z).rotateZ(-sx*.4).rotateX(z*2.2));for(let k=0;k<6;k++){const a=k/5*PI-PI/2;up.add(SP(.035,0xd8dce4,sx*(.62+Math.sin(a)*.05),.94,Math.sin(a)*.33))}}}}
 if(PK&&!o.fem){for(const[z,h]of[[.2,.26],[.11,.36],[.02,.42],[-.07,.4],[-.16,.34],[-.24,.24]]){const t=.05+.9*Math.sqrt(Math.max(0,.0729-z*z));{const m=CN(.065,h,4,0xd8202a,0,t+h*.4,z);m.scale.set(.55,1,1.3);m.rotation.x=z*2.4;hd.add(m)}}
  for(let i=-2;i<=2;i++)up.add(SP(.03,0xd8dce4,i*.09,.62+i*.05,.47))}
 else if(o.hair&&!o.fem){hd.add(TC(.06,.08,.26,0x1a1410,0,.36,-.08,5),mesh(geo('Cone',.09,.42,5),0x1a1410,0,.62,-.14))}
 if(o.fem){const hc=0x1a1410;hd.add(HS(.29,hc,0,.12,-.03,[1,.9,1.05]),SP(.1,hc,0,.12,-.3),TC(.06,.05,.45,hc,0,-.15,-.34,5),TC(.05,.04,.35,hc,0,-.5,-.36,5),I(.06,0xc9a24a,0,-.72,-.36));for(const sx of[-1,1])hd.add(I(.045,0xc9a24a,sx*.29,-.05,0))}
 if(o.shaman)shamanGear(o,up,hd);
 if(o.w==12)alchemyBag(up);
 if(o.cls!=null&&CLASS_GEAR[o.cls])CLASS_GEAR[o.cls](gearKit(o,up,hd,aL,wp,lL,lR),o,up,hd,aL);
 if(o.skel&&o.w==4)boneQuiver(up);
 const fL=joint(aL,ELBOW),fR=joint(wp,ELBOW),sL=joint(lL,KNEE),sR=joint(lR,KNEE);
 g.scale.setScalar(o.s);bake(g,'fig'+JSON.stringify({...o,s:0}));g.userData={lL,lR,wp,aL,up,hd,lanza,ax,fL,fR,sL,sR};return g}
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
