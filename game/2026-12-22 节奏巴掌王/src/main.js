import {engine} from './stage.js'
import {createDuck} from './duck.js'
import {createAudio} from './audio.js'
import {createRun,rateOf,coinsFor,WEAPONS,MASH_GOAL,GOOD,HOP} from './rules.js'
import tell from './tell.json'
import carmen from './carmen.json'
import turk from './turk.json'
import fate from './fate.json'
const CH={tell,carmen,turk,fate},IDS=['tell','carmen','turk','fate'],CRY={tell:'嘎嘎？',carmen:'哞——？',turk:'喵喵？',fate:'哼！？'}
const $=s=>document.querySelector(s),main=$('main'),stage=engine(main),duck=createDuck(stage),audio=createAudio(CH)
const cv=$('#fx'),g=cv.getContext('2d'),COL=['#ff4a6e','#ffe248','#4fd0ff'],{PI,sin,min,max}=Math
const COIN='<i class="coin"></i>'
// ---------- 存档 ----------
const KEY='beat-slap-v2';let old={};try{old=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{}
const save={coins:0,own:['glove'],weapon:'glove',mute:false,tut:0,mara:0,star:{},top:{},...old}
if(typeof old.stars==='number'){save.star={tell:[old.stars,0,0]};save.top={tell:[old.best||0,0,0]};delete save.stars;delete save.best}
for(const i of IDS){save.star[i]=save.star[i]||[0,0,0];save.top[i]=save.top[i]||[0,0,0]}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch{}}
const open=(i,l)=>l?save.star[IDS[i]][l-1]>0:!i||save.star[IDS[i-1]][0]>0,maraOpen=()=>IDS.every(i=>save.star[i][0]>0)
let mode='home',sel=0,lap=0,chart=CH.tell,run=createRun(chart),t=0,clock=0,auto=false,mara=null,h=14,W=400,H=700,D=1,last=0,sec='',pops=[],qi=0,shown=0,ended=false,autoI=0,busy=false,slide=0,slideTo=null,interT=0,lies=0,token=0,queued=0
function size(){h=stage.size();W=main.clientWidth;H=main.clientHeight;D=min(2,devicePixelRatio);cv.width=W*D;cv.height=H*D}
addEventListener('resize',size)
const u=()=>W/8,sx=x=>W/2+x*u(),sy=y=>H/2-y*u()
const secAt=s=>{let r=chart.sections[0][0];for(const[n,p]of chart.sections)if(s>=p)r=n;return r}
function set(m){mode=m;main.dataset.mode=m;$('#home').hidden=m!=='home';$('#hud').hidden=!['play','pause','inter'].includes(m);$('#panel').hidden=!['end','pause'].includes(m);$('#shop').hidden=true}
function reset(id,l){chart=CH[id];run=createRun(chart,l);duck.setFoe(id,l);duck.reset();pops=[];qi=autoI=0;ended=false;t=-.15;sec='';main.dataset.song=id;main.dataset.sec=''}
async function begin(o){
 if(busy)return;busy=true;const tk=++token;$('#go').classList.add('load');main.classList.add('wait')
 try{audio.ctx();await audio.resume();await audio.load(o.id)}catch(e){busy=false;$('#go').classList.remove('load');main.classList.remove('wait');throw e}
 busy=false;$('#go').classList.remove('load');main.classList.remove('wait');if(tk!==token)return
 auto=!!o.auto;audio.mute(save.mute);duck.slide(0);slide=0;slideTo=null;queued=0;main.classList.remove('lock')
 if(!o.next){mara=o.mara?{n:0,score:0,hp:100,ko:0,max:0,hit:0}:null;shown=0;lies=0}
 reset(o.id,o.lap);if(mara){run.s.hp=mara.hp}
 $('#autoTag').hidden=!auto;$('#hp').hidden=!mara;$('#bar').hidden=!!mara;$('#combo').textContent=''
 await audio.start(o.id,run.rate);if(document.hidden){t=0;set('play');return pause()}set('play')
}
// ---------- 主页 ----------
function pick(i){sel=i;while(lap&&!open(sel,lap))lap--;const id=IDS[sel],ok=open(sel,0);duck.setFoe(id,ok?lap:0);duck.reset();main.dataset.song=id;main.dataset.sec='';main.classList.toggle('lock',!ok)
 $('#song').textContent=ok?CH[id].title:'🔒';$('#prev').hidden=!sel;$('#nextS').hidden=sel===3;$('#go').textContent=ok?'开抽':'先抽服上一个';$('#go').disabled=!ok;$('#listen').hidden=!ok
 $('#laps').innerHTML=['慢','快','狂'].map((n,l)=>`<button data-l="${l}" class="${l===lap?'on':''} ${open(sel,l)&&ok?'':'no'}"><b>${n}</b><i>${[0,1,2].map(k=>k<save.star[id][l]?'★':'☆').join('')}</i></button>`).join('')
 $('#best').textContent=ok&&save.top[id][lap]?'最高 '+save.top[id][lap]:''
 $('#coins').innerHTML=COIN+save.coins;$('#mute').classList.toggle('off',save.mute);$('#weapon').textContent=WEAPONS.find(w=>w.id===save.weapon).icon;$('#mara').classList.toggle('no',!maraOpen());$('#mara').innerHTML=maraOpen()?'∞':'🔒'
 $('#weapon').classList.toggle('hot',WEAPONS.some(w=>!save.own.includes(w.id)&&w.price<=save.coins))}
