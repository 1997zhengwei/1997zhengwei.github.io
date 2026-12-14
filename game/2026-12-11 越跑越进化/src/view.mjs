// Everything you see: themed course, vehicles that transform, parts, hazards, particles, chase camera,
// a gentle tilt-shift pass and the garage turntable.
import * as THREE from 'three';
import { merge, toyMaterial, outlineMaterial, vehicleSpec, wheelGeo, driverGeo, stickerParts, partGeo, propGeo } from './models.mjs';
import { makeTerrain } from './terrain.mjs';
import { frameAt, worldAt, wrap, DS } from './track.mjs';
import { coursePosts } from './posts.mjs';
import { TIERS, pathOf, posOf, shortcutGaps } from './rules.mjs';
import { TIER_NAMES } from './courses.mjs';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = c => new THREE.Color(c);
const SPARK_COL = ['#dfe9ff', '#4fb8ff', '#ff9a2e', '#d77bff'];
export const THEMES = {
  town: { sky: ['#3d9cf5', '#cdeeff'], ground: ['#86c95c', '#6fb64e'], shoulder: '#77bf55', road: '#5d6272', line: '#ffffff', kerb: ['#ff5d5d', '#ffffff'], wall: 'fence', void: '#3a8a3a', props: [['house', 30, 16, 40], ['tree', 40, 12, 46]], back: [['hill', 14]], sc: '#b89a7a', sun: '#fff1d6', fog: 260, side: [['shop', 12, 3.5, 4, 'face'], ['lamp', 24, 0.6, 1, 'face'], ['tree', 36, 2, 2, 'rand']], crowds: 6 },
  beach: { sky: ['#2f9cff', '#d4f4ff'], ground: ['#f2d59b', '#e6c482'], shoulder: '#ecd09a', road: '#626879', line: '#ffffff', kerb: ['#3aa0ff', '#ffffff'], wall: 'rail', void: '#2fb6e8', props: [['palm', 40, 8, 44], ['umbrella', 16, 8, 30], ['rock', 14, 8, 40]], back: [['hill', 6]], sea: '#36b4e6', sc: '#f0d8a0', sun: '#fff4dc', fog: 280, side: [['palm', 10, 1.5, 1, 'rand'], ['umbrella', 26, 5, 2, 'rand'], ['rock', 30, 1, 2, 'rand']], crowds: 3, coast: true },
  forest: { sky: ['#5fb0f0', '#dff3ff'], ground: ['#5fae4e', '#4c9a40'], shoulder: '#6a9a4a', road: '#9a7552', line: '#f2dcb0', kerb: ['#7a5634', '#e3c08a'], wall: 'log', void: '#2a4a2a', props: [['pine', 80, 7, 40], ['tree', 26, 8, 40], ['mushroom', 18, 5, 14], ['bush', 24, 6, 20]], back: [['hill', 10]], sc: '#6a4a30', sun: '#fff0d0', fog: 220, side: [['pine', 4.5, 0.8, 2, 'rand'], ['tree', 13, 4, 2, 'rand'], ['log2', 28, 0.5, 1, 'face'], ['mushroom', 15, 0.5, 1, 'rand']], dapple: true, crowds: 2 },
  desert: { sky: ['#f59a4a', '#ffe6c0'], ground: ['#f0c27a', '#e0aa62'], shoulder: '#e8b874', road: '#7b6b66', line: '#ffe9b0', kerb: ['#e0703a', '#fff3d6'], wall: 'rockwall', void: '#5a2a1e', props: [['cactus', 36, 7, 40], ['rock', 26, 7, 40]], back: [['mesa', 14]], sc: '#c8904a', sun: '#ffe2b0', fog: 260, side: [['cliff', 13, 4, 1, 'face'], ['cactus', 11, 1.2, 1, 'rand'], ['rock', 17, 0.8, 2, 'rand']], crowds: 2 },
  snow: { sky: ['#8ec2ff', '#eef6ff'], ground: ['#f4f8ff', '#dfe9f6'], shoulder: '#e8f0fa', road: '#7f8a9e', line: '#ffffff', kerb: ['#e94c4c', '#ffffff'], wall: 'snowbank', void: '#a8c4e6', props: [['snowpine', 70, 7, 42], ['snowman', 8, 7, 20], ['rock', 12, 7, 30]], back: [['mountain', 12]], sc: '#9fb0c8', sun: '#fff6ea', fog: 240, side: [['snowpine', 5.5, 1.0, 1, 'rand'], ['cliff', 20, 5, 1, 'face', 1], ['snowman', 55, 0.8, 1, 'face']], crowds: 2 },
  city: { night: true, sky: ['#120a36', '#5a2d8a'], ground: ['#2b2842', '#242138'], shoulder: '#34304e', road: '#2a2a3a', line: '#2bffd5', kerb: ['#ff4fd8', '#2bffd5'], wall: 'neon', void: '#100c24', props: [['tower', 40, 9, 34], ['sign', 18, 7, 14], ['lamp', 24, 6.5, 6]], back: [['tower', 30]], sc: '#3a3560', sun: '#c8b8ff', fog: 230, side: [['tower', 10, 3, 4, 'face'], ['sign', 18, 0.8, 3, 'face'], ['lamp', 15, 0.5, 1, 'face']], crowds: 4, wet: true },
  volcano: { night: true, sky: ['#1e0e10', '#8a3420'], ground: ['#3b2f2f', '#2b2222'], shoulder: '#463838', road: '#4a4040', line: '#ffb03a', kerb: ['#ff6a1a', '#2a2020'], wall: 'rockwall', void: '#ff5a1a', voidGlow: true, props: [['darkrock', 50, 7, 44]], back: [['volcanoMt', 4]], sc: '#5a4a48', sun: '#ffb080', fog: 200, side: [['darkrock', 7, 0.8, 2, 'rand'], ['lavapool', 22, 3, 1, 'rand']], crowds: 2 },
  space: { night: true, space: true, sky: ['#04041a', '#1c1452'], ground: null, shoulder: '#2a2f5a', road: '#353a66', line: '#7cf2ff', kerb: ['#7cf2ff', '#9a5cff'], wall: 'glow', void: null, props: [['asteroid', 30, 10, 50], ['crystal', 14, 7, 24]], back: [['planet', 6]], sc: '#4a3f86', sun: '#e8e0ff', fog: 0, side: [['crystal', 16, 1.5, 1, 'rand'], ['asteroid', 11, 4, 2, 'rand']], crowds: 0 },
};

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function roadTexture(th) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = th.road; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const a = Math.random(); g.fillStyle = a < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = th.line; g.globalAlpha = th.night ? 1 : 0.85;
    g.fillRect(4, 0, 4, h); g.fillRect(w - 8, 0, 4, h);
    g.fillRect(w / 2 - 2, 20, 4, 90); g.fillRect(w / 2 - 2, 148, 4, 90);
    g.globalAlpha = 0.25; g.fillRect(w * 0.27 - 1, 40, 2, 50); g.fillRect(w * 0.73 - 1, 40, 2, 50); g.fillRect(w * 0.27 - 1, 168, 2, 50); g.fillRect(w * 0.73 - 1, 168, 2, 50);
  }, true);
}
function padTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffb21e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3a6'; for (const y of [8, 50, 92]) { g.beginPath(); g.moveTo(14, y + 30); g.lineTo(64, y); g.lineTo(114, y + 30); g.lineTo(114, y + 44); g.lineTo(64, y + 14); g.lineTo(14, y + 44); g.fill(); }
  });
}
function gateTexture(tier, ok) {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = ok ? '#2ed47a' : '#ff5d5d'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 22); g.fill();
    g.fillStyle = '#ffffff'; g.font = '900 44px "PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText((ok ? '✔ ' : '') + TIER_NAMES[tier] + (ok ? '' : '+'), w / 2, h / 2 + 2);
  });
}
const checker = () => canvasTex(64, 16, (g) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#1d1d24' : '#ffffff'; g.fillRect(x * 8, y * 8, 8, 8); } }, true);

// Ground: two-tone value noise so the big field is never one flat colour.
function groundMaterial(a, b) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uA = { value: C(a) }; sh.uniforms.uB = { value: C(b) };
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform vec3 uA; uniform vec3 uB; varying vec3 vWP;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
      float n = vn(vWP.xz * 0.045) * 0.6 + vn(vWP.xz * 0.17) * 0.3 + vn(vWP.xz * 0.9) * 0.1;
      float fw = clamp(fwidth(vWP.x) * 0.6, 0.0, 1.0);
      n = mix(n, 0.5, fw);
      vec4 diffuseColor = vec4(mix(uA, uB, smoothstep(0.35, 0.7, n)) * (0.94 + 0.12 * vn(vWP.xz * 2.3)), opacity);`);
  };
  return m;
}

function lavaMaterial(shared) {
  return new THREE.ShaderMaterial({ uniforms: { uT: shared.uTime }, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT; varying vec3 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = vW.xz * 0.22 + vec2(uT * 0.08, uT * 0.05); float n = vn(q) * 0.65 + vn(q * 2.7 - uT * 0.1) * 0.35;
        vec3 crust = vec3(0.16, 0.05, 0.03), hot = vec3(1.0, 0.42, 0.08), core = vec3(1.0, 0.85, 0.4);
        vec3 c = mix(crust, hot, smoothstep(0.42, 0.62, n)); c = mix(c, core, smoothstep(0.72, 0.85, n) * (0.7 + 0.3 * sin(uT * 3.0 + vW.x)));
        gl_FragColor = vec4(c, 1.0); }` });
}
function seaMaterial(shared, color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.18, metalness: 0.05 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = shared.uTime;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uT; varying vec3 vW;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
      float r = length(vW.xz); float edge = r - 262.0;
      float wave = sin(edge * 0.35 - uT * 2.2) * 0.5 + 0.5;
      float foam = smoothstep(0.82, 0.95, wave) * smoothstep(60.0, 0.0, edge) + smoothstep(5.0, 0.0, edge);
      float glint = sin(vW.x * 0.6 + uT) * sin(vW.z * 0.5 - uT * 0.7);
      vec4 diffuseColor = vec4(mix(diffuse * (0.92 + 0.08 * glint), vec3(1.0), clamp(foam, 0.0, 1.0)), opacity);`);
  };
  return m;
}

export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]dev\b/.test(location.search) });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.09;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1600);
  const shared = { uGlowK: { value: 1 }, uTime: { value: 0 } };
  const toy = toyMaterial(shared), ink = outlineMaterial(0.045), inkThin = outlineMaterial(0.028), inkProp = outlineMaterial(0.07);
  // Environment light: a procedural sky dome baked once per theme.
  const pmrem = new THREE.PMREMGenerator(renderer);
  function bakeEnv(top, hor, gnd) {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, uniforms: { uT: { value: C(top) }, uH: { value: C(hor) }, uG: { value: C(gnd) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uT,uH,uG; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 c = d.y >= 0.0 ? mix(uH, uT, pow(d.y, 0.6)) : mix(uH, uG, pow(-d.y, 0.5)); vec3 s = normalize(vec3(-0.5, 0.6, 0.3)); c += vec3(1.0,0.95,0.8) * pow(max(dot(d, s), 0.0), 30.0) * 1.4; gl_FragColor = vec4(c, 1.0); }' })));
    return pmrem.fromScene(env, 0.04).texture;
  }
  const hemi = new THREE.HemisphereLight('#bfe3ff', '#8a7a5a', 0.5);
  const sun = new THREE.DirectionalLight('#fff1d6', 3.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.intensity = 0.8;
  const sc = sun.shadow.camera; sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 220; sc.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight('#bfe0ff', 1.1);
  scene.add(hemi, sun, sun.target, rim);
  // Sky dome.
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: C('#3d9cf5') }, uH: { value: C('#cdeeff') }, uStars: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uT,uH; uniform float uStars; varying vec3 vD;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vD); vec3 c = mix(uH, uT, pow(clamp(d.y * 1.2 + 0.05, 0.0, 1.0), 0.7));
        vec3 q = floor(d * 220.0); float st = step(0.996, h3(q)) * uStars * (0.6 + 0.4 * h3(q + 1.0)); c += vec3(st);
        gl_FragColor = vec4(c, 1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  // ---------- particles ----------
  const SPARKS = 360, PUFFS = 90, BITS = 90, CONF = 160;
  const sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), new THREE.MeshBasicMaterial({ toneMapped: false }), SPARKS);
  sparkMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SPARKS * 3), 3); sparkMesh.frustumCulled = false; scene.add(sparkMesh);
  const puffMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.7, depthWrite: false }), PUFFS);
  puffMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3).fill(1), 3); puffMesh.frustumCulled = false; scene.add(puffMesh);
  const bitGeos = ['gearbit', 'boltbit', 'panelbit'].map(k => propGeo(k));
  const bitMeshes = bitGeos.map(g => { const m = new THREE.InstancedMesh(g, toy, BITS); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; });
  const confMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.32), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONF);
  confMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONF * 3), 3); confMesh.frustumCulled = false; scene.add(confMesh);
  const sparks = Array.from({ length: SPARKS }, () => ({ life: 0, p: v3(), v: v3(), c: C('#fff'), g: 14 }));
  const puffs = Array.from({ length: PUFFS }, () => ({ life: 0, max: 1, p: v3(), v: v3(), s: 1, c: C('#fff') }));
  const bits = Array.from({ length: BITS * 3 }, (_, i) => ({ life: 0, k: i % 3, p: v3(), v: v3(), r: v3(), w: v3(), s: 1 }));
  const confs = Array.from({ length: CONF }, () => ({ life: 0, p: v3(), v: v3(), r: v3(), w: v3(), c: C('#fff') }));
  let si = 0, pi = 0, bi = 0, ci = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = v3(), E = new THREE.Euler(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const spark = (p, vel, color, life = 0.45, g = 14) => { const s = sparks[si = (si + 1) % SPARKS]; s.life = life; s.p.copy(p); s.v.copy(vel); s.c.set(color); s.g = g; };
  const puff = (p, vel, size = 1, life = 0.8, color = '#ffffff') => { const s = puffs[pi = (pi + 1) % PUFFS]; s.life = s.max = life; s.p.copy(p); s.v.copy(vel); s.s = size; s.c.set(color); };
  const bit = (p, vel, k) => { const b = bits[bi = (bi + 1) % bits.length]; b.k = k ?? (bi % 3); b.life = 2.2; b.p.copy(p); b.v.copy(vel); b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); b.w.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20); b.s = 0.6 + Math.random() * 0.5; };
  const confetti = (p, n = 40) => { const cols = ['#ff5d73', '#ffd23f', '#4fb8ff', '#7cf2a5', '#c65bff', '#ffffff']; for (let k = 0; k < n; k++) { const c = confs[ci = (ci + 1) % CONF]; c.life = 2.6; c.p.copy(p).add(v3((Math.random() - 0.5) * 6, Math.random() * 2, (Math.random() - 0.5) * 6)); c.v.set((Math.random() - 0.5) * 8, 6 + Math.random() * 7, (Math.random() - 0.5) * 8); c.r.set(Math.random() * 6, Math.random() * 6, 0); c.w.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, 0); c.c.set(cols[k % cols.length]); } };
  const rand = (a = 1) => (Math.random() - 0.5) * a;

  // Transform ring + flash.
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fff4a8', transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 48).rotateX(Math.PI / 2), ringMat); ring.frustumCulled = false; scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), ringMat.clone()); ring2.frustumCulled = false; scene.add(ring2);
  // Fly-in parts during a transform.
  const flyGeo = [0, 1, 2, 3].map(k => partGeo(k));
  const flyMeshes = flyGeo.map(g => { const m = new THREE.InstancedMesh(g, toy, 12); m.frustumCulled = false; scene.add(m); return m; });
  const flyers = [];

  // ---------- course ----------
  let course = null, R = null, F = null, th = THEMES.town;
  const built = {};
  const fr = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] }, wp = [0, 0, 0];
  const basis = new THREE.Matrix4(), X = v3(), Y = v3(), Z = v3();
  function orientOn(P, obj, s, d, h, yaw = 0) {
    worldAt(P, s, d, h, wp, fr);
    Y.set(...fr.U); Z.set(...fr.T); if (yaw) Z.applyAxisAngle(Y, -yaw);
    X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize();
    basis.makeBasis(X, Y, Z); obj.quaternion.setFromRotationMatrix(basis); obj.position.set(...wp);
  }
  // A strip along a path between lateral offsets a0..a1 at height y, skipping ranges.
  function strip(P, a0, a1, y, color, opts = {}) {
    const pos = [], col = [], uv = [], idx = [], step = opts.step || 2;
    const skip = opts.skip || [], s0 = opts.s0 ?? 0, s1 = opts.s1 ?? P.L;
    const c = C('#ffffff');
    let prev = false, base = 0;
    for (let s = s0; s <= s1 + 0.001; s += DS * step) {
      const ss = P.closed ? wrap(s, P.L) : Math.min(P.L - 0.01, s);
      const off = skip.some(([a, b]) => P.closed ? wrap(ss - a, P.L) < wrap(b - a, P.L) : ss >= a && ss < b);
      if (off) { prev = false; continue; }
      frameAt(P, ss, fr);
      const A = typeof a0 === 'function' ? a0(ss) : a0, B = typeof a1 === 'function' ? a1(ss) : a1;
      const yy = typeof y === 'function' ? y(ss) : y;
      for (const a of [A, B]) { const yA = opts.ground ? -fr.p[1] + yy : yy; pos.push(fr.p[0] + fr.R[0] * a + (opts.ground ? 0 : fr.U[0] * yA), fr.p[1] + fr.R[1] * a + fr.U[1] * yA * (opts.ground ? 0 : 1) + (opts.ground ? yA : 0), fr.p[2] + fr.R[2] * a + (opts.ground ? 0 : fr.U[2] * yA)); }
      if (typeof color === 'function') c.set(color(ss)); else c.set(color);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      uv.push(0, s / 8, 1, s / 8);
      const n = pos.length / 3;
      if (prev) idx.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
      prev = true;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const flatMat = ({ rough, ...o } = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough ?? 0.85, metalness: 0, ...o });
  function addMesh(group, geo, mat, { shadow = true, cast = false, order = 0, line = null } = {}) {
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; m.castShadow = cast; m.renderOrder = order; group.add(m);
    if (line) m.add(new THREE.Mesh(geo, line));
    return m;
  }
  function instanced(group, geo, list, line = inkProp, cast = true) {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, toy, list.length); m.castShadow = cast; m.receiveShadow = true;
    const o = line ? new THREE.InstancedMesh(geo, line, list.length) : null;
    const d = new THREE.Object3D();
    list.forEach((it, i) => { d.position.set(it[0], it[1], it[2]); d.rotation.set(0, it[3] || 0, 0); d.scale.setScalar(it[4] || 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (o) o.setMatrixAt(i, d.matrix); });
    group.add(m); if (o) group.add(o);
    return m;
  }
  // Distance from a point to the main course centre line (coarse), for prop placement.
  function nearTrack(x, z, P, sc) {
    let best = 1e9;
    for (let q = 0; q < P.n; q += 6) { const d = Math.hypot(x - P.px[q], z - P.pz[q]) - Math.max(0, P.py[q]) * 1.5; if (d < best) best = d; }
    if (sc) for (let q = 0; q < sc.n; q += 4) { const d = Math.hypot(x - sc.px[q], z - sc.pz[q]) - 3; if (d < best) best = d; }
    return best;
  }

  function buildCourse(def) {
    const group = new THREE.Group(), T = THEMES[def.theme], W = F.w[0], half = W / 2, sh = 3.6;
    const rnd = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(def.id.length * 977 + 13);
    const scP = F.shortcut ? F.shortcut.F : null, sct = F.shortcut;
    const gapSkip = F.gaps.map(g => [g.s, g.s + g.len]);
    // Ground.
    const terrain = T.ground ? makeTerrain(F, sh) : null;
    const groundY = (x, z) => terrain ? terrain.height(x, z) : 0;
    if (terrain) {
      const g = new THREE.PlaneGeometry(1, 1, terrain.cols - 1, terrain.rows - 1);
      g.setAttribute('position', new THREE.BufferAttribute(terrain.vertices, 3));
      g.computeVertexNormals();
      const gm = new THREE.Mesh(g, groundMaterial(...T.ground));
      gm.name = 'Landscape'; gm.receiveShadow = true; group.add(gm);
    }
    if (T.sea) { const sea = new THREE.Mesh(new THREE.RingGeometry(260, 900, 96, 4).rotateX(-Math.PI / 2), seaMaterial(shared, T.sea)); sea.position.y = -0.03; group.add(sea); }
    // Road deck, kerbs, shoulders.
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture(T), roughness: T.wet ? 0.1 : T.night ? 0.35 : 0.7, metalness: T.wet ? 0.45 : T.space ? 0.3 : 0.02 });
    if (T.night) { roadMat.emissive = C('#ffffff'); roadMat.emissiveMap = roadMat.map; roadMat.emissiveIntensity = 0.18; }
    addMesh(group, strip(F, -half, half, 0.02, '#ffffff', { skip: gapSkip, step: 1 }), roadMat, { order: 1 });
    const kerbCol = s => (Math.floor(s / 2.2) % 2 ? T.kerb[0] : T.kerb[1]);
    const kerbMat = flatMat({ rough: 0.5 });
    if (T.night) { kerbMat.emissive = C('#ffffff'); kerbMat.emissiveIntensity = 0; kerbMat.onBeforeCompile = shd => { shd.fragmentShader = shd.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * 0.9;'); }; }
    for (const sd of [-1, 1]) {
      addMesh(group, strip(F, sd > 0 ? half : -half - 0.9, sd > 0 ? half + 0.9 : -half, 0.045, kerbCol, { skip: gapSkip, step: 1 }), kerbMat, { order: 1 });
      if (!T.space) addMesh(group, strip(F, sd > 0 ? half + 0.9 : -half - sh, sd > 0 ? half + sh : -half - 0.9, 0.012, s => { const n = Math.sin(s * 0.7) * 0.5 + Math.sin(s * 2.3) * 0.5; return new THREE.Color(T.shoulder).offsetHSL(0, 0, n * 0.03).getHex(); }, { skip: gapSkip, step: 1 }), flatMat(), { order: 0 });
    }
    if (T.space) { // floating deck: a thick glowing slab
      const slab = strip(F, -half - sh, half + sh, -0.3, '#2a2f5a', { skip: gapSkip }); addMesh(group, slab, flatMat({ rough: 0.4 }));
      for (const sd of [-1, 1]) addMesh(group, strip(F, sd * (half + sh), sd * (half + sh + 0.15), 0.0, '#7cf2ff', { skip: gapSkip }), new THREE.MeshBasicMaterial({ color: '#7cf2ff', toneMapped: false }));
      addMesh(group, strip(F, -half - 0.9, half + 0.9, 0.01, '#3b3f70', { skip: gapSkip }), flatMat({ rough: 0.4 }));
    }
    // Chasms under the gaps, void beside ledges.
    for (const g of F.gaps) addMesh(group, strip(F, -half - 8, half + 8, 0.0, T.space ? '#05051a' : T.voidGlow ? (s => (Math.sin(s * 0.7) + Math.sin(s * 2.3) * 0.5 > 0.4 ? '#ffa03a' : '#c8380e')) : T.void, { s0: g.s - 1, s1: g.s + g.len + 1, step: 1, ground: !T.space }), T.voidGlow ? lavaMaterial(shared) : flatMat({ rough: 1 }), { order: 2 });
    for (const l of F.ledges) if (!T.space) addMesh(group, strip(F, l.side > 0 ? half + sh : -half - sh - 30, l.side > 0 ? half + sh + 30 : -half - sh, 0.02, (T.voidGlow ? (s => (Math.sin(s * 0.5) + Math.sin(s * 1.7) * 0.5 > 0.3 ? '#ff8a2a' : '#a8280a')) : T.void), { s0: l.a, s1: l.a + wrap(l.b - l.a, F.L), ground: true }), T.voidGlow ? lavaMaterial(shared) : flatMat({ rough: 0.2 }), { order: 2 });
    // Ramps (wedges) before gaps and standalone ramps.
    for (const g of [...F.gaps, ...F.ramps]) {
      const wedge = strip(F, -half, half, s => 0.04 + Math.max(0, 1.1 * (1 - (g.s - s) / 5)), s => (Math.floor((g.s - s) * 1.6) % 2 ? '#ffd23f' : '#26262e'), { s0: g.s - 5, s1: g.s, step: 1 });
      addMesh(group, wedge, flatMat({ rough: 0.5 }), { cast: true, order: 3 });
      const lip = new THREE.Mesh(merge([['box', [0, 0.55, -0.05], [W, 1.1, 0.1], '#c27c08']]), toy); orientOn(F, lip, g.s, 0, 0); group.add(lip);
    }
    // Zones.
    const zoneMat = {
      mud: flatMat({ rough: 0.3 }), sand: flatMat({ rough: 1 }), ice: flatMat({ rough: 0.05, metalness: 0.2 }),
      lava: lavaMaterial(shared)
    };
    for (const z of F.zones) {
      const col = { mud: s => (Math.sin(s * 1.3) > 0.3 ? '#5a3a22' : '#6e4a2c'), sand: s => (Math.sin(s * 0.9) > 0 ? '#f4d79a' : '#e8c47c'), ice: s => (Math.sin(s * 0.6) > 0 ? '#d6f2ff' : '#bfe6fb'), lava: s => (Math.sin(s * 1.7) > 0.2 ? '#ffb03a' : '#ff5a1a') }[z.kind];
      addMesh(group, strip(F, s => z.d - z.w / 2 * (0.7 + 0.3 * Math.sin(Math.min(1, (wrap(s - z.s, F.L)) / z.len) * Math.PI)), s => z.d + z.w / 2 * (0.7 + 0.3 * Math.sin(Math.min(1, (wrap(s - z.s, F.L)) / z.len) * Math.PI)), 0.055, col, { s0: z.s, s1: z.s + z.len, step: 1 }), zoneMat[z.kind], { order: 3 });
    }
    // Boost pads.
    const padTex = padTexture();
    for (const p of F.pads) { const g = new THREE.Group(); orientOn(F, g, p.s, p.d, 0.07); const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w * 2, 3), new THREE.MeshStandardMaterial({ map: padTex, emissive: '#ffffff', emissiveMap: padTex, emissiveIntensity: 0.6, roughness: 0.4 })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI; m.renderOrder = 4; g.add(m); group.add(g); }
    // Bridges: wherever another stretch of road runs underneath, stand the deck on pillars;
    // everywhere else the raised road sits on a grassy embankment down to the ground.
    const bridge = new Uint8Array(F.n);
    for (let q = 0; q < F.n; q += 2) {
      if (F.py[q] < 3) continue;
      for (let j = 0; j < F.n; j += 2) { const ds = Math.abs(q - j) * DS; if (Math.min(ds, F.L - ds) < 50) continue; if (F.py[q] - F.py[j] > 4 && Math.hypot(F.px[q] - F.px[j], F.pz[q] - F.pz[j]) < half + sh + 14) { for (let o = -24; o <= 24; o++) bridge[(q + o + F.n) % F.n] = 1; break; } }
    }
    const bridgeRanges = []; for (let q = 0; q < F.n; q++) if (bridge[q] && !bridge[(q - 1 + F.n) % F.n]) { let e = q; while (bridge[(e + 1) % F.n] && e - q < F.n) e++; bridgeRanges.push([q * DS, (e + 1) * DS]); }
    if (!T.space) {
      const skirtSkip = [...gapSkip, ...bridgeRanges, ...F.ledges.map(l => [l.a, l.a + wrap(l.b - l.a, F.L)])];
      const skCol = s => new THREE.Color(T.shoulder).offsetHSL(0, 0.02, -0.06 + Math.sin(s * 0.4) * 0.02).getHex();
      for (const sd of [-1, 1]) {
        const pos = [], col = [], idx = []; let prev = false; const c = new THREE.Color();
        for (let s = 0; s <= F.L + 0.01; s += 1) {
          const ss = wrap(s, F.L); if (skirtSkip.some(([a, b]) => wrap(ss - a, F.L) < wrap(b - a, F.L))) { prev = false; continue; }
          frameAt(F, ss, fr); const e = half + sh, y = fr.p[1], hx = fr.R[0], hz = fr.R[2], hl = Math.hypot(hx, hz) || 1;
          pos.push(fr.p[0] + fr.R[0] * sd * e, fr.p[1] + fr.R[1] * sd * e - 0.02, fr.p[2] + fr.R[2] * sd * e);
          const foot = e + Math.max(1.4, y * 1.4);
          const fx = fr.p[0] + hx / hl * sd * foot, fz = fr.p[2] + hz / hl * sd * foot;
          pos.push(fx, groundY(fx, fz) - 0.025, fz);
          c.set(skCol(ss)); col.push(c.r, c.g, c.b, c.r * 0.85, c.g * 0.85, c.b * 0.85);
          const n = pos.length / 3; if (prev) idx.push(...(sd > 0 ? [n - 4, n - 3, n - 2, n - 3, n - 1, n - 2] : [n - 4, n - 2, n - 3, n - 3, n - 2, n - 1])); prev = true;
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
        addMesh(group, g, flatMat({ side: THREE.DoubleSide }));
      }
    }
    // Bridge decks: a slab underneath and pillars down to the ground.
    const postsLayout = coursePosts(F, shortcutGaps(F));
    const pillars = [];
    const lowerRoadNear = (path, clearance) => {
      for (let j = 0; j < path.n; j += 2) {
        if (path.py[j] < wp[1] - 2 && Math.hypot(path.px[j] - wp[0], path.pz[j] - wp[2]) < clearance + 2) return true;
      }
      return false;
    };
    for (const [a, b] of bridgeRanges) {
      addMesh(group, strip(F, -half - sh, half + sh, -0.6, T.space ? '#2a2f5a' : '#c9c2b8', { s0: a, s1: b, step: 1 }), flatMat({ rough: 0.6, side: THREE.DoubleSide }), { cast: true });
      for (let s = a + 4; s < b - 2; s += 9) for (const sd of [-1, 1]) {
        worldAt(F, s, sd * (half + 1), -0.9, wp, fr);
        if (wp[1] <= 1 || lowerRoadNear(F, half + sh) || (scP && lowerRoadNear(scP, sct.bw / 2))) continue;
        const bottom = groundY(wp[0], wp[2]);
        pillars.push([wp[0], bottom, wp[2], 0, 1, wp[1] - bottom]);
      }
    }
    if (pillars.length) { const pg = merge([['cyl', [0, 0.5, 0], [0.9, 1, 0.9], T.space ? '#4a3f86' : '#e8e2d8']]); const m = new THREE.InstancedMesh(pg, toy, pillars.length); const d0 = new THREE.Object3D(); pillars.forEach((it, i) => { d0.position.set(it[0], it[1], it[2]); d0.scale.set(1, it[5], 1); d0.updateMatrix(); m.setMatrixAt(i, d0.matrix); }); m.castShadow = true; group.add(m); }
    // Walls along the boundary (not over gaps, ledges, or where the shortcut leaves and rejoins).
    const wallGeo = propGeo({ fence: 'barrier', rail: 'barrier', log: 'stump', rockwall: 'rock', snowbank: 'snowman', neon: 'barrier', glow: 'crystal' }[T.wall] || 'barrier');
    const wallPieces = [];
    const wallKind = T.wall;
    const wg = wallKind === 'rockwall' ? propGeo('rock') : wallKind === 'snowbank' ? merge([['lowball', [0, 0.45, 0], [1.6, 0.8, 1.2], '#ffffff']]) : wallKind === 'log' ? merge([['cyl', [0, 0.45, 0], [0.45, 3.1, 0.45], '#8a5a3a', [0, 0, Math.PI / 2]]]) : wallKind === 'neon' ? merge([['rbox', [0, 0.4, 0], [3.0, 0.35, 0.3], '#ff4fd8', [0, 0, 0], 1.6], ['box', [0, 0.2, 0], [0.12, 0.4, 0.12], '#26213a']]) : wallKind === 'glow' ? merge([['rbox', [0, 0.35, 0], [3.0, 0.22, 0.22], '#7cf2ff', [0, 0, 0], 1.8]]) : wallKind === 'rail' ? merge([['rbox', [0, 0.55, 0], [3.0, 0.25, 0.15], '#dfe6ee'], ['box', [0, 0.3, 0], [0.14, 0.6, 0.14], '#9aa3ad']]) : merge([['rbox', [0, 0.45, 0], [3.0, 0.9, 0.5], (x) => (Math.floor((x + 5) * 1.4) % 2 ? T.kerb[0] : '#ffffff')]]);
    void wallGeo;
    const mouth = sct ? [[sct.a - 2, sct.a + 26, sct.sideA], [sct.b - 26, sct.b + 2, sct.sideB]] : [];
    for (let s = 0; s < F.L; s += 3.1) {
      if (gapSkip.some(([a, b]) => wrap(s - a + 4, F.L) < b - a + 8)) continue;
      for (const sd of [-1, 1]) {
        if (F.ledges.some(l => l.side === sd && wrap(s - l.a, F.L) < wrap(l.b - l.a, F.L))) continue;
        if (mouth.some(([a, b, side]) => side === sd && wrap(s - a, F.L) < b - a)) continue;
        worldAt(F, s, sd * (half + sh + 0.5), 0, wp, fr);
        wallPieces.push([wp[0], wp[1], wp[2], Math.atan2(fr.T[0], fr.T[2]) + Math.PI / 2, 1]);
      }
    }
    instanced(group, wg, wallPieces, wallKind === 'neon' || wallKind === 'glow' ? null : inkThin, !T.space);
    // Shortcut: its own road, soft walls, a gate with the tier it needs.
    let gate = null;
    if (sct) {
      const P = scP, bw = sct.bw, gaps = shortcutGaps(F).map(g => [g.s, g.s + g.len]);
      const scMat = new THREE.MeshStandardMaterial({ map: roadTexture({ road: T.sc, line: th.line || '#fff', night: T.night }), roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      if (T.night) { scMat.emissive = C('#ffffff'); scMat.emissiveMap = scMat.map; scMat.emissiveIntensity = 0.15; }
      addMesh(group, strip(P, -bw / 2, bw / 2, 0.03, '#ffffff', { skip: gaps, step: 1 }), scMat, { order: 2 });
      for (const sd of [-1, 1]) addMesh(group, strip(P, sd > 0 ? bw / 2 : -bw / 2 - 0.7, sd > 0 ? bw / 2 + 0.7 : -bw / 2, 0.05, s => (Math.floor(s / 2) % 2 ? '#ffffff' : '#ffb21e'), { skip: gaps, s0: 10 }), flatMat({ rough: 0.5 }), { order: 2 });
      const posts = postsLayout.guide.map(({ base }) => [...base, 0, 1]);
      instanced(group, merge([['cyl', [0, 0.5, 0], [0.16, 1, 0.16], (x, y) => (y > 0.5 ? '#ffffff' : '#ff5d5d')], ['ball', [0, 1.05, 0], [0.2, 0.2, 0.2], '#ffd23f', [0, 0, 0], 0.6]]), posts, inkThin);
      for (const g of shortcutGaps(F)) {
        const glow = sct.kind === 'lavafly';
        addMesh(group, strip(P, -bw / 2 - 10, bw / 2 + 10, 0.0, sct.kind === 'starfly' ? '#05051a' : glow ? (s => (Math.sin(s * 0.7) + Math.sin(s * 2.3) * 0.5 > 0.4 ? '#ffa03a' : '#c8380e')) : '#5a2a1e', { s0: g.s - 1, s1: g.s + g.len + 1, step: 1 }), glow ? lavaMaterial(shared) : flatMat({ rough: 1 }), { order: 3 });
        addMesh(group, strip(P, -bw / 2, bw / 2, s => 0.04 + Math.max(0, 1.1 * (1 - (g.s - s) / 5)), s => (Math.floor((g.s - s) * 1.6) % 2 ? '#7cf2a5' : '#26262e'), { s0: g.s - 5, s1: g.s, step: 1 }), flatMat({ rough: 0.5 }), { cast: true, order: 3 });
      }
      if (sct.kind === 'mud') { addMesh(group, strip(P, -bw / 2 + 0.6, bw / 2 - 0.6, 0.06, s => (Math.sin(s * 1.1) > 0.2 ? '#5a3a22' : '#6e4a2c'), { s0: 18, s1: P.L - 18, step: 1 }), flatMat({ rough: 0.3 }), { order: 3 }); }
      if (sct.kind === 'tunnel') { const arches = []; for (let s = 30; s < P.L - 30; s += 5) { worldAt(P, s, 0, 0, wp, fr); arches.push([wp[0], wp[1], wp[2], Math.atan2(fr.T[0], fr.T[2]), 1]); } instanced(group, merge([['torus', [0, 0, 0], [bw / 2 + 1.2, bw / 2 + 1.2, 2.2], (x, y) => (y > 0 ? '#9fb0c8' : '#9fb0c8')]]), arches, inkThin); }
      // Gate arch.
      gate = new THREE.Group(); orientOn(F, gate, sct.a + sct.gate, sct.dmA, 0); group.add(gate);
      for (const sd of [-1, 1]) { const post = new THREE.Mesh(merge([['rbox', [0, 2.4, 0], [0.55, 4.8, 0.55], '#ffffff'], ['ball', [0, 5.0, 0], [0.4, 0.4, 0.4], '#ffd23f', [0, 0, 0], 0.6]]), toy); post.position.x = sd * (bw / 2 + 0.8); post.add(new THREE.Mesh(post.geometry, inkThin)); post.castShadow = true; gate.add(post); }
      const okTex = gateTexture(sct.tier, true), noTex = gateTexture(sct.tier, false);
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(bw + 1.4, 2.0), new THREE.MeshBasicMaterial({ map: noTex, toneMapped: false, side: THREE.DoubleSide })); ban.position.y = 4.3; ban.rotation.y = Math.PI; gate.add(ban);
      const bar = new THREE.Mesh(merge([['rbox', [0, 0, 0], [bw + 1, 0.45, 0.3], (x) => (Math.floor((x + 10) * 1.2) % 2 ? '#ff4040' : '#ffffff')]]), toy); bar.position.y = 1.0; bar.castShadow = true; gate.add(bar);
      gate.userData = { ban, bar, okTex, noTex, ok: null };
    }
    // Finish arch, checker line, grandstands and fans.
    const fin = new THREE.Group(); orientOn(F, fin, 0, 0, 0); group.add(fin);
    const ck = checker(); ck.repeat.set(W / 2, 1);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.4), new THREE.MeshStandardMaterial({ map: ck, roughness: 0.6 })); line.rotation.x = -Math.PI / 2; line.position.y = 0.06; line.renderOrder = 4; fin.add(line);
    const archGeo = merge([['rbox', [-(half + 1.2), 3.4, 0], [0.8, 6.8, 0.8], '#ffffff'], ['rbox', [half + 1.2, 3.4, 0], [0.8, 6.8, 0.8], '#ffffff'], ['ball', [-(half + 1.2), 7.1, 0], [0.6, 0.6, 0.6], '#ff5d73'], ['ball', [half + 1.2, 7.1, 0], [0.6, 0.6, 0.6], '#ff5d73']]);
    const arch = new THREE.Mesh(archGeo, toy); arch.castShadow = true; arch.add(new THREE.Mesh(archGeo, ink)); fin.add(arch);
    const ban2 = new THREE.Mesh(new THREE.BoxGeometry(W + 3.2, 1.3, 0.5), new THREE.MeshStandardMaterial({ map: (() => { const t = checker(); t.repeat.set((W + 3) / 2.5, 1); return t; })(), roughness: 0.6 })); ban2.position.y = 6.4; fin.add(ban2);
    const stands = [], fans = [];
    for (const sd of [-1, 1]) {
      worldAt(F, -4, sd * (half + sh + 7), 0, wp, fr); const yaw = Math.atan2(fr.T[0], fr.T[2]) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      const standY = groundY(wp[0], wp[2]);
      stands.push([wp[0], standY, wp[2], yaw, 1]);
      for (let i = 0; i < 18; i++) { const row = i % 3, col = Math.floor(i / 3); const lx = -5 + col * 2 + (row % 2) * 0.6, lz = -0.8 + row * 0.9; const cx = Math.cos(yaw), sx2 = Math.sin(yaw); fans.push({ x: wp[0] + lx * cx + lz * sx2, z: wp[2] - lx * sx2 + lz * cx, y: standY + 1.6 + row * 0.7, yaw, k: i + (sd > 0 ? 18 : 0) }); }
    }
    instanced(group, propGeo('stand'), stands, inkProp);
    const fanMeshes = [0, 1, 2, 3, 4, 5].map(v => { const m = new THREE.InstancedMesh(propGeo('fan', v), toy, 6); m.castShadow = true; group.add(m); return m; });
    // Roadside: the theme lines both sides of the road, close enough to read at speed.
    const busyS = s => (sct && (wrap(s - sct.a + 6, F.L) < 34 || wrap(s - sct.b + 28, F.L) < 34)) || wrap(s + 16, F.L) < 30;
    for (const [kind, every, clear, nv, face, fixedV] of T.side || []) {
      const byVar = {};
      for (let s = 3 + rnd() * every; s < F.L; s += every * (0.75 + rnd() * 0.5)) {
        if (busyS(s)) continue;
        for (const sd of [-1, 1]) {
          if (rnd() < 0.12) continue;
          frameAt(F, s, fr); const hl = Math.hypot(fr.R[0], fr.R[2]) || 1, rx = fr.R[0] / hl, rz = fr.R[2] / hl;
          const dist = half + sh + clear + Math.max(0, fr.p[1]) * 1.45 + rnd() * clear * 0.6;
          const x = fr.p[0] + rx * sd * dist, z = fr.p[2] + rz * sd * dist;
          if (nearTrack(x, z, F, scP) < half + sh + clear * 0.5) continue;
          const v = fixedV ?? Math.floor(rnd() * nv), yaw = face === 'face' ? Math.atan2(-rx * sd, -rz * sd) : rnd() * 6.28;
          const y = T.space ? fr.p[1] - 1.5 + (kind === 'asteroid' ? 2 + rnd() * 4 : 0) : groundY(x, z);
          (byVar[v] = byVar[v] || []).push([x, y, z, yaw, face === 'face' ? 1 : 0.8 + rnd() * 0.45]);
        }
      }
      for (const [v, list] of Object.entries(byVar)) instanced(group, propGeo(kind, +v), list, kind === 'tower' || kind === 'sign' ? inkThin : inkProp, !['lamp', 'mushroom', 'log2', 'sign', 'snowman', 'umbrella'].includes(kind));
    }
    if (postsLayout.flags.length) {
      const flags = new THREE.InstancedMesh(propGeo('bunting'), toy, postsLayout.flags.length);
      const poleGeo = merge([['cyl', [0, 3.2, 0], [0.14, 6.4, 0.14], '#ffffff']]);
      const poles = new THREE.InstancedMesh(poleGeo, toy, postsLayout.flags.length * 2);
      const node = new THREE.Object3D();
      postsLayout.flags.forEach(({ s, halfSpan }, i) => {
        for (const [j, side] of [-1, 1].entries()) {
          orientOn(F, node, s, side * halfSpan, 0);
          node.scale.setScalar(1); node.updateMatrix(); poles.setMatrixAt(2 * i + j, node.matrix);
        }
        orientOn(F, node, s, 0, 0);
        node.scale.set(halfSpan * 2, 1, 1); node.updateMatrix(); flags.setMatrixAt(i, node.matrix);
      });
      group.add(flags, poles);
    }
    if (T.crowds) { const list = []; for (let i = 0; i < T.crowds; i++) { const s = F.L * (0.12 + i / T.crowds * 0.8); if (busyS(s)) continue; frameAt(F, s, fr); const sd = i % 2 ? 1 : -1, hl = Math.hypot(fr.R[0], fr.R[2]) || 1, rx = fr.R[0] / hl, rz = fr.R[2] / hl, dist = half + sh + 3 + Math.max(0, fr.p[1]) * 1.45; const x = fr.p[0] + rx * sd * dist, z = fr.p[2] + rz * sd * dist; if (nearTrack(x, z, F, scP) < half + sh + 1) continue; list.push([x, T.space ? fr.p[1] - 0.5 : groundY(x, z), z, Math.atan2(-rx * sd, -rz * sd), 1]); } instanced(group, propGeo('crowd'), list, inkThin); }
    if (T.coast) { const lh = new THREE.Mesh(propGeo('lighthouse'), toy); lh.position.set(255, 0, -40); lh.castShadow = true; lh.add(new THREE.Mesh(lh.geometry, inkProp)); group.add(lh); const pier = new THREE.Mesh(propGeo('pier'), toy); pier.position.set(-40, -0.4, 250); pier.add(new THREE.Mesh(pier.geometry, inkThin)); group.add(pier); }
    if (T.dapple) { const tex = canvasTex(64, 64, (g2, w2, h2) => { const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,250,210,0.9)'); gr.addColorStop(1, 'rgba(255,250,210,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w2, h2); }); const n = 120, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, toneMapped: false }), n), d0 = new THREE.Object3D(); for (let i = 0; i < n; i++) { const s = rnd() * F.L; worldAt(F, s, (rnd() - 0.5) * (W + 4), 0.07, wp, fr); d0.position.set(...wp); d0.rotation.set(0, rnd() * 6, 0); const k = 1.5 + rnd() * 2.5; d0.scale.set(k, 1, k * (0.6 + rnd() * 0.6)); d0.updateMatrix(); m.setMatrixAt(i, d0.matrix); } m.renderOrder = 5; group.add(m); }
    // Scenery: scattered props (instanced, ink twins) and a ring of big backdrop pieces.
    for (const [kind, n, clear, spread] of T.props) {
      const byVar = {};
      for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
        const q = Math.floor(rnd() * F.n), sd = rnd() < 0.5 ? -1 : 1, dist = half + sh + clear + rnd() * spread;
        const x = F.px[q] + F.rx[q] * sd * dist, z = F.pz[q] + F.rz[q] * sd * dist;
        if (nearTrack(x, z, F, scP) < half + sh + clear * 0.8) continue;
        const v = Math.floor(rnd() * 2); (byVar[v] = byVar[v] || []).push([x, groundY(x, z), z, rnd() * 6.28, 0.8 + rnd() * 0.5]); i++;
      }
      for (const [v, list] of Object.entries(byVar)) instanced(group, propGeo(kind, +v), list, null, false);
    }
    for (const [kind, n] of T.back) {
      const byVar = {};
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd() * 0.3, r = (kind === 'planet' ? 420 : kind === 'tower' ? 230 : 300) + rnd() * 60; const v = i % 3; (byVar[v] = byVar[v] || []).push([Math.cos(a) * r, kind === 'planet' ? 60 + rnd() * 120 : 0, Math.sin(a) * r, rnd() * 6, kind === 'planet' ? 1 + rnd() * 1.5 : 1.4 + rnd() * 1.2]); }
      for (const [v, list] of Object.entries(byVar)) instanced(group, propGeo(kind, +v), list, kind === 'planet' ? null : inkProp, false);
    }
    // Obstacles (each its own mesh so it can be knocked away).
    const obst = F.obstacles.map(o => { const g = propGeo(o.kind); const m = new THREE.Mesh(g, toy); m.castShadow = true; m.add(new THREE.Mesh(g, inkThin)); orientOn(F, m, o.s, o.d, 0, o.s % 3); group.add(m); m.userData.home = { p: m.position.clone(), q: m.quaternion.clone() }; m.userData.fly = null; return m; });
    // Hazards.
    const hz = F.hazards.map(h => {
      const g = propGeo(h.obj), m = new THREE.Mesh(g, toy); m.castShadow = true; m.add(new THREE.Mesh(g, inkThin)); group.add(m);
      let warn = null;
      if (h.kind === 'drop') { warn = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false })); warn.renderOrder = 5; group.add(warn); const dot = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false })); warn.add(dot); }
      return { m, warn, spin: 0 };
    });
    // Parts: instanced per kind (pickups glow and bob), with a ring + beam so they read from far away.
    const PCAP = F.parts.length + 60;
    const partMeshes = [0, 1, 2, 3].map(k => { const g = partGeo(k); const m = new THREE.InstancedMesh(g, toy, PCAP); m.frustumCulled = false; m.castShadow = true; group.add(m); const o = new THREE.InstancedMesh(g, inkThin, PCAP); o.instanceMatrix = m.instanceMatrix; o.frustumCulled = false; group.add(o); m.userData.ink = o; return m; });
    const beam = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.9, 7, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.16, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), PCAP);
    beam.frustumCulled = false; beam.renderOrder = 6; group.add(beam);
    const halo = new THREE.InstancedMesh(new THREE.RingGeometry(0.75, 1.05, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false }), PCAP);
    halo.frustumCulled = false; halo.renderOrder = 6; group.add(halo);
    return { group, obst, hz, gate, partMeshes, beam, halo, fans, fanMeshes };
  }

  // ---------- vehicles ----------
  const vehicleCache = {}, glassShapes = [], drivers = new Map();
  const glassMaterial = new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2, depthWrite: false });
  const outerFlame = [new THREE.ConeGeometry(0.3, 1.4, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.85, toneMapped: false })];
  const innerFlame = [new THREE.ConeGeometry(0.16, 0.9, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff4a8', toneMapped: false })];
  function vehicleModel(tier, look) {
    const spec = vehicleSpec(tier, look.paint);
    const key = tier + '|' + look.paint + '|' + look.sticker;
    if (!vehicleCache[key]) vehicleCache[key] = merge([...spec.body, ...stickerParts(look.sticker, spec.sticker)]);
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const bm = new THREE.Mesh(vehicleCache[key], toy); bm.castShadow = true; bm.add(new THREE.Mesh(vehicleCache[key], ink)); body.add(bm);
    const wheels = spec.wheels.map(([x, y, z, r, w, rim, knobby]) => { const g = wheelGeo(r, w, rim, !!knobby); const m = new THREE.Mesh(g, toy); m.position.set(x, y, z); m.castShadow = true; m.add(new THREE.Mesh(g, inkThin)); root.add(m); m.userData.front = z > 0; return m; });
    if (spec.glass.length) { const gm = new THREE.Mesh(glassShapes[tier] ??= merge(spec.glass), glassMaterial); gm.renderOrder = 3; body.add(gm); }
    const level=Math.max(tier,look.rank||0), uniform=look.driver+'-'+level+'-'+tier;
    if (!drivers.has(uniform)) drivers.set(uniform,driverGeo(look.driver,level,tier));
    const drv=new THREE.Mesh(drivers.get(uniform),toy); drv.castShadow=true; drv.position.set(...spec.seat); body.add(drv);
    const flames = (spec.flames.length ? spec.flames : [[0, 0.4, -0.9, 0.6]]).map(([x, y, z, s]) => {
      const f = new THREE.Group(); f.position.set(x, y, z); f.scale.setScalar(s);
      const o = new THREE.Mesh(...outerFlame); o.position.z = -0.7; f.add(o);
      const i = new THREE.Mesh(...innerFlame); i.position.z = -0.45; f.add(i);
      root.add(f); return f;
    });
    root.userData = { body, wheels, drv, flames, spec };
    return root;
  }
  let carObjs = [], carGroup = new THREE.Group(); scene.add(carGroup);
  function carObj(c) {
    const g = new THREE.Group(); g.userData = { tiers: [], disp: c.tier, morph: null, look: c.look, lean: 0 };
    carGroup.add(g); return g;
  }
  function tierModel(obj, t) {
    const u = obj.userData;
    if (!u.tiers[t]) { u.tiers[t] = vehicleModel(t, u.look); obj.add(u.tiers[t]); }
    return u.tiers[t];
  }
  // Player marker: a soft ring on the road and a bobbing arrow.
  const marker = new THREE.Group();
  const mRing = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7cf2a5', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false })); mRing.position.y = 0.08; mRing.renderOrder = 7; marker.add(mRing);
  const shieldBall = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 16), new THREE.MeshBasicMaterial({ color: '#7cf2ff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending })); shieldBall.position.y = 0.9;

  // ---------- race setup ----------
  let mode = 'title', shake = 0, evoPull = 0, fovKick = 0, orbit = 0, flash = 0;
  function setRace(race) {
    R = race; F = race.F; const def = race.def; th = THEMES[def.theme];
    if (course) scene.remove(course.group);
    if (!built[def.id]) built[def.id] = buildCourse(def);
    course = built[def.id]; scene.add(course.group);
    scene.remove(carGroup); carGroup = new THREE.Group(); scene.add(carGroup);
    carObjs = R.cars.map(c => carObj(c));
    carObjs[0].add(marker); carObjs[0].add(shieldBall);
    // Theme light.
    skyMat.uniforms.uT.value.set(th.sky[0]); skyMat.uniforms.uH.value.set(th.sky[1]); skyMat.uniforms.uStars.value = th.night ? 1 : 0;
    scene.fog = th.fog ? new THREE.Fog(th.sky[1], th.fog * 0.6, th.fog * 2.2) : null;
    if (!built[def.id].env) built[def.id].env = bakeEnv(th.sky[0], th.sky[1], th.ground ? th.ground[0] : '#202040');
    scene.environment = built[def.id].env; scene.environmentIntensity = th.night ? 0.55 : 0.42;
    sun.color.set(th.sun); sun.intensity = th.night ? 1.7 : 3.1; hemi.intensity = th.night ? 0.55 : 0.42;
    hemi.color.set(th.night ? '#8a7aff' : '#bfe3ff'); hemi.groundColor.set(th.ground ? th.ground[1] : '#202040');
    rim.color.set(th.voidGlow ? '#ff8a3a' : th.night ? '#ff7ae0' : '#bfe0ff'); rim.intensity = th.night ? 1.4 : 1.0;
    shared.uGlowK.value = th.night ? 1.6 : 0.9;
    flyers.length = 0;
    snap();
  }

  // ---------- per-frame ----------
  const tmp = v3(), tmp2 = v3();
  function carTransform(obj, c, now, dt) {
    const P = pathOf(R, c), u = obj.userData;
    const targetSlip = c.drift * 0.4;
    u.slip = (u.slip || 0) + (targetSlip - (u.slip || 0)) * (1 - Math.exp(-12 * dt));
    const slip = u.slip, spin = c.spin > 0 ? c.roll : 0;
    let h = c.h;
    if (c.fall > 0) h = c.h;
    orientOn(P, obj, posOf(c), c.d, h + (c.air ? 0 : Math.sin(now * 28 + c.id) * 0.012 * Math.min(1, c.v / 10)), c.psi + slip + spin);
    if (c.air) obj.rotateX(-Math.max(-0.3, Math.min(0.3, c.vh * 0.025)));
    // Which model shows, and the transform animation.
    let m = u.morph;
    if (m) { m.t += dt; if (m.t > m.len) { u.morph = m = null; } }
    const want = m && m.kind === 'up' && m.t < m.swap ? m.from : c.tier;
    if (want !== u.disp || !u.tiers[want] || !u.tiers[want].visible) { u.disp = want; u.tiers.forEach(t => t && (t.visible = false)); tierModel(obj, want).visible = true; }
    const model = tierModel(obj, u.disp), mu = model.userData;
    let sx = 1, sy = 1, sz = 1;
    if (m && m.kind === 'up') {
      if (m.t < m.swap) { const k = m.t / m.swap; const j = Math.sin(m.t * 60) * 0.08 * k; sx = 1 + j + k * 0.15; sy = 1 - k * 0.25; sz = 1 + j; }
      else { const k = (m.t - m.swap) / (m.len - m.swap), e = Math.exp(-k * 5) * Math.cos(k * 14); sx = 1 - e * 0.35 + 0.0; sy = 1 + e * 0.5; sz = 1 - e * 0.25; const grow = 0.55 + 0.45 * Math.min(1, k * 6); sx *= grow; sy *= grow; sz *= grow; }
    } else if (m && m.kind === 'down') { const k = m.t / m.len, e = Math.exp(-k * 4) * Math.cos(k * 18); sx = 1 + e * 0.4; sy = 1 - e * 0.45; sz = 1 + e * 0.3; }
    model.scale.set(sx, sy, sz);
    // Body lean into turns, wheels spin and steer, the driver bobs.
    u.lean += ((c.drift ? -c.drift * 0.1 : 0) - (c.isPlayer ? 0 : 0) - u.lean) * Math.min(1, dt * 8);
    u.hitRoll = (u.hitRoll || 0) * Math.exp(-dt * 11);
    u.hitPitch = (u.hitPitch || 0) * Math.exp(-dt * 11);
    mu.body.rotation.z = u.lean + u.hitRoll;
    mu.body.rotation.x = (c.boost > 0 ? -0.04 : 0) + u.hitPitch;
    for (const w of mu.wheels) { w.rotation.x = c.wheel; if (w.userData.front) w.rotation.y = (c.aimSteer || 0) * 0.35; }
    mu.drv.position.y = mu.spec.seat[1] + Math.abs(Math.sin(now * 9 + c.id)) * 0.03 * Math.min(1, c.v / 8);
    mu.drv.rotation.z = -u.lean * 1.5; mu.drv.rotation.y = (c.aimSteer || 0) * -0.3;
    const always = c.tier === 4 && u.disp === 4;
    for (const f of mu.flames) { f.visible = c.boost > 0 || always; if (f.visible) { const k = (c.boost > 0 ? 1 : 0.45) * (0.85 + Math.sin(now * 55 + c.id) * 0.15); f.scale.set(k, k, k * (c.boost > 0 ? 1.4 : 0.8)); } }
  }
  function emitCarFx(c, obj, dt, now) {
    if (c.fall > 0 || c.air) return;
    const T = TIERS[c.tier];
    if (c.drift) {
      const n = c.dtier ? 3 : 1;
      for (let k = 0; k < n; k++) for (const sx of [-T.half, T.half]) spark(obj.localToWorld(tmp2.set(sx, 0.08, -T.len * 0.6)), v3(rand(3), 1.5 + Math.random() * 2.5, rand(3)), SPARK_COL[c.dtier], 0.25 + Math.random() * 0.25);
      if (Math.random() < 0.3) puff(obj.localToWorld(tmp.set(0, 0.1, -T.len * 0.7)), v3(0, 0.6, 0), 0.7, 0.6);
    }
    const s = c.surf;
    if ((s === 'mud' || s === 'mudlane' || s === 'sand' || s === 'grass') && c.v > 6 && Math.random() < 0.5) { const col = s === 'sand' ? '#f0d090' : s === 'grass' ? '#7cbf55' : '#6e4a2c'; spark(obj.localToWorld(tmp.set(rand(T.half * 2), 0.1, -T.len * 0.6)), v3(rand(2), 2 + Math.random() * 2, rand(2)), col, 0.5); }
    if (c.boost > 0 && Math.random() < 0.7) spark(obj.localToWorld(tmp.set(rand(0.4), 0.5, -T.len - 0.5)), v3(rand(1), 0.5, rand(1)), Math.random() < 0.5 ? '#ffd23f' : '#ff7a1f', 0.28);
    if (th.space && c.isPlayer && Math.random() < 0.4) spark(obj.localToWorld(tmp.set(rand(1), 0.3, -T.len)), v3(0, 0, 0), '#7cf2ff', 0.3, 0);
  }

  function event(e) {
    if (!R) return;
    const c = e.car !== undefined ? R.cars[e.car] : null, obj = c ? carObjs[c.id] : null, me = c && c.isPlayer;
    const at = () => obj ? obj.position.clone() : v3();
    switch (e.type) {
      case 'evolve': {
        obj.userData.morph = { kind: 'up', t: 0, swap: me ? 0.34 : 0.2, len: me ? 1.1 : 0.7, from: e.tier - 1, to: e.tier };
        if (me) { evoPull = 1; fovKick = 6; shake = Math.max(shake, 0.25); flyIn(obj); }
        for (let k = 0; k < (me ? 40 : 14); k++) spark(at().add(v3(0, 1, 0)), v3(rand(10), 2 + Math.random() * 8, rand(10)), ['#fff4a8', '#ffd23f', '#7cf2ff'][k % 3], 0.6);
        break;
      }
      case 'devolve': case 'crash': {
        obj.userData.morph = { kind: 'down', t: 0, len: 0.9 };
        for (let k = 0; k < (e.type === 'devolve' ? 16 : 7); k++) bit(at().add(v3(0, 0.9, 0)), v3(rand(12), 5 + Math.random() * 7, rand(12)));
        for (let k = 0; k < 10; k++) puff(at().add(v3(rand(1.5), 0.6 + Math.random(), rand(1.5))), v3(rand(3), 1 + Math.random() * 2, rand(3)), 1.3, 0.9, e.cause === 'lava' ? '#5a4a48' : '#ffffff');
        for (let k = 0; k < 14; k++) spark(at().add(v3(0, 0.7, 0)), v3(rand(8), Math.random() * 6, rand(8)), '#ffe066', 0.4);
        if (me) shake = e.type === 'devolve' ? 0.9 : 0.6;
        break;
      }
      case 'contact': {
        const other = carObjs[e.other];
        if (!obj || !other) break;
        const at = obj.position.clone().lerp(other.position, 0.5);
        at.y += 0.45;
        const kick = 0.06 + e.strength * 0.09;
        if (e.kind === 'rear') { obj.userData.hitPitch = kick; other.userData.hitPitch = -kick; }
        else { obj.userData.hitRoll = e.side * kick; other.userData.hitRoll = -e.side * kick; }
        for (let i = 0; i < 5; i++) spark(at, v3(rand(3), 1 + Math.random() * 3, rand(3)), '#ffe398', 0.22);
        if (e.player) shake = Math.max(shake, 0.08 + e.strength * 0.08);
        break;
      }
      case 'shield': if (me) { shieldBall.material.opacity = 0.5; shake = 0.4; } for (let k = 0; k < 20; k++) spark(at().add(v3(0, 1, 0)), v3(rand(8), Math.random() * 5, rand(8)), '#7cf2ff', 0.5); break;
      case 'bump': if (obj) for (let k = 0; k < 5; k++) puff(at().add(v3(rand(1), 0.5, rand(1))), v3(rand(2), 1, rand(2)), 0.6, 0.5); if (me) shake = Math.max(shake, 0.25); break;
      case 'knock': { const o = course.obst[e.i]; if (o) { o.userData.fly = { v: v3(rand(6), 7 + Math.random() * 3, rand(6)).add(obj ? tmp.set(0, 0, 0).add(obj.getWorldDirection(v3()).multiplyScalar(c.v * 0.5)) : v3()), w: v3(rand(14), rand(14), rand(14)), t: 0 }; } break; }
      case 'scrape': if (obj) { const p = obj.localToWorld(v3(e.side * 0.6, 0.3, 0.3)); for (let k = 0; k < 6; k++) spark(p, v3(rand(4), Math.random() * 3, rand(4)), '#ffe066', 0.3); } break;
      case 'land': if (obj) for (let k = 0; k < 7; k++) puff(at(), v3(rand(4), 0.6, rand(4)), 0.8, 0.5); if (me) shake = Math.max(shake, 0.3); break;
      case 'boost': if (obj && e.kind === 'drift') for (let k = 0; k < 14; k++) spark(obj.localToWorld(v3(0, 0.4, -1)), v3(rand(5), Math.random() * 3, rand(5)), SPARK_COL[e.tier], 0.4); break;
      case 'part': if (obj && (me || Math.random() < 0.5)) for (let k = 0; k < (me ? 12 : 4); k++) spark(at().add(v3(0, 1.2, 0)), v3(rand(5), 3 + Math.random() * 4, rand(5)), ['#ffd23f', '#4fe0ff', '#ff5d4a', '#7cf26a'][e.kind], 0.45); break;
      case 'fall': if (me) shake = 0.4; break;
      case 'drop': { worldAt(F, e.s, e.d, 0.3, wp, fr); for (let k = 0; k < 16; k++) puff(v3(...wp), v3(rand(6), 1 + Math.random() * 3, rand(6)), 1.1, 0.8, e.obj === 'lava' ? '#ff9a3a' : '#d8cfc4'); const dist = obj ? 99 : carObjs[0].position.distanceTo(v3(...wp)); if (dist < 30) shake = Math.max(shake, 0.4); break; }
      case 'blocked': if (me) shake = Math.max(shake, 0.3); if (obj) for (let k = 0; k < 8; k++) spark(at().add(v3(0, 0.8, 0)), v3(rand(5), Math.random() * 4, rand(5)), '#ff5d5d', 0.35); break;
      case 'finish': confetti(carObjs[0].position.clone().add(v3(0, 1, 0)), 120); break;
      case 'aifinish': if (obj) confetti(obj.position.clone().add(v3(0, 2, 0)), 20); break;
    }
  }
  function flyIn(obj) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; flyers.push({ k: i % 4, obj, off: v3(Math.cos(a) * 4.5, 2.5 + Math.random() * 2, Math.sin(a) * 4.5), t: -i * 0.025, len: 0.36, rot: Math.random() * 6 }); }
  }

  function updateCourse(now, dt) {
    const p = R.player, cs = course;
    // Parts.
    const counts = [0, 0, 0, 0]; let bn = 0;
    const d = new THREE.Object3D();
    const put = (part, P, s) => {
      const k = part.kind % 4, bob = Math.sin(now * 3 + s) * 0.18;
      worldAt(P, s, part.d, 1.0 + part.h + bob, wp, fr);
      d.position.set(...wp); d.rotation.set(0.3, now * 2.2 + s, 0); d.scale.setScalar(1.25); d.updateMatrix();
      cs.partMeshes[k].setMatrixAt(counts[k]++, d.matrix);
      d.rotation.set(0, 0, 0); d.scale.setScalar(1); worldAt(P, s, part.d, part.h > 0 ? part.h - 3 : 0, wp, fr); d.position.set(wp[0], wp[1] + 3.5, wp[2]); d.updateMatrix(); cs.beam.setMatrixAt(bn, d.matrix);
      d.position.set(wp[0], wp[1] + 0.09 + (part.h > 0 ? 0 : 0), wp[2]); d.scale.setScalar(1 + 0.12 * Math.sin(now * 5 + s)); d.updateMatrix(); cs.halo.setMatrixAt(bn, d.matrix); bn++;
    };
    const scP = F.shortcut ? F.shortcut.F : null;
    for (const part of R.parts) if (!(part.off[0] > 0)) put(part, part.br >= 0 ? scP : F, part.s);
    for (const part of R.loose) if (part.on) put(part, part.br >= 0 ? scP : F, part.s);
    cs.partMeshes.forEach((m, k) => { m.count = counts[k]; m.userData.ink.count = counts[k]; m.instanceMatrix.needsUpdate = true; });
    cs.beam.count = bn; cs.halo.count = bn; cs.beam.instanceMatrix.needsUpdate = true; cs.halo.instanceMatrix.needsUpdate = true;
    // Obstacles flying away / coming back.
    R.obst.forEach((o, i) => {
      const m = cs.obst[i], f = m.userData.fly;
      if (f) { f.t += dt; f.v.y -= 22 * dt; m.position.addScaledVector(f.v, dt); m.rotation.x += f.w.x * dt; m.rotation.z += f.w.z * dt; if (m.position.y < -5 || f.t > 3) { m.visible = false; } }
      if (o.down <= 0 && (f || !m.visible)) { m.userData.fly = null; m.visible = true; m.position.copy(m.userData.home.p); m.quaternion.copy(m.userData.home.q); m.scale.setScalar(0.2); }
      if (m.visible && m.scale.x < 1) m.scale.setScalar(Math.min(1, m.scale.x + dt * 3));
    });
    // Hazards.
    R.hz.forEach((h, i) => {
      const o = cs.hz[i];
      if (h.kind === 'roller') {
        orientOn(F, o.m, h.s, h.d0, 0, 0);
        if (h.obj === 'taxi') o.m.rotateY(h.dv > 0 ? Math.PI / 2 : -Math.PI / 2);
        else { o.spin += (h.dv || 0) * dt * 4; o.m.rotateZ(-o.spin); }
      } else {
        const cyc = h.t % h.every, fallT = h.every - 0.25 - cyc;
        o.warn.visible = h.phase === 'warn';
        if (o.warn.visible) { orientOn(F, o.warn, h.s0, h.d0, 0.1); o.warn.scale.setScalar(0.6 + 0.4 * (1 - fallT / 1.35)); o.warn.material.opacity = 0.5 + 0.4 * Math.sin(now * 20); }
        if (h.phase === 'warn' && fallT < 0.9) { o.m.visible = true; worldAt(F, h.s0, h.d0, Math.max(0.5, fallT * 26), wp, fr); o.m.position.set(...wp); o.m.rotation.x += dt * 8; }
        else if (h.phase === 'hit') { worldAt(F, h.s0, h.d0, 0.5, wp, fr); o.m.position.set(...wp); o.m.visible = true; }
        else o.m.visible = false;
      }
    });
    // Gate: green when you have the tier, red barrier otherwise.
    if (cs.gate) { const ok = p.tier >= F.shortcut.tier, u = cs.gate.userData; if (u.ok !== ok) { u.ok = ok; u.ban.material.map = ok ? u.okTex : u.noTex; u.ban.material.needsUpdate = true; } u.bar.position.y += ((ok ? 6.5 : 1.0) - u.bar.position.y) * Math.min(1, dt * 6); u.bar.visible = u.bar.position.y < 6.2; }
    // Fans jump when you are near the line or finished.
    const cheer = R.over || Math.abs(((p.s + 20) % F.L) - 20) < 25;
    const byV = [0, 0, 0, 0, 0, 0];
    for (const f of cs.fans) { const v = f.k % 6; const jump = cheer ? Math.max(0, Math.sin(now * 9 + f.k * 1.7)) * 0.5 : Math.max(0, Math.sin(now * 3 + f.k)) * 0.08; d.position.set(f.x, f.y + jump, f.z); d.rotation.set(0, f.yaw, 0); d.scale.setScalar(1.1); d.updateMatrix(); cs.fanMeshes[v].setMatrixAt(byV[v]++, d.matrix); }
    cs.fanMeshes.forEach((m, v) => { m.count = byV[v]; m.instanceMatrix.needsUpdate = true; });
  }

  function updateParticles(dt) {
    for (let i = 0; i < SPARKS; i++) { const s = sparks[i]; if (s.life > 0) { s.life -= dt; s.v.y -= s.g * dt; s.p.addScaledVector(s.v, dt); M.compose(s.p, Q.identity(), S.setScalar(Math.max(0.1, Math.min(1.4, s.life * 3)))); sparkMesh.setMatrixAt(i, M); sparkMesh.setColorAt(i, s.c); } else sparkMesh.setMatrixAt(i, hide); }
    sparkMesh.instanceMatrix.needsUpdate = true; sparkMesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < PUFFS; i++) { const s = puffs[i]; if (s.life > 0) { s.life -= dt; s.p.addScaledVector(s.v, dt); s.v.multiplyScalar(1 - dt * 1.5); const k = 1 - s.life / s.max; M.compose(s.p, Q.identity(), S.setScalar(s.s * (0.5 + k * 1.3) * Math.min(1, s.life * 3))); puffMesh.setMatrixAt(i, M); puffMesh.setColorAt(i, s.c); } else puffMesh.setMatrixAt(i, hide); }
    puffMesh.instanceMatrix.needsUpdate = true; puffMesh.instanceColor.needsUpdate = true;
    const bc = [0, 0, 0];
    for (const b of bits) { if (b.life <= 0) continue; b.life -= dt; b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.1 && b.v.y < 0) { b.p.y = 0.1; b.v.y *= -0.45; b.v.x *= 0.7; b.v.z *= 0.7; b.w.multiplyScalar(0.7); } b.r.addScaledVector(b.w, dt); E.set(b.r.x, b.r.y, b.r.z); M.compose(b.p, Q.setFromEuler(E), S.setScalar(b.s * Math.min(1, b.life * 2))); if (bc[b.k] < BITS) bitMeshes[b.k].setMatrixAt(bc[b.k]++, M); }
    bitMeshes.forEach((m, k) => { m.count = bc[k]; m.instanceMatrix.needsUpdate = true; });
    for (let i = 0; i < CONF; i++) { const c = confs[i]; if (c.life > 0) { c.life -= dt; c.v.y -= 9 * dt; c.v.multiplyScalar(1 - dt * 1.2); c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt); E.set(c.r.x, c.r.y, c.r.z); M.compose(c.p, Q.setFromEuler(E), S.setScalar(Math.min(1, c.life * 2))); confMesh.setMatrixAt(i, M); confMesh.setColorAt(i, c.c); } else confMesh.setMatrixAt(i, hide); }
    confMesh.instanceMatrix.needsUpdate = true; confMesh.instanceColor.needsUpdate = true;
    // Fly-in parts.
    const fc = [0, 0, 0, 0];
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i]; f.t += dt; if (f.t > f.len) { flyers.splice(i, 1); const o = f.obj.position; for (let k = 0; k < 4; k++) spark(o.clone().add(v3(rand(1.5), 1 + Math.random(), rand(1.5))), v3(rand(4), 2 + Math.random() * 3, rand(4)), '#ffffff', 0.25); continue; }
      if (f.t < 0) continue;
      const k = f.t / f.len, e = k * k * (3 - 2 * k);
      const p = f.obj.position.clone().add(f.off.clone().multiplyScalar(1 - e)).add(v3(0, 0.8 * e, 0));
      E.set(f.rot + f.t * 10, f.t * 12, 0); M.compose(p, Q.setFromEuler(E), S.setScalar(0.9 - 0.4 * e)); flyMeshes[f.k].setMatrixAt(fc[f.k]++, M);
    }
    flyMeshes.forEach((m, k) => { m.count = fc[k]; m.instanceMatrix.needsUpdate = true; });
  }

  // ---------- camera ----------
  const camPos = v3(), camLook = v3(), camUp = v3(0, 1, 0);
  function chase(dt, instant) {
    const c = R.player, P = pathOf(R, c), pos = posOf(c), T = TIERS[c.tier];
    const tall = camera.aspect < 0.7 ? 1 : 0.9;
    const dist = (6.0 + c.tier * 0.5 + Math.min(1.2, c.v * 0.045) + (c.boost > 0 ? 0.5 : 0) + Math.sin(Math.min(1, evoPull) * Math.PI) * 1.5) * tall;
    const height = (3.1 + c.tier * 0.32 + Math.min(0.6, c.v * 0.02) + Math.sin(Math.min(1, evoPull) * Math.PI) * 0.9) * tall;
    let want;
    if (c.br >= 0 && pos - dist < 0) { worldAt(R.F, R.F.shortcut.a + pos - dist, c.d * 0.5 + R.F.shortcut.dmA, height, wp, fr); want = v3(...wp); }
    else { worldAt(P, pos - dist, c.d * 0.75, height + c.h * 0.75, wp, fr); want = v3(...wp); }
    if (c.fall > 0) want.copy(camPos);
    worldAt(P, pos + 4 + T.len, c.d * 0.9, 0.9 + c.h * 0.9, wp, fr);
    const look = v3(...wp);
    const k = instant ? 1 : 1 - Math.exp(-dt * 6);
    camPos.lerp(want, k); camLook.lerp(look, instant ? 1 : 1 - Math.exp(-dt * 10));
    camera.position.copy(camPos);
    if (shake > 0) { shake = Math.max(0, shake - dt * 1.8); camera.position.add(v3(rand(shake), rand(shake), rand(shake))); }
    camera.up.copy(camUp); camera.lookAt(camLook);
  }
  let titleCrop='';
  function titleCam(dt) {
    if(mode==='title'){
      const w=canvas.clientWidth,h=canvas.clientHeight, key=w+'x'+h;
      if(titleCrop!==key){
        const bottom=document.getElementById('courses').getBoundingClientRect().top-canvas.getBoundingClientRect().top;
        const mid=bottom-(h>670?h*.20:h*.205);
        camera.setViewOffset(w,h,0,h/2-mid,w,h);
        titleCrop=key;
      }
    }
    orbit += dt * 0.25;
    if(mode==='title'){
      const hero=carObjs[0], tier=R.player.tier;
      const radius=(4.37+tier*.66)*Math.max(1,.46/camera.aspect);
      const a=.48+Math.sin(orbit)*.12;
      const y=.81+.18*tier;
      camera.position.copy(hero.localToWorld(v3(Math.sin(a)*radius,y+.84,Math.cos(a)*radius)));
      camera.up.set(0,1,0);camera.lookAt(hero.localToWorld(v3(0,y,.14)));
      return;
    }
    const c = R.player;
    worldAt(F, c.s + 6 + Math.sin(orbit) * 2, c.d + 5 * Math.cos(orbit * 0.8), 2.4, wp, fr);
    camera.position.set(...wp); camera.up.set(0, 1, 0);
    worldAt(F, c.s - 2, c.d - 1, 0.9, wp, fr); camera.lookAt(...wp);
  }
  function snap() { if (R) { carObjs.forEach((o, i) => carTransform(o, R.cars[i], 0, 0)); chase(0, true); } }

  // ---------- tilt-shift post ----------
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new THREE.Vector2(4, 4) }, uMax: { value: 2.4 }, uFlash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uMax; uniform float uFlash; varying vec2 vUv;
      void main(){
        float d = vUv.y > 0.5 ? (vUv.y - 0.62) * 1.4 : (0.12 - vUv.y) * 2.0;
        float r = uMax * smoothstep(0.0, 0.3, d);
        vec4 c = texture2D(tDiff, vUv);
        if (r > 0.35) { vec4 acc = c; float ws = 1.0; for (int i = 0; i < 10; i++) { float a = float(i) * 2.39996; float rr = sqrt((float(i) + 0.5) / 10.0) * r; acc += texture2D(tDiff, vUv + vec2(cos(a), sin(a)) * rr / uRes); ws += 1.0; } c = acc / ws; }
        float v = smoothstep(1.25, 0.4, length((vUv - 0.5) * vec2(1.0, 1.2)));
        vec3 col = c.rgb * mix(0.86, 1.0, v);
        col = mix(col, vec3(1.6, 1.5, 1.2), uFlash);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  });
  const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
  let post = true, quality = 2;
  function render(sc0, cam0) {
    postMat.uniforms.uFlash.value = flash;
    if (!post) { renderer.setRenderTarget(null); renderer.render(sc0, cam0); return; }
    renderer.setRenderTarget(rt); renderer.render(sc0, cam0); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  }
  function resize() {
    const w = canvas.clientWidth || 400, h = canvas.clientHeight || 700;
    renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio(); rt.setSize(Math.round(w * pr), Math.round(h * pr)); postMat.uniforms.uRes.value.set(w * pr, h * pr); postMat.uniforms.uMax.value = 2.2 * pr;
    camera.aspect = w / h; camera.userData.baseFov = w / h < 0.75 ? 64 : w / h < 1.2 ? 58 : 50; camera.fov = camera.userData.baseFov; camera.updateProjectionMatrix();
  }

  function draw(dt, now, dtReal = dt) {
    if (!R) return;
    shared.uTime.value = now;
    R.cars.forEach((c, i) => { carTransform(carObjs[i], c, now, dt); if (mode === 'race') emitCarFx(c, carObjs[i], dt, now); });
    updateCourse(now, dt); updateParticles(dt);
    // Transform ring and flash.
    const pm = carObjs[0].userData.morph;
    if (pm && pm.kind === 'up' && pm.t >= pm.swap) { const k = (pm.t - pm.swap) / (pm.len - pm.swap); ring.visible = ring2.visible = true; ring.position.copy(carObjs[0].position).add(v3(0, 0.4, 0)); ring2.position.copy(ring.position).add(v3(0, 0.8, 0)); ring.scale.setScalar(1 + k * 9); ring2.scale.setScalar(0.5 + k * 6); ringMat.opacity = (1 - k) * 0.95; ring2.material.opacity = (1 - k) * 0.8; if (!pm.flashed) { pm.flashed = true; flash = 0.35; } }
    else { ring.visible = ring2.visible = false; }
    flash = Math.max(0, flash - dt * 3.2);
    evoPull = Math.max(0, evoPull - dtReal * 1.1); fovKick = Math.max(0, fovKick - dtReal * 14);
    shieldBall.material.opacity = Math.max(0, shieldBall.material.opacity - dt * 0.8); shieldBall.scale.setScalar(1 + (0.5 - shieldBall.material.opacity) * 0.4);
    marker.visible = mode === 'race' && R.player.fall <= 0 && !R.player.air; mRing.material.opacity = 0.55 + 0.3 * Math.sin(now * 5); mRing.scale.setScalar(0.8 + TIERS[R.player.tier].half * 0.6);
    // Camera.
    const p = R.player;
    camera.fov += ((camera.userData.baseFov + (p.boost > 0 ? 6 : 0) + Math.min(4, p.v * 0.15) + fovKick) - camera.fov) * Math.min(1, dtReal * 5); camera.updateProjectionMatrix();
    if (mode === 'title' || mode === 'result') titleCam(dtReal); else chase(dtReal);
    const cp = carObjs[0].position;
    sun.target.position.set(cp.x, 0, cp.z); sun.position.set(cp.x - 40, cp.y + 80, cp.z + 25); sun.target.updateMatrixWorld();
    rim.position.set(cp.x + 30, cp.y + 20, cp.z - 50);
    sky.position.copy(camera.position);
    render(scene, camera);
  }

  // ---------- garage turntable ----------
  const gScene = new THREE.Scene(); gScene.background = C('#ffe9d2');
  const gCam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  gScene.add(new THREE.HemisphereLight('#ffffff', '#f3c9a0', 0.9));
  const gSun = new THREE.DirectionalLight('#fff3dc', 2.8); gSun.position.set(3, 6, 4); gSun.castShadow = true; gSun.shadow.mapSize.set(1024, 1024); gScene.add(gSun);
  const gRim = new THREE.DirectionalLight('#bfe0ff', 1.2); gRim.position.set(-4, 3, -5); gScene.add(gRim);
  const table = new THREE.Mesh(merge([['cyl', [0, -0.18, 0], [3, 0.36, 3], '#ffffff'], ['torus', [0, 0.02, 0], [3.0, 3.0, 0.25], '#ffb21e', [Math.PI / 2, 0, 0]]]), toy); table.receiveShadow = true; gScene.add(table);
  let gCar = null, gAngle = 0.45, driverPreview = false, portraitLayout = null, gTier = 0, gPop = 0;
  function garageLook(look, tier = gTier, portrait = false) {
    driverPreview = portrait;
    if (portrait) gAngle = 0.27;
    portraitLayout = null;
    if (gCar) gScene.remove(gCar);
    gTier = tier; gCar = vehicleModel(tier, look); gCar.scale.setScalar(1.0); gScene.add(gCar); gPop = 1;
    gScene.environment = scene.environment || bakeEnv('#3d9cf5', '#cdeeff', '#f0d0a0'); gScene.environmentIntensity = 0.45;
  }
  function drawGarage(dt) {
    const w = canvas.clientWidth || 400, h = canvas.clientHeight || 700;
    if (!driverPreview) gAngle += dt * 0.45; gPop = Math.max(0, gPop - dt * 2.5);
    if (gCar) { gCar.rotation.y = gAngle; const e = Math.exp(-(1 - gPop) * 5) * Math.cos((1 - gPop) * 14) * gPop; gCar.scale.set(1 - e * 0.2, 1 + e * 0.3, 1 - e * 0.2); gCar.userData.wheels.forEach(wl => wl.rotation.x += dt * 2); }
    gCam.aspect = w / h;
    if (driverPreview && gCar) {
      if (!portraitLayout || portraitLayout.w !== w || portraitLayout.h !== h) {
        const top = document.querySelector('.gtop').getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
        const bottom = document.getElementById('gtiers').getBoundingClientRect().top - canvas.getBoundingClientRect().top;
        const visible = Math.max(90, bottom - top);
        const span = Math.max(2.58 * h / w, 2.36 * h / visible);
        const seat = gCar.userData.spec.seat, focusY = seat[1] + 0.35;
        gCam.position.set(0, focusY + 1.45, seat[2] + 5.0);
        gCam.lookAt(0, focusY, seat[2]);
        gCam.fov = 2 * Math.atan(span / (2 * Math.hypot(1.45, 5.0))) * 180 / Math.PI;
        gCam.setViewOffset(w, h, 0, (h - top - bottom) / 2, w, h);
        portraitLayout = { w, h };
      }
    } else {
      if (gCam.view?.enabled) gCam.clearViewOffset();
      gCam.fov = w / h < 0.8 ? 46 : 32;
      gCam.position.set(0, 3.6, 12.5); gCam.lookAt(0, w / h < 0.8 ? -2.6 : -0.2, 0);
    }
    gCam.updateProjectionMatrix();
    const pBefore = post; post = false; render(gScene, gCam); post = pBefore;
  }

  return {
    renderer, resize, setRace, draw, event, snap, camera, scene, get cars() { return carObjs; },
    setQuality(q) {
      quality = q;
      const dpr = window.devicePixelRatio || 1;
      renderer.setPixelRatio(Math.min(dpr, [1, 1.5, 2][q]));
      renderer.shadowMap.enabled = q > 0; post = q > 0;
      const size = q === 2 ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      resize();
    },
    setMode(m) { mode = m; titleCrop=''; if(camera.view?.enabled)camera.clearViewOffset(); if (m === 'race') snap(); },
    garageLook, drawGarage, spinGarage(dx) { gAngle += dx * 0.012; },
    info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality }; }
  };
}
