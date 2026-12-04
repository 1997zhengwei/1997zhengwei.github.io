import {makeView} from './view.mjs';
import {makeAudio} from './audio.mjs';
import {drawMap} from './map.mjs';
import {stages} from './town.mjs';
import {fresh,freshMeta,advance,start,TYPES,upgrades,outfits,slots,MAX_LV,buyUpgrade,buyOutfit,bank,rankOf,rankNeed,rankTitle,styleOf,wornSet,maxEnergy,fanCooldown,UNLOCK_B} from './rules.mjs';
const $=id=>document.getElementById(id);
const dev=new URLSearchParams(location.search).has('dev');
const saveKey='square-dance.v1'+(dev?'-dev':''),muteKey='square-dance.mute';
const read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
function loadMeta(){const m=freshMeta();try{const p=JSON.parse(read(saveKey));if(p&&Number.isFinite(p.coins))return {...m,...p,gear:{...m.gear,...p.gear},wear:{...m.wear,...p.wear},owned:[...new Set([...m.owned,...(p.owned||[])])]}}catch{}return m}
const FAN='<svg class="fanico" viewBox="0 0 64 44" aria-hidden="true"><path d="M32 40 L4 22 A30 30 0 0 1 60 22 Z" fill="currentColor"/><g stroke="#00000040" stroke-width="2"><path d="M32 40 L10 13"/><path d="M32 40 L22 6"/><path d="M32 40 L32 4"/><path d="M32 40 L42 6"/><path d="M32 40 L54 13"/></g><path d="M29 38h6v6h-6z" fill="#6a3a1a"/></svg>';
const BAND={auntie:'👏',uncle:'🎻',kid:'🎶',chef:'🍳',courier:'🎺',office:'🎸'};
const SWATCH={straw:['#e9cf7a','👒'],flower:['#ff6a85','🌺'],afro:['#3a2418','🪩'],floral:['#f27aa0','🌸'],silk:['#d72d3f','🧧'],sequin:['#b9a2ff','✨'],redfan:['#e8293f',FAN],goldfan:['#ffcf3f',FAN],neon:['#4ff6ff',FAN]};
function steer(dx,w){const d=Math.max(-1,Math.min(1,dx/Math.max(40,Math.min(64,w*.14))));const v=Math.max(0,(Math.abs(d)-.08)/.92);return Math.sign(d)*v*(.55+.45*v)}