function go(d){if(slideTo!==null){queued=d;return}const n=sel+d;if(n<0||n>3)return;slideTo=n;slide=0}
function home(){token++;slide=0;slideTo=null;queued=0;duck.slide(0);sel=max(0,IDS.indexOf(chart.id));lap=min(2,run.lap);while(sel&&!open(sel,0))sel--;audio.stop();audio.resume();mara=null;auto=false;set('home');pick(sel)}
function equip(id){save.weapon=id;duck.setWeapon(id);audio.setWeapon(id);store()}
function shop(){$('#shop').hidden=false;$('#cards').innerHTML=WEAPONS.map(w=>{const o=save.own.includes(w.id);return `<button data-w="${w.id}" class="${save.weapon===w.id?'on':''} ${!o&&w.price>save.coins?'no':''}"><em>${w.icon}</em><span>${o?(save.weapon===w.id?'✓':'换上'):COIN+w.price}</span><small>${COIN}×${w.mul}</small></button>`}).join('')}
$('#cards').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;const w=WEAPONS.find(w=>w.id===b.dataset.w);if(!save.own.includes(w.id)){if(save.coins<w.price){b.animate([{translate:'-6px'},{translate:'6px'},{translate:0}],{duration:150});return}save.coins-=w.price;save.own.push(w.id);audio.slap('coin',.7)}equip(w.id);pick(sel);shop();poke(2)}
$('#laps').onclick=e=>{const b=e.target.closest('[data-l]');if(!b||b.classList.contains('no'))return;lap=+b.dataset.l;pick(sel)}
async function poke(k){try{audio.ctx();await audio.resume();await audio.load(IDS[sel])}catch{return}audio.slap(Math.random()*4|0,.6);duck.slap(k,1)}
// ---------- 结算 ----------
function pause(){if(mode!=='play')return;audio.suspend();set('pause');panel('暂停','',run.s.score+(mara?mara.score:0),'','继续')}
function panel(a,st,sc,sub,b){$('#pTitle').textContent=a;$('#pStars').innerHTML=st;$('#pScore').textContent=sc;$('#pSub').textContent=sub;$('#again').textContent=b;$('#pCoin').textContent='';$('#retry').hidden=true}
let nextAct=null
const W0=()=>WEAPONS.find(w=>w.id===save.weapon).mul
function earn(c){save.coins+=c;$('#pCoin').innerHTML='+'+c+' '+COIN;setTimeout(()=>audio.slap('coin',.6),450)}
function finish(){
 const s=run.s,st=run.stars(),id=chart.id,L=run.lap
 if(auto){set('end');panel('听完啦','','','','我来抽');nextAct=()=>begin({id,lap:L});return}
 if(mara){mara.n++;mara.ko++;mara.score+=s.score;mara.hp=min(100,max(0,s.hp)+15);mara.max=max(mara.max,s.max);nextFoe();return}
 const newSong=sel<3&&!open(sel+1,0),hadM=maraOpen();save.star[id][L]=max(save.star[id][L],st);save.top[id][L]=max(save.top[id][L],s.score);save.tut=1
 set('end');panel(st===3?'巴掌之神！':st?'抽服了！':'它还在笑',[0,1,2].map(i=>`<i class="${i<st?'on':''}" style="animation-delay:${.15+i*.2}s">★</i>`).join(''),s.score,`完美 ${s.perfect}　不错 ${s.good}　漏 ${s.miss}　连击 ${s.max}`,'再来')
 earn(coinsFor(s.score,st,W0()));store()
 let ns=sel+1,nl=L;if(ns>3){ns=0;nl++}
 if(st&&!hadM&&maraOpen()){$('#again').textContent='车轮战开了！';nextAct=()=>startMara()}
 else if(st&&nl<3&&open(ns,nl)){$('#again').textContent=newSong?'下一个！':nl>L?'更快一圈！':'下一个';nextAct=()=>{sel=ns;lap=nl;begin({id:IDS[sel],lap})}}
 else if(st&&maraOpen()){$('#again').textContent='车轮战！';nextAct=()=>startMara()}
 else nextAct=()=>begin({id,lap:L})
 $('#retry').hidden=!st
}
const maraStage=n=>({id:IDS[n%4],lap:Math.floor(n/4)})
function startMara(){begin({...maraStage(0),mara:true})}
function nextFoe(){set('inter');interT=0;const o=maraStage(mara.n);audio.load(o.id).catch(()=>{})}
function die(){audio.fade();const sc=mara.score+run.s.score,best=sc>save.mara;save.mara=max(save.mara,sc);set('end');panel('手抽麻了',`<b class="ko">放倒 ${mara.ko} 个</b>`,sc,best?'新纪录！':'最高 '+save.mara,'再来');earn(coinsFor(sc,0,W0()));store();nextAct=startMara}
// ---------- 出手 ----------
const WORD={glove:['啪！','啪叽！','叭！'],pan:['咣！','当！','哐！'],fish:['啪嗒！','滋溜！','吧唧！'],paw:['噗啾！','啵！','啾！']}
function text(s,x,y,c,z=1){pops.push({s,x,y,c,z,l:1,r:Math.random()*.3-.15})}
function strike(r,k,at){
 if(r.type==='mash'){duck.mash(r.m.n);duck.damage(.004);audio.mash(r.m.n,r.m.key);if(r.full)text('爆满！',W/2,H*.24,'#ffe248',1.3);buzz(8);return}
 if(r.type==='whiff'){duck.S().k=k;duck.S().age=.06;return}
 const n=r.n,[x,y]=duck.spot(n.big?2:n.k);audio.hit(n,r.perfect,run.S16,at);duck.slap(n.big?2:k,r.perfect?1:.72,!!n.big);duck.damage(n.big?.09:(r.perfect?1:.75)*1.01/run.notes.length)
 if(n.big){text('啪——！',W/2,H*.23,'#fff',1.55);flash(.85);main.classList.remove('hit');void main.offsetWidth;main.classList.add('hit');if(n.big===2)duck.ko()}
 else{const w=WORD[save.weapon];text(r.perfect?w[Math.random()*3|0]:w[0].slice(0,1),sx(x)+(k-1)*W*.05,sy(y)-W*.13,r.perfect?COL[k]:'#ffffffcc',r.perfect?.85:.6)}
 pops.push({ring:1,x:sx(x),y:sy(y),c:COL[k],l:1,p:r.perfect});buzz(n.big?60:r.perfect?14:7)
 const c=$('#combo');c.textContent=run.s.combo>4?run.s.combo:'';c.animate([{transform:'scale(1.35)'},{transform:'scale(1)'}],{duration:140})
}
const buzz=n=>{try{!auto&&navigator.vibrate&&navigator.vibrate(n)}catch{}}
function flash(o){$('#flash').animate([{opacity:o},{opacity:0}],{duration:260})}
function tap(k){if(mode!=='play'||auto)return;t=audio.time();strike(run.tap(k,t),k)}
let px=null
main.addEventListener('pointerdown',e=>{if(e.target.closest('button,article,#shop'))return;const r=main.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;if(mode==='home'){px=[e.clientX,x];return}tap(min(2,max(0,Math.floor(x*3))))})
addEventListener('pointerup',e=>{if(px===null)return;const d=e.clientX-px[0],x=px[1];px=null;if(mode!=='home')return;if(Math.abs(d)>40)go(d<0?1:-1);else if(open(sel,0))poke(min(2,max(0,Math.floor(x*3))))})
addEventListener('pointercancel',()=>px=null)
addEventListener('keydown',e=>{if(e.repeat)return;const k={ArrowLeft:0,KeyA:0,ArrowUp:1,ArrowDown:1,KeyS:1,KeyW:1,Space:1,ArrowRight:2,KeyD:2}[e.code];if(k!==undefined)e.preventDefault()
 if(e.code==='Escape')return mode==='pause'?resume():pause()
 if(mode==='home'){if(e.code==='ArrowLeft')go(-1);else if(e.code==='ArrowRight')go(1);else if((e.code==='Space'||e.code==='Enter')&&!$('#go').disabled)$('#go').click();return}
 if(mode==='end'&&e.code==='Enter')return $('#again').click();if(k!==undefined)tap(k)})
