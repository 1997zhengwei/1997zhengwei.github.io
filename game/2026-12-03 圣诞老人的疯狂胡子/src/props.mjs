// 家具道具：4 个主题 × 6 种类型，按格子占地（1×1 / 2×1 / 1×2 / 2×2）自动适配。
// 每个 builder 在本地坐标里搭（长边沿 X，正面朝 +Z），外面统一旋转摆放。
import { T, add, rbox, sphere, cyl, torus, mat, geo, group, canvasTex, dyn } from './kit.mjs';
import { rng } from './rules.mjs';

const C = {
  woodL: '#cf9a62', woodM: '#a86c3e', woodD: '#6f4327', woodX: '#55321d',
  red: '#c8383d', redD: '#8e2430', green: '#2e7d58', greenD: '#1d5a40', cream: '#f4e7cd', white: '#f8f4ec',
  blue: '#3f6fb5', teal: '#3c9a96', yellow: '#efc04a', pink: '#e98aa0', kraft: '#c99b62', hay: '#e2bf62', iron: '#4a4a52',
};
const gold = () => mat('#e7b54c', { metalness: .75, roughness: .28 });
const glossy = c => mat(c, { roughness: .35 });
const toyColors = ['#d83f45', '#2f86d0', '#f0c03c', '#3aa56f', '#9a5bc8', '#ef7b3a'];

// 圆柱/圆锥的便捷版（不缓存的尺寸也能用）
const cone = (p, x, y, z, r, h, c, seg = 20) => add(p, geo(`cone${r},${h},${seg}`, () => new T.ConeGeometry(r, h, seg)), c, x, y, z);
const box = (p, x, y, z, w, h, d, c) => add(p, geo(`bx${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), c, x, y, z);

// ---------- 通用小件 ----------
function legs(g, w, d, h, c, r = .035, inset = .07) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), r, r * .8, h, c, 10);
}
function block(g, x, y, z, s, c, rot = 0) { const m = rbox(g, x, y + s / 2, z, s, s, s, glossy(c), s * .12, 2); m.rotation.y = rot; return m; }
function ball(g, x, y, z, r, c) { const m = sphere(g, x, y + r, z, r, r, r, glossy(c), 18); return m; }
function book(g, x, y, z, w, h, d, c, tilt = 0) { const m = rbox(g, x, y + h / 2, z, w, h, d, c, .01, 1); m.rotation.z = tilt; return m; }
function teddy(g, x, y, z, s = 1, c = '#b07a48') {
  const t = group(g, x, y, z); t.scale.setScalar(s);
  sphere(t, 0, .1, 0, .1, .11, .09, c); sphere(t, 0, .25, .01, .08, .08, .075, c);
  for (const sx of [-1, 1]) { sphere(t, sx * .06, .32, 0, .03, .03, .02, c); sphere(t, sx * .075, .04, .05, .035, .03, .04, c); }
  sphere(t, 0, .23, .07, .035, .028, .025, '#e8c9a0'); sphere(t, 0, .24, .095, .012, .01, .01, '#2b1a12');
  for (const sx of [-1, 1]) sphere(t, sx * .03, .28, .065, .011, .011, .01, '#2b1a12');
  return t;
}
function candle(g, x, y, z, glows) {
  cyl(g, x, y + .01, z, .05, .055, .02, gold(), 14); cyl(g, x, y + .08, z, .022, .022, .12, C.cream, 10);
  sphere(g, x, y + .16, z, .014, .026, .014, mat('#ffcf6a', { emissive: '#ffb23a', emissiveIntensity: 2.2 }), 10);
  glows.push({ x, y: y + .17, z, size: .5, color: '#ffbb55', flicker: true });
}
function lamp(g, x, y, z, glows) {
  cyl(g, x, y + .02, z, .07, .08, .04, C.woodD, 14); cyl(g, x, y + .14, z, .012, .012, .22, gold(), 8);
  add(g, geo('lampshade', () => new T.CylinderGeometry(.06, .11, .12, 18, 1, true)), mat('#f6dca2', { emissive: '#ffcf7a', emissiveIntensity: .9, side: T.DoubleSide }), x, y + .28, z);
  glows.push({ x, y: y + .26, z, size: .9, color: '#ffcc77' });
}
function cookiePlate(g, x, y, z) {
  cyl(g, x, y + .01, z, .13, .1, .02, C.white, 20);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; const c = cyl(g, x + Math.cos(a) * .055, y + .03 + (i % 2) * .008, z + Math.sin(a) * .055, .04, .04, .014, '#c98a4b', 14); c.rotation.x = .12 * (i % 3 - 1); }
}
function milk(g, x, y, z) { cyl(g, x, y + .07, z, .035, .03, .14, mat('#ffffff', { roughness: .2, transparent: true, opacity: .9 }), 14); cyl(g, x, y + .06, z, .03, .026, .11, '#fbfbf6', 12); }

// 拉丝木纹贴图（家具共用）
const woodTex = () => geo('woodTex', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d8a874'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 25},${20},${.08 + Math.random() * .12})`; g.lineWidth = .6 + Math.random() * 1.6; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 40 + i) * 2.5); g.stroke(); }
}, { repeat: [1, 1] }));
const woodMat = (tint) => geo('woodMat' + tint, () => new T.MeshStandardMaterial({ color: tint, map: woodTex(), roughness: .72 }));

