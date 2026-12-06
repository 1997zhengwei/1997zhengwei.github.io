import {makeView} from './view.mjs';
import {makeAudio} from './audio.mjs';
import {drawMap} from './map.mjs';
import {SHAPE} from './dogs3d.mjs';
import {AREAS} from './world.mjs';
import {fresh,freshMeta,advance,start,DOGS,THIEVES,upgrades,outfits,SETS,MAX_LV,buyUpgrade,buyOutfit,buyDog,bank,rankOf,rankNeed,rankTitle,wornSet,pounceCD,sniffCD,sniffRadius,inSniffRange,pounceReady} from './rules.mjs';
const $=id=>document.getElementById(id);
const dev=new URLSearchParams(location.search).has('dev');
const saveKey='police-dog.v1'+(dev?'-dev':''),muteKey='police-dog.mute';
const read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
function loadMeta(){const m=freshMeta();try{const p=JSON.parse(read(saveKey));if(p&&Number.isFinite(p.coins))return {...m,...p,gear:{...m.gear,...p.gear},wear:{...m.wear,...p.wear},owned:[...new Set([...m.owned,...(p.owned||[])])],dogs:[...new Set([...m.dogs,...(p.dogs||[])])],seen:{...(p.seen||{})}}}catch{}return m}

// ---------- SVG icons ----------
function dogFace(b,size){const s=SHAPE[b],ear=s.ear,ec=s.earc||s.coat;
 const ears=ear==='flop'?`<ellipse cx="5.5" cy="13" rx="4" ry="7" fill="${ec}" transform="rotate(15 5.5 13)"/><ellipse cx="26.5" cy="13" rx="4" ry="7" fill="${ec}" transform="rotate(-15 26.5 13)"/>`:`<path d="M5 2l7 8-8 4z" fill="${ec}"/><path d="M27 2l-7 8 8 4z" fill="${ec}"/>`;
 return `<svg viewBox="0 0 32 32" ${size?`width="${size}" height="${size}"`:''} aria-hidden="true">${ears}<ellipse cx="16" cy="17" rx="10.5" ry="10" fill="${s.coat}"/><ellipse cx="16" cy="22" rx="6" ry="4.6" fill="${s.muzzle}"/><circle cx="12" cy="16" r="1.7" fill="#fff"/><circle cx="20" cy="16" r="1.7" fill="#fff"/><circle cx="12" cy="16" r="1.1" fill="#1c1414"/><circle cx="20" cy="16" r="1.1" fill="#1c1414"/><ellipse cx="16" cy="20.3" rx="2.2" ry="1.5" fill="#1c1414"/><path d="M8 8h16l-2 4H10z" fill="#1f3a7a"/><circle cx="16" cy="9.5" r="1.4" fill="#ffcf3f"/></svg>`}
const PAW='<svg viewBox="0 0 64 48" aria-hidden="true"><g fill="#fffaf0"><ellipse cx="32" cy="32" rx="12" ry="10"/><ellipse cx="17" cy="20" rx="5" ry="6.5"/><ellipse cx="27" cy="12" rx="5" ry="6.5"/><ellipse cx="38" cy="12" rx="5" ry="6.5"/><ellipse cx="48" cy="20" rx="5" ry="6.5"/></g><path d="M4 30h8M2 22h8M6 38h8" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/></svg>';
const NOSE='<svg viewBox="0 0 40 32" aria-hidden="true"><ellipse cx="14" cy="18" rx="10" ry="8" fill="#2a2340"/><circle cx="10" cy="17" r="2" fill="#fffaf0"/><circle cx="17" cy="17" r="2" fill="#fffaf0"/><path d="M27 10q5 2 2 6M30 6q8 4 3 11M33 3q10 6 4 15" stroke="#fffaf0" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
const HANGER='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a2.2 2.2 0 1 1 2.2-2.2M12 7v2L2.6 16.2a1.5 1.5 0 0 0 .9 2.7h17a1.5 1.5 0 0 0 .9-2.7L12 9" fill="none" stroke="#2a2340" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BADGE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#1f3a7a"/><path d="M12 7l1.5 3 3.3.4-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.4z" fill="#ffcf3f"/></svg>';
const COIN='<i class="coin"></i>';
const UPICON={paws:'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#ffe2c8"/><g fill="#8a5a3a"><ellipse cx="20" cy="24" rx="7" ry="6"/><circle cx="12" cy="16" r="3"/><circle cx="17" cy="11" r="3"/><circle cx="23" cy="11" r="3"/><circle cx="28" cy="16" r="3"/></g></svg>',
 pounce:'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#dff0ff"/><path d="M8 28c6-10 14-14 24-14" stroke="#1f3a7a" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M28 9l6 5-7 3z" fill="#1f3a7a"/></svg>',
 nose:'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#ffe0e6"/><ellipse cx="16" cy="22" rx="8" ry="6" fill="#2a2340"/><path d="M26 15q4 2 2 5M29 11q7 4 3 10" stroke="#ff5a6e" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
 grit:'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#e2ffe8"/><path d="M20 30s-9-6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12z" fill="#3fc87a"/></svg>'};
