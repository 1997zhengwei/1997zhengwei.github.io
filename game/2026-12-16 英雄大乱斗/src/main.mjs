import {start,tick,heroes,maps,catchable,dist,HP,ready,ratings,dimensions} from './match.mjs'
import {draw,color,portraits,timeScale} from './view.mjs'
const $=id=>document.getElementById(id)
let id=2,m=0,r=null,mode='menu',wins=0,sound=true,ac,clock=0,bank=0,outro=0
try{wins=Number(localStorage.rumbleWins)||0;sound=localStorage.rumbleMuted!=='1'}catch{}
function beep(freq=400,len=.09,volume=.08,end=120){
 if(!sound)return
 try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume()
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='triangle';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(ac.destination);o.start();o.stop(t+len)}catch{}
}
let advance=false,progress=[0,0,0,0,0]
try{const saved=JSON.parse(localStorage.rumbleTour6);if(Array.isArray(saved)&&saved.length===5)progress=saved}catch{}
// Old saves record which maps had gold, not the distribution of repeat wins.
let cups=progress.map(v=>Number(v===2))
try{
 const saved=JSON.parse(localStorage.rumbleMapWins)
 if(Array.isArray(saved)&&saved.length===maps.length&&saved.every(v=>Number.isSafeInteger(v)&&v>=0))cups=saved
}catch{}
const totalCups=()=>cups.reduce((a,b)=>a+b,0)
wins=Math.max(wins,totalCups())
const legacy=wins-totalCups()
const unlocked=i=>!i||progress[i-1]>0
function panel(title,subtitle,note,mode){
 const box=$('compare')
 box.querySelector('h3').textContent=title
 box.querySelector('p').textContent=subtitle
 box.querySelector('small').textContent=note
 $('rows').className=mode
 box.hidden=false
}
$('record').onclick=()=>{
 panel('地图奖杯','累计夺冠 '+wins+' 次',legacy?'另有 '+legacy+' 次旧版夺冠未记录地图，已计入总数':'点地图切换场地，单独夺冠可获得奖杯','trophies')
 $('rows').replaceChildren()
 maps.forEach(([name],i)=>{
  const row=document.createElement('button')
  row.classList.toggle('current',i===m)
  row.innerHTML='<b>'+ (i+1)+'　'+name+'</b><span>'+(cups[i]?'🏆 '+cups[i]+' 次':unlocked(i)?'0 次':'未解锁')+'</span>'
  row.onclick=()=>{map(i);$('compare').hidden=true}
  $('rows').appendChild(row)
 })
}
function compare(){
 panel('英雄能力对比','每人 20 星 · 单项最高 5 星','控制影响眩晕时长，抗飞减少被击退距离','')
 $('compare').hidden=false
 $('rows').innerHTML='<div><b>选手</b>'+dimensions.map(d=>'<span>'+d+'</span>').join('')+'</div>'
 heroes.forEach(([n],i)=>{
 const row=document.createElement('button')
 row.innerHTML='<b>'+n+'</b>'+ratings[i].map(v=>'<span class="s'+v+'">'+v+'★</span>').join('')
 row.classList.toggle('current',i===id)
 row.onclick=()=>{pick(i);$('compare').hidden=true}
 $('rows').appendChild(row)
 })
}
$('rating').onclick=compare
$('close').onclick=()=>$('compare').hidden=true
function show(){
 $('record').textContent='总夺冠 '+wins+' 次 ›';$('sound').textContent=sound?'♫':'×'
 $('rating').innerHTML=ratings[id].map((v,i)=>'<span>'+dimensions[i]+'</span><b>'+'★'.repeat(v)+'<i>'+'★'.repeat(5-v)+'</i></b>').join('')+'<strong>共 20 ★　对比 ›</strong>'
 $('hero').textContent=heroes[id][0];$('ability').textContent=heroes[id][1];$('ability').style.background=heroes[id][3];$('desc').textContent=heroes[id][2].replace('，','\n').replace('震飞周围的对手','震飞周围对手').replace('飞盾连续弹向三名对手','飞盾连续弹向\n三名对手').replace('三秒内反弹受到的攻击','三秒内反弹\n受到的攻击')
 $('arena').textContent=(progress[m]===1?'✓ ':unlocked(m)?'':'🔒 ')+maps[m][0]
 $('cups').textContent=unlocked(m)?'🏆 '+cups[m]+' 次':''
 $('rule').textContent='第 '+(m+1)+' 关 · '+maps[m][1]
 $('start').innerHTML=unlocked(m)?'开　战 <i>»</i>':'先挑战第 '+(progress.indexOf(0)+1)+' 关 ›'
 $('start').classList.toggle('locked',!unlocked(m))
 ;[...$('dots').children].forEach((b,i)=>b.classList.toggle('on',i===id))
}
function pick(i){id=(8+i)%8;beep();show()}
heroes.forEach(([name,,,col],i)=>{let b=document.createElement('button');b.style.setProperty('--tint',col);b.ariaLabel=name;b.onclick=()=>pick(i);$('dots').appendChild(b)})
portraits($('dots').children)
function map(i){m=(i+5)%5;color(m);beep();show()}
$('prev').onclick=()=>map(m-1);$('next').onclick=()=>map(m+1)
$('sound').onclick=()=>{sound=!sound;try{localStorage.rumbleMuted=sound?'0':'1'}catch{}beep();show()}
let keys=new Set(),u={},joy,hand,swipe
function reset(){keys.clear();u={x:0,z:0,down:false};joy=hand=swipe=null;$('stick').style.transform=''}
function switchTo(s){mode=s;reset();$('menu').hidden=$('top').hidden=s!=='menu';$('play').hidden=s!=='play';$('modal').hidden=s==='play'||s==='menu'}
function begin(test=false){
 if(!(dev&&test===true)&&!unlocked(m))map(progress.indexOf(0))
 r=start(id,m);clock=1.7;bank=0;outro=1.5;switchTo('play');beep(230,.28,.14,650);update()
}
function pause(){
 if(mode!=='play')return
 $('retry').hidden=true;switchTo('pause');$('title').textContent='暂停';$('ribbon').textContent=maps[m][0];$('detail').innerHTML='每人 150 血，血空或出界淘汰<br>轻点追击，长按瞄准，松开重击<br>靠近冒星对手自动抓，点「扔」抛出<br>每局扒边一次，点回场自救<br>绝招需满怒 · 冷却 8 秒<br>键盘 WASD 移动 · 空格攻击 · Q 绝招'
 $('again').textContent='继续'
}
function finish(){
 switchTo('end')
 const p=r.p,won=r.rank===1&&!r.tie,passed=r.rank<=3
 advance=passed&&m<4
 if(won){wins++;cups[m]++}
 if(passed){
  progress[m]=Math.max(progress[m],won?2:1)
  try{localStorage.rumbleMapWins=JSON.stringify(cups);localStorage.rumbleWins=wins;localStorage.rumbleTour6=JSON.stringify(progress)}catch{}
 }
 $('title').textContent=r.tie?'并列第一':won?'擂台之王':'第 '+r.rank+' 名'
 $('ribbon').textContent=heroes[id][0]+'　·　'+maps[m][0]
 const cause={ring:'掉出擂台',hp:'血量归零',ice:'掉进碎冰区',lava:'岩浆喷发',laser:'激光命中'}
 const outcome=r.timeout?'时间到 · 按血量、淘汰数排名':r.tie?'同时出局 · 血量与淘汰数相同':won?(p.out?'同时出局 · 排名胜出':'最后留场 · 获得奖杯'):cause[p.cause]||'本局结束'
 $('detail').innerHTML=outcome+(won?'<br>🏆 本图夺冠 '+cups[m]+' 次':'')+'<br>淘汰 '+p.ko+' 人　·　剩 '+Math.ceil(p.hp)+' 血　·　'+Math.ceil(r.t)+' 秒<br>'+(advance?'晋级 → '+maps[m+1][0]:passed?'五关挑战完成！':'进入前三名即可晋级')
 $('retry').hidden=!advance
 $('again').textContent=advance?'下一关':'再来一局';beep(won?440:320,.5,.18,won?960:60)
}
$('start').onclick=begin;$('pause').onclick=pause
$('retry').onclick=begin
$('again').onclick=()=>{if(mode==='pause')return switchTo('play');if(advance)map(m+1);begin()}
$('back').onclick=()=>{r=null;switchTo('menu');show()}
function move(e){
 if(!joy||joy.id!==e.pointerId)return
 let x=e.clientX-joy.x,z=e.clientY-joy.y,s=$('pad').clientWidth*.32,d=Math.max(s,Math.hypot(x,z))
 joy.dx=x/d;joy.dz=z/d;$('stick').style.transform='translate('+x*s/d+'px,'+z*s/d+'px)'
}
$('game').onpointerdown=e=>{
 let b=e.target.closest('button')
 if(mode==='menu'&&!b){swipe=e.clientX;return}
 if(mode!=='play')return
 if(b&&b.id==='pause')return
 e.target.setPointerCapture(e.pointerId)
 if(b?.id==='fight'){hand=e.pointerId;u.down=true}
 else if(b?.id==='super')u.power=true
 else if(!joy){
 let a=$('pad').getBoundingClientRect(),inside=e.clientX>a.left&&e.clientX<a.right&&e.clientY>a.top&&e.clientY<a.bottom
 joy={x:inside?a.left+a.width/2:e.clientX,y:inside?a.top+a.height/2:e.clientY,id:e.pointerId};move(e)
 }
}
window.onpointermove=move
window.onpointerup=window.onpointercancel=e=>{
 if(swipe!=null&&mode==='menu'&&Math.abs(e.clientX-swipe)>40)pick(id+Math.sign(swipe-e.clientX))
 swipe=null
 if(e.pointerId===hand){u.down=false;u.tap=e.type==='pointerup';hand=null}
 if(e.pointerId===joy?.id){joy=null;$('stick').style.transform=''}
}
window.oncontextmenu=e=>e.preventDefault()
window.onkeydown=e=>{
 if(e.repeat)return
 if(!$('compare').hidden){if(e.code==='Escape')$('compare').hidden=true;return}
 if(e.code==='Escape'){if(mode==='pause')switchTo('play');else pause();return}
 if(mode==='menu'&&['ArrowLeft','ArrowRight'].includes(e.code)){pick(id+(e.code==='ArrowRight'?1:-1));return}
 if(mode!=='play'){if(e.code==='Enter'&&mode!=='pause'){if(mode==='end')$('again').click();else begin()};return}
 e.preventDefault();keys.add(e.code)
 if(e.code==='Space')u.down=true
 if(e.code==='KeyQ')u.power=true
}
window.onkeyup=e=>{keys.delete(e.code);if(mode==='play'&&e.code==='Space'){u.down=false;u.tap=true}}
document.onvisibilitychange=()=>{if(document.hidden)pause()}
window.onblur=pause
function update(){
 let p=r.p,n=r.all.filter(q=>!q.out).length
 $('alive').textContent='在场 '+n+'/8';$('ko').textContent='淘汰 '+p.ko;$('life').textContent='♥ '+Math.ceil(p.hp)+' / '+HP;$('life').classList.toggle('low',p.hp<=45)
 const near=r.all.some(q=>catchable(p,q))
 const throwing=p.carry&&!p.heavy
 const punch=p.edge?'回场':throwing?'扔':p.charge>.96?'松手':'攻击'
 if($('fight').firstChild.nodeValue!==punch)$('fight').firstChild.nodeValue=punch
 $('fight').classList.toggle('throwing',!!throwing||!!p.edge)
 $('fight').lastElementChild.textContent=p.edge?'快点！':throwing?'点击抛出':p.charge>.2?'重击':'长按蓄力'
 $('fight').style.background=p.charge?'linear-gradient(0deg,#ff9633 '+Math.floor(p.charge*100)+'%,#ed4934 0)':''
 const blocked=p.carry||p.held||p.edge||p.spawn||p.stun||p.jump||p.dash||p.out
 $('super').lastElementChild.textContent=p.ultCD?Math.ceil(p.ultCD-1e-8)+'秒':blocked?'稍候':ready(p)?'就绪':Math.floor(p.energy)+'%'
 $('super').classList.toggle('ready',ready(p)&&!blocked)
 $('rage').style.width=p.energy+'%'
 $('tip').textContent=clock>0?maps[m][0]+' · '+Math.ceil(clock):p.spawn?'即将回场':p.edge?'点回场，爬回来！':p.held?'被抓住了！':p.carry?(p.heavy?'狂暴举摔！':'摇杆瞄准 · 点「扔」'):r.warning?r.warning:p.charge>.96?'松开重击！':p.charge>.22?'摇杆瞄准 · 松开重击':near?'靠近冒星对手，自动抓取':r.t<4?'轻点追击 · 长按重击':p.hp<=HP*.3&&Math.hypot(p.x,p.z)>r.R-2.5?'残血！离边远点':ready(p)&&!blocked?'绝招就绪 · '+heroes[id][1]:r.R<8?'缩圈中　·　'+Math.ceil(90-r.t)+' 秒':'打出星星 · 靠近自动抓'
}
let last=performance.now(),dev=/[?&]dev\b/.test(location.search)
function frame(now){
 let dt=Math.min(.075,(now-last)*.001);last=now
 if(!dev||!window.__g.hold)step(dt)
 else if(window.__g.freeze){if(r&&mode==='play')step(1e-6);else if(mode==='menu')draw(null,id,dt)}
 requestAnimationFrame(frame)
}
function step(dt){
 if(mode==='play'){
 let k=(a,b)=>+(keys.has(a)||keys.has(b))
 u.x=joy?.dx??k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')
 u.z=joy?.dz??k('KeyS','ArrowDown')-k('KeyW','ArrowUp')
 let d=Math.max(1,Math.hypot(u.x,u.z));u.x/=d;u.z/=d
 if(dev&&window.__g.in)Object.assign(u,window.__g.in)
 if(clock>0){clock-=dt;if(clock<=0)beep(660,.2,.13,990)}
 else{
 bank+=dt*(r.slow>0?.35:.87)*timeScale()
 while(bank>=1/60&&!r.over){let frozen=r.stop>0;if(dev&&window.__g.bot)window.__g.bot(u);tick(r,u,1/60);if(!frozen)u.tap=u.power=false;bank-=1/60}
 for(let e of r.events)if(e.type==='hit'||e.type==='out'||e.type==='finish')beep(e.type==='hit'?165:440,.15,e.player?.18:.06,48);else if(e.type==='power')beep(185,.28,.1,930)
 }
 update()
 if(r.over&&(outro-=dt)<=0)finish() // v0.4: short slow-mo outro (view only) before the result card
 }
 if(!['pause','end'].includes(mode)){draw(r,id,dt);if(r)r.events.length=0}
}
// ?dev: deterministic driver for screenshots (seeded bots, manual frame stepping). Rules untouched.
if(dev)window.__g={hold:true,
 get r(){return r},get mode(){return mode},
 menu(hero=id,map_=m){id=hero;map(map_);r=null;switchTo('menu');show();step(1/60)},
 begin(hero=id,map_=m,seed=7){id=hero;map(map_);let s=seed;begin(true);r=start(id,m,()=>(s=(s*16807)%2147483647)/2147483647);clock=0},
 tick(sec=1,input={},fps=30){this.in=input;for(let i=0;i<Math.round(sec*fps);i++)step(1/fps);this.in=null},
 set(o){Object.assign(r.p,o)},
 // the sim.mjs 'chase' player, evaluated per rules tick so runs are identical across view versions
 bot(u){let p=r.p,q=r.all.filter(q=>q!==p&&!q.spawn&&!q.edge&&!q.out&&!q.held).sort((a,b)=>dist(a,p)-dist(b,p))[0],d=q?dist(p,q):0
  let a=Math.hypot(p.x,p.z)>r.R-1.7?Math.atan2(-p.x,-p.z):q?Math.atan2(q.x-p.x,q.z-p.z):0,k=d>1.8?1:0
  Object.assign(u,{x:Math.sin(a)*k,z:Math.cos(a)*k,tap:p.edge>0||d<2.4,down:false,power:ready(p)&&d<3})},
 until(t,fps=30){for(let i=0;i<3000&&r.t<t&&!(r.over&&mode!=='play');i++)step(1/fps)}}
if(dev){let q=new URLSearchParams(location.search)
 if(q.has('shot')){let g=window.__g
  if(q.get('shot')==='menu')g.menu(+q.get('hero')||0,+q.get('map')||0)
  else{g.begin(+(q.get('hero')??2),+q.get('map')||0,+q.get('seed')||7);g.until(+q.get('t')||4);if(q.has('charge')){let b=g.bot;g.bot=null;g.tick(+q.get('charge'),{x:0,z:0,down:true,tap:false});g.bot=b}}
  g.freeze=true}}
color(m);show();requestAnimationFrame(frame)
