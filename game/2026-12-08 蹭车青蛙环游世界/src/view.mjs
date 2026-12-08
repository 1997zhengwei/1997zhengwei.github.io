// Frog Hitchhike — the 3D world. Loopit look standard: NeutralToneMapping 1.09,
// procedural clear-sky / warm-ground IBL, warm 3/4 key + sky fill + cool rim,
// contact-crisp soft shadows, micro-gloss toy materials, clean solid big surfaces.
import * as T from 'three';
import { RIDES, STOPS, POND, ISLAND, MOUNT, PIERS, LAND_Y, SCENERY, CLOUDS, HIDDEN, BOXES, CYLS, height, pathAt, coastZ, clamp, smooth } from './world.mjs';
import { seatPos, BUGS, bugActive, bestTarget, isNight, HATS, MOVE, PRED } from './rules.mjs';
import { geometry, toyMaterial, outlineMaterial, merge, bugGeometry, TINT } from './models.mjs';

const TAU = Math.PI * 2;
const SUN_DIR = new T.Vector3(-50, 44, 18).normalize();
const FLAP = { pigeon: 9, gull: 6, eagle: 3.5, geese: 5, turtle: 2.2 };
const TINTS = { cyclist: ['#ff5a5a', '#3d7bff', '#7ee08a'], forklift: ['#4fc3ff', '#ff8a3d'] };

const SOFT_TAG = '/* FH_SOFT */';
function installSoftShadows() {
  const chunk = T.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes(SOFT_TAG)) return;
  const start = chunk.indexOf('float getShadow(');
  const end = chunk.indexOf('vec2 cubeToUV(');
  if (start < 0 || end < 0) return;
  const body = `${SOFT_TAG}
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    float shadow = 1.0;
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
      shadow = lit / w;
      return mix( 1.0, shadow, shadowIntensity * ( 1.0 - smoothstep( 0.1, 1.0, pen ) * 0.3 ) );
    }
    return 1.0;
  }
  `;
  T.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + body + chunk.slice(end);
}

