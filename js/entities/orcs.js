// Orc body in the same Warcraft 3 style as the monsters: muscular limbs, big fists, a heavy brow, curved tusks and long
// ears. Built on the bones of fig() and inside the same envelope, so class outfits (class_gear.js), shop gear (gear.js)
// and anim() keep fitting. Painted material and bake come from monsters.js (monBake). Purely cosmetic.
const TUSK=0xf0e6c8,ORC_GOLD=0xc9a24a,ORC_SOLE=0x16100c;
// Orc primitives (same smooth look as before).
const oHS=(r,c,x,y,z,sc,rot)=>shp(mesh(geo('Sphere',r,12,5,0,PI*2,0,PI/2),c,x,y,z),sc,rot);
const oSeg=s=>s<5?s:Math.min(14,Math.round(s*1.5));
const oball=(r,c,x,y,z,sc,rot)=>shp(mesh(r<.05?geo('Sphere',r,7,5):r<.1?geo('Sphere',r,10,7):geo('Sphere',r,14,10),c,x,y,z),sc,rot);
const oTC=(rt,rb,h,c,x,y,z,seg=7,sc,rot)=>shp(mesh(geo('Cylinder',rt,rb,h,oSeg(seg)),c,x,y,z),sc,rot);
function orod(par,a,b,ra,rb,c,s=6){const A=V(...a),d=V(...b).sub(A),l=d.length()||1e-3,m=oTC(rb==null?ra:rb,ra,l,c,A.x+d.x/2,A.y+d.y/2,A.z+d.z/2,s);m.quaternion.setFromUnitVectors(_GY,d.divideScalar(l));par.add(m);return m}
function obend(par,pts,r0,r1,c,s){const n=pts.length-1;for(let i=0;i<n;i++)orod(par,pts[i],pts[i+1],r0+(r1-r0)*i/n,r0+(r1-r0)*(i+1)/n,c,s)}
// Continuous organic body part: a smooth tube through elliptical rings [y,rx,rz,x,z] (muscle swells come from the ring radii).
// The mesh sits at the middle ring so joint() in figures.js sorts it onto the right bone by its position.y.
function otube(c,rings,seg=14,ymid){const n=rings.length;ymid=ymid==null?(rings[0][0]+rings[n-1][0])/2:ymid;const pos=[],idx=[],dn=rings[0][0]>rings[n-1][0];
 for(const[y,rx,rz,x=0,z=0]of rings)for(let i=0;i<seg;i++){const a=i/seg*PI*2;pos.push(x+Math.cos(a)*rx,y-ymid,z+Math.sin(a)*rz)}
 const b0=pos.length/3;pos.push(rings[0][3]||0,rings[0][0]-ymid,rings[0][4]||0);const t0=pos.length/3;pos.push(rings[n-1][3]||0,rings[n-1][0]-ymid,rings[n-1][4]||0);
 for(let j=0;j<n-1;j++)for(let i=0;i<seg;i++){const a=j*seg+i,b=j*seg+(i+1)%seg,cc=(j+1)*seg+i,d=(j+1)*seg+(i+1)%seg;dn?idx.push(a,b,cc,b,d,cc):idx.push(a,cc,b,b,cc,d)}
 for(let i=0;i<seg;i++){const o=(n-1)*seg;if(dn)idx.push(b0,(i+1)%seg,i,t0,o+i,o+(i+1)%seg);else idx.push(b0,i,(i+1)%seg,t0,o+(i+1)%seg,o+i)}
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setIndex(idx);G.computeVertexNormals();
 const m=new THREE.Mesh(G,M(c));m.position.y=ymid;return m}
const oscale=(rings,k,kz=k)=>rings.map(([y,rx,rz,x,z])=>[y,rx*k,rz*kz,x,z]);
// Small low-poly skull (trophy necklace / belt), facing +z.
function oskull(par,x,y,z,k,c=0xe9b985,rot){const g=new THREE.Group();g.position.set(x,y,z);if(rot)g.rotation.set(...rot);
 g.add(oball(.1*k,c,0,0,0,[1,.9,.95]),oball(.06*k,c,0,-.085*k,.03*k,[1.1,.8,1]),oball(.03*k,0x1a0e08,-.04*k,.01*k,.085*k,[1.3,1.1,.5]),oball(.03*k,0x1a0e08,.04*k,.01*k,.085*k,[1.3,1.1,.5]),oball(.014*k,0x1a0e08,0,-.03*k,.1*k));par.add(g);return g}

