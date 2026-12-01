// gear.js: equipo visible. Cada objeto permanente comprado agrega piezas 3D al orco de quien lo compró
// (cuelgan de sus huesos, así siguen la animación). En red viaja como una máscara de bits por jugador en el snapshot.
const GEAR_IDS=SHOP_CATS.flatMap(c=>c.items).filter(i=>!i.rep).map(i=>i.id);
const GOLD=0xc9a24a,IRON=0x8c8f96,DIRON=0x5a5e66,LEATH=0x6a4426;
function gearMask(pl){if(NET.role=='guest')return pl.gm|0;let m=0;for(const id of inv(pl)){const i=GEAR_IDS.indexOf(id);if(i>=0)m|=1<<i}return m}
const hasG=(m,id)=>m>>GEAR_IDS.indexOf(id)&1;
// piezas animadas (no se fusionan): k = tipo de animación
const dynG=(m,k,o)=>{m.traverse(c=>c.userData.dyn=1);m.userData.gk={k,...o};return m};
// arma los grupos de equipo por hueso, en coordenadas locales de cada hueso
function gearBuild(pl,mask){const fem=pl.fem,f=fem?.84:1,th=fem?.88:1,cy=fem?.78:.8,cz=fem?.04:.07,cr=fem?.43:.52,shaman=pl.w==1;
 const G={up:new THREE.Group(),hd:new THREE.Group(),aL:new THREE.Group(),wp:new THREE.Group(),lL:new THREE.Group(),lR:new THREE.Group()};
 const up=G.up,hd=G.hd,arms=[G.aL,G.wp],legs=[[G.lL,-1],[G.lR,1]];
 // --- Armaduras ---
 if(hasG(mask,'cuero_liviano')){// chaleco de cuero: torso, tirantes cruzados y hebilla
  up.add(TC(.4*f,.45*f,.44,LEATH,0,.34,0,8,[1,1,.74]));
  for(const sx of[-1,1])up.add(B(.1,.62,.045,0x4e3018,sx*.17*f,.78,cz+cr*.62+.02).rotateX(.22).rotateZ(sx*.32));
  up.add(B(.1,.08,.05,GOLD,0,.6,cz+cr*.6+.04))}
 if(hasG(mask,'piedra_salud'))for(const[l]of legs)// rodilleras con gema verde (stamina)
  l.add(SP(.11,IRON,0,-.36,.1,[1.15,1,.65]),mesh(geo('Sphere',.045,6,4),0,0,-.36,.17,MB(0x50ff80)));
 if(hasG(mask,'malla_pesada')){// peto de hierro: coraza sobre el pecho, placas del abdomen y remaches
  up.add(SP(cr*1.07,IRON,0,cy,cz+.02,[1.05,.6,.66],[.22,0,0]),B(.06,.36,.05,GOLD,0,cy-.02,cz+cr*.7+.04).rotateX(.22));
  for(let r=0;r<2;r++)up.add(TC((.41-r*.02)*f,(.43-r*.02)*f,.1,DIRON,0,.22+r*.14,0,8,[1,1,.74]));
  for(const sx of[-1,1])up.add(SP(.035,GOLD,sx*.3*f,cy+.12,cz+cr*.55))}
 if(hasG(mask,'pechera_luchador')){// armadura de campeón: casco dorado con cuernos y penacho (corona en el chamán) y hombreras doradas
  if(shaman){hd.add(TC(.3,.3,.08,GOLD,0,.12,-.01,9));for(let i=-1;i<=1;i++)hd.add(CN(.05,.16,4,GOLD,i*.12,.22,.26-Math.abs(i)*.04),mesh(geo('Sphere',.035,6,4),0,i*.12,.13,.29-Math.abs(i)*.04,MB(0xff3030)))}
  else{hd.add(HS(.31,GOLD,0,.1,-.02,[1.05,1,1.06]),TC(.32,.32,.05,0xa8822e,0,.1,-.02,9),B(.05,.2,.05,GOLD,0,.0,.29));
   for(const sx of[-1,1])hd.add(CN(.07,.36,5,0xf0e8d0,sx*.3,.26,0).rotateZ(-sx*.9));
   for(let i=0;i<4;i++)hd.add(SP(.5,0xc02020,0,.42-i*.03,-.06-i*.1,[.05,.12,.12]))}
  for(const sx of[-1,1])up.add(HS(.315,GOLD,sx*.64,.97,0,[1.15,1,1.1],[0,0,-sx*.35]),TC(.33,.35,.06,0xa8822e,sx*.62,.95,0,8,[1.1,1,1.05],[0,0,-sx*.35]))}
 // --- Armas ---
 if(hasG(mask,'cabeza_vudu')){// daga envainada en la cadera izquierda
  const d=new THREE.Group();d.position.set(-.45*f,-.02,.12);d.rotation.set(.15,0,.4);
  d.add(TC(.05,.035,.36,0x3a2414,0,-.15,0,6),CN(.04,.08,6,IRON,0,-.37,0).rotateZ(PI),B(.16,.04,.06,IRON,0,.05,0),TC(.025,.025,.12,0x5a3a20,0,.12,0,5),SP(.035,GOLD,0,.19,0));up.add(d)}
 if(hasG(mask,'brazalete_fuerza'))for(const a of arms){// brazaletes de fuerza: aros de hierro con tachas doradas
  a.add(TC(.155*th,.155*th,.05,IRON,0,-.39,0,8),TC(.19*th,.19*th,.06,IRON,0,-.57,0,8));
  for(const q of[0,2.1,-2.1])a.add(SP(.032,GOLD,Math.sin(q)*.17*th,-.48,Math.cos(q)*.17*th))}
 if(hasG(mask,'cinturon_escaramuza')){// runa de combate: placa en el cinturón con un glifo que late
  up.add(B(.2,.2,.04,0x4a4a52,0,.06,.3));const gm=fx(0xff8030,1),gl=new THREE.Group();gl.position.set(0,.06,.325);
  gl.add(mesh(geo('Box',.03,.14,.02),0,0,0,0,gm),mesh(geo('Box',.03,.09,.02),0,-.035,.02,0,gm).rotateZ(.7),mesh(geo('Box',.03,.09,.02),0,.035,.02,0,gm).rotateZ(-.7));
  up.add(dynG(gl,'pulse',{mat:gm,sp:4}))}
 if(hasG(mask,'banner_victoria')){// furia del gladiador: capa roja, pintura de guerra y ojos encendidos
  up.add(B(.6*f,1,.035,0x8a1a1a,0,.5,-.43).rotateX(.12),B(.68*f,.07,.05,GOLD,0,1,-.36));
  for(const sx of[-1,1])hd.add(B(.035,.11,.03,0xb01818,sx*.11,-.04,.25),mesh(geo('Box',.11,.065,.055),0,sx*.11,.05,.252,MB(0xff3020)));
  up.add(dynG(new THREE.Group(),'embers',{c:0xff5020}))}
 // --- Objetos mágicos ---
 if(hasG(mask,'anillo_regen')){// cristal arcano: orbita alrededor del torso
  const c=mesh(geo('Octahedron',.11,0),0,0,0,0,MB(0x7fe8ff));c.scale.y=1.6;up.add(dynG(c,'orbit',{r:.85,y:1.15,sp:2.2,ph:0}))}
 if(hasG(mask,'gema_sustain')){// orbe de poder: flota sobre el hombro derecho, con halo
  const o=new THREE.Group();o.add(mesh(geo('Sphere',.1,8,6),0,0,0,0,MB(0xb060ff)),mesh(geo('Sphere',.17,8,6),0,0,0,0,fx(0xd090ff,.3,{depthWrite:false})));
  up.add(dynG(o,'bob',{x:.78*f,y:1.55,z:-.12,sp:2.6}))}
 if(hasG(mask,'cetro_curacion')){// tomo de magia colgado de la cadera derecha
  const b=new THREE.Group();b.position.set(.47*f,-.04,.06);b.rotation.z=-.22;
  b.add(B(.09,.26,.22,0x6a1a3a,0,0,0),B(.07,.23,.235,0xf0e8d0,0,0,0),B(.1,.04,.03,GOLD,0,0,.115),TC(.015,.015,.16,IRON,0,.2,0,4),mesh(geo('Box',.012,.08,.08),0,.05,0,0,MB(0xc080ff)));up.add(b)}
 if(hasG(mask,'tiara')){// núcleo eterno: aureola dorada que gira detrás de la cabeza
  const h=new THREE.Group();h.position.set(0,.22,-.32);h.add(mesh(geo('Torus',.3,.025,5,20),0,0,0,0,MB(0xffd860)));
  for(let i=0;i<6;i++){const a=i*PI/3;h.add(mesh(geo('Cone',.03,.1,4),0,Math.sin(a)*.36,Math.cos(a)*.36,0,MB(0xfff0a0)).rotateZ(-a))}
  hd.add(dynG(h,'spin',{sp:1.4}))}
 if(hasG(mask,'escudo_tosco')){// escudo tosco: rodela de madera en el antebrazo izquierdo
  G.aL.add(SP(.22,LEATH,-.18,-.46,0,[.28,1,1]),SP(.07,IRON,-.25,-.46,0))}
 if(hasG(mask,'guante_orco'))for(const a of arms)a.add(TC(.17*th,.17*th,.1,0x4a6a2a,0,-.66,0,8));
 if(hasG(mask,'guante_caster'))G.wp.add(TC(.175*th,.175*th,.08,0x2a4a9a,0,-.5,0,8),mesh(geo('Sphere',.045,6,4),0,0,-.5,.18,MB(0x70b0ff)));
 if(hasG(mask,'amuleto_mana'))up.add(SP(.07,GOLD,0,cy+.18,cz+cr*.75),mesh(geo('Octahedron',.05,0),0,0,cy+.18,cz+cr*.75+.07,MB(0x60a0ff)));
 if(hasG(mask,'gema_vida')){const g=mesh(geo('Octahedron',.1,0),0,0,0,0,MB(0xff4060));up.add(dynG(g,'orbit',{r:.8,y:.9,sp:1.8,ph:PI}))}
 // --- Zapatería: se ve el primer par de botas del inventario ---
 const boot=[['botas_desgarradas',0x7a6a50],['botas_usadas',0x8a5a30],['botas_aprendizaje',0x6a3a8a],['botas_regen',0x3a8ad0],['botas_escapista',0xd0b020],['botas_defensor',IRON],['botas_tirador',0x3a7a3a]].find(b=>hasG(mask,b[0]));
 if(boot)for(const[l]of legs)l.add(TC(.185,.185,.09,boot[1],0,-.5,0,8),SP(.105,boot[1],0,-.63,.25,[1.15,.62,1]));
 return G}
