// Bard Guitar (weapon 16): three-hit musical combo, Magic Song (turns the skill keys into three songs), War Drums and Musical Leap.
// BARD is defined in balance_orcs.js. Times there are in seconds (multiplied by TS when used); lists are values per skill level.
// Player state: br* fields. Buffs live on whoever receives them: brSpd (dance), brBoost / brRes / brCalm (drums),
// brRed (leap damage reduction), brMpK (passive mana regeneration received), brPassT (walks through units), brSh / brShBy (song shield and who gave it), brHot (healing song).
// Song aura (on the bard): brA (SONG_HEAL / SONG_DANCE / SONG_WAR), brAT time left, brAK its strength (health per time unit or speed).
// brSpd, brHot and the song shield only last while the receiver stands inside the aura.
// Target state (monsters and arena proxies): slowBd / slowBdk (slow, speed kept) and vulT / vulK (extra damage taken).
// BDW: sound waves in flight (host/solo only). BDV: per player visuals (everyone).
const BDW=[],BDV=new Map(),BDE=new Map();
const BARDY=0xffd84a,BARDG=0x3f8a3a,BARDO=0xd8a010,BARDB=0x8fdcff,BARDPK=0xff8ac8,BARDGR=0xb8bcc4,BARDOR=0xff8a2a;
const SONG_KEYS=['war_song','healing_song','movement_dance'],BARD_VUL_BIT=1<<24;
// Movement Dance palette (periwinkle violet and lilac).
const BARDDN=0x9a82ff,BARDDN2=0xd89cff;
const SONG_HEAL=1,SONG_DANCE=2,SONG_WAR=3,SONG_COL=[0,0x58ff8a,BARDDN,0xff8a2a],SONG_COL2=[0,0xd8ffb0,BARDDN2,0xffd84a];

// --- Values shared by the code and the tooltips (acting player = P unless given) ---
const bardDmg=(base,ap)=>(base+apAdd(ap))*skillDmgMult();
const bardWarDmg=()=>{const c=nv(BARD.war,0);return bardDmg(c.damage,c.ap)};
const bardHealTot=()=>{const c=nv(BARD.heal,0);return bardDmg(c.heal,c.ap)*arHeal()};
const bardSongShield=()=>{const c=nv(BARD.heal,0);return bardDmg(c.shield,c.apShield)*arHeal()};
const bardDanceK=()=>{const c=nv(BARD.dance,0);return c.speed+apAdd(c.apSpeed)};
const bardLeapRed=(c=nv(BARD.leap,2))=>Math.min(.9,c.reduction+apAdd(c.apReduction));
// Health per second of one passive stack.
const bardStackRegen=(pl=P)=>(BARD.passive.regen+apAdd(BARD.passive.apRegen,pl))*arHeal();
const bardStacks=pl=>pl.brPT>0?pl.brPS|0:0;
// Share added to mana regeneration by a number of passive stacks.
const bardStackMana=n=>n*BARD.passive.manaRegen;
// Is pl inside the passive aura of this bard? (Only positions and teams, so host and guests agree.)
const inSonata=(pl,bd)=>!pl.down&&!pl.gone&&!(pl.cube>0)&&!bd.down&&!bd.gone&&ally(pl,bd)&&Math.hypot(pl.p.x-bd.p.x,pl.p.z-bd.p.z)<=BARD.passive.radius;
// Buffs read by the rest of the game.
const bardBoost=pl=>pl.brBoostT>0?1+pl.brBoostK:1;
const bardSpd=pl=>(pl.brSpdT>0?1+pl.brSpdK:1)*(pl.brCalmT>0?1+pl.brCalmK:1);
const bardCut=pl=>pl.brRedT>0?pl.brRedK:0;
const bardVuln=e=>e.vulT>0?1+e.vulK:1;
// Speed kept by a slowed player once the drums' crowd control resistance is applied.
const bardResist=(pl,k)=>pl.brResT>0?1-(1-k)*(1-pl.brResK):k;
// Untouchable and off the ground: the Windblade's leap and the Bard's.
const airborne=pl=>!!(pl.wbj||pl.brj);
// Allies (the bard included) standing within r of a point.
const bardAllies=(x,z,r)=>PL.filter(pl=>!pl.down&&!pl.gone&&ally(pl,P)&&!(pl.cube>0)&&Math.hypot(pl.p.x-x,pl.p.z-z)<=r);

// --- Song auras ---
const songCfg=k=>k==SONG_HEAL?BARD.heal:BARD.dance;
const songDur=k=>(k==SONG_HEAL?BARD.heal.healDur:k==SONG_DANCE?BARD.dance.dur:BARD.war.flare)*TS;
// Is pl standing in the buffing aura of this bard? (Only positions and teams, so host and guests agree.)
const inSong=(pl,bd,k)=>!pl.down&&!pl.gone&&!(pl.cube>0)&&!bd.down&&!bd.gone&&ally(pl,bd)&&Math.hypot(pl.p.x-bd.p.x,pl.p.z-bd.p.z)<=songCfg(k).radius;
const songOn=(pl,bd,k)=>bd.brA==k&&bd.brAT>0&&inSong(pl,bd,k);
function songStart(k,power){P.brA=k;P.brAT=songDur(k);P.brAK=power}

// Passive, Musical Sonata: every skill that takes effect adds a stack for the bard itself, plus one per other unit it reaches.
function bardStack(n=1){if(P.w!=16||n<=0)return;const c=BARD.passive;P.brPS=Math.min(c.max,bardStacks(P)+n);P.brPT=c.dur*TS}

// --- Basic attack: thin sound wave, drum cone, big slowing wave ---
function bardAttack(){const c=BARD.combo;let step;
 if(P.brDance>0){P.brDance--;step=2}
 else{if(!(P.brT>0))P.brC=0;step=P.brC|0;P.brC=(step+1)%c.dm.length;P.brT=c.window*TS;if(step==2)P.atk+=c.cooldown*TS}
 if(step==1){const d=BARD.drum;V_('bardcone',P.p.x,P.p.z,P.g.rotation.y,d.arc,d.radius);SFX.bardcone();
  arcHit(d.arc,d.radius,atkDmg()*c.dm[1],.15,.8,null,true);return}
 const big=step==2,w=big?BARD.finale:BARD.wave;
 bardShot(big?28:27,w,atkDmg()*c.dm[step],{basic:true,pierce:big,src:'b',slow:big?w.slow:0,slowDur:big?w.slowDur:0});
 if(big)SFX.bardfinale();else SFX.bardwave()}

// --- Sound waves (kinds as in the snapshot: 27 thin, 28 big, 29 war song) ---
function bardWaveMesh(k,x,y,z){const g=new THREE.Group();
 const r=k==29?BARD.war.width/2:k==28?BARD.finale.width:BARD.wave.width,col=k==29?[BARDOR,BARDY,0xfff2c0]:k==28?[BARDO,BARDG,BARDO]:[0xfff2c0,BARDY,0xffffff];
 const mat=(c,op)=>memo('bwave'+c+'_'+op,()=>new THREE.MeshBasicMaterial({color:c,opacity:op,transparent:true,depthWrite:false}));
 col.forEach((c,i)=>{const m=mesh(geo('Torus',r*(1-i*.2),k==27?.05:.1,5,18,PI),0,0,0,-i*(k==27?.22:.34),mat(c,.9-i*.22));m.rotation.x=PI/2;m.scale.set(1,.6,1);g.add(m)});
 g.position.set(x,y,z);return g}
