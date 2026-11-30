// Static arena scenery, baked into sector meshes.
const AR=63;
const W=new THREE.Group(),TORCH=[];
const torch=(c,int,range,x,y,z)=>TORCH.push({c:new THREE.Color(c).multiplyScalar(int/1.3),range,p:V(x,y,z)});
const flame=(r,h,c,x,y,z)=>W.add(CN(r,h,5,0,x,y,z,MB(c)));
function bakeWorld(){const buckets=new Map(),d=V();
 const tint=(v,n,c)=>{sat(c,1.25);if(n.y<.5&&v.y<1.6)c.multiplyScalar(.7+.3*Math.max(0,v.y)/1.6);let r=1,g=1,b=1;for(const t of TORCH){d.subVectors(t.p,v);const l=d.length();if(l>=t.range)continue;const k=Math.max(0,n.dot(d)/(l||1))*(1-l/t.range);r+=t.c.r*k;g+=t.c.g*k;b+=t.c.b*k}c.r*=r;c.g*=g;c.b*=b};
 W.updateMatrixWorld(true);
 W.traverse(m=>{if(!m.isMesh)return;const mat=m.material===WMAT?WMAT:m.material.isMeshBasicMaterial?VB:VL,e=m.matrixWorld.elements,k=Math.floor(e[12]/32)+','+Math.floor(e[14]/32)+mat.uuid;
  let b=buckets.get(k);if(!b)buckets.set(k,b={mat,parts:[]});b.parts.push([m,m.matrixWorld])});
 const wuv=(v,o)=>{o.x=v.x*.16;o.y=v.z*.16};
 for(const{mat,parts}of buckets.values()){const m=new THREE.Mesh(merge(parts,mat===VL?tint:null,mat===WMAT?wuv:null),mat);m.matrixAutoUpdate=false;S.add(m)}}
function tileTex(N,paint){const cv=document.createElement('canvas');cv.width=cv.height=N;const cx=cv.getContext('2d');paint(cx,N);
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(4,R.capabilities.getMaxAnisotropy());return t}
const wrapDraw=(N,x,y,r,fn)=>{for(const ox of[-N,0,N])for(const oy of[-N,0,N])if(x+ox>-r&&x+ox<N+r&&y+oy>-r&&y+oy<N+r)fn(x+ox,y+oy)};
const gtex=tileTex(256,(cx,N)=>{const im=cx.createImageData(N,N),d=im.data;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=fbm(x/32,y/32,4,8),f=fbm(x/6,y/6,2,43),v=.66+n*.34+(f-.5)*.12,i=(y*N+x)*4;d[i]=Math.min(255,v*255);d[i+1]=Math.min(255,v*244);d[i+2]=Math.min(255,v*222);d[i+3]=255}
 cx.putImageData(im,0,0);
 for(let i=0;i<70;i++){const x=Math.random()*N,y=Math.random()*N,r=1+Math.random()*2.6;wrapDraw(N,x,y,r+2,(a,b)=>{cx.fillStyle='rgba(60,40,20,.45)';cx.beginPath();cx.ellipse(a+.6,b+.9,r,r*.75,0,0,PI*2);cx.fill();cx.fillStyle='rgba(255,240,210,.55)';cx.beginPath();cx.ellipse(a,b,r*.8,r*.6,0,0,PI*2);cx.fill()})}
 cx.lineWidth=1.2;cx.strokeStyle='rgba(70,45,25,.35)';for(let i=0;i<10;i++){let x=Math.random()*N,y=Math.random()*N;const pts=[[x,y]];for(let j=0;j<5;j++){x+=rnd(-14,14);y+=rnd(-14,14);pts.push([x,y])}
  for(const ox of[-N,0,N])for(const oy of[-N,0,N]){cx.beginPath();pts.forEach(([a,b],k)=>k?cx.lineTo(a+ox,b+oy):cx.moveTo(a+ox,b+oy));cx.stroke()}}
 for(let i=0;i<40;i++){const x=Math.random()*N,y=Math.random()*N,r=4+Math.random()*10;wrapDraw(N,x,y,r,(a,b)=>{const g=cx.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,'rgba(255,245,220,.18)');g.addColorStop(1,'rgba(255,245,220,0)');cx.fillStyle=g;cx.fillRect(a-r,b-r,r*2,r*2)})}});
