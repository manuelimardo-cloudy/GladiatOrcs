// Reads the results of sim/run.mjs and writes a balance report (report.md next to the results, and a summary on screen).
//   node sim/analyze.mjs sim/out/<run> [--sens 1.6]
// --sens: how many points of win rate a +1% change in a class's ARENA_CLS is worth (measured on this game: Hacha 0.27, Druida 0.6; default 0.45).
// It only drives the "first attempt" suggestions: re-simulate with --mult and compare with sim/compare.mjs.
import fs from 'node:fs';
import path from 'node:path';
import {SLUG} from './lib.mjs';
import {writeReportHtml,openInBrowser} from './html.mjs';

const dir=path.resolve(process.argv[2]||'');
if(!process.argv[2]||!fs.existsSync(path.join(dir,'results.jsonl'))){console.error('Uso: node sim/analyze.mjs sim/out/<carpeta>');process.exit(1)}
const sens=+((process.argv.indexOf('--sens')>0&&process.argv[process.argv.indexOf('--sens')+1])||0.45);
const run=JSON.parse(fs.readFileSync(path.join(dir,'run.json'),'utf8'));
const M=fs.readFileSync(path.join(dir,'results.jsonl'),'utf8').split('\n').filter(Boolean).map(JSON.parse);
const NAME=['Hacha','Mazo chamán','Arco','Druida','Garras','Guardián','Fuego','Alquimia','Martillo','Lanza','Hielo','Nigromante'];
const pc=(x,d=0)=>(x*100).toFixed(d)+'%',f1=x=>(+x).toFixed(1);
const wilson=(w,n)=>{if(!n)return[0,1];const p=w/n,z=1.96,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return[c-h,c+h]};
const C=run.classes;
const L=[];const out=s=>L.push(s);

// ---- Per-class totals from the player rows (every mode) ----
const T=C.map(()=>({n:0,won:0,lost:0,dmg:0,alive:0,taken:0,heal:0,shd:0,kills:0,deaths:0,src:{},dur:0,rw:0,rn:0}));
for(const m of M)for(const r of m.rows){const t=T[r.cls];if(!t)continue;t.n++;if(r.won===true)t.won++;else if(r.won===false)t.lost++;
 t.dmg+=r.dmg;t.alive+=r.alive_s;t.taken+=r.taken;t.heal+=r.heal;t.shd+=r.shield;t.kills+=r.kills;t.deaths+=r.deaths;t.dur+=r.dur_s;
 for(const[k,v]of Object.entries(r.data.dmg||{}))t.src[k]=(t.src[k]||0)+v}

const duel=run.mode=='duel';
// ---- Duel: head to head ----
const W=C.map(()=>C.map(()=>0)),N=C.map(()=>C.map(()=>0)),RW=C.map(()=>C.map(()=>0)),RN=C.map(()=>C.map(()=>0)),STALL=C.map(()=>C.map(()=>0));
let side0=0,sideN=0;
if(duel)for(const m of M){const[a,b]=m.cls;if(a===b)continue;
 const sa=m.winner<0?.5:m.team[0]==m.winner?1:0; // winner = winning team; team[i] = team of player i
 N[a][b]++;N[b][a]++;W[a][b]+=sa;W[b][a]+=1-sa;if(m.winner>=0){sideN++;if(m.winner==0)side0++}
 if(m.stalls||m.end=='timeout'){STALL[a][b]++;STALL[b][a]++}
 for(const r of m.rounds){if(r.w==-2)continue;const sr=r.w<0?.5:m.team[0]==r.w?1:0;RN[a][b]++;RN[b][a]++;RW[a][b]+=sr;RW[b][a]+=1-sr}}
const sum=(M2,i)=>M2[i].reduce((x,y)=>x+y,0);
// Bradley-Terry strengths (Elo scale, mean 1500) fitted on the match results.
function bt(){const n=C.length,p=Array(n).fill(1);for(let it=0;it<500;it++){const q=p.map((pi,i)=>{let den=0;for(let j=0;j<n;j++)if(j!=i&&N[i][j])den+=N[i][j]/(pi+p[j]);return den?Math.max(W[i].reduce((x,y)=>x+y,0),.5)/den:pi});const g=Math.exp(q.reduce((x,y)=>x+Math.log(y),0)/n);for(let i=0;i<n;i++)p[i]=q[i]/g}return p.map(x=>1500+400*Math.log10(x))}

