// Totem models and behavior.
const TOTEM_MODEL=[];
// Model and hitbox sizes come from TOTEMS.size (balance_orcs.js).
function totemModel(k){if(TOTEM_MODEL[k])return TOTEM_MODEL[k];
 const g=new THREE.Group(),shape=new THREE.Group(),body=new THREE.Group(),top=new THREE.Group(),add=(...m)=>body.add(...m),tilt=(m,x,y,z)=>shp(m,null,[x,y,z]);
 top.name='top';top.userData.bone=1;body.rotation.y=PI/4;shape.scale.set(TOTEMS.size.width,TOTEMS.size.height,TOTEMS.size.width);shape.add(body,top);g.add(shape);
 if(k==0){
  for(let j=0;j<6;j++){const a=j*PI/3;add(I(.2,j%2?0x4a3a34:0x2e2420,Math.cos(a)*.55,.1,Math.sin(a)*.55))}
  add(TC(.3,.4,1.3,0x4a2418,0,.65,0,6),TC(.43,.43,.12,0x2a2a30,0,.28,0,6),TC(.37,.37,.12,0x2a2a30,0,1.02,0,6),
   B(.62,.5,.16,0x8a2e14,0,.68,.31),B(.7,.1,.22,0x3a140c,0,.9,.34),
   mesh(geo('Box',.15,.09,.05),0,-.15,.77,.41,MB(0xffe060)),mesh(geo('Box',.15,.09,.05),0,.15,.77,.41,MB(0xffe060)),
   mesh(geo('Box',.34,.12,.05),0,0,.55,.41,MB(0xff7a20)),B(.06,.12,.07,0x3a140c,-.07,.55,.42),B(.06,.12,.07,0x3a140c,.07,.55,.42),
   TC(.56,.3,.34,0x3a3a42,0,1.42,0,8),TC(.6,.6,.07,0x6a5a48,0,1.6,0,8));
  for(const s of[-1,1])add(tilt(CN(.12,.55,5,0xd8c8a0,s*.5,1.12,0),0,0,-s*.9));
  top.add(CN(.34,.85,6,0,0,2.02,0,MB(0xff5a10)),CN(.2,.62,5,0,.1,1.96,.12,MB(0xffa020)),CN(.18,.5,5,0,-.18,1.88,-.08,MB(0xff8010)),CN(.12,.42,5,0,0,1.9,.2,MB(0xffe870)))}
 else if(k==1){
  add(TC(.52,.62,.18,0x7a8a6a,0,.09,0,10),TC(.22,.3,1.35,0xc89a5a,0,.8,0,8),TC(.34,.34,.1,0x40e0c0,0,.42,0,8),
   TC(.4,.2,.22,0xe0c080,0,1.55,0,8),B(.34,.34,.1,0xe8cc90,0,1.05,.24),B(.07,.04,.03,0x1a5a2a,-.08,1.1,.3),B(.07,.04,.03,0x1a5a2a,.08,1.1,.3),B(.14,.03,.03,0x7a4a2a,0,.97,.3));
  for(let j=0;j<14;j++){const a=j*1.15,y=.2+j*.095,r=.31-j*.004;add(SP(.075,0x3a8a30,Math.cos(a)*r,y,Math.sin(a)*r));
   if(j%2)add(SP(.15,j%4==1?0x58c040:0x8ae050,Math.cos(a)*(r+.08),y,Math.sin(a)*(r+.08),[1,.35,.7],[.3,-a,.5]))}
  for(const s of[-1,1])for(let j=0;j<3;j++)add(tilt(B(.55-j*.1,.13,.08,[0x40b0a0,0xe8d8a0,0x58c040][j],s*(.45-j*.03),1.34-j*.16,0),0,0,s*(.5-j*.12)));
  const orb=M(0x9affb0,0x30b050),cross=MB(0xffffff);
  top.add(mesh(geo('Sphere',.27,10,8),0,0,2.05,0,orb),mesh(geo('Box',.34,.11,.11),0,0,2.6,0,cross),mesh(geo('Box',.11,.34,.11),0,0,2.6,0,cross),mesh(geo('Box',.11,.11,.34),0,0,2.6,0,cross));
  for(let j=0;j<4;j++){const a=j*PI/2;top.add(mesh(geo('Icosahedron',.08,0),0,Math.cos(a)*.55,1.95+(j%2)*.2,Math.sin(a)*.55,orb))}}
 else{
  for(let j=0;j<5;j++){const a=j*PI*2/5+.3;add(tilt(CN(.17,.55,4,0x8a8e96,Math.cos(a)*.7,.22,Math.sin(a)*.7),Math.sin(a)*.5,0,-Math.cos(a)*.5))}
  add(shp(I(.58,0x6a6e76,0,.34,0),[1.1,.75,1.05],[0,.4,0]),shp(I(.45,0x8a8e98,0,.86,0),[1.05,.85,1],[.2,1.1,0]),shp(I(.36,0x72767e,0,1.3,0),[1.15,.8,1.05],[0,.2,.15]),
   B(.5,.11,.2,0x45484e,0,1.02,.4),B(.34,.09,.1,0x45484e,0,.7,.45),
   mesh(geo('Box',.11,.07,.05),0,-.13,.92,.47,MB(0xbfefff)),mesh(geo('Box',.11,.07,.05),0,.13,.92,.47,MB(0xbfefff)));
  for(let j=0;j<4;j++){const claw=new THREE.Group();claw.rotation.y=j*PI/2+PI/4;
   claw.add(tilt(TC(.11,.16,.55,0xa8a8a0,.44,1.5,0,5),0,0,-.45),tilt(CN(.11,.6,5,0xe8e0c8,.43,1.98,0),0,0,.5));add(claw)}
  top.add(shp(mesh(geo('Icosahedron',.24,0),0,0,1.92,0,M(0xcfe8ff,0x507090)),[.8,1.5,.8]))}
 // Tribal dressing common to all totems: bone spikes around the base, two trophy skulls, hanging rags and dark rubble.
 {const BONE=0xcfc5a8;
  for(let j=0;j<6;j++){const a=j*PI/3+.25;add(tilt(CN(.07,.55,4,BONE,Math.cos(a)*.86,.28,Math.sin(a)*.86),Math.sin(a)*.55,0,-Math.cos(a)*.55))}
  for(let j=0;j<5;j++){const a=j*PI*2/5+1;add(shp(I(.26,j%2?0x3a3632:0x2a2724,Math.cos(a)*.98,.12,Math.sin(a)*.98),[1,.6,1],[a,a*2,0]))}
  for(const s of[-1,1]){add(SP(.16,BONE,s*.62,.2,.48,[1,1.05,1.05]),B(.17,.09,.14,0xb8ad90,s*.62,.07,.55),SP(.045,0x0a0604,s*.57,.23,.62),SP(.045,0x0a0604,s*.67,.23,.62));
   for(let j=0;j<3;j++)add(B(.05,.5+j*.12,.02,j%2?0x4a1414:0x2a2018,s*(.34+j*.07),.95-j*.04,.32+j*.01))}}
 bake(g,'totem'+k);return TOTEM_MODEL[k]=g}
