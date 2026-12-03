// Synthesized sound effects.
let AC,mute=false;
// Master volume (0..1) from the pause-menu slider; every sound and the music route through OUT so one gain scales them all.
const VOL_KEY='orcVolume';let masterVol=1,OUT=null;try{const v=parseFloat(localStorage.getItem(VOL_KEY));if(v>=0&&v<=1)masterVol=v}catch(e){}
// Squared so the slider feels even to the ear (loudness is roughly logarithmic).
const masterGain=()=>masterVol*masterVol;
const audioOut=()=>{if(!OUT){OUT=AC.createGain();OUT.gain.value=masterGain();OUT.connect(AC.destination)}return OUT};
const setVolume=v=>{masterVol=Math.max(0,Math.min(1,v));try{localStorage.setItem(VOL_KEY,String(masterVol))}catch(e){}if(OUT)OUT.gain.setTargetAtTime(masterGain(),AC.currentTime,.02)};
// Recorded war drums for the wave start, decoded once the AudioContext exists; until then SFX.wave falls back to the synth.
// Recorded one-shots (name -> file); SREC[name] holds the decoded buffer once loaded.
// SAUD: plain <audio> elements, used when fetch() is blocked (game opened by double-click = file://) so no buffer can be decoded.
const SREC={},SAUD={},SRECF={hammer:'hammer_break.ogg',wlkboom:'warlock_mark_explode.ogg',bone:'necro_bone_shield.ogg',fear:'warlock_fear_cast.ogg',cwave:'cold_wave_slide.ogg',chit:'cold_wave_hit.ogg',cube:'ice_cube.ogg',knife:'evil_knife_hit.ogg',fireboom:'fireball_ground_burn.ogg',thorn1:'thorns_1.ogg',thorn2:'thorns_2.ogg',thorn3:'thorns_3.ogg',thorn4:'thorns_4.ogg'};
let WARB=null,DASHB=null,SHOUTB=null,WHOOB=null,SWGB=null,GRRB=null,warReq=false;const warLoad=()=>{if(warReq)return;warReq=true;const ld=(u,set)=>fetch(u).then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b)).then(set).catch(()=>{});ld('audio/war_drums.ogg',d=>WARB=d);ld('audio/dash.ogg',d=>DASHB=d);ld('audio/axe_shout.ogg',d=>SHOUTB=d);ld('audio/whoosh.ogg',d=>WHOOB=d);ld('audio/swing.ogg',d=>SWGB=d);ld('audio/growl.ogg',d=>GRRB=d);THORN_B64.forEach((s,i)=>{const bin=atob(s),u8=new Uint8Array(bin.length);for(let j=0;j<bin.length;j++)u8[j]=bin.charCodeAt(j);AC.decodeAudioData(u8.buffer).then(d=>SREC['thorn'+(i+1)]=d).catch(()=>{})});for(const[k,f]of Object.entries(SRECF)){if(k.startsWith('thorn'))continue;const u=encodeURI('audio/'+f).replace(/#/g,'%23');const a=new Audio(u);a.preload='auto';SAUD[k]=a;fetch(u).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()}).then(b=>AC.decodeAudioData(b)).then(d=>SREC[k]=d).catch(()=>{})}};
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state=='suspended')AC.resume();warLoad()}));
const lastSnd={};
// Live voices (each sound is a few WebAudio nodes); past AV_MAX new sounds are dropped so big fights don't choke the audio thread.
let AV=0;const AV_MAX=32,voice=n=>{AV++;n.onended=()=>AV--};
function snd(a,b,d,ty,v){if(!AC||mute||AV>=AV_MAX)return;const t=AC.currentTime,key=ty+a;if(t-lastSnd[key]<.04)return;lastSnd[key]=t;
 const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,b),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(audioOut());voice(o);o.start(t);o.stop(t+d)}
const SFX={coin:()=>snd(900,1500,.08,'square',.05),swing:()=>snd(420,120,.14,'sawtooth',.05),hit:()=>snd(180,60,.1,'square',.06),die:()=>snd(140,40,.25,'sawtooth',.07),hurt:()=>snd(110,45,.22,'sawtooth',.09),totem:()=>snd(160,320,.35,'triangle',.12),skill:()=>snd(250,600,.25,'sine',.1),shoot:()=>snd(900,500,.08,'square',.03),rain:()=>{if(!AC||mute)return;sNoise(0,.14,rnd(3200,4200),900,.07,'bandpass',2);sTone(.1,rnd(150,190),60,.07,'triangle',.06)},fire:()=>snd(700,200,.12,'sawtooth',.04),wave:()=>{if(!AC||mute)return;if(WARB){const b=AC.createBufferSource(),g=AC.createGain();b.buffer=WARB;g.gain.value=.375;b.connect(g);g.connect(audioOut());voice(b);b.start();return}for(const[t,v]of[[0,1.3],[.3,.8],[.48,.8],[.78,1.45]]){sTone(t,72,32,.6*v,'sine',.42*v,.002);sTone(t,130,55,.32*v,'sine',.16*v,.002);sTone(t,95,40,.45*v,'sawtooth',.1*v,.004,0,380);sTone(t+.025,88,38,.3*v,'sine',.15*v,.002);sNoise(t,.16,3000,250,.22*v,'lowpass',.9);sNoise(t,.55*v,700,70,.17*v,'lowpass',.7)}},lvl:()=>{snd(440,440,.12,'triangle',.1);setTimeout(()=>snd(554,554,.12,'triangle',.1),110);setTimeout(()=>snd(660,660,.25,'triangle',.1),220)}};
let NZB=null;const nzBuf=()=>{if(!NZB){const n=AC.sampleRate;NZB=AC.createBuffer(1,n,n);const d=NZB.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1}return NZB};
function sNoise(t0,d,f0,f1,v,ty='lowpass',q=1){if(AV>=AV_MAX)return;const t=AC.currentTime+t0,s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nzBuf();s.loop=true;fl.type=ty;fl.Q.value=q;
 fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 s.connect(fl);fl.connect(g);g.connect(audioOut());voice(s);s.start(t);s.stop(t+d+.05)}
