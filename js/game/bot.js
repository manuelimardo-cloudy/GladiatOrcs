// AI practice ally.
function botGo(me,g,goal,dt){const p=me.p,dx=g.x-p.x,dz=g.z-p.z,d=Math.hypot(dx,dz)||.01;let ux=dx/d,uz=dz/d;if(!me.side)me.side=1;me.nvT=(me.nvT||0)-dt;
 if(d>2&&!navLOS(p.x,p.z,g.x,g.z,navNeed(p,PCR))){const gc=cellOf(g.x,g.z);if(!me.FD)me.FD=new Int32Array(GN2);
  if(gc>=0&&(me.nvT<=0||me.nvK!==goal)){field(me.FD,[gc]);me.nvT=.3;me.nvK=goal}const f=pathDir(me.FD,p,PCR);if(f){ux=f.x;uz=f.z}}
 let a=avoid(me,p,PCR,ux,uz,me.side,d,goal);a=stuckDir(me,p,dt,a.x,a.z,8.25*(me.sw>0?.3:1));const u=steerP(p,PCR,me.side,a.x,a.z);me.inp.mv.set(u.x,0,u.z)}
function botThink(dt){const me=P,lp=LP.p,ld=Math.hypot(lp.x-me.p.x,lp.z-me.p.z)||.01;me.inp.mv.set(0,0,0);
 if(LP.down){if(ld>1.5)botGo(me,lp,LP,dt);return}
 const tg=nearest(E,me.p,posE),td=tg?dist(tg.g.position,me.p):1e9;
 if(state=='shop'||!tg||td>18||ld>16){if(ld>2.8)botGo(me,lp,LP,dt);return}
 const ep=tg.g.position,reach=WPN[me.w].rng+tg.cr-.3;CUR.copy(ep);me.cur.copy(ep);
 if(td>reach)botGo(me,ep,tg,dt);else{me.g.rotation.y=Math.atan2(ep.x-me.p.x,ep.z-me.p.z);attack()}
 if(me.cd[1]<=0&&me.hp<me.max*.4)skill(1);
 if(me.cd[0]<=0&&E.filter(e=>!e.dead&&!e.t.crate&&Math.hypot(e.g.position.x-me.p.x,e.g.position.z-me.p.z)<4).length>=3)skill(0)}
