// 圣诞袜要撑爆啦 v2 · 规则（纯逻辑，浏览器和 node 都能跑；固定 1/60 步长）
// 袜子挂在长绸带上来回晃；顶上的玩具点一下就掉，落到袜口时看偏差：正中 / 进了 / 擦边 / 丢歪
// 撑爆度只在逻辑里，画面上用针脚崩开来表达；收手越晚倍率越高，到顶就炸
(function(root){
'use strict';

const TOYS={
 duck:  {s:8,  v:6,  r:.28,m:.6, w:16},
 cane:  {s:6,  v:5,  r:.22,m:.4, w:13},
 teddy: {s:12, v:10, r:.38,m:.8, w:14},
 robot: {s:14, v:13, r:.36,m:1.1,w:12},
 giraffe:{s:16,v:15, r:.34,m:1.0,w:10},
 dino:  {s:18, v:17, r:.42,m:1.2,w:9},
 ball:  {s:22, v:22, r:.40,m:2.0,w:8},
 spiky: {s:12, v:18, r:.36,m:.8, w:7, special:1},   // 没丢正中会扎崩一根针脚
 puffer:{s:7,  v:16, r:.34,m:.6, w:6, special:1},   // 进去以后自己慢慢鼓
 yarn:  {s:-18,v:4,  r:.30,m:.5, w:0, special:1}    // 金毛线：补针脚
};
const TOY_IDS=Object.keys(TOYS);

// 升级：每项 4 级
const UPG={
 yarn:  {cost:[60,140,260,420]},   // 结实毛线：撑爆上限 +6/级
 cuff:  {cost:[50,120,230,380]},   // 大袜口：袜口变宽、正中判定变宽
 time:  {cost:[70,160,280,450]},   // 平安夜加长：+6 秒/级
 value: {cost:[60,140,260,420]},   // 值钱玩具：+15%/级
 gold:  {cost:[80,170,300,480]},   // 金袜子：更容易触发、更久
 calm:  {cost:[50,120,230,380]}    // 安神铃铛：袜子晃得慢一点
};
const UPG_IDS=Object.keys(UPG);
const MAXLV=4;

const TF=.32;          // 下落时间
const READY=.42;       // 下一个玩具挂上来的间隔
const CASH_T=.85, BURST_T=1.15;
const MULTS=[[.3,1],[.55,2],[.75,3],[.9,5],[9,8]];
const multFor=f=>{for(const [lim,m] of MULTS)if(f<lim)return m;return 8};
const nextMultAt=f=>{for(const [lim] of MULTS)if(f<lim)return lim;return 1};
const STITCH_N=8, STITCH_FROM=.5;   // 针脚：撑到 50% 以后一根根崩，崩完就炸

function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}

function create(opt){
 opt=opt||{};
 const up=Object.assign({yarn:0,cuff:0,time:0,value:0,gold:0,calm:0},opt.upg||{});
 const R=rng(opt.seed||(Date.now()&0xffffff));
 const cfg={
  T:60+6*up.time,
  maxS:100+6*up.yarn,
  CW:.62*(1+.08*up.cuff),
  PERF:.14+.025*up.cuff,
  valMul:1+.1*up.value,
  goldN:[5,4,4,3,3][up.gold],
  goldT:4+.5*up.gold,
  calm:1-.06*up.calm
 };
 const s={
  t:0,time:cfg.T,score:0,phase:'play',   // play | cash | burst | over
  sock:0,                                  // 第几只袜子
  strain:0,pot:0,peakMult:1,cashPending:false,contents:[],             // contents: {id,q,fill0,fill1,inflate}
  stitches:STITCH_N,
  th:R()*6.28,A:.8,                        // 晃动相位/幅度
  queue:[],cur:null,ready:0,
  fall:null,                               // {id,t}
  streak:0,combo:0,bestCombo:0,gold:0,
  phaseT:0,cashed:0,bursts:0,perfects:0,misses:0,drops:0,best1:0
 };
 const ev=[];
 const emit=(type,o)=>ev.push(Object.assign({type},o||{}));

 function pick(){
  const f=s.strain/cfg.maxS;
  let tot=0;const w={};
  for(const id of TOY_IDS){
   let x=TOYS[id].w;
   if(id==='yarn')x=f>.45?12:0;
   if((id==='spiky'||id==='puffer')&&s.sock===0&&f<.2)x=0;
   w[id]=x;tot+=x;
  }
  let r=R()*tot;for(const id of TOY_IDS){r-=w[id];if(r<=0)return id}
  return 'duck';
 }
 function fillQueue(){while(s.queue.length<3)s.queue.push(pick())}
 function nextToy(){fillQueue();s.cur=s.queue.shift();fillQueue();s.ready=0;emit('toy',{id:s.cur})}

 const f=()=>s.strain/cfg.maxS;
 const omega=()=>(3.7-.7*Math.min(1,f()))*cfg.calm*(s.gold>0?.8:1);
 const aTarget=()=>.72+.42*Math.min(1,f());
 const cuffX=(dt=0)=>s.A*Math.sin(s.th+omega()*dt);
 const cuffV=()=>s.A*omega()*Math.cos(s.th);

 function kick(dv){
  const w=omega(),x=cuffX(),v=cuffV()+dv;
  s.A=Math.min(1.15,Math.hypot(x,v/w));s.th=Math.atan2(x,v/w);
 }
 function judge(d,toy){
  const a=Math.abs(d);
  if(s.gold>0)return 'perfect';
  if(a<cfg.PERF)return 'perfect';
  if(a<cfg.CW-.35*toy.r)return 'in';
  if(a<cfg.CW+.5*toy.r)return 'rim';
  return 'miss';
 }
 function updateStitches(){
  const ff=f();const want=ff<=STITCH_FROM?STITCH_N:Math.max(0,STITCH_N-Math.floor((ff-STITCH_FROM)/(1-STITCH_FROM)*STITCH_N));
  while(s.stitches>want){s.stitches--;emit('stitch',{left:s.stitches})}
  while(s.stitches<want){s.stitches++;emit('mend',{left:s.stitches})}
 }
 function addStrain(x,why,atRisk){
  s.strain=Math.max(0,s.strain+x);
  if(s.gold>0)s.strain=Math.min(s.strain,cfg.maxS-.5);
  updateStitches();
  if(s.strain>=cfg.maxS&&s.phase==='play')burst(why,atRisk);
  else s.peakMult=Math.max(s.peakMult,multFor(f()));
 }
 function burst(why,lost){
  s.phase='burst';s.phaseT=BURST_T;s.bursts++;
  s.cashPending=false;s.pot=0;s.combo=0;s.streak=0;
  s.time=Math.max(0,s.time-4);
  emit('burst',{lost,why,contents:s.contents.slice()});
 }
 function land(id,d,atRisk){
  const toy=TOYS[id];const q=judge(d,toy);s.drops++;
  if(q==='miss'){
   s.misses++;s.combo=0;s.streak=0;s.time=Math.max(0,s.time-1);
   kick(-Math.sign(d)*toy.m*.25);
   emit('miss',{id,d});return;
  }
  if(q==='perfect'){s.perfects++;s.streak++;s.combo++}
  else{s.streak=0;s.combo=q==='in'?s.combo:0}
  s.bestCombo=Math.max(s.bestCombo,s.combo);
  let add=toy.s;
  if(add>0)add*= (.8+R()*.45)*(q==='perfect'?.7:q==='rim'?1.3:1);
  if(id==='spiky'&&q!=='perfect')add+=10;
  if(s.gold>0&&add>0)add*=.3;
  let val=toy.v*cfg.valMul*(q==='perfect'?1.5:q==='rim'?.8:1)*(s.gold>0?2:1);
  val=Math.round(val);
  // 爆掉只损失这次落地前可领取的金额。
  const f0=f();
  s.pot+=val;
  // 偏一点落进去，袜子被砸得多晃
  kick(Math.sign(d||1)*toy.m*(q==='perfect'?.08:.35)+(-d)*.6);
  const item={id,q,f0,inflate:id==='puffer'?8:0};
  s.contents.push(item);
  emit('land',{id,q,d,val,add,combo:s.combo,streak:s.streak});
  if(id==='spiky'&&q!=='perfect')emit('prick');
  addStrain(add,id,atRisk);
  item.f1=f();
  if(s.phase==='play'&&s.gold<=0&&s.streak>=cfg.goldN){s.gold=cfg.goldT;s.streak=0;emit('gold',{t:cfg.goldT})}
 }

 const api={s,cfg,ev,
  f,cuffX,cuffV,omega,multFor,nextMultAt,TF,
  mult:()=>s.peakMult,
  payout:()=>Math.round(s.pot*s.peakMult),
  canDrop:()=>s.phase==='play'&&s.cur&&!s.fall&&s.ready>=READY,
  // 当前点下去会落在哪：返回 {d,q}
  predict(){if(!s.cur)return null;const d=cuffX(TF);return {d,q:judge(d,TOYS[s.cur])}},
  drop(){
   if(!api.canDrop())return false;
   s.fall={id:s.cur,t:0};s.cur=null;emit('drop',{id:s.fall.id});return true;
  },
  cash(){
   if(s.phase!=='play')return false;
   if(s.fall){s.cashPending=true;return true}
   if(!s.contents.length)return false;
   const m=api.mult(),pay=api.payout();
   s.score+=pay;s.cashed++;s.best1=Math.max(s.best1,pay);
   s.phase='cash';s.phaseT=CASH_T;
   emit('cash',{pay,mult:m,qualifies:m>=2,n:s.contents.length,contents:s.contents.slice()});
   return true;
  },
  step(dt){
   if(s.phase==='over')return;
   s.t+=dt;
   s.time-=dt;
   if(s.time<=0&&!(s.phase==='play'&&s.fall)){
    s.time=0;
    // 时间到：手里还有袜子就自动收（炸了的不算）
    if(s.phase==='play'&&s.contents.length&&!s.fall){api.cash()}
    if(s.phase!=='cash'||s.phaseT<=0){s.phase='over';emit('over',{score:s.score});return}
   }
   s.th+=omega()*dt;
   s.A+=(aTarget()-s.A)*Math.min(1,dt*.7);
   if(s.gold>0){s.gold-=dt;if(s.gold<=0){s.gold=0;emit('goldEnd')}}
   // 同帧河豚跨档又爆袜时，损失仍取玩家上一次能收的金额。
   const atRisk=api.payout();
   // 河豚在里面慢慢鼓
   if(s.phase==='play')for(const c of s.contents)if(c.inflate>0){const k=Math.min(c.inflate,1.6*dt);c.inflate-=k;addStrain(k,'puffer',atRisk);if(s.phase!=='play')break}
   if(s.phase==='cash'||s.phase==='burst'){
    s.phaseT-=dt;
    if(s.phaseT<=0){
     if(s.time<=0){s.phase='over';emit('over',{score:s.score});return}
     s.phase='play';s.sock++;s.cashPending=false;s.peakMult=1;s.strain=0;s.pot=0;s.contents=[];s.stitches=STITCH_N;s.A=.8;s.fall=null;
     emit('newSock',{k:s.sock});nextToy();
    }
    return;
   }
   if(s.fall){
    s.fall.t+=dt;
    if(s.fall.t>=TF){
     const id=s.fall.id,pending=s.cashPending;
     s.cashPending=false;s.fall=null;land(id,cuffX(),atRisk);
     if(s.phase==='play'){
      nextToy();
      if(pending)api.cash();
     }
    }
   }else if(s.cur)s.ready+=dt;
  }
 };
 nextToy();
 return api;
}

const api={TOYS,TOY_IDS,UPG,UPG_IDS,MAXLV,TF,STITCH_N,multFor,nextMultAt,create,
 coinsFor:score=>Math.round(score/40),
 STARS:[2200,3800,5400]};
if(typeof module!=='undefined')module.exports=api;else root.SockRules=api;
})(typeof window!=='undefined'?window:globalThis);