function bardShot(k,c,d,o){const a=P.g.rotation.y,vel=c.sp||c.vel,range=c.range||c.length,m=bardWaveMesh(k,P.p.x,1.2,P.p.z);m.rotation.y=a;S.add(m);
 BDW.push({m,k,v:V(Math.sin(a)*vel,0,Math.cos(a)*vel),life:range/vel,d,half:k==29?c.width/2:c.width,h:new Set(),ow:P,...o});
 V_('bardshot',pid(),a,k)}
function bardSlow(e,slow,dur){if(e.dead||e.t.crate)return;e.slowBdk=e.slowBd>0?Math.min(e.slowBdk,1-slow):1-slow;e.slowBd=Math.max(e.slowBd||0,dur*TS)}
function bardWaveHit(f,e){const p=e.g.position;V_('bardhit',p.x,p.z,f.k);
 if(f.basic){const crit=Math.random()<CHARACTER.crit;basicHurt(e,f.d*rnd(.9,1.1)*(crit?CHARACTER.critMult:1),crit)}
 else{if(!e.t.crate)bardStack();hurt(e,f.d,false)}
 if(f.slow)bardSlow(e,f.slow,f.slowDur)}
// Host/solo simulation of the waves.
function bardTick(dt){
 for(let i=BDW.length-1;i>=0;i--){const f=BDW[i];withPS(f.ow,f.src,()=>{const p=f.m.position,t=Math.min(dt,Math.max(0,f.life)),n=Math.max(1,Math.ceil(f.v.length()*t/.4));let done=false;
  for(let s=0;s<n&&!done;s++){p.addScaledVector(f.v,t/n);done=inPillar(p);
   for(const e of E){if(done&&!f.pierce)break;if(e.dead||f.h.has(e)||wlkDodged(e)||Math.hypot(p.x-e.g.position.x,p.z-e.g.position.z)>=f.half+e.cr)continue;
    f.h.add(e);if(e.tot&&f.basic)tmRun('b',null,()=>bardWaveHit(f,e));else bardWaveHit(f,e);if(!f.pierce)done=true}}
  f.life-=dt;if(done||f.life<=0){S.remove(f.m);BDW.splice(i,1)}})}}

// Musical Leap and the buffing songs recharge it: removes a share of the cooldown still left (true if there was any).
// cmx stays untouched so the skill icon shows the jump at once.
function bardLeapRecharge(){if(!(P.cd[2]>0))return false;P.cd[2]*=1-BARD.leap.songCdCut;return true}

// --- Skill 1: Magic Song. The first press arms the songs; the next skill key picks one. ---
function bardArm(){P.brSong=1;P.cd[0]=0;V_('bardarm',pid());pop(P.p,lk('float.choose_song'),'#ffd84a')}
function bardSong(i){if(paused||(state!='play'&&state!='rest'&&state!='shop')||P.down||P.chan||P.brj||P.cube>0)return;
 P.brSong=0;P.cd[0]=P.cmx[0]=CDM[0]*cdm(0);aimCur(.4);P.cast={k:i==0?'shout':'raise',t:.38,d:.38};V_('cast',pid(),16,i);
 tmRun('s0',null,()=>[bardWarSong,bardHealSong,bardDanceSong][i]());
 if(i!=0&&bardLeapRecharge())pop(P.p,lk('float.leap_recharged'),'#ffd84a')}
function bardWarSong(){const c=nv(BARD.war,0);SFX.bardwar();bardStack();
 // Only colours around the bard, and never over a buffing aura that is still playing.
 if(!(P.brAT>0&&P.brA!=SONG_WAR))songStart(SONG_WAR,0);
 bardShot(29,c,bardWarDmg(),{basic:false,pierce:true,src:'s0',slow:c.slow,slowDur:c.slowDur})}
function bardHealSong(){const c=nv(BARD.heal,0),{x,z}=P.p,sh=bardSongShield();
 songStart(SONG_HEAL,bardHealTot()/songDur(SONG_HEAL));
 V_('bardheal',x,z,c.radius);SFX.bardheal();
 for(const pl of bardAllies(x,z,c.radius)){
  if(pl.hp<pl.max*c.shieldBelow){pl.brSh=Math.max(pl.brSh||0,sh);pl.brShT=c.shieldDur*TS;pl.brShBy=P;tmShield(P,sh,'s0');pop(pl.p,lk('float.song_shield'),'#ffe88a')}
  bardStack();V_('bardbless',pid(pl),0)}}
function bardDanceSong(){const c=nv(BARD.dance,0),{x,z}=P.p;
 songStart(SONG_DANCE,bardDanceK());
 V_('barddance',x,z,c.radius);SFX.barddance();
 for(const pl of bardAllies(x,z,c.radius)){bardStack();V_('bardbless',pid(pl),1)}
 P.brDance=c.attacks;P.brDanceT=c.attackDur*TS}
// The playing bard heals whoever stands in the healing aura.
function bardAuraTick(dt){if(!(P.brAT>0))return;const t=Math.min(dt,P.brAT);
 if(P.brA==SONG_HEAL)for(const pl of PL)if(inSong(pl,P,SONG_HEAL))tmHeal(pl,P.brAK*t,'s0',P);
 P.brAT-=dt;if(P.brAT<=1e-6)P.brA=P.brAT=P.brAK=0}
// What the acting player gets from the auras it stands in: stepping out removes it at once.
function bardAuraRecv(){P.brSpdT=P.brSpdK=P.brHotT=P.brHotL=P.brMpK=0;
 for(const bd of PL){
  // Several bards do not add up: the strongest passive aura counts.
  if(bardStacks(bd)&&inSonata(P,bd))P.brMpK=Math.max(P.brMpK,bardStackMana(bardStacks(bd)));
  if(songOn(P,bd,SONG_DANCE)){P.brSpdK=Math.max(P.brSpdK,bd.brAK);P.brSpdT=Math.max(P.brSpdT,bd.brAT)}
  if(songOn(P,bd,SONG_HEAL)){P.brHotT=Math.max(P.brHotT,bd.brAT);P.brHotL+=bd.brAK*bd.brAT}}
 // The song shield is lost for good on leaving the aura (or when the bard stops that song).
 if(P.brShBy&&!(P.brSh>0&&songOn(P,P.brShBy,SONG_HEAL))){P.brSh=P.brShT=0;P.brShBy=null}}

// --- Skill 2: War Drums. A short channel (walking slowed) that cleanses and empowers the allies around the bard. ---
function bardDrums(){const c=nv(BARD.drums,1),dur=c.channel*TS;P.chan={k:'drums',t:dur,dur,beat:0};P.dest=null;pop(P.p,lk('float.channeling'),'#ff8ac8')}
// Removes stun, root, fear and slows (true if there was any), then every other harmful effect.
function bardCleanse(pl){const e=pl.pvpE;if(!e)return false;
 let had=clearHolds(e);if(e._st>0||e._fear>0||e._sil>0)had=true;e._st=e._dz=e._fear=e._sil=0;
 e.dots=[];e.pz=[];e.pa=0;e.tpa=null;e.cu=e.bdot=e.det=e.wbb=null;e.mal=null;e.alcD=0;e.starT=e.starN=e.vulT=0;
 return had}
