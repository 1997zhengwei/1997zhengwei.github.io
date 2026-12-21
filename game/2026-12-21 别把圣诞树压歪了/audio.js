// 别把圣诞树压歪了 v2 · 音频（WebAudio 现场合成，无外部文件；曲目均为公有领域）
// BGM：钢片琴主旋律 + 圆舞曲伴奏（低音/和弦）+ 柔和铺底 + 雪橇铃 + 混响；危险时闷住并加心跳
(function(global){
'use strict';
let ac=null,master=null,bgm=null,bgmLP=null,sfx=null,rev=null,revIn=null,noise=null,muted=false;
const mf=m=>440*Math.pow(2,(m-69)/12);

function ensure(){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
 if(!ac){
  ac=new AC();
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-10;comp.ratio.value=6;comp.connect(ac.destination);
  master=ac.createGain();master.gain.value=muted?0:.85;master.connect(comp);
  // 混响：程序生成的衰减噪声脉冲
  rev=ac.createConvolver();const len=Math.floor(ac.sampleRate*2.2),ir=ac.createBuffer(2,len,ac.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}
  rev.buffer=ir;const rg=ac.createGain();rg.gain.value=.32;rev.connect(rg);rg.connect(master);
  revIn=ac.createGain();revIn.gain.value=1;revIn.connect(rev);
  bgmLP=ac.createBiquadFilter();bgmLP.type='lowpass';bgmLP.frequency.value=16000;bgmLP.connect(master);
  bgm=ac.createGain();bgm.gain.value=.16;bgm.connect(bgmLP);
  const bs=ac.createGain();bs.gain.value=.5;bgm.connect(bs);bs.connect(revIn);
  sfx=ac.createGain();sfx.gain.value=.9;sfx.connect(master);
  const ss=ac.createGain();ss.gain.value=.35;sfx.connect(ss);ss.connect(revIn);
  const n=Math.floor(ac.sampleRate*1);noise=ac.createBuffer(1,n,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 if(want>=0&&!running)playSong(want);
 return true;
}
const live=()=>!!ac&&!muted;

/* ---------- 音色 ---------- */
function celesta(f,t,vol,dur,bus){
 const o1=ac.createOscillator(),o2=ac.createOscillator(),o3=ac.createOscillator(),g=ac.createGain(),g2=ac.createGain(),g3=ac.createGain();
 o1.type='sine';o2.type='sine';o3.type='triangle';o1.frequency.value=f;o2.frequency.value=f*2.003;o3.frequency.value=f*4.01;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 g2.gain.setValueAtTime(.5,t);g2.gain.exponentialRampToValueAtTime(.01,t+dur*.4);g3.gain.setValueAtTime(.16,t);g3.gain.exponentialRampToValueAtTime(.004,t+dur*.15);
 o1.connect(g);o2.connect(g2);g2.connect(g);o3.connect(g3);g3.connect(g);g.connect(bus);
 [o1,o2,o3].forEach(o=>{o.start(t);o.stop(t+dur+.05)});
}
function pluck(f,t,vol,dur,bus){
 const o=ac.createOscillator(),o2=ac.createOscillator(),lp=ac.createBiquadFilter(),g=ac.createGain();
 o.type='triangle';o2.type='sine';o.frequency.value=f;o2.frequency.value=f/2;lp.type='lowpass';lp.frequency.setValueAtTime(f*6,t);lp.frequency.exponentialRampToValueAtTime(f*1.5,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(lp);o2.connect(lp);lp.connect(g);g.connect(bus);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05);
}
function pad(fs,t,vol,dur,bus){
 const g=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1400;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+dur*.3);g.gain.linearRampToValueAtTime(vol*.7,t+dur*.8);g.gain.linearRampToValueAtTime(.0001,t+dur+.25);
 lp.connect(g);g.connect(bus);
 fs.forEach(f=>{for(const det of [-6,6]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=det;const og=ac.createGain();og.gain.value=.25/fs.length;o.connect(og);og.connect(lp);o.start(t);o.stop(t+dur+.3)}});
}
function bellNoise(t,vol,dur,bus,freq){
 const s=ac.createBufferSource(),bp=ac.createBiquadFilter(),g=ac.createGain();
 s.buffer=noise;bp.type='bandpass';bp.frequency.value=freq||(6800+Math.random()*1400);bp.Q.value=5;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(bp);bp.connect(g);g.connect(bus);s.start(t,Math.random()*.6);s.stop(t+dur+.02);
}
function noiseHit(t,vol,dur,type,freq,q,bus,f1){
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
 s.buffer=noise;f.type=type;f.frequency.setValueAtTime(freq,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||1;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(f);f.connect(g);g.connect(bus||sfx);s.start(t,Math.random()*.3);s.stop(t+dur+.05);
}
function sweep(f0,f1,dur,vol,type,t,bus){
 t=t||ac.currentTime;const o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';
 o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(bus||sfx);o.start(t);o.stop(t+dur+.03);
}

/* ---------- 曲谱 ---------- */
// O Christmas Tree（G 大调 3/4），按小节写，和弦逐小节
const G_=[55,59,62],D7=[50,54,57,60],C_=[48,52,55],Em=[52,55,59],Am=[57,60,64];
const OTB={bpm:104,bar:3,pick:[[62,1]],bars:[
 [[[67,.75],[67,.25],[67,1.5],[69,.5]],G_],[[[71,.75],[71,.25],[71,1.5],[71,.5]],G_],[[[69,.5],[71,.5],[72,1],[66,1]],D7],[[[69,1],[67,1],[62,1]],G_],
 [[[67,.75],[67,.25],[67,1.5],[69,.5]],G_],[[[71,.75],[71,.25],[71,1.5],[71,.5]],Em],[[[69,.5],[71,.5],[72,1],[66,1]],D7],[[[69,1],[67,1],[74,.5],[74,.5]],G_],
 [[[71,.5],[76,1.5],[74,.5],[74,.5]],C_],[[[72,.5],[72,1.5],[72,.5],[72,.5]],Am],[[[69,.5],[74,1.5],[72,.5],[72,.5]],D7],[[[71,1],[71,1],[62,1]],G_],
 [[[67,.75],[67,.25],[67,1.5],[69,.5]],G_],[[[71,.75],[71,.25],[71,1.5],[71,.5]],G_],[[[69,.5],[71,.5],[72,1],[66,1]],D7],[[[69,1],[67,2]],G_]
]};
// Deck the Halls（G 大调 4/4）
const DTH={bpm:126,bar:4,pick:[],bars:[
 [[[74,1.5],[72,.5],[71,1],[69,1]],G_],[[[67,1],[69,1],[71,1],[67,1]],G_],[[[69,.5],[71,.5],[72,.5],[69,.5],[71,1.5],[69,.5]],D7],[[[67,1],[66,1],[67,2]],G_],
 [[[74,1.5],[72,.5],[71,1],[69,1]],G_],[[[67,1],[69,1],[71,1],[67,1]],G_],[[[69,.5],[71,.5],[72,.5],[69,.5],[71,1.5],[69,.5]],D7],[[[67,1],[66,1],[67,2]],G_],
 [[[69,1.5],[71,.5],[72,1],[69,1]],D7],[[[71,1.5],[72,.5],[74,1],[69,1]],G_],[[[71,.5],[73,.5],[74,1],[76,.5],[78,.5],[79,1]],Em],[[[78,1],[76,1],[74,2]],D7],
 [[[74,1.5],[72,.5],[71,1],[69,1]],G_],[[[67,1],[69,1],[71,1],[67,1]],C_],[[[76,.5],[76,.5],[76,.5],[76,.5],[74,1.5],[72,.5]],D7],[[[71,1],[69,1],[67,2]],G_]
]};
// Jingle Bells 副歌（G 大调）——星光冲刺
const JB={bpm:150,bar:4,pick:[],bars:[
 [[[71,1],[71,1],[71,2]],G_],[[[71,1],[71,1],[71,2]],G_],[[[71,1],[74,1],[67,1.5],[69,.5]],G_],[[[71,4]],G_],
 [[[72,1],[72,1],[72,1.5],[72,.5]],C_],[[[72,1],[71,1],[71,1],[71,.5],[71,.5]],G_],[[[71,1],[69,1],[69,1],[71,1]],D7],[[[69,2],[74,2]],D7]
]};
const SONGS=[OTB,DTH,JB];

let song=null,songI=-1,want=-1,running=false,nextT=0,barI=0,noteI=0,inPick=true,layer=0,shaker=0,danger=0,beatT=0;
function playSong(i){
 want=i;if(!ac)return;
 if(songI===i&&running)return;
 songI=i;song=SONGS[i];running=true;barI=0;noteI=0;inPick=song.pick.length>0;nextT=ac.currentTime+.12;
}
function stopSong(){running=false;songI=-1;want=-1}
function scheduleBar(t,bar,spb){
 const [notes,ch]=bar;
 // 和弦伴奏：圆舞曲 嘭-嚓-嚓 / 4拍 嘭-嚓-嘭-嚓
 const root=ch[0]-12;
 pluck(mf(root),t,.5,spb*1.4,bgm);
 for(let b=1;b<song.bar;b++){
  if(song.bar===4&&b===2)pluck(mf(root+7),t+b*spb,.36,spb*1.2,bgm);
  else ch.slice(1).forEach(m=>celesta(mf(m+12),t+b*spb,.09,spb*.9,bgm));
 }
 if(layer>=1)pad(ch.map(m=>mf(m)),t,.16,spb*song.bar,bgm);
 if(shaker||layer>=2)for(let b=0;b<song.bar*2;b++)bellNoise(t+b*spb/2,b%2?.05:.1,.07,bgm);
}
function tick(dt){
 if(!ac||!running||!song||document.hidden)return;
 const spb=60/song.bpm*(danger>.6?.94:1);
 if(nextT<ac.currentTime-.4)nextT=ac.currentTime+.05;
 while(nextT<ac.currentTime+.3){
  let n;
  if(inPick){n=song.pick[noteI];if(!n){inPick=false;noteI=0;continue}}
  else{
   const bar=song.bars[barI%song.bars.length];
   if(noteI===0&&!muted)scheduleBar(nextT,bar,spb);
   n=bar[0][noteI];
   if(!n){barI++;noteI=0;continue}
  }
  if(!muted){
   celesta(mf(n[0]+12),nextT,.5,Math.max(.45,n[1]*spb*1.5),bgm);
   if(layer>=2)celesta(mf(n[0]),nextT,.18,n[1]*spb*1.2,bgm);
  }
  nextT+=n[1]*spb;noteI++;
 }
 // 危险：闷住 + 心跳
 if(bgmLP){const f=danger>.05?16000-danger*14500:16000;bgmLP.frequency.setTargetAtTime(f,ac.currentTime,.12)}
 if(danger>.35&&!muted){beatT-=dt;if(beatT<=0){beatT=.62-danger*.22;const t=ac.currentTime;sweep(70,40,.16,.45*danger,'sine',t);sweep(64,38,.14,.3*danger,'sine',t+.17)}}
}

/* ---------- 音效 ---------- */
// 挂装饰的音：G 大调五声，随层数往上走，和背景同调
const PENTA=[0,2,4,7,9];
const noteFor=i=>67+PENTA[i%5]+12*Math.floor(i/5)%36;
const S={
 tap(){if(!live())return;celesta(mf(84),ac.currentTime,.12,.18,sfx)},
 chargeStep(k){if(!live())return;const t=ac.currentTime;celesta(mf(k===2?79:86),t,.22,.3,sfx);bellNoise(t,.06,.06,sfx)},
 creakBranch(){if(!live())return;const t=ac.currentTime;const o=ac.createOscillator(),lp=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(95,t);o.frequency.linearRampToValueAtTime(70+Math.random()*30,t+.3);lp.type='bandpass';lp.frequency.value=700;lp.Q.value=3;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.08,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+.35);o.connect(lp);lp.connect(g);g.connect(sfx);o.start(t);o.stop(t+.4)},
 jump(k){if(!live())return;const t=ac.currentTime;sweep(180+k*40,520+k*160,.2,.2,'triangle',t);noiseHit(t,.12,.22,'bandpass',900,1.5,sfx,3500)},
 land(){if(!live())return;const t=ac.currentTime;noiseHit(t,.32,.16,'lowpass',900,.8,sfx,250);sweep(150,80,.12,.2,'sine',t)},
 hang(i,big){if(!live())return;const t=ac.currentTime+.04,m=noteFor(i);celesta(mf(m),t,.42,1.2,sfx);celesta(mf(m+12),t+.02,.14,.6,sfx);if(big)celesta(mf(m-12),t,.22,1,sfx);bellNoise(t,.05,.08,sfx)},
 lights(n){if(!live())return;const t=ac.currentTime;for(let i=0;i<n;i++)celesta(mf(91+PENTA[i%5]),t+.06+i*.045,.05,.18,sfx)},
 coin(){if(!live())return;const t=ac.currentTime;celesta(mf(88),t,.22,.25,sfx);celesta(mf(95),t+.06,.2,.35,sfx)},
 save(c){if(!live())return;const t=ac.currentTime,b=67+Math.min(c,5)*2;[0,4,7,12,16].forEach((d,i)=>celesta(mf(b+d),t+i*.04,.24,1,sfx));for(let i=0;i<8;i++)bellNoise(t+i*.05,.1,.08,sfx);pad([mf(b-12),mf(b-5),mf(b)],t,.12,.8,sfx)},
 squirrel(){if(!live())return;const t=ac.currentTime;for(let i=0;i<4;i++)sweep(1800+Math.random()*600,2600,.04,.07,'square',t+i*.06)},
 sqHop(){if(!live())return;sweep(600,1400,.12,.1,'triangle')},
 kick(){if(!live())return;const t=ac.currentTime;sweep(300,900,.18,.25,'triangle',t);for(let i=0;i<5;i++)sweep(2200,3200,.04,.07,'square',t+.05+i*.05)},
 windWarn(){if(!live())return;noiseHit(ac.currentTime,.14,1.2,'bandpass',300,2,sfx,1400)},
 gust(){if(!live())return;const t=ac.currentTime;noiseHit(t,.3,2.6,'bandpass',500,1.2,sfx,250);noiseHit(t,.12,2.4,'highpass',3000,.7,sfx,1500)},
 topple(){if(!live())return;const t=ac.currentTime;
  for(let i=0;i<3;i++){const o=ac.createOscillator(),lp=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(120-i*15,t+i*.12);o.frequency.linearRampToValueAtTime(60,t+i*.12+.35);lp.type='bandpass';lp.frequency.value=500;lp.Q.value=4;g.gain.setValueAtTime(.0001,t+i*.12);g.gain.linearRampToValueAtTime(.16,t+i*.12+.05);g.gain.exponentialRampToValueAtTime(.0001,t+i*.12+.4);o.connect(lp);lp.connect(g);g.connect(sfx);o.start(t+i*.12);o.stop(t+i*.12+.45)}
  noiseHit(t+.3,.3,.4,'lowpass',600,1,sfx,150)},
 shatter(n){if(!live())return;const t=ac.currentTime;for(let i=0;i<n;i++){const tt=t+.25+i*.09+Math.random()*.05;noiseHit(tt,.18,.25,'highpass',4000+Math.random()*3000,1,sfx);celesta(mf(96+Math.floor(Math.random()*8)),tt,.08,.3,sfx)}},
 crash(){if(!live())return;const t=ac.currentTime;S.topple();noiseHit(t+.6,.5,1.4,'lowpass',400,.8,sfx,60);sweep(90,30,1.2,.5,'sine',t+.6);[67,63,60,55].forEach((m,i)=>celesta(mf(m),t+1.4+i*.22,.22,.9,sfx))},
 power(){if(!live())return;const t=ac.currentTime;[67,71,74,79,83,86].forEach((m,i)=>celesta(mf(m),t+i*.06,.26,1,sfx));for(let i=0;i<14;i++)bellNoise(t+i*.05,.12,.08,sfx)},
 win(){if(!live())return;const t=ac.currentTime;[67,71,74,79].forEach((m,i)=>celesta(mf(m+12),t+i*.12,.3,1.4,sfx));pad([mf(55),mf(59),mf(62),mf(67)],t,.22,2.2,sfx);[79,83,86,91].forEach((m,i)=>celesta(mf(m+12),t+.7+i*.08,.18,1.2,sfx));for(let i=0;i<20;i++)bellNoise(t+i*.07,.12,.1,sfx)},
 star(i){if(!live())return;const t=ac.currentTime;[0,4,7,12].forEach((d,k)=>celesta(mf(74+i*3+d),t+k*.05,.22,.9,sfx));bellNoise(t,.1,.12,sfx)},
 buy(){if(!live())return;const t=ac.currentTime;[84,88,91].forEach((m,i)=>celesta(mf(m),t+i*.05,.2,.4,sfx))},
 nope(){if(!live())return;sweep(300,200,.14,.15,'triangle')}
};

global.TipAudio=Object.assign(S,{
 unlock:ensure,
 get muted(){return muted},
 setMuted(m){muted=!!m;if(master)master.gain.value=muted?0:.85},
 playSong,stopSong,tick,
 setLayer(l){layer=l},setShaker(on){shaker=on?1:0},setDanger(d){danger=Math.max(0,Math.min(1,d))}
});
})(window);
