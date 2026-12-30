(function(root){
'use strict';
const {abs,cos,sin,sign,min,max,hypot,PI}=Math,dt=.02,tau=PI*2;
const clamp=(x,a,b)=>max(a,min(b,x)),dist=(a,b)=>hypot(b.x-a.x,b.z-a.z);
const rand=s=>(s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296;
const names=["桃桃","葡萄","奇奇","星仔","冰冰","泡泡","团子","奶芙"];
function note(s,type,p,n=0,x=p.x,z=p.z){
 s.events.push({id:++s.seq,t:s.t,type,a:p.i,n,x,z});if(s.events.length>20)s.events.shift()
}
function place(s,i){let j=s.out.indexOf(i);return j<0?1:8-j}
function steer(s,i,x,z,act=0){
 if(s.phase!=='race'||!s.players[i]||!Number.isFinite(x+z))return;
 const p=s.players[i],u=max(1,hypot(x,z));if(!i&&(act||hypot(x,z)>.15)){
   s.active=(s.active||0)+1
 }p.dx=x/u;p.dz=z/u;
 if(act)p.act=act
}
function walk(p,speed,acc=.21){
 const f=p.stun?0:speed;
 p.vx+=(p.dx*f-p.vx)*(p.stun?.054:acc);
 p.vz+=(p.dz*f-p.vz)*(p.stun?.054:acc);
 p.x+=dt*p.vx;p.z+=dt*p.vz;
 if(f&&hypot(p.dx,p.dz)>.05)p.angle=Math.atan2(p.dx,p.dz)
}
function start(seed=1,level=1,up=Array(9).fill(0)){
 const s={level,up,mod:-1,world:ends.findIndex(n=>level<=n),size:1,claws:[],seed,t:0,tick:0,phase:'race',finish:0,seq:0,events:[],order:[],players:[]};
 for(let i=0;i<8;i++)s.players.push({i,x:0,z:0,y:0,vx:0,vz:0,dx:0,dz:0,act:0,angle:0,stun:0,shield:0,cd:0,jump:0,air:0,swipe:0,ai:0,flair:rand(s)});
 setup(s);return s
}
function step(s,humans=[0]){
 if(s.phase==='end')return;

 s.t=++s.tick*dt;
 for(let p of s.players){
   for(let k of ['stun','shield','cd','jump','swipe'])p[k]=max(0,p[k]-dt);
   if(!humans.includes(p.i)&&s.t>=p.ai){p.ai=s.t+.14+rand(s)*.19;think(s,p)}
 }
 play(s);for(let p of s.players)p.act=0;
 if(s.done)s.phase='end'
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
 for(let p of s.players){
   Object.assign(p,{hp:1,grab:false,stays:0,perch:-1,esc:0,alive:0,last:-1,push:0,boost:0,coins:0,traps:0,bonus:0,lastTrap:-20,by:-1,hitAt:-20,entered:false,raids:0,pushes:0,});
   p.x=sin(tau*p.i/8)*3.25;p.z=cos(tau*p.i/8)*3.65;
 }
 s.toys=[[-3.68,-3.65],[3.73,-3.5],[-3.93,3.46],[3.9,3.46],[0,0]].map(([x,z],i)=>({x,z,i,cold:0,off:false}));
 s.claw={x:0,z:0,turn:0};s.out=[];s.lastOwner=-1;add(s);s.claw=s.claws[0];s.mods=[s.world,Math.floor(rand(s)*8),8];if(s.mods[1]===s.world)s.mods[1]=(s.world+1)%6
}
const ends=[3,6,9,12,16,20],worlds=['糖果娃娃屋','毛绒工厂','海洋泡泡馆','冰雪童话城','霓虹梦工厂','星际乐园'],weather=['弹力地板','传送带','泡泡风暴','冰面滑行','磁力漩涡','低重力','旋转底盘','巨熊冲击','决胜圈'];
function add(s){
 let c={id:s.claws.length,turn:0};s.claws.push(c);begin(s,c)
}
function tutorial(s){
 const h=s.players[0],q=s.players[7],spot=s.toys[2];
 h.x=-1.55;h.z=3.5;spot.x=-3.8;spot.z=3.5;
 Object.assign(q,{x:spot.x,z:spot.z,perch:2,y:.941});
 s.claw.x=h.x;s.claw.z=h.z;s.claw.target=0;
}
function begin(s,c){
 let available=s.players.filter(p=>p.hp&&!p.grab);
 if(!available.length){c.stage='wait';return}
 let pool=available.filter(p=>!s.claws.some(b=>b!==c&&b.target===p.i)&&p.i!==c.prev);
 if(pool.length)available=pool;
 let target=available[Math.floor(rand(s)*available.length)];
 if(!c.id&&c.turn===0)target=s.players[0];
 Object.assign(c,{x:target.x,z:target.z,target:target.i,prev:target.i,owner:-1,age:0,hold:-1,stage:'aim',turn:c.turn+1,
 r:1.55+.022*s.level+min(.43,s.t*.012)+max(0,s.t-40)*.17,
 strike:1.9-s.level*.021-(s.t>35?.25:0),lock:max(.24,.69-.012*s.level-max(0,s.t-36)*.019)});
 note(s,'alarm',target)
}
const ground=(s,p)=>p.perch<0?0:.941;
const packet=s=>({claw:s.claws[0]});
// A spot has one occupant. A successful steal replaces the rider atomically.
const rider=(s,t)=>s.players.find(q=>q.perch===t.i);
const danger=c=>c.owner<0&&(c.stage==='aim'||c.stage==='lock');
function seat(s,p){
 let best=null,d=2.2;
 for(let t of s.toys)if(!t.off&&!t.cold&&!rider(s,t)&&dist(t,p)<d){d=dist(t,p);best=t}
 return best
}
function mount(s,p,t,raid=false){
 if(t.off||t.cold||rider(s,t))return;
 Object.assign(p,{perch:t.i,x:t.x,z:t.z,stays:0,y:.941,air:0,vx:0,vz:0,push:0,shield:0});
 if(raid)p.raids++;note(s,raid?'raid':'hide',p)
}
function leave(s,p){
 if(p.perch<0)return;
 const t=s.toys[p.perch];t.cold=3;p.perch=-1
}
function ring(s,q){
 return s.claws.filter(c=>danger(c)&&dist(q,c)>c.r&&dist(q,c)<c.r+2.7)
 .sort((a,b)=>dist(a,q)-dist(b,q))[0]
}
function options(s,p){
 if(!p.hp)return {main:'',alt:'',lock:true,wait:true};
 const valid=q=>q.hp&&!q.shield&&!q.grab;
 const enemy=closest(s.players,p,q=>valid(q)&&q.perch>=0,2.55)||closest(s.players,p,q=>valid(q)&&ring(s,q),2.4)||closest(s.players,p,valid,2.4);
 const steal=enemy&&enemy.perch>=0,aim=enemy&&ring(s,enemy),pad=p.perch<0&&!p.air&&seat(s,p);
 return {main:steal?'抢熊':aim?'推入圈':'推人',alt:pad?'上熊':'跳跃',steal,aim,pad,enemy,lock:p.cd||p.stun||p.air,wait:p.jump||p.stun}
}
function think(s,p){
 if(!p.hp)return;

 let c=s.claws.find(c=>['aim','lock'].includes(c.stage)&&dist(p,c)<c.r+.6);
 let x=3.95*sin(s.t*.76+p.i),z=4.51*cos(s.t*.91+p.i*2.7),act=0;
 const other=closest(s.players,p,q=>q.hp&&!q.grab);
 const goal=p.i%3===1||s.t>30?other:null;
 if(goal&&goal!==p&&rand(s)<.29+s.level*.019+p.flair*.21){x=goal.x;z=goal.z}
 if(c&&rand(s)<.42+s.level*.02){
 let a=dist(c,p)<.5?rand(s)*tau:Math.atan2(p.x-c.x,p.z-c.z);
 x=p.x+sin(a)*4;z=p.z+cos(a)*4;if(abs(x)>5||abs(z)>5){x=-p.x;z=-p.z}
 if(rand(s)<.18)act=2
 }
 const opt=options(s,p);
 if(p.perch>=0){x=p.x;z=p.z;act=0;if(p.stays<.85){go(s,p,x,z,0);return}}
 else if(opt.pad&&(c||rand(s)<.21)){act=2;x=opt.pad.x;z=opt.pad.z}
 if(opt.steal&&opt.enemy.stays<.65)act=0;
 else if(opt.steal&&rand(s)<.33+s.level*.01)act=1;
 else if(opt.enemy&&rand(s)<.086+s.level*.012+(p.i===1?.25:0))act=1;
 go(s,p,x,z,act)
}
function play(s){
 const h=s.players[0],u=s.up;
 if(s.tick===750&&s.out.length<6)add(s);
 s.mod=s.t<15?-1:s.mods[s.t<25?0:s.t<35?1:2];
 if(s.tick===750||s.tick===1250||s.tick===1750)note(s,'party',h);
 s.size=1-.52*clamp((s.t-30)/22,0,1);
 for(let toy of s.toys){
  toy.off=s.t>=52||s.t>=35&&toy.i===4||s.t>=39&&(toy.i===1||toy.i===2)||s.t>=45&&toy.i===0;
  toy.cold=max(0,toy.cold-dt);toy.x=sign(toy.x)*3.8*s.size;toy.z=sign(toy.z)*3.5*s.size}
 for(let q of s.players)if(q.perch>=0&&s.toys[q.perch].off)leave(s,q);
 if([1750,1950,2250].includes(s.tick))note(s,'shrink',h,s.toys.filter(t=>!t.off).length);
 for(let p of s.players){
  let skill=j=>p.i?0:u[j];
  if(!p.hp)continue;
  p.push=max(0,p.push-dt);p.alive++;
  let o=options(s,p);
  if(p.act===1&&!o.lock){
    const q=o.enemy;p.swipe=.28;p.cd=q?1.54:.57;
    if(q){
      const spot=s.toys[q.perch],aim=o.aim;
      const a=p.angle=aim?Math.atan2(aim.x-q.x,aim.z-q.z):Math.atan2(q.x-p.x,q.z-p.z),force=(12.8+skill(2)*1.1)*(q.i?1:1-.07*u[4]);
      q.vx=sin(a)*force;q.vz=cos(a)*force;q.stun=aim?.42:.316;q.shield=.87;q.push=1.22;q.perch=-1;q.air=0;q.y=0;q.by=p.i;q.hitAt=s.t;q.entered=false;
      q.outside=s.claws.map(c=>danger(c)&&dist(c,q)>c.r?c.turn:-1);
      if(aim&&aim.stage==='aim'){aim.stage='lock';aim.strike=Math.min(aim.strike,aim.age+.59)}
      if(spot){leave(s,p);mount(s,p,spot,true);note(s,'evicted',q)}

      
      p.pushes++;note(s,'push',p,q.i,q.x,q.z)
    }else note(s,'miss',p)
  }
  if(p.act===2&&!o.wait&&!p.air){p.jump=1.3;p.air=.66;p.land=o.pad?o.pad.i:-1;leave(s,p);note(s,'jump',p)}
  if(p.perch!==-1){
   let spot=s.toys[p.perch];p.stays+=dt;
   if(p.stays>=2.35||spot.off||dist(p,spot)>1.22)leave(s,p);
    else if(p.stays<.32||hypot(p.dx,p.dz)<.15){p.x=spot.x;p.z=spot.z;p.vx=p.vz=0}
  }
  if(p.perch<0||p.stays>=.32)walk(p,5.84+skill(0)*.31,p.air?.096:s.mod===3?.043:.216);
  if(!p.air&&p.perch<0){
   if(s.mod===6){let x=p.x;p.x+=p.z*.013;p.z-=x*.013}
   if(s.mod===7&&s.tick%125===0&&hypot(p.x,p.z)<3.3){let a=Math.atan2(p.x,p.z);p.vx=14*sin(a);p.vz=14*cos(a);p.stun=.23}
   if(s.mod===1)p.x+=.055*sign(p.z);
   if(s.mod===2)p.z+=sin(s.t*2)*.062;
   if(s.mod===4){p.x*=.988;p.z*=.988}
  }
  if(p.air){
    const to=s.toys[p.land];
    if(to&&!to.off&&!to.cold&&!rider(s,to)){
     p.x+=(to.x-p.x)*.21;p.z+=(to.z-p.z)*.21;p.vx=p.vz=0
    }
    p.air=max(0,p.air-dt*(s.mod===5?.66:1));p.y=sin(PI*p.air/.66)*(1.47+.14*skill(1)+(s.mod===5?.52:s.mod===0?.3:0));

    if(p.air<.19){
      let spot=s.toys.find(q=>!q.off&&!q.cold&&!rider(s,q)&&dist(p,q)<1.17);
      if(spot)mount(s,p,spot);p.land=-1
    }
  }
  if(!p.air)p.y=ground(s,p);
  for(let q of s.players)if(p.i>q.i&&q.hp&&!q.grab&&abs(p.y-q.y)<.72){
    const d=dist(q,p);if(d<1.03){let a=Math.atan2(p.x-q.x,p.z-q.z),v=.385*(1.03-d);
      p.x+=v*sin(a);q.x-=v*sin(a);p.z+=v*cos(a);q.z-=v*cos(a)}
  }
  p.x=clamp(p.x,-5.04*s.size,5.04*s.size);p.z=clamp(p.z,-5.43*s.size,5.43*s.size)
 }
 for(let q of s.players)if(q.hp&&q.push>.72&&q.by>=0&&!q.entered&&!q.grab){
  let trap=s.claws.find(c=>danger(c)&&q.outside?.[c.id]===c.turn&&dist(c,q)<c.r);
  if(trap){
   trap.stage='lock';trap.strike=Math.min(trap.strike,trap.age+.36)
   q.stun=max(q.stun,.4);q.vx*=.4;q.vz*=.4;q.entered=true;q.trapId=trap.id;q.trapTurn=trap.turn;
   const striker=s.players[q.by];note(s,'into',striker,3,q.x,q.z)
  }
 }
 for(let c of s.claws){
  if(c.stage==='wait'){begin(s,c);continue}
  c.age+=dt;
  if(c.stage==='aim'){
    let q=s.players[c.target];if(!q.hp||q.grab){begin(s,c);continue}
    c.x+=(q.x-c.x)*.174;c.z+=(q.z-c.z)*.174
   if(c.age>=c.strike-c.lock){c.stage='lock';note(s,'lock',s.players[c.target])}
  }
  if(c.stage==='lock'&&c.age>=c.strike){
   let who=s.players.filter(p=>p.hp&&!p.grab&&p.perch<0&&dist(p,c)<c.r&&!(p.shield&&!p.push)).sort((a,b)=>dist(a,c)-dist(b,c))[0];

   if(who){
    c.stage='catch';c.x=who.x;c.z=who.z;c.hold=who.i;who.hook=c.id;
    if(who.push&&who.by>=0&&who.entered&&who.trapId===c.id&&who.trapTurn===c.turn){
     const striker=s.players[who.by],mult=s.t-striker.lastTrap<=6?2:1;
     striker.lastTrap=s.t;striker.traps++;striker.bonus+=12*mult;
     note(s,'trap',striker,mult,who.x,who.z)
    }
    who.hp=0;who.caughtAt=s.t;who.push=0;who.vx=who.vz=0;who.air=0;
    s.out.push(who.i);note(s,'out',who);
    // Stop at the first decisive catch, even if two claws land on this tick.
    if(!h.hp||s.out.length===7){s.done=true;return}
   }else c.stage='empty'
  }
  if(c.age>c.strike+.48)begin(s,c)
 }
}
const R={tutorial,rider,ends,weather,worlds,dt,start,step,steer,place,view,names,clamp,dist,options,think,ground};
if(typeof module!=='undefined'&&module.exports)module.exports=R;else root.Match=R
})(globalThis);
