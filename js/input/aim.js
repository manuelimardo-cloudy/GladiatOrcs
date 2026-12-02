// LoL-style skill targeting (mouse only): pressing a ground or line skill shows where it will land,
// left click casts it at the cursor, right click / Esc / pressing it again cancels.
// Every aimed skill is cast by holding its key (or button): the preview follows the cursor and releasing casts it. Claws' Punzante charges while held and also previews its line.
// Previews are local meshes: only the caster sees them. Self and ally skills cast instantly.
let AIM=null;
// Preview of a skill: ground circle (def/max = default/max distance, r = radius) or a line of length `line` from the player.
function aimSpec(i){const o=withP(LP,()=>{const w=LP.w;
 // Totems: the usual reach; when the next one comes out empowered, its nova, in gold.
 if(w==1){const c=nv(totemBlock(i),i),em=totemNext(LP);return{def:TOTEMS.colocar.def,max:TOTEMS.colocar.max,r:em?c.mejorado.novaRadio:i?c.radio:c.alcance,c:em?TOTEM_EM.gold:TOTC[i]}}
 if(w==2&&i==0)return{def:ARCO.lluvia.def,max:ARCO.lluvia.max,r:nv(ARCO.lluvia,0).radio,c:0xfff0c0};
 if(w==2&&i==1)return{line:nv(ARCO.penetrante,1).alcance,c:0x7fe8ff};
 if(w==3&&i==0)return{def:DRUIDA.raices.def,max:DRUIDA.raices.max,r:nv(DRUIDA.raices,0).radio,c:0x40c060};
 if(w==3)return{ally:1,c:i==1?0x9cff7a:0xc8b890};
 if(w==4&&i==1)return{cone:nv(GARRAS.rasgar,1).arco,r:nv(GARRAS.rasgar,1).alcance,c:0xff3030};
 if(w==5&&i==0)return{cone:nv(GOLPE_ESCUDO,0).arco,r:WPN[5].rng,fwd:nv(GOLPE_ESCUDO,0).dash,c:0x6ab0ff};
 if(w==6&&i==0)return{def:8,max:nv(FIRE.big,0).rng,r:nv(FIRE.big,0).r,c:0xff6a20};
 if(w==7)return{def:ALC.def,max:ALC.rng,r:nv([ALC.heal,ALC.stun,ALC.war][i],i).r,c:POTC[i+1]};
 if(w==8&&i==1)return{cone:nv(HAMMER.mace,1).arc,r:nv(HAMMER.mace,1).r,c:0xffb050};
 if(w==8&&i==2)return{line:nv(HAMMER.rupture,2).len,wide:nv(HAMMER.rupture,2).r*2,c:0xc8b890};
 if(w==9&&i==0)return{line:nv(SPEAR.lunge,0).len,dash:nv(SPEAR.lunge,0).dash,wide:nv(SPEAR.lunge,0).w*2,c:0x60e0ff};
 if(w==9&&i==1)return{cone:nv(SPEAR.multi,1).arc,r:nv(SPEAR.multi,1).r,c:0x60e0ff};
 if(w==10&&i==0)return{line:nv(ICE.wave,0).rng,wide:nv(ICE.wave,0).size*2,c:0x90d8ff};
 if(w==10&&i==1)return{def:nv(ICE.blizzard,1).def,max:nv(ICE.blizzard,1).rng,r:nv(ICE.blizzard,1).r,c:0x90d8ff};
 if(w==11&&i==2)return{line:nv(NECRO.hook,2).rng,wide:nv(NECRO.hook,2).w*2,c:0x60ffb0};
 if(w==12&&i==0)return{line:nv(DAGAS.cuchilla,0).alcance,wide:nv(DAGAS.cuchilla,0).ancho*2,c:0x80ff50};
 if(w==12&&i==2)return{cone:nv(DAGAS.tajo,2).arco,r:nv(DAGAS.tajo,2).alcance,c:0xb050ff};
 if(w==13&&i==0)return{def:nv(ILUSION.clon,0).def,max:nv(ILUSION.clon,0).max,r:.8,c:0xff8ac8};
 if(w==13&&i==1)return{def:nv(ILUSION.estrella,1).alcance,max:nv(ILUSION.estrella,1).alcance,r:nv(ILUSION.estrella,1).radio,c:0xff8ac8};
 if(w==14&&i==0)return{line:nv(BRUJO.bola,0).alcance,wide:nv(BRUJO.bola,0).radio*2,c:0xc01020};
 if(w==14&&i==2)return{line:nv(BRUJO.salto,2).dist,wide:1.2,c:0x9030c0};
 if(w==15&&i==0)return{line:nv(VIENTO.clon,0).dist,wide:nv(VIENTO.clon,0).ancho*2,c:0x60ffd0};
 if(w==15&&i==2)return{def:nv(VIENTO.salto,2).def,max:nv(VIENTO.salto,2).max,r:nv(VIENTO.salto,2).radio,c:0x60ffd0};
 return null});if(o)o.hold=1;return o}
