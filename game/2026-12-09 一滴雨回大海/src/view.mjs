// 一滴雨回大海 v0.2 — the bay in 3D. Loopit look: NeutralToneMapping 1.09, procedural sky IBL,
// warm key + sky fill + cool rim, soft contact shadows, toy materials with ink outlines.
// One sea plane at the global sea level; cracked mud where the sea used to be.
import * as T from 'three';
import { TAU, clamp, smooth, lerp, rng, MAP, BAY, bayR, polar, height, surf, SPOTS, spotWater, HOUSES, TREES, STALLS, MARKET, PARK, WINDMILL, LIGHTHOUSE, PIER, WRECK, BOATS, LOWST, TREASURE, KINDS } from './world.mjs';
import { capOf, radiusOf, magnetOf } from './rules.mjs';
import { merge, toyMaterial, outlineMaterial, geo, DROP, pgeo, P, houseParts, TINT, critterGeo, bird } from './models.mjs';

const SUN_DIR = new T.Vector3(-0.7, 0.6, 0.08).normalize();
const SOFT_TAG = '/* RD_SOFT */';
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

export function jellyMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0, envMapIntensity: 1.4 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{ vec3 Vd = normalize(vViewPosition); vec3 Nn = normalize(vNormal); float fr = pow(1.0 - abs(dot(Nn, Vd)), 2.2);
         vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
         float ny = dot(Nn, upV);
         // thick deep core, a bright caustic pooling at the bottom, a cool rim
         outgoingLight *= mix(0.82, 1.0, fr);
         outgoingLight += vec3(0.18, 0.5, 0.75) * smoothstep(0.1, -0.85, ny) * (1.0 - fr * 0.5) * 0.55;
         outgoingLight += vec3(0.04, 0.12, 0.2) * smoothstep(-0.2, 0.8, ny);
         outgoingLight = mix(outgoingLight, vec3(0.88, 0.98, 1.0), fr * 0.62); }
       #include <opaque_fragment>`,
    );
  };
  return m;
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

function skyEnvScene() {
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
          vec3 top = vec3(0.14,0.58,0.95), hor = vec3(0.75,0.93,1.0), gnd = vec3(0.62,0.82,0.5);
          vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.65)) : mix(hor, gnd, pow(-d.y, 0.55));
          float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.96,0.81) * (pow(s, 34.0) * 1.55 + pow(s, 5.0) * 0.16);
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    ),
  );
  return env;
}

// glass ball shell: see-through in the middle, bright at the rim
function glassMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, color: '#e8f8ff', roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.8 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{ vec3 Vd = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normalize(vNormal), Vd)), 2.0);
         float edge = smoothstep(0.86, 0.96, fr);
         diffuseColor.a = mix(mix(0.08, 0.8, fr), 1.0, edge);
         outgoingLight = mix(outgoingLight, vec3(0.86, 0.97, 1.0), fr * 0.7);
         outgoingLight = mix(outgoingLight, vec3(0.12, 0.2, 0.3), edge); }
       #include <opaque_fragment>`,
    );
  };
  return m;
}
// the water inside the ball, cut flat at the current level (tilted by sloshing)
function innerWaterMaterial(u) {
  const m = new T.MeshStandardMaterial({ color: '#2f9bff', roughness: 0.15, transparent: true, opacity: 0.62, side: T.DoubleSide, envMapIntensity: 1.2 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLevel = u.level;
    sh.uniforms.uTilt = u.tilt;
    sh.vertexShader = 'varying vec3 vLoc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
    sh.fragmentShader =
      'varying vec3 vLoc; uniform float uLevel; uniform vec2 uTilt;\n' +
      sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vLoc.y - 1.0 > uLevel + dot(vLoc.xz, uTilt)) discard;').replace(
        '#include <opaque_fragment>',
        `if (!gl_FrontFacing) outgoingLight = vec3(0.45, 0.8, 1.0) * 0.9;
         outgoingLight += vec3(0.1, 0.25, 0.4) * smoothstep(-0.9, 0.3, vLoc.y - 1.0);
         #include <opaque_fragment>`,
      );
  };
  return m;
}

// album portraits of the creatures
export function makeThumbs(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.12;
  const scene = thumbScene();
  const shared = { uTime: { value: 0.3 } };
  const mat = toyMaterial(shared);
  const cam = new T.PerspectiveCamera(26, 1, 0.01, 100);
  const out = {};
  const shot = (g, key, yaw = 0.7, dir = [0.55, 0.45, 0.8]) => {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    g.computeBoundingSphere();
    const rad = g.boundingSphere.radius;
    const m = new T.Mesh(g, mat),
      o = new T.Mesh(g, outlineMaterial(shared, 0.035 * rad));
    m.position.copy(c).multiplyScalar(-1);
    o.position.copy(m.position);
    const pivot = new T.Group();
    pivot.add(m, o);
    pivot.rotation.y = yaw;
    scene.add(pivot);
    const d = (rad / Math.sin(T.MathUtils.degToRad(13))) * 0.86;
    cam.position.set(...dir).normalize().multiplyScalar(d);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    out[key] = canvas.toDataURL('image/png');
    scene.remove(pivot);
  };
  for (const k of KINDS) shot(critterGeo(k.id), 'kind:' + k.id, 0.9);
  r.dispose();
  r.forceContextLoss?.();
  return out;
}

