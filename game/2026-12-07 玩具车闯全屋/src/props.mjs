// Furniture, obstacles and the two troublemakers (cat, robot vacuum). Every piece is built
// from a few readable parts, giant-scale for a toy car (car ≈ 1.2 long, table top at y = 10).
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const cache = new Map();
export function mat(color, rough = 0.58, metal = 0.04, extra = {}) {
  const k = color + rough + metal + JSON.stringify(extra);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return cache.get(k);
}
export const rbox = (w, h, d, r = 0.2, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
export function mesh(geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o;
}
const cyl = (r1, r2, h, s = 20) => new THREE.CylinderGeometry(r1, r2, h, s);
const sph = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
function label(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- furniture ----------
const P = {};
P.table = o => {
  const g = new THREE.Group(), m = mat(o.color), dark = mat('#a86d40');
  g.add(mesh(rbox(o.w, 0.8, o.d, 0.3), m, 0, o.h - 0.4, 0));
  g.add(mesh(rbox(o.w - 2, 1.2, o.d - 2, 0.2), dark, 0, o.h - 1.3, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(rbox(1.4, o.h - 1, 1.4, 0.3), dark, sx * (o.w / 2 - 1.5), (o.h - 1) / 2, sz * (o.d / 2 - 1.5)));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.counter = o => {
  const g = new THREE.Group(), base = mat(o.base), top = mat(o.color, 0.42), knob = mat('#e6c36a', 0.3, 0.5);
  g.add(mesh(new THREE.BoxGeometry(o.w, o.h - 0.7, o.d), base, 0, (o.h - 0.7) / 2, 0));
  g.add(mesh(rbox(o.w + 0.8, 0.7, o.d + 0.8, 0.25), top, 0, o.h - 0.35, 0));
  g.add(mesh(new THREE.BoxGeometry(o.w, 1.2, o.d - 1.5), mat('#5f7f92'), 0, 0.6, -0.75));
  const doors = Math.floor(o.w / 9);
  for (let i = 0; i < doors; i++) {
    const x = -o.w / 2 + 4.5 + i * 9;
    g.add(mesh(rbox(8.2, o.h - 4, 0.4, 0.15), mat('#9cc9e2'), x, (o.h - 0.7) / 2 + 0.6, o.d / 2 + 0.15));
    g.add(mesh(rbox(0.5, 2.2, 0.5, 0.2), knob, x + (i % 2 ? -3.2 : 3.2), o.h * 0.55, o.d / 2 + 0.5));
  }
  if (o.sink) {
    const [sx, sz, sw, sd] = o.sink, steel = mat('#c7d2da', 0.3, 0.55), inner = mat('#8a99a5', 0.35, 0.5);
    const lx = sx - o.x, lz = sz - o.z;
    g.add(mesh(new THREE.BoxGeometry(sw + 1.2, 0.08, sd + 1.2), steel, lx, o.h + 0.04, lz, false));
    g.add(mesh(new THREE.BoxGeometry(sw, 0.1, sd), inner, lx, o.h + 0.06, lz, false));
    g.add(mesh(new THREE.BoxGeometry(sw - 1, 0.1, sd - 1), mat('#5e6d78', 0.4, 0.4), lx, o.h + 0.08, lz, false));
    const fau = new THREE.Group(); fau.position.set(lx, o.h, lz - sd / 2 - 1.2);
    fau.add(mesh(cyl(0.45, 0.6, 4.5), steel, 0, 2.25, 0));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.4, 10, 20, Math.PI), steel); arc.position.set(0, 4.5, 1.8); arc.rotation.y = Math.PI / 2; arc.castShadow = true; fau.add(arc);
    fau.add(mesh(cyl(0.35, 0.35, 0.8), steel, 0, 3.7, 3.6));
    g.add(fau);
  }
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.fridge = o => {
  const g = new THREE.Group(), m = mat(o.color, 0.4), h2 = mat('#b9c7d2', 0.3, 0.4);
  g.add(mesh(rbox(o.w, o.h, o.d, 0.8), m, 0, o.h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(o.w - 0.4, 0.25, 0.2), mat('#a9b6c0'), 0, o.h * 0.62, o.d / 2 + 0.02));
  g.add(mesh(rbox(0.7, 7, 0.9, 0.3), h2, -o.w / 2 + 1.4, o.h * 0.78, o.d / 2 + 0.4));
  g.add(mesh(rbox(0.7, 9, 0.9, 0.3), h2, -o.w / 2 + 1.4, o.h * 0.35, o.d / 2 + 0.4));
  const notes = ['#ff7a7a', '#ffd166', '#7cc6a6'];
  notes.forEach((c, i) => g.add(mesh(new THREE.BoxGeometry(2.2, 2.2, 0.1), mat(c), 1 + i * 1.2 - 1.2, o.h * 0.5 + i * 2.5, o.d / 2 + 0.05, false)));
  return g;
};
P.chair = o => {
  const g = new THREE.Group(), m = mat(o.color), dark = mat('#a86d40');
  g.add(mesh(rbox(o.w, 0.6, o.d, 0.25), m, 0, o.h - 0.3, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(cyl(0.35, 0.3, o.h - 0.6, 10), dark, sx * (o.w / 2 - 0.6), (o.h - 0.6) / 2, sz * (o.d / 2 - 0.6)));
  for (const sx of [1, -1]) g.add(mesh(cyl(0.35, 0.35, 8, 10), dark, sx * (o.w / 2 - 0.6), o.h + 4, -o.d / 2 + 0.6));
  for (let i = 0; i < 3; i++) g.add(mesh(rbox(o.w - 0.6, 0.9, 0.5, 0.2), m, 0, o.h + 3 + i * 2.2, -o.d / 2 + 0.6));
  g.rotation.y = o.rot || 0;
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
function cerealLabel(color, word) {
  return label(256, 320, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(w / 2, h * 0.42, 70, 0, 7); g.fill();
    g.fillStyle = '#ffb703'; for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, h * 0.42); g.rotate(i / 12 * Math.PI * 2); g.fillRect(-6, -104, 12, 26); g.restore(); }
    g.fillStyle = '#ffffff'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText(word, w / 2, h * 0.86);
    g.fillStyle = '#e8a33d'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w / 2 - 40 + (i % 3) * 40, h * 0.36 + Math.floor(i / 3) * 26, 11, 0, 7); g.fill(); }
  });
}
P.cereal = o => { // two boxes standing either side of the track and one lying across: a tunnel
  const g = new THREE.Group(), top = 10;
  const tex = cerealLabel(o.color, '早安脆');
  const side = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.6 }), face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  const mats = [side, side, side, side, face, face];
  for (const dz of [-4.5, 4.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 1.6), mats); b.position.set(0, top + 3.1, dz); b.castShadow = b.receiveShadow = true; g.add(b); }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 11.2), [side, side, face, face, side, side]); lid.position.set(0, top + 7, 0); lid.castShadow = true; g.add(lid);
  return g;
};
P.bowl = o => {
  const g = new THREE.Group(), y = 10;
  const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * 3.4 + 0.2, y + 2.4 - Math.cos(a) * 2.4)); }
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat('#7cc6e8', 0.35)); b.castShadow = true; b.material.side = THREE.DoubleSide; g.add(b);
  [['#ff8c2b', 1.1, 0.9, 0.8], ['#ff8c2b', 1.0, -1.1, 0.3], ['#e94c3d', 1.0, 0.2, -1.2], ['#9bd34b', 0.95, -0.3, 0.2]].forEach(([c, r, x, z]) => g.add(mesh(sph(r), mat(c, 0.5), x, y + 2.3, z)));
  const ban = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.42, 10, 16, Math.PI * 0.8), mat('#ffd84a', 0.5)); ban.position.set(0.3, y + 3.0, 0.9); ban.rotation.set(1.2, 0.3, 0.6); ban.castShadow = true; g.add(ban);
  return g;
};
P.toaster = o => {
  const g = new THREE.Group(), y = 13.5;
  g.add(mesh(rbox(5, 3.6, 3, 0.8), mat('#ff9a8b', 0.4, 0.15), 0, y + 1.8, 0));
  for (const dx of [-0.9, 0.9]) g.add(mesh(new THREE.BoxGeometry(0.5, 0.2, 2.2), mat('#5a3d36'), dx, y + 3.62, 0));
  g.add(mesh(rbox(1.4, 1.2, 2.4, 0.4), mat('#e2a453'), -0.9, y + 4.1, 0));
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.8, 0.6), mat('#3d3d3d'), 2.6, y + 2.6, 0));
  return g;
};
P.kettle = o => {
  const g = new THREE.Group(), y = 13.5, m = mat('#7cc6a6', 0.35, 0.1);
  g.add(mesh(cyl(2, 2.4, 4, 24), m, 0, y + 2, 0));
  g.add(mesh(sph(2, 24, 10).scale(1, 0.4, 1), m, 0, y + 4, 0));
  const h = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.3, 8, 16, Math.PI), mat('#3d3d3d')); h.position.set(0, y + 4.6, 0); h.castShadow = true; g.add(h);
  g.add(mesh(cyl(0.3, 0.6, 2.2, 10).rotateZ(-0.9), m, 2.4, y + 2.8, 0));
  return g;
};
P.jar = o => {
  const g = new THREE.Group(), y = 13.5;
  g.add(mesh(cyl(1.6, 1.6, 4.4, 20), mat('#d9f0ff', 0.15, 0, { transparent: true, opacity: 0.55 }), 0, y + 2.2, 0, false));
  g.add(mesh(cyl(1.4, 1.4, 3, 16), mat('#f2b84b', 0.6), 0, y + 1.6, 0));
  g.add(mesh(cyl(1.7, 1.7, 0.8, 20), mat('#e94c3d', 0.5), 0, y + 4.8, 0));
  return g;
};
P.plant = o => {
  const g = new THREE.Group(), h = o.h || 12, y = o.y || 0;
  g.add(mesh(cyl(2.6, 1.9, h * 0.35, 18), mat('#e07a5f'), 0, y + h * 0.175, 0));
  g.add(mesh(cyl(2.4, 2.4, 0.4, 18), mat('#6b4a3a'), 0, y + h * 0.35, 0));
  const leaf = mat('#5bb36a', 0.55);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const l = mesh(sph(1.4, 10, 8).scale(0.6, 2.6, 0.25), leaf, Math.cos(a) * 1.2, y + h * 0.35 + h * 0.3, Math.sin(a) * 1.2); l.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5); g.add(l); }
  return g;
};
P.cabinets = o => {
  const g = new THREE.Group(), m = mat('#ffffff', 0.5);
  g.add(mesh(new THREE.BoxGeometry(o.w, 9, 6), m, 0, o.y + 4.5, 0));
  for (let i = 0; i < Math.floor(o.w / 10); i++) g.add(mesh(rbox(9.2, 8.2, 0.4, 0.2), mat('#dff1f7'), -o.w / 2 + 5 + i * 10, o.y + 4.5, 3.1));
  return g;
};
P.sofa = o => {
  const g = new THREE.Group(), m = mat(o.color), light = mat('#7aa7e6'), leg = mat('#5a3d36');
  g.add(mesh(rbox(o.w, 6, o.d, 1.2), m, 0, 4, 0));
  const n = 3, cw = (o.w - 7) / n;
  for (let i = 0; i < n; i++) g.add(mesh(rbox(cw - 0.4, 3, o.d - 7, 1), light, -o.w / 2 + 3.5 + cw * (i + 0.5), 8.6, 2));
  for (let i = 0; i < n; i++) g.add(mesh(rbox(cw - 0.4, 10, 4, 1.4), light, -o.w / 2 + 3.5 + cw * (i + 0.5), 14, -o.d / 2 + 2.5));
  g.add(mesh(rbox(o.w, 12, 3, 1.2), m, 0, 12, -o.d / 2 + 1));
  for (const sx of [1, -1]) g.add(mesh(rbox(3.4, 12, o.d, 1.4), m, sx * (o.w / 2 + 1.5), 6, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(cyl(0.6, 0.4, 1.5, 10), leg, sx * (o.w / 2), 0.75, sz * (o.d / 2 - 1)));
  g.userData.solid = [[-o.w / 2 - 3, o.w / 2 + 3, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.coffee = o => {
  const g = new THREE.Group(), m = mat(o.color), dark = mat('#7b5a44');
  g.add(mesh(rbox(o.w, 0.9, o.d, 0.35), m, 0, o.h - 0.45, 0));
  g.add(mesh(rbox(o.w - 2, 0.5, o.d - 2, 0.2), dark, 0, 2.2, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(rbox(1.1, o.h - 0.9, 1.1, 0.3), dark, sx * (o.w / 2 - 1.2), (o.h - 0.9) / 2, sz * (o.d / 2 - 1.2)));
  [['#e94c3d', 0], ['#3aa0ff', 1], ['#ffd166', 2]].forEach(([c, i]) => g.add(mesh(rbox(5, 0.6, 3.6, 0.15), mat(c), -4 + i * 0.5, 2.75 + i * 0.6, 0)));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.tvstand = o => {
  const g = new THREE.Group(), m = mat(o.color);
  g.add(mesh(rbox(o.w, o.h, o.d, 0.5), m, 0, o.h / 2, 0));
  g.add(mesh(rbox(1.2, 18, 30, 0.4), mat('#26262e', 0.35, 0.2), -o.w / 2 + 3, o.h + 9.5, 0));
  const screen = label(512, 300, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#4fd1ff'); gr.addColorStop(1, '#ff7ad9'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffffaa'; c.beginPath(); c.arc(w * 0.3, h * 0.55, 60, 0, 7); c.fill(); c.fillStyle = '#ffe066'; c.fillRect(w * 0.5, h * 0.3, 160, 90); });
  const s = mesh(new THREE.PlaneGeometry(28, 16.4), new THREE.MeshStandardMaterial({ map: screen, emissive: '#ffffff', emissiveMap: screen, emissiveIntensity: 0.55, roughness: 0.3 }), -o.w / 2 + 2.35, o.h + 9.5, 0, false);
  s.rotation.y = -Math.PI / 2; g.add(s);
  g.add(mesh(cyl(2.2, 2.6, 1, 16), mat('#26262e'), -o.w / 2 + 3, o.h + 0.5, 0));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.rug = o => { const g = new THREE.Group(); const r = mesh(rbox(o.w, 0.12, o.d, 0.06), mat(o.color, 0.9), 0, 0.06, 0, false); g.add(r); g.add(mesh(rbox(o.w - 4, 0.13, o.d - 4, 0.06), mat('#ffffff', 0.9, 0, { transparent: true, opacity: 0.25 }), 0, 0.07, 0, false)); return g; };
P.books = o => {
  const g = new THREE.Group(), cols = ['#e94c3d', '#3aa0ff', '#ffd166', '#7cc6a6', '#9b6bff', '#ff8fab'];
  let y = 0, i = 0;
  while (y < o.h - 0.05) { const t = Math.min(1.1, o.h - y); const b = mesh(rbox(7 - (i % 3) * 0.6, t, 5.4 - (i % 2) * 0.5, 0.12), mat(cols[i % cols.length]), (i % 2 ? 0.3 : -0.3), y + t / 2, 0); b.rotation.y = (i % 3 - 1) * 0.06; g.add(b); y += t; i++; }
  return g;
};
P.shelf = o => {
  const g = new THREE.Group(), m = mat(o.color), cols = ['#e94c3d', '#3aa0ff', '#ffd166', '#7cc6a6', '#9b6bff'];
  g.add(mesh(new THREE.BoxGeometry(o.w, o.h, 1), m, -o.w / 2 + 0.5, o.h / 2, 0));
  for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(o.w, o.h, 1), m, 0, o.h / 2, sz * (o.d / 2)));
  for (let k = 0; k < 4; k++) {
    const y = 1 + k * (o.h - 2) / 4; g.add(mesh(new THREE.BoxGeometry(o.w, 0.8, o.d), m, 0, y, 0));
    for (let b = 0; b < 9; b++) { const hh = 5 + (b * 7 % 4); g.add(mesh(new THREE.BoxGeometry(o.w - 2, hh, 1.6), mat(cols[(b + k) % 5]), 0, y + 0.4 + hh / 2, -o.d / 2 + 2.5 + b * 2.9)); }
  }
  return g;
};
P.lamp = o => {
  const g = new THREE.Group();
  g.add(mesh(cyl(2.4, 2.8, 0.8, 20), mat('#3d3d48'), 0, 0.4, 0));
  g.add(mesh(cyl(0.35, 0.35, o.h, 10), mat('#3d3d48', 0.4, 0.3), 0, o.h / 2, 0));
  g.add(mesh(cyl(3, 4.5, 5, 24, 1, true), mat('#fff1c9', 0.7, 0, { side: THREE.DoubleSide, emissive: '#ffe2a0', emissiveIntensity: 0.4 }), 0, o.h, 0));
  return g;
};
P.pillow = o => { const g = new THREE.Group(); const p = mesh(rbox(9, 3.2, 6, 1.4), mat(o.color, 0.8), 0, o.y ?? 13.6, 0); p.rotation.y = 0.15; g.add(p); return g; };
P.mugset = o => { const g = new THREE.Group(); g.add(obstacleModel('mug', '#ff8fab').translateY(8).translateX(-1.5)); g.add(obstacleModel('mug', '#7cc6e8').translateY(8).translateX(1.5).translateZ(1)); return g; };
P.frame = o => {
  const g = new THREE.Group();
  const pic = label(256, 192, (c, w, h) => { c.fillStyle = '#bfe6ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#7cc66a'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.45); c.lineTo(w * 0.6, h * 0.75); c.lineTo(w * 0.8, h * 0.5); c.lineTo(w, h); c.fill(); c.fillStyle = '#ffd166'; c.beginPath(); c.arc(w * 0.75, h * 0.25, 22, 0, 7); c.fill(); });
  g.add(mesh(rbox(22, 16, 0.8, 0.3), mat('#c98a55'), 0, 32, 0.5));
  g.add(mesh(new THREE.PlaneGeometry(19, 13), new THREE.MeshStandardMaterial({ map: pic, roughness: 0.6 }), 0, 32, 0.95, false));
  return g;
};
P.bed = o => {
  const g = new THREE.Group(), frame = mat('#c98a55'), sheet = mat(o.sheet, 0.75), blanket = mat(o.color, 0.8);
  g.add(mesh(rbox(o.w, 5, o.d, 0.6), frame, 0, 3.5, 0));
  g.add(mesh(rbox(o.w - 1, 5.6, o.d - 1, 1.6), sheet, 0, o.h - 2.8, 0));
  g.add(mesh(rbox(o.w + 0.4, 2, o.d * 0.55, 0.9), blanket, 0, o.h - 1.1, o.d * 0.22));
  g.add(mesh(rbox(o.w + 2, 24, 2, 0.8), frame, 0, 12, -o.d / 2 - 1));
  for (const sx of [1, -1]) g.add(mesh(rbox(2, 8, 2, 0.6), frame, sx * (o.w / 2), 4, o.d / 2 - 1));
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(o.w + 0.5, 0.2, 1), mat('#ffffff', 0.8), 0, o.h - 0.08, o.d * 0.22 - o.d * 0.22 + i * 4.4 - 2, false));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.nightstand = o => {
  const g = new THREE.Group(), m = mat(o.color);
  g.add(mesh(rbox(o.w, o.h, o.d, 0.5), m, 0, o.h / 2, 0));
  for (const y of [o.h * 0.3, o.h * 0.68]) { g.add(mesh(rbox(o.w - 1.2, o.h * 0.3, 0.4, 0.2), mat('#e2a96d'), 0, y, o.d / 2 + 0.1)); g.add(mesh(sph(0.5), mat('#ffd166', 0.3, 0.5), 0, y, o.d / 2 + 0.5)); }
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.nightlamp = o => {
  const g = new THREE.Group();
  g.add(mesh(sph(1.8, 18, 12).scale(1, 0.7, 1), mat('#ff9ec7', 0.5), 0, o.y + 1.2, 0));
  g.add(mesh(cyl(0.3, 0.3, 4, 8), mat('#ffffff'), 0, o.y + 3.5, 0));
  g.add(mesh(cyl(2, 3.4, 3.6, 20, 1, true), mat('#fff0c2', 0.7, 0, { side: THREE.DoubleSide, emissive: '#ffd27a', emissiveIntensity: 0.9 }), 0, o.y + 6.2, 0));
  const pl = new THREE.PointLight('#ffc977', 2.6, 70, 1.4); pl.position.set(0, o.y + 6, 0); g.add(pl); g.userData.lamp = pl;
  return g;
};
P.toybox = o => {
  const g = new THREE.Group(), m = mat(o.color);
  g.add(mesh(rbox(9, 3, 7, 0.4), m, 0, 1.5, 0));
  g.add(mesh(rbox(9.4, 0.6, 7.4, 0.2), mat('#ffd166'), 0, 3, 0));
  g.add(mesh(sph(1.3), mat('#3aa0ff'), -2.5, 4.1, 1));
  g.add(mesh(rbox(2, 2, 2, 0.3), mat('#7cc6a6'), 2, 4.2, -1));
  return g;
};
P.castle = o => {
  const g = new THREE.Group(), cols = ['#ff6b6b', '#ffd166', '#3aa0ff', '#7cc6a6'];
  for (const [x, z, h, c] of [[-3, -3, 9, 0], [3, -3, 7, 1], [-3, 3, 7, 2], [3, 3, 9, 3]]) {
    g.add(mesh(cyl(1.6, 1.6, h, 16), mat(cols[c]), x, h / 2, z));
    g.add(mesh(new THREE.ConeGeometry(2, 2.8, 16), mat(cols[(c + 1) % 4]), x, h + 1.4, z));
  }
  g.add(mesh(rbox(6, 5, 6, 0.3), mat('#f4e3c3'), 0, 2.5, 0));
  for (let i = -1; i <= 1; i++) g.add(mesh(rbox(1.3, 1.3, 1.3, 0.2), mat(cols[(i + 4) % 4]), i * 2, 5.65, 2.4));
  return g;
};
P.wardrobe = o => {
  const g = new THREE.Group(), m = mat(o.color);
  g.add(mesh(rbox(o.w, o.h, o.d, 0.6), m, 0, o.h / 2, 0));
  for (const sx of [-1, 1]) { g.add(mesh(rbox(o.w / 2 - 0.8, o.h - 3, 0.4, 0.2), mat('#f2d4b2'), sx * o.w / 4, o.h / 2, o.d / 2 + 0.1)); g.add(mesh(rbox(0.5, 3, 0.5, 0.2), mat('#a86d40'), sx * 0.9, o.h / 2, o.d / 2 + 0.5)); }
  return g;
};
P.slippers = o => { const g = new THREE.Group(); for (const dx of [-1.6, 1.6]) { const s = mesh(rbox(2.4, 1, 5.6, 0.45), mat('#ff9ec7', 0.8), dx, 0.5, 0); s.rotation.y = dx * 0.08; g.add(s); g.add(mesh(sph(0.6), mat('#ffffff', 0.9), dx, 1.2, 1.6)); } return g; };
P.stars = o => {
  const g = new THREE.Group(), m = mat('#fff6b0', 0.5, 0, { emissive: '#fff09a', emissiveIntensity: 0.8 });
  const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.9 : 2; i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const geo = new THREE.ShapeGeometry(shape);
  [[-20, 36], [-6, 42], [8, 34], [20, 40], [30, 31], [-30, 30]].forEach(([x, y]) => { const s = new THREE.Mesh(geo, m); s.position.set(x, y, 0.6); g.add(s); });
  return g;
};
P.vacuum = o => { const g = new THREE.Group(); g.add(mesh(rbox(6, 1.2, 4, 0.5), mat('#dfe8ef'), 0, 0.6, 0)); g.add(mesh(rbox(5, 3, 1, 0.4), mat('#c7d2da'), 0, 1.6, -1.5)); return g; };
P.cat = o => catModel();

// ---------- kitchen dressing ----------
const CT = 13.5; // counter top height
P.stool = o => { // bar stool: round seat, four splayed legs, foot ring. No back to clip through.
  const g = new THREE.Group(), wood = mat(o.color || '#c98a55'), metal = mat('#3d3d48', 0.35, 0.5);
  g.add(mesh(cyl(3.6, 3.4, 0.9, 32), wood, 0, o.h - 0.45, 0));
  g.add(mesh(cyl(3.0, 3.0, 0.3, 32), mat('#e9604f', 0.7), 0, o.h + 0.05, 0));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4, l = mesh(cyl(0.3, 0.3, o.h, 10), metal, Math.cos(a) * 2.2, o.h / 2 - 0.4, Math.sin(a) * 2.2); l.rotation.set(Math.sin(a) * -0.12, 0, Math.cos(a) * 0.12); g.add(l); }
  g.add(mesh(new THREE.TorusGeometry(2.3, 0.18, 8, 28).rotateX(Math.PI / 2), metal, 0, o.h * 0.35, 0));
  g.userData.solid = [[-3.5, 3.5, o.h, -3.5, 3.5]];
  return g;
};
P.microwave = o => {
  const g = new THREE.Group(), y = CT;
  g.add(mesh(rbox(9, 5.4, 6.4, 0.5), mat('#f4f6fa', 0.4), 0, y + 2.7, 0));
  g.add(mesh(rbox(5.8, 4, 0.3, 0.2), mat('#22303d', 0.15, 0.3), -1.2, y + 2.7, 3.2));
  g.add(mesh(rbox(2.2, 4.2, 0.3, 0.2), mat('#c7d2da', 0.4), 3.1, y + 2.7, 3.2));
  for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.35, 0.35, 0.3, 12).rotateX(Math.PI / 2), mat('#3d3d48'), 3.1, y + 4 - i * 1.1, 3.4));
  g.add(mesh(new THREE.PlaneGeometry(1.4, 0.5), mat('#7cf2a5', 0.4, 0, { emissive: '#3dff8a', emissiveIntensity: 0.6 }), 3.1, y + 4.6, 3.36, false));
  return g;
};
P.dishrack = o => {
  const g = new THREE.Group(), y = CT, wire = mat('#c7d2da', 0.3, 0.5);
  g.add(mesh(rbox(9, 0.4, 5, 0.15), wire, 0, y + 0.2, 0));
  for (let i = 0; i < 6; i++) { const pl = mesh(cyl(2.1, 2.1, 0.22, 28).rotateX(Math.PI / 2), mat(['#ffffff', '#bfe3ff', '#ffe0a8'][i % 3], 0.35), -3.3 + i * 1.2, y + 2.4, 0); pl.rotation.z = 0.12; g.add(pl); }
  g.add(mesh(obstacleCup('#ff8fab'), mat('#ff8fab', 0.4), 3.6, y + 1.2, 1.2));
  return g;
};
function obstacleCup() { return cyl(0.9, 0.75, 2, 16); }
P.crock = o => {
  const g = new THREE.Group(), y = CT;
  g.add(mesh(cyl(1.6, 1.4, 3.6, 18), mat('#7cc6a6', 0.45), 0, y + 1.8, 0));
  const wood = mat('#d8a46a');
  for (const [dx, dz, rz, len] of [[-0.6, 0, 0.18, 6], [0.5, 0.3, -0.15, 6.4], [0, -0.5, 0.05, 5.6]]) { const s = mesh(cyl(0.16, 0.16, len, 8), wood, dx, y + 3.4 + len / 2 - 1.6, dz); s.rotation.z = rz; g.add(s); const head = mesh(sph(0.6, 12, 8).scale(1, 1.5, 0.4), wood, dx + Math.sin(-rz) * (len - 1.6), y + 3.6 + len - 1.6, dz); g.add(head); }
  return g;
};
P.mixer = o => {
  const g = new THREE.Group(), y = CT, m = mat('#ff6b6b', 0.35, 0.1);
  g.add(mesh(rbox(5, 1.2, 7, 0.5), m, 0, y + 0.6, 0));
  g.add(mesh(rbox(2.4, 7, 2.4, 0.8), m, 0, y + 4, -2.4));
  g.add(mesh(rbox(3, 2.6, 7.4, 1.1), m, 0, y + 8.4, 0.2));
  g.add(mesh(cyl(2.2, 1.6, 3, 24), mat('#e9eef5', 0.2, 0.7), 0, y + 2.6, 1.2));
  return g;
};
P.board = o => { // cutting board lying on the counter with vegetables
  const g = new THREE.Group(), y = CT;
  g.add(mesh(rbox(10, 0.7, 6.5, 0.3), mat('#d8a46a'), 0, y + 0.35, 0));
  const carrot = mesh(new THREE.ConeGeometry(0.6, 4.4, 12).rotateZ(Math.PI / 2), mat('#ff8c2b', 0.5), -1.5, y + 1.3, -1.2); g.add(carrot);
  g.add(mesh(sph(1.2, 16, 12), mat('#e94c3d', 0.4), 2.4, y + 1.85, 1));
  g.add(mesh(sph(1.0, 14, 10).scale(1, 0.8, 1), mat('#9bd34b', 0.5), -2.6, y + 1.5, 1.5));
  for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.9, 0.9, 0.2, 14), mat('#ffb3a0', 0.5), 1 + i * 0.5, y + 0.8 + i * 0.05, -1.6));
  return g;
};
P.pans = o => { // rail of hanging copper pans on the back wall
  const g = new THREE.Group(), y = o.y, copper = mat('#d9824a', 0.3, 0.6), dark = mat('#3d3d48', 0.4, 0.4);
  g.add(mesh(cyl(0.25, 0.25, o.w, 8).rotateZ(Math.PI / 2), dark, 0, y, 1));
  [[-0.35, 2.6, 'pan'], [-0.1, 2.1, 'pot'], [0.15, 1.7, 'ladle'], [0.38, 2.3, 'pan']].forEach(([f, r, k]) => {
    const x = f * o.w;
    g.add(mesh(cyl(0.1, 0.1, 1.6, 6), dark, x, y - 0.8, 1));
    if (k === 'pan') { g.add(mesh(cyl(r, r * 0.85, 0.8, 24).rotateX(Math.PI / 2), copper, x, y - 2.2 - r, 1.2)); g.add(mesh(rbox(0.6, 3.4, 0.4, 0.2), copper, x, y - 1.6, 1.1)); }
    else if (k === 'pot') { g.add(mesh(cyl(r, r, 3, 24), copper, x, y - 3.4, 1.6 + r * 0.2)); }
    else { g.add(mesh(cyl(0.15, 0.15, 4.5, 8), mat('#c7d2da', 0.3, 0.6), x, y - 2.8, 1)); g.add(mesh(sph(0.9, 14, 10, 0, 7, Math.PI / 2, Math.PI / 2), mat('#c7d2da', 0.3, 0.6), x, y - 5, 1.2)); }
  });
  return g;
};
P.backsplash = o => { // tiles between counter and cabinets
  const g = new THREE.Group();
  const tex = label(512, 128, (c, w, h) => { c.fillStyle = '#e6f4ef'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9e3da'; c.lineWidth = 3; for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(o.w / 40, 1);
  g.add(mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }), 0, o.y + o.h / 2, 0, false));
  return g;
};
P.stove = o => { // range along the right wall: oven, four burners, a steaming pot, a hood
  const g = new THREE.Group(), w = o.w, d = o.d, h = CT;
  g.add(mesh(new THREE.BoxGeometry(w, h - 0.7, d), mat('#86b9d6'), 0, (h - 0.7) / 2, 0));
  g.add(mesh(rbox(w + 0.8, 0.7, d + 0.8, 0.25), mat('#f2f2ee', 0.42), 0, h - 0.35, 0));
  const oven = new THREE.Group(); oven.position.set(-w / 2 - 0.1, h * 0.45, 0); g.add(oven);
  oven.add(mesh(rbox(0.6, h * 0.62, 11, 0.3), mat('#3d3d48', 0.35, 0.3), 0, 0, 0));
  oven.add(mesh(new THREE.BoxGeometry(0.3, h * 0.34, 7.5), mat('#ff9d4d', 0.3, 0, { emissive: '#ff7a1f', emissiveIntensity: 0.5 }), -0.25, -0.5, 0));
  oven.add(mesh(cyl(0.3, 0.3, 9, 10).rotateX(Math.PI / 2), mat('#c7d2da', 0.3, 0.6), -0.9, h * 0.27, 0));
  g.add(mesh(new THREE.BoxGeometry(0.2, h * 0.2, d - 1), mat('#2b2b33'), -w / 2 - 0.3, h * 0.9, 0));
  [[-1.5, -4.5, 1.9], [-1.5, 4.5, 1.5], [1.8, -4.5, 1.5], [1.8, 4.5, 1.9]].forEach(([dx, dz, r]) => { g.add(mesh(cyl(r, r, 0.25, 24), mat('#2b2b33', 0.5), dx, h + 0.12, dz, false)); const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.65, 0.12, 6, 20).rotateX(Math.PI / 2), mat('#ff5a2e', 0.4, 0, { emissive: '#ff3a1a', emissiveIntensity: 0.8 })); ring.position.set(dx, h + 0.28, dz); g.add(ring); });
  const pot = new THREE.Group(); pot.position.set(-1.5, h + 0.25, -4.5); g.add(pot);
  pot.add(mesh(cyl(2.4, 2.2, 3.8, 28), mat('#e94c3d', 0.35, 0.1), 0, 1.9, 0));
  pot.add(mesh(cyl(2.5, 2.5, 0.35, 28), mat('#c7d2da', 0.3, 0.6), 0, 3.95, 0));
  pot.add(mesh(sph(0.5, 12, 8), mat('#3d3d48'), 0, 4.4, 0));
  for (const s of [-1, 1]) pot.add(mesh(rbox(0.6, 0.5, 1.2, 0.2), mat('#3d3d48'), 0, 3, s * 2.6));
  g.userData.steam = new THREE.Vector3(o.x - 1.5, h + 5, o.z - 4.5);
  // Hood.
  g.add(mesh(new THREE.CylinderGeometry(3.4, 7.5, 5, 4, 1).rotateY(Math.PI / 4).scale(0.9, 1, 1.7), mat('#d7dee6', 0.3, 0.5), 0.8, 33, 0));
  g.add(mesh(rbox(3.4, 16, 4.4, 0.3), mat('#d7dee6', 0.3, 0.5), 1.9, 43.5, 0));
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.6, 4), mat('#ffe9a8', 0.3, 0, { emissive: '#ffd980', emissiveIntensity: 1 }), -3.3, 30.6, 0, false));
  g.userData.solid = [[-w / 2, w / 2, h, -d / 2, d / 2]];
  return g;
};
P.door = o => {
  const g = new THREE.Group(), fr = mat('#ffffff', 0.45);
  g.add(mesh(rbox(15, 30, 0.8, 0.2), mat('#e8c39e', 0.55), 0, 15, 0.2));
  for (const [x, y, w, h] of [[-8.2, 15.5, 1.4, 31], [8.2, 15.5, 1.4, 31], [0, 31, 17.8, 1.4]]) g.add(mesh(new THREE.BoxGeometry(w, h, 1.2), fr, x, y, 0.3));
  for (const [y, h] of [[22, 10], [8, 9]]) g.add(mesh(rbox(10.5, h, 0.4, 0.2), mat('#f2d4b2', 0.55), 0, y, 0.7));
  g.add(mesh(sph(0.7, 12, 8), mat('#ffd166', 0.25, 0.6), 5.6, 14, 1.1));
  return g;
};
P.clock = o => {
  const g = new THREE.Group();
  g.add(mesh(cyl(4.2, 4.2, 0.8, 40).rotateX(Math.PI / 2), mat('#ff6b6b', 0.4), 0, o.y, 0.4));
  g.add(mesh(cyl(3.6, 3.6, 0.85, 40).rotateX(Math.PI / 2), mat('#ffffff', 0.4), 0, o.y, 0.45));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const tk = mesh(new THREE.BoxGeometry(0.25, i % 3 ? 0.5 : 0.9, 0.1), mat('#3d3d48'), Math.sin(a) * 3, o.y + Math.cos(a) * 3, 0.9, false); tk.rotation.z = -a; g.add(tk); }
  const hh = mesh(new THREE.BoxGeometry(0.35, 2.1, 0.1), mat('#3d3d48'), 0.5, o.y + 0.9, 0.95, false); hh.rotation.z = -0.5; g.add(hh);
  const mh = mesh(new THREE.BoxGeometry(0.25, 3, 0.1), mat('#3d3d48'), -0.6, o.y + 1.3, 1, false); mh.rotation.z = 0.45; g.add(mh);
  return g;
};
P.wallshelf = o => {
  const g = new THREE.Group(), wood = mat('#c98a55');
  g.add(mesh(rbox(o.w, 0.7, 3.6, 0.2), wood, 0, o.y, 1.8));
  const cols = ['#ff8fab', '#ffd166', '#7cc6a6', '#bfe3ff', '#e94c3d'];
  for (let i = 0; i < 5; i++) { const x = -o.w / 2 + 2 + i * (o.w - 4) / 4; const h = 2.6 + (i % 3) * 0.7; g.add(mesh(cyl(1, 1, h, 16), mat('#e9f6ff', 0.15, 0, { transparent: true, opacity: 0.6 }), x, o.y + 0.35 + h / 2, 1.8, false)); g.add(mesh(cyl(0.85, 0.85, h * 0.6, 14), mat(cols[i], 0.6), x, o.y + 0.35 + h * 0.3, 1.8)); g.add(mesh(cyl(1.05, 1.05, 0.5, 16), mat('#c98a55', 0.6), x, o.y + 0.6 + h, 1.8)); }
  return g;
};
P.hutch = o => { // dresser with plates on display
  const g = new THREE.Group(), m = mat('#7cc6a6', 0.55), wood = mat('#c98a55');
  g.add(mesh(rbox(o.w, 12, 8, 0.5), m, 0, 6, 0));
  g.add(mesh(rbox(o.w + 0.6, 0.7, 8.6, 0.2), wood, 0, 12.3, 0));
  g.add(mesh(new THREE.BoxGeometry(o.w, 18, 1), m, 0, 21.5, -3.5));
  for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(1, 18, 4), m, sx * (o.w / 2 - 0.5), 21.5, -1.8));
  for (let k = 0; k < 2; k++) { g.add(mesh(new THREE.BoxGeometry(o.w - 1, 0.6, 4), wood, 0, 18 + k * 7, -1.8)); for (let i = 0; i < 4; i++) { const pl = mesh(cyl(2.1, 2.1, 0.25, 28).rotateX(Math.PI / 2), mat(['#ffffff', '#ffe0a8', '#bfe3ff', '#ffd1dc'][(i + k) % 4], 0.35), -o.w / 2 + 3 + i * (o.w - 6) / 3, 20.6 + k * 7, -2.4); pl.rotation.x = -0.15; g.add(pl); } }
  for (const sx of [-1, 1]) { g.add(mesh(rbox(o.w / 2 - 1, 8, 0.4, 0.2), mat('#9ad8bf', 0.55), sx * o.w / 4, 6, 4.1)); g.add(mesh(sph(0.5, 10, 8), mat('#ffd166', 0.3, 0.5), sx * 1.2, 6, 4.5)); }
  return g;
};
P.curtains = o => { // drawn back either side of a window in the left wall
  const g = new THREE.Group(), m = mat('#ffd1dc', 0.85);
  for (const s of [-1, 1]) { const c = mesh(rbox(1.2, o.h, 6, 0.5), m, 1, o.y, s * (o.w / 2 + 2)); g.add(c); for (let k = -1; k <= 1; k++) g.add(mesh(cyl(0.5, 0.5, o.h, 8), m, 1.4, o.y, s * (o.w / 2 + 2) + k * 1.8)); g.add(mesh(cyl(0.6, 0.6, 1.2, 10).rotateZ(Math.PI / 2), mat('#ff8fab'), 1.6, o.y - 3, s * (o.w / 2 + 2))); }
  g.add(mesh(cyl(0.35, 0.35, o.w + 12, 10).rotateX(Math.PI / 2), mat('#c98a55'), 1.2, o.y + o.h / 2 + 0.6, 0));
  g.add(mesh(rbox(3, 0.6, o.w + 2, 0.2), mat('#ffffff'), 1.2, o.y - o.h / 2 + 1.5, 0));
  for (let i = 0; i < 3; i++) { g.add(mesh(cyl(0.9, 0.7, 1.4, 12), mat('#e07a5f'), 2.2, o.y - o.h / 2 + 2.5, -5 + i * 5)); g.add(mesh(sph(1.2, 10, 8).scale(1, 0.8, 1), mat('#5bb36a', 0.55), 2.2, o.y - o.h / 2 + 3.9, -5 + i * 5)); }
  return g;
};
P.pendant = o => {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.1, 0.1, o.top - o.y, 6), mat('#3d3d48'), 0, (o.top + o.y) / 2 + 2, 0, false));
  g.add(mesh(new THREE.SphereGeometry(4.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffd166', 0.45, 0.1, { side: THREE.DoubleSide }), 0, o.y, 0));
  g.add(mesh(sph(1.3, 16, 12), mat('#fff6d8', 0.3, 0, { emissive: '#fff0c0', emissiveIntensity: 2 }), 0, o.y + 0.4, 0, false));
  const pl = new THREE.PointLight('#ffe2b0', 1.6, 60, 1.5); pl.position.set(0, o.y - 1, 0); g.add(pl);
  return g;
};
P.tableset = o => { // what sits on the dining table away from the track
  const g = new THREE.Group(), y = 10;
  const plate = (x, z, c) => { g.add(mesh(rbox(6.5, 0.12, 5, 0.06), mat('#ffe0a8', 0.8), x, y + 0.06, z, false)); g.add(mesh(cyl(2.2, 1.8, 0.35, 28), mat('#ffffff', 0.35), x, y + 0.3, z)); g.add(mesh(sph(1.1, 14, 10).scale(1, 0.45, 1), mat(c, 0.6), x, y + 0.6, z)); };
  plate(-1, -6.5, '#ffcf33'); plate(8, -6, '#e94c3d');
  const vase = new THREE.Group(); vase.position.set(-12, y, -6.5); g.add(vase);
  vase.add(mesh(cyl(1, 1.4, 4, 16), mat('#5d8fd6', 0.3, 0.1), 0, 2, 0));
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; vase.add(mesh(cyl(0.08, 0.08, 4, 5), mat('#5bb36a'), Math.cos(a) * 0.4, 5.5, Math.sin(a) * 0.4)); vase.add(mesh(sph(0.9, 10, 8), mat(['#ff6b6b', '#ffd166', '#ff9ec7'][i % 3], 0.6), Math.cos(a) * 1.1, 7.6 + (i % 2) * 0.6, Math.sin(a) * 1.1)); }
  for (const [x, c] of [[3.6, '#ffffff'], [5.2, '#3d3d48']]) { g.add(mesh(cyl(0.6, 0.7, 2.2, 14), mat(c, 0.4), x, y + 1.1, -9.3)); g.add(mesh(sph(0.6, 12, 8), mat('#c7d2da', 0.3, 0.6), x, y + 2.3, -9.3)); }
  g.add(mesh(rbox(3, 2.4, 1.2, 0.2), mat('#c98a55'), -6, y + 1.2, -9.5));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(2.6, 2, 0.08), mat('#ffffff', 0.9), -6, y + 2.6, -9.6 + i * 0.25));
  return g;
};
P.bin = o => { const g = new THREE.Group(); g.add(mesh(cyl(3, 2.6, 9, 24), mat('#c7d2da', 0.3, 0.5), 0, 4.5, 0)); g.add(mesh(cyl(3.2, 3.2, 0.8, 24), mat('#7cc6a6', 0.4), 0, 9.3, 0)); g.add(mesh(rbox(2.6, 0.8, 1, 0.3), mat('#3d3d48'), 0, 1.2, 3)); return g; };
P.petbowl = o => { const g = new THREE.Group(); g.add(mesh(cyl(2.4, 2.8, 1.4, 24), mat('#ff8fab', 0.4), 0, 0.7, 0)); for (let i = 0; i < 9; i++) g.add(mesh(sph(0.45, 8, 6), mat('#b5743b', 0.8), Math.cos(i * 2.4) * 1.2, 1.4, Math.sin(i * 2.4) * 1.2)); return g; };
P.wainscot = o => { // a lower band of wall colour all around the room, plus a chair rail
  const g = new THREE.Group(), [x0, x1, z0, z1] = o.box, m = mat(o.color, 0.7), rail = mat('#ffffff', 0.45), h = o.h;
  for (const [x, z, w, d] of [[(x0 + x1) / 2, z0 + 0.05, x1 - x0, 0.1], [(x0 + x1) / 2, z1 - 0.05, x1 - x0, 0.1], [x0 + 0.05, (z0 + z1) / 2, 0.1, z1 - z0], [x1 - 0.05, (z0 + z1) / 2, 0.1, z1 - z0]]) {
    g.add(mesh(new THREE.BoxGeometry(w, h, d), m, x, h / 2, z, false));
    g.add(mesh(new THREE.BoxGeometry(w + (d > 1 ? 0 : 0), 0.8, d + 0.7), rail, x, h, z, false));
  }
  return g;
};



