// Special monster attacks.
function slimeFig(y){const g=new THREE.Group(),b=mesh(geo('Icosahedron',.8,1),0,0,.65,0,ghost(y.c,.8));b.scale.set(1.15,.8,1.15);
 g.add(blob(.9),b,I(.38,0x1e6a2a,0,.6,0),mesh(geo('Sphere',.14,6,6),0,.32,1.02,.42,memo('slimeShine',()=>new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7}))));
 eyes(g,geo('Sphere',.09,6,6),0x103018,.28,.85,.85);return blobFig(g,y,b)}
function startLeap(e){e.ls=1;e.lt=1.2*TS;e.lx=P.p.x;e.lz=P.p.z;e.ind=marker(e.lx,e.lz,3.2,.5,0xff3b2f,.8,.25);e.ind.children[0].scale.setScalar(.05);SFX.leap()}
function endLeap(e,cd){e.ls=0;e.lc=cd;if(e.ind){kill(e.ind);e.ind=null}e.g.position.y=0;e.g.userData.body.scale.set(1.15,.8,1.15)}
function leapStep(e,dt){const ep=e.g.position;
 if(e.ls==1){e.lt-=dt;const k=1-Math.max(0,e.lt)/(1.2*TS);e.g.rotation.y=Math.atan2(e.lx-ep.x,e.lz-ep.z);e.g.userData.body.scale.set(1.15+.3*k,.8-.35*k,1.15+.3*k);if(e.ind)e.ind.children[0].scale.setScalar(Math.max(.05,k));
  if(e.lt<=0){e.ls=2;e.lt=.5;e.sx=ep.x;e.sz=ep.z;e.g.userData.body.scale.set(.95,1.1,.95)}}
 else{e.lt-=dt;const k=1-Math.max(0,e.lt)/.5;ep.x=e.sx+(e.lx-e.sx)*k;ep.z=e.sz+(e.lz-e.sz)*k;ep.y=Math.sin(k*PI)*3;
  if(e.lt<=0){ring(e.lx,e.lz,3.2,0x5ad66a);V_('splat',e.lx,e.lz);burst(V(e.lx,0,e.lz),0x5ad66a,20);SFX.splat();hitPlayers(e.lx,e.lz,3.2,BAL.danoSaltoSlime*e.pw);endLeap(e,6*TS/e.cdk)}}}
function gInd(x,z,r,c){const m=marker(x,z,r,.35,c,.85,.25);m.children[0].scale.setScalar(.05);return m}
function cancelW(e){e.ws=0;if(e.ind){kill(e.ind);e.ind=null}const b=e.g.userData.body;b.scale.setScalar(1);if(b.material.transparent)b.material.opacity=e.t.spec?.7:.9;if(e.g.userData.fuse)e.g.userData.fuse.material.color.setHex(0xffa040)}
function specialAI(e,dt){const ep=e.g.position,dx=P.p.x-ep.x,dz=P.p.z-ep.z,d=Math.hypot(dx,dz)||.01,b=e.g.userData.body;
 if(e.stun>0){if(e.ws)cancelW(e);return false}
 if(!e.ws){e.wc-=dt;if(e.wc>0)return false;
  if(e.t.bomba&&d<2.8){e.ws=1;e.wt=e.wm=1.3*TS;e.ind=gInd(ep.x,ep.z,4,0xff6a10);SFX.fuse();return true}
  if(e.t.spec&&d<10&&d>2.5){e.ws=1;e.wt=e.wm=1.1*TS;e.tx=P.p.x;e.tz=P.p.z;e.ind=gInd(e.tx,e.tz,2.4,0xa080ff);SFX.phase();return true}
  if(e.t.scorp&&d<15&&d>3){e.ws=1;e.wt=e.wm=1*TS;e.ax=dx/d;e.az=dz/d;e.ind=lInd(ep,e.ax,e.az,17);SFX.aim();return true}
  return false}
 e.wt-=dt;const k=1-Math.max(0,e.wt)/e.wm;
 if(e.t.bomba){b.scale.setScalar(1+k*.35+Math.sin(T*40)*.06);e.g.userData.fuse.material.color.setHex(Math.sin(T*30)>0?0xffffff:0xff2200);e.ind.children[0].scale.setScalar(Math.max(.05,k));
  if(e.wt<=0){const x=ep.x,z=ep.z;ring(x,z,4,0xff6a10);V_('bomb',x,z);burst(V(x,0,z),0xff6a10,22);SFX.boom();hitPlayers(x,z,4,e.dmg*4.5);e.dead=1;removeEnemy(e);eachE(x,z,4,o=>hurt(o,e.dmg*.5,false))}
  return true}
 if(e.t.spec){e.g.rotation.y=Math.atan2(e.tx-ep.x,e.tz-ep.z);b.material.opacity=.7-.6*k;e.ind.children[0].scale.setScalar(Math.max(.05,k));
  if(e.wt<=0){burst(V(ep.x,1,ep.z),0x8060e0,8);V_('warp',ep.x,ep.z,e.tx,e.tz);if(!(e.root>0)){ep.x=e.tx;ep.z=e.tz}ring(e.tx,e.tz,2.4,0xa080ff);burst(V(e.tx,1,e.tz),0xa080ff,14);SFX.blink();hitPlayers(e.tx,e.tz,2.4,e.dmg*3.2);cancelW(e);e.wc=4.5*TS/e.cdk}
  return true}
 if(e.t.scorp){e.g.rotation.y=Math.atan2(e.ax,e.az);e.ind.children[0].material.opacity=.15+.45*k;
  if(e.wt<=0){SFX.sting();V_('sting',ep.x,ep.z,e.ax,e.az);const m=B(.12,.12,.8,0xffe000,ep.x,1.2,ep.z);m.rotation.y=Math.atan2(e.ax,e.az);S.add(m);AW.push({m,v:V(e.ax,0,e.az).multiplyScalar(32),d:e.dmg*3.2,life:.55,k:1,src:e});cancelW(e);e.wc=3.2*TS/e.cdk}
  return true}
 return false}
