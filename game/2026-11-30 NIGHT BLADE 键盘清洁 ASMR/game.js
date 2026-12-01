/**
 * game.js — NIGHT BLADE 渲染层 / 输入层
 * 规则来自 rules.js，声音来自 audio.js，本文件只做：Three.js 程序化 3D、输入、反馈、UI 同步。
 * 零外部图片 / 模型 / 字体 / CDN：所有纹理由 Canvas 2D 程序化生成，Three.js 为本地 vendor。
 */

import * as THREE from './vendor/three.module.js';
import { RoundedBoxGeometry } from './vendor/geometries/RoundedBoxGeometry.js';
import * as Rules from './rules.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEV = qs.has('dev');
const FIXED_SEED = qs.has('seed') ? (Number(qs.get('seed')) >>> 0) : null;
let roundSeed = FIXED_SEED ?? Rules.DEFAULT_SEED;   // 第一局固定（引导稳定），之后每局随机；带 ?seed= 时每局都用它
const KB = Rules.KEYBOARD;
const CX = KB.centerX, CY = KB.centerY;              // plane → local 换算
const TOP_Y = 1.10;                                 // 键帽顶面高度（世界 y）
const SEAM_Y = 0.84;                                // 键缝浮尘所在高度
const BODY_H = 0.55;
const CAP_H = 0.38, CAP_Y = 0.91;
const GUIDE_KEY = 'nb-asmr-guided-v1';
const KEYSOUND_KEY = 'nb-asmr-keysound', DONE_KEY = 'nb-asmr-done-v1';
const MAX_PARTICLES = 180;
// v3 竖屏：脏东西画大一号、工具作用范围放大（键帽小也好点好擦）
const P_STAIN = 1.3, P_REACH = 1.3;
const reach = () => (portrait ? P_REACH : 1);                          // 粒子硬上限

const dom = {
  canvas: $('scene'), intro: $('intro'), result: $('result'), fatal: $('fatal'),
  startBtn: $('startBtn'), againBtn: $('againBtn'), muteBtn: $('muteBtn'),
  percent: $('percent'), meterFill: $('meterFill'), timer: $('timer'),
  toolRow: $('toolRow'), toolChip: $('toolChip'), hint: $('hint'),
  cursor: $('cursor'), floaters: $('floaters'), guide: $('guide'), dev: $('dev'),
  resLine: $('resLine'), compareBtn: $('compareBtn'), soundBtn: $('soundBtn'), app: $('app'),
  fatalMsg: $('fatalMsg'), minimap: $('minimap'),
};

/* ================================================================== *
 * 状态
 * ================================================================== */

let state = Rules.createGame(roundSeed);
let tool = 'brush';
let audio = createAudio();                 // 静音时完全不创建 AudioContext
let started = false, finished = false;
let rafId = 0, lastTime = 0, running = true;
let oledAt = 0, glowBoost = 0, resultReveal = 0, completeFx = 0;
let guideActive = false, guideTarget = null;
let floaterBudget = 0, lastVibrate = 0;
let fps = 60, fpsAcc = 0, fpsFrames = 0;
let finale = null, finaleResidual = [], typing = false, compare = false, shine = 0;
let keySound = 'mahjong';
try { keySound = localStorage.getItem(KEYSOUND_KEY) || 'mahjong'; } catch { /* noop */ }

const pointer = {
  down: false, inside: false,
  clientX: 0, clientY: 0,
  plane: null, travel: 0,
  prevPlane: null,
  speed: 0, dirX: 1, dirY: 0, keyIdx: -1,
};

try { guideActive = localStorage.getItem(GUIDE_KEY) !== '1'; } catch { guideActive = true; }

/* ================================================================== *
 * 程序化纹理（Canvas 2D，无任何外部资源）
 * ================================================================== */

