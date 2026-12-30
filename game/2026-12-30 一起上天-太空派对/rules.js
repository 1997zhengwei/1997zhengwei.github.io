// Five ignitions per checkpoint. All simulation times use fixed 50 ms ticks.
(function(root){
'use strict';
const ships=[
 {name:'粉心号',color:'#ff4384',dark:'#a91661',hi:'#ff95b0'},
 {name:'金星号',color:'#ffae0c',dark:'#d14e09',hi:'#ffda36'},
 {name:'蓝电号',color:'#1689ff',dark:'#1541b8',hi:'#4de7ff'}
];
const planets=['月球','火星','土星','霓虹星','甜甜圈星','黑洞'];
const parties=['月球蹦迪派对','火星烧烤派对','土星滑冰派对','霓虹电音派对','甜甜圈派对','黑洞狂欢夜'];
const names=['海岛发射港','穿越云海','晨昏交界','空间站外环','月球着陆',
'离开月港','红沙前哨','火星峡谷','火山喷泉','火星营地',
'冰晶航线','星环入口','碎冰漂流','极光冰川','土星冰场',
'荧光隧道','光速列车','电子星云','镭射高塔','霓虹舞台',
'奶油星河','草莓旋涡','糖果雨','彩糖跑道','甜甜圈港',
'恒星残骸','引力漩涡','光子轨道','事件视界','黑洞之心'];
const titles=['','太空兔','生日蛋糕','氦气球','迪斯科','外星双胞胎','飞碟','彩纸风暴'];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),step=.05;
function rand(s){s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296}
function count(seats){const n=[0,0,0];for(let k of seats)if(k>=0)n[k]++;return n}
function config(level,round=0){
 const endless=level===31,ix=endless?Math.min(29,round):level-1;
 const world=endless?Math.floor(round/5)%6:Math.floor(ix/5);
 return {level,world,endless,title:endless?'无限派对':names[ix],
  n:[8,8,9,9,9,10,10,10,10,10,10,11,11,11,12,12,12,12,12,12,12,13,13,14,14,14,14,15,15,15][ix],
  goal:endless?0:[8,9,9,9,10,9,9,10,10,11,10,10,10,11,11,10,11,11,11,12,11,11,12,12,12,11,12,12,12,12][ix],
  seconds:endless?Math.max(3.3,5-round*.05):ix===0?6:ix<5?5.5:ix<15?5:ix<25?4.8:4.6,
  flight:3.55,idx:ix}
}
const program=[
 '00000','00101','01013','10301','11031',
 '04014','41034','30501','53104','15451',
 '06031','61501','56034','30615','46151',
 '04741','17504','65074','71451','47165',
 '02102','32104','52613','24710','12254',
 '05162','27614','62175','47521','15271'
];
function begin(s){
 const cfg=s.cfg=config(s.level,s.round),{n,idx,seconds}=cfg;
 s.phase='pick';s.tick=0;s.t=0;s.board=null;
 const kind=cfg.endless?1+Math.floor(rand(s)*7):+program[idx][s.round];
 const k=Math.floor(rand(s)*3),other=(k+1+Math.floor(rand(s)*2))%3;
 const e=s.event={kind,k,other,at:seconds-1.45,warn:seconds-3.05,done:false,abduct:-1};
 s.loads=[0,0,0];s.mult=[1,1,1];
 // Correct for known cargo, then shuffle the deck sizes. No colour owns the large deck.
 const shift=[0,1,2,-2,0,2,-1,0][kind];
 const hard=idx>=3&&rand(s)<Math.min(.61,.16+idx*.016);
 const sum=n+shift-(hard?1:0);
 const lo=Math.max(1,Math.floor(sum/3)-(rand(s)<.54?1:0)),hi=Math.ceil((sum-lo)/2);
 let caps=[lo,sum-lo-hi,hi];
 if(caps[0]===caps[2]){caps[0]--;caps[2]++}
 const big=(s.big+1+(rand(s)<.5?1:0))%3;s.big=big;
 s.caps=[0,0,0];s.caps[big]=caps[2];
 const side=rand(s)<.5?1:2;s.caps[(big+side)%3]=caps[0];s.caps[(big+3-side)%3]=caps[1];
 if(kind===2&&s.caps[k]<3)e.k=big;
 if(kind===3)e.k=s.caps.indexOf(Math.min(...s.caps));
 s.seats=Array(n).fill(-1);
 s.bots=Array.from({length:n},(_,id)=>({id,home:Math.floor(rand(s)*3),risk:rand(s),stay:.13+.44*rand(s),
  at:6+Math.floor(rand(s)*26),to:-1,land:-1}));
 s.freeze=null;s.switches=0;
}
// The workshop and the flight simulation share one immutable wallet snapshot.
const prices=[80,220,400,700,1100],namesGear=['超级引擎','紧急救援','淘金达人'];
const goalFor=lv=>lv?7-lv:0;
const integer=(n,max)=>clamp(Math.floor(Number(n)||0),0,max);
function wallet(data={}){
 const levels=namesGear.map((_,i)=>integer(data?.levels?.[i],5));
 return {coins:integer(data?.coins,999999999),levels,lights:integer(data?.lights,Math.max(0,goalFor(levels[0])-1))}
}
function migrate(old){
 // Old progress buys workshop credit, without assigning the player's upgrades.
 return wallet({coins:integer(old?.xp,246)*10+integer(old?.energy,99)})
}
function buy(p,i){
 const lv=p.levels[i],price=prices[lv];
 if(!Number.isInteger(i)||price==null||p.coins<price)return p;
 const next=wallet(p);next.levels[i]++;next.coins-=price;
 // Keep lit rockets. A shorter full meter fires on the next perfect launch.
 if(i===0)next.lights=Math.min(next.lights,goalFor(lv+1)-1);
 return next
}
function payout(p,streak,base,full,over,roll){
 const [engine,shield,gold]=p.levels,need=goalFor(engine);
 const combo=full?streak+1:0;
 const earned=Math.round((!base?0:!full?10:combo===1?30:combo===2?50:80)*(1+.2*gold));
 const lit=p.lights+Number(full&&!!engine),bonus=Number(!!engine&&lit>=need);
 const rescue=over&&roll<shield*.06;
 const state={...p,lights:bonus?0:lit,coins:p.coins+earned};
 return {state,earned,bonus,rescue,combo}
}
function game(level=1,seed=1,pilot=wallet()){
 const s={level,seed,pilot:wallet(pilot),round:0,distance:0,lives:3,history:[],big:Math.floor(seed%3),perfect:0,combo:0,takings:0,prize:0};
 begin(s);return s
}
function numbers(s){return count(s.seats).map((a,k)=>a+s.loads[k])}
function select(s,k){
 if(s.phase!=='pick'||!Number.isInteger(k)||k<0||k>2||s.seats[0]===k)return false;
 s.seats[0]=k;s.switches++;return true
}
function applyEvent(s){
 const e=s.event,{kind,k,other}=e;e.done=true;
 if(kind===1||kind===2)s.loads[k]+=kind;
 if(kind===3)s.caps[k]+=2;
 if(kind===4)s.mult[k]=2;
 if(kind===5){s.loads[k]++;s.loads[other]++}
 if(kind===6){
  let ix=s.seats.findIndex((v,i)=>i>0&&v===k);
  if(ix<0)ix=s.seats.findIndex((v,i)=>i>0&&v>=0);
  if(ix>0){e.k=s.seats[ix];s.seats[ix]=-2;s.bots[ix].land=-1;e.abduct=ix}
 }
 if(kind===7)s.freeze=s.seats.slice()
}
function choice(s,b){
 let here=s.seats[b.id],n=numbers(s),over=here>=0&&n[here]>s.caps[here];
 if(here>=0&&rand(s)<(over?b.stay:n[here]===s.caps[here]?.94:.65-.3*b.risk))return;
 let high=-1e3,take=here;
 for(let k=0;k<3;k++){
  const spare=s.caps[k]-n[k]+Number(k===here);
  let v=rand(s)*1.83+.54*(k===b.home)+.23*(k===here)+(s.mult[k]-1)*.85;
  v+=spare===1?1.45*b.risk+.53:spare>1?.91-.44*b.risk+.08*spare:-1.65+.9*b.risk+.69*spare;
  if(v>high){high=v;take=k}
 }
 if(take!==here){b.to=take;b.land=s.tick+10}
}
function score(n,cap,m=1){return !n||n>cap?0:(n===cap?3:1)*m}
function ignite(s){
 const nums=numbers(s),k=s.seats[0],points=nums.map((n,j)=>score(n,s.caps[j],s.mult[j]));
 const base=k<0?0:points[k],perfect=k>=0&&nums[k]===s.caps[k];
 const {state,earned,bonus,rescue,combo}=payout(s.pilot,s.combo,base,perfect,k>=0&&!base,rand({seed:s.seed^0xa17e523b}));
 const gain=base+bonus+Number(rescue);
 s.prize=!s.cfg.endless&&s.distance+gain>=s.cfg.goal?100:0;
 state.coins+=s.prize;s.takings+=earned+s.prize;s.pilot=state;s.combo=combo;
 s.board={nums,k,points,base,gain,bonus,earned,rescue,combo,perfect,from:s.distance,caps:s.caps.slice(),kind:s.event.kind};
 s.history.push(s.board);if(s.history.length>5)s.history.shift();
 s.distance+=gain;if(perfect)s.perfect++;
 if(s.cfg.endless&&!gain)s.lives--;
 s.phase='fly';s.tick=0;s.t=0
}
function tick(s){
 if(s.phase==='end')return;
 s.t=++s.tick*step;
 if(s.phase==='fly'){
  if(s.t>=s.cfg.flight){
   if(s.cfg.endless?s.lives<=0:s.round>=4||s.distance>=s.cfg.goal){
    s.phase='end';s.win=!s.cfg.endless&&s.distance>=s.cfg.goal;return
   }
   s.round++;begin(s)
  }
  return
 }
 if(s.t+1e-6>=s.cfg.seconds){ignite(s);return}
 const e=s.event;
 if(e.kind===6&&!e.done&&s.t>=e.warn&&e.lock==null){
  const who=s.seats.findIndex((k,i)=>i>0&&k===e.k);
  const ix=who>0?who:s.seats.findIndex((k,i)=>i>0&&k>=0);
  if(ix>0){e.lock=ix;e.k=s.seats[ix];s.bots[ix].land=-1}
 }
 if(!e.done&&s.t>=e.at)applyEvent(s);
 for(let i=1;i<s.bots.length;i++){
  const b=s.bots[i];if(s.seats[i]===-2||i===e.lock)continue;
  if(s.tick===b.land){s.seats[i]=b.to;b.land=-1}
  if(i<=2){
   if(s.tick===Math.round((s.cfg.seconds-(i===1?2.64:1.36))/step))s.seats[i]=b.home;
   continue
  }
  if(s.tick===b.at&&s.t<=s.cfg.seconds-1.06){
   choice(s,b);b.at=s.tick+14+Math.floor(14*rand(s))
  }
 }
}
function view(s){
 const secret=s.phase==='pick'&&!!s.freeze;
 const seats=secret?s.freeze.slice():s.seats;
 if(secret)seats[0]=s.seats[0];
 return {...s,seats,secret,nums:count(seats).map((x,i)=>x+s.loads[i])}
}
const api={wallet,migrate,buy,payout,prices,namesGear,goalFor,ships,planets,parties,names,titles,clamp,step,config,game,numbers,select,tick,score,view};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Rocket=api
})(globalThis);
