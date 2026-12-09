// 蚂蚁搬家大队 — the 3D miniature world. Loopit look: NeutralToneMapping, sky IBL, warm key +
// sky fill + cool rim, soft shadows, toy materials with ink outlines, tilt-shift post.
// The camera is low and close: you are an ant, a sneaker is a mountain.
import * as T from 'three';
import { PUDDLES, NESTS, BOUNDS, GATES, OBST, WEBS, SPRINKLER, FRIENDS, FOODS, FOOD, CRITTERS, PLATEAU, TAU, ZONES, height, groundY, zoneAt, blocked, rng, needOf, linePos, chambersAt, dayPhase, nightK, ALL_OPEN } from './rules.mjs';
import { merge, toyMaterial, outlineMaterial, surfaceMaterial, rod, antParts, antGeo, antMaterials, foodGeo, grassBlade, propGeo, critterGeo, anthillGeo, redNestGeo, flagGeo } from './models.mjs';
const SUN_DIR = new T.Vector3(-0.45, 0.75, 0.55).normalize();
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
        lit += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * 2.6 * texelSize, shadowCoord.z );
        w += 1.0;
      }
      return mix( 1.0, lit / w, shadowIntensity );
    }
    return 1.0;
  }
  `;
  T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + body + chunk.slice(end);
}

function thumbScene() {
  const scene = new T.Scene();
  const key = new T.DirectionalLight('#fff0c2', 3.2);
  key.position.set(-3, 5, 4);
  const rimL = new T.DirectionalLight('#d6f5ff', 0.9);
  rimL.position.set(4, 2, -3);
  scene.add(key, rimL, new T.HemisphereLight('#a8e4ff', '#ffe0b0', 1.3));
  return scene;
}
// album portraits: every skin and every toy

// album portraits: foods, critters, and the leader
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
    line = outlineMaterial(shared, 0.03);
  const cam = new T.PerspectiveCamera(26, 1, 0.01, 500);
  const out = {};
  const shot = (g, key, yaw = 0.6, dir = [0.4, 0.55, 1]) => {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    const m = new T.Mesh(g, mat),
      o = new T.Mesh(g, line);
    o.scale.setScalar(1);
    m.position.copy(c).multiplyScalar(-1);
    o.position.copy(m.position);
    const pivot = new T.Group();
    pivot.add(m, o);
    pivot.rotation.y = yaw;
    scene.add(pivot);
    g.computeBoundingSphere();
    const d = (g.boundingSphere.radius / Math.sin(T.MathUtils.degToRad(13))) * 0.9;
    // outline width scales with the model
    line.onBeforeCompile = line.onBeforeCompile;
    cam.position.set(...dir).normalize().multiplyScalar(d);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    out[key] = canvas.toDataURL('image/png');
    scene.remove(pivot);
  };
  for (const f of FOODS) shot(foodGeo(f.id), 'food:' + f.id);
  for (const c of CRITTERS) shot(c.id === 'foot' ? propGeo('sneaker') : c.id === 'sprinkler' ? propGeo('sprinkler') : c.id === 'rival' ? antGeo('rival') : critterGeo(c.id), 'critter:' + c.id, c.id === 'bird' ? 0.4 : 0.6);
  shot(antGeo('leader'), 'leader', 0.5);
  r.dispose();
  r.forceContextLoss?.();
  return out;
}

const GROUND_COL = (x, z) => {
  // each zone its own ground: lawn, garden beds, park grass, flower bed, compost soil,
  // kitchen tiles, mossy tree roots; a worn dirt path runs north the whole way
  const zi = zoneAt(z);
  const Z = ZONES[zi];
  const path = Math.abs(x - Math.sin(z * 0.03) * 10) < 3.4 + Math.sin(z * 0.3) * 0.6;
  if (zi === 5) return (Math.floor(x / 6 + 100) + Math.floor(z / 6 + 100)) % 2 ? '#f4ece0' : '#e2d6c4';
  if (path) return zi === 4 ? '#6a4a30' : '#d8b07a';
  if (zi === 1 && Math.floor((x + 200) / 26) % 2 === 0 && Math.abs(((x + 200) % 26) - 13) > 2) return Math.floor(z * 1.4) % 2 ? '#8a5a3a' : '#7a4e32';
  if (zi === 3 && Math.sin(x * 0.12) * Math.sin(z * 0.1) > 0.45) return '#9a6a46';
  const k = Math.sin(x * 0.21 + z * 0.13) + Math.sin(x * 0.07 - z * 0.19);
  return k > 0.3 ? Z.ground[0] : Z.ground[1];
};

export function createView(canvas) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2),
    qual = 1;
  const scene = new T.Scene();
  const SKY = new T.Color('#a8e0ff');
  scene.background = SKY;
  scene.fog = new T.Fog(SKY.clone(), 100, 230);
  const camera = new T.PerspectiveCamera(42, 1, 0.5, 235); // far zones fall out of the frustum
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
            vec3 top = vec3(0.11,0.56,0.94), hor = vec3(0.78,0.93,1.0), gnd = vec3(0.6,0.8,0.45);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.96,0.81) * (pow(s, 34.0) * 1.55 + pow(s, 5.0) * 0.16);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.36;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#fff0c8', 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.intensity = 0.78;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
  const rim = new T.DirectionalLight('#cfe8ff', 0.9);
  const hemi = new T.HemisphereLight('#a6dcff', '#8fbf60', 0.42);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.05);
  const inkBig = outlineMaterial(shared, 0.18);
  const foodInk = outlineMaterial(shared, 0.025);
  const surf = surfaceMaterial(shared, 0.1, 0.35);
  const fadeables = [];
  // big things between the camera and the leader fade out (each gets its own material)
  const addFade = (g, x, y, z, line = ink) => {
    const mat = toy.clone();
    mat.onBeforeCompile = toy.onBeforeCompile;
    mat.customProgramCacheKey = toy.customProgramCacheKey;
    mat.transparent = true;
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    const o = new T.Mesh(g, line);
    m.add(o);
    scene.add(m);
    g.computeBoundingSphere();
    fadeables.push({ m, o, mat, k: 1 });
    return m;
  };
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
  function scatter(g, list, line = ink, cast = true) {
    const mesh = new T.InstancedMesh(g, toy, list.length);
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y ?? 0, o.z);
      dmy.rotation.set(o.rx || 0, o.r || 0, o.rz || 0);
      dmy.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(o.c || '#ffffff'));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (line) {
      const o = new T.InstancedMesh(g, line, list.length);
      o.instanceMatrix = mesh.instanceMatrix;
      scene.add(o);
    }
    return mesh;
  }
  const R = rng(4242);
  let kitchenSun = null;

  // ── ground ─────────────────────────────────────────
  {
    const W = BOUNDS.x1 - BOUNDS.x0 + 80,
      D = BOUNDS.z1 - BOUNDS.z0 + 80;
    const g = new T.PlaneGeometry(W, D, Math.round(W / 3.2), Math.round(D / 3.2));
    g.rotateX(-Math.PI / 2);
    g.translate((BOUNDS.x0 + BOUNDS.x1) / 2, 0, (BOUNDS.z0 + BOUNDS.z1) / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getZ(i)) - (groundY(p.getZ(i)) > 0 ? 0.02 : 0));
    const gm = surfaceMaterial(shared, 0.1, 0.35);
    const base = gm.onBeforeCompile;
    gm.onBeforeCompile = (sh) => {
      base(sh);
      sh.fragmentShader = sh.fragmentShader.replace(
        'diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;',
        `diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;
        float zz = vWP.z, xx = vWP.x;
        if (zz < -463.0 && zz > -563.0) {
          // kitchen tiles: cream checks, grout lines, a soft shine
          vec2 c = vec2(xx, zz) / 6.0;
          vec2 f = abs(fract(c) - 0.5);
          float grout = 1.0 - smoothstep(0.455, 0.47, max(f.x, f.y));
          float chk = mod(floor(c.x) + floor(c.y), 2.0);
          diffuseColor.rgb = mix(vec3(0.46, 0.36, 0.28), mix(vec3(0.88, 0.76, 0.6), vec3(0.74, 0.58, 0.42), chk), grout);
          diffuseColor.rgb *= 0.94 + 0.08 * vn(vec3(floor(c.x), 0.0, floor(c.y)) * 3.7);
          diffuseColor.rgb += vec3(0.04) * smoothstep(0.7, 1.0, sin(c.x * 3.1 + c.y * 1.3)) * grout;
        } else if (zz < -68.0 && zz > -160.0) {
          // vegetable garden: furrows across the beds
          float fur = sin(zz * 2.2) * 0.5 + 0.5;
          diffuseColor.rgb *= 1.0 - fur * 0.07;
        } else if (zz < -376.0 && zz > -460.0) {
          // compost: layered debris, crumbs and twig bits
          float lay = sin(zz * 0.9 + sin(xx * 0.3) * 2.0) * 0.5 + 0.5;
          float crumb = smoothstep(0.86, 0.95, vn(vec3(xx, 0.0, zz) * 1.6));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.04, 0.86), lay * 0.3);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.56, 0.36), crumb * 0.35);
        }
        // muddy banks along the water
        float mud = 0.0;
        mud = max(mud, 1.0 - smoothstep(0.0, 4.0, min(abs(zz + 60.0), abs(zz + 68.0))));
        mud = max(mud, 1.0 - smoothstep(0.0, 4.0, min(abs(zz + 160.0), abs(zz + 168.0))));
        mud = max(mud, 1.0 - smoothstep(0.0, 5.0, min(abs(zz + 240.0), abs(zz + 272.0))));
        mud = max(mud, 1.0 - smoothstep(0.0, 4.0, min(abs(zz + 370.0), abs(zz + 376.0))));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.38, 0.26), mud * 0.55);`,
      );
    };
    const m = new T.Mesh(merge([[g, [0, 0, 0], [1, 1, 1], (x, y, z) => GROUND_COL(x, z)]]), gm);
    m.receiveShadow = true;
    scene.add(m);
  }
  // the kitchen floor is a step up: front and back faces, a doormat, the back door frame
  add(
    merge([
      ['box', [0, PLATEAU / 2, -463.2], [280, PLATEAU, 0.6], (x, y) => (Math.floor(y * 0.5) % 2 ? '#c4bcb0' : '#b8b0a4')],
      ['box', [0, PLATEAU / 2, -562.8], [280, PLATEAU, 0.6], (x, y) => (Math.floor(y * 0.5) % 2 ? '#c4bcb0' : '#b8b0a4')],
      [new T.PlaneGeometry(44, 14, 22, 2).rotateX(-Math.PI / 2), [12, PLATEAU + 0.12, -474], [1, 1, 1], (x) => (Math.floor(x + 100) % 2 ? '#a05a3a' : '#b86a46')],
      ...[-1, 1].map((sx) => ['box', [-12 + sx * 22, PLATEAU + 30, -562], [4, 60, 4], '#f6e6c8']),
      ['box', [-12, PLATEAU + 58, -562], [48, 4, 4], '#f6e6c8'],
    ]),
    0,
    0,
    0,
    inkBig,
  );
  // water: stream, ditch, pond, gutter (a soft animated shader)
  const waterMat = new T.MeshStandardMaterial({ color: '#5cc6f0', roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.88 });
  waterMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader =
      'varying vec3 vW; uniform float uTime;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float w = sin(vW.x * 0.6 + uTime * 1.6) * sin(vW.z * 0.5 - uTime * 1.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.98, 1.0), smoothstep(0.7, 0.95, w) * 0.6);`,
      );
  };
  for (const g of GATES.slice(0, 4)) {
    const wm = waterMat.clone();
    wm.onBeforeCompile = (sh) => {
      waterMat.onBeforeCompile(sh);
      sh.uniforms.uEdge = { value: new T.Vector2(g.z0, g.z1) };
      sh.fragmentShader =
        'uniform vec2 uEdge;\n' +
        sh.fragmentShader.replace(
          'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.98, 1.0), smoothstep(0.7, 0.95, w) * 0.6);',
          `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.98, 1.0), smoothstep(0.7, 0.95, w) * 0.6);
          float ed = min(vW.z - uEdge.x, uEdge.y - vW.z);
          float foam = 1.0 - smoothstep(0.0, 0.9 + 0.3 * sin(vW.x * 1.3 + uTime * 2.0), ed);
          float rip = smoothstep(0.85, 1.0, sin(ed * 4.0 - uTime * 2.5)) * (1.0 - smoothstep(0.5, 4.0, ed));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), clamp(foam * 0.85 + rip * 0.35, 0.0, 1.0));
          diffuseColor.rgb *= mix(1.0, 0.82, smoothstep(2.0, 12.0, ed));`,
        );
    };
    wm.customProgramCacheKey = () => 'water' + g.id;
    const m = new T.Mesh(new T.BoxGeometry(BOUNDS.x1 - BOUNDS.x0 + 80, 0.4, g.z1 - g.z0), wm);
    m.position.set(0, -0.05, (g.z0 + g.z1) / 2);
    m.receiveShadow = true;
    scene.add(m);
    add(merge([-1, 1].map((sd) => ['box', [0, 0.12, (sd < 0 ? g.z0 : g.z1) + sd * 0.3], [280, 0.3, 1.2], g.id === 'chain' ? '#b86a46' : '#a5784a'])), 0, 0, 0, null, scene, false);
  }
  // lily pads and reeds on the pond
  const P0 = GATES[2];
  scatter(
    merge([['disc', [0, 0, 0], [1, 0.08, 1], (x, y, z) => (Math.atan2(z, x) > -0.3 && Math.atan2(z, x) < 0.3 ? '#5cc6f0' : '#5cc94a')]]),
    Array.from({ length: 30 }, () => ({ x: -90 + R() * 180, z: P0.z0 + 2 + R() * (P0.z1 - P0.z0 - 4), y: 0.18, s: 3 + R() * 3, r: R() * 6, c: '#ffffff' })).filter((o) => Math.abs(o.x - P0.x) > 8),
    ink,
    false,
  );
  scatter(grassBlade(), Array.from({ length: 90 }, () => ({ x: -95 + R() * 190, z: R() < 0.5 ? P0.z1 - R() * 3 : P0.z0 + R() * 3, sx: 0.7, sz: 0.7, sy: 14 + R() * 12, r: R() * 6, c: '#c8e88a' })).filter((o) => Math.abs(o.x - P0.x) > 6), ink);
  // ── props ──────────────────────────────────────────
  for (const o of OBST) if (o.prop) addFade(propGeo(o.prop), o.x, groundY(o.z), o.z, o.prop === 'spoon' || o.prop === 'mouseHole' ? ink : inkBig).rotation.y = o.ry ?? (o.prop === 'sneaker' ? 0.5 : o.prop === 'slipper' ? -0.4 : R() * 6);
  // ── kitchen dressing: contact shadows, the table's shade, spills, crumbs, window light ──
  {
    const KY = PLATEAU + 0.04;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 64, 64);
    const softTex = new T.CanvasTexture(cv);
    const shadeMat = new T.MeshBasicMaterial({ color: '#3a2414', map: softTex, transparent: true, opacity: 0.5, depthWrite: false });
    const shade = (x, z, w, d, op = 0.5, ry = 0) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), op === 0.5 ? shadeMat : Object.assign(shadeMat.clone(), { opacity: op }));
      m.position.set(x, KY, z);
      m.rotation.y = ry;
      m.renderOrder = 1;
      scene.add(m);
    };
    for (const o of OBST)
      if (o.prop && o.z < -463 && o.z > -563 && o.prop !== 'mouseHole' && o.prop !== 'slipper') {
        const k = { tableLeg: 22, chairleg: 16, fridge: 66, bowl: 26, cereal: 40, sugarBag: 28, broom: 34, spoon: 30 }[o.prop] || o.r * 3;
        shade(o.x + (o.prop === 'fridge' ? 10 : 2), o.z + 2, k, o.prop === 'fridge' ? 60 : o.prop === 'broom' || o.prop === 'cereal' ? k * 0.6 : k, 0.62, o.ry || 0);
      }
    // the table top far above throws one big soft shade; the chair seat a smaller one
    shade(60, -506, 70, 76, 0.3);
    shade(-15, -524, 54, 50, 0.24);
    // skirting boards along both walls, with the dark line where they meet the tiles
    for (const sx of [-1, 1]) add(merge([['box', [sx * 103.6, PLATEAU + 3.5, -513], [2.8, 7, 99], '#fff4e2'], ['box', [sx * 102.1, PLATEAU + 7.1, -513], [0.8, 0.8, 99], '#e8d4b8'], ['box', [sx * 102.1, PLATEAU + 0.25, -513], [0.4, 0.5, 99], '#5a4030']]), 0, 0, 0, null, scene, false);
    // sticky juice puddles (glossy, slow the line down)
    const puddleMat = new T.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.82, roughness: 0.05, clearcoat: 1, depthWrite: false });
    for (const p of PUDDLES) {
      const parts = [];
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + p.x,
          rr = i ? p.r * (0.38 + ((i * 37) % 10) / 40) : p.r * 0.7;
        parts.push(['disc', [i ? Math.cos(a) * p.r * 0.45 : 0, 0, i ? Math.sin(a) * p.r * 0.45 : 0], [rr, 0.12, rr], p.c]);
      }
      parts.push(['disc', [-p.r * 0.25, 0.08, -p.r * 0.2], [p.r * 0.12, 0.04, p.r * 0.06], '#ffd89a'], ['disc', [-p.r * 0.05, 0.08, -p.r * 0.3], [p.r * 0.05, 0.04, p.r * 0.04], '#ffd89a']);
      const m = new T.Mesh(merge(parts), puddleMat);
      m.position.set(p.x, KY + 0.02, p.z);
      m.renderOrder = 2;
      scene.add(m);
    }
    // kibble round the pet bowl, flakes from the cereal box, cubes from the sugar bag
    const kib = [],
      flk = [],
      cub = [];
    const near = (cx0, cz0, n, r0, r1, f) => {
      for (let i = 0; i < n; i++) {
        const a = R() * TAU,
          d = r0 + Math.pow(R(), 1.4) * r1;
        f(cx0 + Math.cos(a) * d, cz0 + Math.sin(a) * d * 0.8, i);
      }
    };
    near(24, -500, 20, 9.5, 12, (x, z, i) => kib.push({ x, y: KY + 0.3, z, s: 0.55 + R() * 0.3, r: R() * 6, c: i % 3 ? '#9a5e33' : '#c4803e' }));
    near(-26, -474, 34, 1, 16, (x, z, i) => flk.push({ x: x + 6, y: KY + 0.2, z, sx: 0.9 + R() * 0.6, sy: 0.28, sz: 0.8 + R() * 0.5, r: R() * 6, rx: (R() - 0.5) * 0.6, c: ['#ffcf5a', '#f0a840', '#ffe08a'][i % 3] }));
    near(66, -470, 20, 7, 12, (x, z, i) => cub.push({ x, y: KY + 1.1, z, s: 2.2, r: R() * 1.5, c: i % 4 ? '#ffffff' : '#fff4dc' }));
    scatter(merge([['lowball', [0, 0, 0], [1, 0.8, 1], 'tint']]), kib, ink);
    scatter(merge([['lowball', [0, 0, 0], [1, 1, 1], 'tint']]), flk, null);
    scatter(merge([['rbox', [0, 0, 0], [1, 1, 1], 'tint']]), cub, ink);
    // warm window light falling across the tiles (two windows, four panes each)
    const sunMat = new T.MeshBasicMaterial({ color: '#ffb860', transparent: true, opacity: 0.26, blending: T.AdditiveBlending, depthWrite: false });
    const panes = [];
    for (const [wx, wz] of [[10, -488], [-44, -530]])
      for (const [px, pz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const g = new T.PlaneGeometry(13, 16).rotateX(-Math.PI / 2);
        const pa = g.attributes.position;
        for (let i = 0; i < pa.count; i++) pa.setX(i, pa.getX(i) - pa.getZ(i) * 0.7);
        panes.push([g, [wx + px * 14 - pz * 12, KY + 0.05, wz + pz * 17.5], [1, 1, 1], '#ffffff']);
      }
    const sunM = new T.Mesh(merge(panes), sunMat);
    sunM.renderOrder = 3;
    scene.add(sunM);
    kitchenSun = sunM;
  }
  const plane = (w, d, sx, sz) => new T.PlaneGeometry(w, d, sx, sz).rotateX(-Math.PI / 2);
  add(merge([[plane(36, 30, 24, 20), [30, 0.14, -24], [1, 1, 1], (x, y, z) => ((Math.floor((x - 12) / 3) + Math.floor((z + 39) / 3)) % 2 ? '#ff6a6a' : '#fff4e8')], ['rbox', [30, 0.45, -9.2], [36, 0.7, 1.4], '#ff6a6a']]), 0, 0, 0, null, scene, false);
  // per-zone scatter (one instanced mesh per zone so far zones are culled)
  const flowerG = merge([
    ['cyl', [0, 9, 0], [0.35, 18, 0.35], '#4fa83a'],
    ...Array.from({ length: 8 }, (_, i) => ['lowball', [Math.cos(i * 0.785) * 2.2, 18.3, Math.sin(i * 0.785) * 2.2], [1.5, 0.3, 0.8], 'tint', [0, -i * 0.785, 0]]),
    ['ball', [0, 18.6, 0], [1.2, 0.6, 1.2], '#ffd23f'],
    ['ball', [1.6, 7, 0], [2.4, 0.2, 1.0], '#6cc44a', [0, 0, -0.4]],
  ]);
  const bladeG = grassBlade();
  const pebbleG = merge([['lowball', [0, 0.3, 0], [1, 0.6, 0.85], 'tint']]);
  const hedgeG = merge([['lowball', [0, 7, 0], [7, 9, 6], 'tint']]);
  const scrapG = merge([
    ['box', [-0.5, 0.04, 0], [1.3, 0.06, 1.4], 'tint'],
    ['box', [0.62, 0.1, 0], [1.1, 0.06, 1.4], 'tint', [0, 0, 0.14]],
  ]);
  const free = (x, z) => !blocked(x, z, ALL_OPEN) && !NESTS.some((n) => Math.hypot(x - n.x, z - n.z) < n.mound + 4) && Math.abs(x - Math.sin(z * 0.03) * 10) > 5;
  ZONES.forEach((Z, zi) => {
    const blades = [],
      flowers = [],
      pebbles = [],
      hedges = [],
      scraps = [];
    const area = (Z.z1 - Z.z0) * 200;
    const nb = zi === 5 ? 0 : zi === 4 ? 120 : Math.round(area / 45);
    for (let i = 0; i < nb; i++) {
      const z = Z.z0 + R() * (Z.z1 - Z.z0),
        x = BOUNDS.x0 + R() * (BOUNDS.x1 - BOUNDS.x0);
      const edge = Math.abs(x) > 80 || R() < 0.22;
      if (!edge || !free(x, z) || NESTS.some((n) => Math.hypot(x - n.x, z - n.z) < n.r * 0.8)) continue;
      blades.push({ x, z, sx: 0.5 + R() * 0.4, sz: 0.5, sy: (Math.abs(x) > 80 ? 11 : 4) + R() * 9, r: R() * 6, c: zi === 4 ? '#c8b070' : zi === 6 ? '#d8f0c0' : '#ffffff' });
    }
    const nf = zi === 3 ? 140 : zi === 5 || zi === 4 ? 0 : 22;
    for (let i = 0; i < nf; i++) {
      const z = Z.z0 + R() * (Z.z1 - Z.z0),
        x = (zi === 3 ? R() * 2 - 1 : (R() < 0.5 ? -1 : 1) * (0.45 + R() * 0.5)) * 92;
      // keep tall flowers out of territories and off the path so they never hide the action
      if (!free(x, z) || NESTS.some((n) => Math.hypot(x - n.x, z - n.z) < n.r + 6) || Math.abs(x - Math.sin(z * 0.03) * 10) < 16) continue;
      flowers.push({ x, z, s: (zi === 3 ? 0.45 : 0.7) + R() * (zi === 3 ? 0.4 : 0.7), r: R() * 6, c: ['#ffffff', '#ffb3d6', '#ffe27a', '#b8a0ff', '#ff7a6a'][i % 5] });
    }
    for (let i = 0; i < (zi === 5 ? 30 : 120); i++) {
      const z = Z.z0 + R() * (Z.z1 - Z.z0),
        x = BOUNDS.x0 + R() * (BOUNDS.x1 - BOUNDS.x0);
      if (!free(x, z)) continue;
      pebbles.push({ x, y: groundY(z), z, s: 0.4 + R() * 1.1, r: R() * 6, c: zi === 5 ? ['#fff6e0', '#ffffff', '#ffe8a0'][i % 3] : ['#c8beb2', '#b8ac9e', '#d8cfc4', '#a89a8a'][i % 4] });
    }
    if (zi === 4)
      for (let i = 0; i < 70; i++) {
        const z = Z.z0 + R() * (Z.z1 - Z.z0),
          x = BOUNDS.x0 + R() * (BOUNDS.x1 - BOUNDS.x0);
        if (!free(x, z)) continue;
        scraps.push({ x, y: groundY(z) + 0.02, z, s: 0.8 + R() * 1.6, r: R() * 6, c: ['#ff9a3d', '#a6d46a', '#fff0c8', '#c98f45', '#ff6a6a'][i % 5] });
      }
    if (zi !== 5)
      for (let i = 0; i < Math.round((Z.z1 - Z.z0) / 7.5); i++)
        for (const sx of [-1, 1]) hedges.push({ x: sx * (106 + R() * 4), z: Z.z1 - i * 7.5, s: 1 + R() * 0.3, r: R() * 6, c: zi === 4 ? ['#6a8a3a', '#5a7a30'][i % 2] : ['#5cc94a', '#4fb84a', '#6cd05a'][i % 3] });
    if (blades.length) scatter(bladeG, blades, ink, false);
    if (flowers.length) scatter(flowerG, flowers, ink);
    if (pebbles.length) scatter(pebbleG, pebbles, ink, false);
    if (hedges.length) scatter(hedgeG, hedges, ink);
    if (scraps.length) scatter(scrapG, scraps, ink, false);
  });
  {
    const tuftG = merge([0, 1, 2].map((i) => ['cone4', [Math.cos(i * 2.1) * 0.25, 0.6, Math.sin(i * 2.1) * 0.25], [0.18, 1.3, 0.08], 'tint', [Math.sin(i * 2.1) * 0.35, i, -Math.cos(i * 2.1) * 0.35]]));
    const crumbG = merge([['lowball', [0, 0.12, 0], [0.35, 0.22, 0.3], 'tint']]);
    ZONES.forEach((Z, zi) => {
      const tufts = [],
        bits = [];
      for (let i = 0; i < 260; i++) {
        const z = Z.z0 + R() * (Z.z1 - Z.z0);
        const side = R() < 0.5 ? -1 : 1;
        const x = Math.sin(z * 0.03) * 10 + side * (4 + R() * 12);
        if (!free(x, z)) continue;
        if (zi === 5 || R() < 0.45) bits.push({ x, y: groundY(z), z, s: 0.6 + R() * 0.9, r: R() * 6, c: zi === 5 ? ['#fff6e0', '#ffe8a0', '#e0a45a'][i % 3] : zi === 4 ? ['#a6d46a', '#ff9a3d', '#c98f45'][i % 3] : ['#c8beb2', '#b8ac9e', '#d8cfc4'][i % 3] });
        else tufts.push({ x, z, s: 0.7 + R() * 0.8, r: R() * 6, c: zi === 4 ? '#b8a060' : zi === 6 ? '#8fd070' : '#7ad06a' });
      }
      if (tufts.length) scatter(tuftG, tufts, null, false);
      if (bits.length) scatter(crumbG, bits, null, false);
    });
  }
  // the kitchen walls left and right, the big tree trunk and roots at the far end
  for (const sx of [-1, 1]) addFade(merge([['box', [sx * 108, PLATEAU + 25, -513], [6, 50, 98], '#f6e6c8'], ['box', [sx * 104.8, PLATEAU + 2, -513], [0.6, 4, 98], '#ffffff']]), 0, 0, 0, inkBig);
  add(
    merge([
      ['cyl', [0, 40, -680], [70, 80, 30], (x, y, z) => (Math.floor((Math.atan2(z + 680, x) + 4) * 8 + y * 0.08) % 2 ? '#8a5a3a' : '#7a4e32')],
      ...Array.from({ length: 6 }, (_, i) => ['cone', [-80 + i * 32, 3, -650 + (i % 2) * 6], [6, 10, 6], '#7a4e32', [0.9, 0, (i - 2.5) * 0.2]]),
      ...Array.from({ length: 10 }, (_, i) => ['lowball', [-90 + i * 20, 1, -650 + (i % 3) * 5], [5, 1.6, 4], '#6cb84a']),
    ]),
    0,
    0,
    0,
    inkBig,
  );
  // webs (a little spider sits in each) and friendly critters
  for (const w of WEBS) {
    const parts = [];
    for (let i = 0; i < 8; i++) parts.push(['box', [Math.cos(i * 0.785) * w.r * 0.5, 0.06, Math.sin(i * 0.785) * w.r * 0.5], [w.r, 0.04, 0.06], '#ffffff', [0, -i * 0.785, 0]]);
    for (let k = 1; k <= 3; k++) parts.push(['torus', [0, 0.06, 0], [(w.r * k) / 3, (w.r * k) / 3, 0.2], '#ffffff', [Math.PI / 2, 0, 0]]);
    const m = new T.Mesh(merge(parts), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
    m.position.set(w.x, 0.05, w.z);
    scene.add(m);
    add(critterGeo('spider'), w.x + w.r * 0.6, 0, w.z - w.r * 0.5, ink).rotation.y = 2.4;
  }
  const friendMesh = FRIENDS.map((f) => add(critterGeo(f.id), f.x, f.id === 'frog' ? 0.2 : 0, f.z, ink));
  // ── nests: home, outposts, the red kingdom; flags and territory tints ──
  const nestFx = NESTS.map((n) => {
    const y0 = groundY(n.z);
    const m = (n.castle ? addFade : add)(n.id === 'home' ? anthillGeo() : redNestGeo(n), n.x, y0, n.z, outlineMaterial(shared, 0.07));
    const fb = add(flagGeo('#1d1f24', '#ffd23f'), n.x + n.mound * 0.5, y0 + n.mound * 0.5, n.z, ink);
    const fr = add(flagGeo('#e8483f', '#ffffff'), n.x + n.mound * 0.5, y0 + n.mound * 0.5, n.z, ink);
    fb.scale.setScalar(n.castle ? 2 : 1.2);
    fr.scale.setScalar(n.castle ? 2 : 1.2);
    const tint = new T.Mesh(new T.CircleGeometry(n.r, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.16, depthWrite: false }));
    tint.position.set(n.x, y0 + 0.08, n.z);
    const edge = new T.Mesh(new T.RingGeometry(n.r - 0.8, n.r, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.5, depthWrite: false }));
    edge.position.copy(tint.position);
    scene.add(tint, edge);
    return { n, m, fb, fr, tint, edge, rip: 0, plant: 1 };
  });
  // fireflies (night)
  const flyMat = new T.MeshBasicMaterial({ color: '#fff58a', transparent: true, opacity: 0.9, depthWrite: false });
  const flies = new T.InstancedMesh(new T.SphereGeometry(0.28, 8, 6), flyMat, 90);
  flies.frustumCulled = false;
  scene.add(flies);
  const flyGlow = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0.18, depthWrite: false }), 90);
  flyGlow.frustumCulled = false;
  scene.add(flyGlow);
  const flySeed = Array.from({ length: 90 }, () => [R() * 2 - 1, R() * 2 - 1, R() * 6.28, 0.5 + R()]);
  // night critters: crickets hopping around near you
  const crickets = Array.from({ length: 4 }, () => {
    const m = add(critterGeo('cricket'), 0, 0, 0, ink);
    m.visible = false;
    return { m, ph: R() * 6 };
  });
  const nightLight = new T.PointLight('#fff2a0', 0, 40, 1.6);
  scene.add(nightLight);

  // ── crossings (built once, they stay) ───────────────
  const antG = antGeo('worker');
  const crossing = {};
  for (const g of GATES) {
    const zc = (g.z0 + g.z1) / 2,
      len = g.z1 - g.z0 + 5;
    let parts;
    if (g.kind === 'bridge')
      parts = [
        ...[-1, 1].map((sx) => ['cyl', [g.x + sx * 3.6, 0.5, zc], [0.45, len, 0.45], '#9a6436', [Math.PI / 2, 0, 0]]),
        ['box', [g.x, 0.5, zc], [7, 0.25, len - 1], (x, y, z) => (Math.floor(z * 0.8) % 2 ? '#7ad06a' : '#6cc44a')],
      ];
    else if (g.kind === 'twig')
      parts = [
        ...[-1, 1].map((sx) => ['cyl', [g.x + sx * 2.2, 0.45, zc], [0.95, len + 2, 0.95], (x, y, z) => (Math.floor(z * 1.2) % 2 ? '#9a6436' : '#8a5a30'), [Math.PI / 2, 0, 0]]),
        ['box', [g.x, 1.18, zc], [6.4, 0.24, len + 1], (x, y, z) => (Math.floor(z * 1.6) % 2 ? '#b5753a' : '#a5683a')],
        ['lowball', [g.x + 3.2, 1.5, zc + 2], [1.2, 0.4, 0.9], '#5cc94a'],
        ['lowball', [g.x - 3.0, 1.4, zc - 2], [1.0, 0.4, 0.8], '#6cc44a'],
      ];
    else if (g.kind === 'boat') {
      parts = [];
      for (let i = 0; i < 5; i++) {
        const z = g.z1 + 1 - i * ((g.z1 - g.z0 + 2) / 5) - 3;
        parts.push(['ball', [g.x, 0.3, z], [4.4, 0.3, 4.4], i % 2 ? '#6cc44a' : '#5cb84a', [0, i * 0.4, 0]]);
        parts.push(['box', [g.x, 0.62, z], [0.3, 0.06, 8], '#4fa83a', [0, i * 0.4, 0]]);
      }
    } else {
      // ladder up to the kitchen floor / slide back down into the garden by the tree
      const up = g.kind === 'ladder';
      const z0 = up ? -452 : -563,
        z1 = up ? -463.2 : -574;
      const y0 = up ? 0 : PLATEAU,
        y1 = up ? PLATEAU : 0;
      parts = [
        ...[-1, 1].map((sx) => rod([g.x + sx * 2.4, y0, z0], [g.x + sx * 2.4, y1, z1], 0.35, '#9a6436')),
        ...Array.from({ length: 9 }, (_, i) => {
          const u = (i + 0.5) / 9;
          return ['cyl', [g.x, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u], [0.22, 4.8, 0.22], up ? '#b5753a' : '#ffb02e', [0, 0, Math.PI / 2]];
        }),
      ];
    }
    crossing[g.id] = add(merge(parts), 0, 0, 0, ink);
    const list = [];
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      let z = g.z1 + 1 - u * (g.z1 - g.z0 + 2),
        y = g.kind === 'boat' ? 0.6 : g.kind === 'twig' ? 1.3 : 0.63;
      if (g.kind === 'ladder') (z = -452 - u * 11), (y = u * PLATEAU + 0.2);
      if (g.kind === 'slide') (z = -563 - u * 11), (y = (1 - u) * PLATEAU + 0.2);
      list.push({ x: g.x + (i % 2 ? 1 : -1) * (g.kind === 'twig' ? 2.9 : g.kind === 'boat' ? 3.4 : g.kind === 'bridge' ? 3.2 : 2.3), y, z, s: 0.9, r: i % 2 ? -Math.PI / 2 : Math.PI / 2, c: '#ffffff' });
    }
    crossing[g.id + 'Ants'] = scatter(antG, list, null, true);
  }
  // ── ants (instanced, legs swing in the shader) ──────
  const AM = antMaterials(shared);
  const MAXA = 360;
  function antMesh(g, n) {
    const ph = new Float32Array(n),
      mv = new Float32Array(n);
    for (let i = 0; i < n; i++) ph[i] = (i * 2.39) % 6.28;
    const gg = g.clone();
    gg.setAttribute('aPhase', new T.InstancedBufferAttribute(ph, 1));
    gg.setAttribute('aMove', new T.InstancedBufferAttribute(mv, 1));
    const m = new T.InstancedMesh(gg, AM.fill, n);
    const o = new T.InstancedMesh(gg, AM.ink, n);
    o.instanceMatrix = m.instanceMatrix;
    m.castShadow = n === 1; // only the leader casts a real shadow; the crowd is too many
    m.frustumCulled = o.frustumCulled = false;
    scene.add(m, o);
    return { m, o, mv: gg.attributes.aMove };
  }
  const workers = antMesh(antG, MAXA);
  const RMAX = 240;
  const rivals = antMesh(antGeo('rival'), RMAX);
  const leader = antMesh(antGeo('leader'), 1);
  const leadRing = new T.Mesh(new T.RingGeometry(0.75, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8, depthWrite: false }));
  const leadGlow = new T.Mesh(new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.28, depthWrite: false }));
  scene.add(leadRing, leadGlow);
  const antShadow = new T.InstancedMesh(new T.CircleGeometry(0.55, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#1e2418', transparent: true, opacity: 0.22, depthWrite: false }), MAXA);
  antShadow.frustumCulled = false;
  antShadow.renderOrder = 1;
  scene.add(antShadow);
  const disp = Array.from({ length: MAXA }, () => ({ x: NESTS[0].x, z: NESTS[0].z, y: 0, yaw: 0, on: false }));
  // dizzy stars over knocked ants
  const starG = merge([['cone4', [0, 0, 0], [0.18, 0.18, 0.05], '#ffd23f']]);
  const stars = new T.InstancedMesh(starG, new T.MeshBasicMaterial({ color: '#ffe27a' }), 90);
  stars.frustumCulled = false;
  scene.add(stars);

  // ── foods on the ground and carried ────────────────
  const foodGeoms = Object.fromEntries(FOODS.map((f) => [f.id, foodGeo(f.id)]));
  const foodPool = new Map(); // id -> mesh
  const foodMat = toyMaterial(shared);
  foodMat.roughness = 0.3;
  foodMat.envMapIntensity = 1.5;
  const blobG = new T.CircleGeometry(0.62, 18).rotateX(-Math.PI / 2);
  const blobMat = new T.MeshBasicMaterial({ color: '#1e2418', transparent: true, opacity: 0.28, depthWrite: false });
  function foodMesh(id, kind) {
    let m = foodPool.get(id);
    if (!m) {
      m = add(foodGeoms[kind], 0, 0, 0, foodInk);
      m.material = foodMat;
      const b = new T.Mesh(blobG, blobMat);
      b.position.y = 0.03;
      b.renderOrder = 1;
      m.add(b);
      m.scale.setScalar(FOOD[kind].s);
      m.userData.kind = kind;
      foodPool.set(id, m);
    }
    m.userData.seen = true;
    return m;
  }
  // light beams over food you could lift now (scouts)
  const beamMat = new T.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.32, depthWrite: false });
  const beams = new T.InstancedMesh(new T.CylinderGeometry(0.35, 0.9, 30, 10, 1, true).translate(0, 15, 0), beamMat, 60);
  beams.frustumCulled = false;
  scene.add(beams);
  // ── hazards ────────────────────────────────────────
  const ringMat = new T.MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.9, depthWrite: false });
  const shadowMat = new T.MeshBasicMaterial({ color: '#1e2b33', transparent: true, opacity: 0.35, depthWrite: false });
  const mkWarn = () => {
    const g = new T.Group();
    const ring = new T.Mesh(new T.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), ringMat.clone());
    const sh = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), shadowMat.clone());
    ring.position.y = 0.15;
    sh.position.y = 0.1;
    g.add(ring, sh);
    g.visible = false;
    scene.add(g);
    return { g, ring, sh };
  };
  const birdWarn = mkWarn(),
    footWarn = mkWarn();
  const birdM = add(critterGeo('bird'), 0, 0, 0, ink);
  birdM.visible = false;
  const beeM = add(critterGeo('bee'), 0, 0, 0, ink);
  beeM.visible = false;
  const beetleM = add(critterGeo('beetle'), 0, 0, 0, ink);
  beetleM.visible = false;
  const footM = add(propGeo('sneaker'), 0, 0, 0, inkBig);
  footM.scale.setScalar(1.25);
  footM.visible = false;
  const sprHead = add(merge([['cyl', [0, 0, 0], [0.4, 0.6, 0.4], '#c4ccd4'], ['box', [0, 0.2, 0], [5, 0.4, 0.5], '#4a9be0']]), SPRINKLER.x, 3, SPRINKLER.z, ink);
  const drops = new T.InstancedMesh(new T.SphereGeometry(0.35, 6, 4), new T.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0.85 }), 80);
  drops.frustumCulled = false;
  scene.add(drops);
  // ── particles ──────────────────────────────────────
  const PN = 400;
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
  // grain streaming into the hole on a delivery
  const stream = [];

  // ── the nest cutaway (lives far away; a second camera looks at it) ──
  const NX = 600;
  const nest = buildNest(add, scatter, NX);

  // ── tilt-shift post ────────────────────────────────
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.42 }, uBand: { value: 0.2 }, uMax: { value: 3 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.9 : (uFocus - vUv.y) * 1.2;
        float r = uMax * smoothstep(uBand, uBand + 0.35, d);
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
        // a soft vignette
        float v = smoothstep(1.25, 0.45, length((vUv - 0.5) * vec2(1.0, 1.3)));
        gl_FragColor = vec4(c.rgb * mix(0.86, 1.0, v), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new T.Scene();
  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), postMat));
  let post = true;

  // ── camera state ───────────────────────────────────
  const cam = { x: NESTS[0].x, z: NESTS[0].z, y: 0, d: 18, shake: 0, yaw: 0, userT: 0 };
  let nestView = 0,
    nestFull = false,
    nestFocus = -1,
    nestT = 0;
  const v3 = new T.Vector3();

  const MOODS = [
    { z: 0, sun: '#ffe6b8', si: 3.3, hs: '#a6dcff', hg: '#9ccf62', hi: 0.42, sky: '#a8e0ff' },
    { z: -110, sun: '#fff2d2', si: 3.4, hs: '#a6dcff', hg: '#8fc458', hi: 0.42, sky: '#aee4ff' },
    { z: -205, sun: '#f0ffe8', si: 3.0, hs: '#9ee8c8', hg: '#6cb84a', hi: 0.48, sky: '#b8ecf0' },
    { z: -320, sun: '#f4f8ff', si: 2.9, hs: '#b8d8ff', hg: '#8fc458', hi: 0.5, sky: '#c4e4ff' },
    { z: -418, sun: '#ffd8a0', si: 3.2, hs: '#ffd8b0', hg: '#7a5a3a', hi: 0.42, sky: '#f4d8b8' },
    { z: -512, sun: '#ffe8c8', si: 2.7, hs: '#ffe6c8', hg: '#a8805a', hi: 0.4, sky: '#f2dcc0' },
    { z: -610, sun: '#e0ecff', si: 2.5, hs: '#a8c8e8', hg: '#4a7a3a', hi: 0.5, sky: '#b0d8e8' },
  ];
  const zmo = { sun: new T.Color(), hs: new T.Color(), hg: new T.Color(), sky: new T.Color() };
  const zc2 = new T.Color();
  function zoneMood(z) {
    let i = 0;
    while (i < MOODS.length - 2 && z < MOODS[i + 1].z) i++;
    const A = MOODS[i],
      B = MOODS[i + 1];
    const k = T.MathUtils.clamp((z - A.z) / (B.z - A.z), 0, 1);
    for (const key of ['sun', 'hs', 'hg', 'sky']) zmo[key].set(A[key]).lerp(zc2.set(B[key]), k);
    return { sun: '#' + zmo.sun.getHexString(), si: A.si + (B.si - A.si) * k, hs: '#' + zmo.hs.getHexString(), hg: '#' + zmo.hg.getHexString(), hi: A.hi + (B.hi - A.hi) * k, sky: '#' + zmo.sky.getHexString() };
  }
  const seg = new T.Vector3(),
    segA = new T.Vector3(),
    cen = new T.Vector3();
  function fadeOccluders(Ld) {
    segA.copy(camera.position);
    seg.set(Ld.x, Ld.y + 1, Ld.z).sub(segA);
    const L2 = seg.lengthSq();
    for (const f of fadeables) {
      const bs = f.m.geometry.boundingSphere;
      cen.copy(bs.center).applyMatrix4(f.m.matrixWorld);
      // closest point on the camera→leader segment
      const u = T.MathUtils.clamp(cen.clone().sub(segA).dot(seg) / L2, 0, 1);
      const d = cen.distanceTo(segA.clone().addScaledVector(seg, u));
      const hide = u > 0.02 && u < 0.97 && d < bs.radius * 0.75;
      f.k += ((hide ? 0.22 : 1) - f.k) * 0.2;
      f.mat.opacity = f.k;
      f.mat.depthWrite = f.k > 0.9;
      f.o.visible = f.k > 0.6;
    }
  }
  function update(s, dt, ui = {}) {
    const t = (shared.uTime.value += dt);
    const Ld = s.lead;
    // day and night: the sun crosses by day, the world turns moonlit blue at night
    const ph = dayPhase(s.t),
      nk = nightK(s.t);
    const a = -1.3 + Math.min(1, ph / 0.55) * 2.6;
    sunDir.set(Math.sin(a) * 0.8, 0.45 + Math.cos(a) * 0.5, 0.45).normalize();
    const dusk = T.MathUtils.clamp((ph - 0.42) / 0.12, 0, 1) * (1 - nk);
    // each zone its own light: warm afternoon yard, green-cool under the leaves, amber compost,
    // bright kitchen, dappled shade under the big tree
    const zm = zoneMood(cam.z);
    sun.color.set(zm.sun).lerp(cc.set('#ff9a5a'), dusk * 0.8).lerp(cc.set('#7f9cff'), nk);
    sun.intensity = zm.si * (1 - nk * 0.9);
    hemi.color.set(zm.hs).lerp(cc.set('#2a3a90'), nk);
    hemi.groundColor.set(zm.hg).lerp(cc.set('#10142e'), nk);
    hemi.intensity = zm.hi * (1 - nk * 0.3);
    scene.environmentIntensity = 0.36 * (1 - nk * 0.85);
    scene.background.set(zm.sky).lerp(cc.set('#ffc8a0'), dusk).lerp(cc.set('#0e1330'), nk);
    scene.fog.color.copy(scene.background);
    renderer.toneMappingExposure = 1.08 - nk * 0.16;
    nightLight.intensity = nk * 40;
    if (kitchenSun) kitchenSun.material.opacity = 0.26 * (1 - nk) * (1 - dusk * 0.4);
    nightLight.position.set(Ld.x, Ld.y + 9, Ld.z + 4);
    // leader
    const lm = leader.m;
    dmy.position.set(Ld.x, Ld.y, Ld.z);
    dmy.rotation.set(0, Ld.dir, 0);
    dmy.scale.setScalar(1.55);
    dmy.updateMatrix();
    lm.setMatrixAt(0, dmy.matrix);
    lm.instanceMatrix.needsUpdate = true;
    const lmove = Math.min(1, Math.hypot(Ld.vx, Ld.vz) / 4);
    leadRing.position.set(Ld.x, Ld.y + 0.07, Ld.z);
    leadRing.scale.setScalar(1.9 + Math.sin(t * 4) * 0.12);
    leadGlow.position.set(Ld.x, Ld.y + 0.06, Ld.z);
    leadGlow.scale.setScalar(1.8);
    leader.mv.array[0] = lmove;
    leader.mv.needsUpdate = true;
    // ── where every visible worker goes ──
    let n = 0;
    // solid things near you this frame (props, foods on the ground): ants are pushed out of them
    const solids = [];
    for (const o of OBST) if (Math.abs(o.z - Ld.z) < 70) solids.push([o.x, o.z, o.r + 0.5]);
    for (const f of s.ground) if (Math.abs(f.z - Ld.z) < 70) solids.push([f.x, f.z, FOOD[f.kind].s * 0.45 + 0.5]);
    const holes = s.nests.filter((q) => q.owned && Math.abs(q.z - Ld.z) < 70);
    const put = (x0, z0, yaw, move, yIn, lie = 0) => {
      if (n >= MAXA) return;
      let x = x0,
        z = z0;
      for (const [cx, cz, cr] of solids) {
        const dx = x - cx,
          dz = z - cz,
          dd = dx * dx + dz * dz;
        if (dd < cr * cr) {
          const l = Math.sqrt(dd) || 1;
          x = cx + (dx / l) * cr;
          z = cz + (dz / l) * cr;
        }
      }
      // an ant at the nest entrance goes down the hole
      let sink = 1;
      for (const q of holes) {
        const dq = Math.hypot(x - q.x, z - q.z);
        if (dq < 1.8) sink = Math.min(sink, Math.max(0, (dq - 0.5) / 1.3));
      }
      const y = yIn === undefined ? height(x, z, s.open) : yIn;
      const d = disp[n];
      if (!d.on) (d.x = x), (d.z = z), (d.y = y), (d.on = true);
      const k = 1 - Math.exp(-dt * 14);
      d.x += (x - d.x) * k;
      d.z += (z - d.z) * k;
      d.y += (y - d.y) * k;
      let dy = yaw - d.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      d.yaw += dy * Math.min(1, dt * 12);
      dmy.position.set(d.x, d.y + (lie ? 0.55 : 0) - (1 - sink) * 0.6, d.z);
      dmy.rotation.set(lie ? Math.PI : 0, d.yaw, 0);
      dmy.scale.setScalar(Math.max(0.001, sink));
      dmy.updateMatrix();
      workers.m.setMatrixAt(n, dmy.matrix);
      // a soft contact shadow under every ant
      if (sink > 0.2) {
        dmy.position.set(d.x, d.y + 0.04, d.z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.setScalar(sink);
        dmy.updateMatrix();
        antShadow.setMatrixAt(n, dmy.matrix);
      } else {
        dmy.scale.setScalar(0);
        dmy.updateMatrix();
        antShadow.setMatrixAt(n, dmy.matrix);
      }
      workers.mv.array[n] = move;
      n++;
    };
    const mv = Math.min(1, Math.hypot(Ld.vx, Ld.vz) / 3);
    const B = s.battle;
    if (B) {
      // the black swarm surrounds the fight; some tumble over
      const nb = B.kind === 'nest' ? NESTS.find((o) => o.id === B.nest) : null;
      const r0 = nb ? nb.mound + 3.2 : 3;
      for (let i = 0; i < s.free; i++) {
        const ang = i * 2.399 + t * 0.25;
        const rr = r0 + (i % 5) * 1.1 + Math.sin(t * 7 + i) * 0.5;
        const x = B.x + Math.cos(ang) * rr,
          z = B.z + Math.sin(ang) * rr;
        put(x, z, Math.atan2(B.x - x, B.z - z), 1, undefined, Math.sin(t * 3 + i * 1.7) > 0.94 ? 1 : 0);
      }
    } else
      for (let i = 0; i < s.free; i++) {
        const [x, z, yaw] = linePos(s, i);
        put(x, z, yaw, mv);
      }
    // squads: ants in a grid under their food, food rides on top
    const liveFood = new Set();
    for (const q of s.squads) {
      const F = FOOD[q.kind];
      const r = F.s / 2;
      const cols = Math.max(1, Math.ceil(Math.sqrt(q.need)));
      for (let j = 0; j < q.need; j++) {
        const cx = ((j % cols) / Math.max(1, cols - 1) - 0.5) * r * 1.5 * (cols > 1 ? 1 : 0),
          cz = ((Math.floor(j / cols) / Math.max(1, Math.ceil(q.need / cols) - 1)) - 0.5) * r * 1.5 * (q.need > cols ? 1 : 0);
        const c = Math.cos(q.yaw),
          sn = Math.sin(q.yaw);
        put(q.x + cx * c + cz * sn, q.z - cx * sn + cz * c, q.yaw, Math.max(0.6, mv));
      }
      const fm = foodMesh(q.id, q.kind);
      liveFood.add(q.id);
      const hy = height(q.x, q.z, s.open);
      fm.position.set(q.x, hy + 0.85 + Math.abs(Math.sin(t * 9 + q.id)) * 0.1 * mv, q.z);
      fm.rotation.set(0, q.yaw, Math.sin(t * 9 + q.id) * 0.03 * mv);
    }
    // builders hurrying into place
    if (s.build) {
      const g = GATES.find((o) => o.id === s.build.id);
      const k = Math.min(1, s.build.t / (s.build.dur * 0.75));
      for (let j = 0; j < s.build.n; j++) {
        const u = j / Math.max(1, s.build.n - 1);
        const tz = g.kind === 'ladder' ? -452 - u * 11 : g.kind === 'slide' ? -563 - u * 11 : g.z1 + 1 - u * (g.z1 - g.z0 + 2);
        const tx = g.x + ((j % 4) - 1.5) * 1.3;
        const ty = g.kind === 'ladder' ? u * PLATEAU : g.kind === 'slide' ? (1 - u) * PLATEAU : g.kind === 'twig' ? 1.3 : 0.62;
        const [lx, lz] = linePos(s, j % Math.max(1, s.free + s.build.n));
        const e = Math.min(1, Math.max(0, k * 1.6 - u * 0.6));
        put(lx + (tx - lx) * e, lz + (tz - lz) * e, Math.PI, 1, ty * e);
      }
    }
    // knocked ants: legs up and dizzy, then trudging
    let si = 0;
    for (const a of s.away) {
      const dizzy = a.t > 0;
      put(a.x, a.z, dizzy ? 0 : Math.atan2((a.home ? a.hx : Ld.x) - a.x, (a.home ? a.hz : Ld.z) - a.z), dizzy ? 1 : 0.8, undefined, dizzy ? 1 : 0);
      if (dizzy && si < 90) {
        for (let k2 = 0; k2 < 1 && si < 90; k2++) {
          const an = t * 5 + si;
          dmy.position.set(a.x + Math.cos(an) * 0.5, 1.3, a.z + Math.sin(an) * 0.5);
          dmy.rotation.set(0, an, 0);
          dmy.scale.setScalar(1);
          dmy.updateMatrix();
          stars.setMatrixAt(si++, dmy.matrix);
        }
      }
    }
    // hatchlings running out of the nest to the line
    for (const h of hatch) {
      h.t += dt;
      const u = Math.min(1, h.t / 1.1);
      const [lx, lz] = linePos(s, Math.min(s.free - 1, h.i));
      put(h.nx + (lx - h.nx) * u, h.nz + (lz - h.nz) * u, Math.atan2(lx - h.nx, lz - h.nz), 1, height(h.nx, h.nz, s.open) * (1 - u) + Math.sin(u * Math.PI) * 1.2);
    }
    for (let i = hatch.length - 1; i >= 0; i--) if (hatch[i].t > 1.1) hatch.splice(i, 1);
    for (let i = n; i < MAXA; i++) {
      if (!disp[i].on && i > n + 2) break;
      disp[i].on = false;
      dmy.scale.setScalar(0);
      dmy.position.set(0, -50, 0);
      dmy.updateMatrix();
      workers.m.setMatrixAt(i, dmy.matrix);
    }
    // only draw the ants in use (each ant is a few thousand triangles)
    workers.m.count = Math.min(MAXA, n + 2);
    // ink outlines only on the ants nearest the leader (they lead the line); the rest rely on the rim light
    workers.o.count = Math.min(70, n);
    antShadow.count = Math.min(MAXA, n);
    antShadow.instanceMatrix.needsUpdate = true;
    workers.m.instanceMatrix.needsUpdate = true;
    workers.mv.needsUpdate = true;
    for (let i = si; i < 90; i++) {
      dmy.scale.setScalar(0);
      dmy.updateMatrix();
      stars.setMatrixAt(i, dmy.matrix);
    }
    stars.instanceMatrix.needsUpdate = true;
    // the red kingdom: raiding parties, defenders in a fight, garrisons milling round their nests
    let rn = 0;
    const red = (x, z, yaw, move, lie = 0) => {
      if (rn >= RMAX) return;
      dmy.position.set(x, height(x, z, s.open) + (lie ? 0.55 : 0), z);
      dmy.rotation.set(lie ? Math.PI : 0, yaw, 0);
      dmy.scale.setScalar(1);
      dmy.updateMatrix();
      rivals.m.setMatrixAt(rn, dmy.matrix);
      rivals.mv.array[rn] = move;
      rn++;
    };
    for (const g of s.raids) {
      if (B && B.raid === g) continue;
      const cols = Math.max(1, Math.ceil(Math.sqrt(g.n)));
      for (let j = 0; j < g.n; j++) {
        const ox = ((j % cols) - cols / 2) * 1.1,
          oz = (Math.floor(j / cols) - cols / 2) * 1.1;
        red(g.x + ox, g.z + oz, g.dir || 0, 1);
      }
    }
    if (B) {
      const nb = B.kind === 'nest' ? NESTS.find((o) => o.id === B.nest) : null;
      const r0 = nb ? nb.mound + 0.6 : 1.5;
      const show = Math.min(B.red, 160);
      for (let j = 0; j < show; j++) {
        const ang = j * 2.399 - t * 0.2;
        const rr = r0 + (j % 4) * 0.9 + Math.sin(t * 8 + j) * 0.4;
        const x = B.x + Math.cos(ang) * rr,
          z = B.z + Math.sin(ang) * rr;
        red(x, z, Math.atan2(x - B.x, z - B.z) + Math.PI, 1, Math.sin(t * 3.3 + j * 1.3) > 0.93 ? 1 : 0);
      }
    }
    for (const n of s.nests) {
      if (n.owned || (B && B.nest === n.id) || Math.hypot(n.x - Ld.x, n.z - Ld.z) > 110) continue;
      const show = Math.min(Math.round(n.g), 26);
      for (let j = 0; j < show; j++) {
        const ang = j * 0.9 + t * (0.15 + (j % 3) * 0.05) * (j % 2 ? 1 : -1);
        const rr = n.mound + 1.5 + (j % 4) * 1.6;
        const x = n.x + Math.cos(ang) * rr,
          z = n.z + Math.sin(ang) * rr;
        red(x, z, ang + (j % 2 ? 0 : Math.PI), 0.8);
      }
    }
    for (let i = rn; i < RMAX; i++) {
      dmy.scale.setScalar(0);
      dmy.position.set(0, -60, 0);
      dmy.updateMatrix();
      rivals.m.setMatrixAt(i, dmy.matrix);
    }
    rivals.m.count = rivals.o.count = rn;
    rivals.m.instanceMatrix.needsUpdate = true;
    rivals.mv.needsUpdate = true;
    // nests: flags, territory tints, the capture ripple
    for (const o of nestFx) {
      const n = s.nests.find((q) => q.id === o.n.id);
      const mine = n.owned;
      o.fb.visible = mine;
      o.fr.visible = !mine;
      o.plant = Math.min(1, o.plant + dt * 1.6);
      const ps = (o.n.castle ? 2 : 1.2) * (mine ? Math.min(1, o.plant * 1.3) * (1 + Math.sin(Math.min(1, o.plant) * Math.PI) * 0.4) : 1);
      o.fb.scale.setScalar(ps);
      o.fb.rotation.y = Math.sin(t * 2 + o.n.x) * 0.15;
      o.fr.rotation.y = Math.sin(t * 2 + o.n.z) * 0.15;
      const col = mine ? '#1d1f24' : '#ff4d4d';
      o.tint.material.color.set(col);
      o.edge.material.color.set(mine ? '#ffd23f' : '#ff4d4d');
      o.tint.material.opacity = mine ? 0.12 : 0.15 + (B && B.nest === n.id ? Math.abs(Math.sin(t * 6)) * 0.12 : 0);
      o.tint.visible = o.edge.visible = n.id !== 'home';
      if (o.rip > 0) {
        o.rip = Math.max(0, o.rip - dt * 0.7);
        const k = 1 - o.rip;
        o.tint.scale.setScalar(Math.max(0.05, k));
        o.edge.scale.setScalar(Math.max(0.05, k));
      } else {
        o.tint.scale.setScalar(1);
        o.edge.scale.setScalar(1 + Math.sin(t * 2) * 0.01);
      }
    }
    // foods on the ground (bob gently, a sparkle when liftable)
    let bi = 0;
    const scoutR = [26, 45, 75, 140][s.up.scout] || 26;
    for (const f of s.ground) {
      const fm = foodMesh(f.id, f.kind);
      liveFood.add(f.id);
      fm.position.set(f.x, height(f.x, f.z, s.open), f.z);
      fm.rotation.set(0, (f.id * 2.4) % 6.28, 0);
      const need = needOf(f.kind, s.up.strength);
      if (bi < 60 && need <= s.free && Math.hypot(f.x - Ld.x, f.z - Ld.z) < scoutR && Math.hypot(f.x - Ld.x, f.z - Ld.z) > 6) {
        dmy.position.set(f.x, fm.position.y, f.z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.set(Math.max(1, FOOD[f.kind].s * 0.4), 0.6 + Math.sin(t * 3 + f.id) * 0.1, Math.max(1, FOOD[f.kind].s * 0.4));
        dmy.updateMatrix();
        beams.setMatrixAt(bi++, dmy.matrix);
      }
    }
    beams.count = bi;
    beams.instanceMatrix.needsUpdate = true;
    for (const [id, m] of foodPool) {
      if (!liveFood.has(id) && !streamIds.has(id)) {
        scene.remove(m);
        foodPool.delete(id);
      }
    }
    // crossings
    for (const g of GATES) {
      crossing[g.id].visible = !!s.open[g.id];
      crossing[g.id + 'Ants'].visible = !!s.open[g.id];
    }
    // fireflies drift round you at night; crickets hop about
    const fk = nightK(s.t);
    flies.visible = flyGlow.visible = fk > 0.05;
    if (flies.visible) {
      for (let i = 0; i < 90; i++) {
        const [sx, sz, ph0, sp] = flySeed[i];
        const x = Ld.x + sx * 45 + Math.sin(t * 0.4 * sp + ph0) * 5,
          z = Ld.z + sz * 45 + Math.cos(t * 0.33 * sp + ph0) * 5;
        const y = height(x, z, s.open) + 2 + Math.sin(t * 1.3 * sp + ph0) * 1.5 + sp * 2;
        const blink = Math.max(0, Math.sin(t * 2.2 * sp + ph0 * 3)) * fk;
        dmy.position.set(x, y, z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.setScalar(blink);
        dmy.updateMatrix();
        flies.setMatrixAt(i, dmy.matrix);
        dmy.scale.setScalar(blink * 1.4);
        dmy.updateMatrix();
        flyGlow.setMatrixAt(i, dmy.matrix);
      }
      flies.instanceMatrix.needsUpdate = flyGlow.instanceMatrix.needsUpdate = true;
    }
    crickets.forEach((c, i) => {
      c.m.visible = fk > 0.5 && s.zone >= 1;
      if (!c.m.visible) return;
      const ang = c.ph + i * 1.6 + t * 0.08;
      const x = Ld.x + Math.cos(ang) * (18 + i * 5),
        z = Ld.z + Math.sin(ang) * (18 + i * 5);
      c.m.position.set(x, height(x, z, s.open) + Math.abs(Math.sin(t * 2.5 + i)) * 2.2, z);
      c.m.rotation.y = ang + Math.PI / 2;
    });
    // friends wiggle
    friendMesh.forEach((m, i) => (m.rotation.y = Math.sin(t * 0.7 + i) * 0.6 + i));
    // hazards
    const warnFx = (h, W, col) => {
      const on = h.state === 'warn';
      W.g.visible = on;
      if (on) {
        const k = 1 - h.t / (h.dur || 2);
        W.g.position.set(h.x, height(h.x, h.z, s.open), h.z);
        W.ring.scale.setScalar(h.r * (1 + Math.sin(t * 14) * 0.04));
        W.ring.material.color.set(col);
        W.ring.material.opacity = 0.6 + 0.4 * Math.abs(Math.sin(t * 10));
        W.sh.scale.setScalar(h.r * (0.3 + k * 0.75));
        W.sh.material.opacity = 0.15 + k * 0.35;
      }
    };
    warnFx(s.bird, birdWarn, '#ff4d4d');
    warnFx(s.foot, footWarn, '#ff7a2a');
    const Bd = s.bird;
    const flyer = Bd.what === 'bee' ? beeM : birdM;
    birdM.visible = beeM.visible = false;
    flyer.visible = Bd.state === 'warn' || Bd.state === 'leave';
    const by = height(Bd.x, Bd.z, s.open);
    if (Bd.state === 'warn') {
      const k = 1 - Bd.t / (Bd.dur || 2);
      flyer.position.set(Bd.x - 30 * (1 - k), by + 8 + 30 * (1 - k) * (1 - k), Bd.z + 20 * (1 - k));
      flyer.rotation.set(0.5 * k, 2.2, 0);
    } else if (Bd.state === 'leave') {
      const k = 1 - Bd.t / 1.2;
      flyer.position.set(Bd.x + 40 * k, by + 1.5 + 30 * k * k, Bd.z - 10 * k);
      flyer.rotation.set(-0.4, 1.0, 0);
    }
    const Fo = s.foot;
    beetleM.visible = Fo.what === 'beetle' && (Fo.state === 'warn' || Fo.state === 'lift');
    if (beetleM.visible) {
      // a dung beetle shoves its ball right through the ring
      const k = Fo.state === 'warn' ? 1 - Fo.t / (Fo.dur || 2) : 1 + (1 - Fo.t);
      beetleM.position.set(Fo.x - 30 + k * 30, height(Fo.x, Fo.z, s.open), Fo.z);
      beetleM.rotation.y = Math.PI / 2;
    }
    footM.visible = Fo.what !== 'beetle' && (Fo.state === 'warn' || Fo.state === 'lift');
    if (Fo.state === 'warn') {
      const k = 1 - Fo.t / (Fo.dur || 2);
      footM.position.set(Fo.x, height(Fo.x, Fo.z, s.open) + 40 * (1 - k * k) + 2, Fo.z - 3);
    } else if (Fo.state === 'lift') {
      const k = 1 - Fo.t;
      footM.position.set(Fo.x, height(Fo.x, Fo.z, s.open) + Math.max(0, k - 0.35) * 70, Fo.z - 3);
    }
    footM.rotation.y = 0.3;
    // sprinkler jets
    sprHead.rotation.y = s.sprA || 0;
    let di = 0;
    if (s.sprOn && Math.hypot(Ld.x - SPRINKLER.x, Ld.z - SPRINKLER.z) < 90) {
      for (const off of [0, Math.PI])
        for (let j = 0; j < 40; j++) {
          const u = ((j / 40 + t * 1.4) % 1);
          const an = (s.sprA || 0) + off + Math.sin(j * 7.1) * 0.15;
          const r = u * SPRINKLER.r;
          dmy.position.set(SPRINKLER.x + Math.sin(an) * r, 3 + Math.sin(u * Math.PI) * 5 - u * 3, SPRINKLER.z + Math.cos(an) * r);
          dmy.scale.setScalar(0.8 + u);
          dmy.rotation.set(0, 0, 0);
          dmy.updateMatrix();
          drops.setMatrixAt(di++, dmy.matrix);
        }
    }
    drops.count = di;
    drops.instanceMatrix.needsUpdate = true;
    // grain stream into the hole
    for (let i = stream.length - 1; i >= 0; i--) {
      const o = stream[i];
      o.t += dt;
      const u = Math.min(1, o.t / o.dur);
      const m = o.m;
      m.position.set(o.x + (o.nx - o.x) * u, o.ny + 0.9 + Math.sin(u * Math.PI) * 6 + (u > 0.85 ? -(u - 0.85) * 20 : 0), o.z + (o.nz - o.z) * u);
      m.scale.setScalar(FOOD[o.kind].s * (1 - u * 0.6));
      m.rotation.y += dt * 6;
      if (u >= 1) {
        scene.remove(m);
        streamIds.delete(o.key);
        foodPool.delete(o.key);
        burst(o.nx, o.ny + 4, o.nz, ['#ffd23f', '#ffffff', '#e0a45a'], 10, 4, 0.22, 10, 4);
        stream.splice(i, 1);
      }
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
        if (p.y < 0.05) (p.y = 0.05), (p.vy *= -0.3), (p.vx *= 0.6), (p.vz *= 0.6);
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
    // ── camera: fixed north view, pulls back as the colony grows ──
    const army = s.free + s.squads.reduce((x, q) => x + q.need, 0);
    let wantD = (27 + Math.sqrt(army) * 1.8 + (s.squads.length ? 3 : 0)) * 1.32;
    if (s.build) wantD += 8;
    // swing round slowly behind the way you are walking (unless you dragged the view)
    const spd = Math.hypot(Ld.vx, Ld.vz);
    cam.userT -= dt;
    if (spd > 2 && cam.userT <= 0 && !s.build) {
      const want = Math.atan2(-Ld.vx, -Ld.vz);
      const dd = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
      cam.yaw += dd * (1 - Math.exp(-dt * 1.1)) * Math.min(1, spd / 6);
    }
    // carrying home: lean the view toward the nest as it comes near
    let fx0 = Ld.x,
      fz0 = Ld.z;
    if (s.squads.length) {
      // keep the convoy in the frame: lean back toward the carried food
      let qx = 0,
        qz = 0;
      for (const q of s.squads) (qx += q.x), (qz += q.z);
      qx /= s.squads.length;
      qz /= s.squads.length;
      fx0 += (qx - Ld.x) * 0.55;
      fz0 += (qz - Ld.z) * 0.55;
      wantD += 6 + Math.min(10, s.squads.length * 3);
      let hn = NESTS[0],
        hd = 1e9;
      for (const q of s.nests)
        if (q.owned) {
          const dq = Math.hypot(q.x - Ld.x, q.z - Ld.z);
          if (dq < hd) (hd = dq), (hn = q);
        }
      const dn = hd;
      const kn = T.MathUtils.clamp(1 - dn / 45, 0, 1) * 0.45;
      fx0 += (hn.x - Ld.x) * kn;
      fz0 += (hn.z - Ld.z) * kn;
      wantD += kn * 12;
    }
    for (const h of [s.bird, s.foot])
      if (h.state === 'warn' || h.state === 'leave' || h.state === 'lift') {
        fx0 = (fx0 + h.x) / 2;
        fz0 = (fz0 + h.z) / 2;
        wantD += Math.min(14, Math.hypot(h.x - Ld.x, h.z - Ld.z) * 0.4);
      }
    if (s.battle) {
      // zoom out so both swarms and the counter fit
      fx0 = (fx0 + s.battle.x) / 2;
      fz0 = (fz0 + s.battle.z) / 2;
      wantD += 14;
    }
    cam.d += (wantD - cam.d) * (1 - Math.exp(-dt * 1.5));
    // look a little ahead of the leader (camera-forward)
    const ahead = (s.squads.length ? 1 : 4) + cam.d * 0.1;
    const tx = fx0 - Math.sin(cam.yaw) * ahead,
      tz = fz0 - Math.cos(cam.yaw) * ahead;
    cam.x += (tx - cam.x) * (1 - Math.exp(-dt * 4));
    cam.z += (tz - cam.z) * (1 - Math.exp(-dt * 4));
    cam.y += (Ld.y - cam.y) * (1 - Math.exp(-dt * 4));
    cam.shake = Math.max(0, cam.shake - dt * 2.2);
    const sh = cam.shake * cam.shake;
    const pitch = 0.82;
    camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(pitch) * cam.d + (Math.random() - 0.5) * sh, cam.y + Math.sin(pitch) * cam.d + (Math.random() - 0.5) * sh, cam.z + Math.cos(cam.yaw) * Math.cos(pitch) * cam.d);
    camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z, s.open) + 4);
    camera.lookAt(cam.x, cam.y, cam.z);
    fadeOccluders(Ld);
    sun.position.copy(sunDir).multiplyScalar(90).add(v3.set(cam.x, 0, cam.z - 10));
    sun.target.position.set(cam.x, 0, cam.z - 10);
    rim.position.set(cam.x - Math.sin(cam.yaw) * 80 - 30, 40, cam.z - Math.cos(cam.yaw) * 80);
    rim.target.position.set(cam.x, 0, cam.z);
    // focus band follows the leader
    v3.set(Ld.x, Ld.y, Ld.z).project(camera);
    postMat.uniforms.uFocus.value += (T.MathUtils.clamp(v3.y * 0.5 + 0.5, 0.25, 0.7) - postMat.uniforms.uFocus.value) * Math.min(1, dt * 5);
    // the nest cutaway: chamber contents follow progress
    nest.update(s, t, dt);
    if (nestView > 0) nestT += dt;
  }
  const hatch = [];
  const streamIds = new Set();
  const sunDir = new T.Vector3().copy(SUN_DIR);

  function fx(e, s) {
    switch (e.k) {
      case 'lift':
        burst(e.x, 0.6, e.z, ['#ffffff', '#ffe27a'], 10, 3, 0.18, 8, 3);
        break;
      case 'deliver': {
        // every food flies into the hole one after another
        const L = s.lead;
        const ny = height(e.x, e.z, s.open);
        e.kinds.forEach((kind, i) => {
          const key = 'st' + Math.random();
          const m = add(foodGeoms[kind], L.x, 1, L.z, foodInk);
          m.scale.setScalar(FOOD[kind].s);
          foodPool.set(key, m);
          streamIds.add(key);
          stream.push({ m, key, kind, x: L.x + (Math.random() - 0.5) * 4, z: L.z + 3 + i * 1.5, nx: e.x, nz: e.z, ny, t: -i * 0.18, dur: 0.75 });
        });
        for (let i = 0; i < e.hatch; i++) hatch.push({ i: s.free - e.hatch + i, t: -0.9 - i * 0.04, nx: e.x, nz: e.z });
        cam.shake = Math.max(cam.shake, e.mult >= 2 ? 1.2 : e.mult > 1 ? 0.8 : 0.4);
        burst(e.x, ny + 4.5, e.z, ['#ffd23f', '#ff9ccf', '#ffffff', '#7ad06a'], e.mult >= 1.5 ? 50 : 24, 8, 0.28, 9, 8);
        break;
      }
      case 'knock':
        burst(e.x, 0.6, e.z, e.cause === 'water' ? ['#9fe6ff', '#ffffff'] : ['#ffffff', '#c8beb2'], e.cause === 'foot' ? 40 : 18, e.cause === 'foot' ? 9 : 5, 0.3, 12, 3);
        cam.shake = Math.max(cam.shake, e.cause === 'foot' ? 1.4 : e.cause === 'bird' ? 0.8 : 0.3);
        break;
      case 'snatch':
        burst(e.x, 1, e.z, ['#c98f5a', '#ffffff'], 14, 4, 0.25, 6, 5);
        break;
      case 'built': {
        const g = GATES.find((o) => o.id === e.id);
        burst(g.x, 2, (g.z0 + g.z1) / 2, ['#ffd23f', '#7ad06a', '#ffffff', '#ff9ccf'], 60, 10, 0.3, 9, 8);
        cam.shake = 0.6;
        break;
      }
      case 'clash': {
        // dust clouds where the swarms meet
        const nb = NESTS.find((o) => Math.hypot(o.x - e.x, o.z - e.z) < 1);
        const r0 = nb ? nb.mound + 1 : 3;
        for (let i = 0; i < Math.min(3, e.kr + e.ko); i++) {
          const a = Math.random() * TAU;
          const x = e.x + Math.cos(a) * r0,
            z = e.z + Math.sin(a) * r0;
          burst(x, height(x, z, s.open) + 0.6, z, ['#e8dcc8', '#c8b8a0', '#ffffff'], 5, 3, 0.45, 2, 1.5);
        }
        cam.shake = Math.max(cam.shake, 0.25);
        break;
      }
      case 'battle':
        cam.shake = Math.max(cam.shake, 0.6);
        break;
      case 'capture': {
        const o = nestFx.find((q) => q.n.id === e.nest);
        if (o) {
          o.rip = 1;
          o.plant = 0;
        }
        const y = height(e.x, e.z, s.open);
        burst(e.x, y + 6, e.z, ['#1d1f24', '#ffd23f', '#ffffff', '#4a5162'], 80, 12, 0.35, 8, 10);
        cam.shake = 1.2;
        break;
      }
      case 'raidWon':
        burst(e.x, 2, e.z, ['#ffd23f', '#ffffff'], 30, 8, 0.25, 8, 6);
        break;
      case 'chamber':
        break;
    }
  }
  function render() {
    if (nestView > 0) {
      nest.render(renderer, nestFocus, nestT, nestFull);
      return;
    }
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
    postMat.uniforms.uMax.value = 3.0 * pr;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.75 ? 42 : 34;
    camera.updateProjectionMatrix();
    nest.resize(w / h);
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
  function snap(s) {
    cam.x = s.lead.x;
    cam.z = s.lead.z - 4;
    cam.yaw = 0;
    cam.userT = 0;
    disp.forEach((d) => (d.on = false));
    for (const [id, m] of foodPool) scene.remove(m);
    foodPool.clear();
    stream.length = 0;
    streamIds.clear();
  }
  function showNest(on, focus = -1, full = false) {
    nestView = on ? 1 : 0;
    nestFocus = focus;
    nestFull = full;
    nestT = 0;
  }
  function orbit(dx) {
    cam.yaw -= dx * 0.006;
    cam.userT = 2.5;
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
    showNest,
    orbit,
    burst,
    nest,
    get yaw() {
      return cam.yaw;
    },
  };
}

// ── the underground nest: a cutaway slab with chambers that fill up ──
const CH_POS = [
  [-8, -10],
  [8, -18],
  [-9, -27],
  [8, -35],
  [-8, -44],
  [8, -52],
  [-7, -61],
  [7, -69],
];
function buildNest(add, scatter, NX) {
  const scene = new T.Scene();
  scene.background = new T.Color('#bfe9ff');
  const key = new T.DirectionalLight('#fff0d0', 2.6);
  key.position.set(NX - 20, 30, 60);
  key.target.position.set(NX, -20, 0);
  const lamp = new T.PointLight('#ffb060', 30, 90, 1.2);
  lamp.position.set(NX, -18, 18);
  scene.add(key, key.target, new T.HemisphereLight('#ffe6c0', '#8a5a3a', 1.0), lamp);
  const shared = { uTime: { value: 0 } };
  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.07);
  const put = (g, x, y, z, parent = scene) => {
    const m = new T.Mesh(g, toy);
    m.position.set(x, y, z);
    m.add(new T.Mesh(g, ink));
    parent.add(m);
    return m;
  };
  // soil slab: layered, with pebbles and roots
  const soil = [
    ['box', [NX, -70, -2], [90, 150, 4], (x, y) => (y > -3 ? '#c99458' : Math.floor(-y / 6 + Math.sin(x * 0.2) * 0.4) % 2 ? '#a5683a' : '#9a5e34')],
    ['box', [NX, 2.6, -2], [80, 1.6, 4.4], '#7ad06a'],
    ['cone24', [NX, 5.6, -1], [7, 4.4, 4], '#d9a46a'],
    ...Array.from({ length: 30 }, (_, i) => ['lowball', [NX - 38 + ((i * 17.3) % 76), -4 - ((i * 7.7) % 46), 0.2], [0.8, 0.6, 0.3], '#c8beb2']),
    ...Array.from({ length: 6 }, (_, i) => rod([NX - 30 + i * 12, 1, 0.1], [NX - 26 + i * 12 + Math.sin(i) * 4, -8 - (i % 3) * 3, 0.1], 0.35, '#e8c39a')),
  ];
  // tunnels between chambers and up to the hole
  const links = [[-1, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]];
  for (const [a, b] of links) {
    const A = a < 0 ? [0, 3] : CH_POS[a],
      B = CH_POS[b];
    soil.push(rod([NX + A[0], A[1], -0.9], [NX + B[0], B[1], -0.9], 1.0, '#5a3420'));
  }
  put(merge(soil), 0, 0, 0);
  const cav = merge([['disc', [0, 0, 0], [7, 0.3, 5], '#5a3420', [Math.PI / 2, 0, 0]], ['disc', [0, -3.8, 0.5], [6, 0.6, 1], '#7a4e32', [Math.PI / 2, 0, 0]]]);
  const lockG = merge([['torus', [0, 0, 0], [6.4, 4.4, 0.6], '#d9b08a']]);
  const chambers = CH_POS.map(([x, y], i) => {
    const g = new T.Group();
    g.position.set(NX + x, y, 0.2);
    scene.add(g);
    const c = put(cav, 0, 0, 0, g);
    const lock = put(lockG, 0, 0, 0.2, g);
    const content = new T.Group();
    g.add(content);
    return { g, c, lock, content, built: false };
  });
  const CONTENT = [
    () => [...Array.from({ length: 6 }, (_, i) => ['ball', [-3 + i * 1.2, -3.2 + (i % 2) * 0.4, 1], [0.55, 0.75, 0.55], '#fffaf0']), ['ball', [3.6, -3.4, 1], [1.2, 0.5, 0.6], '#ffe6c4']],
    () => [['cone24', [0, -3.6, 1], [4.4, 2.6, 1.6], '#e0a45a'], ...Array.from({ length: 8 }, (_, i) => ['ball', [-3 + i * 0.85, -2.6 + Math.sin(i) * 0.6, 1.8], [0.5, 0.4, 0.4], ['#ff3d4a', '#ffd23f', '#fffaf0', '#4a5ad0'][i % 4]])],
    () => Array.from({ length: 4 }, (_, i) => [['cyl', [-3 + i * 2, -3.2, 1], [0.35, 1.4, 0.35], '#fffaf0'], ['half', [-3 + i * 2, -2.5, 1], [1.0, 0.8, 1.0], (x, y, z) => (Math.hypot(x - (-3 + i * 2), z - 1) % 0.6 < 0.15 ? '#ffffff' : '#ff5a5a')]]).flat(),
    () => [['disc', [0, -3.6, 1], [3.6, 0.4, 1.6], '#5cc6f0'], ['taper', [3.6, -2.8, 1], [0.8, 1.6, 0.8], '#c98f45'], ['torus', [3.6, -1.6, 1], [0.8, 0.8, 0.6], '#8a5a3a']],
    () => [rod([-2.5, -2.2, 1], [2.5, -2.2, 1], 0.15, '#5b6470'), ['disc', [-2.5, -2.2, 1], [1, 0.5, 1], '#4a5560', [0, 0, Math.PI / 2]], ['disc', [2.5, -2.2, 1], [1, 0.5, 1], '#4a5560', [0, 0, Math.PI / 2]]],
    () => [['ball', [0, -3.4, 1], [3.4, 0.9, 1.6], '#ff8fc4'], ...antParts('worker').map(([g, p, sc, c, r = [0, 0, 0], f]) => [g, [p[0] * 2.6, -2.8 + p[1] * 2.6, 1 + p[2] * 2.6], [sc[0] * 2.6, sc[1] * 2.6, sc[2] * 2.6], c, r, f]), ['cone', [0, 0.3, 1.6], [0.9, 1.0, 0.9], '#ffd23f'], ['ball', [0, 0.9, 1.6], [0.25, 0.25, 0.25], '#ff4d6a']],
    () => [['cyl', [-2.4, -2.8, 1], [1.2, 1.6, 1.2], '#e0a45a'], ['disc', [-2.4, -2, 1], [1.1, 0.1, 1.1], '#fff3e0'], ['cyl', [1.6, -2.4, 1], [0.15, 2.6, 0.15], '#ffd23f', [0, 0, 0.6]], ['ball', [3.2, -1, 1], [0.35, 0.35, 0.2], '#3a2418']],
    () => [...Array.from({ length: 9 }, (_, i) => ['disc', [-3 + (i % 5) * 1.5, -3.4 + Math.floor(i / 5) * 0.5, 1 + (i % 2) * 0.3], [0.6, 0.15, 0.6], '#ffd23f', [Math.PI / 2 - 0.3, 0, 0]]), ['cone4', [2.6, -2.4, 1.2], [0.8, 1.6, 0.8], '#4ad0ff'], ['cone4', [-3.2, -2.2, 1.2], [0.6, 1.3, 0.6], '#ff4d9a']],
  ];
  // a granary pile that grows with what you have stored
  let granary = null;
  const cam = new T.PerspectiveCamera(46, 1, 0.5, 400);
  let lastBuilt = -1;
  return {
    scene,
    update(s, t) {
      shared.uTime.value = t;
      const n = chambersAt(s.stored);
      if (n !== lastBuilt) {
        lastBuilt = n;
        chambers.forEach((c, i) => {
          const b = i < n;
          c.c.visible = b;
          c.lock.visible = !b;
          if (b && !c.built) {
            c.built = true;
            const helper = i === 5 ? [] : antParts('worker').map(([g, p, sc, col, r = [0, 0, 0], f]) => [g, [3.4 + p[0] * 2, -4.6 + p[1] * 2, 1.4 + p[2] * 2], [sc[0] * 2, sc[1] * 2, sc[2] * 2], col, [r[0], r[1], r[2]], f]);
            put(merge([...CONTENT[i](), ...helper]), 0, 0, 0, c.content);
            if (i === 1) granary = c.content;
          }
        });
      }
      if (granary) granary.scale.setScalar(0.7 + Math.min(0.6, s.stored / 4000));
      chambers.forEach((c, i) => c.built && (c.content.position.y = Math.sin(t * 2 + i) * 0.08));
    },
    render(renderer, focus, nt, full) {
      const f = focus >= 0 ? CH_POS[focus] : null;
      const k = f ? Math.min(1, nt / 1.2) : 0;
      const ease = k * k * (3 - 2 * k);
      // the whole nest (y +8 … −74) fits the screen height; with the results card up,
      // it sits in the top part of the screen above the card
      const tanH = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
      const fitH = 84 / (2 * tanH);
      const fitW = 19 / (tanH * cam.aspect);
      const far = Math.max(fitH, fitW) * (full || f ? 1 : 1.7);
      const cy = -33;
      const lift = f || full ? 0 : -far * tanH * 0.42;
      const tx = NX + (f ? f[0] * ease : 0),
        ty = cy + lift + (f ? (f[1] - cy - lift) * ease : 0);
      const d = far - ease * (far - 30);
      cam.position.set(tx, ty + 3, d);
      cam.lookAt(tx, ty, 0);
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
    },
    resize(aspect) {
      cam.aspect = aspect;
      cam.fov = 50;
      cam.updateProjectionMatrix();
    },
    chamberPos: CH_POS,
  };
}
