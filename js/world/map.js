// Fixed arena layout and spatial index for obstacles.
const OB=[],AW=[],SL=[];
const WT=[],WL=[],AVO=[];let OBW=[];
const WMAT=new THREE.MeshLambertMaterial({color:0x5aa8d8,map:wtex,emissive:0x0a2a40,transparent:true,opacity:.9});
function waterDisc(x,z,r){W.add(flat(geo('Circle',r+.35,20),M(0x5a4a30),x,.03,z),flat(geo('Circle',r,20),WMAT,x,.045,z))}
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
 const build=pts=>{for(let i=0;i<pts.length;i++){const[x,z]=pts[i];out.push({x,z,r:WR});add(mesh(geo('Cylinder',.62,.72,1.5,6),0x6e6252,x,.75,z));if(i%3==0)add(mesh(geo('Cone',.2,.6,4),0x8a6a40,x,1.8,z));if(i>0){const[px,pz]=pts[i-1],dx=x-px,dz=z-pz,l=Math.hypot(dx,dz);if(l<SPC*1.6){const w=add(B(l,1.05,1.1,0x5e5446,(x+px)/2,.52,(z+pz)/2));w.rotation.y=-Math.atan2(dz,dx)}}}};
 const line=(x1,z1,x2,z2)=>{const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/SPC)),p=[];for(let k=0;k<=n;k++)p.push([x1+(x2-x1)*k/n,z1+(z2-z1)*k/n]);build(p)};
 const ring=(cx,cz,r,gates,gw=3.7)=>{const n=Math.ceil(PI*2*r/SPC),ha=gw/2/r;let p=[];for(let k=0;k<=n;k++){const a=k/n*PI*2;if(gates.some(g=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<ha)){if(p.length)build(p);p=[];continue}p.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r])}if(p.length)build(p)};
 const floor=(x,z,r)=>{const f=add(new THREE.Mesh(geo('Circle',r,24),M(0x5a5048)));f.rotation.x=-PI/2;f.position.set(x,.025,z);f.receiveShadow=true};
 const deco=(x,z)=>{add(B(.25,2.6,.25,0x4a3020,x,1.3,z));add(B(.8,1.1,.05,0xa02020,x+.45,2,z));add(B(.7,.35,.7,0x3a3a3a,x,.18,z))};
 return{build,line,ring,floor,deco}}
function genMap(){for(const[gx,gz]of GATES)AVO.push([gx,gz,7]);const add=m=>{W.add(m);return m};
 const{build,line,ring,floor,deco}=wallKit(add,WL);
 const bridge=(bx,bz,bd)=>{const g=add(new THREE.Group());g.position.set(bx,0,bz);g.rotation.y=-bd;g.add(B(5.2,.22,6.2,0x7a5230,0,.14,0));for(let j=-2.2;j<=2.21;j+=.55)g.add(B(.05,.24,6.2,0x5a3a20,j,.15,0));for(const sx of[-2.6,2.6]){g.add(B(.15,.12,6.2,0x5a3a20,sx,.75,0));for(const sz of[-2.9,0,2.9])g.add(B(.18,.8,.18,0x4a2e18,sx,.45,sz))}AVO.push([bx,bz,5])};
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
 for(let k=0;k<45;k++)for(let t=0;t<40;t++){const a=sr(0,PI*2),d=sr(10,AR-4),x=Math.cos(a)*d,z=Math.sin(a)*d,kk=sr(1.1,1.6);if(!freeAt(x,z,kk,8))continue;const h=sr(2.2,3.4),ry=sr(0,3);
  for(const[top,bot,hh,c,y]of[[1.05,1.15,.5,0x5a5048,.25],[.75,.9,h,0x7a6a58,h/2+.3],[.95,.8,.4,0x5a4e42,h+.5]])add(CY(kk*top,kk*bot,hh,6,c,x,y,z)).rotation.y=ry;
  if(sr()<.5)for(const sx of[-1,1]){const t2=add(CN(.16,.9,4,0xe8e0c8,x+sx*kk*.55,h+1,z));t2.rotation.z=-sx*.5}
  if(sr()<.35){add(B(.9,1.3,.05,0xa02020,x,h-.4,z+kk*.8));add(B(1.1,.08,.08,0x5a3a20,x,h+.25,z+kk*.82))}
  OB.push({x,z,r:kk+.1});break}
 OBW=OB.concat(WT,WL);[nOB,nWL,nWT,nOBW]=[OB,WL,WT,OBW].map(spatial);buildGrid();mmBuild()}
