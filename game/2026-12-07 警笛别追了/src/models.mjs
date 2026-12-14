// Models for 警笛别追了: four silly getaway cars, three kinds of police car, the town's
// buildings and street furniture, pickups. Car nose points +z; origin on the ground.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

// An inverted hull with a fixed screen-space stroke. Reuse each model's
// geometry, including rotating wheels, without an extra full-screen pass.
const pen=new THREE.ShaderMaterial({
  side:THREE.BackSide,toneMapped:false,uniforms:{screen:{value:new THREE.Vector2(400,580)}},
  vertexShader:`
    uniform vec2 screen;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      vec3 n=normalMatrix*normal;
      vec4 q=projectionMatrix*v;
      vec2 d=n.xy+v.xy*n.z/max(1.,-v.z);
      float w=clamp(24./max(-v.z,1.),.48,1.28);
      q.xy+=d/max(.0001,length(d))*w*2.*q.w/screen;
      q.z+=0.00004*q.w;
      gl_Position=q;
    }`,
  fragmentShader:`void main(){gl_FragColor=vec4(.048,.092,.166,1.);}`
});
export function inkSize(w,h){pen.uniforms.screen.value.set(w,h)}
function ink(root){
  const parts=[];
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.material.map||o.geometry.type==='PlaneGeometry')return;
    const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
    if(g.boundingSphere.radius>.265 && !(g.type==='BoxGeometry'&&Math.min(g.parameters.width,g.parameters.depth,g.parameters.height)<.11))parts.push(o);
  });
  for(const o of parts){const edge=new THREE.Mesh(o.geometry,pen);edge.renderOrder=1;o.add(edge)}
  return root;
}
const cache = new Map();
export function mat(color, rough = 0.58, metal = 0.04, extra = {}) {
  const k = color + rough + metal + JSON.stringify(extra);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return cache.get(k);
}
export const rbox = (w, h, d, r = 0.2, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
export function mesh(geo, m, x = 0, y = 0, z = 0, shadow = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o; }
const cyl = (a, b, h, s = 18) => new THREE.CylinderGeometry(a, b, h, s);
const sph = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);
export function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// ---------- paint ----------
const PAINT = { mint: '#5fd3a8', sky: '#5bb5ff', grape: '#9b6bff', gold: '#f5c542' };
function paintMat(base, id) {
  if (id === 'base' || !id) return mat(base, 0.4, 0.08);
  if (PAINT[id]) return mat(PAINT[id], id === 'gold' ? 0.25 : 0.4, id === 'gold' ? 0.65 : 0.08);
  const key = 'paint:' + base + ':' + id;
  if (cache.has(key)) return cache.get(key);
  const t = tex(128, 128, (g, w, h) => {
    if (id === 'stripe') { g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(44, 0, 14, h); g.fillRect(70, 0, 14, h); }
    if (id === 'camo') { g.fillStyle = '#6b8f4e'; g.fillRect(0, 0, w, h); const cs = ['#3e5a2e', '#a4b56a', '#2f3b24']; for (let i = 0; i < 26; i++) { g.fillStyle = cs[i % 3]; g.beginPath(); g.ellipse((i * 37) % w, (i * 59) % h, 10 + (i % 4) * 4, 6 + (i % 3) * 4, i, 0, 7); g.fill(); } }
    if (id === 'police') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d2b4f'; g.fillRect(0, h * 0.55, w, h * 0.45); g.fillStyle = '#ffd23f'; g.fillRect(0, h * 0.5, w, 6); }
  });
  const material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.08 });
  cache.set(key, material);
  return material;
}
function wheel(r = 0.62, w = 0.5, hub = '#e9eef5') {
  const g = new THREE.Group();
  g.add(mesh(cyl(r, r, w, 18).rotateZ(Math.PI / 2), mat('#23232b', 0.7)));
  g.add(mesh(cyl(r*.72,r*.72,w+.025,20).rotateZ(Math.PI/2),mat('#dce8ec',.26,.35)));
  g.add(mesh(cyl(r*.24,r*.24,w+.09,8).rotateZ(Math.PI/2),mat('#192745')));
  g.add(mesh(cyl(r * 0.55, r * 0.55, w + 0.04, 14).rotateZ(Math.PI / 2), mat(hub, 0.3, 0.5)));
  return g;
}
function wheels(root, list, r, w, hub) { const out = []; for (const [x, z] of list) { const wl = wheel(r, w, hub); wl.position.set(x, r, z); root.add(wl); out.push(wl); } return out; }

// ---------- the getaway cars ----------
// Shared trim: chrome bumpers, glowing head and tail lights, mirrors, a plate, exhausts.
const chrome = () => mat('#eef3f8', 0.16, 0.9);
function trim(body, { L, W, y, front = L / 2, back = -L / 2, lights = 0.75, mirrors = true, plate = '#ffd23f', exhaust = true }) {
  body.add(mesh(rbox(W + 0.1, 0.32, 0.4, 0.15), chrome(), 0, y, front + 0.1));
  body.add(mesh(rbox(W + 0.1, 0.32, 0.4, 0.15), chrome(), 0, y, back - 0.1));
  const head = mat('#fffbe6', 0.1, 0, { emissive: '#fff2b0', emissiveIntensity: 1.4 }), tail = mat('#ff4040', 0.2, 0, { emissive: '#ff1a1a', emissiveIntensity: 1.1 });
  for (const s of [-1, 1]) {
    body.add(mesh(cyl(0.3, 0.3, 0.14, 16).rotateX(Math.PI / 2), chrome(), s * W * 0.33, y + lights * 0.6, front + 0.02));
    body.add(mesh(cyl(0.24, 0.24, 0.16, 16).rotateX(Math.PI / 2), head, s * W * 0.33, y + lights * 0.6, front + 0.04, false));
    body.add(mesh(rbox(0.5, 0.26, 0.12, 0.05), tail, s * W * 0.34, y + lights * 0.6, back - 0.02, false));
    if (mirrors) { body.add(mesh(cyl(0.05, 0.05, 0.4, 6).rotateZ(Math.PI / 2), chrome(), s * (W / 2 + 0.2), y + 1.4, front - 1.2)); body.add(mesh(rbox(0.12, 0.28, 0.38, 0.06), chrome(), s * (W / 2 + 0.42), y + 1.45, front - 1.2)); }
  }
  const pl = tex(64, 32, (c, w, h) => { c.fillStyle = plate; c.fillRect(0, 0, w, h); c.strokeStyle = '#3d3d48'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#3d3d48'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('快跑', w / 2, 23); });
  body.add(mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: pl }), 0, y + 0.15, back - 0.33, false).rotateY(Math.PI));
  if (exhaust) for (const s of [-1, 1]) body.add(mesh(cyl(0.12, 0.14, 0.6, 10).rotateX(Math.PI / 2), chrome(), s * W * 0.22, y - 0.12, back - 0.3));
}
function rimWheel(r, w, hub, spokes = 5) {
  const g = new THREE.Group();
  g.add(mesh(cyl(r, r, w, 22).rotateZ(Math.PI / 2), mat('#23232b', 0.7)));
  g.add(mesh(new THREE.TorusGeometry(r * 0.94, r * 0.08, 6, 22).rotateY(Math.PI / 2), mat('#3a3a44', 0.6), 0, 0, 0, false));
  g.add(mesh(cyl(r * 0.68, r * 0.68, w + 0.04, 18).rotateZ(Math.PI / 2), mat('#d9ecf5', 0.24, 0.38)));
  for (let k = 0; k < spokes; k++) { const s = mesh(new THREE.BoxGeometry(w + 0.08, r * 1.05, 0.105), mat(hub, 0.24, 0.32)); s.rotation.x = k / spokes * Math.PI; g.add(s); }
  g.add(mesh(cyl(r * 0.18, r * 0.18, w + 0.1, 10).rotateZ(Math.PI / 2), mat('#ffd23f', 0.3, 0.6)));
  return g;
}
function fourWheels(root, wx, wz, r, w, hub, back = wz) { const out = []; for (const [x, z] of [[wx, wz], [-wx, wz], [wx, -back], [-wx, -back]]) { const wl = rimWheel(r, w, hub); wl.position.set(x, r, z); root.add(wl); out.push(wl); } return out; }

