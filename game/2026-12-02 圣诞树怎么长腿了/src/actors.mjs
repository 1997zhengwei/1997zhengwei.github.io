// 角色和道具模型：披着树的圣诞老人、门缝里的孩子、打盹的爷爷、打手电的孩子、小猫、小火车、真圣诞树
import { T, mat, add, group, rbox, sphere, cyl, torus, geo, canvasTex, dotTexture, damp, clamp, lerp } from './kit.mjs';

const TAU = Math.PI * 2;
const LIGHT_COLORS = [0xffcf5a, 0xff6a5a, 0x7fd6ff, 0x9dff8a, 0xff9be0];

export function glowSprite(color, size, opacity = 1) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: dotTexture(64, .35), color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.set(size, size, 1); s.renderOrder = 5; return s;
}

// 低多边形、边缘有锯齿的树冠一层
function tierGeo(r, h, seed) {
  return geo(`tier${r},${h},${seed}`, () => {
    const g = new T.ConeGeometry(r, h, 11, 3, false);
    const p = g.attributes.position;
    let k = seed * 9.13;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > h / 2 - 1e-3) continue;
      const a = Math.atan2(z, x), j = Math.sin(a * 11 + seed) * .5 + .5;
      const rr = Math.hypot(x, z), bottom = y < -h / 2 + 1e-3;
      const push = (bottom ? .1 + j * .07 : .03 * Math.sin(k++ * 12.9898) );
      if (rr > 1e-4) { p.setX(i, x * (1 + push / Math.max(.2, r))); p.setZ(i, z * (1 + push / Math.max(.2, r))); }
      if (bottom) p.setY(i, y - j * .07);
    }
    g.computeVertexNormals(); return g;
  });
}

function starGeo(R = .16, r = .07, depth = .05) {
  return geo('star' + R + r, () => {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2); return g;
  });
}

// 给一棵锥形树挂装饰：彩球、小灯、彩带
function decorateTree(parent, tiers, { balls = 10, bulbs = 16, seed = 1, scale = 1, garland = 0xe9c46e } = {}) {
  const lights = [];
  const surf = (u, a) => { // u: 0 底 → 1 顶
    let acc = 0; const total = tiers.length;
    const ti = Math.min(total - 1, Math.floor(u * total)), t = tiers[ti], f = u * total - ti;
    const y = t.y - t.h / 2 + f * t.h * .85, r = t.r * (1 - f * .85) + .02;
    return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  };
  let rnd = seed * 1.7;
  const R = () => (rnd = (rnd * 9301 + 49297) % 233280) / 233280;
  const ballCols = [0xd8433f, 0xe9b949, 0xf2efe6, 0xc23a5b, 0x3f7fd0];
  for (let i = 0; i < balls; i++) {
    const v = surf(.08 + .8 * (i / balls), i * 2.39 + R());
    const b = sphere(parent, v.x, v.y - .02, v.z, .055 * scale, .055 * scale, .055 * scale, mat(ballCols[i % ballCols.length], { roughness: .25, metalness: .35 }), 12);
    b.castShadow = false;
  }
  // 彩带：螺旋绕树
  const pts = [];
  for (let i = 0; i <= 60; i++) { const u = .05 + i / 60 * .82; pts.push(surf(u, u * TAU * 2.6).multiplyScalar(1.03)); }
  const tube = add(parent, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, .018 * scale, 5), mat(garland, { roughness: .35, metalness: .5 }));
  tube.castShadow = false;
  for (let i = 0; i < bulbs; i++) {
    const v = surf(.06 + .86 * (i / bulbs), i * 1.71 + 1).multiplyScalar(1.02);
    const col = LIGHT_COLORS[i % LIGHT_COLORS.length];
    const m = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: .4 });
    const b = add(parent, geo('bulb', () => new T.SphereGeometry(1, 8, 6)), m, v.x, v.y, v.z, false); b.scale.setScalar(.03 * scale);
    const gl = glowSprite(col, .22 * scale, .55); gl.position.copy(v); parent.add(gl);
    lights.push({ m, gl, ph: i * .7, col });
  }
  return lights;
}

