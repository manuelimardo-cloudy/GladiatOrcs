// HUD refresh.
const STAM=[...document.querySelectorAll('#st i')];let hudN=0,hudState='';
function hud(){if(--hudN>0&&state===hudState)return;hudN=4;hudState=state;
 const pct=(el,prop,k)=>css(el,prop,(k*100).toFixed(1)+'%'),under=i=>$('s'+i).querySelector('u');
 pct($('hp'),'width',P.hp/P.max);pct($('mp'),'width',P.mp/P.mmp);pct($('xp'),'width',P.xp/P.nx);
 txt($('mpt'),Math.floor(P.mp)+' / '+P.mmp);txt($('hpt'),Math.ceil(P.hp)+' / '+P.max+(P.sh>0?'  🛡'+Math.ceil(P.sh):''));txt($('xpt'),Math.floor(P.xp)+' / '+P.nx);
 STAM.forEach((el,i)=>{css(el,'display',i<P.sm?'':'none');const p=Math.round(i<P.st?100:i==P.st?P.stt/stRT()*100:0);css(el,'background','linear-gradient(90deg,#4fc3f7 '+p+'%,#4a4038 '+p+'%)')});
 pct(under(4),'height',Math.max(0,P.atk)/WPN[P.w].cd);css($('s2'),'borderColor',P.pois>0?'#6fe07a':'');pct(under(3),'height',Math.max(P.dc/(.5*TS),P.st<1?1:0));
 for(let i=0;i<3;i++){pct(under(i),'height',P.cd[i]/(P.cmx[i]||CDM[i]));const mc=mcost(P.w,i,P.up[i]);txt($('s'+i).querySelector('em'),''+mc);css($('s'+i),'opacity',P.mp<mc?'.45':'1')}
 renderBuffs();renderStats();mmDraw();txt($('wave'),'Oleada '+wave+'/16');txt($('lvl'),'Nv '+P.lvl);txt($('kills'),kills+' bajas')}
