// Market village between waves (Warcraft 3 style): painted cobblestone plaza, five themed shops on an even arc, fountain, palisade and pines.
// Layout is given in screen coordinates (u = right, v = up as seen by the isometric camera) and converted with mktW.
const MKT_R=15.2,MKT_FLAMES=[],MKT_ANIM=[];
const mktFlame=(r,h,c,x,y,z,parent=S)=>{const m=CN(r,h,6,0,x,y,z,MB(c));m.add(CN(r*.55,h*.7,5,0,0,-h*.08,0,MB(0xffe890)));parent.add(m);MKT_FLAMES.push(m);return m};
const pole=(r,c,x,y,z,h,seg=6)=>CY(r,r,h,seg,c,x,y,z);
const turn=(m,x=0,y=0,z=0)=>(m.rotation.set(x,y,z),m);

// ---------- Painted ground ----------
function mktGround(){const HALF=26,N=2048,s=N/(HALF*2),px=x=>(x+HALF)*s;
 const tex=tileTex(N,cx=>{
  const dot=(x,z,rx,rz,c,a=0)=>{cx.fillStyle=c;cx.beginPath();cx.ellipse(px(x),px(z),rx*s,rz*s,a,0,PI*2);cx.fill()};
  const glow=(x,z,r,c0,c1)=>{const g=cx.createRadialGradient(px(x),px(z),0,px(x),px(z),r*s);g.addColorStop(0,c0);g.addColorStop(1,c1);cx.fillStyle=g;cx.fillRect(px(x-r),px(z-r),r*2*s,r*2*s)};
  cx.fillStyle='#3f5a24';cx.fillRect(0,0,N,N);
  // Grass blotches and blades.
  for(let i=0;i<1400;i++)dot(rnd(-HALF,HALF),rnd(-HALF,HALF),rnd(.2,1.1),rnd(.2,.9),['rgba(100,134,42,.35)','rgba(40,66,22,.4)','rgba(140,150,60,.22)'][i%3],rnd(0,3));
  cx.lineWidth=2;for(let i=0;i<7000;i++){const x=px(rnd(-HALF,HALF)),y=px(rnd(-HALF,HALF));cx.strokeStyle=i%2?'rgba(155,180,70,.6)':'rgba(35,55,18,.6)';cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+rnd(-4,4),y-rnd(5,11));cx.stroke()}
  // Beaten earth under the plaza, with a ragged edge.
  glow(0,0,18.5,'rgba(122,84,48,1)','rgba(122,84,48,0)');dot(0,0,14.6,14.6,'#76512f');
  for(let i=0;i<360;i++){const a=rnd(0,PI*2),r=rnd(13.6,15.8);dot(Math.cos(a)*r,Math.sin(a)*r,rnd(.2,.8),rnd(.2,.6),i%3?'#76512f':'#8a6238',rnd(0,3))}
  for(let i=0;i<2600;i++){const a=rnd(0,PI*2),r=Math.sqrt(Math.random())*14.5;dot(Math.cos(a)*r,Math.sin(a)*r,rnd(.04,.14),rnd(.03,.1),i%2?'rgba(50,30,14,.45)':'rgba(190,150,100,.4)',rnd(0,3))}
  // Cobblestones: mortar shadow, stone and top highlight.
  const stone=(x,z,r,a)=>{const l=rnd(-14,14)|0,w=rnd(-6,10)|0,rz=r*rnd(.68,.88);
   dot(x+.05,z+.08,r*1.08,rz*1.12,'rgba(30,20,12,.7)',a);dot(x,z,r,rz,'rgb('+(128+l+w)+','+(117+l)+','+(100+l-w)+')',a);dot(x-r*.16,z-rz*.22,r*.62,rz*.46,'rgba(235,220,185,.22)',a)};
  const disc=(ox,oz,R)=>{for(let r=.34;r<R;r+=.52){const n=Math.floor(PI*2*r/.58);for(let k=0;k<n;k++){const a=k/n*PI*2+r*2;stone(ox+Math.cos(a)*r+rnd(-.05,.05),oz+Math.sin(a)*r+rnd(-.05,.05),rnd(.23,.29),a+PI/2)}}};
  for(const p of MKT_POS){const len=Math.hypot(p.x,p.z),dx=p.x/len,dz=p.z/len;for(let d=3.8;d<len-1.5;d+=.46)for(let k=-2;k<=2;k++){const j=k*.5+((d/.46|0)%2)*.22;stone(p.x/len*d-dz*j+rnd(-.06,.06),dz*d+dx*j+rnd(-.06,.06),rnd(.21,.28),Math.atan2(dz,dx)+rnd(-.2,.2))}
   disc(p.x,p.z,3.1)}
  disc(0,0,4.6);
  // Central mosaic: gold rings and a five-pointed star aimed at the shops.
  const ring=(r,w,c)=>{cx.strokeStyle=c;cx.lineWidth=w*s;cx.beginPath();cx.arc(px(0),px(0),r*s,0,PI*2);cx.stroke()};
  dot(0,0,2.9,2.9,'#4a2620');ring(2.9,.3,'#2a1a10');ring(2.9,.16,'#c9a24a');ring(2.35,.07,'#c9a24a');
  const a0=Math.atan2(MKT_POS[2].z,MKT_POS[2].x);
  for(let k=0;k<5;k++){const a=a0+k*PI*2/5,P_=(r,b)=>[px(Math.cos(a+b)*r),px(Math.sin(a+b)*r)];
   for(const[side,c]of[[-1,'#e6c470'],[1,'#8a6a2a']]){cx.fillStyle=c;cx.beginPath();cx.moveTo(...P_(0,0));cx.lineTo(...P_(2.3,0));cx.lineTo(...P_(.85,side*PI/5));cx.closePath();cx.fill()}}
  dot(0,0,.5,.5,'#c9a24a');dot(0,0,.32,.32,'#8a2a1e');
  // Colored magic circle in front of every shop and warm pools of lantern light.
  MKT_POS.forEach((p,i)=>{const c=new THREE.Color(MKT_C[i]),rgb=[c.r,c.g,c.b].map(v=>v*255|0).join(',');glow(p.x,p.z,4.4,'rgba('+rgb+',.42)','rgba('+rgb+',0)')});
  for(const[x,z]of MKT_LAMPS)glow(x,z,3.6,'rgba(255,176,70,.5)','rgba(255,150,40,0)');
  // Darkened edges.
  const v=cx.createRadialGradient(N/2,N/2,13*s,N/2,N/2,HALF*s);v.addColorStop(0,'rgba(8,14,6,0)');v.addColorStop(1,'rgba(8,14,6,.75)');cx.fillStyle=v;cx.fillRect(0,0,N,N)});
 tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,HALF*2),new THREE.MeshLambertMaterial({map:tex}));m.rotation.x=-PI/2;m.position.set(MX,0,0);S.add(m);
 S.add(flat(geo('Plane',90,90),M(0x1c2a12),MX,-.05,0))}