out(`# Reporte de balance PvP — ${run.mode}`);
out(`\n_${run.date.slice(0,16).replace('T',' ')} · ${M.length} partidas${run.errors?` (${run.errors} con error)`:''} · commit ${run.commit||'?'} · balance \`${run.bal}\` · bots skill ${run.sk??'.6 (arena)'} · ${run.skills===false?'**solo ataques básicos**':'con habilidades'} · primero en ${run.win} rondas · mapa ${run.map?'Fuerte':'Coliseo'}${run.mult&&Object.keys(run.mult).length?' · **multiplicadores de prueba: '+Object.entries(run.mult).map(([k,v])=>NAME[k]+' ×'+v).join(', ')+'**':''}_`);
const rows=[];
for(let i=0;i<C.length;i++){const t=T[i];if(!t.n)continue;
 const o={i,t};
 if(duel){const n=sum(N,i),w=sum(W,i),[lo,hi]=wilson(w,n),rn=sum(RN,i),rw=sum(RW,i);Object.assign(o,{n,wr:n?w/n:.5,lo,hi,rwr:rn?rw/rn:.5,stall:sum(STALL,i)/Math.max(1,n)})}
 else{const g=t.won+t.lost,e=run.mode=='ffa'?.25:.5,[lo,hi]=wilson(t.won,g);Object.assign(o,{n:g,wr:g?t.won/g:e,lo,hi,e})}
 rows.push(o)}
const elo=duel?bt():null;
const exp=duel?.5:run.mode=='ffa'?.25:.5;
const verdict=o=>{const e=o.e??.5;if(o.lo>e+.02&&o.wr>e+.04)return'🔴 fuerte';if(o.hi<e-.02&&o.wr<e-.04)return'🔵 débil';if(o.lo>e)return'↗ algo fuerte';if(o.hi<e)return'↘ algo débil';return'✔ parejo'};
const suggest=o=>{const e=o.e??.5;if(Math.abs(o.wr-e)<.03||!(o.lo>e||o.hi<e))return'';const cur=(run.arenaCls||[])[o.i],raw=-(o.wr-e)*100/sens/100,k=Math.max(-.25,Math.min(.25,raw)),sat=o.wr>.9||o.wr<.1||Math.abs(raw)>.25;
 const nv=cur?+(cur*(1+k)).toFixed(2):null;return(nv?`ARENA_CLS ${cur} → ${nv}`:`${k>0?'+':''}${(k*100).toFixed(0)}% de daño`)+` (${k>0?'+':''}${(k*100).toFixed(0)}%)${sat?' ⚠ no alcanza solo':''}`};

out(`\n## Ranking de clases\n`);
out(`Win% = ${duel?'victorias de partida contra el resto de las clases (empate = ½, espejos excluidos)':'victorias de partida (esperado '+pc(exp)+')'}. IC95 = intervalo de confianza: si no incluye el esperado, la diferencia es real y no suerte.\n`);
out(`| # | Clase | Partidas | Win% | IC95 |${duel?' Rondas% | Elo |':''} DPS | Recibido/s | Curación/s | Escudo/s | Veredicto | Primer intento |`);
out(`|--|--|--|--|--|${duel?'--|--|':''}--|--|--|--|--|--|`);
rows.sort((a,b)=>b.wr-a.wr).forEach((o,k)=>{const t=o.t,al=Math.max(1,t.alive);
 out(`| ${k+1} | **${NAME[o.i]}** | ${o.n} | **${pc(o.wr,1)}** | ${pc(o.lo)}–${pc(o.hi)} |${duel?` ${pc(o.rwr,1)} | ${Math.round(elo[o.i])} |`:''} ${f1(t.dmg/al)} | ${f1(t.taken/al)} | ${f1(t.heal/al)} | ${f1(t.shd/al)} | ${verdict(o)} | ${suggest(o)} |`)});