function lcg(seed) {
  let a = seed >>> 0;
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function canvasOf(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return c;
}
function tex(canvas, { srgb = true, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** 环境贴图：暗色摄影棚 + 顶部冷白灯条 + 侧边 RGB 灯带，用于金属高光 / 反射 */
function makeEnvCanvas() {
  const c = canvasOf(1024, 512), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#4a5566'); bg.addColorStop(0.28, '#222936');
  bg.addColorStop(0.58, '#0d1119'); bg.addColorStop(1, '#04060a');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
  // 顶部主灯（柔光）
  const lamp = g.createRadialGradient(512, 60, 10, 512, 60, 300);
  lamp.addColorStop(0, 'rgba(255,255,255,.95)'); lamp.addColorStop(.4, 'rgba(198,220,255,.35)');
  lamp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lamp; g.fillRect(180, 0, 664, 300);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(300, 34, 424, 14);
  // 左侧洋红灯带 / 右侧青色灯带 / 远处紫色
  const bands = [[120, 'rgba(255,46,99,.75)'], [760, 'rgba(53,214,232,.70)'], [940, 'rgba(162,107,255,.55)']];
  for (const [x, col] of bands) {
    const gr = g.createLinearGradient(x - 90, 0, x + 90, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - 90, 90, 180, 260);
  }
  // 底部地面微弱反光
  const fl = g.createLinearGradient(0, 400, 0, 512);
  fl.addColorStop(0, 'rgba(60,80,110,0)'); fl.addColorStop(1, 'rgba(90,110,150,.18)');
  g.fillStyle = fl; g.fillRect(0, 400, 1024, 112);
  return c;
}

/** 阳极氧化铝拉丝 */
function makeBrushedCanvas() {
  const c = canvasOf(512, 512), g = c.getContext('2d'), rnd = lcg(771);
  g.fillStyle = '#3b414b'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const y = rnd() * 512, a = 0.02 + rnd() * 0.055;
    g.strokeStyle = rnd() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.lineWidth = 0.5 + rnd() * 1.2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + (rnd() - .5) * 1.5); g.stroke();
  }
  return c;
}

/** 键帽字符图层：一整张键区 decal，透明底，只有镭雕字符 */
function makeLegendCanvas() {
  const P = 128, c = canvasOf(KB.keyAreaW * P, KB.keyAreaD * P), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  for (const k of KB.keys) {
    const x = (k.x + 0.13) * P, y = (k.y + 0.30) * P;
    const label = k.label;
    const long = label.length > 2;
    g.font = `${long ? '600 17px' : '700 30px'} "Bahnschrift","Segoe UI",sans-serif`;
    g.textBaseline = 'top';
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(label, x + 1, y + 1.5);
    g.fillStyle = k.label === 'ESC' ? 'rgba(255,110,145,.92)' : 'rgba(178,190,208,.86)';
    g.fillText(label, x, y);
  }
  return c;
}

/** 桌面：暗色细斜纹 + 噪点 */
function makeDeskCanvas() {
  const c = canvasOf(1024, 1024), g = c.getContext('2d'), rnd = lcg(9137);
  g.fillStyle = '#101319'; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = 'rgba(255,255,255,.022)'; g.lineWidth = 1;
  for (let i = -1024; i < 2048; i += 7) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 1024, 1024); g.stroke();
  }
  for (let i = 0; i < 26000; i++) {
    const a = rnd() * .05;
    g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${a})`;
    g.fillRect(rnd() * 1024, rnd() * 1024, 1.4, 1.4);
  }
  const vg = g.createRadialGradient(512, 420, 60, 512, 512, 720);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = vg; g.fillRect(0, 0, 1024, 1024);
  return c;
}

/** 鼠标垫织物 + 缝线边 */
function makeMatCanvas() {
  const c = canvasOf(512, 512), g = c.getContext('2d'), rnd = lcg(4421);
  g.fillStyle = '#141821'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 4) {
    g.strokeStyle = `rgba(255,255,255,${0.012 + rnd() * 0.014})`;
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
  }
  g.strokeStyle = 'rgba(255,46,99,.42)'; g.lineWidth = 3;
  g.setLineDash([9, 8]); g.strokeRect(12, 12, 488, 488);
  g.setLineDash([]);
  return c;
}

/** 编织线纹理 */
function makeWeaveCanvas() {
  const c = canvasOf(256, 256), g = c.getContext('2d');
  g.fillStyle = '#20242c'; g.fillRect(0, 0, 256, 256);
  for (let i = -256; i < 512; i += 12) {
    g.strokeStyle = 'rgba(190,200,220,.16)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(i + 6, 0); g.lineTo(i + 262, 256); g.stroke();
  }
  return c;
}

/** 径向光晕（RGB 灯带在桌面的反射 / 粒子贴图共用） */
function makeGlowCanvas() {
  const c = canvasOf(128, 128), g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(.28, 'rgba(255,255,255,.62)');
  r.addColorStop(.65, 'rgba(255,255,255,.12)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return c;
}

/** 6 种污渍贴图：深色 PBT 键帽上用亮色 + 亮边保证对比 */
function makeStainCanvas(kind) {
  const S = 256, c = canvasOf(S, S), g = c.getContext('2d'), rnd = lcg(1000 + kind.length * 37);
  const cx = S / 2, cy = S / 2;
  g.lineCap = 'round'; g.lineJoin = 'round';

  if (kind === 'dust') {
    for (let i = 0; i < 58; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 96;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const r = 1.2 + rnd() * 3.6;
      g.fillStyle = `rgba(238,232,216,${0.35 + rnd() * 0.55})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'crumb') {
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * 80;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, r = 9 + rnd() * 15;
      g.beginPath();
      for (let j = 0; j < 5; j++) {
        const ang = j / 5 * Math.PI * 2 + rnd() * .4;
        const px = x + Math.cos(ang) * r * (.6 + rnd() * .6);
        const py = y + Math.sin(ang) * r * (.6 + rnd() * .6);
        j ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      g.fillStyle = `rgba(${176 + rnd() * 34},${128 + rnd() * 30},${72 + rnd() * 26},.96)`;
      g.fill();
      g.fillStyle = 'rgba(255,232,190,.38)'; g.beginPath(); g.arc(x - r * .25, y - r * .28, r * .3, 0, 6.29); g.fill();   // 一点受光面，不描边
    }
  } else if (kind === 'hair') {
    g.strokeStyle = 'rgba(245,240,230,.95)'; g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(18, 168);
    g.bezierCurveTo(70, 70, 140, 230, 236, 92);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(18, 166); g.bezierCurveTo(70, 68, 140, 228, 236, 90); g.stroke();
  } else if (kind === 'fingerprint') {
    g.strokeStyle = 'rgba(196,220,235,.46)'; g.lineWidth = 2.4;
    for (let i = 0; i < 11; i++) {
      g.beginPath();
      g.ellipse(cx, cy + 8, 26 + i * 8.4, 34 + i * 9.6, -.18, Math.PI * .12, Math.PI * 1.72);
      g.stroke();
    }
    g.strokeStyle = 'rgba(220,240,252,.2)'; g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      g.beginPath(); g.ellipse(cx, cy + 8, 30 + i * 8.4, 38 + i * 9.6, -.18, .3, 1.5); g.stroke();
    }
  } else if (kind === 'coffee') {
    // 干掉的咖啡渍：半透明的底 + 边缘一圈更深的环（咖啡环效应），不描亮边
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * Math.PI * 2;
      const rr = 88 + Math.sin(a * 3) * 8 + Math.sin(a * 7) * 5 + rnd() * 5;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * .88;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.fillStyle = 'rgba(92,52,26,.42)'; g.fill();
    g.strokeStyle = 'rgba(150,92,46,.72)'; g.lineWidth = 10; g.stroke();
    g.strokeStyle = 'rgba(214,160,104,.28)'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = 'rgba(120,70,36,.22)';
    g.beginPath(); g.ellipse(cx + 12, cy - 6, 56, 46, .3, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(226,170,104,${.18 + rnd() * .25})`;
      g.beginPath(); g.arc(cx + (rnd() - .5) * 150, cy + (rnd() - .5) * 130, 2 + rnd() * 5, 0, 6.29); g.fill();
    }
  } else if (kind === 'seamDust') {
    for (let i = 0; i < 26; i++) {
      const x = cx + (rnd() - .5) * 210, y = cy + (rnd() - .5) * 60;
      g.fillStyle = `rgba(226,216,192,${.4 + rnd() * .5})`;
      g.beginPath(); g.arc(x, y, 1.6 + rnd() * 3.2, 0, 6.29); g.fill();
    }
  }
  return c;
}

/* ================================================================== *
 * 场景 / 渲染器
 * ================================================================== */

let renderer, scene, camera;
let group, stainGroups = [], stainRefs = [], oledCtx, oledTex, knobMesh, glowMats = [], rgbLights = [];
let toolRoot, toolModels = {}, particlePoints, pPos, pCol, pLife, pVel, pCursor = 0;
let raycaster, hitPlane, ndc;
const tmpV = new THREE.Vector3();

function initRenderer() {
  if (!dom.canvas) throw new Error('缺少 canvas#scene');
  renderer = new THREE.WebGLRenderer({ canvas: dom.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = false;              // 用环境反射 + 灯光，省性能
  renderer.setClearColor(0x07080b, 1);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080b);
  scene.fog = new THREE.FogExp2(0x07080b, 0.023);  // 背景压暗 → 微距浅景深观感
  const envTex = tex(makeEnvCanvas());
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = envTex;                      // r186 内部自动做 PMREM

  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);
  raycaster = new THREE.Raycaster();
  hitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP_Y);
  ndc = new THREE.Vector2();

  group = new THREE.Group();
  scene.add(group);
}

function setupLights() {
  scene.add(new THREE.AmbientLight(0x3a4560, 0.55));
  scene.add(new THREE.HemisphereLight(0x8ea6cc, 0x0a0c12, 0.65));
  const key = new THREE.DirectionalLight(0xdfe9ff, 2.35);
  key.position.set(-9, 15, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7f9cff, 0.85);
  rim.position.set(10, 8, -9); scene.add(rim);
  const rgb = [
    { c: 0xff2e63, p: [-6.5, 1.15, 3.4] },
    { c: 0x35d6e8, p: [7.5, 1.05, 2.6] },
    { c: 0xa26bff, p: [1.0, 0.9, -4.2] },
  ];
  for (const r of rgb) {
    const l = new THREE.PointLight(r.c, 7.5, 15, 2);
    l.position.set(...r.p); scene.add(l); rgbLights.push(l);
  }
}

/** 切角矩形轮廓，硬朗而非圆润 */
function chamferShape(w, d, cut) {
  const s = new THREE.Shape();
  const x0 = -w / 2, x1 = w / 2, y0 = -d / 2, y1 = d / 2;
  s.moveTo(x0 + cut, y0); s.lineTo(x1 - cut, y0); s.lineTo(x1, y0 + cut);
  s.lineTo(x1, y1 - cut); s.lineTo(x1 - cut, y1); s.lineTo(x0 + cut, y1);
  s.lineTo(x0, y1 - cut); s.lineTo(x0, y0 + cut); s.closePath();
  return s;
}

function addDesk() {
  // 桌面
  const deskMat = new THREE.MeshStandardMaterial({ map: tex(makeDeskCanvas(), { repeat: [3, 3] }), color: 0x39404c, roughness: 0.92, metalness: 0.05 });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), deskMat);
  desk.rotation.x = -Math.PI / 2; desk.position.y = -0.02; scene.add(desk);

  // 鼠标垫（露出边缘，压暗不抢主体）
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(34, 19),
    new THREE.MeshStandardMaterial({ map: tex(makeMatCanvas()), color: 0x424956, roughness: 0.96, metalness: 0.02 }));
  mat.rotation.x = -Math.PI / 2; mat.position.set(-0.5, 0.002, 1.2); scene.add(mat);

  // 桌面 RGB 光晕（灯带反射）
  const glowTex = tex(makeGlowCanvas());
  [[0xff2e63, -3.2, 0.28, 0.26], [0x35d6e8, 4.0, 0.22, 0.24]].forEach(([col, x, z, op]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 13),
      new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m);
    glowMats.push(m.material);
  });

  // 背景：耳机架（压暗 + 雾化）
  const dark = new THREE.MeshStandardMaterial({ color: 0x242a35, roughness: 0.78, metalness: 0.5 });
  const stand = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.16, 24), dark);
  base.position.y = 0.08; stand.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 4.2, 12), dark);
  pole.position.y = 2.2; stand.add(pole);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.11, 8, 24, Math.PI), dark);
  arm.rotation.z = Math.PI / 2; arm.position.set(0.5, 4.15, 0); stand.add(arm);
  stand.position.set(-15.5, 0, -8.5); stand.scale.setScalar(1.15);
  scene.add(stand);

  // 背景：编织线，从机身后端延伸出画面
  const weave = tex(makeWeaveCanvas(), { repeat: [1, 14] });
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.0, 0.28, -3.4), new THREE.Vector3(-2.4, 0.30, -6.0),
    new THREE.Vector3(-4.5, 0.20, -9.5), new THREE.Vector3(-9.0, 0.16, -15.0),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.085, 8, false),
    new THREE.MeshStandardMaterial({ map: weave, color: 0x3c434e, roughness: 0.78, metalness: 0.16 }));
  scene.add(cable);
}

function addBody() {
  const w = KB.bodyW, d = KB.bodyD;
  const geo = new THREE.ExtrudeGeometry(chamferShape(w, d, 0.42), {
    depth: BODY_H, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.045, bevelSegments: 2, steps: 1, curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);                       // shape y → world z，挤出方向 → world y
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: tex(makeBrushedCanvas()), color: 0x4a505c, metalness: 0.88, roughness: 0.36, envMapIntensity: 1.15,
  }));
  group.add(body);

  // 定位板（键帽下方的深色金属板）
  const plate = new THREE.Mesh(new THREE.BoxGeometry(KB.keyAreaW - 0.1, 0.05, KB.keyAreaD - 0.1),
    new THREE.MeshStandardMaterial({ color: 0x14171e, metalness: 0.7, roughness: 0.5 }));
  plate.position.set(-1.7, BODY_H + 0.025, 0); group.add(plate);

  // 底部 RGB 灯带（四条，硬朗直线）
  const stripGeoX = new THREE.BoxGeometry(w - 0.35, 0.055, 0.075);
  const stripGeoZ = new THREE.BoxGeometry(0.075, 0.055, d - 0.35);
  const mk = () => new THREE.MeshBasicMaterial({ color: 0xff2e63, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const strips = [];
  [[0, 0.10, d / 2 - 0.09, stripGeoX], [0, 0.10, -d / 2 + 0.09, stripGeoX],
   [-w / 2 + 0.09, 0.10, 0, stripGeoZ], [w / 2 - 0.09, 0.10, 0, stripGeoZ]].forEach(([x, y, z, g]) => {
    const m = new THREE.Mesh(g, mk()); m.position.set(x, y, z); group.add(m); strips.push(m);
  });
  glowMats.push(...strips.map(s => s.material));

  // 前沿地面反射光带
  const frontGlow = new THREE.Mesh(new THREE.PlaneGeometry(w + 5, 3.4),
    new THREE.MeshBasicMaterial({ map: tex(makeGlowCanvas()), color: 0xff2e63, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  frontGlow.rotation.x = -Math.PI / 2; frontGlow.position.set(0, 0.016, d / 2 + 0.5);
  scene.add(frontGlow); glowMats.push(frontGlow.material);
}

function addKeycaps() {
  const keys = KB.keys, n = keys.length;
  // 键帽：InstancedMesh，一次 drawcall；instanceColor 给 PBT 深色键帽轻微色差
  const capGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.13);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.79, metalness: 0.07, envMapIntensity: 0.62 });
  const caps = new THREE.InstancedMesh(capGeo, capMat, n);
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const k = keys[i];
    mtx.makeScale(k.w, CAP_H, k.d);
    mtx.setPosition(k.cx - CX, CAP_Y, k.cy - CY);
    caps.setMatrixAt(i, mtx);
    let base = 0x272b34;
    if (k.label === 'ESC') base = 0x3a2029;
    else if (['ENTER', 'SHIFT', 'SPACE', 'CAPS', 'TAB', 'CTRL', 'ALT'].includes(k.label)) base = 0x22262e;
    col.setHex(base).offsetHSL(0, 0, (i % 7) * 0.004);
    caps.setColorAt(i, col);
  }
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  group.add(caps);

  // 轴体：缝隙里可见的十字轴（InstancedMesh，红棕 MX 风格）
  const swGeo = new RoundedBoxGeometry(0.34, 0.26, 0.34, 1, 0.03);
  const swMat = new THREE.MeshStandardMaterial({ color: 0x8c3a35, roughness: 0.6, metalness: 0.12 });
  const switches = new THREE.InstancedMesh(swGeo, swMat, n);
  for (let i = 0; i < n; i++) {
    const k = keys[i];
    mtx.makeScale(1, 1, 1); mtx.setPosition(k.cx - CX, BODY_H + 0.17, k.cy - CY);
    switches.setMatrixAt(i, mtx);
  }
  switches.instanceMatrix.needsUpdate = true;
  group.add(switches);

  // 键帽字符：每颗键一片（会跟着键帽按下去），颜色走背光；键缝里再铺一层底光
  capsMesh = caps; capMatRef = capMat;
  // 键帽侧面透出 RGB 背光（越靠下越亮），和字符、键缝底光用同一套波浪 / 涟漪
  capMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, blU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec2 vBlP; varying float vBlSide; varying float vBlLow;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 blW = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vBlP = blW.xz;
        vBlSide = 1.0 - abs(normalize(mat3(instanceMatrix) * objectNormal).y); vBlLow = transformed.y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vBlP; varying float vBlSide; varying float vBlLow;
        ${BL_GLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += wave(vBlP) * (uGlow * 0.75 + ripples(vBlP) * 1.1) * (0.25 + 0.75 * vBlSide) * smoothstep(0.5, -0.5, vBlLow) * 1.4;`);
  };
  capMat.customProgramCacheKey = () => 'nb-cap-backlight-v1';
  legendMesh = makeLegendMesh(); group.add(legendMesh);
  group.add(makeBacklight());
  for (let i = 0; i < n; i++) setKeyMatrix(i);
  caps.instanceMatrix.needsUpdate = true; legendMesh.instanceMatrix.needsUpdate = true;
}