// ---------- Props ----------
function barrel(g,x,z,s=1){g.add(CY(.3*s,.3*s,.8*s,9,0x7a4e28,x,.4*s,z),CY(.36*s,.36*s,.3*s,9,0x865830,x,.4*s,z));for(const y of[.12,.4,.68])g.add(CY(.37*s,.37*s,.06*s,9,0x3a3a40,x,y*s,z))}
function crate(g,x,z,s=.7,y=0,ry=.2){const c=new THREE.Group();c.position.set(x,y,z);c.rotation.y=ry;c.add(B(s,s,s,0x8a6034,0,s/2,0));
 for(const k of[-1,1])c.add(B(s*1.04,s*.12,s*1.04,0x5a3a1e,0,s/2+k*s*.44,0),B(s*.12,s*1.02,s*1.04,0x5a3a1e,k*s*.44,s/2,0));g.add(c)}
function sack(g,x,z,c=0xb09860){g.add(SP(.34,c,x,.28,z,[1,.95,.9]),CY(.08,.14,.18,7,c,x,.62,z),CY(.1,.1,.05,7,0x5a3a20,x,.57,z))}
function bottle(g,x,y,z,c,s=1){g.add(mesh(geo('Sphere',.13*s,7,5),0,x,y+.13*s,z,MB(c)),CY(.04*s,.05*s,.13*s,6,0xd8f0ff,x,y+.3*s,z),CY(.055*s,.055*s,.06*s,6,0x7a4a24,x,y+.39*s,z))}
function sword(g,x,y,z,tilt=0){const s=new THREE.Group();s.position.set(x,y,z);s.rotation.z=tilt;
 s.add(B(.13,1.05,.04,0xdce2ec,0,.2,0),turn(CN(.09,.2,4,0xeef2f8,0,.82,0),0,PI/4),B(.4,.08,.09,0xc9a24a,0,-.34,0),pole(.045,0x4a2a18,0,-.52,0,.3),SP(.07,0xc9a24a,0,-.7,0));g.add(s)}
