import {create,step} from './rules.mjs'
import {stages,tune} from './upgrade.mjs'
import assert from 'node:assert/strict'
function trial(notes,kind,locked=false){
 const g=create(771,false,true,notes)
 const [a,b]=g.cars
 g.cars.length=2
 g.stars=[];g.phase='rush'
 Object.assign(a,{x:0,z:1.72,yaw:0,vz:kind==='block'?0:-12,dash:kind==='dash'?.63:0})
 Object.assign(b,{x:0,z:-1.72,yaw:Math.PI,vz:kind==='block'?12:0,delay:2})
 if(locked){b.locked=true;b.slot={x:0,z:-1.72};b.vz=0}
 step(g,{z:kind==='block'?0:-1},.001)
 if(locked){assert.equal(b.z,-1.72);assert.equal(b.vz,0);assert.ok(b.locked)}
 return kind==='block'?a.vz:-b.vz
}
const rows=[]
for(const s of stages){
 const next=create(25,false,false,s.at)
 assert.equal(next.tune,s)
 if(s.at>0)for(const amt of [1,2]){
  const g=create(88,false,true,s.at-1)
  const p=g.cars[0]
  g.cars.length=1
  g.t=amt===2?.49:.22;g.stars=[{x:p.x,z:p.z,on:true}];p.vx=3;p.charge=1
  step(g,{x:1},.01)
  assert.equal(g.tune,s);assert.equal(g.earned,amt)
  assert.equal(g.events.filter(e=>e.up).length,1)
  step(g,{x:1},.01);assert.equal(g.earned,amt)
  g.cut=g.t;step(g,{x:1},.01)
  assert.equal(p.dash,s.seconds-.01)
 }
 const row={level:s.level,push:trial(s.at,'push'),dash:trial(s.at,'dash'),block:trial(s.at,'block')}
 if(rows.length){
  const prev=rows.at(-1)
  assert.ok(row.push>prev.push&&row.dash>prev.dash&&row.block<prev.block)
 }
 trial(s.at,'dash',true)
 rows.push(row)
}
assert.equal(tune(99999).level,6)
console.table(rows)
console.log('PASS ordinary & beat upgrades, pickup once, dash length, push, resistance, locked bays')
