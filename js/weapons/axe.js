// Warrior Axe skills that are not shared with other classes.
// Passive (Bloodlust): lifesteal on the final damage dealt. It rises linearly as health drops, from AXE.passive.min at
// full health to AXE.passive.max once health is at or below AXE.passive.fullAt (fraction of max health).
function warLifesteal(pl){if(pl.w!=0)return 0;const c=AXE.passive,f=pl.max>0?Math.max(0,pl.hp)/pl.max:1;
 return c.min+(c.max-c.min)*Math.min(1,Math.max(0,(1-f)/(1-c.fullAt)))}
// Shout: hold to charge; the radius grows from AXE.shout.radiusMin to the level's radius over AXE.shout.charge s.
const shoutRadius=(k,pl=P)=>{const c=nv(AXE.shout,2,pl);return c.radiusMin+(c.radius-c.radiusMin)*k};
function shoutRelease(k){const G=nv(AXE.shout,2),r=shoutRadius(k),sm=skillDmgMult(),p=P.p;
 P.cd[2]=P.cmx[2]=CDM[2]*cdm(2);P.cast={k:'shout',t:.38,d:.38};SFX.w0_2();V_('shout',pid(),r);ring(p.x,p.z,r,0xf5d58a);
 for(const e of E)if(!e.dead&&p.distanceTo(e.g.position)<r)e.stun=e.dz=G.stun*TS*sm}
// The area it would reach now (solid) inside the maximum area (faint ring), centred on the charging warrior.
// Everyone sees it: gold for you and your team, red for rivals.
defCharge('shout',{w:0,slot:2,color:0xf5d58a,free:true,attack:true,cdOnRelease:true,time:()=>AXE.shout.charge,release:shoutRelease,
 view:{make:(pl,foe)=>{const c=foe?0xff3030:0xf5d58a;return[marker(0,0,1,.03,c,.4,.03),marker(0,0,1,.1,c,.9,.25)]},
  update:([rg,m],pl,k)=>{const p=pl.p;rg.position.set(p.x,.09,p.z);rg.scale.setScalar(nv(AXE.shout,2,pl).radius);
   m.position.set(p.x,.1,p.z);m.scale.setScalar(shoutRadius(k,pl));m.children[0].material.opacity=.12+.2*k}}});
// Whirlwind (skill 0) and War Trance (skill 1).
function axeSkill(i){const p=P.p;
 if(i==0){const c=nv(AXE.whirlwind,0);P.spin=c.dur*TS;P.spinA=P.g.rotation.y;P.wh={n:c.spins,iv:P.spin/c.spins,t:.001,r:c.radius,d:atkDmg()}}
 if(i==1){if(P.pvpE)clearHolds(P.pvpE,false);const c=nv(TRANCE,1);P.trT=c.dur*TS;P.trD=c.dealt;ring(p.x,p.z,2,0xff5030);burst(p,0xff5030,18);pop(p,lk('passive.war_trance'),'#ff7a50')}}
defClass(0,{skill:axeSkill,pose:[0,'shout','shout']});
defDamage({out:A=>A.trT>0?1+A.trD:1,in:pl=>pl.trT>0?1-nv(TRANCE,1).taken:1,vamp:warLifesteal});
defSpeed(pl=>pl.trT>0?1+nv(TRANCE,1).ms:1);
defClass(0,{swingSfx:'axeswing',onAttack:()=>{if(P.cd[1]>0)P.cd[1]=Math.max(0,P.cd[1]-nv(TRANCE,1).cdCut*TS)}});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(0,{tips:({AXE,TRANCE,ARENA_SETTINGS,sk,f})=>[
[tl('skill.whirlwind'),tl('skill.you_spin_you_can_move_meanwhile',[AXE.whirlwind.spins,f(AXE.whirlwind.radius),nr(atkDmg()),nr(atkDmg()*AXE.whirlwind.spins),rt(AXE.whirlwind.dur)])],
[tl('skill.war_trance'),tl('skill.for_s_you_deal_damage_take',[rt(TRANCE.dur),nr(TRANCE.dealt*100),nr(TRANCE.taken*100),nr(TRANCE.ms*100),rt(TRANCE.cdCut)])],
[tl('skill.shout'),tl('skill.stuns_enemies_in_radius_for_s',[f(AXE.shout.charge),f(AXE.shout.radiusMin),f(AXE.shout.radius),rt(AXE.shout.stun*sk),nr(ARENA_SETTINGS.controls*100)])]]});
defClass(0,{basicPassive:()=>tl('levelup.passive_hits_that_take_your_health',[dec(100*AXE.passive.min),dec(100*AXE.passive.max)])});
defClass(0,{weaponName:'levelup.warrior_axe'});

// Figure: berserker look (shoulder pads).
defClass(0, {
  mesh: 0,
  look: { pad: 1 },
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(0,{passive:{ic:'🩸',n:tl('passive.bloodlust'),d:()=>{const c=AXE.passive;return tl('passive.bloodlust_desc',[dec(100*c.min),dec(100*c.max),nr(100*c.fullAt),dec(100*warLifesteal(P))])},st:p=>{const c=AXE.passive,l=warLifesteal(p);return l>c.min?{v:dec(100*l)+'%',f:(l-c.min)/(c.max-c.min)}:null}}});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(18,(L,s,f1)=>{
 if(P.trT>0)L.push({id:'tr',ic:'⚔️',n:tl('skill.war_trance'),v:'+'+nr(P.trD*100)+'%',t:P.trT,T:nv(TRANCE,1).dur*TS,c:'#ff7a50',tip:tl('buff.war_trance_you_deal_damage_and',[nr(P.trD*100),nr(nv(TRANCE,1).taken*100),nr(nv(TRANCE,1).ms*100),s(P.trT)])});});
