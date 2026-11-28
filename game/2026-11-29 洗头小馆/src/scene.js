// scene.js —— 渲染器、洗头房灯光、头（头皮）、额头毛巾发带、洗头盆
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HEAD, hairMask, BOWL } from './hair.js';
import { buildHeadMesh, faceLines, paintHead, sdHead } from './head.js';
import { toon, addOutline } from './toon.js';

export function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;   // 卡通风：颜色要干净，不压色
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = makeBackdrop();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 200);
  return { renderer, scene, camera };
}

// 背景：奶油粉到薄荷的柔和渐变
function makeBackdrop() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#ffe3e8'); gr.addColorStop(0.55, '#fff3e6'); gr.addColorStop(1, '#d9f1ea');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeLights(scene) {
  const key = new THREE.SpotLight(0xfff6ee, 400, 140, 0.6, 0.6, 1.4);
  key.position.set(-5, -16, 40); key.target.position.set(0, -6, -2);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 5; key.shadow.intensity = 0.45;   // 卡通风：影子淡一点
  scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight(0xfff4ec, 0xd8c0c8, 0.85); scene.add(hemi);
  const rim = new THREE.DirectionalLight(0xfff0e0, 0.45); rim.position.set(10, -14, 10); scene.add(rim);
  return { key, hemi, rim };
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const LINE = 0x4a2a1e;   // 卡通描边色：深棕，不用纯黑，更软

// 贴在脸上的一小片（腮红、头顶反光）：先在切平面里铺一个圆盘，再把每个点"吸"到脸的表面上
function surfDecal(p, n, rx, ry, lift = 0.06) {
  const g = new THREE.CircleGeometry(1, 28);
  const N = n.clone().normalize();
  const U = new THREE.Vector3(0, 0, 1).cross(N); if (U.lengthSq() < 1e-4) U.set(1, 0, 0); U.normalize();
  const V = N.clone().cross(U).normalize();
  const P = g.attributes.position;
  const q = new THREE.Vector3();
  const e = 0.02;
  for (let i = 0; i < P.count; i++) {
    q.copy(p).addScaledVector(U, P.getX(i) * rx).addScaledVector(V, P.getY(i) * ry);
    let nx = 0, ny = 0, nz = 0;
    for (let it = 0; it < 3; it++) {
      const d = sdHead(q.x, q.y, q.z);
      nx = sdHead(q.x + e, q.y, q.z) - sdHead(q.x - e, q.y, q.z); ny = sdHead(q.x, q.y + e, q.z) - sdHead(q.x, q.y - e, q.z); nz = sdHead(q.x, q.y, q.z + e) - sdHead(q.x, q.y, q.z - e);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      q.x -= nx * d; q.y -= ny * d; q.z -= nz * d;
    }
    q.x += nx * lift; q.y += ny * lift; q.z += nz * lift;
    P.setXYZ(i, q.x, q.y, q.z);
  }
  P.needsUpdate = true;
  return g;
}
function softDot(inner, outer) {
  return canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, inner); r.addColorStop(0.55, inner); r.addColorStop(1, outer);
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}
function gradAt(x, y, z, e = 0.03) {
  const gx = sdHead(x + e, y, z) - sdHead(x - e, y, z), gy = sdHead(x, y + e, z) - sdHead(x, y - e, z), gz = sdHead(x, y, z + e) - sdHead(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l];
}
function onFaceY(x, z) {
  let y = 14;
  for (let i = 0; i < 80; i++) { const d = sdHead(x, y, z); if (d < 0.002) break; y -= Math.max(d * 0.9, 0.01); }
  return y;
}

