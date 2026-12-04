// Downloads the PvP fight log (table fight_rounds, written by js/core/fight_log.js) and decodes it for analysis.
//   yarn bots:pull            (node sim/fight_logs.mjs [--full] [--out sim/out/fight_logs])
// Incremental: rounds already downloaded stay in <out>/rounds.jsonl and only rows with a higher id are fetched. --full starts over.
// Every row is kept, test ones included (sim/bot_learn.mjs decides what to use).
// The table only accepts inserts through the public key, so reading needs a secret key (sb_secret_..., Supabase > Project Settings >
// API Keys > Secret keys; a legacy service_role JWT also works).
// Put it in .env.local (git-ignored) or the environment: never in a file that gets committed.
// Output: <out>/rounds.jsonl, one line per round: the row's columns plus `cols` and `rows` (the decoded samples).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {ROOT} from './lib.mjs';

const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
// The key can also live in .env.local at the repo root (git-ignored): one line SUPABASE_SERVICE_KEY=...
try{for(const l of fs.readFileSync(path.join(ROOT,'.env.local'),'utf8').split('\n')){const m=l.match(/^\s*(SUPABASE_\w+)\s*=\s*(.+?)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2]}}catch(e){}
const key=process.env.SUPABASE_SERVICE_KEY;
if(!key){console.error('Missing SUPABASE_SERVICE_KEY (a secret key sb_secret_..., from Supabase > Project Settings > API Keys).\nPut it in .env.local: SUPABASE_SERVICE_KEY=sb_secret_...');process.exit(1)}
// Project URL: SUPABASE_URL, or the one the game already uses (TM_CFG in js/core/telemetry.js).
const url=(process.env.SUPABASE_URL||(fs.readFileSync(path.join(ROOT,'js/core/telemetry.js'),'utf8').match(/url:\s*'([^']+)'/)||[])[1]||'').replace(/\/+$/,'');
if(!url){console.error('Missing SUPABASE_URL.');process.exit(1)}
const out=path.resolve(arg('out',path.join(ROOT,'sim/out/fight_logs'))),file=path.join(out,'rounds.jsonl');
fs.mkdirSync(out,{recursive:true});
if(process.argv.includes('--full')&&fs.existsSync(file))fs.unlinkSync(file);

// Highest id already in the file.
let last=0,had=0;
if(fs.existsSync(file))for(const l of fs.readFileSync(file,'utf8').split('\n')){if(!l)continue;had++;const m=l.match(/^\{"id":(\d+)/);if(m)last=Math.max(last,+m[1])}

const PAGE=200;let n=0,samples=0;
const w=fs.createWriteStream(file,{flags:'a'});
for(;;){
 const q=new URLSearchParams({select:'*',order:'id.asc',id:'gt.'+last,limit:String(PAGE)});
 const r=await fetch(`${url}/rest/v1/fight_rounds?${q}`,{headers:{apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{})}});
 if(!r.ok){console.error('Supabase',r.status,await r.text());process.exit(1)}
 const page=await r.json();
 for(const row of page){last=Math.max(last,row.id);const {log,...head}=row;
  let d;try{d=JSON.parse(zlib.gunzipSync(Buffer.from(log,'base64')).toString('utf8'))}catch(e){console.warn('skipping round',row.id,e.message);continue}
  w.write(JSON.stringify({...head,v:d.v,hz:d.hz,cols:d.cols,rows:d.rows})+'\n');n++;samples+=d.rows.length}
 if(page.length<PAGE)break}
await new Promise(r=>w.end(r));
console.log(`${n} new rounds (${samples} samples), ${had+n} in total → ${path.relative(process.cwd(),file)}`);
