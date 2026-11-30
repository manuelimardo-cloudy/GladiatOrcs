// Special monster attacks.
function slimeFig(y){const g=new THREE.Group(),b=mesh(geo('Icosahedron',.8,1),0,0,.65,0,ghost(y.c,.8));b.scale.set(1.15,.8,1.15);
 g.add(blob(.9),b,I(.38,0x1e6a2a,0,.6,0),mesh(geo('Sphere',.14,6,6),0,.32,1.02,.42,memo('slimeShine',()=>new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7}))));
 eyes(g,geo('Sphere',.09,6,6),0x103018,.28,.85,.85);return blobFig(g,y,b)}
function startLeap(e){const c=NPC_HAB.saltoSlime;e.ls=1;e.lt=c.carga*TS;e.lx=P.p.x;e.lz=P.p.z;e.ind=marker(e.lx,e.lz,c.radio,.5,0xff3b2f,.8,.25);e.ind.children[0].scale.setScalar(.05);SFX.leap()}
function endLeap(e,cd){e.ls=0;e.lc=cd;if(e.ind){kill(e.ind);e.ind=null}e.g.position.y=0;e.g.userData.body.scale.set(1.15,.8,1.15)}
function leapStep(e,dt){const ep=e.g.position,c=NPC_HAB.saltoSlime;
 if(e.ls==1){e.lt-=dt;const k=1-Math.max(0,e.lt)/(c.carga*TS);e.g.rotation.y=Math.atan2(e.lx-ep.x,e.lz-ep.z);e.g.userData.body.scale.set(1.15+.3*k,.8-.35*k,1.15+.3*k);if(e.ind)e.ind.children[0].scale.setScalar(Math.max(.05,k));
  if(e.lt<=0){e.ls=2;e.lt=c.vuelo*TS;e.sx=ep.x;e.sz=ep.z;e.g.userData.body.scale.set(.95,1.1,.95)}}
 else{e.lt-=dt;const k=1-Math.max(0,e.lt)/(c.vuelo*TS);ep.x=e.sx+(e.lx-e.sx)*k;ep.z=e.sz+(e.lz-e.sz)*k;ep.y=Math.sin(k*PI)*3;
  if(e.lt<=0){ring(e.lx,e.lz,c.radio,0x5ad66a);V_('splat',e.lx,e.lz);burst(V(e.lx,0,e.lz),0x5ad66a,20);SFX.splat();hitPlayers(e.lx,e.lz,c.radio,c.dano*e.pw);endLeap(e,c.recarga*TS/e.cdk)}}}
function gInd(x,z,r,c){const m=marker(x,z,r,.35,c,.85,.25);m.children[0].scale.setScalar(.05);return m}
function cancelW(e){e.ws=0;if(e.ind){kill(e.ind);e.ind=null}const b=e.g.userData.body;b.scale.setScalar(1);if(b.material.transparent)b.material.opacity=e.t.spec?.7:.9;if(e.g.userData.fuse)e.g.userData.fuse.material.color.setHex(0xffa040)}
// Teleporting costs the wraith part of its max health. If that kills it, it still drops coins and XP, but no player gets the kill credit.
function specCost(e){const d=e.max*NPC_HAB.teleportEspectro.costoVida;if(!d)return;e.hp-=d;e.fl=.1;pop(e.g.position,Math.round(d),'#a080ff','');
 if(e.hp>.5)return;e.dead=1;SFX.die();for(let i=0,n=coinsFor(e.ti);i<n;i++)drop(i?e.g.position.clone().add(V(rnd(-.8,.8),0,rnd(-.8,.8))):e.g.position);kills++;gain(e.t.xp);burst(e.g.position,e.t.c);ragdoll(e);removeEnemy(e,true)}
// Shadow sorcerer: warning strip, instant line damage and the splash orb.
function shadeInd(p,ax,az){const g=lInd(p,ax,az,NPC_HAB.rayoSombrio.largo,0xa040ff);g.children[0].scale.x=NPC_HAB.rayoSombrio.ancho;return g}
function inLine(p,x,z,ax,az,len,w){const rx=p.x-x,rz=p.z-z,al=rx*ax+rz*az;return al>0&&al<len&&Math.abs(rx*az-rz*ax)<w}
function hitLine(x,z,ax,az,len,w,d){for(const s of NSK)if(s.hp>0&&inLine(s.g.position,x,z,ax,az,len,w))skelDamage(s,d,'#fff');
 for(const pl of PL)if(!pl.down&&inLine(pl.p,x,z,ax,az,len,w))withP(pl,()=>hurtP(d,'skill'))}
// The orb flies to where the target stood and bursts there (or earlier, on contact).
function shadeOrb(e,to){const c=NPC_HAB.hechicero,ep=e.g.position,dx=to.x-ep.x,dz=to.z-ep.z,d=Math.hypot(dx,dz)||.01,m=shadeOrbMesh(ep.x,1.4,ep.z);S.add(m);SFX.shadoworb();
 AW.push({m,v:V(dx/d*c.vel,0,dz/d*c.vel),d:e.dmg,r:c.radio,life:d/c.vel,src:e})}
