// Engine kit copied from the hermit-crab template: merged toy geometry, toy + outline materials, soft shadows.
import * as T from 'three';
const TAU = Math.PI * 2;
const G = {
  box: new T.BoxGeometry(1, 1, 1),
  rbox: roundBox(),
  cyl: new T.CylinderGeometry(1, 1, 1, 10),
  cyl6: new T.CylinderGeometry(1, 1, 1, 6),
  taper: new T.CylinderGeometry(0.7, 1, 1, 14),
  cone: new T.ConeGeometry(1, 1, 14),
  cone4: new T.ConeGeometry(1, 1, 4),
  ball: new T.SphereGeometry(1, 12, 9),
  lowball: new T.SphereGeometry(1, 7, 5),
  half: new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: new T.TorusGeometry(1, 0.18, 8, 22),
  wheel: new T.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2),
  disc: new T.CylinderGeometry(1, 1, 1, 24),
  tri: new T.CylinderGeometry(1, 1, 1, 3),
  xbox: new T.BoxGeometry(1, 1, 1, 40, 1, 1),
  zbox: new T.BoxGeometry(1, 1, 1, 1, 1, 64),
  cone24: new T.ConeGeometry(1, 1, 24),
  halfdisc: new T.CylinderGeometry(1, 1, 1, 18, 1, false, -Math.PI / 2, Math.PI),
};
function roundBox() {
  // a box with softened edges: subdivided, corners pulled in
  const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const p = g.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.5 - 0.09;
    const c = new T.Vector3(Math.max(-k, Math.min(k, v.x)), Math.max(-k, Math.min(k, v.y)), Math.max(-k, Math.min(k, v.z)));
    const d = v.clone().sub(c);
    if (d.length() > 0) v.copy(c.add(d.normalize().multiplyScalar(0.09)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const HI_BALL = new T.SphereGeometry(1, 20, 14);
const m4 = new T.Matrix4(),
  q = new T.Quaternion(),
  e = new T.Euler(),
  v3 = new T.Vector3(),
  s3 = new T.Vector3(),
  col = new T.Color();
export const TINT = 'tint';
// part: [geometry, [x,y,z], [sx,sy,sz], colour, [rx,ry,rz], flap]
export function merge(parts) {
  const pos = [],
    nor = [],
    cl = [],
    msk = [],
    fl = [];
  for (const [gk, p, s, c, r = [0, 0, 0], flap = 0] of parts) {
    const g0 = typeof gk === 'string' ? (gk === 'hball' ? HI_BALL : G[gk]) : gk;
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    e.set(r[0], r[1], r[2]);
    m4.compose(v3.set(p[0], p[1], p[2]), q.setFromEuler(e), s3.set(s[0], s[1], s[2]));
    g.applyMatrix4(m4);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    const tinted = c === TINT;
    const fn = typeof c === 'function' ? c : null;
    const vc = c === 'vc' ? g.attributes.color : null;
    if (!fn && !vc) col.set(tinted ? '#ffffff' : c);
    const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      // colour functions are sampled at each triangle's centre so stripes stay crisp
      if (fn && i % 3 === 0) col.set(fn((gp.getX(i) + gp.getX(i + 1) + gp.getX(i + 2)) / 3, (gp.getY(i) + gp.getY(i + 1) + gp.getY(i + 2)) / 3, (gp.getZ(i) + gp.getZ(i + 1) + gp.getZ(i + 2)) / 3));
      if (vc) col.setRGB(vc.getX(i), vc.getY(i), vc.getZ(i));
      cl.push(col.r, col.g, col.b);
      msk.push(tinted ? 1 : 0);
      fl.push(flap);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
  out.setAttribute('tintMask', new T.Float32BufferAttribute(msk, 1));
  out.setAttribute('flap', new T.Float32BufferAttribute(fl, 1));
  // smoothed normals for the cartoon outline (so box corners do not crack open)
  const acc = new Map(),
    on = new Float32Array(nor.length);
  const key = (i) => `${Math.round(pos[i * 3] * 200)},${Math.round(pos[i * 3 + 1] * 200)},${Math.round(pos[i * 3 + 2] * 200)}`;
  for (let i = 0; i < pos.length / 3; i++) {
    const k = key(i);
    const a = acc.get(k) || [0, 0, 0];
    a[0] += nor[i * 3];
    a[1] += nor[i * 3 + 1];
    a[2] += nor[i * 3 + 2];
    acc.set(k, a);
  }
  for (let i = 0; i < pos.length / 3; i++) {
    const a = acc.get(key(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    on[i * 3] = a[0] / l;
    on[i * 3 + 1] = a[1] / l;
    on[i * 3 + 2] = a[2] / l;
  }
  out.setAttribute('outlineNormal', new T.BufferAttribute(on, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
export const eyes = (x, y, z, r) =>
  [-1, 1].flatMap((sx) => [
    ['ball', [sx * x, y, z], [r, r, r * 0.8], '#ffffff'],
    ['ball', [sx * x, y + r * 0.05, z + r * 0.55], [r * 0.55, r * 0.6, r * 0.35], '#1d2430'],
    ['lowball', [sx * (x + r * 0.15), y + r * 0.3, z + r * 0.75], [r * 0.18, r * 0.18, r * 0.1], '#ffffff'],
  ]);

const raise = (parts, dy) => parts.map(([g, p, ...rest]) => [g, [p[0], p[1] + dy, p[2]], ...rest]);
const bird = (body, wing, beak, size = 1) => {
  const k = size;
  return [
    ['ball', [0, 0, 0], [0.32 * k, 0.28 * k, 0.55 * k], body],
    ['ball', [0, 0.18 * k, 0.45 * k], [0.22 * k, 0.22 * k, 0.22 * k], body],
    ['cone', [0, 0.15 * k, 0.72 * k], [0.07 * k, 0.18 * k, 0.07 * k], beak, [Math.PI / 2, 0, 0]],
    ...eyes(0.12 * k, 0.24 * k, 0.56 * k, 0.06 * k),
    ['ball', [0.6 * k, 0.05 * k, 0], [0.55 * k, 0.05 * k, 0.28 * k], wing, [0, 0, -0.1], 1],
    ['ball', [-0.6 * k, 0.05 * k, 0], [0.55 * k, 0.05 * k, 0.28 * k], wing, [0, 0, 0.1], 1],
    ['ball', [0, 0, -0.6 * k], [0.2 * k, 0.05 * k, 0.25 * k], wing],
  ];
};


export function outlineMaterial(shared, width = 0.05, color = '#26303a', flap = 0) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uFlapRate = { value: flap };
    sh.uniforms.uW = { value: width };
    sh.vertexShader =
      `attribute vec3 outlineNormal; attribute float flap; uniform float uTime; uniform float uFlapRate; uniform float uW;
` +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if (flap > 0.0) { transformed.y += sin(uTime * uFlapRate) * abs(transformed.x) * 0.7 * flap; }
transformed += outlineNormal * uW;`,
      );
  };
  return m;
}
// Micro-gloss toy material (Loopit look) with instance tint on TINT parts, and
// a wing flap in the vertex shader.
export function toyMaterial(shared, flap = 0) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uFlapRate = { value: flap };
    sh.vertexShader =
      'attribute float tintMask; attribute float flap; uniform float uTime; uniform float uFlapRate;\n' +
      sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (flap > 0.0) { float ph = uTime * uFlapRate; transformed.y += sin(ph) * abs(transformed.x) * 0.7 * flap; }')
        .replace(
          '#include <color_vertex>',
          T.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tintMask);'),
        );
  };
  return m;
}


const SUN_DIR = new T.Vector3(-0.55, 0.62, 0.42).normalize();
const SOFT_TAG = '/* HC_SOFT */';
export function installSoftShadows() {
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
