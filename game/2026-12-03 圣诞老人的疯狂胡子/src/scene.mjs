// 渲染器、灯光、环境反射、房间外壳（4 个主题）、相机取景、屏幕↔格子换算
import { T, add, rbox, sphere, cyl, torus, mat, geo, group, canvasTex, fitDistance, dotTexture, dyn, mergeInto, disposeTree } from './kit.mjs';
import { W, H } from './rules.mjs';
import { buildProp, blob } from './props.mjs';

export const gx = x => x - 4.5, gz = y => y - 5;            // 格子 → 世界
export const toWorld = (p, y = 0) => new T.Vector3(p.x - 4.5, y, p.y - 5);

const WALL_H = 2.35, WALL_T = .3;

const THEME = {
  workshop: { floor: 'planks', plank: ['#c8915a', '#d29d66', '#bd8650', '#cf9860', '#c38b55'], wall: '#b0453f', wallDeco: 'damask', wains: '#6b3a28', trim: '#f4e3c6', door: '#2f6b4f', feature: 'fireplace', hemi: ['#ffe2c2', '#5e3e2a'] },
  kitchen: { floor: 'checker', checker: ['#f1e6cf', '#7a9fc4'], wall: '#f0d08c', wallDeco: 'stripe', wains: '#9ccbbf', trim: '#fff6e4', door: '#c8383d', feature: 'stove', hemi: ['#fff0d8', '#6a5a48'] },
  wrapping: { floor: 'carpet', carpet: '#33497a', wall: '#2f6b55', wallDeco: 'stars', wains: '#7a4a2c', trim: '#f4e3c6', door: '#b8262e', feature: 'fireplace', hemi: ['#ffe6cc', '#3a3450'] },
  stable: { floor: 'boards', plank: ['#9b7550', '#a88058', '#8f6a46', '#a27a52'], wall: '#7b5436', wallDeco: 'planks', wains: '#5a3a24', trim: '#e8d2a8', door: '#8e2430', feature: 'hayloft', hemi: ['#ffe0b8', '#4a3524'] },
};

