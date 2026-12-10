// 鸽子邮差 — the 3D toy town. Loopit look: NeutralToneMapping, sky IBL, warm key + sky fill +
// cool rim, soft shadows that follow you, toy materials with ink outlines, gentle tilt-shift.
// Streets that are not alive yet are drawn sleepy (pale, unlit); when a street comes alive its
// houses regain colour, windows glow and awnings, bunting, lamps, a musician and neighbours appear.
import * as T from 'three';
import { HOUSES, STREETS, SLOTS, PILES, LINES, CATS, UPDRAFTS, LANES, DISTRICTS, CLOCK, LIGHTHOUSE, ISLAND, BOUNDS, WATER_Y, WINDMILLS, BALLOONS, CANAL_BOATS, RINGS, FEATHERS, RAINBOW, BELL_ZONE, balloonPos, canalBoatPos, groundH, groundKind, isWater, housesNear, roofAt, windowsOf, rng, TAU, clamp } from './rules.mjs';
import { merge, toyMaterial, outlineMaterial, rod, pigeonBodyGeo, pigeonHeadGeo, pigeonWing, pigeonWingTip, HEAD_AT, BUDDY_COATS, envelopeGeo, hatGeo, scarfGeo, bagGeo, catGeo, crowBody, crowWing, personGeo, armGeo, G } from './models.mjs';
import { houseParts, decorParts, officeParts, kioskParts, clockParts, lighthouseParts, propParts, lineParts, windmillTowerParts, windmillSailParts, balloonParts, canalBoatParts, shipParts, hotSpringParts, clockBellParts, featherParts } from './town.mjs';

const SUN_DIR = new T.Vector3(-0.5, 0.78, 0.38).normalize();
const SOFT_TAG = '/* PP_SOFT */';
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
// houses: sleepy (pale) until their street is alive; tagged glass glows once alive
function townMaterial(shared, alive) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.03 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAlive = { value: alive };
    sh.uniforms.uGlow = shared.uGlow;
    sh.vertexShader =
      'attribute float flap; uniform float uAlive[16]; varying float vAl; varying float vGl;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGl = step(99.5, flap);
        float si = mod(flap, 100.0) - 1.0;
        vAl = si < -0.5 ? 1.0 : uAlive[int(si + 0.5)];`,
      );
    sh.fragmentShader =
      'varying float vAl; varying float vGl; uniform float uGlow;\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          vec3 sleepy = mix(vec3(lum), diffuseColor.rgb, 0.68) * vec3(0.95, 0.96, 1.0);
          diffuseColor.rgb = mix(sleepy, diffuseColor.rgb, vAl);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.28) * vGl * mix(0.28, 1.0, vAl) * uGlow;`,
        );
  };
  m.customProgramCacheKey = () => 'town2';
  return m;
}

