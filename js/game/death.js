// Player death, downed state and revive.
const DVG=document.createElement('div');DVG.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(120,0,0,0) 38%,rgba(150,0,0,.5) 75%,rgba(40,0,0,.88) 100%)';R.domElement.after(DVG);
let slowT=0,shk=0,camZ=1;
function deathView(on){DVG.style.transition=on?'opacity .12s':'opacity .7s';DVG.style.opacity=on?1:0;if(on)setTimeout(()=>{if(LP&&LP.down)DVG.style.transition='opacity 1.2s',DVG.style.opacity=.7},350);
 R.domElement.style.transition='filter 1.4s';R.domElement.style.filter=on?'grayscale(.8) contrast(1.1) brightness(.72)':''}
function pDeath(){const g=P.g,me=P===LP;P.dT=0;P.dBn=0;P.dHb=0;P.dRoll=rnd(-.35,.35);P.dHead=rnd(-.7,.7);g.rotation.order='YXZ';
 P.dMat=own(VL.clone());g.traverse(m=>{if(m.material===VL)m.material=P.dMat});
 burst(P.p,0xa01010,16);burst(P.p,0x5a0808,8);burst(P.p,0xffd070,5);ring(P.p.x,P.p.z,2.6,0xff2020);
 SFX.pdie(me?1:.55);if(me){slowT=.9;shk=.6;deathView(true)}}
function downAnim(dt){const g=P.g,u=g.userData,rs=dt/TS,L=(a,b,k)=>a+(b-a)*Math.min(1,k);P.dT=(P.dT||0)+rs;const s=P.dT;
 if(P.dMat){const f=Math.max(0,1-s/.45);P.dMat.emissive.setRGB(.8*f,0,0);if(f<=0)endDeathFlash()}
 let tilt,lift=0;
 if(s<.28){
  const q=s/.28;tilt=-.12*q;u.up.rotation.x=L(u.up.rotation.x,-.55,rs*14);u.hd.rotation.x=L(u.hd.rotation.x,-.7,rs*14);
  u.aL.rotation.x=L(u.aL.rotation.x,-2.2,rs*12);u.aL.rotation.z=L(u.aL.rotation.z,-1.1,rs*12);u.wp.rotation.x=L(u.wp.rotation.x,-2,rs*12);u.wp.rotation.z=L(u.wp.rotation.z,1,rs*12);
  u.lL.rotation.x=L(u.lL.rotation.x,.6,rs*10);u.lR.rotation.x=L(u.lR.rotation.x,-.25,rs*10);u.up.position.y=.75-.12*q}
 else if(s<.72){
  const q=(s-.28)/.44;tilt=-.12-(PI/2-.04)*q*q;lift=q*q;g.rotation.z=L(g.rotation.z,P.dRoll,rs*5);
  u.aL.rotation.z=L(u.aL.rotation.z,-1.5,rs*6);u.wp.rotation.z=L(u.wp.rotation.z,1.3,rs*6);u.aL.rotation.x=L(u.aL.rotation.x,-2.6,rs*6);u.wp.rotation.x=L(u.wp.rotation.x,-2.4,rs*6);
  u.lL.rotation.x=L(u.lL.rotation.x,.2,rs*6);u.lR.rotation.x=L(u.lR.rotation.x,-.5,rs*6);u.hd.rotation.x=L(u.hd.rotation.x,-.2,rs*6)}
 else{
  if(!P.dBn){P.dBn=1;SFX.thud(P===LP?1:.55);burst(P.p,0xc8a878,14);burst(P.p,0x8a7050,8);ring(P.p.x,P.p.z,1.8,0xc8a878);if(P===LP)shk=Math.max(shk,.45)}
  const b=s-.72;tilt=-(PI/2-.04)-.12+Math.abs(Math.sin(b*14))*Math.exp(-b*7)*.22;lift=1;
  u.aL.rotation.z=L(u.aL.rotation.z,-1.35,rs*4);u.wp.rotation.z=L(u.wp.rotation.z,1.15,rs*4);u.aL.rotation.x=L(u.aL.rotation.x,-2.9,rs*4);u.wp.rotation.x=L(u.wp.rotation.x,-2.7,rs*4);
  u.lL.rotation.x=L(u.lL.rotation.x,0,rs*4);u.lR.rotation.x=L(u.lR.rotation.x,-.15,rs*4);u.lL.rotation.z=L(u.lL.rotation.z,-.25,rs*4);u.lR.rotation.z=L(u.lR.rotation.z,.3,rs*4);
  u.up.rotation.x=L(u.up.rotation.x,0,rs*4);u.hd.rotation.x=L(u.hd.rotation.x,-.15,rs*4);u.hd.rotation.y=L(u.hd.rotation.y,P.dHead,rs*3);
  const br=state=='over'&&b>1.5?0:Math.sin(T*3.2)*.03;u.up.position.y=.63+br;u.up.scale.set(1,1,1+br*.6);
  if(P===LP&&state!='over'){P.dHb-=rs;if(P.dHb<=0){P.dHb=1.05;SFX.beat()}}}
 g.rotation.x=tilt;g.position.y=.26*g.scale.x*lift}
