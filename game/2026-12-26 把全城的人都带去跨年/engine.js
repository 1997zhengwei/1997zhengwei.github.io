'use strict';
const cfg={"id": "party-city", "name": "把全城的人都带去跨年", "en": "Midnight Parade", "desc": "拖动音响车，带路人加入队伍，吞并小派对，避开大队伍。倒计时结束前赶回中央舞台！", "ad": "Grow a dancing crowd, steal the smaller parades and race back to the plaza before midnight.", "ups": ["音响范围", "队伍速度", "初始舞团"], "bpm": 132, "root": 220, "notes": [0, 12, 7, -1, 10, 12, 15, 7, 0, -1, 7, 12, 10, 7, 15, -1], "voice": "triangle"};
'use strict';
const cv=document.querySelector('#ui'),c=cv.getContext('2d'),W=400,{min,max,round,ceil,floor,abs,hypot,cos,sin,PI,sqrt,atan2}=Math,T=PI*2,R=Math.random;
let H=760,time=0,dt=0,age=0,down=false,px=0,py=0,sx=0,sy=0,mode='play',result=null,hits=[],fx=[],msg='',mt=0,confetti=[],cache={},AC,vol,beat=0,stepNo=0,shake=0;
const clamp=(v,a,b)=>max(a,min(b,v)),pick=a=>a[floor(R()*a.length)],dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
function rng(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
const gold='#ffdc78',cream='#fff6da',navy='#110e33',pink='#ff5290',aqua='#51ffe9',inks=[gold,pink,aqua,'#9dbdff','#ff895c','#c799ff'];
let save={lv:0,best:0,cash:0,up:[0,0,0],mute:false};
try{Object.assign(save,JSON.parse(localStorage.getItem(cfg.id)))}catch{}
function store(){try{localStorage.setItem(cfg.id,JSON.stringify(save))}catch{}}
function grad(x,y,X,Y,...cols){let g=c.createLinearGradient(x,y,X,Y);cols.forEach((a,i)=>g.addColorStop(i/(cols.length-1),a));return g}
const vert=(y,h,...s)=>grad(0,y,0,y+h,...s);
function fill(f,s,w=1){if(f){c.fillStyle=f;c.fill()}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}}
function rect(x,y,w,h,r,f,s,b){c.beginPath();c.roundRect(x,y,w,h,r);fill(f,s,b)}
function oval(x,y,w,h,f,s,b){c.beginPath();c.ellipse(x,y,max(.001,w),max(.001,h),0,0,T);fill(f,s,b)}
function dot(x,y,r,...a){oval(x,y,r,r,...a)}
function line(a,f,w=1){c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);fill(null,f,w)}
function poly(a,f,s,w){c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();fill(f,s,w)}
function glow(x,y,r,f,k=1){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,f);g.addColorStop(1,f.slice(0,7)+'00');c.save();c.globalAlpha*=k;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()}
function local(x,y,ang=0,scale=1){c.save();c.translate(x,y);c.rotate(ang);c.scale(scale,scale)}
function end(){c.restore()}
function star(x,y,r,f=cream,n=4,a=0){let v=[];for(let i=0;i<2*n;i++){let b=i*PI/n+a-PI/2,l=i%2?r*(n===4?.28:.52):r;v.push(x+l*cos(b),y+l*sin(b))}poly(v,f)}
function txt(t,x,y,size=15,f=cream,w=900,align='center',stroke=0,limit=390){c.font=w+' '+size+'px "Microsoft YaHei","PingFang SC",Arial,sans-serif';c.textAlign=align;c.textBaseline='middle';if(stroke){c.strokeStyle=navy;c.lineWidth=stroke;c.strokeText(t,x,y,limit)}c.fillStyle=f;c.fillText(t,x,y,limit)}
function pill(t,x,y,w,col=gold,size=14){rect(x-w/2,y-15,w,30,15,'#100d30eb',col+'99');txt(t,x,y,size,col,850,'center',0,w-12)}
function hot(x,y,w,h,fn){hits.push({x,y,w,h,fn})}
function btn(t,x,y,w,h,fn,col=gold,size=17){
 let a=x-w/2,b=y-h/2;
 rect(a,b+4,w,h,15,'#100922cb');rect(a,b,w,h,15,vert(b,h,col,shade(col,.74)),cream,1.4);
 rect(a+6,b+3,w-12,h*.39,12,'#ffffff42');txt(t,x,y+.8,size,navy,950,'center',0,w-10);hot(a,b,w,h,fn)
}
const shade=(hex,m)=>'#'+hex.slice(1,7).match(/../g).map(h=>clamp(round(parseInt(h,16)*m),0,255).toString(16).padStart(2,'0')).join('');
function tip(t,s=1.55){msg=t;mt=s}
function spark(x,y,f=gold,n=14,p=100){if(confetti.length>80)confetti.splice(0,confetti.length-80);for(let i=0;i<n;i++){let a=T*R(),v=p*(.2+R());confetti.push({x,y,f,i,u:v*cos(a),v:v*sin(a)-45,t:0,l:.28+R()*.5})}}
function pop(t,x,y,col=gold,size=19){if(size===19&&fx.some(p=>p.size>19&&p.a<.5))return;fx.push({t,x,y,col,size,a:0})}
function unlock(){if(!AC){try{AC=new AudioContext();vol=AC.createGain();vol.connect(AC.destination);vol.gain.value=save.mute?0:.48}catch{}}if(AC?.state==='suspended')AC.resume()}
function tone(h=640,len=.14,type='sine',v=.16,to=h,delay=0){
 if(!AC||save.mute||AC.state!=='running')return;
 let o=AC.createOscillator(),g=AC.createGain(),a=AC.currentTime+delay;
 o.type=type;o.frequency.setValueAtTime(h,a);o.frequency.exponentialRampToValueAtTime(to,a+len);
 g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(v,a+.009);g.gain.exponentialRampToValueAtTime(.0001,a+len);
 o.connect(g);g.connect(vol);o.start(a);o.stop(a+len+.03)
}
function bell(i=0,k=1){let f=392*2**((floor(i/7)*12+[0,2,4,7,9,11,12][i%7])/12);tone(f,.4,'sine',.23*k);tone(f*2.01,.17,'triangle',.08*k)}
function boom(){tone(136,.42,'sine',.45,30);tone(83,.23,'sawtooth',.094,23)}
// Keep the backing track on a separate bus. Document hide and restarts
// must not leave an old source playing underneath a new round.
let backing=null,track=null,bus=null,loadingBeat=false,trackPos=0,startAt=0;
let finaleTrack=null,finaleSource=null,finaleGain=null,finaleLoading=false,finaleDone=false;
function loadFinale(){
 if(!AC||finaleLoading||finaleTrack)return;
 finaleLoading=true;
 AC.decodeAudioData(Uint8Array.from(atob(finaleData),c=>c.charCodeAt(0)).buffer)
 .then(b=>{finaleTrack=b;syncMusic()})
 .catch(()=>{finaleLoading=false;tip('胜利音乐未能加载')})
}
function fade(node,gain,seconds){
 let now=AC.currentTime;
 gain.gain.cancelScheduledValues(now);
 gain.gain.setValueAtTime(gain.gain.value,now);
 gain.gain.linearRampToValueAtTime(0,now+seconds);
 node.stop(now+seconds+.002)
}
function endFinale(){
 if(finaleSource){fade(finaleSource,finaleGain,.065);finaleSource=null}
}
function effectsVolume(v){
 if(!vol)return;
 let now=AC.currentTime;
 vol.gain.cancelScheduledValues(now);
 vol.gain.setTargetAtTime(save.mute?0:v,now,.012)
}
function enterFinale(){
 stopMusic(true,.19);effectsVolume(0);finaleDone=false;
 // The first quarter second of the fireworks is reserved for fading the dance track.
}
function playFinale(){
 if(finaleDone||finaleSource||celebrate<.25)return;
 if(!finaleTrack){loadFinale();return}
 let position=celebrate-.25;
 if(position>=finaleTrack.duration){finaleDone=true;return}
 let node=finaleSource=AC.createBufferSource();
 node.buffer=finaleTrack;
 finaleGain=AC.createGain();
 finaleGain.gain.value=0;finaleGain.gain.setTargetAtTime(.56,AC.currentTime,.007);
 node.connect(finaleGain);finaleGain.connect(AC.destination);
 node.onended=()=>{if(node===finaleSource){finaleSource=null;finaleDone=true}};
 node.start(0,position)
}
function prepare(){
 if(!AC||track||loadingBeat)return;
 loadingBeat=true;
 let bytes=Uint8Array.from(atob(danceData),c=>c.charCodeAt(0));
 AC.decodeAudioData(bytes.buffer).then(b=>{track=b;syncMusic()}).catch(()=>{loadingBeat=false;tip('音乐加载失败，请重新打开游戏')})
}
function stopMusic(reset=false,fadeTime=.065){
 if(backing){
  trackPos=(trackPos+AC.currentTime-startAt)%track.duration;
  fade(backing,bus,fadeTime);backing=null
 }
 if(reset)trackPos=0
}
function syncMusic(){
 if(!AC)return;
 if(mode!=='play'||save.mute||!started||document.hidden){stopMusic(!started||mode==='over');endFinale();return}
 if(celebrate){playFinale();return}
 if(!finaleTrack&&!finaleLoading)loadFinale();
 if(!track){prepare();return}
 if(backing)return;
 backing=AC.createBufferSource();backing.buffer=track;backing.loop=true;
 bus=AC.createGain();bus.gain.value=0;bus.gain.setTargetAtTime(.47,AC.currentTime,.032);
 backing.connect(bus);bus.connect(AC.destination);startAt=AC.currentTime;backing.start(0,trackPos)
}
function music(){
 syncMusic();
 if(started&&!celebrate)beat=(backing?trackPos+AC.currentTime-startAt:elapsed)*2.2%1
}
function finish(title,detail,gain,score,won=true,next=save.lv){
 if(mode!=='play')return;mode='over';down=false;mt=0;gain=round(max(0,gain));save.cash+=gain;let record=score>save.best;save.best=max(score,save.best);save.lv=next;store();
 stopMusic(true);endFinale();effectsVolume(.48);result={title,detail,gain,score,won,record,age:0};if(!won)tone(330,.5,'triangle',.2,85)
}
function restart(){stopMusic(true);endFinale();effectsVolume(.48);mode='play';result=null;down=false;finger=-1;age=mt=beat=stepNo=0;fx=[];confetti=[];shake=0;init()}
function panel(){
 if(mode==='levels'){levelsPanel();return}
 let y=H*.52;
 if(mode==='over'&&result.age<.62)return;
 rect(0,0,400,H,0,'#050621ac');
 let shop=mode==='shop',pause=mode==='pause',h=shop?335:pause?228:result.won?424:313;
 let b=y-h/2;
 rect(24,b,352,h,26,vert(b,h,'#692751','#2b1744','#160e2b'),gold,2);
 rect(29,b+5,342,h-10,22,null,'#ffffff25');
 for(let x of [50,350])star(x,b+33,9+sin(time*4)*2,gold);
 txt(shop?'升级工坊':pause?'稍作休息':result.title,200,b+35,25,gold,950,'center',0,270);
 if(shop){
  txt('可用金币  '+save.cash,200,b+72,16);
  cfg.ups.forEach((name,i)=>{let n=save.up[i],price=(i+2)*10+n*20;
   txt(name,50,b+111+i*58,16,cream,900,'left');txt('◆'.repeat(n)+'◇'.repeat(5-n),50,b+132+i*58,12,gold,800,'left');
   btn(n>=5?'已满级':price+' 金币',283,b+121+i*58,124,41,()=>{if(n>=5)return;if(save.cash<price){tip('再赚 '+(price-save.cash)+' 金币');return}save.cash-=price;save.up[i]++;store();bell(n+1);spark(280,b+120+i*58)},save.cash>=price?aqua:'#a8a3be',15)
  });btn('返回结算',200,b+288,260,48,()=>mode='over');return
 }
 if(pause){btn('继续',200,b+99,268,49,()=>{mode='play';if(typeof resumeGame==='function')resumeGame()});btn('重新开始',200,b+163,268,45,restart,aqua);return}
 if(result.won){
  let r=result.earned;
  txt(result.detail,200,b+69,15,cream);
  txt(result.score+' 人',200,b+107,35,aqua);
  txt(result.record?'新纪录！':'最高 '+save.best+' 人',200,b+136,13,gold);
  rect(47,b+156,306,119,15,'#170d30ca','#ffcc7244',1);
  txt('通关奖励',64,b+179,16,cream,900,'left');
  txt('+'+r.base,335,b+179,19,gold,950,'right');
  txt('人数奖金',64,b+210,16,cream,900,'left');
  txt('超出 '+r.extra+' 人',156,b+211,13,aqua,800,'left',0,110);
  txt('+'+r.bonus,335,b+210,19,gold,950,'right');
  line([64,b+227,335,b+227],'#ffcc7255');
  txt('本局合计',64,b+250,16,cream,900,'left');
  txt('+'+r.total+' 金币',335,b+250,21,gold,950,'right');
  txt('每超 '+BONUS_STEP+' 人 +1 币  ·  距下一枚还差 '+r.remaining+' 人',200,b+295,14,cream,800,'center',0,313);
  btn('升级工坊   ·   '+save.cash+' 金币',200,b+335,274,40,()=>mode='shop',aqua,15);
  btn('第 '+(save.lv+1)+' 关  ·  '+chapter(save.lv).name,200,b+388,274,46,restart);
  return
 }
 txt(result.detail,200,b+81,16,cream,800,'center',0,305);
 txt(result.score,200,b+127,43,result.won?aqua:pink);
 txt((result.record?'新纪录！':'最高 '+save.best)+(cfg.ups.length?'    金币 +'+result.gain:'    最佳节拍'),200,b+167,15,gold);
 if(cfg.ups.length)btn('升级工坊   ·   '+save.cash+' 金币',200,b+212,274,40,()=>mode='shop',aqua,15);
 else if(typeof extra==='function')extra(b+212);
 btn(result.won?('第 '+(save.lv+1)+' 关  ·  '+chapter(save.lv).name):'再来一次',200,b+265,274,49,restart);
}
function hud(){
 rect(10,11,92,40,19,'#0d1034dc','#ffffff55');poly([22,28,26,28,32,23,32,39,26,34,22,34],gold);if(save.mute){line([36,28,42,34],gold,2);line([42,28,36,34],gold,2)}else for(let r of [6,10]){c.beginPath();c.arc(32,31,r,-.76,.76);fill(null,gold,1.9)}txt('Ⅱ',79,31,17);line([56,20,56,42],'#ffffff40');
 hot(7,6,49,49,()=>{save.mute=!save.mute;store();if(vol)vol.gain.value=save.mute?0:.48;bell()});
 hot(57,6,48,49,()=>{mode='pause';down=false;if(typeof cancelGame==='function')cancelGame()});
}
function drawEffects(){
 confetti=confetti.filter(a=>(a.t+=dt)<a.l);for(let a of confetti){a.x+=a.u*dt;a.v+=260*dt;a.y+=a.v*dt;local(a.x,a.y,a.t*6);c.globalAlpha=1-a.t/a.l;if(a.i%3)rect(-2,-4,4,8,1,a.f);else star(0,0,6,cream);end()}
 fx=fx.filter(a=>(a.a+=dt)<.94);for(let a of fx){c.globalAlpha=min(1,(.95-a.a)*3);txt(a.t,clamp(a.x,59,341),a.y-52*a.a,a.size,a.col,950,'center',4)}c.globalAlpha=1
}
function frame(d){
 dt=d;time+=dt;if(mode!=='play')syncMusic();hits=[];if(mode==='play'){let full=dt,n=ceil(dt*60)||1;dt=full/n;for(let i=0;i<n&&mode==='play';i++){age+=dt;music();update()}dt=full}else if(mode==='over')result.age+=dt;
 c.clearRect(0,0,400,H);local(0,0);if(shake>0){c.translate((R()-.5)*shake,(R()-.5)*shake);shake=max(0,shake-36*dt)}
 draw();end();drawEffects();if(mode==='play'){if(!celebrate)hud()}else{hits=[];panel()}
 if((mt-=dt)>0)pill(msg,200,H*.32,min(375,msg.length*16+34));
}
function fit(){
 let w=min(innerWidth,innerHeight*400/577,604),h=min(innerHeight,w*2.34);H=round(h*400/w);
 let main=cv.parentElement;main.style.width=w+'px';main.style.height=h+'px';resizeScene(w,h);cv.width=max(800,sky.width);cv.height=round(H*cv.width/400);c.setTransform(cv.width/400,0,0,cv.width/400,0,0);c.lineCap=c.lineJoin='round';cache={};
}
function pos(e){let a=cv.getBoundingClientRect();px=(e.clientX-a.left)*400/a.width;py=(e.clientY-a.top)*H/a.height}
let finger=-1;
cv.onpointerdown=e=>{if(finger!==-1)return;pos(e);unlock();let z=hits.slice().reverse().find(z=>px>=z.x&&py>=z.y&&px<=z.x+z.w&&py<=z.y+z.h);if(z){tone(500,.07);hits=[];z.fn();frame(0);return}if(mode!=='play')return;finger=e.pointerId;cv.setPointerCapture(finger);down=true;sx=px;sy=py;press()};
cv.onpointermove=e=>{if(e.pointerId===finger&&down&&mode==='play'){pos(e);move()}};
cv.onpointerup=e=>{if(e.pointerId!==finger)return;pos(e);finger=-1;if(down&&mode==='play'){down=false;release()}};
cv.onpointercancel=()=>{down=false;finger=-1;if(typeof cancelGame==='function')cancelGame()};
function boot(){fit();restart();let last=performance.now();requestAnimationFrame(function loop(t){requestAnimationFrame(loop);let d=min(.1,(t-last)/1000);last=t;if(!document.hidden){adaptResolution(d);frame(max(0,d))}});
 addEventListener('resize',()=>{let h=H;fit();if(h!==H&&typeof reflow==='function')reflow(h)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='play'){mode='pause';down=false;finger=-1;if(typeof cancelGame==='function')cancelGame()}stopMusic();endFinale();AC?.suspend()}});
 if(location.search.includes('test'))window.runFrames=n=>{for(let i=0;i<n;i++)frame(1/60)};
}

