// Market room, vendors and shop flow.
const MX=300,MKT_H=17,MKT_POS=[{x:-8,z:0},{x:8,z:0},{x:0,z:-8},{x:0,z:8},{x:-10,z:-10}],MKT_N=['⚔️ Armería','🛡️ Armaduras','✨ Arcano','🧪 Alquimista','👢 Zapatería'],MKT_C=[0xd05030,0x4080d0,0xa060e0,0x50c050,0xc08a3a],VND=[];
let nearVendor=-1,vDismiss=-1;
function buildMarketRoom(){
 W.add(B(MKT_H*2,.4,MKT_H*2,0x8a7f70,MX,-.2,0),flat(geo('Circle',3.2,8),M(0x7a2a2a),MX,.02,0));
 const wall=(x,z,w2,d2)=>W.add(B(w2,3,d2,0x5a5048,MX+x,1.5,z));
 const we=MKT_H-.7,wl=MKT_H*2-.8;wall(0,we,wl,.6);wall(0,-we,wl,.6);wall(we,0,.6,wl);wall(-we,0,.6,wl);
 const c=MKT_H-2;for(const[x,z]of[[-c,-c],[c,-c],[-c,c],[c,c]]){W.add(B(.8,3.4,.8,0x4a4038,MX+x,1.7,z));flame(.28,.7,0xffa23a,MX+x,3.75,z);torch(0xffaa44,1,21,MX+x*.8,4,z*.8)}
 MKT_POS.forEach((p,i)=>{const c=MKT_C[i],g=new THREE.Group();g.position.set(MX+p.x,0,p.z);g.rotation.y=Math.atan2(-p.x,-p.z);
  g.add(B(2.6,1.1,1.2,0x6a4a2a,0,.55,0),B(.15,2.6,.15,0x5a3a20,-1.2,1.3,-.9),B(.15,2.6,.15,0x5a3a20,1.2,1.3,-.9),B(2.9,.15,1.9,c,0,2.6,-.4));W.add(g);
  const v=fig({skin:[0xd09050,0xa0c8e0,0xb090d0,0x60a040,0xc0a070][i],cloth:[0x602020,0x204060,0x402060,0x204020,0x5a3a18][i],eye:0xffd24a,w:0,s:.85});v.position.set(0,0,-1.3).applyAxisAngle(V(0,1,0),g.rotation.y).add(g.position);v.rotation.y=g.rotation.y;S.add(v);
  const rg=flat(geo('Ring',3,3.4,32),fx(c,.45),MX+p.x,.04,p.z);S.add(rg);VND.push({rg})})}
function enterMarket(){
 for(const pl of PL)addGold(GD.length,pl);wipe(GD);
 wipe(AW,a=>a.m);
 PL.forEach((pl,i)=>{pl.p.set(MX+i*1.6,0,3);pl.dest=null;pl.tg=null;if(pl.down&&!pl.gone){pl.down=false;pl.rev=0;pl.hp=pl.max*.3;withP(pl,unDown);pl.g.userData.sel.material.color.setHex(pl.col)}});camF.copy(LP.p);nearVendor=vDismiss=-1}
function exitMarket(){for(const pl of PL)pl.sold=null;undoBtn();$('shopbar').classList.add('h');$('vendor').classList.add('h');for(let i=0;i<MKT_POS.length;i++){const el=$('vl'+i);css(el,'display','none');el._h=null}nearVendor=vDismiss=-1}
function hideVendor(){$('vendor').classList.add('h');hideTip();setStatPv(null)}
// Re-render the vendor panel if it is open (after gold or inventory changes).
function refreshVendor(){if(state=='shop'&&nearVendor>=0&&!$('vendor').classList.contains('h'))showVendorItems(nearVendor)}
function showVendorItems(ci){hideTip();setStatPv(null);const box=$('vendor-box'),cat=SHOP_CATS[ci];box.innerHTML='<h3>'+cat.name+'</h3>';
 const L=inv(LP),full=L.length>=INV_MAX;
 cat.items.forEach(it=>{
  const isBought=!it.rep&&L.includes(it.id),noRoom=!isBought&&full;
  const d=document.createElement('div');d.className='shop-item'+(isBought?' bought':'');
  d.dataset.id=it.id;d.addEventListener('pointerenter',e=>{if(e.pointerType!='mouse')return;showTipAt(d,itemTip(it,true),'right');if(!isBought)setStatPv(it)});d.addEventListener('pointerleave',()=>{hideTip();setStatPv(null)});
  d.innerHTML='<b>'+(it.ic?it.ic+' ':'')+it.n+'</b><span>'+itemDesc(it)+'</span><div class="price'+(LP.gold>=it.p&&!noRoom?'':' cant')+'">'+(isBought?'✓ En tu inventario':noRoom?'🎒 Inventario lleno · 🪙'+it.p:'🪙'+it.p)+'</div>';
  if(!isBought)d.addEventListener('pointerdown',e=>{e.stopPropagation();command(LP,'buy',it)});
  box.appendChild(d)});
 const sh=document.createElement('span');sh.className='sell-empty sell-h';sh.textContent='💡 Clic derecho en un objeto de tu inventario para venderlo ('+Math.round(SELL_PCT*100)+'% del precio)';box.appendChild(sh);
 $('vendor').classList.remove('h');goldHud()}
