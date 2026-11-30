// Enemy models, spawning and removal.
function blobFig(g,y,body,extra){g.scale.setScalar(y.s);g.userData={lL:new THREE.Group(),lR:new THREE.Group(),wp:new THREE.Group(),body,...extra};return g}
const eyes=(g,eg,c,x,y,z)=>{for(const sx of[-1,1])g.add(mesh(eg,0,sx*x,y,z,MB(c)))};
function bombFig(y){const g=new THREE.Group(),b=mesh(geo('Icosahedron',.55,0),0,0,.55,0,ghost(y.c,.9));g.add(blob(.55),b);
 const b1=mesh(geo('Torus',.53,.06,4,12),0x3a3a3a,0,.55,0),b2=mesh(geo('Torus',.53,.05,4,12),0x3a3a3a,0,.55,0);b1.rotation.x=PI/2;g.add(b1,b2,B(.2,.15,.2,0x3a3a3a,0,1.05,0));eyes(g,geo('Box',.1,.08,.05),0xffff00,.16,.65,.52);
 const f=CN(.08,.35,4,0,0,1.2,0,own(new THREE.MeshBasicMaterial({color:0xffa040})));f.userData.dyn=1;g.add(f);return blobFig(g,y,b,{fuse:f})}
function specFig(y){const g=new THREE.Group(),b=mesh(geo('Sphere',.5,8,6),0,0,.9,0,ghost(y.c,.7)),tm=ghost(0x5040a0,.55);g.add(b);
 const tl=CN(.5,1.2,7,0,0,.35,0,tm);tl.rotation.x=PI;g.add(tl,CN(.42,.6,7,0,0,1.35,0,tm));for(const sx of[-1,1]){const w=CN(.12,.7,5,0,sx*.55,.8,.1,tm);w.rotation.z=sx*2.4;g.add(w)}
 eyes(g,geo('Sphere',.1,6,6),0xffffff,.2,.95,.5);return blobFig(g,y,b)}
function scorpFig(y){const g=new THREE.Group(),dc=new THREE.Color(y.c).multiplyScalar(.65).getHex(),b=SP(.5,y.c,0,.55,0,[1.15,.5,1.45]);g.add(blob(.8),b);
 for(const pz of[-.45,0,.45])g.add(HS(.5,dc,0,.66,pz,[1,.42,.42]));g.add(SP(.38,y.c,0,.52,.85,[1,.52,.68]));
 for(const sx of[-1,1]){for(let i=0;i<3;i++)g.add(TC(.03,.06,.8,dc,sx*.75,.3,-.4+i*.4,5,null,[0,0,sx*(.5-PI/2)]));
  g.add(SP(.12,y.c,sx*.45,.5,1.05,[1,1,2.2],[0,-sx*.4,0]),SP(.18,dc,sx*.58,.5,1.38,[1,.6,1.15]));for(const s2 of[-1,1]){const pr=mesh(geo('Cone',.06,.3,5),dc,sx*.58+s2*.08,.5,1.6);pr.rotation.x=PI/2;g.add(pr)}}
 for(const[s,len,c,py,pz,rx]of[[.3,.58,y.c,.85,-.85,.9],[.26,.52,dc,1.3,-.75,-.3],[.22,.46,y.c,1.6,-.4,-1.1]])g.add(SP(.5,c,0,py,pz,[s,s,len*1.1],[rx,0,0]));
 const tip=CN(.12,.45,5,0xffe000,0,1.62,-.05);tip.rotation.x=PI/2;g.add(tip);return blobFig(g,y,b)}
function crateFig(y){const g=new THREE.Group(),b=B(.96,.96,.96,0x9a6a3a,0,.5,0);g.add(b);for(const sx of[-1,1])g.add(B(1.04,.12,1.04,0x5a3a1a,0,.5+sx*.44,0),B(.12,.98,1,0x5a3a1a,sx*.44,.5,0));g.add(B(.9,.1,.1,0x5a3a1a,0,.5,.44));g.rotation.y=rnd(0,PI);return blobFig(g,y,b)}
function enemyView(t,x,z){const y=TY[t],cr=CRS[t],make=y.crate?crateFig:y.slime?slimeFig:y.bomba?bombFig:y.spec?specFig:y.scorp?scorpFig:null;
 let g;if(make){g=make(y);bake(g,'type'+t)}else g=fig({...y.o,s:y.s});
 g.position.set(x,0,z);S.add(g);
 {const c=y.crate?0xc8a060:0xff3a2a,sel=flat(geo('Ring',(cr-.08)/y.s,cr/y.s,28),memo('sel'+c,()=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.6,side:2,depthWrite:false})),0,.05/y.s,0);g.add(sel);g.userData.sel=sel}
 const bar=makeBar(1.1,.14,.55,1.1,[[.1,0xd83a2a,0]]),lit=[];g.traverse(o=>{if(o.material&&o.material.emissive)lit.push(o)});
 return{g,t:y,bar,lit,cr}}
let EID=0;
function spawn(t,px,pz){const y=TY[t],sp=px!=null?{x:px,z:pz}:spawnPt(),v=enemyView(t,sp.x,sp.z);
 const u=y.crate?0:extraUsers(),pw=1+BAL.danoPorHumanoExtra*u,hp=y.hp*(1+(y.crate?BAL.vidaCajaPorOleada:BAL.vidaPorOleada)*(wave-1))*(1+BAL.vidaPorHumanoExtra*u);E.push({...v,id:++EID,ti:t,hp,max:hp,dmg:y.dmg*(1+BAL.danoPorOleada*(wave-1))*pw,pw,cdk:1+BAL.habilidadesPorHumanoExtra*u,atk:rnd(0,1),side:Math.random()<.5?1:-1,stun:0,slow:0,pz:[],pa:0,pt:0,ls:0,lc:rnd(1,3),ph:rnd(0,6),fl:0,sw:0,dead:0,dots:[],ws:0,wc:rnd(1.5,3)*TS,ms:MASS[t],ap:0})}
function setFlash(e,on){const hot=!!e.rage;if(e.flash===on&&!!e.hot===hot)return;e.flash=on;e.hot=hot;for(const o of e.lit){if(o.material===VC||o.material===VCF||o.material===VCR)o.material=on?VCF:hot?VCR:VC;else if(o.material===VL||o.material===VF)o.material=on?VF:VL;else o.material.emissive.setHex(on?0x883322:0)}}
function removeEnemy(e,keepBody){if(!keepBody)kill(e.g);S.remove(e.bar);if(e.ind){kill(e.ind);e.ind=null}}
// Berserk look and sound, derived from health so host and guests each play it locally.
function rageTick(e,dt){if(!enraged(e))return;const p=e.g.position;
 if(!e.rage){e.rage=1;setFlash(e,!!e.flash);localOnly(()=>SFX.rage());for(let i=0;i<14;i++)bubble(p,e.cr)}
 if(Math.random()<dt/TS*14)bubble(p,e.cr)}
