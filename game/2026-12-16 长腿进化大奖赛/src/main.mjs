import {miniMap} from './minimap.mjs'
import {upgrades,requirements,training,medalCount,missions,settle,target,kick} from './league.mjs'
import {soundIcon} from './icon.mjs'
import {benefit,perks,prices,levels,reward,launchZone,lowGate,heights,courses,legs,start,step,clamp,ROAD} from './race.mjs'
import {theater} from './bay.mjs'
const $=id=>document.getElementById(id),cv=$('stage'),view=theater(cv)
const drawMap=miniMap($('minimap'))
const data={coins:0,skin:0,ranks:[1,0,0,0,0,0],ko:false,train:[0,0,0],medals:courses.map(()=>[false,false,false]),best:Array(12).fill(0),level:0,mute:false}
try{Object.assign(data,JSON.parse(localStorage.getItem('leg-evolution-v04')))}catch{}
const save=()=>{try{localStorage.setItem('leg-evolution-v04',JSON.stringify(data))}catch{}}
let a,bus,beat=0,nextBeat=0,engine,engineGain
function audio(){
 if(data.mute||!window.AudioContext)return
 if(!a){a=new AudioContext;bus=a.createGain();bus.gain.value=.37;bus.connect(a.destination)
  engine=a.createOscillator();engine.type='sawtooth';engine.frequency.value=60;const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420
  engineGain=a.createGain();engineGain.gain.value=0;engine.connect(lp);lp.connect(engineGain);engineGain.connect(bus);engine.start()}
 a.resume()
}
function ping(n,d=.13,w='triangle',vol=.22,f=1,delay=0){
 if(data.mute||!a)return
 const t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain()
 o.type=w;o.frequency.value=n;o.frequency.exponentialRampToValueAtTime(n*f,t+d);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g);g.connect(bus);o.start(t);o.stop(t+d+.02)
}
function band(){
 if(!a||data.mute||a.currentTime<nextBeat)return
 nextBeat=a.currentTime+.136
 const seq=[330,0,392,440,0,494,440,392,330,0,294,330,392,0,440,523]
 if(beat%2===0)ping([110,110,147,131][beat>>2],.22,'sawtooth',.13)
 if(seq[beat])ping(seq[beat],.11,'square',.04)
 if(beat%4===0)ping(90,.16,'sine',.45,.3)
 if(beat%4===2)ping(2400,.04,'square',.03)
 beat=(beat+1)%16
}
let game,slid=false,lastCut=0,priority=0,mode='start',paused=false,x=0,hold=false,legPid=null,steerPid=null,lastX=0,clock=0,notice=0,skin=data.skin,key=0,count=4
const session=()=>start(data.level,Math.floor(Math.random()*100000),skin,data.ranks[skin],data.ko,data.train)
const ticks=[...$('steps').children]
function reset(){slid=false;hold=false;legPid=steerPid=null;key=0;$('legBtn').classList.remove('on')}
function title(){
 $('wind').classList.remove('on');reset();mode=$('app').dataset.m='start';paused=false;$('stop').hidden=true
 game=session()
 view.build(game);show();if(engineGain)engineGain.gain.value=0
}
function show(){
 $('course').textContent=(data.level+1)+' / '+courses.length+'　'+courses[data.level].name
 $('badges').innerHTML=missions(data.level).map((s,j)=>'<span class="'+(data.medals[data.level][j]?'gold':'')+'">'+(data.medals[data.level][j]?'★':'☆')+s+'</span>').join(' ')
 $('mode').textContent=data.ko?'淘汰赛 ⇄':'竞速赛 ⇄'
 $('mode').classList.toggle('ko',data.ko)
 $('rules').textContent=data.ko?'每过一轮淘汰末位，最后两车决胜':'率先冲过终点获胜'
 $('currency').textContent='★ '+data.coins
 $('sound').innerHTML=soundIcon(data.mute)
 $('skins').textContent='换腿 · '+legs[data.skin].slice(0,2)+' ›'
 $('go').textContent=data.ko?'末位淘汰　➜':'发 车　➜'
}
for(const [id,k] of [['prev',-1],['next',1]])$(id).onclick=()=>{data.level=(data.level+k+courses.length)%courses.length;title();ping(530)}
$('mode').onclick=()=>{data.ko=!data.ko;show();save();ping(540)}
function refreshTraining(){
 const earned=medalCount(data)
 $('funds').textContent='★ '+data.coins+'   /   勋章 '+earned+' 枚'
 $('tree').replaceChildren()
 upgrades.forEach((u,i)=>{
  const lv=data.train[i],cost=u.cost[lv],need=requirements[lv],btn=document.createElement('button')
  const gain=n=>Number((u.step*n).toFixed(2))+u.unit
  const price=!cost?'已满级':earned<need?'需 '+need+' 枚勋章':'★ '+cost
  btn.disabled=!cost||data.coins<cost||earned<need
  btn.innerHTML='<span>'+u.name+'　Lv.'+lv+'<small>'+u.desc+' +'+gain(lv)+(cost?' → +'+gain(lv+1):'')+'</small></span><b>'+price+'</b>'
  btn.onclick=()=>{if(training(data,i)){save();show();refreshTraining();ping(580);ping(880,.2,'triangle',.24,1,.1)}}
  $('tree').append(btn)
 })
}
$('train').onclick=()=>{audio();refreshTraining();$('training').hidden=false;ping(630)}
$('exitTrain').onclick=()=>{$('training').hidden=true}
function preview(i){
 skin=i
 game.p.skin=i;game.p.lv=data.ranks[i]||1
 view.swap(game.p)
 const lv=data.ranks[i],cost=lv?levels[lv+1]:prices[i]
 $('model').textContent=legs[i]+(lv?'  Lv.'+lv:' · 未解锁')
 $('effect').textContent=perks[i]+' '+benefit(i,Math.max(1,lv))+(lv&&lv<3?' → '+benefit(i,lv+1):'')
 $('buy').disabled=lv===3||data.coins<cost
 $('buy').textContent=lv===3?'已满级':(lv?'升级':'解锁')+' ★ '+cost
 $('equip').textContent=data.skin===i?'已装备':'装备'
 $('equip').disabled=!lv
 for(const [j,b] of [...$('tabs').children].entries()){
  b.classList.toggle('chosen',j===i)
  b.innerHTML=legs[j].slice(0,2)+'<small>'+(data.ranks[j]?'Lv.'+data.ranks[j]:'★'+prices[j])+'</small>'
 }
 show()
}
legs.forEach((_,i)=>{
 const b=document.createElement('button')
 b.onclick=()=>{preview(i);ping(600+i*55)}
 $('tabs').append(b)
})
$('skins').onclick=()=>{audio();$('home').hidden=true;$('garage').hidden=false;preview(data.skin);ping(700)}
$('buy').onclick=()=>{
 const lv=data.ranks[skin],cost=lv?levels[lv+1]:prices[skin]
 if(lv===3||data.coins<cost)return
 data.coins-=cost;data.ranks[skin]++;save();preview(skin);ping(590);ping(880,.2,'triangle',.33,1,.1)
}
$('back').onclick=()=>{preview(data.skin);$('garage').hidden=true;$('home').hidden=false}
$('equip').onclick=()=>{if(data.ranks[skin]){data.skin=skin;save();$('back').click();ping(770)}}
$('sound').onclick=()=>{data.mute=!data.mute;if(bus)bus.gain.value=data.mute?0:.37;audio();ping(700);save();show()}
function go(){
 audio()
 skin=data.skin;save()
 game=session()
 view.build(game)
 reset();mode=$('app').dataset.m='run';x=notice=priority=lastCut=0;count=4;$('flash').textContent=''
 hud()
}
$('nextRun').onclick=()=>{data.level=(data.level+1)%courses.length;show();go()}
$('go').onclick=go;$('again').onclick=go;$('homeBtn').onclick=title;$('quit').onclick=title
function freeze(on){if(mode!=='run')return;paused=on;reset();game.p.press=false;$('stop').hidden=!on;if(engineGain)engineGain.gain.value=0;ping(450)}
$('pause').onclick=()=>freeze(true);$('resume').onclick=()=>freeze(false)
document.onvisibilitychange=()=>{if(document.hidden)freeze(true)}
window.onblur=()=>freeze(true)
cv.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
for(const b of document.querySelectorAll('#finish button')){
 let armed=false
 b.onpointerdown=()=>armed=true
 b.addEventListener('click',e=>{if(e.detail&&!armed)e.stopImmediatePropagation();armed=false},true)
}
// Two thumbs: drag anywhere to steer, hold the big button to stand on legs.
const leg=$('legBtn')
leg.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
leg.onpointerdown=e=>{if(mode!=='run'||paused||legPid!=null)return;audio();legPid=e.pointerId;hold=true;leg.setPointerCapture(legPid);leg.classList.add('on');ping(160,.18,'sine',.4,2.4);navigator.vibrate?.(12)}
const strike=$('kick')
function useKick(){
 if(mode!=='run'||paused||game.t<0)return
 if(kick(game)){audio();navigator.vibrate?.(28);hud()}
 else if(!game.p.fall&&!game.p.kick){$('flash').textContent='吃星、贴尾流加能量';notice=clock+.78;ping(240,.1)}
}
strike.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
strike.onpointerdown=e=>{e.preventDefault();useKick()}
leg.onpointermove=e=>{
 if(e.pointerId!==legPid||slid)return
 const rect=strike.getBoundingClientRect()
 if(e.clientX>rect.left&&e.clientX<rect.right&&e.clientY>rect.top&&e.clientY<rect.bottom){
  slid=true;useKick()
 }
}
leg.onpointerup=leg.onpointercancel=leg.onlostpointercapture=e=>{if(e.pointerId===legPid){legPid=null;slid=false;hold=false;leg.classList.remove('on')}}
cv.onpointerdown=e=>{if(mode!=='run'||paused||steerPid!=null)return;audio();steerPid=e.pointerId;lastX=e.clientX;cv.setPointerCapture(steerPid)}
cv.onpointermove=e=>{if(e.pointerId===steerPid){x=clamp(x+(e.clientX-lastX)*16/cv.clientWidth,-ROAD-.3,ROAD+.3);lastX=e.clientX}}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.pointerId===steerPid)steerPid=null}
window.onkeydown=e=>{if(e.code==='Escape'&&!e.repeat)freeze(!paused);if(mode!=='run'||paused)return
 if(e.code==='KeyK'&&!e.repeat)useKick()
 if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();hold=true;leg.classList.add('on')}if(e.code==='ArrowLeft'||e.code==='KeyA')key=-1;if(e.code==='ArrowRight'||e.code==='KeyD')key=1}