export const CAR_GLOW = { icecream: '#ff8fd0', sofa: '#ffb21e', scooter: '#7cf2a5', mower: '#9bff5a', tub: '#6fd8ff', hotdog: '#ff5a3a', cart: '#ffe066', neon: '#b46bff' };
const BODY_COLOR = { icecream: '#ff9ec7', sofa: '#e9603f', scooter: '#7cc6a6', mower: '#5fbf4a', tub: '#ffffff', hotdog: '#ff7a3a', cart: '#c7d2da', neon: '#2b1d4f' };
export function playerCar(id, paint) {
  const panels = [];
  function finish(paintId) {
    if (paintId === 'base' && id === 'tub') return mat('#ffffff', 0.25);
    if (paintId === 'base' && id === 'cart') return mat('#dfe6ee', 0.2, 0.8);
    return paintMat(BODY_COLOR[id], paintId);
  }
  let bodyMaterial = finish(paint);
  function panel(geometry, ...position) {
    const part = mesh(geometry, bodyMaterial, ...position);
    panels.push(part);
    return part;
  }
  function setPaint(next) {
    if (next === paint) return;
    paint = next;
    bodyMaterial = finish(next);
    for (const part of panels) part.material = bodyMaterial;
  }
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const glass = mat('#1d3a55', 0.06, 0.5), dark = mat('#2b2b33', 0.6), spin = [];
  let wl = [], flameZ = -2.6;
  if (id === 'icecream') {
    for(const s of [-1,1]){
      // Bright eyes and a little grille smile on the ice cream van.
      body.add(mesh(rbox(.25,.34,.07,.034),mat('#f6ffff'),s*.46,2.34,2.014));
      body.add(mesh(rbox(.07,.16,.04,.018),mat('#172438'),s*.46+.027,2.31,2.06));
      body.add(mesh(rbox(.31,.105,.06,.03),mat('#ff4360'),s*.66,1.06,2.49));
    }
    body.add(mesh(new THREE.TorusGeometry(.32,.046,8,20,Math.PI).rotateZ(Math.PI),dark,0,1.45,2.51));
    body.add(mesh(rbox(2.43,.115,1.15,.05),mat('#19d3c9'),0,2.85,1.53));
    body.add(mesh(rbox(1.3,.17,1.3,.07),mat('#fe5977'),0,3.55,-.7));
    const cream = mat('#fff6e8', 0.45);
    body.add(panel(rbox(2.6, 1.3, 5, 0.45), 0, 1.25, 0));
    body.add(mesh(rbox(2.5, 1.7, 3.2, 0.35), cream, 0, 2.7, -0.75));
    body.add(mesh(rbox(2.3, 0.95, 1.2, 0.3), glass, 0, 2.35, 1.4));
    body.add(mesh(rbox(0.1, 1, 2, 0.05), mat('#5a3420', 0.4), 1.27, 2.6, -0.8));
    for (let i = 0; i < 6; i++) body.add(mesh(new THREE.BoxGeometry(0.55, 0.16, 0.5), mat(i % 2 ? '#ffffff' : '#ff6b9a', 0.5), 1.45, 3.25, -2.05 + i * 0.5).rotateZ(-0.5));
    const menu = tex(96, 64, (c, w, h) => { c.fillStyle = '#5a3420'; c.fillRect(0, 0, w, h); ['#ff9ec7', '#fff3c4', '#7cc6a6'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.arc(18 + k * 30, 26, 10, 0, 7); c.fill(); c.fillStyle = '#e8b36a'; c.beginPath(); c.moveTo(10 + k * 30, 30); c.lineTo(26 + k * 30, 30); c.lineTo(18 + k * 30, 54); c.fill(); }); });
    body.add(mesh(new THREE.PlaneGeometry(1.55, .88), new THREE.MeshStandardMaterial({ map: menu }), 1.34, 2.62, -.82, false).rotateY(Math.PI / 2));
    const cone = new THREE.Group(); cone.position.set(0, 3.55, -0.7); body.add(cone); spin.push({ o: cone, ax: 'y', sp: 1.4 });
    cone.add(mesh(new THREE.ConeGeometry(0.6, 1.6, 18).rotateX(Math.PI), mat('#e8b36a', 0.6), 0, 0.8, 0));
    for (let k = 0; k < 5; k++) cone.add(mesh(new THREE.TorusGeometry(0.15+k*.079, 0.031, 6, 16).rotateX(Math.PI / 2), mat('#c99212', 0.6), 0, 0.4 + k * 0.25, 0, false));
    cone.add(mesh(sph(0.68), mat('#ff9ec7', 0.45), 0, 1.75, 0)); cone.add(mesh(sph(0.55), mat('#fff3c4', 0.45), 0.08, 2.35, 0)); cone.add(mesh(sph(0.42), mat('#7cc6a6', 0.45), -0.05, 2.85, 0)); cone.add(mesh(sph(0.17), mat('#e94c3d', 0.3), 0, 3.3, 0));
    for (let k = 0; k < 10; k++) cone.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.18), mat(['#ff6b6b', '#3a7bff', '#ffd23f', '#7cf2a5'][k % 4]), Math.cos(k) * 0.55, 1.9 + (k % 3) * 0.2, Math.sin(k) * 0.55, false));
    trim(body, { L: 5, W: 2.6, y: 0.75, lights: 1 });
    wl = fourWheels(root, 1.2, 1.55, 0.62, 0.5, '#ff9ec7', 1.65);
  } else if (id === 'sofa') {
    const cush = mat('#ffd166', 0.85), btn = mat('#c94f33', 0.5);
    body.add(panel(rbox(2.9, 0.9, 4.5, 0.45), 0, 1.2, 0));
    body.add(panel(rbox(2.9, 2.1, 0.9, 0.45), 0, 2.25, -1.85));
    for (const s of [-1, 1]) { body.add(panel(rbox(0.65, 1.5, 3.7, 0.32), s * 1.22, 1.95, -0.3)); body.add(panel(cyl(0.38, 0.38, 3.7, 16).rotateX(Math.PI / 2), s * 1.22, 2.7, -0.3)); }
    for (const s of [-1, 1]) { body.add(mesh(rbox(1, 0.55, 2.7, 0.27), cush, s * 0.52, 1.85, 0.05)); for (let k = 0; k < 3; k++) body.add(mesh(sph(0.07, 6, 4), btn, s * 0.52, 2.13, -0.8 + k * 0.85, false)); }
    for (let k = -1; k <= 1; k++) for (let r = 0; r < 2; r++) body.add(mesh(sph(0.08, 6, 4), btn, k * 0.8, 2.0 + r * 0.6, -1.39, false));
    body.add(mesh(rbox(1.5, 1.2, 0.5, 0.25), mat('#3aa0ff', 0.85), -0.4, 2.5, -1.25).rotateZ(0.12));
    body.add(mesh(rbox(1.2, 1, 0.45, 0.22), mat('#7cf2a5', 0.85), 0.7, 2.4, -1.25).rotateZ(-0.15));
    for (const s of [-1, 1]) for (const z of [-1.9, 1.9]) body.add(mesh(cyl(0.12, 0.08, 0.5, 8), mat('#8a5a3b'), s * 1.25, 0.6, z));
    const lamp = new THREE.Group(); lamp.position.set(1.45, 2.4, -1.6); body.add(lamp);
    lamp.add(mesh(cyl(0.05, 0.05, 1.6, 6), mat('#3d3d48'), 0, 0.8, 0)); lamp.add(mesh(cyl(0.3, 0.5, 0.6, 14, 1, true), mat('#fff1c9', 0.6, 0, { side: THREE.DoubleSide, emissive: '#ffe2a0', emissiveIntensity: 0.6 }), 0, 1.75, 0));
    trim(body, { L: 4.5, W: 2.9, y: 0.8, lights: 0.5, mirrors: false });
    wl = fourWheels(root, 1.25, 1.5, 0.52, 0.42, '#ffd23f');
  } else if (id === 'scooter') {
    body.add(panel(rbox(1.6, 0.7, 3.8, 0.32), 0, 0.95, 0));
    body.add(mesh(rbox(1.3, 0.55, 1.1, 0.26), mat('#3d3d48', 0.7), 0, 1.65, -0.6));
    body.add(mesh(rbox(1.3, 1.3, 0.35, 0.16), mat('#3d3d48', 0.7), 0, 2.3, -1.15));
    body.add(mesh(cyl(0.08, 0.08, 1.6, 8), chrome(), 0, 1.75, 1.25)); body.add(mesh(cyl(0.08, 0.08, 1.3, 8).rotateZ(Math.PI / 2), chrome(), 0, 2.5, 1.3));
    const basket = new THREE.Group(); basket.position.set(0, 1.5, 1.75); body.add(basket);
    basket.add(mesh(rbox(1.3, 0.8, 0.9, 0.2), mat('#c98a55', 0.8))); basket.add(mesh(cyl(0.12, 0.06, 0.9, 8), mat('#ff8c2b'), 0.3, 0.6, 0).rotateZ(0.4)); basket.add(mesh(sph(0.25, 10, 8), mat('#9bd34b'), -0.25, 0.5, 0.1)); basket.add(mesh(sph(0.22, 10, 8), mat('#e94c3d'), 0.05, 0.5, -0.2));
    const flag = new THREE.Group(); flag.position.set(-0.65, 1.2, -1.75); body.add(flag);
    flag.add(mesh(cyl(0.04, 0.04, 3.2, 6), mat('#ffffff'), 0, 1.6, 0)); const pen = mesh(new THREE.ConeGeometry(0.45, 1.1, 3).rotateZ(-Math.PI / 2), mat('#ff7a1f', 0.6), 0.5, 3, 0); flag.add(pen); spin.push({ o: pen, ax: 'wave', sp: 6 });
    const gma = new THREE.Group(); gma.position.set(0, 1.9, -0.5); body.add(gma);
    gma.add(mesh(rbox(0.95, 1.05, 0.65, 0.3), mat('#9b6bff', 0.8), 0, 0.42, 0));
    gma.add(mesh(sph(0.43), mat('#ffd9c0', 0.6), 0, 1.18, 0.05)); gma.add(mesh(sph(0.47), mat('#e8e8f0', 0.8), 0, 1.33, -0.12)); gma.add(mesh(sph(0.23), mat('#e8e8f0', 0.8), 0, 1.6, -0.42));
    for (const s of [-1, 1]) gma.add(mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), mat('#3d3d48'), s * 0.16, 1.2, 0.43));
    gma.add(mesh(new THREE.TorusGeometry(0.39, 0.1, 6, 16).rotateX(Math.PI / 2), mat('#ff6b6b', 0.8), 0, 0.88, 0));
    for (const s of [-1, 1]) gma.add(mesh(cyl(0.09, 0.09, 0.8, 6), mat('#9b6bff', 0.8), s * 0.42, 0.75, 0.45).rotateX(1.1));
    trim(body, { L: 3.8, W: 1.6, y: 0.6, lights: 0.6, mirrors: false, exhaust: false });
    wl = fourWheels(root, 0.8, 1.35, 0.42, 0.34, '#e9eef5'); flameZ = -2.1;
  } else if (id === 'mower') {
    body.add(panel(rbox(2.5, 1.1, 3.7, 0.4), 0, 1.15, 0.15));
    body.add(mesh(rbox(2.8, 0.45, 2.3, 0.2), mat('#3d3d48', 0.5, 0.3), 0, 0.55, 0.95));
    const blade = new THREE.Group(); blade.position.set(0, 0.42, 0.95); body.add(blade); spin.push({ o: blade, ax: 'y', sp: 30 });
    for (let k = 0; k < 2; k++) blade.add(mesh(new THREE.BoxGeometry(2.2, 0.06, 0.25), chrome(), 0, 0, 0).rotateY(k * Math.PI / 2));
    body.add(mesh(rbox(1.4, 0.32, 1.2, 0.14), dark, 0, 1.85, -0.7)); body.add(mesh(rbox(1.4, 1.2, 0.32, 0.14), dark, 0, 2.35, -1.25));
    body.add(mesh(cyl(0.18, 0.18, 1.2, 8), mat('#3d3d48', 0.4, 0.4), 0.6, 2.25, 0.65)); body.add(mesh(cyl(0.38, 0.38, 0.15, 14), dark, 0, 2.35, 0.55));
    body.add(mesh(rbox(1.6, 1.4, 1.2, 0.4), mat('#3a7bff', 0.8), 0, 1.6, -2.1));
    body.add(mesh(cyl(0.12, 0.16, 1.1, 8), chrome(), -0.75, 2.2, -0.95));
    for (let k = 0; k < 3; k++) body.add(mesh(new THREE.BoxGeometry(2.55, 0.08, 0.2), mat('#ffd23f', 0.5), 0, 1.72, -0.2 + k * 0.4, false));
    trim(body, { L: 3.7, W: 2.5, y: 0.7, lights: 0.9, mirrors: false, exhaust: false });
    wl = [];
    for (const s of [-1, 1]) { const w = rimWheel(0.46, 0.36, '#ffd23f'); w.position.set(s * 1.1, 0.46, 1.25); root.add(w); wl.push(w); }
    for (const s of [-1, 1]) { const w = rimWheel(0.78, 0.62, '#ffd23f', 6); w.position.set(s * 1.2, 0.78, -1.15); root.add(w); wl.push(w); }
  } else if (id === 'tub') {
    const gold = mat('#ffd23f', 0.25, 0.8);
    const tubG = new THREE.Group(); tubG.position.y = 1.3; body.add(tubG);
    tubG.add(panel(new THREE.CylinderGeometry(1.3, 1.1, 1.5, 24, 1).scale(1, 1, 1.9), 0, 0.6, 0));
    tubG.add(mesh(new THREE.TorusGeometry(1.3, 0.14, 8, 32).rotateX(Math.PI / 2).scale(1, 1.9, 1), mat('#ffffff', 0.2), 0, 1.35, 0, false));
    tubG.add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 24).scale(1, 1, 1.85), mat('#7fd3ff', 0.05, 0.1, { transparent: true, opacity: 0.8 }), 0, 1.2, 0, false));
    for (let k = 0; k < 14; k++) tubG.add(mesh(sph(0.22 + (k % 3) * 0.1, 10, 8), mat('#ffffff', 0.3, 0, { transparent: true, opacity: 0.9 }), Math.cos(k * 2.4) * 0.8, 1.3 + (k % 2) * 0.15, Math.sin(k * 2.4) * 1.6));
    for (const [x, z] of [[1, 1.6], [-1, 1.6], [1, -1.6], [-1, -1.6]]) tubG.add(mesh(sph(0.25, 10, 8).scale(1, 1.4, 1), gold, x, -0.45, z));
    const duck = new THREE.Group(); duck.position.set(0.3, 2.65, 0.4); body.add(duck); spin.push({ o: duck, ax: 'bob', sp: 3 });
    duck.add(mesh(sph(0.42, 14, 10).scale(1.2, 0.85, 1), mat('#ffd23f', 0.4), 0, 0, 0)); duck.add(mesh(sph(0.26, 12, 8), mat('#ffd23f', 0.4), 0, 0.42, 0.25)); duck.add(mesh(sph(0.1, 8, 6).scale(1.4, 0.5, 1.3), mat('#ff8c2b'), 0, 0.4, 0.5));
    const pole = new THREE.Group(); pole.position.set(-0.9, 1.3, -1.9); body.add(pole);
    pole.add(mesh(cyl(0.07, 0.07, 3, 8), gold, 0, 1.5, 0)); pole.add(mesh(cyl(0.07, 0.07, 0.9, 8).rotateX(Math.PI / 2), gold, 0, 3, 0.45)); pole.add(mesh(cyl(0.4, 0.25, 0.25, 14), gold, 0, 2.85, 0.9));
    body.add(mesh(cyl(0.1, 0.1, 0.8, 8), gold, 0.6, 2.7, -2.25)); body.add(mesh(sph(0.16, 8, 6), gold, 0.6, 3.1, -2.25));
    trim(body, { L: 4.6, W: 2.6, y: 0.75, lights: 0.5, mirrors: false, plate: '#7fd3ff' });
    wl = fourWheels(root, 1.25, 1.55, 0.55, 0.42, '#ffd23f');
  } else if (id === 'hotdog') {
    body.add(panel(rbox(2.7, 1.4, 5.2, 0.45), 0, 1.3, 0));
    body.add(mesh(rbox(2.6, 1.5, 3, 0.35), mat('#fff6e0', 0.5), 0, 2.75, -0.8));
    body.add(mesh(rbox(2.4, 0.95, 1.2, 0.3), glass, 0, 2.4, 1.5));
    for (let i = 0; i < 6; i++) body.add(mesh(new THREE.BoxGeometry(0.55, 0.16, 0.52), mat(i % 2 ? '#ffffff' : '#e63946', 0.5), 1.47, 3.2, -2.1 + i * 0.52).rotateZ(-0.5));
    const dog = new THREE.Group(); dog.position.set(0, 3.9, -0.8); body.add(dog); spin.push({ o: dog, ax: 'bob', sp: 2.2 });
    dog.add(mesh(new THREE.CapsuleGeometry(0.7, 3, 8, 16).rotateX(Math.PI / 2), mat('#f2c27a', 0.7), 0, 0, 0));
    dog.add(mesh(new THREE.CapsuleGeometry(0.48, 3.6, 8, 16).rotateX(Math.PI / 2), mat('#c0392b', 0.45), 0, 0.42, 0));
    for (let k = 0; k < 8; k++) dog.add(mesh(sph(0.11, 6, 4), mat('#ffd23f', 0.5), (k % 2 ? 0.18 : -0.18), 0.9, -1.6 + k * 0.45, false));
    trim(body, { L: 5.2, W: 2.7, y: 0.8, lights: 1 });
    wl = fourWheels(root, 1.25, 1.65, 0.62, 0.5, '#ffd23f', 1.7);
  } else if (id === 'cart') {
    for (let k = 0; k < 7; k++) body.add(panel(new THREE.BoxGeometry(2.2, 0.08, 0.08), 0, 1.1 + k * 0.28, 1.6 - k * 0.04));
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) body.add(panel(new THREE.BoxGeometry(0.08, 1.8, 0.08), s * 1.1, 1.95, -1.5 + k * 0.38));
    for (let k = 0; k < 6; k++) body.add(panel(new THREE.BoxGeometry(0.08, 1.8, 0.08), -1 + k * 0.4, 1.95, 1.6));
    body.add(panel(new THREE.BoxGeometry(2.3, 0.1, 3.3), 0, 1.05, 0));
    body.add(mesh(cyl(0.12, 0.12, 2.4, 10).rotateZ(Math.PI / 2), mat('#e63946', 0.5), 0, 3, -1.75));
    [['#ff8c2b', 0.5, 0.4, -0.5, 'box'], ['#7cc6a6', -0.5, 0.5, 0.4, 'box'], ['#ffffff', 0.3, 0.6, 0.6, 'bottle'], ['#ffd23f', -0.4, 0.7, -0.6, 'ball']].forEach(([c, x, s2, z, k]) => body.add(k === 'ball' ? mesh(sph(0.35, 10, 8), mat(c, 0.5), x, 1.6, z) : mesh(rbox(0.7, 0.9, 0.5, 0.1), mat(c, 0.6), x, 1.55, z)));
    for(const side of [-1,1]){
      body.add(mesh(rbox(.12,.16,3.38,.05),mat('#fa3449'),1.1*side,2.85,0));
      body.add(mesh(new THREE.BoxGeometry(.11,2.05,.12),chrome(),1.1*side,2.03,-1.64));
    }
    for(let k=0;k<3;k++)body.add(mesh(sph(.4,10,9),mat(['#f64e23','#a4d424','#ffc621'][k]),k*.69-.73,2.52,0));
    const rocket = new THREE.Group(); rocket.position.set(0, 1.9, -2.3); body.add(rocket);
    rocket.add(mesh(new THREE.CapsuleGeometry(0.45, 1.6, 8, 14).rotateX(Math.PI / 2), mat('#e63946', 0.35, 0.2), 0, 0, 0));
    rocket.add(mesh(new THREE.ConeGeometry(0.45, 0.8, 14).rotateX(Math.PI / 2), mat('#ffffff', 0.3), 0, 0, 1.4));
    for (let k = 0; k < 3; k++) { const fin = mesh(new THREE.BoxGeometry(0.08, 0.6, 0.6), mat('#ffd23f', 0.4), 0, 0, -0.9); fin.rotation.z = k * Math.PI * 2 / 3; fin.translateY(0.45); rocket.add(fin); }
    for (const [x, z] of [[1, 1.3], [-1, 1.3], [1, -1.3], [-1, -1.3]]) { const c = new THREE.Group(); c.position.set(x, 0.32, z); root.add(c); c.add(mesh(cyl(0.32, 0.32, 0.25, 14).rotateZ(Math.PI / 2), dark)); body.add(mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), chrome(), x, .77, z)); wl.push(c); }
    flameZ = -3.3;
  } else { // neon: the flashy one
    const neonA = mat('#b46bff', 0.2, 0, { emissive: '#b46bff', emissiveIntensity: 2.2 }), neonB = mat('#2bffd5', 0.2, 0, { emissive: '#2bffd5', emissiveIntensity: 2.2 });
    const shape = new THREE.Shape(); shape.moveTo(-2.5, 0); shape.lineTo(2.6, 0); shape.lineTo(2.6, 0.5); shape.lineTo(1.2, 0.85); shape.lineTo(-0.2, 1.55); shape.lineTo(-1.6, 1.5); shape.lineTo(-2.5, 0.9); shape.closePath();
    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.3, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.18, bevelSegments: 3 }); bodyGeo.translate(0, 0, -1.15); bodyGeo.rotateY(-Math.PI / 2);
    body.add(panel(bodyGeo, 0, 0.45, 0));
    const cab = new THREE.Shape(); cab.moveTo(-1.45, 0); cab.lineTo(0.95, 0); cab.lineTo(-0.15, 0.55); cab.lineTo(-1.2, 0.5); cab.closePath();
    const cg = new THREE.ExtrudeGeometry(cab, { depth: 2.0, bevelEnabled: false }); cg.translate(0, 0, -1); cg.rotateY(-Math.PI / 2); body.add(mesh(cg, glass, 0, 1.6, 0.1));
    for (const s of [-1, 1]) { body.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 4.6), s > 0 ? neonA : neonB, s * 1.32, 0.75, 0, false)); body.add(mesh(rbox(0.25, 0.35, 1.2, 0.1), dark, s * 1.25, 1.0, -0.6)); }
    body.add(mesh(new THREE.BoxGeometry(2.4, 0.06, 0.06), neonB, 0, 0.95, 2.72, false));
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), dark, s * 0.8, 1.75, -2.2));
    body.add(panel(rbox(2.6, 0.12, 0.7, 0.05), 0, 2.08, -2.3)); body.add(mesh(new THREE.BoxGeometry(2.6, 0.05, 0.05), neonA, 0, 2.15, -1.95, false));
    trim(body, { L: 5.3, W: 2.4, y: 0.6, lights: 0.55, mirrors: true, plate: '#2bffd5' });
    wl = fourWheels(root, 1.18, 1.6, 0.6, 0.55, '#e9eef5');
  }
  root.userData = { body, wheels: wl, spin, setPaint, flame: flame(root, flameZ), glow: CAR_GLOW[id] || '#ffffff' };
  return ink(root);
}
function flame(root, z) {
  const g = new THREE.Group(); g.position.set(0, 1, z); root.add(g);
  const o = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.8, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.85, toneMapped: false })); o.position.z = -0.9; g.add(o);
  const i = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff4a8', toneMapped: false })); i.position.z = -0.6; g.add(i);
  g.visible = false; return g;
}

