// Fixed arena layout and spatial index for obstacles.
const OB=[],AW=[],SL=[];
const WT=[],WL=[],AVO=[];let OBW=[];
const touches=(list,x,z,radiusOf)=>list.some(o=>{const q=radiusOf(o);return Math.abs(x-o.x)<q&&Math.abs(z-o.z)<q&&Math.hypot(x-o.x,z-o.z)<q});
function freeAt(x,z,r,minC){const d=Math.hypot(x,z),q=o=>o.r+r+2.2;return d<AR-r-2&&d>r+minC&&![OB,WT,WL].some(l=>touches(l,x,z,q))&&!AVO.some(a=>Math.hypot(x-a[0],z-a[1])<a[2]+r)}
const NONE=[];let nOB,nWL,nWT,nOBW;
function spatial(list){const cells=new Map(),at=v=>Math.floor(v/8);
 for(const o of list){const q=o.r+3;for(let i=at(o.x-q);i<=at(o.x+q);i++)for(let j=at(o.z-q);j<=at(o.z+q);j++){const k=i*1000+j;let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(o)}}
 return(x,z)=>cells.get(at(x)*1000+at(z))||NONE}
let _s=1337;const sr=(a=0,b=1)=>{_s|=0;_s=_s+0x6D2B79F5|0;let t=Math.imul(_s^_s>>>15,1|_s);t=t+Math.imul(t^t>>>7,61|t)^t;return a+((t^t>>>14)>>>0)/4294967296*(b-a)};
// Wall/gate/floor/torch-post builders shared by the permanent world and the arena fort; walls are collected in `out`, meshes go through `add`.
function wallKit(add,out){
 const SPC=1.2,WR=.75;
 const build=pts=>{for(let i=0;i<pts.length;i++){const[x,z]=pts[i];out.push({x,z,r:WR});const pc=add(mesh(geo('Cylinder',.62,.72,1.5,6),[0x544c42,0x4a443c,0x5e564b][i%3],x,.75,z));pc.rotation.y=i;add(mesh(geo('Cylinder',.66,.66,.12,6),0x2a2622,x,1.5,z));if(i%3==0)add(mesh(geo('Cone',.2,.9,4),0x2e2a26,x,1.95,z));else if(i%3==1)add(mesh(geo('Dodecahedron',.28,0),0x3e3a34,x+.2,1.75,z-.1));if(i>0){const[px,pz]=pts[i-1],dx=x-px,dz=z-pz,l=Math.hypot(dx,dz);if(l<SPC*1.6){const w=add(B(l,1.05+(i%2)*.18,1.1,i%2?0x4a443b:0x40392f,(x+px)/2,.52+(i%2)*.09,(z+pz)/2));w.rotation.y=-Math.atan2(dz,dx)}}}};
 const line=(x1,z1,x2,z2)=>{const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/SPC)),p=[];for(let k=0;k<=n;k++)p.push([x1+(x2-x1)*k/n,z1+(z2-z1)*k/n]);build(p)};
 const ring=(cx,cz,r,gates,gw=3.7)=>{const n=Math.ceil(PI*2*r/SPC),ha=gw/2/r;let p=[];for(let k=0;k<=n;k++){const a=k/n*PI*2;if(gates.some(g=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<ha)){if(p.length)build(p);p=[];continue}p.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r])}if(p.length)build(p)};
 const floor=(x,z,r)=>{const f=add(new THREE.Mesh(geo('Circle',r,24),M(0x3c352f)));f.rotation.x=-PI/2;f.position.set(x,.025,z);f.receiveShadow=true};
 const deco=(x,z)=>{add(B(.25,2.8,.25,0x2e2018,x,1.4,z));add(B(.8,1.2,.05,0x5a1414,x+.45,2.1,z));add(B(.7,.35,.7,0x2a2826,x,.18,z));add(SP(.2,0xcfc5a8,x,2.95,z,[1,1.05,1.1]));for(const s of[-1,1])add(CN(.05,.4,4,0xe0d8c0,x+s*.14,3,z+.12)).rotation.z=-s*1.1;add(CY(.35,.25,.2,6,0x1e1a16,x,2.78,z+.01))};
 return{build,line,ring,floor,deco}}
