import {spawn,launch,tick,move,nitro,available,air,clamp,stages,direction,radial,curvature} from './orbit.mjs'
import {passcard} from './passcard.mjs'
import {track} from './drift.mjs'
import {resonance} from './resonance.mjs'
import {restore,cars,parts,stats,prices,needs,buy,tune,award} from './career.mjs'
import {targetRank,zone,fork,live} from './courses.mjs'
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const params=new URLSearchParams(location.search),qa=params.has('qa')
const key='orbit-cup-v04',preview=/^([1-9]|1[012])$/.test(params.get('stage'))
let profile=restore()
if(!preview&&!qa)try{
 profile=restore(JSON.parse(localStorage.getItem(key)||localStorage.getItem('orbit-cup-v03')||'{}'))
}catch{}
if(preview){
 const n=Number(params.get('stage'))-1
 profile.model=n>=10?2:n>=5?1:0
 profile.owned[profile.model]=true
 profile.parts=[Math.floor(n*.39),Math.floor(n*.25),Math.floor(n*.2),0]
}
function save(){if(!qa&&!preview)try{localStorage.setItem(key,JSON.stringify(profile))}catch{}}
const music=resonance(qa||profile.mute),game=track($('scene'))
let level=preview?+params.get('stage')-1:profile.unlock
let p=spawn(level),phase='home',cursor=null,elapsed=0,watch=0,count=0,frozen=false,last=performance.now(),lastHud=''
const pad=$('directions'),held=new Set()
const slots=[[2,3],[3,3],[3,2],[3,1],[2,1],[1,1],[1,2],[1,3]]
const controls=slots.map(([x,y],i)=>{
 const b=document.createElement('button')
 b.style.gridColumn=x;b.style.gridRow=y;b.dataset.wall=i
 b.setAttribute('aria-label',['地面','右下','右墙','右上','顶棚','左上','左墙','左下'][i])
 b.innerHTML='<svg viewBox="0 0 32 32" style="transform:rotate('+(-45*i)+'deg)"><path d="M16 5v21M6 16l10 10 10-10"/></svg>'
 pad.append(b);return b
})
const dots=all('#distance i')
function state(s){
 phase=s;held.clear();cursor=null;lastHud=''
 $('port').hidden=s!=='home'
 $('maps').hidden=s!=='maps';$('garage').hidden=s!=='garage'
 $('space').hidden=!['line','go','coast'].includes(s)
 $('screen').hidden=!['help','pause','result'].includes(s)
 $('tools').hidden=!['home','line','go'].includes(s)
 $('route').hidden=s!=='result';$('card').hidden=true
 $('info').hidden=s!=='home';$('pause').hidden=s==='home'
 music.set(s==='go')
}
function unlock(){if(!qa&&!profile.mute)music.init()}
function icon(){
 $('sound').setAttribute('aria-label',profile.mute?'开启声音':'静音')
 $('wave').setAttribute('d',profile.mute?'M20 12L28 20M28 12L20 20':'M20 10Q26 16 20 22M24 6Q34 16 24 26')
}
$('sound').onclick=()=>{
 profile.mute=!profile.mute
 if(!qa)music.mute(profile.mute)
 unlock();save();icon();music.fx('attach')
}
const goal=i=>targetRank(i)===1?'夺冠':'前 '+targetRank(i)+' 名'
const number=i=>String(i+1).padStart(2,'0')
const blocked=i=>!preview&&i>profile.unlock
function linkStage(b,i,grid){
 const r=profile.records[i],lock=blocked(i)
 b.classList.toggle('now',i===level)
 b.disabled=lock
 b.innerHTML='<small>'+number(i)+'　'+(lock?'未解锁':r?'第 '+r.place+' 名':goal(i))+'</small>'+stages[i].name+(grid?'<em>'+(r?r.time.toFixed(2)+' s':(stages[i].total/1000).toFixed(2)+' km')+'</em>':'')
 b.onclick=()=>{level=i;home();unlock();music.fx('attach')}
}
function home(){
 state('home');p=spawn(level,0,stats(profile));count=0
 $('garageBtn').innerHTML='改装车库　<span>◆ '+profile.credits+'</span>'
 all('#leagues button').forEach((b,i)=>linkStage(b,Math.floor(level/3)*3+i,false))
 const best=profile.records[level]
 document.querySelector('#options p').textContent=stages[level].intro
 $('fire').innerHTML='开始竞速 <i>»</i>'
 $('standing').textContent=preview?'单关试玩 · 不保存进度':best?'个人最佳　'+best.time.toFixed(2)+' 秒　·　第 '+best.place+' 名':cars[profile.model][0]+'　/　八车竞速　·　'+goal(level)+(level===11?'通关':'解锁下一关')
 draw()
}
$('mapBtn').onclick=()=>{
 state('maps')
 $('stops').replaceChildren(...stages.map((_,i)=>{const b=document.createElement('button');linkStage(b,i,true);return b}))
}
$('closeMap').onclick=home
let selected=0
function garage(){
 state('garage');p=spawn(level,0,stats(profile));p.model=selected
 const car=cars[selected],own=profile.owned[selected],clear=profile.records.length
 $('skin').firstElementChild.style.setProperty('--base',['#eeeeff','#105165','#da2638','#4a24a9','#1b1a38'][selected])
 $('skin').firstElementChild.style.setProperty('--trim',['#04daff','#31ffbb','#281c32','#de72ff','#f5b32e'][selected])
 $('balance').textContent=preview?'试玩预览':'◆ '+profile.credits+' 星币'
 all('#skin button').forEach((n,i)=>n.classList.toggle('now',i===profile.skin))
 $('fleet').replaceChildren(...cars.map(([name],i)=>{
  const b=document.createElement('button')
  b.classList.toggle('now',i===selected)
  b.innerHTML=name+'<small>'+(profile.model===i?'已出战':profile.owned[i]?'已拥有':'◆ '+cars[i][2])+'</small>'
  b.onclick=()=>{selected=i;garage();unlock();music.fx('attach')}
  return b
 }))
 $('model').textContent=car[0]+'　/　'+Math.round((46+stats({...profile,model:selected}).engine)*3.6)+' km/h'
 $('benefit').textContent=car[7]
 const equipped=profile.model===selected,locked=!own&&clear<car[1]
 $('buy').textContent=equipped?'已出战':own?'出战':preview?'试玩预览':locked?'通关第 '+car[1]+' 关':'买入 ◆ '+car[2]
 $('buy').disabled=equipped||preview||locked||!own&&profile.credits<car[2]
 const v=stats({...profile,model:selected})
 const desc=['基础 '+Math.round((46+v.engine)*3.6)+' km/h','充满 '+v.cycle.toFixed(2)+' 秒','喷射 '+v.duration.toFixed(2)+' 秒','减伤 '+Math.round(v.resist*100)+'%']
 $('parts').replaceChildren(...parts.map((name,i)=>{
  const n=profile.parts[i],cost=prices[n],b=document.createElement('button')
  if(n<5)desc[i]=[Math.round((46+v.engine)*3.6)+' → '+Math.round((46+v.engine+.78)*3.6)+' km/h',v.cycle.toFixed(2)+' → '+(v.cycle-.24).toFixed(2)+' 秒',v.duration.toFixed(2)+' → '+(v.duration+.21).toFixed(2)+' 秒',Math.round(v.resist*100)+'% → '+Math.round((v.resist+.09)*100)+'%'][i]
  const label=n===5?'已满级':clear<needs[n]?'过 '+needs[n]+' 关':'+ ◆ '+cost
  b.innerHTML='<b>'+name+'</b><div><i style="--n:'+n*20+'%"></i><small>'+desc[i]+'</small></div><span>'+label+'</span>'
  b.disabled=preview||n===5||clear<needs[n]||profile.credits<cost
  b.onclick=()=>{if(tune(profile,i)){save();unlock();music.fx('boost');garage()}}
  return b
 }))
 draw()
}
$('garageBtn').onclick=()=>{selected=profile.model;garage()}
$('back').onclick=home
$('buy').onclick=()=>{if(buy(profile,selected)){save();unlock();music.fx('win');garage()}}
for(const [i,b] of all('#skin button').entries())b.onclick=()=>{profile.skin=i;save();garage();unlock();music.fx('switch')}
function start(){
 unlock();p=spawn(level,qa?321:Date.now(),stats(profile));count=1.59;elapsed=0
 state('line');music.fx('count');draw();last=performance.now()
}
$('fire').onclick=start
function show(sub,title,body,action,yes,other,extra){
 $('sub').textContent=sub;document.querySelector('#screen h2').textContent=title
 $('body').innerHTML=body
 $('action').textContent=action;$('action').onclick=yes
 $('other').textContent=other;$('other').onclick=extra
}
$('hangar').onclick=home
$('route').onclick=()=>{
 $('card').querySelector('img').src=$('save').href=passcard(p,stages[level].name).toDataURL()
 $('card').hidden=false
}
$('close').onclick=()=>$('card').hidden=true
$('info').onclick=()=>{
 state('help')
 show('FLIGHT SCHOOL',goal(level)+'过关','<div class="steps"><b>↕</b><div>划动切墙，或直接按方向盘。弯道内侧路程更短。</div><b>180°</b><div>磁力满格，切到对面穿心弹射。大斜跳也能提速。</div><b>◎</b><div>金环和尾流积攒氮气，攒满点右下角喷射。冲刺可挤开对手。</div><b>»</b><div>蓝带加速，黄绿闪电持续提速，紫门跃迁。绿盾挡撞，绕开红墙。</div></div>','开始竞速',start,'返回',home)
}
function stop(){
 if(phase!=='go'&&phase!=='line')return
 state('pause')
 show(stages[level].name,'已暂停','<p>滑动切墙，弯道贴内圈，直道吃加速。</p><p>穿金环蓄氮气，磁力满格可向对面弹射。</p>','继续',()=>{
  state(count>0?'line':'go');last=performance.now();draw()
 },'重跑',start)
}
$('pause').onclick=stop
addEventListener('blur',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
function summary(){
 state('result')
 const {credits,bonus,record}=p.paid||{}
 const next=p.won&&level<11
 const stats=[['最高时速',Math.round(p.peak*3.6)],['重力弹射',p.shots],['超车次数',p.passes]]
 const title=p.won?level===11?'银河之王！':['','冠军！','亚军','季军'][p.place]:'第 '+p.place+' 名'
 const newCar=bonus&&cars.find(c=>c[1]===level+1)
 const desc=newCar?'车库开放购买 · '+newCar[0]:p.won?next?'下一站 · '+stages[level+1].name:'第 '+p.place+' 名 · 挑战更快纪录':goal(level)+'才能过关 · 可回主页改装'
 show(stages[level].name+(record&&!preview?'  /  新纪录':''),title,'<strong>'+p.time.toFixed(2)+' s</strong><div class="stats">'+stats.map(([k,v])=>'<span><b>'+v+'</b>'+k+'</span>').join('')+'</div><p>弯道累计'+(p.short>=0?'省下 ':'多跑 ')+Math.round(Math.abs(p.short))+' 米</p><p class="income">'+(preview?'单关试玩 · 不保存进度':'◆ +'+credits+' 星币'+(bonus?'　含首通 +'+bonus:''))+'</p><p class="ghost">'+desc+'</p>',next?'下一关':'再跑一场',next?()=>{level++;start()}:start,next&&!newCar?'重跑本关':'改装车库',next&&!newCar?start:()=>{if(next)level++;selected=newCar?cars.indexOf(newCar):profile.model;garage()})
}
function steer(dir){if(phase==='go'){move(p,dir);hud()}}
$('space').addEventListener('pointerdown',e=>{
 if(phase!=='go'||e.button!==0)return
 e.preventDefault()
 if(e.target.closest('#nitro')){nitro(p);return}
 if(cursor)return
 const b=e.target.closest('[data-wall]')
 if(b){steer(+b.dataset.wall);return}
 $('space').setPointerCapture(e.pointerId)
 cursor={id:e.pointerId,x:e.clientX,y:e.clientY}
})
function swipe(e){
 if(cursor?.id!==e.pointerId)return
 const x=e.clientX-cursor.x,y=e.clientY-cursor.y,n=available(p)
 if(Math.hypot(x,y)<(e.type==='pointerup'?13:Math.min(30,$('scene').clientWidth*(n===4?.055:.073))))return
 steer(direction(x,y,n));cursor=null
}
$('space').addEventListener('pointermove',swipe)
$('space').addEventListener('pointerup',swipe)
for(const ev of ['pointerup','pointercancel','lostpointercapture'])addEventListener(ev,e=>{if(cursor?.id===e.pointerId)cursor=null})
// Chrome may suppress the synthetic click just after a fast swipe.
addEventListener('touchend',e=>{
 if(!e.cancelable)return
 if(e.target.closest('#space')){e.preventDefault();return}
 const b=e.target.closest('button'),t=e.changedTouches[0]
 if(b&&t&&b.offsetWidth&&document.elementFromPoint(t.clientX,t.clientY)?.closest('button')===b){
   e.preventDefault();b.click()
 }
},{passive:false})
const keys={ArrowLeft:6,KeyA:6,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,ArrowDown:0,KeyS:0,KeyQ:5,KeyE:3,KeyZ:7,KeyC:1,Numpad1:7,Numpad2:0,Numpad3:1,Numpad4:6,Numpad6:2,Numpad7:5,Numpad8:4,Numpad9:3}
addEventListener('keyup',e=>held.delete(e.code))
addEventListener('keydown',e=>{
 if(e.repeat||!$('card').hidden)return
 if(e.code==='Escape'){if(phase==='pause')$('action').click();else if(['garage','maps'].includes(phase))home();else stop()}
 if(e.code==='Space'){
  e.preventDefault()
  if(phase==='home')start()
  else if(phase==='go')nitro(p)
  return
 }
 if(e.code in keys){
  e.preventDefault();let lane=keys[e.code]
  if(available(p)===8&&lane%2===0){
   for(const code of held){
    const a=keys[code]
    if(Math.abs(a-lane)===2||Math.abs(a-lane)===6){
     lane=direction(Math.sin(a*Math.PI/4)+Math.sin(lane*Math.PI/4),Math.cos(a*Math.PI/4)+Math.cos(lane*Math.PI/4),8);break
    }
   }
  }
  held.add(e.code);steer(lane)
 }
})
const ctx=$('path').getContext('2d')
function radar(){
 const s=Math.floor(p.s),f=p.route[s],vertical=level===2||level>=3&&Math.abs(f.ky)>Math.abs(f.kx)&&Math.abs(f.pitch)>.25
 ctx.clearRect(0,0,180,126)
 ctx.lineJoin=ctx.lineCap='round'
 ctx.beginPath()
 for(let i=0;i<=180;i+=3){
  const a=p.route[s+i]
  if(vertical)ctx.lineTo(16+i*.818,66-(a.y-f.y)*.318)
  else ctx.lineTo(90+((a.x-f.x)*f.right[0]+(a.z-f.z)*f.right[2])*.48,110-i*.535)
 }
 for(const [w,col] of [[17,'#6255a3'],[6,'#9abaff']]){
  ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()
 }
 ctx.fillStyle='#fff661';ctx.beginPath();ctx.arc(vertical?16:90,vertical?66:110,10,0,Math.PI*2);ctx.fill()
 $('grade').textContent=vertical?f.pitch<-.18?'俯冲':f.pitch>.18?'爬升':'前方起伏':Math.abs(f.kx)>.003?'弯道中':'前方路线'
}
function hud(){
 const n=available(p),q=radial(p),bank=curvature(p.route[Math.floor(p.s)],q.x,q.y)
 $('speed').firstElementChild.textContent=count>0?0:Math.round(p.speed*3.6)
 $('clock').textContent=p.time.toFixed(2)
 const gap=p.place===1?p.s-Math.max(...p.cars.map(c=>c.s)):Math.min(...p.cars.filter(c=>c.s>p.s||c.finish!=null).map(c=>c.s-p.s))
 $('gap').textContent=Number.isFinite(gap)&&phase==='go'?(gap<.5?'并驾齐驱':(p.place===1?'领先 ':'距前车 ')+Math.round(gap)+' m'):''
 $('gap').classList.toggle('near',p.place===1&&gap<10)
 dots.forEach((e,i)=>e.style.left=p.cars[i].s/p.total*100+'%')
 $('distance').lastElementChild.style.left=p.s/p.total*100+'%'
 $('armor').style.setProperty('--mag',Math.round(p.mag*100)+'%')
 $('armor').classList.toggle('full',p.mag>=1)
 $('charge').textContent=p.shield?'护盾':p.slip>.1?'尾流':Math.max(0,Math.ceil(p.total-p.s))+'m'
 $('count').textContent=count>0?Math.ceil(count/.53):phase==='coast'?'FINISH':''
 const cue=$('command')
 let tip=p.msg?.label||''
 if(tip==='抢到第一！'&&p.place!==1||tip.startsWith('超车 ·')&&tip!=='超车 · 第 '+p.place+' 名')tip=''
 const z=zone(level,p.s),g=p.gates[p.index],hazard=g?.items.find(a=>a.wall===p.goal)?.type
 if(count>0)tip=stages[level].name+'  ·  '+goal(level)+'过关'
 else if(g&&g.s-p.s<68&&['rock','gap','zap'].includes(hazard))tip=hazard==='rock'?'落石！换墙':hazard==='gap'?'断轨！切到对面':live(g.s,p.time)?'电网放电！':live(g.s,p.time+.6)?'电网即将通电！':'电网暂时关闭'
 else if(!tip&&z)tip=z==='pull'?'引力减速 · 弹射挣脱':'超光速推进'
 else if(!tip&&fork(level,p.s+60)>0)tip='左侧跃迁　/　右侧连喷'
 else if(!tip&&level>=3&&p.time<3.8)tip=stages[level].intro
 else if(!tip&&p.time<3.8)tip='滑动切墙 · 蓝带加速，避开红墙'
 else if(!tip&&level===0&&p.s>210&&p.s<405)tip='磁力满格时，切到对面弹射'
 else if(!tip&&level===0&&p.s>690&&p.s<804)tip='前方展开四个斜角'
 else if(!tip&&bank>.045)tip='内圈抄近路'
 else if(!tip&&p.slip>.15)tip='尾流蓄能'
 else if(!tip&&p.nitro>=1)tip='点右下角喷射'
 cue.textContent=tip;cue.style.color=p.msg?.color||'#afffff'
 const v=Math.floor(100*p.nitro)
 $('nitro').style.setProperty('--tank',v+'%')
 $('nitro').classList.toggle('ready',v===100)
 $('nitro').lastElementChild.textContent=v>=100?'喷射':'氮气 '+v+'%'
 const hash=[p.place,p.goal,n].join('/')
 if(hash!==lastHud){
  lastHud=hash;$('place').innerHTML=p.place+'<span> / 8</span>'
  $('counter').innerHTML=n+'面<small>'+number(level)+'</small>'
  controls.forEach((b,i)=>{b.hidden=n===4&&i%2===1;b.classList.toggle('here',p.goal===i)})
 }
 radar()
 const glow=$('flare')
 glow.style.opacity=p.hit||Math.max(p.warp*.8,p.boost*.105,p.bolt*.12,z?.2:0)
 glow.style.boxShadow='inset 0 0 21cqw '+(p.hit?'#ff2144':p.warp||z==='pull'?'#c963ff':'#31edff')
 $('boostlines').style.opacity=p.boost||p.warp||p.bolt||z==='hyper'?.57:0
}
function draw(dt=0){
 game.render(p,watch,dt,['home','help','garage','maps'].includes(phase),profile.skin,phase==='garage')
 if(['line','go','coast'].includes(phase))hud()
}
function advance(dt){
 if(['help','pause','result','maps'].includes(phase))return
 watch+=dt
 if(phase==='coast'){elapsed+=dt;if(elapsed>=.81){summary();return}}
 else if(phase==='line'){
  const n=Math.ceil(count/.53)
  count=Math.max(0,count-dt)
  if(!count){state('go');launch(p)}
  else if(n>Math.ceil(count/.53))music.fx('count')
 }else if(phase==='go'){
  tick(p,dt)
  music.tick(p.speed,p.flight?Math.sign(p.flight.to-p.flight.from)*air(p):0,clamp(p.boost+p.warp,0,1),p.caught)
  if(p.done){
   if(!preview){award(profile,p);save()}
   state('coast')
  }
 }
 for(const event of p.events)music.fx(event)
 p.events.length=0;draw(dt)
}
function frame(now){
 if(!frozen&&!document.hidden)advance(clamp((now-last)*.001,0,.075))
 last=now;requestAnimationFrame(frame)
}
home();icon();$('load').hidden=true
addEventListener('resize',()=>draw())
requestAnimationFrame(frame)
if(qa)window.qa={get p(){return p},get mode(){return phase},hold(){frozen=true},run:advance,draw,stats:game.stats,profile}
