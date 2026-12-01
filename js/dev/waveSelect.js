// SOLO PARA PRUEBAS: elegir el tipo de la primera oleada. No va en la versión final.
// Para quitarlo, borrar este archivo y su <script> en index.html.
(()=>{
const OPTS=[['Aleatoria',null],...TY.map((t,i)=>[t.n,i]).filter(([,i])=>!TY[i].crate)];
const ov=document.createElement('div');ov.className='ov h';ov.style.overflowY='auto';
const box=document.createElement('div');box.style.cssText='margin:auto;padding:16px 0';
box.innerHTML='<h2>Primera oleada<br><small>Menú de pruebas</small></h2>';
ov.appendChild(box);document.body.appendChild(ov);

const start=nextWave;
const pauseGuests=on=>{if(NET.role=='host')netBroadcast({t:'pause',on})};
function choose(type){ov.classList.add('h');paused=chooseOn=false;dirty=true;pauseGuests(0);
 DIFF_FORCE=type;start()}
for(const[name,type]of OPTS){const b=document.createElement('button');b.textContent=name;b.style.padding='8px 10px';
 b.addEventListener('pointerdown',e=>{e.stopPropagation();choose(type)});box.appendChild(b)}

// Frena la partida antes de la primera oleada. El microtask corre después de beginOnline(), que fuerza paused=false.
nextWave=()=>{if(wave>0)return start();
 ov.classList.remove('h');queueMicrotask(()=>{paused=chooseOn=true;dirty=true;pauseGuests(1)})};
// Si se vuelve al menú principal (salir de sala/partida), el menú de pruebas no debe quedar encima.
const mn=document.getElementById('main');
new MutationObserver(()=>{if(!mn.classList.contains('h'))ov.classList.add('h')}).observe(mn,{attributes:true,attributeFilter:['class']});
})();
