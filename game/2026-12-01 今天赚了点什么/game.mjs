import {GOODS,SHOP_IDS,goodsOf,itemBy,validSettings,emptyBook,clockIn,clockOut,canClockIn,updatePay,ledger,redeem,shiftPurchases,waitText,price} from './rules.mjs';
import {streetAudio,AMBIENCES,TRACKS} from './sounds.mjs';
import {makeWorld} from './scene.mjs';
import {workshop} from './workshop.mjs';
import {MOVE_KEYS,SHOPS} from './stroll.mjs';
import {LOOK_OPTIONS,DEFAULT_LOOK} from './art.mjs';
const $=s=>document.getElementById(s),key='wish-street-book-v1', audio=streetAudio();
const paths={
 star:'<path d="m12 2 3.1 5.8 6.4 1-4.7 4.7 1 6.6-5.8-3-5.8 3 1-6.6L2.5 8.8l6.4-1Z" fill="#ffcf50" stroke="#513665"/><path d="m8 9.1 2-.35 1.5-2.5" stroke="#fff6c3"/>',
 play:'<path d="M6 3.5 20 12 6 20.5Z" fill="currentColor" stroke="none"/>',
 sliders:'<path d="M4 7h5m5 0h6M4 16h9m5 0h2"/><circle cx="11" cy="7" r="2.6"/><circle cx="15" cy="16" r="2.6"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 6.7V12l3.4 2"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8c2.5 2 2.5 6 0 8m2.8-10.8c4.5 3.7 4.5 9.9 0 13.6"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 5 6m0-6-5 6"/>',
 shelf:'<path d="M3 14.5h18v4H3zM5 19v2m14-2v2"/><path d="M6 13V7h5v6m2 0V4h5v9"/>',
 shop:'<path d="M3 10l2-6h14l2 6M4 12v8h16v-8M3 10c0 3 4 3 4 0 0 3 5 3 5 0 0 3 5 3 5 0 0 3 4 3 4 0M8 20v-5h4v5"/>',
 x:'<path d="m6 6 12 12M18 6 6 18"/>',
 gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9"/><circle cx="12" cy="12" r="6.6"/>',
 headphones:'<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.6" fill="currentColor"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6" fill="currentColor"/>'
};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">'+paths[n]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon)});
const LOOK_KEY='wish-street-look-v1';
let look=(()=>{try{const v=JSON.parse(localStorage.getItem(LOOK_KEY));if(v&&typeof v==='object')return {...DEFAULT_LOOK,...v}}catch{}return null})();
let lookOpen=!look;look=look||{...DEFAULT_LOOK};
let book=emptyBook(),memoryOnly=false,world=null,studio=null,studioTried=false,sheet='',itemId=null,prevFocus=null,toastJob=0,formOpen=false;
function read(){if(!memoryOnly){try{const v=JSON.parse(localStorage.getItem(key));if(v?.version===1)return v}catch{}}return book}
book=read();
const total=c=>(c/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const note=(str)=>{clearTimeout(toastJob);$('toast').textContent=str;$('toast').hidden=false;toastJob=setTimeout(()=>{$('toast').hidden=true},2700)};
function atomic(fn){const write=()=>{book=read();const ok=fn(book);if(ok){try{localStorage.setItem(key,JSON.stringify(book));memoryOnly=false}catch{memoryOnly=true;note('此浏览器仅能保留本次进度')}world?.collection(book.counts)}paint();return ok};
 return navigator.locks?navigator.locks.request(key,write):Promise.resolve(write())}
const MODE_KEY='wish-street-mode-v1';let workMode=(()=>{try{return localStorage.getItem(MODE_KEY)||'office'}catch{return 'office'}})();
const setMode=m=>{workMode=m;try{localStorage.setItem(MODE_KEY,m)}catch{}};
const DAY_KEY='wish-street-day-v1',params=new URLSearchParams(location.search);
function dayNote(){const id=book.shift?.start??0;let d=null;try{d=JSON.parse(localStorage.getItem(DAY_KEY))}catch{}
 return d&&d.start===id?d:{start:id,slack:0,got:{},marks:[],wrapped:false}}
let day=dayNote();
const saveDay=()=>{try{localStorage.setItem(DAY_KEY,JSON.stringify(day))}catch{}};
const hm=ms=>{const m=Math.floor(ms/60000);if(m<1)return Math.floor(ms/1000)+' 秒';return m<60?m+' 分钟':Math.floor(m/60)+' 小时'+(m%60?' '+m%60+' 分':'')};
function soundIcon(){$('mute').innerHTML=icon(audio.muted?'mute':'sound');$('mute').setAttribute('aria-pressed',String(!audio.muted));$('mute').title=audio.muted?'打开声音':'静音'}
soundIcon();
function quietTap(){audio.start();audio.tap()}
$('mute').onclick=()=>{audio.toggle();soundIcon()};
let nearShop=null,padPointer=null;
function nearStore(shop){nearShop=shop;$('near-shop').hidden=!shop;
 if(shop){
  const list=goodsOf(shop.id),low='¥'+price(Math.min(...list.map(g=>g.cents)));
  $('near-price').textContent=shop.title;
  $('near-name').textContent=list.length+' 样好物 · '+low+' 起';
  $('near-shop').setAttribute('aria-label',shop.title+'，'+list.length+' 样好物')
 }}
function drawStick(x,z){const n=Math.max(1,Math.hypot(x,z));
 $('stick-knob').style.transform='translate('+x/n*16+'px,'+z/n*16+'px)'}
try{world=makeWorld($('world'),{onBell:()=>{audio.start();audio.bell()},onShop:id=>{quietTap();showShop(id)},
 onShelf:()=>{quietTap();openShelf()},onNear:nearStore,onSteer:drawStick,onRolling:()=>audio.roll(),look});world.collection(book.counts)}
catch(e){console.warn('街景渲染降级',e);$('fallback').hidden=false}
function nearby(){if(nearShop&&!sheet){quietTap();showShop(nearShop.id)}}
$('near-shop').onclick=nearby;
const pad=$('stick');
function aimPad(e){const r=pad.getBoundingClientRect();world?.steer((e.clientX-r.left-r.width/2)/(r.width*.43),(e.clientY-r.top-r.height/2)/(r.height*.43))}
function clearPad(e){if(e.pointerId!==padPointer)return;padPointer=null;world?.steer(0,0)}
pad.addEventListener('pointerdown',e=>{if(padPointer!==null||e.button!==0)return;e.preventDefault();padPointer=e.pointerId;pad.setPointerCapture(padPointer);audio.start();aimPad(e)});
pad.addEventListener('pointermove',e=>{if(e.pointerId===padPointer)aimPad(e)});
for(const event of ['pointercancel','pointerup','lostpointercapture'])pad.addEventListener(event,clearPad);
$('world').addEventListener('pointerdown',()=>audio.start());
function art(){if(!studioTried){studioTried=true;try{studio=workshop()}catch{}}return studio}
function focusLater(){requestAnimationFrame(()=>{if(sheet)$('close').focus({preventScroll:true})})}
function panel(name,title,html){
 if(!sheet)prevFocus=document.activeElement;
 studio?.close();world?.visibility(false);sheet=name;$('sheet-title').textContent=title;$('sheet-body').innerHTML=html;$('scrim').hidden=false;$('sheet').scrollTop=0;focusLater()
}
function closePanel(){if(!sheet)return;studio?.close();sheet='';itemId=null;$('scrim').hidden=true;world?.visibility(true);if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true});prevFocus=null}
$('close').onclick=()=>{quietTap();closePanel()};$('scrim').addEventListener('click',e=>{if(e.target===$('scrim'))closePanel()});
document.addEventListener('keydown',e=>{
 if(sheet){if(e.key==='Escape'){e.preventDefault();closePanel()}if(e.key==='Tab'){
 const controls=[...$('sheet').querySelectorAll('button:not([disabled]),input,select')],first=controls[0],last=controls.at(-1);
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
 return}
 if(e.target.closest('input,select,textarea')||!book.shift||formOpen||lookOpen||e.ctrlKey||e.altKey||e.metaKey)return;
 if(MOVE_KEYS.has(e.code)){e.preventDefault();if(!e.repeat)audio.start();world?.key(e.code,true);return}
 if(e.code==='KeyE'&&!e.repeat)nearby();
 if(e.code==='Space'&&!e.target.closest('button')&&!e.repeat){e.preventDefault();world?.cheer()}
});
document.addEventListener('keyup',e=>{if(MOVE_KEYS.has(e.code))world?.key(e.code,false)});
function thumb(g){const url=art()?.thumbs[g.id];return url?'<img class="thumb" alt="" style="--tint:'+g.color+'" src="'+url+'">':'<span class="thumb" style="--tint:'+g.color+'"></span>'}
const goodBtn=g=>'<button class="good '+(g.id===book.wish?'selected':'')+'" data-good="'+g.id+'">'+thumb(g)+'<strong>'+g.name+'</strong><small>¥'+price(g.cents)+'</small></button>';
function catalog(){
 panel('catalog','挑个小愿望',SHOP_IDS.map(id=>'<h3 class="shop-head">'+SHOPS.find(x=>x.id===id).title+'</h3><div class="catalog">'+goodsOf(id).map(goodBtn).join('')+'</div>').join(''));
 $('sheet-body').querySelectorAll('[data-good]').forEach(b=>b.onclick=()=>{quietTap();showProduct(b.dataset.good)})
}
// 到店：这家店的小菜单
function showShop(id){
 const shop=SHOPS.find(x=>x.id===id);if(!shop)return;
 panel('shop',shop.title,'<div class="catalog">'+goodsOf(id).map(goodBtn).join('')+'</div><div class="counter" id="shop-bal"></div>');
 $('sheet-body').querySelectorAll('[data-good]').forEach(b=>b.onclick=()=>{quietTap();showProduct(b.dataset.good)});paint();
}
function showProduct(id){
 const g=itemBy(id);itemId=id;
 const tour=world&&book.shift&&!formOpen&&(world.inOffice||nearShop?.id!==g.shop);
 panel('product',g.name,'<div id="stage" style="--tint:'+g.color+'"></div><div class="counter" id="product-info"></div><div class="sheet-actions"><button id="pick" class="primary"></button><button id="sample" class="secondary">试听 · '+g.sound+'</button></div>'+(tour?'<button class="visit" id="visit">骑去这家店 ↗</button>':''));
 if(tour)$('visit').onclick=()=>{
  quietTap();closePanel();
  if(workMode==='office'){setMode('street');paint()}
  world.go(g.shop);
 };
 art()?.start(id,$('stage'));
 const preview=()=>showAct(id,'preview');$('stage').onclick=preview;$('sample').onclick=preview;
 $('pick').onclick=async()=>{const l=ledger(book);if(book.shift&&l.balance>=g.cents){await buy(id);return}
 await atomic(b=>{b.wish=id;return true});quietTap();closePanel();note('愿望已选 · '+g.name)};
 paint();
}
function showAct(id,kind){
 const g=itemBy(id);itemId=id;
 panel('act',(kind==='preview'?'试听 · ':kind==='replay'?'再听一次 · ':'带回小桌 · ')+g.name,
 '<div id="stage" style="--tint:'+g.color+'"></div><div class="counter">'+(kind==='preview'?'试听不花余额':('小桌上有 '+(book.counts[id]||0)+' 件'))+'</div><div class="sheet-actions"><button id="replay" class="secondary">'+g.motion+'</button><button id="done-act" class="primary">'+(kind==='preview'?'听好了':'回到街上')+'</button></div>');
 const again=()=>{audio.start();audio.play(id);studio?.again()};
 art()?.start(id,$('stage'));audio.start();audio.play(id);
 $('stage').onclick=again;$('replay').onclick=again;$('done-act').onclick=()=>{quietTap();closePanel()}
}
let buying=false;
async function buy(id){
 if(buying)return;buying=true;try{
 if(await atomic(b=>redeem(b,id,Date.now(),dayNote().got))){showAct(id,'purchase')}else{paint();note('余额还差一点')}
 }finally{buying=false}
}
function openShelf(){
 const owned=GOODS.filter(g=>book.counts[g.id]);panel('shelf','我的小桌',owned.length?
 '<div class="shelf-items">'+owned.map(g=>'<button class="shelf-one" data-id="'+g.id+'">'+thumb(g)+'<b>'+g.name+' ×'+book.counts[g.id]+'</b></button>').join('')+'</div><div class="counter">点一件，重听它的声音</div>':
 '<div class="empty">'+icon('shelf')+'<p>换来的小愿望会摆在这里。</p></div><div class="sheet-actions"><button class="primary" id="browse">逛逛愿望街</button></div>');
 $('sheet-body').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>showAct(b.dataset.id,'replay'));if($('browse'))$('browse').onclick=()=>{quietTap();catalog()}
}
$('wallet').onclick=$('shelf').onclick=()=>{quietTap();openShelf()};
function details(confirm=false){
 const s=book.shift;if(!s)return;const l=ledger(book);
 panel('shift',confirm?'现在收工？':'我的班次','<div class="detail-lines"><div><span>每天工时</span><b>'+s.hours+' 小时</b></div><div><span>每月工作</span><b>'+s.days+' 天</b></div><div><span>每小时约赚</span><b>¥'+total(Math.round(l.rate*3600000))+'</b></div><div><span>本班已赚</span><b id="shift-earned"></b></div></div>'+
 (confirm?'<p class="status-line">收工后今天停止计时，余额和小桌都会保留。</p>':'')+'<div class="sheet-actions">'+(l.done?'':('<button class="'+(confirm?'primary':'secondary')+'" id="stop">'+(confirm?'确认收工':'提前收工')+'</button>'))+'<button class="'+(confirm?'secondary':'primary')+'" id="back">回到街上</button></div>'+(confirm?'':'<button class="visit" id="relook">👤 换个形象</button>'));
 if($('stop'))$('stop').onclick=async()=>{quietTap();if(!confirm){details(true);return}await atomic(b=>clockOut(b,Date.now()));closePanel();note('今天辛苦了，收工！')};
 $('back').onclick=closePanel;if($('relook'))$('relook').onclick=()=>{quietTap();openLook()};paint();
}
$('shift-menu').onclick=()=>{quietTap();details()};
// —— 设置：换形象、改薪资（本班马上按新薪资重算）、从头开始 ——
function settingsPanel(){
 const s=book.settings,live=book.shift&&!ledger(book).done;
 const deferred=live&&['salary','hours','days'].some(k=>s[k]!==book.shift[k]);
 panel('settings','设置','<div class="set-list">'+
 '<button class="set-row" id="set-look"><i>👤</i><span><b>换个形象</b><small>重新捏一个自己</small></span><em>›</em></button>'+
 '<button class="set-row" id="set-sound"><i>🎧</i><span><b>陪伴声音</b><small>白噪音和背景音乐</small></span><em>›</em></button>'+
 '<div class="set-box"><b>💰 薪资和工时</b><div class="set-fields">'+
 '<label>月薪<span class="field"><b>¥</b><input id="set-salary" type="number" inputmode="decimal" min="1" max="10000000" step="0.01" value="'+s.salary+'"></span></label>'+
 '<label>每日工时<span class="field"><input id="set-hours" type="number" inputmode="decimal" min=".5" max="24" step=".1" value="'+s.hours+'"><b>小时</b></span></label>'+
 '<label>每月天数<span class="field"><input id="set-days" type="number" min="1" max="31" step="1" value="'+s.days+'"><b>天</b></span></label></div>'+
 '<small id="set-note">'+(deferred?'已排到下班次 · 本班沿用原薪资':live?'本班重算；若余额不足，下班次生效':'下次打卡时用')+'</small>'+
 '<button class="primary" id="set-save">保存</button></div>'+
 '<div class="set-box danger" id="restart-box"><b>🔄 从头开始</b><small>清空余额、小桌、形象和今天的班次，回到第一次打开的样子。</small><button class="secondary" id="set-restart">从头开始</button></div>'+
 '</div>');
 $('set-look').onclick=()=>{quietTap();openLook()};
 $('set-sound').onclick=()=>{audio.start();quietTap();ambiencePanel()};
 $('set-save').onclick=async()=>{
  const next={salary:Number($('set-salary').value),hours:Number($('set-hours').value),days:Number($('set-days').value)};
  if(!validSettings(next)){$('set-note').textContent='月薪要大于 0，工时 0.5–24 小时，天数 1–31 天';$('set-note').classList.add('bad');return}
  const effective=await atomic(b=>updatePay(b,next));
  fillForm();quietTap();lastStep=null;closePanel();
  note(effective==='deferred'?'本班余额已保留，新设置下班次生效':effective==='next'?'已保存，下次打卡生效':'💰 已按月薪 ¥'+price(next.salary*100)+' 重新算');
 };
 $('set-restart').onclick=()=>{quietTap();$('restart-box').innerHTML='<b>确定从头开始？</b><small>余额、小桌、形象都会清空，不能撤回。</small><div class="sheet-actions"><button class="secondary" id="restart-no">算了</button><button class="primary danger-btn" id="restart-yes">确定，从头开始</button></div>';
  $('restart-no').onclick=()=>{quietTap();settingsPanel()};
  $('restart-yes').onclick=()=>{for(const k of [key,LOOK_KEY,DAY_KEY,MODE_KEY])try{localStorage.removeItem(k)}catch{}location.reload()}};
}
$('settings').onclick=()=>{audio.start();quietTap();settingsPanel()};
function ambiencePanel(){
 panel('ambience','陪伴声音','<h3 class="shop-head">白噪音</h3><div class="amb-grid">'+AMBIENCES.map(x=>'<button class="amb '+(audio.ambience===x.id?'selected':'')+'" data-amb="'+x.id+'"><i>'+x.icon+'</i><b>'+x.name+'</b></button>').join('')+'</div>'+
 '<h3 class="shop-head">背景音乐</h3><div class="amb-grid">'+TRACKS.map(x=>'<button class="amb '+(audio.track===x.id?'selected':'')+'" data-track="'+x.id+'"><i>'+x.icon+'</i><b>'+x.name+'</b></button>').join('')+'</div>'+
 '<div class="sheet-actions"><button class="primary" id="amb-done">好了</button></div>');
 $('sheet-body').querySelectorAll('[data-amb]').forEach(b=>b.onclick=()=>{audio.start();audio.setAmbience(b.dataset.amb);if(audio.muted){audio.toggle();soundIcon()}
  $('sheet-body').querySelectorAll('[data-amb]').forEach(o=>o.classList.toggle('selected',o===b));paint()});
 $('sheet-body').querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>{audio.start();audio.setTrack(b.dataset.track);if(audio.muted){audio.toggle();soundIcon()}
  $('sheet-body').querySelectorAll('[data-track]').forEach(o=>o.classList.toggle('selected',o===b))});
 $('amb-done').onclick=()=>{quietTap();closePanel()};
}
$('ambience').onclick=()=>{audio.start();quietTap();ambiencePanel()};
$('choose').onclick=$('wish-name').onclick=()=>{quietTap();catalog()};
$('more').onclick=()=>{quietTap();$('options').hidden=!$('options').hidden;$('more').setAttribute('aria-expanded',String(!$('options').hidden))};
function startLabel(){$('start-label').textContent=$('origin').value==='now'?'从现在算':($('start-time').value||'上班时')+' 起算'}
$('origin').onchange=()=>{$('start-wrap').hidden=$('origin').value!=='time';$('form-error').textContent='';startLabel()};$('start-time').oninput=startLabel;
function fillForm(){const s=book.settings;$('salary').value=s.salary;$('hours').value=s.hours;$('days').value=s.days}
fillForm();
$('clock-form').onsubmit=async e=>{e.preventDefault();const now=Date.now(),d=new Date(now),settings={salary:Number($('salary').value),hours:Number($('hours').value),days:Number($('days').value)};
 if($('origin').value==='time'){if(!$('start-time').value){$('form-error').textContent='选一下今天的上班时间。';return}const [h,m]=$('start-time').value.split(':').map(Number);d.setHours(h,m,0,0)}
 if(d.getTime()>now){$('form-error').textContent='上班时间要早于现在。';return}
 quietTap();if(await atomic(b=>clockIn(b,settings,d.getTime(),now))){setMode('office');formOpen=false;$('options').hidden=true;$('more').setAttribute('aria-expanded','false');$('form-error').textContent='';paint()}
 else $('form-error').textContent='请核对工时、月薪和本班起算时间。';
};
function offworkPanel(){
 const l=ledger(book),purchased=shiftPurchases(book,dayNote().got),got=GOODS.filter(g=>purchased[g.id]);
 panel('offwork','下班啦！','<div class="offwork"><small>今天赚了</small><strong>¥'+total(l.earned)+'</strong>'+
 '<div class="off-lines"><div><span>🐟 带薪摸鱼</span><b>'+hm(day.slack)+'</b></div><div><span>⏱ 上班时长</span><b>'+hm(l.elapsed)+'</b></div><div><span>💰 摸鱼也算钱</span><b>¥'+total(Math.floor(l.rate*day.slack))+'</b></div></div>'+
 (got.length?'<div class="off-got">'+got.map(g=>thumb(g)+'<em>×'+purchased[g.id]+'</em>').join('')+'</div><p>今天换回来的小快乐</p>':'<p>今天一样都没换，钱都攒着呢</p>')+
 '</div><div class="sheet-actions"><button class="primary" id="bye">明天见 👋</button></div>');
 $('bye').onclick=()=>{quietTap();closePanel()};
}
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const LOOK_ROWS=[['gender','性别'],['age','年龄'],['face','脸型'],['skin','肤色'],['hair','发型'],['hairColor','发色'],['outfit','衣服'],['hat','帽子'],['glasses','眼镜']];
let lookTab='hair';
function renderLook(){
 $('look-tabs').innerHTML=LOOK_ROWS.map(([key,label])=>'<button type="button" class="tab '+(key===lookTab?'on':'')+'" data-tab="'+key+'">'+label+'</button>').join('');
 const label=LOOK_ROWS.find(r=>r[0]===lookTab)[1];
 $('look-opts').innerHTML=LOOK_OPTIONS[lookTab].map(o=>Array.isArray(o)?
  '<button type="button" class="chip '+(look[lookTab]===o[0]?'on':'')+'" data-k="'+lookTab+'" data-v="'+o[0]+'">'+o[1]+'</button>':
  '<button type="button" class="dot '+(look[lookTab]===o?'on':'')+'" data-k="'+lookTab+'" data-v="'+o+'" style="--c:'+hex(o)+'" aria-label="'+label+'"></button>').join('');
 $('look-tabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{lookTab=b.dataset.tab;quietTap();renderLook()});
 $('look-opts').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.k,v=typeof look[k]==='number'?Number(b.dataset.v):b.dataset.v,prev=look[k];look={...look,[k]:v};
  // 顺手帮一把：换性别时把明显不搭的发型换掉；选银发时头发变灰、戴上眼镜
  if(k==='gender'&&v==='f'&&['short','buzz','bald'].includes(look.hair))look.hair='long';
  if(k==='gender'&&v==='m'&&['long','ponytail','bun','bob'].includes(look.hair))look.hair='short';
  if(k==='age'&&v==='senior'){look.hairColor=0xbfbcc8;if(look.glasses==='none')look.glasses='round'}
  if(k==='age'&&prev==='senior'&&look.hairColor===0xbfbcc8)look.hairColor=0x54313e;
  quietTap();world?.setLook(look);renderLook()});
}
function openLook(){lookOpen=true;closePanel();renderLook();paint()}
$('look-random').onclick=()=>{const pick=a=>a[Math.floor(Math.random()*a.length)],O=LOOK_OPTIONS;
 const gender=pick(O.gender)[0],age=pick(O.age)[0],hair=pick(gender==='f'?['bob','long','ponytail','bun','curly','short']:['short','buzz','curly','bald','short','bob'].filter(h=>h!=='bald'||age!=='teen'));
 look={gender,age,hair,face:pick(O.face)[0],hat:pick(O.hat)[0],glasses:age==='senior'?pick(['round','square']):pick(['none','none','round','square']),skin:pick(O.skin),hairColor:age==='senior'?0xbfbcc8:pick(O.hairColor.filter(c=>c!==0xbfbcc8)),outfit:pick(O.outfit)};
 audio.start();quietTap();world?.setLook(look);renderLook()};
