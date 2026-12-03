// 礼物（收集品）和 6 种机关的 3D 模型
import { T, add, rbox, sphere, cyl, torus, mat, geo, group, canvasTex, dotTexture, dyn, mergeInto } from './kit.mjs';
import { hazardPos, hazardDir, laserOn } from './rules.mjs';
import { blob } from './props.mjs';

const glossy = c => mat(c, { roughness: .35 });
const goldM = () => geo('goldPaper', () => new T.MeshStandardMaterial({ color: '#f2c14e', metalness: .85, roughness: .22 }));
const ink = () => mat('#241612', { roughness: .25 });
const wx = p => p.x - 4.5, wz = p => p.y - 5;

// ---------- 礼物 ----------
function paperTex(color, k) {
  return geo('paper' + color + k, () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.32)';
    if (k % 3 === 0) for (let y = 8; y < h; y += 22) for (let x = (y / 22 % 2) * 11 + 6; x < w; x += 22) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
    else if (k % 3 === 1) { g.save(); g.rotate(-.6); for (let x = -h; x < w * 2; x += 20) g.fillRect(x, -h, 7, h * 3); g.restore(); }
    else for (let y = 12; y < h; y += 30) for (let x = (y / 30 % 2) * 15 + 10; x < w; x += 30) { g.save(); g.translate(x, y); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, s = i % 2 ? 2.5 : 6; g.lineTo(Math.cos(a) * s, Math.sin(a) * s); } g.fill(); g.restore(); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }));
}
function bow(p, y, ribbon, s = 1) {
  const b = group(p, 0, y, 0); b.scale.setScalar(s);
  for (const k of [-1, 1]) { const l = add(b, geo('bowLoop', () => new T.TorusGeometry(.07, .028, 10, 18)), ribbon, k * .07, .05, 0); l.rotation.set(0, Math.PI / 2 * .15 * k, k * .55); l.scale.set(1, 1, .55); }
  sphere(b, 0, .03, 0, .04, .035, .04, ribbon, 12);
  for (const k of [-1, 1]) { const t = rbox(b, k * .05, -.01, .04, .03, .006, .12, ribbon, .003, 1); t.rotation.y = k * .5; }
  return b;
}
export function makeGift(g) {
  const root = new T.Group(); root.position.set(wx(g), 0, wz(g));
  const bob = group(root, 0, 0, 0);
  const paper = g.gold ? goldM() : new T.MeshStandardMaterial({ map: paperTex(g.color, g.shape + g.id), roughness: .5 });
  const ribbon = g.gold ? mat('#d4313b', { roughness: .35 }) : mat(g.shape % 2 ? '#f3d06a' : '#fff6e2', { roughness: .32, metalness: g.shape % 2 ? .4 : 0 });
  const s = g.gold ? 1.38 : 1.22;
  let top;
  switch (g.shape) {
    case 1: rbox(bob, 0, .27, 0, .3, .54, .3, paper, .03, 2); rbox(bob, 0, .27, 0, .31, .54, .07, ribbon, .01, 1); rbox(bob, 0, .27, 0, .07, .54, .31, ribbon, .01, 1); top = .54; break;
    case 2: cyl(bob, 0, .15, 0, .24, .24, .3, paper, 28); cyl(bob, 0, .31, 0, .255, .255, .06, paper, 28); torus(bob, 0, .15, 0, .245, .02, ribbon, 28).rotation.x = Math.PI / 2; rbox(bob, 0, .17, 0, .06, .35, .52, ribbon, .01, 1); top = .34; break;
    case 3: rbox(bob, 0, .12, 0, .56, .24, .42, paper, .03, 2); rbox(bob, 0, .12, 0, .57, .245, .07, ribbon, .01, 1); rbox(bob, 0, .12, 0, .07, .245, .43, ribbon, .01, 1); top = .24; break;
    case 4: cyl(bob, 0, .25, 0, .17, .17, .5, paper, 24); torus(bob, 0, .36, 0, .172, .02, ribbon, 24).rotation.x = Math.PI / 2; torus(bob, 0, .14, 0, .172, .02, ribbon, 24).rotation.x = Math.PI / 2; top = .5; break;
    case 5: sphere(bob, 0, .24, 0, .26, .24, .26, paper, 26); add(bob, geo('pouchNeck', () => new T.ConeGeometry(.1, .16, 16)), paper, 0, .5, 0).rotation.x = Math.PI; torus(bob, 0, .43, 0, .07, .022, ribbon, 14).rotation.x = Math.PI / 2; top = .5; break;
    default: rbox(bob, 0, .2, 0, .42, .4, .42, paper, .03, 2); rbox(bob, 0, .2, 0, .43, .405, .07, ribbon, .01, 1); rbox(bob, 0, .2, 0, .07, .405, .43, ribbon, .01, 1); top = .4;
  }
  bow(bob, top, ribbon, g.gold ? 1.15 : 1);
  bob.scale.setScalar(s);
  bob.traverse(m => { if (m.isMesh) m.castShadow = true; }); mergeInto(bob);
  // 脚下光圈
  const ringM = new T.MeshBasicMaterial({ map: dotTexture(64, .35), color: g.gold ? '#ffd24a' : '#fff0b8', transparent: true, opacity: g.gold ? .75 : .5, blending: T.AdditiveBlending, depthWrite: false });
  const ring = new T.Mesh(geo('giftGlow', () => new T.PlaneGeometry(1, 1)), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; ring.scale.setScalar(g.gold ? 1.5 : 1.2); root.add(ring);
  const sh = blob(root, 0, 0, .55, .55, .45);
  root.userData = { g, bob, ring, ringM, top: top * s, sh, phase: g.id * 1.3, s };
  return root;
}
export function animateGift(m, t, dt) {
  const u = m.userData;
  if (u.pop) { u.pop -= dt; const k = Math.max(0, u.pop / .25); u.bob.scale.setScalar(u.s * (1 + (1 - k) * .4) * k); if (u.pop <= 0) m.visible = false; return; }
  if (!m.visible) return;
  u.bob.position.y = .06 + Math.sin(t * 2.4 + u.phase) * .04;
  u.bob.rotation.y = Math.sin(t * .9 + u.phase) * .35;
  u.ringM.opacity = (u.g.gold ? .6 : .38) + Math.sin(t * 3 + u.phase) * .15;
}

// ---------- 机关 ----------
function laneDecal(h, color, width, dash) {
  const a = { x: wx(h.a), z: wz(h.a) }, b = { x: wx(h.b), z: wz(h.b) }, len = Math.hypot(b.x - a.x, b.z - a.z) + .9;
  const tex = canvasTex(32, 256, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.fillStyle = color; if (dash) for (let y = 0; y < hh; y += 32) g.fillRect(w * .3, y, w * .4, 18); else { g.globalAlpha = .55; g.fillRect(0, 0, w, hh); } }, { repeat: [1, len / .9] });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  const m = new T.Mesh(new T.PlaneGeometry(width, len), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .9 }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z) + Math.PI; m.position.set((a.x + b.x) / 2, .009, (a.z + b.z) / 2);
  return m;
}