// Classes that walk barefoot: the strapped boot is replaced by a bare foot with toes.
const ORC_BAREFOOT={17:1,18:1};
// Classes that wear nothing but their own outfit: no arm wraps, chest strap, tooth necklace, belt or default loincloth.
const ORC_NAKED={18:1};
function orcLeg(p,SK,th,LE,BT,cls){const LD=shade_(LE,.6);
 p.add(otube(SK,oscale([[.05,.14,.14,0,0],[-.02,.205,.2,0,.01],[-.12,.215,.21,0,.02],[-.24,.16,.16,0,.025],[-.34,.118,.12,0,.025]],th)),
  otube(SK,oscale([[-.31,.125,.125,0,.02],[-.39,.145,.15,0,-.015],[-.48,.1,.1,0,0],[-.54,.085,.085,0,0]],th),14,-.43),oball(.122*th,SK,0,-.34,.025));
 if(ORC_BAREFOOT[cls]){p.add(otube(SK,oscale([[-.52,.088,.088,0,0],[-.6,.095,.095,0,0],[-.66,.11,.1,0,.02]],th),12,-.6),oball(.13,SK,0,-.655,.08,[1,.55,1.45]));
  for(let i=-1;i<=1;i++)p.add(oball(.047,SK,i*.07,-.675,.27-Math.abs(i)*.025,[1,.85,1.2]));return}
 p.add(
  // Heavy strapped boot with a thick sole.
  oTC(.14*th,.157*th,.2,LE,0,-.48,0,8),oTC(.162*th,.158*th,.05,LD,0,-.39,0,8),oTC(.162*th,.162*th,.03,LD,0,-.5,0,8),oball(.035,ORC_GOLD,0,-.5,.16*th,[1,1,.6]),
  oball(.17,BT,0,-.6,.06,[1.05,.72,1.35]),oball(.11,BT,0,-.635,.24,[1.15,.66,1]),oTC(.155,.168,.05,ORC_SOLE,0,-.695,.09,10,[1,1,1.5]))}

function orcArm(p,sx,SK,th,LE,sleeved,naked){const LD=shade_(LE,.6),DS=shade_(SK,.7),u=sleeved?th*.9:th;
 // Shoulder, bicep and tricep on the upper bone; a thick forearm with a leather wrap below the elbow.
 p.add(otube(SK,oscale([[.1,.11,.11,0,0],[.04,.21,.2,sx*.012,0],[-.1,.215,.2,sx*.01,.01],[-.22,.18,.18,0,.035],[-.33,.125,.125,0,.01],[-.38,.108,.108,0,0]],u)),
  otube(SK,oscale([[-.34,.13,.13,0,0],[-.43,.165,.155,0,.01],[-.53,.155,.145,0,0],[-.61,.12,.115,0,0],[-.67,.1,.095,0,0]],th),14,-.5),
  oball(.108*th,SK,0,-.36,0),
  // Inner lat/armpit filler so the arm stays joined to the flank (sleeves and pauldrons hide it otherwise).
  ...(sleeved?[]:[oball(.19*u,SK,-sx*(.16*u+(1-th)*.55),-.14,0,[.85,1.5,.9])]),
...(naked?[]:[oTC(.185*th,.14*th,.19,LE,0,-.53,0,8),oTC(.195*th,.195*th,.028,LD,0,-.45,0,8),oTC(.148*th,.148*th,.028,LD,0,-.61,0,8)]),
  // Big hand: broad palm, curled fingers and a thumb on the inner side.
  otube(SK,oscale([[-.62,.12,.1],[-.7,.15,.115,0,.01],[-.78,.145,.105,0,.03],[-.86,.1,.075,0,.05]],1),12,-.74),
  otube(SK,[[-.76,.135,.045,0,.1],[-.82,.125,.05,0,.125],[-.88,.09,.045,0,.12]],10,-.82),
  oball(.07,SK,-sx*.1,-.69,.07,[1,1.5,1],[.3,0,sx*.2]));}

