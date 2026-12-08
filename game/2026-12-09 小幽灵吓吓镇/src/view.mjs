// 小幽灵吓吓镇 — the 3D town at night. Loopit look: NeutralToneMapping 1.09, procedural
// sky IBL, moon key + sky fill + warm rim, soft contact shadows, toy materials with ink
// outlines. Warm windows and lamp pools are fake lights (additive decals), so it stays cheap.
import * as T from 'three';
import { HOME, HOME_DOOR, TAU, clamp, smooth, clearance, HOUSES, FENCES, LAMPS, BINS, TVS, CART, BUS, BENCHES, GRAVES, TREES, FOUNTAIN, POND, SQUARE, GRAVE, MAP, inHouse } from './world.mjs';
import { NIGHT, gScale, booRadius, beamLen, BEAM_HALF, HAUNTS, TYPE_IDS, nearHaunt, GRANNY_HALF, GRANNY_HALF_SIT, grannySees, bellyFrac, ghostSize, megaReady, MEGA_HOLD, ROWS, houseFrac, DISGUISE_IDS, bankSpots } from './rules.mjs';
import { merge, toyMaterial, outlineMaterial, geo, ghostBodyGeo, ghostMaterial, ghostOutline, GHOST_EYES, GHOST_FACE, GHOST_MOUTH, GHOST_ARM, PEOPLE, DOG, personStatic, prism, VAN, VAN_LIGHT, DISGUISE_PARTS, DISGUISE_EYES, winkEyes, HOME_PARTS, BAT, HAUNT_DECOR } from './models.mjs';

