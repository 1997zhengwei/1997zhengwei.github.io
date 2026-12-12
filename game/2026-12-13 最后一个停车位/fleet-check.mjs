import assert from 'node:assert/strict'
import {restore,drive,earn} from './fleet.mjs'
import {fleet,tune,stages,cap} from './upgrade.mjs'
import {create,step} from './rules.mjs'
import {sim} from './check.mjs'
for(const [notes,id] of [[0,0],[2,1],[9,2],[15,4],[107,14],[108,15],[600,15]]){
 const r=restore({notes,car:id,format:16,muted:true})
 assert.equal(r.skin,id);assert.equal(r.legacy,id)
 assert.equal(r.wallet,notes);assert.equal(r.xp[0],Math.min(cap,notes))
 assert.deepEqual(restore(JSON.parse(JSON.stringify(r))),r)
 assert.equal(r.format,16);assert.ok(r.muted)
}
const r=restore({notes:339})
assert.equal(drive(r,1),false)
earn(r,2);assert.equal(r.wallet,341)
assert.equal(drive(r,15),false)
assert.equal(drive(r,1),true);assert.equal(r.wallet,221)
earn(r,5)
assert.equal(drive(r,0),true);assert.equal(r.xp[0],340)
earn(r,1);assert.equal(r.wallet,227)
assert.equal(drive(r,1),true);assert.equal(r.xp[1],5)
assert.equal(drive(r,1),true);assert.equal(r.wallet,227)
assert.equal(drive(r,-1),false)
assert.equal(drive(r,16),false)
assert.deepEqual(restore(JSON.parse(JSON.stringify(r))),r)
let count=0
for(const [i,item] of fleet.entries()){
 const a=restore({notes:cap+item.price})
 assert.ok(drive(a,i))
 assert.equal(a.wallet,cap)
 for(const s of stages){
  const v=tune(s.at,i)
  assert.equal(v.level,s.level)
  if(i){
   earn(a,s.at-a.xp[i])
   assert.equal(a.xp[i],s.at)
   assert.equal(a.xp[0],cap)
   for(const k of item.traits)assert.ok(k==='park'?v[k]<s[k]:v[k]>s[k])
  }
  if(s.level>1){
   const g=create(90,false,true,s.at-1,i)
   const p=g.cars[0];g.cars.length=1
   g.stars=[{x:p.x,z:p.z,on:true}];g.t=.49;p.vx=4
   step(g,{x:1},.01)
   assert.equal(g.tune,v)
   assert.equal(g.events.filter(e=>e.up).length,1)
  }
  for(const big of [false,true])for(const hard of [false,true]){
   sim(791+count*423,'pro',hard,1/60,big,s.at,i)
   count++
  }
 }
}
console.log('PASS',count,'runs, migration, purchase gate, wallet, all builds & upgrades')
