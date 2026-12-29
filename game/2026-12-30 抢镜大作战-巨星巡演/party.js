(function(){
'use strict';
const $=id=>document.getElementById(id),R=PanicRules,S=PScene,A=PSound,game=$('game');
const save=(k,v)=>{try{localStorage.setItem('photoPanicTour02'+k,v)}catch{}},get=k=>{try{return localStorage.getItem('photoPanicTour02'+k)}catch{return null}};
const me=0;
let s=R.start(),mode='home',frozen=false,photos=[];
let then,anim=0,carry=0,prevTime=-1,lastFx=0,feedUntil=0;
let keys={},stick=null,moveX=0,moveY=0,jump=false,dash=false,goal=null,telemetry=[];
const labels=R.modes,level=()=>R.lv(fans),title=()=>R.levels[level()][1];
let fans=Math.max(0,Math.floor(Number(get('fans'))||0)),banked=0,pendingPick=-1,pickAt=0,levelUp=false;
// Keep the previous game's local fan and sound preferences. Rank unlocks never change a saved outfit.
const bestLevels=R.cards.map((_,i)=>Number((get('mastery')||'')[i])||0).map(k=>R.clamp(k,0,3));
function initialDress(){
 const stored=get('dress');
 if(stored!==null)return StyleRoom.safe(Number(stored),level());
 const n=get('bare')?0:level();
 const preset=StyleRoom.encode([n>=7?7:n>=3?6:0,n>=1?5:0,n>=5?5:0,0,0,n>=2?4:0],7);
 const start=StyleRoom.safe(preset,n);save('dress',String(start));return start
}
let outfit=initialDress();
function equip(){s.players[me].look=level();s.players[me].dress=outfit}
function studio(){
 if(!['home','pick'].includes(mode))return;
 clearInput();A.open();A.play('click');$('popup').hidden=true;
 StyleRoom.open(outfit,level(),fans,next=>{
  if(next!==null){outfit=next;save('dress',String(outfit));equip()}
  then=performance.now();clearInput()
 })
}
$('wardrobe').onclick=studio;$('changeStyle').onclick=studio;
const pct=()=>{const n=level(),lo=R.levels[n][0],hi=R.levels[n+1]?.[0];return hi?100*(fans-lo)/(hi-lo):100};
const progress=()=>'<div class="meter"><i style="width:'+pct()+'%"></i></div>';
function profile(){
 $('profile').innerHTML='<b>Lv.'+(level()+1)+'</b><span>'+title()+'<small> · '+fans+' 粉 ›</small>'+progress()+'</span>';
 equip()
}
function settle(){
 const p=s.players[me],earned=p.fans-banked;
 if(earned>0){
  const last=level();fans=Math.max(fans,+get('fans')||0)+earned;banked=p.fans;
  save('fans',fans);levelUp=last!==level()
 }
}
function albumLevel(){
 const n=level(),up=R.levels[n+1];
 card('<h3>我的星途</h3><strong>'+fans+' 粉丝　·　'+(up?'距升级还差 '+(up[0]-fans):'已满级')+'</strong>'+progress()+
 '<div class="stars">'+R.levels.map(([threshold,name,prize],k)=>'<div class="'+(n===k?'active':n>k?'won':'')+'"><b>Lv.'+(k+1)+'　'+name+'</b><span>'+(n>=k?'✓ ':threshold+' 粉 · ')+prize+'</span></div>').join('')+
 '</div><small>每得 1 分涨 1 粉，装扮在「我的造型」里搭配</small>'+
 '<div class="utility"><button id="book">技能册</button><button id="help">玩法</button></div><button class="link" id="closeLevel">返回</button>',
 {book:skillBook,help:showHelp,closeLevel:home});
}
function skillBook(){
 const maxed=bestLevels.filter(x=>x===3).length;
 card('<h3>我的技能册</h3><small>单人巡演 · 已满级 '+maxed+' / 15</small>'+
 '<div class="library">'+R.cards.map(([name],i)=>'<button data-index="'+i+'" class="r'+Math.floor(i/5)+(bestLevels[i]?' trained':'')+'">'+art(i)+'<b>'+name+'</b><span>'+(bestLevels[i]?'Lv.'+bestLevels[i]:'未获得')+'</span></button>').join('')+
 '</div><div id="skillInfo"></div><small>每选一次升一级，新巡演重选后生效。<br>点图标查看每级效果。</small><button class="link" id="backLevel">返回星途</button>',{backLevel:albumLevel});
 const buttons=[...$('card').querySelectorAll('[data-index]')];
 function inspect(i){
   buttons.forEach((el,k)=>el.classList.toggle('checking',k===i));
   $('skillInfo').innerHTML='<b>'+R.cards[i][0]+' · '+R.cards[i][1]+'</b><div>'+[1,2,3].map(n=>'<span class="'+(n<=bestLevels[i]?'learned':'')+'">Lv.'+n+'　'+R.amount(i,n)+'</span>').join('')+'</div>'
 }
 buttons.forEach((el,i)=>el.onclick=()=>{A.play('click');inspect(i)});
 inspect(Math.max(0,bestLevels.findIndex(n=>n>0)))
}
$('profile').onclick=()=>{A.open();A.play('click');albumLevel()};profile();
function deck(){
 const p=s.players[me],list=R.cards.map((z,i)=>R.skill(p,i)?z[0]+' Lv.'+p.skills[i]+(p.extra===i?'+':''):'').filter(Boolean);
 return list.length?'<div class="deck">'+list.join('　')+'</div>':'<p>本站拍满 3 张，就能选技能</p>'
}
const marks=[
 'M4 17h12l5 7h9l4 5-2 4H5zm3 11h22M2 7h9m-6 5h9m6 10-3 3',
 'M4 34h32M7 29l25-6-25-5 25-6L8 8M3 4h34',
 'M7 23V13q0-6 6-3V8q3-5 7-1 6-3 7 3 6-1 6 6v6l-5 6H11zM13 10v6m7-9v8m7-5v6M10 29v5h18v-5',
 'M20 4q6 5 14 5-1 20-14 26Q7 29 6 9q8 0 14-5zm-7 15 5 5 9-10',
 'M23 3 7 23h11l-2 13 17-21H21z',
 'M20 32V17L5 6q0 13 10 16M8 17q1 8 7 10M20 17 35 6q0 13-10 16m7-5q-1 8-7 10',
 'm6 7 13 13L6 33m15-26 13 13-13 13',
 'M6 6v15a14 14 0 0 0 28 0V6h-9v15a5 5 0 0 1-10 0V6zM6 14h9m10 0h9',
 'm20 4 5 11 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z',
 'M35 20A15 15 0 1 1 19 5M11 19q0-5 5-7m13-9v10m-5-5h10',
 'M5 16V5h11m8 0h11v11m0 8v11H24m-8 0H5V24M14 26V14h12v12z',
 'M11 5q23-2 23 5T8 13q-5-3-1-4m22 11Q8 23 8 17m17 9q-17 0-12-4m8 9-5 4',
 'M6 35V18a14 14 0 0 1 28 0v17l-7-6-7 6-7-6zM15 17v4m10-4v4',
 'M4 20a16 16 0 0 1 32 0zm0 0 16 15 16-15M13 20Q16-9 25 20l-5 15z',
 'M14 14h9a11 11 0 0 1 11 11H17L4 16m16-2V6M8 6h24M4 13v7m10 11h19m-12-6v6m7-6v6'
];
const art=id=>'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="'+marks[id]+'" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
function draft(){
 setMode('pick');pendingPick=-1;pickAt=anim;A.play('combo');
 const p=s.players[me],next=(s.station+1)%8;
 $('route').textContent=s.round<0?'★  第 '+(s.leg+1)+' 轮巡演  ★':'★  第 '+(s.station+1)+' 站完成　·　'+p.score+' 分　第 '+rank()+' 名  ★';
 $('coming').textContent='下一站　'+R.venues[next]+' · '+R.effects[next];
 $('beginStop').disabled=true;
 $('beginStop').textContent='进入第 '+(s.station+2)+' 站  ›';
 $('choices').innerHTML=p.options.map((id,k)=>{
  const [name,desc,mark,max]=R.cards[id],n=p.skills[id],type=id>=10?2:id>=5?1:0;
  const old=R.tier(p,id),after=R.nextTier(p,id),boost=n===max;
  const tag=boost?'本次强化':old&&old<max?'Lv.'+old+' → '+after:old===3?'Lv.3 满级':'Lv.1';
  const word=boost?'限本站':old>0&&old<3?'升级':old?'装备':['普通','稀有','传说'][type];
  const effect=desc+' '+(old&&after!==old?R.amount(id,old)+' → ':'')+R.amount(id,boost?4:after);
  return '<button data-idx="'+k+'" data-id="'+id+'" class="choice r'+type+(old?' upgrade':'')+'"><i>'+art(id)+'</i><span><b>'+name+'</b><em>'+tag+'</em><small>'+effect+'</small></span><u>'+word+'</u></button>'
 }).join('');
 for(let el of $('choices').children)el.onclick=()=>choose(+el.dataset.idx);
 draftLine()
}
function choose(k){
 if(!$('studio').hidden||mode!=='pick'||!$('popup').hidden||anim-pickAt<.2||!Number.isInteger(k)||k<0||k>2)return;
 pendingPick=k;
 A.play('pick');draftLine()
}
$('beginStop').onclick=()=>{
 if(mode!=='pick'||pendingPick<0||!$('popup').hidden||!$('studio').hidden)return;
 if(!R.select(s,me,pendingPick))return;
 R.tick(s,{[me]:{}});carry=0;then=performance.now();transition()
};
function draftLine(){
 const p=s.players[me],idx=p.choice===-1?pendingPick:p.choice;
 if($('choices').dataset.picked!==String(idx)||$('choices').firstChild.getAttribute('aria-pressed')===null){
  $('choices').dataset.picked=String(idx);
  for(let el of $('choices').children){
   const on=+el.dataset.idx===idx;
   el.classList.toggle('chosen',on);el.setAttribute('aria-pressed',String(on))
  }
  $('beginStop').disabled=idx<0
 }
 const hint=idx>=0?'已选 · '+R.cards[p.options[idx]][0]+' Lv.'+R.nextTier(p,p.options[idx]):'重复选择可升级 · 最高 Lv.3 · 等级永久保留';
 if($('readyLine').textContent!==hint)$('readyLine').textContent=hint
}
$('retire').onclick=()=>card('<h3>结束本次巡演？</h3><p>粉丝和装扮会保留。<br>技能等级保留，下次需要重新装备。</p><button class="yellow" id="stay">继续选技能</button><button class="link" id="goHome">回首页</button>',{stay:()=>{$('popup').hidden=true},goHome:home});
function clearInput(){
 keys={};stick=null;moveX=moveY=0;goal=null;jump=dash=false;$('thumb').style.transform='';
}
function setMode(m){
 $('card').replaceChildren();mode=m;game.dataset.mode=m;for(let k of ['home','play','print','pick','end'])$(k).hidden=m!==k;
 $('pause').hidden=m!=='play';$('popup').hidden=true;$('zoom').hidden=true;
 $('sound').hidden=m==='print'||m==='end'||m==='pick';frozen=false;
 clearInput()
}
function card(markup,actions){
 $('popup').hidden=false;$('card').innerHTML=markup;
 for(const [k,fn] of Object.entries(actions))$(k).onclick=()=>{A.play('click');fn()}
}
function home(){
 s=R.start();setMode('home');profile();A.pause(false)
}
function play(){
 if(!s.leg){banked=0;levelUp=false} equip();A.open();A.play('go');photos=[];telemetry=[];prevTime=-1;feedUntil=0;carry=0;then=performance.now();
 setMode('play');if(outfit&(1<<18))S.burst(s.players[me].x,.8,s.players[me].z,20,3.6);$('hand').toggleAttribute('hidden',!!get('moved'));$('streak').textContent='';
}
function solo(){
 s=R.start((Date.now()^Math.floor(Math.random()*0xffffffff))>>>0);s.players[me].master=bestLevels;play()
}
$('start').onclick=solo;$('exit').onclick=home;
function showHelp(){
 A.open();A.play('click');
 card('<h3>快门响时，露出脸！</h3><p>点金圈或拖摇杆，跳起躲开冲撞。<br>脸越靠近画面中心，构图分越高。</p><p>每站 3 张，每轮 3 站，站间选技能。<br>构图分达到 68 就能连拍，最高双倍。<br>五连拍起每张加 50，打断对手赚 40。</p><small>1 分涨 1 粉，回首页点等级查看装扮<br>方向键 / WASD 走位，空格跳，Shift 冲撞</small><button class="yellow" id="lets">开启巡演</button><button class="link" id="back">返回</button>',{lets:solo,back:home})
};
function pause(){
 if(mode!=='play'||frozen||!$('popup').hidden)return;
 clearInput();
 frozen=true;A.pause(true);
 card('<h3>快门已暂停</h3><p>'+R.venues[R.venue(s)]+' · '+R.effects[R.venue(s)]+'</p>'+deck()+'<small>方向键 / WASD　空格跳　Shift 冲撞</small><button class="yellow" id="keep">继续抢镜</button><button class="link" id="bye">回首页</button>',{keep:()=>{frozen=false;$('popup').hidden=true;then=performance.now();A.pause(false);A.play('click')},bye:home})
}
$('pause').onclick=pause;
function moved(){if(!$('hand').hasAttribute('hidden')){$('hand').setAttribute('hidden','');save('moved','1')}}
function action(k){if(k==='jump')jump=true;else dash=true;moved()}
for(let k of ['jump','dash'])$(k).onpointerdown=e=>{
 if(mode==='play'&&!frozen){e.preventDefault();action(k)}
};
function stickShift(e){
 const dx=e.clientX-stick.x,dy=e.clientY-stick.y,w=game.clientWidth*.116;
 const div=Math.max(w,Math.hypot(dx,dy));moveX=dx/div;moveY=dy/div;
 if(Math.hypot(dx,dy)>4)moved();
 $('thumb').style.transform='translate('+moveX*w*.68+'px,'+moveY*w*.68+'px)'
}
$('stick').onpointerdown=e=>{
 if(stick||mode!=='play')return;e.preventDefault();goal=null;
 const r=$('stick').getBoundingClientRect();stick={id:e.pointerId,x:r.left+r.width/2,y:r.top+r.height/2};
 $('stick').setPointerCapture(e.pointerId);stickShift(e)
};
$('stick').onpointermove=e=>{if(stick?.id===e.pointerId)stickShift(e)};
$('stick').onlostpointercapture=e=>{if(stick?.id===e.pointerId){stick=null;moveX=moveY=0;$('thumb').style.transform=''}};
function tapTarget(e){
 const r=game.getBoundingClientRect(),u=(e.clientX-r.left)/r.width-.5,v=(e.clientY-r.top-r.height*.5)/r.width;
 let c=R.camera(s);
 if(Math.hypot(u,v*1.15)<.12||Math.hypot(u,v-R.project(c,c.x,0,c.z).y)<.086)goal=[c.x,c.z];
 else{const [x,z]=R.spot(c,u,Math.max(-.14,v));let d=Math.max(1,Math.hypot(x/3.9,z/2.91));goal=[x/d,z/d]}
 moved()
}
$('play').onpointerdown=e=>{
 if(stick||e.target.closest('#controls,button')||mode!=='play'||frozen)return;
 tapTarget(e);$('play').setPointerCapture(e.pointerId)
};
$('play').onpointermove=e=>{if($('play').hasPointerCapture(e.pointerId)&&!stick)tapTarget(e)};
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 const k=e.code;
 if(!$('studio').hidden){if(k==='Escape')StyleRoom.quit();return}
 if(k==='Escape'){
  if(!$('zoom').hidden){$('close').click();return}
  if(!$('popup').hidden&&$('keep'))$('keep').click();else if(mode==='play')pause();else if(!$('popup').hidden&&$('stay'))$('stay').click();else if(!$('popup').hidden)home();else if(mode==='pick')$('retire').click();else if(mode==='print')$('leavePhoto').click();
  return
 }
 if(!$('popup').hidden||!$('zoom').hidden)return;
 if(k==='Enter'&&!e.target.closest('button,a')&&(mode==='print'||mode==='pick')){
  e.preventDefault();$(mode==='print'?'next':'beginStop').click();return
 }
 if(mode==='pick'&&/^Digit[123]$/.test(k)){choose(+k[5]-1);return}
 if(mode==='home'&&['Space','Enter'].includes(k)&&!e.target.closest('button')){e.preventDefault();solo();return}
 if(mode==='end'&&k==='Enter'&&!e.target.closest('button')){$('again').click();return}
 if(mode!=='play'||frozen)return;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','KeyJ','ShiftRight','ShiftLeft','KeyK'].includes(k)){
  e.preventDefault();if(k.startsWith('Arrow')||['KeyW','KeyA','KeyS','KeyD'].includes(k))goal=null;keys[k]=true;moved();if(k==='Space'||k==='KeyJ')action('jump');if(k.startsWith('Shift')||k==='KeyK')action('dash')
 }
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearInput();if(mode==='play')pause();A.pause(true)}
 else{then=performance.now();if(!frozen)A.pause(false)}
});
function input(){
 const key=(a,b)=>keys[a]||keys[b]?1:0,c=R.camera(s),p=s.players[me];
 const X=moveX+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),Z=moveY+key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
 const q={x:c.c*X+c.b*Z,z:c.c*Z-c.b*X,jump,dash};jump=dash=false;
 if(goal){
  const x=goal[0]-p.x,z=goal[1]-p.z,d=Math.hypot(x,z);
  const scale=Math.min(3.4,1/(d||1));q.x=x*scale;q.z=z*scale;if(d<.08||q.dash)goal=null
 }
 return q
}
const rank=()=>1+s.players.filter(p=>p.score>s.players[me].score).length;
function showHUD(c){
 const p=s.players[me],count=Math.ceil(s.left),n=s.round,i=R.lens(s),v=R.venue(s);
 const score=R.assess(s)[me],width=game.clientWidth,height=game.clientHeight;
 const f=R.pose(p),tall=[1,2,3,5,7].includes(p.dress&7),q=R.project(c,f.x,f.y+((p.combo>=5||tall)?1.12:.67)*R.scale(p),f.z);
 const val=(k,v)=>{if($(k).textContent!==v)$(k).textContent=v};
 val('shot','第'+(s.station+1)+'站 '+(n%3+1)+'/3');val('total',String(p.score));val('rank','第'+rank()+'名');
 val('time',s.left<=3?s.left.toFixed(1):String(count));$('time').classList.toggle('urgent',s.left<=3);
 if(count!==prevTime&&count<=3&&count>0)A.play(count===1?'last':'tick');prevTime=count;
 const live=score.points,hit=live>=R.hot,age=R.duration[i]-s.left;
 const combo=p.combo,star=s.players.find(o=>o.i!==me&&o.combo>=5);
 val('combo',combo>=5?'爆红 '+combo+' 连拍':combo?(combo===4?'4 连 · 再拍爆红':combo+' 连 · 下张 ×'+R.multiplier(combo+1)):star?'打断爆红 +40':R.hot+' 分起连拍');
 $('combo').classList.toggle('on',combo>=2||!!star);
 const hitLabel=combo?'续拍':'起拍';
 val('hint',s.snap===0&&age<2.3?'点金圈走位，脸对准金框':age<1.86?R.venues[v]+'　·　'+(n%3?labels[i]:R.effects[v]):
   (live?'预计 '+live+' 分　·　'+(hit?(combo?'可续拍':'连拍达标'):('差 '+(R.hot-live)+' 分'+hitLabel)):score.reason+'　·　'+(score.reason==='跑出镜头'?'点金圈回来！':'跳起来！')));
 $('hint').classList.toggle('good',age>=2.3&&hit);
 const dial=$('dial'),charge=Math.min(5,combo);
 if(dial.dataset.n!==''+charge){
  dial.dataset.n=charge;
  dial.innerHTML='<span>'+(combo>=5?'爆红 +50':'五连爆红')+'</span>'+Array.from({length:5},(_,k)=>'<em class="'+(k<charge?'lit':'')+'">★</em>').join('');
 }
 dial.classList.toggle('ready',hit&&combo<5);dial.classList.toggle('fire',combo>=5);
 $('frame').classList.toggle('fire',combo>=5);
 $('pin').classList.toggle('fire',combo>=5);
 val('pin',q.x<-.49?'你 ◀':q.x>.49?'▶ 你':'你');
 $('pin').style.left=R.clamp((.5+q.x)*width,23,width-23)+'px';$('pin').style.top=R.clamp(height/2+q.y*width,Math.min(height*.32,135),height-75)+'px';
 $('focus').style.color=hit?'#49fff3':'#ffeb46';
 if(anim>feedUntil)val('streak',s.left<2?(hit?(combo>=5?'守住爆红！':combo===4?'冲刺爆红！':live>=87?'完美 C 位！':'稳住！'):'快门倒计时！'):star?'打断 '+R.names[star.i]+' 的爆红 +40':p.choice>=0&&age<2&&n%3===0?R.cards[p.recent]?.[0]+' Lv.'+p.skills[p.recent]+(p.extra===p.recent?' 强化':''):'');
 $('dash').querySelector('u').style.transform='scaleY('+p.cd/R.cool(p,1.92)+')';
 $('jump').querySelector('u').style.transform='scaleY('+(R.canJump(p)?0:p.jcd/R.cool(p,1.05))+')';
}
function animateClass(el,key){el.classList.remove(key);void el.offsetWidth;el.classList.add(key)}
function effects(){
 const a=s.players[me];
 for(let p of s.players){
  const b=telemetry[p.i];
  if(b){
   if(p.hits!==b.hits){S.burst(p.x,p.y+1.22,p.z,17,3.8);
    if(p===a||anim-lastFx>.31){A.play('hit');lastFx=anim}
    if(p===a){animateClass(game,'shake');$('streak').textContent='被撞飞了！';feedUntil=anim+.65}
   }
   if((R.skill(p,11)&&p.swirl>0&&b.swirl===0)||p.big>0&&b.big===0)S.burst(p.x,p.y+.44,p.z,25,5);
   if(p===a){
    if(p.air!==b.air)A.play('jump');
    if(p.absorbed!==b.absorbed){A.play('pop');$('streak').textContent='泡泡挡住了！';feedUntil=anim+.8}
    if(p.dashes>b.dashes)A.play('dash');
    if(b.y>.005&&p.y===0){A.play('land');S.burst(p.x,.1,p.z,7,1.83)}
    if(p.bumps!==b.bumps){$('streak').textContent='撞开啦！';feedUntil=anim+.65}
   }
  }
  telemetry[p.i]={swirl:p.swirl,big:p.big,y:p.y,dashes:p.dashes,absorbed:p.absorbed,hits:p.hits,air:p.air,bumps:p.bumps}
 }
}
function print(){
 setMode('print');let round=s.round;
 let pic=S.capture(s,s.clock,me);photos[round]=pic;
 reviewAt=anim;$('next').disabled=true;
 $('snap').src=pic;const res=s.history[round][me],n=res.combo,stage=(s.station+1)%8;
 $('sentence').textContent=res.reason==='再靠近中心'&&n?'稳稳入镜':res.reason;$('plus').textContent='+'+res.points;
 $('resultCombo').textContent=n>=5?'★ 爆红！'+n+' 连拍 ★':n>=2?n+' 连拍　×'+res.rate:res.broken>=5?'爆红被终结！':res.broken?'连拍中断':n?'★ 连拍开始 ★':R.venues[R.venue(s)]+'　'+(round%3+1)+'/3';
 $('detail').textContent='构图 '+res.raw+(res.rate>1?' × '+res.rate:'')+(res.bonus?'　腾空 +'+res.bonus:'')+(n>=5?'　爆红 +50':'')+(res.bounty?'　悬赏 +'+res.bounty:'')+(res.breaker!=null?'　被'+R.names[res.breaker]+'打断':'');
 $('print').classList.toggle('fire',n>=5);$('growth').classList.toggle('unlock',levelUp);const next=R.levels[level()+1];
 $('growth').innerHTML='<div><span>Lv.'+(level()+1)+' '+title()+'</span><b>+'+res.points+' 粉</b></div>'+progress()+'<small>'+(levelUp?'升级啦！解锁「'+R.levels[level()][2]+'」':next?fans+' / '+next[0]+' 粉丝　·　下级 '+next[2]:fans+' 粉丝　·　满级')+'</small>';
 $('next').textContent=round===8?'查看九宫格  ›':round%3===2?'选择技能  ›':'下一张  ›';
 $('photoNote').textContent=round===8?'本轮 9 张已拍完':round%3===2?'下一站 · '+R.venues[stage]:'第 '+(s.station+1)+' 站　·　'+(round%3+1)+' / 3';
 animateClass($('flare'),'flash');A.play('shutter');
 if(levelUp||n===5)A.play('level');else if(n>=2)A.play('combo');else if(res.points>=85)A.play('wow');else if(res.points<25)A.play('oops');
 levelUp=false;
}
const locationOf=i=>R.venues[(s.leg*3+Math.floor(i/3))%8];
function zoom(i){
 $('close').textContent=mode==='print'?'返回本张':'返回相册';
 $('zoom').classList.remove('sheet');
 const points=s.history[i][me].points;
 $('zoom').hidden=false;$('big').src=photos[i];$('save').href=photos[i];$('save').download='PhotoPanic-'+(i+1)+'-'+points+'.jpg';
 $('label').innerHTML='<span>0'+(i+1)+'　'+locationOf(i)+'</span><span>+'+points+'</span>';A.play('click')
}
$('collage').onclick=async()=>{
 if(mode!=='end'||photos.filter(Boolean).length!==9)return;
 A.play('click');
 const data=photos.slice(), scores=s.history.map(r=>r[me].points),total=s.players[me].score,position=rank();
 const frames=await Promise.all(data.map(src=>{const img=new Image();img.src=src;return img.decode().then(()=>img)}));
 if(mode!=='end'||photos[0]!==data[0])return;
 const c=document.createElement('canvas');c.width=1800;c.height=1870;
 const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,1700,1870);
 g.addColorStop(0,'#422796');g.addColorStop(.55,'#833ba8');g.addColorStop(1,'#ef618c');
 ctx.fillStyle=g;ctx.fillRect(0,0,1800,1870);
 for(let n=0;n<150;n++){
  ctx.save();ctx.translate((n*574)%1800,(n*382)%1870);ctx.rotate(n*5);
  ctx.fillStyle=['#ffec80','#8dfcf0','#ffdcf0'][n%3];ctx.fillRect(-4,-12,8,24);ctx.restore()
 }
 function text(str,x,y,size,col='#372361'){ctx.fillStyle=col;ctx.font='900 '+size+'px "Microsoft YaHei",Arial,sans-serif';ctx.fillText(str,x,y)}
 ctx.textAlign='center';text('PHOTO PANIC!',900,129,107,'#ffec58');text('抢镜大作战   /   巨星巡演   VOL. '+(s.leg+1),900,201,42,'white');
 for(let i=0;i<9;i++){
  ctx.save();ctx.translate(320+580*(i%3),495+488*Math.floor(i/3));ctx.rotate((i%2?1:-1)*.024);
  ctx.shadowColor='#27094466';ctx.shadowBlur=19;ctx.shadowOffsetY=12;ctx.fillStyle=scores[i]===Math.max(...scores)?'#ffed72':'#fffdf7';ctx.fillRect(-270,-225,540,450);ctx.shadowColor='transparent';
  ctx.drawImage(frames[i],-252,-207,504,378);text('0'+(i+1)+'     '+locationOf(i)+'      +'+scores[i],0,210,31);ctx.restore()
 }
 text(title()+'     /     第 '+position+' 名     /     '+total+' 分     /     '+(s.players[me].peak>=2?'最佳连拍 × '+s.players[me].peak:'最佳单张 +'+Math.max(...scores)),900,1806,50,'#fff');
 $('close').textContent='返回相册';$('zoom').classList.add('sheet');$('zoom').hidden=false;
 $('big').src=c.toDataURL('image/jpeg',.94);$('save').href=$('big').src;$('save').download='PhotoPanic-Tour-'+total+'.jpg'
};
$('close').onclick=()=>{
 $('zoom').hidden=true;
 if(mode==='print'){reviewAt=anim;$('next').disabled=true}
 A.play('click')
};
function results(){
 setMode('end');A.play('done');const mine=s.players[me].score,top=rank(),best=Math.max(...s.history.map(r=>r[me].points));
 const high=Number(get('best'))||0;if(mine>high)save('best',mine);
 $('place').textContent=top===1?'全场最抢镜！':'第 '+top+' 名 · '+mine+' 分';
 $('victory').textContent='★  巨星巡演  VOL. '+(s.leg+1)+'  ★';
 $('numbers').textContent=(top===1?mine+' 分　·　':'')+(s.players[me].peak>=2?'最高 '+s.players[me].peak+' 连拍':'单张最高 '+best)+'　·　'+title()+' '+fans+' 粉';
 $('board').innerHTML=s.players.slice().sort((a,b)=>b.score-a.score).map((p,i)=>{
 const pos=1+s.players.filter(b=>b.score>p.score).length;
 return '<div class="row '+(p.i===me?'me':'')+'"><b>'+pos+'</b><i style="background:#'+S.colour(p.i).toString(16).padStart(6,'0')+'"></i>'+R.names[p.i]+(p.i===me?'（你）':'')+'<strong>'+p.score+'</strong></div>'
 }).join('');
 $('strip').replaceChildren();
 photos.forEach((data,i)=>{
  const el=document.createElement('button');const pts=s.history[i][me].points;el.innerHTML='<img alt="第'+(i+1)+'张" src="'+data+'"><span>+'+pts+'</span>';
  if(pts===best)el.className='best';el.onclick=()=>zoom(i);$('strip').append(el)
 });
 $('record').textContent=(mine>high?'刷新纪录！':'个人最高 '+high+' 分')+(top>1?'　·　距第一名 '+(Math.max(...s.players.map(v=>v.score))-mine)+' 分':'　·　最佳单张 '+best+' 分');
 tab(true);$('collage').hidden=photos.filter(Boolean).length!==9;
 $('again').textContent='带技能继续巡演'
}
function tab(wall){
 $('strip').hidden=!wall;$('board').hidden=wall;$('showWall').classList.toggle('lit',wall);$('showRanks').classList.toggle('lit',!wall)
}
$('showWall').onclick=()=>tab(true);$('showRanks').onclick=()=>tab(false);
$('reset').onclick=solo;
$('again').onclick=()=>{
 if(mode!=='end')return;
 if(R.resume(s)){photos=[];carry=0;draft()}
};
function transition(){
 settle();
 if(s.phase==='print'&&mode!=='print')print();
 if(s.phase==='pick'&&mode!=='pick')draft();
 if(s.phase==='go'&&mode!=='play'){
  if(mode==='pick')save('mastery',bestLevels.join(''));
  setMode('play');for(let p of s.players)if((p.dress&(1<<18))||p.combo>=5)S.burst(p.x,p.y+.8,p.z,17,3.3);$('streak').textContent='';feedUntil=0;prevTime=-1;telemetry=[];A.play('go')}
 if(s.phase==='end'&&mode!=='end')results()
}
function update(t){
 const dt=Math.max(0,Math.min(.16,(t-(then||t))/1000));then=t;
 if(!frozen&&!document.hidden){
  anim+=dt;
  if(!$('studio').hidden)StyleRoom.paint(dt);
  else if(mode==='home')S.paint(s,anim,dt,mode,me);
  else{
   if(mode==='play'){
    carry+=dt;
    while(carry>=R.step){
     const before=s.phase;R.tick(s,{[me]:input()});carry-=R.step;
     if(s.phase!==before){transition();break}
    }
   }
   if(mode==='print')reviewControls();
   if(mode==='play'){equip();effects();const c=S.paint(s,anim,dt,mode,me);showHUD(c)}
  }
 }
 requestAnimationFrame(update)
}
// Keep the score and snapshot on screen. Only this explicit action releases the next shutter.
let reviewAt=0;
function reviewControls(){ $('next').disabled=anim-reviewAt<.45 }
$('viewPhoto').onclick=()=>{
 if(mode==='print'&&$('zoom').hidden&&$('popup').hidden)zoom(s.round)
};
$('next').onclick=()=>{
 if(mode!=='print'||s.phase!=='print'||!$('popup').hidden||!$('zoom').hidden||$('next').disabled||anim-reviewAt<.45)return;
 $('next').disabled=true;A.play('click');
 if(R.advancePhoto(s,s.snap)){carry=0;then=performance.now();transition()}
};
$('leavePhoto').onclick=()=>card('<h3>结束本次巡演？</h3><p>粉丝和装扮会保留。<br>离开前记得保存喜欢的照片。</p><button class="yellow" id="stay">继续看照片</button><button class="link" id="goHome">回首页</button>',{stay:()=>{$('popup').hidden=true;reviewAt=anim;$('next').disabled=true},goHome:home});
if(location.search.includes('check=1'))window.readPanic=()=>({mode,s,me,fans,outfit,bestLevels,photos:photos.length,frozen});
requestAnimationFrame(update)
})();
