// 拐杖糖大钓场 v2 · 音频（WebAudio 现场合成，无外部文件；曲目均为公有领域）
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


/* ---------- 曲谱（公有领域） ---------- */
const G_=[55,59,62],D7=[50,54,57,60],C_=[48,52,55],Em=[52,55,59],Am=[57,60,64],A7=[57,61,64,67];
// We Wish You a Merry Christmas（G 大调 3/4）
const WW={bpm:132,bar:3,pick:[[62,1]],bars:[
 [[[67,1],[67,.5],[69,.5],[67,.5],[66,.5]],G_],[[[64,1],[64,1],[64,1]],C_],[[[69,1],[69,.5],[71,.5],[69,.5],[67,.5]],A7],[[[66,1],[62,1],[62,1]],D7],
 [[[71,1],[71,.5],[72,.5],[71,.5],[69,.5]],Em],[[[67,1],[64,1],[62,.5],[62,.5]],C_],[[[64,1],[69,1],[66,1]],D7],[[[67,2],[62,1]],G_],
 [[[67,1],[67,1],[67,1]],G_],[[[66,2],[66,1]],D7],[[[67,1],[66,1],[64,1]],D7],[[[62,2],[69,1]],D7],
 [[[71,1],[69,1],[67,1]],G_],[[[74,1],[62,1],[62,.5],[62,.5]],D7],[[[64,1],[69,1],[66,1]],D7],[[[67,2],[62,1]],G_]
]};
// Deck the Halls（G 大调 4/4）
const DTH={bpm:126,bar:4,pick:[],bars:[
 [[[74,1.5],[72,.5],[71,1],[69,1]],G_],[[[67,1],[69,1],[71,1],[67,1]],G_],[[[69,.5],[71,.5],[72,.5],[69,.5],[71,1.5],[69,.5]],D7],[[[67,1],[66,1],[67,2]],G_],
 [[[74,1.5],[72,.5],[71,1],[69,1]],G_],[[[67,1],[69,1],[71,1],[67,1]],G_],[[[69,.5],[71,.5],[72,.5],[69,.5],[71,1.5],[69,.5]],D7],[[[67,1],[66,1],[67,2]],G_],
 [[[69,1.5],[71,.5],[72,1],[69,1]],D7],[[[71,1.5],[72,.5],[74,1],[69,1]],G_],[[[71,.5],[73,.5],[74,1],[76,.5],[78,.5],[79,1]],Em],[[[78,1],[76,1],[74,2]],D7],
 [[[74,1.5],[72,.5],[71,1],[69,1]],G_],[[[67,1],[69,1],[71,1],[67,1]],C_],[[[76,.5],[76,.5],[76,.5],[76,.5],[74,1.5],[72,.5]],D7],[[[71,1],[69,1],[67,2]],G_]
]};
// Jingle Bells 副歌（金袜子）
const JB={bpm:138,bar:4,pick:[],bars:[
 [[[71,1],[71,1],[71,2]],G_],[[[71,1],[71,1],[71,2]],G_],[[[71,1],[74,1],[67,1.5],[69,.5]],G_],[[[71,4]],G_],
 [[[72,1],[72,1],[72,1.5],[72,.5]],C_],[[[72,1],[71,1],[71,1],[71,.5],[71,.5]],G_],[[[71,1],[69,1],[69,1],[71,1]],D7],[[[69,2],[74,2]],D7]
]};

// O Christmas Tree（G 大调 3/4）
const OTB={bpm:100,bar:3,pick:[[62,1]],bars:[
 [[[67,.75],[67,.25],[67,1.5],[69,.5]],G_],[[[71,.75],[71,.25],[71,1.5],[71,.5]],G_],[[[69,.5],[71,.5],[72,1],[66,1]],D7],[[[69,1],[67,1],[62,1]],G_],
 [[[67,.75],[67,.25],[67,1.5],[69,.5]],G_],[[[71,.75],[71,.25],[71,1.5],[71,.5]],Em],[[[69,.5],[71,.5],[72,1],[66,1]],D7],[[[69,1],[67,1],[74,.5],[74,.5]],G_],
 [[[71,.5],[76,1.5],[74,.5],[74,.5]],C_],[[[72,.5],[72,1.5],[72,.5],[72,.5]],Am],[[[69,.5],[74,1.5],[72,.5],[72,.5]],D7],[[[71,1],[71,1],[62,1]],G_],
 [[[67,.75],[67,.25],[67,1.5],[69,.5]],G_],[[[71,.75],[71,.25],[71,1.5],[71,.5]],G_],[[[69,.5],[71,.5],[72,1],[66,1]],D7],[[[69,1],[67,2]],G_]]};