export function createView(canvas, skyPixels) {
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
  const SKY = new T.Color('#bfe6ff');
  scene.background = SKY.clone();
  scene.fog = new T.Fog(new T.Color('#cfeaff'), 130, 400);
  const camera = new T.PerspectiveCamera(62, 1, 0.3, 470);
  const shared = { uTime: { value: 0 }, uGlow: { value: 0.48 } };
  // Dynamic 3-mood atmosphere presets: day (clear vibrant sky), sunset (golden hour), night (fairy tale warm lights)
  const MOODS = {
    day:    { top: new T.Color('#1d8cf2'), hor: new T.Color('#a4e3ff'), gnd: new T.Color('#70b868'), sunC: new T.Color('#fff2cc'), sunI: 3.3,  hemiSky: new T.Color('#9cdcff'), hemiGnd: new T.Color('#dfbe88'), hemiI: 0.66, rimC: new T.Color('#cfe8ff'), rimI: 1.05, fog: new T.Color('#bce6ff'), hillC: new T.Color('#ffffff'), cloudE: new T.Color('#e8f0ff'), glow: 0.48, beam: 0.14, star: 0.0, sunDir: new T.Vector3(-0.5, 0.78, 0.38).normalize(), envI: 0.44 },
    sunset: { top: new T.Color('#3b4e9e'), hor: new T.Color('#ff9d62'), gnd: new T.Color('#8c5642'), sunC: new T.Color('#ffaa5a'), sunI: 3.4,  hemiSky: new T.Color('#ffb580'), hemiGnd: new T.Color('#7a4e5a'), hemiI: 0.62, rimC: new T.Color('#ffd090'), rimI: 1.15, fog: new T.Color('#ffba88'), hillC: new T.Color('#f0a296'), cloudE: new T.Color('#ffaa82'), glow: 1.15, beam: 0.34, star: 0.18, sunDir: new T.Vector3(-0.78, 0.26, 0.56).normalize(), envI: 0.40 },
    night:  { top: new T.Color('#0c1738'), hor: new T.Color('#284578'), gnd: new T.Color('#1d2c42'), sunC: new T.Color('#9cc4ff'), sunI: 1.55, hemiSky: new T.Color('#4a6ea8'), hemiGnd: new T.Color('#222a3e'), hemiI: 0.52, rimC: new T.Color('#7ea8ff'), rimI: 0.85, fog: new T.Color('#1f355c'), hillC: new T.Color('#284068'), cloudE: new T.Color('#25365a'), glow: 1.85, beam: 0.46, star: 0.95, sunDir: new T.Vector3(-0.42, 0.68, -0.58).normalize(), envI: 0.26 },
  };
  let moodName = 'day';
  const curSunDir = MOODS.day.sunDir.clone();
  function setMood(m) {
    if (MOODS[m]) moodName = m;
  }
  // sky dome + IBL
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: curSunDir.clone() },
      uTop: { value: MOODS.day.top.clone() },
      uHor: { value: MOODS.day.hor.clone() },
      uGnd: { value: MOODS.day.gnd.clone() },
      uSunCol: { value: MOODS.day.sunC.clone() },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uSun, uTop, uHor, uGnd, uSunCol; varying vec3 vD; void main(){ vec3 d = normalize(vD);
      vec3 c = d.y >= 0.0 ? mix(uHor, uTop, pow(d.y, 0.6)) : mix(uHor, uGnd, pow(-d.y, 0.5));
      float s = max(dot(d, normalize(uSun)), 0.0);
      c += uSunCol * (pow(s, 42.0) * 1.4 + pow(s, 6.0) * 0.22);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  {
    // The bundled atlas is the original sky prefiltered into a Three.js CubeUV map.
    const atlas = new T.DataTexture(skyPixels, 336, 128, T.RGBAFormat, T.HalfFloatType);
    atlas.mapping = T.CubeUVReflectionMapping;
    atlas.colorSpace = T.LinearSRGBColorSpace;
    atlas.minFilter = atlas.magFilter = T.LinearFilter;
    atlas.needsUpdate = true;
    scene.environment = atlas;
    scene.environmentIntensity = 0.44;
  }
  const skyDome = new T.Mesh(new T.SphereGeometry(400, 32, 16), skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -1;
  scene.add(skyDome);
  // Twinkling stars dome (visible in sunset/night)
  const starMat = new T.PointsMaterial({ color: '#fff8d6', size: 2.6, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = (() => {
    const pos = [];
    for (let i = 0; i < 240; i++) {
      const th = Math.random() * TAU;
      const ph = Math.acos(0.12 + Math.random() * 0.88);
      pos.push(Math.sin(ph) * Math.cos(th) * 370, Math.cos(ph) * 370, Math.sin(ph) * Math.sin(th) * 370);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    const pts = new T.Points(g, starMat);
    pts.frustumCulled = false;
    scene.add(pts);
    return pts;
  })();
  const sun = new T.DirectionalLight('#fff0d2', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.intensity = 0.72;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 });
  const rim = new T.DirectionalLight('#cfe4ff', 1.1);
  const hemi = new T.HemisphereLight('#bfe2ff', '#c8b090', 0.5);
  scene.add(sun, sun.target, rim, rim.target, hemi);

  const toy = toyMaterial(shared);
  const ink = outlineMaterial(shared, 0.035);
  const inkTown = outlineMaterial(shared, 0.07);
  const inkThin = outlineMaterial(shared, 0.02);
  const aliveU = new Float32Array(16);
  const town = townMaterial(shared, aliveU);
  const add = (g, x = 0, y = 0, z = 0, line = ink, parent = scene, cast = true, mat = toy) => {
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
      mesh.userData.line = o;
    }
    return mesh;
  }
  const R = rng(5150);

  // ── ground: streets in cobbles, plazas, yards, patchwork fields, the island, the sea ──
  {
    const X0 = BOUNDS.x0 - 90,
      X1 = BOUNDS.x1 + 90,
      Z0 = BOUNDS.z0 - 90,
      Z1 = BOUNDS.z1 + 60;
    const step = 6;
    const g = new T.PlaneGeometry(X1 - X0, Z1 - Z0, Math.round((X1 - X0) / step), Math.round((Z1 - Z0) / step));
    g.rotateX(-Math.PI / 2);
    g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3),
      stone = new Float32Array(p.count);
    const KC = { street: '#d9cdb8', plaza: '#eadbc2', quay: '#cfc2ac', wood: '#b8865a', sand: '#f6dea4', yard: '#a6d47a', water: '#7a9a8a' };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const k = groundKind(x, z);
      let h = groundH(x, z);
      p.setY(i, h);
      let c;
      if (k === 'grass') {
        // patchwork fields beyond the town, softer lawn near houses
        const fx = Math.floor((x + 1000) / 38),
          fz = Math.floor((z + 1000) / 30);
        const band = (fx * 7 + fz * 3) % 5;
        const near = Math.hypot(x, z) < 160 || (z > 150 && z < 340);
        c = near ? (Math.sin(x * 0.11 + z * 0.07) > 0.2 ? '#93d06c' : '#86c862') : ['#9ad46e', '#c8d870', '#86c25e', '#e0d27a', '#a8d878'][band];
        if (!near && Math.floor(z * 0.5) % 2 === 0 && band === 3) c = '#d4c46c';
      } else c = KC[k];
      cc.set(c);
      col[i * 3] = cc.r;
      col[i * 3 + 1] = cc.g;
      col[i * 3 + 2] = cc.b;
      stone[i] = k === 'street' || k === 'plaza' || k === 'quay' ? 1 : 0;
    }
    g.computeVertexNormals();
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('aStone', new T.BufferAttribute(stone, 1));
    const gm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    gm.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aStone; varying float vSt; varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vSt = aStone;');
      sh.fragmentShader =
        `varying float vSt; varying vec3 vWP;
        float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        ` +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 q = vWP * 0.35;
          float fw = clamp(1.0 - length(fwidth(q)) * 0.6, 0.0, 1.0);
          float n = vn(q) * 0.55 + vn(q * 2.7 + 7.0) * 0.3 + vn(q * 7.1 + 3.0) * 0.15 * fw;
          diffuseColor.rgb *= 1.0 + (n - 0.5) * 0.2;
          float st = smoothstep(0.3, 0.7, vSt);
          if (st > 0.0) {
            vec2 c = vWP.xz / 0.8;
            c.x += step(1.0, mod(floor(c.y), 2.0)) * 0.5;
            vec2 f = abs(fract(c) - 0.5);
            float fw2 = clamp(1.0 - length(fwidth(c)) * 1.4, 0.0, 1.0);
            float edge = smoothstep(0.34, 0.49, max(f.x, f.y)) * fw2;
            float tone = 0.93 + 0.12 * h3(vec3(floor(c), 2.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * tone * (1.0 - edge * 0.25), st);
          }`,
        );
    };
    const m = new T.Mesh(g, gm);
    m.receiveShadow = true;
    scene.add(m);
  }
  // water: canal + sea, gently animated with foam glints
  const waterMat = new T.MeshStandardMaterial({ color: '#45b8e6', roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92 });
  waterMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader =
      'varying vec3 vW; uniform float uTime;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float w = sin(vW.x * 0.35 + uTime * 1.3 + sin(vW.z * 0.2)) * sin(vW.z * 0.31 - uTime * 0.9);
        float w2 = sin(vW.x * 1.1 - uTime * 2.0) * sin(vW.z * 0.9 + uTime * 1.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 1.0, 1.0), smoothstep(0.78, 0.98, w) * 0.55 + smoothstep(0.9, 1.0, w2) * 0.3);
        diffuseColor.rgb *= 0.92 + 0.1 * sin(vW.x * 0.05 + vW.z * 0.04);`,
      );
  };
  {
    const sea = new T.Mesh(new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), waterMat);
    sea.position.y = WATER_Y;
    sea.receiveShadow = true;
    scene.add(sea);
  }
  // far hills and mountains frame the horizon
  let hillsMat;
  {
    const parts = [];
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU;
      const r = 380 + (i % 3) * 25;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r * 0.95 + 40;
      if (z > 200) continue; // the sea side stays open
      const h = 50 + ((i * 37) % 60);
      parts.push(['lowball', [x, -10, z], [70 + (i % 4) * 20, h * 0.8, 60], i % 2 ? '#bcdcd4' : '#c8e4dc']);
    }
    const hills = add(merge(parts), 0, 0, 0, null, scene, false);
    hillsMat = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
    hills.material = hillsMat;
  }

  // ── the town: houses merged per district ──
  // distance culling: small or detailed things switch off beyond a range (shorter on low quality)
  const culls = [];
  function cull(o, far, lowFar = far, c = null, r = null) {
    if (!c) {
      o.geometry.computeBoundingSphere();
      const bs = o.geometry.boundingSphere;
      c = bs.center.clone().applyMatrix4(o.matrixWorld);
      r = bs.radius;
    }
    culls.push({ o, c, r, far, lowFar });
  }
  // houses: walls and roofs merged per district (silhouettes from far away), windows/doors/
  // balconies merged per street (only drawn near you)
  function buildStreet(st) {
    const shell = [], details = [];
    for (const id of st.houses) {
      const parts = houseParts(HOUSES[id]);
      shell.push(...parts.slice(0, parts.detailFrom));
      details.push(...parts.slice(parts.detailFrom));
    }
    const walls = add(merge(shell), 0, 0, 0, inkTown, scene, true, town);
    cull(walls.children[0], 30, -999);
    const facade = add(merge(details), 0, 0, 0, null, scene, false, town);
    cull(facade, 14, 0);
  }
  for (const st of STREETS) if (st.d === 0) buildStreet(st);
  const remainingStreets = STREETS.filter(st => st.d !== 0);
  let buildDelay = 0.16;
  // street decorations (hidden until alive)
  const decor = new Map();
  function makeDecor(st) {
    const g = merge(decorParts(st));
    const m = new T.Mesh(g, town);
    m.castShadow = true;
    m.receiveShadow = true;
    m.add(new T.Mesh(g, ink));
    // grow from the street floor
    const pivot = new T.Group();
    const c = g.boundingBox.getCenter(new T.Vector3());
    pivot.position.set(c.x, g.boundingBox.min.y, c.z);
    m.position.set(-c.x, -g.boundingBox.min.y, -c.z);
    pivot.add(m);
    pivot.visible = false;
    scene.add(pivot);
    g.computeBoundingSphere();
    cull(m, 140, 85, c.clone(), g.boundingSphere.radius);
    cull(m.children[0], 80, 0, c.clone(), g.boundingSphere.radius);
    return { pivot, k: 0 };
  }
  // landmarks, props, obstacle lines
  add(merge(officeParts()), 0, 0, 0, inkTown);
  for (const p of PILES.slice(1)) {
    const k = add(merge(kioskParts(p)), 0, 0, 0, inkTown);
    k.updateMatrixWorld();
    cull(k, 170, 110);
    cull(k.children[0], 90, 0);
  }
  add(merge(clockParts()), 0, 0, 0, inkTown, scene, true, town);
  const clockHands = [];
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    for (const [len, w] of [[2.0, 0.25], [2.7, 0.16]]) {
      const hand = new T.Group();
      hand.position.set(CLOCK.x + Math.sin(a) * 5.45, CLOCK.base + CLOCK.h - 6, CLOCK.z + Math.cos(a) * 5.45);
      hand.rotation.y = a;
      add(merge([['box', [0, len / 2, 0], [w, len, 0.1], '#2a2a36']]), 0, 0, 0, null, hand, false);
      scene.add(hand);
      clockHands.push({ hand, len });
      cull(hand, 120, 60, hand.position.clone(), 3);
    }
  }
  add(merge(lighthouseParts()), 0, 0, 0, inkTown, scene, true, town);
  const beam = new T.Mesh(new T.ConeGeometry(4, 60, 16, 1, true).translate(0, -30, 0).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide }));
  beam.position.set(LIGHTHOUSE.x, 1.2 + LIGHTHOUSE.h + 2, LIGHTHOUSE.z);
  scene.add(beam);
  add(merge(propParts()), 0, 0, 0, ink);
  add(merge(lineParts()), 0, 0, 0, null, scene, false);

  // ── V0.2 Dynamic Landmarks: Windmills, Balloons, Canal Boats, Tall Ship, Hot Spring, Rainbow, Bell, Rings & Feathers ──
  const windmills = WINDMILLS.map((w) => {
    add(merge(windmillTowerParts(w)), 0, 0, 0, inkTown, scene, true, town);
    const hub = new T.Group();
    hub.position.set(w.x + Math.sin(w.yaw) * 2.4, w.base + w.h - 1.2, w.z + Math.cos(w.yaw) * 2.4);
    hub.rotation.y = w.yaw;
    add(merge(windmillSailParts(w.r)), 0, 0, 0, ink, hub, true, toy);
    scene.add(hub);
    return { hub, phase: w.phase };
  });

  const balloons = BALLOONS.map((b) => {
    const g = new T.Group();
    add(merge(balloonParts(b.c1, b.c2)), 0, 0, 0, ink, g, true, town);
    scene.add(g);
    return { g, b };
  });

  const canalBoats = CANAL_BOATS.map((b) => {
    const g = new T.Group();
    add(merge(canalBoatParts(b.col, b.sail)), 0, 0, 0, ink, g, true, town);
    scene.add(g);
    return { g, b };
  });

  const shipMesh = add(merge(shipParts()), 0, 0, 0, ink, scene, true, town);
  add(merge(hotSpringParts()), 0, 0, 0, ink, scene, false, town);

  // Hanging golden clock bell
  const clockBell = new T.Group();
  clockBell.position.set(BELL_ZONE.x, BELL_ZONE.y + 1.5, BELL_ZONE.z);
  add(merge(clockBellParts()), 0, 0, 0, ink, clockBell, false, toy);
  scene.add(clockBell);
  let bellSwing = 0;

  // Cross-sea Rainbow arch spanning from Harbour to Far Island!
  const rainbowGroup = new T.Group();
  {
    const rbCols = ['#ff4b4b', '#ff9632', '#ffe038', '#48d85c', '#36b8ff', '#6274ff', '#b25cff'];
    const dx = RAINBOW.bx - RAINBOW.ax, dz = RAINBOW.bz - RAINBOW.az;
    const span = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    rainbowGroup.position.set((RAINBOW.ax + RAINBOW.bx) / 2, 0, (RAINBOW.az + RAINBOW.bz) / 2);
    rainbowGroup.rotation.y = yaw + Math.PI / 2;
    rbCols.forEach((col, i) => {
      const r = span * 0.44 - i * 1.15;
      const arc = new T.Mesh(
        new T.TorusGeometry(r, 0.55, 8, 48, Math.PI),
        new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.46, depthWrite: false, side: T.DoubleSide })
      );
      arc.position.y = -2;
      rainbowGroup.add(arc);
    });
    scene.add(rainbowGroup);
  }

  // 18 Golden Sky Rings (spinning aerial boost hoops)
  const skyRingOuterG = new T.TorusGeometry(1, 0.08, 10, 32);
  const skyRingInnerG = new T.TorusGeometry(0.84, 0.03, 8, 28);
  const skyRings = RINGS.map((R0) => {
    const g = new T.Group();
    g.position.set(R0.x, R0.y, R0.z);
    g.rotation.y = R0.yaw;
    const matO = new T.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffaa18', emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.2 });
    const matI = new T.MeshBasicMaterial({ color: '#fff8c8', transparent: true, opacity: 0.65, depthWrite: false });
    const mO = new T.Mesh(skyRingOuterG, matO);
    const mI = new T.Mesh(skyRingInnerG, matI);
    mO.scale.setScalar(R0.r);
    mI.scale.setScalar(R0.r);
    g.add(mO, mI);
    scene.add(g);
    return { g, mO, mI, matO, matI, R0 };
  });

  // 15 Hidden Golden Feathers
  const featherG = merge(featherParts());
  const featherHaloG = new T.TorusGeometry(1.15, 0.06, 8, 24);
  const feathers = FEATHERS.map((F) => {
    const g = new T.Group();
    g.position.set(F.x, F.y, F.z);
    const m = add(featherG, 0, 0, 0, inkThin, g, false, toy);
    const halo = new T.Mesh(featherHaloG, new T.MeshBasicMaterial({ color: '#ffe878', transparent: true, opacity: 0.55, depthWrite: false }));
    g.add(halo);
    scene.add(g);
    return { g, m, halo, F };
  });

  // Dynamic shockwave rings (triggered on Sky Ring boost or Clock Bell chime!)
  const shockRings = [];
  function spawnShockRing(x, y, z, col = '#ffd23f', maxR = 14) {
    const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false });
    const m = new T.Mesh(new T.RingGeometry(0.75, 1.0, 32), mat);
    m.position.set(x, y, z);
    m.rotation.x = Math.PI / 2;
    scene.add(m);
    shockRings.push({ m, mat, t: 0, dur: 0.65, maxR });
  }
  // trees, bushes, palms
  {
    const treeG = merge([
      ['cyl', [0, 1.6, 0], [0.35, 3.2, 0.35], '#8a5a3a'],
      ['lowball', [0, 4.2, 0], [2.3, 2.2, 2.3], 'tint'],
      ['lowball', [0.9, 5.3, 0.4], [1.5, 1.4, 1.5], 'tint'],
      ['lowball', [-0.8, 5.0, -0.6], [1.4, 1.3, 1.4], 'tint'],
    ]);
    const palmG = merge([
      rod([0, 0, 0], [0.8, 6, 0], 0.28, '#b08a5a'),
      ...Array.from({ length: 6 }, (_, i) => ['lowball', [0.8 + Math.cos(i * 1.05) * 1.5, 6.1, Math.sin(i * 1.05) * 1.5], [1.9, 0.18, 0.55], '#4fb86a', [0, -i * 1.05, -0.3]]),
      ['ball', [0.8, 5.8, 0.3], [0.3, 0.3, 0.3], '#8a5a3a'],
    ]);
    const trees = [],
      palms = [],
      bushes = [];
    const blocked = (x, z, m) => HOUSES.some((h) => x > h.b[0] - m && x < h.b[2] + m && z > h.b[1] - m && z < h.b[3] + m) || ['street', 'plaza', 'water', 'quay', 'wood'].includes(groundKind(x, z)) || (Math.abs(x) < 12 && z > -10 && z < 10);
    for (let i = 0; i < 2600 && trees.length < 300; i++) {
      const x = BOUNDS.x0 + 10 + R() * (BOUNDS.x1 - BOUNDS.x0 - 20),
        z = BOUNDS.z0 + 10 + R() * (BOUNDS.z1 - BOUNDS.z0 - 20);
      if (blocked(x, z, 3)) continue;
      const k = groundKind(x, z);
      if (z > 150) {
        if (k === 'sand' || R() < 0.5) palms.push({ x, y: groundH(x, z), z, s: 0.9 + R() * 0.5, r: R() * 6 });
        continue;
      }
      const inTown = k === 'yard';
      if (!inTown && R() < 0.55) continue;
      trees.push({ x, y: groundH(x, z), z, s: 0.8 + R() * 0.7, r: R() * 6, c: ['#5cbf5a', '#4fb050', '#6cc85e', '#8ad060', '#f0a848'][Math.floor(R() * (inTown ? 4 : 5))] });
      if (R() < 0.4) bushes.push({ x: x + 2.5, y: groundH(x, z), z: z + 1, s: 0.7 + R() * 0.5, r: R() * 6, c: ['#5cbf5a', '#7ad06a'][i % 2] });
    }
    // trees in 100 m chunks so far chunks can switch off
    const bushG = merge([['lowball', [0, 0.6, 0], [1.4, 1.1, 1.2], 'tint'], ['lowball', [0.7, 0.9, 0.3], [0.9, 0.8, 0.9], 'tint']]);
    const chunked = (g, list, cast, far, lowFar) => {
      const cells = new Map();
      for (const o of list) {
        const k = Math.floor(o.x / 200) + ',' + Math.floor(o.z / 200);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(o);
      }
      for (const [k, l] of cells) {
        const [i, j] = k.split(',').map(Number);
        const m = scatter(g, l, ink, cast);
        const c = new T.Vector3(i * 200 + 100, 5, j * 200 + 100);
        cull(m, far, lowFar, c, 141);
        cull(m.userData.line, -60, -999, c, 141);
      }
    };
    chunked(treeG, trees, true, 220, 120);
    chunked(palmG, palms, true, 220, 120);
    chunked(bushG, bushes, false, 80, 0);
  }
  // clouds: soft cartoon puffs in the sky; thick banks over districts still locked away
  const cloudMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, emissive: '#e8f0ff', emissiveIntensity: 0.25, transparent: true });
  const cloudG = (n, rx, rz, r0, seed) => {
    const RR = rng(seed);
    const parts = [];
    for (let i = 0; i < n; i++) parts.push(['lowball', [(RR() - 0.5) * rx, (RR() - 0.2) * r0 * 0.6, (RR() - 0.5) * rz], [r0 * (0.6 + RR() * 0.6), r0 * (0.45 + RR() * 0.35), r0 * (0.6 + RR() * 0.6)], '#ffffff']);
    return merge(parts);
  };
  {
    const parts = [];
    for (let i = 0; i < 22; i++) {
      const a = R() * TAU,
        r = 220 + R() * 160;
      parts.push([cloudG(7, 40, 18, 9, i), [Math.cos(a) * r, 80 + R() * 60, Math.sin(a) * r], [1, 1, 1], 'vc']);
    }
    scene.add(new T.Mesh(merge(parts), cloudMat));
  }
  const lockClouds = DISTRICTS.map((D, i) => {
    if (i === 0) return null;
    const B = D.box;
    const w = B[2] - B[0],
      dd = B[3] - B[1];
    const parts = [];
    for (let k = 0; k < 6; k++) parts.push([cloudG(8, w * 0.3, dd * 0.3, 8 + R() * 4, 100 + i * 20 + k), [B[0] + w * (0.15 + R() * 0.7), 34 + R() * 12 + (i === 2 ? 12 : 0), B[1] + dd * (0.15 + R() * 0.7)], [1, 1, 1], 'vc']);
    const geo = merge(parts);
    const g = new T.Mesh(geo, cloudMat.clone());
    const o = new T.Mesh(geo, outlineMaterial(shared, 0.25, '#b8c8e0'));
    g.add(o);
    scene.add(g);
    return { g, o, k: 1 };
  });

  // ── target windows: shutters, a letter sticker while it waits, a warm pane and a ✓ badge after ──
  const NS = SLOTS.length;
  const shutterG = merge([['box', [0.29, 0, 0], [0.58, 1.6, 0.1], 'tint']]);
  const shutters = new T.InstancedMesh(shutterG, toy, NS * 2);
  const stickers = new T.InstancedMesh(merge([['box', [0, 0, 0], [0.56, 0.07, 0.38], 'tint'], ['box', [0.16, 0.04, -0.09], [0.12, 0.02, 0.12], '#ff5a5a']]), toy, NS);
  const panes = new T.InstancedMesh(new T.PlaneGeometry(1.1, 1.45), new T.MeshBasicMaterial({ color: '#ffd77a' }), NS);
  const badges = new T.InstancedMesh(merge([['cyl6', [0, 0, 0], [0.32, 0.06, 0.32], '#4fc86a', [Math.PI / 2, 0, 0]], ['box', [-0.07, -0.03, 0.04], [0.1, 0.24, 0.04], '#ffffff', [0, 0, 0.7]], ['box', [0.06, 0.02, 0.04], [0.1, 0.36, 0.04], '#ffffff', [0, 0, -0.6]]]), toy, NS);
  for (const im of [shutters, stickers, panes, badges]) {
    im.frustumCulled = false;
    scene.add(im);
  }
  shutters.castShadow = true;

  const slotFx = SLOTS.map((S) => ({ open: 0, want: 0, t: 0 }));
  const slotYaw = (S) => {
    const H = HOUSES[S.house];
    return Math.atan2(H.nx, H.nz);
  };
  function placeSlot(i) {
    const S = SLOTS[i],
      H = HOUSES[S.house],
      f = slotFx[i];
    const yaw = slotYaw(S);
    const rx = Math.cos(yaw),
      rz = -Math.sin(yaw); // right along the facade (looking out)
    const o = f.open;
    for (const sd of [-1, 1]) {
      // hinge at the window edge; closed = covering the glass, open = folded flat on the wall
      dmy.position.set(S.glass.x + H.nx * 0.18 + rx * sd * 0.6, S.glass.y, S.glass.z + H.nz * 0.18 + rz * sd * 0.6);
      dmy.rotation.set(0, sd < 0 ? yaw - o * 2.6 : yaw + Math.PI + o * 2.6, 0);
      dmy.scale.set(1, 1, 1);
      dmy.updateMatrix();
      shutters.setMatrixAt(i * 2 + (sd > 0 ? 1 : 0), dmy.matrix);
      shutters.setColorAt(i * 2 + (sd > 0 ? 1 : 0), cc.set(H.shutter));
    }
    const sk = 1 - o;
    dmy.position.set(S.glass.x + H.nx * 0.3, S.glass.y + 0.1, S.glass.z + H.nz * 0.3);
    dmy.rotation.set(Math.PI / 2, yaw, 0, 'YXZ');
    dmy.scale.setScalar(sk * 1.25 + (f.want ? Math.sin(time * 6) * 0.08 : 0));
    dmy.updateMatrix();
    stickers.setMatrixAt(i, dmy.matrix);
    stickers.setColorAt(i, cc.set(f.want ? '#ffe27a' : '#ffffff'));
    dmy.position.set(S.glass.x + H.nx * 0.14, S.glass.y + 0.02, S.glass.z + H.nz * 0.14);
    dmy.rotation.set(0, yaw, 0);
    dmy.scale.setScalar(o > 0.05 ? 1 : 0.0001);
    dmy.updateMatrix();
    panes.setMatrixAt(i, dmy.matrix);
    dmy.position.set(S.glass.x + H.nx * 0.2 + rx * 1.15, S.glass.y + 0.75, S.glass.z + H.nz * 0.2 + rz * 1.15);
    dmy.scale.setScalar(o > 0.5 ? Math.min(1, (o - 0.5) * 2) * (1 + Math.max(0, 1 - f.t) * 0.6) : 0.0001);
    dmy.updateMatrix();
    badges.setMatrixAt(i, dmy.matrix);
  }
  let time = 0;
  for (let i = 0; i < NS; i++) placeSlot(i);
  // residents who lean out to take the letter
  const residents = Array.from({ length: 5 }, (_, i) => {
    const g = new T.Group();
    g.scale.setScalar(1.3);
    add(personGeo(i * 5 + 1, 'lean'), 0, -0.9, -0.1, ink, g, false);
    const arm = new T.Group();
    arm.position.set(0.32, -0.3, 0.05);
    add(armGeo(i * 5 + 1), 0, 0, 0, ink, arm, false);
    g.add(arm);
    g.visible = false;
    scene.add(g);
    return { g, arm, t: 99, slot: -1 };
  });
  let resI = 0;
  let cine = { t: 9, dur: 1, slot: -1, last: -9 };

  // ── the pigeon rig (and the buddies) ──
  function makePigeon(coat, sc = 1, low = false) {
    const root = new T.Group();
    const tilt = new T.Group();
    tilt.rotation.order = 'YXZ';
    root.add(tilt);
    const body = add(pigeonBodyGeo(coat, low), 0, 0, 0, ink, tilt);
    const head = new T.Group();
    head.position.set(...HEAD_AT);
    add(pigeonHeadGeo(coat, low), 0, 0, 0, ink, head);
    tilt.add(head);
    const wl = new T.Group(),
      wr = new T.Group();
    wl.position.set(-0.28, 0.14, 0.04);
    wr.position.set(0.28, 0.14, 0.04);
    add(pigeonWing(-1, coat, low), 0, 0, 0, ink, wl);
    add(pigeonWing(1, coat, low), 0, 0, 0, ink, wr);
    const tl = new T.Group(),
      tr = new T.Group();
    tl.position.set(-0.5, 0, -0.06);
    tr.position.set(0.5, 0, -0.06);
    add(pigeonWingTip(-1, coat, low), 0, 0, 0, low ? null : ink, tl);
    add(pigeonWingTip(1, coat, low), 0, 0, 0, low ? null : ink, tr);
    wl.add(tl);
    wr.add(tr);
    tilt.add(wl, wr);
    root.scale.setScalar(sc);
    scene.add(root);
    // small-part outlines that the low quality tier drops
    const inks = [wl, wr, tl, tr].flatMap((g) => g.children.flatMap((m) => m.children));
    return { root, tilt, body, head, wl, wr, tl, tr, inks, ph: Math.random() * 6, flap: 0, sq: 0, hy: 0 };
  }
  const me = makePigeon(undefined, 1.4);
  const stack = new T.Group();
  stack.position.set(0, 0.3, -0.3);
  me.tilt.add(stack);
  const envG = envelopeGeo();
  const envCols = ['#fff6e2', '#ffe8c0', '#e8f4ff', '#ffe4ec', '#f0ffe8'];
  // the letter stack: one instanced pile (and its ink)
  const stackEnv = new T.InstancedMesh(envG, toy, 12);
  const stackInk = new T.InstancedMesh(envG, inkThin, 12);
  stackInk.instanceMatrix = stackEnv.instanceMatrix;
  stackEnv.frustumCulled = stackInk.frustumCulled = false;
  stack.add(stackEnv, stackInk);
  const string = add(merge([['box', [0, 0, 0], [0.06, 1, 0.42], '#c8302c']]), 0, 0, 0, null, stack, false);
  const beakEnv = add(envG, 0, -0.06, 0.46, null, me.head, false);
  beakEnv.scale.setScalar(0.7);
  beakEnv.rotation.set(0.2, 0, 0.1);
  const wear = { hat: null, scarf: null, bag: null, trail: 'mist' };
  function setWear(w) {
    wear.trail = w.trail || 'mist';
    for (const k of ['hat', 'scarf', 'bag']) {
      if (wear[k]) wear[k].parent.remove(wear[k]);
      wear[k] = null;
      const g = k === 'hat' ? hatGeo(w.hat) : k === 'scarf' ? scarfGeo(w.scarf) : bagGeo(w.bag);
      if (!g) continue;
      // hats sit on the (bigger) head, scarves on the neck band
      if (k === 'hat') {
        wear[k] = add(g, 0, -0.44, -0.462, ink, me.head, false);
        wear[k].scale.setScalar(1.1);
      } else if (k === 'scarf') {
        wear[k] = add(g, 0, 0.0, -0.13, ink, me.tilt, false);
        wear[k].scale.setScalar(1.05);
      } else wear[k] = add(g, 0, 0, 0, ink, me.tilt, false);
    }
  }
  let trailT = 0, trailIdx = 0;
  const meShadow = new T.Mesh(new T.CircleGeometry(0.9, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#1e2a33', transparent: true, opacity: 0.3, depthWrite: false }));
  meShadow.renderOrder = 2;
  scene.add(meShadow);
  const buddies = BUDDY_COATS.map((c) => {
    const b = makePigeon(c, 1.0, true);
    b.env = add(envG, 0, -0.06, 0.46, null, b.head, false);
    b.env.scale.setScalar(0.7);
    b.root.visible = false;
    return b;
  });
  // cats and the crow
  const cats = CATS.map((C) => {
    const g = new T.Group();
    const m = add(catGeo(C.coat), 0, 0, 0, ink, g);
    g.position.set(C.x, C.y, C.z);
    g.rotation.y = C.yaw;
    scene.add(g);
    return { g, m };
  });
  const crow = makePigeon(undefined, 1.3, true);
  crow.tilt.remove(crow.body, crow.wl, crow.wr, crow.head);
  crow.body = add(crowBody(), 0, 0, 0, ink, crow.tilt);
  crow.wl = new T.Group();
  crow.wr = new T.Group();
  crow.wl.position.set(-0.3, 0.12, 0);
  crow.wr.position.set(0.3, 0.12, 0);
  add(crowWing(-1), 0, 0, 0, ink, crow.wl);
  add(crowWing(1), 0, 0, 0, ink, crow.wr);
  crow.tilt.add(crow.wl, crow.wr);
  crow.root.visible = false;
  // dropped letters fluttering
  const dropMeshes = Array.from({ length: 16 }, () => {
    const m = add(envG, 0, 0, 0, inkThin, scene, false);
    m.scale.setScalar(1.6);
    m.visible = false;
    return m;
  });
  // letters that reached the ground: lie there a moment, then puff back to the kiosk
  const homing = Array.from({ length: 8 }, () => {
    const m = add(envG, 0, 0, 0, inkThin, scene, false);
    m.scale.setScalar(1.6);
    m.visible = false;
    return { m, t: 9, x: 0, y: 0, z: 0, kx: 0, ky: 0, kz: 0, ph: 0 };
  });
  let homeI = 0;
  // updrafts: a column of tumbling leaves; wind lanes: streaming chevrons
  const leafG = merge([['box', [0, 0, 0], [0.5, 0.05, 0.3], 'tint']]);
  const leafN = UPDRAFTS.length * 12;
  const leaves = new T.InstancedMesh(leafG, toy, leafN);
  leaves.frustumCulled = false;
  scene.add(leaves);
  const swirl = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 20, 1, true), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false, side: T.DoubleSide }), UPDRAFTS.length);
  swirl.frustumCulled = false;
  swirl.visible = false; // the leaves say it better
  scene.add(swirl);
  const chevG = merge([['box', [-0.35, 0, 0], [0.9, 0.08, 0.16], '#ffffff', [0, 0.6, 0]], ['box', [0.35, 0, 0], [0.9, 0.08, 0.16], '#ffffff', [0, -0.6, 0]]]);
  const chevN = LANES.length * 26;
  const chevrons = new T.InstancedMesh(chevG, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), chevN);
  chevrons.frustumCulled = false;
  scene.add(chevrons);
  // speed lines around you when you dive
  const streakN = 60;
  const streaks = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.035, 2.2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }), streakN);
  streaks.frustumCulled = false;
  scene.add(streaks);
  const streak = Array.from({ length: streakN }, () => ({ a: Math.random() * TAU, r: 1.6 + Math.random() * 3.5, z: Math.random() * 26 - 6 }));
  // kiosk beacons: a slow golden ring above each open kiosk
  const ringMat = new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide });
  const beacons = PILES.map((p) => {
    const m = new T.Mesh(new T.TorusGeometry(3.6, 0.16, 8, 40).rotateX(Math.PI / 2), ringMat);
    m.position.set(p.x, p.y + 0.6, p.z + (p.kind === 'office' ? -2.5 : 0));
    scene.add(m);
    return m;
  });

  // ── particles ──
  const PN = 500;
  const pm = new T.InstancedMesh(merge([['box', [0, 0, 0], [1, 0.25, 1], '#ffffff']]), new T.MeshBasicMaterial({ color: '#ffffff' }), PN);
  pm.frustumCulled = false;
  pm.instanceColor = new T.InstancedBufferAttribute(new Float32Array(PN * 3), 3);
  scene.add(pm);
  const PS = Array.from({ length: PN }, () => ({ life: 0 }));
  let pi = 0;
  function burst(x, y, z, colors, n = 12, speed = 4, size = 0.2, grav = 9, up = 2, drag = 0) {
    const cs = [].concat(colors);
    for (let i = 0; i < n; i++) {
      const p = PS[pi];
      pi = (pi + 1) % PN;
      const a = Math.random() * TAU,
        sp = speed * (0.4 + Math.random() * 0.6);
      Object.assign(p, { x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up + Math.random() * speed * 0.6, life: 0.7 + Math.random() * 0.6, s: size * (0.6 + Math.random() * 0.8), g: grav, c: cs[i % cs.length], rx: Math.random() * 6, ry: Math.random() * 6, drag });
      p.max = p.life;
    }
  }

  // ── tilt-shift post ──
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: rt.texture }, uRes: { value: new T.Vector2(4, 4) }, uFocus: { value: 0.4 }, uBand: { value: 0.26 }, uMax: { value: 2.2 }, uSpeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiff; uniform vec2 uRes; uniform float uFocus; uniform float uBand; uniform float uMax; uniform float uSpeed; varying vec2 vUv;
      void main(){
        float d = vUv.y > uFocus ? (vUv.y - uFocus) * 0.8 : (uFocus - vUv.y) * 1.3;
        float r = uMax * smoothstep(uBand, uBand + 0.4, d);
        vec2 toC = vUv - vec2(0.5, 0.45);
        r += uSpeed * 3.0 * smoothstep(0.25, 0.7, length(toC));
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
        float v = smoothstep(1.25, 0.45, length((vUv - 0.5) * vec2(1.0, 1.3)));
        gl_FragColor = vec4(c.rgb * mix(0.84 - uSpeed * 0.1, 1.0, v), 1.0);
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
  const cam = { x: 0, y: 12, z: 6, yaw: Math.PI, shake: 0, fov: 62, roll: 0, lx: 0, ly: 10, lz: -10, intro: 0, arm: 1, side: 0.22 };
  const v3 = new T.Vector3(),
    up = new T.Vector3(),
    tmp = new T.Vector3();
  const sm = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  let baseFov = 62;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function camBlocked(x, y, z) {
    for (const H of housesNear(x, z)) if (x > H.b[0] - 0.6 && x < H.b[2] + 0.6 && z > H.b[1] - 0.6 && z < H.b[3] + 0.6 && y < roofAt(H, x, z) + 0.8) return roofAt(H, x, z) + 0.8;
    return 0;
  }

  // ── per frame ──
  function update(s, dt, ui = {}) {
    time = shared.uTime.value += dt;
    {
      const cx = camera.position.x,
        cz = camera.position.z,
        low = qual < 0.8;
      for (const c of culls) c.o.visible = Math.hypot(c.c.x - cx, c.c.z - cz) - c.r < (low ? c.lowFar : c.far);
    }
    const P = s.p;
    if (remainingStreets.length && (buildDelay -= dt) <= 0) {
      // Nearest street first; spread geometry creation across frames on entry.
      const distance = st => Math.hypot((st.a[0] + st.b[0]) / 2 - P.x, (st.a[1] + st.b[1]) / 2 - P.z);
      remainingStreets.sort((a,b) => distance(a) - distance(b));
      buildStreet(remainingStreets.shift());
      buildDelay = 0.09;
    }
    let addedDecor = false;
    // alive streets: tint uniforms and decorations growing in
    for (let i = 0; i < STREETS.length; i++) {
      const want = s.alive.has(i) ? 1 : 0;
      aliveU[i] += (want - aliveU[i]) * Math.min(1, dt * 1.6);
      if (ui.instant) aliveU[i] = want;
      if (!decor.has(i)) {
        if (!want || addedDecor) continue;
        decor.set(i, makeDecor(STREETS[i]));
        addedDecor = true;
      }
      const D = decor.get(i);
      if (want) {
        D.pivot.visible = true;
        D.k = ui.instant ? 1 : Math.min(1, D.k + dt * 0.7);
        const e = D.k;
        const el = 1 - Math.pow(1 - e, 3) + Math.sin(e * Math.PI) * 0.18;
        D.pivot.scale.set(1, Math.max(0.001, el), 1);
      } else {
        D.pivot.visible = false;
        D.k = 0;
      }
    }
    // locked clouds drift; on unlock they lift and thin away
    lockClouds.forEach((L, i) => {
      if (!L) return;
      const open = i < s.unlocked;
      L.k += ((open ? 0 : 1) - L.k) * Math.min(1, dt * (ui.instant ? 99 : 0.5));
      L.g.visible = L.k > 0.02;
      L.g.position.y = (1 - L.k) * 40;
      L.g.material.opacity = L.k;
      L.o.visible = L.k > 0.6 && qual > 0.8;
      L.g.position.x = Math.sin(time * 0.1 + i) * 4;
    });
    // target windows: shutters swing open when delivered; carried letters make their sticker glow
    const carried = new Set(s.letters.map((l) => l.h));
    for (let i = 0; i < NS; i++) {
      const f = slotFx[i];
      const on = s.del.has(i) ? 1 : 0;
      const want = carried.has(i) ? 1 : 0;
      const before = f.open;
      f.open += (on - f.open) * Math.min(1, dt * (ui.instant ? 99 : 5));
      f.t += dt;
      if (Math.abs(f.open - before) > 0.0005 || want !== f.want || want || (on && f.t < 1.2)) {
        f.want = want;
        placeSlot(i);
        shutters.instanceMatrix.needsUpdate = stickers.instanceMatrix.needsUpdate = panes.instanceMatrix.needsUpdate = badges.instanceMatrix.needsUpdate = true;
        if (stickers.instanceColor) stickers.instanceColor.needsUpdate = true;
        if (shutters.instanceColor) shutters.instanceColor.needsUpdate = true;
      }
    }
    // residents
    for (const r of residents) {
      if (r.t > 4.2) {
        r.g.visible = false;
        continue;
      }
      r.t += dt;
      const S = SLOTS[r.slot],
        H = HOUSES[S.house];
      const lean = Math.min(1, r.t * 3) * (r.t > 3.6 ? Math.max(0, 1 - (r.t - 3.6) * 2) : 1);
      r.g.visible = lean > 0.02;
      r.g.position.set(S.glass.x + H.nx * (lean * 0.75 - 0.4), S.glass.y - 0.35 + lean * 0.1, S.glass.z + H.nz * (lean * 0.75 - 0.4));
      r.g.rotation.set(lean * 0.35, Math.atan2(H.nx, H.nz), 0, 'YXZ');
      r.arm.rotation.z = -2.5 + Math.sin(r.t * 11) * 0.6;
    }
    // the hero (the low tier drops the small outlines)
    {
      const hi = qual > 0.8;
      for (const R0 of [me, ...buddies]) for (const o of R0.inks) o.visible = hi;
      stackInk.visible = hi && s.letters.length > 0;
      for (const k in wear) if (wear[k] && k !== 'hat' && k !== 'trail') wear[k].children[0].visible = hi;
    }
    const flying = !s.perch;
    const spd = P.v;
    me.root.position.set(P.x, P.y + (s.perch ? 0.45 + Math.abs(Math.sin(time * 2)) * 0.02 : 0), P.z);
    me.root.rotation.y = P.yaw;
    const roll = flying ? clamp(P.turn * 0.42, -0.8, 0.8) : 0;
    me.tilt.rotation.x += ((flying ? -P.pitch * 0.9 : -0.05 + Math.sin(time * 1.3) * 0.04) - me.tilt.rotation.x) * Math.min(1, dt * 8);
    me.tilt.rotation.z += (roll - me.tilt.rotation.z) * Math.min(1, dt * 8);
    animWings(me, s.perch ? 'perch' : s.land ? 'land' : P.pitch < -0.3 ? 'dive' : P.flap > 0.3 ? 'flap' : 'glide', dt, P.flap);
    // the head looks toward the nearest window it carries a letter for (or the way it turns)
    {
      let want = -P.turn * 0.35;
      let bd = 40;
      for (const l of s.letters) {
        const S = SLOTS[l.h];
        const d = Math.hypot(S.win.x - P.x, S.win.z - P.z);
        if (d < bd) {
          bd = d;
          want = wrap(Math.atan2(S.win.x - P.x, S.win.z - P.z) - P.yaw);
        }
      }
      if (s.perch) want = Math.sin(time * 0.7) * 0.5 + (Math.sin(time * 2.3) > 0.97 ? 0.4 : 0);
      me.head.rotation.y += (clamp(want, -0.75, 0.75) - me.head.rotation.y) * Math.min(1, dt * 5);
      me.head.rotation.x = s.perch && Math.sin(time * 1.7) > 0.93 ? 0.5 : flying ? P.pitch * 0.4 : 0;
    }
    const n = Math.min(12, s.letters.length);
    for (let i = 0; i < 12; i++) {
      dmy.position.set(Math.sin(time * 3 + i * 0.6) * 0.012 * i * (flying ? 1 : 0.3), i * 0.08, 0);
      dmy.rotation.set(0, Math.sin(i * 2.7) * 0.25, 0);
      dmy.scale.setScalar(i < n ? 1 : 0.0001);
      dmy.updateMatrix();
      stackEnv.setMatrixAt(i, dmy.matrix);
    }
    stackEnv.instanceMatrix.needsUpdate = true;
    stackEnv.visible = n > 0;
    stackInk.visible = stackInk.visible && n > 0;
    string.visible = n > 1;
    string.scale.y = Math.max(0.1, n * 0.08 + 0.05);
    string.position.y = n * 0.04;
    stack.rotation.x = -P.pitch * 0.25 + Math.sin(time * 4) * 0.02 * Math.min(1, n / 4);
    stack.rotation.z = -roll * 0.2;
    beakEnv.visible = n > 0;
    const g0 = Math.max(isWater(P.x, P.z) ? WATER_Y : groundH(P.x, P.z), roofUnder(P.x, P.z));
    meShadow.position.set(P.x, g0 + 0.06, P.z);
    const hgt = Math.max(0, P.y - g0);
    meShadow.scale.setScalar(Math.max(0.4, 1.2 - hgt * 0.03));
    meShadow.material.opacity = Math.max(0.06, 0.34 - hgt * 0.012);
    // buddies
    s.buddies.forEach((b, i) => {
      const B = buddies[i];
      if (!B) return;
      B.root.visible = true;
      B.root.position.set(b.x, b.y, b.z);
      const dy = wrap(b.yaw - B.root.rotation.y);
      B.root.rotation.y += dy * Math.min(1, dt * 6);
      B.tilt.rotation.z += (clamp(-dy * 1.5, -0.7, 0.7) - B.tilt.rotation.z) * Math.min(1, dt * 5);
      B.tilt.rotation.x = s.perch && b.st === 'form' ? 0 : -P.pitch * 0.6;
      animWings(B, s.perch && b.st === 'form' ? 'perch' : b.st === 'go' ? 'flap' : 'glide', dt, b.st === 'back' ? 1 : 0.3);
      B.env.visible = b.st === 'go';
    });
    for (let i = s.buddies.length; i < buddies.length; i++) buddies[i].root.visible = false;
    // cats
    s.cats.forEach((c, i) => {
      const C = CATS[i],
        g = cats[i];
      g.g.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < (qual < 0.8 ? 60 : 95);
      if (!g.g.visible) return;
      g.g.position.set(c.x, c.y, c.z);
      if (c.st === 'crouch') {
        g.m.scale.set(1.1, 0.78 + Math.sin(time * 30) * 0.03, 1.1);
        g.m.position.x = Math.sin(time * 40) * 0.04;
        g.g.rotation.y = Math.atan2(P.x - C.x, P.z - C.z);
      } else if (c.st === 'pounce') {
        g.m.scale.set(0.9, 1.05, 1.35);
        g.g.rotation.set(-0.5, Math.atan2(c.tx - C.x, c.tz - C.z), 0);
      } else {
        g.m.scale.set(1, 1 + Math.sin(time * 2 + i) * 0.02, 1);
        g.m.position.x = 0;
        g.g.rotation.set(0, c.st === 'back' ? g.g.rotation.y : C.yaw + Math.sin(time * 0.5 + i) * 0.3, 0);
      }
    });
    // the crow
    const W = s.crow;
    crow.root.visible = W.st !== 'off';
    if (crow.root.visible) {
      crow.root.position.set(W.x, W.y, W.z);
      crow.root.rotation.y = W.yaw;
      animWings(crow, 'flap', dt, 1);
    }
    // dropped letters
    dropMeshes.forEach((m, i) => {
      const q = s.drops[i];
      m.visible = !!q;
      if (!q) return;
      m.position.set(q.x, q.y, q.z);
      m.rotation.set(Math.sin(time * 5 + q.ph) * 0.9, time * 2 + q.ph, Math.cos(time * 4 + q.ph) * 0.7);
    });
    for (const q of homing) {
      if (q.t > 1.9) {
        q.m.visible = false;
        continue;
      }
      q.t += dt;
      q.m.visible = true;
      if (q.t < 0.9) {
        q.m.position.set(q.x, q.y + 0.05, q.z);
        q.m.rotation.set(0, q.ph + Math.sin(q.t * 9) * 0.1, Math.sin(q.t * 14) * 0.05 * (1 - q.t));
        q.m.scale.setScalar(1.6);
      } else {
        if (!q.puffed) {
          q.puffed = true;
          burst(q.x, q.y + 0.4, q.z, ['#ffffff', '#fff6e2'], 10, 2.5, 0.16, 1, 2, 2);
        }
        const u = Math.min(1, (q.t - 0.9) / 1.0),
          e = u * u * (3 - 2 * u);
        q.m.position.set(q.x + (q.kx - q.x) * e, q.y + (q.ky - q.y) * e + Math.sin(u * Math.PI) * 10, q.z + (q.kz - q.z) * e);
        q.m.rotation.set(time * 8, time * 5, 0);
        q.m.scale.setScalar(1.6 * (1 - u * 0.7));
      }
    }
    // updraft leaves and swirls; lane chevrons
    let li = 0;
    UPDRAFTS.forEach((u, k) => {
      const on = u.d < s.unlocked;
      dmy.position.set(u.x, u.y0 + 10, u.z);
      dmy.rotation.set(0, time * 0.5, 0);
      dmy.scale.set(on ? u.r : 0.001, 20, on ? u.r : 0.001);
      dmy.updateMatrix();
      swirl.setMatrixAt(k, dmy.matrix);
      for (let j = 0; j < 12; j++) {
        const ph = ((time * 0.25 + j / 12) % 1 + 1) % 1;
        const a = j * 2.1 + time * 2.5;
        dmy.position.set(u.x + Math.cos(a) * u.r * 0.6, u.y0 + 1 + ph * 22, u.z + Math.sin(a) * u.r * 0.6);
        dmy.rotation.set(time * 3 + j, a, time * 2);
        dmy.scale.setScalar(on ? 1.4 * Math.sin(ph * Math.PI) : 0.0001);
        dmy.updateMatrix();
        leaves.setMatrixAt(li, dmy.matrix);
        leaves.setColorAt(li, cc.set(['#ffb02e', '#ff7a3a', '#9ad04a', '#ffd23f'][j % 4]));
        li++;
      }
    });
    leaves.instanceMatrix.needsUpdate = swirl.instanceMatrix.needsUpdate = true;
    leaves.visible = UPDRAFTS.some((u) => u.d < s.unlocked && Math.hypot(u.x - P.x, u.z - P.z) < 140);
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    let ci = 0;
    LANES.forEach((L) => {
      const on = L.d < s.unlocked;
      const len = Math.hypot(L.b.x - L.a.x, L.b.y - L.a.y, L.b.z - L.a.z);
      const yaw = Math.atan2(L.b.x - L.a.x, L.b.z - L.a.z);
      for (let j = 0; j < 26; j++) {
        const u = ((j / 26 + time * (14 / len)) % 1 + 1) % 1;
        const a = j * 2.4;
        dmy.position.set(L.a.x + (L.b.x - L.a.x) * u + Math.cos(a) * L.r * 0.5, L.a.y + (L.b.y - L.a.y) * u + Math.sin(a) * L.r * 0.4, L.a.z + (L.b.z - L.a.z) * u);
        dmy.rotation.set(0, yaw + Math.PI, 0);
        dmy.scale.setScalar(on ? 1.3 * Math.sin(u * Math.PI) + 0.2 : 0.0001);
        dmy.updateMatrix();
        chevrons.setMatrixAt(ci++, dmy.matrix);
      }
    });
    chevrons.instanceMatrix.needsUpdate = true;
    chevrons.visible = LANES.some((L) => L.d < s.unlocked);
    beacons.forEach((b, i) => {
      const on = PILES[i].d < s.unlocked;
      b.visible = on && s.letters.length < 3 && Math.hypot(PILES[i].x - P.x, PILES[i].z - P.z) < 160 && !ui.intro && !(s.perch && s.perch.kind === 'pile' && s.perch.pile === i) && Math.hypot(PILES[i].x - P.x, PILES[i].z - P.z) > 9;
      b.rotation.y = time * 0.8;
      b.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.06);
    });
    clockHands.forEach((h, i) => (h.hand.rotation.z = -(time * (i % 2 ? 0.2 : 0.016)) - i));
    beam.rotation.y = time * 0.7;

    // ── V0.2 Atmosphere mood smooth transition ──
    {
      const M = MOODS[moodName] || MOODS.day;
      const mk = Math.min(1, dt * 2.4);
      skyMat.uniforms.uTop.value.lerp(M.top, mk);
      skyMat.uniforms.uHor.value.lerp(M.hor, mk);
      skyMat.uniforms.uGnd.value.lerp(M.gnd, mk);
      skyMat.uniforms.uSunCol.value.lerp(M.sunC, mk);
      curSunDir.lerp(M.sunDir, mk).normalize();
      skyMat.uniforms.uSun.value.copy(curSunDir);
      sun.color.lerp(M.sunC, mk);
      sun.intensity += (M.sunI - sun.intensity) * mk;
      hemi.color.lerp(M.hemiSky, mk);
      hemi.groundColor.lerp(M.hemiGnd, mk);
      hemi.intensity += (M.hemiI - hemi.intensity) * mk;
      rim.color.lerp(M.rimC, mk);
      rim.intensity += (M.rimI - rim.intensity) * mk;
      scene.fog.color.lerp(M.fog, mk);
      scene.background.lerp(M.fog, mk);
      if (hillsMat) hillsMat.color.lerp(M.hillC, mk);
      cloudMat.emissive.lerp(M.cloudE, mk);
      scene.environmentIntensity += (M.envI - scene.environmentIntensity) * mk;
      shared.uGlow.value += (M.glow - shared.uGlow.value) * mk;
      beam.material.opacity += (M.beam - beam.material.opacity) * mk;
      starMat.opacity += (M.star - starMat.opacity) * mk;
      stars.visible = starMat.opacity > 0.02;
      stars.position.copy(camera.position);
      stars.rotation.y = time * 0.006;
    }

    // ── V0.2 Dynamic landmarks animation ──
    windmills.forEach((w) => { w.hub.rotation.z = -(time * 0.65 + w.phase); });
    balloons.forEach(({ g, b }) => {
      g.visible = b.d < s.unlocked;
      if (!g.visible) return;
      const bp = balloonPos(b, s.t);
      g.position.set(bp.x, bp.y, bp.z);
      g.rotation.set(Math.sin(time * 0.8 + b.phase) * 0.04, bp.yaw, Math.cos(time * 0.7 + b.phase) * 0.04);
    });
    canalBoats.forEach(({ g, b }) => {
      const bp = canalBoatPos(b, s.t);
      g.position.set(bp.x, bp.y, bp.z);
      g.rotation.set(Math.sin(time * 1.8 + b.phase) * 0.03, bp.yaw, Math.cos(time * 1.5 + b.phase) * 0.04);
    });
    shipMesh.position.y = Math.sin(time * 1.1) * 0.18;
    shipMesh.rotation.z = Math.sin(time * 0.85) * 0.025;
    rainbowGroup.visible = s.unlocked >= 4;
    if (bellSwing > 0.01) {
      bellSwing *= Math.exp(-dt * 1.4);
      clockBell.rotation.z = Math.sin(time * 10) * bellSwing;
    } else clockBell.rotation.z = 0;

    // Sky Rings update
    skyRings.forEach(({ g, mO, mI, matO, matI, R0 }, i) => {
      const unlocked = R0.d < s.unlocked;
      const cd = s.ringCD ? s.ringCD[i] : 0;
      g.visible = unlocked && Math.hypot(R0.x - P.x, R0.z - P.z) < 220;
      if (!g.visible) return;
      const ready = cd <= 0;
      mO.rotation.z = time * (ready ? 0.9 : 0.25);
      mI.rotation.z = -time * 1.5;
      const sc = ready ? R0.r * (1 + Math.sin(time * 3.5 + i) * 0.04) : R0.r * 0.55;
      mO.scale.setScalar(sc);
      mI.scale.setScalar(sc);
      matO.emissiveIntensity = ready ? 0.6 : 0.08;
      matI.opacity = ready ? 0.65 : 0.12;
    });

    // Hidden Golden Feathers update
    feathers.forEach(({ g, m, halo, F }, i) => {
      const done = s.feathers && s.feathers.has(i);
      g.visible = !done && F.d < s.unlocked && Math.hypot(F.x - P.x, F.z - P.z) < 200;
      if (!g.visible) return;
      g.position.y = F.y + Math.sin(time * 2.6 + i) * 0.45;
      m.rotation.y = time * 2.2 + i;
      m.rotation.z = 0.25;
      halo.rotation.x = time * 1.4 + i;
      halo.rotation.y = time * 1.1;
    });

    // Shockwave rings animation
    for (let i = shockRings.length - 1; i >= 0; i--) {
      const sr = shockRings[i];
      sr.t += dt;
      const u = sr.t / sr.dur;
      if (u >= 1) {
        scene.remove(sr.m);
        sr.m.geometry.dispose();
        sr.mat.dispose();
        shockRings.splice(i, 1);
      } else {
        sr.m.scale.setScalar(1 + u * sr.maxR);
        sr.mat.opacity = (1 - u) * 0.9;
      }
    }

    // Wingtip Flight Trail emission (mist / sakura / star / rainbow!)
    if (!s.perch && spd > 9 && qual > 0.6) {
      const rate = wear.trail === 'mist' ? (spd > 17 ? 0.045 : 0.085) : 0.036;
      if ((trailT -= dt) <= 0) {
        trailT = rate;
        const rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw);
        const palettes = {
          mist: ['#ffffff', '#e8f6ff'],
          sakura: ['#ff9ac8', '#ffc4df', '#ffffff'],
          star: ['#ffe259', '#fff7b0', '#7ee8ff'],
          rainbow: ['#ff4b4b', '#ff9632', '#ffe038', '#48d85c', '#36b8ff', '#a85cff'],
        };
        const pal = palettes[wear.trail] || palettes.mist;
        const col = pal[trailIdx++ % pal.length];
        for (const side of [-1, 1]) {
          const p = PS[pi];
          pi = (pi + 1) % PN;
          Object.assign(p, {
            x: P.x + rx * side * 1.05,
            y: P.y + 0.15,
            z: P.z + rz * side * 1.05,
            vx: rx * side * 0.4,
            vy: wear.trail === 'sakura' ? -0.4 : 0.15,
            vz: rz * side * 0.4,
            life: wear.trail === 'mist' ? 0.42 : 0.62,
            max: wear.trail === 'mist' ? 0.42 : 0.62,
            s: wear.trail === 'mist' ? 0.11 : 0.18,
            g: wear.trail === 'sakura' ? 0.8 : 0,
            c: col,
            rx: Math.random() * 6,
            ry: Math.random() * 6,
            drag: 2.5,
          });
        }
      }
    }
    // particles (skipped entirely when none are alive)
    let anyP = false;
    for (let i = 0; i < PN && !anyP; i++) anyP = PS[i].life > 0;
    pm.visible = anyP;
    for (let i = 0; anyP && i < PN; i++) {
      const p = PS[i];
      if (p.life <= 0) {
        dmy.scale.setScalar(0);
        dmy.position.set(0, -99, 0);
        dmy.updateMatrix();
        pm.setMatrixAt(i, dmy.matrix);
        continue;
      }
      p.life -= dt;
      p.vy -= p.g * dt;
      if (p.drag) {
        p.vx *= 1 - p.drag * dt;
        p.vz *= 1 - p.drag * dt;
        p.vy = Math.max(p.vy, -2.2);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += dt * 6;
      dmy.position.set(p.x, p.y, p.z);
      dmy.rotation.set(p.rx, p.ry + p.rx * 0.5, 0);
      dmy.scale.setScalar(p.s * Math.min(1, p.life / p.max * 2.5));
      dmy.updateMatrix();
      pm.setMatrixAt(i, dmy.matrix);
      pm.setColorAt(i, cc.set(p.c));
    }
    pm.instanceMatrix.needsUpdate = true;
    pm.instanceColor.needsUpdate = true;
    // ── camera: chase behind, lag on turns, bank, a fov kick when diving ──
    const fast = clamp((spd - 15) / 12, 0, 1);
    if (ui.intro) {
      // the title: in front of the pigeon, a little to the side, the town behind it
      cam.intro += dt;
      const a = P.yaw + 1.25 + Math.sin(cam.intro * 0.25) * 0.2;
      cam.x = P.x + Math.sin(a) * 6.8;
      cam.y = P.y + 2.6;
      cam.z = P.z + Math.cos(a) * 6.8;
      cam.lx = P.x + Math.sin(P.yaw) * 0.6;
      cam.ly = P.y + 0.2;
      cam.lz = P.z + Math.cos(P.yaw) * 0.6;
      cam.yaw = P.yaw;
    } else {
      cam.yaw += wrap(P.yaw - cam.yaw) * Math.min(1, dt * (s.perch ? 2 : 3.4));
      const load = s.letters.length;
      const dist = (s.perch ? 6.9 : 6.6 + fast * 2.0 + load * 0.07) * (ui.far ? 1.6 : 1);
      const h = (s.perch ? 4.0 : 3.6 + Math.max(0, -P.pitch) * 1.5 - Math.max(0, P.pitch) * 0.8) * (ui.far ? 1.8 : 1);
      // a 3/4 back view: a little to the side, swinging gently with the turn
      cam.side += ((s.perch ? 0.32 : 0.22 + clamp(P.turn * 0.16, -0.3, 0.3)) - cam.side) * Math.min(1, dt * 2);
      const cy = cam.yaw + cam.side + (ui.orbit || 0);
      // pull the camera in (and up) if a roof sits between it and the pigeon
      let arm = 1;
      for (let k = 1; k <= 6; k++) {
        const u = k / 6;
        if (camBlocked(P.x - Math.sin(cy) * dist * u, P.y + 0.6 + (h - 0.6) * u, P.z - Math.cos(cy) * dist * u)) {
          arm = Math.max(0.35, u - 0.2);
          break;
        }
      }
      cam.arm += (arm - cam.arm) * Math.min(1, dt * (arm < cam.arm ? 12 : 2));
      let tx = P.x - Math.sin(cy) * dist * cam.arm,
        ty = P.y + h * (0.75 + cam.arm * 0.25) + (1 - cam.arm) * 1.5,
        tz = P.z - Math.cos(cy) * dist * cam.arm;
      const lift = camBlocked(tx, ty, tz);
      if (lift) ty = Math.max(ty, lift);
      ty = Math.max(ty, (isWater(tx, tz) ? WATER_Y : groundH(tx, tz)) + 1.2);
      const k = 1 - Math.exp(-dt * (s.perch ? 4 : cam.arm < 0.9 ? 14 : 7));
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
      cam.z += (tz - cam.z) * k;
      const lk = 1 - Math.exp(-dt * 10);
      const la = s.perch ? 9 : 4;
      cam.lx += (P.x + Math.sin(P.yaw) * la - cam.lx) * lk;
      cam.ly += (P.y + (s.perch ? -0.4 : 1.1 + P.pitch * 2) - cam.ly) * lk;
      cam.lz += (P.z + Math.cos(P.yaw) * la - cam.lz) * lk;
    }
    cam.roll += ((s.perch ? 0 : clamp(P.turn * 0.09, -0.16, 0.16)) - cam.roll) * Math.min(1, dt * 4);
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
    const sh = cam.shake * cam.shake * 0.5;
    camera.position.set(cam.x + (Math.random() - 0.5) * sh, cam.y + (Math.random() - 0.5) * sh, cam.z + (Math.random() - 0.5) * sh);
    v3.set(cam.lx, cam.ly, cam.lz);
    if (cine.t < cine.dur && !ui.intro) {
      cine.t += dt;
      const u = cine.t / cine.dur;
      const w = u < 0.25 ? sm(u / 0.25) : u > 0.65 ? 1 - sm((u - 0.65) / 0.35) : 1;
      const S = SLOTS[cine.slot],
        H = HOUSES[S.house],
        st = STREETS[H.st];
      const rx = Math.cos(Math.atan2(H.nx, H.nz)),
        rz = -Math.sin(Math.atan2(H.nx, H.nz));
      // stand off to the side the pigeon came from, a little above: window close, pigeon flying off beyond it
      // up and out across the street, a step toward where the pigeon is heading: the window and the
      // neighbour fill the frame, the pigeon flies off below/beside it
      // look along the facade from the side the pigeon came from: it flies on, away from the lens,
      // past the open window and the waving neighbour
      if (cine.side === undefined) cine.side = Math.sin(P.yaw) * rx + Math.cos(P.yaw) * rz >= 0 ? -1 : 1;
      const out = Math.min(4.5, st.w * 2 - 1.5);
      const cx = S.glass.x + H.nx * out + rx * cine.side * 7.5,
        cz = S.glass.z + H.nz * out + rz * cine.side * 7.5,
        cyy = S.glass.y + 2.2;
      camera.position.lerp(tmp.set(cx, cyy, cz), w);
      v3.lerp(tmp.set(S.glass.x * 0.75 + P.x * 0.25 + H.nx * 0.6, S.glass.y * 0.8 + P.y * 0.2, S.glass.z * 0.75 + P.z * 0.25 + H.nz * 0.6), w);
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(v3);
    camera.rotateZ(cam.roll);
    const wantFov = baseFov + fast * 16 + (s.lane ? 6 : 0);
    cam.fov += (wantFov - cam.fov) * Math.min(1, dt * 4);
    if (Math.abs(camera.fov - cam.fov) > 0.05) {
      camera.fov = cam.fov;
      camera.updateProjectionMatrix();
    }
    // speed lines (in front of the camera, streaming past)
    const sl = Math.max(fast, s.lane ? 0.6 : 0);
    streaks.material.opacity = sl * 0.55;
    streaks.visible = sl > 0.02;
    if (streaks.visible) {
      const fx = Math.sin(P.yaw),
        fz = Math.cos(P.yaw);
      streak.forEach((q, i) => {
        q.z -= (spd + (s.lane ? 16 : 0)) * dt * 1.4;
        if (q.z < -6) {
          q.z += 30;
          q.a = Math.random() * TAU;
          q.r = 1.6 + Math.random() * 3.5;
        }
        const ox = Math.cos(q.a) * q.r,
          oy = Math.sin(q.a) * q.r * 0.7;
        dmy.position.set(P.x + fx * q.z - fz * ox, P.y + 0.6 + oy, P.z + fz * q.z + fx * ox);
        dmy.rotation.set(-P.pitch, P.yaw, 0, 'YXZ');
        dmy.scale.set(1, 1, 0.6 + sl);
        dmy.updateMatrix();
        streaks.setMatrixAt(i, dmy.matrix);
      });
      streaks.instanceMatrix.needsUpdate = true;
    }
    // light follows you (shadow box), the rim from behind the camera's right
    sun.position.set(P.x + curSunDir.x * 120, P.y + curSunDir.y * 120, P.z + curSunDir.z * 120);
    sun.target.position.set(P.x, P.y - 4, P.z);
    rim.position.set(P.x - Math.sin(cam.yaw) * -40 + 30, P.y + 20, P.z - Math.cos(cam.yaw) * -40);
    rim.target.position.set(P.x, P.y, P.z);
    skyDome.position.copy(camera.position);
    // focus band follows the pigeon on screen
    v3.set(P.x, P.y, P.z).project(camera);
    postMat.uniforms.uFocus.value += ((v3.y * 0.5 + 0.5) - postMat.uniforms.uFocus.value) * Math.min(1, dt * 5);
    postMat.uniforms.uSpeed.value = fast * 0.6;
  }
  function roofUnder(x, z) {
    let top = -99;
    for (const H of housesNear(x, z)) if (x > H.b[0] && x < H.b[2] && z > H.b[1] && z < H.b[3]) top = Math.max(top, roofAt(H, x, z));
    if (x > -9 && x < 9 && z > -8 && z < 6) top = Math.max(top, 10.6);
    return top;
  }
  // wings: big flap arcs with the tips lagging, tips curled up while gliding, folded on a perch;
  // the body squashes a touch on each downstroke and the head bobs against it
  function animWings(R0, mode, dt, k = 1) {
    let a, sw, span, curl;
    const prev = Math.sin(R0.ph);
    if (mode === 'perch') {
      a = 0.08;
      sw = 1.3;
      span = 0.55;
      curl = 0;
      R0.ph = 0;
    } else if (mode === 'dive') {
      a = 0.32;
      sw = 0.75;
      span = 0.72;
      curl = 0.1;
    } else if (mode === 'glide') {
      R0.ph += dt * 2.6;
      a = 0.22 + Math.sin(R0.ph) * 0.05;
      sw = 0.04;
      span = 1;
      curl = 0.42 + Math.sin(R0.ph + 0.8) * 0.06;
    } else if (mode === 'land') {
      R0.ph += dt * 16;
      a = Math.sin(R0.ph) * 0.85 + 0.35;
      sw = -0.35;
      span = 1;
      curl = Math.sin(R0.ph - 1) * 0.5;
    } else {
      R0.ph += dt * (11 + k * 5);
      a = Math.sin(R0.ph) * 1.05 * Math.max(0.45, k) + 0.12;
      sw = 0;
      span = 1;
      curl = Math.sin(R0.ph - 1.1) * 0.55; // the tips trail the stroke
    }
    R0.wl.rotation.set(0, -sw, -a);
    R0.wr.rotation.set(0, sw, a);
    R0.wl.scale.x = R0.wr.scale.x = span;
    if (R0.tl) {
      R0.tl.rotation.z = -curl;
      R0.tr.rotation.z = curl;
    }
    // squash on the downstroke
    const down = mode === 'flap' || mode === 'land' ? Math.max(0, prev - Math.sin(R0.ph)) / Math.max(dt, 0.001) : 0;
    R0.sq += (Math.min(0.09, down * 0.006) - R0.sq) * Math.min(1, dt * 12);
    if (R0.body) R0.body.scale.set(1 + R0.sq * 0.6, 1 - R0.sq, 1 + R0.sq * 0.3);
    if (R0.head) R0.head.position.y = HEAD_AT[1] - R0.sq * 0.6 + (mode === 'glide' ? Math.sin(R0.ph * 2) * 0.012 : 0);
  }
  function fx(e, s) {
    switch (e.k) {
      case 'deliver': {
        const S = SLOTS[e.h];
        slotFx[e.h].t = 0;
        const r = residents[resI++ % residents.length];
        r.slot = e.h;
        r.t = 0;
        const H = HOUSES[S.house];
        burst(S.win.x + H.nx * 0.8, S.win.y + 1.2, S.win.z + H.nz * 0.8, ['#ff6a8a', '#ffd23f', '#5cc6f0', '#7ad06a', '#ffffff', '#b88ae8'], 14 + e.chain * 2, 4.5, 0.12, 4, 3, 1.4);
        burst(S.win.x, S.win.y - 0.5, S.win.z, ['#ffcf5a', '#f0a840'], 6, 3, 0.1, 12, 3);
        cam.shake = Math.max(cam.shake, 0.18);
        // a short cinematic: ease back and to the side to frame the window and the neighbour
        if (!e.buddy && time - cine.last > 2.2) cine = { t: 0, dur: 0.95, slot: e.h, last: time };
        break;
      }
      case 'alive': {
        const st = STREETS[e.st];
        for (const id of st.houses) {
          const H = HOUSES[id];
          burst(H.cx, H.base + H.h + H.roof + 1, H.cz, ['#ff6a8a', '#ffd23f', '#5cc6f0', '#7ad06a', '#ffffff'], 16, 7, 0.3, 4, 8, 1);
        }
        if (decor.has(e.st)) decor.get(e.st).k = 0;
        cam.shake = 0.5;
        break;
      }
      case 'hit':
      case 'snatch':
        burst(e.x, e.y, e.z, ['#ffffff', '#d6dbe8', '#9aa8c4'], 18, 4, 0.2, 2, 1.5, 2);
        cam.shake = 0.8;
        break;
      case 'bonk':
        burst(e.x, e.y, e.z, ['#ffffff', '#d6dbe8'], 8, 3, 0.18, 3, 1, 2);
        cam.shake = 0.5;
        break;
      case 'catch':
        burst(e.x, e.y, e.z, ['#ffe27a', '#ffffff'], 10, 3, 0.15, 3, 2);
        break;
      case 'lost': {
        const q = homing[homeI++ % homing.length];
        let best = PILES[0],
          bd = 1e9;
        for (const p of PILES)
          if (p.d < s.unlocked) {
            const d = Math.hypot(p.x - e.x, p.z - e.z);
            if (d < bd) (bd = d), (best = p);
          }
        Object.assign(q, { t: 0, x: e.x, y: e.y, z: e.z, kx: best.x, ky: best.y + 0.6, kz: best.z, ph: Math.random() * 6, puffed: false });
        burst(e.x, e.y + 0.1, e.z, ['#c8beb2', '#ffffff'], 6, 1.5, 0.12, 6, 1);
        break;
      }
      case 'splash':
        burst(e.x, WATER_Y + 0.2, e.z, ['#9fe6ff', '#ffffff'], 14, 3, 0.2, 10, 4);
        break;
      case 'waterSkim':
        burst(e.x, WATER_Y + 0.25, e.z, ['#dff8ff', '#ffffff', '#7ce0ff'], 8, 2.8, 0.18, 8, 2.4);
        break;
      case 'ring':
        spawnShockRing(e.x, e.y, e.z, '#ffd23f', 12);
        burst(e.x, e.y, e.z, ['#ffd23f', '#fff6b0', '#5ce1e6'], 20, 6.5, 0.22, 2, 2.5, 1.8);
        cam.shake = Math.max(cam.shake, 0.28);
        break;
      case 'feather':
        spawnShockRing(e.x, e.y, e.z, '#ffe45e', 10);
        burst(e.x, e.y, e.z, ['#ffd23f', '#fff7c2', '#ff9632', '#ffffff'], 28, 6.5, 0.24, 2.5, 4, 1.4);
        cam.shake = Math.max(cam.shake, 0.35);
        break;
      case 'bell':
        bellSwing = 0.75;
        spawnShockRing(e.x, e.y, e.z, '#ffcf40', 24);
        burst(e.x, e.y, e.z, ['#ffd23f', '#fff3b0', '#ff8c42'], 30, 8, 0.26, 4, 4, 1.2);
        cam.shake = Math.max(cam.shake, 0.55);
        break;
      case 'load':
        burst(e.x, e.y + 0.6, e.z, ['#fff6e2', '#ffe8c0'], 3, 1.5, 0.18, 4, 2);
        break;
      case 'takeoff':
        burst(e.x, e.y, e.z, ['#ffffff', '#d6dbe8'], 6, 2.5, 0.14, 2, 1, 2);
        break;
      case 'nearmiss':
      case 'skim':
        burst(e.x, e.y, e.z, ['#ffffff'], 5, 3, 0.1, 0, 0.5, 3);
        break;
      case 'pounce':
        cam.shake = Math.max(cam.shake, 0.2);
        break;
      case 'unlock':
        cam.shake = 0.6;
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
    postMat.uniforms.uMax.value = 2.2 * pr;
    camera.aspect = w / h;
    baseFov = camera.aspect < 0.8 ? 68 : 54;
    cam.fov = baseFov;
    camera.fov = baseFov;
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
  function snap(s) {
    const P = s.p;
    cam.yaw = P.yaw;
    cam.x = P.x - Math.sin(P.yaw) * 7;
    cam.y = P.y + 2.7;
    cam.z = P.z - Math.cos(P.yaw) * 7;
    cam.lx = P.x + Math.sin(P.yaw) * 3;
    cam.ly = P.y + 0.9;
    cam.lz = P.z + Math.cos(P.yaw) * 3;
  }
  return {
    renderer,
    camera,
    scene,
    update,
    render,
    fx,
    setQuality,
    resize,
    project,
    snap,
    setWear,
    setMood,
    getMood: () => moodName,
    burst,
    get yaw() {
      return cam.yaw;
    },
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
  };
}

