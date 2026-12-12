import {create,dist,step,clamp} from './rules.mjs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
export function pilot(g,skill,rand){
 const c=g.cars[0],expert=skill==='pro'
 if(c.locked||skill==='idle')return {}
 let target
 if(g.phase==='music'){
  const a=g.time*.71
  target={x:Math.cos(a)*7.2,z:Math.sin(a)*10.2}
 }else if(g.phase==='rush'){
  const busy=g.bays.filter(b=>b.open&&b.owner===null)
  if(!busy.length)return {}
  const delay=expert?.18:skill==='rookie'?1.4:.71
  if(g.t<delay)return {}
  const score=b=>dist(b,c)+(!expert?0:g.cars.filter(k=>k.live&&k.i&&k.follow===b&&dist(k,b)<dist(c,b)).length*3)
  target=busy.sort((a,b)=>score(a)-score(b))[0]
 }else return {}
 const d=dist(target,c)
 if(d<1.45)return {}
 const mag=clamp(d/(expert?4.3:3),.35,1)
 const noise=expert?.12:skill==='rookie'?.62:.35
 return {x:mag*(target.x-c.x)/d+(rand()-.5)*noise,z:mag*(target.z-c.z)/d+(rand()-.5)*noise}
}
export function sim(seed,skill,hard=false,dt=1/60,big=false,notes=0,car=0){
 const g=create(seed,hard,big,notes,car)
 let a=seed,rand=()=>((a=Math.imul(a,22695477)+1>>>0)/4294967296)
 let u={},next=0,phase='',round=0,closed=0
 const wait=[]
 while(g.phase!=='end'&&g.time<205){
  if(g.time>=next||phase!==g.phase){
   u=pilot(g,skill,rand)
   next=g.time+(skill==='pro'?.067:skill==='rookie'?.26:.15)+rand()*.05
  }
  phase=g.phase;round=g.round
  step(g,u,dt)
  for(const c of g.cars)if(c.live){
   if(!(Math.abs(c.x)<=g.field.x-1.879&&Math.abs(c.z)<=g.field.z-1.879&&Number.isFinite(c.yaw)))throw Error('outside')
  }
  if(g.cars[0].locked&&g.phase==='rush')closed+=dt
  if(phase==='rush'&&g.phase!=='rush'){
   const set=g.bays.filter(b=>b.owner!==null)
   assert.equal(g.bodies,round===1?g.cars.length:g.slots[round-2])
   assert.equal(g.bays.filter(b=>b.open).length,g.slots[round-1])
   assert.ok(g.bays.every(b=>!b.open||(Math.abs(b.x)<g.field.x-2.6&&Math.abs(b.z)<g.field.z-3.3)))
   assert.equal(g.shrink||false,false)
   if(g.phase==='recap')assert.equal(g.cars.filter(c=>c.live).length,g.slots[round-1])
   assert.equal(new Set(set.map(b=>b.owner)).size,set.length)
   if(g.phase==='recap')assert.equal(set.length,g.slots[round-1])
   wait.push(closed);closed=0
  }
  g.events.length=0
 }
 assert.equal(g.phase,'end');assert.equal(g.complete,g.results.length===g.slots.length)
 const time=g.time;step(g,{x:.5,z:-1},dt);assert.equal(time,g.time)
 assert.equal(g.notes,notes+g.earned)
 return {round:g.results.length,wait,t:g.time,rank:g.rank,earned:g.earned}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const big=process.argv.includes("--big")
 const notes=process.argv.includes('--max')?340:0
 const n=Number(process.argv[2])||50
 for(const hard of [false,true])for(const skill of ['idle','rookie','average','pro']){
  const runs=Array.from({length:n},(_,i)=>sim(2069+i*32771,skill,hard,1/60,big,notes))
  const waits=runs.flatMap(r=>r.wait)
  const hist=Array.from({length:big?11:6},(_,j)=>runs.filter(r=>r.round>=j).length)
  console.log({hard,skill,notes,hist,wait:Math.max(...waits).toFixed(1),mean:(runs.reduce((a,r)=>a+r.t,0)/n).toFixed(1)})
 }
 for(const hz of [30,60,90,120])sim(75,'pro',false,1/hz,big,notes)
}
