// 3D 毛绒胡子：沿路径重采样 + 平滑，扫出一根贴地的扁圆“毛绳”，表面有卷毛起伏和发丝贴图，
// 边上撒小卷毛，底下一条接触阴影，尖上挂个铃铛。宽度按“剩余预算”从根部到尖逐渐变细。
import { T, mat, geo, canvasTex, sphere, torus, group, rbox, cyl } from './kit.mjs';
import { W, H, clamp } from './rules.mjs';

const MAX = 1400, RAD = 14, DS = .065;
const ROOT_W = .64, TIP_W = .17;

function hairTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#efe8dc'; g.fillRect(0, 0, w, h);
    const strand = (y0, amp, k, ph, col, lw) => {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      for (let x = 0; x <= w; x += 4) { const y = y0 + Math.sin(x / w * Math.PI * 2 * k + ph) * amp + Math.sin(x / w * Math.PI * 2 * (k * 2 + 1) + ph * 1.7) * amp * .35; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    };
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * h, amp = 3 + Math.random() * 9, k = 1 + Math.floor(Math.random() * 3), ph = Math.random() * 6.28;
      const r = Math.random(), col = r < .18 ? 'rgba(170,150,128,.35)' : r < .5 ? 'rgba(255,255,255,.75)' : 'rgba(232,224,212,.6)';
      const lw = .8 + Math.random() * 2.2;
      for (const dy of [0, -h, h]) strand(y + dy, amp, k, ph, col, lw);
    }
  }, { repeat: [1, 1] });
}
function shadowTexture() {
  return canvasTex(8, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { srgb: false });
}

