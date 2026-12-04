// Monster models in a Warcraft 3 style: chunky silhouettes, oversized weapons and a hand-painted look
// (vertex-painted gradients plus a brush noise in the shader). Purely cosmetic: sizes, radii and stats stay in types.js.
// Humanoids expose the same bones as fig() so anim() and the ragdolls drive them; +z is the front.

// --- Painted material ---
const PAINT_GLSL=`varying vec3 vP;
float mh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float mn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 float a=mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y);
 float b=mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y);
 return mix(a,b,f.z);}
`;
// Orc skin/leather: soft blotches, pore-scale grain and a fake emboss (noise sampled with a light-ward offset), tuned to read at game scale.
const ORC_GLSL=`{float b=mn(vP*4.5),n=mn(vP*22.);
 float bump=(mn(vP*22.+vec3(.3,.45,.2))-n)*2.2;
 diffuseColor.rgb*=(.92+.16*b)*(1.+.3*bump)*(.94+.12*n);
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.07,1.,.88),n*.5);}
 `;
function paintMat(m,K=1,key='paint',frag){m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;').replace('#include <lights_lambert_vertex>','#include <lights_lambert_vertex>\n{float rr=1.-clamp(normalize(transformedNormal).z,0.,1.);vLightFront+=vec3(1.,.8,.5)*(.7*rr*rr*rr);vLightFront=vLightFront*.9+vec3(.05,.065,.11)*(1.-vLightFront);}');
  s.fragmentShader=PAINT_GLSL+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+(frag||'diffuseColor.rgb*=1.+'+K.toFixed(2)+'*(.42*mn(vP*9.)+.18*mn(vP*vec3(26.,11.,26.))-.3);'))};
 m.customProgramCacheKey=()=>key;return m}
const MPT=paintMat(new THREE.MeshLambertMaterial({vertexColors:true})),MPF=paintMat(new THREE.MeshLambertMaterial({vertexColors:true,emissive:HIT_FLASH})),
 MPO=paintMat(new THREE.MeshLambertMaterial({vertexColors:true}),.35,'paintO2',ORC_GLSL),
 MPR=paintMat(new THREE.MeshLambertMaterial({vertexColors:true,color:0xff6a5a,emissive:0x550800}));
// Warm light from above, cool shadows underneath, soft blotches of pigment.
function monTint(v,n,c){sat(c,.72);c.multiplyScalar(.92);const m=fbm(v.x*5+v.y*3+11,v.z*5-v.y*4+7,3),up=Math.max(0,n.y),dn=Math.max(0,-n.y);
 c.multiplyScalar(.48+m*1.0+Math.max(-.12,Math.min(.12,v.y*.18)));c.r*=1+up*.2-dn*.34;c.g*=1+up*.15-dn*.34;c.b*=1+up*.04-dn*.22;
 if(n.z>0)c.multiplyScalar(1+n.z*.05);
 // Heavier painted shading: darker toward the ground, shadowed far side, deep crevices under overhangs (pauldrons, brow, belt).
 c.multiplyScalar((.7+.3*Math.min(1,Math.max(0,v.y/1.7)))*1.3);if(n.x>0)c.multiplyScalar(1-n.x*.22);if(n.y<.2)c.multiplyScalar(.86+.14*Math.max(0,n.y+.5)/.7);c.r*=1.04;c.b*=.96}
// Orc look: flat saturated colors with a gentle top light, so the faceted normals carry the shading.
function orcTint(v,n,c){sat(c,1.12);const m=fbm(v.x*4+3,v.z*4-v.y*3+9,2);c.multiplyScalar(.9+m*.2);c.multiplyScalar(n.y>0?1+n.y*.12:1+n.y*.3);c.multiplyScalar(.82+.28*Math.min(1,Math.max(0,v.y/1.7)))}
const faceted=G=>{const F=G.toNonIndexed();F.computeVertexNormals();return F};
// Merges every opaque piece of each bone into one painted mesh (plus one unlit mesh for glowing bits).
function monBake(root,key,facet,tint){const bones=[root];root.traverse(o=>{if(o.userData.bone)bones.push(o)});
 bones.forEach((bone,bi)=>{const lit=[],unlit=[];
  (function walk(o,mx){for(const ch of o.children){if(ch.userData.bone)continue;ch.updateMatrix();const m=mx.clone().multiply(ch.matrix);if(bakeable(ch))(ch.material.isMeshBasicMaterial?unlit:lit).push([ch,m]);walk(ch,m)}})(bone,new THREE.Matrix4());
  for(const[parts,mat]of[[lit,facet?MPO:MPT],[unlit,VB]]){if(!parts.length)continue;const lm=mat!==VB;const G=memo('mon'+key+'_'+bi+mat.type+(facet?'F':''),()=>{const g=merge(parts,lm?(tint||(facet?orcTint:monTint)):null);return facet==='f'&&lm?faceted(g):g});for(const[m]of parts)m.parent.remove(m);const baked=casts(new THREE.Mesh(G,mat));baked.userData.baked=1;bone.add(baked)}})}
// A single translucent mesh made of many pieces (ghost robes, slime), so the whole shape fades together.
function veil(key,pieces,opacity,emissive,tint,depthWrite=false){const G=memo('veil'+key,()=>{const parts=pieces().map(m=>{m.updateMatrix();return[m,m.matrix]});return merge(parts,tint||monTint)});
 const mat=own(new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,opacity,emissive,depthWrite}));mat.userData.em=emissive;return new THREE.Mesh(G,mat)}

// --- Shape helpers ---
const ball=(r,c,x,y,z,sc,rot)=>shp(mesh(geo('Sphere',r,14,10),c,x,y,z),sc,rot);
const rock=(r,c,x,y,z,sc,rot)=>shp(mesh(geo('Dodecahedron',r,0),c,x,y,z),sc,rot);
const spike=(par,a,dir,len,r,c,s=6)=>{const A=V(...a),d=V(...dir).normalize(),m=CN(r,len,s,c,A.x+d.x*len/2,A.y+d.y*len/2,A.z+d.z*len/2);m.quaternion.setFromUnitVectors(_GY,d);par.add(m);return m};
const glowBit=(r,c,x,y,z,sc)=>shp(mesh(geo('Sphere',r,6,5),0,x,y,z,MB(c)),sc);
const boneG=(x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.userData.bone=1;return g};
const shade_=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();
// Curved blade: a flat tapered strip along pts (in the y/z plane of the weapon).
function blade(par,pts,w,c,edge){const n=pts.length-1;for(let i=0;i<n;i++){const[y0,z0]=pts[i],[y1,z1]=pts[i+1],dy=y1-y0,dz=z1-z0,l=Math.hypot(dy,dz),a=Math.atan2(-dy,dz),k=1-i/pts.length*.55,my=(y0+y1)/2,mz=(z0+z1)/2;
  par.add(shp(B(.035,w*k,l+.04,c,0,my,mz),null,[a,0,0]),shp(B(.02,.025,l+.04,edge,0,my+w*k/2*Math.cos(a),mz+w*k/2*Math.sin(a)),null,[a,0,0]))}
 const[y1,z1]=pts[n],[y0,z0]=pts[n-1];spike(par,[0,y1,z1],[0,y1-y0,z1-z0],.2,w*.32,edge,4)}