async function resume(){await audio.resume();set('play')}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
$('#go').onclick=()=>begin({id:IDS[sel],lap});$('#listen').onclick=()=>begin({id:IDS[sel],lap,auto:true});$('#back').onclick=home;$('#pause').onclick=pause
$('#again').onclick=()=>mode==='pause'?resume():nextAct&&nextAct();$('#retry').onclick=()=>begin({id:chart.id,lap:run.lap})
$('#prev').onclick=()=>go(-1);$('#nextS').onclick=()=>go(1);$('#weapon').onclick=shop;$('#shopX').onclick=()=>{$('#shop').hidden=true}
$('#mara').onclick=()=>{if(maraOpen())startMara();else{$('#mara').animate([{translate:'-5px'},{translate:'5px'},{translate:0}],{duration:160});text('先抽服四个',W/2,H*.3,'#ffe248',.7)}}
$('#mute').onclick=()=>{save.mute=!save.mute;store();audio.mute(save.mute);$('#mute').classList.toggle('off',save.mute)}
// ---------- 圈 ----------
function circle(x,y,r,c,w,a){g.globalAlpha=a;g.lineWidth=w+W*.012;g.strokeStyle='#1c0f2a';g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.lineWidth=w;g.strokeStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.globalAlpha=1}
function overlay(dt){
 g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);const R0=W*.092
 if(mode==='play'||mode==='pause'){
  const m=run.mashAt(t),bigN=run.notes.find(n=>n.big&&!n.res&&n.t>t-GOOD),toBig=bigN?bigN.t-t:9
  if(!m&&toBig>.45)for(let k=0;k<3;k++){const[x,y]=duck.spot(k);const n=run.notes.find(n=>!n.res&&n.k===k&&!n.big&&n.t>t-GOOD&&run.lane(n,t)===k);const near=n?max(0,1-Math.abs(n.t-t)/.16):0;circle(sx(x),sy(y),R0*(1+near*.1),near?COL[k]:'#ffffff',W*.012+near*W*.01,n&&n.t-t<1.2?.55+near*.45:.16)}
  for(let i=run.notes.length-1;i>=run.s.first;i--){const n=run.notes[i];if(n.res)continue;const d=n.t-t;if(d>.95||d<-GOOD)continue
   if(n.big){const q=max(0,d/.95),y=sy(duck.spot(1)[1]*.28);circle(W/2,y,W*.27+q*W*.4,'#ffffff',W*.03,min(1,(1-q)*2.5));circle(W/2,y,W*.27,'#ffe248',W*.016,.8);continue}
   const hop=n.from!==n.k?min(1,max(0,(HOP+.1-d)/.1)):1,A=duck.spot(n.from),B=duck.spot(n.k),x=A[0]+(B[0]-A[0])*hop,y=A[1]+(B[1]-A[1])*hop+(hop<1?sin(hop*PI)*.9:0),c=COL[hop<.5?n.from:n.k]
   if(n.from!==n.k&&d<HOP+.1&&!n.hopped){n.hopped=1;duck.dodge(n.k);if(lies++<4)text('骗你的！',W/2,H*.24,'#fff',.75)}
   const q=max(0,d/.95),a=min(1,(1-q)*3);circle(sx(x),sy(y),R0*(1+q*1.9),c,W*(.012+.014*(1-q)),a*(d<.45?1:.6))
   if(d<.45){g.globalAlpha=.32*(1-d/.45);g.fillStyle=c;g.beginPath();g.arc(sx(x),sy(y),R0*(1-q),0,7);g.fill();g.globalAlpha=1}}
  if(m){const cx=W/2,cy=sy(0)-W*.02,r=W*.4,f=min(1,m.n/MASH_GOAL);circle(cx,cy,r,'#ffffff',W*.03,.25);g.lineWidth=W*.036;g.lineCap='round';g.strokeStyle=f>=1?'#ffe248':'#ff4a6e';g.beginPath();g.arc(cx,cy,r,-PI/2,-PI/2+f*2*PI);g.stroke();if(f<1)label('狂抽！',W/2,H*.2,W*(.13+.014*sin(t*30)),'#ffe248',sin(t*24)*.05)}
  if(sec==='break'){const b=Math.floor(t/run.S16/16)%2^(chart.sections.find(x=>x[0]==='break')[1]/16)%2;label(b?'还手！':CRY[chart.id],W/2,H*.2,W*.095,b?'#ffe248':'#fff',0)}
  if(!save.tut&&t<5.2&&!auto)['左脸','头','右脸'].forEach((q,k)=>{const x=W*(k+.5)/3;g.globalAlpha=.75;g.fillStyle=COL[k]+'55';g.fillRect(W*k/3+3,H*.74,W/3-6,H*.26);label(q,x,H*.86,W*.07,COL[k],0)})
 }
 if(mode==='inter')label('下一个！',W/2,H*.24,W*.13,'#ffe248',-.05)
 pops=pops.filter(b=>{b.l-=dt*(b.ring?4:b.z>1.5?1.1:2.1);if(b.l<=0)return false;const o=1-b.l;if(b.ring)circle(b.x,b.y,R0*(1+o*1.3),b.p?'#fff':b.c,W*.03*b.l,b.l);else{const z=min(1,o*7);label(b.s,b.x,b.y-o*W*.09,W*.13*b.z*(z<1?1.5-z*.5:1),b.c,b.r,min(1,b.l*3))}return true})
}
function label(s,x,y,z,c,r,a=1){g.save();g.globalAlpha=a;g.font=`italic 900 ${z}px "PingFang SC","Microsoft YaHei",system-ui`;const w=g.measureText(s).width/2+z*.15;x=w*2>W?W/2:min(W-w,max(w,x));g.translate(x,y);g.rotate(r);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=z*.26;g.strokeStyle='#1c0f2a';g.strokeText(s,0,0);g.fillStyle=c;g.fillText(s,0,0);g.restore()}
// ---------- 主循环 ----------
function update(dt){
 clock+=dt
 if(mode==='play'){
  const s=t/run.S16,ns=secAt(s);if(ns!==sec){sec=ns;main.dataset.sec=sec;if(sec==='break')duck.recap()}
  while(qi<chart.quacks.length&&s>=chart.quacks[qi][0])duck.quack(chart.quacks[qi++][1])
  if(auto){
   while(autoI<run.notes.length&&run.notes[autoI].t<=t+.012){const n=run.notes[autoI++];strike(run.tap(n.k,n.t),n.k,audio.sched(n))}
   const m=run.mashAt(t);if(m&&t>=m.t0&&m.n<Math.floor((t-m.t0)/run.S16/1.5)+1)strike(run.tap(1,t),1)}
  for(const n of run.expire(t)){duck.miss();$('#combo').textContent='';if(n.big)text(CRY[chart.id].slice(0,1)+'？',W/2,H*.23,'#fff',1.2);if(mara)$('#hp').animate([{translate:'-5px'},{translate:'5px'},{translate:0}],{duration:140})}
  const big=run.notes.find(n=>n.big&&!n.res);duck.windup(big&&big.t-t<.46&&big.t-t>-.1?min(1,(.46-(big.t-t))/.3):0)
  const tot=run.s.score+(mara?mara.score:0);shown+=(tot-shown)*min(1,dt*14);$('#score').textContent=Math.round(shown);if(mara){const v=max(0,run.s.hp);$('#hpf').style.width=v+'%';$('#hp').classList.toggle('weak',v<30);$('#ko').textContent=mara.ko?'💫'+mara.ko:''}else{$('#fill').style.width=min(100,max(0,t/run.end*100))+'%';$('#ko').textContent=''}
  const mu=run.mul();$('#mul').textContent=mu>1?'×'+mu:''
  if(mara&&run.s.hp<=0){die()}else if(t>run.end+.2&&!ended){ended=true;finish()}
 }else if(mode==='home'){
  t=clock%1e4
  if(slideTo!==null){const a=slide;slide+=dt*5;const d=Math.sign(slideTo-sel)||1;if(a<1&&slide>=1){const n=slideTo;main._d=d;pick(n)}const q=main._d||d;duck.slide(slide<1?-d*8*slide*slide:q*8*(2-min(2,slide))**2);if(slide>=2){slideTo=null;duck.slide(0);main._d=0;if(queued){const q=queued;queued=0;go(q)}}}
 }else if(mode==='inter'){const a=interT;interT+=dt;const o=maraStage(mara.n);if(interT<.6)duck.slide(-20*interT**2);else{if(a<.6){duck.setFoe(o.id,min(2,o.lap));duck.reset();main.dataset.song=o.id;main.dataset.sec=''}duck.slide(max(0,1.1-interT)**2*30)}if(interT>1.5&&a<=1.5)begin({...o,next:true})}
 const beat=mode==='home'||mode==='inter'?clock*1.6:t/run.S16/4
 main.style.setProperty('--p',Math.pow(max(0,Math.cos(beat*2*PI)),4).toFixed(2))
 if(mode!=='pause')duck.draw(dt,clock,beat,h,mode==='home'?'':sec,mode==='home')
 overlay(dt)
}
function frame(n){requestAnimationFrame(frame);const dt=min(.05,(n-last)/1000);last=n;if(mode==='play')t=audio.time();update(dt);stage.draw()}
size();for(const i of IDS){duck.setFoe(i,2);duck.draw(.016,0,0,h,'',true);stage.draw()}duck.setWeapon(save.weapon);audio.setWeapon(save.weapon);set('home');pick(IDS.reduce((a,_,i)=>open(i,0)?i:a,0));$('#boot').remove();requestAnimationFrame(frame)
