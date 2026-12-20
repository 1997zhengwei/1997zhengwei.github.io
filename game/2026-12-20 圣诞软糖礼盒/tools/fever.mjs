import assert from 'node:assert/strict';
import R from '../rules.js';
const make=()=>R.newRun({...R.level(1),items:[],zones:[]});
const row=(s,...items)=>{
 s.L.items.push(...items.map(it=>({d:s.d+.001,x:0,y:0,...it})));
 R.step(s,1/60,{});
};
const eat=s=>row(s,{t:'num',v:s.v});
const s=make();
for(let i=0;i<10;i++){R.toggle(s);R.toggle(s)}
assert.equal(s.combo,0);
eat(s);row(s,{t:'cane'});assert.equal(s.combo,0);
for(let i=0;i<3;i++)eat(s);
R.toggle(s);for(let i=0;i<8;i++)R.step(s,1/60,{});
row(s,{t:'num',v:s.a,x:-R.OFF},{t:'num',v:s.b,x:R.OFF});
assert.equal(R.feverLeft(s),5);assert.equal(s.ev.filter(x=>x.e==='fever').length,1);
R.toggle(s);
row(s,{t:'gem'});assert.equal(s.gems,2);
row(s,{t:'num',v:1});assert.equal(s.gems,4);
row(s,{t:'gold',cap:4});assert.equal(s.gems,10);
s.t=s.feverUntil;
row(s,{t:'gem'});assert.equal(s.gems,11);
eat(s);R.toggle(s);s.a*=2;R.toggle(s);assert.equal(s.combo,0);
assert.equal(R.feverLeft(make()),0);
for(let i=1;i<=12;i++){
 let L=R.level(i);
 for(let k=0;k<L.walls.length;k++){
  let stars=R.starsFor(L,k),value=k?L.walls[k-1]:0;
  let goal=R.nextGoal(L,{stars,value});
  if(stars===3)assert.equal(goal,null);
  else {assert(goal.gap>0);assert.equal(R.starsFor(L,L.walls.indexOf(goal.value)+1),stars+1)}
 }
}
console.log('PASS: combo, penalties, simultaneous pair, pickup x2, expiry, restart, 12 star ladders');