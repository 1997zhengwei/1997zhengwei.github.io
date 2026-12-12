// Record poses instead of recording the screen or re-simulating contacts.
import {clamp,diff,dist} from './rules.mjs'
const mix=(a,b,k)=>a+(b-a)*k
export function recorder(){
 let samples=[],round=0,time=0,stop=0,step=0
 let focus=-1
 function reset(){
  samples=[];round=0;time=stop=step=0;focus=-1
 }
 function capture(g){
  if(g.phase==='music'){if(g.round!==round){reset();round=g.round}return}
  if(stop)return
  if(g.round!==round){reset();round=g.round}
  const last=samples.at(-1)
  const finish=g.phase!=='rush'||g.cars[0].locked
  if(last&&!finish&&g.time-last.at<1/30)return
  const cars=g.cars.map(c=>({
    i:c.i,x:c.x,z:c.z,live:c.live,locked:c.locked,yaw:c.yaw,speed:c.speed,steer:c.steer,
    brake:c.brake,dash:c.dash,impact:c.impact,park:c.park
  }))
  const bays=g.bays.map(b=>({i:b.i,x:b.x,z:b.z,open:b.open,owner:b.owner}))
  samples.push({at:g.time,tune:g.tune,big:g.big,field:{...g.field},phase:'rush',cars,bays,stars:[]})
  if(finish){
   stop=g.time
   const winner=bays.find(b=>b.owner===0)
   const claimed=bays.filter(b=>b.open&&b.owner!==null)
   let lastClaim=last?claimed.filter(b=>last.bays[b.i].owner===null):[]
   const byHero=(a,b)=>dist(a,cars[0])-dist(b,cars[0])
   focus=(winner||lastClaim.sort(byHero)[0]||claimed.sort(byHero)[0])?.i??-1
  }
  while(samples.length>2&&g.time-samples[0].at>3.5)samples.shift()
 }
 function begin(){time=samples[0]?.at||0;step=0}
 function next(dt){
  time+=dt*.57
  while(step+1<samples.length&&time>=samples[step+1].at)step++
  const a=samples[step],b=samples[step+1]||a
  const k=clamp((time-a.at)/Math.max(1e-5,b.at-a.at),0,1)
  const state={...a,round,t:time,cars:a.cars.map((c,i)=>{
   const n=b.cars[i]
   return {...c,x:mix(c.x,n.x,k),z:mix(c.z,n.z,k),yaw:c.yaw+diff(n.yaw-c.yaw)*k}
  })}
  const progress=clamp((time-samples[0].at)/Math.max(.01,stop-samples[0].at),0,1)
  const start=samples[0].cars[0],bay=state.bays[focus]||start
  const angle=Math.atan2(start.x-bay.x,start.z-bay.z)
  state.replay={focus,angle,progress,tail:clamp((time-stop)/.64,0,1)}
  return {state,progress,done:time>stop+.76}
 }
 return {capture,begin,next,reset,get available(){return samples.length>=2}}
}
