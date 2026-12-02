// Shop catalog (built from tienda.js), item effects, inventory and item tooltips.
// Los objetos se editan en tienda.js (raíz del juego), no acá. Este archivo traduce y valida esa tabla.
const tiendaError=m=>{if(typeof gameError=='function')gameError('tienda.js: '+m);else console.error('tienda.js: '+m)};
const ITEM_STATS={dano:'dmg',poder:'ap',fuerza:'str',agilidad:'agi',inteligencia:'int',defensa:'def',vida:'max',mana:'mmp',velMov:'msB',velAtaque:'as',vidaPorSegundo:'hpR',manaPorSegundo:'mpR',regenMana:'mpRp',experiencia:'xpB',bloqueo:'block',manaPorGolpe:'manaHit',roboVidaAura:'vamp',danoAura:'banner'};
// tipo en tienda.js: [clave en ACTIVES, {dato en tienda.js: nombre interno}, datos obligatorios]
const ITEM_ACTS={
 pocion:['potion',{vida:'hp',mana:'mp'},[]],
 regeneracion:['regen',{duracion:'t',vida:'hp',mana:'mp'},['duracion']],
 cargas:['charges',{manaPorCarga:'per',cargasMax:'max'},['manaPorCarga','cargasMax']],
 curar:['heal',{porcentaje:'pct'},['porcentaje']],
 rodar:['roll',{duracion:'t'},['duracion']],
 flash:['flash',{distancia:'dist'},['distancia']]
};
const isNum=v=>typeof v=='number'&&isFinite(v);
// Reemplaza {dato} y {dato%} en los textos por los números del objeto.
const itemText=(s,o,id)=>String(s||'').replace(/\{(\w+)(%?)\}/g,(all,k,p)=>{const v=o.activa?.[k]??o.stats?.[k]??(k=='BLOQUEO_REDUCE'?BLOQUEO_REDUCE:undefined);
 if(!isNum(v)){tiendaError(id+': el texto usa '+all+' pero no existe ese número');return all}
 return String(p?Math.round(v*1000)/10:v).replace('.',',')+p});
function buildItem(o){const it={id:o.id,ic:o.icono||'',n:o.nombre||o.id,p:o.precio};
 if(!isNum(it.p)||it.p<0){tiendaError(o.id+': falta "precio" o no es un número');it.p=9999}
 for(const k in o.stats||{}){const v=o.stats[k];
  if(!ITEM_STATS[k])tiendaError(o.id+': no existe el stat "'+k+'"');else if(!isNum(v))tiendaError(o.id+': "'+k+'" no es un número');else(it.m||(it.m={}))[ITEM_STATS[k]]=v}
 if(o.texto)it.x=itemText(o.texto,o,o.id);
 const a=o.activa;
 if(a){const def=ITEM_ACTS[a.tipo];
  if(!def)tiendaError(o.id+': no existe el tipo de activa "'+a.tipo+'"');
  else{const[k,names,req]=def,act={k,cd:a.recarga,d:itemText(a.texto,o,o.id)};let ok=isNum(a.recarga);
   if(k=='regen')act.hp=act.mp=0;
   for(const f in a){if(f=='tipo'||f=='recarga'||f=='texto')continue;if(!names[f])tiendaError(o.id+': la activa "'+a.tipo+'" no usa "'+f+'"');else if(!isNum(a[f]))ok=false;else act[names[f]]=a[f]}
   if(ok&&req.every(f=>isNum(a[f])))it.act=act;else tiendaError(o.id+': faltan números en "activa" (se desactivó)')}}
 if(o.consumible){it.rep=true;if(!it.act||it.m)tiendaError(o.id+': un consumible necesita "activa" y no puede tener "stats"')}
 return it}
if(TIENDA.length!=5)tiendaError('tiene que haber exactamente 5 categorías (una por vendedor)');
const SHOP_CATS=TIENDA.map(c=>({id:c.id,name:c.nombre,items:c.objetos.map(buildItem)}));
const INV_MAX=6,SELL_PCT=AJUSTES_TIENDA.venta,AURA_R=AJUSTES_TIENDA.radioAura,ITEM_BY_ID={};
SHOP_CATS.forEach(c=>c.items.forEach(i=>{if(ITEM_BY_ID[i.id])tiendaError('hay dos objetos con el id "'+i.id+'"');ITEM_BY_ID[i.id]=i}));
const sellPrice=it=>Math.round(it.p*SELL_PCT);
function inv(pl=P){return Array.isArray(pl.items)?pl.items:(pl.items=[])}
const hasItem=(pl,id)=>inv(pl).includes(id);
// Sum of one item stat over everything the player owns (for effects that are not stored on the player).
const itemSum=(pl,key)=>inv(pl).reduce((a,id)=>a+(ITEM_BY_ID[id]?.m?.[key]||0),0);

