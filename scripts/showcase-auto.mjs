// Regenerates the main-menu clips (showcase/*.orcrep) when the game code changed since they were last made.
// Runs by itself before `yarn dev` / `yarn start` (predev / prestart); `yarn showcase` forces a regeneration.
// If generation fails the old clips are kept and the dev server still starts.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const OUT=path.join(ROOT,'showcase'),STAMP=path.join(OUT,'.hash');
const force=process.argv.includes('--force');

// Everything that can change how a fight plays out or the replay format.
function files(p,acc=[]){
 for(const e of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,e.name);
  if(e.isDirectory())files(f,acc);else if(/\.(js|mjs|html)$/.test(e.name)&&f!==path.join(ROOT,'js/ui/showcase.js'))acc.push(f)}
 return acc}
const srcs=[...files(path.join(ROOT,'js')),'index.html','balance_orcos.js','balance_monstruos.js','tienda.js','sim/showcase.mjs','sim/lib.mjs']
 .map(f=>path.resolve(ROOT,f)).filter(f=>fs.existsSync(f)).sort();
const h=crypto.createHash('sha1');for(const f of srcs){h.update(path.relative(ROOT,f));h.update(fs.readFileSync(f))}
const hash=h.digest('hex');

const have=fs.existsSync(path.join(OUT,'index.json'))&&fs.existsSync(STAMP)&&fs.readFileSync(STAMP,'utf8')===hash;
if(have&&!force){console.log('[showcase] clips al día');process.exit(0)}
console.log('[showcase] '+(force?'regenerando':'el código cambió: regenerando')+' los clips del menú…');
const r=spawnSync(process.execPath,[path.join(ROOT,'sim/showcase.mjs')],{cwd:ROOT,stdio:'inherit'});
if(r.status===0){fs.writeFileSync(STAMP,hash);process.exit(0)}
console.warn('[showcase] falló la generación (código '+r.status+'); sigo con los clips que haya');
process.exit(force?1:0);
