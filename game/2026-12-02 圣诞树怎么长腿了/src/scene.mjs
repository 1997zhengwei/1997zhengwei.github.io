// 场景：渲染器、灯光、房间（按关卡主题和道具拼）、相机、每帧动画
import { T, mat, add, group, rbox, sphere, cyl, torus, geo, canvasTex, dotTexture, damp, clamp, lerp, fitDistance, disposeRoom } from './kit.mjs';
import { ROOM, trainCars, torchAngle, sleepDepth, carriesLight } from './rules.mjs';
import { addSecondRouteProps, makeSentry } from './midnight-toys.mjs';
import { secondsActive } from './second-route.mjs';
import { makeSantaTree, makeBigTree, makeDoor, makeGrandpa, makeTorchKid, makeCat, makeTrain, makeCookies, makeGift, glowSprite } from './actors.mjs';

const THEMES = {
  green: { wall: '#2f5e4e', wall2: '#386b59', motif: '#e3c27f', wains: 0x274a3e, floor: '#9a6a43', door: 0xf0e2c8, doorInset: 0xe2d1b2, rug: ['#a63a3c', '#e8c27a', '#7d2a2e'] },
  red: { wall: '#7a3236', wall2: '#86393d', motif: '#f0cf8a', wains: 0x5b2427, floor: '#a87449', door: 0xf3e6cf, doorInset: 0xe4d2b4, rug: ['#2f6d55', '#e8c27a', '#1f4c3b'], pj: '#e0a43c', cap: 0xc8312f },
  blue: { wall: '#2e4a6e', wall2: '#35557d', motif: '#dfe7f2', wains: 0x243a57, floor: '#8f6242', door: 0xf0e6d6, doorInset: 0xdcd0bc, rug: ['#b5463e', '#f0d8a0', '#7e2d2a'], pj: '#6fae6a' },
  night: { wall: '#3b3a6a', wall2: '#43427a', motif: '#f5df8a', wains: 0x2c2b52, floor: '#7f5a3f', door: 0xe9e0d2, doorInset: 0xd8ccb8, rug: ['#e0a43c', '#f4ecd8', '#b07a24'] },
  brown: { wall: '#6b4a34', wall2: '#76523a', motif: '#efcf96', wains: 0x4f3524, floor: '#946642', door: 0xf0e2c8, doorInset: 0xe2d1b2, rug: ['#3c6ea0', '#f0d8a0', '#2a4f75'] },
  gold: { wall: '#7d2f35', wall2: '#8a363c', motif: '#f3d38c', wains: 0x5a2226, floor: '#a87449', door: 0xf3e6cf, doorInset: 0xe4d2b4, rug: ['#235c48', '#e8c27a', '#173f31'], pj: '#4d78c8' },
};