// Stand-in for userData.body on models with nothing that swells or fades (the AI still resets its scale).
const bodyStub=()=>mesh(geo('Box',.01,.01,.01),0);
// --- Hand weapons (grip at y -.65 of the arm bone, pointing +z) ---
const WY=-.65;
const MWEAP={
 // Goblin's jagged, rusty cleaver-dagger.
 shiv(g){g.add(rod(g,[0,WY,-.08],[0,WY,.18],.045,.045,0x4a2c18),TC(.06,.06,.05,0x8a6a30,0,WY,.2,8,null,[PI/2,0,0]),ball(.065,0x8a6a30,0,WY,-.1));
  blade(g,[[WY,.2],[WY-.01,.45],[WY+.03,.66],[WY+.12,.8]],.15,0x8a8478,0xd8d4c8);for(const z of[.35,.52])spike(g,[0,WY-.07,z],[0,-.5,-1],.1,.035,0x9a948a,4);g.add(ball(.03,0x7a3a1a,.02,WY,.5))},
 // Skeleton warrior's ancient notched sword.
 rustSword(g){rod(g,[0,WY,-.1],[0,WY,.2],.045,.04,0x3a2418);g.add(ball(.07,0x6a5028,0,WY,-.12),B(.09,.34,.07,0x8a6a30,0,WY,.23));
  for(const s of[-1,1])spike(g,[0,WY+s*.16,.23],[0,s,.7],.16,.04,0x8a6a30,5);
  g.add(B(.04,.17,.78,0x7c786e,0,WY,.66),B(.05,.04,.74,0x4a4640,0,WY,.64),B(.02,.025,.76,0xcfd4d8,0,WY+.09,.66),B(.02,.025,.76,0xcfd4d8,0,WY-.09,.66),ball(.04,0x8a4a22,.025,WY+.04,.5),ball(.035,0x8a4a22,-.02,WY-.03,.85));
  const t=CN(.095,.3,4,0xb8bcc0,0,WY,1.2);t.rotation.x=PI/2;t.scale.z=.25;g.add(t)},
 // Ogre's tree-trunk club with iron bands and spikes.
 club(g){rod(g,[0,WY,-.2],[0,WY,.55],.08,.12,0x5a3a20,8);rod(g,[0,WY,.55],[0,WY,1.45],.13,.3,0x6b4626,9);g.add(ball(.3,0x6b4626,0,WY,1.45,[1,1,.8]),ball(.1,0x4a2e16,0,WY,-.22));
  for(const[z,r]of[[.82,.205],[1.38,.31]])g.add(TC(r,r,.12,0x54565e,0,WY,z,10,null,[PI/2,0,0]));
  for(let i=0;i<6;i++){const a=i*PI/3;spike(g,[Math.cos(a)*.27,WY+Math.sin(a)*.27,1.38],[Math.cos(a),Math.sin(a),.1],.24,.065,0xc8c4b8);spike(g,[Math.cos(a+.5)*.22,WY+Math.sin(a+.5)*.22,1.1],[Math.cos(a+.5),Math.sin(a+.5),0],.14,.045,0xb0ac9c)}
  spike(g,[0,WY,1.66],[0,0,1],.28,.08,0xc8c4b8);for(let i=0;i<4;i++)g.add(TC(.095,.095,.045,0x2e1c10,0,WY,-.1+i*.08,8,null,[PI/2,0,0]))},
 // Minotaur's double-bladed great axe.
 greatAxe(g){rod(g,[0,WY,-.35],[0,WY,1.35],.065,.075,0x4a2c18,8);for(const z of[-.3,-.05,.2,.95])g.add(TC(.095,.095,.07,0x8a6a30,0,WY,z,8,null,[PI/2,0,0]));
  for(const s of[-1,1])blade(g,[[WY+s*.12,.9],[WY+s*.3,1],[WY+s*.34,1.2],[WY+s*.2,1.42]],.34,0x62666e,0xd0d4dc);
  g.add(B(.09,.3,.3,0x54565e,0,WY,1.15));spike(g,[0,WY,1.34],[0,0,1],.3,.07,0xc8c4b8)},
 // Dart goblin's long carved blowpipe with feathers.
 blowpipe(g){rod(g,[0,WY,-.25],[0,WY,.95],.035,.045,0x9a8038,8);for(const z of[-.2,.1,.5,.9])g.add(TC(.058,.058,.05,0x5a2a4a,0,WY,z,8,null,[PI/2,0,0]));
  for(const[sx,c]of[[1,0xd84028],[-1,0x30a0b0]]){rod(g,[0,WY,.5],[sx*.08,WY-.14,.5],.008,.008,0x2a1a10,4);g.add(ball(.5,c,sx*.09,WY-.27,.5,[.06,.28,.12],[0,0,sx*.25]))}},
 // Skeleton archer's bone-reinforced bow.
 boneBow(g){const y=WY-.07;g.add(B(.1,.12,.26,0x3a2414,0,y,0));
  for(const s of[1,-1]){bend(g,[[0,y,s*.12],[0,y+.06,s*.4],[0,y+.2,s*.64],[0,y+.3,s*.78],[0,y+.24,s*.9]],.055,.022,0x6a4428,6);
   spike(g,[0,y+.06,s*.4],[0,-1,s*.3],.14,.04,0xd8ccac,5);spike(g,[0,y+.2,s*.64],[0,-1,s*.5],.12,.032,0xd8ccac,5);g.add(ball(.05,0xd8ccac,0,y+.3,s*.78))}
  g.add(B(.012,.012,1.76,0xe8e8d8,0,y+.25,0))}};

// --- Humanoid rig shared by goblins, skeletons and the ogre ---
function rig(y,key,o,build){const g=new THREE.Group(),up=boneG(0,.75),hd=boneG(0,1.3),ax=o.ax||.56;
 const lL=boneG(-(o.lx||.22),.72),lR=boneG(o.lx||.22,.72),aL=boneG(-ax,.87),wp=boneG(ax,.87);
 g.add(blob(o.shadow||.7),lL,lR,up);up.add(hd,aL,wp);
 const w=new THREE.Group();w.userData.hand=1;if(o.weapon){MWEAP[o.weapon](w);wp.add(w)}
 build({g,up,hd,aL,wp,lL,lR,arms:[[aL,-1],[wp,1]],legs:[[lL,-1],[lR,1]]});
 const fL=joint(aL,ELBOW),fR=joint(wp,ELBOW),sL=joint(lL,KNEE),sR=joint(lR,KNEE);
 g.scale.setScalar(y.s);monBake(g,key);g.userData={lL,lR,wp,aL,up,hd,lance:null,ax,fL,fR,sL,sR};return g}
// Muscular limbs. Pieces above y -.33 (arm) / -.28 (leg) stay on the upper bone, the rest bends with the joint.
function brawnArm(a,sx,sk,t=1,hand=1){a.add(ball(.19*t,sk,sx*.02,-.02,0,[1,1.05,1]),rod(a,[0,-.02,0],[0,-.36,0],.15*t,.1*t,sk,8),ball(.14*t,sk,sx*.02,-.18,.03,[1,1.3,1]),
  ball(.105*t,sk,0,-.37,0),rod(a,[0,-.37,0],[0,-.6,0],.13*t,.1*t,sk,8),ball(.15*t,sk,0,-.44,0,[1,1.3,1]),
  ball(.145*hand,sk,0,-.68,.01,[1,1.05,1.1]),ball(.07*hand,sk,-sx*.1*hand,-.64,.1*hand));
 for(let i=-1;i<=1;i++){a.add(ball(.052*hand,sk,i*.075*hand,-.76,.09*hand));spike(a,[i*.075*hand,-.78,.12*hand],[0,-.6,1],.09*hand,.024*hand,0x2a2014,4)}}
function brawnLeg(l,sk,t=1){l.add(rod(l,[0,0,0],[0,-.31,.02],.18*t,.11*t,sk,8),ball(.15*t,sk,0,-.12,.03,[1,1.4,1]),
  ball(.11*t,sk,0,-.34,.04),rod(l,[0,-.36,.02],[0,-.6,0],.12*t,.085*t,sk,8),ball(.13*t,sk,0,-.43,-.03,[1,1.3,1]),
  ball(.15*t,sk,0,-.63,.08,[1.05,.65,1.45]));
 for(let i=-1;i<=1;i++){l.add(ball(.062*t,sk,i*.085*t,-.66,.27*t));spike(l,[i*.085*t,-.66,.3*t],[0,-.2,1],.1,.028,0x2a2014,4)}}
// Ragged cloth flaps hanging all around a belt.
function rags(up,c,rx,rz,y,len,n=9){for(let i=0;i<n;i++){const a=i/n*PI*2,h=len*(.65+hsh(i,n)*.6),m=B(rx*1.8*PI/n,h,.035,i%2?c:shade_(c,.75),Math.sin(a)*rx,y-h/2,Math.cos(a)*rz);m.rotation.order='YXZ';m.rotation.set(-.18,a,0);up.add(m);
  const t=CN(rx*.9*PI/n,.14,3,i%2?c:shade_(c,.75),Math.sin(a)*(rx+h*.18),y-h-.05,Math.cos(a)*(rz+h*.18));t.rotation.order='YXZ';t.rotation.set(PI,a,0);t.scale.z=.15;up.add(t)}}

// --- Goblins ---
function goblinHead(hd,sk,eye,o={}){const dk=shade_(sk,.7),Y=-.06,Z=.14;
 hd.add(ball(.32,sk,0,Y+.1,Z-.04,[1.05,.95,1]),ball(.2,sk,0,Y-.12,Z+.1,[1.2,.75,1]),rod(hd,[-.24,Y+.17,Z+.2],[0,Y+.12,Z+.28],.055,.075,dk),rod(hd,[0,Y+.12,Z+.28],[.24,Y+.17,Z+.2],.075,.055,dk));
 // Long hooked nose.
 bend(hd,[[0,Y+.1,Z+.27],[0,Y+.02,Z+.43],[0,Y-.08,Z+.5]],.065,.028,sk,7);hd.add(ball(.045,sk,0,Y-.06,Z+.47),ball(.025,0x7a9a30,.04,Y+.03,Z+.4));
 // Wide grin with crooked fangs.
 hd.add(ball(.14,0x2a0c08,0,Y-.14,Z+.22,[1.35,.38,.55]));
 for(const[x,h,u]of[[-.13,.1,1],[-.07,.055,-1],[-.02,.05,1],[.05,.055,-1],[.12,.11,1],[.09,.04,-1]])spike(hd,[x,Y-.14-u*.045,Z+.3],[0,u,.15],h,.024,0xf0e4c0,4);
 for(const sx of[-1,1]){hd.add(ball(.065,0x180a04,sx*.12,Y+.07,Z+.24,[1.2,.85,.6]),glowBit(.045,eye,sx*.12,Y+.07,Z+.28,[1.15,.8,.6]),glowBit(.016,0x200800,sx*.115,Y+.07,Z+.31));
  // Huge notched ears.
  bend(hd,[[sx*.26,Y+.08,Z-.04],[sx*.48,Y+.16,Z-.1],[sx*.72,Y+.3,Z-.2]],.1,.012,sk,7);bend(hd,[[sx*.3,Y+.08,Z],[sx*.48,Y+.14,Z-.05],[sx*.62,Y+.22,Z-.1]],.055,.008,0xb87858,5);
  spike(hd,[sx*.4,Y+.08,Z-.07],[sx*.5,-1,0],.14,.06,sk,5);
  const r=mesh(geo('Torus',.055,.014,5,10),0xd8b040,sx*.45,Y,Z-.07);hd.add(r);hd.add(ball(.075,dk,sx*.2,Y-.05,Z+.16))}
 if(!o.bald){for(let i=0;i<5;i++)spike(hd,[0,Y+.36-i*i*.012,Z+.08-i*.09],[0,1,-.5-i*.15],.22-i*.018,.045,0x241408,4)}}
