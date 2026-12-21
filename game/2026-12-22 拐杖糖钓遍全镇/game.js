// 拐杖糖钓遍全镇 v3 · 主流程（飞行 / 放爪 / 镜头 / 小地图 / 界面 / 存档）
(function(){
'use strict';
const T=THREE,R=TownRules,A=HookAudio;
const $=id=>document.getElementById(id);
const app=$('app');
const {sin,cos,PI,abs,min,max,random,round,floor,atan2,hypot}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,u)=>a+(b-a)*u;
const Q=new URLSearchParams(location.search);
const NAME={candy:'糖果',balloon:'气球',duck:'小黄鸭',fish:'鱼',gift:'礼盒',robot:'机器人',gumdrop:'软糖',penguin:'企鹅',elf:'小精灵',thief:'姜饼小偷',teddy:'泰迪熊',
 snowman:'雪人',sack:'礼物袋',sled:'雪橇车',car:'汽车',reindeer:'驯鹿',stall:'摊位',pine:'松树',machine:'机器',house:'房子',tower:'糖果塔',bigtree:'巨树',castle:'城堡',
 mailbox:'邮筒',bench:'长椅',lamp:'路灯',church:'钟楼教堂',ferris:'摩天轮',hall:'工厂厂房',mountain:'雪山'};
const UPG_INFO={speed:['飞行速度','i-speed'],claw:['爪子大小','i-hook'],cargo:['货舱容量','i-sack'],time:['夜晚加长','i-time'],start:['起步吨位','i-weight']};
const HOOK_COST=[0,400,900];

/* ---------- 存档 ---------- */
const SAVE='chv3.save';
let save={best:0,bestLv:1,bestStars:0,wallet:0,upg:{speed:0,claw:0,cargo:0,time:0,start:0},hooks:[1,0,0],hook:0,tut:0,muted:0,nights:0};
try{const s=JSON.parse(localStorage.getItem(SAVE)||'null');if(s){save=Object.assign(save,s);save.upg=Object.assign({speed:0,claw:0,cargo:0,time:0,start:0},s.upg||{})}}catch(e){}
const persist=()=>{try{localStorage.setItem(SAVE,JSON.stringify(save))}catch(e){}};
A.setMuted(!!save.muted);

/* ---------- 渲染器 ---------- */
const LOW=Q.has('low');
const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=!LOW;renderer.shadowMap.type=T.PCFSoftShadowMap;
let DPR=min(devicePixelRatio||1,LOW?1.25:2);
const scene=new T.Scene();
const ART=TownArt.create(T,renderer,scene,{low:LOW});
const lin=ART.lin;
scene.fog=new T.FogExp2(lin(0x1a2456),.0105);
const cam=new T.PerspectiveCamera(50,9/16,.5,500);
const hemi=new T.HemisphereLight(lin(0xaab8ff),lin(0x302028),.75);scene.add(hemi);
const key=new T.DirectionalLight(lin(0xdfe6ff),1.0);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:80});key.shadow.bias=-.0008;scene.add(key,key.target);
const warm=new T.PointLight(lin(0xffc080),1.2,18,1.6);scene.add(warm);

/* ---------- 雪橇 / 爪子 / 绳 / 范围圈 ---------- */
const sleigh=ART.sleigh();scene.add(sleigh);const SU=sleigh.userData;
const claws=[];let clawM=null;function buildClaw(){if(clawM)scene.remove(clawM);clawM=claws[save.hook]||(claws[save.hook]=ART.claw(save.hook));scene.add(clawM)}buildClaw();
const rope=ART.rope();scene.add(rope);
const ringM=ART.ring();scene.add(ringM);
const SLEIGH_Y=6.2;

/* ---------- 世界 ---------- */
let g=null,town=null,inst=null;
function newWorld(){
 returning=false;joy=null;$('joy').classList.remove('on');show('returnBtn',false);$('homeArrow').classList.remove('on');
 g=R.create({upg:save.upg,seed2:floor(random()*1e9)});
 // Map seed and counts are fixed. Reuse terrain, lights and GPU instance buffers.
 if(town)return;
 town=ART.town(g.s);scene.add(town);
 inst=ART.instancer(g.s.objs);scene.add(inst.group);
}
const DYN=new Set(['balloon','fish','penguin','elf','thief','reindeer','gumdrop']);