function axe(g,x,y,z,tilt=0){const s=new THREE.Group();s.position.set(x,y,z);s.rotation.z=tilt;s.add(pole(.05,0x6a4224,0,0,0,1.5),CN(.07,.2,5,0x8c8f96,0,.85,0));
 for(const k of[-1,1])s.add(ARC(.4,.07,k>0?PI*.2:PI*1.2,PI*.6,0xc8ccd6,0,.5,0,null,[PI/2,0,0]));g.add(s)}
function shield(g,x,y,z,c,r=.45){g.add(turn(CY(r,r,.1,10,0xc9a24a,x,y,z),PI/2),turn(CY(r*.82,r*.82,.14,10,c,x,y,z),PI/2),B(r*.16,r*1.5,.05,0xe8d8a0,x,y,z+.08),B(r*1.3,r*.16,.05,0xe8d8a0,x,y+r*.12,z+.08),SP(r*.2,0x9a9ea8,x,y+r*.12,z+.11))}
function mktBoot(g,x,y,z,c,s=1,ry=0){const b=new THREE.Group();b.position.set(x,y,z);b.rotation.y=ry;b.scale.setScalar(s);
 b.add(CY(.14,.12,.4,8,c,0,.3,0),CY(.17,.17,.09,8,0xd8c090,0,.52,0),SP(.15,c,0,.12,.1,[1,.75,1.6]),B(.3,.07,.52,0x2a1a10,0,.035,.09));g.add(b)}
function banner(g,x,y,z,c,w=.55,h=1.5){g.add(turn(pole(.04,0xc9a24a,x,y,z,w+.2),0,0,PI/2),B(w,h,.04,c,x,y-h/2,z),B(w*.8,.07,.05,0xe8c860,x,y-.16,z),turn(B(w*.32,w*.32,.05,0xe8c860,x,y-h*.52,z),0,0,PI/4),
  turn(CN(w*.5,.35,4,c,x,y-h-.17,z),PI,PI/4));for(const k of[-1,1])g.add(SP(.07,0xc9a24a,x+k*(w/2+.12),y,z))}

// ---------- Shop buildings (local space: the counter faces +z) ----------
// Gabled roof with overlapping shingle rows over the back half, so the vendor and the counter stay visible from above.
function mktRoof(g,col,trim){const base=new THREE.Color(col),shade=k=>base.clone().multiplyScalar(k).getHex(),cz=-1.8,half=1.35,rise=1.15,eave=3.15,slope=Math.atan2(rise,half),len=Math.hypot(rise,half),rows=5;
 for(const side of[1,-1])for(let r=0;r<rows;r++){const t=(r+.5)/rows,w=4.9-r*.1,y=eave+rise*t,z=cz+side*half*(1-t);
  for(let k=0;k<8;k++)g.add(turn(B(w/8-.03,.13,len/rows+.16,shade([1.12,.88,1,.78][(k+r*3+(side>0?0:1))%4]),-w/2+(k+.5)*w/8,y+.02*(k%2),z),side*slope));}
 g.add(turn(pole(.13,trim,0,eave+rise+.06,cz,4.9,8),0,0,PI/2));
 for(const x of[-2.35,2.35]){for(const side of[1,-1])g.add(turn(B(.17,.19,len+.15,trim,x,eave+rise/2+.07,cz+side*half/2),side*slope));
  g.add(SP(.17,0xe8c860,x,eave+rise+.14,cz),CN(.09,.4,6,0xe8c860,x,eave+rise+.45,cz));
  for(const side of[1,-1])g.add(turn(CN(.09,.45,5,0xe8dcc0,x,eave+.03,cz+side*(half+.16)),side*2.1))}}