function swatch(o){
 const id=o.id;
 const art={police:'<path d="M5 18c2-8 20-8 22 0z" fill="#1f3a7a"/><rect x="4" y="18" width="24" height="4" rx="2" fill="#14141a"/><circle cx="16" cy="13" r="2.4" fill="#ffcf3f"/>',swat:'<path d="M5 22a11 11 0 0 1 22 0z" fill="#1c1d22"/><rect x="4" y="21" width="24" height="3" rx="1.5" fill="#3a3c44"/>',santa:'<path d="M7 24c2-10 8-17 17-15-2 3-3 8-3 15z" fill="#e0283a"/><rect x="5" y="22" width="20" height="5" rx="2.5" fill="#fff"/><circle cx="25" cy="9" r="3" fill="#fff"/>',
  vest:'<rect width="32" height="32" fill="#1f3a7a"/><rect y="20" width="32" height="4" fill="#ffd84a"/><text x="16" y="15" font-size="7" font-weight="900" fill="#fff" text-anchor="middle" font-family="Arial">POLICE</text>',swatvest:'<rect width="32" height="32" fill="#1c1d22"/><text x="16" y="17" font-size="9" font-weight="900" fill="#fff" text-anchor="middle" font-family="Arial">SWAT</text>',knit:'<rect width="32" height="32" fill="#d8343f"/><rect width="32" height="6" fill="#2e8b57"/><rect y="26" width="32" height="6" fill="#2e8b57"/><g fill="#fff"><path d="M8 11l4 5-4 5-4-5z"/><path d="M24 11l4 5-4 5-4-5z"/><path d="M16 11l4 5-4 5-4-5z"/></g>',
  badge:'<circle cx="16" cy="14" r="9" fill="none" stroke="#1c1d22" stroke-width="4.5"/><path d="M16 21l2 4h-4z" fill="#ffcf3f"/><circle cx="16" cy="25" r="3" fill="#ffcf3f"/>',goldbadge:'<circle cx="16" cy="14" r="9" fill="none" stroke="#ffcf3f" stroke-width="5"/><path d="M16 20l2 3.5 3.8.5-2.8 2.6.7 3.8-3.7-2-3.7 2 .7-3.8-2.8-2.6 3.8-.5z" fill="#ffcf3f"/>',bell:'<circle cx="16" cy="14" r="9" fill="none" stroke="#2e8b57" stroke-width="4.5"/><circle cx="16" cy="25" r="4" fill="#ffcf3f"/>',
  shades:'<circle cx="16" cy="16" r="10" fill="none" stroke="#c8c0b0" stroke-width="2" stroke-dasharray="3 3"/>',sunglasses:'<rect x="4" y="12" width="10" height="7" rx="2" fill="#111116"/><rect x="18" y="12" width="10" height="7" rx="2" fill="#111116"/><rect x="13" y="13" width="6" height="2" fill="#111116"/>',medal:'<path d="M11 3h4l3 9h-4zM21 3h-4l-3 9h4z" fill="#3f8fd1"/><circle cx="16" cy="20" r="8" fill="#ffcf3f"/><path d="M16 15l1.6 3.3 3.6.4-2.7 2.5.7 3.6-3.2-1.8-3.2 1.8.7-3.6-2.7-2.5 3.6-.4z" fill="#fff3b0"/>'}[id];
 return ['#eef3ff',`<svg viewBox="0 0 32 32">${art}</svg>`];
}

