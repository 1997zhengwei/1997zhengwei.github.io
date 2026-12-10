import assert from 'node:assert/strict';
import { create, step, needsTutorialCopy, TUTOR } from '../src/rules.mjs';

const s = create();
const office = s.perch;
const tick = input => { s.ev.length = 0; step(s, 1 / 60, input); };
let sawDrop = false;
for (let i = 0; i < 3600 && !needsTutorialCopy(s); i++) {
  tick({ hold: true, sx: -0.8, sy: 1 });
  if (s.drops.length) {
    sawDrop = true;
    assert.equal(needsTutorialCopy(s), false);
  }
}
assert.ok(sawDrop && needsTutorialCopy(s), 'Lost tutorial mail becomes eligible only after landing');
s.perch = office;
s.land = null;
for (let i = 0; i < 600; i++) tick({});
assert.deepEqual(s.letters, [{h: TUTOR, rep: false}]);
assert.equal(needsTutorialCopy(s), false);
s.p.yaw = Math.PI;
for (let i = 0; i < 450 && !s.del.has(TUTOR); i++) tick(i < 9 ? {hold: true, sy: -0.3} : {});
assert.ok(s.del.has(TUTOR) && !s.noLoad, 'Replacement reaches the intended window and unlocks normal mail');
console.log('First-letter loss, replacement, delivery and normal loading passed.');

