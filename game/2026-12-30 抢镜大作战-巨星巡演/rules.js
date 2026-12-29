// Shared deterministic simulation. Distances in world units, time in seconds.
(function(root){
"use strict";
const tau=2*Math.PI, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), names=["阿焰","桃桃","大福","酷仔","小芽","紫米"];
const step=1/60, duration=[7.4,6.8,6.5,6.8,6.4],frameW=.94,frameH=.705,faceY=1.59;
const venues=['落日泳池','霓虹舞池','星光演唱会','冰雪乐园','花园婚礼','海上游轮','云端派对','跨年天台'];
const effects=['池边有点滑','舞池缓慢旋转','踩亮台会弹起','冰面滑行','蛋糕垫会弹起','甲板左右摇摆','低重力滞空','烟花倒数'];
const modes=['正面合照','侧面取景','反向取景','摇摆镜头','压轴特写'];
const levels=[[0,'路人甲','初始造型'],[150,'校园红人','星星墨镜'],[420,'网络达人','胜利手势'],[900,'人气之星','发光耳机'],[1650,'当红偶像','星光入场'],[2700,'国际巨星','金边礼服'],[4200,'全球顶流','巡演专属灯牌'],[6500,'派对之神','金冠与星光拖尾']];
// One source for the draft preview, mastery book and live effects.
const cards=[
 ['闪电跑鞋','跑速提升','shoe',3,[25,40,55,65],'%'],
 ['弹簧腿','起跳高度提升','spring',3,[28,47,65,75],'%'],
 ['大力冲撞','击退力度提升','punch',3,[40,65,90,105],'%'],
 ['稳如泰山','受到的击退减少','shield',3,[35,50,65,72],'%'],
 ['活力补给','跳跃、冲撞冷却缩短','bolt',3,[25,36,46,53],'%'],
 ['多段跳','每次起跳最多连跳','wings',3,[2,3,4],' 次'],
 ['连环冲撞','冷却前可连续冲撞','dash',3,[2,3,4],' 次'],
 ['镜头磁铁','快门前自动靠拢金圈','magnet',3,[.8,1.2,1.6,2],' 秒'],
 ['天生戏精','腾空入镜额外获得','star',3,[20,35,50,60],' 分'],
 ['保护泡泡','每张照片抵挡冲撞','bubble',3,[1,2,3],' 次'],
 ['巨人登场','首次冲撞后变大','giant',3,[1.5,2.5,3.5],' 秒'],
 ['旋风冲击','首次冲撞震飞半径','swirl',3,[2.2,2.8,3.4],' 米'],
 ['幽灵穿梭','冲撞后穿过人群','ghost',3,[.7,1.1,1.5],' 秒'],
 ['黄金降落伞','降落速度上限','chute',3,[2.7,2.2,1.7],' 米/秒'],
 ['空降巨星','空降金圈，落地免撞','heli',3,[.6,1.2,1.8],' 秒']
];
const tier=(p,id)=>Math.max(p.skills[id],p.master?.[id]||0);
const nextTier=(p,id)=>Math.min(3,tier(p,id)+1);
const value=(p,id)=>cards[id][4][skill(p,id)-1]||0;
const amount=(id,n)=>cards[id][4][n-1]+cards[id][5];
const canJump=p=>p.y>0&&p.jumps>0&&p.jumps<value(p,5)&&p.vy<3.6&&p.y<2.15;
const lens=s=>[[0,1,3],[2,3,4],[1,2,4]][s.station%3][Math.max(0,s.round)%3];
const venue=s=>s.station%venues.length;
const scale=p=>p.big>0?1.42:1;
const lv=n=>levels.reduce((i,t,k)=>n>=t[0]?k:i,0);
const multiplier=n=>n<2?1:n===2?1.2:n===3?1.5:2;
const skill=(p,i)=>p.skills[i]+(p.extra===i?1:0);
const cool=(p,base)=>base*(1-value(p,4)/100);
const hot=68;
const pads=[[-1.98,-.38],[1.98,.42]];

function rnd(s){s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296}
function camera(s){
 const i=lens(s),k=s.dir,t=s.phase==="go"?1-clamp(s.left/duration[i],0,1):1,wave=Math.sin(t*5.6+s.ph);
 const [x,z,a,p,w]=[[0,0,0,.385,9.1],[-1.25*k,-.48,-.32*k,.46,8.8],[1.35*k,.4,.31*k,.32,8.55],
 [1.68*wave,.47*Math.cos(t*5.6+s.ph),-.18*wave,.44,8.4],[.34*k,-.3,.06*k,.35,8.9-1.6*t]][i];
 return {x,y:faceY,z,a,p,w,d:11,c:Math.cos(a),b:Math.sin(a),cp:Math.cos(p),sp:Math.sin(p)};
}
function project(c,x,y,z){
 const forward=(x-c.x)*c.b+(z-c.z)*c.c,dy=y-c.y;
 const dep=forward*c.cp+dy*c.sp,sc=c.d/(c.d-dep)/c.w;
 return {x:((x-c.x)*c.c-(z-c.z)*c.b)*sc,y:(forward*c.sp-dy*c.cp)*sc,dep,sc}
}
function spot(c,u,v){
 const b=(v*c.w*(c.d+c.y*c.sp)-c.y*c.cp*c.d)/(c.sp*c.d+v*c.w*c.cp);
 const dx=u*c.w*(c.d-b*c.cp+c.y*c.sp)/c.d;
 return [c.x+dx*c.c+b*c.b,c.z-dx*c.b+b*c.c];
}
function pose(p){
 const tilt=p.stun>0?Math.sin(p.stun/.51*Math.PI)*1.28:0;
 return {x:p.x+.78*p.hx*Math.sin(tilt),z:p.z+.78*p.hz*Math.sin(tilt),y:p.y+faceY*scale(p)-.78*(1-Math.cos(tilt)),tilt}
}
function assess(s){
 const c=camera(s);
 const all=s.players.map(p=>{
  const b=pose(p),side=p.vx*c.c-p.vz*c.b;
  const lean=p.stun?0:p.dash?.026*side:.036*side;
  const f=project(c,b.x+lean*c.c,b.y,b.z-lean*c.b),u=project(c,p.x,p.y+.86*scale(p),p.z),feet=project(c,p.x,p.y+.23*scale(p),p.z);
  const k=scale(p);f.sc*=k;u.sc*=k;feet.sc*=k;return {f,u,feet}
 });
 return all.map(({f},i)=>{
  const p=s.players[i],r=f.sc,miss=Math.abs(f.x)+.18*r>frameW/2||Math.abs(f.y)+.14*r>frameH/2;
  if(miss)return {points:0,reason:'跑出镜头'};
  let n=0,block=-1;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    const x=f.x+.165*r*a,y=f.y+.125*r*b;
    let j=all.findIndex(({f:g,u,feet},j)=>{
     if(j===i||g.dep<=f.dep+.24)return false;
     const ex=Math.abs((x-g.x)/g.sc),ey=(y-g.y)/g.sc;
     const hat=[.53,.48,.43,.74,.5,.43][j];
     if(j===1&&ex>.06&&ex<.43&&ey>-.88&&ey<-.18)return true;
     if(j===2&&ex<.25&&ey>-.78&&ey<-.26)return true;
     if(j===3&&ex<.49&&ey>-.39&&ey<-.23)return true;
     if(j===5&&ex<.54&&ex>.17&&ey<-.23&&ey>-.67)return true;
     return (ex<[.405,.409,.375,.35,.414,.417][j]&&ey>-hat&&ey<.31)||
       (Math.abs(x-u.x)<.51*u.sc&&y>u.y-.38*u.sc&&y<u.y+.37*u.sc)||
       (Math.abs(x-feet.x)<.32*feet.sc&&Math.abs(y-feet.y)<.35*feet.sc)
    });
    if(j<0)n++;else block=j;
  }
  if(n<=2)return {points:0,reason:n?'脸被挡住':'没露出脸',block};
  const dist=Math.hypot(f.x,f.y*1.15);
  const base=Math.max(10,100-180*dist),points=Math.round(base*n/9*(p.stun>0?.46:1));
  const reason=p.stun>0?'摔了个跟头':n<9?'被挡了一点':points>=90?'完美 C 位':points>=73?'正好入镜':'再靠近中心';
  return {points,reason,block}
 })
}
function start(seed=42){
 const s={seed,round:0,station:0,leg:0,phase:'go',left:0,dir:1,ph:0,clock:0,history:[],players:[],snap:0};
 for(let i=0;i<6;i++){
  s.players.push({i,score:0,stride:i,bumps:0,air:0,hits:0,absorbed:0,combo:0,peak:0,fans:0,extra:-1,
   skills:cards.map(()=>0),options:[],choice:-1,bot:{next:0,u:0,v:0,theta:i*tau/6,style:rnd(s),plan:0}})
 }
 setup(s);return s
}
function setup(s){
 s.phase='go';s.dir=rnd(s)<.5?-1:1;s.ph=rnd(s)*tau;s.left=duration[lens(s)];s.wind=0;
 const starts=[[-1.65,1.96],[2.67,-.5],[-2.8,-.74],[1.55,1.86],[.88,-1.82],[-.72,-1.76]];
 const c=camera(s);
 for(let p of s.players){
  let [x,z]=starts[(p.i+(s.station*5)%6)%6],entry=skill(p,14);
  const loc=entry?[c.x+Math.cos(p.i*2.4)*.35,c.z+Math.sin(p.i*2.4)*.35]:[x,z];
  Object.assign(p,{x:loc[0],z:loc[1],y:entry?3.3:0,vx:0,vz:0,vy:0,dx:0,dz:0,hx:0,hz:0,dash:0,jcd:0,cd:0,immune:0,stun:0,
    big:0,swirl:0,ghost:0,warning:0,entry:entry?1.08:0,pad:0,jumps:0,dashes:0,chain:0,shield:value(p,9),by:-1,hitAt:-10});
  p.bot.next=0
 }
}
function deal(s){
 s.phase='pick';s.left=0;
 for(const p of s.players){
  const options=[],pool=cards.map((x,i)=>i).filter(i=>p.skills[i]<cards[i][3]);
  const pick=filter=>{
    let list=pool.filter(i=>filter(i)&&!options.includes(i));
    if(!list.length)list=pool.filter(i=>!options.includes(i));
    if(!list.length)list=[0,1,2,3,4,7,8].filter(i=>!options.includes(i));
    options.push(list[Math.floor(rnd(s)*list.length)])
  };
  // Keep one upgrade in view whenever the player can improve an equipped skill.
  const active=pool.some(i=>p.skills[i]>0);
  if(active)pick(i=>p.skills[i]>0);else pick(i=>i<5);
  pick(i=>p.skills[i]===0&&(active?i<10:i>=5&&i<10));
  if(s.station%3===2||rnd(s)<.46)pick(i=>i>=10);else pick(i=>i>=5&&i<10);
  p.options=options;p.choice=-1;
 }
}
function select(s,i,k){
 const p=s.players[i];
 if(!p||s.phase!=='pick'||p.choice!==-1||!Number.isInteger(k)||k<0||k>2)return false;
 p.choice=k;return true
}
function resume(s){
 if(s.phase!=='end')return false;
 s.leg++;s.history=[];s.round=-1;
 for(let p of s.players){p.score=0;p.peak=p.combo}
 deal(s);return true
}
function draft(s,inputs){
 for(const p of s.players){
   if(p.choice<0&&!inputs[p.i])select(s,p.i,Math.floor(rnd(s)*3))
 }
 if(!s.players.every(p=>p.choice>=0))return;
 for(const p of s.players){
   const id=p.options[p.choice];p.extra=-1;
   if(p.skills[id]<cards[id][3]){
     p.skills[id]=nextTier(p,id);
     if(p.master)p.master[id]=p.skills[id]
   }else p.extra=id;
   p.recent=id;p.options=[]
 }
 s.station++;s.round++;setup(s)
}
function tally(s,results){
 const streaks=s.players.map(p=>p.combo);
 for(const p of s.players){
  const r=results[p.i],raw=r.points;
  const combo=raw>=hot?streaks[p.i]+1:0,rate=multiplier(combo);
  const bonus=raw>0&&p.y>.12&&p.stun<=0?value(p,8):0;
  Object.assign(r,{raw,rate,combo,bonus,bounty:0,broken:!combo?streaks[p.i]:0});
  r.points=Math.round(raw*rate)+bonus+(combo>=5?50:0);
  p.combo=combo;p.peak=Math.max(p.peak,combo)
 }
 for(const p of s.players){
  const r=results[p.i];
  if(r.broken<5)continue;
  let j=p.by>=0&&s.clock-p.hitAt<1.4?p.by:r.block;
  if(j>=0&&j!==p.i){results[j].bounty+=40;results[j].points+=40;r.breaker=j}
 }
 for(const p of s.players){
  const r=results[p.i];p.score+=r.points;p.fans+=r.points
 }
 s.history.push(results);s.snap++;s.phase='print';s.left=0;
}
function ai(s,p,dt){
 const b=p.bot,c=camera(s),time=s.left,dif=Math.min(1.24,s.station*.198+s.round*.062);
 let jump=false,dash=false;
 b.next-=dt;
 if(b.next<=0){
  b.next=.42+rnd(s)*.58;
  let angle=b.theta+s.round*2+rnd(s)*2.4-1.2;
  const close=time<2.5;
  const flank=(p.i+s.round*2)%5<(s.snap===0?3:2);
  let rad=close?(flank?1.64+rnd(s)*.72:.28+rnd(s)*(1.3-.32*dif)):(1.32+rnd(s)*1.75);
  if(close&&!flank&&s.snap===0){
   angle=-Math.PI/2+1.34*(rnd(s)-.5);rad+=.35
  }
  if(close&&flank)angle=([0,Math.PI,-Math.PI/2][(p.i+s.round*2)%5])+.54*(rnd(s)-.5);
  b.u=c.x+Math.cos(angle)*rad;b.v=c.z+Math.sin(angle)*rad;
  if(!close&&rnd(s)<.66){b.theta+=.88; b.next+=.32}
  const rival=s.players.filter(q=>q!==p&&q.y<.4).sort((a,b)=>(b.combo>=5?1:0)-(a.combo>=5?1:0)||Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];
  if(rival&&!(s.snap===0&&time<1.35)&&p.cd<=0&&time>.26&&Math.hypot(p.x-rival.x,p.z-rival.z)<2.18&&rnd(s)<(rival.combo>=5?.47:close?.035+.111*dif:.044+.036*dif)){
   dash=true;b.u=rival.x;b.v=rival.z;
  }
  if(!dash&&rnd(s)<.16&&(!close||time<.62))jump=true;
 }
 let dx=b.u-p.x,dz=b.v-p.z,mag=Math.hypot(dx,dz);
 const speed=Math.min(1,mag*1.9)*(.51+.24*b.style+.11*dif);
 return {x:dx/(mag||1)*speed,z:dz/(mag||1)*speed,jump,dash}
}
function knock(s,p,q,x,z,force){
 if(q.stun>0||q.immune>0||q.y>.75||q.ghost>0||q.entry>0)return;
 if(q.shield>0){q.shield--;q.immune=.69;q.absorbed++;return}
 const k=force*(1+value(p,2)/100)*(1-value(q,3)/100)*(p.big?1.25:1)*(q.big?.67:1);
 q.hx=x;q.hz=z;q.stun=.51;q.immune=.94;q.dash=0;q.vy=4.8;q.vx=x*k;q.vz=z*k;
 q.hits++;q.by=p.i;q.hitAt=s.clock;p.bumps++
}
function strike(s,p,q){
 if(p.dash<=0)return;
 const dx=q.x-p.x,dz=q.z-p.z,n=Math.hypot(dx,dz)||1;
 if((dx*p.dx+dz*p.dz)/n<-.28)return;
 const x=dx/n*.44+p.dx*.56,z=dz/n*.44+p.dz*.56,d=Math.hypot(x,z)||1;
 knock(s,p,q,x/d,z/d,9.4)
}
// A printed photo stays still until a deliberate confirmation for this particular shutter.
function advancePhoto(s,snap){
 if(s.phase!=='print'||snap!==s.snap)return false;
 if(s.round===8){s.phase='end';s.left=0}
 else if(s.round%3===2)deal(s);
 else{s.round++;setup(s)}
 return true
}
function tick(s,inputs={},dt=step){
 if(s.phase==='end'||s.phase==='print')return;
 if(s.phase==='pick'){draft(s,inputs);return}
 s.left-=dt;
 s.clock+=dt;
 const map=venue(s),c=camera(s);
 s.wind=map===5?Math.sin(s.clock*1.71):0;
 for(const p of s.players){
  const cmd=inputs[p.i]||ai(s,p,dt);
  let x=cmd.x||0,z=cmd.z||0,mag=Math.hypot(x,z);
  if(mag>1){x/=mag;z/=mag}
  for(let f of ['dash','stun','cd','jcd','immune','big','swirl','ghost','pad'])p[f]=Math.max(0,p[f]-dt);
  if(p.entry>0){
    p.entry=Math.max(0,p.entry-dt);p.y=3.3*p.entry*p.entry/1.1664;
    if(p.entry>0)continue; p.immune=value(p,14)
  }
  if(p.stun<=0){
   const twice=canJump(p);
   if(cmd.jump&&(p.jcd<=0&&p.y<=0||twice)){
    p.vy=(twice?6.41:7.9)*Math.sqrt(1+value(p,1)/100);p.jcd=cool(p,1.05);p.air++;p.jumps++;
    if(twice)p.vy=Math.min(p.vy,Math.sqrt(Math.max(0,2*(map===6?16.48:23)*(2.65-p.y))))
   }
   if(cmd.dash&&p.cd<=0){
    if(mag<.15){
     const q=s.players.filter(q=>q!==p&&q.y<.68).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]||c;
     x=q.x-p.x;z=q.z-p.z;
    }
    const d=Math.hypot(x,z)||1;
    p.dx=x/d;p.dz=z/d;p.dashes++;p.cd=cool(p,1.92);p.dash=.19;p.immune=.22;
    if(skill(p,6)){p.chain=(p.chain+1)%value(p,6);if(p.chain)p.cd=.254}
    if(skill(p,12))p.ghost=value(p,12);
    if(p.dashes===1&&skill(p,10))p.big=value(p,10);
    if(p.dashes===1&&skill(p,11)){
      p.swirl=.67;
      for(let q of s.players)if(q!==p){
       let dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz)||1;
       if(l<value(p,11))knock(s,p,q,dx/l,dz/l,8.6)
      }
    }
   }
   if(p.dash>0){p.vx=p.dx*10.7;p.vz=p.dz*10.7}
   else{
    const accel=map===3?4.8:map===0&&Math.hypot(p.x,p.z)>2.37?9:19;
    const k=1-Math.exp(-dt*accel),speed=4.55*(1+value(p,0)/100);
    p.vx+=(x*speed-p.vx)*k;p.vz+=(z*speed-p.vz)*k;
    if(s.left<value(p,7)){
      const u=2.4+.7*skill(p,7);
      p.x+=(c.x-p.x)*dt*u;p.z+=(c.z-p.z)*dt*u
    }
   }
  }else{p.vx*=.954;p.vz*=.954}
  if(!p.y){
   if(map===1){const rot=dt*.59*s.dir;p.x-=p.z*rot;p.z+=p.x*rot}
   if(map===5)p.x+=s.wind*dt*1.74;
   if((map===2||map===4)&&!p.pad&&!p.stun&&pads.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<.64)){p.vy=map===4?8.53:6.36;p.pad=1.56;p.air++}
  }
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=(map===6?16.48:23)*dt;
  if(!p.stun&&skill(p,13))p.vy=Math.max(p.vy,-value(p,13));
  p.y=Math.max(0,p.y+p.vy*dt);if(!p.y){p.vy=0;p.jumps=0}
  p.stride+=Math.hypot(p.vx,p.vz)*dt*3.65;
 }
 for(let it=0;it<3;it++){
  for(const p of s.players)for(let j=p.i+1;j<6;j++){
   const q=s.players[j],x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z)||.001,r=(scale(p)+scale(q))*.5;
   if(d>1.06*r||Math.abs(p.y-q.y)>.84||p.entry||q.entry)continue;
   strike(s,p,q);strike(s,q,p);
   if(p.ghost||q.ghost)continue;
   const push=.88*r-d;
   if(push>0){
    const w=p.dash>0?.04:q.dash>0?.96:p.big&&!q.big?.18:q.big&&!p.big?.82:.5;
    p.x-=x/d*push*w;p.z-=z/d*push*w;q.x+=x/d*push*(1-w);q.z+=z/d*push*(1-w)
   }
  }
  for(let p of s.players){
   const n=Math.max(1,Math.hypot(p.x/3.93,p.z/2.92));p.x/=n;p.z/=n
  }
 }
 if(s.left<=0){s.left=0;tally(s,assess(s))}
}
const api={advancePhoto,tier,nextTier,amount,value,canJump,start,select,resume,tally,skill,cool,scale,lv,levels,lens,venue,effects,pads,cards,venues,modes,hot,multiplier,camera,project,pose,spot,assess,tick,duration,step,names,frameW,frameH,clamp};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PanicRules=api
})(globalThis);