/* ---------- 状态 ---------- */
let alt=6.2,dropY=.7,mode='home',shake=0,endT=0,lastSec=99,clawOpen=0,heading=0,camH=16,camB=11,homeT=0,miniT=0,lastLv=1;
let joy=null,returning=false;

/* ---------- 界面工具 ---------- */
const pops=$('pops');
function worldToScreen(v){const p=v.clone().project(cam);return {x:(p.x+1)/2*100,y:(1-p.y)/2*100}}
function pop(text,pos,cls){const d=document.createElement('div');d.className='pop '+(cls||'');d.textContent=text;const s=pos.isVector3?worldToScreen(pos):pos;d.style.left=s.x+'%';d.style.top=s.y+'%';pops.appendChild(d);setTimeout(()=>d.remove(),1000)}
let bannerT=0;function banner(html,d=1.8){const b=$('banner');b.innerHTML=html;b.classList.add('on');bannerT=d}
const flash=$('flash');function flashCol(c,o=.5){flash.style.transition='none';flash.style.background=c;flash.style.opacity=o;requestAnimationFrame(()=>{flash.style.transition='opacity .45s';flash.style.opacity=0})}
const show=(id,on)=>{$(id).hidden=!on};

/* ---------- 主页 ---------- */
function refreshHome(){
 $('walletN').textContent=save.wallet;$('bestN').textContent=save.best;$('bestLv').textContent=save.bestLv;
 $('shopBtn').classList.toggle('dot',affordable());
 $('snd').innerHTML=`<svg><use href="#i-${A.muted?'mute':'sound'}"/></svg>`;
}
function affordable(){for(const id of R.UPG_IDS){const lv=save.upg[id];if(lv<R.MAXLV&&save.wallet>=R.UPG[id].cost[lv])return true}return save.hooks.some((o,i)=>!o&&save.wallet>=HOOK_COST[i])}
function goHome(){mode='home';show('home',true);show('hud',false);show('panel',false);show('shop',false);newWorld();A.playSong(1);A.setLayer(1);A.setTempo(1);refreshHome()}
$('play').onclick=()=>{A.unlock();startNight()};
$('snd').onclick=()=>{A.unlock();A.setMuted(!A.muted);save.muted=A.muted?1:0;persist();refreshHome()};

function startNight(){
 A.unlock();newWorld();mode='play';endT=0;lastLv=g.s.lv;
 show('home',false);show('hud',true);show('panel',false);show('shop',false);show('tut',!save.tut);
 A.playSong(0);A.setLayer(0);A.setTempo(1);A.setDanger(0);
 banner(`<b>平安夜</b><span><svg><use href="#i-weight"/></svg>${g.s.lv}</span>`,1.6);
}

/* ---------- 输入：拖动飞，点一下放爪 ---------- */
function joyStart(x,y,id){joy={x0:x,y0:y,x,y,id,t:performance.now(),moved:false};const j=$('joy'),r=app.getBoundingClientRect();j.style.left=(x-r.left)+'px';j.style.top=(y-r.top)+'px';j.classList.add('on');$('joyK').style.transform=''}
function joyMove(x,y){if(!joy)return;joy.x=x;joy.y=y;const dx=x-joy.x0,dy=y-joy.y0,l=hypot(dx,dy);if(l>12){joy.moved=true;returning=false}const R0=app.clientWidth*.13;const k=min(1,l/R0);$('joyK').style.transform=`translate(${dx/max(l,1)*k*R0}px,${dy/max(l,1)*k*R0}px)`}
function joyEnd(){if(!joy)return;const tap=!joy.moved&&performance.now()-joy.t<320;joy=null;$('joy').classList.remove('on');if(g)g.setMove(0,0);if(tap)drop()}
function toggleReturn(){
 if(mode!=='play'||!g.s.cargo.length)return;
 returning=!returning;joy=null;$('joy').classList.remove('on');A.tap();
};
$('returnBtn').onpointerdown=e=>{if(e.isPrimary&&e.button===0){e.preventDefault();toggleReturn()}};
$('returnBtn').onclick=e=>{if(e.detail===0)toggleReturn()};
function drop(){if(mode!=='play'||!g)return;if(g.drop()){returning=false;flush();if(!save.tut){save.tut=1;persist();show('tut',false)}}}
app.addEventListener('pointerdown',e=>{if(e.target.closest('button')||e.target.closest('.panel'))return;A.unlock();if(mode!=='play')return;joyStart(e.clientX,e.clientY,e.pointerId)});
app.addEventListener('pointermove',e=>{if(joy&&e.pointerId===joy.id)joyMove(e.clientX,e.clientY)});
const endP=e=>{if(joy&&e.pointerId===joy.id)joyEnd()};app.addEventListener('pointerup',endP);app.addEventListener('pointercancel',endP);
const keys={};
addEventListener('keydown',e=>{keys[e.code]=true;if(e.repeat)return;if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(mode==='home')startNight();else drop()}if(e.code==='Escape'||e.code==='KeyP'){if(mode==='play')pauseGame();else if(mode==='pause')resume()}});
addEventListener('keyup',e=>{keys[e.code]=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pauseGame()});
app.addEventListener('contextmenu',e=>e.preventDefault());

