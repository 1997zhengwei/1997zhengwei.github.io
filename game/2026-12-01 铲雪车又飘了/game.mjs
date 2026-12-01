// 铲雪车又飘了 · 无尽下山：画面、操作、车库升级、单局流程
import {T, clamp, mix, rng, mat, model, group, box, rod, sphere, cylinder, cone, halo, pine, cottage, lamp, present, lightString,
  plowTruck, createSnowField, batchStatic, createParticles, makeFlakes, createWorld, steerInput, snowman} from './kit.mjs';
import {HALF, K, SLOPE, UPGRADES, MAX_LV, PAINTS, ZONES, RAMP_L, RAMP_H, totalLevel, stats, makeWorld, createRun, begin, stepRun, meters, bot} from './rules.mjs';
import {createDriveAudio} from './sound.mjs';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SAVE = 'snowplow-endless-v1';
const audio = createDriveAudio(params.has('silent'));
const gfx = createWorld($('view'), {bg: 0x0b1733, fog: [26, 62]});
const {scene, camera} = gfx;
const truck = plowTruck(scene);
truck.origin.scale.setScalar(K);
const parts = createParticles(scene, 1300);
const flakesCalm = makeFlakes(130), flakesStorm = makeFlakes(280); flakesStorm.forEach(f => { f.v *= 1.8; });

// —— 存档：最远米数、礼物、升级等级 ——
const save = (() => {
  try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && typeof s === 'object') return {best: s.best | 0, bank: s.bank | 0, up: Object.fromEntries(UPGRADES.map(u => [u.id, clamp(s.up?.[u.id] | 0, 0, MAX_LV)]))}; } catch {}
  return {best: 0, bank: 0, up: Object.fromEntries(UPGRADES.map(u => [u.id, 0]))};
})();
if (params.has('rich')) save.bank = Math.max(save.bank, 999);
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} };

// —— 大雪球 ——
const ballMesh = (() => {
  const g = new T.IcosahedronGeometry(1, 4), p = g.attributes.position, R = rng(9);
  for (let i = 0; i < p.count; i++) { const k = 1 + (R() - .5) * .08; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({color: 0xf4f9ff, roughness: .85, flatShading: true}));
  m.castShadow = true; m.scale.setScalar(3.3); scene.add(m); return m;
})();

let W, track, field, run, segs = new Map(), seed = 1, downs = [];
// 下冲路段按 z 占一条横带；带子边上 14 米渐变过去
function zoneW(z) {
  for (const d of downs) if (z > d.z0 - 14 && z < d.z1 + 14) return {type: d.type, w: clamp(Math.min(z - d.z0 + 14, d.z1 + 14 - z) / 14)};
  return {type: 'forest', w: 0};
}
const natural = (x, z) => {
  const zw = zoneW(z), noise = Math.sin(x * .21) * .6 + Math.cos(z * .17 + x * .05) * .5;
  let h = -W.height(z) + noise * (zw.type === 'lake' ? 1 - zw.w * .95 : zw.type === 'village' ? 1 - zw.w * .6 : 1);
  if (zw.type === 'canyon') h += zw.w * (8.5 + Math.sin(x * .5 + z * .3) * 1.6 + Math.sin(z * .9) * .7);
  if (zw.type === 'lake') h -= zw.w * .2;
  return h;
};
const crack = (x, z) => Math.abs(Math.sin(x * .35 + z * .21 + Math.sin(z * .07) * 3) * Math.sin(x * .13 - z * .4)) < .035;
const ROAD = {forest: [0x5d6f88, 0x9cb0c8], jump: [0x5d6f88, 0x9cb0c8], village: [0x7a6f7e, 0xc0a998], lake: [0x7cc3e4, 0xbfe8f7], mud: [0x8a6748, 0xa5825f], canyon: [0x63aed4, 0xa6dcf0]};
const nearRamp = s => W.ramps.some(r => s > r.s - 2 && s < r.s + RAMP_L + 1.5);
function base(x, z) {
  const {p, d} = track.nearest(x, z);
  if (!p) return natural(x, z);
  if (d <= HALF + .4) return p.y;
  if (W.onBridge(p.s)) return p.y - 7;
  const t = clamp((d - HALF - .4) / 3.2), e = t * t * (3 - 2 * t), nat = natural(x, z);
  return mix(p.y, nat, e) + (nat > p.y ? e * .8 : 0);
}
function ground(x, z) {
  const {p, d, side} = track.nearest(x, z);
  if (!p || d > HALF + .15) {
    const zw = zoneW(z);
    if (zw.w > .5) {
      if (zw.type === 'lake') return crack(x, z) ? 0x4d8fb8 : 0xa4d4ec;
      if (zw.type === 'mud') return (Math.sin(x * 1.7) * Math.cos(z * 1.3) > .5) ? 0x5a4636 : 0x6e5a48;
      if (zw.type === 'canyon') return (Math.sin(x * 2.1 + z * .7) > .7) ? 0x8fe3ff : 0x4f9cc8;
      if (zw.type === 'village') return 0x7b8aa0;
    }
    return d < HALF + 1 ? 0x5a6b80 : 0x6c7f96;
  }
  if (W.onBridge(p.s)) return Math.floor(p.s / .55) % 2 ? 0x7a5236 : 0x664328;
  const zt = W.zoneAt(p.s).type;
  if (zt === 'mud' && W.mudAt(p.s, side)) return 0x3b2a1d;
  if (zt === 'forest' && W.onIce(p.s)) return d > HALF - .45 ? 0xbfe8f7 : 0x86cbe8;
  if (zt === 'lake' && crack(x, z)) return 0x5d9fc6;
  if (zt === 'jump' && nearRamp(p.s)) return 0xeef6ff;
  const c = ROAD[zt]; return d > HALF - .45 ? c[1] : c[0];
}
function offFill(x, z) {
  const zw = zoneW(z), snow = .55 + .1 * Math.sin(x * .9 + z * .4);
  if (zw.type === 'lake') return mix(snow, .02 + Math.max(0, Math.sin(x * .31) * Math.cos(z * .27) - .3) * .4, zw.w);
  if (zw.type === 'mud') return mix(snow, .03 + Math.max(0, Math.sin(x * .4 + z * .2) * Math.cos(x * .23)) * .35, zw.w);
  if (zw.type === 'canyon') return mix(snow, .04 + Math.max(0, Math.sin(x * .8 - z * .3)) * .1, zw.w);
  return snow;
}
function snowFill(x, z) {
  const {p, d, side} = track.nearest(x, z);
  if (!p) return offFill(x, z);
  if (d <= HALF) {
    if (p.s < 4) return 0;
    if (W.onBridge(p.s)) return .2;
    const zt = W.zoneAt(p.s).type;
    if (zt === 'lake') return .05;
    if (zt === 'mud') return W.mudAt(p.s, side) ? 0 : .07 + .03 * Math.sin(x * 1.3) * Math.cos(z * 1.1);
    if (zt === 'canyon') return .22;
    if (zt === 'jump' && nearRamp(p.s)) return .02;
    if (W.onIce(p.s)) return .12;
    return (zt === 'village' ? .3 : .36) + .06 * Math.sin(x * .7) * Math.cos(z * .9);
  }
  if (W.onBridge(p.s)) return 0;
  return offFill(x, z);
}
function farColor(x, z) {
  const zw = zoneW(z);
  if (zw.w < .5) return 0xdfe9f6;
  return {lake: 0xa9d6ec, mud: 0x8d7b6c, canyon: 0x6fbde0, village: 0xd7e0ee, jump: 0xdfe9f6}[zw.type];
}

