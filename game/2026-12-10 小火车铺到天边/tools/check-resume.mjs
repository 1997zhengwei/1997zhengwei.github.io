import assert from 'node:assert/strict';
import { create, toSave, STATIONS, CFG, planStroke, commitStroke, erasePlan, erasePiece, step } from '../src/rules.mjs';

const station = { kind: 'station', li: 0, st: 0 };
const extend = { kind: 'end', li: 0, end: 1 };
const [home, orchard] = STATIONS;
const dest = [orchard.x, orchard.z];
function advance(s, seconds) {
  for (let i = 0; i < seconds * 30; i++) {
    step(s, 1 / 30);
    s.ev.length = 0;
  }
}
function build(s, ref, raw) {
  const pc = commitStroke(s, planStroke(s, ref, raw));
  assert.ok(pc);
  return pc;
}
const reload = s => create(JSON.parse(JSON.stringify(toSave(s))));
const game = create();
const first = build(game, station, [dest]);
advance(game, 3);
assert.equal(game.lines[0].train.pax.length, 3);
const resumed = reload(game);
assert.deepEqual(toSave(resumed), toSave(game));
advance(resumed, 14);
const control = reload(game);
advance(control, 6);
const mid = reload(control);
advance(mid, 8);
assert.deepEqual(toSave(mid), toSave(resumed));
assert.equal(resumed.stats.delivered, 3);
assert.equal(resumed.coins, 16);

const legacy = toSave(game);
delete legacy.lines[0].train;
delete legacy.lines[0].pieces[0].cost;
const rescued = create(legacy);
assert.equal(rescued.stations[0].queue.length, 3);
advance(rescued, 17);
assert.equal(rescued.stats.delivered, 3);
erasePiece(game, first.id);
assert.equal(game.stations[0].queue.length, 3);
build(game, station, [dest]);
advance(game, 17);
assert.equal(game.stats.delivered, 3);

for (const offset of [0, 4, 8, 10, 15]) {
  const s = create();
  const p = planStroke(s, station, [[dest[0] - offset, dest[1]]]);
  commitStroke(s, p);
  assert.equal(p.hits.includes(1), offset <= 10);
  assert.deepEqual(p.hits, s.lines[0].stops.map(stop => stop.st).filter(id => id !== 0));
}
const short = create();
short.track = 20;
const cut = planStroke(short, station, [dest]);
assert.ok(cut.cut && cut.hits.length === 0 && cut.len <= short.track);

for (let j = 1; j < 150; j++) {
  const s = create();
  const pc = build(s, station, [[home.x + 7.33, home.z + Math.sin(j) * 10],
    [home.x + (j % 30) + 18.7, home.z + (j % 19) - 21.32], dest]);
  const restored = reload(reload(s));
  const back = erasePiece(restored, pc.id);
  assert.equal(back, CFG.TRACK0 - s.track);
  assert.equal(restored.track, CFG.TRACK0);
}
const chain = create(), pieces = [];
for (let i = 0; i < 5; i++) pieces.push(build(chain, i ? extend : station, [[home.x + 16 * (i + 1), home.z]]));
const plan = erasePlan(chain, pieces[2].id);
assert.deepEqual(plan.gone.map(p => p.id), pieces.slice(2).map(p => p.id));
assert.equal(plan.back, 48);
assert.equal(chain.lines[0].pieces.length, 5);
assert.equal(erasePiece(chain, pieces[2].id), 48);
assert.equal(chain.lines[0].pieces.length, 2);
chain.track = 500;
build(chain, extend, [[home.x + 44, home.z + 20], [home.x + 10, home.z + 25], [home.x, home.z]]);
assert.equal(chain.lines[0].closed, true);
assert.equal(erasePlan(chain, pieces[0].id).gone.length, 1);
erasePiece(chain, pieces[0].id);
assert.equal(chain.lines[0].closed, false);
console.log('PASS: save continuity, tutorial recovery, undo, station preview, cut budget, 149 refunds, chain and loop removal.');
