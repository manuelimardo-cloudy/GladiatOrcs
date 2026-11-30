// XP, damage, defeat and disconnects.
function gain(x){for(const pl of PL)withP(pl,()=>gain1(x))}
function gain1(x){P.xp+=x;while(P.xp>=P.nx){P.xp-=P.nx;P.nx=Math.round(P.nx*1.4);P.lvl++;P.max+=15;P.hp=Math.min(P.max,P.hp+P.max*.35);P.dmg+=3;P.pend++;P.mmp+=10;P.mp=Math.min(P.mmp,P.mp+P.mmp*.35);burst(P.p,0xffd24a,18);const lm='¡Nivel '+P.lvl+'!<br><small>Vida máx +15 · Daño +3 · Maná máx +10<br>Vida y maná restauradas +35%</small>';if(P===LP)localOnly(()=>{SFX.lvl();showMsg(lm,2400)});else if(!P.bot){emit('sfx',['lvl'],P.slot);emit('msg',[lm,2400],P.slot)}}
 if(P.pend){if(P!==LP){if(P.bot||!ONLINE())while(P.pend>0){P.up[Math.random()*3|0]++;P.pend--}}else if(!paused)levelUp()}}
function hurt(e,d,crit,q){if(e.dead)return;e.hp-=d;if(P.ls>0&&!e.t.crate)P.hp=Math.min(P.max,P.hp+d*(P.lsr||0));e.fl=.1;if(!q){burst(e.g.position,0xffd070,3);SFX.hit()}pop(e.g.position,Math.round(d),q?'#8be04a':crit?'#ffd24a':'#fff',q?'dot':crit?'crit':'');
 if(e.hp<=0){e.dead=1;SFX.die();if(e.t.crate){const n=3+(Math.random()*4|0);for(let i=0;i<n;i++)drop(e.g.position.clone().add(V(rnd(-.8,.8),0,rnd(-.8,.8))));burst(e.g.position,0x9a6a3a,14);burst(e.g.position,0x5a3a1a,8);removeEnemy(e)}else{drop(e.g.position);kills++;gain(e.t.xp);burst(e.g.position,e.t.c);ragdoll(e);removeEnemy(e,true)}if(P.killHeal)P.hp=Math.min(P.max,P.hp+(P.killHeal||0))}}
function hurtP(d){if(P.dash>0||P.inv>0||P.down)return;SFX.hurt();d=d*(1-(P.dmgReduce||0));if(P.sh>0){const a=Math.min(P.sh,d);P.sh-=a;d-=a;pop(P.p,Math.round(a),'#6ab0ff');if(d<=0)return}P.hp-=d;P.hit=.15;pop(P.p,Math.round(d),'#ff5a4a');
 if(P.hp<=0){P.hp=0;P.down=true;P.rev=0;P.sh=0;if(P.chg){kill(P.chg.ind);P.chg=null}pDeath();
  if(!defeatCheck()){const fm='¡Caíste!<br><small>Un aliado puede revivirte quedándose a tu lado 3 s</small>';if(P===LP)localOnly(()=>showMsg(fm,3000));else if(!P.bot)emit('msg',[fm,3000],P.slot)}}}
function defeatCheck(){if(state=='over'||state=='menu'||!PL.every(o=>o.down))return false;state='over';overT=T;SFX.over();showMsg('Caíste en la arena<br><small>Oleada '+wave+' · '+kills+' bajas<br>'+(ONLINE()?'El anfitrión toca para volver a la sala':'Toca para reintentar')+'</small>',0);return true}
function dropPlayer(slot){const pl=PL.find(o=>o.slot==slot&&!o.bot);if(!pl||pl.gone)return;pl.gone=true;pl.inp.mv.set(0,0,0);pl.inp.atk=false;
 if(!pl.down){pl.down=true;pl.hp=0}pl.g.visible=false;pl.bar.visible=false;if(pl.nt)pl.nt.style.display='none';if(pl.chg){kill(pl.chg.ind);pl.chg=null}
 showMsg(String(pl.name||'Un jugador').replace(/[<>&]/g,'')+' se desconectó',2500);defeatCheck();checkShopGo()}
function natBoom(p,d){const r=2.2;ring(p.x,p.z,r,0x40e060);burst(p,0x40e060,10);eachE(p.x,p.z,r,e=>{hurt(e,d*rnd(.85,1.15),false);e.slow2=.6*TS},true)}
function whirlTick(dt){const w=P.wh;if(!w)return;w.t-=dt;while(w.t<=0&&w.n>0){w.n--;w.t+=w.iv;ring(P.p.x,P.p.z,Math.min(w.r,22),0xff8a30);SFX.swing();for(const e of E)if(!e.dead&&P.p.distanceTo(e.g.position)<w.r)hurt(e,w.d,1)}if(w.n<=0)P.wh=null}
