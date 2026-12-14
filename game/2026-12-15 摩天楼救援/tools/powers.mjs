import assert from 'node:assert/strict';
import {createRound,step,capOf,usePower,fireSpan} from '../src/rules.mjs';
import {ORDER,HEROES,freeRoster,nextLocked} from '../src/data.mjs';
function setup(hero,cap=0){
 const r=createRound({bi:4,hero,up:{cap}});
 r.phase='play'; r.holes=[];r.hero.cd=0;r.hero.f=4;r.hero.x=0;
 r.debris=[]; r.civs.forEach(c=>Object.assign(c,{f:2,deb:-1,st:'wait'}));
 return r;
}
const cast=r=>usePower(r,()=>{});
function carry(r,n){
 for(const c of r.civs.slice(0,n)){ c.st='carried';r.hero.stack.push(c.id); }
}
function ticks(r,n,inp={}){
 for(let i=0;i<n;i++)step(r,1/30,inp);
}
const owned=freeRoster();
assert.equal(new Set(ORDER).size,8);
assert.deepEqual(ORDER.map(i=>HEROES[i].cost),[0,0,150,220,300,400,520,650]);
for(const i of ORDER.slice(2)){assert.equal(nextLocked(owned),i);owned[i]=1;}
assert.equal(nextLocked(owned),undefined);
{
 const r=setup(0);r.clock=42;
 for(let f=1;f<=5;f++){r.ign[f]=40;r.debris.push({f,x:1,hp:1});}
 r.gone[1]=true;assert(cast(r));
 assert.deepEqual(r.debris.map(d=>d.hp),[1,0,0,0,1]);
 for(let f=2;f<=4;f++)assert.equal(fireSpan(r,f),null);
 assert(r.gone[1]);assert(!cast(r));
}
{
 const r=setup(1);carry(r,4);assert(cast(r));
 ticks(r,9,{y:1,x:.3});assert.equal(r.hero.f,5);assert(r.hero.x>0);
 ticks(r,9,{y:-1});assert.equal(r.hero.f,4);assert.equal(r.hero.stack.length,4);
 ticks(r,134);assert.equal(r.hero.flight,0);
}
{
 const r=setup(2,3);assert(cast(r));assert.equal(capOf(r.hero),14);
 r.debris.push({x:.8,f:4,hp:4});ticks(r,1,{x:1});assert.equal(r.debris[0].hp,0);
 carry(r,14);ticks(r,14,{y:1});assert.equal(r.hero.f,5);
 ticks(r,200);assert.equal(capOf(r.hero),7);assert.equal(r.hero.stack.length,14);
}
for(const id of [3,4]){
 const r=setup(id);assert(!cast(r));assert.equal(r.hero.cd,0);
 r.debris.push({x:2,f:4,hp:4});
 r.civs.slice(0,5).forEach((c,k)=>Object.assign(c,{f:4,x:k+2,deb:k===0?0:-1}));
 assert(cast(r));assert.equal(r.hero.stack.length,id===4?2:4);
 assert.equal(r.debris[0].hp,0);assert(!cast(r));
 const full=setup(id);carry(full,4);full.civs[5].f=4;assert(!cast(full));assert.equal(full.hero.cd,0);
}
{
 const r=setup(5);r.hero.f=r.N;assert(!cast(r));assert.equal(r.hero.cd,0);
 r.hero.f=3;carry(r,2);assert(cast(r));ticks(r,38);assert.equal(r.hero.f,7);
}
{
 const r=setup(6);carry(r,4);assert(cast(r));assert.equal(r.saved,4);assert.equal(r.hero.stack.length,0);
 const empty=setup(6);const before=empty.ign[3];assert(cast(empty));assert(empty.ign[3]>before);
}
{
 const r=setup(7);assert(cast(r));assert.equal(capOf(r.hero),8);
 ticks(r,212);assert.equal(capOf(r.hero),4);
}
console.log('PASS: eight powers, capacity, cooldown, miss, movement, rescue and unlock order');