// ---------- police ----------
export function copCar(kind) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const white = mat('#ffffff', 0.35, 0.1), navy = mat('#1d2b4f', 0.35, 0.1), glass = mat('#20344a', 0.12, 0.4);
  const heavy = kind === 'heavy', fast = kind === 'fast';
  const L = heavy ? 5.6 : 4.6, W = heavy ? 2.8 : 2.4, H = heavy ? 1.6 : 1.0;
  body.add(mesh(rbox(W, H, L, 0.35), fast ? navy : white, 0, 0.7 + H / 2, 0));
  body.add(mesh(new THREE.BoxGeometry(W + 0.02, 0.5, L * 0.55), fast ? white : navy, 0, 0.75 + H * 0.45, -0.1));
  const cab = heavy ? [W * 0.95, 1.3, L * 0.6] : [W * 0.85, 0.9, L * 0.48];
  body.add(mesh(rbox(...cab, 0.3), fast ? navy : white, 0, 0.7 + H + cab[1] / 2, heavy ? -0.3 : -0.25));
  body.add(mesh(rbox(cab[0] + 0.04, cab[1] * 0.55, cab[2] + .045, 0.15), glass, 0, 0.7 + H + cab[1] / 2 + 0.05, heavy ? -0.3 : -0.25));
  const barY = 0.7 + H + cab[1] + 0.15;
  body.add(mesh(rbox(W * 0.7, 0.3, 0.6, 0.12), mat('#2b2b33'), 0, barY, -0.2));
  const red = new THREE.Mesh(rbox(W * 0.32, 0.34, 0.55, 0.12), new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#ff1a1a', emissiveIntensity: 1 })); red.position.set(-W * 0.18, barY + 0.05, -0.2); body.add(red);
  const blue = new THREE.Mesh(rbox(W * 0.32, 0.34, 0.55, 0.12), new THREE.MeshStandardMaterial({ color: '#3b7bff', emissive: '#1a5cff', emissiveIntensity: 1 })); blue.position.set(W * 0.18, barY + 0.05, -0.2); body.add(blue);
  const badge = tex(64, 64, (g, w, h) => { g.fillStyle = '#ffd23f'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 14 : 30; i ? g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r) : g.moveTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill(); });
  for (const s of [-1, 1]) { const b = mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshStandardMaterial({ map: badge, transparent: true }), s * (W / 2 + 0.02), 0.8 + H * 0.5, 0.2, false); b.rotation.y = s * Math.PI / 2; body.add(b); }
  body.add(mesh(rbox(W * 0.9, 0.5, 0.4, 0.15), mat('#2b2b33'), 0, 0.85, L / 2 + 0.1));
  for (const s of [-1, 1]) body.add(mesh(sph(0.2, 10, 8), mat('#fff6c8', 0.3, 0, { emissive: '#fff2b0', emissiveIntensity: 0.8 }), s * W * 0.32, 0.7 + H * 0.6, L / 2));
  const r = heavy ? 0.75 : 0.6;
  const wl = wheels(root, [[W / 2 - 0.15, L / 2 - 1], [-W / 2 + 0.15, L / 2 - 1], [W / 2 - 0.15, -L / 2 + 1], [-W / 2 + 0.15, -L / 2 + 1]], r, 0.5);
  root.userData = { body, wheels: wl, red, blue, flame: flame(root, -L / 2 - 0.2) };
  return ink(root);
}

