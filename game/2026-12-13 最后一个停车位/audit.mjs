// Edge cases also exercised outside the browser. Run with Node.
import {create,step,dist,slots} from './rules.mjs'
import {recorder} from './replay.mjs'
import {pilot} from './check.mjs'
import assert from 'node:assert/strict'
function checkIdle(){
 for(const hard of [true,false])for(let seed=0;seed<50;seed++){
  const g=create(seed,hard)
  while(g.phase!=='end'&&g.time<18)step(g,{},1/60)
  assert.equal(g.phase,'end')
  assert.equal(g.results.length,0)
  assert.equal(g.points,0)
 }
}
function single(){
 const g=create(683)
 for(let i=1;i<16;i++){g.cars[i].live=false}
 return g
}
function music(){
 for(const [phase,got] of [[.499,2],[.25,1]]){
  const g=single(),c=g.cars[0]
  g.t=phase;c.vx=5;g.stars=[{x:c.x,z:c.z,on:true}]
  step(g,{x:1},1/120);assert.equal(g.earned,got)
  step(g,{x:1},1/120);assert.equal(g.earned,got)
 }
}
function lock(){
 const g=single(),c=g.cars[0],b=g.bays[13]
 g.phase='rush';g.steered=true;b.open=true
 for(let i=0;i<20;i++)step(g,{},.01)
 assert.ok(c.park>.7&&!c.locked)
 step(g,{x:1},.05)
 assert.equal(c.park,0)
 for(let i=0;i<50;i++)step(g,{},.01)
 assert.ok(c.locked);assert.equal(b.owner,0)
 const score=g.points
 for(let i=0;i<200;i++)step(g,{x:1},.01)
 assert.equal(g.points,score);assert.ok(dist(c,b)<.01)
}
function collide(){
 const g=single(),a=g.cars[0],b=g.cars[1]
 a.x=b.x=0;a.z=1.8;b.z=-1.8;b.live=true
 a.yaw=0;b.yaw=Math.PI;a.vz=-11;b.vz=6
 step(g,{z:-1},.01)
 assert.ok(a.vz>-8&&b.vz<1&&a.impact>0&&b.impact>0)
 assert.ok(dist(a,b)>3.48)
 a.x=b.x=1;a.z=b.z=1
 step(g,{},.01);assert.ok(dist(a,b)>1.9)
}
function film(){
 const g=create(1593),f=recorder()
 let controls={},next=0
 while(g.phase!=='end'&&g.time<100){
  if(next<=g.time){next=g.time+.083;controls=pilot(g,'pro',()=>.4)}
  step(g,controls,1/90);f.capture(g)
 }
 assert.ok(f.available)
 const points=g.points,history=JSON.stringify(g.results)
 for(let j=0;j<9;j++){
  f.begin();let ran=false
  for(let i=0;i<700;i++){
   const {state,done,progress}=f.next(.016)
   assert.ok(state.round===g.round&&progress<=1&&progress>=0)
   for(const c of state.cars)assert.ok(Number.isFinite(c.x+c.z+c.yaw))
   if(done){ran=true;break}
  }
  assert.ok(ran)
 }
 assert.equal(g.points,points);assert.equal(JSON.stringify(g.results),history)
 f.reset();assert.equal(f.available,false)
}
checkIdle();music();lock();collide();film()
console.log('PASS · idle, notes, steering, brake, ownership, collisions and replay')
