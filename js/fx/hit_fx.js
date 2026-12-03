// Impact feel for basic attacks (and, in the arena, ability hits on rivals): target squash, directional sparks, attacker-only impact sound, swing hold and camera nudge.
// Visual and audio only: it never touches damage, timers or movement. The weight goes to whoever lands the hit; a player who
// receives one gets nothing new on their own screen, so it can't read as a stun.
// Times are in real milliseconds, volumes and scales are tunables.
const HIT_FX={
 squash:{ms:130,normal:.1,crit:.18},
 sparks:{normal:5,crit:9,kill:12,pvp:3},
 // Swing hold: freezes the attacker's pose at the contact point of a melee swing. at/shieldAt are P.sw values.
 hold:{normal:50,heavy:80,at:.12,shieldAt:.07},
 // Camera nudge along the hit direction, only for your own hits: crits and kills everywhere, plain hits only in the arena.
 // skillGap: minimum time between nudges from ability hits, so multi-hit abilities don't keep the camera moving.
 kick:{ms:110,pvp:.07,crit:.12,kill:.16,skillGap:200},
 // Arena: reaction of the rival you hit (drawn on your screen only) and extra volume for your impact sound.
 pvp:{squash:{normal:.13,crit:.22},flashMs:110,volume:1.3},
 // Hits landing closer than this (area and piercing attacks) share one sound.
 soundGap:50,
 color:0xffe6b0,critColor:0xffc030};
// hurt() tells a basic attack apart through this mark: 0 other damage, 1 ranged basic, 2 melee basic.
let HIT_KIND=0;
function basicHurt(e,d,crit,melee){HIT_KIND=melee?2:1;try{hurt(e,d,crit)}finally{HIT_KIND=0}}
const HIT_CRIT=1,HIT_KILL=2,HIT_MELEE=4,HIT_SKILL=8;
// Ground zones tick for as long as they last: their damage gives no ability impact.
let HIT_QUIET=false;
function quietHit(fn){const o=HIT_QUIET;HIT_QUIET=true;try{fn()}finally{HIT_QUIET=o}}
// A direct hit from one of the acting player's abilities (not a minion, item or ground zone).
const isSkillHit=()=>!HIT_QUIET&&!SKHIT&&/^s\d/.test(TSRC||'');
// Host side: plays the impact here and sends it to guests. kind: 0 ability, 1 ranged basic, 2 melee basic. target is a monster, or an arena proxy (player, totem, skeleton).
function hitFx(target,kind,crit,kill){
 // body: what flashes and squashes (a monster, or a skeleton's view); arena players and totems have none.
 const body=target.skel?target.skel.g.userData.view:target.pvp||target.tot?null:target,p=target.pl?target.pl.p:target.tot?target.tot:target.g.position;
 const dx=p.x-P.p.x,dz=p.z-P.p.z,l=Math.hypot(dx,dz)||1,flags=(crit?HIT_CRIT:0)|(kill?HIT_KILL:0)|(kind==2?HIT_MELEE:0)|(kind==0?HIT_SKILL:0);
 const a=[body?body.id:0,r2(p.x),r2(p.z),r2(dx/l),r2(dz/l),flags,PL.indexOf(P),target.pl?PL.indexOf(target.pl):-1];
 playHit(body,...a.slice(1));emit('hit',a)}
// Shared by host and guests. monster is null for arena players, totems and bodies a guest doesn't know yet.
function playHit(monster,x,z,dx,dz,flags,attacker,victim){
 const crit=!!(flags&HIT_CRIT),kill=!!(flags&HIT_KILL),melee=!!(flags&HIT_MELEE),skill=!!(flags&HIT_SKILL),pl=PL[attacker],mine=!!pl&&pl===LP,pvp=victim>=0;
 hitSparks(x,z,dx,dz,crit,kill,pvp&&!mine);
 if(monster){monster.fl=.1;if(!kill)hitSquashStart(monster,crit)}
 if(pl&&melee)pl.hs={ms:crit||kill?HIT_FX.hold.heavy:HIT_FX.hold.normal,at:pl.w==5?HIT_FX.hold.shieldAt:HIT_FX.hold.at,until:0};
 if(mine&&pvp&&PL[victim])hitRival(PL[victim],crit,kill);
 if(mine){hitSound(melee,crit,kill,pvp?HIT_FX.pvp.volume:1);hitNudge(dx,dz,kill?HIT_FX.kick.kill:crit?HIT_FX.kick.crit:pvp?HIT_FX.kick.pvp:0,skill&&!kill)}
 // Other players' hits keep the plain blip. Arena hits on players stay silent for everyone but the attacker.
 else if(!pvp)localOnly(()=>SFX.hit())}
// faint: an arena hit between two other players, or the one you receive.
function hitSparks(x,z,dx,dz,crit,kill,faint){const n=faint?HIT_FX.sparks.pvp:kill?HIT_FX.sparks.kill:crit?HIT_FX.sparks.crit:HIT_FX.sparks.normal,c=crit?HIT_FX.critColor:HIT_FX.color,a=Math.atan2(dx,dz),big=crit||kill;
 for(let i=0;i<n;i++){const q=a+rnd(-.6,.6),v=rnd(6,big?15:11);streak(x,rnd(.8,1.4),z,c,Math.sin(q)*v,rnd(.5,4),Math.cos(q)*v,{life:rnd(.14,big?.32:.24),w:big?.075:.055,len:.05})}
 glow(x-dx*.3,1.15,z-dz*.3,c,{size:faint?.7:big?1.4:.85,life:big?.14:.09,alpha:.65})}
