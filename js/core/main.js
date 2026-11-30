// Main loop, debug overlay and boot.
let last=performance.now();
function loop(now){requestAnimationFrame(loop);const ms=now-last,dt=Math.min(.05,ms/1000);last=now;if(DBG){dbgN++;dbgT+=ms;if(dbgT>=500){dbgEl.textContent=Math.round(dbgN*1000/dbgT)+' fps · '+PL.length+' jug · '+E.length+' enem'+(NET.role!='solo'?' · '+NET.role+' ping '+NET.rtt+'ms ↓'+(NET.bIn/dbgT).toFixed(1)+' ↑'+(NET.bOut/dbgT).toFixed(1)+' KB/s':'');NET.bIn=NET.bOut=0;dbgN=dbgT=0}}
 if(lvlWait>0){lvlWait-=dt;vfx(dt*TS);if(lvlWait<=0){$('msg').style.opacity=0;$('up').classList.remove('h')}}
 else if(!paused&&state!='menu'){if(ptype=='mouse'){rc.setFromCamera(mv,cam);rc.ray.intersectPlane(pl,CUR)}
  const sm=slowT>0?.3+.7*(1-slowT/.9)**2:1;slowT-=dt;T+=dt*TS*sm;if(NET.role=='guest')gUpd(dt*TS*sm);else upd(dt*TS*sm);autoRes(ms)}
 else if(!dirty)return;
 dirty=false;R.render(S,cam)}
const DBG=new URLSearchParams(location.search).get('debug')=='1';let dbgEl,dbgT=0,dbgN=0;if(DBG){dbgEl=document.createElement('div');dbgEl.style.cssText='position:fixed;left:6px;bottom:6px;z-index:99;font:11px monospace;color:#9f9;background:#0008;padding:3px 6px;pointer-events:none';document.body.appendChild(dbgEl)}
buildMarketRoom();_s=1337;genMap();buildGround();bakeWorld();reset();showMenu();camF.copy(P.p);requestAnimationFrame(loop);