function totemAnim(t){const top=t.top,a=T/TS+t.x,cr=t.cr!==undefined?t.cr:(t.cr=t.g.getObjectByName('crown')||null);
 if(cr){cr.rotation.y=-a*1.3;cr.position.y=Math.sin(a*2)*.12}
 if(t.k==0){const f=Math.sin(a*17)*.12+Math.sin(a*29)*.07;top.scale.set(1-f*.5,1+f,1-f*.5);top.position.y=-1.6*f;top.rotation.y=a*2.5}
 else{top.rotation.y=a*(t.k==1?1.6:.9);top.position.y=Math.sin(a*2.5)*.09}}
const TOTC=[0xff6a20,0x4cd964,0x9aa0a8];
// Empowered totems (Totemic fury): the same model, bigger, with a spinning crown of shards and a golden base ring.
const TOTEM_EM={gold:0xffd860,shard:[0xffa020,0x80ffa0,0xd8f0ff]};
function totemCrown(k){const c=new THREE.Group();c.name='crown';
 for(let j=0;j<8;j++){const a=j*PI/4,big=!(j%2),m=mesh(geo('Icosahedron',big?.2:.12,0),0,Math.cos(a)*1.15,big?3.35:3.05,Math.sin(a)*1.15,MB(big?TOTEM_EM.gold:TOTEM_EM.shard[k]));m.scale.y=2.1;c.add(m)}
 // The shard positions above are drawn for an empowered scale of 1.3; k2 makes them follow the configured one.
 const z=TOTEMS.size,k2=z.empowered.scale/1.3;c.scale.set(z.width*k2,z.height*k2,z.width*k2);
 return c}