// —— 新的一条山（每局换一条） ——
function newMountain() {
  seed = (Math.random() * 1e6) | 0;
  W = makeWorld(seed); track = W.track; downs = W.zones.filter(z => z.type !== 'forest');
  if (field) field.dispose();
  for (const g of segs.values()) g.removeFromParent();
  segs.clear();
  const b = track.bounds;
  field = createSnowField(scene, {x0: b.x0 - 18, z0: b.z0 - 14, w: b.x1 - b.x0 + 36, d: b.z1 - b.z0 + 30, cell: .32, texel: .2, maxSnow: 1.25,
    base, ground, fill: snowFill, farColor, keep: (x, z) => track.nearest(x, z).d < HALF + 8});
}

// —— 布景按 100 米一段生成，走过就回收 ——
const beamMat = new T.MeshBasicMaterial({color: 0xffd36b, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false});
const SEG = 100, candy = [mat(0xd8283a, .45), mat(0xffffff, .45)];
const outerSide = s => { const p = track.at(s), l = natural(p.x + p.nx * (HALF + 3), p.z + p.nz * (HALF + 3)), r = natural(p.x - p.nx * (HALF + 3), p.z - p.nz * (HALF + 3)); return {side: l < r ? 1 : -1, drop: Math.abs(l - r)}; };
const zt = s => W.zoneAt(s).type;
const roadSide = (s, o) => { const p = track.at(s); return [p.x + p.nx * o, p.z + p.nz * o, p]; };
const iceMat = mat(0x8fe3ff, .18, .1, 1.1), iceDeep = mat(0x4fb7e6, .2, .1, .5), mudMat = mat(0x5e3d22, .08, .25), bark = mat(0x4a3626, .9), rock = mat(0x6b625a, .85);
const flagMats = [mat(0xd8283a, .5, 0, .6), mat(0xffffff, .5, 0, .3)];
const rockGeo = new T.DodecahedronGeometry(1, 0), crystalGeo = new T.OctahedronGeometry(1, 0);
function crystal(root, x, y, z, s, R) {
  const c = group(root, x, y, z);
  for (let i = 0; i < 3; i++) { const m = model(c, crystalGeo, i ? iceDeep : iceMat, (R() - .5) * s * .8, s * (.7 + i * .1), (R() - .5) * s * .8, s * .35, s * (1 - i * .2), s * .35); m.rotation.set((R() - .5) * .5, R() * 3, (R() - .5) * .5); }
  return c;
}
function bareTree(root, x, y, z, h, R) {
  const t = group(root, x, y, z);
  model(t, cylinder, bark, 0, h / 2, 0, .12, h, .12);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + R(), yy = h * (.45 + i * .13); rod(t, bark, [0, yy, 0], [Math.cos(a) * h * .3, yy + h * .22, Math.sin(a) * h * .3], .05); }
  return t;
}
function flagPole(root, x, y, z, i, h = 1.6) {
  model(root, cylinder, mat(0xeeeeee, .5), x, y + h / 2, z, .04, h, .04);
  box(root, flagMats[i % 2], x, y + h - .18, z, .05, .3, .45, .01);
}
function rampMesh(root, r) {
  // 楔形跳台：贴着路面，从 r.s 抬到 r.s+RAMP_L
  const w = HALF - .2, a = track.at(r.s), b = track.at(r.s + RAMP_L), v = [];
  const P = (q, o, h) => [q.x + q.nx * o, q.y + h, q.z + q.nz * o];
  const A0 = P(a, -w, .02), A1 = P(a, w, .02), B0 = P(b, -w, .02), B1 = P(b, w, .02), T0 = P(b, -w, RAMP_H), T1 = P(b, w, RAMP_H);
  const tri = (...q) => q.forEach(t => v.push(...t));
  tri(A0, T0, A1); tri(A1, T0, T1); tri(B0, B1, T0); tri(T0, B1, T1); tri(A0, B0, T0); tri(A1, T1, B1);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  const m = new T.Mesh(geo, mat(0xeef6ff, .5)); m.castShadow = m.receiveShadow = true; root.add(m);
  for (let i = 0; i < 5; i++) { const t = (i + .5) / 5, q = track.at(r.s + RAMP_L * t); const st = box(root, mat(i % 2 ? 0xffffff : 0xd8283a, .45, 0, .3), q.x, q.y + RAMP_H * t + .03, q.z, 2 * w - .2, .06, RAMP_L / 5 * .9, .02); st.rotation.order = 'YXZ'; st.rotation.y = q.yaw; st.rotation.x = -Math.atan2(RAMP_H, RAMP_L); }
  for (const sd of [-1, 1]) {
    const [x, z] = roadSide(r.s + RAMP_L, sd * (HALF + .5));
    model(root, cylinder, mat(0xffc94d, .5), x, b.y + 1.6, z, .1, 3.2, .1);
    halo(group(root, x, b.y + 3.3, z), 0xffd36b, 1.6, 0, .8);
  }
  lightString(root, P(a, -(HALF + .5), 0), P(a, HALF + .5, 0), 4.6, .8);
}
function buildSegment(k) {
  const s0 = k * SEG, s1 = Math.min(track.length - 1, s0 + SEG), R = rng(seed + k * 131);
  const g = group(scene), stat = group(g);
  for (let s = Math.max(2, s0); s < s1; s += 2.4) {
    if (W.onBridge(s) || W.onBridge(s + 2.4)) continue;
    const z0t = zt(s);
    if (z0t === 'lake' || z0t === 'canyon') continue;
    const {side, drop} = outerSide(s);
    if (drop < 1.2) continue;
    const p = track.at(s), q = track.at(s + 2.4), o = HALF + .45;
    const x = p.x + p.nx * o * side, z = p.z + p.nz * o * side, x2 = q.x + q.nx * o * side, z2 = q.z + q.nz * o * side;
    if (z0t === 'mud') { model(stat, cylinder, bark, x, p.y + .45, z, .09, .9, .09); rod(stat, bark, [x, p.y + .7, z], [x2, q.y + .7, z2], .06); continue; }
    for (let i = 0; i < 4; i++) model(stat, cylinder, candy[i % 2], x, p.y + .18 + i * .2, z, .1, .2, .1);
    rod(stat, candy[0], [x, p.y + .62, z], [x2, q.y + .62, z2], .07);
    rod(stat, candy[1], [x, p.y + .36, z], [x2, q.y + .36, z2], .05);
  }
  for (const br of W.bridges) if (br.s0 >= s0 && br.s0 < s1) {
    for (let s = br.s0; s <= br.s1; s += 1.1) { const p = track.at(s); for (const sd of [-1, 1]) box(stat, mat(0x5a3a24, .8), p.x + p.nx * (HALF + .1) * sd, p.y - .25, p.z + p.nz * (HALF + .1) * sd, .3, .45, 1.15, .04).rotation.y = p.yaw; }
    for (const s of [br.s0, br.s1, (br.s0 + br.s1) / 2]) {
      const p = track.at(s);
      for (const sd of [-1, 1]) {
        const x = p.x + p.nx * (HALF + .2) * sd, z = p.z + p.nz * (HALF + .2) * sd;
        model(stat, cylinder, mat(0x4a301f, .85), p.x + p.nx * (HALF - .3) * sd, p.y - 3.6, p.z + p.nz * (HALF - .3) * sd, .3, 7, .3);
        model(stat, cylinder, mat(0x4a301f), x, p.y + .65, z, .07, 1.4, .07);
        model(stat, sphere, mat(0xffd27a, .4, 0, 2), x, p.y + 1.4, z, .12);
        halo(group(g, x, p.y + 1.4, z), 0xffc46b, 1.1, 0, .7);
      }
    }
    const m = track.at((br.s0 + br.s1) / 2);
    const river = model(g, new T.PlaneGeometry(1, 1), mat(0x6fb8d8, .15, .1, .4), m.x, m.y - 6.8, m.z);
    river.rotation.set(-Math.PI / 2, 0, -m.yaw + Math.PI / 2); river.scale.set(30, 14, 1);
  }
  for (let s = s0 + 12; s < s1; s += 17) { if (W.onBridge(s) || !['forest', 'jump'].includes(zt(s))) continue; const p = track.at(s), {side} = outerSide(s); lamp(stat, p.x - p.nx * (HALF + 1.2) * side, p.y, p.z - p.nz * (HALF + 1.2) * side, 2.8); }
  if (s0 > 20) { const s = s0 + 50; if (!W.onBridge(s) && zt(s) === 'forest') { const p = track.at(s); lightString(stat, [p.x + p.nx * (HALF + .5), p.y, p.z + p.nz * (HALF + .5)], [p.x - p.nx * (HALF + .5), p.y, p.z - p.nz * (HALF + .5)], 4.3, 1); } }
  // 两侧：松树（松林/小镇/跳台），冰湖上零星小树，泥路是秃树和石头，峡谷是冰晶
  for (let i = 0; i < 55; i++) {
    const s = s0 + R() * SEG, p = track.at(s), sd = R() < .5 ? 1 : -1, o = HALF + 3 + R() * 18, t = zt(s);
    const x = p.x + p.nx * o * sd + (R() - .5) * 3, z = p.z + p.nz * o * sd + (R() - .5) * 3, near = track.nearest(x, z);
    if (near.d < HALF + 2.4 || (near.p && W.onBridge(near.p.s) && near.d < HALF + 10)) continue;
    const y = base(x, z);
    if (t === 'lake') { if (o > HALF + 12 && R() < .18) pine(stat, x, y + .15, z, 1.2 + R(), false, i); }
    else if (t === 'mud') { if (R() < .55) bareTree(stat, x, y, z, 2.4 + R() * 2, R); else model(stat, rockGeo, rock, x, y + .2, z, .5 + R() * .7, .4 + R() * .4, .5 + R() * .6).rotation.y = R() * 3; }
    else if (t === 'canyon') { if (R() < .6) crystal(stat, x, y, z, .8 + R() * 1.4, R); }
    else if (t === 'village' && o < HALF + 9) continue;
    else pine(stat, x, y + .15, z, 1.6 + R() * 1.7, R() < (t === 'village' ? .5 : .1), i);
  }
  // —— 各分区的专属布景 ——
  for (let s = Math.max(4, s0); s < s1; s += 1) {
    const t = zt(s);
    if (t === 'village' && Math.round(s) % 14 === 0) { // 小镇：两边小房子，路上挂彩灯
      for (const sd of [-1, 1]) {
        if (R() < .2) continue;
        const o = sd * (HALF + 5 + R() * 2), [x, z, p] = roadSide(s, o), near = track.nearest(x, z);
        if (near.d < HALF + 3.6) continue;
        cottage(stat, x, base(x, z), z, 3 + R() * .8, 2.6 + R() * .5, [0xc9564a, 0x3f7f6a, 0xd9a54a, 0x5b6fb0, 0xb56aa8][Math.floor(R() * 5)], Math.atan2(p.x - x, p.z - z));
      }
      if (Math.round(s) % 28 === 0) { const p = track.at(s); lightString(stat, [p.x + p.nx * (HALF + .4), p.y, p.z + p.nz * (HALF + .4)], [p.x - p.nx * (HALF + .4), p.y, p.z - p.nz * (HALF + .4)], 4.6, .9); }
      if (Math.round(s) % 14 === 7) for (const sd of [-1, 1]) { const [x, z, p] = roadSide(s, sd * (HALF + 1.1)); lamp(stat, x, p.y, z, 2.6); }
    } else if (t === 'lake' && Math.round(s) % 9 === 0) { // 冰湖：两边插小旗标出路
      for (const sd of [-1, 1]) { const [x, z, p] = roadSide(s, sd * (HALF + .7)); flagPole(stat, x, p.y, z, Math.round(s / 9) + (sd > 0 ? 1 : 0)); }
      if (Math.round(s) % 45 === 0) { const sd = R() < .5 ? 1 : -1, [x, z, p] = roadSide(s, sd * (HALF + 10 + R() * 8)); cottage(stat, x, base(x, z), z, 2, 1.8, 0x8a5a3c, Math.atan2(p.x - x, p.z - z)); }
    } else if (t === 'mud' && Math.round(s) % 26 === 0) { // 泥路：偶尔一盏灯
      const p = track.at(s), {side} = outerSide(s); lamp(stat, p.x - p.nx * (HALF + 1.2) * side, p.y, p.z - p.nz * (HALF + 1.2) * side, 2.6);
    } else if (t === 'canyon') {
      if (Math.round(s) % 5 === 0) for (const sd of [-1, 1]) { const o = sd * (HALF + 2.2 + R() * 2.5), [x, z] = roadSide(s, o); crystal(stat, x, base(x, z) - .2, z, 1 + R() * 1.6, R); }
      if (Math.round(s) % 34 === 0) { // 冰拱门，挂冰锥
        const p = track.at(s), L = [p.x + p.nx * (HALF + 4), p.y, p.z + p.nz * (HALF + 4)], Rr = [p.x - p.nx * (HALF + 4), p.y, p.z - p.nz * (HALF + 4)], pts = [];
        for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new T.Vector3(mix(L[0], Rr[0], u), p.y + 6 + Math.sin(u * Math.PI) * 9, mix(L[2], Rr[2], u))); }
        model(stat, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 20, .55, 6, false), mat(0xbfefff, .15, .1, .35));
        for (let i = 3; i <= 13; i += 2) { const q = pts[i]; model(stat, cone, iceMat, q.x, q.y - 1, q.z, .22, 1.6, .22).rotation.x = Math.PI; }
        halo(group(g, p.x, p.y + 14, p.z), 0x8fe3ff, 6, 0, .35);
      }
    }
  }
  for (const m of W.mud) if (m.s >= s0 && m.s < s1) { // 泥坑：亮亮的湿泥
    const [x, z, p] = roadSide(m.s, m.off), pd = model(stat, new T.CircleGeometry(1, 20), mudMat, x, p.y + .04, z, m.w / 2, m.len / 2, 1);
    pd.rotation.order = 'YXZ'; pd.rotation.y = p.yaw; pd.rotation.x = -Math.PI / 2;
  }
  for (const r of W.ramps) if (r.s >= s0 && r.s < s1) rampMesh(stat, r);
  // 里程碑拱门：每 500 米
  for (let m = 500; m < track.length; m += 500) if (m + 3 >= s0 && m + 3 < s1) {
    const p = track.at(m + 3), a = group(stat, p.x, p.y, p.z); a.rotation.y = p.yaw + Math.PI / 2;
    for (const sd of [-1, 1]) { model(a, cylinder, mat(0xffc94d, .5), 0, 2, sd * (HALF + .6), .16, 4, .16); model(a, sphere, mat(0xffd27a, .4, 0, 2), 0, 4.05, sd * (HALF + .6), .14); }
    lightString(a, [0, 0, -(HALF + .6)], [0, 0, HALF + .6], 4, .7);
    for (let i = 0; i < 7; i++) box(a, mat([0xd8283a, 0x2f9c6b, 0xf6c24f][i % 3], .6), 0, 3.35 - Math.sin(i / 6 * Math.PI) * .45, -HALF + i * HALF / 3, .05, .38, .42, .02);
  }
  for (const Z of downs) if (Z.type === 'village' && Z.s0 + 60 >= s0 && Z.s0 + 60 < s1) { // 小镇广场大圣诞树
    const {side} = outerSide(Z.s0 + 60), [x, z] = roadSide(Z.s0 + 60, -side * (HALF + 8));
    pine(stat, x, base(x, z), z, 7.5, true, 3); for (let i = 0; i < 5; i++) present(stat, x + Math.cos(i * 1.3) * 2, base(x, z), z + Math.sin(i * 1.3) * 2, [0xe2474b, 0x3aa58f, 0xf5b840][i % 3], 0xffd36b, 1.2);
  }
  if (k === 0) { // 起点：小木屋和大树
    const p = track.at(5);
    cottage(stat, p.x - 6, p.y, p.z - 8, 3.2, 2.6, 0xc9564a, 0); pine(stat, p.x + 4, p.y, p.z - 9, 5, true, 2);
  }
  batchStatic(stat);
  // 礼物、雪人（会动、会消失，不合并）
  const dyn = group(g);
  run.gifts.forEach((gf, i) => {
    if (gf.s < s0 || gf.s >= s1 || gf.got) return;
    const p = track.at(gf.s), holder = group(dyn, p.x + p.nx * gf.off, p.y + .75 + (gf.h || 0), p.z + p.nz * gf.off);
    const box = present(holder, 0, 0, 0, [0xe2474b, 0x3aa58f, 0xf5b840, 0x5b8fe0][i % 4], 0xffd36b, 1.35); box.rotation.y = i;
    halo(holder, 0xffd36b, 3.2, .5, .6);
    if (!gf.h) model(holder, cylinder, beamMat, 0, 3, 0, .16, 6, .16); else halo(holder, 0xff9ee0, 4.2, .5, .5);
    gf.mesh = holder; gf.box = box; gf.baseY = p.y + .75 + (gf.h || 0); gf.t = i;
  });
  run.snowmen.forEach(m => {
    if (m.s < s0 || m.s >= s1 || !m.alive) return;
    const p = track.at(m.s), x = p.x + p.nx * m.off, z = p.z + p.nz * m.off;
    if (m.kind === 'hole') { // 冰窟窿：黑水洞 + 白冰边 + 小红旗
      const h = group(dyn, x, p.y + .05, z);
      model(h, new T.CircleGeometry(1.15, 24), mat(0x0a2236, .08, .2), 0, 0, 0).rotation.x = -Math.PI / 2;
      model(h, new T.TorusGeometry(1.2, .16, 8, 24), mat(0xe8f6ff, .5), 0, .02, 0).rotation.x = -Math.PI / 2;
      model(h, cylinder, mat(0xeeeeee, .5), 1.5, .8, 0, .04, 1.6, .04); box(h, flagMats[0], 1.5, 1.45, .2, .04, .32, .42, .01);
      m.mesh = h;
    } else if (m.kind === 'crystal') m.mesh = crystal(dyn, x, p.y, z, 1.25, rng(m.s * 13 | 0));
    else m.mesh = snowman(dyn, x, p.y + .3, z, 1.15, p.yaw + Math.PI);
    m.x = x; m.z = z; m.y = p.y;
  });
  segs.set(k, g);
}
function streamSegments() {
  const cur = Math.floor(run.s / SEG);
  let built = 0;
  for (let k = Math.max(0, cur - 1); k <= cur + 2; k++) if (!segs.has(k) && k * SEG < track.length && built < 1) { buildSegment(k); built++; }
  for (const [k, g] of segs) if (k < cur - 1 || k > cur + 3) { g.removeFromParent(); segs.delete(k); }
}

