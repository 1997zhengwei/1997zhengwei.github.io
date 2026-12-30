(function(){
'use strict';
const R=Match,A=PSound,S=Stage,$=id=>document.getElementById(id),game=$('game'),hud=$('hud');
let mode='home',paused=false,me=0;
let sim=R.start(),v=R.view(sim),bank=0,anim=0,then=performance.now(),lastSeq=0,tx=0,ptr=null,ready=false,changed=false,sendDelay=0;
let pressMode='',origin=0,anchor=0,hot=false,alarm=0,cue=0,section=0;
game.addEventListener('pointerdown',e=>{if(e.isPrimary)pressMode=mode},true);
game.addEventListener('click',e=>{if(e.detail&&pressMode&&pressMode!==mode){e.stopImmediatePropagation();e.preventDefault()}},true);
const keys=new Set(),text=(el,value)=>{if(el.textContent!==String(value))el.textContent=String(value)};
function release(){
 if(ptr!==null&&hud.hasPointerCapture(ptr))hud.releasePointerCapture(ptr);
 ptr=null;keys.clear();input(0,0);changed=false
}
function setMode(m){
 mode=m;game.dataset.mode=m;
 for(const id of ['home','hud','end'])$(id).hidden=(id==='hud'?'play':id)!==mode;
 $('poster').hidden=$('popup').hidden=true;$('pause').hidden=mode!=='play';paused=false;
 $('pause').querySelector('use').setAttribute('href','#i-pause');
 $('pause').setAttribute('aria-label','暂停')
}
function dialog(html,actions){
 $('card').innerHTML=html;$('popup').hidden=false;
 for(let [id,fn] of Object.entries(actions))$(id).onclick=()=>{A.play('click');fn()}
}
const key='clawParty1';
let d={nick:'竹宝',bag:[],parts:PArts.presets[9].slice(),up:Array(9).fill(0),coins:350,wins:[],boxes:[],level:1,high:1,season:1,};
try{Object.assign(d,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
if(!d.elimination){
 for(const j of [3,5,6,7,8]){d.coins+=[0,150,550,1450,3250][d.up[j]]||0;d.up[j]=0}
 d.elimination=true
}
for(let obj of [d,...d.boxes])for(let k of ['nick'])if(obj[k])obj[k]=String(obj[k]).replace(/[<>&"']/g,'').slice(0,10);
let free=false,level=1;
function save(){text($('wallet'),'● '+d.coins);try{localStorage.setItem(key,JSON.stringify(d))}catch{ $('wallet').textContent='存档不可用' }}
function screen(m){setMode(m);$('studio').hidden=!['lab','case'].includes(m);$('wallet').hidden=m==='play'||m==='end';v.screen=m;S.zoom(1);S.clear()}
function home(){
 release();sim=R.start(1,d.level,d.up);v=R.view(sim);screen('home');A.pause(false);S.dress(d);save();R.names[0]=d.nick;
 text($('map'),(d.season>1?'S'+d.season+' · ':'')+'第 '+d.level+' / 20 关 · '+R.worlds[sim.world]+'  ▸')
}
function solo(l=d.level,f=false){
 level=l;free=f;sim=R.start(Date.now()>>>0,l,d.up);if(l===1)R.tutorial(sim);sim.level+=Math.min(4,d.season-1);v=R.view(sim);S.dress(d);
 release();A.open();A.pause(false);bank=0;then=performance.now();screen('play');lastSeq=0;ready=false;cue=0;sendDelay=0;A.play('go');update(0)
}
const store=Arcade({$,S,R,A,d,save,dialog,home,screen,play:solo});
$('start').onclick=()=>solo();$('exit').onclick=home;
const rules='<p>8 人一局，被抓一次就出局。留到最后才能过关。</p><p>拖动躲开红圈。靠近绿盾点「上熊」暂时免抓，金盾点「抢熊」挤掉对手。离开后冷却 3 秒。</p><p>靠近对手点推人，出现红箭头时可推入圈。场地越缩越小，最后没有安全熊。</p>';
$('help').onclick=()=>dialog('<h3>8 人玩偶大逃杀</h3>'+rules+'<small>点关卡选自由赛 · WASD 移动 · J 推人 · K 跳跃</small><button id="go" class="cta">知道了</button>',{go:()=>{$('popup').hidden=true}});
function pause(){
 if(mode!=='play'||paused||!$('popup').hidden)return;
 release();
 paused=true;A.pause(true);
 dialog('<h3>歇一歇</h3>'+rules+'<button class="cta" id="keep">继续玩</button><div class="links"><button id="retry">重新开始</button><button id="back">回到首页</button></div>',{keep:()=>{$('popup').hidden=true;paused=false;then=performance.now();A.pause(false)},retry:()=>solo(level,free),back:home})
}
$('pause').onclick=pause;
function accepts(){return mode==='play'&&!paused&&$('popup').hidden&&v.phase==='race'}
let px=0,pz=0,baseX=0,baseY=0;
function send(act=0){
 if(!accepts())return;
 const x=Math.round(px*100)/100,z=Math.round(pz*100)/100;
 R.steer(sim,me,x,z,act);
 changed=false;sendDelay=.033
}
function input(x,z){
 const k=Math.max(1,Math.hypot(x,z));px=x/k;pz=z/k;
 $('knob').style.transform='translate('+px*74+'%,'+pz*74+'%)';changed=true
}
function press(act){
 if(!accepts())return;
 ready=true;const o=R.options(v,v.players[me]);
 if(act===1&&o.lock||act===2&&o.wait)return;
 send(act)
}
for(let [id,n] of [['dash',1],['alt',2]]){
 $(id).addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();press(n)});
 $(id).addEventListener('click',e=>{if(!e.detail)press(n)})
}
function stick(e){
 const r=Math.max(28,hud.clientWidth*.085),dx=(e.clientX-baseX)/r,dz=(e.clientY-baseY)/r;
 input(dx,dz);if(Math.hypot(dx,dz)>1.25){baseX=e.clientX-r*px;baseY=e.clientY-r*pz}
}
hud.addEventListener('pointerdown',e=>{
 if(!accepts()||ptr!==null||e.button!==0)return;
 ptr=e.pointerId;hud.setPointerCapture(ptr);ready=true;
 const b=$('joy').getBoundingClientRect();baseX=b.left+b.width/2;baseY=b.top+b.height/2;
 if(Math.hypot(baseX-e.clientX,baseY-e.clientY)>b.width*.79){baseX=e.clientX;baseY=e.clientY}
 stick(e);send();e.preventDefault()
});
hud.addEventListener('pointermove',e=>{if(ptr===e.pointerId&&accepts())stick(e)});
function endPress(e){if(ptr===e.pointerId){ptr=null;input(0,0);send()}}
for(const kind of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(kind,endPress);
hud.addEventListener('contextmenu',e=>e.preventDefault());
const arrows=['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','KeyW','KeyA','KeyS','KeyD'];
function keyMove(){
 const on=(a,b)=>Number(keys.has(a)||keys.has(b));
 input(on('ArrowRight','KeyD')-on('ArrowLeft','KeyA'),on('ArrowDown','KeyS')-on('ArrowUp','KeyW'));send()
}
window.addEventListener('keydown',e=>{
 const k=e.code;if(e.target.tagName==='INPUT')return;
 if(k==='Escape'&&!e.repeat){
   if(!$('poster').hidden)$('close').click();else if(!$('popup').hidden&&$('keep'))$('keep').click();else if(!$('popup').hidden||mode!=='play')home();else if(mode==='play')pause();return
 }
 if(!accepts()||(!arrows.includes(k)&&!['KeyJ','KeyK','Space','ShiftLeft','Enter'].includes(k)))return;
 e.preventDefault();if(e.repeat)return;
 ready=true;if(arrows.includes(k)){keys.add(k);keyMove()}else press(k==='KeyK'||k==='ShiftLeft'?2:1)
});
window.addEventListener('keyup',e=>{if(keys.delete(e.code))keyMove()});
window.addEventListener('blur',()=>{if(mode==='play'){release();send()}});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(mode==='play')pause();A.pause(true)}
 else{then=performance.now();A.pause(paused)}
});
function feedback(e,v,m){
 return ({raid:['抢熊成功','wow'],evicted:['被挤下熊了！','oops'],trap:['对手出局！','gold'],party:[R.weather[v.mod],'wow',true],alarm:['','warn'],lock:['','tick'],jump:['','dash'],push:['','hit'],hide:['','get'],out:['','oops']})[e.type]||[]
}
function summary(p){return '存活 '+Math.floor(p.alive/50)+' 秒　抢熊 '+p.raids+' 次　推人淘汰 '+p.traps+' 次'}
function syncFx(){
 for(const e of v.events){
  if(e.id<=lastSeq)continue;lastSeq=e.id;
  if(v.t-e.t>.62)continue;S.event(e,v,me);
  
  const [message,sound,all]=feedback(e,v,me);
  if(e.a===me||all){if(message)S.flash(message,({raid:4,trap:7,evicted:4,into:5,hide:4,revenge:4,shrink:2,grab:6,crown:3})[e.type]||0);if(sound)A.play(sound)}
 }
}
function update(dt){
 const p=v.players[0],o=R.options(v,p),out=false;
 text($('district'),(free?'自由赛':'第 '+level+' 关')+'　剩余 '+(8-v.out.length)+' / 8');
 const risk=v.claws.some(c=>['lock','aim'].includes(c.stage)&&R.dist(c,p)<c.r);
 text($('hint'),!ready?(o.steal?'点抢熊 · 被抓出局，最后一人赢':'被抓即出局 · 留到最后就赢'):p.perch>=0?'免抓 '+Math.max(0,2.35-p.stays).toFixed(1)+' 秒':o.steal&&!o.lock?'点抢熊，挤走对手':risk?'快跑出红圈！':o.aim&&!o.lock?'点推入圈，淘汰对手':o.pad&&!o.wait?'点上熊，暂时免抓':v.t>=52?'决胜圈 · 躲开落爪！':v.out.length===6?'最后两人！':'绿盾上熊 · 金盾抢熊');
 for(const [id,label,off,cd] of [['dash',o.main,o.lock,o.cd??p.cd],['alt',o.alt,o.wait,o.altcd??p.jump]]){
   $(id).hidden=out||!label;$(id).classList.toggle('off',!!off);
   text($(id).querySelector('span'),off&&cd>.05?cd.toFixed(1)+'s':label)
 }
 $('dash').classList.toggle('signal',!!((o.steal||o.aim)&&!o.lock));
 $('alt').classList.toggle('signal',!!(o.pad&&!o.wait));
 $('hand').toggleAttribute('hidden',ready||out||!!o.steal);

}
function results(){
 release();screen('end');const p=v.players[0],rank=R.place(v,0),valid=!!sim.active||!!p.hp;
 const win=!!p.hp,pass=win,earned=valid?p.bonus+Math.min(295,35+Math.floor(v.t)*2+10*(8-rank)+(win?70:0)):0;
 A.play(win?'done':'oops');
 let newBox=false;
 if(valid){
  d.coins+=earned;
  if(rank===1){
   if(!free&&!d.wins.includes(level))d.wins.push(level);
   if(!d.boxes.some(b=>b.parts.join()===d.parts.join())){newBox=true;d.boxes.push({parts:d.parts.slice(),nick:d.nick,world:v.world,seconds:Math.floor(v.t),level})}
  }
  if(pass&&!free){
   if(level===20){d.level=1;d.season++}else d.level++;
   d.high=Math.max(d.high,d.level)
  }
  save()
 }
 $('portrait').src=S.print(v,anim,me).toDataURL('image/jpeg',.88);
 text($('champ'),(free?'自由赛':'第 '+level+' 关')+' · '+R.worlds[v.world]);
 text($('place'),win?(level===20&&!free?'赛季冠军！':'最后幸存者！'):'被抓走了！');
 text($('summary'),win?'8 人中唯一幸存':('第 '+rank+' 名 · 存活 '+Math.floor(v.t)+' 秒'));
 text($('record'),valid?'金币 +'+earned:'拖动或按键参与比赛可领奖');
 text($('again'),pass&&!free?level===20?'下一赛季':'下一关':'再来一局');
 if(newBox){$('champ').textContent='★ 冠军限定 NO.'+String(d.boxes.length).padStart(3,'0')+' · '+d.nick;$('exit').textContent='查看展柜';$('exit').onclick=()=>store.show(d.boxes.length-1)}
 else{$('exit').textContent='回到首页';$('exit').onclick=home}
}
$('again').onclick=()=>{if(mode==='end')free?solo(level,true):solo()};
$('ticket').onclick=()=>{
 const can=document.createElement('canvas'),ctx=can.getContext('2d');can.width=1050;can.height=1390;
 const p=v.players[me],rank=R.place(v,me);
 ctx.fillStyle='#401675';ctx.fillRect(0,0,1050,1390);
 const title=(t,x,y,size,color='#fff',align='center')=>{ctx.fillStyle=color;ctx.textAlign=align;ctx.font='1000 '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(t,x,y)};
 title('CLAW PANIC!',48,93,59,'#ffec75','left');title('巨型抓娃娃机',995,90,43,'white','right');
 ctx.drawImage(S.print(v,anim,me),0,141);
 ctx.fillStyle='#fff8e7';ctx.fillRect(0,983,1050,288);
 title(R.names[me]+' 的玩偶合影',49,1085,57,'#692140','left');title('第 '+rank+' 名',997,1088,66,'#ff4161','right');
 title(summary(p,v),525,1190,47,'#401675');
 title('PLUSH  PLANET    /    07     ★     PRIZE  CREW',525,1346,34,'#fff69f');
 $('pass').src=can.toDataURL('image/jpeg',.95);$('save').href=$('pass').src;$('save').download='claw-escape-'+rank+'.jpg';$('poster').hidden=false;A.play('click')
};
$('close').onclick=()=>{$('poster').hidden=true;A.play('click')};
function render(t){
 const dt=R.clamp((t-then)/1000,0,.2);then=t;
 if(!paused&&!document.hidden){
  anim+=dt;
  if(mode==='play'){
   sendDelay-=dt;
   if(changed&&sendDelay<=0)send();
   if(ready){
    bank+=dt;while(bank>=R.dt){R.step(sim,[0]);bank-=R.dt}
    v=sim
   }
   syncFx();if(v.phase==='end')results();else{update(dt);S.draw(v,anim,dt,me)}
  }else if(mode!=='end')S.draw(v,anim,dt,me,true)
 }
 requestAnimationFrame(render)
}
if(location.search.includes('check=1'))window.readMatch=()=>({mode,v,sim,d,paused,ready,stats:S.stats});
home();requestAnimationFrame(render)
})();
