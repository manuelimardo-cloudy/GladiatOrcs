// Arena PvP: free-for-all (every player is their own team) or red vs blue teams fight rounds inside a ring;
// the last team standing wins the round and the first to ARENA.WIN rounds takes the match.
// The host simulates everything; guests only get the score in snapshots ('ar') and messages through the event queue.
// Each player gets a proxy in E (the enemy list) so every weapon, skill, projectile and zone hits opponents without
// per-weapon code. A proxy reads as dead to its own team (P is the acting player), so only opponents can target it,
// and hurt() hands its damage to pvpHurt, which applies it to the real player through hurtP (dash, armor, shields...).
const ARENA_DMG=.35,ARENA_CC=.5,ARENA_LV=5;
// Crowd control lands at ARENA_CC strength: a 2 s stun on a monster is 1 s on a player.
const ccSet=(o,k,v)=>{o[k]=v>o[k]?o[k]+(v-o[k])*ARENA_CC:v};
function pvpProxy(pl){return{pl,pvp:1,id:-1-pl.slot,ti:-1,g:pl.g,cr:PCR,t:{s:1,pvp:1},pz:[],pa:0,pt:0,dots:[],side:1,ph:0,fl:0,sw:0,ms:1,ap:0,slow:0,slow2:0,_st:0,_rt:0,_dz:0,src:null,
 get dead(){return!ARENA.on||state!='play'||pl.down||pl.gone||!P||P.team===pl.team},set dead(v){},
 get hp(){return pl.hp},set hp(v){},get max(){return pl.max},set max(v){},
 get stun(){return this._st},set stun(v){ccSet(this,'_st',v)},
 get root(){return this._rt},set root(v){ccSet(this,'_rt',v)},
 get dz(){return this._dz},set dz(v){ccSet(this,'_dz',v)}}}
// Runs as the attacker (P). Mirrors the attacker side of hurt(): banner/trance bonus, damage credit, vampirism, lifesteal.
function pvpHurt(e,d,crit,q){const A=P,Vt=e.pl;if(e.dead||A===Vt||ARENA.frz>0)return;
 d*=ARENA_DMG*(1+auraVal(A,'banner'))*(A.trT>0?1+A.trD:1);if(!q)e.src=A;
 const pool=()=>Vt.hp+(Vt.sh||0)+(Vt.skin&&Vt.skin.hp>0?Vt.skin.hp:0),b=pool();
 Vt.lastBy=A;withP(Vt,()=>hurtP(d,dist(A.p,Vt.p)<4?'melee':'proj'));
 const dealt=Math.max(0,b-pool());if(!dealt)return;
 A.dd=(A.dd||0)+dealt;if(!q){burst(Vt.p,0xffd070,3);if(crit===true)V_('crit',Vt.p.x,Vt.p.z)}
 if(!A.down){const h=dealt*(auraVal(A,'vamp')+(A.ls>0?A.lsr||0:0));if(h>0)A.hp=Math.min(A.max,A.hp+h)}
 if(Vt.down){A.kills=(A.kills||0)+1;if(A.killHeal)A.hp=Math.min(A.max,A.hp+A.killHeal)}}