// quita el equipo anterior, arma el nuevo, lo fusiona por hueso (pocas llamadas de dibujo) y lo cuelga del orco
function gearApply(pl,mask){const u=pl.g.userData;
 if(pl._gg)for(const k in pl._gg){const g=pl._gg[k];if(g.parent)g.parent.remove(g);g.traverse(m=>{if(m.material&&m.material.userData.own)m.material.dispose()})}
 pl._gg=null;pl._gd=[];pl._gm=mask;if(!mask)return;
 const G=gearBuild(pl,mask),hold=new THREE.Group();
 // pieces below the elbow/knee hang from the forearm/shin bones so they follow the joint
 for(const[k,j,J]of[['aL','fL',ELBOW],['wp','fR',ELBOW],['lL','sL',KNEE],['lR','sR',KNEE]])if(u[j]){G[j]=joint(G[k],J,new THREE.Group());G[j].position.y=0}
 for(const k in G){G[k].userData.bone=1;hold.add(G[k])}
 monBake(hold,'gear'+mask+(pl.fem?'f':'m')+(pl.w==1?'s':''));
 for(const k in G){hold.remove(G[k]);u[k].add(G[k]);G[k].traverse(m=>{if(m.userData.gk)pl._gd.push(m)})}
 pl._gg=G}