/* ---------- 事件 ---------- */
const sleighPos=()=>new T.Vector3(g.s.x,SLEIGH_Y,g.s.z);
function flush(){if(!g)return;for(const e of g.ev)onEvent(e);g.ev.length=0}
function onEvent(e){
 switch(e.type){
  case 'drop':A.drop();clawOpen=1;break;
  case 'grab':{const w=e.items.reduce((a,o)=>max(a,o.w),0);A.lift(w);clawOpen=0;if(w>=9){pop('拔起来了!',new T.Vector3(g.s.x,e.items[0].h+3,g.s.z),'big');A.level()}const p=new T.Vector3(g.s.x,.8,g.s.z);ART.fx.burst(p.x,p.y,p.z,0xffe45a,10+e.items.length*3,4,.4);if(w>=4){shake=.25+w*.04;ART.fx.puff(p.x,.3,p.z,14,1.2,3,0xeef4ff)}
   if(e.items.length>=3)pop('×'+e.items.length,new T.Vector3(g.s.x,3,g.s.z),'big');break}
  case 'heavy':{A.heavy();clawOpen=0;shake=.2;pop(`需要 ${e.need}`,new T.Vector3(e.o.x,e.o.h+1,e.o.z),'bad');e.o.wob=1;break}
  case 'empty':A.miss();clawOpen=0;break;
  case 'full':{A.full();clawOpen=0;pop('满了!',sleighPos().add(new T.Vector3(0,1.5,0)),'bad');$('cargo').classList.add('full');break}
  case 'stow':{const w=e.items.reduce((a,o)=>max(a,o.w),0);A.stow(e.items.length,w);const v=e.items.reduce((a,o)=>a+o.v,0);pop('+'+v,sleighPos().add(new T.Vector3(1.2,1.2,0)),'xp');
   if(e.load>=e.cap*.999)$('cargo').classList.add('full');break}
  case 'level':{A.level();shake=.3;flashCol('rgba(120,220,255,.35)',.5);const n=e.unlock?NAME[e.unlock]:'';
   banner(`<b>吨位 ${e.lv}!</b>${n?`<span>能钓${n}了</span>`:''}`,2.4);ART.fx.burst(g.s.x,SLEIGH_Y,g.s.z,0x7cf0ff,40,6,.5,1);break}
  case 'deliver':{returning=false;A.deliver(e.n);$('cargo').classList.remove('full');ART.fx.coins(0,3,-1,20+min(30,e.n*2));ART.fx.burst(0,2,-1,0xffd23a,30,6,.45);pop('+'+e.pay,new T.Vector3(0,5,-1),'big');break}
  case 'spawn':break;
  case 'over':{mode='end';endT=0;A.win();break}
 }
}