function addOledAndKnob() {
  const o = KB.oled;
  const oc = canvasOf(512, 246);
  oledCtx = oc.getContext('2d');
  oledTex = tex(oc);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.d),
    new THREE.MeshBasicMaterial({ map: oledTex, toneMapped: false }));
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(o.x + o.w / 2 - CX, BODY_H + 0.075, o.y + o.d / 2 - CY);
  group.add(screen);

  // 屏框
  const frame = new THREE.Mesh(new RoundedBoxGeometry(o.w + 0.22, 0.06, o.d + 0.22, 2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0d1016, metalness: 0.7, roughness: 0.35 }));
  frame.position.copy(screen.position); frame.position.y -= 0.035; group.add(frame);
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(o.w + 0.1, o.d + 0.1),
    new THREE.MeshBasicMaterial({ color: 0x35d6e8, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, toneMapped: false }));
  bezel.rotation.x = -Math.PI / 2; bezel.position.copy(screen.position); bezel.position.y += 0.004; group.add(bezel);

  // 金属旋钮 + 滚花 + 发光环
  const kx = KB.knob.x - CX, kz = KB.knob.y - CY, kr = KB.knob.r;
  knobMesh = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb4bdca, metalness: 0.96, roughness: 0.20, envMapIntensity: 1.5 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(kr, kr * 0.96, 0.26, 48), metal);
  body.position.y = BODY_H + 0.15; knobMesh.add(body);
  // 旋钮顶面同心拉丝（程序化 canvas，金属高光可读）
  const kc = canvasOf(256, 256), kg = kc.getContext('2d');
  kg.fillStyle = '#aeb8c6'; kg.fillRect(0, 0, 256, 256);
  for (let r = 8; r < 128; r += 4) {
    kg.strokeStyle = r % 8 ? 'rgba(255,255,255,.16)' : 'rgba(30,36,46,.20)';
    kg.lineWidth = 1; kg.beginPath(); kg.arc(128, 128, r, 0, 6.29); kg.stroke();
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(kr * 0.86, kr * 0.86, 0.02, 48),
    new THREE.MeshStandardMaterial({ map: tex(kc), color: 0xe2e8f2, metalness: 0.9, roughness: 0.26 }));
  top.position.y = BODY_H + 0.29; knobMesh.add(top);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.20),
    new THREE.MeshBasicMaterial({ color: 0xff2e63, toneMapped: false }));
  mark.position.set(0, BODY_H + 0.305, -kr * 0.52); knobMesh.add(mark);
  const knurlGeo = new THREE.BoxGeometry(0.028, 0.21, 0.05);
  const knurl = new THREE.InstancedMesh(knurlGeo,
    new THREE.MeshStandardMaterial({ color: 0x99a4b4, metalness: 0.95, roughness: 0.28 }), 36);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2;
    v.set(Math.cos(a) * kr * 0.99, BODY_H + 0.15, Math.sin(a) * kr * 0.99);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
    m.compose(v, q, s); knurl.setMatrixAt(i, m);
  }
  knurl.instanceMatrix.needsUpdate = true; knobMesh.add(knurl);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(kr * 0.88, 0.016, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0xff2e63, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = BODY_H + 0.30; knobMesh.add(ring);
  knobMesh.position.set(kx, 0.04, kz); group.add(knobMesh);

  // 原创品牌铭牌（右侧区下方，绝不使用 ROG 官方 Logo / 型号 / 素材）
  const pc = canvasOf(512, 128), pg = pc.getContext('2d');
  pg.fillStyle = '#0b0e14'; pg.fillRect(0, 0, 512, 128);
  pg.fillStyle = '#ff2e63'; pg.fillRect(18, 22, 5, 84);
  pg.font = '800 46px "Bahnschrift","Segoe UI",sans-serif'; pg.textBaseline = 'middle';
  pg.fillStyle = '#e9eef6'; pg.fillText('NIGHT BLADE', 40, 62);
  pg.font = '500 18px Consolas,monospace'; pg.fillStyle = '#5e6879';
  pg.fillText('DEEP CLEAN / 01', 42, 98);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(KB.plate.w, KB.plate.d),
    new THREE.MeshBasicMaterial({ map: tex(pc), toneMapped: false }));
  plate.rotation.x = -Math.PI / 2;
  plate.position.set(KB.plate.x + KB.plate.w / 2 - CX, BODY_H + 0.012, KB.plate.y + KB.plate.d / 2 - CY);
  group.add(plate);

  // 三颗状态 LED
  for (let i = 0; i < 3; i++) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshBasicMaterial({ color: [0xff2e63, 0x35d6e8, 0xa26bff][i], toneMapped: false }));
    led.position.set(KB.plate.x + 0.35 + i * 0.35 - CX, BODY_H + 0.06, KB.plate.y + KB.plate.d + 0.30 - CY);
    group.add(led);
  }
}

/**
 * 污渍用 6 个 InstancedMesh（每种污渍一个）渲染：115 个 drawcall → 6 个。
 * 通过自定义 instanceAlpha 属性实现每处污渍独立淡出，纹理/混合方式与独立 mesh 完全一致。
 */
function makeStainMaterial(map) {
  const m = new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, opacity: 0.96,
    side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2,
  });
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceAlpha;\nvarying float vAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = instanceAlpha;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAlpha;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vAlpha;');
  };
  m.customProgramCacheKey = () => 'nb-stain-alpha-v1';
  return m;
}

function addStains() {
  stainGroups = []; stainRefs = [];
  const flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const scl = new THREE.Matrix4(), spin = new THREE.Matrix4(), pos = new THREE.Matrix4(), mtx = new THREE.Matrix4();
  for (const kind of Rules.KIND_IDS) {
    const entries = state.stains.map((s, i) => ({ s, i })).filter(o => o.s.kind === kind);
    if (!entries.length) continue;
    const geo = new THREE.PlaneGeometry(1, 1);
    const alphaArr = new Float32Array(entries.length).fill(1);
    const alphaAttr = new THREE.InstancedBufferAttribute(alphaArr, 1);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('instanceAlpha', alphaAttr);
    const mesh = new THREE.InstancedMesh(geo, makeStainMaterial(tex(makeStainCanvas(kind))), entries.length);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    const items = [];
    const gi = stainGroups.length;
    entries.forEach((o, k) => {
      const s = o.s;
      const vs = portrait ? P_STAIN : 1;
      scl.makeScale(s.r * 2 * vs, s.r * 2 * vs, 1);
      spin.makeRotationZ(s.rot);
      pos.makeTranslation(s.x - CX, s.seam ? SEAM_Y : TOP_Y + 0.014, s.y - CY);
      mtx.copy(pos).multiply(flat).multiply(spin).multiply(scl);
      mesh.setMatrixAt(k, mtx);
      items.push({ stainIdx: o.i, k });
      stainRefs[o.i] = { g: gi, k };
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    stainGroups.push({ mesh, alphaAttr, alphaArr, items });
  }
}

function addToolCursors() {
  toolRoot = new THREE.Group();
  group.add(toolRoot);

  // 软毛刷
  const brush = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c6675, metalness: 0.62, roughness: 0.38 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.10, 1.05, 12), wood);
  handle.rotation.z = 0.85; handle.position.set(0.42, 0.48, -0.28); brush.add(handle);
  const ferrule = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.17, 0.34, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xc6cedb, metalness: 0.9, roughness: 0.26 }));
  ferrule.position.set(-0.10, 0.16, 0); brush.add(ferrule);
  const bristleMat = new THREE.MeshStandardMaterial({ color: 0xf3e4c0, roughness: 0.9, emissive: 0x403420, emissiveIntensity: 0.4 });
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.009, 0.34, 5), bristleMat);
    b.position.set(-0.44 + i * 0.068, -0.02, (i % 3 - 1) * 0.078);
    b.rotation.z = (i % 3 - 1) * 0.10; brush.add(b);
  }
  toolModels.brush = brush; toolRoot.add(brush);

  // 超细纤维布
  const cloth = new THREE.Group();
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x5f7c8a, roughness: 0.98, metalness: 0.0, side: THREE.DoubleSide });
  const fold = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.05, 0.78, 2, 0.14), clothMat);
  fold.rotation.y = 0.28; cloth.add(fold);
  const fold2 = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.045, 0.55, 2, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x7d9aa6, roughness: 0.98 }));
  fold2.position.set(0.16, 0.055, -0.10); fold2.rotation.y = -0.34; cloth.add(fold2);
  toolModels.cloth = cloth; toolRoot.add(cloth);

  // 气吹
  const blower = new THREE.Group();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.44, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.85, metalness: 0.05 }));
  bulb.scale.set(1, 0.86, 1.12); bulb.position.set(-0.16, 0.16, 0.05); blower.add(bulb);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.10, 0.72, 12),
    new THREE.MeshStandardMaterial({ color: 0xaeb7c4, metalness: 0.92, roughness: 0.25 }));
  nozzle.rotation.z = -1.05; nozzle.position.set(0.42, 0.30, -0.02); blower.add(nozzle);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.10, 12),
    new THREE.MeshBasicMaterial({ color: 0xa26bff, toneMapped: false }));
  tip.rotation.z = -1.05; tip.position.set(0.72, 0.16, -0.02); blower.add(tip);
  toolModels.blower = blower; toolRoot.add(blower);

  for (const k of Rules.TOOL_IDS) toolModels[k].visible = (k === tool);
  toolRoot.position.set(0, TOP_Y + 0.62, 0);
}

function addParticles() {
  pPos = new Float32Array(MAX_PARTICLES * 3);
  pCol = new Float32Array(MAX_PARTICLES * 3);
  pVel = new Float32Array(MAX_PARTICLES * 3);
  pLife = new Float32Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) pPos[i * 3 + 1] = -100;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.13, map: tex(makeGlowCanvas()), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: true, toneMapped: false,
  });
  particlePoints = new THREE.Points(geo, mat);
  particlePoints.frustumCulled = false;
  scene.add(particlePoints);
}

function spawnParticle(x, y, z, color, spread = 1, bx = 0, bz = 0) {
  let idx = -1;
  for (let n = 0; n < MAX_PARTICLES; n++) {
    const i = (pCursor + n) % MAX_PARTICLES;
    if (pLife[i] <= 0) { idx = i; pCursor = (i + 1) % MAX_PARTICLES; break; }
  }
  if (idx < 0) return;                            // 达到上限：直接丢弃，绝不扩容
  const a = Math.random() * Math.PI * 2, sp = (0.5 + Math.random() * 1.6) * spread;
  pPos[idx * 3] = x; pPos[idx * 3 + 1] = y; pPos[idx * 3 + 2] = z;
  pVel[idx * 3] = Math.cos(a) * sp + bx; pVel[idx * 3 + 1] = 0.7 + Math.random() * 1.5;
  pVel[idx * 3 + 2] = Math.sin(a) * sp + bz;
  pCol[idx * 3] = color.r; pCol[idx * 3 + 1] = color.g; pCol[idx * 3 + 2] = color.b;
  pLife[idx] = 0.55 + Math.random() * 0.5;
  particlePoints.geometry.attributes.color.needsUpdate = true;
}

function updateParticles(dt) {
  let dirty = false;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    dirty = true;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -100; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue; }
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pVel[i * 3 + 1] -= 3.2 * dt;
    const f = Math.min(1, pLife[i] * 2.2);
    pCol[i * 3] *= 0.985 * f + 0.015; pCol[i * 3 + 1] *= 0.985 * f + 0.015; pCol[i * 3 + 2] *= 0.985 * f + 0.015;
  }
  if (dirty) {
    particlePoints.geometry.attributes.position.needsUpdate = true;
    particlePoints.geometry.attributes.color.needsUpdate = true;
  }
}

/* ================================================================== *
 * 相机 / 尺寸
 * ================================================================== */

/* ================================================================== *
 * 背光（键帽字符 + 键缝底光）：同一套 RGB 波浪 + 涟漪，收尾演出和打字都用它
 * ================================================================== */

const blU = {
  uTime: { value: 0 }, uGlow: { value: 0.06 },
  uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) },
};
let ripHead = 0;
function pushRipple(x, z, strength = 1) {
  const r = blU.uRip.value[ripHead]; ripHead = (ripHead + 1) % 8;
  r.set(x, z, blU.uTime.value, strength);
}
const BL_GLSL = `
uniform float uTime; uniform float uGlow; uniform vec4 uRip[8];
vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
float ripples(vec2 p) {
  float s = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 r = uRip[i]; float age = uTime - r.z;
    if (age > 0.0 && age < 2.4) { float d = length(p - r.xy); float rad = age * 11.0; s += r.w * exp(-pow((d - rad) / 1.1, 2.0)) * (1.0 - age / 2.4); }
  }
  return s;
}
vec3 wave(vec2 p) { return hsv2rgb(vec3(fract(p.x * 0.04 - p.y * 0.03 - uTime * 0.11), 0.78, 1.0)); }
`;

