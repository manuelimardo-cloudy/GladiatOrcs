// Orc body in the same Warcraft 3 style as the monsters: muscular limbs, big fists, a heavy brow, curved tusks and long
// ears. Built on the bones of fig() and inside the same envelope, so class outfits (classGear.js), shop gear (gear.js)
// and anim() keep fitting. Painted material and bake come from monsters.js (monBake). Purely cosmetic.
const TUSK=0xf0e6c8,ORC_GOLD=0xc9a24a,ORC_SOLE=0x16100c;

function orcLeg(p,SK,th,LE,BT){const LD=shade_(LE,.6);
 p.add(rod(p,[0,0,0],[0,-.33,.015],.17*th,.115*th,SK,8),ball(.15*th,SK,0,-.12,.025,[1,1.35,1]),ball(.122*th,SK,0,-.34,.025),ball(.13*th,SK,0,-.41,-.035,[1,1.25,1]),
  // Heavy strapped boot with a thick sole.
  TC(.14*th,.157*th,.2,LE,0,-.48,0,8),TC(.162*th,.158*th,.05,LD,0,-.39,0,8),TC(.162*th,.162*th,.03,LD,0,-.5,0,8),ball(.035,ORC_GOLD,0,-.5,.16*th,[1,1,.6]),
  ball(.17,BT,0,-.6,.06,[1.05,.72,1.35]),ball(.11,BT,0,-.635,.24,[1.15,.66,1]),TC(.155,.168,.05,ORC_SOLE,0,-.695,.09,10,[1,1,1.5]))}

function orcArm(p,sx,SK,th,LE,sleeved){const LD=shade_(LE,.6),DS=shade_(SK,.7),u=sleeved?th*.9:th;
 // Shoulder, bicep and tricep on the upper bone; a thick forearm with a leather wrap below the elbow.
 p.add(ball(.17*u,SK,sx*.015,-.04,0,[1,1.05,1]),rod(p,[0,-.04,0],[0,-.35,0],.14*u,.1*u,SK,8),ball(.132*u,SK,sx*.008,-.2,.028,[1,1.35,1]),ball(.105*u,SK,0,-.2,-.05,[1,1.5,1]),
  ball(.105*th,SK,0,-.36,0),rod(p,[0,-.37,0],[0,-.62,0],.135*th,.1*th,SK,8),ball(.14*th,SK,0,-.45,0,[1,1.3,1]),
  TC(.13*th,.16*th,.19,LE,0,-.53,0,8),TC(.147*th,.147*th,.028,LD,0,-.46,0,8),TC(.167*th,.167*th,.028,LD,0,-.6,0,8),
  // Big fist: knuckles forward, thumb on the inner side.
  ball(.158,SK,0,-.69,.01,[1,1.02,1.08]),ball(.066,SK,-sx*.09,-.65,.1,[1,1.25,1]));
 for(let i=-1;i<=1;i++)p.add(ball(.058,SK,i*.08,-.755,.085),B(.014,.05,.03,DS,i*.08+.04,-.775,.11))}