// ================= 工坊 =================
function xmasTree(g, w, d, r, glows) {
  cyl(g, 0, .1, 0, .2, .16, .2, glossy(C.red), 20); torus(g, 0, .2, 0, .19, .025, gold(), 24).rotation.x = Math.PI / 2;
  cyl(g, 0, .27, 0, .05, .06, .14, C.woodD, 10);
  const greens = ['#24704c', '#2b8058', '#20633f'];
  const tiers = [[.46, .55, .5], [.37, .48, .82], [.27, .42, 1.1]];
  tiers.forEach(([rad, h, y], i) => {
    const m = cone(g, 0, y, 0, rad, h, mat(greens[i], { roughness: .9, flatShading: true }), 9); m.rotation.y = i * .35;
    // 彩球和小灯
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + i, yy = y - h * .32 + (k % 2) * .06, rr = rad * .72 * (1 - (yy - (y - h / 2)) / h * .5);
      const px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
      if (k % 2) { sphere(g, px, yy, pz, .038, .038, .038, mat(toyColors[(k + i) % 6], { roughness: .25, metalness: .3 }), 12); }
      else { sphere(g, px, yy, pz, .022, .022, .022, mat('#fff3b0', { emissive: '#ffd25a', emissiveIntensity: 2 }), 8); if (pz > -.05) glows.push({ x: px, y: yy, z: pz, size: .26, color: '#ffd36a', twinkle: Math.random() * 6 }); }
    }
  });
  // 金星
  const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, s = i % 2 ? .045 : .11; i ? star.lineTo(Math.cos(a) * s, Math.sin(a) * s) : star.moveTo(Math.cos(a) * s, Math.sin(a) * s); }
  const sm = add(g, geo('star3', () => new T.ExtrudeGeometry(star, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 })), mat('#ffd75e', { emissive: '#ffb21f', emissiveIntensity: 1.2, metalness: .4, roughness: .3 }), 0, 1.38, -.015);
  sm.userData.spin = true; dyn(sm);
  glows.push({ x: 0, y: 1.38, z: 0, size: 1.1, color: '#ffd45a' });
  return 1.45;
}

function toyShelf(g, w, d, r, glows, theme) {
  const H = .92, D = Math.min(.42, d), wm = woodMat('#b9794a');
  for (const sx of [-1, 1]) rbox(g, sx * (w / 2 - .03), H / 2, 0, .06, H, D, wm, .015, 1);
  rbox(g, 0, H / 2, -D / 2 + .02, w - .04, H, .04, mat('#7a4a2e'), .01, 1);
  for (const y of [.04, .34, .64, H - .02]) rbox(g, 0, y, 0, w - .02, .04, D, wm, .012, 1);
  rbox(g, 0, H + .015, 0, w + .04, .03, D + .04, mat('#8e5734'), .012, 1);
  // 三层放玩具
  const slots = Math.max(2, Math.round(w / .28));
  [.06, .36, .66].forEach((y, layer) => {
    for (let i = 0; i < slots; i++) {
      const x = -w / 2 + .1 + (i + .5) * (w - .2) / slots, k = Math.floor(r() * 5), c = toyColors[Math.floor(r() * 6)];
      if (theme === 'kitchen') { // 盘子罐子
        if (k < 2) { const p = cyl(g, x, y + .1, -.05, .09, .09, .015, C.white, 18); p.rotation.x = Math.PI / 2 - .25; }
        else if (k < 4) { cyl(g, x, y + .09, 0, .05, .05, .16, mat('#e9f1ee', { roughness: .15, transparent: true, opacity: .75 }), 14); cyl(g, x, y + .19, 0, .052, .052, .03, glossy(c), 14); }
        else cookiePlate(g, x, y + .01, 0);
      } else if (k === 0) block(g, x, y + .02, 0, .12, c, r());
      else if (k === 1) { block(g, x - .04, y + .02, 0, .09, c, .3); block(g, x + .05, y + .02, .02, .09, toyColors[(i + 2) % 6], -.2); block(g, x, y + .11, 0, .08, toyColors[(i + 4) % 6], .5); }
      else if (k === 2) ball(g, x, y + .02, 0, .07, c);
      else if (k === 3) teddy(g, x, y + .02, .02, .85, ['#b07a48', '#d6a36a', '#8a5a3a'][i % 3]);
      else for (let b = 0; b < 3; b++) book(g, x - .05 + b * .05, y + .02, 0, .04, .17 + (b % 2) * .03, .16, toyColors[(i + b) % 6], b === 2 ? -.18 : 0);
    }
  });
  return H;
}

function workbench(g, w, d, r, glows) {
  const top = .62, wm = woodMat('#c48a55');
  rbox(g, 0, top, 0, w, .08, d, wm, .02, 2); legs(g, w, d, top - .04, C.woodD, .04, .1);
  rbox(g, 0, .14, 0, w - .2, .04, d - .2, mat(C.woodM), .01, 1);
  // 工具和半成品玩具
  const vise = group(g, w / 2 - .14, top + .04, d / 2 - .14); rbox(vise, 0, .05, 0, .12, .1, .1, glossy(C.iron), .015, 2); cyl(vise, 0, .07, .09, .012, .012, .14, gold(), 8).rotation.x = Math.PI / 2;
  const ham = group(g, -w / 2 + .3, top + .06, .05); ham.rotation.y = .6; rbox(ham, 0, 0, 0, .28, .025, .03, C.woodL, .01, 1); rbox(ham, .14, 0, 0, .04, .05, .09, glossy(C.iron), .01, 1);
  const car = group(g, -.05, top + .04, -.05); car.rotation.y = -.4;
  rbox(car, 0, .06, 0, .22, .07, .12, glossy(toyColors[Math.floor(r() * 6)]), .025, 3); rbox(car, -.02, .12, 0, .11, .05, .1, glossy('#f7f3ea'), .02, 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = cyl(car, sx * .07, .03, sz * .065, .03, .03, .025, '#2a2a2a', 12); wh.rotation.x = Math.PI / 2; }
  if (w > 1.2) { teddy(g, w / 2 - .45, top + .04, -.1, .9); for (let i = 0; i < 4; i++) block(g, .3 + i * .1, top + .04, .18, .07, toyColors[i], i); }
  for (let i = 0; i < 5; i++) { const s = rbox(g, -w / 2 + .15 + r() * (w - .3), top + .045, -d / 2 + .1 + r() * .1, .1, .006, .02, C.woodL, .002, 1); s.rotation.y = r() * 3; }
  return top + .2;
}

