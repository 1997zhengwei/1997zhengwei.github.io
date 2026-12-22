import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createRun} from '../src/rules.js'
for(const id of ['tell','carmen','turk','fate']){
 const chart=JSON.parse(readFileSync(new URL('../src/'+id+'.json',import.meta.url)))
 for(let lap=0;lap<3;lap++){
  const r=createRun(chart,lap)
  for(const n of r.notes){r.expire(n.t);r.tap(n.k,n.t)}
  assert.equal(r.acc(),1)
  const m=createRun(chart,lap)
  for(const seg of m.mash)for(let t=seg.t0;t<seg.t1;t+=.05)assert.equal(m.tap(1,t).type,'mash')
  assert.equal(m.s.score,m.mash.reduce((v,x)=>v+30*x.n,0))
  const spam=[]
  for(const d of [.08,.15,.16,.18]){
   const a=createRun(chart,lap)
   for(let i=0;i*d<a.end;i++){a.expire(i*d);a.tap(i%3,i*d)}
   spam.push(a.stars())
  }
  console.log(id,lap,r.stars(),spam)
  assert.ok(spam.every(n=>n===0))
 }
}
