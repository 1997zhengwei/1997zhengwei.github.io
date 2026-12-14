// Toy cars. Four body shapes, paint jobs drawn onto canvas textures, three wheel sets, roof
// toppers. The model's nose points along +z; its origin sits on the deck between the wheels.
import * as THREE from 'three';
import { mat, mesh, rbox } from './props.mjs';

export const PAINTS = {
  red: { base: '#ff4b3e' }, mint: { base: '#43d1a0' }, blue: { base: '#3a7bff' }, pink: { base: '#ff8fc8' },
  stripes: { base: '#3aa0ff', pattern: 'stripes' }, dots: { base: '#ffcf33', pattern: 'dots' },
  flame: { base: '#2f2f3a', pattern: 'flame' }, galaxy: { base: '#3b2a86', pattern: 'galaxy' }, gold: { base: '#f5c542', metal: true },
  neon: { base: '#1b1b2e', pattern: 'neon' }, checker: { base: '#ffffff', pattern: 'checker' }
};
const texCache = {};
function paintTexture(id) {
  if (texCache[id]) return texCache[id];
  const p = PAINTS[id], c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = p.base; g.fillRect(0, 0, 256, 256);
  if (p.pattern === 'stripes') { g.fillStyle = '#ffffff'; g.fillRect(96, 0, 22, 256); g.fillRect(138, 0, 22, 256); g.fillStyle = '#ff5d73'; g.fillRect(122, 0, 12, 256); }
  if (p.pattern === 'dots') { g.fillStyle = '#ffffff'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(16 + x * 32 + (y % 2) * 16, 16 + y * 32, 9, 0, 7); g.fill(); } }
  if (p.pattern === 'flame') {
    for (const [col, k] of [['#ff6b1a', 1], ['#ffd23f', 0.62]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 256); for (let i = 0; i <= 8; i++) { const x = i * 32; g.quadraticCurveTo(x + 8, 256 - 180 * k * (0.6 + (i % 3) * 0.2), x + 16, 256 - 60 * k); g.quadraticCurveTo(x + 24, 256 - 120 * k, x + 32, 256 - 40 * k); } g.lineTo(256, 256); g.fill(); }
  }
  if (p.pattern === 'galaxy') {
    const gr = g.createRadialGradient(128, 110, 10, 128, 128, 180); gr.addColorStop(0, '#8a5cff'); gr.addColorStop(1, '#241a5c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) { const x = (i * 97) % 256, y = (i * 61) % 256, r = (i % 5 === 0) ? 2.6 : 1.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = '#ffd6f5'; g.beginPath(); g.arc(70, 180, 14, 0, 7); g.fill();
  }
  if (p.pattern === 'neon') { for (const [col, y] of [['#2bffd5', 70], ['#ff4fd8', 128], ['#ffe94a', 186]]) { g.strokeStyle = col; g.lineWidth = 12; g.shadowColor = col; g.shadowBlur = 16; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + (x / 32 % 2 ? -18 : 18)); g.stroke(); } }
  if (p.pattern === 'checker') { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1d1d24' : '#ffffff'; g.fillRect(x * 32, y * 32, 32, 32); } g.fillStyle = '#e9503f'; g.fillRect(112, 0, 32, 256); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[id] = t);
}
export function paintMaterial(id) {
  const p = PAINTS[id] || PAINTS.red;
  const m = new THREE.MeshStandardMaterial({ map: p.pattern ? paintTexture(id) : null, color: p.pattern ? '#ffffff' : p.base, roughness: p.metal ? 0.28 : 0.38, metalness: p.metal ? 0.65 : 0.08 });
  m.name = 'paint'; return m;
}

function wheel(kind, r) {
  const g = new THREE.Group(), w = kind === 'big' ? 0.34 : 0.22;
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20), mat('#23232b', 0.7)); tyre.rotation.z = Math.PI / 2; tyre.castShadow = true; g.add(tyre);
  const hubM = kind === 'chrome' ? mat('#e9eef5', 0.2, 0.85) : kind === 'goldrim' ? mat('#ffd23f', 0.2, 0.8) : kind === 'big' ? mat('#ffd23f', 0.4) : mat('#ffffff', 0.4);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 14), hubM); hub.rotation.z = Math.PI / 2; g.add(hub);
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, r * 0.9, 0.05), mat('#9aa3ad', 0.4, 0.4)); sp.rotation.x = i * Math.PI / 4; g.add(sp); }
  return g;
}

