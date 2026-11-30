// Player context, health bars and movement.
const CDM_BASE=[[2.5,9,6.6],[2.4,7.2,6],[4.8,3,21],[2.5,2.4,3.6],[12,3.6,2.4],[3,3,9],[4.8,6,.6],[5.4,5.4,5.4],[5.4,3,8.4],[3.6,8.4,11.4],[3.6,8.4,15],[6,10.8,12]];
// P is the acting player; withP temporarily switches P (and its cursor/cooldowns) to another player.
function withP(pl,fn){if(pl===P)return fn();const sP=P,x=CUR.x,y=CUR.y,z=CUR.z,sPt=ptype;sP.CDM=CDM;P=pl;CDM=pl.CDM;CUR.copy(pl.cur);ptype=pl.ptype;try{return fn()}finally{pl.CDM=CDM;P=sP;CDM=sP.CDM;CUR.set(x,y,z);ptype=sPt}}
function makeBar(w,h,half,fillW,fills){const bar=new THREE.Group(),part=(pw,ph,c,y,z,order)=>{const m=mesh(geo('Plane',pw,ph),0,0,y,z,memo('bar'+c,()=>new THREE.MeshBasicMaterial({color:c,depthTest:false})));m.renderOrder=order;bar.add(m);return m};
 part(w,h,0,0,0,10);bar.half=half;[bar.fg,bar.mg]=fills.map(([fh,c,y])=>part(fillW,fh,c,y,.01,11));S.add(bar);return bar}
function setBar(bar,fill,k){fill.scale.x=Math.max(.001,k);fill.position.x=-(1-k)*bar.half}
// Dash (stamina) pips drawn just above a player's overhead bar; rebuilt when the max count changes.
function stPips(bar,pl){if(bar.stN!==pl.sm){if(bar.pips)bar.pips.forEach(([b,f])=>{bar.remove(b);bar.remove(f)});const n=pl.sm,gap=.05,w=(1.24-gap*(n-1))/n,mat=c=>memo('bar'+c,()=>new THREE.MeshBasicMaterial({color:c,depthTest:false}));
  bar.pips=[];for(let i=0;i<n;i++){const x=-.62+w/2+i*(w+gap),b=mesh(geo('Plane',w,.07),0,x,.18,0,mat(0x1a1612)),f=mesh(geo('Plane',w-.02,.05),0,x,.18,.01,mat(0x4fc3f7));b.renderOrder=10;f.renderOrder=11;f.half=(w-.02)/2;f.x0=x;bar.add(b,f);bar.pips.push([b,f])}bar.stN=n}
 bar.pips.forEach(([,f],i)=>{const k=i<pl.st?1:i==pl.st?Math.min(1,pl.stt/stRT(pl)):0;f.visible=k>0;f.scale.x=Math.max(.001,k);f.position.x=f.x0-(1-k)*f.half})}
function placeBar(bar,p,y){bar.position.set(p.x,y,p.z);bar.quaternion.copy(cam.quaternion)}
function makeOrc(w,fem,cloth,local,col=local?0x40ff60:0x40a0ff){const wmap=[0,9,4,5,6,10,11,12,13,14,15,16],g=fig({skin:fem?0x74985a:0x6b8f45,cloth,eye:0xffd24a,w:wmap[w]||0,bowS:1.35,tusk:1,pad:w!=3&&w!=1&&w!=6&&w!=7&&w!=10&&w!=11,hair:w!=1,shaman:w==1,punk:w==4,fem,s:fem?.95:1});S.add(g);g.rotation.order='YXZ';
 {const sel=flat(geo('Ring',PCR-.08,PCR,28),fx(col,.7,{depthWrite:false}),0,.05,0);g.add(sel);g.userData.sel=sel}
 const bar=makeBar(1.3,.24,.62,1.24,[[.12,local?0x40d040:col,.04],[.06,0x3a7bd5,-.07]]);
 const pl={g,bar,mp:100,mmp:100,p:g.position,hp:100,max:100,lvl:1,xp:0,nx:30,dmg:14,atk:0,sw:0,tg:null,dest:null,cd:[0,0,0],spin:0,dash:0,dc:0,st:w==2?2:1,sm:w==2?2:1,stt:0,msB:0,stR:0,cmx:[0,0,0],sh:0,skin:null,w,up:[0,0,0],pend:1,pois:0,skillDmg:1,dmgReduce:0,killHeal:0,berserk:0,tempDmg:0,tempDmgT:0,warT:0,warD:0,cur:V(),ptype:'mouse',inp:{mv:V(),atk:false},down:false,rev:0,fem,local,col,gold:0,CDM:CDM_BASE[w].slice()};
 addMods(pl,CLASS_ATTRS[w]);return pl}
function hitPlayers(x,z,r,d){for(const pl of PL)if(!pl.down&&Math.hypot(pl.p.x-x,pl.p.z-z)<r)withP(pl,()=>hurtP(d,'skill'))}
function blockedAt(x,z,ox,oz,r,self){const chk=(bx,bz,q)=>{const dn=(x-bx)**2+(z-bz)**2;return dn<q*q&&dn<(ox-bx)**2+(oz-bz)**2};
 if(state=='play')for(const pl of PL){if(pl===self||pl.down||pl.inv>0)continue;if(chk(pl.p.x,pl.p.z,r+PCR-.02))return pl.p}
 for(const o of E){if(o===self||o.dead||o.ls==2)continue;const op=o.g.position;if(Math.abs(x-op.x)>r+o.cr||Math.abs(z-op.z)>r+o.cr)continue;if(chk(op.x,op.z,r+o.cr-.02))return op}return null}
function tryMove(self,p,r,mx,mz){const b=blockedAt(p.x+mx,p.z+mz,p.x,p.z,r,self);if(!b){p.x+=mx;p.z+=mz;return true}
 let ux=p.x-b.x,uz=p.z-b.z;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;const dot=mx*ux+mz*uz,m=Math.hypot(mx,mz);if(dot<0){const sx=mx-ux*dot,sz=mz-uz*dot;if(Math.hypot(sx,sz)>m*.3&&!blockedAt(p.x+sx,p.z+sz,p.x,p.z,r,self)){p.x+=sx;p.z+=sz;return true}}
 if(self&&self.inp&&!self.bot)return false;const tc=-mx*uz+mz*ux,s=tc>m*.05?1:tc<-m*.05?-1:(self&&self.side)||1,tx=-uz*s*m*.8,tz=ux*s*m*.8;
 if(!blockedAt(p.x+tx,p.z+tz,p.x,p.z,r,self)){p.x+=tx;p.z+=tz;return true}return false}
