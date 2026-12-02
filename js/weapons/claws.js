// Claws weapon skills.
// Daño de una habilidad: su "dano" (el del nivel actual) más Poder de habilidad (AP) x ap (balance_orcos.js). No depende del daño de ataque.
const habDmg=(dano,ap)=>dano+(P.ap||0)*ap;
// Parte de AP que se suma a curaciones, escudos y porcentajes.
const apAdd=(k,pl=P)=>(pl.ap||0)*k;
function faceCur(){if(ptype=='mouse')P.g.rotation.y=Math.atan2(CUR.x-P.p.x,CUR.z-P.p.z)}
function aimCur(hold=.3){faceCur();P.aimT=Math.max(P.aimT||0,hold)}
// Lands on the cursor when it is closer than max, otherwise at max (for lobbed projectiles).
function aimClamp(max,min=0){const p=P.p;let dx=CUR.x-p.x,dz=CUR.z-p.z,d=Math.hypot(dx,dz);if(ptype!='mouse'||d<.01){dx=Math.sin(P.g.rotation.y);dz=Math.cos(P.g.rotation.y);d=max}const l=Math.hypot(dx,dz)||1,len=Math.max(min,Math.min(d,max));return{x:p.x+dx/l*len,z:p.z+dz/l*len}}
// Like aimPoint but always at full range: the cursor only picks the direction (for thrown projectiles).
function aimFar(max){const p=P.p;let dx=CUR.x-p.x,dz=CUR.z-p.z;if(ptype!='mouse'||Math.hypot(dx,dz)<.01){dx=Math.sin(P.g.rotation.y);dz=Math.cos(P.g.rotation.y)}const l=Math.hypot(dx,dz)||1;return{x:p.x+dx/l*max,z:p.z+dz/l*max}}
function aimPoint(def,max){const p=P.p;let dx=CUR.x-p.x,dz=CUR.z-p.z;if(ptype!='mouse'){dx=Math.sin(P.g.rotation.y)*def;dz=Math.cos(P.g.rotation.y)*def}const l=Math.hypot(dx,dz)||1,k=l>max?max/l:1;return{x:p.x+dx*k,z:p.z+dz*k}}
function clawSkill(i){const p=P.p,sm=skillDmgMult();
 if(i==0){const c=nv(GARRAS.sed,0);ring(p.x,p.z,8,0xff3030);burst(p,0xff3030,24);P.ls=c.dur*TS;P.lsr=c.robo+apAdd(c.apRobo);pop(p,'¡Sed de sangre!','#ff5a5a')}
 if(i==1){const c=nv(GARRAS.rasgar,1);P.rg={n:c.golpes,iv:c.cada*TS,t:.001,d:habDmg(c.dano,c.ap)*sm}}}
function rendTick(dt){const r=P.rg;r.t-=dt;while(r.t<=0&&r.n>0){r.n--;r.t+=r.iv;aimCur(r.n>0?r.iv+.05:.3);P.rgSw=.3;const c=nv(GARRAS.rasgar,1);V_('swipes',pid());SFX.rend();arcHit(c.arco,c.alcance,r.d,.1,.5)}if(r.n<=0)P.rg=null}
function clawCharge(){aimCur();P.chg={t:0}}
function chgTick(dt){const c=P.chg;c.t+=dt;const k=Math.min(1,c.t/(nv(GARRAS.punzante,2).carga*TS));aimCur();if(k>=1){ring(P.p.x,P.p.z,1.5,0xff3030);SFX.charged();clawRelease()}}
function clawRelease(){const c=P.chg;if(!c)return;P.chg=null;const G=nv(GARRAS.punzante,2),k=Math.min(1,c.t/(G.carga*TS)),dmg=habDmg(G.danoMin+(G.danoMax-G.danoMin)*k,G.apMin+(G.apMax-G.apMin)*k)*skillDmgMult(),a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a),L=G.largoMin+(G.largoMax-G.largoMin)*k;let first=null;
 P.cd[2]=P.cmx[2]=CDM[2]*cdm(2);P.sw=.3;SFX.pierce();
 for(const e of E){if(e.dead)continue;const rx=e.g.position.x-P.p.x,rz=e.g.position.z-P.p.z,al=rx*sx+rz*sz,pp=Math.abs(rx*sz-rz*sx);if(al>-.3&&al<L+e.cr&&pp<G.ancho+e.cr){hurt(e,dmg*rnd(.95,1.05),k>.95);knock(e,P.p,.6+k);if(e.pvp)e.slow=Math.max(e.slow||0,G.slowDur);if(!first||al<first.al)first={e,al}}}
 if(first){const e=first.e,gap=e.cr+PCR+.2,go=first.al-gap;if(go>0){const nx=P.p.x+sx*go,nz=P.p.z+sz*go;if(!inPillar({x:nx,z:nz}))P.p.set(nx,P.p.y,nz)}}
 FLS.push({m:lInd(P.p,sx,sz,L,k>=1?0xffffff:0xff6060,.8),t:0});emit('fls',[P.p.x,P.p.z,sx,sz,L,k>=1?0xffffff:0xff6060]);
 V_('pierce',P.p.x,P.p.z,sx,sz,L,k>=1?1:0);
 for(let j=0;j<10;j++)burst(V(P.p.x+sx*L*j/10,0,P.p.z+sz*L*j/10),0xff3030,1)}
function flsTick(dt){for(let i=FLS.length-1;i>=0;i--){const f=FLS[i];f.t+=dt/TS;f.m.children[0].material.opacity=Math.max(0,.8*(1-f.t/.35));if(f.t>.35){kill(f.m);FLS.splice(i,1)}}}
