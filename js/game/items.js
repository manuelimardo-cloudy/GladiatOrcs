// Shop catalog, inventory and item tooltips.
const SHOP_CATS=[
 {id:'wpn',name:'⚔️ Armas',items:[
  {id:'w1',ic:'🗡️',n:'Filo afilado',d:'+8 daño de ataque',p:12,m:{dmg:8}},
  {id:'w2',ic:'💪',n:'Brazalete de fuerza',d:'+18 daño',p:28,m:{dmg:18}},
  {id:'w3',ic:'🔶',n:'Runa de combate',d:'+30 daño',p:52,m:{dmg:30}},
  {id:'w4',ic:'🔥',n:'Furia del gladiador',d:'+50 daño + kill cura 8 vida',p:88,m:{dmg:50,killHeal:8}}
 ]},
 {id:'arm',name:'🛡️ Armaduras',items:[
  {id:'a1',ic:'🦺',n:'Chaleco de cuero',d:'+35 vida máxima',p:14,m:{max:35,heal:35}},
  {id:'a2',ic:'👢',n:'Botas de stamina',d:'+1 barra de stamina',p:30,m:{sm:1}},
  {id:'a3',ic:'🛡️',n:'Peto de hierro',d:'+80 vida máx + -10% daño recibido',p:55,m:{max:80,heal:40,dmgReduce:.10}},
  {id:'a4',ic:'👑',n:'Armadura de campeón',d:'+150 vida máx y +2 stamina',p:95,m:{max:150,heal:75,sm:2}}
 ]},
 {id:'mag',name:'✨ Objetos mágicos',items:[
  {id:'m1',ic:'💎',n:'Cristal arcano',d:'-10% enfriamiento de habilidades',p:16,m:{cd:.9}},
  {id:'m2',ic:'🔮',n:'Orbe de poder',d:'+20% daño de habilidades',p:34,m:{skillDmg:.20}},
  {id:'m3',ic:'📕',n:'Tomo de magia',d:'-20% enfriamiento y +30% habilidades',p:60,m:{cd:.8,skillDmg:.30}},
  {id:'m4',ic:'🌟',n:'Núcleo eterno',d:'+50% habilidades y -15% enfriamiento',p:98,m:{cd:.85,skillDmg:.50}}
 ]},
 {id:'con',name:'🧪 Consumibles',items:[
  {id:'c1',n:'Poción de vida',d:'Restaura 60 vida al instante',p:10,fn:()=>{P.hp=Math.min(P.max,P.hp+60)},pm:{hp:60},rep:true},
  {id:'c5',n:'Poción de maná',d:'Restaura 60 de maná al instante',p:12,fn:()=>{P.mp=Math.min(P.mmp,P.mp+60)},pm:{mp:60},rep:true},
  {id:'c2',n:'Poción de daño',d:'+12 daño durante 60s',p:22,fn:()=>{P.dmg+=12;P.tempDmg=(P.tempDmg||0)+12;P.tempDmgT=60*TS},pm:{dmg:12},rep:true},
  {id:'c3',n:'Elixir de escudo',d:'+120 escudo al instante',p:38,fn:()=>{P.sh=(P.sh||0)+120},pm:{sh:120},rep:true},
  {id:'c4',n:'Elixir de berserker',d:'+15 daño + vel ataque 90s',p:65,fn:()=>{if(!(P.berserk>0))P.dmg+=15;P.berserk=90*TS},pm:()=>LP.berserk>0?{}:{dmg:15,berserk:1},rep:true}
 ]},
 {id:'bot',name:'👢 Zapatería',items:[
  {id:'b1',ic:'🥾',n:'Botas de viajero',d:'+8% velocidad de movimiento',p:15,m:{msB:.08}},
  {id:'b2',ic:'🩴',n:'Sandalias del viento',d:'+20% recuperación de stamina',p:20,m:{stR:.20}},
  {id:'b3',ic:'👟',n:'Botas de corredor',d:'+15% velocidad de movimiento y +15% recuperación de stamina',p:45,m:{msB:.15,stR:.15}},
  {id:'b4',ic:'⚡',n:'Botas de tormenta',d:'+25% velocidad de movimiento y +40% recuperación de stamina',p:85,m:{msB:.25,stR:.40}}
 ]}
];
const INV_MAX=6,SELL_PCT=.65,ITEM_BY_ID={};SHOP_CATS.forEach(c=>c.items.forEach(i=>ITEM_BY_ID[i.id]=i));
const sellPrice=it=>Math.round(it.p*SELL_PCT);
function inv(pl=P){return Array.isArray(pl.items)?pl.items:(pl.items=[])}
function renderInv(){const box=$('inv-slots');if(!box||!LP)return;const L=inv(LP);let h='';
 for(let i=0;i<INV_MAX;i++){const it=L[i]&&ITEM_BY_ID[L[i]];h+=it?'<div class="isl on" data-i="'+i+'">'+it.ic+'</div>':'<div class="isl"></div>'}
 if(box._h!==h){box.innerHTML=h;box._h=h}$('inv-cnt').textContent=L.length+'/'+INV_MAX}
