// 垃圾岛大扫除 — minimap (round, around you, turns with the camera) and the big island map.
// Land is tinted from muddy grey to green by each zone's cleanliness; stations, locked walls,
// bridges-to-build, build plots and the goal arrow on the rim.
import { ZONES, GATES, STATIONS, PLOTS, landH, zoneAt, cleanOf, reachable, PAD_R } from './world.mjs';

const S = 1.6; // metres per pixel in the base image
const X0 = -260,
  Z0 = -270,
  N = 300;
let base = null,
  zoneIdx = null,
  lastKey = '';
function ensure() {
  if (base) return;
  base = document.createElement('canvas');
  base.width = base.height = N;
  zoneIdx = new Int8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X0 + i * S,
        z = Z0 + j * S;
      const h = landH(x, z);
      zoneIdx[j * N + i] = h > 0 ? zoneAt(x, z) : h > -4 ? -2 : -1;
    }
}
const DIRTY = [154, 138, 116],
  CLEAN = [[244, 214, 130], [92, 192, 74], [134, 208, 102], [79, 174, 106], [146, 212, 104], [124, 203, 88], [246, 224, 160], [248, 228, 168]];
function paint(s) {
  const key = ZONES.map((_, i) => Math.round(cleanOf(s, i) * 20) + (s.zclear[i] ? 'c' : '')).join(',') + Object.keys(s.open).join();
  if (key === lastKey) return;
  lastKey = key;
  const c = base.getContext('2d');
  const img = c.createImageData(N, N);
  const k = ZONES.map((_, i) => (s.zclear[i] ? 1 : cleanOf(s, i) * 0.8));
  for (let p = 0; p < N * N; p++) {
    const z = zoneIdx[p];
    let r, g, b;
    if (z === -1) (r = 70), (g = 160), (b = 220);
    else if (z === -2) (r = 120), (g = 205), (b = 220);
    else {
      const t = k[z],
        C = CLEAN[z];
      r = DIRTY[0] + (C[0] - DIRTY[0]) * t;
      g = DIRTY[1] + (C[1] - DIRTY[1]) * t;
      b = DIRTY[2] + (C[2] - DIRTY[2]) * t;
    }
    img.data[p * 4] = r;
    img.data[p * 4 + 1] = g;
    img.data[p * 4 + 2] = b;
    img.data[p * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}
function icons(c, s, X, Y, sc, big) {
  const reach = reachable(s);
  // bridges / walls
  for (const g of GATES) {
    const x = X(g.mx),
      y = Y(g.mz);
    if (g.kind === 'bridge') {
      c.strokeStyle = s.open[g.id] ? '#c98f55' : 'rgba(255,255,255,0.7)';
      c.lineWidth = Math.max(2, 7 * sc);
      if (!s.open[g.id]) c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(X(g.x0), Y(g.z0));
      c.lineTo(X(g.x1), Y(g.z1));
      c.stroke();
      c.setLineDash([]);
    } else if (!s.open[g.id]) {
      c.fillStyle = s.up.nozzle >= g.tier ? '#5cc94a' : '#ff5a4a';
      c.beginPath();
      c.arc(x, y, big ? 9 : 6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#fff';
      c.font = `900 ${big ? 11 : 9}px system-ui`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(g.tier, x, y + 0.5);
    }
  }
  // stations
  for (const st of STATIONS) {
    if (!reach.has(st.zone) && !big) continue;
    const x = X(st.x),
      y = Y(st.z);
    c.fillStyle = reach.has(st.zone) ? '#2fb6a6' : '#8a96a6';
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x - 6, y - 6, 12, 12, 3);
    c.fill();
    c.stroke();
    c.fillStyle = '#7dff9a';
    c.beginPath();
    c.arc(x, y, 2.4, 0, Math.PI * 2);
    c.fill();
  }
  // open build plots
  for (const p of PLOTS)
    if (s.zclear[p.zone] && !s.built[p.id] && !p.free) {
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.arc(X(p.x), Y(p.z), big ? 4 : 3, 0, Math.PI * 2);
      c.fill();
    }
}
function you(c, x, y, ang) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.fillStyle = '#ffc83a';
  c.strokeStyle = '#1d2430';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -8);
  c.lineTo(6, 6);
  c.lineTo(0, 3);
  c.lineTo(-6, 6);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}
export function drawMini(canvas, s, yaw, goal) {
  ensure();
  paint(s);
  const c = canvas.getContext('2d');
  const W = canvas.width;
  c.clearRect(0, 0, W, W);
  c.save();
  c.beginPath();
  c.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#46a0dc';
  c.fillRect(0, 0, W, W);
  c.translate(W / 2, W / 2);
  c.rotate(yaw);
  const T = s.truck;
  const sc = W / 220; // ~220 m across
  c.imageSmoothingEnabled = true;
  c.drawImage(base, (X0 - T.x) * sc, (Z0 - T.z) * sc, N * S * sc, N * S * sc);
  icons(c, s, (x) => (x - T.x) * sc, (z) => (z - T.z) * sc, sc, false);
  c.restore();
  // you (always pointing the way you drive, relative to the camera)
  you(c, W / 2, W / 2, -(T.yaw - yaw) + Math.PI);
  // goal arrow on the rim
  if (goal) {
    const dx = goal.x - T.x,
      dz = goal.z - T.z;
    const d = Math.hypot(dx, dz) * sc;
    const a = Math.atan2(dz, dx) + yaw;
    const r = Math.min(d, W / 2 - 9);
    const x = W / 2 + Math.cos(a) * r,
      y = W / 2 + Math.sin(a) * r;
    c.save();
    c.translate(x, y);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = goal.col || '#ffd23f';
    c.strokeStyle = '#1d2430';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(7, 5);
    c.lineTo(-7, 5);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
}
export function drawBig(canvas, s) {
  ensure();
  paint(s);
  const c = canvas.getContext('2d');
  const W = canvas.width,
    H = canvas.height;
  c.fillStyle = '#46a0dc';
  c.fillRect(0, 0, W, H);
  const sc = Math.min(W, H) / 420;
  const ox = W / 2 - 5 * sc,
    oz = H / 2 + 20 * sc;
  const X = (x) => ox + x * sc,
    Y = (z) => oz + z * sc;
  c.imageSmoothingEnabled = true;
  c.drawImage(base, X(X0), Y(Z0), N * S * sc, N * S * sc);
  icons(c, s, X, Y, sc, true);
  const reach = reachable(s);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  ZONES.forEach((Z, i) => {
    const x = X(Z.x),
      y = Y(Z.z);
    const pct = Math.round(cleanOf(s, i) * 100);
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(30,40,50,0.75)';
    c.fillStyle = '#fff';
    c.font = '900 14px system-ui';
    const name = reach.has(i) ? Z.name : '？？？';
    c.strokeText(name, x, y - 9);
    c.fillText(name, x, y - 9);
    c.font = '900 13px system-ui';
    c.fillStyle = s.zclear[i] ? '#b8ff9a' : '#ffe27a';
    const t = s.zclear[i] ? '✓ 干净' : pct + '%';
    c.strokeText(t, x, y + 9);
    c.fillText(t, x, y + 9);
  });
  you(c, X(s.truck.x), Y(s.truck.z), -s.truck.yaw + Math.PI);
}