// Height over the ground of the point at height y of the unscaled model, for a normal or empowered totem.
const totemY=(y,em)=>y*TOTEMS.size.height*(em?TOTEMS.size.empowered.scale:1);
function totemFig(k,rad,tx,tz,oi,em){let g=totemModel(k).clone();
 if(em){const m=g,z=TOTEMS.size,rw=z.width*z.empowered.scale/1.3;m.scale.setScalar(z.empowered.scale);g=new THREE.Group();g.add(m,totemCrown(k),flat(geo('Ring',1.3*rw,1.55*rw,32),fx(TOTEM_EM.gold,.85),0,.09,0));g.userData.hpBar=null}
 g.position.set(tx,0,tz);const pl=PL[oi];if(rad)g.add(flat(geo('Ring',rad-.15,rad,24),fx(k==0?(ally(LP,pl)?0xff9a30:0xff2a20):TOTC[k],k==0?.7:.5),0,.06,0));S.add(g);
 const col=pl?(ARENA.on?teamCol(pl.team):PCOL[pl.slot]):TOTC[k],bar=g.userData.hpBar=makeBar(.8,.12,.4,.8,[[.08,col,0]]);g.userData.hpY=totemY(em?3.23:3.3,em);bar.visible=false;g.add(bar);return g}
// Health bar (host and guests): like the enemies', only while hurt. A child of the totem (which never rotates), so it goes away with it.
function totemBar(g,k){const b=g.userData.hpBar,on=k<1&&k>0;b.visible=on;if(on){b.position.set(0,g.userData.hpY,0);b.quaternion.copy(cam.quaternion);setBar(b,b.fg,k)}}
const totemHp=()=>Math.max(20,P.max*.15);
const totemBlock=i=>[TOTEMS.fire,TOTEMS.healer,TOTEMS.stone][i];
// --- Totemic fury (shaman passive, TOTEMS.passive). pl.tfN = totems counted towards the next empowered one,
// pl.tfS = speed stacks, pl.tfL = time left of the stacks of totems already gone.
const totemNext=pl=>(pl.tfN|0)>=TOTEMS.passive.every-1;
const totemMs=pl=>(pl.tfS|0)*TOTEMS.passive.speed;
function totemEnd(pl){pl.tfN=pl.tfS=0;pl.tfL=[]}
// The owner died: their totems only last TOTEMS.deathDelay s more (never longer than they already had).
function totemOrphan(pl){const l=TOTEMS.deathDelay*TS;for(const t of TO)if(t.ow===pl)t.life=Math.min(t.life,l)}
// A totem that goes away during play: its owner keeps the stack for a while.
function totemGone(t){kill(t.g);if(t.ow)(t.ow.tfL||(t.ow.tfL=[])).push(TOTEMS.passive.speedDur*TS)}
function totemStacksTick(dt){const c=TOTEMS.passive;for(const pl of PL){if(pl.tfL&&pl.tfL.length)pl.tfL=pl.tfL.map(x=>x-dt).filter(x=>x>0);
 pl.tfS=pl.down||pl.w!=1?0:Math.min(c.maxStacks,TO.reduce((n,t)=>n+(t.ow===pl),0)+(pl.tfL?pl.tfL.length:0))}}
// Numbers of a placed totem, shared by the game, the tooltips and the buff chips. c = its level block, em = empowered.
const fireTotemDmg=(c,em)=>abilityDmg(c.damage,c.ap)*(em?1+c.empowered.damage:1);
const fireTotemRate=(c,em)=>c.every/(em?1+c.empowered.speed:1);
const healTotemRate=(c,em,pl,ow=P)=>(pl.max*c.heal+apAdd(c.apHeal,ow))*arHeal()*(em?1+c.empowered.boost:1);
const healTotemNova=m=>(m.novaHeal+apAdd(m.apNova))*arHeal();
const totemHpMul=(c,em)=>totemHp()*(em?c.empowered.health:1);
// The effect an empowered totem has when it lands (runs as its owner, inside the skill).
function totemFury(t){const m=t.c.empowered,{x,z}=t,r=m.novaRadius;
 V_('totemFury',t.k,x,z,r);SFX['fury'+t.k]();pop(V(x,totemY(3.7,1),z),lk('fx.totemic_fury'),'#ffd860');
 if(t.k==0)fireNova(x,z,abilityDmg(m.novaDamage,m.apNova),r,e=>{if(!e.t.crate){e.slowF=m.slowDur*TS;e.slowFk=1-m.slow}});
 else if(t.k==1){ring(x,z,r,0x50ff80);for(const pl of PL)if(!pl.down&&!pl.gone&&ally(pl,P)&&Math.hypot(pl.p.x-x,pl.p.z-z)<r){tmHeal(pl,healTotemNova(m),'s1',P);burst(pl.p,0x80ffa0,6)}}
 else{ring(x,z,r,0xd8e8ff);burst(V(x,1,z),0xc8ccd4,11);const d=abilityDmg(m.damage,m.ap);eachE(x,z,r,e=>{if(blocked({x,z},e.g.position))return;if(!e.t.crate){e.stun=Math.max(e.stun||0,m.stun*TS);e.dz=e.stun;e.ap=0}hurt(e,d,false)})}}