// Common structure: stone base, timber posts, plank back wall and counter with a colored cloth.
function mktStall(g,c){
 g.add(B(5,.12,4,0x524c46,0,.06,-1.1),B(4.7,.06,3.7,0x605850,0,.14,-1.1));
 for(let k=0;k<9;k++)g.add(B(.54,.16,.34,k%2?0x7a7268:0x5e5850,-2.24+k*.56,.09,.95));
 for(const x of[-2.1,2.1])for(const z of[-.25,-2.85]){g.add(B(.5,.45,.5,0x857c72,x,.35,z),B(.26,3.15,.26,0x6a4224,x,1.75,z),B(.34,.14,.34,0x3a3a40,x,1.2,z),B(.34,.14,.34,0x3a3a40,x,3,z))}
 for(let k=0;k<11;k++)g.add(B(.37,2.1+(k%3)*.07,.14,k%2?0x7a4e2a:0x6a4022,-1.9+k*.38,1.2+(k%3)*.035,-2.9));
 for(const y of[.55,2])g.add(B(4.2,.14,.1,0x4a2e18,0,y,-2.8));
 for(const z of[-.25,-2.85])g.add(B(4.6,.22,.24,0x5a3820,0,3.18,z));
 for(const x of[-2.1,2.1]){g.add(B(.2,.22,2.8,0x5a3820,x,3.18,-1.55),turn(B(.14,.9,.14,0x5a3820,x*.86,2.85,-.25),0,0,x>0?.75:-.75))}
 for(let k=0;k<8;k++)g.add(B(.38,.88,.62,k%2?0x8a5a30:0x7a4c28,-1.37+k*.39,.6,0));
 g.add(B(3.35,.14,.86,0xa8743c,0,1.1,.02),B(3.4,.06,.9,0x5a3820,0,1.02,.02),B(1.2,.7,.05,c,0,.68,.34),B(1.2,.08,.06,0xe8c860,0,.94,.35),turn(B(.3,.3,.05,0xe8c860,0,.62,.36),0,0,PI/4),turn(CN(.6,.3,4,c,0,.19,.34),PI,PI/4));
 // Pennants under the front eave.
 for(let k=0;k<9;k++)g.add(turn(CN(.17,.36,4,k%2?c:0xe8d8b0,-1.76+k*.44,2.9,-.12),PI,PI/4))}

