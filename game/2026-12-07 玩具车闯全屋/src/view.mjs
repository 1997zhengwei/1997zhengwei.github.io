// Everything you see: the room, the toy track, the cars, sparks and flames, and the chase camera.
import { GIANT,hoopInPlay } from './rules.mjs';
import * as THREE from 'three';
import { applyCartoonGrade } from './grade.mjs';
import { buildProp, obstacleModel, vacuumModel, mat, mesh, rbox } from './props.mjs';
import { carModel } from './cars.mjs';
import { frameAt, worldAt, wrap, DS } from './track.mjs';

const TIER_COL = ['#dfe9ff', '#4fb8ff', '#ff9a2e', '#c65bff'];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

// ---------- track mesh ----------
function trackGeometry(F, room) {
  const th = 0.28, railH = 0.42, railW = 0.24;
  const gapAt = new Uint8Array(F.n);
  for (const [a, b] of F.gaps) { for (let q = 0; q < F.n; q++) { const s = q * DS, x = wrap(s - a, F.L), l = wrap(b - a, F.L); if (x < l) gapAt[q] = 1; } }
  // Contiguous runs without gaps.
  const runs = []; let start = gapAt.indexOf(1) === -1 ? 0 : (gapAt.findIndex((g, i) => g && !gapAt[(i + 1) % F.n]) + 1) % F.n;
  let cur = null;
  for (let k = 0; k <= F.n; k++) {
    const q = (start + k) % F.n;
    if (!gapAt[q] && k < F.n) { if (!cur) cur = [q]; cur.push(q); }
    else if (cur) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  const deck = { pos: [], uv: [], idx: [] }, rail = { pos: [], uv: [], idx: [] };
  const P = (q, a, b) => { // point at sample q, a along R, b along U
    return [F.px[q] + F.rx[q] * a + F.ux[q] * b, F.py[q] + F.ry[q] * a + F.uy[q] * b, F.pz[q] + F.rz[q] * a + F.uz[q] * b];
  };
  function strip(buf, run, prof, uAcross) {
    // prof(q) -> [[a0,b0],[a1,b1]]: one face segment of the cross-section.
    const base = buf.pos.length / 3;
    run.forEach((q, k) => {
      const [[a0, b0], [a1, b1]] = prof(q);
      buf.pos.push(...P(q, a0, b0), ...P(q, a1, b1));
      const v = (q * DS) / 4;
      buf.uv.push(uAcross ? 0 : 0, v, uAcross ? 1 : 1, v);
      if (k) { const i = base + (k - 1) * 2; buf.idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    });
  }
  for (const run of runs) {
    const hw = q => F.w[q] / 2;
    strip(deck, run, q => [[-hw(q), 0], [hw(q), 0]], true);
    strip(deck, run, q => [[hw(q), -th], [-hw(q), -th]], true);
    for (const s of [1, -1]) {
      const segs = s > 0
        ? [q => [[hw(q), 0], [hw(q), railH]], q => [[hw(q), railH], [hw(q) + railW, railH]], q => [[hw(q) + railW, railH], [hw(q) + railW, -th]], q => [[hw(q) + railW, -th], [hw(q), -th]]]
        : [q => [[-hw(q), railH], [-hw(q), 0]], q => [[-hw(q) - railW, railH], [-hw(q), railH]], q => [[-hw(q) - railW, -th], [-hw(q) - railW, railH]], q => [[-hw(q), -th], [-hw(q) - railW, -th]]];
      for (const sg of segs) strip(rail, run, sg, false);
    }
    // End caps where the track stops at a jump.
    if (run.length < F.n) for (const q of [run[0], run[run.length - 1]]) {
      const base = deck.pos.length / 3, w = F.w[q] / 2 + railW;
      deck.pos.push(...P(q, -w, -th), ...P(q, w, -th), ...P(q, -w, 0), ...P(q, w, 0)); deck.uv.push(0, 0, 1, 0, 0, 0.05, 1, 0.05);
      deck.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  const make = b => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.idx); g.computeVertexNormals(); return g; };
  return { deck: make(deck), rail: make(rail), gapAt };
}
function deckTexture(color) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    for(const x of [0,w-9]){
      g.fillStyle='#fff4d5';g.fillRect(x,0,9,h);
      g.fillStyle='#ff5942';for(let i=0;i<4;i++)g.fillRect(x,i*64,9,32);
      g.fillStyle='#0e294925';g.fillRect(x?x-6:9,0,6,h);
    }
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(w / 2 - 3, 30, 6, 70); g.fillRect(w / 2 - 3, 158, 6, 70);
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, 0, w, 3);
  }, true);
}

// ---------- outside the windows ----------
function skyTexture(night) {
  return canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night) { gr.addColorStop(0, '#2a2f6e'); gr.addColorStop(0.6, '#7a5ea8'); gr.addColorStop(1, '#f4a98a'); }
    else { gr.addColorStop(0, '#4aa8ff'); gr.addColorStop(0.7, '#bfe7ff'); gr.addColorStop(1, '#e8f7ff'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = night ? '#fff6c8' : '#ffffff';
    if (night) { g.beginPath(); g.arc(w * 0.78, h * 0.22, 18, 0, 7); g.fill(); for (let i = 0; i < 40; i++) { g.fillRect((i * 137) % w, (i * 53) % (h * 0.5), 2, 2); } }
    else for (const [x, y, s] of [[90, 60, 1], [300, 40, 1.3], [430, 80, 0.8]]) { for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 22 * s, y + (k % 2) * -8, 20 * s, 0, 7); g.fill(); } }
    g.fillStyle = night ? '#3b4f6b' : '#8fd18a'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.25, h * 0.62, w * 0.5, h * 0.78); g.quadraticCurveTo(w * 0.75, h * 0.6, w, h * 0.72); g.lineTo(w, h); g.fill();
    g.fillStyle = night ? '#2c3d55' : '#5bb36a';
    for (let i = 0; i < 9; i++) { const x = 30 + i * 58, y = h * 0.8 + (i % 3) * 6; g.beginPath(); g.arc(x, y - 22, 20, 0, 7); g.fill(); g.fillRect(x - 3, y - 6, 6, 20); }
    if (night) { g.fillStyle = '#ffd98a'; for (let i = 0; i < 6; i++) g.fillRect(60 + i * 80, h * 0.86, 8, 8); }
  });
}