// —— 车库 ——
function renderGarage() {
  $('g-best').textContent = save.best; $('g-bank').textContent = save.bank;
  const tl = totalLevel(save.up), paint = [...PAINTS].reverse().find(p => tl >= p.at), next = PAINTS.find(p => p.at > tl);
  $('g-paint').innerHTML = `<i style="background:#${paint.color.toString(16).padStart(6, '0')}"></i>涂装：${paint.name}` + (next ? `<small>装备总等级 ${tl}，再升 ${next.at - tl} 级解锁「${next.name}」</small>` : '<small>全部涂装已解锁</small>');
  const ups = $('ups'); ups.innerHTML = '';
  for (const u of UPGRADES) {
    const lv = save.up[u.id], cost = u.cost[lv], max = lv >= MAX_LV, el = document.createElement('div'); el.className = 'up';
    el.innerHTML = `<span class="ic">${u.icon}</span><div><strong>${u.name} <em>Lv.${lv}</em></strong><p>${u.desc}</p><div class="pips">${Array.from({length: MAX_LV}, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>`;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'buy' + (max ? ' max' : '');
    b.textContent = max ? '满级' : '🎁 ' + cost; b.disabled = max || save.bank < cost;
    b.onclick = () => {
      if (save.up[u.id] >= MAX_LV || save.bank < cost) return;
      const before = totalLevel(save.up);
      save.bank -= cost; save.up[u.id]++; store(); audio.cue('checkpoint'); renderGarage();
      ups.children[UPGRADES.indexOf(u)]?.classList.add('flash-buy'); applyLooks();
      const unlocked = PAINTS.find(p => p.at > before && p.at <= totalLevel(save.up));
      if (unlocked) { audio.cue('perfect'); $('g-paint').classList.remove('new'); void $('g-paint').offsetWidth; $('g-paint').classList.add('new'); }
    };
    el.append(b); ups.append(el);
  }
}
const paintMats = [];
truck.body.traverse(m => { if (m.isMesh && m.material.color && m.material.color.getHex() === 0xce3443) paintMats.push(m.material); });
function applyLooks() { // 大雪铲升级后铲子变宽；涂装按装备总等级
  truck.body.children.forEach(m => { if (m.userData.blade) m.scale.x = 1 + save.up.plow * .06; });
  const tl = totalLevel(save.up), paint = [...PAINTS].reverse().find(p => tl >= p.at);
  for (const m of new Set(paintMats)) m.color.setHex(paint.color);
}
truck.body.children.filter(m => Math.abs(m.position.z - 1.78) < .05 || Math.abs(m.position.z - 1.76) < .05).forEach(m => { m.userData.blade = true; });
function showGarage() { $('result').hidden = true; $('hud').hidden = true; $('pads').hidden = true; renderGarage(); $('garage').hidden = false; }
$('go').onclick = () => { $('garage').hidden = true; startRun(); };
$('f-garage').onclick = () => { newRun(); showGarage(); };
$('f-again').onclick = () => { newRun(); startRun(); };
$('sound').onclick = () => { audio.toggle(); $('sound').style.opacity = audio.muted ? .45 : 1; };
const input = steerInput($('stage'), () => {});

