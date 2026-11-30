// Game reset, wave order and wave spawning.
function reset(w=0,ros){tmEnd('quit');fireReset();alcReset();hammerReset();iceReset();necroReset();vfxClear();slowT=shk=0;camZ=1;deathView(false);wipe(SL.flatMap(s=>[s.f.g,s.c.g]));SL.length=0;wipe(TO,t=>t.g);wipe(FB,f=>f.m);wipe(GD);wipe(PA,a=>a.m);wipe(ZN,z=>z.m);wipe(AW,a=>a.m);for(const e of E)removeEnemy(e);E=[];Q=[];for(const pl of PL){if(pl.nt)pl.nt.remove();kill(pl.g);S.remove(pl.bar);if(pl.rvBar)S.remove(pl.rvBar);if(pl.shd)S.remove(pl.shd);if(pl.gcm)kill(pl.gcm);if(pl.skm)kill(pl.skm);if(pl.irune)kill(pl.irune)}PL.length=0;exitMarket();wipe(RD,r=>r.g);wipe(FX,f=>f.m);wipe(IFXB,b=>b.m);wipe(FLS,f=>f.m);wipe(ROOTS,r=>r.g);wipe(RJB,b=>b.g);for(const r of RJS)wipe(r.ms);RJS.length=0;BITS.clear();RAIN.clear();SPARKS.clear();BUBBLES.clear();PLUS.clear();
 ORBS.length=0;let nm='';try{nm=String(localStorage.getItem('gcsName')||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,16)}catch(_){}const roster=ros||[{w,fem:GENDER=='f',local:1,name:nm}];
 roster.forEach((o,i)=>addPlayer(o,i));
 P=LP;makeOrder();gI=0;wave=0;kills=0;collectT=0;state='play';setKit(LP.w);LP.CDM=CDM;renderInv();goldHud();EID=0;tmStart();if(NET.role!='guest'&&!ARENA.on)nextWave()}
// Builds one player from a roster entry and appends it to PL (also used to add late joiners mid-match).
function addPlayer(o,i){const pl=makeOrc(o.w,!!o.fem,PCLOTH[i],!!o.local,ARENA.on?teamCol(o.team|0):PCOL[i]);pl.id=i;pl.team=o.team|0;pl.slot=o.slot!=null?o.slot:i;pl.name=o.name||'';if(o.bot){pl.bot=1;pl.ptype='bot';pl.up[Math.random()*3|0]++;pl.pend=0}if(i)pl.p.set(i*2.5,0,0);PL.push(pl);if(o.local)LP=pl;return pl}
let WORD=[];function makeOrder(){const R=()=>Math.random()-.5,f=[0,1].sort(R);WORD=[...f,...[2,3,4,5,6].sort(R)];let last=WORD[6];while(WORD.length<20){const bag=[0,1,2,3,4,5,6].sort(R);if(bag[0]==last)bag.push(bag.shift());WORD.push(...bag);last=bag[6]}}
const GATES=[[0,-(AR-3)],[0,AR-3],[-(AR-3),0],[AR-3,0]];let gI=0;
function gatePt(){for(let k=0;k<GATES.length;k++){const g=GATES[(gI+k)%GATES.length];if(!E.some(e=>!e.dead&&Math.hypot(e.g.position.x-g[0],e.g.position.z-g[1])<2.6)){gI=(gI+k+1)%GATES.length;return{x:g[0]+rnd(-.5,.5),z:g[1]+rnd(-.5,.5)}}}return null}
// Difficulty: wave size bonus, plus enemy health, damage and ability rate per extra human user.
const MORE=1.33,MORE_BOMB=2,HP_PU=.25,DMG_PU=.15,CD_PU=.1;
const extraUsers=()=>Math.max(0,PL.filter(p=>!p.bot&&!p.gone).length-1);
function nextWave(){wave++;const w=wave-1,add=(t,c)=>{const m=Math.round(c*(t==4?MORE_BOMB:MORE));for(let i=0;i<m;i++)Q.push(t)};Q=[];
const NM={0:'Goblins',1:'Esqueletos',2:'Brutos',3:'Slimes',4:'Bombas',5:'Espectros',6:'Escorpiones'},COST={0:5,1:7,2:20,3:12.5,4:10,5:10,6:14},wt=WORD[w%WORD.length],bud=70*(1+.3*w),n=Math.max(2,Math.round(bud/COST[wt]*(1+.6*(PL.filter(p=>!p.gone).length-1))));
if(wt==0||wt==1){const ml=2*Math.ceil(n/2),rg=Math.max(1,Math.round(ml*3/14));add(wt==0?0:9,ml);add(wt==0?8:1,rg)}else add(wt,wt==6?n*1.8:[2,3,4,5].includes(wt)?n*2:n);
for(let i=0;i<5+Math.floor(wave/2);i++){const c=cratePt();if(c)spawn(7,c.x,c.z)}
Q.sort(()=>Math.random()-.5);spawnT=1;SFX.wave();showMsg('Oleada '+wave+'<br><small>'+NM[wt]+'</small>',2000)}
