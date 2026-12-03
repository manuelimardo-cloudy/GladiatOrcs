// Camera, messages, damage pops, rings and particles.
let CDM=[6,14,11];const camF=V(),off=V(22,22,22);
function showMsg(h,ms,big){const m=$('msg');m.innerHTML=h;m.classList.toggle('big',!!big);m.classList.remove('hint');m.style.opacity=1;clearTimeout(mt);if(ms)mt=setTimeout(()=>m.style.opacity=0,ms)}
let pops=0;const popV=V();
function pop(p,t,c,k){if(pops>=(LOWFX?16:40))return;pops++;const v=popV.copy(p);v.y+=2;v.project(cam);const d=document.createElement('div');d.className=k?'pop '+k:'pop';d.textContent=t;d.style.color=c;d.style.left=(v.x+1)/2*innerWidth+'px';d.style.top=(1-v.y)/2*innerHeight+'px';document.body.appendChild(d);setTimeout(()=>{d.remove();pops--},800)}
function ring(x,z,r,c){const m=flat(geo('Ring',.88,1,40),fx(c),x,.1,z);S.add(m);FX.push({m,t:0,r});shockFx(x,z,r,c)}
const PSYS=[];// live particle lists, for the perf panel
function particles(g,mat,max){const im=new THREE.InstancedMesh(g,mat,max),col=new THREE.Color(),o3=new THREE.Object3D(),L=[];im.setColorAt(0,col);im.count=0;im.frustumCulled=false;S.add(im);
 let skip=0;PSYS.push(L);
 // LOWFX keeps every other particle.
 return{add(q){if(LOWFX&&(++skip&1))return;if(L.length>=max)L.shift();L.push(q)},clear(){L.length=0;im.count=0},
  tick(dt){let n=0;for(const q of L){q.life-=dt*q.fade;if(q.life<=0)continue;q.vy-=q.grav*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.rot+=q.spin*dt;if(q.grav&&q.y<.1){q.y=.1;q.vx=q.vy=q.vz=0}
    o3.position.set(q.x,q.y,q.z);o3.rotation.y=q.rot;o3.scale.setScalar(q.size*Math.max(.01,q.life/q.life0));o3.updateMatrix();im.setMatrixAt(n,o3.matrix);im.setColorAt(n,col.setHex(q.c));L[n++]=q}
   L.length=n;im.count=n;if(n){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}}}}
const BITS=particles(new THREE.DodecahedronGeometry(1,0),new THREE.MeshLambertMaterial(),400),RAIN=particles(geo('Box',.11,1.3,.11),new THREE.MeshLambertMaterial(),160),SPARKS=particles(new THREE.OctahedronGeometry(.13,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.85}),300);
// Golden healing crosses (revive): an extruded "+" whose face turns toward the fixed camera yaw.
const PLUS=(()=>{const a=.12,b=.4,s=new THREE.Shape();s.moveTo(-a,b);[[a,b],[a,a],[b,a],[b,-a],[a,-a],[a,-b],[-a,-b],[-a,-a],[-b,-a],[-b,a],[-a,a]].forEach(([x,y])=>s.lineTo(x,y));
 const g=new THREE.ExtrudeGeometry(s,{depth:.12,bevelEnabled:false});g.translate(0,0,-.06);return particles(g,new THREE.MeshBasicMaterial(),120)})();
const particle=(x,y,z,c,o)=>({x,y,z,c,vx:0,vy:0,vz:0,grav:14,spin:0,rot:0,size:1,fade:1,life:.8,life0:.8,...o});
const BUBBLES=particles(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false}),240);
// Opaque balls (War Blood).
const WARBALLS=particles(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial(),240);
function bubble(p,r){const a=rnd(0,PI*2),d=rnd(r*.3,r);BUBBLES.add(particle(p.x+Math.cos(a)*d,rnd(.3,2.2),p.z+Math.sin(a)*d,Math.random()<.5?0xff3a2a:0xff8a6a,{size:rnd(.09,.2),vy:rnd(1,2.2)/TS,grav:0,fade:1/TS}))}
function burst(p,c,n=7){burstFx(p.x,p.z,c,n);for(let i=0;i<n;i++)BITS.add(particle(p.x,1,p.z,c,{size:rnd(.08,.18),vx:rnd(-3,3),vy:rnd(3,6),vz:rnd(-3,3)}))}
const PCOL=[0x40ff60,0x40a0ff,0xffc040,0xff60e0,0xff8030,0x40e8e0,0xa070ff,0xe8e8e8],PCLOTH=[0x8a3b2a,0x2a4a8a,0x8a7a2a,0x7a2a7a,0x8a4a1a,0x1a7a7a,0x4a3a8a,0x6a6a6a];
