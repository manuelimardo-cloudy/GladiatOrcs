// AI ally: the solo practice ally and the bots the host adds to a co-op room from the dev menu.
// Skill me.sk (0..1) starts at beginner and adapts every wave to how the human players are doing.
const BOT_SK0=.15,BOT_LV=[[.3,'Principiante'],[.55,'Intermedio'],[.8,'Avanzado'],[9,'Experto']];
const botLvl=pl=>BOT_LV.find(l=>(pl.sk??BOT_SK0)<l[0])[1];
const botL=(a,b,k)=>a+(b-a)*k;
// Skill use per weapon: a = enemies around self, t = at the target, h = on self when hurt, b = on self as soon as there is a fight (buffs, summons), '' = never (charged / toggles).
// A new bot in the room gets one of the first 5 weapons at random; the host can switch it to any of them.
const BOT_USE=[['a','a','a'],['t','h','t'],['t','t','a'],['t','h','a'],['a','t',''],
 ['a','b','b'],['t','a',''],['h','t','b'],['a','t','t'],['t','t','t'],['t','t','h'],['b','b','t'],['t','b','t'],['t','t','a'],['t','t','t'],['t','b','t']];
// Weapons that fight from range: skilled bots back away when the enemy gets close.
const botRanged=w=>{const x=WPN[w];return!!(x.bow||x.fire||x.alc||x.ice||x.necro||x.illu||x.lock)};

function botGo(me,g,goal,dt){const p=me.p,dx=g.x-p.x,dz=g.z-p.z,d=Math.hypot(dx,dz)||.01;let ux=dx/d,uz=dz/d;if(!me.side)me.side=1;me.nvT=(me.nvT||0)-dt;
 if(d>2&&!navLOS(p.x,p.z,g.x,g.z,navNeed(p,PCR))){const gc=cellOf(g.x,g.z);if(!me.FD)me.FD=new Int32Array(GN2);
  if(gc>=0&&(me.nvT<=0||me.nvK!==goal)){field(me.FD,[gc]);me.nvT=.3;me.nvK=goal}const f=pathDir(me.FD,p,PCR);if(f){ux=f.x;uz=f.z}}
 let a=avoid(me,p,PCR,ux,uz,me.side,d,goal);a=stuckDir(me,p,dt,a.x,a.z,PERSONAJE.velocidad*(me.sw>0?.3:1));const u=steerP(p,PCR,me.side,a.x,a.z);me.inp.mv.set(u.x,0,u.z)}

// Nearest standing human to follow; falls back to any other player.
const botLead=me=>nearest(PL.filter(p=>!p.bot&&!p.gone&&!p.down),me.p,p=>p.p)||nearest(PL.filter(p=>p!==me&&!p.gone),me.p,p=>p.p)||me;
const nearN=(x,z,r)=>E.filter(e=>!e.dead&&!e.t.crate&&Math.hypot(e.g.position.x-x,e.g.position.z-z)<r).length;

// Once per wave: compare last wave's damage with the humans' average and adjust skill.
// Out-damaging the humans lowers it, lagging behind or humans going down raises it, plus slow "learning".
function botAdapt(me){const hum=PL.filter(p=>!p.bot&&!p.gone),was=botLvl(me);
 if(me.bBase&&hum.length){const hd=hum.reduce((s,p)=>s+(p.dd||0)-(me.bBase.get(p)||0),0)/hum.length,md=(me.dd||0)-me.bMy,
   downs=hum.reduce((s,p)=>s+(p.downs||0),0)-me.bDowns,r=md/Math.max(1,hd);
  let k=.03;if(r<.6)k+=.06;else if(r>1.3)k-=.1;k+=.04*Math.min(3,downs);
  me.sk=Math.max(.1,Math.min(1,me.sk+k));if(botLvl(me)!=was)pop(me.p,'🤖 '+botLvl(me),'#9cd0ff')}
 me.bBase=new Map(hum.map(p=>[p,p.dd||0]));me.bMy=me.dd||0;me.bDowns=hum.reduce((s,p)=>s+(p.downs||0),0)}