function buildWalls(room, group) {
  const [x0, x1, z0, z1] = room.box, H = room.wallH, wallM = mat(room.wall, 0.8), base = mat('#ffffff', 0.6), frameM = mat('#ffffff', 0.45);
  const sky = new THREE.MeshBasicMaterial({ map: skyTexture(room.night), toneMapped: false });
  const frostMat = new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfeefa'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), toneMapped: false });
  const sides = {
    back: { len: x1 - x0, at: (c, y, w, h, d) => [x0 + (x1 - x0) / 2 + c, y, z0 - d], rotY: 0, along: x => x - (x0 + x1) / 2 },
    front: { len: x1 - x0, at: (c, y, w, h, d) => [x0 + (x1 - x0) / 2 + c, y, z1 + d], rotY: Math.PI, along: x => x - (x0 + x1) / 2 },
    left: { len: z1 - z0, at: (c, y, w, h, d) => [x0 - d, y, z0 + (z1 - z0) / 2 + c], rotY: Math.PI / 2, along: z => z - (z0 + z1) / 2 },
    right: { len: z1 - z0, at: (c, y, w, h, d) => [x1 + d, y, z0 + (z1 - z0) / 2 + c], rotY: -Math.PI / 2, along: z => z - (z0 + z1) / 2 }
  };
  for (const [name, sd] of Object.entries(sides)) {
    const wins = room.windows.filter(w => w.wall === name).map(w => ({ c: sd.along(w.x ?? w.z), y: w.y, w: w.w, h: w.h }));
    const L = sd.len, pieces = [];
    let cursor = -L / 2;
    for (const w of wins.sort((a, b) => a.c - b.c)) {
      pieces.push([cursor, w.c - w.w / 2, 0, H]);
      pieces.push([w.c - w.w / 2, w.c + w.w / 2, 0, w.y - w.h / 2]);
      pieces.push([w.c - w.w / 2, w.c + w.w / 2, w.y + w.h / 2, H]);
      cursor = w.c + w.w / 2;
    }
    pieces.push([cursor, L / 2, 0, H]);
    for (const [a, b, y0, y1] of pieces) {
      if (b - a < 0.01 || y1 - y0 < 0.01) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, y1 - y0, 1), wallM);
      m.position.set(...sd.at((a + b) / 2, (y0 + y1) / 2, 0, 0, 0.5)); m.rotation.y = sd.rotY; m.receiveShadow = true; m.userData.wall = true; group.add(m);
    }
    const bb = new THREE.Mesh(new THREE.BoxGeometry(L, 1.6, 0.6), base); bb.position.set(...sd.at(0, 0.8, 0, 0, -0.2)); bb.rotation.y = sd.rotY; bb.receiveShadow = true; group.add(bb);
    for (const w of wins) {
      const fr = new THREE.Group(); fr.position.set(...sd.at(w.c, w.y, 0, 0, 0)); fr.rotation.y = sd.rotY; group.add(fr);
      for (const [x, y, ww, hh] of [[0, w.h / 2, w.w + 1.6, 0.9], [0, -w.h / 2, w.w + 1.6, 0.9], [w.w / 2, 0, 0.9, w.h], [-w.w / 2, 0, 0.9, w.h], [0, 0, 0.5, w.h], [0, 0, w.w, 0.5]]) fr.add(mesh(new THREE.BoxGeometry(ww, hh, 1.4), frameM, x, y, 0, false));
      fr.add(mesh(new THREE.BoxGeometry(w.w + 3, 0.8, 2.4), frameM, 0, -w.h / 2 - 0.6, 1, false));
      const out = new THREE.Mesh(new THREE.PlaneGeometry(w.w * 2.6, w.h * 2.4), w.frosted ? frostMat : sky); out.position.set(0, 0, w.frosted ? -0.2 : -14); if (w.frosted) out.scale.set(0.38, 0.42, 1); fr.add(out);
    }
  }
  let floorM = mat(room.floor, 0.7);
  if (room.floorTiles) { // big, low-contrast tiles: reads as a kitchen floor without getting busy
    const tex = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = room.floorTiles[(x + y) % 2]; g.fillRect(x * 128, y * 128, 128, 128); } g.fillStyle = 'rgba(0,0,0,0.06)'; for (let k = 0; k <= 2; k++) { g.fillRect(k * 128 - 2, 0, 4, h); g.fillRect(0, k * 128 - 2, w, 4); } }, true);
    tex.repeat.set((x1 - x0) / 16, (z1 - z0) / 16);
    floorM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); floor.receiveShadow = true; group.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat('#ffffff', 0.9)); ceil.rotation.x = Math.PI / 2; ceil.position.set((x0 + x1) / 2, H, (z0 + z1) / 2); group.add(ceil);
}