export function createWorld(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(0x0d1a22);
  const camera = new T.PerspectiveCamera(36, 1, .1, 120);

  // 灯光：暖色主光（带影子）+ 月光补光 + 半球光
  const hemi = new T.HemisphereLight(0x9fb1e0, 0x5a3e2c, 1.05); scene.add(hemi);
  const key = new T.DirectionalLight(0xffe4c2, 1.55); key.position.set(3.5, 9, 6.5);
  key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 30 });
  key.target.position.set(0, 0, -1); scene.add(key, key.target);
  const moon = new T.DirectionalLight(0x8fb0ff, .55); moon.position.set(-6, 5, 1); scene.add(moon);

  let level = null;     // 当前关卡的所有物体
  const fx = makeFx(scene);

  function clear() {
    if (!level) return;
    scene.remove(level.root);
    disposeRoom(level.root);
    level = null;
  }

  function load(state) {
    clear();
    const lv = state.lv, th = THEMES[lv.theme] || THEMES.green;
    const root = group(scene);
    const L = { root, lv, th, doors: [], watchers: [], fire: [], windows: [], snow: [], cookies: [], creaks: [], steps: [], lamps: [] };
    buildRoom(L, state);
    L.toyUpdates = addSecondRouteProps(root,state);
    // 真圣诞树
    L.big = makeBigTree(); L.big.root.position.set(lv.target[0], 0, lv.target[1]); root.add(L.big.root);
    // 看守
    lv.watchers.forEach((w, i) => {
      let obj;
      if (w.type === 'door') {
        obj = makeDoor(th);
        const { pos, rot } = wallPlace(w.wall, w.at);
        obj.root.position.copy(pos); obj.root.rotation.y = rot; root.add(obj.root);
        obj.anchor = obj.kid.head;
      } else if (w.type === 'grandpa') {
        obj = makeGrandpa(); obj.root.position.set(w.x, 0, w.z);
        obj.root.rotation.y = Math.atan2(0 - w.x, -.5 - w.z); root.add(obj.root); obj.anchor = obj.head;
      } else if (w.type === 'soldier') {
        obj = makeSentry(w); root.add(obj.root); obj.anchor = obj.head;
      } else {
        obj = makeTorchKid(w); obj.root.position.set(w.x, 0, w.z); root.add(obj.root);
        obj.root.updateMatrixWorld(true);
        obj.anchor = obj.kid.head;
      }
      L.watchers.push(obj);
    });
    if (lv.train) { L.train = makeTrain(lv.train, trainCars); root.add(L.train.root); }
    if (lv.cat) {
      L.cat = makeCat(); L.cat.root.position.set(lv.cat.x, 0, lv.cat.z); root.add(L.cat.root);
      // 小猫附近的地面上一圈淡淡的爪印圈
      const ring = new T.Mesh(new T.RingGeometry(lv.cat.r - .06, lv.cat.r, 48), new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .14, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(lv.cat.x, .014, lv.cat.z); root.add(ring); L.catRing = ring;
    }
    // 路线脚印
    buildSteps(L, state);
    // 饼干
    (lv.cookies || []).forEach((f, i) => {
      const p = state.route.at(f * state.route.L), side = i % 2 ? 1 : -1;
      const c = makeCookies();
      c.root.position.set(p.x + Math.cos(p.dir) * .38 * side, 0, p.z - Math.sin(p.dir) * .38 * side); root.add(c.root);
      L.cookies.push({ ...c, taken: 0 });
    });
    // 圣诞老人
    L.santa = makeSantaTree(); L.santa.root.scale.setScalar(1.18); root.add(L.santa.root);
    const p0 = state.route.at(0); L.santa.root.position.set(p0.x, 0, p0.z);
    level = L;
    resize();
    return L;
  }

  function wallPlace(wall, at) {
    if (wall === 'back') return { pos: new T.Vector3(at, 0, ROOM.z0 + .02), rot: 0 };
    if (wall === 'right') return { pos: new T.Vector3(ROOM.x1 - .02, 0, at), rot: -Math.PI / 2 };
    return { pos: new T.Vector3(ROOM.x0 + .02, 0, at), rot: Math.PI / 2 };
  }

  // ---------- 房间 ----------
  function buildRoom(L, state) {
    const { root, lv, th } = L;
    const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, H = ROOM.h;
    // 地板：木条
    const floorTex = canvasTex(512, 512, (g, w) => {
      g.fillStyle = th.floor; g.fillRect(0, 0, w, w);
      const n = 8, pw = w / n;
      for (let i = 0; i < n; i++) {
        let y = -((i * 97) % 160);
        while (y < w) {
          const len = 140 + ((i * 37 + y) % 120);
          const l = 0.88 + ((i * 13 + y * 7) % 23) / 100;
          g.fillStyle = `rgba(${l > 1 ? 255 : 0},${l > 1 ? 230 : 0},${l > 1 ? 200 : 0},${Math.abs(l - 1) * .9})`;
          g.fillRect(i * pw + 1, y + 1, pw - 2, len - 2);
          g.fillStyle = 'rgba(40,20,10,.55)'; g.fillRect(i * pw, y, pw, 2);
          y += len;
        }
        g.fillStyle = 'rgba(40,20,10,.6)'; g.fillRect(i * pw, 0, 2, w);
        for (let k = 0; k < 14; k++) { g.strokeStyle = 'rgba(60,30,15,.13)'; g.beginPath(); const x = i * pw + 6 + (k * 7) % (pw - 10); g.moveTo(x, 0); g.bezierCurveTo(x + 4, w * .3, x - 4, w * .6, x + 2, w); g.stroke(); }
      }
    }, { repeat: [W / 3.2, D / 3.2] });
    const floor = add(root, new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: floorTex, roughness: .62, metalness: 0 }), (ROOM.x0 + ROOM.x1) / 2, 0, (ROOM.z0 + ROOM.z1) / 2, false);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    // 地板前沿的厚度（像娃娃屋的剖面）
    rbox(root, (ROOM.x0 + ROOM.x1) / 2, -.2, ROOM.z1 + .02, W + .34, .4, .1, mat(0x3b2618, { roughness: .8 }), .02);
    rbox(root, ROOM.x0 - .1, -.2, (ROOM.z0 + ROOM.z1) / 2, .2, .4, D + .2, mat(0x3b2618), .02);
    rbox(root, ROOM.x1 + .1, -.2, (ROOM.z0 + ROOM.z1) / 2, .2, .4, D + .2, mat(0x3b2618), .02);

    // 墙纸
    const paper = canvasTex(256, 256, (g, w) => {
      g.fillStyle = th.wall; g.fillRect(0, 0, w, w);
      g.fillStyle = th.wall2; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 22, 0, 20, w);
      g.fillStyle = th.motif; g.globalAlpha = .55;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const x = c * 64 + 32 + (r % 2) * 0, y = r * 64 + 32;
        g.save(); g.translate(x, y + (c % 2) * 32 - 16); g.beginPath();
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? 2.5 : 7; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.fill(); g.restore();
      }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
    const wallM = new T.MeshStandardMaterial({ map: paper, roughness: .9 });
    const wainM = mat(th.wains, { roughness: .7 }), trimM = mat(0xf3e7d0, { roughness: .55 });

    // 墙上的开口：门、窗
    const openings = { back: [], left: [], right: [] };
    lv.watchers.forEach(w => { if (w.type === 'door') openings[w.wall].push({ c: w.at, w: 1.16, y0: 0, y1: 2.17 }); });
    const props = new Set(lv.props || []);
    const winSide = props.has('windowR') ? 'right' : props.has('windowL') ? 'left' : null;
    const winAt = -.3;
    if (winSide) openings[winSide].push({ c: winAt, w: 1.4, y0: .95, y1: 2.4 });
    // 三面墙
    const walls = [
      { side: 'back', u0: ROOM.x0 - .12, u1: ROOM.x1 + .12, place: (u, y, len, h) => [u, y, ROOM.z0 - .08, len, h, .16] },
      { side: 'left', u0: ROOM.z0, u1: ROOM.z1, place: (u, y, len, h) => [ROOM.x0 - .08, y, u, .16, h, len] },
      { side: 'right', u0: ROOM.z0, u1: ROOM.z1, place: (u, y, len, h) => [ROOM.x1 + .08, y, u, .16, h, len] },
    ];
    for (const wl of walls) {
      const ops = openings[wl.side].slice().sort((a, b) => a.c - b.c);
      const piece = (u0, u1, y0, y1) => {
        if (u1 - u0 < .005 || y1 - y0 < .005) return;
        const [x, y, z, sx, sy, sz] = wl.place((u0 + u1) / 2, (y0 + y1) / 2, u1 - u0, y1 - y0);
        const g = new T.BoxGeometry(sx, sy, sz), uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (u1 - u0) / 1.1 + u0 / 1.1, uv.getY(i) * (y1 - y0) / 1.1 + y0 / 1.1);
        const m = add(root, g, wallM, x, y, z); m.castShadow = false;
      };
      let u = wl.u0;
      for (const o of ops) {
        piece(u, o.c - o.w / 2, 0, H);
        piece(o.c - o.w / 2, o.c + o.w / 2, o.y1, H);
        piece(o.c - o.w / 2, o.c + o.w / 2, 0, o.y0);
        u = o.c + o.w / 2;
      }
      piece(u, wl.u1, 0, H);
      // 护墙板 + 踢脚线 + 顶线（跳过门洞）
      const segs = []; u = wl.u0;
      for (const o of ops) { if (o.y0 < .1) { segs.push([u, o.c - o.w / 2]); u = o.c + o.w / 2; } }
      segs.push([u, wl.u1]);
      for (const [a, b] of segs) {
        if (b - a < .02) continue;
        const inset = wl.side === 'back' ? [0, 0, .1] : wl.side === 'left' ? [.1, 0, 0] : [-.1, 0, 0];
        const P = (y, h, d) => { const [x, yy, z, sx, sy, sz] = wl.place((a + b) / 2, y, b - a, h); return [x + inset[0] * d, yy, z + inset[2] * d, sx, sy, sz]; };
        let [x, y, z, sx, sy, sz] = P(.45, .9, 1); add(root, new T.BoxGeometry(sx, sy, sz), wainM, x, y, z).castShadow = false;
        [x, y, z, sx, sy, sz] = P(.92, .06, 1.3); add(root, new T.BoxGeometry(sx, sy, sz), trimM, x, y, z).castShadow = false;
        [x, y, z, sx, sy, sz] = P(.07, .14, 1.3); add(root, new T.BoxGeometry(sx, sy, sz), trimM, x, y, z).castShadow = false;
      }
      const [x, y, z, sx, sy, sz] = wl.place((wl.u0 + wl.u1) / 2, H + .05, wl.u1 - wl.u0, .1);
      add(root, new T.BoxGeometry(sx + .06, sy, sz + .06), trimM, x, y, z).castShadow = false;
    }
    if (winSide) buildWindow(L, winSide, winAt);
    // 地毯
    if (props.has('rugNone')) { /* 卧室：不铺地毯，手电光更清楚 */ }
    else if (props.has('rugRound')) {
      const rug = makeRug(th, true); rug.position.set(0, .012, -.6); root.add(rug);
    } else { const rug = makeRug(th, false); rug.position.set(0, .012, -.3); root.add(rug); }
    // 道具
    if (props.has('fireL')) buildFire(L, 'left', -1.9);
    if (props.has('fireR')) buildFire(L, 'right', -1.9);
    if (props.has('fireBack')) buildFire(L, 'back', .2);
    if (props.has('sofaL')) buildSofa(L, 'left', 1.4);
    if (props.has('sofaR')) buildSofa(L, 'right', 1.4);
    if (props.has('lampR')) buildLamp(L, 2.75, 2.7);
    if (props.has('lampL')) buildLamp(L, -2.75, 2.7);
    if (props.has('shelfBack')) buildShelf(L, freeBackX(lv));
    if (props.has('bunkL')) buildBunk(L);
    if (props.has('toyboxR')) buildToys(L);
    // 墙上挂几幅小画
    const frames = [[ 'back', freeBackX(lv) + .1, 2.25 ]];
    for (const [side, at, y] of frames) {
      if (props.has('shelfBack') || props.has('fireBack') || lv.clock || [10,11,13,14].includes(lv.id)) break;
      const f = group(root); const { pos, rot } = wallPlace(side, at); f.position.copy(pos); f.position.y = y; f.rotation.y = rot;
      rbox(f, 0, 0, .03, .7, .52, .05, mat(0xc79a52, { metalness: .4, roughness: .4 }), .02);
      add(f, new T.PlaneGeometry(.56, .38), new T.MeshStandardMaterial({ map: paintingTex(), roughness: .8 }), 0, 0, .06, false);
    }
    // 花环挂在门上方
    for (const w of lv.watchers) if (w.type === 'door') {
      const { pos, rot } = wallPlace(w.wall, w.at);
      const wr = group(root); wr.position.copy(pos); wr.rotation.y = rot; wr.position.y = 2.55;
      const t = torus(wr, 0, 0, .12, .2, .07, mat(0x2b7a49, { roughness: .9, flatShading: true }), 18);
      for (let k = 0; k < 6; k++) sphere(wr, Math.cos(k) * .2, Math.sin(k) * .2, .2, .03, .03, .03, mat(0xd8433f, { roughness: .3 }), 8);
      const bow = sphere(wr, 0, -.2, .2, .07, .04, .03, mat(0xc8312f)); bow.castShadow = false;
    }
  }

  function freeBackX(lv) {
    const blocked = [[lv.target[0] - 1.25, lv.target[0] + 1.25]];
    lv.watchers.forEach(w => { if (w.type === 'door' && w.wall === 'back') blocked.push([w.at - .8, w.at + .8]); });
    let best = 0, bestD = -1;
    for (let x = ROOM.x0 + .7; x <= ROOM.x1 - .7; x += .05) {
      const d = Math.min(...blocked.map(([a, b]) => x < a ? a - x : x > b ? x - b : -1));
      if (d > bestD) { bestD = d; best = x; }
    }
    return best;
  }

  function makeRug(th, round) {
    const tex = canvasTex(512, 512, (g, w) => {
      g.fillStyle = th.rug[0];
      if (round) { g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, 7); g.fill(); } else g.fillRect(0, 0, w, w);
      g.strokeStyle = th.rug[1]; g.lineWidth = 10;
      if (round) { for (const r of [.44, .3, .16]) { g.beginPath(); g.arc(w / 2, w / 2, w * r, 0, 7); g.stroke(); } }
      else { g.strokeRect(22, 22, w - 44, w - 44); g.lineWidth = 4; g.strokeRect(46, 46, w - 92, w - 92);
        g.fillStyle = th.rug[2]; for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, 96 + i * 80); g.rotate(Math.PI / 4); g.fillRect(-26, -26, 52, 52); g.restore(); } }
      g.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 2500; i++) g.fillRect(Math.random() * w, Math.random() * w, 2, 2);
    });
    const m = new T.Mesh(round ? new T.CircleGeometry(1.9, 48) : new T.PlaneGeometry(3.4, 5.2), new T.MeshStandardMaterial({ map: tex, roughness: 1, transparent: round }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
  }

  function paintingTex() {
    return canvasTex(128, 96, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#24406a'); gr.addColorStop(1, '#8aa6c4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#eef3f8'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(40, 50, 80, 70); g.quadraticCurveTo(110, 60, w, 66); g.lineTo(w, h); g.fill();
      g.fillStyle = '#2c5a44'; for (const x of [20, 34, 96]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 9, 70); g.lineTo(x - 9, 70); g.fill(); }
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(100, 22, 8, 0, 7); g.fill();
    });
  }

  function buildWindow(L, side, at) {
    const f = group(L.root); const { pos, rot } = wallPlace(side, at); f.position.copy(pos); f.rotation.y = rot;
    const trim = mat(0xf3e7d0, { roughness: .5 });
    rbox(f, 0, .92, .1, 1.6, .08, .28, trim, .02);        // 窗台
    rbox(f, -.72, 1.68, .02, .08, 1.5, .14, trim, .02); rbox(f, .72, 1.68, .02, .08, 1.5, .14, trim, .02);
    rbox(f, 0, 2.43, .02, 1.52, .08, .14, trim, .02); rbox(f, 0, 1.68, .0, .05, 1.45, .06, trim, .01); rbox(f, 0, 1.68, .0, 1.4, .05, .06, trim, .01);
    // 窗外：夜空 + 雪
    const skyTex = canvasTex(256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1d3c'); gr.addColorStop(.7, '#3a5a86'); gr.addColorStop(1, '#6f8fb4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = Math.random(); g.fillRect(Math.random() * w, Math.random() * h * .7, 1.5, 1.5); } g.globalAlpha = 1;
      g.fillStyle = '#fff4cc'; g.beginPath(); g.arc(w * .7, h * .22, 18, 0, 7); g.fill(); g.fillStyle = '#0e1d3c'; g.beginPath(); g.arc(w * .7 + 8, h * .22 - 5, 15, 0, 7); g.fill();
      g.fillStyle = '#e8eef6'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(60, h * .72, 130, h * .82); g.quadraticCurveTo(200, h * .7, w, h * .78); g.lineTo(w, h); g.fill();
      g.fillStyle = '#28465a'; for (const [x, s] of [[30, 1], [70, .8], [190, 1.1], [228, .7]]) { g.beginPath(); g.moveTo(x, h * .62 - 30 * s); g.lineTo(x + 16 * s, h * .84); g.lineTo(x - 16 * s, h * .84); g.fill(); }
      g.fillStyle = '#ffd98a'; g.fillRect(118, h * .7, 10, 8); g.fillStyle = '#5a3d34'; g.beginPath(); g.moveTo(108, h * .7); g.lineTo(123, h * .62); g.lineTo(138, h * .7); g.fill();
    });
    const skyM = new T.MeshBasicMaterial({ map: skyTex, color: 0xffffff });
    const sky = add(f, new T.PlaneGeometry(2.4, 2.0), skyM, 0, 1.7, -.9, false); sky.receiveShadow = false;
    const glass = add(f, new T.PlaneGeometry(1.4, 1.45), new T.MeshPhysicalMaterial({ color: 0xbcd4ff, roughness: .05, transmission: 0, transparent: true, opacity: .12, metalness: 0 }), 0, 1.68, -.02, false);
    // 雪花
    const N = 70, posArr = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { posArr[i * 3] = (Math.random() - .5) * 1.8; posArr[i * 3 + 1] = .9 + Math.random() * 1.6; posArr[i * 3 + 2] = -.15 - Math.random() * .6; }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(posArr, 3));
    const snow = new T.Points(sg, new T.PointsMaterial({ map: dotTexture(32, .5), size: .07, color: 0xffffff, transparent: true, depthWrite: false, opacity: .95 }));
    f.add(snow);
    // 窗帘
    const cur = mat(0x9b2f33, { roughness: .95 });
    for (const x of [-1, 1]) {
      const c = add(f, new T.CylinderGeometry(.16, .26, 1.9, 10, 1, true, 0, Math.PI), cur, x * .92, 1.55, .12); c.rotation.y = x > 0 ? Math.PI : 0; c.material.side = T.DoubleSide;
      torus(f, x * .9, 1.35, .14, .14, .025, mat(0xe9c46e, { metalness: .6, roughness: .3 }), 12);
    }
    cyl(f, 0, 2.62, .14, .025, .025, 2.3, mat(0x6b4429), 8).rotation.z = Math.PI / 2;
    L.windows.push({ skyM, snow, posArr });
  }

  function buildFire(L, side, at) {
    const f = group(L.root); const { pos, rot } = wallPlace(side, at); f.position.copy(pos); f.rotation.y = rot;
    const brick = canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#7a3a2c'; g.fillRect(0, 0, w, w);
      for (let r = 0; r < 12; r++) for (let c = 0; c < 6; c++) { const x = c * 46 + (r % 2) * 23 - 10, y = r * 22; g.fillStyle = `hsl(${10 + (r * c) % 9},${40 + (r + c) % 15}%,${32 + (r * 7 + c * 3) % 10}%)`; g.fillRect(x + 2, y + 2, 42, 18); }
    });
    const bm = new T.MeshStandardMaterial({ map: brick, roughness: .95 });
    rbox(f, 0, .62, .22, 1.62, 1.24, .44, bm, .03);
    rbox(f, 0, 1.3, .27, 1.86, .12, .58, mat(0xe9dcc4, { roughness: .5 }), .03);
    const hole = rbox(f, 0, .42, .43, .86, .72, .1, mat(0x161010, { roughness: 1 }), .04);
    rbox(f, 0, .04, .55, 1.4, .08, .3, mat(0x5e5a58, { roughness: .8 }), .02);
    for (const [x, r] of [[-.15, .3], [.12, -.4]]) { const l = cyl(f, x, .12, .4, .06, .06, .5, mat(0x5a3a24), 8); l.rotation.z = Math.PI / 2; l.rotation.y = r; }
    const flames = [];
    for (let i = 0; i < 4; i++) { const s = glowSprite(i % 2 ? 0xff9a3a : 0xffd06a, .5, .9); s.position.set(-.18 + i * .12, .3, .44); f.add(s); flames.push(s); }
    const light = new T.PointLight(0xff9a4a, 7, 6, 1.6); light.position.set(0, .6, .9); f.add(light);
    // 壁炉台上：袜子、蜡烛、花环
    const gar = []; for (let i = 0; i <= 20; i++) gar.push(new T.Vector3(-.9 + i * .09, 1.22 - Math.sin(i / 20 * Math.PI * 3) ** 2 * .1, .58));
    add(f, new T.TubeGeometry(new T.CatmullRomCurve3(gar), 60, .05, 6), mat(0x2b7a49, { flatShading: true, roughness: .9 }));
    const bulbs = [];
    for (let i = 0; i < 7; i++) { const c = [0xffcf5a, 0xff6a5a, 0x7fd6ff][i % 3]; const s = glowSprite(c, .18, .8); s.position.set(-.8 + i * .27, 1.17, .63); f.add(s); bulbs.push(s); }
    for (const [x, c] of [[-.5, 0xc8312f], [.1, 0x2f8552], [.6, 0xc8312f]]) {
      const s = group(f, x, 1.08, .6);
      rbox(s, 0, -.15, 0, .16, .3, .06, mat(c, { roughness: 1 }), .03); rbox(s, .05, -.3, 0, .22, .1, .07, mat(c, { roughness: 1 }), .04);
      rbox(s, 0, 0, 0, .19, .07, .08, mat(0xf6f2ea, { roughness: 1 }), .03);
    }
    for (const x of [-.75, .75]) { cyl(f, x, 1.45, .3, .035, .035, .2, mat(0xf3ead6)); const fl = glowSprite(0xffc46a, .25, .9); fl.position.set(x, 1.6, .3); f.add(fl); flames.push(fl); }
    L.fire.push({ light, flames, bulbs });
  }

  function buildSofa(L, side, at) {
    const f = group(L.root); const { pos, rot } = wallPlace(side, at); f.position.copy(pos); f.rotation.y = rot;
    const fab = mat(L.lv.theme === 'red' || L.lv.theme === 'gold' ? 0x3f6e8a : 0xa8463f, { roughness: .95 });
    rbox(f, 0, .3, .5, 1.9, .34, .8, fab, .12);
    rbox(f, 0, .72, .16, 1.9, .7, .26, fab, .12);
    for (const x of [-.98, .98]) rbox(f, x, .48, .5, .24, .5, .86, fab, .1);
    for (const x of [-.45, .45]) rbox(f, x, .52, .5, .82, .14, .66, fab, .07);
    const p1 = rbox(f, -.6, .7, .34, .38, .36, .14, mat(0xf0dfb8, { roughness: 1 }), .07); p1.rotation.z = .2;
    const p2 = rbox(f, .62, .7, .34, .36, .34, .14, mat(0x2f8552, { roughness: 1 }), .07); p2.rotation.z = -.2;
  }

  function buildLamp(L, x, z) {
    const f = group(L.root, x, 0, z);
    cyl(f, 0, .02, 0, .2, .22, .04, mat(0x3a2a20), 16); cyl(f, 0, .8, 0, .025, .025, 1.6, mat(0x3a2a20), 8);
    const shade = cyl(f, 0, 1.6, 0, .18, .3, .32, new T.MeshStandardMaterial({ color: 0xffe6b8, emissive: 0xffc070, emissiveIntensity: .7, roughness: .9, side: T.DoubleSide }), 18);
    shade.castShadow = false;
    const l = new T.PointLight(0xffc98a, 4, 5, 1.6); l.position.set(0, 1.45, 0); f.add(l);
  }

  function buildShelf(L, x) {
    const f = group(L.root, x, 0, ROOM.z0 + .25);
    const wood = mat(0x6e4429, { roughness: .7 });
    rbox(f, 0, 1.1, 0, 1.1, 2.2, .4, wood, .03);
    const cols = [0xc8312f, 0x2f6d55, 0xe0a43c, 0x3f6ea0, 0xf0e2c8, 0x7a3a8a];
    for (let r = 0; r < 4; r++) {
      rbox(f, 0, .3 + r * .5 - .22, .05, 1.0, .03, .36, mat(0x4f301d), .01);
      let bx = -.44;
      while (bx < .4) { const w = .06 + ((r * 7 + bx * 50) % 5) * .012, h = .28 + ((r * 3 + bx * 30) % 4) * .03; rbox(f, bx + w / 2, .3 + r * .5 - .2 + h / 2, .08, w, h, .26, mat(cols[Math.abs(Math.round(bx * 40 + r)) % cols.length], { roughness: .8 }), .01); bx += w + .01; }
    }
    const g = makeGift(0xe9b949, 0xc23a3a, .2); g.position.set(.25, 2.2, 0); f.add(g);
  }

  function buildBunk(L) {
    const f = group(L.root, ROOM.x0 + .55, 0, 1.5);
    const wood = mat(0x8a5a36, { roughness: .7 });
    for (const [x, z] of [[-.45, -1.0], [.45, -1.0], [-.45, 1.0], [.45, 1.0]]) rbox(f, x, .9, z, .08, 1.8, .08, wood, .02);
    for (const y of [.35, 1.35]) {
      rbox(f, 0, y, 0, .95, .1, 2.0, wood, .03);
      rbox(f, 0, y + .11, 0, .85, .14, 1.9, mat(0xf3ede2, { roughness: 1 }), .05);
      rbox(f, 0, y + .2, .25, .87, .08, 1.4, mat(y < 1 ? 0x3f6ea0 : 0xc8312f, { roughness: 1 }), .05);
      rbox(f, 0, y + .24, -.75, .5, .1, .3, mat(0xffffff, { roughness: 1 }), .05);
    }
    f.rotation.y = 0;
  }

  function buildToys(L) {
    const f = group(L.root, ROOM.x1 - .6, 0, 1.8);
    rbox(f, 0, .3, 0, .6, .6, .9, mat(0xe0a43c, { roughness: .7 }), .05);
    rbox(f, 0, .62, 0, .66, .06, .96, mat(0xc8312f, { roughness: .7 }), .03);
    const cols = [0xc8312f, 0x3f6ea0, 0x2f8552, 0xe9c46e];
    for (let i = 0; i < 6; i++) { const b = rbox(L.root, ROOM.x1 - 1.1 + (i % 3) * .2, .09 + Math.floor(i / 3) * .18, 1.1 + (i % 2) * .15, .17, .17, .17, mat(cols[i % 4], { roughness: .6 }), .02); b.rotation.y = i; }
  }

  // ---------- 脚印、嘎吱地板 ----------
  function buildSteps(L, state) {
    const { route } = state, lv = L.lv;
    const stepTex = geo('stepTex', () => canvasTex(64, 96, (g) => {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 34, 17, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 78, 13, 14, 0, 0, 7); g.fill();
    }));
    const stepGeo = geo('stepGeo', () => new T.PlaneGeometry(.13, .19));
    let k = 0;
    for (let s = .45; s < route.L - .6; s += .34, k++) {
      const p = route.at(s), side = k % 2 ? 1 : -1;
      const m = new T.Mesh(stepGeo, new T.MeshBasicMaterial({ map: stepTex, color: 0xffe9b0, transparent: true, opacity: .4, depthWrite: false }));
      m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, p.dir + Math.PI, 0);
      m.position.set(p.x + Math.cos(p.dir) * .1 * side, .016, p.z - Math.sin(p.dir) * .1 * side);
      L.root.add(m); L.steps.push({ m, s });
    }
    // 嘎吱地板：颜色发旧、带几道弯弯的“吱”纹
    const creakTex = geo('creakTex', () => canvasTex(128, 64, (g, w, h) => {
      g.fillStyle = '#5c3a22'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, w, h / 2);
      g.strokeStyle = '#ffd36a'; g.lineWidth = 4; g.lineCap = 'round';
      for (const x of [34, 64, 94]) { g.beginPath(); for (let y = 10; y <= 54; y += 2) g.lineTo(x + Math.sin(y * .45) * 6, y); g.stroke(); }
    }));
    for (const [a, b] of lv.creaks || []) {
      const planks = [];
      for (let s = a * route.L; s <= b * route.L + .01; s += .2) {
        const p = route.at(s);
        const m = add(L.root, geo('plank', () => new T.BoxGeometry(.7, .03, .19)), new T.MeshStandardMaterial({ map: creakTex, roughness: .8 }), p.x, .015, p.z, false);
        m.rotation.y = p.dir; planks.push(m);
      }
      L.creaks.push({ planks, shake: 0 });
    }
  }

  // ---------- 相机 ----------
  const cam = { base: new T.Vector3(0, .4, -1.1), target: new T.Vector3(0, .4, -1.1), dir: new T.Vector3(0, .92, 1).normalize(), dist: 14, focus: new T.Vector3(), zoom: 1, shake: 0 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const pts = [[ROOM.x0 - .15, -.3, ROOM.z1 + .05], [ROOM.x1 + .15, -.3, ROOM.z1 + .05], [ROOM.x0 - .15, ROOM.h, ROOM.z0], [ROOM.x1 + .15, ROOM.h, ROOM.z0], [ROOM.x0 - .15, ROOM.h, -1], [ROOM.x1 + .15, ROOM.h, -1]].map(p => new T.Vector3(...p));
    // 竖屏：整个房间刚好塞进 HUD 和按钮之间
    const a = w / h, top = a < .6 ? .11 : .1, bottom = a < .6 ? .13 : .14;
    cam.target.set(0, .4, -1.1);
    const up = new T.Vector3(), v = new T.Vector3();
    for (let k = 0; k < 4; k++) {
      cam.dist = fitDistance(camera, cam.target, cam.dir, pts, { mx: -.025, top, bottom });
      let y0 = 9, y1 = -9; for (const q of pts) { v.copy(q).project(camera); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const want = ((-1 + 2 * bottom) + (1 - 2 * top)) / 2, mid = (y0 + y1) / 2;
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      cam.target.addScaledVector(up, (mid - want) * cam.dist * Math.tan(camera.fov * Math.PI / 360));
    }
    cam.base = cam.target.clone();
  }

  // ---------- 每帧 ----------
  const tmp = new T.Vector3();
  function frame(dt, s, v) {
    if (!level) return;
    const L = level, lv = s.lv, t = v.time;
    const p = s.route.at(s.s);
    // 圣诞老人
    const sr = L.santa.root;
    sr.position.x = damp(sr.position.x, p.x, 30, dt); sr.position.z = damp(sr.position.z, p.z, 30, dt);
    const camYaw = Math.atan2(camera.position.x - sr.position.x, camera.position.z - sr.position.z);
    let eyeTo = 0;
    const awake = s.watchers.findIndex(w => !carriesLight(w) && w.phase !== 'sleep');
    if (awake >= 0) { L.watchers[awake].anchor.getWorldPosition(tmp); eyeTo = clamp((tmp.x - sr.position.x) / 2, -1, 1); }
    const won = s.status === 'won';
    L.santa.update(dt, { walk: v.walking, dir: p.dir, camYaw, eyeTo, scared: s.status === 'caught' || v.scared, reveal: s.status === 'caught' || (won && v.endT > .9), happy: won, away: Math.sign(sr.position.x - lv.target[0]) || 1, wobble: v.wobble, speedK: s.stumble > 0 ? .4 : 1 });
    if (won) {
      // 礼物从圣诞老人手里抛到树下
      const g = L.santa.gift; g.visible = true;
      const k = clamp(v.endT / .8, 0, 1), e = 1 - (1 - k) ** 2;
      const dx = sr.position.x - lv.target[0], dz = sr.position.z - lv.target[1], d = Math.hypot(dx, dz) || 1;
      const gx = lv.target[0] + dx / d * .95 - sr.position.x, gz = lv.target[1] + dz / d * .95 - sr.position.z;
      g.position.set(gx * e, .45 * (1 - k) + Math.sin(k * Math.PI) * .8, .1 + (gz - .1) * e);
      g.rotation.y = k * 5;
      if (k >= 1 && !L.dropped) { L.dropped = true; fx.burst(gx + sr.position.x, .3, gz + sr.position.z, [0xffd65a, 0xfff3dc], 18, { speed: 1.4, up: 2 }); }
    }
    // 看守
    lv.watchers.forEach((w, i) => {
      const sw = s.watchers[i], obj = L.watchers[i];
      const shock = s.status === 'caught' && s.caughtBy === i;
      if (w.type === 'soldier') {
        obj.update(s);
      } else if (w.type === 'torch') {
        const a = torchAngle(w, s.beamTime);
        // rules 的角度在世界坐标里；手电模型挂在 root 下，root 没有旋转，直接用相对位置
        obj.update(dt, { angle: a, half: w.half, alarm: sw.exposure > 0 || shock, shock });
      } else {
        const mode = s.status === 'ready' ? (v.demoPhase || 'sleep') : sw.phase;
        obj.update(dt, { mode: shock ? 'look' : mode, t, shock, eyeX: 0 });
        if (lv.clock && obj.kid) {
          const distracted = !shock && secondsActive(lv.clock,s.beamTime)>0;
          const yaw = distracted ? Math.sign(lv.clock.x - w.at)*1.05 : 0;
          obj.kid.head.rotation.y = damp(obj.kid.head.rotation.y,yaw,14,dt);
        }
      }
    });
    for (const update of L.toyUpdates) update(s);
    // 小火车
    if (L.train) L.train.update(dt, s.status === 'ready' ? (lv.train.start + t * lv.train.speed / 11) % 1 : s.trainU, { ring: s.bumpCd > 1.6 });
    // 小猫
    if (L.cat) {
      L.cat.update(dt, { meter: s.catMeter / lv.cat.fill, swipe: s.catSwipe, face: Math.atan2(sr.position.x - lv.cat.x, sr.position.z - lv.cat.z) });
      L.catRing.material.opacity = .1 + (s.catMeter / lv.cat.fill) * .4;
    }
    // 脚印：走过的淡掉
    for (const st of L.steps) st.m.material.opacity = damp(st.m.material.opacity, st.s < s.s ? 0 : .42, 6, dt);
    // 饼干
    L.cookies.forEach((c, i) => {
      if (s.cookies[i]) { c.taken = Math.min(1, c.taken + dt * 3); c.root.scale.setScalar(Math.max(.001, 1 + Math.sin(c.taken * Math.PI) * .5 - c.taken)); c.root.position.y = c.taken * .5; }
      c.glow.material.opacity = .25 + .15 * Math.sin(t * 3 + i);
    });
    // 嘎吱地板抖动
    L.creaks.forEach(c => { c.shake = Math.max(0, c.shake - dt * 3); c.planks.forEach((m, k) => { m.position.y = .015 + Math.sin(t * 50 + k) * .012 * c.shake; }); });
    // 真圣诞树
    L.big.update(dt, { joy: s.status === 'won' && v.endT > .7 });
    // 壁炉、窗、雪
    L.fire.forEach(f => {
      const fl = .8 + .2 * Math.sin(t * 13) * Math.sin(t * 7.3) + .1 * Math.sin(t * 23);
      f.light.intensity = 6.5 * fl;
      f.flames.forEach((s2, k) => { s2.scale.set(.35 + .12 * Math.sin(t * 9 + k * 2), .5 + .2 * Math.sin(t * 11 + k), 1); });
      f.bulbs.forEach((b, k) => b.material.opacity = .4 + .4 * Math.sin(t * 2.5 + k));
    });
    const dawn = clamp(1 - (lv.time + s.bonus - s.t) / 8, 0, 1) * (s.status === 'playing' || s.status === 'dawn' ? 1 : 0);
    L.windows.forEach(w => {
      for (let i = 0; i < w.posArr.length; i += 3) { w.posArr[i + 1] -= dt * (.25 + (i % 7) * .03); w.posArr[i] += Math.sin(t + i) * dt * .05; if (w.posArr[i + 1] < .9) w.posArr[i + 1] = 2.5; }
      w.snow.geometry.attributes.position.needsUpdate = true;
      w.skyM.color.setRGB(1 + dawn * .6, 1 + dawn * .25, 1 - dawn * .1);
    });
    hemi.intensity = 1.05 + dawn * .8; hemi.color.setRGB(.62 + dawn * .38, .69 + dawn * .2, .88 - dawn * .2);
    fx.update(dt);

    // 相机：轻轻跟着圣诞老人；结局时推近
    const focus = cam.focus;
    if (s.status === 'won') focus.set(lerp(sr.position.x, lv.target[0], .5), 1.0, lerp(sr.position.z, lv.target[1], .5));
    else if (s.status === 'caught') focus.set(sr.position.x, 1.3, sr.position.z);
    else focus.set(cam.base.x + sr.position.x * .12, cam.base.y, cam.base.z + (sr.position.z + 1.1) * .1);
    const zoomTo = s.status === 'won' ? .58 : s.status === 'caught' ? .6 : (v.zoom || 1);
    cam.zoom = damp(cam.zoom, zoomTo, s.status === 'playing' || s.status === 'ready' ? 3 : 2.2, dt);
    if (!cam.cur) cam.cur = focus.clone();
    cam.cur.x = damp(cam.cur.x, focus.x, 2.5, dt); cam.cur.y = damp(cam.cur.y, focus.y, 2.5, dt); cam.cur.z = damp(cam.cur.z, focus.z, 2.5, dt);
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
    camera.position.copy(cam.cur).addScaledVector(cam.dir, cam.dist * cam.zoom);
    camera.position.x += Math.sin(t * 40) * cam.shake * .06; camera.position.y += Math.cos(t * 33) * cam.shake * .05;
    camera.lookAt(cam.cur);
    renderer.render(scene, camera);
  }

  // 3D 点 → 画布上的像素坐标
  function screenOf(obj, dy = 0) {
    obj.getWorldPosition(tmp); tmp.y += dy; tmp.project(camera);
    return { x: (tmp.x * .5 + .5) * canvas.clientWidth, y: (-tmp.y * .5 + .5) * canvas.clientHeight, ok: tmp.z < 1 };
  }
  function screenAt(x, y, z) { tmp.set(x, y, z).project(camera); return { x: (tmp.x * .5 + .5) * canvas.clientWidth, y: (-tmp.y * .5 + .5) * canvas.clientHeight }; }

  return {
    renderer, scene, camera, load, frame, resize, screenOf, screenAt,
    get level() { return level; },
    shake(k = 1) { cam.shake = Math.max(cam.shake, k); },
    creak() { level?.creaks.forEach(c => c.shake = 1); },
    burst(x, y, z, color, n, opts) { fx.burst(x, y, z, color, n, opts); },
    snapCamera() { cam.cur = null; cam.zoom = 1; },
  };
}

