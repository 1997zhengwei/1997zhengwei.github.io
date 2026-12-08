// node tools/crew.mjs — shell chains, followers, and the kid
import { create, step, trySwap, nearShell, SHELL, followers, KID } from '../src/rules.mjs';
const log = (s, t, skip = ['bite', 'stamp']) => s.events.filter((e) => !skip.includes(e.type)).map((e) => `${t.toFixed(1)}:${e.type}${e.n != null ? '(' + e.n + ')' : ''}`);
// 1) chain: a size-4 crab swaps out of a teacup with small crabs around
{
  const s = create({});
  s.L = 4;
  s.shell = { id: 'teacup', hp: 3 };
  s.shells.find((o) => o.id === 'teacup').gone = -1;
  s.stamps.add('x');
  s.p.x = -14; s.p.z = 4; s.p.y = 0.2;
  let out = [];
  for (let t = 0; t < 8; t += 1 / 30) { step(s, 1 / 30, {}); }
  console.log('wild crabs around:', s.crew.map((c) => c.L).join(','));
  // put the yogurt cup (f4) right here and swap into it
  const y = s.shells.find((o) => o.id === 'yogurt');
  y.x = s.p.x + 0.1; y.z = s.p.z; y.y = s.p.y;
  trySwap(s);
  for (let t = 0; t < 20; t += 1 / 30) { step(s, 1 / 30, {}); out.push(...log(s, t)); }
  console.log('chain:', out.join(' '), '| followers', followers(s).length, [...s.stamps].filter((x) => x.startsWith('crew')).join(','));
}
// 2) kid: size 8, stand still with no followers / with followers / heavy shell / under the pier / dodge
function kidRun(label, setup, policy = () => ({})) {
  const s = create({});
  s.L = 8;
  s.shell = { id: 'ring', hp: 2 };
  s.shells.find((o) => o.id === 'ring').gone = -1;
  s.stamps.add('x');
  s.p.x = 10; s.p.z = 2; s.p.y = 0.25;
  s.kid.next = 0;
  setup(s);
  const out = [];
  for (let t = 0; t < 30; t += 1 / 30) { step(s, 1 / 30, policy(s)); out.push(...log(s, t, ['bite', 'stamp', 'chainStep'])); }
  console.log(label.padEnd(10), out.join(' '), '| shell', s.shell?.id ?? '-', 'L', s.L, 'followers', followers(s).length);
}
kidRun('still', () => {});
kidRun('followers', (s) => { for (let i = 0; i < 3; i++) s.crew.push({ id: 900 + i, L: 5, sh: 'coconut', x: s.p.x - 0.5 * i, y: 0.25, z: s.p.z, face: 0, mode: 'follow', t: 0 }); });
kidRun('heavy', (s) => { s.shells.find((o) => o.id === 'ring').gone = 0; s.shell = { id: 'bin', hp: 5 }; s.shells.find((o) => o.id === 'bin').gone = -1; });
kidRun('underpier', (s) => { s.p.x = 38; s.p.z = 8; s.p.y = 0.3; });
kidRun('dodge', () => {}, (s) => { const k = s.kid; if (k.state === 'windup') { const dx = s.p.x - k.rx, dz = s.p.z - k.rz, d = Math.hypot(dx, dz) || 1; return { x: dx / d || 1, z: dz / d }; } return {}; });
