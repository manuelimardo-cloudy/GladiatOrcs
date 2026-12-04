// Class outfits: every weapon choice dresses the orc in its own gear (helmets, hoods, armor, robes, capes, trinkets)
// so each class reads differently at a glance. Coordinates are in the bone spaces built by fig(): torso (up, origin
// at the hips), head (hd), arms (aL/wp, hand at y -.69) and legs (lL/lR, foot at y -.6). +z is the front.
const _GY=V(0,1,0);
// A tapered cylinder from a to b (radius ra at a, rb at b).
function rod(par,a,b,ra,rb,c,s=6){const A=V(...a),d=V(...b).sub(A),l=d.length()||1e-3,m=TC(rb==null?ra:rb,ra,l,c,A.x+d.x/2,A.y+d.y/2,A.z+d.z/2,s);m.quaternion.setFromUnitVectors(_GY,d.divideScalar(l));par.add(m);return m}
// A bent limb (horn, antler, strap) through several points, tapering from r0 to r1.
function bend(par,pts,r0,r1,c,s){const n=pts.length-1;for(let i=0;i<n;i++)rod(par,pts[i],pts[i+1],r0+(r1-r0)*i/n,r0+(r1-r0)*(i+1)/n,c,s)}
const gGlow=(m,c)=>(m.material=MB(c),m);
const rotY=(m,a)=>(m.rotation.y=a,m);
// Shared body-fitting pieces; sizes adapt to the female build (narrower torso, thinner limbs).
function gearKit(o,up,hd,aL,wp,lL,lR){const f=!!o.fem,fo=f&&o.tusk&&!o.skel,th=f?.88:1,W=f?.9:1,Z=f?.88:1,ax=f?.56:.62,arms=[aL,wp],legs=[lL,lR];
 const K={f,th,W,Z,ax,arms,legs,
  // Chest shell over the pecs and a waist shell over the tunic.
  chest:(c,k=1)=>fo?up.add(SP(.2*k,c,-.15,.84,.2,[1,1.05,.95],[.3,0,0]),SP(.2*k,c,.15,.84,.2,[1,1.05,.95],[.3,0,0]),TC(.4*k,.37*k,.2,c,0,.82,.05,10,[1,1,.7]),TC(.34*k,.4*k,.1,c,0,.95,.05,10,[1,1,.7]),TC(.32*k,.31*k,.05,c,0,.71,.05,10,[1,1,.7])):up.add(f?SP(.52*k,c,0,.8,.05,[1,.7,.78],[.12,0,0]):SP(.55*k,c,0,.8,.08,[1.06,.62,.7],[.22,0,0])),
  waist:(c,k=1)=>up.add(fo?TC(.26*k,.37*k,.5,c,0,.32,0,10,[1,1,.74]):f?TC(.31*k,.36*k,.52,c,0,.32,0,9,[1,1,.76]):TC(.39*k,.44*k,.52,c,0,.32,0,9,[1,1,.72])),
  // Open robe skirt hanging from the belt.
  skirt:(c,len,rt=.44,rb=.6,y=.08)=>{const m=mesh(geo('Cylinder',rt*W,rb*W,len,14,1,true),c,0,y-len/2,0);m.scale.z=.82;up.add(m);return m},
  hem:(c,y,r,t=.05)=>{const m=mesh(geo('Torus',r,t,5,16),c,0,y,0);m.rotation.x=PI/2;m.scale.set(W,.82*W,1);up.add(m);return m},
  // Iron slave collar around the neck with a ring at the throat; chain: a few broken links hanging down the chest.
  slave:(c,chain)=>{up.add(TC(.25*W,.27*W,.11,c,0,1.15,.01,10,[1.05,1,.95]),TC(.276*W,.276*W,.03,0x3a3c42,0,1.12,.01,10,[1.05,1,.95]),mesh(geo('Torus',.05,.016,4,8),c,0,1.07,.27*Z));
   if(chain)[[1.01,.34],[.94,.385],[.87,.41],[.8,.425]].forEach(([y,z],i)=>up.add(TC(.045,.045,.022,c,i%2*.015,y,z*Z,6,null,[i%2?0:PI/2,0,i%2?PI/2:0])))},
  cape:(c,len=1.15,w=.42)=>up.add(TC(w*.85*W,w*1.3*W,len,c,0,1.02-len/2,-.47*Z,8,[1,1,.18],[.13,0,0])),
  collar:(c,r=.5,y=1.1,h=.2)=>up.add(TC(r*.72*W,r*W,h,c,0,y,-.03,10,[1.08,1,.86])),
  // Ring of fur/moss/bone lumps around the shoulders, leaving the chest open.
  mantle:(cols,r=.17,n=16,gap=.28)=>{for(let i=0;i<n;i++){const a=i*PI*2/n,x=Math.sin(a)*.54*W,z=Math.cos(a)*.36*Z-.05;if(z>.2&&Math.abs(x)<gap)continue;up.add(SP(r,cols[i%cols.length],x,z>0?.98:1.04,z,[1,.7,1]))}},
  hood:(c,trim,peak=.45,tilt=-1.1)=>{hd.add(HS(.34,c,0,.1,-.03,[1.04,1.08,1.1]),SP(.33,c,0,-.02,-.11,[1.04,1,1]));if(trim!=null)hd.add(TC(.352,.356,.05,trim,0,.1,-.03,12,[1.04,1,1.1]));if(peak)hd.add(CN(.15,peak,6,c,0,.3,-.3).rotateX(tilt))},
  sleeves:(c,cuff=c)=>{for(const a of arms)a.add(TC(.18*th,.2*th,.38,c,0,-.21,0,8),TC(.21*th,.28*th,.24,cuff,0,-.47,0,8))},
  bracers:(c,y=-.47,h=.26)=>{for(const a of arms)a.add(TC(.155*th,.185*th,h,c,0,y,0,8))},
  gloves:(c,k=1.12)=>{for(const a of arms)a.add(SP(.17*k,c,0,-.69,.01,[1,1.05,1.05]))},
  pants:c=>{for(const l of legs)l.add(TC(.185*th,.155*th,.4,c,0,-.19,0,8))},
  greaves:(c,knee=c)=>{for(const l of legs)l.add(TC(.15*th,.172*th,.26,c,0,-.45,0,8),SP(.1,knee,0,-.31,.12,[1,1,.8]))},
  boots:(c,k=1.08)=>{for(const l of legs)l.add(SP(.17*k,c,0,-.6,.06,[1,.72,1.35]),SP(.1*k,c,0,-.64,.24,[1.1,.6,1]),TC(.16*th,.17*th,.2,c,0,-.47,0,8))},
  // Layered plate pauldron (top plate, trim rim, two lames below) on side sx.
  pauldron:(sx,c,trim,s=1,lame=c)=>{s*=fo?.82:1;const x=sx*(ax+.04),r=[0,0,-sx*.32];
   up.add(HS(.33*s,c,x,.97,0,[1.15,1,1.15],r),TC(.345*s,.355*s,.06,trim,x,.965,0,10,[1.15,1,1.15],r),HS(.29*s,lame,sx*(ax+.11),.83,0,[1.05,.8,1.1],[0,0,-sx*.58]),HS(.25*s,c,sx*(ax+.16),.71,0,[1,.7,1.05],[0,0,-sx*.78]))}};
 K.fo=fo;return K}
// Priest outfit colours, also read by priestDyeMarks to find the clothes.
const PRIEST_DRESS={WH:0xf6f2e8,SH:0xd8d2c4,GD:0xe8c45a,GL:0xfff2b0};
// Violet dye of the empowered priest. Figures are baked with vertex colours into shared geometry, so the clothes (1) and
// the glowing bits, eyes and gems (2), are tagged before baking and each priest gets its own materials with a dye strength.
function priestDyeMarks(g,o,leather){const{WH,SH,GD,GL}=PRIEST_DRESS,cloth=new Set([WH,SH,GD,leather,new THREE.Color(leather).multiplyScalar(.6).getHex()]),glows=new Set([o.eye,GL]);
 (function walk(n){if(n.userData.hand)return;if(n.isMesh){const c=n.material.color.getHex();if(n.material.isMeshBasicMaterial){if(glows.has(c))n.userData.dye=2}else if(cloth.has(c))n.userData.dye=1}
  for(const ch of n.children)walk(ch)})(g)}