function run(){
 const canvas=$('world'),frame=$('frame'),view=makeView(canvas),meta=loadMeta();
 let s=fresh(meta,Date.now()%100000),mode='title',back='title';
 let muted=read(muteKey)==='1',audio=makeAudio(muted),pointer=null,dx=0,anchor=0,keys=new Set(),fanQueued=false;
 let stamp=0,now=0,unfocused=false,lastMap=-1,lastHud=-1,hitUntil=0,overAt=0,lastJoinFloat=0,joinBatch=0;
 const save=()=>write(saveKey,JSON.stringify(meta));
 // ---------- band HUD ----------
 $('band').innerHTML=TYPES.map(t=>'<i data-t="'+t.id+'" title="'+t.name+'">'+BAND[t.id]+'<b hidden></b></i>').join('');
 function updateSound(){const z=muted?'<path d="m15 8 5 6m0-6-5 6"/>':'<path d="M15 8q3 3 0 6m3-9q5 6 0 12"/>';$('mute').innerHTML='<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M3 8h4l5-4v14l-5-4H3z"/>'+z+'</svg>';$('mute').setAttribute('aria-pressed',String(muted))}
 function affordable(){return upgrades.some(u=>u.cost[meta.gear[u.id]]<=meta.coins)}
 function rankCard(el,total,from){
  const lv=rankOf(total),lo=rankNeed(lv),hi=rankNeed(lv+1);
  el.innerHTML='<b>Lv.'+lv+'</b><span>'+rankTitle(lv)+'</span><i><em></em></i><small>♪'+total+' / ♪'+hi+(lv<UNLOCK_B?' · Lv'+UNLOCK_B+' 开码头':'')+'</small>';
  const bar=el.querySelector('em');
  if(from!==undefined){const k0=rankOf(from)<lv?0:(from-lo)/(hi-lo);bar.style.transition='none';bar.style.width=(100*k0)+'%';void bar.offsetWidth;bar.style.transition=''}
  requestAnimationFrame(()=>requestAnimationFrame(()=>bar.style.width=(100*(total-lo)/(hi-lo))+'%'));
 }
 function showTitle(){
  mode='title';view.setMode('title');frame.classList.add('inmenu');$('title').hidden=false;$('result').hidden=true;
  rankCard($('rankTitle'),meta.total||0);$('record').textContent=meta.best?'👥 最长 '+meta.best:'';
  $('walletTitle').textContent='♪'+meta.coins;$('upOpen').classList.toggle('dot',affordable());
 }
 function newSong(){s=fresh(meta,(Date.now()+meta.runs*7919)%100000);view.snap();hud()}
 function begin(){
  if(mode==='run')return;
  if(mode==='result')newSong();
  mode='run';view.setMode('play');frame.classList.remove('inmenu');$('title').hidden=true;$('result').hidden=true;start(s);audio.unlock();
  if(meta.runs<2){$('hint').hidden=false;setTimeout(()=>$('hint').hidden=true,4500)}
 }
 function finish(){
  mode='result';resetInput();
  const before=meta.total||0,res=bank(meta,s);save();
  $('final').textContent='👥 '+s.peak;$('earned').innerHTML='<i class="coin">♪</i>+'+res.earned+(res.bonus?' · 升级奖 +'+res.bonus:'');
  $('newbest').hidden=!res.record||s.peak===0;
  $('chips').innerHTML=[['🙋',s.recruits],['🎤',s.stagesDone],['💡',s.lampsLit],['✂️',s.lost]].map(([i,v])=>'<span class="chip">'+i+' '+v+'</span>').join('');
  const un=[];if(res.unlocked.includes('goldfan'))un.push('✨ 解锁 金扇子');if(res.openedB)un.push('🌉 码头夜市开放！');
  $('unlocks').innerHTML=un.map(t=>'<div>'+t+'</div>').join('');
  const rr=$('rankResult');rr.classList.remove('up');rankCard(rr,meta.total,before);
  if(res.after>res.before)setTimeout(()=>{rr.classList.add('up');audio.event({type:'rankup'})},900);
  $('walletResult').textContent='♪'+meta.coins;$('upResult').classList.toggle('dot',affordable());
  $('result').hidden=false;audio.event({type:'result'});
  if(res.record)setTimeout(()=>audio.event({type:'milestone'}),500);
 }
 $('again').onclick=()=>begin();
 // ---------- upgrades ----------
 const upDlg=$('upgrades');
 function showParts(){
  $('funds').textContent='♪'+meta.coins;$('parts').replaceChildren();
  for(const u of upgrades){const lv=meta.gear[u.id],price=u.cost[lv],b=document.createElement('button');b.className='part';b.disabled=price===undefined||price>meta.coins;
   b.innerHTML='<span class="ic">'+(u.id==='fan'?FAN:u.icon)+'</span><span><b>'+u.name+'</b><small>'+(price===undefined?'满级 · '+u.fx[MAX_LV-1]:u.fx[lv])+'</small><span class="lv">'+Array.from({length:MAX_LV},(_,k)=>'<i class="'+(k<lv?'on':'')+'"></i>').join('')+'</span></span><strong>'+(price===undefined?'MAX':'♪'+price)+'</strong>';
   b.onclick=()=>{if(buyUpgrade(meta,u.id)){save();audio.event({type:'buy'});s.gear={...meta.gear};showParts()}};$('parts').append(b)}
 }
 function openUp(){if(upDlg.open)return;resetInput();audio.unlock();showParts();upDlg.showModal()}
 $('upOpen').onclick=openUp;$('upResult').onclick=openUp;
 upDlg.querySelector('.close').onclick=()=>upDlg.close();upDlg.querySelector('.back').onclick=()=>{upDlg.close();begin()};
 upDlg.addEventListener('close',()=>{stamp=0;if(mode==='title')showTitle();else{$('walletResult').textContent='♪'+meta.coins;$('upResult').classList.toggle('dot',affordable())}});
 // ---------- wardrobe ----------
 const ward=$('wardrobe');let slot='hat';
 function wardSync(){s.wear={...s.wear};s.style=styleOf(s.wear)}
 function showWard(){
  $('wfunds').textContent='♪'+meta.coins;
  const sets=[['daily','日常套'],['disco','迪斯科套']].map(([k,n])=>{const have=outfits.filter(o=>o.set===k&&meta.owned.includes(o.id)).length;return '<span class="'+(wornSet(s.wear)===k?'on':'')+'">'+n+' '+have+'/3'+(k==='disco'?' · 🎵迪斯科 · 电量+10':'')+'</span>'});
  $('setline').innerHTML=sets.join('');
  for(const b of $('tabs').children)b.classList.toggle('on',b.dataset.slot===slot);
  $('items').replaceChildren();
  for(const o of outfits.filter(o=>o.slot===slot)){
   const own=meta.owned.includes(o.id),on=s.wear[slot]===o.id,b=document.createElement('button');b.className='item'+(on?' on':'');
   const [col,ic]=SWATCH[o.id];
   const price=own?(meta.wear[slot]===o.id?'<small class="own">穿着</small>':'<small class="own">穿上</small>'):o.goal?'<small class="lock">👥'+o.goal+'</small>':'<small>♪'+o.price+'</small>';
   b.innerHTML='<span class="sw" style="background:'+col+'">'+ic+'</span><b>'+o.name+'</b>'+(o.set==='disco'?'<span class="tag">迪斯科</span>':'')+price;
   b.onclick=()=>{
    audio.unlock();
    if(own){meta.wear[slot]=o.id;s.wear[slot]=o.id;save();audio.event({type:'pose'})}
    else if(on&&o.price!=null&&meta.coins>=o.price){buyOutfit(meta,o.id);s.wear[slot]=o.id;save();audio.event({type:'buy'});view.fx.confetti(s.x,2,s.z,40,2,5)}
    else{s.wear[slot]=o.id;audio.event({type:'pose'})}
    wardSync();showWard();
   };
   $('items').append(b);
  }
 }
 function openWard(){
  if(!ward.hidden)return;resetInput();audio.unlock();back=mode;mode='wardrobe';view.setMode('wardrobe');frame.classList.add('inmenu');
  $('title').hidden=true;$('result').hidden=true;ward.hidden=false;slot='hat';s.wear={...meta.wear};wardSync();showWard();
 }
 function closeWard(){
  ward.hidden=true;s.wear={...meta.wear};s.style=styleOf(meta.wear);s.max=maxEnergy(meta.wear);
  if(!s.started)s.energy=s.max;
  if(back==='result'){mode='result';view.setMode('play');frame.classList.remove('inmenu');$('result').hidden=false;$('walletResult').textContent='♪'+meta.coins;$('upResult').classList.toggle('dot',affordable())}else showTitle();
 }
 $('wardOpen').onclick=openWard;$('wardResult').onclick=openWard;ward.querySelector('.close').onclick=closeWard;
 for(const b of $('tabs').children)b.onclick=()=>{slot=b.dataset.slot;showWard()};
 // ---------- input ----------
 function resetInput(){pointer=null;dx=0;keys.clear()}
 canvas.addEventListener('pointerdown',e=>{
  if(upDlg.open||mode==='wardrobe'||mode==='result'||(pointer!==null&&!e.isPrimary)||e.button>0)return; // a new primary touch replaces a lost one
  begin();pointer=e.pointerId;anchor=e.clientX;dx=0;canvas.setPointerCapture(e.pointerId);e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;const lim=Math.max(40,Math.min(64,canvas.clientWidth*.14));if(Math.abs(e.clientX-anchor)>lim)anchor=e.clientX-Math.sign(e.clientX-anchor)*lim;dx=e.clientX-anchor});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>{if(e.pointerId===pointer){pointer=null;dx=0}});
 const fanBtn=$('fanBtn');
 fanBtn.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();if(mode==='title')begin();if(mode==='run')fanQueued=true;fanBtn.classList.add('press');setTimeout(()=>fanBtn.classList.remove('press'),120)});
 window.addEventListener('keydown',e=>{
  if(upDlg.open||mode==='wardrobe'||e.target.closest?.('button'))return;
  if(['ArrowLeft','ArrowRight','KeyA','KeyD','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();keys.add(e.code);if(mode!=='result')begin()}
  if(e.code==='Space'||e.code==='KeyF'||e.code==='KeyJ'){e.preventDefault();if(mode==='result'){if(performance.now()-overAt>2500)begin();return}begin();fanQueued=true}
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 function input(){const l=keys.has('ArrowLeft')||keys.has('KeyA'),r=keys.has('ArrowRight')||keys.has('KeyD');const out={steer:pointer!==null?steer(dx,canvas.clientWidth):Number(r)-Number(l),fan:fanQueued};fanQueued=false;return out}
 $('mute').onclick=()=>{muted=audio.toggle();write(muteKey,muted?'1':'0');updateSound();$('mute').blur()};
 // ---------- floaters & HUD ----------
 function float(text,cls,x,y){const d=document.createElement('div');d.className='fl '+cls;d.textContent=text;d.style.left=x+'px';d.style.top=y+'px';$('floaters').append(d);setTimeout(()=>d.remove(),1500)}
 function floatAt(text,cls,x,y,z,dy=0){const p=view.project(x,y,z);if(p.on)float(text,cls,p.x,p.y+dy);else float(text,cls,canvas.clientWidth/2,canvas.clientHeight*.4+dy)}
 const center=(t,c)=>float(t,'big '+c,canvas.clientWidth/2,canvas.clientHeight*.3);
 const pop=id=>{const e=$(id);e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')};
 function hud(){
  const k=Math.max(0,s.energy/s.max);$('charge').style.width=(100*k)+'%';
  frame.classList.toggle('low',mode==='run'&&!s.over&&k<.25);frame.classList.toggle('mid',k>=.25&&k<.5);frame.classList.toggle('hit',now<hitUntil);
  $('count').textContent=s.line.length;$('coinText').textContent=s.coins;
  for(const i of $('band').children){const n=s.types[i.dataset.t]||0;i.classList.toggle('on',n>0);const b=i.querySelector('b');b.hidden=n<2;b.textContent=n}
  const cd=fanCooldown(s.gear);$('fanRing').style.strokeDashoffset=String(289*Math.min(1,s.fanCool/cd));
  fanBtn.classList.toggle('cool',s.fanCool>0);fanBtn.classList.toggle('ready',mode==='run'&&s.fanCool<=0&&s.free.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<4.6+s.gear.fan));
 }
 function events(){
  for(const e of s.events.splice(0)){audio.event(e);
   switch(e.type){
    case 'join':view.fx.flash(e.x,1.4,e.z,1.8,.4,'#ffffff');joinBatch++;pop('crowdCount');break;
    case 'fan':view.fx.ring(s.x,s.z,e.r,'#ffe46a',.45);if(e.n)floatAt('挥！+'+e.n,'gold',s.x,2.6,s.z,-20);break;
    case 'stage':{view.fx.confetti(e.x,3,e.z,110,4,9);view.shake(.35);floatAt('🎤 +'+e.gain+'⚡','big mint',e.x,4,e.z);setTimeout(()=>floatAt('+♪'+e.coins,'gold',e.x,3,e.z,30),200);pop('battery');break}
    case 'cut':view.fx.confetti(e.x,1,e.z,30,3,4,['#9a8f86','#c9bfb4','#ffffff']);view.shake(.45);hitUntil=now+.3;floatAt('✂️ -'+e.n,'big bad',e.x,2,e.z);break;
    case 'honk':view.shake(.7);hitUntil=now+.35;floatAt('嘀！','big bad',s.x,2.6,s.z);break;
    case 'wait':floatAt('🚗💤','small mint',e.x,2.4,e.z);break;
    case 'bump':view.shake(.15);break;
    case 'milestone':center('👥 '+e.n+'！','gold');view.fx.confetti(s.x,3,s.z,80,5,8);break;
    case 'newinst':{const i=$('band').querySelector('[data-t="'+e.kind+'"]');if(i){i.classList.remove('new');void i.offsetWidth;i.classList.add('new')}floatAt(BAND[e.kind]+'+','big pink',s.x,3.2,s.z,-30);break}
    case 'needmore':{const st=stages.find(x=>x.id===e.id);floatAt('👥≥4','bad',st.x,3,st.z);break}
    case 'over':center('一曲终了','gold');overAt=performance.now();resetInput();setTimeout(finish,1500);break;
   }
  }
  if(joinBatch&&now-lastJoinFloat>.25){if(joinBatch>0)floatAt('+'+joinBatch,'gold small',s.x,3,s.z,-8);joinBatch=0;lastJoinFloat=now}
 }
 // ---------- loop ----------
 // Only a hidden page pauses. Losing focus (a click on the host page, a screenshot tool)
 // just lets go of the steering: clicks on the canvas never take focus back, so pausing
 // on blur froze the song for good.
 function background(){unfocused=true;resetInput();stamp=0;audio.pause(true)}
 function foreground(){unfocused=false;stamp=0;audio.pause(false)}
 window.addEventListener('blur',()=>{resetInput()});
 document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
 for(const t of ['pointerdown','keydown'])window.addEventListener(t,()=>{if(unfocused&&!document.hidden)foreground()},true);
 function frameStep(dt){
  now+=dt;
  advance(s,dt,mode==='run'?input():{steer:0});
  events();
  const b=audio.beat();const beat=b??now*124/60;
  view.draw(s,dt,now,beat);
  if(now-lastMap>.1){drawMap($('mini'),s,now);lastMap=now}
  if(now-lastHud>.05){hud();lastHud=now}
  if(mode==='wardrobe')audio.tick({types:{},energy:100,style:s.style},true);else audio.tick(s,mode==='run'&&!s.over);
 }
 let crashes=0;
 function loop(ms){
  requestAnimationFrame(loop); // schedule first: one bad frame must not stop the game
  const dt=stamp?Math.min((ms-stamp)/1000,.1):0;stamp=ms;
  if(unfocused&&!document.hidden)foreground();
  if(document.hidden||upDlg.open)return;
  try{frameStep(dt)}catch(err){if(crashes++<5)console.error(err)}
 }
 if(dev)window.__sq={get s(){return s},meta,save,
  end(){s.energy=.01},give(n){meta.coins+=n;meta.total+=n;save();showTitle()},reset(){Object.assign(meta,freshMeta());save();newSong();showTitle()},
  // Fast-forward with the test robot, then render one frame (works while the pane is hidden).
  async play(sec,until){const {makePilot,skills}=await import('../tests/bot.mjs');begin();const pilot=makePilot(skills.ok);let r=7;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
   for(let t=0;t<sec&&mode==='run'&&!s.over;t+=1/60){const inp=pilot(s,1/60,rnd);advance(s,1/60,inp);now+=1/60;const hit=until&&s.events.some(e=>e.type===until);events();if(hit)break}
   view.snap();view.draw(s,1/60,now,now*2);hud();drawMap($('mini'),s,now);return {time:+s.time.toFixed(1),line:s.line.length,energy:+s.energy.toFixed(0),coins:s.coins,stages:s.stagesDone}},
  frame(dt=1/60){frameStep(dt)}};
 canvas.tabIndex=-1;updateSound();showTitle();hud();view.draw(s,0,0,0);drawMap($('mini'),s,0);requestAnimationFrame(loop);
}
try{run()}catch(err){console.error(err);$('error').hidden=false;$('error').textContent='3D 场景未能启动，请使用支持 WebGL 2 的浏览器并开启硬件加速后刷新。'}