function unDown(){const g=P.g,u=g.userData;g.rotation.set(0,g.rotation.y,0);g.position.y=0;u.lL.rotation.z=u.lR.rotation.z=0;u.hd.rotation.set(0,0,0);u.up.scale.set(1,1,1);
 endDeathFlash();if(P===LP)deathView(false)}
function endDeathFlash(){const m=P.dMat;if(!m)return;P.g.traverse(o=>{if(o.material===m)o.material=VL});m.dispose();P.dMat=null}
function downTick(dt){downAnim(dt);P.g.userData.sel.material.color.setHex(0xff3030);
 const al=PL.find(o=>o!==P&&!o.down&&Math.hypot(o.p.x-P.p.x,o.p.z-P.p.z)<2.4);
 if(al){P.rev+=dt;if(Math.random()<dt*20/TS)burst(P.p,0xffd24a,1);if(P.rev>=3*TS){P.down=false;P.rev=0;P.hp=P.max*.3;unDown();SFX.lvl();P.g.userData.sel.material.color.setHex(P.col);V_('revive',pid());ring(P.p.x,P.p.z,2,0xffd24a);pop(P.p,'¡Resucitado!','#ffd24a')}}else P.rev=Math.max(0,P.rev-dt*.5)}
// Spectate: while downed, click cycles the camera through living teammates.
let SPEC=null;const SPL=document.createElement('div');SPL.style.cssText='position:fixed;left:50%;bottom:158px;transform:translateX(-50%);pointer-events:none;font:bold 15px Georgia,serif;color:#f0e0c0;text-shadow:0 1px 4px #000;z-index:3;display:none;text-align:center';document.body.appendChild(SPL);
const specOk=o=>o&&o!==LP&&!o.down&&!o.gone;
// Player whose HUD is on screen: the spectated teammate, or yourself.
const viewPl=()=>SPEC&&PL.includes(SPEC)?SPEC:LP;
function specCycle(){const al=PL.filter(specOk);if(!al.length){SPEC=null;return}const i=al.indexOf(SPEC);SPEC=al[(i+1)%al.length]}
function camFocus(){
 if(!LP||!LP.down||state=='over'||state=='menu'){SPEC=null}else if(SPEC&&!specOk(SPEC))specCycle();
 const n=LP&&LP.down&&state!='over'&&state!='menu'?PL.filter(specOk).length:0;
 if(SPEC){SPL.innerHTML='Espectando <span style="color:#'+(PCOL[SPEC.slot]||0xffffff).toString(16).padStart(6,'0')+'">'+(SPEC.name||'Aliado')+'</span>'+(n>1?'<br><small style="opacity:.7">Click para cambiar</small>':'');SPL.style.display='block'}
 else if(n){SPL.innerHTML='<small style="opacity:.8">Click para seguir a un aliado</small>';SPL.style.display='block'}
 else SPL.style.display='none';
 R.domElement.style.filter=LP&&LP.down&&state!='menu'?(SPEC?'grayscale(.35) brightness(.9)':'grayscale(.8) contrast(1.1) brightness(.72)'):R.domElement.style.filter;
 if(LP&&LP.down)DVG.style.opacity=SPEC?.25:(LP.dT>.35?.7:DVG.style.opacity);
 return SPEC?SPEC.p:LP.p}
