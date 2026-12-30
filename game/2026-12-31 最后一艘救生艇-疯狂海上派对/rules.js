(function(root){
'use strict';
const {abs,cos,sin,sign,min,max,hypot,PI}=Math,dt=.02,T=42,tau=PI*2;
const clamp=(x,a,b)=>max(a,min(b,x)),dist=(a,b)=>hypot(b.x-a.x,b.z-a.z);
const rand=s=>(s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296;
const names=["船长","珊瑚","青柠","热橙","海盐","棉花","小鲸","阿浪","贝壳","夜航","椰子","海风"];
const worlds=['阳光度假岛','海盗藏宝湾','极地冰川','火山群岛','深海巨兽','百慕大风暴'],shops=['海风栈桥','阳光小屋','海盗藏宝港','游艇俱乐部','私人度假岛','皇家海上乐园'];
const traits=['行李暴雨 · 躲浪','海盗炮击 · 夺金','冰面打滑 · 冰山','火山落石 · 喷泉','巨型章鱼 · 鲨鱼','龙卷风 · 超级海啸'];
const counts=[6,8,9,10,12],rounds=['欢乐出航','超载危机','道具争夺','极限风暴','船长决战'];
const sets=['经典艇','漂流木筏','小黄鸭','西瓜派对','鲨鱼快艇','海盗战舰','皇家游艇','东方龙舟','银河飞碟'];
const tabs=['船体','配色','船首','甲板','船旗','尾迹','发型','帽子','上衣','救生衣','背饰','泳圈','表情'];
const catalog=[sets,['琥珀','胡桃','柠黄','西瓜红','冰蓝','暗夜','白金','朱砂','紫电'],['无','船锚','鸭头','西瓜','鲨鱼','骷髅','皇冠','神龙','飞碟'],['木板','竹纹','波点','瓜瓤','鱼骨','海盗','大理石','金鳞','霓虹'],['星星','海风','爱心','西瓜','闪电','骷髅','皇冠','烈日','星球'],['浪花','泡泡','金星','彩虹','冰晶','火花','流金','烈焰','电光'],
['栗色','茶棕','蜂蜜','樱粉','冰蓝','暗夜','银发','朱红','紫罗兰'],['船长','水手','小鸭','瓜皮','鲨鱼','海盗','金冠','龙角','宇航'],['绯红','海蓝','金黄','西瓜','冰雪','黑帆','纯白','赤金','银河'],['橙红','钴蓝','鹅黄','蜜桃','薄荷','暗紫','白金','朱红','紫电'],['无','木锚','小翅膀','蝴蝶结','鱼鳍','骷髅','天使翼','龙翼','星环'],['无','蓝白','橙黄','西瓜','薄荷','黑金','白金','火焰','霓虹'],['微笑','开心','眨眼','惊讶']];
const skills=['大力水手','防滑战靴','弹跳能力','快速救援','平衡系统','浮力系统','防浪系统'],fees=[60,140,290,520,880],prices=[0,380,880,1280,1880,2880,4880,6880,9880];
const clean=(v,alt)=>Array.from(String(v||'').replace(/[<>\u0000-\u001f]/g,'').trim()).slice(0,9).join('')||alt;
const cost=(i,j)=>i<6?prices[j]*[.45,.1,.2,.1,.05,.1][i]:[0,40,80,140,240,380,560,720,960][j];
const owns=(d,t,j)=>j===0||d.bag.includes(t*10+j);
function bill(d,parts){
 if(!Array.isArray(parts)||parts.length!==13)return null;
 let ids=[],price=0;
 for(let t=0;t<13;t++){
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
 const d={level,season,open,coins:n(a?.coins,1e9),best:n(a?.best,9999),levels:skills.map((_,i)=>n(a?.levels?.[i],5)),bag:Array.isArray(a?.bag)?[...new Set(a.bag.filter(x=>Number.isInteger(x)&&x>=1&&x<=123&&x%10>0&&x%10<9))]:[],parts:Array(13).fill(0)};
 if(bill(d,a?.parts)?.price===0)d.parts=a.parts.slice();
 d.ship=clean(a?.ship,'乘风号');d.nick=clean(a?.nick,'船长');d.record=[0,1,2].map(i=>n(a?.record?.[i],999));
 if(!a?.bag)d.bag=[61,71,81,91,121,122];
 return d
}
function spec(d,q){
 const free=!!q&&Number.isInteger(q.world)&&q.world>=0&&q.world<=d.open&&Number.isInteger(q.r)&&q.r>=0&&q.r<5;
 const world=free?q.world:Math.floor(d.level/5),r=free?q.r:d.level%5;
 return {ship:d.ship,world,r,free,count:counts[r],goal:[4,4,3,2,1][r],boats:r>=2?3:2,level:d.level,season:d.season}
}

function settle(s,d){
 if(s.paid||s.phase!=='end')return null;
 s.paid=true;
 const p=s.players[0],rank=place(s,0),active=p.inputs>=2||p.a+p.b>0,pass=active&&rank<=s.cfg.goal,win=pass&&!s.cfg.free,final=win&&s.cfg.r===4;
 const bonus=(win?40:0)+(rank===1&&pass?80:0)+(final&&!d.season?250:0)+(active&&!s.boats[0].flips?30:0)+(active&&p.stay>=500?15:0);
 const total=active?bonus+p.earned:0;
 d.coins+=total;d.best=max(d.best,p.score);d.record=[p.a,Math.floor(p.longest/50),p.chainBest].map((v,i)=>max(d.record[i],v));
 if(win){d.level=(d.level+1)%30;if(!d.level)d.season++;d.open=d.season?5:Math.floor(d.level/5)}
 return {rank,pass,active,final,bonus,total}
}
const hazards=['金币雨','行李暴雨','鲨鱼撞船','章鱼拍击','鲸鱼喷泉','龙卷风','甲板结冰','救生圈','海盗炮击','超级海啸','火山落石','浮冰撞击'];
const decks=[[1,7,0,2],[8,0,1,2],[6,11,7,0],[10,4,1,9],[3,4,2,0],[5,9,3,8]];
function note(s,type,p,n=0,x=p.x,z=p.z){
 s.events.push({id:++s.seq,t:s.t,type,a:p.i,n,x,z});if(s.events.length>20)s.events.shift()
}
function place(s,i){return 1+s.players.filter(p=>p.score>s.players[i].score).length}
function steer(s,i,x,z,act=0){
 if(s.phase!=='race'||!s.players[i]||!Number.isFinite(x+z))return;
 const p=s.players[i],u=max(1,hypot(x,z));p.dx=x/u;p.dz=z/u;
 if((act||u>=1&&hypot(x,z)>.2)&&s.t>p.lastInput+.36){p.lastInput=s.t;p.inputs++}
 if(act)p.act=act
}
function walk(p,speed,acc=.21){
 const f=p.stun?0:speed;
 p.vx+=(p.dx*f-p.vx)*(p.stun?.054:acc);
 p.vz+=(p.dz*f-p.vz)*(p.stun?.054:acc);
 p.x+=dt*p.vx;p.z+=dt*p.vz;
 if(f&&hypot(p.dx,p.dz)>.05)p.angle=Math.atan2(p.dx,p.dz)
}
function start(seed=1,d=profile(),quick=null){
 const s={cfg:spec(d,quick),lv:d.levels.slice(),seed,t:0,tick:0,phase:'race',finish:0,seq:0,events:[],order:[],players:[]};
 for(let i=0;i<s.cfg.count;i++)s.players.push({i,inputs:0,lastInput:-1,earned:0,stay:0,dry:0,longest:0,chain:0,chainBest:0,lastHit:-3,x:0,z:0,y:0,vx:0,vz:0,dx:0,dz:0,act:0,angle:0,score:0,a:0,b:0,stun:0,shield:0,cd:0,jump:0,air:0,swipe:0,ai:0,flair:rand(s)});
 setup(s);return s
}
function step(s,humans=[0]){
 if(s.phase==='end')return;
 if(s.phase==='outro'){if(++s.finish>=98)s.phase='end';return}
 s.t=++s.tick*dt;
 for(let p of s.players){
   for(let k of ['stun','shield','cd','jump','swipe'])p[k]=max(0,p[k]-dt);
   if(!humans.includes(p.i)&&s.t>=p.ai){p.ai=s.t+(.21+rand(s)*.22)/(1+.05*s.cfg.world+.04*s.cfg.r+.05*min(s.cfg.season,3));think(s,p)}
 }
 play(s);for(let p of s.players)p.act=0;
 if(s.tick>=T*50||s.done){
  s.phase='outro';s.order=s.players.slice().sort((a,b)=>b.score-a.score).map(p=>p.i);note(s,'finish',s.players[s.order[0]])
 }
}
function view(s){
 const players=s.players.map(({ai,dx,dz,flair,act,...q})=>{
   for(let k of Object.keys(q))if(typeof q[k]==='number')q[k]=Math.round(q[k]*1000)/1000;return q
 });return {...s,players,events:s.events.slice(),...packet(s)}
}
function closest(list,p,valid,limit=Infinity){
 let found=null;for(let o of list){if(o.i===p.i||!valid(o))continue;let d=dist(p,o);if(d<limit){found=o;limit=d}}return found
}
function go(s,p,x,z,act=0){steer(s,p.i,(x-p.x)*1.7,(z-p.z)*1.7,act)}
function setup(s){
 s.boats=Array.from({length:s.cfg.boats},(_,i)=>({z:2.65-i*5.3,r:0,w:0,h:0,until:[99,30,18][i],flip:0,flips:0,stress:0,cool:0,listing:false}));
 s.cases=[];s.coins=[];s.wave=6;s.side=1;s.wind=0;s.uid=0;
 for(let p of s.players){
  let boat=p.i%s.cfg.boats,j=Math.floor(p.i/s.cfg.boats);
  Object.assign(p,{x:[0,-2.88,2.88,1.53][j],z:s.boats[boat].z+(j===3?-1:.18),boat,wet:0,last:-1,push:0,safe:0,falls:0,time:0})
 }
 for(let i=0;i<s.boats.length;i++)luggage(s,i,i?-1.42:1.39,.69);
 const deck=decks[s.cfg.world].slice();s.plan=[9.5,21,37].map((at,j)=>{
 const id=deck.splice(Math.floor(rand(s)*deck.length),1)[0];
 return {at,id,x:(rand(s)<.5?-1:1)*(1.05+rand(s)*2.3),fired:false}
 });
 s.plan.sort((a,b)=>a.at-b.at);
 s.ice=0;s.rings=0;s.storm=null;
}
function luggage(s,b,x,z){s.cases.push({b,x,z:z+s.boats[b].z,id:s.uid++,born:s.t})}
const packet=s=>({boats:s.boats.map(o=>({...o})),cases:s.cases.map(o=>({...o}))});
const ground=(s,p)=>{const b=s.boats[p.boat];return b?b.h-b.r*p.x:0};
function canStand(x,z){return abs(x)<=5-min(1.33,max(0,abs(z)-.7)**2*.59)&&abs(z)<2.08}
function options(s,p){
 const on=!p.wet&&!p.stun,box=closest(s.cases,p,o=>p.boat===o.b&&!p.air,1.84);
 const enemy=closest(s.players,p,q=>p.boat===q.boat&&!q.shield&&!q.wet&&q.air<.49,2.31);
 return {box,enemy,main:box?'扔箱':'推人',alt:'跳跃',lock:!on||p.cd>0,wait:!on||p.jump>0}
}
function think(s,p){
 if(p.wet||p.stun||p.air||s.t<.65)return;
 const b=s.boats[p.boat],o=options(s,p),k=s.cfg.world*.059+s.cfg.r*.047+min(3,s.cfg.season)*.04;
 const prize=closest(s.coins,p,q=>q.b===p.boat),bag=closest(s.cases,p,q=>q.b===p.boat),h=s.storm;
 let x=-b.r*8+sin(s.t*1.68+p.i*6.8)*2,z=b.z+cos(s.t+p.i)*.88,act=0;
 if(p.i%3===2&&o.enemy){x=o.enemy.x;z=o.enemy.z}
 if(bag&&rand(s)<.46+k*.52){x=bag.x;z=bag.z}
 if(prize&&p.flair>.16){x=prize.x;z=prize.z}
 if(o.enemy&&rand(s)<.086+k*.29+(p.i%3===2?.096:0)||o.box&&rand(s)<.47+k*.6)act=1;
 if(b.stress>.33&&p.i%4===1){x=-sign(b.r)*3.55;z=b.z}
 if(p.boat&&b.until-s.t<2.4+p.flair*3){
  z=b.z+5.3;x=clamp(p.x,-3.6,3.6);if(p.z>b.z+.38)act=2
 }else if((s.wave-s.t<.45&&s.wave>s.t||h&&h.at-s.t<.4&&h.at>s.t||b.stress>.68)&&rand(s)<.36+k)act=2;
 go(s,p,x,z,act)
}
function soak(s,p){
 const q=s.players[p.last];
 if(p.push&&q){
 q.score+=3;q.a++;q.chain=s.t-q.lastHit<1.52?q.chain+1:1;q.lastHit=s.t;q.chainBest=max(q.chainBest,q.chain);
 q.earned+=(p.boat?8:10)+(q.chain>1?12:0);note(s,'sink',q,q.chain,p.x,p.z)
 }
 p.dry=p.stay=0;p.falls++;p.wet=s.rings?.48:1.93*(1-(p.i?0:s.lv[3]*.08));p.push=p.air=p.vx=p.vz=p.stun=p.cd=p.jump=0;p.y=-1.13;p.z=s.boats[p.boat].z+(p.i%2?1:-1)*3.06;p.x=(Math.floor(p.i/2)-2.5)*1.59;note(s,'splash',p)
}
function weather(s){
 s.ice=max(0,s.ice-dt);s.rings=max(0,s.rings-dt);
 const e=s.storm=s.plan.find(q=>s.t>=q.at-2&&s.t<q.at+2.35);
 if(!e)return;
 const b=s.boats[0],dir=sign(e.x);
 if(!e.fired&&s.t>=e.at){
  e.fired=true;note(s,'party',s.players[0],e.id);
  switch(e.id){
   case 0:for(let j=0;j<9;j++)s.coins.push({b:0,x:dir*(1.9+j%3*1.02),z:2.65+Math.floor(j/3)*1.09-1.09,until:s.t+4});break;
   case 1:for(let j=0;j<(s.cfg.level>=4?4:3);j++)luggage(s,0,dir*(1.13+j*.74),j%2?-.94:.93);break;
   case 6:s.ice=5;break;
   case 7:s.rings=5;break;
   case 2:case 11:case 9:b.w+=dir*(e.id===9?2.8:1.76)*(1-.05*s.lv[6]);break
  }
  for(let p of s.players){
   if(p.wet||p.air||p.boat||p.shield)continue;
   if(e.id===9||e.id===2||e.id===11){p.vx+=dir*(e.id===9?14:8)*(1-.05*s.lv[6]);p.stun=.21}
   if(abs(p.x-e.x)>2.18)continue;
   if([3,8,10].includes(e.id)){p.stun=.29;p.vx=sign(p.x-e.x||1)*12;p.vz=sign(p.z-b.z)*6}
   if(e.id===4){p.air=.74;p.boost=1;p.vx=dir*4;p.jump=1}
  }
 }
 if(e.id===5&&e.fired)for(let p of s.players)if(!p.wet&&!p.air&&!p.boat){p.vx+=clamp(e.x-p.x,-2,2)*.63;p.vz+=sin(s.t*7)*.57}
}
function play(s){
 weather(s);
 const remaining=s.wave-s.t;s.wind=remaining<1.57?s.side:0;
 if(s.tick%195===158){
  let i=Math.floor(rand(s)*(s.t<15?s.cfg.boats:s.t<26?2:1));
  if(s.cases.filter(o=>o.b===i).length<2)luggage(s,i,(rand(s)<.5?-1:1)*(1.2+rand(s)*2.3),rand(s)*2.2-1.1)
 }
 if(s.tick===1250)note(s,'last',s.players[0]);
 if(s.tick===1500)note(s,'gone',s.players[0]);
 for(let [i,b] of s.boats.entries()){
  if(s.t>=b.until){b.h=max(-5,b.h-.089);continue}
  b.flip=max(0,b.flip-dt);b.cool=max(0,b.cool-dt);
  let weight=0,total=0;
  for(let q of s.players)if(q.boat===i&&!q.wet&&!q.air){weight+=q.x;total++}
  for(let o of s.cases)if(o.b===i){weight+=o.x*2.45;total+=2}
  if(remaining<=0)b.w+=s.side*.89*(i?1:1-.05*s.lv[6]);
  b.w+=(weight*(.259+.018*s.cfg.world)-b.r*17.5*(i?1:1+.07*s.lv[4])-b.w*6.38+sin(s.t*3.49+i)*.35)*dt;
  b.r=clamp(b.r+b.w*dt,-.43,.43);b.h=sin(s.t*3+i)*.052-.025*total;
  b.stress=b.cool?0:clamp(b.stress+dt*(abs(b.r)>(s.cfg.level<4?.316:.258)*(i?1:1+.04*s.lv[5])?.61+.063*s.cfg.world:-.94),0,1);
  const me=s.players[0];
  if(b.stress>.36&&!b.listing){b.listing=true;b.tip=sign(b.r);b.saved=false}
  if(b.listing&&me.boat===i&&!me.wet&&me.x*b.tip<-1.2)b.saved=true;
  if(b.listing&&abs(b.r)<.081){
    if(b.saved&&!me.wet&&me.boat===i){me.earned+=8;me.score+=2;note(s,'save',me)}
    b.listing=false
  }
  if(b.stress>=1){
   b.flips++;b.flip=1.26;b.cool=6;b.stress=0;b.listing=false;b.w=b.r=0;
   for(let p of s.players)if(p.boat===i&&!p.wet)soak(s,p);
   note(s,'flip',me,i)
  }
 }
 s.cases=s.cases.filter(o=>s.t<s.boats[o.b].until&&!s.boats[o.b].flip);
 for(let o of s.cases)o.x=clamp(o.x+s.boats[o.b].r*dt*1.81,-4.16,4.16);
 if(remaining<=0){note(s,'wave',s.players[0],s.side);s.wave+=s.t<21?6:4.94;s.side=rand(s)<.5?-1:1}
 s.coins=s.coins.filter(o=>o.until>s.t&&!s.boats[0].flip);
 for(let p of s.players){
  const b=s.boats[p.boat];
  p.push=max(0,p.push-dt);
  if(p.wet){
   p.wet=max(0,p.wet-dt);if(s.t>=s.boats[p.boat].until)p.z=p.i%2?5.91:-1.14;
   if(!p.wet&&s.boats[0].flip)p.wet=.06;
   if(!p.wet){
    p.boat=0;p.x=([1,2,0,3][p.i%4]-1.5)*1.944;p.z=1.49+Math.floor(p.i/4)*1.151;p.shield=1.64;p.y=ground(s,p);
    note(s,'rescue',p)
   }continue
  }
  const o=options(s,p);
  if(p.act===1&&!o.lock){
    p.swipe=.32;
    if(o.box){
      p.score+=2;p.earned+=5;p.b++;p.cd=.95;p.angle=Math.atan2(o.box.x-p.x,o.box.z-p.z);
      s.cases.splice(s.cases.indexOf(o.box),1);note(s,'throw',p,3,o.box.x,o.box.z)
    }else{
      const q=o.enemy;p.cd=q?(s.t>=30?1.19:1.67):.51;
      if(q){
       const a=p.angle=Math.atan2(q.x-p.x,q.z-p.z);
       q.last=p.i;q.push=1.74;q.stun=.314;q.shield=1.37;
       const power=p.i?(q.i?1:.82+.02*s.cfg.world):1+s.lv[0]*.08;q.vx=sin(a)*10.57*power;q.vz=cos(a)*8.57*power;q.chainDepth=0;note(s,'shove',p,q.i,q.x,q.z)
      }else note(s,'miss',p)
    }
  }
  if(p.act===2&&!o.wait){
   p.jump=1.18;p.air=.74;
   const other=p.boat-sign(p.dz);
   if(abs(p.dz)>.4&&s.boats[other]?.until>s.t+.7){
    p.vz=sign(p.dz)*(6.68+(p.i?0:s.lv[2]*.28));p.vx=p.dx*4.2
   }else{p.vx+=p.dx*(p.i?0:s.lv[2]*.77);p.vz+=p.dz*(p.i?0:s.lv[2]*.77)}
   p.boost=0;
   note(s,'jump',p)
  }
  const flying=p.air>0;
  if(!flying){
    p.vx+=b.r*(p.stun?.32:1.05)*(p.i?1:1-.09*s.lv[1]);if(remaining<=0){p.vx+=s.side*7.3*(p.boat?1:1-.05*s.lv[6]);p.stun=max(p.stun,.16)}
  }
  if(flying&&remaining<=0){p.earned+=5;p.score+=1;note(s,'dodge',p)}
  walk(p,5.14,flying?.014:s.ice?.047+(p.i?0:.012*s.lv[1]):.142);
  if(flying){
   p.air=max(0,p.air-dt);
   if(!p.air){p.boat=clamp(Math.round((2.65-p.z)/5.3),0,s.boats.length-1);s.boats[p.boat].w+=p.x*.102;p.vz*=.31;p.vx*=.54}
  }
 }
 for(let p of s.players){
  if(p.wet)continue;
  if(!p.air)for(let q of s.players){
   if(q.i>=p.i||q.wet||q.air)continue;
   let d=dist(q,p);if(d<1.08){
    let u=p.stun&&p.push?p:q,v=u===p?q:p;
    if(u.stun&&u.push&&!v.shield&&v.i!==u.last&&u.chainDepth<2&&(v.x-u.x)*u.vx+(v.z-u.z)*u.vz>1){
     v.vx=u.vx*.86;v.vz=u.vz*.86;v.last=u.last;v.stun=.29;v.shield=1.1;v.push=1.44;v.chainDepth=u.chainDepth+1
    }
    let a=Math.atan2(p.x-q.x,p.z-q.z),r=(1.08-d)*.41;p.x+=r*sin(a);q.x-=r*sin(a);p.z+=r*cos(a);q.z-=r*cos(a)}
  }
  if(!p.air&&(s.t>=s.boats[p.boat].until||s.boats[p.boat].flip||!canStand(p.x,p.z-s.boats[p.boat].z))){soak(s,p);continue}
  p.y=(p.air?(p.boost?3.72:1.68)*sin(p.air/.74*PI):ground(s,p));
  if(!p.air&&!p.boat)for(let j=s.coins.length-1;j>=0;j--)if(dist(p,s.coins[j])<.75){s.coins.splice(j,1);p.earned+=3;p.score++;note(s,'coin',p)}
  p.longest=max(p.longest,++p.dry);p.stay=p.boat?0:p.stay+1;
  if(++p.time%50===0){p.score++;p.earned++}
  if(s.tick===2100&&!p.boat)p.score+=5
 }
}
const R={worlds,shops,traits,sets,counts,rounds,catalog,tabs,skills,prices,cost,fees,clean,owns,profile,spec,wear,buy,bill,settle,hazards,T,dt,start,step,steer,place,view,names,clamp,dist,options,think,ground};
if(typeof module!=='undefined'&&module.exports)module.exports=R;else root.Match=R
})(globalThis);
