// Generative band for 一刷到底. One original 8-bar tune at 112 BPM. The more streets the
// town has finished, the more parts play; finishing a whole district gives an 8-bar climax.
// The lead changes voice per district: 老街 marimba, 码头 ukulele, 夜市 synth.
const MEL=[ // 8 bars × 8 eighths, 0 = rest
 [72,0,76,79,81,79,76,0],[74,0,76,74,72,69,72,0],[72,0,76,79,84,81,79,76],[81,0,79,0,76,0,0,0],
 [69,72,74,76,79,0,76,74],[72,0,74,76,74,72,69,0],[67,69,72,74,76,79,81,79],[84,0,79,0,72,0,0,0]];
const CH=[[48,52,55],[45,48,52],[41,45,48],[43,47,50],[48,52,55],[45,48,52],[38,41,45],[43,47,50]];
const PENT=[72,74,76,79,81,84,86,88,91,93];
export const LAYERS=[0,1,3,6,10,15,22,30]; // streets needed for each part
export function layerOf(done){let n=0;for(let k=0;k<LAYERS.length;k++)if(done>=LAYERS[k])n=k+1;return n}
export function makeAudio(muted){
 let ctx,master,music,sfx,filter,noise,next=0,step=0,paused=false,playing=false,live={},t0=0,six=.134,climaxUntil=0,voice=0,season=0;
 let roll,rollGain,rollFilter,lfo,lfoGain;
 const gains={},PARTS=['kick','shaker','pad','lead','bass','pluck','clap','bell','arp','brass'];
 function unlock(){
  if(muted)return;try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;comp.connect(ctx.destination);
    master=ctx.createGain();master.gain.value=.9;master.connect(comp);
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;filter.connect(master);
    music=ctx.createGain();music.gain.value=.5;music.connect(filter);
    sfx=ctx.createGain();sfx.gain.value=.62;sfx.connect(master);
    for(const k of PARTS){gains[k]=ctx.createGain();gains[k].gain.value=0;gains[k].connect(music)}
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    // The roller: looping noise through a band-pass, pulsed once per drum turn ("sha-sha").
    roll=ctx.createBufferSource();roll.buffer=noise;roll.loop=true;rollFilter=ctx.createBiquadFilter();rollFilter.type='bandpass';rollFilter.frequency.value=1400;rollFilter.Q.value=.9;
    rollGain=ctx.createGain();rollGain.gain.value=0;lfo=ctx.createOscillator();lfo.frequency.value=3;lfoGain=ctx.createGain();lfoGain.gain.value=0;lfo.connect(lfoGain).connect(rollGain.gain);
    roll.connect(rollFilter).connect(rollGain).connect(sfx);roll.start();lfo.start();
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});vol();
  }catch{}
 }
 function vol(){if(ctx)master.gain.setTargetAtTime(muted||paused?0:.9,ctx.currentTime,.03)}
 const hz=m=>440*2**((m-69)/12);
 function tone(bus,m,at,len,{type='sine',level=.3,attack=.006,glide=0,vib=0,cut=0,q=1,decay=false}={}){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(hz(m)*(glide?2**(glide/12):1),at);
  if(glide)o.frequency.exponentialRampToValueAtTime(hz(m),at+.07);
  let out=o;
  if(cut){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;f.Q.value=q;o.connect(f);out=f}
  if(vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=5.5;lg.gain.value=hz(m)*vib;l.connect(lg).connect(o.frequency);l.start(at);l.stop(at+len+.05)}
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+attack);
  if(decay)g.gain.exponentialRampToValueAtTime(.0001,at+len);else{g.gain.setValueAtTime(level,at+Math.max(attack,len*.55));g.gain.exponentialRampToValueAtTime(.0001,at+len)}
  out.connect(g).connect(bus);o.start(at);o.stop(at+len+.05);
 }
 function hiss(bus,at,len,level,freq,q=1,type='bandpass',sweep=0){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,at);if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,at+len);f.Q.value=q;
  g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+len);s.connect(f).connect(g).connect(bus);s.start(at,Math.random()*1.5);s.stop(at+len+.02);
 }
 function kick(at,level=.8){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(140,at);o.frequency.exponentialRampToValueAtTime(45,at+.11);g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+.28);o.connect(g).connect(gains.kick);o.start(at);o.stop(at+.3)}
 // Lead voices: marimba / ukulele / synth.
 function lead(m,at){
  if(voice===0){tone(gains.lead,m,at,.42,{level:.26,decay:true});tone(gains.lead,m+24,at,.12,{level:.05,decay:true})}
  else if(voice===1){tone(gains.lead,m,at,.36,{type:'triangle',level:.22,decay:true});tone(gains.lead,m+12,at,.18,{type:'sawtooth',level:.05,cut:2400,decay:true});hiss(gains.lead,at,.03,.08,3000,2)}
  else tone(gains.lead,m,at,.24,{type:'square',level:.1,cut:2600,q:4,vib:.008})
 }
 function play(at,i){
  const bar=Math.floor(i/16)%8,st=i%16,ch=CH[bar],root=ch[0];
  if(st%4===0)kick(at,st===0?.85:.7);
  // Winter: sleigh bells on every eighth.
  if(season===3&&st%2===0){hiss(gains.shaker,at,.09,.32,9500,6);if(st%8===4)tone(gains.shaker,98,at,.25,{level:.05,decay:true})}
  if(st%2===0)hiss(gains.shaker,at,st%4===2?.07:.04,.3,7500,1,'highpass');
  if(st===0)for(const n of ch)tone(gains.pad,n+12,at,2.1,{type:'triangle',level:.05,attack:.4,cut:1600});
  if(st%2===0){const m=MEL[bar][st/2];if(m)lead(m,at)}
  if([0,6,8,11,14].includes(st)){const k=[0,6,8,11,14].indexOf(st),m=[ch[0]-12,ch[2]-12,ch[0],ch[2]-12,ch[1]-12][k];tone(gains.bass,m,at,.22,{type:'triangle',level:.42,cut:800,decay:true})}
  if(st===2||st===6||st===10||st===14)for(const n of ch)tone(gains.pluck,n+12,at,.16,{type:'triangle',level:.07,decay:true,cut:3000});
  if(st===4||st===12){hiss(gains.clap,at,.13,.8,1400,.8);hiss(gains.clap,at+.012,.1,.5,2600,1)}
  if(st%4===2&&MEL[bar][(st-2)/2]){const m=MEL[bar][(st-2)/2]+12;tone(gains.bell,m,at,.5,{level:.06,decay:true});tone(gains.bell,m+7,at+.01,.3,{level:.025,decay:true})}
  {const arp=[ch[0]+24,ch[1]+24,ch[2]+24,ch[1]+24];tone(gains.arp,arp[st%4],at,.09,{type:'square',level:.035,cut:3500,decay:true})}
  if(st===0||st===10)for(const n of ch)tone(gains.brass,n+12,at,.3,{type:'sawtooth',level:.05,cut:2200,attack:.02});
 }
 function tick(st,running){
  if(!ctx||muted||paused)return;
  const now=ctx.currentTime,layer=st.layer||0,climax=now<climaxUntil;
  voice=st.voice||0;season=st.season||0;const bpm=[112,118,106,100][season];six=60/bpm/4;
  const want={kick:running?1:0,shaker:running?.8:0,pad:running?1:.6,lead:0,bass:0,pluck:0,clap:0,bell:0,arp:0,brass:0};
  const order=['lead','bass','pluck','clap','bell','arp','brass'];
  order.forEach((k,j)=>{if(climax||layer>j+1)want[k]=1});
  if(!running){for(const k of PARTS)want[k]=k==='pad'||k==='lead'?.5:0;want.lead=layer>1?.4:0}
  for(const k of PARTS)if(Math.abs((live[k]??-1)-want[k])>.01){live[k]=want[k];gains[k].gain.setTargetAtTime(want[k],now,.3)}
  // An almost empty bucket muffles the band.
  const e=running?Math.min(1,(st.paintK??1)/.18):1;filter.frequency.setTargetAtTime(600+17400*e*e,now,.2);
  // Roller noise.
  const mv=running?Math.min(1,(st.moving||0)/6):0,fresh=st.fresh?1:0;
  rollGain.gain.setTargetAtTime(mv*(.1+.06*fresh),now,.06);lfoGain.gain.setTargetAtTime(mv*(.05+.04*fresh),now,.06);
  lfo.frequency.setTargetAtTime(Math.max(1,(st.moving||0)/(2*Math.PI*.36)*2),now,.1);rollFilter.frequency.setTargetAtTime(fresh?2300:1200,now,.08);
  if(!playing){playing=true;next=now+.05;step=0;t0=next}
  while(next<now+.12){play(next,step);step++;next+=six}
 }
 const t=()=>ctx.currentTime;
 const cue={
  go:()=>{[72,79].forEach((m,i)=>tone(sfx,m,t()+i*.06,.18,{type:'triangle',level:.2,decay:true}))},
  street:e=>{const a=t();
   if(e.first){[88,95].forEach((m,i)=>{tone(sfx,m,a+i*.005,1.4,{level:.22,decay:true});tone(sfx,m+12,a,.5,{level:.05,decay:true})});[76,79,84,88].forEach((m,i)=>tone(sfx,m,a+.12+i*.06,.4,{type:'triangle',level:.12,decay:true}));hiss(sfx,a,.8,.18,6000,.6,'highpass')}
   else{[84,91].forEach((m,i)=>tone(sfx,m,a+i*.07,.8,{level:.16,decay:true}))}},
  district:()=>{const a=t();climaxUntil=a+8*16*six;[60,64,67,72,76,79,84,88,91,96].forEach((m,i)=>tone(sfx,m,a+i*.055,.5,{type:'square',level:.08,cut:4000,decay:true}));hiss(sfx,a,1.8,.35,3000,.4,'bandpass',9000);kick(a,1)},
  can:e=>{const a=t();tone(sfx,67,a,.18,{type:'triangle',level:.25,glide:-7});tone(sfx,79,a+.08,.22,{level:.18,decay:true});hiss(sfx,a,.15,.15,2500,2)},
  station:()=>{const a=t();for(let i=0;i<5;i++)tone(sfx,48+i*2,a+i*.09,.12,{type:'sine',level:.3,glide:5,decay:true});[72,76,79,84].forEach((m,i)=>tone(sfx,m,a+.5+i*.07,.35,{type:'triangle',level:.16,decay:true}))},
  combo:e=>{const a=t(),b=PENT[Math.min(PENT.length-3,e.lv*2)];[b,PENT[Math.min(PENT.length-1,e.lv*2+2)]].forEach((m,i)=>tone(sfx,m,a+i*.06,.25,{type:'triangle',level:.18,decay:true}))},
  bump:()=>{const a=t();tone(sfx,40,a,.18,{level:.4,glide:6,decay:true});hiss(sfx,a,.1,.25,600,1)},
  low:()=>{const a=t();tone(sfx,76,a,.12,{type:'square',level:.07,cut:2000});tone(sfx,72,a+.15,.16,{type:'square',level:.07,cut:2000})},
  spray:e=>{if(e.near)hiss(sfx,t(),1.4,.18,1800,.5,'bandpass',4000)},
  over:()=>{const a=t();[79,76,72,67,60].forEach((m,i)=>tone(sfx,m,a+i*.11,.32,{type:'triangle',level:.2,decay:true}))},
  result:()=>{const a=t();[60,64,67,72].forEach((m,i)=>tone(sfx,m,a+i*.08,.3,{level:.2,decay:true}))},
  buy:()=>{const a=t();[72,79,84].forEach((m,i)=>tone(sfx,m,a+i*.06,.22,{type:'triangle',level:.2,decay:true}))},
  pick:()=>{const a=t();tone(sfx,84,a,.12,{level:.15,decay:true});hiss(sfx,a,.2,.2,5000,.6,'highpass')},
  rankup:()=>{const a=t();[72,76,79,84,79,84,88].forEach((m,i)=>tone(sfx,m,a+i*.08,.3,{type:'square',level:.1,cut:3500,decay:true}))},
  unlock:()=>{const a=t();climaxUntil=a+4*16*six;[67,72,76,79,84,88,91].forEach((m,i)=>tone(sfx,m,a+i*.07,.5,{type:'triangle',level:.16,decay:true}))}
 };
 return {unlock,
  toggle(){muted=!muted;if(!muted)unlock();vol();return muted},
  pause(v){paused=v;vol();if(v)playing=false},
  event(e){if(!ctx||muted||paused)return;const f=cue[e.type];if(f)try{f(e)}catch{}},
  tick,
  beat(){return ctx&&playing?(ctx.currentTime-t0)/(six*4):null}};
}
