// 样张共用：可铲开的厚雪地形、铲雪车、圣诞小镇道具、喷雪粒子、镜头、按键、界面小工具
import * as T from '../vendor/three.module.js';
export {T};
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let v = seed >>> 0; return () => (v = (Math.imul(1664525, v) + 1013904223) >>> 0) / 4294967296; }

// —— 基础几何与材质 ——
export const sphere = new T.SphereGeometry(1, 16, 10);
export const block = new T.BoxGeometry();
export const cone = new T.ConeGeometry(1, 1, 18);
export const cylinder = new T.CylinderGeometry(1, 1, 1, 20);
const lightsPalette = [0xffba56, 0xff7366, 0x86f7e2, 0xffe0a3, 0x80befc];
const paint = new Map(), bevels = new Map();
export function mat(color, roughness = .72, metalness = 0, emit = 0) {
  const key = [color, roughness, metalness, emit].join(',');
  if (!paint.has(key)) paint.set(key, new T.MeshStandardMaterial({color, roughness, metalness, emissive: color, emissiveIntensity: emit}));
  return paint.get(key);
}
export function model(parent, geo, material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const mesh = new T.Mesh(geo, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh); return mesh;
}
export function group(parent, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function beveled(w, h, d, r) {
  const key = [w, h, d, r].join(',');
  if (bevels.has(key)) return bevels.get(key);
  const shape = new T.Shape(), x = w / 2 - r, y = h / 2 - r;
  shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y); shape.lineTo(-x, y); shape.closePath();
  const g = new T.ExtrudeGeometry(shape, {depth: d - 2 * r, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: r, bevelThickness: r});
  g.translate(0, 0, -(d - 2 * r) / 2); bevels.set(key, g); return g;
}
export function box(parent, material, x, y, z, w, h, d, r = .055) { return model(parent, beveled(w, h, d, Math.min(r, w * .48, h * .48, d * .48)), material, x, y, z); }
export function rod(parent, material, a, b, radius) {
  const s = new T.Vector3(...a), e = new T.Vector3(...b), d = e.clone().sub(s), m = s.clone().lerp(e, .5);
  const mesh = model(parent, cylinder, material, m.x, m.y, m.z, radius, d.length(), radius);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return mesh;
}
export const glow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.34, 'rgba(255,255,255,.44)'); r.addColorStop(.71, 'rgba(255,255,255,.09)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
})();
export function halo(parent, color, size, y = 0, opacity = .55) {
  const s = new T.Sprite(new T.SpriteMaterial({map: glow, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false}));
  s.position.y = y; s.scale.setScalar(size); parent.add(s); return s;
}
export function groundGlow(parent, color, x, y, z, w, d, alpha) {
  const m = new T.MeshBasicMaterial({color, map: glow, transparent: true, depthWrite: false, opacity: alpha, blending: T.AdditiveBlending});
  const g = model(parent, new T.PlaneGeometry(1, 1), m, x, y, z, w, d, 1); g.rotation.x = -Math.PI / 2; return g;
}

