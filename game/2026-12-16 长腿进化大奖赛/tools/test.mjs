import {kick,target} from '../src/league.mjs'
import {start,rng,step,reward} from '../src/race.mjs'
import assert from 'node:assert/strict'
export function drive(level,i,mode,skin=0,lv=1,ko=false){
 const r=start(level,1037+i*717,skin,lv,ko),p=r.p,rand=rng(i+13),control=rng(1631+i*927)
 let n=-1,startAt=0,release=0,x=0,fail=false,green=false
 assert.equal(p.place,6)
 while(!r.over){
  let o=r.tests[p.idx],d=o?.s-p.s
  if(p.idx!==n){
   startAt=14+10*rand();release=9+rand()*8;n=p.idx
   fail=control()<.18;green=control()<.55
   if(o&&mode!=='center')x=o.type==='f'&&green?-o.x:o.x
   if(mode==='casual'&&fail&&o&&'cfjp'.includes(o.type))x=0
  }
  let hold=o&&(o.type==='g'?d<40&&d>release:'cjw'.includes(o.type)&&d<startAt)
  if(mode!=='center'&&o){
   hold=(o.type==='g'?d<44&&d>(mode==='casual'&&fail?4:14):(o.type==='v'||o.type==='w'||o.type==='j'&&o.gap<0||o.type==='f'&&green)&&d<(mode==='casual'&&fail?9:24))
  }
  if(mode!=='center'&&r.t>0){
   const a=target(r)
   if(a?.ball||a?.list?.length||a&&p.place===1&&(!o||d>48))kick(r)
  }
  step(r,1/90,{hold,x})
  assert.ok(r.t<140)
 }
 return [p.place,p.clock,p.peak,reward(p),p.perfect,p.hits,p.goals]
}
const N=Number(process.argv[2])||12
for(const mode of ['center','casual','active'])for(let l=0;l<6;l++){
 const res=Array.from({length:N},(_,i)=>drive(l,i,mode,0,1,process.argv[3]==='ko'))
 console.log(mode,l,'wins',res.filter(a=>a[0]===1).length,'top3',res.filter(a=>a[0]<=3).length,'place,sec,peak,base,perfect,hits,goals',res[0].map((_,k)=>(res.reduce((s,a)=>s+a[k],0)/N).toFixed(2)).join(' '))
}