// ---------- bathroom ----------
P.tiles = o => { // tiled lower walls all round
  const g = new THREE.Group(), [x0, x1, z0, z1] = o.box, h = o.h;
  const tex = label(256, 256, (c, w, hh) => { c.fillStyle = '#9fdcef'; c.fillRect(0, 0, w, hh); c.fillStyle = '#b8e7f5'; c.fillRect(0, 0, 64, 64); c.fillRect(128, 128, 64, 64); c.fillRect(64, 192, 64, 64); c.fillRect(192, 64, 64, 64); c.strokeStyle = '#ffffff'; c.lineWidth = 4; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64, hh); c.stroke(); c.beginPath(); c.moveTo(0, k * 64); c.lineTo(w, k * 64); c.stroke(); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  for (const [x, z, w, ry] of [[(x0 + x1) / 2, z0 + 0.06, x1 - x0, 0], [(x0 + x1) / 2, z1 - 0.06, x1 - x0, Math.PI], [x0 + 0.06, (z0 + z1) / 2, z1 - z0, Math.PI / 2], [x1 - 0.06, (z0 + z1) / 2, z1 - z0, -Math.PI / 2]]) {
    const tx = tex.clone(); tx.needsUpdate = true; tx.repeat.set(w / 8, h / 8);
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.25 }), x, h / 2, z, false); m.rotation.y = ry; g.add(m);
    const trim = mesh(new THREE.BoxGeometry(w, 0.7, 0.6), mat('#5cc8ff', 0.4), x, h, z, false); trim.rotation.y = ry; g.add(trim);
  }
  return g;
};
P.vanity = o => {
  const g = new THREE.Group(), m = mat('#ffffff', 0.45), wood = mat('#9fd8f2', 0.5);
  g.add(mesh(new THREE.BoxGeometry(o.w, o.h - 0.8, o.d), wood, 0, (o.h - 0.8) / 2, 0));
  g.add(mesh(rbox(o.w + 0.8, 0.8, o.d + 0.8, 0.3), m, 0, o.h - 0.4, 0));
  for (let i = 0; i < 4; i++) { const x = -o.w / 2 + o.w / 8 + i * o.w / 4; g.add(mesh(rbox(o.w / 4 - 0.8, o.h - 3, 0.4, 0.2), mat('#c4e8f8', 0.5), x, (o.h - 0.8) / 2, o.d / 2 + 0.15)); g.add(mesh(sph(0.45, 10, 8), mat('#ffffff', 0.3, 0.4), x, o.h * 0.7, o.d / 2 + 0.5)); }
  const [bx, bz] = o.basin, lx = bx - o.x, lz = bz - o.z;
  g.add(mesh(cyl(2.8, 2.4, 1.2, 28), m, lx, o.h + 0.6, lz));
  g.add(mesh(cyl(2.3, 2.1, 0.2, 28), mat('#a9d6e8', 0.2, 0.2), lx, o.h + 1.15, lz, false));
  const chrome = mat('#e9eef5', 0.15, 0.85);
  g.add(mesh(cyl(0.35, 0.4, 3, 12), chrome, lx, o.h + 1.5, lz - 3.4));
  g.add(mesh(cyl(0.25, 0.25, 2, 10).rotateX(Math.PI / 2), chrome, lx, o.h + 2.9, lz - 2.5));
  // mirror on the wall behind, toothbrush cup, soap pump
  g.add(mesh(rbox(20, 15, 0.6, 1.2), mat('#ffffff', 0.4), lx + 4, o.h + 14, -o.d / 2 + 0.3));
  g.add(mesh(new THREE.PlaneGeometry(18, 13), mat('#cfe9f5', 0.05, 0.9), lx + 4, o.h + 14, -o.d / 2 + 0.65, false));
  g.add(mesh(cyl(0.9, 0.8, 2.2, 14), mat('#ffd166', 0.4), lx + 8, o.h + 1.1, lz - 1));
  for (const [dx, c] of [[-0.3, '#ff6b6b'], [0.3, '#3aa0ff']]) { const b = mesh(cyl(0.12, 0.12, 3.6, 6), mat(c), lx + 8 + dx, o.h + 2.6, lz - 1); b.rotation.z = dx * 0.5; g.add(b); }
  g.add(mesh(cyl(0.8, 0.9, 2.6, 14), mat('#7cc6a6', 0.4), lx + 11, o.h + 1.3, lz - 1)); g.add(mesh(cyl(0.2, 0.2, 1, 8), mat('#ffffff'), lx + 11, o.h + 3, lz - 1));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.tub = o => { // bathtub with a water surface the track dips into
  const g = new THREE.Group(), m = mat('#ffffff', 0.3), wall = 2, inner = 3;
  for (const [x, z, w, d] of [[-o.w / 2 + wall / 2, 0, wall, o.d], [o.w / 2 - wall / 2, 0, wall, o.d], [0, -o.d / 2 + wall / 2, o.w, wall], [0, o.d / 2 - wall / 2, o.w, wall]]) g.add(mesh(rbox(w, o.h, d, 0.8), m, x, o.h / 2, z));
  g.add(mesh(new THREE.BoxGeometry(o.w - wall * 2, inner, o.d - wall * 2), m, 0, inner / 2, 0));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(o.w - wall * 2, o.d - wall * 2), new THREE.MeshStandardMaterial({ color: '#7fd3ff', transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.1, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.position.y = 6.75; water.renderOrder = 3; g.add(water); g.userData.water = water;
  const foam = mat('#ffffff', 0.9);
  for (let i = 0; i < 14; i++) { const a = i * 2.39; const fx = Math.cos(a) * (o.w / 2 - 3.5), fz = -o.d / 2 + 3 + (i / 14) * (o.d - 6); g.add(mesh(sph(1 + (i % 3) * 0.4, 10, 8).scale(1, 0.4, 1), foam, Math.sign(fx) * (o.w / 2 - 3), 6.85, fz, false)); }
  const chrome = mat('#e9eef5', 0.15, 0.85);
  g.add(mesh(cyl(0.6, 0.6, 3, 12), chrome, 0, o.h + 1.5, o.d / 2 - 1)); g.add(mesh(cyl(0.45, 0.45, 3, 10).rotateX(Math.PI / 2), chrome, 0, o.h + 3, o.d / 2 - 2.3));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.toilet = o => {
  const g = new THREE.Group(), m = mat('#ffffff', 0.3);
  g.add(mesh(cyl(3, 2.2, 6, 24), m, 0, 3, 0));
  g.add(mesh(cyl(4, 3.6, 1.6, 28).scale(1, 1, 1.25), m, 0, 6.6, 0.6));
  g.add(mesh(cyl(4.1, 4.1, 0.6, 28).scale(1, 1, 1.25), mat('#a5e3ff', 0.4), 0, 7.7, 0.6));
  g.add(mesh(rbox(9, 8, 4, 0.8), m, 0, 10, -5));
  g.add(mesh(rbox(9.6, 0.8, 4.6, 0.3), m, 0, 14.3, -5));
  g.add(mesh(rbox(1.6, 0.5, 0.8, 0.2), mat('#e9eef5', 0.2, 0.8), 3, 12.5, -2.8));
  const roll = new THREE.Group(); roll.position.set(-7, 9, -4); g.add(roll);
  roll.add(mesh(cyl(1.4, 1.4, 2.4, 20).rotateZ(Math.PI / 2), mat('#ffffff', 0.8), 0, 0, 0)); roll.add(mesh(cyl(0.15, 0.15, 3.2, 8).rotateZ(Math.PI / 2), mat('#e9eef5', 0.2, 0.8), 0, 0, 0));
  return g;
};
P.shower = o => {
  const g = new THREE.Group(), w = o.w, d = o.d;
  g.add(mesh(rbox(w, 1, d, 0.4), mat('#ffffff', 0.35), 0, 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(w - 2, 0.05, d - 2), mat('#d6eef7', 0.3), 0, 1.02, 0, false));
  g.add(mesh(cyl(0.8, 0.8, 0.1, 16), mat('#9aa3ad', 0.3, 0.6), 0, 1.06, 0, false));
  const chrome = mat('#e9eef5', 0.15, 0.85);
  g.add(mesh(cyl(0.25, 0.25, d, 10).rotateX(Math.PI / 2), chrome, w / 2, 40, 0));
  const curtain = mat('#ffd166', 0.85, 0, { side: THREE.DoubleSide });
  for (let k = 0; k < 6; k++) g.add(mesh(cyl(0.8, 0.8, 38, 10), curtain, w / 2 - 0.2, 20.5, d / 2 - 1 - k * 1.3));
  // head and hose on the wall the room's left
  g.add(mesh(cyl(0.3, 0.3, 30, 10), chrome, -w / 2 + 0.6, 16, 0));
  const arm = mesh(cyl(0.3, 0.3, 4, 10).rotateZ(Math.PI / 2), chrome, -w / 2 + 2.4, 31, 0); g.add(arm);
  const head = mesh(cyl(1.8, 1.2, 1, 20), chrome, -w / 2 + 4.6, 30.4, 0); head.rotation.z = -0.6; g.add(head);
  g.userData.head = new THREE.Vector3(o.x - w / 2 + 4.8, 29.6, o.z);
  return g;
};
P.towelrack = o => {
  const g = new THREE.Group(), chrome = mat('#e9eef5', 0.15, 0.85);
  g.add(mesh(cyl(0.3, 0.3, 16, 10).rotateX(Math.PI / 2), chrome, 1.6, o.y, 0));
  for (const s of [-1, 1]) g.add(mesh(cyl(0.3, 0.3, 1.6, 8).rotateZ(Math.PI / 2), chrome, 0.8, o.y, s * 8));
  g.add(mesh(rbox(1, 11, 7, 0.4), mat('#ff8fc8', 0.9), 2, o.y - 5, -3.5));
  g.add(mesh(rbox(1, 8, 6, 0.4), mat('#7fd3ff', 0.9), 2.6, o.y - 3.8, 3.8));
  return g;
};
P.basket = o => { const g = new THREE.Group(); g.add(mesh(cyl(3.6, 3, 8, 20), mat('#e8c39e', 0.8), 0, 4, 0)); for (let i = 0; i < 5; i++) g.add(mesh(cyl(3.62, 3.62, 0.3, 20), mat('#c9a37a', 0.8), 0, 1 + i * 1.6, 0, false)); g.add(mesh(sph(2.4, 12, 8).scale(1.2, 0.6, 1), mat('#ff8fc8', 0.9), 0.6, 8.4, 0)); g.add(mesh(sph(1.8, 12, 8).scale(1.2, 0.6, 1), mat('#7fd3ff', 0.9), -1.2, 8.6, 1)); return g; };
P.stepstool = o => {
  const g = new THREE.Group(), m = mat('#7cc6a6', 0.5);
  g.add(mesh(rbox(8, 1, 7, 0.4), m, 0, o.h - 0.5, 0));
  for (const s of [-1, 1]) g.add(mesh(rbox(1, o.h - 1, 7, 0.3), m, s * 3.4, (o.h - 1) / 2, 0));
  g.add(mesh(rbox(6, 0.8, 1, 0.2), m, 0, 2.5, 2.8));
  g.userData.solid = [[-4, 4, o.h, -3.5, 3.5]];
  return g;
};
P.tubducks = o => { const g = new THREE.Group(); for (const [x, z] of [[-6.5, -18], [6.8, -6], [-6.8, 9], [6.6, 21]]) { const d = obstacleModel('duck'); d.scale.setScalar(1.3); d.position.set(x, 6.35, z); d.rotation.y = x; g.add(d); } g.userData.bob = g.children; return g; };

// ---------- garage ----------
P.sportscar = o => { // the family car: trunk/hood tops at 9, roof at 13.5, matching the track over it
  const g = new THREE.Group(), red = mat('#e9503f', 0.3, 0.15), glass = mat('#20344a', 0.1, 0.4), dark = mat('#2b2b33', 0.6), chrome = mat('#e9eef5', 0.15, 0.85);
  g.add(mesh(rbox(46, 6.6, 20, 2.4), red, 0, 5.7, 0));
  // cabin: rear window -14..-10, roof -10..5, windshield 5..11
  const shape = new THREE.Shape(); shape.moveTo(-14.5, 0); shape.lineTo(-10, 4.5); shape.lineTo(5, 4.5); shape.lineTo(11.5, 0); shape.closePath();
  const cab = new THREE.ExtrudeGeometry(shape, { depth: 17, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 2 }); cab.translate(0, 0, -8.5);
  g.add(mesh(cab, red, 0, 8.6, 0));
  const win = new THREE.Shape(); win.moveTo(-13.2, 0.5); win.lineTo(-9.6, 4.0); win.lineTo(4.6, 4.0); win.lineTo(10.2, 0.5); win.closePath();
  for (const s of [-1, 1]) { const wg = new THREE.ShapeGeometry(win); const w = mesh(wg, glass, 0, 8.7, s * 9.15, false); if (s < 0) w.rotation.y = Math.PI, w.scale.x = -1; g.add(w); }
  const wsh = mesh(new THREE.PlaneGeometry(7.5, 15.5), glass, 8.4, 11.1, 0, false); wsh.rotation.set(0, Math.PI / 2, 0); wsh.rotateX(-0.95); g.add(wsh);
  const rwin = mesh(new THREE.PlaneGeometry(5.8, 15.5), glass, -12.1, 11.1, 0, false); rwin.rotation.set(0, -Math.PI / 2, 0); rwin.rotateX(-0.8); g.add(rwin);
  for (const [x, z] of [[-15, 10], [15, 10], [-15, -10], [15, -10]]) {
    const wheel = new THREE.Group(); wheel.position.set(x, 4.2, z); g.add(wheel);
    wheel.add(mesh(cyl(4.2, 4.2, 3, 28).rotateX(Math.PI / 2), dark, 0, 0, 0));
    wheel.add(mesh(cyl(2.4, 2.4, 3.1, 20).rotateX(Math.PI / 2), chrome, 0, 0, 0));
  }
  for (const s of [-1, 1]) { g.add(mesh(sph(1.4, 14, 10).scale(0.5, 1, 1.4), mat('#fff6c8', 0.2, 0, { emissive: '#fff2b0', emissiveIntensity: 0.6 }), 23.1, 6.8, s * 6.5)); g.add(mesh(rbox(0.6, 1.4, 4, 0.3), mat('#ff3b3b', 0.3, 0, { emissive: '#ff2020', emissiveIntensity: 0.4 }), -23.1, 7, s * 6.5)); }
  g.add(mesh(rbox(1, 2, 20.4, 0.5), dark, 23.4, 3.2, 0)); g.add(mesh(rbox(1, 2, 20.4, 0.5), dark, -23.4, 3.2, 0));
  g.add(mesh(new THREE.BoxGeometry(0.2, 2, 6), mat('#ffffff', 0.5), 23.95, 3.2, 0, false)); g.add(mesh(new THREE.BoxGeometry(0.2, 2, 6), mat('#ffffff', 0.5), -23.95, 3.2, 0, false));
  for (const s of [-1, 1]) g.add(mesh(rbox(2, 1.2, 1, 0.3), red, 6, 10, s * 10.3));
  g.userData.solid = [[-23, 23, 9, -10, 10]];
  return g;
};
P.toolcab = o => {
  const g = new THREE.Group(), m = mat(o.color, 0.35, 0.2), handle = mat('#e9eef5', 0.2, 0.8);
  g.add(mesh(rbox(o.w, o.h - 1.2, o.d, 0.4), m, 0, (o.h - 1.2) / 2 + 1.2, 0));
  g.add(mesh(new THREE.BoxGeometry(o.w + 0.4, 0.4, o.d + 0.4), mat('#2b2b33', 0.5), 0, o.h - 0.1, 0));
  const rows = Math.max(3, Math.round(o.h / 2.2));
  for (let i = 0; i < rows; i++) { const y = 1.8 + i * (o.h - 2.6) / rows + 0.6; for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(o.w - 1, 0.12, 0.1), mat('#00000033', 0.5), 0, y - 0.8, s * (o.d / 2 + 0.03), false)); g.add(mesh(rbox(o.w * 0.4, 0.4, 0.4, 0.15), handle, 0, y, s * (o.d / 2 + 0.25))); } }
  for (const [x, z] of [[o.w / 2 - 1.2, o.d / 2 - 1.2], [-o.w / 2 + 1.2, o.d / 2 - 1.2], [o.w / 2 - 1.2, -o.d / 2 + 1.2], [-o.w / 2 + 1.2, -o.d / 2 + 1.2]]) g.add(mesh(cyl(0.6, 0.6, 1.2, 12).rotateZ(Math.PI / 2), mat('#2b2b33'), x, 0.6, z));
  g.userData.solid = [[-o.w / 2, o.w / 2, o.h, -o.d / 2, o.d / 2]];
  return g;
};
P.workbench = o => {
  const g = new THREE.Group(), wood = mat('#c98a55'), metal = mat('#3d3d48', 0.4, 0.4);
  g.add(mesh(rbox(o.w, 1.2, o.d, 0.3), wood, 0, o.h - 0.6, 0));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(new THREE.BoxGeometry(1, o.h - 1.2, 1), metal, sx * (o.w / 2 - 1), (o.h - 1.2) / 2, sz * (o.d / 2 - 1)));
  g.add(mesh(new THREE.BoxGeometry(o.w - 2, 0.6, o.d - 2), wood, 0, 3, 0));
  // pegboard with tool silhouettes
  const board = label(512, 256, (c, w, h) => { c.fillStyle = '#d8b88a'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8956a'; for (let y = 12; y < h; y += 24) for (let x = 12; x < w; x += 24) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } });
  g.add(mesh(new THREE.PlaneGeometry(o.w, 18), new THREE.MeshStandardMaterial({ map: board, roughness: 0.8 }), 0, o.h + 12, -o.d / 2 + 0.2, false));
  const tool = (x, y, c, k) => { const t = new THREE.Group(); t.position.set(x, o.h + y, -o.d / 2 + 0.8); g.add(t); if (k === 'hammer') { t.add(mesh(rbox(0.6, 6, 0.5, 0.2), mat('#c98a55'), 0, 0, 0)); t.add(mesh(rbox(3, 1.2, 0.8, 0.2), mat('#9aa3ad', 0.3, 0.7), 0, 3, 0)); } else if (k === 'wrench') { t.add(mesh(rbox(0.7, 7, 0.3, 0.2), mat(c, 0.3, 0.6), 0, 0, 0)); t.add(mesh(new THREE.TorusGeometry(0.9, 0.3, 6, 12, 4.5), mat(c, 0.3, 0.6), 0, 3.8, 0)); } else if (k === 'saw') { t.add(mesh(new THREE.BoxGeometry(7, 2.4, 0.1), mat('#c7d2da', 0.3, 0.7), 0, 0, 0)); t.add(mesh(rbox(2, 2.6, 0.6, 0.4), mat(c), -4.2, 0.2, 0)); } else { t.add(mesh(rbox(0.6, 4, 0.6, 0.2), mat(c), 0, 0, 0)); t.add(mesh(cyl(0.15, 0.15, 3, 6), mat('#9aa3ad', 0.3, 0.7), 0, -3.4, 0)); } };
  tool(-14, 12, '#e9503f', 'hammer'); tool(-8, 11, '#9aa3ad', 'wrench'); tool(-4, 12, '#7d8a96', 'wrench'); tool(4, 13, '#ffd166', 'saw'); tool(12, 12, '#3a7bff', 'driver'); tool(15, 12, '#e9503f', 'driver');
  g.add(mesh(rbox(5, 3, 3, 0.5), mat('#e9503f', 0.4), -12, o.h + 1.5, 1));
  g.add(mesh(cyl(1.2, 1.2, 2.4, 14), mat('#7cc6a6', 0.4), 8, o.h + 1.2, 2));
  return g;
};
P.metalshelf = o => {
  const g = new THREE.Group(), metal = mat('#8a96a3', 0.4, 0.5), cols = ['#c98a55', '#e8c39e', '#3a7bff', '#e9503f', '#7cc6a6'];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(new THREE.BoxGeometry(0.8, o.h, 0.8), metal, sx * o.w / 2, o.h / 2, sz * o.d / 2));
  for (let k = 0; k < 4; k++) {
    const y = 2 + k * (o.h - 3) / 3; g.add(mesh(new THREE.BoxGeometry(o.w, 0.4, o.d), metal, 0, y, 0));
    for (let i = 0; i < 3; i++) { const bw = 5 + ((i + k) % 3), bh = 4 + ((i * 2 + k) % 3); g.add(mesh(rbox(bw, bh, o.d - 2, 0.2), mat(cols[(i + k) % 5], 0.8), -o.w / 2 + 4 + i * 8.5, y + 0.2 + bh / 2, 0)); }
  }
  return g;
};
P.tires = o => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { g.add(mesh(new THREE.TorusGeometry(3.6, 1.6, 12, 28).rotateX(Math.PI / 2), mat('#2b2b33', 0.8), (i % 2) * 0.6, 1.6 + i * 3.1, 0)); } return g; };
P.drum = o => { const g = new THREE.Group(), m = mat(o.color || '#e9503f', 0.4, 0.3); g.add(mesh(cyl(3.2, 3.2, 10, 24), m, 0, 5, 0)); for (const y of [3, 7]) g.add(mesh(new THREE.TorusGeometry(3.25, 0.25, 6, 24).rotateX(Math.PI / 2), m, 0, y, 0, false)); g.add(mesh(cyl(0.5, 0.5, 0.4, 10), mat('#3d3d48'), 1.5, 10.1, 0)); return g; };
P.bike = o => {
  const g = new THREE.Group(), frame = mat('#3a7bff', 0.35, 0.3), tyre = mat('#2b2b33', 0.7);
  for (const z of [-6, 6]) { g.add(mesh(new THREE.TorusGeometry(4, 0.5, 8, 28).rotateY(Math.PI / 2), tyre, 0, 4.5, z)); for (let k = 0; k < 6; k++) { const s = mesh(cyl(0.06, 0.06, 7.6, 4), mat('#c7d2da', 0.3, 0.7), 0, 4.5, z); s.rotation.x = k / 6 * Math.PI; g.add(s); } }
  const bar = (a, b) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = mesh(cyl(0.35, 0.35, A.distanceTo(B), 8), frame, 0, 0, 0); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(m); };
  bar([0, 4.5, -6], [0, 9, -1]); bar([0, 9, -1], [0, 9, 4]); bar([0, 4.5, -6], [0, 4.6, 1]); bar([0, 4.6, 1], [0, 9, -1]); bar([0, 4.5, 6], [0, 10.5, 4]); bar([0, 9, -1], [0, 10.5, -1.5]);
  g.add(mesh(rbox(1.6, 0.6, 3, 0.3), mat('#2b2b33'), 0, 10.8, -1.6)); g.add(mesh(cyl(0.3, 0.3, 5, 8).rotateZ(Math.PI / 2), mat('#2b2b33'), 0, 10.8, 4.2));
  g.rotation.y = 0.2;
  return g;
};
P.garagedoor = o => { // big roll-up door on the wall, with a row of windows showing the street
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(o.w + 3, o.h + 2, 0.8), mat('#ffffff', 0.5), 0, (o.h + 2) / 2, 0.2));
  const panel = mat('#e3ddd2', 0.55);
  for (let i = 0; i < 6; i++) { const y = 2.6 + i * (o.h - 2) / 6; g.add(mesh(rbox(o.w, (o.h - 2) / 6 - 0.5, 0.6, 0.25), panel, 0, y + 1.6, 0.7)); }
  const sky = label(256, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6cc3ff'); gr.addColorStop(1, '#cdeeff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#8fd18a'; c.fillRect(0, h * 0.72, w, h); });
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.PlaneGeometry(o.w / 7, 3.2), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }), -o.w / 2 + o.w / 12 + i * o.w / 6 + 1, o.h - 6.5, 1.05, false));
  g.add(mesh(rbox(4, 1, 1, 0.3), mat('#9aa3ad', 0.3, 0.6), 0, 5, 1.2));
  return g;
};
P.tubes = o => { const g = new THREE.Group(); for (const [x, z] of [[-35, -20], [0, -20], [35, -20], [-35, 25], [0, 25], [35, 25]]) { g.add(mesh(rbox(18, 1, 2.4, 0.4), mat('#e9eef5', 0.4), x, o.y - 0.5, z, false)); g.add(mesh(cyl(0.5, 0.5, 16, 10).rotateZ(Math.PI / 2), mat('#ffffff', 0.3, 0, { emissive: '#f4fbff', emissiveIntensity: 1.6 }), x, o.y - 1.2, z, false)); } return g; };
P.cones = o => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const c = obstacleModel('cone'); c.scale.setScalar(2); c.position.set(i * 0.4, i * 1.4, 0); g.add(c); } return g; };
P.paintcans = o => { const g = new THREE.Group(); [['#e9503f', 0, 0], ['#3a7bff', 4, 1], ['#ffd166', -3, 3], ['#7cc6a6', 1, 5]].forEach(([c, x, z]) => { const k = obstacleModel('can', c); k.scale.setScalar(2.4); k.position.set(x, 0, z); g.add(k); }); return g; };
P.ladder = o => { const g = new THREE.Group(), m = mat('#c7d2da', 0.3, 0.6); for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(0.6, 32, 0.8), m, -1.5, 16, s * 3); r.rotation.z = 0.12; g.add(r); } for (let i = 0; i < 9; i++) { const y = 2 + i * 3.4; g.add(mesh(cyl(0.3, 0.3, 6, 8).rotateX(Math.PI / 2), m, -1.5 + y * 0.12 - 1.9, y, 0)); } return g; };
P.stain = o => { const g = new THREE.Group(); const s = mesh(new THREE.CircleGeometry(o.s, 24), mat('#3d3a36', 0.25, 0.3, { transparent: true, opacity: 0.35 }), 0, 0.03, 0, false); s.rotation.x = -Math.PI / 2; s.scale.set(1, 0.7, 1); g.add(s); return g; };

