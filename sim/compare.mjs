// Compares the class win rates of two runs of the same mode (before / after a balance change).
//   node sim/compare.mjs sim/out/<antes> sim/out/<después>
import fs from 'node:fs';
import path from 'node:path';

const [da,db]=process.argv.slice(2).map(d=>d&&path.resolve(d));
if(!da||!db){console.error('Uso: node sim/compare.mjs <carpeta antes> <carpeta después>');process.exit(1)}
const NAME=['Hacha','Mazo chamán','Arco','Druida','Garras','Guardián','Fuego','Alquimia','Martillo','Lanza','Hielo','Nigromante'];
function load(d){const run=JSON.parse(fs.readFileSync(path.join(d,'run.json'),'utf8')),M=fs.readFileSync(path.join(d,'results.jsonl'),'utf8').split('\n').filter(Boolean).map(JSON.parse);
 const w=NAME.map(()=>0),n=NAME.map(()=>0);
 for(const m of M){if(m.mode!=2||m.cls.length!=2||m.cls[0]===m.cls[1])continue;const[a,b]=m.cls,sa=m.winner<0?.5:m.team[0]==m.winner?1:0;n[a]++;n[b]++;w[a]+=sa;w[b]+=1-sa}
 return{run,wr:w.map((x,i)=>n[i]?x/n[i]:null),n}}
const A=load(da),B=load(db),pc=x=>x==null?'  – ':(x*100).toFixed(1).padStart(5)+'%';
const mu=r=>r.mult&&Object.keys(r.mult).length?Object.entries(r.mult).map(([k,v])=>NAME[k]+' ×'+v).join(', '):'(sin cambios)';
console.log(`Antes:   ${path.basename(da)}  ${mu(A.run)}  balance ${A.run.bal}\nDespués: ${path.basename(db)}  ${mu(B.run)}  balance ${B.run.bal}\n`);
console.log('Clase          antes   después   cambio');
const rows=NAME.map((nm,i)=>({nm,a:A.wr[i],b:B.wr[i]})).filter(r=>r.a!=null&&r.b!=null).sort((x,y)=>y.b-x.b);
for(const r of rows){const d=(r.b-r.a)*100;console.log(r.nm.padEnd(14),pc(r.a),' ',pc(r.b),'  ',(d>=0?'+':'')+d.toFixed(1)+' pts');}
const spread=r=>Math.sqrt(rows.reduce((s,x)=>s+(x[r]-.5)**2,0)/rows.length)*100;
console.log(`\nDesvío respecto de 50% (menor = más parejo): antes ${spread('a').toFixed(1)} pts → después ${spread('b').toFixed(1)} pts`);
