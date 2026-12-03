// Learns per-class PvP fighting profiles from the fight log and writes js/game/bot_profiles.js, which js/game/bot.js reads.
//   yarn bots:learn           (pulls new rounds from Supabase, then runs this)
//   node sim/bot_learn.mjs [--in sim/out/fight_logs/rounds.jsonl] [--out js/game/bot_profiles.js] [--since 2026-12-01] [--test] [--bots]
// Only humans are learned from (--bots also uses bots, for testing the pipeline with simulator data) and test rows are skipped
// (--test keeps them). Samples from the side that won the round weigh 1, a draw DRAW_W, the side that lost LOSE_W:
// the bots copy how winners fight more than how everyone fights.
// A value is only written when it has enough samples (MIN_*); anything missing keeps bot.js's hand-written rule.
import fs from 'node:fs';
import path from 'node:path';
import {ROOT} from './lib.mjs';

const LOSE_W=.3,DRAW_W=.5;
const MIN_SAMPLES=600,MIN_CAST=20,MIN_DASH=15,MIN_RETREAT=.1;  // MIN_RETREAT: share of samples backing off before a class counts as kiting
const MIN_COND=8,COND_LIFT=2;            // waiting for a condition: at least MIN_COND casts with it, and cast COND_LIFT times as often with it
const COMBO_S=1,MIN_COMBO=10,COMBO_P=.35; // combo: skill j follows skill i within COMBO_S seconds in at least COMBO_P of the chances
const MIN_BUILD=10;                      // skill points at a level: at least this many player-rounds
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const inF=path.resolve(arg('in',path.join(ROOT,'sim/out/fight_logs/rounds.jsonl'))),outF=path.resolve(arg('out',path.join(ROOT,'js/game/bot_profiles.js')));
const since=arg('since',''),useTest=process.argv.includes('--test'),useBots=process.argv.includes('--bots');
if(!fs.existsSync(inF)){console.error(`No fight log at ${path.relative(process.cwd(),inF)}: run yarn bots:pull first.`);process.exit(1)}

// Weighted quantile of [value, weight] pairs.
function wq(L,q){if(!L.length)return null;L.sort((a,b)=>a[0]-b[0]);const tot=L.reduce((s,x)=>s+x[1],0);let acc=0;for(const[v,w]of L){acc+=w;if(acc>=q*tot)return v}return L[L.length-1][0]}
const r2=v=>v==null?null:Math.round(v*100)/100;

// Per class: buckets of [value, weight] and weighted counters.
const C={};const cls=w=>C[w]||(C[w]={rounds:new Set(),n:0,keep:[],all:0,ret:0,retD:[],cast:[[],[],[]],castHp:[[],[],[]],thr:0,dodge:0,dSide:0,dN:0,strafe:[],gap:[],
 opp:[[],[],[]],                                  // per skill: [d, opponent cc'd, opponent without dash, cast, weight] while the skill was ready
 cmb:[0,1,2].map(()=>({n:0,ready:[0,0,0],next:[0,0,0]})),   // per skill i: casts, and for each j: j ready at that moment / j cast within COMBO_S
 build:{},                                        // per level: weighted sum of skill points and weight
 lead:[0,1,2,3].map(()=>({xy:0,xx:0,n:0}))});     // aim lead per skill (0-2) and basic attack (3): least squares of aim offset ~ opponent velocity × t
