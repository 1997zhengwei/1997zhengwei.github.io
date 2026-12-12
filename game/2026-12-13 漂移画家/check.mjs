import assert from 'node:assert/strict'
import {levels,stars} from './levels.mjs'
import {champion,N,circuit,race,step,release,phase,prefer,progress,ready} from './rules.mjs'
import {flow,onPaper,contact,pen} from './brush.mjs'
import {pack,unpack} from './folio.mjs'
import {sideAt,palettes} from './colors.mjs'
import {rng} from './wash.mjs'
const random=rng(1007)
let tests=0,stored=0
assert.equal(sideAt(185,375,1),1)
assert.equal(stars({rank:3,art:80}),2)
assert.equal(stars({rank:4,art:100}),1)
for(const art of [94,95,99,100]){
 for(let rank=1;rank<=4;rank++){
  const r={rank,art},gold=rank===1&&art>=95
  assert.equal(stars(r),gold?3:rank<=3?2:1)
  assert.equal(champion(r),gold)
 }
}
assert.equal(progress(Array.from({length:32},(_,i)=>({grade:i===6?1:2})),32),99)
assert(prefer({rank:1,art:95},{rank:2,art:100}))
assert(prefer({rank:2,art:90},{rank:5,art:95}))
for(const l of levels){
 const c=circuit(l.id)
 assert.equal(c.bends.length,l.count)
 assert(c.bends.at(-1)+c.span*.57<c.L)
 const gap=Math.min(...c.bends.slice(1).map((s,i)=>s-c.bends[i]-c.span*1.07))
 assert(gap>6)
 let R=1e6
 for(let i=0;i<N;i++){
  const a=c.path[i],b=c.path[(i+1)%N]
  R=Math.min(R,c.ds/Math.hypot(a.tx-b.tx,a.tz-b.tz))
  for(let j=i+Math.ceil(36/c.ds);j<N+i-36/c.ds;j+=2){
   const q=c.path[j%N]
   if((q.x-a.x)**2+(q.z-a.z)**2<19**2)assert(Math.abs(q.y-a.y)>14,'overpass')
  }
 }
 assert(R>12)
 let time=0,slow=0
 function drive(hz,plan,theme=0,miss=-1){
  let p=race(c,theme),log=[],index=-1,target,enter
  const trace=['left','right','hold','idle'].includes(plan)
  while(!p.finished){
   if(index!==p.turn){
    index=p.turn
    enter=plan==='rookie'?random()*.7:plan==='pro'?random()*.31:.08
    target=plan==='rookie'?.51+random()*.73:plan==='pro'?c.green+.01+random()*.36:plan==='early'?.51:plan==='right'?.95:.8
   }
   if(plan==='hold')p.press=true
   else if(plan!=='idle'&&p.turn!==miss&&phase(p)>=enter){
    p.press=true;p.side=Number(plan==='right'||(plan==='pro'&&p.turn%2))
    if(phase(p)>=target)release(p)
   }
   step(p,1/hz)
   if(trace)flow(p,1/hz,log)
   assert(p.rank>=1&&p.rank<=6&&p.time<110)
  }
  tests++
  assert.equal(p.rank,1+p.bots.filter(b=>b.finish<p.time).length)
  assert.equal(p.marks.length,l.count)
  const r={theme,marks:p.marks,rank:p.rank,time:p.time,perfect:p.perfect,art:progress(p.marks,l.count)}
  if(trace){
   assert.equal(log.length,N+1)
   const record=pack(r,log),copy=unpack(record)
   if(hz===60&&plan==='left')stored+=JSON.stringify(record).length*palettes.length
   assert.equal(copy.length,N+1)
   for(let i=0;i<N;i+=11){
    const a=log[i],b=copy[i]
    for(let k in a)assert(Math.abs(a[k]-b[k])<.005)
    const [u,v]=[0,1].map(j=>contact(c,i*c.ds,a.offset,a.slide,j))
    assert(Math.abs(Math.hypot(u.x-v.x,u.z-v.z)-1.6)<.025)
    assert.notEqual(pen(theme,a,0).col,pen(theme,a,1).col)
   }
   if(plan==='idle'||plan==='hold'){
    assert.equal(r.art,0);assert(!onPaper(c,p.marks,log).some(q=>q.wet>.02||q.gold))
    if(plan==='idle')slow=p.time
   }else{
    assert.equal(stars(r),3,'level '+(c.id+1)+' '+plan+' '+p.rank+' '+r.art)
    assert(log.some(a=>a.gold>.89&&a.wet>.9))
    time=p.time
   }
  }
  if(plan==='early')assert.equal(r.art,65)
  if(miss>=0){assert.equal(p.perfect,l.count-1);assert.equal(p.marks[miss].grade,0)}
  return stars(r)
 }
 for(let hz of [30,60,90,120])for(let plan of ['hold','idle','left','right','early'])drive(hz,plan,l.theme)
 for(let i=0;i<l.count;i++)drive(60,'skip',l.theme,i)
 for(let t=0;t<palettes.length;t++)assert.equal(drive(60,'shade',t),3)
 let scores=[]
 for(const plan of ['rookie','pro']){
  const bins=[0,0,0,0]
  for(let i=0;i<100;i++)bins[drive(30,plan)]++
  scores.push(bins.slice(1).join('/'))
 }
 console.log(l.id+1,l.name,l.count,'R',R.toFixed(1),'gap',gap.toFixed(1),'t',time.toFixed(1),slow.toFixed(1),...scores)
}
console.log(tests,'runs passed. Full collection bytes approx',stored)