// —— 单局 ——
const view = {slip: 0, wobble: 0, shake: 0, coast: 0, danger: 0, fog: 0};
const cam = {p: new T.Vector3(), look: new T.Vector3()};
let carX = 0, carY = 0, carZ = 0, carYaw = 0, overAt = 0;
function newRun() {
  newMountain();
  run = createRun(W, save.up);
  const at = params.get('at'), Zat = at && W.zones.find(z => z.type === at);
  if (Zat) { run.s = Zat.s0 - 25; run.zone = W.zoneAt(run.s).i; run.nextMile = Math.ceil(meters(run) / 500 + .01) * 500; run.ball.nextAt = meters(run) + 140; }
  view.slip = view.wobble = view.shake = view.coast = view.danger = 0; view.pitch = 0; overAt = 0; ballFall = null; lookBack = 0; ballMesh.visible = false;
  $('combo').hidden = true; $('warn').hidden = true; $('alarm').style.opacity = 0; $('zone').hidden = true;
  ambC.setHex(0x0b1733); ambN = 26; ambF = 62;
  placeTruck(0);
  const q = track.at(run.s); cam.p.set(carX - q.tx * 11, carY + 7, carZ - q.tz * 11); cam.look.set(carX, carY, carZ);
  for (let i = 0; i < 40; i++) field.ensure(carX, carZ, 70, 4);
  streamSegments(); streamSegments(); streamSegments();
}
function startRun() {
  if (run.phase !== 'ready') return;
  // The mountain is already visible behind the garage while the player shops.
  run.st = stats(save.up);
  run.hearts = run.st.hearts;
  $('hud').hidden = false; $('pads').hidden = false; $('best-line').textContent = '最远 ' + save.best + ' 米';
  begin(run); audio.enter(); renderHearts();
}