function sTone(t0,a,b,d,ty,v,att=.008,vib=0,lp=0){if(AV>=AV_MAX)return;const t=AC.currentTime+t0,o=AC.createOscillator(),g=AC.createGain();let out=o;o.type=ty;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,b),t+d);
 if(lp){const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(lp,t);f.frequency.exponentialRampToValueAtTime(lp*.3,t+d);o.connect(f);out=f}
 if(vib){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=vib;lg.gain.value=a*.07;l.connect(lg);lg.connect(o.frequency);l.start(t);l.stop(t+d+.05)}
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+d);out.connect(g);g.connect(audioOut());voice(o);o.start(t);o.stop(t+d+.05)}
SFX.pdie=(v=1)=>{if(!AC||mute)return;sNoise(0,.16,4000,300,.32*v);sTone(0,95,32,.55,'sine',.4*v);
 sTone(.05,230,62,1.15,'sawtooth',.15*v,.04,7,1500);sTone(.05,150,44,1.15,'square',.06*v,.04,5.5,650);sNoise(.06,.95,1000,180,.09*v,'bandpass',4)};
SFX.thud=(v=1)=>{if(!AC||mute)return;sNoise(0,.32,700,60,.45*v);sTone(0,72,28,.38,'sine',.45*v);sNoise(.04,.55,2200,500,.05*v,'highpass')};
// Level-up fanfare: rising arpeggio with a shimmer, distinct from the generic 'lvl' blip.
SFX.lvlUp=()=>{if(!AC||mute)return;[523,659,784,1047].forEach((f,i)=>sTone(i*.09,f,f,.28,'triangle',.13));sTone(.36,1568,1568,.45,'sine',.07,.01,6)};
// Shop closing soon: three double bell strikes, in step with the screen flashes (#shopflash).
SFX.shopWarn=()=>{if(!AC||mute)return;for(let i=0;i<3;i++){const t=i*.5;sTone(t,988,980,.3,'triangle',.2);sTone(t+.14,1319,1308,.34,'triangle',.18);sTone(t,2637,2610,.2,'sine',.05)}};
// UI button clicks: a bright two-note chime for primary (gold) buttons, a soft short tick for everything else.
// Not SFX entries: sync.js wraps every SFX to broadcast it, and a host's menu clicks must not play on guests.
// The menu background replay forces mute=true each tick; AMB.mw holds the player's real mute, so use that while it runs.
const uiMuted=()=>typeof REPLAY!='undefined'&&REPLAY.amb&&window.AMB?AMB.mw:mute;
const UISND={primary:()=>{if(!AC||uiMuted())return;sTone(0,520,520,.1,'triangle',.1,.004);sTone(.06,780,780,.2,'triangle',.1,.004);sTone(.06,1560,1560,.12,'sine',.03,.004)},
 secondary:()=>{if(!AC||uiMuted())return;sTone(0,420,300,.06,'triangle',.07,.003);sNoise(0,.025,3000,1500,.03,'highpass')}};
// Same selector as the gold button style in css/style.css. Capture phase so the check runs before any handler changes the button.
const UI_PRIMARY_SEL='#main button.primary,#lobby .startbtn:not(:disabled):not(.force),#lobby button.on:not(.rdy):not(.rd),#lobby button.lpri,.cls-modal button.on';
// Uses pointerdown (not click): many buttons act on pointerdown and stop its propagation, or re-render before a click fires. The AudioContext is created here too because that propagation stop also starves the bubble-phase unlock listener above.
const uiClick=e=>{const b=e.target.closest&&e.target.closest('button');if(!b||b.disabled)return;AC=AC||new(window.AudioContext||window.webkitAudioContext)();warLoad();const play=(b.matches(UI_PRIMARY_SEL)?UISND.primary:UISND.secondary);
 // The context may still be suspended (autoplay policy): play once resume() settles instead of scheduling into a stopped clock.
 if(AC.state=='suspended')AC.resume().then(play).catch(()=>{});else play()};
addEventListener('pointerdown',uiClick,true);
SFX.chat=()=>{if(!AC||mute)return;sTone(0,880,880,.09,'sine',.09);sTone(.08,1320,1320,.16,'sine',.08)};
SFX.beat=()=>{if(!AC||mute)return;sTone(0,62,40,.13,'sine',.28);sTone(.2,58,38,.15,'sine',.2)};
SFX.rage=()=>{if(!AC||mute)return;sTone(0,90,190,.5,'sawtooth',.16,.05,11,900);sTone(.04,135,70,.6,'square',.07,.04,8,600);sNoise(0,.55,500,1400,.12,'bandpass',3);
 for(let i=0;i<6;i++)sTone(.1+i*.07,260+i*40,620+i*60,.08,'sine',.09)};