// 钟声颂歌（Shchedryk 四音动机，G 小调 3/4）
const Gm=[55,58,62],Cm=[48,51,55],Eb=[51,55,58],Dm=[50,54,57];
const mot=(a,b,c,ch)=>[[[a,1],[b,.5],[a,.5],[c,1]],ch];
const CAR={bpm:132,bar:3,pick:[],bars:[mot(70,69,67,Gm),mot(70,69,67,Gm),mot(70,69,67,Eb),mot(70,69,67,Eb),mot(70,69,67,Cm),mot(70,69,67,Cm),mot(70,69,67,Dm),mot(70,69,67,Dm),
 mot(74,72,70,Gm),mot(74,72,70,Gm),mot(79,77,74,Eb),mot(79,77,74,Eb),[[[79,1],[77,1],[75,1]],Cm],[[[74,1],[72,1],[70,1]],Gm],[[[72,1],[70,1],[69,1]],Dm],[[[67,3]],Gm]]};
const SONGS=[JB,OTB,DTH,WW,CAR];


let song=null,songI=-1,want=-1,running=false,nextT=0,barI=0,noteI=0,inPick=true,layer=0,shaker=0,danger=0,beatT=0,tempo=1;
function playSong(i){
 want=i;if(!ac)return;
 if(songI===i&&running)return;
 songI=i;song=SONGS[i];running=true;barI=0;noteI=0;inPick=song.pick.length>0;nextT=ac.currentTime+.12;
}
function stopSong(){running=false;songI=-1;want=-1}
function scheduleBar(t,bar,spb){
 const [notes,ch]=bar;
 const root=ch[0]-12;
 pluck(mf(root),t,.5,spb*1.4,bgm);
 for(let b=1;b<song.bar;b++){
  if(song.bar===4&&b===2)pluck(mf(root+7),t+b*spb,.36,spb*1.2,bgm);
  else ch.slice(1).forEach(m=>celesta(mf(m+12),t+b*spb,.09,spb*.9,bgm));
 }
 if(layer>=1)pad(ch.map(m=>mf(m)),t,.15,spb*song.bar,bgm);
 if(shaker||layer>=2)for(let b=0;b<song.bar*2;b++)bellNoise(t+b*spb/2,b%2?.05:.1,.07,bgm);
 if(layer>=3)for(let b=0;b<song.bar;b++){noiseHit(t+b*spb,b===0?.22:.12,.09,'lowpass',180,1,bgm,60)}
}
function tick(dt){
 if(!ac||!running||!song||document.hidden)return;
 const spb=60/(song.bpm*tempo);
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
   if(layer>=2)celesta(mf(n[0]),nextT,.16,n[1]*spb*1.2,bgm);
  }
  nextT+=n[1]*spb;noteI++;
 }
 if(bgmLP){const f=danger>.05?16000-danger*13500:16000;bgmLP.frequency.setTargetAtTime(f,ac.currentTime,.12)}
 if(danger>.3&&!muted){beatT-=dt;if(beatT<=0){beatT=.6-danger*.24;const t=ac.currentTime;sweep(70,40,.16,.45*danger,'sine',t);sweep(64,38,.14,.3*danger,'sine',t+.17)}}
}


