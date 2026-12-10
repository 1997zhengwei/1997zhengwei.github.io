// node tools/layout.mjs > layout.json : course centre lines + shortcut + checks for overlaps.
import { COURSES, courseTrack } from '../src/courses.mjs';
const out = {};
for (const c of COURSES) {
  const F = courseTrack(c.id), sc = F.shortcut;
  const main = []; for (let q = 0; q < F.n; q += 4) main.push([+F.px[q].toFixed(1), +F.pz[q].toFixed(1)]);
  const br = []; if (sc) for (let q = 0; q < sc.F.n; q += 4) br.push([+sc.F.px[q].toFixed(1), +sc.F.pz[q].toFixed(1)]);
  // self overlap: samples far apart along the lap but close in space
  let minSelf = 1e9;
  for (let i = 0; i < F.n; i += 4) for (let j = i + 4; j < F.n; j += 4) { const ds = Math.min(j - i, F.n - (j - i)) * 0.5; if (ds < 60) continue; const d = Math.hypot(F.px[i] - F.px[j], F.pz[i] - F.pz[j]); if (d < minSelf) minSelf = d; }
  let minBr = 1e9;
  if (sc) for (let q = 0; q < sc.F.n; q += 2) { const u = q * 0.5; if (u < 26 || u > sc.F.L - 26) continue; for (let i = 0; i < F.n; i += 2) { const d = Math.hypot(sc.F.px[q] - F.px[i], sc.F.pz[q] - F.pz[i]); if (d < minBr) minBr = d; } }
  let kmax = 0; for (let q = 0; q < F.n; q++) kmax = Math.max(kmax, Math.abs(F.k[q]));
  console.error(c.id.padEnd(8), 'L', F.L.toFixed(0), 'minSelf', minSelf.toFixed(1), 'branch L', sc ? sc.F.L.toFixed(0) : '-', 'saves', sc ? sc.saving.toFixed(0) : '-', 'minBr', minBr.toFixed(1), 'kmax', kmax.toFixed(3), 'minR', (1 / kmax).toFixed(1));
  out[c.id] = { main, br, w: c.width, parts: F.parts.filter(p => p.br < 0).map(p => { const i = Math.floor(p.s / 0.5) % F.n; return [F.px[i] + F.rx[i] * p.d, F.pz[i] + F.rz[i] * p.d]; }) };
}
console.log(JSON.stringify(out));
