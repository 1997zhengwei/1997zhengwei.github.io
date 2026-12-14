// SkyLeague — three.js view. Loopit look: NeutralToneMapping 1.09, procedural sky + IBL,
// warm key + sky fill + cool rim, soft shadows, toy materials with ink outlines.
// World: X = x, Y = h, Z = -s (the course runs into the screen).
import * as T from 'three';
import { merge, toyMaterial, outlineMaterial, installSoftShadows } from './kit.mjs';
import { makeCast, gemGeo, gemMat, inkMat, MAXSTACK } from './chars.mjs';
import { MAPS, MAP, W, D, L, H, TOP, TOPD, floorS, floorEnd, lanesFor } from './maps.mjs';
import { COLORS, clamp } from './rules.mjs';
import { buildDecor } from './decor.mjs';
import { raceCam, lineupCam, podiumCam } from './camera.mjs';

const TAU = Math.PI * 2;
const CH = 1.22; // character scale
const SUN = new T.Vector3(-0.5, 0.8, 0.35).normalize();
const NOISE = `
float slHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float slNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(slHash(i), slHash(i + vec2(1.0, 0.0)), f.x), mix(slHash(i + vec2(0.0, 1.0)), slHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float slFbm(vec2 q, float fw){ return (slNoise(q * 0.35) - 0.5) * 0.5 + (slNoise(q * 1.7) - 0.5) * 0.3 * (1.0 - smoothstep(0.2, 0.6, fw)) + (slNoise(q * 6.0) - 0.5) * 0.2 * (1.0 - smoothstep(0.04, 0.15, fw)); }
`;
// one surface shader for every floor of every map: PAT picks the pattern, uA/uB/uC/uBand/uSide the colours
const SURF = `
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uBand; uniform vec3 uSide;
vec3 slWindows(vec2 uv, vec3 wall, vec3 glass){
  vec2 g = uv / vec2(2.4, 2.8), id = floor(g), f = fract(g);
  vec2 d = abs(f - vec2(0.5, 0.55));
  float win = step(d.x, 0.28) * step(d.y, 0.3);
  float frame = step(d.x, 0.34) * step(d.y, 0.36) - win;
  float sill = step(d.x, 0.38) * step(abs(f.y - 0.17), 0.04);
  float lit = step(0.72, slHash(id));
  vec3 gl = mix(glass, vec3(1.0, 0.86, 0.5), lit * 0.8) * (0.85 + 0.35 * smoothstep(0.2, 0.9, f.y));
  vec3 c = wall;
  c = mix(c, vec3(0.97, 0.95, 0.9), max(frame, sill));
  c = mix(c, gl, win);
  float curtain = win * step(0.5, slHash(id + 7.0)) * step(f.x, 0.36);
  c = mix(c, vec3(0.95, 0.55, 0.45), curtain * 0.8);
  return c;
}
vec3 slSurf(vec3 p, vec3 n){
  vec2 q = p.xz; float fw = length(fwidth(q));
  float nz = slFbm(q, fw);
  vec3 c;
  if (n.y > 0.5) {
#if PAT == 0
    vec2 g = q / 2.0, id = floor(g), f = fract(g);
    float j = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float joint = 1.0 - smoothstep(0.012, 0.03 + fw * 0.4, j);
    c = mix(uA, uB, step(0.5, fract((id.x + id.y) * 0.5)));
    c *= 0.94 + slHash(id) * 0.1;
    c *= 1.0 + nz * 0.35;
    c = mix(c, uC, joint * 0.8);
#elif PAT == 1
    c = uA;
    float b = slNoise(q * 0.5 + 3.0) * 0.6 + slNoise(q * 1.3) * 0.4;
    c = mix(c, uB, smoothstep(0.42, 0.72, b));
    c = mix(c, uC, smoothstep(0.75, 0.9, slNoise(q * 0.9 + 7.0)) * 0.6);
    c *= 1.0 + nz * 0.15;
#elif PAT == 2
    float u = (q.x + 11.0) / 22.0 * 7.0;
    float k = floor(clamp(u, 0.0, 6.99));
#if RAIN == 1
    vec3 rb[7];
    rb[0] = vec3(1.0, 0.62, 0.66); rb[1] = vec3(1.0, 0.78, 0.55); rb[2] = vec3(1.0, 0.93, 0.58); rb[3] = vec3(0.66, 0.92, 0.63);
    rb[4] = vec3(0.58, 0.85, 1.0); rb[5] = vec3(0.67, 0.7, 1.0); rb[6] = vec3(0.86, 0.66, 1.0);
    c = rb[int(k)];
#else
    c = mod(k, 2.0) < 0.5 ? uA : uB;
#endif
    float e = abs(fract(u) - 0.5);
    c = mix(c * 1.06, c * 0.9, smoothstep(0.4, 0.5, e));
    c = mix(c, uC, smoothstep(0.47, 0.5, e) * 0.6);
    c *= 1.0 + nz * 0.18;
#elif PAT == 3
    float plank = q.x / 0.9;
    float pid = floor(plank);
    float seamX = abs(fract(plank) - 0.5);
    float endS = fract(q.y / 3.6 + slHash(vec2(pid, 1.0)));
    c = mix(uA, uB, slHash(vec2(pid, 3.0)));
    c *= 1.0 + (slNoise(vec2(q.x * 9.0, q.y * 0.6)) - 0.5) * 0.25 * (1.0 - smoothstep(0.05, 0.3, fw)) + nz * 0.2;
    c = mix(c, uC, smoothstep(0.45, 0.49, seamX) * 0.8);
    c = mix(c, uC, (1.0 - smoothstep(0.0, 0.02 + fw * 0.2, min(endS, 1.0 - endS))) * 0.7);
#else
    c = uA;
    c *= 1.0 + nz * 0.25;
    vec2 g = q / 3.2, id = floor(g);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 cid = id + vec2(float(i), float(j));
      vec2 ctr = cid + vec2(slHash(cid), slHash(cid + 4.1));
      float r = 0.18 + 0.25 * slHash(cid + 9.3);
      float d = length(g - ctr);
      if (slHash(cid + 2.2) > 0.45) {
        c = mix(c, uB, (1.0 - smoothstep(r * 0.7, r, d)) * 0.7);
        c *= 1.0 + 0.12 * smoothstep(r * 0.75, r, d) * (1.0 - smoothstep(r, r * 1.2, d));
      }
    }
#endif
    // the strip beyond the edge rail
    float band = smoothstep(11.75, 11.95, abs(q.x));
    c = mix(c, uBand * (0.88 + slNoise(q * 4.0) * 0.24), band);
    c = mix(c, uC, smoothstep(11.0, 11.05, abs(q.x)) * (1.0 - smoothstep(11.18, 11.23, abs(q.x))) * 0.55);
  } else {
    vec2 uv = vec2(abs(n.x) > 0.5 ? p.z : p.x, p.y);
#if WIN == 1
    c = slWindows(uv, uSide * (1.0 + slNoise(uv * 0.7) * 0.06), vec3(0.55, 0.78, 0.95));
#else
    c = uSide * (0.9 + slNoise(vec2(uv.x * 0.6, uv.y * 3.0)) * 0.18);
    c = mix(c, uC, step(abs(fract(uv.y * 0.5) - 0.5), 0.04) * 0.5);
#endif
  }
  return pow(c, vec3(2.2));
}`;
const lin = (hex) => new T.Color(hex).convertLinearToSRGB(); // keep authored sRGB values for the shader
function surfaceMat(sf, icy = false) {
  const m = new T.MeshStandardMaterial({ roughness: icy ? 0.16 : [0.85, 0.7, 0.5, 0.75, 0.92][sf.pat], metalness: icy ? 0.12 : 0 });
  m.defines = { PAT: sf.pat, WIN: sf.win ? 1 : 0, RAIN: sf.rain ? 1 : 0 };
  const U = { uA: { value: lin(sf.a) }, uB: { value: lin(sf.b) }, uC: { value: lin(sf.c) }, uBand: { value: lin(sf.band) }, uSide: { value: lin(sf.side) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'varying vec3 vWp; varying vec3 vWn;\n' + NOISE + SURF + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = slSurf(vWp, normalize(vWn));');
  };
  m.customProgramCacheKey = () => 'surf' + sf.pat + (sf.win ? 'w' : '') + (sf.rain ? 'r' : '');
  return m;
}

export function createView(canvas) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene();
  const HOR = new T.Color(MAPS[0].pal[0].hor);
  scene.fog = new T.Fog(HOR, 70, 220);
  const camera = new T.PerspectiveCamera(52, 1, 0.1, 500);
  const shared = { uTime: { value: 0 } };

  // ── sky ──
  const skyU = { uTop: { value: new T.Color(MAPS[0].pal[0].top) }, uHor: { value: HOR }, uNight: { value: 0 }, uTime: shared.uTime };
  const sky = new T.Mesh(
    new T.SphereGeometry(450, 32, 16),
    new T.ShaderMaterial({
      uniforms: skyU,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform float uNight; uniform float uTime; varying vec3 vDir;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, -0.2, 1.0);
          vec3 c = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.6));
          c = mix(c, uHor * 0.92, smoothstep(0.0, -0.2, h));
          float sun = max(dot(d, normalize(vec3(-0.5, 0.8, 0.35))), 0.0);
          c += vec3(1.0, 0.92, 0.75) * pow(sun, 60.0) * 0.6 * (1.0 - uNight);
          if (uNight > 0.0) {
            vec2 g = vec2(atan(d.z, d.x) * 60.0, d.y * 90.0);
            vec2 id = floor(g); float s = h21(id);
            float st = step(0.985, s) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * (0.6 + 0.4 * sin(uTime * 3.0 + s * 40.0));
            c += vec3(1.0, 0.95, 0.85) * st * uNight * smoothstep(0.0, 0.2, h);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  {
    const env = new T.Scene();
    env.add(
      new T.Mesh(
        new T.SphereGeometry(10, 24, 16),
        new T.ShaderMaterial({
          side: T.BackSide,
          toneMapped: false,
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD);
            vec3 top = vec3(0.16,0.5,0.95), hor = vec3(0.8,0.92,1.0), gnd = vec3(0.75,0.7,0.62);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, normalize(vec3(-0.5,0.8,0.35))), 0.0); c += vec3(1.0,0.95,0.8) * (pow(s, 30.0) * 1.4 + pow(s, 4.0) * 0.15);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.26;
    pm.dispose();
  }
  const sun = new T.DirectionalLight(MAPS[0].pal[0].sun, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 1;
  const rim = new T.DirectionalLight('#cfe8ff', 1.1);
  const hemi = new T.HemisphereLight(MAPS[0].pal[0].hs, MAPS[0].pal[0].hg, 0.36);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.05, '#1c2440');
  const add = (g, mat = toy, line = ink, parent = scene) => {
    const m = new T.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (line && g.attributes.outlineNormal) m.add(new T.Mesh(g, line));
    return m;
  };
  const dmy = new T.Object3D();
  const cc = new T.Color();
  function scatter(g, list, { line = ink, cast = true, color, parent = scene } = {}) {
    const mesh = new T.InstancedMesh(g, toy, list.length);
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y, o.z);
      dmy.rotation.set(o.rx || 0, o.r || 0, o.rz || 0);
      dmy.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(color ? color(o, i) : '#ffffff'));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (line && g.attributes.outlineNormal) {
      const o = new T.InstancedMesh(g, line, list.length);
      o.instanceMatrix = mesh.instanceMatrix;
      parent.add(o);
    }
    return mesh;
  }
  const rnd = (() => {
    let a = 12345;
    return () => ((a = (a * 16807) % 2147483647) / 2147483647);
  })();

  // ── the map-dependent world, rebuilt by buildMap(): floors, decor, obstacles, background,
  //    stairs and gadgets all live in mapGroup ──
  let curMap = null,
    mapGroup = null,
    bg = null,
    stepList = [],
    stepMap = {},
    steps = null,
    stepInk = null,
    ghosts = null,
    painted = new Uint8Array(0),
    stepPop = new Float32Array(0),
    beltChev = null,
    beltList = [],
    padMeshes = [],
    portalMeshes = [],
    boomGroups = [],
    ballMesh = null,
    warnMesh = null,
    bgSpin = [];
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);
  const UNPAINTED = new T.Color('#f4f8ff');
  const stepCols = COLORS.map((c) => new T.Color(c));
  const stepGeo = new T.BoxGeometry(1, 1, 1);
  const stepMat = new T.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 });
  const ghostMat = new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, roughness: 0.2, depthWrite: false });
  function placeStep(i) {
    const { f, j, ln } = stepList[i];
    const N = curMap.steps[f],
      sd = L / N,
      rise = H / N;
    const top = f * H + (j + 1) * rise;
    const on = painted[i],
      hh = on ? rise + 0.45 : 0.06,
      pop = stepPop[i];
    dmy.position.set(ln.c, top - hh / 2 + pop * 0.15, -(floorEnd(f) + (j + 0.5) * sd));
    dmy.rotation.set(0, 0, 0);
    dmy.scale.set((ln.hw * 2 - (on ? 0.12 : 0.5)) * (1 + pop * 0.12), hh * (1 + pop * 0.3), sd - (on ? 0.06 : 0.35));
    dmy.updateMatrix();
    if (on) {
      steps.setMatrixAt(i, dmy.matrix);
      ghosts.setMatrixAt(i, ZERO);
    } else {
      steps.setMatrixAt(i, ZERO);
      ghosts.setMatrixAt(i, j < 3 ? dmy.matrix : ZERO);
    }
    ghosts.instanceMatrix.needsUpdate = true;
  }
  function disposeTree(o) {
    o.traverse((m) => {
      if (m.geometry && m.geometry !== stepGeo && !m.geometry.userData.keep) m.geometry.dispose();
      if (m.material && m.material !== toy && m.material !== ink && m.material !== stepMat && m.material !== ghostMat && m.material !== inkMat && m.material !== gemMat && !Array.isArray(m.material)) m.material.dispose();
    });
  }
  function buildBackground(map, rnd) {
    const g = new T.Group();
    const A = (geo, mat = toy) => add(geo, mat, null, g);
    if (map.bg === 'city') {
      const list = [];
      for (let i = 0; i < 170; i++) {
        const x = (rnd() < 0.5 ? -1 : 1) * (16 + rnd() * 90),
          s = -40 + rnd() * 220;
        const w = 5 + rnd() * 7,
          h = 20 + rnd() * 50;
        list.push({ x, y: -54 - rnd() * 26, z: -s, sx: w, sy: h, sz: w });
      }
      const bx = new T.BoxGeometry(1, 1, 1);
      bx.translate(0, 0.5, 0);
      const m = new T.InstancedMesh(bx, surfaceMat(map.surf[0]), list.length);
      list.forEach((o, i) => {
        dmy.position.set(o.x, o.y, o.z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.set(o.sx, o.sy, o.sz);
        dmy.updateMatrix();
        m.setMatrixAt(i, dmy.matrix);
      });
      g.add(m);
      scatter(merge([['box', [0, 0, 0], [1, 1, 1], '#ffffff']]), list.map((o) => ({ x: o.x, y: o.y + o.sy, z: o.z, sx: o.sx + 0.4, sy: 0.6, sz: o.sz + 0.4 })), { line: null, cast: false, parent: g, color: (o, i) => ['#e9f2f8', '#ffd9c7', '#d7e9ff', '#fff1c4'][i % 4] });
      // rainbow arches beside floor 2, the airship balloon by floor 3, a big moon
      const cols = ['#ff6b8a', '#ffb04a', '#ffe15a', '#6fd86a', '#55b8ff', '#8b7bff'];
      const arcs = [];
      for (const sx of [-1, 1]) cols.forEach((c, k) => arcs.push([new T.TorusGeometry(9 - k * 0.42, 0.22, 6, 40, Math.PI), [sx * 17, 2 * H - 3, -(floorS(2) + D / 2)], [1, 1, 1], c, [0, Math.PI / 2, 0]]));
      A(merge(arcs));
      const bal = A(
        merge([
          ['ball', [0, 0, 0], [4, 3.2, 8], (x, y, z) => (Math.floor((Math.atan2(y, x) + 4) * 2.2) % 2 ? '#ff6a5a' : '#fff1e0')],
          ['cone', [0, 0, -8.6], [1.6, 2.4, 1.6], '#ff6a5a', [-Math.PI / 2, 0, 0]],
        ]),
      );
      bal.position.set(-17, 3 * H + 8, -(floorS(3) + 10));
      bal.rotation.y = Math.PI;
      bgSpin.push({ o: bal, bob: 3 * H + 8 });
      const prop = merge([
        ['box', [0, 0, 0], [0.25, 3.2, 0.06], '#e8e2d6'],
        ['box', [0, 0, 0], [3.2, 0.25, 0.06], '#e8e2d6'],
        ['ball', [0, 0, 0.1], [0.35, 0.35, 0.3], '#ffcf3a'],
      ]);
      for (const sx of [-1, 1]) {
        const m2 = A(prop);
        m2.position.set(sx * 15.2, 3 * H - 0.8, -(floorS(3) + 4));
        m2.rotation.y = Math.PI / 2;
        bgSpin.push({ o: m2, spin: 9 });
      }
    } else if (map.bg === 'candy') {
      const cols = ['#ff5a8a', '#ffd34d', '#5cd0ff', '#7ae07a', '#c08aff'];
      for (let i = 0; i < 26; i++) {
        const sx = i % 2 ? 1 : -1,
          x = sx * (22 + rnd() * 40),
          s = -10 + rnd() * 150,
          h = 20 + rnd() * 30,
          c = cols[i % 5];
        const m = A(
          merge([
            ['cyl', [0, -h / 2, 0], [0.5, h, 0.5], '#ffffff'],
            ['disc', [0, 0, 0], [4 + rnd() * 3, 1, 4 + rnd() * 3], (x2, y2, z2) => (Math.floor((Math.atan2(y2, x2) + 4) * 3) % 2 ? c : '#ffffff'), [Math.PI / 2, 0, 0]],
          ]),
        );
        m.position.set(x, -6 + rnd() * 26, -s);
        bgSpin.push({ o: m, spinZ: (rnd() - 0.5) * 0.6 });
      }
      for (let i = 0; i < 10; i++) {
        const m = A(merge([['torus', [0, 0, 0], [5, 5, 5], i % 2 ? '#ff9ec4' : '#ffd36a', [Math.PI / 2, 0, 0]]]));
        m.position.set((i % 2 ? 1 : -1) * (30 + rnd() * 30), -24 - rnd() * 10, -(rnd() * 150));
      }
    } else if (map.bg === 'sea') {
      const sea = new T.Mesh(new T.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#1f8fd8', roughness: 0.25, metalness: 0.1 }));
      sea.position.set(0, -26, -60);
      g.add(sea);
      for (let i = 0; i < 9; i++) {
        const sx = i % 2 ? 1 : -1;
        const m = A(
          merge([
            ['half', [0, 0, 0], [9, 3, 7], '#f4dca0'],
            ['half', [0, 1, 0], [5, 4, 4], '#4fbf5a'],
            ['cyl', [2, 5, 0], [0.3, 6, 0.3], '#8a5a30'],
            ['ball', [2, 8, 0], [2.2, 0.6, 2.2], '#3aa84a'],
          ]),
        );
        m.position.set(sx * (40 + rnd() * 50), -26, -(-20 + rnd() * 170));
      }
      for (let i = 0; i < 4; i++) {
        const m = A(
          merge([
            ['ball', [0, 0, 0], [3, 1.6, 8], '#6b3d22'],
            ['cyl', [0, 5, 0], [0.25, 10, 0.25], '#5a3218'],
            ['box', [0, 6, 0], [6, 5, 0.1], '#fff4e0'],
          ]),
        );
        m.position.set((i % 2 ? 1 : -1) * (35 + i * 12), -24, -(20 + i * 35));
        m.rotation.y = rnd() * 3;
        bgSpin.push({ o: m, bob: -24, amp: 0.6 });
      }
    } else if (map.bg === 'snow') {
      for (let i = 0; i < 22; i++) {
        const sx = i % 2 ? 1 : -1,
          h = 30 + rnd() * 50,
          r = 18 + rnd() * 20;
        const m = A(
          merge([
            ['cone', [0, h / 2, 0], [r, h, r], '#8aa8c8'],
            ['cone', [0, h * 0.8, 0], [r * 0.42, h * 0.4, r * 0.42], '#ffffff'],
          ]),
        );
        m.position.set(sx * (40 + rnd() * 60), -60, -(-40 + rnd() * 220));
      }
      const pines = [];
      for (let i = 0; i < 80; i++) pines.push({ x: (i % 2 ? 1 : -1) * (18 + rnd() * 30), y: -30 - rnd() * 10, z: -(-20 + rnd() * 160), s: 1.5 + rnd() * 2 });
      scatter(merge([['cone', [0, 1, 0], [1, 2.4, 1], '#2f8a5a'], ['cone', [0, 2.2, 0], [0.6, 1.2, 0.6], '#ffffff']]), pines, { line: null, cast: false, parent: g });
    } else if (map.bg === 'space') {
      const planet = (r, c1, c2, rings) =>
        merge([['hball', [0, 0, 0], [r, r, r], (x, y, z) => (Math.sin(y * 0.9 / r * 6) > 0.2 ? c1 : c2)], ...(rings ? [['torus', [0, 0, 0], [r * 1.7, r * 1.7, r * 0.4], '#ffe2a8', [Math.PI / 2 - 0.4, 0, 0.3]]] : [])]);
      const pl = [
        [24, '#ffb36a', '#ff8a5a', true, -90, 60, -120],
        [12, '#8ad0ff', '#5a9aff', false, 80, 30, -60],
        [8, '#c8a8ff', '#a88aff', true, -60, 10, 40],
      ];
      for (const [rr, c1, c2, rg, x, y, z] of pl) {
        const m = A(planet(rr, c1, c2, rg));
        m.position.set(x, y, z);
        bgSpin.push({ o: m, spinY: 0.05 });
      }
      const earth = A(merge([['hball', [0, 0, 0], [60, 60, 60], (x, y, z) => (Math.sin(x * 0.08) * Math.cos(z * 0.07) > 0.25 ? '#4fbf5a' : '#2a7ae0')]]));
      earth.position.set(0, -110, -40);
      bgSpin.push({ o: earth, spinY: 0.01 });
    }
    return g;
  }
  function buildMap(map) {
    if (mapGroup) {
      scene.remove(mapGroup);
      disposeTree(mapGroup);
    }
    curMap = map;
    bgSpin = [];
    mapGroup = new T.Group();
    scene.add(mapGroup);
    const rnd = (() => {
      let a = 4242 + map.id.length * 31;
      return () => ((a = (a * 16807) % 2147483647) / 2147483647);
    })();
    const G = map.gadgets;
    // floor slabs
    for (let f = 0; f <= TOP; f++) {
      const depth = f === TOP ? TOPD : D,
        th = map.thick[f];
      const m = new T.Mesh(new T.BoxGeometry(28, th, depth), surfaceMat(map.surf[f], !!(G.ice && G.ice[f])));
      m.position.set(0, f * H - th / 2, -(floorS(f) + depth / 2));
      m.receiveShadow = true;
      m.castShadow = f > 0;
      mapGroup.add(m);
    }
    // decor (beyond the rail / under the floors) and obstacles (exactly their colliders)
    const dec = buildDecor(map);
    add(merge(dec.side), toy, ink, mapGroup);
    const obs = dec.obstacles.flat();
    if (obs.length) add(merge(obs), toy, ink, mapGroup);
    bg = buildBackground(map, rnd);
    mapGroup.add(bg);
    // stairs
    const lanes = map.lanes.map(lanesFor);
    stepList = [];
    lanes.forEach((ls, f) => ls.forEach((ln, k) => {
      for (let j = 0; j < map.steps[f]; j++) stepList.push({ f, k, j, ln });
    }));
    stepMap = {};
    stepList.forEach((o, i) => (stepMap[o.f + ':' + o.k + ':' + o.j] = i));
    painted = new Uint8Array(stepList.length);
    stepPop = new Float32Array(stepList.length);
    steps = new T.InstancedMesh(stepGeo, stepMat, stepList.length);
    steps.castShadow = steps.receiveShadow = true;
    stepInk = new T.InstancedMesh(stepGeo, inkMat, stepList.length);
    stepInk.instanceMatrix = steps.instanceMatrix;
    ghosts = new T.InstancedMesh(stepGeo, ghostMat, stepList.length);
    ghosts.renderOrder = 3;
    steps.frustumCulled = stepInk.frustumCulled = ghosts.frustumCulled = false;
    mapGroup.add(steps, stepInk, ghosts);
    stepList.forEach((_, i) => {
      placeStep(i);
      steps.setColorAt(i, UNPAINTED);
    });
    {
      const rl = [];
      lanes.forEach((ls, f) =>
        ls.forEach((ln) => {
          const len = Math.hypot(L, H),
            ang = Math.atan2(H, L);
          for (const sx of [-1, 1]) rl.push(['box', [ln.c + sx * (ln.hw - 0.05), f * H + H / 2 + 0.12, -(floorEnd(f) + L / 2)], [0.08, 0.08, len], '#ffffff', [ang, 0, 0]]);
          for (let j = 0; j < 2; j++) {
            rl.push(['box', [ln.c - 0.32, f * H + 0.02, -(floorEnd(f) - 0.9 - j * 0.9)], [0.12, 0.04, 0.9], '#ffffff', [0, -0.7, 0]]);
            rl.push(['box', [ln.c + 0.32, f * H + 0.02, -(floorEnd(f) - 0.9 - j * 0.9)], [0.12, 0.04, 0.9], '#ffffff', [0, 0.7, 0]]);
          }
          rl.push(['box', [ln.c, f * H + 0.015, -(floorEnd(f) - 0.25)], [ln.hw * 2 - 0.1, 0.03, 0.3], '#ffd34d']);
        }),
      );
      add(merge(rl), toy, null, mapGroup).castShadow = false;
    }
    // ── gadgets ──
    beltList = [];
    (G.belts || []).forEach((bs, f) => bs.forEach((b) => beltList.push({ f, s0: floorS(f) + b.s0, s1: floorS(f) + b.s1, dir: b.dir })));
    if (beltList.length) {
      const bp = [];
      for (const b of beltList) {
        bp.push(['box', [0, b.f * H + 0.03, -(b.s0 + b.s1) / 2], [22.4, 0.06, b.s1 - b.s0], '#4a2a18']);
        for (const e of [b.s0, b.s1]) bp.push(['box', [0, b.f * H + 0.07, -e], [22.4, 0.1, 0.16], '#ffd34d']);
      }
      add(merge(bp), toy, null, mapGroup).castShadow = false;
      const chev = merge([
        ['box', [0, 0, 0.22], [0.14, 0.05, 0.62], '#ff8fb8', [0, 0.75, 0]],
        ['box', [0, 0, -0.22], [0.14, 0.05, 0.62], '#ff8fb8', [0, -0.75, 0]],
      ]);
      beltChev = new T.InstancedMesh(chev, new T.MeshBasicMaterial({ vertexColors: true }), beltList.length * 20);
      beltChev.frustumCulled = false;
      mapGroup.add(beltChev);
    } else beltChev = null;
    padMeshes = [];
    (G.pads || []).forEach((ps, f) =>
      ps.forEach((pd) => {
        const m = add(
          merge([
            ['cyl', [0, 0.11, 0], [0.85, 0.22, 0.85], '#fff4f8'],
            ['cyl', [0, 0.2, 0], [0.7, 0.05, 0.7], '#ffc2da'],
            ['cone', [0, 0.25, -0.2], [0.22, 0.02, 0.3], '#ff5a8a', [Math.PI / 2, 0, 0]],
          ]),
          toy,
          ink,
          mapGroup,
        );
        m.position.set(pd.x, f * H, -(floorS(f) + pd.s));
        padMeshes.push({ m, squash: 0 });
      }),
    );
    portalMeshes = [];
    (G.portals || []).forEach((ps, f) =>
      ps.forEach((pt) => {
        for (const [e, col] of [
          [pt.a, '#ff9a3c'],
          [pt.b, '#3ab8ff'],
        ]) {
          const g = new T.Group();
          const disc = new T.Mesh(new T.CircleGeometry(0.95, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, toneMapped: false }));
          disc.position.y = 0.03;
          const ringM = new T.Mesh(new T.TorusGeometry(0.9, 0.08, 6, 32).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
          ringM.position.y = 0.12;
          g.add(disc, ringM);
          g.position.set(e.x, f * H, -(floorS(f) + e.s));
          mapGroup.add(g);
          portalMeshes.push({ g, ring: ringM, col });
        }
      }),
    );
    boomGroups = [];
    (G.booms || []).forEach((bm, f) => {
      if (!bm) return;
      const g = new T.Group();
      const arm = add(
        merge([
          ['cyl', [bm.len / 2, 1.35, 0], [0.18, bm.len, 0.18], (x) => (Math.floor((x + 50) / 0.6) % 2 ? '#ff4a4a' : '#ffffff'), [0, 0, Math.PI / 2]],
          ['ball', [bm.len, 1.35, 0], [0.3, 0.3, 0.3], '#ffcf5a'],
        ]),
        toy,
        ink,
        g,
      );
      arm.castShadow = true;
      const shadow = new T.Mesh(new T.PlaneGeometry(bm.len, 0.5).rotateX(-Math.PI / 2).translate(bm.len / 2, 0.04, 0), new T.MeshBasicMaterial({ color: '#ff3a3a', transparent: true, opacity: 0.35, depthWrite: false }));
      g.add(shadow);
      mapGroup.add(g);
      boomGroups[f] = g;
    });
    if (G.snow) {
      ballMesh = new T.InstancedMesh(merge([['hball', [0, 0, 0], [0.8, 0.8, 0.8], '#ffffff'], ['ball', [0.5, 0.3, 0.4], [0.18, 0.18, 0.18], '#e2eefc']]), toy, 24);
      ballMesh.castShadow = true;
      ballMesh.frustumCulled = false;
      ballMesh.count = 0;
      warnMesh = new T.InstancedMesh(new T.RingGeometry(0.6, 0.95, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff3a3a', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }), 24);
      warnMesh.frustumCulled = false;
      warnMesh.count = 0;
      mapGroup.add(ballMesh, warnMesh);
    } else ballMesh = warnMesh = null;
    cloudMesh.visible = map.bg !== 'space' && map.bg !== 'sea';
  }
  // trophy (own mesh so it can spin) — same on every map
  const gold = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.55, emissive: '#9a6400', emissiveIntensity: 0.45 });
  const trophy = add(
    merge([
      ['taper', [0, 0.25, 0], [0.55, 0.5, 0.55], '#b9862a'],
      ['cyl', [0, 0.75, 0], [0.12, 0.6, 0.12], '#ffcf3a'],
      ['half', [0, 1.35, 0], [0.7, 0.75, 0.7], '#ffd34d', [Math.PI, 0, 0]],
      ['torus', [0, 1.35, 0], [0.7, 0.7, 0.5], '#ffe27a', [Math.PI / 2, 0, 0]],
      ['torus', [0.72, 1.15, 0], [0.3, 0.3, 0.3], '#ffcf3a', [0, 0, 0]],
      ['torus', [-0.72, 1.15, 0], [0.3, 0.3, 0.3], '#ffcf3a', [0, 0, 0]],
      ['ball', [0, 1.0, 0.62], [0.16, 0.16, 0.08], '#ff5a7a'],
    ]),
    gold,
  );
  trophy.position.set(0, 4 * H + 7.4, -(floorS(4) + 10));
  trophy.scale.setScalar(1.3);
  // drifting clouds (hidden on the space and sea maps)
  const cloudGeo = merge([
    ['ball', [0, 0, 0], [1.6, 1, 1.2], '#ffffff'],
    ['ball', [1.3, -0.2, 0.2], [1.1, 0.75, 0.9], '#ffffff'],
    ['ball', [-1.3, -0.25, 0], [1.0, 0.7, 0.85], '#f2f7ff'],
    ['ball', [0.4, 0.55, -0.1], [0.9, 0.7, 0.8], '#ffffff'],
  ]);
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    const sx = rnd() < 0.5 ? -1 : 1;
    clouds.push({ x: sx * (19 + rnd() * 45), y: -6 + rnd() * 34, z: -(-20 + rnd() * 180), s: 1.5 + rnd() * 2.8, r: rnd() * 3 });
  }
  const cloudMesh = scatter(cloudGeo, clouds, { line: null, cast: false });
  buildMap(MAPS[0]);

  // ── bricks ──
  const spotMeshes = gemGeo.map((g, c) => {
    const m = new T.InstancedMesh(g, gemMat, c === 8 ? 220 : 32);
    m.castShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    return m;
  });
  const ringMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false });
  const rings = new T.InstancedMesh(new T.RingGeometry(0.78, 0.95, 28).rotateX(-Math.PI / 2), ringMat, 32);
  rings.frustumCulled = false;
  rings.count = 0;
  scene.add(rings);
  const flights = [];
  const flyPool = Array.from({ length: 40 }, () => {
    const m = new T.Mesh(gemGeo[0], gemMat);
    m.visible = false;
    scene.add(m);
    return m;
  });

  // ── characters ──
  const { holder, cast } = makeCast();
  scene.add(holder);
  cast.forEach((c, i) => {
    c.mats = [];
    c.lines = [];
    const clones = new Map();
    c.root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === inkMat) {
        c.lines.push(o);
        return;
      }
      if (!clones.has(o.material)) clones.set(o.material, o.material.clone());
      o.material = clones.get(o.material);
    });
    clones.forEach((m) => {
      m.userData.op = m.opacity;
      m.userData.tr = m.transparent;
      c.mats.push(m);
    });
    c.fade = 1;
    c.root.scale.setScalar(CH);
    c.sway = { x: 0, z: 0, vx: 0, vz: 0, lvx: 0, lvz: 0 };
    c.spin = 0;
  });
  // landing clouds (one per character)
  const padGeo = merge([
    ['ball', [0, 0, 0], [1.6, 0.55, 1.6], '#ffffff'],
    ['ball', [1.1, -0.05, 0.4], [0.8, 0.45, 0.8], '#f1f7ff'],
    ['ball', [-1.0, -0.05, -0.3], [0.85, 0.45, 0.85], '#f1f7ff'],
  ]);
  const pads = cast.map(() => {
    const m = add(padGeo);
    m.visible = false;
    return m;
  });

  // ── particles ──
  const PN = 360;
  const pGeo = merge([['box', [0, 0, 0], [1, 1, 1], '#ffffff']]);
  const pMesh = new T.InstancedMesh(pGeo, new T.MeshBasicMaterial({ toneMapped: false }), PN);
  pMesh.frustumCulled = false;
  scene.add(pMesh);
  const pts = Array.from({ length: PN }, () => ({ life: 0 }));
  let pNext = 0;
  function burst(x, y, z, color, n, speed, size, { up = 1, grav = 1, life = 0.7, flat = false } = {}) {
    for (let i = 0; i < n; i++) {
      const p = pts[pNext];
      const idx = pNext;
      pNext = (pNext + 1) % PN;
      const a = Math.random() * TAU,
        e = Math.random();
      Object.assign(p, { x, y, z, vx: Math.cos(a) * speed * (0.4 + e), vy: speed * up * (0.5 + Math.random()), vz: Math.sin(a) * speed * (0.4 + e), life: life * (0.7 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.6), grav, rx: Math.random() * 6, flat });
      pMesh.setColorAt(idx, cc.set(Array.isArray(color) ? color[i % color.length] : color));
    }
    pMesh.instanceColor.needsUpdate = true;
  }
  burst(0, -99, 0, '#ffffff', 1, 0, 0, { life: 0.01 });

  // ── camera ──
  let width = 1,
    height = 1,
    quality = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width);
    height = Math.max(1, r.height);
    renderer.setPixelRatio(dpr * quality);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.75 ? 58 : 46;
    camera.updateProjectionMatrix();
  }
  resize();
  const camPos = new T.Vector3(0, 9, 14),
    camLook = new T.Vector3(0, 1, -4),
    tmpV = new T.Vector3(),
    tmpL = new T.Vector3();
  let shakeA = 0,
    time = 0,
    camMode = 'lineup',
    pick = 0;

  // ── per-frame ──
  const own = new Set();
  function update(r, dt, mode, ui = {}) {
    time += dt;
    shared.uTime.value = time;
    const me = r.players[r.me];
    const hero = r.me;
    if (r.map !== curMap) buildMap(r.map);
    // sky palette by altitude, per map
    const PAL = curMap.pal;
    const alt = clamp((mode === 'lineup' ? 0 : me.fall > 0 ? me.to.h : me.h) / H, 0, TOP);
    const a0 = Math.floor(alt),
      a1 = Math.min(TOP, a0 + 1),
      at = alt - a0;
    const pa = PAL[a0],
      pb = PAL[a1];
    skyU.uTop.value.set(pa.top).lerp(cc.set(pb.top), at);
    HOR.set(pa.hor).lerp(cc.set(pb.hor), at);
    scene.fog.color.copy(HOR);
    skyU.uNight.value = curMap.night[a0] + (curMap.night[a1] - curMap.night[a0]) * at;
    sun.color.set(pa.sun).lerp(cc.set(pb.sun), at);
    hemi.color.set(pa.hs).lerp(cc.set(pb.hs), at);
    hemi.groundColor.set(pa.hg).lerp(cc.set(pb.hg), at);
    sun.intensity = 3.0 - skyU.uNight.value * 0.9;
    rim.intensity = 1.1 + skyU.uNight.value * 0.8;
    if (curMap.bg !== 'space') bg.position.y = -alt * 9;
    for (const o of bgSpin) {
      if (o.spin) o.o.rotation.z += dt * o.spin;
      if (o.spinZ) o.o.rotation.z += dt * o.spinZ;
      if (o.spinY) o.o.rotation.y += dt * o.spinY;
      if (o.bob != null) o.o.position.y = o.bob + Math.sin(time * 0.7 + o.o.position.x) * (o.amp || 0.5);
    }
    // clouds drift
    if (cloudMesh.visible) {
      clouds.forEach((o, i) => {
        o.x += dt * 0.6 * (i % 2 ? 1 : -1) * 0.3;
        dmy.position.set(o.x, o.y, o.z);
        dmy.rotation.set(0, o.r, 0);
        dmy.scale.setScalar(o.s);
        dmy.updateMatrix();
        cloudMesh.setMatrixAt(i, dmy.matrix);
      });
      cloudMesh.instanceMatrix.needsUpdate = true;
    }
    trophy.rotation.y += dt * 1.2;
    // gadgets: belt chevrons, pads, portals, booms, snowballs
    if (beltChev) {
      let n = 0;
      for (const b of beltList)
        for (let j = 0; j < 20; j++) {
          if (j >= 10) {
            beltChev.setMatrixAt(n++, ZERO);
            continue;
          }
          const x = -11 + ((((j * 2.3 + time * 2.6 * b.dir) % 23) + 23) % 23);
          dmy.position.set(x, b.f * H + 0.09, -(b.s0 + b.s1) / 2);
          dmy.rotation.set(0, b.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
          dmy.scale.setScalar(1.3);
          dmy.updateMatrix();
          beltChev.setMatrixAt(n++, dmy.matrix);
        }
      beltChev.instanceMatrix.needsUpdate = true;
    }
    for (const pd of padMeshes) {
      pd.squash = Math.max(0, pd.squash - dt * 3);
      const k = 1 - Math.sin(pd.squash * Math.PI) * 0.45;
      pd.m.scale.set(1 + (1 - k) * 0.6, k, 1 + (1 - k) * 0.6);
    }
    for (const pt of portalMeshes) {
      pt.ring.rotation.y += dt * 2.5;
      pt.ring.position.y = 0.12 + Math.sin(time * 3) * 0.04;
      pt.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.06);
      if (Math.random() < dt * 6) burst(pt.g.position.x + (Math.random() - 0.5) * 1.2, pt.g.position.y + 0.1, pt.g.position.z + (Math.random() - 0.5) * 1.2, [pt.col, '#ffffff'], 1, 1.2, 0.1, { up: 2, grav: -0.2, life: 0.9 });
    }
    r.booms?.forEach((bm, f) => {
      if (bm && boomGroups[f]) {
        boomGroups[f].position.set(bm.x, f * H, -bm.s);
        boomGroups[f].rotation.y = bm.a;
      }
    });
    if (ballMesh) {
      ballMesh.count = warnMesh.count = 0;
      for (const bl of r.balls) {
        if (bl.warn > 0) {
          if (warnMesh.count >= 24) continue;
          dmy.position.set(bl.x, bl.f * H + 0.05, -bl.s);
          dmy.rotation.set(0, 0, 0);
          dmy.scale.setScalar(1 + Math.sin(time * 18) * 0.15);
          dmy.updateMatrix();
          warnMesh.setMatrixAt(warnMesh.count++, dmy.matrix);
        } else if (ballMesh.count < 24) {
          dmy.position.set(bl.x, bl.f * H + 0.8, -bl.s);
          dmy.rotation.set(-bl.s / 0.8, 0, 0);
          dmy.scale.setScalar(1);
          dmy.updateMatrix();
          ballMesh.setMatrixAt(ballMesh.count++, dmy.matrix);
        }
      }
      ballMesh.instanceMatrix.needsUpdate = warnMesh.instanceMatrix.needsUpdate = true;
    }

    // stairs colours + pops
    let dirty = false;
    stepList.forEach((o, i) => {
      const own = r.stairs[o.f][o.k][o.j];
      const want = own >= 0 ? stepCols[own] : UNPAINTED;
      steps.getColorAt(i, cc);
      if (!cc.equals(want)) {
        steps.setColorAt(i, want);
        dirty = true;
        painted[i] = own >= 0 ? 1 : 0;
        placeStep(i);
        steps.instanceMatrix.needsUpdate = true;
      }
      if (stepPop[i] > 0) {
        stepPop[i] = Math.max(0, stepPop[i] - dt * 4);
        placeStep(i);
        steps.instanceMatrix.needsUpdate = true;
      }
    });
    if (dirty) steps.instanceColor.needsUpdate = true;

    // bricks on the floor
    for (const m of spotMeshes) m.count = 0;
    rings.count = 0;
    for (const sp of r.spots) {
      if (sp.t > 0) continue;
      const m = spotMeshes[sp.c];
      if (m.count >= m.instanceMatrix.count) continue;
      const mine = sp.c === hero;
      const born = clamp(1 - (sp.t + 0.0) / 0.3, 0, 1);
      const bob = mine ? 0.12 + 0.08 * Math.sin(time * 4 + sp.id) : 0.02;
      dmy.position.set(sp.x, sp.f * H + bob, -sp.s);
      dmy.rotation.set(0, mine ? time * 1.4 + sp.id : 0.3 + sp.id, 0);
      dmy.scale.setScalar((mine ? 1.2 : 0.9) * born);
      dmy.updateMatrix();
      m.setMatrixAt(m.count++, dmy.matrix);
      if (mine && rings.count < 32) {
        dmy.position.set(sp.x, sp.f * H + 0.03, -sp.s);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.setScalar(1 + 0.08 * Math.sin(time * 5 + sp.id));
        dmy.updateMatrix();
        rings.setMatrixAt(rings.count++, dmy.matrix);
      }
    }
    ringMat.color.set(COLORS[hero]);
    const gm = spotMeshes[8];
    for (const g of r.greys) {
      if (gm.count >= 220) break;
      let x = g.x,
        y = g.f * H + 0.05,
        z = -g.s,
        spin = g.id;
      if (g.from && g.ready > 0) {
        const k = 1 - g.ready / 0.55;
        x = g.from.x + (g.x - g.from.x) * k;
        z = -(g.from.s + (g.s - g.from.s) * k);
        y = g.from.h + 1.5 + (g.f * H - g.from.h - 1.5) * k + Math.sin(k * Math.PI) * 3;
        spin = k * 9 + g.id;
      }
      const blink = g.life < 3 ? (Math.sin(time * 20) > 0 ? 1 : 0.6) : 1;
      dmy.position.set(x, y, z);
      dmy.rotation.set(g.ready > 0 ? spin : 0, spin, 0);
      dmy.scale.setScalar(0.95 * blink);
      dmy.updateMatrix();
      gm.setMatrixAt(gm.count++, dmy.matrix);
    }
    for (const m of spotMeshes) m.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;

    // flying pickups to the tower top
    for (let j = flights.length - 1; j >= 0; j--) {
      const fl = flights[j];
      fl.t += dt * 5;
      const c = cast[fl.p.i];
      const u = Math.min(1, fl.t),
        e = u * u * (3 - 2 * u);
      c.body.updateMatrixWorld();
      tmpV.set(0, 0.84 + (fl.p.n - 1) * 0.21, -1.03).applyMatrix4(c.body.matrixWorld);
      fl.m.position.set(fl.x + (tmpV.x - fl.x) * e, fl.y + (tmpV.y - fl.y) * e + Math.sin(u * Math.PI) * 1.6, fl.z + (tmpV.z - fl.z) * e);
      fl.m.rotation.y = u * 7;
      fl.m.scale.set(1 - 0.0 * e, 1 - 0.57 * e, 1);
      if (u >= 1) {
        fl.m.visible = false;
        flights.splice(j, 1);
        c.punch = 1;
      }
    }

    // characters
    for (const p of r.list) {
      const c = cast[p.i];
      const { root, body, arms, legs, head, pack, back, wings } = c;
      const i = p.i;
      let x = p.x,
        y = p.h,
        z = -p.s;
      let moving = mode === 'race' && p.moving > 0.5 && !p.done;
      const wave = Math.sin(time * 4 + i);
      // facing
      let want = Math.PI - p.face;
      if (mode === 'lineup' || (mode === 'podium' && c.podium)) want = 0;
      if (p.stun > 0 && p.fall <= 0) c.spin += dt * 16 * Math.min(1, p.stun * 2);
      else c.spin *= Math.exp(-dt * 6);
      const target = want + c.spin;
      body.rotation.y += Math.atan2(Math.sin(target - body.rotation.y), Math.cos(target - body.rotation.y)) * (1 - Math.exp(-dt * 14));
      let lean = 0,
        sit = 0,
        tumble = 0,
        armsUp = 0;
      if (p.fall > 0 && mode === 'race') {
        const k = 1 - p.fall / p.fallDur;
        const fr = p.from,
          to = p.to;
        x = fr.x + (to.x - fr.x) * k;
        z = -(fr.s + (to.s - fr.s) * k);
        y = fr.h + (to.h - fr.h) * k + Math.sin(k * Math.PI) * 3.5 + (k > 0.85 ? Math.sin(((k - 0.85) / 0.15) * Math.PI) * 0.8 : 0);
        tumble = k * TAU * 1.5;
        armsUp = 1;
        const pad = pads[i];
        pad.visible = k > 0.3;
        pad.position.set(to.x, to.h + 0.2, -to.s);
        const sq = k > 0.85 ? 1 - Math.sin(((k - 0.85) / 0.15) * Math.PI) * 0.4 : 1;
        pad.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)).multiplyScalar(Math.min(1, (k - 0.3) * 4));
        moving = false;
      } else if (pads[i].visible) {
        pads[i].scale.multiplyScalar(Math.exp(-dt * 8));
        if (pads[i].scale.x < 0.05) pads[i].visible = false;
      }
      if (p.dash > 0) lean = 0.55;
      if (p.stun > 0 && p.fall <= 0) sit = Math.min(1, p.stun * 2);
      const celebrate = (mode === 'podium' && c.podium) || (mode === 'race' && p.done) || (mode === 'lineup' && i === pick);
      if (p.hop > 0) y += Math.sin((1 - p.hop / 0.6) * Math.PI) * 1.8;
      root.position.set(x, y, z);
      if (c.podiumPos && mode === 'podium') root.position.copy(c.podiumPos);
      const swing = Math.sin(time * 13 + i) * (moving ? 0.8 : 0);
      body.position.y = Math.abs(swing) * 0.14 + 0.04 * wave - sit * 0.35 + (celebrate ? Math.abs(Math.sin(time * 6 + i)) * 0.6 : 0);
      body.rotation.x = lean + tumble + (moving ? 0.08 : 0) + (p.n > 20 && moving ? -0.04 : 0);
      head.rotation.x = -0.12 + 0.04 * wave;
      legs[0].rotation.x = swing - sit * 1.2;
      legs[1].rotation.x = -swing - sit * 1.2;
      const carry = p.n > 0 ? 0.5 : 0;
      arms[1].rotation.x = -swing - 0.32 - carry - armsUp * 2.2 - (celebrate ? 2.6 : 0) + (p.dash > 0 ? 1.2 : 0);
      arms[0].rotation.x = swing - 0.32 - carry - armsUp * 2.2 - (celebrate ? 2.6 : 0) + (p.dash > 0 ? 1.2 : 0);
      const baseZ = i === 2 ? 0.23 : i === 6 ? 0.23 : 0.34;
      arms[1].rotation.z = baseZ + (armsUp || celebrate ? 0.5 : 0);
      arms[0].rotation.z = -arms[1].rotation.z;
      if (i === 2) back.rotation.x = (moving ? 1.06 : 0.68) + 0.1 * wave;
      if (i === 5) back.rotation.x = (moving ? 1.03 : 0.72) + 0.08 * wave;
      wings.forEach((w, j) => {
        if (i === 4) w.rotation.y = (j ? 1 : -1) * (0.2 + 0.18 * wave + (p.dash > 0 ? 0.4 : 0));
        if (i === 7) {
          w.position.y = 0.23 * Math.sin(time * 3 + j);
          w.rotation.x = time * 1.7;
        }
      });
      // punch when a brick lands on the tower
      c.punch = Math.max(0, (c.punch || 0) - dt * 5);
      const pk = 1 + c.punch * 0.08;
      body.scale.set(pk, 1 + c.punch * 0.04 - sit * 0.1, pk);
      // tower sway: spring driven by the character's acceleration
      const sw = c.sway;
      const vx = (x - (c.lx ?? x)) / Math.max(dt, 1e-3),
        vz = (z - (c.lz ?? z)) / Math.max(dt, 1e-3);
      c.lx = x;
      c.lz = z;
      const ax = clamp((vx - sw.lvx) / Math.max(dt, 1e-3), -80, 80),
        az = clamp((vz - sw.lvz) / Math.max(dt, 1e-3), -80, 80);
      sw.lvx = vx;
      sw.lvz = vz;
      // to body-local axes
      const ry = body.rotation.y,
        cs = Math.cos(ry),
        sn = Math.sin(ry);
      const lax = ax * cs - az * sn,
        laz = ax * sn + az * cs;
      const tall = Math.min(1, p.n / 25);
      const kst = 26 - tall * 12;
      sw.vx += (-sw.x * kst - sw.vx * 3.2 - lax * 0.012 * (0.4 + tall)) * dt;
      sw.vz += (-sw.z * kst - sw.vz * 3.2 - laz * 0.012 * (0.4 + tall)) * dt;
      sw.vx += Math.sin(time * 13 + i) * (moving ? 0.6 : 0) * dt * (0.5 + tall);
      sw.x = clamp(sw.x + sw.vx * dt, -0.6, 0.6);
      sw.z = clamp(sw.z + sw.vz * dt, -0.6, 0.6);
      const inflight = flights.reduce((s, f) => s + (f.p === p ? 1 : 0), 0);
      const n = Math.max(0, Math.min(MAXSTACK, p.n - inflight));
      pack.count = mode === 'podium' ? 0 : n;
      pack.visible = p.fall <= 0 || true;
      for (let j = 0; j < n; j++) {
        const hgt = j * 0.21;
        const bend = (hgt * hgt) / 8;
        dmy.position.set(sw.x * bend * 1.6, 0.84 + hgt, -1.03 + sw.z * bend * 1.6 - (p.n > 12 ? hgt * 0.04 : 0));
        dmy.rotation.set(sw.z * hgt * 0.12, 0, -sw.x * hgt * 0.12);
        dmy.scale.set(1.03, 0.43, 0.925);
        dmy.updateMatrix();
        pack.setMatrixAt(j, dmy.matrix);
      }
      pack.instanceMatrix.needsUpdate = true;
      // fade rivals that crowd the camera or stand between it and the player
      let fadeTo = 1;
      if (mode === 'race' && !p.me) {
        const meR = cast[hero].root.position;
        const dc = camera.position.distanceTo(root.position);
        const between = root.position.z > meR.z + 0.6 && Math.abs(root.position.x - meR.x) < 2.6 + (root.position.z - meR.z) * 0.15 && root.position.y < meR.y + 3;
        // also fade anyone well behind the player (nearer the camera): they sit at the bottom of the screen and look huge
        const behind = root.position.z > meR.z + 2.2 && root.position.y < meR.y + 3;
        if (dc < 13 || between || behind) fadeTo = 0.2;
      }
      c.fade += (fadeTo - c.fade) * (1 - Math.exp(-dt * 10));
      const fading = c.fade < 0.97;
      if (fading !== !!c.fading) {
        c.fading = fading;
        c.mats.forEach((m) => {
          m.transparent = fading || m.userData.tr;
          m.depthWrite = !fading;
          m.needsUpdate = true;
        });
        c.lines.forEach((l) => (l.visible = !fading));
      }
      if (fading) c.mats.forEach((m) => (m.opacity = m.userData.op * c.fade));
      else if (c.mats[0] && c.mats[0].opacity !== c.mats[0].userData.op) c.mats.forEach((m) => (m.opacity = m.userData.op));
    }

    // particles
    for (let j = 0; j < PN; j++) {
      const p = pts[j];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 18 * p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += dt * 8;
        const k = Math.max(0, Math.min(1, p.life / (p.max * 0.4)));
        dmy.position.set(p.x, p.y, p.z);
        dmy.rotation.set(p.rx, p.rx * 0.7, 0);
        dmy.scale.set(p.size * k, p.size * k * (p.flat ? 0.3 : 1), p.size * k);
      } else dmy.scale.setScalar(0);
      dmy.updateMatrix();
      pMesh.setMatrixAt(j, dmy.matrix);
    }
    pMesh.instanceMatrix.needsUpdate = true;

    // camera
    let px = me.x,
      py = me.h,
      pz = -me.s;
    if (me.fall > 0) {
      const c = cast[me.i].root.position;
      px = c.x * 0.4 + me.to.x * 0.6;
      py = me.to.h;
      pz = c.z * 0.4 - me.to.s * 0.6;
    }
    let tgt;
    if (mode === 'lineup') {
      const c = cast[pick].root.position;
      tgt = lineupCam(c.x, c.z);
    } else if (mode === 'podium') tgt = podiumCam();
    else tgt = raceCam(px, py, pz, me.n, me.st >= 0, ui.intro || 0);
    tmpV.set(...tgt[0]);
    tmpL.set(...tgt[1]);
    const k = 1 - Math.exp(-dt * (mode === 'race' ? 5 : 3));
    camPos.lerp(tmpV, k);
    camLook.lerp(tmpL, k);
    camera.position.copy(camPos);
    if (shakeA > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeA;
      camera.position.y += (Math.random() - 0.5) * shakeA;
      shakeA = Math.max(0, shakeA - dt * 2.5);
    }
    camera.lookAt(camLook);
    if (mode === 'race' && r.map.gadgets.sway) camera.rotateZ(r.sway * 0.045 * (r.map.gadgets.sway[Math.min(3, me.f)] || 0));
    // shadows follow the action
    sun.target.position.set(camLook.x, py, camLook.z + 2);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 40);
    rim.target.position.copy(sun.target.position);
    rim.position.set(camLook.x + 10, py + 12, camLook.z - 30);
  }

  function render() {
    renderer.render(scene, camera);
  }
  const proj = new T.Vector3();
  function project(x, y, z) {
    proj.set(x, y, z).project(camera);
    return { x: (proj.x * 0.5 + 0.5) * width, y: (-proj.y * 0.5 + 0.5) * height, behind: proj.z > 1 };
  }
  function towerTop(p) {
    const c = cast[p.i];
    c.body.updateMatrixWorld();
    tmpV.set(0, 0.84 + Math.max(p.n, 0) * 0.21 + 3.2 - Math.min(p.n, 8) * 0.18, -0.6).applyMatrix4(c.body.matrixWorld);
    return project(tmpV.x, tmpV.y, tmpV.z);
  }
  // game events → particles, pops, flights
  function event(e, p, o, r) {
    const c = COLORS[p.i];
    if (e === 'get') {
      const fl = flyPool.find((m) => !m.visible);
      if (fl) {
        fl.visible = true;
        fl.geometry = gemGeo[o.c ?? 8];
        flights.push({ m: fl, p, t: 0, x: o.x, y: p.h + 0.2, z: -o.s });
      }
      burst(o.x, p.h + 0.4, -o.s, [c, '#ffffff'], p.me ? 6 : 2, 3, 0.12, { life: 0.4 });
    } else if (e === 'paint') {
      const i = stepMap[o.f + ':' + o.lane + ':' + o.k];
      if (i >= 0) stepPop[i] = 1;
      burst(p.x, p.h + 0.3, -p.s, [c, '#ffffff'], p.me ? 5 : 2, 2.5, 0.12, { life: 0.35 });
    } else if (e === 'bump') {
      const q = o.q;
      burst(q.x, q.h + 1.6, -q.s, ['#ffffff', '#ffe15a', COLORS[q.i]], 26, 7, 0.22, { life: 0.7 });
      burst(q.x, q.h + 2.5, -q.s, ['#ffffff'], 8, 10, 0.32, { life: 0.3, grav: 0.2 });
    } else if (e === 'dash') {
      burst(p.x, p.h + 0.4, -p.s, ['#ffffff', '#e3f3ff'], 10, 2.5, 0.22, { life: 0.45, grav: -0.1 });
    } else if (e === 'land') {
      burst(p.x, p.h + 0.4, -p.s, ['#ffffff', '#eaf4ff'], 16, 4, 0.3, { life: 0.6, grav: 0.3 });
    } else if (e === 'floor') {
      burst(p.x, p.h + 1, -p.s, [c, '#ffe15a', '#ffffff'], p.me ? 30 : 10, 6, 0.2, { life: 0.9 });
    } else if (e === 'finish') {
      confetti(p.x, p.h, -p.s, 80);
    } else if (e === 'knock') {
      burst(p.x, p.h + 1.4, -p.s, ['#ffffff', o.why === 'snow' ? '#dff0ff' : '#ffcf5a', COLORS[p.i]], 18, 6, 0.2, { life: 0.6 });
    } else if (e === 'pad') {
      const pd = padMeshes.find((m) => Math.abs(m.m.position.x - o.x) < 0.01 && Math.abs(m.m.position.z + o.s) < 0.01);
      if (pd) pd.squash = 1;
      burst(o.x, p.h + 0.3, -o.s, ['#ffffff', '#ffc2da'], 12, 4, 0.2, { life: 0.5 });
    } else if (e === 'portal') {
      burst(o.from.x, p.h + 1, -o.from.s, ['#ff9a3c', '#ffffff'], 16, 4, 0.18, { life: 0.5, grav: -0.3 });
      burst(o.to.x, p.h + 1, -o.to.s, ['#3ab8ff', '#ffffff'], 16, 4, 0.18, { life: 0.5, grav: -0.3 });
    }
  }
  function confetti(x, y, z, n = 120) {
    burst(x, y + 4, z, ['#ff5a7a', '#ffd34d', '#5cd06a', '#4aa8ff', '#b77bff', '#ffffff'], n, 7, 0.22, { life: 2.6, grav: 0.18, flat: true });
  }
  function setPodium(order) {
    const s0 = floorS(TOP);
    const spots = [
      [0, 2.3],
      [-3.1, 1.5],
      [3.1, 1.0],
    ];
    cast.forEach((c) => {
      c.podium = false;
      c.podiumPos = null;
    });
    order.forEach((id, j) => {
      const c = cast[id];
      if (j < 3) {
        c.podium = true;
        c.podiumPos = new T.Vector3(spots[j][0], 4 * H + spots[j][1], -(s0 + 10));
      } else {
        const sx = j % 2 ? -1 : 1;
        c.podiumPos = new T.Vector3(sx * (5.6 + Math.floor((j - 3) / 2) * 1.9), 4 * H, -(s0 + 9 + ((j - 3) % 2) * 1.4));
      }
    });
  }
  function clearPodium() {
    cast.forEach((c) => {
      c.podium = false;
      c.podiumPos = null;
      c.spin = 0;
      c.body.rotation.set(0, 0, 0);
    });
    flights.forEach((f) => (f.m.visible = false));
    flights.length = 0;
    stepPop.fill(0);
    painted.fill(0);
    stepList.forEach((_, i) => {
      placeStep(i);
      steps.setColorAt(i, UNPAINTED);
    });
    steps.instanceColor.needsUpdate = true;
    steps.instanceMatrix.needsUpdate = true;
  }
  return {
    renderer,
    camera,
    update,
    render,
    resize,
    project,
    towerTop,
    event,
    confetti,
    setPodium,
    clearPodium,
    shake: (a) => (shakeA = Math.max(shakeA, a)),
    setMap(id) {
      const m = MAP[id] || MAPS[0];
      if (m !== curMap) buildMap(m);
    },
    setPick: (i) => (pick = i),
    snapCamera() {
      camPos.copy(tmpV);
      camLook.copy(tmpL);
    },
    setQuality(q) {
      quality = q;
      sun.shadow.mapSize.set(q < 0.8 ? 1024 : 2048, q < 0.8 ? 1024 : 2048);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      resize();
    },
    cast,
  };
}
const COLORS_HEX = COLORS.map((c) => '#' + c.toString(16).padStart(6, '0'));
