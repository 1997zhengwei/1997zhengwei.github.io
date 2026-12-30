'use strict';
// 《礼花传送带：拆碎 2026》· V3.1 午夜跨年嘉年华 · 全 3D 跨年花车发车站 + 14 活体欢呼小人 + 隐藏发光 2027 舞池 + 3D 烦恼铭牌 + 升空烟花火箭
// Three.js r128 线性输出（不开 sRGBEncoding），饱满暖红金与高透糖果质感

const $ = id => document.getElementById(id);
const root = $('app');
const T = THREE;
const skyCv = $('sky');
const sb = skyCv.getContext('2d');
const fxCv = $('overlay');
const fc = fxCv.getContext('2d');
const PI = Math.PI;
const TAU = Math.PI * 2;

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
root.insertBefore(renderer.domElement, fxCv);

const scene = new T.Scene();
const BASE_FOV = 37;
const camera = new T.PerspectiveCamera(BASE_FOV, 1, 0.1, 260);

let W = 400, H = 580, dpr = 1;
let camShake = 0, camFovKick = 0;
let highlightColor = -1;
let crowdCheerTimer = 0;
let activeWorry = WORRY_STAMPS[0];

// ===== 暖红金跨年派对三点灯光 =====
const keyLight = new T.DirectionalLight(0xfff4e3, 0.74);
keyLight.position.set(-10, 26, 16);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 512;
keyLight.shadow.mapSize.height = 512;
keyLight.shadow.camera.near = 4;
keyLight.shadow.camera.far = 75;
keyLight.shadow.camera.left = -16;
keyLight.shadow.camera.right = 16;
keyLight.shadow.camera.top = 18;
keyLight.shadow.camera.bottom = -16;
keyLight.shadow.bias = -0.002;

const rimLight = new T.DirectionalLight(0x89bfff, 0.68);
rimLight.position.set(12, 12, -12);

const warmFill = new T.PointLight(0xffb975, 0.34, 52);
warmFill.position.set(0, 8, 12);

const hemiLight = new T.HemisphereLight(0xc4d5ff, 0x5c1d4a, 0.52);
scene.add(keyLight, rimLight, warmFill, hemiLight);

// ===== 枕形倒角 3D 方块 =====
function makePillowGeo() {
  const g = new T.BoxGeometry(0.94, 0.9, 0.94, 6, 6, 6);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(p, i);
    v.set(...v.toArray().map(a=> Math.abs(a)>.10 && Math.abs(a)<.4 ? Math.sign(a)*(Math.abs(a)<.22?.27:.36):a));
    const q = new T.Vector3(
      Math.max(-0.27, Math.min(0.27, v.x)),
      Math.max(-0.24, Math.min(0.24, v.y)),
      Math.max(-0.27, Math.min(0.27, v.z))
    );
    v.sub(q).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    q.addScaledVector(v, 0.19);
    p.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}

const blockGeo = makePillowGeo();
const blockMat = crystalMaterial(false);
const goldBlockMat = crystalMaterial(true);

const blockMesh = new T.InstancedMesh(blockGeo, blockMat, 360);
const goldMesh = new T.InstancedMesh(blockGeo, goldBlockMat, 360);
for (const m of [blockMesh, goldMesh]) {
  m.setColorAt(0, new T.Color(0xffffff));
  m.frustumCulled = false;
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
}

const orbGeo = new T.SphereGeometry(0.35, 10, 10);
const orbMat = new T.MeshBasicMaterial({ color: 0xffffff });
const orbMesh = new T.InstancedMesh(orbGeo, orbMat, 160);
orbMesh.setColorAt(0, new T.Color(0xffffff));
orbMesh.frustumCulled = false;
scene.add(orbMesh);

const shardGeo = new T.BoxGeometry(.47,.46,.43);
const shardMat = new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.20 });
const shardMesh = new T.InstancedMesh(shardGeo, shardMat, 420);
shardMesh.setColorAt(0, new T.Color(0xffffff));
shardMesh.frustumCulled = false;
scene.add(shardMesh);

// ===== 1) 隐藏在像素雕塑下方的「发光 2027 新年派对舞池」程序化金雕纹理 =====
function makePartyFloorTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d');
  const rad = g.createRadialGradient(256, 256, 16, 256, 256, 260);
  rad.addColorStop(0, '#6e1640');
  rad.addColorStop(0.55, '#3b1038');
  rad.addColorStop(1, '#1e0b2e');
  g.fillStyle = rad;
  g.fillRect(0, 0, 512, 512);

  // 放射状暖金派对舞池光束
  g.save();
  g.translate(256, 256);
  for (let i = 0; i < 16; i++) {
    g.rotate(TAU / 16);
    g.fillStyle = i % 2 ? 'rgba(255, 208, 72, 0.14)' : 'rgba(255, 86, 128, 0.08)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -250); g.lineTo(22, -250); g.closePath(); g.fill();
  }
  // 鎏金祥云同心舞池圈
  g.strokeStyle = '#ffd24c';
  g.lineWidth = 6;
  g.beginPath(); g.arc(0, 0, 208, 0, TAU); g.stroke();
  g.lineWidth = 3;
  g.setLineDash([14, 10]);
  g.beginPath(); g.arc(0, 0, 178, 0, TAU); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = 'rgba(255, 232, 130, 0.65)';
  g.lineWidth = 4;
  g.beginPath(); g.arc(0, 0, 124, 0, TAU); g.stroke();

  // 舞池正中巨型烫金 2027 徽章（越拆方块越清晰惊艳！）
  g.fillStyle = '#ffe985';
  g.strokeStyle = '#9e3804';
  g.lineWidth = 10;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 108px "Arial Black", sans-serif';
  g.strokeText('2027', 0, -12);
  g.fillText('2027', 0, -12);

  g.font = '900 54px "Microsoft YaHei", sans-serif';
  g.fillStyle = '#fff5c8';
  g.strokeStyle = '#6b1228';
  g.lineWidth = 6;
  g.strokeText('HAPPY NEW YEAR', 0, 62);
  g.fillText('HAPPY NEW YEAR', 0, 62);

  g.font = '900 28px "Microsoft YaHei", sans-serif';
  g.fillStyle = '#ffcf48';
  g.fillText('★ 跨年派对舞池 ★', 0, -96);
  g.restore();

  const tex = new T.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

const partyFloorTex = makePartyFloorTexture();
const partyFloorMat = new T.MeshStandardMaterial({
  map: partyFloorTex,
  emissive: 0x521c10,
  emissiveMap: partyFloorTex,
  emissiveIntensity: 0.48,
  roughness: 0.30,
  metalness: 0.25
});

// ===== 2) 焊在 3D 雕塑正中央的「2026 烦恼铭牌」（选完标签砸落雕塑，拆到 45% 轰成漫天烟花！） =====
const plaqueCanvas = document.createElement('canvas');
plaqueCanvas.width = 512; plaqueCanvas.height = 192;
const pg = plaqueCanvas.getContext('2d');
const plaqueTex = new T.CanvasTexture(plaqueCanvas);
const plaqueMat = new T.MeshStandardMaterial({
  map: plaqueTex,
  emissive: 0x5c1808,
  emissiveMap: plaqueTex,
  emissiveIntensity: 0.35,
  roughness: 0.28,
  metalness: 0.22
});
const plaqueSideMat = new T.MeshStandardMaterial({ color: 0xffc83c, roughness: 0.25, metalness: 0.7 });
const worryPlaqueMesh = new T.Mesh(
  new T.BoxGeometry(6.8, 0.42, 2.55),
  [plaqueSideMat, plaqueSideMat, plaqueMat, plaqueSideMat, plaqueSideMat, plaqueSideMat]
);
worryPlaqueMesh.castShadow = true;
worryPlaqueMesh.visible = false;
scene.add(worryPlaqueMesh);

let plaqueSlamT = 1; // 0..1 砸落弹跳动效

function setWorryPlaque(stamp) {
  activeWorry = stamp || WORRY_STAMPS[0];
  pg.clearRect(0, 0, 512, 192);
  // 红金烫金匾额底
  const gr = pg.createLinearGradient(0, 0, 0, 192);
  gr.addColorStop(0, '#c91234');
  gr.addColorStop(1, '#7a0a22');
  pg.fillStyle = gr;
  pg.fillRect(0, 0, 512, 192);

  pg.strokeStyle = '#ffe066';
  pg.lineWidth = 14;
  pg.strokeRect(10, 10, 492, 172);
  pg.strokeStyle = 'rgba(255,244,180,0.55)';
  pg.lineWidth = 3;
  pg.strokeRect(24, 24, 464, 144);

  pg.textAlign = 'center';
  pg.textBaseline = 'middle';
  pg.fillStyle = '#ffe87c';
  pg.font = '900 26px "Microsoft YaHei", sans-serif';
  pg.fillText('★ 2026 必炸烦恼签 ★', 256, 46);

  pg.fillStyle = '#fffef2';
  pg.strokeStyle = '#470614';
  pg.lineWidth = 10;
  pg.font = '900 76px "Microsoft YaHei", sans-serif';
  pg.strokeText(activeWorry.title, 256, 118);
  pg.fillText(activeWorry.title, 256, 118);

  plaqueTex.needsUpdate = true;
  plaqueSlamT = 0;
}
setWorryPlaque(WORRY_STAMPS[0]);

