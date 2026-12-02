// Market room, vendors and shop flow.
// Layout in screen coordinates (u = right, v = up) around the plaza centre (MX,0): the camera looks diagonally.
const mktW=(u,v)=>({x:(u-v)*Math.SQRT1_2,z:-(u+v)*Math.SQRT1_2});
const mktArc=(deg,r)=>mktW(Math.sin(deg*Math.PI/180)*r,Math.cos(deg*Math.PI/180)*r);
// Five shops evenly spaced on an arc, with lamp posts between them.
const MX=300,MKT_POS=[-96,-48,0,48,96].map(a=>mktArc(a,10)),MKT_LAMPS=[-72,-24,24,72].map(a=>{const p=mktArc(a,11.8);return[p.x,p.z]}),MKT_FOCUS=mktW(0,-9),MKT_FOUNT=mktW(0,-7.5),MKT_N=['⚔️ Armería','🛡️ Armaduras','✨ Arcano','🧪 Alquimista','👢 Zapatería'],MKT_C=[0xd05030,0x4080d0,0xa060e0,0x50c050,0xc08a3a],VND=[];
// Arrival spot of the i-th player: a row in front of the central mosaic.
const marketSpawn=(pl,i)=>{const q=mktW((i%2?1:-1)*Math.ceil(i/2)*1.6,1.5);pl.p.set(MX+q.x,0,q.z)};
let nearVendor=-1,vDismiss=-1;
function enterMarket(){
 for(const pl of PL)addGold(GD.length,pl);wipe(GD);
 wipe(AW,a=>a.m);
 PL.forEach((pl,i)=>{marketSpawn(pl,i);pl.dest=null;pl.tg=null;if(pl.down&&!pl.gone){pl.down=false;pl.rev=0;pl.hp=pl.max*.3;withP(pl,unDown);pl.g.userData.sel.material.color.setHex(pl.col)}});camF.copy(LP.p);nearVendor=vDismiss=-1}
function exitMarket(){shopWarn(false);for(const pl of PL)pl.sold=null;undoBtn();$('shopbar').classList.add('h');$('vendor').classList.add('h');for(let i=0;i<MKT_POS.length;i++){const el=$('vl'+i);css(el,'display','none');el._h=null}nearVendor=vDismiss=-1}
function hideVendor(){$('vendor').classList.add('h');hideTip();setStatPv(null)}
// Re-render the vendor panel if it is open (after gold or inventory changes).
function refreshVendor(){if(state=='shop'&&nearVendor>=0&&!$('vendor').classList.contains('h'))showVendorItems(nearVendor)}
function showVendorItems(ci){hideTip();setStatPv(null);const box=$('vendor-box'),cat=SHOP_CATS[ci];box.innerHTML='<h3>'+cat.name+'</h3>';box.style.setProperty('--shop','#'+MKT_C[ci].toString(16).padStart(6,'0'));
 const L=inv(LP),full=L.length>=INV_MAX;
 cat.items.forEach(it=>{
  const isBought=!it.rep&&L.includes(it.id),noRoom=!isBought&&full;
  const d=document.createElement('div');d.className='shop-item'+(isBought?' bought':'');
  d.dataset.id=it.id;d.addEventListener('pointerenter',e=>{if(e.pointerType!='mouse')return;showTipAt(d,itemTip(it,true),'right');if(!isBought)setStatPv(it)});d.addEventListener('pointerleave',()=>{hideTip();setStatPv(null)});
  d.innerHTML='<i class="ic">'+(it.ic||'')+'</i><b>'+it.n+'</b><span>'+itemDesc(it)+'</span><div class="price'+(LP.gold>=it.p&&!noRoom?'':' cant')+'">'+(isBought?'✓ En tu inventario':noRoom?'🎒 Inventario lleno · 🪙'+it.p:'🪙'+it.p)+'</div>';
  if(!isBought)d.addEventListener('pointerdown',e=>{e.stopPropagation();command(LP,'buy',it)});
  box.appendChild(d)});
 const sh=document.createElement('span');sh.className='sell-empty sell-h';sh.textContent='💡 Clic derecho en un objeto de tu inventario para venderlo ('+Math.round(SELL_PCT*100)+'% del precio)';box.appendChild(sh);
 $('vendor').classList.remove('h');goldHud()}
function sellItem(idx){if(NET.role=='guest')return;const L=inv(),id=L[idx],it=ITEM_BY_ID[id];if(!it)return;if(state!='shop'){pop(P.p,'Solo podés vender en el mercado','#e07050');return}
 applyMods(it.m,-1);L.splice(idx,1);if(id=='mana_amulet')P.chrg=0;const g=sellPrice(it);addGold(g);(P.sold||(P.sold=[])).push({id,g,i:idx});
 pop(P.p,'+🪙'+g,'#f5d58a');SFX.coin();hideTip();setStatPv(null);if(P===LP)afterInvChange()}
// Buys back the last item sold during this market visit, for the same gold it was sold for.
function undoSell(){if(NET.role=='guest'||state!='shop')return;const s=P.sold&&P.sold[P.sold.length-1],it=s&&ITEM_BY_ID[s.id];if(!it)return;const L=inv();
 if(P.gold<s.g){pop(P.p,'No tenés oro suficiente','#e07050');return}
 if(L.length>=INV_MAX){pop(P.p,'Inventario lleno','#e07050');return}
 P.sold.pop();addGold(-s.g);applyMods(it.m,1);L.splice(Math.min(s.i,L.length),0,s.id);
 pop(P.p,'↩ '+it.ic+' '+it.n,'#8fc0ff');SFX.coin();if(P===LP)afterInvChange()}
