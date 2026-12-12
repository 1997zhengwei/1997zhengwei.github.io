import {camera} from './photo.mjs'
import {view} from './view.mjs'
import {game,step,drag,merch} from './rules.mjs'
import {tracks,course} from './track.mjs'
import {cleared,available,resumeTour,recordSlot,restore,buy,deposit,score,models,mods} from './shop.mjs'
import {band} from './sound.mjs'
import {itemHUD} from './itemHud.mjs'
import {labels} from './battle.mjs'
const cam=camera(),$=s=>document.getElementById(s),dev=new URLSearchParams(location.search).has('qa')
const key='bluebay-v3'+(dev?'-qa':'')
let save=restore(),temporary=false
try{
 const v=localStorage.getItem(key)??localStorage.getItem(key.replace("v3","v2"))
 save=restore(v?JSON.parse(v):{muted:JSON.parse(localStorage.getItem(key.replace('v3','v1')))?.muted})
}catch{}
resumeTour(save)
function store(){try{localStorage.setItem(key,JSON.stringify(save))}catch{temporary=true}}
const audio=band(dev||save.muted),world=view($('world'))
let p,level=save.level,track=tracks[level],items=course(track),mode='home',clock=0,notice=-1,brake=null,id=null,x0=0,axis=0,freeze=false,last=performance.now(),preview=0
const power=itemHUD($)
let y0=0,swiped=false
const keys=new Set(),hand=$('finger')
for(let j=0;j<6;j++)$('pips').append(document.createElement('i'))
for(let j=0;j<8;j++)$('dots').append(document.createElement('i'))
function resetInput(){keys.clear();axis=0;hand.hidden=true;brake=id=null;$('brake').classList.remove('down')}
function change(m){
 mode=m;resetInput()
 const visible={selector:['selector'],home:['shade','home','sound'],garage:['garage'],race:['pause','race','sound'],paused:['receipt'],done:['receipt']}[m]
 for(const s of ['selector','home','race','pause','shade','receipt','sound','garage'])$(s).hidden=!visible.includes(s)
 audio.play(m==='race')
 $('hurt').hidden=$('blur').hidden=true
 last=performance.now()
}
const canBuy=()=>mods.some((m,i)=>save.wallet>=m.cost[save.levels[i]])||models.some((m,i)=>!save.owned[i]&&save.wallet>=m.price)
function records(){
 const pb=save.best[recordSlot(level,save.pro)]
 $('mapname').textContent=(level+1)+' / '+tracks.length+'　'+track.name
 $('best').textContent=(track.length/1000).toFixed(2)+' km · '+(pb?'最佳第 '+pb.rank+' 名 · '+pb.time.toFixed(2)+' s':track.forks.length+' 处岔路 · '+['入门','进阶','挑战','连阶','飞车','岔路','夜弯','巅峰'][level])
 $('cash').textContent='券 '+save.wallet
 const ready=available(save,level,true)
 $('league').disabled=!ready
 $('league').innerHTML=ready?(save.pro?'高手赛 +3券 ⇄':'普通赛 ⇄ 高手赛'):'普通赛　'+lock+' 高手赛'
 $('tagline').textContent=!ready?(level===tracks.length-1?'本站前三，解锁高手赛并完成巡回赛！':'本站前三，解锁下一站和本站高手赛！'):save.pro?'高手赛 · 完赛多拿 3 张券':'左右拖动抢购物袋，用道具冲第一！'
 $('prev').disabled=!available(save,target(-1))
 $('next').disabled=!available(save,target(1))
 $('league').classList.toggle('pro',save.pro)
 $('shop').classList.toggle('ready',canBuy())
}
function home(){
 p=game(track,items,save);p.intro=true
 change('home');records()
}
const lock='<svg viewBox="0 0 20 22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M5 11V7a5 5 0 0 1 10 0v4"/><rect x="2" y="9" width="16" height="12" rx="3" fill="currentColor"/><path stroke="white" stroke-width="2" d="M10 13v5"/></svg>'
function target(delta){
 const i=level+delta
 return cleared(save)===tracks.length?(i+tracks.length)%tracks.length:i
}
function select(delta){
 const i=target(delta)
 if(!available(save,i))return false
 level=i;save.level=level
 resumeTour(save)
 track=tracks[level];items=course(track);store();home();audio.cue('ticket');return true
}
const notes=['沿海飞跃','钟楼长街','冰湖冲刺','连环石阶','飞越货车','五连岔口','夜市急弯','云海决战']
const signs=['#009cbd','#d44923','#537adc','#c84471','#a55c25','#a74bc0','#49398e','#047c75']
for(const tr of tracks){
 const card=document.createElement('button')
 card.style.setProperty('--accent',signs[tr.id])
 card.innerHTML='<b>0'+(tr.id+1)+'　'+tr.name+'</b><small>'+notes[tr.id]+' · '+(tr.length/1000).toFixed(2)+' km</small><span></span>'
 card.onclick=()=>{if(tr.id===level)change('home');else select(tr.id-level)}
 $('stages').append(card)
}
$('atlas').onclick=()=>{
 $('className').textContent='已解锁 '+Math.min(tracks.length,cleared(save)+1)+' / '+tracks.length
 Array.from($('stages').children).forEach((c,i)=>{
  c.classList.toggle('picked',i===level)
  c.disabled=!available(save,i)
  const pro=save.pro&&available(save,i,true)
  const record=save.best[recordSlot(i,pro)]
  c.lastChild.innerHTML=c.disabled?lock+' 第 '+i+' 站普通赛前三':
   (pro?'高手':'普通')+' · '+(record?'最佳第 '+record.rank+' 名':'冲进前三')
 })
 change('selector');audio.cue('ticket')
}
$('cancelMap').onclick=()=>change('home')
function panel(message=''){
 const m=models[preview],owned=save.owned[preview]
 p.model=preview
 $('balance').textContent='券 '+save.wallet
 Array.from($('fleet').children).forEach((el,i)=>el.classList.toggle('sel',preview===i))
 $('desc').textContent=m.desc
 $('equip').disabled=preview===save.model
 $('equip').textContent=preview===save.model?'使用中':owned?'换上':'换车 '+m.price+'券'
 mods.forEach((part,i)=>{
  const row=$('parts').children[i],lv=save.levels[i],cost=part.cost[lv]
  row.querySelector('span').innerHTML=part.name+part.cost.map((_,j)=>'<i class="'+(j<lv?'lit':'')+'"></i>').join('')+'<small>'+part.detail+'</small>'
  row.lastChild.textContent=cost?'升级 '+cost+'券':'已满级'
  row.lastChild.disabled=!cost
 })
 const goal=owned?'改装全车通用 · 翻车也保留已捡的券':save.wallet>=m.price?'券够啦，换车后保留全部改装':'还差 '+(m.price-save.wallet)+' 券 · 黄色岔路金券更多'
 $('status').textContent=temporary?'浏览器未能保存，仅本次有效':message||goal
}
function garage(){
 p=game(track,items,save);p.intro=true;p.garage=true;preview=save.model
 change('garage');panel()
}
function purchase(type,i){
 const price=type==='cart'?(save.owned[i]?0:models[i].price):mods[i].cost[save.levels[i]]
 if(!buy(save,type,i)){panel('还差 '+(price-save.wallet)+' 张券，走黄色岔路多攒券！');return}
 store();panel(type==='cart'?'已换上'+models[i].name:mods[i].name+'升到 '+save.levels[i]+' 级！')
 audio.cue('buy')
}
models.forEach((m,i)=>{
 const el=document.createElement('button');el.textContent=m.name
 el.style.setProperty('--paint',['#fcad30','#1dc6a6','#ff584d'][i])
 el.onclick=()=>{preview=i;panel();audio.cue('ticket')};$('fleet').append(el)
 const row=document.createElement('div');row.innerHTML='<span></span><button></button>'
 row.lastChild.onclick=()=>purchase('part',i);$('parts').append(row)
})
$('equip').onclick=()=>purchase('cart',preview)
$('shop').onclick=$('tune').onclick=garage
$('back').onclick=home
$('prev').onclick=()=>select(-1);$('next').onclick=()=>select(1)
$('league').onclick=()=>{if(!available(save,level,true))return;save.pro=!save.pro;store();records();audio.cue('ticket')}
function race(){
 if(!available(save,level,save.pro))return
 cam.reset();p=game(track,items,save)
 notice=-1;change('race');audio.cue('go');hud()
}
function row(a,b){return '<div><span>'+a+'</span><b>'+b+'</b></div>'}
function sheet(end=false){
 change(end?'done':'paused')
 const good=end&&p.complete
 $('route').textContent=track.name+' · '+(p.pro?'高手赛':'普通赛')
 $('snap').hidden=!end||!cam.available;$('tune').hidden=!end
 $('tune').classList.toggle('ready',canBuy())
 document.querySelector('h2').textContent=!end?'中途歇脚':good?(p.rank===1?'冠军到货！':'第 '+p.rank+' 名到站！'):'人到货没到'
 $('reason').textContent=temporary?'存储不可用，本次有效':!end?'退出也能保留已捡到的券':good?(p.record?'刷新个人最快纪录！':p.rank===1?'带着 '+p.cargo+' 件宝贝冲线！':'贴近前车吃尾流，走青色岔路加速'):'已捡的券都在，下次试试走领券道补货'
 $('rows').innerHTML=row(good?'完赛积分':'已跑距离',good?score(p)+' 分':Math.floor(p.s)+' / '+track.length+' m')+row('用时 · 剩余商品',p.time.toFixed(2)+' s · '+p.cargo+' / 6')+row('极速 · 最远飞跃',Math.round(p.peak*3.6)+' km/h · '+p.best.toFixed(1)+' m')+row('道具使用 / 命中',p.used+' 次 / '+(p.bananaHits+p.pushHits+p.paperHits)+' 次')+row('途中捡券','+'+p.tickets)+(good?row('名次奖励'+(p.pro?'（含高手奖）':'')+' · 保货奖','+'+(p.prize-p.cargoReward)+' · +'+p.cargoReward):'')
 $('sum').innerHTML='<span>本趟 +'+(p.tickets+p.prize)+' 券</span><b>余额 '+save.wallet+' 券</b>'
 $('retry').textContent=end?'再冲一次':'继续下坡'
 const next=target(1),canGo=good&&available(save,next)
 $('onward').hidden=!canGo
 $('onward').textContent=level===tracks.length-1?'再巡一轮':p.pro&&!available(save,next,true)?'下站普通赛':'下一站'
 $('again').classList.toggle('split',!!canGo)
 $('reason').classList.toggle('unlock',!!p.unlocked)
 if(end&&!temporary){
  if(p.unlocked){
   $('reason').textContent=cleared(save)===tracks.length?'八站全通！全部高手赛已解锁':'解锁'+tracks[level+1].name+'和本站高手赛！'
   audio.cue('buy')
  }else if(!available(save,level,true)){
   $('reason').textContent=(good?'再追 '+(p.rank-3)+' 名！':'保住商品冲线！')+(level===tracks.length-1?'前三解锁高手赛':'前三解锁下一站和高手赛')
  }
 }
}
function pop(text,d=.8){
 $('pop').textContent=text;notice=p.time+d
 $('pop').animate([{transform:'translateY(6px) scale(.8)'},{transform:'translateY(-3px) scale(1.07)'},{transform:'none'}],220)
}
function hud(){
 $('goods').textContent=p.cargo
 ;[...$('pips').children].forEach((el,i)=>el.classList.toggle('on',i<p.cargo))
 $('zone').textContent=track.areas[track.district(p.s)]
 $('remain').textContent=Math.ceil(track.length-p.s)+' m'
 $('lane').firstChild.style.width=p.s/track.length*100+'%'
 ;[...p.bots,p].forEach((r,i)=>{
  const dot=$('dots').children[i];dot.style.left=r.s/track.length*100+'%';dot.hidden=!!r.launch
 })
 $('timer').textContent=p.time.toFixed(1)+'s'
 if($('rank').dataset.n!==String(p.rank)){
  $('rank').dataset.n=p.rank;$('rank').innerHTML='<b>'+p.rank+'</b> / 8'
  $('rank').animate([{transform:'scale(1.24)'},{transform:'none'}],210)
 }
 $('shield').hidden=!p.shield;$('shield').textContent='防撞 × '+p.shield
 $('mph').textContent=Math.round(p.speed*3.6)
 $('coupons').textContent='券 +'+p.tickets
 $('refill').textContent='补货 '+p.pickups%12+' / 12'
 const ahead=p.bots.filter(b=>!b.launch&&b.s>p.s).sort((a,b)=>a.s-b.s)[0]
 const second=p.bots.filter(b=>!b.launch&&b.s<=p.s).sort((a,b)=>b.s-a.s)[0]
 $('gap').textContent=ahead?(ahead.complete?'前车已冲线':'距前车 '+Math.ceil(ahead.s-p.s)+' m'):second?'领先 '+Math.floor(p.s-second.s)+' m':'对手已出局'
 $('gap').hidden=p.done||p.launch>0||p.s<32
 $('blur').hidden=p.speed<29
 $('hurt').hidden=p.hit<=0;$('hurt').style.opacity=p.hit
 $('pop').hidden=p.time>=notice
 $('pause').hidden=$('brake').hidden=p.launch>0||p.done
 const leg=p.splits.length-1,split=save.best[recordSlot(level,save.pro)]?.splits?.[leg],diff=p.splits[leg]-split
 $('delta').hidden=!split||p.time-p.splits[leg]>2.7||p.done||p.launch>0
 if(!$('delta').hidden){
  $('delta').textContent='对比最佳  '+(diff>0?'+':'')+diff.toFixed(2)+' 秒'
  $('delta').style.color=diff>0?'#ffb8a0':'#a8ffb2'
 }
 const f=track.forks[p.fork],choose=f&&!p.side&&f.s-p.s<76&&!p.launch
 $('choice').hidden=!choose
 if(choose){$('pop').hidden=true;$('gap').hidden=true;$('delta').hidden=true}
 if(choose&&$('choice').dataset.side!==String(f.fast)){
  $('choice').dataset.side=f.fast
  $('choice').innerHTML=[-1,1].map(k=>'<b class="'+(k===f.fast?'fast':'')+'">'+(k<0?'‹ ':'')+(k===f.fast?'加速':'领券')+(k>0?' ›':'')+'</b>').join('')
 }
 const ramp=p.items.find(o=>o.k==='ramp'&&o.s>p.s&&o.s<p.s+38&&(!p.side||p.side*o.d>0))
 const steps=track.stairs.find(([s])=>s>p.s&&s-p.s<36)
 const cue=p.launch||p.done||choose?'':p.held&&p.time-p.bagTime<2.2?'点道具按钮，或上划使用':p.s<18?'↔　左右拖动，撞紫色袋子':!p.used&&!p.held&&p.s<80?'左右拖动，躲开障碍':p.s<125&&p.cargo<6?'蓝电和金券都能补货':p.side?(p.fast?(p.s<f.s+45?'加速道 · 对准跳台！':p.draft?'尾流加速！':''):'领券道 · 追着金券跑'):ramp?(ramp.d===0?'居中':ramp.d>0?'靠右':'靠左')+'上跳台，飞越障碍':p.draft?'尾流加速！':p.s>track.length-80?'穿过拱门就到啦':steps?(steps[2]<0?'左':'右')+'侧台阶 · 颠簸加速':p.cargo===1?'只剩最后一件！':''
 $('instruct').hidden=!cue;$('instruct').textContent=cue
 power.show(p)
}
$('snap').onclick=()=>{
 const data=cam.write(p,score(p));$('savephoto').href=data
 document.querySelector('#postcard img').src=data;$('postcard').hidden=false
}
$('close').onclick=()=>{$('postcard').hidden=true}
function advance(dt){
 if(mode!=='race')return
 const u={turn:axis||Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),brake:brake!==null||keys.has('Space')||keys.has('ArrowDown')}
 for(let left=dt;left>1e-7&&!p.done;left-=1/100)step(p,u,Math.min(left,1/100))
 if(p.paid<p.tickets||p.done&&!p.settled){deposit(save,p);store()}
 for(const e of p.events){
  audio.cue(e.type)
  if(e.type==='bag')pop('获得 '+labels[e.item],1.12)
  if(e.type==='banana')pop('香蕉皮已放下')
  if(e.type==='magnet')pop('金券都过来！')
  if(e.type==='cola')pop('可乐喷射！')
  if(e.type==='giant')pop('购物车变大！')
  if(e.type==='empty')pop('暂无目标 · 撞新袋可换')
  if(e.type==='dodge')pop('躲开了！')
  if(e.type==='miss')pop('前车躲开了')
  if(e.type==='wrapped')pop('被卷纸缠住了！')
  if(e.type==='peelHit')pop('后车踩到香蕉皮！',1.1)
  if(e.type==='paperHit')pop('缠住前车！',1.12)
  if(e.type==='slipped')pop('踩到香蕉皮！')
  if(e.type==='shove')pop('挤开对手！')
  if(e.type==='shoved')pop('被大车挤开了！')
  if(e.type==='hit')pop((e.loss===2?'货车撞掉两件':merch[p.cargo]+'飞了')+'  −'+e.loss)
  if(e.type==='finish')pop('第 '+p.rank+' 名！',2)
  if(e.type==='refill')pop('集满 12 个 · 补货 +1',1.45)
  if(e.type==='guard')pop('挡住了！')
  if(e.type==='fast')pop('极速通道！')
  if(e.type==='collect')pop('金券大放送！')
  if(e.type==='jump')pop('起飞！')
  if(e.type==='ticket')$('coupons').animate([{transform:'scale(1.24)'},{transform:'scale(1)'}],210)
  if(e.type==='land')pop('飞了 '+e.distance.toFixed(1)+' 米',1.15)
  if(e.type==='skid')pop('香蕉皮！')
  if(e.type==='spill'){resetInput();pop('人先飞了！',2.5)}
 }
 p.events.length=0

 hud()
 if(p.complete){
  if(p.endClock==null)p.endClock=clock
  if(clock-p.endClock>1.03)sheet(true)
 }else if(p.done)sheet(true)
}
function wave(){$('wave').setAttribute('d',audio.muted?'M21 11l9 10M30 11l-9 10':'M21 11Q26 16 21 21M25 7Q34 16 25 25')}
$('play').onclick=race
$('onward').onclick=()=>{if(mode==='done'&&p.complete&&select(1))race()}
$('pause').onclick=()=>sheet()
$('retry').onclick=()=>{if(mode==='paused'){change('race');hud()}else race()}
$('exit').onclick=home

