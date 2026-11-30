// Compact character stats grid (icon + value, tooltip on hover); previews an item's effect while hovering it
// in the shop (k=1, buying) or in the inventory while at the market (k=-1, selling): "22 (+8)" / "22 (-8)".
let statPv=null,statVals=[];
function setStatPv(it,k=1){statPv=it?{it,k}:null;renderStats()}
function pvMods(){if(!statPv)return null;const it=statPv.it;return it.m||(typeof it.pm=='function'?it.pm():it.pm)||null}
function statSnap(pl){const C=pl===P?CDM:pl.CDM||CDM_BASE[pl.w];
 return{dmg:pl.dmg,dmgReduce:pl.dmgReduce||0,skillDmg:pl.skillDmg||1,cdF:C[0]/CDM_BASE[pl.w][0],msB:pl.msB||0,stR:pl.stR||0,killHeal:pl.killHeal||0,berserk:pl.berserk>0,pois:(pl.poisAtkBoost||0)>0}}
function statMods(s,m,k=1){const o={...s};if(!m)return o;
 for(const a of['dmg','killHeal','dmgReduce','skillDmg','msB','stR'])if(m[a])o[a]+=k*m[a];
 if(m.cd)o.cdF=k>0?o.cdF*m.cd:o.cdF/m.cd;if(m.berserk&&k>0)o.berserk=true;return o}
const numFmt=(x,p)=>x.toFixed(p).replace('.',',');
// Delta badge: green when the change is good for the player, red when bad.
function deltaTag(d,p=0,unit='',lowerBetter=false){if(!d)return'';const good=(d>0)!==lowerBetter;
 return' <em class="'+(good?'dp':'dn')+'">('+(d>0?'+':'-')+numFmt(Math.abs(d),p)+unit+')</em>'}
// [icon, name, tooltip description, value(stats,weapon), decimals, unit, lower is better]
const STAT_ROWS=[
 ['⚔️','Daño de ataque','Daño de tu golpe básico.',(s,w)=>s.dmg*WPN[w].dm,0,''],
 ['🗡️','Velocidad de ataque','Golpes básicos por segundo.',(s,w)=>TS/(WPN[w].cd*(w==2&&s.pois?.45:1)*(s.berserk?.7:1)),2,''],
 ['✨','Daño de habilidades','Daño extra de tus habilidades.',s=>(s.skillDmg-1)*100,0,'%'],
 ['⏳','Reducción de enfriamiento','Cuánto más rápido se recargan tus habilidades.',s=>(1-s.cdF)*100,0,'%'],
 ['🛡️','Reducción de daño','Porcentaje del daño recibido que ignorás.',s=>s.dmgReduce*100,0,'%'],
 ['👢','Velocidad de movimiento','Velocidad extra al moverte.',s=>s.msB*100,0,'%'],
 ['🔋','Recarga de stamina','Segundos para recuperar una barra de stamina.',s=>4.5/(1+s.stR),1,'s',true],
 ['🩸','Cura por baja','Vida que recuperás al matar un enemigo.',s=>s.killHeal,0,'']
];
function renderStats(){const box=$('stats');if(!box||!LP)return;
 const cur=statSnap(LP),m=pvMods(),nx=m?statMods(cur,m,statPv.k):null;
 let h='';statVals=STAT_ROWS.map(([ic,,,f,p,u,lb],i)=>{const r=x=>+x.toFixed(p),a=r(f(cur,LP.w)),b=nx?r(f(nx,LP.w)):a,d=+(b-a).toFixed(p);
  h+='<div class="st-c'+(d?' ch':'')+'" data-i="'+i+'"><b>'+ic+'</b><span>'+numFmt(a,p)+u+deltaTag(d,p,u,lb)+'</span></div>';return[a,b,d]});
 box.classList.toggle('pv',!!m);if(box._h!==h){box.innerHTML=h;box._h=h}}
{const box=$('stats');
 box.addEventListener('pointerover',e=>{if(e.pointerType!='mouse')return;const c=e.target.closest('.st-c');if(!c)return;const i=+c.dataset.i,[ic,n,d,,p,u,lb]=STAT_ROWS[i],[a,b,dd]=statVals[i]||[];
  showTipAt(c,'<b>'+ic+' '+n+'</b><br>'+d+'<br>Actual: <b>'+numFmt(a,p)+u+'</b>'+(dd?' → <b>'+numFmt(b,p)+u+'</b>'+deltaTag(dd,p,u,lb):''))});
 box.addEventListener('pointerleave',hideTip)}
// HUD bars preview: returns the delta of each bar value for the hovered item (or null).
function barPv(pl){const m=pvMods();if(!m)return null;const k=statPv.k,max=pl.max+k*(m.max||0),
 hp=Math.min(max,pl.hp+(k>0?(m.heal||0)+(m.hp||0):0)),mp=Math.min(pl.mmp,pl.mp+(k>0?m.mp||0:0));
 return{hp:Math.ceil(hp)-Math.ceil(pl.hp),max:max-pl.max,mp:Math.floor(mp)-Math.floor(pl.mp),sh:k>0?m.sh||0:0,sm:pl.sm+k*(m.sm||0)}}