function crates(g, w, d, r, glows, theme) {
  const cells = []; for (let i = 0; i < Math.round(w); i++) for (let j = 0; j < Math.round(d); j++) cells.push([-w / 2 + .5 + i, -d / 2 + .5 + j]);
  const wm = woodMat(theme === 'wrapping' ? '#d2a670' : '#c99560');
  cells.forEach(([x, z], k) => {
    const s = .74 + r() * .06, h = .52, cr = group(g, x, 0, z); cr.rotation.y = (r() - .5) * .25;
    if (theme === 'wrapping') { // 牛皮纸箱：胶带，没有蝴蝶结（不和礼物混）
      rbox(cr, 0, h / 2, 0, s, h, s, mat(C.kraft, { roughness: .9 }), .025, 2);
      box(cr, 0, h + .002, 0, s * 1.002, .004, .09, mat('#e9d7b0', { roughness: .5 }));
      box(cr, 0, h * .55, s / 2 + .002, .09, h * .9, .004, mat('#e9d7b0', { roughness: .5 }));
      rbox(cr, -s * .22, h * .62, s / 2 + .004, .18, .1, .004, C.white, .005, 1);
      if (r() < .55) { const c2 = group(cr, (r() - .5) * .1, h, (r() - .5) * .1); c2.rotation.y = r(); rbox(c2, 0, .17, 0, s * .62, .34, s * .62, mat('#b98a55', { roughness: .9 }), .02, 2); box(c2, 0, .342, 0, s * .63, .004, .07, mat('#e9d7b0')); }
      return;
    }
    rbox(cr, 0, h / 2, 0, s, h, s, wm, .02, 2);
    for (const y of [.08, h - .08]) for (const sz of [-1, 1]) rbox(cr, 0, y, sz * (s / 2 + .006), s + .01, .07, .02, mat(C.woodM), .008, 1);
    for (const sx of [-1, 1]) rbox(cr, sx * (s / 2 - .05), h / 2, s / 2 + .012, .07, h - .02, .02, mat(C.woodM), .008, 1);
    const diag = rbox(cr, 0, h / 2, s / 2 + .014, .06, h * 1.08, .016, mat(C.woodM), .006, 1); diag.rotation.z = .78;
    // 有的装着玩具/稻草露出来
    if (r() < .6) {
      add(cr, geo('straw', () => new T.SphereGeometry(.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat(C.hay, { roughness: 1, flatShading: true }), 0, h - .06, 0).scale.set(1, .35, 1);
      const k = Math.floor(r() * 3);
      if (k === 0) teddy(cr, .08, h - .04, .02, 1);
      else if (k === 1) { const b = ball(cr, -.1, h - .1, 0, .1, toyColors[Math.floor(r() * 6)]); }
      else if (theme === 'stable') { for (let i = 0; i < 4; i++) { const ca = cone(cr, -.12 + i * .08, h + .03, (i % 2) * .05, .025, .2, mat('#ef7a24'), 8); ca.rotation.z = Math.PI / 2 + (i - 1.5) * .3; } }
      else { block(cr, -.1, h - .06, .05, .12, toyColors[2], .4); block(cr, .1, h - .04, -.04, .1, toyColors[1], -.3); }
    } else rbox(cr, 0, h + .015, 0, s + .02, .03, s + .02, wm, .01, 1);
  });
  return .62;
}

function rockingHorse(g, w, d, r, glows) {
  const hz = group(g, w > 1.2 ? -.3 : 0, 0, 0); hz.rotation.y = .5;
  const rocker = geo('rocker', () => new T.TorusGeometry(.75, .025, 8, 28, .9));
  for (const sz of [-1, 1]) { const m = add(hz, rocker, mat('#c8383d', { roughness: .4 }), 0, .78, sz * .12); m.rotation.z = Math.PI * 1.5 - .45; }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(hz, sx * .17, .13, sz * .12, .018, .018, .16, C.cream, 8);
  sphere(hz, 0, .36, 0, .27, .13, .12, glossy('#f4ead8'));
  for (let i = 0; i < 5; i++) sphere(hz, -.05 + i * .02, .4 - i * .02, 0, .05, .05, .05, glossy(['#e04848', '#3a7fd0', '#f0c03c', '#3aa56f', '#e04848'][i]), 10);
  const neck = group(hz, .2, .45, 0); neck.rotation.z = -.5; sphere(neck, 0, .1, 0, .07, .15, .08, glossy('#f4ead8'));
  const head = group(hz, .3, .62, 0); sphere(head, .05, 0, 0, .13, .07, .07, glossy('#f4ead8')); sphere(head, -.02, .05, 0, .05, .06, .06, glossy('#f4ead8'));
  for (const sz of [-1, 1]) { sphere(head, .02, .06, sz * .055, .015, .015, .01, '#2a1a12'); cone(head, -.04, .13, sz * .03, .025, .07, glossy('#f4ead8'), 8); }
  for (let i = 0; i < 5; i++) sphere(hz, .16 - i * .035, .62 - i * .045, 0, .035, .045, .03, mat('#7a4a2a', { roughness: 1 }), 8);
  rbox(hz, 0, .5, 0, .16, .04, .2, glossy(C.red), .02, 2); sphere(hz, -.27, .38, 0, .06, .05, .03, mat('#7a4a2a', { roughness: 1 }), 8);
  if (w > 1.2) { const dr = group(g, .5, 0, .05); cyl(dr, 0, .16, 0, .17, .17, .3, glossy(C.blue), 22); for (const y of [.02, .3]) torus(dr, 0, y, 0, .17, .02, gold(), 22).rotation.x = Math.PI / 2; cyl(dr, 0, .31, 0, .165, .165, .01, C.cream, 22); }
  if (d > 1.2) for (let i = 0; i < 5; i++) block(g, (i % 3 - 1) * .16, Math.floor(i / 3) * .13, .55, .12, toyColors[i], i * .7);
  return .8;
}

function dresser(g, w, d, r, glows, theme) {
  const H = .72, D = Math.min(.5, d), body = theme === 'kitchen' ? mat('#e9e1cf') : woodMat('#b27245');
  rbox(g, 0, H / 2 + .04, 0, w, H, D, body, .03, 2);
  rbox(g, 0, H + .055, 0, w + .05, .04, D + .05, theme === 'kitchen' ? mat('#8f6a4b') : mat(C.woodD), .015, 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, sx * (w / 2 - .06), .02, sz * (D / 2 - .06), .03, .025, .05, C.woodX, 8);
  const cols = Math.max(1, Math.round(w / .55)), rows = 3;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = -w / 2 + (i + .5) * w / cols, y = .14 + j * .21;
    rbox(g, x, y + .04, D / 2 + .01, w / cols - .06, .17, .025, theme === 'kitchen' ? mat('#cfe3dc') : mat('#c4875a'), .015, 2);
    sphere(g, x, y + .05, D / 2 + .035, .022, .022, .018, gold(), 10);
  }
  // 台面摆件
  lamp(g, -w / 2 + .2, H + .07, 0, glows);
  if (w > 1.2) { candle(g, .1, H + .07, 0, glows); teddy(g, w / 2 - .25, H + .07, 0, 1, '#c8383d'); }
  else { const s = group(g, .15, H + .07, 0); cyl(s, 0, .1, 0, .04, .045, .2, glossy(C.blue), 12); sphere(s, 0, .24, 0, .045, .045, .045, '#f1c9a4', 12); cyl(s, 0, .31, 0, .045, .045, .08, glossy('#222'), 12); }
  return H + .12;
}

// ================= 厨房 =================
function diningTable(g, w, d, r, glows) {
  const top = .55;
  rbox(g, 0, top, 0, w - .06, .06, d - .06, woodMat('#c48a55'), .03, 2); legs(g, w - .06, d - .06, top - .03, C.woodD, .035, .12);
  // 格子桌布
  const cloth = geo('cloth', () => canvasTex(64, 64, (c, W) => { c.fillStyle = '#f6efe2'; c.fillRect(0, 0, W, W); c.fillStyle = 'rgba(200,56,61,.75)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * 8, 0, 8, W); c.fillRect(0, i * 8, W, 8); } }, { repeat: [3, 3] }));
  add(g, geo(`clothp${w},${d}`, () => new T.BoxGeometry(w * .72, .012, d * .7)), new T.MeshStandardMaterial({ map: cloth, roughness: .9 }), 0, top + .036, 0);
  cookiePlate(g, -.12, top + .04, 0); milk(g, .18, top + .04, .05);
  if (w > 1.2 || d > 1.2) { cookiePlate(g, .25, top + .04, -.2); candle(g, -.4 * (w > 1.2), top + .04, -.15 * (d > 1.2), glows); }
  return top + .2;
}
function counter(g, w, d, r, glows) {
  const H = .66, D = Math.min(.62, d);
  rbox(g, 0, H / 2, 0, w, H, D, mat('#e8dcc4'), .02, 2);
  rbox(g, 0, H + .025, 0, w + .04, .05, D + .04, mat('#d6cfc4', { roughness: .4 }), .015, 2);
  const doors = Math.max(1, Math.round(w / .45));
  for (let i = 0; i < doors; i++) { const x = -w / 2 + (i + .5) * w / doors; rbox(g, x, H / 2 - .02, D / 2 + .01, w / doors - .07, H - .16, .02, mat('#9cc9bd'), .02, 2); cyl(g, x + (i % 2 ? -1 : 1) * (w / doors / 2 - .1), H / 2, D / 2 + .03, .014, .014, .1, gold(), 8); }
  // 搅拌碗 + 擀面杖 + 饼干盘
  const bowl = add(g, geo('bowl', () => new T.SphereGeometry(.14, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), mat('#e05f5a', { side: T.DoubleSide, roughness: .4 }), -w / 2 + .25, H + .19, 0); bowl.rotation.x = Math.PI;
  sphere(g, -w / 2 + .25, H + .12, 0, .12, .03, .12, '#f3ddb0');
  const pin = cyl(g, .05, H + .08, .08, .03, .03, .3, C.woodL, 12); pin.rotation.z = Math.PI / 2; pin.rotation.y = .5;
  if (w > 1.2) { rbox(g, w / 2 - .35, H + .06, 0, .4, .015, .3, glossy('#9aa0a6'), .005, 1); for (let i = 0; i < 6; i++) cyl(g, w / 2 - .5 + (i % 3) * .12, H + .075, -.07 + Math.floor(i / 3) * .14, .045, .045, .015, '#c98a4b', 12); }
  return H + .2;
}
function flourSacks(g, w, d, r, glows) {
  const sack = geo('sackG', () => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new T.Vector2(.02 + Math.sin(t * Math.PI) * .2 + (1 - t) * .06, t * .5)); } return new T.LatheGeometry(pts, 20); });
  const n = Math.round(w) * Math.round(d) + 1;
  for (let i = 0; i < n; i++) {
    const x = (r() - .5) * (w - .5), z = (r() - .5) * (d - .5), s = group(g, x, 0, z); s.rotation.set((r() - .5) * .2, r() * 6, (r() - .5) * .2);
    add(s, sack, mat(i % 2 ? '#efe4cc' : '#e3d3b2', { roughness: 1 })); torus(s, 0, .44, 0, .05, .015, '#a97b4a', 12).rotation.x = Math.PI / 2;
    sphere(s, 0, .5, 0, .045, .05, .045, mat('#efe4cc', { roughness: 1 }), 10);
    rbox(s, 0, .24, .2, .16, .09, .01, '#4c79b8', .01, 1);
  }
  // 罐子
  cyl(g, w / 2 - .2, .12, d / 2 - .2, .08, .08, .24, mat('#dfeeea', { roughness: .1, transparent: true, opacity: .7 }), 16); cyl(g, w / 2 - .2, .26, d / 2 - .2, .085, .085, .04, glossy(C.red), 16);
  return .58;
}
function oven(g, w, d, r, glows) {
  const W2 = Math.min(w, 1.2), H = .74, D = Math.min(.62, d), o = group(g, 0, 0, 0);
  rbox(o, 0, H / 2, 0, W2, H, D, glossy('#b33a3a'), .05, 3);
  rbox(o, 0, H + .02, 0, W2 + .02, .04, D + .02, glossy('#2d2d33'), .01, 2);
  rbox(o, 0, H * .42, D / 2 + .01, W2 * .7, H * .5, .03, glossy('#2a2a30'), .03, 2);
  add(o, geo('ovenWin', () => new T.PlaneGeometry(1, 1)), mat('#ff9a3c', { emissive: '#ff7a1a', emissiveIntensity: 1.6 }), 0, H * .42, D / 2 + .03).scale.set(W2 * .5, H * .3, 1);
  glows.push({ x: 0, y: H * .42, z: D / 2 + .1, size: 1.2, color: '#ff8a3a', flicker: true });
  rbox(o, 0, H * .72, D / 2 + .03, W2 * .6, .025, .03, gold(), .01, 1);
  for (let i = 0; i < 4; i++) cyl(o, -W2 * .3 + i * W2 * .2, H * .86, D / 2 + .02, .03, .03, .03, C.cream, 12).rotation.x = Math.PI / 2;
  const pot = group(o, -.12, H + .04, 0); cyl(pot, 0, .1, 0, .13, .12, .2, glossy('#9aa0a6'), 20); cyl(pot, 0, .205, 0, .135, .135, .015, glossy('#7a8086'), 20);
  glows.push({ x: -.12, y: H + .4, z: 0, size: .6, color: '#ffffff', steam: true });
  if (w > 1.3) { counterSide(g, w, D, W2); }
  return H + .24;
}
function counterSide(g, w, D, W2) { const x = W2 / 2 + (w - W2) / 2; rbox(g, x, .33, 0, w - W2 - .04, .66, D, mat('#e8dcc4'), .02, 2); rbox(g, x, .685, 0, w - W2, .05, D + .04, mat('#d6cfc4', { roughness: .4 }), .015, 2); cookiePlate(g, x, .71, 0); }
function gingerbreadTable(g, w, d, r, glows) {
  const top = .5;
  rbox(g, 0, top, 0, w - .1, .06, d - .1, woodMat('#d39b66'), .03, 2); legs(g, w - .1, d - .1, top - .03, C.woodD, .03, .12);
  const h = group(g, 0, top + .03, 0); h.rotation.y = .35;
  rbox(h, 0, .12, 0, .34, .24, .26, mat('#b8743c', { roughness: .8 }), .02, 2);
  for (const s of [-1, 1]) { const roof = rbox(h, 0, .3, s * .08, .4, .02, .2, mat('#f7f1e6', { roughness: .6 }), .01, 1); roof.rotation.x = s * .62; }
  rbox(h, 0, .09, .135, .08, .14, .01, '#7a4220', .01, 1);
  for (let i = 0; i < 6; i++) sphere(h, -.14 + i * .056, .24, .135, .016, .016, .012, glossy(toyColors[i]), 8);
  for (const sx of [-1, 1]) rbox(h, sx * .1, .14, .135, .06, .06, .01, mat('#ffe08a', { emissive: '#ffb84a', emissiveIntensity: 1 }), .005, 1);
  glows.push({ x: 0, y: top + .2, z: .2, size: .6, color: '#ffc066' });
  if (w > 1.2) { milk(g, -.4, top + .03, .1); cookiePlate(g, .42, top + .03, 0); }
  return top + .45;
}

// ================= 包装间 =================
function ribbonRack(g, w, d, r, glows) {
  const H = .9, D = .32, wm = woodMat('#b47a4b');
  for (const sx of [-1, 1]) rbox(g, sx * (w / 2 - .05), H / 2, 0, .06, H, D, wm, .02, 1);
  rbox(g, 0, .03, 0, w, .05, D + .1, wm, .015, 1);
  [.28, .56, .84].forEach((y, row) => {
    const rod = cyl(g, 0, y, 0, .012, .012, w - .08, gold(), 8); rod.rotation.z = Math.PI / 2;
    const n = Math.floor((w - .2) / .13);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + .14 + i * .13, c = toyColors[(i + row * 2) % 6];
      const sp = cyl(g, x, y, 0, .075, .075, .09, glossy(c), 18); sp.rotation.z = Math.PI / 2;
      if ((i + row) % 3 === 0) { const t = rbox(g, x, y - .2, .075, .07, .3, .004, glossy(c), .002, 1); t.rotation.x = -.15; }
    }
  });
  return H + .05;
}
const wrapPaper = (i) => geo('wrapP' + i, () => canvasTex(64, 64, (c, W) => {
  const bg = ['#c8383d', '#2e7d58', '#2f5fa8', '#e7b54c'][i % 4]; c.fillStyle = bg; c.fillRect(0, 0, W, W);
  c.fillStyle = i % 4 === 3 ? '#c8383d' : '#fff4dc';
  if (i % 2) for (let k = 0; k < 6; k++) { c.save(); c.translate((k % 3) * 22 + 10, Math.floor(k / 3) * 32 + 14); c.rotate(.3); c.fillRect(-5, -1, 10, 2); c.fillRect(-1, -5, 2, 10); c.restore(); }
  else for (let k = 0; k < 8; k++) c.fillRect(k * 8, 0, 3, W);
}, { repeat: [2, 1] }));
function paperRoll(g, x, y, z, len, i, rotZ = Math.PI / 2, rotY = 0) {
  const m = add(g, geo(`roll${len}`, () => new T.CylinderGeometry(.06, .06, len, 18)), new T.MeshStandardMaterial({ map: wrapPaper(i), roughness: .55 }), x, y, z);
  m.rotation.z = rotZ; m.rotation.y = rotY; return m;
}
function wrapTable(g, w, d, r, glows) {
  const top = .58;
  rbox(g, 0, top, 0, w - .06, .06, d - .06, woodMat('#c9925c'), .025, 2); legs(g, w - .06, d - .06, top - .03, C.woodD, .035, .1);
  // 铺开的一张包装纸
  add(g, geo(`sheet${w}`, () => new T.BoxGeometry(Math.min(.7, w * .5), .006, .45)), new T.MeshStandardMaterial({ map: wrapPaper(1), roughness: .6 }), -.08, top + .035, .02).rotation.y = .2;
  paperRoll(g, w / 2 - .28, top + .09, -.12, .55, 0, Math.PI / 2, .1); paperRoll(g, w / 2 - .3, top + .21, -.1, .5, 2, Math.PI / 2, -.15);
  // 剪刀胶带
  const sc = group(g, -w / 2 + .25, top + .04, .12); sc.rotation.y = .7;
  for (const s of [-1, 1]) { rbox(sc, .06, .005, s * .012, .16, .006, .02, glossy('#cfd6da'), .003, 1).rotation.y = s * .15; torus(sc, -.05, .005, s * .03, .028, .008, glossy(C.red), 12).rotation.x = Math.PI / 2; }
  const tp = torus(g, .25 - w / 2 + .3, top + .06, -.15, .04, .018, mat('#e9d7b0', { roughness: .4 }), 14); tp.rotation.x = Math.PI / 2;
  return top + .3;
}
function paperBin(g, w, d, r, glows) {
  const n = Math.round(w) * Math.round(d);
  for (let k = 0; k < n; k++) {
    const x = n > 1 ? (k % Math.round(w) - (Math.round(w) - 1) / 2) : 0, z = n > 1 ? (Math.floor(k / Math.round(w)) - (Math.round(d) - 1) / 2) : 0;
    const b = group(g, x, 0, z);
    cyl(b, 0, .22, 0, .25, .22, .44, woodMat('#b07a4b'), 22); for (const y of [.08, .38]) torus(b, 0, y, 0, .24, .018, glossy(C.iron), 24).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + k, len = .7 + r() * .3; const m = paperRoll(b, Math.cos(a) * .11, .3 + len / 2 - .2, Math.sin(a) * .11, len, i + k, 0); m.rotation.x = Math.sin(a) * .18; m.rotation.z = -Math.cos(a) * .18; }
  }
  return .95;
}
function letterDesk(g, w, d, r, glows) {
  const top = .58;
  rbox(g, 0, top, 0, w - .06, .06, d - .06, woodMat('#a8693c'), .02, 2); legs(g, w - .06, d - .06, top - .03, C.woodX, .035, .1);
  for (let i = 0; i < 4; i++) { const st = group(g, -w / 2 + .25 + i * .18 * (w > 1.2 ? 1.8 : 1), top + .03, (i % 2) * .15 - .05); st.rotation.y = r() - .5; const n = 2 + Math.floor(r() * 5); for (let k = 0; k < n; k++) { const l = rbox(st, (r() - .5) * .02, .008 + k * .016, (r() - .5) * .02, .2, .012, .13, C.white, .004, 1); l.rotation.y = (r() - .5) * .3; } rbox(st, 0, .016 * n + .006, 0, .05, .004, .04, glossy(C.red), .002, 1); }
  candle(g, w / 2 - .2, top + .03, -.15, glows);
  // 邮袋
  const sack = group(g, w / 2 - .25, 0, d / 2 - .2); add(sack, geo('mailSack', () => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push(new T.Vector2(.03 + Math.sin(t * Math.PI) * .2, t * .42)); } return new T.LatheGeometry(p, 16); }), mat('#8a6a4a', { roughness: 1 }));
  for (let k = 0; k < 4; k++) { const l = rbox(sack, (k - 1.5) * .05, .43, 0, .11, .08, .01, C.white, .004, 1); l.rotation.set(.2, k * .5, (k - 1.5) * .2); }
  return top + .2;
}