// Cone preview: a sector of unit radius facing +z, scaled to the skill's reach.
const CONEG={};
function coneMesh(arc,c){const g=CONEG[arc]||(CONEG[arc]=new THREE.CircleGeometry(1,24,-PI/2-arc*PI/360,arc*PI/180)),o=new THREE.Group(),m=flat(g,fx(c,.3));o.add(m);o.position.y=.1;S.add(o);return o}
const aimOk=()=>LP&&!SPEC&&!LP.down&&!LP.chan&&!(LP.cube>0)&&!paused&&ptype=='mouse'&&(state=='play'||state=='rest'||state=='shop');
// true when the press was taken by targeting; false lets the skill cast right away (also shows "Sin maná", cooldown...).
function aimKey(i,src){if(!aimOk())return false;const s=aimSpec(i);if(!s)return false;
 if(AIM&&AIM.i==i)return true
 if(LP.cd[i]>0||!LP.up[i]||(LP.w==14?LP.hp<=mcost(LP.w,i,LP.up[i]):LP.mp<mcost(LP.w,i,LP.up[i])))return false;
 aimOff();AIM={i,s,src};$('s'+i).classList.add('aim');return true}
function aimCast(){const i=AIM.i;aimOff();command(LP,'skill',{i,btn:0})}
function aimOff(){if(!AIM)return;for(const m of[AIM.m,AIM.rg])if(m)kill(m);$('s'+AIM.i).classList.remove('aim');AIM=null}
// Claws' charge line (they stay in the charge while held; releasing dashes): drawn locally from the cursor, never for other players.
let CAIM=null;
function clawAimUpdate(){const p=LP&&LP.p,on=LP&&LP.w==4&&!SPEC&&(LP.chg||LP.chgOn);
 if(!on){if(CAIM){kill(CAIM);CAIM=null}return}
 const G=nv(GARRAS.punzante,2,LP),k=LP.chg?Math.min(1,LP.chg.t/(G.carga*TS)):(LP.chgK||0),a=ptype=='mouse'?Math.atan2(CUR.x-p.x,CUR.z-p.z):LP.g.rotation.y;
 if(!CAIM)CAIM=lInd(p,0,1,1,0xff3030,.15);
 CAIM.position.set(p.x,.1,p.z);CAIM.rotation.y=a;CAIM.scale.z=G.largoMin+(G.largoMax-G.largoMin)*k;CAIM.children[0].material.opacity=.15+.5*k}
function aimUpdate(){clawAimUpdate();if(!AIM)return;const i=AIM.i;if(!aimOk()||LP.cd[i]>0){aimOff();return}
 const s=AIM.s,p=LP.p,dx=CUR.x-p.x,dz=CUR.z-p.z,l=Math.hypot(dx,dz)||1;
 if(s.line){if(!AIM.m)AIM.m=lInd(p,0,1,1,s.c,.25);const g=AIM.m;g.position.set(p.x,.1,p.z);g.rotation.y=Math.atan2(dx,dz);g.scale.z=s.line+(s.dash?Math.min(s.dash,l):0);g.scale.x=s.wide||1;return}
 if(s.cone){if(!AIM.m)AIM.m=coneMesh(s.cone,s.c);const f=s.fwd||0;AIM.m.position.set(p.x+dx/l*f,.1,p.z+dz/l*f);AIM.m.rotation.y=Math.atan2(dx,dz);AIM.m.scale.setScalar(s.r);return}
 if(s.ally){if(!AIM.m)AIM.m=marker(0,0,1,.12,s.c,.9,.25);const t=withP(LP,allyAim).p;AIM.m.position.set(t.x,.1,t.z);AIM.m.scale.setScalar(1.4);return}
 if(!AIM.m){AIM.rg=marker(0,0,1,.03,0xffffff,.4,.03);AIM.m=marker(0,0,1,.1,s.c,.9,.25)}
 const k=l>s.max?s.max/l:1;
 AIM.rg.position.set(p.x,.09,p.z);AIM.rg.scale.setScalar(s.max);
 AIM.m.position.set(p.x+dx*k,.1,p.z+dz*k);AIM.m.scale.setScalar(s.r)}