function totem(i){const c=nv(totemBlock(i),i),dConf={c:TOTC[i],l:c.dur*TS,r:i?c.radius:c.range},place=nv(TOTEMS.place,i),{x:tx,z:tz}=aimPoint(place.def,place.max),em=totemNext(P)?1:0;
 P.tfN=em?0:(P.tfN|0)+1;
 const g=totemFig(i,dConf.r,tx,tz,PL.indexOf(P),em),hp=totemHpMul(c,em);
 V_('totem',i,tx,tz);
 const t={g,top:g.getObjectByName('top'),k:i,em,life:dConf.l,life_total:dConf.l,x:tx,z:tz,r:dConf.r,f:0,c,ow:P,hp,hpm:hp};TO.push(t);if(ARENA.on&&NET.role!='guest')E.push(totProxy(t));burst(V(tx,.5,tz),dConf.c,5);if(em)totemFury(t)}
// HUD (left edge, like the Windblade's): pips towards the empowered totem and the speed stacks (own or watched player).
function totemHud(){const box=$('shhud'),on=P.w==1&&!P.down;css(box,'display',on?'':'none');if(!on)return;
 const c=TOTEMS.passive,n=P.tfN|0,next=totemNext(P),pips=box.querySelector('div'),s=P.tfS|0;
 if(pips.children.length!=c.every)pips.innerHTML=Array.from({length:c.every},(_,i)=>'<b>'+(i<c.every-1?i+1:'⚡')+'</b>').join('');
 [...pips.children].forEach((el,i)=>{const k=i<n?'done':i==n?'next':'';if(el.className!==k)el.className=k});
 const cls=next?'on':'';if(box.className!==cls)box.className=cls;
 txt(box.querySelector('span'),next?tl('hud.next_totem_empowered'):tl('hud.empowered_in_totems',[c.every-n]));
 txt(box.querySelector('p span'),tl('hud.totem_speed',[dec(100*totemMs(P)),s,c.maxStacks]));
 css(box.querySelector('i'),'width',(100*Math.min(1,s/c.maxStacks)).toFixed(1)+'%')}
// Totems are breakable in the arena, only by basic attacks: a proxy in E (like the player proxies) lets weapons hit it through hurt().
// It reads as dead to the owner's team, so only opponents can target it, and to anything tagged as a skill (TSRC s0-s2), so skills,
// their projectiles, zones and summons go right through it; totHurt also drops damage over time and passives (q).
// Crate flag: no knockback, stun or lifesteal.
function totProxy(t){return{tot:t,pvp:1,id:-100-(t.nid||(t.nid=++PID)),ti:-1,g:t.g,cr:t.em?TOTEMS.size.empowered.hitbox:TOTEMS.size.hitbox,t:{s:1,pvp:1,crate:1},pz:[],pa:0,pt:0,dots:[],side:1,ph:0,fl:0,sw:0,ms:1,ap:0,slow:0,slow2:0,stun:0,root:0,dz:0,src:null,
 get gone(){return !TO.includes(t)||t.hp<=0||!ARENA.on||state!='play'},
 get dead(){return this.gone||!P||ally(P,t.ow)||/^s\d/.test(TSRC||'')},set dead(v){},
 get hp(){return t.hp},set hp(v){},get max(){return t.hpm},set max(v){}}}
function totHurt(e,d,crit,q,hk){const t=e.tot;if(q||e.dead||ARENA.frz>0)return;warRefresh(P);d*=ARENA_DMG*(ARENA_CLS[P.w]||1)*(1+auraVal(P,'banner'))*warBonus(P)*bardBoost(P)*consDmg(P.pvpE);t.hp-=d;t.fl=.1;
 burst(V(t.x,1,t.z),0xffd070,3);if(hk)hitFx(e,hk,crit===true,t.hp<=0);else SFX.hit();pop(V(t.x,1.5,t.z),Math.round(d),crit?'#ffd24a':'',crit?'crit':'');
 if(t.hp<=0){t.life=0;burst(V(t.x,1,t.z),TOTC[t.k],18);SFX.die()}}