// Ruined obelisk: broken, leaning stone drums over a rubble base, spikes, an impaled skull, bones and (sometimes) a burning brazier.
// Decoration uses its own hash-based randomness so the obstacle layout (sr stream) stays identical for every peer.
function ruinObelisk(add,x,z,kk,h,ry,k){let n=0;const dr=(a,b)=>a+hsh(k*977+(x*13|0),++n+(z*7|0))*(b-a),rock=(r,c,px,py,pz,sy=1)=>{const m=add(mesh(geo('Dodecahedron',r,0),c,px,py,pz));m.rotation.set(dr(0,3),dr(0,3),dr(0,3));m.scale.set(1,sy,1);return m};
 const ST=[0x625c54,0x514c45,0x6e685f,0x433f3a];
 for(let j=0;j<7;j++){const a=j/7*PI*2+dr(-.3,.3);rock(dr(.38,.62),ST[j%4],x+Math.cos(a)*kk*1.05,.22,z+Math.sin(a)*kk*1.05,.65)}
 let y=.3,lx=0,lz=0;const tiers=3;
 for(let t=0;t<tiers;t++){const th=h/tiers*(t==tiers-1?1.15:1),w=1-t*.14;lx+=dr(-.07,.07);lz+=dr(-.07,.07);
  const d=add(CY(kk*(w-.1),kk*w,th,6,ST[(t+k)%4],x+lx,y+th/2,z+lz));d.rotation.y=ry+t*.5;
  const ring=add(CY(kk*(w-.02),kk*(w-.02),.14,6,0x24211e,x+lx,y+.02,z+lz));ring.rotation.y=ry+t*.5;
  if(t<tiers-1)for(let c=0;c<3;c++){const ca=dr(0,PI*2),cr=kk*(w-.05);add(B(.05,th*.7,.05,0x1a1816,x+lx+Math.cos(ca)*cr,y+th*.55,z+lz+Math.sin(ca)*cr)).rotation.y=-ca}
  y+=th}
 for(let j=0;j<5;j++){const a=j/5*PI*2+dr(-.4,.4),hh=dr(.5,1.5),s=add(CN(.2,hh,4,0x2e2b27,x+lx+Math.cos(a)*kk*.55,y+hh/2-.05,z+lz+Math.sin(a)*kk*.55));s.rotation.set(Math.sin(a)*.25,0,-Math.cos(a)*.25)}
 const sk=dr(0,1);
 if(sk<.5){const sx=x+lx,sz=z+lz,sy=y+.35;add(SP(.26,0xcfc5a8,sx,sy+.4,sz,[1,1.05,1.1]));add(B(.3,.14,.24,0xb8ad90,sx,sy+.2,sz+.1));add(B(.06,.5,.06,0x3a2a1a,sx,sy-.1,sz));
  for(const e of[-1,1])add(SP(.07,0x0a0604,sx+e*.1,sy+.42,sz+.2));
  for(const e of[-1,1])add(CN(.06,.4,4,0xe0d8c0,sx+e*.2,sy+.42,sz+.18)).rotation.z=-e*1.2}
 else if(sk<.8){const bx=x+lx,bz=z+lz;add(CY(.5,.3,.3,6,0x1e1a16,bx,y+.15,bz));const f=add(CN(.34,.9,5,0,bx,y+.75,bz,MB(0xff6a24)));add(CN(.18,.6,5,0,bx,y+.9,bz,MB(0xffc060)));torch(0xff6a24,1.1,13,bx,y+1,bz)}
 else{add(B(.9,1.4,.05,0x4a1414,x+lx,y-.5,z+lz+kk*.85)).rotation.z=dr(-.08,.08);add(B(1.1,.08,.08,0x3a2a1a,x+lx,y+.2,z+lz+kk*.87));for(const e of[-1,1])add(B(.22,.35,.05,0x4a1414,x+lx+e*.34,y-1.35,z+lz+kk*.85))}
 for(let j=0;j<4;j++){const a=dr(0,PI*2);add(B(.28,.05,.05,0xd8cfb4,x+Math.cos(a)*kk*1.6,.06,z+Math.sin(a)*kk*1.6)).rotation.y=dr(0,3)}}
