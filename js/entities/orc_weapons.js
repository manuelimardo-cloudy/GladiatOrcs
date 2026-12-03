// Orc class weapons, chunky and detailed like the monsters' ones. weapon(k) (figures.js) calls ORC_WEAPONS[k](g,y):
// same grip (y = hand height, +z forward), reach and animated parts as always. Purely cosmetic.
const STEEL=0x686c76,EDGE=0xdce0e8,WIRON=0x42444c,WOOD=0x5a3a20,HIDE=0x2e1c10,WBONE=0xe8dcc0,BRONZE=0xa8743a,WGOLD=0xc9a24a;
// Band around a shaft that runs along z.
const ring_=(g,y,z,r,w,c,s=8)=>g.add(TC(r,r,w,c,0,y,z,s,null,[PI/2,0,0]));
// Leather-wrapped grip.
const wrap_=(g,y,z,n,r)=>{for(let i=0;i<n;i++)ring_(g,y,z+i*.075,r,.045,i%2?HIDE:0x6a4426)};
const shaft_=(g,y,z0,z1,r0,r1,c)=>rod(g,[0,y,z0],[0,y,z1],r0,r1,c,8);

// Shaman's off-hand shield: hide on a wooden disc with a stone rim, bone fangs, the stone totem's crystal, war paint,
// a skull, horns and hanging rags. It shares the totem palette (stone greys, bone, dried blood, pale blue crystal).
function shamanShield(){const g=new THREE.Group(),BONE=0xcfc5a8,PAINT=0x8a2e14,tilt=(m,z)=>shp(m,null,[0,0,z]),
  disc=(r,h,c,z)=>shp(mesh(geo('Cylinder',r,r,h,9),c,0,0,z),null,[PI/2,0,0]);
 g.add(disc(.55,.09,0x4a3a2c,0),disc(.45,.05,0x7a6a58,.055),
  mesh(geo('Torus',.55,.075,5,9),0x6a6e76),mesh(geo('Torus',.27,.028,4,9),PAINT,0,0,.085),
  shp(mesh(geo('Icosahedron',.13,0),0,0,-.03,.13,M(0xcfe8ff,0x507090)),[.8,1.4,.7]));
 for(let j=0;j<8;j++){const a=j*PI/4+PI/8,c=Math.cos(a),s=Math.sin(a);
  g.add(tilt(CN(.065,.27,4,BONE,c*.68,s*.68,0),a-PI/2),I(.075,j%2?0x8a8e98:0x72767e,c*.55,s*.55,.04),
   tilt(B(.15,.045,.03,j%2?PAINT:0x2a2018,c*.37,s*.37,.09),a))}
 for(const s of[-1,1])g.add(tilt(CN(.09,.42,5,0xe8e0c8,s*.42,.62,0),-s*.75),
  SP(.035,0x0a0604,s*.055,.31,.14),tilt(B(.11,.34,.025,s<0?0x4a1414:0x6e6254,s*.2,-.72,0),s*.16),
  tilt(B(.07,.24,.025,0x2a2018,s*.34,-.64,-.02),s*.3));
 g.add(SP(.12,BONE,0,.3,.07,[1,.95,.7]),B(.11,.06,.07,0xb8ad90,0,.2,.1));
 return g}
// Size of the shield on the arm, relative to the model above.
const SHAMAN_SHIELD_SCALE=.5;

