// 粒子：金星、飞散的胡子毛、彩纸、烟、雪；再加一层静态灯光光晕（串灯、蜡烛、炉火）
import { T, canvasTex, geo } from './kit.mjs';

const VERT = `
attribute float size; attribute float alpha; attribute float spin; attribute vec3 tint;
varying float vA; varying vec3 vC; varying float vS;
uniform float uScale;
void main(){ vA = alpha; vC = tint; vS = spin; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const FRAG = `
uniform sampler2D map; varying float vA; varying vec3 vC; varying float vS;
void main(){ vec2 p = gl_PointCoord - .5; float c = cos(vS), s = sin(vS); p = mat2(c,-s,s,c) * p + .5;
  vec4 t = texture2D(map, p); gl_FragColor = vec4(vC * t.rgb, t.a * vA); if (gl_FragColor.a < .004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const tex = {
  dot: () => geo('fxDot', () => canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, { srgb: false })),
  star: () => geo('fxStar', () => canvasTex(64, 64, (g, w) => { g.translate(w / 2, w / 2); const r = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.2, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, s = i % 2 ? 5 : 32; g.lineTo(Math.cos(a) * s, Math.sin(a) * s); } g.fill(); }, { srgb: false })),
  fluff: () => geo('fxFluff', () => canvasTex(64, 64, (g, w) => { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = Math.random() * 14; const x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, r = 6 + Math.random() * 9; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); } g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2 + (Math.random() - .5) * 20, w / 2 + (Math.random() - .5) * 20, 5 + Math.random() * 6, 0, 4); g.stroke(); } }, { srgb: false })),
  paper: () => geo('fxPaper', () => canvasTex(32, 32, (g, w) => { g.fillStyle = '#fff'; g.fillRect(8, 4, 16, 24); }, { srgb: false })),
};