export function createBeard(scene) {
  const hair = hairTexture(); hair.wrapS = hair.wrapT = T.RepeatWrapping;
  const material = new T.MeshPhysicalMaterial({ color: '#ffffff', map: hair, bumpMap: hair, bumpScale: 2.2, roughness: .88, sheen: 1, sheenRoughness: .5, sheenColor: new T.Color('#fff6e6'), envMapIntensity: .4 });

  // 主体
  const pos = new Float32Array(MAX * (RAD + 1) * 3), uv = new Float32Array(MAX * (RAD + 1) * 2);
  const idx = new Uint32Array((MAX - 1) * RAD * 6);
  for (let i = 0, k = 0; i < MAX - 1; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1; idx[k++] = a + 1;
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  geom.setAttribute('uv', new T.BufferAttribute(uv, 2).setUsage(T.DynamicDrawUsage));
  geom.setIndex(new T.BufferAttribute(idx, 1));
  const mesh = new T.Mesh(geom, material); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  scene.add(mesh);

  // 接触阴影
  const spos = new Float32Array(MAX * 2 * 3), suv = new Float32Array(MAX * 2 * 2), sidx = new Uint32Array((MAX - 1) * 6);
  for (let i = 0, k = 0; i < MAX - 1; i++) { const a = i * 2; sidx[k++] = a; sidx[k++] = a + 2; sidx[k++] = a + 1; sidx[k++] = a + 2; sidx[k++] = a + 3; sidx[k++] = a + 1; }
  const sgeom = new T.BufferGeometry();
  sgeom.setAttribute('position', new T.BufferAttribute(spos, 3).setUsage(T.DynamicDrawUsage));
  sgeom.setAttribute('uv', new T.BufferAttribute(suv, 2));
  sgeom.setIndex(new T.BufferAttribute(sidx, 1));
  const smesh = new T.Mesh(sgeom, new T.MeshBasicMaterial({ color: '#2a170c', alphaMap: shadowTexture(), transparent: true, opacity: .42, depthWrite: false }));
  smesh.frustumCulled = false; smesh.renderOrder = 1; scene.add(smesh);

  // 小卷毛
  const curlCurve = new (class extends T.Curve { getPoint(t, o = new T.Vector3()) { const a = t * Math.PI * 1.7; return o.set(Math.cos(a) * (.06 - t * .03), Math.sin(a) * (.06 - t * .03), t * .03); } })();
  const curlGeo = new T.TubeGeometry(curlCurve, 7, .024, 4, false);
  const CURLS = 1600;
  const curls = new T.InstancedMesh(curlGeo, new T.MeshStandardMaterial({ color: '#fbf7f0', roughness: .9 }), CURLS);
  curls.count = 0; curls.castShadow = false; curls.frustumCulled = false; scene.add(curls);

  // 胡子尖：毛球 + 红丝带 + 金铃铛
  const tipG = new T.Group(); scene.add(tipG);
  const puff = sphere(tipG, 0, 0, 0, 1, 1, 1, new T.MeshPhysicalMaterial({ color: '#ffffff', map: hair, bumpMap: hair, bumpScale: 2, roughness: .9, sheen: 1, sheenColor: new T.Color('#fff6e6') }), 18);
  const bell = group(tipG, 0, 0, 0); bell.scale.setScalar(1.55);
  const bellM = new T.MeshStandardMaterial({ color: '#f0c04a', metalness: .85, roughness: .22 });
  sphere(bell, 0, .09, 0, .085, .08, .085, bellM, 20);
  const lip = torus(bell, 0, .06, 0, .075, .016, bellM, 20); lip.rotation.x = Math.PI / 2;
  rbox(bell, 0, .06, .075, .012, .05, .012, '#5a3a10', .005, 1);
  sphere(bell, 0, .03, 0, .02, .02, .02, '#5a3a10', 8);
  torus(bell, 0, .18, 0, .02, .007, bellM, 10);
  const bow = group(bell, 0, .19, .02); const ribbon = new T.MeshStandardMaterial({ color: '#d4313b', roughness: .45 });
  for (const s of [-1, 1]) { const l = sphere(bow, s * .05, .01, 0, .05, .028, .016, ribbon, 12); l.rotation.z = s * .4; const t = rbox(bow, s * .03, -.05, 0, .02, .07, .006, ribbon, .003, 1); t.rotation.z = s * .4; }
  sphere(bow, 0, .005, .005, .02, .02, .02, ribbon, 10);
  tipG.traverse(m => { if (m.isMesh) m.castShadow = true; });
  // 抓手光圈
  const ringM = new T.MeshBasicMaterial({ color: '#ffe28a', transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false });
  const ring = new T.Mesh(new T.RingGeometry(.32, .38, 40), ringM); ring.rotation.x = -Math.PI / 2; scene.add(ring);

  const curlMat = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), pv = new T.Vector3();
  let lead = [], obs = [], bud = 10, nSamples = 0, tipInfo = { pos: new T.Vector3(), dir: new T.Vector3(1, 0, 0), w: .2 };
  let bellSwing = 0, bellVel = 0, lastTip = new T.Vector3(), tense = 0, sway = 0;
  const C = [], S = [], F = [], HW = []; // 中心点、预算弧长、贴地程度、半宽

  function setLead(points) { lead = points.map(p => p.clone()); }
  function setLevel(level) { obs = level.obs; }

  // 地板上点到家具/墙的净空（格子单位）
  function clearance(gxv, gyv) {
    let c = Math.min(gxv, W - gxv, gyv < 0 ? 9 : gyv); // 前面没墙
    for (const o of obs) {
      const dx = Math.max(o.x - gxv, 0, gxv - (o.x + o.w)), dy = Math.max(o.y - gyv, 0, gyv - (o.y + o.h));
      c = Math.min(c, Math.hypot(dx, dy));
    }
    return c;
  }

  // path: 格子坐标点列；budget: 当前有效预算（扣过机关伤害）
  function update(path, budget) {
    bud = Math.max(.5, budget);
    // 1) 原始折线：引线（世界坐标）+ 路径
    const raw = lead.map(p => p.clone());
    const leadEnd = raw.length;
    for (const p of path) raw.push(new T.Vector3(p.x - 4.5, 0, p.y - 5));
    // 引线长度（之后算预算弧长时减掉）
    let leadLen = 0; for (let i = 1; i < leadEnd; i++) leadLen += raw[i].distanceTo(raw[i - 1]);
    leadLen += raw[leadEnd - 1].distanceTo(raw[leadEnd]);
    // 2) 等距重采样
    C.length = 0; S.length = 0; let acc = 0, need = 0;
    C.push(raw[0].clone()); S.push(-leadLen);
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], d = a.distanceTo(b); if (d < 1e-6) continue;
      while (need + DS <= acc + d) { need += DS; const t = (need - acc) / d; C.push(a.clone().lerp(b, t)); S.push(need - leadLen); if (C.length >= MAX - 2) break; }
      acc += d; if (C.length >= MAX - 2) break;
    }
    const last = raw[raw.length - 1]; if (C[C.length - 1].distanceTo(last) > .005) { C.push(last.clone()); S.push(acc - leadLen); }
    const n = C.length;
    // 3) 平滑（两端固定），只平滑 x/z，y 单独
    for (let pass = 0; pass < 7; pass++) {
      for (let i = 1; i < n - 1; i++) { const a = C[i - 1], b = C[i], c = C[i + 1]; b.x = (a.x + 2 * b.x + c.x) / 4; b.z = (a.z + 2 * b.z + c.z) / 4; if (S[i] < 0) b.y = (a.y + 2 * b.y + c.y) / 4; }
    }
    // 4) 宽度
    for (let i = 0; i < n; i++) {
      const s = S[i], p = C[i];
      let hw;
      if (s <= 0) hw = ROOT_W / 2 * (1 + .18 * clamp(-s / leadLen, 0, 1) ** 2);
      else hw = (TIP_W + (ROOT_W - TIP_W) * Math.pow(1 - clamp(s / bud, 0, 1), 1.05)) / 2;
      const flat = clamp(1 - p.y / .25, 0, 1);
      if (p.z < 5 && p.y < .05) hw = Math.min(hw, Math.max(.075, clearance(p.x + 4.5, p.z + 5) + .045));
      HW[i] = hw; F[i] = flat;
    }
    // 尖端收拢
    for (let k = 0; k < 4 && n - 1 - k > 0; k++) HW[n - 1 - k] *= .62 + k * .1;
    nSamples = n;
    build();
  }

  const T0 = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), Y = new T.Vector3(0, 1, 0), prevSide = new T.Vector3(1, 0, 0);
  function build() {
    const n = nSamples; let ci = 0, len = 0;
    for (let i = 0; i < n; i++) {
      const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)];
      T0.subVectors(b, a); if (T0.lengthSq() < 1e-10) T0.set(1, 0, 0); T0.normalize();
      side.crossVectors(T0, Y); if (side.lengthSq() < 1e-4) side.copy(prevSide); side.normalize(); prevSide.copy(side);
      up.crossVectors(side, T0).normalize();
      if (i) len += C[i].distanceTo(C[i - 1]);
      const hw = HW[i], flat = F[i], hb = hw * (1 - .38 * flat), s = S[i];
      const cy = flat * hb * .3; // 贴地时中心抬一点让扁底落地
      for (let j = 0; j <= RAD; j++) {
        const th = j / RAD * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
        const lump = 1 + .13 * Math.sin(3 * th + len * 5.2) + .07 * Math.sin(5 * th - len * 9.1 + 1.3) + .05 * Math.sin(len * 17 + j);
        const vy = sn < 0 ? sn * (1 - .78 * flat) : sn;
        const o = (i * (RAD + 1) + j) * 3;
        pos[o] = C[i].x + side.x * hw * c * lump + up.x * hb * vy * lump;
        pos[o + 1] = C[i].y + cy + side.y * hw * c * lump + up.y * hb * vy * lump;
        pos[o + 2] = C[i].z + side.z * hw * c * lump + up.z * hb * vy * lump;
        const u = (i * (RAD + 1) + j) * 2; uv[u] = len / .9; uv[u + 1] = j / RAD;
      }
      // 阴影带
      const so = i * 6, sw = hw * 1.45 + .03, sy = .006 + (1 - flat) * 0;
      spos[so] = C[i].x - side.x * sw; spos[so + 1] = sy; spos[so + 2] = C[i].z - side.z * sw;
      spos[so + 3] = C[i].x + side.x * sw; spos[so + 4] = sy; spos[so + 5] = C[i].z + side.z * sw;
      suv[i * 4] = 0; suv[i * 4 + 1] = 0; suv[i * 4 + 2] = 0; suv[i * 4 + 3] = 1;
      // 小卷毛：固定弧长间隔撒在两侧和顶上（按序号做随机，路径延长时不闪）
      if (i % 2 === 0 && ci < CURLS - 2 && i < n - 3) {
        for (const sd of [-1, 1]) {
          const h = hash(i * 7 + (sd > 0 ? 3 : 0));
          if (h < .4) continue;
          const ang = sd * (.35 + h * .9), cc = Math.cos(ang), ss = Math.sin(ang) * (1 - .3 * flat);
          pv.set(C[i].x + side.x * hw * Math.sin(ang) * .95 + up.x * hb * Math.cos(ang) * .9, C[i].y + cy + up.y * hb * Math.cos(ang) * .9 + side.y * hw * Math.sin(ang) * .95, C[i].z + side.z * hw * Math.sin(ang) * .95 + up.z * hb * Math.cos(ang) * .9);
          e.set(hash(i + 11) * 6.28, hash(i + 23) * 6.28, hash(i * 3 + sd) * 6.28); q.setFromEuler(e);
          const k = (hw / .3) * (.5 + hash(i * 5 + 1) * .35); sc.set(k, k, k);
          curlMat.compose(pv, q, sc); curls.setMatrixAt(ci++, curlMat);
        }
      }
    }
    geom.setDrawRange(0, (n - 1) * RAD * 6);
    geom.attributes.position.needsUpdate = true; geom.attributes.uv.needsUpdate = true;
    geom.computeVertexNormals();
    sgeom.setDrawRange(0, (n - 1) * 6); sgeom.attributes.position.needsUpdate = true; sgeom.attributes.uv.needsUpdate = true;
    curls.count = ci; curls.instanceMatrix.needsUpdate = true;
    // 尖端信息
    const tp = C[n - 1], pp = C[Math.max(0, n - 3)];
    tipInfo.pos.copy(tp); tipInfo.dir.subVectors(tp, pp).setY(0); if (tipInfo.dir.lengthSq() < 1e-6) tipInfo.dir.set(0, 0, -1); tipInfo.dir.normalize();
    tipInfo.w = HW[n - 1];
  }
  const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // 每帧动画：铃铛摆动、光圈、绷紧时抖
  let t = 0;
  function animate(dt, { active, grabbing, taut, hidden }) {
    t += dt;
    const p = tipInfo.pos;
    const moved = p.distanceTo(lastTip); lastTip.copy(p);
    bellVel += (-bellSwing * 60 - bellVel * 6) * dt + Math.min(.6, moved * 4) * (Math.random() < .5 ? -1 : 1) * 6;
    bellSwing += bellVel * dt; bellSwing = clamp(bellSwing, -.7, .7);
    tense = Math.max(0, tense - dt * 2); if (taut) tense = 1;
    const jx = tense ? Math.sin(t * 70) * .025 * tense : 0;
    const pw = Math.max(.1, tipInfo.w * 1.35);
    puff.scale.set(pw, pw * .75, pw); puff.position.set(0, pw * .55, 0);
    tipG.position.set(p.x + jx, p.y, p.z);
    tipG.rotation.y = Math.atan2(tipInfo.dir.x, tipInfo.dir.z);
    bell.position.set(0, pw * .8 + .02, 0); bell.rotation.z = bellSwing; bell.rotation.x = Math.sin(t * 2.1) * .06;
    ring.visible = active && !hidden; tipG.visible = !hidden; mesh.visible = !hidden; smesh.visible = !hidden; curls.visible = !hidden;
    const pulse = grabbing ? 1.15 : 1 + .08 * Math.sin(t * 4);
    ring.position.set(p.x, .02, p.z); ring.scale.setScalar(pulse * (grabbing ? 1.2 : 1));
    ringM.opacity = grabbing ? .95 : .55 + .3 * Math.sin(t * 4);
    ringM.color.set(taut ? '#ff8a6a' : '#ffe28a');
  }
  function ding(strength = 1) { bellVel += (Math.random() < .5 ? -1 : 1) * 8 * strength; }

  return { setLead, setLevel, update, animate, ding, tip: tipInfo, mesh, samples: () => ({ C, S, HW, n: nSamples }) };
}
