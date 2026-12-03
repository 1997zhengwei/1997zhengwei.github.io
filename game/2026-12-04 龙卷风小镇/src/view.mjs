import * as T from 'three';
import { TYPES, ISLAND, BEACH, CAPE, HEDGE_R, WALL_R, FENCE_R, LAND, roads, funnelH, eatable } from './rules.mjs';
import { geometry, TINTS, toyMaterial } from './models.mjs';

// ── shaders ─────────────────────────────────────────────────
const FUNNEL_V = `
uniform float uTime;
uniform float uSpin;
varying vec2 vUv;
varying float vH;
void main() {
  vec3 p = position;
  float h = p.y + 0.5;
  float prof = mix(0.3, 1.0, pow(h, 1.45));
  float wob = 1.0 + 0.08 * sin(h * 13.0 - uTime * 7.0 * uSpin) + 0.04 * sin(h * 31.0 + uTime * 11.0);
  vec2 xz = p.xz * prof * wob;
  xz.x += (sin(uTime * 1.1 + h * 2.6) * 0.2 + sin(uTime * 2.7 + h * 6.0) * 0.05) * h;
  xz.y += cos(uTime * 0.9 + h * 2.1) * 0.14 * h;
  vUv = uv;
  vH = h;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xz.x, h, xz.y, 1.0);
}`;
const FUNNEL_F = `
uniform float uTime;
uniform float uSpin;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uDust;
uniform float uAlpha;
varying vec2 vUv;
varying float vH;
void main() {
  float a = vUv.x * 6.2831853;
  float b1 = sin(a * 3.0 + vH * 10.0 - uTime * 10.0 * uSpin) * 0.5 + 0.5;
  float b2 = sin(a * 8.0 - vH * 17.0 - uTime * 15.0 * uSpin) * 0.5 + 0.5;
  float b3 = sin(a * 13.0 + vH * 29.0 - uTime * 21.0 * uSpin) * 0.5 + 0.5;
  float m = smoothstep(0.3, 0.95, b1) * 0.65 + b2 * 0.25 + b3 * 0.1;
  float edge = smoothstep(0.0, 0.08, vH) * (1.0 - smoothstep(0.86, 1.0, vH));
  vec3 col = mix(uA, uB, m);
  col = mix(uDust, col, smoothstep(0.02, 0.4, vH));
  gl_FragColor = vec4(col, (0.2 + 0.62 * m) * edge * uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const WATER_V = `
varying vec3 vW;
varying float vDepth;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const WATER_F = `
uniform float uTime;
uniform vec2 uCape;
uniform float uIsland;
uniform float uCapeR;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vW;
varying float vDepth;
void main() {
  vec2 p = vW.xz;
  float ds = min(length(p) - uIsland, length(p - uCape) - uCapeR);
  vec3 shallow = vec3(0.42, 0.88, 0.90);
  vec3 deep = vec3(0.10, 0.56, 0.84);
  vec3 col = mix(shallow, deep, smoothstep(2.0, 34.0, ds));
  float ang = atan(p.y, p.x);
  float wave = sin(ds * 1.4 - uTime * 1.6 + sin(ang * 11.0 + uTime * 0.3) * 0.8);
  float foam = smoothstep(0.82, 1.0, wave) * (1.0 - smoothstep(1.0, 12.0, ds));
  foam += 1.0 - smoothstep(0.0, 1.8, ds + 0.4 * sin(ang * 23.0 + uTime));
  float sparkle = smoothstep(0.985, 1.0, sin(p.x * 0.9 + uTime * 0.7) * sin(p.y * 0.8 - uTime * 0.5));
  col = mix(col, vec3(0.97, 0.99, 1.0), clamp(foam, 0.0, 1.0) * 0.85 + sparkle * 0.5);
  float f = smoothstep(uFogNear, uFogFar, vDepth);
  gl_FragColor = vec4(mix(col, uFog, f), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SKY_V = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_F = `
uniform vec3 uTop;
uniform vec3 uHorizon;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  gl_FragColor = vec4(mix(uHorizon, uTop, pow(h, 0.6)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ── canvas textures ─────────────────────────────────────────
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
function speckle(g, n, size, colors, w = 3, h = 3) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(Math.random() * size, Math.random() * size, w * (0.5 + Math.random()), h * (0.5 + Math.random()));
  }
}
const grassTex = (base, repeat) =>
  canvasTex(
    256,
    (g, s) => {
      g.fillStyle = base;
      g.fillRect(0, 0, s, s);
      speckle(g, 900, s, ['#7fb85f', '#9ccf74', '#86c063', '#a8d77d', '#76ad58'], 2, 6);
      speckle(g, 30, s, ['#f2e7b0', '#ffffff', '#f6b6c8'], 3, 3);
    },
    repeat,
  );
