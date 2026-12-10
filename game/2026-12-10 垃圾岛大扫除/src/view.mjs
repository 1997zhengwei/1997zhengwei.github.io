// 垃圾岛大扫除 — the 3D island. Loopit look: NeutralToneMapping, sky IBL, warm key + sky fill
// + cool rim, soft shadows, toy materials with ink outlines, tilt-shift post.
// The ground shader reads a "clean map": dirty taupe under the junk, lush green / golden sand
// wherever you have cleaned. The sea round a dirty zone is murky; clean shores turn turquoise.
import * as T from 'three';
import { CELLS, CELL, ZONES, GATES, STATIONS, PLOTS, BUILDS, KIND, KINDS, NOZZLE_R, PAINTS, TAU, BRIDGE_Y, landH, groundY, zoneAt, surfaceY, cleanOf, loadFrac, riskOf, rng, clamp, nozzleAt, reachable, START } from './world.mjs';
import { merge, toyMaterial, outlineMaterial, surfaceMaterial, junkGeo, junkParts, JUNK_COL, junkWallGeo, truckGeos, stationGeo, stationLightsGeo, padGeo, brickGeo, palmGeo, bushGeo, rockGeo, tuftGeo, flowerGeo, shellGeo, mangroveGeo, houseGeo, fishBoatGeo, buildGeo, wheelRingGeo, gondolaGeo, bridgeGeo, critterGeo, touristGeo } from './models.mjs';

const SUN_DIR = new T.Vector3(-0.5, 0.78, 0.42).normalize();
const SOFT_TAG = '/* SB_SOFT */';
function installSoftShadows() {
  const chunk = T.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes(SOFT_TAG)) return;
  const start = chunk.indexOf('float getShadow(');
  const end = chunk.indexOf('vec2 cubeToUV(');
  if (start < 0 || end < 0) return;
  const body = `${SOFT_TAG}
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    shadowCoord.xyz /= shadowCoord.w;
    shadowCoord.z += shadowBias;
    bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
    if ( inFrustum && shadowCoord.z <= 1.0 ) {
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      float lit = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 1.4, w = 1.4;
      for ( int i = 0; i < 10; i++ ) {
        float a = float( i ) * 0.62831853;
        lit += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * 2.4 * texelSize, shadowCoord.z );
        w += 1.0;
      }
      return mix( 1.0, lit / w, shadowIntensity );
    }
    return 1.0;
  }
  `;
  T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + body + chunk.slice(end);
}

// ── menu portraits: builds, upgrades, paints ─────────
export function makeThumbs(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.12;
  const scene = new T.Scene();
  const key = new T.DirectionalLight('#fff0c2', 3.2);
  key.position.set(-3, 5, 4);
  const rimL = new T.DirectionalLight('#d6f5ff', 1.0);
  rimL.position.set(4, 2, -3);
  scene.add(key, rimL, new T.HemisphereLight('#a8e4ff', '#ffe0b0', 1.3));
  const shared = { uTime: { value: 0.3 } };
  const mat = toyMaterial(shared),
    line = outlineMaterial(shared, 0.03);
  const cam = new T.PerspectiveCamera(26, 1, 0.01, 500);
  const out = {};
  const shot = (g, k, yaw = 0.6, dir = [0.5, 0.6, 1], lw = 0.03) => {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    const m = new T.Mesh(g, mat),
      o = new T.Mesh(g, outlineMaterial(shared, lw));
    m.position.copy(c).multiplyScalar(-1);
    o.position.copy(m.position);
    const pivot = new T.Group();
    pivot.add(m, o);
    pivot.rotation.y = yaw;
    scene.add(pivot);
    g.computeBoundingSphere();
    const d = (g.boundingSphere.radius / Math.sin(T.MathUtils.degToRad(13))) * 0.9;
    cam.position.set(...dir).normalize().multiplyScalar(d);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    out[k] = canvas.toDataURL('image/png');
    scene.remove(pivot);
  };
  for (const b of Object.keys(BUILDS)) shot(b === 'wheel' ? merge([[buildGeo('wheel'), [0, 0, 0], [1, 1, 1], 'vc'], [wheelRingGeo(), [0, 6.5, 0], [1, 1, 1], 'vc']]) : buildGeo(b), 'b:' + b, 0.7, [0.5, 0.5, 1], 0.06);
  for (const p of PAINTS) {
    const g = truckGeos(p);
    shot(merge([[g.body, [0, 0, 0], [1, 1, 1], 'vc'], [g.bed, [0, 1, -2.15], [1, 1, 1], 'vc'], ...[[-1.15, 1.3], [1.15, 1.3], [-1.15, -1.35], [1.15, -1.35]].map(([x, z]) => [g.wheel, [x, 0.55, z], [1, 1, 1], 'vc'])]), 'p:' + p.id, 0.75, [0.5, 0.45, 1], 0.04);
  }
  shot(junkGeo('fridge'), 'k:fridge', 0.5);
  shot(junkGeo('car'), 'k:car', 0.7, [0.5, 0.6, 1], 0.05);
  shot(junkGeo('sofa'), 'k:sofa', 0.5);
  r.dispose();
  r.forceContextLoss?.();
  return out;
}

const CW = 512,
  C0 = -256; // clean map: 1 texel = 1 m over [-256, 256]
const ZCOL = [
  { grass: '#9cc672', sand: '#f2d48c' },
  { grass: '#6aa85a', sand: '#ecd08a' },
  { grass: '#86b868', sand: '#eed28e' },
  { grass: '#5c9a66', sand: '#d4c48c' },
  { grass: '#8cbc6a', sand: '#e6d6a6' },
  { grass: '#7cb060', sand: '#e8cf8a' },
  { grass: '#9cc672', sand: '#f4dc9c' },
  { grass: '#9cc672', sand: '#f6e0a4' },
];
const col = new T.Color(),
  col2 = new T.Color();
function groundCol(x, z) {
  const h = landH(x, z);
  if (h < 0) {
    // seabed: pale sand to deeper blue-grey
    return col.set('#e8d8a0').lerp(col2.set('#7aa0a8'), clamp(-h / 22, 0, 1)).getHex();
  }
  const zi = zoneAt(x, z);
  const C = ZCOL[zi];
  const n = Math.sin(x * 0.13 + z * 0.07) + Math.sin(x * 0.05 - z * 0.11) * 0.8;
  let sandK = 1 - clamp((h - 3 - n * 1.5) / 4, 0, 1);
  if (zi === 0 || zi === 6 || zi === 7) sandK = Math.max(sandK, n > 1.05 ? 0.35 : 1);
  col.set(C.grass);
  if (n > 0.6) col.lerp(col2.set('#b8d878'), 0.3);
  if (n < -0.8) col.lerp(col2.set('#3f9a4a'), 0.25);
  if (zi === 4 && h > 6 && Math.sin(x * 0.4) * Math.sin(z * 0.35) > 0.55) col.set('#b8b0a4');
  if (zi === 2) {
    // sandy lanes through the village
    const lane = Math.min(Math.abs(Math.sin((x - 102) * 0.09)), Math.abs(Math.sin((z - 70) * 0.09)));
    if (lane < 0.12) col.set('#e8cc90');
  }
  col.lerp(col2.set(C.sand), sandK);
  return col.getHex();
}

