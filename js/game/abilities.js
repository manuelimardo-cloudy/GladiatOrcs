// Bow skills, per-frame ability ticks and DoT/HoT effects.
const GD=[],PA=[],ZN=[],RD=[],FLS=[],TS=.6,um=i=>1+.15*P.up[i],cdm=i=>Math.pow(.9,P.up[i]),dec=x=>String(+x.toFixed(1)).replace('.',','),rt=x=>x.toFixed(1).replace('.',','),nr=Math.round;
// costo de maná base [arma][habilidad]; el real es +25% y suma +35% por cada nivel de la habilidad
const MC=[[18,16,20],[18,20,20],[20,15,25],[20,16,10.4],[25,15,18],[30,10,40],[22,28,0],[20,20,20],[17,15,20],[18,21,18],[20,25,25],[20,22,25]],mcost=(w,i,lv=0)=>Math.round(MC[w][i]*(w>=5?1:1.25)*(1+.35*lv))+(w==2&&i==0?2:0),
 // Mana label for the HUD and tooltips: burning feet drains a share of max mana per second instead of a flat cost.
 mtxt=(w,i,lv=0)=>w==6&&i==2?dec((P.ffOn?feetRate():FIRE.feet.drain)*100)+'%/s':''+mcost(w,i,lv);
// Lluvia de flechas: range and radius are fixed; each level only adds 10% duration, and so 10% total damage.
const rainUp=()=>1+.1*P.up[0];
const SS=[['Torbellino','Trance','Grito'],['Tótem fuego','Tótem sanador','Tótem piedra'],['Lluvia','Penetrante','Veneno'],['Raíces','Rejuvenecer','Stoneskin'],['Sed sangre','Rasgar','Punzante'],['G. escudo','Círculo','Defensa'],['Esfera','Nova','Pies'],['Curación','Stuneo','Guerra'],['Pisotón','Mazo','Ruptura'],['Lounge','Estocadas','Embestida'],['Cono','Ventisca','Cubo'],['Escudo','Esqueletos','Gancho']],SN=[['Torbellino','Trance de guerra','Grito'],['Tótem de fuego','Tótem sanador','Tótem de garra de piedra'],['Lluvia de flechas','Flecha penetrante','Flechas envenenadas'],['Raíces enredadoras','Rejuvenecer','Stoneskin'],['Sed de sangre','Rasgar','Golpe punzante'],['Golpe de escudo','Círculo defensivo','Posición defensiva'],['Esfera de fuego','Nova de fuego','Pies en llamas'],['Poción de curación','Poción de stuneo','Poción de guerra'],['Pisotón eléctrico','Golpe de mazo','Ruptura'],['Lounge attack','Estocada múltiple','Embestida lancera'],['Cono de hielo','Ventisca','Cubo de hielo'],['Escudo de hueso','Invocar esqueletos','Gancho espectral']];
let CID=0;
function drop(p){const m=mesh(geo('Cylinder',.22,.22,.07,8),0,p.x,.4,p.z,M(0xffd23a,0x886600));m.rotation.order='YXZ';m.rotation.x=PI/2;m.ph=rnd(0,6);m.nid=++CID;S.add(m);GD.push(m)}
function tickPoison(e,dt){e.pt-=dt;let s=0;e.pz=e.pz.filter(p=>{const x=Math.min(dt,p.t);p.t-=x;s+=p.r*x;return p.t>0});e.pa+=s;if(e.pt<=0&&e.pa>0){hurt(e,e.pa,false,1);e.pa=0;e.pt=.5}}
function parrow(d,pierce,slow,bas,sp,life){aimCur();const a=P.g.rotation.y,m=pierce?mesh(geo('Box',.16,.16,1.5),0,P.p.x,1.4,P.p.z,M(0x7fe8ff,0x2a8aaa)):B(.08,.08,.9,0xe8d8a8,P.p.x,1.4,P.p.z);m.rotation.y=a;S.add(m);PA.push({m,v:V(Math.sin(a)*sp,0,Math.cos(a)*sp),life,d,pierce,slow,bas,pen:pierce,h:[],ow:P})}
function rainMark(x,z,sc){const m=marker(x,z,4,.5,0xfff0c0,.85,.15,32);m.position.y=.08;m.scale.setScalar(sc);return m}
function bowSkill(i){const D=P.dmg*WPN[2].dm,p=P.p;
 if(i==0){const{x,z}=aimPoint(6,12);V_('rain',x,z);const m=rainMark(x,z,1),du=3.75*TS*rainUp();ZN.push({x,z,r:4,t:du,dur:du,sp:0,rate:D*6/(3.75*TS),m,ow:P})}
 if(i==1){parrow(D*3.5*um(1),1,0,0,48,um(1)/2);}// life halved so the range stays 24 per um(1)
 if(i==2){P.pois=30*TS*um(2);P.poisAtkBoost=ARENA.on?ARENA_POIS_T:7;burst(P.p,0x6fe04a,14);ring(p.x,p.z,2,0x6fe04a)}}