// ===== 3) 传送带与 3D 排队车道流金纹理 =====
function makeBeltTexture(bg1, bg2, arrowCol) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = bg1; g.fillRect(0, 0, 256, 64);
  g.fillStyle = bg2; g.fillRect(0, 6, 256, 52);
  g.fillStyle = arrowCol;
  for (let x = 10; x < 256; x += 64) {
    g.beginPath();
    g.moveTo(x, 14); g.lineTo(x + 22, 32); g.lineTo(x, 50);
    g.lineTo(x + 12, 50); g.lineTo(x + 34, 32); g.lineTo(x + 12, 14);
    g.closePath(); g.fill();
  }
  const tex = new T.CanvasTexture(cv);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  return tex;
}

const beltTex = makeBeltTexture('#111538', '#432054', '#ffcc6b');
beltTex.repeat.set(5, 1);
const beltTexV = beltTex.clone();
beltTexV.needsUpdate = true;
beltTexV.repeat.set(5, 1);

const laneRampTex = makeBeltTexture('#101333', '#093c64', '#5fe8ff');
laneRampTex.repeat.set(2.2, 1);

const beltMatH = new T.MeshStandardMaterial({ map: beltTex, roughness: 0.36, metalness: 0.22 });
const beltMatV = new T.MeshStandardMaterial({ map: beltTexV, roughness: 0.36, metalness: 0.22 });
const laneRampMat = new T.MeshStandardMaterial({ map: laneRampTex, roughness: 0.4, metalness: 0.2 });

const rimGoldMat = new T.MeshStandardMaterial({ color: 0xffcb47, roughness: 0.22, metalness: 0.72, emissive: 0x522a00, emissiveIntensity: 0.28 });
const outerLacquerMat = new T.MeshStandardMaterial({ color: 0x9e1739, roughness: 0.32, metalness: 0.24 });
const stationApronMat = new T.MeshStandardMaterial({ color: 0x132150, roughness: 0.44, metalness: 0.18 });
const walkwayMat = new T.MeshStandardMaterial({ color: 0x461639, roughness: 0.45, metalness: 0.15 });

const stageGroup = new T.Group();
scene.add(stageGroup);

let beltBulbs = [];
let cornerLanterns = [];
let partyPeople = [];
let bayPadMats = [];
let laneSpotMats = [];
let currentBoardCols = 13, currentBoardRows = 13;
let stageMetrics = { halfW: 7.8, halfD: 7.8, outerW: 17.2, outerD: 17.2, bayZ: 10.2, laneFrontZ: 13.0 };

// 构建 3D 摇曳红金宫灯柱
function makePalaceLantern() {
  const g = new T.Group();
  const postMat = new T.MeshStandardMaterial({ color: 0x751226, roughness: 0.35, metalness: 0.25 });
  const bodyMat = new T.MeshStandardMaterial({ color: 0xff2b44, emissive: 0xb81a14, emissiveIntensity: 0.58, roughness: 0.25 });
  const post = new T.Mesh(new T.CylinderGeometry(0.16, 0.24, 1.35, 10), postMat);
  post.position.y = 0.65;
  g.add(post);

  const hang = new T.Group();
  hang.position.set(0, 1.55, 0);
  const orb = new T.Mesh(new T.SphereGeometry(0.54, 14, 12), bodyMat);
  orb.scale.set(1.06, 0.88, 1.06);
  const capTop = new T.Mesh(new T.CylinderGeometry(0.28, 0.34, 0.16, 12), rimGoldMat); capTop.position.y = 0.48;
  const capBot = new T.Mesh(new T.CylinderGeometry(0.32, 0.26, 0.16, 12), rimGoldMat); capBot.position.y = -0.46;
  const tassel = new T.Mesh(new T.ConeGeometry(0.15, 0.52, 8), rimGoldMat); tassel.position.y = -0.78;
  hang.add(orb, capTop, capBot, tassel);
  g.add(hang);
  return { g, hang, bodyMat };
}

// ===== 4) 14 个活生生的 3D Q 版跨年派对小人（举发光荧光棒、戴新年红围巾与发箍、跳起欢呼！） =====
const COAT_COLS = [0xff3658, 0xffbe22, 0x20c8f5, 0xa254ff, 0x20d68c, 0xff6e38];
const STICK_COLS = [0xffe44d, 0x45f5ff, 0xff5ca8, 0x5effb8];

function makePartyPerson(idx) {
  const g = new T.Group();
  const coatMat = new T.MeshStandardMaterial({ color: COAT_COLS[idx % COAT_COLS.length], roughness: 0.35 });
  const skinMat = new T.MeshStandardMaterial({ color: 0xffdfc4, roughness: 0.45 });
  const scarfMat = new T.MeshStandardMaterial({ color: idx % 2 ? 0xff2b48 : 0xffcf38, roughness: 0.4 });
  const stickCol = STICK_COLS[idx % STICK_COLS.length];
  const stickMat = new T.MeshBasicMaterial({ color: stickCol });

  // 胖乎乎冬衣身体
  const body = new T.Mesh(new T.CylinderGeometry(0.26, 0.38, 0.72, 12), coatMat);
  body.position.y = 0.36;
  body.castShadow = true;
  g.add(body);

  // 喜庆红金围巾
  const scarf = new T.Mesh(new T.TorusGeometry(0.27, 0.08, 8, 14), scarfMat);
  scarf.rotation.x = PI / 2;
  scarf.position.y = 0.70;
  g.add(scarf);

  // 头部 + 新年小发箍耳饰
  const headGroup = new T.Group();
  headGroup.position.y = 1.02;
  const head = new T.Mesh(new T.SphereGeometry(0.32, 12, 10), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hat = new T.Mesh(new T.SphereGeometry(0.33, 12, 8, 0, TAU, 0, PI * 0.52), scarfMat);
  hat.position.y = 0.05;
  headGroup.add(hat);
  const pom = new T.Mesh(new T.SphereGeometry(0.11, 8, 8), rimGoldMat);
  pom.position.y = 0.40;
  headGroup.add(pom);
  g.add(headGroup);

  // 左右挥舞手臂 + 发光派对荧光棒！
  const armL = new T.Group();
  armL.position.set(-0.34, 0.62, 0);
  const limbL = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.42, 8), coatMat);
  limbL.position.y = 0.18;
  const stickL = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.48, 8), stickMat);
  stickL.position.y = 0.54;
  armL.add(limbL, stickL);

  const armR = new T.Group();
  armR.position.set(0.34, 0.62, 0);
  const limbR = limbL.clone();
  const stickR = stickL.clone();
  armR.add(limbR, stickR);
  g.add(armL, armR);

  return { g, headGroup, armL, armR, baseY: 0, phase: idx * 0.85, idx };
}

// ===== 5) 3D Q 萌「招财发财车」工厂（鎏金元宝前杠 + 发光双车灯 + 侧挂小红灯笼 + 车顶旋转金元宝礼炮 + 金轮毂！） =====
function makeFortuneEmblemTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#b80e2c';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#ffe066';
  g.lineWidth = 10;
  g.strokeRect(8, 8, 112, 112);
  g.fillStyle = '#ffe97d';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 76px "Microsoft YaHei", sans-serif';
  g.fillText('發', 64, 68);
  const tex = new T.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}
const fortuneEmblemTex = makeFortuneEmblemTex();
const fortuneBadgeMat = new T.MeshStandardMaterial({ map: fortuneEmblemTex, emissive: 0x5c1800, emissiveMap: fortuneEmblemTex, emissiveIntensity: 0.35, roughness: 0.25 });
const headlightMat = new T.MeshBasicMaterial({ color: 0xfff8cc });
const miniLanternMat = new T.MeshStandardMaterial({ color: 0xff2842, emissive: 0xc21614, emissiveIntensity: 0.75, roughness: 0.25 });

function makeBayPadTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const g = cv.getContext('2d');
  g.fillStyle = '#141d4a';
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = 'rgba(255, 212, 84, 0.55)';
  g.lineWidth = 6;
  g.setLineDash([14, 10]);
  g.strokeRect(12, 12, 232, 136);
  g.setLineDash([]);
  g.fillStyle = 'rgba(255, 224, 122, 0.78)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 32px "Microsoft YaHei", sans-serif';
  g.fillText(' ·  P  · ', 128, 82);
  const tex = new T.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}
const bayPadTex = makeBayPadTex();

function makeReturnSignTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 160;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 256, 160);
  // 传送带左出口 → 弯道箭头直指下方 3 格余弹泊位（无重叠文字，纯流金地面导引标线）
  g.strokeStyle = 'rgba(255, 218, 86, 0.92)';
  g.fillStyle = '#ffe066';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.setLineDash([18, 12]);
  g.beginPath();
  g.moveTo(42, 14);
  g.quadraticCurveTo(42, 118, 186, 118);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(222, 118);
  g.lineTo(174, 88);
  g.lineTo(174, 148);
  g.closePath();
  g.fill();
  const tex = new T.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}
const returnSignTex = makeReturnSignTex();