const plName=pl=>String(pl&&pl.name||'Gladiador').replace(/[<>&"']/g,'');
// Teams still in the match (someone connected), and those with someone standing.
const arenaTeams=(ok=p=>!p.gone)=>[...new Set(PL.filter(ok).map(p=>p.team))];
const teamLabel=t=>{const tm=PL.filter(p=>p.team===t);return ARENA.mode==1||tm.length==1?plName(tm[0]):'equipo '+TEAMN[t]};
const scoreTxt=()=>ARENA.mode==1?PL.filter(p=>!p.gone).map(p=>plName(p)+' '+ARENA.score[p.team]).join(' · '):TEAMI[0]+' '+ARENA.score[0]+' – '+ARENA.score[1]+' '+TEAMI[1];
function arenaHud(){return'⚔ '+(ARENA.mode==1?'Todos contra todos':'Equipos')+' · Ronda '+Math.max(1,ARENA.round)+' · '+scoreTxt()}

// Replaces defeatCheck in the arena (called from hurtP with P = the player who just fell, and on disconnects).
// Always returns true so hurtP skips the co-op "an ally can revive you" message.
function arenaDown(){if(state!='play'||ARENA.next>0)return true;
 const alive=arenaTeams(p=>!p.down&&!p.gone);
 if(alive.length>1){if(P&&P.down&&!P.gone){const m='¡Caíste!<br><small>Volvés en la próxima ronda</small>';if(P===LP)localOnly(()=>showMsg(m,2500));else if(!P.bot)emit('msg',[m,2500],P.slot)}return true}
 const w=alive.length?alive[0]:-1;if(w>=0)ARENA.score[w]++;
 if(w>=0&&ARENA.score[w]>=ARENA.WIN)arenaEnd(w);
 else{showMsg((w<0?'¡Empate!':'Ronda para '+teamLabel(w))+'<br><small>'+scoreTxt()+'</small>',2600);ARENA.next=3}
 return true}
function arenaEnd(w,why){state='over';overT=T;SFX.lvlUp();const lb=teamLabel(w);
 showMsg('¡Victoria '+(lb.startsWith('equipo')?'del ':'de ')+lb+'!<br><small>'+(why?why+'<br>':'')+scoreTxt()+'<br>Toca para continuar</small>',0,1)}

// Spawn spots: teams on opposite sides with teammates side by side, or free-for-all players spread around the ring; nudged off pillars and water.
function arenaSpot(x0,z0){for(let k=0;k<80;k++){const a=k*2.4,r=k*.18,x=x0+Math.cos(a)*r,z=z0+Math.sin(a)*r;if(ptFree(x,z,1.1)&&Math.hypot(x,z)<ARENA.R-2)return{x,z}}return{x:x0,z:z0}}
function arenaRound(){
 const left=arenaTeams();
 if(left.length<2)return arenaEnd(left.length?left[0]:0,'Los rivales abandonaron la arena');
 ARENA.round++;ARENA.next=0;ARENA.frz=3;
 wipe(TO,t=>t.g);wipe(PA,a=>a.m);wipe(FB,f=>f.m);wipe(ZN,z=>z.m);wipe(AW,a=>a.m);fireReset();alcReset();
 const ffa=PL.filter(p=>!p.gone),spot=new Map();
 if(ARENA.mode==1)ffa.forEach((pl,i)=>{const a=PI+i/ffa.length*PI*2;spot.set(pl,arenaSpot(Math.cos(a)*12,Math.sin(a)*12))});
 else for(const t of[0,1]){const tm=ffa.filter(p=>p.team===t),sx=t?1:-1;tm.forEach((pl,i)=>spot.set(pl,arenaSpot(sx*12,(i-(tm.length-1)/2)*3.5)))}
 for(const pl of ffa){const q=spot.get(pl);withP(pl,()=>{
   if(P.down){P.down=false;unDown();P.g.userData.sel.material.color.setHex(P.col)}
   P.hp=P.max;P.mp=P.mmp;P.sh=0;P.cd=[0,0,0];P.st=P.sm;P.stt=0;P.atk=0;P.dash=0;P.spin=0;P.wh=null;P.chan=null;P.cast=null;P.rev=P.revK=0;P.dest=P.tg=null;P.inv=0;P.trT=0;P.warT=0;P.pois=0;P.rjs=[];P.regs=[];
   if(P.chg){kill(P.chg.ind);P.chg=null}
   P.p.set(q.x,0,q.z);P.g.rotation.y=Math.atan2(-q.x,-q.z);P.g.visible=true});
   const e=pl.pvpE;if(e){e._st=e._rt=e._dz=e.slow=e.slow2=0;e.pz=[];e.pa=0;e.dots=[];e.src=null}}
 if(LP)camF.copy(LP.p);dirty=true;
 SFX.wave();showMsg('Ronda '+ARENA.round+'<br><small>'+scoreTxt()+'</small>',1400)}

// Host tick in place of waveTick: countdown, time between rounds, and proxy status (CC timers, poison and DoTs).
function arenaTick(dt){const rs=dt/TS;
 if(ARENA.frz>0){const a=Math.ceil(ARENA.frz);ARENA.frz-=rs;const b=Math.ceil(Math.max(0,ARENA.frz));if(b!=a)showMsg(b>0?''+b:'¡A luchar!',b>0?700:900)}
 if(ARENA.next>0){ARENA.next-=rs;if(ARENA.next<=0)arenaRound()}
 for(const pl of PL){const e=pl.pvpE;if(!e)continue;e._st=Math.max(0,e._st-dt);e._rt=Math.max(0,e._rt-dt);e._dz=Math.max(0,Math.min(e._dz,e._st)-dt);e.slow-=dt;e.slow2-=dt;
  if(pl.down||pl.gone){e.pz=[];e.pa=0;e.dots=[];continue}
  const src=e.src&&!e.src.gone?e.src:PL.find(o=>o.team!==pl.team&&!o.gone);if(src)withP(src,()=>{tickPoison(e,dt);dotTick(e,dt)})}}

// Gold ring on the ground marking the fighting area (host and guests).
let arenaRing=null;
function arenaRingSet(on){if(arenaRing){kill(arenaRing);arenaRing=null}if(on){arenaRing=flat(geo('Ring',ARENA.R-.3,ARENA.R,96),fx(0xffc040,.6,{depthWrite:false}),0,.06,0);S.add(arenaRing)}}

(()=>{
 const _reset=reset;reset=function(w,ros){E=E.filter(e=>!e.pvp);if(!ros)ARENA.on=false;_reset(w,ros);arenaRingSet(ARENA.on);if(!ARENA.on)return;
  ARENA.score=[0,0,0,0];ARENA.round=ARENA.next=ARENA.frz=0;if(NET.role=='guest')return;
  // Everyone starts at level 1+ARENA_LV with the matching skill points; bots spend theirs at once.
  for(const pl of PL){for(let i=0;i<ARENA_LV;i++){pl.lvl++;pl.max+=15;pl.dmg+=3;pl.mmp+=10;pl.pend++}pl.hp=pl.max;pl.mp=pl.mmp;
   if(pl.bot){while(pl.pend>0){pl.up[Math.random()*3|0]++;pl.pend--}pl.sk=.6}
   pl.pvpE=pvpProxy(pl);E.push(pl.pvpE)}
  arenaRound()};
 const held=()=>ARENA.on&&(ARENA.frz>0||!!(P.pvpE&&P.pvpE._st>0));
 const _attack=attack;attack=function(){if(!held())_attack()};
 const _skill=skill;skill=function(i){if(!held())_skill(i)};
 const _dash=dash;dash=function(){if(!held())_dash()};
 // Frozen during the countdown, stunned or rooted: the player can't move (dashing out of roots still works). Slows scale movement.
 const _upd=updPlayer;updPlayer=function(dt){if(!ARENA.on||P.gone||P.down)return _upd(dt);
  const e=P.pvpE,x=P.p.x,z=P.p.z,hold=held()||!!(e&&e._rt>0);_upd(dt);
  if(hold&&!(P.dash>0)){P.p.x=x;P.p.z=z}else if(e&&(e.slow>0||e.slow2>0)&&!(P.dash>0)){const k=e.slow2>0?.5:.75;P.p.x=x+(P.p.x-x)*k;P.p.z=z+(P.p.z-z)*k}
  const r=Math.hypot(P.p.x,P.p.z),lim=ARENA.R-PCR;if(r>lim){P.p.x*=lim/r;P.p.z*=lim/r}};
})();
