// Generative band for 警犬出动 (from 一手牵十条狗). One original bouncy 8-bar tune in F; every breed in your
// hand adds its own bark part, so a full hand turns into a dog choir. Three arrangements:
// 日常 (daily), 圣诞 (sleigh bells + glockenspiel), 爵士 (swing, walking bass, brushes).
const MEL=[[72,74,77,0,77,79,77,0],[81,0,79,77,74,0,72,0],[70,72,74,0,74,77,74,0],[72,0,70,69,65,0,0,0],
 [72,74,77,0,77,79,81,0],[84,0,81,79,77,0,79,0],[81,79,77,74,72,74,77,0],[77,0,77,0,77,0,0,0]];
const CHORDS=[[53,57,60],[50,53,57],[46,50,53],[48,52,55]]; // F Dm Bb C
export const VOICES={chi:{m:84,form:2600,q:5,len:.09,level:.34,drop:4},dach:{m:67,form:1300,q:4,len:.12,level:.38,drop:5},corgi:{m:72,form:1700,q:4,len:.11,level:.36,drop:5},
 shiba:{m:69,form:1500,q:3,len:.16,level:.34,drop:3},golden:{m:57,form:800,q:3,len:.2,level:.5,drop:6},husky:{m:64,form:1100,q:2,len:.6,level:.3,howl:1}};
