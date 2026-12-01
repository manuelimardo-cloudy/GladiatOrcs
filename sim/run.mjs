// Balance simulation: runs bot-only arena matches in headless Chromium through the real game code and writes results + replays to disk.
//   node sim/run.mjs --games 30                 duels: every class pair (mirrors included), 30 games each
//   node sim/run.mjs --mode ffa --games 400     400 free-for-all matches of 4 random classes
//   node sim/run.mjs --mode teams --games 400   2v2 with random classes
// Options: --classes 0,2,6 (only these class indexes) --workers 4 --replays 2|all|none (replays kept per matchup, default 2)
//          --win 3 --map 0|1 --sk 0.6 (bot skill) --hz 60 --seed 1 --out sim/out/<name> --tag note
//          --skills off  (bots only use basic attacks)
//          --mult 6=0.9,2=1.1  (multiplies those classes' ARENA_CLS damage for the whole run: tries a patch without touching the code)
// Stalled or timed-out matches always keep their replay (so you can see why nobody can win).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {ROOT,SLUG,startServer,launch,openPage} from './lib.mjs';

const args=Object.fromEntries(process.argv.slice(2).reduce((a,x,i,all)=>{if(x.startsWith('--'))a.push([x.slice(2),all[i+1]&&!all[i+1].startsWith('--')?all[i+1]:'1']);return a},[]));
const mode=args.mode||'duel',games=+args.games||20,win=+args.win||3,map=+args.map||0,hz=+args.hz||60,seed0=+args.seed||1,sk=args.sk!=null?+args.sk:null;
const sks=args.sks?args.sks.split(',').map(Number):null; // --sks .15,.85: skill per side in duels (sides swap with the classes)
const bx=Object.fromEntries((args.bx||'').split(',').filter(Boolean).map(x=>x.split('=')).map(([k,v])=>[k,+v])); // --bx k=v,...: experiment flags read by bot.js (window.BX)
const workers=Math.max(1,+args.workers||Math.max(1,Math.floor(os.cpus().length/2)));
const classes=(args.classes?args.classes.split(',').map(Number):SLUG.map((_,i)=>i)).filter(i=>SLUG[i]);
const skills=args.skills!='off';
const mult=Object.fromEntries((args.mult||'').split(',').filter(Boolean).map(x=>x.split('=').map(Number)));
const keep=args.replays==null?2:args.replays=='all'?Infinity:args.replays=='none'?0:+args.replays;
const stamp=new Date().toISOString().replace(/[:T]/g,'-').slice(0,16);
const out=path.resolve(args.out||path.join(ROOT,'sim/out',`${stamp}-${mode}${args.tag?'-'+args.tag:''}`));
fs.mkdirSync(path.join(out,'replays'),{recursive:true});

