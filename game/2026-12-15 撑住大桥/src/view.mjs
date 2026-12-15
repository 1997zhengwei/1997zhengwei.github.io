// 撑住大桥 — three.js view. Loopit look: NeutralToneMapping 1.09, procedural sky + IBL, warm key + cool
// rim, soft shadows, toy vertex colours + ink hulls. World: X along the bridge (queue left, safe side
// right), Y up (sea at 0), Z toward the camera.
import * as T from 'three';
import { merge, toyMaterial, outlineMaterial, installSoftShadows, TINT } from './kit.mjs';
import { makeHero, crowdGeo, inkMat } from './chars.mjs';
import { holdPose, ROCK_TOP } from './pose.mjs';
import { DECK_Y, THICK, HALF, HERO_SCALE, PIER_Y, deckY, dropOf, clamp, TEETER, SAFE_X, overlap } from './rules.mjs';
import { HEROES, VEHICLES } from './data.mjs';
import { gameCam, endCam, plazaCam, PLAZA } from './camera.mjs';

const TAU = Math.PI * 2;
const LANE = 0.55;
const DW = 2.4; // half deck width (z)
const SUN = new T.Vector3(-0.5, 0.78, 0.48).normalize();
// per bridge: sky top, horizon, sun colour, sea deep, sea light, fog far, night, extras
export const THEMES = [
  { sky: ['#2584df', '#ffdeb1', '#ffcb88'], sea: ['#064e88', '#15c6cd'], fog: 210, night: 0, mist: 1 },
  { sky: ['#1a2a5a', '#5a6a9a', '#c8d4ff'], sea: ['#0f3550', '#2f6a88'], fog: 130, night: 1, rain: 1 },
  { sky: ['#4a6078', '#a8b8b8', '#f0f4e8'], sea: ['#1a4a5a', '#4a8a88'], fog: 150, night: 0.25, storm: 1 },
  { sky: ['#4aa8ff', '#fff0d0', '#ffe6b0'], sea: ['#1a78b0', '#58c8e0'], fog: 200, night: 0 },
  { sky: ['#5a6ad8', '#ffb08a', '#ffc070'], sea: ['#2a5aa0', '#e89a7a'], fog: 190, night: 0.15 },
];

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
  const HOR = new T.Color('#ffe0c4');
  scene.fog = new T.Fog(HOR, 60, 170);
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 700);
  const shared = { uTime: { value: 0 } };
  const uNight = { value: 0 };

  // ── sky ──
  const skyU = { uTop: { value: new T.Color('#5fb4ff') }, uHor: { value: HOR }, uSunC: { value: new T.Color('#ffd6a0') }, uNight, uTime: shared.uTime };
  const sky = new T.Mesh(
    new T.SphereGeometry(600, 32, 16),
    new T.ShaderMaterial({
      uniforms: skyU,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunC; uniform float uNight; uniform float uTime; varying vec3 vDir;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, -0.2, 1.0);
          vec3 c = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.5));
          float sun = max(dot(d, normalize(vec3(-0.45, 0.22, -0.85))), 0.0);
          c += uSunC * (pow(sun, 90.0) * 1.1 + pow(sun, 7.0) * 0.25) * (1.0 - uNight * 0.8);
          float cl = smoothstep(0.5, 0.82, sin(d.x * 7.0 + uTime * 0.015) * 0.5 + sin(d.z * 6.0 + d.x * 2.5) * 0.5) * smoothstep(0.03, 0.18, h) * (1.0 - smoothstep(0.32, 0.6, h));
          c = mix(c, mix(vec3(1.0, 0.97, 0.94), uSunC, 0.3) * (1.0 - uNight * 0.6), cl * 0.42);
          if (uNight > 0.3) {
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
            vec3 top = vec3(0.3,0.55,0.95), hor = vec3(0.95,0.88,0.8), gnd = vec3(0.3,0.5,0.55);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, normalize(vec3(-0.5,0.78,0.48))), 0.0); c += vec3(1.0,0.9,0.7) * (pow(s, 30.0) * 1.4 + pow(s, 4.0) * 0.15);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.32;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#ffe0b0', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 18, bottom: -14, near: 1, far: 110 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const rim = new T.DirectionalLight('#bfe0ff', 1.4);
  const hemi = new T.HemisphereLight('#cfe6ff', '#4a6a7a', 0.4);
  scene.add(sun, sun.target, rim, rim.target, hemi);
  const lampL = new T.PointLight('#ffd08a', 0, 30, 1.3);
  scene.add(lampL);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.045, '#1c2440');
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
    return () => (a = (a * 16807) % 2147483647) / 2147483647;
  };

  // ── sea (vertex waves, foam crests, sparkles, foam rings around piers and the hero) ──
  const seaU = {
    uTime: shared.uTime,
    uDeep: { value: new T.Color('#1f7fa8') },
    uLight: { value: new T.Color('#5fd0d8') },
    uHor: { value: HOR },
    uSunC: { value: new T.Color('#ffe0b0') },
    uFog: { value: new T.Vector2(60, 170) },
    uStorm: { value: 0 },
    uFoam: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, -9)) },
  };
  const seaGeo = new T.PlaneGeometry(520, 420, 140, 120).rotateX(-Math.PI / 2);
  const sea = new T.Mesh(
    seaGeo,
    new T.ShaderMaterial({
      uniforms: seaU,
      vertexShader: `uniform float uTime; uniform float uStorm; varying vec3 vW; varying float vH;
        float wv(vec2 p){ float t = uTime; float a = 1.0 + uStorm * 0.9;
          return (sin(p.x * 0.22 + t * 1.1) * 0.22 + sin(p.y * 0.31 - t * 1.3 + p.x * 0.1) * 0.18 + sin((p.x + p.y) * 0.5 + t * 2.0) * 0.07) * a; }
        void main(){ vec3 p = position; float h = wv(p.xz); p.y += h; vH = h; vW = (modelMatrix * vec4(p, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uDeep; uniform vec3 uLight; uniform vec3 uHor; uniform vec3 uSunC; uniform vec2 uFog; uniform float uStorm; uniform vec4 uFoam[10];
        varying vec3 vW; varying float vH;
        float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){
          vec3 n = normalize(vec3(-dFdx(vW.y) * 6.0, 1.0, -dFdy(vW.y) * 6.0));
          float d = length(vW - cameraPosition);
          float fw = length(fwidth(vW.xz));
          vec3 c = mix(uDeep, uLight, clamp(vH * 1.4 + 0.45, 0.0, 1.0));
          float rip = vn(vW.xz * 0.9 + vec2(uTime * 0.4, uTime * 0.25)) * 0.6 + vn(vW.xz * 2.3 - uTime * 0.5) * 0.4;
          c *= 0.9 + rip * 0.22 * (1.0 - smoothstep(0.3, 1.2, fw));
          float crest = smoothstep(0.26 + uStorm * 0.22, 0.46 + uStorm * 0.3, vH + rip * 0.12);
          c = mix(c, vec3(0.96, 0.99, 1.0), crest * 0.6);
          float foam = 0.0;
          for (int i = 0; i < 10; i++) { vec4 f = uFoam[i]; if (f.w < 0.0) continue;
            float r = length(vW.xz - f.xy); float band = 1.0 - smoothstep(0.0, 0.5 + f.w * 0.4, abs(r - f.z - sin(uTime * 2.0 + r * 3.0) * 0.12));
            foam = max(foam, band * (0.55 + 0.45 * vn(vW.xz * 3.0 + uTime))); }
          c = mix(c, vec3(1.0), foam * 0.85);
          vec3 v = normalize(cameraPosition - vW);
          vec3 l = normalize(vec3(-0.45, 0.35, -0.85));
          float spec = pow(max(dot(reflect(-l, n), v), 0.0), 60.0);
          c += uSunC * spec * 0.9;
          float spark = step(0.996, hs(floor(vW.xz * 5.0) + floor(uTime * 3.0))) * (1.0 - smoothstep(15.0, 45.0, d));
          c += vec3(1.0) * spark * 0.35;
          float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          c = mix(c, uHor, fr * 0.2);
          c = mix(c, uHor, smoothstep(uFog.x, uFog.y, d));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sea.position.set(0, 0, -60);
  sea.receiveShadow = false;
  scene.add(sea);

  // ── bridge: spans, piers, broken stubs, railings, road shader via colour functions ──
  const road = (x, y, z) => {
    // asphalt with a dashed centre line and kerb lines
    if (y > DECK_Y - 0.05) {
      if (Math.abs(z + 0.55) < 0.07 && ((Math.floor((x + 400) / 1.6) % 2) === 0)) return '#fff6d0';
      if (Math.abs(z - (DW - 0.3)) < 0.06 || Math.abs(z + (DW - 0.3)) < 0.06) return '#ffd34d';
      return ((Math.floor(x * 0.7) + Math.floor(z * 1.3)) % 2 === 0) ? '#4a4f5c' : '#454a56';
    }
    return '#c9c2b6';
  };
  const bridge = new T.Group();
  scene.add(bridge);
  const spanParts = (x0, x1, broken) => {
    const P = [];
    const L = x1 - x0,
      cx = (x0 + x1) / 2;
    P.push(['xbox', [cx, DECK_Y - THICK / 2, 0], [L, THICK, DW * 2], road]);
    P.push(['box', [cx, DECK_Y - THICK - 0.45, -0.2], [L, 0.9, DW * 1.5], '#a8a196']); // girder
    P.push(['box', [cx, DECK_Y - THICK - 0.05, DW - 0.1], [L, 0.14, 0.24], '#ddd5c6']); // trim
    P.push(['box', [cx, DECK_Y - THICK - 0.05, -DW + 0.1], [L, 0.14, 0.24], '#ddd5c6']);
    // sidewalk + railings (back side) and front railing
    P.push(['box', [cx, DECK_Y + 0.12, -DW - 0.65], [L, 0.24, 1.3], '#d8d0c2']);
    P.push(['box', [cx, DECK_Y - THICK / 2 + 0.12, -DW - 0.65], [L, THICK + 0.24, 1.3], '#c9c2b6']);
    for (const z of [-DW - 1.25, DW - 0.05]) {
      P.push(['rbox', [cx, DECK_Y + (z < 0 ? 1.15 : 0.95), z], [L, 0.14, 0.14], '#ff7a4a']);
      P.push(['rbox', [cx, DECK_Y + (z < 0 ? 0.65 : 0.5), z], [L, 0.08, 0.08], '#ffffff']);
      for (let x = x0 + 0.8; x < x1 - 0.3; x += 1.6) P.push(['rbox', [x, DECK_Y + (z < 0 ? 0.6 : 0.45), z], [0.12, z < 0 ? 1.1 : 0.95, 0.12], '#ffffff']);
    }
    // jagged broken end with rebar
    if (broken) {
      const ex = broken < 0 ? x1 : x0;
      const s = broken < 0 ? 1 : -1;
      for (let k = 0; k < 6; k++) {
        const z = -DW + 0.4 + k * 0.85;
        P.push(['rbox', [ex + s * (0.15 + (k % 3) * 0.12), DECK_Y - 0.35 - (k % 2) * 0.12, z], [0.5, 0.55 + (k % 2) * 0.25, 0.7], '#b8b0a2', [0.2 * s, 0.3, 0.3 * (k % 2 ? 1 : -1)]]);
        P.push(['cyl', [ex + s * 0.55, DECK_Y - 0.3 - (k % 2) * 0.2, z + 0.2], [0.035, 0.9, 0.035], '#8a5a3a', [0, 0, s * (1.2 + (k % 3) * 0.2)]]);
      }
    }
    return P;
  };
  add(merge([...spanParts(-70, -HALF, -1), ...spanParts(HALF, 70, 1)]), toy, ink, bridge);
  // piers (two pairs near the gap + far ones), base rings
  {
    const P = [];
    for (const x of [-HALF - 2.2, HALF + 2.2, -22, 22, -38, 38, -54, 54]) {
      P.push(['rbox', [x, (DECK_Y - THICK - 0.9) / 2 - 1, 0], [1.6, DECK_Y - THICK - 0.9 + 2, 2.6], '#c9c0b0']);
      P.push(['rbox', [x, DECK_Y - THICK - 0.95, 0], [2.2, 0.4, DW * 2], '#b8afa0']);
      P.push(['cyl', [x, 0.05, 0], [1.6, 0.5, 1.9], '#8a8478']);
    }
    add(merge(P), toy, ink, bridge);
  }
  // the rock in the gap the hero stands on: its top follows the feet; pushed down → cracks + splashes
  const rockC = ['#8a8a92', '#9a968e', '#7a7a84', '#a8a49a'];
  const pier = add(
    merge([
      ...Array.from({ length: 9 }, (_, k) => ['lowball', [Math.cos(k * 2.1) * 0.35, -0.55 - k * 0.75, Math.sin(k * 2.1) * 0.3], [1.25 + (k % 3) * 0.15, 0.7, 1.1 + (k % 2) * 0.15], rockC[k % 4], [0.2 * k, k, 0.1]]),
      ['lowball', [0, -0.28, 0], [1.15, 0.36, 0.95], '#a8a49a', [0, 0.4, 0]],
      ['lowball', [0.55, -0.2, 0.3], [0.45, 0.3, 0.4], '#8a8a92', [0.3, 0.2, 0.2]],
      ['lowball', [-0.6, -0.25, -0.2], [0.5, 0.32, 0.45], '#9a968e', [0.1, 0.9, 0.3]],
      ['lowball', [0.2, -0.85, 0.75], [0.35, 0.25, 0.3], '#5aa860'],
      ['lowball', [-0.4, -0.95, 0.7], [0.3, 0.18, 0.25], '#4a9a50'],
    ]),
    toy,
    ink,
    bridge,
  );
  pier.position.z = DW;
  const pierTop = add(merge([...Array.from({ length: 6 }, (_, k) => ['box', [Math.cos(k * 1.05) * 0.45, 0.07, Math.sin(k * 1.05) * 0.38], [0.75, 0.035, 0.06], '#2a2a32', [0, k * 1.05 + 0.3, 0]])]), toy, null, bridge, false);
  pierTop.position.z = DW;
  pierTop.visible = false;
  // the two halves of the broken deck (pivot at the stubs)
  const halfParts = (s) => {
    // local x runs from the stub (0) toward the middle (s * HALF)
    const P = [];
    const cx = (s * HALF) / 2;
    P.push(['xbox', [cx, -THICK / 2, 0], [HALF, THICK, DW * 2], (x, y, z) => road(x + (s < 0 ? HALF : -HALF), y + DECK_Y, z)]);
    P.push(['box', [cx, -THICK - 0.32, -0.2], [HALF, 0.64, DW * 1.4], '#a8a196']);
    P.push(['rbox', [cx, 1.15, -DW - 0.05], [HALF, 0.14, 0.14], '#ff7a4a']);
    P.push(['rbox', [cx, 0.65, -DW - 0.05], [HALF, 0.08, 0.08], '#ffffff']);
    for (let k = 0.6; k < HALF; k += 1.6) P.push(['rbox', [s * k, 0.6, -DW - 0.05], [0.12, 1.1, 0.12], '#ffffff']);
    P.push(['box',[cx,-.365,DW+.019],[HALF-.1,.57,.05],'#243855']);
    for(const y of [-.1,-.63])P.push(['box',[cx,y,DW+.062],[HALF-.07,.077,.11],'#6b87a4']);
    for(let j=0;j<6;j++){
      const x=s*(j+.5);
      P.push(['box',[x,-.365,DW+.066],[.45,.424,.065],'#ffbb2c',[0,0,-s*.55]]);
      for(const y of [-.214,-.52])P.push(['cyl',[x-.4*s,y,DW+.073],[.042,.048,.042],'#d6ebf9',[Math.PI/2,0,0]]);
      P.push(['box',[x,.016,DW-.21],[.76,.024,.086],'#fff4cc']);
    }
    // front railing is torn off: a few bent posts only
    P.push(['rbox', [s * 0.8, 0.45, DW - 0.05], [0.12, 0.9, 0.12], '#ffffff']);
    P.push(['rbox', [s * 2.2, 0.35, DW - 0.05], [0.12, 0.7, 0.12], '#ffffff', [0.5, 0, 0]]);
    // cracked middle edge
    for (let k = 0; k < 6; k++) {
      const z = -DW + 0.4 + k * 0.85;
      P.push(['rbox', [s * (HALF - 0.12 - (k % 3) * 0.1), -0.3 - (k % 2) * 0.1, z], [0.35, 0.5, 0.7], '#b8b0a2', [0.3, 0.4, 0.2 * (k % 2 ? 1 : -1)]]);
      P.push(['cyl', [s * (HALF + 0.15), -0.35, z + 0.25], [0.03, 0.7, 0.03], '#8a5a3a', [0, 0, s * 1.3]]);
    }
    return P;
  };
  const halves = [-1, 1].map((s) => {
    const g = new T.Group();
    g.position.set(s * HALF, DECK_Y, 0);
    bridge.add(g);
    const inner = new T.Group();
    g.add(inner);
    add(merge(halfParts(-s)), toy, ink, inner);
    return { g, inner, s };
  });
  // traffic light on the left stub
  const light = new T.Group();
  light.position.set(0.55, 0, DW - 0.45); // on the broken slab next to the stub: it tilts with the deck
  halves[0].g.add(light);
  add(merge([['cyl', [0, 1.6, 0], [0.09, 3.2, 0.09], '#3a3f4c'], ['rbox', [0.35, 3.1, 0.15], [0.62, 1.3, 0.5], '#2a2f3a'], ['rbox', [0.35, 3.82, 0.15], [0.7, 0.12, 0.56], '#2a2f3a']]), toy, ink, light);
  const lampMat = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
  const redLamp = new T.Mesh(new T.SphereGeometry(0.2, 14, 10), lampMat('#ff3a3a'));
  const greenLamp = new T.Mesh(new T.SphereGeometry(0.2, 14, 10), lampMat('#3aff7a'));
  redLamp.position.set(0.35, 3.38, 0.42);
  greenLamp.position.set(0.35, 2.84, 0.42);
  light.add(redLamp, greenLamp);
  // stage extras: lamps (night), suspension towers + cables (typhoon), steel truss (rail), A-pylon (finale)
  const extras = [new T.Group(), new T.Group(), new T.Group(), new T.Group(), new T.Group()];
  extras.forEach((g) => (scene.add(g), (g.visible = false)));
  {
    // 0: misty beam bridge — lamp-less, distant islands
    const P = [];
    for (const [x, z, s] of [
      [-60, -120, 22],
      [40, -140, 28],
      [95, -110, 18],
      [-120, -150, 30],
    ])
      P.push(['lowball', [x, -2, z], [s, s * 0.45, s * 0.7], '#6aa86a'], ['lowball', [x + s * 0.3, s * 0.18, z + 4], [s * 0.5, s * 0.3, s * 0.4], '#7fbf72']);
    add(merge(P), toy, null, extras[0], false);
    // 1: rain night — lamp posts with glowing heads
    const L = [];
    for (let x = -46; x <= 46; x += 10) {
      if (Math.abs(x) < HALF + 1) continue;
      L.push(['cyl', [x, DECK_Y + 2, -DW - 1.0], [0.08, 4, 0.08], '#3a3f4c'], ['rbox', [x, DECK_Y + 4, -DW - 0.5], [0.12, 0.12, 1.1], '#3a3f4c']);
    }
    add(merge(L), toy, ink, extras[1]);
    const heads = [];
    for (let x = -46; x <= 46; x += 10) if (Math.abs(x) >= HALF + 1) heads.push({ x, y: DECK_Y + 3.88, z: -DW + 0.05, s: 0.26 });
    scatter(new T.SphereGeometry(1, 10, 8), heads, { line: null, cast: false, mat: lampMat('#fff2b0'), parent: extras[1] });
    // 2: typhoon suspension — two towers and sagging main cables with hangers
    const S = [];
    for (const x of [-20, 20]) {
      for (const z of [-DW - 0.8, DW + 0.4]) S.push(['rbox', [x, 10, z], [1.2, 20, 1.2], '#d84a3a']);
      S.push(['rbox', [x, 19, -0.2], [1.2, 1.4, DW * 2 + 1.2], '#d84a3a'], ['rbox', [x, 13, -0.2], [1, 0.9, DW * 2 + 1.2], '#d84a3a']);
    }
    for (const z of [-DW - 0.8, DW + 0.4]) {
      let px = -60,
        py = DECK_Y + 2;
      for (let x = -58; x <= 60; x += 2) {
        const ax = Math.abs(x);
        const y = ax > 20 ? 20 - (ax - 20) * 0.35 : DECK_Y + 2 + (Math.pow(ax / 20, 2) * (20 - DECK_Y - 2));
        const dx = x - px,
          dy = y - py;
        S.push(['box', [(x + px) / 2, (y + py) / 2, z], [Math.hypot(dx, dy) + 0.05, 0.22, 0.22], '#e85a3a', [0, 0, Math.atan2(dy, dx)]]);
        if (ax > HALF + 0.5 && ax < 20 && x % 4 === 0) S.push(['box', [x, (y + DECK_Y) / 2, z], [0.06, y - DECK_Y, 0.06], '#3a3f4c']);
        px = x;
        py = y;
      }
    }
    add(merge(S), toy, ink, extras[2]);
    // 3: rail bridge — red steel truss along the spans + rails
    const R = [];
    for (const z of [-DW - 0.2, DW + 0.2]) {
      for (const [x0, x1] of [
        [-60, -HALF - 0.3],
        [HALF + 0.3, 60],
      ]) {
        R.push(['box', [(x0 + x1) / 2, DECK_Y + 4, z], [x1 - x0, 0.35, 0.35], '#c8402e']);
        for (let x = x0; x < x1 - 0.1; x += 4) {
          R.push(['box', [x, DECK_Y + 2, z], [0.3, 4, 0.3], '#c8402e']);
          const a = Math.atan2(4, 4);
          R.push(['box', [x + 2, DECK_Y + 2, z], [Math.hypot(4, 4), 0.22, 0.22], '#e0563e', [0, 0, (x / 4) % 2 ? a : -a]]);
        }
      }
    }
    add(merge(R), toy, ink, extras[3]);
    // 4: cable-stayed finale — a tall A pylon behind the safe side with fans of stay cables
    const A = [];
    const PX = 22;
    A.push(['rbox', [PX, 15, -DW - 1.6], [1.6, 32, 1.6], '#f2ead8', [0.08, 0, 0]], ['rbox', [PX, 15, DW + 1.2], [1.6, 32, 1.6], '#f2ead8', [-0.08, 0, 0]]);
    A.push(['rbox', [PX, 30, -0.2], [1.8, 2.5, 2.4], '#f2ead8'], ['rbox', [PX, 31.8, -0.2], [0.6, 1.2, 0.6], '#ff5a4a']);
    for (const z of [-DW - 0.4, DW + 0.1])
      for (let k = 1; k <= 7; k++)
        for (const s of [-1, 1]) {
          const x1 = PX + s * k * 3.6,
            y0 = 29 - k * 0.9;
          if (x1 > -HALF + 0.5 && x1 < HALF + 0.5) continue;
          const dx = x1 - PX,
            dy = DECK_Y + 0.4 - y0;
          A.push(['box', [(PX + x1) / 2, (y0 + DECK_Y + 0.4) / 2, z * 0.92], [Math.hypot(dx, dy), 0.1, 0.1], '#ffffff', [0, 0, Math.atan2(dy, dx)]]);
        }
    add(merge(A), toy, ink, extras[4]);
  }
  // shore with a city skyline far behind
  {
    const P = [];
    const rnd = rndS(7);
    for (let i = 0; i < 26; i++) {
      const x = -150 + i * 12 + rnd() * 6,
        h = 10 + rnd() * 26;
      const z=-123-rnd()*19,w=8+rnd()*4;
      for(let y=3;y<h-2;y+=3.4) P.push(['box',[x,y,z+4.08],[w*.8,1.22,.14],i%3?'#55759a':'#f9ce90']);
      if(i%3===1) P.push(['box',[x,h,z],[w*.55,3,5],'#587598'],['cyl',[x,h+3,z],[.19,5,.19],'#546280']);
      P.push(['box', [x, h / 2 - 1,z], [w, h, 8], ['#b8c4d8', '#c8bcd8', '#d8c8b8', '#a8bcd0'][i % 4]]);
    }
    P.push(['box', [0, -0.5, -142], [400, 2, 60], '#9ab88a']);
    add(merge(P), toy, null, scene, false);
  }

  // ── vehicles ──
  const CAR_COLS = ['#ff5a5a', '#4aa8ff', '#ffd23a', '#5ad06a', '#ff8ad0', '#ffffff', '#ff9a3a', '#9a7aff'];
  const SKIN = ['#ffd2b0', '#f0b48a', '#c98a5e', '#ffdcc0'];
  const head = (x, y, z, k, s = 1) => [
    ['ball', [x, y, z], [0.17 * s, 0.17 * s, 0.17 * s], SKIN[k % 4]],
    ['ball', [x, y + 0.08 * s, z - 0.02], [0.18 * s, 0.12 * s, 0.17 * s], ['#3a2a22', '#6a4428', '#1e1e28', '#a8642e'][k % 4]],
    ['lowball', [x + 0.06 * s, y + 0.02, z + 0.15 * s], [0.03, 0.035, 0.02], '#1d2430'],
    ['lowball', [x - 0.06 * s, y + 0.02, z + 0.15 * s], [0.03, 0.035, 0.02], '#1d2430'],
  ];
  const wheels = (len, w, r = 0.3) => [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [['wheel', [sx * (len / 2 - 0.5), r, sz * (w / 2 - 0.02)], [0.28 * r * 3.3, r, r], '#262a33'], ['wheel', [sx * (len / 2 - 0.5), r, sz * (w / 2 + 0.03)], [0.1, r * 0.5, r * 0.5], '#d8dce6']]));
  const geoCache = new Map();
  function vehGeo(kind, col) {
    const key = kind + col;
    if (geoCache.has(key)) return geoCache.get(key);
    const C = CAR_COLS[col % 8],
      glass = '#a8e0ff',
      P = [];
    if (kind === 'car') {
      P.push(['rbox', [0, 0.62, 0], [2.3, 0.62, 1.4], C], ['rbox', [-0.15, 1.12, 0], [1.3, 0.55, 1.28], C]);
      P.push(['rbox', [-0.12, 1.14, 0], [1.18, 0.42, 1.31], glass], ['rbox', [-0.15, 1.42, 0], [1.25, 0.08, 1.2], C]);
      P.push(['rbox', [1.16, 0.55, 0], [0.08, 0.22, 1.3], '#e8ecf4'], ['rbox', [-1.16, 0.55, 0], [0.08, 0.22, 1.3], '#e8ecf4']);
      P.push(['ball', [1.15, 0.72, 0.48], [0.07, 0.09, 0.14], '#fff6c0'], ['ball', [1.15, 0.72, -0.48], [0.07, 0.09, 0.14], '#fff6c0'], ['ball', [-1.15, 0.72, 0.5], [0.06, 0.08, 0.12], '#ff4a4a'], ['ball', [-1.15, 0.72, -0.5], [0.06, 0.08, 0.12], '#ff4a4a']);
      P.push(...head(0.18, 1.12, 0.32, col), ...head(-0.5, 1.1, -0.3, col + 1, 0.8));
      P.push(...wheels(2.3, 1.4));
    } else if (kind === 'van') {
      P.push(['rbox', [0, 1.0, 0], [2.8, 1.3, 1.5], C], ['rbox', [0.95, 1.25, 0], [0.7, 0.6, 1.53], glass], ['rbox', [-0.3, 1.3, 0], [1.6, 0.42, 1.53], glass]);
      P.push(['rbox', [0, 1.66, 0], [2.6, 0.08, 1.4], '#ffffff'], ['rbox', [0, 0.62, 0], [2.86, 0.14, 1.56], '#e8ecf4']);
      P.push(['ball', [1.42, 0.78, 0.52], [0.07, 0.1, 0.14], '#fff6c0'], ['ball', [1.42, 0.78, -0.52], [0.07, 0.1, 0.14], '#fff6c0']);
      P.push(...head(0.9, 1.26, 0.35, col), ...head(-0.1, 1.3, 0.35, col + 2, 0.85), ...head(-0.75, 1.3, 0.35, col + 3, 0.7));
      P.push(...wheels(2.8, 1.5, 0.32));
    } else if (kind === 'bus') {
      const bc = ['#ffb02e', '#3ac0a8', '#ff6a5a'][col % 3];
      P.push(['rbox', [0, 1.25, 0], [4.6, 1.8, 1.7], bc], ['rbox', [0, 1.55, 0], [4.4, 0.6, 1.73], glass], ['rbox', [2.26, 1.4, 0], [0.12, 1.0, 1.5], glass]);
      P.push(['rbox', [0, 2.2, 0], [4.3, 0.14, 1.5], '#ffffff'], ['rbox', [0, 0.75, 0], [4.66, 0.18, 1.76], '#ffffff'], ['rbox', [2.0, 2.38, 0], [0.5, 0.2, 1.0], '#3a3f4c']);
      for (let k = 0; k < 5; k++) P.push(...head(1.7 - k * 0.85, 1.55, 0.42, col + k, 0.9));
      for (let k = 0; k < 4; k++) P.push(['box', [1.1 - k * 0.95, 1.55, 0.87], [0.06, 0.6, 0.03], '#ffffff']);
      P.push(['ball', [2.3, 0.9, 0.6], [0.07, 0.1, 0.14], '#fff6c0'], ['ball', [2.3, 0.9, -0.6], [0.07, 0.1, 0.14], '#fff6c0']);
      P.push(...wheels(4.6, 1.7, 0.38).map(([g, p, s, c]) => [g, [p[0] * 0.85, p[1], p[2]], s, c]));
    } else if (kind === 'truck') {
      P.push(['rbox', [1.85, 1.05, 0], [1.3, 1.5, 1.6], C], ['rbox', [2.25, 1.35, 0], [0.5, 0.6, 1.62], glass], ['rbox', [-0.6, 1.4, 0], [3.6, 2.0, 1.75], (x, y) => (Math.floor(y * 2.2) % 2 ? '#e8ecf4' : '#d8dee8')]);
      P.push(['rbox', [-0.6, 1.4, 0.88], [3.0, 0.7, 0.03], '#ff5a4a'], ['rbox', [0, 0.45, 0], [5.0, 0.2, 1.4], '#3a3f4c']);
      P.push(...head(2.05, 1.38, 0.4, col));
      P.push(['ball', [2.5, 0.75, 0.6], [0.07, 0.1, 0.14], '#fff6c0'], ['ball', [2.5, 0.75, -0.6], [0.07, 0.1, 0.14], '#fff6c0']);
      P.push(...wheels(5.0, 1.6, 0.38), ['wheel', [0.2, 0.38, 0.8], [0.32, 0.38, 0.38], '#262a33'], ['wheel', [0.2, 0.38, -0.8], [0.32, 0.38, 0.38], '#262a33']);
    } else if (kind === 'loco') {
      P.push(['rbox', [0, 1.35, 0], [4.2, 1.9, 1.9], '#2f62e0'], ['rbox', [1.6, 2.4, 0], [1.0, 0.8, 1.8], '#2f62e0'], ['rbox', [1.85, 2.4, 0], [0.5, 0.5, 1.82], glass]);
      P.push(['rbox', [0, 1.1, 0], [4.25, 0.3, 1.94], '#ffd23a'], ['cone', [2.25, 1.0, 0], [0.9, 0.5, 0.9], '#ffd23a', [0, 0, -Math.PI / 2]], ['ball', [2.5, 1.5, 0], [0.12, 0.16, 0.16], '#fff6c0']);
      P.push(...head(1.7, 2.35, 0.45, col));
      P.push(...wheels(4.2, 1.6, 0.34));
    } else if (kind === 'wagon') {
      P.push(['rbox', [0, 1.35, 0], [3.6, 1.9, 1.9], '#ff5a4a'], ['rbox', [0, 1.6, 0], [3.4, 0.55, 1.93], glass], ['rbox', [0, 2.35, 0], [3.5, 0.12, 1.7], '#ffffff'], ['rbox', [0, 0.85, 0], [3.65, 0.2, 1.94], '#ffffff']);
      for (let k = 0; k < 4; k++) P.push(...head(1.2 - k * 0.8, 1.6, 0.48, col + k, 0.9));
      P.push(...wheels(3.6, 1.6, 0.34));
    }
    const lift = kind === 'loco' || kind === 'wagon' ? 0.05 : 0;
    const g = merge(P.map(([gk, p, ...rest]) => [gk, [p[0], p[1] + lift, p[2]], ...rest]));
    geoCache.set(key, g);
    return g;
  }
  const vehRoot = new T.Group();
  scene.add(vehRoot);
  let vobjs = [];
  function buildVehicles(r) {
    for (const o of vobjs) for (const m of o.parts) vehRoot.remove(m.g);
    vobjs = r.cars.map((c) => {
      const parts = [];
      if (c.kind === 'train') {
        // loco + 3 wagons, each placed on the deck at its own centre
        const segs = [
          ['loco', 4.2],
          ['wagon', 3.6],
          ['wagon', 3.6],
          ['wagon', 3.6],
        ];
        let off = 0;
        for (const [k, l] of segs) {
          const g = new T.Group();
          add(vehGeo(k, c.col), toy, ink, g);
          vehRoot.add(g);
          parts.push({ g, off: off + l / 2, len: l });
          off += l + 0.15;
        }
      } else {
        const g = new T.Group();
        add(vehGeo(c.kind, c.col), toy, ink, g);
        vehRoot.add(g);
        parts.push({ g, off: c.len / 2, len: c.len });
      }
      return { c, parts, bob: Math.random() * 6, spin: 0, done: false };
    });
  }
  // rails across the gap for the train bridge
  const rails = new T.Group();
  scene.add(rails);

  // ── characters ──
  const INK0 = new T.Color(0x18203a),
    VEIN = new T.Color('#ff2a3a');
  const gritGeo = merge([['box', [0, 0, 0], [0.2, 0.075, 0.02], '#ffffff'], ...[-0.06, 0, 0.06].map((x) => ['box', [x, 0, 0.012], [0.012, 0.075, 0.01], '#2a2030']), ['box', [0, 0, 0.012], [0.2, 0.01, 0.01], '#2a2030']]);
  const gritMat = new T.MeshBasicMaterial({ vertexColors: true });
  const heroes = HEROES.map((_, i) => {
    const h = makeHero(i);
    h.root.visible = false;
    h.root.scale.setScalar(HERO_SCALE);
    scene.add(h.root);
    h.blink = 0;
    h.punch = 0;
    h.ph = 0;
    h.grit = new T.Mesh(gritGeo, gritMat);
    h.grit.position.set(0, 0.13, 0.252);
    h.grit.visible = false;
    h.head.add(h.grit);
    return h;
  });
  // the plaza statue: bronze hero holding a slab overhead
  let statue = null;
  const plaza = new T.Group();
  plaza.position.set(PLAZA.x, 0, PLAZA.z);
  scene.add(plaza);
  const statueRoot = new T.Group();
  statueRoot.position.set(-3.2, 0, -4.2);
  plaza.add(statueRoot);
  {
    const P = [];
    P.push(['disc', [0, -0.15, 0], [9, 0.9, 7], (x, y, z) => ((Math.floor(x * 1.4) + 40) % 2 ? '#e8c89a' : '#dcb888')]);
    P.push(['disc', [0, 0.33, 0], [9.1, 0.12, 7.1], '#f6e8d0']);
    P.push(['cyl', [-3.2, 0.75, -4.2], [1.3, 1.1, 1.3], '#d8ccb8'], ['cyl', [-3.2, 1.35, -4.2], [1.15, 0.18, 1.15], '#efe6d6'], ['rbox', [-3.2, 0.8, -2.95], [1.6, 0.5, 0.08], '#ffd25a']);
    // railing posts around the deck + bunting flags
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      if (Math.sin(a) > 0.55) continue;
      P.push(['cyl', [Math.cos(a) * 8.7, 0.9, Math.sin(a) * 6.7], [0.08, 1.1, 0.08], '#ffffff']);
    }
    for (let k = 0; k < 5; k++) {
      const x = -6 + k * 3;
      P.push(['cyl', [x, 2.6, -5.8], [0.07, 5, 0.07], '#f4f4f4']);
    }
    add(merge(P), toy, ink, plaza);
  }
  // stage flags behind the plaza: raised once that bridge is fixed
  const flags = [0, 1, 2, 3, 4].map((k) => {
    const f = add(merge([['box', [0.5, 0, 0], [1, 0.62, 0.04], ['#ff5a6a', '#4ab0ff', '#7ad868', '#ffcf3a', '#c08aff'][k]], ['box', [0.5, 0, 0.03], [0.3, 0.3, 0.02], '#ffffff', [0, 0, 0.785]]]), toy, ink, plaza);
    f.position.set(-6 + k * 3 + 0.05, 1, -5.8);
    return f;
  });
  function setStatue(i, total) {
    if (statue) statueRoot.remove(statue.root);
    statue = makeHero(i, true);
    statueRoot.add(statue.root);
    const sc = 1.0 + Math.min(0.7, total / 260);
    statue.root.scale.setScalar(sc);
    statue.root.position.y = 1.44;
    statue.arms[0].rotation.x = statue.arms[1].rotation.x = -2.95;
    statue.arms[0].rotation.z = 0.25;
    statue.arms[1].rotation.z = -0.25;
    statue.legs[0].rotation.z = -0.18;
    statue.legs[1].rotation.z = 0.18;
    const slab = add(merge([['rbox', [0, 0, 0], [2.4, 0.36, 1.1], '#c8a464'], ['box', [0, 0.19, 0], [2.3, 0.02, 0.06], '#f2d48a']]), toy, ink, statue.root);
    slab.position.y = 2.85;
    if (statue.cape) statue.cape.rotation.x = 0.25;
  }

  // crowd: safe-side sidewalk (grows as cars pass) + plaza fans (grow with your total)
  const CROWD_N = 120;
  const crowdGeos = [0, 1, 2, 3].map((v) => crowdGeo(v));
  const crowdSets = crowdGeos.map((g) => {
    const m = new T.InstancedMesh(g, toy, CROWD_N / 4);
    m.count = 0;
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    const o = new T.InstancedMesh(g, ink, CROWD_N / 4);
    o.instanceMatrix = m.instanceMatrix;
    o.count = 0;
    o.frustumCulled = false;
    scene.add(o);
    for (let i = 0; i < CROWD_N / 4; i++) m.setColorAt(i, cc.set(['#ff7a6a', '#6ab8ff', '#ffd25a', '#8ad86a', '#c89aff', '#ff9ad0', '#5ad8c8', '#ffffff'][(i * 3 + 1) % 8]));
    return { m, o };
  });
  // little flags the kids wave (instanced)
  const flagGeo = merge([['cyl', [0, 0.5, 0], [0.025, 1, 0.025], '#8a5a3a'], ['box', [0.2, 0.85, 0], [0.38, 0.26, 0.02], TINT]]);
  const flagMesh = new T.InstancedMesh(flagGeo, toy, CROWD_N);
  flagMesh.count = 0;
  flagMesh.frustumCulled = false;
  scene.add(flagMesh);
  for (let i = 0; i < CROWD_N; i++) flagMesh.setColorAt(i, cc.set(['#ff4a5a', '#ffd23a', '#4ab0ff', '#5ad06a'][i % 4]));
  const crowdSpots = [];
  {
    const rnd = rndS(5);
    for (let i = 0; i < CROWD_N; i++) {
      const row = i % 2;
      crowdSpots.push({ x: HALF + 0.45 + (i >> 1) * 0.5 + rnd() * 0.15, y: DECK_Y + 0.24, z: -DW - 0.3 - row * 0.5, r: -0.5 + rnd() * 0.3, ph: rnd() * 6, s: (i % 5 === 0 ? 0.72 : 0.92) + rnd() * 0.12, flag: i % 3 === 0 });
    }
  }
  const fanSpots = [];
  {
    const rnd = rndS(9);
    for (let i = 0; i < CROWD_N; i++) {
      const a = (rnd() - 0.5) * 2.4,
        rr = 4.6 + rnd() * 3.4;
      const x = Math.sin(a) * rr,
        z = -Math.cos(a) * rr * 0.62 - 0.6;
      if (Math.hypot(x + 3.2, z + 4.2) < 1.8) continue;
      fanSpots.push({ x, y: 0.4, z, r: Math.atan2(-x, 4), ph: rnd() * 6, s: 0.9 + rnd() * 0.2, flag: i % 4 === 0 });
    }
  }

  // ── fx: particles, splash rings, rain, shield / ice / pillar / vine / thruster props ──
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
  const RN = 12;
  const ringMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false });
  const ringMesh = new T.InstancedMesh(new T.RingGeometry(0.75, 1, 32).rotateX(-Math.PI / 2), ringMat, RN);
  ringMesh.frustumCulled = false;
  scene.add(ringMesh);
  const rings = Array.from({ length: RN }, () => ({ life: 0 }));
  let rNext = 0;
  function ring(x, z, s = 1) {
    const o = rings[rNext];
    rNext = (rNext + 1) % RN;
    Object.assign(o, { x, z, s, life: 1 });
  }
  const RAIN = 260;
  const rainMesh = new T.InstancedMesh(new T.BoxGeometry(0.03, 0.9, 0.03), new T.MeshBasicMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.5, depthWrite: false }), RAIN);
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  scene.add(rainMesh);
  const rainD = Array.from({ length: RAIN }, () => ({ x: (Math.random() - 0.5) * 40, y: Math.random() * 20, z: Math.random() * 22 - 6 }));
  const glowMat = new T.MeshBasicMaterial({ color: '#7ad0ff', transparent: true, opacity: 0.3, depthWrite: false });
  const shield = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 24, 1, true, 0, Math.PI), glowMat);
  shield.visible = false;
  scene.add(shield);
  const pillar = add(merge([...Array.from({ length: 6 }, (_, k) => ['rbox', [Math.cos(k) * 0.3, k * 1.0 + 0.5, Math.sin(k) * 0.3], [1.4 - k * 0.06, 1.05, 1.3], ['#c87a5a', '#d8946a', '#b86a4a'][k % 3], [0, k * 0.7, 0.05]])]), toy, ink, scene);
  pillar.visible = false;
  const iceMat = new T.MeshStandardMaterial({ color: '#bfeaff', transparent: true, opacity: 0.75, roughness: 0.1, metalness: 0.1, emissive: '#3a9aff', emissiveIntensity: 0.25 });
  const ice = new T.Mesh(new T.BoxGeometry(1, 1, 1), iceMat);
  ice.visible = false;
  scene.add(ice);
  const vineMesh = add(merge([...Array.from({ length: 10 }, (_, k) => ['cyl', [0, k * 0.55, 0], [0.12, 0.6, 0.12], k % 2 ? '#3aa83a' : '#56c539', [0, 0, Math.sin(k) * 0.4]]), ...Array.from({ length: 6 }, (_, k) => ['ball', [0.2 * (k % 2 ? 1 : -1), k * 0.9 + 0.3, 0.1], [0.22, 0.1, 0.16], '#afff42'])]), toy, ink, scene);
  vineMesh.visible = false;
  const vine2 = vineMesh.clone();
  scene.add(vine2);
  vine2.visible = false;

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
    camera.fov = camera.aspect < 0.75 ? 50 : 38;
    camera.updateProjectionMatrix();
  }
  resize();
  const camPos = new T.Vector3(0, 3, 50),
    camLook = new T.Vector3(0, 1.6, 30),
    tV = new T.Vector3(),
    tL = new T.Vector3();
  let shakeA = 0,
    punchK = 0,
    time = 0,
    pick = 0,
    cheer = 0,
    theme = -1,
    curR = null,
    snapNext = true;
  const heroPos = new T.Vector3();

  function setTheme(th) {
    if (th === theme) return;
    theme = th;
    const T0 = THEMES[th];
    skyU.uTop.value.set(T0.sky[0]);
    HOR.set(T0.sky[1]);
    skyU.uSunC.value.set(T0.sky[2]);
    scene.fog.color.copy(HOR);
    scene.fog.far = T0.fog;
    scene.fog.near = T0.mist ? 55 : 70;
    seaU.uFog.value.set(scene.fog.near, T0.fog);
    seaU.uDeep.value.set(T0.sea[0]);
    seaU.uLight.value.set(T0.sea[1]);
    seaU.uSunC.value.set(T0.sky[2]);
    seaU.uStorm.value = T0.storm ? 1 : 0;
    uNight.value = T0.night;
    sun.color.set(T0.sky[2]).lerp(cc.set('#ffffff'), 0.3);
    sun.intensity = 3.1 - T0.night * 1.6;
    hemi.intensity = 0.4 - T0.night * 0.1;
    rim.intensity = 1.4 + T0.night * 0.8;
    rim.color.set(T0.night > 0.5 ? '#8ab8ff' : '#bfe0ff');
    scene.environmentIntensity = 0.32 - T0.night * 0.14;
    lampL.intensity = T0.night > 0.5 ? 40 : 0;
    rainMesh.visible = !!T0.rain;
    extras.forEach((g, i) => (g.visible = i === th));
    rails.visible = th === 3;
  }
  setTheme(0);
  {
    // rails over the spans for the train bridge (static on spans, the gap halves get their own)
    const P = [];
    for (const z of [LANE - 0.55, LANE + 0.55]) for (const [a, b] of [[-70, -HALF], [HALF, 70]]) P.push(['box', [(a + b) / 2, DECK_Y + 0.06, z], [b - a, 0.12, 0.12], '#b8c0cc']);
    for (const [a, b] of [[-70, -HALF], [HALF, 70]]) for (let x = a; x < b; x += 0.9) P.push(['box', [x, DECK_Y + 0.02, LANE], [0.25, 0.06, 1.7], '#7a5a40']);
    add(merge(P), toy, null, rails, false);
    for (const hv of halves) {
      const Q = [];
      for (const z of [LANE - 0.55, LANE + 0.55]) Q.push(['box', [(-hv.s * HALF) / 2, 0.06, z], [HALF, 0.12, 0.12], '#b8c0cc']);
      const m = add(merge(Q), toy, null, hv.inner, false);
      m.userData.rail = true;
      rails.userData.halves = (rails.userData.halves || []).concat(m);
    }
  }

  // hero pose / position (the hold pose comes from pose.mjs so the gloves always touch the slab)
  let vsag = 0,
    dip = 0,
    heave = 0,
    lastPush = false,
    lastRock = ROCK_TOP,
    rockShake = 0;
  function heroWorld(r) {
    const h = r.hero;
    const P = holdPose(vsag, h.i === 2);
    if (h.mode === 'fly' && r.phase === 'play') return { x: h.x, y: h.y - 1.45 * HERO_SCALE, z: LANE + 0.2, fly: true, P };
    if (r.phase === 'intro') {
      const k = clamp(r.phaseT / (2.4 * 0.55), 0, 1);
      return { x: (1 - k) * 9, y: P.rootY + (1 - k) * 9, z: P.rootZ + (1 - k) * 4, fly: k < 1, P };
    }
    return { x: 0, y: P.rootY, z: P.rootZ, fly: false, P };
  }

  // ── per-frame ──
  let lastPhase = '';
  function update(r, dt, mode, ui = {}) {
    time += dt;
    shared.uTime.value = time;
    if (mode === 'plaza') return plazaUpdate(dt, ui);
    curR = r;
    setTheme(r.S.theme);
    plaza.visible = false;
    heroes.forEach((hm, i) => (hm.root.visible = i === r.hero.i));
    const hm = heroes[r.hero.i];
    // the deck as drawn: the real sag plus a little dip when a car rolls on, minus a heave on each push
    const pushNow = r.hero.pushing && r.phase === 'play';
    if (pushNow && !lastPush) heave = 1;
    lastPush = pushNow;
    dip = Math.max(0, dip - dt * 3.2);
    heave = Math.max(0, heave - dt * 3);
    vsag = clamp(r.sag + dip * 0.05 - Math.sin(heave * Math.PI) * 0.025, 0, 1);
    const sag = vsag;
    // deck halves
    const drop = dropOf(sag);
    const ang = Math.atan2(drop, HALF);
    halves[0].g.rotation.z = -ang;
    halves[1].g.rotation.z = ang;
    halves[0].inner.scale.x = halves[1].inner.scale.x = 1 / Math.cos(ang);
    const roll = r.roll || 0;
    halves.forEach((hv) => (hv.g.rotation.x = roll * 0.9));
    // hero
    const W = heroWorld(r);
    heroPos.set(W.x, W.y, W.z);
    animHero(hm, r, dt, W, ui);
    // rock under the feet: pushed into the sea once the hero is fully crouched; cracks + splashes
    const rockY = W.fly ? lastRock : W.P.rock;
    if (rockY < lastRock - 0.004 && Math.random() < 0.5) {
      burst((Math.random() - 0.5) * 2, 0.15, DW + 0.4 + Math.random() * 0.6, ['#ffffff', '#bfe8ff'], 2, 3, 0.14, { life: 0.5 });
      rockShake = 0.06;
    }
    lastRock = rockY;
    rockShake = Math.max(0, rockShake - dt * 0.4);
    pier.position.set((Math.random() - 0.5) * rockShake, rockY, W.fly ? pier.position.z : W.z - 0.05);
    pierTop.position.set(pier.position.x, rockY - 0.04, pier.position.z);
    pierTop.visible = W.P.crush > 0.05 || W.P.c > 0.85;
    // foam: piers + hero/pier + splashes
    const F = seaU.uFoam.value;
    const piersX = [-HALF - 2.2, HALF + 2.2, -22, 22];
    piersX.forEach((x, i) => F[i].set(x, 0, 1.8, 0.4));
    F[4].set(0, pier.position.z, 1.25 + Math.max(0, -lastRock) * 0.12, lastRock < 0.4 ? 1 : 0.45);
    // vehicles
    animVehicles(r, dt);
    // traffic light
    const go = r.cars.some((c) => c.st === 'drive' && !c.passed && c.x < -HALF + 0.5);
    greenLamp.material.color.set(go ? '#3aff7a' : '#1a4a2a');
    redLamp.material.color.set(go ? '#4a1a1a' : '#ff3a3a');
    // powers
    powerProps(r, dt, W);
    // crowd on the safe side: grows with cars through
    cheer = mode === 'end' ? 1.4 : Math.max(0, cheer - dt * 0.6);
    placeCrowd(crowdSpots, Math.min(CROWD_N, 8 + r.passed * 3), 0, 0, 1 + cheer);
    // rain
    if (rainMesh.visible) {
      rainD.forEach((d, i) => {
        d.y -= dt * 22;
        d.x -= dt * 3;
        if (d.y < 0) {
          d.y = 18 + Math.random() * 4;
          d.x = camLook.x + (Math.random() - 0.5) * 36;
        }
        dmy.position.set(d.x, d.y, d.z);
        dmy.rotation.set(0, 0, 0.12);
        dmy.scale.setScalar(1);
        dmy.updateMatrix();
        rainMesh.setMatrixAt(i, dmy.matrix);
      });
      rainMesh.instanceMatrix.needsUpdate = true;
    }
    stepFx(dt);
    // strain shake
    if (r.phase === 'play' && r.hero.pushing) shakeA = Math.max(shakeA, r.hero.strain * 0.1);
    // camera
    let tgt;
    if (mode === 'end') tgt = endCam();
    else tgt = gameCam(W.x, W.y + 2, W.fly && r.phase === 'play', ui.pull || 0);
    if (r.phase === 'finale' && mode !== 'end') {
      const k = Math.sin(clamp(r.phaseT / 3.4, 0, 1) * Math.PI);
      const E = endCam();
      tgt = tgt.map((v, i) => v.map((q, j) => q + (E[i][j] - q) * k * 0.7));
    }
    tV.set(...tgt[0]);
    tL.set(...tgt[1]);
    const k = snapNext ? 1 : 1 - Math.exp(-dt * (mode === 'end' ? 2 : 3.5));
    snapNext = false;
    camPos.lerp(tV, k);
    camLook.lerp(tL, k);
    applyCam(dt);
    lampL.position.set(camLook.x - 4, DECK_Y + 4, 2);
    sun.target.position.set(camLook.x, 2, 0);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 50);
    rim.target.position.copy(sun.target.position);
    rim.position.set(camLook.x + 14, 12, -30);
    lastPhase = r.phase;
  }
  function applyCam(dt) {
    camera.position.copy(camPos);
    if (shakeA > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeA;
      camera.position.y += (Math.random() - 0.5) * shakeA;
      shakeA = Math.max(0, shakeA - dt * 2.4);
    }
    camera.lookAt(camLook);
    const base = camera.aspect < 0.75 ? 50 : 38;
    camera.fov = base - punchK * 6;
    camera.updateProjectionMatrix();
    punchK = Math.max(0, punchK - dt * 2.5);
  }

  function animHero(hm, r, dt, W, ui) {
    const h = r.hero;
    const { root, body, head, eyes, arms, legs, cape, wings } = hm;
    root.scale.setScalar(HERO_SCALE);
    root.position.set(W.x, W.y, W.z);
    if(hm.hammer)hm.hammer.visible=!!W.fly;
    if(hm.shield){hm.shield.scale.setScalar(.72);hm.shield.position.set(-.24,-.32,-.24);hm.shield.rotation.set(W.fly?0:Math.PI+.48,-.32,0);}
    hm.ph += dt * 8;
    const strain = h.strain || 0;
    const pushing = h.pushing && r.phase === 'play';
    const end = r.phase === 'finale' || r.over;
    hm.blink -= dt;
    if (hm.blink < -0.12) hm.blink = 1.6 + Math.random() * 2.4;
    eyes.scale.y = hm.blink < 0 ? 0.12 : pushing && strain > 0.5 ? 0.45 : 1; // squint when straining
    hm.punch = Math.max(0, hm.punch - dt * 5);
    if (W.fly) {
      inkMat.color.copy(INK0);
      hm.grit.visible = false;
      // superhero flight: body tilts along the velocity, fist forward
      const vx = r.phase === 'intro' ? -6 : h.vx,
        vy = r.phase === 'intro' ? -6 : h.vy;
      const sp = Math.hypot(vx, vy);
      const want = vx >= 0 ? 1.35 : -1.35;
      body.rotation.y += (want - body.rotation.y) * (1 - Math.exp(-dt * 10));
      const tilt = h.carry.length ? 0.15 : clamp(sp / 12, 0, 1) * 1.1;
      body.rotation.x += (tilt - body.rotation.x) * (1 - Math.exp(-dt * 8));
      body.rotation.z = 0;
      body.position.set(0, 0.6, 0);
      const carrying = h.carry.length > 0;
      arms[0].rotation.x = carrying ? -2.9 : -2.9;
      arms[1].rotation.x = carrying ? -2.9 : -0.4 + Math.sin(time * 6) * 0.1;
      arms[0].rotation.z = carrying ? 0.3 : 0.1;
      arms[1].rotation.z = carrying ? -0.3 : -0.1;
      legs[0].rotation.set(0.15 + Math.sin(time * 9) * 0.1, 0, 0);
      legs[1].rotation.set(0.35 - Math.sin(time * 9) * 0.1, 0, 0);
      head.rotation.x = -0.6 * tilt;
      if (cape) cape.rotation.x = 0.7 + Math.sin(time * 12) * 0.12;
      wings.forEach((w, j) => (w.rotation.y = (j ? -1 : 1) * (0.5 + Math.sin(time * 10 + j) * 0.25)));
      body.scale.setScalar(1 + hm.punch * 0.06);
      if (Math.random() < 0.5) burst(W.x - Math.sign(vx || 1) * 0.6, W.y + 1.6, W.z, ['#ffffff', HEROES[h.i].col], 1, 0.6, 0.12, { grav: 0, life: 0.4 });
      return;
    }
    // holding the deck: gloves under the slab edge, crouching as it sinks, trembling more as strength runs out
    const P = W.P,
      J = P.j;
    const st = h.st;
    const want = end && r.phaseT > 2.3 ? -0.2 : -0.12;
    body.rotation.y += (want - body.rotation.y) * (1 - Math.exp(-dt * 8));
    const trem = end ? 0 : pushing ? 0.006 + 0.045 * (1 - st) + 0.015 * strain : h.mode === 'buckle' ? 0.05 : 0;
    body.position.set(Math.sin(time * 55) * trem, Math.sin(time * 47) * trem * 0.3, 0);
    body.rotation.x = J.lean;
    body.rotation.z = Math.sin(time * 41) * trem * 0.5 + (r.roll || 0) * 0.3;
    const armX = -(Math.PI + J.T) - J.lean;
    arms[0].rotation.set(armX + Math.sin(time * 60) * trem, 0, -J.az);
    arms[1].rotation.set(armX - Math.sin(time * 53) * trem, 0, J.az);
    legs[0].rotation.set(-J.a + Math.sin(time * 50) * trem * 1.5, 0, -J.b);
    legs[1].rotation.set(J.a - Math.sin(time * 44) * trem * 1.5, 0, J.b);
    head.rotation.set(0.1 + J.lean * 0.4 + Math.sin(time * 3) * 0.02, 0, Math.sin(time * 37) * trem);
    if (end && r.phaseT > 2.3) {
      // victory: one fist up, the other on the hip
      arms[1].rotation.set(-2.9 + Math.sin(time * 8) * 0.2, 0, 0.1);
      arms[0].rotation.set(-0.3, 0, -0.8);
      body.rotation.x = 0;
      legs[0].rotation.set(0, 0, -0.15);
      legs[1].rotation.set(0, 0, 0.15);
      body.position.y = Math.abs(Math.sin(time * 5)) * 0.12;
    }
    if (cape) cape.rotation.x = 0.1 + Math.sin(time * 2.5) * 0.05 + (r.gust > 0 ? 0.5 : 0);
    wings.forEach((w, j) => (w.rotation.y = (j ? -1 : 1) * (0.2 + Math.sin(time * 3 + j) * 0.06)));
    body.scale.setScalar(1 + hm.punch * 0.05);
    // gritted teeth + a red flashing outline (veins) when it gets hard
    const hard = !end && (pushing || h.mode === 'buckle') && (strain > 0.3 || st < 0.45);
    hm.grit.visible = hard && h.i>2;
    const vein = hard ? (0.5 + 0.5 * Math.sin(time * (8 + (1 - st) * 10))) * clamp((1 - st) * 1.4 + strain * 0.4, 0, 1) : 0;
    inkMat.color.copy(INK0).lerp(VEIN, vein);
    if (pushing && !end) shakeA = Math.max(shakeA, 0.02 + strain * 0.05 + (1 - st) * 0.07);
    // sweat drops + steam when straining hard
    if (pushing && !end && Math.random() < dt * (2 + 10 * (1 - st) + 4 * strain)) burst(W.x + (Math.random() - 0.5) * 0.7, W.y + 3.2, W.z + 0.4, ['#bfe8ff', '#ffffff', '#8fd0ff'], 1, 1.6, 0.13, { life: 0.7 });
  }

  function vehPlace(o, part, cx, cy, z, rotZ, rotX = 0, rotY = 0) {
    part.g.position.set(cx, cy, z);
    part.g.rotation.set(rotX, rotY, rotZ);
  }
  function animVehicles(r, dt) {
    const sag = vsag;
    for (const o of vobjs) {
      const c = o.c;
      const vis = !(c.st === 'drive' && c.passed && c.x - c.len > 60);
      for (const p of o.parts) p.g.visible = vis;
      if (!vis) continue;
      if (c.st === 'queue' || c.st === 'drive') {
        for (const p of o.parts) {
          const front = c.x - p.off + p.len / 2,
            rear = c.x - p.off - p.len / 2;
          const yf = deckY(front, sag),
            yr = deckY(rear, sag);
          const cx = (front + rear) / 2;
          const wob = c.slip > 0.2 ? Math.sin(time * 30 + o.bob) * 0.06 * c.slip : 0;
          const cy = Math.max((yf + yr) / 2, deckY(cx, sag));
          vehPlace(o, p, cx, cy, LANE + c.slip * 0.9, Math.atan2(yf - yr, p.len), wob + (r.roll || 0) * 0.9, wob * 0.5);
        }
        o.spin = 0;
      } else if (c.st === 'fall' || c.st === 'carried') {
        const p = o.parts[0];
        const cx = c.x - c.len / 2;
        if (c.st === 'fall') {
          const tt = c.fallT;
          const tip = tt < TEETER ? Math.sin(time * 18) * 0.08 + (tt / TEETER) * 0.35 : 0.35 + (tt - TEETER) * 2.2;
          o.spin = tip;
          vehPlace(o, p, cx, c.y, LANE + c.z, Math.sin(tt * 3) * 0.15 * (tt > TEETER ? 1 : 0), tip);
          if (tt > TEETER && Math.random() < 0.3) burst(cx, c.y + 1, LANE + c.z, ['#ffffff'], 1, 0.5, 0.1, { grav: -0.2, life: 0.4 });
        } else {
          vehPlace(o, p, cx, c.y, LANE + c.z * 0.4, Math.sin(time * 4) * 0.05, Math.PI * 0 + Math.sin(time * 5) * 0.05);
        }
      } else if (c.st === 'ride') {
        const p = o.parts[0];
        const R = c.ride;
        const k = clamp(R.t / R.dur, 0, 1);
        const e = k * k * (3 - 2 * k);
        const x1 = SAFE_X + 1.2 + c.len / 2,
          y1 = DECK_Y;
        const x = R.x0 + (x1 - R.x0) * e,
          y = R.y0 + (y1 - R.y0) * e + Math.sin(k * Math.PI) * (c.via === 'wind' ? 4 : 1.2),
          z = LANE + R.z0 * (1 - e);
        vehPlace(o, p, x, y, z, c.via === 'wind' ? 0 : -0.3 * Math.sin(k * Math.PI), 0, c.via === 'wind' ? k * TAU * 2 : 0);
      } else if (c.st === 'water') {
        const p = o.parts[0];
        const cx = c.x - c.len / 2;
        o.bob += dt;
        vehPlace(o, p, cx, -0.35 + Math.sin(o.bob * 2) * 0.08, LANE + c.z, Math.sin(o.bob * 1.4) * 0.08, 0.15 + Math.sin(o.bob * 1.7) * 0.06);
        if (o.parts.length > 1) for (const q of o.parts.slice(1)) q.g.visible = false;
      }
    }
  }

  function powerProps(r, dt, W) {
    const h = r.hero;
    const k = h.pw ? h.pw.kind : null;
    const t = h.pw ? h.pw.t : 0;
    // rock pillar rises under the deck next to the hero
    pillar.visible = k === 'pillar';
    if (pillar.visible) {
      const top = deckY(1.6, r.sag) - THICK;
      const grow = clamp((h.pw.dur - t) / 0.35, 0, 1);
      pillar.position.set(1.6, -0.5, -0.6);
      pillar.scale.set(1, (top + 0.5) / 6 * grow, 1);
    }
    // ice bridge: a translucent slab fills the gap
    ice.visible = k === 'ice';
    if (ice.visible) {
      ice.position.set(0, deckY(0, r.sag) - THICK - 0.15, 0);
      ice.scale.set(HALF * 2 + 0.6, 0.35, DW * 2);
    }
    // vines tie the deck to the stubs
    vineMesh.visible = vine2.visible = k === 'vine';
    if (vineMesh.visible) {
      vineMesh.position.set(-HALF + 0.6, 0, 1.6);
      vine2.position.set(HALF - 0.6, 0, 1.6);
      const s = (deckY(HALF - 0.6, r.sag) + 0.2) / 5.5;
      vineMesh.scale.set(1, s, 1);
      vine2.scale.set(1, s, 1);
    }
    // shield ramp along the front edge
    shield.visible = k === 'shield';
    if (shield.visible) {
      shield.position.set(0, deckY(0, r.sag) - 1.2, DW + 0.4);
      shield.scale.set(HALF + 1.5, 2.6, 1.3);
      shield.rotation.set(Math.PI / 2, 0, 0);
      glowMat.opacity = 0.25 + Math.sin(time * 8) * 0.06;
    }
    if (k === 'jet' && Math.random() < 0.8) for (const x of [-3, 3]) burst(x, deckY(x, r.sag) - THICK - 0.1, 0.8, ['#fff2a0', '#ff8a2a', '#ffffff'], 1, 1.4, 0.18, { up: -2, grav: 0.1, life: 0.35 });
    if (k === 'slow' && Math.random() < 0.5) burst(W.x + (Math.random() - 0.5) * 8, 2 + Math.random() * 6, 1, ['#ffb02e', '#ff6310'], 1, 0.3, 0.1, { grav: -0.05, life: 1 });
    if (k === 'strong' && Math.random() < 0.6) burst(W.x, W.y + 2, W.z + 0.3, ['#ffd23a', '#ffffff'], 1, 2.5, 0.14, { life: 0.4 });
  }

  function placeCrowd(spots, n, ox, oz, energy) {
    const per = CROWD_N / 4;
    crowdSets.forEach((s) => (s.m.count = s.o.count = 0));
    flagMesh.count = 0;
    for (let i = 0; i < n && i < spots.length; i++) {
      const sp = spots[i];
      const set = crowdSets[i % 4];
      const jump = Math.max(0, Math.sin(time * (4 + (i % 3)) + sp.ph)) * 0.22 * energy;
      dmy.position.set(ox + sp.x, sp.y + jump, oz + sp.z);
      dmy.rotation.set(0, sp.r, Math.sin(time * 3 + sp.ph) * 0.06 * energy);
      dmy.scale.setScalar(sp.s);
      dmy.updateMatrix();
      if (set.m.count < per) set.m.setMatrixAt(set.m.count++, dmy.matrix);
      if (sp.flag) {
        dmy.position.set(ox + sp.x + 0.35 * sp.s, sp.y + jump + 1.0 * sp.s, oz + sp.z);
        dmy.rotation.set(0, sp.r, -0.3 + Math.sin(time * 9 + sp.ph) * 0.35);
        dmy.scale.setScalar(sp.s);
        dmy.updateMatrix();
        flagMesh.setMatrixAt(flagMesh.count++, dmy.matrix);
      }
    }
    crowdSets.forEach((s) => {
      s.o.count = s.m.count;
      s.m.instanceMatrix.needsUpdate = true;
      if (s.m.instanceColor) s.m.instanceColor.needsUpdate = true;
    });
    flagMesh.instanceMatrix.needsUpdate = true;
    if (flagMesh.instanceColor) flagMesh.instanceColor.needsUpdate = true;
  }
  function stepFx(dt) {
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
    for (let j = 0; j < RN; j++) {
      const o = rings[j];
      if (o.life > 0) {
        o.life -= dt * 0.9;
        const s = o.s * (1 + (1 - o.life) * 3);
        dmy.position.set(o.x, 0.12, o.z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.set(s, 1, s);
      } else dmy.scale.setScalar(0);
      dmy.updateMatrix();
      ringMesh.setMatrixAt(j, dmy.matrix);
    }
    ringMesh.instanceMatrix.needsUpdate = true;
    ringMat.opacity = 0.75;
  }

  // ── plaza (start screen): the selected bridge stands behind, fixed or still broken ──
  function plazaUpdate(dt, ui) {
    pick = ui.pick ?? pick;
    plaza.visible = true;
    const si = ui.si ?? 0;
    setTheme(THEMES[si] ? si : 0);
    const fixed = !!ui.fixed;
    const sagShow = fixed ? 0 : 1;
    const drop = dropOf(sagShow);
    const ang = Math.atan2(drop, HALF);
    halves[0].g.rotation.z = -ang;
    halves[1].g.rotation.z = ang;
    halves[0].inner.scale.x = halves[1].inner.scale.x = 1 / Math.cos(ang);
    halves.forEach((hv) => (hv.g.rotation.x = 0));
    inkMat.color.copy(INK0);
    heroes.forEach((hm) => (hm.grit.visible = false));
    pier.position.set(0, ROCK_TOP, DW + 0.4);
    pierTop.visible = false;
    // traffic: flowing over a fixed bridge, a jam in front of a broken one
    if (ui.parade) {
      const P = ui.parade;
      vobjs.forEach((o, i) => {
        const c = o.c;
        const x = fixed ? ((time * 5 + i * 9) % 120) - 60 : -HALF - 1 - i * 3.3;
        c.x = x + c.len / 2;
        for (const p of o.parts) {
          p.g.visible = c.kind !== 'train';
          p.g.position.set(x, DECK_Y, LANE);
          p.g.rotation.set(0, 0, 0);
        }
      });
      void P;
    }
    greenLamp.material.color.set(fixed ? '#3aff7a' : '#1a4a2a');
    redLamp.material.color.set(fixed ? '#4a1a1a' : '#ff3a3a');
    flags.forEach((f, k) => {
      const up = (ui.stars || [])[k] > 0;
      f.position.y = up ? 4.7 : 1.0;
      f.rotation.y = up ? Math.sin(time * 3 + k) * 0.25 : 0;
      f.visible = true;
    });
    pillar.visible = ice.visible = vineMesh.visible = vine2.visible = shield.visible = false;
    heroes.forEach((hm, i) => {
      hm.root.visible = true;
      const off = ((HEROES[i].rank-HEROES[pick].rank+12)%8)-4;
      const x = PLAZA.x + off * 2.72;
      hm.root.position.set(x, 0.4, PLAZA.z + Math.abs(off) * -0.5 + (off === 0 ? 0.8 : 0));
      const sel = off === 0;
      const want = sel ? 0 : off < 0 ? 0.5 : -0.5;
      hm.body.rotation.y += (want - hm.body.rotation.y) * (1 - Math.exp(-dt * 8));
      hm.body.position.set(0, sel ? Math.abs(Math.sin(time * 3)) * 0.06 : 0, 0);
      hm.body.rotation.x = 0;
      hm.body.rotation.z = 0;
      hm.legs[0].rotation.set(0, 0, sel ? -0.12 : 0);
      hm.legs[1].rotation.set(0, 0, sel ? 0.12 : 0);
      if(hm.hammer)hm.hammer.visible=true;
      if(hm.shield){hm.shield.scale.setScalar(1);hm.shield.position.set(-.1,-.56,.354);hm.shield.rotation.set(0,-.53,0);}
      hm.arms[0].rotation.set(sel?-.38:0,0,sel?-.21:-.12);
      hm.arms[1].rotation.set(sel?-.23:0,0,sel?.27:.12);
      hm.head.rotation.set(sel ? -0.1 : 0, 0, 0);
      if (hm.cape) hm.cape.rotation.x = 0.12 + Math.sin(time * 2 + i) * 0.06;
      hm.wings.forEach((w, j) => (w.rotation.y = (j ? -1 : 1) * (0.2 + Math.sin(time * 3 + i) * 0.1)));
      hm.blink -= dt;
      if (hm.blink < -0.12) hm.blink = 1.5 + Math.random() * 2.5;
      hm.eyes.scale.y = hm.blink < 0 ? 0.12 : 1;
      hm.body.scale.setScalar(1);
      hm.root.scale.setScalar(sel ? 1.36 : .85);
    });
    statueRoot.rotation.y = 0.35 + Math.sin(time * 0.3) * 0.08;
    placeCrowd(fanSpots, Math.min(fanSpots.length, 6 + (ui.fans || 0)), PLAZA.x, PLAZA.z, 1);
    const F = seaU.uFoam.value;
    F.forEach((f) => f.set(0, 0, 0, -9));
    F[0].set(PLAZA.x, PLAZA.z, 8.6, 0.6);
    stepFx(dt);
    const tg = plazaCam();
    tV.set(...tg[0]);
    tL.set(...tg[1]);
    tL.y-=.25;
    const k = snapNext ? 1 : 1 - Math.exp(-dt * 4);
    snapNext = false;
    camPos.lerp(tV, k);
    camLook.lerp(tL, k);
    applyCam(dt);
    sun.target.position.set(PLAZA.x, 0, PLAZA.z - 2);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 50);
    rim.target.position.copy(sun.target.position);
    rim.position.set(PLAZA.x + 14, 10, PLAZA.z - 30);
  }

  // ── events → effects ──
  function event(e, o, r) {
    const h = r.hero;
    const hp = heroPos;
    if (e === 'grab') {
      shakeA = 1.0;
      punchK = 1;
      burst(0, deckY(0, r.sag) - THICK, 0.5, ['#ffffff', '#d8ccbc', HEROES[h.i].col], 40, 7, 0.24, { life: 0.8 });
      ring(0, 0.5, 1.4);
    } else if (e === 'load') {
      dip = Math.min(1.6, dip + 0.5 + o.c.w * 0.35);
      heroes[h.i].punch = Math.min(1, heroes[h.i].punch + 0.5);
      shakeA = Math.max(shakeA, 0.12 + o.c.w * 0.05);
      burst(o.c.x - o.c.len, DECK_Y - 0.1, 0.5, ['#d8ccbc', '#ffffff'], 6, 2, 0.14, { life: 0.5 });
    } else if (e === 'go') {
      heroes[h.i].punch = 0.3;
    } else if (e === 'pass') {
      const c = o.c;
      burst(SAFE_X + 2, DECK_Y + 1.4, LANE, ['#ff7aa8', '#ffffff', '#ffd25a'], 8, 3, 0.14, { life: 0.6 });
      cheer = Math.max(cheer, 0.8);
      void c;
    } else if (e === 'slide') {
      const c = o.c;
      burst(c.x - c.len / 2, c.y + 0.3, LANE + 1, ['#ffffff', '#c8ccd4'], 10, 3, 0.14, { life: 0.5 });
    } else if (e === 'catch') {
      heroes[h.i].punch = 1;
      punchK = 1;
      shakeA = Math.max(shakeA, 0.4);
      burst(h.x, h.y + 1.2, LANE + 0.4, ['#ffd25a', '#ffffff', HEROES[h.i].col], 24, 5, 0.18, { life: 0.6 });
    } else if (e === 'drop') {
      burst(h.x, DECK_Y + 0.5, LANE, ['#ffffff', '#ffd25a'], 16, 4, 0.16, { life: 0.6 });
      shakeA = Math.max(shakeA, 0.25);
    } else if (e === 'splash') {
      const c = o.c;
      const x = c.x - c.len / 2;
      burst(x, 0.3, LANE + c.z, ['#ffffff', '#bfe8ff', '#7ad0ff'], 34, 7, 0.22, { life: 0.9 });
      ring(x, LANE + c.z, 1.2);
      ring(x, LANE + c.z, 0.6);
      shakeA = Math.max(shakeA, 0.3);
    } else if (e === 'buckle') {
      shakeA = Math.max(shakeA, 0.6);
      burst(0, hp.y + 0.2, 0.6, ['#d8ccbc', '#a89888'], 14, 4, 0.18, { life: 0.6 });
    } else if (e === 'letgo') {
      burst(0, hp.y + 3, 0.5, ['#ffffff', HEROES[h.i].col], 14, 4, 0.16, { life: 0.5 });
    } else if (e === 'back') {
      shakeA = Math.max(shakeA, 0.45);
      burst(0, deckY(0, r.sag) - THICK, 0.5, ['#ffffff', '#d8ccbc'], 18, 4, 0.18, { life: 0.5 });
    } else if (e === 'power') {
      punchK = 1;
      shakeA = Math.max(shakeA, 0.4);
      const col = HEROES[h.i].col;
      burst(hp.x, hp.y + 2, hp.z + 0.4, [col, '#ffffff', '#ffd25a'], 36, 6, 0.2, { life: 0.8 });
      if (o.kind === 'wind') for (let k = 0; k < 8; k++) burst(-4 + k, DECK_Y + 1, 0.5, ['#ffffff', '#cfefff', col], 8, 5, 0.14, { life: 0.9, grav: -0.3 });
      if (o.kind === 'ice') for (let k = 0; k < 6; k++) burst(-5 + k * 2, deckY(-5 + k * 2, r.sag), 1, ['#ffffff', '#bfe8ff', '#7ad0ff'], 10, 4, 0.18, { life: 0.9, grav: 0.3 });
      if (o.kind === 'pillar') {
        shakeA = 0.9;
        ring(1.6, -0.6, 1.4);
        burst(1.6, 0.3, -0.6, ['#c87a5a', '#ffffff', '#7ad0ff'], 30, 7, 0.22, { life: 0.8 });
      }
    } else if (e === 'snap') {
      shakeA = 1.2;
      punchK = 1;
      for (let k = 0; k < 6; k++) burst(-5 + k * 2, DECK_Y + 0.3, 1, ['#ffd25a', '#ffffff', HEROES[h.i].col], 12, 6, 0.2, { life: 1 });
      confetti(0, DECK_Y + 6, 3, 160);
    } else if (e === 'sunk') {
      shakeA = 1;
      ring(0, 0.6, 2);
      burst(0, 0.5, 1, ['#ffffff', '#bfe8ff'], 50, 8, 0.24, { life: 1 });
    } else if (e === 'gust') {
      shakeA = Math.max(shakeA, 0.3);
      for (let k = 0; k < 10; k++) burst(-12 + Math.random() * 6, DECK_Y + Math.random() * 4, Math.random() * 3, ['#ffffff', '#dfefff'], 2, 6, 0.1, { grav: 0, life: 1.2, up: 0.1 });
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
  // screen point → world point on the lane plane (z = LANE)
  const ray = new T.Raycaster(),
    ndc = new T.Vector2(),
    plane = new T.Plane(new T.Vector3(0, 0, 1), -LANE),
    hit = new T.Vector3();
  function unproject(sx, sy) {
    ndc.set((sx / width) * 2 - 1, -(sy / height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, y: hit.y } : null;
  }
  return {
    renderer,
    camera,
    update,
    render: () => renderer.render(scene, camera),
    resize,
    project,
    unproject,
    event,
    confetti,
    heroPos,
    setStatue,
    buildVehicles,
    LANE,
    shake: (a) => (shakeA = Math.max(shakeA, a)),
    punch: () => (punchK = 1),
    heroBox() {
      const p = heroPos;
      let l = 1e9,
        rr = -1e9,
        t = 1e9,
        b = -1e9;
      for (const [x, y] of [
        [p.x - 1.1, p.y],
        [p.x + 1.1, p.y],
        [p.x - 1.1, p.y + 3.6],
        [p.x + 1.1, p.y + 3.6],
      ]) {
        const s = project(x, y, p.z + 0.3);
        l = Math.min(l, s.x);
        rr = Math.max(rr, s.x);
        t = Math.min(t, s.y);
        b = Math.max(b, s.y);
      }
      return { l, r: rr, t, b };
    },
    snap() {
      snapNext = true;
    },
    setQuality(q) {
      quality = q;
      resize();
    },
    get camPos() {
      return camera.position;
    },
  };
}
