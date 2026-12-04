// Generative band for 全镇跟我跳. One original 8-bar tune; every kind of dancer in the
// line switches on one more instrument. Two arrangements: 广场 (square) and 迪斯科 (disco).
const MEL=[ // 8 bars x 8 eighth notes, C major pentatonic, 0 = rest
 [76,76,79,76,74,72,74,0],[76,76,79,81,79,0,76,0],[81,81,79,76,74,76,79,0],[74,0,74,76,74,72,69,0],
 [72,76,79,84,81,79,76,0],[76,79,81,79,76,74,72,0],[74,74,76,79,81,79,76,74],[72,0,72,0,72,74,76,0]];
const CHORDS=[[48,52,55],[45,48,52],[41,45,48],[43,47,50]]; // C Am F G (root position, low)
const PENT=[60,62,64,67,69];
export const INSTRUMENTS=['clap','erhu','whistle','wood','brass','bass'];
export function makeAudio(muted){
 let ctx,master,music,sfx,filter,noise,next=0,step=0,paused=false,playing=false,style='square',levels={},live=0,t0=0,sixteenth=.125;
 const gains={};
 function unlock(){
  if(muted)return;try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;comp.connect(ctx.destination);
    master=ctx.createGain();master.gain.value=.9;master.connect(comp);
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;filter.Q.value=.7;filter.connect(master);
    music=ctx.createGain();music.gain.value=.55;music.connect(filter);
    sfx=ctx.createGain();sfx.gain.value=.6;sfx.connect(master);
    for(const k of ['lead','kick','hat',...INSTRUMENTS]){gains[k]=ctx.createGain();gains[k].gain.value=0;gains[k].connect(music)}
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
  let out=o;
  if(cut){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;f.Q.value=q;o.connect(f);out=f}
  if(vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=5.5;lg.gain.value=hz(m)*vib;l.connect(lg).connect(o.frequency);l.start(at);l.stop(at+len+.05)}
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+attack);g.gain.setValueAtTime(level,at+Math.max(attack,len*.6));g.gain.exponentialRampToValueAtTime(.0001,at+len);
  out.connect(g).connect(bus);o.start(at);o.stop(at+len+.05);
 }
 function hiss(bus,at,len,level,freq,q=1,type='bandpass',sweep=0){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,at);if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,at+len);f.Q.value=q;
  g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+len);s.connect(f).connect(g).connect(bus);s.start(at,Math.random()*.5);s.stop(at+len+.02);
 }
 function kick(at,big){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(big?150:120,at);o.frequency.exponentialRampToValueAtTime(42,at+.12);g.gain.setValueAtTime(big?.9:.7,at);g.gain.exponentialRampToValueAtTime(.0001,at+.3);o.connect(g).connect(gains.kick);o.start(at);o.stop(at+.32)}
 // One sixteenth step of the band.
 function play(at,i){
  const bar=Math.floor(i/16)%8,st=i%16,ch=CHORDS[bar%4],disco=style==='disco',root=ch[0];
  if(st%4===0)kick(at,disco);
  if(disco?st%2===1:st%4===2)hiss(gains.hat,at,disco&&st%4===2?.12:.04,.35,9000,1,'highpass');
  // Leader hums the tune alone; the uncle's erhu takes it over with vibrato.
  if(st%2===0){const m=MEL[bar][st/2];if(m){
   tone(gains.lead,m,at,.22,{type:'triangle',level:.22});
   tone(gains.erhu,m,at,.26,disco?{type:'square',level:.12,cut:2600}:{type:'sawtooth',level:.16,cut:1900,q:3,vib:.012,glide:-1,attack:.03})}}
  if(st===4||st===12||(st===14&&(levels.clap||0)>.7)){hiss(gains.clap,at,.12,.9,1300,.8);hiss(gains.clap,at+.012,.1,.6,2400,1)}
  if((disco?[0,3,6,10,12]:[0,3,6,8,10,13]).includes(st)){
   if(disco){const o=ctx.createOscillator(),g=ctx.createGain();o.type='square';o.frequency.value=560;g.gain.setValueAtTime(.18,at);g.gain.exponentialRampToValueAtTime(.0001,at+.08);const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=800;o.connect(f).connect(g).connect(gains.wood);o.start(at);o.stop(at+.1)}
   else{tone(gains.wood,st%6===0?84:79,at,.07,{level:.35});hiss(gains.wood,at,.02,.3,3000,4)}
  }
  if(st%8===0)tone(gains.whistle,ch[1]+24+(st===8?2:0),at,.9,{level:.12,glide:-2,vib:.006,attack:.05});
  if(disco?(st===3||st===6||st===11||st===14):(st===2||st===10)){for(const n of ch)tone(gains.brass,n+12,at,disco?.12:.18,{type:'sawtooth',level:.07,cut:disco?3200:2200,attack:.01})}
  const bassSteps=disco?[0,2,4,6,8,10,12,14]:[0,3,6,8,11,14];
  if(bassSteps.includes(st)){const k=bassSteps.indexOf(st);const m=disco?root-12+(k%2?12:0):root-12+[0,0,7,0,12,7][k];tone(gains.bass,m,at,disco?.12:.2,{type:'triangle',level:.45,cut:900})}
 }
 function tick(s,running){
  if(!ctx||muted||paused)return;
  const now=ctx.currentTime;
  // Layer levels follow the band: more of a kind, louder its part.
  const want={lead:running?.9:0,kick:running?1:0,hat:running?.8:0};
  const t=s.types||{};
  want.clap=t.auntie?Math.min(1,.5+.1*t.auntie):0;want.erhu=t.uncle?Math.min(1,.55+.1*t.uncle):0;want.whistle=t.kid?Math.min(1,.5+.12*t.kid):0;
  want.wood=t.chef?Math.min(1,.5+.12*t.chef):0;want.brass=t.courier?Math.min(1,.5+.12*t.courier):0;want.bass=t.office?Math.min(1,.55+.1*t.office):0;
  if(!running)for(const k of INSTRUMENTS)want[k]=0;
  if(want.erhu)want.lead=.35;
  for(const k in gains){if(Math.abs((levels[k]||0)-want[k])>.01){levels[k]=want[k];gains[k].gain.setTargetAtTime(want[k],now,.25)}}
  // A dying battery muffles the band.
  const e=running?Math.min(1,s.energy/30):1;filter.frequency.setTargetAtTime(500+17500*e*e,now,.2);
  style=s.style||'square';
  if(!running){playing=false;return}
  const beat=60/(style==='disco'?118:124)/4;
  if(!playing){playing=true;next=now+.05;step=0;t0=next;sixteenth=beat}
  while(next<now+.12){play(next,step);step++;next+=beat}
  live=step;
 }
 const cue={
  join:e=>{const k=(e.n-1)%10,m=PENT[k%5]+12*Math.floor(k/5)+12;tone(sfx,m,ctx.currentTime,.16,{type:'triangle',level:.28});tone(sfx,m+12,ctx.currentTime+.04,.12,{level:.1})},
  fan:e=>{hiss(sfx,ctx.currentTime,.35,.5,700,1.2,'bandpass',4000);if(e.n)[0,4,7].forEach((d,i)=>tone(sfx,72+d,ctx.currentTime+.05+i*.04,.14,{level:.15}))},
  stage:()=>{const t=ctx.currentTime;hiss(sfx,t,1.4,.55,1500,.4);[72,76,79,84,88].forEach((m,i)=>tone(sfx,m,t+i*.07,.3,{type:'square',level:.12,cut:3000}))},
  lamp:()=>tone(sfx,96,ctx.currentTime,.2,{level:.08}),
  cut:()=>{const t=ctx.currentTime;hiss(sfx,t,.5,.6,2500,6,'bandpass',900);[67,63,58].forEach((m,i)=>tone(sfx,m,t+.1+i*.08,.22,{type:'sawtooth',level:.12,cut:1500}))},
  honk:()=>{const t=ctx.currentTime;tone(sfx,64,t,.25,{type:'square',level:.14,cut:1800});tone(sfx,68,t,.25,{type:'square',level:.12,cut:1800})},
  wait:()=>tone(sfx,76,ctx.currentTime,.08,{type:'square',level:.06,cut:2000}),
  bump:()=>hiss(sfx,ctx.currentTime,.12,.3,500,1),
  milestone:()=>{const t=ctx.currentTime;[60,64,67,72,76,79,84].forEach((m,i)=>tone(sfx,m,t+i*.05,.25,{type:'triangle',level:.18}));hiss(sfx,t,.9,.35,1800,.5)},
  newinst:()=>{const t=ctx.currentTime;tone(sfx,84,t,.12,{level:.2});tone(sfx,91,t+.08,.2,{level:.2})},
  needmore:()=>tone(sfx,60,ctx.currentTime,.15,{type:'square',level:.08,cut:1200}),
  over:()=>{const t=ctx.currentTime;[79,76,72,67,60].forEach((m,i)=>tone(sfx,m,t+i*.11,.3,{type:'triangle',level:.2}))},
  result:()=>{const t=ctx.currentTime;[60,64,67,72].forEach((m,i)=>tone(sfx,m,t+i*.08,.3,{level:.2}))},
  star:e=>tone(sfx,79+e.n*4,ctx.currentTime,.3,{type:'triangle',level:.25}),
  buy:()=>{const t=ctx.currentTime;[72,79,84].forEach((m,i)=>tone(sfx,m,t+i*.06,.2,{type:'triangle',level:.2}))},
  pose:()=>{const t=ctx.currentTime;kick(t,true);hiss(sfx,t,.4,.4,6000,.5,'highpass');tone(sfx,84,t+.05,.3,{level:.15})},
  rankup:()=>{const t=ctx.currentTime;[72,76,79,84,79,84,88].forEach((m,i)=>tone(sfx,m,t+i*.08,.3,{type:'square',level:.12,cut:3500}))}
 };
 return {unlock,
  toggle(){muted=!muted;if(!muted)unlock();vol();return muted},
  pause(v){paused=v;vol();if(v)playing=false},
  event(e){if(!ctx||muted||paused)return;const f=cue[e.type];if(f)try{f(e)}catch{}},
  tick,
  // Beats since the band started, so dancers hit the same kick the speakers do.
  beat(){return ctx&&playing?(ctx.currentTime-t0)/(sixteenth*4):null}};
}