// Classes that cover the chest with their own shell (K.chest): no muscle relief underneath, so nothing pokes through.
const ORC_ARMORED={2:1,6:1,8:1,10:1,11:1,12:1,13:1},ORC_SLEEVED={6:1,10:1,11:1,13:1};
// Classes whose own outfit (robe skirt / waist shell) already covers the hips: no belt or loincloth is drawn over it.
const ORC_DRESSED={3:1,6:1,10:1,11:1,12:1,13:1,16:1,17:1,18:1};
// Female chest band colour for classes whose outfit sets its own.
const ORC_BAND={17:PRIEST_DRESS.WH,18:0x4a301c};
function orcTorso(o,up,SK,CL,LE,BR){const DR=ORC_DRESSED[o.cls],DS=shade_(SK,.72),LD=shade_(LE,.6),f=!!o.fem,AR=ORC_ARMORED[o.cls];
 // Under armor the torso is slimmed a little so it stays inside the shell.
 const k_=AR?.93:1,NK=ORC_NAKED[o.cls];
 up.add(orod(up,[0,.96,.02],[0,1.3,.07],f||AR?.15:.19,f||AR?.12:.15,SK,9));
 if(!f){
  if(!AR)for(const sx of[-1,1])up.add(oball(.2,SK,sx*.25,1.05,-.07,[1.35,.7,1]));
  up.add(otube(BR?SK:CL,oscale([[-.04,.33,.24],[.1,.4,.27],[.3,.34,.25],[.5,.38,.28],[.64,.38,.27]],.88,.95)),
   otube(SK,oscale([[.42,.36,.25],[.58,.5,.31,0,.04],[.78,.6,.37,0,.07],[.95,.6,.34,0,.04],[1.08,.52,.27,0,-.03],[1.18,.3,.22,0,-.05],[1.26,.15,.15,0,-.05]],k_*.86,k_*.95)));
  if(!AR&&!NK)up.add(oTC(.075,.075,1,LE,0,.62,.02,5,[1,1,4.6],[0,0,.6]));
  if(!AR){for(const sx of[-1,1])up.add(oball(.26,SK,sx*.2,.835,.19,[1.12,.76,.8],[.22,0,0]),oball(.2,SK,sx*.23,.82,-.14,[1.2,1.05,.75]),oball(.025,DS,sx*.23,.8,.392));
  orod(up,[0,1,.365],[0,.7,.4],.011,.014,DS,5)}}
 else{
  // Female build: wide hips, narrow waist, softer shoulders and a bust.
  const BC=ORC_BAND[o.cls]||(o.shaman?0x7a5a3a:BR?LE:0x8c8f96);
  up.add(otube(SK,[[-.04,.36,.25],[.1,.39,.26],[.22,.31,.23],[.34,.24,.2],[.44,.22,.19],[.54,.25,.2],[.64,.29,.22]]),
   otube(SK,oscale([[.46,.22,.17],[.6,.33,.25,0,.03],[.78,.4,.27,0,.03],[.95,.41,.26,0,.02],[1.08,.37,.22,0,-.03],[1.18,.24,.19,0,-.04],[1.26,.13,.13,0,-.04]],k_)),oTC(.4*k_,.37*k_,.25,BC,0,.84,.05,10,[1,1,.7]),
   ...(NK?[]:[oTC(.41,.4,.04,LD,0,.955,.05,10,[1,1,.7]),oTC(.34,.33,.04,LD,0,.71,.05,10,[1,1,.7]),oTC(.06,.06,.72,LE,0,.62,.02,5,[1,1,5])]));
  // Bust: rounded cups over the chest band (the armor shell covers them for armored classes).
  if(!AR)for(const sx of[-1,1])up.add(oball(.17,BC,sx*.15,.83,.24,[1,1.05,.95],[.3,0,0]),oball(.03,DS,sx*.15,.8,.41));
  if(!AR)for(const sx of[-1,1])up.add(oball(.15,SK,sx*.22,1.04,-.05,[1.35,.65,1]))}
 if(BR||f&&!AR){// Bare belly: abs and side muscles for males; the female keeps a smooth midriff (navel only).
  if(!f){for(const[y,z]of[[.52,.228],[.39,.242],[.26,.254]])for(const sx of[-1,1])up.add(oball(.09,SK,sx*.09,y,z,[1.1,.78,.42]));
  for(const sx of[-1,1])up.add(oball(.14,SK,sx*.26,.5,.05,[.9,1.6,1]))}
  up.add(oball(.02,DS,0,.16,.285*(f?.9:1)))}
 else if(!AR){// Laced tunic.
  const z=f?.255:.27;
  for(const sx of[-1,1])orod(up,[sx*.14,.58,z-.025],[0,.42,z+.008],.016,.016,LD,5);
  for(let i=0;i<3;i++)up.add(B(.1,.018,.02,TUSK,0,.37-i*.075,z+.015+i*.006).rotateZ(i%2?.45:-.45))}
 if(!AR&&!NK){const k=f?.8:1;for(let i=0;i<7;i++){const a=-.9+i*.3,x=Math.sin(a)*.3*k,z=(f?.08:.1)+Math.cos(a)*.2*k;spike(up,[x,(f?1.0:1.12)-Math.abs(a)*.12,z],[x*.6,-1,.5],.12*k,.035,i==3?0xcfc5a8:TUSK,4)}}
 // Necklace of skulls on the chest and a big skull on the belt.
 if(!AR&&!NK){const n=f?.8:1;for(const[x,y,z,k]of[[-.2,.92,.34,.6],[0,.84,.4,.8],[.2,.92,.34,.6]])oskull(up,x*n,y,z*(f?.9:1),k*n,0xe9b985,[.5,0,0])}
 if(!DR){const W0=f&&!AR;// W0: unarmored female, loincloth hangs from the waist belt
 up.add(oTC(.2,.18,.3,LE,0,W0?.14:.0,W0?.27:.29,5,[1.15,1,.22]));oskull(up,0,W0?.12:-.04,W0?.3:.325,W0?.7:.85);
 for(let i=0;i<7;i++)up.add(mesh(geo('Torus',.036,.011,5,8),0x5a3a22,.46,.0-i*.07,.08+(i%2?.012:0)).rotateY(i%2?0:PI/2));
 // Wide war belt with a bone buckle and a ragged loincloth.
 const trim=shade_(CL,.62);
 const hw=f?1.18:1,WB=f&&!AR;// unarmored female: the belt sits on the waist (narrowest point), only a thin strap stays on the hips
 up.add(...(WB?[oTC(.252,.25,.11,LE,0,.4,0,10,[1,1,.86]),oTC(.258,.257,.025,LD,0,.46,0,10,[1,1,.86]),oTC(.256,.254,.025,LD,0,.34,0,10,[1,1,.86]),oball(.07,TUSK,0,.4,.2,[1.15,1,.45]),oball(.018,ORC_SOLE,-.026,.41,.232),oball(.018,ORC_SOLE,.026,.41,.232)]:[oTC(.47,.45,.15,LE,0,.05,0,10,[hw,1,.62]),oTC(.478,.474,.028,LD,0,.11,0,10,[hw,1,.62]),oTC(.462,.458,.028,LD,0,-.01,0,10,[hw,1,.62]),oball(.085,TUSK,0,.05,.28,[1.15,1,.45]),oball(.022,ORC_SOLE,-.032,.065,.318),oball(.022,ORC_SOLE,.032,.065,.318)]),
  ...(WB?[B(.5,.2,.055,CL,0,.3,.235),B(.5,.2,.055,CL,0,.1,.29),B(.5,.2,.055,CL,0,.3,-.235),B(.5,.24,.055,CL,0,.08,-.29),B(.51,.04,.065,trim,0,.0,.295),B(.51,.04,.065,trim,0,-.04,-.29)]:[B(.42*hw,f?.14:.3,.055,CL,0,f?-.04:-.12,.275),B(.42*hw,f?.18:.26,.055,CL,0,f?-.06:-.1,-.275),B(.43*hw,.04,.065,trim,0,f?-.12:-.25,.275),B(.43*hw,.04,.065,trim,0,f?-.15:-.21,-.275)]));
 for(const sx of[-1,1]){up.add(WB?oball(.026,ORC_GOLD,sx*.17,.4,.19,[1,1,.6]):oball(.032,ORC_GOLD,sx*.22,.05,.26,[1,1,.6]));spike(up,WB?[sx*.06,.34,.25]:[sx*.062,.0,.29],[sx*.55,-1,0],.1,.03,TUSK,4)}
 for(let i=-1;i<=1;i++){for(const[y,z]of(WB?[[.01,.295],[-.04,-.29]]:f?[[-.17,.275],[-.2,-.275]]:[[-.29,.275],[-.25,-.275]]))spike(up,[i*.14,y,z],[0,-1,0],i?.07:.11,.075,CL,3).scale.z=.3}}}