function popText(text, x, y, z, bad = false) {
  const v = new T.Vector3(x, y, z).project(camera);
  if (v.z > 1) return;
  const el = document.createElement('div'); el.className = 'pop' + (bad ? ' bad' : ''); el.textContent = text;
  el.style.left = (v.x + 1) / 2 * innerWidth + 'px'; el.style.top = (1 - v.y) / 2 * innerHeight + 'px';
  document.body.append(el); setTimeout(() => el.remove(), 1000);
}
function flash() { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = .85; requestAnimationFrame(() => { f.style.transition = 'opacity .7s'; f.style.opacity = 0; }); }
function firework(x, y, z) { const c = [0xffd36b, 0xff6f61, 0x7fe3c4, 0x8fb6ff, 0xff9ee0][Math.floor(Math.random() * 5)]; parts.spray(x, y, z, 0, 2, 0, 40, .09, 6, c, 1.3); audio.cue('firework'); }

function placeTruck(dt) {
  const q = track.at(run.s), x = q.x + q.nx * run.off, z = q.z + q.nz * run.off;
  const aim = run.drift * .55 * (Math.sign(run.steer) || 0) + run.steer * .12 + clamp(run.offV * .05, -.3, .3);
  view.slip = mix(view.slip, aim, 1 - Math.exp(-8 * dt));
  view.wobble = Math.max(0, view.wobble - dt * 1.6);
  carYaw = q.yaw + view.slip + Math.sin(run.t * 30) * view.wobble * .25; carX = x; carZ = z; carY = q.y + run.h;
  const grade = (track.at(run.s + 1.2).y - track.at(run.s - 1.2).y) / 2.4;
  let pitch = -Math.atan(grade);
  if (run.air) pitch -= Math.atan((run.air.vy - 20 * run.air.t) / Math.max(6, run.v)) * .7;
  else if (run.h > 0) pitch -= Math.atan(RAMP_H / RAMP_L);
  view.pitch = mix(view.pitch || 0, pitch, 1 - Math.exp(-10 * dt));
  truck.origin.position.set(x, carY, z); truck.origin.rotation.order = 'YXZ'; truck.origin.rotation.y = carYaw; truck.origin.rotation.x = view.pitch;
  truck.body.rotation.z = -view.slip * .12; truck.body.position.y = Math.abs(Math.sin(run.t * 21)) * .03 * (run.v / 12);
  for (const w of truck.wheels) w.rotation.x += run.v * dt / .38;
  truck.brush.rotation.x += dt * 16;
  truck.beaconGlow.material.opacity = .35 + .3 * Math.sin(performance.now() / 110);
}

