(function(){
'use strict';
const $=id=>document.getElementById(id),R=Rocket,S=Stage,A=PSound,game=$('game');
const ico=k=>'<svg><use href="#icon'+k+'"/></svg>';
function store(k,x){try{localStorage.setItem('rocketTour2:'+k,String(x))}catch{}}
function read(k,d,max){try{return R.clamp(Math.floor(+localStorage.getItem('rocketTour2:'+k)||d),d,max)}catch{return d}}
let open=read('open',1,31),best=read('best',0,1e7),suit=read('look',0,Math.floor((open-1)/5));
let color=read('color',0,4),dye=0;const inks=['原版','樱桃红','冰川蓝','葡萄紫','橘子汽水'];
let s=R.game(),v=R.view(s),anim=0,then=performance.now(),bank=0,mode='home',paused=false,seen=read('moved',0,1);
let lap=-1,warning=false,lastEvent=-1,oldCount=0,after=0,hint='',theme=0,turn=0,fitting=0;
const once=new Set(),wear=['红焰机长','月兔宇航服','青柠星人','土星礼帽','霓虹墨镜','甜心糖霜','银河光环'];
const set=(id,str)=>{let el=$(id);if(el.textContent!==str)el.textContent=str};
const badge=i=>'<svg><use href="#mod'+i+'"/></svg>';
function getPilot(){
 try{
  const data=localStorage.getItem('rocketTour2:garage');
  if(data)return R.wallet(JSON.parse(data));
  const legacy=JSON.parse(localStorage.getItem('rocketTour2:drive'));
  if(legacy){
   const migrated=R.migrate(legacy);
   store('garage',JSON.stringify(migrated));return migrated
  }
 }catch{}
 return R.wallet()
}
let pilot=getPilot(),saved=null;
function remember(){
 if(saved===s.pilot)return;
 saved=pilot=s.pilot;store('garage',JSON.stringify(pilot));showDrive()
}
function showDrive(){
 const b=$('drive'),play=mode==='play';
 b.hidden=!play&&mode!=='home'&&mode!=='end';b.disabled=play;
 set('money',String(pilot.coins));
 b.classList.toggle('ready',!play&&pilot.levels.some(l=>R.prices[l]<=pilot.coins));
 const meter=$('meter'),need=R.goalFor(pilot.levels[0]);
 meter.hidden=!play||!need;
 if(!meter.hidden){
  const lit=s.board?.bonus?need:pilot.lights;
  meter.innerHTML=Array.from({length:need},(_,j)=>'<i class="'+(j<lit?'lit':'')+'">'+badge(0)+'</i>').join('')+'<b>+1格</b>'
 }
 if($('tune'))$('tune').classList.toggle('ready',b.classList.contains('ready'));
 S.equip(pilot.levels)
}
function effect(i,l){
 return [l?'满载 '+R.goalFor(l)+' 次，多飞 1 格':'安装后满载点亮火箭', '超载时 '+l*6+'% 救回 1 格', '起飞金币 ×'+(1+.2*l).toFixed(1)][i]
}
function garage(changed=-1){
 const labels=['双喷背包','救援护盾','金币雨'];
 const rows=pilot.levels.map((l,i)=>{
  const price=R.prices[l],ok=pilot.coins>=price;
  return '<div class="mod m'+i+(i===changed?' installed':'')+'"><div class="emblem">'+badge(i)+'</div><div><b>'+R.namesGear[i]+' <em>Lv.'+l+'</em></b><div class="ticks">'+[1,2,3,4,5].map(j=>'<i class="'+(j<=l?'on':'')+'"></i>').join('')+'</div><small>'+effect(i,l)+'</small><strong>'+(price?'↑ '+effect(i,l+1):'金色限定 · '+labels[i])+'</strong></div><button id="buy'+i+'" '+(ok?'':'disabled')+'>'+(price?'<b>'+badge(2)+price+'</b>'+(ok?(l?'升级':'安装'):'差 '+(price-pilot.coins)):'已满级')+'</button></div>'
 }).join('');
 const msg=changed<0?'普通 +10　连满依次 +30 / 50 / 80':'改装成功！'+R.namesGear[changed]+' · '+effect(changed,pilot.levels[changed]);
 card('<div class="work"><h3>火箭改装<span>'+badge(2)+pilot.coins+'</span></h3><div class="notice">'+msg+'</div>'+rows+'<small>引擎靠满载点亮，亮满自动助推。<br>中断连满从头计，通关另得 100 金币。</small><button id="got" class="cta">'+(mode==='end'?'返回结算':'准备出发')+'</button></div>',{got:()=>{$('popup').hidden=true}});
 pilot.levels.forEach((l,i)=>$('buy'+i).onclick=()=>{
  const next=R.buy(pilot,i);if(next===pilot)return;
  pilot=next;store('garage',JSON.stringify(pilot));showDrive();A.play('fit');garage(i)
 })
}
$('drive').onclick=click(()=>garage());
function setMode(next){
 mode=game.dataset.mode=next;showDrive();
 for(let k of ['home','play','party','end','closet'])$(k).hidden=k!==mode;
 $('popup').hidden=$('poster').hidden=true;$('pause').hidden=mode!=='play';$('sound').hidden=false;paused=false;
 $('card').replaceChildren();then=performance.now();bank=0
}
function click(fn){return ()=>{A.open();A.play('click');fn()}}
function card(html,handlers){
 $('popup').hidden=false;$('card').innerHTML=html;
 for(const [id,fn] of Object.entries(handlers))$(id).onclick=click(fn)
}
function home(){
 setMode('home');A.pause(false);S.outfit(suit,color);
 $('start').querySelector('span').textContent=open===1?'出发去月球':open===31?'挑战无限派对':'第 '+open+' 关 · 继续';
 $('map').textContent=open===1?'星际航线':'航线 '+(open-1)+'/30';
}
function begin(lv){
 if(lv<1||lv>open)return;
 setMode('play');A.pause(false);A.open();A.play('go');s=R.game(lv,((Date.now()^Math.floor(Math.random()*4294967296))>>>0),pilot);v=R.view(s);
 lap=-1;S.outfit(suit,color);updateHUD(S.draw(v,anim,.01));
}
$('start').onclick=()=>begin(open);
$('help').onclick=click(()=>card('<h3>点火前，随时换船</h3><div class="rules">'+['未满 +1','正好 +3','超载 0'].map((j,i)=>'<span style="--c:'+['#1382dd','#08b386','#fb4164'][i]+'">'+[2,3,4][i]+' / 3<br>'+j+'</span>').join('')+
 '</div><p>点火箭或下方人数牌登船。<br>每关最多发射 5 次，飞到目标就过关。<br>人数牌上，左边是人数，右边是限载。</p><small>普通起飞赚 10 金币，连续满载赚 30、50、80。<br>在首页或结算页点「改装」升级三种装备。<br>每 5 关抵达一个星球，解锁新造型。<br>键盘 1 / 2 / 3 换船，Esc 暂停</small><button class="cta" id="lets">开始抢座</button><button class="link" id="back">返回</button>',{lets:()=>begin(open),back:home}));
function map(page){
 theme=(page+6)%6;
 const w=theme,a=1+w*5;
 let rows='';
 for(let i=a;i<a+5;i++){
  const c=R.config(i);
  rows+='<button class="stop '+(open===i?'current':'')+'" data-lv="'+i+'" '+(open<i?'disabled':'')+'><b>'+String(i).padStart(2,'0')+'</b><span>'+c.title+'</span><small>'+c.n+'人 · '+c.goal+'格</small><em>'+(open<i?'锁':open>i?'✓':'›')+'</em></button>'
 }
 card('<header><button id="prev" aria-label="上个星球">‹</button><div><small>星际航线　'+(w+1)+' / 6</small><h3>'+R.parties[w]+'</h3></div><button id="next" aria-label="下个星球">›</button></header>'+
 '<div class="stops">'+rows+'</div><button id="endless" class="infinite" '+(open<31?'disabled':'')+'>∞　无限派对　'+(open<31?'第 30 关后开启':'最远 '+best+' 格')+'</button><button class="link" id="back">返回</button>',{prev:()=>map(w-1),next:()=>map(w+1),endless:()=>begin(31),back:home});
 for(let el of document.querySelectorAll('[data-lv]'))el.onclick=()=>begin(+el.dataset.lv)
}
$('map').onclick=click(()=>map(Math.min(5,Math.floor((open-1)/5))));
function preview(){
 S.outfit(fitting,dye);
 $('closetName').innerHTML=wear[fitting]+'<div id="mix"><button id="less" aria-label="上一种颜色">‹</button><b>飞行服 · '+inks[dye]+'</b><button id="more" aria-label="下一种颜色">›</button></div>';
 $('less').onclick=click(()=>{dye=(dye+4)%5;preview()});$('more').onclick=click(()=>{dye=(dye+1)%5;preview()});
 const ok=fitting*5<open;
 $('wardrobe').innerHTML='<div class="dyes">'+wear.map((n,i)=>'<button data-look="'+i+'" class="'+(i===fitting?'on':'')+'" aria-label="'+n+'" style="--dye:'+['#fe455d','#ffe5f2','#a5ee49','#00ceff','#cd62ff','#ff81b3','#7152ff'][i]+'">'+(i*5>=open?'·':i===suit?'✓':'')+'</button>').join('')+'</div><button class="cta" id="wear" '+(ok?'':'disabled')+'>'+(ok?'穿这套':'通过第 '+(fitting*5)+' 关解锁')+'</button><button class="link" id="cancel">返回</button>';
 for(let b of $('wardrobe').querySelectorAll('[data-look]'))b.onclick=click(()=>{fitting=+b.dataset.look;preview()});
 $('wear').onclick=click(()=>{if(ok){suit=fitting;color=dye;store('color',dye);store('look',suit);home()}});
 $('cancel').onclick=click(home)
}
$('style').onclick=click(()=>{setMode('closet');turn=0;S.turn(turn);fitting=suit;dye=color;preview()});
let swipe=null;
$('closet').onpointerdown=e=>{if(e.target.closest('button'))return;swipe=e.clientX;$('closet').setPointerCapture(e.pointerId)};
$('closet').onpointermove=e=>{if(swipe!==null){turn+=(e.clientX-swipe)*.023;swipe=e.clientX;S.turn(turn)}};
$('closet').onpointerup=$('closet').onpointercancel=()=>swipe=null;
function resume(){paused=false;$('popup').hidden=true;A.pause(false);then=performance.now()}
function pause(){
 if(mode!=='play'||paused)return;
 paused=true;A.pause(true);
 card('<h3>发射暂停</h3><p>'+s.cfg.title+' · '+s.distance+' 格</p><p>金币 '+pilot.coins+'　连满 '+s.combo+' 次</p><small>普通起飞 +1　完美满载 +3　超载 0</small><button class="cta" id="keep">继续抢座</button><button class="link" id="retry">重新挑战</button><button class="link" id="leave">回首页</button>',{keep:resume,retry:()=>begin(s.level),leave:home})
}
$('pause').onclick=pause;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pause();A.pause(true)}else{then=performance.now();A.pause(paused)}
});
function choose(k){
 if(paused||mode!=='play'||!R.select(s,k))return;
 if(!seen){seen=1;store('moved',1)}
 A.play(s.switches===1?'lock':'swap');v=R.view(s)
}
const targets=R.ships.map(({name,color,dark,hi},k)=>{
 const b=document.createElement('button');b.id='ship'+k;b.className='seat';
 b.style.cssText='--c:'+color+';--d:'+dark+';--h:'+hi;
 b.innerHTML='<div class="numeral">'+ico(k)+'<b></b></div><span></span>';
 b.onpointerdown=e=>{if(e.button===0){e.preventDefault();choose(k)}};
 b.onclick=e=>{if(!e.detail)choose(k)};$('buttons').appendChild(b);return b
});
$('play').onpointerdown=e=>{
 if(e.target.closest('button')||e.button!==0)return;
 const bounds=game.getBoundingClientRect(),y=e.clientY-bounds.top;
 if(y>bounds.height*.5-bounds.width*.37&&y<bounds.height*.5+bounds.width*.38)choose(R.clamp(Math.floor((e.clientX-bounds.left)/bounds.width*3),0,2))
};
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.key==='Escape'){if(paused)resume();else if(mode==='play')pause();else if(!$('poster').hidden)$('poster').hidden=true;else if(!$('popup').hidden)$('popup').hidden=true;else if(mode==='closet'||mode==='home')home();return}
 if(mode==='play'&&!paused&&/^[123]$/.test(e.key))choose(Number(e.key)-1)
});
function sound(name,time){
 if(v.t>=time&&!once.has(name)){once.add(name);A.play(name)}
}
function eventText(e){
 let ship=R.ships[e.k].name,other=R.ships[e.other].name;
 if(!e.done)return ['','等等我！太空兔要上'+ship,ship+'要收蛋糕！占 2 座',ship+'即将多出 2 座',ship+'即将双倍起飞',ship+'和'+other+'各来 1 位',ship+'有乘客要被吸走','彩纸来袭！即将隐藏人数'][e.kind];
 return ['','太空兔登船 +1',ship+' · 蛋糕占 2 座',ship+' · 气球加 2 座',ship+' · 双倍起飞','外星人已登船','飞碟带走了 1 位','彩纸遮住了人数'][e.kind]
}
let stampLife=-1,lastChoice=-1;
function updateHUD(points){
 if(v.phase==='pick'){
  const pin=$('pin');pin.classList.toggle('under',!!points.below);
  pin.style.left=Math.round(points.point[0])+'px';pin.style.top=Math.round(points.point[1])+'px'
 }
 if(lap===v.round&&stampLife===v.tick&&lastChoice===v.switches)return;
 stampLife=v.tick;lastChoice=v.switches;
 const c=v.cfg,e=v.event,fly=v.phase==='fly',left=c.seconds-v.t,k=v.seats[0],n=v.nums;
 if(lap!==v.round){
  lap=v.round;showDrive();warning=false;lastEvent=-1;oldCount=0;once.clear();hint='';
  $('round').innerHTML=c.endless?'<small>无限</small><b>'+(v.round+1)+'</b>轮':'<small>第 '+s.level+' 关</small><b>'+(v.round+1)+'/5</b>';
  $('score').innerHTML='<b id="dist"></b><small>'+(c.endless?'格':'/ '+c.goal+' 格')+'</small>';
  $('route').innerHTML='<b>'+(c.endless?'♥'.repeat(v.lives):c.title)+'<em id="height"></em></b><div id="steps">'+Array.from({length:c.endless?5:c.goal},()=>'<i></i>').join('')+'</div>';
  if(lap)A.play('go')
 }
 const amount=fly?v.board.from+Math.round(v.board.gain*R.clamp((v.t-.76)/2.43,0,1)):v.distance;
 let travel=c.endless?0:Math.min(1,(fly?(v.board.from+v.board.gain*R.clamp((v.t-.76)/2.43,0,1)):v.distance)/c.goal);
 const stops=[0,10,80,420,35000,384400],ix=c.idx%5;
 let km=c.endless?0:Math.round(stops[ix]+(stops[ix+1]-stops[ix])*travel);
 set('height',c.endless?'':c.world===0?(km<10000?' · '+km+' km':' · '+(km/10000).toFixed(1)+' 万公里'):' · '+Math.floor((ix+travel)*20)+'%');
 set('dist',String(amount));
 const cells=$('steps').children;
 for(let i=0;i<cells.length;i++)cells[i].classList.toggle('on',i<(c.endless?v.round%5+1:amount));
 $('clock').style.setProperty('--prog',fly?'100%':(left/c.seconds*100)+'%');
 $('clock').classList.toggle('urgent',!fly&&left<=1.5);
 set('time',fly?(v.board.gain?'↑':'×'):left>1.5?String(Math.ceil(left)):left.toFixed(1));
 $('pin').hidden=fly;$('buttons').hidden=fly;$('hand').toggleAttribute('hidden',!!seen||fly||k>=0);$('outcome').hidden=!fly;
 if(fly){
  const b=v.board;
  sound('swoosh',.01);
  if(b.earned)sound('coin',1.32);
  if(b.gain){sound('boost',.58);sound(b.perfect?'wow':'bonus',1.47)}
  else{sound('oops',.33);if(k>=0){sound('pop',1.01);sound('splash',1.82)}}
  if(hint!=='fly'){
   hint='fly';
   $('tip').hidden=!b.gain;
   if(b.gain){
    $('tip').className='driveFly'+(b.bonus||b.rescue||b.combo>=2?' levelUp':'');
    $('tip').innerHTML=b.rescue?badge(1)+'<b>救援成功！保住 1 格</b>':badge(2)+'<b>+'+b.earned+' 金币</b><strong>'+(b.combo>=2?b.combo+' 连满！':pilot.levels[2]?'淘金 ×'+(1+.2*pilot.levels[2]).toFixed(1):'')+'</strong>'+(b.bonus?'助推 +1 格':b.perfect&&pilot.levels[0]?'点亮 1 枚':'');
    if(b.rescue||b.bonus)A.play('fit')
   }
   $('stamp').innerHTML=(k<0?'没赶上！':b.rescue?'紧急救援！':!b.gain?'超载翻车！':b.bonus?'超级助推！':b.perfect?'完美满载！':'安全起飞')+'<b>+'+b.gain+'</b>';
   set('why',k<0?'下次直接点一艘火箭':R.ships[k].name+'　'+n[k]+' / '+v.caps[k]+(b.rescue?'　超载 · 护盾救回':(v.mult[k]>1?'　双倍':'')+(b.gain?(b.bonus?'　'+b.base+' 格 + 助推 1 格':'　升空 '+b.gain+' 格'):'　全员弹飞')));
   $('manifest').innerHTML=n.map((a,i)=>'<div class="'+(a>v.caps[i]?'bad':'')+'" style="--c:'+R.ships[i].hi+'">'+ico(i)+a+'/'+v.caps[i]+'<b>+'+b.points[i]+'</b></div>').join('')
  }
  return
 }
 if(oldCount!==Math.ceil(left)){oldCount=Math.ceil(left);if(oldCount<=3)A.play(oldCount===1?'last':'tick')}
 const event=e.kind&&v.t>=e.warn;
 if(event&&lastEvent!==+e.done){lastEvent=+e.done;A.play(e.done?'pop':'approach')}
 const over=!v.secret&&k>=0&&n[k]>v.caps[k],full=!v.secret&&k>=0&&n[k]===v.caps[k];
 if(over&&!warning)A.play('alarm');warning=over;
 let message=event&&!e.done?eventText(e):over?'超载了！快换船':event?eventText(e):k<0?'点火箭抢座 · 刚好满员 +3':full?'刚刚好，别再来啦！':'再来 '+(v.caps[k]-n[k])+' 人就满载';
 if(full&&hint!==message)A.play('bonus');
 hint=message;$('tip').hidden=false;$('tip').className=over?'warn':event?'secret':'';
 if($('tip').childElementCount)$('tip').replaceChildren();set('tip',message);
 for(let i=0;i<3;i++){
  const b=targets[i],over=!v.secret&&n[i]>v.caps[i],full=!v.secret&&n[i]===v.caps[i];
  const warning=event&&!e.done&&e.kind!==7&&(e.k===i||e.kind===5&&e.other===i);
  const nextClass='seat'+(k===i?' sel':'')+(over?' full':full?' good':'')+(warning?' incoming':'');
  if(b.className!==nextClass)b.className=nextClass;
  const val=(v.secret?'?':n[i])+'/'+v.caps[i],sub=v.secret?'点火揭晓':over?'超载 0':full?'满载 +'+3*v.mult[i]:v.mult[i]===2?'双倍 ×2':'升空 +1';
  if(b.querySelector('b').textContent!==val)b.querySelector('b').textContent=val;
  if(b.lastChild.textContent!==sub)b.lastChild.textContent=sub;
  const label=R.ships[i].name+' '+val+' '+sub;
  if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
  if(b.getAttribute('aria-pressed')!==String(k===i))b.setAttribute('aria-pressed',String(k===i))
 }
}
function finish(){
 const c=v.cfg;
 if(v.win&&s.level===open){open++;store('open',open)}
 if(c.endless&&s.distance>best){best=s.distance;store('best',best)}
 after=0;
 if(v.win&&s.level%5===0){
  setMode('party');once.clear();A.play('swoosh');
  $('partyTag').innerHTML='<small>PARTY 0'+(c.world+1)+'</small><br>'+R.parties[c.world]+'！'
 }else result()
}
function result(){
 setMode('end');A.play(v.win?'done':'oops');
 const win=v.win,c=v.cfg,boss=win&&s.level%5===0;
 const title=c.endless?'太空漫游结束':win?boss?'派对圆满！':'成功到站！':'还差 '+(c.goal-s.distance)+' 格！';
 $('summary').innerHTML='<small>'+(c.endless?'无限派对 · 最远 '+best+' 格':'第 '+s.level+' 关 · '+c.title)+'</small><h2>'+title+'</h2><div class="flights">'+v.history.map(b=>'<i class="'+(b.perfect?'hot':!b.gain?'cold':'')+'">+'+b.gain+'</i>').join('')+'</div>';
 if(boss)$('summary').innerHTML+='<small>解锁造型 · '+wear[c.world+1]+'</small>';
  $('continueBox').innerHTML='<div class="slogan earnings">'+badge(2)+'本局 +'+s.takings+(s.prize?'（含通关 +100）':'')+'</div><button class="cta" id="again">'+(win?s.level===30?'开启无限派对':'进入第 '+(s.level+1)+' 关 ›':'再试一次')+'</button><div class="links"><button id="tune">升级装备</button>'+(win?'<button id="photo">合影</button><button id="replay">重玩</button>':'<button id="levels">星际航线</button>')+'<button id="exit">回首页</button></div>';
 $('tune').onclick=click(()=>garage());
 $('tune').classList.toggle('ready',$('drive').classList.contains('ready'));
 $('again').onclick=()=>begin(s.level+(win?1:0));$('exit').onclick=click(home);
 if(win){$('replay').onclick=()=>begin(s.level);$('photo').onclick=click(()=>{
  const photo=S.souvenir(v,anim).toDataURL('image/jpeg',.95);$('save').href=$('pass').src=photo;
  $('save').download='一起上天-第'+s.level+'关.jpg';$('poster').hidden=false
 })}else $('levels').onclick=click(()=>map(c.world))
}
$('close').onclick=click(()=>$('poster').hidden=true);
$('skip').onclick=click(()=>{if(after>.32)result()});
function frame(ts){
 const dt=R.clamp((ts-then)/1000,0,.18);then=ts;
 if(!paused&&!document.hidden){
  S.sample(performance.now());anim+=dt;
  if(mode==='play'){
   bank+=dt;
   while(bank+1e-8>=R.step&&s.phase!=='end'){R.tick(s);bank-=R.step}
   if(s.board)remember();
   v=R.view(s);
   // Simulation is fixed at 20 Hz. Only the drawing clock interpolates between ticks.
   v.t+=Math.max(0,bank);
   if(v.phase==='end')finish();
   else updateHUD(S.draw(v,anim,dt))
  }
  if(mode==='party'){
   after+=dt;
   if(after>=.68&&!once.has('land')){A.play('lock');once.add('land')}
   if(after>=1.23&&!once.has('dance')){A.play('dance');once.add('dance')}
   S.celebration(v,anim,after);if(after>=5.55)result()
  }
  if(mode==='end'){
   if(s.level%5===0&&s.win)S.celebration(v,anim,6);
   else S.draw({...v,phase:'fly',t:3.15},anim,dt)
  }
  if(mode==='home')S.draw(v,anim,dt,0,true);
  if(mode==='closet')S.celebration(v,anim,8,true)
 }
 requestAnimationFrame(frame)
}
home();
if(location.search.includes('check=1'))window.readRocket=()=>({mode,v,paused,open,suit,best,pilot,sim:s});
requestAnimationFrame(frame)
})();