export function makeHead(scene) {
  // 整颗 Q 版头：大圆头 + 鼓脸颊 + 小鼻头 + 小耳朵 + 短脖子（距离场雕出来的），卡通三阶上色 + 深棕描边
  const geo = buildHeadMesh();
  // 皮肤单独一套更柔、更亮的明暗阶，也不接收投影：不然发带和头发的影子、色阶会在脸上切出一块块
  const skinGrad = new THREE.DataTexture(new Uint8Array([214, 214, 214, 255, 240, 240, 240, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  skinGrad.minFilter = skinGrad.magFilter = THREE.LinearFilter; skinGrad.needsUpdate = true;
  const mat = toon(0xffffff, { vertexColors: true, gradientMap: skinGrad });
  const head = new THREE.Mesh(geo, mat);
  head.receiveShadow = false; head.castShadow = true;
  addOutline(head, LINE, 0.14);
  scene.add(head);

  // 五官：弯弯的闭眼、小睫毛、短眉毛、微笑嘴，都是贴在脸上的圆头粗线
  const lines = faceLines();
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3a2018 });
  const browMat = new THREE.MeshBasicMaterial({ color: 0x4a2c1c });
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x8e3b30 });
  const capDot = new THREE.SphereGeometry(1, 10, 8);
  const face = new THREE.Group();
  function stroke(pts, r, m) {
    face.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(12, pts.length * 4), r, 8, false), m));
    for (const e of [pts[0], pts[pts.length - 1]]) { const c = new THREE.Mesh(capDot, m); c.scale.setScalar(r); c.position.copy(e); face.add(c); }
  }
  const closed = new THREE.Group();
  { for (const e of lines.eyes) { const before = face.children.length; stroke(e, 0.17, eyeMat); while (face.children.length > before) closed.add(face.children[before]); } }
  face.add(closed);
  // 睁开的眼睛：坐起来、拍照时用。黑亮的椭圆眼珠 + 两个白色高光
  const open = new THREE.Group();
  const eyeBall = new THREE.SphereGeometry(1, 24, 16);
  const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-1, 1]) {
    const x = sx * 2.3, z = 0.35, y = onFaceY(x, z);
    const n = new THREE.Vector3(...gradAt(x, y, z));
    const e = new THREE.Group();
    e.position.set(x, y, z);
    e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const ball = new THREE.Mesh(eyeBall, eyeMat); ball.scale.set(0.72, 0.95, 0.22); e.add(ball);
    const h1 = new THREE.Mesh(eyeBall, shineM); h1.scale.set(0.24, 0.26, 0.1); h1.position.set(0.22, -0.34, 0.16); e.add(h1);
    const h2 = new THREE.Mesh(eyeBall, shineM); h2.scale.set(0.11, 0.11, 0.08); h2.position.set(-0.22, 0.34, 0.17); e.add(h2);
    open.add(e);
  }
  open.visible = false;
  face.add(open);
  // v: 0 闭眼（弯弯）→ 1 睁眼；中间做一个眨眼
  function setEyes(v) {
    open.visible = v > 0.05; closed.visible = v <= 0.05;
    open.children.forEach(e => e.scale.set(1, Math.max(0.05, v), 1));
  }
  for (const l of lines.lashes) stroke(l, 0.1, eyeMat);
  for (const b of lines.brows) stroke(b, 0.17, browMat);
  stroke(lines.mouth, 0.13, mouthMat);
  // 腮红：粉粉的软椭圆，再加三道小斜线（日漫腮红）
  const blushMat = new THREE.MeshBasicMaterial({ map: softDot('rgba(255,140,160,0.75)', 'rgba(255,140,160,0)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const hatchMat = new THREE.MeshBasicMaterial({ color: 0xf07a8e });
  for (const b of lines.blush) {
    const m = new THREE.Mesh(surfDecal(b.p, b.n, 1.35, 0.85, 0.05), blushMat);
    m.renderOrder = 2;
    face.add(m);
    const N = b.n.clone().normalize();
    const U = new THREE.Vector3(0, 0, 1).cross(N).normalize(), V = N.clone().cross(U).normalize();
    for (const k of [-0.45, 0, 0.45]) {
      const a = b.p.clone().addScaledVector(U, k - 0.18).addScaledVector(V, -0.22).addScaledVector(N, 0.12);
      const c = b.p.clone().addScaledVector(U, k + 0.18).addScaledVector(V, 0.22).addScaledVector(N, 0.12);
      stroke([a, a.clone().lerp(c, 0.5).addScaledVector(N, 0.03), c], 0.055, hatchMat);
    }
  }
  scene.add(face);

  // 光头/地中海/寸头时头顶的卡通高光：湿了更亮
  const shineMat = new THREE.MeshBasicMaterial({ map: softDot('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)'), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const shine = new THREE.Group();
  for (const [dx, dy, rx, ry] of [[-0.32, -0.12, 1.9, 0.75], [-0.12, -0.42, 0.55, 0.42]]) {
    const d = new THREE.Vector3(dx, dy, 1).normalize();
    const s = 1 / Math.hypot(d.x / HEAD.a, d.y / HEAD.b, d.z / HEAD.c);
    const p = d.multiplyScalar(s);
    const n = new THREE.Vector3(p.x / HEAD.a ** 2, p.y / HEAD.b ** 2, p.z / HEAD.c ** 2).normalize();
    const m = new THREE.Mesh(surfDecal(p, n, rx, ry, 0.05), shineMat); m.renderOrder = 3; shine.add(m);
  }
  shine.visible = false;
  scene.add(shine);
  function setScalpShine(v) { shineMat.opacity = v; shine.visible = v > 0.01; }

  function paint(mask, skin, hairBase) {
    paintHead(geo, mask, skin, hairBase);
    browMat.color.set(hairBase).lerp(new THREE.Color(0x2a1a12), 0.45);
  }
  paint(hairMask, [0.98, 0.82, 0.72], 0x2a1810);

  // 额头的毛巾发带：白色软管，奶茶色描边
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const t = -1 + (i / 48) * 2;                     // 从左耳上方，经过额头，到右耳上方
    const u = Math.PI / 2 + t * 1.45;
    const z = 2.7 + Math.cos(t * 1.25) * 1.9;
    const s = Math.sqrt(Math.max(0.05, 1 - (z / HEAD.c) ** 2));
    pts.push(new THREE.Vector3(Math.cos(u) * HEAD.a * s * 1.06, Math.sin(u) * HEAD.b * s * 1.06, z));
  }
  const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 1.15, 24, false), toon(0xffffff));
  band.scale.set(1, 1, 0.8);
  band.castShadow = true; band.receiveShadow = true;
  addOutline(band, 0xb58f86, 0.1);
  scene.add(band);

  // 洗头盆：奶油粉的圆盆，后脑勺搁在盆沿上
  const basin = new THREE.Group();
  const B = BOWL;
  const bowlGeo = new THREE.SphereGeometry(B.R, 80, 40, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  bowlGeo.rotateX(Math.PI / 2);   // 球的极轴是 y，转到 z：开口朝上的碗
  const bowl = new THREE.Mesh(bowlGeo, toon(0xfbe2e4, { side: THREE.DoubleSide }));
  bowl.scale.set(B.sx, 1, B.sz); bowl.position.set(B.cx, B.cy, B.cz);
  bowl.receiveShadow = true;
  basin.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(B.R, 0.9, 18, 160), toon(0xffc9d2));
  rim.scale.set(B.sx, 1, 1); rim.position.set(B.cx, B.cy, B.cz + 0.2); rim.receiveShadow = true; rim.castShadow = true;
  addOutline(rim, LINE, 0.12);
  basin.add(rim);
  // 盆的外壁（转到侧面看时不会是空的）
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(B.R + 0.9, B.R * 0.7, 22, 80, 1, true), toon(0xffb9c6));
  outer.rotation.x = Math.PI / 2; outer.scale.set(B.sx, 1, 1); outer.position.set(B.cx, B.cy, B.cz - 11); basin.add(outer);
  const water = new THREE.Mesh(new THREE.CircleGeometry(B.R * 0.55, 64), new THREE.MeshBasicMaterial({ color: 0xbfe8f2, transparent: true, opacity: 0, depthWrite: false }));
  water.scale.set(B.sx, 1, 1); water.position.set(B.cx, B.cy - 1, B.cz - B.sz * B.R + 0.6); basin.add(water);
  scene.add(basin);
  // 洗头披肩（肩膀到身上）：薄荷绿，领口一圈白边
  const prof = [[3.9, 0], [4.3, 1.2], [8, 3], [14, 5], [18.5, 7.5], [20, 11], [20.5, 24]].map(([r, h]) => new THREE.Vector2(r, h));
  const capeGeo = new THREE.LatheGeometry(prof, 72);
  capeGeo.rotateX(-Math.PI / 2);
  const cape = new THREE.Mesh(capeGeo, toon(0x8fdcc8, { side: THREE.DoubleSide }));
  cape.scale.set(1.15, 0.8, 1); cape.position.set(0, 4.4, -11.5); cape.castShadow = true; cape.receiveShadow = true;
  scene.add(cape);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.45, 12, 60), toon(0xffffff));
  collar.scale.set(1.15, 0.8, 1); collar.position.set(0, 4.4, -11.4); addOutline(collar, LINE, 0.1); scene.add(collar);
  // 地面（远处）：浅浅的奶茶色
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), toon(0xf3dccf));
  floor.position.z = -36; floor.receiveShadow = true; scene.add(floor);

  // 眼镜：戴在脸上，粗粗的卡通镜框
  const glasses = new THREE.Group();
  const frameMat = toon(0x222222);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  const parts = { rims: [], lenses: [] };
  let bridgeY = 10;
  for (const sx of [-1, 1]) {
    const c = new THREE.Vector3(sx * 2.3, 0, 0.45);
    c.y = Math.max(onFaceY(c.x - 1, c.z), onFaceY(c.x, c.z), onFaceY(c.x + 1, c.z)) + 0.55;
    bridgeY = c.y;
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.17, 12, 44), frameMat);
    r.rotation.x = Math.PI / 2; r.position.copy(c); glasses.add(r); parts.rims.push(r);
    addOutline(r, LINE, 0.06);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(1.32, 40), lensMat); lens.rotation.x = -Math.PI / 2; lens.position.copy(c); glasses.add(lens); parts.lenses.push(lens);
    // 镜片上一道白色卡通反光
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    gl.rotation.x = -Math.PI / 2; gl.rotation.y = 0.6; gl.position.copy(c).add(new THREE.Vector3(-0.45, 0.02, 0.2)); glasses.add(gl);
    // 镜腿：从镜框外侧到耳朵
    const a = new THREE.Vector3(sx * 3.7, c.y - 0.2, 0.5), b = new THREE.Vector3(sx * 7.05, 0.9, -0.9);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, a.distanceTo(b), 8), frameMat);
    arm.position.copy(a).add(b).multiplyScalar(0.5); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); glasses.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.14, 8, 20, Math.PI), frameMat);
  bridge.rotation.x = Math.PI / 2; bridge.position.set(0, bridgeY + 0.05, 0.75); glasses.add(bridge);
  glasses.traverse(m => { if (m.isMesh) m.castShadow = true; });
  glasses.visible = false;
  scene.add(glasses);
  function setGlasses(kind) {
    glasses.visible = kind !== 'none';
    const square = kind === 'square', gold = kind === 'gold', sun = kind === 'sun';
    frameMat.color.set(gold ? 0xe8b850 : sun ? 0x1a1a1a : square ? 0x5a3a2a : 0x2a2a2a);
    lensMat.color.set(sun ? 0x2a2a3a : 0xffffff); lensMat.opacity = sun ? 0.9 : 0.18;
    parts.rims.forEach(r => r.scale.set(square ? 1.15 : 1, square ? 0.82 : 1, 1));
    parts.lenses.forEach(r => r.scale.set(square ? 1.15 : 1, square ? 0.82 : 1, 1));
  }
  return { head, band, basin, water, paint, setGlasses, glasses, cape, setScalpShine, setEyes, floor };
}