/* ---------- 音效 ---------- */
const PENTA=[0,2,4,7,9];
const S={
 tap(){if(!live())return;celesta(mf(84),ac.currentTime,.12,.18,sfx)},
 cast(){if(!live())return;const t=ac.currentTime;noiseHit(t,.2,.35,'bandpass',900,1.4,sfx,3200);sweep(300,700,.25,.1,'triangle',t)},
 grab(n,k){if(!live())return;const t=ac.currentTime;const m=72+PENTA[min(4,n-1)]+(n>5?12:0);celesta(mf(m),t,.35,.8,sfx);celesta(mf(m+12),t+.03,.12,.4,sfx);noiseHit(t,.15,.1,'lowpass',800,1,sfx,200);if(n>=2)bellNoise(t,.1,.12,sfx)},
 bounce(){if(!live())return;const t=ac.currentTime;sweep(220,660,.18,.22,'sine',t);sweep(330,990,.12,.08,'triangle',t+.02)},
 block(){if(!live())return;const t=ac.currentTime;noiseHit(t,.3,.15,'lowpass',500,1,sfx,120);sweep(160,90,.12,.18,'sine',t)},
 miss(){if(!live())return;sweep(500,260,.2,.08,'triangle')},
 bomb(){if(!live())return;const t=ac.currentTime;noiseHit(t,.7,.9,'lowpass',1800,.7,sfx,60);sweep(150,30,.7,.5,'sine',t);noiseHit(t,.3,.3,'highpass',2500,1,sfx,600)},
 shield(){if(!live())return;const t=ac.currentTime;[84,88,91].forEach((m,i)=>celesta(mf(m),t+i*.04,.2,.5,sfx));noiseHit(t,.15,.3,'highpass',4000,1,sfx,8000)},
 tug(){if(!live())return;const t=ac.currentTime;const o=ac.createOscillator(),bp=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(70+Math.random()*30,t);o.frequency.linearRampToValueAtTime(55,t+.25);bp.type='bandpass';bp.frequency.value=500;bp.Q.value=4;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.09,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(bp);bp.connect(g);g.connect(sfx);o.start(t);o.stop(t+.32)},
 strain(k){if(!live())return;const t=ac.currentTime;const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.setValueAtTime(400+k*500,t);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.03+k*.03,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.08);o.connect(g);g.connect(sfx);o.start(t);o.stop(t+.1)},
 snap(){if(!live())return;const t=ac.currentTime;sweep(900,120,.3,.25,'sawtooth',t);noiseHit(t,.3,.2,'highpass',2000,1,sfx,500)},
 reel(){if(!live())return;const t=ac.currentTime;for(let i=0;i<4;i++)noiseHit(t+i*.05,.05,.04,'bandpass',2400,3,sfx)},
 coins(n,mult){if(!live())return;const t=ac.currentTime;for(let i=0;i<Math.min(12,4+n*2);i++)celesta(mf(88+PENTA[i%5]+(i>=5?12:0)),t+i*.045,.14,.3,sfx);if(mult>1){pad([mf(67),mf(71),mf(74)],t,.12,.8,sfx);for(let i=0;i<8;i++)bellNoise(t+i*.05,.1,.08,sfx)}},
 power(){if(!live())return;const t=ac.currentTime;[72,76,79,84,88].forEach((m,i)=>celesta(mf(m),t+i*.05,.24,.9,sfx));for(let i=0;i<8;i++)bellNoise(t+i*.04,.1,.08,sfx)},
 tick(){if(!live())return;celesta(mf(96),ac.currentTime,.12,.12,sfx)},
 win(){if(!live())return;const t=ac.currentTime;[67,71,74,79].forEach((m,i)=>celesta(mf(m+12),t+i*.12,.3,1.4,sfx));pad([mf(55),mf(59),mf(62),mf(67)],t,.22,2.2,sfx);for(let i=0;i<20;i++)bellNoise(t+i*.07,.12,.1,sfx)},
 fail(){if(!live())return;const t=ac.currentTime;[67,63,60,55].forEach((m,i)=>celesta(mf(m),t+i*.2,.22,.9,sfx))},
 star(i){if(!live())return;const t=ac.currentTime;[0,4,7,12].forEach((d,k)=>celesta(mf(74+i*3+d),t+k*.05,.22,.9,sfx));bellNoise(t,.1,.12,sfx)},
 buy(){if(!live())return;const t=ac.currentTime;[84,88,91,96].forEach((m,i)=>celesta(mf(m),t+i*.05,.2,.4,sfx))},
 nope(){if(!live())return;sweep(300,200,.14,.15,'triangle')},
 drop(){if(!live())return;const t=ac.currentTime;sweep(900,300,.3,.12,'sine',t);noiseHit(t,.1,.3,'bandpass',1500,2,sfx,500)},
 lift(w){if(!live())return;const t=ac.currentTime;sweep(120+w*-8,260,.35+w*.05,.18,'triangle',t);noiseHit(t,.08+w*.03,.3,'lowpass',400,1,sfx,150)},
 heavy(){if(!live())return;const t=ac.currentTime;for(let i=0;i<3;i++){const o=ac.createOscillator(),g=ac.createGain(),bp=ac.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(90-i*10,t+i*.12);o.frequency.linearRampToValueAtTime(60,t+i*.12+.2);bp.type='bandpass';bp.frequency.value=500;bp.Q.value=4;g.gain.setValueAtTime(.0001,t+i*.12);g.gain.linearRampToValueAtTime(.12,t+i*.12+.03);g.gain.exponentialRampToValueAtTime(.0001,t+i*.12+.22);o.connect(bp);bp.connect(g);g.connect(sfx);o.start(t+i*.12);o.stop(t+i*.12+.25)}},
 full(){if(!live())return;const t=ac.currentTime;[76,72].forEach((m,i)=>celesta(mf(m),t+i*.12,.22,.4,sfx))},
 stow(n,w){if(!live())return;const t=ac.currentTime;for(let i=0;i<Math.min(6,n);i++)celesta(mf(79+PENTA[i%5]),t+i*.05,.16,.3,sfx);noiseHit(t,.12+w*.02,.18,'lowpass',600,1,sfx,180)},
 level(){if(!live())return;const t=ac.currentTime;[67,71,74,79,83,86,91].forEach((m,i)=>celesta(mf(m),t+i*.06,.28,1.2,sfx));pad([mf(55),mf(62),mf(71)],t,.2,1.8,sfx);for(let i=0;i<16;i++)bellNoise(t+i*.05,.12,.09,sfx);sweep(80,40,.6,.4,'sine',t)},
 deliver(n){if(!live())return;const t=ac.currentTime;for(let i=0;i<Math.min(16,4+n);i++)celesta(mf(84+PENTA[i%5]+(i>=5?12:0)),t+i*.04,.16,.3,sfx);pad([mf(67),mf(71),mf(74)],t,.14,1,sfx);for(let i=0;i<10;i++)bellNoise(t+i*.05,.1,.08,sfx)}
};
const min=Math.min;
global.HookAudio=Object.assign(S,{
 unlock:ensure,

 setMuted(m){muted=!!m;if(master)master.gain.value=muted?0:.85},
 playSong,stopSong,tick,
 setLayer(l){layer=l},setShaker(on){shaker=on?1:0},setDanger(d){danger=Math.max(0,Math.min(1,d))},setTempo(k){tempo=k}
});
Object.defineProperty(global.HookAudio,'muted',{get:()=>muted});
})(window);