// --- Impact sound ---
let hitSndT=0,hitSndRank=0;
function hitSound(melee,crit,kill,v=1){if(!AC||mute)return;const now=performance.now(),rank=kill?2:crit?1:0;
 if(now-hitSndT<HIT_FX.soundGap&&rank<=hitSndRank)return;hitSndT=now;hitSndRank=rank;const k=rnd(.9,1.1);
 if(melee){sTone(0,150*k,55,.09,'sine',.24*v,.002);sNoise(0,.05,2400*k,700,.13*v,'bandpass',1.2)}
 else{sTone(0,215*k,90,.06,'sine',.14*v,.002);sNoise(0,.035,3600*k,1500,.09*v,'bandpass',2)}
 if(crit)sTone(0,1300*k,720,.09,'triangle',.08*v,.002);
 if(kill){sTone(.015,95*k,36,.16,'sine',.26*v,.003);sNoise(0,.12,900,120,.13*v,'lowpass')}}
// --- Target squash ---
function hitSquashStart(e,crit,amp=HIT_FX.squash){if(!e.baseScale)e.baseScale=e.g.scale.clone();
 e.sq={t:performance.now(),a:(crit?amp.crit:amp.normal)/Math.sqrt(Math.max(1,e.t.s))}}
// Per monster, per frame (host enemyStep and guest gUpd).
function hitSquash(e){const q=e.sq;if(!q)return;const k=(performance.now()-q.t)/HIT_FX.squash.ms;
 if(k>=1){hitReset(e);return}
 const a=q.a*Math.cos(k*PI*1.5)*(1-k),b=e.baseScale;e.g.scale.set(b.x*(1+a),b.y*(1-1.2*a),b.z*(1+a))}
function hitReset(e){if(e.sq){e.sq=null;e.g.scale.copy(e.baseScale)}}
// --- Rival reaction (arena) ---
// Only the attacker's screen calls this. Like fearTint, it swaps materials just while the frame is drawn
// (hitTint before the render, hitUntint after), so it stacks with stealth, trance, fear, etc.
function hitRival(pl,crit,kill){let v=pl.hitView;if(!v||v.g!==pl.g)v=pl.hitView={g:pl.g,t:{s:1}};
 v.flashEnd=performance.now()+HIT_FX.pvp.flashMs;if(!kill)hitSquashStart(v,crit,HIT_FX.pvp.squash)}
const HITM=new WeakMap(),HITSW=[],HITE=new THREE.Color();
function hitMat(src){let r=HITM.get(src);
 if(!r){r=src.clone();r.userData={};r.onBeforeCompile=src.onBeforeCompile;r.customProgramCacheKey=src.customProgramCacheKey;HITM.set(src,r);src.addEventListener('dispose',()=>r.dispose())}
 r.color.copy(src.color);r.emissive.copy(src.emissive).add(HITE.setHex(HIT_FLASH));r.opacity=src.opacity;return r}
function hitTint(){for(const pl of PL){const v=pl.hitView;if(!v)continue;if(pl.down)hitReset(v);else hitSquash(v);
  if(performance.now()<v.flashEnd)v.g.traverse(m=>{if(!m.isMesh||m===v.g.userData.sel||m.material===SHADOW_MAT||!m.material.emissive)return;HITSW.push(m,m.material);m.material=hitMat(m.material)})}}
function hitUntint(){for(let i=0;i<HITSW.length;i+=2)HITSW[i].material=HITSW[i+1];HITSW.length=0}
// --- Swing hold ---
// Swing value to pose a player with. Only the pose is frozen: pl.sw itself keeps running (it also drives movement speed).
// Taking a hit, dashing or casting drops the hold at once.
function poseSwing(pl,sw){const h=pl.hs;if(!h)return sw;
 if(!(sw>0)||pl.hit>0||pl.dash>0||pl.cast){pl.hs=null;return sw}
 if(!h.until){if(sw>h.at)return sw;h.held=sw;h.until=performance.now()+h.ms;return sw}
 // A newer swing (higher value) takes over.
 if(performance.now()<h.until&&sw<=h.held+.01)return h.held;
 pl.hs=null;return sw}
// --- Camera nudge ---
let HIT_KICK=null,hitSkillKickT=0;
function hitNudge(x,z,a,skill){if(!a)return;const now=performance.now();
 if(skill){if(now-hitSkillKickT<HIT_FX.kick.skillGap)return;hitSkillKickT=now}
 // A weaker hit doesn't cut a stronger nudge short.
 if(HIT_KICK&&now-HIT_KICK.t<HIT_FX.kick.ms&&HIT_KICK.a>a)return;HIT_KICK={t:now,x,z,a}}
function hitKick(){const q=HIT_KICK;if(!q)return;const k=(performance.now()-q.t)/HIT_FX.kick.ms;
 if(k>=1){HIT_KICK=null;return}
 const a=q.a*Math.sin(PI*Math.min(1,k*1.6+.2))*(1-k);cam.position.x+=q.x*a;cam.position.z+=q.z*a}
