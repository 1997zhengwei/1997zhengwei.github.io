import assert from 'node:assert/strict'
import {spawn,launch,available,direction,tick,move,nitro,radial,inner,spine} from './orbit.mjs'
import {fly} from './sim.mjs'
const p=spawn(0,34)
launch(p)
move(p,1);assert.equal(p.goal,0)
move(p,4);tick(p,.51)
assert.equal(p.wall,4);assert.equal(p.shots,1);assert.ok(p.boost>0)
move(p,0);tick(p,.51);assert.equal(p.shots,1)
p.nitro=1;nitro(p);assert.equal(p.nitro,0);assert.ok(p.boost>2)
while(p.s<810)tick(p,1/60)
assert.equal(available(p),8)
for(let j=0;j<8;j++){
 const a=j*Math.PI/4
 for(const d of [-.31,0,.31])assert.equal(direction(Math.sin(a+d),Math.cos(a+d),8),j)
 move(p,j);tick(p,.53)
 assert.equal(p.wall,j)
 const r=radial(p);assert.ok(Math.abs(Math.hypot(r.x,r.y)-6)<1e-6)
}
const q=spawn(0,87435)
q.cars=[];launch(q);tick(q,.12);move(q,4);tick(q,.196)
const a=radial(q);move(q,6);const b=radial(q)
assert.equal(b.x,a.x);assert.equal(b.y,a.y)
const check=spawn(0,341);launch(check)
check.cars=[]
while(check.s<100)tick(check,.05)
assert.equal(check.nitro,.5)
check.shield=true
while(check.s<192)tick(check,.05)
assert.equal(check.shield,false);assert.equal(check.hit,0)
for(let level=0;level<12;level++){
 const route=spine(level),r=spawn(level,731)
 assert.equal(r.cars.length,7)
 assert.ok(r.gates.every(g=>new Set(g.items.map(e=>e.wall)).size===g.items.length&&g.items.every(e=>g.s>=r.portal||!(e.wall%2))))
 let short=0,long=0
 for(let s=0;s<r.total;s++){
  const f=route[s],g=route[s+1]
  assert.ok(Math.abs(Math.hypot(f.x-g.x,f.y-g.y,f.z-g.z)-1)<.000001)
  const bank=Math.max(...Array.from({length:8},(_,j)=>inner(f,j)))
  short+=1-bank;long+=1+bank
 }
 console.log('Stage',level+1,'geometric limits m',short.toFixed(1),long.toFixed(1))
 if(level===1)assert.ok(long-short>230)
 if(level===2)assert.ok(route.some(f=>f.forward[1]<-.95)&&route.some(f=>f.forward[1]>.9))
 for(const hz of [30,60,90,120]){
  const c=spawn(level,571);launch(c)
  for(let j=0;j<150*hz&&!c.done;j++){
   tick(c,1/hz)
   assert.ok(Number.isFinite(c.s)&&c.place>=1&&c.place<=8)
  }
  assert.ok(c.done)
  assert.equal(c.place,c.cars.filter(v=>v.finish!==null&&v.finish<c.finish).length+1)
  const t=c.time;tick(c,5);assert.equal(c.time,t)
 }
 if(level<3)assert.ok(fly(level,'pro',321)[0]<=3)
}
import {restore,buy,tune,award,stats,prices,cars} from './career.mjs'
import {targetRank,live,zone,fork} from './courses.mjs'
const save=restore()
assert.ok(!buy(save,1)&&!tune(save,0))
const clear=(l,place=1)=>({level:l,place,time:61,won:place<=targetRank(l),done:true})
for(let l=0;l<12;l++){
 const race=clear(l)
 assert.equal(award(save,race).bonus,45)
 const value=save.credits
 assert.equal(award(save,race),undefined);assert.equal(save.credits,value)
 assert.equal(save.unlock,Math.min(11,l+1))
 if(l===0){
  assert.ok(tune(save,0))
  assert.ok(!tune({...save,credits:999},0))
  assert.ok(!buy({...save,credits:999},1))
 }
 if(l===2)assert.ok(buy(save,1))
}
const a1=restore(JSON.parse(JSON.stringify(save)))
assert.deepEqual(a1,save)
assert.equal(award(a1,clear(0)).bonus,0)
const paid=restore({...save,credits:20000})
for(let j=0;j<4;j++)while(tune(paid,j)){}
for(let j=0;j<5;j++)assert.ok(buy(paid,j))
assert.deepEqual(paid.parts,[5,5,5,5])
assert.ok(stats(paid).engine>5)
console.log('12 first wins',save.credits+330,'all parts',prices.reduce((a,b)=>a+b)*4,'fleet',cars.reduce((a,b)=>a+b[2],0))
assert.ok(zone(8,860)==='pull'&&zone(10,410)==='hyper'&&fork(9,600)===8&&fork(9,953)===0)
for(const [l,type] of [[4,'rock'],[5,'zap'],[7,'gap']]){
 const q=spawn(l,158);q.cars=[];launch(q)
 q.index=q.gates.findIndex(g=>g.items.some(a=>a.type===type))
 const g=q.gates[q.index],a=g.items.find(a=>a.type===type)
 q.wall=q.goal=q.roll=a.wall;q.s=g.s-.05
 if(type==='zap')while(!live(g.s,q.time+.01))q.time+=.02
 tick(q,.01);assert.ok(q.hit>0)
 if(type==='gap')assert.ok(q.flight&&q.breaks.get(g.s).includes(q.wall))
}
console.log('Rules passed')