// —— 圣诞小镇道具 ——
const starGeo = (() => {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .15 : .34; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new T.ExtrudeGeometry(s, {depth: .08, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelSegments: 2});
})();
export function pine(root, x, y, z, height, decorated = false, phase = 0) {
  const p = group(root, x, y, z), snow = mat(0xe5f6ff, .8), needles = mat(phase % 2 ? 0x166b66 : 0x197665, .69);
  model(p, cylinder, mat(0x6e514a), 0, .26 * height, 0, height * .09, height * .5, height * .09);
  for (let i = 0; i < 4; i++) {
    const yy = height * (.29 + i * .174), r = height * (.235 - i * .038);
    model(p, cone, needles, 0, yy, 0, r, height * .39, r).castShadow = true;
    model(p, cone, snow, 0, yy + height * .076, 0, r * .82, height * .29, r * .82);
    if (decorated) for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5 + i * .75 + phase * .36, c = lightsPalette[(j + i + phase) % 5];
      model(p, sphere, mat(c, .36, .14, 1.6), Math.cos(a) * r * .83, yy - height * .108 + Math.sin(a * 2) * .05, Math.sin(a) * r * .83, height * .034);
    }
  }
  if (decorated) { model(p, starGeo, mat(0xffc855, .35, .3, 1.4), 0, height * .985, 0, height * .32); halo(p, 0xffd27a, height * .5, height * .99, .6); }
  return p;
}
export function cottage(root, x, y, z, w, d, palette, face = 0) {
  const c = group(root, x, y, z); c.rotation.y = face;
  const wall = mat(palette), trim = mat(0xecc7a3), blue = mat(0x21485b), ice = mat(0xe2f0fb), amber = mat(0xffcb68, .55, 0, 1.3);
  box(c, mat(0xc6dbe8), 0, .14, 0, w + .3, .27, d + .31, .085);
  box(c, wall, 0, .92, 0, w, 1.57, d, .09).castShadow = true;
  for (const s of [-1, 1]) {
    const roof = box(c, blue, s * w * .257, 1.86, 0, w * .63, .2, d + .66, .061); roof.rotation.z = -s * .48; roof.castShadow = true;
    const cap = box(c, ice, s * w * .259, 1.99, 0, w * .63, .16, d + .73, .081); cap.rotation.z = -s * .48;
    for (let k = 0; k < 5; k++) model(c, sphere, mat(lightsPalette[(k + s + 5) % 5], .5, 0, 1.6), s * w * .42, 1.67, -d * .45 + k * d * .235, .07);
    const q = s * w * .31;
    box(c, trim, q, .92, d / 2 + .062, .58, .67, .14, .05);
    box(c, amber, q, .92, d / 2 + .138, .46, .54, .027, .009);
  }
  box(c, mat(0x883f3b), .4, 2.4, -.26, .36, .76, .38, .04);
  box(c, blue, 0, .63, d / 2 + .04, .54, .94, .11, .042);
  model(c, new T.TorusGeometry(.134, .046, 10, 22), mat(0x23795d), 0, .88, d / 2 + .118);
  groundGlow(c, 0xffa833, 0, .06, d * .7, w * 2.3, d * 1.5, .4);
  return c;
}
export function lamp(root, x, y, z, height = 2.6) {
  const p = group(root, x, y, z), deep = mat(0x314257, .54, .35), gold = mat(0xf4ad4c, .41, .42);
  model(p, cylinder, deep, 0, .09, 0, .24, .18, .24);
  model(p, cylinder, deep, 0, height * .48, 0, .068, height * .86, .068);
  box(p, gold, 0, height - .22, 0, .42, .073, .42);
  box(p, mat(0xffcd7b, .4, 0, 2.2), 0, height, 0, .29, .4, .3, .03);
  model(p, cone, deep, 0, height + .26, 0, .33, .23, .33).rotation.y = Math.PI / 4;
  groundGlow(p, 0xff9f36, 0, .08, 0, 5.4, 5.4, .42);
  halo(p, 0xffad48, 1.7, height, .5);
  return p;
}
export function present(root, x, y, z, color, ribbon, size = 1) {
  const g = group(root, x, y, z); g.scale.setScalar(size);
  box(g, mat(color, .46), 0, .3, 0, .78, .57, .72, .07);
  box(g, mat(color, .4), 0, .59, 0, .86, .14, .81, .041);
  const st = mat(ribbon, .38, .3, .25);
  box(g, st, 0, .32, 0, .16, .66, .74, .029); box(g, st, 0, .33, 0, .8, .66, .145, .029);
  for (const s of [-1, 1]) model(g, new T.TorusGeometry(.122, .038, 8, 14), st, s * .138, .77, 0, 1.31, .77, .88).rotation.z = s * .33;
  return g;
}
export function lightString(root, a, b, height, sag = .6) {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new T.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + height - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t)); }
  model(root, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, .02, 5, false), mat(0x324559));
  for (let i = 1; i < 20; i += 2) { const p = pts[i]; model(root, sphere, mat(lightsPalette[i % 5], .36, 0, 2), p.x, p.y - .08, p.z, .075, .11, .075); }
}

