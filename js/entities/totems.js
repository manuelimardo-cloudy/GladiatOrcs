// Totem models and behavior.
const TOTEM_MODEL=[];
function totemModel(k){if(TOTEM_MODEL[k])return TOTEM_MODEL[k];
 const g=new THREE.Group(),body=new THREE.Group(),top=new THREE.Group(),add=(...m)=>body.add(...m),tilt=(m,x,y,z)=>shp(m,null,[x,y,z]);
 top.name='top';top.userData.bone=1;body.rotation.y=PI/4;g.add(body,top);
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
function totemAnim(t){const top=t.top,a=T/TS+t.x;
 if(t.k==0){const f=Math.sin(a*17)*.12+Math.sin(a*29)*.07;top.scale.set(1-f*.5,1+f,1-f*.5);top.position.y=-1.6*f;top.rotation.y=a*2.5}
 else{top.rotation.y=a*(t.k==1?1.6:.9);top.position.y=Math.sin(a*2.5)*.09}}
const TOTC=[0xff6a20,0x4cd964,0x9aa0a8];
function totemFig(k,rad,tx,tz,oi){const g=totemModel(k).clone();g.position.set(tx,0,tz);const pl=PL[oi];if(rad)g.add(flat(geo('Ring',rad-.15,rad,24),fx(k==0?(ally(LP,pl)?0xff9a30:0xff2a20):TOTC[k],k==0?.7:.5),0,.06,0));S.add(g);
 const col=pl?(ARENA.on?teamCol(pl.team):PCOL[pl.slot]):TOTC[k],bar=g.userData.hpBar=makeBar(1.1,.14,.55,1.1,[[.1,col,0]]);bar.visible=false;g.add(bar);return g}
// Health bar (host and guests): like the enemies', only while hurt. A child of the totem (which never rotates), so it goes away with it.
function totemBar(g,k){const b=g.userData.hpBar,on=k<1&&k>0;b.visible=on;if(on){b.position.set(0,3.1,0);b.quaternion.copy(cam.quaternion);setBar(b,b.fg,k)}}
const totemHp=()=>Math.max(20,P.max*.15);
function totem(i){const c=nv([TOTEMS.fire,TOTEMS.healer,TOTEMS.stone][i],i),dConf={c:TOTC[i],l:c.dur*TS,r:i?c.radius:c.range},place=nv(TOTEMS.place,i),{x:tx,z:tz}=aimPoint(place.def,place.max),g=totemFig(i,dConf.r,tx,tz,PL.indexOf(P));
 V_('totem',i,tx,tz);
 if(i==0){const nd=abilityDmg(c.novaDamage,c.apNova),nr0=c.novaRadius;if(!ARENA.on)TO.forEach(t=>{if(t.k==0)fireNova(t.x,t.z,nd,nr0)});fireNova(tx,tz,nd,nr0)}
 const t={g,top:g.getObjectByName('top'),k:i,life:dConf.l,life_total:dConf.l,x:tx,z:tz,r:dConf.r,f:0,c,ow:P,hp:totemHp(),hpm:totemHp()};TO.push(t);if(ARENA.on&&NET.role!='guest')E.push(totProxy(t));burst(V(tx,.5,tz),dConf.c,10)}
// Totems are breakable in the arena, only by basic attacks: a proxy in E (like the player proxies) lets weapons hit it through hurt().
// It reads as dead to the owner's team, so only opponents can target it, and to anything tagged as a skill (TSRC s0-s2), so skills,
// their projectiles, zones and summons go right through it; totHurt also drops damage over time and passives (q).
// Crate flag: no knockback, stun or lifesteal.
function totProxy(t){return{tot:t,pvp:1,id:-100-(t.nid||(t.nid=++PID)),ti:-1,g:t.g,cr:.7,t:{s:1,pvp:1,crate:1},pz:[],pa:0,pt:0,dots:[],side:1,ph:0,fl:0,sw:0,ms:1,ap:0,slow:0,slow2:0,stun:0,root:0,dz:0,src:null,
 get dead(){return !TO.includes(t)||t.hp<=0||!ARENA.on||state!='play'||!P||ally(P,t.ow)||/^s\d/.test(TSRC||'')},set dead(v){},
 get hp(){return t.hp},set hp(v){},get max(){return t.hpm},set max(v){}}}
function totHurt(e,d,crit,q){const t=e.tot;if(q||e.dead||ARENA.frz>0)return;warRefresh(P);d*=ARENA_DMG*(ARENA_CLS[P.w]||1)*(1+auraVal(P,'banner'))*warBonus(P);t.hp-=d;t.fl=.1;
 burst(V(t.x,1,t.z),0xffd070,3);SFX.hit();pop(V(t.x,1.5,t.z),Math.round(d),crit?'#ffd24a':'',crit?'crit':'');
 if(t.hp<=0){t.life=0;burst(V(t.x,1,t.z),TOTC[t.k],18);SFX.die()}}

