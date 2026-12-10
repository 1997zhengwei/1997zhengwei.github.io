import assert from 'node:assert/strict';
import { COURSES, courseTrack } from '../src/courses.mjs';
import { worldAt } from '../src/track.mjs';
import { makeTerrain } from '../src/terrain.mjs';

for (const {id} of COURSES) {
  if (id === 'space') continue; // The floating track has no landscape.
  const track = courseTrack(id), terrain = makeTerrain(track, 3.6);
  let minimum = Infinity;
  for (const [path, shoulder] of [[track, 3.6], [track.shortcut.F, 1]]) {
    for (let s = 0; s < path.L; s += 0.25) {
      const extent = path.w[0] / 2 + shoulder;
      for (const offset of [-1,-0.85,-0.66,-0.33,0,0.33,0.66,0.85,1]) {
        const [x,y,z] = worldAt(path, s, extent * offset, 0);
        minimum = Math.min(minimum, y - terrain.height(x,z));
      }
    }
  }
  assert.ok(minimum > 0.20, id + ' landscape intersects the road or shoulder');
  assert.equal(terrain.height(700,700), -0.06);
  console.log(id, 'minimum clearance', minimum.toFixed(3));
}
