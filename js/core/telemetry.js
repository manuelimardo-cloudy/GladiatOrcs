// Balance telemetry: per-player counters for each match, sent to Supabase as one row per player when the match ends.
// Only the host or a solo game sends: it runs the simulation for everyone (guests and replays don't), so each match is sent once.
// Damage and healing are credited to whoever caused them and to a source: b basic attack, s0-s2 skills, p class passive, x items/other.
// TSRC/TOWN name the source and owner of whatever is hitting right now. skill() sets them for its cast; effects that act later
// (projectiles, zones, DoTs, channels, summons) carry their own src and restore it with tmRun/withPS. TSPLIT hands shares of a hit to other sources.
// Fill url and key with the project's URL and anon key (Supabase > Project Settings > API). Both are public by design: the
// table only accepts inserts (see supabase/schema.sql). Never put the service_role key here.
const TM_CFG={url:'https://kjnrqejxnxqutqpvyzuq.supabase.co',key:'sb_publishable_ExQXKWzH9v6ia5kQtLpsJQ_bYp1STPn',table:'match_results'};
// Game version (version.json, bumped with `yarn version:bump`) of every row; `bal` below also changes on its own whenever a balance number changes.
const tmBuild=()=>(typeof window!='undefined'&&window.GAME_VERSION)||null;
const TM_MIN=20; // matches shorter than this (in seconds of play) are not sent
// On localhost nothing is sent unless the URL has ?tm=1; those rows are marked test=true.
const TM_LOCAL=/^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(location.hostname),TM_FORCE=/[?&]tm=1\b/.test(location.search);
let TSRC=null,TOWN=null,TSPLIT=null;
const TM={on:false,id:'',dur:0,dev:false};
const tmZ=()=>({b:0,s0:0,s1:0,s2:0,p:0,x:0});
const tmNew=()=>({dmg:tmZ(),heal:tmZ(),shd:tmZ(),casts:[0,0,0],atk:0,taken:0,abs:0,healIn:0,kills:0,deaths:0,revives:0,alive:0});
const tmOf=pl=>pl.tm||(pl.tm=tmNew());
function tmRun(src,ow,fn){const s=TSRC,o=TOWN;TSRC=src||null;TOWN=ow||null;try{return fn()}finally{TSRC=s;TOWN=o}}
function tmSplit(sp,fn){const o=TSPLIT;TSPLIT=sp;try{return fn()}finally{TSPLIT=o}}
// withP that also tags the hits inside fn with src (as the player pl).
const withPS=(pl,src,fn)=>withP(pl,()=>tmRun(src,null,fn));

// Damage d actually dealt by the current hitter (TOWN, else P). TSPLIT entries are [src, share, owner?].
// An axe in War Trance owes the skill the extra share of each of its own hits.
function tmDmg(d){if(!(d>0)||!P)return;const ow=TOWN||P;let rest=d;
 if(TSPLIT)for(const[s,f,o]of TSPLIT){const a=d*f;tmOf(o||ow).dmg[s]+=a;rest-=a}
 if(!TOWN&&P.trT>0&&P.trD>0){const a=rest*P.trD/(1+P.trD);tmOf(P).dmg.s1+=a;rest-=a}
 if(!TOWN&&warBonus(P)>1){const a=rest*(1-1/warBonus(P));tmOf(P).dmg.p+=a;rest-=a}
 if(rest>0)tmOf(ow).dmg[TSRC||'b']+=rest}
const tmKill=()=>{if(P)tmOf(TOWN||P).kills++};
// Heals pl by h exactly like pl.hp=Math.min(pl.max,pl.hp+h), and credits what was really healed to giver's src.
function tmHeal(pl,h,src,giver=pl){const n=Math.min(pl.max,pl.hp+h),a=n-pl.hp;pl.hp=n;tmHealed(pl,a,src,giver);return a}
function tmHealed(pl,a,src,giver=pl){if(!(a>0))return;tmOf(giver||pl).heal[src]+=a;tmOf(pl).healIn+=a;healShow(pl,a)}
function tmShield(giver,a,src){if(a>0&&giver)tmOf(giver).shd[src]+=a}
// Poison pools (e.pa) mix sources and owners (arrow rain, poisoned arrows): tmPa keeps the shares, tmPaRun splits the hit by them.
function tmPa(e,ow,src,a){if(!(a>0)||!ow)return;const L=e.tpa||(e.tpa=[]),o=L.find(q=>q[0]===ow&&q[1]===src);if(o)o[2]+=a;else L.push([ow,src,a])}
function tmPaRun(e,fn){const L=e.tpa;e.tpa=null;if(!L||!L.length)return fn();let tot=0,top=L[0];for(const q of L){tot+=q[2];if(q[2]>top[2])top=q}
 return tmSplit(L.map(q=>[q[1],q[2]/tot,q[0]]),()=>tmRun(top[1],top[0],fn))}

// Called from upd(): play time, and time alive per player. Rounds' countdown and the time between them don't count.
function tmTick(dt){if(!TM.on)return;
 if(DEV.god||DEV.noCd||DEV.mana||DEV.spd!=1||(typeof devOpen=='function'&&devOpen()))TM.dev=true;
 if(state!='play'||(ARENA.on&&(ARENA.frz>0||ARENA.next>0)))return;const s=dt/TS;TM.dur+=s;
 for(const pl of PL)if(!pl.down&&!pl.gone)tmOf(pl).alive+=s}