$('look-done').onclick=()=>{try{localStorage.setItem(LOOK_KEY,JSON.stringify(look))}catch{}lookOpen=false;quietTap();world?.cheer();paint()};
$('look-open').onclick=()=>{audio.start();quietTap();openLook()};
renderLook();
function wishInfo(b,l,g){
 if(l.balance>=g.cents)return '现在就够了';
 if(!b.shift)return '打卡后开始攒';
 if(l.done)return '下个班次接着攒';
 const wait=(g.cents-l.balance)/l.rate;
 return wait>l.limit-l.elapsed?'收工时还差 ¥'+price(Math.max(1,g.cents-(b.past+Math.floor(b.shift.salary*100/b.shift.days)-b.spent))):'再过 '+waitText(wait)+' 就够了';
}
let nextType=0,lastPaint=Date.now(),lastStep=null,lastInput=Date.now(),nextWander=0,lastWanderId=null,wandering=false,firstPaint=true;
function coinPop(text){
 const el=document.createElement('div');el.className='coin-pop';el.textContent=text;
 const at=!sheet&&world?.heroScreen?world.heroScreen():null;
 if(at&&at.x>0){el.style.left=at.x+'px';el.style.top=at.y+'px'}else{const r=$('wallet').getBoundingClientRect();el.style.left=r.left+r.width/2+'px';el.style.top=r.bottom+8+'px'}
 document.body.append(el);setTimeout(()=>el.remove(),1500);
 $('wallet').classList.remove('bump');void $('wallet').offsetWidth;$('wallet').classList.add('bump');audio.coin();
}
function companion(now,l){
 if(day.start!==(book.shift?.start??0)){day=dayNote();lastStep=null}
 const live=book.shift&&!l.done,atDesk=live&&workMode==='office'&&!lookOpen&&!formOpen;
 // 带薪摸鱼：页面开着、班还没下，就算在摸鱼
 const dt=Math.min(2000,now-lastPaint);lastPaint=now;
 if(live&&!atDesk&&!document.hidden){day.slack+=dt;if(Math.floor((day.slack-dt)/5000)!==Math.floor(day.slack/5000))saveDay()}
 // 进账：每过一个整数（钱太快就按 5/10/50 元一档）冒一个“+¥”
 if(live){const per=l.rate*1000,step=[100,500,1000,5000,10000].find(c=>c/per>=12)||10000,k=Math.floor(l.earned/step);
  if(lastStep!==null&&k>lastStep)coinPop('+'+price(step));lastStep=k}
 // 时段小事件
 if(live){const p=l.elapsed/l.limit,left=l.limit-l.elapsed;
  for(const [id,hit,text] of [['lunch',p>=.5,'🍱 午饭时间到，歇会儿'],['tea',p>=.75,'☕ 下午茶时间'],['ten',l.limit>1800000&&left<=600000,'⏰ 还有 10 分钟下班']])
   if(hit&&!day.marks.includes(id)){day.marks.push(id);saveDay();if(!firstPaint){note(text);audio.chime()}}}
 // 下班演出
 if(book.shift&&l.done&&!day.wrapped){day.wrapped=true;saveDay();
  if(world){world.cheer();setTimeout(()=>world.cheer(),900)}audio.start();audio.offwork();note('🎉 下班啦！');
  setTimeout(()=>{if(!sheet)offworkPanel()},firstPaint?300:2600)}
 // 天色：跟着下班进度走；下班后傍晚亮灯；选了下雨就下雨
 const p=params.has('day')?Number(params.get('day')):book.shift?l.elapsed/l.limit:.12;
 world?.daylight(p,(book.shift&&l.done)||params.has('evening'),audio.ambience==='rain',firstPaint);
 // 背景音乐“跟着时段”：下雨钢琴、下班八音盒、工位慢摇、上午愿望街、下午咖啡馆
 audio.setMood(audio.ambience==='rain'?'piano':book.shift&&l.done?'musicbox':atDesk?'lofi':p<.5?'wish':'bossa');
 // 工位：电脑屏幕显示本班已赚和下班进度；隔一会儿敲一串键盘
 world?.office(!!atDesk);$('mode-btn').hidden=!live||lookOpen||formOpen;$('mode-btn').innerHTML=atDesk?'🚲 溜出去逛逛':'💻 回工位';
 if(atDesk){const secs=Math.max(0,Math.ceil((l.limit-l.elapsed)/1000));
  world?.officeScreen({earned:'¥'+total(l.earned),left:'距下班 '+[Math.floor(secs/3600),Math.floor(secs/60)%60].map(v=>String(v).padStart(2,'0')).join(':'),progress:l.elapsed/l.limit,typingRow:Math.floor(now/1800)});
  if(now>nextType){audio.typing();nextType=now+5000+Math.random()*7000}}
 // 挂机：20 秒没碰，小人自己在街上逛
 const idle=book.shift&&!atDesk&&!formOpen&&!lookOpen&&!sheet&&world&&now-lastInput>(params.has('idle')?3000:20000);
 if(idle&&!world.moving&&now>=nextWander){
  const ids=SHOP_IDS.filter(id=>id!==lastWanderId),id=Math.random()<.15?null:ids[Math.floor(Math.random()*ids.length)];
  lastWanderId=id;world.wander(id);nextWander=now+13000+Math.random()*9000;
  if(Math.random()<.3)setTimeout(()=>{if(wandering&&!world.moving)world.cheer()},8000);
 }
 wandering=!!idle;$('auto-chip').hidden=!wandering;
 firstPaint=false;
}
$('mode-btn').onclick=()=>{audio.start();quietTap();const go=workMode==='office'?'street':'office';setMode(go);
 $('world').classList.remove('cut');void $('world').offsetWidth;$('world').classList.add('cut');note(go==='street'?'🚲 溜出去摸会儿鱼':'💻 回到工位');paint()};
