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
 $('tourName').hidden=mode!=='shop';$('studio').hidden=!['shop','design'].includes(mode);$('cash').hidden=mode==='end'
}
function dialog(html,actions){
 $('card').innerHTML=html;$('popup').hidden=false;
 for(let [id,fn] of Object.entries(actions))$(id).onclick=()=>{A.play('click');fn()}
}
const key='oceanTour1';let d=R.profile(),quick=null,draft,tab=-1,chef=false,high=false,fromShop=false;
try{d=R.profile(JSON.parse(localStorage.getItem(key)||'null')||{best:localStorage.getItem('dinghyRecord')})}catch{}
function money(){text($('cash'),d.coins)}
function write(){money();try{localStorage.setItem(key,JSON.stringify(d))}catch{S.flash('未能保存，请检查浏览器存储')}}
function home(){
 release();quick=null;setMode('home');A.pause(false);sim=R.start(1,d);v=R.view(sim);S.clear();S.dress(d,d.parts,'home');money();
 text($('launch'),'第 '+(d.level+1)+' 关 · 扬帆出海');
 text($('map'),R.worlds[v.cfg.world]+'  ·  '+v.cfg.count+' 人  |  自由赛 ›');
 
}

let ship='',nick='',snap=null,highlight=-1;
function shop(index){
 home();setMode('shop');let idx=Number.isInteger(index)?index:d.open;
 S.dress(d,d.parts,'shop',idx);
 text($('tourName'),idx>d.open?'海岛蓝图':idx<d.open?'成长回忆':'我的私人岛');
 $('shelf').innerHTML='<div class="ribbon">第 '+(d.season+1)+' 季　★ '+(d.season*6+Math.floor(d.level/5))+' 座奖杯　⚓ '+(1+d.bag.filter(x=>x<9).length)+' 艘船</div><div class="crest"><button id="prevShop" '+(idx?'':'disabled')+'>‹</button> '+R.shops[idx]+' <button id="nextShop" '+(idx===5?'disabled':'')+'>›</button></div><small>推落 '+d.record[0]+' 人　·　站稳 '+d.record[1]+' 秒　·　最高 '+d.record[2]+' 连击</small><small>'+(idx>d.open?'通过第 '+5*idx+' 关解锁':d.open<5?'通过第 '+5*(d.open+1)+' 关扩建为「'+R.shops[d.open+1]+'」':'海岛已建成 · 挑战环球冠军')+'</small><footer><button id="decorate">改造船只</button><button class="pay" id="run">第 '+(d.level+1)+' 关 · 出航</button></footer>';
 $('prevShop').onclick=()=>shop(idx-1);$('nextShop').onclick=()=>shop(idx+1);
 $('decorate').onclick=design;$('run').onclick=solo
}
function design(){
 fromShop=mode==='shop';setMode('design');draft=d.parts.slice();ship=d.ship;nick=d.nick;chef=false;tab=-1;paint()
}
const hues=['#ffb31a','#ad6636','#ffdc1b','#ff3866','#2d9de2','#2a214d','#ffecc4','#e92d21','#8443ff'];
function paint(){
 S.dress({...d,ship},draft,'design',d.open,chef);
 const b=R.bill(d,draft),tabs=chef?[6,7,8,9,10,11,12]:[-1,0,1,2,3,4,5],items=tab<0?R.sets:R.catalog[tab];
 const swatch=(_,j)=>{
 const sel=tab<0?draft.slice(0,6).every(x=>x===j):draft[tab]===j;
 const price=tab<0?R.bill(d,[...Array(6).fill(j),...Array(7).fill(0)]).price:R.owns(d,tab,j)?0:Math.round(R.cost(tab,j));
 const fill=tab<0?'linear-gradient(135deg,'+hues[j]+' 57%,'+['#153668','#542637','#ff8330','#3bce64','#111c67','#d62541','#f7bb12','#ffd912','#35efff'][j]+' 58%)':hues[j];
 return '<button id="piece'+j+'" class="'+(sel?'chosen':'')+'"><i style="background:'+fill+'"></i>'+items[j]+(price?'<b>'+price+'</b>':'')+'</button>'
 };
 $('shelf').innerHTML='<div class="ribbon">拖动旋转　·　'+(b.price?'试搭 '+b.price+' 金币':'已拥有，可直接使用')+'</div><header><button id="rename">命名</button><strong id="designName"></strong><button id="switch">'+(chef?'改造船只':'装扮船长')+' ⇄</button></header><div class="grid">'+tabs.map(t=>'<button id="tab'+t+'" class="'+(tab===t?'chosen':'')+'">'+(R.tabs[t]||'整船')+'</button>').join('')+'</div><div class="swatches">'+items.map(swatch).join('')+'</div><footer><button id="undo">还原</button><button id="owned">仅已有</button><button class="pay" id="use">'+(b.price?'购买 · '+b.price:'保存到码头')+'</button></footer>';
 text($('designName'),chef?nick:ship);
 text($('tourName'),chef?'船长更衣室':R.sets[draft[0]]+'  ·  船坞试装');
 $('tourName').hidden=false;
 $('rename').onclick=()=>{
 dialog('<h3>给你的船和船长取名</h3><p>船名</p><input id="name1" maxlength="9" /><p>船长名</p><input id="name2" maxlength="9" /><button class="cta" id="ok">试用新名字</button><button class="link" id="cancel">取消</button>',{ok:()=>{ship=R.clean($('name1').value,d.ship);nick=R.clean($('name2').value,d.nick);close();paint()},cancel:close});
 $('name1').value=ship;$('name2').value=nick
 };
 $('switch').onclick=()=>{chef=!chef;tab=chef?6:-1;paint()};
 for(let i of tabs)$('tab'+i).onclick=()=>{tab=i;paint()};
 items.forEach((_,j)=>$('piece'+j).onclick=()=>{if(tab<0)draft.fill(j,0,6);else draft[tab]=j;A.play('click');paint()});
 $('undo').onclick=()=>{draft=d.parts.slice();ship=d.ship;nick=d.nick;paint()};
 $('owned').onclick=()=>{draft=draft.map((j,i)=>R.owns(d,i,j)?j:d.parts[i]);paint()};
 const equip=()=>{if(R.wear(d,draft)){d.ship=ship;d.nick=nick;write();A.play('done');shop()}};
 $('use').onclick=()=>{
 if(!b.price)return equip();
 const ok=d.coins>=b.price;
 dialog('<h3>'+(ok?'确认购买搭配':'还差 '+(b.price-d.coins)+' 金币')+'</h3><p>'+b.ids.map(id=>R.tabs[Math.floor(id/10)]+' · '+R.catalog[Math.floor(id/10)][id%10]+'　'+Math.round(R.cost(Math.floor(id/10),id%10))).join('<br>')+'</p><p>共 '+b.price+' 金币　·　余额 '+d.coins+'</p><button id="confirm" class="cta">'+(ok?'购买并使用':'去闯关赚金币')+'</button><button class="link" id="cancel">继续试搭</button>',{confirm:ok?equip:solo,cancel:close})
 }
}
function close(){$('popup').hidden=true}
$('return').onclick=()=>mode==='design'&&fromShop?shop():home();
let rx=null;
$('rotor').onpointerdown=e=>{rx=e.clientX;e.target.setPointerCapture(e.pointerId)};
$('rotor').onpointermove=e=>{if(rx!==null){S.rotate((e.clientX-rx)*.024);rx=e.clientX}};
$('rotor').onlostpointercapture=()=>rx=null;
function improve(){
 const stat=(i,n)=>'+'+[8,9,6,8,7,4,5][i]*n+'%';
 let actions={back:close};
 const rows=d.levels.map((n,i)=>{
  actions['up'+i]=()=>{if(R.buy(d,i)){write();A.play('gold');improve()}};
  return '<div class="line"><div>'+R.skills[i]+' · Lv.'+n+'<small>'+['推力','抓地','距离','等待缩短','回正','承载','减震'][i]+' '+stat(i,n)+(n<5?' → '+stat(i,n+1):'')+'</small></div><button id="up'+i+'" '+(d.coins>=R.fees[n]?'':'disabled')+'>'+(n<5?'★ '+R.fees[n]:'满级')+'</button></div>'
 }).join('');
 dialog('<h3>船长与船只　★ '+d.coins+'</h3>'+rows+'<button id="back" class="cta">完成</button>',actions)
}
function map(w=d.open,r=0){
 let actions={back:close,play:()=>{if(w<=d.open){quick={world:w,r};solo()}}};
 const cells=R.worlds.map((name,i)=>{
  actions['area'+i]=()=>map(i,r);
  return '<button id="area'+i+'" class="soft '+(i===w?'pick':'')+'">'+name+'<small>'+(i>d.open?'通过第 '+i*5+' 关解锁':'第 '+(i*5+1)+' – '+(i*5+5)+' 关')+'</small></button>'
 }).join('');
 const sizes=R.rounds.map((_,i)=>{actions['size'+i]=()=>map(w,i);return '<button id="size'+i+'" class="soft '+(i===r?'pick':'')+'">'+(R.counts[i])+'人</button>'}).join('');
 dialog('<h3>世界地图 · 自由赛</h3><div class="pair">'+cells+'</div><p>'+R.traits[w]+'</p><div class="grid">'+sizes+'</div><small>自由赛可赚金币，不推进关卡</small><button id="play" class="cta" '+(w>d.open?'disabled':'')+'>'+(w>d.open?'尚未解锁':'开始自由赛')+'</button><button id="back" class="link">返回主线</button>',actions)
}
$('map').onclick=()=>map();$('shop').onclick=shop;$('diy').onclick=design;$('upgrade').onclick=$('improve').onclick=improve;
function reset(){
 release();A.open();A.pause(false);bank=0;then=performance.now();setMode('play');S.clear();
 lastSeq=0;hot=false;alarm=0;ready=false;tx=v.players[me].x;sendDelay=0;cue=0;section=0;
 A.play('go');update(0)
}
function solo(){
 S.dress(d,d.parts,'play');snap=null;highlight=-1;
 sim=R.start((Date.now()^Math.floor(Math.random()*4294967295))>>>0,d,quick);me=0;v=R.view(sim);reset()
}
$('start').onclick=solo;$('exit').onclick=shop;
$('help').onclick=()=>{
 A.open();A.play('click');
 dialog('<h3>42 秒比积分，得分高的赢！</h3><p>拖动摇杆走位，点「跳跃」换船。<br>在船上每秒 +1 分，掉海后会被救回。</p><p>贴近对手点「推人」，把人推下海 +3 分。<br>靠近行李按钮变成「扔箱」，减重 +2 分。</p><p>站到翘起的一侧压平船身。<br>海浪来了起跳，最后 12 秒只剩你的船！<br>终场还在船上 +5 分，金币用于升级。<br>金币雨抢金币，红圈出现时离开或起跳。<br>完成一次扔箱、推落，或分两次移动或跳跃即可结算。</p><small>键盘方向键或 WASD 移动<br>空格 / J 推人，Shift / K 跳跃</small><button class="cta" id="try">跳上救生艇</button><button class="link" id="back">返回</button>',{try:solo,back:home})
};
function pause(){
 if(mode!=='play'||paused||!$('popup').hidden)return;
 release();

 paused=true;A.pause(true);
 dialog('<h3>歇一歇</h3><p>42 秒比总分，金币只用于购买和升级。<br>站稳每秒 +1，扔箱 +2，推人落水 +3。<br>躲浪 +1，捡金币 +1，压平危船 +2。<br>船向哪边低，就往相反方向走。<br>落水会救回，结束时在船上 +5 分。</p><button class="cta" id="keep">继续玩</button><div class="links"><button id="retry">重新开始</button><button id="back">回到首页</button></div>',{keep:()=>{$('popup').hidden=true;paused=false;then=performance.now();A.pause(false)},retry:solo,back:home})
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
 const r=hud.clientWidth*.12,dx=(e.clientX-baseX)/r,dz=(e.clientY-baseY)/r;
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
 const k=e.code;
 if(k==='Escape'&&!e.repeat){
   if(!$('poster').hidden)$('close').click();else if(!$('popup').hidden&&$('keep'))$('keep').click();else if(!$('popup').hidden||mode==='end')home();else if(mode==='play')pause();return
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
 return ({shove:['推开了！','hit'],miss:['再靠近些！','dash'],jump:['','dash'],throw:['扔掉行李  +2','gold'],flip:['翻船啦！','splat',true],save:['稳住了！+8 金币','gold'],dodge:['躲浪 +5 金币','gold'],party:[R.hazards[e.n],'wow',true],coin:['捡到金币 +3','gold'],sink:[e.n>1?e.n+' 连击！':'推下水啦  +3','get'],splash:['扑通！','splat'],wave:['','smash',true],last:['全员登上你的船！','warn',true],gone:['船长号决战！','wow',true],rescue:['救回来了！','go']})[e.type]||[]
}
function coach(v,p,o,left){
 const label=v.t>=30?'最后决战':v.t<18&&v.cfg.boats===3?'三艇乱斗':'双艇派对';
 const b=v.boats[p.boat],warn=Math.abs(b.r)>.188;
 return [label,p.wet?'落水了！ '+Math.max(.1,p.wet).toFixed(1)+' 秒后救回':b.until-v.t<5?'这艘要沉了！向下移动并点跳跃':v.wind?(v.wind>0?'浪从左来！点跳跃躲浪':'浪从右来！点跳跃躲浪'):warn?(b.r>0?'← 往左走，压平船身':'往右走，压平船身 →'):p.stun?'被推了！稳住脚步':v.t>38?'留在船上，结束时 +5 分':o.box?'靠近行李 · 点「扔箱」+2 分':p.inputs<2&&!p.a&&!p.b?'移动或点跳跃，完成两次操作':o.enemy?'推落'+R.names[o.enemy.i]+' +3 分':'站稳每秒 +1 分 · 靠近对手可推人']
}
function summary(p){return '在船 '+Math.floor(p.time/50)+' 秒　推落 '+p.a+' 人　扔箱 '+p.b+' 次'}

function syncFx(){
 for(const e of v.events){
  if(e.id<=lastSeq)continue;lastSeq=e.id;
  if(v.t-e.t>.62)continue;S.event(e,v,me);
  if(e.type==='finish'){A.play(R.place(v,me)===1?'done':'wow');continue}
  const [message,sound,all]=feedback(e,v,me);
  if(e.a===me||all){if(message)S.flash(message);if(sound)A.play(sound)}
 }
}
function update(dt){
 const p=v.players[me],o=R.options(v,p),left=Math.ceil(R.T-v.t),out=v.phase!=='race';
 const evt=v.storm,goal=v.cfg.goal===1?'夺冠':'前 '+v.cfg.goal+' 名';
 const target=quick?'自由赛 · 争第一':goal+'晋级';
 $('brief').hidden=ready||out;
 if(!ready)text($('goal'),'42 秒比总分 · '+target);
 text($('cash'),d.coins+p.earned);
 text($('mission'),out?'航行结束':evt&&!evt.fired?R.hazards[evt.id]+' · '+Math.ceil(evt.at-v.t)+' 秒':v.ice?'甲板结冰 · '+Math.ceil(v.ice)+' 秒':v.rings?'救生圈 · '+Math.ceil(v.rings)+' 秒':v.t>=30?'全员登船！ '+d.ship:(quick?'自由赛':'第 '+(d.level+1)+' 关')+' · '+R.worlds[v.cfg.world]+' · '+goal);
  $('mission').hidden=!ready||out;
 if(ready&&!out&&!(evt&&!evt.fired)&&!v.ice&&!v.rings)text($('mission'),v.t>=30?'最后一艘！守住 '+d.ship:R.worlds[v.cfg.world]+' · '+v.players.length+' 人');
 hud.classList.toggle('rush',v.t>=30||!!evt);
 text($('score'),p.score);text($('rank'),R.place(v,me));
 $('progress').style.transform='scaleX('+R.clamp(left/R.T,0,1)+')';
 const [status,hint]=coach(v,p,o,left);
 text($('district'),out?'本局结束':!ready?R.worlds[v.cfg.world]+' · '+v.players.length+'人':(quick?'自由赛':target)+' · '+left+'秒');
 text($('hint'),out?'第 '+R.place(v,me)+' 名　'+p.score+' 分':!ready?"滑动走位 · 点扔箱也能开始":hint);
 $('hint').classList.toggle('alert',ready&&!out&&!p.wet&&(Math.abs(v.boats[p.boat].r)>.188||v.boats[p.boat].until-v.t<5||!!v.wind));
 for(const [id,label,off,cd] of [['dash',o.main,o.lock,o.cd??p.cd],['alt',o.alt,o.wait,o.altcd??p.jump]]){
   $(id).hidden=out||!label;$(id).classList.toggle('off',!!off);
   text($(id).querySelector('span'),off&&cd>.05?cd.toFixed(1)+'s':label)
 }
 $('hand').toggleAttribute('hidden',ready||out);
 if(left<6&&left!==cue&&left>0){cue=left;A.play(left===1?'last':'tick')}
}
function results(){
 release();setMode('end');const p=v.players[me],rank=R.place(v,me);
 const reward=R.settle(sim,d);write();$('end').querySelector('.card').scrollTop=0;
 const lead=v.order[0],champs=v.players.filter(q=>R.place(v,q.i)===1);
 $('portrait').src=S.print(v,anim,me).toDataURL('image/jpeg',.88);
 text($('champ'),!reward.active?'需要主动操作两次，重试吧':reward.final?(d.level?'海岛扩建 · '+R.shops[d.open]:'环球冠军！'):quick?'自由赛 · '+R.worlds[v.cfg.world]:reward.pass?'晋级成功！':(v.cfg.goal===1?'需夺冠':'需进前 '+v.cfg.goal+' 名')+' · 还差 '+(v.players[v.order[v.cfg.goal-1]].score-p.score)+' 分');
 text($('place'),rank===1?(champs.length>1?'并列冠军！':'站稳冠军！'):'第 '+rank+' 名 · '+p.score+' 分');
 text($('summary'),summary(p,v));
 $('board').innerHTML='<div class="row"><span>排名</span><span>选手</span><span>推落</span><span>扔箱</span><span>得分</span></div>'+v.order.map(i=>{
  const q=v.players[i];return '<div class="row '+(i===me?'me':'')+'"><span>'+R.place(v,i)+'</span><span><em style="background:#'+PArts.colors[i][0].toString(16).padStart(6,'0')+'"></em>'+R.names[i]+(i===me?' · 你':'')+'</span><span>'+q.a+'</span><span>'+q.b+'</span><span>'+q.score+' 分</span></div>'
 }).join('');
 $('board').scrollTop=0;
 if(rank>3)$('board').scrollTop=Math.max(0,$('board').querySelector('.me').offsetTop-$('board').firstElementChild.offsetTop-$('board').offsetHeight*.48);
 $('board').querySelector('.me span:nth-child(2)').lastChild.textContent=Array.from(d.nick).slice(0,4).join('')+' · 你';
 text($('record'),'金币 +'+reward.total+'　奖励 '+reward.bonus+'　余额 '+d.coins);
 text($('again'),quick?'再赛一局':reward.pass?d.level?'下一关 · '+(d.level+1):'新赛季':'重试本关')
}
$('again').onclick=()=>{if(mode==='end')solo()};
$('ticket').onclick=()=>{
 const can=document.createElement('canvas'),ctx=can.getContext('2d');can.width=1050;can.height=1390;
 const p=v.players[me],rank=R.place(v,me);
 ctx.fillStyle='#123b70';ctx.fillRect(0,0,1050,1390);
 const title=(t,x,y,size,color='#fff',align='center')=>{ctx.fillStyle=color;ctx.textAlign=align;ctx.font='1000 '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(t,x,y)};
 title('DON’T SINK!',48,93,59,'#ffec75','left');title('最后一艘救生艇',995,90,43,'white','right');
 if(snap){let h=snap.width*842/1050;ctx.drawImage(snap,0,(snap.height-h)*.5,snap.width,h,0,141,1050,842)}else ctx.drawImage(S.print(v,anim,me),0,141);
 ctx.fillStyle='#fff8e7';ctx.fillRect(0,983,1050,288);
 title(d.nick+' · '+d.ship,49,1085,35,'#692140','left');title('第 '+rank+' 名',997,1088,66,'#ff4161','right');
 title(summary(p,v),525,1190,47,'#123b70');
 title(R.worlds[v.cfg.world]+'   /   OCEAN PARTY',525,1346,34,'#fff69f');
 $('pass').src=can.toDataURL('image/jpeg',.95);$('save').href=$('pass').src;$('save').download='dont-sink-'+p.score+'.jpg';$('poster').hidden=false;A.play('click')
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
    bank+=dt;
    while(bank>=R.dt){R.step(sim,[me]);bank-=R.dt}
    v=R.view(sim)
   }
   syncFx();
   if(v.phase==='end')results();
   else{
    update(dt);
    S.draw(v,anim,dt,me);
    if(v.phase==='race'&&v.t>=30){
      const n=v.players.filter(p=>p.air||p.wet||p.stun).length;
      if((!snap&&v.t>=31)||(n>highlight+2&&v.t>=34&&n<=8)){
        highlight=n;snap=document.createElement('canvas');snap.width=$('view').width;snap.height=$('view').height;
        const ctx=snap.getContext('2d');ctx.drawImage($('view'),0,0)
      }
    }
   }
  }else if(mode!=='end'||Math.floor(t/66)!==Math.floor((t-dt*1000)/66))S.draw(v,anim,dt,me,true)
 }
 requestAnimationFrame(render)
}
home();
if(location.search.includes('check=1'))window.readMatch=()=>({mode,v,sim,d,quick,ready,paused});
requestAnimationFrame(render)
})();