function createFloatModel() {
  const g = new T.Group();
  const bodyMat = new T.MeshStandardMaterial({ color: 0xfc2f52, roughness: 0.20, metalness: 0.16 });
  const barrelMat = new T.MeshStandardMaterial({ color: 0xdf2747, roughness: 0.25, metalness: 0.27 });
  const trimMat = new T.MeshStandardMaterial({ color: 0xffd447, roughness: 0.18, metalness: 0.43, emissive: 0xb26307, emissiveIntensity: 0.38 });
  const wheelMat = new T.MeshStandardMaterial({ color: 0x181930, roughness: 0.6 });

  // 1) 主发财车厢（色彩饱满，一眼对应棋盘方块色！）
  const chassis = new T.Mesh(blockGeo, bodyMat);
  chassis.scale.set(1.5,.62,1.53);
  chassis.position.set(0, 0.38, 0.04);
  chassis.castShadow = true;
  g.add(chassis);

  // 车厢上部圆润小驾驶棚 + 双道鎏金花边
  const cabin = new T.Mesh(blockGeo, bodyMat);
  cabin.scale.set(1.38,.42,1.18);
  cabin.position.set(0, 0.66, 0.12);
  cabin.castShadow = true;
  g.add(cabin);

  const trimBot = new T.Mesh(new T.BoxGeometry(1.38, 0.11, 1.44), trimMat);
  trimBot.position.set(0, 0.22, 0.04);
  const trimTop = new T.Mesh(new T.BoxGeometry(1.18, 0.074, 1), trimMat);
  trimTop.position.set(0, 0.78, 0.12);
  g.add(trimBot, trimTop);

  // 2) 车头金元宝前杠 + 一对发光圆车灯 + 喜庆「發」字车头徽牌
  const bumper = new T.Mesh(new T.CylinderGeometry(0.14, 0.18, 1.24, 12), trimMat);
  bumper.rotation.z = PI / 2;
  bumper.position.set(0, 0.26, -0.68);
  g.add(bumper);

  const lightGeo = new T.SphereGeometry(0.12, 8, 8);
  for (const lx of [-0.42, 0.42]) {
    const hl = new T.Mesh(lightGeo, headlightMat);
    hl.position.set(lx, 0.44, -0.66);
    g.add(hl);
  }

  const frontBadge = new T.Mesh(new T.BoxGeometry(0.46, 0.36, 0.08), fortuneBadgeMat);
  frontBadge.position.set(0, 0.46, -0.67);
  g.add(frontBadge);

  // 3) 4 个黑胎 + 鎏金轮毂盖
  const wheels = [];
  const wGeo = new T.CylinderGeometry(0.24, 0.24, 0.15, 12);
  wGeo.rotateZ(PI / 2);
  const hubGeo = new T.CylinderGeometry(0.13, 0.13, 0.18, 10);
  hubGeo.rotateZ(PI / 2);
  for (const wx of [-0.68, 0.68]) {
    for (const wz of [-0.40, 0.44]) {
      const w = new T.Mesh(wGeo, wheelMat);
      w.position.set(wx, 0.22, wz);
      const hub = new T.Mesh(hubGeo, trimMat);
      hub.position.set(wx, 0.22, wz);
      hub.scale.z = 0.6;
      wheels.push(w, hub);
      g.add(w, hub);
    }
  }

  // 4) 车身两侧悬挂迷你发光小红灯笼
  const miniLanGeo = new T.SphereGeometry(0.15, 8, 8);
  for (const sx of [-0.74, 0.74]) {
    const lan = new T.Mesh(miniLanGeo, miniLanternMat);
    lan.scale.set(1, 0.85, 1);
    lan.position.set(sx, 0.66, 0.44);
    g.add(lan);
  }

  // 5) 车顶聚宝金礼炮 + 旋转 3D 金元宝装饰（发财车灵魂！）
  const turret = new T.Group();
  turret.position.set(0, 0.86, 0.05);
  const barrel = new T.Mesh(new T.CylinderGeometry(0.29, 0.38, 1.1, 20), barrelMat);
  barrel.rotation.x = PI / 2 + 0.18;
  barrel.position.set(0, 0.16, -0.34);
  barrel.castShadow = true;
  const band1 = new T.Mesh(new T.TorusGeometry(0.31, 0.055, 8, 16), trimMat);
  band1.position.set(0, 0.15, -0.35);
  const muzzleRing = new T.Mesh(new T.TorusGeometry(0.365, 0.081, 8, 24), trimMat);
  muzzleRing.position.set(0, 0.24, -0.80);

  // 车顶立体金元宝（元宝船身 + 中央鼓包，转动发光！）
  const ingot = new T.Group();
  ingot.position.set(0, 0.56, 0.04);
  const ingotBase = new T.Mesh(new T.CylinderGeometry(.37,.24,.21,12), trimMat);
  ingotBase.scale.z=.61;
  const ingotMid = new T.Mesh(new T.SphereGeometry(0.20, 10, 8), trimMat);
  ingotMid.position.y = 0.12;
  ingotMid.scale.set(1.15, 0.85, 0.9);
  ingot.add(ingotBase, ingotMid);

  const flashMat = new T.MeshBasicMaterial({ color: 0xfff5a8, transparent: true, opacity: 0 });
  const flash = new T.Mesh(new T.SphereGeometry(0.44, 10, 10), flashMat);
  flash.position.set(0, 0.24, -0.96);
  const bore = new T.Mesh(new T.CircleGeometry(.31,18),wheelMat);
  bore.rotation.x=PI+.18;bore.position.set(0,.27,-.897);
  muzzleRing.rotation.x=.18;
  muzzleRing.position.set(0,.26,-.895);
  turret.add(bore,barrel, band1, muzzleRing, ingot, flash);
  g.add(turret);

  g.visible = false;
  return { g, wheels, bodyMat, trimMat, turret, ingot, flash, flashMat };
}

const floatGroup = new T.Group();
scene.add(floatGroup);
const beltPool = Array.from({ length: 6 }, () => { const f = createFloatModel(); floatGroup.add(f.g); return f; });
const dockPool = Array.from({ length: 3 }, () => { const f = createFloatModel(); floatGroup.add(f.g); return f; });
const lanePools = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => { const f = createFloatModel(); floatGroup.add(f.g); return f; }));
const animFloatPool = Array.from({ length: 6 }, () => { const f = createFloatModel(); floatGroup.add(f.g); return f; });

// 3 个大号 3D 余弹停靠泊位坐标（居中对齐 3 条车道，空间阔绰一眼看懂！）
function getBayPos(slotIdx) {
  return { x: (slotIdx - 1) * 4.35, y: 0, z: stageMetrics.bayZ };
}

function getLanePos(laneIdx, depthIdx = 0) {
  const x = (laneIdx - 1) * 4.85;
  const z = stageMetrics.laneFrontZ + depthIdx * 1.95;
  return { x, y: 0, z };
}

