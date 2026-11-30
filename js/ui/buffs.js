// Buff indicator.
const BF={};let bfHover=null;
function buffList(){const L=[],s=x=>dec(x/TS),f1=rt;
 if(P.rjs&&P.rjs.length){const R=P.rjs,left=R.reduce((a,r)=>a+r.per*r.n,0),tt=Math.max(...R.map(r=>(r.n-1)*r.iv+r.t)),ps=R.reduce((a,r)=>a+r.per,0);L.push({id:'rj',ic:'🌿',n:'Rejuvenecer'+(R.length>1?' ×'+R.length:''),v:'+'+nr(left),t:tt,T:10*TS,c:'#9cff7a',tip:`<b>Rejuvenecer</b>${R.length>1?' ('+R.length+' acumulados)':''}<br>Curación restante: <b>${nr(left)}</b> de vida (${f1(ps)} por pulso, 6 pulsos por segundo).<br>Restante: ${s(tt)} s`})}
 if(P.pois>0){const u=um(2);L.push({id:'po',ic:'🧪',n:'Veneno',v:'',t:P.pois,T:30*TS*u,c:'#6fe04a',tip:`<b>Flechas envenenadas</b><br>Tus flechas hacen +<b>${nr(P.dmg*1.35*.25*u)}</b> de daño y envenenan por <b>${nr(P.dmg*1.35*.35*u)}</b> durante 3 s.<br>Restante: ${s(P.pois)} s`})}
 if(P.w==2&&P.poisAtkBoost>0)L.push({id:'pa',ic:'⚡',n:'Frenesí',v:'−55%',t:P.poisAtkBoost,T:7,c:'#ffd24a',tip:`<b>Frenesí venenoso</b><br>Tu ataque básico recarga un 55% más rápido.<br>Restante: ${s(P.poisAtkBoost)} s`});
 if(P.inHeal){const t=P.inHeal,rate=P.max*.035*um(1);L.push({id:'th',ic:'💚',n:'Tótem sanador',v:'+'+f1(rate)+'/s',t:t.life,T:t.life_total,c:'#4cd964',tip:`<b>Tótem sanador</b><br>Curás <b>${f1(rate)}</b> de vida por segundo dentro de su radio.<br>Curación restante: <b>${nr(rate*t.life/TS)}</b><br>Restante: ${s(t.life)} s`})}
 if(P.inStone){const t=P.inStone,rate=60*um(2)*TS/(t.life_total||3.6);L.push({id:'ts',ic:'🪨',n:'Garra de piedra',v:'+'+f1(rate)+'/s',t:t.life,T:t.life_total,c:'#9aa0a8',tip:`<b>Tótem de garra de piedra</b><br>Ganás <b>${f1(rate)}</b> de escudo por segundo dentro de su radio.<br>Escudo restante por ganar: <b>${nr(rate*t.life/TS)}</b><br>Restante: ${s(t.life)} s`})}
 if(P.sh>=1)L.push({id:'sh',ic:'🛡',n:'Escudo',v:''+nr(P.sh),t:null,c:'#6ab0ff',tip:`<b>Escudo</b><br>Absorbe los próximos <b>${nr(P.sh)}</b> de daño. Dura hasta agotarse.`});
 if(P.tempDmgT>0)L.push({id:'td',ic:'🗡',n:'Poción de daño',v:'+'+P.tempDmg,t:P.tempDmgT,T:60*TS,c:'#ff8a50',tip:`<b>Poción de daño</b><br>+<b>${P.tempDmg}</b> de daño.<br>Restante: ${s(P.tempDmgT)} s`});
 if(P.berserk>0)L.push({id:'bk',ic:'🔥',n:'Berserker',v:'+15',t:P.berserk,T:90*TS,c:'#ff5a4a',tip:`<b>Elixir de berserker</b><br>+<b>15</b> de daño y −30% de recarga del ataque básico.<br>Restante: ${s(P.berserk)} s`});
 if(P.ls>0)L.push({id:'ls',ic:'🩸',n:'Sed de sangre',v:nr((P.lsr||0)*100)+'%',t:P.ls,T:10*TS*um(0),c:'#ff3030',tip:`<b>Sed de sangre</b><br>Robás el <b>${nr((P.lsr||0)*100)}%</b> del daño que infligís como vida.<br>Restante: ${s(P.ls)} s`});
 return L}
function renderBuffs(){const L=buffList(),box=$('buffs'),seen={};
 for(const b of L){seen[b.id]=1;let el=BF[b.id];if(!el){el=document.createElement('div');el.className='bf';el.innerHTML='<b></b><span></span><em></em><i></i>';const id=b.id;el.addEventListener('pointerenter',()=>bfHover=id);el.addEventListener('pointerleave',()=>{bfHover=null;TP.style.display='none'});box.appendChild(el);BF[id]=el}
  const c=el.children;txt(c[0],b.ic);txt(c[1],b.n+(b.v?' '+b.v:''));txt(c[2],b.t!=null?Math.ceil(b.t/TS)+'s':'');css(c[3],'width',(b.t!=null?Math.max(0,Math.min(1,b.t/b.T))*100:100).toFixed(1)+'%');css(c[3],'background',b.c);
  if(bfHover==b.id){TP.innerHTML=b.tip;TP.style.display='block';const r=el.getBoundingClientRect();TP.style.bottom='auto';TP.style.top=(r.bottom+6)+'px';TP.style.left=Math.min(innerWidth-140,r.left+r.width/2)+'px'}}
 for(const id in BF)if(!seen[id]){if(bfHover==id){bfHover=null;TP.style.display='none'}BF[id].remove();delete BF[id]}}
