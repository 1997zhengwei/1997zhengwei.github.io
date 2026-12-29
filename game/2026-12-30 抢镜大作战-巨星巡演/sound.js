(function(){
const music=document.getElementById('bgm'),button=document.getElementById('sound');
let actx,master,noise,muted=false,enabled=false,paused=false;
try{muted=localStorage.getItem('tour02mute')==='1'}catch{}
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
 case 'pick':fx(610,1650,.16,.24);fx(1700,2150,.17,.16,'sine',.085);break;
 case 'level':fx(375,902,.27,.22,'triangle');fx(791,1745,.32,.195,'sine',.12);fx(1478,2415,.36,.15,'sine',.22);break;
 case 'pop':fx(730,193,.19,.31);fx(2025,649,.154,.21,'noise');break;
 case 'combo':fx(1060,1503,.29,.24);fx(1587,2048,.19,.21,'sine',.111);break;
 case 'click':fx(510,940,.105,.34);break;
 case 'go':fx(410,800,.14,.39);fx(860,1120,.21,.29,'sine',.086);break;
 case 'tick':fx(800,730,.163,.22);fx(312,180,.063,.22,'triangle');break;
 case 'last':fx(1190,1240,.22,.27);break;
 case 'jump':fx(262,910,.3,.36,'triangle');fx(465,1660,.2,.15);break;
 case 'land':fx(149,61,.13,.3);fx(812,182,.1,.2,'noise');break;
 case 'hit':fx(185,42,.29,.61);fx(2370,205,.23,.51,'noise');fx(950,140,.19,.25,'triangle');break;
 case 'dash':fx(446,2800,.23,.65,'noise');fx(412,74,.193,.22,'triangle');break;
 case 'shutter':
  for(let delay of [0,.092]){fx(6100,960,.13,.91,'noise',delay);fx(510,109,.081,.38,'triangle',delay);fx(170,85,.08,.31,'sine',delay)}
  fx(1600,4300,.3,.33,'noise',.178);break;
 case 'wow':fx(830,935,.4,.26);fx(1245,1390,.58,.23,'sine',.125);break;
 case 'oops':fx(418,112,.48,.28,'triangle');break;
 case 'done':fx(230,55,.29,.56);fx(400,5000,.46,.49,'noise');fx(524,1050,.35,.29);fx(1318,1580,.6,.18,'sine',.19);break;
 }
}
button.onclick=()=>{muted=!muted;try{localStorage.setItem('tour02mute',muted?'1':'0')}catch{}open();play('click')};
sync();
window.PSound={play,open,pause(v){paused=v;sync()},init};
})()
