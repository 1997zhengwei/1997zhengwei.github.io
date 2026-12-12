// Music stops, the lights come on. Distances in metres; x goes right, z down.
import {tune,countNotes} from './upgrade.mjs'
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const slots=[12,8,5,3,1]
export const knockout=[26,21,16,12,9,6,4,3,2,1]
const grids=[[6,6],[6,6],[6,4],[4,4],[4,4],[4,4],[4,2],[4,2],[2,2],[2,2]]
const limits=([x,z])=>({x:x*3.6+1.6,z:z*5.1+2.6})
export const large=limits(grids[0])
export const safe=2.02
export const field=Object.freeze({x:16,z:23})
export const diff=a=>Math.atan2(Math.sin(a),Math.cos(a))
const turns=[2,3,7,11,15,14,13,12,8,4,0,1]
const rx=[-10.8,-3.6,3.6,10.8],rz=[-15.3,-5.1,5.1,15.3]
function seedRand(g){
 g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0
 return g.seed/4294967296
}
function mix(g,list){
 const a=list.slice()
 for(let n=a.length-1;n>0;n--){
  const k=Math.floor(seedRand(g)*(n+1));[a[n],a[k]]=[a[k],a[n]]
 }
 return a
}
const speed=c=>Math.hypot(c.vx,c.vz)
function vehicle(i,big){
 const place=[13,2,4,7,6,15,0,9,10,14,11,5,1,12,3,8][i]
 const start=big?launch[i]:place
 const x=big?(start%6-2.5)*7.2:rx[place%4],z=big?((start/6|0)-2.5)*10.2:rz[place>>2]
 return {i,x,z,vx:0,vz:0,yaw:i?Math.atan2(-z,x):0,steer:0,brake:false,
 live:true,locked:false,aim:null,impact:0,park:0,slot:null,speed:0,delay:0,
 route:0,follow:null,charge:0,dash:0,bump:0,think:0,level:0}
}
const launch=[32,...Array.from({length:36},(_,i)=>(i*13+3)%36).filter(i=>![0,5,30,35,32].includes(i))]
// Each contraction leaves the centre of the old grid in place. Move the rails
// during the music, so that no car teleports and no marked bay becomes invalid.
function floorPlan(g){
 const shape=grids[g.round-1]
 g.from={...g.field};g.to=limits(shape)
 g.shrink=g.from.x!==g.to.x||g.from.z!==g.to.z
 const active=g.bays.filter(b=>Math.abs(b.x)<g.to.x&&Math.abs(b.z)<g.to.z)
 g.activeBays=active
 const edge=active.filter(b=>Math.abs(b.x)>g.to.x-6||Math.abs(b.z)>g.to.z-8)
 g.loop=edge.sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x)).map(b=>b.i)
 g.inside=active.filter(b=>!g.loop.includes(b.i))
 const spots=[]
 for(let x=1-shape[0]/2;x<shape[0]/2;x++)for(let z=1-shape[1]/2;z<shape[1]/2;z++)spots.push([x*7.2,z*10.2])
 if(shape[1]===2)for(const x of [-1,1])for(const z of [-1,1])spots.push([x*(g.to.x-4),z*6.1])
 g.spots=spots
}
export function create(seed=1234,hard=false,big=false,notes=0,car=0){
 notes=countNotes(notes)
 const g={seed,hard,big,notes,car,tune:tune(notes,car),slots:big?knockout:slots,field:{...(big?large:field)},loop:turns,
  cars:Array.from({length:big?32:16},(_,i)=>vehicle(i,big)),
  bays:Array.from({length:big?36:16},(_,i)=>({i,x:big?(i%6-2.5)*7.2:rx[i%4],z:big?((i/6|0)-2.5)*10.2:rz[i>>2],open:false,owner:null,glow:0})),
  phase:'music',round:1,time:0,t:0,cut:0,events:[],remaining:0,results:[],bodies:big?32:16,rank:big?32:16,
  complete:false,points:0,shoves:0,active:0,travel:0,knock:0,stars:[],earned:0,fastest:null}
 begin(g)
 return g
}
function begin(g){
 g.phase='music';g.t=0;g.cut=5.5+Math.floor(seedRand(g)*6)*.5
 g.bodies=g.cars.filter(c=>c.live).length
 g.remaining=g.slots[g.round-1]
 if(g.big)floorPlan(g)
 else g.activeBays=g.bays
 g.active=0;g.travel=0;g.knock=0;g.steered=false
 for(const b of g.bays){b.open=false;b.owner=null;b.glow=0}
 for(const c of g.cars){
  if(!c.live)continue
  c.locked=false;c.aim=c.slot=null;c.park=c.dash=c.charge=c.bump=0;c.think=0
  c.route=g.loop.reduce((a,i)=>dist(g.bays[i],c)<dist(g.bays[a],c)?i:a,g.loop[0])
  c.dir=g.big&&c.i%4===0?-1:1
  c.route=(g.loop.indexOf(c.route)+c.dir+g.loop.length)%g.loop.length
  c.follow=g.bays[g.loop[c.route]]
  c.level=.84+.24*seedRand(g)
  const progress=4*(g.round-1)/(g.slots.length-1)
  c.delay=(g.hard?.52:1.32)-(g.hard?.085:.24)*progress+seedRand(g)*(g.hard?.44:.9)
 }
 g.stars=mix(g,g.big?g.spots:[[-7.2,0],[7.2,0],[0,-10.2],[0,10.2],[0,0],[-7.2,-10.2],[7.2,10.2],[-7.2,10.2],[7.2,-10.2]]).slice(0,g.big?Math.min(10,3+Math.ceil(g.bodies/4)):5).map(([x,z])=>({x,z,on:true}))
 g.events.push({type:'music'})
}
function open(g){
 g.phase='rush';g.t=0
 const hero=g.cars[0]
 let choices=mix(g,g.activeBays)
 // Avoid a stationary car winning simply by spawning on a former spot.
 if(g.round===g.slots.length){
  const live=g.cars.filter(c=>c.live)
  const near=choices.filter(b=>Math.max(...live.map(c=>dist(b,c)))<20)
  const merit=b=>{
   const ds=live.map(c=>dist(b,c))
   return Math.max(...ds)-Math.min(...ds)+Math.max(0,6-Math.min(...ds))*2+.2*Math.max(...ds)
  }
  choices=(near.length?near:choices).sort((a,b)=>merit(a)-merit(b))
 }else if(g.round>1){
  choices.sort((a,b)=>Number(g.cars.some(c=>c.live&&dist(c,a)<2.5))-Number(g.cars.some(c=>c.live&&dist(c,b)<2.5)))
 }
 if(g.round<g.slots.length)choices.sort((a,b)=>Number(dist(hero,a)<2.5)-Number(dist(hero,b)<2.5))
 for(const b of choices.slice(0,g.remaining))b.open=true
 for(const c of g.cars)if(c.live){
  c.follow=null;c.think=0
  if(c.charge>=1&&c.speed>1){c.dash=c.i?.72:g.tune.seconds;c.charge=0}
 }
 g.events.push({type:'cut'})
 if(hero.dash)g.events.push({type:'boost'})
}
function park(g,c,b){
 c.park=1;c.locked=true;c.slot=b;c.vx=c.vz=c.speed=0;c.brake=true;c.dash=0
 b.owner=c.i;b.glow=1;g.remaining--;g.active++
 if(!c.i){
  const perfect=dist(c,b)<.95,pts=Math.round(1100+g.round*200+Math.max(0,5-g.t)*170+(perfect?350:0)+g.knock*75)
  g.results.push({round:g.round,elapsed:g.t,order:g.active,perfect,pts,slot:b.i,left:g.remaining})
  g.fastest=Math.min(g.fastest??Infinity,g.t)
  g.points+=pts;g.events.push({type:'lock',pts,perfect})
 }
}
function seal(g){
 const hero=g.cars[0]
 g.phase='recap';g.t=0
 g.rank=hero.locked?g.active:Math.max(2,g.active+1)
 if(!hero.locked){g.phase='end';g.events.push({type:'out'});return}
 for(const c of g.cars)if(!c.locked)c.live=false
 if(g.round===g.slots.length){g.rank=1;g.complete=true;g.events.push({type:'win'})}
 else g.events.push({type:'next'})
}
function bot(g,c,dt){
 if(g.phase==='music'){
  if(dist(c,c.follow)<3.9||c.think>2.6){
   c.route=(c.route+c.dir+g.loop.length)%g.loop.length;c.think=0
   c.follow=g.bays[g.loop[c.route]]
   if(g.big){
    if(g.inside.length&&seedRand(g)<.38)c.follow=g.inside[Math.floor(seedRand(g)*g.inside.length)]
   }else if(seedRand(g)<.21)c.follow=g.bays[[5,6,9,10][Math.floor(seedRand(g)*4)]]
  }
  c.think+=dt
  const a=c.follow,d=Math.max(.001,dist(a,c))
  return [(a.x-c.x)/d,(a.z-c.z)/d,6.75*c.level]
 }
 if(g.t<c.delay)return [0,0,0]
 c.think-=dt
 if(!c.follow||c.follow.owner!==null||c.think<=0){
  let min=Infinity,chosen=null
  for(const b of g.bays)if(b.open&&b.owner===null){
   let merit=dist(c,b)
   for(const a of g.cars)if(a!==c&&a.live&&!a.locked&&a.follow===b&&dist(a,b)<merit)merit+=5.5
   if(c.follow===b)merit-=1.8
   if(merit<min){min=merit;chosen=b}
  }
  c.follow=chosen;c.think=.24+.42*seedRand(g)
 }
 if(!c.follow)return [0,0,0]
 const b=c.follow,d=Math.max(.001,dist(c,b))
 let x=(b.x-c.x)/d,z=(b.z-c.z)/d
 for(const other of g.cars){
  if(!other.live||!other.locked)continue
  const dx=other.x-c.x,dz=other.z-c.z,forward=dx*x+dz*z,side=dx*z-dz*x
  if(forward>0&&forward<5&&Math.abs(side)<3.2&&d>forward){
   const dir=side>0?-1:1,xx=x;x+=dir*z*1.38;z-=dir*xx*1.38
  }
 }
 const l=Math.hypot(x,z)
 return [x/l,z/l,Math.min((g.hard?12.3:7.2+(1+4*(g.round-1)/(g.slots.length-1))*.98)*c.level,Math.max(0,d-.22)*4.1)]
}
function control(g,c,u,dt){
 if(c.locked){
  const k=1-Math.exp(-dt*9)
  c.x+=(c.slot.x-c.x)*k;c.z+=(c.slot.z-c.z)*k
  c.yaw+=diff(Math.cos(c.yaw)<0?Math.PI-c.yaw:-c.yaw)*k
  c.steer=0;return
 }
 c.bump=Math.max(0,c.bump-dt);c.impact=Math.max(0,c.impact-3.6*dt);c.dash=Math.max(0,c.dash-dt)
 let x,z,target
 if(c.i){[x,z,target]=bot(g,c,dt)}
 else{
  x=u.x||0;z=u.z||0
  const l=Math.hypot(x,z)
  target=clamp((l-.085)/.83,0,1)*12.6
  if(target>1)g.steered=true
  if(l>0){x/=l;z/=l}
  if(g.phase==='rush'&&target>0&&c.charge>=1){c.charge=0;c.dash=g.tune.seconds;g.events.push({type:'boost'})}
 }
 if(c.dash>0)target*=1.38
 const turn=target>0?diff(Math.atan2(x,-z)-c.yaw):0
 c.steer=clamp(turn*1.25,-1,1)
 c.yaw+=clamp(turn,-7*dt,7*dt)
 c.brake=target<c.speed-.36
 const k=1-Math.exp(-dt*(c.bump>.22?4:!target?16:c.i?6.8:10.2))
 c.vx+=(x*target-c.vx)*k;c.vz+=(z*target-c.vz)*k
 c.x+=c.vx*dt;c.z+=c.vz*dt
 c.speed=speed(c)
 if(g.phase==='music'&&c.speed>1.2){
  if(!c.i)g.travel+=c.speed*dt
  c.charge=Math.min(1,c.charge+c.speed*dt/79*(c.i?1:g.tune.charge))
  for(const note of g.stars)if(note.on&&dist(note,c)<1.75&&(!c.i||g.t>3.8)){
   note.on=false;c.charge=Math.min(1,c.charge+.53*(c.i?1:g.tune.charge))
   if(!c.i){
    const onBeat=Math.abs(g.t*2-Math.round(g.t*2))<.15
    const gain=onBeat?2:1,old=g.tune
    g.earned+=gain;g.notes+=gain;g.tune=tune(g.notes,g.car)
    g.events.push({type:'note',onBeat,gain,up:g.tune!==old})
   }
  }
 }
}
function bound(c,field){
 for(const axis of ['x','z']){
  const limit=field[axis]-1.88
  if(Math.abs(c[axis])>limit){
   const sign=Math.sign(c[axis])
   c[axis]=limit*sign
   if(c['v'+axis]*sign>0)c['v'+axis]*=-.2
  }
 }
}
function contact(g,a,b,first){
 if(a.locked&&b.locked)return
 const x=b.x-a.x,z=b.z-a.z
 if(Math.abs(x)>4||Math.abs(z)>4)return
 const d=Math.hypot(x,z),nx=d>1e-7?x/d:1,nz=d>1e-7?z/d:0
 const width=c=>1.025+.73*Math.abs(nx*Math.sin(c.yaw)-nz*Math.cos(c.yaw))
 const depth=width(a)+width(b)-d
 if(depth<=0)return
 // Cars are ordered with the human at index zero. Reduce the share of
 // separation and rebound taken by the heavier car. Locked spaces are absolute.
 const player=a.i===0&&!b.locked&&!a.locked
 let k=a.locked?0:b.locked?1:a.dash>0?.24:b.dash>0?.76:.5
 if(player)k=k/(k+(1-k)*g.tune.mass)
 a.x-=nx*depth*k;a.z-=nz*depth*k;b.x+=nx*depth*(1-k);b.z+=nz*depth*(1-k)
 const v=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
 if(!first||v<=0)return
 const energy=v*(a.dash||b.dash?1.62:1.12)
 const forward=player?clamp((a.vx*nx+a.vz*nz-2)/7,0,1):0
 const push=energy*(1-k)*(1+(g.tune.hit-1)*forward)
 a.vx-=nx*k*energy;a.vz-=nz*k*energy;b.vx+=nx*push;b.vz+=nz*push
 if(v>4&&!a.locked&&!b.locked&&!a.bump&&!b.bump){
  a.impact=b.impact=.94
  if(a.i===0) {
   if(a.dash&&g.phase==='rush'){g.shoves++;g.knock++}
   g.events.push({type:'hit',x:(a.x+b.x)/2,z:(a.z+b.z)/2,boost:a.dash>0})
  }
  a.bump=b.bump=.29
 }
}
export function step(g,u,dt){
 if(g.phase==='end')return
 g.time+=dt;g.t+=dt
 if(g.phase==='recap'){
  for(const c of g.cars)if(c.live&&c.locked)control(g,c,{},dt)
  if(g.t>=1.55){if(g.complete)g.phase='end';else {g.round++;begin(g)}}
  return
 }
 if(g.big&&g.shrink){
  const v=clamp((g.t-.15)/2.35,0,1),k=v*v*(3-2*v)
  for(const axis of ['x','z'])g.field[axis]=g.from[axis]+k*(g.to[axis]-g.from[axis])
  if(v>=1)g.shrink=false
 }
 if(g.phase==='music'&&g.t>=g.cut)open(g)
 const cars=g.cars.filter(c=>c.live)
 for(const c of cars)control(g,c,u,dt)
 for(let k=0;k<3;k++){
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)contact(g,cars[i],cars[j],k===0)
  for(const c of cars)bound(c,g.field)
 }
 if(g.phase==='rush'){
  for(const b of g.bays)b.glow=Math.max(0,b.glow-dt)
  for(const c of cars)if(!c.locked){
   const b=g.bays.find(b=>b.open&&b.owner===null&&dist(c,b)<safe)
   c.aim=b||null
   c.park=b&&speed(c)<3&&(c.i||g.steered)?Math.min(1,c.park+dt/(c.i?.38:g.tune.park)):0
   if(c.park>=1)park(g,c,b)
  }
  if(g.remaining===0||g.t>8.5){
   if(g.remaining&&g.cars[0].locked){
    const free=g.bays.filter(b=>b.open&&b.owner===null)
    for(const b of free){
     const best=cars.filter(c=>!c.locked).sort((a,c)=>dist(a,b)-dist(c,b))[0]
     if(best)park(g,best,b)
    }
   }
   seal(g)
  }
 }
}
