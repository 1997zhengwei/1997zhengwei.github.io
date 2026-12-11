// 拖车贪吃蛇 — round minimap (around you, turns with the camera) and the big town map.
// Roads, locked districts greyed out, broken cars (red), garages (green), your chain (orange).
import { ROADS, DISTRICTS, GARAGES, GATES, BOUND, RIVER, districtAt, gateOpen } from './world.mjs';

const S = 1.0; // metres per pixel in the base image
const X0 = BOUND.x0 - 20,
  Z0 = BOUND.z0 - 20,
  NX = Math.ceil((BOUND.x1 - BOUND.x0 + 40) / S),
  NZ = Math.ceil((BOUND.z1 - BOUND.z0 + 40) / S);
const COL = ['#a6d77e', '#bfe07a', '#d6d6cc', '#8fc46e', '#b8e494', '#a8d890'];
let base = null,
  lastKey = '';
function paint(s) {
  const key = s.unl.join();
  if (base && key === lastKey) return;
  lastKey = key;
  if (!base) {
    base = document.createElement('canvas');
    base.width = NX;
    base.height = NZ;
  }
  const c = base.getContext('2d');
  c.fillStyle = '#5ac8f0';
  c.fillRect(0, 0, NX, NZ);
  DISTRICTS.forEach((D, i) => {
    c.fillStyle = COL[i];
    c.fillRect((D.x0 - X0) / S, (D.z0 - Z0) / S, (D.x1 - D.x0) / S, (D.z1 - D.z0) / S);
  });
  c.fillStyle = '#5ac8f0';
  c.fillRect((RIVER.x0 - X0) / S, (RIVER.z0 - Z0) / S, (RIVER.x1 - RIVER.x0) / S, (RIVER.z1 - RIVER.z0) / S);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const R of ROADS) {
    c.strokeStyle = R.kind === 'lane' ? '#e8d0a0' : '#ffffff';
    c.lineWidth = R.w / S;
    c.beginPath();
    R.pts.forEach(([x, z], i) => (i ? c.lineTo((x - X0) / S, (z - Z0) / S) : c.moveTo((x - X0) / S, (z - Z0) / S)));
    if (R.loop) c.closePath();
    c.stroke();
  }
  // locked districts: grey veil with stripes
  DISTRICTS.forEach((D, i) => {
    if (s.unl[i]) return;
    const x = (D.x0 - X0) / S,
      y = (D.z0 - Z0) / S,
      w = (D.x1 - D.x0) / S,
      h = (D.z1 - D.z0) / S;
    c.fillStyle = 'rgba(70,80,96,0.62)';
    c.fillRect(x, y, w, h);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.lineWidth = 6;
    for (let k = -h; k < w; k += 18) {
      c.beginPath();
      c.moveTo(x + k, y + h);
      c.lineTo(x + k + h, y);
      c.stroke();
    }
    c.restore();
  });
}
const P = (x, z) => [(x - X0) / S, (z - Z0) / S];
function marks(c, s, sc, big, goal) {
  // broken cars
  for (const k of s.cars) {
    if (!s.unl[districtAt(k.x, k.z)]) continue;
    const [x, y] = P(k.x, k.z);
    c.fillStyle = k.cool > 0 ? '#ffb02e' : '#ff4d4d';
    c.beginPath();
    c.arc(x, y, (big ? 4 : 3.4) / sc, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 1.2 / sc;
    c.stroke();
  }
  // garages
  for (const g of GARAGES) {
    if (!s.unl[g.d]) continue;
    const [x, y] = P(g.x, g.z);
    const r = (big ? 9 : 7) / sc;
    c.fillStyle = '#2fb65a';
    c.strokeStyle = '#fff';
    c.lineWidth = 2 / sc;
    c.beginPath();
    c.roundRect ? c.roundRect(x - r, y - r, r * 2, r * 2, r * 0.4) : c.rect(x - r, y - r, r * 2, r * 2);
    c.fill();
    c.stroke();
    c.save();
    c.translate(x, y);
    c.scale(1 / sc, 1 / sc);
    c.strokeStyle = '#fff';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-3.5, 3.5);
    c.lineTo(2.5, -2.5);
    c.stroke();
    c.beginPath();
    c.arc(3, -3, 2.2, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  // locked gates
  for (const g of GATES) {
    if (gateOpen(s, g) || !(s.unl[g.a] || s.unl[g.b])) continue;
    const [x, y] = P(g.x, g.z);
    c.save();
    c.translate(x, y);
    c.scale(1 / sc, 1 / sc);
    c.fillStyle = '#ffd23f';
    c.strokeStyle = '#1e2b33';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, big ? 8 : 6, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#1e2b33';
    c.fillRect(-2.5, -1, 5, 4);
    c.strokeStyle = '#1e2b33';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(0, -1.5, 2, Math.PI, 0);
    c.stroke();
    c.restore();
  }
  // the chain
  c.fillStyle = '#ff9a3d';
  for (const L of s.chain) {
    const [x, y] = P(L.x, L.z);
    c.beginPath();
    c.arc(x, y, 2.6 / sc, 0, Math.PI * 2);
    c.fill();
  }
  if (goal) {
    const [x, y] = P(goal.x, goal.z);
    c.strokeStyle = goal.col;
    c.lineWidth = 3 / sc;
    c.beginPath();
    c.arc(x, y, 9 / sc, 0, Math.PI * 2);
    c.stroke();
  }
}
function truckMark(c, s, sc) {
  const T = s.truck;
  const [x, y] = P(T.x, T.z);
  c.save();
  c.translate(x, y);
  c.rotate(-T.yaw + Math.PI);
  c.scale(1 / sc, 1 / sc);
  c.fillStyle = '#ffd23f';
  c.strokeStyle = '#1e2b33';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -9);
  c.lineTo(7, 7);
  c.lineTo(0, 3);
  c.lineTo(-7, 7);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}
export function drawMini(cv, s, camYaw, goal) {
  paint(s);
  const c = cv.getContext('2d');
  const W = cv.width;
  const zoom = 1.25; // px per metre
  c.clearRect(0, 0, W, W);
  c.save();
  c.beginPath();
  c.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#5ac8f0';
  c.fillRect(0, 0, W, W);
  c.translate(W / 2, W / 2);
  // camera looks along -(sin yaw, cos yaw); screen-up = that direction
  c.rotate(camYaw);
  c.scale(zoom * S, zoom * S);
  const T = s.truck;
  c.translate(-(T.x - X0) / S, -(T.z - Z0) / S);
  c.drawImage(base, 0, 0);
  marks(c, s, zoom, false, goal);
  truckMark(c, s, zoom);
  c.restore();
}
export function drawBig(cv, s) {
  paint(s);
  const c = cv.getContext('2d');
  const W = cv.width,
    H = cv.height;
  c.clearRect(0, 0, W, H);
  // the map is wider than tall: turn it so it fills a portrait card
  const sc = Math.min(W / NZ, H / NX) * 0.98;
  c.save();
  c.translate(W / 2, H / 2);
  c.rotate(-Math.PI / 2);
  c.scale(sc, sc);
  c.translate(-NX / 2, -NZ / 2);
  c.drawImage(base, 0, 0);
  marks(c, s, sc, true, null);
  truckMark(c, s, sc);
  c.restore();
  // labels (upright)
  const toScreen = (x, z) => {
    const px = (x - X0) / S - NX / 2,
      pz = (z - Z0) / S - NZ / 2;
    return [W / 2 + pz * sc, H / 2 - px * sc];
  };
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  DISTRICTS.forEach((D, i) => {
    const [x, y] = toScreen((D.x0 + D.x1) / 2, (D.z0 + D.z1) / 2);
    c.font = '900 17px "PingFang SC","Microsoft YaHei",system-ui';
    c.lineWidth = 5;
    c.strokeStyle = '#1e2b33';
    c.fillStyle = '#ffffff';
    const t = s.unl[i] ? D.name : `🔒 ${D.name}`;
    c.strokeText(t, x, y - (s.unl[i] ? 0 : 10));
    c.fillText(t, x, y - (s.unl[i] ? 0 : 10));
    if (!s.unl[i]) {
      c.font = '900 14px "PingFang SC","Microsoft YaHei",system-ui';
      const t2 = `${Math.min(s.delivered, D.need)}/${D.need} 辆`;
      c.strokeText(t2, x, y + 12);
      c.fillStyle = '#ffd23f';
      c.fillText(t2, x, y + 12);
    }
  });
}