const flameOuter = new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.85, toneMapped: false });
const flameInner = new THREE.MeshBasicMaterial({ color: '#fff4a8', toneMapped: false });
export function carModel(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = paintMaterial(look.paint), glass = mat('#1f3045', 0.15, 0.3), trim = mat('#2b2b33', 0.5), light = mat('#fff6c8', 0.3, 0, { emissive: '#fff2b0', emissiveIntensity: 0.9 }), tail = mat('#ff3b3b', 0.3, 0, { emissive: '#ff2020', emissiveIntensity: 0.6 });
  const kind = look.body || 'coupe', big = look.wheels === 'big' || kind === 'monster';
  const wr = big ? 0.3 : kind==='coupe'?.228:.2, lift = big ? 0.22 : 0;
  const add = (geo, m, x, y, z) => { const o = mesh(geo, m, x, y + lift, z); body.add(o); return o; };
  if (kind === 'coupe') {
    // Die-cast rally car: glass canopy, split livery, racing lamps and wing.
    const cream=mat('#fff6df'), yellow=mat('#ffb600'), alloy=mat('#c3d4de',.28,.48);
    const b=(x,y,z,w,h,d,r,m)=>add(rbox(w,h,d,r,1),m,x,y,z);
    b(0,.202,0,.86,.124,1.475,.062,trim);
    b(0,.344,0,.9,.289,1.41,.099,paint);
    b(0,.483,-.055,.753,.357,.853,.138,mat('#122948',.16,.32));
    b(0,.664,-.102,.663,.083,.548,.062,paint);
    b(0,.535,-.481,.542,.035,.051,.016,trim);
    b(0,.306,.692,.76,.158,.058,.021,trim);
    b(0,.357,-.698,.783,.16,.051,.028,trim);
    b(0,.321,-.734,.217,.087,.035,.013,yellow);
    b(0,.244,.738,.695,.036,.028,.014,alloy);
    for(const side of [-1,1]){
      b(side*.069,.709,-.1,.094,.019,.497,.008,cream);
      b(side*.069,.492,.49,.094,.018,.351,.007,cream);
      b(side*.069,.492,-.57,.094,.018,.194,.007,cream);
      b(side*.345,.546,-.17,.036,.199,.048,.015,paint);
      b(side*.412,.54,.147,.126,.065,.092,.02,yellow);
      b(side*.45,.33,.0,.019,.087,.51,.008,cream);
      b(side*.439,.414,-.43,.103,.078,.39,.035,paint);
      b(side*.439,.414,.43,.103,.078,.39,.035,paint);
      b(side*.19,.352,.729,.131,.063,.035,.014,light);
      b(side*.266,.369,-.734,.18,.061,.025,.012,tail);
      add(new THREE.CylinderGeometry(.061,.061,.15,12).rotateX(Math.PI/2),alloy,side*.27,.199,-.68);
      add(new THREE.CylinderGeometry(.042,.042,.02,12).rotateX(Math.PI/2),trim,side*.27,.199,-.757);
      if(look.top!=='spoiler'){
        b(side*.288,.51,-.603,.043,.14,.079,.017,trim);
        b(side*.429,.583,-.614,.05,.089,.21,.02,yellow);
      }
    }
    if(look.top!=='spoiler')b(0,.569,-.622,.845,.058,.169,.023,trim);
    for(let i=-1;i<=1;i++)b(i*.15,.697,.158,.119,.073,.092,.024,light);
  } else if (kind === 'beetle') {
    add(rbox(0.84, 0.26, 1.24, 0.12), paint, 0, 0.3, 0);
    const dome = add(new THREE.SphereGeometry(0.5, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.82, 0.78, 1.18), paint, 0, 0.42, -0.04);
    add(new THREE.SphereGeometry(0.505, 20, 10, 0, Math.PI * 2, 0.55, 0.55).scale(0.82, 0.78, 1.18), glass, 0, 0.42, -0.04);
    for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.2, 14, 10).scale(0.8, 0.9, 1.3), paint, sx * 0.4, 0.33, 0.42);
  } else if (kind === 'icecream') {
    add(rbox(0.84, 0.32, 1.4, 0.12), paint, 0, 0.34, 0);
    add(rbox(0.8, 0.46, 0.86, 0.12), mat('#fff6e8', 0.5), 0, 0.72, -0.2);
    add(rbox(0.62, 0.2, 0.3, 0.06), glass, 0, 0.6, 0.38);
    add(new THREE.ConeGeometry(0.17, 0.34, 14).rotateX(Math.PI), mat('#e8b36a', 0.6), 0, 1.13, -0.2);
    add(new THREE.SphereGeometry(0.19, 14, 10), mat('#ff9ec7', 0.5), 0, 1.33, -0.2);
    add(new THREE.SphereGeometry(0.06, 8, 6), mat('#e94c3d', 0.4), 0, 1.53, -0.2);
    add(rbox(0.82, 0.08, 0.5, 0.03), paint, 0, 0.76, 0.2);
  } else if (kind === 'racer') { // low open-wheel racer: long nose, cockpit, wings
    add(rbox(0.5, 0.26, 1.6, 0.1), paint, 0, 0.3, 0.05);
    add(rbox(0.86, 0.2, 0.7, 0.08), paint, 0, 0.28, -0.25);
    add(new THREE.SphereGeometry(0.17, 14, 10), mat('#ffd23f', 0.3), 0, 0.5, -0.15);
    add(rbox(0.36, 0.1, 0.36, 0.05), glass, 0, 0.46, 0.08);
    add(rbox(1.0, 0.05, 0.22, 0.02), paint, 0, 0.18, 0.78);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.28, 0.2), trim, sx * 0.3, 0.55, -0.68);
    add(rbox(0.96, 0.06, 0.26, 0.03), paint, 0, 0.72, -0.7);
  } else { // monster
    add(rbox(0.86, 0.34, 1.3, 0.12), paint, 0, 0.42, 0);
    add(rbox(0.66, 0.3, 0.6, 0.12), paint, 0, 0.72, -0.12);
    add(rbox(0.68, 0.18, 0.48, 0.06), glass, 0, 0.74, -0.12);
    add(rbox(0.9, 0.12, 0.2, 0.05), trim, 0, 0.32, 0.66);
    for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.05, 8, 6), mat('#fff6c8', 0.3, 0, { emissive: '#fff2b0', emissiveIntensity: 1 }), -0.2 + i * 0.13, 0.92, 0.12);
  }
  // Lights.
  const front = kind === 'icecream' ? 0.71 : kind === 'beetle' ? 0.62 : kind === 'racer' ? 0.84 : 0.68;
  if(kind!=='coupe') for (const sx of [-1, 1]) { add(new THREE.SphereGeometry(0.08, 10, 8).scale(1, 0.8, 0.5), light, sx * 0.27, kind === 'monster' ? 0.45 : 0.36, front); add(rbox(0.16, 0.08, 0.04, 0.02), tail, sx * 0.28, kind === 'monster' ? 0.45 : 0.38, -front + 0.01); }
  // Wheels.
  const wheels = [];
  const wx = big ? 0.5 : kind === 'racer' ? 0.5 : 0.44, wz = kind === 'icecream' ? 0.46 : kind === 'racer' ? 0.5 : 0.42;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const w = wheel(look.wheels || 'basic', wr); w.position.set(sx * wx, wr, sz * wz); root.add(w); wheels.push(w); }
  // Roof topper.
  const roofY = (kind === 'icecream' ? 0 : kind === 'monster' ? 0.9 : kind === 'beetle' ? 0.82 : kind === 'racer' ? 0.52 : 0.72) + lift;
  if (look.top === 'spoiler') { for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.2, 0.08), trim, sx * 0.28, 0.55, -0.6); add(rbox(0.86, 0.06, 0.22, 0.03), paint, 0, 0.66, -0.62); }
  if (look.top === 'flag' && kind !== 'icecream') {
    body.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), mat('#ffffff'), 0.2, roofY + 0.35, -0.3));
    const fg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.26, 0), new THREE.Vector3(0, -0.13, -0.4)]); fg.computeVertexNormals();
    const f = mesh(fg, mat('#ffd23f', 0.6, 0, { side: THREE.DoubleSide }), 0.2, roofY + 0.69, -0.3, false); body.add(f); body.userData.flag = f;
  }
  if (look.top === 'duck' && kind !== 'icecream') {
    const duck = new THREE.Group(); duck.position.set(0, roofY + 0.02, kind === 'racer' ? 0.1 : -0.1); duck.scale.setScalar(kind === 'racer' ? 0.22 : 0.32); body.add(duck);
    duck.add(mesh(new THREE.SphereGeometry(0.62, 16, 12).scale(1.15, 0.85, 1), mat('#ffd23f', 0.4), 0, 0.5, 0));
    duck.add(mesh(new THREE.SphereGeometry(0.38, 14, 10), mat('#ffd23f', 0.4), 0, 1.15, 0.35));
    duck.add(mesh(new THREE.SphereGeometry(0.16, 10, 8).scale(1.4, 0.5, 1.3), mat('#ff8c2b', 0.5), 0, 1.1, 0.72));
    for (const sx of [-1, 1]) duck.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('#222'), sx * 0.18, 1.25, 0.66));
  }
  if (look.top === 'crown' && kind !== 'icecream') {
    const gold = mat('#ffd23f', 0.25, 0.7);
    body.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 16, 1, true), gold, 0, roofY + 0.08, -0.1));
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; body.add(mesh(new THREE.ConeGeometry(0.05, 0.14, 6), gold, Math.cos(a) * 0.2, roofY + 0.21, -0.1 + Math.sin(a) * 0.2)); }
    body.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), mat('#e94c3d', 0.2, 0.2), 0, roofY + 0.1, 0.11));
  }
  // Boost flame (hidden unless boosting) and contact shadow helper.
  const flame = new THREE.Group(); flame.position.set(0, 0.3 + lift, -0.72); root.add(flame);
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.8, 12).rotateX(-Math.PI / 2), flameOuter);
  outer.position.z = -0.38; flame.add(outer);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 10).rotateX(-Math.PI / 2), flameInner);
  inner.position.z = -0.26; flame.add(inner);
  flame.visible = false;
  root.userData = { body, wheels, flame, outerFlame: outer, wr, lift };
  root.traverse(o => { if (o.isMesh && o !== outer && o !== inner) { o.castShadow = true; } });
  return root;
}
