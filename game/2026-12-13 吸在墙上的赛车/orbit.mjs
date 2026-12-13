import {extraStages,extraProfiles,targetRank,obstacles,danger,live,zone,fork,side} from './courses.mjs'
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),wrap=x=>(x%8+8)%8
export const names=['地面','右下','右墙','右上','顶棚','左上','左墙','左下']
export const stages=[
 {name:'星环起点',zone:'SATURN',intro:'从四面到八面 · 对面弹射超车',total:3180,portal:804},
 {name:'银河蛇道',zone:'SERPENS',intro:'连续 S 弯 · 贴着内圈缩短路程',total:3456,portal:-48},
 {name:'星际过山车',zone:'ICARUS',intro:'垂直起伏 · 借俯冲速度超车',total:3648,portal:-48}
]
export const turn=Math.PI/4
const smooth=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t
export function direction(dx,dy,n){
 const step=8/n
 return wrap(Math.round(Math.atan2(dx,dy)*n/(2*Math.PI))*step)
}
export const available=c=>c.s>=c.portal?8:4
export const align=c=>wrap(Math.round(c.roll/(8/available(c)))*(8/available(c)))
const lanes=Array.from({length:8},(_,i)=>[6*Math.sin(i*turn),-6*Math.cos(i*turn)])
// Heading keyframes [arc length, yaw, pitch] in degrees.
// Use the same physical centreline and curvature for geometry and travel distance.
const profiles=[
 [[0,0,0],[320,0,0],[490,28,0],[702,-14,0],[814,-14,0],[980,9,0],[1310,9,0],[1450,-35,0],[1630,0,0],[1810,0,0],[2010,0,22],[2240,0,-16],[2460,0,0],[2590,0,0],[2750,38,0],[2930,-12,0],[3090,0,0]],
 [[0,0,0],[110,0,0],[252,47,0],[436,-44,0],[625,46,0],[819,-22,0],[977,-22,0],[1136,-64,0],[1330,56,0],[1550,-53,0],[1784,36,0],[1932,0,0],[2120,0,0],[2270,-49,0],[2430,44,0],[2592,-48,0],[2772,45,0],[2944,-43,0],[3104,45,0],[3300,0,0]],
 [[0,0,0],[103,0,0],[245,0,44],[366,0,44],[568,0,-65],[740,0,-65],[949,0,56],[1148,0,-44],[1326,0,0],[1470,28,12],[1652,-37,38],[1844,20,-51],[2022,0,22],[2200,0,-26],[2380,0,0],[2490,0,0],[2659,0,70],[2800,0,70],[3030,0,-74],[3230,0,-74],[3440,0,0]]
]
stages.push(...extraStages);profiles.push(...extraProfiles)
const curves=[]
export function spine(level){
 if(curves[level])return curves[level]
 const a=profiles[level],points=[]
 let x=0,y=0,z=0,i=0
 for(let s=0;s<stages[level].total+240;s++){
  while(i+1<a.length&&s>=a[i+1][0])i++
  const [start,Y,P]=a[i],[end,U,V]=a[i+1]||[s+1,Y,P]
  const f=(s-start)/(end-start),linear=a[i][3]&&a[i+1]?.[3],u=linear?f:smooth(f),d=Math.PI/180,k=(linear?1:6*f*(1-f))*d/(end-start)
  const yaw=mix(Y,U,u)*d,pitch=mix(P,V,u)*d
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const forward=[sy*cp,sp,-cy*cp]
  points.push({x,y,z,yaw,pitch,kx:(U-Y)*k*cp,ky:(V-P)*k,forward,right:[cy,0,sy],up:[-sy*sp,cp,cy*sp]})
  x+=forward[0];y+=forward[1];z+=forward[2]
 }
 return curves[level]=points
}
export const curvature=(point,x,y)=>point.kx*x+point.ky*y
export const inner=(point,i)=>curvature(point,...lanes[i])
function layout(level){
 const {total,portal}=stages[level],points=spine(level),gates=[]
 let seq=3009+level
 const random=()=>((seq=(Math.imul(seq,1664525)+1013904223)>>>0)/4294967296)
 for(let s=92,i=0;s<total-50;s+=level===0?96:level===1?87:82,i++){
  const options=s<portal?[0,2,4,6]:[0,1,2,3,4,5,6,7]
  const n=options.length
  const list=options.map(v=>({v,key:random()})).sort((a,b)=>a.key-b.key).map(e=>e.v)
  // Place items on more than one surface. The fastest bend and the power line
  // diverge on purpose. No compulsory checkpoint ever blocks a driver.
  const bias=inner(points[s],2)*2+inner(points[s],4)
  if(n===8&&Math.abs(bias)>.06){
   const best=options.reduce((a,b)=>inner(points[s],a)>inner(points[s],b)?a:b)
   list.splice(list.indexOf(best),1);list.splice(i%4===3?4:0,0,best)
  }
  let items=[]
  const put=(wall,type)=>items.push({wall,type})
  if(i===0){put(0,'ring');put(2,'pad');put(6,'shield')}
  else if(i===1){put(0,'block');put(4,'pad');put(2,'ring')}
  else{
   put(list[0],'ring')
   put(list[1],i%6===3?'warp':i%5===2?'bolt':'pad')
   if(n===8)put(list[2],i%3===0?'shield':'ring')
   if(n===4&&i%4===0)put(list[2],'shield')
   if(n===8&&i%4===1)put(list[3],'pad')
   if(n===8||i%3!==2)put(list[n===4?3:4],'block')
   if(n===8&&(level>0||i%2===0))put(list[5],'block')
   if(level===2&&i%3===0)put(list[6],'block')
   const last=gates.at(-1)?.items.find(t=>t.type==='bolt')
   if(last&&i%2===1&&n===8){
    const same=items.find(t=>t.wall===last.wall)
    if(same&&same.type!=='block')same.type='block'
   }
  }
  obstacles(level,i,s,items,list);gates.push({s,items})
 }
 return gates
}
export function air(c){return c.flight?Math.sin(Math.PI*c.flight.t/c.flight.h):0}
export function radial(c){
 const phi=c.roll*turn,f=c.flight
 if(!f){
  const lift=c.hop>c.s?1-.21*Math.sin(Math.PI*(c.hop-c.s)/16):1
  return {x:lanes[c.wall][0]*lift,y:lanes[c.wall][1]*lift,phi}
 }
 const t=smooth(f.t/f.h),[x,y]=lanes[c.goal]
 return {x:mix(f.x,x,t),y:mix(f.y,y,t),phi}
}
export function shift(c){
 const f=c.flight
 return fork(c.level,c.s)*(f?mix(f.bank,side(c.goal),smooth(f.t/f.h)):side(c.wall))
}
function pilot(id,level){
 const wall=[0,4,6,2,0,6,4,2][id]
 return {id,level,engine:0,cycle:3.45,duration:2.65,resist:0,model:0,s:[0,13,10,8,16,1,-2,-4][id],wall,goal:wall,roll:wall,portal:stages[level].portal,
  flight:null,finish:null,index:0,speed:20,nitro:0,boost:0,mag:1,warp:0,bolt:0,hit:0,stun:0,guard:0,
  stunLock:0,slip:0,contact:0,think:.1+id*.07,shield:false,flips:0,shots:0,peak:0,caught:0,
  passes:0,short:0,events:[],log:[],trail:[],msg:null,age:0,place:5,opened:false}
}
export function spawn(level=0,seed=Date.now(),setup={}){
 const p=pilot(0,level)
 p.cars=Array.from({length:7},(_,i)=>pilot(i+1,level))
 const gates=layout(level),breaks=new Map()
 for(const g of gates){
  const gaps=g.items.filter(a=>a.type==='gap').map(a=>a.wall)
  if(gaps.length)for(let s=g.s;s<g.s+16;s+=2)breaks.set(s,gaps)
 }
 return Object.assign(p,setup,{level,route:spine(level),gates,breaks,total:stages[level].total,seed:seed>>>0,
  started:false,done:false,won:false,time:0,place:5})
}
export function launch(p){p.started=true;p.events.push('launch')}
function fx(c,sound,label,color='#ffe26c',priority=1){
 if(c.id)return
 if(sound)c.events.push(sound)
 if(label&&(!c.msg||c.msg.pr<=priority||c.msg.time<.18))c.msg={label,color,pr:priority,time:.86}
}
function change(c,dir,forced=false){
 if(c.goal===dir||dir<0||dir>7||!Number.isInteger(dir)||available(c)===4&&dir%2)return
 const pos=radial(c),dist=Math.abs(wrap(c.wall-dir+4)-4)
 const fire=!forced&&!c.flight&&dist>=3&&c.mag>=.999&&!c.stun
 let d=wrap(dir-c.roll+4)-4
 if(d===-4)d=4
 const bank=c.flight?mix(c.flight.bank,side(c.goal),smooth(c.flight.t/c.flight.h)):side(c.wall)
 c.goal=dir
 c.bolt=0
 c.flight={bank,x:pos.x,y:pos.y,from:c.roll,to:c.roll+d,t:0,h:.128+.081*Math.abs(d)+.036*fork(c.level,c.s)*Math.abs(side(dir)-bank)*.5,fire:fire?dist:0}
 c.flips++
 if(fire)c.mag=0
 fx(c,'flip')
}
export function move(p,dir){if(p.started&&!p.done)change(p,dir)}
function burn(c){
 if(c.nitro<1||c.stun||c.warp>0){
  if(!c.id)fx(c,null,c.nitro<1?'穿金环或跟车蓄氮气':'稍后再喷射','#aeedff',1)
  return
 }
 c.boost=Math.max(c.boost,c.duration);c.nitro=0
 fx(c,'boost','氮气爆发','#59fcff',3)
}
export function nitro(p){if(p.started&&!p.done)burn(p)}
function rotate(c,h){
 const f=c.flight
 if(!f)return
 f.t=Math.min(f.h,f.t+h);c.roll=mix(f.from,f.to,smooth(f.t/f.h))
 if(f.t>=f.h){
  c.roll=c.wall=c.goal;c.flight=null
  if(f.fire){
   c.shots++;c.boost=Math.max(c.boost,f.fire===4?1.07:.56);c.speed+=f.fire===4?9:5
   fx(c,'boost',f.fire===4?'重力弹射！':'斜向弹射','#70fffc',2)
  }else fx(c,'attach')
 }
}
function random(p){return (p.seed=(Math.imul(p.seed,1664525)+1013904223)>>>0)/4294967296}
function choose(p,c){
 const skill=[0,.93,.52,.36,.72,.39,.45,.6][c.id]+Math.min(.2,(p.level-1)*.075)
 if(c.nitro>=1&&c.boost<.15)burn(c)
 const g=p.gates[c.index],d=g?g.s-c.s:500
 c.think=(c.id===1?.26:.32)+.29*random(p)
 if(c.flight||c.stun||random(p)>skill+.19)return
 let high=-100,target=c.goal
 const f=p.route[Math.max(0,Math.floor(c.s+20))]
 const n=available(c),ahead=d<46+12*skill
 for(let i=0;i<8;i+=8/n){
  const spread=Math.abs(wrap(c.goal-i+4)-4)
  const item=ahead?g.items.find(e=>e.wall===i)?.type:null
  const utility={block:c.shield?-.7:-6,ring:1.55,shield:c.shield?.1:1.5,pad:2.85,bolt:3.2,warp:4}
  let score=(danger(item)?utility.block:utility[item]||0)+inner(f,i)*(c.id===1||c.id%2===0?29:16)
  if(!spread)score+=1.05
  if(spread===4&&c.mag===1)score+=1.8
  if(spread&&d<11)score-=1.4
  if(c.id===3&&item==='shield')score+=1
  if(item==='ring'&&c.id===6)score+=1
  score+=random(p)*(1.3+(1-skill)*5)
  if(score>high){target=i;high=score}
 }
 if(random(p)<.29*(1.25-skill))target=c.goal
 change(c,target)
}
function charge(c,amount){
 if(c.nitro>=1)return
 c.nitro=Math.min(1,c.nitro+amount)
 if(c.nitro===1)fx(c,'count','氮气就绪 · 点右下角','#66ffff',2)
}
function collect(p,c,g){
 const {x,y}=radial(c)
 let label='pass'
 for(const a of g.items){
  const [u,v]=lanes[a.wall]
  if(Math.hypot(x-u+shift(c)-fork(c.level,c.s)*side(a.wall),y-v)>(danger(a.type)?2.65:2.28))continue
  if(a.type==='zap'&&!live(g.s,p.time))continue
  label=a.type
  if(danger(a.type)){
   if(a.type==='gap'&&(c.warp>0||c.boost>1.42||c.shield)){
    c.hop=g.s+16
    if(!c.warp&&c.boost<=1.42)c.shield=false
    label='jump';fx(c,'switch','飞越断轨！','#a2fff4',2)
   }else if(c.warp>0||c.boost>1.42){label='break';fx(c,'switch','冲破路障')}
   else if(c.shield){label='guard';c.shield=false;fx(c,'shield','护盾抵挡','#90ffaa')}
   else{
    c.hit=.62;c.speed*=.58+.42*c.resist;c.stun=.69*(1-c.resist);c.boost=c.bolt=0
    if(a.type==='gap'){
     const safe=g.items.find(o=>!danger(o.type))
     if(safe)change(c,safe.wall,true)
    }
    fx(c,'hit',({rock:'陨石撞击',zap:'电网过载',gap:'断轨 · 磁力救援'})[a.type]||'撞上红墙 · 减速','#ff7690',3)
   }
  }else{
   c.caught++
   if(a.type==='shield'){c.shield=true;fx(c,'shield','护盾就绪','#78ffb0')}
   if(a.type==='ring'){const ready=c.nitro===1;charge(c,.5);fx(c,'ring',ready?'氮气已满':'氮气 +50%')}
   if(a.type==='pad'){c.boost=Math.max(1.36,c.boost);c.speed+=6;fx(c,'boost','加速带','#78eeff')}
   if(a.type==='bolt'){c.bolt=1.48;fx(c,'switch','闪电轨道','#fbff68')}
   if(a.type==='warp'){c.warp=1.18;c.speed=90;fx(c,'switch','空间跃迁','#e3b3ff',2)}
  }
  break
 }
 if(!c.id){c.pulse={s:g.s,wall:align(c),label,at:p.time};c.log.push(c.pulse)}
 c.index++
}
function update(p,c,h){
 if(c.finish!=null)return
 c.age+=h
 if(c.msg&&(c.msg.time-=h)<=0)c.msg=null
 for(const key of ['boost','warp','hit','stun','bolt','contact','stunLock'])c[key]=Math.max(0,c[key]-h)
 c.mag=Math.min(1,c.mag+h/c.cycle)
 if(c.id&&(c.think-=h)<=0)choose(p,c)
 rotate(c,h)
 const f=p.route[Math.max(0,Math.floor(c.s))]
 const {x,y}=radial(c)
 const bend=curvature(f,x,y)
 const extra=c.id?[0,2.35,-.8,-1.9,.48,-2.5,-1.4,-1.55][c.id]-[4.35,2.55,1.75,1.25,.65,-.45,-.45,-.6,-2.25,-2.1,-3.9,-2.65][p.level]-(p.level===11&&c.id===1?1.05:0):c.engine
 const field=zone(p.level,c.s)
 const surge=field==='pull'&&!c.flight&&!c.boost&&!c.bolt?-9:field==='hyper'?14:0
 const gravity=-f.forward[1]*11
 const target=c.stun?31:c.warp>0?90:(46+p.level*.54+extra+gravity+surge+
   (c.boost>0?12:0)+(c.bolt>0&&!c.flight?12:0)+(c.slip>.1?6:0))
 c.speed=mix(c.speed,target,1-Math.exp(-h*(c.warp?7:c.boost?4:2.6)))
 
 c.speed=Math.min(c.speed,100);c.peak=Math.max(c.speed,c.peak)
 const ds=c.speed*h/clamp(1-bend,.76,1.24)
 c.short+=ds*bend;c.s+=ds
 if(!c.opened&&c.portal>0&&c.s>=c.portal){
  c.opened=true;fx(c,'switch','八面展开 · 斜划切角','#6afaff',4)
 }
 const g=p.gates[c.index]
 if(g&&c.s>=g.s)collect(p,c,g)
 if(c.s>=p.total){
  c.finish=p.time-h*(c.s-p.total)/ds
  c.s=p.total
 }
}
function interact(p,h){
 const list=[p,...p.cars]
 for(const a of list){
  if(a.finish!=null)continue
  let draft=false
  for(const b of list){
   const gap=b.s-a.s
   if(a===b||b.finish!=null||gap<0||gap>19||a.flight||b.flight||a.wall!==b.wall)continue
   if(gap>3.6)draft=true
   if(gap>3.6||a.contact||b.contact)continue
   let strong=a.warp>0||a.boost>.12
   if(b.shield&&strong){b.shield=false;strong=false;fx(b,'shield','护盾抵挡','#90ffaa',2)}
   const winner=strong?a:b,loser=strong?b:a
   if(loser.shield){loser.shield=false;winner.speed+=3;fx(loser,'shield','护盾抵挡','#68ffaa',2)}
   else {
    loser.speed*=.85+.15*loser.resist
    const next=wrap(loser.wall+(available(loser)===8?1:2)*(loser.id%2?1:-1))
    change(loser,next,true)
    if(loser.flight)loser.flight.fire=0
    fx(loser,'hit','擦碰 · 被挤开','#ffa688')
   }
   a.contact=b.contact=.68;winner.speed+=2
   if(strong)fx(a,'attach','冲开对手！')
  }
  a.slip=clamp(a.slip+(draft?h:-h*2.5),0,1)
  if(draft)charge(a,h*.15)
 }
}
function integrate(p,h){
 p.time+=h
 update(p,p,h)
 for(const c of p.cars)update(p,c,h)
 interact(p,h)
 const place=1+p.cars.filter(c=>c.finish!=null?p.finish==null||c.finish<p.finish:c.s>p.s).length
 if(place<p.place&&p.time>1){
  p.passes+=p.place-place
  fx(p,'count',place===1?'抢到第一！':'超车 · 第 '+place+' 名','#faff94',1)
 }
 p.place=place
 if(p.finish!=null){p.done=true;p.time=p.finish;p.won=place<=targetRank(p.level);fx(p,p.won?'win':'fail')}
}
export function tick(p,dt){
 if(!p.started||p.done)return
 while(dt>1e-8&&!p.done){const h=Math.min(dt,1/90);integrate(p,h);dt-=h}
}