function orcHead(o,hd){const SK=o.skin,DS=shade_(SK,.68),DK=0x1c0c06,f=!!o.fem;
 hd.add(otube(SK,[[.36,.1,.1,0,-.03],[.3,.2,.21,0,-.03],[.18,.265,.265,0,-.02],[.05,.27,.27,0,0],[-.06,.26,.26,0,0],[-.15,f?.2:.27,.25,0,.01],[-.23,f?.14:.18,.18,0,.03],[-.29,.09,.1,0,.04]]));
 // Heavy jaw: chin and underbite.
 hd.add(oball(f?.075:.095,SK,0,-.205,f?.17:.2,f?[1.3,.8,.9]:[1.45,.8,.95]));
 // Brow ridge, cheekbones and a broad flat nose.
 const br=f?.95:1.3;
 orod(hd,[-.23,.17,.178],[0,.115,.262],.056*br,.075*br,DS,7);orod(hd,[0,.115,.262],[.23,.17,.178],.075*br,.056*br,DS,7);
 orod(hd,[-.2,.19,.2],[-.07,-.05,f?.27:.3],.012,.012,0x7a3a30,4);if(!f)orod(hd,[.14,.2,.215],[.2,.05,.2],.012,.012,0x7a3a30,4);hd.add(oball(.05,DS,0,.2,.255,f?[1.4,.6,.6]:[1.6,.7,.7]))
 orod(hd,[0,.1,.252],[0,.0,.29],.032,.046,SK,6);
 hd.add(oball(.062,SK,0,-.015,.278,f?[1.1,.85,.9]:[1.35,.95,1]));
 for(const sx of[-1,1])hd.add(oball(.019,DK,sx*.038,-.04,.325),oball(.072,SK,sx*.175,-.025,.145,[1,.8,1]),
  // Deep sockets with glowing eyes.
  oball(.06,DK,sx*.11,.052,.228,[1.3,.82,.6]),glowBit(.039,o.eye,sx*.11,.052,.256,[1.25,.72,.65]),glowBit(.014,0x2a1200,sx*.104,.05,.281));
 // Mouth, lower lip and small teeth.
 hd.add(oball(.115,0x2a0c08,0,-.118,.258,[1.45,.28,.55]));
 const lip=f?0xa84458:DS,lt=f?1.3:1;
 orod(hd,[-.15,-.155,.245],[0,-.145,.305],.022*lt,.032*lt,lip,6);orod(hd,[0,-.145,.305],[.15,-.155,.245],.032*lt,.022*lt,lip,6);
 for(const x of[-.07,-.025,.025,.07])spike(hd,[x,-.14,.31],[0,1,.1],f?.032:.042,.016,TUSK,4);
 for(const sx of[-1,1]){
  // Curved tusks growing out of the lower jaw.
  if(f)obend(hd,[[sx*.118,-.15,.27],[sx*.155,-.09,.33],[sx*.17,-.01,.352],[sx*.155,.06,.34]],.04,.006,0xd8ccaa,6);
  else{obend(hd,[[sx*.135,-.17,.265],[sx*.18,-.115,.35],[sx*.2,-.01,.385],[sx*.18,.09,.37]],.066,.008,0xd8ccaa,7);hd.add(oball(.056,DS,sx*.135,-.168,.262,[1,.8,1]))}
  // Long pointed ears.
  obend(hd,[[sx*.24,.04,-.03],[sx*.37,.09,-.065],[sx*.5,.21,-.12]],f?.07:.085,.006,SK,7);
  obend(hd,[[sx*.28,.045,0],[sx*.37,.09,-.025],[sx*.44,.15,-.07]],.036,.005,0xb07a5a,5);
  hd.add(oball(.05,SK,sx*.265,.0,-.025,[.9,1.2,.8]))}
 if(!f){hd.add(mesh(geo('Torus',.048,.013,5,10),ORC_GOLD,-.39,.04,-.07),B(.018,.1,.02,0x8a5a48,.17,.15,.242).rotateZ(.5),oball(.02,DS,.05,.215,.222));
  for(const sx of[-1,1])orod(hd,[sx*.05,.2,.21],[sx*.1,.29,.11],.022,.012,DS,5)}}

