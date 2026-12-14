// 摩天楼救援 — three.js view. Loopit look: NeutralToneMapping 1.09, procedural sky + IBL, warm key +
// cool rim, soft shadows, toy vertex colours + ink hulls. World: X across the building, Y up,
// Z toward the camera; the cut-away face of the building is at z = DEPTH/2.
import * as T from 'three';
import { merge, toyMaterial, outlineMaterial, installSoftShadows, TINT } from './kit.mjs';
import { makeHero, civGeo, crowdGeo, inkMat } from './chars.mjs';
import { FH, DEPTH, HW, HELI_X, PAD_HALF, WINDOW_X, exitsOn, exitInfo, ELEV_X, stairX, fireSpan, fireTop, collapseAt, elevator, pipeState, hookX, windAt, respawnSpot, capOf, LAND, clamp } from './rules.mjs';
import { HEROES, BUILDINGS } from './data.mjs';
import { gameCam, endCam, plazaCam, PLAZA_X } from './camera.mjs';
import { THEMES, LANE, CLANE, floorParts, roofParts, stackLayout, STACK_BASE } from './decor.mjs';

const TAU = Math.PI * 2;
const ZF = DEPTH / 2;
const SUN = new T.Vector3(-0.55, 0.75, 0.5).normalize();
// one static-surface material: vertex colours + procedural patterns selected per part (the 'flap'
// attribute carries the pattern id): 1 wallpaper, 2 floor boards/tiles/carpet, 3 glass, 4 facade,
// 5 road, 6 pavement, 7 skyline, 8 roof
const NOISE = `
float trHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float trNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(trHash(i), trHash(i + vec2(1.0, 0.0)), f.x), mix(trHash(i + vec2(0.0, 1.0)), trHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float trFbm(vec2 q, float fw){ return (trNoise(q * 0.5) - 0.5) * 0.5 + (trNoise(q * 2.1) - 0.5) * 0.3 * (1.0 - smoothstep(0.2, 0.7, fw)) + (trNoise(q * 7.0) - 0.5) * 0.2 * (1.0 - smoothstep(0.05, 0.2, fw)); }
`;
const SURF = `
vec3 trSurf(vec3 c, vec3 p, vec3 n, float pat){
  float FH = ${FH.toFixed(2)};
  if (pat < 1.5) { // wallpaper: soft stripes + skirting + crown
    vec2 uv = vec2(abs(n.x) > 0.5 ? p.z : p.x, p.y);
    float fw = length(fwidth(uv));
    float ly = mod(p.y + 0.001, FH);
    float st = smoothstep(0.42, 0.5, abs(fract(uv.x * 1.25) - 0.5));
    c *= 1.0 - st * 0.06 * (1.0 - smoothstep(0.1, 0.4, fw));
    c *= 1.0 + trFbm(uv * 1.3, fw) * 0.1;
    float dot2 = step(0.82, trHash(floor(uv * 2.5))) * (1.0 - smoothstep(0.05, 0.25, fw));
    c = mix(c, c * 0.9, dot2 * 0.4);
    c = mix(c, vec3(0.32, 0.22, 0.16), step(ly, 0.32) * 0.75);
    c = mix(c, vec3(1.0, 0.98, 0.94), step(0.32, ly) * step(ly, 0.38));
    c = mix(c, c * 0.82, step(FH - 0.75, ly) * step(ly, FH - 0.6));
  } else if (pat < 2.5) { // floor: planks / tiles / carpet chosen per floor
    vec2 q = p.xz; float fw = length(fwidth(q));
    float fi = floor((p.y + 0.5) / FH);
    float kind = mod(fi * 5.0 + 1.0, 3.0);
    float nz = trFbm(q, fw);
    if (kind < 1.0) {
      float pl = q.y / 0.55; float pid = floor(pl);
      float seam = abs(fract(pl) - 0.5);
      float endS = fract(q.x / 3.2 + trHash(vec2(pid, 1.0)));
      c *= 0.9 + trHash(vec2(pid, 3.0)) * 0.2;
      c *= 1.0 + (trNoise(vec2(q.x * 0.7, q.y * 8.0)) - 0.5) * 0.22 * (1.0 - smoothstep(0.05, 0.3, fw)) + nz * 0.15;
      c = mix(c, c * 0.55, smoothstep(0.44, 0.49, seam) * 0.8);
      c = mix(c, c * 0.6, (1.0 - smoothstep(0.0, 0.015 + fw * 0.2, min(endS, 1.0 - endS))) * 0.7);
    } else if (kind < 2.0) {
      vec2 g = q / 1.1, id = floor(g), f = fract(g);
      float j = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
      c = mix(c, vec3(0.95, 0.94, 0.9), step(0.5, fract((id.x + id.y) * 0.5)) * 0.55);
      c *= 0.96 + trHash(id) * 0.08 + nz * 0.12;
      c = mix(c, c * 0.6, (1.0 - smoothstep(0.015, 0.04 + fw * 0.4, j)) * 0.7);
    } else {
      c *= 0.92 + nz * 0.25 + (trNoise(q * 9.0) - 0.5) * 0.12 * (1.0 - smoothstep(0.05, 0.2, fw));
      float edge = 1.0 - smoothstep(0.0, 0.25, 3.2 - abs(q.y - 0.0));
      c = mix(c, c * 0.75, step(abs(q.y + 0.6), 2.2) * step(2.0, abs(q.y + 0.6)));
    }
  } else if (pat < 3.5) { // glass: sky gradient + diagonal glint
    float g = smoothstep(-0.5, 1.5, fract(p.y / FH) * 2.0);
    c = mix(c * 0.75, c * 1.25, g);
    float d = fract((p.x * 0.7 + p.y * 0.7 + p.z * 0.7) * 0.35);
    c += vec3(0.5) * smoothstep(0.08, 0.0, abs(d - 0.5)) * 0.6;
  } else if (pat < 4.5) { // facade: panels + window rhythm on the outside walls
    vec2 uv = vec2(abs(n.x) > 0.5 ? p.z : p.x, p.y);
    float fw = length(fwidth(uv));
    vec2 g = vec2(uv.x / 1.75, uv.y / (FH * 0.5)); vec2 f = fract(g); vec2 id = floor(g);
    vec2 d = abs(f - vec2(0.5, 0.55));
    float win = step(d.x, 0.3) * step(d.y, 0.28);
    float frame = step(d.x, 0.36) * step(d.y, 0.34) - win;
    vec3 gl = mix(vec3(0.45, 0.62, 0.82), vec3(1.0, 0.85, 0.5), step(0.78, trHash(id)) * 0.8) * (0.85 + 0.3 * f.y);
    c *= 1.0 + trFbm(uv, fw) * 0.12;
    c = mix(c, vec3(0.96, 0.95, 0.92), frame * 0.8);
    c = mix(c, gl, win);
  } else if (pat < 5.5) { // road
    vec2 q = p.xz; float fw = length(fwidth(q));
    c *= 1.0 + trFbm(q, fw) * 0.25;
    float dash = step(abs(q.y - 11.0), 0.12) * step(0.5, fract(q.x / 4.0));
    c = mix(c, vec3(1.0, 0.9, 0.5), dash);
    float zebra = step(abs(q.x), 3.0) * step(0.5, fract(q.x / 1.0)) * step(abs(q.y - 11.0), 2.6);
    c = mix(c, vec3(0.95), zebra * 0.85);
  } else if (pat < 6.5) { // pavement
    vec2 q = p.xz; float fw = length(fwidth(q));
    vec2 g = q / 1.2, id = floor(g), f = fract(g);
    float j = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    c *= 0.95 + trHash(id) * 0.1 + trFbm(q, fw) * 0.15;
    c = mix(c, c * 0.72, (1.0 - smoothstep(0.02, 0.05 + fw * 0.4, j)) * 0.7);
  } else if (pat < 7.5) { // distant skyline windows
    vec2 uv = vec2(abs(n.x) > 0.5 ? p.z : p.x, p.y);
    vec2 g = uv / vec2(1.6, 2.2), id = floor(g), f = fract(g);
    float win = step(abs(f.x - 0.5), 0.26) * step(abs(f.y - 0.5), 0.26);
    float lit = step(0.7, trHash(id + floor(p.x * 0.1)));
    c = mix(c, mix(c * 0.7 + vec3(0.05, 0.08, 0.14), vec3(1.0, 0.85, 0.5), lit * uNight), win * (0.55 + uNight * 0.4));
  } else { // roof membrane
    vec2 q = p.xz; float fw = length(fwidth(q));
    c *= 1.0 + trFbm(q * 1.5, fw) * 0.18;
    c = mix(c, c * 0.8, step(0.47, abs(fract(q.x / 2.0) - 0.5)) * 0.6);
  }
  return c;
}`;

export function createView(canvas) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene();
  const HOR = new T.Color('#ffe1bf');
  scene.fog = new T.Fog(HOR, 90, 260);
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 600);
  const shared = { uTime: { value: 0 } };
  const uNight = { value: 0 };
  const uBurn = { value: new Float32Array(16) };

  // ── sky ──
  const skyU = { uTop: { value: new T.Color('#4aa8ff') }, uHor: { value: HOR }, uSunC: { value: new T.Color('#ffd59a') }, uNight, uTime: shared.uTime };
  const sky = new T.Mesh(
    new T.SphereGeometry(500, 32, 16),
    new T.ShaderMaterial({
      uniforms: skyU,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunC; uniform float uNight; uniform float uTime; varying vec3 vDir;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, -0.2, 1.0);
          vec3 c = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
          float sun = max(dot(d, normalize(vec3(-0.55, 0.35, -0.75))), 0.0);
          c += uSunC * (pow(sun, 80.0) * 0.9 + pow(sun, 6.0) * 0.22);
          float cl = smoothstep(0.55, 0.8, sin(d.x * 9.0 + uTime * 0.02) * 0.5 + sin(d.z * 7.0 + d.x * 3.0) * 0.5) * smoothstep(0.05, 0.2, h) * (1.0 - smoothstep(0.35, 0.6, h));
          c = mix(c, mix(vec3(1.0, 0.97, 0.93), uSunC, 0.35), cl * 0.35 * (1.0 - uNight * 0.6));
          if (uNight > 0.0) {
            vec2 g = vec2(atan(d.z, d.x) * 60.0, d.y * 90.0);
            vec2 id = floor(g); float s = h21(id);
            float st = step(0.985, s) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * (0.6 + 0.4 * sin(uTime * 3.0 + s * 40.0));
            c += vec3(1.0, 0.95, 0.85) * st * uNight * smoothstep(0.15, 0.4, h);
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
            vec3 top = vec3(0.25,0.5,0.95), hor = vec3(0.95,0.88,0.82), gnd = vec3(0.55,0.5,0.46);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, normalize(vec3(-0.55,0.75,0.5))), 0.0); c += vec3(1.0,0.9,0.7) * (pow(s, 30.0) * 1.4 + pow(s, 4.0) * 0.15);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.3;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#ffe0b0', 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const rim = new T.DirectionalLight('#bfe0ff', 1.3);
  const hemi = new T.HemisphereLight('#cfe6ff', '#8a6a5a', 0.42);
  scene.add(sun, sun.target, rim, rim.target, hemi);
  // fire light (two warm points that follow the nearest burning floors)
  const fireL = [new T.PointLight('#ff8a3a', 0, 22, 1.4), new T.PointLight('#ff6a2a', 0, 22, 1.4)];
  fireL.forEach((l) => scene.add(l));

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.045, '#1c2440');
  const surf = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
  surf.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uNight;
    sh.uniforms.uBurn = uBurn;
    sh.vertexShader = 'attribute float flap; varying float vPat; varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPat = flap; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader =
      'uniform float uNight; uniform float uBurn[16]; varying float vPat; varying vec3 vWp; varying vec3 vWn;\n' +
      NOISE +
      SURF +
      '\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
