// PvP fight log: records what each human does in each situation of an arena fight, so the PvP bots can learn from real players.
// Host or solo, arena only, humans only (bots are never logged). FL_HZ times per second it takes, for every standing human, the
// situation as seen from them against their nearest standing opponent, plus what they did since the previous sample.
// Positions and directions are relative: f points from the player to the opponent, s is f turned 90° to the left.
// Each finished round is sent to Supabase as one row (table fight_rounds, see supabase/schema.sql) with its winner; the samples
// go gzipped + base64 in `log`. Rounds cut short (quit, disconnect, match restarted) are dropped: they have no winner.
// Same rules as telemetry.js: nothing is sent from localhost without ?tm=1, after dev tools were used, or while watching a replay.
// sim/fight_logs.mjs downloads and decodes the rows.
const FL_VER=2,FL_HZ=10,FL_MAX_S=180,FL_TABLE='fight_rounds';
// One sample = one array in this order. c0-c2: cooldown left in seconds (-1 = skill not learned). cc (bits): 1 stunned, 2 rooted,
// 4 feared, 8 stealthed, 16 casting/channelling. oa (opponent's action, bits): 1 swinging, 2 casting, 4 dashing, 8 channel/spin.
// Actions since the previous sample: mf/ms mean movement input, at attacks started, sk skills cast (bits 1,2,4),
// df/ds dash direction (0,0 = no dash), af/as where the cursor is aimed, relative to the opponent's position.
const FL_COLS=['t','p','o','d','hp','sh','mp','st','c0','c1','c2','cc','wl',
 'ohp','osh','ost','oc0','oc1','oc2','occ','owl','oa','ovf','ovs','ne','na',
 'mf','ms','at','sk','df','ds','af','as'];
// bots: also log bots (off in the game; for testing the logger in the simulator or comparing bots with humans).
const FL={id:'',round:-1,t:0,acc:0,last:0,rows:[],st:new Map(),roster:null,bots:false};
const flR=(v,k=100)=>Math.round(v*k)/k;
const flOn=()=>TM.on&&ARENA.on&&PL.some(p=>FL.bots||!p.bot);
function flCc(pl){const e=pl.pvpE||{};return(e._st>0?1:0)|(e._rt>0?2:0)|(e._fear>0?4:0)|(pl.stl>0?8:0)|(pl.cast||pl.chan?16:0)}
const flCd=pl=>[0,1,2].map(i=>pl.up&&pl.up[i]?flR(Math.max(0,pl.cd[i]||0)/TS,10):-1);
const flWall=pl=>flR(ARENA.R-Math.hypot(pl.p.x,pl.p.z),10);
// Nearest standing opponent of pl.
function flOpp(pl){let b=null,bd=1e9;for(const o of PL){if(o===pl||o.team===pl.team||o.down||o.gone)continue;const d=dist(o.p,pl.p);if(d<bd){bd=d;b=o}}return b}

function flNewRound(){FL.id=TM.id;FL.round=ARENA.round;FL.t=0;FL.acc=0;FL.last=0;FL.rows=[];FL.st.clear();
 FL.roster=PL.map(p=>({cls:p.w,team:p.team|0,bot:p.bot?1:0,lvl:p.lvl|0,up:(p.up||[]).slice()}))}

