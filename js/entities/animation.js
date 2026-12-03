// Character animation.
// Arm poses below are written as the direction of the forearm/hand (aLx, wpx), which keeps weapons aimed as before;
// the elbow bend (eL, eR, negative = flexed forward) is then taken out of the shoulder so the upper arm leads.
// Knees (kL, kR, positive = flexed back) bend the shins under each hip swing.
function anim(g,mov,sw,o){const u=g.userData,ph=T*12,k=mov?Math.sin(ph)*.75:0,L=(a,b,t)=>a+(b-a)*t;u.lL.rotation.x=k;u.lR.rotation.x=-k;
 // Walk cycle: a knee folds while its leg swings forward (peak mid-swing) and stays soft when planted.
 let kL=mov?.12+Math.max(0,-Math.cos(ph))*1.05:.05,kR=mov?.12+Math.max(0,Math.cos(ph))*1.05:.05;
 if(!u.up){u.wp.rotation.x=sw>0?2.4-(1-sw/.3)*3.6:o&&o.dz?.5+Math.sin(T*5+o.ph)*.2:-.3;if(u.sL){u.sL.rotation.x=kL;u.sR.rotation.x=kR}return}
 let bob=mov?Math.abs(Math.sin(ph))*.1:Math.sin(T*3)*.025;let lean=mov?.16:0,twist=mov?Math.sin(ph)*.12:0,sway=mov?Math.sin(ph)*.05:Math.sin(T*2)*.02,
  aLx=mov?-k*.8:.1+Math.sin(T*3)*.04,aLz=-.12,wpx=mov?k*.5-.3:-.3,wpz=.12;
 // Relaxed elbows: a little bent at rest (breathing), more when the arm swings forward while running.
 let eL=mov?-.3-Math.max(0,-aLx)*.7:-.22-Math.sin(T*3)*.04,eR=mov?-.4-Math.max(0,-(wpx+.3))*.6:-.42;
 if(sw>0&&o&&o.shield){const q=Math.sin(PI*Math.max(0,Math.min(1,1-sw/.16)));wpx=-.3-q;wpz=.12+.3*q;twist=-.45*q;lean=.1+.25*q;eR=L(-1.1,-.1,q);kL=L(kL,.35,q);kR=L(kR,.15,q)}
 else if(sw>0){const s=1-sw/.3;
  if(o&&o.bow){const rel=s<.35?0:(s-.35)/.65;aLx=-1.55;aLz=-.05;wpx=-1.45+rel*.9;wpz=-.4+rel*.5;twist=-.35+rel*.15;lean=.05-rel*.08;
   // Bow arm locked straight; the string hand draws back to the cheek, then springs open on release.
   eR=-.06;eL=L(-1.5,-.35,rel);aLx=L(-2.6,-1.9,rel);kL=.18;kR=.1}
  else{const wind=s<.3?s/.3:1,str=s<.3?0:Math.min(1,(s-.3)/.45);wpx=L(-.3,2.6,wind)-3.9*str;wpz=.25;twist=L(0,.55,wind)-1.15*str;lean=L(lean,-.12,wind)+.5*str;aLx=L(aLx,-.7,wind)+1*str;aLz=-.45;
   // Wind-up folds the elbow behind the head; the strike whips it straight. The body sinks into the front knee.
   eR=L(L(eR,-1.25,wind),-.08,str);eL=L(-.5,-1.1,str);kL=L(kL,.1,wind)+.45*str;kR=L(kR,.3,wind)-.15*str;
   // Dual daggers: the off hand slashes across with the main one.
   if(o&&o.dual){aLx=wpx*.85;aLz=-.5+.8*str;wpz=.5-.8*str;eL=eR;twist*=.25}}}
 if(o&&o.cast){const c=o.cast,p=Math.min(1,1-c.t/c.d);
  if(c.k=='raise'){const upk=p<.5?p/.5:1,dn=p<.5?0:(p-.5)/.5;wpx=aLx=L(-.3,-3,upk)+2.4*dn;wpz=.25;aLz=-.25;lean=L(0,-.3,upk)+.65*dn;eL=eR=L(-.7,-.1,upk)-.6*dn;kL=kR=.08+.55*dn}
  else if(c.k=='drink'){const q=Math.sin(p*PI);wpz=L(.12,-.7,q);lean=-.25*q;aLx=.2;eR=L(-.45,-1.9,q);wpx=L(-.3,-2.9,q)}
  else if(c.k=='shout'){const q=Math.sin(Math.min(1,p*1.8)*PI*.5)*(p>.75?1-(p-.75)*2:1);aLz=-1.5*q;wpz=1.5*q;aLx=wpx=-.5*q;lean=-.4*q;eL=eR=L(-.3,-1.2,q);kL=kR=.05+.35*q}}
 // Reviving an ally: crouch over them, arms reaching down with a slow pulse.
 if(o&&o.rev&&!(sw>0)&&!o.cast){const q=Math.sin(T*6)*.08;bob=-.16;lean=.55;twist=0;sway=0;aLx=wpx=-1.25+q;aLz=-.35;wpz=.35;u.lL.rotation.x=-.75;u.lR.rotation.x=.35;kL=1.05;kR=1.1;eL=eR=-.35+q}
 if(o&&o.chgOn){const q=o.chg;wpx=1.6+.6*q;aLx=1.2+.4*q;aLz=-.3;wpz=.3;lean=-.1-.15*q;twist=.45*q;eR=-.7-.4*q;eL=-.5;kL=kR=.25+.2*q}
 if(o&&o.spin>0){aLz=-1.35;wpz=1.35;aLx=wpx=-.15;lean=.12;eL=eR=-.12;kL=kR=.35}
 if(o&&o.dash>0){lean=.7;aLx=1.3;wpx=1.3;aLz=-.35;wpz=.35;twist=0;eL=eR=-.45;kL=.75;kR=.35}
 if(o&&o.hit>0){lean-=.4*o.hit/.15;kL+=.2*o.hit/.15;kR+=.2*o.hit/.15}
 // Dazed (axe stun): torso circles drunkenly, arms and weapon droop, head lolls, legs stagger.
 let dz=null;if(o&&o.dz){const a=T*5+(o.ph||0);dz=a;lean=.2+Math.sin(a)*.12;sway=Math.cos(a)*.2;twist=0;bob=-.05+Math.abs(Math.sin(a))*.03;
  aLx=.35+Math.sin(a+1)*.15;aLz=-.4+Math.cos(a)*.12;wpx=.45+Math.sin(a+2)*.15;wpz=.4-Math.cos(a)*.12;u.lL.rotation.x=Math.sin(a)*.18;u.lR.rotation.x=-Math.sin(a)*.18;
  eL=-.15-Math.max(0,Math.sin(a+1))*.3;eR=-.15-Math.max(0,Math.sin(a+2))*.3;kL=.2+Math.max(0,Math.sin(a))*.35;kR=.2+Math.max(0,-Math.sin(a))*.35}
 // Stunned orc: dozes off on its feet. Slumped torso, head dropped to one side, limp arms, soft knees, slow breathing.
 let hdR=null;if(o&&o.zz){const br=Math.sin(T*2.2),hn=u.hunch||0;lean=.45+br*.05;twist=0;sway=.07+Math.sin(T*1.1)*.04;bob=-.07+br*.025;
  aLx=wpx=-lean-hn+.05;aLz=-.16;wpz=.16;eL=eR=-.1;u.lL.rotation.x=u.lR.rotation.x=-.3;kL=.6;kR=.55;hdR=[.62+br*.07,0,.38]}
 // Feared orc: runs in panic with both arms up, flailing, and the head shaking.
 else if(o&&o.fear){const f=T*19,q=Math.sin(f);lean=-.1;twist=Math.sin(T*12)*.18;sway=Math.sin(T*9)*.1;
  aLx=-2.75+q*.35;wpx=-2.75-q*.35;aLz=-.42-Math.sin(f*.5)*.2;wpz=.42-Math.sin(f*.5)*.2;eL=-.35-Math.max(0,q)*.5;eR=-.35-Math.max(0,-q)*.5;
  if(mov){u.lL.rotation.x=k*1.2;u.lR.rotation.x=-k*1.2}hdR=[-.28,Math.sin(T*15)*.4,Math.sin(T*11)*.15]}
 // Knocked back: torso thrown backwards, limbs trailing forward. Crashed into a wall: pinned spread-eagle, then sliding down.
 u.lL.rotation.z=u.lR.rotation.z=0;
 if(u.kbT>T){g.rotation.y=u.kbA;dz=hdR=null;lean=-.75;twist=0;sway=Math.sin(T*18)*.08;bob=.12;aLx=wpx=-1.5;aLz=-.7;wpz=.7;eL=eR=-.35;u.lL.rotation.x=-.95;u.lR.rotation.x=-.55;kL=.5;kR=.9}
 else if(u.slamT>T){const q=Math.min(1,Math.max(0,1-(u.slamT-T)/(.45*TS))),d=Math.max(0,(q-.45)/.55);g.rotation.y=u.kbA;dz=hdR=null;lean=-.3+.8*d;twist=0;sway=Math.sin(q*40)*.1*(1-q);bob=.25*(1-d)-.3*d;
  aLx=wpx=-.2;aLz=-1.5+1.1*d;wpz=1.5-1.1*d;eL=eR=-.1;u.lL.rotation.x=u.lR.rotation.x=-.2-.5*d;u.lL.rotation.z=-.4*(1-d);u.lR.rotation.z=.4*(1-d);kL=kR=.15+d}
 u.aL.rotation.x=aLx-eL;u.aL.rotation.z=aLz;u.wp.rotation.x=wpx-eR;u.wp.rotation.z=wpz;
 if(u.fL){u.fL.rotation.x=eL;u.fR.rotation.x=eR;u.sL.rotation.x=kL;u.sR.rotation.x=kR}
 // Bent knees shorten the legs: lower hips and torso together so the planted foot stays on the ground.
 const sink=u.sL?Math.min(.36*(1-Math.cos(Math.min(kL,kR))),.2):0;if(u.sL)u.lL.position.y=u.lR.position.y=.72-sink;
 u.up.position.y=.75+bob-sink;const hn=u.hunch||0;u.up.rotation.set(lean+hn,twist,sway);if(hdR)u.hd.rotation.set(...hdR);else if(dz!=null)u.hd.rotation.set(.3+Math.sin(dz+.6)*.18,0,Math.cos(dz+.6)*.4);else u.hd.rotation.set(-lean*.35-hn*.9,twist*.4,0);if(u.lance)spearPose(u,mov,sw,o);if(u.guitar)guitarPose(u,mov,sw,o)}
