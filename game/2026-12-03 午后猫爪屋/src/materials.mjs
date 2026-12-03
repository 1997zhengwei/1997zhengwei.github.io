// 九种 ASMR 材质（近景）。每种返回：surfaces（可点的网格）、cam（取景）、stroke/tap/hold、progress、reset …
import { T, add, group, geo, mat, canvasTex, rbox, sphere, cyl, torus, roundedBoxGeo, damp, clamp, rand, pick, speckle, dotTexture, lerp } from './kit.mjs?v=2.2.0';
import { RAINBOW } from './toys.mjs?v=2.2.0';

// —— 小工具 ——
class Grid {
  constructor(nx, ny) { this.nx = nx; this.ny = ny; this.c = new Float32Array(nx * ny); }
  mark(u, v, r, amt) {
    const { nx, ny } = this;
    for (let j = Math.max(0, Math.floor((v - r) * ny)); j <= Math.min(ny - 1, Math.floor((v + r) * ny)); j++)
      for (let i = Math.max(0, Math.floor((u - r) * nx)); i <= Math.min(nx - 1, Math.floor((u + r) * nx)); i++) {
        const cu = (i + .5) / nx, cv = (j + .5) / ny; if (Math.hypot(cu - u, cv - v) <= r + .5 / nx) this.c[j * nx + i] = Math.min(1, this.c[j * nx + i] + amt);
      }
  }
  frac(th = 1) { let n = 0; for (const x of this.c) if (x >= th) n++; return n / this.c.length; }
  reset() { this.c.fill(0); }
}
function painter(w, h, base, opt = {}) {
  const tex = canvasTex(w, h, base, opt); const c = tex.userData.ctx;
  return { tex, c, w, h, dirty: false, base, redraw() { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; base(c, w, h); c.restore(); this.dirty = true; }, flush() { if (this.dirty) { tex.needsUpdate = true; this.dirty = false; } } };
}
const px = (P, uv) => [uv.x * P.w, (1 - uv.y) * P.h];
// 可变形的高度网格（香皂、动力沙、软泥）
function heightPlane(w, d, nx, nz) {
  const g = new T.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, n = pos.count;
  const col = new Float32Array(n * 3); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const bx = new Float32Array(n), bz = new Float32Array(n);
  for (let i = 0; i < n; i++) { bx[i] = pos.getX(i); bz[i] = pos.getZ(i); }
  return { g, pos, col, n, bx, bz, nx: nx + 1, nz: nz + 1,
    near(x, z, r, fn) { const cx = Math.round((x / w + .5) * nx), cz = Math.round((z / d + .5) * nz), rx = Math.ceil(r / w * nx) + 1, rz = Math.ceil(r / d * nz) + 1;
      for (let j = Math.max(0, cz - rz); j <= Math.min(nz, cz + rz); j++) for (let i = Math.max(0, cx - rx); i <= Math.min(nx, cx + rx); i++) { const k = j * (nx + 1) + i, dd = Math.hypot(bx[k] - x, bz[k] - z); if (dd < r) fn(k, dd / r); } },
  };
}
const smooth = t => { t = clamp(t, 0, 1); return 1 - t * t * (3 - 2 * t); };   // 1 中心 → 0 边缘
const C = new T.Color();
const chip = (w, h, d, color, o = {}) => new T.Mesh(geo(`chip${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), new T.MeshStandardMaterial({ color, roughness: .9, ...o }));
const puff = (color = '#ffffff', o = .7) => { const m = new T.Mesh(geo('puffP', () => new T.PlaneGeometry(.2, .2)), new T.MeshBasicMaterial({ map: dotTexture(64, .35), color, transparent: true, opacity: o, depthWrite: false })); return m; };
function lookPuff(m, cam) { m.quaternion.copy(cam.quaternion); }
function toLocal(obj, p) { return obj.worldToLocal(p.clone()); }

// ============ 1 瓦楞纸板 ============
function card(ctx) {
  const { stage, spawn, sound } = ctx; const g = group(stage);
  const W = 3.6, D = 2.5, H = .42;
  const side = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#c9965c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8d5c2d'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); for (let x = 0; x <= w; x += 2) c.lineTo(x, 10 + k * 20 + Math.sin(x * .25) * 6); c.stroke(); } c.fillStyle = '#e0b47c'; c.fillRect(0, 0, w, 4); c.fillRect(0, h - 4, w, 4); }, { repeat: [5, 1] });
  add(g, roundedBoxGeo(W, H, D, .03), new T.MeshStandardMaterial({ map: side, roughness: .95 }), 0, H / 2, 0);
  const base = (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d8a86c'); gr.addColorStop(1, '#c99659'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(255,232,196,.16)'; c.fillRect(x, 0, 6, h); c.fillStyle = 'rgba(120,72,28,.08)'; c.fillRect(x + 9, 0, 3, h); }
    speckle(c, w, h, 2600, ['#7d4f24', '#fbe3bb'], .4, 1.3, .3);
    c.globalAlpha = .18; c.fillStyle = '#7a4a22'; const sx = w * .84, sy = h * .82; c.beginPath(); c.ellipse(sx, sy, 26, 22, 0, 0, 7); c.fill(); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(sx + (i - 1.5) * 18, sy - 32 - (i % 3 ? 6 : 0), 9, 0, 7); c.fill(); } c.globalAlpha = 1;
  };
  const bumpBase = (c, w, h) => { c.fillStyle = '#888'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { c.fillStyle = '#9a9a9a'; c.fillRect(x, 0, 6, h); } };
  const P = painter(1024, Math.round(1024 * D / W), base), B = painter(1024, Math.round(1024 * D / W), bumpBase, { srgb: false });
  const top = add(g, new T.PlaneGeometry(W - .04, D - .04), new T.MeshStandardMaterial({ map: P.tex, bumpMap: B.tex, bumpScale: 4, roughness: .95 }), 0, H + .002, 0, false);
  top.rotation.x = -Math.PI / 2;
  const grid = new Grid(16, 11); let acc = 0;
  const shredCols = ['#e9c896', '#cf9a5e', '#f6dcb4', '#b98249'];
  return {
    surfaces: [top], claws: true, threshold: .78, doneText: '抓得好过瘾', purrRate: 1.5,
    cam: { dir: [0, 1.3, 1], look: [0, .2, .1], pts: [[-W / 2, H, -D / 2], [W / 2, H, -D / 2], [-W / 2, 0, D / 2], [W / 2, 0, D / 2]] },
    stroke(a, b, speed) {
      const [x0, y0] = px(P, a.uv), [x1, y1] = px(P, b.uv); const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < .5) return;
      const nxp = -dy / L, nyp = dx / L;
      for (const k of [-1, 0, 1]) {
        const ox = nxp * 15 * k, oy = nyp * 15 * k;
        const ln = (c, col, wd, al, j = 0) => { c.strokeStyle = col; c.lineWidth = wd; c.globalAlpha = al; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0 + ox + rand(-j, j), y0 + oy + rand(-j, j)); c.lineTo(x1 + ox + rand(-j, j), y1 + oy + rand(-j, j)); c.stroke(); };
        ln(P.c, '#f4dab0', 9, .55, 1); ln(P.c, '#9a6331', 4.5, .85); ln(P.c, '#5f3818', 1.6, .9);
        ln(B.c, '#222', 6, .9); ln(B.c, '#bbb', 10, .15);
        // 撕开的纸毛
        for (let i = 0; i < 3; i++) { const t = Math.random(); const fx = lerp(x0, x1, t) + ox, fy = lerp(y0, y1, t) + oy, s = Math.random() < .5 ? -1 : 1; P.c.strokeStyle = '#fbe6c4'; P.c.lineWidth = 1; P.c.globalAlpha = .8; P.c.beginPath(); P.c.moveTo(fx + nxp * 3 * s, fy + nyp * 3 * s); P.c.lineTo(fx + nxp * (6 + Math.random() * 6) * s + rand(-3, 3), fy + nyp * (6 + Math.random() * 6) * s + rand(-3, 3)); P.c.stroke(); }
      }
      P.c.globalAlpha = 1; B.c.globalAlpha = 1; P.dirty = B.dirty = true;
      grid.mark(b.uv.x, b.uv.y, .045, .5);
      acc += a.point.distanceTo(b.point);
      while (acc > .07) { acc -= .07;
        const m = chip(rand(.05, .12), .006, rand(.02, .035), pick(shredCols)); m.rotation.y = rand(0, 6);
        spawn(m, b.point.clone().add(new T.Vector3(rand(-.1, .1), .03, rand(-.1, .1))), new T.Vector3(rand(-1.2, 1.2), rand(1.2, 2.6), rand(-.6, 1)), { floor: p => (Math.abs(p.x) < W / 2 && Math.abs(p.z) < D / 2 ? H + .004 : .004), life: 7, fade: 1.5 });
      }
    },
    update() { P.flush(); B.flush(); },
    progress: () => grid.frac(.99),
    finish() { for (let i = 0; i < 26; i++) { const m = chip(rand(.05, .12), .006, rand(.02, .04), pick(shredCols)); spawn(m, new T.Vector3(rand(-1.4, 1.4), H + .05, rand(-.9, .9)), new T.Vector3(rand(-1.5, 1.5), rand(2, 4), rand(-1, 1)), { floor: H + .004, life: 1.6, fade: .8 }); } sound.ev.fall(); },
    reset() { P.redraw(); B.redraw(); grid.reset(); },
  };
}

// ============ 2 粉笔板 ============
function chalk(ctx) {
  const { stage, spawn, sound, camera } = ctx; const g = group(stage);
  const W = 3.8, D = 2.7;
  rbox(g, 0, .09, 0, W, .18, D, '#d8a670', .06);
  const base = (c, w, h) => { const gr = c.createRadialGradient(w * .4, h * .4, 0, w * .5, h * .5, w * .7); gr.addColorStop(0, '#41695a'); gr.addColorStop(1, '#2f5243'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { c.globalAlpha = .05; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 80 + Math.random() * 120, 30 + Math.random() * 40, Math.random() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; speckle(c, w, h, 1500, ['#ffffff', '#1f3a2e'], .4, 1.2, .12); };
  const P = painter(1024, Math.round(1024 * (D - .3) / (W - .3)), base);
  const slate = add(g, new T.PlaneGeometry(W - .3, D - .3), new T.MeshStandardMaterial({ map: P.tex, roughness: .98 }), 0, .182, 0, false); slate.rotation.x = -Math.PI / 2;
  rbox(g, 0, .2, D / 2 - .05, W - .2, .05, .12, '#c9955e', .02);
  const cols = ['#fffaf0', '#ffc4d6', '#fff0a8', '#bfe6ff', '#c9f2d0', '#e3cbff'];
  cols.forEach((c, i) => { const s = cyl(g, -1.1 + i * .42, .245, D / 2 - .05, .04, .04, .3, c, 10); s.rotation.z = Math.PI / 2; s.rotation.y = rand(-.15, .15); });
  const grid = new Grid(16, 11); let colI = 0, color = cols[0], acc = 0;
  const grain = (x0, y0, x1, y1, wd) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 2.5));
    P.c.fillStyle = color;
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t); for (let k = 0; k < 9; k++) { P.c.globalAlpha = rand(.25, .75); const r = Math.random() * wd; const a = Math.random() * 6.28; P.c.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, rand(1, 2.6), rand(1, 2.6)); } }
    P.c.globalAlpha = 1; P.dirty = true;
  };
  const dust = (p, n = 2) => { for (let i = 0; i < n; i++) { const m = puff(color, .55); m.scale.setScalar(rand(.3, .7)); lookPuff(m, camera); spawn(m, p.clone().add(new T.Vector3(rand(-.08, .08), .04, rand(-.08, .08))), new T.Vector3(rand(-.2, .2), rand(.2, .5), rand(-.2, .2)), { g: .4, drag: 2, life: 1.4, fade: 1, spin: new T.Vector3(), floor: .19, shadow: false }); } };
  return {
    surfaces: [slate], threshold: .66, doneText: '画满啦', purrRate: 1.3, pawOffset: .1,
    cam: { dir: [0, 1.45, 1], look: [0, .1, .1], pts: [[-W / 2, .2, -D / 2], [W / 2, .2, -D / 2], [-W / 2, 0, D / 2], [W / 2, 0, D / 2]] },
    down() { colI = (colI + 1) % cols.length; color = cols[colI]; },
    stroke(a, b) { const [x0, y0] = px(P, a.uv), [x1, y1] = px(P, b.uv); grain(x0, y0, x1, y1, 9); grid.mark(b.uv.x, b.uv.y, .04, .45); acc += a.point.distanceTo(b.point); if (acc > .12) { acc = 0; dust(b.point, 1); } },
    tap(h) {
      // 一个粉笔爪印
      const [x, y] = px(P, h.uv), s = 1.15;
      const blob = (cx, cy, rx, ry) => { P.c.fillStyle = color; for (let k = 0; k < rx * ry * .9; k++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()); P.c.globalAlpha = rand(.35, .9); P.c.fillRect(cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry, 2, 2); } };
      blob(x, y + 8 * s, 22 * s, 18 * s); [[-24, -20], [-9, -32], [9, -32], [24, -20]].forEach(([dx, dy]) => blob(x + dx * s, y + dy * s, 8 * s, 9 * s));
      P.c.globalAlpha = 1; P.dirty = true; grid.mark(h.uv.x, h.uv.y, .06, 1); sound.ev.stamp(); dust(h.point, 6); ctx.purr(1.2, h.point); ctx.heart(h.point.clone().add(new T.Vector3(0, .4, 0)), '🐾');
    },
    update() { P.flush(); if (wipe > 0) { wipe--; P.c.globalAlpha = .18; P.base(P.c, P.w, P.h); P.c.globalAlpha = 1; P.dirty = true; } },
    progress: () => grid.frac(.99),
    reset() { wipe = 14; grid.reset(); },
  };
}
let wipe = 0;

// ============ 3 剑麻绳 ============
function rope(ctx) {
  const { stage, spawn, sound } = ctx; const g = group(stage);
  const R = .72, L = 3.7, Y = .95;
  for (const s of [-1, 1]) { const d = cyl(g, s * (L / 2 + .08), Y, 0, .95, .95, .16, '#e9cfa8', 40); d.rotation.z = Math.PI / 2; const f = rbox(g, s * (L / 2 + .08), .1, 0, .3, .2, 1.6, '#e2c094', .06); }
  rbox(g, 0, .06, 0, L + .6, .12, 1.7, '#f0dcc0', .05);
  const base = (c, w, h) => {
    c.fillStyle = '#d2ad74'; c.fillRect(0, 0, w, h);
    const band = 14;
    for (let y = 0; y < h; y += band) {
      for (let x = 0; x < w; x += 5) { c.strokeStyle = ['#e3c48e', '#c79f63', '#efd7a6', '#b88e55'][Math.floor(Math.random() * 4)]; c.lineWidth = 2.2; c.globalAlpha = .8; c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + 7, y + band - 1); c.stroke(); }
      c.globalAlpha = .5; c.fillStyle = '#8a6334'; c.fillRect(0, y, w, 1.5);
    }
    c.globalAlpha = 1; speckle(c, w, h, 1500, ['#fff3d6', '#7a5228'], .4, 1, .25);
  };
  const P = painter(1024, 1024, base);
  const post = add(g, geo('ropePost', () => new T.CylinderGeometry(R, R, L, 64, 1, true).rotateZ(Math.PI / 2)), new T.MeshStandardMaterial({ map: P.tex, roughness: 1 }), 0, Y, 0);
  // 3D 起毛：从表面翘起来的细纤维（细长小方条）
  const MAXF = 1600, fib = new T.InstancedMesh(geo('fiber', () => new T.BoxGeometry(.012, .14, .012).translate(0, .07, 0)), mat('#f7e4b8', { roughness: 1 }), MAXF);
  fib.count = 0; fib.castShadow = true; g.add(fib); fib.frustumCulled = false;
  const FM = new T.Matrix4(), FQ = new T.Quaternion(), FS = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  let fN = 0;
  const grid = new Grid(32, 12); let acc = 0;
  return {
    surfaces: [post], claws: true, threshold: .62, doneText: '毛茸茸的', purrRate: 1.5, pawOffset: .1,
    cam: { dir: [0, 1.0, 1], look: [0, .75, .25], pts: [[-L / 2 - .2, Y + R, 0], [L / 2 + .2, Y + R, 0], [-L / 2, 0, .9], [L / 2, 0, .9]] },
    stroke(a, b, speed) {
      if (Math.abs(a.uv.x - b.uv.x) > .5) return;
      const [x0, y0] = px(P, a.uv), [x1, y1] = px(P, b.uv);
      for (const k of [-1, 0, 1]) {
        const o = k * 12;
        P.c.strokeStyle = '#f3dcae'; P.c.globalAlpha = .7; P.c.lineWidth = 5; P.c.beginPath(); P.c.moveTo(x0 + o, y0); P.c.lineTo(x1 + o, y1); P.c.stroke();
        for (let i = 0; i < 7; i++) { const t = Math.random(), x = lerp(x0, x1, t) + o + rand(-6, 6), y = lerp(y0, y1, t) + rand(-6, 6), an = rand(0, 6.28), l = rand(8, 22); P.c.strokeStyle = Math.random() < .75 ? '#fbeccc' : '#b38448'; P.c.globalAlpha = .95; P.c.lineWidth = rand(1.4, 2.6); P.c.beginPath(); P.c.moveTo(x, y); P.c.quadraticCurveTo(x + Math.cos(an) * l * .5 + rand(-3, 3), y + Math.sin(an) * l * .5 + rand(-3, 3), x + Math.cos(an) * l, y + Math.sin(an) * l); P.c.stroke(); }
      }
      P.c.globalAlpha = 1; P.dirty = true;
      grid.mark(b.uv.x, b.uv.y, .05, .4);
      // 翘起的纤维
      const n = b.face.normal.clone().transformDirection(post.matrixWorld);
      const pL = toLocal(g, b.point);
      for (let i = 0; i < 3; i++) {
        const p0 = pL.clone().add(new T.Vector3(rand(-.1, .1), 0, rand(-.06, .06)));
        const out = new T.Vector3(0, p0.y - Y, p0.z).normalize();
        p0.copy(new T.Vector3(p0.x, Y, 0).addScaledVector(out, R - .01));
        const dir = out.clone().add(new T.Vector3(rand(-.7, .7), rand(-.3, .3), rand(-.7, .7))).normalize();
        FQ.setFromUnitVectors(UP, dir); FS.set(1, rand(.4, 1.2), 1); FM.compose(p0, FQ, FS);
        fib.setMatrixAt(fN % MAXF, FM); fN++;
      }
      fib.count = Math.min(fN, MAXF); fib.instanceMatrix.needsUpdate = true;
      acc += a.point.distanceTo(b.point);
      while (acc > .1) { acc -= .1; const m = chip(rand(.06, .14), .004, .006, pick(['#e8cd98', '#c9a067', '#f3e0b8'])); spawn(m, b.point.clone(), new T.Vector3(rand(-.6, .6), rand(.4, 1.2), rand(.2, .8)), { g: 3, drag: 1.5, floor: .125, life: 6 }); }
      if (Math.random() < speed * .02) sound.ev.snap();
    },
    update() { P.flush(); },
    progress: () => Math.min(1, grid.frac(.99) * 2),
    reset() { P.redraw(); grid.reset(); fN = 0; fib.count = 0; },
  };
}

// ============ 4 薄荷软泥 ============
const SLIME = [['#6fd8b8', '#c9fbe9', '#a996ee'], ['#b597f2', '#efe4ff', '#ff9fc4'], ['#ffad84', '#fff0e4', '#ffd85e'], ['#7fc4f2', '#e3f4ff', '#9ce8c3'], ['#ff94b4', '#fff0f4', '#ffcf80']];
let slimeI = 0;
function slime(ctx) {
  const { stage, sound, spawn } = ctx; const g = group(stage);
  const R = 1.55;
  const dish = add(g, geo('slimeDish', () => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new T.Vector2(.2 + Math.sin(t * Math.PI / 2) * 1.62 + t * .05, t * .38)); } pts.push(new T.Vector2(1.9, .4), new T.Vector2(1.86, .42)); return new T.LatheGeometry(pts, 64); }), mat('#fbe3e6', { roughness: .35, side: T.DoubleSide }), 0, 0, 0);
  torus(g, 0, .41, 0, 1.88, .045, '#f6c9cf', 64).rotation.x = Math.PI / 2;
  const hp = heightPlane(2 * R, 2 * R, 72, 72);
  const rest = new Float32Array(hp.n), d = new Float32Array(hp.n), v = new Float32Array(hp.n); const fixed = new Uint8Array(hp.n);
  for (let i = 0; i < hp.n; i++) { let x = hp.bx[i], z = hp.bz[i]; const r = Math.hypot(x, z); if (r >= R * .985) { fixed[i] = 1; } if (r > R) { x *= R / r; z *= R / r; hp.bx[i] = x; hp.bz[i] = z; } const rr = Math.min(1, Math.hypot(x, z) / R); rest[i] = .22 + .3 * Math.sqrt(Math.max(0, 1 - rr * rr)) * (1 - rr * .2); hp.pos.setX(i, x); hp.pos.setZ(i, z); }
  const swirl = () => canvasTex(512, 512, (c, w, h) => { const [a, b2, e] = SLIME[slimeI % SLIME.length]; c.fillStyle = a; c.fillRect(0, 0, w, h); c.globalAlpha = .55; for (let k = 0; k < 14; k++) { c.strokeStyle = k % 3 ? b2 : e; c.lineWidth = 10 + Math.random() * 26; c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let s = 0; s < 6; s++) { x += rand(-120, 120); y += rand(-120, 120); c.quadraticCurveTo(x + rand(-60, 60), y + rand(-60, 60), x, y); } c.stroke(); } c.globalAlpha = 1; });
  const m = new T.MeshPhysicalMaterial({ map: swirl(), roughness: .2, clearcoat: 1, clearcoatRoughness: .08, iridescence: .2, envMapIntensity: .8 });
  const mesh = add(g, hp.g, m, 0, 0, 0); hp.g.deleteAttribute('color');
  // 亮晶晶
  const GN = 260, gidx = Array.from({ length: GN }, () => Math.floor(Math.random() * hp.n)), gp = new Float32Array(GN * 3), gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(gp, 3));
  const glitter = new T.Points(gg, new T.PointsMaterial({ size: .045, map: dotTexture(32, .2), transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffffff' })); g.add(glitter); glitter.frustumCulled = false;
  const W1 = hp.nx; let energy = 0, last = null, holdT = 0;
  function apply() { for (let i = 0; i < hp.n; i++) hp.pos.setY(i, rest[i] + d[i]); hp.pos.needsUpdate = true; hp.g.computeVertexNormals(); for (let k = 0; k < GN; k++) { const i = gidx[k]; gp[k * 3] = hp.bx[i]; gp[k * 3 + 1] = rest[i] + d[i] + .006; gp[k * 3 + 2] = hp.bz[i]; } gg.attributes.position.needsUpdate = true; }
  apply(); hp.g.computeBoundingSphere(); hp.g.boundingSphere.radius += .4;
  const press = (p, dt, k = 1) => { hp.near(p.x, p.z, .62, (i, f) => { const want = -.2 * smooth(f / .7) + (f > .7 ? .06 * (1 - (f - .7) / .3) : 0); d[i] += (want - d[i]) * Math.min(1, 14 * dt * k); v[i] *= .6; }); };
  return {
    surfaces: [mesh], threshold: 1, doneText: '软软的', purrRate: 1.8, pawOffset: .08, alwaysCheck: false,
    cam: { dir: [0, 1.45, 1], look: [0, .25, .1], pts: [[-1.95, .4, 0], [1.95, .4, 0], [0, .4, -1.95], [0, 0, 1.95]] },
    down(h) { if (h) { last = h.point.clone(); sound.ev.squelch(); } holdT = 0; },
    hold(h, dt) { press(h.point, dt); last = h.point.clone(); holdT += dt; energy += dt * .03; },
    stroke(a, b, speed, dt) { press(b.point, dt, 1.4); last = b.point.clone(); energy += a.point.distanceTo(b.point) * .045; },
    up(h) { if (!last) return; hp.near(last.x, last.z, .75, (i, f) => { v[i] += 2.4 * smooth(f); }); sound.ev.squelch(); ctx.purr(.8, last); last = null; },
    tap(h) { hp.near(h.point.x, h.point.z, .5, (i, f) => { v[i] -= 2.6 * smooth(f); }); },
    update(dt, t) {
      // 弹簧 + 相邻顶点互相拉扯 → 会抖、会慢慢回平
      const sub = 2, h = dt / sub;
      for (let s = 0; s < sub; s++) {
        for (let i = 0; i < hp.n; i++) {
          const x = i % W1, z = (i / W1) | 0; if (fixed[i] || x === 0 || z === 0 || x === W1 - 1 || z === hp.nz - 1) { d[i] = 0; v[i] = 0; continue; }
          const lap = d[i - 1] + d[i + 1] + d[i - W1] + d[i + W1] - 4 * d[i];
          v[i] += (lap * 260 - d[i] * 10) * h; v[i] *= 1 - 3.2 * h;
        }
        for (let i = 0; i < hp.n; i++) d[i] += v[i] * h;
      }
      apply();
      glitter.material.opacity = .65 + .35 * Math.sin(t * 3);
    },
    progress: () => Math.min(1, energy),
    finish() { slimeI++; m.map = swirl(); m.needsUpdate = true; for (let i = 0; i < hp.n; i++) v[i] += .8 * Math.sin(hp.bx[i] * 3) * Math.cos(hp.bz[i] * 3); sound.ev.sparkle(); },
    finishTime: .3,
    reset() { energy = 0; },
  };
}

// ============ 5 彩壳球 ============
function ball(ctx) {
  const { stage, spawn, sound } = ctx; const g = group(stage);
  const R = 1.25, Y = 1.38;
  const ringM = mat('#f7d7e0', { roughness: .5 });
  add(g, geo('ballRing', () => new T.TorusGeometry(.78, .2, 18, 48)), ringM, 0, .2, 0).rotation.x = Math.PI / 2;
  rbox(g, 0, .03, 0, 2.4, .06, 2.4, '#fbeedd', .03);
  const pat = (c, w, h, col, k) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.55)';
    if (k % 3 === 0) for (let y = 30; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w; x += 64) { c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); }
    else if (k % 3 === 1) for (let x = 0; x < w; x += 48) { c.fillRect(x, 0, 14, h); }
    else for (let y = 20; y < h; y += 52) for (let x = 0; x < w; x += 52) { c.save(); c.translate(x + (y / 52 % 2) * 26, y); c.rotate(.3); c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; c.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); c.lineTo(Math.cos(a + .628) * 5, Math.sin(a + .628) * 5); } c.fill(); c.restore(); }
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.05)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  };
  let order = [], L = 0;
  const layerCol = i => i >= 6 ? '#ffd45a' : order[i];
  const coreDraw = (c, w, h) => { c.fillStyle = '#ffd45a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff3b0'; for (let i = 0; i < 40; i++) { c.save(); c.translate(Math.random() * w, 40 + Math.random() * (h - 80)); c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); c.lineTo(Math.cos(a + .628) * 6, Math.sin(a + .628) * 6); } c.fill(); c.restore(); } };
  const drawLayer = (c, w, h, i) => i >= 6 ? coreDraw(c, w, h) : pat(c, w, h, layerCol(i), i);
  const P = painter(1024, 512, (c, w, h) => drawLayer(c, w, h, L));
  const nextC = document.createElement('canvas'); nextC.width = 1024; nextC.height = 512; const nx = nextC.getContext('2d');
  const shuffle = () => { order = RAINBOW.slice().sort(() => Math.random() - .5); L = 0; drawLayer(nx, 1024, 512, 1); P.redraw(); };
  const m = new T.MeshPhysicalMaterial({ map: P.tex, roughness: .28, clearcoat: .9, clearcoatRoughness: .15, envMapIntensity: .9 });
  const ballM = add(g, geo('bigBall', () => new T.SphereGeometry(R, 64, 40)), m, 0, Y, 0);
  shuffle();
  // 只看得到半个球：撕开可见那一面的六成左右就整层剥落
  const LAYER_AT = .22, grid = new Grid(24, 12); let acc = 0, popT = 0, coreT = 0;
  const tmpAxis = new T.Vector3();
  function popLayer() {
    const col = layerCol(L);
    for (let i = 0; i < 22; i++) {
      const phi = rand(0, 6.28), th = rand(.3, 2.8);
      const sg = new T.SphereGeometry(R + .015, 5, 4, phi, rand(.35, .6), th, rand(.3, .5));
      sg.computeBoundingBox(); const cc = sg.boundingBox.getCenter(new T.Vector3()); sg.translate(-cc.x, -cc.y, -cc.z);
      const sh = new T.Mesh(sg, new T.MeshStandardMaterial({ color: col, roughness: .35, side: T.DoubleSide }));
      const dir = cc.clone().normalize();
      sh.quaternion.copy(ballM.quaternion);
      spawn(sh, new T.Vector3(0, Y, 0).add(cc.applyQuaternion(ballM.quaternion)), dir.applyQuaternion(ballM.quaternion).multiplyScalar(rand(1.6, 2.8)).add(new T.Vector3(0, 1.6, 0)), { floor: .06, life: 4, fade: 1, spin: new T.Vector3(rand(-3, 3), rand(-3, 3), rand(-3, 3)) });
    }
    L++; grid.reset();
    P.redraw(); drawLayer(nx, 1024, 512, L + 1);
    sound.ev.layer(); ctx.shake(.4); ctx.purr(4, new T.Vector3(0, Y + 1, 0)); ctx.heart(new T.Vector3(0, Y + 1.2, 0), L >= 6 ? '🌟' : '✨');
    if (L >= 6) { coreT = 2.2; sound.ev.sparkle(); }
  }
  return {
    surfaces: [ballM], claws: true, threshold: 1, doneText: '剥到金心啦', purrRate: 1.5, pawOffset: .1, finishTime: 1.2,
    cam: { dir: [0, .85, 1], look: [0, 1.15, .1], pts: [[-R - .2, Y, 0], [R + .2, Y, 0], [0, Y + R + .1, 0], [0, 0, 1.2], [-1.2, 0, 1.2], [1.2, 0, 1.2]] },
    stroke(a, b, speed) {
      if (L >= 6 || Math.abs(a.uv.x - b.uv.x) > .4) return;
      const [x0, y0] = px(P, a.uv), [x1, y1] = px(P, b.uv); const dx = x1 - x0, dy = y1 - y0, Ln = Math.hypot(dx, dy) || 1, nxp = -dy / Ln, nyp = dx / Ln;
      const wd = 20;
      const path = c => { c.beginPath(); const n = Math.max(2, Math.ceil(Ln / 6)); for (let i = 0; i <= n; i++) { const t = i / n, j = rand(.6, 1.2); c.lineTo(lerp(x0, x1, t) + nxp * wd * j, lerp(y0, y1, t) + nyp * wd * j); } for (let i = n; i >= 0; i--) { const t = i / n, j = rand(.6, 1.2); c.lineTo(lerp(x0, x1, t) - nxp * wd * j, lerp(y0, y1, t) - nyp * wd * j); } c.closePath(); };
      const c = P.c; c.save(); c.lineJoin = 'round'; path(c); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; c.stroke(); c.clip(); c.drawImage(nextC, 0, 0); c.restore(); P.dirty = true;
      grid.mark(b.uv.x, b.uv.y, .05, .55);
      // 球被抓得轻轻转
      tmpAxis.subVectors(b.point, a.point).cross(new T.Vector3(0, 1, 0)).normalize();
      if (tmpAxis.lengthSq() > .5) ballM.rotateOnWorldAxis(tmpAxis, -a.point.distanceTo(b.point) * .12);
      acc += a.point.distanceTo(b.point);
      while (acc > .09) { acc -= .09; const ch = chip(rand(.05, .1), .008, rand(.04, .07), layerCol(L), { roughness: .4 }); spawn(ch, b.point.clone(), b.point.clone().sub(new T.Vector3(0, Y, 0)).normalize().multiplyScalar(rand(.8, 1.6)).add(new T.Vector3(rand(-.4, .4), rand(.6, 1.4), 0)), { floor: .065, life: 5 }); if (Math.random() < .5) sound.ev.shard(); }
      if (grid.frac(.99) >= LAYER_AT && popT <= 0) { popT = .3; popLayer(); }
    },
    update(dt, t) { P.flush(); popT -= dt; if (!ctx.P_down) ballM.rotation.y += dt * .05; if (coreT > 0) { coreT -= dt; m.emissive.set('#ffcc33'); m.emissiveIntensity = .25 + .2 * Math.sin(t * 8); } else { m.emissiveIntensity = 0; } },
    progress: () => Math.min(1, (L + Math.min(1, grid.frac(.99) / LAYER_AT)) / 6),
    finish() { coreT = 1.2; },
    reset() { shuffle(); grid.reset(); coreT = 0; m.emissiveIntensity = 0; ballM.rotation.set(0, 0, 0); },
  };
}

// ============ 6 绒布垫 ============
const FABRIC = [['#d99ec1', '#f7d3e5', '#ae6d92'], ['#8fcfb7', '#cdf0e1', '#5e9f88'], ['#b7a3e3', '#e3d9fa', '#8370b9'], ['#f1c56d', '#fbe6b4', '#c3953f'], ['#8fc2e6', '#d3ebfa', '#5d93ba']];
let fabI = 0;
function velvet(ctx) {
  const { stage, sound } = ctx; const g = group(stage);
  const W = 3.6, D = 2.6, H = .5;
  let F = FABRIC[fabI % FABRIC.length];
  const cushM = new T.MeshPhysicalMaterial({ color: F[0], roughness: 1, sheen: 1, sheenColor: new T.Color(F[1]), sheenRoughness: .35 });
  add(g, roundedBoxGeo(W, H, D, .22, 6), cushM, 0, H / 2, 0);
  for (const s of [-1, 1]) { const pip = add(g, geo('pipe', () => new T.CylinderGeometry(.045, .045, W - .3, 12).rotateZ(Math.PI / 2)), mat('#fff3e4', { roughness: .8 }), 0, H - .04, s * (D / 2 - .03)); }
  for (const s of [-1, 1]) { const pip = add(g, geo('pipe2', () => new T.CylinderGeometry(.045, .045, D - .3, 12).rotateX(Math.PI / 2)), mat('#fff3e4', { roughness: .8 }), s * (W / 2 - .03), H - .04, 0); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const t2 = sphere(g, x * (W / 2 + .05), H * .5, z * (D / 2 + .05), .09, .12, .09, '#fff0c8'); }
  const base = (c, w, h) => { c.fillStyle = F[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { c.globalAlpha = .05; c.fillStyle = Math.random() < .5 ? F[1] : F[2]; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 60, 24, Math.random() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; speckle(c, w, h, 3000, [F[1], F[2]], .4, 1, .12); };
  const P = painter(1024, Math.round(1024 * (D - .4) / (W - .4)), base);
  const top = add(g, new T.PlaneGeometry(W - .4, D - .4), new T.MeshPhysicalMaterial({ map: P.tex, roughness: 1, sheen: 1, sheenColor: new T.Color(F[1]), sheenRoughness: .3 }), 0, H + .003, 0, false); top.rotation.x = -Math.PI / 2;
  const brush = document.createElement('canvas'); brush.width = brush.height = 96;
  const grid = new Grid(16, 11);
  const stampCol = col => { const b = brush.getContext('2d'); b.clearRect(0, 0, 96, 96); const r = b.createRadialGradient(48, 48, 0, 48, 48, 48); C.set(col); const rgb = `${C.r * 255 | 0},${C.g * 255 | 0},${C.b * 255 | 0}`; r.addColorStop(0, `rgba(${rgb},.55)`); r.addColorStop(.6, `rgba(${rgb},.3)`); r.addColorStop(1, `rgba(${rgb},0)`); b.fillStyle = r; b.fillRect(0, 0, 96, 96); };
  let curCol = null;
  return {
    surfaces: [top], threshold: .8, doneText: '顺顺的', purrRate: 2, pawOffset: .09,
    cam: { dir: [0, 1.4, 1], look: [0, .25, .1], pts: [[-W / 2, H, -D / 2], [W / 2, H, -D / 2], [-W / 2, 0, D / 2], [W / 2, 0, D / 2]] },
    stroke(a, b) {
      const [x0, y0] = px(P, a.uv), [x1, y1] = px(P, b.uv); const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < .3) return;
      const along = (dx * .95 + dy * .3) / L;          // 顺毛 → 浅，逆毛 → 深
      const col = along >= 0 ? F[1] : F[2];
      if (col !== curCol) { stampCol(col); curCol = col; }
      const n = Math.ceil(L / 5); for (let i = 0; i <= n; i++) { const t = i / n; P.c.drawImage(brush, lerp(x0, x1, t) - 48, lerp(y0, y1, t) - 48); }
      P.dirty = true; grid.mark(b.uv.x, b.uv.y, .06, .35);
    },
    update() { P.flush(); },
    progress: () => grid.frac(.99),
    finish() { sound.ev.sparkle(); },
    reset() { fabI++; F = FABRIC[fabI % FABRIC.length]; cushM.color.set(F[0]); cushM.sheenColor.set(F[1]); top.material.sheenColor.set(F[1]); P.redraw(); grid.reset(); curCol = null; },
  };
}

// ============ 7 彩虹香皂 ============
function soap(ctx) {
  const { stage, spawn, sound } = ctx; const g = group(stage);
  const W = 3.0, D = 2.0, H = 1.1, Y0 = .14;
  rbox(g, 0, .07, 0, W + .8, .14, D + .8, '#fdfaf6', .07);
  for (let i = 0; i < 9; i++) sphere(g, rand(-1.8, 1.8), .16, (Math.random() < .5 ? -1 : 1) * rand(1.1, 1.35), .05, .05, .05, '#ffffff').material = mat('#ffffff', { transparent: true, opacity: .6, roughness: .05 });
  const slabs = []; const sideM = c => mat(c, { roughness: .45, physical: true, clearcoat: .4, sheen: .2, side: T.DoubleSide });
  const BAND = .1, BASE = H - BAND * 5;
  // 侧面只做一圈“墙”（不封顶），刨下去的坑才看得见
  const hideM = new T.MeshBasicMaterial({ visible: false });
  for (let i = 0; i < 6; i++) { const y0 = i === 0 ? 0 : BASE + (i - 1) * BAND, hh = i === 0 ? BASE : BAND; const sm = sideM(RAINBOW[i]); const sl = add(g, new T.BoxGeometry(W, hh, D), [sm, sm, hideM, i === 0 ? sm : hideM, sm, sm], 0, Y0 + y0 + hh / 2, 0); slabs.push(sl); }
  const hp = heightPlane(W - .02, D - .02, 96, 64);
  const d = new Float32Array(hp.n);
  const colAt = depth => { const f = Math.min(5.999, -depth / BAND); const k = Math.floor(f), t = f - k; C.set(RAINBOW[5 - k]); if (t > .8 && k < 5) C.lerp(new T.Color(RAINBOW[4 - k]), (t - .8) / .2 * .5); return C; };
  const tops = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, clearcoat: .5, clearcoatRoughness: .3, sheen: .3 });
  const surf = add(g, hp.g, tops, 0, Y0 + H + .002, 0);
  function paint(k) { const c = colAt(d[k]); const n = 1 + Math.sin(hp.bx[k] * 40) * Math.cos(hp.bz[k] * 37) * .02; hp.col[k * 3] = c.r * n; hp.col[k * 3 + 1] = c.g * n; hp.col[k * 3 + 2] = c.b * n; }
  for (let i = 0; i < hp.n; i++) paint(i);
  hp.g.computeBoundingSphere(); hp.g.boundingSphere.radius += .6;
  let curl = null, curlLen = 0, curlCol = null, carved = 0; const DEEP = -.1;
  const ribbon = len => {
    // 卷起来的皂带：绕 x 轴卷，宽度沿 x；越长卷得越多圈、半径越小
    const N = 64, w = .3, pos = [], idx = [], turns = .4 + len * 1.6;
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * Math.PI * 2, r = .14 * (1 - t * .55); const y = r - Math.cos(a) * r, z = Math.sin(a) * r, x = t * .03; pos.push(x - w / 2, y, z, x + w / 2, y, z); if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); return gg;
  };
  function dropCurl() {
    if (!curl) return; const wp = curl.getWorldPosition(new T.Vector3()); g.remove(curl);
    const outv = new T.Vector3(wp.x, 0, wp.z); if (outv.lengthSq() < .01) outv.set(0, 0, 1); outv.normalize().multiplyScalar(rand(2.8, 3.6));
    curl.position.copy(wp); spawn(curl, wp, outv.add(new T.Vector3(0, rand(1.2, 2), 0)), { floor: p => (Math.abs(p.x) < W / 2 && Math.abs(p.z) < D / 2 ? Y0 + H + .02 : .16), life: 6, fade: 1.5, spin: new T.Vector3(rand(-2, 2), rand(-2, 2), rand(-2, 2)) });
    sound.ev.curl(); curl = null; curlLen = 0;
  }
  const grid = new Grid(16, 11);
  return {
    surfaces: [surf], claws: true, doneText: '刨出一座彩虹', purrRate: 1.6, pawOffset: .1,
    cam: { dir: [0, 1.25, 1], look: [0, .55, .2], pts: [[-W / 2 - .4, Y0 + H, -D / 2], [W / 2 + .4, Y0 + H, -D / 2], [-W / 2 - .4, 0, D / 2 + .4], [W / 2 + .4, 0, D / 2 + .4]] },
    stroke(a, b, speed) {
      const pa = toLocal(surf, a.point), pb = toLocal(surf, b.point), dist = pa.distanceTo(pb);
      let deep = 0;
      hp.near(pb.x, pb.z, .2, (k, f) => { const rim = Math.min(1, Math.max(0, (Math.min(W / 2 - Math.abs(hp.bx[k]), D / 2 - Math.abs(hp.bz[k])) - .05) / .14)); const s = smooth(f) * rim; if (s <= 0) return; const was = d[k]; d[k] = Math.max(-H + .02, d[k] - dist * .9 * s); if (was > DEEP && d[k] <= DEEP) carved++; hp.pos.setY(k, d[k]); paint(k); deep = Math.min(deep, d[k]); });
      hp.pos.needsUpdate = true; hp.g.attributes.color.needsUpdate = true; dirty = true;
      // 卷卷的皂屑
      if (!curl) { curlCol = colAt(deep - .05).clone(); curl = new T.Mesh(ribbon(.1), new T.MeshPhysicalMaterial({ color: curlCol, roughness: .4, side: T.DoubleSide, sheen: .3 })); curl.castShadow = true; g.add(curl); }
      curlLen += dist;
      curl.geometry.dispose(); curl.geometry = ribbon(.1 + curlLen * .9);
      curl.position.copy(pb).add(new T.Vector3(0, Y0 + H + .01, 0));
      const dir = pb.clone().sub(pa); curl.rotation.set(0, Math.atan2(dir.x, dir.z) + Math.PI, 0);
      if (curlLen > .9) dropCurl();
    },
    up() { dropCurl(); },
    update() { if (dirty) { hp.g.computeVertexNormals(); dirty = false; } },
    progress: () => carved / hp.n / .7,
    threshold: 1,
    reset() { carved = 0; d.fill(0); for (let i = 0; i < hp.n; i++) { hp.pos.setY(i, 0); paint(i); } hp.pos.needsUpdate = true; hp.g.attributes.color.needsUpdate = true; hp.g.computeVertexNormals(); grid.reset(); },
  };
}
let dirty = false;

// ============ 8 气泡膜 ============
function bubble(ctx) {
  const { stage, spawn, sound, camera } = ctx; const g = group(stage);
  const NX = 13, NZ = 9, SP = .28, R = .118, W = NX * SP + .15, D = NZ * SP + .15;
  rbox(g, 0, .02, 0, W + .5, .04, D + .5, '#8fc3d9', .02);
  const sheet = group(g); sheet.position.y = .04;
  const film = add(sheet, new T.PlaneGeometry(W, D), new T.MeshPhysicalMaterial({ color: '#e6f7ff', roughness: .15, transparent: true, opacity: .45, clearcoat: 1 }), 0, .012, 0, false); film.rotation.x = -Math.PI / 2;
  const edge = add(sheet, roundedBoxGeo(W + .04, .02, D + .04, .01), new T.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .3, roughness: .1 }), 0, .005, 0, false);
  const n = NX * NZ;
  const bm = new T.MeshPhysicalMaterial({ color: '#f2fdff', roughness: .03, transparent: true, opacity: .62, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.6, ior: 1.4, specularIntensity: 1 });
  const inst = new T.InstancedMesh(geo('bubbleDome', () => new T.SphereGeometry(R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), bm, n);
  inst.castShadow = true; sheet.add(inst);
  const popped = new Uint8Array(n), sq = new Float32Array(n), tilt = new Float32Array(n);
  const ctr = i => new T.Vector3(((i % NX) - (NX - 1) / 2) * SP, .015, (Math.floor(i / NX) - (NZ - 1) / 2) * SP);
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), E = new T.Euler();
  inst.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  function setM(i) { const p = ctr(i); if (popped[i]) { E.set(tilt[i], tilt[i] * 3, tilt[i] * 2); Q.setFromEuler(E); S.set(1.1, .16, 1.05); } else { Q.identity(); S.set(1 + sq[i] * .12, 1 - sq[i] * .3, 1 + sq[i] * .12); } M4.compose(p, Q, S); inst.setMatrixAt(i, M4); }
  for (let i = 0; i < n; i++) setM(i);
  // 一个看不见的平面用来接收点按
  const hitPlane = add(sheet, new T.PlaneGeometry(W, D), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, .1, 0, false); hitPlane.rotation.x = -Math.PI / 2;
  let combo = 0, comboT = 0, count = 0, slide = 0, press = null;
  function pop(i) {
    if (popped[i]) return; popped[i] = 1; tilt[i] = rand(-.3, .3); inst.instanceColor.setXYZ(i, .72, .8, .86); inst.instanceColor.needsUpdate = true; setM(i); inst.instanceMatrix.needsUpdate = true; count++;
    combo = comboT > 0 ? combo + 1 : 1; comboT = .35;
    sound.ev.pop(1 + Math.min(combo, 8) * .03);
    const wp = sheet.localToWorld(ctr(i).add(new T.Vector3(0, .06, 0)));
    const m = puff('#ffffff', .8); m.scale.setScalar(.6); lookPuff(m, camera); spawn(m, wp, new T.Vector3(0, .3, 0), { g: 0, life: .35, fade: .35, grow: 6, spin: new T.Vector3(), shadow: false });
    ctx.purr(.7, wp); if (combo > 0 && combo % 6 === 0) ctx.heart(wp.clone().add(new T.Vector3(0, .5, 0)), '×' + combo);
  }
  function popNear(pw, r = .17) { const p = sheet.worldToLocal(pw.clone()); for (let i = 0; i < n; i++) if (!popped[i]) { const c = ctr(i); if (Math.hypot(c.x - p.x, c.z - p.z) < r) pop(i); } }
  return {
    surfaces: [hitPlane], threshold: .92, doneText: '全捏完啦', purrRate: .6, pawOffset: .1, finishTime: 2.1,
    cam: { dir: [0, 1.55, 1], look: [0, 0, .1], pts: [[-W / 2, 0, -D / 2], [W / 2, 0, -D / 2], [-W / 2, 0, D / 2], [W / 2, 0, D / 2]] },
    down(h) { if (h) { press = h.point.clone(); popNear(h.point, .15); } },
    hold(h) { press = h.point.clone(); },
    stroke(a, b) { press = b.point.clone(); const steps = Math.ceil(a.point.distanceTo(b.point) / .06); for (let k = 1; k <= steps; k++) popNear(a.point.clone().lerp(b.point, k / steps)); },
    up() { press = null; },
    tap(h) { popNear(h.point, .2); },
    update(dt) {
      comboT -= dt;
      const p = press ? sheet.worldToLocal(press.clone()) : null; let ch = false;
      for (let i = 0; i < n; i++) { if (popped[i]) continue; const c = ctr(i); const want = p ? Math.max(0, 1 - Math.hypot(c.x - p.x, c.z - p.z) / .4) : 0; const v = damp(sq[i], want, 14, dt); if (Math.abs(v - sq[i]) > .001) { sq[i] = v; setM(i); ch = true; } }
      if (ch) inst.instanceMatrix.needsUpdate = true;
      if (slide > 0) { slide -= dt; sheet.position.x = slide > .75 ? -(1.5 - slide) * 12 : slide * 12; }
      else sheet.position.x = damp(sheet.position.x, 0, 10, dt);
    },
    progress: () => count / n,
    finish() { const left = []; for (let i = 0; i < n; i++) if (!popped[i]) left.push(i); left.forEach((i, k) => setTimeout(() => pop(i), 60 + k * 70)); setTimeout(() => { slide = 1.5; sound.ev.curl(); }, 600); },
    reset() { popped.fill(0); sq.fill(0); count = 0; for (let i = 0; i < n; i++) { inst.instanceColor.setXYZ(i, 1, 1, 1); setM(i); } inst.instanceColor.needsUpdate = true; inst.instanceMatrix.needsUpdate = true; sheet.position.x = slide > 0 ? 6 : 0; },
  };
}

// ============ 9 动力沙 ============
function sand(ctx) {
  const { stage, spawn, sound } = ctx; const g = group(stage);
  const W = 3.5, D = 2.5, wall = .2, Hh = .5;
  const wood = '#d9a76c';
  rbox(g, 0, .04, 0, W + wall * 2, .08, D + wall * 2, wood, .04);
  for (const s of [-1, 1]) { rbox(g, 0, Hh / 2, s * (D / 2 + wall / 2), W + wall * 2, Hh, wall, wood, .06); rbox(g, s * (W / 2 + wall / 2), Hh / 2, 0, wall, Hh, D, wood, .06); }
  const hp = heightPlane(W, D, 110, 80);
  const h0 = new Float32Array(hp.n), h = new Float32Array(hp.n), tgt = new Float32Array(hp.n);
  const LAYERS = ['#8fc6ea', '#a9e0c1', '#fff0a0', '#ffc8a8', '#f6b0c8'];
  const noiseAt = (x, z) => Math.sin(x * 23.1 + z * 7.3) * Math.cos(z * 19.7 - x * 3.1);
  const colAt = (k) => { const y = h[k]; const f = clamp((y - .06) / .34, 0, .999) * LAYERS.length; const i = Math.floor(f); C.set(LAYERS[i]); const n = 1 + noiseAt(hp.bx[k], hp.bz[k]) * .045 + (Math.random() - .5) * .03; return [C.r * n, C.g * n, C.b * n]; };
  function init() { for (let k = 0; k < hp.n; k++) { const x = hp.bx[k], z = hp.bz[k]; h0[k] = .3 + .07 * Math.sin(x * 1.7 + .4) * Math.cos(z * 2.1) + .05 * Math.exp(-((x + .8) ** 2 + (z - .2) ** 2) * 2) + .06 * Math.exp(-((x - .9) ** 2 + (z + .3) ** 2) * 1.6); } }
  init(); h.set(h0);
  const sm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const surf = add(g, hp.g, sm, 0, .08, 0);
  function paintAll() { for (let k = 0; k < hp.n; k++) { hp.pos.setY(k, h[k]); const c = colAt(k); hp.col.set(c, k * 3); } hp.pos.needsUpdate = true; hp.g.attributes.color.needsUpdate = true; hp.g.computeVertexNormals(); }
  paintAll(); hp.g.computeBoundingSphere(); hp.g.boundingSphere.radius += .5;
  let dirtyS = false, anim = 0, acc = 0;
  const touch = k => { hp.pos.setY(k, h[k]); const c = colAt(k); hp.col.set(c, k * 3); };
  const heightAt = p => { const l = toLocal(surf, p); let best = .3; hp.near(l.x, l.z, .06, k => { best = h[k]; }); return best + .08 + .015; };
  function dig(pl, dist, rr = .24) {
    let removed = 0;
    hp.near(pl.x, pl.z, rr, (k, f) => { const s = smooth(f); const dd = Math.min(h[k] - .03, dist * .9 * s); if (dd > 0) { h[k] -= dd; removed += dd; touch(k); } });
    // 挖出来的沙堆到旁边
    const ring = []; hp.near(pl.x, pl.z, rr * 1.75, (k, f) => { if (f > .58) ring.push([k, 1 - (f - .58) / .42]); });
    const tot = ring.reduce((a, [, w]) => a + w, 0) || 1;
    for (const [k, w] of ring) { h[k] = Math.min(.62, h[k] + removed * w / tot * .55); touch(k); }
    dirtyS = true; return removed;
  }
  const grid = new Grid(16, 11);
  return {
    surfaces: [surf], threshold: .74, doneText: '挖出一座小山', purrRate: 1.5, pawOffset: .1,
    cam: { dir: [0, 1.4, 1], look: [0, .2, .1], pts: [[-W / 2 - wall, Hh, -D / 2 - wall], [W / 2 + wall, Hh, -D / 2 - wall], [-W / 2 - wall, 0, D / 2 + wall], [W / 2 + wall, 0, D / 2 + wall]] },
    stroke(a, b, speed) {
      const pa = toLocal(surf, a.point), pb = toLocal(surf, b.point), dist = pa.distanceTo(pb);
      const k0 = (() => { let kk = -1; hp.near(pb.x, pb.z, .05, k => { kk = k; }); return kk; })();
      const col = k0 >= 0 ? new T.Color(...colAt(k0)) : new T.Color(LAYERS[3]);
      dig(pb, dist);
      grid.mark(b.uv.x, b.uv.y, .045, dist * 1.6);
      acc += dist;
      while (acc > .06) { acc -= .06; const r = rand(.018, .04); const m = new T.Mesh(geo('crumb', () => new T.IcosahedronGeometry(1, 0)), new T.MeshStandardMaterial({ color: col, roughness: 1, flatShading: true })); m.scale.setScalar(r); spawn(m, b.point.clone().add(new T.Vector3(0, .03, 0)), pb.clone().sub(pa).normalize().multiplyScalar(rand(.6, 1.4)).add(new T.Vector3(rand(-.5, .5), rand(.8, 1.6), rand(-.5, .5))), { floor: heightAt, life: 6, fade: 1.5 }); }
    },
    tap(hh) {
      // 爪印
      const p = toLocal(surf, hh.point);
      hp.near(p.x, p.z + .04, .14, (k, f) => { h[k] = Math.max(.03, h[k] - .06 * smooth(f)); touch(k); });
      [[-.13, -.13], [-.05, -.2], [.05, -.2], [.13, -.13]].forEach(([dx, dz]) => hp.near(p.x + dx, p.z + dz, .055, (k, f) => { h[k] = Math.max(.03, h[k] - .05 * smooth(f)); touch(k); }));
      dirtyS = true; sound.ev.fall(); ctx.purr(1, hh.point); ctx.heart(hh.point.clone().add(new T.Vector3(0, .4, 0)), '🐾');
      grid.mark(hh.uv.x, hh.uv.y, .05, .5);
    },
    update(dt) {
      if (anim > 0) { anim -= dt; const t = Math.min(1, dt * 4); for (let k = 0; k < hp.n; k++) { h[k] += (h0[k] - h[k]) * t; } paintAll(); }
      else if (dirtyS) { hp.pos.needsUpdate = true; hp.g.attributes.color.needsUpdate = true; hp.g.computeVertexNormals(); dirtyS = false; }
    },
    progress: () => grid.frac(.99),
    reset() { init(); anim = 1.2; grid.reset(); sound.ev.fall(); },
  };
}

export const MATERIALS = { card, chalk, rope, slime, ball, velvet, soap, bubble, sand };
