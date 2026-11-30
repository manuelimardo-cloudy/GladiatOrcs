// Compact character stats grid (icon + value, tooltip on hover); previews an item's effect while hovering it in the shop.
let statPv=null,statVals=[];
function setStatPv(it){statPv=it;renderStats()}
function statSnap(pl){const C=pl===P?CDM:pl.CDM||CDM_BASE[pl.w];
 return{dmg:pl.dmg,dmgReduce:pl.dmgReduce||0,skillDmg:pl.skillDmg||1,cdF:C[0]/CDM_BASE[pl.w][0],msB:pl.msB||0,stR:pl.stR||0,killHeal:pl.killHeal||0,berserk:pl.berserk>0,pois:(pl.poisAtkBoost||0)>0}}
function statMods(s,m){const o={...s};if(!m)return o;
 for(const a of['dmg','killHeal','dmgReduce','skillDmg','msB','stR'])if(m[a])o[a]+=m[a];
 if(m.cd)o.cdF*=m.cd;if(m.berserk)o.berserk=true;return o}
const stPct=x=>nr(x*100)+'%';
// [icon, name, tooltip description, value formatter]
const STAT_ROWS=[
 ['⚔️','Daño de ataque','Daño de tu golpe básico.',(s,w)=>nr(s.dmg*WPN[w].dm)],
 ['🗡️','Velocidad de ataque','Golpes básicos por segundo.',(s,w)=>(TS/(WPN[w].cd*(w==2&&s.pois?.45:1)*(s.berserk?.7:1))).toFixed(2).replace('.',',')],
 ['✨','Daño de habilidades','Daño extra de tus habilidades.',s=>stPct(s.skillDmg-1)],
 ['⏳','Reducción de enfriamiento','Cuánto más rápido se recargan tus habilidades.',s=>stPct(1-s.cdF)],
 ['🛡️','Reducción de daño','Porcentaje del daño recibido que ignorás.',s=>stPct(s.dmgReduce)],
 ['👢','Velocidad de movimiento','Velocidad extra al moverte.',s=>stPct(s.msB)],
 ['🔋','Recarga de stamina','Segundos para recuperar una barra de stamina.',s=>rt(4.5/(1+s.stR))+'s'],
 ['🩸','Cura por baja','Vida que recuperás al matar un enemigo.',s=>nr(s.killHeal)]
];
function renderStats(){const box=$('stats');if(!box||!LP)return;
 const it=statPv,cur=statSnap(LP),m=it&&(it.m||(typeof it.pm=='function'?it.pm():it.pm)),nx=m?statMods(cur,m):null;
 let h='';statVals=STAT_ROWS.map(([ic,,,f],i)=>{const a=f(cur,LP.w),b=nx?f(nx,LP.w):a,ch=a!==b;
  h+='<div class="st-c'+(ch?' up':'')+'" data-i="'+i+'"><b>'+ic+'</b><span>'+(ch?b:a)+'</span></div>';return[a,b]});
 box.classList.toggle('pv',!!it);if(box._h!==h){box.innerHTML=h;box._h=h}}
{const box=$('stats');
 box.addEventListener('pointerover',e=>{if(e.pointerType!='mouse')return;const c=e.target.closest('.st-c');if(!c)return;const i=+c.dataset.i,[ic,n,d]=STAT_ROWS[i],[a,b]=statVals[i]||[];
  showTipAt(c,'<b>'+ic+' '+n+'</b><br>'+d+'<br>Actual: <b>'+a+'</b>'+(a!==b?' → <b style="color:#8fe08a">'+b+'</b>':''))});
 box.addEventListener('pointerleave',hideTip)}
