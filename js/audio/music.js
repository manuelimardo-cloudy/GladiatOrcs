// Background music: experimental war drums, composed on the fly so it never loops the same way twice. Each section is a few bars in
// one groove, written as a list of hits that are scheduled shortly before they sound. Toggled from the pause menu; M mutes it.
const MUSIC=(()=>{
 const BPM=92,STEP=60/BPM/4,VOL=.3,KEY='orcMusic',AHEAD=1.5;
 let on=true,kit=null,loading=false,gain=null,buses=null,events=[],next=0,count=0,recent=[];const live=new Set();
 try{on=localStorage.getItem(KEY)!='0'}catch(e){}
 const rand=(a,b)=>a+Math.random()*(b-a),pickOne=a=>a[Math.random()*a.length|0],ACC={X:1,x:.65,o:.32};

 // Each instrument is synthesized once as a single hit.
 function hit(rate,dur,build){
  const c=new OfflineAudioContext(1,Math.round(dur*rate),rate),nz=c.createBuffer(1,rate,rate),nd=nz.getChannelData(0);for(let i=0;i<rate;i++)nd[i]=Math.random()*2-1;
  const env=(d,v,att)=>{const g=c.createGain();g.gain.setValueAtTime(.0001,0);g.gain.exponentialRampToValueAtTime(v,att);g.gain.exponentialRampToValueAtTime(.0001,d);g.connect(c.destination);return g};
  const tone=(a,b,d,v,ty='sine',att=.003)=>{const o=c.createOscillator();o.type=ty;o.frequency.setValueAtTime(a,0);o.frequency.exponentialRampToValueAtTime(b,d*.6);o.connect(env(d,v,att));o.start()};
  const noise=(d,f0,f1,v,ty='lowpass',q=.8,att=.004)=>{const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=nz;s.loop=true;f.type=ty;f.Q.value=q;
   f.frequency.setValueAtTime(f0,0);f.frequency.exponentialRampToValueAtTime(f1,d);s.connect(f);f.connect(env(d,v,att));s.start()};
  build(tone,noise);return c.startRendering().then(b=>b.getChannelData(0))}
 // name: [length, stereo position, synth]
 const KIT={
  big:[.9,0,(T,N)=>{T(92,42,.9,.8);T(140,68,.35,.25,'triangle');N(.12,2400,200,.4);N(.8,320,60,.3)}],
  tom:[.4,-.35,(T,N)=>{T(165,88,.4,.4);T(240,130,.15,.1,'triangle');N(.1,3000,400,.22)}],
  stick:[.06,.45,(T,N)=>N(.06,2200,1500,.22,'bandpass',5)],
  wood:[.14,.6,T=>{T(620,560,.12,.22,'triangle');T(930,870,.07,.1)}],
  anvil:[1.1,-.55,(T,N)=>{[523,1187,1721,2593].forEach((f,i)=>T(f,f*.995,1.1-i*.2,.07-i*.012,'triangle'));N(.03,7000,4000,.2,'highpass')}],
  // Talking drum: the pitch bends upwards.
  talk:[.45,.35,(T,N)=>{T(95,210,.45,.38,'sine',.01);N(.08,1400,500,.14,'bandpass',2)}],
  chain:[.16,-.7,(T,N)=>N(.16,6500,4500,.12,'highpass',1,.03)],
  gong:[2.5,0,(T,N)=>{[55,82.7,113,151].forEach((f,i)=>T(f,f*.98,2.5-i*.3,.22-i*.04,'sine',.03));N(2.4,1200,150,.1,'bandpass',1,.05)}],
  // Rising skin rumble that leads into the next section.
  swell:[1.3,0,(T,N)=>N(1.3,150,2600,.3,'lowpass',2,1.25)]};
 const load=rate=>Promise.all(Object.entries(KIT).map(([k,[d,pan,fn]])=>hit(rate,d,fn).then(data=>{const buf=AC.createBuffer(1,data.length,rate);buf.copyToChannel(data,0);return[k,{buf,pan}]}))).then(Object.fromEntries);

 // Grooves, one character per 16th note: X = accent, x = normal, o = soft, . = rest. Lines of different length phase against each other.
 const GROOVES={
  march:{bars:4,len:16,p:{big:['X.......X.....x.','X.....x.X.....x.'],tom:['....x..x....x...','....x..x....x.xx'],stick:['..o...o...o...oo','o.o.o.o.o.o.o.oo']}},
  gallop:{bars:4,len:16,p:{big:['X.xxX.xxX.xxX.xx','X.xxX.xxX...X.X.'],tom:['....X.......X...','....X.....x.X.xx'],chain:['x.o.x.o.x.o.x.o.']}},
  // 7/8: a limping, off-balance march.
  seven:{bars:4,len:14,p:{big:['X.....x.X.....','X...X...x.X...'],tom:['....x.....x.x.','..x...x...x.xx'],wood:['x..x..x..x.x..'],anvil:['..........X...','..............']}},
  // Triplet war dance.
  dance:{bars:4,len:12,p:{big:['X.....X.....','X..x..X.....'],talk:['...x....x.x.','..x..x...x.x'],stick:['x.ox.ox.ox.o'],tom:['.........xxx','......x..x..']}},
  // Three against four.
  clash:{bars:4,len:16,p:{big:['X.......x.......'],wood:['x..'],tom:['o...x'],talk:['......x.......x.','.............x..'],chain:['..x...x...x...x.']}},
  // Breakdown: space, forge hits and heartbeat.
  forge:{bars:2,len:16,p:{big:['X..x............'],anvil:['........X.......','....X.......X...'],chain:['..o.......o...o.'],wood:['.............o.o','................']}},
  // Call and answer between the two drum lines.
  call:{bars:4,len:16,p:{big:['X.x.X...........','................'],talk:['................','x.x.x..x........'],tom:['................','........X.XxX...'],stick:['........o.o.o.o.','o...............']}},
  charge:{bars:2,len:16,p:{big:['X...X...X...X...','X...X...X.X.X.X.'],tom:['xoxoXoxoxoxoXoxx'],stick:['..x...x...x...x.'],anvil:['X...............','................']}}};
 const FILLS=['..x.x.xxooxxxxXX','X..X..X.X.X.XXXX','oooxxxXX....X.X.','x.xx.x.xx.x.XX..'];

 // Writes one section: its hits as [time from the section start, instrument, volume, speed], and how long it lasts.
 function compose(name){
  const g=GROOVES[name],dur=g.bars*g.len*STEP,list=[],mix=(k,t,v,speed=1)=>list.push([Math.max(0,t),k,v,speed]);
  // Every section gets its own tuning, and sometimes loses one line so the same groove sounds different next time.
  const tune=rand(.86,1.14),names=Object.keys(g.p),mute1=Math.random()<.35?pickOne(names.filter(k=>k!='big')):null;
  const play=(k,i,ch,swing)=>{const t=i*STEP+swing+rand(0,.008),v=ACC[ch]*rand(.85,1.1),sp=k=='tom'||k=='talk'||k=='wood'?tune*pickOne([1,1,1,.8,1.25]):rand(.97,1.03);
   mix(k,t,v,sp);if(ch=='X'&&k!='anvil')mix(k,t+.022,v*.35,sp)};
  const fillAt=g.bars*g.len-8,fill=Math.random()<.7?pickOne(FILLS).slice(-8):null;
  for(const k of names){if(k==mute1)continue;const lines=g.p[k],seq=Array.from({length:g.bars},(_,b)=>lines[b%lines.length]);
   // Short lines (polyrhythms) repeat across bar lines.
   const short=lines[0].length<g.len,flat=short?null:seq.join('');
   for(let i=0;i<g.bars*g.len;i++){if(fill&&k=='tom'&&i>=fillAt)continue;const ch=short?lines[0][i%lines[0].length]:flat[i];
    if(ch=='.'){if((k=='stick'||k=='tom')&&Math.random()<.03)play(k,i,'o',0);continue}
    if(ch=='o'&&Math.random()<.15)continue;play(k,i,ch,i%2?STEP*.08:0)}}
  if(fill)[...fill].forEach((ch,i)=>{if(ch!='.')play('tom',fillAt+i,ch,0)});
  if(count==0||Math.random()<.25)mix('gong',0,.8);
  if(Math.random()<.35)mix('swell',dur-1.3,.6);
  return{list:list.sort((a,b)=>a[0]-b[0]),dur}}
 // Never repeats either of the last two grooves; starts on the march.
 function choose(){const name=count?pickOne(Object.keys(GROOVES).filter(k=>!recent.includes(k))):'march';recent=[name,...recent].slice(0,2);return name}
 // One stereo position per instrument, into a soft clipper so stacked hits never crack, into the volume.
 function wire(){
  const pre=AC.createGain(),clip=AC.createWaveShaper(),curve=new Float32Array(1024);for(let i=0;i<1024;i++)curve[i]=Math.tanh((i/511.5-1)*2);
  pre.gain.value=.4;clip.curve=curve;pre.connect(clip);clip.connect(gain);
  buses={};for(const k in kit){const p=AC.createStereoPanner();p.pan.value=kit[k].pan;p.connect(pre);buses[k]=p}}
 function queue(){
  const now=AC.currentTime;
  // After a stall, start over from the present instead of firing everything that was missed at once.
  if(next<now){next=now+.05;events=[]}
  while(next<now+AHEAD){const{list,dur}=compose(choose());for(const[t,...e]of list)events.push([next+t,...e]);next+=dur;count++;events.sort((a,b)=>a[0]-b[0])}
  while(events.length&&events[0][0]<now+AHEAD){const[t,k,v,speed]=events.shift(),s=AC.createBufferSource(),g=AC.createGain();
   s.buffer=kit[k].buf;s.playbackRate.value=speed;g.gain.value=v;s.connect(g);g.connect(buses[k]);s.onended=()=>{live.delete(s);g.disconnect()};live.add(s);s.start(Math.max(now,t))}}
 function start(){
  if(!kit){if(!loading){loading=true;load(AC.sampleRate).then(k=>{kit=k;update()}).catch(()=>{})}return}
  const t=AC.currentTime;gain=AC.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(VOL,t+.4);gain.connect(AC.destination);wire();next=count=0;events=[];recent=[]}
 function stop(){const t=AC.currentTime;gain.gain.cancelScheduledValues(t);gain.gain.setValueAtTime(gain.gain.value,t);gain.gain.linearRampToValueAtTime(0,t+.25);live.forEach(s=>s.stop(t+.3));live.clear();gain=null}
 // Plays during a match (also while paused or in the market), not in the menus or after the game ends.
 function update(){if(!AC)return;const want=on&&!mute&&state!='menu'&&state!='over';if(want&&!gain)start();else if(!want&&gain)stop();if(gain)queue()}
 setInterval(update,250);
 // Speaker icon pinned bottom-right of the pause overlay (outside #pmb so it survives menu redraws); slashed when off.
 const mb=document.getElementById('musbtn'),sync=()=>{if(!mb)return;mb.classList.toggle('off',!on);mb.title=on?'Música activada':'Música desactivada';mb.setAttribute('aria-pressed',on?'true':'false')};
 const toggle=()=>{on=!on;try{localStorage.setItem(KEY,on?'1':'0')}catch(e){}sync();update()};
 if(mb){mb.addEventListener('pointerdown',e=>{e.stopPropagation();toggle()});sync()}
 return{btn:()=>'',toggle}
})();