function skillDmgMult(){return P.skillDmg||1}
function stRT(pl=P){return 4.5*TS/(1+(pl.stR||0))}
// Item description plus the real attack damage for the local player's class (base damage is scaled by WPN[w].dm).
function itemDesc(it){const pm=it.m||it.pm,m=typeof pm=='function'?pm():pm,dm=LP?WPN[LP.w].dm:1,b=m&&m.dmg;
 return it.d+(b&&dm!=1?' <i class="cls-dmg">(≈+'+Math.round(b*dm)+' daño con tu clase)</i>':'')}
function itemTip(it,shop){return '<b>'+(it.ic?it.ic+' ':'')+it.n+'</b><br>'+itemDesc(it)+(shop?'<br>Precio: <b style="color:#f5d58a">🪙'+it.p+'</b>':'')+(it.rep?'<br><i style="color:#b0a090">Consumible: se usa al instante</i>':'<br>Se vende por: <b style="color:#8fe08a">🪙'+sellPrice(it)+'</b>'+(shop?'':'<br><i style="color:#b0a090">Clic derecho para vender (en el mercado)</i>'))}
function showTipAt(el,html,side){const T2=$('tip');T2.innerHTML=html;T2.style.display='block';const r=el.getBoundingClientRect();
 if(side=='right'){T2.style.transform='none';T2.style.left=Math.min(r.right+8,innerWidth-270)+'px';T2.style.top=Math.max(8,r.top)+'px';T2.style.bottom='auto'}
 else{T2.style.transform='';T2.style.left=Math.min(Math.max(r.left+r.width/2,135),innerWidth-135)+'px';T2.style.top='auto';T2.style.bottom=(innerHeight-r.top+8)+'px'}}
function invOut(){hideTip();if(statPv&&statPv.k<0)setStatPv(null)}
function hideTip(){const T2=$('tip');T2.style.display='none';T2.style.transform=''}
{const box=$('inv-slots');
 box.addEventListener('pointerover',e=>{if(e.pointerType!='mouse')return;const s2=e.target.closest('.isl.on');if(!s2||!LP)return;const it=ITEM_BY_ID[inv(LP)[+s2.dataset.i]];if(it){showTipAt(s2,itemTip(it,false));if(state=='shop')setStatPv(it,-1)}});
 box.addEventListener('pointerleave',invOut);
 box.addEventListener('pointerout',e=>{if(!e.relatedTarget||!e.relatedTarget.closest||!e.relatedTarget.closest('.isl.on'))invOut()});
 box.addEventListener('pointerdown',e=>e.stopPropagation());
 $('inv').addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();const s2=e.target.closest('.isl.on');if(s2&&!paused&&LP)command(LP,'sell',+s2.dataset.i)})}