const ORC_WEAPONS={
 // 0 · Double-bladed war axe.
 0(g,y){shaft_(g,y,-.2,1.12,.05,.055,WOOD);wrap_(g,y,-.1,4,.063);ring_(g,y,.72,.07,.07,BRONZE);g.add(ball(.075,BRONZE,0,y,-.23));spike(g,[0,y,-.27],[0,0,-1],.14,.045,WBONE);
  for(const a0 of[PI/2,PI*1.5]){g.add(ARC(.5,.035,a0-.74,1.48,EDGE,0,y,1.03,null,[0,0,PI/2]),ARC(.43,.08,a0-.7,1.4,STEEL,0,y,1.03,null,[0,0,PI/2]),ARC(.24,.11,a0-.66,1.32,WIRON,0,y,1.03,null,[0,0,PI/2]))}
  g.add(B(.14,.2,.3,WIRON,0,y,1.03));ring_(g,y,.86,.085,.06,WGOLD);ring_(g,y,1.2,.085,.06,WGOLD);
  for(const sx of[-1,1])g.add(ball(.075,WBONE,sx*.08,y,1.03,[.6,1,1]),ball(.02,HIDE,sx*.125,y+.028,1.045),ball(.02,HIDE,sx*.125,y-.028,1.045));
  spike(g,[0,y,1.2],[0,0,1],.32,.065,EDGE,4)},
 // 4 · Recurve war bow reinforced with bone. The first child is the whole bow (scaled by bowS).
 4(g,y){const b=new THREE.Group();b.position.y=y-.07;b.add(B(.11,.13,.28,HIDE,0,0,0),B(.12,.14,.05,WGOLD,0,0,.13),B(.12,.14,.05,WGOLD,0,0,-.13));
  for(const s of[1,-1]){bend(b,[[0,0,s*.13],[0,.035,s*.36],[0,.15,s*.57],[0,.25,s*.72],[0,.22,s*.82]],.058,.022,0x7a4c26,7);
   spike(b,[0,.035,s*.36],[0,-1,s*.4],.15,.042,WBONE,5);spike(b,[0,.15,s*.57],[0,-1,s*.6],.12,.034,WBONE,5);b.add(ball(.048,WBONE,0,.22,s*.82));spike(b,[0,.22,s*.82],[0,.7,s],.11,.03,WBONE,5)}
  b.add(B(.014,.014,1.62,0xf0f0e0,0,.225,0));g.add(b)},
 // 5 · Druid staff: knotted living wood, claws of root around the seed, leaves.
 5(g,y){bend(g,[[0,y,-.14],[.025,y,.2],[-.02,y+.01,.55],[.02,y,.86],[0,y,1.06]],.05,.062,0x6a4a28,7);wrap_(g,y,-.02,3,.065);
  g.add(ball(.075,0x5a3a18,0,y,-.15),ball(.07,0x5a3a18,.035,y+.025,.5),ball(.06,0x5a3a18,-.035,y-.02,.82));
  for(const[sx,sy]of[[1,0],[-1,0],[0,1],[0,-1]])bend(g,[[sx*.03,y+sy*.03,1.0],[sx*.2,y+sy*.2,1.1],[sx*.23,y+sy*.23,1.3],[sx*.1,y+sy*.1,1.45]],.045,.01,0x7a5a32,6);
  for(const[x,dy,z,a]of[[.1,.05,.9,.6],[-.1,.04,.98,-.7],[.07,-.06,.66,.3]])g.add(ball(.07,0x8a5a2a,x,y+dy,z,[1.1,.3,1.7],[0,a,.3]));
  const orb=mesh(geo('Icosahedron',.16,0),0,0,y,1.25,MB(0x40e060));orb.userData.dyn=1;g.add(orb);ORBS.push(orb)},
 // 6 · Claws: iron-knuckled gauntlet with three long hooked blades.
 6(g){const c=new THREE.Group();c.position.set(0,-.5,.17);c.rotation.x=-.12;
  c.add(B(.3,.18,.08,0x5a3a20,0,0,0),B(.31,.045,.1,WIRON,0,.07,0),B(.31,.05,.1,STEEL,0,-.07,0));
  for(const x of[-.1,0,.1]){c.add(ball(.03,WGOLD,x,-.01,.05));bend(c,[[x,-.08,.045],[x,-.36,.085],[x,-.62,.1],[x,-.82,.06]],.036,.014,0xd0d4dc,5);spike(c,[x,-.82,.06],[0,-1,-.4],.15,.018,0xf4f6fa,4);spike(c,[x,-.28,.08],[0,.2,1],.07,.018,0xd0d4dc,4)}
  g.add(c)},
 // 9 · Shaman maul: stone head bound with bronze, a small skull on the front and two feathers.
 9(g,y){shaft_(g,y,-.14,.66,.045,.058,0x6b4a2a);wrap_(g,y,-.07,3,.067);ring_(g,y,.5,.08,.09,BRONZE);g.add(ball(.065,WBONE,0,y,-.16));
  g.add(rock(.22,0x7a766e,0,y,.75,[1,1.15,.95]));for(const s of[-1,1])g.add(ball(.16,0x8a867c,0,y+s*.17,.75,[1,.65,1]),TC(.17,.17,.05,BRONZE,0,y+s*.11,.75,9));
  ring_(g,y,.62,.16,.05,BRONZE);g.add(ball(.095,WBONE,0,y,.95,[1,1,.85]),B(.08,.05,.05,WBONE,0,y-.085,.99),ball(.027,HIDE,-.035,y+.012,1.025),ball(.027,HIDE,.035,y+.012,1.025));
  for(const sx of[-1,1])spike(g,[sx*.18,y,.75],[sx,0,0],.17,.055,WBONE);
  for(const[sx,c]of[[1,0xd8402a],[-1,0x2a9ab0]]){rod(g,[0,y,.5],[sx*.09,y-.15,.5],.009,.009,HIDE,4);g.add(ball(.5,c,sx*.1,y-.28,.5,[.07,.3,.14],[0,0,sx*.2]),ball(.5,HIDE,sx*.128,y-.42,.5,[.05,.08,.1],[0,0,sx*.2]))}},
 // 10 · Guardian shield: riveted heavy steel with a spiked boss.
 10(g,y){const s=new THREE.Group(),R=[PI/2,0,0],sc=[.85,1,1.15];s.position.set(-.06,y+.12,.27);
  s.add(TC(.58,.58,.07,WGOLD,0,0,0,10,sc,R),TC(.5,.5,.095,0x4e5e7c,0,0,.015,10,sc,R),TC(.34,.34,.11,0x62728e,0,0,.02,10,sc,R),B(.1,.96,.035,WGOLD,0,0,.077),B(.74,.1,.035,WGOLD,0,.08,.077),
   ball(.17,STEEL,0,.08,.09,[1,1,.65]),TC(.19,.19,.04,WIRON,0,.08,.085,10,null,R));
  spike(s,[0,.08,.17],[0,0,1],.2,.06,EDGE);
  for(let i=0;i<10;i++){const a=i/10*PI*2+PI/10;s.add(ball(.038,WBONE,Math.sin(a)*.45,Math.cos(a)*.6,.05))}
  for(const[x,yy,a]of[[.2,-.24,.7],[-.2,.34,.6],[-.24,-.2,-.5]])s.add(B(.018,.17,.012,0x28303e,x,yy,.075).rotateZ(a));
  for(const sx of[-1,1])spike(s,[sx*.46,0,0],[sx,0,.15],.17,.06,EDGE);g.add(s)},
 // 11 · Fire staff: charred wood, dragon claws holding a burning core.
 11(g,y){shaft_(g,y,-.1,1.12,.06,.08,0x3a2018);wrap_(g,y,-.02,3,.085);for(const z of[.22,.62,.92])ring_(g,y,z,.095,.05,WGOLD);g.add(ball(.085,WGOLD,0,y,-.12));spike(g,[0,y,-.16],[0,0,-1],.13,.045,0x8a2e14,4);
  bend(g,[[0,y,.25],[.07,y,.45],[0,y+.075,.65],[-.075,y,.85],[0,y-.08,1.02]],.022,.022,0x8a2e14,5);ring_(g,y,1.15,.12,.12,WGOLD);
  for(const[sx,sy]of[[1,0],[-1,0],[0,1],[0,-1]])bend(g,[[sx*.08,y+sy*.08,1.14],[sx*.23,y+sy*.23,1.28],[sx*.21,y+sy*.21,1.46],[sx*.09,y+sy*.09,1.56]],.05,.008,0x2a1810,5);
  const core=mesh(geo('Icosahedron',.19,0),0,0,y,1.36,MB(0xff6a10)),tip=mesh(geo('Cone',.1,.34,5),0,0,y,1.62,MB(0xffc030));tip.rotation.x=PI/2;g.add(core,tip)},
 // 12 · Alchemy flask: corked glass in a rope net.
 12(g,y){g.add(SP(.2,0xd8f0ff,0,y,.3,[1,1,1.05]),TC(.062,.072,.22,0xd8f0ff,0,y,.54,8,null,[PI/2,0,0]));ring_(g,y,.66,.088,.07,0x8a5a2a);ring_(g,y,.74,.06,.1,0xb08050);ring_(g,y,.3,.208,.055,WGOLD,10);
  g.add(mesh(geo('Torus',.208,.014,5,16),0x8a6a40,0,y,.3).rotateY(PI/2),mesh(geo('Torus',.208,.014,5,16),0x8a6a40,0,y,.3).rotateX(PI/2));
  g.add(mesh(geo('Sphere',.17,8,6),0,0,y+.05,.3,MB(0xb060ff)));for(const[x,dy,z,r]of[[.05,.2,.36,.035],[-.06,.22,.26,.022],[.01,.24,.2,.015]])g.add(glowBit(r,0xe0b0ff,x,y+dy,z))},
 // 13 · Two-handed war hammer: ironbound block with rune plates and spikes.
 13(g,y){shaft_(g,y,-.2,1.1,.055,.07,0x4a3020);wrap_(g,y,-.1,5,.082);g.add(ball(.095,WGOLD,0,y,-.24));spike(g,[0,y,-.3],[0,0,-1],.13,.05,WIRON);ring_(g,y,1.05,.1,.12,WGOLD);ring_(g,y,.72,.08,.07,BRONZE);
  g.add(B(.4,.7,.44,0x6a6e78,0,y,1.35));
  for(const s of[-1,1]){g.add(B(.47,.11,.51,WIRON,0,y+s*.3,1.35),B(.48,.035,.52,WGOLD,0,y+s*.235,1.35),B(.34,.08,.38,0x8a8e98,0,y+s*.385,1.35),B(.03,.3,.3,WIRON,s*.205,y,1.35),
    mesh(geo('Box',.012,.2,.035),0,s*.225,y,1.35,MB(0xffa030)),mesh(geo('Box',.012,.1,.035),0,s*.225,y+.03,1.4,MB(0xffa030)).rotateX(.8));
   for(const sx of[-1,1])for(const sz of[-1,1])g.add(ball(.038,WGOLD,sx*.24,y+s*.3,1.35+sz*.19))}
  spike(g,[0,y,1.57],[0,0,1],.3,.09,EDGE,4)},
 // 14 · Long war spear: leaf blade with back barbs and a red tassel.
 14(g,y){shaft_(g,y,-.5,2.0,.047,.047,0x6b4a2a);wrap_(g,y,-.06,4,.066);ring_(g,y,.8,.062,.1,HIDE);spike(g,[0,y,-.5],[0,0,-1],.2,.055,STEEL);ring_(g,y,-.48,.065,.07,BRONZE);
  ring_(g,y,1.95,.085,.13,WGOLD);g.add(B(.38,.055,.08,WGOLD,0,y,2.05),ball(.075,BRONZE,0,y,2.06));
  for(const s of[-1,1]){spike(g,[0,y+s*.05,2.12],[0,s,-.75],.24,.055,STEEL,4);spike(g,[s*.18,y,2.05],[s,0,.4],.11,.028,WGOLD,4)}
  for(const[w,h,len,z,c]of[[.075,.17,.26,2.18,STEEL],[.04,.19,.42,2.43,EDGE]]){const m=mesh(geo('Cone',1,1,4),c,0,y,z);m.rotation.x=PI/2;m.scale.set(w,c==EDGE?len:.22,h);g.add(m)}
  g.add(B(.09,.05,.4,STEEL,0,y,2.2));
  for(let i=0;i<7;i++){const a=i/7*PI*2;rod(g,[0,y,1.88],[Math.cos(a)*.1,y-.09+Math.sin(a)*.07,1.62],.022,.008,i%2?0xd8402a:0x9a2418,4)}},
 // 15 · Ice staff: frozen shaft crowned with a cluster of crystals.
 15(g,y){shaft_(g,y,-.1,1.12,.05,.075,0xd8e4f0);wrap_(g,y,-.02,3,.078);for(const z of[.22,.7,1.14])ring_(g,y,z,.105,.065,0x5a8ac0);
  bend(g,[[0,y,.28],[.07,y,.46],[0,y+.072,.64],[-.07,y,.82],[0,y-.075,1.0]],.018,.018,0x7ab0e0,5);spike(g,[0,y,-.1],[0,0,-1],.18,.055,0xb8f0ff,4);
  for(const[sx,sy]of[[1,0],[-1,0],[0,1],[0,-1]]){spike(g,[sx*.08,y+sy*.08,1.2],[sx*.55,sy*.55,1],.42,.065,0xb8f0ff,4);spike(g,[sx*.07,y+sy*.07,1.14],[sx,sy,-.15],.2,.045,0xe8fcff,4)}
  const core=mesh(geo('Icosahedron',.2,0),0,0,y,1.4,MB(0x70d0ff)),tip=mesh(geo('Cone',.09,.4,4),0,0,y,1.7,MB(0xe8fcff));tip.rotation.x=PI/2;g.add(core,tip)},
 // 16 · Necromancer rod: vertebrae shaft topped by a horned skull.
 16(g,y){const DK=0xb8a888,EY=0x60ff90;shaft_(g,y,-.14,1.12,.042,.052,DK);wrap_(g,y,-.04,3,.062);
  for(const z of[.28,.43,.58,.73,.88,1.03]){g.add(ball(.075,WBONE,0,y,z,[1,1,.62]));spike(g,[0,y+.04,z],[0,1,-.5],.1,.03,DK,4)}
  g.add(ball(.19,WBONE,0,y,1.25,[1,.95,1.05]),B(.17,.09,.12,DK,0,y-.15,1.3),ball(.026,0x100810,0,y-.045,1.44));
  for(const x of[-.055,0,.055])g.add(B(.025,.04,.02,0xf0e8d0,x,y-.105,1.395));
  for(const s of[-1,1]){g.add(ball(.06,0x100810,s*.075,y+.03,1.405,[1,1,.5]),glowBit(.036,EY,s*.075,y+.03,1.435));bend(g,[[s*.14,y+.07,1.22],[s*.32,y+.14,1.2],[s*.4,y+.3,1.27],[s*.34,y+.42,1.36]],.058,.008,DK,6)}
  spike(g,[0,y,-.16],[0,0,-1],.18,.045,WBONE,5)},
 // 21 · Bard's rustic guitar: patched wooden body lying flat, long neck, pegs and strings.
 21(g,y){const BODY=0xb87a38,RIM=0x5a3416,NECK=0x4a2a14,PATCH=0x8a5a2a,STR=0xf0e8c8;
  for(const[r,z]of[[.34,.16],[.25,.6]])g.add(TC(r,r,.12,RIM,0,y,z,16),TC(r-.035,r-.035,.135,BODY,0,y,z,16));
  g.add(B(.28,.13,.24,BODY,0,y,.4),TC(.085,.085,.012,0x1c1008,0,y+.071,.42,12),mesh(geo('Torus',.104,.014,4,14),WGOLD,0,y+.072,.42).rotateX(PI/2),B(.22,.035,.06,NECK,0,y+.078,.07));
  g.add(B(.095,.065,.74,NECK,0,y+.025,1.02),B(.17,.06,.24,RIM,0,y+.025,1.48),B(.11,.012,.12,PATCH,.13,y+.069,.1),B(.07,.012,.09,0x3f6a30,-.14,y+.069,.24));
  for(let i=0;i<5;i++)g.add(B(.1,.012,.012,WGOLD,0,y+.062,.76+i*.13));
  for(const x of[-.03,0,.03])g.add(B(.007,.007,1.34,STR,x,y+.085,.79));
  for(const s of[-1,1])for(const z of[1.4,1.52])g.add(ball(.032,WBONE,s*.11,y+.025,z));
  rod(g,[.07,y+.03,1.55],[.13,y-.2,1.58],.014,.008,0xd86a1a,4)},
 // 22 · Priest staff: ivory shaft with gold bands, a halo around a glowing white orb and two short wings.
 22(g,y){const IV=0xf4efe0,GD=0xe8c45a,GL=0xfff2b0;shaft_(g,y,-.16,1.1,.042,.052,IV);wrap_(g,y,-.04,3,.062);
  for(const z of[.26,.62,.98])ring_(g,y,z,.075,.05,GD);g.add(ball(.07,GD,0,y,-.18));spike(g,[0,y,-.2],[0,0,-1],.12,.04,GD,5);
  ring_(g,y,1.12,.1,.1,GD);
  for(const s of[-1,1]){bend(g,[[s*.07,y,1.14],[s*.24,y,1.22],[s*.28,y,1.42],[s*.2,y,1.6],[s*.07,y,1.68]],.045,.016,GD,6);bend(g,[[s*.22,y,1.2],[s*.4,y,1.26],[s*.46,y,1.44]],.032,.006,IV,5)}
  g.add(mesh(geo('Torus',.2,.016,5,20),0,0,y,1.38,MB(GL)),mesh(geo('Icosahedron',.13,1),0,0,y,1.38,MB(0xffffff)),glowBit(.045,GL,0,y,1.74));
  spike(g,[0,y,1.66],[0,0,1],.16,.035,GD,4)},
 // 23 · Mud Cultist (one per hand): a heavy glob of mud swallowing the fist.
 23(g,y){g.add(ball(.25,0x7a5230,0,y-.05,.04,[1,.95,1.1]),ball(.14,0x4a301c,.13,y+.05,.1),ball(.12,0xa8784a,-.12,y-.1,.14),ball(.09,0x4a301c,-.05,y+.15,-.06),ball(.07,0x7a5230,.04,y-.3,.08,[1,1.5,1]))},
 // 17 · Dual daggers (one per hand): wicked curved blade with a violet edge and a notched spine.
 17(g,y){shaft_(g,y,-.07,.17,.042,.045,0x2a1a30);wrap_(g,y,-.04,3,.052);g.add(B(.1,.1,.06,0x8c8f96,0,y,.19),ball(.058,0x70ff40,0,y,-.1));
  for(const s of[-1,1])spike(g,[s*.04,y,.19],[s,0,.6],.16,.035,0x8c8f96,4);
  blade(g,[[y,.22],[y-.015,.44],[y+.01,.66],[y+.08,.82]],.16,0xb8bcc8,0xb878f0);
  for(const z of[.34,.5])spike(g,[0,y+.07,z],[0,.6,-1],.09,.028,0xd8dce4,4)}};
