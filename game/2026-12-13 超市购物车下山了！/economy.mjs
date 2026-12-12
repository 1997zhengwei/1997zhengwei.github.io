// Run independent sets with deterministic inputs. No browser state is read.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {simulate} from './check.mjs'
import {tracks} from './track.mjs'
import {restore,deposit,models,mods} from './shop.mjs'
if(isMainThread){
 const count=Number(process.argv[2]||400)
 const queue=tracks.flatMap(({id})=>['casual','expert'].map(skill=>({id,skill,count})))
 const results=[]
 async function run(){
  while(queue.length){
   const data=queue.shift()
   const sample=await new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:data})
    w.on('message',resolve);w.on('error',reject)
   })
   console.log(sample.join(' '));results.push(sample)
  }
 }
 console.log("Station Pilot Races Finishes Mean-winnings Min P50 Max Mean-time")
 await Promise.all(Array.from({length:5},run))
 for(const skill of ['casual','expert']){
  const gain=results.filter(x=>x[1]===skill).reduce((a,x)=>a+x[4],0)/tracks.length
  const prices=[mods[2].cost[0],models[1].price,models[2].price,models.reduce((a,x)=>a+x.price,0)+mods.flatMap(m=>m.cost).reduce((a,b)=>a+b,0)]
  console.log(skill,'income',gain,'expected runs at fixed base-car rate',prices.map(price=>Math.ceil(price/gain)))
 }
}else{
 const {id,skill,count}=workerData
 const gains=[];let countOK=0,time=0
 for(let i=0;i<count;i++){
  const s=restore()
  const p=simulate(id,skill,111+i*3989,1/60,s)
  deposit(s,p)
  gains.push(s.wallet)
  if(p.complete){countOK++;time+=p.time}
 }
 gains.sort((a,b)=>a-b)
 parentPort.postMessage([id+1,skill,count,countOK,+(gains.reduce((a,b)=>a+b,0)/count).toFixed(2),gains[0],gains[Math.floor(count/2)],gains.at(-1),+(time/Math.max(1,countOK)).toFixed(2)])
}