function goblinBody(R,sk,cloth,eye,o){const{up,hd,lL,lR,arms,legs}=R,LT=0x5a3418,LD=0x34200e,GD=0xc89a40;
 for(const[l]of legs){brawnLeg(l,sk,.85);l.add(TC(.17,.14,.2,cloth,0,-.1,0,8),TC(.125,.11,.17,LT,0,-.48,0,8),TC(.132,.132,.03,LD,0,-.43,0,8),TC(.122,.122,.03,LD,0,-.53,0,8))}
 // Scrawny belly, hunched back and a stitched leather vest.
 up.add(ball(.28,sk,0,.18,.04,[1,1,.85]),ball(.36,sk,0,.52,.06,[1.15,1,.82],[.3,0,0]),ball(.3,sk,0,.72,-.12,[1.3,.8,.9]),
  TC(.37,.31,.46,LT,0,.42,-.07,10,[1.1,1,.78],[.18,0,0]),rod(up,[0,.7,.14],[0,1.2,.12],.17,.13,sk,8),
  TC(.33,.34,.11,LD,0,.12,.01,10,[1,1,.85]),B(.15,.12,.06,GD,0,.12,.31),B(.07,.05,.03,LD,0,.12,.35));
 bend(up,[[-.34,.88,.12],[-.1,.62,.36],[.16,.36,.31],[.3,.14,.24]],.045,.045,LD,5);
 for(let i=0;i<4;i++)up.add(ball(.028,GD,-.2+i*.13,.72-i*.14,.35-i*i*.006));
 rags(up,cloth,.33,.27,.07,.3,9);
 up.add(ball(.13,LT,-.33,.02,.18,[1,1.15,.8]),ball(.1,0x7a6a48,.32,.01,.2,[1,1.2,.9]),TC(.05,.07,.05,LD,-.33,.15,.18,6));
 for(const[a,sx]of arms){brawnArm(a,sx,sk,.82,.95);a.add(TC(.12,.11,.16,LT,0,-.55,0,8),TC(.128,.128,.03,GD,0,-.49,0,8))}
 // One spiked scrap-iron shoulder guard.
 up.add(HS(.23,0x6a6c72,-.58,.94,0,[1.15,1,1.15],[0,0,.4]),TC(.24,.25,.045,0x8a6a30,-.58,.93,0,10,[1.15,1,1.15],[0,0,.4]));
 spike(up,[-.62,1.1,0],[-.6,1,0],.26,.06,0xd8d0bc);spike(up,[-.7,1.02,.12],[-1,.7,.4],.18,.045,0xd8d0bc);
 goblinHead(hd,sk,eye,o)}
function goblinFig(y){const sk=0x55802c;return rig(y,'goblin',{weapon:'shiv'},R=>goblinBody(R,sk,y.o.cloth,y.o.eye,{}))}
// Dart blower: hooded in purple, painted face, dart quiver on the back.
function dartFig(y){const sk=0x688a34,CL=y.o.cloth;return rig(y,'dart',{weapon:'blowpipe'},R=>{goblinBody(R,sk,CL,y.o.eye,{bald:1});const{up,hd}=R;
 hd.add(HS(.35,CL,0,.06,.07,[1.08,1.05,1.12],[-.25,0,0]),TC(.355,.37,.06,0xc89a40,0,.12,.1,12,[1.08,1,1.1],[-.25,0,0]));spike(hd,[0,.3,-.08],[0,.3,-1],.45,.17,CL,7);
 for(let i=-2;i<=2;i++){const f=new THREE.Group();f.position.set(i*.12,.34-Math.abs(i)*.03,.2);f.rotation.set(-.55,0,-i*.28);f.add(ball(.5,[0xd84028,0xe8b030,0x30a0b0][Math.abs(i)],0,.2,0,[.1,.42,.04]),ball(.5,0x201008,0,.38,0,[.06,.12,.045]));hd.add(f)}
 for(const sx of[-1,1])hd.add(B(.14,.028,.02,0xf0e8d0,sx*.18,-.08,.37),B(.028,.1,.02,0xd84028,sx*.23,-.14,.36));
 const q=new THREE.Group();q.position.set(.2,.62,-.36);q.rotation.set(-.2,0,-.45);q.add(TC(.12,.09,.55,0x5a3418,0,0,0,9),TC(.13,.13,.05,0xc89a40,0,.26,0,9));
 for(let i=0;i<7;i++){const a=i*.9,x=Math.cos(a)*.065,z=Math.sin(a)*.065;q.add(TC(.012,.012,.26,0xc8a870,x,.36,z,4),ball(.035,i%2?0x60e030:0xd84028,x,.5,z,[1,1.8,1]))}up.add(q)})}

// --- Skeletons ---
const BONE=0xd9cfb2,BONE_D=0x9a8c6c;
function skull(hd,eye){const Y=.02;hd.add(ball(.27,BONE,0,Y+.1,-.02,[1,.98,1.08]),ball(.19,BONE,0,Y-.04,.11,[1.15,.75,1]),rod(hd,[-.21,Y+.13,.19],[0,Y+.09,.25],.045,.055,BONE),rod(hd,[0,Y+.09,.25],[.21,Y+.13,.19],.055,.045,BONE));
 for(const sx of[-1,1]){hd.add(ball(.08,0x07080c,sx*.1,Y+.03,.2,[1.1,1,.7]),glowBit(.034,eye,sx*.1,Y+.03,.26),glowBit(.015,0xffffff,sx*.1,Y+.03,.29),ball(.075,BONE,sx*.17,Y-.06,.16,[1,.7,1]))}
 spike(hd,[0,Y-.09,.27],[0,1,.05],.09,.038,0x07080c,3);
 // Upper teeth and a hanging jaw.
 hd.add(ball(.12,0x14100c,0,Y-.15,.15,[1.2,.5,.8]));
 for(let i=-3;i<=3;i++){hd.add(B(.028,.05,.025,0xf0e8d0,i*.036,Y-.125,.27-i*i*.004),B(.026,.04,.025,0xe0d4b8,i*.034,Y-.2,.26-i*i*.004))}
 hd.add(rod(hd,[-.17,Y-.1,.05],[-.11,Y-.23,.2],.035,.035,BONE),rod(hd,[.17,Y-.1,.05],[.11,Y-.23,.2],.035,.035,BONE),rod(hd,[-.11,Y-.23,.22],[.11,Y-.23,.22],.045,.045,BONE));
 rod(hd,[.04,Y+.35,.06],[.13,Y+.22,.2],.008,.008,0x4a3c28,4);rod(hd,[.13,Y+.22,.2],[.09,Y+.15,.25],.008,.008,0x4a3c28,4)}
function skelBody(R,eye){const{up,hd,arms,legs}=R;
 for(const[l]of legs){l.add(ball(.1,BONE,0,0,0),rod(l,[0,0,0],[0,-.3,.02],.065,.05,BONE),ball(.085,BONE,0,-.33,.03),ball(.05,BONE_D,0,-.33,.11),rod(l,[-.025,-.36,.02],[-.025,-.6,0],.045,.035,BONE),rod(l,[.045,-.36,0],[.02,-.6,-.02],.025,.022,BONE_D),ball(.065,BONE,0,-.61,0),B(.17,.065,.14,BONE,0,-.65,.07));
  for(let i=-1;i<=1;i++)rod(l,[i*.045,-.66,.1],[i*.075,-.68,.27],.027,.017,BONE,5)}
 // Pelvis, spine and a real ribcage.
 for(const sx of[-1,1])up.add(ball(.15,BONE,sx*.13,.03,0,[1,.8,.55],[0,0,sx*.5]),ball(.07,0x1a1410,sx*.12,.02,.07,[1,1,.4]));
 up.add(B(.13,.15,.11,BONE_D,0,-.02,0));
 for(let i=0;i<9;i++){const yy=.1+i*.11;up.add(ball(.065,i%2?BONE:BONE_D,0,yy,-.07-Math.sin(i/8*PI)*.07,[1.1,.8,1]));spike(up,[0,yy,-.12-Math.sin(i/8*PI)*.07],[0,-.2,-1],.09,.03,BONE_D,4)}
 for(let r=0;r<4;r++){const yy=.52+r*.13,w=.25+Math.sin((r+1)/5*PI)*.12;for(const sx of[-1,1])bend(up,[[sx*.05,yy+.03,-.17],[sx*w*.9,yy,-.1],[sx*w,yy-.04,.08],[sx*w*.55,yy-.08,.22],[sx*.04,yy-.04,.24]],.037,.024,BONE,5)}
 up.add(rod(up,[0,.48,.23],[0,.9,.23],.035,.05,BONE_D),ball(.12,0x120e0a,0,.66,-.03,[1.2,1.5,.7]),glowBit(.045,eye,0,.66,.05),rod(up,[0,.94,-.08],[0,1.2,0],.06,.055,BONE));
 for(const sx of[-1,1])rod(up,[0,.97,.18],[sx*.46,.95,.02],.045,.04,BONE);
 for(const[a,sx]of arms){a.add(ball(.115,BONE,0,0,0),rod(a,[0,0,0],[0,-.34,0],.055,.045,BONE),ball(.075,BONE,0,-.36,0),rod(a,[-.028,-.38,0],[-.028,-.62,0],.038,.03,BONE),rod(a,[.032,-.38,0],[.028,-.62,0],.028,.024,BONE_D),ball(.075,BONE,0,-.66,0,[1.1,.8,.8]));
  for(let i=-1;i<=1;i++)bend(a,[[i*.045,-.68,.02],[i*.06,-.76,.08],[i*.055,-.74,.14]],.024,.012,BONE,5);rod(a,[-sx*.05,-.66,.02],[-sx*.1,-.69,.11],.026,.016,BONE,5)}
 skull(hd,eye)}
