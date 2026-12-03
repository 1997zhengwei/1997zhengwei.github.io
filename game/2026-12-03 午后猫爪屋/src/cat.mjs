// 小橘猫：程序化 3D 模型 + 姿势插值（站 / 走 / 坐 / 趴 / 睡 / 舔毛 / 被摸 / 拍玩具 / 伸懒腰）
import { T, group, add, geo, mat, canvasTex, damp, clamp, lerp } from './kit.mjs?v=2.2.0';

const ORANGE = '#f39a4a', ORANGE_D = '#d9772f', CREAM = '#fff1d8', PINK = '#f7a6ad', EYE = '#3a2629';
// 项圈：每升一级换一条，颜色 + 花纹 + 吊坠都不一样
export const COLLARS = [
  { color: '#e8505f', dot: '#ffd6da', charm: 'bell', name: '红色小铃铛', icon: '🔔' },
  { color: '#3f9be0', dot: '#d7efff', charm: 'fish', name: '蓝色小鱼牌', icon: '🐟' },
  { color: '#4fb874', dot: '#e3ffe9', charm: 'clover', name: '绿色四叶草', icon: '🍀' },
  { color: '#8e63d8', dot: '#efe4ff', charm: 'star', name: '紫色小星星', icon: '⭐' },
  { color: '#f2a91f', dot: '#fff3c8', charm: 'heart', name: '金色爱心', icon: '💛' },
  { color: '#f46fa8', dot: '#ffe0ee', charm: 'bow', name: '粉色蝴蝶结', icon: '🎀' },
];
const collarTex = c => geo('collarTex' + c.color, () => canvasTex(256, 32, (g, w, h) => {
  g.fillStyle = c.color; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, 3, w, 2); g.fillRect(0, h - 5, w, 2);   // 两道缝线
  g.fillStyle = c.dot; for (let x = 8; x < w; x += 16) { g.beginPath(); g.arc(x, h / 2, 4, 0, 7); g.fill(); }
}, { repeat: [3, 1] }));
const starShape = () => { const sh = new T.Shape(); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .028 : .062; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } return sh; };
const heartShape = () => { const sh = new T.Shape(), k = .06; sh.moveTo(0, -k); sh.bezierCurveTo(-k * .4, -k * .55, -k * 1.15, -k * .1, -k * .95, k * .45); sh.bezierCurveTo(-k * .8, k * .95, -k * .15, k * .95, 0, k * .45); sh.bezierCurveTo(k * .15, k * .95, k * .8, k * .95, k * .95, k * .45); sh.bezierCurveTo(k * 1.15, -k * .1, k * .4, -k * .55, 0, -k); return sh; };
const plate = shape => new T.ExtrudeGeometry(shape, { depth: .018, bevelEnabled: true, bevelThickness: .008, bevelSize: .007, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -.009);

const furBump = () => geo('furBump', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const x = Math.random() * w, y = Math.random() * h, l = 4 + Math.random() * 7; g.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.3)'; g.lineWidth = .8 + Math.random() * .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 2, y + l); g.stroke(); }
}, { repeat: [7, 4], srgb: false }));
function furMat(map, color = '#ffffff') {
  const m = new T.MeshPhysicalMaterial({ map, color, roughness: .8, sheen: 1, sheenColor: new T.Color('#ffe0b0'), sheenRoughness: .5, bumpMap: furBump(), bumpScale: .9 });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { vec3 vd = normalize(vViewPosition); float rim = pow(1.0 - clamp(abs(dot(normalize(vNormal), vd)), 0., 1.), 2.4); gl_FragColor.rgb += vec3(1.0, .86, .62) * rim * .3; }`);
  };
  m.customProgramCacheKey = () => 'catFur';
  return m;
}
const eyeTex = () => geo('catEyeTex', () => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#231417'; g.fillRect(0, 0, w, h);
  const cx = w * .25, cy = h * .5, r = 27;
  const ir = g.createRadialGradient(cx, cy + 4, 2, cx, cy, r); ir.addColorStop(0, '#1a0e10'); ir.addColorStop(.42, '#1a0e10'); ir.addColorStop(.5, '#6a3a1e'); ir.addColorStop(.85, '#c27f35'); ir.addColorStop(1, '#5a3020');
  g.fillStyle = ir; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,210,140,.35)'; g.lineWidth = 1; for (let a = 0; a < 6.28; a += .35) { g.beginPath(); g.moveTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13); g.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); g.stroke(); }
  g.strokeStyle = '#140a0c'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 1, 0, 7); g.stroke();
}));
const tailTex = () => geo('catTailTex', () => canvasTex(256, 32, (g, w, h) => {
  g.fillStyle = ORANGE; g.fillRect(0, 0, w, h);
  g.fillStyle = ORANGE_D; for (let i = 0; i < 5; i++) { g.globalAlpha = .8; g.fillRect(30 + i * 44, 0, 14 + i * 2, h); }
  g.globalAlpha = 1; g.fillStyle = '#c8682a'; g.fillRect(w - 18, 0, 18, h);
}));
const bodyTex = () => geo('catBodyTex', () => canvasTex(512, 256, (g, w, h) => {
  // u: 0..1 绕脊柱一圈（0~.5 是背，.5~1 是肚子），v: 0 前 1 后
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, ORANGE); grad.addColorStop(.46, ORANGE); grad.addColorStop(.56, CREAM); grad.addColorStop(.94, CREAM); grad.addColorStop(1, ORANGE);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  // 胸口奶油色
  const chest = g.createRadialGradient(w * .75, 0, 0, w * .75, 0, h * .6); chest.addColorStop(0, CREAM); chest.addColorStop(1, 'rgba(255,241,216,0)');
  g.fillStyle = chest; g.fillRect(0, 0, w, h);
  // 背上的条纹
  g.fillStyle = ORANGE_D;
  for (let i = 0; i < 6; i++) {
    const v = .3 + i * .1; g.globalAlpha = .7;
    g.beginPath(); g.ellipse(w * .25, h * v, w * (.19 - Math.abs(i - 2.5) * .015), h * .022, 0, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}));
const headTex = () => geo('catHeadTex', () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = ORANGE; g.fillRect(0, 0, w, h);
  // 下半张脸奶油色（前方 u≈.25）
  const m = g.createRadialGradient(w * .25, h * .78, 0, w * .25, h * .78, h * .5); m.addColorStop(0, CREAM); m.addColorStop(.6, CREAM); m.addColorStop(1, 'rgba(255,241,216,0)');
  g.fillStyle = m; g.fillRect(0, 0, w, h);
  g.fillStyle = CREAM; g.fillRect(0, h * .88, w, h);
  // 额头 M 纹
  g.fillStyle = ORANGE_D; g.globalAlpha = .8;
  for (const dx of [-.035, 0, .035]) { g.beginPath(); g.ellipse(w * (.25 + dx), h * .2, w * .009, h * .09, 0, 0, 7); g.fill(); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(w * (.25 + s * (.12 + k * .03)), h * (.42 + k * .06), w * .03, h * .012, s * .3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}));

export function makeCat(scene) {
  const root = group(scene); root.scale.setScalar(1.3);
  const body = group(root);                 // 整体高度偏移
  const hip = group(body, 0, .25, -.2);      // 身体绕后腿转
  const fur = furMat(bodyTex());
  const torso = add(hip, geo('catTorso', () => new T.SphereGeometry(1, 56, 36).rotateX(-Math.PI / 2)), fur, 0, .04, .22);
  torso.scale.set(.25, .23, .38);
  const cream = furMat(null, CREAM), orange = furMat(null, ORANGE);
  const dark = mat(ORANGE_D, { roughness: .85 });

  // —— 头 ——
  const neck = group(hip, 0, .2, .5);
  const head = group(neck, 0, .12, .05);
  const skull = add(head, geo('catHead', () => new T.SphereGeometry(1, 56, 40)), furMat(headTex()), 0, 0, 0);
  skull.scale.set(.3, .265, .26); skull.rotation.y = 0;
  const sph = geo('catSph', () => new T.SphereGeometry(1, 28, 20));
  const part = (p, m, x, y, z, sx, sy, sz) => { const o = add(p, sph, m, x, y, z); o.scale.set(sx, sy, sz); return o; };
  part(head, cream, -.075, -.08, .18, .1, .08, .09); part(head, cream, .075, -.08, .18, .1, .08, .09);   // 腮帮子
  part(head, cream, 0, -.13, .15, .07, .05, .07);                                                              // 下巴
  part(head, mat('#f07a80', { roughness: .5 }), 0, -.04, .262, .034, .024, .022);                                // 鼻子
  // ω 嘴
  const mouth = group(head, 0, -.085, .262);
  const arc = geo('mouthArc', () => new T.TorusGeometry(.022, .0055, 6, 14, Math.PI));
  for (const s of [-1, 1]) { const a = add(mouth, arc, mat('#7b4548'), s * .021, .012, 0, false); a.rotation.z = Math.PI; }
  const mouthOpen = part(mouth, mat('#c4606a'), 0, -.01, -.005, .03, .001, .01);
  // 眼睛
  const eyes = [], happy = [];
  for (const s of [-1, 1]) {
    const e = group(head, s * .098, .0, .205);
    const ball = part(e, new T.MeshPhysicalMaterial({ map: eyeTex(), roughness: .2, clearcoat: 1, clearcoatRoughness: .05 }), 0, 0, 0, .078, .094, .045);
    part(e, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: .6 }), .024, .042, .041, .016, .019, .01);
    part(e, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: .4 }), -.022, -.03, .04, .011, .011, .007);
    e.rotation.y = s * .26; eyes.push(e);
    const h = add(head, geo('happyArc', () => new T.TorusGeometry(.05, .011, 6, 16, Math.PI)), mat(EYE), s * .098, -.01, .238, false);
    h.rotation.y = s * .28; h.visible = false; happy.push(h);
    // 腮红
    const blush = part(head, mat('#ff9fa6', { transparent: true, opacity: .55, roughness: 1 }), s * .17, -.06, .175, .05, .028, .02); blush.rotation.y = s * .6; blush.castShadow = false;
  }
  // 胡须
  const whiskM = mat('#fff9f0', { roughness: .4 });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const a = new T.Vector3(s * .14, -.065 + k * .02, .2), b = new T.Vector3(s * .34, -.09 + k * .05, .16);
    const w = add(head, geo('whisk', () => new T.CylinderGeometry(.0022, .0035, 1, 5).translate(0, .5, 0)), whiskM, a.x, a.y, a.z, false);
    const d = b.clone().sub(a); w.scale.set(1, d.length(), 1); w.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  }
  // 脸颊两侧的绒毛、胸口的一圈蓬毛
  for (const s of [-1, 1]) part(head, cream, s * .2, -.1, .07, .1, .075, .08);   // 腮边一团奶油色绒毛
  const creamFur = furMat(null, CREAM);
  for (const [x, y, z, sx] of [[0, -.08, .13, .16], [-.09, -.06, .1, .1], [.09, -.06, .1, .1], [0, -.14, .1, .12]]) part(neck, creamFur, x, y, z, sx, .11, .09);
  // 耳朵
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = group(head, s * .15, .19, -.02);
    const outer = add(ear, geo('earO', () => new T.ConeGeometry(.095, .19, 18)), orange, 0, .07, 0);
    const inner = add(ear, geo('earI', () => new T.ConeGeometry(.06, .13, 14)), mat(PINK, { roughness: .9 }), 0, .055, .035, false);
    for (let k = 0; k < 3; k++) { const tf = add(ear, geo('earTuft', () => new T.ConeGeometry(.012, .09, 6)), mat('#fffaf2'), (k - 1) * .018, .04, .06, false); tf.rotation.set(-.3, 0, (k - 1) * .3); }
    ear.rotation.z = -s * .32; ear.rotation.x = -.08; ears.push(ear);
  }
  // 项圈：一条宽带子绕在胸口蓬毛外面 + 胸前吊坠（每级不同）
  const collarG = group(neck, 0, -.07, .05);
  const collarM = new T.MeshPhysicalMaterial({ map: collarTex(COLLARS[0]), roughness: .45, clearcoat: .5, clearcoatRoughness: .4 });
  const band = add(collarG, geo('collarBand', () => new T.TorusGeometry(.215, .024, 12, 56)), collarM, 0, 0, 0);
  band.rotation.x = Math.PI / 2 + .22; band.scale.set(1, 1.04, 1.45);
  const gold = mat('#ffd75a', { physical: true, metalness: .45, roughness: .28, clearcoat: 1, emissive: '#5a3a00', emissiveIntensity: .25 });
  const ringM = add(collarG, geo('collarRing', () => new T.TorusGeometry(.02, .006, 8, 20)), gold, 0, -.058, .222, false); ringM.rotation.y = Math.PI / 2;
  const charmG = group(neck, 0, -.185, .262);
  const charms = {};
  const mkCharm = (key, build) => { const g = group(charmG); build(g); g.visible = false; g.traverse(o => { if (o.isMesh) o.castShadow = false; }); charms[key] = g; };
  mkCharm('bell', g => { add(g, sph, gold, 0, 0, 0).scale.setScalar(.055); add(g, geo('bellSlit', () => new T.TorusGeometry(.055, .006, 6, 24)), mat('#b8860b', { metalness: .6, roughness: .3 }), 0, -.012, 0).rotation.x = Math.PI / 2; add(g, sph, mat('#7a5a10'), 0, -.045, .022).scale.set(.012, .012, .006); });
  mkCharm('fish', g => { const m = mat('#e6f1fa', { physical: true, metalness: .7, roughness: .2, clearcoat: 1 }); add(g, sph, m, 0, 0, 0).scale.set(.07, .042, .018); const t = add(g, geo('fishTail', () => new T.ConeGeometry(.04, .05, 3)), m, .085, 0, 0); t.rotation.z = Math.PI / 2; t.scale.z = .35; add(g, sph, mat('#2b4a66'), -.04, .01, .016).scale.setScalar(.008); });
  mkCharm('clover', g => { const m = mat('#3fae5f', { physical: true, roughness: .35, clearcoat: .8 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(g, sph, m, Math.cos(a) * .03, Math.sin(a) * .03, 0).scale.set(.034, .034, .014); } add(g, sph, mat('#ffe27a'), 0, 0, .01).scale.set(.014, .014, .008); });
  mkCharm('star', g => { add(g, geo('starPlate', () => plate(starShape())), gold, 0, 0, 0); });
  mkCharm('heart', g => { add(g, geo('heartPlate', () => plate(heartShape())), mat('#ff5d7a', { physical: true, roughness: .25, clearcoat: 1 }), 0, 0, 0); });
  mkCharm('bow', g => { const m = mat('#f46fa8', { physical: true, roughness: .55, sheen: 1, sheenColor: new T.Color('#ffd0e4') }); for (const s of [-1, 1]) { const w = add(g, geo('bowWing', () => new T.ConeGeometry(.05, .085, 16)), m, s * .045, .01, 0); w.rotation.z = s * Math.PI / 2; w.scale.z = .45; const tl = add(g, sph, m, s * .022, -.05, 0); tl.scale.set(.016, .04, .008); tl.rotation.z = s * .4; } add(g, sph, m, 0, .008, .006).scale.set(.024, .026, .018); });
  let collarIdx = 0, collarPop = 0;

  // —— 腿 ——
  const legGeo = geo('catLeg', () => new T.CapsuleGeometry(.058, .16, 6, 12).translate(0, -.08, 0));
  const pawGeo = sph;
  const legs = [];
  const mkLeg = (x, y, z, front) => {
    const top = group(hip, x, y, z);
    const leg = add(top, legGeo, orange, 0, 0, 0);
    const paw = part(top, cream, 0, -.2, .02, .068, .05, .085);
    for (const dx of [-.032, 0, .032]) part(top, cream, dx, -.19, .085 - Math.abs(dx) * .4, .024, .022, .024);
    if (!front) { const haunch = part(hip, orange, x * 1.05, .02, z + .04, .1, .14, .15); haunch.material = fur; }
    const L = { top, leg, paw, front, base: y };
    legs.push(L); return L;
  };
  const FL = mkLeg(-.1, -.02, .44, true), FR = mkLeg(.1, -.02, .44, true), BL = mkLeg(-.13, -.02, .02, false), BR = mkLeg(.13, -.02, .02, false);
  // 粉色肉垫（抬脚时看得到）
  for (const L of legs) { const pad = part(L.top, mat('#f6a2ae'), 0, -.235, .03, .035, .012, .035); pad.castShadow = false; }

  // —— 尾巴 ——
  const TJ = 12, TS = 30, TR = 10;
  const tailPts = Array.from({ length: TJ }, () => new T.Vector3());
  const tg = new T.BufferGeometry();
  const tpos = new Float32Array((TS + 1) * (TR + 1) * 3), tuv = new Float32Array((TS + 1) * (TR + 1) * 2), tidx = [];
  for (let i = 0; i <= TS; i++) for (let j = 0; j <= TR; j++) { const k = i * (TR + 1) + j; tuv[k * 2] = i / TS; tuv[k * 2 + 1] = j / TR; if (i < TS && j < TR) { const a = k, b = k + TR + 1; tidx.push(a, b, a + 1, b, b + 1, a + 1); } }
  tg.setAttribute('position', new T.BufferAttribute(tpos, 3)); tg.setAttribute('uv', new T.BufferAttribute(tuv, 2)); tg.setIndex(tidx);
  const tailMesh = add(hip, tg, furMat(tailTex()), 0, 0, 0); tailMesh.frustumCulled = false; tg.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -.3), .8);
  const curve = new T.CatmullRomCurve3(tailPts), TP = new T.Vector3(), TT = new T.Vector3(), TN = new T.Vector3(), TB = new T.Vector3(), UPV = new T.Vector3(0, 1, 0);
  function buildTail() {
    for (let i = 0; i <= TS; i++) {
      const u = i / TS; curve.getPointAt(u, TP); curve.getTangentAt(u, TT);
      TN.crossVectors(TT, UPV); if (TN.lengthSq() < 1e-4) TN.set(1, 0, 0); TN.normalize(); TB.crossVectors(TT, TN).normalize();
      const r = .058 * (1 - u * .3) * (u > .9 ? Math.sqrt(Math.max(0, 1 - (u - .9) / .1)) * .9 + .1 : 1) * (u < .05 ? .85 + u * 3 : 1);
      for (let j = 0; j <= TR; j++) { const a = j / TR * Math.PI * 2, k = (i * (TR + 1) + j) * 3; tpos[k] = TP.x + (TN.x * Math.cos(a) + TB.x * Math.sin(a)) * r; tpos[k + 1] = TP.y + (TN.y * Math.cos(a) + TB.y * Math.sin(a)) * r; tpos[k + 2] = TP.z + (TN.z * Math.cos(a) + TB.z * Math.sin(a)) * r; }
    }
    tg.attributes.position.needsUpdate = true; tg.computeVertexNormals();
  }

  root.traverse(o => { if (o.isMesh) { o.castShadow = o.castShadow !== false; o.receiveShadow = true; } });

  // —— 姿势参数 ——
  const P = { y: 0, pitch: 0, frontLen: 1, backFold: 0, tuck: 0, headPitch: 0, headYaw: 0, headRoll: 0, tailLift: .5, tailCurl: 0, eyes: 1, happy: 0, earsBack: 0, paw: 0, stretch: 0, breath: 1 };
  const POSES = {
    stand: { y: 0, pitch: 0, frontLen: 1, backFold: 0, tuck: 0, tailLift: .6, tailCurl: 0, stretch: 0 },
    sit: { y: -.07, pitch: .45, frontLen: 1.5, backFold: 1, tuck: 0, tailLift: .05, tailCurl: .55, stretch: 0 },
    loaf: { y: -.15, pitch: 0, frontLen: 1, backFold: 0, tuck: 1, tailLift: 0, tailCurl: .7, stretch: 0 },
    sleep: { y: -.16, pitch: -.04, frontLen: 1, backFold: 0, tuck: 1, tailLift: 0, tailCurl: 1, stretch: 0 },
    stretch: { y: -.03, pitch: -.32, frontLen: 1, backFold: 0, tuck: 0, tailLift: 1, tailCurl: -.2, stretch: 1 },
    crouch: { y: -.06, pitch: -.12, frontLen: 1, backFold: .3, tuck: 0, tailLift: .4, tailCurl: 0, stretch: 0 },
  };
  let pose = 'sit', act = 'idle', actT = 0;
  const S = { pos: new T.Vector3(), heading: 0, speed: 0, path: [], onArrive: null, walkPhase: 0, blinkT: 2, look: null, lookW: 0, meow: 0, groomT: 0, earFlick: 0, purr: 0 };

  function setPose(name) { pose = name; }
  function setAct(name) { act = name; actT = 0; }
  function walkTo(points, onArrive, speed = 1) { S.path = points.map(p => new T.Vector3(p[0], 0, p[1])); S.onArrive = onArrive || null; S.mult = speed; pose = 'stand'; act = 'walk'; }
  function stop() { S.path = []; S.onArrive = null; }
  function meow() { S.meow = .5; }
  function place(x, z, heading = 0) { S.pos.set(x, 0, z); S.heading = heading; root.position.copy(S.pos); root.rotation.y = heading; }
  const tmp = new T.Vector3();

  function update(dt, t) {
    actT += dt;
    // —— 移动 ——
    if (S.path.length) {
      const goal = S.path[0]; tmp.subVectors(goal, S.pos); tmp.y = 0; const d = tmp.length();
      const want = Math.atan2(tmp.x, tmp.z);
      let dh = ((want - S.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      S.heading += clamp(dh, -dt * 6 * (S.mult || 1), dt * 6 * (S.mult || 1));
      const facing = Math.abs(dh) < 1.2 ? 1 : .25;
      S.speed = damp(S.speed, d > .05 ? 1.15 * (S.mult || 1) * facing * Math.min(1, d * 2 + .3) : 0, 8, dt);
      S.pos.addScaledVector(tmp.normalize(), Math.min(d, S.speed * dt));
      if (d < .06) { S.path.shift(); if (!S.path.length) { S.speed = 0; const cb = S.onArrive; S.onArrive = null; act = 'idle'; cb?.(); } }
    } else S.speed = damp(S.speed, 0, 10, dt);
    if (S.turnTo != null) { let dh = ((S.turnTo - S.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI; S.heading += clamp(dh, -dt * 4, dt * 4); if (Math.abs(dh) < .02) S.turnTo = null; }
    root.position.copy(S.pos); root.rotation.y = S.heading;

    // —— 姿势插值 ——
    const target = POSES[S.speed > .08 ? 'stand' : pose];
    for (const k in target) P[k] = damp(P[k], target[k], k === 'tuck' ? 6 : 7, dt);
    const sleepy = pose === 'sleep';
    P.eyes = damp(P.eyes, sleepy ? 0 : (act === 'pet' ? 0 : 1), 10, dt);
    P.happy = damp(P.happy, act === 'pet' || act === 'happy' ? 1 : 0, 10, dt);
    P.earsBack = damp(P.earsBack, act === 'pet' ? .5 : 0, 6, dt);

    // 呼吸
    const br = sleepy ? Math.sin(t * 1.6) * .03 : Math.sin(t * 2.6) * .012;
    torso.scale.set(.25 + br * .6, .23 + br, .38);
    body.position.y = P.y + (S.speed > .08 ? Math.abs(Math.sin(S.walkPhase)) * .025 : 0);
    hip.rotation.x = -P.pitch;
    hip.position.y = .25; hip.scale.set(1 + P.tuck * .06, 1, 1);

    // 腿
    S.walkPhase += dt * S.speed * 9;
    const swing = Math.min(1, S.speed * 1.2);
    const shoulderH = .25 + P.y + (-.02 * Math.cos(P.pitch) + .44 * Math.sin(P.pitch));
    for (const L of legs) {
      const ph = S.walkPhase + (L === FL || L === BR ? 0 : Math.PI);
      let rx = Math.sin(ph) * .55 * swing, sy = 1;
      if (L.front) {
        rx += P.pitch;     // 保持竖直
        sy = clamp(shoulderH / .225, .4, 2.1) * (1 - P.tuck * .75);
        rx -= P.stretch * .9;
        if (P.stretch > .1) sy = lerp(sy, 1.35, P.stretch);
      } else {
        rx += P.backFold * -1.15 * 0 + P.pitch * .0;
        sy = (1 - P.tuck * .75) * (1 - P.backFold * .35);
        rx += -P.backFold * .2;
      }
      L.top.rotation.x = rx;
      L.top.scale.set(1, sy, 1);
      L.top.position.y = L.base + (S.speed > .08 ? Math.max(0, Math.sin(ph)) * .03 : 0);
      L.paw.scale.set(.068, .05 / Math.max(.4, sy), .085);
    }
    // 抬前爪（拍玩具 / 舔毛 / 踩奶）
    let pawT = 0, pawL = 0;
    if (act === 'play') { pawT = Math.max(0, Math.sin(actT * 7)) ; }
    else if (act === 'groom') { pawT = .9 + Math.sin(actT * 6) * .08; }
    else if (act === 'knead') { pawT = Math.max(0, Math.sin(actT * 4)) * .5; pawL = Math.max(0, -Math.sin(actT * 4)) * .5; }
    P.paw = damp(P.paw, pawT, 14, dt);
    FR.top.rotation.x -= P.paw * 1.6; FR.top.scale.y = lerp(FR.top.scale.y, .9, P.paw);
    FL.top.rotation.x -= pawL * 1.4;

    // 头
    let hp = 0, hy = 0, hr = 0;
    if (S.look && S.lookW > 0) {
      const wp = new T.Vector3(); head.getWorldPosition(wp); const dx = S.look.x - wp.x, dz = S.look.z - wp.z, dy = S.look.y - wp.y;
      const yaw = Math.atan2(dx, dz) - S.heading; const yy = ((yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      hy = clamp(yy, -1.1, 1.1) * S.lookW; hp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.7, .5) * S.lookW;
    }
    if (pose === 'sleep') { hp = .5; hy = .7; hr = .35; }
    else if (pose === 'loaf') { hp = hp * .5 + .08; }
    if (act === 'pet') { hr = .28 * Math.sin(actT * 1.2 + 1); hp -= .18; }
    if (act === 'groom') { hp = .55; hy = -.35; hr = -.2 + Math.sin(actT * 6) * .08; }
    if (act === 'play') { hp = .35; }
    if (act === 'curious') { hr = Math.sin(actT * 1.5) * .3; }
    head.rotation.x = damp(head.rotation.x, hp + P.pitch * .8, 8, dt);
    head.rotation.y = damp(head.rotation.y, hy, 8, dt);
    head.rotation.z = damp(head.rotation.z, hr, 8, dt);
    // 眨眼
    S.blinkT -= dt; let blink = 1;
    if (S.blinkT < 0) { blink = Math.abs(S.blinkT) < .07 ? .1 : 1; if (S.blinkT < -.14) S.blinkT = 2 + Math.random() * 4; }
    const eo = Math.max(.06, P.eyes * blink * (1 - P.happy));
    eyes.forEach(e => { e.scale.y = eo; e.visible = eo > .08; });
    happy.forEach(h => { h.visible = P.happy > .5 || (sleepy && P.eyes < .3); h.rotation.z = sleepy ? Math.PI : 0; h.position.y = sleepy ? .02 : 0; });
    // 喵
    collarPop = Math.max(0, collarPop - dt / .9);
    { const k = collarPop, e = k > 0 ? 1 + Math.sin(k * Math.PI * 3) * k * .35 : 1; collarG.scale.setScalar(e); charmG.scale.setScalar(e * (1 + k * .6));
      charmG.rotation.y = k * Math.PI * 2; charmG.rotation.z = Math.sin(t * 2.3) * .12 + (S.speed > .1 ? Math.sin(t * 9) * .25 : 0); }
    S.meow = Math.max(0, S.meow - dt); const mo = S.meow > 0 ? Math.sin((S.meow / .5) * Math.PI) : 0;
    mouthOpen.scale.y = .001 + mo * .03;
    // 耳朵偶尔抖一下
    S.earFlick -= dt; let fl = 0; if (S.earFlick < 0) { fl = Math.sin(-S.earFlick * 40) * .3; if (S.earFlick < -.2) S.earFlick = 3 + Math.random() * 6; }
    ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = -s * (.32 + P.earsBack * .45) + (i ? fl : 0); e.rotation.x = -.08 - P.earsBack * .4; });

    // 尾巴：从尾根沿曲线往后
    const base = new T.Vector3(0, .1, -.14);
    let dir = new T.Vector3(0, .35 + P.tailLift * .6, -1).normalize();
    const sway = Math.sin(t * (S.speed > .1 ? 3 : 1.3)) * (sleepy ? .05 : .35) + (act === 'pet' ? Math.sin(t * 2) * .2 : 0);
    const curlAxis = new T.Vector3(0, 1, 0);
    const p = base.clone();
    for (let i = 0; i < TJ; i++) {
      tailPts[i].copy(p);
      const bend = (P.tailCurl * .26 + (i > 6 ? P.tailLift * .12 : 0)) ;
      dir.applyAxisAngle(curlAxis, bend + sway * .06);
      if (P.tailLift > .3) dir.applyAxisAngle(new T.Vector3(1, 0, 0), -.06 * P.tailLift * (i < 7 ? 1 : -.6));
      else dir.y = damp(dir.y, P.tailCurl > .5 ? -.15 : -.05, 2, 1);
      dir.normalize();
      // 坐下/趴下时尾巴贴着地面
      if (P.tailLift < .3) { const wy = p.y; if (wy < -.2 + 0) dir.y = Math.max(dir.y, 0); }
      p.addScaledVector(dir, .062);
    }
    curve.updateArcLengths(); buildTail();
  }

  function setCollar(i, pop = false) {
    collarIdx = ((i % COLLARS.length) + COLLARS.length) % COLLARS.length; const c = COLLARS[collarIdx];
    collarM.map = collarTex(c); collarM.needsUpdate = true;
    for (const k in charms) charms[k].visible = k === c.charm;
    if (pop) collarPop = 1;
  }
  setCollar(0);
  const pickables = []; root.traverse(o => { if (o.isMesh) pickables.push(o); });
  return {
    root, head, update, setPose, setAct, walkTo, stop, meow, place, setCollar, pickables,
    get pos() { return S.pos; }, get heading() { return S.heading; }, set heading(v) { S.heading = v; },
    turnTo(a) { S.turnTo = a; }, look(p, w = 1) { S.look = p; S.lookW = w; },
    get pose() { return pose; }, get act() { return act; }, get moving() { return S.path.length > 0; },
  };
}
