// 午后的小屋 v2：更大的房间；木地板有清漆反光，窗外树叶在光斑里摇；物体底下有接触阴影
import { T, group, rbox, sphere, cyl, torus, add, mat, canvasTex, geo, roundedBoxGeo, speckle, dotTexture, rand } from './kit.mjs?v=2.2.0';
import { TOYS, roomToy, RAINBOW } from './toys.mjs?v=2.2.0';

export const ROOM = { x0: -5.5, x1: 5.5, z0: -4.5, z1: 4.5, wallH: 4.5 };
const WIN = { x: -1.1, w: 3.1, y0: 1.0, y1: 3.45 };
export const SUN_DIR = new T.Vector3(2.0, -6.5, 8.2).normalize();

// 玩具摆放：x,z,朝向，小猫站哪
export const PLACES = {
  rope: { x: -4.55, z: -3.6, ry: .3, stand: [-3.45, -2.7] },
  velvet: { x: -2.9, z: -1.55, ry: .15, stand: [-2.85, -.55] },
  chalk: { x: -4.95, z: 1.15, ry: Math.PI / 2, stand: [-3.9, 1.2] },
  card: { x: -3.3, z: 3.2, ry: .25, stand: [-2.05, 3.05] },
  bubble: { x: -.2, z: 3.65, ry: -.15, stand: [-.15, 2.75] },
  ball: { x: 1.75, z: .9, ry: 0, stand: [.95, 1.25] },
  soap: { x: 3.5, z: 3.55, ry: -.3, stand: [2.5, 3.2] },
  sand: { x: 4.55, z: 1.35, ry: -.08, stand: [3.45, 1.45] },
  slime: { x: 4.75, z: -1.45, ry: 0, stand: [3.75, -1.0] },
};
export const BED = { x: -.15, z: -1.3 };
// 小猫走路要绕开的家具/玩具（x0,x1,z0,z1）
export const BLOCKS = [
  [1.35, 4.7, -4.5, -3.0],      // 沙发
  [1.75, 3.55, -2.35, -1.05],   // 茶几
  [4.4, 5.5, -4.5, -3.55],      // 落地灯 + 龟背竹
  [-5.5, -4.75, -2.6, -.4],     // 书架
  [-5.5, -3.9, -4.5, -2.85],    // 猫爬架
  [-3.55, -2.25, -2.0, -1.1],   // 绒布垫
  [-5.5, -4.45, .6, 1.75],      // 粉笔板
  [-4.1, -2.5, 2.8, 3.6],       // 纸板
  [-.7, .3, 3.2, 4.1],          // 快递箱
  [1.35, 2.15, .5, 1.3],        // 彩球
  [3.0, 3.95, 3.15, 3.95],      // 香皂
  [3.9, 5.2, .9, 1.8],          // 沙盘
  [4.3, 5.2, -1.9, -1.0],       // 软泥
  [2.6, 3.6, -.75, -.25],       // 食盆
];