function system(scene, max, map, blending) {
  const pos = new Float32Array(max * 3), size = new Float32Array(max), alpha = new Float32Array(max), spin = new Float32Array(max), tint = new Float32Array(max * 3);
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  geom.setAttribute('size', new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage));
  geom.setAttribute('alpha', new T.BufferAttribute(alpha, 1).setUsage(T.DynamicDrawUsage));
  geom.setAttribute('spin', new T.BufferAttribute(spin, 1).setUsage(T.DynamicDrawUsage));
  geom.setAttribute('tint', new T.BufferAttribute(tint, 3).setUsage(T.DynamicDrawUsage));
  const material = new T.ShaderMaterial({ uniforms: { map: { value: map }, uScale: { value: 600 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending });
  const pts = new T.Points(geom, material); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const P = [];
  return { pts, material, P, max, pos, size, alpha, spin, tint, geom };
}

export function createFx(scene) {
  const add = system(scene, 900, tex.star(), T.AdditiveBlending);       // 金星、光
  const soft = system(scene, 900, tex.fluff(), T.NormalBlending);        // 胡子毛、烟
  const paper = system(scene, 500, tex.paper(), T.NormalBlending);       // 彩纸
  const glowS = system(scene, 400, tex.dot(), T.AdditiveBlending);       // 静态光晕
  glowS.pts.renderOrder = 4;
  const systems = [add, soft, paper];
  let glows = [], t = 0;
  const col = new T.Color();

  function spawn(sys, o) { if (sys.P.length >= sys.max) sys.P.shift(); sys.P.push(o); }
  const R = (a, b) => a + Math.random() * (b - a);

  function emit(type, p, n = 1, opts = {}) {
    for (let i = 0; i < n; i++) {
      if (type === 'sparkle') { const a = R(0, 6.28), v = R(.8, 2.6) * (opts.power || 1); spawn(add, { x: p.x, y: p.y + R(0, .2), z: p.z, vx: Math.cos(a) * v, vy: R(1.5, 4) * (opts.power || 1), vz: Math.sin(a) * v, g: -6, drag: 1.5, life: R(.5, 1.1), size: R(.12, .26) * (opts.scale || 1), c: opts.color || ['#ffe27a', '#fff6c8', '#ffb84a'][i % 3], spin: R(0, 6), vs: R(-4, 4) }); }
      else if (type === 'twinkle') { spawn(add, { x: p.x + R(-.25, .25), y: p.y + R(0, .4), z: p.z + R(-.25, .25), vx: 0, vy: R(.2, .6), vz: 0, g: 0, drag: 0, life: R(.4, .8), size: R(.08, .16), c: opts.color || '#fff2b0', spin: 0, vs: 2 }); }
      else if (type === 'fluff') { const a = R(0, 6.28), v = R(.5, 2.2); spawn(soft, { x: p.x, y: p.y + R(.05, .25), z: p.z, vx: Math.cos(a) * v, vy: R(1.2, 3.2), vz: Math.sin(a) * v, g: -2.6, drag: 2.2, life: R(.9, 1.8), size: R(.18, .36), c: '#fffaf2', spin: R(0, 6), vs: R(-3, 3), fade: .5 }); }
      else if (type === 'smoke') { spawn(soft, { x: p.x + R(-.03, .03), y: p.y, z: p.z + R(-.03, .03), vx: R(-.1, .1), vy: R(.5, .8), vz: R(-.1, .1), g: 0, drag: .6, life: R(.8, 1.3), size: R(.12, .2), grow: .35, c: opts.color || '#e8e4de', spin: R(0, 6), vs: R(-1, 1), fade: .55 }); }
      else if (type === 'confetti') { const a = R(0, 6.28), v = R(1, 3.5) * (opts.power || 1); spawn(paper, { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v, vy: R(3, 6) * (opts.power || 1), vz: Math.sin(a) * v, g: -5, drag: 2.4, life: R(1.4, 2.4), size: R(.1, .17), c: ['#ff5a5a', '#ffd25a', '#5ad1ff', '#7dff9a', '#ff9af0', '#ffffff'][i % 6], spin: R(0, 6), vs: R(-10, 10) }); }
      else if (type === 'ring') { for (let k = 0; k < 18; k++) { const a = k / 18 * 6.28; spawn(add, { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * 2.2, vy: .4, vz: Math.sin(a) * 2.2, g: 0, drag: 4, life: .45, size: .14, c: opts.color || '#fff0a0', spin: 0, vs: 0 }); } }
      else if (type === 'snow') { spawn(soft, { x: p.x + R(-.6, .6), y: p.y + R(0, .3), z: p.z + R(-.3, .3), vx: R(-.6, .6), vy: R(2, 4), vz: R(-.2, 1.6), g: -2, drag: 1.6, life: R(1, 1.8), size: R(.07, .14), c: '#ffffff', spin: 0, vs: 0, fade: .5 }); }
    }
  }

  function setGlows(list) {
    glows = list.filter(g => g.size > 0);
    glowS.P.length = 0;
    for (const g of glows) glowS.P.push({ ...g, base: g.size });
  }

  function step(sys, dt) {
    let n = 0;
    for (let i = sys.P.length - 1; i >= 0; i--) { const p = sys.P[i]; p.life -= dt; if (p.life <= 0) sys.P.splice(i, 1); }
    for (const p of sys.P) {
      p.vx -= p.vx * p.drag * dt; p.vz -= p.vz * p.drag * dt; p.vy += p.g * dt - p.vy * p.drag * dt * .3;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02 && p.g < 0) { p.y = .02; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
      p.spin += p.vs * dt; if (p.grow) p.size += p.grow * dt;
      sys.pos[n * 3] = p.x; sys.pos[n * 3 + 1] = p.y; sys.pos[n * 3 + 2] = p.z;
      sys.size[n] = p.size; sys.alpha[n] = Math.min(1, p.life / (p.fade || .3)); sys.spin[n] = p.spin;
      col.set(p.c); sys.tint[n * 3] = col.r; sys.tint[n * 3 + 1] = col.g; sys.tint[n * 3 + 2] = col.b; n++;
    }
    sys.geom.setDrawRange(0, n);
    for (const k of ['position', 'size', 'alpha', 'spin', 'tint']) sys.geom.attributes[k].needsUpdate = true;
  }

  let steamT = 0;
  function update(dt) {
    t += dt;
    for (const s of systems) step(s, dt);
    // 光晕
    let n = 0;
    for (const g of glowS.P) {
      let k = 1;
      if (g.twinkle !== undefined) k = .55 + .45 * Math.max(0, Math.sin(t * 2.2 + g.twinkle));
      if (g.flicker) k = .8 + .2 * Math.sin(t * 13 + g.x * 7) * Math.sin(t * 7.7 + g.z);
      if (g.steam) { steamT -= dt; if (steamT < 0) { steamT = .25; emit('smoke', g, 1, { color: '#ffffff' }); } continue; }
      glowS.pos[n * 3] = g.x; glowS.pos[n * 3 + 1] = g.y; glowS.pos[n * 3 + 2] = g.z;
      glowS.size[n] = g.base * (g.mult ?? 1); glowS.alpha[n] = .55 * k * (g.mult ?? 1); glowS.spin[n] = 0;
      col.set(g.color); glowS.tint[n * 3] = col.r; glowS.tint[n * 3 + 1] = col.g; glowS.tint[n * 3 + 2] = col.b; n++;
    }
    glowS.geom.setDrawRange(0, n);
    for (const k of ['position', 'size', 'alpha', 'spin', 'tint']) glowS.geom.attributes[k].needsUpdate = true;
  }
  function setScale(s) { for (const sys of [...systems, glowS]) sys.material.uniforms.uScale.value = s; }
  function clear() { for (const s of systems) s.P.length = 0; }
  return { emit, update, setGlows, setScale, clear, get glowList() { return glowS.P; } };
}
