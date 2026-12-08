// Hermit Crab — the 3D beach. Loopit look: NeutralToneMapping 1.09, procedural sky IBL,
// warm key + sky fill + cool rim, soft contact shadows, toy materials with ink outlines.
// Everything is at real size; the camera, shadows and near plane scale with the crab.
import * as T from 'three';
import { MAP, POOL, TIDE, SCENE, CASTLE, TOWER, WALK, STALL, CAFE, PIER, TABLES, height, sc, clamp, smooth, near, inside, TAU, BAR } from './world.mjs';
import { SHELLS, SHELL, FOODS, foodR, V, tideNow, ringR, GULL, KID, nearShell, pointShell, fitOf, shellSize } from './rules.mjs';
import { SPOTS, ISLE, LIGHT, WRECK, waterAt } from './world.mjs';
import { merge, toyMaterial, outlineMaterial, CRAB, shellGeo, foodGeo, geo, gullParts, KID_PARTS, npcCrabGeo, crownParts } from './models.mjs';

const SUN_DIR = new T.Vector3(-0.55, 0.62, 0.42).normalize();
const SOFT_TAG = '/* HC_SOFT */';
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
      float blockerSum = 0.0, blockerCount = 0.0;
      for ( int i = 0; i < 8; i++ ) {
        float a = float( i ) * 0.78539816;
        vec2 off = vec2( cos( a ), sin( a ) ) * ( i < 4 ? 2.0 : 4.4 ) * texelSize;
        float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + off ) );
        if ( d < shadowCoord.z ) { blockerSum += d; blockerCount += 1.0; }
      }
      if ( blockerCount < 0.5 ) return 1.0;
      float pen = clamp( ( shadowCoord.z - blockerSum / blockerCount - 0.0005 ) / 0.017, 0.0, 1.0 );
      float r = mix( 0.85, 4.6, pen );
      float lit = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 1.4, w = 1.4;
      for ( int i = 0; i < 10; i++ ) {
        float a = float( i ) * 0.62831853;
        lit += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r * texelSize, shadowCoord.z );
        w += 1.0;
      }
      return mix( 1.0, lit / w, shadowIntensity * ( 1.0 - smoothstep( 0.1, 1.0, pen ) * 0.3 ) );
    }
    return 1.0;
  }
  `;
  T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + body + chunk.slice(end);
}

const SKY_V = 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }';
const SKY_F = `uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vDir;
  void main(){ float h = clamp(vDir.y, 0.0, 1.0); gl_FragColor = vec4(mix(uHorizon, uTop, pow(h, 0.55)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;
// sea and tide pool: colour by depth from a baked height map, foam at the edge, see-through when shallow
const WATER_V = `uniform float uTime; uniform float uLevel; uniform float uWave; varying vec3 vW; varying float vD;
  void main(){ vec4 w = modelMatrix * vec4(position,1.0);
    w.y = uLevel + uWave * (sin(w.x * 0.7 + uTime * 1.3) * 0.5 + sin(w.z * 1.1 - uTime * 1.7) * 0.5);
    vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const WATER_F = `uniform float uTime; uniform sampler2D uH; uniform vec4 uBox; uniform vec3 uFog; uniform float uNear; uniform float uFar; uniform float uLevel; uniform float uPool;
  varying vec3 vW; varying float vD;
  void main(){
    vec2 uv = (vW.xz - uBox.xy) / uBox.zw;
    float h = texture2D(uH, uv).r;
    float depth = uLevel - h;
    if (depth < -0.002) discard;
    vec3 shallow = uPool > 0.5 ? vec3(0.55, 0.93, 0.9) : vec3(0.42, 0.9, 0.88);
    vec3 deep = uPool > 0.5 ? vec3(0.18, 0.66, 0.78) : vec3(0.08, 0.52, 0.84);
    vec3 col = mix(shallow, deep, smoothstep(0.02, 1.6, depth));
    float edge = 1.0 - smoothstep(0.0, 0.012 + 0.004 * sin(vW.x * 3.0 + uTime), depth);
    float band = smoothstep(0.75, 1.0, sin(depth * 38.0 - uTime * 2.2)) * (1.0 - smoothstep(0.02, 0.12, depth)) * (1.0 - uPool);
    float sp = smoothstep(0.97, 1.0, sin(vW.x * 2.3 + uTime * 0.9) * sin(vW.z * 2.1 - uTime * 0.7));
    col = mix(col, vec3(0.98, 1.0, 1.0), clamp(edge * 0.9 + band * 0.7 + sp * 0.5, 0.0, 1.0));
    float a = mix(0.28, 0.9, smoothstep(0.0, 0.35, depth));
    a = max(a, edge * 0.9);
    col = mix(col, uFog, smoothstep(uNear, uFar, vD));
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const TBOX = { x0: -80, z0: -34, w: 170, d: 132 };

function thumbScene() {
  const scene = new T.Scene();
  const key = new T.DirectionalLight('#fff0c2', 3.2);
  key.position.set(-3, 5, 4);
  const rimL = new T.DirectionalLight('#d6f5ff', 0.9);
  rimL.position.set(4, 2, -3);
  scene.add(key, rimL, new T.HemisphereLight('#a8e4ff', '#ffe0b0', 1.3));
  return scene;
}
// album portraits of every shell, food and the crab
export function makeThumbs(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.12;
  const scene = thumbScene();
  const shared = { uTime: { value: 0.3 } };
  const mat = toyMaterial(shared),
    line = outlineMaterial(shared, 0.04);
  const cam = new T.PerspectiveCamera(26, 1, 0.01, 100);
  const out = {};
  const shot = (g, key, yaw = 0.7, dir = [0.5, 0.42, 0.8]) => {
    const grp = new T.Group();
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    const m = new T.Mesh(g, mat),
      o = new T.Mesh(g, line);
    m.position.copy(c).multiplyScalar(-1);
    o.position.copy(m.position);
    const pivot = new T.Group();
    pivot.add(m, o);
    pivot.rotation.y = yaw;
    grp.add(pivot);
    scene.add(grp);
    g.computeBoundingSphere();
    const d = (g.boundingSphere.radius / Math.sin(T.MathUtils.degToRad(13))) * 0.86;
    cam.position.set(...dir).normalize().multiplyScalar(d);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    out[key] = canvas.toDataURL('image/png');
    scene.remove(grp);
  };
  for (const sh of SHELLS) shot(shellGeo(sh.id), 'shell:' + sh.id, 0.9 + Math.PI);
  for (const f of FOODS) shot(foodGeo(f.id), 'food:' + f.id, 0.6);
  r.dispose();
  r.forceContextLoss?.();
  return out;
}

export function createView(canvas, s0) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene();
  const HORIZON = new T.Color('#a6e6ff');
  scene.fog = new T.Fog(HORIZON, 60, 260);
  const camera = new T.PerspectiveCamera(55, 1, 0.01, 600);
  const shared = { uTime: { value: 0 } };

  const sky = new T.Mesh(
    new T.SphereGeometry(500, 24, 12),
    new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { uTop: { value: new T.Color('#1a8cf0') }, uHorizon: { value: HORIZON } }, side: T.BackSide, depthWrite: false, fog: false }),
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
          uniforms: { uSun: { value: SUN_DIR.clone() } },
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `uniform vec3 uSun; varying vec3 vD; void main(){ vec3 d = normalize(vD);
            vec3 top = vec3(0.11,0.56,0.94), hor = vec3(0.72,0.92,1.0), gnd = vec3(0.96,0.86,0.66);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.96,0.81) * (pow(s, 34.0) * 1.55 + pow(s, 5.0) * 0.16);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.38;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#fff0c8', 3.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.intensity = 0.9;
  const rim = new T.DirectionalLight('#d6f5ff', 0.5);
  const hemi = new T.HemisphereLight('#86d6ff', '#f2d6a2', 0.7);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.02); // props built in metres
  const inkU = outlineMaterial(shared, 0.045); // unit-size things scaled down (crab, shells, pebbles)
  const inkF = outlineMaterial(shared, 0.07); // food (unit radius)
  const inkS = outlineMaterial(shared, 0.028); // shells: thinner so the curves stay clean
  const std = (o = {}) => new T.MeshStandardMaterial({ roughness: 0.7, metalness: 0.02, ...o });
  const addMesh = (g, mat = toy, line = ink, parent = scene) => {
    const m = new T.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (line && g.attributes.outlineNormal) m.add(new T.Mesh(g, line));
    return m;
  };
  const dmy = new T.Object3D();
  const cc = new T.Color();
  function scatter(g, list, { line = ink, cast = true, color } = {}) {
    const mesh = new T.InstancedMesh(g, toy, list.length);
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y ?? height(o.x, o.z), o.z);
      dmy.rotation.set(o.rx || 0, o.r || 0, 0);
      dmy.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(color ? color(o, i) : '#ffffff'));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (line && g.attributes.outlineNormal) {
      const o = new T.InstancedMesh(g, line, list.length);
      o.instanceMatrix = mesh.instanceMatrix;
      scene.add(o);
    }
    return mesh;
  }

  // ── sand ──────────────────────────────────────────────
  const uTide = { value: tideNow(s0) };
  {
    const step = 0.46;
    const nx = Math.round(TBOX.w / step),
      nz = Math.round(TBOX.d / step);
    const g = new T.PlaneGeometry(TBOX.w, TBOX.d, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.translate(TBOX.x0 + TBOX.w / 2, 0, TBOX.z0 + TBOX.d / 2);
    const p = g.attributes.position,
      cols = [];
    const C = { sand: new T.Color('#f6dca6'), dune: new T.Color('#e9d49a'), grass: new T.Color('#a9cf78'), bed: new T.Color('#e6c98e'), pool: new T.Color('#d9c493'), rocky: new T.Color('#e2cfa6') };
    const c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = height(x, z);
      p.setY(i, h);
      c.copy(C.sand);
      if (z < -15) c.lerp(C.dune, smooth(-15, -19, z));
      if (z < -19.5) c.lerp(C.grass, smooth(-19.5, -23, z) * 0.75);
      if (h < TIDE.mid - TIDE.amp) c.lerp(C.bed, 0.7);
      if (x < -20) c.lerp(C.rocky, smooth(-20, -26, x) * 0.6);
      const pd = Math.hypot(x - POOL.x, z - POOL.z);
      if (pd < POOL.r) c.lerp(C.pool, 1 - smooth(POOL.r * 0.6, POOL.r, pd));
      const n = Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.sin(z * 0.27 + Math.sin(x * 0.11)) * 0.035;
      c.offsetHSL(0, 0, n);
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = std({ vertexColors: true, roughness: 0.92 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTide = uTide;
      sh.uniforms.uTideMax = { value: TIDE.mid + TIDE.amp };
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader =
        'varying vec3 vWp; uniform float uTide; uniform float uTideMax;\n' +
        'float hcHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
        'float hcNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hcHash(i), hcHash(i + vec2(1.0, 0.0)), f.x), mix(hcHash(i + vec2(0.0, 1.0)), hcHash(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
        sh.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            {
              vec2 q = vWp.xz;
              float fw = length(fwidth(q));
              float n1 = hcNoise(q * 34.0), n2 = hcNoise(q * 7.0 + 3.1), n3 = hcNoise(q * 1.3 - 5.7);
              diffuseColor.rgb *= 1.0 + (n1 - 0.5) * 0.09 * (1.0 - smoothstep(0.012, 0.04, fw))
                + (n2 - 0.5) * 0.07 * (1.0 - smoothstep(0.06, 0.2, fw))
                + (n3 - 0.5) * 0.06;
              float rip = sin(q.y * 22.0 + n2 * 5.0 + sin(q.x * 2.7) * 1.4) * (1.0 - smoothstep(0.008, 0.03, fw));
              diffuseColor.rgb *= 1.0 + rip * 0.03;
              float wet = 1.0 - smoothstep(uTide + 0.004, uTide + 0.045, vWp.y);
              float damp = 1.0 - smoothstep(uTideMax - 0.02, uTideMax + 0.05, vWp.y);
              diffuseColor.rgb *= mix(1.0, 0.74, max(wet, damp * 0.3));
            }`,
          )
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, 1.0 - smoothstep(uTide + 0.004, uTide + 0.045, vWp.y));');
    };
    const ground = new T.Mesh(g, m);
    ground.receiveShadow = true;
    scene.add(ground);
  }
  // ── water ─────────────────────────────────────────────
  const waters = [];
  {
    const N = 512,
      M = Math.round((N * TBOX.d) / TBOX.w);
    const data = new Uint16Array(N * M);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) {
        const x = TBOX.x0 + ((i + 0.5) / N) * TBOX.w,
          z = TBOX.z0 + ((j + 0.5) / M) * TBOX.d;
        data[j * N + i] = T.DataUtils.toHalfFloat(height(x, z));
      }
    const tex = new T.DataTexture(data, N, M, T.RedFormat, T.HalfFloatType);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    const mk = (pool) => {
      const mat = new T.ShaderMaterial({
        vertexShader: WATER_V,
        fragmentShader: WATER_F,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: shared.uTime,
          uH: { value: tex },
          uBox: { value: new T.Vector4(TBOX.x0, TBOX.z0, TBOX.w, TBOX.d) },
          uFog: { value: HORIZON },
          uNear: { value: 60 },
          uFar: { value: 260 },
          uLevel: { value: pool ? POOL.y : tideNow(s0) },
          uWave: { value: pool ? 0.0 : 0.008 },
          uPool: { value: pool ? 1 : 0 },
        },
      });
      const g = pool ? new T.CircleGeometry(POOL.r + 0.1, 48) : new T.PlaneGeometry(900, 500, 180, 100);
      g.rotateX(-Math.PI / 2);
      if (!pool) g.translate(0, 0, 230);
      const w = new T.Mesh(g, mat);
      if (pool) w.position.set(POOL.x, 0, POOL.z);
      w.renderOrder = 2;
      scene.add(w);
      waters.push(mat);
      return mat;
    };
    mk(false);
    mk(true);
  }

  // ── rocks, pebbles, weed ─────────────────────────────
  {
    const lump = new T.IcosahedronGeometry(1, 1);
    const pos = lump.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const k = 1 + 0.12 * Math.sin(x * 5.1 + z * 3.3) + 0.08 * Math.sin(y * 7.7 + x * 2);
      pos.setXYZ(i, x * k, Math.max(-0.1, y) * k, z * k);
    }
    lump.computeVertexNormals();
    const rg = merge([[lump, [0, 0, 0], [1, 1, 1], (x, y) => (y > 0.55 ? '#d3d0c8' : y > 0.1 ? '#b8b2a8' : '#9d968c')]]);
    scatter(
      rg,
      SCENE.rocks.map((o) => ({ x: o.x, z: o.z, y: o.y, sx: o.s, sz: o.s * 1.05, sy: o.h, r: o.r })),
      { line: inkU, color: (o, i) => ['#ffffff', '#f2eee6', '#e6e2da', '#fff6ea'][i % 4] },
    );
    const pg = merge([[new T.IcosahedronGeometry(1, 0), [0, 0, 0], [1, 1, 1], '#ffffff']]);
    const PEB = ['#d9d4ca', '#c2b8a8', '#f2efe8', '#a39a8e', '#e8d7bf', '#b9c4c9', '#7d7770'];
    scatter(
      pg,
      SCENE.pebbles.map((o) => ({ x: o.x, z: o.z, y: o.y, sx: o.s, sz: o.s * 0.85, sy: o.h, r: o.r, c: o.c })),
      { line: inkU, color: (o) => PEB[Math.floor(o.c * PEB.length)] },
    );
  }
  scatter(
    merge([
      ['cone', [0, 0.5, 0], [0.18, 1, 0.18], '#3f9a3c', [0.15, 0, 0.1]],
      ['cone', [0.15, 0.4, 0.05], [0.14, 0.8, 0.14], '#6fbf4a', [0, 0, -0.35]],
      ['cone', [-0.12, 0.35, -0.08], [0.14, 0.7, 0.14], '#2f7f4a', [0.3, 0, 0.4]],
      ['cone', [0.05, 0.3, -0.16], [0.12, 0.6, 0.12], '#8a7a3a', [-0.4, 0, 0]],
    ]),
    SCENE.weeds.map((o) => ({ ...o, y: height(o.x, o.z) - 0.005 })),
    { line: inkU },
  );
  scatter(
    merge(
      Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * TAU;
        return ['ball', [Math.sin(a) * 0.55, 0.1, Math.cos(a) * 0.55], [0.22, 0.12, 0.6], '#ff8a5c', [0, a, 0]];
      }).concat([['ball', [0, 0.12, 0], [0.32, 0.16, 0.32], '#ff7a4a']]),
    ),
    SCENE.stars.map((o) => ({ ...o, y: height(o.x, o.z) })),
    { line: inkU, color: (o, i) => ['#ffffff', '#ffd0e0', '#ffe6a0'][i % 3] },
  );
  // driftwood
  for (const l of SCENE.logs) {
    const m = addMesh(
      merge([
        ['cyl', [0, 0, 0], [l.rad, l.len, l.rad], '#b39a7a', [0, 0, Math.PI / 2]],
        ['cyl', [l.len * 0.2, l.rad * 0.9, 0], [l.rad * 0.35, l.len * 0.35, l.rad * 0.35], '#a3896a', [0.6, 0, Math.PI / 2 - 0.5]],
        ['disc', [l.len / 2, 0, 0], [l.rad * 0.85, 0.01, l.rad * 0.85], '#e2d0b0', [0, 0, Math.PI / 2]],
      ]),
    );
    m.position.set(l.x, l.y + l.rad * 0.75, l.z);
    m.rotation.y = l.r;
  }

  // ── beach camp ────────────────────────────────────────
  for (const t of SCENE.towels) {
    const [a, b] = t.c;
    const m = addMesh(
      merge([
        ['zbox', [0, 0.006, 0], [0.9, 0.012, 1.8], (x, y, z) => (Math.floor((z + 0.9) / 0.2) % 2 ? a : b)],
        ['box', [-0.32, 0.03, -0.55], [0.18, 0.03, 0.3], '#3a3a44'],
        ['box', [-0.2, 0.03, -0.55], [0.18, 0.03, 0.3], '#3a3a44'],
        ['rbox', [0.25, 0.05, 0.5], [0.22, 0.09, 0.3], '#fff3c4'],
      ]),
      toy,
      ink,
    );
    m.position.set(t.x, t.y, t.z);
    m.rotation.y = t.r;
  }
  for (const u of SCENE.umbrellas) {
    const parts = [
      ['cyl', [0, 1.0, 0], [0.025, 2.0, 0.025], '#f2f2f2'],
      ['cone24', [0, 1.95, 0], [1.15, 0.42, 1.15], (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 12) % 2 ? u.c : '#ffffff')],
      ['ball', [0, 2.18, 0], [0.05, 0.05, 0.05], u.c],
    ];
    addMesh(merge(parts)).position.set(u.x, u.y, u.z);
  }
  for (const b of SCENE.balls) {
    const m = addMesh(merge([['hball', [0, 1, 0], [1, 1, 1], (x, y, z) => ['#ff4f5e', '#ffffff', '#3d9bff', '#ffd23f', '#ffffff', '#56d38a'][Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 6) % 6]]]), toy, inkU);
    m.position.set(b.x, b.y - 0.02, b.z);
    m.scale.setScalar(b.s);
  }
  // sandcastle
  {
    const SAND = '#f0cf8e',
      SAND2 = '#e6c07a';
    const P = [];
    CASTLE.tiers.forEach(([r, h], i) => {
      P.push(['cyl', [0, h / 2 - 0.1, 0], [r, h + 0.2, r], i % 2 ? SAND2 : SAND]);
      const n = Math.round(r * 14);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        if (k % 2) P.push(['box', [Math.cos(a) * r * 0.93, h + 0.012, Math.sin(a) * r * 0.93], [0.06, 0.03, 0.06], SAND2, [0, -a, 0]]);
      }
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      P.push(['cyl', [Math.cos(a) * 0.85, 0.18, Math.sin(a) * 0.85], [0.12, 0.36, 0.12], SAND]);
      P.push(['cone', [Math.cos(a) * 0.85, 0.44, Math.sin(a) * 0.85], [0.14, 0.18, 0.14], SAND2]);
    }
    P.push(['cyl', [0, 0.6, 0], [0.008, 0.4, 0.008], '#7a5232'], ['box', [0.07, 0.74, 0], [0.13, 0.08, 0.005], '#ff4f5e']);
    P.push(['box', [0, 0.05, 1.28], [0.14, 0.1, 0.06], '#7a5a32']);
    for (let i = 0; i < 6; i++) P.push(['ball', [Math.cos(i) * 1.15, 0.065, Math.sin(i * 1.7) * 1.15], [0.02, 0.014, 0.02], ['#ffd0e0', '#ffffff', '#ffe6a0'][i % 3]]);
    addMesh(merge(P)).position.set(CASTLE.x, CASTLE.y, CASTLE.z);
    addMesh(merge([['box', [0, 0.01, 0], [0.12, 0.01, 0.3], '#ff4f5e'], ['cyl', [0, 0.02, -0.28], [0.015, 0.3, 0.015], '#ffd23f', [Math.PI / 2, 0, 0]]])).position.set(CASTLE.x + 1.7, height(CASTLE.x + 1.7, CASTLE.z - 0.6), CASTLE.z - 0.6);
  }
  // lifeguard tower
  {
    const g = TOWER.y,
      top = TOWER.top;
    const P = [];
    for (const [dx, dz] of [
      [-0.6, -0.6],
      [0.6, -0.6],
      [-0.6, 0.6],
      [0.6, 0.6],
    ])
      P.push(['cyl', [dx, (top - g) / 2, dz], [0.06, top - g, 0.06], '#ffffff']);
    P.push(['box', [0, top - g - 0.05, 0], [1.5, 0.1, 1.5], '#e2453a']);
    P.push(['box', [0, top - g + 0.28, -0.7], [1.5, 0.55, 0.06], '#ffffff']);
    P.push(['box', [-0.72, top - g + 0.28, 0], [0.06, 0.55, 1.5], '#ffffff'], ['box', [0.72, top - g + 0.28, 0], [0.06, 0.55, 1.5], '#ffffff']);
    P.push(['cyl', [0.6, top - g + 0.8, -0.6], [0.03, 1.6, 0.03], '#ffffff'], ['cone4', [0, top - g + 1.6, 0], [1.25, 0.45, 1.25], '#e2453a', [0, Math.PI / 4, 0]]);
    for (const x of [-0.6, 0.6]) for (const y of [0.9, 1.1]) P.push(['cyl', [0, y, 0], [0.04, 1.2, 0.04], '#ffffff', [0, 0, Math.PI / 2]]);
    for (const rg of TOWER.rungs) P.push(['box', [0, rg.top - g - 0.025, rg.z - TOWER.z], [0.7, 0.05, 0.26], '#e2453a']);
    P.push(['box', [-0.36, 0.8, 1.55], [0.05, 0.05, 1.9], '#ffffff', [0.95, 0, 0]], ['box', [0.36, 0.8, 1.55], [0.05, 0.05, 1.9], '#ffffff', [0.95, 0, 0]]);
    P.push(['box', [0.82, top - g + 1.25, -0.6], [0.4, 0.26, 0.01], '#ffd23f']);
    addMesh(merge(P)).position.set(TOWER.x, g, TOWER.z);
  }
  // boardwalk, steps, stall, cafe, lamps
  {
    const plank = (axis, a, b) => (x, y, z) => (Math.floor((axis === 'x' ? x : z) / 0.7) % 2 ? a : b);
    const W = WALK;
    const g = addMesh(merge([['xbox', [0, 0, 0], [W.x1 - W.x0, 2, W.z1 - W.z0], plank('x', '#cf9c63', '#c08b55')]]));
    g.position.set((W.x0 + W.x1) / 2, W.top - 1, (W.z0 + W.z1) / 2);
    for (const st of W.steps) addMesh(merge([['box', [0, 0, 0], [3, 1, 0.4], '#c08b55']])).position.set(23.5, st.top - 0.5, st.z);
    // stall
    const S = [
      ['box', [0, 0.52, 0], [3, 1.05, 1.0], '#ffffff'],
      ['xbox', [0, 0.52, 0.51], [3, 0.9, 0.02], (x) => (Math.floor((x + 1.5) / 0.375) % 2 ? '#ff4f5e' : '#ffffff')],
      ['box', [0, 1.08, 0.1], [3.1, 0.06, 1.2], '#ffd23f'],
      ['cyl', [-1.45, 1.6, -0.4], [0.05, 1.1, 0.05], '#ffffff'],
      ['cyl', [1.45, 1.6, -0.4], [0.05, 1.1, 0.05], '#ffffff'],
      ['xbox', [0, 2.2, 0.1], [3.4, 0.05, 1.8], (x) => (Math.floor((x + 1.7) / 0.34) % 2 ? '#ff4f5e' : '#ffffff'), [0.2, 0, 0]],
      ['rbox', [0, 2.55, -0.4], [1.3, 0.5, 0.12], '#ffd23f'],
      ['taper', [0, 2.56, -0.3], [0.18, 0.3, 0.12], '#ff4f5e', [Math.PI, 0, 0]],
      ...[-0.08, 0, 0.08].map((x) => ['box', [x, 2.72, -0.3], [0.04, 0.22, 0.04], '#ffd04a', [0, 0, x * 2]]),
    ];
    addMesh(merge(S)).position.set(STALL.x, W.top, STALL.z - 0.8);
    for (const [x, z] of CAFE)
      addMesh(
        merge([
          ['cyl', [0, 0.72, 0], [0.42, 0.04, 0.42], '#ffffff'],
          ['cyl', [0, 0.36, 0], [0.04, 0.72, 0.04], '#9aa0ae'],
          ['cyl', [0, 0.01, 0], [0.22, 0.02, 0.22], '#9aa0ae'],
          ['cyl', [0, 1.4, 0], [0.02, 1.3, 0.02], '#9aa0ae'],
          ['cone24', [0, 2.05, 0], [0.9, 0.3, 0.9], (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 10) % 2 ? '#56d38a' : '#ffffff')],
        ]),
      ).position.set(x, W.top, z);
    for (const l of SCENE.lamps) addMesh(merge([['cyl', [0, 1.3, 0], [0.05, 2.6, 0.05], '#2f4a5a'], ['ball', [0, 2.7, 0], [0.16, 0.2, 0.16], '#fff6c8'], ['cone', [0, 2.92, 0], [0.2, 0.14, 0.2], '#2f4a5a']])).position.set(l.x, l.y, l.z);
    // pier
    const P = PIER;
    addMesh(merge([['zbox', [0, 0, 0], [P.x1 - P.x0, P.top - P.y0, P.z1 - P.z0], plank('z', '#c8955c', '#b9864f')]])).position.set((P.x0 + P.x1) / 2, (P.y0 + P.top) / 2, (P.z0 + P.z1) / 2);
    scatter(merge([['cyl', [0, 0.5, 0], [1, 1, 1], '#8a6a48']]), SCENE.posts.map((o) => ({ x: o.x, z: o.z, y: -3, sx: 0.13, sz: 0.13, sy: 3 + P.y0 })));
    const rails = [];
    for (let z = P.z0 + 1; z <= P.z1; z += 2) for (const x of [P.x0 + 0.06, P.x1 - 0.06]) rails.push({ x, z, y: P.top });
    scatter(merge([['box', [0, 0.3, 0], [0.08, 0.6, 0.08], '#ffffff']]), rails);
    for (const x of [P.x0 + 0.06, P.x1 - 0.06]) addMesh(merge([['box', [0, 0, 0], [0.06, 0.06, P.z1 - P.z0 - 1], '#ffffff']])).position.set(x, P.top + 0.6, (P.z0 + P.z1) / 2 + 0.5);
    addMesh(merge([['box', [0, 0, 0], [P.x1 - P.x0, 0.06, 0.06], '#ffffff']])).position.set((P.x0 + P.x1) / 2, P.top + 0.6, P.z1 - 0.04);
    // fishing gear at the end
    addMesh(merge([['taper', [0, 0.15, 0], [0.18, 0.3, 0.18], '#3d9bff', [Math.PI, 0, 0]], ['cyl', [0.6, 0.6, 0], [0.012, 1.8, 0.012], '#2b2b33', [0, 0, -0.6]]])).position.set(P.x1 - 0.7, P.top, P.z1 - 1);
  }
  // picnic tables
  for (const t of SCENE.tables) {
    const P = [
      ['xbox', [0, 0.735, 0], [1.7, 0.05, 0.8], (x) => (Math.floor((x + 0.85) / 0.17) % 2 ? '#c98d55' : '#b97d48')],
      ['box', [0, 0.4, 0.62], [1.7, 0.04, 0.28], '#c98d55'],
      ['box', [0, 0.4, -0.62], [1.7, 0.04, 0.28], '#c98d55'],
      ['box', [0, 0.008, 0], [1.4, 0.016, 1.2], '#ff6f91'],
    ];
    for (const lx of [-0.7, 0.7]) for (const lz of [-0.62, 0, 0.62]) P.push(['box', [lx, (lz ? 0.38 : 0.71) / 2, lz], [0.07, lz ? 0.38 : 0.71, 0.07], '#9a6a3c']);
    P.push(['rbox', [0.2, 0.8, -0.1], [0.3, 0.1, 0.22], '#ffffff'], ['cyl', [-0.55, 0.85, 0.15], [0.05, 0.2, 0.05], '#ff4f5e']);
    const m = addMesh(merge(P));
    m.position.set(t.x, t.y, t.z);
    m.rotation.y = t.r;
  }
  // beach huts, palms, grass
  for (const h of SCENE.huts) {
    addMesh(
      merge([
        ['xbox', [0, 1.1, 0], [1.9, 2.2, 1.9], (x) => (Math.floor((x + 0.95) / 0.32) % 2 ? h.c : '#ffffff')],
        ['cone4', [0, 2.65, 0], [1.6, 0.9, 1.6], '#ffffff', [0, Math.PI / 4, 0]],
        ['box', [0, 0.85, 0.96], [0.7, 1.4, 0.04], h.c],
        ['ball', [0.22, 0.85, 1.0], [0.04, 0.04, 0.04], '#ffd23f'],
        ['box', [0, 0.05, 1.2], [1.3, 0.1, 0.5], '#c98d55'],
      ]),
    ).position.set(h.x, h.y, h.z);
  }
  const palmParts = (h) => {
    const P = [];
    const lean = 0.18;
    for (let i = 0; i < 8; i++) P.push(['cyl', [Math.sin(lean) * (i / 8) * h, (i / 8) * h + h / 16, 0], [0.2 - i * 0.012, h / 8 + 0.05, 0.2 - i * 0.012], i % 2 ? '#a8774c' : '#946640', [0, 0, -lean]]);
    const tx = Math.sin(lean) * h;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      P.push(['ball', [tx + Math.cos(a) * 1.25, h - 0.25, Math.sin(a) * 1.25], [1.45, 0.1, 0.42], i % 2 ? '#4fb83f' : '#5fc94a', [0, -a, -0.35]]);
    }
    P.push(['ball', [tx, h - 0.3, 0.18], [0.2, 0.2, 0.2], '#7a5232'], ['ball', [tx + 0.22, h - 0.36, -0.12], [0.2, 0.2, 0.2], '#7a5232']);
    return P;
  };
  for (const p of SCENE.palms) {
    const m = addMesh(merge(palmParts(p.h)));
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = p.r;
  }
  scatter(
    merge([
      ['cone', [0, 0.5, 0], [0.06, 1, 0.06], '#7fbf4a', [0.2, 0, 0.1]],
      ['cone', [0.1, 0.4, 0], [0.05, 0.85, 0.05], '#9ad35a', [0, 0, -0.4]],
      ['cone', [-0.08, 0.42, 0.05], [0.05, 0.85, 0.05], '#6fae3f', [0.2, 0, 0.45]],
      ['cone', [0.02, 0.38, -0.1], [0.05, 0.8, 0.05], '#8ac84f', [-0.45, 0, 0]],
    ]),
    SCENE.grass,
    { line: false },
  );
  // ── out at sea: island palms, lighthouse rock, the wreck, coral ──
  for (const p of SCENE.isle.palms) {
    const m = addMesh(merge(palmParts(p.h)));
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = p.r;
  }
  {
    const lump = new T.IcosahedronGeometry(1, 2);
    const pos = lump.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const k = 1 + 0.08 * Math.sin(x * 4.1 + z * 3.3) + 0.06 * Math.sin(y * 6.7 + x * 2);
      pos.setXYZ(i, x * k, Math.min(1, Math.max(-0.2, y)) * k, z * k);
    }
    lump.computeVertexNormals();
    const rg = merge([[lump, [0, 0, 0], [1, 1, 1], (x, y) => (y > 0.9 ? '#cfc9bd' : y > 0.3 ? '#b3aa9c' : '#968d80')]]);
    for (const t of LIGHT.tiers) {
      const m = addMesh(rg, toy, inkU);
      m.position.set(t.x, t.y, t.z);
      m.scale.set(t.r * 1.02, t.top - t.y, t.r * 1.02);
    }
    // the lighthouse
    const L = LIGHT.tower;
    const lh = addMesh(
      merge([
        ['taper', [0, 1.3, 0], [0.34, 2.6, 0.34], (x, y) => (Math.floor(y * 1.6) % 2 ? '#ffffff' : '#e2453a')],
        ['cyl', [0, 2.7, 0], [0.38, 0.12, 0.38], '#2f4a5a'],
        ['cyl', [0, 2.98, 0], [0.26, 0.45, 0.26], '#fff6b0'],
        ['cone', [0, 3.42, 0], [0.34, 0.42, 0.34], '#e2453a'],
        ['ball', [0, 3.68, 0], [0.06, 0.06, 0.06], '#ffd23f'],
        ['box', [0, 0.45, 0.33], [0.24, 0.5, 0.04], '#6b4226'],
      ]),
    );
    lh.position.set(L.x, LIGHT.top - 0.05, L.z);
    // the dock
    const d = SCENE.isle.dock;
    addMesh(merge([['zbox', [0, 0, 0], [d.w, 0.15, d.z1 - d.z0], (x, y, z) => (Math.floor(z / 0.4) % 2 ? '#c8955c' : '#b9864f')]])).position.set(d.x, d.top - 0.075, (d.z0 + d.z1) / 2);
    const postG = merge([['cyl', [0, 0, 0], [0.1, 4, 0.1], '#8a6a48']]);
    for (const z of [d.z0 + 0.3, d.z0 + 2.5, d.z1 - 0.3]) for (const x of [-d.w / 2 + 0.1, d.w / 2 - 0.1]) addMesh(postG).position.set(d.x + x, d.top - 2, z);
    // the wreck: a broken old hull lying on the sea floor
    const W = WRECK;
    const P = [];
    for (const sx of [-1, 1]) P.push(['zbox', [(sx * W.wide) / 2, 0.6, 0], [0.3, 2.2, W.len], (x, y, z) => (Math.floor((y + 1) * 3) % 2 ? '#5a4030' : '#6b4b36')]);
    P.push(['box', [0, 0.7, W.len / 2], [W.wide, 2.4, 0.3], '#5a4030']);
    P.push(['box', [0, -0.3, 0], [W.wide, 0.3, W.len], '#4a3426']);
    P.push(['cyl', [0.6, 0.4, -1], [0.12, 4.5, 0.12], '#6b4b36', [1.35, 0.2, 0]]);
    P.push(['box', [-0.8, 1.9, 1.5], [0.1, 0.6, 1.2], '#3d6b3a', [0.3, 0, 0.2]]);
    P.push(['ball', [1.4, 1.7, -2.6], [0.3, 0.3, 0.3], '#3d6b3a']);
    P.push(['disc', [0, 2.0, W.len / 2 + 0.16], [0.35, 0.05, 0.35], '#ffd23f', [Math.PI / 2, 0, 0]]);
    const wr = addMesh(merge(P));
    wr.position.set(W.x, W.y, W.z);
    wr.rotation.y = W.r;
  }
  {
    const CORAL = ['#ff7ab8', '#ffb43b', '#b18cff', '#5fd0c0', '#ff6f61'];
    const kinds = [
      merge([
        ['cone', [0, 0.5, 0], [0.1, 1, 0.1], '#ffffff'],
        ['cone', [0.2, 0.4, 0.05], [0.08, 0.75, 0.08], '#ffffff', [0, 0, -0.5]],
        ['cone', [-0.18, 0.42, -0.05], [0.08, 0.8, 0.08], '#ffffff', [0.2, 0, 0.5]],
        ['cone', [0.02, 0.35, 0.2], [0.07, 0.65, 0.07], '#ffffff', [-0.5, 0, 0]],
      ]),
      merge([['hball', [0, 0.2, 0], [0.5, 0.45, 0.5], (x, y, z) => (Math.floor((x + z) * 9) % 2 ? '#ffffff' : '#e8e8e8')]]),
      merge([['disc', [0, 0.5, 0], [0.55, 0.03, 0.55], '#ffffff', [Math.PI / 2, 0, 0]], ['cyl', [0, 0.1, 0], [0.04, 0.3, 0.04], '#ffffff']]),
    ];
    kinds.forEach((g, k) => {
      const list = SCENE.isle.coral.filter((c) => c.k === k);
      scatter(g, list.map((c) => ({ x: c.x, z: c.z, y: c.y, s: c.s, r: c.r, c: CORAL[c.c] })), { line: inkU, color: (o) => o.c });
    });
  }
  // far-off island and a sailboat on the horizon
  addMesh(merge([['half', [0, -1, 0], [30, 7, 12], '#7cd468'], ['half', [0, -1, 0], [33, 2, 14], '#f6dca6']]), toy, null).position.set(-60, 0, 170);
  const sail = addMesh(merge([['rbox', [0, 0.4, 0], [1.2, 0.8, 4], '#ffffff'], ['cone', [0, 3.4, 0.3], [1.4, 5, 0.1], '#ffffff'], ['cyl', [0, 3, 0], [0.06, 6, 0.06], '#7a5232']]), toy, null);
  sail.position.set(30, -0.2, 120);

  // ── grit: tiny grains and shell bits on a grid that follows the crab and scales
  // with it, so the sand has detail at every size ────────────────────────────
  const GRIT = 1150;
  const gritMeshes = [
    merge([[new T.IcosahedronGeometry(1, 0), [0, 0, 0], [1, 1, 1], '#ffffff']]),
    merge([['half', [0, 0, 0], [1, 0.32, 0.8], (x) => (Math.floor((x + 1) * 3.5) % 2 ? '#ffffff' : '#f0d2c2')]]),
    merge([['cyl', [0, 0, 0], [0.12, 1, 0.12], '#b89a74', [0, 0, Math.PI / 2]], ['cyl', [0.25, 0.05, 0.12], [0.08, 0.5, 0.08], '#a88a66', [0.6, 0, Math.PI / 2]]]),
  ].map((g) => {
    const m = new T.InstancedMesh(g, toy, GRIT);
    m.castShadow = false;
    m.receiveShadow = true;
    m.count = 0;
    m.frustumCulled = false;
    m.setColorAt(0, cc.set('#ffffff'));
    scene.add(m);
    return m;
  });
  const GRIT_COL = [
    ['#e9d3a6', '#d7bf92', '#f5e6c6', '#bfae94', '#a89a8a', '#efe7dc', '#c9b08a'],
    ['#ffffff', '#ffe9e2', '#f6e3c8', '#ffd7c2', '#e8eef5', '#fff2d6'],
    ['#b89a74', '#9c8466', '#c8b08e'],
  ];
  const hash2 = (i, j, k) => {
    let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  let gritAt = null;
  function updateGrit(s) {
    const w = sc(s.L),
      cell = w * 0.75;
    if (gritAt && gritAt.L === s.L && Math.hypot(s.p.x - gritAt.x, s.p.z - gritAt.z) < cell * 3) return;
    gritAt = { L: s.L, x: s.p.x, z: s.p.z };
    const ci = Math.floor(s.p.x / cell),
      cj = Math.floor(s.p.z / cell),
      K = 16;
    const n = [0, 0, 0];
    for (let i = ci - K; i <= ci + K; i++)
      for (let j = cj - K; j <= cj + K; j++) {
        if ((i - ci) ** 2 + (j - cj) ** 2 > K * K) continue;
        const r0 = hash2(i, j, s.L);
        const kind = r0 < 0.62 ? 0 : r0 < 0.75 ? 1 : r0 < 0.79 ? 2 : -1;
        if (kind < 0 || n[kind] >= GRIT) continue;
        const x = (i + hash2(i, j, 7)) * cell,
          z = (j + hash2(i, j, 11)) * cell;
        const g = height(x, z);
        let blocked = false;
        for (const o of near(x, z))
          if (o.y1 > g + 0.003 && o.y0 < g + 0.02 && inside(o, x, z)) {
            blocked = true;
            break;
          }
        if (blocked) continue;
        const r1 = hash2(i, j, 13),
          r2 = hash2(i, j, 17);
        const size = w * (kind === 0 ? 0.03 + r1 * r1 * 0.11 : kind === 1 ? 0.07 + r1 * 0.14 : 0.25 + r1 * 0.35);
        dmy.position.set(x, g - (kind === 0 ? size * 0.35 : kind === 1 ? size * 0.05 : -size * 0.08), z);
        dmy.rotation.set((r2 - 0.5) * 0.5, r2 * TAU, (r1 - 0.5) * 0.4);
        dmy.scale.set(size, kind === 0 ? size * (0.6 + r2 * 0.5) : size, size * (kind === 2 ? 1 : 0.8 + r1 * 0.4));
        dmy.updateMatrix();
        const m = gritMeshes[kind];
        m.setMatrixAt(n[kind], dmy.matrix);
        const pal = GRIT_COL[kind];
        m.setColorAt(n[kind], cc.set(pal[Math.floor(r2 * pal.length)]));
        n[kind]++;
      }
    gritMeshes.forEach((m, k) => {
      m.count = n[k];
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    });
  }

  // ── tilt-shift: soft blur above and below the crab sells the miniature look ──
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.45 }, uBand: { value: 0.1 }, uMax: { value: 6 }, uUnder: { value: 0 }, uTime: shared.uTime },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; uniform float uUnder; uniform float uTime; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.8 : (uFocus - vUv.y) * 1.25;
        float r = uMax * smoothstep(uBand, uBand + 0.32, d);
        vec4 c = texture2D(tDiff, vUv);
        if (r > 0.35) {
          vec4 acc = c; float ws = 1.0;
          for (int i = 0; i < 14; i++) {
            float a = float(i) * 2.39996;
            float rr = sqrt((float(i) + 0.5) / 14.0) * r;
            acc += texture2D(tDiff, vUv + vec2(cos(a), sin(a)) * rr / uRes);
            ws += 1.0;
          }
          c = acc / ws;
        }
        if (uUnder > 0.0) {
          // under the sea: blue-green, light ripples from above
          float rip = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 2.0 + sin(vUv.y * 30.0 + uTime) * 2.0);
          vec3 sea = c.rgb * vec3(0.45, 0.82, 1.0) + vec3(0.0, 0.06, 0.12);
          sea += rip * 0.05 * (1.0 - vUv.y * 0.3);
          c.rgb = mix(c.rgb, sea, uUnder);
        }
        gl_FragColor = vec4(c.rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new T.Scene();
  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), postMat));
  let post = true,
    focusY = 0.45;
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

  // ── food ──────────────────────────────────────────────
  const foodMeshes = {};
  const foodRot = s0.foods.map((f, i) => (i * 2.39996) % TAU);
  for (const f of FOODS) {
    const spots = s0.foods.filter((o) => o.kind === f.id);
    if (!spots.length) continue;
    const g = foodGeo(f.id);
    const m = new T.InstancedMesh(g, toy, spots.length);
    m.castShadow = true;
    m.receiveShadow = true;
    const o = new T.InstancedMesh(g, inkF, spots.length);
    o.instanceMatrix = m.instanceMatrix;
    scene.add(m, o);
    foodMeshes[f.id] = { m, o, spots };
  }

  // ── shells lying around ───────────────────────────────
  const shellLift = {};
  for (const sh of SHELLS) {
    const g = shellGeo(sh.id);
    g.computeBoundingBox();
    shellLift[sh.id] = -g.boundingBox.min.y;
  }
  const worldShells = new Map();
  for (const w of s0.shells) {
    const m = addMesh(shellGeo(w.id), toy, inkS);
    m.userData.id = w.id;
    worldShells.set(w.id, m);
  }
  // glow ring under the shell you are next to / the one we point at
  const ringGeo = new T.RingGeometry(0.82, 1, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const mkRing = (color, op) => {
    const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, toneMapped: false }));
    m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  const fitRing = mkRing('#5dff8a', 0.85);
  const wantRing = mkRing('#ffe066', 0.8);
  const wantBeam = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 1, 16, 1, true), new T.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.25, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
  scene.add(wantBeam);

  // ── the crab ──────────────────────────────────────────
  const crab = new T.Group();
  scene.add(crab);
  const inner = new T.Group(); // squash / tuck / hop
  crab.add(inner);
  const body = addMesh(geo('crab:body', CRAB.body), toy, inkU, inner);
  const clawR = addMesh(geo('crab:clawR', () => CRAB.claw(1)), toy, inkU, inner);
  const clawL = addMesh(geo('crab:clawL', () => CRAB.claw(0.72)), toy, inkU, inner);
  clawR.position.set(-0.2, 0.2, 0.36);
  clawL.position.set(0.19, 0.2, 0.36);
  const legs = [];
  const legGeo = geo('crab:leg', CRAB.leg);
  for (const side of [-1, 1])
    for (const [i, z] of [0.2, 0.05, -0.1].entries()) {
      const pivot = new T.Group();
      pivot.position.set(side * 0.26, 0.2, z);
      pivot.scale.x = side;
      pivot.rotation.y = side * (i - 1) * 0.35;
      inner.add(pivot);
      const leg = addMesh(legGeo, toy, inkU, pivot);
      legs.push({ pivot, leg, side, i, base: pivot.rotation.y });
    }
  const belly = addMesh(geo('crab:belly', CRAB.belly), toy, inkU, inner);
  const crown = addMesh(geo('crown', crownParts), toy, inkU, inner);
  crown.position.set(0, 0.72, 0.2);
  crown.scale.setScalar(0.42);
  crown.visible = false;
  const mount = new T.Group();
  mount.position.set(0, 0.04, 0.12);
  inner.add(mount);
  let wornId = null,
    wornMesh = null;
  const crabShadowDisc = new T.Mesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false }));
  scene.add(crabShadowDisc);

  // ── gull + strike ring ────────────────────────────────
  const gull = new T.Group();
  const gullMesh = addMesh(geo('gull', gullParts), toyMaterial(shared, 11), outlineMaterial(shared, 0.03, '#26303a', 11), gull);
  gull.scale.setScalar(0.42);
  gull.visible = false;
  scene.add(gull);
  const strikeRing = new T.Mesh(new T.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
  const strikeFill = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }));
  strikeRing.renderOrder = strikeFill.renderOrder = 4;
  scene.add(strikeRing, strikeFill);
  const gullShadow = new T.Mesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false }));
  scene.add(gullShadow);

  // ── the kid ───────────────────────────────────────────
  const kid = new T.Group();
  const kidBody = new T.Group();
  kid.add(kidBody);
  addMesh(geo('kid:body', KID_PARTS.body), toy, ink, kidBody);
  const kidLegs = [-0.09, 0.09].map((x) => {
    const g = new T.Group();
    g.position.set(x, 0.42, 0);
    kid.add(g);
    addMesh(geo('kid:leg', KID_PARTS.leg), toy, ink, g);
    return g;
  });
  const kidArm = new T.Group();
  kidArm.position.set(-0.22, 0.84, 0);
  kidBody.add(kidArm);
  addMesh(geo('kid:arm', KID_PARTS.arm), toy, ink, kidArm);
  kid.visible = false;
  scene.add(kid);

  // ── wild hermit crabs and the shells they leave ───────
  const NPCN = 24;
  const npcs = Array.from({ length: NPCN }, () => {
    const g = new T.Group();
    const inner2 = new T.Group();
    g.add(inner2);
    const body2 = addMesh(npcCrabGeo(), toy, inkU, inner2);
    const sh = addMesh(shellGeo('periwinkle'), toy, inkS, inner2);
    g.visible = false;
    scene.add(g);
    return { g, inner: inner2, body: body2, sh, id: null, shId: 'periwinkle', ph: Math.random() * 10 };
  });
  const setShellGeo = (m, id) => {
    const gg = shellGeo(id);
    if (m.geometry === gg) return;
    m.geometry = gg;
    m.children[0].geometry = gg;
  };
  const LOOSEN = 12;
  const looses = Array.from({ length: LOOSEN }, () => {
    const m = addMesh(shellGeo('periwinkle'), toy, inkS);
    m.visible = false;
    return m;
  });

  // ── stars over the places worth visiting ──────────────
  function starTex(label, gold) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.translate(64, 60);
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2,
        r = i % 2 ? 22 : 50;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath();
    x.lineJoin = 'round';
    x.lineWidth = 10;
    x.strokeStyle = gold ? '#8a4b00' : '#3a4450';
    x.stroke();
    x.fillStyle = gold ? '#ffd23f' : '#c9d3de';
    x.fill();
    if (label) {
      x.font = '900 40px system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.lineWidth = 8;
      x.strokeStyle = '#3a4450';
      x.strokeText(label, 0, 6);
      x.fillStyle = '#ffffff';
      x.fillText(label, 0, 6);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const goldTex = starTex('', true);
  const stars = SPOTS.map((sp) => {
    const grey = new T.SpriteMaterial({ map: starTex(String(sp.need), false), depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false });
    const gold = new T.SpriteMaterial({ map: goldTex, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false });
    const spr = new T.Sprite(gold);
    spr.position.set(...sp.at);
    spr.renderOrder = 10;
    scene.add(spr);
    const beam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 12, 1, true), new T.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    scene.add(beam);
    return { sp, spr, grey, gold, beam };
  });

  // ── particles ─────────────────────────────────────────
  const PN = 260;
  const pGeo = merge([['lowball', [0, 0, 0], [1, 1, 1], '#ffffff']]);
  const pMesh = new T.InstancedMesh(pGeo, new T.MeshBasicMaterial({ toneMapped: false }), PN);
  pMesh.frustumCulled = false;
  scene.add(pMesh);
  const parts = Array.from({ length: PN }, () => ({ life: 0 }));
  let pNext = 0;
  function burst(x, y, z, color, n, speed, size, { up = 1, grav = 1, life = 0.7 } = {}) {
    for (let i = 0; i < n; i++) {
      const p = parts[pNext];
      pNext = (pNext + 1) % PN;
      const a = Math.random() * TAU,
        e = Math.random();
      Object.assign(p, { x, y, z, vx: Math.cos(a) * speed * (0.4 + e), vy: speed * up * (0.6 + Math.random()), vz: Math.sin(a) * speed * (0.4 + e), life, max: life, size: size * (0.6 + Math.random() * 0.6), grav });
      pMesh.setColorAt(pNext === 0 ? PN - 1 : pNext - 1, cc.set(Array.isArray(color) ? color[i % color.length] : color));
    }
    pMesh.instanceColor.needsUpdate = true;
  }
  burst(0, -99, 0, '#ffffff', 1, 0, 0, { life: 0.01 });

  // ── camera ────────────────────────────────────────────
  let yaw = Math.PI - 0.35,
    pitch = 0.42,
    userYawT = 0,
    camD = 0.5,
    width = 1,
    height2 = 1;
  const camTarget = new T.Vector3();
  let quality = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width);
    height2 = Math.max(1, r.height);
    renderer.setPixelRatio(dpr * quality);
    renderer.setSize(width, height2, false);
    const bw = Math.round(width * dpr * quality),
      bh = Math.round(height2 * dpr * quality);
    rt.setSize(bw, bh);
    postMat.uniforms.uRes.value.set(bw, bh);
    post = quality >= 0.8;
    camera.aspect = width / height2;
    camera.fov = camera.aspect < 0.75 ? 60 : 48;
    camera.updateProjectionMatrix();
  }
  // shorten the camera arm if something solid is in the way
  function armClear(tx, ty, tz, cx, cy, cz) {
    let k = 1;
    for (let i = 3; i <= 10; i++) {
      const f = i / 10;
      const x = tx + (cx - tx) * f,
        y = ty + (cy - ty) * f,
        z = tz + (cz - tz) * f;
      for (const o of near(x, z)) if (y > o.y0 && y < o.y1 && inside(o, x, z, 0.02) && o.tag !== 'towel') return Math.max(0.25, f - 0.12);
      if (y < height(x, z) + 0.01) return Math.max(0.25, f - 0.1);
    }
    return k;
  }

  let t = 0,
    walkPh = 0,
    tuckK = 0,
    growPop = 0,
    lastL = s0.L,
    biteK = 0,
    hopK = 0,
    lastShake = 0;
  const v3 = new T.Vector3();
  const swapFrom = new T.Vector3();

  function setWorn(id) {
    if (wornId === id) return;
    wornId = id;
    if (wornMesh) {
      mount.remove(wornMesh);
      wornMesh = null;
    }
    if (!id) return;
    wornMesh = addMesh(shellGeo(id), toy, inkS, mount);
  }

  function update(s, dt) {
    t += dt;
    shared.uTime.value = t;
    const tide = tideNow(s);
    uTide.value = tide;
    waters[0].uniforms.uLevel.value = tide;
    const w = sc(s.L);
    // growth pop
    if (s.L !== lastL) {
      growPop = 1;
      lastL = s.L;
    }
    growPop = Math.max(0, growPop - dt * 1.8);
    const shown = w * (1 + Math.sin(growPop * Math.PI) * 0.25);
    // crab placement
    crab.position.set(s.p.x, s.p.y, s.p.z);
    crab.rotation.y = s.face;
    crab.scale.setScalar(shown);
    const speed = Math.hypot(s.vel.x, s.vel.z) / w;
    walkPh += dt * Math.min(16, speed * 4.2);
    const moving = speed > 0.3;
    tuckK += ((s.tucked ? 1 : 0) - tuckK) * (1 - Math.exp(-dt * 18));
    biteK = Math.max(0, biteK - dt * 5);
    // legs scuttle: alternate pairs lift and swing
    for (const L of legs) {
      const ph = walkPh + L.i * 2.1 + (L.side > 0 ? Math.PI : 0);
      L.pivot.rotation.z = (moving ? Math.max(0, Math.sin(ph)) * 0.45 : 0) - tuckK * 0.9;
      L.pivot.rotation.y = L.base + (moving ? Math.cos(ph) * 0.3 : Math.sin(t * 1.3 + L.i) * 0.04);
      L.pivot.position.x = L.side * (0.26 - tuckK * 0.12);
    }
    inner.position.y = (moving ? Math.abs(Math.sin(walkPh * 2)) * 0.02 : 0) + Math.sin(t * 2) * 0.004;
    inner.rotation.z = moving ? Math.sin(walkPh) * 0.05 : 0;
    // claws: idle snaps, bite motion, hidden when tucked
    const snap = Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 0.37)) > 0.8 ? Math.sin(t * 30) * 0.15 : 0;
    clawR.rotation.x = -biteK * 0.8 + snap;
    clawL.rotation.x = -Math.max(0, biteK - 0.3) * 0.8;
    clawR.rotation.y = 0.25 + biteK * 0.4;
    clawL.rotation.y = -0.25 - biteK * 0.4;
    if (s.photo) {
      // big claws up for the photo
      const q = Math.min(1, s.photo.t * 3);
      clawR.rotation.x = -1.25 * q + Math.sin(t * 6) * 0.05;
      clawL.rotation.x = -1.0 * q;
      clawR.rotation.y = 0.25 - 0.45 * q;
      clawL.rotation.y = -0.25 + 0.45 * q;
    }
    for (const c of [clawR, clawL]) c.scale.setScalar(1 - tuckK * 0.6);
    body.position.z = -tuckK * 0.22;
    body.scale.setScalar(1 - tuckK * 0.35);
    clawR.position.z = clawL.position.z = 0.36 - tuckK * 0.32;
    // shell
    const sw = s.swap;
    let showBelly = !s.shell;
    if (s.mode === 'swap' && sw) {
      // pop out, scoot over, back in
      const k = sw.t;
      hopK = Math.sin(clamp((k - 0.25) / 0.45, 0, 1) * Math.PI);
      inner.position.y += hopK * 0.6;
      showBelly = k > 0.28 && k < 0.66;
      setWorn(k < 0.3 ? sw.from : k > 0.62 ? sw.to.id : null);
    } else setWorn(s.shell?.id || null);
    belly.visible = showBelly;
    if (wornMesh) {
      const f = SHELL[wornId].f;
      const k = sc(f) / w;
      wornMesh.scale.setScalar(k);
      wornMesh.position.set(0, shellLift[wornId] * k - 0.03, -tuckK * 0.05);
      wornMesh.rotation.x = Math.sin(t * 2.2) * 0.015 + (moving ? Math.sin(walkPh * 2) * 0.03 : 0);
    }
    crabShadowDisc.visible = false;
    // carried by the gull: dangle
    if (s.mode === 'carried') {
      crab.rotation.z = Math.sin(t * 9) * 0.3;
      for (const L of legs) L.pivot.rotation.z = Math.sin(t * 20 + L.i) * 0.5;
    } else crab.rotation.z = 0;

    // world shells
    const seeR = Math.max(7, 45 * w);
    const ns = s.mode === 'walk' ? nearShell(s) : null;
    for (const o of s.shells) {
      const m = worldShells.get(o.id);
      const k = sc(SHELL[o.id].f);
      m.visible = o.gone === 0 && Math.hypot(o.x - s.p.x, o.z - s.p.z) < seeR * 1.3 + 60 * k;
      if (!m.visible) continue;
      m.scale.setScalar(k);
      m.position.set(o.x, o.y + shellLift[o.id] * k - 0.01 * k, o.z);
      m.rotation.y = o.r;
    }
    if (ns) {
      const k = shellSize(SHELL[ns.w.id].f) * 0.75;
      fitRing.visible = true;
      fitRing.position.set(ns.w.x, ns.w.y + 0.004, ns.w.z);
      fitRing.scale.setScalar(k * (1 + Math.sin(t * 6) * 0.06));
      fitRing.material.color.set(ns.fit === 'ok' ? '#5dff8a' : '#ff6b6b');
    } else fitRing.visible = false;
    const pointAt = s.mode === 'walk' ? pointShell(s) : null;
    if (pointAt && pointAt !== ns?.w) {
      const k = shellSize(SHELL[pointAt.id].f);
      wantRing.visible = wantBeam.visible = true;
      wantRing.position.set(pointAt.x, pointAt.y + 0.004, pointAt.z);
      wantRing.scale.setScalar(k * 0.8 * (1 + Math.sin(t * 4) * 0.08));
      const bh = Math.max(0.5, k * 6);
      wantBeam.position.set(pointAt.x, pointAt.y + bh / 2, pointAt.z);
      wantBeam.scale.set(k * 0.5, bh, k * 0.5);
    } else wantRing.visible = wantBeam.visible = false;
    if (s.photo) fitRing.visible = wantRing.visible = wantBeam.visible = false;

    // food
    for (const id in foodMeshes) {
      const { m, spots } = foodMeshes[id];
      let n = 0;
      for (const f of spots) {
        const st = s.foods[f.i];
        if (st.left <= 0 || Math.abs(f.x - s.p.x) > seeR || Math.abs(f.z - s.p.z) > seeR) continue;
        const r = foodR(f.t);
        const k = Math.cbrt(st.left / V(f.t));
        const hop = id === 'flea' ? Math.max(0, Math.sin(t * 5 + f.i)) * r * 0.8 : 0;
        dmy.position.set(f.x, f.y + hop, f.z);
        dmy.rotation.set(0, foodRot[f.i], 0);
        dmy.scale.setScalar(r * Math.max(0.0001, k));
        dmy.updateMatrix();
        m.setMatrixAt(n++, dmy.matrix);
      }
      m.count = foodMeshes[id].o.count = n;
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }

    // gull
    const g = s.gull;
    gull.visible = g.state !== 'away';
    if (gull.visible) {
      const dx = g.x - (gull.userData.px ?? g.x),
        dz = g.z - (gull.userData.pz ?? g.z);
      if (Math.hypot(dx, dz) > 1e-4) gull.rotation.y = Math.atan2(dx, dz);
      gull.userData.px = g.x;
      gull.userData.pz = g.z;
      gull.position.set(g.x, g.y, g.z);
      gull.rotation.x = g.state === 'strike' ? 0.9 : g.state === 'windup' ? -0.5 : g.state === 'stunned' ? Math.sin(t * 14) * 0.4 : 0;
      if (g.state === 'windup' || g.state === 'strike' || g.state === 'carry') {
        const dxr = g.rx - g.x,
          dzr = g.rz - g.z;
        if (g.state !== 'carry' && Math.hypot(dxr, dzr) > 1e-3) gull.rotation.y = Math.atan2(dxr, dzr);
      }
      const gy = height(g.x, g.z);
      gullShadow.visible = true;
      gullShadow.position.set(g.x, Math.max(gy, tide) + 0.006, g.z);
      gullShadow.scale.setScalar(0.35 + clamp(1 - (g.y - gy) / 12, 0, 1) * 0.25);
    } else gullShadow.visible = false;
    const ringOn = g.state === 'windup' || g.state === 'strike';
    strikeRing.visible = strikeFill.visible = ringOn;
    if (ringOn) {
      const R = ringR(s.L);
      const k = g.state === 'windup' ? clamp(g.t / GULL.windup, 0, 1) : 1;
      strikeRing.position.set(g.rx, g.ry + 0.004 + w * 0.02, g.rz);
      strikeFill.position.copy(strikeRing.position);
      strikeRing.scale.setScalar(R * (1.08 - k * 0.08));
      strikeFill.scale.setScalar(R * k);
      strikeRing.material.opacity = 0.65 + Math.sin(t * 22) * 0.3;
    }

    // kid
    {
      const k = s.kid;
      kid.visible = k.state !== 'away';
      if (kid.visible) {
        kid.position.set(k.x, k.y, k.z);
        let fa = kid.rotation.y;
        fa += Math.atan2(Math.sin(k.face - fa), Math.cos(k.face - fa)) * (1 - Math.exp(-dt * 10));
        kid.rotation.y = fa;
        const walk = k.moving ? Math.sin(t * 9) : 0;
        kidLegs[0].rotation.x = walk * 0.5;
        kidLegs[1].rotation.x = -walk * 0.5;
        let bend = 0,
          arm = walk * 0.4,
          low = 0;
        if (k.state === 'windup') {
          const q = clamp(k.t / KID.windup, 0, 1);
          bend = 0.35 * q;
          arm = -2.4 * q;
          low = -0.1 * q;
        } else if (k.state === 'strike') {
          bend = 0.75;
          arm = -0.5;
          low = -0.2;
        } else if (k.state === 'recover') {
          bend = 0.4 * (1 - clamp(k.t / 0.9, 0, 1));
          arm = -0.3;
        } else if (k.state === 'carry') arm = -1.2;
        kidBody.rotation.x = bend;
        kidBody.position.y = low;
        kidArm.rotation.x = arm;
      }
      if (k.state === 'windup' || k.state === 'strike') {
        const R = ringR(s.L);
        const q = k.state === 'windup' ? clamp(k.t / KID.windup, 0, 1) : 1;
        strikeRing.visible = strikeFill.visible = true;
        strikeRing.position.set(k.rx, k.ry + 0.004 + w * 0.02, k.rz);
        strikeFill.position.copy(strikeRing.position);
        strikeRing.scale.setScalar(R * (1.08 - q * 0.08));
        strikeFill.scale.setScalar(R * q);
        strikeRing.material.opacity = 0.65 + Math.sin(t * 22) * 0.3;
      }
    }
    // wild crabs
    {
      const list = s.crew;
      for (let i = 0; i < NPCN; i++) {
        const n = npcs[i],
          c = list[i];
        if (!c) {
          n.g.visible = false;
          continue;
        }
        n.g.visible = true;
        const cw = sc(c.L);
        n.g.position.set(c.x, c.y, c.z);
        n.g.rotation.y = c.face;
        n.g.scale.setScalar(cw);
        n.ph += dt * (c.moving ? 14 : 2);
        n.inner.position.y = c.moving ? Math.abs(Math.sin(n.ph)) * 0.05 : 0;
        n.inner.rotation.z = c.moving ? Math.sin(n.ph) * 0.08 : 0;
        setShellGeo(n.sh, c.sh);
        const f = SHELL[c.sh].f,
          kk = sc(f) / cw;
        n.sh.scale.setScalar(kk);
        n.sh.position.set(0, shellLift[c.sh] * kk + 0.01, 0.12);
      }
      for (let i = 0; i < LOOSEN; i++) {
        const m = looses[i],
          l = s.loose[i];
        m.visible = !!l;
        if (!l) continue;
        setShellGeo(m, l.sh);
        const k = sc(SHELL[l.sh].f) * Math.min(1, l.t / 1.5);
        m.scale.setScalar(Math.max(0.0001, k));
        m.position.set(l.x, l.y + shellLift[l.sh] * k, l.z);
        m.rotation.y = l.r;
      }
    }
    // stars: gold where you can go now, grey with the size you need, gone once visited
    for (const st of stars) {
      const done = s.stamps.has('spot:' + st.sp.id) || !!s.photo;
      st.spr.visible = !done;
      const can = s.L >= st.sp.need;
      st.beam.visible = !done && can;
      if (done) continue;
      st.spr.material = can ? st.gold : st.grey;
      const pulse = can ? 1 + Math.sin(t * 4) * 0.12 : 0.8;
      st.spr.scale.setScalar(0.07 * pulse);
      if (can) {
        const bh = 6;
        st.beam.position.set(st.sp.at[0], st.sp.at[1] - 0.5 + bh / 2, st.sp.at[2]);
        st.beam.scale.set(0.06 + w * 0.15, bh, 0.06 + w * 0.15);
      }
    }
    // grit + tilt-shift focus on the crab
    updateGrit(s);
    {
      v3.set(s.p.x, s.p.y + shown * 0.3, s.p.z).project(camera);
      focusY += (clamp(v3.y * 0.5 + 0.5, 0.2, 0.8) - focusY) * (1 - Math.exp(-dt * 6));
      postMat.uniforms.uFocus.value = focusY;
      postMat.uniforms.uMax.value = (3.5 + 4 * (1 - smooth(2, 9, s.L))) * (s.photo ? 0.6 : 1) * (height2 * dpr * quality) / 900;
      postMat.uniforms.uBand.value = s.photo ? 0.2 : 0.1;
    }
    // particles
    for (let i = 0; i < PN; i++) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 9.8 * p.grav * dt * Math.max(0.15, p.size * 8);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      dmy.position.set(p.x || 0, p.y || -99, p.z || 0);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.setScalar(p.life > 0 ? p.size * Math.min(1, (p.life / p.max) * 2) : 0.0001);
      dmy.updateMatrix();
      pMesh.setMatrixAt(i, dmy.matrix);
    }
    pMesh.instanceMatrix.needsUpdate = true;

    // camera: follow behind the way you are heading, scale with the crab
    const kidOn = s.kid.state !== 'away' && s.kid.state !== 'leave';
    const hunting = (g.state !== 'away' && g.state !== 'leave') || kidOn;
    let wantD = (5.2 * shown + 0.16) * (hunting ? 1.45 : 1) * (s.mode === 'swap' ? 0.8 : s.mode === 'carried' ? 1.8 : 1);
    if (s.photo) {
      wantD = Math.max(4.2 * shown + 0.16, (s.photo.width || 0) * 1.25 + shown);
      yaw += Math.atan2(Math.sin(s.photo.yaw - yaw), Math.cos(s.photo.yaw - yaw)) * (1 - Math.exp(-dt * 6));
    }
    camD += (wantD - camD) * (1 - Math.exp(-dt * 3));
    userYawT -= dt;
    const mv = Math.hypot(s.vel.x, s.vel.z);
    if (userYawT <= 0 && mv > w * 0.8 && s.mode === 'walk') {
      const want = Math.atan2(-s.vel.x, -s.vel.z);
      const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += d * (1 - Math.exp(-dt * 0.9)) * Math.min(1, mv / (w * 2.5));
    }
    if (hunting && userYawT <= 0) {
      // swing round so the gull (or the kid) is in view
      const hx = kidOn ? s.kid.x : g.x,
        hz = kidOn ? s.kid.z : g.z;
      const want = Math.atan2(s.p.x - hx, s.p.z - hz);
      const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += d * (1 - Math.exp(-dt * 1.4));
    }
    const pt = s.photo ? 0.2 : pitch + (hunting ? 0.1 : 0);
    camTarget.set(s.p.x, s.p.y + shown * 0.45, s.p.z);
    if (s.photo) {
      // frame the whole group, not just you
      const back = (s.photo.depth || 0) * 0.5;
      camTarget.x -= Math.sin(s.photo.yaw) * back;
      camTarget.z -= Math.cos(s.photo.yaw) * back;
      camTarget.y += shown * 0.25;
    }
    let cx = camTarget.x + Math.sin(yaw) * Math.cos(pt) * camD,
      cy = camTarget.y + Math.sin(pt) * camD,
      cz = camTarget.z + Math.cos(yaw) * Math.cos(pt) * camD;
    const k = armClear(camTarget.x, camTarget.y, camTarget.z, cx, cy, cz);
    camera.userData.k = (camera.userData.k ?? 1) + (k - (camera.userData.k ?? 1)) * (1 - Math.exp(-dt * (k < (camera.userData.k ?? 1) ? 20 : 3)));
    const kk = camera.userData.k;
    cx = camTarget.x + (cx - camTarget.x) * kk;
    cy = camTarget.y + (cy - camTarget.y) * kk;
    cz = camTarget.z + (cz - camTarget.z) * kk;
    cy = Math.max(cy, height(cx, cz) + camD * 0.06);
    // diving: keep the camera under the surface with you
    if (s.diving) {
      const wl = waterAt(s.p.x, s.p.z, tide);
      cy = Math.min(cy, wl - 0.25);
    }
    camera.position.set(cx, cy, cz);
    camera.lookAt(camTarget);
    camera.near = clamp(camD * kk * 0.05, 0.006, 0.6);
    camera.far = 600;
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    // little crabs standing between the camera and you step out of the picture
    {
      const ax = camera.position.x,
        ay = camera.position.y,
        az = camera.position.z;
      const bx = camTarget.x - ax,
        by = camTarget.y - ay,
        bz = camTarget.z - az,
        bl = bx * bx + by * by + bz * bz;
      for (let i = 0; i < NPCN; i++) {
        const n = npcs[i];
        if (!n.g.visible) continue;
        const c = s.crew[i];
        const r = Math.max(n.g.scale.x * 0.6, sc(SHELL[c.sh].f) * 0.75);
        const px = n.g.position.x - ax,
          py = n.g.position.y + r * 0.6 - ay,
          pz = n.g.position.z - az;
        const u = clamp((px * bx + py * by + pz * bz) / bl, 0, 1);
        const d = Math.hypot(px - bx * u, py - by * u, pz - bz * u);
        if ((u < 0.9 && d < r * 1.1) || Math.hypot(px, py, pz) < r * 1.6 + camera.near) n.g.visible = false;
      }
    }
    // shadows follow and scale with the crab
    const half = Math.max(1.0, 14 * shown);
    const sc2 = sun.shadow.camera;
    sc2.left = sc2.bottom = -half;
    sc2.right = sc2.top = half;
    sc2.near = 0.1;
    sc2.far = half * 6 + 20;
    sc2.updateProjectionMatrix();
    sun.shadow.normalBias = (half * 2 * 1.2) / 2048;
    sun.target.position.copy(camTarget);
    sun.position.copy(camTarget).addScaledVector(SUN_DIR, half * 3 + 8);
    rim.target.position.copy(camTarget);
    rim.position.copy(camTarget).add(v3.set(6, 4, 6));
    // fog breathes with scale so the tiny crab still sees the beach
    const under = camera.position.y < waterAt(camera.position.x, camera.position.z, tide) - 0.01 && height(camera.position.x, camera.position.z) < camera.position.y ? 1 : 0;
    postMat.uniforms.uUnder.value += (under - postMat.uniforms.uUnder.value) * (1 - Math.exp(-dt * 8));
    if (under) {
      scene.fog.color.set('#2f8fb8');
      scene.fog.near = 2 + shown * 2;
      scene.fog.far = 18 + shown * 14;
    } else {
      scene.fog.color.copy(HORIZON);
      scene.fog.near = 40 + shown * 20;
      scene.fog.far = 220 + shown * 60;
    }
    crown.visible = !!s.crowned;
    if (fireT > 0) {
      fireT -= dt;
      // The crown floats down, then settles on the crab's head.
      const t = Math.min(1, (6 - fireT) / 0.85);
      crown.position.y = 0.72 + 1.6 * (1 - t) ** 2 + 0.14 * Math.sin(t * Math.PI * 2) ** 2;
      crown.rotation.y = (1 - t) * Math.PI;
      if ((fireNext -= dt) <= 0) {
        fireNext = 0.28 + Math.random() * 0.3;
        const a = Math.random() * TAU,
          r = shown * (2 + Math.random() * 4);
        const pal = [['#ffd23f', '#fff6cc'], ['#ff4f5e', '#ffd1e3'], ['#3d9bff', '#bff3ff'], ['#56d38a', '#e6ffe0'], ['#b18cff', '#ffffff']][Math.floor(Math.random() * 5)];
        burst(s.p.x + Math.cos(a) * r, s.p.y + shown * (4 + Math.random() * 3), s.p.z + Math.sin(a) * r, pal, 40, shown * 4.5, shown * 0.12, { up: 0.3, grav: 0.15, life: 1.4 });
      }
    }
  }

  // react to rule events with motion and particles
  let fireT = 0,
    fireNext = 0;
  function event(e, s) {
    const w = sc(s.L);
    switch (e.type) {
      case 'crowned':
        fireT = 6;
        fireNext = 0;
        growPop = 1;
        break;
      case 'gasp':
        burst(e.from.x, e.from.y + w * 0.5, e.from.z, ['#ffffff', '#bff3ff'], 24, w * 2, w * 0.1, { up: 1.5, grav: -0.3, life: 1 });
        burst(s.p.x, s.p.y + w * 0.2, s.p.z, ['#ffffff', '#bff3ff'], 16, w * 2, w * 0.08, { life: 0.6 });
        break;
      case 'bite': {
        biteK = 1;
        const f = FOODS.find((x) => x.id === e.kind);
        burst(e.x, e.y + w * 0.3, e.z, [f.color, '#ffffff'], 4, w * 1.6, w * 0.06, { life: 0.45 });
        break;
      }
      case 'grow':
        burst(s.p.x, s.p.y + w * 0.5, s.p.z, ['#fff3a0', '#ffffff', '#ffd1e3', '#9fe2ff'], 34, w * 3.2, w * 0.1, { life: 1.0, grav: 0.3 });
        break;
      case 'wear':
        burst(s.p.x, s.p.y + w * 0.6, s.p.z, ['#ffffff', '#fff3a0', '#9fe2ff'], 26, w * 2.6, w * 0.09, { life: 0.8, grav: 0.4 });
        break;
      case 'swapStart':
        burst(s.p.x, s.p.y + w * 0.3, s.p.z, '#f6e4c0', 12, w * 1.5, w * 0.07, { life: 0.5 });
        break;
      case 'block':
        burst(s.p.x, s.p.y + w * 0.9, s.p.z, ['#ffffff', '#fff3a0'], 16, w * 3, w * 0.08, { life: 0.5 });
        break;
      case 'shellBreak':
        burst(e.x, e.y + w * 0.4, e.z, ['#e6d3b0', '#ffffff', '#c9b28a'], 30, w * 3, w * 0.1, { life: 0.9 });
        break;
      case 'caught':
        burst(s.p.x, s.p.y + w * 0.3, s.p.z, ['#ffffff', '#dfe6ee'], 18, w * 2.5, w * 0.12, { life: 0.8 });
        break;
      case 'dropped':
      case 'land':
        burst(s.p.x, s.p.y + w * 0.05, s.p.z, '#f2dcae', 14, w * 1.5, w * 0.08, { life: 0.5 });
        break;
      case 'dive':
        lastShake = 0.25;
        break;
    }
  }

  window.addEventListener('resize', resize);
  resize();
  return {
    renderer,
    scene,
    camera,
    update,
    event,
    render,
    resize,
    get yaw() {
      return yaw;
    },
    orbit(dx, dy) {
      yaw -= dx * 0.008;
      pitch = clamp(pitch + dy * 0.005, 0.12, 1.25);
      userYawT = 2.5;
    },
    project(x, y, z) {
      v3.set(x, y, z).project(camera);
      return { x: (v3.x * 0.5 + 0.5) * width, y: (-v3.y * 0.5 + 0.5) * height2, behind: v3.z > 1 };
    },
    // a photo of exactly what is on screen
    snap() {
      render();
      return renderer.domElement.toDataURL('image/jpeg', 0.9);
    },
    setQuality(q) {
      quality = q;
      resize();
    },
    splash(x, y, z, w) {
      burst(x, y, z, ['#ffffff', '#bff3ff'], 10, w * 2, w * 0.08, { life: 0.5 });
    },
  };
}