function drumTick(dt){const ch=P.chan,c=nv(BARD.drums,1),e=P.pvpE;
 // A stun or a fear cuts the channel short.
 if(e&&(e._st>0||e._fear>0)){P.chan=null;P.cast=null;return}
 ch.t-=dt;ch.beat-=dt;P.cast={k:'shout',t:.2,d:.38};
 if(ch.beat<=0&&ch.t>0){ch.beat=ch.dur/4;V_('bardbeat',P.p.x,P.p.z,c.radius);SFX.barddrum()}
 if(ch.t>0)return;
 P.chan=null;P.cast=null;const{x,z}=P.p,L=bardAllies(x,z,c.radius);let removed=false;
 V_('barddrums',x,z,c.radius);SFX.bardroll();
 for(const pl of L){if(bardCleanse(pl))removed=true;
  pl.brBoostK=pl.brBoostT>0?Math.max(pl.brBoostK,c.boost):c.boost;pl.brBoostT=c.boostDur*TS;
  pl.brResK=c.resist;pl.brResT=c.resistDur*TS;bardStack();V_('bardbless',pid(pl),2)}
 // Nothing to break: the drums quicken everyone's step instead.
 if(!removed)for(const pl of L){pl.brCalmK=pl.brCalmT>0?Math.max(pl.brCalmK,c.calm):c.calm;pl.brCalmT=c.calmDur*TS}
 else pop(P.p,lk('float.cleansed'),'#ff8ac8')}

// --- Skill 3: Musical Leap to the ally under the cursor ---
function bardLeapTarget(){const c=nv(BARD.leap,2);let tg=null,bd=cursorAim()?c.pick:Infinity;
 for(const pl of PL){if(pl===P||pl.down||pl.gone||pl.cube>0||!ally(pl,P)||dist(pl.p,P.p)>c.range)continue;
  const q=cursorAim()?Math.hypot(pl.p.x-CUR.x,pl.p.z-CUR.z):dist(pl.p,P.p);if(q<bd){bd=q;tg=pl}}
 return tg}
// Closest ally the leap can reach (touch quick cast).
function bardLeapNear(){const c=nv(BARD.leap,2);return nearest(PL.filter(pl=>pl!==P&&!pl.down&&!pl.gone&&!(pl.cube>0)&&ally(pl,P)),P.p,pl=>pl.p,c.range)}
function bardLeap(){const c=nv(BARD.leap,2),tg=bardLeapTarget();if(!tg)return;
 // Takes off even if rooted, and leaves slows behind; every other effect stays on.
 if(P.pvpE)clearHolds(P.pvpE);
 // Leaping with a buffing song on: the song starts over and the leap recharges sooner.
 if(P.brAT>0&&(P.brA==SONG_HEAL||P.brA==SONG_DANCE)){P.brAT=songDur(P.brA);bardLeapRecharge();pop(P.p,lk('float.song_renewed'),'#ffd84a')}
 P.brj={tg,t:0,dur:c.air*TS,x0:P.p.x,z0:P.p.z,tx:tg.p.x,tz:tg.p.z};P.dest=null;P.dash=0;P.chan=null;
 V_('bardjump',P.p.x,P.p.z,pid(tg),c.radius,c.air)}
function bardLeapTick(dt){const j=P.brj,tg=j.tg;j.t+=dt;const u=Math.min(1,j.t/j.dur);
 // Follows the ally while it is still standing.
 if(!tg.down&&!tg.gone){j.tx=tg.p.x;j.tz=tg.p.z}
 const dx=j.tx-j.x0,dz=j.tz-j.z0,l=Math.hypot(dx,dz)||1,stop=Math.max(0,l-PCR*2),x=j.x0+dx/l*stop,z=j.z0+dz/l*stop;
 P.p.x=j.x0+(x-j.x0)*u;P.p.z=j.z0+(z-j.z0)*u;if(l>.1)P.g.rotation.y=Math.atan2(dx,dz);
 if(u<1)return;P.brj=null;bardLand(j)}
function bardLand(j){const c=nv(BARD.leap,2),tg=j.tg,x=j.tx,z=j.tz;solid(P.p,PCR);V_('bardland',x,z,c.radius);SFX.bardland();P.sw=.3;
 if(!tg.down&&!tg.gone){tg.brRedK=bardLeapRed();tg.brRedT=c.reductionDur*TS;tg.brPassT=c.passDur*TS;bardStack();V_('bardbless',pid(tg),3)}
 P.brPassT=c.passDur*TS;bardStack();
 for(const e of E){if(e.dead||e.t.crate||wlkDodged(e))continue;const p=e.g.position;if(Math.hypot(p.x-x,p.z-z)>c.radius+e.cr)continue;
  e.vulK=e.vulT>0?Math.max(e.vulK,c.vulnerable):c.vulnerable;e.vulT=c.vulnerableDur*TS;bardStack()}}

function bardSkill(i){if(i==0)bardArm();else if(i==1)bardDrums();else bardLeap()}

// --- Bots ---
// Casts as a support: picks the song by what is needed, drums when allies are controlled or a fight is on, leaps to an ally in trouble.
function bardBot(me,tg,td){const near=bardAllies(me.p.x,me.p.z,BARD.heal.radius),hurtNear=near.some(pl=>pl.hp<pl.max*.7),at=(q,i)=>{const c=CUR.clone();CUR.copy(q);skill(i);CUR.copy(c)};
 if(me.brSong){if(hurtNear)skill(1);else if(tg&&td<BARD.war.length-2)skill(0);else skill(2);return}
 const ready=i=>me.up[i]&&!(me.cd[i]>0)&&me.mp>=mcost(me.w,i,me.up[i]);
 if(ready(2)){const a=PL.find(pl=>pl!==me&&!pl.down&&!pl.gone&&ally(pl,me)&&pl.hp<pl.max*.55&&dist(pl.p,me.p)<=nv(BARD.leap,2,me).range&&dist(pl.p,me.p)>BARD.leap.radius);if(a){at(a.p,2);return}}
 if(ready(1)){const held=bardAllies(me.p.x,me.p.z,BARD.drums.radius).some(pl=>pl.pvpE&&(pl.pvpE._rt>0||pl.pvpE.slowBd>0||pl.pvpE.slow>0));if(held||tg&&td<9){skill(1);return}}
 if(ready(0)&&(hurtNear||tg&&td<BARD.war.length-2))skill(0)}

// --- Timers ---
// Per target, per frame (enemyStep / arenaTick).
function bardStatus(e,dt){if(e.slowBd>0)e.slowBd-=dt;if(e.vulT>0)e.vulT-=dt}
function bardEnd(pl){pl.brSong=pl.brC=pl.brT=pl.brPS=pl.brPT=pl.brDance=pl.brDanceT=0;pl.brSpdT=pl.brSpdK=pl.brBoostT=pl.brBoostK=pl.brResT=pl.brResK=pl.brCalmT=pl.brCalmK=0;
 pl.brRedT=pl.brRedK=pl.brMpK=pl.brPassT=pl.brSh=pl.brShT=pl.brHotT=pl.brHotL=pl.brVulD=pl.brVulK=pl.brA=pl.brAT=pl.brAK=0;pl.brShBy=null;pl.brj=null;if(pl.chan&&pl.chan.k=='drums')pl.chan=null}