// ---------- town ----------
export function building(b) {
  const g = new THREE.Group();
  const win = tex(128, 128, (c, w, h) => { c.scale(2,2);w=h=64; c.fillStyle = b.color; c.fillRect(0, 0, w, h); c.fillStyle='#213554';c.fillRect(11,11,42,38);c.fillStyle='#2883b1';c.fillRect(14,14,36,32);c.fillStyle='#73dcfa';c.beginPath();c.moveTo(14,36);c.lineTo(47,16);c.lineTo(14,16);c.fill();c.fillStyle='#293758';c.fillRect(9,47,45,5);c.fillStyle='white';c.fillRect(9,46,45,3); c.fillStyle = '#ffffff'; c.fillRect(14, 14, 36, 3); c.fillRect(30, 16, 3, 30); c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(0, h - 4, w, 4); }, true);
  const tx = win.clone(); tx.needsUpdate = true; tx.repeat.set(Math.max(1, Math.round(b.w / 5)), Math.max(1, Math.round((b.h - 4) / 5)));
  const tz = win.clone(); tz.needsUpdate = true; tz.repeat.set(Math.max(1, Math.round(b.d / 5)), Math.max(1, Math.round((b.h - 4) / 5)));
  const mx = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }), mz = new THREE.MeshStandardMaterial({ map: tz, roughness: 0.6 }), top = mat(b.roof, 0.7);
  const box = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h - 4, b.d), [mz, mz, top, top, mx, mx]); box.position.y = 4 + (b.h - 4) / 2; box.castShadow = box.receiveShadow = true; g.add(box);
  // Ground floor: shop fronts with awnings.
  g.add(mesh(new THREE.BoxGeometry(b.w + 0.2, 4, b.d + 0.2), mat('#f6efe2', 0.6), 0, 2, 0));
  const awn = ['#e76f51', '#2a9d8f', '#e9c46a', '#457b9d'][Math.abs(Math.round(b.x * 7 + b.z)) % 4];
  const stripes=tex(128,32,(c)=>{
    c.fillStyle=awn;c.fillRect(0,0,128,32);c.fillStyle='#fffbec';
    for(let x=0;x<128;x+=32)c.fillRect(x,0,14,32);
    c.fillStyle='#173947';c.fillRect(0,29,128,3);
  });
  const stripeMat=new THREE.MeshStandardMaterial({map:stripes});
  for (const [w, d, x, z, ry] of [[b.w * 0.7, 1.4, 0, b.d / 2 + 0.7, 0], [b.w * 0.7, 1.4, 0, -b.d / 2 - 0.7, Math.PI], [b.d * 0.7, 1.4, b.w / 2 + 0.7, 0, Math.PI / 2], [b.d * 0.7, 1.4, -b.w / 2 - 0.7, 0, -Math.PI / 2]]) {
    const a = mesh(new THREE.BoxGeometry(w, 0.35, d), stripeMat, x, 3.6, z); a.rotation.y = ry; a.rotateX(0.25); g.add(a);
    const glassF = mesh(new THREE.PlaneGeometry(w * 0.9, 2.2), mat('#216281',.33,.1), x * 1.0, 1.6, z, false);
    glassF.position.set(x === 0 ? 0 : Math.sign(x) * (b.w / 2 + 0.12), 1.6, z === 0 ? 0 : Math.sign(z) * (b.d / 2 + 0.12)); glassF.rotation.y = ry; g.add(glassF);
  }
  g.add(mesh(new THREE.BoxGeometry(b.w + 0.5, 0.6, b.d + 0.5), mat(b.roof, 0.6), 0, b.h + 0.3, 0));
  g.add(mesh(new THREE.BoxGeometry(b.w+.62,.27,b.d+.62),mat('#233453'),0,b.h-.09,0));
  // Rooftop signs double as downtown navigation landmarks.
  const district=Math.abs(Math.round(b.x*1.24+b.z*3.38))%7;
  if(district<3){
    const sign=new THREE.Group();g.add(sign);sign.position.set(-1,b.h+1.4,0);
    if(district===0){
      sign.add(mesh(new THREE.TorusGeometry(2.35,1.08,10,26),mat('#d66e2f')));
      sign.add(mesh(new THREE.TorusGeometry(2.35,1.04,10,26),mat('#ff6098'),0,0,.29));
      for(let i=0;i<11;i++)sign.add(mesh(new THREE.BoxGeometry(.25,.64,.17),mat(['#fff597','#40f3c3','#fff6e5'][i%3]),2.3*Math.sin(i*.57),2.3*Math.cos(i*.57),1.34,false).rotateZ(i*2));
    }else if(district===1){
      for(const [y,r,h,col] of [[0,2.72,.84,'#ed8924'],[.64,2.8,.63,'#682f1e'],[1,2.9,.25,'#7bcd27'],[1.27,2.87,.28,'#f74926']])sign.add(mesh(cyl(r,r,h,16),mat(col),0,y,0));
      sign.add(mesh(new THREE.SphereGeometry(2.72,18,8,0,6.29,0,1.58).scale(1,.64,1),mat('#ffac25'),0,1.4,0));
      sign.rotation.x=.3;
    }else{
      sign.add(mesh(rbox(6,1.25,5,.55),mat('#fb404e')));
      for(const r of [0,1.57])sign.add(mesh(rbox(3.9,.23,1,.09),mat('#ffffff'),0,.7,0).rotateY(r));
    }
    if(district===0){sign.rotation.x=-.95;sign.position.y+=1.58}
    if(district===1)sign.position.y+=.78;
  }
  // Roof clutter.
  g.add(mesh(rbox(2.2, 1.4, 2.2, 0.2), mat('#c7d2da', 0.4, 0.3), b.w * 0.2, b.h + 1.3, -b.d * 0.15));
  if ((b.h | 0) % 2) { g.add(mesh(cyl(1.4, 1.4, 2.6, 14), mat('#a86d40', 0.7), -b.w * 0.2, b.h + 3.3, b.d * 0.2)); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(mesh(cyl(0.12, 0.12, 2, 6), mat('#3d3d48'), -b.w * 0.2 + x, b.h + 1, b.d * 0.2 + z)); }
  g.position.set(b.x, 0, b.z);
  return g;
}
export function tree() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.35, 0.5, 3, 8), mat('#8a5a3b'), 0, 1.5, 0));
  for (const [y, r, x] of [[3.8, 2.2, 0], [5, 1.7, 0.4], [4.4, 1.6, -0.9]]) g.add(mesh(new THREE.IcosahedronGeometry(r, 0), mat('#5bb36a', 0.65), x, y, 0));
  return g;
}
export function fountain(r) {
  const g = new THREE.Group();
  g.add(mesh(cyl(r, r + 0.3, 1.2, 32), mat('#e9e4da', 0.6), 0, 0.6, 0));
  g.add(mesh(cyl(r - 0.5, r - 0.5, 0.2, 32), mat('#6fcbff', 0.1, 0.1, { transparent: true, opacity: 0.8 }), 0, 1.1, 0, false));
  g.add(mesh(cyl(0.8, 1, 3, 16), mat('#e9e4da', 0.6), 0, 2.4, 0));
  g.add(mesh(cyl(2, 1.2, 0.6, 24), mat('#e9e4da', 0.6), 0, 4, 0));
  g.add(mesh(sph(0.9, 14, 10), mat('#9fe0ff', 0.1, 0, { transparent: true, opacity: 0.7, emissive: '#bff0ff', emissiveIntensity: 0.3 }), 0, 4.8, 0, false));
  return g;
}
export function lamp() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.15, 0.2, 7, 8), mat('#3d3d48', 0.4, 0.4), 0, 3.5, 0));
  g.add(mesh(cyl(0.1, 0.1, 1.6, 6).rotateZ(Math.PI / 2), mat('#3d3d48', 0.4, 0.4), -0.7, 6.9, 0));
  g.add(mesh(sph(0.42, 12, 8), mat('#fff6c8', 0.3, 0, { emissive: '#fff0b0', emissiveIntensity: 0.6 }), -1.4, 6.7, 0));
  return g;
}
export function ramp(rp) {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(-rp.len / 2, 0); shape.lineTo(rp.len / 2, 0); shape.lineTo(rp.len / 2, 2.4); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: rp.w, bevelEnabled: false }); geo.translate(0, 0, -rp.w / 2); geo.rotateY(-Math.PI / 2);
  const stripes = tex(64, 64, (c, w, h) => { c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2b33'; for (let x = -64; x < 64; x += 16) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 8, h); c.lineTo(x + 8 + 64, 0); c.lineTo(x + 64, 0); c.fill(); } }, true);
  const m = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ color: '#c98a55', roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 })]);
  m.castShadow = m.receiveShadow = true; g.add(m);
  g.position.set(rp.x, 0, rp.z); g.rotation.y = rp.a;
  return g;
}
export function prop(kind) {
  const g = new THREE.Group();
  if (kind === 'hydrant') { const r = mat('#e9503f', 0.4); g.add(mesh(cyl(0.45, 0.55, 1.4, 14), r, 0, 0.7, 0)); g.add(mesh(sph(0.48, 12, 8), r, 0, 1.45, 0)); for (const s of [-1, 1]) g.add(mesh(cyl(0.18, 0.18, 0.5, 8).rotateZ(Math.PI / 2), r, s * 0.5, 1, 0)); }
  if (kind === 'mailbox') { g.add(mesh(cyl(0.1, 0.1, 1.2, 6), mat('#3d3d48'), 0, 0.6, 0)); g.add(mesh(rbox(0.8, 0.8, 1.1, 0.3), mat('#3a7bff', 0.4), 0, 1.5, 0)); g.add(mesh(new THREE.BoxGeometry(0.05, 0.5, 0.2), mat('#ff3b3b'), 0.42, 1.7, -0.3)); }
  if (kind === 'bench') { const w = mat('#c98a55'); for (let i = 0; i < 3; i++) g.add(mesh(rbox(3, 0.15, 0.35, 0.05), w, 0, 0.8, -0.4 + i * 0.4)); for (let i = 0; i < 2; i++) g.add(mesh(rbox(3, 0.15, 0.3, 0.05), w, 0, 1.2 + i * 0.35, -0.65)); for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.15, 0.8, 1), mat('#3d3d48'), s * 1.3, 0.4, 0)); }
  if (kind === 'stand') { g.add(mesh(rbox(3, 1, 1.6, 0.15), mat('#c98a55'), 0, 0.5, 0)); for (const [x, c] of [[-0.9, '#ff8c2b'], [0, '#e94c3d'], [0.9, '#9bd34b']]) for (let k = 0; k < 4; k++) g.add(mesh(sph(0.26, 8, 6), mat(c, 0.5), x + (k % 2) * 0.3 - 0.15, 1.15 + (k > 1 ? 0.2 : 0), (k % 2 ? 0.2 : -0.2))); for (const s of [-1, 1]) g.add(mesh(cyl(0.06, 0.06, 2.2, 6), mat('#ffffff'), s * 1.4, 1.6, 0.7)); g.add(mesh(new THREE.BoxGeometry(3.2, 0.12, 1.8), mat('#e76f51', 0.6), 0, 2.7, 0.3)); }
  if (kind === 'cone') { g.add(mesh(rbox(1, 0.15, 1, 0.05), mat('#ff7a1f', 0.5), 0, 0.08, 0)); g.add(mesh(new THREE.ConeGeometry(0.4, 1.3, 14), mat('#ff7a1f', 0.5), 0, 0.8, 0)); g.add(mesh(cyl(0.25, 0.3, 0.25, 14), mat('#ffffff', 0.4), 0, 0.85, 0)); }
  return g;
}
export function pickup(kind) {
  const g = new THREE.Group();
  if (kind === 'coin') { g.add(mesh(cyl(0.9, 0.9, 0.25, 22).rotateX(Math.PI / 2), mat('#ffcf33', 0.25, 0.65, { emissive: '#7a5200', emissiveIntensity: 0.35 }), 0, 1.4, 0)); }
  if (kind === 'wrench') { const m = mat('#c7d2da', 0.25, 0.7, { emissive: '#3d4a55', emissiveIntensity: 0.3 }); g.add(mesh(rbox(0.4, 2, 0.25, 0.1), m, 0, 1.5, 0)); g.add(mesh(new THREE.TorusGeometry(0.5, 0.18, 6, 12, 4.6), m, 0, 2.6, 0)); g.add(mesh(sph(0.6, 10, 8), mat('#7cf2a5', 0.3, 0, { transparent: true, opacity: 0.35, emissive: '#7cf2a5', emissiveIntensity: 0.6 }), 0, 1.5, 0, false)); }
  if (kind === 'nitro') { g.add(mesh(cyl(0.45, 0.45, 1.6, 14), mat('#3a7bff', 0.3, 0.3, { emissive: '#1a3cff', emissiveIntensity: 0.4 }), 0, 1.4, 0)); g.add(mesh(cyl(0.25, 0.25, 0.4, 10), mat('#c7d2da', 0.3, 0.6), 0, 2.4, 0)); g.add(mesh(new THREE.ConeGeometry(0.3, 0.6, 8), mat('#ff8a1f', 0.4, 0, { emissive: '#ff6a00', emissiveIntensity: 0.8 }), 0, 0.4, 0)); }
  return g;
}

