// 全身 Q 版圣诞老人：坐在绿色丝绒扶手椅上，胡子从下巴垂到地上再拐进房间。
// 表情：普通 / 眯眼笑 / 闭眼睡 / X 眼 / 瞪大眼；手臂姿势、帽尖弹簧、头会看胡子尖。
import { T, add, rbox, sphere, cyl, torus, mat, geo, group, damp, clamp, dyn, mergeInto } from './kit.mjs';

export const SANTA_POS = new T.Vector3(2.55, 0, 6.15);
export const SANTA_YAW = -.34;
export const RECLINE = .42;
export const SACK_POS = new T.Vector3(-2.45, 0, 6.45);

const velvet = (c, sheen = '#ff9a9a') => new T.MeshPhysicalMaterial({ color: c, roughness: .78, sheen: 1, sheenRoughness: .45, sheenColor: new T.Color(sheen) });
const furM = () => geo('furM', () => new T.MeshStandardMaterial({ color: '#fbf8f2', roughness: 1 }));
const skinM = () => geo('skinM', () => new T.MeshPhysicalMaterial({ color: '#f5c6a5', roughness: .62, sheen: .4, sheenColor: new T.Color('#ffd9c8') }));
const ink = () => mat('#2a1a14', { roughness: .25 });

function fluff(p, x, y, z, r, n = 5, spread = .6) {
  const g = group(p, x, y, z);
  sphere(g, 0, 0, 0, r, r, r, furM(), 16);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; sphere(g, Math.cos(a) * r * spread, Math.sin(a * 1.3) * r * .3, Math.sin(a) * r * spread, r * .62, r * .62, r * .62, furM(), 10); }
  return g;
}