// ================= 披着树的圣诞老人 =================
export function makeSantaTree() {
  const root = group(null);
  const legs = group(root), costume = group(root), santa = group(root);
  const tiers = [{ r: .64, h: .78, y: .5 }, { r: .52, h: .68, y: .92 }, { r: .38, h: .56, y: 1.3 }];
  const green = mat(0x2f8552, { flatShading: true, roughness: .9 }), green2 = mat(0x256c43, { flatShading: true, roughness: .9 });
  tiers.forEach((t, i) => add(costume, tierGeo(t.r, t.h, i + 1), i % 2 ? green2 : green, 0, t.y, 0));
  const lights = decorateTree(costume, tiers, { balls: 9, bulbs: 14, seed: 3 });
  const star = add(costume, starGeo(), mat(0xffd25a, { emissive: 0xffb820, emissiveIntensity: .9, roughness: .3, metalness: .4 }), 0, 1.66, 0);
  const starGlow = glowSprite(0xffd27a, .7, .6); starGlow.position.set(0, 1.66, 0); costume.add(starGlow);
  // 树枝缝里露出来的眼睛和白胡子（总是朝向镜头）
  const face = group(costume, 0, 1.0, 0); face.scale.setScalar(1.35);
  const faceFront = group(face, 0, 0, .43);
  const hole = sphere(faceFront, 0, 0, -.03, .2, .12, .05, mat(0x10301f, { roughness: 1 })); hole.castShadow = false;
  const eyes = [-.075, .075].map(x => {
    const e = group(faceFront, x, .01, 0);
    sphere(e, 0, 0, 0, .055, .062, .03, mat(0xffffff, { roughness: .4 }));
    const pupil = sphere(e, 0, -.005, .028, .028, .034, .012, mat(0x161616, { roughness: .3 }));
    const lid = sphere(e, 0, .04, .006, .062, .03, .03, mat(0x2a7348, { roughness: .8 }));
    return { e, pupil, lid };
  });
  const stache = group(faceFront, 0, -.085, .01);
  sphere(stache, -.05, 0, 0, .06, .032, .03, mat(0xf4f1ea, { roughness: 1 }));
  sphere(stache, .05, 0, 0, .06, .032, .03, mat(0xf4f1ea, { roughness: 1 }));
  sphere(stache, 0, .02, .012, .026, .024, .024, mat(0xe27d6b, { roughness: .6 }));

  // 两条腿：红裤子 + 黑靴子 + 白毛边
  const legList = [-.14, .14].map(x => {
    const L = group(legs, x, 0, 0);
    const pant = cyl(L, 0, .43, 0, .09, .1, .64, mat(0xc8312f, { roughness: .8 }), 12);
    const cuff = torus(L, 0, .15, 0, .11, .04, mat(0xf6f2ea, { roughness: 1 }), 14); cuff.rotation.x = Math.PI / 2;
    const boot = rbox(L, 0, .065, .07, .2, .13, .34, mat(0x1d1816, { roughness: .45 }), .06);
    return { L, pant, boot };
  });
  // 藏在里面的圣诞老人（只有被发现时才露出来）
  const coat = mat(0xc8312f, { roughness: .75 }), fur = mat(0xf6f2ea, { roughness: 1 });
  sphere(santa, 0, .62, 0, .34, .36, .32, coat);
  rbox(santa, 0, .55, 0, .66, .07, .62, mat(0x1d1816, { roughness: .5 }), .03).scale.set(1, 1, 1);
  rbox(santa, 0, .55, .3, .1, .08, .04, mat(0xe9c46e, { metalness: .6, roughness: .3 }), .015);
  sphere(santa, 0, 1.0, 0, .2, .2, .19, mat(0xf2c7a5, { roughness: .7 }));
  sphere(santa, 0, .9, .08, .19, .16, .14, fur);                    // 胡子
  sphere(santa, 0, 1.0, .19, .035, .03, .03, mat(0xe27d6b));        // 鼻子
  for (const x of [-.07, .07]) sphere(santa, x, 1.05, .17, .025, .032, .02, mat(0x161616));
  const hat = cyl(santa, 0, 1.25, -.02, .02, .2, .32, coat, 14); hat.rotation.z = .35; hat.position.x = .04;
  torus(santa, 0, 1.13, 0, .18, .045, fur, 16).rotation.x = Math.PI / 2;
  sphere(santa, .17, 1.36, 0, .05, .05, .05, fur);
  const arms = [-1, 1].map(x => {
    const piv = group(santa, x * .28, .82, .05);
    sphere(piv, x * .08, -.14, 0, .1, .2, .1, coat);
    sphere(piv, x * .14, -.32, 0, .07, .07, .07, mat(0xf6f2ea, { roughness: 1 }));
    piv.rotation.z = x * .5; return piv;
  });
  santa.visible = false;

  // 礼物（到终点时放下）
  const gift = makeGift(0xd8433f, 0xe9c46e, .3);
  gift.visible = false; root.add(gift);

  const st = { lift: 0, stride: 0, squash: 0, wobble: 0, look: 0, reveal: 0, t: 0, eyeX: 0 };
  function update(dt, o) {
    st.t += dt;
    const target = o.reveal ? 0 : o.walk ? 1 : 0;
    const prev = st.lift;
    st.lift = damp(st.lift, target, target ? 14 : 26, dt);
    if (prev > .35 && st.lift <= .35) st.squash = 1;           // 落地：扑通一下
    st.squash = damp(st.squash, 0, 7, dt);
    if (o.walk) st.stride += dt * 11 * (o.speedK ?? 1);
    st.wobble = damp(st.wobble, o.wobble || 0, 6, dt);
    const lift = st.lift;
    const bob = o.walk ? Math.abs(Math.sin(st.stride)) * .05 : 0;
    costume.position.y = lift * .62 + bob;
    const sq = st.squash * Math.sin(st.t * 30) * .06;
    costume.scale.set(1 + sq, 1 - sq * 1.4, 1 + sq);
    costume.rotation.z = (o.walk ? Math.sin(st.stride) * .07 : 0) + Math.sin(st.t * 22) * st.wobble * .12;
    costume.rotation.x = o.walk ? .05 : 0;
    // 腿：抬起来才看得到
    legList.forEach((l, i) => {
      const ph = st.stride + i * Math.PI;
      l.L.position.z = o.walk ? Math.sin(ph) * .27 : 0;
      l.L.position.y = o.walk ? Math.max(0, Math.cos(ph)) * .08 : 0;
      l.L.scale.y = .25 + lift * .75; l.L.visible = lift > .04 || o.reveal;
    });
    legs.rotation.y = (o.dir ?? 0) - root.rotation.y;
    // 脸永远朝镜头；被看着的时候眼珠往门的方向瞟
    face.rotation.y = (o.camYaw ?? 0) - root.rotation.y;
    st.eyeX = damp(st.eyeX, o.eyeTo ?? 0, 8, dt);
    const blink = (st.t % 3.7) < .12 ? .15 : 1;
    eyes.forEach(({ e, pupil, lid }) => {
      pupil.position.x = st.eyeX * .016;
      e.scale.y = o.scared ? 1.25 : blink;
      lid.visible = !o.scared && !o.walk;   // 装树的时候眯着眼（假装睡觉）
    });
    // 小灯闪烁
    lights.forEach((l, i) => { const k = .55 + .45 * Math.sin(st.t * 3 + l.ph); l.m.emissiveIntensity = .8 + k * 1.4; l.gl.material.opacity = .25 + k * .4; });
    starGlow.material.opacity = .45 + .2 * Math.sin(st.t * 2.2);
    star.rotation.y = Math.sin(st.t * 1.3) * .4;
    // 被发现：树套飞起来，露出圣诞老人
    st.reveal = damp(st.reveal, o.reveal ? 1 : 0, 6, dt);
    if (o.reveal) {
      if (o.happy) { // 送到了：把树套脱下来放在旁边
        const side = o.away || 1;
        costume.position.set(side * .95 * st.reveal, Math.sin(st.reveal * Math.PI) * .9, -.1 * st.reveal); costume.rotation.z = -side * .12 * st.reveal;
      } else { costume.position.y = st.reveal * 1.75 + Math.sin(st.t * 3) * .04; costume.rotation.z = st.reveal * .5; costume.position.x = st.reveal * .25; }
      santa.visible = true; santa.scale.setScalar(.95 + .05 * Math.sin(st.t * 6)); faceFront.visible = false;
      santa.rotation.y = (o.camYaw ?? 0) - root.rotation.y;
      // 开心：举手挥一挥；被抓：两手一摊
      arms.forEach((a, i) => { const x = i ? 1 : -1; a.rotation.z = o.happy ? x * (2.4 + (i ? Math.sin(st.t * 12) * .35 : 0)) : x * (1.1 + Math.sin(st.t * 4) * .1); });
      santa.position.y = o.happy ? Math.abs(Math.sin(st.t * 6)) * .08 : 0;
      legList.forEach(l => { l.L.scale.y = 1; l.L.visible = true; });
    } else { santa.visible = false; faceFront.visible = true; }
  }
  return { root, update, gift, costume, st };
}