const lawnTex = canvasTex(
  256,
  (g, s) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#a7d97c' : '#9cd173';
      g.fillRect(0, (i * s) / 8, s, s / 8);
    }
    speckle(g, 500, s, ['#b5e08a', '#8fc768'], 2, 5);
  },
  6,
);
const sandTex = canvasTex(
  256,
  (g, s) => {
    g.fillStyle = '#f0dca8';
    g.fillRect(0, 0, s, s);
    speckle(g, 1400, s, ['#e6cf96', '#f7e7bd', '#dcc28a', '#fff5d8'], 2, 2);
  },
  30,
);
const rockTex = canvasTex(
  128,
  (g, s) => {
    g.fillStyle = '#a7a296';
    g.fillRect(0, 0, s, s);
    speckle(g, 300, s, ['#99948a', '#b7b2a6', '#8d897f'], 5, 5);
  },
  6,
);
const cobbleTex = canvasTex(
  256,
  (g, s) => {
    g.fillStyle = '#cfc4ae';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.fillStyle = ['#ddd3be', '#d4c9b3', '#e3dac7'][(x * 3 + y) % 3];
        g.fillRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28);
      }
  },
  4,
);
// Road strip: u runs along the road, v across it.
const roadTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#d7cdb6';
  g.fillRect(0, 0, 256, 64);
  speckle(g, 400, 256, ['#cfc4ab', '#ddd4bf'], 2, 2);
  g.fillStyle = '#bfb39a';
  g.fillRect(0, 0, 256, 5);
  g.fillRect(0, 59, 256, 5);
  g.fillStyle = '#fbf6ea';
  for (let x = 0; x < 256; x += 64) g.fillRect(x + 8, 30, 36, 4);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
})();
function ringStrip(R, w, seg = 160) {
  const pos = [],
    uv = [],
    idx = [],
    len = Math.PI * 2 * R;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2,
      ca = Math.cos(a),
      sa = Math.sin(a);
    pos.push(ca * (R - w / 2), 0, sa * (R - w / 2), ca * (R + w / 2), 0, sa * (R + w / 2));
    uv.push(((i / seg) * len) / 12, 0, ((i / seg) * len) / 12, 1);
    if (i < seg) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function dot(size = 64) {
  return canvasTex(size, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
}

// ── small pictures of each thing for the HUD ─────────────────
export function makeThumbs() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.09;
  const scene = new T.Scene();
  const sun = new T.DirectionalLight('#fff0c2', 3.2);
  sun.position.set(-3, 5, 4);
  const rimL = new T.DirectionalLight('#d6f5ff', 0.6);
  rimL.position.set(4, 2, -3);
  scene.add(sun, rimL, new T.HemisphereLight('#78d0ff', '#ebd09c', 1.1));
  const cam = new T.PerspectiveCamera(28, 1, 0.01, 500);
  const mat = toyMaterial();
  const out = {};
  const col = new T.Color();
  for (const t of TYPES) {
    const g = geometry(t.id);
    const mesh = new T.InstancedMesh(g, mat, 1);
    mesh.setMatrixAt(0, new T.Matrix4());
    if (TINTS[t.id]) mesh.setColorAt(0, col.set(TINTS[t.id][0]));
    scene.add(mesh);
    const b = g.boundingSphere;
    const d = (b.radius / Math.sin(T.MathUtils.degToRad(14))) * 1.02;
    cam.position.set(b.center.x + d * 0.62, b.center.y + d * 0.5, b.center.z + d * 0.6);
    cam.lookAt(b.center);
    r.render(scene, cam);
    out[t.id] = canvas.toDataURL('image/png');
    scene.remove(mesh);
    g.dispose();
  }
  r.dispose();
  r.forceContextLoss?.();
  return out;
}

// Loopit look standard (skills/standards/references/look.md, v9): NeutralToneMapping at
// 1.09, a procedural clear-sky / warm-ground IBL, a 3/4 warm key + sky fill + cool rim,
// and contact-crisp shadows that soften with distance. The shadow filter below is a
// port of the starter kit's lookGrade.ts.
const SOFT_TAG = '/* TT_DISTANCE_SOFT_SHADOW */';
function installDistanceSoftShadows() {
  const chunk = T.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes(SOFT_TAG)) return;
  const start = chunk.indexOf('float getShadow(');
  const end = chunk.indexOf('vec2 cubeToUV(');
  if (start === -1 || end === -1 || end <= start) return;
  const body = `${SOFT_TAG}
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    float shadow = 1.0;
    shadowCoord.xyz /= shadowCoord.w;
    shadowCoord.z += shadowBias;
    bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
    bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
    if ( frustumTest ) {
    #if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      float rScale = max( 0.75, shadowRadius );
      float searchR = rScale * 4.4;
      float blockerSum = 0.0;
      float blockerCount = 0.0;
      float d0 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy ) );
      if ( d0 < shadowCoord.z ) { blockerSum += d0; blockerCount += 1.0; }
      for ( int i = 0; i < 8; i++ ) {
        float a = float( i ) * 0.78539816;
        float ring = ( i < 4 ) ? 0.48 : 1.0;
        vec2 off = vec2( cos( a ), sin( a ) ) * ( ring * searchR ) * texelSize;
        float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + off ) );
        if ( d < shadowCoord.z ) { blockerSum += d; blockerCount += 1.0; }
      }
      if ( blockerCount < 0.5 ) return 1.0;
      float avgBlocker = blockerSum / blockerCount;
      float casterDist = max( 0.0, shadowCoord.z - avgBlocker );
      float penumbra = clamp( ( casterDist - 0.0005 ) / 0.017, 0.0, 1.0 );
      float filterR = mix( 0.85, 4.6, penumbra ) * rScale;
      float lit = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 1.4;
      float wSum = 1.4;
      for ( int i = 0; i < 6; i++ ) {
        float a = float( i ) * 1.0471976 + 0.25;
        vec2 off = vec2( cos( a ), sin( a ) ) * ( filterR * 0.48 ) * texelSize;
        lit += texture2DCompare( shadowMap, shadowCoord.xy + off, shadowCoord.z );
        wSum += 1.0;
      }
      for ( int i = 0; i < 10; i++ ) {
        float a = float( i ) * 0.62831853;
        vec2 off = vec2( cos( a ), sin( a ) ) * filterR * texelSize;
        lit += texture2DCompare( shadowMap, shadowCoord.xy + off, shadowCoord.z ) * 0.65;
        wSum += 0.65;
      }
      shadow = lit / wSum;
      float distFade = 1.0 - smoothstep( 0.10, 1.0, penumbra ) * 0.30;
      return mix( 1.0, shadow, shadowIntensity * distFade );
    #else
      shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
    #endif
    }
    return mix( 1.0, shadow, shadowIntensity );
  }
  `;
  T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + body + chunk.slice(end);
}
// Direction the key light comes from (same as the starter kit's sample scene).
const SUN_DIR = new T.Vector3(-50, 44, 18).normalize();
const RIM_DIR = new T.Vector3(46, 22, -22).normalize();