$('sound').onclick=()=>{audio.mute(!audio.muted);save.muted=audio.muted;store();wave();audio.cue('go')}
addEventListener('pointerdown',e=>{
 if(!dev)try{audio.init()}catch{}
 if(mode!=='race'||p.launch||p.done)return
 const button=e.target.closest('button')
 if(button?.id==='power'&&p.held){
  power.activate(p);e.preventDefault();return
 }
 if(button&&button.id!=='power'){
  if(button.id==='brake'&&brake===null){
   brake=e.pointerId;button.setPointerCapture(brake);button.classList.add('down');audio.cue('brake')
  }
  return
 }
 if(id!==null)return
 const r=$('race').getBoundingClientRect()
 id=e.pointerId;x0=e.clientX;y0=e.clientY;swiped=false
 $('race').setPointerCapture(id)
 hand.hidden=false
 hand.style.left=(r.width*.398)+'px';hand.style.top=(r.height*.887)+'px'
 hand.firstChild.style.transform='none'
})
addEventListener('pointermove',e=>{
 if(id!==e.pointerId)return
 if(!swiped&&p.held&&y0-e.clientY>Math.max(48,$('race').clientHeight*.095)){
  swiped=true;power.activate(p)
 }
 if(!p.held){y0=e.clientY;swiped=false}
 axis=drag((e.clientX-x0)/$('race').clientWidth)
 hand.firstChild.style.transform='translateX('+axis*hand.clientWidth*.4+'px)'
})
for(const t of ['pointerup','pointercancel','lostpointercapture'])addEventListener(t,e=>{
 if(id===e.pointerId){id=null;axis=0;hand.hidden=true}
 if(brake===e.pointerId){brake=null;$('brake').classList.remove('down')}
})
addEventListener('keydown',e=>{
 if(e.repeat)return
 if(e.code==='Space'&&mode==='race')e.preventDefault()
 if(mode==='race'&&e.code==='KeyE')power.activate(p)
 keys.add(e.code)
 if(e.code==='Escape'&&mode==='race'&&!p.done&&!p.launch)sheet()
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{if(mode==='race'&&!p.done&&!p.launch)sheet()})
document.onvisibilitychange=()=>{if(document.hidden&&mode==='race'&&!p.done&&!p.launch)sheet()}
function draw(dt){
 clock+=dt;world.render(p,clock,dt);if(mode==='race')cam.frame($('world'),p);audio.tick(p.speed)
}
function loop(t){
 const dt=Math.min(.1,Math.max(0,(t-last)/1e3));last=t
 if(!freeze&&mode!=='paused'&&mode!=='done'){advance(dt);draw(dt)}
 requestAnimationFrame(loop)
}
home();wave();draw(0);$('loading').hidden=true
if(dev)window.qa={get p(){return p},get save(){return save},get mode(){return mode},measure:world.measure,hold(v=true){freeze=v},run(t=0){advance(t);draw(.3)},render:draw}
requestAnimationFrame(loop)

// A WebView may suppress the synthetic click directly after a long steering gesture.
addEventListener('touchend',e=>{
 const b=e.target.closest('button')
 if(!b||b.id==='power'||b.id==='brake'||!e.cancelable||!b.offsetWidth)return
 const finger=e.changedTouches[0]
 if(!finger||document.elementFromPoint(finger.clientX,finger.clientY)?.closest('button')!==b)return
 e.preventDefault()
 b.click()
},{passive:false})