// --- Auras (no se acumulan entre jugadores). Los invitados reciben el resultado en pl.au. ---
function auraVal(pl,key){if(NET.role=='guest')return pl.au?pl.au[key=='banner'?0:1]:0;
 let v=0;for(const o of PL){if(o.down||o.gone||!ally(o,pl)||key=='vamp'&&dist(o.p,pl.p)>AURA_R)continue;v=Math.max(v,itemSum(o,key))}return v}

// --- Activas. Devuelven false si no se pudieron usar (no gastan recarga). ---
const noMove=()=>{if(state=='play'||state=='rest')return false;if(P===LP)pop(P.p,'Solo en combate','#e07050');return true};
const ACTIVES={
 potion(a){if(a.hp){if(P.hp>=P.max)return false;const h=Math.min(a.hp,P.max-P.hp);P.hp+=h;healShow(P,h)}
  if(a.mp){if(P.mp>=P.mmp)return false;P.mp=Math.min(P.mmp,P.mp+a.mp);pop(P.p,'+'+a.mp+' maná','#7fb0ff')}
  burst(P.p,a.hp?0x6fe07a:0x7fb0ff,10);V_('drink',pid(),a.hp?1:0);ifx(a.hp&&a.mp?'regen':a.hp?'hp':'mp',P.p.x,P.p.z);SFX.potion();return true},
 regen(a,it){P.regs=(P.regs||[]).filter(r=>r.id!=it.id);P.regs.push({id:it.id,t:a.t*TS,hp:a.hp,mp:a.mp});ring(P.p.x,P.p.z,2,a.hp?0x6fe07a:0x7fb0ff);V_('regen',pid(),a.hp?1:0);ifx(a.hp?'regen':'regenmp',P.p.x,P.p.z);SFX.regen();return true},
 charges(a){const n=P.chrg||0;if(!n||P.mp>=P.mmp)return false;P.mp=Math.min(P.mmp,P.mp+n*a.per);P.chrg=0;pop(P.p,'+'+n*a.per+' maná','#7fb0ff');ring(P.p.x,P.p.z,2,0x7fb0ff);V_('charge',pid());ifx('charges',P.p.x,P.p.z,n);SFX.charges();return true},
 heal(a){let tg=P;if(ptype=='mouse'){let bd=2.5;for(const o of PL){if(o===P||o.down||o.gone||!ally(o,P))continue;const q=Math.hypot(o.p.x-CUR.x,o.p.z-CUR.z);if(q<bd){bd=q;tg=o}}}
  if(tg.hp>=tg.max)return false;const h=Math.round(tg.max*a.pct);{const n=Math.min(h,tg.max-tg.hp);tg.hp+=n;healShow(tg,n)}ring(tg.p.x,tg.p.z,2.5,0x9cff7a);V_('mend',pid(tg));ifx('heal',tg.p.x,tg.p.z);if(tg!==P)ifx('link',P.p.x,P.p.z,tg.p.x,tg.p.z);SFX.heal();return true},
 roll(a){if(noMove())return false;aimCur(.2);const d=aimPoint(6,6),v=V(d.x-P.p.x,0,d.z-P.p.z);
  P.dashV=v.lengthSq()>.01?v.normalize():V(Math.sin(P.g.rotation.y),0,Math.cos(P.g.rotation.y));
  P.dash=.18;P.inv=P.unt=a.t*TS;P.dest=null;ring(P.p.x,P.p.z,1.6,0xc8b090);V_('roll',pid());ifx('roll',P.p.x,P.p.z);SFX.roll();return true},
 flash(a){if(noMove())return false;aimCur(.2);const t=aimPoint(a.dist,a.dist),dx=t.x-P.p.x,dz=t.z-P.p.z,d=Math.hypot(dx,dz);if(d<.5)return false;
  // si el destino está ocupado, retrocede por la línea hasta el primer punto libre
  for(let k=d;k>.5;k-=.5){const x=P.p.x+dx/d*k,z=P.p.z+dz/d*k;if(Math.hypot(x,z)>AR-1||!ptFree(x,z,PCR))continue;
   V_('blink',P.p.x,P.p.z,x,z);ifx('flash',P.p.x,P.p.z,x,z);burst(P.p,0xffe040,14);ring(P.p.x,P.p.z,1.5,0xffe040);P.p.x=x;P.p.z=z;P.dest=null;burst(P.p,0xffe040,14);ring(x,z,1.5,0xffe040);SFX.flash();return true}
  return false}
};
const itemCd=(pl,id)=>pl.icd&&pl.icd[id]||0;
function useItem(idx){if(NET.role=='guest'||!canAct()||P.down||P.cube>0||windBusy(P))return;const L=inv(),id=L[idx],it=ITEM_BY_ID[id];if(!it||!it.act||itemCd(P,id)>0)return;
 if(!ACTIVES[it.act.k](it.act,it))return;
 (P.icd||(P.icd={}))[id]=it.act.cd*TS;if(it.rep)L.splice(idx,1);
 if(P===LP){hideTip();renderInv()}}