function handle(events) {
  for (const e of events) {
    if (e.type === 'crash') {
      view.wobble = e.outer ? 1 : .5; view.shake = e.outer ? .55 : .25;
      popText(e.outer ? '撞护栏！' : '蹭到雪墙', carX, carY + 2.5, carZ, true);
      if (e.combo) popText('连击断了', carX, carY + 3.4, carZ, true);
      parts.spray(carX, carY + .8, carZ, 0, 5, 0, 40, .14, 3, e.outer ? 0xff6b6b : 0xffffff, .8); audio.cue('bump');
    } else if (e.type === 'snowman') {
      const m = e.m;
      if (m.kind === 'hole') { parts.spray(m.x, m.y + .4, m.z, 0, 7, 0, 60, .16, 3, 0x6fc3ff, 1.1); popText('掉进冰窟窿！', carX, carY + 2.6, carZ, true); audio.cue('splash'); }
      else if (m.kind === 'crystal') { if (m.mesh) m.mesh.visible = false; parts.spray(m.x, m.y + 1, m.z, 0, 7, 0, 70, .2, 4, 0x8fe3ff, 1.1); popText('撞碎冰晶！', carX, carY + 2.6, carZ, true); audio.cue('snowman'); }
      else { if (m.mesh) { m.mesh.visible = false; field.pile(m.x, m.z, .5, .9); parts.spray(m.x, m.y + 1.2, m.z, 0, 7, 0, 70, .2, 4, 0xffffff, 1.1); } popText('撞飞雪人！', carX, carY + 2.6, carZ, true); audio.cue('snowman'); }
      view.wobble = .8; view.shake = .5;
    } else if (e.type === 'gift') {
      const g = e.g; if (g.mesh) { g.mesh.visible = false; const p = g.mesh.position; parts.spray(p.x, p.y + .6, p.z, 0, 6, 0, 30, .12, 3, 0xffd36b, 1); popText('🎁 +1', p.x, p.y + 1.6, p.z); }
      audio.cue('gift');
    } else if (e.type === 'perfect') { popText('完美过弯！', carX, carY + 3, carZ); audio.cue('perfect'); }
    else if (e.type === 'combo') { $('combo').classList.remove('bump'); void $('combo').offsetWidth; $('combo').classList.add('bump'); audio.cue('combo', e.n - 1); }
    else if (e.type === 'mile') { popText(e.m + ' 米！' + (e.heal ? ' ❤+1' : ''), carX, carY + 3.4, carZ); renderHearts(); for (let i = 0; i < 4; i++) setTimeout(() => firework(carX + (Math.random() - .5) * 14, carY + 7, carZ + (Math.random() - .5) * 14), i * 220); }
    else if (e.type === 'fall') { flash(); popText('掉下木桥！', carX, carY + 2, carZ, true); audio.cue('fall'); view.shake = .6; }
    else if (e.type === 'ballStart') { popText('大雪球冲下来了！', carX, carY + 3, carZ, true); audio.cue('caught'); view.shake = .35; lookBack = performance.now(); lookMs = 1100; }
    else if (e.type === 'ballFall') {
      const p = track.at(e.s), sp = run.ball.v;
      ballFall = {x: p.x, y: p.y + 3.1, z: p.z, vx: p.tx * sp * .35 + p.nx * e.side * 10, vy: 5, vz: p.tz * sp * .35 + p.nz * e.side * 10 + 6, t: 0};
      parts.spray(p.x, p.y + 2, p.z, p.nx * e.side * 6, 6, p.nz * e.side * 6, 60, .2, 4, 0xffffff, 1.2);
      setTimeout(() => popText('大雪球滚下山啦！🎁+1', carX, carY + 3.2, carZ), 250); audio.cue('fall');
      lookBack = performance.now(); lookMs = 1500;
    }
    else if (e.type === 'hurt') { hurtFlash(); renderHearts(); }
    else if (e.type === 'zone') showZone(e.zone);
    else if (e.type === 'mud') { view.wobble = .45; view.shake = .2; parts.spray(carX, carY + .5, carZ, 0, 5, 0, 40, .16, 2.5, 0x5a3b22, .9); audio.cue('mud'); }
    else if (e.type === 'launch') { audio.cue('launch'); parts.spray(carX, carY + .3, carZ, 0, 4, 0, 30, .12, 2, 0xffffff, .8); }
    else if (e.type === 'land') { view.shake = .45; view.wobble = .3; parts.spray(carX, carY + .4, carZ, 0, 6, 0, 70, .18, 4, 0xffffff, 1); popText('飞跃！', carX, carY + 3, carZ); audio.cue('land'); }
    else if (e.type === 'over') { overAt = performance.now(); onOver(e.why); }
  }
  events.length = 0;
}

let ballFall = null, lookBack = 0, lookMs = 1500;
// 回头看雪球滚下山：约 1.5 秒，期间放慢到一半，转回来再恢复
const LOOK_MS = 1500;
function lookAmount(now) { if (!lookBack) return 0; const t = (now - lookBack) / lookMs; if (t >= 1) { lookBack = 0; return 0; } return Math.min(1, t / .18, (1 - t) / .25); }
// 进入新路段：中间上方大字（图标 + 名字 + 一句玩法）
const ZONE_TIP = {village: '礼物多', lake: '冰面打滑', mud: '泥坑会减速', jump: '冲上跳台飞起来', canyon: '冰道加速'};
function showZone(Z) {
  if (Z.type === 'forest') return;
  const el = $('zone'), info = ZONES[Z.type];
  el.innerHTML = `<span>${info.icon}</span><b>${info.name}</b><small>${ZONE_TIP[Z.type]}</small>`;
  el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(showZone.t); showZone.t = setTimeout(() => { el.hidden = true; }, 2600);
  audio.cue('zone');
}
function renderHearts() { $('hearts').textContent = '❤'.repeat(Math.max(0, run.hearts)) + '♡'.repeat(Math.max(0, run.st.hearts - run.hearts)); }
function hurtFlash() { const a = $('alarm'); a.style.transition = 'none'; a.style.opacity = .9; requestAnimationFrame(() => { a.style.transition = 'opacity .6s'; a.style.opacity = 0; }); }
function onOver(why) {
  const summit = why === 'summit', r = run.result, record = r.meters > save.best;
  save.bank += r.gifts; if (record) save.best = r.meters; store();
  if (summit) { audio.cue('jingle'); } else { flash(); view.shake = 1; audio.cue('caught'); }
  setTimeout(() => {
    $('f-tag').textContent = summit ? '一路冲到了山脚！' : why === 'ball' ? '被大雪球追上了' : '铲雪车撞坏了';
    $('f-dist').textContent = r.meters; $('f-record').hidden = !record;
    const Z = W.zoneAt(run.s), info = ZONES[Z.type]; $('f-zone').textContent = info.icon + ' ' + info.name;
    $('f-gift').textContent = '+' + r.gifts; $('f-crash').textContent = r.crashes; $('f-combo').textContent = '×' + (1 + r.best);
    const remaining = UPGRADES.filter(u => save.up[u.id] < MAX_LV);
    let hint = '装备已满级，挑战最远纪录！';
    if (remaining.length) {
      const cheapest = Math.min(...remaining.map(u => u.cost[save.up[u.id]]));
      hint = save.bank >= cheapest ? `🎁 ${save.bank}，够升级了！回车库变强` : `🎁 ${save.bank}，再攒 ${cheapest - save.bank} 个就能升级`;
    }
    $('f-hint').textContent = hint;
    $('result').hidden = false; $('pads').hidden = true;
    if (record) audio.cue('perfect');
  }, summit ? 2600 : 1400);
}