/** 键帽字符：每颗键一片，跟着键帽一起按下去；颜色由背光决定 */
function makeLegendMesh() {
  const keys = KB.keys, n = keys.length;
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const rect = new Float32Array(n * 4);
  keys.forEach((k, i) => {
    rect[i * 4] = (k.cx - k.w / 2) / KB.keyAreaW; rect[i * 4 + 2] = (k.cx + k.w / 2) / KB.keyAreaW;
    rect[i * 4 + 3] = 1 - (k.cy - k.d / 2) / KB.keyAreaD; rect[i * 4 + 1] = 1 - (k.cy + k.d / 2) / KB.keyAreaD;
  });
  geo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rect, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...blU, uMap: { value: tex(makeLegendCanvas()) }, uOpacity: { value: 0.92 } },
    vertexShader: `attribute vec4 aRect; varying vec2 vUv; varying vec2 vP;
      void main() { vUv = vec2(mix(aRect.x, aRect.z, uv.x), mix(aRect.y, aRect.w, uv.y));
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: BL_GLSL + `uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv; varying vec2 vP;
      void main() { vec4 t = texture2D(uMap, vUv); if (t.a < 0.01) discard;
        float g = clamp(uGlow * 0.9 + ripples(vP), 0.0, 1.0);
        vec3 c = mix(t.rgb, wave(vP) * 2.0 + 0.3, g * 0.95);
        gl_FragColor = vec4(c, t.a * uOpacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  return mesh;
}
/** 键缝底光：键帽下面一整片发光层，从缝里透出来 */
function makeBacklight() {
  const geo = new THREE.PlaneGeometry(KB.keyAreaW - 0.1, KB.keyAreaD - 0.1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: blU,
    vertexShader: `varying vec2 vP; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: BL_GLSL + `varying vec2 vP;
      void main() { float k = 0.05 + uGlow * 1.6 + ripples(vP) * 1.8; gl_FragColor = vec4(wave(vP) * k, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(KB.keyAreaW / 2 - CX, BODY_H + 0.075, KB.keyAreaD / 2 - CY);
  return m;
}

/* ================================================================== *
 * 显示器：你打什么，它就显示什么；清洁时显示进度
 * ================================================================== */

let monitorCtx, monitorTex, monitorText = '', monitorDirty = true, monitorAt = 0;
let monitorGroup = null, monitorRise = 1;   // v3：竖屏清洁时显示器先藏到桌下，洗完再升起来
const MON = { W: 14.6, H: 8.3, y: 6.9, z: -7.4 };
function addMonitor() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171e, metalness: 0.65, roughness: 0.4 });
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(MON.W + 0.5, MON.H + 0.5, 0.42, 2, 0.1), dark); g.add(bezel);
  const c = canvasOf(1280, 726); monitorCtx = c.getContext('2d'); monitorTex = tex(c);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(MON.W, MON.H), new THREE.MeshBasicMaterial({ map: monitorTex, toneMapped: false, fog: false }));
  screen.position.z = 0.215; g.add(screen);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2e63, toneMapped: false }));
  strip.position.set(0, -MON.H / 2 - 0.25, 0.22); g.add(strip);
  const bottomY = MON.y - MON.H / 2 - 0.25;
  const neck = new THREE.Mesh(new RoundedBoxGeometry(1.0, bottomY + 0.2, 0.6, 2, 0.12), dark);
  neck.position.set(0, -MON.H / 2 - 0.25 - (bottomY + 0.2) / 2 + 0.2, -0.75); g.add(neck);
  const base = new THREE.Mesh(new RoundedBoxGeometry(6.2, 0.24, 3.6, 2, 0.1), dark);
  base.position.set(0, -MON.y + 0.12, -0.6); g.add(base);
  g.position.set(0, MON.y, MON.z); g.rotation.x = -0.05;
  scene.add(g); monitorGroup = g;
  // 屏幕在桌面上的一点反光
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(18, 7), new THREE.MeshBasicMaterial({ map: tex(makeGlowCanvas()), color: 0x35d6e8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.014, MON.z + 3.5); scene.add(glow);
  drawMonitor(0);
}
function wrapLines(g, text, maxW) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const ch of [...para]) { if (g.measureText(line + ch).width > maxW) { out.push(line); line = ch; } else line += ch; }
    out.push(line);
  }
  return out;
}
function drawMonitor(now) {
  const g = monitorCtx, W = 1280, H = 726;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0a111d'); bg.addColorStop(1, '#170a17');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(0, 0, W, 58);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(34 + i * 30, 29, 9, 0, 6.29); g.fill(); });
  g.fillStyle = '#8fa3b5'; g.font = '500 24px Consolas,monospace'; g.textBaseline = 'middle';
  g.fillText(finished ? 'NIGHT BLADE · 记事本' : 'NIGHT BLADE · 清洁助手', 136, 30);
  if (!finished) {
    const p = Rules.percent(state);
    g.fillStyle = '#5e6879'; g.font = '600 34px "Bahnschrift","Segoe UI",sans-serif'; g.fillText('键盘清洁中', 80, 190);
    g.fillStyle = '#7d8898'; g.font = '800 150px "Bahnschrift","Segoe UI",sans-serif'; g.fillText(p + '%', 70, 330);   // 清洁时压暗一点，不和顶栏抢
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(80, 470, W - 160, 22);
    const gr = g.createLinearGradient(80, 0, W - 80, 0); gr.addColorStop(0, '#a01d40'); gr.addColorStop(0.6, '#ff2e63'); gr.addColorStop(1, '#35d6e8');
    g.fillStyle = gr; g.fillRect(80, 470, (W - 160) * p / 100, 22);
    g.fillStyle = '#5e6879'; g.font = '500 26px Consolas,monospace'; g.fillText('洗干净以后，敲键盘，字会显示在这里', 80, 560);
  } else {
    g.font = '500 46px Consolas,"Microsoft YaHei",monospace';
    const lines = wrapLines(g, monitorText, W - 160);
    const show = lines.slice(-10);
    const caretOn = Math.floor(now / 530) % 2 === 0;
    if (!monitorText) {
      g.fillStyle = 'rgba(143,163,181,.55)'; g.fillText('键盘洗干净啦，敲点什么吧…', 80, 130);
      if (caretOn) { g.fillStyle = '#35d6e8'; g.fillRect(80, 106, 4, 50); }
    } else {
      g.fillStyle = '#e9f1fb';
      show.forEach((ln, i) => g.fillText(ln, 80, 130 + i * 58));
      if (caretOn) { const last = show[show.length - 1]; const x = 80 + g.measureText(last).width + 4; g.fillStyle = '#35d6e8'; g.fillRect(x, 106 + (show.length - 1) * 58, 4, 50); }
    }
    g.fillStyle = '#4ade80'; g.font = '600 22px Consolas,monospace'; g.fillText('● 键盘状态：100% 洁净', 80, H - 40);
  }
  monitorTex.needsUpdate = true;
}

/* ================================================================== *
 * 收尾演出用的零件：扫光、扫光的灯、最后几处的闪光圈
 * ================================================================== */

