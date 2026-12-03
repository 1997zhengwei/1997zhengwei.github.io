import {makeView} from './view.mjs';
import {makeAudio} from './audio.mjs';
import {drawMap} from './map.mjs';
import {spot} from './town.mjs';
import {fresh,freshMeta,advance,start,activeTarget,steerFromDrag,parts,upgrade,capacity,maxBowls,multiplier,rating,bank,RUN,comboWindow,rankOf,rankNeed,rankTitle,starGoals,MAX_LV} from './rules.mjs';
import {routeDistance} from './nav.mjs';
import {drawBikeCard} from './workshop.mjs';
const $=id=>document.getElementById(id);
const dev=new URLSearchParams(location.search).has('dev');
const saveKey='bay-delivery.v3'+(dev?'-dev':''),muteKey='bay-delivery.mute';
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function write(key,data){try{localStorage.setItem(key,data)}catch{}}
function loadMeta(){
 const m=freshMeta();
 try{const p=JSON.parse(read(saveKey));if(p&&Number.isFinite(p.wallet))return {...m,...p,gear:{...m.gear,...p.gear}}}catch{}
 return m;
}
const shortName={clock:'钟楼',ferry:'轮渡站',light:'红灯塔',market:'鱼市',cinema:'影院',beach:'海滩'};
function run(){
 const canvas=$('world'),frame=$('frame'),view=makeView(canvas),meta=loadMeta();
 let s=fresh(meta,Date.now()%100000),mode='title';
 let muted=read(muteKey)==='1',audio=makeAudio(muted),pointer=null,dx=0,anchorX=0,keyboard=new Set();
 let dtStamp=0,lastMap=-9,lastUI=-9,now=0,unfocused=false,hitUntil=0,cardKey='',overAt=0;
 const save=()=>write(saveKey,JSON.stringify(meta));
 function updateSound(){const z=muted?'<path d="m15 8 5 6m0-6-5 6"/>':'<path d="M15 8q3 3 0 6m3-9q5 6 0 12"/>';
  $('mute').innerHTML='<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M3 8h4l5-4v14l-5-4H3z"/>'+z+'</svg>';$('mute').setAttribute('aria-pressed',String(muted))}
 // ---------- title / result ----------
 function starsText(n){return '★'.repeat(n)+'☆'.repeat(3-n)}
 function affordable(){return parts.some(p=>p.cost[meta.gear[p.id]]<=meta.wallet)}
 function showTitle(){
  mode='title';$('title').hidden=false;$('result').hidden=true;
  $('record').innerHTML=meta.best?'<span>🏆 ¥'+meta.best+'</span>':'';rankCard($('rankTitle'),meta.total);
  $('walletTitle').textContent='¥'+meta.wallet;$('garageOpen').classList.toggle('dot',affordable());
 }
 // Rank card: level, title and progress to the next level.
 function rankCard(el,total,animateFrom){
  const lv=rankOf(total),lo=rankNeed(lv),hi=rankNeed(lv+1),k=(total-lo)/(hi-lo);
  el.innerHTML='<b>Lv.'+lv+'</b><span>'+rankTitle(lv)+'</span><i><em></em></i><small>¥'+total+' / ¥'+hi+'</small>';
  const bar=el.querySelector('em');
  if(animateFrom!==undefined){const l0=rankOf(animateFrom),k0=l0<lv?0:(animateFrom-lo)/(hi-lo);bar.style.transition='none';bar.style.width=(100*k0)+'%';void bar.offsetWidth;bar.style.transition=''}
  requestAnimationFrame(()=>bar.style.width=(100*k)+'%');
 }
 function newRun(){
  s=fresh(meta,(Date.now()+meta.runs*7919)%100000);cardKey='';overAt=0;
  view.draw(s,0,now);drawMap($('mini'),s,now);hud();
 }
 function begin(){
  if(mode==='run')return;
  if(mode==='result')newRun();
  mode='run';$('title').hidden=true;$('result').hidden=true;start(s);audio.unlock();
  if(meta.runs<2){$('hint').hidden=false;setTimeout(()=>$('hint').hidden=true,4200)}
 }
 function finish(){
  mode='result';resetInput();
  const before=meta.total||0,res=bank(meta,s),record=res.record,n=rating(s.cash,s.goals);save();
  $('goals').innerHTML=s.goals.map(g=>'<span>¥'+g+'</span>').join('');
  const rr=$('rankResult');rr.classList.remove('up');rankCard(rr,meta.total,before);
  if(res.after>res.before)setTimeout(()=>{rr.classList.add('up');center('升级！Lv.'+res.after+(res.bonus?'  +¥'+res.bonus:''),'near');audio.event({type:'record'})},1300);
  $('final').textContent='¥0';$('newbest').hidden=true;
  const st=[...$('stars').children];st.forEach(i=>i.classList.remove('on'));
  const chips=[['📦',s.delivered],['🔥','×'+s.bestCombo],['💥',s.smashed],['⚡',s.nearMiss]];
  if(s.spilled)chips.push(['🍜','-'+s.spilled]);
  $('chips').innerHTML=chips.map(([i,v])=>'<span class="chip">'+i+' '+v+'</span>').join('');
  $('walletResult').textContent='¥'+meta.wallet;$('garageResult').classList.toggle('dot',affordable());
  $('result').hidden=false;audio.event({type:'result'});
  const t0=performance.now(),total=s.cash;
  (function count(){const k=Math.min(1,(performance.now()-t0)/900);$('final').textContent='¥'+Math.round(total*k*(2-k));if(k<1)requestAnimationFrame(count);else{
   st.forEach((i,j)=>{if(j<n)setTimeout(()=>{i.classList.add('on');audio.event({type:'star',n:j})},j*260)});
   if(record&&total>0)setTimeout(()=>{$('newbest').hidden=false;audio.event({type:'record'})},n*260+200);
  }})();
 }
 $('again').onclick=()=>begin();
 // ---------- garage ----------
 const garage=$('garage');
 function showParts(){
  $('funds').textContent='¥'+meta.wallet;drawBikeCard($('blueprint'),meta.gear);$('parts').replaceChildren();
  for(const p of parts){const lv=meta.gear[p.id],price=p.cost[lv];const row=document.createElement('button');
   row.className='part';row.disabled=price===undefined||price>meta.wallet;
   row.innerHTML='<span class="ic">'+p.icon+'</span><span><b>'+p.name+'</b><small>'+(price===undefined?'满级 · '+p.fx[MAX_LV-1]:p.fx[lv])+'</small><span class="lv">'+Array.from({length:MAX_LV},(_,k)=>'<i class="'+(k<lv?'on':'')+'"></i>').join('')+'</span></span><strong>'+(price===undefined?'MAX':'¥'+price)+'</strong>';
   row.onclick=()=>{if(upgrade(meta,p.id)){save();audio.unlock();audio.event({type:'upgrade'});s.gear={...meta.gear};showParts()}};
   $('parts').append(row);
  }
 }
 function openGarage(){if(garage.open)return;resetInput();audio.unlock();showParts();garage.showModal()}
 for(const id of ['garageOpen','garageResult'])$(id).onclick=openGarage;
 $('garageClose').onclick=()=>garage.close();
 $('garageBack').onclick=()=>{garage.close();begin()};
 garage.addEventListener('close',()=>{dtStamp=0;if(mode==='title'){s.gear={...meta.gear};showTitle()}else{$('walletResult').textContent='¥'+meta.wallet;$('garageResult').classList.toggle('dot',affordable())}});
 // ---------- input ----------
 function resetInput(){pointer=null;dx=0;keyboard.clear()}
 canvas.addEventListener('pointerdown',e=>{
  if(garage.open||pointer!==null||e.button>0||mode==='result')return;
  begin();pointer=e.pointerId;anchorX=e.clientX;dx=0;canvas.setPointerCapture(e.pointerId);e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  if(pointer!==e.pointerId)return;
  const width=canvas.clientWidth,limit=Math.min(64,Math.max(43,width*.145));
  // A sliding anchor lets the player reverse a full-lock turn with a short drag.
  if(Math.abs(e.clientX-anchorX)>limit)anchorX=e.clientX-Math.sign(e.clientX-anchorX)*limit;
  dx=e.clientX-anchorX;
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===pointer)resetInput()});
 const keys=['ArrowUp','ArrowLeft','ArrowRight','KeyW','KeyA','KeyD','Space'];
 window.addEventListener('keydown',e=>{
  if(garage.open||!keys.includes(e.code)||e.target.closest?.('button'))return;
  e.preventDefault();
  if(mode==='result'){if(e.code==='Space'&&performance.now()-overAt>2200)begin();return}
  keyboard.add(e.code);begin();
 });
 window.addEventListener('keyup',e=>keyboard.delete(e.code));
 function input(){const left=keyboard.has('ArrowLeft')||keyboard.has('KeyA'),right=keyboard.has('ArrowRight')||keyboard.has('KeyD');
  return {gas:pointer!==null||keyboard.size>0,steer:pointer!==null?steerFromDrag(dx,canvas.clientWidth):Number(right)-Number(left)}}
 $('mute').onclick=()=>{muted=audio.toggle();write(muteKey,muted?'1':'0');updateSound();$('mute').blur()};
 // ---------- HUD ----------
 function float(text,cls,x,y){const d=document.createElement('div');d.className='fl '+cls;d.textContent=text;d.style.left=x+'px';d.style.top=y+'px';$('floaters').append(d);setTimeout(()=>d.remove(),1400)}
 function floatAt(text,cls,wx,wy,wz,dy=0){const p=view.project(wx,wy,wz);if(p.on)float(text,cls,p.x,p.y+dy);else float(text,cls,canvas.clientWidth/2,canvas.clientHeight*.42+dy)}
 function center(text,cls){float(text,'big '+cls,canvas.clientWidth/2,canvas.clientHeight*.34)}
 function cards(){
  const cap=capacity(s.gear),t=activeTarget(s),key=s.cargo.map(j=>j.id+':'+j.bowls).join(',')+'/'+t.id+'/'+cap;
  if(key!==cardKey){cardKey=key;const box=$('cards');box.replaceChildren();
   for(const j of s.cargo){const b=document.createElement('button');b.className='ticket'+(t.id===j.dest?' on':'')+(j.hot?' hot':'');b.dataset.id=j.id;
    b.innerHTML='<span class="badge">'+spot(j.shop).badge+'</span><b>'+shortName[j.dest]+'</b><span class="row"><span class="bowls">'+Array.from({length:maxBowls(s.gear)},(_,k)=>'<i class="'+(k<j.bowls?'':'gone')+'"></i>').join('')+'</span><span class="m"></span></span>';
    b.onpointerdown=e=>{e.stopPropagation();s.focus=j.id;cardKey=''};box.append(b)}
   for(let k=s.cargo.length;k<cap;k++){const e=document.createElement('div');e.className='ticket empty';e.textContent='+';box.append(e)}
  }
  for(const b of $('cards').querySelectorAll('.ticket[data-id]')){const j=s.cargo.find(o=>o.id===+b.dataset.id);if(j)b.querySelector('.m').textContent=Math.round(routeDistance(j.dest,s.x,s.z,s.y))+'m'}
 }
 function hud(){
  const c=Math.max(0,s.clock);$('time').textContent=Math.ceil(c);$('ring').style.strokeDashoffset=String(169.6*(1-Math.min(1,c/RUN)));
  frame.classList.toggle('hurry',mode==='run'&&c<=10&&c>0);
  $('cash').textContent=s.cash;
  $('combo').classList.toggle('on',s.combo>0&&!s.over);$('combo').classList.toggle('hot',multiplier(s)>=3);
  $('mult').textContent='×'+multiplier(s);$('comboBar').style.width=(100*s.comboLeft/comboWindow(s.gear))+'%';
  const sh=$('shield');sh.hidden=!s.gear.shield||s.over;if(!sh.hidden)sh.textContent='🛡'+s.shield;
  frame.classList.toggle('boosting',s.boost>0);frame.classList.toggle('hit',now<hitUntil);
  cards();
 }
 function events(){
  for(const e of s.events.splice(0)){audio.event(e);
   switch(e.type){
    case 'pick':floatAt(e.hot?'🔥 抢到！':'接单！',e.hot?'hot':'cash',s.x,s.y+3.2,s.z);break;
    case 'drop':{const p=spot(e.dest);view.celebrate(e,s);
     floatAt('+¥'+e.pay,'big cash',p.x,3.2,p.z);
     setTimeout(()=>{const r=$('timer').getBoundingClientRect(),f=frame.getBoundingClientRect();float('+'+e.bonusTime+'s','time',r.left-f.left+r.width/2,r.bottom-f.top+14)},150);
     if(e.mult>1)setTimeout(()=>floatAt('×'+e.mult,'mult',p.x,4.6,p.z,-34),180);
     if(e.perfect)setTimeout(()=>floatAt('满碗！','near',p.x,2,p.z,30),260);
     $('score').classList.remove('pop');void $('score').offsetWidth;$('score').classList.add('pop');break}
    case 'crash':view.shake(1);hitUntil=now+.35;floatAt('砰！','big bad',s.x,s.y+2.4,s.z);break;
    case 'bump':if(e.hard){view.shake(.45);hitUntil=now+.2}break;
    case 'slosh':for(const b of $('cards').querySelectorAll('.ticket[data-id]')){b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake')}floatAt('汤晃了！','bad',s.x,s.y+3.4,s.z,-20);break;
    case 'spill':center('洒了！','bad');break;
    case 'shield':floatAt('🛡 挡住！','near',s.x,s.y+3,s.z);$('shield').classList.remove('pop');void $('shield').offsetWidth;$('shield').classList.add('pop');break;
    case 'near':floatAt('险！+¥2','near',s.x,s.y+3,s.z);break;
    case 'smash':floatAt(['哐！','咚！','啪！'][Math.floor(Math.random()*3)],'cash',e.x,1.6,e.z);break;
    case 'jump':floatAt('飞！+¥3','near',s.x,s.y+3,s.z);break;
    case 'boost':floatAt('冲！','near',s.x,s.y+2.6,s.z,-10);break;
    case 'hot':{const p=spot(e.shop);floatAt('🔥爆单','hot',p.x,5,p.z);center('🔥 爆单 ×2','hot');break}
    case 'full':floatAt('箱满','bad',s.x,s.y+3,s.z);break;
    case 'over':center('收工！','cash');overAt=performance.now();resetInput();setTimeout(finish,1300);break;
   }
  }
 }
 // ---------- pause / loop ----------
 function background(){unfocused=true;resetInput();dtStamp=0;audio.pause(true)}
 function foreground(){unfocused=false;dtStamp=0;audio.pause(document.hidden)}
 window.addEventListener('blur',background);window.addEventListener('focus',foreground);
 document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
 function loop(ms){
  const elapsed=dtStamp?Math.min((ms-dtStamp)/1000,.1):0;dtStamp=ms;
  if(!unfocused&&!document.hidden&&!garage.open){
   now+=elapsed;
   if(mode==='run')advance(s,elapsed,input());
   events();view.draw(s,elapsed,now);
   if(now-lastMap>.1){drawMap($('mini'),s,now);lastMap=now}
   if(now-lastUI>.05){hud();audio.tick(s,mode==='run'&&!s.over);lastUI=now}
  }
  requestAnimationFrame(loop);
 }
 if(dev)window.__bd={get s(){return s},meta,warp(t){s.clock=t},tp(x,z,h=0){s.x=x;s.z=z;s.heading=h},end(){s.clock=.05},cash(n){meta.wallet+=n;save();showTitle()},reset(){Object.assign(meta,freshMeta());save();showTitle()},step(sec,inp={gas:true,steer:0}){for(let t=0;t<sec;t+=1/60)advance(s,1/60,inp)},
  // Autopilot fast-forward for screenshots: rides the guide line, then renders one frame.
  async play(sec,stopOn){const Nv=await import('./nav.mjs'),R=await import('./rules.mjs');begin();
   for(let t=0;t<sec&&mode==='run';t+=1/60){const g=R.activeTarget(s),p=Nv.pointAhead(Nv.routePath(g.id,s.x,s.z,14,s.y),5),d=R.angle(Math.atan2(p.x-s.x,-(p.z-s.z))-s.heading);
    advance(s,1/60,{gas:true,steer:R.clamp(d*2.6,-1,1)});now+=1/60;view.draw(s,1/60,now);const hit=stopOn&&s.events.some(e=>e.type===stopOn);events();if(hit)break}
   hud();drawMap($('mini'),s,now);return {clock:+s.clock.toFixed(1),cash:s.cash,del:s.delivered,cargo:s.cargo.length,combo:s.combo}},
  render(){view.draw(s,0.016,now+=.016);hud()}};
 canvas.tabIndex=-1;updateSound();showTitle();hud();view.draw(s,0,0);drawMap($('mini'),s,0);requestAnimationFrame(loop);
}
try{run()}catch(err){console.error(err);$('error').hidden=false;$('error').textContent='3D 场景未能启动，请使用支持 WebGL 2 的浏览器并开启硬件加速后刷新。'}