// Recargas y regeneración de objetos, por jugador y por cuadro.
function itemTick(dt){const s=dt/TS;
 if(P.icd)for(const k in P.icd){P.icd[k]-=dt;if(P.icd[k]<=0)delete P.icd[k]}
 if(P.unt>0)P.unt-=dt;
 let hp=P.hpR||0,mp=0;
 if(P.regs&&P.regs.length){for(const r of P.regs){const k=Math.min(dt,r.t)/dt;hp+=r.hp*k;mp+=r.mp*k;r.t-=dt}P.regs=P.regs.filter(r=>r.t>0)}
 // Only timed regen items pop healing numbers, not the passive per-second regeneration (P.hpR).
 const h=Math.min(P.max,P.hp+hp*s)-P.hp,timed=hp-(P.hpR||0);P.hp+=h;if(timed>0&&!P.down)healShow(P,h*timed/hp);P.mp=Math.min(P.mmp,P.mp+mp*s)}
// Maná por segundo: base de la clase (CLASES, más lo ganado por nivel) aumentada por mpRp, más el plano de los objetos.
const manaRegen=pl=>(pl.mpBase||0)*(1+(pl.mpRp||0))+(pl.mpR||0);
// Regeneración por segundo desglosada [origen, valor]: la leen las barras de vida y maná y su tooltip.
const stanceRegen=pl=>pl.dstT>0?pl.dstH*arHeal():0,potionRegen=(pl,k)=>(pl.regs||[]).reduce((a,r)=>a+(r[k]||0),0);
const hpRegenParts=pl=>[['Base, atributos y objetos',pl.hpR||0],['Pociones',potionRegen(pl,'hp')],['Posición defensiva',stanceRegen(pl)]];
const mpRegenParts=pl=>[['Base, atributos y objetos',manaRegen(pl)],['Pociones',potionRegen(pl,'mp')],['Canción: flujo',druidMana(pl)]];
const regenSum=L=>L.reduce((a,r)=>a+r[1],0);
// Cargas del amuleto al lanzar un hechizo.
function onCast(){if(!hasItem(P,'amuleto_mana'))return;P.chrg=Math.min(ITEM_BY_ID.amuleto_mana.act?.max||0,(P.chrg||0)+1)}

// --- Inventario ---
// Mueve el objeto de la casilla a a la b: si b tiene un objeto se intercambian, si está vacía va al final.
function moveItem(a,b){const L=inv();if(a==b||a<0||a>=L.length||b<0||b>=INV_MAX)return;
 if(b<L.length)[L[a],L[b]]=[L[b],L[a]];else L.push(L.splice(a,1)[0]);
 if(P===LP)renderInv()}
// Teclas extra (Q/E) asignadas a objetos activos: pasá el mouse sobre el objeto y tocá la tecla. Se guardan por id en este navegador.
const BIND_K=['q','e'];let invHover=-1,BIND={};try{BIND=JSON.parse(localStorage.getItem('gcsBind')||'{}')||{}}catch(_){}
const bindOf=id=>BIND_K.find(k=>BIND[k]==id);
function bindKey(k){if(invHover<0||!LP||SPEC)return false;const id=inv(LP)[invHover],it=ITEM_BY_ID[id];if(!it||!it.act)return false;
 const had=BIND[k]==id;for(const q of BIND_K)if(BIND[q]==id)delete BIND[q];if(!had)BIND[k]=id;
 try{localStorage.setItem('gcsBind',JSON.stringify(BIND))}catch(_){}
 renderInv();const el=$('inv-slots').children[invHover];if(el)showTipAt(el,itemTip(it,false));SFX.coin();return true}