let rounds=0,used=0;
for(const line of fs.readFileSync(inF,'utf8').split('\n')){if(!line)continue;const R=JSON.parse(line);
 if(R.test&&!useTest||since&&R.created_at<since)continue;rounds++;
 const ix=Object.fromEntries(R.cols.map((c,i)=>[c,i])),g=(row,c)=>row[ix[c]],combo=Math.round(COMBO_S*(R.hz||10));
 // Samples per player in time order: actions are matched with the situation in the sample before them (the one they reacted to),
 // and a dodge can land in the sample after the threat.
 const by=new Map();for(const row of R.rows){const p=g(row,'p');(by.get(p)||by.set(p,[]).get(p)).push(row)}
 for(const[p,rows]of by){const who=R.roster[p];if(!who||who.bot&&!useBots)continue;
  const c=cls(who.cls),wt=R.winner_team<0?DRAW_W:who.team===R.winner_team?1:LOSE_W;c.rounds.add(R.match_id+':'+R.round);
  if(who.up&&who.lvl){const b=c.build[who.lvl]||(c.build[who.lvl]={up:[0,0,0],w:0,n:0});who.up.forEach((u,i)=>b.up[i]+=u*wt);b.w+=wt;b.n++}
  rows.forEach((row,k)=>{used++;c.n++;const pv=rows[k-1]||row,d=g(row,'d'),mf=g(row,'mf'),ms=g(row,'ms'),df=g(row,'df'),ds=g(row,'ds'),sk=g(row,'sk'),hid=g(row,'occ')&8,free=!g(row,'cc');
   if(!hid&&free){c.keep.push([d,wt]);c.all+=wt;if(mf<-.5){c.ret+=wt;c.retD.push([d,wt])}}
   const occ=g(pv,'occ')&7?1:0,spent=g(pv,'ost')<1?1:0;
   for(let i=0;i<3;i++){const cast=sk&1<<i?1:0;
    if(g(pv,'c'+i)===0&&!g(pv,'cc'))c.opp[i].push([g(pv,'d'),occ,spent,cast,wt]);
    if(!cast)continue;c.cast[i].push([g(pv,'d'),wt]);c.castHp[i].push([g(pv,'hp'),wt]);
    // Combo: which other skill follows this one within COMBO_S (only counted when that skill was ready to follow).
    const cb=c.cmb[i];cb.n+=wt;for(let j=0;j<3;j++){if(j==i||g(row,'c'+j)!==0)continue;cb.ready[j]+=wt;
     for(let m=k+1;m<=k+combo&&m<rows.length;m++)if(g(rows[m],'sk')&1<<j){cb.next[j]+=wt;break}}}
   // Aim lead: where the cursor was (relative to the opponent) against how fast the opponent moved, when attacking or casting.
   const vf=g(row,'ovf'),vs=g(row,'ovs');if(vf*vf+vs*vs>1&&!hid)for(let i=0;i<4;i++)if(i<3?sk&1<<i:g(row,'at')>0){const L=c.lead[i];L.xy+=wt*(g(row,'af')*vf+g(row,'as')*vs);L.xx+=wt*(vf*vf+vs*vs);L.n++}
   // Threat: the opponent swings or casts within 8 m while I can still dash. Did I dash now or in the next sample, and which way?
   if(g(row,'oa')&3&&d<8&&g(row,'st')>=1&&free){c.thr+=wt;const nx=rows[k+1],dash=(df||ds)?[df,ds]:nx&&(g(nx,'df')||g(nx,'ds'))?[g(nx,'df'),g(nx,'ds')]:null;
    if(dash){c.dodge+=wt;c.dN++;if(Math.abs(dash[1])>=Math.abs(dash[0]))c.dSide+=wt}}
   if(d<4&&free&&!(df||ds))c.strafe.push([Math.abs(ms),wt]);
   if(df>.6&&d>3)c.gap.push([d,wt])})}}

// How much more often a ready, in-range skill is cast when the condition (column `f` of opp) holds. Returns the chance to cast it
// anyway while the condition does not hold (bot.js rolls it), or null when humans don't clearly wait for it.
function waitFor(O,f){let cy=0,ny=0,cn=0,nn=0,casts=0;for(const o of O){if(o[f]){ny+=o[4];cy+=o[3]*o[4];casts+=o[3]}else{nn+=o[4];cn+=o[3]*o[4]}}
 if(casts<MIN_COND||!ny||!nn)return null;const ry=cy/ny,rn=cn/nn;return ry>=COND_LIFT*rn?r2(Math.max(.05,rn/ry)):null}
const LEAD_MAX=.8;  // seconds; anything above is noise

