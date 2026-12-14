import assert from 'node:assert/strict';
import {BUILDINGS,HEROES} from '../src/data.mjs';
import {createRound,step,introGuide,rescueGuide} from '../src/rules.mjs';
assert.deepEqual(BUILDINGS.map(b=>b.floors),[4,5,6,7,8,9,10,11,12,13]);
for (let hero=0;hero<HEROES.length;hero++) {
  const r=createRound({bi:0,hero});
  for(let i=0;i<900;i++)step(r,1/30,{});
  assert.equal(r.saved,0);
  assert.equal(introGuide(r).mark,'↓');
  while(!r.over){
    const g=rescueGuide(r)||introGuide(r);
    const inp={x:({'←':-1,'→':1})[g?.mark]||0,y:({'↓':-1,'↑':1})[g?.mark]||0,act:g?.mark==='!',power:g?.mark==='★'};
    step(r,1/30,inp);
  }
  assert.equal(r.saved,6,JSON.stringify([hero,r.result,r.hero.f,r.hero.x]));
  assert.equal(r.result.n,3);
}
console.log('PASS: 4–13 floors, 8 heroes following prompts after a 30s delay');