// Skeleton archer: rotten hood and cloak, bone quiver.
function archerFig(y){return rig(y,'archer',{weapon:'boneBow',ax:.56},R=>{skelBody(R,y.o.eye);const{up,hd,aL}=R,HC=0x3a4228,HD=0x252a1a,LT=0x5a3a22;
 hd.add(HS(.34,HC,0,.14,-.04,[1.05,1.1,1.12],[-.18,0,0]),ball(.32,HC,0,.02,-.14,[1.05,1.05,.95]),TC(.35,.36,.045,HD,0,.15,-.04,12,[1.05,1,1.12],[-.18,0,0]));spike(hd,[0,.34,-.2],[0,.2,-1],.4,.15,HC,6);
 up.add(TC(.34,.52,.28,HC,0,.98,-.1,10,[1.15,1,.75]),TC(.36,.56,1.05,HD,0,.4,-.3,9,[1,1,.16],[.16,0,0]));
 for(let i=-3;i<=3;i++)spike(up,[i*.14,-.1+hsh(i,2)*.12,-.4],[i*.05,-1,0],.24,.07,HD,3);
 up.add(TC(.24,.27,.09,LT,0,.11,0,10,[1,1,.75]),B(.1,.09,.04,0x8a6a30,0,.11,.2));rags(up,HC,.25,.19,.08,.34,7);
 boneQuiver(up);aL.add(TC(.085,.075,.2,LT,0,-.5,0,8),TC(.092,.092,.025,0x8a6a30,0,-.43,0,8),TC(.083,.083,.025,0x8a6a30,0,-.57,0,8))})}
// Skeleton warrior: horned rusty helm, one pauldron, torn tabard, notched sword and round shield.
function warriorFig(y){return rig(y,'warrior',{weapon:'rustSword',ax:.56},R=>{skelBody(R,y.o.eye);const{up,hd,aL,wp,legs}=R,IR=0x5e6068,RU=0x7a4a2a,BZ=0x8a6a30,RD=0x7a1c18;
 hd.add(HS(.31,IR,0,.17,-.02,[1.04,1,1.12]),TC(.32,.325,.065,BZ,0,.18,-.02,12,[1.04,1,1.12]),B(.055,.2,.04,IR,0,.1,.33),ball(.06,RU,.16,.32,.14,[1,.5,1]));
 bend(hd,[[0,.46,.2],[0,.52,-.02],[0,.42,-.26]],.045,.03,BZ,5);
 for(const sx of[-1,1])bend(hd,[[sx*.28,.24,0],[sx*.46,.3,.02],[sx*.55,.47,.08],[sx*.5,.62,.15]],.08,.012,0xe0d4b0,6);
 up.add(HS(.27,IR,.6,.96,0,[1.2,1,1.2],[0,0,-.38]),TC(.28,.29,.05,BZ,.6,.95,0,10,[1.2,1,1.2],[0,0,-.38]),HS(.22,RU,.68,.82,0,[1.1,.8,1.15],[0,0,-.65]));
 spike(up,[.64,1.17,0],[.5,1,0],.3,.065,0xd8d0bc);
 up.add(TC(.24,.28,.09,0x3a2414,0,.1,0,10,[1,1,.78]),ball(.075,BONE,0,.1,.22,[1,1,.7]),B(.3,.56,.035,RD,0,-.22,.23),B(.3,.5,.035,RD,0,-.19,-.2),B(.05,.5,.02,BZ,0,-.2,.255));
 for(let i=-1;i<=1;i++)spike(up,[i*.1,-.5,.23],[0,-1,0],.16+(i?0:.07),.055,RD,3);
 bend(up,[[.4,.98,.12],[.12,.66,.3],[-.2,.28,.22]],.04,.04,0x3a2414,5);
 for(const a of[aL,wp])a.add(TC(.095,.085,.2,IR,0,-.5,0,8),TC(.1,.1,.03,BZ,0,-.42,0,8));
 for(const[l]of legs)l.add(TC(.09,.075,.22,IR,0,-.49,.01,8),ball(.075,BZ,0,-.33,.11,[1,1,.7]));
 // Battered round shield on the off hand.
 const s=new THREE.Group();s.userData.hand=1;s.position.set(-.13,-.55,.12);s.rotation.y=-.55;const F=[PI/2,0,0];
 s.add(TC(.43,.43,.06,0x5a3a20,0,0,0,14,null,F),mesh(geo('Torus',.42,.045,6,18),IR,0,0,.02),TC(.17,.17,.08,RD,0,0,.03,12,null,F),ball(.12,IR,0,0,.07,[1,1,.75]));spike(s,[0,0,.13],[0,0,1],.18,.05,0xd8d0bc);
 for(const x of[-.22,0,.22])s.add(B(.015,.72-Math.abs(x),.01,0x2e1c10,x+.09,0,.036));
 for(let i=0;i<8;i++){const a=i*PI/4;s.add(ball(.035,BZ,Math.cos(a)*.42,Math.sin(a)*.42,.065))}aL.add(s)})}

