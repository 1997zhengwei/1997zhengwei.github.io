// 蚂蚁搬家大队 — minimap (round, turns with the camera) and the big map (whole world).
// Zones as ground bands, water crossings, territories (black = ours, red = theirs),
// nests with flags, food hotspots, raids, and you.
import { ZONES, GATES, BOUNDS, FOOD } from './rules.mjs';

function drawWorld(c, s, opt) {
  const { sx, ox, oz } = opt; // world → canvas: X = (x - ox) * sx, Y = (z - oz) * sx
  const X = (x) => (x - ox) * sx,
    Y = (z) => (z - oz) * sx;
  // ground by zone
  for (const Z of ZONES) {
    c.fillStyle = Z.ground[0];
    c.fillRect(X(BOUNDS.x0 - 20), Y(Z.z0 - 8), (BOUNDS.x1 - BOUNDS.x0 + 40) * sx, (Z.z1 - Z.z0 + 16) * sx);
  }
  // the path north
  c.strokeStyle = 'rgba(216,176,122,0.9)';
  c.lineWidth = Math.max(1.5, 6 * sx);
  c.beginPath();
  for (let z = BOUNDS.z1; z >= BOUNDS.z0; z -= 8) {
    const x = Math.sin(z * 0.03) * 10;
    z === BOUNDS.z1 ? c.moveTo(X(x), Y(z)) : c.lineTo(X(x), Y(z));
  }
  c.stroke();
  // water and crossings
  for (const g of GATES) {
    if (g.kind === 'ladder' || g.kind === 'slide') {
      c.fillStyle = '#b8b0a4';
    } else c.fillStyle = '#5cc6f0';
    c.fillRect(X(BOUNDS.x0 - 20), Y(g.z0), (BOUNDS.x1 - BOUNDS.x0 + 40) * sx, Math.max(2, (g.z1 - g.z0) * sx));
    c.fillStyle = s.open[g.id] ? '#9a6436' : 'rgba(255,255,255,0.0)';
    if (s.open[g.id]) c.fillRect(X(g.x - g.hw), Y(g.z0 - 1), g.hw * 2 * sx, (g.z1 - g.z0 + 2) * sx);
    else {
      c.strokeStyle = '#ffffff';
      c.setLineDash([3, 3]);
      c.lineWidth = 1.5;
      c.strokeRect(X(g.x - g.hw), Y(g.z0 - 1), g.hw * 2 * sx, (g.z1 - g.z0 + 2) * sx);
      c.setLineDash([]);
    }
  }
  // territories
  for (const n of s.nests) {
    if (n.id === 'home') continue;
    c.beginPath();
    c.arc(X(n.x), Y(n.z), n.r * sx, 0, Math.PI * 2);
    c.fillStyle = n.owned ? 'rgba(29,31,36,0.35)' : 'rgba(239,76,68,0.35)';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = n.owned ? '#ffd23f' : '#ef4c44';
    c.stroke();
  }
  // food hotspots
  for (const f of s.ground) {
    const big = FOOD[f.kind].need >= 20;
    c.fillStyle = f.night ? '#bfe9ff' : big ? '#ffb02e' : '#ffe27a';
    c.beginPath();
    c.arc(X(f.x), Y(f.z), Math.max(1.2, (big ? 3 : 1.6) * sx * (opt.big ? 1 : 1.4)), 0, Math.PI * 2);
    c.fill();
  }
  // nests with flags
  for (const n of s.nests) {
    const x = X(n.x),
      y = Y(n.z);
    const r = Math.max(4, n.mound * sx * (opt.big ? 1 : 1.2));
    c.fillStyle = '#c99458';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3a2418';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = n.owned ? '#1d1f24' : '#ef4c44';
    c.fillRect(x, y - r * 2.2, r * 1.4, r * 0.9);
    c.fillRect(x - 0.8, y - r * 2.2, 1.6, r * 2.2);
    if (opt.big && !n.owned) {
      c.font = 'bold 12px system-ui';
      c.fillStyle = '#fff';
      c.strokeStyle = '#3a2418';
      c.lineWidth = 3;
      const t = String(Math.round(n.g));
      c.strokeText(t, x + r * 1.6, y - r * 1.2);
      c.fillText(t, x + r * 1.6, y - r * 1.2);
    }
  }
  // raids
  for (const g of s.raids) {
    c.fillStyle = '#ef4c44';
    c.beginPath();
    c.arc(X(g.x), Y(g.z), Math.max(3, 3 * sx * 1.5), 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#fff';
    c.lineWidth = 1.5;
    c.stroke();
  }
  // you
  const L = s.lead;
  c.save();
  c.translate(X(L.x), Y(L.z));
  c.rotate(-L.dir + Math.PI);
  c.fillStyle = '#ffd23f';
  c.strokeStyle = '#1d1f24';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -7);
  c.lineTo(5, 5);
  c.lineTo(0, 2);
  c.lineTo(-5, 5);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
  if (opt.big) {
    c.font = '900 14px system-ui';
    c.textAlign = 'center';
    for (const Z of ZONES) {
      const y = Y((Z.z0 + Z.z1) / 2);
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(30,40,30,0.7)';
      c.strokeText(Z.name, X(0), y);
      c.fillStyle = '#fff';
      c.fillText(Z.name, X(0), y);
    }
    c.textAlign = 'left';
  }
}
// round minimap around you; turns so "up" matches the camera
export function drawMini(canvas, s, yaw) {
  const c = canvas.getContext('2d');
  const W = canvas.width;
  c.clearRect(0, 0, W, W);
  c.save();
  c.beginPath();
  c.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
  c.clip();
  c.translate(W / 2, W / 2);
  c.rotate(yaw);
  const sx = W / 170;
  drawWorld(c, s, { sx, ox: s.lead.x, oz: s.lead.z, big: false });
  c.restore();
}
// the whole world, north up
export function drawBig(canvas, s) {
  const c = canvas.getContext('2d');
  const W = canvas.width,
    H = canvas.height;
  const sx = Math.min(W / (BOUNDS.x1 - BOUNDS.x0 + 30), H / (BOUNDS.z1 - BOUNDS.z0 + 30));
  c.fillStyle = '#5a9a3a';
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, H / 2);
  drawWorld(c, s, { sx, ox: 0, oz: (BOUNDS.z0 + BOUNDS.z1) / 2, big: true });
  c.restore();
}