// Índice en el inventario del objeto asignado a la tecla k, o -1.
const boundIdx=k=>BIND[k]&&LP?inv(LP).indexOf(BIND[k]):-1;
function renderInv(){const box=$('inv-slots');if(!box||!LP)return;const L=inv(viewPl());let h='';
 for(let i=0;i<INV_MAX;i++){const it=L[i]&&ITEM_BY_ID[L[i]],bk=it&&bindOf(it.id);h+=it?'<div class="isl on'+(it.act?' act':'')+'" data-i="'+i+'">'+it.ic+(it.act?'<small>'+(i+4)+(bk?' <b>'+bk.toUpperCase()+'</b>':'')+'</small><em></em><u></u>':'')+'</div>':'<div class="isl"></div>'}
 if(box._h!==h){box.innerHTML=h;box._h=h}$('inv-cnt').textContent=L.length+'/'+INV_MAX;invTick()}
// Actualiza recarga y cargas sin reconstruir las casillas.
function invTick(){const box=$('inv-slots');if(!box||!LP)return;const who=viewPl(),L=inv(who);
 for(const el of box.children){const it=ITEM_BY_ID[L[el.dataset.i]];if(!it||!it.act)continue;const cd=itemCd(who,it.id),u=el.querySelector('u'),em=el.querySelector('em');if(!u)continue;
  css(u,'height',(Math.max(0,Math.min(1,cd/(it.act.cd*TS)))*100).toFixed(0)+'%');
  txt(em,cd>TS?''+Math.ceil(cd/TS):it.act.k=='charges'?'×'+(who.chrg||0):'')}}
function skillDmgMult(){return P.skillDmg||1}
function stRT(pl=P){return PERSONAJE.dashRecarga*TS/(1+(pl.stR||0))}

// --- Textos ---
const pct=v=>Math.round(v*100)+'%';
function statText(m){const L=[];if(!m)return L;
 if(m.msB)L.push('+'+pct(m.msB)+' velocidad de movimiento');
 if(m.dmg)L.push('+'+m.dmg+' daño de ataque');
 if(m.ap)L.push('+'+m.ap+' poder de habilidad');
 if(m.str)L.push('+'+m.str+' fuerza');
 if(m.agi)L.push('+'+m.agi+' agilidad');
 if(m.int)L.push('+'+m.int+' inteligencia');
 if(m.def)L.push('+'+m.def+' defensa');
 if(m.max)L.push('+'+m.max+' vida máxima');
 if(m.as)L.push('+'+pct(m.as)+' velocidad de ataque');
 if(m.mmp)L.push('+'+m.mmp+' maná máximo');
 if(m.hpR)L.push('+'+m.hpR+' vida por segundo');
 if(m.mpR)L.push('+'+m.mpR+' maná por segundo');
 if(m.mpRp)L.push('+'+pct(m.mpRp)+' regeneración de maná');
 if(m.manaHit)L.push('cada ataque restaura '+m.manaHit+' de maná');
 if(m.xpB)L.push('+'+pct(m.xpB)+' experiencia recibida');
 return L}
function itemDesc(it){const L=statText(it.m);
 let h=L.join(', ');if(h)h=h[0].toUpperCase()+h.slice(1);
 if(it.x)h+=(h?'. ':'')+it.x;
 if(it.act)h+=(h?'. ':'')+'<b class="act-tag">Activa:</b> '+it.act.d+(it.rep?'':' (recarga '+it.act.cd+' s)');
 return h}
function itemTip(it,shop){const i=shop?-1:inv(viewPl()).indexOf(it.id);
 return '<b>'+it.ic+' '+it.n+'</b><br>'+itemDesc(it)+(shop?'<br>Precio: <b style="color:#f5d58a">🪙'+it.p+'</b>':'')+(it.rep?'<br><i style="color:#b0a090">Consumible: se gasta al usarlo</i>':'')+(it.act&&!shop?'<br><i style="color:#8fc0ff">Usar: tecla '+(i+4)+(bindOf(it.id)?', '+bindOf(it.id).toUpperCase():'')+' o clic</i><br><i style="color:#b0a090">Tocá Q o E con el mouse encima para asignar esa tecla</i>':'')+'<br>Se vende por: <b style="color:#8fe08a">🪙'+sellPrice(it)+'</b>'+(shop?'':'<br><i style="color:#b0a090">Clic derecho para vender (en el mercado)</i>')}