// ================= 驯鹿棚 =================
function sleigh(g, w, d, r, glows) {
  const s = group(g, 0, 0, 0); const L = Math.max(w, d) - .1, B = Math.min(w, d) - .2;
  for (const sz of [-1, 1]) { const run = cyl(s, 0, .05, sz * B * .4, .025, .025, L * .9, gold(), 10); run.rotation.z = Math.PI / 2; const curl = add(s, geo('curl', () => new T.TorusGeometry(.12, .025, 8, 16, Math.PI)), gold(), L * .45, .17, sz * B * .4); curl.rotation.z = -Math.PI / 2; for (const x of [-.25, .25]) cyl(s, x * L, .14, sz * B * .4, .02, .02, .18, gold(), 8); }
  rbox(s, -.05, .38, 0, L * .78, .34, B * .95, glossy('#b8262e'), .08, 3);
  rbox(s, -L * .3, .62, 0, .14, .36, B * .95, glossy('#b8262e'), .06, 3);
  rbox(s, -.05, .56, 0, L * .7, .05, B * .9, mat('#6b1d24', { roughness: .9 }), .02, 2);
  torus(s, -.05, .56, 0, B * .45, .02, gold(), 24).scale.set(L * .8 / B, 1, 1);
  // 一袋礼物？不行，会和收集品混——装稻草
  add(s, geo('straw2', () => new T.SphereGeometry(.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), mat(C.hay, { roughness: 1, flatShading: true }), .1, .52, 0).scale.set(1.2, .4, .9);
  if (d > w) s.rotation.y = Math.PI / 2;
  return .85;
}
function hayBales(g, w, d, r, glows) {
  const cells = []; for (let i = 0; i < Math.round(w); i++) for (let j = 0; j < Math.round(d); j++) cells.push([-w / 2 + .5 + i, -d / 2 + .5 + j]);
  const hayT = geo('hayTex', () => canvasTex(128, 128, (c, W) => { c.fillStyle = '#e0bb5c'; c.fillRect(0, 0, W, W); for (let i = 0; i < 260; i++) { c.strokeStyle = ['#f3d77e', '#c99a3e', '#ebc86a'][i % 3]; c.lineWidth = 1 + Math.random(); c.beginPath(); const x = Math.random() * W, y = Math.random() * W; c.moveTo(x, y); c.lineTo(x + (Math.random() - .5) * 10, y + 10 + Math.random() * 14); c.stroke(); } }));
  const hm = geo('hayMat', () => new T.MeshStandardMaterial({ map: hayT, roughness: 1, bumpMap: hayT, bumpScale: 2 }));
  cells.forEach(([x, z], k) => {
    const b = group(g, x, 0, z); b.rotation.y = (r() - .5) * .3;
    rbox(b, 0, .2, 0, .8, .4, .5, hm, .07, 3);
    for (const sx of [-.2, .2]) torus(b, sx, .2, 0, .23, .01, '#8a5a2a', 16).scale.set(1, .92, 1.15);
    if (r() < .5) { const t = group(b, (r() - .5) * .15, .4, 0); t.rotation.y = .4; rbox(t, 0, .17, 0, .66, .34, .42, hm, .06, 3); }
  });
  return .75;
}
function trough(g, w, d, r, glows) {
  const L = w - .1, D = Math.min(.5, d - .1);
  rbox(g, 0, .3, 0, L, .26, D, woodMat('#9c6a40'), .03, 2); rbox(g, 0, .41, 0, L - .08, .05, D - .08, mat('#4a3020'), .02, 1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = rbox(g, sx * (L / 2 - .08), .1, sz * (D / 2 - .03), .06, .22, .06, C.woodD, .01, 1); l.rotation.z = sx * .15; }
  for (let i = 0; i < 7; i++) { const c = cone(g, -L / 2 + .15 + r() * (L - .3), .46, (r() - .5) * (D - .2), .03, .22, mat('#ef7a24'), 8); c.rotation.set(Math.PI / 2 + (r() - .5) * .4, 0, r() * 6); }
  for (let i = 0; i < 4; i++) sphere(g, -L / 2 + .2 + r() * (L - .4), .47, (r() - .5) * (D - .2), .05, .05, .05, glossy('#d23a3a'), 12);
  if (d > 1.2) { const bk = group(g, .1, 0, .55); cyl(bk, 0, .14, 0, .14, .11, .28, glossy('#8a9096'), 18); torus(bk, 0, .3, 0, .13, .01, glossy('#666'), 16).rotation.x = .3; }
  return .52;
}
function barrels(g, w, d, r, glows) {
  const n = Math.round(w) * Math.round(d) + (w > 1.2 && d > 1.2 ? 0 : 1);
  for (let k = 0; k < n; k++) {
    const x = n === 1 ? 0 : (r() - .5) * (w - .55), z = n === 1 ? 0 : (r() - .5) * (d - .55), b = group(g, x, 0, z);
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new T.Vector2(.21 + Math.sin(t * Math.PI) * .04, t * .56)); }
    add(b, geo('barrel', () => new T.LatheGeometry(pts, 20)), woodMat('#a86f42')); cyl(b, 0, .555, 0, .21, .21, .01, mat('#7a4c2c'), 20);
    for (const y of [.1, .46]) torus(b, 0, y, 0, .24, .014, glossy(C.iron), 22).rotation.x = Math.PI / 2;
    if (k === 0 && r() < .6) { const ln = group(b, 0, .56, 0); rbox(ln, 0, .1, 0, .11, .16, .11, glossy('#2d2d33'), .02, 2); add(ln, geo('lanternGlass', () => new T.BoxGeometry(.08, .11, .08)), mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.8 }), 0, .1, 0); glows.push({ x: x, y: .66, z: z, size: .9, color: '#ffbb55', flicker: true }); }
  }
  return .7;
}
function reindeer(g, w, d, r, glows) {
  const R = group(g, 0, 0, 0); R.rotation.y = d > w ? Math.PI / 2 : (r() < .5 ? 0 : Math.PI);
  const fur = mat('#9a6a45', { roughness: .95 }), light = mat('#e9d6b8', { roughness: 1 });
  // 稻草窝
  add(R, geo('nest', () => new T.CylinderGeometry(.48, .52, .08, 16)), mat(C.hay, { roughness: 1, flatShading: true }), 0, .04, 0).scale.set(1.1, 1, .8);
  sphere(R, 0, .26, 0, .36, .2, .22, fur, 22); sphere(R, .02, .2, .05, .28, .1, .16, light, 18);
  sphere(R, -.36, .3, 0, .07, .07, .06, light, 12); // 尾巴
  for (const sz of [-1, 1]) { const l = cyl(R, .12, .1, sz * .2, .04, .035, .3, fur, 10); l.rotation.z = Math.PI / 2; sphere(R, .28, .1, sz * .2, .04, .03, .04, '#3a2418', 8); }
  const head = group(R, .38, .32, 0); head.rotation.z = -.35;
  sphere(head, 0, 0, 0, .13, .11, .11, fur, 18); sphere(head, .12, -.03, 0, .08, .065, .07, light, 14);
  sphere(head, .19, -.02, 0, .03, .028, .03, glossy('#2a1a14'), 12);
  for (const sz of [-1, 1]) {
    const e = group(head, .06, .04, sz * .085); add(e, geo('closedEye', () => new T.TorusGeometry(.02, .005, 6, 10, Math.PI)), '#2a1a14').rotation.set(0, sz * .3, Math.PI);
    sphere(head, -.04, .08, sz * .1, .06, .02, .03, fur, 10).rotation.x = sz * .6;
    const ant = group(head, -.02, .1, sz * .06); ant.rotation.x = sz * -.35;
    const a1 = cyl(ant, 0, .1, 0, .012, .018, .22, '#d9bf94', 8); const a2 = cyl(ant, .05, .17, 0, .01, .012, .1, '#d9bf94', 8); a2.rotation.z = -.8; const a3 = cyl(ant, -.04, .14, 0, .01, .012, .08, '#d9bf94', 8); a3.rotation.z = .9;
  }
  // 红围巾
  torus(R, .27, .28, 0, .1, .03, glossy(C.red), 14).rotation.y = Math.PI / 2;
  glows.push({ x: .5, y: .7, z: 0, size: 0, zzz: true });
  return .62;
}
function toolRack(g, w, d, r, glows) {
  const s = group(g, 0, 0, 0); const L = w - .1;
  rbox(s, 0, .45, 0, L, .9, .08, woodMat('#8a5c3a'), .02, 1);
  for (const sx of [-1, 1]) rbox(s, sx * (L / 2 - .04), .45, .1, .06, .9, .2, mat(C.woodD), .01, 1);
  for (let i = 0; i < Math.max(2, Math.round(L / .3)); i++) {
    const x = -L / 2 + .2 + i * .3; if (x > L / 2 - .15) break;
    const k = i % 3;
    if (k === 0) { cyl(s, x, .5, .07, .015, .015, .7, C.woodL, 8); rbox(s, x, .13, .07, .16, .08, .02, glossy(C.iron), .01, 1); }
    else if (k === 1) { cyl(s, x, .5, .07, .015, .015, .7, C.woodL, 8); for (let t = 0; t < 4; t++) cyl(s, x - .045 + t * .03, .12, .07, .006, .006, .12, glossy(C.iron), 6); }
    else { const hs = add(s, geo('horseshoe', () => new T.TorusGeometry(.07, .015, 8, 16, Math.PI * 1.4)), glossy('#9aa0a6'), x, .6, .06); hs.rotation.z = -Math.PI * .2 - Math.PI / 2; }
  }
  const bk = group(g, L / 2 - .25, 0, .28); cyl(bk, 0, .14, 0, .14, .11, .28, glossy('#8a9096'), 18); sphere(bk, 0, .25, 0, .12, .04, .12, mat('#5b8fc2', { roughness: .1 }), 16);
  return .95;
}

