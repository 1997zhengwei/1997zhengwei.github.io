// v0.3 rules: one 60-second run. Grab glowing orders on the street, deliver for
// cash and extra seconds, chain deliveries into a combo, and keep the soup in.
import {shops,stops,spot,bound,wet,allowedPier,obstacles,floorAt,routes,local,loops,onLoop,props} from './town.mjs';
import {routeDistance,shopToStop} from './nav.mjs';
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const cruise=13.6;
export const RUN=60,COMBO_WINDOW=10,MAX_MULT=3;
// Six parts, five levels each: the long tail between runs. fx[i] is what level i+1 adds.
export const parts=[
 {id:'motor',name:'起步电机',icon:'⚡',cost:[120,320,650,1100,1800],fx:['起步更快 · 极速 +5%','极速 +10%','极速 +15%','极速 +20%','极速 +25%']},
 {id:'tyres',name:'街跑轮胎',icon:'◎',cost:[120,300,600,1000,1600],fx:['转向更灵','出弯冲刺更久','压弯蓄力更快','转向再灵一点','冲刺最久']},
 {id:'bag',name:'保温餐箱',icon:'▣',cost:[150,380,750,1300,2100],fx:['能装 3 单','每单 4 碗汤','连击多撑 3 秒','能装 4 单','每单 5 碗汤']},
 {id:'shield',name:'防撞护杠',icon:'🛡',cost:[100,260,520,900,1400],fx:['每局免洒 1 次','每局免洒 2 次','每局免洒 3 次','每局免洒 4 次','每局免洒 5 次']},
 {id:'tips',name:'夜市人脉',icon:'¥',cost:[200,450,850,1400,2200],fx:['每单 +6%','每单 +12%','每单 +18%','每单 +24%','每单 +30%']},
 {id:'alarm',name:'加班闹钟',icon:'⏱',cost:[180,420,800,1300,2000],fx:['开局 +2 秒','开局 +4 秒','开局 +6 秒','开局 +8 秒','开局 +10 秒']}
];
export const MAX_LV=5;
export function freshMeta(){return {wallet:0,gear:Object.fromEntries(parts.map(p=>[p.id,0])),best:0,runs:0,total:0}}
// Rider rank grows with lifetime takings and never caps; each rank nudges prices,
// traffic and the star goals up a little so the town keeps pace with the scooter.
const rankTitles=['新手骑手','街口熟脸','夜市快腿','老街飞车','湾城常客','码头传说','灯塔之光','夜市之王'];
export const rankNeed=lv=>lv<=1?0:125*(lv-1)*lv;
export function rankOf(total){let lv=1;while(total>=rankNeed(lv+1))lv++;return lv}
export const rankTitle=lv=>rankTitles[Math.min(rankTitles.length-1,lv-1)];
export function starGoals(lv){const k=1+.16*Math.min(lv-1,12);return [100,220,380].map(x=>Math.round(x*k/10)*10)}
export const comboWindow=g=>COMBO_WINDOW+(g.bag>=3?3:0);
export function upgrade(meta,id){
 const p=parts.find(p=>p.id===id);if(!p)return false;
 const price=p.cost[meta.gear[id]];
 if(price===undefined||meta.wallet<price)return false;
 meta.wallet-=price;meta.gear[id]++;return true;
}
export const capacity=g=>2+(g.bag>=1?1:0)+(g.bag>=4?1:0);
export const maxBowls=g=>3+(g.bag>=2?1:0)+(g.bag>=5?1:0);
export const multiplier=s=>Math.min(MAX_MULT,1+.5*s.combo);
export function steerFromDrag(delta,screenWidth){
 const d=clamp(delta/clamp(screenWidth*.145,43,64),-1,1);
 const v=clamp((Math.abs(d)-.085)/.915,0,1);
 return Math.sign(d)*v*(.58+.42*v);
}
function rand(s){s.seed=(s.seed*16807)%2147483647;return s.seed/2147483647}
function newOffer(s,shop,avoid){
 const choices=stops.filter(p=>p.id!==avoid);
 const dest=choices[Math.floor(rand(s)*choices.length)];
 const d=shopToStop[shop.id][dest.id];
 return {dest:dest.id,base:Math.round((4+d*.17)*s.priceK),hot:0,len:d};
}
function rand2(k){const v=Math.sin(k*12.9898)*43758.5453;return (v-Math.floor(v))*Math.PI*2}
export function fresh(meta=freshMeta(),seed=1){
 const gear={...freshMeta().gear,...meta.gear},rank=rankOf(meta.total||0);
 const s={x:0,z:43.3,heading:0,v:0,turn:0,y:0,vy:0,air:false,rank,goals:starGoals(rank),
  priceK:(1+.03*Math.min(rank-1,10))*(1+.06*gear.tips),shield:gear.shield,
  started:false,over:false,clock:RUN+2*gear.alarm,time:0,seed:seed%2147483646+1,
  cash:0,delivered:0,perfect:0,smashed:0,nearMiss:0,spilled:0,jumps:0,combo:0,comboLeft:0,bestCombo:0,
  gear,boost:0,bend:0,bendSide:0,boostLock:0,bump:0,hurt:0,
  cargo:[],seq:0,offers:{},near:[],focus:null,events:[],hotNext:9,lastTick:99,shieldUsed:0,
  cars:[],props:props.map(p=>({...p,hx:p.x,hz:p.z,y:0,vx:0,vy:0,vz:0,rx:0,rz:0,ry:rand2(p.x*7+p.z),spin:0,fly:0,down:0}))};
 for(const p of shops)s.offers[p.id]=newOffer(s,p);
 // Rank 1 has six cars; one more per rank up to twelve, a touch faster each time.
 const total=Math.min(12,5+rank),outer=Math.ceil(total*.6),pace=1+.02*Math.min(rank-1,8);
 const plan=[[0,outer,9.2*pace],[1,total-outer,8.4*pace]];
 for(const [li,n,speed] of plan)for(let i=0;i<n;i++)s.cars.push({loop:li,d:loops[li].len*i/n+rand(s)*6,speed,slow:speed,near:0,x:0,z:0,dx:1,dz:0,color:Math.floor(rand(s)*6),hit:0});
 placeCars(s,0);
 return s;
}
export function start(s){s.started=true}
function emit(s,type,data={}){s.events.push({type,...data})}