export function makeGift(paper, ribbon, s = .3) {
  const g = group(null);
  rbox(g, 0, s / 2, 0, s, s, s, mat(paper, { roughness: .55 }), .02);
  rbox(g, 0, s / 2, 0, s * .2, s + .01, s + .01, mat(ribbon, { roughness: .35, metalness: .3 }), .01);
  rbox(g, 0, s / 2, 0, s + .01, s + .01, s * .2, mat(ribbon, { roughness: .35, metalness: .3 }), .01);
  for (const r of [-.7, .7]) { const b = torus(g, r * s * .14, s + .04, 0, s * .12, s * .04, mat(ribbon, { roughness: .35, metalness: .3 }), 12); b.rotation.y = Math.PI / 2; b.rotation.x = r * .4; }
  return g;
}

// ================= 真圣诞树（终点） =================
export function makeBigTree() {
  const root = group(null);
  const tiers = [{ r: 1.0, h: 1.0, y: .75 }, { r: .84, h: .9, y: 1.32 }, { r: .64, h: .8, y: 1.86 }, { r: .42, h: .6, y: 2.33 }];
  cyl(root, 0, .18, 0, .2, .26, .36, mat(0x7a4a2c, { roughness: .8 }), 12);
  cyl(root, 0, .12, 0, .4, .36, .24, mat(0xb63a35, { roughness: .6 }), 18);
  const greens = [0x2d7d4d, 0x276f44];
  tiers.forEach((t, i) => add(root, tierGeo(t.r, t.h, i + 7), mat(greens[i % 2], { flatShading: true, roughness: .9 }), 0, t.y, 0));
  const lights = decorateTree(root, tiers, { balls: 18, bulbs: 30, seed: 9, scale: 1.4 });
  const star = add(root, starGeo(.24, .1, .07), mat(0xffd25a, { emissive: 0xffb820, emissiveIntensity: 1.4, roughness: .3, metalness: .4 }), 0, 2.78, 0);
  const starGlow = glowSprite(0xffd27a, 1.4, .8); starGlow.position.set(0, 2.78, 0); root.add(starGlow);
  const glow = new T.PointLight(0xffc27a, 6, 4.5, 1.6); glow.position.set(0, 1.4, .8); root.add(glow);
  // 树下原来就有几份礼物
  [[-.55, .35, 0xe9b949, 0xc23a3a, .3], [.5, .45, 0x3f7fd0, 0xf2efe6, .26], [.05, .7, 0xf2efe6, 0xd8433f, .22]].forEach(([x, z, p, r, s]) => {
    const g = makeGift(p, r, s); g.position.set(x, 0, z); g.rotation.y = x * 2; root.add(g);
  });
  // 地上的目标光圈
  const ring = new T.Mesh(new T.RingGeometry(.95, 1.25, 48), new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: .35, depthWrite: false, blending: T.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .015; root.add(ring);
  const st = { t: 0, joy: 0 };
  function update(dt, o) {
    st.t += dt; st.joy = damp(st.joy, o.joy ? 1 : 0, 3, dt);
    lights.forEach((l, i) => {
      const k = o.joy ? (.5 + .5 * Math.sin(st.t * 9 + i * 1.3)) : (.55 + .45 * Math.sin(st.t * 2.2 + l.ph));
      l.m.emissiveIntensity = .9 + k * (1.4 + st.joy * 2); l.gl.material.opacity = .3 + k * (.35 + st.joy * .4);
      l.gl.scale.setScalar(.31 * (1 + st.joy * .6));
    });
    star.rotation.y = st.t * (.6 + st.joy * 5);
    starGlow.scale.setScalar(1.4 + st.joy * 1.6 + Math.sin(st.t * 3) * .08);
    glow.intensity = 6 + st.joy * 10;
    ring.material.opacity = (.22 + .14 * Math.sin(st.t * 3)) * (1 - st.joy);
    ring.scale.setScalar(1 + .05 * Math.sin(st.t * 3));
  }
  return { root, update, star };
}

// ================= 孩子（门缝 / 手电） =================
const pjTex = c => canvasTex(128, 128, (g, w) => {
  g.fillStyle = c; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(255,255,255,.75)';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { if ((x + y) % 2) continue; g.beginPath(); g.arc(x * 16 + 8, y * 16 + 8, 3, 0, 7); g.fill(); }
});
export function makeKid({ pj = '#4d78c8', cap = 0x3c8f5a, hair = 0x5b3a24, teddy = true } = {}) {
  const root = group(null), body = group(root);
  const pjm = new T.MeshStandardMaterial({ map: pjTex(pj), roughness: .9 });
  add(body, new T.CapsuleGeometry(.2, .32, 6, 14), pjm, 0, .42, 0);
  for (const x of [-.09, .09]) add(body, new T.CapsuleGeometry(.07, .2, 4, 10), pjm, x, .14, 0);
  const head = group(body, 0, .92, 0);
  sphere(head, 0, 0, 0, .23, .22, .22, mat(0xf3cfb0, { roughness: .7 }));
  sphere(head, 0, .07, -.03, .235, .19, .22, mat(hair, { roughness: .9 }));
  const capM = mat(cap, { roughness: .8 });
  const c = cyl(head, -.06, .2, -.02, .01, .2, .36, capM, 12); c.rotation.z = .7; c.position.x = -.14;
  torus(head, 0, .12, -.01, .2, .045, mat(0xf6f2ea, { roughness: 1 }), 16).rotation.x = Math.PI / 2 - .2;
  sphere(head, -.33, .12, -.02, .055, .055, .055, mat(0xf6f2ea, { roughness: 1 }));
  for (const x of [-.13, .13]) sphere(head, x, -.05, .17, .045, .03, .02, mat(0xff9f9a, { roughness: 1, transparent: true, opacity: .7 }));
  const eyes = [-.075, .075].map(x => {
    const e = group(head, x, .0, .19);
    sphere(e, 0, 0, 0, .04, .05, .025, mat(0xffffff, { roughness: .3 }));
    const p = sphere(e, 0, -.004, .02, .026, .034, .012, mat(0x1a1410, { roughness: .2 }));
    return { e, p };
  });
  const mouth = sphere(head, 0, -.1, .2, .03, .015, .01, mat(0x8a3b35));
  let bear = null;
  if (teddy) {
    bear = group(body, .2, .45, .14);
    const bm = mat(0xa8703f, { roughness: 1 });
    sphere(bear, 0, 0, 0, .1, .12, .08, bm); sphere(bear, 0, .15, 0, .08, .075, .07, bm);
    for (const x of [-.06, .06]) sphere(bear, x, .21, 0, .03, .03, .02, bm);
  }
  for (const x of [-1, 1]) { const a = add(body, new T.CapsuleGeometry(.055, .2, 4, 8), pjm, x * .2, .52, .06); a.rotation.z = x * .5; a.rotation.x = -.6; }
  const st = { t: 0, awake: 0, sleepy: 1 };
  function update(dt, o) {
    st.t += dt;
    st.awake = damp(st.awake, o.mode === 'look' ? 1 : o.mode === 'warn' ? .45 : 0, 8, dt);
    const open = o.mode === 'look' ? (o.shock ? 1.35 : 1) : o.mode === 'warn' ? .35 : .08;
    eyes.forEach(({ e, p }) => { e.scale.y = damp(e.scale.y, open, 14, dt); p.position.x = Math.sin(st.t * .9) * .008 + (o.eyeX || 0) * .012; });
    mouth.scale.set(o.shock ? .028 : .03, o.shock ? .045 : .015, .01);
    head.rotation.z = (1 - st.awake) * .18 * Math.sin(st.t * .8) + (o.tilt || 0);
    head.rotation.x = (1 - st.awake) * .15;
    body.position.y = Math.sin(st.t * 2) * .01;
  }
  return { root, update, head, st };
}

// ================= 门（门洞 + 门板 + 走廊的光） =================
export function makeDoor(theme) {
  const root = group(null);
  const W = .92, H = 2.05;
  const frameM = mat(0xf2e6d2, { roughness: .6 });
  rbox(root, -W / 2 - .06, H / 2, .02, .1, H + .1, .14, frameM, .02);
  rbox(root, W / 2 + .06, H / 2, .02, .1, H + .1, .14, frameM, .02);
  rbox(root, 0, H + .06, .02, W + .24, .12, .14, frameM, .02);
  // 走廊：一个亮着暖灯的小盒子
  const hall = group(root, 0, 0, -.62);
  const hallM = new T.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffb55e, emissiveIntensity: .55, roughness: 1, side: T.BackSide });
  const hb = add(hall, new T.BoxGeometry(W + .02, H + .02, 1.2), hallM, 0, H / 2, 0, false); hb.receiveShadow = false;
  const hallLamp = glowSprite(0xffd8a0, 1.4, .0); hallLamp.position.set(0, H - .2, -.2); hall.add(hallLamp);
  // 门板（铰链在左边）
  const hinge = group(root, -W / 2, 0, 0);
  const panelM = mat(theme.door, { roughness: .55 });
  const panel = rbox(hinge, W / 2, H / 2, 0, W, H, .07, panelM, .02);
  for (const [y, h] of [[1.45, .7], [.55, .75]]) rbox(hinge, W / 2, y, .04, W * .7, h, .02, mat(theme.doorInset, { roughness: .55 }), .01);
  sphere(hinge, W - .1, 1.0, .07, .04, .04, .04, mat(0xe9c46e, { metalness: .7, roughness: .25 }));
  // 地上的光楔
  const wedgeTex = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,210,140,1)'); gr.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const wedgeGeo = new T.BufferGeometry();
  wedgeGeo.setAttribute('position', new T.Float32BufferAttribute([-W / 2, 0, 0, W / 2, 0, 0, W * 1.6, 0, 3.2, -W * 1.1, 0, 3.2], 3));
  wedgeGeo.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  wedgeGeo.setIndex([0, 2, 1, 0, 3, 2]);
  const wedge = new T.Mesh(wedgeGeo, new T.MeshBasicMaterial({ map: wedgeTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
  wedge.position.y = .012; wedge.renderOrder = 2; root.add(wedge);
  const light = new T.PointLight(0xffc98a, 0, 5, 1.5); light.position.set(0, 1.6, .5); root.add(light);
  const kid = makeKid({ pj: theme.pj || '#4d78c8', cap: theme.cap || 0x3c8f5a });
  kid.root.position.set(.25, 0, -.45); kid.root.rotation.y = -.15; hall.parent.add(kid.root);
  const st = { open: 0, peek: 0 };
  function update(dt, o) {
    const target = o.mode === 'look' ? 1 : o.mode === 'warn' ? .22 + .05 * Math.sin(o.t * 18) : 0;
    st.open = damp(st.open, target, o.mode === 'look' ? 9 : 6, dt);
    st.peek = damp(st.peek, o.mode === 'look' ? 1 : o.mode === 'warn' ? .3 : 0, 7, dt);
    hinge.rotation.y = -st.open * 1.25;
    wedge.material.opacity = st.open * .55; light.intensity = st.open * 5; hallLamp.material.opacity = .35 + st.open * .4;
    kid.root.position.set(.3 - st.peek * .3, 0, -.5 + st.peek * .32);
    kid.root.rotation.z = -st.peek * .12; kid.root.visible = st.open > .03;
    kid.update(dt, o);
  }
  return { root, update, kid, st, H };
}

// ================= 打盹的爷爷 + 摇椅 =================
const plaid = () => canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#8c3b36'; g.fillRect(0, 0, w, w);
  g.fillStyle = 'rgba(40,60,40,.45)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 8, 0, 10, w); g.fillRect(0, i * 32 + 8, w, 10); }
  g.fillStyle = 'rgba(240,200,120,.35)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 24, 0, 2, w); g.fillRect(0, i * 32 + 24, w, 2); }
}, { repeat: [2, 2] });
export function makeGrandpa() {
  const root = group(null);
  const chair = group(root);
  const fab = new T.MeshStandardMaterial({ map: plaid(), roughness: .95 });
  rbox(chair, 0, .32, 0, 1.0, .3, .9, fab, .1);
  rbox(chair, 0, .95, -.38, 1.0, 1.1, .22, fab, .12);
  for (const x of [-.5, .5]) rbox(chair, x, .55, 0, .2, .5, .9, fab, .09);
  for (const [x, z] of [[-.4, -.35], [.4, -.35], [-.4, .35], [.4, .35]]) cyl(chair, x, .08, z, .04, .03, .16, mat(0x5a3a24), 8);
  const man = group(root, 0, .45, .02);
  const knit = mat(0x6f8a5c, { roughness: 1 });
  sphere(man, 0, .35, 0, .3, .36, .26, knit);
  for (const x of [-.12, .12]) { const l = add(man, new T.CapsuleGeometry(.09, .3, 4, 8), mat(0x4b4f5c), x, .05, .25); l.rotation.x = Math.PI / 2; }
  const blanket = rbox(man, 0, .1, .3, .62, .1, .5, mat(0x3c6ea0, { roughness: 1 }), .05); blanket.rotation.x = .2;
  const head = group(man, 0, .82, .03);
  sphere(head, 0, 0, 0, .21, .21, .2, mat(0xf0c6a4, { roughness: .7 }));
  for (const x of [-1, 1]) sphere(head, x * .18, .0, -.02, .07, .09, .09, mat(0xf2f2f2, { roughness: 1 }));
  sphere(head, 0, -.07, .17, .1, .035, .04, mat(0xf2f2f2, { roughness: 1 }));                // 小胡子
  sphere(head, 0, -.01, .2, .035, .03, .03, mat(0xe8a08a));
  const eyes = [-.07, .07].map(x => {
    const e = group(head, x, .04, .17);
    sphere(e, 0, 0, 0, .032, .036, .02, mat(0xffffff)); sphere(e, 0, 0, .016, .018, .022, .01, mat(0x1a1410));
    const ring = torus(e, 0, 0, .02, .05, .008, mat(0xc9a24a, { metalness: .8, roughness: .2 }), 18);
    return e;
  });
  const glint = glowSprite(0xffffff, .5, 0); glint.position.set(.07, .05, .25); head.add(glint);
  const st = { t: 0, up: 0 };
  function update(dt, o) {
    st.t += dt;
    st.up = damp(st.up, o.mode === 'look' ? 1 : o.mode === 'warn' ? .5 : 0, o.mode === 'look' ? 10 : 5, dt);
    head.rotation.x = (1 - st.up) * .55 - .05; head.rotation.z = (1 - st.up) * .25 * Math.sin(st.t * .6);
    man.position.y = .45 + Math.sin(st.t * (o.mode === 'sleep' ? 1.3 : 2.4)) * .012;
    eyes.forEach(e => { e.scale.y = damp(e.scale.y, o.mode === 'look' ? (o.shock ? 1.4 : 1) : .12, 12, dt); });
    glint.material.opacity = o.mode === 'warn' ? Math.max(0, Math.sin(st.t * 9)) * .9 : 0;
  }
  return { root, update, head };
}

