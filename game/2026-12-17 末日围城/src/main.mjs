import {heroes,bosses,fresh,buy,select,tick,maxHP,atk,costs} from './world.mjs'
import {draw} from './view.mjs'
const $=s=>document.getElementById(s),key='citySiege01'
let g=fresh(),started=false,silent=false,screen='home',panel='',ac,writeFail=false
try{const save=JSON.parse(localStorage.getItem(key));if(save){g=save.g;started=save.started;silent=save.silent}}catch{}
function save(){
 try{localStorage.setItem(key,JSON.stringify({g:{...g,fx:[]},started,silent}))}catch{writeFail=true}
}
function tone(f,end=160,len=.1){
 if(silent)return
 try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume()
 const o=ac.createOscillator(),a=ac.createGain();o.type='triangle';o.connect(a);a.connect(ac.destination)
 o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,ac.currentTime+len);a.gain.value=.14;a.gain.exponentialRampToValueAtTime(.001,ac.currentTime+len);o.start();o.stop(ac.currentTime+len)}catch{}
}
let u={},keys=new Set(),holds=new Map(),joy=null
function reset(){u={x:0,z:0};keys.clear();holds.clear();joy=null;$('stick').firstChild.style.transform=''}
function show(s){
 screen=s;panel='';reset();$('home').hidden=s!=='home';$('battle').hidden=s==='home';$('overlay').hidden=true
 $('summary').innerText=started?'第 '+g.wave+' 波　 /　最佳连杀 '+g.best+'　 /　金币 '+g.coins:'四位英雄　 ✦　 一座城　 ✦　 无限尸潮'
 $('start').innerText=started?'继续战斗　»':'进入战场　»'
 if(s==='play')update()
}
function open(type){
 reset();save();panel=type;$('overlay').hidden=false
 const c=$('content');$('close').innerText=screen==='play'?'继续战斗':'返回首页'
 if(type==='store'){
 $('title').innerText='英雄基地　● '+g.coins
 c.innerHTML=heroes.map(([name,,price,,,,a,b,desc,clr],i)=>{
 const l=g.lv[i],cost=l?costs[l-1]:price,locked=i&&!g.lv[i-1]
 return '<div class="card" style="--c:'+clr+'"><div><strong>'+name+'</strong>　'+(l?'Lv.'+l:'待招募')+'<small>生命 '+maxHP(g,i,l||1)+'　攻击 '+atk(g,i,l||1)+'　击杀 '+g.record[i]+'</small><small>'+a+' · '+b+'</small><small>'+desc+'</small></div><button data-buy="'+i+'" '+(locked||cost==null||cost>g.coins||g.dead?'disabled':'')+'>'+(l===10?'满级':locked?'未解锁':l?'升级':'招募')+'<small>'+(cost?'● '+cost:'★')+'</small></button></div>'
 }).join('')+'<small>依次招募 · 3 / 5 级强化招式 · 7 级加速 · 10 级减冷却</small>'
 for(const b of c.querySelectorAll('button'))b.onclick=()=>{if(buy(g,+b.dataset.buy)){tone(350,1100,.35);open('store')}}
 }else if(type==='guide'){
 $('title').innerText='作战指南'
 c.innerHTML='<p><b>清空尸潮</b>　摇杆移动，长按攻击自动瞄准。每三波迎战首领，红圈出现赶紧躲开。右上小地图蓝点是你，红点是怪物，金边菱形是首领。</p><p><b>攒钱变强</b>　小怪 1 金，首领 6 金，召唤怪无收益。点金币招募或升级，点底部姓名切换英雄。切换保留血量比例，共享冷却。</p><p><b>英雄集结</b>　四人到齐后再击杀 45 只，召唤全队作战 8 秒。绿十字回血，橙色火焰触发 7 秒狂暴。</p><p><b>倒下后</b>　两秒复活，连杀清零，波次、金币和敌人残血保留。</p><small>WASD 移动 · J 攻击 · K 技能 · 空格跳跃<br>Q 大招 · E 集结 · 1–4 换人 · Esc 暂停</small>'
 }else{
 $('title').innerText='战斗暂停'
 c.innerHTML='<p>第 '+g.wave+' 波　·　累计击杀 '+g.kills+'<br>本次连杀 '+g.run+'　·　最佳 '+g.best+'<br>累计金币 '+g.earned+'</p><div class="line"><button id="help">指南</button><button id="sound">'+(silent?'开启音效':'关闭音效')+'</button><button id="homeBtn">主页</button></div>'
 $('help').onclick=()=>open('guide');$('sound').onclick=()=>{silent=!silent;open('pause')};$('homeBtn').onclick=()=>show('home')
 }
 if(writeFail)c.insertAdjacentHTML('beforeend','<small>浏览器存档不可用</small>')
}
$('close').onclick=()=>show(screen)
$('start').onclick=()=>{started=true;tone(225,720,.3);show('play');save()}
$('pause').onclick=()=>open('pause');$('guide').onclick=()=>open('guide')
$('store').onclick=$('base').onclick=()=>open('store')
const labels=['美队','浩克','雷神','钢铁侠']
for(let j=0;j<4;j++){
 let b=document.createElement('button');$('slots').append(b)
 b.onclick=()=>g.lv[j]?select(g,j):open('store')
}
function move(e){
 if(joy!==e.pointerId)return
 let b=$('stick').getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(.36*b.width),z=(e.clientY-b.top-b.height/2)/(.36*b.width),k=Math.max(1,Math.hypot(x,z))
 u.x=x/k;u.z=z/k;$('stick').firstChild.style.transform='translate('+u.x*b.width*.27+'px,'+u.z*b.width*.27+'px)'
}
function action(k){if(k==='jump')u.leap=true;else if(k==='hit')u.tap=true;else u[k]=true}
for(let k of ['hit','jump','skill','ult','team','stick']){
 $(k).onpointerdown=e=>{
 e.currentTarget.setPointerCapture(e.pointerId)
 if(k==='stick'){joy=e.pointerId;move(e)}
 else{holds.set(e.pointerId,k);action(k)}
 }
}
window.onpointermove=move
window.onpointerup=window.onpointercancel=e=>{holds.delete(e.pointerId);if(joy===e.pointerId){joy=null;u.x=u.z=0;$('stick').firstChild.style.transform=''}}
window.onkeydown=e=>{
 if(e.repeat||screen!=='play')return
 const k=e.code
 if(k==='Escape')return panel?show(screen):open('pause')
 if(panel)return
 if(k==='Space')e.preventDefault()
 keys.add(k)
 if(k.startsWith('Digit'))select(g,+k.slice(-1)-1)
 const a={KeyJ:'hit',Space:'jump',KeyQ:'ult',KeyK:'skill',KeyE:'team'}[k];if(a)action(a)
}
window.onkeyup=e=>keys.delete(e.code)
window.oncontextmenu=e=>e.preventDefault()
window.onblur=()=>{if(screen==='play'&&!panel)open('pause')}
window.onpagehide=save
const set=(id,v)=>{if($(id)._v!==v){$(id)._v=v;$(id).innerHTML=v}}
function update(){
 const {p,id:i}=g,h=heroes[i],boss=g.mobs.find(a=>a.b),j=g.lv.indexOf(0),l=g.lv[i]
 set('name',h[0]+'　Lv.'+l);set('num',Math.ceil(p.hp)+' / '+maxHP(g));$('hp').style.width=p.hp/maxHP(g)*100+'%'
 set('store','● '+g.coins+'　基地');set('wave','第 '+g.wave+' 波 · 剩 '+g.mobs.length)
 set('alert',g.dead?'倒下了！'+Math.ceil(g.dead)+' 秒后复活':g.delay?'清场成功　下一波 '+Math.ceil(g.delay):boss?bosses[boss.b-1]+'　'+Math.ceil(boss.hp)+' / '+boss.max:'')
 set('tip',g.dead?'本次连杀 '+g.last+' · 最佳 '+g.best:g.mark?'毒液来袭 · 离开红圈':g.all?'复仇者集结！ '+Math.ceil(g.all)+' 秒':g.boost?'狂暴 '+Math.ceil(g.boost)+' 秒':j>0&&g.coins>=heroes[j][2]?'点基地招募'+heroes[j][0]:g.time<7?'左手移动 · 右手按住攻击':g.swap?h[8]:g.run?'连杀 '+g.run+'　★ '+g.best:'')
 for(let n=0;n<4;n++){
 const b=$('slots').children[n],s=labels[n]+'<small>'+(g.lv[n]?'Lv.'+g.lv[n]:'● '+heroes[n][2])+'</small>'
 if(b._v!==s){b.innerHTML=s;b._v=s}b.classList.toggle('active',i===n)
 }
 set('jump',i===3?'飞行<small>'+Math.floor(p.fuel*100)+'%</small>':i===1?'跳砸':'跳跃')
 set('skill',h[6]+(g.skill?'<small>'+Math.ceil(g.skill)+'秒</small>':''))
 set('ult',h[7].slice(-2)+'<small>'+(g.ult?Math.ceil(g.ult)+'秒':g.rage>=100?'就绪':Math.floor(g.rage)+'%')+'</small>')
 $('ult').classList.toggle('ready',g.rage>=100)
 set('team','集结<small>'+(g.all?'参战中':g.lv[3]?g.team+'/45':g.lv.filter(Boolean).length+'/4 英雄')+'</small>');$('team').classList.toggle('ready',g.team>=45)
 $('battle').style.boxShadow=g.red?'inset 0 0 12cqw #ff2032':'none'
}
reset();show('home')
let last=performance.now(),timer=0
function frame(now){
 let dt=Math.min(.1,(now-last)/1000);last=now
 if(!panel&&screen==='play'){
 const hold=[...holds.values()]
 if(joy===null){u.x=+keys.has('KeyD')-keys.has('KeyA');u.z=+keys.has('KeyS')-keys.has('KeyW')}
 const before=g.coins,old=g.wave,dead=g.dead
 while(dt>0){
 u.hit=u.tap||hold.includes('hit')||keys.has('KeyJ');u.jump=u.leap||hold.includes('jump')||keys.has('Space')
 const step=Math.min(dt,1/60);tick(g,u,step);dt-=step;timer+=step
 u.tap=u.leap=u.skill=u.ult=u.team=false
 }
 if(g.coins!==before)tone(720,1290)
 else if(g.red>.24)tone(155,38)
 else if(g.shot>.195)tone(g.id===3?740:220,57)
 if(timer>2||old!==g.wave||!!dead!==!!g.dead||before!==g.coins){save();timer=0}
 update()
 }
 if(!panel)draw(g,screen==='home',u,now*.001)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