// --- Ogre brute ---
function ogreFig(y){const sk=0x765262,dk=shade_(sk,.7),BL=0x96747a,LT=0x4a2c1a,IR=0x585a64,GD=0xb88a38,BN=0xe4d8b8;
 return rig(y,'ogre',{weapon:'club',ax:.8,lx:.28,shadow:1},({up,hd,arms,legs})=>{
  for(const[l,sx]of legs){brawnLeg(l,sk,1.25);l.add(TC(.25,.2,.24,y.o.cloth,0,-.1,0,9),TC(.16,.14,.2,LT,0,-.5,0,9),TC(.17,.17,.04,IR,0,-.44,0,9))}
  // Huge gut and a barrel chest over a hunched back.
  up.add(ball(.47,sk,0,.28,.06,[1.05,.95,.95]),ball(.35,BL,0,.24,.22,[1,.95,.8]),ball(.06,dk,0,.2,.5),ball(.34,sk,-.24,.76,.06,[1.1,.85,.9]),ball(.34,sk,.24,.76,.06,[1.1,.85,.9]),ball(.52,sk,0,.8,-.14,[1.35,.95,.88]),ball(.3,sk,-.38,1.04,-.12,[1.2,.8,1]),ball(.3,sk,.38,1.04,-.12,[1.2,.8,1]));
  for(let i=0;i<6;i++)up.add(ball(.07,dk,(hsh(i,5)-.5)*.8,.7+hsh(i,9)*.45,-.56+hsh(i,2)*.06,[1,1,.5]));
  // War harness, chain and a skull buckle.
  bend(up,[[.56,1.12,.14],[.24,.88,.39],[-.16,.56,.45],[-.42,.24,.35]],.04,.04,LT,6);bend(up,[[.56,1.12,.14],[.3,1,-.54],[-.2,.55,-.57],[-.42,.2,-.27]],.04,.04,LT,6);
  [[-.4,1.02,.28],[-.28,.89,.38],[-.14,.8,.42],[.02,.76,.44],[.18,.8,.42]].forEach(([x,yy,z],i)=>up.add(mesh(geo('Torus',.07,.022,5,9),IR,x,yy,z).rotateY(i%2*1.2)));
  up.add(TC(.47,.49,.17,LT,0,.04,.01,12,[1.05,1,.98]),ball(.15,BN,0,.05,.5,[1,1.05,.65]),B(.13,.07,.06,BN,0,-.08,.52),ball(.04,0x14080c,-.055,.07,.595),ball(.04,0x14080c,.055,.07,.595));
  for(const sx of[-1,1])bend(up,[[sx*.1,.14,.55],[sx*.24,.2,.54],[sx*.3,.34,.5]],.045,.008,BN,5);
  rags(up,y.o.cloth,.47,.43,0,.4,11);
  for(const[a,sx]of arms){brawnArm(a,sx,sk,1.4,1.4);a.add(TC(.2,.18,.24,LT,0,-.52,0,10),TC(.215,.215,.05,IR,0,-.43,0,10),TC(.195,.195,.05,IR,0,-.62,0,10),TC(.175,.19,.07,IR,0,-.19,0,10));
   for(let i=0;i<4;i++){const q=i*PI/2+.4;spike(a,[Math.cos(q)*.19,-.52,Math.sin(q)*.19],[Math.cos(q),0,Math.sin(q)],.17,.045,BN)}}
  // One massive spiked iron pauldron, a trophy-skull one on the other side.
  up.add(HS(.44,IR,-.82,1.02,0,[1.15,1,1.2],[0,0,.4]),mesh(geo('Torus',.45,.05,6,18),GD,-.82,1.02,0).rotateY(.0).rotateX(PI/2).rotateY(.4),HS(.36,0x44464e,-.96,.86,0,[1.1,.8,1.15],[0,0,.7]));
  for(const[dx,dy,dz,l]of[[-.5,1,0,.48],[-1,.55,.4,.36],[-1,.55,-.4,.36],[0,1,.5,.28]])spike(up,[-.82+dx*.3,1.1+dy*.24,dz*.34],[dx,dy,dz],l,.095,BN);
  up.add(ball(.24,BN,.82,1.12,.04,[1,.95,1.05]),B(.2,.12,.14,BN,.82,.95,.17),ball(.065,0x120608,.75,1.13,.26),ball(.065,0x120608,.9,1.13,.26),HS(.36,LT,.8,.98,0,[1.15,.7,1.2],[0,0,-.4]));
  for(const sx of[-1,1])bend(up,[[.82+sx*.18,1.22,0],[.82+sx*.34,1.38,.04],[.82+sx*.34,1.56,.14]],.065,.01,0xc8b890,6);
  // Small brutish head sunk between the shoulders.
  const Y=-.1,Z=.24;
  hd.add(ball(.29,sk,0,Y+.12,Z-.04,[1.02,.95,.98]),ball(.28,sk,0,Y-.1,Z+.08,[1.25,.72,1]),rod(hd,[-.25,Y+.18,Z+.17],[0,Y+.12,Z+.27],.075,.1,dk),rod(hd,[0,Y+.12,Z+.27],[.25,Y+.18,Z+.17],.1,.075,dk),
   ball(.09,sk,0,Y+.01,Z+.31,[1.25,.9,1]),ball(.03,0x2a1018,-.05,Y-.02,Z+.39),ball(.03,0x2a1018,.05,Y-.02,Z+.39),mesh(geo('Torus',.055,.016,5,10),GD,0,Y-.06,Z+.4),ball(.15,0x2a0a0c,0,Y-.12,Z+.31,[1.4,.35,.5]),ball(.19,sk,0,Y-.2,Z+.2,[1.25,.55,1]));
  for(let i=-2;i<=2;i++)spike(hd,[i*.06,Y-.085,Z+.37],[0,-1,0],.05,.022,BN,4);
  for(const sx of[-1,1]){hd.add(ball(.055,0x180608,sx*.11,Y+.08,Z+.24,[1.2,.8,.6]),glowBit(.034,y.o.eye,sx*.11,Y+.08,Z+.285,[1.2,.75,.6]));
   bend(hd,[[sx*.15,Y-.17,Z+.34],[sx*.2,Y-.04,Z+.43],[sx*.19,Y+.08,Z+.43]],.055,.01,BN,6);
   bend(hd,[[sx*.2,Y+.28,Z-.04],[sx*.43,Y+.36,Z-.04],[sx*.56,Y+.52,Z+.06],[sx*.52,Y+.68,Z+.2]],.095,.012,0xb8a47c,7);
   for(let i=0;i<3;i++)hd.add(TC(.1-i*.015,.1-i*.015,.025,0x6a5838,sx*(.27+i*.075),Y+.31+i*.025,Z-.04,8,null,[0,0,-sx*1.25]));
   spike(hd,[sx*.27,Y+.07,Z-.06],[sx,.4,-.3],.22,.08,sk,5)}
  for(let i=0;i<4;i++)spike(hd,[0,Y+.38-i*i*.014,Z+.02-i*.11],[0,1,-.5-i*.18],.2,.06,0x1a0c10,5);
 })}

// --- Minotaur: bull head with long horns, shaggy mane, hooves and a great axe. ---
function minoFig(y){const fur=0x6a3a22,dk=0x2e180c,mz=0xa87860,LT=0x3a2414,IR=0x585a64,GD=0xc89a40,HN=0xe4d8b8;
 return rig(y,'mino',{weapon:'greatAxe',ax:.76,lx:.26,shadow:1},({up,hd,arms,legs})=>{
  for(const[l]of legs)l.add(rod(l,[0,0,0],[0,-.31,.06],.22,.13,fur,8),ball(.18,fur,0,-.12,.04,[1,1.35,1]),rod(l,[0,-.33,.06],[0,-.58,-.04],.13,.1,dk,8),TC(.12,.18,.16,0x16100c,0,-.64,.02,9),TC(.135,.14,.05,IR,0,-.53,-.02,9));
  // Wide chest, narrow waist and a hump of dark mane.
  up.add(ball(.34,fur,0,.24,.02,[1,.95,.85]),ball(.36,fur,-.23,.78,.08,[1.1,.9,.9]),ball(.36,fur,.23,.78,.08,[1.1,.9,.9]),ball(.5,fur,0,.76,-.12,[1.3,1,.85]),ball(.42,dk,0,1.06,-.18,[1.35,.85,.95]));
  for(let i=0;i<14;i++)spike(up,[(hsh(i,3)-.5)*.9,.95+hsh(i,7)*.3,-.38],[(hsh(i,5)-.5)*.6,.3,-1],.28,.08,dk,4);
  bend(up,[[.54,1.1,.16],[.2,.82,.42],[-.2,.5,.4],[-.34,.18,.28]],.045,.045,LT,6);
  up.add(TC(.34,.37,.16,LT,0,.06,.01,12,[1.05,1,.9]),ball(.12,GD,0,.07,.33,[1,1,.6]),B(.3,.5,.035,y.o.cloth,0,-.2,.34));
  rags(up,y.o.cloth,.35,.3,.02,.3,10);
  for(const[a,sx]of arms){brawnArm(a,sx,fur,1.3,1.25);a.add(TC(.19,.17,.22,IR,0,-.52,0,10),TC(.2,.2,.04,GD,0,-.43,0,10))}
  for(const sx of[-1,1]){up.add(HS(.3,IR,sx*.7,1.04,0,[1.15,1,1.15],[0,0,-sx*.4]));spike(up,[sx*.74,1.22,0],[sx*.6,1,0],.3,.07,HN)}
  // Bull head: long muzzle, nose ring and sweeping horns.
  const Y=.02,Z=.2;
  hd.add(ball(.3,fur,0,Y+.1,Z,[1.05,1,1]),ball(.2,fur,0,Y-.06,Z+.22,[1,.9,1.15]),ball(.17,mz,0,Y-.12,Z+.37,[1.2,.85,.9]),ball(.035,0x1a0a08,-.08,Y-.09,Z+.52),ball(.035,0x1a0a08,.08,Y-.09,Z+.52),
   mesh(geo('Torus',.08,.022,5,12),GD,0,Y-.2,Z+.51),rod(hd,[-.24,Y+.2,Z+.2],[0,Y+.13,Z+.29],.07,.095,dk),rod(hd,[0,Y+.13,Z+.29],[.24,Y+.2,Z+.2],.095,.07,dk),ball(.14,dk,0,Y+.34,Z+.04,[1.4,.8,1]));
  for(const sx of[-1,1]){hd.add(ball(.055,0x180608,sx*.13,Y+.09,Z+.24,[1.2,.8,.6]),glowBit(.034,y.o.eye,sx*.13,Y+.09,Z+.285,[1.2,.75,.6]));
   bend(hd,[[sx*.22,Y+.28,Z],[sx*.52,Y+.32,Z],[sx*.72,Y+.5,Z+.08],[sx*.7,Y+.72,Z+.24]],.12,.012,HN,8);
   spike(hd,[sx*.27,Y+.12,Z-.04],[sx,-.15,-.2],.24,.09,fur,5)}
  for(let i=0;i<5;i++)spike(hd,[(i-2)*.06,Y-.2,Z+.18],[0,-1,.1],.18,.05,dk,4);
 })}

