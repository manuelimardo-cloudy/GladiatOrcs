// Guardian shield skills, defensive buffs and the protective circle.
// GCIR: defensive circle (radius, seconds, damage blocked). DSTANCE: defensive stance (seconds, HP/s, reduction per damage kind).
const GCIR={r:5,dur:2,block:.45},DSTANCE={dur:13,regen:3,cut:{melee:.35,proj:.6,skill:.25}};
// Damage cut of the defensive stance per damage kind: weaker in the arena.
const stanceCut=()=>ARENA.on?ARENA_STANCE:DSTANCE.cut;
const bashDmg=()=>(P.max*.65+DA()*.5)*um(0)*skillDmgMult();
function guardSkill(i){const p=P.p;
 if(i==0){const w=WPN[P.w];slash(w);P.sw=.16;arcHit(180,w.rng,bashDmg(),0,1.5);V_('bash',pid())}
 if(i==1){P.gcT=GCIR.dur*TS;P.gcR=GCIR.r*um(1);ring(p.x,p.z,P.gcR,0x6ab0ff);burst(p,0x6ab0ff,14)}
 if(i==2){P.dstT=DSTANCE.dur*TS;P.dstH=DSTANCE.regen*um(2);ring(p.x,p.z,2,0xffd860);burst(p,0xffd860,14);pop(p,'¡Posición defensiva!','#ffd860')}}
function guardTick(dt){
 if(P.gcT>0){P.gcT-=dt;if(P.gcT<=0)P.gcR=0}
 if(P.dstT>0){const t=Math.min(dt,P.dstT);P.dstT-=dt;P.hp=Math.min(P.max,P.hp+P.dstH*arHeal()*t/TS)}}
function guardEnd(pl){pl.gcT=pl.gcR=pl.dstT=0}
// true if the player stands inside any living guardian's circle (circles do not stack).
const inGuardCircle=pl=>PL.some(g=>ally(g,pl)&&g.gcR>0&&!g.down&&dist(g.p,pl.p)<=g.gcR);
// Damage multiplier for the acting player; kind is 'melee', 'proj' or 'skill'.
function guardMult(kind){let m=1;if(P.dstT>0)m*=1-(stanceCut()[kind]||0);if(inGuardCircle(P))m*=1-GCIR.block;return m}
// Circle visual, driven by pl.gcR so host and guests draw it the same way.
function guardFx(){skinFx();for(const pl of PL){const on=pl.gcR>0&&!pl.down&&!pl.gone;
 if(on&&!pl.gcm)pl.gcm=marker(pl.p.x,pl.p.z,1,.06,0x6ab0ff,.85,.18);
 if(!pl.gcm)continue;pl.gcm.visible=on;
 if(on){pl.gcm.position.set(pl.p.x,.08,pl.p.z);pl.gcm.scale.setScalar(pl.gcR)}}}
// Stoneskin visual, driven by pl.skinOn so host and guests draw it the same way.
function skinFx(){for(const pl of PL){const on=pl.skinOn&&!pl.down&&!pl.gone;
 if(on&&!pl.skm){const g=pl.skm=new THREE.Group();for(let j=0;j<7;j++){const a=j*PI*2/7;g.add(I(j%2?.22:.3,j%2?0x8a8e98:0x6a6e76,Math.cos(a)*.85,.6+(j%3)*.55,Math.sin(a)*.85))}S.add(g)}
 if(!pl.skm)continue;pl.skm.visible=on;
 if(on){pl.skm.position.set(pl.p.x,0,pl.p.z);pl.skm.rotation.y=T*2}}}
