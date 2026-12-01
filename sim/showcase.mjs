// Generates the short fight clips that play behind the main menu (js/ui/showcase.js): bots only, advanced skill, a mix of
// 1v1, 2v2, free-for-all and co-op against the mobs, spread over every class. Output: showcase/*.orcrep + showcase/index.json.
//   yarn showcase   (forces it; `yarn dev` / `yarn start` regenerate automatically when the game code changed, via scripts/showcase-auto.mjs)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {ROOT,SLUG,startServer,launch,openPage} from './lib.mjs';

const out=path.join(ROOT,'showcase');fs.mkdirSync(out,{recursive:true});
for(const f of fs.readdirSync(out))if(/\.orcrep$|index\.json$/.test(f))fs.unlinkSync(path.join(out,f));
const SK=.92;
// Milliseconds of dead time at the start of a clip (countdown, wave spawning, bots walking up): the menu skips them.
// = first frame where anybody loses health, minus a short lead-in; in the arena never before the end of the 3 s countdown.
function idleMs(buf,arena){
 let o=4,txt='';while(o+4<=buf.length){const n=buf.readUInt32LE(o);o+=4;txt+=zlib.gunzipSync(buf.subarray(o,o+n));o+=n}
 const L=txt.split('\n').filter(Boolean).slice(1),hp=new Map();let first=null;
 for(const l of L){const k=l.indexOf('|'),t=+l.slice(0,k);let m;try{m=JSON.parse(l.slice(k+1))}catch{continue}
  for(const [id,,,,h] of m.p||[]){const key='p'+id,v=hp.get(key);if(v!=null&&h<v&&first==null)first=t;hp.set(key,h)}
  for(const e of m.e||[]){const key='e'+e[0],v=hp.get(key);if(v!=null&&e[5]<v&&first==null)first=t;hp.set(key,e[5])}
  if(first!=null)break}
 const t0=+L[0].slice(0,L[0].indexOf('|'));
 return Math.max(arena?3000:0,Math.round((first??t0)-t0-1500))}
// [kind, classes, map/foe]. kind: duel | teams (2v2) | ffa | coop. Every class shows up in several clips.
const PLAN=[
 ['duel',[0,12],0],['duel',[6,10],1],['duel',[2,9],0],['duel',[15,5],1],['duel',[13,11],0],['duel',[14,8],1],['duel',[4,7],0],['duel',[3,1],1],
 ['teams',[0,6,12,10],0],['teams',[15,2,5,11],1],['teams',[8,13,9,14],0],['teams',[1,4,7,3],1],
 ['ffa',[0,15,6,13],0],['ffa',[12,2,10,8],1],['ffa',[11,14,5,9],0],['ffa',[7,3,4,1],1],
 ['coop',[0,2],null],['coop',[6,5,11],null],['coop',[15,10,7],null],['coop',[12,9,3,13],null],['coop',[8,14,4],null],['coop',[1,0,2,6],null]];
const {server,url}=await startServer(),browser=await launch();
const log=m=>process.stderr.write(m+'\n');
const page=await openPage(browser,url,log);
const index=[];
for(let n=0;n<PLAN.length;n++){
 const [kind,cls,x]=PLAN[n];let best=null;
 for(let attempt=0;attempt<8&&!best;attempt++){
  const seed=n*977+attempt*131+7;
  const r=kind=='coop'?await page.evaluate(c=>SIM.coop(c),{cls,wave:2+(n%4),secs:50,sk:SK,seed})
   :await page.evaluate(c=>SIM.match(c),{cls,team:kind=='ffa'?[0,1,2,3]:kind=='teams'?[0,0,1,1]:[0,1],mode:kind=='teams'?2:kind=='ffa'?1:2,map:x,win:kind=='duel'?1:2,sk:SK,seed,replay:true,maxRoundS:40,maxRounds:3});
  const secs=kind=='coop'?r.secs:r.durS;
  // A good clip: not a stalemate and long enough to have a fight, short enough to be a highlight.
  if(r.rp&&secs>=(kind=='coop'?20:8)&&r.end!='timeout'&&!r.stalls)best={r,secs,seed}}
 if(!best){log(`sin clip bueno: ${kind} ${cls.map(c=>SLUG[c]).join('-')}`);continue}
 const file=`${String(n).padStart(2,'0')}-${kind}-${cls.map(c=>SLUG[c]).join('-')}.orcrep`;
 fs.writeFileSync(path.join(out,file),Buffer.from(best.r.rp,'base64'));
 const skip=idleMs(Buffer.from(best.r.rp,'base64'),kind!='coop');
 index.push({f:file,kind,cls,s:Math.round(best.secs),skip});
 log(`${file}  ${best.secs}s (salta ${skip} ms)  ${Math.round(fs.statSync(path.join(out,file)).size/1024)} KB`)}
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index));
await page.ctx.close();await browser.close();await server.close();
log(`Listo: ${index.length} clips, ${Math.round(index.reduce((a,c)=>a+fs.statSync(path.join(out,c.f)).size,0)/1024)} KB en total`);