// cada cuadro: reconstruye si cambió lo equipado y anima las piezas mágicas
function gearTick(dt){for(const pl of PL){if(!pl.g||pl.gone)continue;const m=gearMask(pl);
  if(m!==(pl._gm|0)){const gained=m&~(pl._gm|0);gearApply(pl,m);
   if(gained)for(let i=0;i<14;i++)BITS.add(particle(pl.p.x+rnd(-.5,.5),rnd(.3,2),pl.p.z+rnd(-.5,.5),i%2?0xffd860:0xfff4c0,{size:rnd(.08,.16),vx:rnd(-1.5,1.5),vy:rnd(2,5),vz:rnd(-1.5,1.5)}))}
  if(!pl._gd||!pl._gd.length)continue;
  for(const o of pl._gd){const d=o.userData.gk;
   switch(d.k){
    case'orbit':{const a=T*d.sp+d.ph;o.position.set(Math.sin(a)*d.r,d.y+Math.sin(T*3)*.08,Math.cos(a)*d.r);o.rotation.y=T*3;break}
    case'bob':o.position.set(d.x,d.y+Math.sin(T*d.sp)*.08,d.z);break;
    case'spin':o.rotation.z=T*d.sp;break;
    case'pulse':d.mat.opacity=.55+.45*Math.sin(T*d.sp);break;
    case'embers':if(!pl.down&&Math.random()<dt*5)BITS.add(particle(pl.p.x+rnd(-.4,.4),rnd(.6,1.6),pl.p.z+rnd(-.4,.4),d.c,{size:rnd(.05,.1),vx:rnd(-.4,.4),vy:rnd(.8,1.6),vz:rnd(-.4,.4),grav:-1}));break;
    case'sparks':{const mv=Math.hypot(pl.p.x-(d.px??pl.p.x),pl.p.z-(d.pz??pl.p.z))>dt*.5;d.px=pl.p.x;d.pz=pl.p.z;
     if(!pl.down&&Math.random()<dt*(mv?10:1.5)){const ry=pl.g.rotation.y,s=Math.random()<.5?-1:1;BITS.add(particle(pl.p.x+s*.22*Math.cos(ry),.12,pl.p.z-s*.22*Math.sin(ry),d.c,{size:rnd(.04,.08),vx:rnd(-1,1),vy:rnd(1,2.5),vz:rnd(-1,1),life:.4,life0:.4}))}break}}}}}