// ---------- open ground ----------
export function container(b) {
  const g = new THREE.Group();
  const t = tex(64, 64, (c, w, h) => { c.fillStyle = b.color; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.16)'; for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 0, w, 3); }, true);
  const layers = Math.round(b.h / 5);
  for (let k = 0; k < layers; k++) {
    const tx = t.clone(); tx.needsUpdate = true; tx.repeat.set(b.w / 4, 1);
    const m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55, metalness: 0.2 });
    const c = mesh(new THREE.BoxGeometry(b.w - (k % 2) * 0.6, 4.9, b.d), m, (k % 2) * 0.3, 2.5 + k * 5, 0); g.add(c);
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.3, 4.9, b.d + 0.1), mat('#ffffff', 0.5, 0.2), s * (b.w / 2 - 0.15), 2.5 + k * 5, 0));
  }
  g.position.set(b.x, 0, b.z); return g;
}
export function crane(d) {
  const g = new THREE.Group(), y = mat('#ffd23f', 0.45, 0.3), dk = mat('#3d3d48', 0.5, 0.3);
  const bar = (a, b2, r = 0.35, m = y) => { const A = v(a), B = v(b2), o = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m, 0, 0, 0); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(o); };
  for (const [x, z] of [[-14, -2], [14, -2], [-14, 2], [14, 2]]) { bar([x, 0, z], [x, 30, z], 0.6); }
  for (const z of [-2, 2]) { bar([-14, 30, z], [14, 30, z], 0.7); for (let k = 0; k < 4; k++) bar([-14, k * 7.5, z], [-14, k * 7.5 + 7.5, -z], 0.25); }
  g.add(mesh(rbox(6, 4, 9, 0.4), mat('#e63946', 0.4), 4, 32, 0));
  bar([4, 32, 0], [4, 14, 0], 0.08, dk); g.add(mesh(rbox(2, 1, 2, 0.2), dk, 4, 13.5, 0));
  g.position.set(d.x, 0, d.z); g.rotation.y = d.a; return g;
}
const v = a => new THREE.Vector3(...a);
export function windmill() {
  const g = new THREE.Group();
  g.add(mesh(cyl(1.6, 2.8, 16, 12), mat('#f1e3c6', 0.7), 0, 8, 0));
  g.add(mesh(new THREE.ConeGeometry(2.4, 3.5, 12), mat('#c0392b', 0.6), 0, 17.6, 0));
  g.add(mesh(rbox(1.4, 2, 0.3, 0.2), mat('#7a4a2a'), 0, 1, 2.6));
  const hub = new THREE.Group(); hub.position.set(0, 15, 2.4); g.add(hub); g.userData.spin = hub;
  hub.add(mesh(sph(0.6, 10, 8), mat('#3d3d48'), 0, 0, 0));
  for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; hub.add(arm); arm.add(mesh(new THREE.BoxGeometry(0.4, 9, 0.2), mat('#7a4a2a'), 0, 4.8, 0)); arm.add(mesh(new THREE.BoxGeometry(2.2, 7, 0.1), mat('#fff6e0', 0.8), 1.2, 5.2, 0.1)); }
  return g;
}
export function barn(b) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(b.w, b.h * 0.6, b.d), mat(b.color, 0.7), 0, b.h * 0.3, 0));
  const shape = new THREE.Shape(); shape.moveTo(-b.w / 2 - 0.6, 0); shape.lineTo(-b.w / 4, b.h * 0.28); shape.lineTo(0, b.h * 0.42); shape.lineTo(b.w / 4, b.h * 0.28); shape.lineTo(b.w / 2 + 0.6, 0); shape.closePath();
  const roof = new THREE.ExtrudeGeometry(shape, { depth: b.d + 1, bevelEnabled: false }); roof.translate(0, b.h * 0.6, -b.d / 2 - 0.5);
  g.add(mesh(roof, mat(b.roof, 0.6)));
  for (const s of [-1, 1]) { const door = new THREE.Group(); door.position.set(s * 2.2, 3.2, b.d / 2 + 0.05); g.add(door); door.add(mesh(new THREE.BoxGeometry(4.2, 6.4, 0.2), mat('#ffffff', 0.6))); door.add(mesh(new THREE.BoxGeometry(3.5, 5.6, 0.22), mat(b.color, 0.7), 0, 0, 0.02)); const x1 = mesh(new THREE.BoxGeometry(0.4, 7.4, 0.25), mat('#ffffff'), 0, 0, 0.12); x1.rotation.z = 0.58; door.add(x1); const x2 = x1.clone(); x2.rotation.z = -0.58; door.add(x2); }
  g.add(mesh(new THREE.BoxGeometry(3, 3, 0.3), mat('#fff6e0', 0.7), 0, b.h * 0.72, b.d / 2 + 0.3));
  g.position.set(b.x, 0, b.z); return g;
}
export function silo(r) { const g = new THREE.Group(); g.add(mesh(cyl(r, r, 18, 20), mat('#c7d2da', 0.4, 0.4), 0, 9, 0)); for (let k = 1; k < 6; k++) g.add(mesh(new THREE.TorusGeometry(r + 0.05, 0.12, 6, 24).rotateX(Math.PI / 2), mat('#9aa3ad', 0.4, 0.5), 0, k * 3, 0, false)); g.add(mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e63946', 0.5), 0, 18, 0)); return g; }
export function palm() {
  const g = new THREE.Group(), trunk = mat('#a87a4a', 0.8);
  for (let k = 0; k < 7; k++) { const s = mesh(cyl(0.42 - k * 0.03, 0.5 - k * 0.03, 1.4, 8), trunk, k * 0.12, 0.7 + k * 1.3, 0); s.rotation.z = -0.06; g.add(s); }
  const top = new THREE.Group(); top.position.set(0.9, 9.4, 0); g.add(top);
  for (let k = 0; k < 7; k++) { const leaf = mesh(new THREE.SphereGeometry(1, 8, 6).scale(3.4, 0.25, 0.9), mat(k % 2 ? '#3fa35a' : '#5bc06e', 0.6), 0, 0, 0); leaf.rotation.y = k / 7 * Math.PI * 2; leaf.rotateZ(-0.35); leaf.translateX(2.6); top.add(leaf); }
  for (let k = 0; k < 3; k++) top.add(mesh(sph(0.4, 8, 6), mat('#7a4a2a'), Math.cos(k * 2) * 0.6, -0.5, Math.sin(k * 2) * 0.6));
  return g;
}
export function lifeguard(b) {
  const g = new THREE.Group(), w = mat('#ffffff', 0.5), red = mat(b.roof, 0.5);
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) g.add(mesh(cyl(0.25, 0.25, 5, 6), w, x, 2.5, z));
  g.add(mesh(rbox(b.w, 3.2, b.d, 0.3), red, 0, 6.6, 0)); g.add(mesh(new THREE.BoxGeometry(b.w - 1.4, 1.6, 0.2), mat('#9fd4f0', 0.2, 0.3), 0, 7, b.d / 2 + 0.05, false));
  g.add(mesh(new THREE.ConeGeometry(b.w * 0.8, 2.2, 4).rotateY(Math.PI / 4), w, 0, 9.3, 0));
  const steps = mesh(new THREE.BoxGeometry(1.2, 0.2, 5), w, 0, 2.6, b.d / 2 + 2.4); steps.rotation.x = 0.5; g.add(steps);
  g.position.set(b.x, 0, b.z); return g;
}
export function shack(b) {
  const g = new THREE.Group();
  g.add(mesh(rbox(b.w, b.h * 0.7, b.d, 0.3), mat(b.color, 0.7), 0, b.h * 0.35, 0));
  g.add(mesh(new THREE.BoxGeometry(b.w + 1.6, 0.4, b.d + 1.6), mat(b.roof, 0.6), 0, b.h * 0.72, 0));
  for (let k = 0; k < 5; k++) g.add(mesh(new THREE.BoxGeometry((b.w + 1.6) / 5, 0.5, 2.2), mat(k % 2 ? '#ffffff' : '#e63946', 0.6), -b.w / 2 - 0.6 + (k + 0.5) * (b.w + 1.6) / 5, b.h * 0.6, b.d / 2 + 1));
  for (const [c, x] of [['#ffd166', -2], ['#ff9ec7', 0], ['#7cc6e8', 2]]) g.add(mesh(new THREE.TorusGeometry(0.8, 0.3, 8, 16), mat(c, 0.5), x, b.h * 0.45, b.d / 2 + 0.3));
  g.position.set(b.x, 0, b.z); return g;
}
export function bleachers(b) {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) g.add(mesh(new THREE.BoxGeometry(b.w, 1.3, b.d / 3), mat(k % 2 ? '#c7d2da' : b.roof, 0.5), 0, 0.65 + k * 1.3, (k - 1) * b.d / 3 * Math.sign(-b.z || 1)));
  for (let k = 0; k < 14; k++) g.add(mesh(sph(0.45, 8, 6), mat(['#ff6b6b', '#ffd166', '#3a7bff', '#7cc6a6', '#ffffff'][k % 5], 0.7), -b.w / 2 + 2 + k * (b.w - 4) / 13, 2.4 + (k % 3) * 1.3, ((k % 3) - 1) * b.d / 3 * Math.sign(-b.z || 1)));
  g.position.set(b.x, 0, b.z); return g;
}
export function pier() { const g = new THREE.Group(), w = mat('#c98a55', 0.8); g.add(mesh(rbox(4, 0.4, 12, 0.1), w, 0, 0.8, -6)); for (const [x, z] of [[-1.8, -1], [1.8, -1], [-1.8, -11], [1.8, -11]]) g.add(mesh(cyl(0.25, 0.25, 1.6, 6), w, x, 0.2, z)); g.add(mesh(rbox(3, 0.8, 1.4, 0.3), mat('#ff6b6b', 0.5), 0, 0.5, -14)); return g; }
export function scarecrow() { const g = new THREE.Group(); g.add(mesh(cyl(0.15, 0.15, 6, 6), mat('#7a4a2a'), 0, 3, 0)); g.add(mesh(cyl(0.12, 0.12, 4, 6).rotateZ(Math.PI / 2), mat('#7a4a2a'), 0, 4.4, 0)); g.add(mesh(rbox(2, 2.2, 1, 0.3), mat('#3a7bff', 0.8), 0, 4, 0)); g.add(mesh(sph(0.7, 10, 8), mat('#e8c39e', 0.8), 0, 5.6, 0)); g.add(mesh(new THREE.ConeGeometry(1.2, 1.2, 10), mat('#e9c46a', 0.8), 0, 6.5, 0)); return g; }

