import {makeView} from './view.mjs';
import {makeAudio,layerOf} from './audio.mjs';
import {tile,swatch} from './patterns.mjs';
import {GW,GH,CELL,X0,ZN,DZ,NP,THRESH,DISTRICTS,regions,cellRegion,cellAt,stations,scoring,districtOf,setSeason,seasonOf,SEASONS} from './world.mjs';
import {fresh,freshMeta,freshWorld,advance,bank,upgrades,PATTERNS,patIndex,MAX_LV,buyUpgrade,buyPattern,rankOf,rankNeed,rankTitle,openOf,encodeWorld,decodeWorld,totalDone,coverage,gearVal,allDone,nextSeason,SEASON_BONUS,capOf} from './rules.mjs';
const $=id=>document.getElementById(id);
const dev=new URLSearchParams(location.search).has('dev');
const KEY='paint-town.v1'+(dev?'-dev':''),WKEY='paint-town.world.v1'+(dev?'-dev':''),MUTE='paint-town.mute';
const read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
function loadMeta(){const m=freshMeta();try{const p=JSON.parse(read(KEY));if(p&&Number.isFinite(p.coins))return {...m,...p,gear:{...m.gear,...p.gear},owned:[...new Set([...m.owned,...(p.owned||[])])],seen:{...(p.seen||{})}}}catch{}return {...m,seen:{}}}
function loadWorld(){try{return decodeWorld(JSON.parse(read(WKEY)))}catch{return freshWorld()}}
// ---------- icons (SVG, no emoji: some Windows fonts show boxes) ----------
const svg=b=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'+b+'</svg>')+'")';
const ICON={
 bucket:svg('<path d="M6 10h20l-2.4 17a2 2 0 0 1-2 1.7H10.4a2 2 0 0 1-2-1.7z" fill="#fff" stroke="#22304a" stroke-width="2"/><path d="M6.6 14h18.8l-.6 4.4c-3 1.6-6.4-1-9.4.4s-5.4.6-8.2-.4z" fill="#ff4f86"/><ellipse cx="16" cy="10" rx="10" ry="2.6" fill="#ff4f86" stroke="#22304a" stroke-width="2"/><path d="M7 10C7 3 25 3 25 10" fill="none" stroke="#22304a" stroke-width="2"/>'),
 coin:svg('<circle cx="16" cy="16" r="13" fill="#ffcf3a" stroke="#c98a12" stroke-width="2.5"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#fff3b0" stroke-width="2.5"/><path d="M12 13h8M12 19h8" stroke="#c98a12" stroke-width="2.4" stroke-linecap="round"/>'),
 lamp:svg('<path d="M15 12h2v17h-2z" fill="#3b3f4a"/><path d="M10 29h12" stroke="#3b3f4a" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="9" r="6.5" fill="#ffe14d" stroke="#d99a1e" stroke-width="2"/><path d="M5 4l3 2M27 4l-3 2M16 0v2" stroke="#ffb000" stroke-width="2" stroke-linecap="round"/>'),
 brush:svg('<rect x="4" y="5" width="20" height="9" rx="4" fill="#ff4f86" stroke="#22304a" stroke-width="2"/><path d="M24 9h3v8H15v4" fill="none" stroke="#22304a" stroke-width="2.4"/><rect x="12.5" y="21" width="5" height="9" rx="2" fill="#ffcf3a" stroke="#22304a" stroke-width="2"/><circle cx="9" cy="9.5" r="1.6" fill="#fff"/><circle cx="15" cy="8" r="1.4" fill="#fff"/><circle cx="19" cy="11" r="1.4" fill="#fff"/>'),
 up:svg('<circle cx="16" cy="16" r="13" fill="#5fdc8f" stroke="#22304a" stroke-width="2"/><path d="M16 23V10M10 15l6-6 6 6" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'),
 width:svg('<rect x="3" y="7" width="26" height="10" rx="5" fill="#4fc3ff" stroke="#22304a" stroke-width="2"/><path d="M16 17v6h-3v7" fill="none" stroke="#22304a" stroke-width="2.4"/><path d="M5 26h-3m3 0 2-2m-2 2 2 2M27 26h3m-3 0-2-2m2 2-2 2" stroke="#ff4f86" stroke-width="2" stroke-linecap="round"/>'),
 tank:svg('<path d="M5 9h22l-2.6 18a2 2 0 0 1-2 1.7H9.6a2 2 0 0 1-2-1.7z" fill="#fff" stroke="#22304a" stroke-width="2"/><path d="M6 13h20l-1.6 12H7.6z" fill="#ff4f86"/><ellipse cx="16" cy="9" rx="11" ry="2.6" fill="#ffcf3a" stroke="#22304a" stroke-width="2"/><path d="M13 19h6M16 16v6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'),
 speed:svg('<path d="M8 12c0-3 4-4 6-2l5 6c4 0 9 1 9 5v3H6z" fill="#ffcf3a" stroke="#22304a" stroke-width="2" stroke-linejoin="round"/><path d="M6 24h22" stroke="#22304a" stroke-width="3"/><path d="M1 11h5M1 16h4M2 21h3" stroke="#4fc3ff" stroke-width="2.4" stroke-linecap="round"/><path d="M13 5c5-3 9 0 10 4-3-1-6-1-9 1z" fill="#fff" stroke="#22304a" stroke-width="1.6"/>'),
 magnet:svg('<path d="M7 5h6v11a3 3 0 0 0 6 0V5h6v11a9 9 0 0 1-18 0z" fill="#ff4f6d" stroke="#22304a" stroke-width="2"/><path d="M7 5h6v5H7zM19 5h6v5h-6z" fill="#dfe6ee" stroke="#22304a" stroke-width="2"/><path d="M3 28l3-3M29 28l-3-3M16 31v-3" stroke="#ffcf3a" stroke-width="2.2" stroke-linecap="round"/>'),
 combo:svg('<path d="M18 2 6 18h8l-2 12 12-17h-8z" fill="#ffcf3a" stroke="#22304a" stroke-width="2" stroke-linejoin="round"/>'),
 can:svg('<rect x="8" y="8" width="16" height="20" rx="3" fill="#fff" stroke="#22304a" stroke-width="2"/><rect x="8" y="14" width="16" height="7" fill="#4fc3ff"/><rect x="6.5" y="6" width="19" height="4" rx="2" fill="#4fc3ff" stroke="#22304a" stroke-width="2"/>'),
 helper:svg('<rect x="2" y="20" width="14" height="6" rx="3" fill="#4fc3ff" stroke="#22304a" stroke-width="1.8"/><ellipse cx="22" cy="20" rx="8" ry="8" fill="#ffd93d" stroke="#22304a" stroke-width="1.8"/><circle cx="22" cy="10" r="5.5" fill="#ffd93d" stroke="#22304a" stroke-width="1.8"/><path d="M16 10l-4 1.5 4 1.5z" fill="#ff8a3d"/><circle cx="20.5" cy="9" r="1.1" fill="#22304a"/><path d="M16 20h-5" stroke="#22304a" stroke-width="1.8"/>'),
 pump:svg('<rect x="9" y="9" width="14" height="19" rx="3" fill="#fff" stroke="#22304a" stroke-width="2"/><rect x="9" y="17" width="14" height="9" fill="#ff4f86"/><rect x="13" y="3" width="6" height="7" fill="#ffcf3a" stroke="#22304a" stroke-width="2"/><path d="M8 5h16" stroke="#e5484d" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="12" r="2" fill="#7dffcf"/><circle cx="28" cy="7" r="1.4" fill="#7dffcf"/>'),
 house:svg('<path d="M4 15 16 5l12 10v14H4z" fill="#ff9ac0" stroke="#22304a" stroke-width="2" stroke-linejoin="round"/><rect x="13" y="19" width="6" height="10" fill="#ffcf3a" stroke="#22304a" stroke-width="2"/>')
};
function icons(root=document){for(const e of root.querySelectorAll('.ico[data-i]'))e.style.backgroundImage=ICON[e.dataset.i]}
const ico=k=>'<i class="ico" style="background-image:'+ICON[k].replace(/"/g,"'")+'"></i>';

function run(){
 const meta=loadMeta();setSeason(meta.season||0); // the season decides where its props stand before the save is read
 const canvas=$('world'),frame=$('frame'),view=makeView(canvas);let world=loadWorld();view.setSeason(seasonOf(meta.season||0).kind);
 icons();
 let s=fresh(meta,world,Date.now()%100000,true),mode='title',back='title';
 let muted=read(MUTE)==='1',audio=makeAudio(muted),pointer=null,anchor=null,keys=new Set(),pinch=null,pointers=new Map();
 let justLit={r:-1,until:0},stamp=0,now=0,unfocused=false,lastMap=-1,lastHud=-1,overAt=0,lastCells=0,saveAt=0,townK=0,prevOpen=s.open,lastTip=-9;
 const save=()=>write(KEY,JSON.stringify(meta)),saveWorld=()=>write(WKEY,JSON.stringify(encodeWorld(world)));
 // ---------- minimap: one pixel per cell ----------
 const base=document.createElement('canvas');base.width=GW;base.height=GH;const bctx=base.getContext('2d');
 const mini=$('mini'),mctx=mini.getContext('2d');
 const colOf=(c,v)=>{const r=regions[cellRegion[c]];const id=PATTERNS[v-1].id;if(id==='star')return '#2a2f7a';if(id==='rainbow')return ['#ff5a6e','#ffd93d','#6bd968','#4cc9f0','#7b6cff'][Math.floor(((c%GW)+(c/GW|0))/12)%5];return r.color};
 function paintCell(c){const v=world.cells[c],r=cellRegion[c];if(r<0)return;bctx.fillStyle=v?colOf(c,v):(regions[r].d<s.open?'#c3c8cd':'#5b6470');bctx.fillRect(c%GW,(c/GW)|0,1,1)}
 function fullMap(){bctx.clearRect(0,0,GW,GH);for(let c=0;c<GW*GH;c++)if(cellRegion[c]>=0)paintCell(c)}
 function drawMap(){
  const W=mini.width,H=mini.height,mw=84,mh=mw*H/W;let cz=Math.max(-192+mh/2,Math.min(4-mh/2,s.z-4));
  mctx.fillStyle='#7dbd84';mctx.fillRect(0,0,W,H);
  const sx=(-mw/2-X0)/CELL,sy=(cz-mh/2-ZN)/CELL;mctx.imageSmoothingEnabled=false;
  mctx.drawImage(base,sx,sy,mw/CELL,mh/CELL,0,0,W,H);
  const px=x=>(x+mw/2)/mw*W,pz=z=>(z-(cz-mh/2))/mh*H;
  for(let d=0;d<s.open;d++){const st=stations[d];if(s.used[d])continue;const x=px(st.x),y=pz(st.z),r=8+Math.sin(now*5)*1.5;mctx.fillStyle='#ffffff';mctx.beginPath();mctx.arc(x,y,r+2,0,7);mctx.fill();mctx.fillStyle='#2fd39a';mctx.beginPath();mctx.arc(x,y,r,0,7);mctx.fill();mctx.fillStyle='#ffffff';mctx.fillRect(x-4.5,y-1.5,9,3);mctx.fillRect(x-1.5,y-4.5,3,9)}
  for(const c of s.cans)if(c.alive){mctx.fillStyle='#22304a';mctx.fillRect(px(c.x)-3.5,pz(c.z)-3.5,7,7);mctx.fillStyle='#ffe14d';mctx.fillRect(px(c.x)-2.5,pz(c.z)-2.5,5,5)}
  for(const t of s.trucks){mctx.fillStyle='#2a96d6';mctx.beginPath();mctx.arc(px(t.x),pz(t.z),5,0,7);mctx.fill()}
  // The last few unlit streets blink so you can find them.
  if(totalDone(world)>=36&&Math.sin(now*6)>-.2){mctx.strokeStyle='#ffe14d';mctx.lineWidth=3;for(const r of scoring)if(!world.done[r.id]&&r.d<s.open)mctx.strokeRect(px(r.x0),pz(r.z0),(r.x1-r.x0)/mw*W,(r.z1-r.z0)/mh*H)}
  // locked districts: a lock line
  if(s.open<3){const zl=-DZ*s.open;const y=pz(zl);if(y>0){mctx.fillStyle='#22304acc';mctx.fillRect(0,0,W,Math.min(H,y))}}
  mctx.save();mctx.translate(px(s.x),pz(s.z));mctx.rotate(s.heading);mctx.fillStyle='#ffffff';mctx.strokeStyle='#22304a';mctx.lineWidth=2.5;mctx.beginPath();mctx.moveTo(0,-10);mctx.lineTo(7,7);mctx.lineTo(0,3);mctx.lineTo(-7,7);mctx.closePath();mctx.stroke();mctx.fill();mctx.restore();
 }
 // ---------- HUD ----------
 function updateSound(){const z=muted?'<path d="m15 8 5 6m0-6-5 6"/>':'<path d="M15 8q3 3 0 6m3-9q5 6 0 12"/>';$('mute').innerHTML='<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M3 8h4l5-4v14l-5-4H3z"/>'+z+'</svg>';$('mute').setAttribute('aria-pressed',String(muted))}
 function affordable(){return upgrades.some(u=>(meta.gear[u.id]||0)<capOf(meta,u.id)&&u.cost[meta.gear[u.id]||0]<=meta.coins)||PATTERNS.some(p=>p.price&&!meta.owned.includes(p.id)&&p.price<=meta.coins)}
 function rankCard(el,total,from){
  const lv=rankOf(total),lo=rankNeed(lv),hi=rankNeed(lv+1),nextD=DISTRICTS.find(D=>D.lv>lv);
  const se=seasonOf(meta.season||0);
  el.innerHTML='<b>Lv'+lv+'</b><span>'+rankTitle(lv)+(nextD?'<small>Lv'+nextD.lv+' 开'+nextD.name+'</small>':'<small class="sea k'+se.kind+'">'+SEASONS[se.kind].name+(se.year>1?' · 第'+se.year+'年':'')+' '+totalDone(world)+'/48</small>')+'</span><i><em></em></i>';
  const bar=el.querySelector('em');
  if(from!==undefined){const k0=rankOf(from)<lv?0:(from-lo)/(hi-lo);bar.style.transition='none';bar.style.width=(100*k0)+'%';void bar.offsetWidth;bar.style.transition=''}
  requestAnimationFrame(()=>requestAnimationFrame(()=>bar.style.width=(100*(total-lo)/(hi-lo))+'%'));
 }
 function showTitle(){
  mode='title';view.setMode('title');frame.classList.add('inmenu');$('title').hidden=false;$('result').hidden=true;
  rankCard($('rankTitle'),meta.total||0);$('walletTitle').textContent=meta.coins;$('upOpen').classList.toggle('dot',affordable());seasonButton($('seasonTitle'));
 }
 function newRun(){
  const open=openOf(meta.total);s=fresh(meta,world,(Date.now()+meta.runs*7919)%100000,true);view.snap();
  if(open!==prevOpen){fullMap();prevOpen=open}
  hud();
 }
 function begin(){
  if(mode==='run')return;
  if(mode==='result')newRun();
  mode='run';view.setMode('play');frame.classList.remove('inmenu');$('title').hidden=true;$('result').hidden=true;audio.unlock();
  if(meta.runs<2){$('hint').hidden=false;setTimeout(()=>$('hint').hidden=true,5000)}
  // First run of a new season: one short line about what's different.
  const k=seasonOf(meta.season||0).kind;if((meta.season||0)>0&&seenOnce('season'+meta.season))setTimeout(()=>tip(['春天来啦，再刷一遍！','夏天：两辆洒水车！','秋天：风会吹来落叶','冬天：路面结冰，有点滑'][k],canvas.clientWidth/2,canvas.clientHeight*.42),1600);
 }
 // ---------- seasons ----------
 function seasonButton(el){const on=allDone(world);el.hidden=!on;if(on){const n=seasonOf((meta.season||0)+1);el.innerHTML='<b>'+SEASONS[n.kind].next+'</b><small>+'+SEASON_BONUS+'</small>'}}
 function doSeason(){
  const before=seasonOf(meta.season||0),res=nextSeason(meta);world=res.world;save();saveWorld();
  const k=seasonOf(meta.season).kind;view.setSeason(k);view.loadWorld(world);s=fresh(meta,world,(Date.now()+meta.runs)%100000,true);view.snap();fullMap();
  audio.unlock();audio.event({type:'unlock'});showTitle();
  center(SEASONS[k].name+'天来啦！','gold');view.fx.burst(s.x,4,s.z,120,6,10);
  if(res.gift){const p=PATTERNS.find(p=>p.id===res.gift);setTimeout(()=>{float(p.name+' 花纹到手！','tip',canvas.clientWidth/2,canvas.clientHeight*.2)},900)}
 }
 $('seasonTitle').onclick=doSeason;$('seasonResult').onclick=()=>{$('result').hidden=true;doSeason()};
 function finishRun(){
  const finished=s,before=meta.total||0;
  const res=bank(meta,finished);
  save();saveWorld();
  overAt=performance.now();resetInput();center('没漆啦','gold');
  setTimeout(()=>{if(s===finished)showResult(before,res)},1400);
 }
 function showResult(before,res){
  mode='result';resetInput();
  $('final').textContent=res.area+' ㎡';
  $('earned').innerHTML=ico('coin')+'+'+res.earned;
  $('newbest').hidden=!res.record||res.area===0;
  $('chips').innerHTML=[['lamp',s.streets+s.restyles],['combo','×'+(1+.2*s.maxCombo).toFixed(1)],['can',s.cansGot]].map(([i,v])=>'<span class="chip">'+ico(i)+v+'</span>').join('');
  const un=[];
  for(const id of res.unlocked){const p=PATTERNS.find(p=>p.id===id);un.push('<div data-sw="'+id+'"></div>')}
  if(res.opened>0)un.push('<div>'+ico('house')+DISTRICTS[res.opened].name+' 开放！</div>');
  $('unlocks').innerHTML=un.join('');
  for(const d of $('unlocks').querySelectorAll('[data-sw]')){const id=d.dataset.sw;d.append(swatch(id,'#ff6b8b',44));d.append(PATTERNS.find(p=>p.id===id).name+' 解锁！')}
  const rr=$('rankResult');rr.classList.remove('up');rankCard(rr,meta.total,before);
  if(res.after>res.before)setTimeout(()=>{rr.classList.add('up');audio.event({type:'rankup'})},900);
  if(res.opened>0||res.unlocked.length)setTimeout(()=>audio.event({type:'unlock'}),1500);
  $('walletResult').textContent=meta.coins;$('upResult').classList.toggle('dot',affordable());seasonButton($('seasonResult'));
  $('result').hidden=false;audio.event({type:'result'});
 }
 $('again').onclick=()=>begin();$('start').onclick=()=>{begin();tip('拖动方向！',canvas.clientWidth/2,canvas.clientHeight*.62)};
 // ---------- upgrades ----------
 const upDlg=$('upgrades');
 function showParts(){
  $('funds').innerHTML=ico('coin')+meta.coins;$('parts').replaceChildren();
  for(const u of upgrades){
   // Tiers open season by season (春 5 · 夏 7 · 秋 9 · 冬 10); the two tools arrive in 夏 / 秋.
   const lv=meta.gear[u.id]||0,max=u.cost.length,cap=capOf(meta,u.id),price=lv<cap?u.cost[lv]:undefined,b=document.createElement('button');
   const waitK=lv>=max?-1:u.from!=null?u.from:[5,7,9].indexOf(cap)+1,locked=lv<max&&lv>=cap;
   b.className='part'+(cap===0?' later':'');b.disabled=price===undefined||price>meta.coins;
   const fx=u.fx?(lv>=max?u.fx[max]:u.fx[lv+1]):(lv>=max?u.val[max]+u.unit:u.val[lv]+' → '+u.val[lv+1]+u.unit);
   const pips=Array.from({length:max},(_,k)=>'<i class="'+(k<lv?'on':k>=cap?'lock':'')+'"></i>').join('');
   b.innerHTML=ico(u.id)+'<span><b>'+u.name+'</b><small>'+fx+'</small><span class="lv'+(max>5?' ten':'')+'">'+pips+'</span></span><strong'+(locked?' class="lock"':'')+'>'+(lv>=max?'MAX':locked?SEASONS[waitK].name+'季开':ico('coin')+price)+'</strong>';
   b.onclick=()=>{if(buyUpgrade(meta,u.id)){save();audio.event({type:'buy'});if(mode!=='run')s=fresh(meta,world,s.seed,true);showParts()}};$('parts').append(b)}
 }
 function openUp(){if(upDlg.open)return;resetInput();audio.unlock();showParts();upDlg.showModal()}
 $('upOpen').onclick=openUp;$('upResult').onclick=openUp;
 upDlg.querySelector('.close').onclick=()=>upDlg.close();upDlg.querySelector('.back').onclick=()=>{upDlg.close();begin()};
 upDlg.addEventListener('close',()=>{stamp=0;if(mode==='title')showTitle();else{$('walletResult').textContent=meta.coins;$('upResult').classList.toggle('dot',affordable())}});
 // ---------- patterns ----------
 const ward=$('wardrobe');
 function showWard(){
  $('wfunds').innerHTML=ico('coin')+meta.coins;$('items').replaceChildren();
  const color=s.region>=0?regions[s.region].color:'#ff6b8b';
  PATTERNS.forEach((p,i)=>{
   const own=meta.owned.includes(p.id),on=s.pat===i,b=document.createElement('button');b.className='item'+(on?' on':'');
   const price=own?'<small class="own">'+(meta.pattern===p.id?'✓':'换上')+'</small>':p.season!=null?'<small class="lock">'+SEASONS[p.season].name+'季</small>':p.price==null?'<small class="lock">Lv'+p.lv+'</small>':on&&meta.coins>=p.price?'<small class="buy">买 '+p.price+'</small>':'<small>'+ico('coin')+p.price+'</small>';
   b.append(swatch(p.id,color,92));b.insertAdjacentHTML('beforeend','<b>'+p.name+'</b>'+price);
   b.onclick=()=>{
    audio.unlock();
    if(own){meta.pattern=p.id;s.pat=i;save();audio.event({type:'pick'})}
    else if(on&&p.price!=null&&meta.coins>=p.price){buyPattern(meta,p.id);s.pat=i;save();audio.event({type:'buy'});view.fx.burst(s.x,1.5,s.z+1.4,50,2.5,6)}
    else{s.pat=i;audio.event({type:'pick'})}
    showWard();
   };
   $('items').append(b);
  });
 }
 function openWard(){
  if(!ward.hidden)return;resetInput();audio.unlock();back=mode;mode='wardrobe';view.setMode('wardrobe');frame.classList.add('inmenu');
  $('title').hidden=true;$('result').hidden=true;ward.hidden=false;if(back==='result'){s=fresh(meta,world,s.seed,true);view.snap()}showWard();
 }
 function closeWard(){
  ward.hidden=true;s.pat=patIndex(meta.pattern);
  if(back==='result'){mode='result';view.setMode('play');frame.classList.remove('inmenu');$('result').hidden=false;$('walletResult').textContent=meta.coins;$('upResult').classList.toggle('dot',affordable())}else showTitle();
  view.snap();
 }
 $('wardOpen').onclick=openWard;$('wardResult').onclick=openWard;ward.querySelector('.close').onclick=closeWard;
 // ---------- input: drag anywhere = a floating stick; let go and the roller keeps rolling ----------
 function resetInput(){pointer=null;anchor=null;keys.clear();pointers.clear();pinch=null;$('stick').hidden=true}
 const stick=$('stick'),knob=stick.firstElementChild;
 canvas.addEventListener('pointerdown',e=>{
  if(upDlg.open||mode==='wardrobe'||mode==='result'||e.button>0)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);pointer=null;stick.hidden=true;return}
  if(pointer!==null&&!e.isPrimary)return; // a new primary touch replaces a lost one
  if(mode==='title')begin();
  const r=frame.getBoundingClientRect();pointer=e.pointerId;anchor={x:e.clientX,y:e.clientY,ox:r.left,oy:r.top};
  stick.hidden=false;stick.style.left=(e.clientX-r.left)+'px';stick.style.top=(e.clientY-r.top)+'px';knob.style.transform='';
  try{canvas.setPointerCapture(e.pointerId)}catch{}e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);view.zoomBy(pinch/d);pinch=d;return}
  if(pointer!==e.pointerId||!anchor)return;
  let dx=e.clientX-anchor.x,dy=e.clientY-anchor.y;const L=Math.hypot(dx,dy),R=44;
  if(L>R){anchor.x=e.clientX-dx/L*R;anchor.y=e.clientY-dy/L*R;dx=dx/L*R;dy=dy/L*R;stick.style.left=(anchor.x-anchor.ox)+'px';stick.style.top=(anchor.y-anchor.oy)+'px'}
  knob.style.transform='translate('+dx+'px,'+dy+'px)';
  if(L>9&&mode==='run')queued=Math.atan2(dx,-dy);
 });
 for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>{pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;if(e.pointerId===pointer){pointer=null;anchor=null;stick.hidden=true}});
 canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoomBy(e.deltaY>0?1.08:1/1.08)},{passive:false});
 let queued=null;
 window.addEventListener('keydown',e=>{
  if(upDlg.open||mode==='wardrobe'||e.target.closest?.('button'))return;
  const k=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS'];
  if(k.includes(e.code)){e.preventDefault();keys.add(e.code);if(mode==='title')begin()}
  if(e.code==='Space'||e.code==='Enter'){if(mode==='result'&&performance.now()-overAt>2500){e.preventDefault();begin()}else if(mode==='title'){e.preventDefault();begin()}}
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 function input(){
  const x=(keys.has('ArrowRight')||keys.has('KeyD'))-(keys.has('ArrowLeft')||keys.has('KeyA')),y=(keys.has('ArrowDown')||keys.has('KeyS'))-(keys.has('ArrowUp')||keys.has('KeyW'));
  let dir=null;if(x||y)dir=Math.atan2(x,-y);else if(queued!==null)dir=queued;
  if(pointer===null)queued=null;
  return {dir};
 }
 $('mute').onclick=()=>{muted=audio.toggle();write(MUTE,muted?'1':'0');updateSound();$('mute').blur()};
 // ---------- floaters ----------
 function float(text,cls,x,y){const d=document.createElement('div');d.className='fl '+cls;d.textContent=text;d.style.left=x+'px';d.style.top=y+'px';$('floaters').append(d);setTimeout(()=>d.remove(),cls.includes('tip')?2700:1600)}
 function floatAt(text,cls,x,y,z,dy=0){const p=view.project(x,y,z);if(p.on)float(text,cls,Math.max(40,Math.min(canvas.clientWidth-40,p.x)),p.y+dy);else float(text,cls,canvas.clientWidth/2,canvas.clientHeight*.4+dy)}
 function tip(text,x,y){if(now-lastTip<2.5)return;lastTip=now;float(text,'tip',x,y)}
 const center=(t,c)=>float(t,'huge '+c,canvas.clientWidth/2,canvas.clientHeight*.3);
 const pop=id=>{const e=$(id);e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')};
 function seenOnce(k){if(meta.seen[k])return false;meta.seen[k]=1;save();return true}
 function hud(){
  const k=Math.max(0,s.paint/s.max);$('paint').style.width=(100*k)+'%';
  frame.classList.toggle('low',mode==='run'&&s.started&&!s.over&&k<.25);
  $('coinText').textContent=Math.floor(s.coins);$('litText').textContent=totalDone(world)+'/48';
  // Progress of the street under the roller.
  const pr=$('progress'),r=s.region>=0?regions[s.region]:null;
  // Same rule as lighting a street: any paint counts towards the 90%; once lit it shows a tick,
  // and on a lit street in a different pattern it counts the restyle in your current pattern.
  if(mode==='run'&&s.started&&!s.over&&r&&r.kind!=='link'){
   const lit=world.done[r.id],same=lit&&world.style[r.id]===s.pat,flash=justLit.r===r.id&&now<justLit.until;
   const f=flash||same?1:Math.min(1,(lit?world.per[r.id*NP+s.pat]:world.painted[r.id])/(THRESH*r.total));
   const p=view.project(s.x-Math.sin(s.heading)*1.9,2.4,s.z+Math.cos(s.heading)*1.9);pr.hidden=!p.on;pr.style.left=p.x+'px';pr.style.top=(p.y-26)+'px';
   $('progText').textContent=f>=1?'✓':Math.min(99,Math.floor(f*100))+'%';
   const ring=$('progRing');ring.style.strokeDashoffset=String(113.1*(1-f));ring.style.stroke=f>=1?'#2fd39a':lit?'#ff4f86':r.color;
   pr.classList.toggle('hot',f>.85&&f<1);pr.classList.toggle('full',f>=1);pr.classList.toggle('pulse',flash);
   // first time the bucket runs half empty: point out the plaza paint shop
   if(s.paint/s.max<.55&&s.used.some((u,d)=>!u&&d<s.open)&&seenOnce('shop'))tip('广场大漆桶能补漆！',canvas.clientWidth/2,canvas.clientHeight*.26);
  }else pr.hidden=true;
 }
 function events(){
  for(const e of s.events.splice(0)){audio.event(e);
   switch(e.type){
    case 'street':{justLit={r:e.r,until:now+1.6};const R=regions[e.r];view.regionAlive(e.r,false,s.x,s.z,!e.first);view.fx.burst(R.cx,3,R.cz,e.first?70:36,4,8,undefined,{jx:R.x1-R.x0,jz:R.z1-R.z0});view.fx.ring(s.x,s.z,12,R.color,.7);view.shake(.25);
     floatAt('+'+e.bonus,'huge gold',s.x,2.8,s.z,-30);pop('coins');pop('lit');if(e.first&&seenOnce('street'))setTimeout(()=>tip('整条街亮啦！',canvas.clientWidth/2,canvas.clientHeight*.24),300);break}
    case 'district':{center(DISTRICTS[e.d].name+' 全彩！','gold');view.party(e.d);view.fx.burst(s.x,4,s.z,140,6,11);view.shake(.5);pop('bucket');break}
    case 'can':floatAt('+'+e.v,'mint',s.x,2.6,s.z,-10);view.fx.ring(s.x,s.z,3,'#7dffcf',.4);pop('bucket');break;
    case 'station':floatAt('+'+e.v,'huge mint',e.x,3,e.z);center('补漆！','mint');view.fx.burst(e.x,2.5,e.z,40,2.5,7,['#7dffcf','#ffffff','#ff4f86']);pop('bucket');break;
    case 'combo':floatAt('×'+(1+.2*e.lv).toFixed(1),'huge pink',s.x,3.4,s.z,-40);view.fx.ring(s.x,s.z,5,'#ff9ac9',.45);break;
    case 'bump':view.shake(.2);view.fx.burst(s.x+Math.sin(s.heading)*.8,.6,s.z-Math.cos(s.heading)*.8,8,1.5,3,['#ffffff','#c3c8cd']);break;
    case 'low':if(seenOnce('low'))tip('快没漆了，去捡漆罐！',canvas.clientWidth/2,canvas.clientHeight*.25);break;
    case 'gust':{const leaf=e.kind==='leaf';view.fx.burst(e.x,2.2,e.z,leaf?26:30,1.8,1.5,leaf?['#f28c28','#e8574a','#f2c94c']:['#ffffff','#eef4fb'],{g:2.5,life:2.6,jx:2.4,jz:2.4,size:leaf?.9:.6});if(seenOnce('gust'+e.kind))setTimeout(()=>floatAt(leaf?'落叶盖住了，再刷！':'下雪盖住了，再刷！','tip',e.x,2,e.z),300);break}
    case 'spray':if(e.near&&seenOnce('truck'))setTimeout(()=>floatAt('洒水车冲掉啦，快补！','tip',e.x,3,e.z),400);break;
    case 'over':finishRun();break;
   }
  }
 }
 // ---------- loop ----------
 // Only a hidden page pauses. Losing focus (a click on the host page, a screenshot tool) just
 // lets go of the stick: pausing on blur froze games for good when focus never came back.
 function background(){unfocused=true;resetInput();stamp=0;audio.pause(true);if(mode==='run')saveWorld()}
 function foreground(){unfocused=false;stamp=0;audio.pause(false)}
 window.addEventListener('blur',()=>{pointer=null;anchor=null;keys.clear();$('stick').hidden=true});
 document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
 for(const t of ['pointerdown','keydown'])window.addEventListener(t,()=>{if(unfocused&&!document.hidden)foreground()},true);
 function frameStep(dt){
  now+=dt;
  const before=s.newCells+s.reCells;
  advance(s,dt,mode==='run'?input():{});
  const fresh_=s.newCells+s.reCells>before;
  if(s.changed.length){for(const c of s.changed)paintCell(c);s.changed.length=0}
  events();
  if(now-saveAt>.5){saveAt=now;let p=0,t=0;for(const r of scoring){p+=world.painted[r.id];t+=r.total}townK=p/t}
  s.townK=townK;
  const b=audio.beat();const beat=b??now*112/60;
  view.draw(s,dt,now,beat);
  if(now-lastMap>.12){drawMap();lastMap=now}
  if(now-lastHud>.05){hud();lastHud=now}
  audio.tick({layer:layerOf(totalDone(world)),season:seasonOf(meta.season||0).kind,voice:districtOf(s.z),paintK:s.paint/s.max,moving:mode==='run'&&s.started&&!s.over?s.moving:0,fresh:fresh_},mode==='run'&&s.started&&!s.over);
 }
 let crashes=0;
 function loop(ms){
  requestAnimationFrame(loop); // schedule first: one bad frame must not stop the game
  const dt=stamp?Math.min((ms-stamp)/1000,.1):0;stamp=ms;
  if(unfocused&&!document.hidden)foreground();
  if(document.hidden||upDlg.open)return;
  try{frameStep(dt)}catch(err){if(crashes++<5)console.error(err)}
 }
 if(dev)window.__pt={get s(){return s},meta,get world(){return world},save,
  end(){s.paint=.01},give(n){meta.coins+=n;meta.total+=n;save();if(mode!=='run')s=fresh(meta,world,s.seed,true);showTitle()},
  reset(){Object.assign(meta,freshMeta(),{seen:{}});world=freshWorld();save();saveWorld();s=fresh(meta,world,1,true);view.loadWorld(world);fullMap();view.snap();showTitle()},
  // Paint a fraction of every open street (for screenshots).
  paintAll(frac=1,pat=0){for(let c=0;c<GW*GH;c++){const r=cellRegion[c];if(r<0||regions[r].d>=s.open)continue;if(((c*2654435761)>>>0)/4294967296<frac)world.cells[c]=pat+1}
   const w=decodeWorld(encodeWorld(world));world.painted=w.painted;world.per=w.per;
   for(const r of scoring)if(r.d<s.open&&world.painted[r.id]>=.9*r.total){world.done[r.id]=1;world.style[r.id]=pat}
   s.world=world;view.loadWorld(world);fullMap();saveWorld()},
  // Fast-forward with the test robot, then render one frame (works while the pane is hidden).
  async play(sec,until){const {makePilot,skills}=await import('../tests/bot.mjs');begin();const pilot=makePilot(skills.ok);let r=7;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;let inp={},hold=0;
   for(let t=0;t<sec&&mode==='run'&&!s.over;t+=1/30){if(hold<=0){inp=pilot(s,.14,rnd);hold=.14}hold-=1/30;advance(s,1/30,inp);now+=1/30;if(s.changed.length){for(const c of s.changed)paintCell(c);s.changed.length=0}const hit=until&&s.events.some(e=>e.type===until);events();view.ingest(s);if(hit)break}
   view.snap();view.draw(s,1/60,now,now*2);hud();drawMap();return {time:+s.time.toFixed(1),paint:Math.round(s.paint),coins:Math.round(s.coins),streets:s.streets,area:Math.round(s.newCells*CELL*CELL)}},
  frame(dt=1/60){frameStep(dt)},open:()=>openWard(),up:()=>openUp(),view,
  // Light every street of the season (paints the open districts, banks nothing) and/or move on.
  finishSeason(){meta.total=Math.max(meta.total,rankNeed(5));save();s=fresh(meta,world,s.seed,true);this.paintAll(1,patIndex(meta.pattern));for(const r of scoring)world.done[r.id]=1;saveWorld();showTitle()},
  nextSeason(){doSeason()}};
 canvas.tabIndex=-1;updateSound();view.loadWorld(world);fullMap();showTitle();hud();view.draw(s,0,0,0);drawMap();requestAnimationFrame(loop);
}
try{run()}catch(err){console.error(err);$('error').hidden=false;$('error').textContent='3D 场景未能启动，请使用支持 WebGL 2 的浏览器并开启硬件加速后刷新。'}
