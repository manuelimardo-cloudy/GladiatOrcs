// Point-based waves. All tunable numbers live in balance_monstruos.js (game root); this file validates and applies them.
const balError=m=>{if(typeof gameError=='function')gameError('balance_monstruos.js: '+m);else console.error('balance_monstruos.js: '+m)};

// Defaults keep the game running if a value in balance_monstruos.js is missing or mistyped.
const BAL={puntosBase:140,crecimiento:.12,variacion:.08,extraPorJugador:.6,topeADistancia:35,vidaPorOleada:.27,danoPorOleada:.135,vidaCajaPorOleada:.18,vidaPorHumanoExtra:.25,danoPorHumanoExtra:.15,habilidadesPorHumanoExtra:.1,segundosEntreEnemigos:.45,maxEnemigosVivos:70,ptsPorMoneda:5};
if(typeof GENERAL=='undefined')balError('no se pudo leer GENERAL; se usan los valores por defecto');
else for(const[k,v]of Object.entries(GENERAL)){
 if(!(k in BAL))balError('GENERAL: no existe la opción "'+k+'"');
 else if(!Number.isFinite(v)||v<0||(k=='ptsPorMoneda'&&!v))balError('GENERAL: valor inválido en "'+k+'"');
 else BAL[k]=v}

// Enemy rows by TY index. Valid rows also overwrite the stats in TY.
const FOES=new Map();
if(typeof ENEMIGOS=='undefined')balError('no se pudo leer la tabla ENEMIGOS');
else for(const row of ENEMIGOS){const[name,pts,peso,tope,desde,hp,dmg,sp,xp]=row,i=TY.findIndex(t=>!t.crate&&t.n==name);
 if(i<0){balError('ENEMIGOS: no existe el enemigo "'+name+'"');continue}
 if(row.length!=9||!row.slice(1).every(v=>Number.isFinite(v)&&v>=0)||!pts||!hp){balError('ENEMIGOS: revisá los números de la fila "'+name+'"');continue}
 FOES.set(i,{pts,peso,tope,desde});Object.assign(TY[i],{hp,dmg,sp,xp})}
// Without a usable table every enemy stays playable.
if(!FOES.size)TY.forEach((t,i)=>{if(!t.crate)FOES.set(i,{pts:10,peso:1,tope:100,desde:1})});

let ROUNDS=[];
if(typeof OLEADAS!='undefined')OLEADAS.forEach((row,i)=>{const[,mult,tipos]=row;
 const ok=row.length==3&&mult>0&&tipos>=1;if(!ok)balError('OLEADAS: revisá la fila '+(i+1));
 ROUNDS.push(ok?{mult,tipos}:{mult:1,tipos:3})});
if(!ROUNDS.length){balError('no se pudo leer la tabla OLEADAS');ROUNDS=Array.from({length:16},()=>({mult:1,tipos:3}))}
const TOTAL_WAVES=ROUNDS.length;

// Test menu: TY index that makes up the whole first wave.
let DIFF_FORCE=null;

const waveRow=n=>ROUNDS[Math.min(n,TOTAL_WAVES)-1];
function waveBudget(n,players=1,rand=Math.random){
 return Math.round(BAL.puntosBase*(1+BAL.crecimiento*(n-1))*waveRow(n).mult*(1+BAL.extraPorJugador*(players-1))*(1+BAL.variacion*(rand()*2-1)))}

function pickWeighted(ids,rand){let r=rand()*ids.reduce((s,i)=>s+FOES.get(i).peso,0);for(const i of ids){r-=FOES.get(i).peso;if(r<0)return i}return ids[ids.length-1]}

// Spends the wave budget on random enemies. Returns TY indexes in spawn order; does not touch the scene.
function buildWave(n,players=1,rand=Math.random){
 const budget=waveBudget(n,players,rand),peak=waveRow(n).mult>1,list=[],spent=new Map();let left=budget,ranged=0;
 const buy=i=>{const p=FOES.get(i).pts;list.push(i);left-=p;spent.set(i,(spent.get(i)||0)+p);if(TY[i].rg)ranged+=p};
 if(n==1&&DIFF_FORCE!=null&&FOES.has(DIFF_FORCE)){do buy(DIFF_FORCE);while(left>=FOES.get(DIFF_FORCE).pts);return{list,budget,peak}}
 const pool=[...FOES.keys()].filter(i=>FOES.get(i).peso>0&&FOES.get(i).desde<=n);
 if(!pool.length){balError('ningún enemigo puede salir en la oleada '+n);return{list:[...FOES.keys()].slice(0,1),budget,peak}}
 // One filler type (tope 100) first, so there is always melee and the budget gets spent.
 const fill=pool.filter(i=>FOES.get(i).tope>=100),chosen=[pickWeighted(fill.length?fill:pool,rand)];
 while(chosen.length<waveRow(n).tipos){const rest=pool.filter(i=>!chosen.includes(i));if(!rest.length)break;chosen.push(pickWeighted(rest,rand))}
 // The first unit of a type ignores its own cap; the shared ranged cap only lets the very first ranged unit through.
 const fits=i=>{const f=FOES.get(i),s=spent.get(i)||0;
  if(f.pts>left)return false;
  if(TY[i].rg&&ranged&&ranged+f.pts>budget*BAL.topeADistancia/100)return false;
  return!s||s+f.pts<=budget*f.tope/100};
 for(const i of chosen)if(fits(i))buy(i);
 for(let c=chosen.filter(fits);c.length;c=chosen.filter(fits))buy(pickWeighted(c,rand));
 if(!list.length)list.push(chosen[0]);
 for(let i=list.length-1;i>0;i--){const j=rand()*(i+1)|0;[list[i],list[j]]=[list[j],list[i]]}
 return{list,budget,peak}}

// "Goblin ×12 · Bruto ×2", most numerous first.
function waveSummary(list){const c=new Map();for(const i of list)c.set(i,(c.get(i)||0)+1);return[...c].sort((a,b)=>b[1]-a[1]).map(([i,k])=>TY[i].n+' ×'+k).join(' · ')}

// Coins dropped by an enemy: pts / ptsPorMoneda, with the fraction resolved by chance.
function coinsFor(ti){const f=FOES.get(ti),v=f?f.pts/BAL.ptsPorMoneda:1;return Math.floor(v)+(Math.random()<v%1?1:0)}

// Console helper for balancing: previewOleadas() or previewOleadas(3) for three players.
function previewOleadas(players=1){const force=DIFF_FORCE;DIFF_FORCE=null;
 console.table(ROUNDS.map((_,k)=>{const w=buildWave(k+1,players);return{oleada:k+1,pico:w.peak?'⚠':'',pts:w.budget,enemigos:w.list.length,mezcla:waveSummary(w.list)}}));DIFF_FORCE=force}
