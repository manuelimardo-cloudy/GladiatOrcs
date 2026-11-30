// Character animation.
function anim(g,mov,sw,o){const u=g.userData,ph=T*12,k=mov?Math.sin(ph)*.75:0,L=(a,b,t)=>a+(b-a)*t;u.lL.rotation.x=k;u.lR.rotation.x=-k;
 if(!u.up){u.wp.rotation.x=sw>0?2.4-(1-sw/.3)*3.6:o&&o.dz?.5+Math.sin(T*5+o.ph)*.2:-.3;return}
 let bob=mov?Math.abs(Math.sin(ph))*.1:Math.sin(T*3)*.025;let lean=mov?.16:0,twist=mov?Math.sin(ph)*.12:0,sway=mov?Math.sin(ph)*.05:Math.sin(T*2)*.02,
  aLx=mov?-k*.8:.1+Math.sin(T*3)*.04,aLz=-.12,wpx=mov?k*.5-.3:-.3,wpz=.12;
 if(sw>0&&o&&o.shield){const q=Math.sin(PI*Math.max(0,Math.min(1,1-sw/.16)));wpx=-.3-q;wpz=.12+.3*q;twist=-.45*q;lean=.1+.25*q}
 else if(sw>0){const s=1-sw/.3;
  if(o&&o.bow){const rel=s<.35?0:(s-.35)/.65;aLx=-1.55;aLz=-.05;wpx=-1.45+rel*.9;wpz=-.4+rel*.5;twist=-.35+rel*.15;lean=.05-rel*.08}
  else{const wind=s<.3?s/.3:1,str=s<.3?0:Math.min(1,(s-.3)/.45);wpx=L(-.3,2.6,wind)-3.9*str;wpz=.25;twist=L(0,.55,wind)-1.15*str;lean=L(lean,-.12,wind)+.5*str;aLx=L(aLx,-.7,wind)+1*str;aLz=-.45}}
 if(o&&o.cast){const c=o.cast,p=Math.min(1,1-c.t/c.d);
  if(c.k=='raise'){const upk=p<.5?p/.5:1,dn=p<.5?0:(p-.5)/.5;wpx=aLx=L(-.3,-3,upk)+2.4*dn;wpz=.25;aLz=-.25;lean=L(0,-.3,upk)+.65*dn}
  else if(c.k=='drink'){const q=Math.sin(p*PI);wpx=L(-.3,-2.5,q);wpz=L(.12,-.7,q);lean=-.25*q;aLx=.2}
  else if(c.k=='shout'){const q=Math.sin(Math.min(1,p*1.8)*PI*.5)*(p>.75?1-(p-.75)*2:1);aLz=-1.5*q;wpz=1.5*q;aLx=wpx=-.5*q;lean=-.4*q}}
 // Reviving an ally: crouch over them, arms reaching down with a slow pulse.
 if(o&&o.rev&&!(sw>0)&&!o.cast){const q=Math.sin(T*6)*.08;bob=-.16;lean=.55;twist=0;sway=0;aLx=wpx=-1.25+q;aLz=-.35;wpz=.35;u.lL.rotation.x=-.55;u.lR.rotation.x=.5}
 if(o&&o.chgOn){const q=o.chg;wpx=1.6+.6*q;aLx=1.2+.4*q;aLz=-.3;wpz=.3;lean=-.1-.15*q;twist=.45*q}
 if(o&&o.spin>0){aLz=-1.35;wpz=1.35;aLx=wpx=-.15;lean=.12}
 if(o&&o.dash>0){lean=.7;aLx=1.3;wpx=1.3;aLz=-.35;wpz=.35;twist=0}
 if(o&&o.hit>0)lean-=.4*o.hit/.15;
 // Dazed (axe stun): torso circles drunkenly, arms and weapon droop, head lolls, legs stagger.
 let dz=null;if(o&&o.dz){const a=T*5+(o.ph||0);dz=a;lean=.2+Math.sin(a)*.12;sway=Math.cos(a)*.2;twist=Math.sin(a*.5)*.25;bob=-.05+Math.abs(Math.sin(a))*.03;
  aLx=.35+Math.sin(a+1)*.15;aLz=-.4+Math.cos(a)*.12;wpx=.45+Math.sin(a+2)*.15;wpz=.4-Math.cos(a)*.12;u.lL.rotation.x=Math.sin(a)*.18;u.lR.rotation.x=-Math.sin(a)*.18}
 u.aL.rotation.x=aLx;u.aL.rotation.z=aLz;u.wp.rotation.x=wpx;u.wp.rotation.z=wpz;
 u.up.position.y=.75+bob;u.up.rotation.set(lean,twist,sway);if(dz!=null)u.hd.rotation.set(.3+Math.sin(dz+.6)*.18,Math.cos(dz)*.25,Math.cos(dz+.6)*.4);else u.hd.rotation.set(-lean*.35,twist*.4,0);if(u.lanza)spearPose(u,mov,sw,o)}
