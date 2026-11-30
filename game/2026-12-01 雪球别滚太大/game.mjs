import {CAST,LIMIT,MAPS,ROUND,TICK,begin,createRound,stepRound} from './rules.mjs?v=0.4.0';
import {createScene,LOOK} from './scene.mjs?v=0.4.0';
import {CELEBRATIONS} from './xmas.mjs?v=0.4.0';
import {createAudio} from './webaudio-kit.mjs?v=0.4.0';

const byId=id=>document.getElementById(id);
const root=byId('game'), arena=byId('arena'), joystick=byId('joystick');
const sound=byId('sound'), warning=byId('notice'), meter=byId('snow-meter');
const audio=createAudio({muteKey:'snowball-showdown-muted-v1',sfxVolume:.74,musicVolume:.155});
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const params=new URLSearchParams(location.search);
const progressKey='snowball-xmas-progress-v1';
const ORNAMENT=['#e2474b','#f5b840','#3aa58f','#5b8fe0','#c95fb5','#ff8a4c','#46c3d8','#ffd76a'];
const CELEBRATE_MS=4700;
if(LOOK) root.dataset.look=LOOK;

// —— 进度：每关是否拿过第 1、最高淘汰数。第 1 关永远开放，过一关开下一关 ——
const progress=readProgress();
function readProgress() {
  let saved=null;
  try { saved=JSON.parse(localStorage.getItem(progressKey)); } catch {}
  const won=MAPS.map((_,i)=>saved?.won?.[i]===true||params.get('unlock')==='all');
  const best=MAPS.map((_,i)=>Number.isInteger(saved?.best?.[i])?saved.best[i]:0);
  return {won,best};
}
function saveProgress() { try { localStorage.setItem(progressKey,JSON.stringify(progress)); } catch { /* 只保留本次 */ } }
const unlocked=i=>i===0||progress.won[i-1]||progress.won[i];
const firstOpen=()=>{ const i=progress.won.findIndex(w=>!w); return i<0?0:i; };

const crew=CAST.map(spec=>{const dot=document.createElement('i');dot.style.setProperty('--c','#'+spec.color.toString(16).padStart(6,'0'));byId('crew').append(dot);return dot;});
const ornaments=ORNAMENT.map(c=>{const o=document.createElement('i');o.style.setProperty('--c',c);byId('tree-dots').append(o);return o;});
const resultDots=ORNAMENT.map(c=>{const o=document.createElement('i');o.style.setProperty('--c',c);byId('result-tree').append(o);return o;});
// 选关圣诞树：8 颗彩球就是 8 个关卡按钮
const SPOTS=[[24,80],[50,83],[76,80],[34,63],[66,63],[50,47],[38,31],[62,27]];
const balls=MAPS.map((map,i)=>{
  const b=document.createElement('button');
  b.type='button';b.className='xball';b.style.setProperty('--c',ORNAMENT[i]);
  b.style.left=SPOTS[i][0]+'%';b.style.top=SPOTS[i][1]+'%';
  b.innerHTML='<b>'+(i+1)+'</b><span>'+map.name+'</span>';
  b.addEventListener('click',()=>{ if(unlocked(i)){ closeLevels(); selectMap(i); } else showCue('先拿下第 '+i+' 关',1.2); });
  byId('xtree').append(b);
  return b;
});
const labels=CAST.map((spec,i)=>{
  const label=document.createElement('span');
  label.className=i===0?'name you':'name';
  label.textContent=spec.name;
  byId('names').append(label);
  return label;
});
const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]};
const keys=new Set();
const askLevel=Number(params.get('level'));
let mapIndex=askLevel>=1&&askLevel<=MAPS.length?askLevel-1:firstOpen();
if(!unlocked(mapIndex)) mapIndex=firstOpen();
let game=createRound(Date.now(),mapIndex),scene=null,touch=null,dragX=0,dragZ=0,launch=false,soundReady=false;
let leftOver=0, lastStep=performance.now(), end=0, lastCue=0, cue='', cueEnd=0, partyEnd=0, justWon=false;
let lastHud='', lastSecond=ROUND;
const tabs=MAPS.map((map,i)=>{
  const tab=document.createElement('button');
  tab.type='button';
  tab.addEventListener('click',()=>{ if(i!==mapIndex&&unlocked(i)) selectMap(i); });
  byId('maps').append(tab);
  return tab;
});
function updateMaps() {
  const map=MAPS[mapIndex];
  byId('map-hint').textContent=map.hint;
  byId('level-name').textContent='第 '+(mapIndex+1)+' 关 · '+map.name;
  byId('intro-title').textContent='第 '+(mapIndex+1)+' 关 · '+map.name;
  byId('intro-hint').textContent=map.hint;
  ornaments.forEach((o,i)=>{o.className=progress.won[i]?'won':i===mapIndex?'now':'';});
  balls.forEach((b,i)=>{b.className='xball'+(progress.won[i]?' won':'')+(unlocked(i)?'':' locked')+(i===mapIndex?' now':'');});
  byId('xstar').classList.toggle('lit',progress.won.every(Boolean));
  tabs.forEach((tab,i)=>{
    tab.textContent=MAPS[i].name;
    tab.setAttribute('aria-current',String(i===mapIndex));
    tab.disabled=!scene||game.phase==='play'||!unlocked(i);
  });
}