function genMap(){for(const[gx,gz]of GATES)AVO.push([gx,gz,7]);const add=m=>{W.add(m);return m};
 const{build,line,ring,floor,deco}=wallKit(add,WL);
 const bridges=[];
 const bridge=(bx,bz,bd)=>{bridges.push([bx,bz]);const g=add(new THREE.Group());g.position.set(bx,0,bz);g.rotation.y=-bd;g.add(B(5.2,.22,6.2,0x7a5230,0,.14,0));for(let j=-2.2;j<=2.21;j+=.55)g.add(B(.05,.24,6.2,0x5a3a20,j,.15,0));for(const sx of[-2.6,2.6]){g.add(B(.15,.12,6.2,0x5a3a20,sx,.75,0));for(const sz of[-2.9,0,2.9])g.add(B(.18,.8,.18,0x4a2e18,sx,.45,sz))}AVO.push([bx,bz,5])};
 const river=(pts,bfs)=>{const L=[];for(let i=0;i<pts.length-1;i++){const[a,b]=pts[i],[c,d]=pts[i+1],n=Math.ceil(Math.hypot(c-a,d-b)/2.2);for(let k=0;k<n;k++)L.push([a+(c-a)*k/n,b+(d-b)*k/n])}const brs=bfs.map(f=>Math.round(L.length*f));
  L.forEach(([x,z],i)=>{const br=brs.find(b=>Math.abs(i-b)<=1);if(br!=null){if(i==br){const n2=L[Math.min(i+1,L.length-1)],p2=L[Math.max(i-1,0)];bridge(x,z,Math.atan2(n2[1]-p2[1],n2[0]-p2[0]));waterDisc(x,z,1.6)}else waterDisc(x,z,.9);return}WT.push({x,z,r:1.6})})};
 floor(0,-32,6.2);ring(0,-32,6.5,[PI/2]);deco(0,-34);AVO.push([0,-32,8]);
 floor(34,4,7.2);ring(34,4,7.5,[PI,-PI/2]);deco(36,4);AVO.push([34,4,9]);
 floor(0,36,5.5);ring(0,36,5.8,[-PI/2]);line(-1.85,30.4,-1.85,23);line(1.85,30.4,1.85,23);deco(0,38);AVO.push([0,33,9]);
 floor(-34,-2,6);line(-40,-8,-28,-8);line(-40,4,-28,4);line(-40,-8,-40,4);line(-28,-8,-28,-3.85);line(-28,-.15,-28,4);deco(-36,-2);AVO.push([-34,-2,9]);
 river([[-62,-24],[-46,-20],[-34,-26],[-22,-38],[-16,-50],[-14,-63]],[.3,.72]);
 river([[63,24],[48,20],[36,26],[24,38],[18,50],[16,64]],[.3,.72]);
 for(const[x,z,r,dbl]of[[18,-14,2.6,1],[-18,16,3,1],[44,-38,3,0],[-46,40,3.2,1],[-50,-50,2.8,0],[52,-10,2.4,1],[-20,50,2.6,0],[10,-50,2.4,1],[30,50,2.4,0]]){WT.push({x,z,r});if(dbl){const a2=sr(0,PI*2);WT.push({x:x+Math.cos(a2)*r*.9,z:z+Math.sin(a2)*r*.9,r:r*.75})}}
 for(const w of WT)waterDisc(w.x,w.z,w.r);
 buildWater(bridges);
 for(let k=0;k<45;k++)for(let t=0;t<40;t++){const a=sr(0,PI*2),d=sr(10,AR-4),x=Math.cos(a)*d,z=Math.sin(a)*d,kk=sr(1.1,1.6);if(!freeAt(x,z,kk,8))continue;const h=sr(2.2,3.4),ry=sr(0,3);
  ruinObelisk(add,x,z,kk,h,ry,k);
  OB.push({x,z,r:kk+.1});break}
 indexObstacles();buildGrid();mmBuild()}
function indexObstacles(){OBW=OB.concat(WT,WL);[nOB,nWL,nWT,nOBW]=[OB,WL,WT,OBW].map(spatial)}
// Temporary walls were added to or removed from WL: only the nav cells around "blocks" are recomputed.
function wallsChanged(blocks){indexObstacles();patchGrid(blocks);mmBuild()}