// Spiked war pauldrons for the classes that don't build their own on top.
function orcPad(o,up,sx,PD0){const PK=o.punk,PD=PK?PD0:0x7a4a2a,r=[0,0,-sx*.35],G=new THREE.Group(),fk=o.fem?.8:1;G.scale.setScalar(fk);G.position.y=.96*(1-fk);
 G.add(oHS(.3,PD,sx*.64,.96,0,[1.15,1,1.1],r),oTC(.32,.34,.07,0x5a3a20,sx*.62,.94,0,10,[1.1,1,1.05],r),oTC(.306,.31,.03,ORC_GOLD,sx*.636,.972,0,10,[1.15,1,1.1],r),
  oHS(.25,shade_(PD,.72),sx*.74,.82,0,[1.05,.8,1.1],[0,0,-sx*.62]),oball(.085,ORC_GOLD,sx*.64,1.02,.28,[1,1,.7]));
 spike(G,[sx*.68,1.16,0],[sx*.45,1,0],.4,.09,TUSK,7);
 for(const z of[-.16,.16])spike(G,[sx*.74,1.08,z],[sx*.8,.8,z*2.2],PK?.3:.22,.055,PK?0xd8dce4:TUSK,6);
 if(PK)for(let k=0;k<6;k++){const a=k/5*PI-PI/2;G.add(oball(.035,0xd8dce4,sx*(.62+Math.sin(a)*.05),.94,Math.sin(a)*.34))}
 up.add(G)}
