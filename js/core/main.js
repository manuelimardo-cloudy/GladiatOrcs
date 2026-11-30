// Main loop and boot.
let last=performance.now();
function loop(now){requestAnimationFrame(loop);const ms=now-last,dt=Math.min(.05,ms/1000)*(NET.role=='guest'?1:DEV.spd);last=now;devPerf(ms);
 if(lvlWait>0){lvlWait-=dt;vfx(dt*TS);if(lvlWait<=0){$('msg').style.opacity=0;$('up').classList.remove('h')}}
 else if(!paused&&state!='menu'){if(ptype=='mouse'){rc.setFromCamera(mv,cam);rc.ray.intersectPlane(pl,CUR)}
  const sm=slowT>0?.3+.7*(1-slowT/.9)**2:1;slowT-=dt;T+=dt*TS*sm;if(NET.role=='guest')gUpd(dt*TS*sm);else{upd(dt*TS*sm);devTick()}autoRes(ms)}
 else if(!dirty)return;
 dirty=false;R.render(S,cam)}
buildMarketRoom();_s=1337;genMap();buildGround();bakeWorld();reset();showMenu();camF.copy(P.p);requestAnimationFrame(loop);
