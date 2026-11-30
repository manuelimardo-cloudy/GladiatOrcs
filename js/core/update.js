// Per-frame view and simulation update.
// Ranged enemy retreat: starts below `near`, waits `delay` s to react, backs off for at most `run` s (or until `far`), then rests `rest` s.
const KITE={near:5,far:7,delay:.6,run:.7,rest:3,sp:1.2};
function kite(e,d,canBack,dt){
 e.kc=(e.kc||0)-dt;
 if(e.kr>0){e.kr-=dt;if(canBack&&d<KITE.far&&e.kr>0)return true;e.kr=0;e.kc=KITE.rest;return false}
 if(!canBack||d>=KITE.near||e.kc>0){e.kd=0;return false}
 e.kd=(e.kd||0)+dt;if(e.kd<KITE.delay)return false;
 e.kd=0;e.kr=KITE.run;return true}
function slTick(dt){
 for(let i=SL.length-1;i>=0;i--){const s=SL[i];s.t+=dt/.22;const op=(s.ow||LP).p;for(const o of[s.f,s.c]){o.g.position.copy(op);o.g.position.y=.12}s.f.g.rotation.y=s.a-PI/2;s.c.g.rotation.y=s.a-PI/2+(s.t-.5)*s.ar;s.c.m.material.opacity=.8*(1-s.t);s.f.m.material.opacity=.25*(1-s.t);if(s.t>=1){kill(s.f.g);kill(s.c.g);SL.splice(i,1)}}}
function nameTags(){for(const pl of PL){if(!pl.name){continue}let el=pl.nt;if(!el){el=pl.nt=document.createElement('div');el.className='nt';el.textContent=pl.name;el.style.color='#'+(PCOL[pl.slot]||0xffffff).toString(16).padStart(6,'0');document.body.appendChild(el)}
  const v=V(pl.p.x,3.5,pl.p.z).project(cam);el.style.display=state=='menu'||v.z>1||pl.gone?'none':'block';el.style.left=((v.x+1)/2*innerWidth).toFixed(0)+'px';el.style.top=((1-v.y)/2*innerHeight).toFixed(0)+'px';chatBubble(pl,el)}}
// Diablo-style overhead chat: only the player's latest message, for a few seconds, fading at the end.
function chatBubble(pl,el){const h=typeof chatHead!='undefined'&&chatHead[pl.slot],age=h?performance.now()-h.t:1e9;let b=el.cb;
 if(age>6000){if(b)b.style.display='none';return}
 if(!b){b=el.cb=document.createElement('span');b.className='cb';el.appendChild(b)}
 if(b._h!==h){b.textContent=h.x;b._h=h}b.style.display='';b.style.opacity=age>5400?((6000-age)/600).toFixed(2):'1'}
function view(dt){nameTags();lvlSync();const FP=camFocus();
 for(let i=0;i<EMN;i++){EP[i*3+1]+=dt*(.6+(i%5)*.15);EP[i*3]+=Math.sin(T+i)*dt*.4;if(EP[i*3+1]>8||Math.abs(EP[i*3]-FP.x)>20||Math.abs(EP[i*3+2]-FP.z)>20){EP[i*3+1]=0;EP[i*3]=FP.x+rnd(-18,18);EP[i*3+2]=FP.z+rnd(-18,18)}}EG.attributes.position.needsUpdate=true;
 WMAT.emissive.setRGB(.02,.1+Math.sin(T*2)*.03,.16+Math.sin(T*2)*.04);wtex.offset.set(T*.035,Math.sin(T*.4)*.06);
 vfx(dt);
 camF.lerp(FP,1-Math.pow(.0005,dt));camZ+=((LP.down&&!SPEC?(state=='over'?.58:.78):1)-camZ)*Math.min(1,dt*1.6);cam.position.copy(camF).addScaledVector(off,camZ);cam.lookAt(camF);
 if(shk>0){shk-=dt;const a=shk*.55;cam.position.x+=rnd(-a,a);cam.position.y+=rnd(-a,a)*.5;cam.position.z+=rnd(-a,a)}}
