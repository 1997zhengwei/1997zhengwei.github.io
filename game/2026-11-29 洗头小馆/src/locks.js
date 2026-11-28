// locks.js —— Q 版头发：每根引导发 = 一缕扁扁的卡通发束（GPU 上按引导发位置贴图展开成管子），
// 卡通三阶光照 + 头顶"天使环"高光 + 深色描边；卷发/爆炸头用一团团"云朵"小球。
import * as THREE from 'three';
import { SEGS, COLORS } from './hair.js';
import { toon, outlineMaterial } from './toon.js';

const RAD = 7;    // 发束横截面的点数

const VERT = `
  uniform highp sampler2D uG; uniform float uSegs; uniform float uW; uniform float uWaveA; uniform float uWaveF; uniform float uOutline; uniform float uFlat;
  in float aG; in float aK; in float aA; in vec4 aR;
  out vec3 vN; out vec3 vV; out float vT; out vec3 vD; out vec2 vRnd; out vec3 vWorld;
  vec3 P(float k) { return texelFetch(uG, ivec2(int(k), int(aG)), 0).xyz; }
  void main() {
    float kmax = (uSegs - 1.0) * aR.z;
    float k = min(aK, kmax);
    float k0 = floor(k), k1 = min(k0 + 1.0, uSegs - 1.0), f = k - k0;
    vec3 p = mix(P(k0), P(k1), f);
    vec3 t = normalize(P(min(k0 + 1.0, uSegs - 1.0)) - P(max(k0 - (k0 >= uSegs - 1.0 ? 1.0 : 0.0), 0.0)) + 1e-5);
    vec4 D = texelFetch(uG, ivec2(int(uSegs), int(aG)), 0);   // 油 / 湿 / 洗发水
    float tt = k / (uSegs - 1.0);
    vec3 up = normalize(p - vec3(0.0, 0.0, -1.5));
    vec3 side = normalize(cross(t, up) + 1e-5), bin = normalize(cross(side, t));
    // 发束宽度：发根宽、发梢尖；湿了并拢变细
    float w = uW * aR.x * (0.8 + 0.2 * smoothstep(0.0, 0.12, tt)) * mix(1.0, pow(max(1.0 - tt, 0.0), 0.55), smoothstep(0.35, 1.0, tt)) * (1.0 - D.y * 0.35);
    // 波浪 + 脏头发的乱翘
    float ph = aR.y * 6.2832;
    p += side * sin(tt * uWaveF + aR.y * 1.1) * uWaveA * smoothstep(0.05, 0.35, tt) * (1.0 - D.y * 0.5);
    p += (side * sin(tt * 11.0 + ph * 3.0) * 0.45 + bin * cos(tt * 7.0 + ph * 2.0) * 0.3) * D.x * tt;
    float ca = cos(aA), sa = sin(aA);
    vec3 nrm = normalize(side * ca + bin * sa * (1.0 / uFlat));
    p += side * ca * w + bin * sa * w * uFlat;
    p += nrm * uOutline * (0.4 + 0.6 * smoothstep(0.0, 0.2, 1.0 - tt));
    vN = normalize(normalMatrix * nrm); vT = tt; vD = D.xyz; vRnd = aR.yw; vWorld = p;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  layout(location = 0) out highp vec4 pc_fragColor;
  #define gl_FragColor pc_fragColor
  uniform vec3 uBase; uniform vec3 uTip; uniform vec3 uLine; uniform float uGray; uniform float uShine; uniform float uSweep; uniform vec3 uLight; uniform float uIsLine;
  in vec3 vN; in vec3 vV; in float vT; in vec3 vD; in vec2 vRnd; in vec3 vWorld;
  void main() {
    float grease = vD.x, wet = vD.y, soap = vD.z;
    if (uIsLine > 0.5) {
      vec3 lc = mix(uLine, vec3(0.2, 0.19, 0.2), uGray * 0.8) * mix(1.0, 0.7, wet);
      gl_FragColor = vec4(lc, 1.0);
      #include <colorspace_fragment>
      return;
    }
    vec3 N = normalize(vN), V = normalize(vV);
    if (dot(N, V) < 0.0) N = -N;
    vec3 L = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
    float ndl = dot(N, L) * 0.5 + 0.5;
    float tone = ndl > 0.56 ? 1.0 : ndl > 0.32 ? 0.84 : 0.68;
    vec3 base = mix(uBase, uTip, clamp(vT * 0.85 + vRnd.x * 0.18, 0.0, 1.0));
    // 白发：整头均匀地往银灰过渡（花白），每缕只差一点点，不做黑白斑块
    base = mix(base, vec3(0.56, 0.56, 0.58) * (0.9 + 0.2 * vRnd.y), clamp(uGray * (0.85 + 0.3 * vRnd.y), 0.0, 0.95));
    // 油头：发闷发灰；湿发：深一点；洗发水：泛白
    base = mix(base, vec3(dot(base, vec3(0.333))) * 0.82, grease * 0.4) * mix(1.0, 0.8, grease);
    base *= mix(1.0, 0.62, wet);
    base = mix(base, vec3(0.97, 0.97, 1.0), clamp(soap, 0.0, 1.0) * 0.55);
    vec3 col = base * tone * (1.0 + uShine * 0.08);
    // 天使环：头顶一圈亮亮的高光
    vec3 H = normalize(L + V);
    // 天使环：只在发根下面一窄条、朝光的地方，用发色提亮（不是灰白块）；油头几乎没有，洗干净才亮
    // 用"头"的球面法线算：所有发束连成一道弧，而不是每缕各亮一块
    vec3 sn = normalize(vWorld - vec3(0.0, -0.5, -1.0));
    vec3 Vw = normalize(cameraPosition - vWorld);
    float c = dot(sn, normalize(Vw + uLight * 0.35));
    // 只留朝光那一侧的一段弧（约 120°），像动画里的天使环
    vec3 sp = sn - Vw * dot(sn, Vw), lp = uLight - Vw * dot(uLight, Vw);
    float arc = smoothstep(0.35, 0.7, dot(normalize(sp + 1e-5), normalize(lp + 1e-5)));
    float ring = smoothstep(0.8, 0.83, c) * (1.0 - smoothstep(0.88, 0.91, c)) * arc * step(0.45, tone);
    vec3 ringCol = min(base * 1.9 + vec3(0.22, 0.2, 0.18), vec3(1.0));
    col = mix(col, ringCol, ring * clamp(0.85 * (1.0 - grease) + 0.25 * wet + 0.3 * uShine, 0.0, 0.95));
    // 边缘光
    col += base * smoothstep(0.55, 0.85, 1.0 - max(dot(N, V), 0.0)) * 0.22;
    // 洗好后的一道扫光
    col += vec3(1.0, 0.95, 0.85) * exp(-pow((vWorld.y - uSweep) / 1.6, 2.0)) * 0.5;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function buildLocks(hair, color, gray) {
  const S = hair.S, G = hair.G;
  const tex = new THREE.DataTexture(new Float32Array((SEGS + 1) * G * 4), SEGS + 1, G, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  hair.tex = tex;
  const C = COLORS[color] || COLORS.brown;
  const group = new THREE.Group();
  hair.mesh = group;
  const rng = (s => () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; })(77 + G);

  if (S.puff) {
    // 卷发 / 爆炸头：每根引导发上放几团"云朵"
    const per = 3, n = G * per;
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = toon(0xffffff);
    const inst = new THREE.InstancedMesh(geo, mat, n);
    const line = new THREE.InstancedMesh(geo, outlineMaterial(new THREE.Color(C.base).multiplyScalar(0.4), 0.09), n);
    inst.castShadow = true;
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) { col.set(C.base).lerp(new THREE.Color(C.tip), 0.3 + rng() * 0.5); col.lerp(new THREE.Color(0xc2c2c8), Math.min(0.95, gray * (0.85 + rng() * 0.3))); inst.setColorAt(i, col); }
    group.add(line, inst);
    hair.puffs = { inst, line, per, mat, sizes: Array.from({ length: n }, () => S.puff * (0.7 + rng() * 0.5)), base: new THREE.Color(C.base).lerp(new THREE.Color(C.tip), 0.45) };
    hair.uniforms = { uShine: { value: 0 }, uSweep: { value: 99 } };
    hair.strandCount = n;
    return;
  }

  // 发束几何：每根引导发一条管子（SEGS 圈 × RAD 点）
  const vpl = SEGS * RAD;
  const aG = new Float32Array(G * vpl), aK = new Float32Array(G * vpl), aA = new Float32Array(G * vpl), aR = new Float32Array(G * vpl * 4);
  const idx = [];
  for (let g = 0; g < G; g++) {
    const wf = 0.75 + rng() * 0.5, ph = rng(), lf = hair.seg[g] < 0.02 ? 0 : 0.82 + rng() * 0.18, gr = rng();
    for (let k = 0; k < SEGS; k++) for (let r = 0; r < RAD; r++) {
      const v = g * vpl + k * RAD + r;
      aG[v] = g; aK[v] = k; aA[v] = (r / RAD) * Math.PI * 2;
      aR[v * 4] = wf; aR[v * 4 + 1] = ph; aR[v * 4 + 2] = lf; aR[v * 4 + 3] = gr;
    }
    if (lf === 0) continue;   // 秃的地方不画
    for (let k = 0; k < SEGS - 1; k++) for (let r = 0; r < RAD; r++) {
      const a = g * vpl + k * RAD + r, b = g * vpl + k * RAD + (r + 1) % RAD, c = a + RAD, d = b + RAD;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(G * vpl * 3), 3));
  geo.setAttribute('aG', new THREE.BufferAttribute(aG, 1));
  geo.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
  geo.setAttribute('aA', new THREE.BufferAttribute(aA, 1));
  geo.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
  geo.setIndex(idx.length > 65535 * 3 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint32BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -4, 0), 30);
  const lineCol = new THREE.Color(C.base).multiplyScalar(0.42);
  const common = {
    uG: { value: tex }, uSegs: { value: SEGS }, uW: { value: (S.lockW || 1) * 1.45 }, uWaveA: { value: S.waveA || 0 }, uWaveF: { value: S.waveF || 1 }, uFlat: { value: S.flat || 0.38 },
    uBase: { value: new THREE.Color(C.base) }, uTip: { value: new THREE.Color(C.tip) }, uLine: { value: lineCol }, uGray: { value: gray },
    uShine: { value: 0 }, uSweep: { value: 99 }, uLight: { value: new THREE.Vector3(-0.3, -0.5, 1).normalize() },
  };
  const mk = (outline, isLine) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { ...common, uOutline: { value: outline }, uIsLine: { value: isLine } },
    side: isLine ? THREE.BackSide : THREE.DoubleSide,
  });
  const body = new THREE.Mesh(geo, mk(0, 0));
  const line = new THREE.Mesh(geo, mk(0.09, 1));
  body.frustumCulled = line.frustumCulled = false;
  line.renderOrder = -1;
  group.add(line, body);
  // 两个材质共享同一组 uniform 值（uShine/uSweep 改一处两处都变）
  hair.uniforms = common;
  hair.strandCount = G;
}

// 卷发小球跟着引导发走
export function updatePuffs(hair) {
  const P = hair.puffs; if (!P) return;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let wetS = 0, grS = 0, soapS = 0;
  const ks = [3, 6, 9];
  for (let g = 0; g < hair.G; g++) {
    const bare = hair.seg[g] < 0.02;
    const wet = hair.wet[g];
    for (let j = 0; j < P.per; j++) {
      const i = (g * SEGS + ks[j]) * 3;
      p.set(hair.pos[i], hair.pos[i + 1], hair.pos[i + 2]);
      const r = bare ? 0 : P.sizes[g * P.per + j] * (1 - wet * 0.35);
      s.set(r, r, r);
      m.compose(p, q, s);
      P.inst.setMatrixAt(g * P.per + j, m);
      P.line.setMatrixAt(g * P.per + j, m);
    }
    wetS += wet; grS += hair.grease[g]; soapS += hair.soap[g];
  }
  P.inst.instanceMatrix.needsUpdate = true; P.line.instanceMatrix.needsUpdate = true;
  const n = Math.max(1, hair.G);
  // 颜色在每个小球上；整体再按 油 / 湿 / 洗发水 调亮暗
  const f = (1 - (grS / n) * 0.25) * (1 - (wetS / n) * 0.38) * (1 + hair.uniforms.uShine.value * 0.12);
  P.mat.color.setScalar(f).lerp(new THREE.Color(1.3, 1.3, 1.35), Math.min(1, soapS / n) * 0.45);
}