// Small deterministic generator for picking random lineups.
const rng=(s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(seed0*7919);

// ---- Job list ----
const jobs=[];let id=0;
if(mode=='duel'){
 for(let a=0;a<classes.length;a++)for(let b=a;b<classes.length;b++)for(let g=0;g<games;g++){
  const A=classes[a],B=classes[b],swap=g%2==1&&A!=B; // alternate the side each class starts on
  jobs.push({n:id++,key:`${SLUG[A]}-vs-${SLUG[B]}`,g,cls:swap?[B,A]:[A,B],sks:sks&&(swap?sks.slice().reverse():sks),team:[0,1],mode:2})}}
else if(mode=='ffa'||mode=='teams'){
 const per={};
 for(let g=0;g<games;g++){const cls=Array.from({length:4},()=>classes[rng()*classes.length|0]);
  const key=`${mode}-${g}`;jobs.push({n:id++,key,g:0,cls,team:mode=='teams'?[0,0,1,1]:[0,1,2,3],mode:mode=='teams'?2:1})}}
else{console.error('--mode debe ser duel, ffa o teams');process.exit(1)}
jobs.forEach(j=>{j.seed=seed0*100003+j.n});
// Shuffle so partial results are representative and the work spreads evenly across workers.
for(let i=jobs.length-1;i>0;i--){const k=rng()*(i+1)|0;[jobs[i],jobs[k]]=[jobs[k],jobs[i]]}
const kept={};for(const j of jobs){kept[j.key]=(kept[j.key]||0);j.replay=mode=='duel'&&kept[j.key]++<keep}
// (kept counts are by shuffled order, which is fine: replays are a random sample of each matchup)

// ---- Run ----
const {server,url}=await startServer(),browser=await launch();
const log=m=>process.stderr.write(m+'\n');
const resF=fs.createWriteStream(path.join(out,'results.jsonl'));
let done=0,errors=0,replays=0,info=null;const t0=Date.now(),queue=jobs.slice();
const label=r=>r.cls.map(c=>SLUG[c]).join('-');
function save(job,r){
 const rp=r.rp;delete r.rp;r.key=job.key;r.n=job.n;resF.write(JSON.stringify(r)+'\n');
 if(rp){const dir=path.join(out,'replays',job.key.replace(/[^\w-]/g,'_'));fs.mkdirSync(dir,{recursive:true});
  const wn=r.winner<0?'draw':r.mode==1?SLUG[r.cls[r.winner]]:SLUG[r.cls[r.team.indexOf(r.winner)]];
  const why=r.stalls||r.end=='timeout'?'-STALL':'';
  fs.writeFileSync(path.join(dir,`${label(r)}-seed${r.seed}-wins_${wn}${why}.orcrep`),Buffer.from(rp,'base64'));replays++}}
async function worker(w){
 let page=null,played=0;
 while(queue.length){
  const job=queue.pop();
  try{
   if(!page||played>=120){if(page)await page.ctx.close();page=await openPage(browser,url,m=>log(`[w${w}] ${m}`));played=0;if(!info)info=await page.evaluate(()=>SIM.info())}
   const r=await page.evaluate(c=>SIM.match(c),{cls:job.cls,sks:job.sks,bx,team:job.team,mode:job.mode,map,win,hz,sk,seed:job.seed,mult,skills,replay:job.replay,replayStall:true});
   played++;save(job,r)}
  catch(e){errors++;log(`[w${w}] fallo en ${job.key} seed ${job.seed}: ${String(e.message).split('\n')[0]}`);
   fs.appendFileSync(path.join(out,'errors.log'),`${job.key} seed ${job.seed}: ${e.message}\n`);try{await page.ctx.close()}catch{}page=null}
  done++}
 if(page)await page.ctx.close()}
const tick=setInterval(()=>{const s=(Date.now()-t0)/1000,rate=done/s;log(`${done}/${jobs.length} partidas · ${rate.toFixed(1)}/s · faltan ~${Math.round((jobs.length-done)/Math.max(rate,.01)/60*10)/10} min`)},5000);
log(`Simulando ${jobs.length} partidas (${mode}) con ${workers} navegadores → ${path.relative(process.cwd(),out)}`);
await Promise.all(Array.from({length:workers},(_,i)=>worker(i)));
clearInterval(tick);resF.end();await browser.close();await server.close();

let commit='';try{commit=execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim()+(execSync('git status --porcelain',{cwd:ROOT}).toString().trim()?'+cambios':'')}catch{}
fs.writeFileSync(path.join(out,'run.json'),JSON.stringify({mode,games,classes,win,map,hz,sk,seed:seed0,mult,skills,arenaCls:info&&info.arenaCls,matches:jobs.length,errors,replays,seconds:Math.round((Date.now()-t0)/1000),commit,bal:info&&info.bal,build:info&&info.build,date:new Date().toISOString(),tag:args.tag||''},null,1));
log(`\nListo: ${jobs.length-errors} partidas en ${Math.round((Date.now()-t0)/1000)} s, ${replays} replays, ${errors} errores.\nResultados: ${out}\nAnálisis:  node sim/analyze.mjs ${path.relative(process.cwd(),out)}`);