// Where the guide line points: the chosen delivery, else the nearest delivery,
// else the closest glowing shop (hot orders count as nearer).
export function activeTarget(s){
 if(s.focus&&s.cargo.some(j=>j.id===s.focus))return spot(s.cargo.find(j=>j.id===s.focus).dest);
 if(s.cargo.length){
  let best=null,bd=Infinity;for(const j of s.cargo){const d=routeDistance(j.dest,s.x,s.z,s.y);if(d<bd){bd=d;best=j}}
  return spot(best.dest);
 }
 let best=shops[0],bd=Infinity;
 for(const p of shops){const d=routeDistance(p.id,s.x,s.z,s.y)*(s.offers[p.id].hot?.55:1);if(d<bd){bd=d;best=p}}
 return best;
}
export function cycleFocus(s){
 if(s.cargo.length<2)return;
 const cur=activeTarget(s),i=s.cargo.findIndex(j=>j.dest===cur.id);
 s.focus=s.cargo[(i+1)%s.cargo.length].id;
}
function bumpCargo(s,why){
 if(s.hurt>0||!s.cargo.length)return;
 s.hurt=1.1;
 if(s.shield>0){s.shield--;s.shieldUsed++;emit(s,'shield',{left:s.shield});return}
 for(const j of s.cargo)j.bowls--;
 const lost=s.cargo.filter(j=>j.bowls<=0);
 if(lost.length){
  s.cargo=s.cargo.filter(j=>j.bowls>0);s.spilled+=lost.length;
  if(s.combo>0)emit(s,'break');s.combo=0;s.comboLeft=0;
  for(const j of lost)emit(s,'spill',{item:j.item});
  if(s.focus&&!s.cargo.some(j=>j.id===s.focus))s.focus=null;
 }else emit(s,'slosh',{why});
}
function closeOrders(s){
 const here=[...stops,...shops].filter(p=>dist(p,s)<4.3&&s.y<2.8),ids=here.map(p=>p.id);
 for(const p of here){
  if(s.near.includes(p.id))continue;
  if(stops.includes(p)){
   const filled=s.cargo.filter(j=>j.dest===p.id);
   for(const j of filled){
    const mult=multiplier(s),perfect=j.bowls>=maxBowls(s.gear);
    const pay=Math.round((j.base*(j.hot?2:1)+(perfect?4:0))*mult);
    const bonusTime=1+(perfect?1:0)+(j.hot?1:0);
    s.cash+=pay;s.delivered++;if(perfect)s.perfect++;
    s.clock+=bonusTime;s.combo++;s.comboLeft=comboWindow(s.gear);s.bestCombo=Math.max(s.bestCombo,s.combo);
    emit(s,'drop',{pay,mult,perfect,hot:!!j.hot,bonusTime,item:j.item,dest:p.id,combo:s.combo});
   }
   if(filled.length){s.cargo=s.cargo.filter(j=>j.dest!==p.id);if(s.focus&&!s.cargo.some(j=>j.id===s.focus))s.focus=null}
  }else if(s.cargo.length<capacity(s.gear)){
   const o=s.offers[p.id];
   const j={id:++s.seq,shop:p.id,dest:o.dest,base:o.base,hot:o.hot>0,item:p.item,bowls:maxBowls(s.gear),taken:s.time};
   s.cargo.push(j);
   s.offers[p.id]=newOffer(s,p,o.dest);
   if(s.comboLeft>0)s.comboLeft=Math.min(comboWindow(s.gear),s.comboLeft+2);
   emit(s,'pick',{item:j.item,dest:j.dest,hot:j.hot,shop:p.id});
  }else emit(s,'full',{shop:p.id});
 }
 s.near=ids;
}
function clock(s,dt){
 s.time+=dt;
 if(s.over)return;
 s.clock-=dt;
 if(s.comboLeft>0){s.comboLeft-=dt;if(s.comboLeft<=0){s.comboLeft=0;if(s.combo>0)emit(s,'break');s.combo=0}}
 s.hotNext-=dt;
 for(const p of shops){const o=s.offers[p.id];if(o.hot>0){o.hot-=dt;if(o.hot<=0){o.hot=0;emit(s,'cool',{shop:p.id})}}}
 if(s.hotNext<=0){
  s.hotNext=13;
  const cold=shops.filter(p=>!s.offers[p.id].hot&&dist(p,s)>20);
  if(cold.length){const p=cold[Math.floor(rand(s)*cold.length)];s.offers[p.id].hot=14;emit(s,'hot',{shop:p.id})}
 }
 const sec=Math.ceil(s.clock);
 if(s.clock<=10&&sec!==s.lastTick&&sec>0){s.lastTick=sec;emit(s,'tick',{sec})}
 if(s.clock<=0){s.clock=0;s.over=true;emit(s,'over')}
}
function placeCars(s,dt){
 for(const c of s.cars){
  const L=loops[c.loop];
  // Ease off when the scooter sits right in front of the bonnet.
  const ahead=(s.x-c.x)*c.dx+(s.z-c.z)*c.dz,side=Math.abs((s.x-c.x)*-c.dz+(s.z-c.z)*c.dx);
  const want=ahead>0&&ahead<6&&side<1.8&&s.y<1.6?c.speed*.25:c.speed;
  c.slow+=(want-c.slow)*(1-Math.exp(-dt*(want<c.slow?6:1.6)));
  if(c.hit>0){c.hit-=dt;c.slow=Math.min(c.slow,c.speed*.15)}
  c.d+=c.slow*dt;
  const p=onLoop(L,c.d);c.x=p.x;c.z=p.z;c.dx=p.dx;c.dz=p.dz;
  c.near=Math.max(0,c.near-dt);
 }
}
function traffic(s){
 for(const c of s.cars){
  if(s.y>1.7)continue;
  const rx=s.x-c.x,rz=s.z-c.z,along=rx*c.dx+rz*c.dz,across=rx*-c.dz+rz*c.dx;
  const pa=2.15+.55-Math.abs(along),pc=1.05+.55-Math.abs(across);
  if(pa>0&&pc>0){
   // Shove the scooter sideways out of the lane, towards the road centre.
   const k=Math.sign(across)||1;s.x+=-c.dz*k*pc;s.z+=c.dx*k*pc;
   if(c.hit<=0&&(s.v>2.5||c.slow>3)){
    emit(s,'crash',{x:s.x,z:s.z});s.v*=.18;s.bump=.7;s.bend=0;s.boost=0;s.boostLock=.8;c.hit=1.3;
    bumpCargo(s,'car');
   }
   continue;
  }
  if(s.v>8.5&&c.near<=0&&s.hurt<=0){
   const gap=Math.max(-pa,-pc);
   if(gap<1.35&&Math.abs(along)<3.2){
    c.near=2.5;s.nearMiss++;s.cash+=2;if(s.comboLeft>0)s.comboLeft=Math.min(comboWindow(s.gear),s.comboLeft+3);
    emit(s,'near',{x:c.x,z:c.z});
   }
  }
 }
}
function clutter(s,dt){
 for(const p of s.props){
  if(p.fly>0){
   p.fly-=dt;p.vy-=16*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.rx+=p.spin*dt;p.rz+=p.spin*.7*dt;
   if(p.y<=0){p.y=0;if(p.vy<-3){p.vy*=-.35;p.vx*=.6;p.vz*=.6}else{p.vy=0;p.vx*=.86;p.vz*=.86}}
   if(Math.abs(p.x)>bound+3||Math.abs(p.z)>bound+3){p.vx=0;p.vz=0}
   if(p.fly<=0){p.down=10;p.vx=p.vz=0}
   continue;
  }
  if(p.down>0){p.down-=dt;if(p.down<=0){p.x=p.hx;p.z=p.hz;p.y=0;p.rx=p.rz=0;emit(s,'respawn')}continue}
  if(s.y<1.4&&s.v>3&&Math.hypot(s.x-p.x,s.z-p.z)<1.15){
   const fx=Math.sin(s.heading),fz=-Math.cos(s.heading),side=(rand(s)-.5)*5;
   p.vx=fx*s.v*1.05-fz*side;p.vz=fz*s.v*1.05+fx*side;p.vy=5+s.v*.32;p.spin=(rand(s)-.5)*18;p.fly=2.2;
   s.v*=.94;s.smashed++;s.cash+=1;if(s.comboLeft>0)s.comboLeft=Math.min(comboWindow(s.gear),s.comboLeft+1.5);
   emit(s,'smash',{kind:p.kind,x:p.x,z:p.z});
  }
 }
}
function traverse(s,dx,dz){
 let x=clamp(s.x+dx,-bound,bound),z=clamp(s.z+dz,-bound,bound);
 let hit=Math.abs(x-(s.x+dx))+Math.abs(z-(s.z+dz))>.01;
 for(const o of obstacles){
  if(s.y>o.h+.08)continue;
  const hw=o.w*.5+.52,hd=o.d*.5+.52,ox=x-o.x,oz=z-o.z;
  if(Math.abs(ox)>=hw||Math.abs(oz)>=hd)continue;
  if(hw-Math.abs(ox)<hd-Math.abs(oz))x=o.x+(ox>=0?1:-1)*hw;
  else z=o.z+(oz>=0?1:-1)*hd;
  hit=true;
 }
 if(wet(x,z)&&!allowedPier(x,z)&&s.y<.75){
  if(!wet(s.x,z)||allowedPier(s.x,z))x=s.x;
  else if(!wet(x,s.z)||allowedPier(x,s.z))z=s.z;
  else {x=s.x;z=s.z}
  hit=true;
 }
 if(floorAt(x,z)>s.y+.80){
  if(floorAt(s.x,z)<=s.y+.80)x=s.x;
  else if(floorAt(x,s.z)<=s.y+.80)z=s.z;
  else {x=s.x;z=s.z}
  hit=true;
 }
 if(hit&&s.bump<=0&&s.v>4){
  // Only a full-speed smack into a wall shakes the soup.
  const hard=s.v>.8*cruise*(1+.05*s.gear.motor);
  emit(s,'bump',{hard});s.v*=.72;s.bump=.45;s.bend=0;s.boost=0;s.boostLock=.65;
  if(hard)bumpCargo(s,'wall');
 }
 s.x=x;s.z=z;
}
function ride(s,dt,input){
 const held=input.gas&&!s.over,steer=clamp(input.steer||0,-1,1);
 s.turn+=(steer-s.turn)*(1-Math.exp(-dt*(held?13+1.5*s.gear.tyres:18)));
 const hard=Math.abs(s.turn);
 s.boost=Math.max(0,s.boost-dt);s.boostLock=Math.max(0,s.boostLock-dt);
 if(!held||s.air||s.bump>0){s.bend=0}
 else if(hard>.48&&s.v>5.5&&s.boostLock===0){
  if(s.bendSide!==Math.sign(s.turn))s.bend=0;
  s.bendSide=Math.sign(s.turn);s.bend=Math.min(1,s.bend+dt*hard*1.7*(1+.12*s.gear.tyres));
 }else if(hard<.22&&s.bend>0){
  if(s.bend>=.55){s.boost=1.15+.25*s.gear.tyres;s.boostLock=s.boost+.45;emit(s,'boost')}
  s.bend=0;
 }
 const target=held?(cruise*(1+.05*s.gear.motor)+(s.boost>0?5.2:0))*(1-.22*hard-.29*hard**3):0;
 const response=held?(target<s.v?3.2:(1.9*(1+.15*s.gear.motor))+(s.boost>0?1:0)):(s.over?1.6:3.8);
 s.v+=(target-s.v)*(1-Math.exp(-dt*response));
 if(s.v<.035)s.v=0;
 s.heading=angle(s.heading+s.turn*(2.32+.08*s.gear.tyres-.55*clamp(s.v/cruise,0,1))*clamp(s.v/2,0,1)*dt*(s.air?.65:1));
 const lastX=s.x,lastZ=s.z;
 traverse(s,Math.sin(s.heading)*s.v*dt,-Math.cos(s.heading)*s.v*dt);
 for(const r of [routes[0],routes[1]]){
  const lip=r.id==='roof'?20.5:r.run+r.flat,prev=local(r,lastX,lastZ),now=local(r,s.x,s.z);
  if(!s.air&&prev.t<=lip&&now.t>lip&&Math.abs(now.n)<r.width*.5&&s.v>6){
   s.vy=r.id==='roof'?4.8:4.3;s.air=true;s.jumps++;s.cash+=3;
   if(s.comboLeft>0)s.comboLeft=Math.min(comboWindow(s.gear),s.comboLeft+3);
   emit(s,'jump',{route:r.id});
  }
 }
 const h=floorAt(s.x,s.z);
 if(!s.air&&s.y-h>.15){s.air=true;s.vy=0}
 if(s.air){
  s.vy-=13.8*dt;s.y+=s.vy*dt;
  if(s.y<=h){s.y=h;s.air=false;s.vy=0;emit(s,'land')}
 }else{s.y=h}
 if(s.y<=.01&&wet(s.x,s.z)&&!allowedPier(s.x,s.z)){
  const r=routes[1],p=local(r,s.x,s.z),n=clamp(p.n,-4.6,4.6);
  s.x=r.x+r.dx*p.t-r.dz*n;s.z=r.z+r.dz*p.t+r.dx*n;s.v*=.7;
 }
 s.bump=Math.max(0,s.bump-dt);s.hurt=Math.max(0,s.hurt-dt);
}
export function advance(s,dt,input={gas:false,steer:0}){
 if(!s.started||!Number.isFinite(dt)||dt<=0)return;
 const seconds=Math.min(dt,.1),steps=Math.ceil(seconds/(1/90)),slice=seconds/steps;
 for(let i=0;i<steps;i++){
  clock(s,slice);ride(s,slice,input);placeCars(s,slice);traffic(s);clutter(s,slice);
  if(!s.over)closeOrders(s);
 }
}
export function rating(cash,goals){return goals.filter(t=>cash>=t).length}
// Fold a finished run into the saved garage / record / rank.
export function bank(meta,s){
 const before=rankOf(meta.total||0);
 meta.wallet+=s.cash;meta.total=(meta.total||0)+s.cash;meta.runs++;
 const record=s.cash>meta.best;if(record)meta.best=s.cash;
 const after=rankOf(meta.total);let bonus=0;for(let lv=before+1;lv<=after;lv++)bonus+=40*lv;
 meta.wallet+=bonus;
 return {record,before,after,bonus};
}