// ================= 被窝堡垒里打手电的孩子 =================
export function makeTorchKid(watcher) {
  const root = group(null);
  const tex = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#4f5fa8'; g.fillRect(0, 0, w, w); g.fillStyle = '#f7e08a';
    for (let i = 0; i < 40; i++) { const x = (i * 71) % w, y = (i * 113) % w; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, r = k % 2 ? 3 : 7; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
  });
  const cloth = new T.MeshStandardMaterial({ map: tex, roughness: .95, side: T.DoubleSide });
  const tent = add(root, new T.ConeGeometry(1.0, 1.5, 4, 1, true), cloth, 0, .75, 0); tent.rotation.y = Math.PI / 4;
  const kid = makeKid({ pj: '#d0614f', cap: 0x2f5f9e, teddy: false });
  kid.root.position.set(.45, 0, .5); kid.root.scale.setScalar(.95); root.add(kid.root);
  const torch = group(kid.root, .12, .55, .2);
  cyl(torch, 0, 0, 0, .04, .035, .22, mat(0x3a3f4a, { metalness: .5, roughness: .35 }), 10).rotation.x = Math.PI / 2;
  const lens = sphere(torch, 0, 0, .11, .045, .045, .01, mat(0xfff6d0, { emissive: 0xfff1b8, emissiveIntensity: 2 }));
  const spot = new T.SpotLight(0xfff0c0, 9, 12, .34, .5, 1.1);
  spot.position.set(0, 0, .1); torch.add(spot); torch.add(spot.target); spot.target.position.set(0, 0, 3);
  // 看得见的光束
  const beamTex = canvasTex(32, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,245,200,0)'); gr.addColorStop(.85, 'rgba(255,245,200,.55)'); gr.addColorStop(1, 'rgba(255,245,200,.9)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const beam = new T.Mesh(new T.ConeGeometry(1, 1, 24, 1, true), new T.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  beam.renderOrder = 4; root.add(beam);
  // 地面上的扇形光（就是判定范围）
  const fanTex = canvasTex(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,240,190,.5)'); gr.addColorStop(.12, 'rgba(255,240,190,.75)'); gr.addColorStop(.75, 'rgba(255,240,190,.6)'); gr.addColorStop(1, 'rgba(255,240,190,.35)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const fanPivot = group(root);
  const fanGeometry = new T.CircleGeometry(watcher.range, 64, -watcher.half, 2 * watcher.half);
  const pool = new T.Mesh(fanGeometry, new T.MeshBasicMaterial({ map: fanTex, color: 0xffffff, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = .02; pool.renderOrder = 3; fanPivot.add(pool);
  const st = { t: 0 };
  const v = new T.Vector3(), w0 = new T.Vector3();
  function update(dt, o) {
    st.t += dt; kid.update(dt, { mode: o.alarm ? 'look' : 'warn', shock: o.shock });
    // o.angle 是地面上的朝向（rules 里 atan2(dz,dx)）；光打在 4 米外的地面
    const a = o.angle, D = 4.2;
    const tx = Math.cos(a) * D, tz = Math.sin(a) * D;
    kid.root.rotation.y = Math.atan2(tx - kid.root.position.x, tz - kid.root.position.z) * .6;
    torch.getWorldPosition(w0); root.worldToLocal(w0);
    spot.target.position.copy(torch.worldToLocal(root.localToWorld(v.set(tx, 0, tz))));
    // 光束锥：从手电指向地面
    const from = w0.clone(), to = new T.Vector3(tx, 0, tz), len = from.distanceTo(to);
    beam.position.copy(from).lerp(to, .5); beam.scale.set(len * Math.tan(o.half) * 1.15, len, len * Math.tan(o.half) * 1.15);
    beam.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), to.clone().sub(from).normalize());
    fanPivot.rotation.y = -a;
    pool.material.opacity = o.alarm ? .85 : .5; beam.material.opacity = o.alarm ? .45 : .3;
    pool.material.color.setHex(o.alarm ? 0xffb0a0 : 0xfff0b8);
  }
  return { root, update, kid };
}

// ================= 小猫 =================
export function makeCat() {
  const root = group(null);
  const cushion = rbox(root, 0, .06, 0, .8, .12, .8, mat(0xb64d5a, { roughness: 1 }), .06);
  const cat = group(root, 0, .12, 0);
  const fur = mat(0x9a9aa6, { roughness: 1 }), belly = mat(0xe9e6e2, { roughness: 1 });
  const body = sphere(cat, 0, .2, -.05, .2, .2, .26, fur);
  sphere(cat, 0, .18, .1, .13, .15, .1, belly);
  const head = group(cat, 0, .43, .14);
  sphere(head, 0, 0, 0, .17, .15, .15, fur);
  sphere(head, 0, -.05, .1, .08, .05, .05, belly);
  for (const x of [-1, 1]) { const e = add(head, new T.ConeGeometry(.06, .12, 4), fur, x * .1, .14, -.01); e.rotation.z = -x * .3; }
  const eyes = [-.065, .065].map(x => {
    const e = group(head, x, .02, .13);
    sphere(e, 0, 0, 0, .035, .04, .015, mat(0xc9e86a, { emissive: 0x3a4a10, emissiveIntensity: .6, roughness: .2 }));
    sphere(e, 0, 0, .012, .01, .032, .008, mat(0x111111));
    return e;
  });
  sphere(head, 0, -.02, .155, .018, .013, .01, mat(0xe8838a));
  const tailPts = []; for (let i = 0; i <= 8; i++) tailPts.push(new T.Vector3(0, 0, 0));
  const tailGroup = group(cat, 0, .1, -.28);
  const segs = [];
  for (let i = 0; i < 7; i++) { const s = sphere(tailGroup, 0, 0, 0, .045, .045, .045, fur, 8); segs.push(s); }
  const paw = sphere(cat, .1, .06, .2, .05, .04, .07, belly);
  const alert = glowSprite(0xffe680, .4, 0); alert.position.set(0, .8, .1); cat.add(alert);
  const st = { t: 0 };
  function update(dt, o) {
    st.t += dt;
    const m = o.meter || 0, swipe = o.swipe || 0;
    const crouch = m > .3 ? Math.min(1, (m - .3) / .7) : 0;
    cat.position.y = .12 - crouch * .05 + (swipe > 0 ? Math.sin((1 - swipe / .7) * Math.PI) * .35 : 0);
    cat.rotation.y = damp(cat.rotation.y, o.face ?? 0, 6, dt);
    cat.position.x = Math.sin(st.t * 30) * crouch * .012;     // 扭屁股
    body.scale.z = .26 * (1 + crouch * .1);
    eyes.forEach(e => e.scale.set(1 + crouch * .4, (st.t % 4.2 < .12 ? .1 : 1) * (1 + crouch * .4), 1));
    segs.forEach((s, i) => {
      const k = i / 6, a = Math.sin(st.t * (2 + crouch * 7) - i * .6) * (.3 + crouch * .5);
      s.position.set(Math.sin(a) * k * .25, k * .32 + Math.cos(a) * .02, -k * .1);
    });
    paw.position.y = .06 + (swipe > 0 ? .3 : 0); paw.position.z = .2 + (swipe > 0 ? .15 : 0);
    alert.material.opacity = crouch * (.5 + .5 * Math.sin(st.t * 12));
  }
  return { root, update };
}

// ================= 小火车 + 轨道 =================
export function makeTrain(tr, carsFn) {
  const root = group(null);
  const rail = mat(0x9aa0aa, { metalness: .7, roughness: .3 }), wood = mat(0x6b4429, { roughness: .9 });
  for (const off of [-.09, .09]) {
    const pts = [];
    for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU; pts.push(new T.Vector3(tr.cx + Math.cos(a) * (tr.rx + off), .03, tr.cz + Math.sin(a) * (tr.rz + off))); }
    const m = add(root, new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 200, .018, 5, true), rail); m.castShadow = false;
  }
  const n = 54, sl = new T.InstancedMesh(new T.BoxGeometry(.32, .025, .07), wood, n), d = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU; d.position.set(tr.cx + Math.cos(a) * tr.rx, .015, tr.cz + Math.sin(a) * tr.rz);
    d.rotation.y = -Math.atan2(Math.sin(a) * tr.rx, Math.cos(a) * tr.rz) ; d.updateMatrix(); sl.setMatrixAt(i, d.matrix);
  }
  sl.receiveShadow = true; root.add(sl);
  const cars = [];
  for (let i = 0; i < tr.cars; i++) {
    const c = group(root);
    if (i === 0) {
      rbox(c, 0, .16, -.05, .26, .16, .48, mat(0x1f6d4a, { roughness: .45 }), .04);
      cyl(c, 0, .26, .06, .1, .1, .32, mat(0xc8312f, { roughness: .4, metalness: .2 }), 14).rotation.x = Math.PI / 2;
      rbox(c, 0, .33, -.17, .26, .22, .18, mat(0xc8312f, { roughness: .4 }), .03);
      cyl(c, 0, .42, .15, .035, .05, .14, mat(0x222222, { roughness: .4 }), 10);
      sphere(c, 0, .27, .23, .04, .04, .02, mat(0xffe9a0, { emissive: 0xffd36a, emissiveIntensity: 2 }));
      const bell = sphere(c, 0, .4, .02, .035, .035, .035, mat(0xe9c46e, { metalness: .8, roughness: .2 }));
      c.userData.bell = bell;
    } else {
      rbox(c, 0, .14, 0, .26, .12, .44, mat(i % 2 ? 0x2f5f9e : 0xc8312f, { roughness: .45 }), .03);
      const g = makeGift(i % 2 ? 0xe9b949 : 0xf2efe6, i % 2 ? 0xc23a3a : 0x2f8552, .16); g.position.set(0, .2, -.05); c.add(g);
    }
    for (const z of [-.14, .14]) for (const x of [-.14, .14]) { const w = cyl(c, x, .06, z, .055, .055, .03, mat(0xe9c46e, { metalness: .7, roughness: .3 }), 12); w.rotation.z = Math.PI / 2; }
    cars.push(c);
  }
  const smoke = [];
  for (let i = 0; i < 8; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: dotTexture(64, .5), color: 0xeeeeee, transparent: true, opacity: 0, depthWrite: false })); root.add(s); smoke.push({ s, life: 0 }); }
  let puffT = 0, si = 0;
  function update(dt, u, o = {}) {
    const list = carsFn(tr, u);
    list.forEach((p, i) => { cars[i].position.set(p.x, 0, p.z); cars[i].rotation.y = p.dir; cars[i].position.y = Math.abs(Math.sin(u * 300 + i)) * .008; });
    puffT -= dt;
    if (puffT <= 0) { puffT = .28; const s = smoke[si++ % smoke.length]; s.life = 1; s.s.position.set(list[0].x, .55, list[0].z); }
    smoke.forEach(s => { if (s.life <= 0) return; s.life -= dt * .9; s.s.position.y += dt * .35; s.s.scale.setScalar(.12 + (1 - s.life) * .3); s.s.material.opacity = Math.max(0, s.life) * .5; });
    if (cars[0].userData.bell) cars[0].userData.bell.rotation.z = o.ring ? Math.sin(performance.now() * .05) * .6 : 0;
  }
  return { root, update, cars };
}

// ================= 饼干和牛奶 =================
export function makeCookies() {
  const root = group(null);
  const plate = cyl(root, 0, .02, 0, .2, .17, .03, mat(0xf6f2ea, { roughness: .3 }), 20);
  const ck = mat(0xc98a4b, { roughness: .9 }), chip = mat(0x3a2418);
  for (const [x, z, y] of [[-.06, .03, .05], [.07, -.02, .05], [0, .01, .08]]) {
    const c = cyl(root, x, y, z, .075, .075, .025, ck, 14); c.rotation.x = (x * 3);
    for (let k = 0; k < 3; k++) sphere(root, x + Math.cos(k * 2.1) * .035, y + .015, z + Math.sin(k * 2.1) * .035, .012, .008, .012, chip, 6);
  }
  const glass = cyl(root, .18, .1, .1, .05, .045, .2, mat(0xffffff, { roughness: .1, transparent: true, opacity: .55 }), 14);
  cyl(root, .18, .08, .1, .044, .04, .15, mat(0xfaf8f2, { roughness: .5 }), 14);
  const glow = glowSprite(0xffe7a0, .7, .35); glow.position.y = .15; root.add(glow);
  return { root, glow };
}
