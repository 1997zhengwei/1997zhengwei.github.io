// 2027 跨年水晶雪球 V4.2 · 写实烟花与温暖八音盒 Web Audio 合成引擎
// 对照 Loopit feedback.md 声效规范：主能量 > 170Hz 适配手机外放、三层写实烟花爆破、同调五声音阶连击爬升、大爆发自动 Ducking BGM
// V4.2 补齐：狂热欢快节奏、彩灯/灯笼叮咚、温和远景欢呼、倒数钟声、孔明灯柔铃、明信片盖章
(function(global){
 let ac=null,master=null,bgmBus=null,sfxBus=null,noiseBuf=null;
 let muted=false,step=0,bgmTimer=0,finaleMode=false,feverMode=false;

 const MUTE_KEY='ny2027_v4_muted';
 try{muted=localStorage.getItem(MUTE_KEY)==='1'}catch(_){}

 function ensure(){
  if(muted||!window.AudioContext)return false;
  if(!ac){
   try{
    ac=new AudioContext();
    const comp=ac.createDynamicsCompressor();
    comp.threshold.value=-10;comp.knee.value=8;comp.ratio.value=6;
    master=ac.createGain();master.gain.value=0.78;
    bgmBus=ac.createGain();bgmBus.gain.value=0.32;
    sfxBus=ac.createGain();sfxBus.gain.value=1.0;
    bgmBus.connect(master);sfxBus.connect(master);
    master.connect(comp);comp.connect(ac.destination);

    // 1.5s 柔和粉红/白噪缓冲，供真实烟花升空、爆破余烬、欢呼与雪球晃动使用
    const len=Math.floor(ac.sampleRate*1.5);
    noiseBuf=ac.createBuffer(1,len,ac.sampleRate);
    const d=noiseBuf.getChannelData(0);
    let b0=0,b1=0,b2=0;
    for(let i=0;i<len;i++){
     const w=Math.random()*2-1;
     b0=0.997*b0+w*0.029;b1=0.985*b1+w*0.032;b2=0.95*b2+w*0.048;
     d[i]=Math.max(-1,Math.min(1,(b0+b1+b2+w*0.38)*1.5));
    }
   }catch(_){ac=null;return false}
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  return true;
 }

 // 温和短暂压低 BGM，给大烟花和跨年大秀让出动态空间
 function duck(amount=0.35,dur=0.75){
  if(!ac||!bgmBus)return;
  const t=ac.currentTime;
  bgmBus.gain.cancelScheduledValues(t);
  bgmBus.gain.setValueAtTime(bgmBus.gain.value,t);
  bgmBus.gain.linearRampToValueAtTime(0.32*amount,t+0.04);
  bgmBus.gain.exponentialRampToValueAtTime(0.32,t+dur);
 }

 // 温润八音盒 / 钢片琴音色（基频 + 轻泛音）
 function celesta(freq,dur=0.42,vol=0.18,delay=0,bus=sfxBus){
  if(!ac||muted)return;
  const t=ac.currentTime+delay;
  const o1=ac.createOscillator(),o2=ac.createOscillator(),g=ac.createGain(),g2=ac.createGain();
  o1.type='triangle';o1.frequency.setValueAtTime(freq,t);
  o2.type='sine';o2.frequency.setValueAtTime(freq*2,t);
  g2.gain.setValueAtTime(0.28,t);g2.gain.exponentialRampToValueAtTime(0.01,t+dur*0.45);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.linearRampToValueAtTime(vol,t+0.006);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o1.connect(g);o2.connect(g2);g2.connect(g);g.connect(bus);
  o1.start(t);o2.start(t);o1.stop(t+dur+0.03);o2.stop(t+dur+0.03);
 }

 // 1. 落球放手轻弹声（轻脆暖木感）
 function drop(){
  if(!ensure())return;
  const t=ac.currentTime;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(520,t);o.frequency.exponentialRampToValueAtTime(240,t+0.11);
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(0.16,t+0.006);g.gain.exponentialRampToValueAtTime(0.0001,t+0.12);
  o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+0.13);
 }

 // 2. 水晶球碰撞轻脆声（按球阶数改变材质重量，加随机音高微扰防单调）
 function clink(levelIdx=0,intensity=0.5){
  if(!ensure())return;
  const t=ac.currentTime;
  const jit=0.95+Math.random()*0.1;
  const baseF=(680-Math.min(9,levelIdx)*34)*jit;
  const vol=Math.min(0.18,0.05+intensity*0.11);
  const o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(baseF*1.85,t);o.frequency.exponentialRampToValueAtTime(baseF,t+0.055);
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(vol,t+0.003);g.gain.exponentialRampToValueAtTime(0.0001,t+0.075);
  o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+0.085);
  const o2=ac.createOscillator(),g2=ac.createGain();
  o2.type='triangle';o2.frequency.setValueAtTime(Math.max(185,320-levelIdx*16),t);
  g2.gain.setValueAtTime(vol*0.65,t);g2.gain.exponentialRampToValueAtTime(0.0001,t+0.05);
  o2.connect(g2);g2.connect(sfxBus);o2.start(t);o2.stop(t+0.06);
 }

 // 3. 合成升级（锁定 F 大调五声音阶随连击与年份爬升，干脆通透！）
 const PENTA=[349.23,392.00,440.00,523.25,587.33,698.46,783.99,880.00,1046.50,1174.66,1396.91];
 function merge(year=2018,combo=1){
  if(!ensure())return;
  const idx=Math.max(0,Math.min(PENTA.length-1,(year-2018)+Math.min(4,combo-1)));
  const f=PENTA[idx];
  const t=ac.currentTime;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(f*0.68,t);o.frequency.exponentialRampToValueAtTime(f*1.02,t+0.07);
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(0.2,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+0.1);
  o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+0.11);
  celesta(f,0.34,0.22,0.015,sfxBus);
  if(year>=2021||combo>=2)celesta(PENTA[Math.min(PENTA.length-1,idx+2)],0.38,0.16,0.055,sfxBus);
  if(year>=2024)celesta(PENTA[Math.min(PENTA.length-1,idx+4)],0.52,0.16,0.1,sfxBus);
 }

 // 4. 烟花升空“咻——”真实纸筒喷射滤波声
 function fireworkLaunch(){
  if(!ensure()||!noiseBuf)return;
  const t=ac.currentTime;
  const src=ac.createBufferSource();src.buffer=noiseBuf;
  const bp=ac.createBiquadFilter();bp.type='bandpass';bp.Q.value=3.2;
  bp.frequency.setValueAtTime(520,t);bp.frequency.exponentialRampToValueAtTime(3400,t+0.55);
  const g=ac.createGain();
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(0.24,t+0.08);g.gain.exponentialRampToValueAtTime(0.0001,t+0.62);
  src.connect(bp);bp.connect(g);g.connect(sfxBus);
  src.start(t);src.stop(t+0.65);
  const o=ac.createOscillator(),og=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(480,t);o.frequency.exponentialRampToValueAtTime(1680,t+0.52);
  og.gain.setValueAtTime(0.001,t);og.gain.linearRampToValueAtTime(0.075,t+0.06);og.gain.exponentialRampToValueAtTime(0.0001,t+0.56);
  o.connect(og);og.connect(sfxBus);o.start(t);o.stop(t+0.58);
 }

 // 5. 写实三层烟花高空炸开（瞬态脆裂 + 手机可听清的210Hz暖闷冲击 + 漫天噼啪余烬！）
 function fireworkBoom(big=false){
  if(!ensure()||!noiseBuf)return;
  duck(big?0.25:0.42,big?1.15:0.75);
  const t=ac.currentTime;
  const scale=big?1.25:1.0;

  const snap=ac.createBufferSource();snap.buffer=noiseBuf;
  const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.setValueAtTime(2200,t);
  const sg=ac.createGain();
  sg.gain.setValueAtTime(0.36*scale,t);sg.gain.exponentialRampToValueAtTime(0.0001,t+0.045);
  snap.connect(hp);hp.connect(sg);sg.connect(sfxBus);snap.start(t);snap.stop(t+0.06);

  const boomO=ac.createOscillator(),bg=ac.createGain();
  boomO.type='triangle';
  boomO.frequency.setValueAtTime(big?230:255,t);
  boomO.frequency.exponentialRampToValueAtTime(big?78:96,t+0.34);
  bg.gain.setValueAtTime(0.001,t);bg.gain.linearRampToValueAtTime(0.42*scale,t+0.008);bg.gain.exponentialRampToValueAtTime(0.0001,t+0.38);
  boomO.connect(bg);bg.connect(sfxBus);boomO.start(t);boomO.stop(t+0.42);

  const bodyN=ac.createBufferSource();bodyN.buffer=noiseBuf;
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(950,t);lp.frequency.exponentialRampToValueAtTime(240,t+0.55);
  const bng=ac.createGain();
  bng.gain.setValueAtTime(0.28*scale,t);bng.gain.exponentialRampToValueAtTime(0.0001,t+0.6);
  bodyN.connect(lp);lp.connect(bng);bng.connect(sfxBus);bodyN.start(t);bodyN.stop(t+0.65);

  const crackles=big?14:8;
  for(let i=0;i<crackles;i++){
   const dly=0.09+Math.random()*(big?0.68:0.42);
   const cs=ac.createBufferSource();cs.buffer=noiseBuf;
   const cbp=ac.createBiquadFilter();cbp.type='bandpass';cbp.frequency.setValueAtTime(3400+Math.random()*3200,t+dly);cbp.Q.value=4.5;
   const cg=ac.createGain();
   cg.gain.setValueAtTime(0.001,t+dly);cg.gain.linearRampToValueAtTime(0.11+Math.random()*0.08,t+dly+0.004);cg.gain.exponentialRampToValueAtTime(0.0001,t+dly+0.045);
   cs.connect(cbp);cbp.connect(cg);cg.connect(sfxBus);cs.start(t+dly);cs.stop(t+dly+0.06);
  }
 }

 // 6. 摇雪球：温柔雪铃 + 玻璃珠沙沙晃动
 function shakeGlobe(){
  if(!ensure()||!noiseBuf)return;
  const t=ac.currentTime;
  const s=ac.createBufferSource();s.buffer=noiseBuf;
  const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(4800,t);bp.Q.value=2.4;
  const g=ac.createGain();
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(0.16,t+0.08);g.gain.exponentialRampToValueAtTime(0.0001,t+0.36);
  s.connect(bp);bp.connect(g);g.connect(sfxBus);s.start(t);s.stop(t+0.4);
  celesta(1046.5,0.28,0.12,0.03,sfxBus);
  celesta(1396.9,0.32,0.1,0.11,sfxBus);
 }

 // 7. 引线点燃
 function fuseWire(){
  if(!ensure())return;
  [523.25,698.46,880,1046.5].forEach((f,i)=>celesta(f,0.22,0.16,i*0.045,sfxBus));
 }

 // 8. 跨年 2027 盛大温暖钟声和弦！
 function newYearFinale(){
  if(!ensure())return;
  finaleMode=true;
  fireworkBoom(true);
  const chord=[349.23,440.00,523.25,698.46,880.00,1046.50,1396.91];
  chord.forEach((f,i)=>celesta(f,1.25,0.2,0.08+i*0.075,sfxBus));
 }

 // 9. V4.2 新增：灯笼点亮与彩灯叮咚（清脆 F 大调双音铃）
 function lanternChime(idx=0){
  if(!ensure())return;
  const notes=[698.46,783.99,880.00,1046.50];
  const f=notes[Math.max(0,Math.min(3,idx))];
  celesta(f,0.45,0.20,0,sfxBus);
  celesta(f*1.5,0.55,0.15,0.07,sfxBus);
 }

 // 10. V4.2 新增：温和远景欢呼与稀疏掌声（仅在放烟花/跨年等低频高光时刻调用，克制不刺耳）
 function crowdCheer(big=false){
  if(!ensure()||!noiseBuf)return;
  const t=ac.currentTime;
  // 温暖远景人群气声浪（中频带通滤波，无尖锐怪声）
  const src=ac.createBufferSource();src.buffer=noiseBuf;
  const bp=ac.createBiquadFilter();bp.type='bandpass';bp.Q.value=1.8;
  bp.frequency.setValueAtTime(760,t);bp.frequency.linearRampToValueAtTime(1180,t+0.26);bp.frequency.linearRampToValueAtTime(840,t+0.95);
  const g=ac.createGain();
  g.gain.setValueAtTime(0.001,t);
  g.gain.linearRampToValueAtTime(big?0.16:0.10,t+0.12);
  g.gain.exponentialRampToValueAtTime(0.0001,t+(big?1.05:0.72));
  src.connect(bp);bp.connect(g);g.connect(sfxBus);
  src.start(t);src.stop(t+1.15);

  // 错开 5~9 下轻快拍手声
  const claps=big?9:5;
  for(let i=0;i<claps;i++){
   const d=0.05+i*0.07+Math.random()*0.03;
   const c=ac.createBufferSource();c.buffer=noiseBuf;
   const cbp=ac.createBiquadFilter();cbp.type='bandpass';cbp.frequency.setValueAtTime(1500+Math.random()*700,t+d);cbp.Q.value=2.6;
   const cg=ac.createGain();
   cg.gain.setValueAtTime(0.001,t+d);cg.gain.linearRampToValueAtTime(0.08+Math.random()*0.04,t+d+0.004);cg.gain.exponentialRampToValueAtTime(0.0001,t+d+0.05);
   c.connect(cbp);cbp.connect(cg);cg.connect(sfxBus);
   c.start(t+d);c.stop(t+d+0.06);
  }
 }

 // 11. V4.2 新增：跨年 3-2-1 倒数暖钟声
 function countdownTick(num=3){
  if(!ensure())return;
  const freq=num===1?698.46:num===2?587.33:523.25;
  celesta(freq,0.72,0.24,0,sfxBus);
  celesta(freq*0.5,0.68,0.16,0.01,sfxBus);
 }

 // 12. V4.2 新增：孔明灯缓缓升空的柔和风铃音
 function lanternFloat(){
  if(!ensure())return;
  [523.25,659.25,783.99,1046.50,1318.51].forEach((f,i)=>celesta(f,1.05,0.12,i*0.14,sfxBus));
 }

 // 13. V4.2 新增：明信片邮戳“咚”盖印声（低频暖闷 + 纸张短擦）
 function stampThump(){
  if(!ensure())return;
  const t=ac.currentTime;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type='triangle';o.frequency.setValueAtTime(240,t);o.frequency.exponentialRampToValueAtTime(110,t+0.13);
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(0.32,t+0.006);g.gain.exponentialRampToValueAtTime(0.0001,t+0.16);
  o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+0.18);
  celesta(1046.5,0.28,0.12,0.04,sfxBus);
 }

 // 温柔 F 大调冬夜八音盒华尔兹循环（跨年变盛大钟琴，狂热时提速更欢快！）
 const BGM_MEL=[
  523.25,0,440.00, 523.25,0,698.46,  659.25,0,587.33, 523.25,0,0,
  587.33,0,523.25, 440.00,0,392.00,  440.00,0,523.25, 392.00,0,0,
  523.25,0,698.46, 783.99,0,698.46,  659.25,0,523.25, 587.33,0,0,
  523.25,0,440.00, 392.00,0,440.00,  349.23,0,0,      0,0,0
 ];
 const BGM_BASS=[174.61,174.61, 220.00,220.00, 233.08,233.08, 196.00,196.00];

 function tick(dt){
  if(!ac||muted||document.hidden)return;
  bgmTimer-=dt;
  if(bgmTimer>0)return;
  bgmTimer=finaleMode?0.23:feverMode?0.22:0.31;
  const note=BGM_MEL[step%BGM_MEL.length];
  if(note){
   const mul=finaleMode?1.5:feverMode?1.25:1.0;
   celesta(note*mul,feverMode?0.58:0.72,finaleMode?0.13:feverMode?0.13:0.11,0,bgmBus);
  }
  if(step%6===0){
   const b=BGM_BASS[Math.floor(step/6)%BGM_BASS.length];
   celesta(b,1.1,0.09,0,bgmBus);
  }
  step++;
 }

 global.NY_AUDIO={
  unlock:ensure,
  get muted(){return muted},
  toggle(){
   muted=!muted;
   try{localStorage.setItem(MUTE_KEY,muted?'1':'0')}catch(_){}
   if(!muted)ensure();
   return muted;
  },
  setFinale(v){finaleMode=!!v},
  setFever(v){feverMode=!!v},
  tick,drop,clink,merge,fireworkLaunch,fireworkBoom,shakeGlobe,fuseWire,newYearFinale,
  lanternChime,crowdCheer,countdownTick,lanternFloat,stampThump
 };
})(window);