// Per frame for the acting player (updPlayer): buffs received from any bard, and the bard's own timers and passive.
function bardPlayerTick(dt){
 // Mirrored on the player for its own buff list (guests have no arena proxy).
 const e=P.pvpE;P.brVulD=e&&e.vulT>0?e.vulT:0;P.brVulK=P.brVulD?e.vulK:0;
 for(const k of['brBoostT','brResT','brCalmT','brRedT','brPassT'])if(P[k]>0)P[k]=Math.max(0,P[k]-dt);
 if(P.brShT>0){P.brShT-=dt;if(P.brShT<=0)P.brSh=P.brShT=0}
 if(P.w==16)bardAuraTick(dt);
 bardAuraRecv();
 if(P.w!=16)return;
 if(P.brT>0){P.brT-=dt;if(P.brT<=0)P.brC=0}
 if(P.brDanceT>0){P.brDanceT-=dt;if(P.brDanceT<=0)P.brDance=0}
 if(P.brPT>0){P.brPT-=dt;if(P.brPT<=0)P.brPS=P.brPT=0;else{const h=P.brPS*bardStackRegen()*dt/TS;
  // Credited without healing numbers, like any passive regeneration.
  for(const pl of bardAllies(P.p.x,P.p.z,BARD.passive.radius)){const a=Math.min(pl.max,pl.hp+h)-pl.hp;if(a>0){pl.hp+=a;tmOf(P).heal.p+=a;tmOf(pl).healIn+=a}}}}}
function bardReset(){for(const f of BDW)S.remove(f.m);BDW.length=0;for(const v of BDV.values())bardDropFx(v);BDV.clear();for(const m of BDE.values())S.remove(m);BDE.clear()}

// --- Texts: every number comes from the same helpers and tables the code uses ---
const bardDecI=x=>String(+x.toFixed(2)).replace('.',I18N.dec);
// [name, description] of song i, at the level of skill 1.
function bardSongText(i){const sk=skillDmgMult();
 if(i==0){const c=nv(BARD.war,0);return[tl('skill.war_song'),tl('skill.bard_war_song_desc',[c.length,bardDecI(c.width),nr(bardWarDmg()),apTxt(c.ap*sk),nr(c.slow*100),rt(c.slowDur)])]}
 if(i==1){const c=nv(BARD.heal,0);return[tl('skill.healing_song'),tl('skill.bard_healing_song_desc',[c.radius,nr(bardHealTot()),apTxt(c.ap*sk*arHeal()),rt(c.healDur),nr(c.shieldBelow*100),nr(bardSongShield()),apTxt(c.apShield*sk*arHeal()),rt(c.shieldDur),nr(BARD.leap.songCdCut*100)])]}
 const c=nv(BARD.dance,0);return[tl('skill.movement_dance'),tl('skill.bard_dance_desc',[c.radius,nr(bardDanceK()*100),apPt(c.apSpeed),rt(c.dur),c.attacks,rt(c.attackDur),nr(BARD.leap.songCdCut*100)])]}
const bardSongList=()=>[0,1,2].map(i=>{const[n,d]=bardSongText(i);return'<b>'+(i+1)+' · '+n+':</b> '+d}).join('<br>');
// Tooltip of a skill key while a song is being chosen.
function bardSongTip(i){const[n,d]=bardSongText(i);return `<b class="tip-t">${n}</b>${d}<br><span class="tip-gap"></span>${tl('skill.bard_song_foot',[rt(CDM[0]*cdm(0)/TS),P.up[0],SK_MAX])}`}
function bardBasicText(){const c=BARD.combo,d=BARD.drum,f=BARD.finale;
 return tl('levelup.bard_combo',[nr(atkDmg()*c.dm[0]),BARD.wave.range,nr(atkDmg()*c.dm[1]),d.arc,d.radius,nr(atkDmg()*c.dm[2]),f.range,nr(f.slow*100),rt(f.slowDur),rt(c.window),rt(c.cooldown)])}

// Skill bar while a song is being chosen (HUD).
function bardHud(who){if(who.w!=16||!who.brSong)return;
 for(let i=0;i<3;i++){const el=$('s'+i);el.querySelector('u').style.height='0%';txt(el.querySelector('em'),tl('hud.free'));css(el,'opacity',1)}}

// --- Visuals (host and guests) ---
// What travels in the snapshot per player: leap progress (bits 0-6), passive stacks (low 3 bits in 7-9, fourth bit in 24), then one bit per state:
// song armed (10), dance speed (11), drum boost (12), cc resistance (13), damage reduction (14), walking through units (15), drumming (16),
// then the song aura (17-23).
const bardSnapStacks=st=>(st>>7&7)|(st>>24&1)<<3;
const bardStackBits=n=>128*(n&7)+16777216*(n>>3&1);
const bardSnap=pl=>(pl.brj?1+Math.floor(99*Math.min(1,pl.brj.t/pl.brj.dur)):0)+bardStackBits(Math.min(15,bardStacks(pl)))+(pl.brSong?1024:0)+(pl.brSpdT>0||pl.brCalmT>0?2048:0)+
 (pl.brBoostT>0?4096:0)+(pl.brResT>0?8192:0)+(pl.brRedT>0?16384:0)+(pl.brPassT>0?32768:0)+(pl.chan&&pl.chan.k=='drums'?65536:0)+
 // Song aura: kind (bits 17-18) and share of its duration left (bits 19-23).
 (pl.brAT>0?131072*pl.brA+524288*Math.ceil(31*Math.min(1,pl.brAT/songDur(pl.brA))):0);
// A floating musical note: head, stem and flag.
function bardNote(c){const g=new THREE.Group(),m=fx(c,.95,{depthWrite:false});
 const head=mesh(geo('Sphere',.13,8,6),0,0,0,0,m);head.scale.set(1.25,.9,.8);head.rotation.z=.4;
 const flag=mesh(geo('Box',.2,.07,.04),0,.19,.4,0,m);flag.rotation.z=-.6;
 g.add(head,mesh(geo('Box',.045,.46,.04),0,.12,.22,0,m),flag);return g}
// Passive aura, Musical Sonata: yellow and light blue, softer than the songs, with BARD_NOTES_PER_STACK notes per stack circling its edge.
const BARD_NOTES_PER_STACK=3;
function bardSonata(){const g=new THREE.Group(),r=BARD.passive.radius,parts=[];
 const add=(parent,geom,col,op,y)=>{const m=flat(geom,fx(col,op,{depthWrite:false}),0,y,0);m.userData.op=op;parts.push(m);parent.add(m);return m};
 const ring=(a,b,arc=PI*2,start=0)=>geo('Ring',a,b,64,1,start,arc);
 add(g,geo('Circle',r,64),BARDB,.09,0);
 add(g,ring(r-.1,r),BARDY,.75,.006);add(g,ring(r-.15,r-.1),BARDB,.6,.008);
 const spin=new THREE.Group();g.add(spin);
 for(let i=0;i<3;i++)add(spin,ring(r-.42,r-.39,PI*.4,i*PI*2/3),BARDB,.5,.014);
 const pulse=add(g,ring(.9,1),BARDY,.4,.01);
 const notes=[];for(let i=0;i<BARD.passive.max*BARD_NOTES_PER_STACK;i++){const n=bardNote(i%2?BARDB:BARDY);notes.push(n);g.add(n)}
 S.add(g);return{g,r,parts,spin,pulse,notes,age:0}}