SFX.over=()=>{if(!AC||mute)return;[[220,0],[174.6,.5],[146.8,1]].forEach(([f,t])=>{sTone(.7+t,f,f*.985,1.5,'triangle',.1,.06);sTone(.7+t,f*1.5,f*1.48,1.5,'sine',.03,.06)});sTone(1.7,73.4,71,3.2,'sawtooth',.06,.5,0,450)};

// Ability sounds. They are SFX entries so sync.js also sends them to guests.
// T = sTone(start,from,to,dur,wave,vol,attack,vibrato,lowpass), N = sNoise(start,dur,from,to,vol,filter,q).
const lastFx={};
// Plays a recorded buffer; returns false while it isn't loaded so the caller can fall back to the synth.
const recSnd=(k,v)=>{const d=SREC[k];if(!d){const a=SAUD[k];if(!a||a.error)return false;if(AV>=AV_MAX)return true;const c=a.cloneNode();c.volume=Math.min(1,v*masterGain());c.play().catch(()=>{});return true}if(AV>=AV_MAX)return true;const b=AC.createBufferSource(),g=AC.createGain();b.buffer=d;g.gain.value=v;b.connect(g);g.connect(audioOut());voice(b);b.start();return true};
const addFx=(k,fn)=>{SFX[k]=()=>{if(!AC||mute)return;const t=AC.currentTime;if(t-lastFx[k]<.04)return;lastFx[k]=t;fn(sTone,sNoise)}};
// Druid thorns: the 4 recordings layered at once; reversed (also all at once) when the roots catch someone. Reversed buffers are built on first use.
const THK=['thorn1','thorn2','thorn3','thorn4'],THREV={};
const thornSnd=rev=>{if(!THK.every(k=>SREC[k])){if(rev||!THK.every(k=>SAUD[k]&&!SAUD[k].error))return false;if(AV<AV_MAX)for(const k of THK)recSnd(k,.5);return true}if(AV>=AV_MAX)return true;for(const k of THK){let d=SREC[k];if(rev){if(!THREV[k]){const r=AC.createBuffer(d.numberOfChannels,d.length,d.sampleRate);for(let c=0;c<d.numberOfChannels;c++)r.getChannelData(c).set(d.getChannelData(c).slice().reverse());THREV[k]=r}d=THREV[k]}const b=AC.createBufferSource(),g=AC.createGain();b.buffer=d;g.gain.value=.5;b.connect(g);g.connect(audioOut());voice(b);b.start()}return true};
Object.entries({
 // War axe: whirlwind, war trance, shout. 'whirl' is each spin.
 w0_0:(T,N)=>{T(0,150,95,.22,'sawtooth',.09,.02,0,900);N(0,.3,500,2600,.12,'bandpass',2)},
 w0_1:(T,N)=>{if(GRRB&&AV<AV_MAX){const b=AC.createBufferSource(),g=AC.createGain();b.buffer=GRRB;g.gain.value=.7;b.connect(g);g.connect(audioOut());voice(b);b.start();return}
 for(let i=0;i<3;i++)T(i*.16,85,45,.14,'sine',.35);T(.1,130,260,.6,'sawtooth',.08,.15,9,900)},
 w0_2:(T,N)=>{if(SHOUTB&&AV<AV_MAX){const b=AC.createBufferSource(),g=AC.createGain();b.buffer=SHOUTB;g.gain.value=.7;b.connect(g);g.connect(audioOut());voice(b);b.start();return}
 T(0,240,150,.55,'sawtooth',.16,.03,14,1800);T(0,180,110,.55,'square',.07,.03,11,900);N(0,.5,1600,500,.14,'bandpass',2)},
 whirl:(T,N)=>{N(0,.18,700,3000,.14,'bandpass',3);T(0,260,110,.14,'sawtooth',.04)},
 // Axe spin: recorded whoosh, replayed on every spin hit so it covers the whole whirlwind.
 axewhirl:(T,N)=>{if(!WHOOB||AV>=AV_MAX)return;const b=AC.createBufferSource(),g=AC.createGain();b.buffer=WHOOB;g.gain.value=.6;b.connect(g);g.connect(audioOut());voice(b);b.start()},
 // Axe basic attack: recorded sword whoosh, falls back to the synth swing until loaded.
 axeswing:(T,N)=>{if(!SWGB){T(0,420,120,.14,'sawtooth',.05);return}if(AV>=AV_MAX)return;const b=AC.createBufferSource(),g=AC.createGain();b.buffer=SWGB;g.gain.value=.6;b.connect(g);g.connect(audioOut());voice(b);b.start()},
 // Totems: fire, healing, stone claw.
 w1_0:(T,N)=>{N(0,.6,2400,200,.28);T(0,200,55,.45,'sawtooth',.12,.02,0,1200);T(0,75,35,.3,'sine',.25)},
 w1_1:(T,N)=>{[523,659,784,1047].forEach((f,i)=>T(i*.07,f,f,.4,'sine',.07,.03,5))},
 w1_2:(T,N)=>{T(0,95,38,.35,'sine',.35);N(0,.35,900,120,.25);N(.08,.18,2200,700,.08,'bandpass',4)},
 // Empowered totems (Totemic fury): a shared war horn and drum, then fire roar / healing bells / breaking rock.
 fury0:(T,N)=>{T(0,110,108,.75,'sawtooth',.12,.05,6,900);T(0,165,162,.75,'sawtooth',.07,.05,6,900);T(0,70,30,.45,'sine',.35);N(.12,.9,400,2800,.2,'bandpass',1.5);N(.2,.8,3200,250,.2);T(.2,70,28,.7,'sawtooth',.1,.02,0,800)},
 fury1:(T,N)=>{T(0,110,108,.75,'sawtooth',.12,.05,6,900);T(0,165,162,.75,'sawtooth',.07,.05,6,900);T(0,70,30,.45,'sine',.35);[784,988,1175,1568,1976].forEach((f,i)=>T(.14+i*.08,f,f,.8,'sine',.09,.01,6));N(.15,.8,4000,7000,.05,'highpass')},
 fury2:(T,N)=>{T(0,110,108,.75,'sawtooth',.12,.05,6,900);T(0,165,162,.75,'sawtooth',.07,.05,6,900);T(0,70,30,.45,'sine',.35);N(.12,.55,600,60,.45);T(.12,62,24,.85,'sine',.4);N(.26,.35,2600,500,.12,'bandpass',5);N(.4,.3,1800,350,.1,'bandpass',6)},
 // Bow: arrow rain, piercing arrow, poison arrows.
 w2_0:(T,N)=>{for(let i=0;i<5;i++)N(i*.05,.12,2000,5200,.07,'bandpass',6);T(0,320,140,.2,'triangle',.1)},
 w2_1:(T,N)=>{T(0,1600,300,.3,'sawtooth',.06,.008,0,4000);N(0,.35,6000,900,.15,'bandpass',3);T(0,220,90,.12,'triangle',.14)},
 w2_2:(T,N)=>{for(let i=0;i<6;i++)T(i*.06,rnd(180,320),rnd(500,800),.07,'sine',.1);N(0,.45,3500,1500,.05,'highpass')},
 // Druid: roots, rejuvenate, stoneskin, and the stoneskin explosion.
 w3_0:(T,N)=>{if(thornSnd(false))return;T(0,70,130,.55,'sawtooth',.14,.08,18,500);for(let i=0;i<5;i++)N(.05+i*.08,.07,rnd(900,1800),300,.14,'bandpass',5)},
 w3_1:(T,N)=>{[392,494,587,784,988].forEach((f,i)=>T(i*.09,f,f*1.01,.45,'triangle',.06,.05,6));N(0,.6,4000,7000,.025,'highpass')},
 w3_2:(T,N)=>{N(0,.2,1200,250,.22,'bandpass',2);T(0,160,80,.2,'square',.08,.008,0,700);T(.1,330,326,.45,'triangle',.08)},
 rootgrab:(T,N)=>{thornSnd(true)},
 // Stoneskin about to blow: dry stone tick + low knock, repeated faster as the time runs out.
 skinwarn:(T,N)=>{T(0,1500,1100,.07,'square',.07,.002,0,3000);T(0,300,180,.09,'triangle',.12,.002);N(0,.03,5000,2000,.08,'highpass')},
 skinboom:(T,N)=>{N(0,.45,1800,90,.35);T(0,110,32,.4,'sine',.35);for(let i=0;i<4;i++)N(.06+i*.05,.06,rnd(1500,3000),600,.08,'bandpass',6)},
 // Claws: bloodthirst, rend (and each swipe), piercing strike (charge, full charge, release).
 w4_0:(T,N)=>{T(0,120,60,.5,'sawtooth',.16,.06,22,700);T(.05,62,40,.14,'sine',.3);T(.25,58,38,.16,'sine',.25)},
 w4_1:(T,N)=>{N(0,.2,4500,1200,.12,'bandpass',4);T(0,200,110,.25,'sawtooth',.08,.02,16,900)},
 w4_2:(T,N)=>{T(0,110,440,.42,'sawtooth',.08,.2,10,1400);N(0,.42,300,2500,.07,'bandpass',3)},
 // Rend: deep, heavy tearing: descending metallic screech + three noise scratches + dull thud.
 rend:(T,N)=>{N(0,.16,7500,1500,.3,'bandpass',5);N(.025,.1,6000,2200,.22,'highpass');N(.05,.09,5200,1200,.2,'bandpass',6);T(0,1500,260,.17,'sawtooth',.11,.004,0,5000);T(0,2300,700,.1,'square',.04,.003,0,6000);T(0,150,48,.16,'sine',.3,.004)},
 charged:(T,N)=>{T(0,880,1320,.18,'triangle',.12)},
 pierce:(T,N)=>{N(0,.3,6500,500,.28,'bandpass',2);T(0,420,60,.28,'sawtooth',.11,.008,0,2000)},
 // Guardian: shield bash, defensive circle, defensive stance.
 w5_0:(T,N)=>{T(0,190,70,.18,'square',.1,.008,0,1200);T(0,640,610,.28,'triangle',.1);T(0,975,950,.2,'sine',.05);N(0,.12,3000,400,.2)},
 w5_1:(T,N)=>{T(0,220,440,.5,'sine',.14,.08);T(0,330,660,.5,'triangle',.07,.08);N(0,.45,600,3500,.06,'bandpass',4)},
 w5_2:(T,N)=>{[262,330,392].forEach(f=>T(0,f,f,.6,'triangle',.08,.04));T(0,90,60,.2,'sine',.25)},
 // Fire mage: great fireball, nova channel (and each nova), fire column.
 w6_0:(T,N)=>{N(0,.45,600,2600,.2,'bandpass',2);T(0,140,320,.35,'sawtooth',.1,.05,0,1200)},
 w6_1:(T,N)=>{T(0,80,320,1.2,'sawtooth',.1,.3,9,900);N(0,1.2,300,1800,.08,'bandpass',2)},
 w6_2:(T,N)=>{if(P.ffOn)return;N(0,.9,500,2200,.22,'bandpass',1.2);N(.05,.7,3000,400,.14);T(0,90,45,.8,'sawtooth',.12,.02,0,700);for(let i=0;i<7;i++)N(.1+i*.09+Math.random()*.05,.05,2500+Math.random()*2500,900,.12,'highpass')},
 nova:(T,N)=>{N(0,.3,2200,200,.3);T(0,160,50,.25,'sine',.22)},
 // Alchemy: healing, stun and war potions, plus the throw and the shattering flask.
 w7_0:(T,N)=>{[523,659,880].forEach((f,i)=>T(i*.07,f,f*1.02,.3,'sine',.08,.02,6));N(0,.2,1200,3000,.06,'bandpass',3)},
 w7_1:(T,N)=>{T(0,900,300,.25,'square',.06,.008,25);N(0,.2,1500,4000,.08,'bandpass',3)},
 w7_2:(T,N)=>{T(0,150,300,.35,'sawtooth',.1,.05,9,1200);T(.05,220,440,.3,'triangle',.08)},
 flask:(T,N)=>{N(0,.18,700,2200,.09,'bandpass',3);T(0,500,800,.1,'sine',.06)},
 shatter:(T,N)=>{N(0,.14,6000,2500,.2,'highpass');N(.03,.3,900,200,.14);T(0,2200,1400,.08,'triangle',.07)},
 // Two-handed hammer: electric stomp, mace blow, rupture.
 w8_0:(T,N)=>{T(0,90,30,.45,'sine',.4);N(0,.4,6000,900,.2,'bandpass',3);T(0,1200,200,.2,'square',.07,.008,40)},
 w8_1:(T,N)=>{N(0,.2,500,2200,.14,'bandpass',2);T(.08,120,35,.4,'sine',.4);N(.08,.3,1400,120,.28)},
 w8_2:(T,N)=>{if(recSnd('hammer',.3))return;N(0,.8,1800,70,.17);T(0,80,26,.7,'sine',.17);for(let i=0;i<6;i++)N(.08+i*.07,.08,rnd(900,2200),300,.05,'bandpass',5)},
 // Hammer victim crashing into a wall: anvil clang, stone crunch, falling rubble and a wobbling "boing".
 wallslam:(T,N)=>{N(0,.06,7000,2500,.5,'highpass');T(0,130,28,.7,'sine',.55);N(0,.45,1100,60,.5);
  [[523,.2],[1244,.13],[2093,.08],[3322,.04]].forEach(([f,v])=>T(0,f,f*.985,1.1,'triangle',v,.003));
  for(let i=0;i<9;i++)N(.07+i*.055,.05,rnd(700,2600),300,.2*(1-i/11),'bandpass',6);
  T(.18,420,90,.7,'sine',.16,.02,13)},
 // Two-handed spear: lunge,multi thrust, lancer's charge.
 w9_0:(T,N)=>{N(0,.2,900,3500,.16,'bandpass',2);T(0,220,520,.18,'sawtooth',.08)},
 w9_1:(T,N)=>{for(let i=0;i<4;i++)N(i*.07,.08,2200,4200,.1,'bandpass',4)},
 w9_2:(T,N)=>{T(0,150,330,.5,'sawtooth',.14,.05,12,1400);N(0,.45,400,2600,.1,'bandpass',2)},
 // Ice mage staff: cold wave, blizzard, ice cube, plus the basic ice ball and its explosion.
 w10_0:(T,N)=>{N(0,.7,200,900,.14,'bandpass',1.5);T(0,180,320,.6,'sine',.07,.25,6)},
 w10_1:(T,N)=>{N(0,1.4,700,3200,.06,'bandpass',2);N(.1,1.2,5000,7000,.02,'highpass');T(0,520,300,.9,'sine',.035,.2,7)},
 w10_2:(T,N)=>{if(recSnd('cube',.7))return;[880,1175,1568].forEach((f,i)=>T(i*.05,f,f*.99,.5,'triangle',.08));N(0,.25,6000,2000,.14,'highpass')},
 iceshot:(T,N)=>{N(0,.16,3000,6000,.08,'bandpass',4);T(0,900,1400,.1,'sine',.05)},
 iceboom:(T,N)=>{N(0,.3,7000,1500,.18,'highpass');T(0,1800,700,.18,'triangle',.08);T(0,120,50,.22,'sine',.22)},
 // Each cold wave: a gust of wind that swells and dies down, with a thin whistle. Its impact: a muffled rush and frost crackling.
 coldwave:(T,N)=>{if(recSnd('cwave',.6))return;N(0,.75,250,1700,.3,'bandpass',1.4);N(.12,.65,1900,350,.2,'bandpass',2.5);N(0,.7,500,150,.2);T(.05,620,980,.55,'sine',.035,.2,9)},
 coldhit:(T,N)=>{if(recSnd('chit',.7))return;N(0,.55,2400,180,.3);for(let i=0;i<7;i++)N(.03+i*.045,.03,rnd(3500,6500),2500,.11,'bandpass',9);T(0,90,45,.3,'sine',.2)},
 // Necromancer staff: bone shield, skeletons, spectral hook, plus the bone bolt and the hook's catch.
 w11_0:(T,N)=>{if(recSnd('bone',.7))return;for(let i=0;i<5;i++)N(i*.05,.06,rnd(1200,2600),500,.16,'bandpass',6);T(0,180,120,.4,'triangle',.12)},
 w11_1:(T,N)=>{T(0,70,160,.7,'sawtooth',.12,.15,7,700);for(let i=0;i<7;i++)N(.1+i*.07,.05,rnd(900,2400),600,.13,'bandpass',7)},
 w11_2:(T,N)=>{T(0,700,180,.45,'sine',.12,.02,14);N(0,.4,500,2600,.1,'bandpass',3)},
 boneshot:(T,N)=>{N(0,.08,2600,1200,.09,'bandpass',5);T(0,520,260,.07,'triangle',.05)},
 hookhit:(T,N)=>{N(0,.2,1800,300,.22);T(0,120,50,.25,'sine',.25);T(.03,900,300,.25,'sine',.07,.01,18)},
 // Deadly touch (3rd hit): dark burst: sub-bass thump, sinking noise roar, cracking bones and a descending dissonant wail.
 necropop:(T,N)=>{N(0,.08,6000,1500,.4,'highpass');T(0,95,24,.9,'sine',.55,.003);T(0,160,45,.6,'sawtooth',.18,.01,0,500);N(0,.7,1400,70,.45);T(.03,311,196,.8,'sawtooth',.07,.03,6,900);T(.03,330,208,.8,'sawtooth',.07,.03,6,900);for(let i=0;i<6;i++)N(.07+i*.06,.05,rnd(900,2400),400,.16*(1-i/9),'bandpass',6)},
 // Dual daggers: malign blade (and its hit), stealth, stab & slash.
 w12_0:(T,N)=>{N(0,.18,4000,900,.18,'bandpass',4);T(0,700,200,.2,'sawtooth',.07)},
 w12_1:(T,N)=>{N(0,.6,1800,200,.16,'bandpass',2);T(0,300,80,.5,'sine',.1,.05,8)},
 w12_2:(T,N)=>{N(0,.1,6000,2000,.2,'bandpass',4);N(.09,.12,5000,1200,.22,'bandpass',4);T(.09,260,70,.18,'sawtooth',.1)},
 // Illusion orb: soul twin, shooting star, magic nova, plus the delayed cut and the star's impact.
 w13_0:(T,N)=>{T(0,330,990,.4,'sine',.09,.05,9);T(.05,495,1320,.4,'triangle',.05)},
 w13_1:(T,N)=>{N(0,.45,1500,6000,.08,'bandpass',3);T(0,1600,500,.4,'sine',.08)},
 w13_2:(T,N)=>{[392,523,659,880].forEach((f,i)=>T(i*.06,f,f*1.02,.7,'sine',.06,.1,5));N(0,.6,400,3000,.08,'bandpass',2)},
 illucast:(T,N)=>{T(0,700,1100,.18,'sine',.05,.02,12)},
 illuhit:(T,N)=>{N(0,.12,6000,2500,.12,'bandpass',4);T(0,1200,400,.12,'triangle',.06)},
 starboom:(T,N)=>{N(0,.35,5000,400,.2);T(0,900,200,.3,'triangle',.1);[1318,1760].forEach((f,i)=>T(.05+i*.05,f,f,.3,'sine',.05))},
 // Warlock: blood orb, detonation channel (1.5 s warning: quickening heartbeat, rising growl, chattering teeth), dread leap.
 w14_0:(T,N)=>{N(0,.35,900,200,.2);T(0,260,70,.4,'sawtooth',.09,.02,11,900)},
 w14_1:(T,N)=>{[0,.4,.72,.98,1.18,1.33].forEach(t=>{T(t,85,45,.12,'sine',.4);N(t+.05,.04,2600,1400,.16,'bandpass',9)});T(0,70,520,1.5,'sawtooth',.11,1.2,14,1800);N(0,1.5,200,3200,.1,'bandpass',3)},
 w14_2:(T,N)=>{N(0,.3,500,3000,.2,'bandpass',2);T(0,200,60,.3,'sawtooth',.1)},
 wlkshot:(T,N)=>{N(0,.09,1100,350,.09,'bandpass',3);T(0,300,110,.1,'sine',.07)},
 wlkblast:(T,N)=>{N(0,.5,1600,80,.35);T(0,130,35,.45,'sine',.35);T(.08,900,300,.7,'sawtooth',.06,.05,13,1500)},
 // The jaws snapping shut, then the burst.
 wlkboom:(T,N)=>{if(recSnd('wlkboom',.7))return;N(0,.05,6000,2500,.4,'bandpass',6);T(0,1400,200,.07,'square',.14);N(.07,.6,2800,60,.45);T(.07,150,30,.6,'sine',.45);T(.1,700,90,.5,'sawtooth',.09,.02,20)},
 wlkfear:(T,N)=>{if(recSnd('fear',.7))return;T(0,500,160,.4,'sawtooth',.08,.02,14,1200);N(0,.4,2500,500,.1,'bandpass',3)},
 wlkhop:(T,N)=>{N(0,.1,500,1800,.12,'bandpass',3);T(0,180,520,.14,'sine',.16)},
 wlkland:(T,N)=>{N(0,.09,900,200,.2);T(0,160,60,.16,'sine',.3)},
 knifehit:(T,N)=>{if(recSnd('knife',.8))return;N(0,.15,2500,500,.2);T(0,900,150,.3,'square',.07,.008,20)},
 // Stealth: a soft puff of smoke with a rising-then-falling whistle.
 stealth:(T,N)=>{N(0,.5,2200,300,.22,'bandpass',1.5);N(.05,.7,900,150,.16);T(0,500,1900,.22,'sine',.09,.03,6);T(.2,1900,700,.4,'sine',.07,.01,5)},
 // Windblade Master: dash with clone, wind cuts buff, leap; plus the flying cut and the landing.
 w15_0:(T,N)=>{N(0,.3,600,5000,.2,'bandpass',3);T(0,500,1400,.2,'sine',.06)},
 w15_1:(T,N)=>{N(0,.8,400,2600,.14,'bandpass',2);T(0,260,780,.6,'triangle',.07,.1,9)},
 w15_2:(T,N)=>{N(0,.7,300,3800,.18,'bandpass',2);T(0,200,700,.5,'sine',.08)},
 // Third-hit warning (0.25 s): a sharp ping, then a fluttering whistle that climbs until the cut flies.
 windwarn:(T,N)=>{T(0,2350,2300,.09,'square',.08);T(0,700,2800,.27,'triangle',.22,.2,32);T(0,1050,4200,.27,'sine',.09,.2,32);N(0,.27,900,6500,.14,'bandpass',6)},
 windshot:(T,N)=>{N(0,.28,5000,900,.22,'bandpass',4);T(0,1300,500,.2,'sine',.05)},
 // Bard: plucked guitar strings (short triangle/saw notes) and the side drum (low sine thump plus a skin slap).
 // Priest: soft bells and choir-like sine chords.
 w17_0:(T,N)=>{T(0,330,660,.7,'sine',.1,.08,6);T(0,495,990,.7,'sine',.06,.1,6)},
 w17_1:(T,N)=>{T(0,392,784,.6,'triangle',.09,.08,5);N(0,.4,2000,6000,.04,'highpass')},
 w17_2:(T,N)=>{for(const f of[262,330,392,523])T(0,f,f*1.01,.55,'sine',.08,.03,5)},
 // Mud Cultist: wet low thuds.
 w18_0:(T,N)=>{T(0,150,60,.35,'sine',.22,.01);N(0,.3,700,180,.14,'bandpass',1.2)},
 w18_1:(T,N)=>{T(0,130,55,.35,'sine',.22,.01);N(0,.3,600,160,.14,'bandpass',1.2)},
 w18_2:(T,N)=>{T(0,110,45,.4,'sine',.22,.01);N(0,.35,500,140,.14,'bandpass',1.2)},
 mudboom:(T,N)=>{T(0,80,32,.6,'sine',.34,.004);N(0,.45,1200,120,.24,'lowpass');N(.05,.35,700,200,.12,'bandpass',1.5)},
 mudroll:(T,N)=>{T(0,70,120,.8,'sine',.18,.08);N(0,.8,300,800,.14,'bandpass',1.6)},
 mudpunch:(T,N)=>{T(0,95,45,.2,'sine',.26,.003);N(0,.16,900,220,.17,'bandpass',1.4)},
 prshot:(T,N)=>{T(0,880,1320,.16,'sine',.08,.004);N(0,.08,5000,8000,.03,'highpass')},
 prorb:(T,N)=>{T(0,220,440,.5,'sine',.18,.01);T(0,880,660,.45,'triangle',.07,.01,8);N(0,.35,800,4000,.1,'bandpass',2)},
 prshield:(T,N)=>{for(const[i,f]of[523,659,784,1047].entries())T(i*.05,f,f,.5,'sine',.09,.02,4)},
 prslow:(T,N)=>{T(0,660,330,.4,'triangle',.12,.01);N(0,.4,3000,500,.12,'bandpass',1.5)},
 prsilence:(T,N)=>{T(0,440,110,.5,'sine',.18,.01,12);N(0,.3,1200,200,.12,'lowpass')},
 prheal:(T,N)=>{for(const[i,f]of[587,740,880,1175].entries())T(i*.06,f,f,.45,'sine',.08,.02,5)},
 bardwave:(T,N)=>{T(0,392,388,.22,'triangle',.13,.004);T(0,784,776,.12,'sawtooth',.03,.004,0,2400);N(0,.04,3500,1800,.06,'bandpass',3)},
 bardcone:(T,N)=>{T(0,150,48,.28,'sine',.34,.004);N(0,.12,1400,300,.24,'bandpass',1.4)},
 bardfinale:(T,N)=>{for(const[i,f]of[196,247,294,392].entries())T(i*.018,f,f*.985,.45,'sawtooth',.06,.005,6,2000);T(0,98,96,.4,'triangle',.14,.005)},
 bardwar:(T,N)=>{for(const f of[147,220,294,440])T(0,f,f*1.03,.6,'sawtooth',.075,.01,14,2600);N(0,.45,500,3800,.16,'bandpass',2)},
 bardheal:(T,N)=>{for(const[i,f]of[392,494,587,784].entries())T(i*.11,f,f,.5,'triangle',.09,.02,5)},
 barddance:(T,N)=>{for(const[i,f]of[523,659,587,784,880].entries())T(i*.075,f,f,.18,'triangle',.1,.005);N(0,.4,5000,8000,.04,'highpass')},
 barddrum:(T,N)=>{T(0,120,52,.2,'sine',.32,.003);N(0,.07,900,250,.2,'lowpass');T(.09,170,80,.14,'sine',.18,.003)},
 bardroll:(T,N)=>{for(let i=0;i<5;i++){T(i*.045,140+i*12,55,.16,'sine',.2,.003);N(i*.045,.06,1600,400,.12,'bandpass',1.5)}T(.26,90,36,.45,'sine',.4,.004)},
 bardland:(T,N)=>{T(0,110,34,.4,'sine',.4,.004);N(0,.3,2200,200,.22,'lowpass');for(const f of[220,277,330])T(.03,f,f*.98,.4,'sawtooth',.05,.01,7,1800)},
 w16_0:(T,N)=>{for(const[i,f]of[330,415,494].entries())T(i*.06,f,f,.3,'triangle',.09,.004)},
 w16_1:(T,N)=>{T(0,105,60,.22,'sine',.3,.003);N(0,.1,1000,300,.16,'bandpass',1.5)},
 w16_2:(T,N)=>{T(0,260,880,.35,'triangle',.12,.01,10);N(0,.3,500,3000,.1,'bandpass',3)},
 windland:(T,N)=>{N(0,.5,2600,150,.3);T(0,120,45,.35,'sine',.3);N(.02,.2,6000,2500,.15,'bandpass',3)},
 // Item actives.
 potion:(T,N)=>{for(let i=0;i<3;i++)T(i*.1,300+i*60,160+i*40,.09,'sine',.18);T(.32,600,900,.18,'triangle',.07)},
 regen:(T,N)=>{[440,554,659].forEach((f,i)=>T(i*.1,f,f*1.02,.5,'sine',.07,.1,4))},
 charges:(T,N)=>{[700,900,1150,1500].forEach((f,i)=>T(i*.05,f,f*1.2,.1,'triangle',.07))},
 heal:(T,N)=>{[660,880,1320].forEach((f,i)=>T(i*.08,f,f,.45,'sine',.09,.03))},
 // Dash: recorded whoosh (audio/dash.ogg), silent until it has loaded.
 dash:(T,N)=>{if(!DASHB||AV>=AV_MAX)return;const b=AC.createBufferSource(),g=AC.createGain();b.buffer=DASHB;g.gain.value=.5;b.connect(g);g.connect(audioOut());voice(b);b.start()},
 roll:(T,N)=>{N(0,.3,1400,250,.18);N(.18,.16,900,200,.12)},
 flash:(T,N)=>{T(0,200,2400,.12,'square',.05);T(.1,2400,600,.18,'sine',.1);N(0,.15,7000,2000,.1,'highpass')},
 // Monster abilities: slime leap, bomb fuse and blast, specter, scorpion.
 leap:(T,N)=>{T(0,120,420,.3,'sine',.14,.05,12)},
 splat:(T,N)=>{N(0,.28,1500,120,.3);T(0,220,50,.25,'sine',.2,.008,20)},
 fuse:(T,N)=>{N(0,.75,5000,7000,.07,'highpass');for(let i=0;i<5;i++)T(i*(.18-i*.015),900+i*150,900+i*150,.05,'square',.05)},
 boom:(T,N)=>{N(0,.6,3000,60,.45);T(0,100,26,.55,'sine',.45)},
 fireboom:(T,N)=>{if(recSnd('fireboom',.7))return;N(0,.6,3000,60,.45);T(0,100,26,.55,'sine',.45)},
 phase:(T,N)=>{T(0,300,900,.6,'sine',.09,.3,8);T(0,306,880,.6,'triangle',.05,.3,6)},
 blink:(T,N)=>{T(0,1400,180,.22,'sine',.14,.008,30);N(0,.2,500,4000,.08,'bandpass',4)},
 aim:(T,N)=>{for(let i=0;i<8;i++)N(i*.06,.035,3000,2200,.1,'bandpass',8)},
 sting:(T,N)=>{N(0,.2,7000,1800,.16,'bandpass',4);T(0,900,200,.16,'sawtooth',.05)},
 shadowaim:(T,N)=>{T(0,110,330,.58,'sawtooth',.07,.2,12,900);N(0,.58,300,2400,.07,'bandpass',5)},
 shadowray:(T,N)=>{N(0,.35,3500,250,.24,'bandpass',2);T(0,520,50,.35,'sawtooth',.12,.008,0,1800)},
 shadoworb:(T,N)=>{T(0,330,180,.22,'sine',.09,.02,9)},
 shadowboom:(T,N)=>{N(0,.32,1200,100,.22);T(0,140,40,.3,'sine',.25)}
}).forEach(([k,fn])=>addFx(k,fn));
// Volume slider pinned bottom-right of the pause overlay, next to the music button (outside #pmb so it survives menu redraws).
{const box=document.getElementById('volbox'),sl=document.getElementById('volsl');if(box&&sl){
 const sync=()=>{box.classList.toggle('mute',masterVol==0);box.classList.toggle('lo',masterVol>0&&masterVol<.5)};
 sl.value=Math.round(masterVol*100);sync();
 sl.addEventListener('input',()=>{setVolume(sl.value/100);sync()});
 box.addEventListener('pointerdown',e=>e.stopPropagation());
 // Hand focus back to the game so P / Escape keep working (input.js ignores keys typed into inputs).
 sl.addEventListener('change',()=>sl.blur())}}
