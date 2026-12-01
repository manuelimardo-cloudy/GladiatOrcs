// Surrender / remake votes (arena, campaign online). Every connected human must say yes; any "no" or 20 s without an answer cancels it.
// Solo: just a confirm. Guests send {t:'vote',a:'sur'|'rem'|'y'|'n'} to the host, which owns the tally and broadcasts it ({t:'vote',k,by,y,n} / {t:'vote',k:'',r,why}).
const VOTE={on:0,k:'',by:'',yes:new Set(),t0:0,iv:0,view:null};
const VT_NAME={sur:'Votar rendirse',rem:'Votar reiniciar'},VT_DONE={sur:'Se han rendido',rem:'Se ha votado reiniciar'};
const voteSlots=()=>PL.filter(p=>!p.bot&&!p.gone).map(p=>p.slot);
const voteCan=()=>(state=='play'||state=='rest'||state=='shop')&&!REPLAY.on;
function voteUI(){if(VOTE.view)return VOTE.view;const d=document.createElement('div');d.id='vt';
 d.style.cssText='position:fixed;bottom:20px;right:32px;z-index:9;background:#14110f;border:2px solid #c9a24b;border-radius:8px;padding:10px 16px;text-align:center;color:#eee;display:none;font:inherit';
 d.innerHTML='<div class="vt-t"></div><div class="vt-b" style="display:flex;gap:8px;justify-content:center;margin-top:8px"></div>';document.body.appendChild(d);
 d.addEventListener('pointerdown',e=>{e.stopPropagation();const b=e.target.closest('button');if(b)voteAnswer(b.dataset.a=='y')});
 return VOTE.view=d}
function voteDraw(k,by,yes,n){const d=voteUI();if(!k){d.style.display='none';return}
 const mine=yes.includes(NET.slot),t=d.querySelector('.vt-t'),b=d.querySelector('.vt-b');
 t.innerHTML='🗳 <b>'+VT_NAME[k]+'</b><br><small>Votos a favor: '+yes.length+'/'+n+'</small>';
 b.innerHTML=mine?'<button data-a="n">Cancelar</button>':'<button data-a="y">Sí</button><button data-a="n">No</button>';d.style.display=''}
// Host
function voteSync(){const y=[...VOTE.yes],n=voteSlots().length;netBroadcast({t:'vote',k:VOTE.k,by:VOTE.by,y,n});voteDraw(VOTE.k,VOTE.by,y,n)}
function voteEnd(ok,why){if(!VOTE.on)return;const k=VOTE.k;clearInterval(VOTE.iv);VOTE.on=0;VOTE.k='';netBroadcast({t:'vote',k:'',r:ok?1:0,msg:ok?VT_DONE[k]:''});voteDraw('');
 if(!ok||!voteCan())return;
 showMsg(VT_DONE[k],1800);
 if(k=='sur')backToRoom();else remakeNow()}
function voteCheck(){if(!VOTE.on)return;const s=voteSlots();if(!voteCan())return voteEnd(0,'Votación cancelada');
 if(!s.includes(VOTE.starter))return voteEnd(0,'Votación cancelada');
 if(s.every(x=>VOTE.yes.has(x)))voteEnd(1);else if(performance.now()-VOTE.t0>20000)voteEnd(0,'Votación expirada')}
function voteOpen(k,slot){if(VOTE.on||!VT_NAME[k]||!voteCan()||!voteSlots().includes(slot))return;
 const pl=PL.find(o=>o.slot==slot);VOTE.on=1;VOTE.k=k;VOTE.starter=slot;VOTE.by=plName(pl);VOTE.yes=new Set([slot]);VOTE.t0=performance.now();
 clearInterval(VOTE.iv);VOTE.iv=setInterval(voteCheck,500);voteSync();voteCheck()}
function voteCast(slot,yes){if(!VOTE.on||!voteSlots().includes(slot))return;
 if(!yes){return voteEnd(0)}
 VOTE.yes.add(slot);voteSync();voteCheck()}
function voteHostRecv(slot,m){if(!rl(slot,'vote',2,3))return;
 if(m.a=='sur'||m.a=='rem')voteOpen(m.a,slot);else if(m.a=='y'||m.a=='n')voteCast(slot,m.a=='y')}
// Guest: tally from the host
function voteGuestRecv(m){if(m.k&&VT_NAME[m.k]&&Array.isArray(m.y)){voteDraw(m.k,String(m.by||'').slice(0,16).replace(/[<>&"']/g,''),m.y.filter(Number.isInteger),m.n|0);return}
 voteDraw('');if(m.r&&m.msg)showMsg(String(m.msg).slice(0,40).replace(/[<>&"']/g,''),1800)}
// Local player asks for a vote / answers one.
function voteAnswer(yes){if(NET.role=='host')voteCast(NET.slot,yes);else if(NET.role=='guest')netSend(NET.conn,{t:'vote',a:yes?'y':'n'})}
function voteRequest(k){if(!voteCan())return;
 if(VOTE.on||(NET.role=='guest'&&VOTE.view&&VOTE.view.style.display!='none'))return showMsg('Ya hay una votación en curso',1800);
 const solo=!ONLINE()||(NET.role=='host'&&voteSlots().length<2);
 if(solo&&!confirm(k=='sur'?'¿Rendirte y volver al menú principal?':'¿Reiniciar la partida?'))return;
 if(!voteCan())return;
 if(!ONLINE()){if(k=='sur')showMenu();else reset(P.w);return}
 if(NET.role=='host')voteOpen(k,NET.slot);else netSend(NET.conn,{t:'vote',a:k})}
