import assert from 'node:assert/strict';
import {createRound,step,waiting,pending} from '../src/rules.mjs';
import {HEROES,STAGES} from '../src/data.mjs';
assert.deepEqual(STAGES.map(s=>s.q.length),[6,12,16,20,24]);
for(let hero=0;hero<HEROES.length;hero++)for(const fps of [30,60]){
  const r=createRound({hero});
  while(!r.over&&r.time<60)step(r,1/fps,{hold:true,fly:{x:1,y:3}});
  assert.equal(r.result?.n,3);
  assert.equal(r.clean,6);
  assert.equal(r.result?.coins,81);
}
const r=createRound({});
while(r.phase==='intro')step(r,1/60);
step(r,1/60,{hold:true,go:2});
assert.equal(pending(r).length,2);
assert.equal(waiting(r).length,4);
r.hero.mode='buckle';r.hero.buckleT=.45;
step(r,1/60,{go:2});
assert.equal(waiting(r).length,4);
r.hero.mode='hold';r.hero.st=.1;
const before=r.hero.st;
step(r,1/60,{hold:false});
assert(r.hero.st>before);
console.log('PASS: eight heroes, hold only at 30/60 Hz, drift, clean rewards, manual release, exhaustion, recovery');