// n = passive stacks of the bard (0 = no aura): it grows brighter and gains more notes with each one.
function bardSonataFx(v,pl,n,dt){if(!n){if(v.sonata){kill(v.sonata.g);v.sonata=null}return}
 const a=v.sonata||(v.sonata=bardSonata()),t=T/TS,k=.55+.45*Math.min(1,n/BARD.passive.max);a.age+=dt;const grow=Math.min(1,a.age/.22);
 a.g.position.set(pl.p.x,.11,pl.p.z);a.g.scale.set(grow,1,grow);
 for(const m of a.parts)m.material.opacity=m.userData.op*k;
 a.spin.rotation.y=-t*.9;
 const u=t*.6%1,s=a.r*(.15+.85*u);a.pulse.scale.set(s,s,1);a.pulse.material.opacity=a.pulse.userData.op*(1-u)*k;
 const shown=n*BARD_NOTES_PER_STACK;
 a.notes.forEach((m,i)=>{m.visible=i<shown;const q=-t*.7+i*PI*2/shown;
  m.position.set(Math.cos(q)*(a.r-.1),.55+.2*Math.sin(t*3+i*1.7),Math.sin(q)*(a.r-.1));m.rotation.y=-q+PI/2;m.scale.setScalar(1.1)});
 if(often(2+n,dt)){const q=rnd(0,PI*2),d=a.r*rnd(.4,1);glow(pl.p.x+Math.cos(q)*d,.2,pl.p.z+Math.sin(q)*d,Math.random()<.5?BARDY:BARDB,{vy:.8,size:.2,life:.6,alpha:.45})}}
// The passive aura is only shown to the bard and its allies.
const sonataSeen=bd=>!stlHidden(bd)&&(!ARENA.on||!LP||ally(bd,LP));
// Song aura (Sona style): the edge is the real reach of the buff; inside it the staff lines turn, notes circle
// and pulses travel from the bard to the edge. The war song only wraps the bard.
function bardAura(k){const g=new THREE.Group(),war=k==SONG_WAR,r=war?1.5:songCfg(k).radius,c=SONG_COL[k],c2=SONG_COL2[k],parts=[];
 const add=(parent,geom,col,op,y)=>{const m=flat(geom,fx(col,op,{depthWrite:false}),0,y,0);m.userData.op=op;parts.push(m);parent.add(m);return m};
 const ring=(a,b,arc=PI*2,start=0)=>geo('Ring',a,b,64,1,start,arc);
 add(g,geo('Circle',r,64),c,war?.1:.14,0);
 add(g,ring(r-.14,r),c,.95,.01);add(g,ring(r-.19,r-.14),0xffffff,.7,.012);
 const spin=new THREE.Group();g.add(spin);
 for(let i=0;i<3;i++)for(const[d,op]of[[.4,.55],[.55,.4]])add(spin,ring(r-d-.035,r-d,PI*.45,i*PI*2/3),c2,op,.02);
 const pulses=[0,1].map(()=>add(g,ring(.9,1),c2,.55,.015));
 const notes=[];for(let i=0;i<(war?4:7);i++){const n=bardNote(i%2?c2:c);n.userData.s=war?1.1:1.6;notes.push(n);g.add(n)}
 S.add(g);return{g,k,r,parts,spin,pulses,notes,age:0}}
// k = song kind (0 none), left = share of its duration still to play.
function bardAuraFx(v,pl,k,left,dt){let a=v.aura;
 if(a&&a.k!=k){kill(a.g);a=v.aura=null}
 if(!k)return;if(!a)a=v.aura=bardAura(k);
 const t=T/TS,fast=k==SONG_DANCE;a.age+=dt;const grow=Math.min(1,a.age/.22);
 // Blinks when the song is about to end.
 const blink=k!=SONG_WAR&&left*songDur(k)<.8*TS?.55+.45*Math.sin(t*22):1;
 a.g.position.set(pl.p.x,.13,pl.p.z);a.g.scale.set(grow,1,grow);
 for(const m of a.parts)m.material.opacity=m.userData.op*blink;
 a.spin.rotation.y=t*(fast?2.6:1.1);
 a.pulses.forEach((m,i)=>{const u=(t*(fast?1.5:.9)+i*.5)%1,s=a.r*(.15+.85*u);m.scale.set(s,s,1);m.material.opacity=m.userData.op*(1-u)*blink});
 a.notes.forEach((n,i)=>{const q=t*(fast?1.9:.8)+i*PI*2/a.notes.length;
  n.position.set(Math.cos(q)*(a.r-.12),.75+.35*Math.sin(t*(fast?8:3.5)+i*1.9),Math.sin(q)*(a.r-.12));n.rotation.y=-q+PI/2;n.scale.setScalar(n.userData.s*(.8+.2*blink))});
 if(k!=SONG_WAR&&often(22,dt)){const q=rnd(0,PI*2);glow(pl.p.x+Math.cos(q)*a.r,.15,pl.p.z+Math.sin(q)*a.r,SONG_COL[k],{vy:rnd(.8,1.8),size:.22,life:.5,alpha:.7})}}
// The mark on whoever is receiving a song: a ring of its colour (one per kind, nested) and a note overhead.
function bardMarks(v,pl,on,dt){const marks=v.marks||(v.marks={}),t=T/TS;
 for(const k of[SONG_HEAL,SONG_DANCE]){let m=marks[k];
  if(on&&on.has(k)){
   if(!m){m=marks[k]=new THREE.Group();const r=k==SONG_HEAL?1:1.22;m.add(flat(geo('Ring',r-.15,r,32),fx(SONG_COL[k],.95,{depthWrite:false}),0,0,0));
    const n=bardNote(SONG_COL[k]);n.name='note';m.add(n);S.add(m);decal('wave',pl.p.x,pl.p.z,1.5,SONG_COL[k],{from:.3,life:.35,follow:pl.p})}
   m.position.set(pl.p.x,.16,pl.p.z);const n=m.getObjectByName('note');n.position.set(k==SONG_HEAL?-.45:.45,2.9+.15*Math.sin(t*6+k),0);n.rotation.y=t*3;
   if(often(5,dt))glow(pl.p.x+rnd(-.5,.5),rnd(.2,1),pl.p.z+rnd(-.5,.5),SONG_COL[k],{vy:1.2,size:.24,life:.45})}
  else if(m){kill(m);delete marks[k];
   // Fading grey ring: the buff is gone.
   if(!pl.down&&!pl.gone&&!stlHidden(pl))decal('wave',pl.p.x,pl.p.z,1.7,0x8a8a8a,{from:.5,life:.45,alpha:.9})}}}
// Pink effects with sparkles on a player: a bright light around the feet inside the Movement Dance, a bubble around the head under the War Drums.
// make() builds the group the first time; returns it while on, and removes it when off.
function bardPinkFx(v,key,on,make){const all=v.halos||(v.halos={});let h=all[key];
 if(!on){if(h){kill(h);delete all[key]}return null}
 if(!h){h=all[key]=make();S.add(h)}
 return h}
const bardPinkMesh=(geom,map,op,extra)=>{const m=new THREE.Mesh(geom,tintMat(BARDPK,map,extra));m.userData.op=op;m.renderOrder=3;return m};
function bardFeetMesh(){const g=new THREE.Group(),add={blending:THREE.AdditiveBlending};
 for(const[tex,r,op,extra]of[[TEX.glow,1.75,1],[TEX.glow,1.2,.85,add],[TEX.wave,1.35,1],[TEX.wave,1.35,.7,add]]){const m=bardPinkMesh(geo('Plane',2,2),tex,op,extra);m.rotation.x=-PI/2;m.scale.set(r,r,1);g.add(m)}
 return g}
