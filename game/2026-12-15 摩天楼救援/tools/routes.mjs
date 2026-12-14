import {BUILDINGS} from '../src/data.mjs';
import assert from 'node:assert/strict';
import {createRound, rescueGuide, exitsOn, atExit, stairX, step, canThrow} from '../src/rules.mjs';
for(let bi=0;bi<BUILDINGS.length;bi++) for(let bag=0;bag<4;bag++){
 const r=createRound({hero:4,bi,up:{bag}});
 const h=r.hero;
 r.phase='play';r.ladderF=1;
 assert.equal(rescueGuide(r),null);
 h.stack=[0];h.x=-3;h.f=1;
 assert.deepEqual(exitsOn(r,1),['ladder','bag']);
 assert.equal(rescueGuide(r).via,'bag');
 h.x=3;assert.equal(rescueGuide(r).via,'ladder');
 h.x=7;assert.equal(atExit(r),'ladder');
 r.ladderF=3;assert.equal(atExit(r),null);
 h.x=-7;assert(canThrow(r));
 h.y=.01;assert(!canThrow(r));h.y=0;
 r.gone[1]=true;assert(!canThrow(r));assert.deepEqual(exitsOn(r,1),[]);
 r.ladderF=1; h.f=r.N-1;h.x=stairX(h.f);
 assert.equal(rescueGuide(r).mark,'↑');
 h.f=r.N;h.x=0;assert.equal(atExit(r),'heli');
 h.climb={};assert.equal(rescueGuide(r),null);
 h.climb=null;h.out=1;assert.equal(rescueGuide(r),null);
}
for(const [via,f,x] of [['heli',8,0],['ladder',2,7],['bag',4,-7]]){
 const r=createRound({bi:4,hero:4});r.phase='play';r.clock=r.ign[0]+.1; // ladder reaches floor 2 after first ignition
 Object.assign(r.hero,{f,x});
 for(const c of r.civs){c.f=0;c.deb=-1;}
 for(const c of r.civs.slice(0,4)){c.st='carried';r.hero.stack.push(c.id)}
 for(let t=0;t<36;t++)step(r,1/30,{act:t===0});
 assert.equal(r.civs.filter(c=>c.via===via).length,4);
 assert.equal(rescueGuide(r),null);
}
console.log('PASS: 10 buildings, 4 airbag levels, moving ladder, dual exits, 3 deliveries');