function buildTrain() {
  const g = new T.Group();
  const body = group(g, 0, 0, 0);
  const boilerM = glossy('#2f8a5a');
  const boiler = cyl(body, 0, .2, .08, .12, .12, .36, boilerM, 20); boiler.rotation.x = Math.PI / 2;
  torus(body, 0, .2, -.03, .122, .015, goldM(), 20); torus(body, 0, .2, .2, .122, .015, goldM(), 20);
  cyl(body, 0, .2, .265, .1, .1, .03, glossy('#2a2a30'), 18).rotation.x = Math.PI / 2;
  sphere(body, 0, .22, .285, .035, .035, .02, mat('#fff4c0', { emissive: '#ffd56a', emissiveIntensity: 2 }), 10);
  const chim = cyl(body, 0, .38, .18, .04, .05, .14, glossy('#26262b'), 12); torus(body, 0, .45, .18, .05, .014, goldM(), 12).rotation.x = Math.PI / 2;
  sphere(body, 0, .33, .02, .045, .04, .045, goldM(), 12);
  rbox(body, 0, .26, -.17, .3, .3, .2, glossy('#d23a3f'), .03, 2);
  rbox(body, 0, .44, -.17, .36, .04, .26, glossy('#26262b'), .015, 1);
  for (const s of [-1, 1]) rbox(body, s * .151, .3, -.17, .01, .1, .1, mat('#bfe6ff', { emissive: '#ffd890', emissiveIntensity: .5 }), .01, 1);
  rbox(body, 0, .07, .06, .3, .06, .62, glossy('#26262b'), .02, 1);
  const cow = rbox(body, 0, .08, .33, .26, .1, .08, glossy('#d23a3f'), .02, 1); cow.rotation.x = .5;
  const wheels = [];
  for (const z of [-.18, .02, .2]) for (const s of [-1, 1]) {
    const w = group(body, s * .16, .08, z); w.rotation.z = Math.PI / 2;
    cyl(w, 0, 0, 0, z === -.18 ? .09 : .07, z === -.18 ? .09 : .07, .04, glossy('#d23a3f'), 16); cyl(w, 0, s * .022, 0, .03, .03, .01, goldM(), 10);
    wheels.push(w);
  }
  // 小车厢装糖
  const car = group(g, 0, 0, -.55);
  rbox(car, 0, .17, 0, .28, .18, .34, glossy('#3f6fb5'), .03, 2); rbox(car, 0, .06, 0, .3, .05, .38, glossy('#26262b'), .02, 1);
  for (let i = 0; i < 5; i++) sphere(car, -.07 + (i % 3) * .07, .27, -.08 + Math.floor(i / 3) * .14, .05, .05, .05, glossy(['#ff6b6b', '#ffd35a', '#7dd87d', '#ff9af0', '#6ad1ff'][i]), 10);
  for (const z of [-.1, .1]) for (const s of [-1, 1]) { const w = group(car, s * .15, .07, z); w.rotation.z = Math.PI / 2; cyl(w, 0, 0, 0, .06, .06, .035, glossy('#d23a3f'), 14); wheels.push(w); }
  rbox(g, 0, .1, -.29, .03, .03, .14, glossy('#26262b'), .01, 1);
  g.userData = { wheels, chimney: chim };
  return g;
}
function buildScissors() {
  const g = new T.Group();
  const pivot = group(g, 0, .34, 0); pivot.rotation.x = -.35;
  const bladeShape = new T.Shape(); bladeShape.moveTo(0, -.03); bladeShape.lineTo(.42, -.005); bladeShape.quadraticCurveTo(.46, 0, .42, .015); bladeShape.lineTo(0, .035); bladeShape.lineTo(0, -.03);
  const bladeG = geo('bladeG', () => new T.ExtrudeGeometry(bladeShape, { depth: .012, bevelEnabled: true, bevelSize: .006, bevelThickness: .004, bevelSegments: 1 }));
  const steel = geo('steelM', () => new T.MeshStandardMaterial({ color: '#dfe6ea', metalness: .9, roughness: .18 }));
  const halves = [-1, 1].map(s => {
    const h = group(pivot, 0, 0, s * .012);
    const b = add(h, bladeG, steel, 0, 0, -.006); b.rotation.y = -Math.PI / 2;
    const handle = add(h, geo('scHandle', () => new T.TorusGeometry(.075, .022, 10, 20)), glossy('#d4313b'), 0, 0, -.12); handle.rotation.y = Math.PI / 2; handle.position.x = s * .045;
    return h;
  });
  sphere(pivot, 0, 0, 0, .025, .025, .03, goldM(), 10);
  // 支架小脚
  cyl(g, 0, .14, 0, .02, .02, .28, glossy('#7a8086'), 8); cyl(g, 0, .015, 0, .12, .14, .03, glossy('#3a3a42'), 18);
  g.userData = { halves, pivot };
  return g;
}
function buildMouse() {
  const g = new T.Group(); const body = group(g, 0, 0, 0);
  const fur = mat('#9a9aa2', { roughness: .9 }), pink = mat('#f2a0a8', { roughness: .6 });
  sphere(body, 0, .1, 0, .11, .09, .16, fur, 18); sphere(body, 0, .12, .13, .07, .065, .08, fur, 14);
  sphere(body, 0, .12, .215, .018, .016, .016, pink, 8);
  for (const s of [-1, 1]) { const e = sphere(body, s * .055, .2, .1, .045, .05, .012, fur, 12); e.rotation.y = s * .4; sphere(body, s * .056, .2, .108, .03, .035, .006, pink, 10).rotation.y = s * .4; sphere(body, s * .035, .15, .19, .014, .016, .01, ink(), 8); for (const k of [-1, 1]) { const w = rbox(body, s * .05, .12 + k * .01, .2, .08, .003, .003, '#e8e8ee', .001, 1); w.rotation.z = s * k * .15; } }
  const tail = add(g, geo('mouseTail', () => new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, .06, -.14), new T.Vector3(.05, .05, -.25), new T.Vector3(-.04, .07, -.35), new T.Vector3(.02, .12, -.42)]), 16, .012, 6)), pink);
  for (const s of [-1, 1]) for (const z of [-.08, .08]) sphere(body, s * .07, .02, z, .025, .015, .03, pink, 8);
  g.userData = { body, tail };
  return g;
}
function buildConveyorCrate(h) {
  const g = new T.Group();
  rbox(g, 0, .3, 0, .62, .52, .62, mat('#c99560', { roughness: .8 }), .03, 2);
  for (const y of [.1, .5]) for (const s of [-1, 1]) rbox(g, 0, y, s * .315, .64, .06, .02, mat('#a86c3e'), .008, 1);
  const st = canvasTex(64, 64, (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = '#c8383d'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', w / 2, w / 2 + 2); });
  for (const s of [-1, 1]) { const p = add(g, geo('crateStar', () => new T.PlaneGeometry(.3, .3)), new T.MeshBasicMaterial({ map: st, transparent: true }), 0, .3, s * .33, false); if (s < 0) p.rotation.y = Math.PI; }
  return g;
}
function buildBelt(h) {
  const a = { x: wx(h.a), z: wz(h.a) }, b = { x: wx(h.b), z: wz(h.b) }, len = Math.hypot(b.x - a.x, b.z - a.z) + .95;
  const g = new T.Group(); g.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  const tex = canvasTex(32, 64, (c, w, hh) => { c.fillStyle = '#2f2f36'; c.fillRect(0, 0, w, hh); c.fillStyle = '#45454e'; for (let y = 0; y < hh; y += 16) c.fillRect(0, y, w, 6); }, { repeat: [1, len / .25] });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  rbox(g, 0, .035, 0, .74, .07, len, mat('#8a9096', { metalness: .4, roughness: .4 }), .02, 1);
  const top = add(g, geo('beltTop' + len.toFixed(2), () => new T.PlaneGeometry(.62, len)), new T.MeshStandardMaterial({ map: tex, roughness: .8 }), 0, .072, 0, false); top.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { const r = cyl(g, 0, .05, s * len / 2, .055, .055, .76, glossy('#d4313b'), 14); r.rotation.z = Math.PI / 2; }
  g.userData = { tex };
  return g;
}
function buildTop() {
  const g = new T.Group(); const spin = group(g, 0, 0, 0);
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new T.Vector2(t < .5 ? t * .5 : .25 * (1 - (t - .5) * 1.6), t * .32)); }
  const tex = canvasTex(128, 32, (c, w, hh) => { const cols = ['#d4313b', '#f3d06a', '#2f86d0', '#3aa56f', '#f8f4ec', '#9a5bc8']; for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % 6]; c.fillRect(i * w / 12, 0, w / 12, hh); } });
  add(spin, new T.LatheGeometry(pts, 24), new T.MeshStandardMaterial({ map: tex, roughness: .35 }), 0, .02, 0);
  cyl(spin, 0, .4, 0, .02, .025, .14, goldM(), 10); sphere(spin, 0, .47, 0, .035, .035, .035, glossy('#d4313b'), 10);
  g.userData = { spin };
  return g;
}
function buildLaser(h) {
  const g = new T.Group();
  const a = { x: wx(h.a), z: wz(h.a) }, b = { x: wx(h.b), z: wz(h.b) };
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
  const px = -dz / L * .47, pz = dx / L * .47;
  g.position.set(mx, 0, mz);
  const cane = geo('laserCane', () => canvasTex(16, 64, (c, w, hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, hh); c.fillStyle = '#d4313b'; for (let y = -16; y < hh; y += 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 8); c.lineTo(w, y + 14); c.lineTo(0, y + 6); c.fill(); } }));
  const bulbs = [];
  for (const s of [-1, 1]) {
    const p = group(g, px * s, 0, pz * s);
    cyl(p, 0, .02, 0, .08, .09, .04, glossy('#3a3a42'), 14);
    add(p, geo('lcStick', () => new T.CylinderGeometry(.035, .035, .42, 12)), new T.MeshStandardMaterial({ map: cane, roughness: .3 }), 0, .23, 0);
    const bulb = sphere(p, 0, .47, 0, .055, .055, .055, new T.MeshStandardMaterial({ color: '#ff4a4a', emissive: '#ff2a2a', emissiveIntensity: 2 }), 14);
    bulbs.push(bulb);
  }
  const beamM = new T.MeshBasicMaterial({ color: '#ff5a5a', transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false });
  const beam = add(g, geo('beamG', () => new T.CylinderGeometry(.02, .02, .94, 8)), beamM, 0, .3, 0, false);
  beam.rotation.z = Math.PI / 2; beam.rotation.y = Math.atan2(-pz, px) ;
  const glowM = new T.MeshBasicMaterial({ color: '#ff3a3a', transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false });
  const glow = add(g, geo('beamGlow', () => new T.CylinderGeometry(.07, .07, .94, 10, 1, true)), glowM, 0, .3, 0, false); glow.rotation.copy(beam.rotation);
  const dots = add(g, geo('beamDots', () => new T.CylinderGeometry(.008, .008, .94, 6)), new T.MeshBasicMaterial({ color: '#9effb8', transparent: true, opacity: .35 }), 0, .3, 0, false); dots.rotation.copy(beam.rotation);
  g.userData = { beam, glow, dots, bulbs, beamM };
  return g;
}