function afterInvChange(){hideTip();setStatPv(null);renderInv();undoBtn();refreshVendor()}
function undoBtn(){const b=$('shop-undo'),s=LP&&LP.sold&&LP.sold[LP.sold.length-1],it=s&&ITEM_BY_ID[s.id];css(b,'display',it&&state=='shop'?'':'none');if(it){const h='↩ Deshacer '+it.ic+' (🪙'+s.g+')';if(b._h!==h){b.innerHTML=h;b._h=h;b.title='Recuperar '+it.n+' por 🪙'+s.g}}}
function openShop(){
 for(const e of E)removeEnemy(e);E=[];
 for(let ti=TO.length-1;ti>=0;ti--){if(TO[ti].k==2){totemGone(TO[ti]);TO.splice(ti,1)}}
 for(const pl of PL){const h=Math.min(pl.max,pl.hp+pl.max*.2)-pl.hp;pl.hp+=h;healShow(pl,h);pl.mp=pl.mmp;pl.dif=[]}
 state='shop';shopT=45*TS;PL.forEach(p=>p.shopReady=false);
 enterMarket();
 $('shopbar').classList.remove('h');
 if(typeof lateJoin=='function')lateJoin();
 showMsg('🏪 Mercado<br><small>Caminá hacia un vendedor para comprar</small>',2200)}
function buyItem(it){if(P.gold<it.p)return;const L=inv();if(!it.rep&&L.includes(it.id))return;
 if(L.length>=INV_MAX){pop(P.p,'Inventario lleno','#e07050');return}
 addGold(-it.p);
 applyMods(it.m,1);L.push(it.id);
 if(P===LP){renderInv();undoBtn();if(nearVendor>=0)showVendorItems(nearVendor);SFX.lvl()}
}
function marketTick(){marketSim();marketUI()}
function marketSim(){
 // Solid circles: each shop (counter and back of the building) and the fountain. The plaza itself is round.
 const solids=[[MKT_FOUNT.x,MKT_FOUNT.z,2.1]];
 for(const p of MKT_POS){const dx=p.x-MKT_FOCUS.x,dz=p.z-MKT_FOCUS.z,d=Math.hypot(dx,dz);solids.push([p.x,p.z,1.7],[p.x+dx/d*1.8,p.z+dz/d*1.8,2.3])}
 for(const pl of PL){const pp=pl.p;for(const[x,z,r]of solids){const sx=MX+x,dx=pp.x-sx,dz=pp.z-z,d=Math.hypot(dx,dz)||.01;if(d<r){pp.x=sx+dx/d*r;pp.z=z+dz/d*r}}
  const dx=pp.x-MX,d=Math.hypot(dx,pp.z);if(d>MKT_R){pp.x=MX+dx/d*MKT_R;pp.z*=MKT_R/d}}}
function marketUI(){
 let f=-1;MKT_POS.forEach((p,i)=>{if(Math.hypot(LP.p.x-MX-p.x,LP.p.z-p.z)<3.4)f=i});
 if(f!=nearVendor){nearVendor=f;vDismiss=-1;if(f<0)hideVendor();else showVendorItems(f)}
 MKT_POS.forEach((p,i)=>{const v=V(MX+p.x,4.9,p.z).project(cam),el=$('vl'+i),h=MKT_N[i]+(i!=nearVendor?'<small>acercate para comprar</small>':vDismiss==i?'<small>tocá o pulsá E para abrir</small>':'');css(el,'display','block');css(el,'left',((v.x+1)/2*innerWidth).toFixed(0)+'px');css(el,'top',Math.max(142,(1-v.y)/2*innerHeight).toFixed(0)+'px');if(el._h!==h){el.innerHTML=h;el._h=h}el.classList.toggle('near',i==nearVendor);const s=VND[i];s.rg.material.opacity=i==nearVendor?.95:.35+.15*Math.sin(T*6+i);s.spin.rotation.y=T/TS*(i==nearVendor?1.4:.35)});
 mktAnimate(T/TS);
 if(NET.role!='guest'){const h=PL.filter(p=>!p.bot&&!p.gone);RDY=[h.filter(p=>p.shopReady).length,h.length]}
 shopWarn(shopT>0&&shopT<=10*TS);
 txt($('sh-cnt'),Math.max(0,Math.ceil(shopT/TS)));txt($('shop-go'),LP.shopReady?'✓ Esperando… ('+RDY[0]+'/'+RDY[1]+')':'⚔ Ir al combate'+(RDY[1]>1?' ('+RDY[0]+'/'+RDY[1]+')':''))}
let RDY=[0,1],shopWarned=false;
// Flashes and bell when the shop is running out. Every client runs this off its own shopT, so the sound isn't relayed to guests.
function shopWarn(on){if(on==shopWarned)return;shopWarned=on;$('shopflash').classList.toggle('on',on);$('shopbar').classList.toggle('warn',on);if(on)localOnly(()=>SFX.shopWarn())}
function checkShopGo(){if(state=='shop'&&PL.every(p=>p.bot||p.gone||p.shopReady))closeShop()}
function closeShop(){if(state!='shop'||NET.role=='guest')return;exitMarket();PL.forEach((pl,i)=>{pl.p.set(i*1.8,0,0);pl.dest=null});camF.copy(LP.p);state='play';nextWave()}
$('shop-undo').addEventListener('pointerdown',e=>{e.stopPropagation();command(LP,'undo')});
$('shop-go').addEventListener('pointerdown',e=>{e.stopPropagation();command(LP,'ready')});
$('vendor-close').addEventListener('pointerdown',e=>{e.stopPropagation();vDismiss=nearVendor;hideVendor()});
MKT_POS.forEach((_,i)=>$('vl'+i).addEventListener('pointerdown',e=>{e.stopPropagation();if(state=='shop'&&nearVendor==i){vDismiss=-1;showVendorItems(i)}}));