export function buildProp(o) {
  const f = P[o.type]; if (!f) return null;
  const g = f(o);
  g.position.set(o.x, o.yBase || 0, o.z);
  if (o.type !== 'chair' && o.rot) g.rotation.y = o.rot;
  g.name = o.type;
  return g;
}

// ---------- obstacles ----------
export function obstacleModel(kind, tint) {
  const g = new THREE.Group();
  if (kind === 'mug') {
    const m = mat(tint || '#ffffff', 0.4);
    g.add(mesh(cyl(0.72, 0.62, 1.6, 22), m, 0, 0.8, 0));
    g.add(mesh(cyl(0.6, 0.6, 0.05, 22), mat('#6b3f2a', 0.3), 0, 1.5, 0));
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), m); h.position.set(0.78, 0.85, 0); h.castShadow = true; g.add(h);
    g.add(mesh(cyl(0.73, 0.73, 0.3, 22), mat('#ff8fab', 0.5), 0, 1.1, 0));
  } else if (kind === 'block') {
    const cols = ['#ff6b6b', '#3aa0ff', '#ffd166', '#7cc6a6'], c = cols[Math.floor(Math.random() * 4)];
    g.add(mesh(rbox(1.2, 1.2, 1.2, 0.18), mat(c), 0, 0.6, 0));
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) g.add(mesh(cyl(0.2, 0.2, 0.2, 12), mat(c), x, 1.3, z));
  } else if (kind === 'apple') {
    g.add(mesh(sph(0.62).scale(1, 0.92, 1), mat('#e94c3d', 0.45), 0, 0.6, 0));
    g.add(mesh(cyl(0.05, 0.06, 0.4, 6), mat('#5a3d36'), 0, 1.25, 0));
    const leaf = mesh(sph(0.22, 8, 6).scale(1.6, 0.3, 0.8), mat('#5bb36a'), 0.22, 1.3, 0); leaf.rotation.z = -0.4; g.add(leaf);
  } else if (kind === 'ball') {
    g.add(mesh(sph(0.82, 24, 16), mat('#ff6b6b', 0.4), 0, 0.82, 0));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.12, 8, 30), mat('#ffffff', 0.4)); band.position.y = 0.82; band.rotation.x = Math.PI / 2; g.add(band);
    const band2 = band.clone(); band2.rotation.set(0, 0, 0); band2.material = mat('#ffd166', 0.4); g.add(band2);
  } else if (kind === 'toycar') {
    g.add(mesh(rbox(1.1, 0.5, 1.9, 0.2), mat('#7cc6a6'), 0, 0.45, 0));
    g.add(mesh(rbox(0.9, 0.45, 0.9, 0.2), mat('#dff1f7'), 0, 0.85, -0.1));
    for (const [x, z] of [[0.55, 0.6], [-0.55, 0.6], [0.55, -0.6], [-0.55, -0.6]]) g.add(mesh(cyl(0.22, 0.22, 0.2, 12).rotateZ(Math.PI / 2), mat('#2b2b33'), x, 0.22, z));
  } else if (kind === 'popcorn') {
    const tex = label(64, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e94c3d'; c.fillRect(i * 8, 0, 8, h); } });
    tex.wrapS = THREE.RepeatWrapping;
    g.add(mesh(cyl(0.72, 0.5, 1.4, 16, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }), 0, 0.7, 0));
    for (let i = 0; i < 7; i++) g.add(mesh(sph(0.26, 8, 6), mat('#fff6dc', 0.8), Math.cos(i) * 0.35, 1.45 + (i % 3) * 0.12, Math.sin(i) * 0.35));
  } else if (kind === 'remote') {
    g.add(mesh(rbox(0.7, 0.35, 2.2, 0.15), mat('#2b2b33', 0.4), 0, 0.18, 0));
    [['#e94c3d', -0.6], ['#3aa0ff', 0], ['#ffd166', 0.5]].forEach(([c, z]) => g.add(mesh(cyl(0.12, 0.12, 0.08, 10), mat(c), 0, 0.38, z)));
  } else if (kind === 'book') {
    g.add(mesh(rbox(1.5, 0.5, 2, 0.06), mat('#9b6bff'), 0, 0.25, 0));
    g.add(mesh(new THREE.BoxGeometry(1.4, 0.4, 1.9), mat('#fff6dc'), 0.06, 0.25, 0));
  } else if (kind === 'slipper') {
    g.add(mesh(rbox(1.2, 0.5, 2.4, 0.22), mat('#ff9ec7', 0.8), 0, 0.25, 0));
    g.add(mesh(sph(0.4, 10, 8), mat('#ffffff', 0.9), 0, 0.6, 0.6));
  } else if (kind === 'duck') {
    g.add(mesh(sph(0.62, 18, 12).scale(1.15, 0.85, 1), mat('#ffd23f', 0.4), 0, 0.55, 0));
    g.add(mesh(sph(0.38, 16, 12), mat('#ffd23f', 0.4), 0, 1.2, 0.35));
    g.add(mesh(sph(0.16, 10, 8).scale(1.4, 0.5, 1.3), mat('#ff8c2b', 0.5), 0, 1.15, 0.72));
    for (const sx of [-1, 1]) g.add(mesh(sph(0.06, 8, 6), mat('#222'), sx * 0.18, 1.3, 0.66));
  }
  else if (kind === 'bottle') {
    g.add(mesh(rbox(0.9, 1.4, 0.6, 0.25), mat(tint || '#ff8fc8', 0.35), 0, 0.7, 0));
    g.add(mesh(cyl(0.2, 0.25, 0.4, 10), mat('#ffffff', 0.4), 0, 1.6, 0)); g.add(mesh(rbox(0.5, 0.2, 0.25, 0.08), mat('#ffffff', 0.4), 0.2, 1.85, 0));
    g.add(mesh(new THREE.PlaneGeometry(0.6, 0.6), mat('#ffffff', 0.6), 0, 0.75, 0.31, false));
  } else if (kind === 'soapbar') {
    g.add(mesh(rbox(1.3, 0.55, 0.9, 0.25), mat('#b8f0d6', 0.3), 0, 0.28, 0));
    for (let i = 0; i < 4; i++) g.add(mesh(sph(0.18 + (i % 2) * 0.08, 8, 6), mat('#ffffff', 0.2, 0, { transparent: true, opacity: 0.8 }), -0.4 + i * 0.28, 0.65 + (i % 2) * 0.1, 0.1));
  } else if (kind === 'cone') {
    g.add(mesh(rbox(1.3, 0.2, 1.3, 0.1), mat('#ff7a1f', 0.5), 0, 0.1, 0));
    g.add(mesh(new THREE.ConeGeometry(0.5, 1.8, 16), mat('#ff7a1f', 0.5), 0, 1.05, 0));
    g.add(mesh(cyl(0.3, 0.38, 0.35, 16), mat('#ffffff', 0.4), 0, 1.15, 0));
  } else if (kind === 'can') {
    g.add(mesh(cyl(0.7, 0.7, 1.4, 20), mat('#c7d2da', 0.3, 0.6), 0, 0.7, 0));
    g.add(mesh(cyl(0.71, 0.71, 0.8, 20), mat(tint || '#3a7bff', 0.5), 0, 0.75, 0));
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 16, Math.PI), mat('#9aa3ad', 0.3, 0.6)); h.position.y = 1.4; g.add(h);
    g.add(mesh(cyl(0.6, 0.6, 0.05, 16), mat(tint || '#3a7bff', 0.3), 0, 1.42, 0, false));
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