function rebuildStageGeometry(cols, rows) {
  currentBoardCols = cols;
  currentBoardRows = rows;
  releaseStation();
  while (stageGroup.children.length) stageGroup.remove(stageGroup.children[0]);
  beltBulbs = [];
  cornerLanterns = [];
  partyPeople = [];
  bayPadMats = [];
  laneSpotMats = [];

  const innerW = cols + 0.55;
  const innerD = rows + 0.55;
  const trackHalfW = innerW / 2 + 1.02;
  const trackHalfD = innerD / 2 + 1.02;
  const outerW = trackHalfW * 2 + 1.58;
  const outerD = trackHalfD * 2 + 1.58;

  stageMetrics = {
    halfW: trackHalfW,
    halfD: trackHalfD,
    outerW,
    outerD,
    bayZ: outerD / 2 + 2.20,
    laneFrontZ: outerD / 2 + 5.30
  };

  // A) 主展台红金漆器外底座
  const outerSlab = new T.Mesh(new T.BoxGeometry(outerW, 1.15, outerD), outerLacquerMat);
  outerSlab.position.set(0, -0.78, 0);
  outerSlab.receiveShadow = true;
  stageGroup.add(outerSlab);

  // B) 剥壳揭晓的「发光 2027 新年派对舞池」展台面！（方块拆完露出完整 2027 金雕舞池！）
  const deckGeo = new T.BoxGeometry(innerW, 0.36, innerD);
  const sideDeckMat = new T.MeshStandardMaterial({ color: 0x3a1030, roughness: 0.4 });
  const boardDeck = new T.Mesh(deckGeo, [sideDeckMat, sideDeckMat, partyFloorMat, sideDeckMat, sideDeckMat, sideDeckMat]);
  boardDeck.position.set(0, -0.18, 0);
  boardDeck.receiveShadow = true;
  stageGroup.add(boardDeck);

  const innerRim = new T.Mesh(new T.BoxGeometry(innerW + 0.22, 0.16, innerD + 0.22), rimGoldMat);
  innerRim.position.set(0, -0.24, 0);
  stageGroup.add(innerRim);

  // C) 四边红金传送带轨道
  const stripThick = 1.44;
  const botStrip = new T.Mesh(new T.BoxGeometry(trackHalfW * 2 + stripThick, 0.14, stripThick), beltMatH);
  botStrip.position.set(0, -0.18, trackHalfD); botStrip.receiveShadow = true;
  const topStrip = new T.Mesh(new T.BoxGeometry(trackHalfW * 2 + stripThick, 0.14, stripThick), beltMatH);
  topStrip.position.set(0, -0.18, -trackHalfD); topStrip.rotation.y = PI; topStrip.receiveShadow = true;
  const rightStrip = new T.Mesh(new T.BoxGeometry(trackHalfD * 2 - stripThick, 0.14, stripThick), beltMatV);
  rightStrip.position.set(trackHalfW, -0.182, 0); rightStrip.rotation.y = PI / 2; rightStrip.receiveShadow = true;
  const leftStrip = new T.Mesh(new T.BoxGeometry(trackHalfD * 2 - stripThick, 0.14, stripThick), beltMatV);
  leftStrip.position.set(-trackHalfW, -0.182, 0); leftStrip.rotation.y = -PI / 2; leftStrip.receiveShadow = true;
  stageGroup.add(botStrip, topStrip, rightStrip, leftStrip);

  // 鎏金外框护栏
  const railH = 0.28;
  const rails = [
    [outerW, railH, 0.26, 0, -0.09, outerD / 2 - 0.13],
    [outerW, railH, 0.26, 0, -0.09, -outerD / 2 + 0.13],
    [0.26, railH, outerD, outerW / 2 - 0.13, -0.09, 0],
    [0.26, railH, outerD, -outerW / 2 + 0.13, -0.09, 0]
  ];
  for (const [rw, rh, rd, rx, ry, rz] of rails) {
    const m = new T.Mesh(new T.BoxGeometry(rw, rh, rd), rimGoldMat);
    m.position.set(rx, ry, rz); stageGroup.add(m);
  }

  // 发车门青金发光条
  const gateMat = new T.MeshStandardMaterial({ color: 0x45ffdf, emissive: 0x16c4a8, emissiveIntensity: 0.9, roughness: 0.2 });
  const gateBar = new T.Mesh(new T.BoxGeometry(1.75, 0.20, 0.36), gateMat);
  gateBar.position.set(-trackHalfW + 1.0, -0.03, outerD / 2 - 0.04);
  stageGroup.add(gateBar);

  // D) 四角摇曳 3D 红金宫灯柱
  [
    [-outerW / 2 + 0.12, -outerD / 2 + 0.12],
    [outerW / 2 - 0.12, -outerD / 2 + 0.12],
    [-outerW / 2 + 0.12, outerD / 2 - 0.12],
    [outerW / 2 - 0.12, outerD / 2 - 0.12]
  ].forEach(([cx, cz], idx) => {
    const l = makePalaceLantern();
    l.g.position.set(cx, -0.04, cz);
    if (idx >= 2) l.g.scale.setScalar(0.75);
    stageGroup.add(l.g);
    cornerLanterns.push(l);
  });

  // E) 左右红毯观礼台 + 14 个活生生的 3D 跨年派对小人（左 7 个 + 右 7 个，摇摆举荧光棒欢呼！）
  const walkW = 1.95;
  for (const side of [-1, 1]) {
    const wx = side * (outerW / 2 + walkW / 2 + 0.08);
    const walk = new T.Mesh(new T.BoxGeometry(walkW, 0.72, outerD - 1.2), walkwayMat);
    walk.position.set(wx, -0.60, 0);
    walk.receiveShadow = true;
    stageGroup.add(walk);
    const trim = new T.Mesh(new T.BoxGeometry(0.16, 0.14, outerD - 1.2), rimGoldMat);
    trim.position.set(wx + side * (walkW / 2 - 0.08), -0.22, 0);
    stageGroup.add(trim);

    for (let i = 0; i < 7; i++) {
      const p = makePartyPerson(i + (side > 0 ? 7 : 0));
      const pz = -trackHalfD + 1.1 + (i / 6) * (trackHalfD * 2 - 2.2);
      p.g.position.set(wx + side * 0.05, -0.24, pz);
      p.g.rotation.y = side < 0 ? PI / 2 : -PI / 2;
      p.baseY = -0.24;
      stageGroup.add(p.g);
      partyPeople.push(p);
    }
  }

  // F) 传送带正前方一体化「真 3D 招财发财车发车站」：回库指引牌 + 3 个大号 3D 余弹泊位 + 3 条 3D 发光排队车道！
  const apronD = 9.2;
  const apronZ = outerD / 2 + apronD / 2;
  const apron = new T.Mesh(new T.BoxGeometry(outerW + 0.4, 0.85, apronD), stationApronMat);
  apron.position.set(0, -0.64, apronZ);
  apron.receiveShadow = true;
  stageGroup.add(apron);

  const apronRim = new T.Mesh(new T.BoxGeometry(outerW + 0.52, 0.14, 0.22), rimGoldMat);
  apronRim.position.set(0, -0.20, outerD / 2 + apronD - 0.11);
  stageGroup.add(apronRim);

  // 传送带左出口 → 3 格余弹泊位的地面鎏金弯道引导箭头（一眼看出跑完一圈后拐进泊位！）
  const returnSign = new T.Mesh(
    new T.PlaneGeometry(2.8, 1.9),
    new T.MeshBasicMaterial({ map: returnSignTex, transparent: true })
  );
  returnSign.rotation.x = -PI / 2;
  returnSign.position.set(-trackHalfW + 0.55, -0.14, outerD / 2 + 1.32);
  stageGroup.add(returnSign);

  // 3 个大号 3D 余弹停靠泊位（带「↷ 余弹泊位」地面涂装与发光金框！）
  for (let i = 0; i < 3; i++) {
    const bp = getBayPos(i);
    const padMat = new T.MeshStandardMaterial({
      map: bayPadTex,
      color: 0xffffff,
      emissive: 0x381238,
      emissiveIntensity: 0.42,
      roughness: 0.35
    });
    const pad = new T.Mesh(new T.BoxGeometry(3.25, 0.12, 2.05), padMat);
    pad.position.set(bp.x, -0.17, bp.z);
    pad.receiveShadow = true;
    const frame = new T.Mesh(new T.BoxGeometry(3.45, 0.09, 2.24), rimGoldMat);
    frame.position.set(bp.x, -0.20, bp.z);
    stageGroup.add(frame, pad);
    bayPadMats.push(padMat);
  }

  // 3 条 3D 发光立体排队发车道
  for (let l = 0; l < 3; l++) {
    const lp = getLanePos(l, 0);
    const laneTrack = new T.Mesh(new T.BoxGeometry(5.1, 0.12, 2.45), laneRampMat);
    laneTrack.rotation.y = PI / 2;
    laneTrack.position.set(lp.x, -0.16, lp.z + 1.45);
    laneTrack.receiveShadow = true;
    stageGroup.add(laneTrack);

    // 车道两侧细金导轨
    for (const sgn of [-1, 1]) {
      const guide = new T.Mesh(new T.BoxGeometry(0.16, 0.18, 5.2), rimGoldMat);
      guide.position.set(lp.x + sgn * 1.32, -0.10, lp.z + 1.45);
      stageGroup.add(guide);
    }

    // 队首车底发光聚光圈（可射亮金光！）
    const spotMat = new T.MeshBasicMaterial({ color: 0xffe45c, transparent: true, opacity: 0.0 });
    const spot = new T.Mesh(new T.RingGeometry(1.14, 1.39, 40), spotMat);
    spot.rotation.x = -PI / 2;
    spot.position.set(lp.x, -0.06, lp.z);
    stageGroup.add(spot);
    laneSpotMats.push(spotMat);
  }

  // G) 24 颗暖金跑马追光灯珠
  const bulbGeo = new T.SphereGeometry(0.17, 8, 8);
  const perSide = 6;
  const pts = [];
  for (let i = 0; i < perSide; i++) { const f = -0.44 + (i + 0.5) / perSide * 0.88; pts.push([f * outerW, outerD / 2 - 0.12]); }
  for (let i = 0; i < perSide; i++) { const f = 0.44 - (i + 0.5) / perSide * 0.88; pts.push([outerW / 2 - 0.12, f * outerD]); }
  for (let i = 0; i < perSide; i++) { const f = 0.44 - (i + 0.5) / perSide * 0.88; pts.push([f * outerW, -outerD / 2 + 0.12]); }
  for (let i = 0; i < perSide; i++) { const f = -0.44 + (i + 0.5) / perSide * 0.88; pts.push([-outerW / 2 + 0.12, f * outerD]); }
  for (const [bx, bz] of pts) {
    const bm = new T.MeshStandardMaterial({ color: 0xfff5be, emissive: 0xffc633, emissiveIntensity: 0.7, roughness: 0.2 });
    const bulb = new T.Mesh(bulbGeo, bm);
    bulb.position.set(bx, 0.13, bz);
    stageGroup.add(bulb);
    beltBulbs.push(bulb);
  }
  buildStation();
}

function tileToWorld(gx, gy, cols = currentBoardCols, rows = currentBoardRows) {
  return { x: gx - (cols - 1) / 2, y: 0.44, z: gy - (rows - 1) / 2 };
}

function trackWorldPose(u, cols = currentBoardCols, rows = currentBoardRows) {
  const halfW = stageMetrics.halfW;
  const halfD = stageMetrics.halfD;
  const perim = 2 * (cols + rows);
  const d = ((u % 1) + 1) % 1 * perim;
  if (d < cols) { const f = d / cols; return { x: -halfW + f * (halfW * 2), z: halfD, rotY: 0 }; }
  if (d < cols + rows) { const f = (d - cols) / rows; return { x: halfW, z: halfD - f * (halfD * 2), rotY: PI / 2 }; }
  if (d < 2 * cols + rows) { const f = (d - cols - rows) / cols; return { x: halfW - f * (halfW * 2), z: -halfD, rotY: PI }; }
  const f = (d - 2 * cols - rows) / rows;
  return { x: -halfW, z: -halfD + f * (halfD * 2), rotY: -PI / 2 };
}

const tmpV = new T.Vector3();
function projectWorld(wx, wy, wz) {
  tmpV.set(wx, wy, wz).project(camera);
  return [(tmpV.x * 0.5 + 0.5) * W, (-tmpV.y * 0.5 + 0.5) * H];
}

// ===== 全屏一体 3D 视口自适应相机（把 14 小人 + 4 宫灯 + 主雕塑 + 5 泊位 + 3 条 3D 排队车道完整纳入黄金画幅！） =====
function resizeStage() {
  W = root.clientWidth || 400;
  H = root.clientHeight || 580;
  root.classList.toggle('compact',H/W<1.91);
  dpr = Math.min(2.25, Math.max(1.5, window.devicePixelRatio || 1));

  skyCv.width = Math.round(W * dpr);
  skyCv.height = Math.round(H * dpr);
  sb.setTransform(dpr, 0, 0, dpr, 0, 0);

  fxCv.width = Math.round(W * dpr);
  fxCv.height = Math.round(H * dpr);
  fc.setTransform(dpr, 0, 0, dpr, 0, 0);

  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  updateCamera(0, 0, false);
}