function showTipAt(el,html,side){const T2=$('tip');T2.innerHTML=html;T2.style.display='block';const r=el.getBoundingClientRect();
 if(side=='left'){T2.style.transform='none';T2.style.left=Math.max(8,r.left-8-T2.offsetWidth)+'px';T2.style.top=Math.max(8,Math.min(r.top,innerHeight-T2.offsetHeight-8))+'px';T2.style.bottom='auto'}
 else if(side=='right'){T2.style.transform='none';T2.style.left=Math.min(r.right+8,innerWidth-270)+'px';T2.style.top=Math.max(8,r.top)+'px';T2.style.bottom='auto'}
 else{T2.style.transform='';T2.style.left=Math.min(Math.max(r.left+r.width/2,135),innerWidth-135)+'px';T2.style.top='auto';T2.style.bottom=(innerHeight-r.top+8)+'px'}}
function invOut(){hideTip();if(statPv&&statPv.k<0)setStatPv(null)}
function hideTip(){const T2=$('tip');T2.style.display='none';T2.style.transform=''}
{const box=$('inv-slots');
 box.addEventListener('pointerover',e=>{if(e.pointerType!='mouse')return;const s2=e.target.closest('.isl.on');invHover=s2?+s2.dataset.i:-1;if(drag&&drag.gh)return;if(!s2||!LP)return;const it=ITEM_BY_ID[inv(viewPl())[+s2.dataset.i]];if(it){showTipAt(s2,itemTip(it,false));if(state=='shop')setStatPv(it,-1)}});
 box.addEventListener('pointerleave',()=>{invHover=-1;invOut()});
 box.addEventListener('pointerout',e=>{if(!e.relatedTarget||!e.relatedTarget.closest||!e.relatedTarget.closest('.isl.on'))invOut()});
 // Clic en un objeto activo lo usa; arrastrarlo a otra casilla lo mueve (intercambia si está ocupada).
 let drag=null;
 const dragEnd=()=>{if(!drag)return;if(drag.gh)drag.gh.remove();drag.el.classList.remove('drag');box.querySelectorAll('.drop').forEach(x=>x.classList.remove('drop'));drag=null};
 const slotAt=e=>{const t=document.elementFromPoint(e.clientX,e.clientY);return t&&t.closest&&t.closest('#inv-slots .isl')};
 box.addEventListener('pointerdown',e=>{e.stopPropagation();const s2=e.target.closest('.isl.on');if(!s2||e.button!=0||paused||!LP||SPEC)return;dragEnd();
  drag={el:s2,i:+s2.dataset.i,x:e.clientX,y:e.clientY,id:e.pointerId,gh:null};try{box.setPointerCapture(e.pointerId)}catch(_){}});
 box.addEventListener('pointermove',e=>{if(!drag||e.pointerId!=drag.id)return;
  if(!drag.gh){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
   const g=drag.gh=document.createElement('div');g.className='isl on inv-ghost';g.textContent=drag.el.firstChild.textContent;document.body.appendChild(g);drag.el.classList.add('drag');hideTip();setStatPv(null)}
  css(drag.gh,'left',e.clientX+'px');css(drag.gh,'top',e.clientY+'px');
  const t=slotAt(e);box.querySelectorAll('.drop').forEach(x=>{if(x!==t)x.classList.remove('drop')});if(t&&t!==drag.el)t.classList.add('drop')});
 box.addEventListener('pointerup',e=>{if(!drag||e.pointerId!=drag.id)return;const d=drag;
  if(d.gh){const t=slotAt(e),b=t?[...box.children].indexOf(t):-1;if(b>=0&&b!=d.i&&!paused)command(LP,'move',{a:d.i,b})}
  else if(d.el.classList.contains('act')&&!paused)command(LP,'use',{i:d.i});
  dragEnd()});
 box.addEventListener('pointercancel',dragEnd);
 $('inv').addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();const s2=e.target.closest('.isl.on');if(s2&&!paused&&LP)command(LP,'sell',+s2.dataset.i)})}
