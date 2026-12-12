// A tiny bossa played with plucked oscillators and brushed noise.
export function band(muted=false){
 let ctx,bus,noise,beat=0,next=0,active=false
 function init(given){
  if(ctx){if(!given&&ctx.state==='suspended')ctx.resume().catch(()=>{});return}
  ctx=given||new AudioContext()
  bus=ctx.createGain();bus.gain.value=muted?0:.52;bus.connect(ctx.destination)
  noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.46),ctx.sampleRate)
  const a=noise.getChannelData(0)
  for(let j=0;j<a.length;j++)a[j]=Math.random()*2-1
 }
 function note(f,len,amp,delay=0,type='sine',to=f){
  const start=ctx.currentTime+delay,g=ctx.createGain()
  let o
  if(type==='noise'){
   o=ctx.createBufferSource();o.buffer=noise
   const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=f;bp.Q.value=1.65;o.connect(bp);bp.connect(g)
  }else{
   o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,start)
   o.frequency.exponentialRampToValueAtTime(to,start+len);o.connect(g)
  }
  g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(amp,start+.007)
  g.gain.exponentialRampToValueAtTime(.0001,start+len)
  g.connect(bus);o.start(start);o.stop(start+len+.01)
 }
 const hz=n=>440*2**((n-69)/12)
 function tick(speed){
  if(!ctx||!active||muted)return
  if(next<ctx.currentTime-.12)next=ctx.currentTime
  if(next>ctx.currentTime+.09)return
  const i=beat%16,root=[50,55,52,57][Math.floor(beat/16)%4],d=Math.max(0,next-ctx.currentTime)
  if(i%4===0)note(hz(root-12+(i===8?7:0)),.45,.23,d,'triangle')
  if([2,5,8,11,14].includes(i))for(let n of [0,root===52?3:4,7,11])note(hz(root+n+12),.18,.049,d,'sine')
  if([0,3,6,9,10,13].includes(i))note(hz(root+[19,0,0,23,0,0,21,0,0,16,19,0,0,12,0,0][i]),.27,.085,d)
  note(4300,.065,.052,d,'noise')
  if(speed>6){note(2400,.04,.06,d+.045,'noise');note(403+speed*4,.04,.025,d+.057,'triangle')}
  next+=.147-speed*.0009;beat++
 }
 function cue(k){
  if(!ctx||muted)return
  if(k==='bag') [76,83,88,95].forEach((n,i)=>note(hz(n),.21,.11,i*.045))
  else if(k==='banana'||k==='slipped'){note(520,.25,.15,0,'triangle',170);note(190,.15,.11,.18,'sine',580)}
  else if(k==='cola'){note(340,.26,.22,0,'sine',1180);note(1120,.44,.3,.05,'noise');note(2700,.38,.14,.26,'noise')}
  else if(k==='magnet')for(let i=0;i<5;i++)note(480+i*55,.19,.12,i*.08,'sine',810+i*84)
  else if(k==='giant'){note(74,.64,.43,0,'triangle',299);note(111,.42,.21,.16,'sine',448)}
  else if(k==='paper'||k==='wrapped')for(let j=0;j<4;j++)note(1050+375*j,.18,.23,j*.083,'noise')
  else if(k==='alert'){note(810,.17,.15);note(810,.17,.18,.2)}
  else if(k==='shoved'||k==='shove'){note(150,.2,.34,0,'triangle',54);note(855,.23,.17,0,'noise')}
  else if(k==='empty'||k==='miss')note(294,.21,.09,0,'triangle',230)
  else if(k==='energy')note(510,.14,.095,0,'sine',930)
  else if(k==='rub'){note(143,.14,.22,0,'triangle',67);note(610,.14,.1,0,'noise')}
  else if(k==='guard'){note(650,.33,.23);note(1060,.19,.1,.06)}
  else if(k==='fast'){note(96,.47,.16,0,'triangle',630);note(1100,.38,.24,0,'noise')}
  else if(k==='buy'){[74,78,81,90].forEach((n,i)=>note(hz(n),.38,.22,.069*i))}
  else if(k==='hit'||k==='spill'){
   note(172,.38,.68,0,'triangle',42);note(620,.24,.46,0,'noise')
   for(let j=0;j<5;j++)note(800+j*231,.135,.12,j*.043)
   if(k==='spill')note(250,.72,.22,.04,'sine',840)
  }else if(k==='skid')note(840,.53,.15,0,'triangle',210)
  else if(k==='brake')note(1500,.28,.13,0,'noise')
  else if(k==='jump'){note(195,.51,.33,0,'sine',820);note(1200,.42,.18,0,'noise')}
  else if(k==='land'){note(135,.2,.46,0,'sine',42);note(740,.22,.29,0,'noise')}
  else (k==='finish'?[62,66,69,74,78,81,86]:k==='ticket'?[83,90]:[69,73,76]).forEach((n,i)=>note(hz(n),.31,.155,i*.082))
 }
 function mute(value){muted=value;if(bus)bus.gain.setTargetAtTime(muted?0:.52,ctx.currentTime,.02)}
 return {init,cue,tick,mute,get muted(){return muted},play(on){active=on;if(on){beat=0;next=0}}}
}
