// Claws weapon skills.
function clawSkill(i){const p=P.p,sm=skillDmgMult();
 if(i==0){const c=nv(CLAWS.sed,0);ring(p.x,p.z,8,0xff3030);burst(p,0xff3030,24);P.ls=c.dur*TS;P.lsr=c.steal+apAdd(c.apSteal);pop(p,lk('float.bloodthirst'),'#ff5a5a')}
 if(i==1){const c=nv(CLAWS.rip,1);P.rg={n:c.strikes,iv:c.every*TS,t:.001,d:abilityDmg(c.damage,c.ap)*sm}}}
function rendTick(dt){const r=P.rg;r.t-=dt;while(r.t<=0&&r.n>0){r.n--;r.t+=r.iv;aimCur(r.n>0?r.iv+.05:.3);P.rgSw=.3;const c=nv(CLAWS.rip,1);V_('swipes',pid());SFX.rend();arcHit(c.arc,c.range,r.d,.1,.5)}if(r.n<=0)P.rg=null}
// Length of a straight strike from p along (sx,sz) before the first pillar (the piercing strike does not go through them).
function pillarCut(p,sx,sz,L){for(let d=.2;d<L;d+=.2)if(inPillar({x:p.x+sx*d,z:p.z+sz*d}))return Math.max(0,d-.2);return L}
function clawRelease(k){const G=nv(CLAWS.stab,2),dmg=abilityDmg(G.damageMin+(G.damageMax-G.damageMin)*k,G.apMin+(G.apMax-G.apMin)*k)*skillDmgMult(),a=P.g.rotation.y,sx=Math.sin(a),sz=Math.cos(a),L=pillarCut(P.p,sx,sz,G.lenMin+(G.lenMax-G.lenMin)*k);let first=null;
 P.cd[2]=P.cmx[2]=CDM[2]*cdm(2);P.sw=.3;SFX.pierce();
 for(const e of E){if(e.dead)continue;const rx=e.g.position.x-P.p.x,rz=e.g.position.z-P.p.z,al=rx*sx+rz*sz,pp=Math.abs(rx*sz-rz*sx);if(al>-.3&&al<L+e.cr&&pp<G.width+e.cr){hurt(e,dmg*rnd(.95,1.05),k>.95);knock(e,P.p,.6+k);if(e.pvp)e.slow=Math.max(e.slow||0,G.slowDur);if(!first||al<first.al)first={e,al}}}
 if(first){const e=first.e,gap=e.cr+PCR+.2,go=first.al-gap;if(go>0){const nx=P.p.x+sx*go,nz=P.p.z+sz*go;if(!inPillar({x:nx,z:nz}))P.p.set(nx,P.p.y,nz)}}
 FLS.push({m:lInd(P.p,sx,sz,L,k>=1?0xffffff:0xff6060,.8),t:0});emit('fls',[P.p.x,P.p.z,sx,sz,L,k>=1?0xffffff:0xff6060]);
 V_('pierce',P.p.x,P.p.z,sx,sz,L,k>=1?1:0);
 for(let j=0;j<10;j++)burst(V(P.p.x+sx*L*j/10,0,P.p.z+sz*L*j/10),0xff3030,1)}
function flsTick(dt){for(let i=FLS.length-1;i>=0;i--){const f=FLS[i];f.t+=dt/TS;f.m.children[0].material.opacity=Math.max(0,.8*(1-f.t/.35));if(f.t>.35){kill(f.m);FLS.splice(i,1)}}}
// Piercing strike: hold to charge, release to dash. The preview line is drawn locally from the cursor, never for other players.
defCharge('claws',{w:4,slot:2,color:0xff3030,free:true,attack:true,cdOnRelease:true,time:()=>nv(CLAWS.stab,2).charge,vel:()=>nv(CLAWS.stab,2).velCharging,start:()=>SFX.w4_2(),release:clawRelease,
 view:{own:true,make:pl=>[lInd(pl.p,0,1,1,0xff3030,.15)],
  update:([m],pl,k)=>{const G=nv(CLAWS.stab,2,pl),p=pl.p,a=cursorAim()?Math.atan2(CUR.x-p.x,CUR.z-p.z):pl.g.rotation.y;
   m.position.set(p.x,.1,p.z);m.rotation.y=a;m.scale.z=G.lenMin+(G.lenMax-G.lenMin)*k;m.children[0].material.opacity=.15+.5*k}}});
defClass(4,{skill:clawSkill,pose:['shout',0,0]});
defClass(4,{swingVel:CHARACTER.velOnAttackClawsDaggers});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(4,{tips:({CLAWS,D,sk,f})=>[
[tl('skill.bloodthirst'),tl('skill.for_s_you_heal_for_of',[rt(CLAWS.sed.dur),f(100*(CLAWS.sed.steal+apAdd(CLAWS.sed.apSteal))),apPt(CLAWS.sed.apSteal)])],
[tl('skill.rip'),tl('skill.claw_swipes_toward_the_cursor_arc',[CLAWS.rip.strikes,CLAWS.rip.arc,f(CLAWS.rip.range),f(CLAWS.rip.every),nr(D(CLAWS.rip.damage,CLAWS.rip.ap)*sk),apTxt(CLAWS.rip.ap*sk)])],
[tl('skill.piercing_strike'),tl('skill.hold_to_charge_up_to_s',[f(CLAWS.stab.charge),nr(CLAWS.stab.velCharging*100),f(CLAWS.stab.lenMin),f(CLAWS.stab.lenMax),f(CLAWS.stab.width*2),nr(D(CLAWS.stab.damageMin,CLAWS.stab.apMin)*sk),nr(D(CLAWS.stab.damageMax,CLAWS.stab.apMax)*sk),CLAWS.stab.apMin||CLAWS.stab.apMax?apSpan(`+${dec(100*CLAWS.stab.apMin*sk)}–${dec(100*CLAWS.stab.apMax*sk)}% AP`):'',nr((1-CHARACTER.slowLight)*100),rt(CLAWS.stab.slowDur/TS)])]]});
defClass(4,{weaponName:'levelup.claws'});

// Aim preview: the cone of Rip. Returns null for the other skills.
function clawsAimSpec(skillIndex) {
  if (skillIndex !== 1) {
    return null;
  }
  const rip = nv(CLAWS.rip, 1);
  return { cone: rip.arc, r: rip.range, follow: (rip.strikes - 1) * rip.every, c: 0xff3030 };
}

defClass(4, {
  mesh: 6,
  offhand: 1,
  look: { pad: 1, punk: 1 },
  aim: clawsAimSpec,
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(17,(L,s,f1)=>{
 if(P.ls>0)L.push({id:'ls',ic:'🩸',n:tl('skill.bloodthirst'),v:nr((P.lsr||0)*100)+'%',t:P.ls,T:nv(CLAWS.sed,0).dur*TS,c:'#ff3030',tip:tl('buff.bloodthirst_you_steal_of_the_damage',[nr((P.lsr||0)*100),s(P.ls)])});});