function priestDyeMat(src,u){const m=own(src.clone()),base=src.onBeforeCompile;
 m.onBeforeCompile=(s,r)=>{base.call(src,s,r);s.uniforms.prDye=u;
  s.vertexShader='attribute float dye;\nuniform float prDye;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nif(dye>.5){float l=dot(vColor.rgb,vec3(.3,.59,.11));vColor.rgb=mix(vColor.rgb,dye>1.5?vec3(.72,.25,1.):vec3(.2,.035,.34)*(.4+.9*l),prDye);}')};
 m.customProgramCacheKey=()=>'priest_dye_'+src.type;return m}
// Gives a priest figure its own dye materials; the strength lives in g.userData.dye.
function priestDyeSetup(g){const u={value:0},mats=new Map();g.traverse(m=>{if(!m.isMesh||!m.geometry.attributes.dye)return;let d=mats.get(m.material);if(!d)mats.set(m.material,d=priestDyeMat(m.material,u));m.material=d});g.userData.dye=u}
const priestDyeSet=(pl,k)=>{const u=pl.g&&pl.g.userData.dye;if(u)u.value=k};
// Class gear by class id (the id of the block in balance_orcs.js); the figure builder looks it up with CLASS_IDS[o.cls].
const CLASS_GEAR={
 // Warrior axe — berserker: horned iron helm, war paint, wolf-fur mantle, crossed harness, spiked bracers.
 axe:(K,o,up,hd)=>{const IR=0x5c5f66,BZ=0xb07a3a,FU=0x8f8678,FD=0x5a544c,LT=0x5a3820,BN=0xeee4cc,RD=0xb81e1e,Z=K.Z;
  hd.add(HS(.315,IR,0,.1,-.02,[1.03,1.05,1.1]),TC(.325,.33,.075,BZ,0,.11,-.02,12,[1.03,1,1.1]),B(.06,.24,.05,IR,0,.03,.33),
   B(.035,.12,.02,RD,.11,-.04,.215),B(.035,.12,.02,RD,-.11,-.04,.215),B(.03,.09,.02,RD,0,-.15,.3));
  for(let i=0;i<10;i++){const a=i/10*PI*2;hd.add(SP(.024,0xd8c080,Math.sin(a)*.34*1.03,.11,-.02+Math.cos(a)*.34*1.1))}
  for(const sx of[-1,1]){bend(hd,[[sx*.27,.2,-.02],[sx*.42,.29,.02],[sx*.53,.46,.07],[sx*.52,.64,.14],[sx*.45,.77,.2]],.085,.018,BN);hd.add(TC(.095,.095,.06,BZ,sx*.29,.215,-.015,8,null,[0,0,-sx*1.1]));
   bend(up,[[sx*.36,1.06,.2*Z],[sx*.12,.8,.43*Z],[-sx*.14,.55,.36*Z],[-sx*.3,.3,.3],[-sx*.4,.1,.3]],.04,.04,LT,5)}
  K.mantle([FU,FD],.18);up.add(TC(.32*K.W,.46*K.W,.85,FU,0,.58,-.45*Z,7,[1,1,.2],[.14,0,0]),TC(.1,.1,.05,IR,0,.68,.41*Z,8,null,[PI/2-.3,0,0]),SP(.045,BZ,0,.69,.44*Z),B(.2,.17,.05,BZ,0,.05,.3),SP(.05,IR,0,.05,.33));
  K.bracers(LT);[[K.arms[0],-1],[K.arms[1],1]].forEach(([a,sx])=>{a.add(TC(.17*K.th,.2*K.th,.04,IR,0,-.38,0,8),TC(.18*K.th,.21*K.th,.04,IR,0,-.57,0,8));for(const y of[-.42,-.52])a.add(CN(.03,.12,4,0xd0d0d0,sx*.2*K.th,y,0).rotateZ(-sx*PI/2))});
  for(const l of K.legs)l.add(SP(.17,FU,0,-.5,0,[1.2*K.th,.5,1.2*K.th]))},
 // Shaman mace — keeps the feathered headdress; adds bone armlets and painted anklets.
 shaman:(K)=>{const BN=0xe8dcc0,RD=0xd8402a,TQ=0x2a9ab0;
  for(const a of K.arms){for(const y of[-.38,-.56])a.add(TC(.165*K.th,.18*K.th,.05,BN,0,y,0,8));a.add(SP(.04,TQ,0,-.47,.17*K.th),B(.2*K.th,.03,.02,0xf0e8d0,0,-.15,.16*K.th))}
  for(const l of K.legs)l.add(TC(.165*K.th,.17*K.th,.06,RD,0,-.36,0,8),CN(.035,.2,4,BN,.1,-.42,.12).rotateZ(PI),CN(.035,.2,4,BN,-.1,-.42,.12).rotateZ(PI))},
 // Hunter's bow — ranger: pointed hood, capelet, leather jerkin, quiver on the back, archer's bracer.
 bow:(K,o,up,hd,aL)=>{const HG=0x5a4228,HD=0x3a2a1a,LT=0x7a5230,LD=0x4a3220,FE=0xe8e0c8,RD=0xc03028,MT=0x9a9ca4,Z=K.Z;
  K.hood(HG,HD,.5,-1.15);K.collar(HG,.52,1.08,.24);K.chest(LT,.98);K.waist(LT);
  for(const y of[.18,.3,.42])up.add(B(.13,.022,.025,LD,0,y,.31*Z));
  bend(up,[[-.34,1.08,.18*Z],[-.12,.82,.44*Z],[.16,.52,.35*Z],[.36,.2,.29]],.04,.04,LD,5);
  const q=new THREE.Group();q.position.set(.22*K.W,.64,-.54*Z);q.rotation.set(-.15,0,-.38);q.scale.setScalar(1.25);
  q.add(TC(.12,.1,.75,LT,0,0,0,8),TC(.13,.13,.05,LD,0,.36,0,8),TC(.115,.115,.05,LD,0,-.36,0,8),B(.03,.6,.02,LD,0,0,.12));
  for(let i=0;i<5;i++){const dx=(i%3-1)*.05,dz=(i<3?.03:-.04);q.add(TC(.012,.012,.3,0xc8a870,dx,.5,dz,4),B(.012,.11,.07,i%2?RD:FE,dx,.6,dz))}up.add(q);
  up.add(B(.16,.18,.12,LT,.42*K.W,-.04,.17),B(.17,.06,.13,LD,.42*K.W,.05,.17),TC(.035,.035,.2,LD,-.43*K.W,-.04,.14,6),CN(.035,.24,4,MT,-.43*K.W,-.26,.14).rotateZ(PI));
  aL.add(TC(.16*K.th,.2*K.th,.34,LT,0,-.47,0,8));for(const y of[-.36,-.47,-.58])aL.add(TC(.205*K.th*(1+(y+.58)*.3),.205*K.th,.03,LD,0,y,0,8));
  K.gloves(LD,1.06);for(const l of K.legs)l.add(TC(.16*K.th,.168*K.th,.24,0xb8a888,0,-.44,0,8),TC(.17*K.th,.17*K.th,.03,LD,0,-.38,0,8),TC(.17*K.th,.17*K.th,.03,LD,0,-.5,0,8));K.boots(LD)},
 // Druid staff — antler crown with a leaf wreath, moss mantle, leaf skirt, bark bracers, a glowing seed.
 druid:(K,o,up,hd)=>{const LV=[0x8a4a22,0xa8682e,0x6e3a1c],BK=0x6a4a2e,BD=0x4a3420,AN=0xd8c8a0,MO=0x6a5a40,GL=0xffb060,Z=K.Z;
  hd.add(TC(.29,.3,.06,BK,0,.17,-.01,10,[1.02,1,1.08]),gGlow(SP(.035,0,0,.25,.19),GL));
  for(let i=0;i<12;i++){const a=i/12*PI*2,l=I(.065,LV[i%3],Math.sin(a)*.31,.2,-.01+Math.cos(a)*.33);l.scale.set(1,.6,1.5);l.rotation.y=a;hd.add(l)}
  for(const sx of[-1,1]){bend(hd,[[sx*.17,.25,-.05],[sx*.28,.45,-.08],[sx*.36,.66,-.04],[sx*.48,.84,-.1]],.05,.018,AN);
   rod(hd,[sx*.29,.48,-.08],[sx*.2,.68,.06],.03,.012,AN);rod(hd,[sx*.37,.68,-.05],[sx*.32,.88,.05],.025,.01,AN);rod(hd,[sx*.42,.75,-.07],[sx*.62,.82,-.02],.022,.01,AN)}
  K.mantle([MO,LV[2],0x5a4a30],.16);for(let i=0;i<16;i+=2){const a=i*PI/8,x=Math.sin(a)*.6*K.W,z=Math.cos(a)*.4*Z-.05;if(z>.2&&Math.abs(x)<.3)continue;up.add(CN(.09,.3,4,LV[i%3],x,.84,z).rotateX(PI))}
  K.waist(0x5a5a34);for(let i=0;i<16;i++){const a=i*PI/8,x=Math.sin(a)*.48*K.W,z=Math.cos(a)*.38*Z;up.add(SP(.5,LV[i%3],x,-.18,z,[.15,.4,.05],[0,a,0]))}
  up.add(TC(.49,.47,.09,BD,0,.07,0,10,[1,1,.66]),TC(.1,.1,.04,BK,0,.66,.42*Z,8,null,[PI/2-.3,0,0]),gGlow(I(.055,0,0,.67,.45*Z),GL));
  bend(up,[[-.2,1.06,.2*Z],[-.08,.82,.42*Z],[0,.72,.43*Z]],.012,.012,BD,4);bend(up,[[.2,1.06,.2*Z],[.08,.82,.42*Z],[0,.72,.43*Z]],.012,.012,BD,4);
  up.add(TC(.03,.04,.1,0xf0e8d0,-.46*K.W,1.08,-.14,6),HS(.08,0xc03028,-.46*K.W,1.12,-.14,[1,.7,1]),TC(.02,.03,.07,0xf0e8d0,-.38*K.W,1.1,-.24,6),HS(.055,0xd8a030,-.38*K.W,1.13,-.24,[1,.7,1]));
  K.bracers(BK);for(const a of K.arms){for(const y of[-.4,-.54])a.add(TC(.19*K.th,.19*K.th,.03,BD,0,y,0,8));for(let j=0;j<7;j++){const t=j*1.3;a.add(SP(.04,LV[j%3],Math.sin(t)*.17*K.th,-.06-j*.05,Math.cos(t)*.17*K.th,[1,.7,1.4]))}}
  for(const l of K.legs){l.add(TC(.15*K.th,.16*K.th,.2,0x8a7a5a,0,-.44,0,8));for(let j=0;j<6;j++){const a=j*PI/3;l.add(SP(.5,LV[j%3],Math.sin(a)*.17,-.36,Math.cos(a)*.17,[.09,.18,.03],[0,a,0]))}}},
 // Claws — feral punk: keeps the mohawk and spiked pads; adds claw scars, fang necklace, wraps, knee spikes.
 claws:(K,o,up,hd)=>{const BN=0xeee4cc,WR=0xd8d0c0,BL=0x8a1a1a,DK=0x18181b,ST=0xd8dce4,Z=K.Z;
  for(let i=0;i<3;i++){const m=B(.022,.22,.02,0x5a1414,-.07-i*.05,.06,.25-i*.012);m.rotation.z=-.5;hd.add(m)}
  hd.add(B(.12,.03,.02,0x101010,.12,-.03,.22),B(.12,.03,.02,0x101010,-.12,-.03,.22));
  for(let i=-4;i<=4;i++){const a=i*.2,x=Math.sin(a)*.4*K.W,z=Math.cos(a)*.42*Z-.02,y=1.0-Math.abs(i)*.01;up.add(i%2?SP(.04,BL,x,y,z):CN(.04,.17,5,BN,x,y-.07,z).rotateZ(PI))}
  bend(up,[[-.42*K.W,1.0,.15*Z],[-.2*K.W,1.0,.38*Z],[0,1.0,.42*Z],[.2*K.W,1.0,.38*Z],[.42*K.W,1.0,.15*Z]],.02,.02,0x2a2a2e,4);
  for(let i=0;i<7;i++){const a=-.9+i*.3;up.add(TC(.035,.035,.02,0x8c8f96,Math.sin(a)*.47,-.02-Math.cos(i)*.02,Math.cos(a)*.3,6,null,[i%2?PI/2:0,a,0]))}
  K.bracers(WR,-.48,.3);for(const a of K.arms)a.add(B(.08,.05,.02,BL,0,-.43,.17*K.th),TC(.195*K.th,.195*K.th,.03,0xb8b0a0,0,-.38,0,8),TC(.2*K.th,.2*K.th,.03,0xb8b0a0,0,-.55,0,8));
  K.pants(0x2a2a35);for(const l of K.legs)l.add(SP(.11,DK,0,-.3,.13,[1,1,.8]),CN(.04,.16,4,ST,0,-.3,.24).rotateX(PI/2),TC(.19*K.th,.19*K.th,.03,0x5a1a1a,0,-.08,0,8))},
 // Guardian shield — arena slave shield-bearer: bare chest with whip scars, iron slave collar with a broken
 //     chain, cloth headband, one battered leather pauldron on the free arm, cross straps, rope belt, cloth wraps.
 guardian:(K,o,up,hd)=>{const IR=0x5c6068,RU=0x8a5a34,LT=0x5a3a20,LD=0x3e2814,WR=0xc8bca0,CL=o.cloth,Z=K.Z,W=K.W;
  hd.add(TC(.29,.3,.06,CL,0,.15,-.02,10,[1.02,1,1.08]));for(const sx of[-1,1])hd.add(SP(.5,CL,sx*.06,.06,-.33,[.07,.2,.04],[.3,0,sx*.35]));
  hd.add(B(.025,.2,.02,0x3a2418,.13,.06,.255).rotateZ(.45));
  K.slave(IR,1);
  {const x=-(K.ax+.03),r=[0,0,.35];up.add(HS(.28,LT,x,.95,0,[1.1,.9,1.1],r),TC(.29,.3,.04,LD,x,.945,0,10,[1.1,1,1.1],r),HS(.24,IR,x-.08,.82,0,[1,.7,1.05],[0,0,.6]),SP(.04,RU,x+.04,1.12,.14),SP(.04,RU,x+.06,1.1,-.14))}
  bend(up,[[-.42*W,1.02,.2*Z],[-.15,.84,.43*Z],[.15,.54,.37*Z],[.38*W,.24,.3]],.035,.035,LD,5);
  bend(up,[[-.42*W,1.02,-.2*Z],[-.15,.84,-.38*Z],[.15,.54,-.34*Z],[.38*W,.24,-.28]],.035,.035,LD,5);
  if(!K.f)for(const[x,y,z,a]of[[.16,.9,.39,.6],[.24,.82,.38,.5],[-.2,.66,.36,-.5]])up.add(B(.028,.2,.02,0x4a3220,x,y,z).rotateZ(a));
  {const rp=mesh(geo('Torus',.475,.035,4,16),0xa08a60,0,.14,0);rp.rotation.x=PI/2;rp.scale.set(1,.64,1);up.add(rp,SP(.06,0xa08a60,.12,.13,.31),SP(.5,0xa08a60,.15,.02,.31,[.05,.18,.03]))}
  K.bracers(WR,-.47,.24);for(const a of K.arms)for(const y of[-.4,-.53])a.add(TC(.19*K.th,.19*K.th,.025,LD,0,y,0,8));
  for(const l of K.legs)l.add(TC(.15*K.th,.165*K.th,.2,WR,0,-.45,0,8),TC(.168*K.th,.168*K.th,.025,LD,0,-.4,0,8),TC(.168*K.th,.168*K.th,.025,LD,0,-.5,0,8))},
 // Fire staff — pyromancer: tall crimson hood, burning brazier pauldrons, robe with gold trim, grimoire.
 fire:(K,o,up,hd)=>{const RB=0x7a1810,RD=0x4a0e0a,GD=0xd8a040,CH=0x2a2220,FL=[0xff4a10,0xff8a20,0xffd040],EM=0xff6a10,Z=K.Z;
  K.hood(RB,GD,0);hd.add(CN(.22,.62,7,RB,0,.5,-.12).rotateX(-.5),gGlow(I(.045,0,0,.3,.29),EM));
  up.add(TC(.3,.44,.26,RD,0,1.15,-.04,10,[1.1,1,.9]),TC(.305,.305,.03,GD,0,1.28,-.04,10,[1.1,1,.9]));
  for(const sx of[-1,1]){const x=sx*(K.ax+.02);up.add(HS(.27,CH,x,.96,0,[1.1,.9,1.1],[0,0,-sx*.35]),TC(.29,.3,.05,GD,x,.955,0,10,[1.1,1,1.1],[0,0,-sx*.35]));
   [[0,.06,.32,0],[-.08,-.06,.22,1],[.08,-.05,.24,1],[0,-.08,.16,2],[.02,.1,.14,2]].forEach(([dx,dz,h,c])=>up.add(CN(.07*h/.3+.02,h,5,0,x+dx-sx*.04,1.14+h/2,dz,MB(FL[c]))))}
  K.chest(RB,.97);K.waist(RB);K.skirt(RB,.58,.44,.6);K.hem(GD,-.5,.6*.96,.035);
  up.add(TC(.48,.47,.13,o.cloth,0,.08,0,10,[1,1,.66]),B(.1,.38,.03,o.cloth,.14,-.16,.34),B(.1,.3,.03,o.cloth,.26,-.13,.31));
  up.add(TC(.11,.11,.04,GD,0,.72,(K.f?.43:.47),8,null,[PI/2-.3,0,0]),gGlow(I(.07,0,0,.725,(K.f?.45:.49)),EM));
  const bk=new THREE.Group();bk.position.set(-.5*K.W,-.06,.1);bk.rotation.y=-1.2;bk.add(B(.22,.28,.09,0x5a1010,0,0,0),B(.2,.26,.095,0xe8dcc0,.012,0,0),B(.05,.05,.1,GD,-.09,.12,0),B(.05,.05,.1,GD,-.09,-.12,0),gGlow(B(.07,.07,.02,0,0,0,.05),EM));up.add(bk);
  K.sleeves(RB,RD);for(const a of K.arms)a.add(TC(.285*K.th,.285*K.th,.04,GD,0,-.59,0,8));K.gloves(CH,1.05);K.boots(CH)},
 // Alchemy potions — keeps the potion satchel; adds brass goggles, leather apron, thick gloves.
 alchemy:(K,o,up,hd)=>{const BR=0xb08a3a,LT=0x8a6040,LD=0x5a3a22,GV=0x4a2228,Z=K.Z;
  hd.add(TC(.285,.29,.05,0x3a2a1a,0,.2,-.02,10,[1.02,1,1.08]));
  for(const sx of[-1,1])hd.add(TC(.075,.075,.08,BR,sx*.1,.23,.2,8,null,[PI/2-.6,0,0]),gGlow(TC(.058,.058,.02,0,sx*.1,.255,.235,8,null,[PI/2-.6,0,0]),0x70e0c0));
  hd.add(B(.06,.03,.03,BR,0,.23,.24));
  up.add(B(.46*K.W,1.0,.04,LT,0,.05,.33*Z),B(.22,.16,.03,LD,0,-.18,.36*Z),TC(.03,.03,.18,0xd8f0ff,-.05,-.08,.36*Z,6),gGlow(TC(.025,.025,.08,0,-.05,-.13,.36*Z,6),0x50ff80),TC(.03,.03,.16,0xd8f0ff,.05,-.09,.36*Z,6),gGlow(TC(.025,.025,.07,0,.05,-.14,.36*Z,6),0xff5040));
  for(const sx of[-1,1])bend(up,[[sx*.2*K.W,.54,.33*Z],[sx*.17,.8,.43*Z],[sx*.12,1.12,.24*Z],[sx*.06,1.18,-.1]],.025,.025,LD,4);
  K.gloves(GV,1.14);for(const a of K.arms)a.add(TC(.17*K.th,.22*K.th,.18,GV,0,-.55,0,8),TC(.185*K.th,.185*K.th,.07,0x8a7a6a,0,-.12,0,8));
  K.pants(0x4a4038);K.boots(LD)},
 // Two-handed hammer — forge juggernaut: braided beard, iron headband, colossal riveted pauldrons, chain, apron.
 hammer:(K,o,up,hd)=>{const IR=0x4a4c52,ID=0x2e3034,BZ=0xa86a2a,LT=0x4a2e1a,HC=0x1a1410,Z=K.Z;
  hd.add(TC(.285,.29,.06,BZ,0,.16,-.02,10,[1.02,1,1.08]));{const s=B(.025,.26,.02,0x8a4a3a,-.11,.05,.28);s.rotation.z=.5;hd.add(s)}
  if(!K.f){hd.add(SP(.2,HC,0,-.3,.18,[1.15,.8,.8]));bend(hd,[[0,-.4,.24],[0,-.55,.22],[0,-.7,.17]],.07,.04,HC);hd.add(TC(.075,.075,.05,BZ,0,-.5,.23,8),TC(.06,.06,.05,BZ,0,-.63,.2,8))}
  else hd.add(B(.04,.12,.02,0xd8a030,.11,-.04,.215),B(.04,.12,.02,0xd8a030,-.11,-.04,.215));
  K.chest(IR,1.02);for(const sx of[-1,1]){const x=sx*(K.ax+.06),r=[0,0,-sx*.3];up.add(HS(.38,IR,x,1.0,0,[1.1,.85,1.15],r),TC(.39,.4,.08,BZ,x,.99,0,10,[1.1,1,1.15],r),HS(.32,ID,sx*(K.ax+.14),.82,0,[1,.7,1.1],[0,0,-sx*.6]),SP(.08,BZ,x+sx*.04,1.3,0));
   for(let i=0;i<6;i++){const a=i/6*PI*2;up.add(SP(.03,0xd8a050,x+Math.sin(a)*.3,1.02-sx*Math.sin(a)*.1,Math.cos(a)*.42))}}
  const ch=[[.5,1.05,.25*Z],[.25,.86,.46*Z],[0,.66,.44*Z],[-.25,.45,.36*Z],[-.42,.22,.3]];for(let i=0;i<4;i++)for(let j=0;j<4;j++){const t=j/4,a=ch[i],b=ch[i+1];up.add(TC(.05,.05,.025,0x8a8c92,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,6,null,[(i*4+j)%2?PI/2:0,0,(i*4+j)%2?0:PI/2]))}
  up.add(TC(.49,.47,.2,LT,0,.06,0,10,[1,1,.64]),B(.22,.2,.06,BZ,0,.06,.31),B(.1,.1,.065,ID,0,.06,.32),B(.5*K.W,.55,.05,LT,0,-.25,.31));for(const sx of[-1,1])for(const y of[-.12,-.38])up.add(SP(.03,0x8a8c92,sx*.17,y,.34));
  K.pants(0x3a3028);K.bracers(ID,-.45,.32);K.gloves(IR,1.24);for(const a of K.arms)for(let j=-1;j<=1;j++)a.add(SP(.035,BZ,j*.08,-.72,.19));
  K.boots(ID,1.16);for(const l of K.legs)l.add(HS(.11,BZ,0,-.62,.27,[1.1,.8,1]))},
 // Two-handed spear — slave hoplite: bare chest, iron slave collar, bronze headband with a red-dyed crest of hair,
 //     a single bronze shoulder guard and laminated arm guard on the lead arm, leather pteruges, one bronze greave.
 spear:(K,o,up,hd)=>{const BZ=0xc08a3a,BD=0x8a5a24,RD=0xa81c1c,LT=0x6a4424,LD=0x4a2e18,WR=0xc8bca0,Z=K.Z,W=K.W;
  hd.add(TC(.29,.3,.07,BZ,0,.15,-.02,10,[1.02,1,1.08]),SP(.035,BD,0,.16,.29),ARC(.33,.07,.55,2.05,RD,0,.06,-.04,null,[0,0,PI/2]),ARC(.335,.04,.55,2.05,0x5a0e0e,0,.06,-.04,[1,.5,1],[0,0,PI/2]));
  K.slave(0x5c6068,0);
  {const x=-(K.ax+.02);up.add(HS(.27,BZ,x,.97,0,[1.12,.85,1.1],[0,0,.4]),TC(.28,.29,.04,BD,x,.965,0,10,[1.12,1,1.1],[0,0,.4]),SP(.04,BD,x,1.18,0))}
  bend(up,[[-.42*W,1.02,.2*Z],[-.12,.84,.43*Z],[.2,.5,.36*Z],[.4*W,.2,.28]],.035,.035,LD,5);
  K.arms[0].add(TC(.165*K.th,.15*K.th,.26,LT,0,-.2,0,8));for(const y of[-.1,-.18,-.26])K.arms[0].add(TC(.17*K.th,.17*K.th,.035,BZ,0,y,0,8));
  K.arms[0].add(TC(.15*K.th,.19*K.th,.26,LT,0,-.47,0,8),TC(.2*K.th,.2*K.th,.035,BZ,0,-.4,0,8),TC(.2*K.th,.2*K.th,.035,BZ,0,-.55,0,8));
  K.arms[1].add(TC(.165*K.th,.165*K.th,.06,RD,0,-.12,0,8),SP(.5,RD,.14*K.th,-.2,.06,[.05,.16,.04],[0,0,-.3]));K.bracers(WR,-.48,.22);
  up.add(TC(.48,.46,.08,BD,0,.08,0,10,[1,1,.64]));
  for(let i=0;i<16;i++){const a=i*PI/8,x=Math.sin(a)*.45*W,z=Math.cos(a)*.34*Z;up.add(rotY(B(.1,.3,.03,i%2?LT:0x7a5030,x,-.11,z),a),rotY(B(.1,.04,.035,BZ,x,-.25,z),a))}
  K.legs[0].add(TC(.15*K.th,.172*K.th,.26,BZ,0,-.45,0,8),SP(.1,BD,0,-.31,.12,[1,1,.8]));
  K.legs[1].add(TC(.15*K.th,.165*K.th,.2,WR,0,-.45,0,8),TC(.168*K.th,.168*K.th,.025,LD,0,-.4,0,8),TC(.168*K.th,.168*K.th,.025,LD,0,-.5,0,8))},
 // Ice staff — frost mage: fur-trimmed hood with an ice crown, glowing crystal pauldrons, frost beard.
 ice:(K,o,up,hd)=>{const RB=0x3a6aa8,RL=0x5a8ac8,FUR=0xeef4fa,FG=0xc8d4e0,IC=0xb8f0ff,IL=0x9ad8f0,SV=0xc8d4e0,Z=K.Z;
  K.hood(RB,null,.4,-1.2);hd.add(TC(.36,.365,.09,FUR,0,.1,-.03,12,[1.04,1,1.1]));
  for(let j=-2;j<=2;j++)hd.add(CN(.045,.24-Math.abs(j)*.05,4,0,j*.08,.43-Math.abs(j)*.04,.17-Math.abs(j)*.02,MB(j%2?0xe8fcff:IC)).rotateZ(-j*.28));
  if(!K.f)for(let j=-2;j<=2;j++)hd.add(CN(.055,.24-Math.abs(j)*.04,4,j%2?FG:FUR,j*.075,-.4,.24-Math.abs(j)*.03).rotateX(PI));
  K.mantle([FUR,FG],.17);
  for(const sx of[-1,1]){const x=sx*(K.ax+.02);up.add(HS(.25,SV,x,.95,0,[1.1,.85,1.1],[0,0,-sx*.35]));
   [[0,0,.38,-.25,0],[.08,.1,.26,-.6,1],[-.06,-.1,.28,-.1,1],[.12,-.06,.2,-.9,0],[-.1,.1,.2,.2,2]].forEach(([dx,dz,h,tz,c])=>{const m=CN(.06+h*.12,h,4,c==2?IL:0,x+sx*dx,1.12+h*.35,dz,c==2?undefined:MB(c?0xe8fcff:IC));m.rotation.z=sx*tz;up.add(m)})}
  K.chest(RB,.97);K.waist(RB);K.skirt(RB,.6,.44,.62);K.hem(FUR,-.52,.62*.96,.06);
  up.add(TC(.48,.47,.1,SV,0,.08,0,10,[1,1,.66]),B(.12,.8,.03,RL,0,-.12,.34*Z),gGlow(I(.07,0,0,.72,(K.f?.45:.49)),IC),TC(.11,.11,.04,SV,0,.72,(K.f?.43:.47),6,null,[PI/2-.3,0,0]));
  for(let i=0;i<3;i++)up.add(gGlow(rotY(B(.02,.18,.02,0,0,.08,.33),0),IC).rotateZ(i*PI/3));
  K.sleeves(RB,RB);for(const a of K.arms)a.add(SP(.5,FUR,0,-.6,0,[.3*K.th,.08,.3*K.th]));K.gloves(0x2a3a5a,1.05);
  K.boots(0x2a3a5a);for(const l of K.legs)l.add(SP(.5,FUR,0,-.37,0,[.4*K.th,.1,.4*K.th]))},
 // Necromancer staff — necromancer: dark hood with green eyes, skull pauldrons, ribcage plate, bone spine collar.
 necro:(K,o,up,hd)=>{const RB=0x2a2232,RD=0x1a1420,BN=0xe8dcc0,BD=0xb8a888,GR=0x60ff90,PU=0x5a3a7a,Z=K.Z;
  K.hood(RB,PU,.55,-1.35);for(const sx of[-1,1])hd.add(gGlow(B(.105,.065,.02,0,sx*.11,.05,.28),GR));
  hd.add(SP(.06,BN,0,.36,.25,[1,.9,.8]),B(.07,.03,.03,BN,0,.31,.27),SP(.016,0x100810,.022,.37,.3),SP(.016,0x100810,-.022,.37,.3));
  for(const sx of[-1,1]){const x=sx*(K.ax+.03);up.add(HS(.27,RD,x,.95,0,[1.1,.85,1.1],[0,0,-sx*.35]));
   const s=new THREE.Group();s.position.set(x,1.12,.02);s.rotation.set(-.2,sx*.7,-sx*.3);
   s.add(SP(.16,BN,0,0,0,[1,.95,1.08]),B(.15,.07,.11,BD,0,-.13,.05),SP(.045,0x100810,.06,.01,.14),SP(.045,0x100810,-.06,.01,.14),gGlow(SP(.018,0,.06,.01,.17),GR),gGlow(SP(.018,0,-.06,.01,.17),GR),CN(.025,.05,3,0x100810,0,-.05,.16).rotateX(PI));
   for(let i=-1;i<=1;i++)s.add(B(.025,.03,.02,BN,i*.04,-.1,.12));up.add(s)}
  K.chest(RB,.97);K.waist(RB);K.skirt(RB,.52,.44,.6);
  for(let i=0;i<16;i++){const a=i*PI/8;up.add(CN(.08,.2,4,RB,Math.sin(a)*.58*K.W,-.52,Math.cos(a)*.58*.82*K.W).rotateX(PI))}
  const zs=K.f?[.43,.43,.37]:[.46,.46,.41],ys=K.f?[.86,.76,.66]:[.88,.76,.64];
  up.add(B(.05,.42,.04,BN,0,.74,(K.f?.42:.45)));ys.forEach((y,i)=>{const z=zs[i];for(const sx of[-1,1])bend(up,[[0,y,z+.01],[sx*.15,y-.03,z*.96],[sx*.28,y-.09,z*.84]],.026,.02,BN,5)});
  for(let j=-2;j<=2;j++)up.add(CN(.05,.36-Math.abs(j)*.06,4,BD,j*.12,1.3-Math.abs(j)*.04,-.3).rotateX(-.3));for(let i=0;i<4;i++)up.add(SP(.065,BN,0,1.18-i*.14,-.36-i*.01,[1.2,.7,1]));
  up.add(TC(.48,.47,.09,PU,0,.08,0,10,[1,1,.66]));for(const[x,z]of[[.18,.32],[.3,.27]])up.add(TC(.008,.008,.12,0x3a2a1a,x,-.02,z,4),SP(.055,BN,x,-.1,z+.02,[1,.95,1]),SP(.016,0x100810,x-.02,-.09,z+.07),SP(.016,0x100810,x+.02,-.09,z+.07));
  {const l=new THREE.Group();l.position.set(-.48*K.W,-.12,.12);l.add(TC(.05,.07,.04,0x2a2a2e,0,.13,0,6),TC(.07,.07,.04,0x2a2a2e,0,-.08,0,6),gGlow(SP(.055,0,0,.03,0),GR));for(const a of[0,PI/2,PI,PI*1.5])l.add(B(.015,.2,.015,0x2a2a2e,Math.sin(a)*.065,.03,Math.cos(a)*.065));up.add(l)}
  K.sleeves(RB,RD);K.gloves(0x3a3040,1.05);for(const a of K.arms)for(let i=0;i<5;i++){const t=i/5*PI*2;a.add(CN(.04,.12,3,RD,Math.sin(t)*.26*K.th,-.62,Math.cos(t)*.26*K.th).rotateX(PI))}
  K.boots(RD)},
 // Dual daggers — assassin: deep hood and face mask, leather vest, crossed straps with throwing blades, wrapped limbs.
 daggers:(K,o,up,hd)=>{const HG=0x24202e,LT=0x4a3424,LD=0x2a1c14,ST=0xd8dce4,PU=0x6a3a9a,Z=K.Z;
  K.hood(HG,PU,.3,-1.3);hd.add(B(.4,.17,.13,HG,0,-.11,.265),B(.3,.08,.11,HG,0,-.21,.255));
  K.collar(HG,.48,1.1,.18);K.chest(LT,.97);K.waist(LD);up.add(TC(.48,.47,.09,PU,0,.08,0,10,[1,1,.66]));
  for(const sx of[-1,1]){bend(up,[[sx*.36,1.06,.2*Z],[sx*.12,.82,.44*Z],[-sx*.12,.58,.38*Z],[-sx*.32,.24,.3]],.032,.032,LD,5);
   up.add(CN(.03,.16,4,ST,sx*.13,.72,.46*Z).rotateZ(PI),TC(.018,.018,.08,LD,sx*.13,.84,.46*Z,5))}
  K.cape(HG,.8,.34);K.bracers(LD,-.47,.3);for(const a of K.arms)for(const y of[-.4,-.54])a.add(TC(.19*K.th,.19*K.th,.025,PU,0,y,0,8));
  K.gloves(HG,1.05);K.pants(HG);K.boots(LD)},
 // Illusion orb — illusionist: soft rose robes with plum lining and thin gold trim, peaked hood with a gem,
 //     short mantle and cape, wide sleeves and a long sash. Muted pinks, nothing neon.
 illusion:(K,o,up,hd)=>{const RB=0x9a6e80,RL=0xbc929e,PL=0x57394c,GD=0xd8b070,GM=0xff9ad8,Z=K.Z,W=K.W;
  K.hood(RB,GD,.5,-1.25);hd.add(gGlow(I(.065,0,0,.34,.3),GM),SP(.04,GD,0,.27,.31));
  K.collar(PL,.54,1.1,.2);K.mantle([RL,RB],.14,14,.32);K.cape(PL,1.15,.42);
  K.chest(RB,.97);K.waist(RB);K.skirt(RB,.62,.44,.64);K.hem(GD,-.53,.64*.96,.035);K.hem(PL,-.45,.6*.96,.045);
  up.add(TC(.48,.47,.12,PL,0,.08,0,10,[1,1,.66]),TC(.485,.485,.03,GD,0,.08,0,10,[1,1,.66]),B(.18,.74,.03,RL,0,-.22,.36*Z),B(.2,.05,.035,GD,0,-.58,.36*Z));
  up.add(gGlow(I(.085,0,0,.74,(K.f?.46:.5)),GM),TC(.12,.12,.035,GD,0,.74,(K.f?.43:.47),8,null,[PI/2-.3,0,0]));
  for(const sx of[-1,1])bend(up,[[sx*.34*W,1.06,.22*Z],[sx*.16,.9,.44*Z],[0,.76,.45*Z]],.022,.022,GD,5);
  K.sleeves(RB,RL);for(const a of K.arms)a.add(TC(.285*K.th,.285*K.th,.035,GD,0,-.59,0,8));
  K.gloves(PL,1.05);K.pants(PL);K.boots(PL)},
 // Warlock book — warlock: barely dressed (bare chest, very dark violet loincloth, collar and wraps), with tattoos
 //     on face and skin. The tattoo meshes are tagged userData.tat (dyn: not baked) so wlkFxTick can light them up.
 warlock:(K,o,up,hd,aL)=>{const VI=0x1e0a30,VL=0x34144e,GD=0x6a5a80,Z=K.Z,W=K.W,f=K.f;
  const tat=m=>(m.userData.dyn=1,m.userData.tat=1,m.material=MB(0x6a1038),m),line=(par,w,h,x,y,z,rz=0,rx=0)=>{const m=tat(B(w,h,.016,0,x,y,z));m.rotation.set(rx,0,rz);par.add(m)};
  // Face: forehead sigil, tear lines under the eyes and cheek hooks.
  line(hd,.022,.1,0,.2,.245);line(hd,.075,.02,0,.215,.248);line(hd,.05,.018,0,.17,.255,.8);
  for(const sx of[-1,1]){line(hd,.02,.13,sx*.11,-.05,.258);line(hd,.018,.09,sx*.19,-.03,.222,sx*.6);line(hd,.06,.018,sx*.16,.13,.252,sx*.4);line(hd,.016,.06,sx*.06,-.17,f?.26:.34,-sx*.3)}
  // Chest and belly.
  const cz=f?.34:.43,bz=f?.245:.3;
  for(const sx of[-1,1]){line(up,.028,.2,sx*.14*W,.82,cz,sx*.7,.2);line(up,.026,.13,sx*.27*W,.76,cz-.04,-sx*.9,.2);line(up,.022,.22,sx*.12*W,.34,bz,-sx*.28);line(up,.1,.022,sx*.15*W,.24,bz,sx*.5)}
  line(up,.03,.2,0,.5,bz+.03);line(up,.11,.024,0,.55,bz+.035);
  up.add(tat(mesh(geo('Octahedron',.06,0),0,0,.72,cz+.03)));
  // Back, arms and thighs.
  line(up,.03,.5,0,.62,-.34*Z);for(const sx of[-1,1])line(up,.026,.22,sx*.15,.72,-.33*Z,sx*.8);
  for(const a of K.arms){for(const y of[-.17,-.28])a.add(tat(TC(.15*K.th-(y+.17)*-.05,.15*K.th-(y+.17)*-.05,.022,0,0,y,0,8)));line(a,.022,.14,0,-.5,.17*K.th);line(a,.07,.018,0,-.55,.172*K.th,.5)}
  for(const l of K.legs){l.add(tat(TC(.168*K.th,.168*K.th,.022,0,0,-.16,0,8)));line(l,.02,.14,0,-.25,.155*K.th)}
  // Very little clothing: choker, hip cord, long narrow loincloth, wrist and ankle wraps.
  up.add(TC(.25*W,.27*W,.08,VI,0,1.15,.01,10,[1.05,1,.95]),SP(.055,0xc01028,0,1.1,.27*Z));
  up.add(TC(.47*W,.46*W,.12,VI,0,.08,0,10,[1,1,.66]),TC(.475*W,.475*W,.028,GD,0,.13,0,10,[1,1,.66]),SP(.07,0xe8dcc0,0,.07,.33*Z,[1,.9,.7]));
  up.add(B(.3,.66,.04,VI,0,-.3,.33),B(.34,.07,.045,VL,0,-.6,.332),B(.4,.55,.04,VI,0,-.24,-.32));
  for(const sx of[-1,1])up.add(B(.1,.34,.18,VL,sx*.4*W,-.13,.02).rotateZ(sx*.12));
  up.add(TC(.19*W,.19*W,.07,VL,-.6*W,.97,0,8,null,[0,0,.5]),CN(.045,.22,5,0xc8b8d8,-.66*W,1.13,0).rotateZ(.45));
  K.bracers(VI,-.52,.16);for(const a of K.arms)a.add(TC(.19*K.th,.19*K.th,.025,VL,0,-.46,0,8));
  for(const l of K.legs)l.add(TC(.162*K.th,.17*K.th,.12,VI,0,-.5,0,8))},
 // Windblade Master — barely dressed swordmaster: pointed helmet swept far back, side fins, one light shoulder
 //     guard, sash, flying scarf and wraps.
 windblade:(K,o,up,hd)=>{const ST=0xb8d4d0,DK=0x2a3445,TE=0x8ab4d8,PA=0xe8fff6,Z=K.Z,W=K.W;
  // Helmet: close cap, a long blade-like crest and two fins raking backwards.
  hd.add(HS(.31,ST,0,.09,-.03,[1.02,1,1.08]),TC(.318,.322,.05,DK,0,.11,-.03,12,[1.02,1,1.08]),CN(.07,.2,4,PA,0,.2,.28).rotateX(PI/2+.5));
  bend(hd,[[0,.32,.06],[0,.43,-.22],[0,.45,-.55],[0,.4,-.92]],.12,.012,ST,4);
  bend(hd,[[0,.4,.0],[0,.5,-.24],[0,.52,-.5]],.045,.008,TE,4);
  for(const sx of[-1,1]){bend(hd,[[sx*.27,.13,.04],[sx*.33,.22,-.25],[sx*.36,.34,-.66]],.085,.008,ST,4);bend(hd,[[sx*.28,.04,-.04],[sx*.34,.07,-.3],[sx*.37,.12,-.55]],.05,.006,PA,4);
   hd.add(B(.05,.2,.07,ST,sx*.25,-.04,.13))}
  // Scarf streaming behind.
  up.add(TC(.26*W,.29*W,.12,TE,0,1.13,.0,10,[1.05,1,.95]));
  for(const[sx,len]of[[-.1,.7],[.12,.5]])bend(up,[[sx,1.14,-.22],[sx*1.8,1.1,-.5],[sx*2.6,1.18,-.5-len]],.07,.02,TE,4);
  // One shoulder guard with its strap; the rest of the torso stays bare.
  K.pauldron(-1,ST,TE,.78,DK);bend(up,[[-.42*W,1.04,.18*Z],[-.1,.82,.44*Z],[.2,.55,.36*Z],[.38*W,.18,.24*Z]],.035,.035,DK,5);
  up.add(TC(.48,.47,.14,TE,0,.08,0,10,[1,1,.66]),TC(.485,.485,.035,PA,0,.1,0,10,[1,1,.66]),B(.17,.55,.04,TE,.14,-.24,.34*Z),B(.14,.38,.04,PA,-.12,-.16,.335*Z));
  K.bracers(DK,-.48,.22);for(const a of K.arms)for(const y of[-.4,-.57])a.add(TC(.19*K.th,.19*K.th,.025,TE,0,y,0,8));
  for(const l of K.legs)l.add(TC(.162*K.th,.17*K.th,.2,DK,0,-.46,0,8),TC(.175*K.th,.175*K.th,.025,TE,0,-.37,0,8));
  K.boots(DK,1.02)},
 // Bard — medieval street war musician: worn beret with a feather, patched green and orange motley, a small drum
 //     at the hip and a backpack bristling with instruments.
 bard:(K,o,up,hd)=>{const GN=0x3f7a32,GD2=0x27501f,OR=0xd86a1a,OD=0x9a4410,LT=0x6a4422,LD=0x3e2712,CR=0xe8dcbc,BR2=0xb8903a,WD=0xa86a30,Z=K.Z,W=K.W;
  // Beret: slouched to one side, with a patch, a worn band and an orange feather.
  hd.add(HS(.34,GN,.04,.19,-.04,[1.2,.62,1.16],[-.12,0,-.24]),TC(.3,.31,.06,GD2,0,.19,-.02,14,[1.04,1,1.06],[-.1,0,-.08]),SP(.05,OD,.14,.42,-.08),B(.13,.02,.11,OD,-.13,.34,.1).rotateX(.4).rotateZ(.2),B(.09,.02,.08,LT,.2,.3,-.2));
  bend(hd,[[.28,.24,.05],[.4,.42,-.1],[.44,.58,-.32],[.4,.62,-.55]],.05,.008,OR,5);bend(hd,[[.3,.26,.04],[.45,.36,-.14],[.52,.44,-.34]],.032,.006,CR,4);
  // Motley doublet: one half green, one half orange, laced down the middle, with patches and a scalloped hem.
  K.chest(GN,1.02);K.waist(GD2,1.03);
  up.add(B(.27,.62,.05,GN,-.145,.55,.4*Z),B(.27,.62,.05,OR,.145,.55,.4*Z),B(.14,.14,.02,OD,.2,.4,.435*Z).rotateZ(.2),B(.11,.11,.02,GD2,-.22,.68,.435*Z).rotateZ(-.3));
  for(let i=0;i<4;i++)up.add(B(.1,.018,.02,CR,0,.34+i*.14,.44*Z).rotateZ(i%2?.5:-.5));
  K.collar(CR,.42,1.1,.1);up.add(TC(.47*W,.47*W,.11,LD,0,.1,0,12,[1,1,.7]),B(.13,.12,.04,BR2,0,.1,.34*Z),SP(.12,LT,.34*W,-.02,.24,[1,1.15,.7]));
  for(let i=0;i<10;i++){const a=i/10*PI*2;up.add(CN(.1,.24,4,i%2?OR:GN,Math.sin(a)*.45*W,-.08,Math.cos(a)*.32).rotateX(PI))}
  // Puffed sleeves, leather cuffs, mismatched hose and soft curled boots.
  K.arms.forEach((a,i)=>a.add(SP(.21*K.th,i?OR:GN,0,-.1,0,[1,1.15,1]),TC(.17*K.th,.15*K.th,.14,i?GN:OR,0,-.29,0,8)));K.bracers(LT,-.5,.2);
  K.legs.forEach((l,i)=>l.add(TC(.188*K.th,.158*K.th,.4,i?GN:OR,0,-.19,0,8),TC(.168*K.th,.168*K.th,.035,CR,0,-.36,0,8)));K.boots(LT,1.06);
  for(const l of K.legs)bend(l,[[0,-.64,.24],[0,-.62,.37],[0,-.54,.4]],.06,.015,LT,5);
  // Small side drum hanging from a diagonal strap: wooden shell, cream skins, rope tension.
  const dx=-.6*W,dy=.02,dz=.12;
  up.add(TC(.23,.23,.3,OD,dx,dy,dz,14),TC(.245,.245,.045,CR,dx,dy+.165,dz,14),TC(.245,.245,.045,CR,dx,dy-.165,dz,14),TC(.255,.255,.022,LD,dx,dy+.14,dz,14),TC(.255,.255,.022,LD,dx,dy-.14,dz,14));
  for(let i=0;i<10;i++){const a=i/10*PI*2;up.add(B(.018,.3,.018,CR,dx+Math.sin(a)*.24,dy,dz+Math.cos(a)*.24).rotateZ(i%2?.35:-.35))}
  bend(up,[[dx,.2,.18],[-.28,.45,.42*Z],[.1,.75,.45*Z],[.42*W,1.08,.1]],.035,.035,LD,5);
  guitarStrap(up,Z);
  // Backpack: leather bag with a bedroll, pan pipes, a lute neck, a war horn and a tambourine.
  up.add(B(.62,.6,.28,LT,0,.62,-.52),B(.64,.2,.3,LD,0,.86,-.52),B(.09,.62,.02,LD,-.18,.62,-.67),B(.09,.62,.02,LD,.18,.62,-.67),B(.08,.08,.03,BR2,-.18,.76,-.685),B(.08,.08,.03,BR2,.18,.76,-.685),TC(.13,.13,.72,GN,0,1.05,-.52,10,null,[0,0,PI/2]),TC(.137,.137,.06,OR,-.22,1.05,-.52,10,null,[0,0,PI/2]),TC(.137,.137,.06,OR,.22,1.05,-.52,10,null,[0,0,PI/2]));
  for(let i=0;i<4;i++)rod(up,[-.34-i*.055,.62,-.58],[-.36-i*.065,1.4-i*.09,-.62],.026,.026,i%2?WD:CR,6);
  rod(up,[.1,.7,-.6],[.42,1.5,-.64],.036,.03,LD,6);up.add(B(.14,.17,.06,WD,.45,1.57,-.645).rotateZ(-.38));for(const s of[-1,1])for(const k of[0,1])up.add(SP(.026,CR,.45+s*.09+k*.025,1.54+k*.07-s*.035,-.645));
  bend(up,[[-.08,.42,-.7],[.2,.34,-.74],[.44,.46,-.7],[.54,.66,-.64]],.035,.1,BR2,8);up.add(mesh(geo('Torus',.105,.022,5,14),CR,.55,.69,-.63).rotateX(PI/2-.3));
  up.add(mesh(geo('Torus',.17,.04,5,16),WD,-.1,.52,-.71));for(let i=0;i<6;i++){const a=i/6*PI*2;up.add(SP(.032,BR2,-.1+Math.cos(a)*.17,.52+Math.sin(a)*.17,-.75,[1,1,.5]))}},
 // Priest — barely covered in white: a low priest cap, a short collar mantle, gold-trimmed stole and loincloth
 //     panels, arm and ankle bands; barefoot (see ORC_BAREFOOT).
 priest:(K,o,up,hd)=>{const{WH,SH,GD,GL}=PRIEST_DRESS,Z=K.Z,W=K.W;
  // Cap: a low two-pointed mitre with a gold band and a small shining cross.
  hd.add(TC(.3,.315,.1,WH,0,.2,-.02,14,[1.02,1,1.05]),TC(.322,.326,.035,GD,0,.165,-.02,14,[1.02,1,1.05]),TC(.13,.29,.2,WH,0,.34,-.02,4,[1,1,.62]),TC(.04,.14,.12,SH,0,.49,-.02,4,[1,1,.6]));
  hd.add(B(.035,.17,.02,GD,0,.31,.205).rotateX(-.45),B(.1,.032,.02,GD,0,.33,.2).rotateX(-.45),gGlow(I(.026,0,0,.33,.225),GL));
  for(const sx of[-1,1])hd.add(B(.07,.34,.025,WH,sx*.27,-.04,-.12).rotateZ(sx*.12),B(.072,.04,.03,GD,sx*.29,-.2,-.12).rotateZ(sx*.12));
  // Collar and a narrow stole running down the bare chest.
  K.collar(WH,.4,1.11,.09);up.add(TC(.3*W,.3*W,.025,GD,0,1.07,-.02,12,[1.1,1,.9]),gGlow(I(.05,0,0,.95,.43*Z),GL));
  for(const sx of[-1,1]){bend(up,[[sx*.22*W,1.08,.2*Z],[sx*.19,.84,.43*Z],[sx*.15,.5,.37*Z],[sx*.13,.14,.34*Z]],.05,.045,WH,4);up.add(B(.1,.05,.03,GD,sx*.13,.2,.375*Z))}
  // Sash, front and back panels.
  up.add(TC(.47*W,.46*W,.13,WH,0,.08,0,10,[1,1,.68]),TC(.478*W,.478*W,.03,GD,0,.13,0,10,[1,1,.68]),SP(.07,GD,0,.08,.33*Z,[1,1,.6]));
  up.add(B(.32,.7,.04,WH,0,-.31,.34),B(.34,.05,.046,GD,0,-.63,.342),B(.05,.52,.046,GD,0,-.27,.344),B(.46,.62,.04,WH,0,-.28,-.32),B(.48,.05,.046,GD,0,-.57,-.322));
  // One light cape strip, gold arm bands, wrist wraps and ankle rings.
  K.cape(WH,.95,.3);
  for(const a of K.arms)a.add(TC(.172*K.th,.172*K.th,.045,GD,0,-.17,0,8),TC(.158*K.th,.182*K.th,.16,WH,0,-.55,0,8),TC(.188*K.th,.188*K.th,.025,GD,0,-.48,0,8));
  for(const l of K.legs)l.add(TC(.112*K.th,.112*K.th,.035,GD,0,-.55,0,8))},
 // Mud Cultist — barefoot and bare headed: only a tiny loincloth; the mud on the body comes from mudCoat.
 mud:(K,o,up)=>{const CD=0x24180e,CM=0x3a2818,W=K.W;
  // Cord on the hips and two short flaps.
  up.add(TC(.345*W,.35*W,.05,CD,0,.04,0,12,[1.06,1,.8]),B(.24,.24,.04,CM,0,-.1,.27),B(.24,.2,.04,CM,0,-.08,-.26),SP(.05,CD,0,.04,.28,[1.2,.9,.6]))}};