const HBOX = { x0: MAP.x0, z0: MAP.z0, w: MAP.x1 - MAP.x0, d: MAP.z1 - MAP.z0 };
const WATER_V = `uniform float uTime; varying vec3 vW; varying float vD;
  void main(){ vec4 w = modelMatrix * vec4(position,1.0);
    w.y += 0.05 * (sin(w.x * 0.5 + uTime * 1.3) * 0.5 + sin(w.z * 0.7 - uTime * 1.7) * 0.5);
    vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const WATER_F = `uniform float uTime; uniform float uSea; uniform sampler2D uH; uniform vec4 uBox; uniform vec3 uFog; uniform float uNear; uniform float uFar;
  varying vec3 vW; varying float vD;
  void main(){
    vec2 uv = (vW.xz - uBox.xy) / uBox.zw;
    float h = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? -9.0 : texture2D(uH, uv).r;
    float depth = uSea - h;
    if (depth < -0.02) discard;
    vec3 shallow = vec3(0.42, 0.9, 0.86), deep = vec3(0.05, 0.42, 0.8);
    vec3 col = mix(shallow, deep, smoothstep(0.05, 3.5, depth));
    float edge = 1.0 - smoothstep(0.0, 0.06 + 0.03 * sin(vW.x * 1.7 + uTime * 1.2), depth);
    float band = smoothstep(0.82, 1.0, sin(depth * 9.0 - uTime * 2.0)) * (1.0 - smoothstep(0.05, 0.6, depth));
    float sp = smoothstep(0.975, 1.0, sin(vW.x * 1.9 + uTime * 0.8) * sin(vW.z * 1.7 - uTime * 0.6));
    col = mix(col, vec3(0.98, 1.0, 1.0), clamp(edge * 0.95 + band * 0.6 + sp * 0.55, 0.0, 1.0));
    float a = mix(0.45, 0.93, smoothstep(0.0, 0.8, depth));
    a = max(a, edge * 0.95);
    col = mix(col, uFog, smoothstep(uNear, uFar, vD));
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createView(canvas, s0) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene();
  const HORIZON = new T.Color('#bfe6ff');
  scene.fog = new T.Fog(HORIZON, 90, 330);
  const camera = new T.PerspectiveCamera(55, 1, 0.1, 1200);
  const shared = { uTime: { value: 0 } };
  const sky = new T.Mesh(
    new T.SphereGeometry(900, 24, 12),
    new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { uTop: { value: new T.Color('#2b8ff0') }, uHorizon: { value: HORIZON } }, side: T.BackSide, depthWrite: false, fog: false }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  {
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(skyEnvScene(), 0.04).texture;
    scene.environmentIntensity = 0.34;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#ffdca6', 3.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.intensity = 0.92;
  const rim = new T.DirectionalLight('#bfe6ff', 1.1);
  const hemi = new T.HemisphereLight('#9fd6ff', '#7a8f5a', 0.52);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const jelly = jellyMaterial();
  const ink = outlineMaterial(shared, 0.03);
  const inkS = outlineMaterial(shared, 0.016);
  const inkU = outlineMaterial(shared, 0.05);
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
  function scatter(g, list, { line = ink, cast = true, color, mat = toy } = {}) {
    const mesh = new T.InstancedMesh(g, mat, Math.max(1, list.length));
    mesh.count = list.length;
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y ?? height(o.x, o.z), o.z);
      dmy.rotation.set(o.rx || 0, o.r || 0, o.rz || 0);
      dmy.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(color ? color(o, i) : '#ffffff'));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    let o2 = null;
    if (line && g.attributes.outlineNormal) {
      o2 = new T.InstancedMesh(g, line, Math.max(1, list.length));
      o2.count = list.length;
      o2.instanceMatrix = mesh.instanceMatrix;
      scene.add(o2);
    }
    return { mesh, o2 };
  }
  // small ground detail in 30 m cells; only the cells near you are drawn
  const cells = [];
  function scatterCells(g, list, opts = {}) {
    const m = new Map();
    for (const o of list) {
      const k = Math.floor(o.x / 30) + ',' + Math.floor(o.z / 30);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(o);
    }
    for (const [k, l] of m) {
      const [cx, cz] = k.split(',').map(Number);
      const r = scatter(g, l, opts);
      cells.push({ x: cx * 30 + 15, z: cz * 30 + 15, objs: [r.mesh, r.o2].filter(Boolean) });
    }
  }
  const R = rng(99);

  // ── ground ─────────────────────────────────────────────
  const uSea = { value: s0.seaY };
  const uCl = { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) };
  {
    const X0 = MAP.x0 - 5,
      X1 = MAP.x1 + 5,
      Z0 = MAP.z0 - 5,
      Z1 = MAP.z1 + 5;
    const nx = 300,
      nz = 330;
    const g = new T.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const p = g.attributes.position,
      cols = [],
      kinds = [];
    const KIND = { grass: 0, road: 1, walk: 2, lane: 3, sand: 4, mud: 5, rock: 6 };
    const C = {
      grass: new T.Color('#92d46a'),
      road: new T.Color('#7b8593'),
      walk: new T.Color('#f0cfa8'),
      lane: new T.Color('#cdb99a'),
      sand: new T.Color('#f2d9a4'),
      mud: new T.Color('#b99c74'),
      rock: new T.Color('#a7a49c'),
    };
    const c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = height(x, z);
      p.setY(i, h);
      const k = surf(x, z);
      c.copy(C[k]);
      if (k === 'mud') c.lerp(new T.Color('#8f7a5e'), smooth(-1, -6, h) * 0.6);
      if (k === 'grass') {
        const hd = Math.hypot(x - WINDMILL.x, z - WINDMILL.z);
        if (hd < 14) c.lerp(new T.Color('#a6dc78'), 1 - smooth(6, 14, hd));
        c.offsetHSL(0.01 * Math.sin(x * 0.13 + z * 0.09), 0, 0.03 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2));
      }
      cols.push(c.r, c.g, c.b);
      kinds.push(KIND[k]);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(kinds, 1));
    g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSea = uSea;
      sh.uniforms.uCl = uCl;
      sh.vertexShader = 'attribute float kind; varying float vKind; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vKind = kind;');
      sh.fragmentShader =
        'varying vec3 vWp; varying float vKind; uniform float uSea; uniform vec4 uCl[8];\n' +
        'float hcHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
        'vec2 hcHash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }\n' +
        'float hcNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hcHash(i), hcHash(i + vec2(1.0, 0.0)), f.x), mix(hcHash(i + vec2(0.0, 1.0)), hcHash(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
        // distance to the nearest crack between voronoi cells
        'float hcCrack(vec2 p){ vec2 n = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = hcHash2(n + g); vec2 r = g + o - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return sqrt(d2) - sqrt(d1); }\n' +
        sh.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            vec2 q = vWp.xz;
            float fw = length(fwidth(q));
            float fine = 1.0 - smoothstep(0.05, 0.25, fw);
            float mid = 1.0 - smoothstep(0.2, 0.9, fw);
            float n1 = hcNoise(q * 9.0), n2 = hcNoise(q * 2.1 + 3.1), n3 = hcNoise(q * 0.3 - 5.7);
            float kd = floor(vKind + 0.5);
            float wetK = 0.0;
            if (kd < 0.5) {
              diffuseColor.rgb *= 1.0 + (n3 - 0.5) * 0.3 + (n2 - 0.5) * 0.16 * mid + (n1 - 0.5) * 0.14 * fine;
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.1, 0.72), smoothstep(0.6, 0.85, n3) * 0.5);
              diffuseColor.rgb *= 1.0 - step(0.8, hcNoise(q * 23.0)) * 0.15 * fine;
            } else if (kd < 1.5) {
              diffuseColor.rgb *= 1.0 + (hcNoise(q * 38.0) - 0.5) * 0.2 * fine + (n2 - 0.5) * 0.12 + (n3 - 0.5) * 0.1;
            } else if (kd < 3.5) {
              vec2 gq = q * (kd < 2.5 ? 1.25 : 2.2); gq.y += floor(gq.x) * 0.5;
              vec2 gg = fract(gq); float jj = min(min(gg.x, 1.0 - gg.x), min(gg.y, 1.0 - gg.y));
              diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.03, 0.08, jj)) * 0.26 * mid;
              diffuseColor.rgb *= 1.0 + (hcHash(floor(gq)) - 0.5) * 0.14 + (n1 - 0.5) * 0.08 * fine;
            } else if (kd < 4.5) {
              float rip = sin(q.y * 4.0 + n2 * 6.0 + sin(q.x * 0.9) * 1.5);
              diffuseColor.rgb *= 1.0 + rip * 0.04 * mid + (n1 - 0.5) * 0.12 * fine + (n3 - 0.5) * 0.12;
            } else if (kd < 5.5) {
              // dried sea bed: plates split by dark cracks, curled lighter edges
              float cr = hcCrack(q * 0.75);
              float cr2 = hcCrack(q * 2.3 + 7.0);
              diffuseColor.rgb *= 1.0 + (hcHash(floor(q * 0.75 + 0.5)) - 0.5) * 0.12 + (n2 - 0.5) * 0.12 + (n3 - 0.5) * 0.18;
              diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.02, 0.07, cr)) * 0.55 * mid;
              diffuseColor.rgb *= 1.0 + smoothstep(0.07, 0.14, cr) * (1.0 - smoothstep(0.14, 0.3, cr)) * 0.1 * mid;
              diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.02, 0.05, cr2)) * 0.25 * fine;
            } else {
              diffuseColor.rgb *= 1.0 + (n1 - 0.5) * 0.25 * fine + (n2 - 0.5) * 0.2;
            }
            // wet band along the current shore
            wetK = 1.0 - smoothstep(uSea, uSea + 0.9, vWp.y);
            diffuseColor.rgb *= mix(1.0, 0.68, wetK);
            // cloud shadows drifting over the town
            float shade = 0.0;
            for (int i = 0; i < 8; i++) { vec4 c = uCl[i]; if (c.w > 0.0) shade = max(shade, c.w * (1.0 - smoothstep(c.z * 0.7, c.z * 1.15, length(q - c.xy)))); }
            diffuseColor.rgb *= 1.0 - shade * 0.42;`,
          )
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, wetK);');
    };
    const ground = new T.Mesh(g, m);
    ground.receiveShadow = true;
    scene.add(ground);
  }
  // ── the sea: one plane at the global sea level ─────────
  const waterMat = (() => {
    const N = 512,
      M = Math.round((N * HBOX.d) / HBOX.w);
    const data = new Uint16Array(N * M);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) data[j * N + i] = T.DataUtils.toHalfFloat(height(HBOX.x0 + ((i + 0.5) / N) * HBOX.w, HBOX.z0 + ((j + 0.5) / M) * HBOX.d));
    const tex = new T.DataTexture(data, N, M, T.RedFormat, T.HalfFloatType);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return new T.ShaderMaterial({
      vertexShader: WATER_V,
      fragmentShader: WATER_F,
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: shared.uTime, uSea, uH: { value: tex }, uBox: { value: new T.Vector4(HBOX.x0, HBOX.z0, HBOX.w, HBOX.d) }, uFog: { value: HORIZON }, uNear: { value: 90 }, uFar: { value: 330 } },
    });
  })();
  const sea = new T.Mesh(new T.PlaneGeometry(1600, 1600, 160, 160).rotateX(-Math.PI / 2), waterMat);
  sea.renderOrder = 2;
  sea.frustumCulled = false;
  scene.add(sea);
  // creature puddles
  const puddleMat = new T.MeshStandardMaterial({ color: '#8cc8e8', roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.78, envMapIntensity: 2 });
  const puddles = SPOTS.map((p) => {
    const g = new T.CircleGeometry(p.r, 24).rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, puddleMat);
    m.position.set(p.x, spotWater(p) - 0.12, p.z);
    m.renderOrder = 1;
    scene.add(m);
    return m;
  });

  // ── things that fade out when they come between the camera and the ball ──
  const occluders = [];
  const fadeMat = () => {
    const m = toyMaterial(shared);
    m.transparent = true;
    return m;
  };
  const occlude = (mesh, spheres) => {
    const o = { mesh, spheres, a: 1, mats: [], lines: [] };
    mesh.traverse((c) => {
      if (!c.isMesh) return;
      if (c.material.side === T.BackSide) o.lines.push(c);
      else if (!o.mats.includes(c.material)) o.mats.push(c.material);
    });
    occluders.push(o);
    return o;
  };
  // ── town ───────────────────────────────────────────────
  for (const h of HOUSES) {
    const m = addMesh(merge(houseParts(h.w, h.d, h.h, h.c, h.roof, -1, h.v)), fadeMat(), inkS);
    m.position.set(h.x, height(h.x, h.z) - 0.4, h.z);
    m.rotation.y = h.rot - Math.PI / 2;
    const y0 = height(h.x, h.z);
    occlude(m, () => [{ x: h.x, y: y0 + h.h * 0.5, z: h.z, r: 4.6 }, { x: h.x, y: y0 + h.h + 1.5, z: h.z, r: 3.8 }]);
  }
  const trees = TREES.map((t) => {
    const m = addMesh(pgeo('tree', false), fadeMat());
    m.position.set(t.x, height(t.x, t.z) - 0.05, t.z);
    m.scale.setScalar(t.s);
    m.rotation.y = t.x;
    const y0 = m.position.y;
    occlude(m, () => [{ x: t.x, y: y0 + 3 * t.s, z: t.z, r: 2.4 * t.s }, { x: t.x, y: y0 + 1.2 * t.s, z: t.z, r: 0.8 * t.s }]);
    return m;
  });
  for (const st of STALLS) {
    const m = addMesh(pgeo('stall', st.c), fadeMat());
    m.position.set(st.x, height(st.x, st.z), st.z);
    m.rotation.y = st.rot;
    const y0 = m.position.y;
    occlude(m, () => [{ x: st.x, y: y0 + 1.6, z: st.z, r: 2 }]);
  }
  addMesh(pgeo('fountain')).position.set(MARKET.x, height(MARKET.x, MARKET.z), MARKET.z);
  const mill = addMesh(pgeo('windmill'));
  mill.position.set(WINDMILL.x, height(WINDMILL.x, WINDMILL.z) - 0.2, WINDMILL.z);
  mill.rotation.y = Math.atan2(BAY.x - WINDMILL.x, BAY.z - WINDMILL.z);
  const blades = addMesh(pgeo('blades'), toy, inkS, mill);
  blades.position.set(0, 5.6, 1.9);
  const lh = addMesh(pgeo('lighthouse'));
  lh.position.set(LIGHTHOUSE.x, LIGHTHOUSE.top - 0.3, LIGHTHOUSE.z);
  const lamp = new T.Mesh(pgeo('lamp2'), new T.MeshBasicMaterial({ color: '#fff3b0', toneMapped: false }));
  lamp.position.set(0, 8.9, 0);
  lamp.visible = false;
  lh.add(lamp);
  const beam = new T.Mesh(new T.ConeGeometry(4, 40, 20, 1, true).rotateZ(Math.PI / 2).translate(20, 0, 0), new T.MeshBasicMaterial({ color: '#fff6c0', transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
  beam.position.set(LIGHTHOUSE.x, LIGHTHOUSE.top + 8.6, LIGHTHOUSE.z);
  beam.visible = false;
  scene.add(beam);
  // pier: deck on posts from the beach out into the bay
  {
    const len = PIER.z1 - PIER.z0;
    const pierMat = fadeMat();
    const d = addMesh(pgeo('pierDeck', len), pierMat);
    d.position.set(PIER.x, PIER.y, (PIER.z0 + PIER.z1) / 2);
    const posts = [];
    for (let z = PIER.z0 + 1; z <= PIER.z1; z += 3) for (const sx of [-1, 1]) {
      const gy = height(PIER.x + sx * 1.3, z);
      posts.push({ x: PIER.x + sx * 1.3, z, y: (gy + PIER.y) / 2, sx: 1, sy: PIER.y - gy + 0.2, sz: 1 });
    }
    const pp = scatter(pgeo('post'), posts, { line: inkS, mat: pierMat });
    const grp = new T.Group();
    scene.add(grp);
    const o = occlude(d, () => {
      const out = [];
      for (let z = PIER.z0 + 1.5; z < PIER.z1; z += 3) out.push({ x: PIER.x, y: PIER.y, z, r: 2.1 });
      return out;
    });
    if (pp.o2) o.lines.push(pp.o2);
  }
  const boats = BOATS.map((b) => {
    const m = addMesh(pgeo('fishboat', b.c), fadeMat());
    m.userData = b;
    occlude(m, () => [{ x: m.position.x, y: m.position.y + 1.2, z: m.position.z + 1.5, r: 2.6 }, { x: m.position.x, y: m.position.y + 1.6, z: m.position.z - 1.5, r: 2.6 }]);
    return m;
  });
  addMesh(pgeo('wreck')).position.set(WRECK.x, height(WRECK.x, WRECK.z) - 0.3, WRECK.z);
  const chest = addMesh(pgeo('chest'));
  chest.position.set(TREASURE.x, height(TREASURE.x, TREASURE.z), TREASURE.z);
  const chestGlow = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 30, 16, 1, true), new T.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.25, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
  chestGlow.position.set(TREASURE.x, height(TREASURE.x, TREASURE.z) + 15, TREASURE.z);
  scene.add(chestGlow);
  const whale = addMesh(pgeo('whale'));
  whale.visible = false;
  const gulls = Array.from({ length: 5 }, (_, i) => {
    const m = addMesh(geo('gull', () => bird('#ffffff', '#cfd8e0', '#ffb02e', 1)), toyMaterial(shared, 11), outlineMaterial(shared, 0.03, '#26303a', 11));
    m.scale.setScalar(0.9);
    m.visible = false;
    m.userData.ph = i * 1.3;
    return m;
  });

  // ── scatter: lawns, mud flats, beach ──
  {
    const grass = [],
      clover = [],
      pebbles = [],
      flowers = [],
      mud = [],
      tufts = [];
    const GR = ['#5fb84a', '#7ccf4f', '#4aa648', '#8fd45a'];
    const FL = ['#ff6b8a', '#ffd43b', '#ffffff', '#b197fc', '#ff922b', '#74c0fc'];
    for (let i = 0; i < 9000; i++) {
      const x = MAP.x0 + R() * (MAP.x1 - MAP.x0),
        z = MAP.z0 + R() * (MAP.z1 - MAP.z0);
      const k = surf(x, z);
      const roll = R();
      if (k === 'grass') {
        if (roll < 0.42) grass.push({ x, z, r: R() * 6, s: 1.3 + R() * 1.5, c: GR[Math.floor(R() * 4)] });
        else if (roll < 0.6) clover.push({ x, z, r: R() * 6, s: 1 + R() * 1.4, c: R() < 0.85 ? GR[Math.floor(R() * 4)] : '#ffffff' });
        else if (roll < 0.7) pebbles.push({ x, z, r: R() * 6, s: 0.6 + R() * 1.2, c: ['#d9d4ca', '#c2b8a8', '#f2efe8'][Math.floor(R() * 3)] });
        else if (roll < 0.8) flowers.push({ x, z, r: R() * 6, s: 1.2 + R() * 0.8, c: FL[Math.floor(R() * FL.length)] });
        else if (roll < 0.86) tufts.push({ x, z, r: R() * 6, s: 0.8 + R() * 0.8 });
      } else if (k === 'mud' || k === 'sand') {
        if (roll < 0.25) mud.push({ x, z, r: R() * 6, s: 0.8 + R() * 1.6, c: ['#fff2dc', '#ffe0ea', '#f2efe8', '#c2b8a8'][Math.floor(R() * 4)] });
        else if (roll < 0.33 && k === 'mud') pebbles.push({ x, z, r: R() * 6, s: 0.7 + R(), c: '#8f8a80' });
      }
    }
    const col = (o) => o.c;
    scatterCells(pgeo('grass'), grass, { line: null, cast: false, color: col });
    scatterCells(pgeo('clover'), clover, { line: null, cast: false, color: col });
    scatterCells(pgeo('pebble'), pebbles, { line: inkS, cast: false, color: col });
    scatterCells(pgeo('flower'), flowers, { line: inkS, cast: false, color: col });
    scatterCells(pgeo('tuft'), tufts, { line: inkS, cast: false });
    scatterCells(merge([['halfdisc', [0, 0.04, 0], [0.14, 0.08, 0.15], TINT], ['box', [0, 0.03, 0.02], [0.1, 0.06, 0.05], '#d9b38c']]), mud, { line: inkS, cast: false, color: col });
    // stranded seaweed on the mud
    const weed = [];
    for (let i = 0; i < 260; i++) {
      const p = polar(8 + R() * 44, R() * 360);
      if (surf(p.x, p.z) !== 'mud') continue;
      weed.push({ x: p.x, z: p.z, r: R() * 6, s: 1 + R() });
    }
    scatterCells(merge([['cone', [0, 0.25, 0], [0.08, 0.5, 0.08], '#5c7a4a', [0.3, 0, 0.2]], ['cone', [0.1, 0.18, 0], [0.06, 0.36, 0.06], '#6b8c4f', [0, 0, -0.5]]]), weed, { line: inkS, cast: false });
    // far hills around the valley
    const hills = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU;
      if (Math.sin(a) > 0.55) continue;
      hills.push({ x: Math.cos(a) * 190, z: 40 + Math.sin(a) * 190, y: 5, sx: 40 + R() * 30, sy: 20 + R() * 25, sz: 35 + R() * 20 });
    }
    scatter(merge([['half', [0, 0, 0], [1, 1, 1], (x, y) => (y > 0.75 ? '#9ed97a' : '#7fc65a')]]), hills, { line: null, cast: false });
  }

  // ── creatures waiting in puddles ──
  const critterMeshes = SPOTS.map((p) => {
    const m = addMesh(critterGeo(p.kind), toy, inkU);
    m.scale.setScalar(0.55);
    m.position.set(p.x, spotWater(p), p.z);
    return m;
  });
  // a little "!" bubble over rare ones
  // ── clouds and rain ──
  const cloudMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: '#dfe7f0', transparent: true, opacity: 0.97 });
  const cloudPool = Array.from({ length: 8 }, () => {
    const m = new T.Mesh(pgeo('cloud2'), cloudMat);
    m.visible = false;
    m.castShadow = false;
    scene.add(m);
    return m;
  });
  const RN = 700;
  const streakMesh = new T.InstancedMesh(new T.CylinderGeometry(0.018, 0.018, 0.9, 4), new T.MeshBasicMaterial({ color: '#e6f4ff', transparent: true, opacity: 0.6, depthWrite: false }), RN);
  streakMesh.frustumCulled = false;
  scene.add(streakMesh);
  const streaks = Array.from({ length: RN }, () => ({ a: R() * TAU, d: Math.sqrt(R()), y: R(), v: 0.8 + R() * 0.4 }));
  const DN = 500;
  const dropG = merge([['hball', [0, 0.22, 0], [0.22, 0.22, 0.22], (x, y) => (y > 0.3 ? '#bfeaff' : '#5cb8ff')], ['ball', [-0.07, 0.32, 0.08], [0.05, 0.035, 0.03], '#ffffff']]);
  const dropMesh = new T.InstancedMesh(dropG, jelly, DN);
  dropMesh.frustumCulled = false;
  dropMesh.castShadow = true;
  scene.add(dropMesh);

  // ── the player: a glass water ball ──
  const player = new T.Group();
  scene.add(player);
  const wob = new T.Group();
  player.add(wob);
  const uW = { level: { value: -0.5 }, tilt: { value: new T.Vector2() } };
  const innerG = merge([['hball', [0, 1, 0], [0.92, 0.92, 0.92], '#ffffff']]);
  const inner = new T.Mesh(innerG, innerWaterMaterial(uW));
  inner.renderOrder = 5;
  wob.add(inner);
  const cap = new T.Mesh(new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#8fdcff', roughness: 0.05, transparent: true, opacity: 0.75, side: T.DoubleSide }));
  cap.renderOrder = 6;
  wob.add(cap);
  const shellG = merge([['hball', [0, 1, 0], [1, 1, 1], '#ffffff']]);
  const shell = new T.Mesh(shellG, glassMaterial());
  shell.renderOrder = 7;
  wob.add(shell);
  const face = addMesh(geo('drop:face', DROP.face), toy, null, wob);
  face.position.set(0, 1.0, 0.97);
  const shine = addMesh(merge([['ball', [0, 0, 0], [0.24, 0.16, 0.05], '#ffffff'], ['ball', [0.2, -0.2, 0.01], [0.07, 0.06, 0.03], '#ffffff']]), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), null, wob);
  shine.castShadow = false;
  shine.renderOrder = 8;
  const swimmers = Array.from({ length: 6 }, () => {
    const g = new T.Group();
    wob.add(g);
    return g;
  });
  const shadowDisc = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0a2a50', transparent: true, opacity: 0.25, depthWrite: false }));
  shadowDisc.renderOrder = 1;
  scene.add(shadowDisc);
  const shieldRing = new T.Mesh(new T.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#bff3ff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
  shieldRing.renderOrder = 3;
  scene.add(shieldRing);

  // ── particles ─────────────────────────────────────────
  const PN = 320;
  const pGeo = merge([['lowball', [0, 0, 0], [1, 1, 1], '#ffffff']]);
  const pMesh = new T.InstancedMesh(pGeo, new T.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92 }), PN);
  pMesh.frustumCulled = false;
  scene.add(pMesh);
  const parts = Array.from({ length: PN }, () => ({ life: 0 }));
  let pNext = 0;
  function burst(x, y, z, color, n, speed, size, { up = 1, grav = 1, life = 0.7 } = {}) {
    for (let i = 0; i < n; i++) {
      const p = parts[pNext];
      const idx = pNext;
      pNext = (pNext + 1) % PN;
      const a = Math.random() * TAU,
        e = Math.random();
      Object.assign(p, { x, y, z, vx: Math.cos(a) * speed * (0.4 + e), vy: speed * up * (0.6 + Math.random()), vz: Math.sin(a) * speed * (0.4 + e), life, max: life, size: size * (0.6 + Math.random() * 0.6), grav });
      pMesh.setColorAt(idx, cc.set(Array.isArray(color) ? color[i % color.length] : color));
    }
    pMesh.instanceColor.needsUpdate = true;
  }
  burst(0, -99, 0, '#ffffff', 1, 0, 0, { life: 0.01 });
  // ring ripples on water / ground
  const RIPN = 48;
  const ripMesh = new T.InstancedMesh(new T.RingGeometry(0.86, 1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }), RIPN);
  ripMesh.frustumCulled = false;
  ripMesh.renderOrder = 4;
  scene.add(ripMesh);
  const rips = Array.from({ length: RIPN }, () => ({ life: 0 }));
  let ripNext = 0;
  function ripple(x, y, z, r0, r1, life = 0.6) {
    Object.assign(rips[ripNext], { x, y, z, r0, r1, life, max: life });
    ripNext = (ripNext + 1) % RIPN;
  }


  // ── camera ────────────────────────────────────────────
  let yaw = Math.PI,
    pitch = 0.46,
    userYawT = 0,
    camD = 14,
    width = 1,
    height2 = 1,
    quality = 1;
  const camTarget = new T.Vector3();
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.45 }, uMax: { value: 2 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uMax; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.8 : (uFocus - vUv.y) * 1.25;
        float r = uMax * smoothstep(0.2, 0.55, d);
        vec4 c = texture2D(tDiff, vUv);
        if (r > 0.35) { vec4 acc = c; float ws = 1.0;
          for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996; float rr = sqrt((float(i) + 0.5) / 12.0) * r; acc += texture2D(tDiff, vUv + vec2(cos(a), sin(a)) * rr / uRes); ws += 1.0; }
          c = acc / ws; }
        vec2 q = vUv - 0.5; c.rgb *= 1.0 - dot(q, q) * 0.28;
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
    camera.fov = camera.aspect < 0.75 ? 62 : 50;
    camera.updateProjectionMatrix();
  }

  let t = 0,
    seaShown = s0.seaY,
    shake = 0,
    squash = 0,
    lastSq = 0,
    js = 0,
    jv = 0,
    lastSpd = 0,
    lean = 0,
    blinkT = 2,
    pullT = 0,
    fireT = 0,
    fireNext = 0,
    focus = null,
    pendingFocus = null,
    pourYaw = null,
    shownR = 0.55,
    lastLevel = s0.level,
    weather = 0;
  const v3 = new T.Vector3(),
    vTmp = new T.Vector3(),
    zAxis = new T.Vector3(0, 0, 1);
  const LANDMARK = [null, { x: 2, y: -3, z: 54 }, { x: PIER.x, y: 0, z: PIER.z1 - 4 }, { x: (LOWST.ax + LOWST.bx) / 2, y: 0, z: (LOWST.az + LOWST.bz) / 2 }, { x: WRECK.x, y: -1, z: WRECK.z }, { x: LIGHTHOUSE.x, y: 4, z: LIGHTHOUSE.z }];

  function update(s, dt) {
    t += dt;
    shared.uTime.value = t;
    seaShown += (s.seaY - seaShown) * (1 - Math.exp(-dt * 0.9));
    uSea.value = seaShown;
    sea.position.y = seaShown;
    const capT = capOf(s),
      fill = clamp(s.load / capT, 0, 1);
    const r = radiusOf(s.load);
    shownR += (r - shownR) * (1 - Math.exp(-dt * 6));
    const R0 = shownR;
    // puddles and the creatures waiting in them
    const live = new Map();
    if (s.critters) for (const c of s.critters) live.set(c.spot, c);
    SPOTS.forEach((p, i) => {
      const under = spotWater(p) < seaShown + 0.05;
      puddles[i].visible = !under;
      const c = live.get(i);
      const show = !under && (s.mode === 'play' ? c && !c.taken : true);
      const m = critterMeshes[i];
      m.visible = show;
      if (show) {
        const hop = Math.abs(Math.sin(t * 3 + i * 1.7));
        m.position.y = spotWater(p) + 0.08 + hop * hop * 0.25;
        m.rotation.set(0, t * 0.8 + i, Math.sin(t * 6 + i) * 0.3);
      }
    });
    // boats float once the sea reaches them
    for (const b of boats) {
      const d = b.userData;
      const gy = height(d.x, d.z);
      const fl = seaShown - 0.55 > gy;
      b.position.set(d.x, fl ? seaShown - 0.55 + Math.sin(t * 1.3 + d.x) * 0.08 : gy - 0.25, d.z);
      b.rotation.set(fl ? Math.sin(t * 1.1 + d.z) * 0.04 : 0.05, d.r, fl ? Math.sin(t * 0.9 + d.x) * 0.06 : 0.28);
    }
    blades.rotation.z += dt * 1.2;
    // milestone extras
    const L = s.level;
    lamp.visible = beam.visible = L >= 5;
    beam.rotation.y = t * 0.8;
    chest.visible = chestGlow.visible = L >= 4 && !s.treasure;
    chest.rotation.y = t * 0.6;
    gulls.forEach((g, i) => {
      g.visible = L >= 2;
      const a = t * 0.35 + g.userData.ph;
      g.position.set(PIER.x + Math.cos(a) * (10 + i * 2), 9 + Math.sin(t + i) * 1.2, PIER.z1 - 8 + Math.sin(a) * (8 + i * 2));
      g.rotation.y = a + Math.PI;
    });
    whale.visible = L >= 5;
    if (whale.visible) {
      const a = t * 0.12;
      whale.position.set(Math.cos(a) * 22, seaShown - 1.6 + Math.max(0, Math.sin(t * 0.7)) * 1.2, 70 + Math.sin(a) * 22);
      whale.rotation.y = a + Math.PI;
      if (Math.sin(t * 0.7) > 0.97 && Math.random() < dt * 8) burst(whale.position.x, seaShown + 2.5, whale.position.z, ['#ffffff', '#bfeaff'], 6, 3, 0.2, { up: 2.4, life: 1 });
    }
    if (L > lastLevel) {
      if (L >= 5) fireT = 9;
      lastLevel = L;
    }
    if (fireT > 0 || (L >= 5 && Math.random() < dt * 0.15)) {
      fireT -= dt;
      if ((fireNext -= dt) <= 0) {
        fireNext = 0.3 + Math.random() * 0.4;
        const pal = [['#ffd23f', '#fff6cc'], ['#ff4f5e', '#ffd1e3'], ['#3d9bff', '#bff3ff'], ['#56d38a', '#e6ffe0'], ['#b18cff', '#ffffff']][Math.floor(Math.random() * 5)];
        burst((Math.random() - 0.5) * 50, 22 + Math.random() * 10, 60 + (Math.random() - 0.5) * 40, pal, 46, 9, 0.35, { up: 0.3, grav: 0.12, life: 1.6 });
      }
    }
    // clouds, their shadows and their rain
    const cl = s.mode === 'play' ? s.clouds : [];
    let wet = 0;
    cloudPool.forEach((m, i) => {
      const c = cl[i];
      m.visible = !!c;
      uCl.value[i].set(0, 0, 0, 0);
      if (!c) return;
      const gy = Math.max(height(c.x, c.z), seaShown);
      m.position.set(c.x, gy + 20 + Math.sin(t * 0.5 + i) * 0.5, c.z);
      const k = c.k;
      m.scale.set((c.rad / 3.6) * (0.5 + 0.5 * k), (c.rad / 4.2) * (0.5 + 0.5 * k), (c.rad / 3.6) * (0.5 + 0.5 * k));
      m.rotation.y = c.a * 0.02 + i;
      uCl.value[i].set(c.x, c.z, c.rad, k);
      wet = Math.max(wet, k * (1 - smooth(c.rad, c.rad + 25, Math.hypot(c.x - s.p.x, c.z - s.p.z))));
    });
    weather += (wet - weather) * (1 - Math.exp(-dt * 1.5));
    const act = cl.filter((c) => c.k > 0.35);
    for (let i = 0; i < RN; i++) {
      const st = streaks[i];
      const c = act.length ? act[i % act.length] : null;
      if (!c) {
        dmy.position.set(0, -99, 0);
        dmy.scale.setScalar(0.0001);
      } else {
        const x = c.x + Math.cos(st.a) * st.d * c.rad * 0.9,
          z = c.z + Math.sin(st.a) * st.d * c.rad * 0.9;
        const gy = Math.max(height(x, z), seaShown);
        const f = (st.y + t * st.v * 0.9) % 1;
        dmy.position.set(x, gy + 19 * (1 - f), z);
        dmy.scale.setScalar(c.k);
      }
      dmy.rotation.set(0.05, 0, 0.04);
      dmy.updateMatrix();
      streakMesh.setMatrixAt(i, dmy.matrix);
    }
    streakMesh.instanceMatrix.needsUpdate = true;
    const drops = s.mode === 'play' ? s.drops : [];
    for (let i = 0; i < DN; i++) {
      const d = drops[i];
      if (!d) {
        dmy.position.set(0, -99, 0);
        dmy.scale.setScalar(0.0001);
      } else {
        const age = s.t - d.born;
        const b = Math.abs(Math.sin(age * 7)) * 0.35 * Math.exp(-age * 0.8);
        dmy.position.set(d.x, height(d.x, d.z) + b, d.z);
        const k = Math.min(1, age * 5) * Math.min(1, d.life * 2);
        dmy.scale.set(k * (1 + Math.sin(age * 14) * 0.08), k * (1 - Math.sin(age * 14) * 0.08), k * (1 + Math.sin(age * 14) * 0.08));
        dmy.rotation.set(0, 0, 0);
      }
      dmy.updateMatrix();
      dropMesh.setMatrixAt(i, dmy.matrix);
    }
    dropMesh.instanceMatrix.needsUpdate = true;
    // sky darkens under the rain
    sky.material.uniforms.uTop.value.set('#2b8ff0').lerp(new T.Color('#6f8fb3'), weather);
    sky.material.uniforms.uHorizon.value.set('#bfe6ff').lerp(new T.Color('#c3d0dc'), weather);
    sun.intensity = lerp(3.7, 2.3, weather);
    hemi.intensity = lerp(0.52, 0.7, weather);
    scene.fog.color.copy(sky.material.uniforms.uHorizon.value);

    // ── the ball ──
    if (squash > lastSq + 0.01) jv -= (squash - lastSq) * 6;
    squash *= Math.exp(-dt * 7);
    lastSq = squash;
    const spd = Math.hypot(s.vel.x, s.vel.z);
    const acc = (spd - lastSpd) / Math.max(dt, 1e-3);
    lastSpd = spd;
    jv += clamp(acc, -30, 30) * 0.01;
    jv += (-200 * js - 9 * jv) * dt;
    js = clamp(js + jv * dt, -0.3, 0.3);
    player.position.set(s.p.x, s.p.y, s.p.z);
    const lat = s.vel.x * Math.cos(yaw) - s.vel.z * Math.sin(yaw);
    lean += (clamp(-lat * 0.03, -0.25, 0.25) - lean) * (1 - Math.exp(-dt * 6));
    const yawP = yaw + clamp(lat * 0.07, -0.5, 0.5) + Math.sin(t * 1.3) * 0.1;
    player.rotation.y += Math.atan2(Math.sin(yawP - player.rotation.y), Math.cos(yawP - player.rotation.y)) * (1 - Math.exp(-dt * 8));
    const idle = Math.sin(t * 3.2) * 0.02;
    wob.scale.set(R0 * (1 - js * 0.5 - idle * 0.5), R0 * (1 + js + idle), R0 * (1 - js * 0.5 - idle * 0.5));
    wob.rotation.z = lean;
    // pouring: tip toward the sea
    let tipK = 0;
    if (s.pour) tipK = Math.sin(clamp(s.pour.t / 0.9, 0, 1) * Math.PI);
    wob.rotation.x = -tipK * 1.0;
    // inner water level + slosh
    const lvl = -0.9 + 1.8 * Math.pow(fill, 0.85);
    uW.level.value += (lvl - uW.level.value) * (1 - Math.exp(-dt * 8));
    const tx = clamp(-lean * 1.2 + Math.sin(t * 5) * 0.04 * Math.min(1, spd / 4), -0.5, 0.5),
      tz = clamp(acc * 0.01 + js * 0.5, -0.5, 0.5);
    uW.tilt.value.set(uW.tilt.value.x + (tx - uW.tilt.value.x) * dt * 6, uW.tilt.value.y + (tz - uW.tilt.value.y) * dt * 6);
    const Lv = uW.level.value;
    const cr = Math.sqrt(Math.max(0, 0.92 * 0.92 - Lv * Lv));
    cap.visible = fill > 0.02 && cr > 0.05;
    cap.position.set(0, 1 + Lv, 0);
    cap.scale.setScalar(cr);
    cap.rotation.set(uW.tilt.value.y, 0, -uW.tilt.value.x);
    inner.visible = fill > 0.01;
    // creatures swim inside
    const kinds = s.carried || [];
    swimmers.forEach((g, i) => {
      const id = kinds[i];
      if (g.userData.id !== id) {
        g.clear();
        g.userData.id = id;
        if (id) addMesh(critterGeo(id), toy, inkU, g);
      }
      if (!id) return;
      const a = t * (0.9 + i * 0.13) + i * 1.7;
      const top = Math.min(Lv - 0.12, 0.4);
      g.position.set(Math.cos(a) * 0.42, 1 + Math.max(-0.55, top - 0.15 - (i % 3) * 0.12), Math.sin(a) * 0.42);
      g.rotation.set(0, -a, Math.sin(t * 6 + i) * 0.2);
      g.scale.setScalar(0.28 / Math.max(1, R0 * 0.0 + 1));
    });
    if ((blinkT -= dt) < 0) blinkT = 2.2 + Math.random() * 2.5;
    face.scale.set(1, blinkT < 0.12 ? 0.35 : 1, 1);
    vTmp.copy(SUN_DIR).add(v3.copy(camera.position).sub(player.position).normalize()).normalize();
    vTmp.applyAxisAngle(T.Object3D.DEFAULT_UP, -player.rotation.y);
    shine.position.set(vTmp.x * 0.98, 1 + vTmp.y * 0.98, vTmp.z * 0.98);
    shine.quaternion.setFromUnitVectors(zAxis, vTmp);
    const gy0 = Math.max(height(s.p.x, s.p.z), seaShown);
    shadowDisc.position.set(s.p.x, gy0 + 0.03, s.p.z);
    shadowDisc.scale.setScalar(R0 * 0.95);
    // magnet ring on the ground while it is raining nearby
    const magR = magnetOf(s, r);
    shieldRing.visible = s.mode === 'play' && !s.inSea;
    shieldRing.position.set(s.p.x, gy0 + 0.05, s.p.z);
    shieldRing.scale.setScalar(magR);
    shieldRing.material.opacity = 0.18 + 0.25 * weather;
    // steam
    if (s.mode === 'play' && s.evap > 0 && Math.random() < dt * (4 + s.evap * 1.5)) burst(s.p.x + (Math.random() - 0.5) * R0, s.p.y + R0 * 1.8, s.p.z + (Math.random() - 0.5) * R0, ['#ffffff', '#f1f3f5'], 1, 0.7, 0.12 + R0 * 0.1, { up: 1.5, grav: -0.08, life: 1 });
    // pouring gush
    if (s.pour && s.pour.t < 0.8) {
      const fx = Math.sin(s.face),
        fz = Math.cos(s.face);
      for (let k = 0; k < 3; k++) {
        const p = parts[pNext];
        const idx = pNext;
        pNext = (pNext + 1) % PN;
        Object.assign(p, { x: s.p.x + fx * R0 * 0.8, y: s.p.y + R0 * 1.5, z: s.p.z + fz * R0 * 0.8, vx: fx * (4 + Math.random() * 3) + (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, vz: fz * (4 + Math.random() * 3) + (Math.random() - 0.5) * 2, life: 0.8, max: 0.8, size: 0.1 + R0 * 0.1, grav: 1 });
        pMesh.setColorAt(idx, cc.set(['#3aa2ff', '#7fd3ff', '#ffffff'][k]));
      }
      pMesh.instanceColor.needsUpdate = true;
    }
    // particles + ripples
    for (let i = 0; i < PN; i++) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 9.8 * p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      dmy.position.set(p.x || 0, p.life > 0 ? p.y : -99, p.z || 0);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.setScalar(p.life > 0 ? p.size * Math.min(1, (p.life / p.max) * 2) : 0.0001);
      dmy.updateMatrix();
      pMesh.setMatrixAt(i, dmy.matrix);
    }
    pMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < RIPN; i++) {
      const q = rips[i];
      if (q.life > 0) q.life -= dt;
      const k = q.life > 0 ? 1 - q.life / q.max : 1;
      dmy.position.set(q.x || 0, q.life > 0 ? q.y : -99, q.z || 0);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.setScalar(q.life > 0 ? lerp(q.r0, q.r1, 1 - (1 - k) * (1 - k)) : 0.0001);
      dmy.updateMatrix();
      ripMesh.setMatrixAt(i, dmy.matrix);
    }
    ripMesh.instanceMatrix.needsUpdate = true;
    // detail cells near the player
    for (const c of cells) {
      const on = Math.hypot(c.x - s.p.x, c.z - s.p.z) < 85;
      for (const o of c.objs) o.visible = on;
    }

    // ── camera ──
    pullT = Math.max(0, pullT - dt);
    const pk = Math.sin(Math.min(1, pullT / 2.6) * Math.PI);
    let wantD = 11.5 + R0 * 4 + pk * 9;
    let pt = pitch + (s.inSea ? 0.05 : 0) + pk * 0.32;
    let tgx = s.p.x,
      tgy = s.p.y + R0,
      tgz = s.p.z;
    if (s.mode === 'rest') {
      wantD = 30;
      pt = 0.5;
    }
    if (pendingFocus && !s.pour && !focus) {
      focus = pendingFocus;
      pendingFocus = null;
    }
    if (focus) {
      focus.t += dt;
      const k = smooth(0, 0.8, focus.t) * (1 - smooth(focus.dur - 0.8, focus.dur, focus.t));
      tgx = lerp(tgx, focus.x, k);
      tgy = lerp(tgy, focus.y, k);
      tgz = lerp(tgz, focus.z, k);
      wantD = lerp(wantD, 34, k);
      pt = lerp(pt, 0.55, k);
      if (focus.t > focus.dur) focus = null;
    }
    camD += (wantD - camD) * (1 - Math.exp(-dt * 2.5));
    userYawT -= dt;
    if (pourYaw !== null && pullT > 0 && !focus) {
      const d = Math.atan2(Math.sin(pourYaw - yaw), Math.cos(pourYaw - yaw));
      yaw += d * (1 - Math.exp(-dt * 2.2));
    } else if (userYawT <= 0 && !focus && s.mode === 'play' && spd > 1.2 && !s.pour) {
      const want = Math.atan2(-s.vel.x, -s.vel.z);
      const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += d * (1 - Math.exp(-dt * 0.9)) * Math.min(1, spd / 5);
    }
    camTarget.x += (tgx - camTarget.x) * (1 - Math.exp(-dt * 10));
    camTarget.y += (tgy - camTarget.y) * (1 - Math.exp(-dt * 10));
    camTarget.z += (tgz - camTarget.z) * (1 - Math.exp(-dt * 10));
    let cx = camTarget.x + Math.sin(yaw) * Math.cos(pt) * camD,
      cy = camTarget.y + Math.sin(pt) * camD,
      cz = camTarget.z + Math.cos(yaw) * Math.cos(pt) * camD;
    // pull in front of houses
    for (const h of HOUSES) {
      const dd = Math.hypot(cx - h.x, cz - h.z);
      if (dd < h.r + 1 && cy < height(h.x, h.z) + h.h + 4) cy = height(h.x, h.z) + h.h + 4;
    }
    if (Math.abs(cx - PIER.x) < 2.5 && cz > PIER.z0 - 1 && cz < PIER.z1 + 1 && cy < PIER.y + 1.2) cy = PIER.y + 1.2;
    cy = Math.max(cy, height(cx, cz) + 1.5, seaShown + 1);
    if (shake > 0) {
      shake = Math.max(0, shake - dt);
      cx += (Math.random() - 0.5) * shake;
      cy += (Math.random() - 0.5) * shake;
    }
    camera.position.set(cx, cy, cz);
    camera.lookAt(camTarget);
    // anything between the camera and the ball (houses, trees, awnings, the pier, boats) fades out
    {
      const ax = camTarget.x - cx,
        ay = camTarget.y - cy,
        az = camTarget.z - cz,
        al = ax * ax + ay * ay + az * az;
      for (const o of occluders) {
        let block = false;
        for (const sp of o.spheres()) {
          const u = clamp(((sp.x - cx) * ax + (sp.y - cy) * ay + (sp.z - cz) * az) / al, 0, 1);
          if (u > 0.96) continue;
          const dd = Math.hypot(sp.x - cx - ax * u, sp.y - cy - ay * u, sp.z - cz - az * u);
          if (dd < sp.r + R0 * 0.6) {
            block = true;
            break;
          }
        }
        const want = block ? 0.18 : 1;
        if (Math.abs(o.a - want) < 0.003 && o.a === want) continue;
        o.a += (want - o.a) * (1 - Math.exp(-dt * 9));
        if (Math.abs(o.a - want) < 0.01) o.a = want;
        for (const m of o.mats) {
          m.opacity = o.a;
          m.depthWrite = o.a > 0.95;
        }
        for (const l of o.lines) l.visible = o.a > 0.9;
      }
    }
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    v3.set(s.p.x, s.p.y + R0, s.p.z).project(camera);
    postMat.uniforms.uFocus.value = clamp(v3.y * 0.5 + 0.5, 0.2, 0.8);
    postMat.uniforms.uMax.value = (2 * height2 * dpr * quality) / 900;
    const half = 26;
    const sc2 = sun.shadow.camera;
    sc2.left = sc2.bottom = -half;
    sc2.right = sc2.top = half;
    sc2.near = 1;
    sc2.far = 200;
    sc2.updateProjectionMatrix();
    sun.shadow.normalBias = (half * 2 * 1.2) / 2048;
    sun.target.position.copy(camTarget);
    sun.position.copy(camTarget).addScaledVector(SUN_DIR, 90);
    rim.target.position.copy(camTarget);
    rim.position.copy(camTarget).add(v3.set(8, 5, 10));
  }

  function event(e, s) {
    const r = radiusOf(s.load);
    const gy = Math.max(height(s.p.x, s.p.z), seaShown);
    const W = ['#ffffff', '#bfeaff', '#7fd3ff'];
    switch (e.type) {
      case 'gulp':
        squash = Math.max(squash, 0.25 + Math.min(0.3, e.combo * 0.02));
        burst(e.x, height(e.x, e.z) + 0.3, e.z, W, 4, 1.4, 0.05, { life: 0.35 });
        break;
      case 'spill':
        burst(e.x, height(e.x, e.z) + 0.2, e.z, W, 3, 1, 0.04, { life: 0.3 });
        break;
      case 'scoop':
        squash = 0.6;
        burst(s.p.x, s.p.y + r * 2, s.p.z, ['#ffe066', '#ffffff', '#ffb3c8'], 16, 2.4, 0.07, { life: 0.6 });
        break;
      case 'enterSea':
        squash = 0.8;
        burst(s.p.x, seaShown + 0.1, s.p.z, W, 16, 3, 0.08, { life: 0.6 });
        ripple(s.p.x, seaShown + 0.06, s.p.z, r, r * 3, 0.6);
        break;
      case 'pour': {
        // camera swings to the land side: you, the splash and the shore in one frame
        pourYaw = Math.atan2(s.p.x - BAY.x, s.p.z - BAY.z);
        const big = 1 + e.amount / 80;
        shake = 0.25 + e.mult * 0.2;
        pullT = 2.4;
        squash = 1;
        burst(s.p.x, seaShown + 0.2, s.p.z, ['#ffffff', '#e8f6ff', '#7fd3ff'], Math.round(30 + e.amount * 0.4), 4 + big, 0.1 + big * 0.03, { up: 1.5, life: 1.2 });
        for (let i = 0; i < 3; i++) ripple(s.p.x, seaShown + 0.06, s.p.z, r, r * (5 + i * 4) * big * 0.6, 0.9 + i * 0.4);
        break;
      }
      case 'milestone': {
        const lm = LANDMARK[e.L];
        if (lm) pendingFocus = { x: lm.x, y: Math.max(lm.y, s.seaY), z: lm.z, t: 0, dur: 3.2 };
        if (e.L >= 5) fireT = 9;
        break;
      }
      case 'freed':
        burst(e.x, seaShown + 0.3, e.z, ['#ffe066', '#ffffff', '#7fd3ff'], 14, 3, 0.08, { up: 1.5, life: 0.9 });
        ripple(e.x, seaShown + 0.05, e.z, 0.3, 2.5, 0.8);
        break;
      case 'treasure':
        shake = 0.4;
        burst(s.p.x, gy + 1, s.p.z, ['#ffd23f', '#fff6cc', '#ffffff'], 50, 5, 0.12, { up: 1.4, life: 1.2 });
        break;
      case 'shower':
        focus = pendingFocus = pourYaw = null;
        yaw = Math.PI;
        camD = 30;
        break;
    }
  }

  window.addEventListener('resize', resize);
  resize();
  camTarget.set(s0.p.x, s0.p.y, s0.p.z);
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
    get focusing() {
      return !!focus;
    },
    orbit(dx, dy) {
      yaw -= dx * 0.008;
      pitch = clamp(pitch + dy * 0.004, 0.25, 1.2);
      userYawT = 2;
    },
    project(x, y, z) {
      v3.set(x, y, z).project(camera);
      return { x: (v3.x * 0.5 + 0.5) * width, y: (-v3.y * 0.5 + 0.5) * height2, behind: v3.z > 1 };
    },
    setQuality(q) {
      quality = q;
      resize();
    },
  };
}