function updateCamera(shakeX = 0, shakeY = 0, isFinale = false) {
  camera.aspect = W / Math.max(1, H);
  camera.fov = BASE_FOV + camFovKick;
  const tanV = Math.tan(T.MathUtils.degToRad(BASE_FOV * 0.5));
  const tanH = tanV * camera.aspect;

  if (isFinale) {
    const fz = Math.max(26, 8.8 / Math.max(0.11, tanH));
    camera.position.set(shakeX, 3.6 + shakeY, fz);
    camera.lookAt(0, 2.1, 0);
  } else {
    // 总宽度含两侧 14 名欢呼 3D 小人 (~21.4)，总纵深含 5 泊位与 3 条 3D 排队车道 (~25.5)
    const totalW = stageMetrics.outerW + 4.2;
    const totalD = stageMetrics.outerD + 10.2;
    const distW = (totalW * 0.52) / Math.max(0.11, tanH) + 3.2;
    const distH = (totalD * 0.525) / Math.max(0.18, tanV) + 2.0;
    const dist = Math.max(distW, distH, 35) * (1+.075*sat((1.78-H/W)*3));

    const lookZ = 3.6 - .52 * sat((1.8-H/W)*3);
    camera.position.set(shakeX, dist * 0.706 + shakeY, lookZ + dist * 0.698);
    camera.lookAt(shakeX * 0.2, -0.35, lookZ);
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

// ===== 2D 天幕、烟花火箭、3D 倒车入库与合体动画、人群欢呼气泡、3D 车道投影标签 =====
const FIRE_COLS = ['#ffd238', '#ff3058', '#1be0ff', '#b25cff', '#24f09c', '#fff4b0'];
let bgShells = [];
let skyRockets = [];   // 打碎方块变成的真实升空烟花火箭！
let parkAnims = [];    // 跑完一圈倒车入库进 3D 泊位的平滑轨迹动画
let mergeAnims = [];   // 3 台同色 3D 花车旋转合体成黄金龙王！
let crowdPopups = [];  // 14 名 3D 派对小人头顶冒出的欢呼图标
let shockRings = [];
let laserBeams = [];
let hongbaoBits = [];
let quipBubbles = [];
let projectiles = [];
let shards = [];
let finaleCubes = [];
let finaleMode = false;
let finaleTime = 0;

function hash(i) { const a = Math.sin(i * 91.177 + 87.31) * 49563.21; return a - Math.floor(a); }
function sat(x) { return Math.max(0, Math.min(1, x)); }
function ease(t) { t = sat(t); return t * t * (3 - 2 * t); }

function spawnBgShell(x,y,r,when,col,shape=0,seed=1) {
  // Precompute directions only once for each shell.
  bgShells.push({x,y,r,when,col,shape,seed});
}

function spawnHongbaoRain(count = 14) {
  for (let i = 0; i < count && hongbaoBits.length<22; i++) {
    hongbaoBits.push({
      x: W * (0.1 + Math.random() * 0.8),
      y: H * (0.10 + Math.random() * 0.22),
      vx: (Math.random() - 0.5) * 90,
      vy: 60 + Math.random() * 110,
      rot: Math.random() * TAU,
      vrot: (Math.random() - 0.5) * 6,
      isCoin: i % 2 === 0,
      t: 0,
      life: 1.45 + Math.random() * 0.45
    });
  }
}

function triggerCrowdCheer(duration = 1.1, popCount = 3) {
  crowdCheerTimer = Math.max(crowdCheerTimer, duration);
  const icons = ['★', '赞!', '福', '发!'];
  for (let k = 0; k < popCount && partyPeople.length && crowdPopups.length < 8; k++) {
    const p = partyPeople[Math.floor(Math.random() * partyPeople.length)];
    const [px, py] = projectWorld(p.g.position.x, 1.55, p.g.position.z);
    crowdPopups.push({
      text: icons[Math.floor(Math.random() * icons.length)],
      x: Math.max(24, Math.min(W - 24, px)),
      y: py,
      t: 0,
      life: 0.9
    });
  }
}

// 建议 1 核心：打碎的方块化作真实升空烟花火箭冲向高空炸开同色烟花！
function spawnSkyRocketFromTile(tile, cols, rows) {
  const wp = tileToWorld(tile.x, tile.y, cols, rows);
  const [sx, sy] = projectWorld(wp.x, wp.y + 0.925, wp.z);
  const tx = W * (0.14 + Math.random() * 0.72);
  const ty = 76 + Math.random() * Math.max(38,skyline-82);
  const colCss = tile.star ? '#ffd438' : COLORS[tile.color].css;
  skyRockets.push({
    sx, sy, tx, ty, col: colCss,
    t: 0, dur: 0.44 + Math.random() * 0.16,
    big: tile.star,
    seed: tile.uid
  });
}

// 3D 倒车入库动画（从轨道出口带金色弧线尾迹平滑滑进 3 格余弹泊位，强化“一圈余弹入库”因果！）
function spawnParkAnim(cannon, slotIdx) {
  const startPose = trackWorldPose(0.99, currentBoardCols, currentBoardRows);
  const endPos = getBayPos(slotIdx);
  parkAnims.push({
    cannon, slotIdx,
    sx: startPose.x, sz: startPose.z, sRot: startPose.rotY,
    tx: endPos.x, tz: endPos.z,
    t: 0, dur: 0.52
  });
  const [px, py] = projectWorld(endPos.x, 1.35, endPos.z);
  shockRings.push({ x: px, y: py, r0: 8, r1: 48, lw: 5, col: '#ffd84d', t: 0, dur: 0.45 });
  quipBubbles.push({
    text: '一圈余弹入库 · 点再发!',
    x: Math.max(82, Math.min(W - 82, px)),
    y: py - 14,
    t: 0,
    life: 1.55
  });
}

// 3D 泊位 3 台同色旋转合体动画！
function spawnMergeAnim(slots, keepSlot, colorId) {
  const target = getBayPos(keepSlot);
  for (const sl of slots) {
    const start = getBayPos(sl);
    mergeAnims.push({
      colorId,
      sx: start.x, sz: start.z,
      tx: target.x, tz: target.z,
      t: 0, dur: 0.42
    });
  }
}

function drawSkyLantern(x, y, s0, alpha) {
  sb.save();
  sb.translate(x, y);
  sb.globalAlpha = alpha;
  const g = sb.createRadialGradient(0, 0, 1, 0, 0, s0 * 2.4);
  g.addColorStop(0, 'rgba(255, 226, 120, 0.72)');
  g.addColorStop(1, 'rgba(255, 130, 50, 0)');
  sb.fillStyle = g;
  sb.fillRect(-s0 * 2.4, -s0 * 2.4, s0 * 4.8, s0 * 4.8);
  sb.fillStyle = '#ff6b35';
  sb.beginPath();
  sb.moveTo(-s0 * 0.55, s0 * 0.65);
  sb.lineTo(-s0 * 0.78, -s0 * 0.45);
  sb.quadraticCurveTo(0, -s0 * 0.95, s0 * 0.78, -s0 * 0.45);
  sb.lineTo(s0 * 0.55, s0 * 0.65);
  sb.closePath();
  sb.fill();
  sb.fillStyle = '#fff3ad';
  sb.beginPath(); sb.arc(0, s0 * 0.25, s0 * 0.34, 0, TAU); sb.fill();
  sb.restore();
}

// 天幕、礼花与终幕编排见 carnival.js 及 midnight.js。

const dummy = new T.Object3D();
const colorCache = new Map();
function getTColor(hex) {
  let c0 = colorCache.get(hex);
  if (!c0) { c0 = new T.Color(hex); colorCache.set(hex, c0); }
  return c0;
}

// 供点击交互与悬浮标签共用的精确 3D 锚点投影表
let interactiveAnchors = [];

function styleFloat(pool, colorId, wild, t, seed, recoil = 0, dimmed = false) {
  animateFloat(pool, wild || colorId===WILD_COLOR, t, seed, dimmed);
  if (wild || colorId === WILD_COLOR) {
    pool.bodyMat.color.setHex(0xffa312);
    pool.bodyMat.emissive.setHex(0x9e4211);pool.bodyMat.emissiveIntensity=.48;
    pool.trimMat.emissiveIntensity = 0.72;
  } else {
    const col = new T.Color(COLORS[colorId].hex);
    if (dimmed) col.multiplyScalar(0.55);
    pool.bodyMat.color.copy(col);
    pool.bodyMat.emissive.copy(col);pool.bodyMat.emissiveIntensity=dimmed?.025:.23;
    pool.trimMat.emissiveIntensity = dimmed ? 0.09 : 0.38;
  }
  if (pool.ingot) {
    pool.ingot.rotation.y = t * (wild ? 4.5 : 1.8) + seed;
    pool.ingot.scale.setScalar(wild ? 1.38 : 1.0);
  }
  pool.turret.position.z = 0.05 + recoil * 0.24;
  pool.turret.scale.set(1 + recoil * 0.14, 1 + recoil * 0.10, 1 - recoil * 0.22);
  pool.flashMat.opacity = recoil > 0.22 ? recoil * 0.95 : 0;
  pool.flash.scale.setScalar(0.65 + recoil * 0.85);
}

function renderScene(state, t, expInfo, showHandGuide) {
  fc.clearRect(0, 0, W, H);
  if (!finaleMode) updateCamera(0,0,false);
  drawSky(finaleMode ? finaleTime : t, state);

  blockMesh.count = 0;
  goldMesh.count = 0;
  orbMesh.count = 0;
  shardMesh.count = 0;
  interactiveAnchors = [];

  if (finaleMode) {
    renderGala(finaleTime);
    return;
  }
  updateStation(state,t,expInfo);

  stageGroup.visible = true;
  floatGroup.visible = true;

  // 流金传送带 + 3D 车道箭头向前滚动
  beltTex.offset.x = -(t * 1.48) % 1;
  beltTexV.offset.x = -(t * 1.48) % 1;
  laneRampTex.offset.x = -(t * 1.15) % 1;

  // 发光 2027 舞池随剥壳进度越来越闪耀！
  const progress = (state.totalTiles - state.remainingTiles) / Math.max(1, state.totalTiles);
  partyFloorMat.emissiveIntensity = 0.12 + progress * 0.48 + Math.sin(t * 4) * 0.08;

  // 跑马灯珠 & 四角摇曳宫灯
  const activeBulb = Math.floor(t * 7.5) % Math.max(1, beltBulbs.length);
  for (let i = 0; i < beltBulbs.length; i++) {
    const lit = i === activeBulb || (i + 12) % beltBulbs.length === activeBulb || state.feverReady;
    beltBulbs[i].material.emissiveIntensity = lit ? 1.55 : 0.38;
    beltBulbs[i].scale.setScalar(lit ? 1.24 : 0.9);
  }
  cornerLanterns.forEach((l, idx) => {
    l.hang.rotation.z = Math.sin(t * 2.2 + idx * 1.5) * 0.14;
    l.hang.rotation.x = Math.cos(t * 1.8 + idx) * 0.08;
    l.bodyMat.emissiveIntensity = crowdCheerTimer > 0 ? 1.15 : 0.58 + Math.sin(t * 4 + idx) * 0.15;
  });

  // 14 名活体 3D 跨年派对小人实时跳舞/欢呼动画！
  const cheering = crowdCheerTimer > 0;
  for (const p of partyPeople) {
    const spd = cheering ? 11 : 3.8;
    const jump = cheering ? Math.abs(Math.sin(t * spd + p.phase)) * 0.72 : Math.abs(Math.sin(t * spd + p.phase)) * 0.12;
    p.g.position.y = p.baseY + jump;
    p.headGroup.rotation.x = cheering ? -0.35 : Math.sin(t * 2.5 + p.phase) * 0.08;
    const wave = Math.sin(t * (cheering ? 14 : 4.6) + p.phase);
    p.armL.rotation.z = (cheering ? 0.55 : 0.25) + wave * (cheering ? 0.48 : 0.22);
    p.armR.rotation.z = -(cheering ? 0.55 : 0.25) - wave * (cheering ? 0.48 : 0.22);
  }

  // 3D 烦恼铭牌（在雕塑未拆到 45% 前贴在正中央并微微浮跃）
  if (!state.plaqueBroken && state.state === 'play') {
    worryPlaqueMesh.visible = true;
    const slam = Math.min(1, plaqueSlamT);
    const bounce = slam < 1 ? (1 - slam) * 4.5 : Math.sin(t * 3.2) * 0.07;
    const sc = slam < 1 ? (0.7 + slam * 0.3) : 1.0;
    worryPlaqueMesh.position.set(0, 1.6 + bounce, 0);
    worryPlaqueMesh.rotation.set(0, Math.sin(t * 1.4) * 0.05, 0);
    worryPlaqueMesh.scale.setScalar(sc);
  } else {
    worryPlaqueMesh.visible = false;
  }

  const sx = Math.sin(t * 92) * camShake * 0.04;
  const sy = Math.cos(t * 78) * camShake * 0.03;
  updateCamera(sx, sy, false);

  // ===== 1) 渲染中央 3D 像素雕塑 + 同色共鸣高亮 =====
  const exposedSet = expInfo && expInfo.tiles;
  const resonanceTiles = [];
  for (const tile of state.tiles) {
    if (!tile.alive) continue;
    const wp = tileToWorld(tile.x, tile.y, state.cols, state.rows);
    const isExposed = exposedSet && exposedSet.has(tile);
    const isResonant = isExposed && highlightColor >= 0 && (highlightColor === WILD_COLOR || tile.star || tile.color === highlightColor);
    if (isResonant) resonanceTiles.push({ tile, wp });

    const lift = isResonant ? (0.22 + Math.sin(t * 10 + tile.uid * 0.4) * 0.09) : 0;
    const bounce = tile.targeted ? 1.08 : isResonant ? 1.035 : 1.0;
    const bob = tile.star ? Math.sin(t * 5 + tile.uid) * 0.09 : 0;
    dummy.position.set(wp.x, wp.y + .21 + bob + lift, wp.z);
    dummy.rotation.set(0, tile.star ? t * 1.9 : 0, 0);
    dummy.scale.set(bounce, 1.50 * (tile.targeted ? .76 : bounce), bounce);
    dummy.updateMatrix();

    if (tile.star) {
      if (goldMesh.count < goldMesh.instanceMatrix.count) {
        goldMesh.setMatrixAt(goldMesh.count, dummy.matrix);
        goldMesh.setColorAt(goldMesh.count++, getTColor(0xffd236));
      }
    } else {
      const colHex = tile.targeted ? COLORS[tile.color].light : COLORS[tile.color].hex;
      if (blockMesh.count < blockMesh.instanceMatrix.count) {
        blockMesh.setMatrixAt(blockMesh.count, dummy.matrix);
        blockMesh.setColorAt(blockMesh.count++, getTColor(colHex));
      }
    }
  }

  // ===== 2) 渲染轨道奔跑中的 3D 花车（带从 3D 排队车道/泊位丝滑漂移入轨动画！） =====
  for (let i = 0; i < beltPool.length; i++) {
    const pool = beltPool[i];
    const c = state.belt[i];
    if (!c) { pool.g.visible = false; continue; }
    pool.g.visible = true;
    const pose = trackWorldPose(c.u, state.cols, state.rows);
    let px = pose.x, pz = pose.z, py = 0, ry = pose.rotY;

    if (c.enterT !== undefined && c.enterT < 1 && c.enterFrom) {
      const ep = ease(c.enterT);
      const fromPos = c.enterFrom.kind === 'lane'
        ? getLanePos(c.enterFrom.idx, 0)
        : c.enterFrom.kind === 'dock'
          ? getBayPos(c.enterFrom.idx)
          : { x: 6.5, z: stageMetrics.bayZ };
      px = fromPos.x + (pose.x - fromPos.x) * ep;
      pz = fromPos.z + (pose.z - fromPos.z) * ep;
      py = Math.sin(ep * PI) * 0.85;
      ry = pose.rotY + (1 - ep) * 0.5;
    }

    pool.g.position.set(px, py, pz);
    pool.g.rotation.set(c.enterT<1?.42*Math.sin(c.enterT*PI):0, ry-PI/2,0);
    pool.g.userData.moving=true;
    pool.g.scale.setScalar(1.0);
    styleFloat(pool, c.color, c.wild, t, i, c.recoil || 0, false);
  }

  // ===== 3) 渲染 3 个大号 3D 余弹停靠泊位里的招财发财车 =====
  const dockCount = state.dock.filter(Boolean).length;
  for (let i = 0; i < 3; i++) {
    const pool = dockPool[i];
    const c = state.dock[i];
    const bp = getBayPos(i);
    const isParkingHere = parkAnims.some(a => a.slotIdx === i);

    // 泊位底座灯色（2/3 即将满位闪红警示，可射亮暖金！）
    const hot = c && (c.wild || (expInfo && (expInfo.colors.has(c.color) || expInfo.hasStar)));
    bayPadMats[i].color.setHex(dockCount >= 2 ? 0xff9eb0 : hot ? 0xffe8a6 : 0xffffff);
    bayPadMats[i].emissive.setHex(dockCount >= 2 ? 0x9c122c : hot ? 0x854e08 : 0x2c0e32);
    bayPadMats[i].emissiveIntensity = dockCount >= 2 ? 0.65 + Math.sin(t * 9) * 0.25 : hot ? 0.68 + Math.sin(t * 7 + i) * 0.2 : 0.36;

    if (!c || isParkingHere) { pool.g.visible = false; continue; }
    pool.g.visible = true;
    const bob = parkingBounce(pool,c,t) + (hot ? Math.abs(Math.sin(t * 5.2 + i)) * 0.14 : 0);
    pool.g.position.set(bp.x, bob, bp.z);
    pool.g.rotation.y = hot ? Math.sin(t * 4 + i) * 0.14 : 0;
    pool.g.scale.setScalar(1.04);
    styleFloat(pool, c.color, c.wild, t, i + 10, 0, !hot);

    const [sx2, sy2] = projectWorld(bp.x, 0.2, bp.z + 0.62);
    interactiveAnchors.push({ kind: 'dock', idx: i, x: sx2, y: sy2, color: c.color, ammo: c.ammo, wild: c.wild, hot });
  }

  // ===== 4) 渲染 3 条 3D 发光排队车道里的真实 3D 花车队列（每条展示前 3 辆真实 3D 排排站！） =====
  let guidedPlaced = false;
  let guidedColor = -1;
  for (let l = 0; l < 3; l++) {
    const lane = state.lanes[l];
    const head = lane[0];
    const headHot = head && (head.wild || (expInfo && (expInfo.colors.has(head.color) || expInfo.hasStar)));
    laneSpotMats[l].opacity = headHot ? (0.55 + Math.sin(t * 7 + l) * 0.28) : 0;

    for (let d = 0; d < 3; d++) {
      const pool = lanePools[l][d];
      const c = lane[d];
      if (!c) { pool.g.visible = false; continue; }
      pool.g.visible = true;
      const lp = getLanePos(l, d);
      const isHead = d === 0;
      const bob = isHead && headHot ? Math.abs(Math.sin(t * 5.5 + l)) * 0.28 : 0;
      pool.g.position.set(lp.x, bob, lp.z);
      pool.g.rotation.y = isHead && headHot ? Math.sin(t * 4.5 + l) * 0.18 : 0;
      pool.g.scale.setScalar(isHead ? 1.44 : d === 1 ? 0.82 : 0.65);
      styleFloat(pool, c.color, c.wild, t, l * 3 + d + 20, 0, !isHead || !headHot);

      if (isHead) {
        const [sx2, sy2] = projectWorld(lp.x, 0.2, lp.z + 0.45);
        let isGuided = false;
        if (showHandGuide && headHot && !guidedPlaced) {
          guidedPlaced = true;
          isGuided = true;
          guidedColor = c.color;
        }
        interactiveAnchors.push({
          kind: 'lane', idx: l, x: sx2, y: sy2,
          color: c.color, ammo: c.ammo, wild: c.wild, hot: headHot,
          isGuided, queueLeft: lane.length - 1
        });
      }
    }
  }
  if (showHandGuide && guidedColor >= 0 && highlightColor < 0) highlightColor = guidedColor;

  // ===== 5) 渲染 3D 倒车入库与 3 连旋转合体过渡车 =====
  let animIdx = 0;
  for (const a of parkAnims) {
    if (animIdx >= animFloatPool.length) break;
    const pool = animFloatPool[animIdx++];
    pool.g.visible = true;
    const p = ease(a.t / a.dur);
    pool.g.position.set(a.sx + (a.tx - a.sx) * p, Math.sin(p * PI) * 0.65, a.sz + (a.tz - a.sz) * p);
    pool.g.rotation.set(-.35*Math.sin(p*PI), (a.sRot-PI/2) * (1 - p),0);
    pool.g.scale.setScalar(0.95);
    styleFloat(pool, a.cannon.color, a.cannon.wild, t, animIdx, 0, false);
  }
  for (const m of mergeAnims) {
    if (animIdx >= animFloatPool.length) break;
    const pool = animFloatPool[animIdx++];
    pool.g.visible = true;
    const p = ease(m.t / m.dur);
    pool.g.position.set(m.sx + (m.tx - m.sx) * p, Math.sin(p * PI) * 1.8, m.sz + (m.tz - m.sz) * p);
    pool.g.rotation.set(0,p*TAU*2,0);
    pool.g.scale.setScalar(1.0 + Math.sin(p * PI) * 0.35);
    styleFloat(pool, m.colorId, p > 0.65, t, animIdx, 0, false);
  }
  while (animIdx < animFloatPool.length) animFloatPool[animIdx++].g.visible = false;

  // ===== 6) 渲染 3D 飞行炮弹 & 3D 碎片 =====
  for (const p of projectiles) {
    const f = sat(p.t / p.dur);
    dummy.position.set(p.sx + (p.tx - p.sx) * f, p.sy + (p.ty - p.sy) * f + Math.sin(f * PI) * 1.25, p.sz + (p.tz - p.sz) * f);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(p.isWild ? 1.32 : 1.05);
    dummy.updateMatrix();
    if (orbMesh.count < orbMesh.instanceMatrix.count) {
      orbMesh.setMatrixAt(orbMesh.count, dummy.matrix);
      orbMesh.setColorAt(orbMesh.count++, getTColor(p.colorHex));
    }
  }
  for (const sh of shards) {
    const scale = sh.size * Math.max(0.05, 1 - sh.t / sh.life);
    dummy.position.set(sh.x, sh.y, sh.z);
    dummy.rotation.set(sh.rx, sh.ry, sh.rx * 0.6);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    if (shardMesh.count < shardMesh.instanceMatrix.count) {
      shardMesh.setMatrixAt(shardMesh.count, dummy.matrix);
      shardMesh.setColorAt(shardMesh.count++, getTColor(sh.col));
    }
  }

  for (const m of [blockMesh, goldMesh, orbMesh, shardMesh]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  renderer.render(scene, camera);

  // ===== 2D 精绘叠加层（同色共鸣环 + 升空烟花拖尾 + 激光线 + 3D 车牌标签 + 小人欢呼气泡） =====

  // A) 同色共鸣亮白金光环
  if (resonanceTiles.length) {
    const pulse = 0.55 + 0.40 * Math.sin(t * 10);
    fc.save();
    fc.strokeStyle = '#fff9c4';
    fc.lineWidth = 2.0;
    fc.globalAlpha = pulse;
    for (const { wp } of resonanceTiles) {
      const [px, py] = projectWorld(wp.x, wp.y + 1.105, wp.z);
      fc.beginPath(); fc.arc(px, py, 7.6, 0, TAU); fc.stroke();
    }
    fc.restore();
  }

  // B) 升空烟花火箭拖尾（方块变烟花冲向高空！）
  for (const rk of skyRockets) {
    const p = sat(rk.t / rk.dur);
    const curX = rk.sx + (rk.tx - rk.sx) * p;
    const curY = rk.sy + (rk.ty - rk.sy) * p - Math.sin(p * PI) * 28;
    const prevP = Math.max(0, p - 0.16);
    const tailX = rk.sx + (rk.tx - rk.sx) * prevP;
    const tailY = rk.sy + (rk.ty - rk.sy) * prevP - Math.sin(prevP * PI) * 28;
    fc.save();
    fc.lineCap = 'round';
    fc.strokeStyle = rk.col;
    fc.lineWidth = rk.big ? 5 : 3.2;
    fc.beginPath(); fc.moveTo(tailX, tailY); fc.lineTo(curX, curY); fc.stroke();
    fc.fillStyle = '#fffce0';
    fc.beginPath(); fc.arc(curX, curY, rk.big ? 4 : 2.6, 0, TAU); fc.fill();
    fc.restore();
  }

  // C) 激光瞄准线
  for (const lb of laserBeams) {
    const p = lb.t / lb.dur;
    if (p < 0 || p > 1) continue;
    fc.save();
    fc.globalAlpha = (1 - p) * 0.85;
    fc.lineCap = 'round';
    fc.strokeStyle = lb.col;
    fc.lineWidth = 4.6 * (1 - p * 0.6);
    fc.beginPath(); fc.moveTo(lb.x1, lb.y1); fc.lineTo(lb.x2, lb.y2); fc.stroke();
    fc.strokeStyle = '#fffce0';
    fc.lineWidth = 1.8 * (1 - p * 0.6);
    fc.beginPath(); fc.moveTo(lb.x1, lb.y1); fc.lineTo(lb.x2, lb.y2); fc.stroke();
    fc.restore();
  }

  // D) 黄金福袋金星 & 福脸（3D 烦恼铭牌未轰碎前，跳过被铭牌正压住区域的 2D 图标避免穿模）
  for (const tile of state.tiles) {
    if (!tile.alive || (!tile.star && !tile.face)) continue;
    const wp = tileToWorld(tile.x, tile.y, state.cols, state.rows);
    if (!state.plaqueBroken && Math.abs(wp.x) < 3.6 && Math.abs(wp.z) < 1.45) continue;
    const [px, py] = projectWorld(wp.x, wp.y + 0.975, wp.z);
    if (tile.star) drawStar2D(px, py, 6.8 + Math.sin(t * 6) * 0.7, '#fff7ad', '#963b04', 1.8);
    else if (tile.face) {
      fc.save(); fc.translate(px, py);
      fc.fillStyle = '#fff5dc'; fc.strokeStyle = '#1b244c'; fc.lineWidth = 1.2;
      fc.beginPath(); fc.arc(0, 0, 5.0, 0, TAU); fc.fill(); fc.stroke();
      fc.fillStyle = '#1d1c36';
      fc.beginPath(); fc.arc(-1.8, -0.6, 0.95, 0, TAU); fc.arc(1.8, -0.6, 0.95, 0, TAU); fc.fill();
      fc.fillStyle = '#e0244e';
      fc.beginPath(); fc.arc(0, 2.0, 1.15, 0, TAU); fc.fill();
      fc.restore();
    }
  }

  // E) 轨道奔跑花车头顶弹药牌
  drawHongbaoOverlay();
  drawMovingCars(state,t);

  // F) 3 格余弹泊位状态条 + 泊位与车道清晰投影车牌
  const [signX, signY] = projectWorld(0, 0.25, stageMetrics.bayZ - 1.38);
  const dangerDock = dockCount >= 2;
  fc.save();
  fc.translate(signX, signY);
  const stTxt = dangerDock ? '快满了 · 再发车！' : '↶ 回库  ' + dockCount + '/3';
  fc.font = '900 10.5px "Microsoft YaHei", sans-serif';
  const sw0 = Math.min(W - 36, fc.measureText(stTxt).width + 20);
  fc.fillStyle = dangerDock ? 'rgba(186, 18, 48, 0.92)' : 'rgba(48, 12, 46, 0.86)';
  fc.strokeStyle = dangerDock ? '#ffe066' : 'rgba(255, 212, 92, 0.72)';
  fc.lineWidth = 1.6;
  fc.beginPath(); fc.roundRect(-sw0 / 2, -10, sw0, 20, 10); fc.fill(); fc.stroke();
  drawLabel(stTxt, 0, 0.5, 10.5, dangerDock ? '#fff9c4' : '#ffe896');
  fc.restore();

  // 倒车入库金色轨迹弧线（清晰看见车从传送带出口滑进余弹泊位！）
  for (const a of parkAnims) {
    const p = ease(a.t / a.dur);
    const [x1, y1] = projectWorld(a.sx, 0.55, a.sz);
    const [x2, y2] = projectWorld(a.sx + (a.tx - a.sx) * p, 0.55 + Math.sin(p * PI) * 0.7, a.sz + (a.tz - a.sz) * p);
    fc.save();
    fc.strokeStyle = '#ffda4c';
    fc.lineWidth = 4;
    fc.setLineDash([6, 5]);
    fc.beginPath(); fc.moveTo(x1, y1); fc.lineTo(x2, y2); fc.stroke();
    fc.restore();
  }

  for (const a of interactiveAnchors) drawTicket(a,t);


    // G) 14 名 3D 小人欢呼气泡 + 冲击环 + 红包雨 + 吐槽气泡
  for (const cp of crowdPopups) {
    const p = cp.t / cp.life;
    if (p < 0 || p > 1) continue;
    fc.save();
    fc.globalAlpha = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.5) / 0.5);
    drawLabel(cp.text, cp.x, cp.y - p * 34, 13, '#ffe866', 3, '#520c26');
    fc.restore();
  }

  for (const r of shockRings) {
    const p = r.t / r.dur;
    if (p < 0 || p > 1) continue;
    const rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - p, 2.2));
    fc.save();
    fc.globalAlpha = (1 - p) * 0.72;
    fc.strokeStyle = r.col;
    fc.lineWidth = Math.max(1.5, r.lw * (1 - p * 0.7));
    fc.beginPath(); fc.arc(r.x, r.y, rad, 0, TAU); fc.stroke();
    fc.restore();
  }

  for (const q of quipBubbles) {
    const p = q.t / q.life;
    if (p < 0 || p > 1) continue;
    const a = p < 0.16 ? p / 0.16 : Math.max(0, 1 - (p - 0.58) / 0.42);
    fc.save();
    fc.globalAlpha = a;
    fc.translate(q.x, q.y - p * 34);
    fc.font = '900 12px "Microsoft YaHei", sans-serif';
    const tw = fc.measureText(q.text).width + 16;
    fc.fillStyle = '#fffef0'; fc.strokeStyle = '#9e1430'; fc.lineWidth = 2.2;
    fc.beginPath(); fc.roundRect(-tw / 2, -12, tw, 23, 10); fc.fill(); fc.stroke();
    drawLabel(q.text, 0, -0.5, 11.5, '#cf173c');
    fc.restore();
  }
  drawBrokenWish(t);
}