const tmUid=()=>{try{return crypto.randomUUID()}catch(e){return Date.now().toString(36)+Math.random().toString(36).slice(2)}};
// Anonymous id of this browser (no names or personal data are sent).
function tmCid(){try{let c=localStorage.getItem('gcsTid');if(!c){c=tmUid();localStorage.setItem('gcsTid',c)}return c}catch(e){return''}}
// Fingerprint of the balance numbers: rows from different numbers never mix even if version.json isn't bumped.
// It hashes the source tables (balance_orcs.js, balance_monsters.js, shop.js, enemy types) with every string blanked,
// so renaming or translating a text doesn't split the data; only numbers (and the shape of the tables) count.
const TM_BAL_SRC=()=>[BLOCK_REDUCE,CHARACTER,ATTR_PER,CLASSES,ABILITIES,AXE,TRANCE,TOTEMS,BOW,DRUID,STONESKIN,CLAWS,SHIELD_BASH,DEFLECT,GCIR,DSTANCE,
  FIRE,ALC,HAMMER,SPEAR,ICE,NECRO,DAGGERS,ILLUSION,WARLOCK,WINDBLADE,BARD,PRIEST,MUD,ARENA_SETTINGS,ENEMIES,NPC_ABILITIES,WAVES,GENERAL,SHOP_SETTINGS,SHOP,TY];
function tmBal(){try{const s=JSON.stringify(TM_BAL_SRC(),(k,v)=>typeof v=='string'?0:v);let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}return(h>>>0).toString(16)}catch(e){return''}}

// Match start (end of reset). Host or solo only, never while watching a replay.
function tmStart(){TM.on=NET.role!='guest'&&!(typeof REPLAY!='undefined'&&REPLAY.on);TM.id=tmUid();TM.dur=0;TM.dev=false;for(const pl of PL)pl.tm=tmNew()}
// res: 'win' / 'lose' (co-op), 'end' (arena, wt = winning team) or 'quit' (left to the menu, restarted or closed the tab).
function tmEnd(res,wt){if(!TM.on)return;TM.on=false;if(TM.dur<TM_MIN||!PL.length)return;tmSend(PL.map(pl=>tmRow(pl,res,wt)))}
function tmRow(pl,res,wt){const t=tmOf(pl),ar=ARENA.on,r=v=>Math.round(v),sum=o=>Object.values(o).reduce((a,b)=>a+b,0),
  cut=o=>{const q={};for(const k in o)if(o[k]>=.5)q[k]=r(o[k]);return q},
  out=pl.gone?'left':res=='quit'?'quit':ar?(pl.team===wt?'win':'lose'):res;
 return{match_id:TM.id,client_id:tmCid(),build:tmBuild(),bal:tmBal(),test:TM_LOCAL,
  mode:ar?(ARENA.mode==1?'ffa':'teams'):'coop',map:ar?ARENA.map:null,online:ONLINE(),
  n_humans:PL.filter(p=>!p.bot).length,n_bots:PL.filter(p=>p.bot).length,
  cls:pl.w,cls_name:(CLASSES[pl.w]||[])[0]||'',is_bot:!!pl.bot,is_host:pl===LP,team:pl.team|0,lvl:pl.lvl,
  result:out,won:out=='win'?true:out=='lose'?false:null,
  wave:ar?null:wave,rounds:ar?ARENA.round:null,rounds_won:ar?ARENA.score[pl.team]|0:null,
  dur_s:r(TM.dur),alive_s:r(t.alive),dmg:r(sum(t.dmg)),heal:r(sum(t.heal)),shield:r(sum(t.shd)),taken:r(t.taken),
  kills:t.kills,deaths:t.deaths,
  data:{dmg:cut(t.dmg),heal:cut(t.heal),shd:cut(t.shd),casts:t.casts,atk:t.atk,up:(pl.up||[]).slice(),items:inv(pl).slice(),
   abs:r(t.abs),heal_in:r(t.healIn),revives:t.revives}}}
function tmSend(rows){
 if(TM.dev||!TM_CFG.url||!TM_CFG.key||(TM_LOCAL&&!TM_FORCE)){
  if(TM_LOCAL)console.info('[telemetry] not sent'+(TM.dev?' (match used dev tools)':''),rows),console.table(rows.map(o=>({classKey:o.cls_name,bot:o.is_bot,res:o.result,dps:+(o.dmg/Math.max(1,o.alive_s)).toFixed(1),damage:o.dmg,heal:o.heal,shield:o.shield,received:o.taken,kills:o.kills,deaths:o.deaths,...o.data.dmg})));
  return}
 tmPost(TM_CFG.table,rows,true)}
// Inserts rows into a Supabase table. keepalive lets the request outlive the page, but caps the body at 64 KB.
function tmPost(table,rows,keepalive){
 try{fetch(TM_CFG.url.replace(/\/+$/,'')+'/rest/v1/'+table,{method:'POST',keepalive,
  // New sb_publishable_ keys go in apikey only; a legacy anon key (a JWT, "eyJ…") also goes as the bearer token.
  headers:{apikey:TM_CFG.key,...(TM_CFG.key.startsWith('eyJ')?{Authorization:'Bearer '+TM_CFG.key}:{}),'Content-Type':'application/json',Prefer:'return=minimal'},
  body:JSON.stringify(rows)}).catch(()=>{})}catch(e){}}
// Closing or reloading the tab mid-match still sends what was played (keepalive lets the request outlive the page).
addEventListener('pagehide',()=>tmEnd('quit'));