// ---------- pads / finish / supports ----------
function padTexture(kind) {
  return canvasTex(128, 128, (g, w, h) => {
    if (kind === 'bounce') { g.fillStyle = '#ff6fb5'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 8; for (const r of [20, 40]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } return; }
    g.fillStyle = '#ffb21e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3a6'; for (const y of [10, 52, 94]) { g.beginPath(); g.moveTo(14, y + 30); g.lineTo(64, y); g.lineTo(114, y + 30); g.lineTo(114, y + 44); g.lineTo(64, y + 14); g.lineTo(14, y + 44); g.fill(); }
  });
}
const checker = canvasTex(64, 16, (g, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#1d1d24' : '#ffffff'; g.fillRect(x * 8, y * 8, 8, 8); } });

export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f3e9da');
  applyCartoonGrade(renderer, scene, { exposure: 1.08, groundBounce: '#f1dcc0', envIntensity: 0.42 });
  const camera = new THREE.PerspectiveCamera(64, 1, 0.3, 700);
  const hemi = new THREE.HemisphereLight('#fff5e6', '#d9b98f', 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d2', 2.3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.4;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#cfe6ff', 0.55); scene.add(rim);
  const headlight = new THREE.SpotLight('#fff4d0', 0, 40, 0.5, 0.5, 1.2); scene.add(headlight, headlight.target);

  let propMeshesAll = [], occluders = [], showerHead = null, tubDucks = null, gateObj = null, bubbles = null;
  const ray = new THREE.Raycaster(); window.__dbgCam = () => ({ camPos: camPos.toArray(), camUp: camUp.toArray(), camLook: camLook.toArray() });
  let roomGroup = null, R = null, F = null, carObjs = [], coinMesh = null, obstacleObjs = [], cat = null, vacuum = null, lampLight = null;
  let mode = 'title', shake = 0, lightsOff = 0, lightsWant = 0, orbit = 0;
  const camPos = v3(), camLook = v3(), camUp = new THREE.Vector3(0, 1, 0), tmp = v3(), tmp2 = v3();
  const fr = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] }, wp = [0, 0, 0];

  // Particles: sparks (small glowing cubes) and puffs (soft balls).
  const SPARKS = 260, PUFFS = 70;
  const sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshBasicMaterial({ toneMapped: false }), SPARKS);
  sparkMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SPARKS * 3), 3); sparkMesh.frustumCulled = false; scene.add(sparkMesh);
  const puffMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), PUFFS);
  puffMesh.frustumCulled = false; scene.add(puffMesh);
  const sparks = Array.from({ length: SPARKS }, () => ({ life: 0, p: v3(), v: v3(), c: new THREE.Color() })), puffs = Array.from({ length: PUFFS }, () => ({ life: 0, max: 1, p: v3(), v: v3(), s: 1 }));
  let si = 0, pi = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = v3(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  function spark(p, vel, color, life = 0.45) { const s = sparks[si = (si + 1) % SPARKS]; s.life = life; s.p.copy(p); s.v.copy(vel); s.c.set(color); }
  function puff(p, vel, size = 1, life = 0.8) { const s = puffs[pi = (pi + 1) % PUFFS]; s.life = s.max = life; s.p.copy(p); s.v.copy(vel); s.s = size; }

  function resize() {
    const w = canvas.clientWidth || 400, h = canvas.clientHeight || 580;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.userData.baseFov = w / h < 0.8 ? 72 : w / h < 1.2 ? 64 : 56; camera.fov = camera.userData.baseFov; camera.updateProjectionMatrix();
  }

  const marker = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: '#7cf2a5', transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.0, 40).rotateX(-Math.PI / 2), ringMat); ring.position.y = 0.04; ring.renderOrder = 2; marker.add(ring);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7cf2a5', transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false })); glow.position.y = 0.035; marker.add(glow);
  const arrow = new THREE.Group(); arrow.position.y = 1.9; marker.add(arrow);
  const arrowMesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#7cf2a5', emissive: '#2bd47a', emissiveIntensity: 0.9, roughness: 0.4 }));
  arrowMesh.castShadow = false; arrow.add(arrowMesh);
  const soapTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = (i * 47) % w, y = (i * 83) % h, r = 6 + (i % 4) * 4; g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(160,220,255,0.9)'; g.lineWidth = 2; g.stroke(); } }, true);
  function zoneMesh(z) {
    const pos = [], uv = [], idx = [], n = Math.ceil(z.len / DS), lift = z.kind === 'water' ? 0.42 : 0.03;
    for (let k = 0; k <= n; k++) {
      const s = z.s + k * DS, f = frameAt(F, s), hw = f.w / 2;
      const a = Math.max(-hw, z.d - z.w / 2), b = Math.min(hw, z.d + z.w / 2), shrink = Math.sin(Math.min(1, k / n) * Math.PI);
      const m0 = z.kind === 'water' ? a : z.d + (a - z.d) * (0.55 + 0.45 * shrink), m1 = z.kind === 'water' ? b : z.d + (b - z.d) * (0.55 + 0.45 * shrink);
      for (const d of [m0, m1]) pos.push(f.p[0] + f.R[0] * d + f.U[0] * lift, f.p[1] + f.R[1] * d + f.U[1] * lift, f.p[2] + f.R[2] * d + f.U[2] * lift);
      uv.push(0, k * DS / 3, 1, k * DS / 3);
      if (k) { const i = (k - 1) * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = z.kind === 'oil' ? new THREE.MeshStandardMaterial({ color: '#211f29', roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.88, depthWrite: false })
      : z.kind === 'soap' ? new THREE.MeshStandardMaterial({ map: soapTex, transparent: true, roughness: 0.3, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: '#6fcbff', transparent: true, opacity: 0.5, roughness: 0.06, metalness: 0.1, depthWrite: false });
    const o = new THREE.Mesh(geo, m); o.renderOrder = 2; o.receiveShadow = true; o.userData.zone = z.kind;
    return o;
  }
  function gateModel(w) {
    const g = new THREE.Group(), post = mat('#3d3d48', 0.4, 0.4), half = w / 2;
    for (const s of [-1, 1]) g.add(mesh(rbox(0.8, 6.2, 0.8, 0.2), post, s * (half + 0.7), 3.1, 0));
    g.add(mesh(rbox(w + 2.4, 1.4, 1.6, 0.3), mat('#e9eef5', 0.4, 0.3), 0, 6.4, 0));
    const tex = canvasTex(64, 64, (c, W, H) => { c.fillStyle = '#c7d2da'; c.fillRect(0, 0, W, H); c.fillStyle = '#9aa3ad'; for (let y = 0; y < H; y += 8) c.fillRect(0, y, W, 3); c.fillStyle = '#ffd23f'; c.fillRect(0, H - 10, W, 10); c.fillStyle = '#2b2b33'; for (let x = -10; x < W; x += 14) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 7, H - 10); c.lineTo(x + 14, H - 10); c.lineTo(x + 7, H); c.fill(); } }, true);
    tex.repeat.set(2, 2);
    const panels = [];
    for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(half - 0.1, 5.2, 0.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.3 }), s * half / 2, 2.8, 0); g.add(p); panels.push(p); }
    const lamps = [];
    for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#ff2020', emissiveIntensity: 0 }), s * (half + 0.7), 6.5, 0.8); g.add(l); lamps.push(l); }
    g.userData = { panels, lamps, half };
    return g;
  }
  function makeBubbles() {
    const N = 26, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2, depthWrite: false }), N);
    m.userData.seeds = Array.from({ length: N }, (_, i) => ({ x: -45 + (i * 37) % 90, z: -38 + (i * 53) % 76, s: 0.5 + (i % 4) * 0.35, sp: 1.2 + (i % 5) * 0.5, ph: i * 1.7 }));
    m.frustumCulled = false; return m;
  }
  // Rooms never change, so each is built once and kept; only the cars are rebuilt per race.
  const built = {};
  let carGroup = new THREE.Group(); scene.add(carGroup);
  function disposeCars() {
    scene.remove(carGroup);
    carGroup.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material && o.material.name === 'paint') o.material.dispose(); } });
    carGroup = new THREE.Group(); scene.add(carGroup);
  }
  function setRace(race) {
    R = race; F = race.F; const room = race.room;
    if (roomGroup) scene.remove(roomGroup);
    disposeCars();
    const kept = built[room.id];
    if (kept) { roomGroup = kept.group; cat = kept.cat; lampLight = kept.lamp; obstacleObjs = kept.obstacles; coinMesh = kept.coins; vacuum = kept.vacuum; propMeshesAll = kept.propMeshes; occluders = kept.occluders; showerHead = kept.showerHead; tubDucks = kept.tubDucks; gateObj = kept.gateObj; bubbles = kept.bubbles; scene.add(roomGroup); }
    else buildRoom(room);
    carObjs = R.cars.map(c => { const m = carModel(c.look); carGroup.add(m); return m; });
    // Your car: a glowing ring on the deck and a bobbing arrow overhead, so it never gets lost in the pack.
    carObjs[0].add(marker); marker.position.set(0, 0, 0);
    roomLights(room);
    lightsOff = lightsWant = 0;
    snap();
  }
  function buildRoom(room) {
    roomGroup = new THREE.Group(); scene.add(roomGroup);
    buildWalls(room, roomGroup);
    // Furniture.
    const solids = [];
    cat = null; lampLight = null; showerHead = null; tubDucks = null; gateObj = null;
    const propMeshes = [];
    for (const o of room.props) {
      const g = buildProp(o); if (!g) continue; roomGroup.add(g);
      if (o.type !== 'rug') g.traverse(m => { if (m.isMesh) { m.userData.owner = o.type; propMeshes.push(m); } });
      if (o.type === 'cat') cat = g;
      if (o.type === 'shower') showerHead = g.userData.head;
      if (o.type === 'tubducks') tubDucks = g.userData.bob;
      if (g.userData.lamp) lampLight = g.userData.lamp;
      for (const s of g.userData.solid || []) solids.push([s[0] + o.x, s[1] + o.x, s[2], s[3] + o.z, s[4] + o.z]);
    }
    // Track.
    const tg = trackGeometry(F, room);
    const deckM = new THREE.MeshStandardMaterial({ map: deckTexture(room.track), roughness: 0.42, metalness: 0.04 });
    const railM = mat(room.rail, 0.42);
    const deck = new THREE.Mesh(tg.deck, deckM), rails = new THREE.Mesh(tg.rail, railM);
    for (const m of [deck, rails]) { m.castShadow = true; m.receiveShadow = true; roomGroup.add(m); }
    // Pillars down to whatever is underneath.
    const pillarM = mat(room.rail, 0.5), footM = mat('#ffffff', 0.5);
    const pillarGeo = new THREE.CylinderGeometry(0.28, 0.28, 1, 10), footGeo = new THREE.CylinderGeometry(0.75, 0.85, 0.25, 16);
    for (let q = 0; q < F.n; q += 36) {
      if (F.loop[q] || tg.gapAt[q] || F.uy[q] < 0.8) continue;
      const bx = F.px[q] - F.ux[q] * 0.3, by = F.py[q] - F.uy[q] * 0.3, bz = F.pz[q] - F.uz[q] * 0.3;
      let base = 0; for (const s of solids) if (bx > s[0] && bx < s[1] && bz > s[3] && bz < s[4] && s[2] < by) base = Math.max(base, s[2]);
      const h = by - base; if (h < 0.9) continue;
      for (const side of [-1, 1]) {
        const x = bx + F.rx[q] * side * (F.w[q] / 2 - 0.4), z = bz + F.rz[q] * side * (F.w[q] / 2 - 0.4);
        const p = new THREE.Mesh(pillarGeo, pillarM); p.scale.y = h; p.position.set(x, base + h / 2, z); p.castShadow = true; roomGroup.add(p);
        const f = new THREE.Mesh(footGeo, footM); f.position.set(x, base + 0.12, z); f.receiveShadow = true; roomGroup.add(f);
      }
    }
    // Loop: a ring of struts so the loop reads as one toy piece.
    // Finish arch and grid.
    const fin = new THREE.Group(); orient(fin, 0, 0, 0); roomGroup.add(fin);
    const w0 = frameAt(F, 0).w;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w0, 0.9), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6 }));
    strip.rotation.x = -Math.PI / 2; strip.position.y = 0.02; fin.add(strip); checker.wrapS = THREE.RepeatWrapping; checker.repeat.set(w0 / 2, 1);
    for (const sx of [-1, 1]) fin.add(mesh(rbox(0.5, 4.2, 0.5, 0.2), mat('#ffffff', 0.5), sx * (w0 / 2 + 0.6), 2.1, 0));
    const ban = mesh(rbox(w0 + 1.7, 1, 0.4, 0.15), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6 }), 0, 4.4, 0); fin.add(ban);
    for (const sx of [-1, 1]) fin.add(mesh(new THREE.SphereGeometry(0.45, 14, 10), mat('#ff5d73', 0.45), sx * (w0 / 2 + 0.6), 4.9, 0));
    // Collectible stunt rings. Each room has its own icing colour.
    const icing={kitchen:'#ff5087',bedroom:'#b188ff',living:'#ed551e',bathroom:'#08cab3',garage:'#e53935'}[room.id];
    const sugar=mat('#fffbdc',.28,0,{emissive:'#ffd878',emissiveIntensity:.9});
    roomGroup.userData.hoops=R.hoops.map((gate,i)=>{
      const hoop=new THREE.Group();orient(hoop,gate.s,gate.d,gate.y);roomGroup.add(hoop);
      hoop.add(mesh(new THREE.TorusGeometry(1.31,.139,9,40),mat('#ffae14',.25,.13,{emissive:'#ff970f',emissiveIntensity:.44})));
      hoop.add(mesh(new THREE.TorusGeometry(1.31,.10,8,40),mat(icing,.28),0,0,-.085));
      const beads=new THREE.InstancedMesh(new THREE.SphereGeometry(.06,8,6),sugar,16);
      for(let j=0;j<16;j++)beads.setMatrixAt(j,new THREE.Matrix4().makeTranslation(1.31*Math.cos(j*Math.PI/8),1.31*Math.sin(j*Math.PI/8),-.18));
      hoop.add(beads);
      const mark=new THREE.Group();orient(mark,gate.s-6,gate.d,.038);roomGroup.add(mark);
      for(let j=0;j<2;j++)for(const side of [-1,1]){
        const stripe=mesh(new THREE.BoxGeometry(.78,.022,.182),sugar,.32*side,0,j*.44,false);
        stripe.rotation.y=side*.55;mark.add(stripe);
      }
      return {hoop,mark,beads};
    });
    // Wind-up spectators in a trackside toy grandstand.
    const stand=new THREE.Group(); orient(stand,-6.9,4.45,0); roomGroup.add(stand);
    stand.add(mesh(rbox(1.7,.51,5.85,.14,1),mat('#13518b'),0,-.11,0));
    stand.add(mesh(rbox(1.76,.11,5.8,.035,1),sugar,0,.14,0));
    roomGroup.userData.fans=[];
    for(let i=0;i<4;i++){
      const toy=new THREE.Group(),c=mat(['#ff9b18','#15c199','#fd5579','#4c59e0'][i],.4);
      toy.position.set(0,.2,i*1.36-2.05);toy.scale.setScalar(.87);stand.add(toy);roomGroup.userData.fans.push(toy);
      toy.add(mesh(rbox(.7,.64,.7,.14,1),c,0,.37,0));
      toy.add(mesh(rbox(.85,.76,.97,.21,2),mat('#ffe1ad'),0,.95,0));
      toy.add(mesh(rbox(.96,.19,1.04,.08,1),c,0,1.29,0));
      toy.add(mesh(new THREE.SphereGeometry(.46,14,10,0,Math.PI*2,0,Math.PI/2),c,0,1.34,0));
      toy.add(mesh(new THREE.SphereGeometry(.105,8,6),sugar,0,1.79,0));
      for(const side of [-1,1]){
        toy.add(mesh(new THREE.SphereGeometry(.067,8,6),mat('#211f35'),.423,1,side*.209));
        const arm=mesh(rbox(.27,.78,.23,.05,1),c,.06,.66,side*.493);arm.rotation.x=side*.62;toy.add(arm);
      }
      toy.add(mesh(new THREE.TorusGeometry(.11,.026,5,10,Math.PI).rotateZ(Math.PI).rotateY(Math.PI/2),mat('#372443'),.43,.877,0));
    }
    // Accessorise the little pit crew for this room.
    const foam=mat('#fff8dc'), rubber=mat('#202742');
    for(const toy of roomGroup.userData.fans){
      const ornament=(geo,m,x,y,z)=>toy.add(mesh(geo,m,x,y,z,false));
      if(room.id==='kitchen'){
        for(let i=-1;i<=1;i++)ornament(new THREE.SphereGeometry(.277,10,7),foam,0,1.75-.1*Math.abs(i),.262*i);
      }else if(room.id==='bedroom'){
        for(const d of [-1,1])ornament(new THREE.ConeGeometry(.19,.42,4),mat('#ff96c0'),0,1.75,.29*d);
      }else if(room.id==='bathroom'){
        for(let j=0;j<4;j++)ornament(new THREE.SphereGeometry(.16+j*.029,9,6),j%2?foam:mat('#7de7ff'),.2,1.63+.16*(j%2),j*.2-.33);
      }else if(room.id==='garage'){
        for(const d of [-1,1])ornament(new THREE.CylinderGeometry(.21,.21,.138,12).rotateX(Math.PI/2),rubber,0,1.07,.485*d);
      }else{
        for(const d of [-1,1])ornament(rbox(.09,.22,.36,.044,1),rubber,.435,1,.211*d);
        ornament(new THREE.BoxGeometry(.07,.06,.15),rubber,.438,1,0);
      }
    }
    // Racing pennants, free of the driving line.
    for(let j=0;j<11;j++){
      const x=(j-5)*.58, y=3.8-.25*Math.cos(x*.48);
      const flag=mesh(new THREE.ConeGeometry(.33,.55,3).rotateX(Math.PI),mat([icing,'#ffc917','#26d6d3','#fffce9'][j%4]),x,y,0,false);
      fin.add(flag);
    }
    // Keep the pennants and overhead checker clear of a jumping ice cream truck.
    for(const obj of fin.children) {
      if(obj===strip) continue;
      if(obj.position.y===2.1){obj.scale.y=1.36;obj.position.y*=1.36}
      else obj.position.y+=1.51;
    }
    // Pads.
    for (const p of F.pads) {
      const g = new THREE.Group(); orient(g, p.s, p.d, 0.02); roomGroup.add(g);
      const fw = frameAt(F, p.s).w;
      const tex = padTexture(p.kind);
      const pad = new THREE.Mesh(p.kind === 'bounce' ? new THREE.CircleGeometry(1.6, 32) : new THREE.PlaneGeometry(Math.min(fw - 0.6, p.w * 2), 2.4), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.4, transparent: p.kind === 'bounce' }));
      pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.PI; g.add(pad);
      if (p.kind === 'bounce') { for (let k = 0; k < 3; k++) g.add(mesh(new THREE.TorusGeometry(1.1 - k * 0.25, 0.06, 6, 24).rotateX(Math.PI / 2), mat('#ffffff', 0.4), 0, 0.08 + k * 0.08, 0, false)); }
    }
    // Slippery patches and bath water, painted onto the deck.
    for (const z of F.zones) roomGroup.add(zoneMesh(z));
    // The roller gate: two halves that take turns coming down.
    for (const h of R.hz) if (h.kind === 'gate') { gateObj = gateModel(frameAt(F, h.s).w); orient(gateObj, h.s, 0, 0); roomGroup.add(gateObj); }
    bubbles = null;
    if (room.id === 'bathroom') { bubbles = makeBubbles(); roomGroup.add(bubbles); }
    // Obstacles.
    roomGroup.userData.targets=R.stacks.map(a=>{
      const tower=new THREE.Group();orient(tower,a.s,a.d,0);roomGroup.add(tower);
      for(let k=0;k<3;k++){
        const brick=mesh(rbox(.88,.65,.8,.07),mat(['#ff5352','#ffbe1c','#0cbfbe'][k],.32),[.38,-.38,0][k],k===2?.99:.34,0);
        for(const x of [-.22,.22])brick.add(mesh(new THREE.CylinderGeometry(.115,.115,.12,9),brick.material,x,.355,0));
        tower.add(brick);
      }
      return tower;
    });
    obstacleObjs = F.obstacles.map(o => { const g = obstacleModel(o.kind); orient(g, o.s, o.d, 0); g.rotateY((o.s * 7) % 6); roomGroup.add(g); return g; });
    // Coins.
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 22); coinGeo.rotateX(Math.PI / 2);
    coinMesh = new THREE.InstancedMesh(coinGeo, mat('#ffcf33', 0.25, 0.65, { emissive: '#7a5200', emissiveIntensity: 0.35 }), Math.max(1, F.coins.length));
    coinMesh.castShadow = true; roomGroup.add(coinMesh);
    // Vacuum.
    vacuum = null;
    for (const h of R.hz) if (h.kind === 'vacuum') { vacuum = vacuumModel(); roomGroup.add(vacuum); }
    occluders = [...propMeshes.filter(m => { m.geometry.computeBoundingSphere(); return m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) > 1.2 && m.userData.owner !== 'pendant'; }), ...roomGroup.children.filter(m => m.userData.wall)];
    built[room.id] = { group: roomGroup, cat, lamp: lampLight, obstacles: obstacleObjs, coins: coinMesh, vacuum, propMeshes: (propMeshesAll = propMeshes), occluders, showerHead, tubDucks, gateObj, bubbles };
  }
  function roomLights(room) {
    scene.background = new THREE.Color(room.night ? '#2d2a4f' : '#f3e9da');
    const night = !!room.night;
    hemi.intensity = night ? 0.75 : 1.15; hemi.color.set(night ? '#c9b8ff' : '#fff5e6');
    sun.intensity = night ? 1.1 : 2.3; sun.color.set(night ? '#ffc9a8' : '#fff0d2');
    const win = room.windows[0], [x0, x1, z0, z1] = room.box;
    const wx = win.wall === 'back' ? win.x : win.wall === 'left' ? x0 : x1, wz = win.wall === 'back' ? z0 : win.z;
    sun.position.set(wx * 0.6 - 25, 95, wz - 30); sun.target.position.set((x0 + x1) / 2 * 0.3, 0, (z0 + z1) / 2 * 0.3);
    const sc = sun.shadow.camera; sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 10; sc.far = 260; sc.updateProjectionMatrix();
    rim.position.set(40, 30, 60);
  }

  // Place an object on the track at (s, d, h), facing along the track.
  const basis = new THREE.Matrix4(), X = v3(), Y = v3(), Z = v3();
  function orient(obj, s, d, h, yaw = 0) {
    worldAt(F, s, d, h, wp, fr);
    Y.set(...fr.U); Z.set(...fr.T); if (yaw) Z.applyAxisAngle(Y, -yaw);
    X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize();
    basis.makeBasis(X, Y, Z); obj.quaternion.setFromRotationMatrix(basis); obj.position.set(...wp);
  }

  function carTransform(obj, c, dt, now) {
    const size=1+.86*Math.min(1,(c.giant||0)/.29,Math.max(0,GIANT-(c.giant||0))/.14);
    const flat=Math.min(1,(c.flat||0)/.2);
    obj.scale.set(size+flat*.38,size-flat*.79,size+flat*.16);
    const slip = c.drift ? c.drift * 0.38 : 0, spin = c.spin > 0 ? c.roll : 0;
    if (c.fall > 0) { orient(obj, c.s, c.d, c.h, c.psi); obj.rotateX(-0.8 * (1.1 - c.fall)); return; }
    orient(obj, c.s, c.d, c.h + (c.air ? 0 : Math.sin(now * 30 + c.id) * 0.01 * Math.min(1, c.v / 10)), c.psi + slip + spin);
    if (c.air) obj.rotateX(-Math.max(-0.35, Math.min(0.35, c.vh * 0.03)));
    const u = obj.userData;
    for (let i = 0; i < 4; i++) { const w = u.wheels[i]; w.rotation.x = c.wheel; if (i < 2) w.rotation.y = 0; }
    u.body.rotation.z = (c.drift ? -c.drift * 0.07 : 0);
    u.flame.visible = c.boost > 0;
    if (c.boost > 0) { const k = 0.8 + Math.sin(now * 60 + c.id) * 0.2; u.flame.scale.set(k, k, (0.9 + c.boostMul - 1.2) * (1.2 + Math.sin(now * 47) * 0.25)); }
  }

  function emitCarFx(c, obj, dt, now) {
    if (c.fall > 0 || c.air) return;
    const back = obj.localToWorld(tmp.set(0, 0.08, -0.5));
    if (c.drift) {
      const n = c.tier ? 3 : 1;
      for (let k = 0; k < n; k++) {
        for (const sx of [-0.42, 0.42]) {
          const p = obj.localToWorld(tmp2.set(sx, 0.06, -0.45));
          const vel = new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3);
          spark(p, vel, TIER_COL[c.tier], 0.25 + Math.random() * 0.25);
        }
      }
      if (Math.random() < 0.35) puff(back, new THREE.Vector3(0, 0.6, 0), 0.7, 0.6);
    }
    if (c.boost > 0 && Math.random() < 0.6) { const p = obj.localToWorld(tmp2.set(0, 0.3 + obj.userData.lift, -1.1)); spark(p, new THREE.Vector3((Math.random() - 0.5), 0.5, (Math.random() - 0.5)), Math.random() < 0.5 ? '#ffd23f' : '#ff7a1f', 0.25); }
  }

  function event(e) {
    if (!R) return;
    const c = e.car !== undefined ? R.cars[e.car] : null, obj = c ? carObjs[c.id] : null;
    const at = () => obj ? obj.position.clone() : v3();
    switch (e.type) {
      case 'smash': case 'giant': {
        const src=e.target?.stack!=null?roomGroup.userData.targets[e.target.stack]:e.target?.id?carObjs[e.target.id]:e.target?obstacleObjs[e.target.i]:obj;
        if(e.target?.stack!=null)src.userData.hit=lastNow;
        for(let i=0;i<24;i++)spark(src.position.clone().add(v3(0,.6,0)),v3(Math.cos(i*2.4)*6,2+Math.random()*6,Math.sin(i*2.4)*6),['#fc3554','#11ccff','#ffde15','#ffffff'][i%4],.5);
        shake=.145;break;
      }
      case 'hoop':
        for(let i=0;i<24;i++)spark(at().add(v3(0,.4,0)),v3(Math.cos(i*2.4)*6,Math.sin(i*2.4)*6,Math.sin(i)*4),i%2?'#ffbc16':'#ffecb3',.49);
        break;
      case 'scrape': if (obj) { const p = obj.localToWorld(v3().set(-e.side * 0.45, 0.25, 0.3)); for (let k = 0; k < 6; k++) spark(p, v3().set((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), '#ffe066', 0.3); } break;
      case 'crash': case 'whack': case 'bonk': if (obj) { for (let k = 0; k < 8; k++) puff(at().add(v3(0, 0.4, 0)), v3().set((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3), 1, 0.7); for (let k = 0; k < 10; k++) spark(at().add(v3(0, 0.5, 0)), v3().set((Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6), '#ffffff', 0.4); } if (c?.isPlayer) shake = 0.5; break;
      case 'land': if (obj) for (let k = 0; k < 6; k++) puff(at(), v3().set((Math.random() - 0.5) * 4, 0.6, (Math.random() - 0.5) * 4), 0.8, 0.5); if (c?.isPlayer) shake = Math.max(shake, 0.25); break;
      case 'boost': if (obj) for (let k = 0; k < 14; k++) spark(obj.localToWorld(v3().set(0, 0.35, -0.7)), v3().set((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5), TIER_COL[e.tier], 0.4); break;
      case 'coin': { const cn = F.coins[e.i]; worldAt(F, cn.s, cn.d, 0.8, wp, fr); for (let k = 0; k < 8; k++) spark(v3(...wp), v3().set((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4), '#ffd23f', 0.4); break; }
      case 'lights': lightsWant = e.off ? 1 : 0; break;
      case 'splash': if (obj && Math.random() < 0.7) { for (let k = 0; k < 3; k++) spark(obj.localToWorld(v3((Math.random() - 0.5) * 0.8, 0.4, -0.3)), v3((Math.random() - 0.5) * 4, 2.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4), '#a8e4ff', 0.5); } break;
      case 'surface': if (obj && e.kind !== 'water') for (let k = 0; k < 4; k++) puff(at(), v3((Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 2), 0.6, 0.5); break;
      case 'gatehit': if (c?.isPlayer) shake = 0.6; break;
      case 'finish': for (let k = 0; k < 120; k++) { const cols = ['#ff5d73', '#ffd23f', '#4fb8ff', '#7cf2a5', '#c65bff']; spark(carObjs[0].position.clone().add(v3(0, 1, 0)), v3().set((Math.random() - 0.5) * 10, 4 + Math.random() * 8, (Math.random() - 0.5) * 10), cols[k % 5], 1.6); } break;
      case 'fall': if (c?.isPlayer) shake = 0.3; break;
    }
  }

  function updateHazards(now) {
    for (const h of R.hz) {
      if (h.kind === 'cat' && cat) {
        const u = cat.userData, paw = u.paw;
        const lane = v3(...worldAt(F, h.s, h.d0, 0, wp, fr));
        const shoulder = cat.localToWorld(v3(2.8, 8.5, 2.8));
        let target, raise = 0;
        const cyc = h.t % h.every;
        if (h.phase === 'warn') { const k = (cyc - 1.2) / 1.0; target = shoulder.clone().lerp(lane, 0.7).add(v3(0, 5 + k * 1.5, 0)); raise = k; }
        else if (h.phase === 'swipe') { const k = (cyc - 2.2) / 0.4; target = lane.clone().add(v3(0, 0.9 + (1 - Math.min(1, k * 3)) * 3, 0)); }
        else if (h.phase === 'back') { const k = Math.min(1, (cyc - 2.6) / 0.8); target = lane.clone().add(v3(0, 1.5, 0)).lerp(shoulder.clone().add(v3(0, -1.2, 1.5)), k); }
        else target = shoulder.clone().add(v3(0, -1.2 + Math.sin(now * 2) * 0.2, 1.5));
        const local = cat.worldToLocal(target.clone()), sh = cat.worldToLocal(shoulder.clone());
        u.pad.position.copy(local);
        const mid = sh.clone().add(local).multiplyScalar(0.5), len = sh.distanceTo(local);
        u.arm.position.copy(mid); u.arm.scale.set(1, Math.max(0.1, len), 1);
        u.arm.quaternion.setFromUnitVectors(v3(0, 1, 0), local.clone().sub(sh).normalize());
        u.head.rotation.y = Math.atan2(local.x, local.z) * 0.4; u.head.rotation.x = h.phase === 'warn' ? 0.25 : 0.1;
        u.tail.rotation.z = 0.8 + Math.sin(now * 3) * 0.25;
        // A shadow on the lane where the paw will land.
        if (!u.shadow) { u.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false })); roomGroup.add(u.shadow); }
        u.shadow.visible = h.phase === 'warn' || h.phase === 'swipe';
        if (u.shadow.visible) { orient(u.shadow, h.s, h.d0, 0.04); u.shadow.rotateX(-Math.PI / 2); const k = h.phase === 'swipe' ? 1 : 0.4 + raise * 0.6; u.shadow.scale.setScalar(k); u.shadow.material.opacity = 0.2 + raise * 0.25; }
      }
      if (h.kind === 'shower' && showerHead) {
        const lane = v3(...worldAt(F, h.s, 0, 0.3, wp, fr));
        if (h.phase === 'spray') for (let k = 0; k < 5; k++) { const to = lane.clone().add(v3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)), dir = to.sub(showerHead).multiplyScalar(1.4); spark(showerHead.clone(), dir, Math.random() < 0.5 ? '#8fdcff' : '#d8f4ff', 0.75); }
        else if (h.phase === 'warn' && Math.random() < 0.3) spark(showerHead.clone(), v3((Math.random() - 0.5), -3, (Math.random() - 0.5)), '#8fdcff', 1.2);
      }
      if (h.kind === 'gate' && gateObj) {
        const u = gateObj.userData;
        // Local +x is the track's left (d < 0); side = +1 means the right half (d > 0) is down.
        u.panels.forEach((p, i) => { const down = (i === 0 ? 1 : -1) === h.side; p.position.y += ((down ? 2.8 : 7.4) - p.position.y) * 0.22; });
        u.lamps.forEach(l => { l.material.emissiveIntensity = h.warn ? (Math.sin(now * 25) > 0 ? 2.5 : 0) : 0.4; });
      }
      if (h.kind === 'vacuum' && vacuum) {
        orient(vacuum, h.s, h.d0, 0, Math.PI / 2 * Math.sign(Math.cos(h.t / h.every * Math.PI * 2)));
        vacuum.userData.brush.rotation.y = now * 20;
      }
    }
  }

  let lastNow = 0;
  function draw(r, dt, now) {
    if (!R) return;
    lastNow = now;
    roomGroup.userData.targets.forEach((tower,i)=>{
      const a=R.stacks[i],t=now-tower.userData.hit;
      const smashed=a.hit===a.gate.claimed && a.hit>=0;
      tower.visible=R.player.giant>0 && R.player.gate===a.gate && (smashed?t<.54:wrap(a.s-R.player.s,F.L)<48);
      if(tower.visible)tower.children.forEach((o,k)=>{
        const age=smashed?t:0;
        o.position.set([.38,-.38,0][k]+[6,-6,1][k]*age,(k===2?.99:.34)+age*(8-12*age),age*(k+4));
        o.rotation.x=age*12;
        o.scale.setScalar(smashed?Math.max(0,1-age*1.85):Math.min(1,(GIANT-R.player.giant)*6));
      });
    });
    obstacleObjs.forEach((o,i)=>{
      const t=R.broken[i],age=4-t;
      o.visible=t<=0 || age<.72;
      if(o.visible && (t>0 || o.userData.flying)){
        const spec=F.obstacles[i],a=t>0?age:0;
        orient(o,spec.s+8*a,spec.d+Math.sign(spec.d||1)*7*a,Math.max(0,10*a-11*a*a));
        o.rotateY((spec.s*7)%6);o.rotateX(a*11);o.scale.setScalar(Math.min(1,(.72-a)*4));
        o.userData.flying=t>0;
      }
    });
    roomGroup.userData.fans.forEach((fan,i)=>{
      fan.position.y=.16+Math.max(0,Math.sin(now*5+i*1.38))*.23;
      fan.rotation.x=Math.sin(now*4+i)*.12;
      fan.rotation.y=-.38;
    });
    roomGroup.userData.hoops.forEach(({hoop,mark,beads},i)=>{
      const g=R.hoops[i],ahead=wrap(g.s-R.player.s,F.L);
      hoop.visible=mark.visible=mode!=='title' && hoopInPlay(R,g) && ahead<65;
      beads.rotation.z=now*1.2;
      if(hoop.visible)hoop.scale.setScalar(1+.018*Math.sin(now*5));
    });
    // Cars.
    R.cars.forEach((c, i) => { carTransform(carObjs[i], c, dt, now); if (mode === 'race') emitCarFx(c, carObjs[i], dt, now); });
    // Coins.
    F.coins.forEach((cn, i) => {
      if (R.coinsTaken[i]) { coinMesh.setMatrixAt(i, hide); return; }
      worldAt(F, cn.s, cn.d, 0.75 + Math.sin(now * 3 + i) * 0.08, wp, fr);
      Q.setFromAxisAngle(v3().set(...fr.U), now * 3 + i); M.compose(v3().set(...wp), Q, S.set(1, 1, 1)); coinMesh.setMatrixAt(i, M);
    });
    coinMesh.instanceMatrix.needsUpdate = true;
    updateHazards(now);
    if (tubDucks) tubDucks.forEach((d, i) => { d.position.y = 6.35 + Math.sin(now * 2 + i) * 0.15; d.rotation.z = Math.sin(now * 1.6 + i) * 0.1; });
    if (bubbles) { const sd = bubbles.userData.seeds; sd.forEach((b, i) => { const y = ((now * b.sp + b.ph * 3) % 34) + 4; M.compose(v3(b.x + Math.sin(now + b.ph) * 1.5, y, b.z), Q.identity(), S.setScalar(b.s * (1 + Math.sin(now * 3 + i) * 0.08))); bubbles.setMatrixAt(i, M); }); bubbles.instanceMatrix.needsUpdate = true; }
    marker.visible = mode === 'race'; arrow.visible=false;
    const pulse = 0.5 + 0.5 * Math.sin(now * 5);
    ring.scale.setScalar(1 + pulse * 0.12); ringMat.opacity = 0.22 + pulse * 0.19;
    arrow.position.y = 1.85 + Math.sin(now * 4) * 0.12 + (R.player.look.body === 'monster' || R.player.look.body === 'icecream' ? 0.45 : 0); arrow.rotation.y = now * 2;
    ring.visible = glow.visible = !R.player.air && R.player.fall <= 0;
    // Particles.
    for (let i = 0; i < SPARKS; i++) {
      const s = sparks[i];
      if (s.life > 0) { s.life -= dt; s.v.y -= 14 * dt; s.p.addScaledVector(s.v, dt); M.compose(s.p, Q.identity(), S.setScalar(Math.max(0.1, Math.min(1.4, s.life * 3)))); sparkMesh.setMatrixAt(i, M); sparkMesh.setColorAt(i, s.c); }
      else sparkMesh.setMatrixAt(i, hide);
    }
    sparkMesh.instanceMatrix.needsUpdate = true; sparkMesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < PUFFS; i++) {
      const s = puffs[i];
      if (s.life > 0) { s.life -= dt; s.p.addScaledVector(s.v, dt); const k = 1 - s.life / s.max; M.compose(s.p, Q.identity(), S.setScalar(s.s * (0.5 + k * 1.4) * (s.life > 0 ? 1 : 0))); puffMesh.setMatrixAt(i, M); }
      else puffMesh.setMatrixAt(i, hide);
    }
    puffMesh.instanceMatrix.needsUpdate = true;
    // Lights out in the bedroom.
    lightsOff += (lightsWant - lightsOff) * Math.min(1, dt * 4);
    const night = R.room.night;
    hemi.intensity = (night ? 0.75 : 1.15) * (1 - 0.8 * lightsOff); sun.intensity = (night ? 1.1 : 2.3) * (1 - 0.85 * lightsOff);
    headlight.intensity = lightsOff * 90; scene.environmentIntensity = 0.42 * (1 - 0.8 * lightsOff);
    if (night) scene.background.setRGB(0.176 * (1 - 0.6 * lightsOff), 0.165 * (1 - 0.6 * lightsOff), 0.31 * (1 - 0.5 * lightsOff));
    if (lampLight) lampLight.intensity = 2.6 + lightsOff * 3;
    // Camera.
    camera.fov += ((camera.userData.baseFov + (R.player.boost > 0 ? 9 : 0) + Math.min(5, R.player.v * 0.2)) - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
    if (mode === 'race' || mode === 'result') chase(dt, now); else if (mode === 'title') titleCam(dt);
    const p = carObjs[0].position;
    sun.target.position.set(p.x, 0, p.z); sun.position.set(p.x - 30, p.y + 90, p.z - 40); sun.target.updateMatrixWorld();
    const hl = carObjs[0].localToWorld(v3(0, 0.5, 0.6)); headlight.position.copy(hl); headlight.target.position.copy(carObjs[0].localToWorld(v3(0, 0, 8))); headlight.target.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  const fr2 = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] };
  function chase(dt, now, instant) {
    const c = R.player;
    // Sit behind the car on the track itself, so the camera never sinks under a deck on a climb.
    const tall = camera.aspect < 0.6 ? 0.86 : 1; // tall phones: sit a little closer so the car is not tiny
    const extra=Math.min(1,(c.giant||0)*3);
    const dist = (4.4+.95*extra + Math.min(1.6, c.v * 0.08) + (c.boost > 0 ? 0.7 : 0)) * tall, height = (2.96+.66*extra + Math.min(0.4, c.v * 0.025)) * tall + Math.max(0,c.h)*.56;
    const back = c.s - dist;
    worldAt(F, back, c.d * 0.64, height, wp, fr2);
    const want = v3(...wp), up = v3(...fr2.U);
    if (c.fall > 0) want.copy(camPos);
    worldAt(F, c.s + 3.2, c.d * 0.7, 0.26 + c.h * 0.62, wp, fr);
    const look = v3(...wp);
    const k = instant ? 1 : 1 - Math.exp(-dt * 7);
    camPos.lerp(want, k); camLook.lerp(look, instant ? 1 : 1 - Math.exp(-dt * 10)); camUp.lerp(up, instant ? 1 : 1 - Math.exp(-dt * 4)).normalize();
    camera.position.copy(camPos);
    // Something solid between the car and the camera? Pull in to just in front of it.
    if (occluders.length) {
      const from = v3(...worldAt(F, c.s, c.d, 1.0, wp, fr)), dir = camPos.clone().sub(from), dist = dir.length();
      if (dist > 0.5) {
        dir.multiplyScalar(1 / dist); ray.set(from, dir); ray.near = 0; ray.far = dist;
        const hit = ray.intersectObjects(occluders, false)[0];
        if (hit && Number.isFinite(hit.distance)) camera.position.copy(from).addScaledVector(dir, Math.max(1.2, hit.distance - 0.35));
      }
    }
    if (shake > 0) { shake = Math.max(0, shake - dt * 1.8); camera.position.add(v3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)); }
    camera.up.copy(camUp); camera.lookAt(camLook);
  }
  let titleCrop='';
  function titleCam(dt) {
    if(mode==='title'){
      const w=canvas.clientWidth,h=canvas.clientHeight, key=w+'x'+h;
      if(titleCrop!==key){
        const bottom=document.getElementById('rooms').getBoundingClientRect().top-canvas.getBoundingClientRect().top;
        const mid=bottom-(h>670?h*.20:h*.205);
        camera.setViewOffset(w,h,0,h/2-mid,w,h);
        titleCrop=key;
      }
    }
    orbit += dt*.4;
    const car=carObjs[0], r=(R.player.look.body==='icecream'?3.36:2.94)*Math.max(1,.46/camera.aspect),a=.72+.16*Math.sin(orbit);
    const y=R.player.look.body==='icecream'?.74:.37;
    camera.position.copy(car.localToWorld(v3(Math.sin(a)*r,y+.81,Math.cos(a)*r)));
    camera.up.set(0,1,0);camera.lookAt(car.localToWorld(v3(0,y,.07)));
  }
  function snap() { if (R) { camPos.set(0, 0, 0); camLook.set(0, 0, 0); carObjs.forEach((o, i) => carTransform(o, R.cars[i], 0, 0)); chase(0, 0, true); } }

  // ---------- garage turntable ----------
  const gScene = new THREE.Scene(); gScene.background = new THREE.Color('#ffe9d2');
  const gCam = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  gScene.add(new THREE.HemisphereLight('#ffffff', '#f3c9a0', 1.4));
  const gSun = new THREE.DirectionalLight('#fff3dc', 2.4); gSun.position.set(3, 6, 4); gSun.castShadow = true; gSun.shadow.mapSize.set(1024, 1024); gScene.add(gSun);
  const table = mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.35, 48), mat('#ffffff', 0.45), 0, -0.18, 0); gScene.add(table);
  table.add(mesh(new THREE.TorusGeometry(2.25, 0.07, 8, 48).rotateX(Math.PI / 2), mat('#ffb21e', 0.4), 0, 0.18, 0, false));
  let gCar = null, gAngle = 0.6, gDrag = 0;
  let gEnv = null;
  function garageLook(look) {
    if (gCar) gScene.remove(gCar);
    gCar = carModel(look); gCar.scale.setScalar(1.6); gScene.add(gCar);
    if (!gEnv) { gEnv = true; gScene.environment = scene.environment; gScene.environmentIntensity = 0.5; }
  }
  function drawGarage(dt, w, h) {
    gAngle += dt * 0.5 + gDrag; gDrag *= 0.9;
    if (gCar) { gCar.rotation.y = gAngle; gCar.userData.wheels.forEach(wl => wl.rotation.x += dt * 2); }
    gCam.aspect = w / h; gCam.fov = w / h < 0.8 ? 44 : 34; gCam.updateProjectionMatrix();
    // The bottom sheet covers the lower half: aim below the car so it sits in the open top part.
    gCam.position.set(0, 2.2, 7.2); gCam.lookAt(0, -1.25, 0);
    renderer.render(gScene, gCam);
  }

  return {
    renderer, resize, setRace, draw, event, snap, camera, scene, get cars() { return carObjs; },
    // 2 = full, 1 = lighter (phones), 0 = lightest. Pixel ratio and shadow map follow.
    setQuality(q) {
      const dpr = window.devicePixelRatio || 1;
      renderer.setPixelRatio(Math.min(dpr, [1, 1.5, 2][q]));
      const size = q === 2 ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      resize();
    },
    setMode(m) { mode = m; titleCrop=''; if(camera.view?.enabled)camera.clearViewOffset(); if (m === 'race') snap(); },
    // Dev check: furniture that pokes into the space a car drives through.
    clipReport() {
      roomGroup.updateMatrixWorld(true);
      const solidGeo = m => !(m.geometry.type === 'PlaneGeometry' || m.geometry.type === 'ShapeGeometry' || m.geometry.type === 'CircleGeometry' || m.geometry.type === 'RingGeometry');
      const boxes = propMeshesAll.filter(m => m.userData.owner !== 'cat' && solidGeo(m)).map(m => ({ m, b: new THREE.Box3().setFromObject(m) }));
      const gap = s => F.gaps.some(([a, b]) => { const x = wrap(s - a, F.L), l = wrap(b - a, F.L); return x < l + 1; });
      const hits = new Map(), p = v3(), rc = new THREE.Raycaster(), down = v3(0, -1, 0);
      for (let q = 0; q < F.n; q += 2) {
        if (gap(q * DS)) continue;
        const hw = F.w[q] / 2 + 0.3;
        for (let d = -hw; d <= hw; d += 0.7) for (let h = 0.2; h <= 2.2; h += 0.5) {
          p.set(F.px[q] + F.rx[q] * d + F.ux[q] * h, F.py[q] + F.ry[q] * d + F.uy[q] * h, F.pz[q] + F.rz[q] * d + F.uz[q] * h);
          for (const { m, b } of boxes) {
            if (!b.containsPoint(p)) continue;
            // Inside test: the first face below the point is seen from its back side.
            const side = m.material.side; m.material.side = THREE.DoubleSide;
            rc.set(p, down); const hit = rc.intersectObject(m, false)[0]; m.material.side = side;
            if (!hit || !hit.face) continue;
            const n = hit.face.normal.clone().transformDirection(m.matrixWorld);
            if (n.dot(down) <= 0) continue;
            const k = m.userData.owner; const e = hits.get(k) || { s0: q * DS, s1: q * DS, n: 0 }; e.s1 = q * DS; e.n++; hits.set(k, e);
          }
        }
      }
      return [...hits].map(([k, e]) => `${k} s ${e.s0.toFixed(0)}-${e.s1.toFixed(0)} (${e.n})`);
    },
    garageLook, drawGarage: (dt) => drawGarage(dt, canvas.clientWidth || 400, canvas.clientHeight || 580),
    spinGarage(dx) { gDrag += dx * 0.0025; }
  };
}
