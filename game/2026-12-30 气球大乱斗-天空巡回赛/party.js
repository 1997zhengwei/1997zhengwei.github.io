(function(){
'use strict';
const R=Brawl,A=PSound,S=Sky,$=id=>document.getElementById(id),game=$('game'),hud=$('hud');
let mode='home',paused=false,me=0,parts=[],tab=0,zone=0,players=0,quick=null;
const key='bbChampionship1';
let save;
try{save=R.profile(JSON.parse(localStorage.getItem(key))||{best:localStorage.getItem('bbPopBest')})}catch{save=R.profile()}
function persist(){try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
function money(){
 const ready=save.levels.some(l=>R.costs[l]<=save.coins);
 text($('coins'),save.coins);
 for(const id of ['shop','train','bank'])$(id).classList.toggle('ready',ready);
 S.outfit(save.parts,save.levels)
}
let sim=R.start(1,save),v=R.view(sim),bank=0,anim=0,then=performance.now(),lastSeq=0,lastClock=-1,held=false,tx=0,ptr=null,ready=false,changed=false,previousAim=-1,sendDelay=0;
let pressMode='';
game.addEventListener('pointerdown',e=>{if(e.isPrimary)pressMode=mode},true);
game.addEventListener('click',e=>{if(e.detail&&pressMode&&pressMode!==mode){e.stopImmediatePropagation();e.preventDefault()}},true);
const keys=new Set(),inputKeys=['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=String(value)};
const icon=()=>'<svg><use href="#i-ball"/></svg>';
$('life').innerHTML=icon().repeat(3);
function release(){
 if(ptr!==null&&hud.hasPointerCapture(ptr))hud.releasePointerCapture(ptr);
 ptr=null;held=false;keys.clear();changed=false
}
function setMode(m){
 mode=m;game.dataset.mode=m;
 for(const id of ['home','hud','end'])$(id).hidden=(id==='hud'?'play':id)!==mode;
 $('poster').hidden=$('popup').hidden=true;$('pause').hidden=mode!=='play';paused=false;
 $('atlas').hidden=m!=='atlas';$('wardrobe').hidden=m!=='wardrobe';$('bank').hidden=m!=='home';
}
function dialog(html,actions){
 $('card').innerHTML=html;$('popup').hidden=false;
 for(let [id,fn] of Object.entries(actions))$(id).onclick=()=>{A.play('click');fn()}
}
function home(){
 quick=null;release();setMode('home');A.pause(false);sim=R.start(1,save);v=R.view(sim);S.clear();money();
 const {r,count}=v.cfg;
 text($('stage'),'第 '+v.cfg.level+' / 25 关　'+R.worlds[save.world]+' · '+count+' 人');
 text($('launch'),v.cfg.level===1?'开始乱斗':'继续第 '+v.cfg.level+' 关')
}
const shades=['#f83b50','#14e5ad','#ff74ac','#228eff','#ff8b1e','#ad7eff','#ffbc1b','#1cf5ef','#d36cff'];
const cash=n=>'<i class="gold">★</i> '+n;
function closet(){
 S.outfit(parts,save.levels);
 const id=parts[tab],bill=R.quote(save,parts),same=parts.every((x,i)=>x===save.parts[i]);
 $('budget').innerHTML=cash(save.coins);
 $('tabs').innerHTML=R.tabs.map((label,i)=>'<button class="'+(tab===i?'active':'')+'" id="cat'+i+'">'+label+'</button>').join('');
 $('pieces').innerHTML=R.catalog[tab].map((name,j)=>{
  const price=R.prices[tab][j],owned=R.owns(save,tab,j);
  const state=owned?(save.parts[tab]===j?'已穿':'已拥有'):price?'★ '+price:'第 '+j+' 关';
  return '<button id="part'+j+'" class="'+(j===id?'picked ':'')+(price?'rare':'')+'" style="--tone:'+shades[j]+'"><b>'+name+'</b><small>'+state+'</small></button>'
 }).join('');
 R.tabs.forEach((_,i)=>$('cat'+i).onclick=()=>{tab=i;A.play('click');closet()});
 R.catalog[tab].forEach((_,i)=>$('part'+i).onclick=()=>{parts[tab]=i;A.play('click');closet()});
 const btn=$('use');btn.disabled=!!bill.gate||bill.total>save.coins;
 $('item').innerHTML='<b>'+R.catalog[tab][id]+'</b><span>'+(bill.gate?'第 '+bill.gate+' 关通过后解锁':bill.total?'合计 '+bill.total+' 金币 · '+bill.missing.length+' 件':same?'当前搭配':'试穿中')+'</span>';
 text(btn,bill.gate?'未解锁':bill.total>save.coins?'差 '+(bill.total-save.coins):bill.total?'购买并穿戴':same?'完成':'保存搭配')
}
$('wear').onclick=()=>{A.open();A.play('click');parts=save.parts.slice();tab=0;setMode('wardrobe');closet()};
$('prev').onclick=()=>{parts[tab]=(parts[tab]+8)%9;A.play('click');closet()};
$('next').onclick=()=>{parts[tab]=(parts[tab]+1)%9;A.play('click');closet()};
$('backHome').onclick=home;
$('undo').onclick=()=>{parts=save.parts.slice();A.play('click');closet()};
function confirmStyle(){
 if(R.equip(save,parts)){persist();home();A.play('gain');S.flash('新搭配已保存')}
}
$('use').onclick=()=>{
 const q=R.quote(save,parts);
 if(!q.total)return confirmStyle();
 const lines=q.missing.map(k=>{const t=Math.floor(k/10),i=k%10;return R.catalog[t][i]+'　'+R.prices[t][i]+' 金币'}).join('<br>');
 dialog('<h3>购买并穿戴</h3><p>'+lines+'</p><small>共 '+q.total+' 金币 · 买后剩余 '+(save.coins-q.total)+'<br>已购部件可自由搭配，不会重复扣费。</small><button class="cta" id="purchase">确认购买</button><button class="link" id="cancel">继续试穿</button>',{purchase:confirmStyle,cancel:()=>{$('popup').hidden=true}})
};
function map(){
 v.cfg={...v.cfg,world:zone};
 const available=zone<=save.unlocked;
 text($('area'),R.worlds[zone]);text($('trait'),R.traits[zone]);
 text($('passMark'),'主线 '+(save.world*5+save.round+1)+'/25 · 奖杯 '+save.cups);
 $('zones').innerHTML=R.worlds.map((name,i)=>'<button id="zone'+i+'" class="'+(i===zone?'active':'')+'"><b>'+name.slice(0,2)+'</b><small>'+(i<=save.unlocked?'已解锁':'过第 '+(i*5)+' 关')+'</small></button>').join('');
 $('seats').innerHTML=R.arenas.map((_,i)=>'<button id="size'+i+'" class="'+(players===i?'active':'')+'">'+(6+i)+' 人</button>').join('');
 for(let j=0;j<5;j++){
  $('zone'+j).onclick=()=>{zone=j;A.play('click');map()};
  $('size'+j).onclick=()=>{players=j;A.play('click');map()}
 }
 text($('freeText'),R.arenas[players]+' · 自由赛赚金币，不改变主线进度');
 text($('quick'),available?'开始 '+(6+players)+' 人自由赛':'通过第 '+(zone*5)+' 关解锁');
 $('quick').disabled=!available
}
$('map').onclick=()=>{A.open();A.play('click');setMode('atlas');zone=save.world;players=save.round;map()};
$('mapBack').onclick=home;
$('quick').onclick=()=>{if(zone<=save.unlocked){quick={world:zone,r:players};solo()}};
function shop(change=-1){
 A.open();
 const desc=['爬升速度','俯冲冷却','受击保护'];
 const value=(i,l)=>['+'+(l*.29).toFixed(2),'−'+l*75,'+'+l*250][i];
 const rows=save.levels.map((l,i)=>{
  const price=R.costs[l],ok=save.coins>=price;
  return '<div class="tech '+(change===i?'bump':'')+'"><div><b>'+R.stats[i]+'　Lv.'+l+'</b><div class="ticks">'+Array.from({length:5},(_,j)=>'<i class="'+(j<l?'on':'')+'"></i>').join('')+'</div><span>'+desc[i]+' '+(l?value(i,l):'基础')+(price?' → '+value(i,l+1):'')+(i?' 毫秒':' 米/秒')+'</span></div><button id="buy'+i+'" '+(ok?'':'disabled')+'>'+(price?'<b><i class="gold">★</i> '+price+'</b><br>'+(ok?'升级':'差 '+(price-save.coins)):'已满级')+'</button></div>'
 }).join('');
 dialog('<div class="factory"><h3>能力升级　<i class="gold">★</i> '+save.coins+'</h3><small>'+(change<0?'踩爆 +8　连踩再加 6　淘汰再加 12':R.stats[change]+' 升级成功！')+'</small>'+rows+'<small>王冠赏金 +10，围猎回合 +20<br>即使被淘汰，赚到的金币也能带走。</small><button class="cta" id="done">完成</button></div>',{done:()=>{$('popup').hidden=true}});
 save.levels.forEach((_,i)=>$('buy'+i).onclick=()=>{
  if(R.buy(save,i)){persist();money();A.play('gain');A.play('wow');shop(i)}
 })
}
$('shop').onclick=$('bank').onclick=$('train').onclick=()=>shop();
function reset(){
 release();A.open();A.pause(false);bank=0;then=performance.now();setMode('play');S.clear();
 lastSeq=0;previousAim=-1;lastClock=-1;ready=false;tx=v.players[me].x;sendDelay=0;
 const {r,quota}=v.cfg;
 $('mission').innerHTML='<b>'+(v.cfg.free?'自由赛':'第 '+v.cfg.level+' 关')+' · '+R.worlds[v.cfg.world]+'</b><span>存活到结束 · 踩爆 ≥ 1 · '+(quota===1?'夺冠':'前 '+quota+' 名')+'</span>';
 $('mission').hidden=false;
 A.play('go')
}
function solo(){
 sim=R.start((Date.now()^Math.floor(Math.random()*4294967295)) >>>0,save,quick);me=0;v=R.view(sim);reset()
}
$('start').onclick=solo;$('exit').onclick=home;
$('help').onclick=()=>{
 A.open();A.play('click');
 dialog('<h3>踩爆对手的气球！</h3><p>按住上升，左右拖动追人。<br>脚下出现黄色准星时，<b style="color:#ffed52">松手下踩</b>！</p><p>气球越少，爬升越慢。抢金色加号补一个。<br>笑脸云里能隐身，蓝色光圈能抵挡攻击。<br>别在最高处停太久，会被风吹下来。</p><small>独自幸存直接晋级。超时需存活、踩爆至少 1 球<br>并进入指定名次。<br>存活者先比踩爆数，再比余球。瞄准王冠赚赏金。<br>最后 7 秒停补给，护盾时间缩短。<br>键盘用方向键移动，空格下踩。</small><button class="cta" id="try">开始乱斗</button><button class="link" id="back">返回</button>',{try:solo,back:home})
};
function pause(){
 if(mode!=='play'||paused||!$('popup').hidden)return;
 release();send(false);
 paused=true;A.pause(true);
 dialog('<h3>空中暂停</h3><p>按住上升，左右拖动<br>瞄准下方气球，松手下踩</p><button class="cta" id="keep">继续玩</button><div class="links"><button id="retry">重新开始</button><button id="back">回到首页</button></div>',{keep:()=>{$('popup').hidden=true;paused=false;then=performance.now();A.pause(false)},retry:solo,back:home})
}
$('pause').onclick=pause;
function accepts(){return mode==='play'&&!paused&&$('popup').hidden&&v.phase==='fight'&&v.players[me].hp>0}
function send(dive){
 if(!accepts())return;
 const x=Math.round(tx*100)/100;
 R.steer(sim,me,x,held,dive);
 changed=false;sendDelay=.036
}
function startFly(){
 ready=true;held=true;A.play('lift');send(false)
}
function drop(){
 held=false;ready=true;
 const p=v.players[me];if(R.can(p))A.play('dive');else if(p.hp)A.play('puff');
 send(true)
}
hud.addEventListener('pointerdown',e=>{
 if(!accepts()||ptr!==null||e.button!==0)return;
 ptr=e.pointerId;hud.setPointerCapture(ptr);
 tx=S.fromX(e.clientX);startFly();e.preventDefault()
});
hud.addEventListener('pointermove',e=>{
 if(ptr!==e.pointerId||!accepts())return;
 tx=S.fromX(e.clientX);changed=true
});
function endPress(e){
 if(ptr!==e.pointerId)return;
 ptr=null;if(e.type==='pointerup')drop();else {held=false;send(false)}
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])hud.addEventListener(type,endPress);
hud.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('keydown',e=>{
 if(e.repeat)return;const k=e.code;
 if(k==='Escape'){
  if(!$('poster').hidden)$('close').click();else if($('keep')){if(!$('popup').hidden)$('keep').click();else pause()}else if(!$('popup').hidden)$('popup').hidden=true;else if(mode==='end'||mode==='wardrobe'||mode==='atlas')home();else if(mode==='play')pause();return
 }
 if((k==='Enter'||k==='Space')&&mode!=='play'&&$('popup').hidden&&$('poster').hidden&&!e.target.closest('button,a')){
  e.preventDefault();if(mode==='home')solo();else if(mode==='end')$('again').click();return
 }
 if(!accepts()||!inputKeys.includes(k))return;e.preventDefault();keys.add(k);ready=true;
 if(k==='KeyW'||k==='ArrowUp'){tx=v.players[me].x;startFly()}
 else if(k==='Space'||k==='ArrowDown'||k==='KeyS'){drop();held=keys.has('KeyW')||keys.has('ArrowUp');changed=true}
});
window.addEventListener('keyup',e=>{
 if(!keys.delete(e.code))return;
 if(e.code==='ArrowUp'||e.code==='KeyW')held=false;
 if(!keys.has('KeyA')&&!keys.has('KeyD')&&!keys.has('ArrowLeft')&&!keys.has('ArrowRight'))tx=v.players[me].x;
 send(false)
});
window.addEventListener('blur',()=>{if(mode==='play'){release();send(false)}});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(mode==='play')pause();A.pause(true)}
 else{then=performance.now();A.pause(paused)}
});
function syncFx(){
 for(const e of v.events){
  if(e.id<=lastSeq)continue;lastSeq=e.id;
  if(v.t-e.t>.55)continue;
  const own=e.a===me;
  S.event(e,v,me);
  if(e.type==='duel')A.play('last');
  if(e.type==='pop'){A.play('pop');if(own)A.play(v.players[me].chain>=2?'wow':'bounce');else if(e.b===me)A.play('ouch')}
  else if(e.type==='fall')A.play('fall');
  else if(e.type==='prize')A.play('prize');
  else if(e.type==='finish')A.play(R.place(v,me)===1?'done':'oops');
  else if(own&&['puff','gain','hide'].includes(e.type))A.play(e.type);
  else if(own&&e.type==='wind')A.play('puff')
 }
}
function update(dt){
 const p=v.players[me],secs=Math.max(0,Math.ceil(v.cfg.seconds-v.t));
 if(lastClock!==secs){if(secs<=5&&secs>0)A.play(secs===1?'last':'tick');text($('clock'),secs);$('clock').classList.toggle('hot',secs<=8);lastClock=secs}
 text($('score'),p.score);
 for(let i=0;i<3;i++)$('life').children[i].classList.toggle('gone',i>=p.hp);
 let target=R.can(p)?R.aim(v,p):-1;
 if(target!==-1&&previousAim===-1&&held&&v.t>.45)A.play('aim');
 previousAim=target;
 const live=v.players.filter(q=>q.hp).length;
 $('mission').hidden=ready;
 text($('info'),(v.cfg.free?'自由':v.cfg.level+'/25')+'　'+live+'人　'+(p.hp?'第'+R.place(v,0)+'名':'出局')+'　★'+p.earned);
 text($('cut'),v.cfg.quota===1?'夺冠':'前'+v.cfg.quota+'名');
 $('cut').classList.toggle('safe',R.qualified(v));
 $('info').classList.toggle('storm',v.duel);
 let msg='按住上升　左右拖动';
 if(!ready)msg=v.cfg.r===0&&v.cfg.world>0?R.traits[v.cfg.world]:v.cfg.r===0?'按住上升　松手下踩':['','疾风 · 高空逆风来得更快','争夺 · 补给加速出现','围猎 · 王冠赏金翻倍','决战 · 夺取第 1 名'][v.cfg.r];
 else if(v.phase!=='fight')msg=R.qualified(v)?(v.cfg.r===4?'天空总冠军！':'成功晋级！'):'回合结束';
 
 else if(p.diving)msg='俯冲！';
 else if(p.stun>0)msg='受击保护中';
 else if(p.wind>0)msg='逆风！快横移';
 else if(p.breath>1.16)msg='小心逆风　松手下踩';
 else if(target!==-1)msg=held?'已瞄准　松手下踩！':'已瞄准　轻点下踩！';
 else if(p.bounce)msg='反弹！';
 else if(p.hide)msg='云中隐身　找机会偷袭';
 else if(p.hp<3&&v.prize)msg='抢金色加号补气球';
 else if(held)msg='左右拖动　松手下踩';
 if(ready&&v.phase==='fight'&&v.t<3&&target===-1)msg='活到前 '+v.cfg.quota+' 名　至少踩爆 1 球';
 if(ready&&v.phase==='fight'&&!p.stun&&!p.wind&&target===-1&&v.t>3&&v.t<5)msg='踩中王冠　多赚 '+(v.cfg.r===3?20:10)+' 金币';
 text($('hint'),msg);$('hand').toggleAttribute('hidden',ready);$('hint').classList.toggle('aim',target!==-1||!ready);
 $('charge').style.transform='scaleX('+R.clamp(1-Math.max(p.cd,p.stun),0,1)+')'
}
function results(){
 $('poster').hidden=true;
 release();setMode('end');const p=v.players[me],rank=R.place(v,me);

 const prize=R.settle(sim,save);persist();money();
 const champs=v.players.filter(q=>R.place(v,q.i)===1);
 const lead=champs[0].i;
 $('portrait').src=S.print(v,anim,lead).toDataURL('image/jpeg',.89);
 text($('champ'),(v.cfg.free?'自由赛':'第 '+v.cfg.level+' 关')+' · '+R.worlds[v.cfg.world]+'　'+v.cfg.count+' 人混战');
 text($('place'),v.cfg.free?'自由赛 · 第 '+rank+' 名':prize.final?(v.cfg.world===4?'巡回总冠军！':'赛区冠军！'):prize.pass?'第 '+rank+' 名 · 晋级！':p.hp?'第 '+rank+' 名 · 惜败':'第 '+rank+' 名 · 出局');
 text($('summary'),'踩爆 '+p.score+'　淘汰 '+p.kills+'　最高 '+p.best+' 连踩　★ +'+prize.total);
 $('board').innerHTML='<div class="row"><span>排名</span><span>飞行员</span><span>余球</span><span>踩爆</span><span>存活</span></div>'+v.order.map(i=>{
  const q=v.players[i];return '<div class="row '+(i===me?'me':'')+'"><span>'+R.place(v,i)+'</span><span><i style="color:'+['#ff3156','#ff5bd5','#00d298','#2388ff','#f4bc27','#ae78ff','#36dcff','#ff8143','#7750ec','#ffd639'][i]+'">'+icon()+'</i>'+R.names[i]+(i===me?' · 你':'')+'</span><span>'+q.hp+'</span><span>'+q.score+'</span><span>'+(q.out||v.t).toFixed(1)+'s</span></div>'
 }).join('');
 const board=$('board'),row=board.querySelector('.me');board.scrollTop=row.offsetTop-board.firstElementChild.offsetTop-board.clientHeight+row.offsetHeight+4;
 $('record').classList.toggle('reward',!!prize.unlock);
 text($('record'),v.cfg.free?'自由赛金币已入账 · 主线进度保留':prize.sector?(v.cfg.world===4?'25 关通关！下一季对手更强':'下一站 · '+R.worlds[save.world]+(prize.unlock?'　点击穿上王冠':'')):prize.unlock?'已解锁「'+prize.unlock+'」 · 点击穿戴':prize.final?'累计冠军 × '+save.cups+' · 下届对手更强':prize.pass?'下一站 · '+R.arenas[save.round]:!p.hp?'最后一球被'+R.names[p.knockedBy]+'踩破了':!p.score?'至少要踩爆 1 个气球':'进入前 '+v.cfg.quota+' 名才能晋级');
 text($('again'),v.cfg.free?'再战一局':prize.pass?(v.cfg.level===25?'开启新赛季':'进入第 '+(save.world*5+save.round+1)+' 关'):'重试本关');
 $('record').onclick=prize.unlock?()=>{
  R.equip(save,R.preset(save.open));persist();money();A.play('gain');
  $('portrait').src=S.print(v,anim,me).toDataURL('image/jpeg',.89);
  text($('record'),'已穿戴「'+prize.unlock+'」');$('record').classList.remove('reward');$('record').onclick=null
 }:null;
 $('again').disabled=true;setTimeout(()=>{if(mode==='end')$('again').disabled=false},530)
}
$('again').onclick=()=>{if(mode==='end'&&!$('again').disabled)solo()};
$('ticket').onclick=()=>{
 const can=document.createElement('canvas'),ctx=can.getContext('2d');can.width=1050;can.height=1390;
 const p=v.players[me],rank=R.place(v,me);
 ctx.fillStyle='#272465';ctx.fillRect(0,0,1050,1390);
 const title=(t,x,y,size,color='#fff',align='center')=>{ctx.fillStyle=color;ctx.textAlign=align;ctx.font='1000 '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(t,x,y)};
 title('BALLOON  BRAWL!',50,96,64,'#ffeb43','left');title('气球大乱斗',993,90,42,'white','right');
 ctx.drawImage(S.print(v,anim,me),0,141);
 ctx.fillStyle='#fffbe9';ctx.fillRect(0,996,1050,274);
 title(R.names[me]+' 的飞行纪念照',49,1094,62,'#232268','left');title('第 '+rank+' 名',994,1094,66,'#fc3667','right');
 title('踩爆 '+p.score+' 个　·　最高 '+p.best+' 连踩　·　存活 '+(p.out||v.t).toFixed(1)+' 秒',525,1201,48,'#335291');
 title('SKY  CARNIVAL     /     04    ★    BALLOON  CLUB',525,1346,34,'#fff69f');
 $('pass').src=can.toDataURL('image/jpeg',.95);$('save').href=$('pass').src;$('save').download='Balloon-Brawl-'+p.score+'.jpg';$('poster').hidden=false;A.play('click')
};
$('close').onclick=()=>{$('poster').hidden=true;A.play('click')};
function render(t){
 const dt=R.clamp((t-then)/1000,0,.2);then=t;
 if(!paused&&!document.hidden&&$('popup').hidden&&$('poster').hidden){
  anim+=dt;
  if(mode==='play'){
   sendDelay-=dt;
   if(keys.size&&accepts()){
    const side=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    if(side){tx=R.clamp(tx+side*dt*9.6,-R.limit,R.limit);changed=true}
   }
   if(changed&&sendDelay<=0)send(false);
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
  }else if(mode!=='end')S.draw(v,anim,dt,me,true)
 }
 requestAnimationFrame(render)
}
home();
if(location.search.includes('check=1'))window.readBrawl=()=>({mode,v,me,paused,held,ready,sim,save});
requestAnimationFrame(render)
})();