// --- Goblin sapper: carries a live powder bomb on its back (the bomb). The bomb is userData.body, so it swells before blowing. ---
function sapperFig(y){const sk=0x5c8030,CL=0x5a3416;
 const body=new THREE.Mesh(geo('Sphere',.46,14,11),own(new THREE.MeshLambertMaterial({color:0x2c2a30,emissive:0x140804})));body.material.userData.em=0x140804;body.userData.bone=1;body.position.set(0,.62,-.52);
 for(const r of[[PI/2,0,0],[0,0,0],[0,PI/2,0]])body.add(mesh(geo('Torus',.465,.045,6,22),0x7a5a30,0,0,0).rotateX(r[0]).rotateY(r[1]));
 for(let i=0;i<12;i++){const a=i*PI/6;body.add(ball(.045,0xd0b060,Math.cos(a)*.49,0,Math.sin(a)*.49))}
 body.add(ball(.14,0xc03018,0,.02,-.43,[1,1,.35]),B(.18,.04,.03,0xf0d040,0,.02,-.49),B(.04,.18,.03,0xf0d040,0,.02,-.49),TC(.13,.16,.14,0x8a6a30,0,.48,0,10),glowBit(.05,0xff6a10,0,-.1,-.45));
 bend(body,[[0,.54,0],[.03,.68,-.05],[.12,.78,-.04],[.18,.82,.04]],.028,.024,0xc8a870,5);
 const fuse=mesh(geo('Icosahedron',.1,0),0,.19,.84,.06,own(new THREE.MeshBasicMaterial({color:0xffa040})));fuse.userData.dyn=1;body.add(fuse);
 const g=rig(y,'sapper',{},R=>{goblinBody(R,sk,CL,0xffff30,{bald:1});const{hd,arms}=R;
  // Leather cap, brass goggles, scorched face.
  hd.add(HS(.34,CL,0,.08,.08,[1.07,1,1.1],[-.2,0,0]),TC(.355,.355,.07,0x34200e,0,.13,.11,12,[1.06,1,1.08],[-.2,0,0]));
  for(const sx of[-1,1])hd.add(mesh(geo('Torus',.085,.025,6,12),0xc89a40,sx*.12,.18,.43),ball(.07,0x40b8c0,sx*.12,.18,.42,[1,1,.4]));
  for(const[a]of arms)a.add(ball(.11,0x34200e,0,-.68,.02))});
 const u=g.userData;u.up.add(body);
 for(const sx of[-1,1])bend(u.up,[[sx*.22,.95,-.3],[sx*.3,1,.05],[sx*.28,.66,.3],[sx*.24,.28,.2]],.04,.04,0x34200e,5);
 monBake(body,'sapperbomb');u.body=body;u.fuse=fuse;return g}

// --- Slime: layered translucent jelly with a dark nucleus, swallowed bones and heavy-lidded eyes. ---
function slimeFig(y){const g=new THREE.Group(),c=y.c;
 const b=veil('slime',()=>{const L=[shp(mesh(geo('Sphere',.74,18,13),c),[1,1,1])];
  for(let i=0;i<9;i++){const a=i*PI*2/9,r=.2+hsh(i,4)*.12;L.push(shp(mesh(geo('Sphere',r,10,8),i%2?c:0x3fae52,Math.cos(a)*.62,-.5+hsh(i,8)*.14,Math.sin(a)*.62),[1.2,.75,1.2]))}
  L.push(mesh(geo('Sphere',.5,14,10),c,.08,.3,-.12));for(let i=0;i<4;i++){const a=i*2.4;L.push(mesh(geo('Sphere',.09+hsh(i,1)*.06,10,8),0x86ee86,Math.cos(a)*.4,.42+hsh(i,6)*.2,Math.sin(a)*.4-.1))}
  return L},.74,0x0c3a14,null,true);
 b.position.set(0,.65,0);b.scale.set(1.15,.8,1.15);b.userData.bone=1;b.renderOrder=3;
 // Inside: nucleus, a half-digested skull, bones and a rusty blade.
 b.add(rock(.25,0x14501e,0,-.08,-.05,[1,.85,1],[.4,.7,0]),glowBit(.11,0xc8ff70,0,-.05,-.03),ball(.15,0xd8d0a8,-.27,.04,.12,[1,.95,1]),B(.12,.08,.09,0xd8d0a8,-.27,-.09,.2),ball(.042,0x10180c,-.32,.05,.25),ball(.042,0x10180c,-.22,.05,.25));
 rod(b,[.12,-.3,.2],[.44,.05,-.05],.035,.035,0xd8d0a8);b.add(ball(.065,0xd8d0a8,.44,.05,-.05),ball(.065,0xd8d0a8,.12,-.3,.2));
 rod(b,[.2,.12,-.2],[.4,.62,-.34],.03,.03,0x8a7a60);spike(b,[.4,.62,-.34],[.2,.5,-.14],.22,.05,0xa8acb0,4);
 // Face.
 for(const sx of[-1,1]){b.add(ball(.14,0x0c2a10,sx*.27,.2,.64,[1,1.05,.6]),glowBit(.085,0xeaff60,sx*.27,.2,.7,[1,.9,.6]),glowBit(.032,0x102008,sx*.26,.19,.755,[.6,1.5,.5]));
  rod(b,[sx*.46,.42,.6],[sx*.1,.3,.72],.05,.065,0x2e8a3c)}
 b.add(ball(.2,0x0c2a10,0,-.14,.68,[1.45,.5,.4]));for(const[x,u]of[[-.17,-1],[-.05,1],[.08,-1],[.18,1]])spike(b,[x,-.14-u*.07,.75],[0,u,0],.09,.035,0xcaf8c0,4);
 for(const[x,yy,z,r]of[[-.3,.5,.4,.14],[-.14,.62,.3,.065],[.42,.2,.5,.05]]){const s=mesh(geo('Sphere',r,8,6),0,x,yy,z,memo('slimeShine',()=>new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7,depthWrite:false})));s.renderOrder=4;b.add(s)}
 // Puddle left around its base.
 const pm=own(new THREE.MeshLambertMaterial({color:0x2e9a3e,emissive:0x0c3a14,transparent:true,opacity:.55,depthWrite:false}));pm.userData.em=0x0c3a14;
 const pud=flat(geo('Circle',1.05,18),pm,0,.06,0);pud.userData.dyn=1;
 g.add(blob(.9),pud,b);monBake(g,'slime');return blobFig(g,y,b,{pud})}

// --- Wraith: hooded skull, tattered translucent shroud, grasping bone claws and broken chains. ---
function specFig(y){const g=new THREE.Group(),float=boneG();
 const b=veil('spec',()=>{const L=[],P2=(m)=>(L.push(m),m);
  P2(mesh(new THREE.CylinderGeometry(.24,.46,.8,12,3,true),0x7a62c0,0,.08,0));
  for(let i=0;i<12;i++){const a=i*PI/6,h=.35+hsh(i,11)*.5,m=P2(CN(.13,h,4,i%2?0x5a46a0:0x8a72d0,Math.sin(a)*.4,-.32-h/2,Math.cos(a)*.4));m.rotation.order='YXZ';m.rotation.set(PI+.12,a,0);m.scale.z=.25}
  P2(ball(.4,0x9078d0,0,.42,-.02,[1.35,.75,.85]));P2(ball(.37,0x46348a,0,.82,-.08,[1,1.1,1.05]));P2(CN(.22,.6,8,0x46348a,0,1.05,-.36)).rotation.x=-1.15;
  for(const s of[-1,1]){const w=P2(CN(.17,.85,6,0x6a52b0,s*.5,.12,-.14));w.rotation.z=s*2.75;w.scale.z=.25;for(let k=0;k<3;k++){const t=P2(CN(.06,.55-k*.08,4,0x8a72d0,s*(.52+k*.14),-.02-k*.04,-.2-k*.04));t.rotation.set(-.3,0,PI+s*.25);t.scale.z=.3}}
  return L},.7,0x241450);
 b.position.y=.9;b.userData.bone=1;b.renderOrder=3;
 // Solid bits: skull face, ribs, claws, chains and the soul in its chest.
 const face=new THREE.Group();face.position.set(0,.78,.16);face.scale.setScalar(.9);skull(face,0x9af0ff);b.add(face);
 b.add(ball(.2,0x07040f,0,.82,.04,[1.2,1.3,.9]),glowBit(.1,0xb090ff,0,.3,.14),glowBit(.05,0xffffff,0,.3,.2));
 for(let r=0;r<3;r++)for(const s of[-1,1])bend(b,[[s*.04,.42-r*.11,.34],[s*.22,.4-r*.11,.3],[s*.28,.34-r*.11,.12]],.028,.016,0xb8b0d0,5);
 for(const s of[-1,1]){bend(b,[[s*.46,.44,0],[s*.72,.2,.14],[s*.6,.06,.46]],.065,.035,0xc4bcdc,6);b.add(ball(.075,0xc4bcdc,s*.72,.2,.14),ball(.075,0xc4bcdc,s*.6,.05,.48));
  for(let i=-1;i<=1;i++)bend(b,[[s*.6+i*.045,.04,.52],[s*.58+i*.1,.02,.66],[s*.56+i*.11,-.11,.7]],.026,.006,0xe8e0f8,5);
  b.add(TC(.095,.095,.1,0x585a68,s*.64,.1,.36,8,null,[1.1,0,s*.3]));
  for(let k=0;k<5;k++)b.add(mesh(geo('Torus',.05,.016,5,8),0x585a68,s*.64+s*Math.sin(k)*.03,.02-k*.085,.32-k*.015).rotateY(k%2*1.4))}
 float.add(b);g.add(blob(.55),float);monBake(g,'spec');return blobFig(g,y,b,{hover:float})}