function run(){
 const canvas=$('world'),frame=$('frame'),view=makeView(canvas),meta=loadMeta();
 let s=fresh(meta,Date.now()%100000),mode='title',back='title';
 let settlement=null;
 let muted=read(muteKey)==='1',audio=makeAudio(muted),pointer=null,dx=0,dy=0,anchor=0,ay=0,keys=new Set(),actQ=false,sniffQ=false;
 let stamp=0,now=0,unfocused=false,lastMap=-1,lastHud=-1,hitUntil=0,overAt=0,tips={};
 const save=()=>write(saveKey,JSON.stringify(meta));
 $('grip').querySelector('.gi').innerHTML=BADGE;$('actBtn').querySelector('.ic').innerHTML=PAW;$('sniffBtn').querySelector('.ic').innerHTML=NOSE;
 for(const e of document.querySelectorAll('.wardi'))e.innerHTML=HANGER;for(const e of document.querySelectorAll('.kenneli'))e.innerHTML=BADGE;for(const e of document.querySelectorAll('.upi'))e.innerHTML=COIN;
 function updateSound(){const z=muted?'<path d="m15 8 5 6m0-6-5 6"/>':'<path d="M15 8q3 3 0 6m3-9q5 6 0 12"/>';$('mute').innerHTML='<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M3 8h4l5-4v14l-5-4H3z"/>'+z+'</svg>'}
 const cheapest=()=>Math.min(...upgrades.map(u=>u.cost[meta.gear[u.id]]??Infinity),...outfits.filter(o=>o.price!=null&&!meta.owned.includes(o.id)).map(o=>o.price),...DOGS.filter(d=>!meta.dogs.includes(d.id)).map(d=>d.price));
 const affordable=()=>cheapest()<=meta.coins;
 function rankCard(el,total,from){
  const lv=rankOf(total),lo=rankNeed(lv),hi=rankNeed(lv+1),na=AREAS.find(a=>a.lv>lv),next=na?' · Lv'+na.lv+' 开'+na.name:'';
  el.innerHTML='<b>Lv.'+lv+'</b><span>'+rankTitle(lv)+'</span><i><em></em></i><small>'+total+' / '+hi+next+'</small>';
  const bar=el.querySelector('em');
  if(from!==undefined){const k0=rankOf(from)<lv?0:(from-lo)/(hi-lo);bar.style.transition='none';bar.style.width=(100*k0)+'%';void bar.offsetWidth;bar.style.transition=''}
  requestAnimationFrame(()=>requestAnimationFrame(()=>bar.style.width=(100*(total-lo)/(hi-lo))+'%'));
 }
 function showTitle(){
  mode='title';view.setMode('title');frame.classList.add('inmenu');$('title').hidden=false;$('result').hidden=true;
  rankCard($('rankTitle'),meta.total||0);const d=DOGS.find(d=>d.id===meta.dog);
  $('record').innerHTML='<span class="mydog">'+dogFace(d.breed,24)+' '+d.name+'</span>'+(meta.catches?'<span>已抓 '+meta.catches+' 个小偷</span>':'');
  $('walletTitle').textContent=meta.coins;$('upOpen').classList.toggle('dot',affordable());
 }
 function newShift(){s=fresh(meta,(Date.now()+meta.runs*7919)%100000);view.snap();hud()}
 function begin(){
  if(mode==='run')return;if(mode==='result')newShift();
  settlement=null;
  mode='run';view.setMode('play');frame.classList.remove('inmenu');$('title').hidden=true;$('result').hidden=true;start(s);audio.unlock();
  if(meta.runs<2){$('hint').hidden=false;setTimeout(()=>$('hint').hidden=true,4200)}
 }
 function settleShift(){
  if(settlement?.shift===s)return settlement;
  const previousTotal=meta.total||0;
  settlement={shift:s,previousTotal,result:bank(meta,s)};
  save();
  return settlement;
 }
 function finish(report){
  if(report.shift!==s||mode!=='run')return;
  mode='result';resetInput();
  const {previousTotal:before,result:res}=report;
  $('final').innerHTML=COIN+'+'+res.earned;$('newbest').hidden=!res.record||meta.runs<2;
  const chip=(t,v)=>'<span class="chip"><small>'+t+'</small>'+v+'</span>';
  $('chips').innerHTML=chip('抓到',s.catches)+chip('连抓',s.bestStreak)+chip('飞扑',s.flying)+(s.escapes?chip('跑掉',s.escapes):'');
  const un=[];if(res.unlocked.includes('medal'))un.push('解锁 英雄奖章！');for(const id of res.opened)un.push(AREAS.find(a=>a.id===id).name+'开放！');
  const next=DOGS.find(d=>!meta.dogs.includes(d.id));if(next&&meta.coins>=next.price)un.push('警犬队：'+next.name+'能入队了');
  $('unlocks').innerHTML=un.map(t=>'<div>'+t+'</div>').join('');
  const rr=$('rankResult');rr.classList.remove('up');rankCard(rr,meta.total,before);
  if(res.after>res.before)setTimeout(()=>{rr.classList.add('up');audio.event({type:'rankup'})},900);
  $('walletResult').textContent=meta.coins;$('upResult').classList.toggle('dot',affordable());$('kennelResult').classList.toggle('dot',!!(next&&meta.coins>=next.price));
  $('result').hidden=false;audio.event({type:'result'});
 }
 $('again').onclick=()=>begin();
 // ---------- training ----------
 const upDlg=$('upgrades');
 function showParts(){
  $('funds').innerHTML=COIN+meta.coins;$('parts').replaceChildren();
  for(const u of upgrades){const lv=meta.gear[u.id],price=u.cost[lv],b=document.createElement('button');b.className='part';b.disabled=price===undefined||price>meta.coins;
   b.innerHTML='<span class="ic">'+UPICON[u.id]+'</span><span><b>'+u.name+'</b><small>'+(price===undefined?'满级 · '+u.fx[MAX_LV-1]:u.fx[lv])+'</small><span class="lv">'+Array.from({length:MAX_LV},(_,k)=>'<i class="'+(k<lv?'on':'')+'"></i>').join('')+'</span></span><strong>'+(price===undefined?'MAX':COIN+price)+'</strong>';
   b.onclick=()=>{if(buyUpgrade(meta,u.id)){save();audio.event({type:'buy'});showParts()}};$('parts').append(b)}
 }
 function openUp(){if(upDlg.open)return;resetInput();audio.unlock();showParts();upDlg.showModal()}
 $('upOpen').onclick=openUp;$('upResult').onclick=openUp;
 upDlg.querySelector('.close').onclick=()=>upDlg.close();upDlg.querySelector('.back').onclick=()=>{upDlg.close();newShift();begin()};
 upDlg.addEventListener('close',()=>{stamp=0;if(mode==='title'){newShift();showTitle()}else if(mode==='result'){$('walletResult').textContent=meta.coins;$('upResult').classList.toggle('dot',affordable())}});
 // ---------- kennel & kit ----------
 const kennel=$('kennel'),ward=$('wardrobe');let slot='hat';
 function studio(){if(back==='result')newShift();s.x=-16;s.z=12;s.h=Math.PI/2;s.vx=s.vz=0;s.thief=null;view.snap()}
 function showKennel(){
  $('kfunds').innerHTML=COIN+meta.coins;$('dogs').replaceChildren();
  for(const d of DOGS){const own=meta.dogs.includes(d.id),on=meta.dog===d.id,b=document.createElement('button');b.className='dogcard'+(on?' on':'');
   const bar=(v,lo,hi)=>'<i><em style="width:'+Math.round(100*(v-lo)/(hi-lo))+'%"></em></i>';
   b.innerHTML='<span class="face">'+dogFace(d.breed,44)+'</span><span class="info"><b>'+d.name+'</b><span class="stat"><small>快</small>'+bar(d.speed,6.5,9.2)+'</span><span class="stat"><small>扑</small>'+bar(d.reach,2.6,4.6)+'</span></span>'+(on?'<strong class="own">出警中</strong>':own?'<strong class="own">换它</strong>':'<strong>'+COIN+d.price+'</strong>');
   b.disabled=!own&&meta.coins<d.price;
   b.onclick=()=>{audio.unlock();if(own)meta.dog=d.id;else if(buyDog(meta,d.id))audio.event({type:'buy'});save();s=fresh(meta,7);studio();showKennel()};
   $('dogs').append(b)}
 }
 function openKennel(){if(!kennel.hidden)return;resetInput();audio.unlock();back=mode;mode='kennel';view.setMode('wardrobe');frame.classList.add('inmenu');$('title').hidden=true;$('result').hidden=true;kennel.hidden=false;studio();showKennel()}
 function closeSheet(){
  kennel.hidden=true;ward.hidden=true;
  if(back==='result'){
   s=settlement.shift;
   mode='result';view.setMode('play');frame.classList.remove('inmenu');
   $('result').hidden=false;$('walletResult').textContent=meta.coins;
   $('upResult').classList.toggle('dot',affordable());
   $('kennelResult').classList.toggle('dot',DOGS.some(d=>!meta.dogs.includes(d.id)&&d.price<=meta.coins));
   hud();
  }else{newShift();showTitle()}
  view.snap();
 }
 $('kennelOpen').onclick=openKennel;$('kennelResult').onclick=openKennel;kennel.querySelector('.close').onclick=closeSheet;
 function showWard(){
  $('wfunds').innerHTML=COIN+meta.coins;
  $('setline').innerHTML=[['patrol',''],['swat','扑得更远'],['xmas','体力+12 · 圣诞编曲']].map(([k,fx])=>{const have=outfits.filter(o=>o.set===k&&meta.owned.includes(o.id)).length;return '<span class="'+(wornSet(s.wear)===k?'on':'')+'">'+SETS[k]+' '+have+'/3'+(fx?' · '+fx:'')+'</span>'}).join('');
  for(const b of $('tabs').children)b.classList.toggle('on',b.dataset.slot===slot);
  $('items').replaceChildren();
  for(const o of outfits.filter(o=>o.slot===slot)){
   const own=meta.owned.includes(o.id),on=s.wear[slot]===o.id,b=document.createElement('button');b.className='item'+(on?' on':'');const [bg,ic]=swatch(o);
   const price=own?(meta.wear[slot]===o.id?'<small class="own">戴着</small>':'<small class="own">换上</small>'):o.goal?'<small class="lock">连抓'+o.need+'个</small>':'<small>'+COIN+o.price+'</small>';
   b.innerHTML='<span class="sw" style="background:'+bg+'">'+ic+'</span><b>'+o.name+'</b>'+(o.set&&o.set!=='patrol'?'<span class="tag">'+SETS[o.set]+'</span>':'')+price;
   b.onclick=()=>{audio.unlock();
    if(own){meta.wear[slot]=o.id;s.wear[slot]=o.id;save();audio.event({type:'pose'})}
    else if(on&&o.price!=null&&meta.coins>=o.price){buyOutfit(meta,o.id);s.wear[slot]=o.id;save();audio.event({type:'buy'});view.fx.burst(s.x,1.5,s.z,40,{colors:['#ffd84a','#1f3a7a','#ffffff'],up:6})}
    else{s.wear[slot]=o.id;audio.event({type:'pose'})}
    s.set=wornSet(s.wear);showWard()};
   $('items').append(b)}
 }
 function openWard(){if(!ward.hidden)return;resetInput();audio.unlock();back=mode;mode='wardrobe';view.setMode('wardrobe');frame.classList.add('inmenu');$('title').hidden=true;$('result').hidden=true;ward.hidden=false;slot='hat';studio();s.wear={...meta.wear};s.set=wornSet(s.wear);showWard()}
 $('wardOpen').onclick=openWard;$('wardResult').onclick=openWard;ward.querySelector('.close').onclick=()=>{s.wear={...meta.wear};closeSheet()};
 for(const b of $('tabs').children)b.onclick=()=>{slot=b.dataset.slot;showWard()};
 // ---------- input: floating joystick (north is up on screen), pounce and sniff buttons ----------
 const stick=$('stick'),knob=stick.querySelector('i');
 const stickR=()=>Math.max(38,Math.min(56,canvas.clientWidth*.13));
 function showStick(){const R=stickR(),fr=frame.getBoundingClientRect();stick.style.left=(anchor-fr.left)+'px';stick.style.top=(ay-fr.top)+'px';stick.style.setProperty('--r',R+'px');const l=Math.hypot(dx,dy),k=l>R?R/l:1;knob.style.transform='translate('+(dx*k)+'px,'+(dy*k)+'px)';stick.hidden=false}
 function resetInput(){pointer=null;dx=dy=0;keys.clear();stick.hidden=true}
 canvas.addEventListener('pointerdown',e=>{
  if(upDlg.open||mode==='wardrobe'||mode==='kennel'||mode==='result'||(pointer!==null&&e.isPrimary===false)||e.button>0)return;
  begin();pointer=e.pointerId;anchor=e.clientX;ay=e.clientY;dx=dy=0;try{canvas.setPointerCapture(e.pointerId)}catch{}e.preventDefault();showStick();
 });
 canvas.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;const R=stickR();let x=e.clientX-anchor,y=e.clientY-ay;const l=Math.hypot(x,y);if(l>R*1.25){const k=(l-R*1.25)/l;anchor+=x*k;ay+=y*k;x=e.clientX-anchor;y=e.clientY-ay}dx=x;dy=y;showStick()});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>{if(e.pointerId===pointer){pointer=null;dx=dy=0;stick.hidden=true}});
 const press=(el,f)=>el.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();audio.unlock();if(mode==='title')begin();else if(mode==='run')f();el.classList.add('press');setTimeout(()=>el.classList.remove('press'),120)});
 press($('actBtn'),()=>actQ=true);press($('sniffBtn'),()=>sniffQ=true);
 window.addEventListener('keydown',e=>{
  if(upDlg.open||mode==='wardrobe'||mode==='kennel'||e.target.closest?.('button'))return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS'].includes(e.code)){e.preventDefault();keys.add(e.code);if(mode!=='result')begin()}
  if(e.code==='Space'||e.code==='KeyJ'){e.preventDefault();if(mode==='result'){if(performance.now()-overAt>2500)begin();return}if(mode==='title')begin();else actQ=true}
  if(e.code==='KeyE'||e.code==='KeyK'){e.preventDefault();if(mode==='run')sniffQ=true}
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 function input(){
  let jx=0,jy=0;
  if(pointer!==null){const R=stickR(),l=Math.hypot(dx,dy);if(l>4){const m=Math.min(1,l/R);jx=dx/l*m;jy=dy/l*m}}
  else{const k=c=>keys.has(c);jx=Number(k('ArrowRight')||k('KeyD'))-Number(k('ArrowLeft')||k('KeyA'));jy=Number(k('ArrowDown')||k('KeyS'))-Number(k('ArrowUp')||k('KeyW'));const l=Math.hypot(jx,jy);if(l>1){jx/=l;jy/=l}}
  const out={move:{x:jx,z:jy},act:actQ,sniff:sniffQ};actQ=sniffQ=false;return out; // camera looks north: screen up = -z
 }
 $('mute').onclick=()=>{muted=audio.toggle();write(muteKey,muted?'1':'0');updateSound();$('mute').blur()};
 // ---------- floaters & HUD ----------
 function float(text,cls,x,y){const d=document.createElement('div');d.className='fl '+cls;d.textContent=text;d.style.left=Math.max(60,Math.min(canvas.clientWidth-60,x))+'px';d.style.top=y+'px';$('floaters').append(d);setTimeout(()=>d.remove(),2500)}
 function floatAt(text,cls,x,y,z,dy=0){const p=view.project(x,y,z);if(p.on)float(text,cls,p.x,p.y+dy);else float(text,cls,canvas.clientWidth/2,canvas.clientHeight*.4+dy)}
 const center=(t,c)=>float(t,'big '+c,canvas.clientWidth/2,canvas.clientHeight*.28);
 const tip=(key,text,x,y,z)=>{if(tips[key]||meta.seen?.['tip_'+key])return;tips[key]=1;meta.seen={...meta.seen,['tip_'+key]:1};save();floatAt(text,'tip',x,y,z)};
 const pop=id=>{const e=$(id);e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')};
 function hud(){
  const k=Math.max(0,s.stamina/s.max);$('gripBar').style.width=(100*k)+'%';
  frame.classList.toggle('low',mode==='run'&&!s.over&&k<.25);frame.classList.toggle('mid',k>=.25&&k<.5);frame.classList.toggle('hit',now<hitUntil);
  $('coinText').textContent=s.coins;$('catchText').textContent=s.catches;
  const m=$('mult');m.hidden=s.streak<2;m.querySelector('b').textContent=s.streak;
  const t=s.thief;
  const ab=$('actBtn');ab.classList.toggle('ready',pounceReady(s));ab.classList.toggle('cool',s.pounceCool>0);$('actRing').style.strokeDashoffset=String(289*Math.min(1,s.pounceCool/pounceCD(s.gear)));
  const sb=$('sniffBtn');sb.classList.toggle('cool',s.sniffCool>0);sb.classList.toggle('ready',!!(t&&t.disguised&&inSniffRange(s)&&s.sniffCool<=0));$('sniffRing').style.strokeDashoffset=String(289*Math.min(1,s.sniffCool/sniffCD(s.gear)));
 }
 function events(){
  for(const e of s.events.splice(0)){audio.event({...e,breed:s.dog.breed});
   switch(e.type){
    case 'alarm':{const K=THIEVES[e.kind];floatAt(K.boss?'大鹅老大来了!':e.kind==='scooter'?'骑电驴抢包啦!':'抢包啦!','big bad',e.x,2.6,e.z);if(K.boss)center('BOSS','bad');view.fx.ring(e.x,e.z,5,'#ff4a5a',.6);tip('chase','追上他，按 扑!',s.x,2.6,s.z);break}
    case 'pounce':view.fx.burst(e.x,.4,e.z,8,{colors:['#e9dfc9','#ffffff'],up:2,spread:1.5,size:.08});break;
    case 'catch':view.fx.burst(e.x,1,e.z,60,{colors:['#ffd84a','#ffffff','#3fa9f5','#ff5a6e'],up:8,spread:4});for(let i=0;i<5;i++)view.fx.icon('star',e.x,1.2,e.z,{s:.6,life:1,spread:1.4});view.shake(.4);
     floatAt((e.flying?'飞扑! ':'抓到了! ')+'+'+e.coins,'big gold',e.x,2.6,e.z);if(e.streak>=2)setTimeout(()=>center('连抓 ×'+e.streak,'gold'),350);pop('coins');pop('caught');pop('grip');break;
    case 'whiff':floatAt('扑空','bad small',e.x,1.6,e.z);break;
    case 'oops':view.fx.burst(e.x,1,e.z,20,{colors:['#ffffff','#ffd84a'],up:4});for(let i=0;i<3;i++)view.fx.icon('star',e.x,1.4,e.z,{s:.5,life:.9,spread:.8});view.shake(.3);hitUntil=now+.3;floatAt('扑错人了!','big bad',e.x,2.4,e.z);break;
    case 'escape':center('跑掉了…','bad');view.shake(.2);hitUntil=now+.3;break;
    case 'juke':if(Math.random()<.3)floatAt('嘿!','small',e.x,2.2,e.z);break;
    case 'peel':break;
    case 'slip':view.fx.burst(e.x,.3,e.z,10,{colors:['#ffd84a'],up:3});floatAt('哧溜~','pink',e.x,1.6,e.z);break;
    case 'disguise':floatAt('躲进人群了','bad',e.x,2.4,e.z);setTimeout(()=>tip('sniff','按 嗅 把他闻出来',s.x,2.4,s.z),400);break;
    case 'unmask':floatAt('就是你!','big gold',e.x,2.6,e.z);view.fx.ring(e.x,e.z,3,'#ff4a5a',.5);break;
    case 'sniff':view.fx.ring(e.x,e.z,sniffRadius(s),'#ff8a9a',.8);break;
    case 'sniffy':floatAt(e.kind==='food'?'香…':'喵?','pink small',e.x,2.2,e.z);break;
    case 'bump':break;
    case 'honk':floatAt('嘎!','bad',e.x,2.4,e.z);break;
    case 'area':center(e.name,'gold');break;
    case 'over':{
     const report=settleShift();
     center('累趴了','bad');overAt=performance.now();resetInput();
     setTimeout(()=>finish(report),1700);break;
    }
   }
  }
 }
 // ---------- loop ----------
 function background(){unfocused=true;resetInput();stamp=0;audio.pause(true)}
 function foreground(){unfocused=false;stamp=0;audio.pause(false)}
 window.addEventListener('blur',()=>resetInput());
 document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
 for(const t of ['pointerdown','keydown'])window.addEventListener(t,()=>{if(unfocused&&!document.hidden)foreground()},true);
 function frameStep(dt){
  now+=dt;
  // a catch plays in slow motion
  const scale=s.slowmo>0?.3:1;
  advance(s,dt*scale,mode==='run'?input():{move:{x:0,z:0}});
  events();
  view.draw(s,dt*scale,now,mode==='kennel'||mode==='wardrobe'?mode:false,meta);
  if(now-lastMap>.1){drawMap($('mini'),s,now);lastMap=now}
  if(now-lastHud>.05){hud();lastHud=now}
  const t=s.thief;audio.tick(s,mode==='run'&&!s.over||mode==='wardrobe'||mode==='kennel',t&&t.state==='flee'?Math.max(0,30-Math.hypot(t.x-s.x,t.z-s.z)):0);
 }
 let crashes=0;
 function loop(ms){
  requestAnimationFrame(loop); // schedule first: one bad frame must not stop the game
  const dt=stamp?Math.min((ms-stamp)/1000,.1):0;stamp=ms;
  if(unfocused&&!document.hidden)foreground();
  if(document.hidden||upDlg.open)return;
  try{frameStep(dt)}catch(err){if(crashes++<5)console.error(err)}
 }
 if(dev)window.__pd={get s(){return s},meta,save,view,
  end(){s.stamina=.01},give(n){meta.coins+=n;meta.total+=n;save();if(mode==='title'){newShift();showTitle()}},reset(){Object.assign(meta,freshMeta());save();newShift();showTitle()},
  setLv(lv){meta.total=Math.max(meta.total,rankNeed(lv));save();newShift();showTitle()},ride(id){if(!meta.dogs.includes(id))meta.dogs.push(id);meta.dog=id;save();newShift();showTitle()},
  async play(sec,until){const {makePilot,skills}=await import('../tests/bot.mjs');begin();const pilot=makePilot(skills.ok);let r=7;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
   let inp={},hold=0;for(let t=0;t<sec&&mode==='run'&&!s.over;t+=1/60){if(hold<=0){inp=pilot(s,.12,rnd);hold=.12}else{inp.act=false;inp.sniff=false}hold-=1/60;advance(s,1/60,inp);now+=1/60;const hit=until&&s.events.some(e=>e.type===until);events();if(hit)break}
   view.snap();view.draw(s,1/60,now,false,meta);hud();drawMap($('mini'),s,now);return {time:+s.time.toFixed(1),catches:s.catches,stamina:+s.stamina.toFixed(0),coins:s.coins,thief:s.thief&&s.thief.kind+'/'+s.thief.state}},
  frame(dt=1/60,n=1){for(let i=0;i<n;i++)frameStep(dt)},openWard,openKennel,closeSheet,openUp,finish(){if(mode==='run')finish(settleShift())}};
 canvas.tabIndex=-1;updateSound();showTitle();hud();view.draw(s,0,0,false,meta);drawMap($('mini'),s,0);requestAnimationFrame(loop);
}
try{run()}catch(err){console.error(err);$('error').hidden=false;$('error').textContent='3D 场景未能启动，请使用支持 WebGL 2 的浏览器并开启硬件加速后刷新。'}