// Shop: beginners buy at random, skilled bots favour the priciest item they can afford.
function botShop(me){const all=SHOP_CATS.flatMap(c=>c.items).filter(it=>!it.rep);
 for(let n=0;n<INV_MAX;n++){const L=inv(me);if(L.length>=INV_MAX)break;const ok=all.filter(it=>it.p<=me.gold&&!L.includes(it.id));if(!ok.length)break;
  ok.sort((a,b)=>b.p-a.p);buyItem(Math.random()<me.sk?ok[0]:ok[Math.random()*ok.length|0])}}

function botSkills(me,tg,td){const sk=me.sk;if(Math.random()>botL(.2,.85,sk))return;
 for(let i=0;i<3;i++){const k=BOT_USE[me.w][i];if(!k||!me.up[i]||me.cd[i]>0)continue;
  // The warlock only detonates a well cursed target.
  if(me.w==14&&i==1&&!(tg&&curseOf(tg,me)>=3))continue;
  if(k=='b'&&tg&&td<(botRanged(me.w)?12:6)){const c=CUR.clone();CUR.copy(me.p);skill(i);CUR.copy(c);return}
  if(k=='h'&&me.hp<me.max*botL(.3,.55,sk)){const c=CUR.clone();CUR.copy(me.p);skill(i);CUR.copy(c);return}
  if(k=='a'&&nearN(me.p.x,me.p.z,4)>=(ARENA.on?1:Math.round(botL(4,2,sk)))){skill(i);return}
  if(k=='t'&&tg&&td<(WPN[me.w].bow?14:8)&&nearN(tg.g.position.x,tg.g.position.z,4)>=(ARENA.on?1:Math.round(botL(3,1,sk)))){skill(i);return}}}

function botThink(dt){const me=P;me.inp.mv.set(0,0,0);if(me.sk==null)me.sk=BOT_SK0;const sk=me.sk;
 if(state=='play'&&me.bw!==wave){botAdapt(me);me.bw=wave}
 if(state=='shop'){if(!me.bShop){me.bShop=1;botShop(me)}}else me.bShop=0;
 const lead=ARENA.on?me:botLead(me),lp=lead.p,ld=Math.hypot(lp.x-me.p.x,lp.z-me.p.z);
 // Revive a downed ally: skilled bots run across the arena for it, beginners only if close.
 const dn=!ARENA.on&&state!='shop'&&nearest(PL.filter(p=>p!==me&&p.down&&!p.gone),me.p,p=>p.p);
 if(dn){const d=dist(dn.p,me.p);if(sk>.3||d<8){if(d>1.5)botGo(me,dn.p,dn,dt);return}}
 // Decisions are made at a reaction interval; beginners react slowly, hesitate and aim loosely.
 me.rT=(me.rT||0)-dt;const dec=me.rT<=0;
 if(dec){me.rT=botL(.7,.12,sk)*rnd(.7,1.3);me.bt=nearest(E,me.p,posE);me.hes=Math.random()>botL(.6,.98,sk);const a=(1-sk)*1.8;me.aim=V(rnd(-a,a),0,rnd(-a,a))}
 const tg=me.bt&&!me.bt.dead&&posE(me.bt)?me.bt:null,td=tg?dist(tg.g.position,me.p):1e9;
 if(state=='shop'||!tg||!ARENA.on&&(td>botL(9,18,sk)||ld>16)){if(ld>2.8)botGo(me,lp,lead,dt);return}
 const ep=tg.g.position,aim=me.aim||V();CUR.set(ep.x+aim.x,0,ep.z+aim.z);me.cur.copy(CUR);
 const reach=WPN[me.w].rng+tg.cr-.3;
 if(dec)botSkills(me,tg,td);
 // Skilled bots fall back to the group when low, dashing out of melee; archers keep their distance.
 if(!ARENA.on&&me.hp<me.max*.25&&sk>.55&&ld>2.5){botGo(me,lp,lead,dt);if(sk>.7&&td<3)dash();return}
 if(botRanged(me.w)&&sk>.4&&td<4){const dx=me.p.x-ep.x,dz=me.p.z-ep.z,d=Math.hypot(dx,dz)||.01;me.inp.mv.set(dx/d,0,dz/d)}
 else if(td>reach)botGo(me,ep,tg,dt);
 if(td<=reach&&!me.hes){me.g.rotation.y=Math.atan2(CUR.x-me.p.x,CUR.z-me.p.z);attack()}}
