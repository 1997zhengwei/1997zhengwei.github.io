(function(){
const music=document.getElementById('bgm'),button=document.getElementById('sound');
let actx,master,noise,muted=false,enabled=false,paused=false;
try{muted=localStorage.getItem('rocketPanic1mute')==='1'}catch{}
function sync(){
 button.querySelector('use').setAttribute('href',muted?'#i-off':'#i-sound');
 button.setAttribute('aria-pressed',String(!muted));
 music.volume=.24;
 if(muted||paused||!enabled)music.pause();else music.play().catch(()=>{});
 if(master)master.gain.setTargetAtTime(muted||paused?0:.58,actx.currentTime,.02)
}
function init(context){
 actx=context;master=actx.createGain();master.gain.value=.58;
 const limiter=actx.createDynamicsCompressor();limiter.threshold.value=-7;limiter.ratio.value=15;limiter.knee.value=3;limiter.attack.value=.002;limiter.release.value=.112;
 master.connect(limiter);limiter.connect(actx.destination);
 noise=actx.createBuffer(1,Math.floor(actx.sampleRate*.5),actx.sampleRate);
 let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
}
function open(){
 enabled=true;
 if(!muted&&!actx&&window.AudioContext)init(new AudioContext());
 if(actx&&actx.state==='suspended')actx.resume().catch(()=>{});
 sync()
}
function fx(f,end,d,volume,type='sine',delay=0){
 const start=actx.currentTime+delay,g=actx.createGain(),src=type==='noise'?actx.createBufferSource():actx.createOscillator();
 let mod=src;
 if(type==='noise'){
  src.buffer=noise;mod=actx.createBiquadFilter();mod.type='bandpass';src.connect(mod)
 }else src.type=type;
 mod.frequency.setValueAtTime(f,start);mod.frequency.exponentialRampToValueAtTime(end,start+d);
 g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.004);g.gain.exponentialRampToValueAtTime(.0001,start+d);
 mod.connect(g);g.connect(master);src.start(start);src.stop(start+d+.01)
}
function play(id){
 if(!actx||muted||paused)return;
 switch(id){
 case 'bonus':fx(480,1800,.19,.23);fx(890,2500,.23,.22,'triangle',.08);break;
 case 'approach':fx(1430,280,.31,.22,'triangle');fx(440,765,.15,.22,'sine',.16);break;
 case 'dance':fx(330,5000,.47,.36,'noise');fx(135,54,.22,.38,'triangle');fx(660,1490,.24,.25,'sine',.08);break;
 case 'click':fx(510,940,.105,.34);break;
 case 'coin':fx(1260,1750,.08,.17);fx(2180,2360,.17,.14,'sine',.076);break;
 case 'fit':fx(192,70,.122,.25,'triangle');fx(770,1530,.18,.23,'sine',.095);fx(1880,2400,.22,.14,'sine',.211);break;
 case 'go':fx(410,800,.14,.39);fx(860,1120,.21,.29,'sine',.086);break;
 case 'tick':fx(800,730,.163,.22);fx(312,180,.063,.22,'triangle');break;
 case 'last':fx(1190,1240,.22,.27);break;

 case 'lock':fx(267,72,.12,.38,'triangle');fx(1210,905,.09,.24,'sine',.07);break;
 case 'swap':fx(420,1330,.145,.32);fx(780,395,.22,.26,'triangle',.04);break;
 case 'swoosh':fx(95,670,.44,.55,'noise');fx(86,175,.34,.33);break;
 case 'alarm':fx(411,255,.186,.21,'triangle');fx(411,255,.186,.21,'triangle',.19);break;
 case 'boost':
  for(let t=0;t<4;t++){fx(202+74*t,1580,.47,.74-t*.095,'noise',t*.176);fx(80+80*t,420+t*105,.44,.36-t*.066,'triangle',t*.18)}break;
 case 'splash':fx(940,155,.46,.75,'noise');fx(885,3425,.39,.42,'noise',.091);for(let t=0;t<5;t++)fx(340+t*57,811+t*90,.087,.23,'sine',.043*t+.038);break;
 case 'pop':fx(139,53,.23,.43);fx(3250,870,.4,.51,'noise');for(let t=0;t<4;t++)fx(3445,690,.129,.21,'noise',.17+t*.046);break;

 case 'wow':fx(830,935,.4,.26);fx(1245,1390,.58,.23,'sine',.125);break;
 case 'oops':fx(418,112,.48,.28,'triangle');break;
 case 'done':fx(230,55,.29,.56);fx(400,5000,.46,.49,'noise');fx(524,1050,.35,.29);fx(1318,1580,.6,.18,'sine',.19);break;
 }
}
button.onclick=()=>{muted=!muted;try{localStorage.setItem('rocketPanic1mute',muted?'1':'0')}catch{}open();play('click')};
sync();
window.PSound={play,open,pause(v){paused=v;sync()},init};
})()