// Mud on a figure, from o.mud = 0..MUD.coat.steps: patches climb from the feet to the head and wet clumps stick to the
// body; at the last step everything is covered. Weapons, glowing eyes and tusks stay clean. The stain itself is painted
// per vertex while baking (see mudTint).
const MUD_SKIN=[0x6a4628,0x4a301c,0x8a6038],MUD_TOP=2.4,MUD_EDGE=.08;
const mudHeight=y=>Math.max(0,Math.min(1,y/MUD_TOP));
function mudCoat(g,o,{up,hd,legs,arms}){const L=(o.mud|0)/MUD.coat.steps,keep=new Set([TUSK,0xd8ccaa]),at=new THREE.Vector3();
 g.updateMatrixWorld(true);
 (function walk(n,base){if(n.userData.hand)return;if(n.userData.bone)base=n.getWorldPosition(at).y;
  if(n.isMesh&&!n.material.isMeshBasicMaterial&&!keep.has(n.material.color.getHex())){const k=Math.abs(Math.sin(n.position.x*37+n.position.y*53+n.position.z*71));
   n.userData.mudMix=.8+k*.15;n.userData.mudBase=base;n.userData.mudL=L}
  for(const ch of n.children)walk(ch,base)})(g,0);
 // A clump shows once the mud reaches its height; those flagged "first" are there from the start.
 const clump=(p,i,r,x,y,z,sc,first)=>{if(first||L>=.1+.85*mudHeight(p.getWorldPosition(at).y+y))p.add(oball(r,MUD_SKIN[i%3],x,y,z,sc))};
 // Torso, shoulders and belly.
 [[.12,-.4,1.03,.05,[1.2,.6,1],1],[.1,.42,1,-.08,[1.2,.7,1]],[.09,.22,.86,.3,[1.2,1,.35]],[.07,-.3,.72,.28,[1,1.3,.4]],[.08,-.1,.4,.23,[1.3,.9,.35],1],[.06,.16,.2,.23,[1,1.5,.35]],[.13,.1,.84,-.3,[1.3,1,.4]],[.1,-.22,.55,-.24,[1,1.4,.4]]]
  .forEach(([r,x,y,z,sc,first],i)=>clump(up,i,r,x,y,z,sc,first));
 // Crown of the head and drips down the brow and jaw.
 clump(hd,1,.2,0,.27,-.07,[1.15,.55,1.1]);clump(hd,0,.09,-.13,.3,.08,[1,.6,1]);clump(hd,2,.06,.17,.26,.12,[1,.8,.8]);clump(hd,0,.035,.12,.19,.24,[.8,1.8,.5]);clump(hd,1,.05,-.2,-.09,.17,[1,1.2,.5]);
 arms.forEach((a,s)=>{clump(a,s,.1,0,-.05,.13,[1.1,1,.6]);clump(a,s+1,.08,s?.1:-.1,-.45,.08,[.8,1.5,.8])});
 legs.forEach((l,s)=>{clump(l,s+2,.09,0,-.2,.18,[1,1.3,.5]);clump(l,s,.1,0,-.48,.06,[1,1.2,.8]);clump(l,s+1,.14,0,-.67,.08,[1.1,.45,1.5],1)})}
// Bake tint of the Mud Cultist: each vertex gets muddy once the level passes its threshold (height plus noise).
const _mudC=new THREE.Color(MUD_SKIN[0]);
function mudTint(v,n,c,m){const u=m.userData;if(u.mudMix){const y=v.y+u.mudBase,q=Math.max(0,Math.min(1,(fbm(v.x*6+y*2+5,v.z*6-y*5+3,2)-.25)*2)),
  th=MUD_EDGE+(1-2*MUD_EDGE)*(.65*mudHeight(y)+.35*q),cov=Math.max(0,Math.min(1,(u.mudL-th)/MUD_EDGE));
  if(cov)c.lerp(_mudC,u.mudMix*cov)}
 orcTint(v,n,c)}
// Classes fought as nearly-naked arena slaves: fig() leaves their belly bare instead of covering it with a tunic.
const CLASS_BARE={guardian:1,spear:1,warlock:1,windblade:1,priest:1,mud:1};