// ---------- 主题映射 ----------
const BUILD = {
  workshop: [(g, w, d, r, gl) => w < 1.2 && d < 1.2 ? xmasTree(g, w, d, r, gl) : workbench(g, w, d, r, gl), toyShelf, workbench, crates, rockingHorse, dresser],
  kitchen: [(g, w, d, r, gl) => w < 1.2 && d < 1.2 ? xmasTree(g, w, d, r, gl) : diningTable(g, w, d, r, gl), toyShelf, counter, flourSacks, oven, gingerbreadTable],
  wrapping: [(g, w, d, r, gl) => w < 1.2 && d < 1.2 ? xmasTree(g, w, d, r, gl) : wrapTable(g, w, d, r, gl), ribbonRack, wrapTable, crates, paperBin, letterDesk],
  stable: [(g, w, d, r, gl) => w < 1.2 && d < 1.2 ? xmasTree(g, w, d, r, gl) : sleigh(g, w, d, r, gl), hayBales, trough, barrels, reindeer, toolRack],
};

// 软接触阴影
const blobTex = () => geo('blobTex', () => canvasTex(128, 128, (c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.6, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); }, { srgb: false }));
export function blob(parent, x, z, sx, sz, op = .55) {
  const bm = geo('blobMat' + op, () => { const m = new T.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: op, depthWrite: false, color: '#2a160c' }); m.userData.mergeable = true; return m; });
  const m = new T.Mesh(geo('blobPlane', () => new T.PlaneGeometry(1, 1)), bm);
  m.rotation.x = -Math.PI / 2; m.position.set(x, .006, z); m.scale.set(sx, sz, 1); m.renderOrder = -1; parent.add(m); return m;
}

