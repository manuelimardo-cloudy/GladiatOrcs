// HUD refresh.
const STAM=[...document.querySelectorAll('#st i')];let hudN=0,hudState='',hudWho=null;
const htm=(el,v)=>{if(el._t!==v)el.innerHTML=el._t=v};
// While spectating, the whole HUD shows the watched player's data.
function hud(){const who=viewPl();if(who!==hudWho){hudWho=who;hudN=0;hideTip()}
 if(--hudN>0&&state===hudState)return;hudN=4;hudState=state;
 {const song=who.w==16&&!!who.brSong;if(shownKit!==who.w||shownSong!==song)skillButtons(who.w,song)}renderInv();goldHud();
 withP(who,hudPlayer);
 renderTab();mmDraw();txt($('wave'),ARENA.on?arenaHud():tl('hud.wave',[wave]));txt($('kills'),ARENA.on?tl('hud.takedowns',[who.kills||0]):tl('hud.kills',[kills]));tcHud(who)}
function hudPlayer(){
 const pct=(el,prop,k)=>css(el,prop,(k*100).toFixed(1)+'%'),under=i=>$('s'+i).querySelector('u');
 {const sh0=shieldOf(P),den=Math.max(P.max,P.hp+sh0);pct($('hp'),'width',P.hp/den);css($('hps'),'left',(P.hp/den*100).toFixed(1)+'%');pct($('hps'),'width',sh0/den);const dg=Math.min(warPool(P),Math.max(0,P.hp));css($('hpd'),'left',((P.hp-dg)/den*100).toFixed(1)+'%');pct($('hpd'),'width',dg/den)}pct($('mp'),'width',P.mmp?P.mp/P.mmp:0);css($('mp').parentNode,'display',P.w==14||P.w==18?'none':'');pct($('xp'),'width',P.xp/P.nx);
 const bp=P===LP?barPv(P):null,dt=k=>bp?deltaTag(bp[k]):'',sh=Math.ceil(shieldOf(P));
 htm($('mpt'),Math.floor(P.mp)+dt('mp')+' / '+P.mmp+dt('mmp'));htm($('hpt'),Math.ceil(P.hp)+dt('hp')+' / '+P.max+dt('max')+(sh>0||bp&&bp.sh?'  🛡'+sh+dt('sh'):''));txt($('xpt'),Math.floor(P.xp)+' / '+P.nx);
 // Regen per second, at the empty end of each bar (with the hovered item's delta).
 for(const[id,parts,k]of[['hpr',hpRegenParts,'hpR'],['mpr',mpRegenParts,'mpR']])htm($(id),'+'+numFmt(regenSum(parts(P)),1)+'/s'+(bp?deltaTag(bp[k],1):''));
 const smN=bp?bp.sm:P.sm;STAM.forEach((el,i)=>{css(el,'display',i<Math.max(P.sm,smN)?'':'none');css(el,'outline',i>=P.sm&&i<smN?'2px solid #8fe08a':i>=smN&&i<P.sm?'2px solid #ff6a5a':'');const p=Math.round(i<P.st?100:i==P.st?P.stt/stRT()*100:0);css(el,'background','linear-gradient(90deg,#4fc3f7 '+p+'%,#4a4038 '+p+'%)')});
 pct(under(4),'height',Math.max(0,P.atk)/WPN[P.w].cd);css($('s2'),'borderColor',P.pois>0?'#6fe07a':'');{const a=PASSIVES[P.w],s=a&&a.st&&a.st(P);pct(under(3),'height',s?1-s.f:0);txt($('s3').querySelector('b'),s?s.v:'');css($('s3'),'borderColor',s?'#f5d58a':'')}
 for(let i=0;i<3;i++){pct(under(i),'height',P.cd[i]/(P.cmx[i]||CDM[i]));const mc=mcost(P.w,i,P.up[i]);txt($('s'+i).querySelector('em'),mtxt(P.w,i,P.up[i]));css($('s'+i),'opacity',!P.up[i]?'.2':(P.w==14||P.w==18&&i==0?P.hp<=mc:P.mp<mc)||P.w==12&&i==1&&P.noStl>0?'.45':'1');const lv=''+(P.up[i]|0),sb=$('s'+i);if(sb.dataset.lv!==lv)sb.dataset.lv=lv}css($('s2'),'boxShadow',P.w==6&&P.ffOn?'0 0 12px 3px #ff7a20':P.w==10&&P.cube>0?'0 0 12px 3px #a0e8ff':'');
 bardHud(P);renderBuffs();windHud();totemHud();hammerHud();renderStats();txt($('lvl'),tl('hud.level',[P.lvl]))}
