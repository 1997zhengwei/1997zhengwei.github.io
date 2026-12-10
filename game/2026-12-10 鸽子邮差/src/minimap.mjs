// 鸽子邮差 — round minimap, heading-up: the sea and canal, streets (gold once alive), houses,
// clouds over locked districts, kiosks, the windows your letters are for, buddies and you.
import { BOUNDS, STREETS, HOUSES, SLOTS, PILES, DISTRICTS, BALLOONS, FEATHERS, balloonPos, isWater, groundKind } from './rules.mjs';

const K = 0.5; // base pixels per metre
let base = null,
  baseKey = '';
function buildBase(s) {
  const W = Math.round((BOUNDS.x1 - BOUNDS.x0) * K),
    H = Math.round((BOUNDS.z1 - BOUNDS.z0) * K);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const COL = { water: [92, 190, 236], street: [236, 226, 206], plaza: [244, 232, 210], quay: [220, 210, 190], wood: [190, 140, 90], sand: [246, 222, 164], yard: [166, 212, 122], grass: [148, 206, 108] };
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = BOUNDS.x0 + i / K,
        z = BOUNDS.z0 + j / K;
      const k = groundKind(x, z);
      const col = COL[k] || COL.grass;
      const o = (j * W + i) * 4;
      img.data[o] = col[0];
      img.data[o + 1] = col[1];
      img.data[o + 2] = col[2];
      img.data[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const X = (x) => (x - BOUNDS.x0) * K,
    Y = (z) => (z - BOUNDS.z0) * K;
  // streets: gold once alive
  for (const st of STREETS) {
    if (st.d >= s.unlocked) continue;
    g.strokeStyle = s.alive.has(st.id) ? '#ffc832' : '#ffffff';
    g.lineWidth = st.w * 2 * K;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(X(st.a[0]), Y(st.a[1]));
    g.lineTo(X(st.b[0]), Y(st.b[1]));
    g.stroke();
  }
  for (const h of HOUSES) {
    const alive = s.alive.has(h.st);
    g.fillStyle = h.d >= s.unlocked ? '#b8c4cc' : alive ? h.roofCol : '#a89a94';
    g.fillRect(X(h.b[0]), Y(h.b[1]), (h.b[2] - h.b[0]) * K, (h.b[3] - h.b[1]) * K);
  }
  // clouds over locked districts
  for (const D of DISTRICTS) {
    if (D.id < s.unlocked) continue;
    g.fillStyle = 'rgba(255,255,255,0.72)';
    const [x0, z0, x1, z1] = D.box;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.arc(X(x0 + ((x1 - x0) * (k + 0.5)) / 7), Y((z0 + z1) / 2 + Math.sin(k * 2.1) * (z1 - z0) * 0.22), ((x1 - x0) / 5) * K, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}
export function drawMini(cv, s, yaw) {
  const key = s.unlocked + ':' + [...s.alive].join(',');
  if (key !== baseKey) {
    base = buildBase(s);
    baseKey = key;
  }
  const g = cv.getContext('2d');
  const W = cv.width,
    R = W / 2;
  const sc = 1.15; // canvas px per metre on the minimap (200px canvas ≈ 87 m radius)
  g.save();
  g.clearRect(0, 0, W, W);
  g.beginPath();
  g.arc(R, R, R, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#5cbeec';
  g.fillRect(0, 0, W, W);
  g.translate(R, R);
  // heading up: the pigeon flies toward the top of the map
  g.rotate(Math.PI + yaw);
  g.scale(sc / K, sc / K);
  g.translate(-(s.p.x - BOUNDS.x0) * K, -(s.p.z - BOUNDS.z0) * K);
  g.drawImage(base, 0, 0);
  const X = (x) => (x - BOUNDS.x0) * K,
    Y = (z) => (z - BOUNDS.z0) * K;
  const u = K / sc; // one screen pixel in base units
  // kiosks
  PILES.forEach((p) => {
    if (p.d >= s.unlocked) return;
    g.fillStyle = '#e8483f';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3 * u;
    g.beginPath();
    g.arc(X(p.x), Y(p.z), 9 * u, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffffff';
    g.fillRect(X(p.x) - 5 * u, Y(p.z) - 3.5 * u, 10 * u, 7 * u);
  });
  // windows that still want letters (small), the ones you carry letters for (big, gold)
  const carried = new Set(s.letters.map((l) => l.h));
  for (const S of SLOTS) {
    if (S.d >= s.unlocked || s.del.has(S.id)) continue;
    const on = carried.has(S.id);
    g.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.9)';
    g.strokeStyle = '#2f3a48';
    g.lineWidth = 2 * u;
    g.beginPath();
    g.arc(X(S.win.x), Y(S.win.z), (on ? 7 : 3.5) * u, 0, Math.PI * 2);
    g.fill();
    if (on) g.stroke();
  }
  for (const S of s.letters.filter((l) => l.rep).map((l) => SLOTS[l.h])) {
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(X(S.win.x), Y(S.win.z), 7 * u, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // buddies
  g.fillStyle = '#ffffff';
  for (const b of s.buddies) {
    g.beginPath();
    g.arc(X(b.x), Y(b.z), 4 * u, 0, Math.PI * 2);
    g.fill();
  }
  // uncollected golden feathers (bright gold diamonds)
  for (const F of FEATHERS) {
    if (F.d >= s.unlocked || (s.feathers && s.feathers.has(F.id))) continue;
    g.fillStyle = '#ffdf3a';
    g.strokeStyle = '#9a5a10';
    g.lineWidth = 2 * u;
    g.beginPath();
    g.arc(X(F.x), Y(F.z), 5 * u, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // moving hot-air balloons
  for (const b of BALLOONS) {
    if (b.d >= s.unlocked) continue;
    const bp = balloonPos(b, s.t);
    g.fillStyle = b.c1;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.5 * u;
    g.beginPath();
    g.arc(X(bp.x), Y(bp.z), 6.5 * u, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
  // you: an arrow in the middle pointing up
  g.save();
  g.translate(R, R);
  g.fillStyle = '#ff8a4a';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, -16);
  g.lineTo(12, 12);
  g.lineTo(0, 5);
  g.lineTo(-12, 12);
  g.closePath();
  g.stroke();
  g.fill();
  g.restore();
}