// --- Giant scorpion: overlapping chitin plates, eight jointed legs, two pincers and a segmented tail with a venom stinger. ---
function scorpFig(y){const g=new THREE.Group(),c=0xa07c28,dk=0x4a300e,md=0x7a581a,pale=0xc8b070;
 const core=boneG(),legsA=boneG(),legsB=boneG(),clawL=boneG(-.34,.5,.8),clawR=boneG(.34,.5,.8),tail=boneG(0,.62,-.62);
 g.add(blob(.85),core,legsA,legsB,clawL,clawR,tail);
 core.add(ball(.42,md,0,.48,0,[1.1,.55,1.5]),ball(.4,pale,0,.4,0,[.85,.4,1.35]));
 for(let i=0;i<5;i++){const z=.34-i*.22,w=.46+Math.sin((i+.6)/5.2*PI)*.12;core.add(ball(w,i%2?c:md,0,.57+i*.008,z,[1.05,.46,.34],[-.14,0,0]),ball(w*.7,dk,0,.7+i*.006,z-.03,[.5,.24,.4],[-.14,0,0]));
  for(const s of[-1,1])spike(core,[s*w*.98,.57,z],[s,.35,-.5],.17,.055,dk,4);spike(core,[0,.77,z-.04],[0,1,-.7],.13,.045,pale,4)}
 // Head shield, eye cluster and mandibles.
 core.add(ball(.34,c,0,.52,.68,[1.15,.55,.95]),ball(.22,dk,0,.66,.62,[1,.35,1]));
 for(const[x,yy,z,r]of[[-.09,.66,.93,.055],[.09,.66,.93,.055],[-.21,.62,.89,.033],[.21,.62,.89,.033],[-.05,.71,.84,.026],[.05,.71,.84,.026]])core.add(ball(r*1.35,0x1a0c04,x,yy,z-.015),glowBit(r,y.o.eye,x,yy,z+.01));
 for(const s of[-1,1]){bend(core,[[s*.1,.46,.94],[s*.16,.4,1.1],[s*.04,.34,1.2]],.07,.012,dk,6);spike(core,[s*.2,.45,.95],[s*.4,-.7,1],.18,.032,pale,4)}
 [[-1,0],[1,0]].forEach(([s])=>{for(let i=0;i<4;i++){const par=(i+(s>0?1:0))%2?legsA:legsB,z=.46-i*.3,spread=(1.5-i)*.2,hip=[s*.38,.46,z],knee=[s*.84,.78,z+spread*.6],ank=[s*1.06,.34,z+spread],toe=[s*1.16,.02,z+spread*1.25];
   rod(par,hip,knee,.085,.065,md,7);rod(par,knee,ank,.065,.045,c,7);rod(par,ank,toe,.045,.012,dk,6);par.add(ball(.09,dk,...hip),ball(.08,dk,...knee),ball(.052,dk,...ank));spike(par,knee,[s*.3,1,0],.14,.04,pale,4);spike(par,ank,[s,.4,0],.09,.028,dk,4)}});
 for(const[cl,s]of[[clawL,-1],[clawR,1]]){rod(cl,[0,0,0],[s*.34,.06,.24],.11,.095,md,8);cl.add(ball(.125,dk,s*.34,.06,.24));rod(cl,[s*.34,.06,.24],[s*.24,.04,.6],.095,.11,c,8);
  cl.add(ball(.24,c,s*.22,.05,.76,[1,.68,1.25]),ball(.15,md,s*.22,.15,.72,[1,.5,1.2]));
  bend(cl,[[s*.34,.06,.88],[s*.4,.07,1.14],[s*.3,.06,1.34],[s*.17,.05,1.4]],.11,.012,md,7);bend(cl,[[s*.08,.03,.88],[s*.03,.01,1.1],[s*.12,.02,1.3]],.085,.012,dk,7);
  for(let i=0;i<3;i++){spike(cl,[s*(.3-i*.02),.06,1+i*.11],[-s,0,.2],.09,.03,pale,4);spike(cl,[s*(.09-i*.008),.02,.96+i*.1],[s,0,.2],.07,.025,pale,4)}
  spike(cl,[s*.44,.1,.76],[s,.5,0],.16,.055,pale,4)}
 // Tail, in the tail bone's space (it pivots at the rear of the body).
 const pts=[[0,0,0],[0,.3,-.3],[0,.68,-.42],[0,1.05,-.32],[0,1.27,-.02],[0,1.26,.34],[0,1.12,.6]];
 for(let i=0;i<pts.length-1;i++){const a=pts[i],q=pts[i+1],r=.2-i*.016;rod(tail,a,q,r*.8,r*.68,i%2?c:md,8);tail.add(ball(r,i%2?md:c,(a[0]+q[0])/2,(a[1]+q[1])/2,(a[2]+q[2])/2,[1,1,1]),ball(r*.62,dk,...q));
  spike(tail,[(a[0]+q[0])/2,(a[1]+q[1])/2+r*.5,(a[2]+q[2])/2-r*.55],[0,1,-.9],.14,.04,pale,4)}
 tail.add(ball(.19,0x8a5a18,0,1.06,.7,[1,1,1.2]),glowBit(.075,0x9aff30,.1,1.08,.73),glowBit(.075,0x9aff30,-.1,1.08,.73));
 bend(tail,[[0,1,.84],[0,.86,.98],[0,.68,1]],.085,.008,0x2a1808,7);tail.add(glowBit(.04,0xc8ff40,0,.67,1));
 monBake(g,'scorp');return blobFig(g,y,bodyStub(),{parts:{legsA,legsB,clawL,clawR,tail,core}})}

// --- Shadow sorcerer: floating layered robe, spiked skull pauldrons, deep hood, horned staff and orbiting runestones. ---
function shadeFig(y){const g=new THREE.Group(),h=boneG(),wp=boneG(.66,1.1,.18),orbitG=boneG(0,1.05,0),RB=0x2a1844,RM=0x452468,TR=0xa8843c,BN=0xcfc4ac;
 g.add(blob(.65),h);
 h.add(TC(.22,.46,.95,RB,0,.88,0,12),TC(.25,.5,.18,RM,0,.5,0,12),TC(.5,.52,.04,TR,0,.43,0,16));
 for(let i=0;i<12;i++){const a=i*PI/6,len=.28+hsh(i,13)*.3,m=CN(.13,len,4,i%2?RB:RM,Math.sin(a)*.45,.42-len/2,Math.cos(a)*.45);m.rotation.order='YXZ';m.rotation.set(PI+.08,a,0);m.scale.z=.25;h.add(m)}
 h.add(B(.2,.95,.04,RM,0,.82,.37,),B(.035,.95,.02,TR,-.11,.82,.395),B(.035,.95,.02,TR,.11,.82,.395));for(let i=0;i<3;i++)h.add(shp(mesh(geo('Octahedron',.05,0),0,0,.55+i*.24,.41,MB(0xc070ff)),[1,1.4,.5]));
 h.add(ball(.33,RB,0,1.34,0,[1.25,1,.85]),TC(.27,.3,.1,0x181020,0,1.1,0,12,[1,1,.85]),ball(.08,BN,0,1.1,.27,[1,1,.7]),ball(.02,0x080410,-.028,1.11,.33),ball(.02,0x080410,.028,1.11,.33));
 // Skull pauldrons with curved spikes.
 for(const s of[-1,1]){h.add(HS(.28,0x34303e,s*.5,1.45,0,[1.15,1,1.15],[0,0,-s*.4]),TC(.29,.3,.045,TR,s*.5,1.44,0,12,[1.15,1,1.15],[0,0,-s*.4]),ball(.12,BN,s*.56,1.5,.24),B(.09,.06,.07,BN,s*.56,1.41,.3),glowBit(.028,0xc070ff,s*.52,1.5,.345),glowBit(.028,0xc070ff,s*.6,1.5,.345));
  bend(h,[[s*.55,1.65,0],[s*.76,1.86,-.02],[s*.78,2.1,.06]],.08,.008,BN,6);bend(h,[[s*.68,1.52,-.1],[s*.94,1.62,-.16],[s*1.02,1.8,-.14]],.05,.006,BN,5);
  rod(h,[s*.46,1.36,0],[s*.64,1.12,.14],.12,.17,RM,9);h.add(TC(.18,.18,.03,TR,s*.66,1.1,.15,10,null,[-.4,0,s*.6]));
  for(let i=-1;i<=1;i++)bend(h,[[s*.66+i*.035,1.08,.18],[s*.68+i*.06,.98,.25],[s*.67+i*.065,.92,.31]],.022,.006,0x8a7aa0,4)}
 // Hood, void face and high collar.
 h.add(HS(.34,RM,0,1.74,-.03,[1.05,1.15,1.15],[-.15,0,0]),ball(.31,RB,0,1.66,-.12,[1.05,1.1,.95]),TC(.35,.36,.045,TR,0,1.75,-.03,14,[1.05,1,1.15],[-.15,0,0]),ball(.23,0x05020a,0,1.68,.1,[1,1.15,.95]),TC(.4,.24,.34,RB,0,1.5,-.2,10,[1.1,1,.45],[-.2,0,0]));
 spike(h,[0,1.98,-.14],[0,.7,-1],.45,.14,RM,7);for(const s of[-1,1]){bend(h,[[s*.24,1.96,0],[s*.4,2.12,-.02],[s*.4,2.34,.07]],.055,.006,0x1a1420,6);h.add(glowBit(.05,0xd080ff,s*.085,1.71,.31,[1.3,.7,.6]),glowBit(.018,0xffffff,s*.085,1.71,.345))}
 // Staff with a floating soul crystal in a claw of horns.
 rod(wp,[0,-.86,0],[0,1.08,0],.04,.05,0x3a2434,8);spike(wp,[0,-.86,0],[0,-1,0],.2,.05,0x8c8f96);
 for(const yy of[-.4,.1,.55,1.02])wp.add(TC(.07,.07,.06,TR,0,yy,0,10));wp.add(ball(.11,BN,0,1.12,.02),ball(.028,0x080410,-.04,1.13,.11),ball(.028,0x080410,.04,1.13,.11));
 for(let i=0;i<4;i++){const a=i*PI/2+PI/4;bend(wp,[[Math.cos(a)*.07,1.12,Math.sin(a)*.07],[Math.cos(a)*.24,1.3,Math.sin(a)*.24],[Math.cos(a)*.2,1.52,Math.sin(a)*.2],[Math.cos(a)*.06,1.64,Math.sin(a)*.06]],.04,.006,BN,5)}
 wp.add(shp(mesh(geo('Octahedron',.16,0),0,0,1.38,0,MB(0xb050ff)),[1,1.45,1]),shp(mesh(geo('Octahedron',.07,0),0,0,1.38,0,MB(0xf4e0ff)),[1,1.45,1]));h.add(wp);
 for(let i=0;i<4;i++){const a=i*PI/2,x=Math.cos(a)*.86,z=Math.sin(a)*.86;orbitG.add(rock(.1,0x3a2c50,x,i%2*.2-.1,z,[.8,1.5,.8],[.3,a,.2]),glowBit(.032,0xc070ff,x*1.09,i%2*.2-.1,z*1.09))}h.add(orbitG);
 // Wisps fading out under the robe.
 const wm=veil('shadewisp',()=>{const L=[];for(const[x,z,len,r]of[[0,0,.75,.2],[-.24,.1,.45,.12],[.24,.06,.5,.12],[.05,-.25,.58,.13],[-.1,.22,.35,.09]]){const t=CN(r,len,6,0x6a30a8,x,.42-len*.4,z);t.rotation.x=PI;L.push(t)}return L},.5,0x2a0a50);h.add(wm);
 monBake(g,'shade');return blobFig(g,y,bodyStub(),{wp,hover:h,orbit:orbitG})}