// ---------- 粒子：金色星星、彩纸 ----------
function makeFx(scene) {
  const pool = [];
  const tex = dotTexture(32, .3);
  for (let i = 0; i < 90; i++) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
    s.visible = false; scene.add(s); pool.push({ s, v: new T.Vector3(), life: 0, max: 1 });
  }
  let k = 0;
  return {
    burst(x, y, z, color, n = 16, { speed = 2, up = 2, size = .14, life = .9 } = {}) {
      for (let i = 0; i < n; i++) {
        const p = pool[k++ % pool.length];
        p.s.visible = true; p.s.position.set(x, y, z); p.s.material.color.set(Array.isArray(color) ? color[i % color.length] : color);
        const a = Math.random() * Math.PI * 2, r = speed * (.4 + Math.random() * .6);
        p.v.set(Math.cos(a) * r, up * (.5 + Math.random()), Math.sin(a) * r); p.life = p.max = life * (.7 + Math.random() * .6); p.size = size * (.6 + Math.random() * .8);
      }
    },
    update(dt) {
      for (const p of pool) {
        if (p.life <= 0) { if (p.s.visible) p.s.visible = false; continue; }
        p.life -= dt; p.v.y -= 4 * dt; p.s.position.addScaledVector(p.v, dt);
        if (p.s.position.y < .03) { p.s.position.y = .03; p.v.y *= -.3; p.v.x *= .7; p.v.z *= .7; }
        const k = p.life / p.max; p.s.material.opacity = Math.min(1, k * 2); p.s.scale.setScalar(p.size * (.5 + k * .5));
      }
    },
  };
}
