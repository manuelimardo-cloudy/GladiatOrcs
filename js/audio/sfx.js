// Synthesized sound effects.
let AC,mute=false;
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state=='suspended')AC.resume()}));
const lastSnd={};
function snd(a,b,d,ty,v){if(!AC||mute)return;const t=AC.currentTime,key=ty+a;if(t-lastSnd[key]<.04)return;lastSnd[key]=t;
 const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,b),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d)}
const SFX={coin:()=>snd(900,1500,.08,'square',.05),swing:()=>snd(420,120,.14,'sawtooth',.05),hit:()=>snd(180,60,.1,'square',.06),die:()=>snd(140,40,.25,'sawtooth',.07),hurt:()=>snd(110,45,.22,'sawtooth',.09),dash:()=>snd(300,900,.15,'sine',.08),totem:()=>snd(160,320,.35,'triangle',.12),skill:()=>snd(250,600,.25,'sine',.1),shoot:()=>snd(900,500,.08,'square',.03),rain:()=>{if(!AC||mute)return;sNoise(0,.14,rnd(3200,4200),900,.07,'bandpass',2);sTone(.1,rnd(150,190),60,.07,'triangle',.06)},fire:()=>snd(700,200,.12,'sawtooth',.04),wave:()=>snd(110,90,.6,'sawtooth',.08),lvl:()=>{snd(440,440,.12,'triangle',.1);setTimeout(()=>snd(554,554,.12,'triangle',.1),110);setTimeout(()=>snd(660,660,.25,'triangle',.1),220)}};
let NZB=null;const nzBuf=()=>{if(!NZB){const n=AC.sampleRate;NZB=AC.createBuffer(1,n,n);const d=NZB.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1}return NZB};
function sNoise(t0,d,f0,f1,v,ty='lowpass',q=1){const t=AC.currentTime+t0,s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nzBuf();s.loop=true;fl.type=ty;fl.Q.value=q;
 fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 s.connect(fl);fl.connect(g);g.connect(AC.destination);s.start(t);s.stop(t+d+.05)}
function sTone(t0,a,b,d,ty,v,att=.008,vib=0,lp=0){const t=AC.currentTime+t0,o=AC.createOscillator(),g=AC.createGain();let out=o;o.type=ty;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,b),t+d);
 if(lp){const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(lp,t);f.frequency.exponentialRampToValueAtTime(lp*.3,t+d);o.connect(f);out=f}
 if(vib){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=vib;lg.gain.value=a*.07;l.connect(lg);lg.connect(o.frequency);l.start(t);l.stop(t+d+.05)}
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+d);out.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.05)}
SFX.pdie=(v=1)=>{if(!AC||mute)return;sNoise(0,.16,4000,300,.32*v);sTone(0,95,32,.55,'sine',.4*v);
 sTone(.05,230,62,1.15,'sawtooth',.15*v,.04,7,1500);sTone(.05,150,44,1.15,'square',.06*v,.04,5.5,650);sNoise(.06,.95,1000,180,.09*v,'bandpass',4)};
SFX.thud=(v=1)=>{if(!AC||mute)return;sNoise(0,.32,700,60,.45*v);sTone(0,72,28,.38,'sine',.45*v);sNoise(.04,.55,2200,500,.05*v,'highpass')};
// Level-up fanfare: rising arpeggio with a shimmer, distinct from the generic 'lvl' blip.
SFX.lvlUp=()=>{if(!AC||mute)return;[523,659,784,1047].forEach((f,i)=>sTone(i*.09,f,f,.28,'triangle',.13));sTone(.36,1568,1568,.45,'sine',.07,.01,6)};
SFX.chat=()=>{if(!AC||mute)return;sTone(0,880,880,.09,'sine',.09);sTone(.08,1320,1320,.16,'sine',.08)};
SFX.beat=()=>{if(!AC||mute)return;sTone(0,62,40,.13,'sine',.28);sTone(.2,58,38,.15,'sine',.2)};
SFX.rage=()=>{if(!AC||mute)return;sTone(0,90,190,.5,'sawtooth',.16,.05,11,900);sTone(.04,135,70,.6,'square',.07,.04,8,600);sNoise(0,.55,500,1400,.12,'bandpass',3);
 for(let i=0;i<6;i++)sTone(.1+i*.07,260+i*40,620+i*60,.08,'sine',.09)};
SFX.over=()=>{if(!AC||mute)return;[[220,0],[174.6,.5],[146.8,1]].forEach(([f,t])=>{sTone(.7+t,f,f*.985,1.5,'triangle',.1,.06);sTone(.7+t,f*1.5,f*1.48,1.5,'sine',.03,.06)});sTone(1.7,73.4,71,3.2,'sawtooth',.06,.5,0,450)};