/* ---------- 结算 ---------- */
function finish(){
 mode='result';const s=g.s;const st=R.STARS.filter(q=>s.gold>=q).length;
 const coins=R.coinsFor(s.gold,st);const nb=s.gold>save.best;
 const prev=R.O[save.record],big=s.biggest;
 if(big&&(!prev||big.w>prev.w||(big.w===prev.w&&big.v>prev.v)))save.record=big.type;
 const next=R.STARS[st];
 $('records').innerHTML='历史最大：'+(NAME[save.record]||'暂无')+'<br>'+(next?'距'+['一','二','三'][st]+'星还差 '+(next-s.gold)+' 分':'★ 三星达成');
 save.wallet+=coins;save.best=max(save.best,s.gold);save.bestLv=max(save.bestLv,s.lv);save.bestStars=max(save.bestStars,st);save.nights++;persist();
 $('pTitle').innerHTML='<svg><use href="#i-house"/></svg>天亮了';
 $('stars').innerHTML=[0,1,2].map(i=>`<svg class="${i<st?'got':'off'}" style="animation-delay:${.2+i*.25}s"><use href="#i-star"/></svg>`).join('');
 for(let i=0;i<st;i++)setTimeout(()=>A.star(i),200+i*250);
 $('res').innerHTML=`<svg><use href="#i-coin"/></svg>${s.gold}`;show('newBest',nb);
 $('resSub').innerHTML=`<span><svg><use href="#i-weight"/></svg>吨位 ${s.lv}</span><span><svg><use href="#i-sack"/></svg>${s.caught}</span>`+(s.biggest?`<span>本局最大：${NAME[s.biggest.type]}</span>`:'');
 $('resCoinN').textContent='+'+coins;
 $('btns').innerHTML=`<button id="bHome"><svg><use href="#i-home"/></svg></button><button class="main" id="bRetry"><svg><use href="#i-retry"/></svg></button><button id="bShop" class="${affordable()?'dot':''}"><svg><use href="#i-gift"/></svg><i></i></button>`;
 $('bHome').onclick=()=>{A.tap();goHome()};$('bRetry').onclick=()=>{A.tap();startNight()};$('bShop').onclick=()=>{A.tap();openShop()};
 show('panel',true);show('hud',false);
}
function pauseGame(){if(mode!=='play')return;mode='pause';joyEnd();
 $('pTitle').innerHTML='<svg><use href="#i-pause"/></svg>';$('stars').innerHTML='';$('res').innerHTML=`<svg><use href="#i-coin"/></svg>${g.s.gold}`;show('newBest',false);$('resSub').innerHTML='';$('records').textContent='';$('resCoins').style.display='none';
 $('btns').innerHTML=`<button id="bHome"><svg><use href="#i-home"/></svg></button><button class="main" id="bGo"><svg><use href="#i-play"/></svg></button><button id="bSnd"><svg><use href="#i-${A.muted?'mute':'sound'}"/></svg></button>`;
 $('bGo').onclick=resume;$('bHome').onclick=()=>{$('resCoins').style.display='';goHome()};$('bSnd').onclick=()=>{A.setMuted(!A.muted);save.muted=A.muted?1:0;persist();$('bSnd').innerHTML=`<svg><use href="#i-${A.muted?'mute':'sound'}"/></svg>`};
 show('panel',true)}
function resume(){$('resCoins').style.display='';show('panel',false);mode='play'}
$('pause').onclick=()=>{A.tap();pauseGame()};

