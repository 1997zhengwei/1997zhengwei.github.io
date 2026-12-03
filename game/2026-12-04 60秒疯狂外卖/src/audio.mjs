// Web Audio synth: engine hum, a little night-market loop and punchy event cues.
export function makeAudio(muted){
 let ctx,master,engine,motor,noise,next=0,step=0,paused=false;
 const score=[64,0,67,69,0,67,62,0,60,0,64,67,0,64,62,0];
 function volume(){if(ctx)master.gain.setTargetAtTime(muted||paused?0:.24,ctx.currentTime,.025)}
 function unlock(){
  if(muted)return;try{
   if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=.24;master.connect(ctx.destination);
    engine=ctx.createOscillator();motor=ctx.createGain();engine.type='triangle';engine.frequency.value=46;motor.gain.value=0;engine.connect(motor).connect(master);engine.start();
    noise=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});volume();
  }catch{}
 }
 const ok=()=>ctx&&!muted&&!paused;
 function note(midi,delay,length,level=.24,shape='sine'){
  if(!ok())return;const at=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=shape;o.frequency.value=440*2**((midi-69)/12);
  g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(level,at+.012);g.gain.exponentialRampToValueAtTime(.001,at+length);o.connect(g).connect(master);o.start(at);o.stop(at+length+.02);o.onended=()=>{o.disconnect();g.disconnect()};
 }
 function hiss(delay,length,level,freq,q=1,sweep=0){
  if(!ok())return;const at=ctx.currentTime+delay,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=noise;f.type='bandpass';f.frequency.setValueAtTime(freq,at);if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,at+length);f.Q.value=q;
  g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.001,at+length);src.connect(f).connect(g).connect(master);src.start(at);src.stop(at+length+.02);src.onended=()=>{src.disconnect();g.disconnect()};
 }
 const cues={
  pick:()=>{note(76,0,.12,.3);note(81,.07,.18,.3)},
  drop:e=>{const up=Math.min(7,e.combo||0);[72,76,79,84].forEach((n,i)=>note(n+up,i*.06,.2,.3));hiss(0,.25,.25,5200,2);note(96+up,.26,.3,.12,'triangle')},
  crash:()=>{hiss(0,.35,.9,500,.7);note(40,0,.3,.4,'square');note(71,.05,.28,.18,'square');note(68,.05,.28,.18,'square')},
  bump:e=>{hiss(0,.14,e.hard?.5:.28,700,.8);note(45,0,.14,.2,'triangle')},
  spill:()=>{[67,63,60,55].forEach((n,i)=>note(n,i*.09,.2,.25,'sawtooth'));hiss(.05,.5,.35,1800,1,300)},
  slosh:()=>hiss(0,.3,.3,900,3,400),
  near:()=>hiss(0,.32,.45,1200,1.5,5000),
  smash:()=>{hiss(0,.18,.6,1500,.9);note(52+Math.random()*8,0,.1,.25,'square')},
  jump:()=>{note(70,0,.14,.26);note(77,.08,.2,.26)},land:()=>hiss(0,.12,.35,400,.8),
  boost:()=>{hiss(0,.5,.4,600,1.2,4000);note(60,0,.12,.2);note(67,.06,.12,.2);note(74,.12,.2,.2)},
  hot:()=>[88,84,88,91].forEach((n,i)=>note(n,i*.08,.12,.22,'square')),
  tick:e=>note(e.sec<=3?88:81,0,.09,.22,'square'),
  break:()=>{note(64,0,.14,.18,'triangle');note(59,.1,.2,.18,'triangle')},
  full:()=>note(50,0,.12,.18,'square'),
  over:()=>[72,67,64,60].forEach((n,i)=>note(n,i*.12,.3,.3,'triangle')),
  result:()=>[60,64,67,72,76,79,84].forEach((n,i)=>note(n,i*.07,.25,.22)),
  star:e=>note(79+e.n*5,0,.3,.3),record:()=>[84,88,91,96].forEach((n,i)=>note(n,i*.09,.3,.25,'triangle')),
  upgrade:()=>[64,71,76,83].forEach((n,i)=>note(n,i*.08,.2,.3))
 };
 return {unlock,toggle(){muted=!muted;if(!muted)unlock();volume();return muted},pause(value){paused=value;volume()},
  event(e){const f=cues[e.type];if(f)f(e)},
  tick(s,live){
   if(!ctx||paused||muted)return;engine.frequency.setTargetAtTime(39+s.v*3.2+(s.boost>0?18:0),ctx.currentTime,.12);motor.gain.setTargetAtTime(live&&s.v>.25?.04+s.v*.001:0,ctx.currentTime,.15);
   if(live&&ctx.currentTime>next){const pace=s.clock<10?.2:.3,n=score[step%score.length];if(n)note(n+(s.combo>=4?12:0),.015,.2,.09,'triangle');if(step%4===0)note(step%16<8?48:45,0,.3,.12);if(step%2===1)hiss(0,.05,.06,8000,1);step++;next=ctx.currentTime+pace}
  }};
}
