(function(root){
'use strict';
const dt=.02,duration=40,length=240,limit=5.15,max=30,cool=3.35;
const names=['莓莓','阿可','薄荷','布丁','桃子','阿金','奶糖','蓝莓','豆沙','星宝'],titles=['草莓甜心街','可可工坊','婚礼花园'];
const {abs,sin,sign,min}=Math,clamp=(x,a,b)=>Math.max(a,min(b,x));
function rand(s){return (s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296}
const worlds=['草莓甜心镇','巧克力工厂','冰淇淋海岛','糖果嘉年华','皇家婚礼花园','云端甜品王国'];
const traits=['收集草莓，躲开拳套','可可传送带 · 随箭头移动','冰面打滑 · 海浪横推','彩色跳板 · 礼盒雨','躲开花束 · 双倍蛋糕','浮空跳板 · 彩虹移动带'];
const shops=['草莓小摊','莓果蛋糕屋','双层甜品馆','皇家甜品店','梦幻甜品城堡','云端蛋糕王国'];
const rounds=['欢乐开场','抢糖高手','道具狂欢','皇冠争夺','世界决赛'];
const sets=['草莓甜心','黑森林之梦','抹茶花园','独角兽派对','水晶婚礼','皇家黄金盛宴','银河星空'];
const tabs=['蛋糕胚','奶油','夹心','顶饰','托盘','帽子','围裙','发型','背饰'];
const catalog=[
 ['香草','可可','抹茶','彩虹','冰蓝','红丝绒','星夜'],
 ['鲜奶','焦糖','薄荷','樱粉','雪霜','流金','星云'],
 ['草莓','巧克力','青提','蝴蝶结','水晶','金星','小行星'],
 ['大草莓','松露塔','嫩芽兔','独角兽','蓝晶冠','金王冠','土星环'],
 ['瓷盘','胡桃木','青瓷','棉花糖','水晶盘','帝王金','繁星'],
 ['主厨帽','可可熊','抹茶兔','彩虹角','蓝晶','金冠','星星'],
 ['莓果','巧克力','青柠','樱花','冰蓝','黑金','银河'],
 ['栗色','黑茶','薄荷','蜜桃','银灰','蜂蜜','靛蓝'],
 ['无','曲奇','绿叶','蝴蝶结','晶翼','金翼','星环']];
const prices=[0,380,680,1280,2280,3680,5880],fees=[60,150,300,550,900],skills=['强力拳套','平衡大师','甜点吸力','奶油护甲'];
const cost=(i,j)=>prices[j]*[.2,.15,.15,.35,.15,.1,.15,.05,.15][i];
const owns=(d,t,j)=>j===0||d.bag.includes(t*10+j);
function bill(d,parts){
 if(!Array.isArray(parts)||parts.length!==9)return null;
 let ids=[],price=0;
 for(let t=0;t<9;t++){
  let j=parts[t];if(!Number.isInteger(j)||!catalog[t][j])return null;
  if(!owns(d,t,j)){ids.push(t*10+j);price+=Math.round(cost(t,j))}
 }
 return {ids,price}
}
function wear(d,parts){
 const b=bill(d,parts);if(!b||b.price>d.coins)return false;
 d.coins-=b.price;d.bag.push(...b.ids);d.parts=parts.slice();return true
}
function buy(d,i){
 const fee=fees[d.levels[i]];if(!Number.isInteger(i)||!(d.coins>=fee))return false;
 d.coins-=fee;d.levels[i]++;return true
}
function profile(a={}){
 const n=(x,m)=>clamp(Math.floor(+x||0),0,m);
 const level=n(a?.level,29),season=n(a?.season,9999),open=season?5:Math.floor(level/5);
 const d={level,season,open,coins:n(a?.coins,1e9),best:n(a?.best,30),levels:skills.map((_,i)=>n(a?.levels?.[i],5)),bag:Array.isArray(a?.bag)?[...new Set(a.bag.filter(x=>Number.isInteger(x)&&x>=1&&x<=86&&x%10>0&&x%10<7))]:[],parts:Array(9).fill(0)};
 if(bill(d,a?.parts)?.price===0)d.parts=a.parts.slice();
 if(d.best&&bill(d,a?.showcase)?.price===0)d.showcase=a.showcase.slice();
 return d
}
function spec(d,q){
 const free=!!q&&Number.isInteger(q.world)&&q.world>=0&&q.world<=d.open&&Number.isInteger(q.r)&&q.r>=0&&q.r<5;
 const world=free?q.world:Math.floor(d.level/5),r=free?q.r:d.level%5;
 return {world,r,free,count:6+r,goal:[4,4,3,2,1][r],cap:[18,21,24,26,28,30][world],level:d.level,season:d.season}
}
function settle(s,d){
 if(s.paid||s.phase!=='end')return null;
 s.paid=true;
 const p=s.players[0],rank=place(s,0),pass=rank<=s.cfg.goal&&p.score>0&&p.moves>=1,win=pass&&!s.cfg.free,final=win&&s.cfg.r===4;
 const bonus=(win?40:0)+(rank===1&&pass?60:0)+(final&&!d.season?200:0);
 d.coins+=bonus+p.earned;
 if(p.score>d.best){d.showcase=d.parts.slice();d.best=p.score}
 if(win){d.level=(d.level+1)%30;if(!d.level)d.season++;d.open=d.season?5:Math.floor(d.level/5)}
 return {rank,pass,final,bonus,total:bonus+p.earned}
}
const gifts=['巨型拳套','奶油护盾','甜点磁铁','辣椒暴走'];
function path(s){
 const a=s.objects,r=()=>rand(s),starts=[-1.46,1.46,-4.34,4.34,0,2.94,-2.94,-5.1,5.1,.71],lanes=[-4.8,-2.4,0,2.4,4.8];
 const add=(kind,x,z,amp=0,phase=0)=>a.push({id:s.uid++,kind,x,z,base:x,amp,phase,used:0});
 for(let x of starts.slice(0,5))add('cake',x,6.75);
 add('cake',0,12);add('cake',-4.6,13.7);add('cake',4.6,13.7);
 add('glove',-1.64,20);add('glove',1.64,20);
 for(let n=0;n<25;n++){
  const z=27+n*8.54,idx=Math.floor(r()*5),side=r()<.5?-1:1,late=z>154;
  if([5,14,22,24].includes(n)){
   add('gold',lanes[idx],z);
   if(n===5)add('cake',lanes[(idx+2)%5],z+.32)
  }else if(n%2===0||n===9){
   add('cake',lanes[idx],z);if(n%6===0)add('cake',lanes[(idx+2+Math.floor(r()*2))%5],z+.44);
   if(n===2)add('cake',lanes[idx],z+2.37)
  }else if(n%6===3||n===19){
   add('roll',side*1.98,z,1.84,r()*6.28);
   if(late)add('syrup',-side*3.75,z+.12)
  }else{
   add(n%6===1?'syrup':'glove',lanes[idx],z);
   add('glove',lanes[(idx+2)%5],z+.12);
   if(n>16&&idx!==3)add('cake',lanes[(idx+3)%5],z)
  }
 }
 const {world:w,r:round}=s.cfg;
 for(let i=0;i<22;i++){
  const z=23+i*9.65;
  for(let j=0;j<(i%2||round>2?2:1);j++)add(w===4&&i%3===1||z>190&&j===1?'gold':'cake',lanes[(i*3+j*2+round)%5],z+j*.86);
  if(w>0&&i%3===2)add(w>3?'gold':'cake',lanes[(i+1)%5],z+2);
  if(i%4===1||w===3&&i%2===0||round===2&&i%4===3)add('gift',lanes[(i+2)%5],z+3.66);
  if(i%4===2&&w>0)add(['','belt','wave','jump','bouquet','jump'][w],(i%8===2?-1:1)*2.5,z+4.8);
  if(w===5&&i%4===0)add('belt',i%8?-2:2,z+3);
 }
 add('super',0,228);
 return starts
}
function start(seed=1,d=profile(),quick=null){
 const cfg=spec(d,quick);
 const s={cfg,king:-1,hold:0,seed,tick:0,t:0,dist:0,speed:5.1,phase:'race',finish:0,seq:0,uid:0,events:[],players:[],order:[],objects:[]};
 const starts=path(s);
 for(let i=0;i<cfg.count;i++){
  const x=starts[i];
  const row=i===0?.5:i%2?-.16:-.62, lv=i?[0,0,0,0]:d.levels.slice();
  s.players.push({i,x,row,z:row,lv,moves:0,inputAt:-1,earned:0,power:0,bubble:0,mag:0,fire:0,jump:0,flow:0,vx:0,tx:x,score:3,tilt:0,w:0,shield:0,cd:0,dash:0,dir:0,stun:0,slip:0,hits:0,lost:0,got:0,stolen:0,peak:3,last:-2,ai:{next:1.64+rng(i),home:x,skill:.49+.054*cfg.world+.035*cfg.r+.04*min(cfg.season,4)+rand(s)*.16,aggro:[.04,.028,.23,.059,.045,.143,.17][i%7]+.012*cfg.world}})
 }
 function rng(i){return i*.063}
 return s
}
function note(s,type,p,b=-1,x=p.x,n=0){s.events.push({id:++s.seq,t:s.t,type,a:p.i,b,x,n});if(s.events.length>18)s.events.shift()}
function place(s,i){return 1+s.players.filter(p=>p.score>s.players[i].score).length}
function target(s,p){
 let near=-1,best=4.08;
 for(const q of s.players){
  if(q===p||q.i===p.i||q.shield>0||q.score===0||q.stun>0)continue;
  if(q.jump)continue;const d=abs(q.x-p.x);
  if(d<best){best=d;near=q.i}
 }
 return near
}
function ready(p){return p.cd<=0&&p.stun<=0&&p.dash<=0}
function steer(s,i,x,dash=false){
 const p=s.players[i];if(!p||s.phase!=='race'||!Number.isFinite(x))return;
 if(!i&&(dash||abs(x-p.x)>.34)&&s.t-p.inputAt>.5){p.moves++;p.inputAt=s.t}
 p.tx=clamp(x,-limit,limit);
 if(!dash||!ready(p))return;
 const k=target(s,p);
 if(k<0)return;
 p.dir=sign(s.players[k].x-p.x)||1;
 p.dash=.29;p.cd=cool-.25*p.lv[0];p.vx=p.dir*14.6;
 p.w-=p.dir*(1.92+.26*p.score);p.tx=clamp(s.players[k].x+p.dir*.66,-limit,limit);
 note(s,'dash',p,k)
}
function lose(s,p,reason,dir=0,by=-1){
 if(p.shield>0||p.score<1)return;
 if(p.bubble&&reason!=='tip'){p.bubble=0;p.shield=.8;note(s,'block',p);return}
 const a=s.players[by],amount=min(p.score,a?.power?3:1);
 if(a){a.power=0;a.earned+=8+(p.i===s.king?10:0)}
 p.score-=amount;p.lost+=amount;p.stun=reason==='tip'?.17:.31;p.shield=1.42+.156*p.lv[3];p.dash=0;
 p.vx=dir*(reason==='hit'?8:4.4);p.tx=clamp(p.x+dir*1.02,-limit,limit);
 p.tilt=clamp(p.tilt,-.55,.55);p.w=-p.tilt*3.6;
 const dx=dir||sign(p.tilt)||1;
 const side=reason==='hit'?-dx:dx;
 let x=p.x+side*(reason==='hit'?2.38:3.12);
 if(abs(x)>limit)x=p.x-side*2.68;
 x=clamp(x,-limit,limit);
 if(s.dist<length-4.8)for(let j=0;j<amount;j++){
  s.objects.push({kind:'drop',id:s.uid++,x:clamp(x+(j===2?-1:j)*1.75,-limit,limit),z:min(length-1,s.dist+j*.5+(reason==='tip'?4.42:5.88)),from:p.i,born:s.t,used:0,orig:p.x,height:p.score})
 }
 note(s,reason,p,by,p.x,amount)
}
function collect(s,p,o){
 if(o.kind==='gift'){
  let k=Math.floor(rand(s)*4);o.used=1023;p[['power','bubble','mag','fire'][k]]=[1,1,4,5][k];note(s,'gift',p,-1,p.x,k);return
 }
 const amount=min(s.cfg.cap-p.score,o.kind==='super'?3:o.kind==='gold'?2:1);if(!amount)return;
 p.score+=amount;p.got+=amount;p.peak=Math.max(p.peak,p.score);p.last=s.t;
 if(o.kind==='drop'&&o.from!==p.i)p.stolen++;
 p.earned+=o.kind==='gold'||o.kind==='super'||o.kind==='drop'&&o.from!==p.i?5:o.kind==='drop'?0:2;
 o.used=1023;note(s,amount>1?'gold':o.kind==='drop'?(o.from===p.i?'save':'steal'):'cake',p,o.from??-1,o.x,amount)
}
const food=o=>o.kind==='super'||o.kind==='gift'||o.kind==='drop'||o.kind==='cake'||o.kind==='gold';
function center(o,t){return o.kind==='roll'?o.base+o.amp*sin(t*2.01+o.phase):o.x}
const width=o=>['jump','belt','wave'].includes(o.kind)?2:o.kind==='roll'?2.04:o.kind==='syrup'?1.27:1.12;
function driveAI(s,p,level){
 let a=p.ai;if(p.dash>0||p.stun>0||s.t<a.next)return;
 const r=()=>rand(s),k=level||a.skill;
 a.next=s.t+(.197+r()*.24)/k;
 let near=target(s,p),want=near>=0&&s.t>3.85&&abs(p.tilt)<.57&&ready(p)&&r()<a.aggro*.87*(s.king===near?2.2:1);
 let goal=p.tx,top=-1e6;
 // The collector chases loose slices and leaves the outside lanes open.
 if(!level&&p.i%5===2&&s.king>=0&&s.king!==p.i&&r()<.4){steer(s,p.i,s.players[s.king].x,want);return}
 if(!level&&p.i%5===1&&p.score<s.cfg.cap&&r()<k*.68){
   let closest=null,distance=8;
   for(const o of s.objects){
     if(o.used===1023||!food(o)||o.z<s.dist+.15||o.z>s.dist+8.2)continue;
     const effort=abs(p.x-o.x)+(o.kind==='gold'?-1:0);
     if(effort<distance){distance=effort;closest=o}
   }
   if(closest){steer(s,p.i,closest.x+(r()-.5)*.53,want&&r()<.43);return}
 }
 for(const x of [-4.82,-3.46,-2.4,-1.29,0,1.29,2.4,3.46,4.82,p.x]){
   let weight=-abs(x-p.x)*.59-abs(x-a.home)*.16+r()*2.3/k;
   for(const q of s.players)if(q!==p&&abs(x-q.x)<1.3)weight-=1.25;
   for(const o of s.objects){
    const d=o.z-s.dist;if(d<-.18||d>11.3*k||o.used&(1<<p.i))continue;
    const dx=abs(x-center(o,s.t+d/s.speed));
    if(food(o)){
     if(p.score<s.cfg.cap&&dx<1.05&&abs(x-p.x)<d*1.05+.55)
      weight+=(o.kind==='super'?16:o.kind==='drop'&&p.i%5===3?12:o.kind==='gold'?9:5)*(1-d*.044)*(1-.33*dx);
    }else if(dx<width(o)+.24)weight-=6.65*k*(1-d*.036)
   }
   if(weight>top){top=weight;goal=x}
 }
 const off=(r()-.5)*1.297/k;
 steer(s,p.i,goal+off,want)
}
function move(s,p){
 for(const key of ['cd','stun','slip','shield','mag','fire','jump','flow'])p[key]=Math.max(0,p[key]-dt*(key==='cd'?(p.fire?2:1)*(s.t>=32?1.6:1):1));
 const last=p.vx;
 if(p.stun>0)p.vx*=.942;
 else if(p.dash>0)p.vx=p.dir*14.6;
 else{
  const next=clamp((p.tx-p.x)*(p.slip?4.4:7.47),-7.89,7.89);
  p.vx+=(next-p.vx)*(p.slip?.059:s.cfg.world===2?.112:.188);
 }
 p.x=clamp(p.x+dt*(p.vx+(p.flow?p.flowDir*3:0)),-limit,limit);
 if(abs(p.x)>=limit&&p.vx*p.x>0)p.vx=0;
 if(p.stun<=0&&p.dash<=0)p.w-=(p.vx-last)*(.284+.049*min(p.score,15))*(1-.07*p.lv[1]);
 p.w+=(-27*p.tilt-4.9*p.w)*dt;p.tilt+=p.w*dt;
 if(abs(p.tilt)>1&&p.shield<=0&&p.score>0)lose(s,p,'tip',sign(p.tilt));
 p.tilt=clamp(p.tilt,-1.11,1.11);
 p.z+=(p.row+(p.dash?-.5:p.stun?.552:.17*sin(3.77*s.t+p.i*2.17))-p.z)*.125
}
function bump(s,p,q){
 if(p.jump||q.jump||p.dash<=0||q.shield>0||q.score<1||q.stun>0||p.dir*(q.x-p.x)<-.46)return;
 if(q.dash>0&&p.dir!==q.dir){
  lose(s,p,'hit',-p.dir,q.i);lose(s,q,'hit',-q.dir,p.i);p.dash=q.dash=0;return
 }
 p.hits++;p.dash=0;p.vx=-2.48*p.dir;p.tx=clamp(p.x-.56*p.dir,-limit,limit);
 p.w+=p.dir*(4.38+min(p.score,15)*.668);
 lose(s,q,'hit',p.dir,p.i)
}
function step(s,humans=[0]){
 if(s.phase==='end')return;
 if(s.phase==='outro'){if(++s.finish>=113)s.phase='end';return}
 s.t=++s.tick*dt;s.speed=5.1+.045*s.t;s.dist=min(length,5.1*s.t+.0225*s.t*s.t);
 for(const p of s.players)if(!humans.includes(p.i))driveAI(s,p);
 for(const p of s.players)move(s,p);
 for(let i=0;i<s.players.length;i++)for(let j=0;j<i;j++){
  let p=s.players[i],q=s.players[j],d=p.x-q.x;
  if(abs(d)<1.55){bump(s,p,q);bump(s,q,p)}
  if(abs(d)<1.22){
    let push=(sign(d)||1)*(1.22-abs(d))*.394;
    const pass=(p.tx-q.x)*d<-.05||(q.tx-p.x)*d>.05||abs(p.vx-q.vx)>5.3;
    if(pass)push*=.035;
    p.x=clamp(p.x+push,-limit,limit);q.x=clamp(q.x-push,-limit,limit);
    if(abs(d)<1.58){p.z+=(i%2?.09:-.09);q.z-=(i%2?.09:-.09)}
  }
 }
 for(const p of s.players){
  p.dash=Math.max(0,p.dash-dt);p.z=clamp(p.z,-.92,.88)
 }
 for(const o of s.objects){
  const d=o.z-s.dist;
  if(d>1.61||d< -1.7||o.used===1023)continue;
  o.x=center(o,s.t);
  let nearest=null,best=4;
  for(let j=0;j<s.players.length;j++){
   const p=s.players[(j+o.id)%s.players.length],dx=p.x-o.x;
   if(o.used&(1<<p.i))continue;
   if(food(o)){
    if((p.score>=s.cfg.cap&&o.kind!=='gift')||p.stun>.02||abs(d)>(p.mag?1.15:.68)||abs(dx)>(o.kind==='drop'?.802:1.075)*(p.mag?2.5:1+.1*p.lv[2])||abs(dx)>=best)continue;
    best=abs(dx);nearest=p;
   }else if(abs(d+p.z)<.74&&abs(dx)<width(o)){
    o.used|=1<<p.i;
    if(o.kind==='belt'){p.flow=.96;p.flowDir=-sign(o.x);continue}
    if(o.kind==='jump'){p.jump=s.cfg.world===5?1.9:1;note(s,'bounce',p);continue}
    if(p.jump)continue;
    if(o.kind==='wave'){p.slip=1;p.vx=-sign(o.x)*13;continue}
    if(o.kind==='syrup'&&p.shield<=0){
      p.slip=1.075;p.w+=sign(dx||1)*2.89;note(s,'slip',p)
    }else if(o.kind!=='syrup')lose(s,p,'smash',sign(dx||1))
   }
  }
  if(nearest)collect(s,nearest,o)
 }
 let leader=s.players[s.king]||s.players[0];
 for(let p of s.players)if(p.score>leader.score)leader=p;
 const king=leader.score>3?leader.i:-1;
 if(king!==s.king){s.hold=0;s.king=king}
 if(king>=0&&++s.hold>=250){s.hold=0;leader.earned+=8;note(s,'royal',leader)}
 if(s.tick%50===0)s.objects=s.objects.filter(o=>o.z>s.dist-9&&o.used!==1023);
 if(s.tick>=duration/dt){
   s.phase='outro';s.dist=length;s.order=s.players.slice().sort((a,b)=>b.score-a.score).map(p=>p.i);
   note(s,'finish',s.players[s.order[0]])
 }
}
function view(s){
 const players=s.players.map(({ai,tx,w,dir,...data})=>{
  for(let k of Object.keys(data))data[k]=Math.round(data[k]*1000)/1000;return data
 });
 return {cfg:s.cfg,king:s.king,t:s.t,dist:s.dist,speed:s.speed,phase:s.phase,finish:s.finish,order:s.order,players,events:s.events.slice(),objects:s.objects.filter(o=>o.z>s.dist-7&&o.z<s.dist+39&&o.used!==1023).map(o=>({...o,x:center(o,s.t)}))}
}
const R={worlds,traits,shops,rounds,sets,tabs,catalog,prices,fees,skills,cost,owns,bill,wear,buy,profile,spec,settle,gifts,dt,duration,length,limit,max,cool,names,titles,clamp,start,place,target,ready,steer,food,center,width,driveAI,step,view};
if(typeof module!=='undefined'&&module.exports)module.exports=R;else root.Cake=R
})(globalThis);