// ---------- troublemakers ----------
export function catModel() {
  const g = new THREE.Group(), fur = mat('#f2a65a', 0.75), cream = mat('#fff1dc', 0.8), dark = mat('#2b2230', 0.4);
  const body = mesh(sph(5, 24, 18).scale(1, 1.15, 0.9), fur, 0, 5.5, 0); g.add(body);
  g.add(mesh(sph(3.2, 20, 14).scale(1, 1.2, 0.6), cream, 0, 5.2, 3));
  const head = new THREE.Group(); head.position.set(0, 12.5, 1.2); g.add(head); g.userData.head = head;
  head.add(mesh(sph(3.6, 24, 18).scale(1.1, 0.95, 1), fur, 0, 0, 0));
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(1.4, 2.6, 4), fur, sx * 2.2, 3.2, -0.3); ear.rotation.z = -sx * 0.25; head.add(ear);
    head.add(mesh(sph(0.75, 14, 10), mat('#ffffff', 0.3), sx * 1.3, 0.5, 3.1));
    const pupil = mesh(sph(0.42, 12, 8), dark, sx * 1.3, 0.5, 3.6); head.add(pupil);
    for (let k = -1; k <= 1; k++) { const w = mesh(cyl(0.04, 0.04, 3, 4), mat('#ffffff'), sx * 2.6, -0.6 + k * 0.4, 2.8, false); w.rotation.z = Math.PI / 2 + k * 0.15 * sx; head.add(w); }
  }
  head.add(mesh(sph(0.4, 10, 8), mat('#ff8fab', 0.4), 0, -0.4, 3.5));
  head.add(mesh(sph(1.4, 14, 10).scale(1.2, 0.8, 0.8), cream, 0, -1, 2.7));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(2.4, 0.5, 0.2), mat('#d9863c'), 0, 9 - i * 1.4, -4.3, false));
  const tail = new THREE.Mesh(new THREE.TorusGeometry(4, 0.8, 10, 20, Math.PI * 1.1), fur); tail.position.set(4, 2.2, -2); tail.rotation.set(Math.PI / 2, 0, 0.8); tail.castShadow = true; g.add(tail); g.userData.tail = tail;
  const paw = new THREE.Group(); g.add(paw); g.userData.paw = paw;
  const arm = mesh(cyl(1.1, 1.2, 1, 14), fur, 0, 0, 0); paw.add(arm); g.userData.arm = arm;
  const pad = mesh(sph(1.5, 16, 12).scale(1, 0.7, 1.15), cream, 0, 0, 0); paw.add(pad); g.userData.pad = pad;
  for (const dx of [-0.7, 0, 0.7]) pad.add(mesh(sph(0.35, 8, 6), mat('#ff8fab', 0.5), dx, -0.8, 0.8));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
export function vacuumModel() {
  const g = new THREE.Group();
  g.add(mesh(cyl(1.9, 1.9, 0.9, 32), mat('#f4f6fa', 0.35, 0.1), 0, 0.45, 0));
  g.add(mesh(cyl(1.95, 1.95, 0.35, 32), mat('#3d3d48', 0.5), 0, 0.25, 0));
  g.add(mesh(cyl(1.2, 1.2, 0.2, 24), mat('#c7d2da', 0.3, 0.3), 0, 0.95, 0));
  const eye = mesh(sph(0.22, 10, 8), mat('#5cf2ff', 0.3, 0, { emissive: '#5cf2ff', emissiveIntensity: 1.5 }), 0, 0.85, 1.6); g.add(eye);
  const brush = new THREE.Group(); brush.position.set(1.4, 0.1, 1.2); g.add(brush); g.userData.brush = brush;
  for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(0.1, 0.06, 1.1), mat('#ffd166'), 0, 0, 0, false); b.rotation.y = i * Math.PI / 3; brush.add(b); }
  return g;
}