const MKT_DECOR=[
 // Orc forge: weapon rack, anvil, burning furnace with chimney.
 (g,L)=>{mktRoof(g,0x9a3424,0x4a2a18);
  axe(g,-1.35,1.95,-2.7,.25);sword(g,-.7,1.9,-2.7,PI);sword(g,.7,1.9,-2.7,PI);axe(g,1.35,1.95,-2.7,-.25);shield(g,0,2.2,-2.72,0x8a2418,.42);
  sword(g,-1.05,1.22,.05,PI/2);axe(g,.75,1.24,.1,PI/2);crate(g,-1.45,-.02,.4,1.17,.4);
  g.add(B(1,1.2,1,0x6a6058,2.85,.6,-1.5),B(1.15,.18,1.15,0x857a6c,2.85,1.26,-1.5),B(.56,.5,.1,0x1a100c,2.85,.55,-.98),B(.6,3,.6,0x5a524a,2.95,2.8,-1.8),B(.75,.2,.75,0x857a6c,2.95,4.35,-1.8));
  L.flame(.3,.75,0xff6a18,2.85,1.7,-1.4);L.flame(.14,.34,0xff8a20,2.85,.5,-.9);
  g.add(CY(.3,.4,.45,8,0x6a4a2a,-2.75,.22,.35),B(.5,.2,.4,0x4a4c54,-2.75,.55,.35),B(.9,.2,.42,0x6a6e78,-2.75,.74,.35),turn(CN(.16,.45,5,0x6a6e78,-3.4,.74,.35),0,0,PI/2));
  barrel(g,2.75,.1);sword(g,2.65,1.2,.05,.2);sword(g,2.9,1.15,.1,-.25);for(const x of[-2.1,2.1])banner(g,x,2.85,-.02,0xa82a1c)},
 // Armorer: shields, armor stands and blue banners.
 (g,L)=>{mktRoof(g,0x2c5a9a,0xb8b0a0);
  shield(g,-1.25,2.05,-2.72,0x2a5aa8);shield(g,0,2.25,-2.72,0x2a5aa8,.55);shield(g,1.25,2.05,-2.72,0x8a2a2a);
  for(const x of[-2.85,2.85]){g.add(CY(.4,.46,.12,8,0x5a3820,x,.06,.1),pole(.07,0x5a3820,x,.6,.1,1.1),CY(.42,.28,.75,8,0xaab2c0,x,1.4,.1),B(.2,.55,.05,0xc9a24a,x,1.45,.46),SP(.2,0x8c94a4,x-.45,1.68,.1),SP(.2,0x8c94a4,x+.45,1.68,.1),SP(.25,0xb8c0cc,x,2.08,.1),B(.34,.07,.1,0x1a1a20,x,2.08,.33),CN(.08,.42,5,0xa82a1c,x,2.48,.1))}
  for(const x of[-1,1]){g.add(HS(.27,0xb8c0cc,x,1.16,.02),CY(.29,.29,.07,8,0xc9a24a,x,1.19,.02));for(const k of[-1,1])g.add(turn(CN(.06,.32,5,0xe8dcc0,x+k*.3,1.34,.02),0,0,-k*.9))}
  shield(g,-.35,1.38,.18,0x3a7a3a,.24);for(const x of[-2.1,2.1])banner(g,x,2.85,-.02,0x2a52a0)},
 // Arcane vault: spell books, glowing crystals and a floating orb.
 (g,L)=>{mktRoof(g,0x6a38a0,0xc9a24a);
  for(const y of[1.45,2.15]){g.add(B(3.4,.09,.32,0x4a2e18,0,y,-2.68));for(let k=0;k<17;k++)if(k%6!=4)g.add(B(.13,.36+(k%3)*.07,.24,[0x8a2a3a,0x2a4a8a,0x3a6a3a,0xc9a24a,0x6a2a7a][(k+(y>2?2:0))%5],-1.5+k*.18,y+.23+(k%3)*.035,-2.66))}
  g.add(turn(B(.6,.09,.46,0x4a1a60,-.95,1.22,.02),0,.3),turn(B(.52,.05,.4,0xf0e6c8,-.95,1.29,.02),0,.3),CY(.2,.28,.16,8,0xc9a24a,.9,1.25,0));
  const orb=L.live(mesh(geo('Icosahedron',.27,1),0,.9,1.65,0,MB(0xc890ff)));orb.add(mesh(geo('Torus',.4,.025,5,24),0,0,0,0,MB(0xffd870)));
  L.anim(t=>{orb.position.y=1.68+Math.sin(t*2)*.08;orb.rotation.set(t*.9,t*1.3,0)});
  for(const x of[-2.9,2.9]){g.add(CY(.4,.55,.5,6,0x6a627a,x,.25,0),CY(.46,.46,.12,6,0x8a82a0,x,.55,0));
   const cr=L.live(mesh(geo('Octahedron',.34,0),0,x,1.5,0,MB(0xb070ff)));cr.scale.y=1.8;cr.add(mesh(geo('Octahedron',.17,0),0,0,0,0,MB(0xf0e0ff)));L.anim(t=>{cr.position.y=1.55+Math.sin(t*2.4+x)*.16;cr.rotation.y=t*1.5});
   for(const[dx,dz,h]of[[.45,.25,.6],[-.4,.35,.4],[.2,-.45,.5]])g.add(turn(mesh(geo('Cone',.13,h,5),0,x+dx,h/2,dz,MB(0x8a50d8)),dz*.5,0,-dx*.5))}
  for(const x of[-2.1,2.1])banner(g,x,2.85,-.02,0x52248a)},
 // Alchemist: bubbling cauldron, potion shelves and giant mushrooms.
 (g,L)=>{mktRoof(g,0x3a7a34,0x5a3a20);
  for(const y of[1.45,2.15]){g.add(B(3.4,.09,.34,0x4a2e18,0,y,-2.66));for(let k=0;k<9;k++)bottle(g,-1.5+k*.375,y+.04,-2.63,[0x50ff70,0xff5050,0x50a0ff,0xffe040,0xc060ff][(k+(y>2?3:0))%5],.9)}
  [[-1.3,0x50ff70,1.2],[-.95,0xff5050,.9],[-.65,0x50a0ff,1],[.75,0xffe040,1],[1.1,0xc060ff,1.3]].forEach(([x,c,s])=>bottle(g,x,1.17,.05,c,s));
  g.add(SP(.62,0x2e2e36,2.95,.72,.2,[1,.85,1]),turn(mesh(geo('Torus',.48,.09,6,16),0x4a4a54,2.95,1.18,.2),PI/2),mesh(geo('Circle',.46,16),0,2.95,1.17,.2,MB(0x60ff60)));g.children[g.children.length-1].rotation.x=-PI/2;
  for(let k=0;k<3;k++){const a=k*PI*2/3;g.add(turn(pole(.08,0x2e2e36,2.95+Math.cos(a)*.45,.2,.2+Math.sin(a)*.45,.45),0,0,Math.cos(a)*.3))}
  L.flame(.22,.45,0xff7a20,2.95,.2,.62);
  for(let k=0;k<6;k++){const b=L.live(mesh(geo('Sphere',.1,6,5),0,2.95,1.2,.2,MB(0xa0ff90))),o=k*.37;L.anim(t=>{const p=(t*.55+o)%1;b.position.set(2.95+Math.sin(k*2.3+p*3)*.28,1.2+p*1.3,.2+Math.cos(k*1.7)*.28);b.scale.setScalar(Math.sin(p*PI)*(.6+k%3*.3)+.01)})}
  for(const[x,z,s]of[[-2.9,.3,1],[-3.25,-.45,.65],[-2.55,.85,.45]]){g.add(CY(.14*s,.22*s,1*s,7,0xe8dcc0,x,.5*s,z),HS(.55*s,0xb03428,x,.95*s,z,[1,.85,1]),CY(.55*s,.55*s,.05,8,0xd8c8a0,x,.95*s,z));for(let k=0;k<5;k++){const a=k*1.3;g.add(SP(.08*s,0xf4ecd8,x+Math.cos(a)*.36*s,1.27*s,z+Math.sin(a)*.36*s))}}
  barrel(g,-2.85,-1.5);for(const x of[-2.1,2.1])banner(g,x,2.85,-.02,0x2c6a28)},
 // Cobbler: boots on display, stretched hides and bolts of leather.
 (g,L)=>{mktRoof(g,0xb07a30,0x5a3418);
  g.add(B(3.4,.09,.34,0x4a2e18,0,1.55,-2.66));for(let k=0;k<5;k++)mktBoot(g,-1.4+k*.7,1.6,-2.66,[0x7a4a24,0x4a2e1a,0x9a6a34,0x5a2a1a,0x3a3a44][k],.85,.5);
  for(const x of[-1,0,1])g.add(turn(B(.7,.55,.05,x?0xc09a64:0x8a5a34,x*1.15,2.4,-2.7),0,0,x*.15));
  mktBoot(g,-1.15,1.17,.05,0x8a5028,1.1,.7);mktBoot(g,-.8,1.17,.05,0x8a5028,1.1,.4);mktBoot(g,.95,1.17,.05,0x4a3a30,1.1,-.5);
  g.add(turn(pole(.11,0xa86a3a,.4,1.28,.1,.6,8),0,0,PI/2),turn(pole(.1,0x6a3a24,.42,1.46,.02,.55,8),0,0,PI/2));
  for(const x of[2.65,3.55])g.add(pole(.07,0x5a3820,x,.9,.1,1.8));g.add(turn(pole(.06,0x5a3820,3.1,1.75,.1,1.15),0,0,PI/2),B(.7,1.1,.06,0xb8905c,3.1,1.15,.1),B(.9,.2,.07,0xb8905c,3.1,1.5,.1),B(.3,.3,.08,0x8a6038,3.2,1,.1));
  crate(g,-2.9,.1,.75);mktBoot(g,-3.05,.75,.15,0x6a3a1c,1,.9);crate(g,-2.85,-.85,.6,0,-.3);sack(g,-3.4,.75);for(const x of[-2.1,2.1])banner(g,x,2.85,-.02,0x8a5a22)}];