function bardFeetFx(v,pl,on,dt){const h=bardPinkFx(v,'feet',on,bardFeetMesh);if(!h)return;
 const t=T/TS,pulse=.85+.15*Math.sin(t*6),p=pl.p,y=p.y+.18,r=1.25;
 h.position.set(p.x,y,p.z);h.scale.set(.92+.08*pulse,1,.92+.08*pulse);
 for(const m of h.children)m.material.opacity=m.userData.op*pulse;
 for(let i=0;i<4;i++){const a=t*3.2+i*PI/2;glow(p.x+Math.cos(a)*r,y+.1,p.z+Math.sin(a)*r,BARDPK,{size:.48,life:.25,alpha:1})}
 if(often(34,dt)){const a=rnd(0,PI*2),d=r*rnd(.35,1.05);glow(p.x+Math.cos(a)*d,y+rnd(0,.2),p.z+Math.sin(a)*d,Math.random()<.8?BARDPK:0xffd8ee,{vy:rnd(.9,2),size:rnd(.24,.42),life:rnd(.4,.7),alpha:1})}}
// Bubble of radius 1: a see-through shell, an outline that always faces the camera and a small shine.
function bardBubbleMesh(){const g=new THREE.Group(),rim=new THREE.Group();
 g.add(bardPinkMesh(geo('Sphere',1,20,14),null,.2,{side:THREE.FrontSide}));
 const edge=bardPinkMesh(geo('Plane',2,2),TEX.wave,1);edge.scale.set(1.08,1.08,1);
 const shine=new THREE.Mesh(geo('Plane',2,2),tintMat(0xffffff,TEX.glow));shine.userData.op=.9;shine.renderOrder=4;shine.position.set(-.42,.45,.9);shine.scale.set(.24,.18,1);
 rim.add(edge,shine);rim.name='rim';g.add(rim);return g}
const _bardHead=new THREE.Vector3();
function bardBubbleFx(v,pl,on,dt){const h=bardPinkFx(v,'head',on,bardBubbleMesh);if(!h)return;
 const t=T/TS,r=.6*pl.g.scale.y,p=pl.g.userData.hd.getWorldPosition(_bardHead);
 h.position.copy(p);h.scale.setScalar(r*(1+.05*Math.sin(t*5)));
 h.getObjectByName('rim').quaternion.copy(cam.quaternion);
 h.traverse(m=>{if(m.isMesh)m.material.opacity=m.userData.op});
 for(let i=0;i<2;i++){const a=t*3.4+i*PI;glow(p.x+Math.cos(a)*r,p.y+Math.sin(t*2.3+i*PI)*r*.45,p.z+Math.sin(a)*r,BARDPK,{size:.3,life:.22})}
 if(often(11,dt)){const a=rnd(0,PI*2);glow(p.x+Math.cos(a)*r,p.y+rnd(-.5,.5)*r,p.z+Math.sin(a)*r,Math.random()<.7?BARDPK:0xffd8ee,{vy:rnd(.5,1.2),size:rnd(.18,.3),life:rnd(.35,.6)})}}
function bardDropFx(v){if(v.sonata)kill(v.sonata.g);if(v.aura)kill(v.aura.g);for(const m of[...Object.values(v.marks||{}),...Object.values(v.halos||{})])kill(m);v.sonata=v.aura=v.marks=v.halos=null}
const bardSt=pl=>NET.role=='guest'?pl.brSt|0:bardSnap(pl);
// Songs each player is receiving, worked out from the auras that travel in the snapshot.
function bardCovered(){const M=new Map();
 for(const bd of PL){const k=bardSt(bd)>>17&3;if(k!=SONG_HEAL&&k!=SONG_DANCE||stlHidden(bd))continue;
  for(const pl of PL)if(!stlHidden(pl)&&inSong(pl,bd,k)){let s=M.get(pl);if(!s)M.set(pl,s=new Set());s.add(k)}}
 return M}
function bardPlayerFx(pl,dt){let v=BDV.get(pl);if(!v){v={};BDV.set(pl,v)}
 const st=bardSt(pl),air=st&127,n=bardSnapStacks(st),p=pl.p,t=T/TS,alive=!pl.down&&!pl.gone,hidden=!alive||stlHidden(pl);
 bardSonataFx(v,pl,!hidden&&sonataSeen(pl)?n:0,dt);
 bardAuraFx(v,pl,hidden?0:st>>17&3,(st>>19&31)/31,dt);
 // Leap arc. The height is only visual (collisions and aiming use x and z).
 if(air&&alive){p.y=Math.sin(PI*(air-1)/99)*4;v.air=1;for(let i=0;i<2;i++)glow(p.x+rnd(-.4,.4),p.y+rnd(.2,1.4),p.z+rnd(-.4,.4),i?BARDY:BARDG,{size:rnd(.35,.7),life:.35,alpha:.6})}
 else if(v.air){v.air=0;p.y=0}
 if(hidden)return;
 // Song armed: the three song colours circle the bard.
 if(st&1024)[BARDOR,0x70ff90,BARDDN].forEach((c,k)=>{const a=t*4+k*PI*2/3;glow(p.x+Math.cos(a)*1.1,1.7+Math.sin(t*6+k)*.2,p.z+Math.sin(a)*1.1,c,{size:.45,life:.16})});
 if(st&65536&&often(20,dt))glow(p.x+rnd(-.8,.8),rnd(.4,1.8),p.z+rnd(-.8,.8),Math.random()<.5?BARDPK:BARDGR,{vy:1.4,size:.35,life:.4});
 if(st&2048&&often(8,dt))glow(p.x+rnd(-.5,.5),rnd(.1,.5),p.z+rnd(-.5,.5),BARDDN2,{vy:1,size:.22,life:.4});
 if(st&4096&&often(7,dt))glow(p.x+rnd(-.5,.5),rnd(.6,2.2),p.z+rnd(-.5,.5),BARDPK,{vy:1.1,size:.26,life:.45});
 if(st&8192&&often(5,dt)){const a=rnd(0,PI*2);glow(p.x+Math.cos(a)*.9,rnd(.3,1.6),p.z+Math.sin(a)*.9,BARDGR,{size:.24,life:.35})}
 if(st&16384){const a=t*2.4;for(let k=0;k<2;k++)glow(p.x+Math.cos(a+k*PI)*.95,1.1,p.z+Math.sin(a+k*PI)*.95,BARDY,{size:.36,life:.14,alpha:.8})}
 if(st&32768&&often(6,dt))glow(p.x+rnd(-.4,.4),rnd(.2,1.8),p.z+rnd(-.4,.4),BARDB,{size:.3,life:.3,alpha:.5})}
// Vulnerability marker over an enemy: a spinning orange ring overhead.
const BARDVUL=new THREE.Group();{const m=new THREE.Mesh(new THREE.TorusGeometry(.45,.07,5,20,PI*1.6),new THREE.MeshBasicMaterial({color:BARDOR,transparent:true,opacity:.95,depthWrite:false}));m.rotation.x=PI/2;m.position.y=3.1;
 const s=new THREE.Mesh(new THREE.OctahedronGeometry(.2,0),new THREE.MeshBasicMaterial({color:0xffd060}));s.position.y=3.1;BARDVUL.add(m,s)}