export function createView(canvas, opt = {}) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2),
    qual = 1;
  const scene = new T.Scene();
  const SKY = new T.Color('#9fdcff');
  scene.background = SKY.clone();
  scene.fog = new T.Fog(SKY.clone(), 110, 250);
  const camera = new T.PerspectiveCamera(44, 1, 0.5, 300);
  const shared = { uTime: { value: 0 } };
  {
    const env = new T.Scene();
    env.add(
      new T.Mesh(
        new T.SphereGeometry(10, 24, 16),
        new T.ShaderMaterial({
          side: T.BackSide,
          toneMapped: false,
          uniforms: { uSun: { value: SUN_DIR.clone() } },
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `uniform vec3 uSun; varying vec3 vD; void main(){ vec3 d = normalize(vD);
            vec3 top = vec3(0.1,0.52,0.95), hor = vec3(0.8,0.94,1.0), gnd = vec3(0.55,0.78,0.6);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.6)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.95,0.8) * (pow(s, 34.0) * 1.5 + pow(s, 5.0) * 0.15);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.34;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#fff0c8', 3.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 0.8;
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 200 });
  const rim = new T.DirectionalLight('#bfe0ff', 1.0);
  const hemi = new T.HemisphereLight('#a6dcff', '#d8c088', 0.42);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.05);
  const inkThin = outlineMaterial(shared, 0.025);
  const inkBig = outlineMaterial(shared, 0.1);
  const add = (g, x, y, z, line = ink, parent = scene, cast = true, mat = toy) => {
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    if (line) m.add(new T.Mesh(g, line));
    parent.add(m);
    return m;
  };
  const dmy = new T.Object3D();
  const cc = new T.Color();
  function scatter(g, list, line = ink, cast = true, mat = toy) {
    const mesh = new T.InstancedMesh(g, mat, Math.max(1, list.length));
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y ?? 0, o.z);
      dmy.rotation.set(o.rx || 0, o.r || 0, o.rz || 0);
      dmy.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(o.c || '#ffffff'));
    });
    mesh.count = list.length;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    if (line) {
      const o = new T.InstancedMesh(g, line, Math.max(1, list.length));
      o.instanceMatrix = mesh.instanceMatrix;
      o.count = list.length;
      o.boundingSphere = mesh.boundingSphere;
      mesh.userData.ink = o;
      scene.add(o);
    }
    return mesh;
  }
  const R = rng(777);

  // ── the clean map ─────────────────────────────────
  const cleanArr = new Uint8Array(CW * CW);
  const cleanTex = new T.DataTexture(cleanArr, CW, CW, T.RedFormat, T.UnsignedByteType);
  cleanTex.magFilter = T.LinearFilter;
  cleanTex.minFilter = T.LinearFilter;
  cleanTex.needsUpdate = true;
  let cleanDirty = false;
  const noiseAt = (x, z) => Math.sin(x * 1.7 + z * 0.9) * 0.5 + Math.sin(x * 0.6 - z * 1.3) * 0.5;
  function stamp(x, z, r) {
    const i0 = Math.max(0, Math.floor(x - r - C0)),
      i1 = Math.min(CW - 1, Math.ceil(x + r - C0)),
      j0 = Math.max(0, Math.floor(z - r - C0)),
      j1 = Math.min(CW - 1, Math.ceil(z + r - C0));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const wx = i + C0 + 0.5,
          wz = j + C0 + 0.5;
        const d = Math.hypot(wx - x, wz - z) + noiseAt(wx, wz) * 0.9;
        const v = clamp((r - d) / (r * 0.45), 0, 1);
        if (v <= 0) continue;
        const k = j * CW + i;
        const nv = Math.round(v * 255);
        if (nv > cleanArr[k]) cleanArr[k] = nv;
      }
    cleanDirty = true;
    growNear(x, z, r + 1);
  }
  function stampSweptCell(c, remaining) {
    if (remaining <= c.n0 * 0.25) stamp(c.x, c.z, c.heap ? 2.6 : 1.9);
  }
  // a whole zone, radially from a point (animated over a couple of seconds)
  const wipes = [];
  function wipeTick(dt) {
    for (let w = wipes.length - 1; w >= 0; w--) {
      const W = wipes[w];
      const r0 = W.r;
      W.r += dt * (W.fast ? 600 : 34);
      const Z = ZONES[W.zi];
      const R2 = Z.r * 1.35;
      const i0 = Math.max(0, Math.floor(Z.x - R2 - C0)),
        i1 = Math.min(CW - 1, Math.ceil(Z.x + R2 - C0)),
        j0 = Math.max(0, Math.floor(Z.z - R2 - C0)),
        j1 = Math.min(CW - 1, Math.ceil(Z.z + R2 - C0));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const wx = i + C0 + 0.5,
            wz = j + C0 + 0.5;
          const d = Math.hypot(wx - W.x, wz - W.z);
          if (d < r0 - 8 || d > W.r) continue;
          if (zoneAt(wx, wz) !== W.zi) continue;
          const v = Math.round(Math.min(1, (W.r - d) / 7) * 255);
          if (v > cleanArr[j * CW + i]) cleanArr[j * CW + i] = v;
        }
      cleanDirty = true;
      growZone(W.zi, W.x, W.z, W.r);
      if (!W.fast && cellsRef)
        for (const c of CELLS)
          if (c.zn === W.zi && !c._sw && Math.hypot(c.x - W.x, c.z - W.z) < W.r) {
            c._sw = 1;
            trimCell(c, cellsRef[c.i]);
          }
      if (!W.fast)
        for (let q = 0; q < 4; q++) {
          const a = Math.random() * TAU;
          const px = W.x + Math.cos(a) * W.r,
            pz = W.z + Math.sin(a) * W.r;
          if (landH(px, pz) > 1 && zoneAt(px, pz) === W.zi) burst(px, groundY(px, pz) + 0.4, pz, ['#fff6a8', '#ffffff', '#b8ffb0'], 2, 2, 0.16, 1.5, 2.5);
        }
      if (W.r > Z.r * 2.6 + 10) wipes.splice(w, 1);
    }
  }
  const cleanAt = (x, z) => {
    const i = Math.floor(x - C0),
      j = Math.floor(z - C0);
    if (i < 0 || j < 0 || i >= CW || j >= CW) return 0;
    return cleanArr[j * CW + i] / 255;
  };

  // ── ground ─────────────────────────────────────────
  {
    const S = 520;
    const g = new T.PlaneGeometry(S, S, 220, 220);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -10);
    const p = g.attributes.position;
    const cols = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setY(i, groundY(x, z));
      col.setHex(groundCol(x, z));
      cols.push(col.r, col.g, col.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const gm = surfaceMaterial(shared, 0.09, 0.45);
    const base = gm.onBeforeCompile;
    gm.onBeforeCompile = (sh) => {
      base(sh);
      sh.uniforms.uClean = { value: cleanTex };
      sh.uniforms.uWet = uWet;
      sh.fragmentShader = 'uniform sampler2D uClean; uniform float uWet;\n' + sh.fragmentShader.replace(
        'diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;',
        `diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;
        float cl = texture2D(uClean, (vWP.xz + 256.0) / 512.0).r;
        float above = smoothstep(-0.1, 0.25, vWP.y);
        // dirty ground: taupe mud with oily blotches and grit
        float lum = dot(diffuseColor.rgb, vec3(0.33));
        vec3 dirt = mix(vec3(0.3, 0.24, 0.17), vec3(0.45, 0.37, 0.26), vn(vWP * 0.18)) * (0.8 + lum * 0.22);
        float oil = smoothstep(0.64, 0.74, vn(vWP * 0.11 + 11.0));
        dirt = mix(dirt, vec3(0.1, 0.1, 0.12), oil * 0.8);
        // oily rainbow sheen
        float th = vn(vWP * 0.35 + 3.0) * 6.283 + vWP.x * 0.15;
        dirt += vec3(sin(th), sin(th + 2.1), sin(th + 4.2)) * 0.035 * oil * smoothstep(0.7, 0.74, vn(vWP * 0.11 + 11.0));
        // stains: dark rings left by rotting litter
        float st = vn(vWP * 0.4 + 17.0);
        dirt *= 1.0 - smoothstep(0.66, 0.7, st) * (1.0 - smoothstep(0.72, 0.78, st)) * 0.35;
        // a sheen of colours on the oily puddles
        dirt += vec3(0.025, -0.01, 0.03) * oil * sin(vWP.x * 0.7 + vWP.z * 0.5);
        // grit & scraps
        float grit = smoothstep(0.78, 0.92, vn(vWP * 1.7 + 5.0));
        dirt = mix(dirt, vec3(0.66, 0.62, 0.55), grit * 0.4);
        dirt *= 0.88 + 0.24 * vn(vWP * 0.5 + 2.0);
        // colourful litter crumbs everywhere it's dirty
        vec2 cell = floor(vWP.xz * 1.1);
        float hh = h3(vec3(cell, 7.0));
        vec2 fc = fract(vWP.xz * 1.1) - 0.5;
        float spot = (1.0 - smoothstep(0.12, 0.2, length(fc + (vec2(h3(vec3(cell, 1.0)), h3(vec3(cell, 2.0))) - 0.5) * 0.5))) * step(0.82, hh);
        vec3 pal = hh > 0.97 ? vec3(0.95, 0.35, 0.35) : hh > 0.94 ? vec3(0.3, 0.65, 0.95) : hh > 0.91 ? vec3(0.95, 0.85, 0.3) : hh > 0.88 ? vec3(0.35, 0.8, 0.45) : vec3(0.92, 0.92, 0.88);
        dirt = mix(dirt, pal, spot * 0.85);
        float k = clamp(cl * 1.15, 0.0, 1.0);
        // a bright fresh rim where the clean meets the dirt
        float rimK = smoothstep(0.15, 0.45, cl) * (1.0 - smoothstep(0.45, 0.85, cl));
        vec3 clean = diffuseColor.rgb * (1.0 + rimK * 0.12);
        // living ground: big soft patches, sun-dried tips, darker clover
        float gp = vn(vWP * 0.07 + 4.0), gq = vn(vWP * 0.23 + 9.0);
        float grassy = smoothstep(0.05, 0.25, clean.g - clean.r);
        clean = mix(clean, vec3(dot(clean, vec3(0.3, 0.55, 0.15))), grassy * 0.22);
        clean *= mix(1.0, 0.8 + 0.32 * gp, grassy);
        clean = mix(clean, clean * vec3(1.18, 1.08, 0.72), grassy * smoothstep(0.55, 0.85, gq) * 0.6);
        clean = mix(clean, clean * vec3(0.78, 0.92, 0.82), grassy * smoothstep(0.62, 0.9, vn(vWP * 0.5 + 1.0)) * 0.5);
        // sand: wind ripples, warmer and paler patches, tiny shell grit
        float sandy = 1.0 - grassy;
        float rip = sin(vWP.x * 1.1 + vWP.z * 0.35 + sin(vWP.z * 0.25 + vWP.x * 0.05) * 3.0);
        clean *= 1.0 + sandy * (rip * 0.035 + (gp - 0.5) * 0.16);
        clean = mix(clean, clean * vec3(1.06, 0.98, 0.86), sandy * smoothstep(0.6, 0.85, gq) * 0.5);
        clean = mix(clean, vec3(1.0, 0.97, 0.92), sandy * smoothstep(0.86, 0.95, vn(vWP * 2.1 + 8.0)) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(dirt, clean, k), above);
        float oilK = oil * (1.0 - k) * above;
        // sandy footpaths through the grass
        float lane = abs(sin(vWP.x * 0.045 + sin(vWP.z * 0.05) * 2.2) );
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.76, 0.56), k * grassy * (1.0 - smoothstep(0.035, 0.07, lane)) * 0.8);
        // wet sand at the waterline, darker in the rain
        float wetLine = 1.0 - smoothstep(0.05, 0.45, vWP.y);
        diffuseColor.rgb *= 1.0 - wetLine * 0.18 * above - uWet * 0.12;`,
      );
      sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 roughnessFactor = mix(roughnessFactor, 0.08, oilK);`);
    };
    const m = new T.Mesh(g, gm);
    m.receiveShadow = true;
    scene.add(m);
  }
  const uWet = { value: 0 };
  // ── sea ────────────────────────────────────────────
  const uZC = { value: new Float32Array(8) };
  {
    const S = 760;
    const g = new T.PlaneGeometry(S, S, 190, 190);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -10);
    const p = g.attributes.position;
    const dep = [],
      zn = [],
      sh = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const h = landH(x, z);
      dep.push(Math.max(0, -groundY(x, z)));
      zn.push(zoneAt(x, z));
      sh.push(clamp(1 - -h / 34, 0, 1));
    }
    g.setAttribute('aDepth', new T.Float32BufferAttribute(dep, 1));
    g.setAttribute('aZone', new T.Float32BufferAttribute(zn, 1));
    g.setAttribute('aShore', new T.Float32BufferAttribute(sh, 1));
    const wm = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.12, metalness: 0.0 });
    wm.onBeforeCompile = (s2) => {
      s2.uniforms.uTime = shared.uTime;
      s2.uniforms.uZC = uZC;
      s2.uniforms.uWet = uWet;
      s2.vertexShader =
        'attribute float aDepth; attribute float aZone; attribute float aShore; varying float vDepth; varying float vShore; varying float vZone; varying vec3 vW;\n' +
        s2.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth; vShore = aShore; vZone = aZone; vW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      s2.fragmentShader =
        'uniform float uTime; uniform float uZC[8]; uniform float uWet; varying float vDepth; varying float vShore; varying float vZone; varying vec3 vW;\n' +
        s2.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float dk = clamp(vDepth / 4.0, 0.0, 1.0);
          vec3 shallow = vec3(0.36, 0.9, 0.86), deep = vec3(0.12, 0.5, 0.86), far = vec3(0.08, 0.36, 0.72);
          vec3 c = mix(shallow, deep, smoothstep(0.0, 1.0, dk));
          c = mix(c, far, smoothstep(0.3, 1.0, 1.0 - vShore));
          float murk = uZC[int(vZone + 0.5)] * smoothstep(0.0, 0.85, vShore);
          float sw = sin(vW.x * 0.08 + uTime * 0.3) * sin(vW.z * 0.07 - uTime * 0.2);
          vec3 mud = mix(vec3(0.42, 0.46, 0.3), vec3(0.5, 0.46, 0.34), sw * 0.5 + 0.5);
          c = mix(c, mud, murk * 0.85);
          float w = sin(vW.x * 0.55 + uTime * 1.5) * sin(vW.z * 0.47 - uTime * 1.1) + 0.5 * sin((vW.x + vW.z) * 1.1 + uTime * 2.2);
          c += vec3(0.85, 0.97, 1.0) * smoothstep(0.85, 1.25, w) * 0.28 * (1.0 - murk * 0.7);
          // surf at the waterline
          float edge = 1.0 - smoothstep(0.0, 0.55 + 0.2 * sin(vW.x * 0.7 + uTime * 2.0), vDepth);
          float rip = smoothstep(0.82, 1.0, sin(vDepth * 5.0 - uTime * 2.4)) * (1.0 - smoothstep(0.3, 1.6, vDepth));
          // a dirty shore gets a scummy yellow-brown foam
          c = mix(c, mix(vec3(1.0), vec3(0.74, 0.68, 0.46), murk), clamp(edge * 0.85 + rip * 0.35 * (1.0 + murk), 0.0, 1.0));
          // floating scum on murky water
          float scum = smoothstep(0.78, 0.92, sin(vW.x * 1.9 + sin(vW.z * 0.7)) * sin(vW.z * 1.6 + uTime * 0.2));
          c = mix(c, vec3(0.62, 0.56, 0.42), scum * murk * 0.6);
          diffuseColor.rgb = c * (1.0 - uWet * 0.15);`,
        );
    };
    const m = new T.Mesh(g, wm);
    m.position.y = -0.02;
    m.receiveShadow = true;
    scene.add(m);
  }

  // ── decor per zone ─────────────────────────────────
  const free = (x, z, pad = 4) => {
    if (landH(x, z) < 1.6) return false;
    for (const st of STATIONS) if (Math.hypot(x - st.x, z - st.z) < 7 + pad || Math.hypot(x - st.px, z - st.pz) < 6 + pad) return false;
    for (const p of PLOTS) if (Math.hypot(x - p.x, z - p.z) < BUILDS[p.kind].r + pad + 2) return false;
    for (const g of GATES) if (Math.hypot(x - g.mx, z - g.mz) < 14) return false;
    if (Math.abs(x) < 7 && z > 136 && z < 175) return false;
    return true;
  };
  const palmG = palmGeo();
  const palms = ZONES.map((Z, zi) => {
    const list = [];
    const n = zi === 1 ? 26 : zi === 5 ? 6 : zi === 3 ? 6 : 13;
    for (let t = 0; t < 600 && list.length < n; t++) {
      const a = R() * TAU,
        d = (zi === 1 ? Math.sqrt(R()) : 0.5 + R() * 0.5) * Z.r * 0.95;
      const x = Z.x + Math.cos(a) * d,
        z = Z.z + Math.sin(a) * d;
      if (!free(x, z, 3) || zoneAt(x, z) !== zi || PLOTS.some((p) => Math.hypot(x - p.x, z - p.z) < BUILDS[p.kind].r + 10)) continue;
      list.push({ x, y: groundY(x, z) - 0.1, z, s: 0.85 + R() * 0.4, r: R() * TAU, c: '#ffffff', grow: list.length % 3 === 2 });
    }
    const mesh = scatter(palmG, list, ink, true);
    return { mesh, list, k: 0, want: 0 };
  });
  const tuftG = tuftGeo(),
    flowerG = flowerGeo(),
    shellG = shellGeo(),
    pebbleG = merge([['lowball', [0, 0.08, 0], [0.22, 0.12, 0.18], 'tint'], ['lowball', [0.2, 0.05, 0.1], [0.13, 0.08, 0.11], 'tint']]),
    deadG = merge([0, 1, 2, 3, 4].map((i) => ['cone4', [Math.cos(i * 1.3) * 0.2, 0.25, Math.sin(i * 1.3) * 0.2], [0.1, 0.55, 0.05], 'tint', [Math.sin(i * 1.3) * 0.9, i, -Math.cos(i * 1.3) * 0.9]]));
  // grass & flowers that sprout where the ground gets clean
  const sprouts = ZONES.map((Z, zi) => {
    const list = [];
    const n = Math.round(Z.r * Z.r * 0.13);
    for (let t = 0; t < n * 3 && list.length < n; t++) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * Z.r;
      const x = Z.x + Math.cos(a) * d,
        z = Z.z + Math.sin(a) * d;
      const h = landH(x, z);
      if (h < 1 || zoneAt(x, z) !== zi) continue;
      const sandy = h < 6 || zi === 0 || zi >= 6;
      // flowers grow in clusters, pebbles along the grass, shells on the sand
      const cl = Math.sin(x * 0.35 + zi) * Math.sin(z * 0.31 - zi) > 0.4;
      const kind = cl && R() < 0.75 ? 1 : sandy ? (R() < 0.4 ? 2 : 0) : R() < 0.15 ? 4 : 0;
      const fc = ['#ffffff', '#ffb3d6', '#ffe27a', '#ff7a6a', '#b8a0ff'][(Math.floor(x * 0.1) + Math.floor(z * 0.1) + (t % 2)) % 5 & 7] || '#ffffff';
      list.push({ x, y: groundY(x, z), z, r: R() * TAU, s: 0.8 + R() * 0.7, kind, cur: 0, want: 0, c: kind === 1 ? fc : kind === 2 ? '#ffffff' : kind === 4 ? ['#c8c0b4', '#b0a89c', '#e0d8cc'][t % 3] : sandy ? ['#b8d078', '#a8c868'][t % 2] : ['#8cc868', '#74b058', '#a0d070'][t % 3] });
      // dead, flattened grass on the polluted ground (it goes when the ground is clean)
      if (R() < 0.55) list.push({ x: x + 0.7, y: groundY(x, z), z: z - 0.5, r: R() * TAU, s: 0.9 + R() * 0.8, kind: 3, cur: 0, want: 0, c: ['#8a7a52', '#7a6a48', '#9a8858'][t % 3] });
    }
    const meshes = [tuftG, flowerG, shellG, deadG, pebbleG].map((g, ki) => {
      const sub = list.filter((o) => o.kind === ki);
      sub.forEach((o, i) => (o.i = i));
      const m = scatter(g, sub.map((o) => ({ ...o, s: ki === 3 ? o.s : 0.001 })), null, false);
      m.boundingSphere = new T.Sphere(new T.Vector3(Z.x, 0, Z.z), Z.r * 1.3);
      return { m, sub };
    });
    return { list, meshes, dirty: false };
  });
  function setSprout(o, zi, sc) {
    const M = sprouts[zi].meshes[o.kind];
    dmy.position.set(o.x, o.y, o.z);
    dmy.rotation.set(0, o.r, 0);
    dmy.scale.setScalar(Math.max(0.001, (o.kind === 3 ? 1 - Math.min(1, o.cur) : sc) * o.s * (o.kind === 2 ? 1.5 : o.kind === 4 ? 1.6 : 1)));
    dmy.updateMatrix();
    M.m.setMatrixAt(o.i, dmy.matrix);
    sprouts[zi].dirty = true;
    M.m.userData.dirty = true;
  }
  const growing = new Set();
  function growNear(x, z, r) {
    const zi = zoneAt(x, z);
    for (const zj of [zi]) {
      for (const o of sprouts[zj].list) {
        if (o.want) continue;
        if (Math.abs(o.x - x) > r || Math.abs(o.z - z) > r) continue;
        if (cleanAt(o.x, o.z) > 0.55) {
          o.want = 1;
          o.zi = zj;
          o.delay = Math.hypot(o.x - x, o.z - z) * 0.04;
          growing.add(o);
        }
      }
    }
  }
  function growZone(zi, x, z, r) {
    for (const o of sprouts[zi].list) {
      if (o.want) continue;
      if (Math.hypot(o.x - x, o.z - z) < r) {
        o.want = 1;
        o.zi = zi;
        o.delay = 0;
        growing.add(o);
      }
    }
  }
  function growTick(dt) {
    for (const o of growing) {
      if (o.delay > 0) {
        o.delay -= dt;
        continue;
      }
      o.cur = Math.min(1, o.cur + dt * 3);
      const k = o.cur;
      const sc = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.5 - (1 - k) * 0.9 : 1;
      setSprout(o, o.zi, Math.max(0, sc));
      if (o.cur >= 1) growing.delete(o);
    }
    for (const S of sprouts)
      for (const M of S.meshes)
        if (M.m.userData.dirty) {
          M.m.instanceMatrix.needsUpdate = true;
          M.m.userData.dirty = false;
        }
  }
  // rocks along shores, bushes inland
  {
    const rocks = [],
      bushes = [];
    ZONES.forEach((Z, zi) => {
      for (let i = 0; i < 26; i++) {
        const a = R() * TAU;
        let d = Z.r * 1.08;
        let x = Z.x + Math.cos(a) * d,
          z = Z.z + Math.sin(a) * d;
        for (let q = 0; q < 30 && landH(x, z) < 0.6; q++) {
          d -= 0.7;
          x = Z.x + Math.cos(a) * d;
          z = Z.z + Math.sin(a) * d;
        }
        if (zoneAt(x, z) !== zi || !free(x, z, 1) && landH(x, z) > 1.6) continue;
        if (zi === 0 && Math.abs(x) < 9 && z > 130) continue;
        rocks.push({ x: x + Math.cos(a) * 1.2, y: groundY(x, z) - 0.2, z: z + Math.sin(a) * 1.2, s: 0.7 + R() * (zi === 4 ? 2.2 : 1.2), r: R() * TAU, c: zi === 4 ? ['#c8c0b4', '#b0a89c'][i % 2] : ['#d8cfc0', '#c4b8a6', '#b8ad9a'][i % 3] });
      }
      const nb = zi === 3 ? 4 : 12;
      for (let t = 0; t < 200 && nb > 0; t++) {
        const a = R() * TAU,
          d = (0.3 + R() * 0.65) * Z.r;
        const x = Z.x + Math.cos(a) * d,
          z = Z.z + Math.sin(a) * d;
        if (!free(x, z, 2) || zoneAt(x, z) !== zi || landH(x, z) < 6) continue;
        bushes.push({ x, y: groundY(x, z), z, s: 0.8 + R() * 0.6, r: R() * TAU, c: ['#5cc04a', '#4fae4a', '#6ccc58'][t % 3] });
        if (bushes.filter((b) => zoneAt(b.x, b.z) === zi).length >= nb) break;
      }
    });
    scatter(rockGeo(), rocks, ink, true);
    scatter(bushGeo(), bushes, ink, true);
  }
  // the fishing village: little houses, boats bobbing off the shore
  const boats = [];
  {
    const V = ZONES[2];
    const HC = [['#ffe6c8', '#ff6a4a'], ['#d8f0ff', '#4a9be0'], ['#fff0a8', '#5cc94a'], ['#ffd8e8', '#c86ad8'], ['#e8ffe0', '#ff8a3d']];
    let made = 0;
    for (let t = 0; t < 300 && made < 6; t++) {
      const a = R() * TAU,
        d = (0.35 + R() * 0.5) * V.r;
      const x = V.x + Math.cos(a) * d,
        z = V.z + Math.sin(a) * d;
      if (!free(x, z, 5) || zoneAt(x, z) !== 2) continue;
      const [w, r] = HC[made % HC.length];
      add(houseGeo(w, r), x, groundY(x, z), z, ink).rotation.y = Math.atan2(V.x - x, V.z - z);
      made++;
    }
    for (let i = 0; i < 4; i++) {
      const a = -0.6 + i * 0.5;
      const x = V.x + Math.cos(a) * (V.r + 14),
        z = V.z + Math.sin(a) * (V.r + 14);
      const m = add(fishBoatGeo(['#ff6a4a', '#4a9be0', '#ffd23f', '#5cc94a'][i]), x, 0, z, ink);
      m.rotation.y = a + 1.2;
      boats.push(m);
    }
    // mangrove trees standing in the shallows
    const MG = ZONES[3];
    const mg = [];
    for (let i = 0; i < 34; i++) {
      const a = R() * TAU,
        d = MG.r * (0.75 + R() * 0.4);
      const x = MG.x + Math.cos(a) * d,
        z = MG.z + Math.sin(a) * d;
      if (zoneAt(x, z) !== 3 || landH(x, z) > 4 || landH(x, z) < -6) continue;
      if (GATES.some((g) => Math.hypot(x - g.mx, z - g.mz) < 16)) continue;
      mg.push({ x, y: Math.min(0, groundY(x, z)) - 0.2, z, s: 0.9 + R() * 0.6, r: R() * TAU, c: ['#3f9a5a', '#4fae6a', '#5cbf6a'][i % 3] });
    }
    scatter(mangroveGeo(), mg, ink, true);
  }
  // ── stations ───────────────────────────────────────
  const stG = stationGeo(),
    padG = padGeo(),
    lightG = stationLightsGeo();
  const padMat = new T.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0.0, depthWrite: false });
  const stations = STATIONS.map((st, i) => {
    const y = groundY(st.x, st.z);
    const m = add(stG, st.x, y, st.z, inkBig);
    m.rotation.y = st.face;
    const pad = add(padG, st.px, groundY(st.px, st.pz) + 0.02, st.pz, null, scene, false);
    pad.rotation.y = st.face;
    const glow = new T.Mesh(new T.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), padMat.clone());
    glow.position.set(st.px, groundY(st.px, st.pz) + 0.14, st.pz);
    glow.renderOrder = 2;
    scene.add(glow);
    const lights = new T.InstancedMesh(lightG, new T.MeshBasicMaterial({ color: '#ffffff' }), 1);
    lights.setColorAt(0, cc.set('#ffffff'));
    m.add(lights);
    return { st, m, pad, glow, lights, shake: 0, blink: 0 };
  });
  const lightCols = ['#ff4d6a', '#ffd23f', '#5cff8a', '#4ab0ff'];
  // ── gates: junk walls, bridges ─────────────────────
  const gates = GATES.map((g) => {
    if (g.kind === 'junk') {
      const m = add(junkWallGeo(g.tier), g.mx, groundY(g.mx, g.mz), g.mz, ink);
      m.rotation.y = g.yaw;
      return { g, m, k: 1 };
    }
    const len = Math.hypot(g.x1 - g.x0, g.z1 - g.z0);
    const m = add(bridgeGeo(len), (g.x0 + g.x1) / 2, 0, (g.z0 + g.z1) / 2, ink);
    m.rotation.y = g.yaw;
    m.visible = false;
    // stakes and a sign marking where the bridge goes
    const stake = add(
      merge([
        ...[-1, 1].map((sx) => ['cyl', [sx * 4, 0.9, 0], [0.22, 1.8, 0.22], '#c98f55']),
        ['box', [0, 1.5, 0], [8.4, 0.12, 0.12], (x) => (Math.floor((x + 10) * 1.2) % 2 ? '#ffd23f' : '#2a2a32')],
        ['rbox', [2.6, 2.4, 0], [1.6, 1.0, 0.12], '#ffffff'],
      ]),
      g.x0 + g.ux * 2,
      groundY(g.x0 + g.ux * 2, g.z0 + g.uz * 2),
      g.z0 + g.uz * 2,
      ink,
    );
    stake.rotation.y = g.yaw;
    return { g, m, stake, k: 0, len };
  });
  // ── resort builds ──────────────────────────────────
  function cutMat(base, key) {
    const m = base.clone();
    const u = { value: 999 };
    m.onBeforeCompile = (sh) => {
      base.onBeforeCompile(sh);
      sh.uniforms.uCut = u;
      sh.vertexShader = 'varying float vCutY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n') .replace('#include <project_vertex>', '#include <project_vertex>\nvCutY = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = 'uniform float uCut; varying float vCutY;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n if (vCutY > uCut) discard;');
    };
    m.customProgramCacheKey = () => key;
    m.userData.u = u;
    return m;
  }
  const builds = PLOTS.map((p) => {
    const y = Math.max(groundY(p.x, p.z), p.kind === 'pier' || p.kind === 'kayak' ? 0 : -9);
    const mat = cutMat(toy, 'cut-toy'),
      lm = cutMat(inkBig, 'cut-ink');
    lm.side = T.BackSide;
    const g = buildGeo(p.kind);
    const m = add(g, p.x, y, p.z, null, scene, true, mat);
    m.add(new T.Mesh(g, lm));
    m.rotation.y = p.yaw;
    m.visible = false;
    let ring = null,
      gond = null;
    if (p.kind === 'wheel') {
      ring = add(wheelRingGeo(), 0, 6.5, 0, ink, m, true, mat);
      gond = new T.InstancedMesh(gondolaGeo(), toy, 8);
      for (let i = 0; i < 8; i++) gond.setColorAt(i, cc.set(['#ff6a8a', '#4ab0ff', '#ffd23f', '#5cc94a'][i % 4]));
      m.add(gond);
    }
    // the plot marker: a dashed ring + a little sign
    const mk = new T.Mesh(new T.RingGeometry(BUILDS[p.kind].r + 0.6, BUILDS[p.kind].r + 1.1, 32, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }));
    mk.position.set(p.x, groundY(p.x, p.z) + 0.15, p.z);
    mk.visible = false;
    scene.add(mk);
    return { p, m, mat, lm, ring, gond, mk, cut: -1, y0: y, h: m.geometry.boundingBox.max.y + 7 };
  });
  const tourCol = ['#ff6a8a', '#4ab0ff', '#ffd23f', '#5cc94a', '#ff8a3d', '#c86ad8', '#ffffff', '#3fd0c0'];
  const touristM = new T.InstancedMesh(touristGeo(), toy, 80);
  const touristInk = new T.InstancedMesh(touristM.geometry, inkThin, 80);
  touristInk.instanceMatrix = touristM.instanceMatrix;
  touristM.castShadow = true;
  touristM.frustumCulled = touristInk.frustumCulled = false;
  for (let i = 0; i < 80; i++) touristM.setColorAt(i, cc.set(tourCol[i % tourCol.length]));
  scene.add(touristM, touristInk);
  const tourists = [];
  // ── critters that arrive when a zone is clean ─────
  const ZONE_PETS = [
    ['crab', 'crab', 'crab', 'turtle', 'gull', 'dog'],
    ['parrot', 'parrot', 'crab', 'dog', 'parrot', 'gull'],
    ['gull', 'gull', 'dog', 'crab', 'crab', 'turtle'],
    ['crab', 'crab', 'parrot', 'turtle', 'crab', 'gull'],
    ['gull', 'gull', 'gull', 'dog', 'crab', 'parrot'],
    ['dog', 'parrot', 'gull', 'crab', 'turtle', 'crab'],
    ['turtle', 'turtle', 'crab', 'gull', 'crab', 'parrot'],
    ['turtle', 'turtle', 'turtle', 'crab', 'gull', 'crab'],
  ];
  const critG = { crab: critterGeo('crab'), turtle: critterGeo('turtle'), gull: critterGeo('gull'), parrot: critterGeo('parrot'), dog: critterGeo('dog') };
  const flapMat = toyMaterial(shared, 14);
  const flapInk = outlineMaterial(shared, 0.03, '#26303a', 14);
  const critters = [];
  function spawnPets(zi, instant) {
    const Z = ZONES[zi];
    ZONE_PETS[zi].forEach((k, i) => {
      const fly = k === 'gull' || k === 'parrot';
      const m = new T.Mesh(critG[k], fly ? flapMat : toy);
      m.add(new T.Mesh(critG[k], fly ? flapInk : inkThin));
      m.castShadow = true;
      scene.add(m);
      const a = (i / 6) * TAU + zi;
      const hx = Z.x + Math.cos(a) * Z.r * 0.45,
        hz = Z.z + Math.sin(a) * Z.r * 0.45;
      const sx = Z.x + Math.cos(a) * Z.r * 1.15,
        sz = Z.z + Math.sin(a) * Z.r * 1.15;
      critters.push({ m, k, fly, hx, hz, x: instant ? hx : sx, z: instant ? hz : sz, tx: hx, tz: hz, t: R() * 5, ph: R() * TAU, wait: instant ? 0 : i * 0.35, jump: 0 });
    });
  }
  // ── junk: one instanced mesh per kind (nearby items only, plus the hopper pile & fliers) ──
  const CAPI = 560;
  const junkMat = toyMaterial(shared);
  junkMat.roughness = 0.4;
  const junk = {};
  for (const k of KINDS) {
    const g = junkGeo(k);
    const m = new T.InstancedMesh(g, junkMat, CAPI);
    const o = new T.InstancedMesh(g, KIND[k].r > 1 ? ink : inkThin, CAPI);
    o.instanceMatrix = m.instanceMatrix;
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAPI * 3), 3);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = o.frustumCulled = false;
    m.count = o.count = 0;
    scene.add(m, o);
    junk[k] = { m, o, n: 0 };
  }
  const itemMat = new Map(); // id -> { m: Matrix4, c: Color }
  const hiddenIds = new Map(); // id -> ms until they land (spills arriving)
  function itemMatrix(it) {
    let e = itemMat.get(it.id);
    if (!e) {
      const big = KIND[it.k].r > 1;
      dmy.position.set(it.x, Math.max(0.02, groundY(it.x, it.z)) - (big ? 0.15 : 0.02), it.z);
      dmy.rotation.set(0, it.yaw, 0);
      dmy.scale.setScalar(big ? 1.1 : 1.35);
      dmy.updateMatrix();
      const cs = JUNK_COL[it.k];
      e = { m: dmy.matrix.clone(), c: new T.Color(cs[it.id % cs.length]) };
      itemMat.set(it.id, e);
    }
    return e;
  }
  let near = [];
  let nearT = 0;
  function refreshNear(s, fx, fz) {
    near = [];
    for (const it of s.items) {
      if (!it.a || hiddenIds.has(it.id)) continue;
      if (Math.abs(it.x - fx) > 82 || Math.abs(it.z - fz) > 82) continue;
      near.push(it);
    }
  }
  const pushJ = (k, mat, c) => {
    const J = junk[k];
    if (J.n >= CAPI) return;
    J.m.setMatrixAt(J.n, mat);
    J.m.setColorAt(J.n, c);
    J.n++;
  };
  // ── the litter carpet: tiny bits in chunks (built when near, trimmed as they're sucked) ──
  const CH = 24;
  const bitG = merge([['box', [0, 0.5, 0], [1, 1, 1], 'tint']]);
  const bitMat = toyMaterial(shared);
  bitMat.roughness = 0.45;
  const BIT_COL = ['#ff5a5a', '#4ab0ff', '#ffd23f', '#5cd06a', '#ffffff', '#ff8ab8', '#c8d0d8', '#ff9a3d', '#7fe8e0', '#e8e0c8'];
  const chunks = new Map();
  for (const c of CELLS) {
    const k = Math.floor(c.x / CH) * 1000 + Math.floor(c.z / CH);
    let C = chunks.get(k);
    if (!C) chunks.set(k, (C = { cells: [], mesh: null, x: (Math.floor(c.x / CH) + 0.5) * CH, z: (Math.floor(c.z / CH) + 0.5) * CH, off: new Map() }));
    C.cells.push(c);
  }
  const cellChunk = new Map();
  for (const C of chunks.values()) for (const c of C.cells) cellChunk.set(c.i, C);
  const hsh = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  let cellsRef = null;
  function buildChunk(C) {
    let total = 0;
    for (const c of C.cells) (C.off.set(c.i, total), (total += c.n0));
    const mesh = new T.InstancedMesh(bitG, bitMat, total);
    mesh.receiveShadow = true;
    const m = new T.Matrix4();
    for (const c of C.cells) {
      const o = C.off.get(c.i);
      const gy = groundY(c.x, c.z);
      for (let k = 0; k < c.n0; k++) {
        const r1 = hsh(c.i, k),
          r2 = hsh(k, c.i + 0.5),
          r3 = hsh(c.i + k, 7.3);
        let x, y, z;
        if (c.heap) {
          // a mound: later bits sit higher, so it shrinks from the top
          const u = k / c.n0;
          const rr = (1 - u) * 1.15 * Math.sqrt(r2);
          x = c.x + Math.cos(r1 * TAU) * rr;
          z = c.z + Math.sin(r1 * TAU) * rr;
          y = gy + u * 1.4;
        } else {
          x = c.x + (r1 - 0.5) * 2;
          z = c.z + (r2 - 0.5) * 2;
          y = groundY(x, z) + 0.01;
        }
        dmy.position.set(x, y, z);
        dmy.rotation.set((r3 - 0.5) * 0.6, r1 * 6.28, (r2 - 0.5) * 0.6);
        const kind = Math.floor(r3 * 4);
        if (kind === 0) dmy.scale.set(0.16, 0.16, 0.3); // a can / cap
        else if (kind === 1) dmy.scale.set(0.34, 0.04, 0.26); // a wrapper
        else if (kind === 2) dmy.scale.set(0.2, 0.06, 0.14); // a shard
        else dmy.scale.set(0.12, 0.1, 0.12); // a bottle cap
        if (c.heap) dmy.scale.multiplyScalar(1.25);
        dmy.updateMatrix();
        mesh.setMatrixAt(o + k, dmy.matrix);
        mesh.setColorAt(o + k, cc.set(BIT_COL[Math.floor(hsh(k * 3.1, c.i) * BIT_COL.length)]));
      }
    }
    C.base = mesh.instanceMatrix.array.slice();
    mesh.computeBoundingSphere();
    scene.add(mesh);
    C.mesh = mesh;
    for (const c of C.cells) trimCell(c, cellsRef ? cellsRef[c.i] : c.n0);
  }
  const zeroM = new T.Matrix4().makeScale(0, 0, 0);
  function trimCell(c, n) {
    const C = cellChunk.get(c.i);
    if (!C || !C.mesh) return;
    const o = C.off.get(c.i);
    for (let k = n; k < c.n0; k++) C.mesh.setMatrixAt(o + k, zeroM);
    C.mesh.instanceMatrix.needsUpdate = true;
  }
  function resetChunks(cells) {
    cellsRef = cells;
    for (const C of chunks.values()) {
      if (!C.mesh) continue;
      C.mesh.instanceMatrix.array.set(C.base);
      for (const c of C.cells) trimCell(c, cells[c.i]);
    }
  }
  let chunkT = 0;
  function chunkTick(dt, fx, fz) {
    if ((chunkT -= dt) > 0) return;
    chunkT = 0.3;
    const R2 = qual < 0.9 ? 62 : 80;
    for (const C of chunks.values()) {
      const near = Math.abs(C.x - fx) < R2 && Math.abs(C.z - fz) < R2;
      if (near && !C.mesh) buildChunk(C);
      if (C.mesh) C.mesh.visible = near;
    }
  }
  // bits streaming into the nozzle
  const FN = 260;
  const flyM = new T.InstancedMesh(bitG, bitMat, FN);
  flyM.frustumCulled = false;
  flyM.instanceColor = new T.InstancedBufferAttribute(new Float32Array(FN * 3), 3);
  scene.add(flyM);
  const flies = Array.from({ length: FN }, () => ({ t: 1, dur: 1 }));
  let fi = 0;
  // ── the truck ──────────────────────────────────────
  const truck = new T.Group();
  scene.add(truck);
  const tilt = new T.Group(); // roll/pitch/tip
  truck.add(tilt);
  const heroMat = toyMaterial(shared);
  heroMat.roughness = 0.38;
  heroMat.onBeforeCompile = ((base) => (sh) => {
    base(sh);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rimK = pow(1.0 - clamp(dot(normalize(normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.4);
      totalEmissiveRadiance += vec3(1.0, 0.92, 0.75) * rimK * 0.35;`,
    );
  })(heroMat.onBeforeCompile);
  heroMat.customProgramCacheKey = () => 'hero';
  let truckParts = null;
  const heroInk = outlineMaterial(shared, 0.06);
  const bedPivot = new T.Group();
  bedPivot.position.set(0, 1.0, -2.15);
  tilt.add(bedPivot);
  function buildTruck(paintId) {
    if (truckParts) {
      tilt.remove(truckParts.body);
      bedPivot.remove(truckParts.bed);
      truckParts.wheels.forEach((w) => tilt.remove(w));
    }
    const P = PAINTS.find((p) => p.id === paintId) || PAINTS[0];
    const G2 = truckGeos(P);
    const body = add(G2.body, 0, 0, 0, heroInk, tilt, true, heroMat);
    const bed = add(G2.bed, 0, 0, 0, heroInk, bedPivot, true, heroMat);
    const wheels = [[-1.15, 1.3], [1.15, 1.3], [-1.15, -1.35], [1.15, -1.35]].map(([x, z]) => add(G2.wheel, x, 0.56, z, heroInk, tilt, true, heroMat));
    truckParts = { body, bed, wheels, paint: paintId };
  }
  // contact shadow blob under the truck (reads even when shadows are off)
  const blob = new T.Mesh(new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#1e2418', transparent: true, opacity: 0.3, depthWrite: false }));
  blob.renderOrder = 1;
  scene.add(blob);
  // suction cone: stripes streaming into the mouth
  const coneMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { uTime: shared.uTime, uK: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; uniform float uK; varying vec2 vUv;
      void main(){ float s = smoothstep(0.55, 1.0, sin(vUv.y * 22.0 + uTime * 16.0 + sin(vUv.x * 6.283 * 3.0) * 1.5));
        float a = s * vUv.y * (1.0 - vUv.y) * 2.6 * uK; gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) * a, a); }`,
    side: T.DoubleSide,
  });
  const cone = new T.Mesh(new T.CylinderGeometry(1, 0.35, 1, 24, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5), coneMat);
  cone.renderOrder = 4;
  tilt.add(cone);
  const VN = 70;
  const vortex = new T.InstancedMesh(new T.SphereGeometry(0.09, 6, 4), new T.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.85, depthWrite: false }), VN);
  vortex.frustumCulled = false;
  scene.add(vortex);
  const vseed = Array.from({ length: VN }, () => [Math.random(), Math.random() * TAU, 0.6 + Math.random() * 0.6]);
  // guide arrow on the ground
  const arrow = new T.Mesh(
    merge([
      ['box', [0, 0, -0.4], [0.7, 0.12, 1.4], '#ffffff'],
      ['cone4', [0, 0, 0.7], [0.95, 0.12, 0.9], '#ffffff', [0, Math.PI / 4, 0]],
    ]).rotateX(0),
    new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.92, depthWrite: false }),
  );
  arrow.geometry = merge([
    ['box', [0, 0, -0.5], [0.7, 0.12, 1.2], '#ffffff'],
    ['tri', [0, 0, 0.45], [1.1, 0.12, 0.9], '#ffffff', [0, Math.PI / 2, 0]],
  ]);
  arrow.renderOrder = 3;
  scene.add(arrow);
  // thief gull and its warning ring
  const gullM = new T.Mesh(critG.gull, flapMat);
  gullM.add(new T.Mesh(critG.gull, flapInk));
  gullM.scale.setScalar(1.8);
  gullM.visible = false;
  scene.add(gullM);
  const warnRing = new T.Mesh(new T.RingGeometry(2.6, 3.0, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.8, depthWrite: false }));
  warnRing.visible = false;
  scene.add(warnRing);
  // ── particles, bricks, rain ────────────────────────
  const PN = 500;
  const parts = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: '#ffffff' }), PN);
  parts.frustumCulled = false;
  parts.instanceColor = new T.InstancedBufferAttribute(new Float32Array(PN * 3), 3);
  scene.add(parts);
  const P = Array.from({ length: PN }, () => ({ life: 0 }));
  let pi = 0;
  function burst(x, y, z, colors, n = 12, speed = 4, size = 0.2, grav = 9, up = 2) {
    const cs = [].concat(colors);
    for (let i = 0; i < n; i++) {
      const p = P[pi];
      pi = (pi + 1) % PN;
      const a = Math.random() * TAU,
        sp = speed * (0.4 + Math.random() * 0.6);
      Object.assign(p, { x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up + Math.random() * speed * 0.6, life: 0.6 + Math.random() * 0.5, s: size * (0.6 + Math.random() * 0.8), g: grav, c: cs[i % cs.length] });
      p.max = p.life;
    }
  }
  const BN = 160;
  const brickM = new T.InstancedMesh(brickGeo(), toy, BN);
  const brickInk = new T.InstancedMesh(brickM.geometry, inkThin, BN);
  brickInk.instanceMatrix = brickM.instanceMatrix;
  brickM.instanceColor = new T.InstancedBufferAttribute(new Float32Array(BN * 3), 3);
  brickM.frustumCulled = brickInk.frustumCulled = false;
  brickM.castShadow = true;
  scene.add(brickM, brickInk);
  const bricks = Array.from({ length: BN }, () => ({ life: 0 }));
  let bi = 0;
  const BRICK_COL = ['#ff4d4d', '#ffd23f', '#4ab0ff', '#5cc94a', '#ff8a3d', '#ffffff'];
  function brickFountain(x, y, z, n, dirx, dirz) {
    for (let i = 0; i < n; i++) {
      const b = bricks[bi];
      bi = (bi + 1) % BN;
      const a = Math.random() * TAU,
        sp = 2 + Math.random() * 4;
      Object.assign(b, { x, y, z, vx: Math.cos(a) * sp + dirx * 4, vz: Math.sin(a) * sp + dirz * 4, vy: 9 + Math.random() * 8, life: 1.6 + Math.random() * 0.8, delay: i * 0.025, rx: Math.random() * 6, ry: Math.random() * 6, c: BRICK_COL[i % BRICK_COL.length] });
      b.max = b.life;
    }
  }
  const RN = 420;
  const rain = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.9, 0.035), new T.MeshBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0.55, depthWrite: false }), RN);
  rain.frustumCulled = false;
  scene.add(rain);
  const rseed = Array.from({ length: RN }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()]);
  // ghosts: junk flying into the nozzle / pouring into the machine / spilling out
  const ghosts = [];
  // ── tilt-shift post ────────────────────────────────
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.4 }, uBand: { value: 0.24 }, uMax: { value: 2.4 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.85 : (uFocus - vUv.y) * 1.1;
        float r = uMax * smoothstep(uBand, uBand + 0.4, d);
        vec4 c = texture2D(tDiff, vUv);
        if (r > 0.35) {
          vec4 acc = c; float ws = 1.0;
          for (int i = 0; i < 12; i++) {
            float a = float(i) * 2.39996;
            float rr = sqrt((float(i) + 0.5) / 12.0) * r;
            acc += texture2D(tDiff, vUv + vec2(cos(a), sin(a)) * rr / uRes);
            ws += 1.0;
          }
          c = acc / ws;
        }
        float v = smoothstep(1.3, 0.45, length((vUv - 0.5) * vec2(1.0, 1.25)));
        vec3 col = c.rgb * mix(0.88, 1.0, v);
        // a touch of local contrast & warmth
        col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.08);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new T.Scene();
  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), postMat));
  let post = true;

  // ── state the view tracks ──────────────────────────
  const cam = { x: START.x, z: START.z, y: 0, d: 31, yaw: 0, shake: 0, focus: null, focusT: 0, userT: 0 };
  const disp = { x: START.x, z: START.z, yaw: START.yaw, y: 0, roll: 0, pitch: 0, tipA: 0, bedA: 0, wheel: 0, squash: 0, lean: 0, leanV: 0 };
  const v3 = new T.Vector3(),
    v4 = new T.Vector3(),
    m4 = new T.Matrix4(),
    q4 = new T.Quaternion(),
    e4 = new T.Euler();
  let suckGlow = 0;
  const zcK = new Float32Array(8).fill(1);
  let seenClear = [];
  let goal = null;
  // stack layout per load index
  const stackPos = (i, n, h, k) => {
    const u = n > 1 ? i / (n - 1) : 0;
    const a = i * 2.39996;
    const rad = Math.sqrt(((i * 7) % 11) / 11);
    const wTop = 1 - u * 0.62;
    return [Math.cos(a) * rad * 0.75 * wTop, 1.2 + u * h, -0.95 + Math.sin(a) * rad * 1.05 * wTop - 0.0];
  };

  function snap(s) {
    const Tk = s.truck;
    Object.assign(disp, { x: Tk.x, z: Tk.z, yaw: Tk.yaw, y: Tk.y });
    cam.x = Tk.x;
    cam.z = Tk.z;
    cam.yaw = Tk.yaw + Math.PI;
    cam.focus = null;
    // Reconstruct swept carpet using the same marks as the live cleaner.
    cleanArr.fill(0);
    cleanDirty = true;
    for (const c of CELLS) {
      if (!s.zclear[c.zn]) stampSweptCell(c, s.cells[c.i]);
    }
    for (const it of s.items) if (it.gen && !it.a) stamp(it.x, it.z, 4.6);
    s.zclear.forEach((c, zi) => {
      if (c) {
        wipes.push({ zi, x: ZONES[zi].x, z: ZONES[zi].z, r: 0, fast: true });
        wipeTick(20);
      }
    });
    wipes.length = 0;
    for (const o of growing) {
      o.cur = 1;
      o.delay = 0;
    }
    growTick(0.01);
    seenClear = s.zclear.slice();
    critters.forEach((c) => scene.remove(c.m));
    critters.length = 0;
    s.zclear.forEach((c, zi) => c && spawnPets(zi, true));
    palms.forEach((P2, zi) => {
      P2.k = P2.want = s.zclear[zi] ? 1 : 0;
      P2.done = false;
    });
    builds.forEach((b) => {
      b.cut = s.built[b.p.id] ? 999 : -1;
      b.mat.userData.u.value = b.lm.userData.u.value = 999;
    });
    gates.forEach((G) => (G.k = G.g.kind === 'junk' ? (s.open[G.g.id] ? 0 : 1) : s.open[G.g.id] ? 1 : 0));
    for (let i = 0; i < 8; i++) zcK[i] = s.zclear[i] ? 0 : 1 - cleanOf(s, i) * 0.5;
    resetChunks(s.cells);
    ghosts.length = 0;
    hiddenIds.clear();
    itemMat.clear();
    syncTourists(s);
    refreshNear(s, Tk.x, Tk.z);
    buildTruck(s.paint);
  }
  function syncTourists(s) {
    let n = 0;
    for (const b of builds) {
      if (!s.built[b.p.id]) continue;
      const k = b.p.kind === 'bungalow' ? 1 : 2;
      for (let j = 0; j < k; j++) {
        if (tourists.filter((t) => t.plot === b.p.id).length > j) {
          n++;
          continue;
        }
        if (tourists.length >= 80) break;
        const a = R() * TAU;
        tourists.push({ plot: b.p.id, cx: b.p.x, cz: b.p.z, r0: BUILDS[b.p.kind].r + 2, x: b.p.x + Math.cos(a) * 6, z: b.p.z + Math.sin(a) * 6, tx: b.p.x, tz: b.p.z, t: R() * 3, yaw: 0, wave: 0 });
        n++;
      }
    }
  }
  function paletteFor(it) {
    const cs = JUNK_COL[it];
    return cs[Math.floor(Math.random() * cs.length)];
  }

  // ── update ─────────────────────────────────────────
  function update(s, dt) {
    const t = (shared.uTime.value += dt);
    const Tk = s.truck;
    const lf = loadFrac(s);
    // smooth the truck pose
    const kp = 1 - Math.exp(-dt * 14);
    disp.x += (Tk.x - disp.x) * kp;
    disp.z += (Tk.z - disp.z) * kp;
    let dy = Tk.yaw - disp.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    disp.yaw += dy * Math.min(1, dt * 16);
    disp.y += (Tk.y - disp.y) * kp;
    disp.roll += (Tk.roll - disp.roll) * kp;
    disp.pitch += (-Tk.pitch - disp.pitch) * kp;
    const down = Tk.down > 0;
    const tipTo = down ? (Tk.down > 0.45 ? 1 : 0) : 0;
    disp.tipA += (tipTo - disp.tipA) * Math.min(1, dt * (tipTo ? 9 : 7));
    const dumping = s.dump;
    const bedTo = dumping ? (dumping.t < dumping.dur * 0.82 ? 1 : 0) : 0;
    disp.bedA += (bedTo - disp.bedA) * Math.min(1, dt * 5);
    // the pile leans with turns and wobbles when it's about to go
    const leanTo = Tk.sway * 1.4 + Math.sin(t * 11) * Tk.tip * 0.09;
    disp.leanV += (leanTo - disp.lean) * dt * 60 - disp.leanV * dt * 7;
    disp.lean += disp.leanV * dt;
    disp.squash = Math.max(0, disp.squash - dt * 5);
    truck.position.set(disp.x, disp.y, disp.z);
    truck.rotation.set(0, disp.yaw, 0);
    const side = s._tipSide || 1;
    tilt.rotation.set(disp.pitch, 0, disp.roll + disp.tipA * side * 1.5 + (down && Tk.down < 0.45 ? Math.sin(Tk.down * 20) * 0.1 * Tk.down : 0));
    tilt.position.set(disp.tipA * side * 0.9, disp.tipA * 0.6 + (down && Tk.down < 0.4 ? Math.sin((Tk.down / 0.4) * Math.PI) * 1.2 : 0), 0);
    const sq = disp.squash;
    tilt.scale.set(1 + sq * 0.08, 1 - sq * 0.1 + Math.sin(t * 30) * 0.004 * Math.min(1, Math.abs(Tk.v)), 1 + sq * 0.06);
    bedPivot.rotation.x = -disp.bedA * 0.85;
    disp.wheel += Tk.v * dt / 0.56;
    if (truckParts) {
      truckParts.wheels.forEach((w) => (w.rotation.x = disp.wheel));
      if (truckParts.paint !== s.paint) buildTruck(s.paint);
    }
    blob.position.set(disp.x, disp.y + 0.06, disp.z);
    blob.scale.set(1.9, 1, 3.0);
    blob.rotation.y = disp.yaw;
    // suction cone & vortex
    const moving = Math.abs(Tk.v) > 0.5 && !down && !dumping;
    suckGlow = Math.max(moving ? 0.45 : 0.15, suckGlow - dt * 1.5);
    const R0 = NOZZLE_R[s.up.nozzle];
    cone.position.set(0, 0.45, 2.95);
    cone.scale.set(R0 * 0.75, 0.7 + R0 * 0.08, R0 * 0.75);
    coneMat.uniforms.uK.value = down || dumping ? 0 : suckGlow;
    truck.updateMatrixWorld(true);
    const mouth = v4.set(0, 0.45, 3.0).applyMatrix4(tilt.matrixWorld).clone();
    const fwx = Math.sin(disp.yaw),
      fwz = Math.cos(disp.yaw);
    for (let i = 0; i < VN; i++) {
      const sd = vseed[i];
      const u = (sd[0] + t * sd[2] * 1.6) % 1;
      const rr = (1 - u) * R0 * 0.9;
      const a = sd[1] + u * 9;
      const lx = Math.cos(a) * rr,
        ly = 0.2 + Math.abs(Math.sin(a)) * rr * 0.45;
      const fz = (1 - u) * R0 * 1.1;
      dmy.position.set(mouth.x + fwx * fz + fwz * lx, mouth.y - 0.25 + ly, mouth.z + fwz * fz - fwx * lx);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.setScalar(down || dumping ? 0 : (0.4 + u) * (0.5 + suckGlow));
      dmy.updateMatrix();
      vortex.setMatrixAt(i, dmy.matrix);
    }
    vortex.instanceMatrix.needsUpdate = true;
    // dust & splash when driving
    if (moving && Math.random() < dt * Math.abs(Tk.v) * 2.2) {
      const wx = disp.x - fwx * 2.2 + (Math.random() - 0.5) * 2,
        wz = disp.z - fwz * 2.2 + (Math.random() - 0.5) * 2;
      const wet = s.rain.k > 0.5 || landH(wx, wz) < 3;
      burst(wx, disp.y + 0.2, wz, wet ? ['#bfe9ff', '#ffffff'] : cleanAt(wx, wz) > 0.5 ? ['#e8f0c8', '#ffffff'] : ['#b8a890', '#9a8a74'], 2, 1.5, wet ? 0.12 : 0.22, wet ? 9 : 2, 1);
    }
    // ── junk instances ──
    if ((nearT -= dt) <= 0) {
      nearT = 0.25;
      refreshNear(s, disp.x + fwx * 10, disp.z + fwz * 10);
    }
    for (const k of KINDS) junk[k].n = 0;
    for (const it of near) {
      if (!it.a || hiddenIds.has(it.id)) continue;
      const e = itemMatrix(it);
      pushJ(it.k, e.m, e.c);
    }
    for (const [id, ms] of hiddenIds) {
      if (ms - dt * 1000 <= 0) {
        hiddenIds.delete(id);
        nearT = 0;
      } else hiddenIds.set(id, ms - dt * 1000);
    }
    // the hopper pile: grows with the load, leans, glows red when it's about to tip
    const n = Math.min(s.load.length, 90);
    const off = s.load.length - n;
    const H = 0.2 + Math.min(1.5, lf) * 1.3 + Math.max(0, Math.min(1.5, lf) - 1) * 2.4;
    const red = Tk.tip > 0.3 ? 0.35 + 0.35 * Math.abs(Math.sin(t * 12)) : riskOf(s) > 0.55 ? 0.12 + 0.1 * Math.abs(Math.sin(t * 4)) : 0;
    bedPivot.updateMatrixWorld(true);
    const show = !dumping && !(down && disp.tipA > 0.5);
    if (show)
      for (let i = 0; i < n; i++) {
        const k = s.load[off + i];
        const [lx, ly, lz] = stackPos(i, n, H, k);
        const up = ly - 1.2;
        const sc = Math.min(1.05, 1.1 / (KIND[k].r * 1.6 + 0.3)) * (i === n - 1 ? 1 + sq * 0.6 : 1);
        dmy.position.set(lx + disp.lean * up * up * 0.9, ly - 1.0, lz + 2.15);
        dmy.rotation.set(i * 1.3, i * 2.1, disp.lean * up * 0.6);
        dmy.scale.setScalar(sc);
        dmy.updateMatrix();
        m4.multiplyMatrices(bedPivot.matrixWorld, dmy.matrix);
        cc.set(JUNK_COL[k][(i + off) % JUNK_COL[k].length]);
        if (red) cc.lerp(col2.set('#ff2a2a'), red);
        pushJ(k, m4, cc);
      }
    // ghosts
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      g.t += dt;
      if (g.t < 0) continue;
      const u = Math.min(1, g.t / g.dur);
      let x, y, z, sc;
      if (g.mode === 'suck') {
        const e = u * u;
        x = g.x0 + (mouth.x - g.x0) * e;
        z = g.z0 + (mouth.z - g.z0) * e;
        y = g.y0 + (mouth.y - g.y0) * e + Math.sin(u * Math.PI) * 0.6;
        sc = (1 - u * 0.75) * g.s;
        dmy.scale.set(sc * (1 + u * 0.5), sc * (1 - u * 0.4), sc * (1 + u * 0.5));
      } else {
        x = g.x0 + (g.x1 - g.x0) * u;
        z = g.z0 + (g.z1 - g.z0) * u;
        y = g.y0 + (g.y1 - g.y0) * u + Math.sin(u * Math.PI) * g.arc;
        sc = g.s * (g.mode === 'pour' ? 1 - u * 0.5 : 1);
        dmy.scale.setScalar(sc);
      }
      dmy.position.set(x, y, z);
      dmy.rotation.set(g.rx + u * 6, g.ry + u * 4, 0);
      dmy.updateMatrix();
      pushJ(g.k, dmy.matrix, cc.set(g.c));
      if (u >= 1) {
        if (g.mode === 'spill') burst(x, y + 0.2, z, ['#ffffff', '#c8b8a0'], 3, 2, 0.15, 8, 1.5);
        ghosts.splice(i, 1);
      }
    }
    chunkTick(dt, disp.x + fwx * 12, disp.z + fwz * 12);
    for (let i = 0; i < FN; i++) {
      const f = flies[i];
      if (f.t < f.dur) {
        f.t += dt;
        const u = Math.min(1, Math.max(0, f.t) / f.dur);
        const e = u * u * (3 - 2 * u);
        const sw = (1 - u) * f.r;
        const a = f.a + u * 7;
        dmy.position.set(f.x0 + (mouth.x - f.x0) * e + Math.cos(a) * sw, f.y0 + (mouth.y - f.y0) * e + Math.sin(u * Math.PI) * 0.7, f.z0 + (mouth.z - f.z0) * e + Math.sin(a) * sw);
        dmy.rotation.set(u * 9 + f.a, u * 7, 0);
        dmy.scale.setScalar(0.22 * (1 - u * 0.6));
      } else dmy.scale.setScalar(0);
      dmy.updateMatrix();
      flyM.setMatrixAt(i, dmy.matrix);
    }
    flyM.instanceMatrix.needsUpdate = true;
    flyM.instanceColor.needsUpdate = true;
    for (const k of KINDS) {
      const J = junk[k];
      J.m.count = J.o.count = J.n;
      J.m.instanceMatrix.needsUpdate = true;
      J.m.instanceColor.needsUpdate = true;
    }
    // ── clean map ──
    wipeTick(dt);
    growTick(dt);
    if (cleanDirty) {
      cleanTex.needsUpdate = true;
      cleanDirty = false;
    }
    for (let i = 0; i < 8; i++) {
      const want = s.zclear[i] ? 0 : 1 - cleanOf(s, i) * 0.55;
      zcK[i] += (want - zcK[i]) * Math.min(1, dt * (s.zclear[i] ? 0.8 : 2));
      uZC.value[i] = zcK[i];
    }
    // palms green up in clean zones; new ones grow
    palms.forEach((P2, zi) => {
      P2.want = s.zclear[zi] ? 1 : 0;
      if (Math.abs(P2.k - P2.want) < 0.001 && P2.done) return;
      P2.k += (P2.want - P2.k) * Math.min(1, dt * 1.2);
      if (Math.abs(P2.k - P2.want) < 0.002) (P2.k = P2.want), (P2.done = true);
      else P2.done = false;
      P2.list.forEach((o, i) => {
        const k = P2.k;
        const g = o.grow ? clamp(k * 1.6 - (i % 5) * 0.08, 0, 1) : 1;
        dmy.position.set(o.x, o.y, o.z);
        dmy.rotation.set(0, o.r, 0);
        const s0 = o.s * (o.grow ? g * (1 + Math.sin(g * Math.PI) * 0.25) : 0.82 + 0.18 * k);
        dmy.scale.set(s0, s0 * (o.grow ? 1 : 0.85 + 0.15 * k), s0);
        dmy.updateMatrix();
        P2.mesh.setMatrixAt(i, dmy.matrix);
        P2.mesh.setColorAt(i, cc.set('#a89058').lerp(col2.set(i % 2 ? '#4fc04a' : '#6ad05a'), k));
      });
      P2.mesh.instanceMatrix.needsUpdate = true;
      P2.mesh.instanceColor.needsUpdate = true;
    });
    // ── stations ──
    const reach = reachable(s);
    stations.forEach((S, i) => {
      const live = reach.has(S.st.zone);
      const pulse = s.load.length && live ? 0.18 + 0.16 * Math.abs(Math.sin(t * 3)) : live ? 0.06 : 0;
      S.glow.material.opacity = s.atPad === i && s.load.length ? 0.45 + 0.2 * Math.sin(t * 10) : pulse;
      S.glow.material.color.set(lf >= 1 ? '#ffd23f' : '#7dffb0');
      S.shake = Math.max(0, S.shake - dt);
      const sh = S.shake > 0 ? Math.sin(t * 50) * 0.04 * Math.min(1, S.shake) : 0;
      S.m.scale.set(1 + sh, 1 - sh * 0.6, 1 + sh);
      S.m.position.y = groundY(S.st.x, S.st.z) + Math.abs(sh) * 2;
      const bl = S.shake > 0;
      S.lights.setColorAt(0, cc.set(bl ? lightCols[Math.floor(t * 8) % 4] : live ? '#7dff9a' : '#8a96a6'));
      S.lights.instanceColor.needsUpdate = true;
      if (bl && Math.random() < dt * 12) burst(S.st.x - Math.cos(S.st.face) * 1.8 - Math.sin(S.st.face) * 1.5, groundY(S.st.x, S.st.z) + 6.4, S.st.z + Math.sin(S.st.face) * 1.8 - Math.cos(S.st.face) * 1.5, ['#ffffff', '#e8eef4'], 1, 1.2, 0.6, -1.5, 2);
    });
    // ── gates ──
    gates.forEach((G) => {
      const open = !!s.open[G.g.id];
      if (G.g.kind === 'junk') {
        G.k += ((open ? 0 : 1) - G.k) * Math.min(1, dt * 2.2);
        G.m.visible = G.k > 0.02;
        G.m.scale.set(1 + (1 - G.k) * 0.2, Math.max(0.01, G.k), 1 + (1 - G.k) * 0.2);
        if (!open) G.m.position.y = groundY(G.g.mx, G.g.mz) + (s.nearGate === G.g && s.up.nozzle < G.g.tier ? Math.abs(Math.sin(t * 20)) * 0.03 : 0);
      } else {
        G.k += ((open ? 1 : 0) - G.k) * Math.min(1, dt * 1.6);
        G.m.visible = G.k > 0.02;
        G.m.position.y = (G.k - 1) * 4;
        G.stake.visible = !open && reach.has(G.g.a);
      }
    });
    // ── builds: rise brick by brick ──
    builds.forEach((B) => {
      const on = !!s.built[B.p.id];
      B.m.visible = on;
      B.mk.visible = !on && s.zclear[B.p.zone] && !B.p.free;
      if (B.mk.visible) {
        B.mk.material.opacity = 0.45 + 0.3 * Math.sin(t * 3 + B.p.x);
        B.mk.scale.setScalar(1 + Math.sin(t * 2) * 0.03);
      }
      if (!on) return;
      if (B.cut < 900) {
        B.cut += dt * 1.0;
        const cy = B.y0 + B.cut * B.h * 0.5 - 0.2;
        B.mat.userData.u.value = B.lm.userData.u.value = cy;
        if (Math.random() < dt * 16) {
          const a = Math.random() * TAU;
          const bb = bricks[bi];
          bi = (bi + 1) % BN;
          Object.assign(bb, { x: B.p.x + Math.cos(a) * 2, y: cy + 6, z: B.p.z + Math.sin(a) * 2, vx: 0, vz: 0, vy: -4, life: 0.5, max: 0.5, delay: 0, rx: a, ry: a, c: BRICK_COL[Math.floor(Math.random() * 6)] });
        }
        if (B.cut >= 2.2) {
          B.cut = 999;
          B.mat.userData.u.value = B.lm.userData.u.value = 999;
          burst(B.p.x, B.y0 + 3, B.p.z, ['#ffd23f', '#ffffff', '#ff8ab8', '#7ad06a'], 40, 8, 0.3, 8, 6);
        }
      }
      if (B.ring) {
        B.ring.rotation.x = t * 0.35;
        for (let i = 0; i < 8; i++) {
          const a = t * 0.35 + i * 0.785;
          dmy.position.set(0, 6.5 + Math.cos(a) * 5.4, Math.sin(a) * 5.4);
          dmy.rotation.set(0, 0, 0);
          dmy.scale.setScalar(1);
          dmy.updateMatrix();
          B.gond.setMatrixAt(i, dmy.matrix);
        }
        B.gond.instanceMatrix.needsUpdate = true;
      }
      if (B.gond) B.gond.visible = B.cut >= 900;
      if (B.p.kind === 'balloon') B.m.position.y = B.y0 + Math.sin(t * 1.1 + B.p.x) * 0.15;
    });
    // tourists wander about the builds
    let tn = 0;
    for (const P2 of tourists) {
      P2.t -= dt;
      if (P2.t <= 0) {
        const a = Math.random() * TAU,
          r = P2.r0 + Math.random() * 6;
        P2.tx = P2.cx + Math.cos(a) * r;
        P2.tz = P2.cz + Math.sin(a) * r;
        P2.t = 3 + Math.random() * 5;
      }
      const dx = P2.tx - P2.x,
        dz = P2.tz - P2.z,
        d = Math.hypot(dx, dz);
      const walk = d > 0.3;
      if (walk) {
        P2.x += (dx / d) * dt * 1.4;
        P2.z += (dz / d) * dt * 1.4;
        P2.yaw = Math.atan2(dx, dz);
      }
      // step out of the truck's way
      const td = Math.hypot(P2.x - disp.x, P2.z - disp.z);
      if (td < 3.5) {
        P2.x += ((P2.x - disp.x) / td) * dt * 6;
        P2.z += ((P2.z - disp.z) / td) * dt * 6;
        P2.wave = 1;
      }
      P2.wave = Math.max(0, P2.wave - dt);
      if (Math.abs(P2.x - disp.x) > 120 || Math.abs(P2.z - disp.z) > 120) continue;
      dmy.position.set(P2.x, Math.max(0, groundY(P2.x, P2.z)) + (walk ? Math.abs(Math.sin(t * 9 + P2.cx)) * 0.12 : 0) + P2.wave * Math.abs(Math.sin(t * 14)) * 0.4, P2.z);
      dmy.rotation.set(0, P2.wave > 0 ? Math.atan2(disp.x - P2.x, disp.z - P2.z) : P2.yaw, walk ? Math.sin(t * 9 + P2.cz) * 0.08 : 0);
      dmy.scale.setScalar(1.1);
      dmy.updateMatrix();
      touristM.setMatrixAt(tn++, dmy.matrix);
    }
    touristM.count = touristInk.count = tn;
    touristM.instanceMatrix.needsUpdate = true;
    // critters
    for (const c of critters) {
      if (c.wait > 0) {
        c.wait -= dt;
        c.m.visible = false;
        continue;
      }
      c.m.visible = true;
      c.t -= dt;
      if (c.t <= 0) {
        const a = Math.random() * TAU,
          r = 3 + Math.random() * (c.fly ? 12 : 7);
        c.tx = c.hx + Math.cos(a) * r;
        c.tz = c.hz + Math.sin(a) * r;
        c.t = 2 + Math.random() * 4;
      }
      const dx = c.tx - c.x,
        dz = c.tz - c.z,
        d = Math.hypot(dx, dz);
      const sp = c.k === 'turtle' ? 0.9 : c.k === 'crab' ? 2.2 : c.fly ? 5 : 3;
      if (d > 0.2) {
        c.x += (dx / d) * Math.min(d, dt * sp);
        c.z += (dz / d) * Math.min(d, dt * sp);
      }
      c.jump = Math.max(0, c.jump - dt);
      const gy = Math.max(0, groundY(c.x, c.z));
      const hop = c.k === 'dog' && d > 0.2 ? Math.abs(Math.sin(t * 10 + c.ph)) * 0.25 : 0;
      c.m.position.set(c.x, gy + (c.fly ? 6 + Math.sin(t * 1.3 + c.ph) * 1.5 : hop) + Math.sin(c.jump * Math.PI * 2) * c.jump * 2, c.z);
      c.m.rotation.y = c.k === 'crab' ? Math.atan2(dx, dz) + Math.PI / 2 + Math.sin(t * 6 + c.ph) * 0.2 : Math.atan2(dx, dz);
      c.m.scale.setScalar(c.k === 'turtle' ? 1.2 : c.k === 'dog' ? 1.3 : 1.15);
    }
    // ── thief gull ──
    const G = s.gull;
    gullM.visible = G.state === 'warn' || G.state === 'leave';
    warnRing.visible = G.state === 'warn';
    if (G.state === 'warn') {
      const k = clamp(1 - G.t / 2.2, 0, 1);
      gullM.position.set(disp.x - 24 * (1 - k), disp.y + 3.4 + 20 * (1 - k) * (1 - k), disp.z + 14 * (1 - k));
      gullM.rotation.set(0.4 * k, Math.atan2(disp.x - gullM.position.x, disp.z - gullM.position.z), 0);
      warnRing.position.set(disp.x, disp.y + 0.15, disp.z);
      warnRing.scale.setScalar(1 + Math.sin(t * 14) * 0.05);
      warnRing.material.opacity = 0.5 + 0.4 * Math.abs(Math.sin(t * 10));
    } else if (G.state === 'leave') {
      const k = clamp(1 - G.t / 1.4, 0, 1);
      gullM.position.set(disp.x + 30 * k, disp.y + 3.5 + 22 * k * k, disp.z - 12 * k);
      gullM.rotation.set(-0.3, 1.2, 0);
    }
    // boats bob
    boats.forEach((b, i) => {
      b.position.y = Math.sin(t * 1.2 + i) * 0.12;
      b.rotation.z = Math.sin(t * 0.9 + i) * 0.05;
    });
    // guide arrow
    arrow.visible = !!goal && !dumping && !down;
    if (arrow.visible) {
      const ga = Math.atan2(goal.x - disp.x, goal.z - disp.z);
      const r = 4.6 + Math.sin(t * 5) * 0.3;
      arrow.position.set(disp.x + Math.sin(ga) * r, disp.y + 0.35, disp.z + Math.cos(ga) * r);
      arrow.rotation.set(0, ga, 0);
      arrow.material.color.set(goal.col || '#ffd23f');
      arrow.scale.setScalar(goal.big ? 1.35 : 1);
    }
    // rain
    const rk = s.rain.k;
    uWet.value = rk;
    rain.visible = rk > 0.05;
    if (rain.visible) {
      for (let i = 0; i < RN; i++) {
        const [a, b, c] = rseed[i];
        const u = (c + t * 1.6) % 1;
        dmy.position.set(cam.x + a * 30, 22 - u * 24, cam.z + b * 30);
        dmy.rotation.set(0.15, 0, 0.1);
        dmy.scale.setScalar(i < RN * rk ? 1 : 0);
        dmy.updateMatrix();
        rain.setMatrixAt(i, dmy.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
    }
    // particles
    for (let i = 0; i < PN; i++) {
      const p = P[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const gy = Math.max(0, groundY(p.x, p.z)) + 0.05;
        if (p.y < gy) (p.y = gy), (p.vy *= -0.3), (p.vx *= 0.6), (p.vz *= 0.6);
        dmy.position.set(p.x, p.y, p.z);
        dmy.rotation.set(p.life * 7, p.life * 5, 0);
        dmy.scale.setScalar(p.s * Math.min(1, (p.life / p.max) * 2));
        parts.setColorAt(i, cc.set(p.c));
      } else dmy.scale.setScalar(0);
      dmy.updateMatrix();
      parts.setMatrixAt(i, dmy.matrix);
    }
    parts.instanceMatrix.needsUpdate = true;
    parts.instanceColor.needsUpdate = true;
    for (let i = 0; i < BN; i++) {
      const b = bricks[i];
      if (b.life > 0 && (b.delay -= dt) <= 0) {
        b.life -= dt;
        b.vy -= 22 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const gy = Math.max(0, groundY(b.x, b.z)) + 0.25;
        if (b.y < gy) (b.y = gy), (b.vy *= -0.45), (b.vx *= 0.7), (b.vz *= 0.7);
        b.rx += dt * 8;
        dmy.position.set(b.x, b.y, b.z);
        dmy.rotation.set(b.rx, b.ry, 0);
        dmy.scale.setScalar(1.1 * Math.min(1, (b.life / b.max) * 3));
        brickM.setColorAt(i, cc.set(b.c));
      } else dmy.scale.setScalar(0);
      dmy.updateMatrix();
      brickM.setMatrixAt(i, dmy.matrix);
    }
    brickM.instanceMatrix.needsUpdate = true;
    brickM.instanceColor.needsUpdate = true;
    // ── camera: behind-above, lags the turn, pulls out with speed and load ──
    const spd = Math.abs(Tk.v);
    cam.userT -= dt;
    if (!dumping && !down && spd > 1.5 && cam.userT <= 0) {
      const want = disp.yaw + Math.PI;
      const dd = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
      cam.yaw += dd * (1 - Math.exp(-dt * 0.9)) * Math.min(1, spd / 7);
    }
    let wantD = 31 + spd * 0.55 + Math.min(1.5, lf) * 4;
    let fx0 = disp.x + fwx * (2 + spd * 0.35),
      fz0 = disp.z + fwz * (2 + spd * 0.35);
    if (dumping) {
      const st = STATIONS[dumping.st];
      fx0 = (disp.x + st.x) / 2;
      fz0 = (disp.z + st.z) / 2;
      wantD = 34;
    }
    if (cam.focus) {
      cam.focusT -= dt;
      fx0 = cam.focus.x;
      fz0 = cam.focus.z;
      wantD = cam.focus.d || 30;
      if (cam.focusT <= 0) cam.focus = null;
    }
    cam.d += (wantD - cam.d) * (1 - Math.exp(-dt * 1.6));
    const kc = 1 - Math.exp(-dt * (cam.focus ? 2.5 : 5));
    cam.x += (fx0 - cam.x) * kc;
    cam.z += (fz0 - cam.z) * kc;
    cam.y += (disp.y - cam.y) * kc;
    cam.shake = Math.max(0, cam.shake - dt * 2.2);
    const sh = cam.shake * cam.shake;
    const pitch = 0.8;
    camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(pitch) * cam.d + (Math.random() - 0.5) * sh, cam.y + Math.sin(pitch) * cam.d + (Math.random() - 0.5) * sh, cam.z + Math.cos(cam.yaw) * Math.cos(pitch) * cam.d);
    camera.lookAt(cam.x, cam.y + 0.5, cam.z);
    sun.position.copy(SUN_DIR).multiplyScalar(90).add(v3.set(cam.x, 0, cam.z));
    sun.target.position.set(cam.x, 0, cam.z);
    rim.position.set(cam.x - Math.sin(cam.yaw) * 80 + 30, 45, cam.z - Math.cos(cam.yaw) * 80);
    rim.target.position.set(cam.x, 0, cam.z);
    // sky & light: the rain greys it all down a little
    scene.background.set('#9fdcff').lerp(cc.set('#8aa4b8'), rk * 0.7);
    scene.fog.color.copy(scene.background);
    sun.intensity = 3.3 * (1 - rk * 0.45);
    hemi.intensity = 0.42 + rk * 0.12;
    v3.set(disp.x, disp.y, disp.z).project(camera);
    postMat.uniforms.uFocus.value += (clamp(v3.y * 0.5 + 0.5, 0.25, 0.65) - postMat.uniforms.uFocus.value) * Math.min(1, dt * 5);
  }

  // ── events → effects ───────────────────────────────
  function fx(e, s) {
    const Tk = s.truck;
    switch (e.k) {
      case 'bits': {
        for (const [ci, n] of e.hit) {
          const c = CELLS[ci];
          const left = s.cells[ci];
          trimCell(c, left);
          // the mowed stripe: emptied (or nearly) cells turn clean
          stampSweptCell(c, left);
          for (let q = 0; q < Math.min(n, 3); q++) {
            const f = flies[fi];
            fi = (fi + 1) % FN;
            const a = Math.random() * TAU;
            Object.assign(f, { x0: c.x + Math.cos(a) * 0.8, y0: groundY(c.x, c.z) + 0.1 + (c.heap ? left * 0.04 : 0), z0: c.z + Math.sin(a) * 0.8, t: -q * 0.04, dur: 0.3 + Math.random() * 0.15, a, r: 0.6 + Math.random() * 0.6 });
            flyM.setColorAt(Array.prototype.indexOf.call(flies, f), cc.set(BIT_COL[Math.floor(Math.random() * BIT_COL.length)]));
          }
          if (c.heap && left === 0) burst(c.x, groundY(c.x, c.z) + 0.4, c.z, ['#ffffff', '#ffe27a'], 6, 3, 0.18, 8, 3);
        }
        suckGlow = 1;
        break;
      }
      case 'suck': {
        const K = KIND[e.kind];
        const e2 = itemMat.get(e.id);
        const c = e2 ? '#' + e2.c.getHexString() : JUNK_COL[e.kind][0];
        ghosts.push({ mode: 'suck', k: e.kind, c, x0: e.x, y0: Math.max(0, groundY(e.x, e.z)) + 0.1, z0: e.z, t: 0, dur: K.w >= 8 ? 0.5 : 0.22, s: 1, rx: 0, ry: Math.random() * 6 });
        itemMat.delete(e.id);
        if (e.gen) stamp(e.x, e.z, 4.6);
        else if (cleanAt(e.x, e.z) < 0.5) stamp(e.x, e.z, 2.5);
        suckGlow = 1;
        disp.squash = Math.min(1, disp.squash + (K.w >= 8 ? 1 : 0.35));
        burst(e.x, 0.4, e.z, ['#ffffff', '#e8f8ff'], K.w >= 8 ? 14 : 3, 2.5, 0.15, 6, 2);
        if (K.w >= 8) cam.shake = Math.max(cam.shake, 0.5);
        break;
      }
      case 'tip': {
        s._tipSide = e.side;
        cam.shake = 1.6;
        const y = disp.y + 1.8;
        e.load.forEach((k, i) => {
          const id = e.ids[i];
          const it = id != null ? s.items.find((o) => o.id === id) : null;
          const a = Math.random() * TAU;
          const x1 = it ? it.x : Tk.x + Math.cos(a) * 8,
            z1 = it ? it.z : Tk.z + Math.sin(a) * 8;
          const dur = 0.45 + Math.random() * 0.35;
          if (it) hiddenIds.set(it.id, (dur + i * 0.008) * 1000);
          ghosts.push({ mode: 'spill', k, c: paletteFor(k), x0: Tk.x, y0: y, z0: Tk.z, x1, y1: Math.max(0, groundY(x1, z1)) + 0.05, z1, t: -i * 0.008, dur, arc: 2 + Math.random() * 3, s: 1, rx: Math.random() * 6, ry: Math.random() * 6 });
        });
        burst(Tk.x, 0.6, Tk.z, ['#b8a890', '#ffffff', '#9a8a74'], 30, 7, 0.35, 10, 3);
        break;
      }
      case 'upright':
        burst(Tk.x, 0.4, Tk.z, ['#ffffff', '#ffe27a'], 14, 4, 0.2, 8, 3);
        disp.squash = 1;
        break;
      case 'dump': {
        const st = STATIONS[e.st];
        const S = stations[e.st];
        const iy = groundY(st.x, st.z) + 4.2;
        const ix = st.x + Math.sin(st.face) * 2.1,
          iz = st.z + Math.cos(st.face) * 2.1;
        e.load.slice(-80).forEach((k, i) => {
          ghosts.push({ mode: 'pour', k, c: paletteFor(k), x0: st.px - Math.sin(st.face) * 1.5 + (Math.random() - 0.5) * 1.4, y0: groundY(st.px, st.pz) + 2.4, z0: st.pz - Math.cos(st.face) * 1.5 + (Math.random() - 0.5) * 1.4, x1: ix + (Math.random() - 0.5), y1: iy, z1: iz + (Math.random() - 0.5), t: -0.35 - i * 0.03, dur: 0.55, arc: 2.5, s: Math.min(1, 0.9 / (KIND[k].r * 1.6 + 0.3)), rx: Math.random() * 6, ry: Math.random() * 6 });
        });
        S.shake = e.load.length * 0.03 + 2.2;
        cam.shake = Math.max(cam.shake, 0.4);
        break;
      }
      case 'pay': {
        const st = STATIONS[e.st];
        const S = stations[e.st];
        const cosF = Math.cos(st.face),
          sinF = Math.sin(st.face);
        // the right-hand chutes spit bricks
        const n = clamp(Math.round(e.got / 4), 10, 120);
        for (let c = 0; c < 3; c++) {
          const lx = 4.3,
            lz = -1.6 + c * 1.25;
          const x = st.x + lx * cosF + lz * sinF,
            z = st.z - lx * sinF + lz * cosF;
          brickFountain(x, groundY(st.x, st.z) + 1.3, z, Math.round(n / 3), cosF, -sinF);
        }
        burst(st.x, groundY(st.x, st.z) + 5, st.z, ['#ffd23f', '#ffffff', '#ff8ab8', '#7ad06a'], e.big ? 70 : 30, 10, 0.3, 9, 8);
        cam.shake = Math.max(cam.shake, e.big ? 1.3 : 0.6);
        S.shake = Math.max(S.shake, 0.6);
        break;
      }
      case 'zoneClear': {
        wipes.push({ zi: e.i, x: e.x, z: e.z, r: 0 });
        spawnPets(e.i, false);
        cam.focus = { x: ZONES[e.i].x * 0.5 + e.x * 0.5, z: ZONES[e.i].z * 0.5 + e.z * 0.5, d: 52 };
        cam.focusT = 3.2;
        burst(e.x, 2, e.z, ['#ffd23f', '#7ad06a', '#ffffff', '#ff8ab8'], 60, 12, 0.32, 8, 9);
        if (e.plot) {
          const B = builds.find((b) => b.p.id === e.plot);
          if (B) B.cut = -0.6;
        }
        setTimeout(() => syncTourists(s), 3000);
        break;
      }
      case 'build': {
        const B = builds.find((b) => b.p.id === e.id);
        if (B) {
          B.cut = 0;
          cam.focus = { x: B.p.x, z: B.p.z, d: 26 };
          cam.focusT = 2.8;
          cam.userT = 3;
        }
        setTimeout(() => syncTourists(s), 2400);
        break;
      }
      case 'bridge': {
        const G = gates.find((o) => o.g.id === e.id);
        cam.focus = { x: G.g.mx, z: G.g.mz, d: 40 };
        cam.focusT = 2.6;
        burst(G.g.mx, 1, G.g.mz, ['#ffffff', '#bfe9ff', '#ffd23f'], 50, 9, 0.3, 9, 6);
        break;
      }
      case 'gate': {
        const G = gates.find((o) => o.g.id === e.id);
        // the wall comes apart and streams into the nozzle
        for (let i = 0; i < 40; i++) {
          const k = ['tyre', 'crate', 'barrel', 'bottle', 'can', 'bag', 'sofa', 'fridge'][i % 8];
          const a = (i / 40 - 0.5) * 2;
          ghosts.push({ mode: 'suck', k, c: paletteFor(k), x0: G.g.mx - G.g.uz * a * 8, y0: 0.5 + Math.random() * 2, z0: G.g.mz + G.g.ux * a * 8, t: -i * 0.03, dur: 0.5, s: 1, rx: Math.random() * 6, ry: Math.random() * 6 });
        }
        burst(G.g.mx, 1.5, G.g.mz, ['#c8b8a0', '#ffffff', '#ffd23f'], 50, 9, 0.35, 9, 5);
        cam.shake = 1.2;
        suckGlow = 1;
        break;
      }
      case 'gullSteal': {
        e.kinds.forEach((k, i) => {
          const id = e.ids[i];
          const it = id != null ? s.items.find((o) => o.id === id) : null;
          if (!it) return;
          hiddenIds.set(it.id, 1300 + i * 40);
          ghosts.push({ mode: 'spill', k, c: paletteFor(k), x0: Tk.x, y0: disp.y + 3.5, z0: Tk.z, x1: it.x, y1: Math.max(0, groundY(it.x, it.z)), z1: it.z, t: -i * 0.04, dur: 1.2, arc: 9, s: 1, rx: 0, ry: 0 });
        });
        burst(Tk.x, disp.y + 3, Tk.z, ['#ffffff', '#c8d0d8'], 12, 4, 0.2, 4, 3);
        break;
      }
      case 'tide':
        break;
      case 'honk':
        for (const c of critters) if (Math.hypot(c.x - Tk.x, c.z - Tk.z) < 25) c.jump = 0.5;
        for (const p of tourists) if (Math.hypot(p.x - Tk.x, p.z - Tk.z) < 25) p.wave = 1.5;
        disp.squash = 0.6;
        break;
      case 'upgrade':
        burst(Tk.x, 2, Tk.z, ['#ffd23f', '#ffffff', '#7ad06a'], 30, 6, 0.25, 8, 5);
        disp.squash = 1;
        break;
      case 'paint':
        buildTruck(s.paint);
        burst(Tk.x, 2, Tk.z, ['#ffd23f', '#ffffff', '#ff8ab8'], 30, 6, 0.25, 8, 5);
        break;
    }
  }
  function render() {
    if (!post) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }
  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    renderer.setPixelRatio(dpr * qual);
    renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio();
    rt.setSize(Math.round(w * pr), Math.round(h * pr));
    postMat.uniforms.uRes.value.set(w * pr, h * pr);
    postMat.uniforms.uMax.value = 2.4 * pr;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.75 ? 44 : 36;
    camera.updateProjectionMatrix();
    if (opt.keep) render();
  }
  addEventListener('resize', resize);
  resize();
  function setQuality(q) {
    qual = q;
    renderer.shadowMap.enabled = q > 0.7;
    post = q > 0.65;
    resize();
  }
  function project(x, y, z) {
    v3.set(x, y, z).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v3.y * 0.5 + 0.5) * canvas.clientHeight, behind: v3.z > 1 };
  }
  return {
    renderer,
    camera,
    update,
    render,
    fx,
    setQuality,
    resize,
    project,
    snap,
    burst,
    setGoal(g) {
      goal = g;
    },
    focus(x, z, d, sec) {
      cam.focus = { x, z, d };
      cam.focusT = sec;
    },
    setYaw(y) {
      cam.yaw = y;
      cam.userT = 999;
    },
    orbit(dx) {
      cam.yaw -= dx * 0.006;
      cam.userT = 2.5;
    },
    get yaw() {
      return cam.yaw;
    },
    get truckPos() {
      return disp;
    },
    dbg: { palms, builds },
    stats() {
      return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    },
  };
}
