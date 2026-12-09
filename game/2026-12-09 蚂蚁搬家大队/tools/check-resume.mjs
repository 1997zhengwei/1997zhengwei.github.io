import assert from 'node:assert/strict';
import { create, step, toSave, newSave, colonyOf, GATES } from '../src/rules.mjs';

const save = state => toSave(state, newSave());
const reload = state => create(JSON.parse(JSON.stringify(save(state))));
const place = (state, at) => Object.assign(state.lead, { x: at.x, z: at.z, vx: 0, vz: 0 });
function walkToFood(state, kind) {
  const food = state.ground.find(f => f.zone === 0 && f.kind === kind && Math.hypot(f.x, f.z - 26) > 12);
  assert.ok(food, kind);
  place(state, food);
  step(state, 0.05);
  assert.ok(state.squads.some(q => q.id === food.id));
}

const campaign = {colony:30, played:1100, up:{cap:3}, open:{bridge:true,twig:true,boat:true}, owned:['home','r1','r2']};
let fight = create(campaign);
place(fight, fight.nests.find(n => n.id === 'r3'));
for (let i = 0; i < 200 && !(fight.battle?.lostR >= 2 && fight.dead > 0); i++) step(fight, 0.05);
const resumed = reload(fight);
assert.deepEqual(resumed.battle, fight.battle);
assert.equal(resumed.nests.find(n => n.id === 'r3').g, fight.battle.red);
assert.equal(colonyOf(resumed), colonyOf(fight));
for (let i = 0; i < 100; i++) { step(fight, 0.05); step(resumed, 0.05); }
assert.deepEqual(save(resumed), save(fight));
for (let i = 0; i < 10000 && !fight.rebuilding; i++) step(fight, 0.05);
assert.ok(fight.rebuilding && fight.free === 1);
assert.equal(fight.ev.find(e => e.k === 'rescue').nest, '池边红蚁窝');
assert.ok(Math.hypot(fight.lead.x - 56, fight.lead.z + 205) < 10);
assert.equal(colonyOf(reload(fight)), 1);

let rescued = create({ colony: 0, played: 400, grain: 160 });
assert.equal(rescued.free, 1);
for (let i = 0; i < 2; i++) {
  walkToFood(rescued, 'crumb');
  const saved = save(rescued);
  rescued = create(saved);
  assert.equal(rescued.squads.length, 1);
  assert.ok(!rescued.ground.some(f => f.id === rescued.squads[0].id));
  place(rescued, rescued.nests[0]); step(rescued, 0.05);
  assert.equal(colonyOf(rescued), 2 + i);
  assert.equal(rescued.grain, 161 + i);
}
assert.equal(rescued.rebuilding, false);
walkToFood(rescued, 'crumb');
place(rescued, rescued.nests[0]); step(rescued, 0.05);
assert.equal(colonyOf(rescued), 3);

const normal = create({colony:30, up:{cap:1}});
walkToFood(normal,'popcorn');
assert.deepEqual(reload(normal).squads, normal.squads);
const bridge=GATES[0];
place(normal,{x:bridge.x,z:bridge.z1+3});step(normal,0.05);
assert.ok(normal.build?.parked.length);
const builder = reload(normal);
for(let i=0;i<75;i++) step(builder,0.05);
assert.ok(builder.open[bridge.id]);
assert.equal(colonyOf(builder),30);
assert.equal(builder.squads[0].kind,'popcorn');

const encounter=create({played:601});
encounter.raidT=0;
step(encounter,0.05);
for (let i=0; i<160; i++) step(encounter,0.05);
place(encounter,encounter.raids[0]);
step(encounter,0.05);
assert.equal(encounter.battle.kind,'raid');
const patrol=reload(encounter);
assert.equal(patrol.battle.raid,patrol.raids[0]);
for(let i=0;i<500 && patrol.battle;i++) step(patrol,0.05);
assert.ok(!patrol.battle && !patrol.raids.length && patrol.grain>0);
console.log('OK: recovery, emergency hatching, legacy save, cargo, active siege, raid and bridge checkpoints');

