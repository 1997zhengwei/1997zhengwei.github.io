// foam.js —— 泡沫：上千个小气泡（InstancedMesh）堆成一团团；洗发水"珠光凝胶"；花洒水滴与溅起的小水花
import * as THREE from 'three';
import { bowlZ, BOWL } from './hair.js';

const V3 = THREE.Vector3;
const MAX = 7000;

export class Foam {
  constructor(scene) {
    // 泡泡贴片：半透明白圆 + 一圈亮边 + 小高光，几百上千个叠在一起就是绵密的泡沫
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const body = g.createRadialGradient(30, 30, 2, 32, 32, 31);
    body.addColorStop(0, 'rgba(255,255,255,0.55)'); body.addColorStop(0.7, 'rgba(250,252,255,0.75)'); body.addColorStop(0.9, 'rgba(255,255,255,0.98)'); body.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = body; g.beginPath(); g.arc(32, 32, 31, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(200,215,230,0.55)'; g.lineWidth = 2; g.beginPath(); g.arc(33, 34, 26, 0.3, 2.2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,1)'; g.beginPath(); g.ellipse(23, 21, 6, 4, -0.6, 0, 6.3); g.fill();
    const tex = new THREE.CanvasTexture(c);
    this.pos = new Float32Array(MAX * 3); this.size = new Float32Array(MAX); this.shade = new Float32Array(MAX);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aShade', new THREE.BufferAttribute(this.shade, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: tex }, uScale: { value: 600 } },
      vertexShader: `attribute float aSize; attribute float aShade; varying float vShade; uniform float uScale;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; vShade = aShade; }`,
      fragmentShader: `uniform sampler2D uTex; varying float vShade;
        void main() { vec4 t = texture2D(uTex, gl_PointCoord); if (t.a < 0.02) discard; gl_FragColor = vec4(t.rgb * vShade, t.a); }`,
      transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.Points(geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
    geo.setDrawRange(0, 0);
    scene.add(this.mesh);
    this.b = [];            // { p, n, r, r0, grow, wash, v }
  }
  setScale(renderer, camera) { this.mat.uniforms.uScale.value = renderer.getSize(new THREE.Vector2()).y * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 2; }
  get count() { return this.b.length; }
  // 在 p 附近（表面法线 n）长泡沫；越揉越堆高
  add(p, n, n0 = 6, spread = 1.1) {
    const t1 = new V3(1, 0, 0).cross(n); if (t1.lengthSq() < 0.01) t1.set(0, 1, 0).cross(n); t1.normalize();
    const t2 = new V3().crossVectors(n, t1);
    for (let i = 0; i < n0 && this.b.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * spread;
      const q = p.clone().addScaledVector(t1, Math.cos(a) * d).addScaledVector(t2, Math.sin(a) * d);
      // 堆高：附近已有的泡越多，新泡越往外长
      let near = 0;
      for (let j = this.b.length - 1, k = 0; j >= 0 && k < 1200; j--, k++) if (this.b[j].p.distanceToSquared(q) < 0.5) near++;
      const r = 0.12 + Math.pow(Math.random(), 2.2) * 0.42;
      const h = 0.1 + Math.min(near, 60) * 0.022 + Math.random() * 0.18;
      this.b.push({ p: q.addScaledVector(n, h), n: n.clone(), r: 0, r0: r, grow: 0, wash: 0, v: new V3(), ph: Math.random() * 6.28 });
    }
  }
  // 冲水：范围内的泡被冲走，顺着往盆底滑；返回被冲到的个数
  rinse(p, rad, dt) {
    let hit = 0;
    for (const b of this.b) {
      if (b.wash) continue;
      if (b.p.distanceToSquared(p) < rad * rad) { b.wash = 1; b.v.set((Math.random() - 0.5) * 2, -3 - Math.random() * 3, -2 - Math.random() * 2); hit++; }
    }
    return hit;
  }
  // 手指压过：泡泡被挤得晃一晃；返回附近泡数（用来出"咕叽"声）
  squish(p, rad) {
    let n = 0;
    for (const b of this.b) if (!b.wash && b.p.distanceToSquared(p) < rad * rad) { b.grow = Math.max(b.grow, 0.6); n++; }
    return n;
  }
  near(p, rad) { let n = 0; for (const b of this.b) if (!b.wash && b.p.distanceToSquared(p) < rad * rad) n++; return n; }
  clear() { this.b.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
  step(dt, t) {
    let popped = 0;
    for (let i = this.b.length - 1; i >= 0; i--) {
      const b = this.b[i];
      if (b.r < b.r0 && !b.wash) b.r = Math.min(b.r0, b.r + dt * 1.6);
      b.grow *= Math.exp(-dt * 6);
      if (b.wash) {
        b.v.z -= dt * 6;
        b.p.addScaledVector(b.v, dt);
        const bz = bowlZ(b.p.x, b.p.y) + 0.1;
        if (b.p.z < bz) { b.p.z = bz; b.v.multiplyScalar(0.6); b.v.y -= dt * 4; }
        b.r -= dt * 0.18;
        if (b.r <= 0.02) { this.b.splice(i, 1); popped++; continue; }
      } else if (Math.random() < dt * 0.004) {
        // 泡沫自己慢慢破一些（细碎的噼啪声来源）
        this.b.splice(i, 1); popped++; continue;
      }
    }
    const n = this.b.length;
    for (let i = 0; i < n; i++) {
      const b = this.b[i];
      const wob = 1 + Math.sin(t * 9 + b.ph) * 0.08 * b.grow;
      this.pos[i * 3] = b.p.x; this.pos[i * 3 + 1] = b.p.y; this.pos[i * 3 + 2] = b.p.z;
      this.size[i] = b.r * 2 * wob * (1 - b.grow * 0.15);
      this.shade[i] = 0.86 + (b.ph % 1) * 0.14 - b.wash * 0.08;
    }
    const geo = this.mesh.geometry;
    geo.setDrawRange(0, n);
    geo.attributes.position.needsUpdate = true; geo.attributes.aSize.needsUpdate = true; geo.attributes.aShade.needsUpdate = true;
    return popped;
  }
}

// 洗发水：珠光凝胶一坨坨
export class Shampoo {
  constructor(scene) {
    this.scene = scene;
    this.mat = new THREE.MeshPhysicalMaterial({ color: 0xd9f0e8, roughness: 0.08, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, sheen: 1, sheenColor: new THREE.Color(0xffe6f6), transparent: true, opacity: 0.92, envMapIntensity: 1.6 });
    this.geo = new THREE.SphereGeometry(1, 28, 18);
    this.blobs = [];   // { mesh, p, amt, fall }
  }
  drop(from, to, n) {
    const m = new THREE.Mesh(this.geo, this.mat);
    m.position.copy(from); m.scale.setScalar(0.5); m.castShadow = true;
    this.scene.add(m);
    this.blobs.push({ mesh: m, p: to.clone(), n: n.clone(), from: from.clone(), amt: 1, fall: 0 });
  }
  // 揉：附近的洗发水被用掉，返回用掉的量
  use(p, rad, k) {
    let used = 0;
    for (const b of this.blobs) {
      if (b.fall < 1) continue;
      const d = b.p.distanceTo(p);
      if (d < rad) { const u = Math.min(b.amt, k * (1 - d / rad)); b.amt -= u; used += u; }
    }
    return used;
  }
  nearAmt(p, rad) { let a = 0; for (const b of this.blobs) if (b.fall >= 1 && b.p.distanceTo(p) < rad) a += b.amt; return a; }
  rinse(p, rad, dt) { for (const b of this.blobs) if (b.p.distanceTo(p) < rad) b.amt -= dt * 0.8; }
  clear() { for (const b of this.blobs) b.mesh.removeFromParent(); this.blobs.length = 0; }
  step(dt, onLand) {
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i];
      if (b.fall < 1) {
        b.fall = Math.min(1, b.fall + dt * 3.2);
        const k = b.fall * b.fall;
        b.mesh.position.lerpVectors(b.from, b.p, k);
        b.mesh.scale.set(0.5, 0.5 + 0.4 * (1 - k), 0.5);
        if (b.fall >= 1) onLand && onLand(b);
        continue;
      }
      const s = Math.max(0, b.amt);
      b.mesh.position.copy(b.p).addScaledVector(b.n, 0.25 * s);
      b.mesh.scale.set(1.05 * s + 0.05, 0.95 * s + 0.05, 0.42 * s + 0.03);
      b.mesh.quaternion.setFromUnitVectors(new V3(0, 0, 1), b.n);
      if (b.amt <= 0.02) { b.mesh.removeFromParent(); this.blobs.splice(i, 1); }
    }
  }
}

// 花洒水滴 + 溅起的小水花（Points）
export class Water {
  constructor(scene) {
    const N = this.N = 900;
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 3);
    this.d = Array.from({ length: N }, () => ({ life: 0, p: new V3(), v: new V3(), splash: false }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(220,240,255,0.6)'); gr.addColorStop(1, 'rgba(220,240,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pts.frustumCulled = false;
    scene.add(this.pts);
    this.head = 0;
    this.basinLevel = 0;
  }
  spray(from, dir, n, surf) {
    for (let i = 0; i < n; i++) {
      const d = this.d[this.head = (this.head + 1) % this.N];
      d.life = 1; d.splash = false;
      d.p.copy(from).add(new V3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, 0));
      d.v.copy(dir).multiplyScalar(30 + Math.random() * 8).add(new V3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0));
      d.surf = surf;
    }
  }
  step(dt, surfaceZ) {
    let hits = 0;
    for (let i = 0; i < this.N; i++) {
      const d = this.d[i];
      if (d.life > 0) {
        d.life -= dt * (d.splash ? 3 : 0.9);
        d.v.z -= dt * (d.splash ? 30 : 10);
        d.p.addScaledVector(d.v, dt);
        if (!d.splash && d.p.z < surfaceZ(d.p.x, d.p.y)) {
          d.splash = true; d.life = 0.35; hits++;
          d.v.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6 - 2, 3 + Math.random() * 4);
        }
        const a = Math.max(0, Math.min(1, d.life)) * (d.splash ? 0.9 : 1.0);
        this.pos[i * 3] = d.p.x; this.pos[i * 3 + 1] = d.p.y; this.pos[i * 3 + 2] = d.p.z;
        this.col[i * 3] = 0.75 * a; this.col[i * 3 + 1] = 0.88 * a; this.col[i * 3 + 2] = a;
      } else { this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; }
    }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
    return hits;
  }
}
export { BOWL };
