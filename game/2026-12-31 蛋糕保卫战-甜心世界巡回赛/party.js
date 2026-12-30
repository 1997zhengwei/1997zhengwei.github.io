(function(){
'use strict';
const R=Cake,A=PSound,S=Stage,$=id=>document.getElementById(id),game=$('game'),hud=$('hud');
let mode='home',paused=false,me=0;
let sim=R.start(),v=R.view(sim),bank=0,anim=0,then=performance.now(),lastSeq=0,tx=0,ptr=null,ready=false,changed=false,sendDelay=0;
let pressMode='',origin=0,anchor=0,hot=false,alarm=0,cue=0,section=0;
game.addEventListener('pointerdown',e=>{if(e.isPrimary)pressMode=mode},true);
game.addEventListener('click',e=>{if(e.detail&&pressMode&&pressMode!==mode){e.stopImmediatePropagation();e.preventDefault()}},true);
const keys=new Set(),text=(el,value)=>{if(el.textContent!==String(value))el.textContent=String(value)};
function release(){
 if(ptr!==null&&hud.hasPointerCapture(ptr))hud.releasePointerCapture(ptr);
 ptr=null;keys.clear();changed=false
}
function setMode(m){
 mode=m;game.dataset.mode=m;
 for(const id of ['home','hud','end'])$(id).hidden=(id==='hud'?'play':id)!==mode;
 $('poster').hidden=$('popup').hidden=true;$('pause').hidden=mode!=='play';paused=false;
 $('tourName').hidden=mode!=='shop';$('studio').hidden=!['shop','design'].includes(mode);$('cash').hidden=mode==='end';
}
function dialog(html,actions){
 $('card').innerHTML=html;$('popup').hidden=false;
 for(let [id,fn] of Object.entries(actions))$(id).onclick=()=>{A.play('click');fn()}
}
const key='sweetTour1';let d=R.profile(),quick=null,draft,tab=-1,chef=false,high=false,fromShop=false;
try{d=R.profile(JSON.parse(localStorage.getItem(key)||'null')||{best:localStorage.getItem('cakeHeight5')})}catch{}
function money(){text($('cash'),d.coins)}
function write(){money();try{localStorage.setItem(key,JSON.stringify(d))}catch{S.flash('未能保存，请检查浏览器存储')}}
function home(){
 release();quick=null;setMode('home');A.pause(false);sim=R.start(1,d);v=R.view(sim);S.clear();S.dress(d,d.parts,'home');money();
 text($('launch'),'第 '+(d.level+1)+' 关 · 开始乱斗');
 text($('map'),R.worlds[v.cfg.world]+'  ·  '+v.cfg.count+' 人  |  世界地图 ›');
 
}
function shop(index){
 home();setMode('shop');const idx=Number.isInteger(index)?index:d.open;
 S.dress({...d,open:idx},d.parts,'shop');
 const cups=d.season*6+Math.floor(d.level/5);
 $('shelf').innerHTML='<div class="ribbon">第 '+(d.season+1)+' 季　·　世界奖杯 '+cups+' 座</div><div class="crest">Lv.'+(d.open+1)+'　'+R.shops[d.open]+'</div><small>镇店纪录 '+d.best+' 层　·　已收藏 '+d.bag.length+' 件装饰</small><small>'+(d.open<5?'通过第 '+(d.open*5+5)+' 关，扩建为「'+R.shops[d.open+1]+'」':'云端店已落成，向下一届冠军进发')+'</small><footer><button id="decorate">蛋糕 DIY</button><button id="run" class="pay">第 '+(d.level+1)+' 关 · 出发送蛋糕</button></footer>';
 const locked=idx>d.open;
 $('tourName').innerHTML=(locked?'梦想店预览':idx<d.open?'成长回忆':'我的甜品店')+'<small>✦　'+(idx+1)+' / 6　✦</small>';
 $('shelf').querySelector('.crest').innerHTML='<button id="prevShop" '+(idx?'':'disabled')+'>‹</button>'+R.shops[idx]+'<button id="nextShop" '+(idx===5?'disabled':'')+'>›</button>';
 $('prevShop').onclick=()=>shop(idx-1);$('nextShop').onclick=()=>shop(idx+1);
 $('shelf').querySelector('small:last-of-type').textContent=locked?'通过第 '+idx*5+' 关即可扩建到这里':idx===5?'云端旗舰店已落成 · 冲击赛季冠军':'下一次扩建 · 通过第 '+(d.open*5+5)+' 关';
 if(d.showcase){
 const btn=document.createElement('button');btn.id='recipe';btn.textContent='复刻镇店蛋糕';
 btn.onclick=()=>{design();draft=d.showcase.slice();paint()};
 $('shelf').querySelector('footer').insertBefore(btn,$('run'))
 }
 $('decorate').onclick=design;$('run').onclick=solo
}
function design(){
 fromShop=mode==='shop';setMode('design');draft=d.parts.slice();high=chef=false;tab=-1;paint()
}
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function paint(){
 S.dress(d,draft,'design',high?R.spec(d).cap:5,chef);
 const b=R.bill(d,draft),tabs=chef?[5,6,7,8]:[-1,0,1,2,3,4],items=tab<0?R.sets:R.catalog[tab];
 const swatch=(j)=>{
  const sel=tab<0?draft.slice(0,5).every(x=>x===j):draft[tab]===j;
  const colors=[Sugar.sponge,Sugar.cream,Sugar.jam,Sugar.jam,Sugar.tray][tab]||Sugar.jam;
  const bg=tab<0?'linear-gradient('+hex(Sugar.cream[j])+' 33%,'+hex(Sugar.jam[j])+' 33% 57%,'+hex(Sugar.sponge[j])+' 57%)':hex(colors[j]);
  let price=tab<0?R.bill(d,[...Array(5).fill(j),0,0,0,0]).price:R.owns(d,tab,j)?0:Math.round(R.cost(tab,j));
  return '<button class="'+(sel?'chosen':'')+'" id="piece'+j+'"><i style="background:'+bg+'"></i>'+items[j]+(price?'<b>'+price+'</b>':'')+'</button>'
 };
 $('shelf').innerHTML='<div class="ribbon">拖动旋转　·　'+(b.price?'试搭合计 '+b.price+' 金币':'已拥有，可直接使用')+'</div><header><strong>'+(chef?'甜点师换装':'我的招牌蛋糕')+'</strong><button id="switch">'+(chef?'设计蛋糕':'装扮厨师')+' ⇄</button>'+(chef?'':'<button id="height">'+(high?'看 5 层':'看 '+R.spec(d).cap+' 层')+'</button>')+'</header><div class="grid">'+tabs.map(t=>'<button id="tab'+t+'" class="'+(tab===t?'chosen':'')+'">'+(R.tabs[t]||'套装')+'</button>').join('')+'</div><div class="swatches">'+items.map((_,j)=>swatch(j)).join('')+'<button id="undo">↶ 还原</button></div><footer><button id="owned">只用已有</button><button class="pay" id="use">'+(b.price?'购买搭配 · '+b.price:'保存并使用')+'</button></footer>';
 $('switch').onclick=()=>{chef=!chef;tab=chef?5:-1;paint()};
 if(!chef)$('height').onclick=()=>{high=!high;paint()};
 for(let i of tabs)$('tab'+i).onclick=()=>{tab=i;paint()};
 items.forEach((_,j)=>$('piece'+j).onclick=()=>{if(tab<0)draft.fill(j,0,5);else draft[tab]=j;A.play('click');paint()});
 $('undo').onclick=()=>{draft=d.parts.slice();paint()};
 $('owned').onclick=()=>{draft=draft.map((j,i)=>R.owns(d,i,j)?j:d.parts[i]);paint()};
 const equip=()=>{if(R.wear(d,draft)){write();A.play('done');shop()}};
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
 const stat=(i,n)=>[(3.35-.25*n).toFixed(2)+' 秒',n*7+'%',(100+n*10)+'%',(1.42+n*.156).toFixed(2)+' 秒'][i];
 let actions={back:close};
 const rows=d.levels.map((n,i)=>{
  actions['up'+i]=()=>{if(R.buy(d,i)){write();A.play('gold');improve()}};
  return '<div class="line"><div>'+R.skills[i]+' · Lv.'+n+'<small>'+['冷却','减晃','范围','保护'][i]+' '+stat(i,n)+(n<5?' → '+stat(i,n+1):'')+'</small></div><button id="up'+i+'" '+(d.coins>=R.fees[n]?'':'disabled')+'>'+(n<5?'★ '+R.fees[n]:'满级')+'</button></div>'
 }).join('');
 dialog('<h3>能力升级　★ '+d.coins+'</h3>'+rows+'<button id="back" class="cta">完成</button>',actions)
}
function map(w=d.open,r=0){
 let actions={back:close,play:()=>{if(w<=d.open){quick={world:w,r};solo()}}};
 const cells=R.worlds.map((name,i)=>{
  actions['area'+i]=()=>map(i,r);
  return '<button id="area'+i+'" class="soft '+(i===w?'pick':'')+'">'+name+'<small>'+(i>d.open?'通过第 '+i*5+' 关解锁':'第 '+(i*5+1)+' – '+(i*5+5)+' 关')+'</small></button>'
 }).join('');
 const sizes=R.rounds.map((_,i)=>{actions['size'+i]=()=>map(w,i);return '<button id="size'+i+'" class="soft '+(i===r?'pick':'')+'">'+(6+i)+'人</button>'}).join('');
 dialog('<h3>世界地图 · 自由赛</h3><div class="pair">'+cells+'</div><p>'+R.traits[w]+'</p><div class="grid">'+sizes+'</div><small>自由赛可赚金币，不推进关卡</small><button id="play" class="cta" '+(w>d.open?'disabled':'')+'>'+(w>d.open?'尚未解锁':'开始自由赛')+'</button><button id="back" class="link">返回主线</button>',actions)
}
$('map').onclick=()=>map();$('shop').onclick=shop;$('diy').onclick=design;$('upgrade').onclick=$('improve').onclick=improve;
function reset(){
 release();A.open();A.pause(false);bank=0;then=performance.now();setMode('play');S.clear();
 lastSeq=0;hot=false;alarm=0;ready=false;tx=v.players[me].x;sendDelay=0;cue=0;section=0;
 A.play('go');update(0)
}
function solo(){
 S.dress(d,d.parts,'play');
 sim=R.start((Date.now()^Math.floor(Math.random()*4294967295))>>>0,d,quick);me=0;v=R.view(sim);reset()
}
$('start').onclick=solo;$('exit').onclick=shop;
$('help').onclick=()=>{
 A.open();A.play('click');
 dialog('<h3>把最高的蛋糕送到终点！</h3><p>自动向前跑，左右滑动转向。<br>草莓蛋糕 <b>+1 层</b>，金色蛋糕 <b>+2 层</b>。</p><p>点「冲撞」撞向脚下有红圈的对手，<br>谁先捡到掉落的蛋糕就归谁。<br>躲开拳套、擀面杖和巧克力酱。</p><p>蛋糕越高越容易倒，平衡条快到红区时，<br>松开手，别猛打方向！</p><small>礼盒自动触发拳套、护盾、磁铁或暴走。<br>守冠 5 秒 +8 金币，撞中领跑者另奖 10。<br>必须转向或冲撞，终点比层数，同分并列。<br>键盘用左右键或 A / D 移动，空格冲撞。</small><button class="cta" id="try">开始送蛋糕</button><button class="link" id="back">返回</button>',{try:solo,back:home})
};
function pause(){
 if(mode!=='play'||paused||!$('popup').hidden)return;
 release();

 paused=true;A.pause(true);
 dialog('<h3>歇一歇</h3><p>左右滑动捡蛋糕，点冲撞抢一层。<br>急转时小心蛋糕甩出去！</p><button class="cta" id="keep">继续玩</button><div class="links"><button id="retry">重新开始</button><button id="back">回到首页</button></div>',{keep:()=>{$('popup').hidden=true;paused=false;then=performance.now();A.pause(false)},retry:solo,back:home})
}
$('pause').onclick=pause;
function accepts(){return mode==='play'&&!paused&&$('popup').hidden&&v.phase==='race'}
function send(dash=false){
 if(!accepts())return;
 const x=Math.round(tx*100)/100;
 R.steer(sim,me,x,dash);
 changed=false;sendDelay=.035
}
function charge(){
 if(!accepts())return;
 ready=true;
 const p=v.players[me];
 if(!R.ready(p)){S.flash(p.stun?'稳一稳！':'冲撞冷却中');return}
 if(R.target(v,p)<0){S.flash('靠近对手再撞！');A.play('tick');return}
 tx=p.x;send(true)
}
$('dash').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();charge()});
$('dash').addEventListener('click',e=>{if(e.detail===0)charge()});
hud.addEventListener('pointerdown',e=>{
 if(!accepts()||ptr!==null||e.button!==0)return;
 ptr=e.pointerId;hud.setPointerCapture(ptr);origin=e.clientX;
 ready=true;
 const p=v.players[me],under=S.fromX(origin);
 tx=anchor=e.clientY<hud.clientHeight*.82?under:p.x;
 send();e.preventDefault()
});
hud.addEventListener('pointermove',e=>{
 if(ptr!==e.pointerId||!accepts())return;
 const n=anchor+(e.clientX-origin)*15.2/hud.clientWidth;
 tx=R.clamp(n,-R.limit,R.limit);if(n!==tx){anchor=tx;origin=e.clientX}
 changed=true
});
function endPress(e){
 if(ptr!==e.pointerId)return;
 ptr=null;if(changed)send()
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(type,endPress);
hud.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('keydown',e=>{
 if(e.repeat)return;const k=e.code;
 if(k==='Escape'){
  if(!$('poster').hidden)$('close').click();else if(!$('popup').hidden&&$('keep'))$('keep').click();else if(!$('popup').hidden||mode==='end')home();else if(mode==='play')pause();return
 }
 if((k==='Enter'||k==='Space')&&mode!=='play'&&$('popup').hidden&&$('poster').hidden&&!e.target.closest('button,a')){
  e.preventDefault();if(mode==='home')solo();else if(mode==='end')$('again').click();return
 }
 if(!accepts()||!['ArrowLeft','ArrowRight','KeyA','KeyD','Space','Enter'].includes(k))return;
 e.preventDefault();ready=true;
 if(k==='Space'||k==='Enter')charge();
 else{if(!keys.size)tx=v.players[me].x;keys.add(k)}
});
window.addEventListener('keyup',e=>{
 if(!keys.delete(e.code))return;
 if(!keys.size){tx=R.clamp(v.players[me].x+v.players[me].vx*.081,-R.limit,R.limit);send()}
});
window.addEventListener('blur',()=>{if(mode==='play')release()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(mode==='play')pause();A.pause(true)}
 else{then=performance.now();A.pause(paused)}
});
function syncFx(){
 for(const e of v.events){
  if(e.id<=lastSeq)continue;lastSeq=e.id;
  if(v.t-e.t>.59)continue;
  const own=e.a===me;
  S.event(e,v,me);
  if(e.type==='finish'){A.play(R.place(v,me)===1?'done':'wow');continue}
  if(!own&&!(e.type==='hit'&&e.b===me))continue;
  if(e.type==='hit'||e.type==='smash'){A.play(e.type);if(own)A.play('splat')}
  else A.play(['save','steal'].includes(e.type)?'gold':e.type)
 }
}
function update(dt){
 const p=v.players[me],part=+(v.t>=32),cfg=v.cfg;
 text($('layers'),p.score);text($('rank'),R.place(v,me));
 text($('district'),R.worlds[cfg.world]+' · '+Math.ceil(40-v.t)+'s');
 text($('mission'),v.phase!=='race'?'送达！ · 甜点领奖台':part?'疯狂派对 · '+Math.ceil(40-v.t)+' 秒　冲撞加速！':(cfg.free?'自由赛':'第 '+(cfg.level+1)+' 关')+' · '+cfg.count+' 人 · '+(cfg.goal===1?'夺冠':'前 '+cfg.goal+' 名')+(cfg.free?'':'晋级'));
 text($('cash'),d.coins+p.earned);
 hud.classList.toggle('rush',!!part);
 text($('buff'),[p.power?'重拳 ×3':'',p.bubble?'护盾':'',p.fire?'暴走 '+Math.ceil(p.fire)+'s':'',p.mag?'磁铁 '+Math.ceil(p.mag)+'s':'',v.king===0?'♛ 守冠中':''].filter(Boolean).join('　'));
 $('progress').style.transform='scaleX('+R.clamp(v.dist/R.length,.012,1)+')';
 const q=R.target(v,p),waiting=v.phase!=='race';
 $('dash').classList.toggle('off',!R.ready(p)||q<0);
 $('dash').hidden=waiting;
 $('dash').classList.toggle('pro',p.lv[0]>=3||!!p.power);
 text($('dash').querySelector('span'),p.cd>.01?p.cd.toFixed(1)+'s':q<0?'靠近':'冲撞');
 let danger=Math.abs(p.tilt)>.686;
 if(danger&&!hot&&v.t>alarm){alarm=v.t+.93;A.play('warn')}
 hot=danger;
 if(section!==part){section=part;S.flash('抢三层超级蛋糕！');A.play('wow')}
 if(v.t>=32){let k=Math.ceil(40-v.t);if(k!==cue&&k>0){cue=k;A.play(k===1?'last':'tick')}}
 $('pad').classList.toggle('hot',danger);
 $('hand').toggleAttribute('hidden',ready||waiting);
 $('marker').style.left=(50+46*R.clamp(p.tilt,-1,1))+'%';
 text($('meterTitle'),waiting?'终点':p.slip?'打滑中':danger?'要倒了！':'平衡');
 text($('hint'),waiting?'成功送达 '+p.score+' 层':!ready?(cfg.world?R.traits[cfg.world]:'左右滑动，捡蛋糕'):p.stun?'奶油糊脸啦！':danger?'松手稳住！':p.slip?'轻轻转向':v.t<3?'躲开前方拳套':!p.moves?'左右移动才可晋级':p.score>=cfg.cap?'满层！守住就赢':p.score===0?'空盘也能捡回来':q>=0&&R.ready(p)?'可撞 '+R.names[q]:v.dist>211?'最后冲刺！':'左右滑动捡蛋糕')
}
function results(){
 release();setMode('end');const p=v.players[me],rank=R.place(v,me);
 const reward=R.settle(sim,d);write();$('end').querySelector('.card').scrollTop=0;$('board').scrollTop=0;
 const champs=v.players.filter(q=>R.place(v,q.i)===1);
 $('portrait').src=S.print(v,anim,me).toDataURL('image/jpeg',.88);
 text($('champ'),reward.final?(d.level?'扩建成功 · '+R.shops[d.open]:'巡回赛总冠军！'):quick?'自由赛 · '+R.worlds[v.cfg.world]:reward.pass?'晋级成功！':!p.moves?'需要转向或冲撞才能晋级':'差一点！保留金币，再试一次');
 text($('place'),rank===1?(champs.length>1?'并列冠军！':'甜点冠军！'):'第 '+rank+' 名 · '+p.score+' 层');
 text($('summary'),'峰值 '+p.peak+' 层　·　撞中 '+p.hits+' 次　·　送达 '+p.score+' 层');
 $('board').innerHTML='<div class="row"><span>排名</span><span>甜点师</span><span>冲撞</span><span>抢层</span><span>送达</span></div>'+v.order.map(i=>{
  const q=v.players[i];return '<div class="row '+(i===me?'me':'')+'"><span>'+R.place(v,i)+'</span><span><i style="color:'+['#ff3156','#b965ff','#01c690','#ffad0a'][i%4]+'"><svg><use href="#i-cake"/></svg></i>'+R.names[i]+(i===me?' · 你':'')+'</span><span>'+q.hits+'</span><span>'+q.stolen+'</span><span>'+q.score+' 层</span></div>'
 }).join('');
 if(rank>3)$('board').scrollTop=Math.max(0,$('board').querySelector('.me').offsetTop-$('board').firstElementChild.offsetTop-$('board').offsetHeight*.48);
 text($('record'),'金币 +'+reward.total+'  ·  本局 '+p.earned+'  +  奖励 '+reward.bonus+'　余额 '+d.coins);
 text($('again'),quick?'再赛一局':reward.pass?d.level?'下一关 · '+(d.level+1):'新赛季':'重试本关')
}
$('again').onclick=()=>{if(mode==='end')solo()};
$('ticket').onclick=()=>{
 const can=document.createElement('canvas'),ctx=can.getContext('2d');can.width=1050;can.height=1390;
 const p=v.players[me],rank=R.place(v,me);
 ctx.fillStyle='#781841';ctx.fillRect(0,0,1050,1390);
 const title=(t,x,y,size,color='#fff',align='center')=>{ctx.fillStyle=color;ctx.textAlign=align;ctx.font='1000 '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(t,x,y)};
 title('SAVE MY CAKE!',55,93,70,'#ffec75','left');title('蛋糕保卫战',993,90,49,'white','right');
 ctx.drawImage(S.print(v,anim,me),0,141);
 ctx.fillStyle='#fff8e7';ctx.fillRect(0,983,1050,288);
 title(R.names[me]+' 的甜点纪念照',49,1085,57,'#692140','left');title('第 '+rank+' 名',997,1088,66,'#ff4161','right');
 title('送达 '+p.score+' 层　·　抢到 '+p.stolen+' 层　·　撞中 '+p.hits+' 次',525,1190,47,'#973052');
 title(R.worlds[v.cfg.world]+'    /    '+(v.cfg.free?'自由赛':'第 '+(v.cfg.level+1)+' 关')+'    ★    CAKE  CLUB',525,1346,34,'#fff69f');
 $('pass').src=can.toDataURL('image/jpeg',.95);$('save').href=$('pass').src;$('save').download='Save-My-Cake-'+p.score+'.jpg';$('poster').hidden=false;A.play('click')
};
$('close').onclick=()=>{$('poster').hidden=true;A.play('click')};
function render(t){
 const dt=R.clamp((t-then)/1000,0,.2);then=t;
 if(!paused&&!document.hidden){
  anim+=dt;
  if(mode==='play'){
   sendDelay-=dt;
   if(keys.size&&accepts()){
    const side=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    if(side){tx=R.clamp(tx+side*dt*8.44,-R.limit,R.limit);changed=true}
   }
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
    S.draw(v,anim,dt,me)
   }
  }else if(mode!=='end'||Math.floor(t/66)!==Math.floor((t-dt*1000)/66))S.draw(v,anim,dt,me,true)
 }
 requestAnimationFrame(render)
}
home();
if(location.search.includes('check=1'))window.readCake=()=>({mode,v,d,sim,ready,paused,quick});
requestAnimationFrame(render)
})();