function sellItem(idx){if(NET.role=='guest')return;const L=inv(),id=L[idx],it=ITEM_BY_ID[id];if(!it)return;if(state!='shop'){pop(P.p,'Solo podés vender en el mercado','#e07050');return}
 applyMods(it.m,-1);L.splice(idx,1);if(id=='amuleto_mana')P.chrg=0;const g=sellPrice(it);addGold(g);(P.sold||(P.sold=[])).push({id,g,i:idx});
 pop(P.p,'+🪙'+g,'#f5d58a');SFX.coin();hideTip();setStatPv(null);if(P===LP)afterInvChange()}
// Recompra lo último vendido en esta visita al mercado, por el mismo oro que se cobró.
function undoSell(){if(NET.role=='guest'||state!='shop')return;const s=P.sold&&P.sold[P.sold.length-1],it=s&&ITEM_BY_ID[s.id];if(!it)return;const L=inv();
 if(P.gold<s.g){pop(P.p,'No tenés oro suficiente','#e07050');return}
 if(L.length>=INV_MAX){pop(P.p,'Inventario lleno','#e07050');return}
 P.sold.pop();addGold(-s.g);applyMods(it.m,1);L.splice(Math.min(s.i,L.length),0,s.id);
 pop(P.p,'↩ '+it.ic+' '+it.n,'#8fc0ff');SFX.coin();if(P===LP)afterInvChange()}
function afterInvChange(){hideTip();setStatPv(null);renderInv();undoBtn();refreshVendor()}
function undoBtn(){const b=$('shop-undo'),s=LP&&LP.sold&&LP.sold[LP.sold.length-1],it=s&&ITEM_BY_ID[s.id];css(b,'display',it&&state=='shop'?'':'none');if(it){const h='↩ Deshacer '+it.ic+' (🪙'+s.g+')';if(b._h!==h){b.innerHTML=h;b._h=h;b.title='Recuperar '+it.n+' por 🪙'+s.g}}}
function openShop(){
 for(const e of E)removeEnemy(e);E=[];
 for(let ti=TO.length-1;ti>=0;ti--){if(TO[ti].k==2){kill(TO[ti].g);TO.splice(ti,1)}}
 for(const pl of PL){pl.hp=Math.min(pl.max,pl.hp+pl.max*.2);pl.mp=pl.mmp}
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
 for(const pl of PL){const pp=pl.p;for(const p of MKT_POS){const sx=MX+p.x,dx=pp.x-sx,dz=pp.z-p.z,d=Math.hypot(dx,dz)||.01;if(d<1.7){pp.x=sx+dx/d*1.7;pp.z=p.z+dz/d*1.7}}
  const b=MKT_H-1.7;pp.x=Math.max(MX-b,Math.min(MX+b,pp.x));pp.z=Math.max(-b,Math.min(b,pp.z))}}
function marketUI(){
 let f=-1;MKT_POS.forEach((p,i)=>{if(Math.hypot(LP.p.x-MX-p.x,LP.p.z-p.z)<3.4)f=i});
 if(f!=nearVendor){nearVendor=f;vDismiss=-1;if(f<0)hideVendor();else showVendorItems(f)}
 MKT_POS.forEach((p,i)=>{const v=V(MX+p.x,3.4,p.z).project(cam),el=$('vl'+i),h=MKT_N[i]+(i!=nearVendor?'<small>acercate para comprar</small>':vDismiss==i?'<small>tocá o pulsá E para abrir</small>':'');css(el,'display','block');css(el,'left',((v.x+1)/2*innerWidth).toFixed(0)+'px');css(el,'top',((1-v.y)/2*innerHeight).toFixed(0)+'px');if(el._h!==h){el.innerHTML=h;el._h=h}VND[i].rg.material.opacity=i==nearVendor?.9:.3+.15*Math.sin(T*6+i)});
 if(NET.role!='guest'){const h=PL.filter(p=>!p.bot&&!p.gone);RDY=[h.filter(p=>p.shopReady).length,h.length]}
 txt($('sh-cnt'),Math.max(0,Math.ceil(shopT/TS)));txt($('shop-go'),LP.shopReady?'✓ Esperando… ('+RDY[0]+'/'+RDY[1]+')':'⚔ Ir al combate'+(RDY[1]>1?' ('+RDY[0]+'/'+RDY[1]+')':''))}
let RDY=[0,1];
function checkShopGo(){if(state=='shop'&&PL.every(p=>p.bot||p.gone||p.shopReady))closeShop()}
function closeShop(){if(state!='shop'||NET.role=='guest')return;exitMarket();PL.forEach((pl,i)=>{pl.p.set(i*1.8,0,0);pl.dest=null});camF.copy(LP.p);state='play';nextWave()}
$('shop-undo').addEventListener('pointerdown',e=>{e.stopPropagation();command(LP,'undo')});
$('shop-go').addEventListener('pointerdown',e=>{e.stopPropagation();command(LP,'ready')});
$('vendor-close').addEventListener('pointerdown',e=>{e.stopPropagation();vDismiss=nearVendor;hideVendor()});
MKT_POS.forEach((_,i)=>$('vl'+i).addEventListener('pointerdown',e=>{e.stopPropagation();if(state=='shop'&&nearVendor==i){vDismiss=-1;showVendorItems(i)}}));
