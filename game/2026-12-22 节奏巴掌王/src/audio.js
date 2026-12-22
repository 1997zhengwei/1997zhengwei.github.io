import bank from './weapons.json'
// 伴奏是离线渲染好的整轨；主旋律和巴掌声由玩家触发。每首歌的伴奏和音色条用到才解码，只留最近两首
export function createAudio(charts){
 let ac,out,lim,wp,wo,cur=null,chart=null,src=null,t0=0,rate=1,muted=false,live=[],weapon='glove';const songs=new Map()
 const raw=id=>Uint8Array.from(atob(document.getElementById('a-'+id).textContent),c=>c.charCodeAt(0)).buffer
 // 解码器补的空白各不相同：找到开头的定位脉冲再对齐
 const origin=b=>{const d=b.getChannelData(0),n=Math.floor(b.sampleRate*.22);let m=0,p=0;for(let i=0;i<n;i++)if(Math.abs(d[i])>m){m=Math.abs(d[i]);p=i}return p/b.sampleRate+.2}
 const dec=async id=>{const b=await ac.decodeAudioData(raw(id));return {b,o:origin(b)}}
 function ctx(){if(ac)return
  ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
  out=ac.createGain();lim=ac.createDynamicsCompressor();lim.threshold.value=-5;lim.ratio.value=12;lim.attack.value=.002;lim.release.value=.09
  out.connect(lim);lim.connect(ac.destination);out.gain.value=muted?0:1;wp=dec('weapons').then(x=>wo=x)}
 async function load(id){ctx();if(!songs.has(id)){songs.set(id,Promise.all([dec(id),dec(id+'-sprite')]));while(songs.size>2)songs.delete(songs.keys().next().value)}const[r]=await Promise.all([songs.get(id),wp]);return r}
 function play(b,o,q,gain,at,r){if(!ac||ac.state!=='running'||!q)return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=gain;s.playbackRate.value=r;s.connect(g);g.connect(out);s.start(Math.max(ac.currentTime,at),o+q[0],q[1]);live.push(s);s.onended=()=>{live=live.filter(x=>x!==s)}}
 const shot=(n,g=1,at=0,r=1)=>cur&&play(cur[1].b,cur[1].o,chart.sprite[n],g,at,r*rate)
 const slap=(i,g=1,at=0,r=1)=>wo&&play(wo.b,wo.o,bank[i==='big'||i==='coin'?i:weapon+i%4],g,at,r)
 const cls=d=>d<=1?1:d<=3?2:9
 return {ctx,load,shot,slap,has:id=>songs.has(id),
  get ctxObj(){return ac},origins:()=>cur&&[cur[0].o,cur[1].o,wo.o],
  setWeapon(w){weapon=w},
  resume(){return ac&&ac.state!=='running'?ac.resume():0},suspend(){return ac&&ac.suspend()},
  async start(id,r){const c=await load(id);this.stop();cur=c;chart=charts[id];rate=r;src=ac.createBufferSource();src.buffer=cur[0].b;src.playbackRate.value=r;src.connect(out);t0=ac.currentTime+.15;src.start(t0,cur[0].o)},
  stop(){if(src){try{src.stop()}catch{}src=null}live.forEach(s=>{try{s.stop()}catch{}});live=[]},
  fade(){if(src){const s=src;src=null;const g=ac.createGain();s.disconnect();s.connect(g);g.connect(out);g.gain.setTargetAtTime(0,ac.currentTime,.12);s.playbackRate.setTargetAtTime(.3,ac.currentTime,.25);s.stop(ac.currentTime+.9)}},
  time(){if(!ac)return 0;return ac.currentTime-t0-Math.min(.25,ac.outputLatency||ac.baseLatency||0)},
  // 一巴掌：武器声 + 这一段旋律（第一个音立刻响，后面的落在原拍上）
  hit(n,perfect,S16,at=0){
   slap(n.big?'big':n.s+n.k,n.big?.75:perfect?.58:.42,at,n.big?1:.94+.12*Math.random());if(n.big){slap(0,.4,at);shot('ouch',.45,(at||(ac?ac.currentTime:0))+.12)}
   if(!chart)return;const l=chart.lead*(perfect?1:.8);n.n.forEach(([a,m,d],i)=>shot(`L${m}_${cls(d)}`,l,i?t0+n.t+a*S16:at))
  },
  mash(i,key){slap(i,.5,0,1+Math.min(.5,i*.02));if(chart)shot(`L${chart.scale[Math.min(10,Math.floor(i*.6))]+key}_1`,chart.lead*.75)},
  sched(n){return t0+n.t},
  mute(v){muted=v;if(out)out.gain.value=v?0:1}
 }
}
