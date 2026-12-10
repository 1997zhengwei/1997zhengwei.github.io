// 小火车铺到天边 — the toy diorama. Loopit look: NeutralToneMapping, sky IBL, warm key + sky
// fill + cool rim, soft shadows, vertex-coloured toy materials with ink outlines, tilt-shift.
import * as T from 'three';
import { STATIONS, TYPES, BOUNDS, WATER_Y, TAU, height, biome, sceneryList, samplePath, trainLen, CFG, cars, LINE_COLS, dangerOf, vnoise, riverZ, LAKE, RIVER_W, nightK } from './rules.mjs';
import { merge, toyMaterial, outlineMaterial, surfaceMaterial, locoGeo, wagonGeo, personGeo, hatGeo, signGeo, platformGeo, BUILD, NATURE, cowGeo, boulderGeo, carGeo, portalGeo, coinGeo, SEATS, shade, CHIMNEY } from './models.mjs';

const K = 1.6; // toys are chunkier than the map (a diorama)
const GK = 1.45; // track gauge scale
const SUN_DIR = new T.Vector3(-0.62, 0.72, 0.16).normalize();
const SOFT_TAG = '/* TT_SOFT */';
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
        lit += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * 2.2 * texelSize, shadowCoord.z );
        w += 1.0;
      }
      return mix( 1.0, lit / w, shadowIntensity );
    }
    return 1.0;
  }
  `;
  T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + body + chunk.slice(end);
}
const hex = (c) => new T.Color(c);
// country lanes: a few worn dirt tracks wander through the meadows and woods
const LANES = [
  [[-320, 262], [-240, 250], [-170, 268], [-90, 250], [-30, 270], [50, 284], [130, 262], [210, 280], [320, 266]],
  [[-310, 96], [-250, 120], [-200, 108], [-150, 124], [-110, 150]],
  [[-150, 10], [-100, -12], [-40, -30], [20, -40], [80, -70], [120, -96]],
  [[150, 140], [180, 170], [220, 160], [270, 190], [310, 170]],
];
function laneDist(x, z) {
  let best = 1e9;
  for (const L of LANES)
    for (let i = 0; i + 1 < L.length; i++) {
      const [ax, az] = L[i],
        [bx, bz] = L[i + 1];
      const dx = bx - ax,
        dz = bz - az,
        l2 = dx * dx + dz * dz;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      // a gentle wiggle so lanes are not ruler-straight
      const w = Math.sin((ax + dx * u) * 0.08 + (az + dz * u) * 0.05) * 3;
      const d = Math.hypot(x - ax - dx * u, z - az - dz * u + w);
      if (d < best) best = d;
    }
  return best;
}
const C0 = new T.Color(),
  C1 = new T.Color();
function groundColour(x, z, h, slope) {
  const b = biome(x, z);
  const sm = (a, b2, v) => T.MathUtils.smoothstep(v, a, b2);
  const n = vnoise(x / 9, z / 9),
    n2 = vnoise(x / 31 + 5, z / 31),
    n3 = vnoise(x / 70 + 3, z / 70 - 2);
  let c;
  if (h < WATER_Y - 0.1) c = hex('#d2bc8c');
  else if (h < WATER_Y + 0.9 && ((x < LAKE.x - 20 && Math.abs(z - riverZ(x)) < RIVER_W + 8) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 18)) c = hex('#eedaa4');
  else if (b === 'desert') c = hex('#f0d090').lerp(C0.set('#e2b878'), sm(0.3, 0.7, n)).lerp(C1.set('#f6e0a8'), sm(0.5, 0.9, n3) * 0.6);
  else if (b === 'snow') {
    const snowK = sm(13, 21, h);
    c = hex('#7fae62').lerp(C0.set('#6e9a58'), n).lerp(C1.set('#f2f6fc'), snowK);
    if (slope > 0.9 && snowK < 0.8) c.lerp(C0.set('#9a98a2'), 0.55);
  } else if (b === 'hills') {
    c = hex('#9cc064').lerp(C0.set('#b2c470'), sm(0.3, 0.8, n2)).lerp(C1.set('#86b25a'), sm(0.5, 0.9, n3) * 0.5);
    if (slope > 0.5) c.lerp(C0.set('#b6a68a'), Math.min(1, (slope - 0.5) * 1.8));
  } else if (b === 'forest') c = hex('#4f8a40').lerp(C0.set('#6c7c3c'), sm(0.55, 0.85, n) * 0.7).lerp(C1.set('#43783a'), sm(0.4, 0.8, n2) * 0.6);
  else {
    // meadow: warm and cool tone patches, a few wildflower lawns
    c = hex('#8ec05c').lerp(C0.set('#a8c868'), sm(0.35, 0.8, n2) * 0.8).lerp(C1.set('#76ac5e'), sm(0.45, 0.85, n3) * 0.7);
    const fl = vnoise(x / 6 + 11, z / 6);
    if (fl > 0.78) c.lerp(C0.set(fl > 0.86 ? '#e8e090' : '#c8e08a'), (fl - 0.78) * 2.5);
  }
  // gentle height shading: hollows a little darker, rises a little lighter
  c.multiplyScalar(0.93 + T.MathUtils.clamp((h - 0.5) / 6, -0.6, 1) * 0.1);
  // worn dirt lanes
  if (b !== 'snow' && h > WATER_Y + 0.4) {
    const ld = laneDist(x, z);
    if (ld < 3.2) c.lerp(C0.set(b === 'desert' ? '#d8b070' : '#c8a674'), (1 - sm(1.4, 3.2, ld)) * 0.9);
  }
  // a touch less saturated overall
  const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
  c.lerp(C0.setRGB(l, l, l), 0.1);
  return c;
}

export function createView(canvas, opts = {}) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2),
    qual = 1;
  const scene = new T.Scene();
  const SKY = new T.Color('#a8dcff');
  scene.background = SKY;
  scene.fog = new T.Fog(SKY.clone(), 200, 700);
  const camera = new T.PerspectiveCamera(40, 1, 0.5, 2000);
  const shared = { uTime: { value: 0 }, uNight: { value: 0 } };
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
            vec3 top = vec3(0.12,0.52,0.92), hor = vec3(0.8,0.92,1.0), gnd = vec3(0.55,0.75,0.42);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.95,0.8) * (pow(s, 34.0) * 1.5 + pow(s, 5.0) * 0.16);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.34;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#ffe4b8', 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 0.82;
  const rim = new T.DirectionalLight('#bfe0ff', 1.0);
  const hemi = new T.HemisphereLight('#a6d8ff', '#6f9848', 0.36);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.05);
  const inkThick = outlineMaterial(shared, 0.09);
  const add = (g, x, y, z, line = ink, parent = scene, cast = true) => {
    const m = new T.Mesh(g, toy);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    if (line) m.add(new T.Mesh(g, line));
    parent.add(m);
    return m;
  };
  const dmy = new T.Object3D();
  const cc = new T.Color();
  function instanced(g, cap, line = ink, cast = true) {
    const mesh = new T.InstancedMesh(g, toy, cap);
    mesh.count = 0;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0, cc.set('#ffffff'));
    scene.add(mesh);
    let o = null;
    if (line) {
      o = new T.InstancedMesh(g, line, cap);
      o.instanceMatrix = mesh.instanceMatrix;
      o.count = 0;
      o.frustumCulled = false;
      scene.add(o);
    }
    return {
      mesh,
      o,
      n: 0,
      begin() {
        this.n = 0;
      },
      put(x, y, z, ry = 0, s = 1, col = null, rx = 0, rz = 0, sy = null) {
        if (this.n >= cap) return;
        dmy.position.set(x, y, z);
        dmy.rotation.set(rx, ry, rz, 'YXZ');
        dmy.scale.set(s, sy ?? s, s);
        dmy.updateMatrix();
        mesh.setMatrixAt(this.n, dmy.matrix);
        if (col) mesh.setColorAt(this.n, cc.set(col));
        this.n++;
      },
      end() {
        mesh.count = this.n;
        if (o) o.count = this.n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
    };
  }

  // ── terrain ─────────────────────────────────────────
  const W = BOUNDS.x1 - BOUNDS.x0,
    D = BOUNDS.z1 - BOUNDS.z0;
  {
    const sx = Math.round(W / 3),
      sz = Math.round(D / 3);
    const g = new T.PlaneGeometry(W, D, sx, sz);
    g.rotateX(-Math.PI / 2);
    g.translate((BOUNDS.x0 + BOUNDS.x1) / 2, 0, (BOUNDS.z0 + BOUNDS.z1) / 2);
    const p = g.attributes.position;
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = p.getY(i);
      const sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3;
      const c = groundColour(x, z, h, sl);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const gm = surfaceMaterial(shared, 0.07, 0.22);
    const base = gm.onBeforeCompile;
    gm.onBeforeCompile = (sh) => {
      base(sh);
      sh.fragmentShader = sh.fragmentShader.replace(
        'diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;',
        `diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;
        // grass tufts: tiny darker speckles that fade out with distance
        float tuft = smoothstep(0.78, 0.92, vn(vWP * 1.7)) * fw;
        diffuseColor.rgb *= 1.0 - tuft * 0.12;`,
      );
    };
    const m = new T.Mesh(g, gm);
    m.receiveShadow = true;
    scene.add(m);
  }
  // height texture for the water shader (shore foam, depth colour)
  const HT = 256;
  const htData = new Uint8Array(HT * HT * 4);
  for (let j = 0; j < HT; j++)
    for (let i = 0; i < HT; i++) {
      const x = BOUNDS.x0 + ((i + 0.5) / HT) * W,
        z = BOUNDS.z0 + ((j + 0.5) / HT) * D;
      const h = height(x, z);
      const v = Math.max(0, Math.min(255, Math.round((h + 5) * 25)));
      htData[(j * HT + i) * 4] = v;
      htData[(j * HT + i) * 4 + 3] = 255;
    }
  const htTex = new T.DataTexture(htData, HT, HT);
  htTex.magFilter = T.LinearFilter;
  htTex.minFilter = T.LinearFilter;
  htTex.needsUpdate = true;
  {
    const wm = new T.MeshStandardMaterial({ color: '#4fc0ee', roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.9 });
    wm.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = shared.uTime;
      sh.uniforms.uHt = { value: htTex };
      sh.uniforms.uB = { value: new T.Vector4(BOUNDS.x0, BOUNDS.z0, W, D) };
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader =
        'varying vec3 vW; uniform float uTime; uniform sampler2D uHt; uniform vec4 uB;\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float hg = texture2D(uHt, (vW.xz - uB.xy) / uB.zw).r * 255.0 / 25.0 - 5.0;
          float dep = ${WATER_Y.toFixed(2)} - hg;
          diffuseColor.rgb = mix(vec3(0.55, 0.9, 0.95), vec3(0.16, 0.55, 0.86), smoothstep(0.1, 2.4, dep));
          float w = sin(vW.x * 0.5 + uTime * 1.4 + sin(vW.z * 0.3)) * sin(vW.z * 0.45 - uTime * 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.99, 1.0), smoothstep(0.72, 0.95, w) * 0.55);
          float foam = 1.0 - smoothstep(0.05, 0.45 + 0.15 * sin(vW.x * 0.8 + vW.z * 0.6 + uTime * 2.0), dep);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), foam * 0.85);`,
        );
    };
    const m = new T.Mesh(new T.PlaneGeometry(W, D).rotateX(-Math.PI / 2), wm);
    m.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, WATER_Y, (BOUNDS.z0 + BOUNDS.z1) / 2);
    m.receiveShadow = true;
    scene.add(m);
  }
  // a skirt round the world's edge so the diorama looks like a toy board
  {
    const parts = [];
    const cx = (BOUNDS.x0 + BOUNDS.x1) / 2,
      cz = (BOUNDS.z0 + BOUNDS.z1) / 2;
    parts.push(['box', [cx, -6, BOUNDS.z1 + 1], [W + 4, 12, 2], '#b8794a'], ['box', [cx, -6, BOUNDS.z0 - 1], [W + 4, 12, 2], '#b8794a'], ['box', [BOUNDS.x0 - 1, -6, cz], [2, 12, D], '#a5683a'], ['box', [BOUNDS.x1 + 1, -6, cz], [2, 12, D], '#a5683a']);
    const m = new T.Mesh(merge(parts), toy);
    scene.add(m);
    const tbl = new T.Mesh(new T.PlaneGeometry(W * 3, D * 3).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#f2e6d0', roughness: 0.9 }));
    tbl.position.set(cx, -12, cz);
    scene.add(tbl);
  }

  // ── scenery (instanced per kind, hidden near rails and towns) ──
  const scen = sceneryList();
  {
    // tiny grass tufts, pebbles and flower dots so big lawns are never blank
    let a = 99991;
    const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 16000; i++) {
      const x = BOUNDS.x0 + 8 + rnd() * (W - 16),
        z = BOUNDS.z0 + 8 + rnd() * (D - 16);
      const b = biome(x, z);
      if (b === 'snow' || b === 'desert') continue;
      const h = height(x, z);
      if (h < WATER_Y + 0.5) continue;
      const r = rnd();
      // wildflowers grow in clusters
      const fc = vnoise(x / 14 + 7, z / 14);
      const kind = fc > 0.72 && r < 0.6 ? 'flowers' : r < 0.8 ? 'tuft' : r < 0.92 ? 'pebble' : 'flowers';
      scen.push({ kind, x, z, y: h, s: kind === 'flowers' ? 0.6 + rnd() * 0.4 : 0.8 + rnd() * 0.7, r: rnd() * TAU });
    }
  }
  // patchwork crop fields out in the countryside
  {
    let a = 4242;
    const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 400 && scen.filter((o) => o.kind === 'crops').length < 46; i++) {
      const x = BOUNDS.x0 + 30 + rnd() * (W - 60),
        z = BOUNDS.z0 + 30 + rnd() * (D - 60);
      if (biome(x, z) !== 'meadow' || vnoise(x / 50, z / 50) < 0.55) continue;
      if (STATIONS.some((st) => Math.hypot(st.x - x, st.z - z) < 70)) continue;
      const h = height(x, z);
      if (h < WATER_Y + 0.6 || Math.abs(height(x + 7, z) - height(x - 7, z)) > 1) continue;
      scen.push({ kind: 'crops', x, z, y: h, s: 1, r: Math.round(rnd() * 4) * (Math.PI / 2) + 0.2 });
    }
  }
  const natCols = { crops: ['#ffffff'], tuft: ['#5aa83a', '#7cc44a', '#9ad85a', '#4e9a34'], pebble: ['#d8d0c4', '#b8b0a4', '#c8c0b0'], pine: ['#3f9a4a', '#4aa856', '#358a44'], round: ['#6cc44a', '#7ad050', '#5cb840', '#a8d84a'], bush: ['#5cb840', '#6cc44a'], flowers: ['#ff7ab0', '#ffd23f', '#b98aff', '#ff8a5a'], rock: ['#a8a8b4', '#9a9aa6', '#b8b4ae'], snowpine: ['#ffffff'], palm: ['#ffffff'], cactus: ['#ffffff'], reed: ['#ffffff'] };
  const natMesh = {};
  for (const k of Object.keys(NATURE)) {
    const list = scen.filter((o) => o.kind === k);
    natMesh[k] = { list, im: instanced(NATURE[k](), list.length + 1, ['flowers', 'reed', 'tuft', 'pebble', 'crops'].includes(k) ? null : ink, !['flowers', 'tuft', 'pebble', 'crops'].includes(k)) };
    list.forEach((o, i) => (o.c = natCols[k][i % natCols[k].length]));
  }
  const RAIL_CELL = 12;
  let railGrid = new Map();
  function layoutScenery(hide) {
    for (const k in natMesh) {
      const { list, im } = natMesh[k];
      im.begin();
      for (const o of list) if (!hide(o)) im.put(o.x, o.y - 0.1, o.z, o.r, o.s * 1.45, o.c);
      im.end();
    }
  }

  // ── stations ─────────────────────────────────────────
  const stView = STATIONS.map((st) => {
    const ty = TYPES[st.type];
    const g = new T.Group();
    g.position.set(st.x, st.y, st.z);
    scene.add(g);
    g.scale.setScalar(K);
    const sign = add(signGeo(ty.col, ty.dark), -3.6, 0, -2.6, ink, g);
    // a dashed ring on the ground in the type colour
    const ringG = new T.RingGeometry(4.4, 5.0, 40).rotateX(-Math.PI / 2);
    const ring = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: ty.col, transparent: true, opacity: 0.75, depthWrite: false }));
    ring.position.y = 0.08;
    ring.renderOrder = 2;
    g.add(ring);
    return { g, sign, ring, platform: null, frame: null, scale: 1, bump: 0 };
  });
  const platGeos = {};
  function platformFor(i, frame) {
    const sv = stView[i];
    const st = STATIONS[i];
    if (sv.platform) {
      scene.remove(sv.platform);
      sv.platform = null;
    }
    sv.frame = frame;
    if (!frame) return;
    const ty = TYPES[st.type];
    const g = platGeos[st.type] || (platGeos[st.type] = platformGeo(ty.col, ty.dark));
    const m = add(g, frame.x, frame.y, frame.z, ink);
    m.rotation.y = frame.yaw;
    m.scale.x = frame.side;
    sv.platform = m;
    sv.pop = 0;
  }

  // ── tracks ──────────────────────────────────────────
  const trackMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
  trackMat.onBeforeCompile = (sh) => {
    sh.uniforms.uRev = trackMat.userData.rev;
    sh.vertexShader = 'attribute float arc; uniform float uRev;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float ahead = arc - uRev; if (ahead > 0.0) transformed.y -= 60.0; else { float k = clamp(1.0 + ahead / 2.0, 0.0, 1.0); transformed.y += k * k * 0.9; }`);
  };
  trackMat.userData.rev = { value: 1e9 };
  const pieceViews = new Map();
  function boxInto(A, c, t, nrm, up, sx, sy, sz, col, arc) {
    // c centre, t tangent (3D unit), nrm sideways, up; sizes along t, up, nrm
    const corners = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) corners.push([c[0] + t[0] * a * sx * 0.5 + up[0] * b * sy * 0.5 + nrm[0] * d * sz * 0.5, c[1] + t[1] * a * sx * 0.5 + up[1] * b * sy * 0.5 + nrm[1] * d * sz * 0.5, c[2] + t[2] * a * sx * 0.5 + up[2] * b * sy * 0.5 + nrm[2] * d * sz * 0.5]);
    const idx = (a, b, d) => ((a + 1) / 2) * 4 + ((b + 1) / 2) * 2 + (d + 1) / 2;
    const face = (q, n) => {
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const p = corners[q[k]];
        A.pos.push(p[0], p[1], p[2]);
        A.nor.push(n[0], n[1], n[2]);
        A.col.push(col.r, col.g, col.b);
        A.arc.push(arc);
      }
    };
    const neg = (v) => [-v[0], -v[1], -v[2]];
    face([idx(-1, 1, -1), idx(-1, 1, 1), idx(1, 1, 1), idx(1, 1, -1)], up);
    face([idx(-1, -1, -1), idx(1, -1, -1), idx(1, -1, 1), idx(-1, -1, 1)], neg(up));
    face([idx(1, -1, -1), idx(1, 1, -1), idx(1, 1, 1), idx(1, -1, 1)], t);
    face([idx(-1, -1, -1), idx(-1, -1, 1), idx(-1, 1, 1), idx(-1, 1, -1)], neg(t));
    face([idx(-1, -1, 1), idx(1, -1, 1), idx(1, 1, 1), idx(-1, 1, 1)], nrm);
    face([idx(-1, -1, -1), idx(-1, 1, -1), idx(1, 1, -1), idx(1, -1, -1)], neg(nrm));
  }
  const C = (h) => new T.Color(h);
  const COL = { ballast: C('#b0a290'), ballast2: C('#9c8f7e'), sleeper: C('#8a5a3a'), sleeper2: C('#7a4e32'), rail: C('#d8dce4'), railS: C('#8a909c'), deck: C('#c0844e'), post: C('#7a4e32'), pier: C('#c8c0b4'), red: C('#ff4a3a'), white: C('#ffffff'), yel: C('#ffc93a') };
  function buildPieceMesh(pc, s, flip = false) {
    const A = { pos: [], nor: [], col: [], arc: [] };
    const P = pc.pts,
      n = P.length;
    let cum = 0;
    let tot = 0;
    for (let i = 1; i < n; i++) tot += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const kap = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 2)],
        b = P[i],
        c = P[Math.min(n - 1, i + 2)];
      const ux = b[0] - a[0],
        uz = b[1] - a[1],
        vx = c[0] - b[0],
        vz = c[1] - b[1];
      const lu = Math.hypot(ux, uz),
        lv = Math.hypot(vx, vz);
      kap.push(lu > 0.2 && lv > 0.2 ? Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / ((lu + lv) / 2) : 0);
    }
    const portals = [];
    let nextSleeper = 0,
      nextPier = 2;
    for (let i = 0; i < n - 1; i++) {
      const a = P[i],
        b = P[i + 1];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        dy = b[2] - a[2];
      const L = Math.hypot(dx, dz) || 1e-6;
      const L3 = Math.hypot(dx, dy, dz);
      const t = [dx / L3, dy / L3, dz / L3];
      const nrm = [-dz / L, 0, dx / L];
      const up = [t[1] * nrm[2] - t[2] * nrm[1], t[2] * nrm[0] - t[0] * nrm[2], t[0] * nrm[1] - t[1] * nrm[0]];
      const fl = a[3],
        flb = b[3];
      if (fl !== flb && (fl === 2 || flb === 2)) portals.push({ x: fl === 2 ? b[0] : a[0], y: fl === 2 ? b[2] : a[2], z: fl === 2 ? b[1] : a[1], yaw: Math.atan2(dx, dz) });
      if (fl === 2 && flb === 2) {
        cum += L;
        continue;
      }
      const mid = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (a[1] + b[1]) / 2];
      const dang = dangerOf(s, (kap[i] + kap[i + 1]) / 2);
      if (fl === 1) {
        // bridge deck + side rails
        boxInto(A, [mid[0], mid[1] - 0.12, mid[2]], t, nrm, up, L3 + 0.04, 0.24, 2.6 * GK, i % 2 ? COL.deck : C('#b07440'), cum);
        for (const sd of [-1, 1]) boxInto(A, [mid[0] + nrm[0] * sd * 1.25 * GK, mid[1] + 0.55, mid[2] + nrm[2] * sd * 1.25 * GK], t, nrm, up, L3 + 0.04, 0.1, 0.1, COL.yel, cum);
        if (i % 2 === 0) for (const sd of [-1, 1]) boxInto(A, [a[0] + nrm[0] * sd * 1.25 * GK, a[2] + 0.27, a[1] + nrm[2] * sd * 1.25 * GK], t, nrm, up, 0.12, 0.55, 0.12, COL.post, cum);
        if (cum >= nextPier) {
          nextPier = cum + 5;
          const gh = height(a[0], a[1]);
          const top = a[2] - 0.25,
            bot = Math.min(gh, WATER_Y) - 1;
          if (top - bot > 0.6) boxInto(A, [a[0], (top + bot) / 2, a[1]], [0, 1, 0], [nrm[0], 0, nrm[2]], [-nrm[2], 0, nrm[0]], top - bot, 0.8, 1.9, COL.pier, cum);
        }
      } else {
        // ballast bed: top + sloped sides
        const bc = (i >> 1) % 2 ? COL.ballast : COL.ballast2;
        boxInto(A, [mid[0], mid[1] - 0.12, mid[2]], t, nrm, up, L3 + 0.04, 0.24, 2.3 * GK, bc, cum);
        boxInto(A, [mid[0], mid[1] - 0.42, mid[2]], t, nrm, up, L3 + 0.04, 0.4, 3.0 * GK, COL.ballast2, cum);
      }
      // sleepers every 0.9 m (red & white at curves that tip a boosted train)
      while (nextSleeper <= cum + L) {
        const f = (nextSleeper - cum) / L;
        const p = [a[0] + dx * f, a[2] + dy * f, a[1] + dz * f];
        const k = Math.floor(nextSleeper / 0.9);
        const col = dang > 0 ? (k % 2 ? COL.white : dang === 2 ? COL.red : C('#ff8a3a')) : k % 2 ? COL.sleeper : COL.sleeper2;
        boxInto(A, [p[0], p[1] + 0.06, p[2]], t, nrm, up, 0.34 * GK, 0.14, 1.9 * GK, col, nextSleeper);
        nextSleeper += 0.9;
      }
      // two rails
      for (const sd of [-1, 1]) {
        boxInto(A, [mid[0] + nrm[0] * sd * 0.55 * GK, mid[1] + 0.21, mid[2] + nrm[2] * sd * 0.55 * GK], t, nrm, up, L3 + 0.03, 0.16, 0.16, COL.rail, cum + L);
        boxInto(A, [mid[0] + nrm[0] * sd * 0.55 * GK, mid[1] + 0.14, mid[2] + nrm[2] * sd * 0.55 * GK], t, nrm, up, L3 + 0.03, 0.06, 0.26, COL.railS, cum + L);
      }
      cum += L;
    }
    if (flip) for (let i = 0; i < A.arc.length; i++) A.arc[i] = tot + 0.9 - A.arc[i];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(A.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(A.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(A.col, 3));
    g.setAttribute('arc', new T.Float32BufferAttribute(A.arc, 1));
    g.computeBoundingSphere();
    const mat = trackMat.clone();
    mat.userData = { rev: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uRev = mat.userData.rev;
      sh.vertexShader = 'attribute float arc; uniform float uRev;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float ahead = arc - uRev; if (ahead > 0.0) transformed.y -= 60.0; else { float k = clamp(1.0 + ahead / 2.5, 0.0, 1.0); transformed.y += k * k * 1.2; }`);
    };
    mat.customProgramCacheKey = () => 'track';
    const mesh = new T.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    const grp = new T.Group();
    grp.add(mesh);
    for (const p of portals) {
      const m = add(portalGeoC || (portalGeoC = portalGeo()), p.x, p.y - 0.1, p.z, ink, grp);
      m.rotation.y = p.yaw;
      m.scale.setScalar(K);
    }
    scene.add(grp);
    return { grp, mat, len: cum, rev: 0 };
  }
  let portalGeoC = null;
  let revealQ = []; // pieces still popping in
  function syncPieces(s, animate, flipId = -1) {
    const live = new Set();
    for (const L of s.lines)
      for (const pc of L.pieces) {
        live.add(pc.id);
        if (!pieceViews.has(pc.id)) {
          const pv = buildPieceMesh(pc, s, pc.id === flipId);
          pv.li = L.id;
          // a piece added at the line's start is drawn from its far end: reveal from where the finger started
          if (animate) {
            pv.rev = 0;
            pv.mat.userData.rev.value = 0;
            revealQ.push(pv);
          } else pv.mat.userData.rev.value = 1e9;
          pieceViews.set(pc.id, pv);
        }
      }
    for (const [id, pv] of pieceViews)
      if (!live.has(id)) {
        scene.remove(pv.grp);
        pv.grp.traverse((o) => o.geometry && o.geometry !== portalGeoC && o.geometry.dispose());
        pieceViews.delete(id);
        revealQ = revealQ.filter((q) => q !== pv);
      }
  }
  // reversed pieces (drawn from a line's start) store their points end→start, so flip arc
  // by building with the original order: handled in main by passing animate only.

  // ── network overlay for the zoomed-out map ──
  const netMat = new T.ShaderMaterial({
    uniforms: { uW: { value: 2 }, uA: { value: 0 } },
    vertexShader: `attribute float side; attribute vec3 nrm; attribute vec3 col; varying vec3 vC; uniform float uW;
      void main(){ vC = col; vec3 p = position + nrm * side * uW; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'varying vec3 vC; uniform float uA; void main(){ gl_FragColor = vec4(vC, uA); }',
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const netMesh = new T.Mesh(new T.BufferGeometry(), netMat);
  netMesh.frustumCulled = false;
  netMesh.renderOrder = 10;
  scene.add(netMesh);
  function buildNet(s) {
    const pos = [],
      sd = [],
      nr = [],
      cl = [];
    for (const L of s.lines) {
      if (!L.path) continue;
      const col = new T.Color(L.col);
      const P = L.path.pts,
        n = P.length;
      const step = 2;
      const idx = [];
      for (let i = 0; i < n; i += step) idx.push(i);
      if (L.closed) idx.push(0);
      else if (idx[idx.length - 1] !== n - 1) idx.push(n - 1);
      for (let k = 0; k + 1 < idx.length; k++) {
        const a = P[idx[k]],
          b = P[idx[k + 1]];
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l,
          nz = dx / l;
        const ya = Math.max(a[2], height(a[0], a[1])) + 1.5,
          yb = Math.max(b[2], height(b[0], b[1])) + 1.5;
        const quad = [
          [a, ya, -1],
          [a, ya, 1],
          [b, yb, 1],
          [a, ya, -1],
          [b, yb, 1],
          [b, yb, -1],
        ];
        for (const [p, y, s2] of quad) {
          pos.push(p[0], y, p[1]);
          sd.push(s2);
          nr.push(nx, 0, nz);
          cl.push(col.r, col.g, col.b);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('side', new T.Float32BufferAttribute(sd, 1));
    g.setAttribute('nrm', new T.Float32BufferAttribute(nr, 3));
    g.setAttribute('col', new T.Float32BufferAttribute(cl, 3));
    netMesh.geometry.dispose();
    netMesh.geometry = g;
  }

  // ── stroke preview: ghost sleepers and rails that follow the finger ──
  const prevMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false });
  const prevMesh = new T.Mesh(new T.BufferGeometry(), prevMat);
  prevMesh.renderOrder = 12;
  prevMesh.frustumCulled = false;
  scene.add(prevMesh);
  const GH = { sl: new T.Color('#fff8ec'), rail: new T.Color('#ffffff'), red: new T.Color('#ff3b30'), amber: new T.Color('#ffb03a'), grey: new T.Color('#7a8490') };
  let hl = [];
  function setPreview(plan, lineCol, rawTail) {
    hl = plan && plan.pts.length ? plan.hits.slice() : [];
    if (!plan || !plan.pts.length) {
      prevMesh.visible = false;
      return;
    }
    prevMesh.visible = true;
    const A = { pos: [], nor: [], col: [], arc: [] };
    const P = plan.pts,
      n = P.length;
    const lc = new T.Color(lineCol).lerp(GH.sl, 0.35);
    let cum = 0,
      next = 0;
    for (let i = 0; i + 1 < n; i++) {
      const a = P[i],
        b2 = P[i + 1];
      const dx = b2[0] - a[0],
        dz = b2[1] - a[1],
        dy = b2[2] - a[2];
      const L = Math.hypot(dx, dz) || 1e-6,
        L3 = Math.hypot(dx, dy, dz);
      const tt = [dx / L3, dy / L3, dz / L3],
        nrm = [-dz / L, 0, dx / L],
        up = [0, 1, 0];
      const dg = plan.danger[i] || 0;
      while (next <= cum + L) {
        const f = (next - cum) / L;
        const c = dg === 2 ? GH.red : dg === 1 ? GH.amber : Math.floor(next / 0.9) % 2 ? lc : GH.sl;
        boxInto(A, [a[0] + dx * f, a[2] + dy * f + 0.35, a[1] + dz * f], tt, nrm, up, 0.34 * GK, 0.1, 1.9 * GK, c, 0);
        next += 0.9;
      }
      const mid = [(a[0] + b2[0]) / 2, (a[2] + b2[2]) / 2 + 0.45, (a[1] + b2[1]) / 2];
      const rc = dg === 2 ? GH.red : GH.rail;
      for (const sd of [-1, 1]) boxInto(A, [mid[0] + nrm[0] * sd * 0.55 * GK, mid[1], mid[2] + nrm[2] * sd * 0.55 * GK], tt, nrm, up, L3 + 0.03, 0.12, 0.2, rc, 0);
      cum += L;
    }
    // a faded tail where the rail budget ran out
    if (rawTail && rawTail.length > 1)
      for (let i = 0; i + 1 < rawTail.length; i++) {
        const a = rawTail[i],
          b2 = rawTail[i + 1];
        const dx = b2[0] - a[0],
          dz = b2[1] - a[1],
          L = Math.hypot(dx, dz);
        if (L < 0.3) continue;
        const ya = height(a[0], a[1]) + 0.4;
        boxInto(A, [(a[0] + b2[0]) / 2, ya, (a[1] + b2[1]) / 2], [dx / L, 0, dz / L], [-dz / L, 0, dx / L], [0, 1, 0], L, 0.08, 1.2, GH.grey, 0);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(A.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(A.col, 3));
    prevMesh.geometry.dispose();
    prevMesh.geometry = g;
  }

  // ── line-end markers (where you can keep drawing) ──
  const endMarkG = merge([
    ['torus', [0, 0, 0], [1.6, 1.6, 2.2], 'tint', [Math.PI / 2, 0, 0]],
    ['box', [0, 0, 0], [1.6, 0.3, 0.45], '#ffffff'],
    ['box', [0, 0, 0], [0.45, 0.3, 1.6], '#ffffff'],
  ]);
  const endMarks = instanced(endMarkG, 8, ink, false);

  // ── trains ──────────────────────────────────────────
  const trains = LINE_COLS.map((col) => {
    const g = new T.Group();
    scene.add(g);
    // each train has its own wheel angle uniform so the wheels and rods turn with its speed
    const wheel = { value: 0 };
    const tm = toyMaterial(shared, wheel),
      lk = outlineMaterial(shared, 0.09, '#26303a', wheel),
      lk2 = outlineMaterial(shared, 0.05, '#26303a', wheel);
    const mk = (geo, line) => {
      const m = new T.Mesh(geo, tm);
      m.castShadow = true;
      m.receiveShadow = true;
      m.add(new T.Mesh(geo, line));
      g.add(m);
      return m;
    };
    const loco = mk(locoGeo(col), lk);
    const wg = wagonGeo(col);
    const wagons = [0, 1, 2, 3].map(() => mk(wg, lk2));
    return { g, loco, wagons, wheel, puff: 0, chuff: 0, lastState: 'run', turnFrom: null, tip: [], hiddenSeats: 0, bell: 0, flash: 0 };
  });

  // ── people ──────────────────────────────────────────
  const bodies = instanced(personGeo(), 1100, ink, true);
  const hats = instanced(hatGeo(), 1100, ink, false);
  const SHIRTS = ['#4a90e8', '#ff8a5a', '#9a6cff', '#3ab8a0', '#ff6a9a', '#ffc040', '#6a7ad8'];
  const hoppers = []; // flying people (boarding, getting off, bouncing out of a crash)
  function person(x, y, z, ry, dest, k, s = 1, rx = 0, rz = 0) {
    const col = TYPES[dest] ? TYPES[dest].col : '#ffffff';
    bodies.put(x, y, z, ry, s * K, SHIRTS[k % SHIRTS.length], rx, rz);
    hats.put(x, y, z, ry, s * K, col, rx, rz);
  }

  // ── towns: each one grows street by street from a plaza in front of its station ──
  const bKinds = Object.keys(BUILD).filter((k) => k !== 'blades');
  const CAPS = { cottage: 260, cottage2: 220, townhouse: 160, tent: 90, hut: 140, chalet: 120, adobe: 100, lodge: 30, stall: 160, lamp: 360, streettree: 320, clock: 24, church: 24, school: 24, fountain: 24, wtower: 30, windmill: 40, field: 60, boat: 40, pier: 16 };
  const bMesh = {};
  for (const k of bKinds) bMesh[k] = instanced(BUILD[k](), CAPS[k] || 60, k === 'field' ? null : ink, k !== 'field');
  const blades = instanced(BUILD.blades(), 40, ink, true);
  const cowsIM = instanced(cowGeo(), 60, ink, true);
  const boulders = instanced(boulderGeo(), 8, ink, true);
  const carsIM = instanced(carGeo(), 120, ink, true);
  const CAR_COLS = ['#ff5a4a', '#3a9cff', '#ffc43a', '#62cf45', '#ffffff', '#b26cff'];
  const WALLS = ['#ffe3c8', '#ffd0d8', '#d4e8ff', '#fff0b0', '#d4f0cc', '#e6dcff', '#ffdcb0', '#ffffff'];
  const AWN = ['#ff5a7a', '#3a9cff', '#62cf45', '#ffb020', '#b26cff'];
  const LEAF = ['#6cc44a', '#7ad050', '#5cb840', '#9ad04a'];
  const FOOT = { cottage: 4.6, cottage2: 4.8, townhouse: 4.4, tent: 2.8, hut: 3, chalet: 4.6, adobe: 4, lodge: 5.6, stall: 2.4, lamp: 0.5, streettree: 1.5, clock: 3.2, church: 6.2, school: 6.4, fountain: 4.2, wtower: 3, windmill: 3.2, field: 8, boat: 2.4, pier: 2 };
  const SCALE = { clock: 1.2, church: 1.15, school: 1.05, fountain: 1.25 };
  let towns = STATIONS.map(() => ({ items: [], streets: [] }));
  let occGrid = new Map(),
    clearList = [];
  const OC = 10;
  function occAdd(x, z, r) {
    const k = Math.floor(x / OC) * 4096 + Math.floor(z / OC);
    if (!occGrid.has(k)) occGrid.set(k, []);
    occGrid.get(k).push([x, z, r]);
  }
  function occHit(x, z, r) {
    const cx = Math.floor(x / OC),
      cz = Math.floor(z / OC);
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const c = occGrid.get((cx + i) * 4096 + cz + j);
        if (c) for (const o of c) if ((o[0] - x) ** 2 + (o[1] - z) ** 2 < (o[2] + r) ** 2) return true;
      }
    return false;
  }
  function nearRail(x, z, r) {
    const cx = Math.floor(x / RAIL_CELL),
      cz = Math.floor(z / RAIL_CELL),
      n = Math.ceil(r / RAIL_CELL);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const cell = railGrid.get((cx + i) * 10000 + (cz + j));
        if (!cell) continue;
        for (const p of cell) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r * r) return true;
      }
    return false;
  }
  const styleOf = (i) => {
    const st = STATIONS[i],
      b = biome(st.x, st.z);
    if (st.type === 'snow' || b === 'snow') return 'snow';
    if (st.type === 'oasis' || b === 'desert') return 'desert';
    if (st.type === 'resort') return 'resort';
    if (st.type === 'harbour') return 'harbour';
    return 'green';
  };
  // street plan in station-local coordinates: u along the track, v away from it
  const STREETS = [
    { a: [0, 21], b: [0, 42], st: 2 },
    { a: [-8, 11], b: [-34, 11], st: 2 },
    { a: [8, 11], b: [34, 11], st: 2 },
    { a: [0, 42], b: [0, 62], st: 3 },
    { a: [-36, 42], b: [36, 42], st: 3 },
    { a: [0, 62], b: [0, 80], st: 4 },
    { a: [-40, 64], b: [40, 64], st: 4 },
  ];
  function layoutTown(s, i, popFrom = null) {
    const S = s.stations[i],
      def = STATIONS[i],
      f = stView[i].frame,
      stage = S.stage,
      style = styleOf(i);
    const items = [],
      streets = [];
    const old = towns[i].items;
    if (stage > 0 && f) {
      const tu = [Math.sin(f.yaw), Math.cos(f.yaw)],
        nv = [Math.cos(f.yaw) * f.side, -Math.sin(f.yaw) * f.side];
      const W = (u, v) => [f.x + tu[0] * u + nv[0] * v, f.z + tu[1] * u + nv[1] * v];
      const yawTo = (dx, dz) => Math.atan2(dx, dz);
      let seed = i * 97 + 13;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const ok = (x, z, r, rail = 3) => {
        const h = height(x, z);
        if (h < WATER_Y + 0.4 || Math.abs(h - def.y) > 4.5) return false;
        if (nearRail(x, z, r + rail)) return false;
        const lu = (x - f.x) * tu[0] + (z - f.z) * tu[1],
          lv = (x - f.x) * nv[0] + (z - f.z) * nv[1];
        if (Math.abs(lu) < 9 + r && lv > -r && lv < 6.4 + r) return false;
        for (const o of STATIONS) if (o.id !== i && Math.hypot(o.x - x, o.z - z) < 20) return false;
        return true;
      };
      const place = (kind, x, z, ry, extra = {}) => {
        const r = FOOT[kind];
        if (!ok(x, z, r, kind === 'lamp' || kind === 'streettree' ? 1.5 : 3)) return false;
        if (occHit(x, z, r)) return false;
        occAdd(x, z, r);
        items.push({ kind, x, z, y: height(x, z), ry, s: SCALE[kind] || 1, col: extra.col || null });
        return true;
      };
      // plaza + streets
      const plaza = W(0, 14);
      streets.push({ plaza: true, x: plaza[0], z: plaza[1], r: 7.5, cob: stage >= 3 });
      clearList.push([plaza[0], plaza[1], stage === 1 ? 20 : 16]);
      if (stage >= 3 && ok(plaza[0], plaza[1], 4)) items.push({ kind: 'fountain', x: plaza[0], z: plaza[1], y: height(plaza[0], plaza[1]), ry: f.yaw, s: SCALE.fountain });
      occAdd(plaza[0], plaza[1], 6.5);
      const segs = STREETS.filter((sg) => sg.st <= stage);
      for (const sg of segs) {
        const A = W(...sg.a),
          B = W(...sg.b);
        streets.push({ a: A, b: B, cob: stage >= 3 });
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        for (let d = 0; d <= L; d += 4) occAdd(A[0] + ((B[0] - A[0]) * d) / L, A[1] + ((B[1] - A[1]) * d) / L, 2.6);
        for (let d = 0; d <= L; d += 8) clearList.push([A[0] + ((B[0] - A[0]) * d) / L, A[1] + ((B[1] - A[1]) * d) / L, 13]);
      }
      const house = (k) => {
        if (style === 'snow') return 'chalet';
        if (style === 'desert') return 'adobe';
        if (stage >= 4 && k < 6) return 'townhouse';
        return k % 3 === 2 ? 'cottage2' : 'cottage';
      };
      // landmarks first (they get the best spots)
      if (stage >= 4) {
        const c = W(-12, 25);
        place('clock', c[0], c[1], yawTo(plaza[0] - c[0], plaza[1] - c[1]));
        const ch = W(-24, 54);
        place('church', ch[0], ch[1], yawTo(-nv[0], -nv[1]) + Math.PI);
        const sc = W(24, 54);
        place('school', sc[0], sc[1], yawTo(-nv[0], -nv[1]) + Math.PI);
      }
      if (style === 'resort' && stage >= 2) {
        const p = W(14, 26);
        place('lodge', p[0], p[1], yawTo(plaza[0] - p[0], plaza[1] - p[1]));
      }
      // stage 1: a camp of tents round the plaza
      if (stage === 1) {
        for (const [u, v] of [[-9, 20], [9, 21], [0, 27]]) {
          const p = W(u, v);
          place(style === 'desert' ? 'adobe' : 'tent', p[0], p[1], yawTo(plaza[0] - p[0], plaza[1] - p[1]) + (rnd() - 0.5) * 0.4);
        }
      }
      // market stalls ring the plaza
      if (stage >= 3)
        for (const [u, v] of [[-10, 10], [10, 10], [-10, 19], [10, 19]]) {
          const p = W(u, v);
          place('stall', p[0], p[1], yawTo(plaza[0] - p[0], plaza[1] - p[1]), { col: AWN[Math.floor(rnd() * AWN.length)] });
        }
      // houses line the streets, facing them
      let k = 0;
      for (const sg of segs) {
        const A = W(...sg.a),
          B = W(...sg.b);
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const dx = (B[0] - A[0]) / L,
          dz = (B[1] - A[1]) / L;
        for (let d = 6; d < L - 1; d += 10.5) {
          for (const side of [-1, 1]) {
            const ox = -dz * side,
              oz = dx * side;
            const x = A[0] + dx * d + ox * 8.2,
              z = A[1] + dz * d + oz * 8.2;
            const kind = stage === 2 && k > 7 ? 'hut' : house(k);
            if (place(kind, x, z, yawTo(-ox, -oz), { col: WALLS[Math.floor(rnd() * WALLS.length)] })) k++;
          }
          // lamps and little trees along the kerb
          if (stage >= 2) {
            const sideL = Math.floor(d / 10.5) % 2 ? 1 : -1;
            const lx = A[0] + dx * (d + 5) - dz * sideL * 3.6,
              lz = A[1] + dz * (d + 5) + dx * sideL * 3.6;
            place('lamp', lx, lz, yawTo(dz * sideL, -dx * sideL));
            const tx = A[0] + dx * (d + 5) + dz * sideL * 4.2,
              tz = A[1] + dz * (d + 5) - dx * sideL * 4.2;
            place('streettree', tx, tz, rnd() * 6, { col: style === 'desert' ? '#8aa84a' : LEAF[Math.floor(rnd() * LEAF.length)] });
          }
        }
      }
      // lamps round the plaza
      if (stage >= 2)
        for (const a of [0.6, 2.5, 3.8, 5.6]) {
          const p = [plaza[0] + Math.cos(a) * 8, plaza[1] + Math.sin(a) * 8];
          place('lamp', p[0], p[1], a);
        }
      // farms at the edge of town
      if (stage >= 2 && (def.type === 'farm' || def.type === 'wood' || stage >= 3) && style !== 'snow') {
        const fl = [[-46, 28], [46, 30], [-48, 52], [48, 54]];
        for (let n = 0; n < (stage >= 4 ? 4 : stage >= 3 ? 3 : 1); n++) {
          const p = W(...fl[n]);
          place('field', p[0], p[1], f.yaw + (n % 2) * 0.3);
        }
        if (stage >= 3 && style !== 'desert') {
          const p = W(52, 12);
          place('windmill', p[0], p[1], yawTo(plaza[0] - p[0], plaza[1] - p[1]));
        }
      }
      // harbour towns: a pier and some boats on the water nearby
      if (style === 'harbour' && stage >= 1) {
        let best = null;
        for (let a = 0; a < TAU; a += TAU / 32)
          for (let r = 12; r < 46; r += 3) {
            const x = def.x + Math.cos(a) * r,
              z = def.z + Math.sin(a) * r;
            if (height(x, z) < WATER_Y - 1) {
              if (!best || r < best.r) best = { a, r, x, z };
              break;
            }
          }
        if (best) {
          const px = def.x + Math.cos(best.a) * (best.r + 2),
            pz = def.z + Math.sin(best.a) * (best.r + 2);
          if (!nearRail(px, pz, 4)) items.push({ kind: 'pier', x: px, z: pz, y: WATER_Y, ry: Math.atan2(Math.cos(best.a), Math.sin(best.a)), s: 1 });
          for (let n = 0; n < Math.min(5, stage + 1); n++) {
            const a = best.a + (n - 2) * 0.22,
              r = best.r + 9 + (n % 2) * 6;
            const x = def.x + Math.cos(a) * r,
              z = def.z + Math.sin(a) * r;
            if (height(x, z) < WATER_Y - 0.8) items.push({ kind: 'boat', x, z, y: WATER_Y - 0.15, ry: a + 1.2 * n, s: 1, col: ['#ff5a4a', '#3a9cff', '#ffc43a', '#ffffff'][n % 4], bob: true });
          }
        }
      }
    }
    // the water tower stands by the platform's far end
    if (S.tower && f) {
      const tx = f.px + Math.sin(f.yaw) * 13 + Math.cos(f.yaw) * 6 * f.side,
        tz = f.pz + Math.cos(f.yaw) * 13 - Math.sin(f.yaw) * 6 * f.side;
      if (!nearRail(tx, tz, 6) && !occHit(tx, tz, 3)) {
        items.push({ kind: 'wtower', x: tx, y: height(tx, tz), z: tz, ry: 0, s: 1 });
        occAdd(tx, tz, 3);
      }
    } else if (S.tower) {
      const tx = def.x + 9,
        tz = def.z + 9;
      if (!nearRail(tx, tz, 6)) items.push({ kind: 'wtower', x: tx, y: height(tx, tz), z: tz, ry: 0, s: 1 });
    }
    items.forEach((it, j) => {
      const was = old.find((o) => o.kind === it.kind && Math.abs(o.x - it.x) < 0.2 && Math.abs(o.z - it.z) < 0.2);
      it.born = was ? was.born : popFrom != null ? popFrom + j * 0.045 : -10;
      if (was) it.col = was.col || it.col;
    });
    towns[i] = { items, streets };
  }
  // streets and plazas: one draped mesh for every town (dirt lanes → cobbles as towns grow)
  const streetMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const streetMesh = new T.Mesh(new T.BufferGeometry(), streetMat);
  streetMesh.receiveShadow = true;
  scene.add(streetMesh);
  function buildStreets() {
    const pos = [],
      col = [];
    const dirt = new T.Color('#cfae7c'),
      dirt2 = new T.Color('#c09c6a'),
      cob = new T.Color('#cfc2aa'),
      cob2 = new T.Color('#bfb098'),
      kerb = new T.Color('#e6dccb');
    const tri = (a, b, c, k) => {
      for (const p of [a, b, c]) {
        pos.push(p[0], height(p[0], p[1]) + 0.09, p[1]);
        col.push(k.r, k.g, k.b);
      }
    };
    for (const tw of towns)
      for (const sg of tw.streets) {
        if (sg.plaza) {
          const n = 28;
          for (let j = 0; j < n; j++) {
            const a0 = (j / n) * TAU,
              a1 = ((j + 1) / n) * TAU;
            for (let ring = 0; ring < 3; ring++) {
              const r0 = (sg.r * ring) / 3,
                r1 = (sg.r * (ring + 1)) / 3;
              const c = sg.cob ? (ring % 2 ? cob2 : cob) : ring % 2 ? dirt2 : dirt;
              const p = (r, a) => [sg.x + Math.cos(a) * r, sg.z + Math.sin(a) * r];
              if (nearRail(sg.x + Math.cos(a0) * r1, sg.z + Math.sin(a0) * r1, 1.6)) continue;
              tri(p(r0, a0), p(r1, a1), p(r1, a0), c);
              if (r0 > 0) tri(p(r0, a0), p(r0, a1), p(r1, a1), c);
            }
            const p = (r, a) => [sg.x + Math.cos(a) * r, sg.z + Math.sin(a) * r];
            tri(p(sg.r, a0), p(sg.r + 0.6, a1), p(sg.r + 0.6, a0), kerb);
            tri(p(sg.r, a0), p(sg.r, a1), p(sg.r + 0.6, a1), kerb);
          }
          continue;
        }
        const [ax, az] = sg.a,
          [bx, bz] = sg.b;
        const L = Math.hypot(bx - ax, bz - az),
          dx = (bx - ax) / L,
          dz = (bz - az) / L;
        const w = 1.9;
        for (let d = 0; d < L; d += 2) {
          const d1 = Math.min(L, d + 2);
          const p0 = [ax + dx * d, az + dz * d],
            p1 = [ax + dx * d1, az + dz * d1];
          if (nearRail((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 2.2)) continue;
          if (height(p0[0], p0[1]) < WATER_Y + 0.3) continue;
          const c = sg.cob ? (Math.floor(d / 2) % 2 ? cob : cob2) : Math.floor(d / 4) % 2 ? dirt : dirt2;
          const q = (p, s2) => [p[0] - dz * s2, p[1] + dx * s2];
          tri(q(p0, -w), q(p1, w), q(p0, w), c);
          tri(q(p0, -w), q(p1, -w), q(p1, w), c);
          if (sg.cob)
            for (const sd of [-1, 1]) {
              tri(q(p0, sd * w), q(p1, sd * (w + 0.5)), q(p0, sd * (w + 0.5)), kerb);
              tri(q(p0, sd * w), q(p1, sd * w), q(p1, sd * (w + 0.5)), kerb);
            }
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    streetMesh.geometry.dispose();
    streetMesh.geometry = g;
  }

  // ── roads with tiny cars between grown neighbours ──
  let roads = [];
  const roadMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const roadMesh = new T.Mesh(new T.BufferGeometry(), roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);
  function buildRoads(s) {
    roads = [];
    const seen = new Set();
    for (const L of s.lines) {
      const st = L.stops || [];
      for (let k = 0; k + 1 < st.length + (L.closed ? 1 : 0); k++) {
        const a = st[k].st,
          b = st[(k + 1) % st.length].st;
        if (a === b) continue;
        const key = Math.min(a, b) + ':' + Math.max(a, b);
        if (seen.has(key)) continue;
        seen.add(key);
        if (s.stations[a].stage < 3 || s.stations[b].stage < 3) continue;
        const A = STATIONS[a],
          B = STATIONS[b];
        const d = Math.hypot(B.x - A.x, B.z - A.z);
        if (d > 160) continue;
        // offset sideways so the road runs beside the rails, not on them
        const nx = -(B.z - A.z) / d,
          nz = (B.x - A.x) / d;
        const pts = [];
        let ok = true;
        for (let t = 0; t <= d; t += 2) {
          const off = Math.sin((t / d) * Math.PI) * 10 + 7;
          const x = A.x + ((B.x - A.x) * t) / d + nx * off,
            z = A.z + ((B.z - A.z) * t) / d + nz * off;
          const h = height(x, z);
          if (h < WATER_Y + 0.2) ok = false;
          pts.push([x, h + 0.08, z]);
        }
        if (ok && pts.length > 3) roads.push({ pts, len: (pts.length - 1) * 2, cars: Array.from({ length: Math.max(1, Math.floor(d / 40)) }, (_, i) => ({ u: (i * 37) % d, dir: i % 2 ? 1 : -1, c: CAR_COLS[(a + b + i) % CAR_COLS.length] })) });
      }
    }
    const pos = [],
      nor = [],
      col = [];
    const asph = new T.Color('#8a8478'),
      dash = new T.Color('#fff4d0');
    for (const r of roads) {
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i],
          b = r.pts[i + 1];
        const dx = b[0] - a[0],
          dz = b[2] - a[2],
          l = Math.hypot(dx, dz) || 1;
        const nx = (-dz / l) * 1.6,
          nz = (dx / l) * 1.6;
        const quad = (w, c, dy) => {
          for (const p of [
            [a[0] - nx * w, a[1] + dy, a[2] - nz * w],
            [b[0] + nx * w, b[1] + dy, b[2] + nz * w],
            [a[0] + nx * w, a[1] + dy, a[2] + nz * w],
            [a[0] - nx * w, a[1] + dy, a[2] - nz * w],
            [b[0] - nx * w, b[1] + dy, b[2] - nz * w],
            [b[0] + nx * w, b[1] + dy, b[2] + nz * w],
          ]) {
            pos.push(...p);
            nor.push(0, 1, 0);
            col.push(c.r, c.g, c.b);
          }
        };
        quad(1, asph, 0);
        if (i % 2 === 0) quad(0.08, dash, 0.02);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    roadMesh.geometry.dispose();
    roadMesh.geometry = g;
  }

  // ── warm light pools under street lamps after dusk ──
  const haloTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(cv);
  })();
  const haloMat = new T.MeshBasicMaterial({ color: '#ffc870', map: haloTex, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  const halos = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), haloMat, 420);
  halos.count = 0;
  halos.frustumCulled = false;
  halos.renderOrder = 4;
  scene.add(halos);

  // ── particles: puffs, sparks, coins ─────────────────
  const PN = 700;
  const partIM = instanced(merge([['lowball', [0, 0, 0], [1, 1, 1], 'tint']]), PN, null, false);
  const P = [];
  function burst(x, y, z, colors, n = 12, speed = 4, size = 0.25, grav = 9, up = 2, life = 0.9) {
    const cs = [].concat(colors);
    for (let i = 0; i < n; i++) {
      if (P.length > PN - 10) P.shift();
      const a = Math.random() * TAU,
        sp = speed * (0.35 + Math.random() * 0.65);
      P.push({ x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up + Math.random() * speed * 0.7, life: life * (0.6 + Math.random() * 0.6), s: size * (0.6 + Math.random() * 0.8), g: grav, c: cs[i % cs.length], max: 0 });
      P[P.length - 1].max = P[P.length - 1].life;
    }
  }
  const smoke = [];
  const smokeIM = instanced(merge([['ball', [0, 0, 0], [1, 1, 1], '#ffffff']]), 260, null, false);
  function puff(x, y, z, big = 1, col = '#ffffff') {
    if (smoke.length > 250) smoke.shift();
    smoke.push({ x, y, z, vx: (Math.random() - 0.5) * 0.6, vy: 2.2 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.6 + 0.4, t: 0, life: 1.5 + Math.random() * 0.5, s: (0.45 + Math.random() * 0.25) * big, c: col });
  }
  const coins = [];
  const coinIM = instanced(coinGeo(), 120, ink, false);
  function coinBurst(x, y, z, n) {
    for (let i = 0; i < Math.min(30, n); i++) {
      const a = Math.random() * TAU,
        sp = 2 + Math.random() * 3;
      if (coins.length > 115) coins.shift();
      coins.push({ x, y: y + 1, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 7 + Math.random() * 4, t: 0, life: 1.1 + Math.random() * 0.3, r: Math.random() * 6 });
    }
  }
  const rockets = [];
  function fireworks(x, y, z, n = 5) {
    for (let i = 0; i < n; i++) rockets.push({ x: x + (Math.random() - 0.5) * 16, y, z: z + (Math.random() - 0.5) * 16, vy: 22 + Math.random() * 6, t: -i * 0.28, fuse: 0.9 + Math.random() * 0.3, c: ['#ffd23f', '#ff5a7a', '#5ad0ff', '#9aff6a', '#ffffff', '#ff9a3a'][i % 6] });
  }

  // ── tilt-shift post ────────────────────────────────
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.46 }, uBand: { value: 0.26 }, uMax: { value: 3 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.9 : (uFocus - vUv.y) * 1.1;
        float r = uMax * smoothstep(uBand, uBand + 0.3, d);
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
        gl_FragColor = vec4(c.rgb * mix(0.84, 1.0, v), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new T.Scene();
  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), postMat));
  let post = true;

  // ── camera ─────────────────────────────────────────
  const cam = { x: STATIONS[0].x + 14, z: STATIONS[0].z - 6, d: 100, tx: null, tz: null, td: null, shake: 0, follow: -1 };
  const DMIN = 34,
    DMAX = 760;
  const v3 = new T.Vector3();
  // day → dusk → night → dawn: warm low sun, pink sky, then moonlight and glowing windows
  const SKY_DAY = new T.Color('#a8dcff'),
    SKY_DUSK = new T.Color('#f39a7a'),
    SKY_NIGHT = new T.Color('#2e3a66');
  const SUN_DAY = new T.Color('#ffe4b8'),
    SUN_DUSK = new T.Color('#ff9a5a'),
    SUN_NIGHT = new T.Color('#9ab4ff');
  const HEMI_DAY = new T.Color('#a6d8ff'),
    HEMI_NIGHT = new T.Color('#4a5aa8');
  const sunDir = SUN_DIR.clone();
  const tc = new T.Color();
  function dayLight(time) {
    const nk = nightK(time);
    const a = Math.min(1, nk * 2),
      b = Math.max(0, nk * 2 - 1);
    tc.copy(SKY_DAY).lerp(SKY_DUSK, a).lerp(SKY_NIGHT, b);
    scene.background.copy(tc);
    scene.fog.color.copy(tc);
    sun.color.copy(SUN_DAY).lerp(SUN_DUSK, a).lerp(SUN_NIGHT, b);
    sun.intensity = 3.6 - a * 1.2 - b * 1.85;
    hemi.color.copy(HEMI_DAY).lerp(HEMI_NIGHT, b);
    hemi.intensity = 0.36 - a * 0.06 + b * 0.02;
    rim.intensity = 1.0 + a * 0.4;
    scene.environmentIntensity = 0.34 - a * 0.08 - b * 0.16;
    sunDir.copy(SUN_DIR).lerp(new T.Vector3(-0.88, 0.3, 0.36), a * (1 - b)).normalize();
    shared.uNight.value = T.MathUtils.smoothstep(nk, 0.3, 0.85);
  }
  function placeCamera() {
    const k = T.MathUtils.clamp((cam.d - 40) / 500, 0, 1);
    const pitch = 0.86 + k * 0.5; // closer = more tilted, far = map-like
    const sh = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
    const ty = height(cam.x, cam.z) * (1 - k);
    camera.position.set(cam.x + sh, ty + Math.sin(pitch) * cam.d, cam.z + Math.cos(pitch) * cam.d + sh);
    camera.lookAt(cam.x, ty, cam.z);
    camera.near = Math.max(0.5, cam.d * 0.05);
    camera.far = cam.d * 4 + 400;
    camera.updateProjectionMatrix();
    scene.fog.near = cam.d * 1.6 + 60;
    scene.fog.far = cam.d * 4.5 + 250;
    // shadows follow the view, snapped to texels
    const ext = T.MathUtils.clamp(cam.d * 0.95, 34, 240);
    const sc = sun.shadow.camera;
    if (sc.right !== ext) {
      Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 600 });
      sc.updateProjectionMatrix();
    }
    const texel = (ext * 2) / 2048;
    const fx = Math.round(cam.x / texel) * texel,
      fz = Math.round((cam.z - cam.d * 0.15) / texel) * texel;
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + sunDir.x * 260, sunDir.y * 260, fz + sunDir.z * 260);
    rim.target.position.set(cam.x, 0, cam.z);
    rim.position.set(cam.x + 120, 60, cam.z - 160);
    postMat.uniforms.uBand.value = 0.22 + k * 0.4;
  }
  function clampCam() {
    cam.x = T.MathUtils.clamp(cam.x, BOUNDS.x0 + 10, BOUNDS.x1 - 10);
    cam.z = T.MathUtils.clamp(cam.z, BOUNDS.z0 + 10, BOUNDS.z1 + 40);
    cam.d = T.MathUtils.clamp(cam.d, DMIN, DMAX);
  }
  const ray = new T.Raycaster();
  const ndc = new T.Vector2();
  // screen → ground (marches the ray over the height field)
  function pick(sx, sy) {
    ndc.set((sx / canvas.clientWidth) * 2 - 1, -(sy / canvas.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin,
      d = ray.ray.direction;
    if (d.y > -0.01) return null;
    let t = (o.y - 60) / -d.y;
    if (t < 0) t = 0;
    const tEnd = (o.y + 6) / -d.y;
    const stepL = Math.max(0.5, cam.d / 120);
    let prev = null;
    for (; t < tEnd; t += stepL) {
      const x = o.x + d.x * t,
        y = o.y + d.y * t,
        z = o.z + d.z * t;
      const h = Math.max(height(x, z), WATER_Y);
      if (y <= h) {
        if (prev) {
          // refine between prev and t
          let a = prev,
            b = t;
          for (let i = 0; i < 8; i++) {
            const m = (a + b) / 2;
            const yy = o.y + d.y * m;
            if (yy <= Math.max(height(o.x + d.x * m, o.z + d.z * m), WATER_Y)) b = m;
            else a = m;
          }
          t = b;
        }
        return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
      }
      prev = t;
    }
    return null;
  }
  function project(x, y, z) {
    v3.set(x, y, z).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v3.y * 0.5 + 0.5) * canvas.clientHeight, behind: v3.z > 1 };
  }

  // ── sync from the rules ──
  let lastS = null;
  function rebuild(s, opts = {}) {
    lastS = s;
    syncPieces(s, !!opts.animate, opts.flip ?? -1);
    // rail grid for hiding trees and placing houses
    railGrid = new Map();
    for (const L of s.lines)
      if (L.path)
        for (const p of L.path.pts) {
          const key = Math.floor(p[0] / RAIL_CELL) * 10000 + Math.floor(p[1] / RAIL_CELL);
          if (!railGrid.has(key)) railGrid.set(key, []);
          railGrid.get(key).push(p);
        }
    // station platforms line up with the first line through them
    STATIONS.forEach((st, i) => {
      let frame = null;
      for (const L of s.lines) {
        const sp = (L.stops || []).find((x) => x.st === i);
        if (!sp) continue;
        const p = samplePath(L.path, sp.u);
        const yaw = Math.atan2(p.tx, p.tz);
        // platform on whichever side is further from the sign
        const nx = Math.cos(yaw),
          nz = -Math.sin(yaw);
        const sgx = st.x - 3.6 * K,
          sgz = st.z - 2.6 * K;
        const side = (sgx - st.x) * nx + (sgz - st.z) * nz > 0 ? -1 : 1;
        frame = { x: p.x, y: p.y, z: p.z, yaw, side, px: p.x + nx * 2.4 * K * side, pz: p.z + nz * 2.4 * K * side };
        break;
      }
      const sv = stView[i];
      const had = sv.frame;
      if (!frame && had) platformFor(i, null);
      else if (frame && (!had || Math.abs(had.x - frame.x) > 0.05 || Math.abs(had.yaw - frame.yaw) > 0.01)) {
        platformFor(i, frame);
        if (opts.animate) sv.pop = 0.001;
      }
    });
    occGrid = new Map();
    clearList = [];
    // the stations themselves keep a little clearing
    for (const st of STATIONS) occAdd(st.x - 3.6 * K, st.z - 2.6 * K, 4);
    for (let i = 0; i < STATIONS.length; i++) layoutTown(s, i, opts.pop === i ? shared.uTime.value + 0.15 : null);
    buildStreets();
    layoutScenery((o) => {
      if (nearRail(o.x, o.z, o.kind === 'flowers' || o.kind === 'tuft' ? 2.4 : o.kind === 'crops' ? 9 : 4.4)) return true;
      if (occHit(o.x, o.z, o.kind === 'tuft' || o.kind === 'pebble' || o.kind === 'flowers' ? 0.3 : o.kind === 'crops' ? 8 : 1.6)) return true;
      for (const st of STATIONS) if (Math.abs(o.x - st.x) < 12 && Math.abs(o.z - st.z) < 12) return true;
      if (o.kind !== 'tuft' && o.kind !== 'flowers' && o.kind !== 'pebble') for (const c of clearList) if (Math.abs(o.x - c[0]) < c[2] && Math.abs(o.z - c[1]) < c[2] && (o.x - c[0]) ** 2 + (o.z - c[1]) ** 2 < c[2] * c[2]) return true;
      return false;
    });
    buildNet(s);
    buildRoads(s);
  }
  function stageUp(s, i) {
    const st = STATIONS[i];
    fireworks(st.x, st.y + 2, st.z, 3 + s.stations[i].stage * 2);
    stView[i].bump = 1;
    // the new buildings pop in; grown towns push the trees back
    rebuild(s, { pop: i });
  }
  // ── per-frame ──
  const tmpQ = new T.Quaternion(),
    tmpE = new T.Euler();
  let clickAcc = 0;
  const onClick = { fn: null };
  function poseOf(L, u, dirSign) {
    const p = samplePath(L.path, u);
    return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.tx * dirSign, p.tz * dirSign), pitch: -Math.atan(p.ty) * dirSign, k: p.k, f: p.f };
  }
  function update(s, dt) {
    const t = (shared.uTime.value += dt);
    lastS = s;
    // ease towards a camera goal (used by "go there" moves)
    if (cam.tx != null) {
      const k = 1 - Math.exp(-dt * 3);
      cam.x += (cam.tx - cam.x) * k;
      cam.z += (cam.tz - cam.z) * k;
      if (cam.td != null) cam.d += (cam.td - cam.d) * k;
      if (Math.hypot(cam.tx - cam.x, cam.tz - cam.z) < 0.5 && (cam.td == null || Math.abs(cam.td - cam.d) < 0.5)) cam.tx = cam.tz = cam.td = null;
    }
    if (cam.follow >= 0 && s.lines[cam.follow] && s.lines[cam.follow].train) {
      const L = s.lines[cam.follow];
      const p = samplePath(L.path, L.train.u);
      const k = 1 - Math.exp(-dt * 2.5);
      cam.x += (p.x - cam.x) * k;
      cam.z += (p.z + 4 - cam.z) * k;
    }
    clampCam();
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
    dayLight(s.t);
    placeCamera();
    // reveal new rails with a ratchet
    for (const pv of revealQ) {
      const before = pv.rev;
      pv.rev = Math.min(pv.len + 3, pv.rev + dt * Math.max(46, pv.len / 0.9));
      pv.mat.userData.rev.value = pv.rev;
      clickAcc += pv.rev - before;
    }
    while (clickAcc > 3.6) {
      clickAcc -= 3.6;
      onClick.fn && onClick.fn();
    }
    revealQ = revealQ.filter((pv) => pv.rev < pv.len + 3);
    if (!revealQ.length) clickAcc = 0;

    // line ends
    endMarks.begin();
    for (const L of s.lines) {
      if (!L.path || L.closed) continue;
      for (const end of [0, 1]) {
        const P2 = L.path.pts[end ? L.path.pts.length - 1 : 0];
        const pul = 1 + Math.sin(t * 5 + end) * 0.12;
        endMarks.put(P2[0], P2[2] + 0.7, P2[1], 0, pul * (1 + cam.d / 160), L.col);
      }
    }
    endMarks.end();

    // network overlay fades in as you zoom out
    const zk = T.MathUtils.smoothstep(cam.d, 140, 320);
    netMat.uniforms.uA.value = zk * 0.95;
    netMat.uniforms.uW.value = cam.d * 0.006;
    netMesh.visible = zk > 0.01;

    // stations: bob, bump on growth
    STATIONS.forEach((st, i) => {
      const sv = stView[i];
      sv.bump = Math.max(0, sv.bump - dt * 1.6);
      const b = 1 + Math.sin(sv.bump * 9) * sv.bump * 0.25;
      sv.sign.scale.set(b, 1 / b, b);
      const lit = hl.includes(i);
      sv.ring.visible = !s.stations[i].served || lit;
      sv.ring.material.opacity = lit ? 0.95 : 0.5 + Math.sin(t * 3 + i) * 0.25;
      const rs = lit ? 1.15 + Math.sin(t * 12) * 0.12 : 1;
      sv.ring.scale.set(rs, 1, rs);
      if (sv.platform && sv.pop > 0) {
        sv.pop = Math.min(1, sv.pop + dt * 2.5);
        const e = elastic(sv.pop);
        sv.platform.scale.set(sv.frame.side * e * K, e * K, e * K);
        if (sv.pop >= 1) sv.pop = 0;
      }
    });

    // towns
    for (const k of bKinds) bMesh[k].begin();
    blades.begin();
    for (let i = 0; i < STATIONS.length; i++)
      for (const it of towns[i].items) {
        const age = t - it.born;
        if (age < 0) continue;
        const e = (age > 1 ? 1 : elastic(Math.min(1, age / 0.7))) * it.s;
        const sq = age < 0.7 ? 1 + Math.sin(age * 14) * (0.7 - age) * 0.35 : 1;
        const bob = it.bob ? Math.sin(t * 1.5 + it.x) * 0.12 : 0;
        bMesh[it.kind].put(it.x, it.y + bob, it.z, it.ry, e, it.col || '#ffffff', it.bob ? Math.sin(t + it.z) * 0.05 : 0, 0, e * sq);
        if (it.kind === 'windmill') blades.put(it.x + Math.sin(it.ry) * 2.4 * e, it.y + 9.4 * e, it.z + Math.cos(it.ry) * 2.4 * e, it.ry, e, null, 0, t * 1.1 + it.x);
        // chimney smoke drifts up from houses near the camera
        const ch = CHIMNEY[it.kind];
        if (ch && age > 1 && Math.random() < dt * 0.5 && Math.abs(it.x - cam.x) < cam.d && Math.abs(it.z - cam.z) < cam.d) {
          const c = Math.cos(it.ry),
            sn = Math.sin(it.ry);
          puff(it.x + ch[0] * c + ch[2] * sn, it.y + ch[1], it.z - ch[0] * sn + ch[2] * c, 0.7, '#f4f0ea');
        }
      }
    for (const k of bKinds) bMesh[k].end();
    blades.end();
    // lamps throw warm pools of light at night
    const nl = shared.uNight.value;
    haloMat.opacity = nl * 0.75;
    if (nl > 0.01) {
      let hn = 0;
      for (let i = 0; i < STATIONS.length && hn < 420; i++)
        for (const it of towns[i].items) {
          if (hn >= 420) break;
          const big = it.kind === 'lamp' ? 9 : it.kind === 'fountain' || it.kind === 'clock' ? 16 : it.kind === 'cottage' || it.kind === 'cottage2' || it.kind === 'townhouse' || it.kind === 'chalet' || it.kind === 'adobe' || it.kind === 'lodge' ? 10 : 0;
          if (!big) continue;
          const fx = it.kind === 'lamp' ? Math.cos(it.ry) * 0.7 : Math.sin(it.ry) * 3.5,
            fz = it.kind === 'lamp' ? -Math.sin(it.ry) * 0.7 : Math.cos(it.ry) * 3.5;
          dmy.position.set(it.x + fx, it.y + 0.15, it.z + fz);
          dmy.rotation.set(0, 0, 0);
          dmy.scale.set(big, 1, big);
          dmy.updateMatrix();
          halos.setMatrixAt(hn++, dmy.matrix);
        }
      halos.count = hn;
      halos.instanceMatrix.needsUpdate = true;
    } else halos.count = 0;

    // cars on roads
    carsIM.begin();
    for (const r of roads)
      for (const c of r.cars) {
        c.u += c.dir * dt * 6;
        if (c.u > r.len) (c.u = r.len), (c.dir = -1);
        if (c.u < 0) (c.u = 0), (c.dir = 1);
        const f = c.u / 2,
          i0 = Math.min(r.pts.length - 2, Math.floor(f)),
          ft = f - i0;
        const a = r.pts[i0],
          b = r.pts[i0 + 1];
        const side = c.dir > 0 ? 0.7 : -0.7;
        const dx = b[0] - a[0],
          dz = b[2] - a[2],
          l = Math.hypot(dx, dz) || 1;
        carsIM.put(a[0] + dx * ft - (dz / l) * side, a[1] + (b[1] - a[1]) * ft, a[2] + dz * ft + (dx / l) * side, Math.atan2(dx * c.dir, dz * c.dir), 1.5, c.c);
      }
    carsIM.end();

    // cows
    cowsIM.begin();
    for (const h of s.herds) {
      for (let k = 0; k < h.n; k++) {
        const a = k * 2.3 + h.id,
          r = k ? 2.8 + (k % 2) * 1.4 : 0;
        const x = h.x + Math.cos(a) * r,
          z = h.z + Math.sin(a) * r;
        const moving = h.state === 'walk' || h.state === 'leave';
        const face = moving ? Math.atan2(h.tx - h.x, h.tz - h.z) : a + Math.sin(t * 0.3 + k) * 0.8;
        const hop = moving ? Math.abs(Math.sin(t * 9 + k)) * 0.25 : h.state === 'block' ? Math.abs(Math.sin(t * 3 + k)) * 0.1 : 0;
        cowsIM.put(x, height(x, z) + hop, z, face, 2.0, null, h.state === 'graze' ? 0.12 : 0);
      }
    }
    cowsIM.end();
    boulders.begin();
    for (const r of s.rocks) {
      const sh = r.shake ? Math.sin(t * 40) * r.shake * 0.2 : 0;
      r.shake = Math.max(0, (r.shake || 0) - dt * 3);
      boulders.put(r.x + sh, r.y, r.z, r.id, (0.7 + r.hp * 0.22) * K);
    }
    boulders.end();

    // trains + riders
    bodies.begin();
    hats.begin();
    s.lines.forEach((L, li) => {
      const tv = trains[li];
      const tr = L.train;
      if (!tr || !L.path) {
        tv.g.visible = false;
        return;
      }
      tv.g.visible = true;
      const nC = cars(s);
      const Lt = Math.min(trainLen(s), L.path.len);
      const offs = [CFG.LOCO / 2];
      for (let k = 0; k < nC; k++) offs.push(CFG.LOCO + CFG.CAR * (k + 0.5));
      const poses = offs.map((o) => poseOf(L, tr.u - tr.dir * o, tr.dir));
      // turning round at a terminus: spin the whole train about its middle
      if (tr.state === 'turn') {
        const k = T.MathUtils.smoothstep(1 - tr.t / 0.75, 0, 1);
        const mid = poseOf(L, tr.u - (tr.dir * Lt) / 2, tr.dir);
        for (const p of poses) {
          const dx = p.x - mid.x,
            dz = p.z - mid.z;
          const a = Math.PI * k;
          p.x = mid.x + dx * Math.cos(a) + dz * Math.sin(a);
          p.z = mid.z - dx * Math.sin(a) + dz * Math.cos(a);
          p.yaw += a;
          p.y += Math.sin(Math.PI * k) * 0.8;
        }
      }
      const meshes = [tv.loco, ...tv.wagons];
      const derailK = tr.state === 'derail' ? tr.t : 0;
      tv.wheel.value = tr.roll / (0.5 * K);
      tv.bell = Math.max(0, (tv.bell || 0) - dt * 1.5);
      meshes.forEach((m, k) => {
        if (k > nC) {
          m.visible = false;
          return;
        }
        m.visible = true;
        const p = poses[k];
        let roll = 0,
          lift = 0,
          sideX = 0;
        if (tr.state === 'derail') {
          // tumble for the first second, lie there, then hop back up
          const el = 3.4 - tr.t;
          const tip = tv.tipSide || 1;
          const k2 = Math.min(1, el / (0.5 + k * 0.12));
          roll = tip * (Math.PI / 2) * elasticOut(k2) * (k % 2 ? 0.8 : 1);
          sideX = tip * k2 * (1.2 + k * 0.3);
          lift = Math.sin(Math.min(1, el * 2) * Math.PI) * 0.8;
          if (tr.t < 0.5) {
            const r2 = tr.t / 0.5;
            roll *= r2;
            sideX *= r2;
            lift = Math.sin((1 - r2) * Math.PI) * 1.2;
          }
        }
        const bob = tr.v > 0.5 ? Math.sin(tr.roll * 3.1 + k) * 0.035 : 0;
        const cx = Math.cos(p.yaw),
          sz = -Math.sin(p.yaw);
        m.position.set(p.x + cx * sideX * K, p.y + 0.2 + lift * K + bob, p.z + sz * sideX * K);
        tmpE.set(p.pitch, p.yaw, roll, 'YXZ');
        m.quaternion.setFromEuler(tmpE);
        // squash when boosting / puff
        const sq = k === 0 ? 1 + Math.sin(t * 18) * 0.015 * Math.min(1, tr.v / 6) + Math.sin(t * 40) * 0.05 * tv.bell : 1;
        m.scale.set(K, K * sq, K);
      });
      void derailK;
      // chimney smoke synced to the chuffs
      const lp = poses[0];
      const chimney = [lp.x + Math.sin(lp.yaw) * 1.25 * K, lp.y + 2.85 * K, lp.z + Math.cos(lp.yaw) * 1.25 * K];
      if (tv.bell > 0.3 && Math.random() < dt * 25) puff(lp.x + Math.sin(lp.yaw) * -0.2 * K, lp.y + 2.4 * K, lp.z + Math.cos(lp.yaw) * -0.2 * K, 0.45, '#ffffff');
      if (tr.state !== 'derail') {
        tv.chuff += tr.v * dt;
        const every = 1.6;
        if (tv.chuff > every || (tr.v < 0.2 && Math.random() < dt * 1.2)) {
          tv.chuff = 0;
          puff(chimney[0], chimney[1], chimney[2], (tr.boost > 0 ? 1.4 : 1) * 1.15);
          if (tr.v > 0.5) tv.onChuff && tv.onChuff(tr.v);
        }
      } else if (Math.random() < dt * 3) puff(chimney[0] + (Math.random() - 0.5) * 3, lp.y + 1, chimney[2], 0.9, '#e8e0d8');
      // riders in seats (the open wagons show their hats)
      let seat = 0;
      const shown = Math.max(0, tr.pax.length - tv.hiddenSeats);
      for (let k = 0; k < nC && tr.state !== 'derail'; k++) {
        const p = poses[k + 1];
        const cy = Math.cos(p.yaw),
          sy = Math.sin(p.yaw);
        for (const sp of SEATS) {
          if (seat >= shown) break;
          const x = p.x + (sp[0] * cy + sp[2] * sy) * K,
            z = p.z + (-sp[0] * sy + sp[2] * cy) * K;
          const hop = tr.v < 0.3 ? 0 : Math.abs(Math.sin(t * 6 + seat)) * 0.06;
          person(x, p.y + 0.2 + 0.42 * K + hop, z, p.yaw, tr.pax[seat], seat + li * 3, 0.95);
          seat++;
        }
      }
      tv.seatPoses = poses;
    });

    // station queues
    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i],
        q = s.stations[i].queue;
      const f = stView[i].frame;
      for (let k = 0; k < q.length; k++) {
        let x, z, ry;
        if (f) {
          const along = (-3.4 + (k % 9) * 0.85) * K,
            out = (1.8 + Math.floor(k / 9) * 0.8) * K;
          const sy = Math.sin(f.yaw),
            cy = Math.cos(f.yaw);
          x = f.x + sy * along + cy * out * f.side;
          z = f.z + cy * along - sy * out * f.side;
          ry = f.yaw - (Math.PI / 2) * f.side;
        } else {
          const a = k * 1.1 + i;
          x = st.x + (-3.6 + 1.6 + Math.cos(a) * (1.2 + k * 0.25)) * K;
          z = st.z + (-2.6 + 1.6 + Math.sin(a) * (1.2 + k * 0.25)) * K;
          ry = Math.atan2(st.x - x, st.z - z);
        }
        // a long queue gets impatient: hopping on the spot, little sweat drops
        const cross = q.length >= 6 && k >= 2;
        const wait = cross ? Math.abs(Math.sin(t * 7 + k * 1.3 + i)) * 0.45 : Math.max(0, Math.sin(t * 2.2 + k * 1.7 + i)) * 0.12;
        const py = (f ? f.y + 0.64 * K : height(x, z)) + wait;
        person(x, py, z, ry + (cross ? Math.sin(t * 5 + k) * 0.3 : 0), q[k], k + i);
        if (cross && Math.random() < dt * 0.35 && Math.abs(x - cam.x) < cam.d * 0.8) burst(x, py + 2.3, z, ['#7ad8ff', '#bfeaff'], 2, 1.2, 0.16, 6, 1.5, 0.5);
      }
    }
    // hoppers
    for (let i = hoppers.length - 1; i >= 0; i--) {
      const h = hoppers[i];
      h.t += dt;
      if (h.t < 0) continue;
      const k = Math.min(1, h.t / h.dur);
      let x, y, z;
      if (h.kind === 'fly') {
        h.vy -= 18 * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.z += h.vz * dt;
        const gh = height(h.x, h.z);
        if (h.y < gh) (h.y = gh), (h.vy = Math.abs(h.vy) * 0.45), (h.vx *= 0.6), (h.vz *= 0.6);
        x = h.x;
        y = h.y;
        z = h.z;
        h.spin += dt * 10;
      } else {
        x = h.a[0] + (h.b[0] - h.a[0]) * k;
        z = h.a[2] + (h.b[2] - h.a[2]) * k;
        y = h.a[1] + (h.b[1] - h.a[1]) * k + Math.sin(k * Math.PI) * (h.kind === 'off' ? 2.4 : 1.4);
        if (h.kind === 'off' && k >= 1) y += Math.abs(Math.sin((h.t - h.dur) * 12)) * 0.5;
      }
      const sc = h.kind === 'off' && k >= 1 ? Math.max(0, 1 - (h.t - h.dur) / 0.5) : 1;
      person(x, y, z, h.ry + (h.kind === 'fly' ? h.spin : 0), h.dest, h.k, sc, h.kind === 'fly' ? h.spin * 0.7 : 0);
      if (h.kind === 'on' && k >= 1) {
        const tv = trains[h.li];
        tv.hiddenSeats = Math.max(0, tv.hiddenSeats - 1);
        hoppers.splice(i, 1);
      } else if ((h.kind === 'off' && h.t > h.dur + 0.5) || (h.kind === 'fly' && h.t > h.dur)) hoppers.splice(i, 1);
    }
    bodies.end();
    hats.end();

    // particles
    partIM.begin();
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.life -= dt;
      if (p.life <= 0) {
        P.splice(i, 1);
        continue;
      }
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      partIM.put(p.x, p.y, p.z, 0, p.s * Math.min(1, p.life / (p.max * 0.4)), p.c);
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      if (r.t < 0) continue;
      if (r.t < r.fuse) {
        r.y += r.vy * dt;
        r.vy -= 12 * dt;
        partIM.put(r.x, r.y, r.z, 0, 0.45, '#fff6c0');
        if (Math.random() < 0.6) burst(r.x, r.y, r.z, ['#ffd23f', '#ffffff'], 1, 0.6, 0.18, 2, -1, 0.4);
      } else {
        burst(r.x, r.y, r.z, [r.c, r.c, '#ffffff'], 46, 13, 0.42, 3.5, 0, 1.4);
        rockets.splice(i, 1);
        onBoom.fn && onBoom.fn();
      }
    }
    partIM.end();
    smokeIM.begin();
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.t += dt;
      if (p.t > p.life) {
        smoke.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= 1 - dt * 0.8;
      const k = p.t / p.life;
      const sc = p.s * (0.6 + k * 2.2) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      smokeIM.put(p.x, p.y, p.z, 0, sc, null);
    }
    smokeIM.end();
    coinIM.begin();
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.t += dt;
      if (c.t > c.life) {
        coins.splice(i, 1);
        continue;
      }
      c.vy -= 16 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.r += dt * 12;
      const sc = c.t > c.life - 0.25 ? (c.life - c.t) / 0.25 : 1;
      coinIM.put(c.x, c.y, c.z, c.r, sc * 1.3);
    }
    coinIM.end();
  }
  const onBoom = { fn: null };
  function elastic(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return Math.pow(2, -10 * x) * Math.sin(((x * 10 - 0.75) * TAU) / 3) + 1;
  }
  function elasticOut(x) {
    return x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) + Math.sin(x * Math.PI) * 0.15;
  }

  // ── events from the rules → effects ──
  function fx(e, s) {
    const st = e.st != null ? STATIONS[e.st] : null;
    switch (e.type) {
      case 'arrive': {
        const L = s.lines[e.li],
          tv = trains[e.li];
        const f = stView[e.st].frame;
        const poses = tv.seatPoses || [];
        const plat = (k) => {
          if (!f) return [st.x, st.y + 0.6, st.z];
          const along = (-3.4 + (k % 9) * 0.85) * K;
          return [f.x + Math.sin(f.yaw) * along + Math.cos(f.yaw) * 1.8 * K * f.side, f.y + 0.64 * K, f.z + Math.cos(f.yaw) * along - Math.sin(f.yaw) * 1.8 * K * f.side];
        };
        const seatPos = (k) => {
          const p = poses[1 + Math.floor(k / 6)] || poses[0];
          if (!p) return [st.x, st.y + 1, st.z];
          const sp = SEATS[k % 6];
          const cy = Math.cos(p.yaw),
            sy = Math.sin(p.yaw);
          return [p.x + (sp[0] * cy + sp[2] * sy) * K, p.y + 0.2 + 0.42 * K, p.z + (-sp[0] * sy + sp[2] * cy) * K];
        };
        // getting off: hop out, cheer, shrink away
        (e.offTypes || []).forEach((d, k) => {
          const a = seatPos(L.train.pax.length + k);
          const b = plat(k + 2);
          b[0] += (Math.random() - 0.5) * 2;
          hoppers.push({ kind: 'off', a, b, t: -k * 0.08, dur: 0.4, dest: d, k: k + 5, ry: f ? f.yaw : 0 });
        });
        // getting on: from the platform into the seats
        if (e.on) {
          tv.hiddenSeats += e.on;
          const n0 = L.train.pax.length - e.on;
          for (let k = 0; k < e.on; k++) {
            const a = plat(k);
            const b = seatPos(n0 + k);
            hoppers.push({ kind: 'on', a, b, t: -k * 0.09, dur: 0.36, dest: L.train.pax[n0 + k], k: n0 + k + e.li * 3, ry: f ? f.yaw : 0, li: e.li });
          }
        }
        if (e.coins) {
          coinBurst(st.x, st.y + 1, st.z, Math.min(30, 4 + e.off * 2 + e.combo));
          burst(st.x, st.y + 2.5, st.z, ['#ffd23f', '#ffffff', TYPES[st.type].col], 18 + e.combo * 3, 6, 0.3, 9, 6);
          stView[e.st].bump = Math.max(stView[e.st].bump, 0.6);
        }
        if (e.lap) fireworks(st.x, st.y + 2, st.z, 3);
        break;
      }
      case 'derail': {
        const tv = trains[e.li];
        tv.tipSide = Math.random() < 0.5 ? -1 : 1;
        cam.shake = 1.2;
        burst(e.x, e.y + 1, e.z, ['#c8b8a0', '#ffffff', '#8a7a68'], 40, 8, 0.45, 9, 5);
        burst(e.x, e.y + 1.5, e.z, ['#ffd23f', '#ff8a3a'], 16, 6, 0.22, 9, 6);
        // passengers bounce out comically… and climb back in when the train is up again
        const poses = tv.seatPoses || [];
        tv.hiddenSeats = e.lost;
        for (let k = 0; k < e.lost; k++) {
          const p = poses[1 + Math.floor(k / 6)] || poses[0] || { x: e.x, y: e.y, z: e.z };
          const a = Math.random() * TAU;
          hoppers.push({ kind: 'fly', li: e.li, x: p.x, y: p.y + 2, z: p.z, vx: Math.cos(a) * (4 + Math.random() * 5), vz: Math.sin(a) * (4 + Math.random() * 5), vy: 9 + Math.random() * 6, t: 0, dur: 9, dest: e.lostTypes ? e.lostTypes[k] : 'home', k, ry: a, spin: 0, seat: k });
        }
        break;
      }
      case 'stage':
        stageUp(s, e.st);
        break;
      case 'rerail': {
        const tv = trains[e.li];
        const poses = tv.seatPoses || [];
        hoppers.forEach((h) => {
          if (h.kind !== 'fly' || h.li !== e.li) return;
          const p = poses[1 + Math.floor(h.seat / 6)] || poses[0];
          if (!p) return;
          const sp = SEATS[h.seat % 6];
          const cy = Math.cos(p.yaw),
            sy = Math.sin(p.yaw);
          Object.assign(h, { kind: 'on', a: [h.x, h.y, h.z], b: [p.x + (sp[0] * cy + sp[2] * sy) * K, p.y + 0.2 + 0.42 * K, p.z + (-sp[0] * sy + sp[2] * cy) * K], t: -h.seat * 0.05, dur: 0.45, ry: p.yaw });
        });
        break;
      }
      case 'rockfall':
        burst(e.x, e.y + 6, e.z, ['#a0a0aa', '#c8c0b4', '#ffffff'], 30, 5, 0.4, 12, 2);
        break;
      case 'rockHit': {
        const r = s.rocks.find((o) => o.id === e.id);
        if (r) r.shake = 1;
        burst(e.x, e.y + 1, e.z, ['#a0a0aa', '#ffffff', '#ffd23f'], 14, 6, 0.3, 12, 5);
        break;
      }
      case 'rockGone':
        burst(e.x, e.y + 1, e.z, ['#a0a0aa', '#c8c0b4', '#ffd23f', '#ffffff'], 40, 9, 0.38, 12, 7);
        coinBurst(e.x, e.y, e.z, 4);
        break;
      case 'shoo':
        burst(e.x, height(e.x, e.z) + 1, e.z, ['#ffffff', '#ffb0b8'], 16, 5, 0.3, 8, 4);
        break;
      case 'build': {
        cam.shake = Math.max(cam.shake, 0.25);
        break;
      }
      case 'toot': {
        trains[e.li].bell = 1;
        const L = s.lines[e.li];
        if (L.train) {
          const p = samplePath(L.path, L.train.u);
          for (let i = 0; i < 4; i++) puff(p.x, p.y + 3, p.z, 1.6);
          burst(p.x, p.y + 2, p.z, ['#ffffff', '#fff6b0'], 10, 4, 0.25, 4, 3);
        }
        break;
      }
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
    postMat.uniforms.uMax.value = 2.6 * pr;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 54 : 38;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  function setQuality(q) {
    qual = q;
    renderer.shadowMap.enabled = q > 0.7;
    post = q > 0.65;
    resize();
  }
  return {
    renderer,
    camera,
    cam,
    update,
    render,
    fx,
    rebuild,
    setPreview,
    setQuality,
    resize,
    project,
    pick,
    burst,
    fireworks,
    coinBurst,
    trains,
    onClick,
    onBoom,
    stView,
    towns,
    place() {
      clampCam();
      placeCamera();
    },
    pan(dx, dz) {
      cam.x += dx;
      cam.z += dz;
      cam.tx = cam.tz = cam.td = null;
      clampCam();
    },
    zoom(f, ax, az) {
      const d0 = cam.d;
      cam.d = T.MathUtils.clamp(cam.d * f, DMIN, DMAX);
      if (ax != null) {
        const k = 1 - cam.d / d0;
        cam.x += (ax - cam.x) * k;
        cam.z += (az - cam.z) * k;
      }
      cam.tx = cam.tz = cam.td = null;
      clampCam();
    },
    goTo(x, z, d = null) {
      cam.tx = x;
      cam.tz = z;
      cam.td = d;
    },
    get qualityPost() {
      return post;
    },
  };
}
