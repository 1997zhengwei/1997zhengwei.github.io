import assert from 'node:assert/strict';
import {createRun,freshMeta,step,CARS,ITEMS} from '../src/rules.mjs';
import {pads,ramps,AREAS,START,bends,LOOP,BEND,blocks,district,solidAt,cellOf,NAV,flowField,circles,BOUND,LINES} from '../src/city.mjs';

const run=()=>createRun(freshMeta(),1);
const event=(s,type)=>s.events.some(e=>e.type===type);
const tick=s=>step(s,1/60);
assert.equal(blocks.length,144);
assert.equal(pads.length,14);
assert.equal(ramps.length,59);
const flow=flowField(START.x,START.z);
for(const x of LINES)for(const z of LINES){
  const [u,v]=cellOf(x,z);assert.ok(flow[u+v*NAV.N]<1e9,'unreachable '+[x,z]);
}
for(const [sx,sz] of bends)for(let step=0;step<=90;step++)for(const offset of [-4,0,4]){
  const a=step*Math.PI/180;
  const x=sx*(LOOP-BEND+(BEND+offset)*Math.cos(a)),z=sz*(LOOP-BEND+(BEND+offset)*Math.sin(a));
  assert.ok(!solidAt(x,z,2.6),'blocked bend '+[x,z]);
}
for(const car of CARS)for(let i=0;i<AREAS.length;i++){
  const s=createRun({...freshMeta(),car:car.id,startArea:i},100+i);
  const {player:p}=s;
  assert.equal(s.area,0);assert.equal(p.x,START.x);assert.equal(p.z,START.z);
  assert.ok(!solidAt(p.x,p.z,2.2));
  const size=s.pickups.length,first=s.pickups[0];
  for(const q of s.pickups)assert.ok(!solidAt(q.x,q.z,2.2));
  for(const k of Object.keys(ITEMS))assert.ok(s.pickups.some(q=>q.area===i&&q.kind===k));
  for(let f=0;f<360&&!s.bonus;f++)tick(s);
  assert.ok(s.armor&&!s.over&&!s.pickups.includes(first));
  assert.equal(s.pickups.length,size);
  for(let f=0;f<720&&s.area===0;f++)tick(s);
  assert.equal(s.area,1);assert.ok(event(s,'area'));assert.ok(!s.over);
  assert.equal(p,s.player);assert.equal(s.area,district(p.x,p.z));
}
const give=(s,kind)=>{
  s.t=.1;s.pickups=[{kind,x:s.player.x,z:s.player.z,area:0}];tick(s);
};
{
  const s=run();give(s,'tire');
  const p=s.player;p.z=-BOUND+2.25;p.vz=-24;tick(s);
  assert.equal(p.hp,p.maxHp);assert.ok(event(s,'guard')&&!s.armor);
}
{
  const s=run();s.skillT=4;give(s,'cell');assert.equal(s.skillT,0);
  give(s,'cell');assert.ok(s.stored);step(s,.02,{skill:true});
  assert.ok(!s.stored&&s.skillT===0);step(s,.02,{skill:true});assert.ok(s.skillT>0);
}
{
  const s=run();give(s,'frost');
  const p=s.player,c=s.cops[0];c.z=p.z-4.1;c.x=p.x;p.vz=-20;tick(s);
  assert.ok(event(s,'shatter')&&s.wrecks===1&&p.hp===p.maxHp);
}
{
  const s=run();give(s,'duck');s.pickups=[];
  for(let i=0;i<302;i++)tick(s);
  assert.equal(s.decoy,null);
}
for(const pad of pads){
  const s=run();s.t=1;Object.assign(s.player,{x:pad.x,z:pad.z});tick(s);
  assert.ok(event(s,'pad')&&s.player.boost>1);
}
{
  const s=run();s.t=1;const b=circles.find(o=>o.kind==='bumper');
  Object.assign(s.player,{x:b.x,z:b.z+b.r+2.26,vz:-22});tick(s);
  assert.ok(event(s,'boing')&&s.player.vz>0);
}
console.log('OK: 5 districts, 169 crossroads, 40 continuous drives, 5 items, ice smash, armor, skill bank, decoy expiry, pads & bumpers');
