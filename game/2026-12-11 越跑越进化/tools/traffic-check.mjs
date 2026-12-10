import assert from 'node:assert/strict';
import {createRace, stepRace, TIERS} from '../src/rules.mjs';
import {sdiff} from '../src/track.mjs';

function prepare(count) {
  const r = createRace('town');
  r.cars = r.cars.slice(0, count);
  r.t = 5;
  r.parts = [];
  for (const c of r.cars) Object.assign(c, {tier: 3, lap: 0, s: 5, lastS: 5, d: 0, psi: 0, h: 0, pace: 1});
  return r;
}
function ticks(r,n) {
  for (let i=0;i<n;i++) stepRace(r,1/120,{gas:true,steer:0},()=>({gas:true,steer:0}));
}
function contacts(r) {return r.events.filter(e => e.type === 'contact');}
function straight(tier) {
  const r=prepare(1), c=r.player;
  c.tier=tier; c.v=TIERS[tier].top;
  ticks(r,90);
  return (c.s-5)/0.75;
}
const sports=straight(3),rocket=straight(4);
assert.ok(rocket/sports>1.23 && rocket/sports<1.27);
console.log('Same flat straight rolling start:',sports.toFixed(2),rocket.toFixed(2));
for(const playerTrailing of [true,false]){
  const r=prepare(2), rear=r.cars[playerTrailing?0:1], front=r.cars[playerTrailing?1:0];
  Object.assign(rear,{s:12,v:28,tier:4});
  Object.assign(front,{s:15.4,v:10,tier:3});
  let impact=false;
  for(let i=0;i<50;i++){
    const v=front.v, w=rear.v;
    ticks(r,1);
    if(!impact && contacts(r).length){
      assert.ok(front.v>v+1 && rear.v<w-1,'momentum transferred');
      impact=true;
    }
    assert.ok(front.s-rear.s>=3.2,'bumpers remain ordered and separated');
  }
  assert.ok(impact);
  assert.equal(contacts(r).length,1,'one cue per continuous contact');
  assert.equal(contacts(r)[0].kind,'rear');
}
const side=prepare(2);
Object.assign(side.cars[0],{s:10,d:-0.96,v:20,psi:0.12});
Object.assign(side.cars[1],{s:10.2,d:0.96,v:20,psi:-0.12});
ticks(side,3);
assert.equal(contacts(side)[0].kind,'side');
assert.ok(side.cars[1].d-side.player.d>=1.85);
assert.ok(side.cars.every(c=>c.tier===3&&c.crashes===0));
for(const kind of ['air','pass','fall']){
  const r=prepare(2);
  Object.assign(r.player,{s:10,v:28});Object.assign(r.cars[1],{s:13.1,v:10});
  if(kind==='air') Object.assign(r.player,{air:true,h:5,vh:3});
  if(kind==='pass') r.player.d=3;
  if(kind==='fall') r.cars[1].fall=1;
  ticks(r,25);
  assert.equal(contacts(r).length,0,kind);
}
const seam=prepare(2);
Object.assign(seam.player,{s:seam.F.L-2,lastS:seam.F.L-2,v:28});
Object.assign(seam.cars[1],{s:1.1,lastS:1.1,v:11});
ticks(seam,2);assert.equal(contacts(seam)[0].kind,'rear');
assert.ok(sdiff(seam.player.s,seam.cars[1].s,seam.F.L)>2.9);
const fork=prepare(2), sc=fork.F.shortcut;
Object.assign(fork.player,{s:sc.a,lastS:sc.a,d:sc.dmA,v:25});
Object.assign(fork.cars[1],{br:0,u:2.95,s:sc.a+2.95,d:0,v:11});
ticks(fork,2);assert.ok(contacts(fork).length>0,'two paths sharing pavement');
console.log('Rear impact in either order, side contact, cooldown, overtaking, height, fall, lap seam and fork passed.');

