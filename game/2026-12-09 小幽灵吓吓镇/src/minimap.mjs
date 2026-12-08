// Round minimap (bottom-left), turned with the camera so "up" is where you are looking.
// The town is painted once; on top: people, hunters with their torch cones, haunt spots
// (from level 5) and you.
import { MAP, HOUSES, SQUARE, FOUNTAIN, POND, GRAVE, TREES, LAMPS, HOME } from './world.mjs';
import { HAUNTS, HAUNT_LV, BEAM_HALF, beamLen, houseFrac, bankSpots, bellyFrac } from './rules.mjs';

const PX = 4;
export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const W = MAP.x1 - MAP.x0,
    D = MAP.z1 - MAP.z0;
  const base = document.createElement('canvas');
  base.width = W * PX;
  base.height = D * PX;
  {
    const b = base.getContext('2d');
    const X = (x) => (x - MAP.x0) * PX,
      Z = (z) => (z - MAP.z0) * PX;
    const rect = (x0, z0, x1, z1, c) => {
      b.fillStyle = c;
      b.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX);
    };
    const dot = (x, z, r, c) => {
      b.fillStyle = c;
      b.beginPath();
      b.arc(X(x), Z(z), r * PX, 0, Math.PI * 2);
      b.fill();
    };
    rect(MAP.x0, MAP.z0, MAP.x1, MAP.z1, '#3f6e55');
    rect(GRAVE.x0, GRAVE.z0, GRAVE.x1, GRAVE.z1, '#35604f');
    rect(MAP.x0, -5, MAP.x1, 5, '#8a8ca8');
    rect(MAP.x0, -3, MAP.x1, 3, '#3d4560');
    rect(SQUARE.x0, SQUARE.z0 - 1, SQUARE.x1, SQUARE.z1, '#a8987e');
    dot(FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r, '#5a8ae0');
    dot(POND.x, POND.z, POND.r, '#3a6ac0');
    rect(18.5, GRAVE.z0, 20.5, -5, '#7a6a55');
    for (const t of TREES) dot(t.x, t.z, 1.2 * t.s, t.pine ? '#2c5a48' : '#3a7a50');
    rect(HOME.x - HOME.w / 2, HOME.z - HOME.d / 2, HOME.x + HOME.w / 2, HOME.z + HOME.d / 2, '#3a2e52');
    for (const l of LAMPS) dot(l.x, l.z, 1.6, 'rgba(255,190,100,0.35)');
  }
  let size = 0;
  return function draw(s, yaw, t) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const css = canvas.clientWidth || 104;
    if (size !== Math.round(css * dpr)) {
      size = Math.round(css * dpr);
      canvas.width = canvas.height = size;
    }
    const R = size / 2,
      range = 22,
      k = (R - 3) / range,
      u = size / 104;
    const c = Math.cos(yaw),
      sn = Math.sin(yaw);
    const g = s.g;
    const to = (x, z) => {
      const dx = x - g.x,
        dz = z - g.z;
      return [R + (dx * c - dz * sn) * k, R + (dx * sn + dz * c) * k];
    };
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#24304e';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(yaw);
    ctx.scale(k, k);
    ctx.translate(-g.x, -g.z);
    ctx.drawImage(base, MAP.x0, MAP.z0, W, D);
    // houses: roof colour, turning purple as they get spooked; haunted ones glow
    for (const H of HOUSES) {
      const i = HOUSES.indexOf(H);
      const f = houseFrac(s, i),
        hd = s.haunted[i];
      ctx.fillStyle = hd ? '#c08aff' : '#1d2440';
      ctx.fillRect(H.x - H.w / 2, H.z - H.d / 2, H.w, H.d);
      ctx.fillStyle = hd ? '#6a3ab0' : H.roof;
      ctx.fillRect(H.x - H.w / 2 + 0.5, H.z - H.d / 2 + 0.5, H.w - 1, H.d - 1);
      if (!hd && f > 0) {
        ctx.fillStyle = 'rgba(180,130,255,0.85)';
        ctx.fillRect(H.x - H.w / 2 + 0.5, H.z + H.d / 2 - 0.5 - (H.d - 1) * f, H.w - 1, (H.d - 1) * f);
      }
    }
    // spilled wisps
    ctx.fillStyle = '#9ff0ff';
    for (const w of s.wisps) {
      ctx.beginPath();
      ctx.arc(w.x, w.z, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // torch cones
    for (const h of s.hunters) {
      if (h.beamOn < 0.3) continue;
      ctx.beginPath();
      ctx.moveTo(h.x, h.z);
      const L = beamLen(s, h);
      for (let i = 0; i <= 8; i++) {
        const a = h.aim - BEAM_HALF + (i / 8) * BEAM_HALF * 2;
        ctx.lineTo(h.x + Math.sin(a) * L, h.z + Math.cos(a) * L);
      }
      ctx.closePath();
      ctx.fillStyle = h.seen ? 'rgba(255,140,110,0.6)' : 'rgba(255,240,180,0.45)';
      ctx.fill();
    }
    ctx.restore();
    // haunt spots
    if (s.lv >= HAUNT_LV)
      for (const hs of HAUNTS) {
        const [px, py] = to(hs.x, hs.z);
        ctx.fillStyle = s.haunt && s.haunt.spot === hs ? '#e8c8ff' : '#b080ff';
        ctx.beginPath();
        ctx.arc(px, py, 2.6 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    // where to bank: a little house mark (pulsing when your belly is heavy)
    const heavy = bellyFrac(s) >= 0.7;
    for (const b of bankSpots(s)) {
      let [px, py] = to(b.x, b.z);
      const dx = px - R,
        dy = py - R,
        d = Math.hypot(dx, dy),
        lim = R - 7 * u;
      if (d > lim) {
        if (!heavy && b.i >= 0) continue;
        px = R + (dx / d) * lim;
        py = R + (dy / d) * lim;
      }
      const rr = (heavy ? 5.5 + Math.sin(t * 8) : 4.2) * u;
      ctx.fillStyle = '#c08aff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      ctx.moveTo(px, py - rr);
      ctx.lineTo(px + rr, py);
      ctx.lineTo(px + rr * 0.7, py + rr);
      ctx.lineTo(px - rr * 0.7, py + rr);
      ctx.lineTo(px - rr, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // people
    for (const p of s.people) {
      const [px, py] = to(p.x, p.z);
      const run = p.state === 'panic' || p.state === 'faint';
      ctx.fillStyle = run ? '#ffd34d' : p.imm > 0 ? '#9aa4c4' : '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, (run ? 2.8 : 2.2) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    // hunters
    for (const h of s.hunters) {
      const [px, py] = to(h.x, h.z);
      ctx.beginPath();
      ctx.arc(px, py, (4 + (h.state === 'chase' ? Math.sin(t * 16) : 0)) * u, 0, Math.PI * 2);
      ctx.fillStyle = h.state === 'flee' ? '#9aa4c4' : '#ff4a4a';
      ctx.fill();
      ctx.lineWidth = 1.5 * u;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
    // you: a little ghost arrow
    {
      const vx = Math.sin(g.face),
        vz = Math.cos(g.face);
      const a = Math.atan2(vx * sn + vz * c, vx * c - vz * sn);
      ctx.save();
      ctx.translate(R, R);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(8 * u, 0);
      ctx.lineTo(-5 * u, 5.5 * u);
      ctx.lineTo(-2.5 * u, 0);
      ctx.lineTo(-5 * u, -5.5 * u);
      ctx.closePath();
      ctx.fillStyle = '#e8dcff';
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = '#4a3a8a';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };
}