let sweepMesh, sweepLight, markerMesh;
const MAX_MARKERS = 24;
function makeRingCanvas() {
  const c = canvasOf(128, 128), g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 18, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,.95)'); r.addColorStop(0.7, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return c;
}
function addFinaleFx() {
  const c = canvasOf(256, 8), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(160,240,255,.55)'); gr.addColorStop(0.95, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 8);
  const geo = new THREE.PlaneGeometry(2.6, KB.bodyD + 0.4); geo.rotateX(-Math.PI / 2);
  sweepMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sweepMesh.position.y = TOP_Y + 0.08; sweepMesh.renderOrder = 5; sweepMesh.visible = false; group.add(sweepMesh);
  sweepLight = new THREE.PointLight(0xbff4ff, 0, 9, 1.6); sweepLight.position.y = 2.2; group.add(sweepLight);
  const mg = new THREE.PlaneGeometry(1, 1); mg.rotateX(-Math.PI / 2);
  markerMesh = new THREE.InstancedMesh(mg, new THREE.MeshBasicMaterial({ map: tex(makeRingCanvas()), color: 0xffe3a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), MAX_MARKERS);
  markerMesh.frustumCulled = false; markerMesh.renderOrder = 6; markerMesh.count = 0; group.add(markerMesh);
}
const markerM = new THREE.Matrix4();
let leftoverN = 0;
function updateMarkers(now) {
  if (finished || !started || Rules.cleanliness(state) < Rules.LEFTOVER_HINT) { markerMesh.count = 0; leftoverN = 0; return; }
  const left = state.stains.filter(s => s.amount / s.initial > 0.04).sort((a, b) => b.amount * b.weight - a.amount * a.weight);
  leftoverN = left.length;
  const n = Math.min(MAX_MARKERS, left.length);
  for (let i = 0; i < n; i++) {
    const s = left[i], ph = now * 0.004 + i * 1.3, sc = (0.75 + s.r) * (0.85 + 0.25 * Math.sin(ph));
    markerM.makeScale(sc, 1, sc); markerM.setPosition(s.x - CX, (s.seam ? SEAM_Y : TOP_Y) + 0.05, s.y - CY);
    markerMesh.setMatrixAt(i, markerM);
  }
  markerMesh.count = n; markerMesh.instanceMatrix.needsUpdate = true;
  markerMesh.material.opacity = 0.55 + 0.35 * Math.sin(now * 0.006);
}

/* ================================================================== *
 * 相机：按屏幕比例和 HUD 留白自动取景
 * ================================================================== */

const camS = { zoomK: 0, zoomWant: 0, panX: 0, idleAt: 0, closeDist: 21, overDist: 21, closeTgt: null, overTgt: null, limitClose: 0, pos: new THREE.Vector3(0, 17, 13), tgt: new THREE.Vector3(0, 0.5, 0), followX: 0, limit: 0, dist: 21, dir: new THREE.Vector3(0, 17, 13.2).normalize(), showDist: 40, showDir: new THREE.Vector3(0.3, 0.5, 1).normalize(), showTgt: new THREE.Vector3(0, 3.6, -2.6), band: { top: 0.7, bottom: -0.7 }, show: 0 };
const fitCam = new THREE.PerspectiveCamera();
const BODY_PTS = [], SHOW_PTS = [];
for (const x of [-KB.bodyW / 2, KB.bodyW / 2]) for (const z of [-KB.bodyD / 2, KB.bodyD / 2]) for (const y of [0, 1.3]) BODY_PTS.push(new THREE.Vector3(x, y, z));
for (const p of BODY_PTS) SHOW_PTS.push(p);
for (const x of [-MON.W / 2 - 0.3, MON.W / 2 + 0.3]) for (const y of [MON.y - MON.H / 2 - 0.3, MON.y + MON.H / 2 + 0.3]) SHOW_PTS.push(new THREE.Vector3(x, y, MON.z));
/** 二分找最近的距离：所有点都投影在 |x|≤xMax、|y|≤yHalf 里 */
function fitDistance(dir, tgt, pts, xMax, yHalf, ignoreX = false) {
  fitCam.fov = camera.fov; fitCam.aspect = camera.aspect; fitCam.near = 0.1; fitCam.far = 400; fitCam.updateProjectionMatrix();
  let lo = 4, hi = 260;
  const v = new THREE.Vector3();
  for (let it = 0; it < 28; it++) {
    const d = (lo + hi) / 2;
    fitCam.position.copy(tgt).addScaledVector(dir, d); fitCam.lookAt(tgt); fitCam.updateMatrixWorld();
    let ok = true;
    for (const p of pts) { v.copy(p).project(fitCam); if ((!ignoreX && Math.abs(v.x) > xMax) || Math.abs(v.y) > yHalf || v.z > 1) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}
/** 先拟合距离，再把看着的点挪到画面里那堆点的正中，反复几次：取景更紧 */
function fitView(dir, tgt0, pts, xMax, yHalf, ignoreX = false) {
  const tgt = tgt0.clone(), v = new THREE.Vector3();
  let d = 40;
  for (let it = 0; it < 4; it++) {
    d = fitDistance(dir, tgt, pts, xMax, yHalf, ignoreX);
    fitCam.position.copy(tgt).addScaledVector(dir, d); fitCam.lookAt(tgt); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { v.copy(p).project(fitCam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const mx = ignoreX ? 0 : (x0 + x1) / 2, my = (y0 + y1) / 2;
    const th = Math.tan(THREE.MathUtils.degToRad(fitCam.fov / 2));
    const right = new THREE.Vector3().setFromMatrixColumn(fitCam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(fitCam.matrixWorld, 1);
    tgt.addScaledVector(right, mx * d * th * fitCam.aspect).addScaledVector(up, my * d * th);
  }
  return { d: fitDistance(dir, tgt, pts, xMax, yHalf, ignoreX), tgt };
}
function hudBand() {
  const H = window.innerHeight;
  const sl = document.getElementById('statusline').getBoundingClientRect();
  let bottomPx;
  if (finished) { const rb = document.querySelector('.result-bar'); bottomPx = rb && !dom.result.hidden ? rb.getBoundingClientRect().top : H * 0.8; }
  else bottomPx = document.getElementById('toolbar').getBoundingClientRect().top;
  let topPx = Math.max(sl.bottom, 50);
  if (dom.minimap && !dom.minimap.hidden) topPx = Math.max(topPx, dom.minimap.getBoundingClientRect().bottom);
  const top = topPx + 10, bot = Math.min(bottomPx, H - 40) - 10;
  return { top: 1 - 2 * top / H, bottom: 1 - 2 * bot / H };
}
function refit() {
  const band = camS.band = hudBand();
  const yHalf = Math.max(0.2, (band.top - band.bottom) / 2);
  if (portrait) {
    camS.dir.set(0, 1, 0.42).normalize();          // v3：更俯视，键盘铺满宽度
    // 近景：一屏约露出 6.6u 宽（键帽约是全景的 2.3 倍）；全景：整把键盘。按下推近，松手一会儿拉远
    const P = []; for (const x of [-3.3, 3.3]) for (const z of [-KB.bodyD / 2, KB.bodyD / 2]) for (const y of [0, 1.3]) P.push(new THREE.Vector3(x, y, z));
    const f = fitView(camS.dir, new THREE.Vector3(0, 0.6, 0), P, 1, yHalf * 0.92);
    camS.closeDist = f.d; camS.closeTgt = f.tgt;
    const o = fitView(camS.dir, new THREE.Vector3(0, 0.6, 0), BODY_PTS, 0.97, yHalf * 0.94);
    camS.overDist = o.d; camS.overTgt = o.tgt;
    camS.dist = camS.closeDist; camS.playTgt = camS.closeTgt;
    const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const halfW = camS.closeDist * Math.tan(hf);
    camS.limitClose = camS.limit = Math.max(0, KB.bodyW / 2 - halfW * 0.85);
    camS.showDir.set(0.12, 0.42, 1).normalize();     // 竖屏：正面略俯视，显示器在上、键盘在下；键盘两头允许略出画
  } else {
    camS.dir.set(0, 17, 13.2).normalize();
    const f = fitView(camS.dir, new THREE.Vector3(0, 0.6, 0), BODY_PTS, 0.92, yHalf * 0.94);
    camS.dist = f.d; camS.playTgt = f.tgt;
    camS.closeDist = camS.overDist = f.d; camS.closeTgt = camS.overTgt = f.tgt;
    camS.limit = camS.limitClose = 0;
    camS.showDir.set(0.34, 0.27, 1).normalize();
  }
  const g = fitView(camS.showDir, new THREE.Vector3(0, 3.6, -2.6), SHOW_PTS, portrait ? 1.12 : 0.94, yHalf * 0.97);
  camS.showDist = g.d * 1.02; camS.showTgt = g.tgt;
}
function applyViewOffset() {
  const W = window.innerWidth, H = window.innerHeight, yc = (camS.band.top + camS.band.bottom) / 2;
  camera.setViewOffset(W, H, 0, yc * H / 2, W, H);
}
const _tmpTgt = new THREE.Vector3(), _tmpPos = new THREE.Vector3();

/* v3 竖屏小地图：整把键盘的缩略图，亮点是还没清的脏东西，框是当前看到的范围；点 / 拖它镜头就飞过去 */
let miniAt = 0, miniDrag = false;
const MINI_X0 = KB.bodyLeft, MINI_X1 = KB.bodyRight, MINI_Y0 = KB.bodyTop, MINI_Y1 = KB.bodyBottom;
function drawMinimap() {
  const cv = dom.minimap;
  const show = portrait && started && !finished;
  if (cv.hidden === show) { cv.hidden = !show; refit(); applyViewOffset(); }
  if (!show) return;
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, sx = W / (MINI_X1 - MINI_X0), sy = H / (MINI_Y1 - MINI_Y0);
  const X = x => (x - MINI_X0) * sx, Y = y => (y - MINI_Y0) * sy;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(14,17,23,.92)'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(70,78,96,.55)';
  for (const k of KB.keys) g.fillRect(X(k.x + 0.06), Y(k.y + 0.06), k.w * sx, k.d * sy);
  g.fillStyle = 'rgba(70,78,96,.35)'; g.fillRect(X(15.4), Y(0.1), 3.6 * sx, 1.6 * sy);
  for (const s of state.stains) {
    if (s.amount <= 0) continue;
    g.fillStyle = (Rules.STAIN_INFO?.[s.kind]?.color) || '#ddd';
    g.globalAlpha = 0.45 + 0.55 * Math.min(1, s.amount / s.initial);
    g.beginPath(); g.arc(X(s.x), Y(s.y), Math.max(1.6 * dpr, s.r * sx * 0.9), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 当前取景范围
  const midY = (1 - (camS.band.top + camS.band.bottom) / 2) / 2 * window.innerHeight;
  const a = screenToPlane(0, midY), b = screenToPlane(window.innerWidth, midY);
  if (a && b) {
    const x0 = Math.max(MINI_X0, Math.min(a.x, b.x)), x1 = Math.min(MINI_X1, Math.max(a.x, b.x));
    g.strokeStyle = '#ff2e63'; g.lineWidth = 2 * dpr; g.strokeRect(X(x0) + dpr, dpr, Math.max(4, X(x1) - X(x0) - 2 * dpr), H - 2 * dpr);
    g.fillStyle = 'rgba(255,46,99,.10)'; g.fillRect(X(x0), 0, X(x1) - X(x0), H);
  }
}
function miniTo(e) {
  const r = dom.minimap.getBoundingClientRect(), x = MINI_X0 + (e.clientX - r.left) / r.width * (MINI_X1 - MINI_X0);
  camS.panX = x - CX; camS.zoomWant = 1; camS.idleAt = performance.now();
}
function updateCamera(dt, now) {
  const want = finished ? 1 : 0;
  camS.show += (want - camS.show) * Math.min(1, dt * (want ? 1.6 : 4));
  // v3 竖屏：按下 / 拖小地图 → 推近；松手约 2.2 秒 → 拉远看全貌
  if (portrait && started && !finished) {
    if (pointer.down || miniDrag) { camS.zoomWant = 1; camS.idleAt = now; }
    else if (now - camS.idleAt > 2200) camS.zoomWant = 0;
  } else if (!portrait) camS.zoomWant = 0;
  camS.zoomK += (camS.zoomWant - camS.zoomK) * Math.min(1, dt * (camS.zoomWant ? 3.4 : 1.5));
  const z = camS.zoomK * camS.zoomK * (3 - 2 * camS.zoomK);
  // 手指靠近屏幕左右边缘：镜头往那边滑（越靠边越快）
  if (portrait && pointer.down && !finished && camS.limitClose > 0) {
    const fx = pointer.clientX / window.innerWidth, edge = 0.24;
    if (fx < edge) camS.panX -= dt * 10 * (edge - fx) / edge;
    else if (fx > 1 - edge) camS.panX += dt * 10 * (fx - (1 - edge)) / edge;
  }
  camS.panX = Math.max(-camS.limitClose, Math.min(camS.limitClose, camS.panX));
  camS.followX += (camS.panX * z - camS.followX) * Math.min(1, dt * 4);
  camS.dist = camS.overDist + (camS.closeDist - camS.overDist) * z;
  // 清洁视角
  const base = camS.closeTgt && camS.overTgt ? _tmpTgt.lerpVectors(camS.overTgt, camS.closeTgt, z) : _tmpTgt.copy(camS.playTgt || new THREE.Vector3(0, 0.6, 0));
  const pt = base; pt.x += camS.followX;
  const pp = _tmpPos.copy(pt).addScaledVector(camS.dir, camS.dist);
  // 显示器：竖屏清洁时藏起来，洗完升起
  if (monitorGroup) {
    monitorRise += (((portrait && !finished) ? 0 : 1) - monitorRise) * Math.min(1, dt * (finished ? 1.8 : 6));
    monitorGroup.position.y = MON.y - (1 - monitorRise) * (MON.y + MON.H);
    monitorGroup.visible = monitorRise > 0.02;
  }
  // 展示视角（缓慢地左右转一点）
  const yaw = Math.sin(now * 0.00013) * (portrait ? 0.06 : 0.12);
  const sd = camS.showDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const st = camS.showTgt, sp = st.clone().addScaledVector(sd, camS.showDist);
  const k = camS.show * camS.show * (3 - 2 * camS.show);
  camS.tgt.lerpVectors(pt, st, k); camS.pos.lerpVectors(pp, sp, k);
  camera.position.copy(camS.pos); camera.lookAt(camS.tgt);
}

/* ================================================================== *
 * 洗完以后：打字（点键帽 / 直接按键盘），麻将音或机械音，显示器显示
 * ================================================================== */

const press = new Float32Array(KB.keys.length), pressT = new Float32Array(KB.keys.length), pressHeld = new Uint8Array(KB.keys.length);
const pressCur = new Float32Array(KB.keys.length);
let capsMesh, capMatRef, legendMesh;
const CODE_LABEL = {
  Escape: 'ESC', Minus: '-', Equal: '=', Backspace: '⌫', Tab: 'TAB', BracketLeft: '[', BracketRight: ']', Backslash: '\\', CapsLock: 'CAPS',
  Semicolon: ';', Quote: "'", Enter: 'ENTER', NumpadEnter: 'ENTER', Comma: ',', Period: '.', Slash: '/', ControlLeft: 'CTRL', ControlRight: 'CTRL',
  Space: 'SPACE', ArrowLeft: '◀', ArrowDown: '▼', ArrowRight: '▶', ArrowUp: '▼', MetaLeft: 'FN', MetaRight: 'FN', Backquote: 'ESC',
};
function keyIndexForCode(code) {
  const keys = KB.keys;
  let label = CODE_LABEL[code];
  if (!label && code.startsWith('Key')) label = code.slice(3);
  if (!label && code.startsWith('Digit')) label = code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'AltLeft' || code === 'AltRight') {
    const lab = code.startsWith('Shift') ? 'SHIFT' : 'ALT';
    const all = keys.map((k, i) => k.label === lab ? i : -1).filter(i => i >= 0);
    return code.endsWith('Left') ? all[0] : all[all.length - 1];
  }
  return label ? keys.findIndex(k => k.label === label) : -1;
}
function charForLabel(label) {
  if (label === 'SPACE') return ' ';
  if (label === 'ENTER') return '\n';
  if (label === '⌫') return '\b';
  if (label.length === 1 && !'◀▼▶'.includes(label)) return /[A-Z]/.test(label) ? label.toLowerCase() : label;
  return '';
}
function typeChar(ch) {
  if (!ch) return;
  if (ch === '\b') monitorText = [...monitorText].slice(0, -1).join('');
  else monitorText = (monitorText + ch).slice(-800);
  monitorDirty = true;
}
function pressKey(i, ch, held = false) {
  const k = KB.keys[i];
  press[i] = 1; pressT[i] = held ? 0 : 0.09; pressHeld[i] = held ? 1 : 0;
  if (keySound === 'mahjong') audio.sfx.mahjong(k.u); else audio.sfx.thock(k.u);
  pushRipple(k.cx - CX, k.cy - CY, 0.85);
  typeChar(ch);
  if (Math.random() < 0.6) spawnParticle(k.cx - CX, TOP_Y + 0.12, k.cy - CY, new THREE.Color().setHSL(Math.random(), 0.8, 0.65), 0.35);
}
function releaseKey(i) { pressHeld[i] = 0; pressT[i] = 0; press[i] = 0; }
const _km = new THREE.Matrix4();
function updateKeyPress(dt) {
  let dirty = false;
  for (let i = 0; i < press.length; i++) {
    if (pressT[i] > 0) { pressT[i] -= dt; if (pressT[i] <= 0 && !pressHeld[i]) press[i] = 0; }
    const tgt = press[i];
    if (pressCur[i] === tgt) continue;
    pressCur[i] += (tgt - pressCur[i]) * Math.min(1, dt * (tgt > pressCur[i] ? 45 : 20));
    if (Math.abs(pressCur[i] - tgt) < 0.002) pressCur[i] = tgt;
    setKeyMatrix(i); dirty = true;
  }
  if (dirty) { capsMesh.instanceMatrix.needsUpdate = true; legendMesh.instanceMatrix.needsUpdate = true; }
}
function setKeyMatrix(i) {
  const k = KB.keys[i], off = pressCur[i] * 0.12;
  _km.makeScale(k.w, CAP_H, k.d); _km.setPosition(k.cx - CX, CAP_Y - off, k.cy - CY); capsMesh.setMatrixAt(i, _km);
  _km.makeScale(k.w, 1, k.d); _km.setPosition(k.cx - CX, TOP_Y + 0.004 - off, k.cy - CY); legendMesh.setMatrixAt(i, _km);
}
function resetKeys() { press.fill(0); pressT.fill(0); pressHeld.fill(0); pressCur.fill(0); for (let i = 0; i < press.length; i++) setKeyMatrix(i); capsMesh.instanceMatrix.needsUpdate = true; legendMesh.instanceMatrix.needsUpdate = true; }

let portrait = false, pxPerU = 60;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const wasPortrait = portrait;
  portrait = h > w * 1.12;
  if (dom.minimap) dom.minimap.hidden = !(portrait && started && !finished);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, portrait ? 1.5 : 1.6));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = portrait ? 36 : 34;
  camera.updateProjectionMatrix();
  refit(); applyViewOffset();
  updateCamera(0, performance.now()); camera.updateMatrixWorld();
  if (toolRoot) toolRoot.scale.setScalar(portrait ? 0.95 : 1.0);
  if (wasPortrait !== portrait && stainGroups.length) rebuildStains();
  // 估算 1u 对应的屏幕像素（用于 2D 影响圈）
  const p1 = planeToScreen(5, 2.5), p2 = planeToScreen(6, 2.5);
  pxPerU = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
  if (dom.cursor) updateCursorRadius();
}

/* ================================================================== *
 * 输入 → 键盘平面坐标
 * ================================================================== */

function planeToScreen(x, y) {
  const rect = dom.canvas.getBoundingClientRect();
  tmpV.set(x - CX, TOP_Y, y - CY).project(camera);
  return { x: rect.left + (tmpV.x * 0.5 + 0.5) * rect.width, y: rect.top + (-tmpV.y * 0.5 + 0.5) * rect.height };
}

function screenToPlane(clientX, clientY) {
  const rect = dom.canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(hitPlane, hit)) return null;
  return { x: hit.x + CX, y: hit.z + CY };
}

function overlayOpen() { return !dom.intro.hidden; }   // 结算条不挡键盘，洗完还能打字

function onPointerDown(e) {
  audio.unlock();                                 // 首次手势解锁 AudioContext
  if (overlayOpen() || !started) return;
  if (finished) { onFinishedPointer(e); return; }
  // 监听器绑在 canvas 上，命中 canvas 才会触发；所有覆盖层均为 pointer-events:none
  pointer.down = true;
  pointer.clientX = e.clientX; pointer.clientY = e.clientY;
  pointer.plane = screenToPlane(e.clientX, e.clientY);
  pointer.prevPlane = pointer.plane;
  pointer.travel = 0;
  if (portrait && pointer.plane && camS.zoomK < 0.5) camS.panX = pointer.plane.x - CX;   // 从全景按下：推近到这里
  dom.cursor.hidden = false;
  dom.cursor.classList.add('is-down');
  audio.sfx.tap(tool);
  try { dom.canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
}

function onPointerMove(e) {
  pointer.clientX = e.clientX; pointer.clientY = e.clientY;
  const p = screenToPlane(e.clientX, e.clientY);
  if (!p) return;
  const inside = p.x >= -1.2 && p.x <= KB.bodyRight + 1.2 && p.y >= -1.2 && p.y <= KB.bodyBottom + 1.2;
  pointer.inside = inside;
  if (pointer.prevPlane) {
    const d = Math.hypot(p.x - pointer.prevPlane.x, p.y - pointer.prevPlane.y);
    if (d < 3) pointer.travel += d;
    if (d > 0.01) { pointer.dirX = (p.x - pointer.prevPlane.x) / d; pointer.dirY = (p.y - pointer.prevPlane.y) / d; }
  }
  pointer.prevPlane = p;
  pointer.plane = p;
  if (!overlayOpen() && started && !finished) {
    dom.cursor.hidden = !inside;
    dom.cursor.style.left = e.clientX + 'px';
    dom.cursor.style.top = e.clientY + 'px';
  }
}

function onPointerUp() {
  if (pointer.keyIdx >= 0) { releaseKey(pointer.keyIdx); pointer.keyIdx = -1; }
  pointer.down = false;
  dom.cursor.classList.remove('is-down');
  audio.setContinuous(false, 0);
}

/** 洗完以后点画面：演出中 → 跳过；之后 → 点到哪颗键帽就按哪颗 */
function onFinishedPointer(e) {
  if (finale && !typing) { skipFinale(); return; }
  if (!typing) return;
  const rect = dom.canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1; ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObject(capsMesh, false)[0];
  if (!hit || hit.instanceId == null) return;
  const i = hit.instanceId;
  pressKey(i, charForLabel(KB.keys[i].label), true); pointer.keyIdx = i;
  try { dom.canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
}
/** 洗完以后按真实键盘：屏幕上的同一颗键按下去，显示器上出字 */
function onFinishedKey(e, down) {
  if (finale && !typing) { if (down) skipFinale(); return; }
  if (!typing || e.ctrlKey || e.metaKey) return;
  const i = keyIndexForCode(e.code || '');
  if (!down) { if (i >= 0) releaseKey(i); return; }
  if (['Space', 'Tab', 'Backspace', 'Quote', 'Slash', 'Enter'].includes(e.code)) e.preventDefault();
  audio.unlock();
  const ch = e.key === 'Enter' ? '\n' : e.key === 'Backspace' ? '\b' : e.key === 'Tab' ? '  ' : (e.key && e.key.length === 1 ? e.key : '');
  if (e.repeat) { typeChar(ch); return; }
  if (i >= 0) pressKey(i, ch, true);
  else if (ch) { typeChar(ch); if (keySound === 'mahjong') audio.sfx.mahjong(1); else audio.sfx.thock(1); }
}
function setKeySoundLabel() { dom.soundBtn.textContent = keySound === 'mahjong' ? '音色：麻将' : '音色：机械'; }

function bindInput() {
  dom.canvas.addEventListener('pointerdown', onPointerDown);
  dom.minimap.addEventListener('pointerdown', e => { e.preventDefault(); miniDrag = true; miniTo(e); try { dom.minimap.setPointerCapture(e.pointerId); } catch { /* noop */ } });
  dom.minimap.addEventListener('pointermove', e => { if (miniDrag) miniTo(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) dom.minimap.addEventListener(t, () => { miniDrag = false; camS.idleAt = performance.now(); });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('pointerleave', () => { pointer.inside = false; dom.cursor.hidden = true; });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  dom.startBtn.addEventListener('click', () => {
    audio.unlock(); dom.intro.hidden = true;
    started = true; Rules.start(state); audio.sfx.go();
    refreshHUD();
  });
  dom.againBtn.addEventListener('click', () => { audio.unlock(); restart(); });
  dom.soundBtn.addEventListener('click', () => {
    audio.unlock(); keySound = keySound === 'mahjong' ? 'thock' : 'mahjong';
    try { localStorage.setItem(KEYSOUND_KEY, keySound); } catch { /* noop */ }
    setKeySoundLabel(); if (keySound === 'mahjong') audio.sfx.mahjong(1); else audio.sfx.thock(1);
  });
  // 前后对比：按住看清洁前
  const cmpOn = e => { e.preventDefault(); audio.unlock(); compare = true; dom.compareBtn.classList.add('is-on'); dom.compareBtn.textContent = '这是清洁前'; };
  const cmpOff = () => { if (!compare) return; compare = false; dom.compareBtn.classList.remove('is-on'); dom.compareBtn.textContent = '按住看清洁前'; };
  dom.compareBtn.addEventListener('pointerdown', cmpOn);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => dom.compareBtn.addEventListener(t, cmpOff));
  window.addEventListener('pointerup', cmpOff);
  dom.muteBtn.addEventListener('click', () => toggleMute());
  dom.toolRow.addEventListener('click', e => {
    const btn = e.target.closest('[data-tool]');
    if (btn) { audio.unlock(); setTool(btn.dataset.tool); }
  });

  window.addEventListener('keyup', e => { if (finished) onFinishedKey(e, false); });
  window.addEventListener('keydown', e => {
    if (finished) { onFinishedKey(e, true); return; }
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === '1' || k === '2' || k === '3') { audio.unlock(); setTool(Rules.TOOL_IDS[Number(k) - 1]); }
    else if (k === 'm') toggleMute();
    else if (k === 'r') { audio.unlock(); dom.intro.hidden = true; started = true; Rules.start(state); restart(); }
    else if (k === 'enter' && !dom.intro.hidden) { audio.unlock(); dom.startBtn.click(); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false; if (rafId) cancelAnimationFrame(rafId); rafId = 0;
      pointer.down = false; dom.cursor.hidden = true;
      audio.pause();
    } else {
      running = true; lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
      audio.resume();
    }
  });
  window.addEventListener('resize', resize);
}

/* ================================================================== *
 * UI / 反馈
 * ================================================================== */

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function setTool(t) {
  if (!Rules.TOOLS[t]) return;
  if (t !== tool) { audio.setTool(t); audio.sfx.tap(t); }
  tool = t;
  for (const k of Rules.TOOL_IDS) toolModels[k].visible = (k === t);
  dom.toolRow.querySelectorAll('[data-tool]').forEach(b => {
    const on = b.dataset.tool === t;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const spec = Rules.TOOLS[t];
  dom.toolChip.style.setProperty('--tool-color', spec.color);
  dom.toolChip.querySelector('b').textContent = spec.name;
  dom.toolChip.querySelector('i').textContent = spec.sub;
  dom.cursor.style.setProperty('--cur-color', spec.color);
  updateCursorRadius();
}

function updateCursorRadius() {
  const r = Rules.TOOLS[tool].radius * reach() * pxPerU * 2;
  dom.cursor.style.width = r + 'px'; dom.cursor.style.height = r + 'px';
}

function toggleMute() {
  const m = audio.toggleMute();
  dom.muteBtn.setAttribute('aria-pressed', String(m));
  dom.muteBtn.setAttribute('aria-label', m ? '取消静音 (M)' : '静音切换 (M)');
  // 静音/取消静音仍有视觉反馈（飘字），不依赖声音
  floater(window.innerWidth / 2, window.innerHeight * 0.28, m ? '静音' : '声音开启', m ? '#ff2e63' : '#35d6e8');
}

function floater(x, y, text, color) {
  if (floaterBudget <= 0) return;
  floaterBudget--;
  const el = document.createElement('span');
  el.className = 'floater'; el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.style.setProperty('--fc', color);
  dom.floaters.appendChild(el);
  setTimeout(() => el.remove(), 950);             // 仅 DOM 飘字节点，切后台无计时负担（一次性、自清理）
}

function refreshHUD() {
  const p = Rules.percent(state);
  dom.percent.textContent = p + '%';
  dom.meterFill.style.width = p + '%';
  dom.timer.textContent = formatTime(state.elapsed);
  dom.hint.textContent = hintText();
}

function hintText() {
  if (finished) return typing ? '点键帽或直接按键盘，敲敲看' : '清洁完成';
  if (leftoverN > 0) return `还剩 ${leftoverN} 处 · 找找闪光的地方`;
  return guideActive ? '按住拖动，从高亮处开始' : '按住并拖动，清洁键帽';
}

function updateGuide() {
  if (!guideActive || !guideTarget || finished || !started) { dom.guide.hidden = true; return; }
  const s = dom.guide;
  const sc = planeToScreen(guideTarget.x, guideTarget.y);
  s.hidden = false;
  s.style.left = sc.x + 'px'; s.style.top = sc.y + 'px';
}

function hideGuide() {
  if (!guideActive) return;
  guideActive = false;
  dom.guide.hidden = true;
  try { localStorage.setItem(GUIDE_KEY, '1'); } catch { /* noop */ }
}

function makeFloaterAt(stain, text, color) {
  const sc = planeToScreen(stain.x, stain.y);
  floater(sc.x, sc.y, text, color);
}

function handleEvents(events, speed) {
  for (const ev of events) {
    if (ev.type === 'progress') {
      hideGuide();                  // 玩家已开始有效擦拭：引导完成，之后不再出现
    } else if (ev.type === 'clean' && ev.tool === 'final') {
      const idx = state.stains.indexOf(ev.stain), ref = stainRefs[idx];
      finaleResidual.push({ idx, a0: ref ? stainGroups[ref.g].alphaArr[ref.k] : 0 });
    } else if (ev.type === 'clean') {
      const s = ev.stain;
      const info = Rules.STAIN_INFO[s.kind];
      const col = new THREE.Color(info.color);
      const y = (s.seam ? SEAM_Y : TOP_Y) + 0.05;
      const n = ev.tool === 'final' ? 2 : 5;
      const push = ev.tool === 'blower' ? 0 : 2.2;      // 刷子 / 布：碎屑顺着手的方向被带走
      for (let i = 0; i < n; i++) spawnParticle(s.x - CX, y, s.y - CY, col, ev.tool === 'blower' ? 1.6 : 0.7, pointer.dirX * push, pointer.dirY * push);
      audio.sfx.debris(s.weight || 1);
      makeFloaterAt(s, '+1', info.color);
      hideGuide();
      const vn = performance.now();
      if (vn - lastVibrate > 140 && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) {
        lastVibrate = vn;
        try { navigator.vibrate(8); } catch { /* noop */ }
      }
    } else if (ev.type === 'complete') {
      startFinale();
    }
  }
}

/** 收尾演出：扫光把最后几处带走 → 背光从中间亮起 → 键帽变亮 → 镜头拉远看整块键盘和显示器 → 底部小结算条 */
function startFinale() {
  if (finished) return;
  finished = true; typing = false;
  audio.setContinuous(false, 0);
  finale = { t: 0, res: finaleResidual.map(o => ({ ...o, done: false, t0: 0 })), chimed: false, rippled: false, sparkT: 0, shown: false };
  finaleResidual = [];
  pointer.down = false;
  dom.cursor.hidden = true; dom.guide.hidden = true; toolRoot.visible = false;
  dom.app.classList.add('is-done');
  glowBoost = 1; completeFx = 1;
  audio.sfx.sweep();
  try { localStorage.setItem(DONE_KEY, '1'); } catch { /* noop */ }
  refreshHUD(); monitorDirty = true;
  refit(); applyViewOffset();
}
function skipFinale() { if (finale && !finale.shown) finale.t = Math.max(finale.t, 2.95); }
function updateFinale(dt) {
  const F = finale; F.t += dt; const T = F.t;
  const k = THREE.MathUtils.smoothstep(T, 0.1, 1.5);
  const sx = -1.6 + (KB.keyAreaW + 3.2) * k;
  const on = T > 0.05 && T < 1.75;
  sweepMesh.visible = on; sweepMesh.position.x = sx - CX - 1.1;
  sweepMesh.material.opacity = on ? Math.min(1, T * 4) * (1 - THREE.MathUtils.smoothstep(T, 1.45, 1.75)) : 0;
  sweepLight.intensity = on ? 10 * sweepMesh.material.opacity : 0; sweepLight.position.x = sx - CX;
  for (const r of F.res) {
    const st = state.stains[r.idx];
    if (!r.done && (sx > st.x || T >= 2.9)) {
      r.done = true; r.t0 = T;
      const col = new THREE.Color(Rules.STAIN_INFO[st.kind].color);
      for (let i = 0; i < 3; i++) spawnParticle(st.x - CX, (st.seam ? SEAM_Y : TOP_Y) + 0.05, st.y - CY, col, 0.9, 1.6, 0);
      audio.sfx.debris(0.7);
    }
  }
  if (on) {                                          // 扫过的键帽上闪一闪
    F.sparkT -= dt;
    if (F.sparkT <= 0) {
      F.sparkT = 0.035;
      const ks = KB.keys.filter(kk => Math.abs(kk.cx - sx) < 0.8), kk = ks[Math.floor(Math.random() * ks.length)];
      if (kk) spawnParticle(kk.cx - CX + (Math.random() - 0.5) * kk.w * 0.6, TOP_Y + 0.08, kk.cy - CY + (Math.random() - 0.5) * 0.5, new THREE.Color(0xffffff), 0.12);
    }
  }
  if (!F.rippled && T > 1.05) { F.rippled = true; pushRipple(KB.keyAreaW / 2 - CX, KB.keyAreaD / 2 - CY, 1.3); }
  if (!F.chimed && T > 1.5) { F.chimed = true; audio.sfx.chime(); }
  if (T > 1.6 && T < 3.2 && Math.random() < dt * 9) {
    const kk = KB.keys[Math.floor(Math.random() * KB.keys.length)];
    spawnParticle(kk.cx - CX, TOP_Y + 0.1, kk.cy - CY, new THREE.Color(0xfff4d0), 0.1);
    if (Math.random() < 0.3) audio.sfx.sparkle();
  }
  if (!F.shown && T > 3.0) endFinale();
}
function endFinale() {
  const F = finale; if (!F || F.shown) return;
  F.shown = true; typing = true;
  for (const r of F.res) if (!r.done) { r.done = true; r.t0 = F.t; }
  const sum = Rules.summary(state);
  dom.resLine.textContent = `${formatTime(sum.elapsed)} · 清走 ${sum.cleaned} 处`;
  dom.result.hidden = false;
  setKeySoundLabel();
  refreshHUD();
  refit(); applyViewOffset();
  monitorDirty = true;
}
/** 兼容旧的调试钩子：直接走完演出 */
function showResult() { startFinale(); skipFinale(); }

/** 把逻辑层状态同步到 3D / UI（重开、dev 自动清扫后调用） */
function syncFromState() {
  updateStainVisuals();
  refreshHUD();
  if (state.finished && !finished) startFinale();
}

function rebuildStains() {
  for (const gr of stainGroups) { group.remove(gr.mesh); gr.mesh.geometry.dispose(); if (gr.mesh.material.map) gr.mesh.material.map.dispose(); gr.mesh.material.dispose(); }
  addStains();
}

function restart() {
  roundSeed = FIXED_SEED ?? ((Math.random() * 4294967296) >>> 0);   // 每局换一套污渍；?seed= 时复现
  Rules.reset(state, roundSeed); Rules.start(state);
  rebuildStains();
  finished = false; started = true; typing = false; compare = false; finale = null; finaleResidual = [];
  dom.result.hidden = true; dom.intro.hidden = true; dom.app.classList.remove('is-done');
  sweepMesh.visible = false; sweepLight.intensity = 0;
  resultReveal = 0; completeFx = 0; glowBoost = 0;
  pointer.down = false; pointer.travel = 0; pointer.keyIdx = -1;
  dom.cursor.hidden = true;
  for (let i = 0; i < MAX_PARTICLES; i++) { pLife[i] = 0; pPos[i * 3 + 1] = -100; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; }
  particlePoints.geometry.attributes.position.needsUpdate = true;
  particlePoints.geometry.attributes.color.needsUpdate = true;
  knobMesh.rotation.y = 0;
  resetKeys(); monitorText = ''; monitorDirty = true;
  guideTarget = state.stains.filter(s => s.kind === 'dust').sort((a, b) => b.r - a.r)[0] || state.stains[0];
  audio.setTool(tool); audio.sfx.go();
  syncFromState();
  refreshHUD();
  refit(); applyViewOffset();
}

/* ================================================================== *
 * 每帧
 * ================================================================== */

function updateOled(now) {
  const g = oledCtx, W = 512, H = 246;
  g.fillStyle = '#04080c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(53,214,232,.07)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = '#35d6e8'; g.font = '600 20px Consolas,monospace';
  g.fillText('NIGHT BLADE / CLEAN', 18, 32);
  g.fillStyle = finished ? '#4ade80' : '#ff2e63';
  g.font = '800 92px "Bahnschrift","Segoe UI",sans-serif';
  g.fillText(String(finished ? 100 : Rules.percent(state)).padStart(2, '0') + '%', 16, 132);
  g.fillStyle = '#8fa3b5'; g.font = '500 20px Consolas,monospace';
  g.fillText(Rules.TOOLS[tool].name + '  /  ' + formatTime(state.elapsed), 20, 172);
  // 波形随移动速度起伏
  g.strokeStyle = 'rgba(53,214,232,.85)'; g.lineWidth = 2.5; g.beginPath();
  const amp = 4 + Math.min(22, pointer.speed * 1.6);
  for (let x = 0; x <= W; x += 6) {
    const y = 218 + Math.sin(x * 0.055 + now * 0.004) * amp * Math.sin(x / W * Math.PI);
    x ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  oledTex.needsUpdate = true;
}

function updateGlow(t) {
  const boost = 1 + glowBoost * 1.35;
  glowMats.forEach((m, i) => {
    const phase = t * 0.55 + i * 1.7;
    const r = 0.5 + 0.5 * Math.sin(phase), b = 0.5 + 0.5 * Math.sin(phase + 2.1);
    m.color.setRGB((0.85 + 0.15 * r) * boost, (0.10 + 0.28 * b) * boost, (0.35 + 0.35 * (1 - r)) * boost);
    m.opacity = Math.min(1, (i < 4 ? 0.9 : 0.26) * boost);
  });
  rgbLights.forEach((l, i) => { l.intensity = 7.5 * (1 + glowBoost * 1.1) * (0.85 + 0.15 * Math.sin(t * 1.2 + i)); });
  if (knobMesh) knobMesh.rotation.y = Rules.cleanliness(state) * 2.4 + t * 0.05;
  if (completeFx > 0) completeFx = Math.max(0, completeFx - 0.012);
}

function updateToolCursor(dt) {
  // 未按下时隐藏 3D 工具：画面保持干净，污渍与键帽不被遮挡；
  // 按下拖动时才显形并跟手（2D 影响圈始终指示位置与作用范围）。
  if (!pointer.plane || overlayOpen() || !started || finished || !pointer.down) {
    toolRoot.visible = false; return;
  }
  toolRoot.visible = true;
  const p = pointer.plane;
  const targetY = TOP_Y + (pointer.down ? 0.46 : 0.62);
  toolRoot.position.x += ((p.x - CX) - toolRoot.position.x) * Math.min(1, dt * 18);
  toolRoot.position.z += ((p.y - CY + 0.18) - toolRoot.position.z) * Math.min(1, dt * 18);
  toolRoot.position.y += (targetY - toolRoot.position.y) * Math.min(1, dt * 14);
  const tilt = Math.min(0.28, pointer.speed * 0.018);
  toolRoot.rotation.z += ((pointer.down ? -tilt : 0) - toolRoot.rotation.z) * Math.min(1, dt * 10);
  toolRoot.rotation.x += ((pointer.down ? tilt * 0.6 : 0) - toolRoot.rotation.x) * Math.min(1, dt * 10);
}

function updateStainVisuals() {
  const fin = finale ? new Map(finale.res.map(r => [r.idx, r])) : null;
  for (const gr of stainGroups) {
    let changed = false;
    for (const it of gr.items) {
      const s = state.stains[it.stainIdx];
      const a = s.amount / s.initial;
      let v = a <= 0.002 ? 0 : Math.min(1, a * 1.2);
      if (fin && fin.has(it.stainIdx)) { const r = fin.get(it.stainIdx); v = r.done ? r.a0 * Math.max(0, 1 - (finale.t - r.t0) / 0.35) : r.a0; }
      if (compare) v = 1;
      if (gr.alphaArr[it.k] !== v) { gr.alphaArr[it.k] = v; changed = true; }
    }
    if (changed) gr.alphaAttr.needsUpdate = true;
  }
}

function step(now, dt) {
  floaterBudget = 3;
  // 逻辑时间：只在可见、已开始、未完成、无覆盖层时累计（没有倒计时）
  if (started && !finished && !overlayOpen()) Rules.tick(state, dt);

  updateCamera(dt, now);
  // v3：镜头会推近拉远，影响圈大小跟着当前缩放走
  if (portrait && started && !finished) {
    camera.updateMatrixWorld();
    const p1 = planeToScreen(5, 2.5), p2 = planeToScreen(6, 2.5), u = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    if (Math.abs(u - pxPerU) > 0.8) { pxPerU = u; updateCursorRadius(); }
  }
  updateToolCursor(dt);
  if (finale) updateFinale(dt);
  updateKeyPress(dt);
  updateMarkers(now);
  // 背光与键帽光泽：清洁时只有一点点底光；收尾时从中间亮起；按住对比时回到旧样子
  const T = finale ? finale.t : 0;
  blU.uTime.value = now / 1000;
  blU.uGlow.value = compare ? 0.03 : 0.06 + (finished ? THREE.MathUtils.smoothstep(T, 1.0, 2.4) * 0.94 : 0);
  shine += ((finished && !compare ? THREE.MathUtils.smoothstep(T, 0.8, 2.2) : 0) - shine) * Math.min(1, dt * 6);
  capMatRef.roughness = 0.79 - 0.37 * shine; capMatRef.envMapIntensity = 0.62 + 0.55 * shine;

  // 速度：本帧指针累计位移 / dt，平滑
  const inst = dt > 0 ? Math.min(30, pointer.travel / dt) : 0;
  pointer.speed = pointer.speed * 0.72 + inst * 0.28;
  pointer.travel = 0;

  let active = false, speed = 0;
  if (pointer.down && pointer.plane && pointer.inside && started && !finished && !overlayOpen()) {
    active = true; speed = pointer.speed;
    const events = Rules.applyStroke(state, { tool, x: pointer.plane.x, y: pointer.plane.y, dt, speed, reach: reach() });
    if (events.length) handleEvents(events, speed);
    // 工具专属偶发音效（节流在 audio.js 内）
    if (tool === 'cloth' && speed > 1.4) audio.sfx.squeak();
    if (tool === 'blower') audio.sfx.burst();
    // 每个操作都有第二种反馈：轻微视觉脉冲
    if (speed > 0.5) {
      const c = new THREE.Color(Rules.TOOLS[tool].color);
      if (Math.random() < 0.35) spawnParticle(pointer.plane.x - CX, TOP_Y + 0.05, pointer.plane.y - CY, c, 0.45);
    }
  }
  audio.setContinuous(active, active ? speed : 0);

  updateStainVisuals();
  updateParticles(dt);
  updateGlow(now / 1000);
  updateGuide();
  if (now - oledAt > 100) { updateOled(now); oledAt = now; }
  if (now - miniAt > 120) { drawMinimap(); miniAt = now; }
  if (monitorDirty || now - monitorAt > (finished ? 260 : 400)) { drawMonitor(now); monitorAt = now; monitorDirty = false; }
  const ht = hintText(); if (dom.hint.textContent !== ht) dom.hint.textContent = ht;

  dom.percent.textContent = (finished ? 100 : Rules.percent(state)) + '%';
  dom.meterFill.style.width = (finished ? 100 : Rules.percent(state)) + '%';
  dom.timer.textContent = formatTime(state.elapsed);
  updateCursorRadius();

  // FPS（dev / 性能观测）
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 0.5) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }
  if (DEV) {
    dom.dev.hidden = false;
    dom.dev.textContent =
      `FPS ${fps.toFixed(1)}\nDC ${renderer.info.render.calls}\n` +
      `CLEAN ${Rules.percent(state)}%\nSTAIN ${state.stains.filter(s => s.amount > 0).length}/${state.stains.length}\n` +
      `TOOL ${tool}  SPD ${pointer.speed.toFixed(1)}\nMUTE ${audio.muted}  CTX ${audio.ready}\nT ${state.elapsed.toFixed(1)}s`;
  }

  renderer.render(scene, camera);
}

function frame(now) {
  if (!running) return;
  rafId = requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  try { step(now, dt); } catch (err) { console.error('[NIGHT BLADE] step error', err); }
}

/* ================================================================== *
 * 启动
 * ================================================================== */

function boot() {
  try {
    initRenderer();
    setupLights();
    addDesk();
    addBody();
    addKeycaps();
    addOledAndKnob();
    addMonitor();
    addStains();
    addToolCursors();
    addParticles();
    addFinaleFx();
    resize();
    bindInput();
    setTool('brush');
    setKeySoundLabel();
    try { if (localStorage.getItem(DONE_KEY) === '1') dom.app.classList.add('veteran'); } catch { /* noop */ }
    dom.muteBtn.setAttribute('aria-pressed', String(audio.muted));
    refreshHUD();
    updateOled(0);
    // 首屏引导指向一处明显的灰尘
    guideTarget = state.stains.filter(s => s.kind === 'dust').sort((a, b) => b.r - a.r)[0] || state.stains[0];
    if (DEV) dom.dev.hidden = false;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
    installDevHooks();
  } catch (err) {
    console.error('[NIGHT BLADE] boot failed', err);
    dom.fatal.hidden = false;
    dom.fatalMsg.textContent = '初始化失败：' + (err && err.message ? err.message : String(err));
  }
}

/** ?dev 调试钩子：供自动化验收 / 回归使用，不影响正常玩法 */
function installDevHooks() {
  window.__nb = {
    Rules, KB,
    get state() { return state; },
    get audio() { return audio; },
    get tool() { return tool; },
    get renderer() { return renderer; },
    get camera() { return camera; },
    get fps() { return fps; },
    get finished() { return finished; },
    get pointer() { return pointer; },
    setTool, restart, showResult, startFinale, skipFinale, endFinale, pressKey, typeChar,
    get finale() { return finale; }, get typing() { return typing; }, get monitorText() { return monitorText; },
    get compare() { return compare; }, set compare(v) { compare = !!v; },
    get leftover() { return leftoverN; }, get camS() { return camS; },
    summary: () => Rules.summary(state),
    percent: () => Rules.percent(state),
    planeToScreen,
    screenToPlane,
    strokeAt: (x, y, t = tool, d = 1 / 60, s = 7) => Rules.applyStroke(state, { tool: t, x, y, dt: d, speed: s }),
    advance(sec) { for (let i = 0, n = Math.round(sec * 60); i < n; i++) Rules.tick(state, 1 / 60); return state.elapsed; },
    frames(n) { for (let i = 0; i < n; i++) step(performance.now(), 1 / 60); },
    syncFromState,
    /** 用推荐工具逐点清扫，用于快速回归「能清到 100%」 */
    autoClean(maxFrames = 40000) {
      let n = 0;
      if (!state.started) Rules.start(state);
      for (const s of state.stains) {
        if (state.finished) break;
        const t = Rules.TOOL_FOR_KIND[s.kind];
        let guard = 0;
        while (s.amount > 0 && !state.finished && guard++ < 3000 && n++ < maxFrames) {
          Rules.tick(state, 1 / 60);
          Rules.applyStroke(state, { tool: t, x: s.x, y: s.y, dt: 1 / 60, speed: 7 });
        }
      }
      if (!state.finished) Rules.finalize(state);
      syncFromState();
      return Rules.summary(state);
    },
    /**
     * 完整模拟一局：按有限速度做 Z 字形扫掠、每遍换工具，走真实的
     * Rules.tick + Rules.applyStroke + handleEvents（含音效、粒子、结算卡）。
     * headless 环境 rAF 被节流，用固定步长推进逻辑，最后渲染一帧，保证
     * 「实际玩一局」可验收且结算数据真实产生。
     */
    autoSweep(maxFrames = 24000) {
      const dt = 1 / 60, speed = 7.2, stepU = speed * dt;
      let pass = 0, x = -0.4, y = 0.5, dir = 1, n = 0;
      if (!state.started) Rules.start(state);
      while (!state.finished && n++ < maxFrames) {
        const t = Rules.TOOL_IDS[pass % 3];
        if (t !== tool) setTool(t);
        pointer.plane = { x, y }; pointer.speed = speed; pointer.inside = true;
        Rules.tick(state, dt);
        const evs = Rules.applyStroke(state, { tool: t, x, y, dt, speed });
        if (evs.length) handleEvents(evs, speed);
        x += dir * stepU;
        if (x > 15.4) { x = 15.4; y += 1; dir = -1; }
        else if (x < -0.4) { x = -0.4; y += 1; dir = 1; }
        if (y > 4.8) { y = 0.5; pass++; }
      }
      if (!state.finished) Rules.finalize(state);
      syncFromState();
      updateOled(performance.now());
      renderer.render(scene, camera);
      return { summary: Rules.summary(state), frames: n, passes: pass };
    },
  };
}

boot();