function drawAmmoBadge(x, y, ammo, colorId, wild, glowRing = false) {
  fc.save();
  fc.translate(x, y);
  fc.fillStyle = wild ? '#ffd230' : (COLORS[colorId] ? COLORS[colorId].css : '#fc2f52');
  fc.strokeStyle = glowRing ? '#fff69e' : '#fff8dc';
  fc.lineWidth = glowRing ? 2.6 : 2.0;
  fc.beginPath(); fc.roundRect(-14, -10, 28, 20, 8); fc.fill(); fc.stroke();
  drawLabel(String(ammo), 0, 0.5, 12, wild ? '#4f1804' : '#fffef5', 2.2, '#1c0c2e');
  fc.restore();
}

function drawHongbaoOverlay() {
  for (const h of hongbaoBits) {
    const p = h.t / h.life;
    if (p < 0 || p > 1) continue;
    fc.save();
    fc.globalAlpha = p < 0.7 ? 0.95 : (1 - p) / 0.3;
    if(h.y>skyline-6){
      const b=sat((h.y-skyline+6)/85);
      fc.globalAlpha*=1-b*.36;
      fc.translate(h.x + ((h.x<W*.5?W*.06:W*.94)-h.x)*.96*b,h.y);
    }else fc.translate(h.x,h.y);
    fc.scale(.76,.76);
    fc.rotate(h.rot);
    if (h.isCoin) {
      fc.fillStyle = '#ffd238'; fc.strokeStyle = '#9e4c06'; fc.lineWidth = 1.6;
      fc.beginPath(); fc.arc(0, 0, 6.5, 0, TAU); fc.fill(); fc.stroke();
      fc.fillStyle = '#fff6b8'; fc.fillRect(-2.2, -2.2, 4.4, 4.4);
    } else {
      fc.fillStyle = '#f5223e'; fc.strokeStyle = '#ffd245'; fc.lineWidth = 1.6;
      fc.beginPath(); fc.roundRect(-6.5, -8.5, 13, 17, 2.5); fc.fill(); fc.stroke();
      fc.fillStyle = '#ffd84d'; fc.beginPath(); fc.arc(0, -1, 2.6, 0, TAU); fc.fill();
    }
    fc.restore();
  }
}

