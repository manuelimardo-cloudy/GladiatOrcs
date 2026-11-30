// Buff auras over characters.
const SHD=new THREE.Group();{const face=mesh(geo('Cylinder',.55,.55,.1,8),0,0,0,0,M(0x7a8ea8,0x1a2a40));face.rotation.x=PI/2;SHD.add(face,mesh(geo('Torus',.55,.07,4,8),0xc9a24a),I(.17,0xd8c070,0,0,.08),B(.08,.7,.03,0x9aa6b8,0,0,.06),B(.7,.08,.03,0x9aa6b8,0,0,.06));bake(SHD,'shield')}SHD.visible=false;
function aura(c){const a=rnd(0,PI*2),r=rnd(.3,.8);spark(P.p.x+Math.cos(a)*r,rnd(.1,1.2),P.p.z+Math.sin(a)*r,c,rnd(.8,1.6),1)}
function auraTick(dt){const rs=dt/TS,em=(c,n)=>{n*=2.5;if(Math.random()<rs*n)aura(c);if(Math.random()<rs*n)aura(c)};
 if(P.rjs&&P.rjs.length){const q=P.rjs.length;em(0x9cff7a,14*q);em(0xe0ff90,6*q)}
 if(P.pois>0){em(0x6fe04a,10);em(0xa040c0,6)}
 if(P.inHeal){em(0x4cd964,14);em(0xffffff,4)}
 {const SH=P.shd||(P.shd=SHD.clone());if(!SH.parent)S.add(SH);if(P.sh>=1&&!P.down){SH.visible=true;const a=T*2.2;SH.position.set(P.p.x+Math.sin(a)*1.05,1.3+Math.sin(T*4)*.08,P.p.z+Math.cos(a)*1.05);SH.rotation.y=a;SH.scale.setScalar(.85+Math.min(1,P.sh/150)*.5+(P.inStone?Math.sin(T*10)*.05:0))}else SH.visible=false}
 if(P.dstT>0){em(0x6ab0ff,6);em(0xffd860,4)}
 if(P.tempDmgT>0){em(0xff8a50,10);em(0xffd070,4)}
 if(P.berserk>0){em(0xff5a4a,12);em(0xffa040,6)}
 if(P.ls>0){em(0xff2020,12);em(0x800000,6)}
 if(P.chg){const q=Math.min(1,P.chg.t/(.7*TS));em(0xff3030,6+24*q)}
}
