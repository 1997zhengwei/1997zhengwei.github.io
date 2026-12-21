// 别把圣诞树压歪了 v3 · 规则层（纯逻辑，浏览器与 node 通用）
// 核心：边爬边装饰——挂上去的每个装饰都会永久压在那一侧；人站在哪边也压哪边。
(function(root){
'use strict';

const TIER_H=1.25, BASE_Y=1.9;
const TOPPLE=38, DANGER=20, SAVE_T=16;
const K=8.5, KS=16, GR=4.5, DAMP=4.6;      // 静态倾角 = K·M；动力学 θ'' = KS(θ*−θ) + GR·θ − DAMP·ω
const CHARGE_T=0.85, K2=0.38, K3=0.78;      // 蓄力满所需秒数、+2/+3 层阈值
const STEP=1/60;

// 装饰：w=重量（越重压得越歪），p=分数
const ORN=[
 {k:'ball', w:0.5,  p:10},
 {k:'cane', w:0.75, p:15},
 {k:'big',  w:1.05, p:20},
 {k:'gift', w:1.6,  p:35},
 {k:'star', w:0,    p:30}
];

// 初始 6 棵树：sq=松鼠出现间隔(秒，0=无)，wind=阵风强度
const LEVELS=[
 {n:16, scene:0, orn:[.44,.30,.22,.00,.04], coin:.30, sq:0, wind:0,    par:22},
 {n:20, scene:0, orn:[.30,.27,.25,.14,.04], coin:.36, sq:0, wind:0,    par:27},
 {n:22, scene:1, orn:[.30,.25,.25,.15,.05], coin:.36, sq:7, wind:0,    par:30},
 {n:24, scene:1, orn:[.26,.24,.26,.19,.05], coin:.40, sq:5, wind:0,    par:34},
 {n:26, scene:2, orn:[.28,.24,.26,.16,.06], coin:.40, sq:0, wind:1.0,  par:37},
 {n:30, scene:2, orn:[.24,.22,.28,.20,.06], coin:.45, sq:6, wind:1.25, par:42}
];
// 后三章沿用同一套物理。谱面数字=装饰索引，? 为随机；风谱 + / - 为左右。
const chapters=['雪夜小镇','糖霜集市','薄荷峡谷','星辉之巅'];
const titles=['初雪','礼物驾到','松鼠来了','林间追逐','第一阵风','极光雪山'];
function add(title,n,scene,par,sq,wind,pattern,breeze='',rest=4,trail=0){
 titles.push(title);
 LEVELS.push({n,scene,par,sq,wind,pattern,breeze,rest,trail,coin:.43,orn:[.22,.22,.27,.23,.06]});
}
// 糖霜集市：轻重配对、双礼盒、追金币
add('双份礼盒',30,4,31,5,0,'03301422??', '',4,1);
add('拐杖糖街',32,4,32,0,1,'111312?4??','+-',3,2);
add('松鼠邮局',33,4,34,3.6,0,'?2033?14??','',4,1);
add('礼物传送带',34,4,34,0,1.12,'301302314?','++--',2.8,3);
add('甜蜜负担',35,4,35,4.8,.86,'?332?021?4','-+',3,2);
add('集市钟楼',36,4,35,4.2,1.12,'33?1023?4?','++-',2.8,1);
// 薄荷峡谷：风的节拍先交替，再连续同向
add('左右回风',36,5,33,0,1.28,'??2?31?4??','+-',2.4,2);
add('顺风快递',37,5,34,5,1.14,'23?3?104??','+++---',2.6,3);
add('松林接力',38,5,34,3,.82,'32?0?33?14','-+',3,1);
add('逆风长坡',39,5,35,0,1.46,'?312?3?04?','--+',2,3);
add('峡谷双响',40,5,36,4.3,1.24,'330?33?14?','++--',2.5,2);
add('暴雪隘口',42,5,37,4,1.32,'?3?21?32?4','-++-',2.4,1);
// 星辉之巅：交替安排爆发段和短暂的星星补给
add('星光阶梯',42,6,35,3.6,1.23,'23?34?32?4','+-',2.1,3);
add('重装雪车',43,6,36,0,1.45,'3330?42331','++--',2,2);
add('松鼠王国',44,6,37,2.9,1.06,'3?31?2?3?4','-+',2.4,1);
add('流星折返',45,6,37,4,1.4,'3?23?40?23','+--+',1.9,2);
add('冰峰礼炮',46,6,38,3.7,1.38,'33?2033?14','--++',2,3);
add('点亮平安夜',48,6,39,3.5,1.42,'33?120?34?23','+-++--',1.9,1);
function endlessCfg(h){
 return {n:Infinity, scene:3, coin:.4,
  orn:h<10?[.34,.27,.25,.10,.04]:h<30?[.27,.24,.26,.18,.05]:[.22,.22,.28,.23,.05],
  sq:h<10?0:h<40?6:4.5, wind:h<20?0:h<45?1:1.35, par:0};
}

function rng(seed){let a=seed>>>0||1;return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const tierY=i=>BASE_Y+i*TIER_H;
function rad(i,n){
 if(!isFinite(n))return 0.95+2.15*Math.pow(Math.max(0,1-i/30),1.1);
 return 0.85+2.25*Math.pow(Math.max(0,1-i/n),1.1);
}
const lever=i=>0.7+0.6*Math.min(1,i/24);
const sgn=x=>x>0?1:x<0?-1:0;

function create(li,opt){
 opt=opt||{};
 const endless=li<0;
 const rnd=rng(opt.seed!=null?opt.seed:(Date.now()^(Math.random()*1e9)));
 const cfg0=endless?endlessCfg(0):LEVELS[li];
 const N=endless?Infinity:cfg0.n;
 const ev=[];
 const s={
  li,endless,N,phase:'play',t:0,
  tier:0,side:-1,jump:null,charge:0,hold:0,
  theta:0,omega:0,M:0,target:0,
  hearts:3,score:0,coins:0,energy:0,power:0,grace:0,
  orns:[],items:[],sq:[],wind:{ph:'calm',t:5,dir:0,f:0},
  queue:[],combo:0,saves:0,topples:0,jumps:0,
  sqT:3,stars:0,starFlags:[0,0,0],bonus:0,crashDir:0,endT:0
 };
 const cfg=()=>endless?endlessCfg(s.tier):cfg0;
 const emit=(type,data)=>ev.push(Object.assign({type},data||{}));

 let lastStar=false,beat=0,gustIndex=0;
 function draw(){
  const seq=cfg0.pattern;
  if(seq){
   const ch=seq[beat++%seq.length];
   if(ch!=='?'){lastStar=ch==='4';return Number(ch)}
  }
  const w=cfg().orn;let r=rnd(),i=0;
  for(;i<w.length-1;i++){if((r-=w[i])<0)break}
  if(i===4&&lastStar)i=0;
  lastStar=i===4;return i;
 }
 // 第一棵树开局固定，方便上手
 if(li===0){s.queue=[0,2]}else{s.queue=[draw(),draw()]}

 function genItems(upTo){
  const lim=endless?upTo:Math.min(upTo,N-1);
  for(let i=s.items.length;i<=lim;i++){
   if(cfg0.trail&&i>=2&&i%9<3){
    const side=(Math.floor(i/9)%2?1:-1)*(cfg0.trail===1&&i%9===1?-1:1);
    s.items.push({side:cfg0.trail===3?-side:side,taken:false});continue
   }
   if(i<2||rnd()>cfg().coin){s.items.push(null);continue}
   s.items.push({side:rnd()<.5?-1:1,taken:false});
  }
 }
 genItems(endless?14:N);

 function ornMoment(){let m=0;for(const o of s.orns)m+=o.side*o.w*lever(o.tier);return m}
 function sqMoment(){let m=0;for(const q of s.sq)if(q.st==='sit'||q.st==='crouch')m+=q.side*1.15*lever(q.tier);return m}
 function windMoment(){return s.wind.f}
 function playerMoment(){return s.jump?0:s.side*(1+0.6*s.charge)*lever(s.tier)}

 // 机器人/提示用：如果这次跳到 side、+k 层，落地后静态力矩是多少
 function momentAfter(side,k){
  const to=endless?s.tier+k:Math.min(N,s.tier+k);
  if(!endless&&to>=N)return 0;
  const o=ORN[s.queue[0]];
  const w=s.power>0?0:o.w;
  return ornMoment()+side*w*lever(to)+side*lever(to)+sqMoment()+windMoment();
 }

 function press(side){
  if(s.phase!=='play')return;
  s.hold=side;
  if(!s.jump)s.charge=0;
 }
 function move(side){if(s.hold)s.hold=side}
 function release(){
  if(s.phase!=='play'||!s.hold)return;
  const side=s.hold;s.hold=0;
  if(s.jump){s.charge=0;return}
  const k=s.charge<K2?1:s.charge<K3?2:3;
  let to=s.tier+k;if(!endless)to=Math.min(N,to);
  s.jump={from:s.tier,fromSide:s.side,to,side,k,u:0,dur:0.34+0.06*k};
  s.charge=0;s.jumps++;
  if(endless)genItems(to+14);
  emit('jump',{k,side,to});
 }

 function land(){
  const j=s.jump;s.jump=null;
  s.tier=j.to;s.side=j.side;
  if(!endless&&s.tier>=N){win();return}
  const type=s.queue.shift();s.queue.push(draw());
  const gold=s.power>0;
  const o={tier:s.tier,side:s.side,type,w:gold?0:ORN[type].w,gold,id:s.jumps};
  s.orns.push(o);
  let pts=ORN[type].p*(gold?2:1)+10*j.k;
  s.score+=pts;
  if(type===4)s.energy+=34;
  s.omega+=s.side*(10+5*j.k);
  let save=false;
  if(Math.abs(s.theta)>=SAVE_T&&s.side===-sgn(s.theta)){
   save=true;s.saves++;s.combo++;
   const b=50+25*(s.combo-1);s.score+=b;pts+=b;s.energy+=18;
  }
  const it=s.items[s.tier];
  let coin=false;
  if(it&&!it.taken&&it.side===s.side){it.taken=true;coin=true;s.coins++;s.score+=5;s.energy+=5}
  let kicked=null;
  for(const q of s.sq){
   if(q.tier===s.tier&&q.side===s.side&&(q.st==='sit'||q.st==='crouch'||q.st==='in')){
    q.st='fly';q.t=1.1;kicked=q;s.score+=40;pts+=40;s.energy+=15;
   }
  }
  emit('land',{tier:s.tier,side:s.side,orn:o,k:j.k,pts,save,combo:s.combo,coin,kicked:!!kicked});
  if(s.energy>=100&&s.power<=0){s.energy=0;s.power=5;emit('power')}
 }

 function topple(){
  const dir=sgn(s.theta)||1;
  s.hearts--;s.topples++;s.combo=0;s.hold=0;s.charge=0;
  if(s.hearts<=0){
   s.phase='crash';s.crashDir=dir;s.endT=0;emit('crash',{dir});return;
  }
  // 树一抖，重的那侧最“吃力”的装饰掉下去，顺便把重心找回来
  const c=s.orns.filter(o=>o.side===dir&&o.w>0).sort((a,b)=>b.w*lever(b.tier)-a.w*lever(a.tier));
  const shed=[];let sum=0;
  for(const o of c){if(shed.length>=2||sum>=1.6)break;shed.push(o);sum+=o.w*lever(o.tier)}
  s.orns=s.orns.filter(o=>shed.indexOf(o)<0);
  for(const q of s.sq)if(q.side===dir&&(q.st==='sit'||q.st==='crouch')){q.st='fly';q.t=1.1}
  s.theta=dir*14;s.omega=-dir*35;s.grace=1.2;
  emit('topple',{dir,shed,hearts:s.hearts});
 }

 function win(){
  s.phase='win';s.endT=0;s.hold=0;
  const c=cfg0;
  const fast=c.par>0&&s.t<=c.par;
  s.starFlags=[1,s.topples===0?1:0,fast?1:0];
  s.stars=s.starFlags[0]+s.starFlags[1]+s.starFlags[2];
  s.bonus=200+s.hearts*100+Math.max(0,Math.round((c.par-s.t)*10));
  s.score+=s.bonus;
  emit('win',{stars:s.stars});
 }

 function stepSquirrels(dt){
  const c=cfg();
  if(c.sq>0&&s.phase==='play'){
   s.sqT-=dt;
   const active=s.sq.filter(q=>q.st!=='gone'&&q.st!=='fly').length;
   if(s.sqT<=0){
    s.sqT=c.sq*(0.7+0.6*rnd());
    const tier=s.tier+2+Math.floor(rnd()*4);
    if(active<2&&(endless||tier<N-1)&&!s.sq.some(q=>q.tier===tier&&q.st!=='gone')){
     const q={tier,side:rnd()<.5?-1:1,st:'in',t:0.6,hop:3+rnd()*2,id:Math.floor(rnd()*1e9)};
     s.sq.push(q);emit('sqIn',{q});
    }
   }
  }
  for(const q of s.sq){
   q.t-=dt;
   if(q.st==='in'&&q.t<=0){q.st='sit';q.t=q.hop}
   else if(q.st==='sit'){
    if(q.tier<s.tier-3){q.st='gone';continue}
    if(q.t<=0){q.st='crouch';q.t=0.55;emit('sqWarn',{q})}
   }else if(q.st==='crouch'&&q.t<=0){q.st='hop';q.t=0.45;q.from=q.side;q.side=-q.side;emit('sqHop',{q})}
   else if(q.st==='hop'&&q.t<=0){q.st='sit';q.t=3+rnd()*2}
   else if(q.st==='fly'&&q.t<=0){q.st='gone'}
  }
  s.sq=s.sq.filter(q=>q.st!=='gone');
 }

 function stepWind(dt){
  const c=cfg(),w=s.wind;
  if(!c.wind){w.ph='calm';w.f=0;return}
  w.t-=dt;
  if(w.ph==='calm'&&w.t<=0){w.ph='warn';w.t=1.3;w.dir=c.breeze?(c.breeze[gustIndex++%c.breeze.length]==='+'?1:-1):(rnd()<.5?-1:1);emit('windWarn',{dir:w.dir})}
  else if(w.ph==='warn'&&w.t<=0){w.ph='gust';w.t=2.6;emit('gust',{dir:w.dir})}
  else if(w.ph==='gust'&&w.t<=0){w.ph='calm';w.t=c.rest||4+3*rnd()}
  const ramp=w.ph==='gust'?Math.min(1,(2.6-w.t)/0.4,w.t/0.5):0;
  w.f=w.dir*c.wind*1.5*Math.max(0,ramp);
 }

 function sub(dt){
  if(s.phase==='win'||s.phase==='crash'){
   s.endT+=dt;
   if(s.phase==='crash'){s.omega+=s.crashDir*90*dt;s.theta+=s.omega*dt;if(Math.abs(s.theta)>86){s.theta=s.crashDir*86;s.omega=0}}
   else{s.theta*=Math.max(0,1-dt*4)}
   return;
  }
  s.t+=dt;
  if(s.hold&&!s.jump){const p=s.charge;s.charge=Math.min(1,s.charge+dt/CHARGE_T);
   if(p<K2&&s.charge>=K2)emit('chargeStep',{k:2});if(p<K3&&s.charge>=K3)emit('chargeStep',{k:3})}
  if(s.jump){s.jump.u+=dt/s.jump.dur;if(s.jump.u>=1){land();if(s.phase!=='play')return}}
  stepWind(dt);
  stepSquirrels(dt);
  if(s.power>0){s.power-=dt;if(s.power<=0){s.power=0;emit('powerEnd')}}
  s.M=ornMoment()+playerMoment()+sqMoment()+windMoment();
  s.target=s.power>0?0:K*s.M;
  const ks=s.power>0?KS*2:KS;
  const a=ks*(s.target-s.theta)+GR*s.theta-DAMP*s.omega;
  s.omega+=a*dt;s.theta+=s.omega*dt;
  if(s.grace>0){s.grace-=dt;if(Math.abs(s.theta)>TOPPLE-2)s.theta=sgn(s.theta)*(TOPPLE-2)}
  else if(Math.abs(s.theta)>=TOPPLE)topple();
 }

 let acc=0;
 function step(dt){
  acc+=Math.min(0.1,dt);
  while(acc>=STEP){acc-=STEP;sub(STEP)}
 }

 return {s,cfg,press,move,release,step,momentAfter,events:ev,
  drain(){return ev.splice(0,ev.length)},
  ornMoment,lever,rad:i=>rad(i,N)};
}

const API={create,chapters,titles,LEVELS,ORN,TIER_H,BASE_Y,TOPPLE,DANGER,SAVE_T,K,KS,GR,CHARGE_T,K2,K3,tierY,rad,lever,endlessCfg,eqGain:KS*K/(KS-GR)};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
root.TipRules=API;
})(typeof window!=='undefined'?window:globalThis);