function drawLabel(str, x, y, px, fill = '#fffdf0', sw = 0, stroke = '#162353') {
  fc.font = '900 ' + px + 'px "Arial Black", "Microsoft YaHei", sans-serif';
  fc.textAlign = 'center';
  fc.textBaseline = 'middle';
  fc.lineJoin = 'round';
  fc.fillStyle = fill;
  if (sw) { fc.strokeStyle = stroke; fc.lineWidth = sw; fc.strokeText(str, x, y); }
  fc.fillText(str, x, y);
}

function drawStar2D(x, y, r, fill, stroke, sw = 2) {
  fc.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = PI * i / 5 - PI / 2;
    const f = i % 2 ? r * 0.5 : r;
    fc.lineTo(x + Math.cos(a) * f, y + Math.sin(a) * f);
  }
  fc.closePath();
  fc.fillStyle = fill; fc.strokeStyle = stroke; fc.lineWidth = sw; fc.lineJoin = 'round';
  fc.stroke(); fc.fill();
}

let rocketTicker = 0;
function spawnTileExplosion(tile, cols, rows, isBig = false) {
  const wp = tileToWorld(tile.x, tile.y, cols, rows);
  const col = tile.star ? 0xffd236 : COLORS[tile.color].hex;
  const count = isBig ? 12 : 7;
  glints.push({x:wp.x,y:wp.y+.74,z:wp.z,col:tile.star?'#ffe773':COLORS[tile.color].css,when:timer});
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const sp = (isBig ? 5.2 : 2.8) + Math.random() * 4.5;
    shards.push({
      x: wp.x, y: wp.y + 0.725, z: wp.z,
      vx: Math.cos(a) * sp, vy: (isBig ? 7.8 : 4.6) + Math.random() * 4.2, vz: Math.sin(a) * sp,
      rx: Math.random() * 6, ry: Math.random() * 6, spin: 8 + Math.random() * 10,
      size: 0.52 + Math.random() * 0.86, col:i%4===0?0xffce30:col, t: 0, life: 0.62 + Math.random() * 0.24
    });
  }
  // 每隔 2 块（以及全部黄金福袋）化作真实同色烟花火箭冲向高空炸开！
  rocketTicker++;
  if ((tile.star || rocketTicker % 2 === 0) && skyRockets.length < 7) {
    spawnSkyRocketFromTile(tile, cols, rows);
  }
  const [px, py] = projectWorld(wp.x, wp.y + 0.825, wp.z);
  if (tile.star) {
    shockRings.push({ x: px, y: py, r0: 10, r1: 76, lw: 7, col: '#ffe259', t: 0, dur: 0.40 });
    spawnHongbaoRain(10);
    triggerCrowdCheer(1.6, 5);
  }
  if (tile.face && quipBubbles.length < 2) {
    quipBubbles.push({
      text: tile.quip,
      x: Math.max(54, Math.min(W - 54, px)),
      y: Math.max(100, py - 10),
      t: 0, life: 1.05
    });
  }
}