function mktShop(i,p){const g=new THREE.Group(),ry=Math.atan2(MKT_FOCUS.x-p.x,MKT_FOCUS.z-p.z);g.position.set(MX+p.x,0,p.z);g.rotation.y=ry;g.updateMatrixWorld();
 const at=(x,y,z)=>g.localToWorld(V(x,y,z));
 // The stall is baked into the static world; animated pieces go in a twin group in the scene, so they keep local coordinates.
 const dyn=new THREE.Group();dyn.position.copy(g.position);dyn.rotation.y=ry;S.add(dyn);
 const L={flame:(r,h,c,x,y,z)=>mktFlame(r,h,c,x,y,z,dyn),live:m=>(dyn.add(m),m),anim:f=>MKT_ANIM.push(f)};
 mktStall(g,MKT_C[i]);MKT_DECOR[i](g,L);
 // Hanging lanterns on the front posts.
 for(const x of[-2.1,2.1]){g.add(B(.08,.08,.5,0x2a2a30,x,2.35,.02),B(.26,.06,.26,0x2a2a30,x,2.2,.25),mesh(geo('Box',.18,.24,.18),0,x,2.05,.25,MB(0xffc860)),B(.24,.05,.24,0x2a2a30,x,1.92,.25))}
 W.add(g);
 const q=at(0,2.6,.8);torch(0xffb060,.18,5,q.x,q.y,q.z);
 const gq=at(0,1.6,-1.8);torch(MKT_C[i],.3,4,gq.x,gq.y,gq.z)}

