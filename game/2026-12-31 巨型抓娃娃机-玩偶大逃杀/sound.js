(function(){
const music=document.getElementById('bgm'),button=document.getElementById('sound');
let actx,master,noise,muted=false,enabled=false,paused=false;
try{muted=localStorage.getItem('arcadeMute')==='1'}catch{}
function sync(){
 button.querySelector('use').setAttribute('href',muted?'#i-off':'#i-sound');
 button.setAttribute('aria-pressed',String(!muted));
 music.volume=.29;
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
 case 'click':fx(510,940,.105,.34);break;
 case 'go':fx(410,800,.14,.39);fx(860,1120,.21,.29,'sine',.086);break;
 case 'tick':fx(800,730,.163,.22);fx(312,180,.063,.22,'triangle');break;
 case 'last':fx(1190,1240,.22,.27);break;

 case 'get':fx(440,905,.145,.37);fx(1049,1310,.214,.238,'sine',.075);break;
 case 'gold':fx(620,1270,.164,.31);fx(1310,1660,.28,.29,'sine',.087);fx(1880,2430,.32,.19,'sine',.179);break;
 case 'smash':fx(860,155,.27,.29,'sawtooth');fx(3800,874,.21,.34,'noise');fx(244,55,.17,.41,'triangle',.19);break;
 case 'hit':fx(320,85,.192,.4);fx(1165,207,.15,.549,'noise');fx(208,58,.167,.394,'triangle',.057);break;
 case 'tip':fx(674,123,.343,.367,'triangle');fx(1351,244,.252,.51,'noise',.151);break;
 case 'slip':fx(235,1795,.279,.196);fx(1480,196,.287,.328,'sine',.137);break;
 case 'dash':fx(310,835,.169,.29,'triangle');fx(288,2840,.227,.575,'noise');break;
 case 'splat':for(let i=0;i<5;i++)fx(522+i*50,136,.138,.226,'sine',.045*i);fx(3750,400,.32,.53,'noise');break;
 case 'warn':fx(352,268,.22,.184,'triangle');fx(426,333,.16,.191,'triangle',.104);break;
 case 'wow':fx(830,935,.4,.26);fx(1245,1390,.58,.23,'sine',.125);break;
 case 'oops':fx(418,112,.48,.28,'triangle');break;
 case 'done':fx(230,55,.29,.56);fx(400,5000,.46,.49,'noise');fx(524,1050,.35,.29);fx(1318,1580,.6,.18,'sine',.19);break;
 }
}
button.onclick=()=>{muted=!muted;try{localStorage.setItem('arcadeMute',muted?'1':'0')}catch{}open();play('click')};
sync();
window.PSound={play,open,pause(v){paused=v;sync()},init};
})()