export function createSanta(scene) {
  const root = group(scene, SANTA_POS.x, 0, SANTA_POS.z); root.rotation.y = SANTA_YAW; root.scale.setScalar(1.15);
  const rock = group(root, 0, 0, -.3); // 椅子摇（绕后脚）
  const inner = group(rock, 0, 0, .3);

  // ---------- 扶手椅 ----------
  const chairM = velvet('#2c6b4c', '#7fdcae'), chairD = velvet('#21543b', '#6fcf9f'), wood = mat('#5a3420', { roughness: .6 }), goldM = mat('#e7b54c', { metalness: .75, roughness: .28 });
  rbox(inner, 0, .22, -.05, 1.3, .3, .98, chairD, .08, 3);
  rbox(inner, 0, .43, .0, 1.12, .16, .9, chairM, .07, 3);
  const backG = group(inner, 0, .45, -.45); backG.rotation.x = -RECLINE;
  rbox(backG, 0, .58, -.02, 1.3, 1.3, .28, chairM, .12, 4);
  for (let i = 0; i < 6; i++) sphere(backG, -.4 + (i % 3) * .4, .45 + Math.floor(i / 3) * .38, .13, .03, .03, .02, goldM, 10);
  // 搁脚凳
  rbox(inner, 0, .2, 1.0, .9, .24, .5, chairD, .08, 3); rbox(inner, 0, .34, 1.0, .82, .08, .44, chairM, .04, 2);
  for (const s of [-1, 1]) {
    rbox(inner, s * .6, .58, -.03, .24, .34, .98, chairM, .1, 3);
    const sc = cyl(inner, s * .6, .74, .45, .13, .13, .26, chairD, 18); sc.rotation.z = Math.PI / 2;
    for (const z of [-.42, .38]) cyl(inner, s * .55, .04, z, .045, .035, .1, wood, 10);
  }

  // ---------- 身体 ----------
  const body = group(inner, 0, 0, 0);
  // 上半身绕胯部往后靠（躺椅），这样从高处的镜头也能看到脸
  const torsoP = group(body, 0, .5, -.12); torsoP.rotation.x = -RECLINE;
  const torso = group(torsoP, 0, -.5, .12);
  const coat = velvet('#c8262e'), coatD = velvet('#a51d28');
  sphere(torso, 0, .86, .05, .56, .5, .5, coat, 28);           // 肚子
  sphere(torso, 0, 1.2, -.02, .44, .32, .38, coat, 24);        // 胸
  const belt = torus(torso, 0, .78, .05, .5, .055, mat('#1e1a1a', { roughness: .4 }), 32); belt.rotation.x = Math.PI / 2; belt.scale.set(1.1, 1, .98);
  rbox(torso, 0, .78, .56, .16, .13, .05, goldM, .02, 2); rbox(torso, 0, .78, .585, .08, .06, .02, mat('#1e1a1a'), .01, 1);
  rbox(torso, 0, 1.05, .43, .14, .5, .1, furM(), .05, 2); rbox(torso, 0, .52, .48, .14, .3, .08, furM(), .05, 2);
  const hem = torus(torso, 0, .42, .07, .52, .07, furM(), 28); hem.rotation.x = Math.PI / 2; hem.scale.set(1.05, 1, .95);
  // 腿
  for (const s of [-1, 1]) {
    const th = cyl(body, s * .22, .55, .3, .13, .14, .5, coatD, 16); th.rotation.x = Math.PI / 2;
    sphere(body, s * .22, .55, .56, .14, .14, .14, coatD, 16);
    cyl(body, s * .22, .33, .6, .12, .11, .4, coatD, 16);
    const cuff = torus(body, s * .22, .2, .6, .12, .045, furM(), 18); cuff.rotation.x = Math.PI / 2;
    rbox(body, s * .22, .08, .7, .22, .16, .36, mat('#1f1b1b', { roughness: .3 }), .07, 3);
  }
  // 手臂（肩膀做枢轴）
  const arms = [-1, 1].map(s => {
    const sh = group(torso, s * .44, 1.25, 0);
    const up = group(sh, 0, 0, 0);
    const a = cyl(up, 0, -.22, 0, .11, .1, .44, coat, 14);
    const cuffA = torus(up, 0, -.44, 0, .1, .04, furM(), 14); cuffA.rotation.x = Math.PI / 2;
    const hand = group(up, 0, -.52, 0); sphere(hand, 0, 0, 0, .11, .1, .1, mat('#f7f3ea', { roughness: .8 }), 14); sphere(hand, s * -.06, .04, .05, .045, .04, .04, mat('#f7f3ea', { roughness: .8 }), 10);
    return { sh, up, s, rx: 0, rz: 0, tx: 0, tz: 0 };
  });

  // ---------- 头 ----------
  const neck = group(torso, 0, 1.42, .05);
  const head = group(neck, 0, 0, 0);
  sphere(head, 0, .38, .02, .44, .42, .42, skinM(), 32);
  for (const s of [-1, 1]) { sphere(head, s * .21, .27, .3, .11, .085, .08, mat('#f39a90', { roughness: .7 }), 14); sphere(head, s * .41, .36, 0, .07, .1, .06, skinM(), 12); }
  sphere(head, 0, .34, .42, .085, .075, .075, mat('#ec8a7e', { roughness: .4 }), 18);
  sphere(head, -.02, .37, .48, .02, .015, .01, mat('#fff1e8', { roughness: .2 }), 8);
  // 眼睛（几套，按表情显示）
  const eyes = [-1, 1].map(s => {
    const e = group(head, s * .15, .48, .405); e.rotation.y = s * .32;
    const open = group(e); sphere(open, 0, 0, 0, .052, .07, .03, ink(), 16); sphere(open, .016, .025, .022, .016, .016, .01, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: .4 }), 8); sphere(open, -.015, -.02, .022, .007, .007, .005, '#ffffff', 6);
    const happy = group(e); const arc = add(happy, geo('happyArc', () => new T.TorusGeometry(.045, .012, 8, 16, Math.PI)), ink()); arc.position.y = -.015;
    const shut = group(e); const arc2 = add(shut, geo('happyArc', () => new T.TorusGeometry(.045, .012, 8, 16, Math.PI)), ink()); arc2.rotation.z = Math.PI; arc2.position.y = .015;
    const x = group(e); for (const r of [-.8, .8]) { const b = rbox(x, 0, 0, 0, .11, .022, .02, ink(), .008, 1); b.rotation.z = r; }
    const wide = group(e); sphere(wide, 0, 0, 0, .072, .088, .03, mat('#ffffff', { roughness: .3 }), 16); sphere(wide, 0, 0, .025, .03, .035, .012, ink(), 12); sphere(wide, .01, .012, .034, .008, .008, .005, '#fff', 6);
    const strain = group(e); for (const r of [-.45, .45]) { const b = rbox(strain, 0, r * .03, 0, .08, .02, .02, ink(), .008, 1); b.rotation.z = r * s; b.position.x = .025 * s * (r > 0 ? 1 : 1); }
    return { e, open, happy, shut, x, wide, strain, s };
  });
  // 眼镜（半月形，挂在鼻尖上）
  const glassM = mat('#d9a441', { metalness: .8, roughness: .25 });
  for (const s of [-1, 1]) { const r = torus(head, s * .14, .4, .42, .07, .009, glassM, 24); r.scale.set(1, .7, 1); r.rotation.y = s * .25; }
  rbox(head, 0, .42, .45, .08, .012, .012, glassM, .005, 1);
  // 眉毛
  const brows = [-1, 1].map(s => { const b = group(head, s * .16, .6, .385); b.rotation.y = s * .3; const m = cyl(b, 0, 0, 0, .04, .045, .17, furM(), 10); m.rotation.z = Math.PI / 2; sphere(b, s * .08, 0, 0, .045, .045, .045, furM(), 10); return b; });
  // 嘴
  const mouth = group(head, 0, .19, .5);
  const mouthIn = sphere(mouth, 0, 0, 0, .075, .045, .03, mat('#6b1f22', { roughness: .5 }), 16);
  const tongue = sphere(mouth, 0, -.02, .012, .045, .02, .02, mat('#e8707a'), 12);
  const teeth = rbox(mouth, 0, .028, .02, .08, .02, .01, '#fffaf0', .006, 1);
  // 胡子（脸上那一大团）+ 八字胡
  const beardFace = group(head, 0, 0, 0);
  for (let i = 0; i <= 10; i++) { const a = -1.35 + i * .27; fluff(beardFace, Math.sin(a) * .37, .2 - Math.cos(a) * .2, .2 + Math.cos(a) * .17, .13 + Math.cos(a) * .04, 4, .5); }
  fluff(beardFace, 0, -.08, .33, .18, 5, .5); fluff(beardFace, 0, -.2, .36, .16, 4, .5);
  const mus = [-1, 1].map(s => { const m = group(head, s * .1, .25, .44); sphere(m, 0, 0, 0, .13, .065, .075, furM(), 16); sphere(m, s * .12, .03, -.02, .06, .045, .05, furM(), 10); m.rotation.z = s * -.3; return m; });
  for (const s of [-1, 1]) fluff(head, s * .41, .3, -.08, .12, 4, .5);
  // 帽子
  const hat = group(head, 0, .68, -.04); hat.rotation.x = -.18;
  const hatM = velvet('#cc2630');
  add(hat, geo('hatCone', () => new T.CylinderGeometry(.18, .43, .42, 28, 1, true)), new T.MeshPhysicalMaterial({ color: '#cc2630', roughness: .78, sheen: 1, sheenColor: new T.Color('#ff9a9a'), side: T.DoubleSide }), 0, .22, 0);
  const tipPivot = group(hat, 0, .42, 0);
  const tipSeg = group(tipPivot, 0, 0, 0);
  add(tipSeg, geo('hatTip', () => new T.CylinderGeometry(.05, .18, .42, 20)), hatM, 0, .2, 0);
  const pomG = group(tipSeg, 0, .42, 0); fluff(pomG, 0, 0, 0, .1, 5, .5);
  const brim = torus(hat, 0, .02, 0, .42, .1, furM(), 32); brim.rotation.x = Math.PI / 2; brim.scale.set(1, 1, .85);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; sphere(hat, Math.cos(a) * .43, .02 + Math.sin(i * 2.1) * .02, Math.sin(a) * .43, .08, .08, .08, furM(), 8); }

  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // 合并不会相对动的部件（按会动的关节分组）
  [body, torsoP, neck, mouth, tipPivot, ...arms.map(a => a.sh), ...eyes.map(e => e.e), ...brows, ...mus].forEach(dyn);
  mergeInto(inner); mergeInto(body); mergeInto(torso); arms.forEach(a => mergeInto(a.up)); mergeInto(head); mergeInto(tipSeg);
  for (const e of eyes) for (const k of ['open', 'happy', 'shut', 'x', 'wide', 'strain']) mergeInto(e[k]);

  // ---------- 礼物袋 ----------
  const sack = group(scene, SACK_POS.x, 0, SACK_POS.z); sack.rotation.y = .5;
  const sackBody = group(sack);
  const burlap = geo('burlapTex', () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#b0844f'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 4) { g.fillStyle = 'rgba(80,50,20,.25)'; g.fillRect(i, 0, 1.5, 64); g.fillRect(0, i, 64, 1.5); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4, 3); return t; });
  const sackPts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; sackPts.push(new T.Vector2(.08 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * .52 + (t > .86 ? (t - .86) * 1.8 : 0), t * 1.0)); }
  add(sackBody, new T.LatheGeometry(sackPts, 26), new T.MeshStandardMaterial({ map: burlap, roughness: 1, side: T.DoubleSide }));
  const rope = torus(sackBody, 0, .84, 0, .3, .03, mat('#d9b47a', { roughness: 1 }), 20); rope.rotation.x = Math.PI / 2;
  // 袋口露出来的东西
  const peek = group(sackBody, 0, .9, 0);
  const candy = group(peek, .15, .1, -.05); candy.rotation.z = -.3;
  const caneT = geo('caneTex2', () => { const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#d4313b'; for (let y = -16; y < 64; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(16, y + 8); g.lineTo(16, y + 14); g.lineTo(0, y + 6); g.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; });
  const caneM = new T.MeshStandardMaterial({ map: caneT, roughness: .3 });
  add(candy, geo('caneStick', () => new T.CylinderGeometry(.035, .035, .5, 12)), caneM, 0, .15, 0);
  add(candy, geo('caneHook', () => new T.TorusGeometry(.08, .035, 10, 16, Math.PI)), caneM, -.08, .4, 0);
  const ted = group(peek, -.12, .02, .05); sphere(ted, 0, .12, 0, .13, .12, .12, mat('#b07a48', { roughness: .95 }), 16); for (const s of [-1, 1]) sphere(ted, s * .1, .22, 0, .045, .045, .03, mat('#b07a48'), 10); sphere(ted, 0, .09, .11, .05, .04, .03, mat('#e8c9a0'), 10); for (const s of [-1, 1]) sphere(ted, s * .045, .15, .105, .015, .015, .01, ink(), 8);
  sphere(peek, .02, .0, -.15, .12, .12, .12, mat('#2f86d0', { roughness: .3 }), 14);
  sack.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); mergeInto(sackBody);
  let sackBounce = 0, sackFill = 0;

  // ---------- 状态 ----------
  let mood = 'idle', moodT = 0, kind = null, t = 0, blinkT = 2, jolt = 0, jx = 0, laugh = 0, cheer = 0, sleeping = false;
  let hatV = 0, hatA = 0, lookYaw = 0, lookPitch = 0;
  const tmp = new T.Vector3(), tmpQ = new T.Quaternion();

  function setEyes(k) { for (const e of eyes) for (const n of ['open', 'happy', 'shut', 'x', 'wide', 'strain']) e[n].visible = n === k; }
  setEyes('open');

  function react(k, sub) {
    if (k === 'reset') { sleeping = false; mood = 'idle'; moodT = 0; cheer = 0; return; }
    if (sleeping && k !== 'wake') return;
    switch (k) {
      case 'gift': mood = 'happy'; moodT = 1.3; laugh = 1; break;
      case 'gold': mood = 'happy'; moodT = 1.8; laugh = 1.5; hatV += 6; break;
      case 'hit': mood = 'hit'; kind = sub; moodT = 1.5; jolt = 1; hatV += 10; break;
      case 'taut': if (mood !== 'hit') { mood = 'taut'; moodT = .6; } break;
      case 'rewind': if (mood === 'idle' || mood === 'taut') { mood = 'look'; moodT = .5; } break;
      case 'win': mood = 'win'; moodT = 99; cheer = 1; laugh = 1.5; hatV += 8; break;
      case 'sad': mood = 'sad'; moodT = 99; break;
      case 'sleep': sleeping = true; mood = 'sleep'; moodT = 999; break;
      case 'wake': sleeping = false; mood = 'hit'; kind = 'wake'; moodT = .7; jolt = .7; hatV += 8; break;
      case 'idle': mood = 'idle'; moodT = 0; cheer = 0; break;
    }
  }

  // 下巴（胡子起点）世界坐标
  const chinLocal = new T.Vector3(0, .02, .38);
  function chin(out = new T.Vector3()) { head.updateWorldMatrix(true, false); return out.copy(chinLocal).applyMatrix4(head.matrixWorld); }
  function headTop(out = new T.Vector3()) { head.updateWorldMatrix(true, false); return out.set(0, 1.25, 0).applyMatrix4(head.matrixWorld); }
  // 引线：从下巴→肚子→膝盖→地上→房间入口（世界坐标）
  function leadPoints() {
    root.updateMatrixWorld(true);
    const up = [[0, 1.18, .66], [0, .95, .8]].map(p => new T.Vector3(...p).applyMatrix4(torso.matrixWorld));
    const low = [[0, .66, .9], [0, .52, 1.12], [0, .44, 1.32], [0, .2, 1.5], [0, 0, 1.62]].map(p => new T.Vector3(...p).applyMatrix4(root.matrixWorld));
    const L = [chin(), ...up, ...low];
    const end = low.at(-1);
    L.push(new T.Vector3(end.x - .7, 0, end.z + .25), new T.Vector3(.55, 0, 7.45), new T.Vector3(.12, 0, 6.5), new T.Vector3(0, 0, 5.45));
    return L;
  }

  function update(dt, { look = null, tug = 0 } = {}) {
    t += dt; moodT -= dt;
    if (moodT <= 0 && !['idle', 'sleep'].includes(mood)) { mood = 'idle'; kind = null; }
    laugh = Math.max(0, laugh - dt * 1.1); jolt = Math.max(0, jolt - dt * 2.2);
    // 摇椅 + 呼吸
    rock.rotation.x = Math.sin(t * (sleeping ? .9 : 1.3)) * (sleeping ? .035 : .02) - tug * .03 + jolt * .05;
    const breathe = 1 + Math.sin(t * (sleeping ? 1.6 : 2.4)) * .018 + laugh * Math.abs(Math.sin(t * 22)) * .05;
    body.scale.set(1, breathe, 1);
    // 头：看胡子尖
    let ty = 0, tp = 0;
    if (look && !sleeping) {
      root.updateMatrixWorld(true);
      tmp.copy(look); root.worldToLocal(tmp); tmp.y -= 1.8;
      ty = clamp(Math.atan2(tmp.x, tmp.z) * .7, -.6, .6); tp = clamp(Math.atan2(-tmp.y, Math.hypot(tmp.x, tmp.z)) * .25, 0, .15) - .22;
    } else tp = -.22;
    if (sleeping) { ty = .25; tp = .12; }
    if (mood === 'win') { ty = 0; tp = -.4; }
    lookYaw = damp(lookYaw, ty, 5, dt); lookPitch = damp(lookPitch, tp, 5, dt);
    const shakeHead = mood === 'hit' ? Math.sin(t * 38) * .12 * Math.min(1, moodT) : 0;
    head.rotation.set(lookPitch + jolt * -.35 + laugh * Math.sin(t * 22) * .05 + tug * .12, lookYaw + shakeHead, Math.sin(t * 1.1) * .03 + (mood === 'sad' ? .15 : 0));
    head.position.y = laugh * Math.abs(Math.sin(t * 22)) * .03 + jolt * .06;
    // 帽尖弹簧
    hatA += hatV * dt; hatV += (-hatA * 40 - hatV * 4) * dt; hatV += (Math.sin(t * 1.7) * .3) * dt;
    tipPivot.rotation.z = -1.05 + hatA * .35 + Math.sin(t * 1.3) * .04; tipPivot.rotation.x = .2 + Math.sin(t * .9) * .05;
    // 表情
    blinkT -= dt; let eyesK = 'open';
    if (blinkT < 0) { eyesK = 'shut'; if (blinkT < -.12) blinkT = 2 + Math.random() * 3; }
    let mouthOpen = .0, browLift = 0, browTilt = 0;
    switch (mood) {
      case 'happy': eyesK = 'happy'; mouthOpen = .7 + Math.abs(Math.sin(t * 18)) * .4; browLift = .04; break;
      case 'win': eyesK = 'happy'; mouthOpen = .9 + Math.abs(Math.sin(t * 14)) * .3; browLift = .05; break;
      case 'hit': eyesK = kind === 'train' || kind === 'laser' ? 'x' : 'wide'; mouthOpen = 1; browLift = .06; browTilt = .35; break;
      case 'taut': eyesK = 'strain'; mouthOpen = .3; browTilt = -.3; break;
      case 'sad': if (eyesK === 'open') eyesK = 'open'; browTilt = .45; mouthOpen = .1; break;
      case 'sleep': eyesK = 'shut'; mouthOpen = .25 + Math.sin(t * 1.6) * .15; break;
      case 'look': browLift = .03; break;
    }
    if (tug > .1 && mood === 'idle') { browLift = .02; browTilt = -.1; }
    setEyes(eyesK);
    for (const e of eyes) { const sc = eyesK === 'wide' ? 1.1 + Math.sin(t * 30) * .05 : 1; e.e.scale.setScalar(sc); }
    brows.forEach((b, i) => { const s = i ? 1 : -1; b.position.y = .6 + browLift + (mood === 'taut' ? -.02 : 0); b.rotation.z = s * browTilt * -.6 + (mood === 'hit' ? s * -.15 : 0); });
    mouth.scale.set(1 + mouthOpen * .15, .35 + mouthOpen * 1.2, 1); tongue.visible = mouthOpen > .5; teeth.visible = mood === 'taut';
    mus.forEach((m, i) => { const s = i ? 1 : -1; m.rotation.z = s * (-.3 - mouthOpen * .15 - laugh * .1 + (mood === 'hit' ? .25 : 0)); });
    // 手臂
    for (const a of arms) {
      let tx = -.35, tz = a.s * .38;                         // 放扶手上
      if (mood === 'happy') { tx = -.9 - Math.sin(t * 18) * .1; tz = a.s * .7; }      // 拍肚子
      if (mood === 'win') { tx = -.4; tz = a.s * (2.55 + Math.sin(t * 9 + a.s) * .25); }
      if (mood === 'hit') { tx = -2.25; tz = a.s * -.25; }                              // 捂脸
      if (mood === 'taut') { tx = -1.25; tz = a.s * -.25; }                              // 抓胡子
      if (mood === 'sad') { tx = -.2; tz = a.s * .2; }
      if (sleeping) { tx = -.7; tz = a.s * -.05; }
      if (tug > .1 && mood === 'idle') { tx = -1.1; tz = a.s * -.15; }
      a.rx = damp(a.rx, tx, 9, dt); a.rz = damp(a.rz, tz, 9, dt);
      a.up.rotation.set(a.rx, 0, a.rz);
    }
    // 袋子
    sackBounce = Math.max(0, sackBounce - dt * 2.5);
    const sb = Math.sin(sackBounce * 14) * sackBounce * .12;
    sackBody.scale.set(1 + sackFill * .03 - sb * .5, 1 + sackFill * .025 + sb, 1 + sackFill * .03 - sb * .5);
  }
  function sackReceive(n = 1) { sackBounce = 1; sackFill = Math.min(8, sackFill + n); }
  function sackReset() { sackFill = 0; }
  function sackMouth(out = new T.Vector3()) { return out.set(SACK_POS.x, 1.0 + sackFill * .02, SACK_POS.z); }

  return { root, sack, react, update, chin, headTop, leadPoints, sackReceive, sackReset, sackMouth, get mood() { return mood; }, get sleeping() { return sleeping; } };
}