function tuft() {
  const g = new T.Group(); const m = new T.MeshStandardMaterial({ color: '#fbf8f2', roughness: 1 });
  for (let i = 0; i < 6; i++) { const a = i * 1.1; const s = sphere(g, Math.cos(a) * .05, .02 + (i % 3) * .025, Math.sin(a) * .05, .05, .045, .05, m, 8); }
  g.visible = false; return g;
}

export function makeHazard(h) {
  const root = new T.Group(); const u = { h, root };
  if (h.kind === 'train') {
    const a = { x: wx(h.a), z: wz(h.a) }, b = { x: wx(h.b), z: wz(h.b) }, len = Math.hypot(b.x - a.x, b.z - a.z) + 1;
    const track = group(root, (a.x + b.x) / 2, 0, (a.z + b.z) / 2); track.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    for (const s of [-1, 1]) rbox(track, s * .14, .03, 0, .03, .03, len, mat('#8a9096', { metalness: .6, roughness: .35 }), .01, 1);
    for (let z = -len / 2 + .08; z < len / 2; z += .16) rbox(track, 0, .012, z, .42, .024, .07, mat('#7a4a2c'), .008, 1);
    u.model = buildTrain(); u.model.scale.setScalar(1.25); root.add(u.model);
  } else if (h.kind === 'blade') { root.add(laneDecal(h, '#e0444c', .14, true)); u.model = buildScissors(); u.model.scale.setScalar(1.7); root.add(u.model); }
  else if (h.kind === 'mouse') {
    root.add(laneDecal(h, '#e8c27a', .06, true)); u.model = buildMouse(); u.model.scale.setScalar(1.6); root.add(u.model);
    // 一角奶酪做装饰（在路线尽头）
    const ch = group(root, wx(h.b) + (h.b.x - h.a.x) * .32, 0, wz(h.b) + (h.b.y - h.a.y) * .32);
    const wedge = add(ch, geo('cheese', () => new T.CylinderGeometry(.12, .12, .1, 3, 1, false, 0, Math.PI / 3 * 2)), mat('#f4c64a', { roughness: .6 }), 0, .05, 0); wedge.rotation.y = .5;
  }
  else if (h.kind === 'crate') { u.belt = buildBelt(h); root.add(u.belt); u.model = buildConveyorCrate(h); u.model.position.y = .07; root.add(u.model); }
  else if (h.kind === 'fan') { root.add(laneDecal(h, '#8fd4ff', .1, true)); u.model = buildTop(); u.model.scale.setScalar(1.45); root.add(u.model); }
  else if (h.kind === 'laser') { u.model = buildLaser(h); root.add(u.model); }
  u.tuft = tuft(); root.add(u.tuft);
  u.shadow = blob(root, 0, 0, .7, .7, .4);
  root.traverse(m => { if (m.isMesh && m.material.blending === T.NormalBlending && !m.material.transparent) m.castShadow = true; });
  // 合并：会动的零件单独留着
  const d = u.model.userData;
  if (h.kind === 'train') { d.wheels.forEach(w => { dyn(w); mergeInto(w); }); mergeInto(u.model); }
  else if (h.kind === 'blade') { d.halves.forEach(x => { dyn(x); mergeInto(x); }); mergeInto(u.model); }
  else if (h.kind === 'mouse') { dyn(d.body); dyn(d.tail); mergeInto(d.body); }
  else if (h.kind === 'crate') { mergeInto(u.model); mergeInto(u.belt); }
  else if (h.kind === 'fan') { dyn(d.spin); mergeInto(d.spin); }
  else if (h.kind === 'laser') { [d.beam, d.glow, d.dots, ...d.bulbs].forEach(dyn); mergeInto(u.model); }
  dyn(u.model); dyn(u.tuft); if (u.belt) dyn(u.belt); mergeInto(root);
  root.userData = u;
  return root;
}