const SKY_V = 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }';
const SKY_F = `uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vDir;
  void main(){ float h = clamp(vDir.y, 0.0, 1.0); gl_FragColor = vec4(mix(uHorizon, uTop, pow(h, 0.6)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;
const WATER_V = 'varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }';
const WATER_F = `uniform float uTime; uniform sampler2D uDepth; uniform vec4 uBox; uniform vec3 uFog; uniform float uNear; uniform float uFar; varying vec3 vW; varying float vD;
  void main(){
    vec2 uv = (vW.xz - uBox.xy) / uBox.zw;
    float depth = texture2D(uDepth, uv).r * 12.0;
    vec3 shallow = vec3(0.45, 0.9, 0.9), deep = vec3(0.12, 0.58, 0.86);
    vec3 col = mix(shallow, deep, smoothstep(0.3, 6.0, depth));
    float band = sin(depth * 5.0 - uTime * 1.7);
    float foam = (1.0 - smoothstep(0.0, 0.45, depth)) + smoothstep(0.8, 1.0, band) * (1.0 - smoothstep(0.5, 2.5, depth));
    float sp = smoothstep(0.985, 1.0, sin(vW.x * 0.9 + uTime * 0.7) * sin(vW.z * 0.8 - uTime * 0.5));
    col = mix(col, vec3(0.97, 0.99, 1.0), clamp(foam, 0.0, 1.0) * 0.85 + sp * 0.5);
    gl_FragColor = vec4(mix(col, uFog, smoothstep(uNear, uFar, vD)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Portraits of every ride for the stamp album (rendered once, offscreen).
export function makeThumbs(size = 160) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.12;
  const scene = new T.Scene();
  const key = new T.DirectionalLight('#fff0c2', 3.2);
  key.position.set(-3, 5, 4);
  const rimL = new T.DirectionalLight('#d6f5ff', 0.8);
  rimL.position.set(4, 2, -3);
  scene.add(key, rimL, new T.HemisphereLight('#78d0ff', '#ebd09c', 1.2));
  const shared = { uTime: { value: 0.3 } };
  const mat = toyMaterial(shared),
    line = outlineMaterial(shared, 0.035);
  const cam = new T.PerspectiveCamera(26, 1, 0.01, 500);
  const out = {};
  const kinds = [...new Set(RIDES.map((x) => x.kind)), 'frog'];
  for (const kind of kinds) {
    const g = geometry(kind).clone();
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new T.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat),
      o = new T.Mesh(g, line);
    const grp = new T.Group();
    grp.add(m, o);
    grp.rotation.y = 0.7;
    scene.add(grp);
    const d = (g.boundingSphere.radius / Math.sin(T.MathUtils.degToRad(13))) * 0.92;
    cam.position.set(0.45, 0.38, 0.8).normalize().multiplyScalar(d);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    g.dispose();
    out[kind] = canvas.toDataURL('image/png');
    scene.remove(grp);
  }
  // bug portraits for the bug book
  const cc = new T.Color();
  for (const b of BUGS) {
    const geo = bugGeometry(b.shape);
    geo.computeBoundingSphere();
    const bm = new T.InstancedMesh(geo, mat, 1),
      bo = new T.InstancedMesh(geo, outlineMaterial(shared, 0.012), 1);
    bm.setMatrixAt(0, new T.Matrix4().makeRotationY(0.8));
    bo.setMatrixAt(0, new T.Matrix4().makeRotationY(0.8));
    bm.setColorAt(0, cc.set(b.color));
    scene.add(bm, bo);
    const d = (geo.boundingSphere.radius / Math.sin(T.MathUtils.degToRad(13))) * 0.95;
    cam.position.set(0.3, 0.6, 0.8).normalize().multiplyScalar(d);
    cam.lookAt(geo.boundingSphere.center);
    r.render(scene, cam);
    out['bug:' + b.id] = canvas.toDataURL('image/png');
    scene.remove(bm, bo);
  }
  r.dispose();
  r.forceContextLoss?.();
  return out;
}

export function createView(canvas, s0) {
  installSoftShadows();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = new T.Scene();
  const HORIZON = new T.Color('#9be2ff');
  scene.fog = new T.Fog(HORIZON, 140, 560);
  const camera = new T.PerspectiveCamera(55, 1, 0.3, 1200);
  const shared = { uTime: { value: 0 } };

  // sky
  const sky = new T.Mesh(
    new T.SphereGeometry(1000, 24, 12),
    new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { uTop: { value: new T.Color('#1888f0') }, uHorizon: { value: HORIZON } }, side: T.BackSide, depthWrite: false, fog: false }),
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
            vec3 top = vec3(0.11,0.56,0.94), hor = vec3(0.70,0.91,1.0), gnd = vec3(0.93,0.82,0.63);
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
  const sun = new T.DirectionalLight('#fff0c2', 3.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.intensity = 0.9;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -45;
  sc.right = sc.top = 45;
  sc.near = 1;
  sc.far = 260;
  const rim = new T.DirectionalLight('#d6f5ff', 0.45);
  const hemi = new T.HemisphereLight('#78d0ff', '#ebd09c', 0.68);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const std = (opts = {}) => new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.03, ...opts });
  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.06);
  const inkThin = outlineMaterial(shared, 0.025);
  const addMesh = (geo, mat = toy, cast = true, outline = mat === toy) => {
    const m = new T.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    if (outline && geo.attributes.outlineNormal) m.add(new T.Mesh(geo, ink));
    return m;
  };
  // an outline twin for an instanced mesh: same geometry, same matrices
  const inkTwin = (mesh, mat = ink) => {
    if (!mesh.geometry.attributes.outlineNormal) return;
    const o = new T.InstancedMesh(mesh.geometry, mat, mesh.count);
    o.instanceMatrix = mesh.instanceMatrix;
    o.count = mesh.count;
    o.frustumCulled = mesh.frustumCulled;
    scene.add(o);
    return o;
  };

  // ── ground ────────────────────────────────────────────────
  const BOX = { x0: -340, z0: -340, w: 760, d: 760 };
  {
    const geo = new T.PlaneGeometry(BOX.w, BOX.d, 200, 200);
    geo.rotateX(-Math.PI / 2);
    geo.translate(BOX.x0 + BOX.w / 2, 0, BOX.z0 + BOX.d / 2);
    const p = geo.attributes.position,
      cols = [];
    const C = {
      grass: new T.Color('#82d866'),
      park: new T.Color('#8bdf70'),
      street: new T.Color('#e6e1d6'),
      sand: new T.Color('#f4d99a'),
      rock: new T.Color('#b0a596'),
      snow: new T.Color('#f6faff'),
      seabed: new T.Color('#e8cf92'),
      island: new T.Color('#7cd468'),
      dock: new T.Color('#d9cdb4'),
    };
    const c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = height(x, z);
      p.setY(i, h);
      c.copy(C.grass);
      if (Math.hypot(x, z) < 46) c.copy(C.park);
      if (x > 56 && x < 172 && z > -56 && z < 32) c.copy(C.street);
      if (x > 64 && z > 54 && z < coastZ(x)) c.copy(C.dock);
      const dc = z - coastZ(x);
      if (dc > -7) c.copy(C.sand);
      if (h < 0) c.copy(C.seabed);
      const di = Math.hypot(x - ISLAND.x, z - ISLAND.z);
      if (di < ISLAND.r + 8 && h >= -0.2) c.copy(di < ISLAND.r - 6 ? C.island : C.sand);
      if (h > 8) c.copy(C.rock).lerp(C.snow, smooth(28, 40, h));
      // soft large patches so big surfaces are not dead flat
      const n = Math.sin(x * 0.045 + Math.sin(z * 0.03) * 2) * Math.sin(z * 0.05 + Math.sin(x * 0.02)) * 0.045;
      c.offsetHSL(0, 0, n);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const g = addMesh(geo, std({ vertexColors: true, roughness: 0.85 }), false);
    g.receiveShadow = true;
  }
  // water with a baked depth map (for shallow colour and foam at the shore)
  {
    const N = 256,
      data = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = BOX.x0 + ((i + 0.5) / N) * BOX.w,
          z = BOX.z0 + ((j + 0.5) / N) * BOX.d;
        const d = clamp(-height(x, z) / 12, 0, 1);
        data[(j * N + i) * 4] = d * 255;
      }
    const tex = new T.DataTexture(data, N, N);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    const wm = new T.ShaderMaterial({
      vertexShader: WATER_V,
      fragmentShader: WATER_F,
      uniforms: { uTime: shared.uTime, uDepth: { value: tex }, uBox: { value: new T.Vector4(BOX.x0, BOX.z0, BOX.w, BOX.d) }, uFog: { value: HORIZON }, uNear: { value: 140 }, uFar: { value: 560 } },
    });
    const w = new T.Mesh(new T.PlaneGeometry(4000, 4000), wm);
    w.rotation.x = -Math.PI / 2;
    w.position.y = -0.02;
    scene.add(w);
  }

  // ── instanced scenery helper ──────────────────────────────
  const dmy = new T.Object3D();
  function scatter(parts, list, { cast = true, tint, outline = true } = {}) {
    const geo = merge(parts);
    const mesh = new T.InstancedMesh(geo, toy, list.length);
    const cc = new T.Color();
    list.forEach((o, i) => {
      dmy.position.set(o.x, o.y ?? height(o.x, o.z), o.z);
      dmy.rotation.set(0, o.r ?? 0, 0);
      dmy.scale.set(o.s ?? 1, o.sy ?? o.s ?? 1, o.s ?? 1);
      dmy.updateMatrix();
      mesh.setMatrixAt(i, dmy.matrix);
      mesh.setColorAt(i, cc.set(o.c || (tint ? tint[i % tint.length] : '#ffffff')));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (outline) inkTwin(mesh, outline === 'thin' ? inkThin : ink);
    return mesh;
  }
  // keep scenery off the routes of things on the ground
  const groundRoutes = RIDES.filter((r) => ['skater', 'cyclist', 'cart', 'bus', 'taxi', 'forklift', 'skier'].includes(r.id)).map((r) => r.path.pts);
  const clear = (x, z, r) => {
    for (const pts of groundRoutes) for (let i = 0; i < pts.length; i += 2) if (Math.abs(pts[i][0] - x) < r && Math.abs(pts[i][2] - z) < r && Math.hypot(pts[i][0] - x, pts[i][2] - z) < r) return false;
    for (const st of STOPS) if (Math.hypot(st.x - x, st.z - z) < r + 2) return false;
    return true;
  };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function spots(n, area, r, test = () => true) {
    const out = [];
    for (let k = 0; k < n * 40 && out.length < n; k++) {
      const x = area[0] + rnd() * (area[1] - area[0]),
        z = area[2] + rnd() * (area[3] - area[2]);
      if (!test(x, z) || !clear(x, z, r)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < r * 1.6)) continue;
      out.push({ x, z, r: rnd() * TAU, s: 0.8 + rnd() * 0.5 });
    }
    return out;
  }
  // roads under the cars and buses
  {
    const road = (pts, w, color, y = 0.03) => {
      const pos = [],
        idx = [];
      for (let i = 0; i <= pts.length; i++) {
        const a = pts[i % pts.length],
          b = pts[(i + 1) % pts.length];
        const dx = b[0] - a[0],
          dz = b[2] - a[2],
          L = Math.hypot(dx, dz) || 1;
        const nx = -dz / L,
          nz = dx / L;
        pos.push(a[0] + nx * w, a[1] + y, a[2] + nz * w, a[0] - nx * w, a[1] + y, a[2] - nz * w);
        if (i < pts.length) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = addMesh(g, std({ color, roughness: 0.9 }), false);
      m.material.polygonOffset = true;
      m.material.polygonOffsetFactor = -1;
      return m;
    };
    for (const id of ['bus', 'taxi']) road(RIDES.find((r) => r.id === id).path.pts, 3.4, '#c9c3b8');
    road(RIDES.find((r) => r.id === 'cyclist').path.pts, 1.6, '#f0e3c8', 0.05);
    road(RIDES.find((r) => r.id === 'skater').path.pts, 1.5, '#ece6d8', 0.04);
    road(RIDES.find((r) => r.id === 'cart').path.pts, 1.3, '#f0e3c8', 0.04);
  }

  // ── park ──────────────────────────────────────────────────
  const treeParts = [
    ['cyl', [0, 1.1, 0], [0.22, 2.2, 0.22], '#8a5a35'],
    ['ball', [0, 3.0, 0], [1.5, 1.35, 1.5], TINT],
    ['ball', [0.7, 2.6, 0.3], [0.9, 0.8, 0.9], TINT],
    ['ball', [-0.6, 2.7, -0.4], [0.95, 0.85, 0.95], TINT],
  ];
  const greens = ['#5cc94a', '#6fd35a', '#4fb83f', '#7ad86a'];
  scatter(treeParts, SCENERY.trees, { tint: greens });
  // fountain
  addMesh(
    merge([
      ['cyl', [0, 0.9, 0], [3.5, 0.6, 3.5], '#e7e1d4'],
      ['cyl', [0, 1.25, 0], [3.1, 0.12, 3.1], '#8fe0ff'],
      ['cyl', [0, 2.0, 0], [0.4, 1.6, 0.4], '#e7e1d4'],
      ['cyl', [0, 2.8, 0], [1.4, 0.25, 1.4], '#e7e1d4'],
      ['cyl', [0, 2.95, 0], [1.2, 0.08, 1.2], '#8fe0ff'],
      ['ball', [0, 3.3, 0], [0.3, 0.4, 0.3], '#cfeaff'],
    ]),
  ).position.set(0, LAND_Y, 0);
  // fountain spray
  const sprayN = 60;
  const spray = new T.InstancedMesh(new T.SphereGeometry(0.09, 6, 4), new T.MeshStandardMaterial({ color: '#d8f6ff', roughness: 0.2, transparent: true, opacity: 0.85 }), sprayN);
  scene.add(spray);
  // lily pads
  scatter(
    [['disc', [0, 0.04, 0], [1, 0.05, 1], TINT], ['box', [0.5, 0.06, 0], [1, 0.06, 0.08], '#4a9e3a']],
    [...Array(12)].map((_, i) => ({ x: POND.x + Math.cos(i * 2.4) * (3 + (i % 4) * 2), y: 0.02, z: POND.z + Math.sin(i * 2.4) * (3 + (i % 4) * 2), r: i, s: 0.7 + (i % 3) * 0.3 })),
    { tint: ['#5cc94a', '#6fd35a'], cast: false },
  );
  {
    const st = STOPS.find((s) => s.id === 'lily');
    addMesh(merge([['disc', [0, 0.05, 0], [1.6, 0.08, 1.6], '#5cc94a'], ['ball', [0.6, 0.25, 0.4], [0.3, 0.2, 0.3], '#ffb2d0'], ['ball', [0.6, 0.35, 0.4], [0.15, 0.15, 0.15], '#ffe36e']]), toy, false).position.set(st.x, 0.05, st.z);
  }
  // benches
  scatter(
    [['box', [0, 0.45, 0], [1.8, 0.1, 0.5], '#c07a42'], ['box', [0, 0.8, -0.22], [1.8, 0.5, 0.08], '#c07a42'], ['box', [0.75, 0.22, 0], [0.1, 0.45, 0.5], '#555555'], ['box', [-0.75, 0.22, 0], [0.1, 0.45, 0.5], '#555555']],
    SCENERY.benches,
  );
  // flower beds
  scatter(
    [['cyl', [0, 0.2, 0], [1.6, 0.4, 1.6], '#9a6a44'], ...[...Array(9)].map((_, i) => ['ball', [Math.cos(i * 0.7) * (i % 3) * 0.5, 0.55, Math.sin(i * 0.7) * (i % 3) * 0.5], [0.28, 0.24, 0.28], TINT])],
    SCENERY.beds,
    { tint: ['#ff6f91', '#ffd34d', '#c08bff', '#ff9a4a'] },
  );

  // grass tufts and little flowers all over the green
  {
    const onGrass = (x, z) => {
      const h = height(x, z);
      if (h < 0.4 || h > 9) return false;
      if (x > 56 && x < 172 && z > -56 && z < 32) return false;
      if (x > 64 && z > 54) return false;
      return z < coastZ(x) - 8 || Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r - 8;
    };
    const tufts = [],
      blooms = [];
    for (let k = 0; tufts.length < 2600 && k < 20000; k++) {
      const x = -150 + rnd() * 260,
        z = -140 + rnd() * 400;
      if (!onGrass(x, z)) continue;
      tufts.push({ x, z, r: rnd() * TAU, s: 0.7 + rnd() * 0.7 });
      if (rnd() < 0.22) blooms.push({ x: x + 0.6, z: z + 0.4, r: rnd() * TAU, s: 0.8 + rnd() * 0.5 });
    }
    scatter(
      [0, 1, 2].map((i) => [new T.ConeGeometry(1, 1, 3, 1, true), [Math.cos(i * 2.1) * 0.12, 0.22, Math.sin(i * 2.1) * 0.12], [0.08, 0.45 + (i % 2) * 0.15, 0.08], TINT, [Math.cos(i * 2.1) * 0.25, 0, Math.sin(i * 2.1) * 0.25]]),
      tufts,
      { cast: false, tint: ['#5fc24c', '#6fd35a', '#52b041', '#7ad86a'], outline: false },
    );
    scatter([[new T.CylinderGeometry(1, 1, 1, 4, 1, true), [0, 0.18, 0], [0.025, 0.36, 0.025], '#4fa83f'], [new T.SphereGeometry(1, 6, 4), [0, 0.4, 0], [0.13, 0.09, 0.13], TINT], [new T.OctahedronGeometry(1, 0), [0, 0.43, 0], [0.05, 0.05, 0.05], '#ffe36e']], blooms, { cast: false, tint: ['#ff7aa8', '#ffffff', '#c08bff', '#ffb347'], outline: false });
  }
  // butterflies drifting round the park
  const BUT = 18;
  const butterflies = new T.InstancedMesh(
    merge([['ball', [0.16, 0, 0.03], [0.18, 0.02, 0.14], TINT, [0, 0, 0], 1], ['ball', [-0.16, 0, 0.03], [0.18, 0.02, 0.14], TINT, [0, 0, 0], 1], ['cyl', [0, 0, 0], [0.025, 0.22, 0.025], '#3a2a22', [Math.PI / 2, 0, 0]]]),
    toyMaterial(shared, 16),
    BUT,
  );
  {
    const cc = new T.Color();
    for (let i = 0; i < BUT; i++) butterflies.setColorAt(i, cc.set(['#ffd34d', '#ff8fb0', '#8fd6ff', '#ffffff'][i % 4]));
  }
  butterflies.frustumCulled = false;
  scene.add(butterflies);

  // ── street ────────────────────────────────────────────────
  {
    const bodies = SCENERY.houses;
    scatter(
      [['rbox', [0, 2.5, 0], [6, 5, 6], TINT], ['rbox', [0, 5.1, 0], [6.3, 0.3, 6.3], '#ffffff'], ...[-1.5, 1.5].flatMap((x) => [1.5, 3.5].map((y) => ['box', [x, y, 3.02], [1.1, 1.2, 0.08], '#9fe4ff'])), ['box', [0, 0.9, 3.02], [1.2, 1.8, 0.1], '#8a5a35']],
      bodies,
      { tint: ['#ff9a7a', '#ffd36e', '#8fd6ff', '#b5e48c', '#f7a8c8', '#c8b6ff', '#ffffff'] },
    );
  }
  // clock tower
  {
    const st = STOPS.find((s) => s.id === 'clock');
    const g = addMesh(
      merge([
        ['rbox', [0, 13, 0], [6, 26, 6], '#e9c79a'],
        ['rbox', [0, 26.6, 0], [6.6, 1.2, 6.6], '#ffffff'],
        ...[0, 1, 2, 3].map((i) => ['disc', [Math.sin((i * Math.PI) / 2) * 3.05, 22, Math.cos((i * Math.PI) / 2) * 3.05], [1.9, 0.15, 1.9], '#ffffff', [Math.PI / 2, (i * Math.PI) / 2, 0]]),
        ...[0, 1, 2, 3].map((i) => ['box', [Math.sin((i * Math.PI) / 2) * 3.2, 22.4, Math.cos((i * Math.PI) / 2) * 3.2], [0.18, 1.1, 0.18], '#2b2b2b', [0, (i * Math.PI) / 2, 0]]),
        ['cone4', [0, 29.3, 0], [4.8, 4.4, 4.8], '#e2553a', [0, Math.PI / 4, 0]],
        ['rbox', [0, 30.9, 0], [2.4, 0.3, 2.4], '#ffd34d'],
      ]),
    );
    g.position.set(st.x, LAND_Y, st.z);
  }
  // bus stop
  {
    const st = STOPS.find((s) => s.id === 'busstop');
    addMesh(merge([['box', [0, 2.8, 0], [4, 0.2, 2], '#3d7bff'], ['box', [-1.8, 1.4, -0.8], [0.12, 2.8, 0.12], '#cccccc'], ['box', [1.8, 1.4, -0.8], [0.12, 2.8, 0.12], '#cccccc'], ['box', [0, 1.5, -0.9], [3.6, 2, 0.06], '#bfeaff'], ['box', [0, 0.5, -0.5], [3, 0.1, 0.6], '#c07a42'], ['cyl', [2.4, 1.6, 0.6], [0.06, 3.2, 0.06], '#555555'], ['disc', [2.4, 3.2, 0.6], [0.45, 0.06, 0.45], '#ffd34d', [Math.PI / 2, 0, 0]]])).position.set(st.x, LAND_Y, st.z + 0.6);
  }
  // balloon stand
  {
    const st = STOPS.find((s) => s.id === 'balloonstand');
    addMesh(merge([['rbox', [0, 0.45, 0], [1.6, 0.9, 1], '#ffffff'], ['rbox', [0, 0.92, 0], [1.7, 0.1, 1.1], '#ff8fb0'], ['cyl', [0.6, 1.8, 0], [0.03, 1.8, 0.03], '#dddddd'], ['ball', [0.6, 2.8, 0], [0.35, 0.42, 0.35], '#ff5a7a'], ['ball', [0.9, 2.6, 0.2], [0.33, 0.4, 0.33], '#ffd34d'], ['ball', [0.4, 2.5, -0.3], [0.33, 0.4, 0.33], '#4fc3ff']])).position.set(st.x, LAND_Y, st.z);
  }

  // street lamps: grapple points by day, little suns at night
  scatter(
    [['cyl', [0, 2.1, 0], [0.09, 4.2, 0.09], '#3b4a5a'], ['cyl', [0, 0.1, 0], [0.22, 0.2, 0.22], '#3b4a5a'], ['box', [0, 4.25, 0.25], [0.1, 0.1, 0.6], '#3b4a5a'], ['ball', [0, 4.35, 0.5], [0.28, 0.22, 0.28], '#fff3c0']],
    SCENERY.lamps.map((l, i) => ({ ...l, r: i * 1.3, s: 1 })),
  );
  // ── harbour ───────────────────────────────────────────────
  for (const [x0, x1, z0, z1, y] of PIERS) {
    const m = addMesh(new T.BoxGeometry(x1 - x0, 1, z1 - z0), std({ color: '#b98a5c' }), false);
    m.position.set((x0 + x1) / 2, y - 0.5, (z0 + z1) / 2);
  }
  scatter(
    [['rbox', [0, 1.3, 0], [2.6, 2.6, 6], TINT], ...[-2, -1, 0, 1, 2].map((z) => ['box', [1.31, 1.3, z], [0.05, 2.4, 0.15], '#00000022'.slice(0, 7)])],
    SCENERY.containers,
    { tint: ['#e2553a', '#3d7bff', '#ffc93d', '#3fb68b', '#ff8a3d'] },
  );
  // red crane
  addMesh(
    merge([
      ['box', [-2, 7, -2], [0.6, 14, 0.6], '#e2553a'],
      ['box', [2, 7, -2], [0.6, 14, 0.6], '#e2553a'],
      ['box', [-2, 7, 2], [0.6, 14, 0.6], '#e2553a'],
      ['box', [2, 7, 2], [0.6, 14, 0.6], '#e2553a'],
      ['box', [0, 14.5, 4], [1.2, 1.2, 22], '#e2553a'],
      ['rbox', [0, 13.2, 0], [3, 2, 3], '#ffd34d'],
      ['cyl', [0, 9, 13], [0.05, 10, 0.05], '#333333'],
      ['box', [0, 4, 13], [1.4, 0.6, 0.6], '#333333'],
    ]),
  ).position.set(84, LAND_Y, 84);
  // lighthouse
  {
    const st = STOPS.find((s) => s.id === 'lighthouse');
    const base = height(st.x, st.z);
    const g = addMesh(
      merge([
        ['ball', [0, 0, 0], [5, 2.2, 5], '#a89f92'],
        ['taper', [0, 7.5, 0], [1.6, 13, 1.6], '#ffffff'],
        ...[0, 1, 2].map((i) => ['cyl', [0, 3 + i * 4, 0], [1.75 - i * 0.12, 1.4, 1.75 - i * 0.12], '#e2553a']),
        ['cyl', [0, 14.3, 0], [1.5, 0.4, 1.5], '#333333'],
        ['cyl', [0, 15.4, 0], [0.9, 1.6, 0.9], '#fff6b0'],
        ['cone', [0, 16.7, 0], [1.2, 1.2, 1.2], '#e2553a'],
      ]),
    );
    g.position.set(st.x, base, st.z);
  }
  {
    const st = STOPS.find((s) => s.id === 'pier');
    addMesh(merge([['cyl', [0, 0.4, 0], [0.4, 0.8, 0.4], '#333333'], ['cyl', [0, 0.85, 0], [0.5, 0.12, 0.5], '#333333']])).position.set(st.x, 1.5, st.z);
  }

  // ── island ────────────────────────────────────────────────
  const palmParts = (lean = 0.2, h = 6) => {
    const P = [];
    for (let i = 0; i < 7; i++) P.push(['cyl', [Math.sin(lean) * (i / 7) * h, (i / 7) * h + h / 14, 0], [0.22 - i * 0.015, h / 7 + 0.05, 0.22 - i * 0.015], i % 2 ? '#9a6a44' : '#8a5a35', [0, 0, -lean]]);
    const tx = Math.sin(lean) * h,
      ty = h;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      P.push(['ball', [tx + Math.cos(a) * 1.3, ty - 0.2, Math.sin(a) * 1.3], [1.5, 0.12, 0.45], '#4fb83f', [0, -a, -0.35]]);
    }
    P.push(['ball', [tx, ty - 0.35, 0.2], [0.22, 0.22, 0.22], '#7a5232'], ['ball', [tx + 0.25, ty - 0.4, -0.1], [0.22, 0.22, 0.22], '#7a5232']);
    return P;
  };
  scatter(palmParts(0.25, 7), SCENERY.palms);
  {
    const st = STOPS.find((s) => s.id === 'palm');
    const base = height(st.x, st.z);
    const h = st.y - base - 0.35;
    addMesh(merge(palmParts(0, h))).position.set(st.x, base, st.z);
    const b = STOPS.find((s) => s.id === 'beach');
    const bb = height(b.x, b.z);
    addMesh(
      merge([
        ['box', [0, 0.5, 0], [1, 0.08, 2], '#ff6f91'],
        ['box', [0, 0.85, -0.85], [1, 0.7, 0.08], '#ff6f91', [0.4, 0, 0]],
        ['cyl', [1.2, 1.4, 0], [0.05, 2.8, 0.05], '#dddddd'],
        ['cone', [1.2, 2.9, 0], [1.8, 0.6, 1.8], '#ffd34d'],
      ]),
    ).position.set(b.x, bb, b.z);
  }

  // ── mountain ──────────────────────────────────────────────
  scatter(
    [['cyl', [0, 0.6, 0], [0.25, 1.2, 0.25], '#7a5232'], ['cone', [0, 2.4, 0], [1.6, 2.6, 1.6], TINT], ['cone', [0, 3.8, 0], [1.2, 2.2, 1.2], TINT], ['cone', [0, 5, 0], [0.8, 1.8, 0.8], TINT]],
    SCENERY.pines,
    { tint: ['#2f8a4a', '#3a9a55', '#2a7a40'] },
  );
  // cable car: towers + cable
  {
    const r = RIDES.find((x) => x.id === 'gondola');
    const pts = r.path.pts.map((p) => new T.Vector3(p[0], p[1] + 3.55, p[2]));
    const line = new T.Line(new T.BufferGeometry().setFromPoints([...pts, pts[0]]), new T.LineBasicMaterial({ color: '#333333' }));
    scene.add(line);
    const towers = [];
    for (let i = 0; i < r.path.pts.length / 2; i += 18) {
      const p = r.path.pts[i];
      const gh = height(p[0], p[2]);
      towers.push({ x: p[0], z: p[2], y: gh, sy: Math.max(1, (p[1] + 3.8 - gh) / 10), s: 1 });
    }
    scatter([['box', [0, 5, 0], [0.6, 10, 0.6], '#9aa6b8'], ['box', [0, 10, 0], [4.5, 0.4, 0.6], '#9aa6b8']], towers);
    const base = STOPS.find((s) => s.id === 'cablebase');
    addMesh(merge([['rbox', [0, 2.5, -4], [8, 5, 5], '#e9c79a'], ['cone4', [0, 6.2, -4], [6.5, 2.4, 4.5], '#e2553a', [0, Math.PI / 4, 0]], ['box', [0, 0.45, 0], [1.8, 0.1, 0.5], '#c07a42'], ['box', [0, 0.22, 0], [0.1, 0.45, 0.5], '#555555']])).position.set(base.x, LAND_Y, base.z);
    const peak = STOPS.find((s) => s.id === 'peak');
    const pb = height(peak.x, peak.z);
    const top = peak.y - pb;
    addMesh(merge([['rbox', [0, top / 2, 0], [7, top, 7], '#e9c79a'], ['rbox', [0, top - 0.25, 0], [9, 0.5, 9], '#c07a42'], ['rbox', [0, top + 0.9, -3.6], [5, 1.8, 1.6], '#e9c79a'], ['cone4', [0, top + 2.3, -3.6], [3.6, 1.2, 1.4], '#e2553a', [0, Math.PI / 4, 0]], ['box', [3, top + 1, 3], [0.15, 2, 0.15], '#555555'], ['box', [3.7, top + 1.7, 3], [1.2, 0.8, 0.05], '#ff5a5a']])).position.set(peak.x, pb, peak.z);
    const lake = STOPS.find((s) => s.id === 'icelake');
    const lk = new T.Mesh(new T.CylinderGeometry(9, 9, 0.3, 32), std({ color: '#bfeaff', roughness: 0.15, metalness: 0.1 }));
    lk.position.set(lake.x, lake.y - 0.3, lake.z);
    lk.receiveShadow = true;
    scene.add(lk);
  }

  // ── clouds, castle, rainbow ──────────────────────────────
  const cloudParts = (n, w) => [...Array(n)].map((_, i) => ['ball', [Math.cos(i * 2.3) * w * (0.3 + (i % 3) * 0.25), (i % 2) * 0.8, Math.sin(i * 2.3) * w * 0.5 * (0.3 + (i % 3) * 0.25)], [w * 0.35, w * 0.22, w * 0.3], '#ffffff']);
  const cloudMat = std({ color: '#ffffff', roughness: 0.9, emissive: '#e8f4ff', emissiveIntensity: 0.25 });
  const cloudGeo = merge(cloudParts(9, 14));
  const clouds = CLOUDS;

  const cloudMesh = new T.InstancedMesh(cloudGeo, cloudMat, clouds.length);
  clouds.forEach(([x, y, z, s], i) => {
    dmy.position.set(x, y, z);
    dmy.rotation.set(0, i, 0);
    dmy.scale.setScalar(s);
    dmy.updateMatrix();
    cloudMesh.setMatrixAt(i, dmy.matrix);
  });
  cloudMesh.castShadow = true;
  scene.add(cloudMesh);
  {
    const st = STOPS.find((s) => s.id === 'castle');
    const tower = (x, z, h, r) => [['cyl', [x, h / 2, z], [r, h, r], '#fff3f8'], ['cone', [x, h + 1.4, z], [r * 1.3, 2.8, r * 1.3], '#c08bff'], ['lowball', [x, h + 3, z], [0.25, 0.25, 0.25], '#ffd34d']];
    addMesh(
      merge([
        ['rbox', [0, 2.2, -4], [9, 4.4, 6], '#fff3f8'],
        ['box', [0, 1.4, -0.95], [1.6, 2.6, 0.12], '#c08bff'],
        ...tower(-4.5, -6, 8, 1.4),
        ...tower(4.5, -6, 8, 1.4),
        ...tower(0, -6.5, 11, 1.8),
        ...tower(-4.5, -1, 6, 1.1),
        ...tower(4.5, -1, 6, 1.1),
        ['rbox', [0, 1.3, 1.5], [3, 0.4, 3], '#fff3f8'],
      ]),
    ).position.set(st.x, st.y - 1.5, st.z - 1.5);
    const rb = STOPS.find((s) => s.id === 'rainbow');
    const cols = ['#ff5a5a', '#ff9a4a', '#ffd34d', '#7ee08a', '#4fc3ff', '#6f7bff', '#c08bff'];
    const parts = cols.map((c, i) => [new T.TorusGeometry(9 - i * 0.55, 0.3, 8, 40, Math.PI), [0, 0, 0], [1, 1, 1], c]);
    const m = new T.Mesh(merge(parts), std({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.15 }));
    m.position.set(rb.x, rb.y - 9.3, rb.z);
    m.rotation.y = 0.5;
    scene.add(m);
  }

  // ── rides ─────────────────────────────────────────────────
  const rideMeshes = RIDES.map((r, ri) => {
    const mesh = new T.InstancedMesh(geometry(r.kind), toyMaterial(shared, FLAP[r.kind] || 0), r.count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const cc = new T.Color();
    for (let v = 0; v < r.count; v++) mesh.setColorAt(v, cc.set((TINTS[r.kind] || ['#ffffff'])[v % (TINTS[r.kind] || ['#ffffff']).length]));
    scene.add(mesh);
    inkTwin(mesh, outlineMaterial(shared, r.kind === 'airship' || r.kind === 'ferry' || r.kind === 'bus' || r.kind === 'hotair' ? 0.07 : 0.035, '#26303a', FLAP[r.kind] || 0));
    return mesh;
  });

  // ── frog ──────────────────────────────────────────────────
  const frog = new T.Group();
  const frogBody = new T.Mesh(geometry('frog'), toy);
  frogBody.castShadow = true;
  frog.add(frogBody, new T.Mesh(geometry('frog'), outlineMaterial(shared, 0.022)));
  // blinking lids and a croak pouch that puffs up
  const lids = new T.Mesh(merge([['ball', [0.17, 0.585, 0.2], [0.1, 0.06, 0.085], '#4fb83f'], ['ball', [-0.17, 0.585, 0.2], [0.1, 0.06, 0.085], '#4fb83f']]), toy);
  lids.visible = false;
  const pouch = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), new T.MeshStandardMaterial({ color: '#e8ffd0', roughness: 0.3, transparent: true, opacity: 0.92 }));
  pouch.position.set(0, 0.2, 0.3);
  pouch.scale.setScalar(0.01);
  frog.add(lids, pouch);
  let croakT = 0,
    blinkT = 2;
  const letterMesh = new T.Mesh(merge([['box', [0, 0, 0], [0.5, 0.32, 0.05], '#fffaf0'], ['cone4', [0, 0.06, 0.03], [0.36, 0.18, 0.02], '#f3e7cf', [Math.PI, 0, Math.PI / 4]], ['disc', [0, 0, 0.04], [0.07, 0.02, 0.07], '#e2553a', [Math.PI / 2, 0, 0]]]), toy);
  letterMesh.position.set(0, 0.55, -0.32);
  letterMesh.rotation.x = -0.3;
  letterMesh.visible = false;
  frog.add(letterMesh);
  const hats = {};
  for (const h of HATS)
    if (h.id !== 'none') {
      hats[h.id] = new T.Mesh(geometry('hat_' + h.id), toy);
      hats[h.id].castShadow = true;
      hats[h.id].visible = false;
      frog.add(hats[h.id]);
    }
  frog.scale.setScalar(1.25);
  scene.add(frog);
  const tongue = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1, 6), std({ color: '#ff6f91' }));
  tongue.visible = false;
  scene.add(tongue);
  function setHat(id) {
    for (const k in hats) hats[k].visible = k === id;
  }

  function setHat(id) {
    for (const k in hats) hats[k].visible = k === id;
  }
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  // glow quads (fireflies, lamps at night, the tongue target)
  function glowLayer(n, opacity = 1) {
    const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, fog: false, vertexColors: false }), n);
    m.frustumCulled = false;
    m.renderOrder = 9;
    m.count = 0;
    scene.add(m);
    return m;
  }

  // ── bugs ──────────────────────────────────────────────────
  const shapes = [...new Set(BUGS.map((b) => b.shape))];
  const bugMeshes = {};
  const bugSlot = s0.bugs.map(() => 0);
  {
    const cc = new T.Color();
    for (const sh of shapes) {
      const list = s0.bugs.map((b, i) => i).filter((i) => BUGS[s0.bugs[i].sp].shape === sh);
      const m = new T.InstancedMesh(bugGeometry(sh), toyMaterial(shared, sh === 'ladybug' || sh === 'fluff' ? 0 : 45), list.length);
      m.frustumCulled = false;
      list.forEach((bi, k) => {
        bugSlot[bi] = k;
        m.setColorAt(k, cc.set(BUGS[s0.bugs[bi].sp].color));
      });
      scene.add(m);
      bugMeshes[sh] = m;
    }
  }
  const bugGlow = glowLayer(200, 0.9);
  // the thing the tongue would hit right now
  const aimRing = new T.Mesh(new T.TorusGeometry(0.5, 0.07, 8, 28), new T.MeshBasicMaterial({ color: '#ff6f91', transparent: true, opacity: 0.95, depthTest: false, fog: false }));
  aimRing.renderOrder = 12;
  scene.add(aimRing);
  // night lamps
  const lampGlow = glowLayer(SCENERY.lamps.length + 4, 1);
  // markers: letter, hidden stamps, postcards not yet taken
  const mailMark = new T.Group();
  {
    const env = new T.Mesh(merge([['box', [0, 0, 0], [1.6, 1.05, 0.12], '#fffaf0'], ['cone4', [0, 0.2, 0.07], [1.15, 0.6, 0.04], '#f3e7cf', [Math.PI, 0, Math.PI / 4]], ['disc', [0, 0, 0.1], [0.22, 0.05, 0.22], '#e2553a', [Math.PI / 2, 0, 0]]]), toy);
    env.add(new T.Mesh(env.geometry, ink));
    const beam = new T.Mesh(new T.CylinderGeometry(0.9, 1.3, 40, 20, 1, true), new T.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide, fog: false }));
    beam.position.y = 20;
    mailMark.add(env, beam);
    mailMark.userData.env = env;
  }
  scene.add(mailMark);
  const stampGeo = merge([['box', [0, 0, 0], [0.8, 0.95, 0.06], '#fffdf6'], ['box', [0, 0, 0.04], [0.6, 0.72, 0.02], '#ff8a5c'], ['ball', [0, 0.04, 0.06], [0.16, 0.16, 0.04], '#ffd34d']]);
  const hiddenMarks = HIDDEN.map((h) => {
    const m = new T.Mesh(stampGeo, toy);
    m.add(new T.Mesh(stampGeo, inkThin));
    m.position.set(h.x, h.y + 0.6, h.z);
    scene.add(m);
    return m;
  });
  const cardMarks = STOPS.map((st) => {
    if (!st.card) return null;
    const g = new T.Group();
    const card = new T.Mesh(merge([['box', [0, 0, 0], [0.9, 1.2, 0.05], '#ffffff'], ['box', [0, 0.1, 0.03], [0.7, 0.75, 0.02], '#7fd3ff'], ['box', [0, -0.42, 0.03], [0.6, 0.08, 0.02], '#c9b48f']]), toy);
    card.add(new T.Mesh(card.geometry, inkThin));
    const beam = new T.Mesh(new T.CylinderGeometry(0.5, 0.7, 24, 16, 1, true), new T.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide, fog: false }));
    beam.position.y = 12;
    g.add(card, beam);
    g.position.set(st.x, st.y + 1.3, st.z);
    scene.add(g);
    return g;
  });

  // ── predators ─────────────────────────────────────────────
  const preds = {};
  for (const k of ['heron', 'owl']) {
    const g = new T.Group();
    const body = new T.Mesh(geometry(k), toyMaterial(shared, k === 'owl' ? 7 : 0));
    body.castShadow = true;
    body.add(new T.Mesh(geometry(k), outlineMaterial(shared, 0.04, '#26303a', k === 'owl' ? 7 : 0)));
    g.add(body);
    g.userData.body = body;
    g.visible = false;
    g.scale.setScalar(k === 'owl' ? 1.7 : 1.35);
    scene.add(g);
    preds[k] = g;
  }
  // red ring on the ground where it is about to strike
  const strikeRing = new T.Mesh(new T.RingGeometry(1.05, PRED.hitR, 40), new T.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false }));
  strikeRing.rotation.x = -Math.PI / 2;
  strikeRing.renderOrder = 8;
  strikeRing.visible = false;
  const strikeFill = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.35, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false }));
  strikeFill.rotation.x = -Math.PI / 2;
  strikeFill.renderOrder = 8;
  strikeFill.visible = false;
  scene.add(strikeRing, strikeFill);
  let predDanger = 0;

  // ── particles: splash, dust, sparkle ─────────────────────
  const PN = 300;
  const pGeo = new T.BufferGeometry();
  const pPos = new Float32Array(PN * 3),
    pCol = new Float32Array(PN * 3),
    pSize = new Float32Array(PN);
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new T.BufferAttribute(pCol, 3));
  pGeo.setAttribute('size', new T.BufferAttribute(pSize, 1));
  const pMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uRatio: { value: 1 } },
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float uRatio; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uRatio * 120.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vC, 1.0 - smoothstep(0.35, 0.5, r)); }',
  });
  const pts = new T.Points(pGeo, pMat);
  pts.frustumCulled = false;
  scene.add(pts);
  const P = [...Array(PN)].map(() => ({ life: 0 }));
  let pI = 0;
  const pc = new T.Color();
  function burst(x, y, z, color, n, speed = 4, up = 3, size = 0.35, grav = 9) {
    pc.set(color);
    for (let i = 0; i < n; i++) {
      const q = P[pI++ % PN];
      const a = Math.random() * TAU,
        r = Math.random();
      Object.assign(q, { x, y, z, vx: Math.cos(a) * speed * r, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * speed * r, life: 0.7 + Math.random() * 0.6, max: 1.3, c: [pc.r, pc.g, pc.b], s: size * (0.6 + Math.random() * 0.8), g: grav });
    }
  }

  // ── day and night ─────────────────────────────────────────
  const SKY = {
    day: [new T.Color('#1888f0'), new T.Color('#9be2ff'), new T.Color('#fff0c2'), 3.35, 0.68, 0.36],
    dusk: [new T.Color('#4f5fc0'), new T.Color('#ffb38a'), new T.Color('#ffb070'), 1.6, 0.5, 0.25],
    night: [new T.Color('#0c1a40'), new T.Color('#2c4274'), new T.Color('#b4c8ff'), 0.7, 0.55, 0.16],
  };
  const skyTop = sky.material.uniforms.uTop.value;
  const cA = new T.Color(),
    cB = new T.Color(),
    cS = new T.Color();
  let night = 0;
  function light(clock) {
    // 0..0.55 day, 0.55..0.65 sunset, 0.65..0.92 night, 0.92..1 sunrise
    let a, b, k;
    if (clock < 0.55) [a, b, k] = [SKY.day, SKY.day, 0];
    else if (clock < 0.6) [a, b, k] = [SKY.day, SKY.dusk, (clock - 0.55) / 0.05];
    else if (clock < 0.66) [a, b, k] = [SKY.dusk, SKY.night, (clock - 0.6) / 0.06];
    else if (clock < 0.92) [a, b, k] = [SKY.night, SKY.night, 0];
    else if (clock < 0.96) [a, b, k] = [SKY.night, SKY.dusk, (clock - 0.92) / 0.04];
    else [a, b, k] = [SKY.dusk, SKY.day, (clock - 0.96) / 0.04];
    skyTop.copy(a[0]).lerp(b[0], k);
    HORIZON.copy(a[1]).lerp(b[1], k);
    scene.fog.color.copy(HORIZON);
    sun.color.copy(a[2]).lerp(b[2], k);
    sun.intensity = a[3] + (b[3] - a[3]) * k;
    hemi.intensity = a[4] + (b[4] - a[4]) * k;
    scene.environmentIntensity = a[5] + (b[5] - a[5]) * k;
    night = clamp((0.45 - sun.intensity / 3.35) / 0.35 + 0.0, 0, 1);
    hemi.color.set('#78d0ff').lerp(cA.set('#5a74c0'), night);
    renderer.toneMappingExposure = 1.09 + night * 0.28;
  }

  // ── camera: orbit by drag, swings behind you as you move ──
  const cam = { yaw: Math.PI, pitch: 0.42, dist: 8.5, x: 0, y: 6, z: 8, lx: 0, ly: 0, lz: 0, manualT: 0 };
  let width = 1,
    height2 = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width);
    height2 = Math.max(1, r.height);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height2, false);
    camera.aspect = width / height2;
    camera.fov = camera.aspect < 0.75 ? 62 : 50;
    camera.updateProjectionMatrix();
    pMat.uniforms.uRatio.value = dpr * (height2 / 800);
  }
  const blocked = (x, y, z) => {
    for (const b of BOXES) if (y < b.y1 && y > b.y0 && Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd) return true;
    for (const c of CYLS) if (y < c.y1 && y > c.y0 && c.r > 1 && Math.hypot(x - c.x, z - c.z) < c.r) return true;
    return false;
  };
  function placeCamera(s, dt, snapNow = false) {
    const p = s.pos;
    const k = snapNow ? 1 : 1 - Math.exp(-dt * 6);
    cam.manualT = Math.max(0, cam.manualT - dt);
    const sp = Math.hypot(s.vel.x, s.vel.z);
    // drift behind the frog while it moves, unless the player just turned the view
    const hunting = s.pred && ['notice', 'stalk', 'windup', 'strike', 'recover'].includes(s.pred.state);
    if (hunting) {
      // keep the predator in view: look past the frog toward it
      const want = Math.atan2(s.pred.x - p.x, s.pred.z - p.z);
      cam.yaw += Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)) * Math.min(1, dt * (cam.manualT > 0 ? 0.6 : 2.5));
    } else if (cam.manualT <= 0 && sp > 1.5 && s.mode !== 'wall') {
      const want = Math.atan2(s.vel.x, s.vel.z);
      cam.yaw += Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)) * Math.min(1, dt * 1.2);
    }
    const high = p.y > 20 ? 1 : 0;
    let dist = cam.dist + high * 3 + (s.mode === 'wall' ? 2.5 : 0) + (s.mode === 'pull' ? 2 : 0);
    const pitch = cam.pitch + (s.mode === 'wall' ? 0.25 : 0);
    const fx = Math.sin(cam.yaw) * Math.cos(pitch),
      fz = Math.cos(cam.yaw) * Math.cos(pitch),
      fy = Math.sin(pitch);
    const tx0 = p.x,
      ty0 = p.y + 1.1,
      tz0 = p.z;
    // pull in if a building is between us and the frog
    for (let i = 1; i <= 8; i++) {
      const d = (dist * i) / 8;
      if (blocked(tx0 - fx * d, ty0 + fy * d, tz0 - fz * d)) {
        dist = Math.max(2.5, d - 0.6);
        break;
      }
    }
    let tx = tx0 - fx * dist,
      ty = ty0 + fy * dist,
      tz = tz0 - fz * dist;
    ty = Math.max(ty, height(tx, tz) + 1, 0.8);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    cam.z += (tz - cam.z) * k;
    cam.lx += (tx0 - cam.lx) * Math.min(1, k * 1.5);
    cam.ly += (ty0 - cam.ly) * Math.min(1, k * 1.5);
    cam.lz += (tz0 - cam.lz) * Math.min(1, k * 1.5);
    camera.position.set(cam.x, cam.y, cam.z);
    camera.lookAt(cam.lx, cam.ly, cam.lz);
  }
  function snap(s) {
    cam.yaw = s.yaw;
    placeCamera(s, 1, true);
    cam.lx = s.pos.x;
    cam.ly = s.pos.y + 1.1;
    cam.lz = s.pos.z;
    placeCamera(s, 1, true);
  }

  const q2 = {};
  let aim = null;
  function update(s, dt, t, hat) {
    shared.uTime.value = t;
    light(s.clock);
    // rides
    RIDES.forEach((r, ri) => {
      const mesh = rideMeshes[ri];
      for (let v = 0; v < r.count; v++) {
        seatPos(ri, v, s.time, q2);
        dmy.position.set(q2.x, q2.y - r.seat, q2.z);
        const still = r.kind === 'hotair' || r.kind === 'balloons' || r.kind === 'gondola';
        dmy.rotation.set(0, still ? 0 : q2.yaw, r.kind === 'plane' ? Math.sin(t * 2 + v) * 0.15 : r.kind === 'balloons' ? Math.sin(t * 1.3 + v) * 0.08 : 0);
        dmy.scale.setScalar(1);
        dmy.updateMatrix();
        mesh.setMatrixAt(v, dmy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    // frog
    const p = s.pos;
    const sp = Math.hypot(s.vel.x, s.vel.z);
    let bob = 0,
      sx = 1,
      sy = 1,
      pitch = 0;
    if (s.mode === 'ground') {
      bob = Math.abs(Math.sin(t * 11)) * Math.min(1, sp / MOVE.run) * 0.32;
      if (s.charge >= 0) sy = 1 - Math.min(1, s.charge / MOVE.charge) * 0.32;
    } else if (s.mode === 'air') {
      sy = 1 + clamp(s.vel.y / 30, -0.15, 0.25);
      pitch = -clamp(s.vel.y / 25, -0.5, 0.5);
    } else if (s.mode === 'wall') {
      pitch = -Math.PI / 2 + 0.25;
      bob = Math.sin(t * 9) * 0.05 * (Math.abs(s.vel.y) > 0.2 ? 1 : 0);
    } else if (s.mode === 'swim') {
      bob = -0.22 + Math.sin(t * 3) * 0.04;
      pitch = 0.1;
    } else if (s.mode === 'pull') {
      sy = 0.85;
      sx = 0.9;
      pitch = -0.6;
    } else if (s.mode === 'ride' && s.charge >= 0) sy = 1 - Math.min(1, s.charge / MOVE.charge) * 0.3;
    if (s.stun > 0) sy *= 0.7;
    frog.position.set(p.x, p.y + bob, p.z);
    frog.rotation.set(pitch, s.yaw, 0, 'YXZ');
    frog.scale.set(1.25 * sx / Math.sqrt(sy), 1.25 * sy, 1.25 * sx / Math.sqrt(sy));
    setHat(hat);
    blinkT -= dt;
    lids.visible = blinkT < 0.12;
    if (blinkT < 0) blinkT = 2 + Math.random() * 3;
    croakT = Math.max(0, croakT - dt);
    pouch.scale.setScalar(0.01 + Math.sin(Math.min(1, croakT / 0.5) * Math.PI) * 1.1);
    letterMesh.visible = s.mail.state === 'carry';
    // tongue
    if (s.tongue || s.mode === 'pull') {
      const mouth = new T.Vector3(p.x + Math.sin(s.yaw) * 0.35, p.y + 0.45 + bob, p.z + Math.cos(s.yaw) * 0.35);
      let tip;
      if (s.mode === 'pull') {
        const pl = s.pull;
        if (pl.kind === 'ride') {
          seatPos(pl.i, pl.v, s.time, q2);
          tip = new T.Vector3(q2.x, q2.y, q2.z);
        } else tip = new T.Vector3(pl.x, pl.y, pl.z);
      } else {
        const tg = s.tongue;
        const k = tg.t < tg.out ? tg.t / tg.out : Math.max(0, 1 - (tg.t - tg.out) / 0.12);
        const end = tg.hit || tg;
        tip = mouth.clone().lerp(new T.Vector3(end.x, end.y, end.z), k);
      }
      tongue.visible = true;
      tongue.position.copy(mouth).lerp(tip, 0.5);
      tongue.scale.set(1.3, Math.max(0.01, mouth.distanceTo(tip)), 1.3);
      tongue.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tip.clone().sub(mouth).normalize());
    } else tongue.visible = false;
    // bugs
    let g = 0;
    s.bugs.forEach((b, i) => {
      const on = bugActive(s, b) && Math.abs(b.x - p.x) < 120 && Math.abs(b.z - p.z) < 120;
      const sp2 = BUGS[b.sp];
      dmy.position.set(b.x, b.y, b.z);
      dmy.rotation.set(0, sp2.act === 'crawl' ? t * 0.5 + i : t * 2 + i, 0);
      dmy.scale.setScalar(on ? (sp2.size || 1) * 1.7 : 0);
      dmy.updateMatrix();
      bugMeshes[sp2.shape].setMatrixAt(bugSlot[i], dmy.matrix);
      if (on && g < 200 && (sp2.glow || sp2.rainbow || night > 0.4)) {
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < 70 || sp2.glow) {
          dmy.quaternion.copy(camera.quaternion);
          dmy.scale.setScalar(sp2.glow ? 1.6 + Math.sin(t * 4 + i) * 0.4 : 0.9);
          dmy.updateMatrix();
          bugGlow.setMatrixAt(g, dmy.matrix);
          bugGlow.setColorAt(g, cS.set(sp2.glow ? sp2.color : sp2.rainbow ? `hsl(${(t * 120 + i * 40) % 360},90%,70%)` : '#fff4c0'));
          g++;
        }
      }
    });
    bugGlow.count = g;
    bugGlow.instanceMatrix.needsUpdate = true;
    if (bugGlow.instanceColor) bugGlow.instanceColor.needsUpdate = true;
    for (const k in bugMeshes) bugMeshes[k].instanceMatrix.needsUpdate = true;
    // aim marker
    aim = s.mode === 'pull' || s.tongue ? null : bestTarget(s, s.mode === 'ride' ? cam.yaw : s.yaw);
    if (aim) {
      aimRing.visible = true;
      aimRing.position.set(aim.x, aim.y + (aim.kind === 'bug' ? 0 : 0.2), aim.z);
      aimRing.quaternion.copy(camera.quaternion);
      const sc2 = aim.kind === 'bug' ? 0.8 : 1.4;
      aimRing.scale.setScalar(sc2 * (1 + Math.sin(t * 9) * 0.1));
      aimRing.material.color.set(aim.kind === 'pred' ? '#ff3b3b' : aim.kind === 'bug' ? '#ff6f91' : aim.kind === 'ride' ? '#5dff7a' : '#ffd34d');
    } else aimRing.visible = false;
    // lamps at night
    let lg = 0;
    if (night > 0.05)
      SCENERY.lamps.forEach((l, i) => {
        dmy.position.set(l.x + Math.sin(i * 1.3) * 0.5, l.y + 4.35, l.z + Math.cos(i * 1.3) * 0.5);
        dmy.quaternion.copy(camera.quaternion);
        dmy.scale.setScalar(3.2 * night);
        dmy.updateMatrix();
        lampGlow.setMatrixAt(lg, dmy.matrix);
        lampGlow.setColorAt(lg++, cS.set('#ffd98a'));
      });
    lampGlow.count = lg;
    lampGlow.instanceMatrix.needsUpdate = true;
    if (lampGlow.instanceColor) lampGlow.instanceColor.needsUpdate = true;
    // predators
    for (const k in preds) preds[k].visible = false;
    strikeRing.visible = strikeFill.visible = false;
    predDanger = 0;
    if (s.pred) {
      const pr = s.pred,
        g = preds[pr.kind],
        body = g.userData.body;
      g.visible = true;
      g.position.set(pr.x, pr.y + (pr.kind === 'owl' ? Math.sin(t * 7) * 0.15 : 0), pr.z);
      g.rotation.set(0, pr.yaw, 0);
      body.rotation.set(0, 0, 0);
      body.position.set(0, 0, 0);
      const walk = pr.state === 'stalk' || pr.state === 'come';
      if (pr.kind === 'heron') {
        if (walk) body.position.y = Math.abs(Math.sin(t * 9)) * 0.08;
        if (pr.state === 'windup') body.rotation.x = -0.45 * Math.min(1, pr.t / 0.25); // rear back
        if (pr.state === 'strike') body.rotation.x = 0.7; // stab down
        if (pr.state === 'stunned') body.rotation.z = Math.sin(t * 14) * 0.25;
      } else {
        if (pr.state === 'windup') body.rotation.x = -0.5;
        if (pr.state === 'strike') body.rotation.x = 0.9;
        if (pr.state === 'stunned') body.rotation.z = Math.sin(t * 14) * 0.3;
      }
      if (pr.state === 'windup' || pr.state === 'strike') {
        const k = pr.state === 'windup' ? Math.min(1, pr.t / PRED.windup) : 1;
        const gy = Math.max(0, pr.ty) + 0.06;
        strikeRing.visible = strikeFill.visible = true;
        strikeRing.position.set(pr.tx, gy, pr.tz);
        strikeFill.position.set(pr.tx, gy - 0.01, pr.tz);
        strikeFill.scale.setScalar(PRED.hitR * k);
        strikeRing.material.opacity = 0.5 + Math.sin(t * 30) * 0.3;
      }
      if (pr.state === 'notice' || pr.state === 'stalk' || pr.state === 'windup' || pr.state === 'strike') {
        const d = Math.hypot(pr.x - p.x, pr.z - p.z);
        predDanger = pr.state === 'windup' || pr.state === 'strike' ? 1 : clamp(1 - d / 18, 0.2, 0.7);
      }
    }
    // markers
    {
      const at = s.mail.state === 'carry' ? s.mail.to : s.mail.at;
      const st = STOPS[at];
      mailMark.position.set(st.x, st.y + 2.6 + Math.sin(t * 2) * 0.25, st.z);
      mailMark.userData.env.rotation.y = t * 1.5;
      mailMark.children[1].material.color.set(s.mail.state === 'carry' ? '#ffd34d' : '#ffffff');
    }
    HIDDEN.forEach((h, i) => {
      const m = hiddenMarks[i];
      m.visible = !s.stamps.has('hid:' + h.id);
      m.rotation.y = t * 2 + i;
      m.position.y = h.y + 0.6 + Math.sin(t * 2.5 + i) * 0.15;
    });
    STOPS.forEach((st, i) => {
      const m = cardMarks[i];
      if (!m) return;
      m.visible = !s.stamps.has('card:' + st.id) && !(s.mail.state === 'waiting' && s.mail.at === i) && !(s.mail.state === 'carry' && s.mail.to === i);
      m.children[0].rotation.y = t * 1.2 + i;
    });
    // butterflies (day) and drifting clouds
    for (let i = 0; i < BUT; i++) {
      const a = t * (0.25 + (i % 5) * 0.04) + i * 1.9,
        r = 8 + (i % 6) * 5;
      dmy.position.set(Math.cos(a) * r + Math.sin(t * 0.7 + i) * 2, LAND_Y + 1.2 + Math.sin(t * 2.3 + i) * 0.6 + (i % 3) * 0.5, Math.sin(a * 1.3) * r);
      dmy.rotation.set(0, -a, Math.sin(t * 3 + i) * 0.3);
      dmy.scale.setScalar(night > 0.5 ? 0 : 1.3);
      dmy.updateMatrix();
      butterflies.setMatrixAt(i, dmy.matrix);
    }
    butterflies.instanceMatrix.needsUpdate = true;
    // fountain spray
    for (let i = 0; i < sprayN; i++) {
      const ph = (t * 0.7 + i / sprayN) % 1,
        a = i * 2.4;
      dmy.position.set(Math.cos(a) * ph * 1.6, LAND_Y + 3.4 + ph * 2.2 - ph * ph * 3.6, Math.sin(a) * ph * 1.6);
      dmy.scale.setScalar(1);
      dmy.rotation.set(0, 0, 0);
      dmy.updateMatrix();
      spray.setMatrixAt(i, dmy.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
    // particles
    P.forEach((q, i) => {
      if (q.life > 0) {
        q.life -= dt;
        q.vy -= q.g * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
      }
      const a = Math.max(0, q.life / (q.max || 1));
      pPos[i * 3] = q.x || 0;
      pPos[i * 3 + 1] = q.life > 0 ? q.y : -999;
      pPos[i * 3 + 2] = q.z || 0;
      pCol[i * 3] = q.c?.[0] || 0;
      pCol[i * 3 + 1] = q.c?.[1] || 0;
      pCol[i * 3 + 2] = q.c?.[2] || 0;
      pSize[i] = q.life > 0 ? q.s * (0.4 + a) : 0;
    });
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
    pGeo.attributes.size.needsUpdate = true;
    // light + shadow follow the frog
    sun.position.set(p.x + SUN_DIR.x * 120, p.y + SUN_DIR.y * 120, p.z + SUN_DIR.z * 120);
    sun.target.position.set(p.x, p.y, p.z);
    rim.position.set(p.x + 46, p.y + 22, p.z - 22);
    rim.target.position.set(p.x, p.y, p.z);
    placeCamera(s, dt);
    sky.position.copy(camera.position);
  }
  const v = new T.Vector3();
  function screen(x, y, z) {
    v.set(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height2, behind: v.z > 1 };
  }
  // A postcard: a selfie camera in front of the frog, the place behind it.
  function postcard(s) {
    const p = s.pos;
    const saved = camera.position.clone(),
      savedQ = camera.quaternion.clone(),
      fov = camera.fov,
      aspect = camera.aspect;
    const away = cam.yaw + Math.PI + 0.5;
    camera.position.set(p.x + Math.sin(away) * 5.5, p.y + 1.8, p.z + Math.cos(away) * 5.5);
    camera.fov = 58;
    camera.aspect = 3 / 4;
    camera.updateProjectionMatrix();
    camera.lookAt(p.x, p.y + 1.4, p.z);
    renderer.setSize(300, 400, false);
    const keepYaw = frog.rotation.y;
    frog.rotation.y = away;
    const hide = [aimRing, mailMark, bugGlow, strikeRing, strikeFill, ...cardMarks.filter(Boolean)];
    const was = hide.map((m) => m.visible);
    hide.forEach((m) => (m.visible = false));
    renderer.render(scene, camera);
    const c2 = document.createElement('canvas');
    c2.width = 300;
    c2.height = 400;
    c2.getContext('2d').drawImage(renderer.domElement, 0, 0, 300, 400);
    const url = c2.toDataURL('image/jpeg', 0.82);
    hide.forEach((m, i) => (m.visible = was[i]));
    frog.rotation.y = keepYaw;
    camera.position.copy(saved);
    camera.quaternion.copy(savedQ);
    camera.fov = fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    resize();
    return url;
  }
  resize();
  snap(s0);
  return {
    renderer,
    scene,
    camera,
    resize,
    snap,
    update,
    render: () => renderer.render(scene, camera),
    screen,
    burst,
    postcard,
    croak() {
      croakT = 0.5;
    },
    orbit(dx, dy) {
      cam.yaw -= dx * 0.008;
      cam.pitch = clamp(cam.pitch + dy * 0.004, 0.12, 1.05);
      cam.manualT = 2.5;
    },
    get camYaw() {
      return cam.yaw;
    },
    get aim() {
      return aim;
    },
    get night() {
      return night;
    },
    get danger() {
      return predDanger;
    },
    predPos(s) {
      return s.pred ? { x: s.pred.x, y: s.pred.y + (s.pred.kind === 'owl' ? 1.6 : 3.6), z: s.pred.z } : null;
    },
    setDpr(d) {
      dpr = d;
      resize();
    },
    get dpr() {
      return dpr;
    },
  };
}