gtex.repeat.set(26,26);
const wtex=tileTex(128,(cx,N)=>{const im=cx.createImageData(N,N),d=im.data;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=fbm(x/16,y/16,3,8),r=Math.abs(n-.5)*2,c=r<.08?1-r/.08:0,v=.62+n*.3+c*.5,i=(y*N+x)*4;d[i]=Math.min(255,v*200);d[i+1]=Math.min(255,v*235);d[i+2]=Math.min(255,v*255);d[i+3]=255}
 cx.putImageData(im,0,0)});
function buildGround(){const SZ=(AR+14)*2,SEG=110,G=new THREE.PlaneGeometry(SZ,SZ,SEG,SEG);G.rotateX(-PI/2);
 const p=G.attributes.position,col=new Float32Array(p.count*3),c=new THREE.Color(),k=new THREE.Color(),d=V(),up=V(0,1,0),v=V();
 const DIRT=new THREE.Color(0x9a6038),DARK=new THREE.Color(0x6e4228),SAND=new THREE.Color(0xb88a58),DRY=new THREE.Color(0x8a8a3c),GRASS=new THREE.Color(0x587f2a),FOREST=new THREE.Color(0x35501f),MUD=new THREE.Color(0x4a3a24);
 const near=(list,x,z,pad)=>{let m=1;for(const o of list){const q=Math.hypot(x-o.x,z-o.z)-o.r;if(q<pad)m=Math.min(m,Math.max(0,q)/pad)}return m};
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),n1=fbm(x*.045+7,z*.045+3,4),n2=fbm(x*.13,z*.13,3),n3=fbm(x*.02-5,z*.02+9,2);
  c.copy(DIRT).lerp(DARK,Math.max(0,.55-n2)*1.6);
  c.lerp(SAND,Math.max(0,1-r/(AR*.5))*.6*(.6+n3*.6));
  const gr=Math.min(1,Math.max(0,(n1-.47)*4.5+(r/AR-.75)*2.5));c.lerp(k.copy(DRY).lerp(GRASS,n2),gr*.85);
  if(r>AR-1)c.lerp(FOREST,Math.min(1,(r-AR+1)/4)*(.75+n2*.25));
  let ao=Math.min(near(nOB(x,z),x,z,1.8),near(nWL(x,z),x,z,1.1));if(Math.abs(r-AR)<3)ao=Math.min(ao,Math.abs(r-AR)/3);c.multiplyScalar(.55+.45*ao);
  const wt=near(nWT(x,z),x,z,1.4);if(wt<1)c.lerp(MUD,(1-wt)*.7);
  c.multiplyScalar(.93+hsh(i,7)*.14);
  v.set(x,0,z);let lr=1,lg=1,lb=1;for(const t of TORCH){d.subVectors(t.p,v);const l=d.length();if(l>=t.range)continue;const q=Math.max(0,up.dot(d)/(l||1))*(1-l/t.range);lr+=t.c.r*q;lg+=t.c.g*q;lb+=t.c.b*q}
  col[i*3]=c.r*lr;col[i*3+1]=c.g*lg;col[i*3+2]=c.b*lb}
 G.setAttribute('color',new THREE.BufferAttribute(col,3));
 const m=new THREE.Mesh(G,new THREE.MeshLambertMaterial({map:gtex,vertexColors:true}));m.matrixAutoUpdate=false;S.add(m);
 for(let i=0;i<150;i++){const a=rnd(0,PI*2),rr=AR+rnd(2.2,12),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(GATES.some(([gx,gz])=>Math.hypot(x-gx,z-gz)<8))continue;const s=rnd(.8,1.5),tc=[0x2e5a26,0x3a6a2c,0x46762f][i%3];
  W.add(CY(.18*s,.26*s,1.2*s,5,0x4a3020,x,.6*s,z));for(let j=0;j<3;j++)W.add(CN((1.5-j*.38)*s,(1.6-j*.2)*s,7,tc,x,(1.3+j*1)*s,z))}
 for(let i=0;i<40;i++){const a=rnd(0,PI*2),rr=AR+rnd(2,10),k2=mesh(geo('Dodecahedron',rnd(.6,1.4),0),0x77706a,Math.cos(a)*rr,.3,Math.sin(a)*rr);k2.rotation.set(rnd(0,3),rnd(0,3),0);k2.scale.y=.6;W.add(k2)}}