// Called from upd() every frame (dt in game time units). Action edges are tracked every frame; samples are taken FL_HZ times a second.
function flTick(dt){if(!flOn())return;
 if(FL.id!==TM.id||FL.round!==ARENA.round)flNewRound();
 if(state!='play'||ARENA.frz>0||ARENA.next>0||FL.t>FL_MAX_S)return;
 const s=dt/TS;FL.t+=s;FL.acc+=s;
 for(const pl of PL){if(pl.bot&&!FL.bots||pl.gone)continue;let q=FL.st.get(pl);
  if(!q){const t=tmOf(pl);q={mx:0,mz:0,n:0,atk:t.atk,casts:t.casts.slice(),dashing:false,dv:null,op:null,ox:0,oz:0};FL.st.set(pl,q)}
  q.mx+=pl.inp.mv.x;q.mz+=pl.inp.mv.z;q.n++;
  if(pl.dash>0&&!q.dashing&&pl.dashV)q.dv={x:pl.dashV.x,z:pl.dashV.z};q.dashing=pl.dash>0}
 if(FL.acc<1/FL_HZ)return;
 const span=FL.t-FL.last;FL.last=FL.t;FL.acc=Math.min(FL.acc-1/FL_HZ,1/FL_HZ);
 for(const pl of PL){const q=FL.st.get(pl);if(!q)continue;
  const tm=tmOf(pl),at=tm.atk-q.atk;let sk=0;for(let i=0;i<3;i++)if(tm.casts[i]>q.casts[i])sk|=1<<i;
  const mx=q.n?q.mx/q.n:0,mz=q.n?q.mz/q.n:0,dv=q.dv;
  q.atk=tm.atk;q.casts=tm.casts.slice();q.mx=q.mz=0;q.n=0;q.dv=null;
  const o=flOpp(pl);if(pl.down||pl.gone||!o){q.op=null;continue}
  const dx=o.p.x-pl.p.x,dz=o.p.z-pl.p.z,d=Math.hypot(dx,dz)||.01,fx=dx/d,fz=dz/d,
   F=(x,z)=>flR(x*fx+z*fz),S=(x,z)=>flR(x*-fz+z*fx);
  let vx=0,vz=0;if(q.op===o){vx=(o.p.x-q.ox)/span;vz=(o.p.z-q.oz)/span}q.op=o;q.ox=o.p.x;q.oz=o.p.z;
  const dl=dv?Math.hypot(dv.x,dv.z)||1:1,ax=pl.cur.x-o.p.x,az=pl.cur.z-o.p.z,
   near=(f,r=8)=>PL.filter(x=>x!==pl&&x!==o&&!x.down&&!x.gone&&f(x)&&dist(x.p,pl.p)<r).length;
  const oa=(o.sw>0?1:0)|(o.cast?2:0)|(o.dash>0?4:0)|(o.chan||o.spin>0?8:0);
  FL.rows.push([flR(FL.t,10),PL.indexOf(pl),PL.indexOf(o),flR(d),
   flR(pl.hp/pl.max),flR(shieldOf(pl)/pl.max),flR(pl.mmp?pl.mp/pl.mmp:0),pl.st|0,...flCd(pl),flCc(pl),flWall(pl),
   flR(o.hp/o.max),flR(shieldOf(o)/o.max),o.st|0,...flCd(o),flCc(o),flWall(o),oa,F(vx,vz),S(vx,vz),
   near(x=>x.team!==pl.team),near(x=>x.team===pl.team),
   F(mx,mz),S(mx,mz),at,sk,dv?F(dv.x/dl,dv.z/dl):0,dv?S(dv.x/dl,dv.z/dl):0,F(ax,az),S(ax,az)])}}

// Called from arenaDown() when a round is decided (w = winning team, -1 = draw), before arenaEnd(). Sends the round.
// Nothing more is sampled until the next round: ARENA.next (or state 'over') stops flTick.
function flRound(w){if(!flOn()||FL.id!==TM.id||FL.round!==ARENA.round||!FL.rows.length){FL.rows=[];return}
 const rows=FL.rows,dur=FL.t;FL.rows=[];
 if(TM.dev||typeof CompressionStream!='function'||!TM_CFG.url||!TM_CFG.key||(TM_LOCAL&&!TM_FORCE)){
  if(TM_LOCAL)console.info('[fight log] not sent'+(TM.dev?' (match used dev tools)':''),{round:ARENA.round,winner:w,samples:rows.length,cols:FL_COLS,rows});
  return}
 const head={match_id:TM.id,round:ARENA.round,client_id:tmCid(),build:tmBuild(),bal:tmBal(),test:TM_LOCAL,
  mode:ARENA.mode==1?'ffa':'teams',map:ARENA.map|0,online:ONLINE(),n_humans:PL.filter(p=>!p.bot).length,n_bots:PL.filter(p=>p.bot).length,
  winner_team:w,dur_s:Math.round(dur),n_samples:rows.length,
  // Level and skill points as the round ends (humans may spend their points during it). v1 rows took them at the start.
  roster:FL.roster.map((r,i)=>PL[i]?{...r,lvl:PL[i].lvl|0,up:(PL[i].up||[]).slice()}:r)};
 const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
 new Response(new Blob([JSON.stringify({v:FL_VER,hz:FL_HZ,cols:FL_COLS,rows})]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
  .then(b=>tmPost(FL_TABLE,[{...head,log:b64(new Uint8Array(b))}],false)).catch(()=>{})}
