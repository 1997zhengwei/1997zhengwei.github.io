// 圣诞软糖礼盒 v2 · 音频：八音盒颂歌 BGM / 合成旋律（Jingle Bells 一音一合）/ 雪橇铃 / Ho ho ho
// 全部 WebAudio 现场合成，无任何外部音频文件。曲目均为公有领域。
(function(global){
'use strict';
let ac=null,master=null,bgm=null,sfx=null,noise=null,muted=false;
const mf=m=>440*Math.pow(2,(m-69)/12);

function ensure(){
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return false;
 if(!ac){
  ac=new AC();
  master=ac.createGain();master.gain.value=muted?0:.8;master.connect(ac.destination);
  bgm=ac.createGain();bgm.gain.value=.13;bgm.connect(master);
  sfx=ac.createGain();sfx.gain.value=.9;sfx.connect(master);
  const n=Math.floor(ac.sampleRate*.8);noise=ac.createBuffer(1,n,ac.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 if(wantSong>=0&&!running)setTimeout(()=>playSong(wantSong),0);
 return true;
}
function live(){if(!ac||muted)return false;if(ac.state==='suspended')ac.resume().catch(()=>{});return true}

// 八音盒 / 钢片琴音色：基音 + 泛音快速衰减
function celesta(f,t,vol,dur,bus){
 const o1=ac.createOscillator(),o2=ac.createOscillator(),o3=ac.createOscillator(),g=ac.createGain(),g2=ac.createGain(),g3=ac.createGain();
 o1.type='sine';o2.type='sine';o3.type='triangle';
 o1.frequency.value=f;o2.frequency.value=f*2.005;o3.frequency.value=f*4.02;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 g2.gain.setValueAtTime(.45,t);g2.gain.exponentialRampToValueAtTime(.01,t+dur*.35);
 g3.gain.setValueAtTime(.18,t);g3.gain.exponentialRampToValueAtTime(.005,t+dur*.15);
 o1.connect(g);o2.connect(g2);g2.connect(g);o3.connect(g3);g3.connect(g);g.connect(bus);
 o1.start(t);o2.start(t);o3.start(t);o1.stop(t+dur+.05);o2.stop(t+dur+.05);o3.stop(t+dur+.05);
}
function bellNoise(t,vol,dur,bus,freq){
 const s=ac.createBufferSource(),bp=ac.createBiquadFilter(),g=ac.createGain();
 s.buffer=noise;bp.type='bandpass';bp.frequency.value=freq||(6500+Math.random()*1500);bp.Q.value=6;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(bp);bp.connect(g);g.connect(bus);s.start(t,Math.random()*.5);s.stop(t+dur+.02);
}
function sweep(f0,f1,dur,vol,type,t){
 t=t||ac.currentTime;
 const o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';
 o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(sfx);o.start(t);o.stop(t+dur+.03);
}

/* ---------- 曲谱（MIDI, 拍） ---------- */
const JB=[[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2],
 [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]];
const JB_BASS=[48,48,48,48,53,48,50,55,48,48,48,48,53,48,55,48];
const DECK=[[67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5],[60,1],[59,1],[60,2],
 [67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5],[60,1],[59,1],[60,2],
 [62,1.5],[64,.5],[65,1],[62,1],[64,1.5],[65,.5],[67,1],[62,1],[64,.5],[66,.5],[67,1],[69,.5],[71,.5],[72,1],[71,1],[69,1],[67,2],
 [67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[69,.5],[69,.5],[69,.5],[69,.5],[67,1.5],[65,.5],[64,1],[62,1],[60,2]];
const DECK_BASS=[48,48,55,48,48,48,55,48,55,48,50,55,48,48,53,48];
const WISH=[[67,1],[72,1],[72,.5],[74,.5],[72,.5],[71,.5],[69,1],[69,1],[69,1],[74,1],[74,.5],[76,.5],[74,.5],[72,.5],[71,1],[67,1],[67,1],[76,1],[76,.5],[77,.5],[76,.5],[74,.5],[72,1],[69,1],[67,.5],[67,.5],[69,1],[74,1],[71,1],[72,3]];
const WISH_BASS=[48,48,53,50,55,52,57,53,55,48];
const SONGS=[{n:JB,b:JB_BASS,bpm:132,bar:4,up:12},{n:DECK,b:DECK_BASS,bpm:120,bar:4,up:12},{n:WISH,b:WISH_BASS,bpm:126,bar:3,up:7},{n:JB,b:JB_BASS,bpm:150,bar:4,up:12}];
// 合成旋律：只取 Jingle Bells 的音高序列
const MELODY=JB.map(x=>x[0]);

/* ---------- BGM 调度 ---------- */
let song=null,songIdx=-1,nextT=0,noteI=0,beatT0=0,running=false,shaker=false,fever=false,beatClock=0;
let wantSong=-1;
function playSong(i){
 wantSong=i;
 if(!ac)return;
 if(songIdx===i&&running)return;
 songIdx=i;song=SONGS[i];noteI=0;nextT=ac.currentTime+.15;beatT0=nextT;running=true;
}
function stopSong(){running=false;songIdx=-1}
function tick(dt){
 beatClock+=dt*(song?song.bpm/60:2);
 if(!ac||!running||!song||document.hidden)return;
 const spb=60/song.bpm;
 if(nextT<ac.currentTime-.5){nextT=ac.currentTime+.05}
 while(nextT<ac.currentTime+.25){
  const [m,beats]=song.n[noteI%song.n.length];
  if(!muted){
   celesta(mf(m+song.up),nextT,.5,Math.max(.5,beats*spb*1.4),bgm);
   // 每小节首拍放一个低音
   let acc=0;for(let k=0;k<noteI%song.n.length;k++)acc+=song.n[k][1];
   if(Math.abs(acc%song.bar)<.01){const bar=Math.floor(acc/song.bar)%song.b.length;celesta(mf(song.b[bar]),nextT,.42,spb*song.bar,bgm);celesta(mf(song.b[bar]+7),nextT+spb,.22,spb*1.5,bgm)}
   if(shaker&&fever){for(let b=0;b<beats;b++){celesta(mf(b%2?55:48),nextT+b*spb,.23,.18,bgm);bellNoise(nextT+(b+.25)*spb,.1,.06,bgm)}}
   if(shaker){for(let b=0;b<beats;b+=.5){bellNoise(nextT+b*spb,b%1===0?.12:.06,.06,bgm)}}
  }
  nextT+=beats*spb;noteI++;
 }
}
function beat(){
 if(ac&&running&&song){return Math.max(0,(ac.currentTime-beatT0)*song.bpm/60)}
 return beatClock;
}

/* ---------- 合成旋律 ---------- */
let melI=0;
function resetMelody(){melI=0}
function melodyNote(chord){
 if(!live())return;
 const t=ac.currentTime,m=MELODY[melI%MELODY.length]+12;melI++;
 celesta(mf(m),t,.42,1.1,sfx);
 if(chord){celesta(mf(m+4),t+.01,.2,1.2,sfx);celesta(mf(m+7),t+.02,.2,1.2,sfx);celesta(mf(m-12),t,.18,1.2,sfx);bellNoise(t,.12,.25,sfx)}
}

/* ---------- 音效 ---------- */
const S={
 split(){if(!live())return;sweep(360,700,.09,.2);bellNoise(ac.currentTime+.01,.08,.06,sfx)},
 merge(){if(!live())return;sweep(260,620,.08,.22);melodyNote(false)},
 eat(){if(!live())return;sweep(300,720,.07,.2);melodyNote(false)},
 loss(){if(!live())return;sweep(520,300,.14,.16,'triangle')},
 absorb(){if(!live())return;celesta(mf(88),ac.currentTime,.12,.2,sfx)},
 bonk(){if(!live())return;const t=ac.currentTime;sweep(190,80,.2,.34,'sine',t);const s=ac.createBufferSource(),lp=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;lp.type='lowpass';lp.frequency.value=500;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);s.connect(lp);lp.connect(g);g.connect(sfx);s.start(t);s.stop(t+.14)},
 gem(){if(!live())return;const t=ac.currentTime;celesta(mf(96),t,.16,.25,sfx);celesta(mf(100),t+.05,.13,.3,sfx)},
 gate(good){if(!live())return;const t=ac.currentTime;if(good){[72,76,79,84].forEach((m,i)=>celesta(mf(m),t+i*.05,.2,.5,sfx));bellNoise(t+.05,.12,.15,sfx)}else{sweep(400,200,.25,.2,'triangle')}},
 jump(){if(!live())return;sweep(220,900,.25,.24);bellNoise(ac.currentTime+.08,.1,.1,sfx)},
 land(){if(!live())return;sweep(140,70,.1,.18)},
 wall(i){if(!live())return;const t=ac.currentTime;const s=ac.createBufferSource(),hp=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;hp.type='highpass';hp.frequency.value=2500+i*200;g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);s.connect(hp);hp.connect(g);g.connect(sfx);s.start(t);s.stop(t+.27);melodyNote(true)},
 stop(){if(!live())return;sweep(300,150,.3,.22,'triangle')},
 hoho(){
  if(!live())return;
  const t0=ac.currentTime+.05;
  for(let k=0;k<3;k++){
   const t=t0+k*.26,o=ac.createOscillator(),f1=ac.createBiquadFilter(),f2=ac.createBiquadFilter(),g=ac.createGain(),mix=ac.createGain();
   o.type='sawtooth';o.frequency.setValueAtTime(k===2?120:132,t);o.frequency.exponentialRampToValueAtTime(k===2?84:100,t+.2);
   f1.type='bandpass';f1.frequency.value=480;f1.Q.value=5;f2.type='bandpass';f2.frequency.value=880;f2.Q.value=7;
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.9,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.21);
   o.connect(f1);o.connect(f2);f1.connect(mix);f2.connect(mix);mix.gain.value=.6;mix.connect(g);g.connect(sfx);
   // 气声
   const s=ac.createBufferSource(),bp=ac.createBiquadFilter(),gn=ac.createGain();s.buffer=noise;bp.type='bandpass';bp.frequency.value=1200;bp.Q.value=1;gn.gain.setValueAtTime(.12,t);gn.gain.exponentialRampToValueAtTime(.001,t+.08);s.connect(bp);bp.connect(gn);gn.connect(sfx);s.start(t);s.stop(t+.1);
   o.start(t);o.stop(t+.25);
  }
 },
 sleighBells(){
  if(!live())return;
  const t=ac.currentTime;
  for(let i=0;i<16;i++){bellNoise(t+i*.06+Math.random()*.02,.16*(1-i/20),.09,sfx);if(i%3===0)celesta(mf(96+(i%5)),t+i*.06,.06,.2,sfx)}
 },
 star(i){if(!live())return;const t=ac.currentTime;[0,4,7,12].forEach((d,k)=>celesta(mf(72+i*2+d),t+k*.04,.18,.8,sfx))},
 win(){if(!live())return;const t=ac.currentTime;[72,76,79,84,88].forEach((m,i)=>celesta(mf(m),t+i*.08,.24,.9,sfx));for(let i=0;i<6;i++)bellNoise(t+i*.08,.12,.1,sfx)},
 fail(){if(!live())return;const t=ac.currentTime;[67,64,60].forEach((m,i)=>celesta(mf(m),t+i*.16,.2,.8,sfx))},
 door(){if(!live())return;const t=ac.currentTime;sweep(180,320,.25,.08,'triangle',t);[79,83,86,91].forEach((m,i)=>celesta(mf(m),t+.15+i*.06,.16,.7,sfx))},
 buy(){if(!live())return;const t=ac.currentTime;[84,88,91].forEach((m,i)=>celesta(mf(m),t+i*.05,.2,.4,sfx));bellNoise(t,.1,.12,sfx)},
 tap(){if(!live())return;celesta(mf(84),ac.currentTime,.1,.15,sfx)},
 nope(){if(!live())return;sweep(300,220,.12,.15,'triangle')}
};

global.XG_AUDIO=Object.assign(S,{
 unlock:ensure,
 get muted(){return muted},
 setMuted(m){muted=!!m;if(master)master.gain.value=muted?0:.8},
 playSong,stopSong,tick,beat,resetMelody,
 setShaker(on){shaker=!!on;if(!shaker)fever=false},
 setFever(on){fever=on},
 combo(n){if(!live())return;const m=[76,79,83,86,91][n-1];celesta(mf(m),ac.currentTime+.08,.19,.42,sfx);if(n===5)[95,98,103].forEach((a,i)=>celesta(mf(a),ac.currentTime+.15+i*.072,.18,.52,sfx))}
});
})(window);