// Profile per class (only the fields with enough data).
const PROF={},report=[];
for(const w of Object.keys(C).map(Number).sort((a,b)=>a-b)){const c=C[w];if(c.n<MIN_SAMPLES){report.push([w,c.rounds.size,c.n,'not enough samples']);continue}
 const p={};p.keep=r2(wq(c.keep,.5));
 if(c.all&&c.ret/c.all>=MIN_RETREAT&&c.retD.length>=MIN_CAST)p.kite=r2(wq(c.retD,.5));
 const lead=L=>L.n>=MIN_CAST&&L.xx>0?r2(Math.min(LEAD_MAX,Math.max(0,L.xy/L.xx))):null;
 const sk=c.cast.map((L,i)=>{if(L.length<MIN_CAST)return null;const o={n:L.length,dmax:r2(wq(L,.9)),hp:r2(wq(c.castHp[i],.5))};
  const near=c.opp[i].filter(x=>x[0]<=o.dmax),cc=waitFor(near,1),sp=waitFor(near,2);if(cc!=null)o.cc=cc;if(sp!=null)o.spent=sp;
  const cb=c.cmb[i];let bj=-1,bp=0;for(let j=0;j<3;j++){const q=cb.ready[j]?cb.next[j]/cb.ready[j]:0;if(cb.ready[j]>=MIN_COMBO&&q>bp){bp=q;bj=j}}
  if(bj>=0&&bp>=COMBO_P)o.next={j:bj,p:r2(bp)};
  const ld=lead(c.lead[i]);if(ld!=null)o.lead=ld;return o});
 if(sk.some(Boolean))p.sk=sk;
 const la=lead(c.lead[3]);if(la!=null)p.lead=la;
 if(c.dN>=MIN_DASH)p.dodge={p:r2(c.dodge/c.thr),side:r2(c.dSide/c.dodge)};
 if(c.strafe.length>=MIN_CAST)p.strafe=r2(Math.min(1,Math.max(.2,wq(c.strafe,.5))));
 if(c.gap.length>=MIN_DASH)p.gap={min:r2(wq(c.gap,.25)),max:r2(wq(c.gap,.75))};
 const bl=Object.entries(c.build).filter(([,b])=>b.n>=MIN_BUILD).map(([l,b])=>[+l,b.up.map(u=>r2(u/b.w))]);if(bl.length)p.build=Object.fromEntries(bl);
 PROF[w]={rounds:c.rounds.size,samples:c.n,...p};
 report.push([w,c.rounds.size,c.n,JSON.stringify(p)])}

const head=`// GENERATED by sim/bot_learn.mjs (yarn bots:learn) from the PvP fight log: do not edit by hand.
// Per class index: how humans fight in the arena, weighted toward the side that won each round. js/game/bot.js uses each field
// instead of its hand-written rule when present: keep (distance kept, m), kite (ranged: back off under this distance),
// sk[i] (dmax: cast skill i when the target is closer than this; hp: self-cast "when hurt" skills below this health fraction),
// dodge (p: share of threats answered with a dash; side: share of those dashes that go sideways instead of away),
// strafe (sideways speed while in melee range, 0..1), gap (min/max distance of dashes toward the opponent).
// sk[i] also: cc / spent (chance to cast it anyway while the opponent is NOT stunned/rooted/feared, or still has a dash: humans wait
// for that moment), next ({j, p}: right after it, cast skill j with chance p), lead (aim ahead of the moving opponent: velocity × lead s).
// lead (basic attack, ranged classes), build (per level: average skill points in each skill; bots spend toward it).
// Built ${new Date().toISOString().slice(0,10)} from ${rounds} rounds (${used} samples)${useBots?', bots included':''}${useTest?', test rows included':''}.
`;
fs.writeFileSync(outF,head+'const BOT_PROF={'+Object.entries(PROF).map(([w,p])=>`\n ${w}:${JSON.stringify(p)}`).join(',')+'\n};\n');
console.log(`${rounds} rounds, ${used} samples used → ${path.relative(process.cwd(),outF)}`);
console.table(report.map(([w,r,n,p])=>({class:w,rounds:r,samples:n,profile:p})));
