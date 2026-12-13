import {fly} from './sim.mjs'
import {stats} from './career.mjs'
import {targetRank} from './courses.mjs'
for(let i=0;i<12;i++){
 const a=stats({parts:[Math.floor(i*.39),Math.floor(i*.25),Math.floor(i*.2),0],model:i<5?0:i<10?1:2})
 const table=['idle','casual','basic','pro'].map(mode=>{
  const list=Array.from({length:10},(_,k)=>fly(i,mode,1938+k*233,a))
  return [mode,list.filter(r=>r[0]<=targetRank(i)).length,Math.round(list.reduce((s,r)=>s+r[1],0)/10)].join('/')
 })
 console.log(i+1,table.join(' '))
}
import {restore,buy,tune,award} from './career.mjs'
// Sequential campaign. Only spend currency already earned in these races.
for(const mode of ['casual','basic','pro']){
 let a=restore(),round=0,attempts=[]
 for(let i=0;i<12;i++){
  let j=0
  while(j++<80){
   let [place,time]=fly(i,mode,round++*4682+31,stats(a)),won=place<=targetRank(i)
   award(a,{level:i,done:true,time,won,place})
   if(a.unlock>=3&&!a.owned[1])buy(a,1)
   if(i!==1&&i!==2){
    if(!tune(a,0)&&a.parts[0]>=2&&!tune(a,1))tune(a,2)
   }
   if(won)break
  }
  attempts.push(j)
  if(j>=80)break
 }
 console.log(mode,'cleared',a.records.length,'credits',a.credits,'tuning',a.parts,'attempts',attempts,'rounds',round)
}
