// 圣诞一巴掌抢豪车 · 音频引擎（圣诞八音盒雪橇铃 BGM + 超解压 SLAP 巴掌啪叽 + 引擎声 + 警报 + 激光锁门 + 金币雨）
(function(global){
 let ac=null,master=null,bgmBus=null,sfxBus=null,noiseBuf=null;
 let muted=false,mode='calm',step=0,bgmTimer=0,duckUntil=0;

 function ensure(){
  if(muted||!window.AudioContext)return false;
  if(!ac){
   ac=new AudioContext();
   master=ac.createGain();master.gain.value=.65;master.connect(ac.destination);
   bgmBus=ac.createGain();bgmBus.gain.value=.3;bgmBus.connect(master);
   sfxBus=ac.createGain();sfxBus.gain.value=.95;sfxBus.connect(master);
   const len=Math.floor(ac.sampleRate*.7);
   noiseBuf=ac.createBuffer(1,len,ac.sampleRate);
   const d=noiseBuf.getChannelData(0);
   for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  return true;
 }

 function duck(sec=.45){
  if(!ac||!bgmBus)return;
  const t=ac.currentTime;duckUntil=Math.max(duckUntil,t+sec);
  bgmBus.gain.cancelScheduledValues(t);
  bgmBus.gain.setTargetAtTime(.1,t,.02);
  bgmBus.gain.setTargetAtTime(.3,duckUntil,.2);
 }

 function chime(freq,dur=.34,vol=.16,delay=0,bus=bgmBus){
  if(!ac||muted||!freq)return;
  const t=ac.currentTime+delay;
  const o1=ac.createOscillator(),o2=ac.createOscillator(),g=ac.createGain(),g2=ac.createGain();
  o1.type='triangle';o1.frequency.setValueAtTime(freq,t);
  o2.type='sine';o2.frequency.setValueAtTime(freq*2,t);
  g2.gain.setValueAtTime(.35,t);g2.gain.exponentialRampToValueAtTime(.01,t+dur*.45);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o1.connect(g);o2.connect(g2);g2.connect(g);g.connect(bus||sfxBus);
  o1.start(t);o2.start(t);o1.stop(t+dur+.02);o2.stop(t+dur+.02);
 }

 function bass(freq,dur=.28,vol=.14,delay=0){
  if(!ac||muted||!freq)return;
  const t=ac.currentTime+delay;
  const o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();
  o.type='triangle';o.frequency.setValueAtTime(freq,t);f.type='lowpass';f.frequency.setValueAtTime(860,t);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(f);f.connect(g);g.connect(bgmBus);o.start(t);o.stop(t+dur+.02);
 }

 function bell(vol=.08,dur=.075,delay=0,bus=bgmBus){
  if(!ac||muted||!noiseBuf)return;
  const t=ac.currentTime+delay;
  const s=ac.createBufferSource(),bp=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;bp.type='bandpass';bp.frequency.setValueAtTime(6400+Math.random()*900,t);bp.Q.value=4.5;
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(bp);bp.connect(g);g.connect(bus||bgmBus);s.start(t);s.stop(t+dur+.02);
 }

 // 超解压 SLAP 大巴掌：瞬态清脆啪叽 + 中低频拳感重击 + 卡通飞出滑哨！
 function slap(hit=true){
  if(!ensure())return;
  const t=ac.currentTime;
  // 挥掌风声
  const w=ac.createBufferSource(),wf=ac.createBiquadFilter(),wg=ac.createGain();
  w.buffer=noiseBuf;wf.type='bandpass';wf.frequency.setValueAtTime(650,t);wf.frequency.exponentialRampToValueAtTime(2200,t+.1);
  wg.gain.setValueAtTime(.001,t);wg.gain.linearRampToValueAtTime(.22,t+.03);wg.gain.exponentialRampToValueAtTime(.0001,t+.12);
  w.connect(wf);wf.connect(wg);wg.connect(sfxBus);w.start(t);w.stop(t+.14);
  if(!hit)return;
  duck(.35);
  // 脆裂啪！瞬态
  const s=ac.createBufferSource(),sf=ac.createBiquadFilter(),sg=ac.createGain();
  s.buffer=noiseBuf;sf.type='bandpass';sf.frequency.setValueAtTime(2400,t+.03);sf.Q.value=1.2;
  sg.gain.setValueAtTime(.65,t+.03);sg.gain.exponentialRampToValueAtTime(.0001,t+.11);
  s.connect(sf);sf.connect(sg);sg.connect(sfxBus);s.start(t+.03);s.stop(t+.13);
  // 拳感中低频（>170Hz 手机响亮）
  const o=ac.createOscillator(),og=ac.createGain();
  o.type='triangle';o.frequency.setValueAtTime(280,t+.03);o.frequency.exponentialRampToValueAtTime(115,t+.16);
  og.gain.setValueAtTime(.55,t+.03);og.gain.exponentialRampToValueAtTime(.0001,t+.18);
  o.connect(og);og.connect(sfxBus);o.start(t+.03);o.stop(t+.2);
  // 飞出卡通咻声
  const z=ac.createOscillator(),zg=ac.createGain();
  z.type='sine';z.frequency.setValueAtTime(420,t+.07);z.frequency.exponentialRampToValueAtTime(1180,t+.28);
  zg.gain.setValueAtTime(.16,t+.07);zg.gain.exponentialRampToValueAtTime(.0001,t+.3);
  z.connect(zg);zg.connect(sfxBus);z.start(t+.07);z.stop(t+.32);
 }

 // 汽车发动轰鸣
 function engineStart(){
  if(!ensure())return;
  const t=ac.currentTime;
  const o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();
  o.type='sawtooth';o.frequency.setValueAtTime(175,t);o.frequency.exponentialRampToValueAtTime(340,t+.18);o.frequency.exponentialRampToValueAtTime(210,t+.36);
  f.type='lowpass';f.frequency.setValueAtTime(920,t);
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.22,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.38);
  o.connect(f);f.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+.4);
  bell(.14,.09,.04,sfxBus);
 }

 // 偷车警报铃
 function alarm(){
  if(!ensure())return;
  duck(.5);
  [0,.18,.36].forEach(d=>{chime(880,.14,.22,d,sfxBus);chime(660,.14,.2,d+.09,sfxBus)});
 }

 // 锁门激光护盾开启
 function lock(on=true){
  if(!ensure())return;
  const fs=on?[523,659,784,1046]:[784,587,440];
  fs.forEach((f,i)=>chime(f,.26,.22,i*.055,sfxBus));
  bell(.2,.12,.08,sfxBus);
 }

 // 收钱 / 买车 / 泊车欢呼
 function coin(combo=0){
  if(!ensure())return;
  const sh=Math.pow(1.059,Math.min(combo,18));
  chime(1046.5*sh,.16,.16,0,sfxBus);chime(1568*sh,.2,.12,.04,sfxBus);
 }
 // 大巴掌加料：低频轰 + 二次脆响（大招/连击/抢车时叠加）
 function bigSlap(level=1){
  if(!ensure())return;
  const t=ac.currentTime;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(150,t+.02);o.frequency.exponentialRampToValueAtTime(48,t+.32);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.5,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.38);
  o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+.4);
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),sg=ac.createGain();
  s.buffer=noiseBuf;f.type='highpass';f.frequency.value=1800;
  sg.gain.setValueAtTime(.4*level,t+.05);sg.gain.exponentialRampToValueAtTime(.0001,t+.16);
  s.connect(f);f.connect(sg);sg.connect(sfxBus);s.start(t+.05);s.stop(t+.18);
  [784,1046.5,1318.5].forEach((fr,i)=>chime(fr*(1+level*.05),.2,.12,.12+i*.05,sfxBus));
 }
 // 车自己开回家的小号角
 function fanfare(){
  if(!ensure())return;
  duck(.6);
  [[523.25,0],[659.25,.1],[783.99,.2],[1046.5,.32]].forEach(([f,d])=>chime(f,d>.3?.5:.16,.22,d,sfxBus));
  bell(.2,.12,.32,sfxBus);
 }
 // 稀有车入场：喇叭 + 铃
 function horn(){
  if(!ensure())return;
  duck(.9);
  const t=ac.currentTime;
  [0,.22].forEach(d=>{
   const o=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();
   o.type='sawtooth';o2.type='sawtooth';o.frequency.value=440;o2.frequency.value=554;f.type='lowpass';f.frequency.value=1600;
   g.gain.setValueAtTime(.0001,t+d);g.gain.linearRampToValueAtTime(.12,t+d+.02);g.gain.setValueAtTime(.12,t+d+.14);g.gain.exponentialRampToValueAtTime(.0001,t+d+.2);
   o.connect(f);o2.connect(f);f.connect(g);g.connect(sfxBus);o.start(t+d);o2.start(t+d);o.stop(t+d+.22);o2.stop(t+d+.22);
  });
  [880,1174.66,1479.98,1760].forEach((fr,i)=>chime(fr,.5,.18,.45+i*.07,sfxBus));
 }
 function buy(){
  if(!ensure())return;
  duck(.45);
  [523.25,659.25,783.99,1046.5,1318.5].forEach((f,i)=>chime(f,.38,.22,i*.055,sfxBus));
  bell(.24,.14,.06,sfxBus);
 }
 function rare(){
  if(!ensure())return;
  duck(.75);
  [587.33,880,1174.66,1479.98,1760].forEach((f,i)=>chime(f,.6,.24,i*.07,sfxBus));
  bell(.28,.16,0,sfxBus);bell(.24,.16,.18,sfxBus);
 }
 function jump(){
  if(!ensure())return;
  const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(300,t);o.frequency.exponentialRampToValueAtTime(640,t+.14);
  g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
  o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+.18);
 }
 function trap(){
  if(!ensure())return;
  chime(260,.2,.26,0,sfxBus);chime(190,.28,.24,.07,sfxBus);
 }

 const MEL=[659.25,659.25,659.25,0,659.25,659.25,659.25,0,659.25,783.99,523.25,587.33,659.25,0,783.99,0,698.46,698.46,698.46,698.46,698.46,659.25,659.25,659.25,783.99,783.99,698.46,587.33,523.25,0,392,0];
 const BAS=[261.63,196,261.63,196,220,196,293.66,196];
 const MEL_STEAL=[783.99,0,880,783.99,1046.5,0,880,783.99,659.25,783.99,880,659.25,783.99,0,659.25,587.33];

 function tick(dt){
  if(!ac||muted||document.hidden)return;
  bgmTimer-=dt;if(bgmTimer>0)return;
  bgmTimer=mode==='steal'?.16:.22;
  if(mode==='steal'){
   const m=MEL_STEAL[step%MEL_STEAL.length];
   if(m)chime(m,.18,.12,0,bgmBus);
   if(step%2===0)bass(BAS[(step>>1)%BAS.length]*1.12,.22,.14,0);
   if(step%2===1)bell(.085,.055,0,bgmBus);
  }else{
   const m=MEL[step%MEL.length];
   if(m)chime(m,.3,.12,0,bgmBus);
   if(step%4===0)bass(BAS[(step>>2)%BAS.length],.4,.12,0);
   if(step%2===0)bell(.06,.06,0,bgmBus);
  }
  step++;
 }

 global.SC_AUDIO={
  unlock:ensure,
  setMuted(v){muted=!!v;if(!muted)ensure()},
  setMode(m){mode=m},
  tick,slap,bigSlap,fanfare,horn,engineStart,alarm,lock,coin,buy,rare,jump,trap
 };
})(window);
