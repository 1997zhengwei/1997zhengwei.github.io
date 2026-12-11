// 拖车贪吃蛇 — the 3D toy town. Loopit look: NeutralToneMapping, sky IBL, warm key + sky fill
// + cool rim, soft shadows, toy materials with ink outlines, tilt-shift post.
// Cars of every kind are instanced (broken look / repaired look); the chain, the loose
// wrecks, the cars zipping into the garage, the traffic and the parked cars all share them.
import * as T from 'three';
import { KIND, KINDS, ROADS, GATES, GARAGES, BUILDINGS, OBS, PROPS, PROP_K, DECOR, LANDMARK, FIELDS, BORDER_LIST, BOUND, RB, PEAK, RING, ARCH_HW, GATE_HW, TRUCK, PAINTS, TAU, clamp, rng, heightAt, surfY, roadD, gateOpen, garageLv, parkedList, districtAt, START } from './world.mjs';
import { merge, TINT, toyMaterial, outlineMaterial, surfaceMaterial, carGeo, truckGeos, hookGeo, driverGeo, towBarGeo, alertGeo, arrowGeo, propGeo, treeGeo, buildingParts, landmarkParts, garageParts, neonParts, archParts, gateParts } from './models.mjs';

const SUN_DIR = new T.Vector3(-0.45, 0.8, 0.38).normalize();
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
// candy colours for repaired cars
export const CANDY = ['#ff5a6a', '#ffb02e', '#ffd23f', '#5cc94a', '#2fc6b6', '#4ab0ff', '#7a7aff', '#c86ad8', '#ff7ab8', '#ff8a3d', '#8fe05a', '#5ad8ff'];
const DCOL = ['#a6d77e', '#b4dc70', '#cfd2c8', '#8fc46e', '#b2e08e', '#a4d48c'];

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
  scene.fog = new T.Fog(SKY.clone(), 140, 330);
  const camera = new T.PerspectiveCamera(44, 1, 0.5, 420);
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
            vec3 top = vec3(0.1,0.52,0.95), hor = vec3(0.85,0.94,1.0), gnd = vec3(0.55,0.72,0.5);
            vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.6)) : mix(hor, gnd, pow(-d.y, 0.55));
            float s = max(dot(d, uSun), 0.0); c += vec3(1.0,0.95,0.8) * (pow(s, 34.0) * 1.5 + pow(s, 5.0) * 0.15);
            gl_FragColor = vec4(c, 1.0); }`,
        }),
      ),
    );
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.32;
    pm.dispose();
  }
  const sun = new T.DirectionalLight('#fff0c8', 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 0.82;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 220 });
  const rim = new T.DirectionalLight('#bfe0ff', 1.1);
  const hemi = new T.HemisphereLight('#a6dcff', '#c8b890', 0.4);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.05);
  const inkThin = outlineMaterial(shared, 0.03);
  const inkBig = outlineMaterial(shared, 0.09);
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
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
  const cc = new T.Color(),
    c2 = new T.Color();
  const v3 = new T.Vector3();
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
  const R = rng(4242);
  const uWet = { value: 0 };

  // ── ground ─────────────────────────────────────────
  {
    const X0 = BOUND.x0 - 70,
      X1 = BOUND.x1 + 70,
      Z0 = BOUND.z0 - 60,
      Z1 = BOUND.z1 + 60;
    const g = new T.PlaneGeometry(X1 - X0, Z1 - Z0, Math.round((X1 - X0) / 2.4), Math.round((Z1 - Z0) / 2.4));
    g.rotateX(-Math.PI / 2);
    g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const p = g.attributes.position;
    const cols = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const y = heightAt(x, z);
      p.setY(i, y);
      const di = districtAt(x, z);
      cc.set(DCOL[di]);
      const n = Math.sin(x * 0.07 + z * 0.05) + Math.sin(x * 0.031 - z * 0.043) * 0.8;
      if (n > 0.8) cc.lerp(c2.set('#c8e890'), 0.25);
      if (n < -0.9) cc.lerp(c2.set('#6aae5a'), 0.25);
      if (di === 3) cc.lerp(c2.set('#b8b4a8'), clamp((y - 5) / 4, 0, 0.7));
      // sandy shore and river banks
      if (y < 0.25) cc.lerp(c2.set('#f0dca0'), clamp((0.25 - y) * 2, 0, 1));
      if (y < -0.6) cc.lerp(c2.set('#8ab8b0'), clamp(-0.6 - y, 0, 1));
      cols.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const gm = surfaceMaterial(shared, 0.1, 0.5);
    const m = new T.Mesh(g, gm);
    m.receiveShadow = true;
    scene.add(m);
  }
  // fields (crisp crop rows) and the harbour quay
  {
    const parts = [];
    FIELDS.forEach(([a, b, c, d], i) => {
      const cols = [['#8a6a44', '#a8d060'], ['#8a6a44', '#ffd860'], ['#9a7a50', '#7fc85a'], ['#8a6a44', '#ff9a6a']][i % 4];
      parts.push(['xbox', [(a + c) / 2, 0.06, (b + d) / 2], [c - a, 0.12, d - b], (x) => (Math.floor((x + 500) / 1.4) % 2 ? cols[0] : cols[1])]);
    });
    parts.push(['xbox', [154, 0.0, 80], [140, 0.05, 158], (x) => (Math.floor((x + 500) / 6) % 2 ? '#d4cec0' : '#cdc6b6')]);
    parts.push(['box', [-120, 0.06, -112], [33, 0.08, 33], '#ffd0e4']);
    const m = add(merge(parts), 0, 0, 0, null, scene, false, surfaceMaterial(shared, 0.12, 0.8));
    m.castShadow = false;
  }
  // ── water: sea all round + the river ───────────────
  {
    const g = new T.PlaneGeometry(1100, 900, 1, 1);
    g.rotateX(-Math.PI / 2);
    const wm = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0.0, transparent: true, opacity: 0.92 });
    wm.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = shared.uTime;
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader =
        'uniform float uTime; varying vec3 vW;\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float sw = sin(vW.x * 0.09 + uTime * 0.6) * sin(vW.z * 0.08 - uTime * 0.4);
          float sp = smoothstep(0.86, 1.0, sin(vW.x * 0.7 + uTime * 1.3 + sin(vW.z * 0.5)) * sin(vW.z * 0.6 - uTime));
          vec3 c = mix(vec3(0.22, 0.7, 0.9), vec3(0.3, 0.85, 0.92), 0.5 + sw * 0.5);
          diffuseColor.rgb = c + sp * 0.35;`,
        );
    };
    const m = new T.Mesh(g, wm);
    m.position.y = -0.32;
    m.receiveShadow = true;
    scene.add(m);
  }

  // ── roads ──────────────────────────────────────────
  const XS = []; // crossings: markings fade out there
  {
    const segs = [];
    ROADS.forEach((Rd, ri) => Rd.segs.forEach((sg) => segs.push([ri, ...sg])));
    const inter = (a, b) => {
      const [, ax, az, bx, bz] = a,
        [, cx, cz, dx, dz] = b;
      const r = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
      if (Math.abs(r) < 1e-6) return null;
      const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / r;
      const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / r;
      const ea = 7 / Math.hypot(bx - ax, bz - az),
        eb = 7 / Math.hypot(dx - cx, dz - cz);
      if (t < -ea || t > 1 + ea || u < -eb || u > 1 + eb) return null;
      return [ax + (bx - ax) * t, az + (bz - az) * t];
    };
    for (let i = 0; i < segs.length; i++)
      for (let j = i + 1; j < segs.length; j++) {
        if (segs[i][0] === segs[j][0]) continue;
        const p = inter(segs[i], segs[j]);
        if (!p) continue;
        const r = Math.max(ROADS[segs[i][0]].w, ROADS[segs[j][0]].w) / 2 + 1.2;
        const ring = ROADS[segs[i][0]].loop || ROADS[segs[j][0]].loop;
        if (!XS.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 4)) XS.push([p[0], p[1], ring ? -r : r]);
      }
  }
  const KIND_I = { city: 0, lane: 1, hwy: 2, mtn: 3 };
  const onRiver = (x, z) => Math.abs(x - 80) < 7.4 && Math.abs(z - 80) < 9;
  function ribbon(Rd, wide, yOff, kind) {
    const pts = [];
    const n = Rd.pts.length;
    const segN = Rd.loop ? n : n - 1;
    for (let i = 0; i < segN; i++) {
      const a = Rd.pts[i],
        b = Rd.pts[(i + 1) % n];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.max(1, Math.ceil(L / 4));
      for (let j = 0; j < k; j++) pts.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
    }
    if (!Rd.loop) pts.push(Rd.pts[n - 1]);
    else pts.push(pts[0]);
    const pos = [],
      uv = [],
      kd = [],
      idx = [];
    let v = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0],
        tz = b[1] - a[1];
      if (Rd.loop && (i === 0 || i === pts.length - 1)) (tx = pts[1][0] - pts[pts.length - 2][0]), (tz = pts[1][1] - pts[pts.length - 2][1]);
      const tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl,
        nz = tx / tl;
      if (i) v += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      for (const sd of [1, -1]) {
        const x = p[0] + nx * sd * wide,
          z = p[1] + nz * sd * wide;
        pos.push(x, heightAt(x, z) + yOff, z);
        uv.push(sd > 0 ? 0 : 1, v);
        kd.push(kind);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2,
        mz = (pts[i][1] + pts[i + 1][1]) / 2;
      if (onRiver(mx, mz)) continue;
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('aKind', new T.Float32BufferAttribute(kd, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  {
    const geos = [],
      walks = [];
    ROADS.forEach((Rd, i) => {
      geos.push(ribbon(Rd, Rd.w / 2, 0.07 + (i % 5) * 0.004, KIND_I[Rd.kind]));
      if (Rd.kind === 'city' || Rd.kind === 'hwy') walks.push(ribbon(Rd, Rd.w / 2 + 2.6, 0.035, 4));
    });
    const mergeG = (list) => {
      // plain concat (same attributes)
      let n = 0;
      for (const g of list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3),
        uv = new Float32Array(n * 2),
        kd = new Float32Array(n),
        nor = new Float32Array(n * 3),
        idx = [];
      let o = 0;
      for (const g of list) {
        pos.set(g.attributes.position.array, o * 3);
        nor.set(g.attributes.normal.array, o * 3);
        uv.set(g.attributes.uv.array, o * 2);
        kd.set(g.attributes.aKind.array, o);
        for (const i of g.index.array) idx.push(i + o);
        o += g.attributes.position.count;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(nor, 3));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setAttribute('aKind', new T.BufferAttribute(kd, 1));
      g.setIndex(idx);
      return g;
    };
    const xs = new Float32Array(64 * 3);
    XS.slice(0, 64).forEach((p, i) => xs.set(p, i * 3));
    const rm = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    rm.onBeforeCompile = (sh) => {
      sh.uniforms.uX = { value: xs };
      sh.uniforms.uXn = { value: Math.min(64, XS.length) };
      sh.uniforms.uWet = uWet;
      sh.vertexShader = 'attribute float aKind; varying float vKind; varying vec2 vRU; varying vec3 vRW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind; vRU = uv; vRW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader =
        `uniform vec3 uX[64]; uniform int uXn; uniform float uWet; varying float vKind; varying vec2 vRU; varying vec3 vRW;
        float rh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rh(i), rh(i+vec2(1,0)), f.x), mix(rh(i+vec2(0,1)), rh(i+vec2(1,1)), f.x), f.y); }
        ` +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          int K = int(vKind + 0.5);
          float u = vRU.x, v = vRU.y;
          vec3 c = K == 0 ? vec3(0.36, 0.38, 0.44) : K == 1 ? vec3(0.78, 0.66, 0.48) : K == 2 ? vec3(0.32, 0.34, 0.4) : K == 3 ? vec3(0.44, 0.43, 0.46) : vec3(0.86, 0.84, 0.8);
          float fw = clamp(1.0 - length(fwidth(vRW.xz)) * 0.4, 0.0, 1.0);
          float n = rn(vRW.xz * 0.35) * 0.6 + rn(vRW.xz * 1.7) * 0.4 * fw;
          c *= 0.9 + n * 0.2;
          float near = 0.0;
          for (int i = 0; i < 64; i++) { if (i >= uXn) break; near = max(near, 1.0 - smoothstep(abs(uX[i].z) - 1.0, abs(uX[i].z), distance(vRW.xz, uX[i].xy))); }
          float mk = 1.0 - near;
          if (K == 4) {
            // pavement: slabs and a kerb next to the road
            float jx = smoothstep(0.04, 0.0, abs(fract(v / 2.0) - 0.5) - 0.46) ;
            c *= 1.0 - jx * 0.12;
            float kerb = smoothstep(0.08, 0.06, min(u, 1.0 - u));
            c = mix(c, vec3(0.95, 0.93, 0.9), kerb);
          } else if (K == 1) {
            // dirt lane: two tyre tracks and grass down the middle
            float tr = smoothstep(0.08, 0.0, abs(abs(u - 0.5) - 0.24) - 0.06);
            c *= 1.0 - tr * 0.12;
            c = mix(c, vec3(0.55, 0.72, 0.4), smoothstep(0.06, 0.02, abs(u - 0.5)) * 0.6);
          } else {
            float edge = smoothstep(0.012, 0.0, abs(min(u, 1.0 - u) - 0.045) - 0.012) * mk;
            c = mix(c, vec3(0.96), edge * 0.9);
            if (K == 0) {
              float dash = step(0.5, fract(v / 6.0)) * smoothstep(0.012, 0.0, abs(u - 0.5) - 0.01) * mk;
              c = mix(c, vec3(1.0, 0.82, 0.25), dash);
            } else if (K == 2) {
              float d1 = min(abs(u - 0.36), abs(u - 0.64));
              float dash = step(0.45, fract(v / 9.0)) * smoothstep(0.01, 0.0, d1 - 0.008) * mk;
              c = mix(c, vec3(0.97), dash);
              c = mix(c, vec3(1.0, 0.8, 0.2), smoothstep(0.012, 0.0, abs(u - 0.5) - 0.012) * mk);
            } else {
              float dd = min(abs(u - 0.485), abs(u - 0.515));
              c = mix(c, vec3(1.0, 0.82, 0.25), smoothstep(0.008, 0.0, dd - 0.006) * mk);
            }
            // zebra crossings just outside each crossing
            float zb = 0.0;
            for (int i = 0; i < 64; i++) { if (i >= uXn) break; if (uX[i].z < 0.0) continue; float d = distance(vRW.xz, uX[i].xy); zb = max(zb, step(uX[i].z, d) * step(d, uX[i].z + 2.2)); }
            if (K == 0) c = mix(c, vec3(0.96), zb * step(0.5, fract(u * 6.0)) * step(0.1, u) * step(u, 0.9));
          }
          c *= 1.0 - uWet * 0.22;
          diffuseColor.rgb = c;`,
        );
      sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.25, uWet * step(vKind, 3.5));');
    };
    const wm = rm.clone();
    wm.onBeforeCompile = rm.onBeforeCompile;
    wm.polygonOffsetFactor = 0;
    wm.polygonOffsetUnits = 0;
    const walk = new T.Mesh(mergeG(walks), wm);
    walk.receiveShadow = true;
    scene.add(walk);
    const road = new T.Mesh(mergeG(geos), rm);
    road.receiveShadow = true;
    scene.add(road);
  }
  // ── borders: hedges, rock ridges, river banks ──────
  {
    const hedges = [],
      ridges = [],
      banks = [];
    for (const B of BORDER_LIST) {
      const L = B.b - B.a;
      const gaps = GATES.filter((g) => (B.ax === 'x' ? g.x === B.at && g.z > B.a && g.z < B.b : g.z === B.at && g.x > B.a && g.x < B.b)).map((g) => (B.ax === 'x' ? g.z : g.x));
      const stepL = B.k === 'hedge' ? 6.2 : B.k === 'rock' ? 5 : 3.2;
      for (let t = B.a + stepL / 2; t < B.b; t += stepL) {
        if (gaps.some((g) => Math.abs(t - g) < GATE_HW + (B.k === 'rock' ? 3 : 0.5))) continue;
        const x = B.ax === 'x' ? B.at : t,
          z = B.ax === 'x' ? t : B.at;
        if (B.k === 'hedge') hedges.push({ x, z, y: heightAt(x, z), r: B.ax === 'x' ? Math.PI / 2 : 0, sx: 1, sy: 0.9 + R() * 0.3, sz: 0.55 });
        else if (B.k === 'rock') ridges.push({ x, z, y: heightAt(x, z) - 0.5, r: R() * TAU, s: 0.9 + R() * 0.4 });
        else for (const sd of [-1, 1]) banks.push({ x: x + sd * 7.6, z, y: -0.2, r: R() * TAU, s: 0.3 + R() * 0.25, c: '#c8c4cc' });
      }
      void L;
    }
    scatter(treeGeo('hedge'), hedges);
    scatter(treeGeo('ridge'), ridges);
    scatter(treeGeo('rock'), banks, inkThin);
    // the outer rim: low hedges/rocks along the edges (sea beyond)
    const rimL = [];
    for (let x = BOUND.x0; x <= BOUND.x1; x += 6) for (const z of [BOUND.z0 - 1.5, BOUND.z1 + 1.5]) rimL.push({ x, z, y: heightAt(x, z) - 0.6, r: R() * TAU, s: 0.5 + R() * 0.3 });
    for (let z = BOUND.z0; z <= BOUND.z1; z += 6) for (const x of [BOUND.x0 - 1.5, BOUND.x1 + 1.5]) rimL.push({ x, z, y: heightAt(x, z) - 0.6, r: R() * TAU, s: 0.5 + R() * 0.3 });
    scatter(treeGeo('rock'), rimL, inkThin);
  }
  // ── buildings ──────────────────────────────────────
  {
    const buckets = [[], [], [], [], [], []];
    const BR = rng(99);
    for (const B of BUILDINGS) {
      // face the nearest road
      const cand = [
        [0, roadD(B.x, B.z + B.d / 2 + 5)[0]],
        [Math.PI, roadD(B.x, B.z - B.d / 2 - 5)[0]],
        [Math.PI / 2, roadD(B.x + B.w / 2 + 5, B.z)[0]],
        [-Math.PI / 2, roadD(B.x - B.w / 2 - 5, B.z)[0]],
      ].sort((a, b) => a[1] - b[1]);
      const yaw = cand[0][0];
      const side = Math.abs(Math.sin(yaw)) > 0.5;
      const fw = side ? B.d : B.w,
        fd = side ? B.w : B.d;
      const y = Math.min(heightAt(B.x - B.w / 2, B.z - B.d / 2), heightAt(B.x + B.w / 2, B.z + B.d / 2), heightAt(B.x, B.z));
      const g = merge(buildingParts(B.k, fw, fd, B.h, BR));
      buckets[B.d0].push([g, [B.x, y, B.z], [1, 1, 1], 'vc', [0, yaw, 0]]);
    }
    for (const L of LANDMARK) {
      const parts = landmarkParts(L.k);
      if (!parts.length) continue;
      buckets[districtAt(L.x, L.z)].push([merge(parts), [L.x, heightAt(L.x, L.z), L.z], [1, 1, 1], 'vc', [0, L.k === 'wheel' ? 0.3 : 0, 0]]);
    }
    buckets[0].push([merge(landmarkParts('fountain')), [RB.x, 0, RB.z], [1, 1, 1], 'vc']);
    // parking bays: painted lines
    buckets.forEach((list) => {
      if (!list.length) return;
      add(merge(list), 0, 0, 0, ink);
    });
  }
  // the ferris wheel ring and the carousel top turn
  const spinners = [];
  {
    const W = LANDMARK.find((l) => l.k === 'wheel');
    const parts = [['torus', [0, 0, 0], [8.5, 8.5, 1.2], '#ff6a8a'], ['torus', [0, 0, -1.5], [8.5, 8.5, 1.2], '#ff6a8a'], ['cyl', [0, 0, -0.75], [0.6, 2.2, 0.6], '#ffd23f', [Math.PI / 2, 0, 0]]];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      parts.push(['box', [Math.sin(a) * 4.2, Math.cos(a) * 4.2, -0.75], [0.25, 8.4, 0.25], '#ffffff', [0, 0, -a]]);
      parts.push(['rbox', [Math.sin(a) * 8.5, Math.cos(a) * 8.5 - 1.0, -0.75], [1.6, 1.4, 1.4], CANDY[i % CANDY.length]]);
    }
    const ring = new T.Group();
    ring.position.set(W.x, 11, W.z);
    ring.rotation.y = 0.3;
    const m = add(merge(parts), 0, 0, 0, ink, ring);
    scene.add(ring);
    spinners.push({ o: m, ax: 'z', sp: 0.25 });
  }
  // ── trees, rocks, bushes ───────────────────────────
  {
    const by = {};
    for (const o of OBS) if (o.c && (o.k === 'tree' || o.k === 'palm' || o.k === 'pine' || o.k === 'rock')) (by[o.k] = by[o.k] || []).push({ x: o.x, z: o.z, y: heightAt(o.x, o.z), r: R() * TAU, s: (o.s || 1) * (o.k === 'rock' ? 1.2 : 1) });
    for (const d of DECOR) (by[d.k] = by[d.k] || []).push({ x: d.x, z: d.z, y: heightAt(d.x, d.z) - (d.k === 'rock' ? 0.3 : 0), r: d.yaw, s: d.s });
    for (const k in by) scatter(treeGeo(k), by[k], k === 'flowers' || k === 'bush' ? inkThin : ink, k !== 'flowers');
  }
  // ── props (lamps, hydrants, cones, pins…) ──────────
  const propMesh = {},
    propSlot = [];
  {
    const by = {};
    PROPS.forEach((p, i) => {
      (by[p.k] = by[p.k] || []).push(i);
    });
    for (const k in by) {
      const list = by[k].map((i) => ({ x: PROPS[i].x, z: PROPS[i].z, y: heightAt(PROPS[i].x, PROPS[i].z), r: PROPS[i].yaw }));
      const m = scatter(propGeo(k), list, k === 'fencepost' || k === 'rail' ? inkThin : ink);
      propMesh[k] = m;
      by[k].forEach((pi, j) => (propSlot[pi] = j));
    }
  }
  const propAnim = new Map(); // i -> {t, vx, vy, vz, spin, ax}
  function propMatrix(i, x, y, z, rx, ry, rz, s = 1) {
    const p = PROPS[i];
    const m = propMesh[p.k];
    dmy.position.set(x, y, z);
    dmy.rotation.set(rx, ry, rz);
    dmy.scale.setScalar(s);
    dmy.updateMatrix();
    m.setMatrixAt(propSlot[i], dmy.matrix);
    m.instanceMatrix.needsUpdate = true;
  }
  // ── garages and arches ─────────────────────────────
  const garageObjs = GARAGES.map((g) => {
    const grp = new T.Group();
    grp.position.set(g.bx, heightAt(g.bx, g.bz), g.bz);
    grp.rotation.y = g.ax === 'x' ? (g.side < 0 ? 0 : Math.PI) : g.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(grp);
    const arch = new T.Group();
    arch.position.set(g.x, heightAt(g.x, g.z), g.z);
    arch.rotation.y = g.ax === 'x' ? Math.PI / 2 : 0;
    add(merge(archParts(ARCH_HW)), 0, 0, 0, ink, arch);
    scene.add(arch);
    return { g, grp, arch, lv: 0, pop: 0, shown: false };
  });
  function buildGarage(o, lv) {
    for (const c of [...o.grp.children]) {
      o.grp.remove(c);
      c.geometry?.dispose?.();
    }
    const { parts, h } = garageParts(lv, 20, 14);
    add(merge(parts), 0, 0, 0, ink, o.grp);
    const np = neonParts(lv, 20, 14, h);
    if (np.length) {
      const nm = new T.Mesh(merge(np), glowMat);
      o.grp.add(nm);
    }
    o.lv = lv;
    o.h = h;
  }
  // ── gates ──────────────────────────────────────────
  const gateObjs = GATES.map((g) => {
    const grp = new T.Group();
    grp.position.set(g.x, Math.max(0, heightAt(g.x, g.z)), g.z);
    grp.rotation.y = g.ax === 'x' ? Math.PI / 2 : 0;
    scene.add(grp);
    const P = gateParts(g.kind, GATE_HW);
    add(merge(P.fixed), 0, 0, 0, ink, grp);
    const moving = P.moving.map((M) => {
      const piv = new T.Group();
      piv.position.set(...M.pivot);
      grp.add(piv);
      add(merge(M.parts), 0, 0, 0, ink, piv);
      return { piv, M };
    });
    let lights = null;
    if (g.kind === 'tunnel') {
      const lp = [];
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (i / 8);
        lp.push(['ball', [-Math.cos(a) * (GATE_HW + 0.3), 3.6 + Math.sin(a) * 3.2, 3.25], [0.32, 0.32, 0.2], '#ffffff']);
      }
      lights = new T.Mesh(merge(lp), new T.MeshBasicMaterial({ color: '#555a66', vertexColors: true, toneMapped: false }));
      grp.add(lights);
    }
    return { g, grp, moving, lights, k: 0 };
  });
  // ── cars (instanced per kind × look) ───────────────
  const CAP_B = 48,
    CAP_F = 70;
  const carMesh = {};
  for (const k of KINDS)
    for (const fixed of [false, true]) {
      const g = carGeo(k, fixed);
      const n = fixed ? CAP_F : CAP_B;
      const m = new T.InstancedMesh(g, toy, n);
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      const o = new T.InstancedMesh(g, inkThin, n);
      o.instanceMatrix = m.instanceMatrix;
      o.frustumCulled = false;
      scene.add(m, o);
      carMesh[k + (fixed ? 1 : 0)] = { m, o, n: 0, cap: n };
    }
  function carPut(k, fixed, x, y, z, yaw, col, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1) {
    const C = carMesh[k + (fixed ? 1 : 0)];
    if (C.n >= C.cap) return;
    dmy.position.set(x, y, z);
    dmy.rotation.set(pitch, yaw, roll, 'YXZ');
    dmy.scale.set(sx, sy, sz);
    dmy.updateMatrix();
    C.m.setMatrixAt(C.n, dmy.matrix);
    C.m.setColorAt(C.n, col);
    C.n++;
  }
  const brokeCol = {};
  for (const k of KINDS) brokeCol[k] = new T.Color(KIND[k].col).lerp(new T.Color('#8a8078'), 0.5).multiplyScalar(0.92);
  const candy = CANDY.map((c) => new T.Color(c));
  // alerts, hazard lights, tow bars
  const ALN = 60;
  const alerts = new T.InstancedMesh(alertGeo(), toy, ALN);
  const alertInk = new T.InstancedMesh(alerts.geometry, inkThin, ALN);
  alertInk.instanceMatrix = alerts.instanceMatrix;
  alerts.frustumCulled = alertInk.frustumCulled = false;
  scene.add(alerts, alertInk);
  const HZN = 140;
  const hazard = new T.InstancedMesh(new T.SphereGeometry(0.2, 8, 6), new T.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false }), HZN);
  hazard.frustumCulled = false;
  scene.add(hazard);
  const BARN = 24;
  const bars = new T.InstancedMesh(towBarGeo(), toy, BARN);
  const barInk = new T.InstancedMesh(bars.geometry, inkThin, BARN);
  barInk.instanceMatrix = bars.instanceMatrix;
  bars.frustumCulled = barInk.frustumCulled = false;
  bars.castShadow = true;
  scene.add(bars, barInk);
  // ── the truck ──────────────────────────────────────
  const truck = new T.Group();
  scene.add(truck);
  const tBody = new T.Group();
  truck.add(tBody);
  let tWheels = [],
    tDriver = null,
    tHook = null,
    beacon = null,
    paintId = null,
    driverId = null;
  function buildTruck(pid, did) {
    // Wheels and ink outlines share geometry; dispose each owned geometry once.
    const oldGeometries = new Set();
    tBody.traverse(obj => { if (obj.isMesh) oldGeometries.add(obj.geometry); });
    tBody.clear();
    for (const geometry of oldGeometries) geometry.dispose();
    if (beacon) beacon.material.dispose();
    const g = truckGeos(PAINTS.find((p) => p.id === pid) || PAINTS[0]);
    add(g.body, 0, 0, 0, inkBig, tBody);
    tWheels = [[-1.12, 1.45], [1.12, 1.45], [-1.12, -1.75], [1.12, -1.75]].map(([x, z]) => add(g.wheel, x, 0.6, z, ink, tBody));
    tDriver = add(driverGeo(did), 0, 2.62, 0.75, ink, tBody);
    tHook = new T.Group();
    tHook.position.set(0, 2.55, -3.0);
    add(hookGeo(), 0, 0, 0, inkThin, tHook);
    tBody.add(tHook);
    beacon = new T.Mesh(merge([['ball', [-0.5, 0, 0], [0.24, 0.2, 0.24], '#ff7a2a'], ['ball', [0.5, 0, 0], [0.24, 0.2, 0.24], '#ffd23f']]), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    beacon.position.set(0, 2.86, 0.9);
    tBody.add(beacon);
    paintId = pid;
    driverId = did;
  }
  // a soft blob shadow under the truck so it always reads
  const blob = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshBasicMaterial({ color: '#203040', transparent: true, opacity: 0.22, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(1.9, 3.3, 1);
  scene.add(blob);
  // guide arrow
  const arrow = add(arrowGeo(), 0, 0, 0, inkThin, scene, false, new T.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false }));
  arrow.visible = false;
  let goal = null;

  // ── particles, puffs, coins, rain ───────────────────
  const PN = 600;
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
  const FN = 140;
  const puffs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.85, depthWrite: false }), FN);
  puffs.instanceColor = new T.InstancedBufferAttribute(new Float32Array(FN * 3), 3);
  puffs.frustumCulled = false;
  scene.add(puffs);
  const F = Array.from({ length: FN }, () => ({ life: 0 }));
  let fi = 0;
  function puff(x, y, z, col = '#9aa0a8', s = 0.6, vy = 1.4, life = 1.4, vx = 0, vz = 0) {
    const p = F[fi];
    fi = (fi + 1) % FN;
    Object.assign(p, { x, y, z, vx: vx + (Math.random() - 0.5) * 0.5, vz: vz + (Math.random() - 0.5) * 0.5, vy, life, max: life, s, c: col });
  }
  const CN = 120;
  const coins = new T.InstancedMesh(merge([['cyl', [0, 0, 0], [0.45, 0.12, 0.45], '#ffd23f', [Math.PI / 2, 0, 0]], ['cyl', [0, 0, 0], [0.3, 0.14, 0.3], '#ffb020', [Math.PI / 2, 0, 0]]]), toy, CN);
  coins.frustumCulled = false;
  scene.add(coins);
  const CO = Array.from({ length: CN }, () => ({ life: 0 }));
  let ci = 0;
  function coinFountain(x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const b = CO[ci];
      ci = (ci + 1) % CN;
      const a = Math.random() * TAU,
        sp = 1.5 + Math.random() * 3;
      Object.assign(b, { x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 8 + Math.random() * 6, life: 1.3 + Math.random() * 0.5, delay: i * 0.03, r: Math.random() * 6 });
      b.max = b.life;
    }
  }
  const RN = 420;
  const rain = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.9, 0.035), new T.MeshBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0.55, depthWrite: false }), RN);
  rain.frustumCulled = false;
  scene.add(rain);
  const rseed = Array.from({ length: RN }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()]);
  const sprays = []; // hydrants gushing
  // ── tilt-shift post ────────────────────────────────
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.4 }, uBand: { value: 0.3 }, uMax: { value: 2.0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.9 : (uFocus - vUv.y) * 0.8;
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
        vec3 col = c.rgb * mix(0.86, 1.0, v);
        col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.1);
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
  const cam = { x: START.x, z: START.z, y: 0, d: 30, yaw: START.yaw + Math.PI, shake: 0, focus: null, focusT: 0, userT: 0 };
  const disp = { x: START.x, y: 0, z: START.z, yaw: START.yaw, roll: 0, pitch: 0, squash: 0, wheel: 0 };
  const punch = new Map(); // car id → time of a clank (scale punch)
  let flying = []; // cars zipping into the garage
  let parade = null; // repaired cars driving off in a line
  let aspectK = true;
  let delivStart = 0,
    tNow = 0,
    puffT = 0;
  function snap(s) {
    const Tk = s.truck;
    disp.x = Tk.x;
    disp.z = Tk.z;
    disp.yaw = Tk.yaw;
    cam.x = Tk.x;
    cam.z = Tk.z;
    cam.yaw = Tk.yaw + Math.PI;
    cam.d = 54 + Math.min(36, s.chain.length * 1.9);
    for (let i = 0; i < PROPS.length; i++) restoreProp(i, s.props[i] > 0);
    for (const o of garageObjs) o.shown = false;
    for (const go of gateObjs) go.k = gateOpen(s, go.g) ? 1 : 0;
  }
  function restoreProp(i, down) {
    const p = PROPS[i];
    const y = heightAt(p.x, p.z);
    propAnim.delete(i);
    if (!down) propMatrix(i, p.x, y, p.z, 0, p.yaw, 0, 1);
    else if (PROP_K[p.k].soft) propMatrix(i, p.x, y - 5, p.z, 0, 0, 0, 0.001);
    else propMatrix(i, p.x, y + 0.2, p.z, Math.PI / 2, p.yaw, 0, 1);
  }

  // ── update ─────────────────────────────────────────
  function update(s, dt) {
    tNow += dt;
    shared.uTime.value += dt;
    const Tk = s.truck;
    const rk = s.rain.k;
    uWet.value = rk;
    // truck
    if (paintId !== s.paint || driverId !== s.driver) buildTruck(s.paint, s.driver);
    disp.x = Tk.x;
    disp.z = Tk.z;
    disp.y = surfY(s, Tk.x, Tk.z);
    disp.yaw = Tk.yaw;
    const lat = clamp(Tk.yr * Tk.v * 0.012, -0.16, 0.16);
    disp.roll += (-lat - disp.roll) * Math.min(1, dt * 6);
    disp.squash = Math.max(0, disp.squash - dt * 3);
    truck.position.set(disp.x, disp.y, disp.z);
    truck.rotation.set(0, Tk.yaw + Tk.spin, 0);
    tBody.rotation.set(0, 0, disp.roll);
    const sq = 1 + Math.sin(disp.squash * 18) * disp.squash * 0.12;
    tBody.scale.set(2 - sq, sq, 2 - sq);
    tBody.position.y = Math.abs(Math.sin(tNow * 14)) * 0.04 * Math.min(1, Tk.v / 6);
    disp.wheel += (Tk.v * dt) / 0.6;
    for (const w of tWheels) w.rotation.x = disp.wheel;
    if (tDriver) {
      tDriver.rotation.y = Math.sin(tNow * 1.3) * 0.25 + (Tk.stun > 0 ? tNow * 20 : 0);
      tDriver.position.y = 2.62 + Math.abs(Math.sin(tNow * 9)) * 0.06 * Math.min(1, Tk.v / 5);
    }
    if (tHook) tHook.rotation.x = Math.sin(tNow * 3) * 0.15 + clamp(-Tk.v * 0.02, -0.4, 0);
    if (beacon) beacon.visible = s.chain.length > 0 ? Math.sin(tNow * 12) > -0.3 : Math.sin(tNow * 4) > 0.6;
    blob.position.set(disp.x, disp.y + 0.05, disp.z);
    blob.rotation.z = -Tk.yaw;
    // ── cars ──
    for (const k in carMesh) carMesh[k].n = 0;
    let an = 0,
      hn = 0,
      bn = 0;
    const blink = Math.sin(tNow * 7) > 0;
    const camYaw = cam.yaw;
    const putAlert = (x, y, z, ph) => {
      if (an >= ALN) return;
      dmy.position.set(x, y + Math.sin(tNow * 3 + ph) * 0.25, z);
      dmy.rotation.set(0, camYaw, Math.sin(tNow * 4 + ph) * 0.12);
      dmy.scale.setScalar(1 + Math.max(0, Math.sin(tNow * 3 + ph)) * 0.1);
      dmy.updateMatrix();
      alerts.setMatrixAt(an++, dmy.matrix);
    };
    const putHaz = (x, y, z, yaw, len, wid) => {
      if (!blink || hn + 2 > HZN) return;
      for (const sx of [-1, 1]) {
        const lx = sx * (wid / 2 - 0.25),
          lz = -len / 2 + 0.15;
        dmy.position.set(x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, y + 0.85, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.setScalar(1);
        dmy.updateMatrix();
        hazard.setMatrixAt(hn++, dmy.matrix);
      }
    };
    // the chain
    s.chain.forEach((L, i) => {
      const K = KIND[L.k];
      let y = surfY(s, L.x, L.z);
      const hop = L.pull < 1 ? Math.sin(L.pull * Math.PI) * 2.2 : 0;
      const pt = punch.get(L.id);
      let sc = 1;
      if (pt != null) {
        const a = tNow - pt;
        if (a < 0.5) sc = 1 + Math.sin(a * 20) * (0.5 - a) * 0.4;
        else punch.delete(L.id);
      }
      const sway = Math.sin(tNow * 9 + i) * 0.03 * Math.min(1, Math.hypot(L.vx, L.vz) / 6);
      const lat = clamp(((L.vx * Math.cos(L.yaw) - L.vz * Math.sin(L.yaw)) * 0.025), -0.2, 0.2);
      carPut(L.k, false, L.x, y + hop, L.z, L.yaw, brokeCol[L.k], -0.03, lat + sway, sc, 2 - sc, sc);
      putHaz(L.x, y + hop, L.z, L.yaw, K.len, K.wid);
      // tow bar from the anchor to this car's nose
      if (bn < BARN) {
        const nx = L.x + Math.sin(L.yaw) * (K.len / 2 - 0.1),
          nz = L.z + Math.cos(L.yaw) * (K.len / 2 - 0.1);
        const dx = L.ax - nx,
          dz = L.az - nz,
          dl = Math.hypot(dx, dz);
        const by = (surfY(s, nx, nz) + surfY(s, L.ax, L.az)) / 2 + 0.62 + hop * 0.5;
        dmy.position.set(nx, by, nz);
        dmy.rotation.set(0, Math.atan2(dx, dz), 0);
        dmy.scale.set(1, 1, Math.max(0.1, dl));
        dmy.updateMatrix();
        bars.setMatrixAt(bn++, dmy.matrix);
      }
    });
    // broken cars lying about: sad sway, "!" bubble, smoke now and then
    puffT -= dt;
    const doPuff = puffT <= 0;
    if (doPuff) puffT = 0.25;
    for (const c of s.cars) {
      const K = KIND[c.k];
      const d = Math.abs(c.x - disp.x) + Math.abs(c.z - disp.z);
      if (d > 190) continue;
      const y = surfY(s, c.x, c.z);
      const moving = Math.hypot(c.vx, c.vz) > 0.3;
      const pt = punch.get(c.id);
      let sy = 1;
      if (pt != null) {
        const a = tNow - pt;
        if (a < 0.6) sy = 1 + Math.sin(a * 22) * (0.6 - a) * 0.5;
      }
      carPut(c.k, false, c.x, y, c.z, c.yaw, brokeCol[c.k], 0.04 + Math.sin(tNow * 2 + c.id) * 0.02, moving ? Math.sin(tNow * 20) * 0.05 : 0.05, 1, sy, 1);
      putHaz(c.x, y, c.z, c.yaw, K.len, K.wid);
      if (c.cool <= 0) putAlert(c.x, y + 3.2 + (c.k === 'bus' || c.k === 'icecream' || c.k === 'bumper' ? 1.3 : 0), c.z, c.id);
      if (doPuff && d < 90 && Math.random() < 0.18) {
        const fx = c.x + Math.sin(c.yaw) * K.len * 0.35,
          fz = c.z + Math.cos(c.yaw) * K.len * 0.35;
        puff(fx, y + 1.5, fz, '#8a9098', 0.45 + Math.random() * 0.25, 1.6, 1.6);
      }
    }
    // cars zipping into the garage
    if (s.deliv) {
      const D = s.deliv;
      const g = GARAGES[D.g];
      const dirX = Math.sin(garageObjs[D.g].grp.rotation.y),
        dirZ = Math.cos(garageObjs[D.g].grp.rotation.y);
      const doorX = g.bx + dirX * 5 - dirZ * 3.5 * (parade ? parade.ft : 1),
        doorZ = g.bz + dirZ * 5 + dirX * 3.5 * (parade ? parade.ft : 1);
      for (const f of flying) {
        if (f.done) continue;
        const t0 = Math.max(0, f.at - 0.5);
        const u = clamp((D.t - t0) / (f.at - t0), 0, 1);
        if (D.t >= f.at) {
          f.done = true;
          continue;
        }
        const e = u * u * (3 - 2 * u);
        // quadratic: start → arch → door
        const a1x = f.x + (g.x - f.x) * e,
          a1z = f.z + (g.z - f.z) * e;
        const a2x = g.x + (doorX - g.x) * e,
          a2z = g.z + (doorZ - g.z) * e;
        const x = a1x + (a2x - a1x) * e,
          z = a1z + (a2z - a1z) * e;
        const yaw = Math.atan2(a2x - a1x, a2z - a1z) || f.yaw;
        const hop = Math.sin(u * Math.PI) * 1.6;
        carPut(f.k, false, x, surfY(s, x, z) + hop, z, u > 0.02 ? yaw : f.yaw, brokeCol[f.k], 0, 0, 1 - e * 0.25, 1 - e * 0.25, 1 - e * 0.25);
      }
    } else if (flying.length) flying = [];
    // the parade: repaired cars pop out of the bay one by one and drive off in a neat line
    if (parade) {
      const Pd = parade;
      const last = Pd.cars[Pd.cars.length - 1];
      if (Pd.queue.length && (!last || (last.t > 0.35 && last.u >= (KIND[last.k].len + KIND[Pd.queue[0].k].len) / 2 + 2.2))) {
        const q = Pd.queue.shift();
        Pd.cars.push({ ...q, u: 0, t: 0 });
        const [x0, z0] = Pd.pts[0];
        burst(x0, 2.2, z0, ['#ff5a6a', '#ffd23f', '#5cc94a', '#4ab0ff', '#c86ad8', '#ffffff'], 16, 5, 0.22, 7, 4);
        for (let k = 0; k < 3; k++) puff(x0 + (Math.random() - 0.5) * 2, 1.2, z0 + (Math.random() - 0.5) * 2, '#ffffff', 0.7, 1.5, 0.7);
      }
      for (let i = Pd.cars.length - 1; i >= 0; i--) {
        const d = Pd.cars[i];
        d.t += dt;
        // pop (scale + white flash to candy), then roll along the path
        if (d.t > 0.35) d.u += Math.min(11, (d.t - 0.35) * 16) * dt;
        let u = d.u,
          j = 0;
        while (j < Pd.seg.length - 1 && u > Pd.seg[j]) u -= Pd.seg[j++];
        const a = Pd.pts[j],
          b = Pd.pts[j + 1];
        const f = Math.min(1, u / Pd.seg[j]);
        const x = a[0] + (b[0] - a[0]) * f,
          z = a[1] + (b[1] - a[1]) * f;
        const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        const pop = d.t < 0.35 ? Math.sin((d.t / 0.35) * Math.PI * 0.5) * (1 + 0.25 * Math.sin((d.t / 0.35) * Math.PI)) : 1;
        const out = d.u > Pd.total - 10 ? Math.max(0, (Pd.total - d.u) / 10) : 1;
        const sc = Math.max(0.001, pop * out);
        const col = d.t < 0.5 ? cc.copy(d.col).lerp(c2.set('#ffffff'), 1 - d.t / 0.5) : d.col;
        const hop = d.t > 0.35 ? Math.abs(Math.sin(d.t * 10)) * 0.25 : 0;
        carPut(d.k, true, x, surfY(s, x, z) + hop, z, yaw, col, 0, 0, sc, sc * (1 + 0.08 * Math.sin(d.t * 16)), sc);
        if (d.t < 1.2 && Math.random() < dt * 8) burst(x, 2, z, ['#ffffff', '#fff6a8', '#ffb3d6', '#9fe8ff'], 2, 1.5, 0.18, 2, 1.5);
        if (d.u >= Pd.total) Pd.cars.splice(i, 1);
      }
      if (!Pd.queue.length && !Pd.cars.length && !s.deliv) parade = null;
    }
    // traffic and parked cars
    for (const c of s.traffic) {
      if (Math.abs(c.x - disp.x) + Math.abs(c.z - disp.z) > 200) continue;
      const hop = Math.abs(Math.sin(tNow * 8 + c.id)) * 0.05 * Math.min(1, (c.cur || 0) / 3);
      carPut(c.k, true, c.x, surfY(s, c.x, c.z) + hop, c.z, c.yaw, candy[c.col % candy.length]);
    }
    for (const p of parkedList(s)) {
      if (Math.abs(p.x - disp.x) + Math.abs(p.z - disp.z) > 200) continue;
      carPut(p.k, true, p.x, surfY(s, p.x, p.z), p.z, p.yaw, candy[p.col % candy.length]);
    }
    for (const k in carMesh) {
      const C = carMesh[k];
      C.m.count = C.o.count = C.n;
      C.m.instanceMatrix.needsUpdate = true;
      if (C.m.instanceColor) C.m.instanceColor.needsUpdate = true;
    }
    alerts.count = alertInk.count = an;
    alerts.instanceMatrix.needsUpdate = true;
    hazard.count = hn;
    hazard.instanceMatrix.needsUpdate = true;
    bars.count = barInk.count = bn;
    bars.instanceMatrix.needsUpdate = true;
    // ── props flying / falling ──
    for (const [i, a] of propAnim) {
      const p = PROPS[i];
      a.t += dt;
      const y0 = heightAt(p.x, p.z);
      if (a.soft) {
        a.x += a.vx * dt;
        a.z += a.vz * dt;
        a.y += a.vy * dt;
        a.vy -= 22 * dt;
        if (a.y < y0 + 0.3 && a.vy < 0) {
          a.y = y0 + 0.3;
          a.vy *= -0.4;
          a.vx *= 0.6;
          a.vz *= 0.6;
        }
        a.rx += a.spin * dt;
        const sc = a.t > 2.2 ? Math.max(0.001, 1 - (a.t - 2.2) / 0.5) : 1;
        propMatrix(i, a.x, a.y, a.z, a.rx, p.yaw + a.t * 2, a.rx * 0.5, sc);
        if (a.t > 2.7) {
          propAnim.delete(i);
          propMatrix(i, p.x, y0 - 5, p.z, 0, 0, 0, 0.001);
        }
      } else {
        const u = Math.min(1, a.t / 0.45);
        const fall = (Math.PI / 2) * (u * u) + (u >= 1 ? Math.sin(a.t * 14) * Math.max(0, 0.7 - a.t) * 0.12 : 0);
        dmy.rotation.set(0, 0, 0);
        // tip over away from the hit
        const ax = Math.cos(a.dir),
          az = -Math.sin(a.dir);
        const q = new T.Quaternion().setFromAxisAngle(v3.set(ax, 0, az), fall);
        dmy.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(v3.set(0, 1, 0), p.yaw));
        dmy.position.set(p.x, y0, p.z);
        dmy.scale.setScalar(1);
        dmy.updateMatrix();
        propMesh[p.k].setMatrixAt(propSlot[i], dmy.matrix);
        propMesh[p.k].instanceMatrix.needsUpdate = true;
        if (a.t > 1) propAnim.delete(i);
      }
    }
    for (let i = sprays.length - 1; i >= 0; i--) {
      const sp = sprays[i];
      sp.t -= dt;
      if (Math.random() < dt * 30) burst(sp.x, sp.y + 0.8, sp.z, ['#bfefff', '#ffffff', '#7fd8ff'], 2, 1.2, 0.16, 9, 7);
      if (sp.t <= 0) sprays.splice(i, 1);
    }
    // ── garages: appear, level up ──
    for (const o of garageObjs) {
      const want = s.unl[o.g.d];
      if (want && (!o.shown || o.lv !== s.lvl)) {
        buildGarage(o, Math.max(1, s.lvl));
        if (!o.shown) o.pop = 1;
        o.shown = true;
      }
      o.grp.visible = o.arch.visible = want;
      if (o.pop > 0) {
        o.pop = Math.max(0, o.pop - dt * 1.6);
        const k = 1 - o.pop;
        const e = 1 + Math.sin(k * Math.PI * 2.5) * o.pop * 0.3;
        o.grp.scale.set(e, Math.min(1, k * 1.3) * e, e);
      } else o.grp.scale.setScalar(1);
      // the arch pulses when you are carrying a chain
      const pul = s.chain.length && want ? 1 + Math.max(0, Math.sin(tNow * 5)) * 0.04 : 1;
      o.arch.scale.set(1, pul, 1);
    }
    // ── gates open with a flourish ──
    for (const go of gateObjs) {
      const target = gateOpen(s, go.g) ? 1 : 0;
      go.k += (target - go.k) * Math.min(1, dt * 2.2);
      const k = go.k;
      for (const { piv, M } of go.moving) {
        if (M.drop) {
          piv.position.y = M.pivot[1] - k * 3;
          piv.scale.setScalar(Math.max(0.001, 1 - k));
        } else if (M.tilt) piv.rotation.x = -(1 - k) * 1.2;
        else piv.rotation.set(M.open[0] * k, M.open[1] * k, M.open[2] * k);
      }
      if (go.lights) go.lights.material.color.set(target ? (Math.sin(tNow * 3) > -0.6 ? '#fff0a0' : '#ffd23f') : '#4a4f5a');
    }
    for (const sp of spinners) sp.o.rotation.z += sp.sp * dt;
    // ── particles ──
    for (let i = 0; i < PN; i++) {
      const p = P[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const k = Math.max(0, p.life / p.max);
        dmy.position.set(p.x, p.y, p.z);
        dmy.rotation.set(p.x, p.z, 0);
        dmy.scale.setScalar(p.s * (0.3 + 0.7 * k));
        dmy.updateMatrix();
        parts.setMatrixAt(i, dmy.matrix);
        parts.setColorAt(i, cc.set(p.c));
      } else {
        dmy.scale.setScalar(0);
        dmy.updateMatrix();
        parts.setMatrixAt(i, dmy.matrix);
      }
    }
    parts.instanceMatrix.needsUpdate = true;
    parts.instanceColor.needsUpdate = true;
    for (let i = 0; i < FN; i++) {
      const p = F[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy *= Math.exp(-dt * 0.8);
        const k = Math.max(0, p.life / p.max);
        dmy.position.set(p.x, p.y, p.z);
        dmy.rotation.set(0, 0, 0);
        dmy.scale.setScalar(p.s * (1.6 - k * 0.8) * Math.min(1, k * 3));
        dmy.updateMatrix();
        puffs.setMatrixAt(i, dmy.matrix);
        puffs.setColorAt(i, cc.set(p.c));
      } else {
        dmy.scale.setScalar(0);
        dmy.updateMatrix();
        puffs.setMatrixAt(i, dmy.matrix);
      }
    }
    puffs.instanceMatrix.needsUpdate = true;
    puffs.instanceColor.needsUpdate = true;
    for (let i = 0; i < CN; i++) {
      const b = CO[i];
      if (b.life > 0) {
        if (b.delay > 0) {
          b.delay -= dt;
          dmy.scale.setScalar(0);
        } else {
          b.life -= dt;
          b.vy -= 22 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          const gy = heightAt(b.x, b.z) + 0.3;
          if (b.y < gy) (b.y = gy), (b.vy *= -0.45), (b.vx *= 0.7), (b.vz *= 0.7);
          b.r += dt * 9;
          dmy.position.set(b.x, b.y, b.z);
          dmy.rotation.set(0, b.r, 0);
          dmy.scale.setScalar(Math.min(1, (b.life / b.max) * 3));
        }
      } else dmy.scale.setScalar(0);
      dmy.updateMatrix();
      coins.setMatrixAt(i, dmy.matrix);
    }
    coins.instanceMatrix.needsUpdate = true;
    // drift smoke from the back wheels
    if (Tk.drift && Tk.v > 5 && Math.random() < dt * 30) {
      for (const sx of [-1, 1]) {
        const x = disp.x + Math.cos(Tk.yaw) * sx * 1.1 - Math.sin(Tk.yaw) * 1.8,
          z = disp.z - Math.sin(Tk.yaw) * sx * 1.1 - Math.cos(Tk.yaw) * 1.8;
        puff(x, disp.y + 0.4, z, '#ffffff', 0.5, 0.8, 0.8);
      }
    }
    if (Tk.boost > 0 && Math.random() < dt * 40) burst(disp.x - Math.sin(Tk.yaw) * 2.8, disp.y + 0.8, disp.z - Math.cos(Tk.yaw) * 2.8, ['#ffd23f', '#ff8a3d', '#ffffff'], 2, 2, 0.2, 2, 1);
    // rain
    rain.visible = rk > 0.02;
    if (rain.visible) {
      for (let i = 0; i < RN; i++) {
        const r = rseed[i];
        const fall = (shared.uTime.value * 22 + r[2] * 40) % 40;
        dmy.position.set(cam.x + r[0] * 46, 34 - fall, cam.z + r[1] * 46);
        dmy.rotation.set(0.15, 0, 0.1);
        dmy.scale.setScalar(i < RN * rk ? 1 : 0);
        dmy.updateMatrix();
        rain.setMatrixAt(i, dmy.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
    }
    // guide arrow: on the ground near the truck, pointing at the goal
    if (goal && !s.deliv) {
      const dx = goal.x - disp.x,
        dz = goal.z - disp.z,
        dd = Math.hypot(dx, dz);
      arrow.visible = dd > 12;
      const a = Math.atan2(dx, dz);
      const r = 5.2 + Math.sin(tNow * 5) * 0.35;
      arrow.position.set(disp.x + Math.sin(a) * r, disp.y + 0.6, disp.z + Math.cos(a) * r);
      arrow.rotation.set(0, a, 0);
      arrow.material.color.set(goal.col);
      arrow.scale.setScalar(goal.big ? 1.4 : 1.1);
    } else arrow.visible = false;
    // ── camera: behind-above, lags the turn, pulls out as the chain grows ──
    const spd = Tk.v;
    cam.userT -= dt;
    if (Tk.stun <= 0 && spd > 1.5 && cam.userT <= 0) {
      const want = Tk.yaw + Math.PI;
      const dd = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
      cam.yaw += dd * (1 - Math.exp(-dt * 0.85)) * Math.min(1, spd / 7);
    }
    const n = s.chain.length;
    let wantD = (aspectK ? 54 : 38) + Math.min(36, n * 1.9) + spd * 0.5;
    // look a little ahead, and a little toward the tail so you can see it swing
    let tx = 0,
      tz = 0;
    if (n) {
      const L = s.chain[Math.min(n - 1, Math.floor(n * 0.7))];
      const kk = n >= 6 ? 0.38 : 0.25;
      tx = (L.x - disp.x) * kk;
      tz = (L.z - disp.z) * kk;
    }
    let fx0 = disp.x + Math.sin(Tk.yaw) * (2 + spd * 0.3) + tx,
      fz0 = disp.z + Math.cos(Tk.yaw) * (2 + spd * 0.3) + tz;
    if (s.deliv) {
      const g = GARAGES[s.deliv.g];
      fx0 = (fx0 + g.x) / 2;
      fz0 = (fz0 + g.z) / 2;
      wantD = Math.max(wantD, 46);
    }
    if (cam.focus) {
      cam.focusT -= dt;
      fx0 = cam.focus.x;
      fz0 = cam.focus.z;
      wantD = cam.focus.d || 34;
      if (cam.focusT <= 0) cam.focus = null;
    }
    cam.d += (wantD - cam.d) * (1 - Math.exp(-dt * 1.4));
    const kc = 1 - Math.exp(-dt * (cam.focus ? 2.5 : 5));
    cam.x += (fx0 - cam.x) * kc;
    cam.z += (fz0 - cam.z) * kc;
    cam.y += (disp.y - cam.y) * kc;
    cam.shake = Math.max(0, cam.shake - dt * 2.4);
    const sh = cam.shake * cam.shake;
    const pitch = 0.92;
    camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(pitch) * cam.d + (Math.random() - 0.5) * sh, cam.y + Math.sin(pitch) * cam.d + (Math.random() - 0.5) * sh, cam.z + Math.cos(cam.yaw) * Math.cos(pitch) * cam.d);
    camera.lookAt(cam.x, cam.y + 0.5, cam.z);
    const sr = Math.max(55, cam.d * 1.5);
    Object.assign(sun.shadow.camera, { left: -sr, right: sr, top: sr, bottom: -sr });
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.copy(SUN_DIR).multiplyScalar(110).add(v3.set(cam.x, 0, cam.z));
    sun.target.position.set(cam.x, 0, cam.z);
    rim.position.set(cam.x - Math.sin(cam.yaw) * 80 + 30, 45, cam.z - Math.cos(cam.yaw) * 80);
    rim.target.position.set(cam.x, 0, cam.z);
    scene.background.set('#9fdcff').lerp(cc.set('#8aa4b8'), rk * 0.7);
    scene.fog.color.copy(scene.background);
    sun.intensity = 3.4 * (1 - rk * 0.45);
    hemi.intensity = 0.4 + rk * 0.12;
    v3.set(disp.x, disp.y, disp.z).project(camera);
    postMat.uniforms.uFocus.value += (clamp(v3.y * 0.5 + 0.5, 0.25, 0.65) - postMat.uniforms.uFocus.value) * Math.min(1, dt * 5);
  }

  // ── events → effects ───────────────────────────────
  function fx(e, s) {
    const Tk = s.truck;
    switch (e.k) {
      case 'hook':
        punch.set(e.id, tNow);
        burst(e.x, 1.6, e.z, ['#ffd23f', '#ffffff', '#ff8a3d'], 10, 4, 0.18, 9, 3);
        disp.squash = 0.6;
        break;
      case 'snap':
        burst(e.x, 1.2, e.z, ['#ffd23f', '#ffffff', '#ff6a3d', '#3a4452'], 18, 7, 0.2, 12, 4);
        for (const id of e.ids) punch.set(id, tNow);
        cam.shake = Math.max(cam.shake, 1.0);
        break;
      case 'tangle':
        for (let i = 0; i < 3; i++) burst(Tk.x, 4 + i * 0.4, Tk.z, ['#ffd23f', '#ffffff', '#ff8fb8'], 10, 5, 0.22, 0, 1);
        for (const id of e.ids) punch.set(id, tNow);
        cam.shake = Math.max(cam.shake, 1.2);
        break;
      case 'knock': {
        const p = PROPS[e.i];
        const sp = Math.hypot(e.vx, e.vz) || 1;
        const y0 = heightAt(p.x, p.z);
        if (PROP_K[p.k].soft) {
          propAnim.set(e.i, { soft: true, t: 0, x: p.x, y: y0, z: p.z, vx: (e.vx / sp) * (6 + sp * 0.5) + (Math.random() - 0.5) * 3, vz: (e.vz / sp) * (6 + sp * 0.5) + (Math.random() - 0.5) * 3, vy: 7 + Math.random() * 4, spin: 8 + Math.random() * 8, rx: 0 });
          burst(p.x, y0 + 1, p.z, ['#ffffff', '#ffd23f'], 6, 3, 0.15, 9, 2);
        } else {
          propAnim.set(e.i, { soft: false, t: 0, dir: Math.atan2(e.vx, e.vz) });
          burst(p.x, y0 + 1.5, p.z, ['#ffffff', '#c8d0d8', '#ffd23f'], 8, 4, 0.16, 9, 3);
          if (p.k === 'hydrant') sprays.push({ x: p.x, y: y0, z: p.z, t: 5 });
        }
        break;
      }
      case 'propBack': {
        const p = PROPS[e.i];
        restoreProp(e.i, false);
        burst(p.x, heightAt(p.x, p.z) + 0.6, p.z, ['#ffffff', '#b8ffb0'], 5, 2, 0.14, 6, 2);
        break;
      }
      case 'deliver': {
        delivStart = tNow;
        flying = e.list.map((it) => ({ ...it, done: false }));
        const g = GARAGES[e.g];
        {
          // the parade leaves the way the truck came in, in the lane on the garage's side
          const ry = garageObjs[e.g].grp.rotation.y;
          const fx = Math.sin(ry),
            fz = Math.cos(ry); // building faces the road
          const ax = g.ax === 'x' ? 1 : 0,
            az = g.ax === 'x' ? 0 : 1;
          const tv = s.truck.vx * ax + s.truck.vz * az;
          const sg = tv >= 0 ? -1 : 1;
          const tx = Math.cos(ry),
            tz = -Math.sin(ry); // along the facade
          const ft = Math.sign(tx * ax * sg + tz * az * sg) || 1;
          const p0 = [g.bx + fx * 8.6 + tx * ft * 3.5, g.bz + fz * 8.6 + tz * ft * 3.5];
          const p1 = [g.x + ax * sg * 12 - fx * 3.4, g.z + az * sg * 12 - fz * 3.4];
          const p2 = [p1[0] + ax * sg * 70, p1[1] + az * sg * 70];
          const pts = [p0, p1, p2];
          const seg = [Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), 70];
          if (parade) parade.queue.length = 0;
          parade = { pts, seg, total: seg[0] + seg[1], queue: [], cars: parade ? parade.cars : [], ft };
        }
        burst(g.x, 4, g.z, ['#ffd23f', '#ffffff'], 16, 6, 0.2, 9, 4);
        break;
      }
      case 'repair': {
        const g = GARAGES[e.g];
        const o = garageObjs[e.g];
        const ry = o.grp.rotation.y;
        const dx = Math.sin(ry),
          dz = Math.cos(ry);
        // out of the shop door, then off down the road
        const along = g.ax === 'x' ? [1, 0] : [0, 1];
        void along;
        if (parade) parade.queue.push({ k: e.kind, col: candy[(s.delivered + 3) % candy.length].clone() });
        burst(g.bx + dx * 7.5, 4.5, g.bz + dz * 7.5, ['#ffffff', '#fff6a8'], 6, 3, 0.18, 6, 3);
        coinFountain(g.x, 3, g.z, Math.min(8, 2 + Math.round(e.got / 12)));
        break;
      }
      case 'delivEnd': {
        const g = GARAGES[e.g];
        if (e.bonus) for (let i = 0; i < 4; i++) burst(g.x, 6 + i, g.z, ['#ff5a6a', '#ffd23f', '#5cc94a', '#4ab0ff', '#c86ad8'], 22, 9, 0.28, 8, 7);
        break;
      }
      case 'unlock': {
        const go = gateObjs.find((o) => o.g.b === e.i || o.g.a === e.i);
        if (go) burst(go.g.x, 6, go.g.z, ['#ff5a6a', '#ffd23f', '#5cc94a', '#4ab0ff', '#ffffff'], 40, 10, 0.3, 8, 8);
        break;
      }
      case 'garageUp':
        for (const o of garageObjs) if (o.shown) o.pop = 1;
        break;
      case 'bump':
        burst(e.x, 1, e.z, ['#ffffff', '#e8dcc8'], 6, 3, 0.2, 6, 2);
        cam.shake = Math.max(cam.shake, Math.min(0.8, e.v * 0.08));
        disp.squash = 0.5;
        break;
      case 'scrape':
        burst(e.x, 0.8, e.z, ['#ffd23f', '#ffffff'], 4, 3, 0.12, 10, 2);
        break;
      case 'breakdown':
        for (let i = 0; i < 5; i++) puff(e.x + (Math.random() - 0.5) * 2, 1.5, e.z + (Math.random() - 0.5) * 2, '#c8ccd2', 0.9, 2, 1.6);
        punch.set(e.id, tNow);
        break;
      case 'boost':
        burst(Tk.x, 1, Tk.z, ['#ffd23f', '#ff8a3d', '#ffffff'], 12, 5, 0.2, 6, 2);
        break;
      case 'honked':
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
    postMat.uniforms.uMax.value = 2.0 * pr;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.75 ? 50 : 40;
    aspectK = camera.aspect < 0.75;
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
    get camD() {
      return cam.d;
    },
    stats() {
      return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    },
  };
}
