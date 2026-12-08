// Round minimap (bottom-left), turned with the camera so "up" is where you are looking.
// Shows the beach at the current tide, you, your followers, the goal, the shell worth
// getting, and the gull or kid when they come. Range grows with the crab.
import { MAP, SCENE, WALK, PIER, CASTLE, TOWER, TABLES, height, sc, sandbarExposed, inPool, SPOTS, LIGHT, WRECK } from './world.mjs';
import { markedSpot, pointShell, tideNow } from './rules.mjs';

const PX = 3; // base map pixels per metre
export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const W = MAP.x1 - MAP.x0,
    D = MAP.z1 - MAP.z0;
  const base = document.createElement('canvas');
  base.width = W * PX;
  base.height = D * PX;
  const bctx = base.getContext('2d');
  const H = new Float32Array(base.width * base.height);
  const POOLM = new Uint8Array(base.width * base.height);
  for (let j = 0; j < base.height; j++)
    for (let i = 0; i < base.width; i++) {
      const x = MAP.x0 + (i + 0.5) / PX,
        z = MAP.z0 + (j + 0.5) / PX;
      H[j * base.width + i] = height(x, z);
      POOLM[j * base.width + i] = inPool(x, z) ? 1 : 0;
    }
  let drawnTide = 99;
  function paintBase(tide) {
    drawnTide = tide;
    const img = bctx.createImageData(base.width, base.height);
    const d = img.data;
    for (let j = 0; j < base.height; j++)
      for (let i = 0; i < base.width; i++) {
        const k = j * base.width + i,
          h = H[k],
          z = MAP.z0 + j / PX;
        let r, g, b;
        if (POOLM[k]) [r, g, b] = [110, 208, 224];
        else if (h < tide) {
          const t = Math.min(1, (tide - h) / 1.2);
          [r, g, b] = [92 - 50 * t, 199 - 60 * t, 238 - 20 * t];
        } else if (h < tide + 0.04) [r, g, b] = [230, 200, 150];
        else if (z < -19) [r, g, b] = [190, 210, 140];
        else [r, g, b] = [246, 222, 168];
        d[k * 4] = r;
        d[k * 4 + 1] = g;
        d[k * 4 + 2] = b;
        d[k * 4 + 3] = 255;
      }
    bctx.putImageData(img, 0, 0);
    const X = (x) => (x - MAP.x0) * PX,
      Z = (z) => (z - MAP.z0) * PX;
    const rect = (x0, z0, x1, z1, c) => {
      bctx.fillStyle = c;
      bctx.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX);
    };
    const dot = (x, z, r, c) => {
      bctx.fillStyle = c;
      bctx.beginPath();
      bctx.arc(X(x), Z(z), Math.max(1, r * PX), 0, Math.PI * 2);
      bctx.fill();
    };
    for (const k of SCENE.rocks) dot(k.x, k.z, k.s, '#9d968c');
    for (const t of SCENE.towels) rect(t.x - 0.45, t.z - 0.9, t.x + 0.45, t.z + 0.9, t.c[0]);
    rect(WALK.x0, WALK.z0, WALK.x1, WALK.z1, '#c8935a');
    rect(22, WALK.z1, 25, WALK.z1 + 2, '#b9864f');
    rect(PIER.x0, PIER.z0, PIER.x1, PIER.z1, '#b9864f');
    CASTLE.tiers.forEach(([r], n) => dot(CASTLE.x, CASTLE.z, r, n % 2 ? '#d9b26a' : '#e8c27a'));
    rect(TOWER.x - 0.75, TOWER.z - 0.75, TOWER.x + 0.75, TOWER.z + 0.75, '#e2453a');
    for (const [x, z] of TABLES) rect(x - 0.85, z - 0.7, x + 0.85, z + 0.7, '#9a6a3c');
    for (const h of SCENE.huts) rect(h.x - 0.95, h.z - 0.95, h.x + 0.95, h.z + 0.95, h.c);
    for (const u of SCENE.umbrellas) dot(u.x, u.z, 1.05, u.c + 'aa');
    for (const p of SCENE.palms.concat(SCENE.isle.palms)) dot(p.x, p.z, 1.2, '#4fb83f');
    for (const t of LIGHT.tiers) dot(t.x, t.z, t.r, '#9d968c');
    dot(LIGHT.tower.x, LIGHT.tower.z, 0.5, '#e2453a');
    const dk = SCENE.isle.dock;
    rect(dk.x - dk.w / 2, dk.z0, dk.x + dk.w / 2, dk.z1, '#b9864f');
    bctx.save();
    bctx.translate(X(WRECK.x), Z(WRECK.z));
    bctx.rotate(-WRECK.r);
    bctx.fillStyle = '#5a4030';
    bctx.fillRect((-WRECK.wide / 2) * PX, (-WRECK.len / 2) * PX, WRECK.wide * PX, WRECK.len * PX);
    bctx.restore();
  }

  let size = 0;
  function star(x, y, r, fill, stroke) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2,
        rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.22);
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  return function draw(s, yaw, t) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const css = canvas.clientWidth || 118;
    if (size !== css * dpr) {
      size = css * dpr;
      canvas.width = canvas.height = size;
    }
    const tide = tideNow(s);
    if (Math.abs(tide - drawnTide) > 0.015) paintBase(tide);
    const R = size / 2,
      w = sc(s.L);
    const range = Math.min(32, Math.max(4.5, 24 * w));
    const k = (R - 4) / range;
    const c = Math.cos(yaw),
      sn = Math.sin(yaw);
    const to = (x, z) => {
      const dx = x - s.p.x,
        dz = z - s.p.z;
      return [R + (dx * c - dz * sn) * k, R + (dx * sn + dz * c) * k];
    };
    // clamp to the rim so far-away things still show which way to go
    const rim = (x, z, m) => {
      let [px, py] = to(x, z);
      const dx = px - R,
        dy = py - R,
        d = Math.hypot(dx, dy),
        lim = R - m;
      const out = d > lim;
      if (out) {
        px = R + (dx / d) * lim;
        py = R + (dy / d) * lim;
      }
      return [px, py, out];
    };
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#3f9fe0';
    ctx.fillRect(0, 0, size, size);
    ctx.translate(R, R);
    ctx.rotate(yaw);
    ctx.scale(k, k);
    ctx.translate(-s.p.x, -s.p.z);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(base, MAP.x0, MAP.z0, W, D);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R, 0, Math.PI * 2);
    ctx.clip();
    const u = size / 118; // marker unit
    // wild crabs and followers
    for (const cr of s.crew) {
      const [px, py] = to(cr.x, cr.z);
      ctx.fillStyle = cr.mode === 'follow' ? '#ff7a3d' : '#ffd0b0';
      ctx.beginPath();
      ctx.arc(px, py, (cr.mode === 'follow' ? 3 : 2) * u, 0, Math.PI * 2);
      ctx.fill();
      if (cr.mode === 'follow') {
        ctx.lineWidth = 1 * u;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
    }
    // places: grey stars you can't reach yet, gold where the goal is
    const target = markedSpot(s);
    for (const sp of SPOTS) {
      if (s.stamps.has('spot:' + sp.id)) continue;
      if (target === sp || (sp.id === 'bar' && !sandbarExposed(tide))) continue;
      const [px, py, out] = rim(sp.at[0], sp.at[2], 6 * u);
      if (out) continue;
      ctx.beginPath();
      ctx.arc(px, py, 2.5 * u, 0, 2 * Math.PI);
      ctx.fillStyle = s.L >= sp.need ? '#fff5d6' : '#aebac3';
      ctx.fill();
    }
    if (target) {
      const [px, py] = rim(target.at[0], target.at[2], 8 * u);
      star(px, py, (7 + Math.sin(t * 5)) * u, '#ffd23f', '#8a4b00');
    }
    // the shell worth getting
    {
      const ws = pointShell(s);
      if (ws) {
        const [px, py] = rim(ws.x, ws.z, 8 * u);
        ctx.beginPath();
        ctx.arc(px, py, (6 + Math.sin(t * 6)) * u, 0, Math.PI * 2);
        ctx.fillStyle = '#ffe066';
        ctx.fill();
        ctx.lineWidth = 2 * u;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        ctx.fillStyle = '#8a5a00';
        ctx.font = `900 ${8 * u}px system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('壳', px, py + 0.5 * u);
      }
    }
    // the gull or the kid
    const hunter = s.kid.state !== 'away' && s.kid.state !== 'leave' ? s.kid : s.gull.state !== 'away' && s.gull.state !== 'leave' ? s.gull : null;
    if (hunter) {
      const [px, py] = rim(hunter.x, hunter.z, 8 * u);
      const hot = hunter.state === 'windup' || hunter.state === 'strike';
      ctx.beginPath();
      ctx.arc(px, py, (hot ? 8 + Math.sin(t * 20) * 1.5 : 6.5) * u, 0, Math.PI * 2);
      ctx.fillStyle = '#ff3b3b';
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${10 * u}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', px, py + 0.5 * u);
    }
    // you: an arrow pointing the way you face
    {
      const fa = s.face;
      const vx = Math.sin(fa),
        vz = Math.cos(fa);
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
      ctx.fillStyle = '#ff6a3d';
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    // north-ish hint: a little "海" toward the sea
    {
      const [px, py] = rim(s.p.x, s.p.z + 1000, 7 * u);
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${8 * u}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#1e5a8a';
      ctx.lineWidth = 3 * u;
      ctx.strokeText('海', px, py);
      ctx.fillText('海', px, py);
    }
  };
}
