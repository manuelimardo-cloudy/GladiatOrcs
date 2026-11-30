// Pause and main menu.
function pause(){if(state=='menu'||state=='over'||chooseOn)return;
 if(NET.role=='guest'){if(GS.hostPaused)return;const pm=$('pm');if(pm.classList.contains('h')){$('pmt').textContent='Menú';$('pmb').innerHTML='<button data-a="r">Continuar<small>la partida sigue</small></button><button data-a="y">Salir de la partida<small>Volvés al menú principal</small></button>'+pmDevBtns();pm.classList.remove('h')}else pm.classList.add('h');return}
 paused=!paused;if(paused){pmShow(0);$('pm').classList.remove('h')}else $('pm').classList.add('h');if(NET.role=='host')netBroadcast({t:'pause',on:paused?1:0})}
function showMenu(keepNet){if(NET.role!='solo'&&!keepNet)netClose();exitMarket();state='menu';dirty=true;paused=chooseOn=false;lvlWait=0;$('up').classList.add('h');$('pm').classList.add('h');$('msg').style.opacity=0;$('menu').classList.add('h');$('main').classList.remove('h')}
document.querySelectorAll('#menu [data-w]').forEach(b=>b.addEventListener('pointerdown',()=>{$('menu').classList.add('h');reset(+b.dataset.w)}));
$('m-start').addEventListener('pointerdown',()=>{$('main').classList.add('h');$('menu').classList.remove('h')});
$('m-back').addEventListener('pointerdown',()=>{$('menu').classList.add('h');$('main').classList.remove('h')});
let GENDER='m',ALLY=false;
document.querySelectorAll('#gsel [data-g]').forEach(b=>b.addEventListener('pointerdown',e=>{e.stopPropagation();GENDER=b.dataset.g;document.querySelectorAll('#gsel [data-g]').forEach(x=>x.classList.toggle('on',x===b))}));
$('m-ally').addEventListener('pointerdown',()=>{ALLY=!ALLY;$('m-ally').classList.toggle('on',ALLY);$('m-ally').firstChild.textContent='🤖 Aliado de práctica (IA): '+(ALLY?'SÍ':'NO')});
$('m-opt').addEventListener('pointerdown',()=>showMsg('Opciones<br><small>Próximamente</small>',1500));
$('m-exit').addEventListener('pointerdown',()=>{try{window.close()}catch(e){}$('main').firstElementChild.innerHTML='<h1>¡Gracias por jugar!</h1><button onclick="location.reload()">Volver al menú</button>'});