window.onkeyup=e=>{if(e.code==='Space'||e.code==='ArrowUp'){hold=false;leg.classList.remove('on')}else if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code))key=0}
function instruction(p,o,d){
 const wheel='#185ac5',stand='#b64314',green='#007a58',pressed=hold||p.height>.3
 const normal=p.air?'飞越中':pressed?'松手跳':'长腿'
 if(p.fall)return ['调整车身','恢复中','#b82a44']
 if(!o||d>75)return ['',normal,wheel]
 const arrow=Math.abs(o.x-p.x)<1.45?'↑ ':o.x<p.x?'← ':'→ '
 if(o.type==='s'&&p.kick>0&&!o.shot)return ['对准足球',normal,'#b33480']
 if(o.type==='s')return o.shot?['射门成功！',normal,green]:[arrow+(Math.abs(p.x-o.x)<2.35&&d<=43?'点射门 · 免费！':'对准足球'),normal,'#b33480']
 if(o.type==='i')return [arrow+'轮胎踩冰道',normal,wheel]
 if(o.type==='v')return ['跨岩浆 · 按住长腿',pressed?'按住！':'长腿',stand]
 if(o.type==='f'){
  const left=o.x<0
  if(Math.abs(p.x)<2.05)return [left?'← 蓝收腿　绿长腿 →':'← 绿长腿　蓝收腿 →',pressed?'选边':'长腿','#6135ac']
  return lowGate(o,p.x)?[pressed?'蓝门 · 松手收腿':'蓝门 · 保持轮胎着地',pressed?'快松手':'收腿',wheel]:['绿门 · 按住长腿 +2',pressed?'按住！':'长腿',green]
 }
 if(o.type==='b')return [pressed?'限高杆 · 松手收腿':'限高杆 · 保持低姿态',pressed?'快松手':'收腿',wheel]
 if(o.type==='g'){
  const {near,far}=launchZone(p)
  if(p.air)return ['飞越断桥','飞越中',green]
  if(d>far)return ['断桥 · 按住到绿区',pressed?'别松手':'按住',stand]
  if(p.height<=.31)return ['断桥 · 按住蓄腿','按住',stand]
  return [d>=near?'绿区 · 松手跳！':'快松手！','松手跳',d>=near?green:'#c8293e']
 }
 if(o.type==='w'||o.type==='j'&&o.gap<0)return [(o.type==='w'?'跨栏':'堵车')+' · 按住长腿',pressed?'按住！':'长腿',stand]
 if(o.type==='j')return [arrow+'钻缝或长腿跨',pressed?'按住！':'长腿',green]
 if(o.type==='p')return [arrow+(p.pad===p.idx?'再踩一块！':'轮胎连踩蓝带'),normal,wheel]
 return [arrow+'换道穿路锥',normal,stand]
}
function hud(){
 drawMap(game)
 const p=game.p,o=game.tests[p.idx],d=o?o.s-p.s:0,tag=$('call')
 const aim=target(game),ready=!!aim,n=aim?.list?.length
 strike.classList.toggle('ready',ready)
 strike.classList.toggle('lock',!!n)
 strike.classList.toggle('soccer',!!aim?.ball)
 strike.style.setProperty('--charge',p.energy*3.6+'deg')
 $('kickText').textContent=aim?.ball?'射门':n?'飞踢 ×'+n:ready?'冲刺':p.kick?'飞踢！':Math.floor(p.energy)+'%'
 const danger=game.left===p.place&&game.left>2
 const lead=Math.max(...game.runners.filter(c=>!c.out).map(c=>c.s))
 $('knock').hidden=!game.ko
 $('knock').classList.toggle('danger',danger)
 $('knock').textContent=game.left===2?'最终对决':clock<lastCut?'剩 '+game.left+' 辆':(danger?'末位！':'淘汰 ')+Math.max(0,Math.ceil(game.nextCut-lead))+'m'
 $('place').textContent=p.place+' / '+game.left;$('stars').textContent='★ '+p.stars
 $('line').style.transform='scaleX('+clamp(p.s/game.map.length,0,1)+')'
 $('kmh').textContent=Math.round(p.v*3.6)
 $('gauge').style.strokeDashoffset=276.5*(1-p.height)
 const [need,button,bg]=instruction(p,o,d)
 $('legTxt').textContent=button
 leg.classList.toggle('launch',button==='松手跳'&&o?.type==='g'&&d<40)
 $('height').textContent=(p.evo>=5?'巨腿 ':p.evo>=3?'超长腿 ':'腿长 ')+heights[p.evo].toFixed(1)+'m'
 ticks.forEach((el,j)=>el.classList.toggle('filled',j<p.evo))
 $('evolution').classList.toggle('max',p.evo>=5)
 tag.hidden=!need||game.t<0
 tag.textContent=need+(o&&!p.fall?'  '+Math.ceil(d)+'m':'')
 tag.style.background=bg
 $('tip').textContent=game.t<0?'左右拖动转向 · 按住长腿跨栏':o?.type==='f'&&d<72?'蓝门冲刺 / 绿门进化':aim?.ball?'免费射门 · 补能加速':n?'锁定 '+n+' 辆 · 点飞踢！':game.t<3.6&&!p.kicks?'吃星、贴尾流充能 · 满格点飞踢':p.glide?'冰面滑行加速':p.draft?'尾流充能中':p.scrape?'别蹭护栏！':''
 $('tip').hidden=!$('tip').textContent
 const cd=game.t<0?Math.ceil(-game.t):game.t<.9?0:-1
 if(cd!==count){count=cd;if(cd>0&&cd<4)ping(440,.2,'square',.25);if(cd===0)ping(880,.5,'square',.3)}
 $('count').textContent=cd>0&&cd<4?cd:cd===0?'GO!':''
 $('count').className=cd===0?'go':''
 $('flash').style.opacity=game.t<.95?0:clamp((notice-clock)*4,0,1)
 $('flash').classList.toggle('low',p.growth>1.65&&p.height>.4)
 $('wind').classList.toggle('on',p.boost>0||p.draft>0)
 if(engineGain&&!data.mute){engine.frequency.value=48+p.v*2.6+(p.boost?30:0)-(p.height>.3?25:0);engineGain.gain.value=game.t<0?.05:.09}
}
function finish(){
 mode=$('app').dataset.m='end';reset();$('wind').classList.remove('on');if(engineGain)engineGain.gain.value=0
 const p=game.p,slot=data.level+(game.ko?courses.length:0),best=data.best[slot],record=!p.out&&(!best||p.clock<best)
 const medals=settle(data,game)
 const cash=reward(p)+Math.min(5,p.hits+p.goals)+medals.length*3
 if(record)data.best[slot]=p.clock
 $('achieved').textContent=medals.length?'新勋章 · '+medals.join(' / '):'累计勋章 '+medalCount(data)+' / 18'
 data.coins+=cash;save()
 $('rank').textContent=p.out?'第 '+p.place+' 名 · 出局':p.place===1?'冠军！长腿车王':'第 '+p.place+' 名 / 8'
 $('record').textContent=(p.out?'坚持了 ':record?'新纪录！ ':'用时 ')+p.clock.toFixed(2)+' 秒'
 $('stats').textContent='最长 '+heights[p.peak].toFixed(1)+' 米　·　完美 '+p.perfect+' 次\n踢飞 '+p.hits+' 辆　·　射门 '+p.goals+' 次'
 $('nextRun').textContent='下一站 · '+courses[(data.level+1)%courses.length].name
 $('prize').textContent='金星 +'+cash+'　现有 ★ '+data.coins
 ;[392,494,587,784].forEach((n,i)=>ping(n,.4,'triangle',.43,1,i*.11))
}
let last=0
function frame(ms){
 let dt=clamp((ms-last)*.001,0,.08);last=ms
 if(!paused){
  clock+=dt
  if(mode==='run'){
   if(game.t>=0)band()
   x=clamp(x+key*dt*11,-ROAD-.3,ROAD+.3)
   const sim=game.p.impact>0?dt*.67:dt
   for(let d=sim;d>0;d-=1/90)step(game,Math.min(d,1/90),{x,hold})
   for(const e of game.signals){
    if(e.kind==='cut'){lastCut=clock+1;ping(290,.28,'triangle',.32,.4);if(priority<=clock){$('flash').textContent=e.text;notice=clock+.8}continue}
    if(e.kind==='kick'||e.kind==='goal'){
     $('flash').textContent=e.text;notice=priority=clock+.86
     ping(210,.23,'sawtooth',.2,.22);ping(600,.23,'triangle',.47,2,.09)
     if(e.kind==='goal')ping(1180,.4,'triangle',.3,1,.23)
     view.burst(clock);continue
    }
    if(e.kind==='jump'){ping(234,.31,'sine',.46,3);continue}
    if(e.kind==='star'&&!e.text){ping(1180,.09,'triangle',.18);continue}
    if(e.kind==='draft'){ping(200,.3,'sine',.12,1.6);continue}
    if(e.kind==='bump'){ping(120,.12,'square',.2,.6);navigator.vibrate?.(20);continue}
    if(e.kind==='scrape'){ping(1600,.22,'sawtooth',.06,.7);continue}
    if(clock<priority&&e.kind!=='oops')continue
    $('flash').textContent=e.text;notice=clock+.8
    if(e.kind==='evolve'){view.burst(clock);[523,659,784,1046].forEach((n,i)=>ping(n,.23,'triangle',.32,1,i*.076));notice=clock+1.22;navigator.vibrate?.(28)}
    else if(e.kind==='oops'){ping(246,.48,'sawtooth',.21,.2);navigator.vibrate?.(60)}
    else if(e.kind==='tuck')ping(580,.25,'sine',.28,.4)
    else {ping(660);ping(990,.21,'triangle',.4,1,.078);if(e.kind==='star'||e.kind==='leap')view.burst(clock)}
   }
   game.signals.length=0;hud();if(game.over)finish()
  }
  view.draw(game,clock,mode,dt)
 }
 requestAnimationFrame(frame)
}
title();requestAnimationFrame(frame)
if(location.search==='?qa')window.inspectRace=()=>game