// ---------- Plaza: fountain, lamp posts, palisade and forest ----------
function mktFountain(){const{x,z}=MKT_FOUNT,X=MX+x,g=new THREE.Group();g.position.set(X,0,z);
 g.add(CY(1.7,1.85,.3,12,0x6a645c,0,.15,0),CY(1.55,1.55,.45,12,0x8a8478,0,.45,0),turn(mesh(geo('Torus',1.45,.17,6,12),0xaaa294,0,.7,0),PI/2),CY(.35,.5,1.2,8,0x9a9286,0,1.1,0),CY(.75,.35,.3,10,0xaaa294,0,1.7,0),CY(.18,.22,.5,8,0x9a9286,0,2.05,0));
 for(let k=0;k<4;k++){const a=k*PI/2+PI/4;g.add(B(.4,.55,.4,0x7a7468,Math.cos(a)*1.65,.5,Math.sin(a)*1.65),SP(.2,0xc9a24a,Math.cos(a)*1.65,.9,Math.sin(a)*1.65))}
 W.add(g);
 const water=flat(geo('Circle',1.34,24),fx(0x40c8ff,.8),X,.69,z),top=flat(geo('Circle',.66,18),fx(0x80e0ff,.85),X,1.87,z),orb=mesh(geo('Octahedron',.26,0),0,X,2.65,z,MB(0xa0f0ff));S.add(water,top,orb);
 const drops=[];for(let k=0;k<28;k++){const d=mesh(geo('Sphere',.06,5,4),0,X,2,z,MB(k%3?0x90e0ff:0xe0fbff));S.add(d);drops.push(d)}
 MKT_ANIM.push(t=>{orb.position.y=2.68+Math.sin(t*1.8)*.12;orb.rotation.y=t;water.material.opacity=.72+.1*Math.sin(t*3);
  drops.forEach((d,k)=>{const p=(t*.8+k*.137)%1,a=k*2.4,r=.15+p*1.05;d.position.set(X+Math.cos(a)*r,2.2+p*1.1-p*p*2.6,z+Math.sin(a)*r)})})}
function mktLamp(x,z){const X=MX+x;W.add(CY(.28,.38,.35,8,0x6a645c,X,.17,z),B(.2,2.4,.2,0x4a2e18,X,1.4,z),B(.34,.1,.34,0x3a3a40,X,2.2,z),CY(.34,.18,.35,8,0x3a3a40,X,2.75,z));
 mktFlame(.24,.6,0xff9a24,X,3.2,z);torch(0xffa044,.45,7,X,3.3,z)}
function mktPine(x,z,s){const c=[0x1e4a28,0x275a2c,0x336a2e,0x244e36][rnd(0,4)|0];W.add(CY(.18*s,.3*s,1.3*s,6,0x4a2e1c,x,.65*s,z));
 for(let j=0;j<4;j++)W.add(turn(CN((1.55-j*.32)*s,(1.5-j*.12)*s,8,j%2?c:new THREE.Color(c).multiplyScalar(1.18).getHex(),x,(1.5+j*.78)*s,z),0,rnd(0,3)))}
function mktRock(x,z,r){const m=mesh(geo('Dodecahedron',r,0),[0x77706a,0x8a8278,0x66605c][rnd(0,3)|0],x,r*.35,z);m.rotation.set(rnd(0,3),rnd(0,3),0);m.scale.y=.65;W.add(m)}
function mktPerimeter(){const RW=16.7,down=V(1,0,1).normalize();
 // Tall sharpened logs behind the shops, a low stone wall on the camera side so it never hides anyone.
 for(let i=0;i<150;i++){const a=i/150*PI*2,cx=Math.cos(a),cz=Math.sin(a),x=MX+cx*RW,z=cz*RW;
  if(cx*down.x+cz*down.z>.25){if(i%2==0){W.add(turn(B(.75,rnd(.5,.75),1.3,i%4?0x857c72:0x746c62,x,.3,z),0,-a))}continue}
  const h=rnd(2,2.6);W.add(CY(.3,.34,h,7,i%2?0x6a4426:0x7a5030,x,h/2,z),CN(.31,.65,7,0xa88050,x,h+.32,z));
  if(i%3==0)W.add(turn(B(.14,.2,2.2,0x3a2a1c,MX+cx*(RW-.34),1.5,cz*(RW-.34)),0,-a))}
 for(const off of[-1.9,-1.05,1.05,1.9]){const a=Math.atan2(-1,-1)+off,x=MX+Math.cos(a)*(RW-.5),z=Math.sin(a)*(RW-.5),g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=Math.atan2(MX-x,-z);
  g.add(pole(.13,0x4a2e18,0,2.2,0,4.4),CN(.18,.5,6,0xe8c860,0,4.65,0));banner(g,0,4.1,.18,0x9a2418,.9,1.9);W.add(g)}
 for(let i=0;i<340;i++){const a=rnd(0,PI*2),rr=rnd(18,29),front=Math.cos(a)*down.x+Math.sin(a)*down.z>.25;mktPine(MX+Math.cos(a)*rr,Math.sin(a)*rr,front?rnd(.55,.85):rnd(.9,1.6))}
 for(let i=0;i<60;i++){const a=rnd(0,PI*2),rr=rnd(14.8,19);mktRock(MX+Math.cos(a)*rr,Math.sin(a)*rr,rnd(.2,.7))}}