function tick(dt){rdTick(dt);flsTick(dt);rootTick(dt);dzTick(dt);fireTick(dt);fireFxTick(dt);iceTick(dt);alcTick(dt);smokeTick(dt);
 for(let i=GD.length-1;i>=0;i--){const c=GD[i];const np=nearest(PL,c.position,posP)||LP,dx=np.p.x-c.position.x,dz=np.p.z-c.position.z,d=Math.hypot(dx,dz);c.rotation.y+=dt*4;c.position.y=.4+Math.sin(T*3+c.ph)*.1;if(collectT>0){const k=Math.min(1,dt*7);c.position.x+=dx*k;c.position.z+=dz*k}else if(d<2.5){c.position.x+=dx*dt*4;c.position.z+=dz*dt*4}if(d<1){S.remove(c);GD.splice(i,1);for(const pl of PL)addGold(1,pl);SFX.coin()}}
 for(let i=PA.length-1;i>=0;i--){const a=PA[i],p=a.m.position;withP(a.ow||LP,()=>{p.addScaledVector(a.v,dt);a.life-=dt;let x=a.life<=0||inPillar(p);if(a.pen)trail(p);
  if(!x)for(const e of E){if(e.dead||a.h.includes(e))continue;const ex=e.g.position.x-p.x,ez=e.g.position.z-p.z,st=Math.max(-dt,Math.min(0,(ex*a.v.x+ez*a.v.z)/a.v.lengthSq()));// swept over this frame's path so fast arrows don't skip enemies
   if(Math.hypot(a.v.x*st-ex,a.v.z*st-ez)<.25+e.cr){a.h.push(e);const c=Math.random()<.18;let d=a.d*rnd(.85,1.15)*(c?2:1);if((a.bas||a.pen)&&P.pois>0){d+=P.dmg*1.35*.25*um(2);e.pz.push({t:3*TS,r:P.dmg*1.35*.35*um(2)/(3*TS)})}hurt(e,d,c);knock(e,p,.4);if(a.slow)e.slow=3;if(!a.pierce){x=true;break}}}
  if(x){S.remove(a.m);PA.splice(i,1)}})}
 for(let i=ZN.length-1;i>=0;i--){const z=ZN[i];withP(z.ow||LP,()=>{z.t-=dt;z.sn=(z.sn||0)-dt;if(z.sn<=0){z.sn=.16*TS;SFX.rain()}for(const e of E)if(!e.dead&&Math.hypot(e.g.position.x-z.x,e.g.position.z-z.z)<z.r){e.pa+=z.rate*dt;if(P.pois>0&&Math.random()<dt*4)e.pz.push({t:3*TS,r:P.dmg*1.35*.35*um(2)/(3*TS)})}
  z.sp+=dt*150/z.dur;while(z.sp>=1){z.sp--;const a=rnd(0,PI*2),r=z.r*Math.sqrt(Math.random());RAIN.add(particle(z.x+Math.cos(a)*r,9,z.z+Math.sin(a)*r,P.pois>0?0x8be04a:0xfff0c0,{vy:-24}))}
  if(z.t<=0){kill(z.m);ZN.splice(i,1)}})}}
function rejTick(dt){const L=P.rjs;if(!L||!L.length||state=='over'||P.down)return;let tot=0;for(const r of L){r.t-=dt;while(r.t<=0&&r.n>0){r.n--;r.t+=r.iv;const h=Math.min(r.per*arHeal(),P.max-P.hp);P.hp+=h;tot+=h}}if(tot>.04)pop(P.p.clone().add(V(rnd(-.7,.7),0,rnd(-.7,.7))),'+'+(tot<10?tot.toFixed(1).replace('.',','):nr(tot)),'#9cff7a');P.rjs=L.filter(r=>r.n>0)}
function dotTick(e,dt){if(!e.dots.length)return;if(Math.random()<dt*6/TS)burst(e.g.position,0x7a5a2a,1);for(const o of e.dots){o.t-=dt;while(o.t<=0&&o.n>0){o.n--;o.t+=o.iv;hurt(e,o.per,false,1);if(e.dead)return}}e.dots=e.dots.filter(o=>o.n>0)}