// o: 关卡里的障碍 {x,y,w,h,type}；返回摆好的 group（世界坐标）
export function buildProp(o, theme, seed, glows) {
  const r = rng(seed * 7 + o.x * 131 + o.y * 977 + o.type);
  const outer = new T.Group(); outer.position.set(o.x + o.w / 2 - 4.5, 0, o.y + o.h / 2 - 5);
  const inner = new T.Group(); outer.add(inner);
  let w = o.w - .08, d = o.h - .08, rot = 0;
  // 竖长的（1×2）转 90°，正面朝房间中间
  const tall = o.h > o.w && o.type !== 3 && !(theme === 'stable' && (o.type === 1 || o.type === 4 || o.type === 0));
  if (tall) { [w, d] = [d, w]; rot = outer.position.x < 0 ? Math.PI / 2 : -Math.PI / 2; }
  inner.rotation.y = rot;
  const local = [];
  const h = BUILD[theme][o.type](inner, w, d, r, local, theme) || .8;
  inner.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  blob(outer, 0, 0, o.w * 1.15, o.h * 1.15, .5);
  // 本地光点转成世界坐标
  inner.updateMatrixWorld(true); outer.updateMatrixWorld(true);
  const v = new T.Vector3();
  for (const gl of local) { v.set(gl.x, gl.y, gl.z).applyEuler(new T.Euler(0, rot, 0)).add(outer.position); glows.push({ ...gl, x: v.x, y: v.y, z: v.z }); }
  outer.userData.height = h;
  outer.userData.spin = []; inner.traverse(m => { if (m.userData.spin) outer.userData.spin.push(m); });
  return outer;
}