for(let i=0;i<150;i++){const a=rnd(0,PI*2),r=rnd(3,AR-2),k=mesh(geo('Dodecahedron',rnd(.15,.4),0),0x6b5d4d,Math.cos(a)*r,.12,Math.sin(a)*r);k.rotation.set(rnd(0,3),rnd(0,3),0);W.add(k)}
for(let i=0;i<260;i++){const a=rnd(0,PI*2),r=rnd(4,AR-1.5),x=Math.cos(a)*r,z=Math.sin(a)*r;for(let j=0;j<3;j++){const t=CN(.07,.45,3,i%2?0xa0a040:0x6f8f2c,x+rnd(-.2,.2),.2,z+rnd(-.2,.2));t.rotation.set(rnd(-.3,.3),0,rnd(-.3,.3));t.scale.y=rnd(.7,1.4);W.add(t)}}
function gateM(x,z,a,tx,tz){const ry=-a-PI/2,ix=-Math.cos(a),iz=-Math.sin(a),turned=(m,r=ry)=>{m.rotation.y=r;W.add(m)};
 for(const s of[-1,1]){const px=x+tx*s*3.4,pz=z+tz*s*3.4;W.add(B(1.8,5.2,1.8,0x4e4438,px,2.6,pz),CN(1.3,1.4,4,0x6a3a20,px,5.9,pz));turned(B(2.6,3.6,.18,0x6a4a2a,x+tx*s*2.2+ix*1.2,1.8,z+tz*s*2.2+iz*1.2),ry+s*1.1)}
 turned(B(8.6,.9,1.6,0x5a3a20,x,4.6,z));turned(B(2.2,1.8,.08,0xa02020,x+ix*.85,3.5,z+iz*.85));W.add(I(.4,0xe8e0c8,x+ix*.85,4.9,z+iz*.85));
 flame(.35,.9,0xff5a2a,x+ix*1.2,5.4,z+iz*1.2);torch(0xff5a2a,1.4,18,x*.93,5,z*.93)}
for(let i=0;i<60;i++){const a=i/60*PI*2,x=Math.cos(a)*AR,z=Math.sin(a)*AR,h=4.4,tx=-Math.sin(a),tz=Math.cos(a);
 if(i==15||i==30||i==45){gateM(x,z,a,tx,tz);continue}
 const wl=B(6.9,1.3,1.3,0x5a4e42,x,.65,z);wl.rotation.y=-a-PI/2;W.add(wl);
 for(const of2 of[-2.6,-1.3,0,1.3,2.6]){const lh=rnd(2.2,3),lx=x+tx*of2+Math.cos(a)*.25,lz=z+tz*of2+Math.sin(a)*.25;W.add(CY(.32,.36,lh,6,0x6a4a2a,lx,1.3+lh/2,lz),CN(.32,.6,6,0x8a6a40,lx,1.3+lh+.3,lz))}
 if(i%10==0){W.add(B(.25,h,.25,0x4a3020,x*.97,h/2,z*.97),B(.9,.45,.9,0x3a3a3a,x*.97,h+.1,z*.97));flame(.28,.7,0xffa23a,x,h+.85,z);torch(0xff8a30,1,16,x*.9,h+1.2,z*.9)}}