function spawnPlaqueShatter() {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * TAU, sp = 4 + Math.random() * 7;
    shards.push({
      x: (Math.random() - 0.5) * 4, y: 1.3, z: (Math.random() - 0.5) * 1.5,
      vx: Math.cos(a) * sp, vy: 8 + Math.random() * 5, vz: Math.sin(a) * sp,
      rx: Math.random() * 6, ry: Math.random() * 6, spin: 12,
      size: 0.95, col: i % 2 ? 0xffd238 : 0xfc2f52, t: 0, life: 0.95
    });
  }
  const [px, py] = projectWorld(0, 1.3, 0);
  shockRings.push({ x: px, y: py, r0: 16, r1: 110, lw: 9, col: '#ffe45c', t: 0, dur: 0.48 });
  spawnHongbaoRain(18);
  triggerCrowdCheer(2.2, 7);
}

function spawnFireProjectile(cannon, target, cols, rows) {
  const pose = trackWorldPose(cannon.u, cols, rows);
  const wp = tileToWorld(target.x, target.y, cols, rows);
  const colHex = cannon.wild ? 0xffe454 : COLORS[cannon.color].hex;
  const colCss = cannon.wild ? '#ffe454' : COLORS[cannon.color].css;

  projectiles.push({
    sx: pose.x, sy: 0.95, sz: pose.z,
    tx: wp.x, ty: wp.y + 0.725, tz: wp.z,
    t: 0, dur: 0.095, colorHex: colHex, target, isWild: cannon.wild
  });

  const [x1, y1] = projectWorld(pose.x, 1.0, pose.z);
  const [x2, y2] = projectWorld(wp.x, wp.y + 0.875, wp.z);
  laserBeams.push({ x1, y1, x2, y2, col: colCss, t: 0, dur: 0.14 });
}

// 精准 3D 锚点拾取（点击/悬停真 3D 排队花车或 3D 停靠泊位）
function pickInteractiveAnchor(clientX, clientY) {
  const rect = root.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  let best = null, bestDist = 1e9;
  for (const a of interactiveAnchors) {
    const rx = a.kind === 'lane' ? Math.max(48, W * 0.14) : Math.max(42, W * 0.125);
    const ry = a.kind === 'lane' ? 56 : 36;
    const cy = a.kind === 'lane' ? (a.y + 10) : (a.y - 2);
    const dx = (mx - a.x) / rx;
    const dy = (my - cy) / ry;
    const d2 = dx * dx + dy * dy;
    if (d2 <= 1.25 && d2 < bestDist) {
      bestDist = d2;
      best = a;
    }
  }
  return best;
}