// ---------- new knock-over things ----------
export function prop2(kind) {
  const g = new THREE.Group();
  if (kind === 'bale') { g.add(mesh(cyl(1.4, 1.4, 2.2, 16).rotateZ(Math.PI / 2), mat('#e9c46a', 0.9), 0, 1.4, 0)); g.add(mesh(new THREE.TorusGeometry(1.4, 0.06, 4, 20).rotateY(Math.PI / 2), mat('#c99212'), 0.5, 1.4, 0)); g.add(mesh(new THREE.TorusGeometry(1.4, 0.06, 4, 20).rotateY(Math.PI / 2), mat('#c99212'), -0.5, 1.4, 0)); }
  if (kind === 'umbrella') { g.add(mesh(cyl(0.08, 0.08, 4, 6), mat('#ffffff'), 0, 2, 0)); g.add(mesh(new THREE.ConeGeometry(2.6, 1, 12, 1, true), mat(['#ff6b6b', '#3a7bff', '#ffd166'][Math.floor(Math.random() * 3)], 0.6, 0, { side: THREE.DoubleSide }), 0, 4.2, 0)); g.add(mesh(rbox(1.6, 0.2, 3.4, 0.08), mat('#ffffff', 0.8), 1.8, 0.3, 0)); }
  if (kind === 'ball') { g.add(mesh(sph(1, 16, 12), mat('#ffffff', 0.4), 0, 1, 0)); for (let k = 0; k < 3; k++) { const s = mesh(new THREE.SphereGeometry(1.01, 16, 12, k * Math.PI * 2 / 3, Math.PI / 3), mat(['#ff6b6b', '#3a7bff', '#ffd166'][k], 0.4), 0, 1, 0, false); g.add(s); } }
  if (kind === 'crate') { g.add(mesh(rbox(2.2, 2.2, 2.2, 0.1), mat('#c98a55', 0.8), 0, 1.1, 0)); for (const y of [0.4, 1.8]) g.add(mesh(new THREE.BoxGeometry(2.25, 0.3, 2.25), mat('#8a5a3b'), 0, y, 0)); }
  if (kind === 'fence') { for (const x of [-1.2, 1.2]) g.add(mesh(cyl(0.15, 0.15, 2, 6), mat('#ffffff', 0.6), x, 1, 0)); for (const y of [0.8, 1.5]) g.add(mesh(rbox(3, 0.3, 0.15, 0.05), mat('#ffffff', 0.6), 0, y, 0)); }
  return g;
}
