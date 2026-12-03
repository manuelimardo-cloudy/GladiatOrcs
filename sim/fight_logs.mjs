// Downloads the PvP fight log (table fight_rounds, written by js/core/fight_log.js) and decodes it for analysis.
//   node sim/fight_logs.mjs [--since 2026-12-01] [--test] [--out sim/out/fight_logs]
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
if(!key){console.error('Missing SUPABASE_SERVICE_KEY (a secret key sb_secret_..., from Supabase > Project Settings > API Keys).');process.exit(1)}
// Project URL: SUPABASE_URL, or the one the game already uses (TM_CFG in js/core/telemetry.js).
const url=(process.env.SUPABASE_URL||(fs.readFileSync(path.join(ROOT,'js/core/telemetry.js'),'utf8').match(/url:'([^']+)'/)||[])[1]||'').replace(/\/+$/,'');
if(!url){console.error('Missing SUPABASE_URL.');process.exit(1)}
const since=arg('since',''),test=process.argv.includes('--test'),out=path.resolve(arg('out',path.join(ROOT,'sim/out/fight_logs')));

const PAGE=200;let from=0,n=0,samples=0;
fs.mkdirSync(out,{recursive:true});
const file=path.join(out,'rounds.jsonl'),w=fs.createWriteStream(file);
for(;;){
 const q=new URLSearchParams({select:'*',order:'id.asc'});if(!test)q.set('test','eq.false');if(since)q.set('created_at','gte.'+since);
 const r=await fetch(`${url}/rest/v1/fight_rounds?${q}`,{headers:{apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{}),Range:`${from}-${from+PAGE-1}`,'Range-Unit':'items'}});
 if(!r.ok){console.error('Supabase',r.status,await r.text());process.exit(1)}
 const page=await r.json();
 for(const row of page){const {log,...head}=row;
  let d;try{d=JSON.parse(zlib.gunzipSync(Buffer.from(log,'base64')).toString('utf8'))}catch(e){console.warn('skipping round',row.id,e.message);continue}
  w.write(JSON.stringify({...head,v:d.v,hz:d.hz,cols:d.cols,rows:d.rows})+'\n');n++;samples+=d.rows.length}
 if(page.length<PAGE)break;from+=PAGE}
w.end();
console.log(`${n} rounds, ${samples} samples → ${path.relative(process.cwd(),file)}`);