try {
  scene=createScene(byId('rink'),labels,game);
} catch {
  byId('error').hidden=false;
  byId('start').disabled=true;
}

function setSound() {
  const label=audio.muted?'打开声音':'关闭声音';
  sound.setAttribute('aria-pressed',String(audio.muted));
  sound.setAttribute('aria-label',label);
  sound.title=label;
}
function activate() {
  if(soundReady) return;
  soundReady=true;
  audio.setMode(game.phase==='play'?'snow':null);
}
sound.addEventListener('click',()=>{
  activate();
  audio.toggle();setSound();
});
setSound();

// 叮叮当（Jingle Bells 副歌，传统民歌）＋雪橇铃
function jingle(at=0) {
  const N={C:523,D:587,E:659,F:698,G:784};
  const tune='E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2';
  let beat=at;
  for(const note of tune.split(' ')) {
    const f=N[note[0]],len=Number(note.slice(1))*.16;
    audio.tone(f,len*.92,{type:'triangle',vol:.15,at:beat});
    audio.tone(f/2,len*.9,{type:'sine',vol:.07,at:beat});
    audio.noise(.05,{freq:7200,vol:.045,at:beat});
    beat+=len;
  }
}
function partySound(kind) {
  if(kind==='pop') audio.sfx.bounce();
  else if(kind==='boom') { audio.noise(.25,{type:'lowpass',freq:500,vol:.3}); audio.noise(.6,{freq:5200,vol:.08,at:.08}); }
}