// --- Supply crate: planked wood, iron corners and a branded mark. ---
function crateFig(y){const g=new THREE.Group(),WD=0x9a6a3a,DK=0x5a3a1a,IR=0x54565e,b=B(.9,.9,.9,0x3a2410,0,.5,0);g.add(b);
 for(let i=0;i<4;i++){const o=-.345+i*.23,c=i%2?WD:0x86592e;g.add(B(.2,.93,.04,c,o,.5,.45),B(.2,.93,.04,c,o,.5,-.45),B(.04,.93,.2,c,.45,.5,o),B(.04,.93,.2,c,-.45,.5,o),B(.2,.04,.93,c,o,.96,0))}
 for(const sx of[-1,1])for(const sz of[-1,1]){g.add(B(.13,1,.13,DK,sx*.44,.5,sz*.44));for(const yy of[.08,.92])g.add(B(.17,.15,.17,IR,sx*.44,yy,sz*.44),ball(.03,0xc8c0a8,sx*.44,yy,sz*.53))}
 for(const yy of[.08,.92]){for(const s of[-1,1])g.add(B(.92,.11,.07,DK,0,yy,s*.47),B(.07,.11,.92,DK,s*.47,yy,0))}
 rod(g,[-.36,.18,.49],[.36,.82,.49],.045,.045,DK,6);g.add(ball(.13,0x6a1c14,0,.5,.49,[1,1,.2]),ball(.06,0xd8b868,0,.52,.52,[1,1,.3]));
 g.rotation.y=rnd(0,PI);monBake(g,'crate');return blobFig(g,y,bodyStub())}

// Model factory used by enemyView(), in the order of TY.
const MONFIG=[goblinFig,archerFig,ogreFig,slimeFig,sapperFig,specFig,scorpFig,crateFig,dartFig,warriorFig,shadeFig,minoFig];
function monsterModel(t,y){const g=MONFIG[t](y);g.userData.mon=1;return g}

// Idle and attack motion of the parts anim() doesn't know about. Runs for visible enemies, on host and guests alike.
function monAnim(e,mov){const u=e.g.userData,ph=(e.ph||0),ty=e.tel&&e.tel[0],sw=e.sw>0?Math.sin(Math.min(1,1-e.sw/.3)*PI):0;
 if(u.parts){const p=u.parts,w=mov?1:0,s=T*22+ph;
  p.legsA.position.set(0,Math.max(0,Math.sin(s))*.13*w,Math.cos(s)*.11*w);p.legsB.position.set(0,Math.max(0,-Math.sin(s))*.13*w,-Math.cos(s)*.11*w);
  p.core.position.y=mov?Math.abs(Math.sin(s))*.04:Math.sin(T*3+ph)*.02;
  const snap=Math.sin(T*2.4+ph)*.09+sw*.55,aim=e.ws==1||ty==4;
  p.clawL.rotation.set(-sw*.35,.06+snap-(aim?.35:0),0);p.clawR.rotation.set(-sw*.35,-.06-snap+(aim?.35:0),0);p.clawL.position.z=p.clawR.position.z=.8+sw*.22;
  // The tail coils back while aiming and whips forward on the attack.
  p.tail.rotation.x=aim?-.34+Math.sin(T*34)*.03:Math.sin(T*2.1+ph)*.08+sw*.5;p.tail.rotation.y=aim?0:Math.sin(T*1.6+ph)*.12;return}
 if(u.orbit){u.orbit.rotation.y=T*2.2+ph;u.orbit.position.y=1.05+Math.sin(T*4+ph)*.06;return}
 if(e.t.spec&&u.hover){u.hover.position.y=.1+Math.sin(T*3.2+ph)*.13;u.hover.rotation.set((mov?.2:0)+sw*.4,0,Math.sin(T*2+ph)*.07);return}
 // Minotaur: paws the ground while casting, then charges with its head down.
 if(e.t.mino){const run=e.ws==2||ty==6&&e.tel[3]>=1;if(run){u.up.rotation.x=.8;u.hd.rotation.x=-.25}else if(e.ws==1||ty==6){u.up.rotation.x=.5;u.hd.rotation.x=.15;u.lR.rotation.x=Math.sin(T*30)*.55}return}
 if(u.pud){const k=1+Math.sin(T*5+ph)*.07;u.pud.scale.set(k,2-k,1)}}

// --- Monster projectiles (one merged mesh each, shared geometry) ---
const projMesh=(key,build,x,y,z)=>{const G=memo('proj'+key,()=>{const g=new THREE.Group();build(g);const parts=[];g.updateMatrixWorld(true);g.traverse(m=>{if(m.isMesh)parts.push([m,m.matrixWorld])});return merge(parts,null)});
 const m=new THREE.Mesh(G,VL);m.position.set(x,y,z);return m};
const arrowMesh=(x,y,z)=>projMesh('arrow',g=>{rod(g,[0,0,-.55],[0,0,.4],.028,.028,0xc8a070,6);const t=CN(.085,.26,4,0xd8dce4,0,0,.52);t.rotation.x=PI/2;g.add(t,TC(.045,.045,.07,0x6a4a2a,0,0,.37,6,null,[PI/2,0,0]));
 for(let i=0;i<3;i++){const a=i*PI*2/3,f=B(.015,.15,.3,i?0xd8d0c0:0xc03028,Math.sin(a)*.08,Math.cos(a)*.08,-.45);f.rotation.z=-a;g.add(f)}},x,y,z);
const dartMesh=(x,y,z)=>projMesh('dart',g=>{rod(g,[0,0,-.22],[0,0,.24],.022,.022,0x8a6a38,5);const t=CN(.045,.2,5,0x90ff50,0,0,.34);t.rotation.x=PI/2;g.add(t);
 for(let i=0;i<4;i++){const a=i*PI/2,f=B(.012,.13,.2,i%2?0x30a0b0:0xd84028,Math.sin(a)*.065,Math.cos(a)*.065,-.24);f.rotation.z=-a;g.add(f)}},x,y,z);
const stingMesh=(x,y,z)=>projMesh('sting',g=>{bend(g,[[0,0,-.35],[0,.03,0],[0,0,.28],[0,-.07,.55]],.13,.008,0x3a2408,8);g.add(ball(.18,0x9a6a18,0,0,-.35,[1,1,1.25]),ball(.1,0xb8ff40,0,0,-.5),ball(.06,0xb8ff40,0,.06,-.18))},x,y,z);
// Sorcerer's orb: a black heart in a violet shell with circling shards (spun by shotFx).
function shadeOrbMesh(x,y,z){const m=mesh(geo('Icosahedron',.2,1),0,x,y,z,MB(0x16042a)),halo=mesh(geo('Icosahedron',.33,1),0,0,0,0,own(new THREE.MeshBasicMaterial({color:0x9040ff,transparent:true,opacity:.45,depthWrite:false}))),ringG=new THREE.Group();
 for(let i=0;i<4;i++){const a=i*PI/2,s=mesh(geo('Octahedron',.09,0),0,Math.cos(a)*.46,Math.sin(a*2)*.12,Math.sin(a)*.46,MB(0xe0b0ff));s.scale.set(.6,1.7,.6);ringG.add(s)}
 m.add(halo,ringG);return m}