export function createView(canvas, s0) {
  installDistanceSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene();
  // A clean blue horizon (never grey-white) and a deep clear zenith.
  const HORIZON = new T.Color('#9be2ff');
  scene.fog = new T.Fog(HORIZON, 60, 240);
  const camera = new T.PerspectiveCamera(50, 1, 0.3, 1200);

  const skyMat = new T.ShaderMaterial({
    vertexShader: SKY_V,
    fragmentShader: SKY_F,
    uniforms: { uTop: { value: new T.Color('#1888f0') }, uHorizon: { value: HORIZON } },
    side: T.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new T.Mesh(new T.SphereGeometry(900, 24, 12), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  {
    // Procedural IBL: clear sky above, warm sand bounce below, a soft sun spot.
    const env = new T.Scene();
    const dome = new T.ShaderMaterial({
      side: T.BackSide,
      toneMapped: false,
      uniforms: {
        uTop: { value: new T.Color('#1c8ef0') },
        uHorizon: { value: new T.Color('#b2e8ff') },
        uGround: { value: new T.Color('#ecd2a0') },
        uSun: { value: new T.Color('#fff4cf') },
        uSunDir: { value: SUN_DIR.clone() },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround; uniform vec3 uSun; uniform vec3 uSunDir; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir);
          vec3 col = d.y >= 0.0 ? mix(uHorizon, uTop, pow(clamp(d.y,0.0,1.0),0.65)) : mix(uHorizon, uGround, pow(clamp(-d.y,0.0,1.0),0.55));
          float sd = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSun * (pow(sd, 34.0) * 1.55 + pow(sd, 5.0) * 0.16);
          gl_FragColor = vec4(col, 1.0); }`,
    });
    env.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), dome));
    const rimBall = new T.Mesh(new T.SphereGeometry(1.8, 12, 8), new T.MeshBasicMaterial({ color: '#daf5ff', toneMapped: false }));
    rimBall.position.set(-SUN_DIR.x * 7.5, 4.2, -SUN_DIR.z * 7.5);
    env.add(rimBall);
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.36;
    pm.dispose();
  }
  // Three-point cartoon light: 3/4 warm key, sky/warm-ground fill, light cool rim.
  const sun = new T.DirectionalLight('#fff0c2', 3.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 1.0;
  sun.shadow.intensity = 0.92;
  const rim = new T.DirectionalLight('#d6f5ff', 0.45);
  scene.add(sun, sun.target, rim, rim.target, new T.HemisphereLight('#78d0ff', '#ebd09c', 0.68));

  // ── ground ────────────────────────────────────────────────
  const flat = (geo, mat, y) => {
    const m = new T.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const std = (opts) => new T.MeshStandardMaterial({ roughness: 1, ...opts });
  const waterMat = new T.ShaderMaterial({
    vertexShader: WATER_V,
    fragmentShader: WATER_F,
    uniforms: {
      uTime: { value: 0 },
      uCape: { value: new T.Vector2(CAPE.x, CAPE.z) },
      uIsland: { value: ISLAND + 2 },
      uCapeR: { value: CAPE.r + 2 },
      uFog: { value: HORIZON },
      uFogNear: { value: 100 },
      uFogFar: { value: 400 },
    },
  });
  flat(new T.CircleGeometry(30000, 96), waterMat, -0.32);
  // island cake: grass top, sand rim, and a sloping skirt into the sea
  const skirt = (R0, x, z, mat) => {
    const pts = [new T.Vector2(R0 + 9, -2.2), new T.Vector2(R0 + 6, -0.9), new T.Vector2(R0 + 2.5, -0.1), new T.Vector2(R0, 0)];
    const m = new T.Mesh(new T.LatheGeometry(pts, 96), mat);
    m.position.set(x, 0, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  // Big surfaces are clean flat colours; colour tells the areas apart. Layers sit
  // at least 0.02 apart so nothing flickers.
  const paint = (color, rough = 0.62) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04 });
  const sandMat = paint('#f4d99a');
  sandMat.side = T.DoubleSide;
  skirt(ISLAND, 0, 0, sandMat);
  const rockMat = paint('#b9b6ad', 0.58);
  rockMat.side = T.DoubleSide;
  skirt(CAPE.r, CAPE.x, CAPE.z, rockMat);
  flat(new T.CircleGeometry(ISLAND, 128), sandMat, 0);
  flat(new T.CircleGeometry(CAPE.r, 32), rockMat, 0.02).position.set(CAPE.x, 0.02, CAPE.z);
  flat(new T.CircleGeometry(BEACH, 128), paint('#72d061'), 0.04);
  flat(new T.RingGeometry(WALL_R + 1.5, FENCE_R - 1.5, 128), paint('#7cd468'), 0.06);
  flat(new T.CircleGeometry(HEDGE_R, 64), paint('#8bdf70'), 0.08);
  flat(new T.RingGeometry(3.2, 4.3, 48), paint('#f2e3bd'), 0.1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    flat(new T.CircleGeometry(1.4, 14), paint('#b07a52'), 0.1).position.set(Math.cos(a) * 8, 0.1, Math.sin(a) * 8);
  }
  flat(new T.CircleGeometry(11, 32), paint('#e7e1d4', 0.56), 0.12).position.set(44, 0.12, 18);
  // the continent ring out beyond the archipelago
  flat(new T.RingGeometry(LAND.r0 - 7, LAND.r1 + 7, 256, 1), sandMat, 0);
  flat(new T.RingGeometry(LAND.r0, LAND.r1, 256, 1), paint('#72d061'), 0.04);
  const roadMat = paint('#ebe4d6', 0.56);
  {
    const m = new T.Mesh(ringStrip((LAND.r0 + LAND.r1) / 2, 14, 256), roadMat);
    m.position.y = 0.14;
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const R of roads.rings) {
    const m = new T.Mesh(ringStrip(R, 6), roadMat);
    m.position.y = 0.16;
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const a of roads.spokes) {
    const len = BEACH - 2 - HEDGE_R;
    const m = new T.Mesh(new T.PlaneGeometry(len, 6), roadMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -a;
    const mid = HEDGE_R + len / 2;
    m.position.set(Math.cos(a) * mid, 0.14, Math.sin(a) * mid);
    m.receiveShadow = true;
    scene.add(m);
  }
  // clouds and far islands
  const puffGeo = new T.DodecahedronGeometry(1, 1);
  const clouds = new T.InstancedMesh(puffGeo, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), 70);
  {
    const d = new T.Object3D();
    let k = 0;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3,
        R = 1700 + Math.random() * 900,
        y = 160 + Math.random() * 220,
        sz = 50 + Math.random() * 60;
      for (let j = 0; j < 5; j++, k++) {
        d.position.set(Math.cos(a) * R + (j - 2) * sz * 0.9, y + Math.sin(j * 1.7) * sz * 0.3, Math.sin(a) * R + Math.cos(j) * sz * 0.4);
        d.scale.set(sz * (1 - Math.abs(j - 2) * 0.18), sz * 0.7 * (1 - Math.abs(j - 2) * 0.15), sz * 0.8);
        d.updateMatrix();
        clouds.setMatrixAt(k, d.matrix);
      }
    }
    clouds.count = k;
    scene.add(clouds);
  }

  // ── objects ───────────────────────────────────────────────
  const mat = toyMaterial();
  const pools = {};
  const dummy = new T.Object3D(),
    col = new T.Color(),
    qYaw = new T.Quaternion(),
    qTilt = new T.Quaternion(),
    axis = new T.Vector3(),
    UP = new T.Vector3(0, 1, 0);
  for (const t of TYPES) {
    const list = s0.objs.filter((o) => o.type === t.id);
    if (!list.length) continue;
    const mesh = new T.InstancedMesh(geometry(t.id), mat, list.length);
    mesh.castShadow = t.s > 0.3;
    mesh.receiveShadow = t.s > 0.3;
    mesh.frustumCulled = false;
    scene.add(mesh);
    pools[t.id] = { mesh, list, s: Math.max(...list.map((o) => o.s)) };
  }
  function place(o, x, y, z, rx, ry, rz, k) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(k * (o.modelScale ?? o.k));
    dummy.updateMatrix();
    pools[o.type].mesh.setMatrixAt(o.slot, dummy.matrix);
  }
  const yawOf = (o) => (o.walker ? o.rot : -o.rot);
  function placeTilt(o, y, dx, dz, angle) {
    qYaw.setFromAxisAngle(UP, yawOf(o));
    axis.set(dz, 0, -dx).normalize();
    qTilt.setFromAxisAngle(axis, angle);
    dummy.position.set(o.x, y, o.z);
    dummy.quaternion.multiplyQuaternions(qTilt, qYaw);
    dummy.scale.setScalar(o.modelScale ?? o.k);
    dummy.updateMatrix();
    pools[o.type].mesh.setMatrixAt(o.slot, dummy.matrix);
  }
  function resetObjects(s) {
    for (const o of s.objs) {
      place(o, o.x, 0, o.z, 0, yawOf(o), 0, 1);
      const tints = TINTS[o.type];
      if (tints) pools[o.type].mesh.setColorAt(o.slot, col.set(tints[(o.id * 7 + o.slot) % tints.length]));
    }
    for (const p of Object.values(pools)) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  // ── the twister ───────────────────────────────────────────
  const funnelGeo = new T.CylinderGeometry(1, 1, 1, 56, 30, true);
  const mkFunnel = (a, b, alpha, spin) =>
    new T.Mesh(
      funnelGeo,
      new T.ShaderMaterial({
        vertexShader: FUNNEL_V,
        fragmentShader: FUNNEL_F,
        uniforms: {
          uTime: { value: 0 },
          uSpin: { value: spin },
          uA: { value: new T.Color(a) },
          uB: { value: new T.Color(b) },
          uDust: { value: new T.Color('#b89f7a') },
          uAlpha: { value: alpha },
        },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
  const outer = mkFunnel('#7f8f9c', '#f6f8f8', 0.78, 1);
  const inner = mkFunnel('#4f5d69', '#bcc8d0', 0.66, -1.3);
  outer.renderOrder = 3;
  inner.renderOrder = 2;
  const twister = new T.Group();
  twister.add(inner, outer);
  // storm cap: a ring of grey puffs spinning on top
  const CAP = 18;
  // Kept thin and see-through: the camera looks down past it at the ground.
  const cap = new T.InstancedMesh(
    puffGeo,
    new T.MeshStandardMaterial({ color: '#a9b5be', roughness: 1, flatShading: true, transparent: true, opacity: 0.42, depthWrite: false }),
    CAP,
  );
  cap.renderOrder = 4;
  cap.frustumCulled = false;
  cap.visible = false; // tried a storm cap on top; from the high camera it hid the ground
  twister.add(cap);
  scene.add(twister);
  // reach ring and a soft shadow on the ground
  const ring = new T.Mesh(
    new T.RingGeometry(0.9, 1, 64),
    new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  const shadowDisc = new T.Mesh(
    new T.CircleGeometry(1, 40),
    new T.MeshBasicMaterial({ color: '#2d3b2a', transparent: true, opacity: 0.22, depthWrite: false }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  scene.add(shadowDisc);
  // dust at the foot and grit spiralling up the funnel
  const DUST = 320;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = Array.from({ length: DUST }, () => [Math.random(), Math.random(), Math.random()]);
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.BufferAttribute(dustPos, 3));
  const dustMat = new T.PointsMaterial({ map: dot(), color: '#d9c7a0', size: 0.4, transparent: true, opacity: 0.6, depthWrite: false });
  const dust = new T.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);
  const GRIT = 220;
  const gritPos = new Float32Array(GRIT * 3);
  const gritSeed = Array.from({ length: GRIT }, () => [Math.random(), Math.random(), Math.random()]);
  const gritGeo = new T.BufferGeometry();
  gritGeo.setAttribute('position', new T.BufferAttribute(gritPos, 3));
  const gritMat = new T.PointsMaterial({ map: dot(32), color: '#6b5a45', size: 0.2, transparent: true, opacity: 0.8, depthWrite: false });
  const grit = new T.Points(gritGeo, gritMat);
  grit.frustumCulled = false;
  scene.add(grit);
  // puffs where things get ripped up
  const PUFF = 260;
  const puffPos = new Float32Array(PUFF * 3);
  const puffs = Array.from({ length: PUFF }, () => ({ life: 0 }));
  const puffGeoP = new T.BufferGeometry();
  puffGeoP.setAttribute('position', new T.BufferAttribute(puffPos, 3));
  const puffMat = new T.PointsMaterial({ map: dot(), color: '#f4ecd8', size: 0.8, transparent: true, opacity: 0.75, depthWrite: false });
  const puffPts = new T.Points(puffGeoP, puffMat);
  puffPts.frustumCulled = false;
  scene.add(puffPts);
  let puffI = 0;
  function puff(x, z, size, n = 8, y = 0.2) {
    for (let i = 0; i < n; i++) {
      const p = puffs[puffI++ % PUFF];
      const a = Math.random() * Math.PI * 2;
      Object.assign(p, {
        life: 0.6 + Math.random() * 0.5,
        x,
        y,
        z,
        vx: Math.cos(a) * size * 2,
        vy: size * (1 + Math.random() * 2),
        vz: Math.sin(a) * size * 2,
      });
    }
    puffMat.size = Math.max(puffMat.size * 0.7, size * 1.5);
  }

  // ── camera / sizing ───────────────────────────────────────
  let rShow = s0.tw.r,
    shake = 0,
    introBlend = 1;
  const look = new T.Vector3(),
    want = new T.Vector3(),
    wantLook = new T.Vector3(),
    iPos = new T.Vector3(),
    iLook = new T.Vector3();
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hfov = T.MathUtils.degToRad(40);
    camera.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / camera.aspect)), 44, 66);
    camera.updateProjectionMatrix();
  }
  resize();
  const funnelRadius = (r, u) => r * 1.45 * (0.3 + 0.7 * Math.pow(u, 1.45));
  const ease = (u) => u * u * (3 - 2 * u);

  function update(s, dt, t, snap = false, mode = 'play') {
    const tw = s.tw;
    rShow += (tw.r - rShow) * (snap ? 1 : 1 - Math.exp(-dt * 4));
    const r = rShow,
      H = funnelH(r);
    waterMat.uniforms.uTime.value = t;
    // twister
    twister.position.set(tw.x, 0, tw.z);
    // Once the twister is huge, drop the tiny stuff from the draw (it is a pixel
    // anyway) and let only big things cast shadows; thin the funnel so the world
    // below stays readable.
    for (const p of Object.values(pools)) {
      p.mesh.visible = p.s >= r * 0.012;
      p.mesh.castShadow = p.s > 0.3 && p.s >= r * 0.07;
    }
    const thin = 1 - 0.45 * T.MathUtils.smoothstep(r, 12, 70);
    outer.material.uniforms.uAlpha.value = 0.78 * thin;
    inner.material.uniforms.uAlpha.value = 0.66 * thin;
    for (const m of [outer, inner]) {
      m.material.uniforms.uTime.value = t;
      const k = m === inner ? 0.72 : 1;
      m.scale.set(r * 1.45 * k, H * (m === inner ? 0.93 : 1), r * 1.45 * k);
      m.position.y = H / 2;
    }
    for (let i = 0; i < CAP; i++) {
      const a = (i / CAP) * Math.PI * 2 + t * 1.2,
        rad = r * (1.45 + 0.2 * Math.sin(i * 2.3)),
        k = r * (0.26 + 0.08 * Math.sin(i * 1.7 + t));
      dummy.position.set(Math.cos(a) * rad, H * 0.97 + Math.sin(i * 3.1 + t * 2) * r * 0.12, Math.sin(a) * rad);
      dummy.rotation.set(i, t * 0.5 + i, 0);
      dummy.scale.set(k * 1.4, k * 0.7, k);
      dummy.updateMatrix();
      cap.setMatrixAt(i, dummy.matrix);
    }
    cap.instanceMatrix.needsUpdate = true;
    ring.position.set(tw.x, 0.22, tw.z);
    ring.scale.setScalar(r * 0.8 + 0.05);
    shadowDisc.position.set(tw.x, 0.2, tw.z);
    shadowDisc.scale.setScalar(r * 0.75);
    for (let i = 0; i < DUST; i++) {
      const [a0, h0, r0] = dustSeed[i];
      const a = a0 * 6.283 + t * (4 + r0 * 3);
      const rad = r * (0.5 + r0 * 0.9);
      dustPos[i * 3] = tw.x + Math.cos(a) * rad;
      dustPos[i * 3 + 1] = ((h0 + t * 0.4) % 1) * r * 0.7;
      dustPos[i * 3 + 2] = tw.z + Math.sin(a) * rad;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.size = 0.25 + (r * 0.34) / (1 + r / 40);
    for (let i = 0; i < GRIT; i++) {
      const [a0, h0, r0] = gritSeed[i];
      const u = (h0 + t * (0.25 + r0 * 0.2)) % 1;
      const a = a0 * 6.283 + t * (6 + r0 * 4);
      const rad = funnelRadius(r, u) * (0.9 + r0 * 0.25);
      gritPos[i * 3] = tw.x + Math.cos(a) * rad;
      gritPos[i * 3 + 1] = u * H;
      gritPos[i * 3 + 2] = tw.z + Math.sin(a) * rad;
    }
    gritGeo.attributes.position.needsUpdate = true;
    gritMat.size = 0.12 + r * 0.12 / (1 + r / 15);
    // objects that move this frame
    const touched = new Set();
    const wind = r * 1.9 + 1.2;
    for (const o of s.objs) {
      if (o.state === 'idle') {
        const dx = tw.x - o.x,
          dz = tw.z - o.z;
        const near = mode === 'play' && Math.abs(dx) < wind && Math.abs(dz) < wind;
        const d = near ? Math.hypot(dx, dz) : 99;
        if (near && d < wind && d > 0.01 && eatable(o, tw.r)) {
          // The wind leans liftable things toward the funnel and makes them shiver.
          const f = 1 - d / wind;
          placeTilt(o, Math.abs(Math.sin(t * 30 + o.id)) * 0.04 * f * o.s, dx, dz, f * 0.45 + Math.sin(t * 25 + o.id) * 0.06 * f);
          o.tilted = true;
          touched.add(o.type);
        } else if (o.walker || o.shake || o.tilted) {
          const w = o.shake ? Math.sin(t * 38 + o.id) * 0.12 * o.shake : 0;
          const bob = o.walker ? Math.abs(Math.sin(t * (o.scared ? 16 : 8) + o.id)) * 0.08 : 0;
          place(o, o.x, bob, o.z, w, yawOf(o), w * 0.6, 1);
          o.tilted = false;
          touched.add(o.type);
        }
        continue;
      }
      if (o.state === 'fly') {
        const u = Math.min(1, o.t / 2.1);
        const y = Math.pow(u, 0.85) * H * 0.88;
        const reach = funnelRadius(r, y / H) * 0.82;
        const rad = o.r0 + (reach - o.r0) * Math.min(1, u * 4);
        const a = o.a0 + o.t * (4.5 + u * 3);
        const k = (1 - 0.4 * u) * (u > 0.82 && !o.walker ? Math.max(0, 1 - (u - 0.82) / 0.18) : 1);
        place(o, tw.x + Math.cos(a) * rad, y, tw.z + Math.sin(a) * rad, o.t * 3 + o.ph, o.t * 5, o.t * 2, k);
        touched.add(o.type);
        o.drawn = false;
      } else if (o.state === 'blast') {
        // The ring flies apart outward and up, segment by segment.
        if (o.t < 0) place(o, o.x, 0, o.z, Math.sin(t * 40 + o.id) * 0.05, yawOf(o), 0, 1);
        else {
          const u = o.t,
            R = Math.hypot(o.x, o.z) || 1,
            g = Math.max(1, (o.k || 1) * (o.col / 2)),
            out = u * 14 * g,
            y = (u * 26 - u * u * 6) * g;
          place(o, o.x + (o.x / R) * out, y, o.z + (o.z / R) * out, u * 4 + o.ph, yawOf(o) + u * 3, u * 2, Math.max(0, 1 - Math.max(0, u - 1.1) / 0.7));
        }
        touched.add(o.type);
        o.drawn = false;
      } else if (o.state === 'thrown') {
        const u = Math.min(1, o.t / 1.4);
        const x = o.fx + (o.x - o.fx) * u,
          z = o.fz + (o.z - o.fz) * u,
          y = o.fy * (1 - u) + Math.sin(u * Math.PI) * (6 + r);
        place(o, x, Math.max(0, y), z, o.t * 9, 0, o.t * 7, 1);
        touched.add(o.type);
      } else if (o.state === 'dizzy') {
        if (!o.drawn) {
          place(o, o.x, 0.25, o.z, Math.PI / 2, o.ph, 0, 1);
          touched.add(o.type);
          o.drawn = true;
        }
      } else if (o.state === 'gone' && !o.drawn) {
        place(o, 0, -50, 0, 0, 0, 0, 0);
        touched.add(o.type);
        o.drawn = true;
      }
    }
    for (const k of touched) pools[k].mesh.instanceMatrix.needsUpdate = true;
    // puffs
    for (let i = 0; i < PUFF; i++) {
      const p = puffs[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 0.94;
        p.vz *= 0.94;
        puffPos.set([p.x, p.y, p.z], i * 3);
      } else puffPos.set([0, -99, 0], i * 3);
    }
    puffGeoP.attributes.position.needsUpdate = true;
    clouds.rotation.y = t * 0.004;
    // camera: an orbit over the island on the title screen, then a swoop down
    // to the twister that keeps pulling back as it grows.
    introBlend = mode === 'intro' ? 1 : Math.max(0, introBlend - dt / 1.6);
    const D = 8 + r * 4.3;
    const back = 0.6 - 0.2 * Math.min(1, r / 18);
    wantLook.set(tw.x, r * 0.9, tw.z - r * 0.4);
    want.set(tw.x, r * 0.9 + D * 0.82, tw.z + D * back);
    if (introBlend > 0) {
      const a = t * 0.06 + 0.6;
      iPos.set(Math.sin(a) * 150, 115, Math.cos(a) * 150);
      iLook.set(0, 0, -8);
      const k = ease(introBlend);
      want.lerp(iPos, k);
      wantLook.lerp(iLook, k);
    }
    if (snap || introBlend > 0) {
      camera.position.copy(want);
      look.copy(wantLook);
    } else {
      camera.position.lerp(want, 1 - Math.exp(-dt * 6));
      look.lerp(wantLook, 1 - Math.exp(-dt * 8));
    }
    camera.lookAt(look);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * (r * 0.2 + 0.3);
      camera.position.y += (Math.random() - 0.5) * shake * (r * 0.2 + 0.3);
      shake = Math.max(0, shake - dt * 3);
    }
    const viewD = camera.position.distanceTo(look);
    // Near/far follow the zoom: the world is a few metres across at the start and
    // a few kilometres at the end.
    const near = Math.max(0.3, viewD * 0.012),
      far = Math.max(1200, viewD * 9 + 600);
    if (Math.abs(camera.far - far) > far * 0.1 || Math.abs(camera.near - near) > near * 0.2) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    sky.scale.setScalar((camera.far * 0.85) / 900);
    scene.fog.near = viewD * 1.3;
    scene.fog.far = viewD * 4 + 120;
    waterMat.uniforms.uFogNear.value = scene.fog.near;
    waterMat.uniforms.uFogFar.value = scene.fog.far;
    sky.position.copy(camera.position);
    // the shadow box covers what the camera sees
    const cx = look.x,
      cz = look.z;
    const reach = viewD * 1.6 + 40;
    sun.position.set(cx + SUN_DIR.x * reach, SUN_DIR.y * reach, cz + SUN_DIR.z * reach);
    sun.target.position.set(cx, 0, cz);
    rim.position.set(cx + RIM_DIR.x * reach, RIM_DIR.y * reach, cz + RIM_DIR.z * reach);
    rim.target.position.set(cx, 0, cz);
    const sc = sun.shadow.camera,
      ext = viewD * 0.95 + 8;
    if (Math.abs(sc.right - ext) > ext * 0.08) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: reach * 2 + 80 });
      sc.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
  }
  const pt = new T.Vector3();
  return {
    renderer,
    update,
    resize,
    puff,
    kick: (v = 1) => (shake = Math.max(shake, v)),
    // fly up over the island and back down (new day)
    swoop: () => (introBlend = 1),
    project(x, y, z) {
      pt.set(x, y, z).project(camera);
      return { x: ((pt.x + 1) / 2) * canvas.clientWidth, y: ((1 - pt.y) / 2) * canvas.clientHeight, z: pt.z };
    },
    setDpr(v) {
      dpr = v;
      resize();
    },
    get dpr() {
      return dpr;
    },
    reset(s) {
      // Every round uses the same island, so the instance slots line up by type order.
      rShow = s.tw.r;
      const n = {};
      for (const o of s.objs) {
        o.slot = n[o.type] = (n[o.type] ?? -1) + 1;
        o.drawn = false;
        o.tilted = false;
      }
      resetObjects(s);
    },
  };
}