// —— 铲雪车（沿用 Codex 版的车型，铲子更大） ——
export function plowTruck(root) {
  const origin = group(root), body = group(origin);
  const red = new T.MeshPhysicalMaterial({color: 0xce3443, roughness: .34, metalness: .16, clearcoat: .8, clearcoatRoughness: .22});
  const redLight = mat(0xef5260, .4, .26), cream = mat(0xffe8c4, .47, .12), mint = mat(0x41c9bb, .44, .22);
  const glas = mat(0x346d8c, .22, .37, .18), rubber = mat(0x16242d, .9), brushed = mat(0x90acb9, .47, .46), dark = mat(0x243946, .56, .4), gold = mat(0xffbd50, .4, .46);
  box(body, dark, 0, .4, 0, 1.69, .31, 2.72, .12);
  box(body, red, 0, .65, .15, 1.85, .52, 2.73, .21);
  box(body, redLight, 0, .95, .88, 1.61, .31, 1.15, .14);
  box(body, red, 0, 1.17, -.2, 1.52, .76, 1.31, .16);
  box(body, cream, 0, 1.57, -.25, 1.64, .19, 1.38, .085);
  box(body, glas, 0, 1.26, .478, 1.31, .42, .081, .037);
  for (const s of [-1, 1]) {
    box(body, glas, s * .782, 1.25, -.24, .058, .4, 1.02, .027);
    box(body, mint, s * .925, .67, .14, .045, .09, 2.13, .021);
    box(body, mat(0xffdf9d, .46, 0, 2.2), s * .595, .79, 1.476, .342, .207, .105, .047);
    box(body, mat(0xff5758, .5, 0, 1.4), s * .649, .719, -1.26, .25, .19, .11, .036);
  }
  box(body, dark, 0, .53, -1.49, 1.97, .24, .31, .07);
  const brush = group(body, 0, .28, -1.48);
  model(brush, cylinder, gold, 0, 0, 0, .265, 1.84, .265).rotation.z = Math.PI / 2;
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; box(brush, mat(k % 2 ? 0x9e6745 : 0xf1c65a, .68), 0, .25 * Math.cos(a), .25 * Math.sin(a), 1.81, .1, .107, .02); }
  // 大号 V 形铲
  for (const s of [-1, 1]) {
    const blade = box(body, gold, s * .62, .36, 1.78, 1.36, .5, .14, .065); blade.rotation.y = s * .3; blade.rotation.x = -.22;
    box(body, cream, s * .64, .6, 1.76, 1.4, .06, .17, .027).rotation.y = s * .3;
    rod(body, brushed, [s * .35, .51, 1.37], [s * .7, .38, 1.82], .068);
  }
  const beacon = box(body, mat(0xffb650, .41, 0, 1.4), 0, 1.8, -.41, .52, .142, .25, .06);
  const beaconGlow = halo(body, 0xffa040, 1.4, 1.95, .5);
  const wheels = [];
  for (const x of [-1, 1]) for (const z of [-.88, .9]) {
    const axle = group(body, x * .94, .39, z);
    model(axle, cylinder, rubber, 0, 0, 0, .381, .302, .381).rotation.z = Math.PI / 2;
    model(axle, cylinder, mint, x * .196, 0, 0, .111, .063, .111).rotation.z = Math.PI / 2;
    wheels.push(axle);
  }
  body.traverse(m => { if (m.isMesh) m.castShadow = true; });
  // 车灯
  const head = new T.SpotLight(0xffe2b0, 30, 22, .62, .55, 1.4);
  head.position.set(0, 1.0, 1.4); head.target.position.set(0, 0, 9); body.add(head, head.target);
  const tail = groundGlow(origin, 0xff464b, 0, .1, -1.7, 2.4, 1.5, .25);
  return {origin, body, brush, wheels, beacon, beaconGlow, head};
}