if (vPat > 0.5) diffuseColor.rgb = trSurf(diffuseColor.rgb, vWp, normalize(vWn), vPat);
int bfi = int(clamp(floor((vWp.y + 0.37) / ${FH.toFixed(2)}), 0.0, 15.0));
float burnK = uBurn[bfi];
float isGlass = step(2.5, vPat) * step(vPat, 3.5);
float scorch = burnK * (0.55 + 0.45 * trNoise(vWp.xy * 1.7 + vWp.zx));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.07, 0.06), scorch * 0.8 * (1.0 - isGlass));`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.42, 0.08) * burnK * (isGlass * 2.2 + 0.25 * (1.0 - isGlass) * step(0.7, trNoise(vWp.xy * 3.0 + uNight)));');
  };
  surf.customProgramCacheKey = () => 'trsurf';
  const add = (g, mat = toy, line = ink, parent = scene, shadow = true) => {
    const m = new T.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    if (line && g.attributes.outlineNormal) m.add(new T.Mesh(g, line));
    return m;
  };
  const dmy = new T.Object3D();
  const cc = new T.Color();
  function scatter(g, list, { line = ink, cast = true, color, parent = scene, mat = toy } = {}) {
    const mesh = new T.InstancedMesh(g, mat, Math.max(1, list.length));
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y, o.z);
      dmy.rotation.set(o.rx || 0, o.r || 0, o.rz || 0);
      dmy.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(color ? color(o, i) : '#ffffff'));
    });
    mesh.count = list.length;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (line && g.attributes.outlineNormal) {
      const o = new T.InstancedMesh(g, line, Math.max(1, list.length));
      o.instanceMatrix = mesh.instanceMatrix;
      o.count = list.length;
      parent.add(o);
    }
    return mesh;
  }
  const rndS = (seed) => {
    let a = seed | 0 || 1;
    return () => ((a = (a * 16807) % 2147483647) / 2147483647);
  };

  // ── static world: street, city, plaza ──
  const world = new T.Group();
  scene.add(world);
  {
    const P = [];
    P.push(['box', [0, -0.55, 4], [240, 0.5, 120], '#5a5e6a', [0, 0, 0], 5]); // road
    P.push(['box', [0, -0.3, -2], [60, 0.2, 18], '#d8d2c8', [0, 0, 0], 6]); // pavement around the tower
    P.push(['box', [0, -0.3, 22], [240, 0.2, 10], '#d8d2c8', [0, 0, 0], 6]);
    P.push(['box', [0, -0.18, 6.4], [60, 0.14, 0.4], '#f4f0e8']); // kerb
    P.push(['box', [0, -0.18, 17.2], [240, 0.14, 0.4], '#f4f0e8']);
    world.add(add(merge(P), surf, null, world, false));
    // skyline
    const rnd = rndS(77);
    const list = [];
    for (let i = 0; i < 120; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const back = rnd() < 0.55;
      const x = back ? (rnd() - 0.5) * 220 : side * (24 + rnd() * 90);
      const z = back ? -30 - rnd() * 80 : -20 + rnd() * 30;
      const w = 7 + rnd() * 9;
      if (Math.abs(x - PLAZA_X) < 34 + w && z > -36) continue;
      list.push({ x, z, w, d: 6 + rnd() * 8, h: 16 + rnd() * (back ? 70 : 40), c: ['#c8b8d8', '#a8c0d8', '#e0c8b0', '#b8d0c0', '#d8c0c8'][i % 5] });
    }
    const parts = list.map((o) => ['box', [o.x, o.h / 2 - 0.4, o.z], [o.w, o.h, o.d], o.c, [0, 0, 0], 7]);
    list.forEach((o) => parts.push(['box', [o.x, o.h + 0.2, o.z], [o.w + 0.4, 0.5, o.d + 0.4], '#f4efe8']));
    add(merge(parts), surf, null, world, false);
    // street trees & lamps on the far pavement
    const trees = [];
    for (let i = -6; i <= 6; i++) if (Math.abs(i) > 0) trees.push({ x: i * 7.5 + 2, y: -0.2, z: 21.5, s: 0.9 + ((i * 7) % 3) * 0.1 });
    scatter(merge([['cyl', [0, 0.9, 0], [0.16, 1.8, 0.16], '#8a5a3a'], ['ball', [0, 2.4, 0], [1.1, 1.0, 1.1], '#5cc05a'], ['ball', [0.4, 2.9, 0.2], [0.7, 0.6, 0.7], '#7ad868']]), trees, { parent: world });
  }
  // the hero plaza (start screen)
  const plaza = new T.Group();
  scene.add(plaza);
  plaza.position.x = PLAZA_X;
  let statue = null;
  const statueRoot = new T.Group();
  plaza.add(statueRoot);
  statueRoot.position.set(-2.5, 0, -8);
  {
    const P = [];
    P.push(['disc', [0, -0.25, -3], [16, 0.5, 16], '#e8dcc8', [0, 0, 0], 6]);
    P.push(['disc', [0, -0.05, -3], [9, 0.12, 9], '#f6efe2']);
    P.push(['cyl', [-2.5, 0.6, -8], [1.5, 1.3, 1.5], '#d8ccb8']);
    P.push(['cyl', [-2.5, 1.3, -8], [1.3, 0.2, 1.3], '#efe6d6']);
    P.push(['rbox', [-2.5, 0.65, -6.5], [1.5, 0.5, 0.06], '#ffd25a']);
    for (let k = 0; k < 7; k++) {
      const a = -1.1 + k * 0.37;
      const x = Math.sin(a) * 11,
        z = -3 - Math.cos(a) * 11;
      P.push(['cyl', [x, 2.8, z], [0.08, 5.6, 0.08], '#f4f4f4']);
      P.push(['box', [x + 0.45, 4.6, z], [0.85, 1.7, 0.05], ['#ff5a6a', '#ffcf3a', '#4ab0ff', '#7ad868', '#c08aff', '#ff9a3a', '#4ad8c8'][k], [0, -a, 0]]);
    }
    add(merge(P), surf, ink, plaza);
    const trees = [];
    for (let k = 0; k < 10; k++) trees.push({ x: (k % 2 ? 1 : -1) * (9 + (k % 3) * 2.5), y: 0, z: -2 - k * 1.4, s: 1 + (k % 3) * 0.2 });
    scatter(merge([['cyl', [0, 0.9, 0], [0.16, 1.8, 0.16], '#8a5a3a'], ['ball', [0, 2.4, 0], [1.1, 1.0, 1.1], '#5cc05a'], ['ball', [0.4, 2.9, 0.2], [0.7, 0.6, 0.7], '#7ad868']]), trees, { parent: plaza });
  }
  // crowd: street (grows as you rescue) + plaza fans (grow with your total)
  const CROWD_N = 160;
  const crowdGeos = [0, 1, 2, 3].map((v) => crowdGeo(v));
  const crowdSets = crowdGeos.map((g) => {
    const m = new T.InstancedMesh(g, toy, CROWD_N / 4);
    m.count = 0;
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    for (let i = 0; i < CROWD_N / 4; i++) m.setColorAt(i, cc.set(['#ff7a6a', '#6ab8ff', '#ffd25a', '#8ad86a', '#c89aff', '#ff9ad0', '#5ad8c8', '#ffffff'][(i * 3 + 1) % 8]));
    return { m };
  });
  const crowdSpots = [];
  {
    const rnd = rndS(5);
    // street crowd behind the barriers: in front of the tower and beside it
    for (let i = 0; i < CROWD_N; i++) {
      let x, z;
      if (i % 3 === 0) {
        x = (rnd() - 0.5) * 30;
        z = 8.5 + rnd() * 4.5;
      } else {
        const s = i % 3 === 1 ? -1 : 1;
        x = s * (13.5 + rnd() * 7);
        z = -1 + rnd() * 12;
      }
      crowdSpots.push({ x, z, r: Math.atan2(-x * 0.3, 10) + (rnd() - 0.5) * 0.4, ph: rnd() * 6, s: 0.95 + rnd() * 0.2 });
    }
  }
  const fanSpots = [];
  {
    const rnd = rndS(9);
    for (let i = 0; i < CROWD_N; i++) {
      const a = (rnd() - 0.5) * 2.6,
        rr = 5.5 + rnd() * 5;
      fanSpots.push({ x: Math.sin(a) * rr, z: -9 + Math.cos(a) * rr * 0.35 - 1.5 + (i % 2) * 0.6 - (Math.abs(Math.sin(a) * rr + 2.5) < 1.8 ? 2.5 : 0), r: Math.atan2(-Math.sin(a), 0.6), ph: rnd() * 6, s: 0.95 + rnd() * 0.2 });
    }
  }
  // Flush, unlit landing strips stay readable in smoke. The ladder moves with the truck.
  const landing = new T.Group();
  scene.add(landing);
  const markers = new Map();
  function paintExits(r) {
    landing.visible=r.phase==='play';
    if(!landing.visible) return;
    for(const m of markers.values()) m.visible=false;
    for(let f=Math.max(0,r.hero.f-1);f<=Math.min(r.N,r.hero.f+1);f++){
      for(const via of exitsOn(r,f)){
        const key=via+f;
        let m=markers.get(key);
        if(!m){
          const roof=via==='heli', side=via==='bag'?-1:1;
          const w=roof?PAD_HALF*2:HW-WINDOW_X;
          const x=roof?HELI_X:side*(WINDOW_X+w/2);
          const color=exitInfo[via].color;
          const parts=[['box',[x,.07,LANE],[w,.065,2.42],color]];
          for(const t of [-1,1]){
            parts.push(['box',[x,.11,LANE+t*1.12],[w,.035,.095],'#ffffff']);
            if(!roof) parts.push(['box',[side*(HW-.085),2.28,1.8+t*1.16],[.14,2.88,.13],color]);
          }
          if(!roof){
            for(const y of [.87,3.62]) parts.push(['box',[side*(HW-.09),y,1.8],[.16,.16,2.5],color]);
            for(const t of [-1,1]) parts.push(['box',[x,.12,LANE+t*.19],[.55,.035,.145],'#ffffff',[0,t*side*.68,0]]);
          } else {
            for(const t of [-1,1]) parts.push(['box',[x+t*.48,.12,LANE],[.22,.035,1.46],'#ffffff']);
            parts.push(['box',[x,.12,LANE],[1,.035,.22],'#ffffff']);
          }
          m=new T.Mesh(merge(parts),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
          m.position.y=f*FH;
          landing.add(m);markers.set(key,m);
        }
        m.visible=true;
      }
    }
  }

  // barriers + fire truck + airbag + helicopter
  const street = new T.Group();
  scene.add(street);
  {
    const P = [];
    for (let k = 0; k < 9; k++) P.push(['rbox', [-12 + k * 3, 0.25, 7.6], [2.6, 0.18, 0.12], k % 2 ? '#ffffff' : '#ff4a3a'], ['rbox', [-12 + k * 3 - 1.1, 0.0, 7.6], [0.1, 0.6, 0.4], '#4a4a56'], ['rbox', [-12 + k * 3 + 1.1, 0.0, 7.6], [0.1, 0.6, 0.4], '#4a4a56']);
    add(merge(P), toy, ink, street);
  }
  const truck = new T.Group();
  street.add(truck);
  truck.position.set(12.2, -0.2, 3.2);
  add(
    merge([
      ['rbox', [0, 1.1, 0], [3.2, 1.6, 7.0], '#e8343a'],
      ['rbox', [0, 2.15, 2.4], [3.0, 1.0, 2.0], '#e8343a'],
      ['rbox', [0, 2.2, 3.35], [2.7, 0.7, 0.1], '#9fd8ff', [0, 0, 0], 3],
      ['rbox', [0, 1.95, -0.6], [3.25, 0.2, 5.4], '#ffffff'],
      ['rbox', [0, 0.95, 3.52], [2.6, 0.3, 0.1], '#c8ccd4'],
      ...[-1, 1].flatMap((s) => [-2.3, 2.3].map((z) => ['wheel', [s * 1.6, 0.45, z], [0.5, 0.9, 0.9], '#2a2a32'])),
      ['rbox', [0, 2.75, 2.4], [1.2, 0.25, 0.4], '#4ab0ff'],
      ['cyl', [0, 2.2, -1.2], [0.6, 0.5, 0.6], '#c8ccd4'],
    ]),
    toy,
    ink,
    truck,
  );
  const ladderPivot = new T.Group();
  truck.add(ladderPivot);
  ladderPivot.position.set(0, 2.5, -1.2);
  const ladderGeo = (() => {
    const P = [];
    for (const s of [-1, 1]) P.push(['rbox', [s * 0.45, 0.5, 0], [0.12, 1, 0.14], '#d8dce4']);
    for (let k = 0; k < 10; k++) P.push(['rbox', [0, 0.05 + k * 0.1, 0], [0.9, 0.025, 0.06], '#ffcf3a']);
    return merge(P);
  })();
  const ladderMesh = add(ladderGeo, toy, ink, ladderPivot);
  let ladderLen = 6,
    ladderAim = 2;
  const airbag = add(
    merge([
      ['rbox', [0, 0.8, 0], [4.6, 1.6, 5.2], (x, y, z) => (Math.floor((x + 3) * 1.4) % 2 ? '#ffcf3a' : '#ff6a3a')],
      ['rbox', [0, 1.62, 0], [4.2, 0.12, 4.8], '#fff2c8'],
      ['rbox', [0, 1.65, 0], [1.6, 0.06, 1.6], '#ff4a3a'],
    ]),
    toy,
    ink,
    street,
  );
  airbag.position.set(-11.4, -0.2, 2.0);
  const heli = new T.Group();
  scene.add(heli);
  heli.scale.setScalar(0.62);
  const heliBody = add(
    merge([
      ['ball', [0, 0, 0], [1.6, 1.3, 2.4], '#ff5a4a'],
      ['ball', [0, 0.15, 1.35], [1.25, 0.95, 1.2], '#9fdcff', [0, 0, 0], 3],
      ['rbox', [0, -0.2, -3.2], [0.4, 0.4, 3.0], '#ff5a4a'],
      ['rbox', [0, 0.5, -4.6], [0.12, 1.2, 0.8], '#ffffff'],
      ['rbox', [0, -1.5, 0], [0.18, 0.12, 3.4], '#5a5a66'],
      ...[-1, 1].flatMap((s) => [['rbox', [s * 1.1, -1.7, 0], [0.16, 0.16, 3.6], '#4a4a56'], ['rbox', [s * 0.8, -1.3, 0.8], [0.12, 0.6, 0.12], '#4a4a56'], ['rbox', [s * 0.8, -1.3, -0.8], [0.12, 0.6, 0.12], '#4a4a56']]),
      ['rbox', [0, 0.1, -0.1], [3.25, 0.35, 0.5], '#ffffff'],
      ['cyl', [0, 1.35, 0], [0.18, 0.5, 0.18], '#4a4a56'],
    ]),
    toy,
    ink,
    heli,
  );
  heliBody.rotation.y = Math.PI / 2;
  const rotor = add(merge([['rbox', [0, 0, 0], [9, 0.08, 0.35], '#3a3a46'], ['rbox', [0, 0, 0], [0.35, 0.08, 9], '#3a3a46']]), toy, null, heli);
  rotor.position.y = 1.62;
  const ropeGeo = (() => {
    const P = [];
    for (const s of [-1, 1]) P.push(['box', [s * 0.32, -0.5, 0], [0.05, 1, 0.05], '#e8d8b8']);
    for (let k = 0; k < 8; k++) P.push(['rbox', [0, -0.06 - k * 0.125, 0], [0.7, 0.04, 0.08], '#c8834a']);
    return merge(P);
  })();
  const rope = add(ropeGeo, toy, ink, heli);
  rope.position.set(0.6, -1.4, 0);
  rope.scale.y = 6.6;

  // ── building (rebuilt per round) ──
  let bld = null,
    curR = null,
    floors = [],
    debrisMesh = [],
    props = null;
  const roofGroup = new T.Group();
  scene.add(roofGroup);
  function disposeTree(o) {
    o.traverse((m) => {
      if (m.material?.userData.badge) m.material.dispose();
      if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose();
    });
  }
  function buildBuilding(r) {
    if (bld) {
      scene.remove(bld);
      disposeTree(bld);
    }
    curR = r;
    uBurn.value.fill(0);
    bld = new T.Group();
    scene.add(bld);
    const th = THEMES[r.B.theme];
    const rnd = rndS(r.bi * 101 + 3);
    floors = [];
    for (let f = 0; f <= r.N; f++) {
      const g = new T.Group();
      bld.add(g);
      const P = floorParts(r, f, th, rnd);
      // per-floor civilian props: crib, cat cabinet
      for (const c of r.civs)
        if (c.f === f) {
          if (c.kind === 'baby' && c.deb < 0 && !c.ledge) P.push(['rbox', [c.x, f * FH + 0.35, CLANE - 0.1], [1.0, 0.1, 0.7], '#ffffff'], ...[-1, 1].flatMap((s) => [['rbox', [c.x + s * 0.48, f * FH + 0.4, CLANE - 0.1], [0.06, 0.8, 0.7], '#ffd2e0'], ['rbox', [c.x, f * FH + 0.55, CLANE - 0.1 + s * 0.33], [1.0, 0.06, 0.06], '#ffd2e0']]));
          if (c.shelf) P.push(['rbox', [c.x, f * FH + 0.7, -0.1], [1.1, 1.4, 0.8], '#b8834a'], ['rbox', [c.x, f * FH + 1.43, -0.1], [1.2, 0.08, 0.9], '#9a6a3a'], ['rbox', [c.x - 0.26, f * FH + 0.75, 0.31], [0.45, 1.2, 0.03], '#d0a070'], ['rbox', [c.x + 0.26, f * FH + 0.75, 0.31], [0.45, 1.2, 0.03], '#d0a070']);
        }
      const geo = merge(P);
      const m = new T.Mesh(geo, surf);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      const line = new T.Mesh(geo, ink);
      g.add(line);
      // soot (darkens a floor while it burns out) and the collapse warning glow
      const soot = new T.Mesh(new T.BoxGeometry(2 * HW, FH - 0.4, DEPTH - 0.4), new T.MeshBasicMaterial({ color: '#1a0a06', transparent: true, opacity: 0, depthWrite: false }));
      soot.position.set(0, f * FH + FH / 2 - 0.2, 0);
      soot.visible = false;
      soot.renderOrder = 2;
      g.add(soot);
      const warn = new T.Mesh(new T.BoxGeometry(2 * HW + 0.9, 0.42, DEPTH + 0.1), new T.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: 0, depthWrite: false }));
      warn.position.set(0, f * FH - 0.18, 0);
      warn.visible = false;
      g.add(warn);
      let shell = null;
      if (f < r.N && f > 0) {
        const C = [];
        const ch = ['#6a5048', '#56403a', '#7a6050'];
        for (const sx of [-1, 1]) {
          C.push(['box', [sx * (HW + 0.2), f * FH + FH / 2 - 0.2, -0.3], [0.4, FH - 0.2, DEPTH - 0.6], ch[0]]);
          C.push(['box', [sx * (HW + 0.2), f * FH + FH / 2 - 0.2, ZF - 0.05], [0.5, FH - 0.2, 0.2], ch[1]]);
          C.push(['box', [sx * 5.2, f * FH - 0.6, 0.4], [3.2, 0.25, 0.4], ch[2], [0, 0.3, sx * 0.5]]);
        }
        C.push(['box', [0, f * FH + FH / 2 - 0.2, -ZF - 0.15], [2 * HW + 0.8, FH - 0.2, 0.3], ch[1]]);
        C.push(['box', [0, f * FH - 0.18, ZF + 0.02], [2 * HW + 0.8, 0.36, 0.1], ch[2]]);
        for (let k = 0; k < 6; k++) C.push(['box', [-6 + k * 2.4, f * FH - 0.3, -2 + (k % 3)], [1.6, 0.15, 0.3], ch[k % 3], [0.3, k, 0.4]]);
        shell = new T.Mesh(merge(C), toy);
        shell.visible = false;
        bld.add(shell);
      }
      floors.push({ g, soot, warn, shell, fall: 0, vy: 0, done: false });
    }
    // roof: parapet, heli pad, water tank, vents (+ antenna / crane per building)
    const y = r.N * FH;
    const R = roofParts(r, th);
    const roof = new T.Mesh(merge(R), surf);
    roof.castShadow = roof.receiveShadow = true;
    bld.add(roof);
    bld.add(new T.Mesh(roof.geometry, ink));
    // debris piles
    debrisMesh = r.debris.map((d) => {
      const g = add(
        merge([
          ['rbox', [0, 0.35, 0], [0.9, 0.7, 1.6], '#8a7a6a', [0, 0.2, 0.1]],
          ['rbox', [0.1, 0.9, 0.2], [1.6, 0.22, 0.3], '#6a4a3a', [0, 0.3, 0.5]],
          ['rbox', [-0.2, 1.1, -0.3], [1.4, 0.2, 0.28], '#7a5a3a', [0.2, -0.4, -0.6]],
          ['rbox', [0.2, 0.25, 0.7], [0.6, 0.5, 0.6], '#a89888', [0.3, 0.5, 0]],
          ['rbox', [-0.25, 0.25, -0.7], [0.5, 0.45, 0.5], '#9a8a7a', [0.2, 0.9, 0.2]],
        ]),
        toy,
        ink,
        bld,
      );
      g.position.set(d.x, d.f * FH, LANE - 0.3);
      return g;
    });
    // gas pipes along the back of their floors
    for (const p of r.pipes) {
      const g = add(merge([['cyl', [0, 0, 0], [0.16, 2.6, 0.16], '#ffcf3a', [0, 0, Math.PI / 2]], ['cyl', [0, 0, 0.2], [0.2, 0.3, 0.2], '#e8343a', [Math.PI / 2, 0, 0]], ['cyl', [0, 1.6, 0], [0.12, 3.2, 0.12], '#ffcf3a']]), toy, ink, bld);
      g.position.set(p.x, p.f * FH + 0.9, -1.5);
    }
    // the hotel elevator shaft doors
    if (r.B.hazard === 'elevator')
      for (let f = 0; f < r.N; f++) {
        const g = add(merge([['rbox', [0, 1.4, 0], [2.0, 2.8, 0.1], '#c8a050'], ['rbox', [-0.48, 1.3, 0.06], [0.9, 2.5, 0.04], '#d8dce4'], ['rbox', [0.48, 1.3, 0.06], [0.9, 2.5, 0.04], '#d8dce4'], ['rbox', [0, 2.95, 0.06], [0.6, 0.2, 0.04], '#3a3a46']]), toy, ink, floors[f].g);
        g.position.set(ELEV_X, f * FH, -ZF + 0.1);
      }
    // per-round dynamic objects
    heli.position.set(HELI_X - 0.37, y + 5.2, -1.2);
    ladderAim = r.ladderF;
    ladderLen = 0;
    crowdN = 0;
    buildCivs(r);
  }
  const elevCar = add(merge([['rbox', [0, 1.5, 0], [2.0, 3.0, 2.0], '#c8a050'], ['rbox', [0, 1.5, 1.01], [1.6, 2.6, 0.04], '#ffe8a8'], ['cyl', [0, 4.5, 0], [0.04, 3, 0.04], '#3a3a46']]), toy, ink);
  elevCar.visible = false;
  const hook = add(merge([['box', [0, 6, 0], [0.06, 12, 0.06], '#3a3a46'], ['rbox', [0, 0, 0], [0.9, 0.9, 0.9], '#ffcf3a'], ['torus', [0, -0.75, 0], [0.4, 0.4, 0.6], '#5a5a66']]), toy, ink);
  hook.visible = false;
  const crane = add(merge([['box', [0, 10, 0], [0.8, 20, 0.8], (x, y) => (Math.floor(y * 1.2) % 2 ? '#ffcf3a' : '#3a3a46')], ['box', [-8, 20, 0], [20, 0.7, 0.7], '#ffcf3a'], ['rbox', [3, 19.3, 0], [2, 1.4, 1.4], '#ffcf3a']]), toy, ink);
  crane.visible = false;

  // Shared effects use the existing power events and never affect collisions.
  const fx = new T.Group();
  scene.add(fx);
  const pulseRings = Array.from({length:3}, () => {
    const mesh = new T.Mesh(new T.TorusGeometry(1,.028,6,64), new T.MeshBasicMaterial({
      transparent:true, depthWrite:false, toneMapped:false
    }));
    fx.add(mesh);
    return mesh;
  });
  const arc = new T.Group();
  fx.add(arc);
  const boltGeo = new T.BoxGeometry(1,1,1);
  const boltMat = new T.MeshBasicMaterial({color:0xeaffff, toneMapped:false});
  for(let k=0;k<16;k++){
    const bolt = new T.Mesh(boltGeo,boltMat);
    const x=j=>Math.sin(j*2.4)*.39;
    const dx=x(k+1)-x(k);
    bolt.position.set((x(k)+x(k+1))*.5,1.9+k*.53,0);
    bolt.rotation.z=-Math.atan2(dx,.53);
    bolt.scale.set(.105,Math.hypot(dx,.53)+.06,.1);
    arc.add(bolt);
  }
  const strikePoint=new T.Vector3();
  let cast=0;
  function pulse(h,y) {
    cast=1;
    fx.position.set(h.x,y,LANE);
    arc.visible=h.i===0;
    pulseRings.forEach((m,j)=>m.material.color.set(
      h.i===4?['#ef253c','#ffffff','#387aff'][j]:
      j===1?'#ffffff':['#48cfff','#44ecff','#9eff27','#6cff81','#ffffff','#ff9730','#60edff','#ffdb32'][h.i]));
  }
  function animatePulse(h,W,dt) {
    cast=Math.max(0,cast-dt*1.12);
    fx.visible=cast>0;
    if(!fx.visible) return;
    const p=1-cast;
    if([1,3,4,5,6,7].includes(h.i)) fx.position.set(W.x,W.y,W.z);
    arc.rotation.y=p*12;
    if(h.i===0) {
      heroes[0].arms[1].localToWorld(strikePoint.set(0,-.78,.61));
      arc.position.copy(strikePoint).sub(fx.position);
      arc.position.y-=1.9;
    }
    arc.visible=h.i===0 && p<.62;
    arc.scale.x=.92+.28*Math.sin(p*46);
    pulseRings.forEach((m,j)=>{
      const t=Math.max(0,p-j*.08);
      m.visible=t>0;
      m.material.opacity=cast**.6;
      m.rotation.set(Math.PI/2,0,0);
      let rad=.5+4*t;
      m.position.y=.14+j*.09;
      if(h.i===1 || h.i===4){
        rad=1.55+Math.sin(t*6)*.33;
        m.position.y=1.39;
        m.rotation.set(j*.98,t*5+j*.65,t*3);
      } else if(h.i===3 || h.i===6 || h.i===7){
        rad=1.05+t*(h.i===6?2:.55);
        m.rotation.x+=Math.sin(j+t*7)*.24;
        m.position.y=.2+3.7*t;
      } else if(h.i===5) {
        m.position.y=-3*t;
        rad=.3+t*1.7;
      }
      m.scale.setScalar(rad);
    });
  }
  // ── characters ──
  const heroes = HEROES.map((_, i) => {
    const h = makeHero(i);
    h.root.visible = false;
    scene.add(h.root);
    h.sway = { x: 0, z: 0, vx: 0, vz: 0, lvx: 0 };
    h.blink = 0;
    h.punch = 0;
    return h;
  });
  // the plaza statue (bronze copy of your hero)
  function setStatue(i, total) {
    if (statue) {
      statueRoot.remove(statue.root);
      disposeTree(statue.root);
    }
    statue = makeHero(i, true);
    statueRoot.add(statue.root);
    const sc = 1.05 + Math.min(0.6, total / 300);
    statue.root.scale.setScalar(sc);
    statue.root.position.y = 1.4;
    statue.arms[1].rotation.x = -2.9;
    statue.arms[1].rotation.z = -0.3;
    statue.arms[0].rotation.z = 0.25;
    statue.legs[0].rotation.x = -0.2;
    if (statue.cape) statue.cape.rotation.x = 0.35;
  }

  // civilians
  let civs = [];
  const civPool = new T.Group();
  scene.add(civPool);
  function mkCiv(c) {
    const geo = civGeo(c.kind, c.id % 7);
    const g = new T.Group();
    const body = add(geo.body, toy, null, g);
    const arms = add(geo.arms, toy, null, g);
    body.receiveShadow = false;
    arms.position.y = geo.sh;
    civPool.add(g);
    return { c, g, body, arms, geo, anim: null, ph: Math.random() * 6, done: false, fade: 1 };
  }
  function buildCivs(r) {
    for (const o of civs) civPool.remove(o.g);
    civs = r.civs.map(mkCiv);
  }
  function civObj(c) {
    let o = civs[c.id];
    if (!o) {
      o = civs[c.id] = mkCiv(c);
    }
    return o;
  }

  // ── fire: gradient flame sheets (billboards), glow decals, soft rolling smoke, embers ──
  // one instanced quad per flame / smoke puff; aD = (phase, unused, alpha, unused)
  const BB_VERT = (anchor) => `attribute vec4 aD; varying vec2 vUv; varying vec4 vD;
    void main(){ vUv = uv; vD = aD;
      vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
      vec4 mv = viewMatrix * vec4(c, 1.0);
      float a = aD.w; vec2 q = position.xy + vec2(0.0, ${anchor});
      mv.xy += vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)) * vec2(sx, sy);
      gl_Position = projectionMatrix * mv; }`;
  const BB_NOISE = `float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  const flameMat = new T.ShaderMaterial({
    uniforms: { uTime: shared.uTime },
    transparent: true,
    depthWrite: false,
    vertexShader: BB_VERT('0.5'),
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec4 vD; ${BB_NOISE}
      void main(){
        float t = uTime * 2.6 + vD.x * 13.0;
        float y = vUv.y;
        float wob = (bn(vec2(y * 3.0 - t * 1.4, vD.x * 9.0)) - 0.5) * 0.34 * y;
        float w = 0.5 * pow(1.0 - y, 0.75) + 0.03;
        float x = (vUv.x - 0.5 - wob) / w;
        float edge = 0.62 + 0.3 * bn(vec2(vUv.x * 5.0 + vD.x, y * 4.0 - t * 2.2));
        float a = (1.0 - smoothstep(edge, 1.0, abs(x))) * smoothstep(0.0, 0.06, y) * (1.0 - smoothstep(0.7, 1.0, y + bn(vec2(vUv.x * 3.0, t)) * 0.15));
        vec3 col = mix(vec3(1.0, 0.93, 0.45), vec3(1.0, 0.52, 0.1), smoothstep(0.08, 0.5, y));
        col = mix(col, vec3(0.86, 0.16, 0.06), smoothstep(0.5, 0.95, y));
        float core = (1.0 - smoothstep(0.0, 0.5, abs(x))) * (1.0 - smoothstep(0.15, 0.55, y));
        col = mix(col, vec3(1.0, 1.0, 0.82), core * 0.8);
        gl_FragColor = vec4(col, clamp(a * vD.z, 0.0, 1.0));
      }`,
  });
  const quad = new T.PlaneGeometry(1, 1);
  const FLN = 240;
  const flameGeo = quad.clone();
  const flameD = new T.InstancedBufferAttribute(new Float32Array(FLN * 4), 4);
  flameGeo.setAttribute('aD', flameD);
  const flames = new T.InstancedMesh(flameGeo, flameMat, FLN);
  flames.frustumCulled = false;
  flames.renderOrder = 4;
  scene.add(flames);
  const jetMat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 40, 2, 32, 40, 32);
    gr.addColorStop(0, 'rgba(255,190,90,1)');
    gr.addColorStop(0.5, 'rgba(255,110,40,0.5)');
    gr.addColorStop(1, 'rgba(255,60,20,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const glowMat = new T.MeshBasicMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const glows = Array.from({ length: 4 }, () => {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), glowMat);
    m.visible = false;
    scene.add(m);
    return m;
  });
  // the fire line on the floor: an orange light band under the flames
  const bandMat = glowMat.clone();
  bandMat.opacity = 0.9;
  const bands = Array.from({ length: 4 }, () => {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), bandMat);
    m.visible = false;
    m.renderOrder = 3;
    scene.add(m);
    return m;
  });
  const SMN = 150;
  const smokeMat = new T.ShaderMaterial({
    uniforms: { uTime: shared.uTime },
    transparent: true,
    depthWrite: false,
    vertexShader: BB_VERT('0.0'),
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec4 vD; ${BB_NOISE}
      void main(){
        vec2 p = vUv - 0.5;
        float n = bn(vUv * 3.0 + vD.x * 7.0 + uTime * 0.12) * 0.6 + bn(vUv * 7.0 - vD.x * 3.0 - uTime * 0.2) * 0.4;
        float d = length(p) * 2.0;
        float a = (1.0 - smoothstep(0.25 + n * 0.35, 1.0, d)) * vD.z;
        vec3 col = mix(vec3(0.2, 0.18, 0.2), vec3(0.5, 0.47, 0.5), clamp(vUv.y * 0.8 + n * 0.5 - 0.2, 0.0, 1.0));
        gl_FragColor = vec4(col * (vD.y > 0.5 ? 2.2 : 1.0), a);
      }`,
  });
  const smokeGeo = quad.clone();
  const smokeD = new T.InstancedBufferAttribute(new Float32Array(SMN * 4), 4);
  smokeGeo.setAttribute('aD', smokeD);
  const smoke = new T.InstancedMesh(smokeGeo, smokeMat, SMN);
  smoke.frustumCulled = false;
  smoke.renderOrder = 5;
  scene.add(smoke);
  const puffs = Array.from({ length: SMN }, () => ({ life: 0 }));
  let puffNext = 0;
  function puff(x, y, z, s, vy = 1.4, vz = 0.3, life = 3, col) {
    const p = puffs[puffNext];
    puffNext = (puffNext + 1) % SMN;
    Object.assign(p, { x, y, z, s, vx: (Math.random() - 0.5) * 0.4, vy, vz, life, max: life, light: col ? 1 : 0, ph: Math.random() * 10, spin: (Math.random() - 0.5) * 0.8 });
  }
  puff(0, -99, 0, 0.01, 0, 0, 0.01);

  // particles
  const PN = 420;
  const pMesh = new T.InstancedMesh(merge([['box', [0, 0, 0], [1, 1, 1], '#ffffff']]), new T.MeshBasicMaterial({ toneMapped: false }), PN);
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
      Object.assign(p, { x, y, z, vx: Math.cos(a) * speed * (0.4 + e), vy: speed * up * (0.5 + Math.random()), vz: Math.sin(a) * speed * (0.4 + e) * 0.6, life: life * (0.7 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.6), grav, rx: Math.random() * 6, flat });
      pMesh.setColorAt(idx, cc.set(Array.isArray(color) ? color[i % color.length] : color));
    }
    pMesh.instanceColor.needsUpdate = true;
  }
  burst(0, -99, 0, '#ffffff', 1, 0, 0, { life: 0.01 });
  // warning rings on the floor (falling debris / glass), shield bubble, vine, wind swirl
  const ringMat = new T.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.7, depthWrite: false });
  const rings = new T.InstancedMesh(new T.RingGeometry(0.55, 0.95, 28).rotateX(-Math.PI / 2), ringMat, 16);
  rings.frustumCulled = false;
  rings.count = 0;
  scene.add(rings);
  const fallers = new T.InstancedMesh(merge([['rbox', [0, 0, 0], [0.9, 0.55, 0.9], '#8a7a6a'], ['rbox', [0.2, 0.3, 0.1], [0.6, 0.18, 0.2], '#6a4a3a', [0, 0.4, 0.3]]]), toy, 16);
  fallers.frustumCulled = false;
  fallers.count = 0;
  fallers.castShadow = true;
  scene.add(fallers);
  // Reuse the shield's star and ring meshes, following the hero on return.
  const heldShield=heroes[4].shield, disc=heldShield.clone();
  scene.add(disc);
  disc.visible=false;
  let route=null;
  const handPoint=new T.Vector3();
  function shieldFlight(W,dt) {
    if(!route) return;
    const u=Math.min(1,route.t+=dt/.7);
    heldShield.getWorldPosition(handPoint);
    const stops=[route.start,...route.targets,handPoint.x];
    const f=u*(stops.length-1), j=Math.min(stops.length-2,Math.floor(f));
    disc.position.set(stops[j]+(stops[j+1]-stops[j])*(f-j),
      route.y+(handPoint.y-route.y)*u+Math.sin(u*Math.PI)*.6,W.z+.65);
    disc.rotation.set(.22,.15,Math.PI*6*u);
    if(u===1) resetDisc();
  }
  function resetDisc(){
    route=null;
    disc.visible=false;
    heldShield.visible=true;
  }
  const gasJets = new T.InstancedMesh(merge([['cone', [0, 0.9, 0], [0.5, 1.8, 0.5], '#ff8a2a'], ['cone', [0, 0.7, 0.05], [0.28, 1.2, 0.28], '#fff0a0']]), jetMat, 8);
  gasJets.frustumCulled = false;
  gasJets.count = 0;
  scene.add(gasJets);
  const shadowDisc = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: 0x20336b, transparent: true, opacity: 0.25, depthWrite: false }));
  shadowDisc.rotation.x = -Math.PI / 2;
  scene.add(shadowDisc);

  // ── camera ──
  let width = 1,
    height = 1,
    quality = 1;
  function resize() {
    const rc = canvas.getBoundingClientRect();
    width = Math.max(1, rc.width);
    height = Math.max(1, rc.height);
    renderer.setPixelRatio(dpr * quality);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.75 ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  resize();
  const camPos = new T.Vector3(PLAZA_X, 3, 9),
    camLook = new T.Vector3(PLAZA_X, 1.6, 0),
    tV = new T.Vector3(),
    tL = new T.Vector3();
  let closeT = 0,
    glanceT = 0,
    glanceCD = 0,
    camFY = 0,
    snapNext = false;
  let shakeA = 0,
    punchK = 0,
    time = 0,
    pick = 0,
    crowdN = 0,
    fanN = 0,
    cheer = 0,
    lastMode = '';
  const heroPos = new T.Vector3();
  const slotV = new T.Vector3();

  function setTheme(th) {
    const T0 = THEMES[th];
    skyU.uTop.value.set(T0.sky[0]);
    HOR.set(T0.sky[1]);
    skyU.uSunC.value.set(T0.sky[2]);
    scene.fog.color.copy(HOR);
    uNight.value = T0.night;
    sun.color.set(T0.sky[2]).lerp(cc.set('#ffffff'), 0.35);
    sun.intensity = 3.0 - T0.night * 1.4;
    hemi.intensity = 0.42 - T0.night * 0.12;
    rim.intensity = 1.3 + T0.night * 0.6;
    renderer.toneMappingExposure = 1.09;
  }
  setTheme(0);

  // hero pose / position for the current frame
  let endFrom = null;
  const END_SPOT = [0, 7.2, 12.5];
  function heroWorld(r, dt) {
    const h = r.hero;
    let x = h.x,
      y = h.f * FH + h.y,
      z = LANE,
      tumble = 0,
      onStair = 0;
    if (r.phase === 'land') {
      const k = clamp(r.time / LAND, 0, 1);
      y = r.N * FH + 22 * Math.pow(1 - k, 2);
      x = h.x - (1 - k) * 4;
    } else if (h.out > 0) {
      const k = 1 - h.out / 2.0; // 0 → 1
      const o = h.outFrom;
      if (k < 0.6) {
        const u = k / 0.6;
        x = o.x + Math.sign(o.x || 1) * u * 5;
        y = o.f * FH + 1 + Math.sin(u * Math.PI) * 4 - u * u * 6;
        z = LANE + u * 9;
        tumble = u * TAU * 1.6;
      } else {
        const u = (k - 0.6) / 0.4;
        const sp = respawnSpot(r);
        const ax = o.x + Math.sign(o.x || 1) * 5,
          ay = o.f * FH - 1,
          az = LANE + 9;
        x = ax + (sp.x - ax) * u;
        y = ay + (sp.f * FH - ay) * u + Math.sin(u * Math.PI) * 3;
        z = az + (LANE - az) * u;
      }
    } else if (h.climb && (h.climb.kind === 'up' || h.climb.kind === 'down')) {
      const k = clamp(h.climb.t, 0, 1);
      onStair = Math.min(1, Math.sin(k * Math.PI) * 3);
      z = LANE + (-2.6 - LANE) * onStair;
    } else if (h.climb && h.climb.kind === 'drop') {
      z = LANE - 2.3 * Math.min(1, Math.sin(clamp(h.climb.t, 0, 1) * Math.PI) * 3);
    }
    if (r.phase === 'end' && r.result) {
      if (!endFrom) endFrom = { x, y, z };
      const k = clamp((r.endT || 0) / 1.5, 0, 1);
      const e = k * k * (3 - 2 * k);
      x = endFrom.x + (END_SPOT[0] - endFrom.x) * e;
      y = endFrom.y + (END_SPOT[1] - endFrom.y) * e + Math.sin(k * Math.PI) * 3 + (k >= 1 ? Math.sin(time * 2) * 0.25 : 0);
      z = endFrom.z + (END_SPOT[2] - endFrom.z) * e;
      tumble = k < 1 ? k * TAU : 0;
    } else endFrom = null;
    return { x, y, z, tumble, onStair };
  }

  // ── per-frame ──
  function update(r, dt, mode, ui = {}) {
    time += dt;
    shared.uTime.value = time;
    if (r && r !== curR) {
      resetDisc();
      buildBuilding(r);
      setTheme(r.B.theme);
    }
    const inGame = mode !== 'plaza';
    if (mode !== lastMode) {
      lastMode = mode;
      if (inGame) camera.clearViewOffset();
      plaza.visible = !inGame;
      heroes.forEach((h) => (h.root.visible = !inGame));
    }
    if (!inGame) {
      cast=0; fx.visible=false; resetDisc(); landing.visible=false;
      plazaUpdate(dt, ui);
      return;
    }
    const h = r.hero;
    const hm = heroes[h.i];
    heroes.forEach((o) => (o.root.visible = o === hm));
    const W = heroWorld(r, dt);
    paintExits(r);
    const ft = fireTop(r);
    // ── floors: soot, warnings, collapse ──
    floors.forEach((F, f) => {
      if (f >= r.N) return;
      const t = r.clock - r.ign[f];
      const burnt = clamp(t / (r.I * 1.2), 0, 1);
      F.soot.visible = burnt > 0.01;
      F.soot.material.opacity = burnt * 0.18;
      uBurn.value[f] = r.gone[f] ? 1 : clamp((r.clock - r.ign[f]) / (r.I * 0.9), 0, 1);
      const warnK = r.clock - (collapseAt(r, f) - 1.5);
      F.warn.visible = !r.gone[f] && warnK > 0;
      if (F.warn.visible) F.warn.material.opacity = 0.35 + 0.35 * Math.sin(time * 26);
      if (F.shell) F.shell.visible = r.gone[f];
      if (r.gone[f] && !F.done) {
        F.vy -= 22 * dt;
        F.fall += F.vy * dt;
        F.g.position.y = F.fall;
        F.g.rotation.z = F.fall * 0.012 * (f % 2 ? 1 : -1);
        if (F.fall < -FH * 2.5) {
          F.done = true;
          F.g.visible = false;
        }
      }
      if (!r.gone[f] && F.done) {
        F.done = false;
        F.g.visible = true;
      }
      if (!r.gone[f]) {
        F.g.position.y = warnK > 0 ? Math.sin(time * 40) * 0.04 : 0;
        F.g.rotation.z = 0;
        F.fall = F.vy = 0;
      }
    });
    // ── flames + glow + smoke ──
    let fn = 0,
      gi = 0;
    const lightsAt = [];
    const fd = flameD.array;
    const flame = (x, y, z, w, h, ph, alpha, rot) => {
      if (fn >= FLN) return;
      dmy.position.set(x, y, z);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.set(w, h, 1);
      dmy.updateMatrix();
      flames.setMatrixAt(fn, dmy.matrix);
      fd[fn * 4] = ph;
      fd[fn * 4 + 2] = alpha;
      fd[fn * 4 + 3] = rot;
      fn++;
    };
    for (let f = Math.max(0, ft - 3); f <= ft; f++) {
      const sp = fireSpan(r, f);
      if (!sp || r.gone[f]) continue;
      const y0 = f * FH;
      const done = clamp((r.clock - r.ign[f]) / (r.I * 1.6), 0, 1);
      for (let x = sp[0] + 0.4; x <= sp[1] - 0.2; x += 0.95) {
        const edge = x < sp[0] + 1.4 || x > sp[1] - 1.4 ? 0.65 : 1;
        for (let row = 0; row < 3; row++) {
          const z = [-2.6, -1.0, 2.7][row];
          const seed = x * 3.1 + f * 7 + row * 1.7;
          const fl = 1 + 0.22 * Math.sin(time * 9 + seed * 5) + 0.12 * Math.sin(time * 15.3 + seed);
          const big = (row === 2 ? 0.75 : 1.35) * (1 - done * 0.4) * edge;
          flame(x + Math.sin(seed) * 0.25, y0 + 0.02, z, 1.25 * big, 2.3 * big * fl, seed % 7, 0.95, Math.sin(time * 3 + seed) * 0.06);
          flame(x + 0.45 + Math.cos(seed) * 0.2, y0 + 0.02, z + 0.25, 0.8 * big, 1.5 * big * (2.1 - fl), (seed * 1.7) % 7, 0.9, Math.sin(time * 4 + seed) * 0.08);
        }
      }
      if (gi < glows.length) {
        const gl = glows[gi];
        gl.visible = true;
        gl.position.set((sp[0] + sp[1]) / 2, y0 + FH * 0.45, -ZF + 0.25);
        gl.scale.set(sp[1] - sp[0] + 3, FH * 1.3, 1);
        const bd = bands[gi];
        bd.visible = true;
        bd.position.set((sp[0] + sp[1]) / 2, y0 + 0.04, 0.4);
        bd.scale.set(sp[1] - sp[0] + 2.4, 1, DEPTH * 0.95);
        bd.material.opacity = 0.75 + 0.2 * Math.sin(time * 9 + f);
        gi++;
      }
      lightsAt.push([(sp[0] + sp[1]) / 2, y0 + 2.2]);
      // smoke: rolls under the ceiling, pours out of the open face and climbs past the floors above
      if (Math.random() < dt * 9) {
        const x = sp[0] + Math.random() * (sp[1] - sp[0]);
        puff(x, y0 + FH - 1.4, -2.2 + Math.random() * 1.6, 1.0 + Math.random() * 0.7, 0.9, 0.5 + Math.random() * 0.6, 4.2);
      }
      if (Math.random() < dt * 16) burst(sp[0] + Math.random() * (sp[1] - sp[0]), y0 + 0.8 + Math.random() * 1.5, -1.5 + Math.random() * 4, ['#fff2a0', '#ffb02e', '#ff6a1a'], 1, 1.2, 0.07, { up: 3, grav: -0.12, life: 1.6 });
    }
    for (let j = gi; j < glows.length; j++) glows[j].visible = bands[j].visible = false;
    flames.count = fn;
    flames.instanceMatrix.needsUpdate = true;
    flameD.needsUpdate = true;
    // light the nearest burning floors
    lightsAt.sort((a, b) => Math.abs(a[1] - W.y) - Math.abs(b[1] - W.y));
    fireL.forEach((l, j) => {
      const at = lightsAt[j];
      l.intensity = at ? 60 + 15 * Math.sin(time * 13 + j * 2) : 0;
      if (at) l.position.set(at[0], at[1], 0.5);
    });
    // smoke puffs: soft, tumbling, fading as they rise — and they clear away around the hero
    const sd = smokeD.array;
    for (let j = 0; j < SMN; j++) {
      const p = puffs[j];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy += dt * 0.25;
        const age = 1 - p.life / p.max;
        const s = p.s * (1 + age * 2.2);
        let a = Math.min(1, age * 6) * (1 - age) * 0.85;
        const dx = p.x - W.x,
          dy = p.y - (W.y + 1.8);
        const d = Math.sqrt(dx * dx + dy * dy * 0.6);
        if (p.z > -2.5) a *= clamp((d - 1.4) / 2.2, 0, 1);
        dmy.position.set(p.x, p.y, p.z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.setScalar(Math.max(0.01, s * 2));
        sd[j * 4] = p.ph;
        sd[j * 4 + 1] = p.light;
        sd[j * 4 + 2] = a;
        sd[j * 4 + 3] = p.ph + age * p.spin * 3;
      } else {
        dmy.scale.setScalar(0);
        sd[j * 4 + 2] = 0;
      }
      dmy.updateMatrix();
      smoke.setMatrixAt(j, dmy.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
    smokeD.needsUpdate = true;

    // ── hazards ──
    rings.count = fallers.count = 0;
    for (const d of r.drops) {
      if (rings.count >= 16) break;
      const k = 1 - d.warn / 1.1;
      dmy.position.set(d.x, d.f * FH + 0.04, LANE);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.set(d.w * (1.3 - k * 0.3), 1, d.w * (1.3 - k * 0.3) * 0.6);
      dmy.updateMatrix();
      rings.setMatrixAt(rings.count++, dmy.matrix);
      if (d.kind === 'debris' && k > 0.55) {
        const u = (k - 0.55) / 0.45;
        dmy.position.set(d.x, d.f * FH + FH - 0.6 - u * u * (FH - 1.0), LANE);
        dmy.rotation.set(u * 3, u * 2, 0);
        dmy.scale.setScalar(1);
        dmy.updateMatrix();
        fallers.setMatrixAt(fallers.count++, dmy.matrix);
      }
    }
    ringMat.opacity = 0.45 + 0.35 * Math.sin(time * 18);
    rings.instanceMatrix.needsUpdate = fallers.instanceMatrix.needsUpdate = true;
    gasJets.count = 0;
    for (const p of r.pipes) {
      const s = pipeState(r, p);
      if (s === 2) {
        for (const dir of [-1, 1]) {
          dmy.position.set(p.x, p.f * FH + 0.9, -1.3);
          dmy.rotation.set(0, 0, (dir * Math.PI) / 2);
          dmy.scale.set(1, 1.2 + Math.sin(time * 30) * 0.2, 1);
          dmy.updateMatrix();
          gasJets.setMatrixAt(gasJets.count++, dmy.matrix);
        }
      } else if (s === 1 && Math.random() < dt * 20) burst(p.x, p.f * FH + 0.9, -1.2, ['#ffffff', '#e8f0ff'], 1, 1.2, 0.12, { up: 0.6, grav: -0.2, life: 0.5 });
    }
    gasJets.instanceMatrix.needsUpdate = true;
    const el = elevator(r);
    elevCar.visible = !!el && !el.warn;
    if (el) elevCar.position.set(ELEV_X, el.y - 1, -ZF + 1.4);
    if (el && el.warn && Math.random() < dt * 8) {
      const f = Math.min(r.N - 1, Math.max(0, h.f));
      burst(ELEV_X, f * FH + 2.8, -ZF + 0.6, ['#ffcf3a', '#ff4a3a'], 2, 1, 0.12, { life: 0.4 });
    }
    hook.visible = crane.visible = r.B.hazard === 'wind';
    if (hook.visible) {
      hook.position.set(hookX(r), r.N * FH + 1.3, 1.6);
      hook.rotation.z = Math.cos(r.clock * 0.85) * 0.25;
      crane.position.set(15, r.N * FH - 6, -16);
      const w = windAt(r, h.f);
      if (w && Math.random() < dt * 20) burst(W.x - Math.sign(w) * 6, W.y + 1 + Math.random() * 4, LANE + 1, ['#ffffff', '#dff2ff'], 1, 0, 0.08, { up: 0, grav: 0, life: 0.6, flat: true });
    }
    debrisMesh.forEach((m, j) => {
      const d = r.debris[j];
      if (d.hp <= 0) m.visible = false;
      else {
        m.visible = !r.gone[d.f];
        const sh = d.pt > 0.08 ? Math.sin(time * 60) * 0.05 : 0;
        m.position.x = d.x + sh;
        m.scale.setScalar(0.7 + d.hp * 0.3);
      }
    });
    // ── heli, ladder, airbag ──
    rotor.rotation.y += dt * 24;
    heli.position.y = r.N * FH + 5.2 + Math.sin(time * 2) * 0.15;
    heli.rotation.z = Math.sin(time * 1.3) * 0.04;
    ladderAim = r.ladderF;
    const tx = HW + 0.45 - 12.2,
      ty = ladderAim * FH + 0.9 - 2.3,
      tz = 2.0 - 2.0;
    const wantLen = Math.hypot(tx, ty, tz);
    ladderLen += (wantLen - ladderLen) * (1 - Math.exp(-dt * 2));
    ladderPivot.rotation.set(0, 0, 0);
    ladderPivot.rotation.z = Math.atan2(-tx, ty);
    ladderMesh.scale.set(1, ladderLen, 1);
    airbag.scale.y = 1 - (airbag.userData.sq || 0) * 0.35;
    airbag.userData.sq = Math.max(0, (airbag.userData.sq || 0) - dt * 3);

    // ── hero ──
    heroPos.set(W.x, W.y, W.z);
    animHero(hm, r, dt, W, ui);
    animatePulse(h,W,dt);
    shieldFlight(W,dt);
    if(h.flight>0 && !h.out && !h.climb && r.phase==='play'){
      for(const sign of [-1,1]) burst(W.x+sign*.19,W.y+.05,W.z,['#98f6ff','#ffffff','#2eafff'],1,.7,.11,{up:-1.5,life:.16});
    }
    shadowDisc.visible = h.out <= 0 && r.phase !== 'land';
    shadowDisc.position.set(W.x, h.f * FH + 0.03, W.z);
    shadowDisc.scale.setScalar(0.7 - Math.min(0.4, h.y * 0.1));

    // ── civilians ──
    animCivs(r, dt, hm, W);
    // ── crowd ──
    cheer = mode === 'end' ? 1.4 : Math.max(0, cheer - dt * 0.6);
    placeCrowd(crowdSpots, Math.min(CROWD_N, 14 + crowdN), 0, 0, 1 + cheer);

    // particles
    stepParticles(dt);

    // ── camera ──
    let tgt;
    closeT = Math.max(0, closeT - dt);
    glanceT = Math.max(0, glanceT - dt);
    glanceCD = Math.max(0, glanceCD - dt);
    if (mode === 'end') tgt = endCam(r.N);
    else {
      const n = h.stack.length;
      let pull = r.phase === 'land' ? 0.5 * (1 - clamp(r.time / LAND, 0, 1)) + 0.15 : ui.pull || 0;
      if (closeT > 0) pull -= 0.3 * Math.sin((closeT / 0.7) * Math.PI);
      // frame the floor, not the jump: the camera eases between floors
      const fy = h.out > 0 ? h.outFrom.f * FH : h.climb ? W.y : h.f * FH;
      camFY += (fy - camFY) * (1 - Math.exp(-dt * (h.climb ? 6 : 3.5)));
      tgt = gameCam(clamp(W.x, -7.4, 7.4), camFY, n, pull);
      if (closeT > 0) tgt[1][1] = tgt[1][1] * 0.6 + (W.y + 1.8) * 0.4;
      if (glanceT > 0) {
        // a quick look down at the airbag and the cheering crowd
        const w = Math.sin((glanceT / 1.3) * Math.PI);
        const G = [
          [-4.5, 6.5, 21],
          [-10.5, 1.8, 4],
        ];
        tgt = tgt.map((v, i) => v.map((q, j) => q + (G[i][j] - q) * w));
      }
    }
    tV.set(...tgt[0]);
    tL.set(...tgt[1]);
    const k = snapNext ? 1 : 1 - Math.exp(-dt * (mode === 'end' ? 2.2 : glanceT > 0 ? 9 : 5));
    snapNext = false;
    camPos.lerp(tV, k);
    camLook.lerp(tL, k);
    applyCam(dt);
    sun.target.position.set(camLook.x, camLook.y - 2, 0);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 40);
    rim.target.position.copy(sun.target.position);
    rim.position.set(camLook.x + 12, camLook.y + 8, -30);
  }
  function applyCam(dt) {
    camera.position.copy(camPos);
    if (shakeA > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeA;
      camera.position.y += (Math.random() - 0.5) * shakeA;
      shakeA = Math.max(0, shakeA - dt * 2.2);
    }
    camera.lookAt(camLook);
    if (punchK > 0 || camera.fov !== (camera.aspect < 0.75 ? 52 : 40)) {
      camera.fov = (camera.aspect < 0.75 ? 52 : 40) - punchK * 6;
      camera.updateProjectionMatrix();
      punchK = Math.max(0, punchK - dt * 2.5);
    }
  }

  function animHero(hm, r, dt, W, ui) {
    const h = r.hero;
    const { root, body, head, eyes, arms, legs, cape, wings } = hm;
    const growth=Math.min(1,h.rage*3,Math.max(0,(7-h.rage)*5));
    root.scale.set(1+growth*.29,1+growth*.13,1+growth*.19);
    legs.forEach(l=>l.rotation.z=0);
    root.position.set(W.x, W.y, W.z);
    const moving = h.out <= 0 && !h.climb && Math.abs(h.vx) > 0.6 && h.y <= 0;
    const run = moving ? Math.min(1, Math.abs(h.vx) / 5) : 0;
    hm.ph = (hm.ph || 0) + dt * (6 + run * 9);
    const sw = Math.sin(hm.ph) * run;
    // facing: toward the run direction, 3/4 to camera when idle
    let want = h.face > 0 ? 1.25 : -1.25;
    if (!moving && !h.climb) want = h.face * 0.45;
    if (h.climb && (h.climb.kind === 'up' || h.climb.kind === 'down')) want = (h.climb.kind === 'up' ? 1 : -1) * 1.2 + (W.onStair > 0.5 ? (h.climb.kind === 'up' ? 0.4 : -0.4) : 0);
    if (r.phase === 'end') want = 0.25;
    body.rotation.y += Math.atan2(Math.sin(want - body.rotation.y), Math.cos(want - body.rotation.y)) * (1 - Math.exp(-dt * 12));
    const carrying = h.stack.length > 0;
    let lean = moving ? 0.12 + run * 0.08 : 0,
      by = Math.abs(Math.sin(hm.ph)) * 0.08 * run,
      kneel = 0;
    const landK = r.phase === 'play' && r.time < LAND + 0.9 ? 1 - (r.time - LAND) / 0.9 : r.phase === 'land' && r.time > LAND - 0.15 ? 1 : 0;
    if (landK > 0) kneel = landK; // heroic landing pose
    legs[0].rotation.x = sw * 0.9 - kneel * 1.35;
    legs[1].rotation.x = -sw * 0.9 + kneel * 0.6;
    legs[0].position.y = 1.08;
    body.position.y = by - kneel * 0.55;
    const armBase = carrying ? -2.75 : 0;
    arms[0].rotation.x = carrying ? armBase + Math.sin(time * 3) * 0.06 : -sw * 0.95 - kneel * 0.3;
    arms[1].rotation.x = carrying ? armBase - Math.sin(time * 3) * 0.06 : sw * 0.95 + kneel * 1.2;
    arms[0].rotation.z = carrying ? 0.25 : 0.12 + kneel * 0.4;
    arms[1].rotation.z = carrying ? -0.25 : -0.12;
    if (h.rage>0 && !carrying) {
      arms[0].rotation.z=-.48;
      arms[1].rotation.z=.48;
      lean+=.12;
    }
    if (h.climb?.kind==='leap') {
      legs[0].rotation.x=-1.24;
      legs[1].rotation.x=.52;
      if(!carrying) arms[1].rotation.x=-2.82;
    }
    let tumble = W.tumble;
    if (h.y > 0 && !h.climb) {
      legs[0].rotation.x = -0.9;
      legs[1].rotation.x = 0.3;
      if (!carrying) arms[1].rotation.x = -2.8;
    }
    if (h.climb && h.climb.kind === 'jet') {
      legs[0].rotation.x = 0.2;
      legs[1].rotation.x = 0.35;
      if (!carrying) arms[0].rotation.x = arms[1].rotation.x = -3.0;
      if (Math.random() < 0.9) burst(W.x, W.y - 0.1, W.z - 0.3, ['#fff2a0', '#ff8a2a', '#ffffff'], 2, 1.5, 0.16, { up: -2, grav: 0.1, life: 0.35 });
    }
    if (h.climb && (h.climb.kind === 'pound' || h.climb.kind === 'drop')) {
      legs[0].rotation.x = legs[1].rotation.x = -0.6;
      if (!carrying) arms[0].rotation.x = arms[1].rotation.x = -3.0;
    }
    if (h.climb && (h.climb.kind === 'up' || h.climb.kind === 'down')) {
      const s2 = Math.sin(h.climb.t * 18);
      legs[0].rotation.x = s2 * 0.7;
      legs[1].rotation.x = -s2 * 0.7;
      by = Math.abs(s2) * 0.1;
    }
    if (h.out > 0) {
      arms[0].rotation.x = -2.6;
      arms[1].rotation.x = -2.2 + Math.sin(time * 20);
      legs[0].rotation.x = Math.sin(time * 18);
      legs[1].rotation.x = -Math.sin(time * 18);
    }
    if (h.stun > 0) {
      body.rotation.y += dt * 14;
      lean = -0.2;
    }
    if (cast > .35 && !carrying && !h.out && !h.climb) {
      const flex=Math.sin((1-cast)*Math.PI/.65);
      arms[1].rotation.x -= flex * (h.i===0 ? 2.5 : 1.3);
      arms[0].rotation.x -= flex * (h.i===4 ? 1.12 : .42);
      arms[1].rotation.z += flex*.56;
      arms[0].rotation.z -= flex*.5;
      lean -= flex*.12;
    }
    const celebrate = r.phase === 'end';
    if (celebrate) {
      arms[1].rotation.x = -2.9 + Math.sin(time * 8) * 0.25;
      arms[0].rotation.x = h.stack.length ? -2.8 : -0.2;
      arms[0].rotation.z = 0.9;
      body.position.y = Math.abs(Math.sin(time * 5)) * 0.25;
    }
    body.rotation.x = lean + tumble;
    body.rotation.z = (h.stun > 0 ? Math.sin(time * 30) * 0.1 : 0) + h.vx * -0.006;
    head.rotation.x = carrying ? -0.15 : 0.02 + Math.sin(time * 2) * 0.03;
    head.rotation.y = !moving && !h.climb ? -body.rotation.y * 0.35 : 0;
    // blink
    hm.blink -= dt;
    if (hm.blink < -0.12) hm.blink = 1.8 + Math.random() * 2.4;
    eyes.scale.y = hm.blink < 0 ? 0.12 : 1;
    // cape / wings secondary motion
    const spd = Math.abs(h.vx) / 6 + (h.climb ? 0.6 : 0) + (h.y > 0 ? 0.5 : 0);
    if (cape) cape.rotation.x = 0.08 + spd * 0.55 + Math.sin(time * 7 + hm.ph * 0.3) * 0.06 * (0.4 + spd);
    wings.forEach((w, j) => {
      w.rotation.y = (j ? -1 : 1) * (0.15 + Math.sin(time * 4 + j) * 0.08 + spd * 0.25);
    });
    hm.punch = Math.max(0, hm.punch - dt * 5);
    const pk = 1 + hm.punch * 0.08;
    body.scale.set(pk, 1 - hm.punch * 0.04, pk);
    // stack sway spring
    const sw2 = hm.sway;
    const vx = (W.x - (hm.lx ?? W.x)) / Math.max(dt, 1e-3);
    hm.lx = W.x;
    const ax = clamp((vx - sw2.lvx) / Math.max(dt, 1e-3), -90, 90);
    sw2.lvx = vx;
    const n = h.stack.length;
    const tall = Math.min(1, n / 6);
    const kst = 30 - tall * 14;
    sw2.vx += (-sw2.x * kst - sw2.vx * 3.0 - ax * 0.01 * (0.5 + tall)) * dt;
    sw2.vx += (moving ? Math.sin(hm.ph) * 1.2 : 0) * dt * (0.5 + tall) + windAt(r, h.f) * 0.4 * dt;
    sw2.x = clamp(sw2.x + sw2.vx * dt, -0.7, 0.7);
  }
  // where carried person j sits (world)
  // where carried people go: a column on the shoulders (layout from decor.mjs, never into the slab above),
  // extras cling to the hero's sides
  let towerTop = 0;
  function towerPlan(hm, r, W) {
    const h = r.hero;
    const ids = h.stack;
    const cat = ids.find((id) => r.civs[id].kind === 'cat');
    const rest = ids.filter((id) => id !== cat);
    const colIds = rest.slice(0, 4);
    if (cat != null) colIds.push(cat);
    const side = rest.slice(4);
    let room = 99;
    if (h.out <= 0 && r.phase !== 'end') {
      const cf = h.climb ? Math.max(h.climb.f0, h.climb.f1) : h.f;
      if (cf < r.N) room = (cf + 1) * FH - 0.36 - W.y;
    }
    const lay = stackLayout(colIds.length, room, h.face || 1);
    towerTop = W.y + lay.top;
    const plan = new Map();
    const rp = hm.root.position,
      by = hm.body.position.y,
      sw = hm.sway.x;
    colIds.forEach((id, j) => {
      const L = lay.L[j];
      const hgt = L.y - STACK_BASE;
      const bend = (hgt * hgt) / 3;
      plan.set(id, { x: rp.x + L.x + sw * bend * 1.4 * (L.lie ? 0.3 : 1), y: rp.y + by + L.y, z: rp.z + 0.35, rz: -sw * hgt * 0.25, sy: L.sy, lie: L.lie });
    });
    const SL = [
      [0.8, 1.45, -0.3],
      [-0.8, 1.45, -0.3],
      [0.65, 0.85, -0.5],
      [-0.65, 0.85, -0.5],
      [0.5, 0.3, -0.55],
      [-0.5, 0.3, -0.55],
      [0, 1.3, -0.75],
      [1.14,.37,-.58],[-1.14,.37,-.58],[0,.2,-1.08],
    ];
    side.forEach((id, k) => {
      const q = SL[k % SL.length];
      plan.set(id, { x: rp.x + q[0], y: rp.y + by + q[1], z: rp.z + q[2], rz: 0, sy: 1, lie: 0, side: 1 });
    });
    return plan;
  }
  const FLY_T = { heli: 1.0, ladder: 1.1, bag: 1.1, blown: 1.3, fly: 1.4, wind: 1.3 };
  function animCivs(r, dt, hm, W) {
    const h = r.hero;
    const n = h.stack.length;
    const plan = towerPlan(hm, r, W);
    for (const c of r.civs) {
      const o = civObj(c);
      const g = o.g;
      o.ph += dt;
      if (o.done) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      const geo = o.geo;
      const safe = c.st === 'carried' || c.st === 'saved';
      o.body.geometry = safe && geo.safe ? geo.safe : geo.body;
      let x = c.x,
        y = c.f * FH + c.y,
        z = CLANE,
        ry = 0,
        arms = 0,
        bob = 0,
        s = 1;
      if (o.anim) {
        // delivery flights: from → mid → target, then walk into the crowd
        const a = o.anim;
        a.t += dt / a.dur;
        const k = Math.min(1, a.t);
        const e = k * k * (3 - 2 * k);
        x = a.x0 + (a.x1 - a.x0) * e;
        y = a.y0 + (a.y1 - a.y0) * e + Math.sin(k * Math.PI) * a.arc;
        z = a.z0 + (a.z1 - a.z0) * e;
        arms = -2.8;
        ry = a.spin * k * TAU;
        if (a.t >= 1) {
          if (a.next) {
            const nx = a.next;
            o.anim = { ...nx, t: 0 };
            if (nx.squash) airbag.userData.sq = 1;
            if (nx.onStart) nx.onStart();
          } else {
            o.done = true;
            crowdN++;
            cheer = 1;
          }
        }
      } else if (c.st === 'carried') {
        const j = h.stack.indexOf(c.id);
        const S = plan.get(c.id) || { x: W.x, y: W.y + 2.3, z: W.z, rz: 0, sy: 1, lie: 0 };
        x = S.x;
        y = S.y - (geo.h < 0.8 || S.side ? 0 : 0.35);
        z = S.z;
        ry = hm.body.rotation.y * 0.15;
        arms = S.lie ? -2.9 : Math.sin(time * 9 + c.id) > 0 ? -2.8 : -2.2;
        g.rotation.z = S.rz;
        o.sy = S.sy;
        o.lie = S.lie;
        s = 1;
        // the special-person hug: a beat in the hero's arms before climbing onto the tower
        if (o.hug > 0) {
          o.hug -= dt;
          const k2 = clamp(o.hug / 0.6, 0, 1);
          x = x + (W.x + (h.face || 1) * 0.35 - x) * k2;
          y = y + (W.y + 1.15 - y) * k2;
          z = z + (W.z + 0.55 - z) * k2;
          arms = -1.5 + Math.sin(time * 20) * 0.1;
          ry = 0;
          o.sy = 1;
          o.lie = 0;
        }
      } else if (c.st === 'saved' || c.st === 'lost') {
        if (c.st === 'lost' && !o.lostT) o.lostT = 0.01;
        if (o.lostT) {
          o.lostT += dt;
          s = Math.max(0, 1 - o.lostT * 2);
          if (s <= 0) o.done = true;
        } else o.done = true;
        arms = -2.8;
      } else if (c.st === 'fall') {
        z = LANE;
        arms = -2.9;
        ry = c.fall.t * 8;
      } else if (c.st === 'panic') {
        ry = (c.x - (o.lx ?? c.x)) > 0 ? 1.3 : -1.3;
        bob = Math.abs(Math.sin(o.ph * 14)) * 0.12;
        arms = -2.6 + Math.sin(o.ph * 20) * 0.5;
        z = CLANE + 0.2;
      } else {
        // waiting: wave both arms, little hops; ledge people hang outside the window
        arms = -2.4 + Math.sin(o.ph * 7) * 0.5;
        bob = Math.max(0, Math.sin(o.ph * 3.5)) * 0.1;
        ry = clamp((W.x - c.x) * 0.15, -0.6, 0.6);
        if (c.ledge) {
          x = Math.sign(c.x) * (HW + 0.75);
          y = c.f * FH - 0.6 + Math.sin(o.ph * 2) * 0.05;
          z = 1.8;
          arms = -3.05;
          ry = Math.sign(c.x) * -0.6;
          bob = 0;
        } else if (c.kind === 'baby' && c.deb < 0) {
          y += 0.42;
          z = CLANE - 0.1;
        } else if (c.shelf) {
          y = c.f * FH + 1.47;
          z = -0.1;
        } else if (c.deb >= 0 && r.debris[c.deb].hp > 0) {
          z = LANE - 0.4;
          arms = -2.6 + Math.sin(o.ph * 10) * 0.4;
        }
        if (c.kind === 'cat' || c.kind === 'dog') arms = Math.sin(o.ph * 8) * 0.6;
      }
      o.lx = c.x;
      g.position.set(x, y + bob, z);
      g.rotation.y = ry;
      if (c.st !== 'carried') {
        g.rotation.z = 0;
        o.sy = 1;
        o.lie = 0;
      }
      g.scale.set(s, s * (o.sy ?? 1), s);
      g.rotation.x = o.lie ? -1.15 : 0;
      o.arms.rotation.x = arms;
    }
  }
  function placeCrowd(spots, n, ox, oz, energy) {
    const per = CROWD_N / 4;
    crowdSets.forEach((s) => (s.m.count = 0));
    for (let i = 0; i < n; i++) {
      const sp = spots[i];
      const set = crowdSets[i % 4];
      const jump = Math.max(0, Math.sin(time * (4 + (i % 3)) + sp.ph)) * 0.25 * energy;
      dmy.position.set(ox + sp.x, -0.2 + jump, oz + sp.z);
      dmy.rotation.set(0, sp.r, Math.sin(time * 3 + sp.ph) * 0.06 * energy);
      dmy.scale.setScalar(sp.s);
      dmy.updateMatrix();
      if (set.m.count < per) set.m.setMatrixAt(set.m.count++, dmy.matrix);
    }
    crowdSets.forEach((s) => {
      s.m.instanceMatrix.needsUpdate = true;
      if (s.m.instanceColor) s.m.instanceColor.needsUpdate = true;
    });
  }
  function stepParticles(dt) {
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
  }

  // ── plaza (start screen) ──
  const stage = document.querySelector('#intro .spacer');
  function plazaUpdate(dt, ui) {
    // Reserve the actual gap between title and controls, even on a short screen.
    const gap=stage.offsetHeight;
    const maxScale=Math.min(1.26, width/height*2.49, (gap-12)/height*2.91);
    const feet=stage.offsetTop+gap-6;
    camera.fov=52;
    camera.setViewOffset(width,height,0,height*.553-feet,width,height);
    punchK=shakeA=0;
    pick = ui.pick ?? pick;
    fanN = ui.fans ?? fanN;
    heroes.forEach((hm, i) => {
      hm.root.visible = true;
      const off = HEROES[i].rank - HEROES[pick].rank;
      const x = PLAZA_X + off * 2.9;
      hm.root.position.set(x, 0, Math.abs(off) * -0.5 + (off === 0 ? 0.6 : 0));
      const want = off === 0 ? 0 : off < 0 ? 0.5 : -0.5;
      hm.body.rotation.y += (want - hm.body.rotation.y) * (1 - Math.exp(-dt * 8));
      const sel = off === 0;
      const breath=Math.sin(time*2.6+i);
      const flying=sel && (i===1 || i===5);
      hm.body.position.y = flying ? .18+.065*breath : 0;
      hm.body.rotation.x = sel && i===2 ? .18 : -.035;
      hm.body.rotation.z = 0;
      hm.legs[0].rotation.z=-.15;
      hm.legs[1].rotation.z=.15;
      hm.legs[0].rotation.x=flying ? -.58 : -.08;
      hm.legs[1].rotation.x=flying ? .31 : .09;
      // Open stance, shield forward, hammer raised, palms out.
      const pose = [
        [-.16,-1.02,-.28,.61],[-.12,-1.49,-.46,.26],
        [-.51,-.51,-.5,.5],[-.18,-1.2,-.36,.95],
        [-.34,-.22,-.16,.29],[-.06,-.06,-.52,.52],
        [-.21,-.67,-.29,.67],[-1.15,-.32,-.49,.32]
      ][i];
      hm.arms.forEach((arm,k)=>{
        arm.rotation.x=sel?pose[k]+breath*.04:-.1;
        arm.rotation.z=sel?pose[k+2]:(k?1:-1)*.23;
      });
      hm.head.rotation.y=sel?-.11:0;
      hm.head.rotation.x=sel?.04+.025*breath:0;
      if (hm.cape) hm.cape.rotation.x = 0.12 + Math.sin(time * 2 + i) * 0.06;
      hm.wings.forEach((w, j) => (w.rotation.y = (j ? -1 : 1) * (0.2 + Math.sin(time * 3 + i) * 0.1)));
      hm.blink -= dt;
      if (hm.blink < -0.12) hm.blink = 1.5 + Math.random() * 2.5;
      hm.eyes.scale.y = hm.blink < 0 ? 0.12 : 1;
      hm.body.scale.setScalar(1);
      hm.root.scale.setScalar(sel ? maxScale : Math.min(.90,maxScale*.8));
    });
    statueRoot.rotation.y = Math.sin(time * 0.3) * 0.1;
    placeCrowd(fanSpots, Math.min(CROWD_N, 10 + fanN), PLAZA_X, 0, 1);
    stepParticles(dt);
    const tg = plazaCam(PLAZA_X);
    tV.set(...tg[0]);
    tL.set(...tg[1]);
    camPos.copy(tV);
    camLook.copy(tL);
    applyCam(dt);
    sun.target.position.set(PLAZA_X, 0, -2);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 40);
    rim.target.position.copy(sun.target.position);
    rim.position.set(PLAZA_X + 12, 8, -30);
  }

  // ── events → effects ──
  function event(e, o, r) {
    const h = r.hero;
    const hy = h.f * FH;
    if (e === 'pick') {
      heroes[h.i].punch = 1;
      burst(h.x, hy + 2.6, LANE, ['#ff7aa8', '#ffffff', '#ffd25a'], 10, 3, 0.14, { life: 0.5 });
    } else if (e === 'catch') {
      heroes[h.i].punch = 1;
      burst(h.x, hy + 3, LANE, ['#ffd25a', '#ffffff'], 18, 4, 0.16, { life: 0.6 });
    } else if (e === 'save') {
      const c = o.c,
        ob = civObj(c);
      const p = ob.g.position;
      const x0 = p.x,
        y0 = p.y,
        z0 = p.z;
      const crowdP = crowdSpots[Math.min(CROWD_N - 1, 14 + crowdN)] || { x: 0, z: 10 };
      const walk = (x1, y1, z1) => ({ x0: x1, y0: y1, z0: z1, x1: crowdP.x, y1: -0.2, z1: crowdP.z, arc: 0.6, dur: 0.9, spin: 0 });
      const roof = r.N * FH;
      if (o.via === 'heli') ob.anim = { t: 0, x0, y0, z0, x1: HELI_X, y1: roof + 1.4, z1: -1.2, arc: 0.5, dur: 0.4, spin: 0, next: { x0: HELI_X, y0: roof + 1.4, z0: -1.2, x1: HELI_X, y1: roof + 4.3, z1: -1.2, arc: 0, dur: 0.7, spin: 0 } };
      else if (o.via === 'ladder') ob.anim = { t: 0, x0, y0, z0, x1: HW + 0.6, y1: r.ladderF * FH + 0.9, z1: 2.0, arc: 0.3, dur: 0.35, spin: 0, next: { x0: HW + 0.6, y0: r.ladderF * FH + 0.9, z0: 2.0, x1: 12.2, y1: 2.4, z1: 2.0, arc: 0, dur: 1.0, spin: 0, next: walk(12.2, 0, 4) } };
      else if (o.via === 'bag' || o.via === 'blown') ob.anim = { t: 0, x0, y0, z0, x1: -11.4, y1: 1.5, z1: 2.0, arc: 2.5, dur: 0.75 + (y0 / 40) * 0.5, spin: o.via === 'blown' ? 1.5 : 1, next: { x0: -11.4, y0: 1.5, z0: 2.0, x1: -11.0, y1: 1.5, z1: 2.4, arc: 1.6, dur: 0.45, spin: 0, squash: 1, next: walk(-11, 0, 3) } };
      else if (o.via === 'wind') ob.anim = { t: 0, x0, y0, z0, x1: HELI_X, y1: roof + 3.5, z1: 1.5, arc: 3, dur: 1.2, spin: 2, next: { x0: HELI_X, y0: roof + 3.5, z0: 1.5, x1: HELI_X, y1: roof + 4.4, z1: -1.2, arc: 0, dur: 0.3, spin: 0 } };
      else ob.anim = { t: 0, x0, y0, z0, x1: crowdP.x, y1: -0.2, z1: crowdP.z, arc: 4, dur: 1.6, spin: 1 };
      if (o.via === 'bag' || o.via === 'blown') {
        const a = ob.anim;
        a.next.onStart = () => burst(-11.4, 1.8, 2, ['#ff7aa8', '#ffffff', '#ffd25a'], 12, 4, 0.15, { life: 0.6 });
      }
    } else if (e === 'hit') {
      shakeA = Math.max(shakeA, 0.5);
      burst(h.x, hy + 2, LANE, ['#ffffff', '#ffd25a', '#a89888'], 20, 6, 0.2, { life: 0.6 });
    } else if (e === 'crash') {
      burst(o.x, o.f * FH + 0.3, LANE, o.kind === 'glass' ? ['#bfe8ff', '#ffffff', '#8fd0ff'] : ['#a89888', '#8a7a6a', '#d8ccbc'], 16, 4, 0.18, { life: 0.6 });
    } else if (e === 'caught') {
      shakeA = Math.max(shakeA, 0.8);
      punchK = 1;
      burst(h.x, hy + 1.5, LANE, ['#ff7a2a', '#ffd25a', '#3a3438'], 30, 7, 0.25, { life: 0.8 });
    } else if (e === 'punch') {
      heroes[h.i].punch = 0.6;
      burst(o.d.x, o.d.f * FH + 0.8, LANE, ['#a89888', '#d8ccbc'], 4, 3, 0.14, { life: 0.4 });
    } else if (e === 'smash') {
      shakeA = Math.max(shakeA, 0.45);
      burst(o.d.x, o.d.f * FH + 0.8, LANE, ['#a89888', '#8a7a6a', '#6a4a3a', '#ffffff'], 30, 7, 0.24, { life: 0.8 });
    } else if (e === 'pound') {
      pulse(h,hy);
      shakeA = Math.max(shakeA, 1.0);
      punchK = 1;
      burst(o.x, o.f * FH + 0.2, LANE, ['#84e633', '#def798', '#ffffff', '#a89888'], 50, 8, 0.25, { life: 0.9, up: 0.7 });
    } else if (e === 'power') {
      pulse(h,hy);
      punchK = 1;
      shakeA = Math.max(shakeA, 0.35);
      const col = HEROES[h.i].col;
      if(o.kind==='rage'){
        shakeA=.65;
        burst(h.x,hy+.6,LANE,['#89ff33','#caff5c','#ffffff'],35,6,.2,{life:.6});
      } else if (o.kind === 'freeze') {
        for (let f = Math.max(0, h.f - 2); f <= Math.min(r.N - 1, h.f); f++) for (let k = 0; k < 4; k++) burst(-6 + k * 4, f * FH + 1.5, 0, ['#ffffff', '#bfe8ff', '#7ad0ff'], 14, 5, 0.2, { life: 1, grav: 0.2 });
      } else if (o.kind === 'wind') {
        for (let k = 0; k < 6; k++) burst(h.x, hy + 1 + k * 1.5, LANE, ['#ffffff', '#cfefff', col], 10, 5, 0.14, { life: 0.9, grav: -0.3 });
      } else burst(h.x, hy + 1.6, LANE, [col, '#ffffff', '#ffd25a'], 34, 6, 0.2, { life: 0.8 });
    } else if (e==='disc') {
      heldShield.getWorldPosition(handPoint);
      route={t:0,start:handPoint.x,y:hy+1.45,targets:o.targets.sort((a,b)=>a-b)};
      heldShield.visible=false;
      disc.visible=true;
      for(const x of o.targets) burst(x,hy+1,LANE,['#ff433a','#ffffff','#379bff'],10,3,.14,{life:.42});
    } else if (e === 'vine') {
      for(const c of o.got) burst(c.x,hy+.8,CLANE,['#56c539','#afff42'],12,3,.16,{life:.5});
    } else if (e === 'collapse') {
      shakeA = Math.max(shakeA, 0.7);
      for (let k = 0; k < 6; k++) burst(-7 + k * 2.8, o.f * FH, 1, ['#a89888', '#6a5a4a', '#3a3438'], 8, 4, 0.3, { life: 1.2 });
      for (let k = 0; k < 10; k++) puff(-7 + k * 1.5, o.f * FH, 1 + Math.random() * 2, 1.2, 1.5, 1, 2.5, '#d8ccbc');
    } else if (e === 'lost') {
      const ob = civObj(o.c);
      for (let k = 0; k < 3; k++) puff(ob.g.position.x, ob.g.position.y + 0.5, ob.g.position.z, 0.5, 1.5, 0.5, 1.2, '#cfc8c4');
    } else if (e === 'spawn') {
      burst(o.c.x, o.c.f * FH + 1, CLANE, ['#ffffff', '#ffd25a'], 14, 4, 0.15, { life: 0.5 });
    } else if (e === 'landed') {
      pulse(h,hy);
      shakeA = 1.1;
      punchK = 1;
      burst(h.x, r.N * FH + 0.2, LANE, ['#ffffff', '#e8eef6', HEROES[h.i].col], 46, 9, 0.26, { up: 0.5, life: 0.9 });
      for (let k = 0; k < 8; k++) puff(h.x + Math.cos(k) * 1.5, r.N * FH + 0.3, LANE + Math.sin(k), 0.6, 0.5, 0.5, 1.2, '#ffffff');
    } else if (e === 'gas') {
      shakeA = Math.max(shakeA, 0.15);
    } else if (e === 'jump') {
      burst(h.x, hy + 0.1, LANE, ['#ffffff'], 6, 2, 0.14, { life: 0.4 });
    } else if (e === 'block') {
      burst(h.x, hy + 2.5, LANE, ['#7ad0ff', '#ffffff'], 18, 5, 0.18, { life: 0.5 });
    }
  }
  function confetti(x, y, z, n = 120) {
    burst(x, y, z, ['#ff5a7a', '#ffd34d', '#5cd06a', '#4aa8ff', '#b77bff', '#ffffff'], n, 7, 0.22, { life: 2.6, grav: 0.18, flat: true });
  }
  const proj = new T.Vector3();
  function project(x, y, z) {
    proj.set(x, y, z).project(camera);
    return { x: (proj.x * 0.5 + 0.5) * width, y: (-proj.y * 0.5 + 0.5) * height, behind: proj.z > 1 };
  }
  return {
    renderer,
    camera,
    update,
    render: () => renderer.render(scene, camera),
    resize,
    project,
    event,
    confetti,
    heroPos,
    setStatue,
    shake: (a) => (shakeA = Math.max(shakeA, a)),
    // the hero's on-screen box (hero + tower + clingers), for keeping pops and tags off it
    heroBox() {
      const p = heroPos;
      if (!curR) return null;
      const top = Math.max(p.y + 2.7, curR.hero.stack.length ? towerTop + 0.1 : 0);
      const side = curR.hero.stack.length > 4 ? 1.25 : 0.85;
      let l = 1e9,
        rr = -1e9,
        t = 1e9,
        b = -1e9;
      for (const [x, y] of [
        [p.x - side, p.y - 0.1],
        [p.x + side, p.y - 0.1],
        [p.x - side, top],
        [p.x + side, top],
      ]) {
        const s = project(x, y, p.z + 0.3);
        l = Math.min(l, s.x);
        rr = Math.max(rr, s.x);
        t = Math.min(t, s.y);
        b = Math.max(b, s.y);
      }
      return { l, r: rr, t, b };
    },
    closeUp(c) {
      closeT = 0.7;
      const o = civObj(c);
      o.hug = 0.6;
      const p = heroPos;
      for (let k = 0; k < 3; k++) setTimeout(() => burst(p.x, p.y + 2.2, p.z + 0.5, ['#ff7aa8', '#ff4a7a', '#ffffff'], 8, 2.5, 0.16, { up: 1.5, grav: -0.2, life: 0.9 }), k * 150);
    },
    glance() {
      if (glanceCD > 0) return;
      glanceCD = 8;
      glanceT = 1.3;
    },
    punch: () => (punchK = 1),
    snap() {
      if (curR) camFY = curR.hero.f * FH;
      snapNext = true;
      camPos.copy(tV);
      camLook.copy(tL);
    },
    resetCrowd: () => (crowdN = 0),
    get crowd() {
      return crowdN;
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
    heroes,
  };
}
