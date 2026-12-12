import {recorder} from './replay.mjs'
const film=recorder()
import {tune,remaining} from './upgrade.mjs'
import {garage} from './collection.mjs'
import {stage} from './deck.mjs'
import {create,step,clamp} from './rules.mjs'
import {disco} from './disco.mjs'
import {pass} from './pass.mjs'
const $=s=>document.getElementById(s)
import {restore} from './fleet.mjs'
const test=new URLSearchParams(location.search).has('qa'),key='rooftop-disco-2'+(test?'-qa':'')
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const record=restore(read(key)??read(key.replace('disco-2','disco-1')))
save()
function save(){try{localStorage.setItem(key,JSON.stringify(record))}catch{}}
const music=disco(test||!!record.muted)
const scene=stage($('night')),collection=garage(record,save)
let big=record.format!==16
let g=create(),mode='home',hard=false,time=0,last=performance.now(),held=false,announce=0
let promotedUntil=0,shovedUntil=0,id=null,ox,oz,u={x:0,z:0},keys=new Set(),
    high=false,heroPortrait=null,unlockUntil=0
function sound(){
 $('soundpath').setAttribute('d',music.muted?'M21 13L31 23M31 13L21 23':'M21 12Q27 18 21 24 M26 8Q35 18 26 28')
}
function reset(){
 u={x:0,z:0};keys.clear();id=null;$('stick').hidden=true
}
function set(m){
 mode=m;reset()
 if(m!=='home')$('bought').getAnimations().forEach(a=>a.cancel())
 $('film').hidden=m!=='replay'
 $('home').hidden=m!=='home'
 $('beat').hidden=true
 $('party').hidden=m==='home'||m==='garage'||m==='replay'
 $('garage').hidden=m!=='garage'
 if(m==='home'||m==='garage')collection.show(record.car)
 $('overlay').hidden=m!=='paused'&&m!=='end'
 $('audio').hidden=!$('overlay').hidden||m==='replay'
 music.play(m==='play'&&g.phase==='music')
}
const board=()=>big?(hard?'bigHard':'bigNormal'):hard?'hard':'normal'
function choose(v){
 big=v;record.format=big?32:16;save();difficulty(hard);music.fx('tap')
}
$('classic').onclick=()=>choose(false)
$('mass').onclick=()=>choose(true)
function difficulty(v){
 hard=v
 $('mass').setAttribute('aria-pressed',String(big))
 $('classic').setAttribute('aria-pressed',String(!big))
 $('hard').classList.toggle('on',v);$('easy').classList.toggle('on',!v)
 const r=record[board()]
 $('record').textContent=r?'最佳第 '+r.rank+' 名　·　'+r.points+' 分　·　夺冠 '+r.wins+' 次':''
}
function portrait(){
  scene.draw(g,true,time,0,collection.model,false,tune(collection.xp).level)
  const source=$('night'),crop=Math.min(source.width,source.height*.54),c=document.createElement('canvas')
  c.width=c.height=560
  c.getContext('2d').drawImage(source,(source.width-crop)*.5,(source.height-crop)*.5,crop,crop,0,0,560,560)
  heroPortrait=c
}
function start(){
 g=create(test?6304:Math.floor(Math.random()*4294967295),hard,big,collection.xp,record.car)
 $('pips').innerHTML='<b></b>'.repeat(g.slots.length)
 $('club').classList.toggle('long',big)
 film.reset();scene.clean();high=false;announce=shovedUntil=unlockUntil=promotedUntil=0;time=0;last=performance.now()
 set('play');music.fx('ready');ui();paint(0)
}
function wave(text,lasting=.73){
 $('badge').textContent=text;announce=g.time+lasting
 $('badge').animate([{opacity:0,scale:.7},{opacity:1,scale:1.12,offset:.65},{scale:1,opacity:1}],225)
}
function events(){
 for(const e of g.events){
  const p=g.cars[0]
  switch(e.type){
   case 'music':music.play(true);if(g.big&&g.round===g.slots.length)wave('决赛 · 二抢一',1.15);break
   case 'cut':
    music.play(false);music.fx('cut');$('beat').hidden=true
    $('flash').animate([{boxShadow:'inset 0 0 60px 10px #70ffbf'},{boxShadow:'inset 0 0 0 transparent'}],500);break
   case 'lock':
    music.fx('lock');scene.burst(p.x,p.z,true);reset()
    wave((e.perfect?'正中！':'抢到了！')+' +'+e.pts,1.55);break
   case 'hit':
    music.fx('hit');scene.burst(e.x,e.z)
    if(e.boost)shovedUntil=g.time+.85
    break
   case 'boost':music.fx('boost');scene.burst(p.x,p.z);break
   case 'note':{
    music.fx(e.up?'upgrade':'tap');scene.burst(p.x,p.z,e.up)
    collection.pickup(e.gain)
    $('beat').hidden=false
    $('beat').textContent=e.onBeat?'踩点！♫ +2':'♫ +1'
    $('beat').animate([{opacity:1,translate:'0 0',scale:.68},{opacity:1,scale:1.1,offset:.22},{opacity:0,translate:'0 -30px',scale:1}],{duration:560,fill:'forwards'})
    if(e.up){
     promotedUntil=unlockUntil=g.time+1.9
     $('unlocked').textContent='升级！Lv.'+g.tune.level+' '+g.tune.title+(!record.car&&g.tune.level===6?' · 车行开放':'')
     $('flash').animate([{boxShadow:'inset 0 0 55px #ffe257'},{boxShadow:'none'}],510)
    }
    break
   }
   case 'next':wave('还剩 '+g.active+' 辆车',1.33);break
   case 'win':wave('全场第一！',1.4);music.fx('win');break
   case 'out':music.fx('out');break
  }
 }
 g.events.length=0
}
function sheet(end){
 const p=g.cars[0]
 set(end?'end':'paused')
 const r=record[board()]
 if(end){
  portrait()
  high=!r||r.points<g.points
  record[board()]={rank:Math.min(r?.rank??g.cars.length,g.rank),points:Math.max(r?.points||0,g.points),wins:(r?.wins||0)+Number(g.complete)}
  save()
 }
 $('grade').textContent=(big?'32车 · ':'16车 · ')+(hard?'高手场':'周末场')+'　/　'+(end?'第 '+g.rank+' 名':'第 '+g.round+' 轮')
 document.querySelector('h2').textContent=!end?'暂停一下':g.complete?'车位之王！':g.round===g.slots.length?'只差一个位！':g.round>2?'抢位高手':'慢了一拍'
 const reason=!g.steered?'拖动'+collection.name+'，进绿框后松手':p.aim?'进了绿框要松手刹住':'下一次挑个没人去的绿框'
 $('cause').textContent=end?g.complete?(high?'全场独占，还刷了最高分！':g.slots.length+' 轮全胜，最后的车位是你的！'):reason:'回来继续，这里会等你'
 $('stamps').innerHTML=g.slots.map((n,i)=>{
  const mark=g.results[i]
  return mark?'<i class="mark">'+mark.elapsed.toFixed(2)+'s</i>':'<i>'+(i+1)+'</i>'
 }).join('')
 $('stats').innerHTML=[['派对分数',g.points],['正中车位',g.results.filter(r=>r.perfect).length],['最快停车',g.fastest?g.fastest.toFixed(2)+'s':'—']].map(([a,b])=>'<span><small>'+a+'</small><b>'+b+'</b></span>').join('')
 $('growth').textContent='本局 ♫ +'+g.earned+'　·　Lv.'+g.tune.level+'　'+(remaining(g.notes)?'再拿 '+remaining(g.notes)+' ♫ 升级':'满级 · 余额 ♫ '+record.wallet)
 $('again').textContent=end?'再抢一局':'继续'
 $('souvenir').hidden=!end
 $('replay').hidden=!end||!film.available
}
function ui(){
 const rush=g.phase!=='music',p=g.cars[0],full=p.charge>=1,warning=g.cut-g.t<1.5&&!rush
 $('round').textContent='第 '+g.round+' / '+g.slots.length+' 轮'
 ;[...$('pips').children].forEach((b,i)=>b.className=i<g.results.length?'lit':i===g.round-1?'this':'')
 $('bar').classList.toggle('rush',rush)
 $('call').textContent=p.locked?'已锁定车位':rush?'抢位！ '+Math.max(0,8.5-g.t).toFixed(1)+'s':warning?'准备抢位…':g.shrink?'场地收拢中':g.big&&g.round===g.slots.length?'决赛 · 2 抢 1':'巡游中 · '+g.bodies+' 辆'
 $('count').textContent=g.remaining
 $('label').textContent=rush?'空位':'车位'
 $('advice').textContent=p.locked?g.complete?'成功抢到最后一席！':'已停稳，等待下一轮':rush?(p.aim?'松手刹车！':'冲进绿色 P 位'):warning?'快停歌了！':g.shrink?'跟着护栏向中间开':g.round===1?'拖动开车 · 松手刹车':'踩着节拍吃音符'
 $('extra').textContent=p.locked?g.points+' 分　/　最快 '+g.fastest.toFixed(2)+' 秒':rush?g.time<shovedUntil?'撞开对手！停稳再加 75 分':p.dash>0?'加速冲刺中！':p.aim?'等白圈走满就安全了':'进框后松手，停稳就归你':'Lv.'+g.tune.level+'　'+(remaining(g.notes)?'再拿 '+remaining(g.notes)+' ♫ 升级':'霓虹车王')+'　'+(full?'停歌自动冲刺':'吃音符攒冲刺')
 $('boost').firstChild.style.width=(p.locked?100:rush?100*Math.max(p.park,p.dash/g.tune.seconds):p.charge*100)+'%'
 $('badge').hidden=g.time>=announce
 $('unlocked').hidden=g.time>=unlockUntil||(rush&&g.time>=promotedUntil)
 $('arrow').hidden=p.locked
 $('arrow').firstChild.textContent=p.aim?'松手':'我'
 $('vinyl').style.transform='scale('+(1+.19*(1-(g.t*2%1)))+')'
 $('status').style.boxShadow=warning?'0 0 0 3px '+(g.t*4%1>.5?'#ff799d':'#ffce4a'):'none'
}
function paint(dt){
 const mark=scene.draw(g,mode==='home'||mode==='garage',time,dt,mode==='garage'?collection.car:collection.model,mode==='garage',mode==='garage'?collection.level:mode==='home'?tune(collection.xp).level:g.tune.level)
 if(mode!=='play')return
 const guide=$('guide'),hint=mark.hint
 guide.hidden=!hint
 if(hint){
  guide.style.left=hint.x+'px';guide.style.top=hint.y+'px'
  guide.firstChild.style.transform='rotate('+hint.a+'rad)'
  guide.lastChild.textContent=hint.d+'m'
 }
 $('beat').style.left=clamp(mark.x,64,$('party').clientWidth-64)+'px'
 $('beat').style.top=mark.y-42+'px'
 $('arrow').style.left=mark.x+'px';$('arrow').style.top=(mark.y-7)+'px'
}
function advance(dt){
 if(mode==='paused'||mode==='end')return
 time+=dt
 if(mode==='replay'){
  const {state,progress,done}=film.next(dt)
  scene.draw(state,false,time,dt,collection.model)
  $('foot').querySelector('i').style.width=100*progress+'%'
  if(done){scene.clean();set('end');paint(0)}
  return
 }
 if(mode==='play'){
  const key=(a,b)=>Number(keys.has(a)||keys.has(b))
  const ctrl=keys.size?{x:key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),z:key('ArrowDown','KeyS')-key('ArrowUp','KeyW')}:u
  let left=dt
  while(left>1e-7){
   const h=Math.min(left,1/90)
   const skip=g.cars[0].locked&&g.phase==='rush'?3:1
   for(let i=0;i<skip;i++){
    step(g,ctrl,h);film.capture(g)
    if(g.events.length)events()
    if(g.phase==='end'||g.phase==='recap')break
   }
   left-=h
  }
  if(g.phase==='music')music.tick(g.t,g.round)
  ui()
  if(g.phase==='end')sheet(true)
 }
 paint(dt)
}
function loop(t){
 const dt=clamp((t-last)/1000,0,.083);last=t
 if(!held)advance(dt)
 requestAnimationFrame(loop)
}
$('garageBtn').onclick=()=>{set('garage');music.fx('tap')}
$('choose').onclick=()=>{
 if(mode!=='garage')return
 const done=collection.commit()
 if(!done)return
 set('home');paint(0)
 music.fx(done==='bought'?'upgrade':'lock')
 if(done==='bought'){
  $('bought').textContent='新车到手！ '+collection.name+' · Lv.1'
  $('bought').animate([{opacity:0,transform:'scale(.8)'},{opacity:1,transform:'scale(1.05)',offset:.12},{opacity:1,transform:'scale(1)',offset:.8},{opacity:0}],1650)
 }
}
$('return').onclick=()=>{set('home');music.fx('tap')}
$('audio').onclick=()=>{
 music.mute(!music.muted);record.muted=music.muted;save();sound()
 if(!test&&!music.muted)try{music.init();music.play(mode==='play'&&g.phase==='music');music.fx('tap')}catch{}
}
$('start').onclick=start
$('easy').onclick=()=>{difficulty(false);music.fx('tap')}
$('hard').onclick=()=>{difficulty(true);music.fx('tap')}
$('stop').onclick=()=>sheet(false)
$('again').onclick=()=>mode==='paused'?set('play'):start()
$('homeBtn').onclick=()=>{scene.clean();set('home');difficulty(hard);paint(0)}
$('replay').onclick=()=>{
  film.begin();scene.clean();set('replay')
  $('outcome').textContent='第 '+g.round+' 轮　/　'+(g.complete?'拿下最后一席！':g.remaining?'时间用尽':'车位被抢走了')
  advance(0)
 }
 $('returnPass').onclick=()=>{scene.clean();set('end');paint(0)}
 $('souvenir').onclick=()=>{
 const png=pass(g,heroPortrait)
 $('download').href=png;document.querySelector('#card img').src=png;$('card').hidden=false
}
$('back').onclick=()=>{$('card').hidden=true}
addEventListener('pointerdown',e=>{
 if(!test&&!music.muted)try{music.init()}catch{}
 if(e.target.closest('button,a')||mode!=='play'||g.cars[0].locked||id!==null)return
 id=e.pointerId;ox=e.clientX;oz=e.clientY
 const r=$('party').getBoundingClientRect()
 $('party').setPointerCapture(id)
 $('stick').hidden=false;$('stick').style.left=ox-r.left+'px';$('stick').style.top=oz-r.top+'px'
 $('stick').firstChild.style.transform='none'
})
addEventListener('pointermove',e=>{
 if(e.pointerId!==id)return
 const dx=e.clientX-ox,dz=e.clientY-oz,mag=Math.hypot(dx,dz),r=clamp($('party').clientWidth*.14,42,61)
 const len=Math.max(r,mag)
 u.x=dx/len;u.z=dz/len
 if(mag>r*1.3){
  ox=e.clientX-u.x*r*1.3;oz=e.clientY-u.z*r*1.3
  const box=$('party').getBoundingClientRect()
  $('stick').style.left=ox-box.left+'px';$('stick').style.top=oz-box.top+'px'
 }
 $('stick').firstChild.style.transform='translate('+u.x*31+'px,'+u.z*31+'px)'
})
for(const name of ['pointerup','pointercancel','lostpointercapture'])addEventListener(name,e=>{
 if(e.pointerId===id){if(g.cars[0].speed>6)music.fx('drift');reset()}
})
addEventListener('touchend',e=>{
 const f=e.changedTouches[0],b=e.target.closest('button')
 if(b&&e.cancelable&&f&&b.offsetWidth&&document.elementFromPoint(f.clientX,f.clientY)?.closest('button')===b){e.preventDefault();b.click()}
},{passive:false})
function focusLost(){if(mode==='play')sheet(false);else reset()}
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.repeat)focusLost()
 if(/^Arrow|^Key[WASD]$/.test(e.code)){e.preventDefault();keys.add(e.code)}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',focusLost)
document.addEventListener('visibilitychange',()=>{if(document.hidden)focusLost()})
if(test)window.qa={get g(){return g},get mode(){return mode},get u(){return u},hold(v=true){held=v},run:advance,info:scene.info}
set('home');difficulty(false);sound();paint(0);$('splash').hidden=true
requestAnimationFrame(loop)