// —— 贴图 ——
function floorTex() {
  const W = 2048, rows = 9, ph = W / rows;
  const planks = [];
  const map = canvasTex(W, W, (g, w, h) => {
    for (let r = 0; r < rows; r++) {
      let x = -((r * 517) % 700);
      while (x < w) {
        const len = 620 + ((r * 13 + Math.abs(x)) % 7) * 70, tone = Math.sin(r * 7.3 + x * .013);
        const hue = 27 + tone * 3, sat = 46 + tone * 6, l = 63 + tone * 5;
        const gr = g.createLinearGradient(x, 0, x + len, 0); gr.addColorStop(0, `hsl(${hue},${sat}%,${l - 2}%)`); gr.addColorStop(.5, `hsl(${hue + 1},${sat}%,${l + 2}%)`); gr.addColorStop(1, `hsl(${hue},${sat}%,${l - 1}%)`);
        g.fillStyle = gr; g.fillRect(x, r * ph, len, ph);
        // 木纹：一组弯弯的细线 + 偶尔一个木节
        for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(${120 + rand(-10, 10)},${72 + rand(-8, 8)},${34},${.05 + Math.random() * .08})`; g.lineWidth = .8 + Math.random() * 2.2; g.beginPath(); const y = r * ph + 8 + Math.random() * (ph - 16); g.moveTo(x, y); for (let s = 0; s <= 12; s++) g.lineTo(x + s * len / 12, y + Math.sin(s * .9 + k * 1.7) * (3 + k % 3)); g.stroke(); }
        if (Math.random() < .35) { const kx = x + rand(60, len - 60), ky = r * ph + rand(30, ph - 30); for (let q = 0; q < 6; q++) { g.strokeStyle = `rgba(110,62,28,${.25 - q * .03})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(kx, ky, 8 + q * 7, 4 + q * 3, 0, 0, 7); g.stroke(); } }
        planks.push([x, r * ph, len, ph]);
        g.fillStyle = 'rgba(85,48,22,.55)'; g.fillRect(x, r * ph, 3, ph);
        x += len;
      }
      g.fillStyle = 'rgba(85,48,22,.6)'; g.fillRect(0, r * ph, w, 3); g.fillStyle = 'rgba(255,235,200,.18)'; g.fillRect(0, r * ph + 3, w, 2);
    }
    speckle(g, w, h, 4000, ['#7b4a22', '#fff0d6'], .5, 1.4, .14);
  }, { repeat: [1.4, 1.4] });
  const bump = canvasTex(W, W, (g, w, h) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h); for (const [x, y, l, hh] of planks) { g.fillStyle = '#3a3a3a'; g.fillRect(x, y, 3, hh); } for (let r = 0; r < rows; r++) { g.fillStyle = '#3a3a3a'; g.fillRect(0, r * ph, w, 3); } for (let k = 0; k < 900; k++) { g.strokeStyle = `rgba(90,90,90,${Math.random() * .25})`; g.lineWidth = 1; const y = Math.random() * h, x = Math.random() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(40, 160), y + rand(-2, 2)); g.stroke(); } }, { repeat: [1.4, 1.4], srgb: false });
  return { map, bump };
}
function wallpaper() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#fbefe2'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(244,214,196,.45)'; g.fillRect(x, 0, 26, h); }
    for (let y = 16; y < h; y += 64) for (let x = 45; x < w; x += 64) {
      const yy = y + (x / 64 % 2) * 32; g.fillStyle = '#f2b9b4';
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 4.5, yy + Math.sin(k * 1.257) * 4.5, 3.6, 0, 7); g.fill(); }
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x, yy, 2.4, 0, 7); g.fill();
      g.strokeStyle = '#a9c9a0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, yy + 6); g.quadraticCurveTo(x + 5, yy + 14, x + 2, yy + 20); g.stroke();
    }
    speckle(g, w, h, 1400, ['#ffffff', '#c9ae94'], .4, 1.1, .16);
  }, { repeat: [5, 2.2] });
}
function wainscot(len) {
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#cfe2cf'; g.fillRect(0, 0, w, h);
    const n = Math.max(2, Math.round(len / 1.1)), pw = w / n;
    for (let i = 0; i < n; i++) { const x = i * pw + 14, y = 26, ww = pw - 28, hh = h - 52;
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, ww, 4); g.fillRect(x, y, 4, hh);
      g.fillStyle = 'rgba(70,110,80,.25)'; g.fillRect(x, y + hh - 4, ww, 4); g.fillRect(x + ww - 4, y, 4, hh);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 10, y + 10, ww - 20, hh - 20); }
    speckle(g, w, h, 900, ['#ffffff', '#8fb093'], .4, 1, .15);
  });
}
function weave(base, line, rep = [3, 3]) {
  return canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = line; g.globalAlpha = .18 + Math.random() * .1; g.fillRect(0, y, w, 1.5); } for (let x = 0; x < w; x += 4) { g.globalAlpha = .12; g.fillRect(x, 0, 1.5, h); } g.globalAlpha = 1; speckle(g, w, h, 1200, ['#ffffff', line], .4, 1, .2); }, { repeat: rep });
}
function woodTex(base = '#d9aa72') {
  return geo('roomWood' + base, () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(120,70,30,${.05 + Math.random() * .08})`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .02 + k) * 4); g.stroke(); } speckle(g, w, h, 600, ['#7b4a22', '#fff0d6'], .4, 1, .15); }));
}
function skyTex() {
  return canvasTex(1024, 640, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#86c0ea'); s.addColorStop(.5, '#cfe7f2'); s.addColorStop(.75, '#ffe5c2'); s.addColorStop(1, '#ffd3a4');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * .22, h * .22, 0, w * .22, h * .22, 300); sun.addColorStop(0, 'rgba(255,252,232,1)'); sun.addColorStop(.12, 'rgba(255,240,200,.85)'); sun.addColorStop(1, 'rgba(255,225,170,0)'); g.fillStyle = sun; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (const [cx, cy, s2] of [[620, 130, 1.1], [880, 90, .7], [330, 200, .6], [470, 60, .5]]) for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(cx + (k - 3) * 26 * s2, cy - Math.sin(k / 6 * Math.PI) * 20 * s2, (22 + Math.sin(k * 2) * 7) * s2, 0, 7); g.fill(); }
    for (let i = 0; i < 34; i++) { const x = i * 32 + Math.random() * 10, y = h * .74 + Math.sin(i * .9) * 16; g.fillStyle = i % 3 ? '#9cc98f' : '#86b97f'; g.beginPath(); g.arc(x, y, 34 + Math.random() * 16, 0, 7); g.fill(); }
    for (const [x, c] of [[260, '#e8a48c'], [640, '#d6907c'], [880, '#efb898']]) { g.fillStyle = '#f6ead8'; g.fillRect(x - 54, h * .72, 108, 100); g.fillStyle = c; g.beginPath(); g.moveTo(x - 70, h * .73); g.lineTo(x, h * .62); g.lineTo(x + 70, h * .73); g.fill(); g.fillStyle = '#9bc4d8'; g.fillRect(x - 20, h * .78, 17, 17); g.fillRect(x + 6, h * .78, 17, 17); }
    g.fillStyle = '#7fb27a'; g.fillRect(0, h * .88, w, h);
  });
}
function leafTex() {
  return geo('leafCluster', () => canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = rand(30, 226), y = rand(30, 226), a = rand(0, 6.28); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = Math.random() < .5 ? '#5f9a58' : '#77b06a'; g.beginPath(); g.ellipse(0, 0, 26, 11, 0, 0, 7); g.fill(); g.restore(); }
    g.strokeStyle = '#6b5236'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 240); g.quadraticCurveTo(110, 150, 250, 120); g.stroke();
  }));
}
// 物体底下的接触阴影
function contactTex() { return geo('contactTex', () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(60,30,10,.55)'); r.addColorStop(.55, 'rgba(60,30,10,.25)'); r.addColorStop(1, 'rgba(60,30,10,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); })); }
export function blob(parent, x, z, w, d, o = .7, ry = 0) {
  const m = new T.Mesh(geo('blobPlane', () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ map: contactTex(), transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, .004, z); m.scale.set(w, 1, d); m.rotation.y = ry; m.renderOrder = 2; parent.add(m); return m;
}

// 窗帘：亚麻布，带褶皱，风一吹会动
function curtain(parent, x, side) {
  const geoC = new T.PlaneGeometry(.8, 2.95, 20, 14);
  const base = geoC.attributes.position.array.slice();
  const m = new T.Mesh(geoC, new T.MeshPhysicalMaterial({ map: weave('#f6bcc8', '#c98a98', [2, 6]), side: T.DoubleSide, roughness: .95, sheen: .7, sheenColor: new T.Color('#fff3f6'), sheenRoughness: .5 }));
  m.position.set(x, WIN.y1 - 1.05, ROOM.z0 + .34); m.castShadow = true; m.receiveShadow = true; parent.add(m);
  const tie = torus(parent, x + side * .02, 1.85, ROOM.z0 + .36, .15, .032, '#ffd877', 16); tie.scale.set(1.3, .6, 1);
  return t => {
    const p = geoC.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], hang = (by + 1.475) / 2.95;
      const pinch = Math.exp(-((by + .35) ** 2) * 3) * .55;
      const folds = Math.sin(bx * 24 + side) * .065 * (1 - pinch);
      const breeze = Math.sin(t * .9 + by * 1.6 + bx * 3) * .05 * (1 - hang) * (1 - pinch * .6);
      p.setX(i, bx * (1 - pinch) - side * pinch * .17); p.setZ(i, folds + breeze + (1 - hang) * .04);
    }
    p.needsUpdate = true; geoC.computeVertexNormals();
  };
}
// 龟背竹叶子：带缺口的叶形
function monsteraLeaf() {
  return geo('monstera', () => {
    const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.35, .08, .42, .45, 0, .7); s.bezierCurveTo(-.42, .45, -.35, .08, 0, 0);
    for (const [x, y, r] of [[.17, .3, .05], [-.17, .32, .05], [.2, .48, .04], [-.19, .5, .04]]) { const hp = new T.Path(); hp.absellipse(x, y, r, r * .55, 0, Math.PI * 2, false, x > 0 ? .5 : -.5); s.holes.push(hp); }
    const g = new T.ShapeGeometry(s, 10); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -x * x * .9 + y * .1); } g.computeVertexNormals(); return g;
  });
}

export function makeRoom(scene) {
  const root = group(scene); const anim = [];
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0;
  // —— 地台 + 地板 ——
  rbox(root, 0, -.24, 0, W + .5, .48, D + .5, '#f1e3cc', .18, 6);
  rbox(root, 0, -.045, 0, W + .2, .06, D + .2, '#b98656', .03);
  const ft = floorTex();
  const floor = add(root, new T.PlaneGeometry(W, D), new T.MeshPhysicalMaterial({ map: ft.map, bumpMap: ft.bump, bumpScale: 1.2, roughness: .48, clearcoat: .35, clearcoatRoughness: .28, envMapIntensity: .7 }), 0, .001, 0);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false; floor.name = 'floor';
  // 墙角的暗部（假 AO）
  const aoFloor = canvasTex(512, 512, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h * .18); a.addColorStop(0, 'rgba(70,35,10,.38)'); a.addColorStop(1, 'rgba(70,35,10,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h * .18); const b = g.createLinearGradient(0, 0, w * .16, 0); b.addColorStop(0, 'rgba(70,35,10,.38)'); b.addColorStop(1, 'rgba(70,35,10,0)'); g.fillStyle = b; g.fillRect(0, 0, w * .16, h); });
  const ao = add(root, new T.PlaneGeometry(W, D), new T.MeshBasicMaterial({ map: aoFloor, transparent: true, depthWrite: false }), 0, .003, 0, false); ao.rotation.x = -Math.PI / 2; ao.renderOrder = 1;

  // —— 墙 ——
  const t = .28, zb = ROOM.z0 - t / 2, xl = ROOM.x0 - t / 2;
  const paper = new T.MeshStandardMaterial({ map: wallpaper(), roughness: .95 });
  const back = group(root);
  const seg = (x0, x1, y0, y1) => add(back, roundedBoxGeo(x1 - x0, y1 - y0, t, .02), paper, (x0 + x1) / 2, (y0 + y1) / 2, zb);
  seg(ROOM.x0 - t, WIN.x - WIN.w / 2, 0, ROOM.wallH); seg(WIN.x + WIN.w / 2, ROOM.x1, 0, ROOM.wallH);
  seg(WIN.x - WIN.w / 2, WIN.x + WIN.w / 2, 0, WIN.y0); seg(WIN.x - WIN.w / 2, WIN.x + WIN.w / 2, WIN.y1, ROOM.wallH);
  add(root, roundedBoxGeo(t, ROOM.wallH, D, .02), paper, xl, ROOM.wallH / 2, 0);
  // 墙裙（带面板阴影的贴图）+ 腰线 + 踢脚线 + 顶线
  const wsH = 1.15;
  const wsL = WIN.x - WIN.w / 2 - ROOM.x0, wsR = ROOM.x1 - WIN.x - WIN.w / 2;
  add(root, new T.PlaneGeometry(wsL, wsH), new T.MeshStandardMaterial({ map: wainscot(wsL), roughness: .8 }), ROOM.x0 + wsL / 2, wsH / 2, ROOM.z0 + .002, false);
  add(root, new T.PlaneGeometry(wsR, wsH), new T.MeshStandardMaterial({ map: wainscot(wsR), roughness: .8 }), ROOM.x1 - wsR / 2, wsH / 2, ROOM.z0 + .002, false);
  add(root, new T.PlaneGeometry(WIN.w, WIN.y0), new T.MeshStandardMaterial({ map: wainscot(WIN.w), roughness: .8 }), WIN.x, WIN.y0 / 2, ROOM.z0 + .002, false);
  const wl = add(root, new T.PlaneGeometry(D, wsH), new T.MeshStandardMaterial({ map: wainscot(D), roughness: .8 }), ROOM.x0 + .002, wsH / 2, 0, false); wl.rotation.y = Math.PI / 2;
  const trim = '#fff7ec';
  rbox(root, 0, wsH + .02, ROOM.z0 + .05, W, .07, .1, trim, .025); rbox(root, ROOM.x0 + .05, wsH + .02, 0, .1, .07, D, trim, .025);
  rbox(root, 0, .09, ROOM.z0 + .05, W, .18, .1, '#efe1cd', .025); rbox(root, ROOM.x0 + .05, .09, 0, .1, .18, D, '#efe1cd', .025);
  rbox(root, 0, ROOM.wallH - .08, ROOM.z0 + .06, W, .16, .12, trim, .04); rbox(root, ROOM.x0 + .06, ROOM.wallH - .08, 0, .12, .16, D, trim, .04);
  rbox(root, 0, ROOM.wallH + .04, zb, W + t, .08, t + .06, '#e8cfab', .03); rbox(root, xl, ROOM.wallH + .04, 0, t + .06, .08, D, '#e8cfab', .03);
  // 墙脚暗部
  const aoWall = canvasTex(64, 256, (g, w, h) => { const a = g.createLinearGradient(0, h, 0, h * .55); a.addColorStop(0, 'rgba(70,35,10,.35)'); a.addColorStop(1, 'rgba(70,35,10,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h); });
  for (const [x, z, ry, len] of [[0, ROOM.z0 + .11, 0, W], [ROOM.x0 + .11, 0, Math.PI / 2, D]]) { const m = add(root, new T.PlaneGeometry(len, .9), new T.MeshBasicMaterial({ map: aoWall, transparent: true, depthWrite: false }), x, .45, z, false); m.rotation.y = ry; }

  // —— 窗 ——
  add(root, new T.PlaneGeometry(4.8, 3.2), new T.MeshBasicMaterial({ map: skyTex() }), WIN.x + .4, 2.25, ROOM.z0 - .75, false).receiveShadow = false;
  const fr = '#fffaf2', zf = ROOM.z0 - .02;
  rbox(root, WIN.x, WIN.y0 - .03, zf + .14, WIN.w + .45, .1, .55, fr, .03);
  rbox(root, WIN.x, WIN.y1 + .05, zf, WIN.w + .2, .14, .18, fr, .03);
  for (const s of [-1, 1]) rbox(root, WIN.x + s * (WIN.w / 2 + .03), (WIN.y0 + WIN.y1) / 2, zf, .14, WIN.y1 - WIN.y0 + .12, .18, fr, .03);
  for (const k of [-1, 1]) rbox(root, WIN.x + k * WIN.w / 6, (WIN.y0 + WIN.y1) / 2, zf, .055, WIN.y1 - WIN.y0, .09, fr, .02);
  rbox(root, WIN.x, WIN.y0 + (WIN.y1 - WIN.y0) * .62, zf, WIN.w, .055, .09, fr, .02);
  const glass = add(root, new T.PlaneGeometry(WIN.w, WIN.y1 - WIN.y0), new T.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .08, roughness: .02, metalness: 0, envMapIntensity: 1.5 }), WIN.x, (WIN.y0 + WIN.y1) / 2, zf - .01, false);
  glass.castShadow = false;
  // 窗外的树枝：在光斑里投下会摇的树叶影子
  const leaves = [];
  for (let i = 0; i < 5; i++) {
    const lm = new T.Mesh(geo('leafPlane', () => new T.PlaneGeometry(1.8, 1.8)), new T.MeshStandardMaterial({ map: leafTex(), alphaTest: .5, side: T.DoubleSide }));
    const base = new T.Vector3(WIN.x + rand(-1.6, 1.2), rand(2.6, 3.8), ROOM.z0 - rand(1.3, 1.8)).addScaledVector(SUN_DIR, -rand(.4, 1.4));
    lm.position.copy(base); lm.rotation.set(rand(-1.2, -.6), rand(-.5, .5), rand(0, 6)); lm.castShadow = true; lm.receiveShadow = false; lm.visible = true;
    lm.material.colorWrite = false; lm.material.depthWrite = false; root.add(lm);   // 只投影子，自己不显示 leaves.push([lm, base.clone(), rand(0, 6)]);
  }
  anim.push(tt => leaves.forEach(([m, b, ph]) => { m.position.x = b.x + Math.sin(tt * .7 + ph) * .06; m.rotation.z += Math.sin(tt * 1.3 + ph) * .0008; }));
  // 窗台上的东西
  cyl(root, WIN.x - 1.05, WIN.y0 + .16, zf + .16, .12, .09, .22, '#f2a98f', 16);
  for (let i = 0; i < 6; i++) { const l = add(root, monsteraLeaf(), mat(i % 2 ? '#6fb06a' : '#86c27a', { side: T.DoubleSide }), WIN.x - 1.05 + Math.cos(i) * .05, WIN.y0 + .3, zf + .16 + Math.sin(i) * .05); l.scale.setScalar(.38); l.rotation.set(-.5 - (i % 3) * .2, i * 1.05, 0); }
  const jar = cyl(root, WIN.x + .95, WIN.y0 + .15, zf + .16, .11, .11, .22, '#ffffff'); jar.material = mat('#e9f6ff', { transparent: true, opacity: .45, roughness: .05 });
  sphere(root, WIN.x + .95, WIN.y0 + .14, zf + .16, .04, .034, .022, '#ff9f5a');
  rbox(root, WIN.x + .3, WIN.y0 + .06, zf + .2, .5, .05, .32, '#f7c7c7', .02); rbox(root, WIN.x + .3, WIN.y0 + .11, zf + .2, .44, .05, .3, '#a9d6e8', .02);
  const curA = curtain(root, WIN.x - WIN.w / 2 - .14, -1), curB = curtain(root, WIN.x + WIN.w / 2 + .14, 1);
  anim.push(tt => { curA(tt); curB(tt + 1.3); });
  cyl(root, WIN.x, WIN.y1 + .3, ROOM.z0 + .32, .03, .03, WIN.w + 1.7, '#d9b083', 10).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) sphere(root, WIN.x + s * (WIN.w / 2 + .86), WIN.y1 + .3, ROOM.z0 + .32, .055, .055, .055, '#d9b083');

  // —— 光柱 + 灰尘 + 光斑里的暖光 ——
  const beam = makeBeam(root); anim.push(beam.update);
  const patch = new T.PointLight('#ffcf8a', 2.2, 5.5, 1.6); patch.position.set(beam.center.x, .55, beam.center.z); root.add(patch);

  // —— 沙发 ——
  const sofa = group(root, 3.0, 0, -3.85);
  const fabric = new T.MeshPhysicalMaterial({ map: weave('#e7a8a4', '#b97470', [3, 2]), roughness: .95, sheen: .9, sheenColor: new T.Color('#ffe8e4'), sheenRoughness: .45 });
  add(sofa, roundedBoxGeo(3.0, .46, 1.2, .16, 6), fabric, 0, .38, 0);
  add(sofa, roundedBoxGeo(3.0, .9, .36, .16, 6), fabric, 0, .86, -.42);
  for (const s of [-1, 1]) add(sofa, roundedBoxGeo(.34, .7, 1.2, .16, 6), fabric, s * 1.37, .6, 0);
  const seatF = new T.MeshPhysicalMaterial({ map: weave('#f1bab5', '#c47f7a', [2, 2]), roughness: .95, sheen: .9, sheenColor: new T.Color('#fff0ec'), sheenRoughness: .4 });
  for (const s of [-1, 1]) add(sofa, roundedBoxGeo(1.2, .22, .92, .11, 6), seatF, s * .61, .7, .08);
  for (let i = 0; i < 5; i++) sphere(sofa, -1.0 + i * .5, 1.0, -.235, .03, .03, .015, '#c8807c');
  for (const [x, c, r] of [[-.85, '#bfe3cf', .3], [.78, '#ffe39b', -.25]]) { const p = add(sofa, roundedBoxGeo(.56, .5, .18, .09, 6), new T.MeshPhysicalMaterial({ map: weave(c, '#ffffff', [2, 2]), roughness: .95, sheen: .6 }), x, 1.0, -.2); p.rotation.set(-.2, r, r * .5); }
  for (const x of [-1.3, 1.3]) for (const z of [-.48, .48]) cyl(sofa, x, .07, z, .045, .03, .14, '#9b6a40', 8);
  const blanket = add(sofa, roundedBoxGeo(.75, .035, 1.15, .015), new T.MeshStandardMaterial({ map: weave('#fff3dc', '#e5cda5', [3, 3]), roughness: 1 }), 1.05, .82, .12); blanket.rotation.z = -.22;
  blob(root, 3.0, -3.8, 3.6, 1.7, .55);
  // 茶几 + 茶具 + 书
  const tbl = group(root, 2.65, 0, -1.7);
  add(tbl, roundedBoxGeo(1.7, .1, 1.1, .045), new T.MeshPhysicalMaterial({ map: woodTex('#dfb07a'), roughness: .5, clearcoat: .4 }), 0, .5, 0);
  for (const x of [-.7, .7]) for (const z of [-.42, .42]) cyl(tbl, x, .25, z, .04, .035, .5, '#b98552', 10);
  cyl(tbl, 0, .18, 0, .02, .02, 1.45, '#c99560', 6).rotation.z = Math.PI / 2;
  const teapot = sphere(tbl, -.25, .66, .05, .16, .14, .16, '#ffffff'); teapot.material = mat('#ffffff', { roughness: .25, physical: true, clearcoat: 1 });
  cyl(tbl, -.25, .8, .05, .05, .07, .04, '#ffffff'); const spout = cyl(tbl, -.07, .7, .05, .02, .035, .16, '#ffffff'); spout.rotation.z = -1;
  torus(tbl, -.43, .68, .05, .07, .015, '#ffffff', 12).rotation.y = Math.PI / 2;
  for (const [x, z] of [[.2, .2], [.38, -.12]]) { cyl(tbl, x, .6, z, .07, .055, .09, '#ffffff', 16); add(tbl, new T.CircleGeometry(.06, 16), mat('#c08048'), x, .644, z).rotation.x = -Math.PI / 2; cyl(tbl, x, .553, z, .1, .1, .012, '#f4b3bd', 16); }
  [['#a9d6e8', 0], ['#f7c7c7', .08], ['#ffe39b', .14]].forEach(([c, y], i) => { const b = rbox(tbl, .48, .58 + y * .6, .32, .42, .06, .3, c, .015); b.rotation.y = i * .2; });
  blob(root, 2.65, -1.7, 2.2, 1.6, .5);
  // 落地灯（右后角）
  const lamp = group(root, 4.95, 0, -2.55);
  cyl(lamp, 0, .04, 0, .26, .3, .08, '#c99a64', 24); cyl(lamp, 0, 1.15, 0, .025, .025, 2.2, '#c99a64', 8);
  const shade = cyl(lamp, 0, 2.3, 0, .26, .4, .42, '#fff2c8', 28); shade.material = new T.MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffd890', emissiveIntensity: .7, side: T.DoubleSide, transparent: true, opacity: .96 }); shade.castShadow = false;
  const lampL = new T.PointLight('#ffc77a', 3.2, 4.5, 1.8); lampL.position.set(0, 2.0, 0); lamp.add(lampL);
  blob(root, 4.95, -2.55, .9, .9, .5);
  // 龟背竹（右后角）
  const plant = group(root, 4.95, 0, -4.0);
  cyl(plant, 0, .28, 0, .32, .24, .56, '#f4f0e8', 24); cyl(plant, 0, .55, 0, .3, .3, .02, '#7a5233', 24);
  for (let i = 0; i < 9; i++) {
    const a = i * .72, h = 1.0 + (i % 3) * .4, r = .25 + h * .2;
    const stem = cyl(plant, Math.cos(a) * r * .45, .5 + h / 2, Math.sin(a) * r * .45, .016, .02, h, '#6aa46a', 6); stem.rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35);
    const lf = add(plant, monsteraLeaf(), mat(i % 2 ? '#5aa463' : '#73b96e', { side: T.DoubleSide, roughness: .6 }), Math.cos(a) * r, .45 + h, Math.sin(a) * r); lf.scale.setScalar(1.15); lf.rotation.set(-.9, -a + Math.PI / 2, 0);
  }
  blob(root, 4.95, -4.0, 1.1, 1.1, .6);
  // 书架（左墙）
  const shelf = group(root, -5.15, 0, -1.5);
  const wd = new T.MeshPhysicalMaterial({ map: woodTex('#e6c08e'), roughness: .6, clearcoat: .2 });
  add(shelf, roundedBoxGeo(.62, 2.5, 2.0, .04), wd, 0, 1.25, 0);
  for (let k = 0; k < 5; k++) {
    rbox(shelf, .07, .12 + k * .58, 0, .56, .04, 1.9, '#f6e2c8', .01);
    if (k === 4) break;
    let z = -.88;
    while (z < .85) { const bw = .07 + Math.random() * .07, bh = .32 + Math.random() * .16; if ((k === 1 && z > .2) || (k === 3 && z < -.3)) { z += .05; continue; } const b = rbox(shelf, .08, .14 + k * .58 + bh / 2, z + bw / 2, .38, bh, bw, RAINBOW[Math.floor(Math.random() * 6)], .015); if (Math.random() < .15) b.rotation.x = .16; z += bw + .012; }
  }
  // 书架上的小猫摆件和小盆栽
  sphere(shelf, .1, .82, .55, .1, .09, .13, '#fff3e4'); sphere(shelf, .1, .95, .65, .08, .075, .075, '#fff3e4'); for (const s of [-1, 1]) add(shelf, geo('earS', () => new T.ConeGeometry(.03, .06, 8)), mat('#fff3e4'), .1 + 0, 1.02, .65 + s * .045);
  cyl(shelf, .1, 2.1, -.55, .1, .08, .16, '#a9d6e8', 14); for (let i = 0; i < 4; i++) sphere(shelf, .1 + Math.cos(i * 1.6) * .05, 2.24, -.55 + Math.sin(i * 1.6) * .05, .06, .03, .05, '#7fbf7a');
  cyl(shelf, .1, 2.6, .3, .13, .1, .2, '#f7f1e6', 16);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i++) { const l = sphere(shelf, .3 + Math.sin(i) * .03, 2.62 - i * .15, .25 + k * .14 + Math.sin(i * 2) * .03, .065, .04, .05, i % 2 ? '#7fc07c' : '#9ad48a'); l.rotation.set(i, k, i * .5); }
  blob(root, -5.0, -1.5, 1.0, 2.4, .5);
  // 左墙上的猫咪跳台（三块悬空木板）
  for (const [y, z] of [[1.45, .0], [2.05, -.0 + .75], [2.65, 1.5]]) { rbox(root, ROOM.x0 + .3, y, z + 1.1, .55, .07, .75, '#dcae78', .03); rbox(root, ROOM.x0 + .32, y + .055, z + 1.1, .45, .05, .62, '#f6c6cf', .025); }
  // 墙上的画和挂钟
  const frame = (x, y, z, ry, w, h, paint) => { const f = group(root, x, y, z); f.rotation.y = ry; rbox(f, 0, 0, 0, w + .12, h + .12, .06, '#f1d6b0', .025); add(f, new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: canvasTex(256, Math.round(256 * h / w), paint), roughness: .9 }), 0, 0, .035); };
  frame(2.4, 2.75, ROOM.z0 + .04, 0, 1.0, .72, (g, w, h) => { g.fillStyle = '#fff3e2'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5a46c'; g.beginPath(); g.ellipse(w * .45, h * .62, 70, 46, 0, 0, 7); g.fill(); g.beginPath(); g.arc(w * .68, h * .45, 40, 0, 7); g.fill(); g.beginPath(); g.moveTo(w * .58, h * .3); g.lineTo(w * .62, h * .12); g.lineTo(w * .68, h * .27); g.moveTo(w * .7, h * .27); g.lineTo(w * .78, h * .12); g.lineTo(w * .8, h * .32); g.fill(); g.strokeStyle = '#f5a46c'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * .25, h * .62); g.quadraticCurveTo(w * .08, h * .5, w * .15, h * .3); g.stroke(); g.fillStyle = '#5a3b33'; g.beginPath(); g.arc(w * .64, h * .45, 4, 0, 7); g.arc(w * .74, h * .45, 4, 0, 7); g.fill(); });
  frame(3.75, 2.45, ROOM.z0 + .04, 0, .55, .68, (g, w, h) => { g.fillStyle = '#e4f2e2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d9e72'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h * .9); g.lineTo(w / 2, h * .2); g.stroke(); for (let i = 0; i < 5; i++) { g.fillStyle = '#8cc18a'; g.beginPath(); g.ellipse(w / 2 + (i % 2 ? 30 : -30), h * (.3 + i * .12), 34, 14, i % 2 ? .5 : -.5, 0, 7); g.fill(); } });
  frame(1.2, 2.3, ROOM.z0 + .04, 0, .5, .5, (g, w, h) => { g.fillStyle = '#e9f3fb'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb4c4'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 70px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♡', w / 2, h / 2 + 4); });
  frame(ROOM.x0 + .04, 3.1, 3.2, Math.PI / 2, .8, .56, (g, w, h) => { g.fillStyle = '#fde8ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3a7bd'; for (const [x, y] of [[.5, .58], [.32, .38], [.44, .25], [.58, .25], [.7, .38]]) { g.beginPath(); g.arc(w * x, h * y, x === .5 ? 40 : 18, 0, 7); g.fill(); } });
  const clock = group(root, ROOM.x0 + .05, 3.2, -3.4); clock.rotation.y = Math.PI / 2;
  cyl(clock, 0, 0, 0, .36, .36, .07, '#f3c58f', 32).rotation.x = Math.PI / 2;
  add(clock, new T.CircleGeometry(.3, 32), mat('#fffaf0'), 0, 0, .04);
  for (let i = 0; i < 12; i++) sphere(clock, Math.sin(i / 12 * 6.283) * .24, Math.cos(i / 12 * 6.283) * .24, .045, .017, .017, .005, '#8a6a55');
  const hand = (len, w) => { const h = group(clock, 0, 0, .05); rbox(h, 0, len / 2, 0, w, len, .01, '#5a4038', .004); return h; };
  const hh = hand(.14, .027), mh = hand(.22, .017);
  anim.push(() => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; mh.rotation.z = -m / 60 * 6.283; hh.rotation.z = -((d.getHours() % 12) + m / 60) / 12 * 6.283; });
  // 彩灯串
  const bulbs = [], wire = [];
  for (let i = 0; i < 21; i++) { const x = ROOM.x0 + .3 + i * .52, y = 4.05 - Math.sin(((i % 5) / 4) * Math.PI) * .25; wire.push(new T.Vector3(x, y + .06, ROOM.z0 + .2)); const b = sphere(root, x, y, ROOM.z0 + .2, .05, .068, .05, RAINBOW[i % 6]); b.material = new T.MeshStandardMaterial({ color: RAINBOW[i % 6], emissive: RAINBOW[i % 6], emissiveIntensity: .6 }); b.castShadow = false; bulbs.push(b); }
  root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire), 120, .008, 4), mat('#6e5a4a')));
  anim.push(tt => bulbs.forEach((b, i) => b.material.emissiveIntensity = .45 + .35 * Math.sin(tt * 1.4 + i * 1.1)));
  // 地毯（大圆毯，带绒感）
  const rugT = canvasTex(1024, 1024, (g, w) => { const cs = ['#f6c9cf', '#fff3e6', '#f9dab2', '#fff3e6', '#d9ead7', '#fff3e6', '#d8d2f2']; for (let i = 0; i < 14; i++) { g.fillStyle = cs[i % 7]; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - i * 34, 0, 7); g.fill(); } for (let k = 0; k < 60000; k++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * w / 2; g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(150,100,90,.07)'; g.fillRect(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 2, 2); } for (let k = 0; k < 64; k++) { const a = k / 64 * 6.283; g.fillStyle = '#f2b7bf'; g.beginPath(); g.arc(w / 2 + Math.cos(a) * (w / 2 - 14), w / 2 + Math.sin(a) * (w / 2 - 14), 11, 0, 7); g.fill(); } });
  const rug = add(root, new T.CircleGeometry(2.4, 64), new T.MeshPhysicalMaterial({ map: rugT, roughness: 1, sheen: 1, sheenColor: new T.Color('#fff4ee'), sheenRoughness: .6 }), .7, .015, .9);
  rug.rotation.x = -Math.PI / 2; rug.scale.y = .78; rug.castShadow = false;
  // 小地垫（窗下）
  const mat2 = add(root, new T.PlaneGeometry(2.2, 1.3), new T.MeshStandardMaterial({ map: weave('#fde7c8', '#e3b98a', [6, 4]), roughness: 1 }), BED.x, .012, BED.z - .1, false); mat2.rotation.x = -Math.PI / 2;
  // 猫窝（在光斑里）
  const bed = group(root, BED.x, 0, BED.z);
  const knit = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#f9e6c8'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 10) for (let y = 0; y < h; y += 10) { g.fillStyle = 'rgba(200,160,110,.35)'; g.beginPath(); g.ellipse(x + 5, y + 5, 3, 5, .5, 0, 7); g.fill(); } }, { repeat: [5, 1] });
  add(bed, geo('bedRing', () => new T.TorusGeometry(.66, .22, 18, 48)), new T.MeshPhysicalMaterial({ map: knit, roughness: 1, sheen: .8, sheenColor: new T.Color('#ffffff') }), 0, .21, 0).rotation.x = Math.PI / 2;
  add(bed, geo('bedBase', () => new T.CylinderGeometry(.7, .7, .12, 48)), mat('#f9e6c8', { roughness: 1 }), 0, .06, 0);
  add(bed, geo('bedPad', () => new T.CylinderGeometry(.55, .55, .07, 48)), new T.MeshPhysicalMaterial({ color: '#fbd4d4', roughness: 1, sheen: 1, sheenColor: new T.Color('#ffffff') }), 0, .15, 0);
  blob(root, BED.x, BED.z, 1.9, 1.9, .5);
  // 毛线球
  const yarnT = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#9ccbe8'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * 12, 0); g.lineTo(i * 12 + 40, h); g.stroke(); } g.strokeStyle = 'rgba(60,110,150,.3)'; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * 12 + 4, h); g.lineTo(i * 12 + 44, 0); g.stroke(); } });
  const yarn = sphere(root, -1.3, .16, .6, .16, .16, .16, '#9ccbe8'); yarn.material = new T.MeshStandardMaterial({ map: yarnT, roughness: 1 });
  root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-1.3, .05, .72), new T.Vector3(-1.0, .01, 1.0), new T.Vector3(-1.2, .01, 1.35), new T.Vector3(-.8, .01, 1.55)]), 24, .013, 5), mat('#9ccbe8')));
  blob(root, -1.3, .6, .45, .45, .6);
  // 食盆和水碗
  cyl(root, 2.85, .06, -.5, .22, .18, .12, '#ffb5a7', 24); cyl(root, 2.85, .12, -.5, .17, .17, .01, '#c98d5a', 24);
  cyl(root, 3.35, .06, -.5, .22, .18, .12, '#a9d8f5', 24); add(root, new T.CircleGeometry(.17, 24), mat('#d8f2ff', { roughness: .05, transparent: true, opacity: .85 }), 3.35, .11, -.5).rotation.x = -Math.PI / 2;
  blob(root, 3.1, -.5, 1.2, .6, .5);

  // —— 玩具 ——
  const toys = {};
  for (const t2 of TOYS) {
    const p = PLACES[t2.kind], g = roomToy(t2.kind); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; g.scale.setScalar(1.15); root.add(g);
    g.userData.kind = t2.kind; toys[t2.kind] = g;
    const bb = new T.Box3().setFromObject(g), sz = bb.getSize(new T.Vector3());
    blob(root, p.x, p.z, sz.x * 1.5 + .2, sz.z * 1.5 + .2, .55);
  }
  return { root, floor, toys, beam, update(dt, tt) { for (const f of anim) f(tt, dt); } };
}

// 从窗户照进来的光柱 + 灰尘
function makeBeam(root) {
  const corners = [[WIN.x - WIN.w / 2, WIN.y0], [WIN.x + WIN.w / 2, WIN.y0], [WIN.x + WIN.w / 2, WIN.y1], [WIN.x - WIN.w / 2, WIN.y1]].map(([x, y]) => new T.Vector3(x, y, ROOM.z0));
  const toFloor = v => v.clone().addScaledVector(SUN_DIR, -v.y / SUN_DIR.y);
  const pos = [], uv = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4], A = toFloor(a), B = toFloor(b);
    pos.push(...a.toArray(), ...b.toArray(), ...B.toArray(), ...a.toArray(), ...B.toArray(), ...A.toArray());
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const center = corners.map(toFloor).reduce((s, v) => s.add(v), new T.Vector3()).multiplyScalar(.25);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { uT: { value: 0 }, uA: { value: .13 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec2 vUv; varying vec3 vW; uniform float uT; uniform float uA; void main(){ float edge=sin(vUv.x*3.14159); float fall=mix(1.,.25,vUv.y); float flick=.85+.15*sin(uT*.7+vW.x*2.+vW.y); gl_FragColor=vec4(vec3(1.,.86,.6)*uA*edge*fall*flick,1.); }',
  });
  const mesh = new T.Mesh(g, m); mesh.renderOrder = 5; root.add(mesh);
  const N = 180, P = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push([Math.random(), Math.random(), Math.random(), rand(.2, 1)]);
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(P, 3));
  const pm = new T.PointsMaterial({ size: .055, map: dotTexture(64, .3), transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffe7b8', opacity: .9 });
  const pts = new T.Points(pg, pm); pts.frustumCulled = false; root.add(pts);
  const v = new T.Vector3();
  return {
    mesh, center, update(tt) {
      m.uniforms.uT.value = tt;
      for (let i = 0; i < N; i++) {
        const [a, b, c, s] = seeds[i];
        const u = (a + Math.sin(tt * .05 * s + i) * .04 + 1) % 1, h = (b + tt * .012 * s) % 1;
        const x = WIN.x - WIN.w / 2 + u * WIN.w + Math.sin(tt * .3 + i) * .05, y = WIN.y0 + h * (WIN.y1 - WIN.y0);
        v.set(x, y, ROOM.z0).addScaledVector(SUN_DIR, -y / SUN_DIR.y * (.08 + c * .85)); v.y += Math.sin(tt * .4 * s + i * 2) * .08;
        P[i * 3] = v.x; P[i * 3 + 1] = Math.max(.05, v.y); P[i * 3 + 2] = v.z;
      }
      pg.attributes.position.needsUpdate = true;
    },
  };
}

// 灯光：暖阳 + 天光 + 柔和补光
export function makeLights(scene) {
  const hemi = new T.HemisphereLight('#fff0dc', '#c49a74', .95); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffd296', 5.6);
  sun.position.copy(SUN_DIR).multiplyScalar(-16); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 });
  sun.shadow.bias = -.0005; sun.shadow.normalBias = .025; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const fill = new T.DirectionalLight('#eae4ff', .55); fill.position.set(7, 7, 10); scene.add(fill);
  return { hemi, sun, fill };
}