if(duel){
 out(`\n## Matriz de enfrentamientos (win% de la FILA contra la COLUMNA)\n`);
 out(`▲ = domina (≥65%), ▼ = pierde feo (≤35%). Cada celda tiene ${run.games} partidas.\n`);
 const ord=rows.map(o=>o.i);
 out(`| |${ord.map(i=>NAME[i]).join('|')}|`);out(`|--|${ord.map(()=>'--').join('|')}|`);
 for(const a of ord)out(`| **${NAME[a]}** |${ord.map(b=>{if(a==b)return'·';const n=N[a][b];if(!n)return'';const p=W[a][b]/n;return Math.round(p*100)+(p>=.65?'▲':p<=.35?'▼':'')}).join('|')}|`);
 out(`\n## Cruces más desparejos\n`);
 const ex=[];for(const a of C.keys())for(const b of C.keys())if(a<b&&N[a][b]){const p=W[a][b]/N[a][b],[lo,hi]=wilson(W[a][b],N[a][b]);if(lo>.5+.15||hi<.5-.15)ex.push([a,b,p,N[a][b]])}
 ex.sort((x,y)=>Math.abs(y[2]-.5)-Math.abs(x[2]-.5));
 out(ex.length?ex.slice(0,20).map(([a,b,p,n])=>`- **${NAME[p>.5?a:b]}** le gana a **${NAME[p>.5?b:a]}** el ${pc(Math.max(p,1-p))} (${n} partidas)`).join('\n'):'Ninguno: no hay cruces muy desparejos.');
 // Rock-paper-scissors loops would be fine; strongly one-sided classes are the real problem. Show each class's worst matchup.
 out(`\n## Peor cruce de cada clase\n`);
 out(rows.map(o=>{let w=null;for(const b of C.keys())if(b!=o.i&&N[o.i][b]){const p=W[o.i][b]/N[o.i][b];if(!w||p<w[1])w=[b,p]}return w?`- ${NAME[o.i]}: peor contra **${NAME[w[0]]}** (${pc(w[1])})`:''}).filter(Boolean).join('\n'));
 out(`\n## Duración y estancamientos\n`);
 const rl=[];for(const m of M)for(const r of m.rounds)if(r.w!=-2)rl.push(r.s);rl.sort((a,b)=>a-b);
 out(`- Duración de ronda: mediana ${f1(rl[rl.length>>1])} s, p10 ${f1(rl[rl.length*.1|0])} s, p90 ${f1(rl[rl.length*.9|0])} s.`);
 out(`- Partidas con alguna ronda estancada o cortadas por tiempo: ${M.filter(m=>m.stalls||m.end=='timeout').length} de ${M.length}.`);
 const st=[];for(const a of C.keys())for(const b of C.keys())if(a<b&&N[a][b]&&STALL[a][b]/N[a][b]>.1)st.push(`${NAME[a]} vs ${NAME[b]} (${pc(STALL[a][b]/N[a][b])})`);
 if(st.length)out(`- Cruces donde nadie puede cerrar la pelea: ${st.join(', ')}. Sus replays están marcadas \`-STALL\`.`);
 out(`- Ventaja de lado (equipo 0 vs equipo 1): el equipo 0 gana ${pc(side0/Math.max(1,sideN),1)} de las partidas (50% = sin sesgo).`)}

out(`\n## De dónde sale el daño\n`);
out(`b = ataque básico, s0/s1/s2 = habilidades 1/2/3, p = pasiva de la clase, x = ítems/otros.\n`);
out(`| Clase | Básico | Hab. 1 | Hab. 2 | Hab. 3 | Pasiva | Otros | Daño por partida |`);out(`|--|--|--|--|--|--|--|--|`);
for(const o of rows){const t=o.t,tot=Object.values(t.src).reduce((x,y)=>x+y,0)||1,s=k=>pc((t.src[k]||0)/tot);out(`| ${NAME[o.i]} | ${s('b')} | ${s('s0')} | ${s('s1')} | ${s('s2')} | ${s('p')} | ${s('x')} | ${Math.round(t.dmg/Math.max(1,t.n))} |`)}

out(`\n## Cómo leer esto\n`);
out(`- Los bots usan una IA simple (misma habilidad para todas las clases): una clase puede salir floja porque al bot le cuesta jugarla (kiting, apuntar, timing de skills) y no porque esté mal balanceada. Si una clase sale débil, mirá sus replays antes de tocarla.`);
out(`- Los ajustes sugeridos asumen que +1% de \`ARENA_CLS\` mueve ${sens} puntos de win%. Es una aproximación: aplicá la mitad, volvé a simular y comparalo con \`node sim/compare.mjs\`.`);
out(`- Win% de la matriz y del ranking sale de los mismos datos; con ${run.games||'?'} partidas por cruce el margen de error de una celda es de ±${Math.round(1.96*Math.sqrt(.25/(run.games||20))*100)} puntos, y el del ranking mucho menor.`);

const txt=L.join('\n')+'\n';fs.writeFileSync(path.join(dir,'report.md'),txt);
console.log(txt);const html=writeReportHtml(dir,txt);console.log(`\n→ ${path.join(dir,'report.md')}\n→ ${html}`);
if(process.argv.includes('--open'))openInBrowser(html);
