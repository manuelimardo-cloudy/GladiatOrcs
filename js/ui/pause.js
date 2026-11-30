// Visual effects tick, pause menu and skill tooltip text.
function vfx(dt){
 for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.t+=dt*2.2;f.m.scale.setScalar(.5+f.t*f.r);f.m.material.opacity=Math.max(0,1-f.t);if(f.t>=1){kill(f.m);FX.splice(i,1)}}
 BITS.tick(dt);RAIN.tick(dt);BUBBLES.tick(dt)}
const pmDevLbl=()=>'🛠 Menú dev: '+(devOpen()?'SÍ':'NO'),pmFpsLbl=()=>'📈 FPS / ping: '+(DEV.perf?'SÍ':'NO'),
 pmDevBtns=()=>'<button data-a="dev">'+pmDevLbl()+'</button><button data-a="fps">'+pmFpsLbl()+'</button>';
function pmShow(c){const b=$('pmb');if(!c){$('pmt').textContent='Pausa';b.innerHTML='<button data-a="r">Continuar<small>o presiona P</small></button><button data-a="n">'+(ONLINE()?'Volver a la sala':'Volver a empezar')+'</button>'+pmDevBtns()}else{$('pmt').textContent=ONLINE()?'¿Volver a la sala?':'¿Volver a empezar?';b.innerHTML='<button data-a="y">'+(ONLINE()?'Sí, volver a la sala':'Sí, volver a empezar')+'<small>Se pierde el progreso actual</small></button><button data-a="c">Cancelar</button>'}}
$('pmb').addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;if(a=='dev'){devToggle();b.innerHTML=pmDevLbl()}else if(a=='fps'){devPerfShow(!DEV.perf);devSync();b.innerHTML=pmFpsLbl()}else if(a=='r')pause();else if(a=='n')pmShow(1);else if(a=='c')pmShow(0);else if(a=='y'){if(ONLINE()&&NET.role=='host'){paused=false;$('pm').classList.add('h');netBroadcast({t:'pause',on:0});backToRoom()}else showMenu()}});
function tipS2(i){const w=P.w,u=um(i),D=P.dmg*WPN[w].dm,m=P.max,sk=skillDmgMult(),f=x=>String(+x.toFixed(1)).replace('.',','),A=[[
['Torbellino',`Girás (podés moverte mientras) y golpeás 3 veces a todos en radio 4: <b>${nr(D*u*sk)}</b> por giro (${f(100*u)}% DA) · <b>${nr(D*3*u*sk)}</b> en total (${f(300*u)}% DA).`],
['Trance de guerra',`Durante ${rt(TRANCE.dur)} s infligís +<b>${nr(TRANCE.dealt*100*u)}%</b> de daño, recibís +<b>${nr(TRANCE.taken*100)}%</b> y te curás el <b>${nr(TRANCE.heal*100*u)}%</b> del daño recibido.`],
['Grito',`Aturde <b>${rt(2.2*u)} s</b> a los enemigos en radio ${f(7*u)} y los empuja.`]],[
['Tótem de fuego',`Dura 25 s (sin máximo de tótems). Dispara un proyectil cada ${rt(1/u)} s al enemigo más cercano (alcance ${f(17.55*u)}): <b>${nr(D*.4*u)}</b> (${f(40*u)}% DA). Al colocarlo, cada tótem de fuego lanza una nova en radio 9: <b>${nr(D*1.2)}</b> (120% DA).`],
['Tótem sanador',`Dura ${rt(6*u)} s. Cura <b>${f(3.5*u)}%</b> de la vida máx por segundo en radio ${f(5.4*u)}.`],
['Tótem de garra de piedra',`Dura ${rt(6*u)} s. Escudo de <b>${f(2*u)}%</b> de la vida máx por segundo en radio ${f(5.4*u)}. El escudo permanece al terminar el tótem.`]],[
['Lluvia de flechas',`Área de radio 4 en el cursor (máx. 12 de distancia). <b>${nr(D*6*rainUp())}</b> (${nr(600*rainUp())}% DA) de daño total por enemigo durante ${rt(3.75*rainUp())} s.`],
['Flecha penetrante',`Atraviesa a todos los enemigos en su camino (alcance ${f(24*u)}): <b>${nr(D*3.5*u)}</b> de daño.`],
['Flechas envenenadas',`Durante ${rt(30*u)} s tus golpes hacen +<b>${nr(D*.25*u)}</b> y otros +<b>${nr(D*.35*u)}</b> en ${rt(3)} s. Se acumula en el mismo enemigo.`]],[
['Raíces enredadoras',`Inmoviliza <b>${rt(3*u)} s</b> a los enemigos en radio ${f(6*u)} alrededor del cursor (máx. 14 de distancia) y les hace <b>${nr(D*3*u*sk)}</b> (300% DA) de daño en 10 pulsos durante 6 s.`],
['Rejuvenecer',`Apuntá con el cursor a un aliado para curarlo (si no, te curás a vos). Cura el <b>${f(20*u)}%</b> de la vida faltante del objetivo (vos ahora: <b>${nr((m-P.hp)*.2*u*sk)}</b>) en 60 pulsos (6 por segundo) durante 10 s. Se acumula si lo lanzás varias veces sobre el mismo objetivo.`],
['Stoneskin',`Armadura de piedra sobre el aliado bajo el cursor (si no, sobre vos). Durante ${rt(STONESKIN.dur)} s absorbe <b>${f(STONESKIN.shield*Math.max(1,u-.15)*sk)}</b> puntos de daño. Al romperse o terminar explota en radio ${f(STONESKIN.r)}: <b>${nr(D*STONESKIN.dm*u*sk)}</b> (${f(STONESKIN.dm*100*u*sk)}% DA) de daño mágico.`]],[
['Sed de sangre',`Grito de batalla en radio 8: vos y los aliados afectados robán el <b>${f(25*u)}%</b> del daño infligido como vida durante ${rt(10*u)} s.`],
['Rasgar',`3 zarpazos hacia el cursor (arco 120°, alcance 4) durante 1 s, sin frenarte: <b>${nr(D*1.5*u*sk)}</b> (150% DA) cada uno.`],
['Golpe punzante',`Mantené apretado para cargar (hasta 0,7 s) y soltá para golpear en línea recta hacia el cursor (alcance de 5 a 10 según la carga; al llegar al máximo se lanza solo): entre <b>${nr(D*u*sk)}</b> y <b>${nr(D*4*u*sk)}</b> (100–400% DA) según la carga.`]],[
['Golpe de escudo (Shield Bash)',`Golpea en 180° hacia el cursor (alcance ${f(WPN[5].rng)}): <b>${nr(bashDmg())}</b> de daño (65% de tu vida máxima + 50% DA).`],
['Círculo defensivo',`Durante ${rt(GCIR.dur)} s, un círculo de radio ${f(GCIR.r*u)} que te sigue bloquea el <b>${nr(GCIR.block*100)}%</b> del daño que reciben vos y los aliados dentro.`],
['Posición defensiva',`Durante ${rt(DSTANCE.dur)} s recibís −<b>${nr(DSTANCE.cut.melee*100)}%</b> de daño cuerpo a cuerpo, −<b>${nr(DSTANCE.cut.proj*100)}%</b> de proyectiles y −<b>${nr(DSTANCE.cut.skill*100)}%</b> de habilidades, y regenerás <b>${f(DSTANCE.regen*u)}</b> de vida por segundo.`]]][w][i];
 return `<b>${A[0]}</b><br>${A[1]}<br>Maná: <b style="color:#8fc0ff">${mcost(w,i,P.up[i])}</b> · Recarga: ${rt(CDM[i]*cdm(i)/TS)} s · Nivel ${P.up[i]} (${w==2&&i==0?'+10% daño y duración':'+15% efecto'}, −10% recarga, +35% maná por nivel)`}