/* ---------- 商店 ---------- */
let tab='upg';
function openShop(){show('shop',true);drawShop()}
function drawShop(){
 $('shopWallet').textContent=save.wallet;
 document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
 if(tab==='upg'){
  $('grid').innerHTML=R.UPG_IDS.map(id=>{const lv=save.upg[id],[nm,ic]=UPG_INFO[id],mx=lv>=R.MAXLV,c=mx?0:R.UPG[id].cost[lv];
   return `<div class="card"><svg class="ic"><use href="#${ic}"/></svg><div class="nm">${nm}</div><div class="lv">${[0,1,2,3].map(i=>`<i class="${i<lv?'on':''}"></i>`).join('')}</div><button data-id="${id}" class="${mx?'max':save.wallet<c?'no':''}">${mx?'MAX':`<svg><use href="#i-coin"/></svg>${c}`}</button></div>`}).join('');
  $('grid').querySelectorAll('button').forEach(b=>b.onclick=()=>{const id=b.dataset.id,lv=save.upg[id];if(lv>=R.MAXLV)return;const c=R.UPG[id].cost[lv];if(save.wallet<c){A.nope();return}save.wallet-=c;save.upg[id]++;persist();A.buy();drawShop();refreshHome()});
 }else{
  const sw=[['#e0203a','#fff'],['#2a9a52','#fff'],['#ffc93c','#fff2c0']];
  $('grid').innerHTML=sw.map((c,i)=>{const own=save.hooks[i],sel=save.hook===i;return `<div class="card ${sel?'sel':''}"><div class="sw" style="background:repeating-linear-gradient(45deg,${c[0]} 0 8px,${c[1]} 8px 16px)"></div><div class="nm">${['红白','薄荷','黄金'][i]}</div><div></div>
   <button data-i="${i}" class="${sel?'max':own?'':save.wallet<HOOK_COST[i]?'no':''}">${sel?'✓':own?'<svg><use href="#i-play"/></svg>':`<svg><use href="#i-coin"/></svg>${HOOK_COST[i]}`}</button></div>`}).join('');
  $('grid').querySelectorAll('button').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(!save.hooks[i]){if(save.wallet<HOOK_COST[i]){A.nope();return}save.wallet-=HOOK_COST[i];save.hooks[i]=1;A.buy()}save.hook=i;persist();buildClaw();drawShop();refreshHome()});
 }
}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;A.tap();drawShop()});
$('shopBtn').onclick=()=>{A.unlock();A.tap();openShop()};
$('shopClose').onclick=()=>{A.tap();show('shop',false);refreshHome();if($('bShop'))$('bShop').classList.toggle('dot',affordable())};
$('shopPlay').onclick=()=>{A.tap();show('shop',false);startNight()};

/* ---------- 小地图 ---------- */
const mcv=$('miniCv'),mctx=mcv.getContext('2d');
const DCOL={base:'#7cf268',market:'#d8203a',lake:'#7fd0ff',town:'#f2c870',factory:'#b8bec8',castle:'#ff8ad8'};
function drawMini(){
 const s=g.s,W=200,S=2.1;mctx.clearRect(0,0,W,W);mctx.save();mctx.beginPath();mctx.arc(100,100,98,0,7);mctx.clip();
 mctx.fillStyle='#1a2a4a';mctx.fillRect(0,0,W,W);
 const tx=x=>100+(x-s.x)*S,tz=z=>100+(z-s.z)*S;
 for(const d of s.districts){mctx.fillStyle=DCOL[d.id]+'55';mctx.beginPath();mctx.arc(tx(d.x),tz(d.z),d.r*S,0,7);mctx.fill()}
 for(const o of s.objs){if(o.gone)continue;const x=tx(o.x),z=tz(o.z);if(x<0||x>W||z<0||z>W)continue;
  if(!g.targetable(o))continue;const ok=o.w<=s.lv;mctx.fillStyle=ok?(o.w>=s.lv-1?'#ffe45a':'#ffffff88'):'#ff6a7a55';const r=ok?(o.w>=4?3.2:1.6):(o.w>=6?2.6:1.2);mctx.fillRect(x-r/2,z-r/2,r,r)}
 mctx.fillStyle='#7cf268';mctx.beginPath();mctx.arc(tx(0),tz(0),6,0,7);mctx.fill();mctx.strokeStyle='#fff';mctx.lineWidth=2;mctx.stroke();
 mctx.translate(100,100);mctx.rotate(heading);mctx.fillStyle='#ff4a5a';mctx.beginPath();mctx.moveTo(0,-9);mctx.lineTo(6,6);mctx.lineTo(0,3);mctx.lineTo(-6,6);mctx.closePath();mctx.fill();mctx.strokeStyle='#fff';mctx.stroke();
 mctx.restore();
}

/* ---------- 尺寸 ---------- */
let W=400,H=700;
function resize(){W=app.clientWidth||400;H=app.clientHeight||700;renderer.setPixelRatio(DPR);renderer.setSize(W,H,false);cam.aspect=W/H;cam.fov=cam.aspect<.5?56:50;cam.updateProjectionMatrix();ART.fx.resize()}
addEventListener('resize',resize);resize();
cam.position.set(0,18,14);cam.lookAt(0,0,-3);