const poke=()=>{lastInput=Date.now();if(wandering){wandering=false;$('auto-chip').hidden=true;nextWander=0}};
addEventListener('pointerdown',poke,true);addEventListener('keydown',poke,true);
function paint(){
 const now=Date.now(),l=ledger(book,now),onForm=!book.shift||formOpen,g=itemBy(book.wish)||GOODS[0];
 companion(now,l);
 $('welcome').hidden=!onForm||lookOpen;$('live').hidden=onForm||lookOpen;$('avatar').hidden=!lookOpen;$('shiftbar').hidden=!book.shift;$('side-tools').hidden=!book.shift;
 const deskNow=book.shift&&!l.done&&workMode==='office'&&!lookOpen&&!formOpen;world?.explore(!onForm&&!lookOpen&&!deskNow);world?.portrait(lookOpen);$('ride-hud').hidden=!world||onForm||lookOpen||deskNow;
 $('wallet-amount').textContent=l.balance>=100000000?(l.balance/1000000).toFixed(1)+'万':total(l.balance);$('wallet').title='可用余额 ¥'+total(l.balance);
 if(book.shift){
 $('earned-label').textContent=l.done?'本班收工':'本班已赚';$('slack').textContent='🐟 带薪摸鱼 '+hm(day.slack)+' · ¥'+total(Math.floor(l.rate*day.slack));$('earnings').textContent='¥'+total(l.earned);$('earnings').parentElement.classList.toggle('long',l.earned>=1000000);
 const secs=Math.max(0,Math.ceil((l.limit-l.elapsed)/1000));const hhmmss=[Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60].map(v=>String(v).padStart(2,'0')).join(':');
 $('time-left').textContent=l.done?'已收工':'距下班 '+hhmmss;
 $('shift-fill').style.width=l.elapsed/l.limit*100+'%';
 $('wish-fill').style.width=Math.min(100,Math.max(0,l.balance)/g.cents*100)+'%';
 $('wish-name').textContent=g.name;$('wish-cost').textContent='¥'+price(g.cents);$('wish-eta').textContent=wishInfo(book,l,g);
 $('action').textContent=canClockIn(book,now)?'新一天打卡':l.balance>=g.cents?'兑换'+g.short:'试听'+g.short;
 }
 if(sheet==='product'){const it=itemBy(itemId);$('product-info').textContent='¥'+price(it.cents)+' · '+wishInfo(book,l,it)+(book.shift?' · 余额 ¥'+total(l.balance):'');$('pick').textContent=book.shift&&l.balance>=it.cents?'兑换 · ¥'+price(it.cents):'设为愿望'}
 if(sheet==='shop'&&$('shop-bal'))$('shop-bal').textContent=book.shift?'余额 ¥'+total(l.balance):'打卡后开始攒';
 if(sheet==='shift'&&$('shift-earned'))$('shift-earned').textContent='¥'+total(l.earned);
}
$('action').onclick=()=>{const l=ledger(book),g=itemBy(book.wish)||GOODS[0];
 if(canClockIn(book,Date.now())){formOpen=true;fillForm();quietTap();paint();return}
 if(l.balance>=g.cents)buy(g.id);else showAct(g.id,'preview')
};
window.addEventListener('storage',e=>{if(e.key===key){book=read();world?.collection(book.counts);paint()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){book=read();world?.collection(book.counts);paint()}});
paint();setInterval(()=>{if(!document.hidden)paint()},250);

