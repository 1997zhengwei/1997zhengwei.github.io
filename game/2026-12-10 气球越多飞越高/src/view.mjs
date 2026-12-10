// 气球越多飞越高 — the 3D toy town and the sky above it. Loopit look: NeutralToneMapping,
// sky IBL, warm key + sky fill + cool rim, soft shadows, toy materials with ink outlines,
// tilt-shift post. Every balloon in the world (yours, loose ones, tied ones, stalls, kids,
// friends) is one instanced draw; strings are a second one.
import * as T from 'three';
import { TAU, BOUND, COLS, LAYERS, MOON, CLOUDS, STORMS, LIFTS, LIFT, SOLIDS, TREES, SOFTS, STALLS, SPOTS, STARS, FRIENDS, BIRDS, VANES, KITES, BRANCHES, KIDS, liftPos, placeOf, kitePos, bunchC, bunchR, surfaceBelow, ceilOf, remOf } from './rules.mjs';
import { merge, toyMaterial, outlineMaterial, surfaceMaterial, heroMaterial, TINT } from './models.mjs';
import * as M from './things.mjs';

const SUN_DIR = new T.Vector3(-0.5, 0.78, 0.42).normalize();
const SOFT_TAG = '/* BT_SOFT */';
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
// sky by altitude: [y, zenith, horizon, sun colour, sun intensity, hemi sky, hemi ground]
const SKY = [
  [0, '#4fa8f2', '#d4efff', '#fff0d0', 3.1, '#a6dcff', '#9ccf62'],
  [50, '#3f9cf0', '#dff4ff', '#fff4dc', 3.2, '#b0e2ff', '#cfe0ff'],
  [110, '#3a86e2', '#cfe6ff', '#fff6e4', 3.3, '#b8dcff', '#e0e8ff'],
  [160, '#4a62d0', '#a8c0ff', '#fff0e8', 3.3, '#b0c4ff', '#d0d8ff'],
  [205, '#262a78', '#6a70c8', '#f4f0ff', 3.0, '#8a90e0', '#b8b0f0'],
  [250, '#0b0f2e', '#33367c', '#f0f0ff', 2.8, '#6a70c8', '#8a80d0'],
];