/* ---------- 主循环 ---------- */
let last=performance.now(),t=0,perfAcc=0,perfN=0,perfStage=0,frozen=false,adv=false;
function frame(now){requestAnimationFrame(frame);const rdt=min(.05,(now-last)/1000);last=now;if(!frozen)update(rdt);renderer.render(scene,cam)}
function update(rdt){
 if(!adv){perfAcc+=rdt;perfN++;if(perfN>=120){const avg=perfAcc/perfN;perfAcc=0;perfN=0;if(avg>1/40&&perfStage<3){perfStage++;if(perfStage===1){DPR=max(1,DPR*.75);resize()}else if(perfStage===2){DPR=1;resize()}else{renderer.shadowMap.enabled=false;key.castShadow=false}}}}
 const dt=rdt;t+=dt;
 if(!g)return;
 const s=g.s;
 if(mode==='play'){
  let mx=0,mz=0;
  if(joy&&joy.moved){const dx=joy.x-joy.x0,dy=joy.y-joy.y0,R0=app.clientWidth*.13;const l=hypot(dx,dy);const k=min(1,l/R0);mx=dx/max(l,1)*k;mz=dy/max(l,1)*k}
  const kx=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0),kz=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0);if(kx||kz){returning=false;mx=kx;mz=kz}
  if(returning){
   const dist=hypot(s.x,s.z);
   if(!s.cargo.length||dist<4.2)returning=false;
   else{mx=-s.x/dist;mz=-s.z/dist}
  }
  if(window.__CH3&&__CH3.mv){mx=__CH3.mv[0];mz=__CH3.mv[1]}
  g.setMove(mx,mz);g.step(dt);flush();
 }else if(mode==='home'){homeT+=dt;s.x=sin(homeT*.12)*14;s.z=-6+cos(homeT*.12)*14;s.vx=cos(homeT*.12)*1.7;s.vz=-sin(homeT*.12)*1.7;for(const o of s.objs){if(o.gone)continue;o.ph+=dt;if(o.belt){g.moveBelt(o,dt)}}}
 else if(mode==='end'){endT+=rdt;if(endT>1.6&&$('panel').hidden)finish()}
 A.tick(rdt);
 town.userData.update(t);
 // 物件：只画镜头附近的（每帧紧凑写入实例缓冲）
 inst.begin();
 const fx0=s.x,fz0=s.z-camB*.35,vr=26+s.lv*3.2;
 for(const o of s.objs){
  if(o.gone)continue;
  const dx=o.x-fx0,dz=o.z-fz0,vv=vr+o.r+(o.h>9?30:0);if(dx*dx+dz*dz>vv*vv)continue;
  let y=0,ry=o.rot||0,sc=1,rz=0;
  if(o.vx||o.vz)ry=atan2(o.vx,o.vz);
  if(o.type==='fish'){const c=(o.ph%o.cycle)/o.cycle;const up=c<.5?sin(c/.5*PI):0;if(up<.02)continue;y=-1+up*1.6;rz=(c<.25?.5:-.5)*up}
  else if(o.type==='balloon')y=sin(t*2+o.ph)*.15;
  else if(o.type==='gumdrop')y=abs(sin(t*5+o.ph))*.4;
  else if(o.vx||o.vz)y=abs(sin(t*10+o.ph))*.12;
  if(o.wob){o.wob=max(0,o.wob-dt*1.6);rz=sin(t*30)*.12*o.wob}
  inst.push(o,o.x,y,o.z,ry,sc,0,rz);
 }
 // 飞行高度：按脚下（和前方）最高的东西抬升，吊着大件时再往上拔，避免穿进屋顶
 const topAt=(x,z,rad)=>{let top=0;for(const o of s.objs){if(o.gone)continue;const dx=o.x-x,dz=o.z-z,rr=o.r+rad;if(dx*dx+dz*dz<rr*rr&&o.h>top)top=o.h}for(const b of s.solids||[]){if(hypot(b.x-x,b.z-z)<b.r+rad)top=max(top,b.h)}return top};
 const under=max(topAt(s.x,s.z,2.2),topAt(s.x+s.vx*.5,s.z+s.vz*.5,2.2));
 const held=s.claw==='lift'?s.grab.reduce((a,o)=>max(a,o.h),0):0;
 const wantAlt=max(SLEIGH_Y+(s.lv-1)*.25,under+2.8,held?held+4.2:0);
 alt=mix(alt,wantAlt,min(1,dt*(wantAlt>alt?5:1.2)));
 // 雪橇
 const sp=hypot(s.vx,s.vz);if(sp>.3)heading=mix(heading,atan2(s.vx,-s.vz),min(1,dt*6));
 sleigh.position.set(s.x,alt+sin(t*2)*.15,s.z);sleigh.rotation.set(0,-heading,-clamp((s.vx*cos(heading)+s.vz*sin(heading))*.02,-.2,.2));
 sleigh.scale.setScalar(1);
 // 爪子
 const cr=g.clawR();const csc=.75+cr*.32;
 let cy=alt-1.4;
 if(s.claw==='fly')dropY=max(.7,topAt(s.x,s.z,cr*.5)*.82);
 if(s.claw==='drop'){const k=clamp(s.cT/.32);cy=mix(alt-1.4,dropY,k*k)}
 else if(s.claw==='lift'){const k=clamp(s.cT/g.liftDur());cy=mix(dropY,alt-1.4,k*k*(3-2*k))}
 clawM.position.set(s.x,cy,s.z);clawM.scale.setScalar(csc);clawM.rotation.y=t*.6;
 clawOpen=mix(clawOpen,s.claw==='drop'?1:0,min(1,dt*10));
 clawM.userData.prongs.forEach(p=>p.rotation.x=-clawOpen*.7);
 // 抓起来的东西跟着爪子
 if(s.claw==='lift'){const k=clamp(s.cT/g.liftDur());s.grab.forEach((o,i)=>{const a=i*2.4,r=i?min(cr*.6,.35+i*.12):0;
   // 东西挂在爪子下面：爪子没拉起来之前它还在地上，被拽离地面后跟着晃
   const sc=k>.86?max(.05,1-(k-.86)/.14):1;const base=max(0,cy-max(.35,o.h*.82)*sc);const sway=base>0?sin(t*5+i)*.06*min(1,o.w/4):0;
   if(base>0&&o.w>=7&&!o._dust){o._dust=1;ART.fx.puff(o.x,.4,o.z,24,o.r*.8,o.r*1.2,0xeef4ff);shake=max(shake,.3+o.w*.05)}
   let tx=s.x+cos(a)*r,tz=s.z+sin(a)*r;
   if(o.type==='teddy'){
    // Lift vertically before crossing any nearby roof.
    const roof=topAt(o.x,o.z,hypot(tx-o.x,tz-o.z)+o.r+.35);
    if(roof>0){
     const u=clamp((base-roof-.25)/.65);
     tx=mix(o.x,tx,u);tz=mix(o.z,tz,u);
    }
   }
   inst.push(o,tx,base,tz,(o.rot||0)+sin(t*1.5)*.1*k,sc,sway,sway*.7)})}
 inst.end();
 const tip=new T.Vector3(s.x,alt-.3,s.z);
 rope.userData.set([tip,clawM.position.clone().add(new T.Vector3(0,1.1*csc,0))],.05,lin(0xfff0d0));
 // 范围圈：绿=能抓，红=太重，黄=满了
 ringM.position.set(s.x,0,s.z);ringM.scale.setScalar(cr);
 if(mode==='play'||mode==='home'){let ok=0,heavy=0;const room=g.cap()-s.load;for(const o of s.objs){if(!g.targetable(o))continue;if(hypot(o.x-s.x,o.z-s.z)<cr+o.r*.6){if(o.w<=s.lv){if(o.w<=room)ok++;else heavy=2}else if(!heavy)heavy=1}}
  const c=ok?0x7cf268:heavy===2?0xffd23a:heavy?0xff4a5a:0xffffff;ringM.userData.edge.color.copy(lin(c));ringM.userData.fill.color.copy(lin(c));ringM.userData.edge.opacity=ok?.9:.55;ringM.userData.fill.opacity=ok?.2+sin(t*8)*.06:.1}
 ringM.visible=s.claw==='fly'||s.claw==='drop';
 // 货舱：礼物袋变鼓
 SU.sack.scale.setScalar(.45+clamp(s.load/g.cap())*.45);
 ART.fx.update(dt);
 // 灯光跟着雪橇
 key.position.set(s.x-12,30,s.z+16);key.target.position.set(s.x,0,s.z-4);warm.position.set(s.x,SLEIGH_Y+1,s.z+1);
 // 镜头：吨位越高拉得越远
 const wantH=14+s.lv*1.6,wantB=9.5+s.lv*1.1;camH=mix(camH,wantH,min(1,dt*1.5));camB=mix(camB,wantB,min(1,dt*1.5));
 shake=max(0,shake-rdt*1.5);const sx=(random()-.5)*shake,sy=(random()-.5)*shake*.7;
 const lift=max(0,alt-SLEIGH_Y);cam.position.set(s.x+sx,camH+lift*.85+sy,s.z+camB+lift*.45);cam.lookAt(s.x+sx*.5,lift*.25,s.z-camB*.35);
 // HUD
 if(mode==='play'||mode==='end'){
  const sec=max(0,Math.ceil(s.time));$('tNum').textContent=sec;$('tRing').setAttribute('stroke-dashoffset',(119.4*(1-clamp(s.time/g.cfg.T))).toFixed(1));
  const low=s.time<20&&mode==='play';$('timer').classList.toggle('low',low);$('tRing').setAttribute('stroke',low?'#ff5a6a':'#ffd23a');if(low&&sec!==lastSec&&sec>0&&sec<=10)A.tick();lastSec=sec;
  $('goldN').textContent=s.gold;$('lvN').textContent=s.lv;
  const a=R.XP_AT[s.lv-1],b=R.XP_AT[s.lv]||a;$('lvI').style.width=(s.lv>=R.XP_AT.length?100:clamp((s.xp-a)/(b-a))*100)+'%';
  $('cargoI').style.height=clamp(s.load/g.cap())*100+'%';if(s.load<g.cap()*.9)$('cargo').classList.remove('full');
  const hint=s.lv>=R.XP_AT.length?'最高吨位':'下级可钓'+NAME[R.LV_NEW[s.lv+1]]+' · 差 '+(b-s.xp)+' XP';
  if($('goal').textContent!==hint)$('goal').textContent=hint;
  const rb=$('returnBtn');
  show('returnBtn',mode==='play'&&s.load>=g.cap()*.85&&hypot(s.x,s.z)>=4.2);
  rb.classList.toggle('active',returning);
  const label=returning?'返航中 · 拖动取消':'一键返航';
  if($('returnLabel').textContent!==label)$('returnLabel').textContent=label;
  // Fixed camera north. Use the world vector even when the depot is behind the camera.
  const full=s.load>=g.cap()*.85||(s.time<12&&s.cargo.length);const dist=hypot(s.x,s.z);const ha=$('homeArrow');
  if(full&&dist>8){ha.classList.add('on');const dx=-s.x,dy=-s.z;const ang=atan2(dx,-dy);const l=max(abs(dx)/(W*.38),abs(dy)/(H*(dy>0?.29:.31)));ha.style.left=(50+100*dx/l/W)+'%';ha.style.top=(50+100*dy/l/H)+'%';ha.style.transform=`rotate(${ang}rad)`}else ha.classList.remove('on');
  miniT-=rdt;if(miniT<=0){miniT=.12;drawMini()}
  A.setLayer(min(2,floor((s.lv-1)/3)));A.setTempo(s.time<20?1.12:1);
 }
 if(bannerT>0){bannerT-=rdt;if(bannerT<=0)$('banner').classList.remove('on')}
}

window.__CH3={get g(){return g},get mode(){return mode},startNight,goHome,renderer,scene,cam,save,drop,
 freeze(b){frozen=b},advance(sec,fn){frozen=true;adv=true;const n=round(sec*60);for(let i=0;i<n;i++){if(fn)fn();update(1/60)}adv=false;renderer.render(scene,cam)}};
goHome();
requestAnimationFrame(frame);
})();
