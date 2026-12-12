import {levels,number,grade,stars,goldTarget} from './levels.mjs'
import {pack,unpack,library,top} from './folio.mjs'
import {palettes,inks,pair,sideAt} from './colors.mjs'
import {circuit,race,step,clamp,release,phase,names,progress,prefer,champion,ready} from './rules.mjs'
import {flow} from './brush.mjs'
import {studio} from './island.mjs'
import {groove} from './groove.mjs'
import {printCard,preparePrint,preview,part} from './poster.mjs'
const $=id=>document.getElementById(id),qa=new URLSearchParams(location.search).has('qa')
const key='ink-rally-07'+(qa?'-qa':'')
let data={id:0,car:0,theme:0,themes:{},records:{},quiet:false}
try{Object.assign(data,JSON.parse(localStorage.getItem(key)))}catch{}
const peel=document.createElement('canvas')
peel.id='peel';$('world').after(peel)
let unveiling=null,recap=null
let lost=false,previewId=-1,animate=null,lastArt=0,cardAge=0
const held=()=>p.press&&phase(p)>=-.48&&phase(p)<=1.07
function currentInk(){return inks[p.theme][Math.round((p.blend??.5)*100)]}
function updatePreview(){
 const draft=held(),key=log.length+':'+p.turn+':'+draft+':'+p.side
 if(previewId===key)return
 previewId=key
 preview($('preview'),c,p.theme,log,p.marks)
 $('percent').textContent=progress(p.marks,c.bends.length)+'%'
 $('sketch').dataset.paint=draft
 $('sketch').style.setProperty('--ink',currentInk())
}
function store(){try{localStorage.setItem(key,JSON.stringify(data))}catch{lost=true}}
const audio=groove(qa||data.quiet),view=studio($('world'))
let mode='home',p,c,log=[],pointer=null,t=0,reveal=0,freeze=false,delay=0,noteTimer,oldTime=performance.now()
const cars=['青山','朱梅','墨月','碧竹']
const count=()=>Object.keys(data.records).length
function sample(i){
 return '<span class="samples">'+palettes[i].slice(1,4).map(col=>'<i style="background:'+col+'"></i>').join('')+'</span>'
}
function palettesMenu(){
 page('colors')
 $('swatches').replaceChildren()
 palettes.forEach(([name],i)=>{
  const button=document.createElement('button')
  button.setAttribute('aria-pressed',String(data.theme===i))
  button.innerHTML=sample(i)+name
  button.onclick=()=>{
   data.themes[data.id]=data.theme=i;store();audio.fx('swap');garage()
  }
  $('swatches').append(button)
 })
 $('lockHint').textContent='左轮浅色 · 右轮深色 · 完美漂移点金'
}
function show(id,yes){$(id).hidden=!yes}
function note(s){$('note').textContent=s;show('note',true);clearTimeout(noteTimer);noteTimer=setTimeout(()=>show('note',false),1550)}
function page(next){
 mode=next;pointer=null;show('peel',next==='fly')
 if(next!=='fly')unveiling=null
 show('skip',next==='fly')
 if(next!=='end')animate=null
 show('home',mode==='home');show('hud',mode==='run');show('pause',mode==='run')
 show('shelf',mode==='shelf');show('colors',mode==='colors');show('break',mode==='pause');show('end',mode==='end');show('rush',false);show('note',false)
 document.querySelector('nav').hidden=!['run','home'].includes(mode)
 audio.set(mode==='run'||mode==='fly')
}
function garage(id=data.id){
 data.id=(id+16)%16
 data.theme=data.themes[data.id]??levels[data.id].theme
 document.documentElement.style.setProperty('--accent',palettes[data.theme][1])
 document.documentElement.style.setProperty('--deep',palettes[data.theme][2])
 if(!c||c.id!==data.id)c=circuit(data.id)
 view.switchTrack(c,data.car)
 p=race(c,data.theme);p.s=15;log=[];reveal=0;page('home')
 const rec=top(data.records[c.id])
 $('course').textContent=number(c.id)+' / 16  ·  '+c.bends.length+' 弯  ·  '+(rec?grade(rec):'神秘画作')
 $('place').textContent=names[c.id]+'  ▾'
 $('car').textContent='换车 · '+cars[data.car]
 $('tint').innerHTML=sample(data.theme)+palettes[data.theme][0]+' ▾'
 $('book').textContent='画廊 '+count()+'/16'
 $('play').textContent='发车  ▸'
 $('sound').textContent=data.quiet?'×':'♫'
}
function start(){
 lastSignal=""

 recap=null;p=race(c,data.theme);previewId=-1;log=[];reveal=0;delay=.92;page('run');store();audio.fx('start')
}
function record(){
 return {rank:p.rank,time:p.time,perfect:p.perfect,marks:p.marks,theme:p.theme,art:progress(p.marks,c.bends.length)}
}
function lift(){
 if(reveal<2.49)return
 const w=peel.clientWidth*2,h=peel.clientHeight*2
 if(!unveiling)unveiling=preparePrint(c,recap.rec,log)
 if(peel.width!==w||peel.height!==h){peel.width=w;peel.height=h}
 const g=peel.getContext('2d'),a=clamp((reveal-2.49)/.48)
 g.clearRect(0,0,w,h)
 g.globalAlpha=a;g.fillStyle='#fffcf4';g.fillRect(0,0,w,h)
 const size=w*(1.06-.1*a)
 g.drawImage(unveiling.show(clamp((reveal-2.9)/1.95)),(w-size)/2,(h-size)/2,size,size)
 g.font='bold '+w*.048+'px system-ui';g.fillStyle='#362745';g.textAlign='center'
 g.fillText(reveal>4.1?levels[c.id].answer+'   ·   '+palettes[p.theme][0]:p.perfect+' 次完美漂移',w/2,h/2+w*.54)
 g.globalAlpha=1
}
function finishRecord(){
 const folder=data.records[c.id]??={},prev=folder[p.theme],rec=record()
 const updated=prefer(rec,prev)
 if(updated){
  folder[p.theme]=pack(rec,log);store()
 }
 let msg=stars(rec)===1?'画作 80% 且前三得两星':rec.art>=goldTarget?'再拿第一名就能得三星':'画作 '+goldTarget+'% 且第一得三星'
 if(champion(rec))msg=updated?'三星夺冠 · 已收录动态画作':'三星夺冠 · 画廊保留最佳成绩'
 else if(rec.art<goldTarget&&rec.marks.some(m=>!m.grade)){
  msg=part(c,rec.marks.findIndex(m=>!m.grade))+' 留白 · '+msg
 }
 if(!rec.art)msg='进门按住一侧，亮绿灯时松手'
 recap={rec,msg}
}
function end(){
 const {rec,msg}=recap,art=unveiling
 card(rec,log,lost?'本机存储不可用 · 可保存图片':msg,art)
}
let reviewing=false
function card(r,points,msg,art,review=false){
 reviewing=review;$('exit').textContent=review?'画廊':'车库'
 page('end');cardAge=0;lastArt=0;animate=printCard($('paper'),c,points,r,art)
 $('bonus').textContent=msg
 $('advance').textContent=c.id===15?'返回画廊  ▸':'下一站 · '+names[c.id+1]+'  ▸'
 audio.fx('masterpiece')
}
function run(dt){
 while(dt>1e-8){
  const d=Math.min(1/90,dt);dt-=d;t+=d
  if(mode==='run'){
   if(delay>0){delay-=d;continue}
   step(p,d);flow(p,d,log)
   if(p.finished){finishRecord();page('fly');audio.tick(0,0,false,0);audio.fx('stamp')}
  }else if(mode==='fly'){
   reveal+=d
   if(reveal>5.38)end()
  }
 }
}
let lastSignal=''
function draw(dt=0){
 if(mode==='shelf'||mode==='colors')return
 if(mode==='end'){cardAge+=dt;if(animate&&(cardAge-lastArt>.055||dt===0)){animate(cardAge);lastArt=cardAge}return}
 const u=clamp(reveal/2.67),flight=u*u*(3-2*u)
 if(reveal<3) view.render(p,log,dt,mode==='home',flight,t,currentInk(),reveal)
 if(mode==='fly')lift()
 if(mode!=='run')return
 updatePreview()
 const f=phase(p),isReady=ready(p),active=f>=0,done=p.turn>=c.bends.length
 $('rank').textContent='#'+p.rank;$('speed').textContent=Math.round(p.speed*3.6)+' km/h'
 $('clock').textContent=p.time.toFixed(2)+'s'
 document.querySelector('#meter div').style.width=100*p.s/c.L+'%'
 const colors=pair(p.theme,c.id,p.turn)
 $('leftInk').style.setProperty('--tint',colors[0])
 $('rightInk').style.setProperty('--tint',colors[1])
 const guide=$('guide')
 guide.dataset.side=held()?p.side:-1
 guide.dataset.ready=isReady
 guide.dataset.prompt=f>=-.27
 guide.dataset.done=done
 $('call').textContent=delay>0?'按住一侧漂移':p.toastTime>0?p.toast:''
 show('rush',p.boost>0);show('flash',isReady)
 $('msg').textContent=done?'冲线！':isReady?'松手上色':held()?(active?palettes[p.theme][4+p.side]+' · 漂移中':'准备漂移'):active?'选一边按住':f>=-.29?'按住选色':'前方 · '+part(c,p.turn)
 $('msg').style.color=isReady?'#42fbb7':active?'#ffe739':'white'
 $('tip').textContent=done?'即将揭晓你的画作':isReady?part(c,p.turn)+' · 完美区':held()?'左右滑调色 · 绿灯松手':active?part(c,p.turn)+' · 绿灯松手':'按住一侧 · 绿灯松手'
 const signal=done?'':isReady?'ready':active?(p.press?'brush':'open'):f>=-.32?'approach':''
 if(signal!==lastSignal&&['ready','brush','approach'].includes(signal))audio.fx(signal)
 lastSignal=signal
 audio.tick(p.speed*.43,p.slide,p.charge>.05||p.boost>0,p.combo,clamp(p.charge/.82))
}
function down(id,side=0){
 if(mode!=='run'||pointer!==null)return
 pointer=id;p.side=side;p.press=true;updatePreview()
}
function choose(side){
 if(side===p.side)return
 p.side=side
 if(held()){audio.fx('swap');updatePreview()}
}
function eventSide(e,old){
 const rect=$('app').getBoundingClientRect()
 return sideAt(e.clientX-rect.left,rect.width,old)
}
function up(id,cancel=false){
 if(pointer!==id)return
 pointer=null
 if(mode!=='run')return
 if(cancel){p.press=false;p.charge=0;updatePreview();return}
 const old=p.turn;release(p)

 updatePreview()
 if(p.turn>old)audio.fx(p.combo>=5?'stamp':p.grade===2?'streak':'drop')
}
function pause(){if(mode==='run'){p.press=false;p.charge=0;page('pause');updatePreview()}}
window.addEventListener('pointerdown',e=>{
 if(!qa)audio.init()
 if(e.target.closest('button')||e.button!==0||!e.isPrimary)return
 if(!e.target.closest('#app')||mode!=='run'||pointer!==null)return
 down(e.pointerId,eventSide(e))
 $('app').setPointerCapture?.(e.pointerId)
})
window.addEventListener('pointermove',e=>{if(e.pointerId===pointer)choose(eventSide(e,p.side))})
$('app').addEventListener('lostpointercapture',e=>up(e.pointerId,true))
window.addEventListener('pointerup',e=>up(e.pointerId))
window.addEventListener('pointercancel',e=>up(e.pointerId,true))
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();if(!e.repeat){if(!qa)audio.init();if(mode==='home')start();else down('space')}}
 if(e.code==='Escape')mode==='colors'||mode==='shelf'?garage():mode==='pause'?page('run'):pause()
 if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
  e.preventDefault()
  const side=Number(e.code==='ArrowRight'||e.code==='KeyD')
  if(pointer==='space'||pointer==='key')choose(side)
  else if(!e.repeat)down('key',side)
 }
})
window.addEventListener('keyup',e=>{if(e.code==='Space')up('space');if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)&&p.side===Number(e.code==='ArrowRight'||e.code==='KeyD'))up('key')})
$('next').onclick=()=>garage(c.id+1)
$('prev').onclick=()=>garage(c.id-1)
$('play').onclick=start
$('again').onclick=()=>{if(reviewing){data.themes[c.id]=data.theme=p.theme;garage()}start()}
$('advance').onclick=()=>{if(c.id===15){garage();shelf(true);return}garage(c.id+1);start()}
$('car').onclick=()=>{data.car=(data.car+1)%cars.length;garage();store()}
$('tint').onclick=palettesMenu
$('done').onclick=()=>garage()
function shelf(browse){
 page('shelf')
 library(data,Math.floor(c.id/4),browse,id=>{garage(id);store()},(id,r)=>{
  garage(id)
  p.theme=r.theme
  card(r,unpack(r),names[id]+'  ·  '+palettes[r.theme][0],null,true)
 })
}
$('choose').onclick=()=>shelf(false)
$('book').onclick=()=>shelf(true)
$('shelfBack').onclick=()=>garage()
$('skip').onclick=()=>{if(mode==='fly')end()}
$('pause').onclick=pause
let resultTap=null
$('end').addEventListener('touchstart',e=>{
 const target=e.target.closest('button'),a=e.touches[0]
 resultTap=e.touches.length===1&&target?{target,x:a.clientX,y:a.clientY,id:a.identifier}:null
},{passive:true})
$('end').addEventListener('touchcancel',()=>{resultTap=null})
$('end').addEventListener('touchend',e=>{
 const tap=resultTap,a=e.changedTouches[0]
 resultTap=null
 if(!tap||tap.id!==a.identifier||!e.cancelable)return
 e.preventDefault()
 if(Math.hypot(a.clientX-tap.x,a.clientY-tap.y)>16)return
 if(document.elementFromPoint(a.clientX,a.clientY)?.closest('button')===tap.target)tap.target.click()
},{passive:false})
$('back').onclick=()=>page('run')
$('quit').onclick=()=>garage()
$('exit').onclick=()=>{garage();if(reviewing)shelf(true)}
$('sound').onclick=()=>{data.quiet=!data.quiet;audio.mute(data.quiet||qa);$('sound').textContent=data.quiet?'×':'♫';store()}
$('save').onclick=()=>{
 const a=document.createElement('a');a.download='漂移画家-'+levels[c.id].answer+'-'+palettes[p.theme][0]+'.png';a.href=$('paper').toDataURL();a.click()
}
function resize(){view.resize();draw()}
window.addEventListener('resize',resize)
const entry=Number(new URLSearchParams(location.search).get('stage'))
garage(Number.isInteger(entry)&&entry>=1&&entry<=levels.length?entry-1:data.id);resize()
function frame(now){
 const dt=clamp((now-oldTime)/1000,0,.07);oldTime=now
 if(!freeze&&mode!=='shelf'&&mode!=='colors'&&mode!=='pause'&&(mode!=='end'||animate)){run(dt);draw(dt)}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if(qa)window.qa={get p(){return p},get mode(){return mode},get log(){return log},hold(v=true){freeze=v},run(dt){run(dt);draw(.016)},advance:run,draw:resize,garage,phase:()=>phase(p),start}
