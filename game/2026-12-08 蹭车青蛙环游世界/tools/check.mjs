// node tools/check.mjs — can every postcard spot and hidden stamp be stood on?
// Drops the frog from just above each spot and lets it settle; it must end up
// within touching distance of the spot. Also counts bugs by time of day.
import { STOPS, HIDDEN } from '../src/world.mjs';
import { create, step, BUGS, bugActive } from '../src/rules.mjs';
let bad = 0;
for (const sp of [...STOPS.map((s) => ({ ...s, kind: '站点' })), ...HIDDEN.map((h) => ({ ...h, kind: '隐藏' }))]) {
  const s = create({ pos: { x: sp.x + 0.2, y: sp.y + 1.5, z: sp.z } });
  for (let i = 0; i < 60; i++) step(s, 0.05, {});
  const ok = Math.abs(s.pos.y - sp.y) < 1.6 && Math.hypot(s.pos.x - sp.x, s.pos.z - sp.z) < 1.6;
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${sp.kind} ${sp.name.padEnd(10, '　')} 目标 y ${sp.y.toFixed(1)} 落在 ${s.mode} y ${s.pos.y.toFixed(1)}`);
}
const day = create({ time: 20 }),
  night = create({ time: 170 });
const per = (s) => BUGS.map((b, i) => s.bugs.filter((x) => x.sp === i && bugActive(s, x)).length);
console.log('\n白天出没：', BUGS.map((b, i) => `${b.name}${per(day)[i]}`).filter((x) => !/D0$/.test(x)).join(' '));
console.log('夜里出没：', BUGS.map((b, i) => `${b.name}${per(night)[i]}`).filter((x) => !/D0$/.test(x)).join(' '));
console.log(bad ? `\n${bad} 个点站不上去` : '\n所有点都站得上去');
