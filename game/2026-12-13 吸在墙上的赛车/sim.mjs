import {spawn,launch,tick,move,available,inner,nitro,wrap} from './orbit.mjs'
import {pathToFileURL} from 'node:url'
export function fly(level,mode,seed,setup={}){
 const p=spawn(level,seed,setup)
 let rnd=seed;const roll=()=>((rnd=(Math.imul(rnd,1664525)+1013904223)>>>0)/4294967296)
 let seen=-1
 let next=0
 launch(p)
 while(!p.done&&p.time<150){
  if(mode!=='idle'&&p.time>=next){
   next+=mode==='pro'?.32:mode==='casual'?.1:.51
   const g=p.gates[p.index],d=(g?.s??Infinity)-p.s
   let wall=p.goal,best=-100
   for(let j=0;j<8;j+=8/available(p)){
    const kind=d<58?g.items.find(a=>a.wall===j)?.type:''
    const cost=({ring:1.85,shield:p.shield?.1:.9,bolt:3,warp:5,pad:3,gap:-12,rock:-12,zap:-12,block:-12})[kind]||0
    const k=inner(p.route[Math.floor(p.s+16)],j)
    const score=(mode==='inner'?20*k:mode==='outer'?-20*k:mode==='safe'?kind==='block'?-10:0:
     mode==='basic'||mode==='casual'?cost:cost+k*29+(p.mag===1&&wrap(p.goal-j)===4?2.4:0))+(j===p.goal?.38:0)
    if(score>best){best=score;wall=j}
   }
   if(mode==='casual'){
    if(g&&g!==seen&&d<39){
     seen=g
     if(roll()>.32||g.items.some(x=>x.wall===p.wall&&['rock','gap','zap','block'].includes(x.type)))move(p,wall)
    }
   }else if(!p.flight)move(p,wall)
   if(p.boost<=0)nitro(p)
  }
  tick(p,1/30);p.events.length=0
 }
 return [p.place,p.time,p.short,p.shots,p.log.filter(e=>e.label==='block').length,p.caught,p.cars[0].finish||p.time+(p.total-p.cars[0].s)/52]
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const n=Number(process.argv[2])||5
 for(let i=0;i<3;i++)for(let mode of ['idle','casual','inner','outer','basic','pro']){
 const runs=Array.from({length:n},(_,j)=>fly(i,mode,4872+j*30841))
 console.log(i+1,mode,'top3',runs.filter(a=>a[0]<=3).length,'wins',runs.filter(a=>a[0]===1).length,runs[0].map((_,k)=>+(runs.reduce((s,r)=>s+r[k],0)/n).toFixed(1)).join(' '))
 }
}