const tmpV = new T.Vector3();
export function animateHazard(m, time, dt) {
  const u = m.userData, h = u.h, p = hazardPos(h, time), dir = hazardDir(h, time);
  const x = wx(p), z = wz(p), ang = Math.atan2(h.b.x - h.a.x, h.b.y - h.a.y) + (dir < 0 ? Math.PI : 0);
  if (h.kind !== 'laser') { u.model.position.x = x; u.model.position.z = z; u.shadow.position.set(x, .006, z); }
  const turn = (target, k = 10) => { let d = target - u.model.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); u.model.rotation.y += d * Math.min(1, dt * k); };
  if (h.kind === 'train') {
    turn(ang, 6);
    for (const w of u.model.userData.wheels) w.rotation.y += dt * 9 * h.speed;
    u.model.position.y = Math.abs(Math.sin(time * 18)) * .008;
  } else if (h.kind === 'blade') {
    turn(ang + Math.PI / 2, 8);
    const open = .35 + .3 * Math.sin(time * 9);
    u.model.userData.halves[0].rotation.y = open * .5; u.model.userData.halves[1].rotation.y = -open * .5;
    u.model.position.y = Math.abs(Math.sin(time * 4.5)) * .04;
  } else if (h.kind === 'mouse') {
    turn(ang, 14);
    u.model.userData.body.position.y = Math.abs(Math.sin(time * 22)) * .02;
    u.model.userData.tail.rotation.y = Math.sin(time * 12) * .3;
  } else if (h.kind === 'crate') {
    u.belt.userData.tex.offset.y -= dt * h.speed * .9 * dir;
    u.model.rotation.y = Math.atan2(h.b.x - h.a.x, h.b.y - h.a.y);
  } else if (h.kind === 'fan') {
    u.model.userData.spin.rotation.y += dt * 22;
    u.model.rotation.x = Math.sin(time * 3.1) * .12; u.model.rotation.z = Math.cos(time * 3.1) * .12;
  } else if (h.kind === 'laser') {
    const on = laserOn(h, time), d = u.model.userData;
    d.beam.visible = on; d.glow.visible = on; d.dots.visible = !on;
    d.glow.material.opacity = .25 + .12 * Math.sin(time * 40);
    for (const b of d.bulbs) { b.material.color.set(on ? '#ff4a4a' : '#5aff8a'); b.material.emissive.set(on ? '#ff2a2a' : '#2aff6a'); }
  }
  // 被胡子“喂饱”的机关：头顶粘一撮胡子
  if (h.spent) {
    u.tuft.visible = true;
    if (h.kind === 'laser') u.tuft.position.set(u.model.position.x, .55, u.model.position.z);
    else u.tuft.position.set(x, h.kind === 'train' ? .5 : h.kind === 'crate' ? .7 : h.kind === 'blade' ? .62 : h.kind === 'fan' ? .55 : .26, z);
    u.tuft.rotation.y += dt * 2;
  }
}
// 机关的世界坐标（给特效用）
export function hazardWorld(h, time, out = new T.Vector3()) { const p = hazardPos(h, time); return out.set(wx(p), .3, wz(p)); }
