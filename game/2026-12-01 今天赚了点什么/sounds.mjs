import {createAudio} from './webaudio-kit.mjs';
// 陪伴声音：轻音乐 + 可选白噪音（街道 / 下雨 / 咖啡馆 / 键盘声），全部程序合成
export const AMBIENCES = [
  {id:'street', icon:'🌤', name:'街道'},
  {id:'rain', icon:'🌧', name:'下雨'},
  {id:'cafe', icon:'☕', name:'咖啡馆'},
  {id:'keys', icon:'⌨', name:'敲键盘'},
  {id:'none', icon:'🎵', name:'只听音乐'},
];
const AMB_KEY='wish-street-ambience-v1', MUSIC_KEY='wish-street-music-v1', TRACK_KEY='wish-street-track-v1';
const load=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
// 背景音乐：几首原创的小轻音乐，“跟着时段”会按早上/下午/下雨/下班自动换
export const TRACKS=[
  {id:'auto',icon:'🕰',name:'跟着时段'},
  {id:'wish',icon:'🌤',name:'愿望街'},
  {id:'lofi',icon:'🎧',name:'午后慢摇'},
  {id:'bossa',icon:'☕',name:'咖啡馆'},
  {id:'piano',icon:'🌧',name:'雨天钢琴'},
  {id:'musicbox',icon:'🌙',name:'傍晚八音盒'},
  {id:'off',icon:'🔇',name:'不放音乐'},
];
const N=n=>440*2**((n-69)/12);
export function streetAudio(){
  const a=createAudio({muteKey:'payday-parade-sound-v1',sfxVolume:.64,musicVolume:.04});
  let active=false, interval=null, step=0, amb=load(AMB_KEY,'street');
  let track=load(TRACK_KEY,load(MUSIC_KEY,'1')==='0'?'off':'auto'), mood='wish', playing=null;
  let bed=null, events=null;
  const ep=(f,dur,vol,at=0)=>{a.tone(f,dur,{vol,at});a.tone(f*1.003,dur*.8,{vol:vol*.5,at,type:'triangle'})};       // 电钢琴
  const piano=(f,vol,at=0)=>{a.tone(f,1.6,{vol,at});a.tone(f*2,.5,{vol:vol*.35,at});a.tone(f*3,.18,{vol:vol*.12,at})}; // 钢琴
  const tick=(vol,at=0)=>a.noise(.03,{type:'highpass',freq:7000,vol,at});
  const SONGS={
    wish:{ms:840,play(st){
      const notes=[392,493.88,587.33,0,440,523.25,659.25,0,392,493.88,0,587.33,349.23,440,523.25,0];
      const pads=[[261.63,329.63,392],[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66]];
      const f=notes[st%16];if(f)a.tone(f,1.5,{vol:.017});
      if(st%4===1)a.tone(st%8===1?130.81:174.61,2.2,{vol:.026});
      if(st%4===0)pads[(st>>2)%4].forEach((n,i)=>a.tone(n,3.3,{type:'triangle',vol:.007,at:i*.03}));
    }},
    lofi:{ms:380,play(st){ // Fmaj7 – Em7 – Dm7 – Cmaj7，慢慢晃
      const ch=[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]][(st>>3)%4],b=st%8;
      if(b===0){a.tone(N(ch[0]-12),1.6,{vol:.03});ch.forEach((n,i)=>ep(N(n),1.7,.008,i*.02))}
      if(b===5)ch.slice(1).forEach((n,i)=>ep(N(n+12),.9,.005,i*.015));
      if(b%2===1)tick(.01);if(b===4)a.noise(.06,{type:'lowpass',freq:300,vol:.03});
      const mel=[72,0,74,0,76,0,0,79, 76,0,74,0,0,72,0,0, 69,0,72,0,74,0,0,76, 74,0,72,0,0,0,0,0][st%32];if(mel)ep(N(mel),.9,.012);
    }},
    bossa:{ms:250,play(st){ // Dm7 – G7 – Cmaj7 – A7，轻轻的沙锤
      const ch=[[50,53,57,60],[43,53,59,62],[48,52,55,59],[45,55,61,64]][(st>>4)%4],b=st%16;
      if(b===0)a.tone(N(ch[0]-12),.6,{type:'triangle',vol:.032});if(b===8)a.tone(N(ch[0]-5),.6,{type:'triangle',vol:.028});
      if([3,6,10,13].includes(b))ch.slice(1).forEach((n,i)=>a.tone(N(n),.32,{vol:.009,at:i*.008}));
      tick(b%4===0?.012:.006);
      const mel=[0,0,0,76,0,0,74,0,72,0,0,0,74,0,0,0][b];if(mel&&(st>>4)%2===0)a.tone(N(mel+((st>>4)%4===2?-2:0)),.5,{vol:.012,type:'triangle'});
    }},
    piano:{ms:520,play(st){ // Am – F – C – G 分解和弦
      const ch=[[57,60,64],[53,57,60],[48,55,64],[55,59,62]][(st>>3)%4],b=st%8;
      if(b===0)piano(N(ch[0]-12),.022);
      const arp=[0,1,2,1,2,1,0,1][b];piano(N(ch[arp]+12),.012);
      if(b===6&&(st>>3)%2)piano(N(ch[2]+24),.008);
    }},
    musicbox:{ms:430,play(st){ // 八音盒：高音区短促的小旋律
      const mel=[84,0,79,81,84,0,86,0, 88,86,84,0,81,0,79,0, 81,0,84,79,77,0,76,0, 77,79,81,0,79,0,0,0][st%32];
      if(mel){a.tone(N(mel),.55,{type:'triangle',vol:.022});a.tone(N(mel)*2,.15,{vol:.006})}
      if(st%8===0)a.tone(N([60,57,53,55][(st>>3)%4]),1.8,{vol:.014});
    }},
  };
  const want=()=>track==='off'?null:track==='auto'?mood:track;
  function startMusic(){
    const id=want();if(!id){stopMusic();return}
    if(interval&&playing===id)return;
    stopMusic();playing=id;const song=SONGS[id];
    interval=setInterval(()=>{if(document.hidden||a.muted){stop();return}song.play(step++)},song.ms);
  }
  function stopMusic(){clearInterval(interval);interval=null;playing=null}
  function start(){
    active=true;if(a.muted||document.hidden)return;
    a.unlock();startMusic();startBed();
  }
  function stop(){stopMusic();stopBed()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(active)start()});
  // —— 持续环境声：一条循环噪声 + 随机小事件 ——
  function stopBed(){
    clearInterval(events);events=null;
    if(bed){const {g,ctx}=bed;g.gain.setTargetAtTime(0,ctx.currentTime,.25);const b=bed;setTimeout(()=>{try{b.src.stop()}catch{}},1200);bed=null}
  }
  function startBed(){
    if(bed||amb==='none'||a.muted)return;
    const r=a.raw();if(!r)return;
    const {ctx,master,noiseBuf}=r, src=ctx.createBufferSource(), f1=ctx.createBiquadFilter(), f2=ctx.createBiquadFilter(), g=ctx.createGain();
    src.buffer=noiseBuf;src.loop=true;
    const spec={street:['lowpass',520,'lowpass',900,.05],rain:['bandpass',2300,'lowpass',5200,.16],cafe:['lowpass',420,'peaking',300,.07],keys:['lowpass',260,'lowpass',400,.025]}[amb];
    f1.type=spec[0];f1.frequency.value=spec[1];f1.Q.value=.6;f2.type=spec[2];f2.frequency.value=spec[3];
    g.gain.value=0;g.gain.setTargetAtTime(spec[4],ctx.currentTime,.8);
    src.connect(f1).connect(f2).connect(g).connect(master);src.start();
    bed={src,g,ctx};
    let wait=1;
    events=setInterval(()=>{
      if(document.hidden||a.muted)return;
      if((wait-=.2)>0)return;
      if(amb==='street'){ // 鸟叫、远处自行车铃
        if(Math.random()<.85){const f=2600+Math.random()*1400,n=2+Math.floor(Math.random()*3);for(let i=0;i<n;i++)a.tone(f+(i%2)*300,.09,{vol:.025,at:i*.12,slide:f*1.25})}
        else a.tone(2217,.4,{vol:.012});
        wait=2+Math.random()*5;
      }else if(amb==='rain'){ // 屋檐滴水
        a.tone(1500+Math.random()*1600,.05,{vol:.03,slide:700});wait=.3+Math.random()*1.4;
      }else if(amb==='cafe'){ // 杯子轻碰、咖啡机嘶嘶、勺子
        const k=Math.random();
        if(k<.55){const f=1900+Math.random()*900;a.tone(f,.35,{vol:.022});a.tone(f*2.4,.12,{vol:.008})}
        else if(k<.8)a.noise(1.2,{type:'bandpass',freq:3200,to:1800,q:.6,vol:.035});
        else for(let i=0;i<3;i++)a.tone(2900+i*80,.06,{vol:.012,at:i*.11});
        wait=2+Math.random()*4;
      }else if(amb==='keys'){ // 一串键盘声，偶尔空格和鼠标
        const n=4+Math.floor(Math.random()*12);let t=0;
        for(let i=0;i<n;i++){a.noise(.022,{at:t,type:'bandpass',freq:2100+Math.random()*1300,q:1.4,vol:.05});a.tone(90+Math.random()*40,.03,{at:t,vol:.02});t+=.07+Math.random()*.1}
        if(Math.random()<.4)a.noise(.05,{at:t+.08,type:'lowpass',freq:900,vol:.08});
        if(Math.random()<.25)a.noise(.018,{at:t+.5,type:'bandpass',freq:3800,q:2,vol:.05});
        wait=t+.6+Math.random()*2.6;
      }
    },200);
  }
  function setAmbience(id){amb=id;keep(AMB_KEY,id);stopBed();if(active&&!a.muted&&!document.hidden)startBed()}
  function setTrack(id){track=id;keep(TRACK_KEY,id);step=0;stopMusic();if(active&&!a.muted&&!document.hidden)startMusic()}
  // 跟着时段：game 每次刷新告诉这里现在是什么时候
  function setMood(m){if(m===mood)return;mood=m;if(track==='auto'&&active&&!a.muted&&!document.hidden){step=0;startMusic()}}
  // 坐在工位上：隔一会儿敲一串键盘
  function typing(){if(!active||a.muted||document.hidden||amb==='keys')return;let t=0;const n=5+Math.floor(Math.random()*10);
    for(let i=0;i<n;i++){a.noise(.02,{at:t,type:'bandpass',freq:2100+Math.random()*1300,q:1.4,vol:.035});t+=.07+Math.random()*.09}
    if(Math.random()<.4)a.noise(.045,{at:t+.08,type:'lowpass',freq:900,vol:.05})}
  function ring(f,at=0,vol=.13){a.tone(f,.5,{vol,at});a.tone(f*2.67,.14,{at,vol:vol*.38})}
  function paper(at,bright){
    for(let i=0;i<9;i++) a.noise(.04+i%3*.016,{at:at+i*.048,vol:.13+(i%3)*.027,type:'bandpass',freq:bright?2300+i%4*410:1200+i%3*330,q:.8});
  }
  function play(id){
    if(id==='candy'){paper(.08,true);paper(.68,true);ring(1235,1.13,.07)}
    if(id==='donut'){for(let i=0;i<27;i++)a.noise(.035,{at:.19+i*.039,vol:.14,type:'bandpass',freq:1300+(i*739)%2600,q:1.2}); a.tone(160,.13,{at:1.32,vol:.09,slide:94})}
    if(id==='latte'){ring(1245,.08);ring(1610,.28,.09);a.noise(1.2,{at:.4,vol:.38,type:'bandpass',freq:1650,to:650,q:.7});a.noise(.78,{at:.64,vol:.19,type:'lowpass',freq:920,to:460});ring(1030,1.62,.1)}
    if(id==='ticket'){for(let i=0;i<16;i++)a.noise(.024,{at:.1+i*.043,vol:.16,type:'bandpass',freq:865+i%3*240});paper(.89,true);a.sfx.line()}
    if(id==='flowers'){paper(.1,false);paper(.6,false);[690,862,1033].forEach((n,i)=>ring(n,.9+i*.13,.055))}
    if(id==='lollipop'){paper(.05,true);for(let i=0;i<6;i++)a.tone(1400+i*120,.08,{vol:.03,at:.5+i*.12});ring(1568,1.35,.06)}
    if(id==='cotton'){for(let i=0;i<4;i++)a.noise(.45,{at:i*.38,type:'bandpass',freq:900,to:1800,q:.6,vol:.16});ring(1175,1.6,.06)}
    if(id==='bun'){for(let i=0;i<10;i++)a.noise(.03,{at:.15+i*.05+Math.random()*.03,type:'bandpass',freq:2400+Math.random()*1800,q:1.5,vol:.18});a.noise(.6,{at:.8,type:'lowpass',freq:700,vol:.06})}
    if(id==='cake'){a.tone(260,.18,{at:.62,vol:.12,slide:180});a.noise(.15,{at:.62,type:'lowpass',freq:600,vol:.12});ring(1319,.95,.07);ring(1760,1.1,.05)}
    if(id==='cocoa'){a.noise(.9,{at:.05,type:'bandpass',freq:1200,to:700,q:.7,vol:.12});[.3,.53,.76].forEach((t,i)=>{a.tone(420-i*40,.12,{at:t,vol:.1,slide:220});a.noise(.08,{at:t,type:'lowpass',freq:900,vol:.08})})}
    if(id==='milktea'){a.noise(.08,{at:.55,type:'bandpass',freq:1800,q:2,vol:.25});a.tone(520,.08,{at:.56,vol:.08,slide:260});a.noise(.7,{at:1.0,type:'bandpass',freq:500,to:1400,q:1.2,vol:.12})}
    if(id==='soda'){a.tone(900,.03,{at:.15,vol:.08});a.noise(.9,{at:.18,type:'highpass',freq:3500,to:6000,vol:.22});for(let i=0;i<14;i++)a.noise(.02,{at:.5+i*.07,freq:5000+Math.random()*3000,vol:.06})}
    if(id==='popcorn'){for(let i=0;i<22;i++)a.noise(.03,{at:.1+i*.05+Math.random()*.04,type:'bandpass',freq:1500+Math.random()*1500,q:1.2,vol:.2})}
    if(id==='sunflower'){paper(.1,false);[784,988,1175,1568].forEach((f,i)=>ring(f,.7+i*.12,.045))}
    if(id==='succulent'){for(let i=0;i<8;i++)a.noise(.06,{at:.1+i*.07,type:'lowpass',freq:800+i*60,vol:.1});[1047,1319].forEach((f,i)=>ring(f,1.0+i*.15,.05))}
  }
  function roll(){if(!active||a.muted||document.hidden)return;
    a.noise(.14,{type:'lowpass',freq:520,to:270,vol:.048});a.tone(130,.07,{vol:.025,slide:82})}
  return {start,play,roll,setAmbience,setTrack,setMood,typing,
    get ambience(){return amb},get track(){return track},
    bell:()=>{ring(1108);ring(1397,.12,.08)},tap:()=>a.sfx.tap(),
    // 进账：轻轻一声“叮”，像硬币落进存钱罐
    coin:()=>{if(!active)return;a.tone(1568,.32,{type:'triangle',vol:.05});a.tone(2093,.42,{type:'triangle',vol:.04,at:.07});a.noise(.04,{freq:6000,vol:.04})},
    // 时段提醒：三个柔和的音
    chime:()=>{[784,988,1319].forEach((f,i)=>ring(f,i*.16,.05))},
    // 下班：八音盒一样往上走
    offwork:()=>{[523,659,784,1047,988,1175,1319,1568].forEach((f,i)=>{a.tone(f,.6,{type:'triangle',vol:.06,at:i*.13});a.tone(f*2,.2,{vol:.015,at:i*.13})})},
    toggle(){stop();a.toggle();if(!a.muted&&active)start();return !a.muted},get muted(){return a.muted}};
}
