(function(){
const music=document.getElementById('bgm'),button=document.getElementById('sound');
let actx,master,noise,muted=false,enabled=false,paused=false;
try{muted=localStorage.getItem('balloonBrawl1mute')==='1'}catch{}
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

 case 'lift':fx(329,780,.175,.22);fx(1350,3500,.27,.12,'noise');break;
 case 'dive':fx(1800,140,.274,.75,'noise');fx(770,109,.216,.29,'triangle');break;
 case 'pop':fx(586,51,.112,.92);fx(4365,480,.142,.83,'noise');fx(1620,348,.096,.33,'triangle');break;
 case 'bounce':fx(342,1315,.20,.37);fx(1880,1230,.23,.23,'sine',.095);break;
 case 'ouch':fx(280,91,.28,.43,'triangle');fx(166,69,.19,.64);break;
 case 'fall':fx(1470,116,.76,.38);fx(1880,542,.48,.26,'noise',.08);break;
 case 'prize':fx(704,1575,.337,.236);fx(1980,2090,.35,.16,'sine',.155);break;
 case 'gain':fx(520,980,.3,.39);fx(1284,1594,.24,.22,'sine',.12);fx(1940,2380,.31,.18,'sine',.199);break;
 case 'puff':fx(220,51,.23,.35);fx(1300,110,.28,.37,'noise');break;
 case 'hide':fx(230,450,.31,.54,'noise');fx(345,120,.196,.21);break;
 case 'aim':fx(945,1235,.12,.172);break;
 case 'wow':fx(830,935,.4,.26);fx(1245,1390,.58,.23,'sine',.125);break;
 case 'oops':fx(418,112,.48,.28,'triangle');break;
 case 'done':fx(230,55,.29,.56);fx(400,5000,.46,.49,'noise');fx(524,1050,.35,.29);fx(1318,1580,.6,.18,'sine',.19);break;
 }
}
button.onclick=()=>{muted=!muted;try{localStorage.setItem('balloonBrawl1mute',muted?'1':'0')}catch{}open();play('click')};
sync();
window.PSound={play,open,pause(v){paused=v;sync()},init};
})()