function bardFxTick(dtGame){const dt=dtGame/TS,t=T/TS,seen=new Set();
 for(const pl of PL)bardPlayerFx(pl,dt);
 const songs=bardCovered();
 for(const pl of PL)bardMarks(BDV.get(pl),pl,songs.get(pl),dt);
 for(const pl of PL){const v=BDV.get(pl),seenPl=!pl.down&&!pl.gone&&!stlHidden(pl),s=songs.get(pl);
  bardFeetFx(v,pl,seenPl&&!!s&&s.has(SONG_DANCE),dt);
  // Drum boost (bit 12) or crowd control resistance (bit 13).
  bardBubbleFx(v,pl,seenPl&&!!(bardSt(pl)&(4096|8192)),dt)}
 // Blue motes rise from whoever has its mana regeneration raised by a passive aura.
 for(const pl of PL)if(!stlHidden(pl)&&PL.some(bd=>bardSnapStacks(bardSt(bd))&&sonataSeen(bd)&&inSonata(pl,bd))&&often(5,dt))
  glow(pl.p.x+rnd(-.5,.5),rnd(.1,.8),pl.p.z+rnd(-.5,.5),BARDB,{vy:1.1,size:.22,life:.45,alpha:.7});
 for(const[pl,v]of BDV)if(!PL.includes(pl)){bardDropFx(v);BDV.delete(pl)}
 const mark=(key,p)=>{let m=BDE.get(key);if(!m){m=BARDVUL.clone();S.add(m);BDE.set(key,m)}seen.add(key);m.position.set(p.x,0,p.z);m.rotation.y=t*5};
 const guest=NET.role=='guest';
 for(const pl of PL){if(pl.down||pl.gone||stlHidden(pl))continue;const code=guest?(pl.wlkE|0)<<10:pl.pvpE?enemyBits(pl.pvpE):0;if(code&BARD_VUL_BIT)mark(pl,pl.p)}
 for(const e of E)if(!e.dead&&!e.pvp&&e.g.visible){const code=guest?e.vst|0:enemyBits(e);if(code&BARD_VUL_BIT)mark(e,e.g.position)}
 for(const[key,m]of BDE)if(!seen.has(key)){S.remove(m);BDE.delete(key)}
 // Waves in flight leave a trail of notes.
 for(const[k,m]of liveShots()){if(k<27||k>29)continue;const p=m.position,half=k==29?BARD.war.width/2:k==28?BARD.finale.width:BARD.wave.width,a=m.rotation.y;
  for(let i=0;i<(k==27?1:3);i++){const s=rnd(-1,1)*half;glow(p.x+Math.cos(a)*s,p.y+rnd(-.25,.25),p.z-Math.sin(a)*s,k==29?(i%2?BARDY:BARDOR):k==28?(i%2?BARDG:BARDO):BARDY,{size:k==27?.25:.42,life:.2,alpha:.65})}}}
// Little notes thrown into the air.
function bardNotes(x,z,r,c,n){for(let i=0;i<n;i++){const a=rnd(0,PI*2),d=r*Math.sqrt(Math.random());glow(x+Math.cos(a)*d,rnd(.3,1.2),z+Math.sin(a)*d,i%2?c:0xffffff,{vy:rnd(1.4,3),size:rnd(.18,.36),life:rnd(.4,.8)})}}
function bardWaves(x,z,r,a,b){decal('wave',x,z,r,a,{from:.15,life:.45,alpha:.8});decal('wave',x,z,r*.75,b,{from:.1,life:.6,alpha:.65})}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX,{
 bardshot(i,a,k){onPl(i,p=>{crescent(p,a,k==29?170:110,k==29?2.6:k==28?2:1.4,k==28?BARDG:k==29?BARDOR:BARDY,{y:1.2,life:.24});if(k>27)crescent(p,a,90,1.5,k==28?BARDO:BARDY,{y:.9,life:.32,dir:-1})})},
 bardhit(x,z,k){glow(x,1.2,z,k==29?BARDOR:BARDY,{size:k==27?.9:1.5,life:.16});bardNotes(x,z,.5,k==28?BARDG:BARDY,k==27?4:9)},
 bardcone(x,z,a,arc,r){const p=V(x,0,z);crescent(p,a,arc,r,BARDOR,{y:.9,life:.3});crescent(p,a,arc,r*.7,BARDGR,{y:.6,life:.36,dir:-1});
  for(let i=0;i<14;i++){const q=a+rnd(-arc,arc)*PI/360,v=rnd(6,13);streak(x+Math.sin(q),rnd(.4,1.3),z+Math.cos(q),i%2?BARDOR:0xfff2c0,Math.sin(q)*v,rnd(0,2),Math.cos(q)*v,{life:.24})}
  puff(x+Math.sin(a)*r*.6,z+Math.cos(a)*r*.6,1.2,0xc8b890,6);quake(x,z,.12)},
 bardarm(i){onPl(i,p=>{decal('rune',p.x,p.z,1.8,BARDY,{life:.6,spin:7,follow:p,from:.3});bardNotes(p.x,p.z,1,BARDB,14)})},
 bardheal(x,z,r){bardWaves(x,z,r,0x70ff90,BARDY);bardNotes(x,z,r,0x90ffb0,28)},
 barddance(x,z,r){bardWaves(x,z,r,BARDDN,BARDDN2);decal('rune',x,z,r,BARDDN,{life:.8,spin:8,alpha:.6});bardNotes(x,z,r,BARDDN2,28)},
 bardbeat(x,z,r){bardWaves(x,z,r,BARDGR,BARDPK);quake(x,z,.1)},
 barddrums(x,z,r){bardWaves(x,z,r*1.2,BARDPK,BARDGR);shockFx(x,z,r,BARDPK);bardNotes(x,z,r,BARDPK,24);quake(x,z,.22)},
 // A buff landing on a player: 0 healing song, 1 dance, 2 drums, 3 leap.
 bardbless(i,k){onPl(i,p=>{const c=[0x70ff90,BARDDN,BARDPK,BARDY][k];pillar(p.x,p.z,c,{r:.8,h:3.5,life:.45,follow:p,alpha:.55});if(k==2)decal('wave',p.x,p.z,1.8,BARDGR,{from:.2,life:.5,follow:p});bardNotes(p.x,p.z,.7,c,8)})},
 // Take-off, plus the landing warning around the ally that everyone can see for the whole flight.
 bardjump(x0,z0,i,r,dur){puff(x0,z0,1,0xc8b890,12);bardNotes(x0,z0,.8,BARDY,10);
  onPl(i,p=>{vobj(marker(p.x,p.z,r,.16,BARDOR,.95,.16),dur,q=>q.m.position.set(p.x,.1,p.z));decal('rune',p.x,p.z,r,BARDY,{life:dur,spin:5,from:1,alpha:.65,follow:p})})},
 bardland(x,z,r){explosion(x,z,r,0xc87a18,0xffe88a);bardWaves(x,z,r*1.1,BARDOR,BARDG);bardNotes(x,z,r,BARDY,30);quake(x,z,.3)}});