export function createWorld(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, .5, 120);

  // 环境反射：一个暖色小房间 + 几块亮板（给金属、铃铛、玻璃用）
  {
    const env = new T.Scene();
    const roomM = new T.MeshBasicMaterial({ color: '#4a3226', side: T.BackSide });
    env.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), roomM));
    const panel = (c, x, y, z, w, h, ry = 0, rx = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    panel('#fff1d8', 0, 5.9, 0, 10, 6, 0, Math.PI / 2); panel('#ffb070', -9.9, 1, 2, 5, 4, Math.PI / 2); panel('#9db4ff', 9.9, 2, -2, 4, 3, -Math.PI / 2); panel('#ffe2b0', 0, 2, 9.9, 8, 3, Math.PI);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .04).texture; scene.environmentIntensity = .55; pm.dispose();
  }

  const hemi = new T.HemisphereLight('#ffe2c2', '#5e3e2a', 1.25); scene.add(hemi);
  const key = new T.DirectionalLight('#ffe7c8', 2.3); key.position.set(-5.5, 13, 7.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 2, far: 35 });
  key.shadow.bias = -.0004; key.shadow.normalBias = .025; key.shadow.radius = 3;
  scene.add(key); scene.add(key.target); key.target.position.set(0, 0, .8);
  const fill = new T.DirectionalLight('#b8c6ff', .45); fill.position.set(7, 6, 3); scene.add(fill);
  const front = new T.DirectionalLight('#ffd9b0', .35); front.position.set(0, 4, 14); scene.add(front);

  const root = new T.Group(); scene.add(root);
  let room = null, glows = [], flickers = [], spins = [], props = [], doorRig = null, outsideSnow = null, theme = null;

  // ---------- 贴图 ----------
  function floorTex(th) {
    const t = THEME[th], px = 112;
    return canvasTex(W * px, H * px, (g, w, h) => {
      if (t.floor === 'planks' || t.floor === 'boards') {
        const rowH = t.floor === 'boards' ? px * .5 : px * .5;
        for (let y = 0, row = 0; y < h; y += rowH, row++) {
          let x = -(row % 2) * px * .5 - (row % 3) * px * .25;
          while (x < w) {
            const len = px * (t.floor === 'boards' ? 2.5 + ((row * 5 + Math.round(x / px)) & 1) : 1.5 + ((row * 7 + Math.round(x / px)) & 1) * .75);
            g.fillStyle = t.plank[Math.abs(row * 3 + Math.round(x / px)) % t.plank.length]; g.fillRect(x, y, len, rowH);
            // 木纹
            for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(80,45,20,${.06 + Math.random() * .08})`; g.lineWidth = .8 + Math.random(); g.beginPath(); const yy = y + 4 + Math.random() * (rowH - 8); g.moveTo(x + 3, yy); g.bezierCurveTo(x + len * .3, yy + (Math.random() - .5) * 6, x + len * .7, yy + (Math.random() - .5) * 6, x + len - 3, yy); g.stroke(); }
            g.fillStyle = 'rgba(255,240,210,.10)'; g.fillRect(x, y, len, 2);
            g.fillStyle = 'rgba(50,25,10,.45)'; g.fillRect(x, y + rowH - 2, len, 2); g.fillRect(x + len - 2, y, 2, rowH);
            if (t.floor === 'boards') { g.fillStyle = 'rgba(40,25,15,.6)'; for (const e of [x + 10, x + len - 12]) { g.beginPath(); g.arc(e, y + rowH / 2, 2.4, 0, 7); g.fill(); } }
            x += len;
          }
        }
        if (t.floor === 'boards') for (let i = 0; i < 420; i++) { g.strokeStyle = ['#e9c46a', '#d4a84a', '#f3d98a'][i % 3]; g.globalAlpha = .55; g.lineWidth = 1.2; g.beginPath(); const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); g.globalAlpha = 1; }
      } else if (t.floor === 'checker') {
        const s = px * .5;
        for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = t.checker[((x / s) + (y / s)) % 2]; g.fillRect(x, y, s, s); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 2, y + 2, s - 4, 3); g.strokeStyle = 'rgba(60,50,40,.25)'; g.strokeRect(x + .5, y + .5, s - 1, s - 1); }
      } else {
        g.fillStyle = t.carpet; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        g.strokeStyle = 'rgba(231,190,100,.55)'; g.lineWidth = 6; g.strokeRect(px * .35, px * .35, w - px * .7, h - px * .7); g.lineWidth = 2; g.strokeRect(px * .5, px * .5, w - px, h - px);
        g.fillStyle = 'rgba(231,190,100,.22)';
        for (let y = px; y < h - px * .6; y += px) for (let x = px; x < w - px * .6; x += px) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); }
      }
      // 边缘暗角（墙根环境光遮蔽）
      const ao = (x0, y0, x1, y1, ww) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(30,15,5,.45)'); gr.addColorStop(1, 'rgba(30,15,5,0)'); g.fillStyle = gr; return gr; };
      ao(0, 0, 0, px * .7); g.fillRect(0, 0, w, px * .7);
      ao(0, 0, px * .6, 0); g.fillRect(0, 0, px * .6, h);
      ao(w, 0, w - px * .6, 0); g.fillRect(w - px * .6, 0, px * .6, h);
    }, { aniso: 8 });
  }
  function wallTex(th, wpx, hpx, rep = 1) {
    const t = THEME[th];
    return canvasTex(wpx, hpx, (g, w, h) => {
      g.fillStyle = t.wall; g.fillRect(0, 0, w, h);
      if (t.wallDeco === 'damask') { g.fillStyle = 'rgba(255,225,190,.20)'; for (let y = 12; y < h; y += 34) for (let x = (y / 34 % 2) * 17 + 8; x < w; x += 34) { g.beginPath(); g.ellipse(x, y, 3, 5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y - 9, 1.5, 2, 0, 0, 7); g.fill(); } }
      if (t.wallDeco === 'stripe') { g.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < w; x += 28) g.fillRect(x, 0, 10, h); g.fillStyle = 'rgba(200,90,60,.25)'; for (let x = 14; x < w; x += 28) g.fillRect(x, 0, 2, h); }
      if (t.wallDeco === 'stars') { g.fillStyle = 'rgba(255,220,140,.35)'; for (let y = 16; y < h; y += 40) for (let x = (y / 40 % 2) * 20 + 10; x < w; x += 40) { g.save(); g.translate(x, y); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, s = i % 2 ? 2.4 : 6; g.lineTo(Math.cos(a) * s, Math.sin(a) * s); } g.fill(); g.restore(); } }
      if (t.wallDeco === 'planks') { for (let y = 0; y < h; y += 26) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,220,180' : '30,15,5'},${.05 + Math.random() * .08})`; g.fillRect(0, y, w, 26); g.fillStyle = 'rgba(30,15,5,.45)'; g.fillRect(0, y + 24, w, 2); } }
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .04})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    }, { repeat: [rep, 1] });
  }
  const nightTex = () => geo('nightTex', () => canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d1838'); gr.addColorStop(.7, '#2a3f78'); gr.addColorStop(1, '#5d6fa6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,240,${.3 + Math.random() * .6})`; g.fillRect(Math.random() * w, Math.random() * h * .6, 1.5, 1.5); }
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(w * .72, h * .25, 22, 0, 7); g.fill(); g.fillStyle = 'rgba(255,246,216,.15)'; g.beginPath(); g.arc(w * .72, h * .25, 40, 0, 7); g.fill();
    g.fillStyle = '#eef3ff'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * .82 - Math.sin(x / 40) * 10 - Math.sin(x / 13) * 3); g.lineTo(w, h); g.fill();
    g.fillStyle = '#1d3a33'; for (const [x, s] of [[30, 1], [70, .7], [200, .9]]) { g.beginPath(); g.moveTo(x, h * .82 - 60 * s); g.lineTo(x - 18 * s, h * .84); g.lineTo(x + 18 * s, h * .84); g.fill(); }
  }));
  const snowTex = () => geo('snowTex', () => { const t = canvasTex(128, 256, (g, w, h) => { for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${.5 + Math.random() * .5})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, .8 + Math.random() * 1.8, 0, 7); g.fill(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });

  // ---------- 房间外壳 ----------
  function buildShell(th, lv) {
    const t = THEME[th], g = new T.Group();
    hemi.color.set(t.hemi[0]); hemi.groundColor.set(t.hemi[1]);
    // 底座：房间地板 + 前面的小地毯区
    const floorM = new T.MeshStandardMaterial({ map: floorTex(th), roughness: th === 'kitchen' ? .45 : .78 });
    const floor = add(g, new T.PlaneGeometry(W, H), floorM, 0, 0, 0, false); floor.rotation.x = -Math.PI / 2;
    // 房间中间的地毯（每个主题一种）
    if (th !== 'stable') {
      const rc = { workshop: ['#2f6b4f', '#e2bf79', '#c8383d'], kitchen: ['#c8574a', '#f4e3c6', '#3f6fb5'], wrapping: ['#a8323a', '#f2d48a', '#ffffff'] }[th];
      const rt = canvasTex(512, 420, (c, w, h) => {
        c.fillStyle = rc[0]; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill();
        for (let i = 0; i < 2200; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .07})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
        c.strokeStyle = rc[1]; c.lineWidth = 9; c.beginPath(); c.roundRect(24, 24, w - 48, h - 48, 16); c.stroke();
        c.lineWidth = 3; c.beginPath(); c.roundRect(42, 42, w - 84, h - 84, 12); c.stroke();
        c.fillStyle = rc[2]; c.globalAlpha = .55;
        for (let i = 0; i < 9; i++) { const x = 70 + i * (w - 140) / 8; for (const y of [24, h - 24]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } }
        c.globalAlpha = .28; c.fillStyle = rc[1];
        for (let y = 100; y < h - 80; y += 80) for (let x = 100; x < w - 80; x += 80) { c.save(); c.translate(x, y); c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 6 : 16; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.restore(); }
        c.globalAlpha = 1;
      });
      const rugC = add(g, geo('rugC', () => new T.PlaneGeometry(5, 4.1)), new T.MeshStandardMaterial({ map: rt, roughness: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0, .004, -.1, false);
      rugC.rotation.x = -Math.PI / 2;
    }
    // 底座切面（娃娃屋的厚地板）
    rbox(g, 0, -.24, 1.575, W + WALL_T * 2 + .1, .4, 14.05, mat('#3a2418'), .05, 2).receiveShadow = true;
    rbox(g, 0, -.035, 6.8, W + WALL_T * 2, .07, 3.6, mat('#5a3826'), .02, 1);
    // 前面那块圆地毯
    const rugT = geo('rugTex', () => canvasTex(256, 256, (c, w) => { c.fillStyle = '#9e2a33'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); for (let i = 0; i < 6; i++) { c.strokeStyle = i % 2 ? '#e9c46a' : '#f4e3c6'; c.lineWidth = 5; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 12 - i * 18, 0, 7); c.stroke(); } c.fillStyle = '#2f6b4f'; c.beginPath(); c.arc(w / 2, w / 2, 26, 0, 7); c.fill(); }));
    const rug = add(g, geo('rugPlane', () => new T.CircleGeometry(1, 48)), new T.MeshStandardMaterial({ map: rugT, roughness: 1, transparent: true }), .6, .012, 6.85, false); rug.rotation.x = -Math.PI / 2; rug.scale.set(3.2, 1.6, 1);

    const wallsM = new T.MeshStandardMaterial({ map: wallTex(th, 512, 140, 1), roughness: .9 });
    const sideM = new T.MeshStandardMaterial({ map: wallTex(th, 512, 140, 1), roughness: .9 });
    const trimM = mat(t.trim, { roughness: .6 }), wainsM = mat(t.wains, { roughness: .75 }), capM = mat('#f6e8cf', { roughness: .7 });
    // 后墙（门的位置挖洞）
    const doorX = lv.exit.x - 4.5, DW = .8, DH = 1.45;
    const back = new T.Shape(); back.moveTo(-W / 2 - WALL_T, 0); back.lineTo(doorX - DW / 2, 0); back.lineTo(doorX - DW / 2, DH); back.lineTo(doorX + DW / 2, DH); back.lineTo(doorX + DW / 2, 0); back.lineTo(W / 2 + WALL_T, 0); back.lineTo(W / 2 + WALL_T, WALL_H); back.lineTo(-W / 2 - WALL_T, WALL_H);
    // 窗户（离门远的一侧）
    const winX = doorX < 0 ? 2.4 : -2.4, winW = 1.3, winY = 1.05, winH = .85;
    const hole = new T.Path(); hole.moveTo(winX - winW / 2, winY); hole.lineTo(winX + winW / 2, winY); hole.lineTo(winX + winW / 2, winY + winH); hole.lineTo(winX - winW / 2, winY + winH); back.holes.push(hole);
    const bw = add(g, new T.ExtrudeGeometry(back, { depth: WALL_T, bevelEnabled: false }), wallsM, 0, 0, -H / 2 - WALL_T);
    const uv = bw.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 5) / 10, uv.getY(i) / WALL_H);
    // 护墙板 + 踢脚线 + 顶线
    for (const [x0, x1] of [[-W / 2, doorX - DW / 2 - .12], [doorX + DW / 2 + .12, W / 2]]) if (x1 - x0 > .05) {
      rbox(g, (x0 + x1) / 2, .36, -H / 2 + .03, x1 - x0, .72, .06, wainsM, .01, 1);
      rbox(g, (x0 + x1) / 2, .74, -H / 2 + .06, x1 - x0, .05, .07, trimM, .015, 1);
      rbox(g, (x0 + x1) / 2, .05, -H / 2 + .07, x1 - x0, .1, .05, trimM, .01, 1);
      if (t.wallDeco !== 'planks') for (let x = x0 + .3; x < x1 - .2; x += .6) rbox(g, x, .37, -H / 2 + .065, .44, .5, .012, mat(t.wains, { roughness: .6, emissive: '#000' }), .02, 1).material = mat(shadeHex(t.wains, 1.12), { roughness: .6 });
    }
    rbox(g, 0, WALL_H - .07, -H / 2 + .03, W, .1, .08, trimM, .02, 1);
    rbox(g, 0, WALL_H + .03, -H / 2 - WALL_T / 2, W + WALL_T * 2 + .06, .08, WALL_T + .08, capM, .02, 1);
    // 侧墙：后高前低的斜切
    for (const s of [-1, 1]) {
      const sh = new T.Shape(); sh.moveTo(-H / 2 - WALL_T, 0); sh.lineTo(H / 2, 0); sh.lineTo(H / 2, .55); sh.lineTo(-H / 2 - WALL_T, WALL_H);
      const m = add(g, new T.ExtrudeGeometry(sh, { depth: WALL_T, bevelEnabled: false }), sideM, s * (W / 2 + (s > 0 ? WALL_T : 0)), 0, 0);
      m.rotation.y = s > 0 ? -Math.PI / 2 : -Math.PI / 2; m.position.x = s * W / 2 + (s > 0 ? WALL_T : 0); if (s < 0) m.position.x = -W / 2;
      const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + 5.3) / 10.3, u.getY(i) / WALL_H);
      // 斜顶盖
      const len = Math.hypot(H + WALL_T, WALL_H - .55), ang = Math.atan2(WALL_H - .55, H + WALL_T);
      const cap = rbox(g, s * (W / 2 + WALL_T / 2), (WALL_H + .55) / 2 + .03, -WALL_T / 2, WALL_T + .08, .08, len + .05, capM, .02, 1); cap.rotation.x = ang;
      // 踢脚线 + 护墙板
      rbox(g, s * (W / 2 - .025), .05, 0, .05, .1, H, trimM, .01, 1);
      const wl = rbox(g, s * (W / 2 - .02), .3, -.4, .04, .6, H - .8, wainsM, .01, 1);
      const tl = rbox(g, s * (W / 2 - .04), .62, -.4, .06, .05, H - .8, trimM, .01, 1);
    }
    // 前沿矮墙，中间留胡子进来的口
    for (const s of [-1, 1]) {
      const len = W / 2 - .7; rbox(g, s * (.7 + len / 2), .14, H / 2 + .1, len + (s > 0 ? WALL_T : WALL_T), .28, .2, mat(t.wall, { roughness: .85 }), .03, 2);
      rbox(g, s * (.7 + len / 2), .3, H / 2 + .1, len + WALL_T + .02, .05, .26, capM, .02, 1);
      // 糖果柱
      const post = group(g, s * .7, 0, H / 2 + .1);
      const cane = geo('canePost', () => canvasTex(32, 128, (c, w, h) => { c.fillStyle = '#fff8ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#d4313b'; for (let y = -w; y < h; y += 22) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 14); c.lineTo(w, y + 24); c.lineTo(0, y + 10); c.fill(); } }));
      add(post, geo('postG', () => new T.CylinderGeometry(.07, .07, .62, 16)), new T.MeshStandardMaterial({ map: cane, roughness: .3 }), 0, .31, 0);
      sphere(post, 0, .66, 0, .1, .1, .1, mat('#ffd75e', { emissive: '#ffb21f', emissiveIntensity: .9, roughness: .3 }), 16);
      glows.push({ x: s * .7, y: .66, z: H / 2 + .1, size: .8, color: '#ffcf66' });
    }
    // 门（出口）
    doorRig = buildDoor(g, doorX, t);
    // 窗户：夜色 + 雪
    const wg = group(g, winX, winY, -H / 2 - WALL_T / 2);
    add(wg, geo('winPlane', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ map: nightTex() }), 0, winH / 2, -.1).scale.set(winW, winH, 1);
    const snowM = new T.MeshBasicMaterial({ map: snowTex().clone(), transparent: true, depthWrite: false }); snowM.map.needsUpdate = true; snowM.map.repeat.set(1.3, .9);
    add(wg, geo('winPlane', () => new T.PlaneGeometry(1, 1)), snowM, 0, winH / 2, -.05, false).scale.set(winW, winH, 1);
    outsideSnow = snowM.map;
    for (const x of [-winW / 2, 0, winW / 2]) rbox(wg, x, winH / 2, .05, .07, winH + .1, .1, trimM, .015, 1);
    for (const y of [0, winH / 2, winH]) rbox(wg, 0, y, .05, winW + .1, .07, .1, trimM, .015, 1);
    rbox(wg, 0, -.06, .14, winW + .3, .06, .2, trimM, .02, 1);
    // 窗台上的雪和小蜡烛
    sphere(wg, -.3, .02, .02, .25, .05, .06, '#f6f9ff', 12); sphere(wg, .35, .02, .02, .2, .04, .06, '#f6f9ff', 12);
    // 窗外月光
    const moonL = new T.SpotLight('#9fb6ff', 6, 9, .55, .8, 1.2); moonL.position.set(winX, winY + .6, -H / 2 - 1.2); moonL.target.position.set(winX * .7, 0, -1.5); g.add(moonL, moonL.target);
    // 花环 + 串灯（后墙顶）
    garland(g, -W / 2 + .1, W / 2 - .1, WALL_H - .28, -H / 2 + .1);
    // 主题墙面装饰（左墙）
    if (t.feature === 'fireplace') fireplace(g, -W / 2, -1.8, t);
    else if (t.feature === 'stove') { kitchenShelf(g, -W / 2, -2.2); }
    else hayloft(g, -W / 2, -2.2);
    // 右墙：挂袜子
    stockings(g, W / 2, -2.6);
    return g;
  }

  function buildDoor(g, x, t) {
    const dg = group(g, x, 0, -H / 2 - WALL_T / 2);
    const fr = mat('#f2dfba', { roughness: .6 });
    rbox(dg, -.44, .76, .1, .1, 1.55, .12, fr, .02, 2); rbox(dg, .44, .76, .1, .1, 1.55, .12, fr, .02, 2); rbox(dg, 0, 1.5, .1, .98, .12, .14, fr, .02, 2);
    // 门后的暖光（开门时露出来）
    const glowM = new T.MeshBasicMaterial({ color: '#ffd98a' });
    add(dg, geo('doorBack', () => new T.PlaneGeometry(.8, 1.45)), glowM, 0, .725, -.12, false);
    const hinge = dyn(group(dg, -.4, 0, .02));
    const leaf = group(hinge, .4, 0, 0);
    rbox(leaf, 0, .72, 0, .78, 1.43, .07, glossy(t.door), .03, 2);
    for (const y of [.42, 1.05]) rbox(leaf, 0, y, .04, .58, .42, .02, glossy(shadeHex(t.door, 1.18)), .03, 2);
    sphere(leaf, .29, .72, .06, .035, .035, .035, gold(), 12);
    // 花环
    const wr = group(leaf, 0, 1.05, .08);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; sphere(wr, Math.cos(a) * .17, Math.sin(a) * .17, 0, .055, .055, .04, mat(i % 2 ? '#2b7a50' : '#236843', { roughness: .9, flatShading: true }), 7); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; sphere(wr, Math.cos(a) * .17, Math.sin(a) * .17, .035, .025, .025, .025, glossy('#d83f45'), 8); }
    const bow = group(wr, 0, -.17, .04); for (const s of [-1, 1]) sphere(bow, s * .05, 0, 0, .05, .03, .015, glossy('#d4313b'), 10); sphere(bow, 0, 0, .01, .02, .02, .02, glossy('#b82731'), 8);
    // 门上方灯
    sphere(dg, 0, 1.68, .18, .07, .07, .07, mat('#fff1b8', { emissive: '#ffcf5a', emissiveIntensity: 2 }), 14);
    glows.push({ x, y: 1.68, z: -H / 2 + .05, size: 1.5, color: '#ffd47a' });
    // 地上的门垫（目标点）
    const matT = geo('doormat', () => canvasTex(128, 80, (c, w, h) => { c.fillStyle = '#7a4a2c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9c46a'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#f4e3c6'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', w / 2, h / 2 + 1); }));
    const dm = add(g, geo('dmPlane', () => new T.PlaneGeometry(.78, .5)), new T.MeshStandardMaterial({ map: matT, roughness: 1 }), x, .008, -H / 2 + .42, false); dm.rotation.x = -Math.PI / 2;
    const ring = dyn(add(g, geo('exitRing', () => new T.RingGeometry(.3, .38, 40)), new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending }), x, .02, -H / 2 + .5, false)); ring.rotation.x = -Math.PI / 2;
    const light = new T.PointLight('#ffc870', 0, 4, 1.6); light.position.set(x, 1, -H / 2 + .4); g.add(light);
    return { hinge, ring, light, glowM, open: 0, target: 0 };
  }

  function garland(g, x0, x1, y, z) {
    const n = Math.round((x1 - x0) / .16), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t; pts.push(new T.Vector3(x, y - Math.abs(Math.sin(t * Math.PI * 4)) * .22, z)); }
    const curve = new T.CatmullRomCurve3(pts);
    const gm = mat('#21613f', { roughness: .9, flatShading: true });
    for (let i = 0; i <= n * 2; i++) { const p = curve.getPoint(i / (n * 2)); sphere(g, p.x, p.y, p.z + .02, .07, .055, .05, gm, 6).rotation.z = i; }
    const cols = ['#ff5a5a', '#ffd25a', '#6ad1ff', '#7dff9a', '#ff9af0'];
    for (let i = 0; i < 26; i++) {
      const p = curve.getPoint((i + .5) / 26), c = cols[i % cols.length];
      const b = sphere(g, p.x, p.y - .06, p.z + .06, .03, .045, .03, mat(c, { emissive: c, emissiveIntensity: 1.6 }), 8);
      glows.push({ x: p.x, y: p.y - .06, z: p.z + .1, size: .4, color: c, twinkle: i * 1.7 });
    }
  }
  function fireplace(g, x, z, t) {
    const f = group(g, x + .02, 0, z); f.rotation.y = Math.PI / 2;
    const brick = geo('brickTex', () => canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#7a3a2e'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = -((y / 16) % 2) * 16; x < w; x += 32) { c.fillStyle = ['#a8513f', '#b45a45', '#9a4a3a'][(x + y) % 3 === 0 ? 0 : (x / 32 + y / 16) % 3 | 0]; c.fillRect(x + 1, y + 1, 30, 14); } }, { repeat: [1, 1] }));
    const bm = new T.MeshStandardMaterial({ map: brick, roughness: .9 });
    rbox(f, -.55, .5, .08, .3, 1.0, .16, bm, .02, 1); rbox(f, .55, .5, .08, .3, 1.0, .16, bm, .02, 1); rbox(f, 0, .85, .08, .8, .3, .16, bm, .02, 1);
    rbox(f, 0, 1.04, .12, 1.5, .08, .24, mat('#f2dfba', { roughness: .6 }), .02, 2);
    add(f, geo('fpBack', () => new T.PlaneGeometry(.8, .7)), mat('#1a0c08'), 0, .35, .01, false);
    // 火
    const fireM = new T.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .95, blending: T.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 5; i++) { const c = dyn(add(f, geo('flame', () => new T.ConeGeometry(.09, .32, 8)), fireM, -.2 + i * .1, .2, .08, false)); c.userData.fl = i; flickers.push(c); }
    for (let i = 0; i < 3; i++) { const l = cyl(f, -.15 + i * .15, .06, .08, .04, .04, .4, '#5a3420', 8); l.rotation.z = Math.PI / 2; l.rotation.y = (i - 1) * .4; }
    const fl = new T.PointLight('#ff8a3a', 5, 5.5, 1.5); fl.position.set(0, .45, .6); f.add(fl); fl.userData.base = 5; flickers.push(fl);
    // 壁炉台上的小摆设
    candle(f, -.55, 1.08, .14); candle(f, .55, 1.08, .14);
    const v = new T.Vector3(); f.updateMatrixWorld(true);
    v.set(0, .35, .25).applyMatrix4(f.matrixWorld); glows.push({ x: v.x, y: v.y, z: v.z, size: 2.2, color: '#ff9a40', flicker: true });
    function candle(p, cx, cy, cz) { cyl(p, cx, cy + .08, cz, .03, .03, .16, C_cream, 10); sphere(p, cx, cy + .19, cz, .014, .026, .014, mat('#ffcf6a', { emissive: '#ffb23a', emissiveIntensity: 2.2 }), 10); p.updateMatrixWorld(true); const w2 = new T.Vector3(cx, cy + .2, cz).applyMatrix4(p.matrixWorld); glows.push({ x: w2.x, y: w2.y, z: w2.z, size: .45, color: '#ffbb55', flicker: true }); }
  }
  function kitchenShelf(g, x, z) {
    const f = group(g, x + .04, 0, z); f.rotation.y = Math.PI / 2;
    for (const y of [1.1, 1.5]) { rbox(f, 0, y, .1, 1.6, .05, .2, mat('#b47a4b'), .01, 1); for (let i = 0; i < 6; i++) { const c = ['#d8343f', '#f2e6cf', '#3f8a8c', '#e39a1f'][i % 4]; if (i % 2) cyl(f, -.6 + i * .24, y + .1, .1, .06, .06, .16, mat(c, { roughness: .4 }), 14); else { const p = cyl(f, -.6 + i * .24, y + .12, .06, .1, .1, .015, '#f8f4ec', 18); p.rotation.x = Math.PI / 2 - .2; } } }
    // 挂着的铜锅
    for (let i = 0; i < 3; i++) { const p = group(f, -.5 + i * .5, .8, .12); cyl(p, 0, 0, 0, .12 - i * .02, .1 - i * .02, .1, mat('#c87a3a', { metalness: .8, roughness: .3 }), 16); }
  }
  function hayloft(g, x, z) {
    const f = group(g, x + .04, 0, z); f.rotation.y = Math.PI / 2;
    rbox(f, 0, 1.05, .1, 2, .06, .2, mat('#6f4327'), .01, 1);
    for (let i = 0; i < 4; i++) { const ln = group(f, -.75 + i * .5, 1.3, .12); if (i % 2) { rbox(ln, 0, 0, 0, .14, .2, .14, glossy('#2d2d33'), .02, 2); add(ln, geo('lgl', () => new T.BoxGeometry(.1, .14, .1)), mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.8 }), 0, 0, 0); f.updateMatrixWorld(true); const w2 = new T.Vector3(-.75 + i * .5, 1.3, .2).applyMatrix4(f.matrixWorld); glows.push({ x: w2.x, y: w2.y, z: w2.z, size: 1, color: '#ffbb55', flicker: true }); } else { add(ln, geo('hayT', () => new T.SphereGeometry(.18, 8, 6)), mat('#e2bf62', { roughness: 1, flatShading: true }), 0, -.15, 0).scale.set(1, .6, .7); } }
    // 马蹄铁
    const hs = add(f, geo('hsBig', () => new T.TorusGeometry(.14, .03, 8, 18, Math.PI * 1.4)), mat('#e7b54c', { metalness: .75, roughness: .3 }), 0, 1.65, .05); hs.rotation.z = -Math.PI * .2 - Math.PI / 2;
  }
  function stockings(g, x, z) {
    const f = group(g, x - .04, 0, z); f.rotation.y = -Math.PI / 2;
    rbox(f, 0, 1.32, .04, 1.9, .04, .06, mat('#f2dfba'), .01, 1);
    const cols = ['#c8383d', '#2e7d58', '#c8383d', '#3f6fb5'];
    for (let i = 0; i < 4; i++) {
      const s = group(f, -.66 + i * .44, 1.25, .06); s.rotation.z = (i % 2 ? .06 : -.05);
      rbox(s, 0, -.2, 0, .14, .32, .05, mat(cols[i], { roughness: .9 }), .04, 2); rbox(s, .06, -.36, 0, .22, .11, .05, mat(cols[i], { roughness: .9 }), .05, 2);
      rbox(s, 0, -.02, 0, .17, .08, .06, mat('#f8f4ec', { roughness: 1 }), .03, 2);
    }
    // 挂钟
    const ck = group(f, 0, 1.8, .05); cyl(ck, 0, 0, 0, .2, .2, .05, mat('#6f4327'), 24).rotation.x = Math.PI / 2; cyl(ck, 0, 0, .03, .16, .16, .01, mat('#f8f4ec'), 24).rotation.x = Math.PI / 2;
    rbox(ck, 0, .05, .04, .012, .1, .006, '#222', .002, 1); rbox(ck, .03, 0, .04, .07, .012, .006, '#222', .002, 1).rotation.z = .3;
  }

  // ---------- 读关卡 ----------
  function load(state) {
    if (room) { root.remove(room); disposeTree(room); }
    glows = []; flickers = []; spins = []; props = [];
    const lv = state.level; theme = ['workshop', 'kitchen', 'wrapping', 'stable'][lv.theme];
    room = new T.Group(); root.add(room);
    room.add(buildShell(theme, lv));
    for (const o of lv.obs) { const p = buildProp(o, theme, lv.seed, glows); room.add(p); props.push({ o, g: p }); spins.push(...p.userData.spin); }
    room.userData.merged = mergeInto(room);
    return { glows, theme };
  }

  // ---------- 相机 ----------
  const camDir = new T.Vector3(0, .98, 1).normalize(), camTarget = new T.Vector3(0, .35, 1.15);
  let shake = 0, camOffset = new T.Vector3();
  const baseTarget = new T.Vector3(), vv = new T.Vector3();
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const portrait = h > w * 1.05;
    camera.fov = portrait ? 31 : 30; camera.updateProjectionMatrix();
    const pts = [[-4.6, 0, -5.1], [4.6, 0, -5.1], [-4.6, WALL_H + .12, -5.3], [4.6, WALL_H + .12, -5.3], [-4.65, .3, 5.2], [4.65, .3, 5.2], [2.6, 3.15, 5.9], [.6, 0, 8.45], [-3.1, 0, 7.4], [3.6, 0, 7.6]].map(p => new T.Vector3(...p));
    // 上面留给 HUD，下面留给按钮
    const top = portrait ? Math.min(.11, 74 / h) : .09, bottom = portrait ? Math.min(.08, 64 / h) : .05, mx = portrait ? 0 : .16;
    const target = camTarget.clone();
    for (let it = 0; it < 4; it++) {
      const d = fitDistance(camera, target, camDir, pts, { mx, top, bottom });
      camera.position.copy(target).addScaledVector(camDir, d); camera.lookAt(target); camera.updateMatrixWorld();
      let lo = 9, hi = -9; for (const p of pts) { vv.copy(p).project(camera); lo = Math.min(lo, vv.y); hi = Math.max(hi, vv.y); }
      const want = bottom - top, cur = (lo + hi) / 2, halfH = d * Math.tan(camera.fov * Math.PI / 360);
      target.addScaledVector(vv.set(0, 1, 0).applyQuaternion(camera.quaternion), (cur - want) * halfH);
    }
    const dFinal = fitDistance(camera, target, camDir, pts, { mx, top, bottom });
    camera.position.copy(target).addScaledVector(camDir, dFinal); camera.lookAt(target);
    baseCam.copy(camera.position); baseTarget.copy(target);
  }
  const baseCam = new T.Vector3();
  function kick(s) { shake = Math.max(shake, s); }

  // ---------- 拾取：屏幕 → 地板格子 ----------
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  function pick(clientX, clientY, y = 0) {
    const r = canvas.getBoundingClientRect();
    ndc.set((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); plane.constant = -y;
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: hit.x + 4.5, y: hit.z + 5 };
  }
  const pv = new T.Vector3();
  function project(v) { pv.copy(v).project(camera); const r = canvas.getBoundingClientRect(); return { x: (pv.x + 1) / 2 * r.width, y: (1 - pv.y) / 2 * r.height, behind: pv.z > 1 }; }

  // ---------- 每帧 ----------
  let time = 0;
  function update(dt) {
    time += dt;
    for (const f of flickers) {
      if (f.isLight) f.intensity = f.userData.base * (.82 + .18 * Math.sin(time * 13.1) * Math.sin(time * 7.3 + 1));
      else { const k = f.userData.fl; f.scale.set(1, .75 + .35 * Math.abs(Math.sin(time * (7 + k) + k * 2)), 1); f.position.y = .12 + f.scale.y * .14; }
    }
    for (const s of spins) s.rotation.y += dt * .8;
    if (outsideSnow) outsideSnow.offset.y += dt * .12;
    if (doorRig) {
      doorRig.open += (doorRig.target - doorRig.open) * (1 - Math.exp(-dt * 6));
      doorRig.hinge.rotation.y = -doorRig.open * 1.75;
      doorRig.light.intensity = doorRig.open * 6;
      doorRig.ring.material.opacity = .45 + .35 * Math.sin(time * 3.2);
      doorRig.ring.scale.setScalar(1 + .06 * Math.sin(time * 3.2));
    }
    // 镜头抖动
    shake = Math.max(0, shake - dt * 2.5);
    if (peekCam) { camera.position.copy(peekCam.p); camera.lookAt(peekCam.t); return; }
    camera.position.copy(baseCam); camera.lookAt(baseTarget);
    if (shake > 0) camera.position.add(camOffset.set(Math.sin(time * 61) * shake * .12, Math.sin(time * 47) * shake * .08, 0));
  }
  let peekCam = null;
  function peek(p, t) { peekCam = p ? { p: new T.Vector3(...p), t: new T.Vector3(...t) } : null; }
  function render() { renderer.render(scene, camera); }
  function openDoor(v = 1) { if (doorRig) doorRig.target = v; }

  addEventListener('resize', resize);
  return { renderer, scene, camera, root, load, resize, pick, project, update, render, kick, openDoor, peek, get glows() { return glows; }, get props() { return props; }, get theme() { return theme; }, get time() { return time; } };
}

const C_cream = '#f4e7cd';
const gold = () => mat('#e7b54c', { metalness: .75, roughness: .28 });
const glossy = c => mat(c, { roughness: .35 });
export function shadeHex(hex, k) { const c = new T.Color(hex); c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k); return '#' + c.getHexString(); }
function disposeGroup(g) {
  g.traverse(m => {
    if (m.isMesh && m.geometry && !m.geometry.userData?.cached) {
      // 缓存的几何体（geo()）不释放；ExtrudeGeometry 之类一次性的释放掉
      if (m.geometry.type === 'ExtrudeGeometry' || m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width === W) m.geometry.dispose();
    }
  });
}