// —— 可铲开的厚雪地形 ——
// 地形底高写进网格顶点（静态），雪厚度存在一张 0–255 的贴图里，每帧只改被铲到的地方
export function createSnowField(scene, opt) {
  const {x0, z0, w, d, cell = .3, texel = .2, maxSnow = 1.2, base, ground, snowColor = 0xf4f9ff} = opt;
  const nx = Math.round(w / cell) + 1, nz = Math.round(d / cell) + 1;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), col = new Float32Array(nx * nz * 3);
  const tmp = new T.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * cell, z = z0 + j * cell;
    pos[k * 3] = x; pos[k * 3 + 1] = base(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = i / (nx - 1); uv[k * 2 + 1] = j / (nz - 1);
    tmp.setHex(ground(x, z)); col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  const index = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; index.push(a, c, b, b, c, e); }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.setIndex(index); geo.computeVertexNormals();
  const tw = Math.round(w / texel), td = Math.round(d / texel);
  const data = new Uint8Array(tw * td);
  const tex = new T.DataTexture(data, tw, td, T.RedFormat, T.UnsignedByteType);
  tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  const material = new T.MeshStandardMaterial({vertexColors: true, roughness: .86, metalness: 0});
  const uniforms = {snowTex: {value: tex}, snowH: {value: maxSnow}, texelUV: {value: new T.Vector2(1 / tw, 1 / td)}, cellW: {value: new T.Vector2(texel, texel)}, snowCol: {value: new T.Color(snowColor)}};
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'uniform sampler2D snowTex;uniform float snowH;uniform vec2 texelUV,cellW;varying float vSnow;varying vec3 vWorld;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
        float sC=texture2D(snowTex,vUv).r;
        float sL=texture2D(snowTex,vUv-vec2(texelUV.x,0.)).r,sR=texture2D(snowTex,vUv+vec2(texelUV.x,0.)).r;
        float sD=texture2D(snowTex,vUv-vec2(0.,texelUV.y)).r,sU=texture2D(snowTex,vUv+vec2(0.,texelUV.y)).r;
        vec3 objectNormal=normalize(normal+vec3(-(sR-sL)*snowH/(2.*cellW.x),0.,-(sU-sD)*snowH/(2.*cellW.y)));
        vSnow=sC;`)
      .replace('#include <begin_vertex>', 'vec3 transformed=vec3(position);transformed.y+=sC*snowH;vWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'uniform vec3 snowCol;varying float vSnow;varying vec3 vWorld;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cover=smoothstep(.015,.09,vSnow);
        float grain=fract(sin(dot(floor(vWorld.xz*9.),vec2(12.9898,78.233)))*43758.5453);
        vec3 snowTone=snowCol*(.93+.07*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb,snowTone,cover);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.62,cover);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float sparkle=step(.985,grain)*cover*(.5+.5*sin(vWorld.x*40.+vWorld.z*31.));
        totalEmissiveRadiance+=vec3(.6,.75,.9)*sparkle*.35;`);
  };
  // 需要 vUv：开启 uv 定义
  material.defines = {USE_UV: ''};
  const mesh = new T.Mesh(geo, material); mesh.receiveShadow = true; scene.add(mesh);
  const toTex = (x, z) => [(x - x0) / texel, (z - z0) / texel];
  let dirty = false, total = 0, initial = 0;
  const api = {
    mesh, data, tw, td, texel, maxSnow,
    // 初始积雪：fill(x,z) 返回 0–1 的厚度
    fill(fn, countable = () => true) {
      initial = 0;
      for (let j = 0; j < td; j++) for (let i = 0; i < tw; i++) {
        const x = x0 + (i + .5) * texel, z = z0 + (j + .5) * texel, v = clamp(fn(x, z));
        data[j * tw + i] = Math.round(v * 255);
        if (countable(x, z)) initial += data[j * tw + i];
      }
      api.countable = countable; total = initial; dirty = true;
    },
    depth(x, z) { const [i, j] = toTex(x, z); const k = Math.floor(j) * tw + Math.floor(i); return i < 0 || j < 0 || i >= tw || j >= td ? 0 : data[k] / 255 * maxSnow; },
    // 铲子：中心 (x,z)，朝向 (fx,fz)，宽 width、厚 len；清到 keep 厚度。返回铲掉的量（米³ 近似）
    plow(x, z, fx, fz, width, len, keep = 0) {
      const rx = -fz, rz = fx, half = width / 2, reach = Math.max(half, len) + texel;
      const [ci, cj] = toTex(x, z), ri = Math.ceil(reach / texel);
      let removed = 0;
      for (let j = Math.max(0, Math.floor(cj - ri)); j <= Math.min(td - 1, Math.ceil(cj + ri)); j++)
        for (let i = Math.max(0, Math.floor(ci - ri)); i <= Math.min(tw - 1, Math.ceil(ci + ri)); i++) {
          const px = x0 + (i + .5) * texel - x, pz = z0 + (j + .5) * texel - z;
          const along = px * fx + pz * fz, side = px * rx + pz * rz;
          if (Math.abs(along) > len / 2 || Math.abs(side) > half) continue;
          const k = j * tw + i, lim = Math.round(keep * 255);
          if (data[k] > lim) { const r = data[k] - lim; removed += r; data[k] = lim; if (api.countable(x + px, z + pz)) total -= r; }
        }
      if (removed) dirty = true;
      return removed / 255 * maxSnow * texel * texel;
    },
    // 把雪堆到某处（雪墙），高斯形状
    pile(x, z, amount, radius = .7) {
      const [ci, cj] = toTex(x, z), ri = Math.ceil(radius * 1.6 / texel);
      const per = amount / (Math.PI * radius * radius) / maxSnow * 255;
      for (let j = Math.max(0, Math.floor(cj - ri)); j <= Math.min(td - 1, Math.ceil(cj + ri)); j++)
        for (let i = Math.max(0, Math.floor(ci - ri)); i <= Math.min(tw - 1, Math.ceil(ci + ri)); i++) {
          const dx = (i - ci) * texel, dz = (j - cj) * texel, w = Math.exp(-(dx * dx + dz * dz) / (radius * radius));
          const k = j * tw + i, add = per * w;
          if (add < .5) continue;
          const v = Math.min(255, data[k] + add);
          if (api.countable(x + dx, z + dz)) total += v - data[k];
          data[k] = v;
        }
      dirty = true;
    },
    // 下雪：在可计数区域整体加一点
    snowfall(rate) {
      const add = rate * 255;
      if (add <= 0) return;
      for (let k = 0; k < data.length; k += 1) {
        if (!api.fallMask || !api.fallMask[k]) continue;
        const v = Math.min(255, data[k] + add); total += v - data[k]; data[k] = v;
      }
      dirty = true;
    },
    cleared() { return initial ? clamp(1 - total / initial) : 0; },
    update() { if (dirty) { tex.needsUpdate = true; dirty = false; } },
  };
  return api;
}