function showCue(text,seconds=1.12) {
  cue=text;
  cueEnd=performance.now()+seconds*1000;
  if(game.phase!=='play') { warning.textContent=text; clearTimeout(showCue.timer); showCue.timer=setTimeout(()=>{ if(game.phase!=='play') warning.textContent=''; },seconds*1000); }
}
function updateHUD(){
  const seconds=Math.max(0,Math.ceil(ROUND-game.t-.001));
  const alive=game.players.reduce((sum,p)=>sum+Number(p.alive),0);
  const present=game.players.filter(p=>!p.absent).length;
  const me=game.players[0], charge=Math.round(me.radius/LIMIT*100), heavy=me.radius>=1.09;
  const next=[seconds,alive,me.score,charge,heavy,present].join(',');
  if(next===lastHud) return;
  lastHud=next;
  byId('seconds').textContent=seconds;
  byId('remaining').textContent=alive;
  byId('remaining').nextElementSibling.textContent=' / '+present;
  byId('knockouts').textContent=me.score;
  byId('hud-seconds').textContent=seconds;byId('hud-ko').textContent=me.score;
  byId('hud-seconds').parentElement.classList.toggle('urgent',seconds<=8&&game.phase==='play');
  game.players.forEach((p,i)=>{crew[i].hidden=p.absent;crew[i].classList.toggle('out',!p.alive);});
  byId('seconds').closest('div').classList.toggle('urgent',seconds<=8);
  meter.style.width=charge+'%';
  meter.classList.toggle('heavy',heavy);
  meter.parentElement.setAttribute('aria-valuenow',String(charge));
  byId('charge-state').classList.toggle('heavy',heavy);
  byId('charge-state').textContent=heavy?'大雪球！当心薄冰':charge===0?'拖动滚雪球':'松手发射';
}
function play() {
  if(!scene||!begin(game)) return;
  activate();
  audio.setMode('snow');audio.sfx.go();
  root.dataset.phase='play';
  byId('intro').hidden=true; byId('charge').hidden=false;
  closeLevels();
  updateMaps();
  showCue(game.map.id==='treetop'?'冰台在转，贴着大树更稳！':game.map.id==='reindeer'?'听到铃声，离开发光的那一行！':'把对手撞下冰面！',1.6);
  lastStep=performance.now();leftOver=0;
}
function releaseDrag(fire) {
  if(touch===null) return;
  const id=touch.id;
  touch=null;
  if(arena.hasPointerCapture(id)) arena.releasePointerCapture(id);
  joystick.hidden=true;
  dragX=0;dragZ=0;
  if(fire&&game.phase==='play') launch=true;
}
arena.addEventListener('pointerdown',e=>{
  if(touch!==null||!scene||game.phase==='over'||e.button!==0||!byId('levels').hidden) return;
  if(e.target.closest('button,.result,.levels')) return;
  const bounds=arena.getBoundingClientRect();
  const x=e.clientX-bounds.left,y=e.clientY-bounds.top;
  touch={id:e.pointerId,x,y,bounds};
  arena.setPointerCapture(e.pointerId);
  joystick.style.left=x+'px';joystick.style.top=y+'px';
  joystick.firstElementChild.style.transform='translate(0,0)';
  joystick.hidden=false;
});
arena.addEventListener('pointermove',e=>{
  if(e.pointerId!==touch?.id) return;
  const dx=e.clientX-touch.bounds.left-touch.x,dz=e.clientY-touch.bounds.top-touch.y;
  const len=Math.hypot(dx,dz);
  if(len<5){dragX=0;dragZ=0;return;}
  if(game.phase==='ready') play();
  const div=Math.max(26,len);
  dragX=dx/div;dragZ=dz/div;
  joystick.firstElementChild.style.transform='translate('+(dragX*23)+'px,'+(dragZ*23)+'px)';
});
arena.addEventListener('pointerup',e=>{
  if(e.pointerId===touch?.id) releaseDrag(true);
});
function cancel(e) { if(e.pointerId===touch?.id) releaseDrag(false); }
arena.addEventListener('pointercancel',cancel);
arena.addEventListener('lostpointercapture',cancel);
document.addEventListener('keydown',e=>{
  if(!scene||game.phase==='over'||e.ctrlKey||e.altKey||e.metaKey||!byId('levels').hidden) return;
  if(direction[e.code]) {
    e.preventDefault();
    keys.add(e.code);
    if(game.phase==='ready') play();
  } else if(e.code==='Space'&&!e.target.closest('button')) {
    e.preventDefault();
    if(!e.repeat&&game.phase==='play') launch=true;
  }
});
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{
  releaseDrag(false);keys.clear();launch=false;
});
document.addEventListener('visibilitychange',()=>{
  lastStep=performance.now();
  if(document.hidden) { releaseDrag(false);keys.clear();launch=false;audio.setMode(null); }
  else if(soundReady&&game.phase==='play') audio.setMode(ROUND-game.t<=8?'snowRush':'snow');
});
byId('start').addEventListener('click',()=>{play();arena.focus({preventScroll:true});});

// 选关
function openLevels() {
  if(game.phase==='play') return;
  updateMaps();
  byId('levels').hidden=false;
}
function closeLevels() { byId('levels').hidden=true; }
byId('tree-btn').addEventListener('click',openLevels);
byId('level-pill').addEventListener('click',openLevels);
byId('levels-close').addEventListener('click',closeLevels);