function upd(dt){
 tick(dt);view(dt);if(NET.role=='host')syncHost();
 if(state=='over'){for(const pl of PL){if(pl.down)withP(pl,()=>downAnim(dt));withP(pl,()=>{revFx(dt);itemFx(dt)})}return}
 localInput();
 for(const pl of PL)withP(pl,()=>updPlayer(dt));
 gearTick(dt);guardFx();
 for(const o of ORBS){const oa=T*7;o.position.set(Math.cos(oa)*.32,-.65+Math.sin(oa)*.32,1.25)}
 rjTick(dt);SPARKS.tick(dt);
 slTick(dt);
 for(let i=AW.length-1;i>=0;i--){const a=AW[i],p=a.m.position;p.addScaledVector(a.v,dt);a.life-=dt;let x=a.life<=0||inPillar(p);if(!x)for(const pl of PL){if(pl.down||pl.inv>0)continue;if(dist(p,pl.p)<PCR){withP(pl,()=>hurtP(a.d,'proj'));x=true;break}}if(x){kill(a.m);AW.splice(i,1)}}
 for(const pl of PL)pl.inHeal=pl.inStone=null;for(let i=TO.length-1;i>=0;i--){const t=TO[i];withP(t.ow||LP,()=>{t.life-=dt;totemAnim(t);if(Math.random()<dt*6)burst(V(t.x,.4,t.z),[0xff7a2a,0x4cd964,0x9aa0a8][t.k],1);
 if(t.k==0){t.f-=dt;if(t.f<=0){const b=nearest(E,t,e=>posE(e)&&!blocked(t,e.g.position)?e.g.position:null,17.55*t.u);if(b){t.f=TS/t.u;SFX.fire();const v=V(b.g.position.x-t.x,0,b.g.position.z-t.z).normalize(),m=mesh(geo('Icosahedron',.275,0),0,t.x,1.7,t.z,M(0xff7a2a,0xff4400));S.add(m);FB.push({m,v:v.multiplyScalar(70),sp:70,tg:b,life:1.5,d:P.dmg*WPN[1].dm*.4*um(0),ow:P})}}}
 else if(state=='play')for(const pl of PL){if(pl.down||Math.hypot(pl.p.x-t.x,pl.p.z-t.z)>=t.r)continue;if(t.k==1){pl.hp=Math.min(pl.max,pl.hp+pl.max*.035*um(1)*dt/TS);pl.inHeal=t}else if(t.k==2){pl.sh+=60*um(2)*dt/(t.life_total||3.6);pl.inStone=t}}
 if(t.life<=0){kill(t.g);TO.splice(i,1)}})}
 for(let i=FB.length-1;i>=0;i--){const f=FB[i];withP(f.ow||LP,()=>{const p=f.m.position,n=Math.ceil(f.v.length()*dt/.4);let x=false;f.life-=dt;if(f.tg){if(f.tg.dead){f.tg=null;f.life=Math.min(f.life,.3)}else{const hv=V(f.tg.g.position.x-p.x,0,f.tg.g.position.z-p.z);if(hv.lengthSq()>.0001)f.v.copy(hv.normalize().multiplyScalar(f.sp))}}for(let s=0;s<n&&!x;s++){p.addScaledVector(f.v,dt/n);if(inPillar(p)){x=f.nat?2:true;break}for(const e of E)if(!e.dead&&Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)<(f.nat?.6:.2)+e.cr){if(f.nat){x=2;break}hurt(e,f.d,false);knock(e,p,.4);x=true;break}}if(f.life<=0)x=true;if(x){if(x===2)natBoom(p,f.d);S.remove(f.m);FB.splice(i,1)}})}
 if(state=='shop')marketTick();
 for(const e of E){if(e.dead)continue;if(!e.t.crate){e.rt=(e.rt||0)-dt;if(e.rt<=0||!e.tgt||e.tgt.down||e.tgt.unt>0){e.rt=.5*TS;e.tgt=nearest(PL,e.g.position,pl=>pl.unt>0?null:posP(pl))}}
  withP(e.tgt||LP,()=>{const ep=e.g.position;e.fl-=dt;e.atk-=dt;e.slow-=dt;e.dz=Math.max(0,Math.min(e.dz||0,e.stun)-dt);e.slow2=(e.slow2||0)-dt;tickPoison(e,dt);dotTick(e,dt);if(e.dead)return;e.sw=Math.max(0,e.sw-dt);rageTick(e,dt);setFlash(e,e.fl>0);
  if(e.t.crate){e.stun=e.dz=0;e.bar.visible=e.hp<e.max;placeBar(e.bar,ep,1.6);setBar(e.bar,e.bar.fg,Math.max(0,e.hp/e.max));return}
  if(e.ap>0){e.ap-=dt;if(e.ap<=0){e.atk=1.1;if(Math.hypot(P.p.x-ep.x,P.p.z-ep.z)<e.cr+PCR+.6)hurtP(e.dmg,'melee')}}
  let mov=false;
  const busy=(e.t.bomba||e.t.spec||e.t.scorp)?specialAI(e,dt):false;if(e.dead)return;
  if(busy){}else if(e.t.slime&&e.ls==2)leapStep(e,dt);else if(e.stun>0){e.stun-=dt;e.ap=0;if(e.ls==1)endLeap(e,3*TS)}else if(e.ls==1)leapStep(e,dt);else{const dx=P.p.x-ep.x,dz=P.p.z-ep.z,d=Math.hypot(dx,dz);e.g.rotation.y=Math.atan2(dx,dz);if(e.t.slime){e.lc-=dt;if(!e.ls&&e.lc<=0&&d<8&&d>2.2)startLeap(e)}
   let mx=dx/d,mz=dz/d;const sf=(e.slow2>0?.5:e.slow>0?.75:1)*(e.rooted?0:1)*(enraged(e)?1.5:1),reach=e.cr+PCR+.25;
   let hold=false;if(d>2.5&&(d>20||!navLOS(ep.x,ep.z,P.p.x,P.p.z,navNeed(ep,e.cr)))){let f;if(e.cr>BIGR){f=pathDir(bigField(),ep,e.cr)||backOff(ep,BIGC);if(!f)hold=true}else f=pathDir(FD,ep,e.cr);if(f&&f.d>2){mx=f.x;mz=f.z;e.g.rotation.y=Math.atan2(mx,mz)}}
   let w=1;if(e.t.rg){const rr0=Math.hypot(ep.x,ep.z);w=blocked(ep,P.p)?1:d>10?1:kite(e,d,rr0<AR-2,dt)?-KITE.sp:0}
   const want=sf>0&&!hold&&(e.t.rg?w!=0:d>reach&&!(e.ap>0));
   if(want){let a={x:mx,z:mz};if(w>0){a=avoid(e,ep,e.cr,mx,mz,e.side,d,P);a=stuckDir(e,ep,dt,a.x,a.z,e.t.sp*sf)}const u=steer(e,a.x,a.z);mov=tryMove(e,ep,e.cr,u.x*e.t.sp*dt*w*sf,u.z*e.t.sp*dt*w*sf)}
   if(e.t.rg){if(e.atk<=0&&d<12){e.atk=1.8;e.sw=.3;shoot(ep,P.p,e.dmg)}}else if(d<=reach&&e.atk<=0&&!(e.ap>0)){e.ap=.35*TS;e.sw=.3}}
  solid(ep,e.cr);clampArena(ep,.6);anim(e.g,mov,e.sw,e.dz>0?{dz:1,ph:e.ph}:null);if(e.t.slime&&!e.ls)e.g.userData.body.scale.set(1.15,.8+Math.sin(T*5+e.ph)*.05,1.15);
  placeBar(e.bar,ep,2.5*e.t.s+.3);setBar(e.bar,e.bar.fg,Math.max(0,e.hp/e.max))})}
 E=E.filter(e=>!e.dead);collide();
 if(state=='play'){ftT-=dt;if(ftT<=0){ftT=.25*TS;flow()}spawnT-=dt;if(Q.length&&spawnT<=0&&E.length<70){const gp=gatePt();if(gp){spawn(Q.pop(),gp.x,gp.z);spawnT=.45*TS}}
  if(!Q.length&&!E.some(e=>!e.t.crate)&&state=='play'){if(wave>=16){state='over';overT=T;showMsg('¡Victoria, gladiador!<br><small>Sobreviviste las 16 oleadas · '+kills+' bajas<br>'+(ONLINE()?'El anfitrión toca para volver a la sala':'Toca para jugar de nuevo')+'</small>',0,1)}
   else{if(collectT<=0)collectT=1.6*TS;collectT-=dt;if(!GD.length||collectT<=0){collectT=0;openShop()}}}}
 else if(state=='shop'){shopT-=dt;if(shopT<=0)closeShop()}

 hud()}