function buildMarketRoom(){
 mktGround();mktPerimeter();mktFountain();
 for(const[x,z]of MKT_LAMPS)mktLamp(x,z);
 // Supplies, campfire and tufts between the shops.
 const clutter=(u,v,fn)=>{const p=mktW(u,v),g=new THREE.Group();g.position.set(MX+p.x,0,p.z);g.rotation.y=rnd(0,6);fn(g);W.add(g)};
 clutter(-11,-8,g=>{crate(g,0,0,.9);crate(g,.1,0,.6,.9,.7);barrel(g,1,.1);sack(g,.5,.8);sack(g,-.8,.5,0x9a8050)});
 clutter(11,-8,g=>{barrel(g,0,0,1.1);barrel(g,.85,.2);barrel(g,.4,.8,.8);crate(g,-1,.2,.7)});
 {const p=mktW(7,-9.5),X=MX+p.x;for(let k=0;k<9;k++){const a=k/9*PI*2;mktRock(X+Math.cos(a)*.8,p.z+Math.sin(a)*.8,.24)}
  for(let k=0;k<3;k++){const l=turn(pole(.13,0x4a2e18,X,.2,p.z,1.2),0,k*PI/3,PI/2);l.rotation.order='YXZ';W.add(l)}mktFlame(.42,1,0xff6a18,X,.75,p.z);torch(0xff8030,1,6,X,1.5,p.z)}
 for(let i=0;i<220;i++){const a=rnd(0,PI*2),r=rnd(12.8,16),x=Math.cos(a)*r,z=Math.sin(a)*r;if(MKT_POS.some(p=>Math.hypot(x-p.x,z-p.z)<4.5))continue;
  for(let j=0;j<3;j++){const t=CN(.07,.45,3,i%2?0x8a9a38:0x5f8a2c,MX+x+rnd(-.2,.2),.2,z+rnd(-.2,.2));t.rotation.set(rnd(-.3,.3),0,rnd(-.3,.3));W.add(t)}
  if(i%7==0)W.add(SP(.09,[0xf0e060,0xe86090,0xf4f0e8][i%3],MX+x,.35,z))}
 // Shops, vendors and the interaction circle in front of each one.
 const LOOK=[{skin:0x5a8a30,cloth:0x6a2018,w:0,s:.95,tusk:1,pad:1,hair:1},{skin:0xd09a70,cloth:0x203a60,w:13,s:.92,pad:1},{skin:0x9ab0e0,cloth:0x46206a,w:15,s:.9,ear:1,fem:1},{skin:0x90c040,cloth:0x24481c,w:12,s:.8,ear:1},{skin:0x8a5a34,cloth:0x5a3a18,w:1,s:.98,horn:1,tusk:1}];
 MKT_POS.forEach((p,i)=>{mktShop(i,p);
  const ry=Math.atan2(MKT_FOCUS.x-p.x,MKT_FOCUS.z-p.z),v=fig({eye:0xffd24a,...LOOK[i]});v.position.set(MX+p.x-Math.sin(ry)*.9,.15,p.z-Math.cos(ry)*.9);v.rotation.y=ry;S.add(v);
  MKT_ANIM.push(t=>{v.position.y=.15+Math.abs(Math.sin(t*1.6+i))*.05;v.userData.up.rotation.y=Math.sin(t*.7+i*2)*.18;v.userData.hd.rotation.y=Math.sin(t*1.1+i)*.3});
  const c=MKT_C[i],rg=flat(geo('Ring',3.05,3.3,40),fx(c,.45,{depthWrite:false}),MX+p.x,.19,p.z),spin=new THREE.Group();spin.position.set(MX+p.x,.2,p.z);
  const mat=fx(0xffe090,.5,{depthWrite:false});for(let k=0;k<8;k++){const a=k*PI/4,d=flat(geo('Circle',.16,4),mat,Math.cos(a)*3.17,0,Math.sin(a)*3.17);spin.add(d)}
  S.add(rg,spin);VND.push({rg,spin})})}
// Per-frame animation while the shop is open (called from marketUI on host and guests).
function mktAnimate(t){for(const f of MKT_ANIM)f(t);
 MKT_FLAMES.forEach((m,i)=>{m.scale.set(1+.1*Math.sin(t*13+i*3),1+.22*Math.sin(t*9+i*1.7),1+.1*Math.cos(t*11+i));m.rotation.y=t*3+i})}
