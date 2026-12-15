import {start,step,courses} from '../src/race.mjs'
import {standings,settle,charge,target,kick,training,medalCount} from '../src/league.mjs'
import assert from 'node:assert/strict'

function arena(){
 const r=start()
 assert(!kick(r))
 r.t=2
 Object.assign(r.p,{energy:100,x:0,s:5})
 r.runners.slice(1).forEach((c,i)=>{c.s=8+i*2;c.x=i%2?-2:2})
 return r
}
{
 const r=arena(),p=r.p
 assert.equal(target(r).list.length,2)
 assert(kick(r));assert(!kick(r));assert.equal(p.energy,0)
 assert.equal(r.runners.filter(c=>c.hit).length,2)
 assert.equal(p.hits,2)
 for(let i=0;i<100;i++)step(r,1/90,{hold:false,x:0})
 assert(r.runners.every(c=>!c.hit))
}
{
 const r=arena(),p=r.p
 p.evo=5;p.height=1
 assert(kick(r));assert.equal(p.hits,3)
}
{
 const r=arena(),p=r.p
 p.idx=r.tests.findIndex(o=>o.type==='w')
 p.s=r.tests[p.idx].s-4
 r.runners.slice(1).forEach(c=>c.s=p.s+6)
 assert.equal(target(r).list.length,0)
 assert(kick(r));assert.equal(p.hits,0);assert(p.boost>=1.6)
}
{
 const r=arena(),p=r.p
 p.idx=r.tests.findIndex(o=>o.type==='s')
 const o=r.tests[p.idx]
 p.energy=0;p.s=o.s-37;p.x=o.x
 assert(kick(r));assert.equal(p.goals,1);assert.equal(p.energy,35)
 p.kick=0;assert(!kick(r))
}
{
 const r=arena(),p=r.p
 r.runners.slice(1).forEach(c=>c.s=p.s+19)
 assert.equal(target(r).list.length,0)
 p.train=[4,4,4];assert.equal(target(r).list.length,2)
 kick(r);assert(p.boost>1.5);charge(p,50);assert.equal(p.energy,66)
}
{
 const r=arena()
 r.ko=true;r.p.s=0
 for(let i=0;i<6;i++){
  r.p.s=r.nextCut
  r.runners.slice(1).forEach(c=>{if(!c.out)c.s=r.p.s-c.id})
  standings(r)
  assert.equal(r.left,7-i);assert(!r.over)
  assert.equal(r.runners.filter(c=>c.out).length,i+1)
  assert.equal(r.runners[7-i].place,8-i)
 }
 assert.equal(r.left,2)
 r.p.done=true;standings(r);assert(r.over)
 const lost=arena();lost.ko=true;lost.runners[1].s=lost.nextCut;standings(lost)
 assert(lost.p.out&&lost.over);assert.equal(lost.p.place,8)
}
{
 const data={medals:courses.map(()=>[false,false,false]),coins:5000,train:[0,0,0]}
 assert(training(data,0));assert(!training(data,0));assert.equal(data.coins,4974)
 for(let l=0;l<courses.length;l++){
  const r=start(l)
  Object.assign(r.p,{place:1,goals:r.tests.filter(o=>o.type==='s').length,ice:r.tests.filter(o=>o.type==='i').length,lava:r.tests.filter(o=>o.type==='v').length,perfect:12,hits:3})
  assert.equal(settle(data,r).length,3)
  assert.equal(settle(data,r).length,0)
 }
 assert.equal(medalCount(data),18)
 for(let i=0;i<3;i++){
  while(data.train[i]<4)assert(training(data,i))
  assert(!training(data,i))
 }
 assert.equal(data.coins,5000-1208)
}
console.log('PASS: kick targets, burst, free shots, recovery, eliminations, medals, training')