const shadeOrbMesh=(x,y,z)=>mesh(geo('Icosahedron',.32,0),0,x,y,z,M(0x9040ff,0x4a10a0));
function shadeBoom(a){const{x,z}=a.m.position;ring(x,z,a.r,0xa040ff);V_('shadowboom',x,z,a.r);SFX.shadowboom();
 for(const s of NSK)if(s.hp>0&&Math.hypot(s.g.position.x-x,s.g.position.z-z)<a.r)skelDamage(s,a.d,'#fff');
 for(const pl of PL)if(!pl.down&&Math.hypot(pl.p.x-x,pl.p.z-z)<a.r)withP(pl,()=>{necroFocus(a.src);hurtP(a.d,'proj')})}
function specialAI(e,dt){const ep=e.g.position,dx=P.p.x-ep.x,dz=P.p.z-ep.z,d=Math.hypot(dx,dz)||.01,b=e.g.userData.body,bo=NPC_HAB.explosionBomba,es=NPC_HAB.teleportEspectro,sc=NPC_HAB.aguijonEscorpion,ry=NPC_HAB.rayoSombrio;
 if(e.stun>0){if(e.ws)cancelW(e);return false}
 if(!e.ws){e.wc-=dt;if(e.wc>0)return false;
  if(e.t.bomba&&d<bo.distMax){e.ws=1;e.wt=e.wm=bo.carga*TS;e.ind=gInd(ep.x,ep.z,bo.radio,0xff6a10);SFX.fuse();return true}
  if(e.t.spec&&d<es.distMax&&d>es.distMin){e.ws=1;e.wt=e.wm=es.carga*TS;e.tx=P.p.x;e.tz=P.p.z;e.ind=gInd(e.tx,e.tz,es.radio,0xa080ff);SFX.phase();return true}
  if(e.t.scorp&&d<sc.distMax&&d>sc.distMin){e.ws=1;e.wt=e.wm=sc.carga*TS;e.ax=dx/d;e.az=dz/d;e.ind=lInd(ep,e.ax,e.az,sc.alcance);SFX.aim();return true}
  if(e.t.shade&&d<ry.distMax&&!blocked(ep,P.p)){e.ws=1;e.wt=e.wm=ry.carga*TS;e.ax=dx/d;e.az=dz/d;e.ind=shadeInd(ep,e.ax,e.az);SFX.shadowaim();return true}
  return false}
 e.wt-=dt;const k=1-Math.max(0,e.wt)/e.wm;
 if(e.t.bomba){b.scale.setScalar(1+k*.35+Math.sin(T*40)*.06);e.g.userData.fuse.material.color.setHex(Math.sin(T*30)>0?0xffffff:0xff2200);e.ind.children[0].scale.setScalar(Math.max(.05,k));
  if(e.wt<=0){const x=ep.x,z=ep.z;ring(x,z,bo.radio,0xff6a10);V_('bomb',x,z);burst(V(x,0,z),0xff6a10,22);SFX.boom();hitPlayers(x,z,bo.radio,e.dmg*bo.dm);e.dead=1;removeEnemy(e);eachE(x,z,bo.radio,o=>hurt(o,e.dmg*bo.dmEnemigos,false))}
  return true}
 if(e.t.spec){e.g.rotation.y=Math.atan2(e.tx-ep.x,e.tz-ep.z);b.material.opacity=.7-.6*k;e.ind.children[0].scale.setScalar(Math.max(.05,k));
  if(e.wt<=0){burst(V(ep.x,1,ep.z),0x8060e0,8);V_('warp',ep.x,ep.z,e.tx,e.tz);if(!(e.root>0)){ep.x=e.tx;ep.z=e.tz}ring(e.tx,e.tz,es.radio,0xa080ff);burst(V(e.tx,1,e.tz),0xa080ff,14);SFX.blink();hitPlayers(e.tx,e.tz,es.radio,e.dmg*es.dm);cancelW(e);e.wc=es.recarga*TS/e.cdk;specCost(e)}
  return true}
 if(e.t.shade){e.g.rotation.y=Math.atan2(e.ax,e.az);e.ind.children[0].material.opacity=.15+.45*k;
  if(e.wt<=0){SFX.shadowray();V_('shadowray',ep.x,ep.z,e.ax,e.az);hitLine(ep.x,ep.z,e.ax,e.az,ry.largo,ry.ancho/2,e.dmg*ry.dm);e.sw=.3;cancelW(e);e.wc=ry.recarga*TS/e.cdk;e.atk=Math.max(e.atk,.8*TS)}
  return true}
 if(e.t.scorp){e.g.rotation.y=Math.atan2(e.ax,e.az);e.ind.children[0].material.opacity=.15+.45*k;
  if(e.wt<=0){SFX.sting();V_('sting',ep.x,ep.z,e.ax,e.az);const m=B(.12,.12,.8,0xffe000,ep.x,1.2,ep.z);m.rotation.y=Math.atan2(e.ax,e.az);S.add(m);AW.push({m,v:V(e.ax,0,e.az).multiplyScalar(sc.vel),d:e.dmg*sc.dm,life:sc.alcance/sc.vel,k:1,src:e});cancelW(e);e.wc=sc.recarga*TS/e.cdk}
  return true}
 return false}