classHooks({end:bardEnd,tick:bardTick,playerTick:bardPlayerTick,reset:bardReset});
defClass(16,{skill:bardSkill,pose:['raise','shout',0],early:i=>{if(P.brSong&&!silenced(P)){bardSong(i);return true}},guard:i=>{if(i==2&&!bardLeapTarget()){if(P===LP)pop(P.p,lk('float.no_ally_target'),'#ffd84a');return true}}});
defDamage({out:A=>bardBoost(A),objects:true,in:()=>1-bardCut(P)});
defDamage({out:(A,e)=>bardVuln(e)});
defSpeed(pl=>bardSpd(pl)*(pl.chan&&pl.chan.k=='drums'?BARD.drums.vel:1));
defShield(numShield('brSh',{order:3,color:'#ffe88a'}));
defStatus({fields:{slowBd:0,slowBdk:1,vulT:0,vulK:0},holds:['slowBd'],tick:bardStatus,slow:e=>e.slowBd>0?e.slowBdk:null});
defClass(16,{attack:bardAttack});
defAttackSpeed(()=>bardBoost(P));
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(16,{tips:({BARD})=>[
[tl('skill.magic_song'),tl('skill.bard_song_desc',[bardSongList()])],
[tl('skill.war_drums'),tl('skill.bard_drums_desc',[rt(BARD.drums.channel),nr(BARD.drums.vel*100),BARD.drums.radius,nr(BARD.drums.boost*100),rt(BARD.drums.boostDur),nr(BARD.drums.resist*100),rt(BARD.drums.resistDur),nr(BARD.drums.calm*100),rt(BARD.drums.calmDur)])],
[tl('skill.musical_leap'),tl('skill.bard_leap_desc',[BARD.leap.range,rt(BARD.leap.air),nr(bardLeapRed(BARD.leap)*100),apPt(BARD.leap.apReduction),rt(BARD.leap.reductionDur),rt(BARD.leap.passDur),BARD.leap.radius,nr(BARD.leap.vulnerable*100),rt(BARD.leap.vulnerableDur),nr(BARD.leap.songCdCut*100)])]]});
defClass(16,{basicTip:()=>bardBasicText()});
defClass(16,{weaponName:'levelup.bard_guitar'});

// Aim preview. While the songs are armed the war song is a free line; otherwise the leap previews the ally it would pick.
function bardAimSpec(skillIndex) {
  if (LP.brSong) {
    if (skillIndex !== 0) {
      return null;
    }
    return { line: BARD.war.length, wide: BARD.war.width, free: 1, c: 0xff8a2a };
  }
  if (skillIndex === 2) {
    return { ally: 1, r: BARD.leap.radius, tg: bardLeapTarget, near: bardLeapNear, c: 0xff8a2a };
  }
  return null;
}

// While choosing a song the three keys show the songs (and cost nothing); returns their label keys, or null for the normal keys.
function bardAlternateKit(player) {
  return player.brSong ? SONG_KEYS : null;
}

// Tooltip of a skill key while choosing a song; returns null for the normal tooltip.
function bardAlternateTip(skillIndex) {
  return P.brSong ? bardSongTip(skillIndex) : null;
}

defClass(16, {
  mesh: 21,
  // The guitar hangs across the body from a mount group; the figure keeps it as userData.guitar.
  mount: guitarMount,
  mountKey: 'guitar',
  aim: bardAimSpec,
  altKit: bardAlternateKit,
  tipAlt: bardAlternateTip,
  bot: bardBot,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(16,{passive:{ic:'🎼',n:tl('passive.musical_sonata'),d:()=>{const c=BARD.passive,k=arHeal();return tl('passive.every_unit_hit_by_your_skills',[c.max,c.dur,dec(c.regen*k),dec(c.apRegen*100*k),dec(bardStackRegen(P)),dec(c.radius),dec(bardStacks(P)*bardStackRegen(P)),nr(bardStackMana(1)*100),nr(bardStackMana(c.max)*100),nr(bardStackMana(bardStacks(P))*100)])},st:p=>bardStacks(p)?{v:'×'+bardStacks(p),f:p.brPT/(BARD.passive.dur*TS)}:null}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(36,(L,s,f1)=>{
 {const d=nv(BARD.drums,1);
 if(P.brSpdT>0)L.push({id:'brsp',ic:'💃',n:tl('skill.movement_dance'),v:'+'+nr(P.brSpdK*100)+'%',t:P.brSpdT,T:BARD.dance.dur*TS,c:'#b09cff',tip:tl('buff.bard_dance',[nr(P.brSpdK*100),s(P.brSpdT)])});
 if(P.brDance>0)L.push({id:'brat',ic:'🎸',n:tl('buff.bard_finales_name'),v:'×'+P.brDance,t:P.brDanceT,T:BARD.dance.attackDur*TS,c:'#d8a010',tip:tl('buff.bard_finales',[P.brDance,s(P.brDanceT)])});
 if(P.brBoostT>0)L.push({id:'brbo',ic:'🥁',n:tl('buff.bard_boost_name'),v:'+'+nr(P.brBoostK*100)+'%',t:P.brBoostT,T:d.boostDur*TS,c:'#ff8ac8',tip:tl('buff.bard_boost',[nr(P.brBoostK*100),s(P.brBoostT)])});
 if(P.brResT>0)L.push({id:'brre',ic:'🛡️',n:tl('buff.bard_resist_name'),v:nr(P.brResK*100)+'%',t:P.brResT,T:d.resistDur*TS,c:'#b8bcc4',tip:tl('buff.bard_resist',[nr(P.brResK*100),s(P.brResT)])});
 if(P.brCalmT>0)L.push({id:'brca',ic:'👟',n:tl('buff.bard_march_name'),v:'+'+nr(P.brCalmK*100)+'%',t:P.brCalmT,T:d.calmDur*TS,c:'#9cffb0',tip:tl('buff.bard_march',[nr(P.brCalmK*100),s(P.brCalmT)])});
 if(P.brRedT>0)L.push({id:'brrd',ic:'🎵',n:tl('buff.bard_guard_name'),v:'−'+nr(P.brRedK*100)+'%',t:P.brRedT,T:BARD.leap.reductionDur*TS,c:'#ffd84a',tip:tl('buff.bard_guard',[nr(P.brRedK*100),s(P.brRedT)])});
 if(P.brPassT>0)L.push({id:'brpa',ic:'🌫️',n:tl('buff.bard_pass_name'),v:'',t:P.brPassT,T:BARD.leap.passDur*TS,c:'#8fdcff',tip:tl('buff.bard_pass',[s(P.brPassT)])});
 if(P.brMpK>0)L.push({id:'brmp',ic:'🎼',n:tl('passive.musical_sonata'),v:'+'+nr(P.brMpK*100)+'%',t:null,c:'#8fdcff',tip:tl('buff.bard_sonata',[nr(P.brMpK*100)])});
 if(P.brHotT>0)L.push({id:'brho',ic:'🎶',n:tl('skill.healing_song'),v:'+'+nr(P.brHotL),t:P.brHotT,T:BARD.heal.healDur*TS,c:'#70ff90',tip:tl('buff.bard_healing',[nr(P.brHotL),s(P.brHotT)])});
 if(P.brSh>0)L.push({id:'brsh',ic:'🛡',n:tl('buff.bard_shield_name'),v:''+nr(P.brSh),t:P.brShT,T:BARD.heal.shieldDur*TS,c:'#ffe88a',tip:tl('buff.bard_shield',[nr(P.brSh),s(P.brShT)])});
 if(P.brVulD>0)L.push({id:'brvu',ic:'🎯',n:tl('buff.bard_exposed_name'),v:'+'+nr(P.brVulK*100)+'%',t:P.brVulD,T:BARD.leap.vulnerableDur*TS,c:'#ff7060',tip:tl('buff.bard_exposed',[nr(P.brVulK*100),s(P.brVulD)])})}});
