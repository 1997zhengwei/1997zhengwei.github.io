import {initBattle,battle,cast} from './battle.mjs'
import {tracks,course} from './track.mjs'
import {spec,restore} from './shop.mjs'
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export const merch=['法棍','菠萝','牛奶','西瓜','番茄汁','汽水']
export const drag=x=>Math.sign(x)*Math.pow(clamp((Math.abs(x)-.014)/.17,0,1),1.22)
function driver(s,d,tune){
 return {s,d,...tune,speed:0,dx:0,steer:0,air:0,vz:0,peak:0,fly:0,time:0,cargo:6,hit:0,launch:0,intro:false,
  steps:0,pickups:0,tickets:0,best:0,jumps:0,coast:0,skid:0,cool:0,landing:0,tilt:0,ramp:null,complete:false,done:false,
  side:0,fast:false,fork:0,brush:0,idx:0,split:0,draft:false,chooses:[],splits:[]}
}
export function game(track=tracks[0],items=course(track),save=restore(),seed=Math.random()*1337){
 for(const o of items){o.hit=false;o.attracted=false}
 const p={...driver(0,0,spec(save)),track,items,level:track.id,pro:!!save.pro,events:[],rank:6,paid:0,prize:0,seed}
 p.bots=[[-4,4],[0,4],[4,4],[-2,8],[2,8],[-4,0],[4,0]].map(([d,s],i)=>{
  const skill=[.64,.84,.45,.95,.78,.57,.69][i]
  return {...driver(s,d,{cap:14.7+skill*10.1+[0,1,2,1.45,2,1.8,2.35,2.65][track.id]*(.65+skill*.85)+(save.pro?4.85:0),shield:0,reach:0,boost:0}),id:i,skill,
    target:d,think:0,seen:new Set(),rng:(Math.floor(seed*1e5)+i*45817)>>>0}
 })
 initBattle(p)
 return p
}
function rand(a){
 a.rng=(Math.imul(a.rng,1664525)+1013904223)>>>0
 return a.rng/4294967296
}
// Replan at human reaction intervals. All seven drive the same ramps, bends and obstacles.
function pilot(a,p){
 if(a.time>=a.think){
  a.think=a.time+.15+.12*(1-a.skill)+rand(a)*.09
  const f=p.track.forks[a.fork],dist=f?f.s-a.s:Infinity
  if(dist<47&&!a.route)a.route=rand(a)<.22+.68*a.skill?f.fast:-f.fast
  const side=a.side||(dist<36?a.route:0)
  let best=-Infinity
  const look=11+a.speed*(.53+.36*a.skill)
  for(const d of [-5.2,-3.5,-1.65,0,1.65,3.5,5.2]){
   if(side&&d*side<1)continue
   let value=-.38*Math.abs(a.d-d)+rand(a)*1.65
   if(side)value-=Math.abs(d-side*3.45)*.8
   for(let i=a.idx;i<p.items.length;i++){
    const o=p.items[i],z=o.s-a.s
    if(z>look)break
    if(z<1||Math.abs(o.d-d)>o.w/2+.83)continue
    const weight=1-z/(look+5)
    value+=weight*(o.k==='coin'?3.5*a.skill:o.k==='ramp'?8:-17*a.skill)
   }
   for(const b of [p,...p.bots])if(b!==a&&b.s>a.s&&b.s-a.s<9&&Math.abs(b.d-d)<1.55)value-=3
   if(value>best){best=value;a.target=d}
  }
  if(!side&&rand(a)>.82+a.skill*.18)a.target=a.d
 }
 return clamp((a.target-a.d-a.dx*.081)*.48,-.93,.93)
}
function bump(a,k,dir){
 if(a.cool>0||a.launch)return
 a.cool=.77;a.hit=1;a.dx=dir*5
 if(a.shield){
  a.shield--;a.events?.push({type:'guard'});a.speed*=.95;return
 }
 const loss=Math.min(a.cargo,k==='van'?2:1)
 a.cargo-=loss
 a.events?.push({type:'hit',k,loss})
 if(!a.cargo){
  a.events?.push({type:'spill'});a.launch=.001;a.speed=0;return
 }
 a.speed*=k==='van'?.48:.71
}
function constrain(a){
 a.d=clamp(a.d,-6.24,6.24)
 if(a.side&&a.d*a.side<.83){a.d=a.side*.83;a.dx=0}
}
function drive(a,p,turn,brake,dt){
 if(a.done||a.launch)return
 const {track,items}=p,s=a.s
 a.time+=dt
 a.hit=Math.max(0,a.hit-dt*3.2);a.cool=Math.max(0,a.cool-dt);a.brush=Math.max(0,a.brush-dt)
 a.landing=Math.max(0,a.landing-dt*4);a.skid=Math.max(0,a.skid-dt);a.coast=Math.max(0,a.coast-dt)
 const rough=track.stairs.some(([start,stop,sign])=>s>start&&s<stop&&a.d*sign>.35&&a.air===0)
 a.steps=rough?Math.abs(Math.sin(s*Math.PI)):0
 if(rough&&!brake)a.coast=1.6+a.boost
 if(a.fast&&!brake)a.coast=1.25+a.boost
 const limit=(a.cap+(a.coast>0?5:0)+(a.fast?4.5:0)+(a.draft?3:0)+(a.cola?13:0))*(a.wrap?.61:1)
 const stopping=brake&&!a.air&&a.speed>=6
 const downhill=clamp((track.y(s)-track.y(s+1))/.15,0,2)
 const dv=stopping?-19:(4.8+downhill*.61)*(1-(a.speed/(limit+1.85))**2)+(rough?2:0)+(a.fast?4:0)+(a.draft?2.3:0)+(a.cola&&!a.wrap?14:0)
 a.speed=clamp(a.speed+dt*dv,0,Math.max(limit+2,a.speed-5.8*dt))
 a.steer+=(turn-a.steer)*(1-Math.exp(-dt*(turn?16:25)))
 const slip=a.skid>0?Math.sin(a.skid*9)*5:0
 a.dx+=(a.steer*(a.air>0?7.2:12.3)+slip-a.dx)*(1-Math.exp(-dt*(a.air>0?5:16)))
 a.d+=(a.dx+(a.ramp?0:a.push))*dt;a.s+=a.speed*dt
 const f=track.forks[a.fork]
 if(f&&a.s>=f.s&&!a.side){
  a.side=Math.abs(a.d)<.08?Math.sign(a.dx)||f.fast:Math.sign(a.d)
  a.fast=f.fast===a.side;a.chooses.push(a.side)
  a.events?.push({type:a.fast?'fast':'collect'})
 }
 if(f&&a.s>=f.e){a.fork++;a.side=a.route=0;a.fast=false}
 if(Math.abs(a.d)>6.24&&!a.stagger&&!a.air&&Math.abs(a.dx)>2)bump(a,'edge',-Math.sign(a.d))
 constrain(a)
 if(a.launch)return
 if(a.vz||a.air&&!a.ramp){
  a.vz-=18*dt;a.air+=a.vz*dt
  if(a.air<=0){
   a.air=a.vz=0;a.landing=1;a.fly=a.s-a.startFly;a.best=Math.max(a.best,a.fly)
   a.events?.push({type:'land',distance:a.fly});a.coast=1.5+a.boost
  }
 }
 while(a.idx<items.length&&items[a.idx].s<s-2.2)a.idx++
 for(let i=a.idx;i<items.length;i++){
  const o=items[i]
  if(o.s>a.s+(a.magnet?9:7))break
  if(a===p?o.hit:a.seen.has(i))continue
  if(a.side&&o.d*a.side<0)continue
  const x=a.d-o.d
  if(o.k==='ramp'){
   if(!a.vz&&a.s>=o.s-6&&s<o.s-6&&Math.abs(x)<o.w/2+.13)a.ramp=o
   if(a.ramp===o){
    a.d=clamp(a.d,o.d-o.w/2+.25,o.d+o.w/2-.25)
    a.air=1.3*clamp(1+(a.s-o.s)/6,0,1)
    if(a.s>=o.s){
     a.ramp=null;a.vz=5.6+a.speed*.155;a.jumps++;a.startFly=a.s;a.events?.push({type:'jump'})
    }
   }
   continue
  }
  const coin=o.k==='coin'
  const pull=coin&&!o.energy&&a.magnet>0&&Math.abs(x)<9&&o.s-a.s<=8&&o.s>=a.s-1.15&&
    (!track.spread(o.s)||a.side*o.d>0)
  if(!pull&&(Math.abs(x)>o.w*.5+(coin?.8+a.reach:.5)||Math.abs(o.s-a.s)>(o.k==='van'?1.95:1.15)))continue
  if(pull){a.pulled++;if(a===p)o.attracted=true}
  if(!coin&&(a.air>=(o.k==='van'?1.78:.65)||a.cool))continue
  if(a===p)o.hit=true
  else a.seen.add(i)
  if(coin){
   a.pickups++;if(!o.energy)a.tickets++
   a.coast=Math.max(a.coast,1.35+a.boost)
   a.speed+=Math.max(0,Math.min(1.5,a.cap+7-a.speed))
   a.events?.push({type:o.energy?'energy':'ticket'})
   if(a.pickups%12===0&&a.cargo<6){a.cargo++;a.events?.push({type:'refill'})}
  }else if(o.k==='banana'){if(a.giant)continue;a.skid=.82;a.events?.push({type:'skid'})}
  else bump(a,o.k,Math.sign(x)||1)
  if(a.launch)return
 }
 a.peak=Math.max(a.peak,a.speed)
 const mark=(a.splits.length+1)*track.length/6
 if(a.s>=mark)a.splits.push(a.time-(a.s-mark)/Math.max(a.speed,.1))
 if(a.s>=track.length){
  a.time=a.splits[5]||a.time;a.s=track.length;a.complete=true;a.done=true;a.events?.push({type:'finish'})
 }
}
// Soft side contact. Never push through the central barrier or deal cargo damage.
function contacts(p){
 const grid=[p,...p.bots]
 for(let i=0;i<grid.length;i++){
  const a=grid[i]
  if(a.done||a.launch)continue
  for(let j=i+1;j<grid.length;j++){
   const b=grid[j],gap=b.s-a.s
   if(b.done||b.launch||Math.abs(gap)>2.1||Math.abs(a.air-b.air)>1.25||a.side*b.side<0)continue
   const sign=Math.sign(b.d-a.d)||(a.d>0?-1:1),space=1.65+.56*(a.grow+b.grow)-Math.abs(b.d-a.d)
   if(space<=0)continue
   const large=a.giant&&!b.giant?a:b.giant&&!a.giant?b:null
   if(large){
    const small=large===a?b:a,dir=large===a?sign:-sign
    if(!small.ramp){
     small.d+=dir*space;constrain(small)
     if(!small.stagger&&!small.immune){
      small.push=dir*15;small.speed*=.78;small.stagger=.55;small.immune=2.2
      large.pushHits++
      if(large===p||small===p)p.events.push({type:large===p?'shove':'shoved'})
     }
    }
    continue
   }
   const close=!a.brush&&!b.brush
   if(close){
    a.brush=b.brush=.45
    const rear=gap>=0?a:b
    rear.speed*=.955
    if(!i)p.events.push({type:'rub'})
   }
   // Yield the racing line to the human when squeezed at a road edge.
   const push=space+(close?.11:0)
   if(!a.ramp){a.d-=sign*push*(i?.5:.12);constrain(a)}
   if(!b.ramp){b.d+=sign*Math.max(0,1.67-sign*(b.d-a.d));constrain(b)}
   if(!a.ramp&&i){a.d-=sign*Math.max(0,1.65-sign*(b.d-a.d));constrain(a)}
  }
 }
}
export function step(p,u,dt){
 if(p.done||p.intro)return
 if(p.launch){
  p.launch+=dt;p.hit=Math.max(0,p.hit-dt*3)
  if(p.launch>2.1)p.done=true
  return
 }
 if(u.use)cast(p)
 battle(p,dt)
 p.draft=p.speed>8&&p.bots.some(b=>!b.launch&&!b.done&&b.s-p.s>2.1&&b.s-p.s<14&&Math.abs(b.d-p.d)<1.5&&p.side*b.side>=0)
 drive(p,p,u.turn||0,u.brake,dt)
 for(const a of p.bots)if(!a.done&&!a.launch)drive(a,p,pilot(a,p),false,dt)
 contacts(p)
 p.rank=1+p.bots.filter(b=>b.complete?(!p.complete||b.time<p.time):!b.launch&&b.s>p.s).length
}