const MOON_DIR = new T.Vector3(0.45, 0.75, -0.5).normalize();
const SOFT_TAG = '/* GT_SOFT */';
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
const SKY_F = `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uMoon; varying vec3 vDir;
  void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(uHorizon, uTop, pow(h, 0.5));
    float m = max(dot(d, uMoon), 0.0);
    c += uGlow * (pow(m, 60.0) * 0.6 + pow(m, 6.0) * 0.12);
    gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;

// a soft round glow (lamp pools, window spill, ghost glow)
function glowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function moonTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 30, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,246,214,0.5)');
  g.addColorStop(0.45, 'rgba(255,240,200,0.18)');
  g.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  x.beginPath();
  x.arc(128, 128, 46, 0, TAU);
  x.fillStyle = '#fff6d6';
  x.fill();
  x.fillStyle = 'rgba(214,200,160,0.55)';
  for (const [a, b, r] of [
    [112, 116, 10],
    [146, 140, 7],
    [130, 150, 5],
    [146, 108, 5],
  ]) {
    x.beginPath();
    x.arc(a, b, r, 0, TAU);
    x.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function thumbScene() {
  const scene = new T.Scene();
  const key = new T.DirectionalLight('#fff0c2', 3.0);
  key.position.set(-3, 5, 4);
  const rimL = new T.DirectionalLight('#d6e5ff', 1.0);
  rimL.position.set(4, 2, -3);
  scene.add(key, rimL, new T.HemisphereLight('#b8d4ff', '#ffe0b0', 1.4));
  return scene;
}
// album portraits of the townsfolk and the ghost
export function makeThumbs(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.1;
  const scene = thumbScene();
  const shared = { uTime: { value: 0.3 } };
  const mat = toyMaterial(shared),
    line = outlineMaterial(shared, 0.022);
  const cam = new T.PerspectiveCamera(24, 1, 0.01, 100);
  const out = {};
  const shot = (g, key, yaw = 0.5, m = mat, lift = 0.05) => {
    const grp = new T.Group();
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    const a = new T.Mesh(g, m),
      o = new T.Mesh(g, line);
    a.position.copy(c).multiplyScalar(-1);
    o.position.copy(a.position);
    const pivot = new T.Group();
    pivot.add(a, o);
    pivot.rotation.y = yaw;
    grp.add(pivot);
    scene.add(grp);
    g.computeBoundingSphere();
    const d = (g.boundingSphere.radius / Math.sin(T.MathUtils.degToRad(12))) * 0.9;
    cam.position.set(0.35, 0.25 + lift, 1).normalize().multiplyScalar(d);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    out[key] = canvas.toDataURL('image/png');
    scene.remove(grp);
  };
  for (const id of TYPE_IDS) {
    let g;
    if (id === 'couple') g = merge([[personStatic('couple', 0), [-0.33, 0, 0], [1, 1, 1], 'vc'], [personStatic('couple', 1), [0.33, 0, 0], [1, 1, 1], 'vc']]);
    else g = personStatic(id);
    shot(g, 'p:' + id, id === 'rider' ? 0.9 : 0.35);
  }
  shot(personStatic('hunter'), 'hunter', 0.4);
  for (const id of DISGUISE_IDS) shot(merge(DISGUISE_PARTS[id]()), 'd:' + id, 0.5);
  shot(merge(HOME_PARTS(5.2, 4.6, 3.4)), 'home', -2.2);
  const mv = (list, dx, dy, dz) => list.map(([gk, p, ...rest]) => [gk, [p[0] + dx, p[1] + dy, p[2] + dz], ...rest]);
  const gm = merge([[ghostBodyGeo(), [0, 0, 0], [1, 1, 1], 'vc'], ...GHOST_FACE(), ...mv(GHOST_EYES(), 0, 0.84, 0), ...mv(GHOST_MOUTH(), 0, 0.63, 0.54), ...mv(GHOST_ARM(), 0.5, 0.5, 0.05), ...mv(GHOST_ARM(), -0.7, 0.5, 0.05)]);
  shot(gm, 'ghost', 0.3);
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
  const NIGHT_C = { top: new T.Color('#0d1638'), hor: new T.Color('#3b4f8c'), fog: new T.Color('#24325e') };
  const DAWN_C = { top: new T.Color('#4a78c8'), hor: new T.Color('#ffb48a'), fog: new T.Color('#c9a0a0') };
  scene.fog = new T.Fog(NIGHT_C.fog.clone(), 34, 95);
  const camera = new T.PerspectiveCamera(55, 1, 0.1, 500);
  const shared = { uTime: { value: 0 } };
  const GLOW = glowTex();

  const skyU = { uTop: { value: NIGHT_C.top.clone() }, uHorizon: { value: NIGHT_C.hor.clone() }, uGlow: { value: new T.Color('#fff0c8') }, uMoon: { value: MOON_DIR.clone() } };
  const sky = new T.Mesh(new T.SphereGeometry(300, 24, 12), new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  // stars
  const starMat = new T.PointsMaterial({ color: '#fff8e0', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false, depthWrite: false });
  {
    const pts = [];
    for (let i = 0; i < 420; i++) {
      const a = Math.random() * TAU,
        y = 0.12 + Math.pow(Math.random(), 0.7) * 0.88;
      const r = Math.sqrt(1 - y * y);
      pts.push(Math.cos(a) * r * 280, y * 280, Math.sin(a) * r * 280);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    const st = new T.Points(g, starMat);
    st.renderOrder = -1;
    st.frustumCulled = false;
    sky.add(st);
  }
  const moon = new T.Sprite(new T.SpriteMaterial({ map: moonTex(), fog: false, depthWrite: false, transparent: true, toneMapped: false }));
  moon.scale.setScalar(120);
  moon.renderOrder = 0;
  sky.add(moon);
  {
    const env = new T.Scene();
    env.add(
      new T.Mesh(
        new T.SphereGeometry(10, 24, 16),
        new T.ShaderMaterial({
          side: T.BackSide,
          toneMapped: false,
          uniforms: { uSun: { value: MOON_DIR.clone() } },
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `uniform vec3 uSun; varying vec3 vD; void main(){ vec3 d = normalize(vD);
            vec3 top = vec3(0.22,0.3,0.62), hor = vec3(0.45,0.5,0.75), gnd = vec3(0.35,0.3,0.32);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.95,0.82) * (pow(s, 34.0) * 1.2 + pow(s, 5.0) * 0.12);
            c += vec3(1.0, 0.7, 0.4) * pow(max(dot(d, normalize(vec3(-0.5, 0.2, 0.6))), 0.0), 3.0) * 0.25;
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.42;
    pm.dispose();
  }
  const moonL = new T.DirectionalLight('#c4d4ff', 1.55);
  moonL.castShadow = true;
  moonL.shadow.mapSize.set(2048, 2048);
  moonL.shadow.bias = -0.0004;
  moonL.shadow.intensity = 0.88;
  const rim = new T.DirectionalLight('#ffb070', 0.75);
  const hemi = new T.HemisphereLight('#6a80d8', '#2c2838', 0.8);
  scene.add(moonL, moonL.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.028); // props in metres
  const inkP = outlineMaterial(shared, 0.016); // people
  const glowM = new T.MeshBasicMaterial({ vertexColors: true });
  const addMesh = (g, mat = toy, line = ink, parent = scene, shadow = true) => {
    const m = new T.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    if (line && g.attributes.outlineNormal) m.add(new T.Mesh(g, line));
    return m;
  };
  const dmy = new T.Object3D();
  const cc = new T.Color();
  function scatter(g, list, { line = ink, cast = true, color, mat = toy } = {}) {
    const mesh = new T.InstancedMesh(g, mat, list.length);
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y ?? 0, o.z);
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
  // flat additive decals on the ground
  const decalMat = (color, op) => new T.MeshBasicMaterial({ map: GLOW, color, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const decalGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function decal(x, z, sx, sz, mat, y = 0.03, r = 0) {
    const m = new T.Mesh(decalGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, 1, sz);
    m.rotation.y = r;
    m.renderOrder = 1;
    scene.add(m);
    return m;
  }

  // ── ground ────────────────────────────────────────────
  {
    const W = 96,
      N = 144;
    const g = new T.PlaneGeometry(W, W, N, N);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position,
      cols = [];
    const C = {
      road: new T.Color('#4a5370'),
      walk: new T.Color('#a2a3b8'),
      curb: new T.Color('#c4c2d2'),
      grass: new T.Color('#67a85e'),
      grass2: new T.Color('#559a58'),
      grave: new T.Color('#4f8a68'),
      dirt: new T.Color('#a08a6a'),
      plaza: new T.Color('#c4b294'),
      plaza2: new T.Color('#b09c80'),
      path: new T.Color('#cdc2b0'),
      out: new T.Color('#3e6a4a'),
    };
    const c = new T.Color();
    const masks = []; // road (cobbles), sidewalk tiles, plaza, stone path
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const az = Math.abs(z);
      const n = Math.sin(x * 0.37 + Math.sin(z * 0.23) * 2) * Math.sin(z * 0.31 + Math.sin(x * 0.17)) * 0.5 + 0.5;
      let mk = [0, 0, 0, 0];
      if (az < 3) (c.copy(C.road), (mk = [1, 0, 0, 0]));
      else if (az < 3.25) c.copy(C.curb);
      else if (az < 5) (c.copy(C.walk), (mk = [0, 1, 0, 0]));
      else if (x > SQUARE.x0 && x < SQUARE.x1 && z > SQUARE.z0 - 1 && z < SQUARE.z1) {
        const d = Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z);
        c.copy(Math.floor(d / 1.3) % 2 ? C.plaza : C.plaza2);
        mk = [0, 0, 1, 0];
      } else if (x > GRAVE.x0 && x < GRAVE.x1 && z > GRAVE.z0 && z < GRAVE.z1) {
        c.copy(C.grave).lerp(C.grass2, n * 0.5);
        if (Math.abs(x - 19.5) < 1.1) (c.copy(C.dirt), (mk = [0, 0, 0, 1]));
      } else if (z < -5 && z > -20 && Math.abs(x - 19.5) < 1.1) (c.copy(C.dirt), (mk = [0, 0, 0, 1]));
      else {
        c.copy(C.grass).lerp(C.grass2, n);
        for (const H of HOUSES) {
          const fz = H.face > 0 ? H.z + H.d / 2 : H.z - H.d / 2;
          if (Math.abs(x - H.x) < 0.8 && (H.face > 0 ? z > fz && z < 5 : z < fz && z > -5)) (c.copy(C.path), (mk = [0, 0, 0, 1]));
        }
      }
      if (x < MAP.x0 || x > MAP.x1 || z < MAP.z0 || z > MAP.z1) c.lerp(C.out, smooth(0, 6, Math.max(MAP.x0 - x, x - MAP.x1, MAP.z0 - z, z - MAP.z1)));
      c.offsetHSL(0, 0, (n - 0.5) * 0.03);
      cols.push(c.r, c.g, c.b);
      masks.push(...mk);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setAttribute('zmask', new T.Float32BufferAttribute(masks, 4));
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec4 zmask; varying vec4 vZm; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vZm = zmask;');
      sh.fragmentShader =
        'varying vec3 vWp; varying vec4 vZm;\n' +
        'float gtHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
        'float gtNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gtHash(i), gtHash(i + vec2(1.0, 0.0)), f.x), mix(gtHash(i + vec2(0.0, 1.0)), gtHash(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            vec2 q = vWp.xz;
            float fw = length(fwidth(q));
            float fine = 1.0 - smoothstep(0.03, 0.12, fw);
            float n1 = gtNoise(q * 7.0), n2 = gtNoise(q * 1.9 + 3.1), n3 = gtNoise(q * 0.37 - 5.7);
            float grassW = clamp(1.0 - vZm.x - vZm.y - vZm.z - vZm.w, 0.0, 1.0);
            // lawns: three octaves, darker clumps, fine speckle
            float g = 0.82 + n3 * 0.26 + (n2 - 0.5) * 0.16 + (n1 - 0.5) * 0.16 * fine;
            g *= 1.0 - smoothstep(0.62, 0.8, gtNoise(q * 0.9 + 9.0)) * 0.12;
            // cobbled street: offset rows of rounded stones, each a little different
            vec2 cq = q / vec2(0.46, 0.32); cq.x += floor(cq.y) * 0.5;
            vec2 cf = abs(fract(cq) - 0.5) * 2.0; vec2 cid = floor(cq);
            float cobble = (0.88 + gtHash(cid) * 0.2) * (1.0 - smoothstep(0.62, 0.95, length(pow(cf, vec2(3.0)))) * 0.42 * fine);
            // sidewalk slabs
            vec2 tq = abs(fract(q / 1.1) - 0.5);
            float slab = (0.95 + gtHash(floor(q / 1.1)) * 0.1) * (1.0 - smoothstep(0.46, 0.49, max(tq.x, tq.y)) * 0.22 * fine);
            // plaza: rings and spokes round the fountain
            vec2 pq = q - vec2(0.0, 14.0); float pd = length(pq);
            float ring = abs(fract(pd / 1.3) - 0.5);
            float spokes = abs(fract(atan(pq.y, pq.x) / 6.2832 * floor(6.0 + pd * 2.4)) - 0.5);
            float plaza = (0.94 + gtHash(vec2(floor(pd / 1.3), floor(atan(pq.y, pq.x) / 6.2832 * floor(6.0 + pd * 2.4)))) * 0.12) * (1.0 - max(smoothstep(0.44, 0.49, ring), smoothstep(0.45, 0.49, spokes) * step(1.5, pd)) * 0.25 * fine);
            // stepping-stone path
            vec2 sq = q / 0.85; vec2 sf = fract(sq) - 0.5;
            float stone = smoothstep(0.42, 0.36, length(sf + (vec2(gtHash(floor(sq)), gtHash(floor(sq) + 7.0)) - 0.5) * 0.12));
            float path = mix(0.78, 1.12 + (gtHash(floor(sq)) - 0.5) * 0.12, stone);
            float k = grassW * g + vZm.x * cobble + vZm.y * slab + vZm.z * plaza + vZm.w * path;
            diffuseColor.rgb *= k;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.96, 1.08), grassW * (1.0 - n3) * 0.5);
          }`,
        );
    };
    const ground = new T.Mesh(g, m);
    ground.receiveShadow = true;
    scene.add(ground);
  }
  // road markings + crossing + curbs
  {
    const dashes = [];
    for (let x = MAP.x0; x < MAP.x1; x += 3) if (Math.abs(x) > 4) dashes.push({ x, z: 0, y: 0.012, sx: 1.4, sy: 0.01, sz: 0.16 });
    for (let x = -3; x <= 3; x += 0.9) dashes.push({ x, z: 0, y: 0.012, sx: 0.5, sy: 0.01, sz: 5.4 });
    scatter(merge([['box', [0, 0, 0], [1, 1, 1], '#f2eee0']]), dashes, { line: null, cast: false });
    const curbs = [];
    for (const z of [-3.12, 3.12]) curbs.push({ x: 0, z, y: 0.06, sx: 70, sy: 0.12, sz: 0.24 });
    scatter(merge([['box', [0, 0, 0], [1, 1, 1], '#d9d6de']]), curbs, { line: null, cast: false });
  }

  // ── houses ────────────────────────────────────────────
  const houseObjs = [];
  const wispSpriteMat = () => new T.SpriteMaterial({ map: GLOW, color: '#b48cff', transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (const H of HOUSES) {
    const winSpill = decalMat('#ffb45a', 0.32);
    const grp = new T.Group();
    grp.position.set(H.x, 0, H.z);
    grp.rotation.y = H.face > 0 ? 0 : Math.PI;
    scene.add(grp);
    const { w, d, h } = H;
    const roofH = d * 0.42;
    const dark = new T.Color(H.wall).multiplyScalar(0.78).getStyle();
    const roofDk = new T.Color(H.roof).multiplyScalar(0.82).getStyle();
    const curtain = ['#ff8fb0', '#8fd0ff', '#ffd27a', '#b8a0ff', '#9fe0a8'][H.i % 5];
    const doorX = H.i % 2 ? -w * 0.18 : w * 0.12;
    const P = [
      ['rbox', [0, h / 2, 0], [w, h, d], H.wall],
      ['box', [0, 0.18, 0], [w + 0.1, 0.36, d + 0.1], dark],
      [prism(w + 0.7, d + 0.9, roofH), [0, h - 0.05, 0], [1, 1, 1], (x, y) => (Math.floor((y - h) / 0.32) % 2 ? H.roof : roofDk)],
      // white gable trim and a ridge cap
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => ['box', [sx * (w / 2 + 0.37), h + roofH / 2 - 0.02, (sz * (d + 0.9)) / 4], [0.1, 0.12, Math.hypot(roofH, (d + 0.9) / 2) + 0.1], '#fff6ea', [-sz * Math.atan2(roofH, (d + 0.9) / 2), 0, 0]]),
      ),
      ['cyl', [0, h + roofH - 0.04, 0], [0.11, w + 0.74, 0.11], roofDk, [0, 0, Math.PI / 2]],
      // door frame and a little round window in the door
      ['rbox', [doorX, 1.05, d / 2 + 0.02], [1.35, 2.25, 0.08], '#fff6ea'],
      ['cyl', [doorX, 1.55, d / 2 + 0.11], [0.15, 0.02, 0.15], '#ffd88a', [Math.PI / 2, 0, 0]],
      // corner boards
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['box', [sx * (w / 2), h / 2, sz * (d / 2)], [0.16, h, 0.16], '#fff6ea'])),
      ['box', [0, h - 0.02, 0], [w + 0.72, 0.12, d + 0.92], new T.Color(H.roof).multiplyScalar(0.7).getStyle()],
      ['box', [w * 0.26, h + roofH * 0.55, -d * 0.18], [0.55, roofH * 1.1, 0.55], '#b4685a'],
      ['box', [w * 0.26, h + roofH * 1.12, -d * 0.18], [0.7, 0.14, 0.7], '#8a4a3e'],
      ['rbox', [doorX, 1.0, d / 2 + 0.04], [1.05, 2.0, 0.12], '#7a4a2a'],
      ['ball', [doorX + 0.32, 1.0, d / 2 + 0.12], [0.06, 0.06, 0.06], '#ffd23f'],
      ['box', [doorX, 0.09, d / 2 + 0.45], [1.7, 0.18, 0.8], '#cfc6b8'],
      ['box', [doorX, 2.2, d / 2 + 0.35], [1.6, 0.08, 0.7], H.roof],
    ];
    // windows: frames and sills in the toy mesh, panes in the glow mesh
    const wins = [];
    const fx = [-w * 0.32, w * 0.34].map((x) => (Math.abs(x - doorX) < 1.1 ? x + Math.sign(x - doorX) * 0.6 : x));
    for (const x of fx) wins.push([x, 1.55, d / 2, 0, 1.05, 1.0]);
    if (h > 4) for (const x of [-w * 0.3, 0, w * 0.3]) wins.push([x, 3.5, d / 2, 0, 0.9, 0.8]);
    wins.push([w / 2, 1.55, 0, Math.PI / 2, 0.9, 0.9], [-w / 2, 1.55, 0, -Math.PI / 2, 0.9, 0.9]);
    wins.push([w * 0.2, 1.55, -d / 2, Math.PI, 0.9, 0.9]);
    const G = [];
    let k = H.i * 7;
    for (const [x, y, z, r, ww, hh] of wins) {
      const nx = Math.sin(r),
        nz = Math.cos(r);
      const lit = (k++ * 37) % 10 < 8;
      const col = lit ? ['#ffcf6a', '#ffbf5a', '#ffe08a'][k % 3] : '#2c3a66';
      G.push(['box', [x + nx * 0.03, y, z + nz * 0.03], [r ? 0.02 : ww, hh, r ? ww : 0.02], col, [0, 0, 0]]);
      // a glint on the glass
      const tx = Math.cos(r),
        tz = -Math.sin(r);
      G.push(['box', [x + nx * 0.045 + tx * ww * 0.22, y + hh * 0.2, z + nz * 0.045 + tz * ww * 0.22], [r ? 0.01 : 0.07, hh * 0.32, r ? 0.07 : 0.01], lit ? '#fff6d8' : '#6a7ab0', [0, 0, 0]]);
      // curtains drawn to the sides
      if (lit)
        for (const sd of [-1, 1])
          P.push(['rbox', [x + nx * 0.05 + tx * sd * ww * 0.36, y + 0.02, z + nz * 0.05 + tz * sd * ww * 0.36], r ? [0.03, hh * 0.98, ww * 0.26] : [ww * 0.26, hh * 0.98, 0.03], curtain]);
      if (lit && r === 0 && y < 2) G.push(['box', [x + nx * 0.035, y - hh * 0.22, z + nz * 0.035], [ww * 0.9, hh * 0.08, 0.01], '#ff9a4a']);
      // frame + cross + sill
      for (const sd of [-1, 1]) {
        P.push(['box', [x + nx * 0.05 + tx * sd * (ww / 2 + 0.05), y, z + nz * 0.05 + tz * sd * (ww / 2 + 0.05)], r ? [0.08, hh + 0.2, 0.1] : [0.1, hh + 0.2, 0.08], '#ffffff']);
        P.push(['box', [x + nx * 0.05, y + sd * (hh / 2 + 0.05), z + nz * 0.05], r ? [0.08, 0.1, ww + 0.2] : [ww + 0.2, 0.1, 0.08], '#ffffff']);
      }
      P.push(['box', [x + nx * 0.06, y, z + nz * 0.06], r ? [0.03, hh, 0.06] : [0.06, hh, 0.03], '#ffffff']);
      P.push(['box', [x + nx * 0.06, y, z + nz * 0.06], r ? [0.03, 0.06, ww] : [ww, 0.06, 0.03], '#ffffff']);
      P.push(['box', [x + nx * 0.14, y - hh / 2 - 0.1, z + nz * 0.14], r ? [0.26, 0.12, ww + 0.2] : [ww + 0.2, 0.12, 0.26], '#e2a05a']);
      if (r === 0 && y < 2) for (let f = 0; f < 3; f++) P.push(['ball', [x - ww * 0.3 + f * ww * 0.3, y - hh / 2 - 0.0, z + 0.2], [0.11, 0.09, 0.09], ['#ff6f91', '#ffd23f', '#ffffff'][(f + H.i) % 3]]);
      // warm light spilling on the ground in front of lit windows
      if (lit && y < 2) {
        const wx = H.x + (H.face > 0 ? 1 : -1) * (x + nx * 1.3),
          wz = H.z + (H.face > 0 ? 1 : -1) * (z + nz * 1.3);
        decal(wx, wz, r ? 2.6 : 2.2, r ? 2.2 : 2.6, winSpill, 0.035);
      }
    }
    // porch lamp
    G.push(['ball', [doorX - 0.85, 2.0, d / 2 + 0.12], [0.12, 0.15, 0.12], '#fff0b0']);
    // each house has its own material so it can fade when it hides the ghost
    const hm = toyMaterial(shared);
    const hl = outlineMaterial(shared, 0.028);
    const body = addMesh(merge(P), hm, hl, grp);
    const gmat = new T.MeshBasicMaterial({ vertexColors: true });
    const gm = new T.Mesh(merge(G), gmat);
    grp.add(gm);
    const doorMat = decalMat('#ffc070', 0.35);
    decal(H.x + (H.face > 0 ? 1 : -1) * doorX, H.z + H.face * (d / 2 + 1.2), 3, 3, doorMat, 0.036);
    // what it gets when it turns haunted
    const decor = addMesh(merge(HAUNT_DECOR(w, d, h)), toy, ink, grp);
    decor.visible = false;
    const wisps = [0, 1, 2].map((k) => {
      const sp = new T.Sprite(wispSpriteMat());
      sp.position.set(-w * 0.3 + k * w * 0.3, h + roofH + 0.6, 0);
      sp.scale.setScalar(0.9);
      sp.visible = false;
      grp.add(sp);
      return sp;
    });
    const gcol = gm.geometry.attributes.color;
    houseObjs.push({ H, mat: hm, line: body.children[0], gmat, fade: 1, top: h + roofH + 0.6, decor, wisps, spill: winSpill, doorMat, gcol, gcol0: Float32Array.from(gcol.array), haunted: false, grp, pop: 0 });
  }
  function setHaunted(o, on) {
    o.haunted = on;
    o.mat.color.set(on ? '#a898d8' : '#ffffff');
    const a = o.gcol.array;
    for (let i = 0; i < a.length; i += 3) {
      const r0 = o.gcol0[i],
        g0 = o.gcol0[i + 1],
        b0 = o.gcol0[i + 2];
      const warm = r0 > 0.7 && g0 > 0.35 && b0 < 0.75;
      if (on && warm) {
        a[i] = 0.72 * (r0 + g0) * 0.5 + 0.1;
        a[i + 1] = 0.42 * g0 + 0.12;
        a[i + 2] = 1.0;
      } else ((a[i] = r0), (a[i + 1] = g0), (a[i + 2] = b0));
    }
    o.gcol.needsUpdate = true;
    o.spill.color.set(on ? '#9a6aff' : '#ffb45a');
    o.doorMat.color.set(on ? '#9a6aff' : '#ffc070');
    o.decor.visible = on;
    for (const w of o.wisps) w.visible = on;
  }
  // ── the crooked haunted house in the graveyard: bank your fear here ──
  const home = new T.Group();
  home.position.set(HOME.x, 0, HOME.z);
  scene.add(home);
  const homeBody = addMesh(merge(HOME_PARTS(HOME.w, HOME.d, HOME.h)), toy, ink, home);
  {
    const G = [];
    for (const z of [-1.3, 1.3]) G.push(['box', [-HOME.w / 2 - 0.03, 2.2, z], [0.02, 0.8, 0.6], '#c890ff']);
    for (const z of [-1.3, 0, 1.3]) G.push(['box', [z, 2.2, -HOME.d / 2 - 0.03], [0.6, 0.8, 0.02], '#c890ff']);
    G.push(['box', [HOME.w * 0.22 - 0.61, HOME.h + 1.4, HOME.d * 0.1], [0.02, 0.5, 0.4], '#ffe08a']);
    home.add(new T.Mesh(merge(G), new T.MeshBasicMaterial({ vertexColors: true })));
  }
  const homeRingMat = new T.MeshBasicMaterial({ color: '#c08aff', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
  const homeGlow = decal(HOME_DOOR.x, HOME_DOOR.z, 5, 5, decalMat('#a070ff', 0.55), 0.05);
  const homeWisps = [0, 1, 2, 3].map((k) => {
    const sp = new T.Sprite(wispSpriteMat());
    sp.scale.setScalar(1.1);
    home.add(sp);
    return sp;
  });
  let homePop = 0;
  // ── 鬼街: green lamps, low fog and bats along a haunted street ──
  const streetFx = { n: { fog: [], bats: [] }, s: { fog: [], bats: [] } };
  {
    const fm = new T.SpriteMaterial({ map: GLOW, color: '#8affc8', transparent: true, opacity: 0.32, depthWrite: false, fog: false });
    const batG = merge(BAT());
    const batM = toyMaterial(shared, 16),
      batO = outlineMaterial(shared, 0.02, '#26303a', 16);
    for (const k of ['n', 's']) {
      const sz = k === 'n' ? -1 : 1;
      for (let i = 0; i < 6; i++) {
        const f = new T.Sprite(fm);
        f.position.set(-28 + i * 11, 0.35, sz * 4.2);
        f.scale.set(13, 2.6, 1);
        f.visible = false;
        f.renderOrder = 5;
        scene.add(f);
        streetFx[k].fog.push(f);
      }
      for (let i = 0; i < 5; i++) {
        const b = new T.Mesh(batG, batM);
        b.add(new T.Mesh(batG, batO));
        b.scale.setScalar(1.6);
        b.visible = false;
        scene.add(b);
        streetFx[k].bats.push({ b, cx: -24 + i * 12, cz: sz * 6, r: 2.2 + (i % 2), ph: i * 1.7, y: 3 + (i % 3) * 0.7 });
      }
    }
  }
  // fences: white pickets for the yards, dark iron round the graveyard
  {
    const pick = [],
      iron = [],
      rails = [],
      railsI = [];
    const nYard = HOUSES.length * 4;
    FENCES.forEach((f, i) => {
      const yard = i < nYard;
      const len = f.axis === 'x' ? f.x1 - f.x0 : f.z1 - f.z0;
      const n = Math.max(2, Math.round(len / (yard ? 0.34 : 0.3)));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = f.axis === 'x' ? f.x0 + t * (f.x1 - f.x0) : (f.x0 + f.x1) / 2,
          z = f.axis === 'z' ? f.z0 + t * (f.z1 - f.z0) : (f.z0 + f.z1) / 2;
        (yard ? pick : iron).push({ x, z, r: f.axis === 'x' ? 0 : Math.PI / 2, s: 1, sy: yard ? 1 : 1.1 });
      }
      for (const y of yard ? [0.35, 0.7] : [0.2, 0.85]) (yard ? rails : railsI).push(['box', [(f.x0 + f.x1) / 2, y, (f.z0 + f.z1) / 2], f.axis === 'x' ? [len, 0.07, 0.05] : [0.05, 0.07, len], yard ? '#f4efe6' : '#3a3f55']);
    });
    scatter(merge([['box', [0, 0.42, 0], [0.11, 0.84, 0.05], '#f8f4ec'], ['cone4', [0, 0.9, 0], [0.08, 0.12, 0.04], '#f8f4ec', [0, Math.PI / 4, 0]]]), pick);
    scatter(merge([['cyl', [0, 0.5, 0], [0.025, 1, 0.025], '#3a3f55'], ['cone', [0, 1.06, 0], [0.05, 0.12, 0.05], '#3a3f55']]), iron);
    addMesh(merge(rails));
    addMesh(merge(railsI));
    // the graveyard gate arch
    addMesh(merge([['cyl', [-1.6, 1.1, 0], [0.12, 2.2, 0.12], '#3a3f55'], ['cyl', [1.6, 1.1, 0], [0.12, 2.2, 0.12], '#3a3f55'], ['torus', [0, 2.1, 0], [1.6, 0.7, 1.2], '#3a3f55', [0, 0, 0]], ['ball', [0, 2.85, 0], [0.14, 0.14, 0.14], '#ffd23f']])).position.set(19.5, 0, GRAVE.z1);
  }
  // ── lamps, bins, TVs (the haunt spots keep their meshes) ─
  const hauntFx = new Map();
  const poolMat = () => decalMat('#ffbe6a', 0.62);
  const bulbMat = () => new T.MeshBasicMaterial({ color: '#fff0b8' });
  const lampG = merge([
    ['cyl', [0, 0.12, 0], [0.18, 0.24, 0.18], '#2e3a52'],
    ['cyl', [0, 1.6, 0], [0.06, 3.2, 0.06], '#2e3a52'],
    ['cone4', [0, 3.62, 0], [0.34, 0.28, 0.34], '#2e3a52', [0, Math.PI / 4, 0]],
    ['box', [0, 3.2, 0], [0.42, 0.06, 0.42], '#2e3a52'],
  ]);
  const bulbG = new T.BoxGeometry(0.3, 0.36, 0.3);
  for (const l of LAMPS) {
    const m = addMesh(lampG);
    m.position.set(l.x, 0, l.z);
    const b = new T.Mesh(bulbG, bulbMat());
    b.position.set(l.x, 3.38, l.z);
    scene.add(b);
    const pool = decal(l.x, l.z, 7, 7, poolMat(), 0.04);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: '#ffcf80', transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.position.set(l.x, 3.38, l.z);
    halo.scale.setScalar(1.8);
    scene.add(halo);
    hauntFx.set(`lamp:${l.x}:${l.z}`, { kind: 'lamp', bulb: b, pool, halo, x: l.x, z: l.z });
  }
  const binG = merge([
    ['cyl', [0, 0.45, 0], [0.3, 0.9, 0.3], (x, y) => (Math.abs(y - 0.6) < 0.05 ? '#2f7a4a' : '#3fae6a')],
    ['cyl', [0, 0.94, 0], [0.34, 0.1, 0.34], '#2f7a4a'],
    ['box', [0, 1.02, 0], [0.24, 0.06, 0.06], '#2f7a4a'],
  ]);
  for (const b of BINS) {
    const m = addMesh(binG);
    m.position.set(b.x, 0, b.z);
    hauntFx.set(`bin:${b.x}:${b.z}`, { kind: 'bin', mesh: m, x: b.x, z: b.z });
  }
  const tvG = merge([
    ['rbox', [0, 0.4, 0], [0.7, 0.55, 0.5], '#8a6a52'],
    ['box', [0, 0.4, 0.26], [0.56, 0.42, 0.02], '#2b2b33'],
    ['cyl', [0.12, 0.8, 0], [0.012, 0.35, 0.012], '#2b2b33', [0, 0, -0.5]],
    ['cyl', [-0.12, 0.8, 0], [0.012, 0.35, 0.012], '#2b2b33', [0, 0, 0.5]],
  ]);
  const screenG = new T.PlaneGeometry(0.48, 0.34);
  for (const tv of TVS) {
    const grp = new T.Group();
    grp.position.set(tv.x, tv === TVS[0] ? 0.95 : 0.55, tv.z);
    grp.rotation.y = tv.face;
    scene.add(grp);
    addMesh(tvG, toy, ink, grp);
    const sc = new T.Mesh(screenG, new T.MeshBasicMaterial({ color: '#7fd6ff' }));
    sc.position.set(0, 0.4, 0.275);
    grp.add(sc);
    hauntFx.set(`tv:${tv.x}:${tv.z}`, { kind: 'tv', screen: sc, mesh: grp, x: tv.x, z: tv.z });
  }
  // ── cart, bus stop, benches, fountain, pond ────────────
  {
    const C = CART;
    const P = [
      ['rbox', [0, 0.75, 0], [1.4, 0.7, 2.2], '#c0603a'],
      ['box', [0, 1.12, 0], [1.5, 0.06, 2.3], '#e8c89a'],
      ['wheel', [0.75, 0.35, 0.6], [0.1, 0.35, 0.35], '#3a3a44'],
      ['wheel', [-0.75, 0.35, 0.6], [0.1, 0.35, 0.35], '#3a3a44'],
      ['cyl', [0, 0.25, -0.9], [0.05, 0.5, 0.05], '#3a3a44'],
      ['cyl', [0.1, 1.45, 0.3], [0.38, 0.6, 0.38], '#5a5a66'],
      ['cyl', [0.1, 1.78, 0.3], [0.42, 0.08, 0.42], '#3a3a44'],
      ['cyl', [0.1, 2.4, 0.3], [0.08, 1.2, 0.08], '#3a3a44'],
      ...[-0.6, 0.6].flatMap((x) => [-0.95, 0.95].map((z) => ['cyl', [x, 1.9, z], [0.035, 1.6, 0.035], '#e8e0d0'])),
      ['xbox', [0, 2.75, 0], [1.7, 0.08, 2.5], (x, y, z) => (Math.floor((z + 1.25) / 0.31) % 2 ? '#ff6f6f' : '#ffffff')],
      ['ball', [-0.4, 1.2, -0.6], [0.14, 0.1, 0.22], '#b0502a', [0, 0.4, 0]],
      ['ball', [-0.2, 1.2, -0.3], [0.13, 0.1, 0.2], '#c0603a', [0, -0.3, 0]],
      ['ball', [-0.45, 1.2, 0.0], [0.12, 0.09, 0.2], '#a8482a'],
      ['rbox', [-0.76, 1.35, 0.2], [0.04, 0.4, 0.9], '#fff3c4'],
    ];
    const m = addMesh(merge(P));
    m.position.set(C.x, 0, C.z);
    const lan = new T.Mesh(new T.SphereGeometry(0.16, 12, 8), new T.MeshBasicMaterial({ color: '#ff9a4a' }));
    lan.position.set(C.x - 0.7, 2.45, C.z + 1.1);
    scene.add(lan);
    decal(C.x - 0.6, C.z, 5, 5, decalMat('#ff9a4a', 0.5), 0.045);
  }
  {
    const B = BUS;
    const P = [
      ['box', [0, 1.2, -0.7], [4, 2.4, 0.08], '#9fd0f0'],
      ['box', [-2, 1.2, -0.3], [0.1, 2.4, 0.9], '#9fd0f0'],
      ['box', [0, 2.45, -0.25], [4.3, 0.12, 1.3], '#3a6ab0'],
      ['cyl', [-2, 1.2, 0.3], [0.05, 2.4, 0.05], '#3a3f55'],
      ['cyl', [2, 1.2, 0.3], [0.05, 2.4, 0.05], '#3a3f55'],
      ['cyl', [2, 1.2, -0.7], [0.05, 2.4, 0.05], '#3a3f55'],
      ['cyl', [-2.4, 1.3, 0.6], [0.04, 2.6, 0.04], '#3a3f55'],
      ['cyl', [-2.4, 2.6, 0.6], [0.32, 0.06, 0.32], '#3a6ab0', [Math.PI / 2, 0, 0]],
      ['box', [-0.4, 0.42, -0.35], [2.6, 0.08, 0.5], '#c98d55'],
      ['box', [-0.4, 0.7, -0.6], [2.6, 0.4, 0.06], '#c98d55'],
      ['box', [-1.5, 0.2, -0.35], [0.08, 0.4, 0.4], '#3a3f55'],
      ['box', [0.7, 0.2, -0.35], [0.08, 0.4, 0.4], '#3a3f55'],
      ['box', [1.6, 1.05, -0.62], [0.9, 1.2, 0.06], '#3a3f55'],
    ];
    const m = addMesh(merge(P));
    m.position.set(B.x, 0, B.z);
  }
  {
    const bg = merge([
      ...[0, 1, 2].map((i) => ['box', [0, 0.45, -0.18 + i * 0.16], [1.6, 0.06, 0.13], '#c98d55']),
      ...[0, 1].map((i) => ['box', [0, 0.62 + i * 0.16, -0.32], [1.6, 0.12, 0.05], '#c98d55', [-0.15, 0, 0]]),
      ...[-0.68, 0.68].map((x) => ['box', [x, 0.25, -0.05], [0.07, 0.5, 0.45], '#3a3f55']),
    ]);
    for (const b of BENCHES.slice(0, -1)) {
      const m = addMesh(bg);
      m.position.set(b.x, 0, b.z);
      m.rotation.y = b.r;
    }
  }
  const waterMat = new T.MeshStandardMaterial({ color: '#4a8ad8', roughness: 0.12, metalness: 0.3, emissive: '#1a3a7a', emissiveIntensity: 0.5, transparent: true, opacity: 0.92 });
  {
    const F = FOUNTAIN;
    const P = [
      ['cyl', [0, 0.3, 0], [F.r, 0.6, F.r], '#c8c0d8'],
      ['torus', [0, 0.6, 0], [F.r, F.r, 1.4], '#ddd6ea', [Math.PI / 2, 0, 0]],
      ['cyl', [0, 1.0, 0], [0.3, 1.4, 0.3], '#c8c0d8'],
      ['cyl', [0, 1.6, 0], [1.0, 0.18, 1.0], '#ddd6ea'],
      ['cyl', [0, 2.0, 0], [0.18, 0.7, 0.18], '#c8c0d8'],
      ['ball', [0, 2.4, 0], [0.25, 0.22, 0.25], '#ddd6ea'],
    ];
    addMesh(merge(P)).position.set(F.x, 0, F.z);
    const w1 = new T.Mesh(new T.CylinderGeometry(F.r - 0.15, F.r - 0.15, 0.05, 40), waterMat);
    w1.position.set(F.x, 0.58, F.z);
    const w2 = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.05, 24), waterMat);
    w2.position.set(F.x, 1.7, F.z);
    scene.add(w1, w2);
    decal(F.x, F.z, 9, 9, decalMat('#6ab0ff', 0.22), 0.05);
  }
  {
    const w = new T.Mesh(new T.CircleGeometry(POND.r, 40).rotateX(-Math.PI / 2), waterMat);
    w.position.set(POND.x, 0.06, POND.z);
    scene.add(w);
    addMesh(merge([['torus', [0, 0.05, 0], [POND.r, POND.r, 1.2], '#a8a2b8', [Math.PI / 2, 0, 0]]])).position.set(POND.x, 0, POND.z);
    const pads = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.9,
        r = 1 + (i % 3) * 0.9;
      pads.push({ x: POND.x + Math.cos(a) * r, z: POND.z + Math.sin(a) * r, y: 0.08, r: a, s: 0.35 + (i % 2) * 0.15 });
    }
    scatter(merge([['halfdisc', [0, 0, 0], [1, 0.02, 1], '#4fae5a', [0, 0, 0]], ['cyl', [0.3, 0.02, 0.2], [0.6, 0.02, 0.6], '#5ac06a']]), pads, { line: null, cast: false });
    addMesh(merge([['ball', [0, 0.14, 0], [0.12, 0.08, 0.12], '#ff8fb0'], ['ball', [0, 0.22, 0], [0.06, 0.06, 0.06], '#ffe066']])).position.set(POND.x + 1.2, 0.02, POND.z - 0.8);
  }
  // ── trees, bushes, graves ─────────────────────────────
  {
    // layered round canopies, darker underneath and lighter on top
    const canopy = (dk, md, lt) => (x, y, z) => {
      const v = y + Math.sin(x * 5.3 + z * 3.1) * 0.12;
      return v > 3.15 ? lt : v > 2.35 ? md : dk;
    };
    const roundG = [
      ['#3f7f52', '#5aa268', '#8ccf7a'],
      ['#3a7a5a', '#4f9a70', '#7cc48a'],
      ['#4a8a4a', '#6aae5a', '#a0d87a'],
    ].map(([dk, md, lt]) =>
      merge([
        ['cyl', [0, 0.9, 0], [0.22, 1.8, 0.22], '#7a5232'],
        ['cyl', [0.25, 1.75, 0], [0.07, 0.7, 0.07], '#7a5232', [0, 0, -0.7]],
        ['ball', [0, 2.35, 0], [1.45, 1.0, 1.45], canopy(dk, md, lt)],
        ['ball', [0.75, 2.75, 0.35], [0.9, 0.78, 0.9], canopy(dk, md, lt)],
        ['ball', [-0.7, 2.8, -0.35], [0.95, 0.8, 0.95], canopy(dk, md, lt)],
        ['ball', [-0.2, 2.9, 0.75], [0.8, 0.7, 0.8], canopy(dk, md, lt)],
        ['ball', [0.1, 3.45, 0.05], [0.85, 0.62, 0.85], canopy(dk, md, lt)],
      ]),
    );
    const pine = merge([
      ['cyl', [0, 0.5, 0], [0.18, 1.0, 0.18], '#6a4a32'],
      ['cone', [0, 1.6, 0], [1.25, 1.6, 1.25], '#2f6e58'],
      ['cone', [0, 2.5, 0], [0.98, 1.4, 0.98], '#3c8466'],
      ['cone', [0, 3.3, 0], [0.68, 1.2, 0.68], '#55a07a'],
      ['ball', [0, 3.95, 0], [0.12, 0.12, 0.12], '#55a07a'],
    ]);
    for (let c = 0; c < 3; c++) {
      const list = TREES.filter((t) => !t.pine && t.c === c).map((t) => ({ ...t, r: t.x * 3.1 }));
      if (list.length) scatter(roundG[c], list);
    }
    scatter(pine, TREES.filter((t) => t.pine).map((t) => ({ ...t, r: t.x })));
    const GREENS = ['#5fb06a', '#4f9e64', '#78bd62'];
    // bushes along house fronts
    const bush = [];
    for (const H of HOUSES)
      for (const sx of [-1, 1]) {
        const x = H.x + sx * (H.w / 2 - 0.6),
          z = H.z + H.face * (H.d / 2 + 0.6);
        bush.push({ x, z, s: 0.55 + ((H.i + sx) % 2) * 0.15 });
      }
    scatter(merge([['ball', [0, 0.35, 0], [1, 0.75, 1], 'tint'], ['ball', [0.5, 0.3, 0.2], [0.6, 0.55, 0.6], 'tint']]), bush, { color: (o, i) => GREENS[i % 3] });
    // tombstones: rounded tablets with moss and a crack, crosses with round ends, wide slabs
    const stone = (lo, hi) => (x, y) => (y > 0.75 ? hi : lo);
    const kinds = [
      merge([
        ['rbox', [0, 0.45, 0], [0.82, 0.9, 0.24], stone('#9a96b8', '#b4b0d0')],
        ['cyl', [0, 0.9, 0], [0.41, 0.24, 0.41], '#b4b0d0', [Math.PI / 2, 0, 0]],
        ['box', [-0.12, 0.62, 0.125], [0.03, 0.26, 0.01], '#6a6688', [0, 0, 0.5]],
        ['box', [-0.05, 0.44, 0.125], [0.03, 0.2, 0.01], '#6a6688', [0, 0, -0.4]],
        ['box', [0.12, 0.9, 0.125], [0.3, 0.04, 0.01], '#7a7698'],
        ['box', [0.08, 0.82, 0.125], [0.2, 0.03, 0.01], '#7a7698'],
        ['ball', [0.24, 1.08, 0.02], [0.2, 0.06, 0.15], '#5f9a5a', [0, 0, -0.5]],
        ['ball', [-0.3, 0.12, 0.1], [0.18, 0.1, 0.12], '#5f9a5a'],
        ['rbox', [0, 0.05, 0.15], [1.0, 0.1, 0.5], '#86829e'],
      ]),
      merge([
        ['rbox', [0, 0.65, 0], [0.2, 1.3, 0.18], stone('#9a96b8', '#b0acc8')],
        ['rbox', [0, 0.95, 0], [0.75, 0.18, 0.18], '#b0acc8'],
        ['ball', [0.38, 0.95, 0], [0.1, 0.1, 0.1], '#b0acc8'],
        ['ball', [-0.38, 0.95, 0], [0.1, 0.1, 0.1], '#b0acc8'],
        ['ball', [0, 1.32, 0], [0.1, 0.1, 0.1], '#b0acc8'],
        ['ball', [0.06, 1.05, 0.08], [0.1, 0.05, 0.06], '#5f9a5a'],
        ['half', [0, 0, 0.45], [0.45, 0.16, 0.7], '#5a7a4a'],
        ['ball', [0.12, 0.15, 0.5], [0.05, 0.05, 0.05], '#ffd23f'],
        ['ball', [-0.1, 0.14, 0.62], [0.05, 0.05, 0.05], '#ff8fb0'],
      ]),
      merge([
        ['rbox', [0, 0.38, 0], [1.0, 0.76, 0.28], stone('#a8a4c0', '#c0bcd6')],
        ['rbox', [0, 0.8, 0], [1.08, 0.1, 0.34], '#c0bcd6'],
        ['box', [0, 0.52, 0.145], [0.5, 0.05, 0.01], '#7a7698'],
        ['box', [0, 0.4, 0.145], [0.36, 0.04, 0.01], '#7a7698'],
        ['box', [0.32, 0.28, 0.145], [0.02, 0.3, 0.01], '#6a6688', [0, 0, 0.6]],
        ['ball', [-0.42, 0.86, 0.05], [0.16, 0.06, 0.14], '#5f9a5a'],
        ['cyl', [0.3, 0.12, 0.3], [0.05, 0.16, 0.05], '#fff3d8'],
        ['ball', [0.3, 0.23, 0.3], [0.025, 0.04, 0.025], '#ffb84d'],
        ['rbox', [0, 0.05, 0.2], [1.2, 0.1, 0.6], '#86829e'],
      ]),
    ];
    for (let k = 0; k < 3; k++) scatter(kinds[k], GRAVES.filter((g) => g.k === k), {});
    // grass tufts, little flowers and pebbles on the lawns
    {
      const tufts = [],
        flowers = [],
        pebbles = [];
      let seed = 9;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const lawn = (x, z) => Math.abs(z) > 5.4 && !(x > SQUARE.x0 - 0.3 && x < SQUARE.x1 + 0.3 && z > SQUARE.z0 - 1.3 && z < SQUARE.z1 + 0.3) && clearance(x, z) > 0.35 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 0.4 && !(Math.abs(x - 19.5) < 1.3 && z < -5);
      for (let i = 0; i < 2600 && tufts.length < 750; i++) {
        const x = MAP.x0 + rnd() * (MAP.x1 - MAP.x0),
          z = MAP.z0 + rnd() * (MAP.z1 - MAP.z0);
        if (!lawn(x, z)) continue;
        tufts.push({ x, z, r: rnd() * 6.3, s: 0.6 + rnd() * 0.7 });
        if (rnd() < 0.12) flowers.push({ x: x + 0.2, z: z + 0.15, r: rnd() * 6.3, s: 0.8 + rnd() * 0.5, c: Math.floor(rnd() * 4) });
        if (rnd() < 0.06) pebbles.push({ x: x - 0.3, z: z - 0.2, r: rnd() * 6.3, s: 0.5 + rnd() * 0.6 });
      }
      const blade = new T.ConeGeometry(1, 1, 4);
      scatter(
        merge([
          [blade, [0, 0.2, 0], [0.05, 0.4, 0.05], '#5aa864', [0.25, 0, 0.2]],
          [blade, [0.09, 0.16, 0.02], [0.045, 0.33, 0.045], '#78c070', [0, 0, -0.45]],
          [blade, [-0.08, 0.15, -0.04], [0.045, 0.3, 0.045], '#4a9a5a', [-0.35, 0, 0.35]],
          [blade, [0.01, 0.13, 0.1], [0.04, 0.27, 0.04], '#6ab468', [0.5, 0, 0]],
        ]),
        tufts,
        { line: null, cast: false },
      );
      scatter(
        merge([
          ['cyl', [0, 0.1, 0], [0.012, 0.2, 0.012], '#4a9a5a'],
          ...[0, 1, 2, 3, 4].map((i) => ['lowball', [Math.cos(i * 1.26) * 0.045, 0.21, Math.sin(i * 1.26) * 0.045], [0.04, 0.02, 0.04], 'tint']),
          ['lowball', [0, 0.22, 0], [0.025, 0.02, 0.025], '#ffe066'],
        ]),
        flowers,
        { line: null, cast: false, color: (o) => ['#ffffff', '#ff9ec0', '#b8a0ff', '#ffd27a'][o.c] },
      );
      scatter(merge([[new T.IcosahedronGeometry(1, 0), [0, 0.03, 0], [0.09, 0.05, 0.07], '#9a98a8']]), pebbles, { line: null, cast: false });
    }
  }

  // ── atmosphere: low fog by the graves and parks, fireflies, clouds, warm lamp lights ──
  const fogs = [];
  {
    const fm = new T.SpriteMaterial({ map: GLOW, color: '#aab8f0', transparent: true, opacity: 0.17, depthWrite: false, fog: false });
    const spots = [];
    for (let i = 0; i < 6; i++) spots.push([9 + (i % 3) * 9 + (i > 2 ? 4 : 0), -32 + (i > 2 ? 7 : 1.5)]);
    for (let i = 0; i < 4; i++) spots.push([-31 + i * 8, -27 + (i % 2) * 5]);
    for (let i = 0; i < 3; i++) spots.push([-30 + i * 8, 25 + (i % 2) * 5]);
    spots.push([POND.x - 2, POND.z], [POND.x + 3, POND.z + 3]);
    for (const [x, z] of spots) {
      const f = new T.Sprite(fm);
      f.position.set(x, 0.55, z);
      f.scale.set(12, 2.8, 1);
      f.renderOrder = 5;
      scene.add(f);
      fogs.push({ f, x, z, ph: Math.random() * 6 });
    }
  }
  const FLYN = 46;
  const flyPos = new Float32Array(FLYN * 3),
    flyCol = new Float32Array(FLYN * 3);
  const flyBase = Array.from({ length: FLYN }, (_, i) => {
    const area = i % 3;
    const x = area === 0 ? 8 + Math.random() * 25 : area === 1 ? -33 + Math.random() * 30 : -33 + Math.random() * 60;
    const z = area === 0 ? -33 + Math.random() * 12 : area === 1 ? -33 + Math.random() * 13 : 18 + Math.random() * 15;
    return { x, z, y: 0.6 + Math.random() * 1.6, ph: Math.random() * 20, sp: 0.4 + Math.random() * 0.6 };
  });
  const flyG = new T.BufferGeometry();
  flyG.setAttribute('position', new T.BufferAttribute(flyPos, 3));
  flyG.setAttribute('color', new T.BufferAttribute(flyCol, 3));
  const flies = new T.Points(flyG, new T.PointsMaterial({ map: GLOW, size: 0.42, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  flies.frustumCulled = false;
  flies.renderOrder = 6;
  scene.add(flies);
  // soft clouds round the moon
  const clouds = [];
  {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const x = c.getContext('2d');
    for (const [cx, cy, r] of [
      [70, 80, 40],
      [120, 60, 52],
      [175, 78, 40],
      [100, 90, 34],
      [150, 92, 34],
    ]) {
      const gr = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.beginPath();
      x.arc(cx, cy, r, 0, TAU);
      x.fill();
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    for (let i = 0; i < 7; i++) {
      const m = new T.Sprite(new T.SpriteMaterial({ map: tex, color: '#6a78b8', transparent: true, opacity: 0.55, fog: false, depthWrite: false }));
      m.scale.set(110 + i * 12, 50 + i * 5, 1);
      sky.add(m);
      clouds.push({ m, a: -1.3 + i * 0.45, y: 0.22 + (i % 3) * 0.12 });
    }
  }
  // four warm lights that hop to the lamps nearest the action
  const lampLights = Array.from({ length: 4 }, () => {
    const l = new T.PointLight('#ffb060', 14, 9, 1.6);
    scene.add(l);
    return l;
  });

  // ── tilt-shift + vignette + danger tint ───────────────
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.5 }, uBand: { value: 0.3 }, uMax: { value: 1.8 }, uDanger: { value: 0 }, uTime: shared.uTime },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; uniform float uDanger; uniform float uTime; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.8 : (uFocus - vUv.y) * 1.25;
        float r = uMax * smoothstep(uBand, uBand + 0.32, d);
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
        vec2 q = vUv - 0.5; q.x *= uRes.x / uRes.y;
        float v = smoothstep(0.35, 0.95, length(q) * 1.15);
        c.rgb *= 1.0 - v * 0.42;
        c.rgb = mix(c.rgb, vec3(1.0, 0.82, 0.55), v * uDanger * (0.55 + 0.15 * sin(uTime * 14.0)));
        gl_FragColor = vec4(c.rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new T.Scene();
  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), postMat));
  let post = true;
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

  // ── the ghost ─────────────────────────────────────────
  const ghostMat = ghostMaterial(shared);
  const ghost = new T.Group();
  scene.add(ghost);
  const gInner = new T.Group();
  ghost.add(gInner);
  const gBody = addMesh(ghostBodyGeo(), ghostMat, ghostOutline(shared, 0.034, '#262a55'), gInner);
  addMesh(geo('ghost:face', GHOST_FACE), toy, null, gInner, false);
  const gEyes = addMesh(geo('ghost:eyes', GHOST_EYES), toy, null, gInner, false);
  gEyes.position.set(0, 0.84, 0);
  const gMouth = addMesh(geo('ghost:mouth', GHOST_MOUTH), toy, null, gInner, false);
  gMouth.position.set(0, 0.63, 0.54);
  // little nub arms that wave
  const armG = geo('ghost:arm', GHOST_ARM);
  const gArms = [1, -1].map((side) => {
    const pv = new T.Group();
    pv.position.set(side * 0.5, 0.5, 0.05);
    pv.scale.x = side;
    gInner.add(pv);
    addMesh(armG, ghostMat, outlineMaterial(shared, 0.03, '#262a55'), pv);
    return pv;
  });
  let blinkT = 2,
    showFace = 0;
  // soul wisps swirling round a full belly
  const soulMat = new T.SpriteMaterial({ map: GLOW, color: '#9ff0ff', transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const souls = Array.from({ length: 9 }, (_, i) => {
    const sp = new T.Sprite(soulMat);
    sp.visible = false;
    scene.add(sp);
    return { sp, ph: (i / 9) * TAU, y: 0.35 + (i % 3) * 0.22 };
  });
  // disguises: one prop per kind, with eyes that wink now and then
  const disg = {};
  for (const id of DISGUISE_IDS) {
    const grp = new T.Group();
    const inner = new T.Group();
    grp.add(inner);
    addMesh(merge(DISGUISE_PARTS[id]()), toy, ink, inner);
    const [ex, ey, ez, er] = DISGUISE_EYES[id];
    const eyesM = addMesh(merge(winkEyes(er)), toy, null, inner, false);
    eyesM.position.set(ex, ey, ez);
    let glow = null;
    if (id === 'lamp') {
      glow = decal(0, 0, 7, 7, decalMat('#ffbe6a', 0.6), 0.04);
      glow.visible = false;
    }
    grp.visible = false;
    scene.add(grp);
    disg[id] = { grp, inner, eyes: eyesM, glow };
  }
  let winkT = 2,
    lastDisg = null;
  const disgRing = new T.Mesh(new T.RingGeometry(0.88, 1, 48, 1, 0, TAU).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#c08aff', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  disgRing.renderOrder = 4;
  disgRing.visible = false;
  scene.add(disgRing);
  // spilled wisps lying on the ground (grab them back!)
  const WN = 30;
  const wispMesh = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: '#9ff0ff', toneMapped: false }), WN);
  wispMesh.count = 0;
  wispMesh.frustumCulled = false;
  scene.add(wispMesh);
  const wispHalo = Array.from({ length: WN }, () => {
    const sp = new T.Sprite(soulMat);
    sp.visible = false;
    scene.add(sp);
    return sp;
  });
  // the rolling ring of a 超级BOO
  const megaRing = new T.Mesh(new T.RingGeometry(0.9, 1, 96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffe68a', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }));
  const megaFill = new T.Mesh(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }));
  megaRing.renderOrder = megaFill.renderOrder = 4;
  megaRing.visible = megaFill.visible = false;
  scene.add(megaRing, megaFill);
  // 百鬼夜行: little ghosts that follow you in a parade
  const trail = [];
  const minis = Array.from({ length: 8 }, (_, i) => {
    const m = new T.Group();
    addMesh(ghostBodyGeo(), ghostMat, ghostOutline(shared, 0.034, '#262a55'), m);
    const e = addMesh(geo('ghost:eyes', GHOST_EYES), toy, null, m, false);
    e.position.set(0, 0.84, 0);
    addMesh(geo('ghost:face', GHOST_FACE), toy, null, m, false);
    m.visible = false;
    m.scale.setScalar(0.42 + (i % 3) * 0.06);
    scene.add(m);
    return m;
  });
  let fireT = 0;
  // seen through walls when phasing
  const xray = new T.Mesh(ghostBodyGeo(), ghostOutline(shared, 0, '#d8e8ff', { side: T.FrontSide, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false }));
  xray.renderOrder = 20;
  gInner.add(xray);
  const gLight = new T.PointLight('#a8c0ff', 3, 6, 1.6);
  gLight.position.set(0, 1.6, 0.6);
  ghost.add(gLight);
  const gShadow = new T.Mesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25, depthWrite: false }));
  gShadow.renderOrder = 2;
  scene.add(gShadow);
  const gGlow = decal(0, 0, 2, 2, decalMat('#7aa8ff', 0.3), 0.055);
  // charge ring (how far the BOO will reach) and the shock ring
  const ringGeo = new T.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2);
  const chargeRing = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#f0dcff', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  const chargeFill = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#b78cff', transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false }));
  chargeRing.renderOrder = chargeFill.renderOrder = 4;
  scene.add(chargeRing, chargeFill);
  const shockGeo = new T.RingGeometry(0.8, 1, 64).rotateX(-Math.PI / 2);
  const shocks = Array.from({ length: 4 }, () => {
    const m = new T.Mesh(shockGeo, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }));
    m.renderOrder = 4;
    m.visible = false;
    scene.add(m);
    return { m, t: 9, R: 1, x: 0, z: 0 };
  });
  let shockI = 0;
  // haunt range ring
  const hauntRing = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#c08aff', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
  hauntRing.renderOrder = 4;
  hauntRing.visible = false;
  scene.add(hauntRing);
  const hereRing = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#c08aff', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  hereRing.renderOrder = 4;
  hereRing.visible = false;
  scene.add(hereRing);

  // ── townsfolk ─────────────────────────────────────────
  const defs = {};
  const personDef = (type, look) => {
    const k = type + (type === 'couple' ? look : '');
    if (!defs[k]) {
      const P = PEOPLE[type](look);
      defs[k] = { ...P, bodyG: merge(P.body), legG: P.leg && merge(P.leg), armG: P.arm && merge(P.arm) };
    }
    return defs[k];
  };
  const dogG = merge(DOG());
  const leashMat = new T.LineBasicMaterial({ color: '#3d9bff' });
  // a granny's gaze: a soft warm fan on the ground in front of her (the angle the rules use)
  const fanGeo = (half) => {
    const N = 24,
      pos = [0, 0, 0],
      idx = [];
    for (let i = 0; i <= N; i++) {
      const a = -half + (2 * half * i) / N;
      pos.push(Math.sin(a), 0, Math.cos(a));
      if (i) idx.push(0, i, i + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  };
  const gazeGeo = { stand: fanGeo(GRANNY_HALF), sit: fanGeo(GRANNY_HALF_SIT) };
  const gazeMat = (half) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uOp: { value: 0 }, uHalf: { value: half }, uHot: { value: 0 }, uTime: shared.uTime },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uOp; uniform float uHalf; uniform float uHot; uniform float uTime; varying vec3 vP;
        void main(){ float r = length(vP.xz); float a = abs(atan(vP.x, vP.z)) / uHalf;
          float body = (1.0 - smoothstep(0.75, 1.0, r)) * smoothstep(0.08, 0.2, r) * 0.32;
          float edge = smoothstep(0.86, 0.97, a) * (1.0 - smoothstep(0.98, 1.0, a)) * (1.0 - smoothstep(0.9, 1.0, r));
          float arc = smoothstep(0.9, 0.96, r) * (1.0 - smoothstep(0.97, 1.0, r));
          float dash = step(0.5, fract(r * 5.0 - uTime * 0.8));
          vec3 col = mix(vec3(1.0, 0.82, 0.5), vec3(1.0, 0.55, 0.4), uHot);
          gl_FragColor = vec4(col, (body + (edge * dash + arc) * 0.9) * uOp); }`,
    });
  let folk = [];
  function buildFolk(s) {
    for (const f of folk) {
      scene.remove(f.g);
      if (f.dog) scene.remove(f.dog, f.leash);
      if (f.gaze) scene.remove(f.gaze);
    }
    folk = s.people.map((p) => {
      const D = personDef(p.type, p.look || 0);
      const g = new T.Group();
      const inner = new T.Group();
      g.add(inner);
      addMesh(D.bodyG, toy, inkP, inner);
      const legs = D.legG
        ? D.hips.map((h) => {
            const pv = new T.Group();
            pv.position.set(...h);
            inner.add(pv);
            addMesh(D.legG, toy, inkP, pv);
            return pv;
          })
        : [];
      const arms = D.armG
        ? D.shs.map((h) => {
            const pv = new T.Group();
            pv.position.set(...h);
            inner.add(pv);
            addMesh(D.armG, toy, inkP, pv);
            return pv;
          })
        : [];
      scene.add(g);
      const f = { g, inner, legs, arms, D, ph: Math.random() * 10 };
      if (p.type === 'granny') {
        f.gaze = new T.Mesh(gazeGeo.stand, gazeMat(GRANNY_HALF));
        f.gaze.renderOrder = 3;
        scene.add(f.gaze);
      }
      if (p.dog) {
        f.dog = new T.Group();
        f.dogInner = new T.Group();
        f.dog.add(f.dogInner);
        addMesh(dogG, toy, inkP, f.dogInner);
        scene.add(f.dog);
        const lg = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(), new T.Vector3()]);
        f.leash = new T.Line(lg, leashMat);
        f.leash.frustumCulled = false;
        scene.add(f.leash);
      }
      return f;
    });
  }
  buildFolk(s0);
  // ── ghost hunters with torches ────────────────────────
  const beamGeo = (() => {
    const N = 20,
      pos = [0, 0, 0];
    const idx = [];
    for (let i = 0; i <= N; i++) {
      const a = -1 + (2 * i) / N;
      pos.push(Math.sin(a * BEAM_HALF), 0, Math.cos(a * BEAM_HALF));
      if (i) idx.push(0, i, i + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  })();
  const beamMat = () =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { uColor: { value: new T.Color('#fff2c0') }, uOp: { value: 0.6 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uOp; varying vec3 vP;
        void main(){ float r = length(vP.xz); float a = atan(vP.x, vP.z) / ${BEAM_HALF.toFixed(4)};
          float edge = 1.0 - smoothstep(0.6, 1.0, abs(a));
          float fall = (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.0, 0.08, r);
          float rim = smoothstep(0.84, 0.97, abs(a)) * (1.0 - smoothstep(0.8, 1.0, r)) * 0.5;
          gl_FragColor = vec4(uColor * (edge * fall * 0.9 + rim) * uOp, 1.0);
        }`,
    });
  const coneGeo = new T.ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  // a dusty light cone: bright at the torch, fading out, with drifting specks
  const coneMat = () =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { uColor: { value: new T.Color('#fff2c0') }, uOp: { value: 1 }, uTime: shared.uTime },
      vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vV; void main(){ vL = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 uColor; uniform float uOp; uniform float uTime; varying vec3 vL; varying vec3 vN; varying vec3 vV;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
        void main(){
          float along = clamp(vL.z, 0.0, 1.0);
          float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          vec3 cell = floor(vL * vec3(14.0, 14.0, 10.0) + vec3(0.0, uTime * 0.6, uTime * 0.3));
          float dust = step(0.93, h(cell)) * (0.5 + 0.5 * sin(uTime * 3.0 + h(cell + 3.0) * 20.0));
          float a = (1.0 - smoothstep(0.15, 1.0, along)) * (0.1 + core * 0.16) + dust * 0.22 * (1.0 - along);
          gl_FragColor = vec4(uColor * a * uOp, 1.0);
        }`,
    });
  let hunters = [];
  function buildHunters(s) {
    for (const h of hunters) scene.remove(h.g, h.beam, h.cone);
    const D = personDef('hunter', 0);
    hunters = s.hunters.map((h) => {
      const g = new T.Group();
      const inner = new T.Group();
      g.add(inner);
      if (h.van) {
        addMesh(merge(VAN()), toy, ink, inner);
        const lamp = addMesh(merge(VAN_LIGHT()), toy, ink, inner);
        lamp.position.set(0, 2.15, -0.2);
        scene.add(g);
        const beam = new T.Mesh(beamGeo, beamMat());
        beam.renderOrder = 3;
        scene.add(beam);
        const cone = new T.Mesh(coneGeo, coneMat());
        cone.renderOrder = 3;
        scene.add(cone);
        return { g, inner, legs: [], arms: [], beam, cone, len: 1, van: true, lamp };
      }
      addMesh(D.bodyG, toy, inkP, inner);
      const legs = D.hips.map((hp) => {
        const pv = new T.Group();
        pv.position.set(...hp);
        inner.add(pv);
        addMesh(D.legG, toy, inkP, pv);
        return pv;
      });
      const arms = D.shs.map((hp) => {
        const pv = new T.Group();
        pv.position.set(...hp);
        inner.add(pv);
        addMesh(D.armG, toy, inkP, pv);
        return pv;
      });
      scene.add(g);
      const beam = new T.Mesh(beamGeo, beamMat());
      beam.renderOrder = 3;
      beam.position.y = 0.06;
      scene.add(beam);
      const cone = new T.Mesh(coneGeo, coneMat());
      cone.renderOrder = 3;
      scene.add(cone);
      return { g, inner, legs, arms, beam, cone, len: 1 };
    });
  }
  buildHunters(s0);
  // parcels from the delivery rider
  const PARN = 40;
  const parcelMesh = new T.InstancedMesh(
    merge([
      ['rbox', [0, 0.15, 0], [0.38, 0.3, 0.3], 'tint'],
      ['box', [0, 0.15, 0], [0.4, 0.06, 0.32], '#f2e6c8'],
    ]),
    toy,
    PARN,
  );
  parcelMesh.castShadow = true;
  parcelMesh.count = 0;
  scene.add(parcelMesh);

  // ── particles ─────────────────────────────────────────
  const PN = 320;
  const pGeo = merge([['lowball', [0, 0, 0], [1, 1, 1], '#ffffff']]);
  const pMesh = new T.InstancedMesh(pGeo, new T.MeshBasicMaterial({ toneMapped: false }), PN);
  pMesh.frustumCulled = false;
  scene.add(pMesh);
  const parts = Array.from({ length: PN }, () => ({ life: 0 }));
  let pNext = 0;
  function burst(x, y, z, color, n, speed, size, { up = 1, grav = 1, life = 0.7 } = {}) {
    for (let i = 0; i < n; i++) {
      const p = parts[pNext];
      const a = Math.random() * TAU,
        e = Math.random();
      Object.assign(p, { x, y, z, vx: Math.cos(a) * speed * (0.4 + e), vy: speed * up * (0.6 + Math.random()), vz: Math.sin(a) * speed * (0.4 + e), life, max: life, size: size * (0.6 + Math.random() * 0.6), grav });
      pMesh.setColorAt(pNext, cc.set(Array.isArray(color) ? color[i % color.length] : color));
      pNext = (pNext + 1) % PN;
    }
    pMesh.instanceColor.needsUpdate = true;
  }
  burst(0, -99, 0, '#ffffff', 1, 0, 0, { life: 0.01 });

  // ── camera ────────────────────────────────────────────
  let yaw = 0.25,
    yawGoal = null,
    pitch = 0.66,
    userYawT = 0,
    camD = 9,
    width = 1,
    height2 = 1,
    quality = 1;
  const camTarget = new T.Vector3();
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
    camera.fov = camera.aspect < 0.75 ? 58 : 46;
    camera.updateProjectionMatrix();
  }
  // shorten the arm if a house is in the way
  function armClear(tx, ty, tz, cx, cy, cz) {
    for (let i = 2; i <= 12; i++) {
      const f = i / 12;
      const x = tx + (cx - tx) * f,
        y = ty + (cy - ty) * f,
        z = tz + (cz - tz) * f;
      const H = inHouse(x, z, 0.4);
      if (H && y < H.h + 2.4) return Math.max(0.3, f - 0.1);
    }
    return 1;
  }

  let lookK = 0;
  let t = 0,
    dawnK = 0,
    puffK = 0,
    booPop = 0,
    lastLv = s0.lv,
    lvPop = 0,
    shake = 0,
    zapT = 0;
  const v3 = new T.Vector3();
  const lerpC = (a, b, k, out) => out.copy(a).lerp(b, k);

  function update(s, dt) {
    t += dt;
    shared.uTime.value = t;
    const g = s.g;
    // ── night → dawn
    const nk = s.phase === 'dawn' ? 1 : clamp(s.nightT / NIGHT, 0, 1);
    const want = s.phase === 'dawn' ? 1 : smooth(0.86, 1, nk) * 0.6;
    dawnK += (want - dawnK) * (1 - Math.exp(-dt * 1.5));
    lerpC(NIGHT_C.top, DAWN_C.top, dawnK, skyU.uTop.value);
    lerpC(NIGHT_C.hor, DAWN_C.hor, dawnK, skyU.uHorizon.value);
    lerpC(NIGHT_C.fog, DAWN_C.fog, dawnK, scene.fog.color);
    starMat.opacity = 0.9 * (1 - dawnK);
    // the moon crosses the sky during the night
    const ma = -1.1 + nk * 2.2;
    const md = v3.set(Math.sin(ma) * 0.75, 0.5 + Math.cos(ma) * 0.35, -0.6).normalize();
    skyU.uMoon.value.copy(md);
    moon.position.copy(md).multiplyScalar(260);
    moon.material.opacity = 1 - dawnK * 0.7;
    moonL.intensity = 1.8 + dawnK * 1.3;
    moonL.color.set('#cfdcff').lerp(cc.set('#ffd0a8'), dawnK);
    hemi.intensity = 0.8 + dawnK * 1.2;
    for (const c of clouds) {
      const a = c.a + t * 0.004;
      c.m.position.set(Math.sin(a) * 250, c.y * 250, -Math.cos(a) * 250 * 0.8 - 60);
      c.m.material.opacity = 0.5 * (1 - dawnK * 0.4);
      c.m.material.color.set('#6a78b8').lerp(cc.set('#ffc0a8'), dawnK);
    }
    for (const f of fogs) {
      f.f.position.x = f.x + Math.sin(t * 0.15 + f.ph) * 1.5;
      f.f.material.opacity = 0.17 * (1 - dawnK * 0.5);
    }
    for (let i = 0; i < FLYN; i++) {
      const b = flyBase[i];
      const tt = t * b.sp + b.ph;
      flyPos[i * 3] = b.x + Math.sin(tt * 0.7) * 1.4 + Math.sin(tt * 1.9) * 0.3;
      flyPos[i * 3 + 1] = b.y + Math.sin(tt * 1.3) * 0.35;
      flyPos[i * 3 + 2] = b.z + Math.cos(tt * 0.6) * 1.4;
      const on = Math.max(0, Math.sin(tt * 2.2)) ** 2 * (1 - dawnK);
      flyCol[i * 3] = on;
      flyCol[i * 3 + 1] = on * 0.95;
      flyCol[i * 3 + 2] = on * 0.45;
    }
    flyG.attributes.position.needsUpdate = flyG.attributes.color.needsUpdate = true;
    {
      const near = LAMPS.map((l) => ({ l, d: Math.hypot(l.x - s.g.x, l.z - s.g.z) })).sort((a, b) => a.d - b.d);
      lampLights.forEach((L, i) => {
        const l = near[i].l;
        const hx = hauntFx.get(`lamp:${l.x}:${l.z}`);
        const on = s.haunt && s.haunt.spot.x === l.x && s.haunt.spot.z === l.z;
        L.position.set(l.x, 3.1, l.z);
        L.color.set(on ? '#b080ff' : Math.abs(l.z) < 5 && s.streets[l.z < 0 ? 'n' : 's'] ? '#5aff9a' : '#ffb060');
        L.intensity = (on ? 10 * (Math.sin(t * 37) > 0 ? 1 : 0.2) : 14) * (1 - dawnK * 0.8);
      });
    }
    // ── ghost
    const k = ghostSize(s);
    const bf = bellyFrac(s);
    if (s.lv !== lastLv) {
      lvPop = 1;
      lastLv = s.lv;
    }
    lvPop = Math.max(0, lvPop - dt * 1.6);
    puffK += ((g.holding ? 1 : 0) * g.charge - puffK) * (1 - Math.exp(-dt * 14));
    booPop = Math.max(0, booPop - dt * 3);
    const pop = Math.sin(lvPop * Math.PI) * 0.3 - g.shrinkPop * 0.25;
    const sc = k * g.shrink * (1 + puffK * 0.3 + pop);
    const bob = Math.sin(t * 2.4);
    const fy = 0.3 + bob * 0.09 * k;
    ghost.position.set(g.x, fy, g.z);
    const sp = Math.hypot(g.vx, g.vz);
    // show the face: turn toward the camera when idle, three-quarters while moving away
    const toCam = Math.atan2(Math.sin(yaw - g.face), Math.cos(yaw - g.face));
    const wantF = sp < 0.6 && !g.holding ? 1 : 0;
    showFace += (wantF - showFace) * (1 - Math.exp(-dt * 3));
    const lim = 0.45 + showFace * 2.7;
    const turn = Math.max(-lim, Math.min(lim, toCam)) * (sp > 0.6 ? 0.8 : showFace);
    ghost.rotation.y = g.face + turn;
    ghost.scale.setScalar(sc);
    // squash while puffing up, stretch tall on BOO, breathe while idle
    const st = booPop > 0 ? Math.sin(Math.min(1, booPop) * Math.PI) : 0;
    const breathe = Math.sin(t * 2.4 + 0.8) * 0.03;
    gInner.rotation.x = Math.min(0.3, sp * 0.05) - puffK * 0.12;
    gInner.rotation.z = Math.sin(t * 1.7) * 0.06;
    gInner.scale.set(1 + puffK * 0.16 - st * 0.18 - breathe + Math.sin(t * 22) * puffK * 0.02, 1 - puffK * 0.14 + st * 0.38 + breathe, 1 + puffK * 0.16 - st * 0.18 - breathe);
    const mo = g.booT < 0.45 ? 1 - g.booT / 0.45 : 0;
    gMouth.scale.set(1 + mo * 1.6 + puffK * 0.4, 1 + mo * 2.8 + puffK * 0.8, 1);
    // blink
    blinkT -= dt;
    if (blinkT < -0.13) blinkT = 2 + Math.random() * 2.5;
    gEyes.scale.y = blinkT < 0 ? 0.12 : g.holding ? 0.75 + puffK * 0.15 : mo > 0 ? 1.25 : 1;
    // arms: wave when idle, swept back when moving, up when charging and on BOO
    gArms.forEach((A, j) => {
      const up = Math.max(puffK, mo);
      A.rotation.z = up * 1.3 + (1 - up) * (sp > 0.6 ? -0.5 : Math.sin(t * 3 + j * 1.3) * 0.35 + 0.1);
      A.rotation.y = sp > 0.6 ? 0.5 * (1 - up) : 0;
    });
    xray.visible = g.inWall;
    gBody.material.emissiveIntensity = 0.18 + bf * 0.45 + puffK * 0.25 + mo * 0.35 + (g.inBeam ? Math.max(0, Math.sin(t * 30)) * 0.3 : 0);
    // a full belly: gold outline; held long enough for a 超级BOO: it trembles and sparkles
    const mr = megaReady(s);
    const armed = mr && g.holding && (g.holdT || 0) >= MEGA_HOLD;
    gBody.children[0].material.color.set(mr ? (Math.sin(t * 8) > 0 ? '#c88a10' : '#8a5a10') : '#262a55');
    if (armed) {
      ghost.position.x += (Math.random() - 0.5) * 0.08;
      ghost.position.z += (Math.random() - 0.5) * 0.08;
      if (Math.random() < dt * 30) burst(g.x + (Math.random() - 0.5) * sc, fy + Math.random() * 1.3 * sc, g.z + (Math.random() - 0.5) * sc, ['#ffe68a', '#ffffff'], 1, 1.5, 0.07, { up: 0.5, life: 0.5 });
    }
    // soul wisps swirling round the belly, more as it fills
    const nSoul = Math.ceil(bf * souls.length);
    souls.forEach((o, i) => {
      o.sp.visible = i < nSoul && !g.disguise;
      if (!o.sp.visible) return;
      const a = o.ph + t * (1.6 + i * 0.07);
      o.sp.position.set(g.x + Math.cos(a) * 0.72 * sc, fy + (o.y + Math.sin(t * 2 + i) * 0.06) * sc, g.z + Math.sin(a) * 0.72 * sc);
      o.sp.scale.setScalar((0.22 + 0.08 * Math.sin(t * 5 + i)) * sc);
    });
    // disguised: the ghost becomes a pumpkin / lamp / bin / sheet / mannequin
    const D = g.disguise;
    ghost.visible = !D;
    gShadow.visible = gGlow.visible = !D;
    for (const id of DISGUISE_IDS) {
      const o = disg[id];
      const on = D && D.kind === id;
      o.grp.visible = !!on;
      if (o.glow) o.glow.visible = !!on;
      if (!on) continue;
      o.grp.position.set(g.x, 0, g.z);
      o.grp.rotation.y = yaw;
      if (o.glow) o.glow.position.set(g.x, 0.04, g.z);
      // a little wobble now and then, a slow breath, and a wink
      const wob = Math.max(0, Math.sin(t * 1.3)) ** 12;
      o.inner.rotation.z = Math.sin(t * 18) * 0.06 * wob;
      o.inner.scale.set(1 + Math.sin(t * 2) * 0.015, 1 - Math.sin(t * 2) * 0.015, 1);
      winkT -= dt;
      if (winkT < -0.7) winkT = 2.2 + Math.random() * 2;
      o.eyes.scale.set(1, winkT < 0 ? (winkT > -0.08 || winkT < -0.62 ? 0.2 : 1) : 0.0001, 1);
    }
    if (D !== lastDisg) lastDisg = D;
    disgRing.visible = !!D;
    if (D) {
      disgRing.position.set(g.x, 0.07, g.z);
      disgRing.scale.setScalar(1.1);
      disgRing.geometry.dispose();
      disgRing.geometry = new T.RingGeometry(0.85, 1, 48, 1, Math.PI / 2, TAU * Math.max(0.001, D.t / D.max)).rotateX(-Math.PI / 2);
    }
    gLight.intensity = 3 + mo * 14 + puffK * 4;
    gLight.distance = 5 + k * 2;
    gShadow.position.set(g.x, 0.045, g.z);
    gShadow.scale.setScalar(0.62 * sc * (1 - bob * 0.08));
    gGlow.position.set(g.x, 0.055, g.z);
    gGlow.scale.set((2 + bf * 2.2) * sc, 1, (2 + bf * 2.2) * sc);
    gGlow.material.opacity = 0.3 + bf * 0.35;
    // wispy trail
    if (sp > 1.5 && Math.random() < dt * 14) burst(g.x - Math.sin(g.face) * 0.4 * sc, fy + 0.25 * sc, g.z - Math.cos(g.face) * 0.4 * sc, ['#dfe9ff', '#b8ccff'], 1, 0.4, 0.07 * sc, { up: 0.3, grav: -0.1, life: 0.7 });
    // charge ring
    const R = booRadius(s);
    chargeRing.visible = chargeFill.visible = g.holding;
    if (g.holding) {
      chargeRing.position.set(g.x, 0.07, g.z);
      chargeRing.scale.setScalar(R);
      chargeFill.position.set(g.x, 0.065, g.z);
      chargeFill.scale.setScalar(R);
      chargeRing.material.opacity = 0.6 + 0.3 * Math.sin(t * 16);
    }
    for (const sh of shocks) {
      if (sh.t > 0.5) {
        sh.m.visible = false;
        continue;
      }
      sh.t += dt;
      if (sh.t < 0) continue;
      const e = Math.min(1, sh.t / 0.35);
      sh.m.visible = true;
      sh.m.position.set(sh.x, 0.08, sh.z);
      sh.m.scale.setScalar(sh.R * (0.25 + 0.75 * (1 - Math.pow(1 - e, 3))));
      sh.m.material.opacity = (1 - sh.t / 0.5) * 0.95;
    }
    // haunt: the spot you could possess, and the one you are in
    // the exact spot the 附身 button acts on (set by the UI each frame)
    const hs = s.phase === 'night' && s.hauntFocus && !(s.haunt && s.haunt.spot === s.hauntFocus) ? s.hauntFocus : null;
    hereRing.visible = !!hs;
    if (hs) {
      const ready = !s.haunt && g.hauntCool <= 0;
      hereRing.position.set(hs.x, 0.08, hs.z);
      hereRing.scale.setScalar(ready ? 1.1 + Math.sin(t * 6) * 0.15 : 0.9);
      hereRing.material.color.set(ready ? '#d8a8ff' : '#8a84a8');
      hereRing.material.opacity = ready ? 0.95 : 0.5;
      if (ready && Math.random() < dt * 6) burst(hs.x, hs.kind === 'lamp' ? 3.4 : 1.1, hs.z, ['#e8d4ff', '#c08aff'], 1, 0.5, 0.07, { up: 0.8, grav: -0.2, life: 0.8 });
    }
    hauntRing.visible = !!s.haunt;
    for (const fx of hauntFx.values()) {
      const on = s.haunt && s.haunt.spot.x === fx.x && s.haunt.spot.z === fx.z;
      const fl = on ? (Math.sin(t * 37) * Math.sin(t * 13) > 0 ? 1 : 0.15) : 1;
      if (fx.kind === 'lamp') {
        const green = Math.abs(fx.z) < 5 && s.streets[fx.z < 0 ? 'n' : 's'];
        const gfl = green && Math.sin(t * 11 + fx.x) * Math.sin(t * 3.7 + fx.x) > 0.75 ? 0.4 : 1;
        fx.bulb.material.color.set(on ? (fl > 0.5 ? '#d8b0ff' : '#3a2a5a') : green ? '#b8ffd8' : '#fff0b8');
        fx.pool.material.color.set(on ? '#a070ff' : green ? '#4affa0' : '#ffbe6a');
        fx.pool.material.opacity = (on ? 0.75 : 0.62) * fl * gfl;
        fx.halo.material.color.set(green ? '#8affc0' : '#ffcf80');
        fx.halo.material.opacity = 0.55 * fl * gfl;
      } else if (fx.kind === 'bin') {
        fx.mesh.rotation.z = on ? Math.sin(t * 30) * 0.12 : 0;
        fx.mesh.position.y = on ? Math.abs(Math.sin(t * 15)) * 0.12 : 0;
      } else if (fx.kind === 'tv') {
        fx.screen.material.color.set(on ? (fl > 0.5 ? '#c8ff9a' : '#ffffff') : '#7fd6ff');
        fx.mesh.rotation.z = on ? Math.sin(t * 24) * 0.05 : 0;
      }
      if (on) {
        hauntRing.position.set(fx.x, 0.08, fx.z);
        hauntRing.scale.setScalar(3.2);
        hauntRing.material.opacity = 0.35 + 0.25 * Math.sin(t * 8);
        if (Math.random() < dt * 10) burst(fx.x + (Math.random() - 0.5), fx.kind === 'lamp' ? 3.4 : 1.1, fx.z + (Math.random() - 0.5), ['#c08aff', '#e8d4ff'], 1, 0.6, 0.09, { up: 0.6, grav: -0.2, life: 1 });
      }
    }
    // ── townsfolk
    s.people.forEach((p, i) => {
      const f = folk[i];
      if (!f) return;
      const D = f.D;
      f.g.position.set(p.x, 0, p.z);
      f.g.rotation.y = p.face;
      const moving = (p.spd || 0) > 0.15;
      const run = p.state === 'panic';
      f.ph += dt * (p.spd || 0) * (D.h > 1.2 ? 4.2 : 5.5);
      const sw = moving ? Math.sin(f.ph) : 0;
      const sit = p.state === 'idle' && p.home && p.home.sit;
      const faint = p.state === 'faint';
      const jump = Math.sin(Math.min(1, p.jump || 0) * Math.PI) * 0.35;
      f.inner.position.y = (sit ? 0.47 - D.legL : 0) + Math.abs(sw) * 0.05 + jump + (faint ? 0.12 : 0);
      f.inner.position.z = faint ? -D.h * 0.2 : 0;
      f.inner.rotation.x += ((faint ? -Math.PI / 2 : run ? 0.25 : 0) - f.inner.rotation.x) * (1 - Math.exp(-dt * 10));
      f.inner.rotation.z = p.type === 'cat' && run ? Math.sin(t * 30) * 0.1 : 0;
      // jump with a stretch, land with a squash
      const jk = p.jump || 0;
      const ss = jk > 0 ? Math.sin(jk * Math.PI * 2) * jk * 0.35 : 0;
      f.inner.scale.set(1 - ss * 0.5, 1 + ss, 1 - ss * 0.5);
      if (p.type === 'cat') {
        f.inner.scale.multiplyScalar(run || p.sayT > 0 ? 1.25 : 1);
        f.inner.position.y += moving ? Math.abs(Math.sin(f.ph * 1.5)) * 0.04 : 0;
      }
      if (p.type === 'rider') f.inner.rotation.z = run ? Math.sin(t * 14) * 0.12 : 0;
      f.legs.forEach((L, j) => {
        L.rotation.x = sit ? -1.45 : faint ? 0.1 : sw * (run ? 0.9 : 0.55) * (j ? -1 : 1);
      });
      // the gaze fan: fades in when the ghost is near; turns hot when you stand in it
      if (f.gaze) {
        const d = Math.hypot(p.x - s.g.x, p.z - s.g.z);
        const near = s.phase === 'night' && !s.g.disguise && p.state !== 'panic' && p.state !== 'faint' && p.imm <= 0 ? 1 - smooth(5.5, 7.5, d) : 0;
        const seated = p.state === 'idle' && p.home && p.home.sit;
        f.gaze.geometry = seated ? gazeGeo.sit : gazeGeo.stand;
        f.gaze.material.uniforms.uHalf.value = seated ? GRANNY_HALF_SIT : GRANNY_HALF;
        const U = f.gaze.material.uniforms;
        U.uOp.value += (near - U.uOp.value) * (1 - Math.exp(-dt * 6));
        U.uHot.value += ((near > 0.5 && grannySees(p, s.g.x, s.g.z) ? 1 : 0) - U.uHot.value) * (1 - Math.exp(-dt * 8));
        f.gaze.visible = U.uOp.value > 0.02;
        f.gaze.position.set(p.x, 0.07, p.z);
        f.gaze.rotation.y = p.face;
        f.gaze.scale.setScalar(3.6);
      }
      f.arms.forEach((A, j) => {
        const side = j ? -1 : 1;
        if (p.wag > 0 && j === 0) {
          // "tsk tsk" — she wags a finger at you
          A.rotation.x = -2.0;
          A.rotation.z = side * (0.25 + Math.sin(t * 22) * 0.45);
          return;
        }
        if (p.wag > 0 && j === 1) {
          A.rotation.x = -1.2 + Math.sin(t * 11) * 0.3;
          A.rotation.z = side * 0.3;
          return;
        }
        if (run || faint) {
          A.rotation.x = run ? -2.7 + Math.sin(t * 18 + j) * 0.3 : -2.9;
          A.rotation.z = side * (0.35 + Math.sin(t * 16 + j * 2) * 0.15);
        } else {
          A.rotation.x = sit ? -0.5 : -sw * 0.5 * (j ? -1 : 1);
          A.rotation.z = side * 0.08;
        }
      });
      // sweat drops while shaken
      if ((p.state === 'shaken' || run) && Math.random() < dt * 3) burst(p.x, D.h * 1.05, p.z, '#9fe2ff', 1, 0.8, 0.05, { up: 1, life: 0.5 });
      if (f.dog) {
        const d = p.dog;
        f.dog.position.set(d.x, 0, d.z);
        f.dog.rotation.y = d.face;
        f.dogInner.position.y = d.bark > 0 ? Math.abs(Math.sin(t * 16)) * 0.12 : Math.abs(Math.sin(t * 12)) * 0.03 * Math.min(1, (d.spd || 0) / 2);
        const pos = f.leash.geometry.attributes.position;
        const hx = p.x + Math.sin(p.face) * 0.15 + Math.cos(p.face) * 0.3,
          hz = p.z + Math.cos(p.face) * 0.15 - Math.sin(p.face) * 0.3;
        pos.setXYZ(0, hx, D.h * 0.48, hz);
        pos.setXYZ(1, (hx + d.x) / 2, 0.35, (hz + d.z) / 2);
        pos.setXYZ(2, d.x + Math.sin(d.face) * 0.17, 0.33, d.z + Math.cos(d.face) * 0.17);
        pos.needsUpdate = true;
        f.leash.visible = p.state !== 'panic' && d.bark <= 0;
      }
    });
    // ── haunted houses
    houseObjs.forEach((o, i) => {
      if (!!s.haunted[i] !== o.haunted) setHaunted(o, !!s.haunted[i]);
      o.pop = Math.max(0, o.pop - dt * 1.5);
      o.grp.scale.set(1 + Math.sin(o.pop * 12) * o.pop * 0.04, 1 + Math.sin(o.pop * 9) * o.pop * 0.05, 1);
      if (o.haunted) {
        o.wisps.forEach((w, k) => {
          w.position.y = o.top + 0.2 + Math.sin(t * 2 + k * 2 + i) * 0.25;
          w.material.opacity = 0.6 + 0.35 * Math.sin(t * 3 + k);
        });
        o.gmat.color.setScalar(0.85 + 0.15 * Math.sin(t * 4 + i));
      } else {
        // getting spooked: the lights start to flicker
        const f = houseFrac(s, i);
        o.gmat.color.setScalar(f > 0.55 && Math.sin(t * 23 + i * 7) * Math.sin(t * 7 + i) > 0.6 ? 0.45 : 1);
      }
    });
    // the bank house glows, more when your belly is full
    homePop = Math.max(0, homePop - dt * 1.2);
    home.scale.set(1 + Math.sin(homePop * 14) * homePop * 0.05, 1 + homePop * 0.08, 1);
    homeGlow.material.opacity = 0.35 + bf * 0.4 + homePop * 0.5 + Math.sin(t * 3) * 0.08;
    homeGlow.scale.set(5 + homePop * 4, 1, 5 + homePop * 4);
    homeWisps.forEach((w, k) => {
      const a = t * 0.9 + k * 1.57;
      w.position.set(Math.cos(a) * 2.2, HOME.h + 2 + Math.sin(t * 2 + k) * 0.4, Math.sin(a) * 2);
    });
    // 鬼街
    for (const k of ['n', 's']) {
      const on = !!s.streets[k];
      for (const f of streetFx[k].fog) {
        f.visible = on;
        f.position.x += Math.sin(t * 0.2 + f.position.z) * dt * 0.3;
      }
      for (const B of streetFx[k].bats) {
        B.b.visible = on;
        if (!on) continue;
        const a = t * 1.1 + B.ph;
        B.b.position.set(B.cx + Math.cos(a) * B.r, B.y + Math.sin(t * 3 + B.ph) * 0.4, B.cz + Math.sin(a) * B.r * 0.6);
        B.b.rotation.y = -a;
      }
    }
    // spilled wisps
    wispMesh.count = Math.min(WN, s.wisps.length);
    for (let i = 0; i < WN; i++) {
      const w = s.wisps[i];
      wispHalo[i].visible = !!w;
      if (!w) continue;
      const y = w.y + 0.35 + Math.sin(t * 4 + w.ph) * 0.1;
      const blink = w.t < 2 ? (Math.sin(t * 20) > 0 ? 1 : 0.3) : 1;
      dmy.position.set(w.x, y, w.z);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.setScalar(0.13 * blink);
      dmy.updateMatrix();
      wispMesh.setMatrixAt(i, dmy.matrix);
      wispHalo[i].position.set(w.x, y, w.z);
      wispHalo[i].scale.setScalar(0.9 * blink);
    }
    wispMesh.instanceMatrix.needsUpdate = true;
    // the rolling ring of a 超级BOO
    megaRing.visible = megaFill.visible = !!s.mega;
    if (s.mega) {
      const M = s.mega;
      megaRing.position.set(M.x, 0.1, M.z);
      megaRing.scale.setScalar(Math.max(0.5, M.r));
      megaRing.material.opacity = 0.95 * (1 - M.r / M.R) + 0.25;
      megaFill.position.set(M.x, 0.09, M.z);
      megaFill.scale.setScalar(Math.max(0.5, M.r));
      if (Math.random() < dt * 40) {
        const a = Math.random() * TAU;
        burst(M.x + Math.cos(a) * M.r, 0.3, M.z + Math.sin(a) * M.r, ['#ffe68a', '#e8d4ff', '#ffffff'], 2, 2, 0.08, { up: 1, grav: 0.4, life: 0.6 });
      }
    }
    // 百鬼夜行: a parade of little ghosts and fireworks of wisps
    trail.unshift({ x: g.x, z: g.z, f: g.face });
    if (trail.length > 120) trail.length = 120;
    minis.forEach((m, i) => {
      m.visible = !!s.finale && s.phase === 'night';
      if (!m.visible) return;
      const p = trail[Math.min(trail.length - 1, 10 + i * 12)];
      const side = i % 2 ? 1 : -1;
      m.position.set(p.x + Math.cos(p.f) * side * 0.6, 0.3 + Math.sin(t * 3 + i) * 0.12, p.z - Math.sin(p.f) * side * 0.6);
      m.rotation.y = p.f + Math.sin(t * 2 + i) * 0.3;
    });
    if (s.finale && s.phase === 'night' && (fireT -= dt) <= 0) {
      fireT = 0.6 + Math.random() * 0.6;
      const pal = [['#b48cff', '#ffffff'], ['#9ff0ff', '#e8fff8'], ['#ffe68a', '#fff6cc'], ['#ff9ec0', '#ffffff']][Math.floor(Math.random() * 4)];
      burst(g.x + (Math.random() - 0.5) * 20, 9 + Math.random() * 5, g.z - 6 + (Math.random() - 0.5) * 10, pal, 46, 5, 0.16, { up: 0.3, grav: 0.12, life: 1.6 });
    }
    // ── hunters
    const bl = beamLen(s);
    s.hunters.forEach((h, i) => {
      const H = hunters[i];
      if (!H) return;
      H.g.position.set(h.x, 0, h.z);
      H.g.rotation.y = h.face;
      const moving = (h.spd || 0) > 0.1;
      H.ph = (H.ph || 0) + dt * (h.spd || 0) * 4;
      const sw = moving ? Math.sin(H.ph) : 0;
      H.legs.forEach((L, j) => (L.rotation.x = sw * 0.6 * (j ? -1 : 1)));
      const flee = h.state === 'flee';
      if (H.van) {
        H.lamp.rotation.y = h.aim - h.face;
        H.inner.position.y = Math.abs(Math.sin(t * 9)) * 0.03;
      } else {
      H.arms[0].rotation.x = flee ? -2.8 : -1.35 + Math.sin(t * 2) * 0.05;
      H.arms[0].rotation.y = flee ? 0 : angDiffLocal(h.aim, h.face);
      H.arms[1].rotation.x = flee ? -2.8 : -sw * 0.5;
      H.inner.rotation.x = h.state === 'tired' ? 0.45 : flee ? 0.25 : 0;
      H.inner.position.y = h.state === 'tired' ? -0.08 + Math.sin(t * 6) * 0.03 : 0;
      }
      // the beam stops at the first house
      const hl = beamLen(s, h);
      let len = hl;
      for (let d = 0.5; d < hl; d += 0.5)
        if (inHouse(h.x + Math.sin(h.aim) * d, h.z + Math.cos(h.aim) * d)) {
          len = d;
          break;
        }
      H.len += (len - H.len) * (1 - Math.exp(-dt * 12));
      const on = h.beamOn;
      H.beam.visible = H.cone.visible = on > 0.05;
      H.beam.position.set(h.x, 0.06, h.z);
      H.beam.rotation.y = h.aim;
      H.beam.scale.set(H.len, 1, H.len);
      const seen = h.seen;
      H.beam.material.uniforms.uColor.value.set(seen ? '#ff9a7a' : h.state === 'tired' ? '#a8a080' : '#fff2c0');
      H.beam.material.uniforms.uOp.value = on * (seen ? 0.95 : 0.7);
      // the light cone from the torch down to the ground
      const hx = h.x + Math.sin(h.face) * (H.van ? -0.2 : 0.35),
        hz = h.z + Math.cos(h.face) * (H.van ? -0.2 : 0.35);
      H.cone.position.set(hx, H.van ? 2.3 : 1.1, hz);
      const tx = h.x + Math.sin(h.aim) * H.len * 0.75,
        tz = h.z + Math.cos(h.aim) * H.len * 0.75;
      H.cone.lookAt(tx, 0, tz);
      const cl = Math.hypot(tx - hx, tz - hz, H.van ? 2.3 : 1.1);
      H.cone.scale.set(Math.tan(BEAM_HALF) * cl * 0.8, Math.tan(BEAM_HALF) * cl * 0.5, cl);
      H.cone.material.uniforms.uOp.value = on;
      H.cone.material.uniforms.uColor.value.set(seen ? '#ff9a7a' : '#fff2c0');
    });
    // zap sparks while caught in a beam
    if (g.inBeam && (zapT -= dt) <= 0) {
      zapT = 0.08;
      burst(g.x, fy + 0.7 * sc, g.z, ['#fff2c0', '#ffffff', '#ffb08a'], 2, 1.6, 0.06 * sc, { up: 0.8, grav: 0.4, life: 0.4 });
    }
    postMat.uniforms.uDanger.value += ((g.inBeam ? 1 : 0) - postMat.uniforms.uDanger.value) * (1 - Math.exp(-dt * 8));
    // parcels
    parcelMesh.count = Math.min(PARN, s.parcels.length);
    for (let i = 0; i < parcelMesh.count; i++) {
      const pc = s.parcels[i];
      dmy.position.set(pc.x, pc.y, pc.z);
      dmy.rotation.set(pc.y > 0 ? t * 6 : 0, pc.r, 0);
      dmy.scale.setScalar(1);
      dmy.updateMatrix();
      parcelMesh.setMatrixAt(i, dmy.matrix);
      parcelMesh.setColorAt(i, cc.set(['#d8a868', '#c89858', '#e8b878'][pc.c]));
    }
    parcelMesh.instanceMatrix.needsUpdate = true;
    if (parcelMesh.instanceColor) parcelMesh.instanceColor.needsUpdate = true;
    // fountain spray
    if (Math.random() < dt * 12) burst(FOUNTAIN.x + (Math.random() - 0.5) * 0.2, 2.6, FOUNTAIN.z + (Math.random() - 0.5) * 0.2, ['#cfe8ff', '#9fd0ff'], 1, 1.2, 0.07, { up: 1.2, grav: 0.5, life: 0.9 });
    if (Math.random() < dt * 3) burst(CART.x + 0.1, 3.0, CART.z + 0.3, ['#ffffff', '#e8e8f0'], 1, 0.2, 0.12, { up: 0.6, grav: -0.15, life: 1.6 });
    // particles
    for (let i = 0; i < PN; i++) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 9.8 * p.grav * dt * 0.5;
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

    // ── camera: behind and above the ghost
    let wantD = 8.4 + k * 3.2 + (g.holding ? 1.2 * puffK : 0);
    camD += (wantD - camD) * (1 - Math.exp(-dt * 3));
    userYawT -= dt;
    if (yawGoal !== null) {
      const d = Math.atan2(Math.sin(yawGoal - yaw), Math.cos(yawGoal - yaw));
      yaw += d * (1 - Math.exp(-dt * 2.5));
      if (Math.abs(d) < 0.01) yawGoal = null;
    }
    if (userYawT <= 0 && yawGoal === null && sp > 1 && s.phase === 'night') {
      const wy = Math.atan2(-g.vx, -g.vz) + 0.42;
      const d = Math.atan2(Math.sin(wy - yaw), Math.cos(wy - yaw));
      if (Math.abs(d) < 2.6) yaw += d * (1 - Math.exp(-dt * 0.8)) * Math.min(1, sp / 4);
    }
    const pt = pitch;
    // look a little past the ghost so it sits in the lower-middle of the screen
    lookK += ((s.lookAhead ? 1 : 0) - lookK) * (1 - Math.exp(-dt * 2));
    camTarget.set(g.x - Math.sin(yaw) * 2.2 * lookK, fy + 0.7 * k * (0.6 + 0.4 * lookK), g.z - Math.cos(yaw) * 2.2 * lookK);
    let cx = camTarget.x + Math.sin(yaw) * Math.cos(pt) * camD,
      cy = camTarget.y + Math.sin(pt) * camD,
      cz = camTarget.z + Math.cos(yaw) * Math.cos(pt) * camD;
    // houses between the camera and the ghost turn see-through
    for (const o of houseObjs) {
      const H = o.H;
      let hide = false;
      for (let i = 0; i <= 12 && !hide; i++) {
        const f = i / 12;
        const x = cx + (camTarget.x - cx) * f,
          y = cy + (camTarget.y - cy) * f,
          z = cz + (camTarget.z - cz) * f;
        if (y < o.top && Math.abs(x - H.x) < H.w / 2 + 0.8 && Math.abs(z - H.z) < H.d / 2 + 0.9) hide = true;
      }
      o.fade += ((hide ? 0.28 : 1) - o.fade) * (1 - Math.exp(-dt * 8));
      const tr = o.fade < 0.99;
      if (o.mat.transparent !== tr) {
        o.mat.transparent = tr;
        o.mat.depthWrite = !tr;
        o.mat.needsUpdate = true;
      }
      o.mat.opacity = o.fade;
      o.line.visible = o.fade > 0.9;
    }
    shake = Math.max(0, shake - dt * 2.5);
    const sh = shake * shake * 0.35;
    camera.position.set(cx + (Math.random() - 0.5) * sh, cy + (Math.random() - 0.5) * sh, cz + (Math.random() - 0.5) * sh);
    camera.lookAt(camTarget);
    sky.position.copy(camera.position);
    // shadows follow the ghost
    const half = 20;
    const sc2 = moonL.shadow.camera;
    sc2.left = sc2.bottom = -half;
    sc2.right = sc2.top = half;
    sc2.near = 0.5;
    sc2.far = 120;
    sc2.updateProjectionMatrix();
    moonL.shadow.normalBias = (half * 2 * 1.2) / 2048;
    const md2 = v3.copy(md).setY(Math.max(0.45, md.y)).normalize();
    moonL.target.position.copy(camTarget);
    moonL.position.copy(camTarget).addScaledVector(md2, 60);
    rim.target.position.copy(camTarget);
    rim.position.copy(camTarget).add(v3.set(-8, 5, 8));
  }
  const angDiffLocal = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  // react to rule events with motion and particles
  function event(e, s) {
    const k = ghostSize(s);
    switch (e.type) {
      case 'mega':
        shake = 1.4;
        burst(e.x, 1.2, e.z, ['#ffe68a', '#ffffff', '#e8d4ff', '#9ff0ff'], 44, 7, 0.08, { up: 0.6, grav: 0.2, life: 1.0 });
        break;
      case 'bank': {
        homePop = 1;
        const o = houseObjs[e.house];
        if (o) o.pop = 1;
        // the wisps pour from the ghost into the door
        const g = s.g;
        for (let i = 0; i < 26; i++) {
          const f = i / 26;
          burst(g.x + (e.x - g.x) * f, 0.9 + Math.sin(f * Math.PI) * 1.6, g.z + (e.z - g.z) * f, ['#9ff0ff', '#e8fff8', '#b48cff'], 1, 0.6, 0.13, { up: 0.6, grav: -0.1, life: 0.6 + f * 0.6 });
        }
        burst(e.x, 1.5, e.z, ['#c08aff', '#9ff0ff', '#ffffff'], 40, 4, 0.13, { up: 1.2, grav: 0.3, life: 1 });
        break;
      }
      case 'spill':
        burst(e.x, 1, e.z, ['#9ff0ff', '#ffffff'], 14, 3, 0.09, { up: 1, life: 0.6 });
        break;
      case 'wisp':
        burst(e.x, 0.6, e.z, ['#9ff0ff', '#ffffff'], 8, 1.6, 0.07, { up: 1.5, grav: -0.2, life: 0.5 });
        break;
      case 'disguise':
      case 'undisguise':
      case 'ambushPop':
        for (let i = 0; i < 26; i++) burst(e.x + (Math.random() - 0.5) * 1.2, 0.3 + Math.random() * 1.6, e.z + (Math.random() - 0.5) * 1.2, ['#a87ae0', '#d8c0ff', '#6a4ab0'], 1, 1.2, 0.22, { up: 0.6, grav: -0.15, life: 0.8 });
        if (e.type === 'ambushPop') shake = 0.7;
        break;
      case 'houseHaunted': {
        const o = houseObjs[e.i];
        if (o) {
          o.pop = 1;
          burst(o.H.x, o.top, o.H.z, ['#b48cff', '#9ff0ff', '#ffffff', '#ffe68a'], 60, 5, 0.15, { up: 1, grav: 0.2, life: 1.4 });
        }
        shake = 0.6;
        break;
      }
      case 'boo': {
        const sh = shocks[shockI++ % shocks.length];
        Object.assign(sh, { t: 0, R: e.R, x: e.x, z: e.z });
        const sh2 = shocks[shockI++ % shocks.length];
        Object.assign(sh2, { t: -0.1, R: e.R * 0.7, x: e.x, z: e.z });
        booPop = 1;
        shake = Math.max(shake, 0.5 + e.charge * 0.5);
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU;
          burst(e.x + Math.cos(a) * 0.6, 0.15, e.z + Math.sin(a) * 0.6, ['#c8c0e0', '#e8e0ff'], 1, 0.1, 0.11, { up: 0.2, grav: -0.05, life: 0.7 });
          const p = parts[(pNext + PN - 1) % PN];
          p.vx = Math.cos(a) * e.R * 2.2;
          p.vz = Math.sin(a) * e.R * 2.2;
        }
        burst(e.x, 0.9 * k, e.z, ['#ffffff', '#e0d0ff', '#cfe4ff'], 14 + Math.round(e.charge * 16), 3 + e.charge * 3, 0.1 * k, { up: 0.5, grav: 0.2, life: 0.6 });
        break;
      }
      case 'scare': {
        const D = folk[e.id]?.D;
        const y = D ? D.h : 1.2;
        burst(e.x, y, e.z, e.behind ? ['#ffd34d', '#ffffff', '#ff9ec0'] : ['#ffffff', '#cfe4ff'], e.behind ? 16 : 10, 2.6, 0.08, { up: 1.2, grav: 0.6, life: 0.7 });
        if (e.n >= 3) shake = Math.max(shake, Math.min(1, 0.3 + e.n * 0.08));
        break;
      }
      case 'bump':
        burst(e.x, 1.0, e.z, ['#ffffff', '#ffe68a'], 6, 2, 0.07, { life: 0.4 });
        break;
      case 'granny':
        shake = 0.6;
        burst(s.g.x, 1, s.g.z, ['#ffffff', '#cfd8e8'], 16, 3, 0.1, { life: 0.6 });
        break;
      case 'level':
        burst(s.g.x, 1.0 * k, s.g.z, ['#e0d0ff', '#ffffff', '#ffd34d', '#9fd0ff'], 50, 4, 0.12, { life: 1.1, grav: 0.3 });
        shake = 0.5;
        break;
      case 'bark':
        burst(e.x, 0.6, e.z, ['#ffe68a', '#ffffff'], 8, 1.6, 0.07, { up: 1.4, life: 0.6 });
        break;
      case 'haunt':
        burst(e.spot.x, 1.5, e.spot.z, ['#c08aff', '#e8d4ff', '#ffffff'], 30, 3, 0.1, { life: 0.9, grav: -0.1 });
        break;
      case 'hunterScared':
        burst(e.x, 1.6, e.z, ['#ffd34d', '#ffffff'], 20, 3, 0.1, { life: 0.8 });
        shake = 0.5;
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
    rebuild(s) {
      buildFolk(s);
      buildHunters(s);
    },
    get yaw() {
      return yaw;
    },
    setYaw(v) {
      yawGoal = v;
    },
    orbit(dx, dy) {
      yaw -= dx * 0.008;
      pitch = clamp(pitch + dy * 0.005, 0.3, 1.2);
      userYawT = 2.5;
    },
    project(x, y, z) {
      v3.set(x, y, z).project(camera);
      return { x: (v3.x * 0.5 + 0.5) * width, y: (-v3.y * 0.5 + 0.5) * height2, behind: v3.z > 1 };
    },
    personH: (i) => folk[i]?.D.h || 1.4,
    setQuality(q) {
      quality = q;
      resize();
    },
  };
}