export function makeAudio(muted){
 let ctx,master,music,sfx,filter,noise,next=0,step=0,paused=false,playing=false,style='daily',levels={},t0=0,beatLen=.125;
 const gains={};
 function unlock(){
  if(muted)return;try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;comp.connect(ctx.destination);
    master=ctx.createGain();master.gain.value=.9;master.connect(comp);
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;filter.Q.value=.7;filter.connect(master);
    music=ctx.createGain();music.gain.value=.5;music.connect(filter);
    sfx=ctx.createGain();sfx.gain.value=.62;sfx.connect(master);
    for(const k of ['lead','kick','hat','bass','keys','bells','chi','dach','corgi','shiba','golden','husky']){gains[k]=ctx.createGain();gains[k].gain.value=0;gains[k].connect(music)}
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});vol();
  }catch{}
 }
 function vol(){if(ctx)master.gain.setTargetAtTime(muted||paused?0:.9,ctx.currentTime,.03)}
 const hz=m=>440*2**((m-69)/12);
 function tone(bus,m,at,len,{type='sine',level=.3,attack=.008,glide=0,vib=0,cut=0,q=1}={}){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(hz(m)*(glide?Math.pow(2,glide/12):1),at);
  if(glide)o.frequency.exponentialRampToValueAtTime(hz(m),at+.06);
  let out=o;if(cut){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;f.Q.value=q;o.connect(f);out=f}
  if(vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=5.5;lg.gain.value=hz(m)*vib;l.connect(lg).connect(o.frequency);l.start(at);l.stop(at+len+.05)}
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+attack);g.gain.setValueAtTime(level,at+Math.max(attack,len*.5));g.gain.exponentialRampToValueAtTime(.0001,at+len);
  out.connect(g).connect(bus);o.start(at);o.stop(at+len+.05);
 }
 function hiss(bus,at,len,level,freq,q=1,type='bandpass',sweep=0){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,at);if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,at+len);f.Q.value=q;
  g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+len);s.connect(f).connect(g).connect(bus);s.start(at,Math.random()*.5);s.stop(at+len+.02);
 }
 // A bark: a buzzy pitch that drops into a vowel-ish formant, with a breathy edge.
 function bark(bus,v,m,at,mul=1){
  if(v.howl){
   const o=ctx.createOscillator(),o2=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();o.type='sawtooth';o2.type='triangle';
   o.frequency.setValueAtTime(hz(m-4),at);o.frequency.exponentialRampToValueAtTime(hz(m),at+.18);o.frequency.setValueAtTime(hz(m),at+v.len*.6);o.frequency.exponentialRampToValueAtTime(hz(m-2),at+v.len);
   o2.frequency.setValueAtTime(hz(m-4)*2.001,at);o2.frequency.exponentialRampToValueAtTime(hz(m)*2.001,at+.18);
   const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=5.2;lg.gain.value=hz(m)*.012;l.connect(lg).connect(o.frequency);l.start(at);l.stop(at+v.len+.05);
   f.type='bandpass';f.frequency.setValueAtTime(700,at);f.frequency.linearRampToValueAtTime(1300,at+.25);f.Q.value=1.6;
   g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(v.level*mul,at+.08);g.gain.setValueAtTime(v.level*mul,at+v.len*.7);g.gain.exponentialRampToValueAtTime(.0001,at+v.len);
   o.connect(f);o2.connect(f);f.connect(g).connect(bus);o.start(at);o2.start(at);o.stop(at+v.len+.05);o2.stop(at+v.len+.05);return;
  }
  const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),f2=ctx.createBiquadFilter(),g=ctx.createGain();o.type='sawtooth';
  o.frequency.setValueAtTime(hz(m+v.drop),at);o.frequency.exponentialRampToValueAtTime(hz(m),at+v.len*.45);o.frequency.exponentialRampToValueAtTime(hz(m-3),at+v.len);
  f.type='bandpass';f.frequency.setValueAtTime(v.form*1.25,at);f.frequency.exponentialRampToValueAtTime(v.form*.8,at+v.len);f.Q.value=v.q;
  f2.type='lowpass';f2.frequency.value=v.form*3;
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(v.level*mul,at+.006);g.gain.exponentialRampToValueAtTime(v.level*.5*mul,at+v.len*.5);g.gain.exponentialRampToValueAtTime(.0001,at+v.len);
  o.connect(f).connect(f2).connect(g).connect(bus);o.start(at);o.stop(at+v.len+.05);
  hiss(bus,at,.035,.18*v.level*mul,v.form*1.6,1.5);
 }
 function kick(at){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(130,at);o.frequency.exponentialRampToValueAtTime(45,at+.12);g.gain.setValueAtTime(.75,at);g.gain.exponentialRampToValueAtTime(.0001,at+.28);o.connect(g).connect(gains.kick);o.start(at);o.stop(at+.3)}
 // One sixteenth step of the band.
 function play(at,i){
  const bar=Math.floor(i/16)%8,st=i%16,ch=CHORDS[bar%4],root=ch[0],jazz=style==='jazz',xmas=style==='xmas';
  // Swing pushes the off-beat eighths late.
  if(jazz&&st%4===2)at+=beatLen*.33;
  if(st%8===0||(!jazz&&st===12&&bar%2))kick(at);
  if(jazz){if(st%4===0)hiss(gains.hat,at,.16,.22,5000,.6,'bandpass',3000);if(st===4||st===12)hiss(gains.hat,at,.22,.35,2200,.5)}
  else{if(st%4===2)hiss(gains.hat,at,.05,.32,9000,1,'highpass');if(st===4||st===12){hiss(gains.hat,at,.12,.5,1800,.7);hiss(gains.hat,at+.01,.08,.3,3400,1)}}
  // Lead: a whistled tune (daily), glockenspiel (xmas), muted horn (jazz).
  if(st%2===0){const m=MEL[bar][st/2];if(m){
   if(xmas){tone(gains.lead,m+12,at,.5,{level:.16});tone(gains.lead,m+24,at,.25,{level:.05})}
   else if(jazz)tone(gains.lead,m-12,at,.24,{type:'square',level:.1,cut:1600,q:2,attack:.02});
   else tone(gains.lead,m,at,.2,{type:'triangle',level:.2,vib:.004})}}
  // Bass: bouncy root-fifth, or a walking line in jazz.
  if(jazz){if(st%4===0){const walk=[0,4,7,9][st/4];tone(gains.bass,root-12+walk,at,.24,{type:'triangle',level:.5,cut:700})}}
  else if([0,6,8,14].includes(st)){const m=root-12+(st===6||st===14?7:0);tone(gains.bass,m,at,.18,{type:'triangle',level:.48,cut:900})}
  // Keys: off-beat ukulele-ish plucks.
  if(st===4||st===12||(st===10&&!jazz)){for(const n of ch)tone(gains.keys,n+12,at,jazz?.3:.14,{type:jazz?'sine':'sawtooth',level:jazz?.1:.06,cut:jazz?0:2400})}
  if(xmas&&st%2===0){hiss(gains.bells,at,.09,.5,8000,4);hiss(gains.bells,at+.01,.07,.3,11000,6)}
  // The dog choir. Each breed has its own spot in the bar.
  if(levels.chi>.01&&(st===6||st===14||(st===15&&bar%2)))bark(gains.chi,VOICES.chi,ch[2]+24+(st===15?2:0),at);
  if(levels.dach>.01&&(st===2||st===3||st===10||st===11))bark(gains.dach,VOICES.dach,ch[1]+12,at);
  if(levels.corgi>.01&&bar%2===1&&st%2===0){const m=MEL[bar-1][st/2];if(m)bark(gains.corgi,VOICES.corgi,m,at,.9)}
  if(levels.shiba>.01&&(st===7||st===13))bark(gains.shiba,VOICES.shiba,ch[0]+19,at);
  if(levels.golden>.01&&(st===0||st===8))bark(gains.golden,VOICES.golden,root,at);
  if(levels.husky>.01&&st===0&&bar%2===0)bark(gains.husky,VOICES.husky,ch[2]+12,at);
 }
 // The chase builds the band: drums when a thief is out, bass and keys as you close in, the dog
 // choir when he is within a pounce.
 function tick(s,running,close){
  if(!ctx||muted||paused)return;
  const now=ctx.currentTime,breed=s.dog?.breed||'corgi',v=breed==='lab'?'golden':breed==='shepherd'||breed==='malinois'?'husky':breed;
  const chase=close>0;
  const want={lead:running?.9:0,kick:running&&chase?1:0,hat:running&&chase?.8:0,bass:running&&close>8?1:0,keys:running&&close>15?.8:0,bells:running&&s.set==='xmas'?.8:0};
  for(const b of ['chi','dach','corgi','shiba','golden','husky'])want[b]=running&&close>22&&(b===v||b==='chi'&&(s.streak||0)>=3)?1:0;
  for(const k in gains){if(Math.abs((levels[k]??0)-want[k])>.01){levels[k]=want[k];gains[k].gain.setTargetAtTime(want[k],now,.25)}}
  const e=running&&s.stamina!==undefined?Math.min(1,s.stamina/28):1;filter.frequency.setTargetAtTime(450+17500*e*e,now,.2);
  style=s.set==='xmas'?'xmas':s.set==='swat'?'jazz':'daily';
  if(!running){playing=false;return}
  const beat=60/((style==='jazz'?112:style==='xmas'?126:120)+Math.min(16,close*.6))/4;
  if(!playing){playing=true;next=now+.05;step=0;t0=next;beatLen=beat}
  beatLen=beat;while(next<now+.12){play(next,step);step++;next+=beat}
 }
 const V=e=>VOICES[e.breed==='lab'?'golden':e.breed==='shepherd'||e.breed==='malinois'?'husky':e.breed]||VOICES.corgi;
 function siren(t,len=1.2){const o=ctx.createOscillator(),g=ctx.createGain();o.type='square';o.frequency.setValueAtTime(880,t);for(let i=0;i<4;i++){o.frequency.linearRampToValueAtTime(i%2?880:1180,t+len*(i+1)/4)}const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=2600;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.06,t+.05);g.gain.setValueAtTime(.06,t+len-.1);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(f).connect(g).connect(sfx);o.start(t);o.stop(t+len+.05)}
 const cue={
  alarm:e=>{const t=now();siren(t,1.1);bark(sfx,V(e),V(e).m+5,t+.2,.9);bark(sfx,V(e),V(e).m+5,t+.4,.8)},
  pounce:()=>{const t=now();hiss(sfx,t,.3,.5,500,1,'bandpass',3500)},
  catch:e=>{const t=now();kick(t);hiss(sfx,t,.4,.6,300,.8);[72,76,79,84,88].forEach((m,i)=>tone(sfx,m,t+.08+i*.06,.25,{type:'square',level:.1,cut:3500}));tone(sfx,96,t+.45,.1,{level:.1});tone(sfx,100,t+.52,.08,{level:.08});bark(sfx,V(e),V(e).m+7,t+.3,1)},
  whiff:()=>{const t=now();hiss(sfx,t,.2,.35,700,1);tone(sfx,60,t+.05,.15,{type:'sawtooth',level:.06,cut:900,glide:4})},
  oops:()=>{const t=now();hiss(sfx,t,.3,.7,300,.8);[76,72,67].forEach((m,i)=>tone(sfx,m,t+.1+i*.1,.2,{type:'triangle',level:.15}))},
  escape:()=>{const t=now();tone(sfx,60,t,.6,{type:'sawtooth',level:.12,cut:1200,glide:5});[67,63,60].forEach((m,i)=>tone(sfx,m,t+.2+i*.15,.3,{type:'triangle',level:.12}))},
  juke:()=>hiss(sfx,now(),.12,.3,2200,2),
  peel:()=>tone(sfx,84,now(),.08,{level:.05}),
  slip:()=>{const t=now();tone(sfx,72,t,.5,{type:'sine',level:.18,glide:12});hiss(sfx,t+.3,.2,.4,500,1)},
  disguise:()=>{const t=now();[79,74,70].forEach((m,i)=>tone(sfx,m,t+i*.08,.15,{type:'triangle',level:.1}))},
  unmask:()=>{const t=now();[60,72].forEach((m,i)=>tone(sfx,m,t+i*.05,.3,{type:'sawtooth',level:.12,cut:2200}));kick(t)},
  sniff:()=>{const t=now();for(let i=0;i<4;i++)hiss(sfx,t+i*.12,.08,.35,1800,3)},
  sniffy:e=>bark(sfx,V(e),V(e).m+3,now(),.6),
  bump:()=>hiss(sfx,now(),.1,.25,600,1),
  honk:()=>{const t=now();tone(sfx,62,t,.25,{type:'sawtooth',level:.12,cut:1500});tone(sfx,61,t+.28,.3,{type:'sawtooth',level:.12,cut:1500})},
  hiss:()=>hiss(sfx,now(),.3,.12,4500,.8,'highpass'),
  over:e=>{const t=now();[77,74,70,65,60].forEach((m,i)=>tone(sfx,m,t+i*.12,.3,{type:'triangle',level:.2}));bark(sfx,V(e),V(e).m-2,t+.6,.6)},
  result:()=>{const t=now();[65,69,72,77].forEach((m,i)=>tone(sfx,m,t+i*.08,.3,{level:.2}))},
  buy:()=>{const t=now();[72,79,84].forEach((m,i)=>tone(sfx,m,t+i*.06,.2,{type:'triangle',level:.2}))},
  pose:()=>{const t=now();bark(sfx,VOICES.corgi,76,t,.6);tone(sfx,84,t+.05,.2,{level:.12})},
  rankup:()=>{const t=now();[72,76,79,84,79,84,88].forEach((m,i)=>tone(sfx,m,t+i*.08,.3,{type:'square',level:.1,cut:3500}))}
 };
 return {unlock,
  toggle(){muted=!muted;if(!muted)unlock();vol();return muted},
  pause(v){paused=v;vol();if(v)playing=false},
  event(e){if(!ctx||muted||paused)return;const f=cue[e.type];if(f)try{f(e)}catch{}},
  tick,beat(){return ctx&&playing?(ctx.currentTime-t0)/(beatLen*4):null}};
}
