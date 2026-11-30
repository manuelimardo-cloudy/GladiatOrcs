// yarn balance:test [--games 40] [--replays 2|all|none] [--mode duel|ffa|teams] [--only basicos|poderes] [otras opciones de run.mjs]
// Corre la simulación completa dos veces (solo ataques básicos y con habilidades), guarda replays y datos de cada una
// y genera un reporte por variante, todo en sim/out/balance-<fecha>/.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {ROOT} from './lib.mjs';
import {mdToHtml,page,compareHtml,openInBrowser} from './html.mjs';

const argv=process.argv.slice(2),pick=k=>{const i=argv.indexOf('--'+k);return i>=0?argv.splice(i,2)[1]:null};
const noOpen=argv.includes('--no-open')&&argv.splice(argv.indexOf('--no-open'),1);
const only=pick('only'),tag=pick('tag');
const stamp=new Date().toISOString().replace(/[:T]/g,'-').slice(0,16),base=path.join(ROOT,'sim/out',`balance-${stamp}${tag?'-'+tag:''}`);
const variants=[['basicos','off'],['poderes','on']].filter(v=>!only||v[0]==only);
if(!variants.length){console.error('--only debe ser basicos o poderes');process.exit(1)}
if(!argv.includes('--games'))argv.push('--games','30');
for(const[name,sk]of variants){
 const out=path.join(base,name);console.log(`\n=== ${name.toUpperCase()} ===`);
 let r=spawnSync('node',[path.join(ROOT,'sim/run.mjs'),...argv,'--skills',sk,'--out',out],{stdio:'inherit'});
 if(r.status)process.exit(r.status);
 r=spawnSync('node',[path.join(ROOT,'sim/analyze.mjs'),out],{stdio:['ignore',fs.openSync(path.join(base,name+'.log'),'w'),'inherit']});
 if(r.status)process.exit(r.status)}
const secs=variants.map(([n],k)=>`<section class="tab">${mdToHtml(fs.readFileSync(path.join(base,n,'report.md'),'utf8'))}</section>`);
const tabs=variants.map(([n])=>n[0].toUpperCase()+n.slice(1));
if(variants.length>1){secs.push(`<section class="tab">${compareHtml(path.join(base,'basicos'),path.join(base,'poderes'),'Básicos','Poderes')}</section>`);tabs.push('Comparación')}
const index=path.join(base,'index.html');fs.writeFileSync(index,page('Balance '+stamp,secs.join('\n'),tabs));
if(!noOpen)openInBrowser(index);
console.log(`\nListo. Todo en ${base}\n`+variants.map(([n])=>`  ${n}: ${path.join(base,n,'report.md')}  (replays en ${path.join(base,n,'replays')})`).join('\n')+`\n  HTML: ${index}`+(variants.length>1?`\nPara ver la diferencia: node sim/compare.mjs ${path.join(base,'basicos')} ${path.join(base,'poderes')}`:''));