export function createView(canvas) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2),
    qual = 1;
  const scene = new T.Scene();
  scene.fog = new T.Fog('#d4efff', 90, 330);
  const camera = new T.PerspectiveCamera(50, 1, 0.3, 1400);
  const shared = { uTime: { value: 0 } };
  // ── sky dome (follows the camera) with stars that come out near space ──
  const skyU = { uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uStar: { value: 0 }, uTime: shared.uTime };
  const skyDome = new T.Mesh(
    new T.SphereGeometry(1000, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform float uStar; uniform float uTime; varying vec3 vD;
        float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){ vec3 d = normalize(vD);
          float k = pow(clamp(d.y * 0.5 + 0.5, 0.0, 1.0), 1.6);
          vec3 c = mix(uHor, uTop, smoothstep(0.42, 1.0, k));
          c = mix(c, uHor * 1.04, smoothstep(0.5, 0.0, abs(d.y)) * 0.35);
          if (uStar > 0.0) {
            vec3 q = floor(d * 160.0);
            float s = h(q);
            float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 40.0);
            c += vec3(1.0, 0.95, 0.85) * step(0.993, s) * uStar * tw * smoothstep(-0.2, 0.3, d.y);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);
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
            vec3 top = vec3(0.13,0.55,0.95), hor = vec3(0.82,0.94,1.0), gnd = vec3(0.62,0.78,0.5);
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
  const sun = new T.DirectionalLight('#fff0d0', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 0.72;
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 200 });
  const rim = new T.DirectionalLight('#cfe4ff', 1.0);
  const hemi = new T.HemisphereLight('#a6dcff', '#9ccf62', 0.5);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const birdMat = toyMaterial(shared, 15);
  const ink = outlineMaterial(shared, 0.05);
  const inkThin = outlineMaterial(shared, 0.03);
  const inkBig = outlineMaterial(shared, 0.1);
  const inkBird = outlineMaterial(shared, 0.04, '#26303a', 15);
  const inkCloud = outlineMaterial(shared, 0.035, '#9ab4d8');
  const hero = heroMaterial();
  const geoCache = new Map();
  const geo = (key, fn) => {
    if (!geoCache.has(key)) geoCache.set(key, merge(fn()));
    return geoCache.get(key);
  };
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
  function scatter(g, list, line = ink, cast = true) {
    const mesh = new T.InstancedMesh(g, toy, Math.max(1, list.length));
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
    scene.add(mesh);
    if (line) {
      const o = new T.InstancedMesh(g, line, Math.max(1, list.length));
      o.instanceMatrix = mesh.instanceMatrix;
      o.count = list.length;
      scene.add(o);
    }
    return mesh;
  }
  // big things between the camera and you fade out
  const fadeables = [];
  function fadeable(group) {
    group.traverse((m) => {
      if (m.isMesh && m.material === toy) {
        m.material = toy.clone();
        m.material.onBeforeCompile = toy.onBeforeCompile;
        m.material.customProgramCacheKey = () => 'toyfade';
        m.material.transparent = true;
        fadeables.push({ m, root: group, k: 1 });
      }
    });
  }

  // ── ground: grass, roads, pavements, the plaza, the farm (all in the shader) ──
  {
    const g = new T.PlaneGeometry(BOUND * 2 + 160, BOUND * 2 + 160, 40, 40).rotateX(-Math.PI / 2);
    const gm = surfaceMaterial(shared, 0.08, 0.4);
    const base = gm.onBeforeCompile;
    gm.onBeforeCompile = (sh) => {
      base(sh);
      sh.fragmentShader = sh.fragmentShader.replace(
        'diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;',
        `float xx = vWP.x, zz = vWP.z;
        vec3 grassA = vec3(0.47, 0.76, 0.33), grassB = vec3(0.40, 0.69, 0.29);
        float gn = vn(vec3(xx, 0.0, zz) * 0.18) * 0.6 + vn(vec3(xx, 0.0, zz) * 0.6 + 3.0) * 0.4;
        vec3 c = mix(grassA, grassB, smoothstep(0.35, 0.7, gn));
        float startLawn = 1.0 - smoothstep(7.0, 18.0, length(vec2(xx, zz - 21.0)));
        c = mix(c, vec3(0.58,0.78,0.40), startLawn * 0.65);
        // little flowers and clover dots
        float fl = vn(vec3(xx, 0.0, zz) * 3.1);
        c = mix(c, vec3(1.0, 0.95, 0.7), smoothstep(0.86, 0.9, fl) * 0.6 * fw * (1.0 - 0.82 * startLawn));
        c = mix(c, vec3(0.33, 0.62, 0.25), smoothstep(0.2, 0.15, fl) * 0.5 * (1.0 - 0.82 * startLawn));
        // The kennel leaves a little sandstone pad behind when it departs.
        vec2 kennel = abs(vec2(xx + 4.6, zz - 20.5)) - vec2(1.5, 1.45);
        float pad = length(max(kennel, 0.0)) + min(max(kennel.x, kennel.y), 0.0);
        c = mix(c, vec3(0.77, 0.62, 0.43), 1.0 - smoothstep(0.17, 0.23, pad));
        c = mix(c, vec3(0.90, 0.79, 0.60), 1.0 - smoothstep(0.04, 0.10, pad));
        // farm field: ploughed rows
        if (xx < -33.0 && zz > -4.0 && zz < 36.0) c = mix(vec3(0.62, 0.46, 0.3), vec3(0.5, 0.36, 0.24), step(0.5, fract(xx * 0.5))) * (0.95 + gn * 0.1);
        // plaza: round paving
        float pr = length(vec2(xx, zz + 3.0));
        if (pr < 10.5) {
          float ring = fract(pr * 0.8);
          float seg = fract(atan(zz + 3.0, xx) * 3.0 + floor(pr * 0.8) * 0.37);
          float jt = max(smoothstep(0.92, 0.97, ring), smoothstep(0.94, 0.99, seg));
          c = mix(vec3(0.93, 0.87, 0.77), vec3(0.86, 0.78, 0.66), step(0.5, fract(floor(pr * 0.8) * 0.5)));
          c = mix(c, vec3(0.7, 0.62, 0.52), jt * fw);
          c = mix(c, vec3(0.82, 0.74, 0.62), smoothstep(10.0, 10.5, pr));
        }
        // roads with pavements: main street (along x) and the cross street (along z), a back lane
        float dz = abs(zz - 13.0), dx = abs(xx), db = abs(zz + 20.0);
        bool cross = zz < 15.6 && zz > -60.0;
        float pave = 0.0, road = 0.0, line = 0.0;
        if (dz < 4.3) { if (dz < 2.6) { road = 1.0; line = step(abs(zz - 13.0), 0.12) * step(0.5, fract(xx * 0.25)); } else pave = 1.0; }
        if (cross && dx < 4.0 && pr > 10.5) { if (dx < 2.6) { road = 1.0; line = max(line, step(dx, 0.12) * step(0.5, fract(zz * 0.25)) * step(4.3, dz)); } else if (road < 0.5) pave = 1.0; }
        if (db < 3.4 && abs(xx) < 46.0) { if (db < 2.0) road = 1.0; else if (road < 0.5) pave = 1.0; }
        if (pave > 0.5 && road < 0.5) {
          vec2 tq = vec2(xx, zz) * 1.2;
          vec2 tf = abs(fract(tq) - 0.5);
          c = mix(vec3(0.95, 0.89, 0.8), vec3(0.78, 0.7, 0.6), (1.0 - smoothstep(0.44, 0.48, max(tf.x, tf.y))) * 0.0 + smoothstep(0.44, 0.49, max(tf.x, tf.y)) * fw * 0.8);
        }
        if (road > 0.5) {
          c = vec3(0.42, 0.45, 0.52) * (0.94 + gn * 0.12);
          c = mix(c, vec3(1.0, 0.96, 0.82), line * (1.0 - 0.65 * startLawn));
        }
        // kerbs
        float kb = max(step(abs(dz - 2.6), 0.14) * step(-60.0, zz), 0.0);
        if (dz < 4.3 && kb > 0.5) c = vec3(0.86, 0.84, 0.82);
        diffuseColor.rgb = c * (1.0 + (n - 0.5) * uAmt * 2.0);`,
      );
    };
    const m = new T.Mesh(g, gm);
    m.receiveShadow = true;
    scene.add(m);
  }

  // ── fixed buildings, trees, street furniture ──
  const STATIC_GEO = {
    barn: () => M.barnParts(),
    station: () => M.stationParts(),
    shopA: () => M.shopParts(6.8, 6.4, 7.2, '#bfe4c8', '#3fa4ff', '#5a8ad8'),
    shopB: () => M.shopParts(6.4, 6, 6.6, '#ffd8e4', '#ff5a7a', '#c8506a'),
    cafe: () => M.shopParts(7.2, 6.8, 6.2, '#fff0c8', '#2fa85a'),
    flats: () => M.flatsParts(),
    tower2: () => M.waterTower(),
  };
  const statics = [];
  for (const o of SOLIDS) {
    const m = add(geo('s' + o.id, STATIC_GEO[o.id]), o.x, 0, o.z, inkBig);
    statics.push(m);
    fadeable(m);
  }
  const foregroundTrees = [];
  for (const t of TREES) {
    const tips = t.oak ? BRANCHES.filter((b) => Math.hypot(b.x - t.x, b.z - t.z) < t.r + 2) : [];
    const m = add(merge(t.oak ? M.oakParts(t, tips) : M.roundTreeParts(t)), t.x, 0, t.z, inkBig);
    fadeable(m);
    if (t.z > 30 && Math.abs(t.x) < 16) foregroundTrees.push(m);
  }
  for (const o of SOFTS) {
    if (o.id === 'awning') continue;
    add(geo(o.id.slice(0, 4), () => (o.id.startsWith('hay') ? M.hayParts() : M.trampolineParts())), o.x, 0, o.z, ink).scale.set(o.r, o.id.startsWith('hay') ? o.h / 1.25 : 1, o.r);
  }
  scatter(
    geo('lamp', M.lampParts),
    [-30, -20, -10, 10, 20, 30, 40, -40].flatMap((x) => [
      { x, z: 9.2 },
      { x: x + 5, z: 16.8 },
    ]),
  );
  scatter(
    geo('fence', M.fenceParts),
    [...Array(24)].flatMap((_, i) => {
      const x = -56 + i * 2.1;
      return x > -33 && x < 33 ? [] : [{ x, z: 34.5 }];
    }).concat([...Array(16)].map((_, i) => ({ x: -33.5, z: -2 + i * 2.1, r: Math.PI / 2 }))),
  );
  scatter(geo('post', M.postParts), SPOTS.filter((o) => o.post).map((o) => ({ x: o.x, z: o.z })), inkThin);
  scatter(geo('bed', M.flowerBed), [{ x: -8, z: 4 }, { x: 8, z: 4.4 }, { x: -9, z: -10 }, { x: 9, z: -12 }, { x: 30, z: 30 }, { x: -24, z: 30 }].map((o, i) => ({ ...o, r: i * 0.7 })));

  // ── liftables (each its own group so it can float away) ──
  const LGEO = {
    doghouse: M.doghouseParts,
    mailbox: () => M.mailboxParts(),
    bench: () => M.benchParts(),
    car: () => M.carParts('#ff4d5e'),
    cow: () => M.animalParts('cow'),
    tree: () => M.appleTreeParts(),
    house_red: () => M.houseParts('#fff0dc', '#e8544a'),
    house_blue: () => M.houseParts('#e4f2ff', '#3f7ad8', '#3f7ad8'),
    house_yel: () => M.houseParts('#fff6cc', '#f0a830', '#c8803a'),
    house_grn: () => M.houseParts('#e8f8e0', '#3fa860', '#2f8a4a'),
    fountain: () => M.fountainParts(),
    bakery: () => M.bakeryParts(),
    firetruck: () => M.carParts('#ff3a3a', true),
    windmill: () => M.windmillBody(),
    school: () => M.schoolParts(),
    clock: () => M.clockParts(),
    ferris: () => M.ferrisBase(),
  };
  const lifts = {};
  for (const o of LIFTS) {
    const g = new T.Group();
    const body = add(geo('L' + o.id, LGEO[o.id]), 0, 0, 0, o.big || o.id.startsWith('house') || o.id === 'bakery' ? inkBig : ink, g);
    let spin = null,
      gond = [];
    if (o.id === 'ferris') {
      spin = new T.Group();
      spin.position.set(0, 14.5, 0);
      add(geo('wheel', M.ferrisWheel), 0, 0, 0, ink, spin);
      const cols = ['#ff5a62', '#3fa4ff', '#ffd23f', '#5cc94a', '#9b6bff', '#ff86cf'];
      for (let i = 0; i < 12; i++) {
        const gm = add(geo('gond' + (i % 6), () => M.gondola(cols[i % 6])), 0, 0, 0, ink, g);
        gond.push(gm);
      }
      g.add(spin);
    }
    if (o.id === 'windmill') {
      spin = new T.Group();
      spin.position.set(0, 13.5, 2.9);
      add(geo('blades', M.windmillBlades), 0, 0, 0, ink, spin);
      g.add(spin);
    }
    // the little cloud (or island) it settles on in the sky town
    const base = add(geo(o.big ? 'isl' + o.id : 'puffbase', () => (o.big ? M.islandParts(Math.max(o.hw, o.hd) + 2.8, o.hw) : M.puffParts(1, '#ffffff', '#dfe8fa', 3))), 0, o.big ? 0 : -0.9, 0, o.big ? ink : inkCloud, g);
    if (!o.big) base.scale.set(Math.max(o.hw, o.hd) + 2.8, 2.6, Math.max(o.hw, o.hd) + 2.8);
    base.visible = false;
    g.position.set(o.x, 0, o.z);
    scene.add(g);
    fadeable(g);
    lifts[o.id] = { g, body, spin, gond, base, residents: [], bridge: null, tiedSim: [] };
  }
  const home = lifts.doghouse.g;
  const puppy = add(geo('homePup', () => M.animalParts('dog')), 0.75, 0, 1.4, ink, home);
  puppy.scale.setScalar(1.05);
  const loopGeometry = new T.TorusGeometry(0.24, 0.077, 7, 20);
  const rings = [-0.82, 0, 0.82].map(x => {
    const ring = new T.Mesh(loopGeometry, new T.MeshStandardMaterial({color: 0xffc85f, emissive: 0x80501a}));
    ring.position.set(x, 2.42, 0.50);
    home.add(ring);
    return ring;
  });
  const ringPoint = new T.Vector3();
  function balloonAtRing(slot, time) {
    const ring = rings[slot];
    ring.getWorldPosition(ringPoint);
    const x = ringPoint.x + (slot - 1) * 0.75 + Math.sin(time * 1.4 + slot) * 0.13;
    const y = ringPoint.y + (slot === 1 ? 3.3 : 2.6) + Math.sin(time + slot) * 0.1;
    return {x, y, z: ringPoint.z + 0.12};
  }
  // residents and rope bridges appear in the sky town
  const RES_COL = ['#ff5a62', '#3fa4ff', '#ffd23f', '#5cc94a', '#9b6bff', '#ff86cf'];
  const plank = merge(M.bridgePlank());
  const bridges = [];
  function skyPoint(id) {
    if (id === 'hub') {
      const c = CLOUDS[0];
      return new T.Vector3(c.x, c.y, c.z);
    }
    const o = LIFT[id];
    return new T.Vector3(o.slot[0], o.slot[1], o.slot[2]);
  }
  function addBridge(a, b) {
    const A = skyPoint(a),
      B = skyPoint(b);
    const rA = a === 'hub' ? CLOUDS[0].r - 1 : Math.max(LIFT[a].hw, LIFT[a].hd) + 2;
    const rB = b === 'hub' ? CLOUDS[0].r - 1 : Math.max(LIFT[b].hw, LIFT[b].hd) + 2;
    const d = B.clone().sub(A);
    const hd = Math.hypot(d.x, d.z);
    const P0 = A.clone().add(new T.Vector3(d.x / hd, 0, d.z / hd).multiplyScalar(rA));
    const P1 = B.clone().sub(new T.Vector3(d.x / hd, 0, d.z / hd).multiplyScalar(rB));
    const L = P0.distanceTo(P1);
    const n = Math.max(3, Math.round(L / 0.62));
    const list = [];
    const yaw = Math.atan2(d.x, d.z);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const p = P0.clone().lerp(P1, k);
      p.y -= Math.sin(k * Math.PI) * Math.min(3, L * 0.08) + 0.05;
      list.push({ x: p.x, y: p.y, z: p.z, r: yaw + Math.PI / 2, c: i % 5 === 0 ? '#e8b878' : '#ffffff' });
    }
    const m = scatter(plank, list, inkThin, false);
    // ropes on both sides
    const rope = new T.InstancedMesh(M.stringGeo(), new T.MeshStandardMaterial({ color: '#8a6a4a', roughness: 0.8 }), n * 2);
    let ri = 0;
    const side = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.85);
    for (const sd of [-1, 1])
      for (let i = 0; i < n; i++) {
        const a = new T.Vector3(list[i].x, list[i].y + 0.9, list[i].z).addScaledVector(side, sd),
          b2 = new T.Vector3(list[i + 1].x, list[i + 1].y + 0.9, list[i + 1].z).addScaledVector(side, sd);
        setStringMatrix(rope, ri++, a, b2, 2.2);
      }
    rope.instanceMatrix.needsUpdate = true;
    scene.add(rope);
    bridges.push(m, rope);
  }
  const _up = new T.Vector3(0, 1, 0),
    _d = new T.Vector3(),
    _q = new T.Quaternion();
  function setStringMatrix(mesh, i, a, b, thick = 1) {
    _d.subVectors(b, a);
    const L = _d.length() || 0.001;
    _q.setFromUnitVectors(_up, _d.multiplyScalar(1 / L));
    dmy.position.copy(a);
    dmy.quaternion.copy(_q);
    dmy.scale.set(thick, L, thick);
    dmy.updateMatrix();
    mesh.setMatrixAt(i, dmy.matrix);
  }

  // ── platforms: cloud market puffs, floating islands, nests, the satellite ──
  for (const c of CLOUDS) {
    if (c.kind === 'cloud') {
      const m = add(geo('cl' + c.id, () => M.puffParts(1, '#ffffff', '#d8e4f8', c.x + c.z)), c.x, c.y - 1.1, c.z, inkCloud);
      m.scale.set(c.r * 1.05, 3.4, c.r * 1.05);
    } else if (c.kind === 'isle') add(geo('is' + c.id, () => M.islandParts(c.r, c.x)), c.x, c.y, c.z, ink);
    else if (c.kind === 'nest') add(geo('nest', M.nestParts), c.x, c.y - 0.3, c.z, ink);
    else add(geo('sat', M.satParts), c.x, c.y - 1, c.z, ink);
  }
  // decorative clouds at every height (parallax as you rise)
  {
    const list = [];
    let a = 7;
    const r = () => ((a = (a * 16807) % 2147483647), (a % 10000) / 10000);
    for (let i = 0; i < 46; i++) {
      const y = i < 10 ? 32 + r() * 14 : i < 24 ? 70 + r() * 40 : i < 36 ? 120 + r() * 60 : 190 + r() * 40;
      const ang = r() * TAU,
        rr = 40 + r() * 130;
      list.push({ x: Math.cos(ang) * rr, y, z: Math.sin(ang) * rr - 20, s: 4 + r() * 7, sy: 2 + r() * 2.5, r: r() * 6, c: y > 190 ? '#c8c8f0' : '#ffffff' });
    }
    const m = scatter(geo('deco', () => M.puffParts(1, '#ffffff', '#e2eafa', 5)), list, null, false);
    m.receiveShadow = false;
  }
  // storm clouds + bolts + warning columns
  const storms = STORMS.map((st) => {
    const sm = toy.clone();
    sm.onBeforeCompile = toy.onBeforeCompile;
    sm.customProgramCacheKey = () => 'toyfade';
    sm.transparent = true;
    const m = add(geo('storm' + st.id, () => M.puffParts(1, '#7a8090', '#565c6a', st.r)), st.x, st.y, st.z, ink, scene, false, sm);
    m.scale.set(st.r * 1.1, 4, st.r * 1.1);
    const bolt = add(geo('bolt', M.boltParts), 0, 0, 0, null, scene, false, new T.MeshBasicMaterial({ color: '#fff7b0' }));
    bolt.visible = false;
    const warn = new T.Mesh(new T.CylinderGeometry(2.4, 2.4, 44, 16, 1, true), new T.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide }));
    warn.visible = false;
    scene.add(warn);
    return { m, bolt, warn };
  });
  // the moon (finale) with a soft halo
  const moon = add(geo('moon', () => M.moonParts(MOON.r)), MOON.x, MOON.y, MOON.z, inkBig, scene, false);
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(64, 64, 10, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,245,200,0.9)');
    gr.addColorStop(0.35, 'rgba(255,240,190,0.35)');
    gr.addColorStop(1, 'rgba(255,240,190,0)');
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 128, 128);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(MOON.r * 5, MOON.r * 5, 1);
    sp.position.set(MOON.x, MOON.y, MOON.z - 2);
    scene.add(sp);
  }
  // soft round shadow texture (used for the drop shadow under you)
  const blobTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(32, 32, 3, 32, 32, 32);
    gr.addColorStop(0, 'rgba(20,30,50,0.55)');
    gr.addColorStop(0.6, 'rgba(20,30,50,0.25)');
    gr.addColorStop(1, 'rgba(20,30,50,0)');
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(cv);
  })();
  const blob = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.renderOrder = 2;
  scene.add(blob);
  // star pickups
  const starMesh = new T.InstancedMesh(geo('star', M.starParts), new T.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb000', emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.2 }), STARS.length);
  starMesh.frustumCulled = false;
  scene.add(starMesh);

  // ── stalls and their vendors, kids on the street ──
  const stalls = STALLS.map((st) => {
    const g = new T.Group();
    add(geo('stall' + st.cols[0], () => M.stallParts(COLS[st.cols[0]].hex)), 0, 0, 0, ink, g);
    const v = add(geo('v' + st.vendor, () => M.animalParts(st.vendor)), 0, 0, -1.2, ink, g);
    v.scale.setScalar(st.vendor === 'seller' || st.vendor === 'baker' || st.vendor === 'teacher' ? 1.05 : 1.6);
    scene.add(g);
    return { g, v };
  });
  const kids = KIDS.map((k, i) => {
    const m = add(geo('kid' + i, () => M.kidParts(['#4fb8ff', '#ff86cf', '#5cc94a', '#ffb02e', '#9b6bff'][i], i % 2 ? '#3a2418' : '#6a3a24')), k.x, 0, k.z, ink);
    m.scale.setScalar(1.3);
    return m;
  });
  // ── hazards ──
  const birds = BIRDS.map((b) => {
    const g = new T.Group();
    const gg = geo('bird' + b.kind, () => M.birdParts(b.kind));
    const m = new T.Mesh(gg, birdMat);
    m.castShadow = true;
    m.add(new T.Mesh(gg, inkBird));
    g.add(m);
    scene.add(g);
    return { g, m };
  });
  const vanes = VANES.map(() => add(geo('vane', M.vaneParts), 0, 0, 0, ink));
  const kites = KITES.map((k, i) => {
    const m = add(geo('kite' + i, () => M.kiteParts(['#ff5a62', '#3fa4ff', '#ffd23f', '#9b6bff'][i], '#fff6ec')), k.x, k.y, k.z, ink);
    m.scale.setScalar(1.3);
    const tail = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.5, 0.08), new T.MeshStandardMaterial({ color: ['#ffd23f', '#ff86cf', '#5cc94a', '#ff8a3a'][i] }), 6);
    tail.frustumCulled = false;
    scene.add(tail);
    return { m, tail };
  });
  const kiteStr = new T.InstancedMesh(M.stringGeo(), new T.MeshBasicMaterial({ color: '#f4f4f4' }), KITES.length);
  kiteStr.frustumCulled = false;
  scene.add(kiteStr);

  // ── you ──
  const player = new T.Group();
  const body = new T.Group();
  player.add(body);
  const bodyGeo = merge(M.sellerParts());
  const pm = new T.Mesh(bodyGeo, hero);
  pm.castShadow = true;
  pm.add(new T.Mesh(bodyGeo, ink));
  body.add(pm);
  let hatMesh = null,
    hatId = '';
  function setHat(id) {
    if (id === hatId) return;
    hatId = id;
    if (hatMesh) body.remove(hatMesh);
    const g = merge(M.hatParts(id));
    hatMesh = new T.Mesh(g, hero);
    hatMesh.add(new T.Mesh(g, ink));
    hatMesh.castShadow = true;
    body.add(hatMesh);
  }
  setHat('cap');
  scene.add(player);
  // bird bodyguard (shop upgrade)
  const guard = new T.Group();
  {
    const gg = merge(M.birdParts('sparrow').map(([g, p, s, c, r, f]) => [g, p, s, c === '#c8945a' ? '#5cc6f0' : c === '#a87a4a' ? '#3a9ad8' : c, r, f]));
    const m = new T.Mesh(gg, birdMat);
    m.add(new T.Mesh(gg, inkBird));
    m.scale.setScalar(0.7);
    guard.add(m);
    scene.add(guard);
    guard.visible = false;
  }
  // friends (rescued ones follow you in a little parade)
  const FR_KIND = { cat: 'cat', kid: 'kid', lamb: 'lamb', duck: 'duck', chick: 'chick', bear: 'bear' };
  const friends = FRIENDS.map((f, i) => {
    const m = add(geo('fr' + f.id, () => (f.id === 'kid' ? M.kidParts('#ff8a3a') : M.animalParts(FR_KIND[f.id]))), 0, 0, 0, ink);
    m.scale.setScalar(f.id === 'kid' ? 1.15 : 1.2);
    return { m, f, x: 0, y: -999, z: 0, ph: i * 1.3 };
  });
  const trail = [];

  // ── all balloons: one instanced draw, strings a second ──
  const BN = 900;
  const balloonMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.02, transparent: true, opacity: 0.93 });
  balloonMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', T.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= instanceColor.rgb;'));
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float fr = pow(1.0 - clamp(dot(normalize(normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.2);
      totalEmissiveRadiance += diffuseColor.rgb * fr * 0.55 + vec3(0.25) * fr * fr;
      // a crisp window highlight, top-left
      vec3 nn = normalize(normal);
      float hl = smoothstep(0.86, 0.95, dot(nn, normalize(vec3(-0.45, 0.6, 0.65))));
      totalEmissiveRadiance += vec3(1.0) * hl * 0.9;`,
    );
  };
  const balloons = new T.InstancedMesh(M.balloonGeo(), balloonMat, BN);
  balloons.instanceColor = new T.InstancedBufferAttribute(new Float32Array(BN * 3), 3);
  balloons.frustumCulled = false;
  balloons.castShadow = true;
  scene.add(balloons);
  const strings = new T.InstancedMesh(M.stringGeo(), new T.MeshStandardMaterial({ color: '#fdfdfd', roughness: 0.6 }), BN);
  strings.frustumCulled = false;
  scene.add(strings);
  let bi = 0,
    si = 0;
  const vA = new T.Vector3(),
    vB = new T.Vector3();
  function pushBalloon(x, y, z, col, s = 1, tx, ty, tz, tilt = 0) {
    if (bi >= BN) return;
    dmy.position.set(x, y, z);
    dmy.quaternion.identity();
    dmy.rotation.set(tilt * 0.3, 0, tilt);
    dmy.scale.setScalar(s);
    dmy.updateMatrix();
    balloons.setMatrixAt(bi, dmy.matrix);
    balloons.setColorAt(bi, cc.set(typeof col === 'string' && col.length === 1 ? COLS[col].hex : col));
    bi++;
    if (tx != null && si < BN) {
      vA.set(tx, ty, tz);
      vB.set(x, y - 0.86 * s, z);
      setStringMatrix(strings, si++, vA, vB, 1);
    }
  }
  // your bunch: each balloon on its own string, springy
  const sim = [];
  const hand = new T.Vector3();
  function restOffset(i, n) {
    const a = i * 2.39996 + 0.5;
    const r = 0.62 * Math.sqrt(i + 0.6) * (n > 1 ? 1 : 0);
    const len = 2.3 + Math.sqrt(n) * 0.22;
    return [Math.cos(a) * r, len + Math.sqrt(i) * 0.18 - r * r * 0.05, Math.sin(a) * r * 0.75];
  }
  function simAdd(col, x, y, z) {
    sim.push({ col, x, y, z, vx: 0, vy: 0, vz: 0, sc: 0.2 });
  }
  // balloons flying somewhere (to a thing you tie them to, or away into the sky)
  const flyers = [];
  // tied balloons per liftable (positions simulated loosely)
  function tiedCols(id) {
    const L = lastS.lift[id];
    const out = [];
    for (const c in L.tied) for (let i = 0; i < L.tied[c]; i++) out.push(c);
    return out;
  }
  let lastS = null;

  // ── particles ──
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
        sp = speed * (0.4 + Math.random() * 0.6),
        e = (Math.random() - 0.5) * 2;
      Object.assign(p, { x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up + e * speed * 0.6, life: 0.5 + Math.random() * 0.5, s: size * (0.6 + Math.random() * 0.8), g: grav, c: cs[i % cs.length] });
      p.max = p.life;
    }
  }
  // gust streaks
  const SN = 40;
  const streaks = new T.InstancedMesh(new T.BoxGeometry(1, 0.06, 0.06), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), SN);
  streaks.frustumCulled = false;
  scene.add(streaks);
  const SK = Array.from({ length: SN }, () => ({ x: 0, y: -999, z: 0, l: 0 }));

  // ── tilt-shift post ──
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.45 }, uBand: { value: 0.26 }, uMax: { value: 2 }, uFlash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; uniform float uFlash; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.8 : (uFocus - vUv.y) * 1.1;
        float r = uMax * smoothstep(uBand, uBand + 0.35, d);
        vec4 c = texture2D(tDiff, vUv);
        if (r > 0.35) {
          vec4 acc = c; float ws = 1.0;
          for (int i = 0; i < 10; i++) {
            float a = float(i) * 2.39996;
            float rr = sqrt((float(i) + 0.5) / 10.0) * r;
            acc += texture2D(tDiff, vUv + vec2(cos(a), sin(a)) * rr / uRes);
            ws += 1.0;
          }
          c = acc / ws;
        }
        float v = smoothstep(1.3, 0.45, length((vUv - 0.5) * vec2(1.0, 1.25)));
        vec3 col = c.rgb * mix(0.86, 1.0, v);
        col = mix(col, vec3(1.0, 1.0, 0.92), uFlash);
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

  // ── camera ──
  const cam = { x: 0, y: 3, z: 30, lx: 0, ly: 2, lz: 20, d: 13, shake: 0, focus: null, focusT: 0 };
  const v3 = new T.Vector3();
  const sk = { top: new T.Color(), hor: new T.Color(), sun: new T.Color(), hs: new T.Color(), hg: new T.Color(), c2: new T.Color() };
  function skyAt(y) {
    let i = 0;
    while (i < SKY.length - 2 && y > SKY[i + 1][0]) i++;
    const A = SKY[i],
      B = SKY[i + 1];
    const k = Math.min(1, Math.max(0, (y - A[0]) / (B[0] - A[0])));
    sk.top.set(A[1]).lerp(sk.c2.set(B[1]), k);
    sk.hor.set(A[2]).lerp(sk.c2.set(B[2]), k);
    sk.sun.set(A[3]).lerp(sk.c2.set(B[3]), k);
    sk.hs.set(A[5]).lerp(sk.c2.set(B[5]), k);
    sk.hg.set(A[6]).lerp(sk.c2.set(B[6]), k);
    return A[4] + (B[4] - A[4]) * k;
  }
  let party = 0;
  let flash = 0,
    squash = 0,
    tumble = 0,
    guardFx = 0;

  function update(s, dt, stage = '') {
    lastS = s;
    const t = (shared.uTime.value += dt);
    const Pp = s.p;
    setHat(s.hat);
    // sky and light by altitude
    const ay = Math.max(Pp.y, cam.y - 6);
    const si0 = skyAt(ay);
    skyU.uTop.value.copy(sk.top);
    skyU.uHor.value.copy(sk.hor);
    skyU.uStar.value = Math.min(1, Math.max(0, (ay - 150) / 70));
    scene.fog.color.copy(sk.hor);
    scene.fog.near = 90 + ay * 0.6;
    scene.fog.far = 330 + ay * 1.6;
    sun.color.copy(sk.sun);
    sun.intensity = si0;
    hemi.color.copy(sk.hs);
    hemi.groundColor.copy(sk.hg);
    skyDome.position.copy(camera.position);

    // ── liftables ──
    for (const o of LIFTS) {
      const L = lifts[o.id];
      const st = s.lift[o.id].st;
      const p = liftPos(s, o.id);
      L.g.position.set(p.x, p.y, p.z);
      const rising = st === 'rising';
      L.g.rotation.z = rising ? Math.sin(t * 2.2) * 0.04 * Math.sin(p.k * Math.PI) : st === 'sky' ? Math.sin(t * 0.8 + o.x) * 0.012 : 0;
      L.g.rotation.x = rising ? Math.cos(t * 1.7) * 0.03 * Math.sin(p.k * Math.PI) : 0;
      if (st === 'sky') L.g.position.y += Math.sin(t * 0.7 + o.z) * 0.18;
      L.base.visible = st === 'sky' || (rising && p.k > 0.85);
      if (L.base.visible && !o.big) L.base.scale.y = 2.6 * Math.min(1, st === 'sky' ? 1 : (p.k - 0.85) / 0.15);
      if (L.spin) L.spin.rotation.z = o.id === 'ferris' ? t * 0.18 : -t * 0.9;
      if (o.id === 'ferris')
        L.gond.forEach((gm, i) => {
          const a = (i / 12) * TAU + t * 0.18;
          gm.position.set(Math.cos(a) * 11, 14.5 + Math.sin(a) * 11, 1.0);
        });
      // residents on the sky town
      if (st === 'sky' && L.residents.length < (o.residents || 1)) {
        const i = L.residents.length;
        const m = add(geo('res' + i, () => M.kidParts(RES_COL[(i + o.x) % 6 | 0], i % 2 ? '#3a2418' : '#8a5a3a')), 0, 0, 0, ink, L.g);
        m.scale.setScalar(1.3);
        L.residents.push({ m, ph: i * 2 + o.z, r: Math.max(o.hw, o.hd) + 1.4 });
      }
      for (const R of L.residents) {
        const a = R.ph + t * 0.25;
        R.m.position.set(Math.cos(a) * R.r, Math.abs(Math.sin(t * 7 + R.ph)) * 0.12, Math.sin(a) * R.r);
        R.m.rotation.y = -a;
      }
      if (o.id === 'doghouse') {
        const near = stage === 'descend' || stage === 'tie';
        for (const [i, ring] of rings.entries()) {
          const occupied = i < (s.lift.doghouse.tied.r || 0);
          ring.material.emissiveIntensity = near && !occupied ? 1 + 0.55 * Math.sin(t * 5) : 0.35;
          ring.material.color.setHex(occupied ? 0xff7c56 : 0xffcf67);
        }
        const jump = rising ? Math.sin(Math.min(1, p.k * 4) * Math.PI) : 0;
        puppy.position.set(0.75 - 0.48 * jump, Math.abs(Math.sin(p.k * 25)) * jump * 0.32, 1.4);
        puppy.rotation.x = -0.32 * jump;
        puppy.rotation.y = -0.6 * jump;
        if (rising) L.g.rotation.z += 0.10 * Math.sin(p.k * 30) * jump;
      }
      // balloons tied to it
      const cols = tiedCols(o.id);
      const top = o.id === 'clock' ? 42 : o.id === 'ferris' ? 26 : o.id === 'windmill' ? 15.5 : o.h + 0.2;
      const ax = L.g.position.x,
        ay2 = L.g.position.y + top,
        az = L.g.position.z;
      const n = cols.length;
      const spread = Math.max(o.hw, o.hd) * 0.55 + 0.5;
      const lift = rising ? 1.2 : 0;
      for (let i = 0; i < n; i++) {
        if (o.id === 'doghouse') {
          if (flyers.some(f => f.slot === i)) continue;
          const b = balloonAtRing(i, t);
          pushBalloon(b.x, b.y, b.z, cols[i], 1, ringPoint.x, ringPoint.y, ringPoint.z);
          continue;
        }
        const a = i * 2.39996,
          r = spread * Math.sqrt((i + 0.5) / Math.max(1, n)) * 1.4 + 0.3;
        const bx = ax + Math.cos(a) * r + Math.sin(t * 1.1 + i) * 0.12,
          bz = az + Math.sin(a) * r * 0.8,
          by = ay2 + 2.6 + lift + Math.sqrt(i) * 0.35 + Math.sin(t * 1.4 + i * 0.7) * 0.15;
        pushBalloon(bx, by, bz, cols[i], 1, ax + Math.cos(a) * r * 0.25, ay2, az + Math.sin(a) * r * 0.2);
      }
    }
    // bridges between sky-town pieces: when something arrives, link it to the nearest
    for (const o of LIFTS) {
      const L = lifts[o.id];
      if (s.lift[o.id].st === 'sky' && !L.bridge) {
        L.bridge = true;
        let best = 'hub',
          bd = Math.hypot(o.slot[0] - CLOUDS[0].x, o.slot[2] - CLOUDS[0].z) + Math.abs(o.slot[1] - CLOUDS[0].y) * 2;
        for (const q of LIFTS)
          if (q !== o && s.lift[q.id].st === 'sky' && lifts[q.id].bridge) {
            const d = Math.hypot(o.slot[0] - q.slot[0], o.slot[2] - q.slot[2]) + Math.abs(o.slot[1] - q.slot[1]) * 2;
            if (d < bd) (bd = d), (best = q.id);
          }
        if (bd < 70) addBridge(best, o.id);
      }
    }
    // ── stalls ──
    s.stalls.forEach((st, i) => {
      const S = stalls[i];
      const on = !st.needLift || s.lift[st.needLift].st === 'sky';
      S.g.visible = on;
      if (!on) return;
      const q = placeOf(s, st);
      S.g.position.set(q.x, q.y + (st.cloud ? 0 : 0), q.z);
      if (st.needLift) S.g.position.y += Math.sin(t * 0.7 + LIFT[st.needLift].z) * 0.18;
      S.v.position.y = Math.abs(Math.sin(t * 3 + i)) * 0.1;
      S.v.rotation.y = Math.sin(t * 0.9 + i) * 0.3;
      for (let k = 0; k < st.have; k++) {
        const a = (k - (st.have - 1) / 2) * 0.55;
        const bx = S.g.position.x + a * 1.3 + (i === 0 ? Math.sin(t * 1.3 + k) * 0.16 : 0),
          bz = S.g.position.z + 0.1,
          by = S.g.position.y + 4.1 + Math.abs(a) * -0.3 + Math.sin(t * 1.5 + k) * 0.1;
        pushBalloon(bx, by, bz, st.cols[k % st.cols.length], 0.85, S.g.position.x, S.g.position.y + 1.45, S.g.position.z + 0.3);
      }
    });
    // ── loose balloons ──
    for (const o of s.spots) {
      if (o.t > 0) continue;
      if (o.anchor && s.lift[o.anchor].st === 'rising') continue;
      const q = placeOf(s, o);
      const bob = Math.sin(t * 1.6 + o.id) * 0.15;
      if (o.free) pushBalloon(q.x, q.y + bob, q.z, o.col, 1.1);
      else pushBalloon(q.x + Math.sin(t + o.id) * 0.1, q.y + 1.3 + bob, q.z, o.col, 1, q.x, q.y - (o.post ? 0.4 : 0.2), q.z);
      // a glow ring for rare ones
    }
    // kids and their balloons; drifting ones
    kids.forEach((m, i) => {
      m.position.y = Math.abs(Math.sin(t * 4 + i)) * 0.08;
      m.rotation.y = Math.sin(t * 0.6 + i) * 0.5;
      const hx = m.position.x - 0.34,
        hy = 1.2,
        hz = m.position.z;
      const away = s.drift.some((d) => d.kid === i && d.t < 3);
      if (!away) pushBalloon(hx + Math.sin(t * 1.3 + i) * 0.15, hy + 2.2, hz, ['r', 'y', 'b', 'r', 'y'][i], 0.85, hx, hy, hz);
    });
    for (const d of s.drift) pushBalloon(d.x, d.y + 1.8, d.z, d.col, 1, d.x + Math.sin(t * 3 + d.ph) * 0.3, d.y + 0.3, d.z, Math.sin(t * 2 + d.ph) * 0.2);

    // ── stars ──
    s.stars_.forEach((o, i) => {
      dmy.position.set(o.x, o.y + Math.sin(t * 2 + i) * 0.3, o.z);
      dmy.rotation.set(0, t * 2 + i, 0);
      dmy.scale.setScalar(o.t > 0 ? 0 : 1.1);
      dmy.updateMatrix();
      starMesh.setMatrixAt(i, dmy.matrix);
    });
    starMesh.instanceMatrix.needsUpdate = true;

    // ── hazards ──
    s.birds.forEach((b, i) => {
      const B = birds[i];
      B.g.position.set(b.x, b.y, b.z);
      let yaw;
      if (b.st === 'dive' || b.st === 'flee') yaw = Math.atan2(b.tx, b.tz);
      else if (b.st === 'warn') {
        const B2 = bunchC(s);
        yaw = Math.atan2(B2.x - b.x, B2.z - b.z);
      } else yaw = Math.atan2(-Math.sin(b.a) * Math.sign(b.sp), Math.cos(b.a) * Math.sign(b.sp));
      B.g.rotation.y += Math.atan2(Math.sin(yaw - B.g.rotation.y), Math.cos(yaw - B.g.rotation.y)) * Math.min(1, dt * 8);
      B.m.rotation.x = b.st === 'dive' ? Math.max(-0.7, Math.min(0.7, -b.ty)) : 0;
      B.m.position.y = b.st === 'warn' ? Math.sin(t * 30) * 0.08 : 0;
      B.g.scale.setScalar(b.st === 'warn' ? 1 + Math.sin(t * 20) * 0.06 : 1);
    });
    VANES.forEach((v, i) => {
      const q = placeOf(s, v);
      vanes[i].position.set(q.x, q.y, q.z);
      vanes[i].rotation.y = Math.sin(t * 0.7 + i) * 1.4 + t * 0.6;
      vanes[i].visible = !(v.anchor && s.lift[v.anchor].st === 'rising');
    });
    KITES.forEach((k, i) => {
      const q = kitePos(k, t);
      const K = kites[i];
      K.m.position.set(q.x, q.y, q.z);
      K.m.rotation.set(0, Math.sin(t * k.w) * 0.4, Math.sin(t * k.w * 2) * 0.3);
      setStringMatrix(kiteStr, i, vA.set(k.ax, k.ay + 0.5, k.az), vB.set(q.x, q.y - 1.6, q.z), 1.4);
      for (let j = 0; j < 6; j++) {
        dmy.position.set(q.x + Math.sin(t * 3 + j * 0.8) * 0.4 * j * 0.3, q.y - 2.2 - j * 0.9, q.z);
        dmy.rotation.set(0, 0, t * 2 + j);
        dmy.scale.setScalar(1 - j * 0.08);
        dmy.updateMatrix();
        K.tail.setMatrixAt(j, dmy.matrix);
      }
      K.tail.instanceMatrix.needsUpdate = true;
    });
    kiteStr.instanceMatrix.needsUpdate = true;
    s.storms.forEach((st, i) => {
      const S = storms[i];
      S.m.position.y = st.y + Math.sin(t * 0.5 + i) * 0.4;
      S.bolt.visible = st.st === 'strike';
      if (S.bolt.visible) {
        S.bolt.position.set(st.sx, st.y - 2, st.sz);
        S.bolt.rotation.y = Math.random() * 6;
        S.bolt.scale.set(1.2, 1, 1.2);
      }
      S.warn.visible = st.st === 'warn';
      if (S.warn.visible) {
        S.warn.position.set(st.sx, st.y - 24, st.sz);
        S.warn.material.opacity = 0.12 + Math.abs(Math.sin(t * 18)) * 0.2;
      }
      // see-through while you are in or just under it
      const inside = Math.hypot(Pp.x - st.x, Pp.z - st.z) < st.r * 1.3 && Pp.y > st.y - 12 && Pp.y < st.y + 6;
      S.m.material.opacity += ((inside ? 0.3 : 1) - S.m.material.opacity) * Math.min(1, dt * 4);
      S.m.material.depthWrite = S.m.material.opacity > 0.9;
      S.m.children[0].visible = S.m.material.opacity > 0.6;
    });
    moon.rotation.y = Math.sin(t * 0.2) * 0.2;
    moon.position.y = MOON.y + Math.sin(t * 0.4) * 0.5;

    // ── you ──
    const air = !Pp.ground;
    const gy = surfaceBelow(s, Pp.x, Pp.z, Pp.y + 0.01);
    const hgt = Pp.y - gy;
    player.position.set(Pp.x, Pp.y, Pp.z);
    const yawT = Pp.face;
    player.rotation.y += Math.atan2(Math.sin(yawT - player.rotation.y), Math.cos(yawT - player.rotation.y)) * Math.min(1, dt * 10);
    const spd = Math.hypot(Pp.vx, Pp.vz);
    squash = Math.max(0, squash - dt * 3);
    tumble = Pp.fall ? tumble + dt * 9 : tumble * Math.exp(-dt * 6);
    const sq = Math.sin(squash * Math.PI) * 0.25;
    body.scale.set(1 + sq, 1 - sq, 1 + sq);
    body.rotation.x = air ? Math.sin(t * 2.2) * 0.06 + Math.min(0.25, spd * 0.03) : Math.min(0.15, spd * 0.02);
    body.rotation.z = Pp.fall ? Math.sin(tumble) * 0.6 : air ? Math.sin(t * 1.7) * 0.05 : 0;
    body.position.y = !air && spd > 0.5 ? Math.abs(Math.sin(t * 11)) * 0.12 : air ? Math.sin(t * 2.4) * 0.06 : 0;
    // hand in world space
    player.updateMatrixWorld();
    hand.set(...M.HAND).applyMatrix4(body.matrixWorld);
    // bunch spring sim
    const n = sim.length;
    const gx = s.gust.st === 'blow' ? s.gust.dx * 1.2 : 0,
      gz = s.gust.st === 'blow' ? s.gust.dz * 1.2 : 0;
    for (let i = 0; i < n; i++) {
      const b = sim[i];
      const [ox, oy, oz] = restOffset(i, n);
      const tx = hand.x + ox - Pp.vx * 0.12 + gx + Math.sin(t * 1.3 + i) * 0.1,
        ty = hand.y + oy - (Pp.vy > 0 ? Pp.vy * 0.04 : Pp.vy * 0.1),
        tz = hand.z + oz - Pp.vz * 0.12 + gz + Math.cos(t * 1.1 + i * 1.7) * 0.1;
      const k = 26,
        c = 5.5;
      b.vx += ((tx - b.x) * k - b.vx * c) * dt;
      b.vy += ((ty - b.y) * k - b.vy * c) * dt;
      b.vz += ((tz - b.z) * k - b.vz * c) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      // taut string
      const L = oy + 0.4;
      const dx = b.x - hand.x,
        dy = b.y - hand.y,
        dz = b.z - hand.z,
        d = Math.hypot(dx, dy, dz);
      if (d > L) {
        b.x = hand.x + (dx / d) * L;
        b.y = hand.y + (dy / d) * L;
        b.z = hand.z + (dz / d) * L;
      }
      b.sc = Math.min(1, b.sc + dt * 4);
      const sc = b.sc < 1 ? 1 + Math.sin(b.sc * Math.PI) * 0.35 : 1;
      pushBalloon(b.x, b.y, b.z, b.col, sc * (b.sc < 1 ? Math.max(0.3, b.sc) : 1), hand.x, hand.y, hand.z, Math.atan2(-(b.x - hand.x), b.y - hand.y) * 0.8);
    }
    // flyers
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i];
      f.t += dt;
      if (f.away) {
        f.vy += dt * 3;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        pushBalloon(f.x, f.y, f.z, f.col, 1, f.x + Math.sin(f.t * 4) * 0.3, f.y - 1.6, f.z, Math.sin(f.t * 3) * 0.3);
        if (f.t > 4) flyers.splice(i, 1);
      } else {
        if (f.slot !== undefined) {
          const target = balloonAtRing(f.slot, t);
          const k = Math.min(1, Math.max(0, f.t / f.dur));
          const ease = k * k * (3 - 2 * k);
          const mix = (a, b) => a + (b - a) * ease;
          pushBalloon(mix(f.x, target.x), mix(f.y, target.y) + Math.sin(k * Math.PI) * 0.8,
            mix(f.z, target.z), f.col, 1, mix(hand.x, ringPoint.x), mix(hand.y, ringPoint.y), mix(hand.z, ringPoint.z));
          if (k === 1) {
            burst(ringPoint.x, ringPoint.y, ringPoint.z, ['#ffda88', '#fff5df'], 5, 1.6, 0.09, 3, 1);
            flyers.splice(i, 1);
          }
          continue;
        }
        const k = Math.min(1, f.t / f.dur);
        const e = k * k * (3 - 2 * k);
        const x = f.x + (f.tx - f.x) * e,
          z = f.z + (f.tz - f.z) * e,
          y = f.y + (f.ty - f.y) * e + Math.sin(k * Math.PI) * 2.5;
        pushBalloon(x, y, z, f.col, 1, x, y - 1.2, z);
        if (k >= 1) {
          flyers.splice(i, 1);
          burst(f.tx, f.ty, f.tz, ['#ffffff', COLS[f.col].hex], 5, 2, 0.12, 2, 1);
        }
      }
    }
    // followers: a little parade behind you
    if (!trail.length || Math.hypot(trail[0].x - Pp.x, trail[0].y - Pp.y, trail[0].z - Pp.z) > 0.5) {
      trail.unshift({ x: Pp.x, y: Pp.y, z: Pp.z });
      if (trail.length > 80) trail.pop();
    }
    let fk = 0;
    for (const F of friends) {
      const res = s.rescued.includes(F.f.id);
      let x, y, z;
      if (res) {
        fk++;
        // a little parade at your sides, each one a bit further out and lagging more
        const T0 = trail[Math.min(trail.length - 1, fk * 2)] || Pp;
        const side = (fk % 2 ? 1 : -1) * (1.3 + Math.floor((fk - 1) / 2) * 1.1);
        x = T0.x + side;
        y = T0.y + (air ? 0.4 + Math.sin(t * 2 + F.ph) * 0.3 : 0);
        z = T0.z - 0.6 - Math.floor((fk - 1) / 2) * 0.5;
        const kk = Math.min(1, dt * (7 - fk * 0.5));
        if (Math.hypot(x - F.x, y - F.y, z - F.z) > 30) (F.x = x), (F.y = y), (F.z = z);
        F.x += (x - F.x) * kk;
        F.y += (y - F.y) * kk;
        F.z += (z - F.z) * kk;
        F.m.rotation.y = Math.atan2(Pp.x - F.x, Pp.z - F.z);
      } else {
        const q = placeOf(s, F.f);
        F.x = q.x;
        F.y = q.y + Math.abs(Math.sin(t * 3 + F.ph)) * 0.15;
        F.z = q.z;
        F.m.rotation.y = Math.sin(t * 1.5 + F.ph) * 0.6;
        F.m.visible = !(F.f.anchor && s.lift[F.f.anchor].st === 'rising');
      }
      F.m.position.set(F.x, F.y, F.z);
      F.m.visible = res || !(F.f.anchor && s.lift[F.f.anchor].st === 'rising');
      if (res) pushBalloon(F.x + 0.2, F.y + 2.6 + Math.sin(t * 1.5 + F.ph) * 0.15, F.z, ['p', 'y', 'b', 'r', 'v', 'g'][fk % 6], 0.75, F.x + 0.2, F.y + 1.0, F.z);
    }
    // guard bird
    guard.visible = (s.up.guard || 0) > 0;
    if (guard.visible) {
      const B2 = bunchC(s);
      const a = t * 1.4;
      const rr = bunchR(s.bunch.length) + 1.2;
      guardFx = Math.max(0, guardFx - dt);
      guard.position.set(B2.x + Math.cos(a) * rr, B2.y + Math.sin(t * 2) * 0.4 + 0.6, B2.z + Math.sin(a) * rr);
      guard.rotation.y = -a;
      guard.scale.setScalar(s.guardT > 0 ? 0.6 : 1 + guardFx);
    }
    // drop shadow under you on whatever is below
    blob.position.set(Pp.x, gy + 0.06, Pp.z);
    blob.scale.setScalar(1.4 + Math.min(4, hgt * 0.06));
    blob.material.opacity = Math.max(0.15, 1 - hgt / 60);

    // particles
    for (let i = 0; i < PN; i++) {
      const p = P[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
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
    // wind streaks
    const G = s.gust;
    for (let i = 0; i < SN; i++) {
      const q = SK[i];
      if (G.st !== 'idle') {
        if (q.l <= 0) {
          q.l = 0.4 + Math.random() * 0.6;
          q.x = Pp.x - G.dx * 14 + (Math.random() - 0.5) * 26;
          q.y = Pp.y + (Math.random() - 0.2) * 12;
          q.z = Pp.z - G.dz * 14 + (Math.random() - 0.5) * 20;
        }
        const v = G.st === 'blow' ? 36 : 14;
        q.x += G.dx * v * dt;
        q.z += G.dz * v * dt;
        q.l -= dt;
        dmy.position.set(q.x, q.y, q.z);
        dmy.rotation.set(0, Math.atan2(-G.dz, G.dx), 0);
        dmy.scale.set(G.st === 'blow' ? 3.5 : 1.6, 1, 1);
      } else {
        q.l = 0;
        dmy.scale.setScalar(0);
      }
      dmy.updateMatrix();
      streaks.setMatrixAt(i, dmy.matrix);
    }
    streaks.instanceMatrix.needsUpdate = true;
    // finish balloon instancing
    balloons.count = bi;
    strings.count = si;
    balloons.instanceMatrix.needsUpdate = true;
    balloons.instanceColor.needsUpdate = true;
    strings.instanceMatrix.needsUpdate = true;
    bi = si = 0;

    // ── camera: behind and above, pulls back as you rise and as the bunch grows ──
    const C = ceilOf(s);
    const nb = s.bunch.length;
    let wantD = 16.5 + Math.sqrt(nb) * 1.5 + Math.min(14, Pp.y * 0.07) + Math.min(6, Math.abs(Pp.vy) * 0.35);
    // descending: tilt down to see where you will land; rising: look up a little
    const down = Pp.hold || Pp.vy < -4 || Pp.fall;
    const pT = 0.56 - Math.min(0.26, Math.max(0, Pp.y - 12) * 0.006) + (down ? 0.32 : 0) - (Pp.vy > 3 ? 0.08 : 0);
    cam.pitch = (cam.pitch ?? pT) + (pT - (cam.pitch ?? pT)) * (1 - Math.exp(-dt * 2.2));
    let fx0 = Pp.x,
      fy0 = Pp.y + 2.2 + Math.min(3, nb * 0.12) - (down ? Math.min(9, hgt) * 0.5 : 0),
      fz0 = Pp.z;
    if (cam.focus && cam.focusT > 0) {
      cam.focusT -= dt;
      const p = liftPos(s, cam.focus);
      const o = LIFT[cam.focus];
      fx0 = p.x;
      fy0 = p.y + Math.min(o.h, 16) * 0.85 + 2;
      fz0 = p.z;
      wantD = 22 + Math.min(22, o.h * 0.9);
    }
    // Keep the launch pad and the rider in one portrait frame. Blend back to free
    // exploration as the player leaves the lawn, even before finishing the tutorial.
    if (stage && !(cam.focusT > 0)) {
      const distance = Math.hypot(Pp.x, Pp.z - 21);
      const weight = Math.max(0, Math.min(1, (15 - distance) / 7, (22 - Pp.y) / 7));
      const launch = stage === 'flight';
      const houseY = launch ? Math.min(12, lifts.doghouse.g.position.y) : 0;
      const centerX = launch ? -3.1 : -0.2 + Pp.x * 0.12;
      fx0 += (centerX - fx0) * weight;
      fy0 += (1.1 + Math.max(houseY, Pp.y) * 0.48 - fy0) * weight;
      fz0 += (21.2 - fz0) * weight;
      wantD += (Math.max(18, openingDistance(), Pp.y + 12) - wantD) * weight;
    }
    cam.d += (wantD - cam.d) * (1 - Math.exp(-dt * 2));
    const kf = 1 - Math.exp(-dt * 4);
    cam.lx += (fx0 - cam.lx) * kf;
    cam.ly += (fy0 - cam.ly) * (1 - Math.exp(-dt * 5));
    cam.lz += (fz0 - cam.lz) * kf;
    cam.shake = Math.max(0, cam.shake - dt * 2.4);
    const sh = cam.shake * cam.shake * 0.8;
    const pitch = cam.pitch;
    cam.x = cam.lx + (Math.random() - 0.5) * sh;
    cam.y = cam.ly + Math.sin(pitch) * cam.d + 1.5 + (Math.random() - 0.5) * sh;
    cam.z = cam.lz + Math.cos(pitch) * cam.d;
    camera.position.set(cam.x, Math.max(cam.y, 1.5), cam.z);
    // look a little above you: the sky you can reach is the goal
    camera.lookAt(cam.lx, cam.ly + 1.2 + Math.min(3, Math.max(0, C - Pp.y) * 0.05), cam.lz);
    skyDome.position.copy(camera.position);
    // The near oak canopy spans the whole launch lawn when seen from above.
    for (const tree of foregroundTrees) {
      tree.visible = !(stage && Math.hypot(Pp.x, Pp.z - 21) < 13 &&
        Pp.y < 20 && camera.position.z > tree.position.z - 6);
    }
    // fade things between the camera and you
    vA.copy(camera.position);
    vB.set(Pp.x, Pp.y + 1.5, Pp.z);
    for (const f of fadeables) {
      f.root.getWorldPosition(v3);
      const bs = f.m.geometry.boundingSphere;
      const cy = v3.y + bs.center.y;
      // in front of you (toward the camera), overlapping the view line
      const inFront = v3.z > Pp.z + 1 && v3.z < camera.position.z;
      const k = inFront ? (v3.z - Pp.z) / Math.max(1, camera.position.z - Pp.z) : 0;
      const lx = vB.x + (vA.x - vB.x) * k,
        ly = vB.y + (vA.y - vB.y) * k;
      const hide = inFront && Math.abs(v3.x + bs.center.x - lx) < bs.radius * 0.8 && ly < cy + bs.radius * 0.7 && ly > v3.y - 1;
      f.k += ((hide ? 0.25 : 1) - f.k) * Math.min(1, dt * 8);
      f.m.material.opacity = f.k;
      f.m.material.depthWrite = f.k > 0.9;
    }
    sun.position.copy(SUN_DIR).multiplyScalar(90).add(v3.set(Pp.x, Pp.y, Pp.z - 6));
    sun.target.position.set(Pp.x, Pp.y, Pp.z - 6);
    rim.position.set(Pp.x + 30, Pp.y + 30, Pp.z - 60);
    rim.target.position.set(Pp.x, Pp.y, Pp.z);
    // tilt-shift focus follows you
    v3.set(Pp.x, Pp.y + 1.5, Pp.z).project(camera);
    postMat.uniforms.uFocus.value += (Math.min(0.75, Math.max(0.25, v3.y * 0.5 + 0.5 + 0.08)) - postMat.uniforms.uFocus.value) * Math.min(1, dt * 5);
    flash = Math.max(0, flash - dt * 3);
    // finale fireworks around you
    if (party > 0) {
      party -= dt;
      if (Math.random() < dt * 5) {
        const a = Math.random() * TAU;
        burst(Pp.x + Math.cos(a) * 12, Pp.y + 4 + Math.random() * 10, Pp.z - 6 + Math.sin(a) * 6, [['#ffd23f', '#ffffff'], ['#ff86cf', '#ffffff'], ['#9fe6ff', '#ffffff'], ['#9b6bff', '#ffd23f']][Math.floor(Math.random() * 4)], 36, 9, 0.28, 1.5, 0);
      }
    }
    postMat.uniforms.uFlash.value = flash * 0.6;
  }

  // ── events ──
  function popSim(idx, cause) {
    const b = sim[idx];
    if (!b) return;
    sim.splice(idx, 1);
    const c = COLS[b.col].hex;
    burst(b.x, b.y, b.z, [c, c, '#ffffff'], 14, 6, 0.16, 6, 1);
    return b;
  }
  function fx(e, s) {
    switch (e.k) {
      case 'pick':
      case 'catch':
        simAdd(e.col, e.x, e.y + (e.k === 'pick' ? 1.3 : 1.8), e.z);
        burst(e.x, e.y + 1.3, e.z, ['#ffffff', COLS[e.col].hex], 6, 2.5, 0.12, 1, 2);
        break;
      case 'pump':
        simAdd('r', hand.x, hand.y, hand.z);
        burst(hand.x, hand.y + 0.5, hand.z, ['#ffffff'], 6, 2, 0.1, 0, 1);
        break;
      case 'swap': {
        // the least useful one floats away, the new one joins
        let idx = sim.findIndex((b) => b.col === e.out);
        if (idx < 0) idx = 0;
        const b = sim.splice(idx, 1)[0];
        if (b) flyers.push({ away: true, x: b.x, y: b.y, z: b.z, vx: (Math.random() - 0.5) * 2, vy: 1.5, vz: (Math.random() - 0.5) * 2, col: b.col, t: 0 });
        simAdd(e.col, e.x, e.y, e.z);
        break;
      }
      case 'pop':
        popSim(Math.min(e.idx, sim.length - 1), e.cause);
        cam.shake = Math.max(cam.shake, 0.5);
        squash = 0.6;
        break;
      case 'tie': {
        let idx = -1;
        for (let i = sim.length - 1; i >= 0; i--)
          if (sim[i].col === e.col) {
            idx = i;
            break;
          }
        const b = idx >= 0 ? sim.splice(idx, 1)[0] : { x: hand.x, y: hand.y + 2, z: hand.z };
        if (e.id === 'doghouse') {
          const prev = flyers.filter(f => f.slot !== undefined).at(-1);
          const delay = prev ? Math.max(0, 0.35 - prev.t) : 0;
          flyers.push({ x: b.x, y: b.y, z: b.z, col: e.col, slot: rings.length - e.left - 1, t: -delay, dur: 0.48 });
          break;
        }
        const p = liftPos(s, e.id);
        const o = LIFT[e.id];
        const top = o.id === 'clock' ? 42 : o.id === 'ferris' ? 26 : o.h;
        flyers.push({ x: b.x, y: b.y, z: b.z, tx: p.x, ty: p.y + top + 2.6, tz: p.z, col: e.col, t: 0, dur: 0.4 });
        break;
      }
      case 'lift': {
        const p = liftPos(s, e.id);
        const o = LIFT[e.id];
        if (e.id === 'doghouse') {
          burst(p.x, p.y + 0.2, p.z, ['#fff2ca', '#ffde96'], 12, 3, 0.15, 4, 2);
          break;
        }
        burst(p.x, p.y + 1, p.z, ['#ffffff', '#ffe27a', '#ff86cf', '#9fe6ff'], 50, 9, 0.3, 6, 6);
        cam.shake = Math.max(cam.shake, o.big ? 1.4 : 0.8);
        cam.focus = e.id;
        cam.focusT = o.big ? 4.2 : 2.6;
        flash = o.big ? 0.8 : 0.4;
        break;
      }
      case 'arrive': {
        const o = LIFT[e.id];
        burst(o.slot[0], o.slot[1] + 2, o.slot[2], ['#ffffff', '#ffd23f', '#ff86cf', '#5cc94a'], 40, 8, 0.3, 5, 5);
        break;
      }
      case 'rescue':
        burst(e.x, e.y + 1.5, e.z, ['#ffd23f', '#ffffff', '#ff86cf'], 30, 6, 0.22, 5, 5);
        break;
      case 'star':
        burst(e.x, e.y, e.z, ['#ffd23f', '#ffffff'], 18, 6, 0.18, 2, 3);
        break;
      case 'driftpop':
        burst(e.x, e.y + 1.8, e.z, [COLS[e.col].hex, '#ffffff'], 10, 4, 0.14, 5, 1);
        break;
      case 'fall':
        cam.shake = Math.max(cam.shake, 0.9);
        break;
      case 'boing':
        squash = 1;
        burst(e.x, e.y + 0.2, e.z, ['#ffffff', '#fff3a0'], 14, 5, 0.18, 8, 3);
        break;
      case 'thud':
        squash = 1;
        cam.shake = Math.max(cam.shake, 0.6);
        burst(e.x, e.y + 0.2, e.z, ['#e8dcc8', '#ffffff'], 16, 5, 0.22, 8, 2);
        break;
      case 'land':
        squash = 0.6;
        burst(e.x, e.y + 0.1, e.z, ['#ffffff'], 6, 3, 0.14, 8, 1);
        break;
      case 'jump':
      case 'kick':
        squash = 0.5;
        burst(e.x, e.y + 0.2, e.z, ['#ffffff'], 6, 3, 0.12, 6, 1);
        break;
      case 'zap':
        flash = 1;
        cam.shake = Math.max(cam.shake, 0.7);
        burst(e.x, e.y - 20, e.z, ['#fff7b0', '#ffffff'], 20, 8, 0.2, 0, 0);
        break;
      case 'guard':
        guardFx = 0.6;
        burst(e.x, e.y, e.z, ['#5cc6f0', '#ffffff', '#ffd23f'], 16, 6, 0.18, 4, 2);
        break;
      case 'bounce':
        burst(e.x, e.y, e.z, ['#ffffff', '#bfe6ff'], 8, 4, 0.14, 4, 1);
        break;
      case 'moon':
        flash = 1;
        cam.shake = 1.2;
        party = 6;
        for (let i = 0; i < 6; i++) burst(MOON.x + (Math.random() - 0.5) * 30, MOON.y - 10 + Math.random() * 20, MOON.z + 10, ['#ffd23f', '#ff86cf', '#9fe6ff', '#ffffff', '#9b6bff'], 30, 10, 0.3, 2, 3);
        break;
      case 'slip':
        burst(e.x, e.y, e.z, ['#ffffff'], 8, 3, 0.2, 4, 0);
        break;
    }
  }
  // keep the sim in step with the rules (after loads, dev cheats, etc.)
  function syncBunch(s) {
    if (sim.length > s.bunch.length) sim.length = s.bunch.length;
    while (sim.length < s.bunch.length) simAdd(s.bunch[sim.length], hand.x || s.p.x, (hand.y || s.p.y) + 2, hand.z || s.p.z);
    for (let i = 0; i < sim.length; i++) sim[i].col = s.bunch[i];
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
    postMat.uniforms.uMax.value = 2.0 * pr;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.75 ? 54 : 42;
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
  function project(x, y, z) {
    v3.set(x, y, z).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v3.y * 0.5 + 0.5) * canvas.clientHeight, behind: v3.z > 1 };
  }
  function openingDistance() {
    return 6.85 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  }
  function snap(s) {
    cam.lx = s.p.x;
    cam.ly = s.p.y + 2;
    cam.lz = s.p.z;
    cam.d = s.lift.doghouse.st === 'ground' && Math.hypot(s.p.x, s.p.z - 21) < 10 ? Math.max(18, openingDistance()) : 14;
    cam.focus = null;
    sim.length = 0;
    trail.length = 0;
    flyers.length = 0;
    syncBunch(s);
    for (const b of sim) b.sc = 1;
  }
  return {
    renderer,
    camera,
    update,
    render,
    fx,
    syncBunch,
    setQuality,
    resize,
    project,
    snap,
    burst,
    get hand() {
      return hand;
    },
    friends,
    trail,
  };
}