// Classes that cover the chest with their own shell (K.chest): no muscle relief underneath, so nothing pokes through.
const ORC_ARMORED={2:1,6:1,8:1,10:1,11:1,12:1,13:1},ORC_SLEEVED={6:1,10:1,11:1,13:1};
function orcTorso(o,up,SK,CL,LE,BR){const DS=shade_(SK,.72),LD=shade_(LE,.6),f=!!o.fem,AR=ORC_ARMORED[o.cls];
 // Under armor the torso is slimmed a little so it stays inside the shell.
 const k_=AR?.93:1;
 up.add(rod(up,[0,.96,.02],[0,1.3,.07],f||AR?.15:.19,f||AR?.12:.15,SK,9));
 if(!f){
  if(!AR)for(const sx of[-1,1])up.add(ball(.2,SK,sx*.25,1.05,-.07,[1.35,.7,1]));
  up.add(TC(.37,.42,.5,BR?SK:CL,0,.32,0,9,[1,1,.68]),ball(.52*k_,SK,0,.8,.07,[1.05,.6,.66],[.22,0,0]),ball(.3*k_,SK,0,1.06,-.08,[1.35,.55,1]));
  if(!AR)up.add(TC(.075,.075,1,LE,0,.62,.02,5,[1,1,4.6],[0,0,.6]));
  if(!AR){for(const sx of[-1,1])up.add(ball(.26,SK,sx*.2,.835,.19,[1.12,.76,.8],[.22,0,0]),ball(.2,SK,sx*.23,.82,-.14,[1.2,1.05,.75]),ball(.025,DS,sx*.23,.8,.392));
  rod(up,[0,1,.365],[0,.7,.4],.011,.014,DS,5)}}
 else{
  up.add(TC(.29,.34,.5,BR?SK:CL,0,.32,0,9,[1,1,.72]),ball(.43*k_,SK,0,.78,.04,[1,.6,.66],[.12,0,0]),TC(.45*k_,.41*k_,.25,o.shaman?0x7a5a3a:BR?LE:0x8c8f96,0,.84,.06,10,[1,1,.68]),
   TC(.456,.45,.04,LD,0,.955,.06,10,[1,1,.68]),TC(.42,.416,.04,LD,0,.73,.06,10,[1,1,.68]),TC(.06,.06,.72,LE,0,.62,.02,5,[1,1,5]));
  if(!AR)for(const sx of[-1,1])up.add(ball(.15,SK,sx*.22,1.04,-.05,[1.35,.65,1]))}
 if(BR){// Bare belly: abs and side muscles.
  const k=f?.86:1;
  for(const[y,z]of[[.52,.228],[.39,.242],[.26,.254]])for(const sx of[-1,1])up.add(ball(f?.072:.09,SK,sx*(f?.072:.09),y,z*(f?.92:1),[1.1,.78,.42]));
  for(const sx of[-1,1])up.add(ball(.14,SK,sx*.26*k,.5,.05,[.9,1.6,1]));
  up.add(ball(.02,DS,0,.16,.285*(f?.9:1)))}
 else if(!AR){// Laced tunic.
  const z=f?.255:.27;
  for(const sx of[-1,1])rod(up,[sx*.14,.58,z-.025],[0,.42,z+.008],.016,.016,LD,5);
  for(let i=0;i<3;i++)up.add(B(.1,.018,.02,TUSK,0,.37-i*.075,z+.015+i*.006).rotateZ(i%2?.45:-.45))}
 // Wide war belt with a bone buckle and a ragged loincloth.
 const trim=shade_(CL,.62);
 up.add(TC(.47,.45,.15,LE,0,.05,0,10,[1,1,.62]),TC(.478,.474,.028,LD,0,.11,0,10,[1,1,.62]),TC(.462,.458,.028,LD,0,-.01,0,10,[1,1,.62]),
  ball(.085,TUSK,0,.05,.28,[1.15,1,.45]),ball(.022,ORC_SOLE,-.032,.065,.318),ball(.022,ORC_SOLE,.032,.065,.318),
  B(.42,.4,.055,CL,0,-.17,.275),B(.42,.34,.055,CL,0,-.14,-.275),B(.43,.045,.065,trim,0,-.31,.275),B(.43,.045,.065,trim,0,-.25,-.275));
 for(const sx of[-1,1]){up.add(ball(.032,ORC_GOLD,sx*.22,.05,.26,[1,1,.6]));spike(up,[sx*.062,.0,.29],[sx*.55,-1,0],.1,.03,TUSK,4)}
 for(let i=-1;i<=1;i++){for(const[y,z]of[[-.37,.275],[-.31,-.275]])spike(up,[i*.14,y,z],[0,-1,0],i?.09:.14,.075,CL,3).scale.z=.3}}

