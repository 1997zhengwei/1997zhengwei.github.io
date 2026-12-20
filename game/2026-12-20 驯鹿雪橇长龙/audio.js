// 驯鹿雪橇长龙 3D · 圣诞八音盒与清脆铃铛 Web Audio 合成引擎
// 保留原版经典《We Wish You a Merry Christmas》旋律基因，并升级空间感跃升风声与暖炉亮灯音效
(function(global){
 let ac=null,out=null,noiseBuf=null;
 let muted=false,paused=false,beat=0,nextNote=0,jingleIdx=0;
 const TEMPO=0.208;

 // 经典圣诞旋律音阶偏移（相对 C4 = 261.63Hz）
 const SONG=[
  7,-1,12,12,14,12,11,9, 9,-1,9,-1,14,14,16,14,
  12,11,7,-1,7,-1,16,16, 17,16,14,12,9,7,7,7,
  9,-1,14,-1,11,-1,12,-1,-1,-1
 ];

 function ensure(){
  if(!window.AudioContext)return false;
  if(!ac){
   try{
    ac=new AudioContext();
    out=ac.createGain();out.gain.value=(muted||paused)?0:0.54;
    const lim=ac.createDynamicsCompressor();
    lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=8;
    out.connect(lim);lim.connect(ac.destination);
    const len=Math.floor(ac.sampleRate*0.5);
    noiseBuf=ac.createBuffer(1,len,ac.sampleRate);
    const d=noiseBuf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
    nextNote=ac.currentTime;
   }catch(_){ac=null;return false}
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  return true;
 }

 function tone(semi,dur=0.22,type='sine',vol=0.11,delay=0,endFreq=0){
  if(!ac||muted||paused)return;
  const t=ac.currentTime+delay;
  const f=261.626*Math.pow(2,semi/12);
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);
  if(endFreq>0)o.frequency.exponentialRampToValueAtTime(endFreq,t+dur);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol,t+0.008);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(out);
  o.start(t);o.stop(t+dur+0.02);
 }

 function sleighShake(vol=0.08,dur=0.07,delay=0){
  if(!ac||!noiseBuf||muted||paused)return;
  const t=ac.currentTime+delay;
  const s=ac.createBufferSource(),bp=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;bp.type='bandpass';bp.frequency.setValueAtTime(6800+Math.random()*900,t);bp.Q.value=4.8;
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+0.004);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(bp);bp.connect(g);g.connect(out);s.start(t);s.stop(t+dur+0.02);
 }

 const BELL_SCALE=[0,2,4,7,9,12,14,16,19,21,24];
 function bell(step=0,delay=0){
  if(!ensure())return;
  const n=12+BELL_SCALE[Math.max(0,Math.min(BELL_SCALE.length-1,step))];
  tone(n,0.45,'sine',0.2,delay);
  tone(n+19,0.16,'sine',0.055,delay);
  sleighShake(0.09,0.06,delay);
 }

 // 投递礼物离手嗖声
 function toss(){
  if(!ensure())return;
  tone(17,0.24,'sine',0.13,0,220);
  sleighShake(0.07,0.05,0);
 }

 // 烟囱落礼 + 亮灯暖心和弦
 function lightHouse(combo=1){
  if(!ensure())return;
  const idx=Math.min(10,combo);
  bell(idx,0);
  tone(12+BELL_SCALE[Math.min(10,idx+2)],0.36,'triangle',0.12,0.06);
 }

 // 3D 极光跃升（空中拔高跨越队尾！）
 function skyHop(){
  if(!ensure())return;
  tone(5,0.28,'sine',0.18,0,980);
  tone(12,0.34,'triangle',0.12,0.04,1320);
  sleighShake(0.16,0.14,0.02);
 }

 // 穿过 3D 极光加速环
 function ringBoost(){
  if(!ensure())return;
  [7,12,16,19].forEach((n,i)=>tone(n,0.28,'sine',0.14,i*0.045));
  sleighShake(0.14,0.12,0.03);
 }

 // 队尾小驯鹿随节奏轻脆叮当（加速时连带雪橇铃串）
 function trainJingle(trainLen,fast){
  if(!ac||muted||paused||trainLen<=0)return;
  const arr=[0,2,4,5,7,9,11,12,14,16,17,19,21,23,24,26,28,31];
  const note=arr[jingleIdx%Math.min(arr.length,trainLen)];
  tone(12+note,0.2,'sine',fast?0.065:0.055);
  if(fast||jingleIdx%2===0)sleighShake(fast?0.05:0.03,0.05,0);
  jingleIdx++;
 }

 // 柔和合唱铺底（“啊——”）：每 4 拍按旋律落音选和弦，锯齿波 + 元音共振峰滤波
 const CHORDS={C:[0,4,7],F:[5,9,12],G:[7,11,14],Am:[9,12,16]};
 function chordFor(n){const pc=((n%12)+12)%12;if(pc===5||pc===9)return 'F';if(pc===2||pc===11)return 'G';return 'C';}
 function choir(chord,z,dur){
  if(!ac||muted||paused)return;
  const t=ac.currentTime+z;
  const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=820;bp.Q.value=1.1;
  const bp2=ac.createBiquadFilter();bp2.type='bandpass';bp2.frequency.value=1180;bp2.Q.value=1.6;
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1700;
  const g=ac.createGain();
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.05,t+dur*0.35);g.gain.linearRampToValueAtTime(0.0001,t+dur*1.05);
  bp.connect(lp);bp2.connect(lp);lp.connect(g);g.connect(out);
  for(const semi of CHORDS[chord]){
   for(const det of [-7,7]){
    const o=ac.createOscillator();o.type='sawtooth';
    o.frequency.value=261.626*Math.pow(2,(semi-12)/12);o.detune.value=det;
    const og=ac.createGain();og.gain.value=0.22;
    o.connect(og);og.connect(bp);og.connect(bp2);
    o.start(t);o.stop(t+dur*1.1);
   }
  }
 }

 function win(){
  if(!ensure())return;
  [0,2,4,5,7,9].forEach((s,i)=>bell(s,i*0.08));
 }

 function fail(){
  if(!ensure())return;
  [5,1,-4].forEach((n,i)=>tone(n,0.34,'triangle',0.19,i*0.12));
 }

 function tickMusic(){
  if(!ac||muted||paused)return;
  nextNote=Math.max(ac.currentTime,nextNote);
  while(nextNote<ac.currentTime+0.09){
   const n=SONG[beat%SONG.length],z=nextNote-ac.currentTime;
   if(n>=0){
    tone(n,0.3,'triangle',0.072,z);
    tone(n+12,0.25,'sine',0.035,z);
   }
   if(beat%2===0)tone((beat%4?-17:-24)+(beat%32>=16?5:0),0.28,'sine',0.095,z);
   if(beat%4===2)sleighShake(0.035,0.04,z);
   if(beat%4===0){let k=beat,m=SONG[k%SONG.length];while(m<0&&k<beat+4){k++;m=SONG[k%SONG.length];}choir(chordFor(m<0?0:m),z,TEMPO*4);}
   beat++;
   nextNote+=TEMPO;
  }
 }

 global.YS_AUDIO={
  unlock:ensure,
  get muted(){return muted},
  setMuted(v){muted=!!v;if(out)out.gain.value=(muted||paused)?0:0.54;if(!muted)ensure()},
  toggleMute(){this.setMuted(!muted);return muted},
  setPaused(v){paused=!!v;if(out)out.gain.value=(muted||paused)?0:0.54},
  tickMusic,bell,toss,lightHouse,skyHop,ringBoost,trainJingle,win,fail
 };
})(window);
