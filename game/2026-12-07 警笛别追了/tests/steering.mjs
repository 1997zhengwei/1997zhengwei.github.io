import assert from 'node:assert/strict';
import {createRun,freshMeta,CARS,step,stickInput} from '../src/rules.mjs';

// Isolate input and yaw from police, random items and collisions at the intersection.
function trial(car,boost){
  const s=createRun({...freshMeta(),car:car.id},42);
  s.pickups=[];s.cops=[];s.spawnT=10;s.t=1;s.props=[];
  Object.assign(s.player,{z:boost?26:18,vz:-car.top*(boost?1.42:1),boost});
  return s;
}
const deg=p=>(Math.PI-p.a)*180/Math.PI;
const has=(s,t)=>s.events.some(e=>e.type===t);
for(const car of CARS)for(const hz of [30,60,120])for(const boost of [0,3]){
  function hold(s,dx,duration){
    const input=stickInput(dx,0,56);
    for(let n=0;n<Math.round(duration*hz);n++)step(s,1/hz,input);
  }
  let prev=-1;
  for(const dx of [7,12,18,24,32,56]){
    const r=trial(car,boost),l=trial(car,boost);
    hold(r,dx,.2);hold(l,-dx,.2);
    const a=deg(r.player);
    assert.ok(a>prev && Math.abs(a+deg(l.player))<1e-6);
    assert.ok(!has(r,'drift')&&!has(l,'drift'));
    if(dx<=8)assert.equal(a,0);
    if(dx<=24)assert.ok(a<7);
    hold(r,0,.3);hold(l,0,.3);
    assert.equal(deg(r.player),a);
    assert.equal(r.player.steering,0);
    if(dx<=24){
      assert.ok(Math.abs(r.player.x+l.player.x)<1e-6);
      assert.ok(Math.abs(r.player.x)<2 && !has(r,'wall'));
    }
    prev=a;
  }
  const s=trial(car,boost);
  hold(s,56,.2);hold(s,-56,.2);
  assert.ok(!has(s,'drift'));
  assert.ok(Math.abs(deg(s.player))<.01);
  const wide=trial(car,boost);
  hold(wide,56,1);
  assert.ok(has(wide,'drift')&&has(wide,'boost'),car.id+' lost boost at '+hz+' Hz');
  assert.ok(deg(wide.player)>82&&deg(wide.player)<=90);
}
console.log('PASS: 8 cars × 30/60/120 Hz × normal/nitro. Dead zone, gradual steering, symmetry, release, reversals, drift and boost.');
