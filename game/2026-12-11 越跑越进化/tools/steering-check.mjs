import assert from 'node:assert/strict';
import {COURSES, TIERS, createRace, stepRace} from '../src/rules.mjs';

function setup(id, tier, s, d) {
  const r=createRace(id);
  r.cars=[r.player]; r.parts=[]; r.t=10;
  Object.assign(r.player,{tier,v:TIERS[tier].top,s,lastS:s,d,psi:0,lap:1});
  return r;
}
function tap(r, side, manual=true, frames=78) {
  for(let i=0;i<frames;i++) {
    const steer=i<12?side*3.4*(i+1)/120:0;
    stepRace(r,1/120,{steer,gas:true,manual});
  }
}
const baseline=setup('space',4,610.5,-7.1), fixed=setup('space',4,610.5,-7.1);
tap(baseline,-1,false,100); tap(fixed,-1,true,100);
assert.ok(baseline.events.some(e=>e.type==='devolve' && e.cause==='wall'));
assert.equal(fixed.player.tier,4); assert.ok(Math.abs(fixed.player.d+7.1)<0.3);
for(const {id} of COURSES) for(let tier=0;tier<TIERS.length;tier++) for(const sign of [-1,1]) {
  const r=setup(id,tier,10,sign*3); tap(r,sign);
  const delta=(r.player.d-sign*3)*sign;
  assert.ok(delta>0 && delta<0.3,id+' mild tap '+delta);
  assert.ok(Math.abs(r.player.psi)<0.002);
  assert.equal(r.player.tier,tier);
}
console.log('80 straight/track-start taps and rocket wall-downgrade reproduction passed.');


for (const s of [38, 126.5]) {
  for (const input of [0.12, 0.45, 0.75, 1]) {
    const run = side => {
      const r = setup('town', 3, s, 0);
      for (let frame = 0; frame < 42; frame++) {
        stepRace(r, 1/120, {steer: side * input, gas: true, manual: true});
      }
      return r.player;
    };
    const left = run(-1), right = run(1);
    assert.ok(left.d < 0 && right.d > 0);
    assert.ok(Math.abs(left.d + right.d) < 0.02, 'Mirrored displacement on bend at ' + s);
    assert.ok(Math.abs(left.psi + right.psi) < 0.003, 'Mirrored heading on bend at ' + s);
    if (input > 0.55) { assert.equal(left.drift, -1); assert.equal(right.drift, 1); }
  }
}
console.log('Mirrored short, medium and full strokes on left and right bends passed.');