function orcHead(o,hd){const SK=o.skin,DS=shade_(SK,.68),DK=0x1c0c06,f=!!o.fem;
 hd.add(ball(.275,SK,0,.06,-.02,[1.02,.93,1]));
 // Heavy jaw with an underbite.
 if(f)hd.add(ball(.17,SK,0,-.135,.075,[1.18,.8,1]),ball(.075,SK,0,-.2,.18,[1.3,.8,.9]));
 else{hd.add(ball(.2,SK,0,-.15,.075,[1.32,.78,1.05]),ball(.095,SK,0,-.215,.2,[1.45,.8,.95]));for(const sx of[-1,1])hd.add(ball(.085,SK,sx*.19,-.14,.07))}
 // Brow ridge, cheekbones and a broad flat nose.
 const br=f?.7:1;
 rod(hd,[-.23,.17,.178],[0,.115,.262],.048*br,.062*br,DS,7);rod(hd,[0,.115,.262],[.23,.17,.178],.062*br,.048*br,DS,7);
 rod(hd,[0,.1,.252],[0,.0,.29],.032,.046,SK,6);
 hd.add(ball(.062,SK,0,-.015,.278,f?[1.1,.85,.9]:[1.35,.95,1]));
 for(const sx of[-1,1])hd.add(ball(.019,DK,sx*.038,-.04,.325),ball(.072,SK,sx*.175,-.025,.145,[1,.8,1]),
  // Deep sockets with glowing eyes.
  ball(.06,DK,sx*.11,.052,.228,[1.3,.82,.6]),glowBit(.039,o.eye,sx*.11,.052,.256,[1.25,.72,.65]),glowBit(.014,0x2a1200,sx*.104,.05,.281));
 // Mouth, lower lip and small teeth.
 hd.add(ball(.115,0x2a0c08,0,-.118,.258,[1.45,.28,.55]));
 const lip=f?0x6a3a34:DS;
 rod(hd,[-.15,-.155,.245],[0,-.145,.305],.022,.032,lip,6);rod(hd,[0,-.145,.305],[.15,-.155,.245],.032,.022,lip,6);
 for(const x of[-.07,-.025,.025,.07])spike(hd,[x,-.14,.31],[0,1,.1],f?.032:.042,.016,TUSK,4);
 for(const sx of[-1,1]){
  // Curved tusks growing out of the lower jaw.
  if(f)bend(hd,[[sx*.115,-.15,.27],[sx*.14,-.095,.318],[sx*.142,-.035,.325]],.028,.006,TUSK,6);
  else{bend(hd,[[sx*.135,-.17,.265],[sx*.172,-.115,.345],[sx*.185,-.03,.362],[sx*.172,.045,.345]],.05,.008,TUSK,7);hd.add(ball(.056,DS,sx*.135,-.168,.262,[1,.8,1]))}
  // Long pointed ears.
  bend(hd,[[sx*.24,.04,-.03],[sx*.37,.09,-.065],[sx*.5,.21,-.12]],f?.07:.085,.006,SK,7);
  bend(hd,[[sx*.28,.045,0],[sx*.37,.09,-.025],[sx*.44,.15,-.07]],.036,.005,0xb07a5a,5);
  hd.add(ball(.05,SK,sx*.265,.0,-.025,[.9,1.2,.8]))}
 if(!f){hd.add(mesh(geo('Torus',.048,.013,5,10),ORC_GOLD,-.39,.04,-.07),B(.018,.1,.02,0x8a5a48,.17,.15,.242).rotateZ(.5),ball(.02,DS,.05,.215,.222));
  for(const sx of[-1,1])rod(hd,[sx*.05,.2,.21],[sx*.1,.29,.11],.022,.012,DS,5)}}

// Spiked war pauldrons for the classes that don't build their own on top.
function orcPad(o,up,sx,PD){const PK=o.punk,r=[0,0,-sx*.35];
 up.add(HS(.3,PD,sx*.64,.96,0,[1.15,1,1.1],r),TC(.32,.34,.07,0x5a3a20,sx*.62,.94,0,10,[1.1,1,1.05],r),TC(.306,.31,.03,ORC_GOLD,sx*.636,.972,0,10,[1.15,1,1.1],r),
  HS(.25,shade_(PD,.72),sx*.74,.82,0,[1.05,.8,1.1],[0,0,-sx*.62]),ball(.085,ORC_GOLD,sx*.64,1.02,.28,[1,1,.7]));
 spike(up,[sx*.68,1.16,0],[sx*.45,1,0],.4,.09,TUSK,7);
 for(const z of[-.16,.16])spike(up,[sx*.74,1.08,z],[sx*.8,.8,z*2.2],PK?.3:.22,.055,PK?0xd8dce4:TUSK,6);
 if(PK)for(let k=0;k<6;k++){const a=k/5*PI-PI/2;up.add(ball(.035,0xd8dce4,sx*(.62+Math.sin(a)*.05),.94,Math.sin(a)*.34))}}
