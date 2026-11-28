// toon.js —— Q 版卡通画风：三阶色调的卡通材质 + 反向外壳描边
import * as THREE from 'three';

let grad = null;
export function gradientMap() {
  if (grad) return grad;
  const d = new Uint8Array([155, 155, 155, 255, 212, 212, 212, 255, 255, 255, 255, 255]);
  grad = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  return grad;
}
export function toon(color, extra = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra });
}
// 描边：同一个几何体，背面朝外、沿法线鼓出去一点，画成深色
export function outlineMaterial(color = 0x3a2418, thickness = 0.12) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uThick = { value: thickness };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uThick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uThick;');
  };
  m.customProgramCacheKey = () => 'outline-' + thickness;
  return m;
}
export function addOutline(mesh, color, thickness) {
  const o = new THREE.Mesh(mesh.geometry, outlineMaterial(color, thickness));
  o.renderOrder = -1;
  mesh.add(o);
  return o;
}
// 把一组模型（工具等）换成卡通材质，保留原来的颜色
export function toonify(obj, outline = 0x3a2418, thick = 0.06) {
  const list = [];
  obj.traverse(m => { if (m.isMesh && !m.userData.noToon) list.push(m); });
  for (const m of list) {
    const old = m.material;
    const c = old.color ? old.color.clone() : new THREE.Color(0xffffff);
    m.material = toon(c, { transparent: old.transparent, opacity: old.opacity, side: old.side, depthWrite: old.depthWrite });
    if (m.userData.keepRef) m.userData.keepRef(m.material);
    if (outline && !old.transparent) addOutline(m, outline, thick);
  }
}