function selectMap(index) {
  if(!scene||game.phase==='play'||!MAPS[index]) return;
  releaseDrag(false);
  keys.clear();launch=false;end=0;cue='';cueEnd=0;lastCue=0;partyEnd=0;justWon=false;
  mapIndex=index;
  game=createRound(Date.now(),mapIndex);
  scene.reset(game);
  root.dataset.phase='ready';
  root.dataset.map=game.map.id;
  lastStep=performance.now();leftOver=0;lastSecond=ROUND;lastHud='';
  byId('result').hidden=true;byId('party').hidden=true;
  byId('intro').hidden=false;byId('charge').hidden=true;
  warning.textContent='';
  updateMaps();updateHUD();arena.focus({preventScroll:true});
}
byId('retry').addEventListener('click',()=>{ selectMap(mapIndex); if(byId('retry').dataset.go==='levels') openLevels(); });
byId('next-map').addEventListener('click',()=>{
  const next=byId('next-map').dataset.go;
  if(next==='levels'){ selectMap(mapIndex); openLevels(); }
  else selectMap(Number(next));
});

function handleEffects(events,now) {
  const me=game.players[0];
  for(const event of events) {
    const {kind,x,z,id,owner,size}=event;
    if(kind==='shoot') {
      scene.burst(x,z,kind,id===0?12:5);
      if(id===0) audio.sfx.rotate();
    } else if(kind==='hit'||kind==='block') {
      scene.burst(x,z,kind,kind==='hit'?16:10);
      if(id===0||owner===0) {
        if(!reduceMotion) scene.jolt(size);
        audio.sfx.drop(1.1+size,true);
        if(kind==='block'&&id===0) showCue('挡住了！');
        if(kind==='hit'&&owner===0) showCue('撞中了！');
      }
    } else if(kind==='crack') {
      scene.burst(x,z,kind,7);
      if(id===0){audio.sfx.nope();showCue('脚下薄冰裂了！快离开',1.18);}
    } else if(kind==='warning') {
      if(now-lastCue>1900&&(event.tip||Math.hypot(x-me.x,z-me.z)<4)) {
        lastCue=now;
        showCue(event.bridge&&z<0?'北桥开始裂了！':event.tip?'铃声响了，尖角要塌！':'冰面开始塌了！',1.22);
        if(event.tip) audio.sfx.iceBell();
        else audio.sfx.tick(true);
      }
    } else if(kind==='bounce') {
      scene.burst(x,z,kind,12);
      if(id===0) {
        audio.sfx.bounce();
        showCue(game.map.id==='treetop'?'被大树弹开！':'礼盒反弹！',.88);
      }
    } else if(kind==='windWarning') {
      showCue('风向马上翻转！',1.25);
      audio.sfx.wind();
    } else if(kind==='sleighWarning') {
      showCue(Math.abs(me.z-event.z)<1.3?'雪橇冲过来了！快离开这一行':'驯鹿雪橇要来了！',1.4);
      audio.sfx.iceBell();audio.noise(.6,{freq:7600,vol:.06});
    } else if(kind==='sleighGo') {
      audio.noise(.9,{type:'bandpass',freq:6800,q:1.5,vol:.1});
    } else if(kind==='sleighHit') {
      scene.burst(x,z,'sleigh',18);
      if(!reduceMotion) scene.jolt(1.2);
      audio.sfx.drop(2,true);
      if(id===0) showCue('被雪橇撞飞了！',1.2);
    } else if(kind==='fall') {
      scene.burst(x,z,kind,24);
      audio.sfx.drop(2.5,true);
      if(owner===0) showCue('淘汰 '+CAST[id].name+'！',1.42);
    } else if(kind==='sink') {
      scene.burst(x,z,kind,4);
    } else if(kind==='large'&&id===0) {
      audio.sfx.grab();
      scene.burst(x,z,kind,7);
    }
  }
}