// —— 喷雪 / 飘雪粒子 ——
export function createParticles(scene, capacity = 900) {
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({color: 0xffffff, roughness: .6, emissive: 0x9fb8d8, emissiveIntensity: .35}), capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; scene.add(mesh);
  const parts = [], dummy = new T.Object3D(), color = new T.Color();
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  return {
    spray(x, y, z, vx, vy, vz, n, size = .12, spread = 1, c = 0xffffff, life = .9) {
      for (let i = 0; i < n && parts.length < capacity - 120; i++) parts.push({x, y, z, vx: vx + (Math.random() - .5) * 2 * spread, vy: vy * (.6 + Math.random() * .7), vz: vz + (Math.random() - .5) * 2 * spread, s: size * (.5 + Math.random()), life: 0, ttl: life * (.6 + Math.random() * .7), c});
    },
    update(dt, flakes, around) {
      let n = 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt;
        if (p.life > p.ttl) { parts.splice(i, 1); continue; }
        p.vy -= 13 * dt; p.vx *= .985; p.vz *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const s = p.s * (1 - .6 * p.life / p.ttl);
        dummy.position.set(p.x, p.y, p.z); dummy.scale.setScalar(s); dummy.rotation.set(p.life * 5, p.life * 3, 0); dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix); mesh.setColorAt(n++, color.setHex(p.c));
      }
      if (flakes) for (const f of flakes) {
        const y = ((f.y - performance.now() / 1000 * f.v) % 14 + 14) % 14;
        dummy.position.set(around.x + f.x + Math.sin(y + f.x) * .4, around.y + y - 2, around.z + f.z); dummy.scale.setScalar(f.s); dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix); mesh.setColorAt(n++, color.setHex(0xe8f4ff));
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
  };
}
export const makeFlakes = (n = 110) => Array.from({length: n}, () => ({x: (Math.random() - .5) * 34, z: (Math.random() - .5) * 34, y: Math.random() * 14, v: .9 + Math.random() * 1.2, s: .03 + Math.random() * .05}));

// —— 渲染器、夜景灯光 ——
export function createWorld(canvas, {bg = 0x0c1a36, fog = [22, 70]} = {}) {
  const gl = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  gl.setPixelRatio(Math.min(1.6, devicePixelRatio)); gl.outputColorSpace = T.SRGBColorSpace;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
  const scene = new T.Scene(); scene.background = new T.Color(bg); scene.fog = new T.Fog(bg, fog[0], fog[1]);
  scene.add(new T.HemisphereLight(0xa9c2ff, 0x2a3354, 1.25));
  const moon = new T.DirectionalLight(0xc4d4ff, 1.5); moon.position.set(-8, 18, -6); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, {left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70});
  moon.shadow.bias = -.0005; moon.shadow.normalBias = .03; scene.add(moon, moon.target);
  const camera = new T.PerspectiveCamera(50, 1, .3, 200);
  let width = 1, height = 1;
  new ResizeObserver(([e]) => { width = e.contentRect.width; height = e.contentRect.height; if (width > 0 && height > 0) { gl.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); } }).observe(canvas);
  return {gl, scene, camera, moon, get aspect() { return width / Math.max(1, height); }, render() { gl.render(scene, camera); }};
}

// —— 按住键：屏幕任意处按住 / 空格 ——
export function holdInput(stage, onFirst) {
  let pointer = null, space = false;
  stage.addEventListener('pointerdown', e => { if (e.target.closest('button,.panel')) return; pointer = e.pointerId; stage.setPointerCapture?.(e.pointerId); onFirst?.(); });
  const up = e => { if (e.pointerId === pointer) pointer = null; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (!space) onFirst?.(); space = true; } });
  addEventListener('keyup', e => { if (e.code === 'Space') space = false; });
  addEventListener('blur', () => { pointer = null; space = false; });
  return {get held() { return pointer !== null || space; }};
}