// 各分区的夜色：颜色、雾近、雾远
const AMB = {forest: [0x0b1733, 26, 62], village: [0x1f1a3d, 24, 60], lake: [0x123252, 30, 84], mud: [0x181a24, 22, 56], canyon: [0x07384a, 22, 60], jump: [0x0d1f42, 30, 78]};
const ambC = new T.Color(0x0b1733), tmpC = new T.Color();
let ambN = 26, ambF = 62;
const cab = new T.Vector3(), forward = new T.Vector3(), roadAim = new T.Vector3();
function framePortraitTruck() {
  cab.set(carX, carY + 1.1, carZ);
  forward.subVectors(cab, camera.position);
  const distance = forward.length();
  forward.normalize();
  // Reserve space for the bumper and the plow even when the truck is broadside.
  const tanHalfFov = Math.tan(camera.fov * Math.PI / 360);
  const halfWidthAngle = Math.atan(tanHalfFov * camera.aspect);
  const minDistance = 3.4 / Math.sin(halfWidthAngle * .68);
  if (distance < minDistance) camera.position.copy(cab).addScaledVector(forward, -minDistance);

  // Look into the approaching bend, within a window around the cab. The same
  // window follows the cab when the cinematic camera looks back at a snowball.
  roadAim.subVectors(cam.look, camera.position);
  const cabYaw = Math.atan2(forward.x, forward.z);
  const turn = Math.atan2(roadAim.x, roadAim.z) - cabYaw;
  const yawLimit = halfWidthAngle * .20;
  const yaw = cabYaw + clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -yawLimit, yawLimit);
  const cabPitch = Math.asin(clamp(forward.y, -1, 1));
  const roadPitch = Math.atan2(roadAim.y, Math.hypot(roadAim.x, roadAim.z));
  const pitch = clamp(roadPitch, cabPitch - Math.atan(tanHalfFov * .22), cabPitch + Math.atan(tanHalfFov * .39));
  roadAim.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(roadAim.add(camera.position));
}
// —— 主循环 ——
let acc = 0, last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (run) {
    const steer = run.phase === 'play' ? input.steer : 0;
    if (run.phase === 'play' && !document.hidden) {
      acc += dt * (1 - .55 * lookAmount(now));
      while (acc >= 1 / 60 && run.phase === 'play') { stepRun(run, steer, 1 / 60); acc -= 1 / 60; handle(run.events); }
    }
    step(dt, steer, now);
  }
  gfx.render(); requestAnimationFrame(frame);
}
function step(dt, steer, now) {
  placeTruck(dt);
  field.ensure(carX, carZ, 70, 2);
  streamSegments();
  const st = run.st, fx = Math.sin(carYaw), fz = Math.cos(carYaw), rx = fz, rz = -fx;
  let got = run.phase === 'play' ? field.plow(carX + fx * 1.95 * K, carZ + fz * 1.95 * K, fx, fz, st.plow, .9 * K) : 0;
  if (run.phase === 'play' && run.drift > .3) got += field.plow(carX - fx * 1.5 * K, carZ - fz * 1.5 * K, fx, fz, (2.4 + run.drift * 1.4) * K, 1.1 * K);
  if (got > .002) {
    for (const sd of [-1, 1]) {
      field.pile(carX + fx * 1.5 * K + rx * sd * (st.plow / 2 + .7), carZ + fz * 1.5 * K + rz * sd * (st.plow / 2 + .7), got * .4, .6);
      parts.spray(carX + fx * 2.5 + rx * sd * 1.8, carY + .7, carZ + fz * 2.5 + rz * sd * 1.8, rx * sd * 4 + fx * run.v * .5, 4.5, rz * sd * 4 + fz * run.v * .5, Math.min(9, 2 + got * 40), .11, 1.2);
    }
    if (run.drift > .3) parts.spray(carX - fx * 1.6, carY + .4, carZ - fz * 1.6, -rx * view.slip * 7, 3.5, -rz * view.slip * 7, Math.min(8, 1 + got * 30), .1, 1.5);
    audio.sweep(Math.round(got * 30), run.drift);
  }
  if (run.inMud && run.phase === 'play' && Math.random() < .7) for (const sd of [-1, 1]) parts.spray(carX - fx * 1.2 * K + rx * sd * .9, carY + .3, carZ - fz * 1.2 * K + rz * sd * .9, rx * sd * 2 - fx * 2, 3.5, rz * sd * 2 - fz * 2, 3, .12, 1.2, 0x4a3020, .7);
  audio.tick(dt, run.drift, run.v / 10, run.ball.state === 'chase' && run.s - run.ball.s < 16);
  // 礼物：雪一铲开就冒出来
  // 礼物浮在雪面上转圈、上下晃，远远就能看见
  for (const g of run.gifts) {
    if (!g.mesh || !g.mesh.visible || g.got) continue;
    g.t += dt; const p = g.mesh.position;
    if (g.s - run.s < 12 && run.st.magnet) { const q = track.at(g.s); p.x = q.x + q.nx * g.off; p.z = q.z + q.nz * g.off; }
    p.y = g.baseY + Math.sin(g.t * 3) * .18; g.box.rotation.y += dt * 1.8;
  }
  // 大雪球
  const b = run.ball, bp = track.at(Math.max(0, b.s));
  if (b.state === 'chase') { ballMesh.position.set(bp.x, bp.y + 3.1, bp.z); ballMesh.rotation.x += (b.v || 0) * dt / 3.3; ballMesh.rotation.y = bp.yaw; ballMesh.visible = true; }
  else if (ballFall) {
    // 冲出护栏：先飞出去，落到山坡上再一路往下滚
    const f = ballFall; f.t += dt; f.vy -= 22 * dt; f.vz += 6 * dt;
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    const gy = base(f.x, f.z) + 3.1;
    if (f.y < gy) { if (f.vy < -6) parts.spray(f.x, gy - 2.5, f.z, 0, 5, 0, 30, .22, 4, 0xffffff, 1); f.y = gy; f.vy = Math.abs(f.vy) * .25; }
    ballMesh.position.set(f.x, f.y, f.z); ballMesh.rotation.x += 6 * dt; ballMesh.visible = f.t < 4 && camera.position.distanceTo(ballMesh.position) > 5;
    if (f.t > 4) ballFall = null;
  } else ballMesh.visible = false;
  if (b.state === 'chase' && b.s > 0 && run.phase === 'play') { field.plow(bp.x, bp.z, bp.tx, bp.tz, 8, 2.4); if (Math.random() < .6) parts.spray(bp.x - bp.tx * 2, bp.y + .5, bp.z - bp.tz * 2, 0, 3, 0, 4, .2, 3); }
  const chasing = b.state === 'chase', gap = run.s - b.s, danger = chasing && run.phase === 'play' ? clamp(1 - (gap - 5) / 24) : run.phase === 'over' && run.result?.why === 'ball' ? 1 : 0;
  audio.rumble(run.phase === 'play' ? danger : 0);
  $('warn').hidden = !(danger > .35 && run.phase === 'play');
  $('alarm').style.opacity = run.phase === 'play' ? danger * .55 : 0;
  // 终点（极少见）放烟花
  if (run.phase === 'over' && run.result?.summit && Math.random() < .15) firework(carX + (Math.random() - .5) * 16, carY + 7, carZ + (Math.random() - .5) * 16);
  field.update();
  // 镜头：被追上时转身看大雪球压过来
  const portrait = gfx.aspect < 1, speed = run.v;
  view.danger = mix(view.danger, danger, 1 - Math.exp(-3 * dt));
  let back = (9.5 + speed * .2) * (portrait ? 1.25 : 1) + view.danger * 2.5, high = (6 + speed * .1) * (portrait ? 1.5 : 1) + view.danger * 8;
  const hy = track.at(run.s).yaw + view.slip * .35;
  let target = new T.Vector3(carX - Math.sin(hy) * back, carY + high, carZ - Math.cos(hy) * back);
  const look = track.at(run.s + (portrait ? 12 : 8));
  let lookV = new T.Vector3(look.x, look.y + .5, look.z);
  if (run.phase === 'over' && overAt) {
    const t = clamp((now - overAt) / 1200), a = hy + Math.PI * .55 * t;
    target = new T.Vector3(carX - Math.sin(a) * 12, carY + 12, carZ - Math.cos(a) * 12);
    lookV = new T.Vector3(carX, carY + 1.2, carZ);
  }
  const lb = run.phase === 'play' ? lookAmount(now) : 0;
  if (lb > 0 && ballMesh.visible) {
    const bpos = ballMesh.position, away = new T.Vector3(carX - bpos.x, 0, carZ - bpos.z).normalize();
    target.lerp(new T.Vector3(carX + away.x * 5, carY + 10, carZ + away.z * 5), lb);
    lookV.lerp(bpos.clone(), lb);
  }
  cam.p.lerp(target, 1 - Math.exp(-(lb > 0 ? 7 : 4) * dt)); cam.look.lerp(lookV, 1 - Math.exp(-(lb > 0 ? 8 : 5) * dt));
  view.shake = Math.max(0, view.shake - dt * 1.4);
  const sh = view.shake + (run.phase === 'play' ? danger * .12 : 0);
  camera.position.copy(cam.p).add(new T.Vector3((Math.random() - .5) * sh, (Math.random() - .5) * sh, 0));
  camera.fov = 50 + speed * .8 + run.combo * 1.5; camera.updateProjectionMatrix();
  if (portrait && run.phase === 'play') framePortraitTruck();
  else camera.lookAt(cam.look);
  // 暴风雪路段：雾变浓、雪变密
  view.fog = mix(view.fog, W.inStorm(run.s) ? 1 : 0, 1 - Math.exp(-1.2 * dt));
  const amb = AMB[W.zoneAt(run.s).type], ka = 1 - Math.exp(-1.4 * dt);
  ambC.lerp(tmpC.setHex(amb[0]), ka); ambN = mix(ambN, amb[1], ka); ambF = mix(ambF, amb[2], ka);
  scene.fog.near = mix(ambN, 13, view.fog); scene.fog.far = mix(ambF, 40, view.fog);
  scene.fog.color.copy(ambC).lerp(tmpC.setHex(0x1d2a4c), view.fog); scene.background.copy(scene.fog.color);
  gfx.moon.position.set(carX - 8, carY + 18, carZ - 6); gfx.moon.target.position.set(carX, carY, carZ);
  parts.update(dt, view.fog > .5 ? flakesStorm : flakesCalm, {x: carX, y: carY, z: carZ});
  // HUD
  $('dist').textContent = meters(run); $('gifts').textContent = run.found;
  const gapN = Math.max(0, Math.round(gap)); $('gap').hidden = !chasing || run.phase !== 'play'; $('gap-n').textContent = gapN; $('gap').classList.toggle('hot', gapN < 18);
  $('combo').hidden = run.combo < 1 || run.phase !== 'play'; $('combo-n').textContent = '×' + (1 + run.combo);
  $('pad-l').classList.toggle('on', steer > 0); $('pad-r').classList.toggle('on', steer < 0);
  // 新手提示：前 300 米、还没玩过几局时告诉你往哪边打
  const cue = $('cue');
  if (save.best < 400 && run.phase === 'play' && run.s < 320) {
    const k = track.at(run.s + 2 + run.v * .35).k, now2 = track.at(run.s).k, dir = Math.abs(k) > .05 ? Math.sign(k) : Math.abs(now2) > .05 ? Math.sign(now2) : 0;
    if (dir && Math.sign(steer) !== dir) { cue.hidden = false; cue.className = 'cue press'; cue.textContent = dir > 0 ? '◀ 往左打，甩过去！' : '往右打，甩过去！ ▶'; }
    else cue.hidden = true;
  } else cue.hidden = true;
}

// —— 启动 ——
newRun();
applyLooks();
if (params.has('go')) { startRun(); } else showGarage();
requestAnimationFrame(frame);
if (params.has('qa')) window.__plow = {bot, get run() { return run; }, get W() { return W; }, startRun, newRun, showGarage, save, input, get field() { return field; }};