// 过关：拿第 1，或者坚持到最后没掉下去
const passed=()=>game.finish.rank===1||game.players[0].alive;
function showResult() {
  const {rank,score,goal}=game.finish;
  const won=passed(), last=mapIndex===MAPS.length-1, allDone=progress.won.every(Boolean);
  byId('party').hidden=true;
  byId('result').classList.toggle('win',won);
  byId('result-rank').textContent=won?(rank===1?'冠军':'坚持到最后')+' · 第 '+(mapIndex+1)+' 关通关':'第 '+rank+' 名';
  byId('result-title').textContent=won?(last&&allDone?'圣诞树挂满啦！':'挂上第 '+(mapIndex+1)+' 颗彩球'):goal==='fall'?'扑通，掉下去了！':'差一点！';
  byId('result-info').textContent=won?(last?'8 关全部通关，Merry Christmas！':'下一关：'+MAPS[mapIndex+1].name):game.map.trick;
  byId('result-record').textContent='本局淘汰 '+score+' 人 · 本关最多 '+progress.best[mapIndex]+' 人';
  resultDots.forEach((o,i)=>{o.className=progress.won[i]?(i===mapIndex&&won?'won fresh':'won'):'';});
  const next=byId('next-map');
  if(won&&!last) { next.textContent='下一关'; next.dataset.go=String(mapIndex+1); }
  else if(won) { next.textContent='看圣诞树'; next.dataset.go='levels'; }
  else { next.textContent='再来一次'; next.dataset.go=String(mapIndex); }
  byId('retry').textContent=won?'再玩一次':'选关';
  byId('retry').dataset.go=won?'':'levels';
  byId('result').hidden=false;
  updateMaps();
  next.focus({preventScroll:true});
}
function finish(now) {
  end=now;
  root.dataset.phase='over';
  releaseDrag(false);keys.clear();launch=false;
  cue='';warning.textContent='';
  const chargeState=byId('charge-state');
  chargeState.classList.remove('heavy');
  chargeState.textContent='本局结束';
  byId('charge').hidden=true;
  const {rank,score}=game.finish;
  progress.best[mapIndex]=Math.max(progress.best[mapIndex],score);
  justWon=passed();
  if(justWon) {
    progress.won[mapIndex]=true;
    const my=game.players[0];
    scene.burst(my.x,my.z,'win',45);
    audio.sfx.win();
    // 稍等半秒，让最后一个对手落水的水花播完，再开庆祝
    partyEnd=now+500+CELEBRATE_MS;
    setTimeout(()=>{
      if(game.phase!=='over'||!justWon) return;
      const c=scene.celebrate(mapIndex,{x:my.x,z:my.z},partySound);
      byId('party-kicker').textContent='第 '+(mapIndex+1)+' 关通关！';
      byId('party-title').textContent=c.title;
      byId('party').hidden=false;
      jingle(.1);
      if(c.kind==='bells') [0,.7,1.4].forEach(at=>setTimeout(()=>audio.sfx.iceBell(),at*1000));
    },500);
  } else { audio.sfx.fail(); partyEnd=now+850; }
  saveProgress();
  audio.setMode(null);
}
function controls(){
  if(touch!==null) return {x:dragX,z:dragZ,shoot:launch};
  let x=0,z=0;
  for(const key of keys){x+=direction[key][0];z+=direction[key][1];}
  return {x,z,shoot:launch};
}
function simulation(now) {
  const dt=Math.min(.30,(now-lastStep)/1000);
  lastStep=now;
  if(document.hidden) return;
  if(game.phase==='play') {
    leftOver+=dt;
    while(leftOver>=TICK&&game.phase==='play') {
      stepRound(game,controls());
      launch=false;
      leftOver-=TICK;
    }
    handleEffects(game.events.splice(0),now);
    updateHUD();
    const second=Math.ceil(ROUND-game.t-.001);
    if(second<lastSecond&&second<=8&&second>0) {
      if(second===8) audio.setMode('snowRush');
      audio.sfx.tick(true);
    }
    lastSecond=second;
    if(game.phase==='over') finish(now);
  } else if(end&&now>=partyEnd&&byId('result').hidden) showResult();
  const nextCue=game.phase==='play'&&now<cueEnd?cue:'';
  if(game.phase==='play'&&warning.textContent!==nextCue) warning.textContent=nextCue;
}
let lastPaint=performance.now();
function paint(now) {
  const dt=Math.min(.12,(now-lastPaint)/1000);
  lastPaint=now;
  scene.frame(game,game.t,dt,now/1000,end?Math.min(1,(now-end)/1000):0);
  requestAnimationFrame(paint);
}
updateHUD();
updateMaps();
if(scene) {
  setInterval(()=>simulation(performance.now()),24);
  requestAnimationFrame(paint);
}
// 测试入口：?qa 时暴露，方便截图脚本直接看庆祝
if(params.has('qa')) window.__snow={get game(){return game;},scene,selectMap,celebrate(i=mapIndex){const me=game.players[0];return scene.celebrate(i,{x:me.x,z:me.z},partySound);},progress};
