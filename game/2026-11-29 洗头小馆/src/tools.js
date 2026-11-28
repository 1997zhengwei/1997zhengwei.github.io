// tools.js —— 洗发水瓶、手指（四个指尖）、花洒、吹风机。原点 = 工具作用的位置，+Y 朝手柄/上方。单位 cm。
import * as THREE from 'three';

const chrome = () => new THREE.MeshPhysicalMaterial({ color: 0xcfe6f2, metalness: 0, roughness: 0.15 });
const shadow = g => { g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return g; };

// 洗发水挤瓶：倒着拿，尖嘴朝下（原点 = 尖嘴出口），瓶身在上面
export function makeBottle() {
  const g = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf6f4f0, roughness: 0.3, clearcoat: 0.6 });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 20), white);
  tip.rotation.x = Math.PI; tip.position.y = 0.8; g.add(tip);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.4, 28), white);
  cap.position.y = 2.2; g.add(cap);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.6, 8, 36), new THREE.MeshPhysicalMaterial({ color: 0x9fd3c4, roughness: 0.2, clearcoat: 1 }));
  body.position.y = 2.9 + 4; g.add(body);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.75, 3.2, 36, 1, true, -1.1, 2.2), new THREE.MeshPhysicalMaterial({ color: 0xfff8ee, roughness: 0.6 }));
  label.position.y = 7.2; label.scale.set(1.03, 1, 1.03); g.add(label);
  g.userData = { kind: 'shampoo', body };
  return shadow(g);
}

export function makeFingers() {
  const g = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xeab497, roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0xffd0c0), clearcoat: 0.1 });
  const nailM = new THREE.MeshPhysicalMaterial({ color: 0xf6d6cc, roughness: 0.2, clearcoat: 1 });
  const fingers = [];
  const xs = [-1.65, -0.55, 0.55, 1.6], lens = [5.2, 6.0, 5.8, 4.6];
  xs.forEach((x, i) => {
    const f = new THREE.Group();
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, lens[i], 8, 20), skin);
    c.position.y = 0.48 + lens[i] / 2; c.scale.z = 0.86; f.add(c);
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), nailM);
    n.scale.set(0.9, 1.5, 0.3); n.rotation.x = Math.PI / 2; n.position.set(0, 0.85, 0.34); f.add(n);
    f.position.x = x; f.position.y = Math.abs(x) * 0.18;
    g.add(f); fingers.push(f);
  });
  g.userData = { kind: 'fingers', fingers };
  return shadow(g);
}

export function makeShower() {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.7, 0.7, 40), chrome());
  face.position.y = 0.35; g.add(face);
  // 出水孔
  const holeM = new THREE.MeshBasicMaterial({ color: 0x55606a });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6 + r * 6; i++) {
    const a = i / (6 + r * 6) * Math.PI * 2, rr = 0.4 + r * 0.45;
    const h = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8), holeM); h.userData.noToon = true;
    h.rotation.x = Math.PI / 2; h.position.set(Math.cos(a) * rr, -0.01, Math.sin(a) * rr); g.add(h);
  }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 9, 20), chrome());
  handle.position.set(0, 1.4 + 4.2, 0); handle.rotation.z = 0.35; handle.position.x = -1.6; g.add(handle);
  g.userData = { kind: 'shower' };
  return shadow(g);
}

export function makeDryer() {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf2c6cf, roughness: 0.3, clearcoat: 0.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 6, 36), mat);
  body.position.y = 2.2 + 3; g.add(body);
  const back = new THREE.Mesh(new THREE.CircleGeometry(2.2, 36), new THREE.MeshPhysicalMaterial({ color: 0x7d6a6e, roughness: 0.6 }));
  back.rotation.x = -Math.PI / 2; back.position.y = 8.21; g.add(back);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.9, 2.2, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x5c5358, roughness: 0.4, side: THREE.DoubleSide }));
  nozzle.position.y = 1.1; g.add(nozzle);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 5, 8, 20), mat);
  handle.rotation.z = Math.PI / 2; handle.position.set(3.4, 5.5, 0); g.add(handle);
  g.userData = { kind: 'dryer' };
  return shadow(g);
}

// 梳子：梳齿朝下（原点 = 梳齿尖），梳背在上
export function makeComb() {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xc9b6f2, roughness: 0.35 });
  const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 6.4, 6, 16), mat);
  back.rotation.z = Math.PI / 2; back.position.y = 1.7; g.add(back);
  for (let i = 0; i < 13; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.08, 1.5, 8), mat);
    t.position.set(-3.2 + i * 0.53, 0.75, 0); g.add(t);
  }
  g.userData = { kind: 'comb' };
  return shadow(g);
}

// 定型喷雾：倒着拿，喷嘴朝下（原点 = 喷嘴）
export function makeSpray() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 6.2, 32), new THREE.MeshPhysicalMaterial({ color: 0xffd27a, roughness: 0.3 }));
  body.position.y = 1.7 + 3.1; g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 1.6, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xff9fb4, roughness: 0.5 }));
  band.position.y = 5; g.add(band);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 1.2, 28), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3 }));
  cap.position.y = 1.1; g.add(cap);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.5, 12), new THREE.MeshPhysicalMaterial({ color: 0x8a7a80, roughness: 0.5 }));
  nozzle.position.y = 0.25; g.add(nozzle);
  g.userData = { kind: 'spray' };
  return shadow(g);
}
