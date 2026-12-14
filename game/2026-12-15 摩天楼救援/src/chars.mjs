// 摩天楼救援 — 8 tall heroes (≈4.4 heads, long legs, broad shoulders, slim waist) in the
// SkyLeague blocky toy style (boxes baked to one instanced mesh per limb group + ink hull), and the
// chibi civilians (merged rounded parts) so the heroes look big and heroic next to them.
import * as T from 'three';
import { merge, TINT } from './kit.mjs';

const cube = roundCube(0.07);
function roundCube(rad, segments = 3) {
  const g = new T.BoxGeometry(1, 1, 1, segments, segments, segments);
  const p = g.attributes.position,
    v = new T.Vector3(),
    k = 0.5 - rad;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const c = new T.Vector3(Math.max(-k, Math.min(k, v.x)), Math.max(-k, Math.min(k, v.y)), Math.max(-k, Math.min(k, v.z)));
    const d = v.clone().sub(c);
    if (d.length() > 0) v.copy(c.add(d.normalize().multiplyScalar(rad)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const toy = new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.04 });
export const inkMat = new T.MeshBasicMaterial({ color: 0x18203a, side: T.BackSide });
inkMat.onBeforeCompile = (sh) => {
  sh.vertexShader =
    'uniform float uW;\n' +
    sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      transformed += sign(position) * uW / max(isc, vec3(0.001));
      #endif`,
    );
  sh.uniforms.uW = { value: 0.021 };
};
const tmpC = new T.Color();
function group(parent) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
// a box part: [parent, colour, x,y,z, w,h,d, rz, ry, rx]
function box(parent, c, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) {
  const o = new T.Object3D();
  o.userData.c = c;
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
function bake(g, statue, portrait = false) {
  const parts = g.children.filter((o) => o.userData.c != null);
  if (!parts.length) return;
  const mesh = new T.InstancedMesh(cube, toy, parts.length);
  parts.forEach((o, i) => {
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    tmpC.set(o.userData.c);
    if (statue) {
      const l = tmpC.r * 0.3 + tmpC.g * 0.55 + tmpC.b * 0.15;
      tmpC.setRGB(0.55 + l * 0.5, 0.42 + l * 0.42, 0.22 + l * 0.22);
    }
    mesh.setColorAt(i, tmpC);
  });
  for (const o of parts) g.remove(o);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = !portrait;
  g.add(mesh);
  // A single outline for the skull/helmet. Expanding every eyelid, tooth and
  // lock separately makes their back faces cut across the portrait.
  const shell = portrait ? parts.filter(o=>o.userData.shell) : parts;
  if (!shell.length) return;
  const line = new T.InstancedMesh(cube, inkMat, shell.length);
  if (portrait) shell.forEach((o,k)=>line.setMatrixAt(k,o.matrix));
  else line.instanceMatrix = mesh.instanceMatrix;
  line.frustumCulled = false;
  g.add(line);
}
const SKIN = [0xffc9a0, 0xb66849, 0x6a3f2c, 0xefac89, 0xffd2b0, 0xf5c08f];
const INK = 0x1a2036;

// ── the 8 heroes ──
const pixels=new Uint8Array(64*64*4);
for(let y=0;y<64;y++) for(let x=0;x<64;x++){
  const r=Math.hypot(x-31.5,y-31.5)/32;
  pixels.set([64,208,255,Math.round(255*Math.max(0,1-r)**2.3)],4*(y*64+x));
}
const haloMap=new T.DataTexture(pixels,64,64);
haloMap.needsUpdate=true;
const glowMat=new T.SpriteMaterial({map:haloMap,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});

export function makeHero(i, statue = false) {
  const root = new T.Group();
  const body = group(root),
    head = group(body),
    eyes = group(head),
    cape = group(body),
    legs = [],
    arms = [],
    wings = [];
  let shield=null;
  const heavy = i === 2;
  const P = (...v) => box(body, ...v),
    Hd = (...v) => box(head, ...v),
    E = (...v) => box(eyes, ...v);
  // palette: main, dark, accent, skin, boots, hair
  const PAL = [
    [0x243248,0x10172a,0xdce9ff,0xffbd89,0x273854,0xffc04d],
    [0xd9122c,0x750b21,0xffb630,0x991728,0xa51022,0x671120],
    [0x62bc32,0x522785,0x91e547,0x62bc32,0x58a92f,0x152231],
    [0x00c7b1, 0x035f61, 0xafff42, 0xefac89, 0x0a3f3a, 0x3c7a1e],
    [0x2f62e0, 0x16255e, 0xffffff, 0xffc9a0, 0xc41932, 0x5a3a22],
    [0xf2f4f8, 0x5a6478, 0xff8a1e, 0xf5c08f, 0x3a4256, 0x2a2a30],
    [0x8fdc2a, 0x2a7ad8, 0x3fb8ff, 0xffd2b0, 0x2a4a8a, 0x4a2a1a],
    [0xffc21a, 0x1e2448, 0xfff2b0, 0xffc9a0, 0x1e2448, 0xff7a1a],
  ][i];
  const [M, D, A, S, BOOT, HAIR] = PAL;
  const sw = heavy ? 1.36 : 1.08; // shoulder width factor
  // ── legs (long) ──
  for (const s of [-1, 1]) {
    const leg = group(body);
    legs.push(leg);
    leg.position.set(s * 0.19 * (heavy ? 1.1 : 1), 1.08, 0);
    const lc = heavy ? D : i === 7 ? null : i === 5 ? M : i === 4 ? D : M;
    if (i === 7) for (let k = 0; k < 4; k++) box(leg, k % 2 ? D : M, 0, -0.14 - k * 0.2, 0, 0.3, 0.21, 0.32);
    else box(leg, lc, 0, -0.36, 0, 0.29 * (heavy ? 1.15 : 1), 0.68, 0.32);
    box(leg, i === 0 || i === 3 ? D : BOOT, 0, -0.78, 0.01, 0.3 * (heavy ? 1.15 : 1), 0.3, 0.34);
    box(leg, i === 5 ? A : BOOT, 0, -0.98, 0.06, 0.33 * (heavy ? 1.15 : 1), 0.17, 0.46);
    if (i === 1 || i === 5) box(leg, i === 1 ? A : M, 0, -0.62, 0.17, 0.24, 0.12, 0.04); // knee guards
    if (i === 1) box(leg, A, 0, -0.66, 0.17, 0.2, 0.05, 0.03);
  }
  // ── pelvis, waist, chest (V torso) ──
  P(i === 4 ? D : i === 7 ? D : D, 0, 1.12, 0, 0.56 * sw, 0.2, 0.34);
  P(i === 0 || i === 3 ? A : i === 4 ? A : i === 1 ? A : i === 5 ? A : i === 6 ? A : 0xffffff, 0, 1.18, 0.17, 0.5 * sw, 0.07, 0.03); // belt
  P(i === 2 ? A : 0xffffff, 0, 1.18, 0.19, 0.12, 0.09, 0.03).userData.c = i === 4 ? 0xffffff : A; // buckle
  P(M, 0, 1.36, 0, 0.5 * sw, 0.3, 0.3);
  P(M, 0, 1.64, 0, 0.86 * sw, 0.38, 0.42);
  P(D, 0, 1.82, 0, 0.7 * sw, 0.06, 0.4); // collar line
  P(S, 0, 1.88, 0, 0.17, 0.1, 0.17); // neck
  function glow(parent,x,y,z,size) {
    if (statue) return;
    const sprite = new T.Sprite(glowMat);
    sprite.position.set(x,y,z);
    sprite.scale.setScalar(size);
    parent.add(sprite);
  }
  const red=0xe01833, white=0xffffff, cyan=0x94fbff;
  function badge(parent,color,x,y,z,r,star=false) {
    const path=new T.Shape();
    if(star) for(let n=0;n<10;n++) {
      const theta=n*Math.PI/5, radius=n%2?r*.44:r;
      path[n?'lineTo':'moveTo'](Math.sin(theta)*radius,Math.cos(theta)*radius);
    }
    const geo=star?new T.ShapeGeometry(path):new T.CircleGeometry(r,32);
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:statue?0xffd282:color,side:T.DoubleSide}));
    m.material.userData.badge=true;
    parent.add(m);
    m.position.set(x,y,z);
  }
  if (i === 0) {
    for (const side of [-1,1]) {
      P(red,side*.4,1.79,0,.21,.16,.52,-side*.24);
      for(let k=0;k<3;k++) {
        const x=side*(.29-k*.052),y=1.73-k*.18,z=k===2?.18:.23;
        badge(body,0x79889b,x,y,z,.102-k*.012);
        badge(body,white,x-.012,y+.016,z+.008,.074-k*.01);
      }
    }
    P(0x5c392e,0,1.53,.252,.095,.88,.045,-.57);
  } else if (i === 1) {
    for(const t of [-1,1]){
      P(0xfa3642,t*.24,1.68,.224,.42,.22,.10,t*.24);
      P(A,t*.23,1.4,.17,.12,.27,.09,-t*.38);
      P(A,t*.34,1.8,0,.09,.11,.45);
    }
    glow(body,0,1.63,.345,.9);
    for(const [c,r,z] of [[D,.172,.28],[0x14b9ff,.135,.29],[white,.098,.30]]) badge(body,c,0,1.63,z,r);
  } else if (i === 2) {
    for(const t of [-1,1]){
      P(0x70ce39,t*.29,1.67,.15,.6,.38,.31,t*.09);
      for(let n=0;n<2;n++) P(M,t*.16,1.43-n*.13,.16,.31,.16,.15,t*.08);
      P(M,t*.39,1.85,0,.49,.27,.43,-t*.26);
    }
    P(D,0,1.15,.19,.81,.13,.10);
  } else if (i === 3) {
    P(A, 0, 1.62, 0.22, 0.2, 0.2, 0.03, 0.785);
    P(D, 0, 1.62, 0.235, 0.08, 0.08, 0.03, 0.785);
  } else if (i === 4) {
    badge(body,white,0,1.67,.244,.215,true);
    for(let k=-2;k<=2;k++) P(k%2?white:red,k*.118,1.36,.156,.119,.225,.052);
    for(const t of [-1,1]) P(0x63362c,t*.345,1.64,.226,.084,.41,.06,t*.16);
  } else if (i === 5) {
    P(A, 0, 1.64, 0.22, 0.38, 0.22, 0.04);
    P(0x9fe8ff, 0, 1.64, 0.245, 0.14, 0.12, 0.03);
    P(D, 0, 1.36, 0.16, 0.36, 0.06, 0.03);
  } else if (i === 6) {
    P(A, 0, 1.6, 0.21, 0.2, 0.42, 0.03); // jacket zip
    P(0xffffff, 0, 1.78, 0.2, 0.5, 0.08, 0.05); // scarf
  } else if (i === 7) {
    for (let k = 0; k < 3; k++) P(D, 0, 1.5 + k * 0.12, 0, 0.88, 0.05, 0.44);
  }
  // ── head (smaller than the chibi heads: 4.4 heads tall) ──
  head.position.y = 1.93;
  const hw = 0.54,
    hh = 0.53;
  if (i !== 1) {
    Hd(S, 0, hh / 2, 0, hw, hh, .52).userData.shell = true;
    eyes.position.set(0, .282, i === 4 || i === 3 || i === 7 ? .297 : .273);
    for (const side of [-1, 1]) {
      E(0xfff8ee, side * .11, 0, 0, .123, .102, .016);
      E(INK, side * .098, -.003, .013, .072, .094, .014);
      E(0xffffff, side * .087, .018, .023, .026, .027, .009);
      if (i !== 2 && i !== 4) Hd(i === 0 ? 0x73371e : INK, side*.112,.365,.294,.155,.034,.018,side*.23);
    }
    if (i !== 2) Hd(0x86352c,0,.142,.272,.119,.021,.016);
  }
  // hair / helmets / masks
  if (i === 0) {
    Hd(HAIR,0,.52,-.01,.6,.19,.58).userData.shell=true;
    Hd(0x864023,0,.045,.21,.49,.129,.12);
    for(const t of [-1,1]){
      Hd(0x864023,t*.22,.127,.24,.085,.23,.063,t*.19);
      Hd(HAIR,t*.274,.33,-.08,.07,.37,.39);
    }
    for(let j=-2;j<=2;j++) Hd(j%2?HAIR:0xffdf73,j*.115,.599,.042,.123,.19-Math.abs(j)*.033,.45,-.23,0,-.28);
    Hd(0xd53226,.202,.23,.289,.034,.4,.014,-.16);
    Hd(0xd53226,.233,.475,.293,.037,.11,.014,-.16);
  } else if (i === 1) {
    Hd(M,0,.29,0,.615,.62,.58).userData.shell=true;
    Hd(A,0,.29,.30,.51,.48,.087);
    Hd(M,0,.53,.34,.215,.16,.05);
    for(const t of [-1,1]){
      Hd(D,t*.125,.29,.35,.205,.083,.029,t*.16);
      Hd(cyan,t*.125,.29,.369,.174,.045,.022,t*.16);
      Hd(M,t*.235,.092,.336,.1,.24,.044,-t*.42);
      Hd(A,t*.31,.25,-.02,.055,.19,.2);
    }
    Hd(D,0,.12,.35,.234,.028,.024);
  } else if (i === 2) {
    Hd(HAIR,0,.526,-.03,.62,.176,.61).userData.shell=true;
    for(let j=-2;j<=2;j++) Hd(HAIR,j*.12,.535,.22,.13,.16+(j%2?.034:0),.18,j*.18);
    Hd(0x448827,0,.11,.261,.36,.13,.044);
    Hd(white,0,.12,.287,.288,.067,.026);
    for(const t of [-1,1]) Hd(INK,t*.122,.358,.299,.215,.065,.055,t*.32);
  } else if (i === 3) {
    Hd(HAIR, 0, 0.47, -0.03, 0.52, 0.14, 0.52);
    for (let j = -2; j <= 2; j++) Hd(j % 2 ? A : 0x56c539, j * 0.1, 0.6 + (2 - Math.abs(j)) * 0.04, 0.02, 0.1, 0.18, 0.06, j * 0.3, 0, 0.785);
    Hd(D, 0, 0.3, 0.27, 0.48, 0.09, 0.03);
  } else if (i === 4) {
    Hd(M,0,.47,0,.597,.26,.58).userData.shell=true;
    Hd(M,0,.29,-.1,.59,.41,.39);
    Hd(M,0,.295,.267,.55,.16,.033);
    Hd(white,0,.462,.318,.097,.026,.014);
    for(const t of [-1,1]){
      Hd(white,t*.046,.478,.305,.044,.17,.03,t*.355);
      Hd(M,t*.25,.24,.17,.085,.29,.212);
      Hd(white,t*.312,.39,-.03,.054,.114,.24,0,0,.55);
    }
  } else if (i === 5) {
    // engineer: white open-face helmet, orange ear pods, antenna
    Hd(M, 0, 0.47, -0.02, 0.54, 0.18, 0.54);
    Hd(M, 0, 0.3, -0.14, 0.54, 0.36, 0.28);
    for (const s of [-1, 1]) Hd(A, s * 0.28, 0.27, 0.0, 0.08, 0.2, 0.2);
    Hd(D, 0.28, 0.6, -0.05, 0.03, 0.26, 0.03);
    Hd(A, 0.28, 0.75, -0.05, 0.07, 0.07, 0.07);
    Hd(0x9fe8ff, 0, 0.36, 0.27, 0.46, 0.04, 0.02);
  } else if (i === 6) {
    // gale: hair, pigtails, storm goggles pushed up
    Hd(HAIR, 0, 0.46, -0.03, 0.52, 0.16, 0.52);
    Hd(HAIR, 0, 0.3, -0.2, 0.52, 0.4, 0.14);
    Hd(HAIR, 0, 0.42, 0.23, 0.5, 0.08, 0.08);
    for (const s of [-1, 1]) {
      Hd(HAIR, s * 0.32, 0.26, -0.12, 0.14, 0.32, 0.14, -s * 0.3);
      Hd(D, s * 0.13, 0.47, 0.24, 0.16, 0.13, 0.06);
      Hd(0xffb72a, s * 0.13, 0.47, 0.27, 0.11, 0.09, 0.02);
    }
    Hd(INK, 0, 0.47, 0.22, 0.52, 0.04, 0.04);
  } else if (i === 7) {
    Hd(HAIR, 0, 0.47, -0.02, 0.5, 0.12, 0.5);
    for (let j = -1; j <= 1; j++) Hd(HAIR, j * 0.15, 0.57, -0.02, 0.13, 0.12, 0.4, j * 0.35);
    Hd(D, 0, 0.3, 0.27, 0.5, 0.1, 0.03); // navy domino mask
    // spring antenna
    for (let k = 0; k < 3; k++) Hd(k % 2 ? D : M, 0, 0.66 + k * 0.07, -0.02, 0.14, 0.05, 0.14);
  }
  // ── arms ──
  for (const s of [-1, 1]) {
    const arm = group(body);
    arms.push(arm);
    arm.position.set(s * 0.5 * sw, 1.76, 0);
    const ac = i === 7 ? null : M;
    box(arm, i === 2 ? M : i === 4 ? A : i === 5 ? M : D, 0, -0.02, 0, 0.3 * sw, 0.22, 0.34); // shoulder pad
    if (i === 7) for (let k = 0; k < 3; k++) box(arm, k % 2 ? D : M, 0, -0.2 - k * 0.17, 0, 0.2, 0.18, 0.22);
    else box(arm, ac, 0, -0.33, 0, 0.2 * (heavy ? 1.2 : 1), 0.5, 0.22);
    box(arm, i === 0 || i === 3 ? A : i === 1 ? A : i === 6 ? 0xffffff : D, 0, -0.62, 0, 0.23 * (heavy ? 1.3 : 1), 0.16, 0.25); // cuff
    box(arm, i === 4 ? M : i === 6 ? S : i === 2 ? A : D, 0, -0.78, 0.02, 0.22 * (heavy ? 1.45 : 1), 0.22 * (heavy ? 1.3 : 1), 0.24 * (heavy ? 1.4 : 1)); // glove
    if (heavy) {
      box(arm,M,0,-.15,0,.51,.48,.54);
      box(arm,M,0,-.52,0,.405,.465,.414);
      box(arm,M,0,-.8,.045,.454,.395,.46);
      for(let k=-1;k<=1;k++) box(arm,0x79cf44,k*.128,-.758,.267,.115,.164,.08);
    }
    if (i===0) {
      box(arm,s===1?0x2360c7:A,0,0,0,.385,.29,.464,-s*.16);
      box(arm,S,0,-.31,0,.28,.34,.31);
      if(s===1){
        box(arm,0x763c22,0,-.78,.24,.092,.092,.83);
        box(arm,0x96acc8,0,-.78,.602,.42,.5,.32);
        for(const t of [-1,1]) box(arm,0xe2f0ff,0,-.78+t*.209,.602,.455,.085,.36);
        glow(arm,0,-.78,.823,.89);
        box(arm,cyan,0,-.78,.77,.14,.14,.02,.785);
      }
    }
    if(i===1){
      box(arm,M,0,0,0,.389,.27,.441);
      box(arm,A,0,-.318,0,.234,.256,.24);
      box(arm,M,0,-.65,0,.297,.45,.31);
      glow(arm,0,-.926,0,.68);
      box(arm,cyan,0,-.881,0,.132,.03,.13);
    }
    if(i===4){
      box(arm,M,0,-.072,0,.35,.34,.38);
      box(arm,red,0,-.71,0,.306,.36,.308);
      if(s<0){
        const sh=group(arm);
        shield=sh;
        sh.position.set(-.1,-.56,.354);
        sh.rotation.y=-.53;
        for(const [c,r,z] of [[0x781127,.55,0],[red,.53,.012],[white,.417,.024],[red,.321,.036],[M,.22,.048]]) badge(sh,c,0,0,z,r);
        badge(sh,white,0,0,.063,.208,true);
      }
    }
    if (i === 6 && s > 0) {
      // folding wind fan
      const fan = group(arm);
      fan.position.set(0.05, -0.85, 0.1);
      for (let k = 0; k < 5; k++) box(fan, k % 2 ? A : 0xffffff, Math.cos(0.3 + k * 0.6) * 0.28, Math.sin(0.3 + k * 0.6) * 0.28, 0, 0.12, 0.5, 0.03, 0.3 + k * 0.6 - Math.PI / 2);
      box(fan, D, 0, 0, 0.02, 0.07, 0.07, 0.05);
    }
  }
  // ── back: cape / wings / jetpack ──
  cape.position.set(0, 1.84, -0.22);
  if (i === 0) {
    for(let k=-2;k<=2;k++) box(cape,k%2?0x9d102e:red,k*.207,-.758,-.076,.24,1.62-.04*Math.abs(k),.063,k*.059);
  } else if (i === 1) {
    for(const t of [-1,1]) P(D,t*.198,1.64,-.21,.294,.35,.11,t*.24);
  } else if (i === 3) {
    for (const s of [-1, 1]) {
      const w = group(cape);
      wings.push(w);
      w.position.x = s * 0.18;
      for (let j = 0; j < 3; j++) box(w, j === 1 ? A : 0x56c539, s * (0.34 + j * 0.12), 0.05 - j * 0.3, -0.06, 0.24, 0.24, 0.05, 0.785);
    }
  } else if (i === 6) {
    // scarf cape
    const len = 0.95;
    const n = 5;
    for (let k = 0; k < n; k++) box(cape, k % 2 ? A : 0x6fd0ff, 0, -0.1 - (k + 0.5) * (len / n), -0.02 - k * 0.012, 0.74 + k * 0.05, len / n + 0.02, 0.05);
  } else if (i === 5) {
    // jetpack
    box(cape, D, 0, -0.26, -0.04, 0.6, 0.6, 0.24);
    for (const s of [-1, 1]) {
      box(cape, M, s * 0.24, -0.3, -0.18, 0.2, 0.62, 0.2);
      box(cape, A, s * 0.24, -0.64, -0.18, 0.16, 0.14, 0.16);
      box(cape, A, s * 0.24, 0.0, -0.18, 0.21, 0.08, 0.21);
    }
  } else if (i === 7) {
    box(cape, D, 0, -0.3, 0, 0.5, 0.5, 0.06);
    box(cape, M, 0, -0.3, -0.02, 0.24, 0.24, 0.05, 0.785);
  }
  head.scale.setScalar(heavy ? 1.19 : 1.105);
  for (const g of [body, head, eyes, cape, ...legs, ...arms, ...wings]) bake(g, statue, g === head || g === eyes);
  const rest = [];
  root.traverse((o) => {
    if (o.isGroup && o.children.some((q) => q.userData.c != null)) rest.push(o);
  });
  for (const g of rest) bake(g, statue);
  return { root, body, head, eyes, cape, legs, arms, wings, i, shield };
}

// ── civilians (chibi, ~1.3 tall) ──
const civCache = new Map();
const SHIRTS = ['#ff8a7a', '#7ac0ff', '#ffd36a', '#9be38a', '#c9a0ff', '#ffa8d8', '#7fe0d0'];
// Soft square faces share the hero silhouette, with a flat front for tiny features.
const cheek = roundCube(.32, 5);
const coat = roundCube(.2);
const skins = ['#ffceaa','#f1ab7d','#bc784e','#ffe0bf'];
const hairTones = ['#492536','#ad502b','#232239','#75402b','#38345b','#683524','#e79039'];
const sides = [-1,1];
function portrait(y, skin, cheerful, scale=1) {
  const bits = [
    [cheek,[0,0,0],[.622,.54,.49],skin],
    ...sides.flatMap(t=>[
      ['lowball',[t*.302,-.015,-.009],[.055,.067,.051],skin],
      ['lowball',[t*.107,.002,.246],[.037,.053,.017],'#241a35'],
      ['lowball',[t*.107-.009,.021,.264],[.012,.014,.005],'#fffafa'],
      ['lowball',[t*.184,-.055,.234],[.049,.023,.014],'#fa8675']
    ])
  ];
  if (cheerful === true) {
    for (const t of sides) bits.push(['box',[t*.024,-.079,.25],[.057,.019,.012],'#8d3936',[0,0,t*.39]]);
  } else if (cheerful === false) {
    bits.push(['lowball',[0,-.082,.248],[.031,.036,.012],'#813842']);
    for (const t of sides) bits.push(['box',[t*.11,.092,.247],[.068,.017,.011],'#663e3d',[0,0,-t*.31]]);
  }
  return bits.map(([g,p,d,c,r])=>[g,[p[0]*scale,y+p[1]*scale,p[2]*scale],d.map(q=>q*scale),c,r]);
}
function cap(y, color) {
  return [
    [cheek,[0,y+.226,-.01],[.69,.231,.568],color],
    [coat,[0,y+.132,.225],[.583,.044,.248],color]
  ];
}
function haircut(y,c,v,ornaments=false) {
  const style=v%4;
  const parts=[
    [cheek,[0,y+.184,-.024],[.66,.265,.528],c],
    [coat,[0,y+.034,-.17],[.61,.378,.2],c],
    ...sides.map(t=>[coat,[t*.279,y+.083,.055],[.083,.177,.265],c])
  ];
  if (style===0) {
    parts.push([coat,[-.062,y+.178,.207],[.423,.122,.133],c,[0,0,.24]],
      [coat,[.19,y+.17,.2],[.165,.118,.114],c,[0,0,-.39]]);
  } else if(style===1) {
    parts.push([coat,[0,y+.189,.212],[.522,.135,.115],c],
      ...sides.map(t=>[coat,[t*.283,y-.022,-.05],[.124,.362,.346],c]));
    if(ornaments) for(const t of sides) parts.push(['lowball',[.192+.045*t,y+.218,.273],[.056,.043,.026],'#ff4a61',[0,0,t*.3]]);
  } else if(style===2) {
    for(let k=-1;k<=1;k++) parts.push(['ball',[k*.164,y+.212,.136],[.15,.115,.122],c]);
  } else {
    parts.push([coat,[.05,y+.195,.211],[.43,.135,.105],c,[0,0,-.24]]);
    if(ornaments) parts.push(['ball',[.143,y+.25,-.183],[.146,.132,.149],c]);
  }
  return parts;
}
function outfit(top,bot,casual=false) {
  const parts=[
    [coat,[0,.501,0],[.42,.399,.3],top],
    [coat,[0,.298,0],[.398,.124,.285],bot],
    ...sides.flatMap(t=>[
      [coat,[t*.102,.17,0],[.174,.245,.201],bot],
      [coat,[t*.105,.006,.039],[.183,.125,.272],'#323653'],
      ['box',[t*.105,-.032,.047],[.183,.036,.265],'#fff3dc']
    ])
  ];
  if(casual) for(const t of sides) parts.push(['box',[t*.071,.601,.156],[.132,.06,.022],'#fff6e3',[0,0,t*.45]]);
  return parts;
}
export function civGeo(kind, v = 0) {
  const key = kind + v;
  if (civCache.has(key)) return civCache.get(key);
  const skin = skins[v % 4];
  const shirt = SHIRTS[v % SHIRTS.length];
  const hairC = hairTones[v % hairTones.length];
  let body = [], arms = [], h = 1.3;
  const headY = .92, fz = .254;
  const armPair = (c, hand) => sides.flatMap(t=>[
    [coat,[t*.265,-.134,0],[.131,.285,.156],c],
    [coat,[t*.265,-.236,0],[.136,.05,.162],'#fff3df'],
    ['ball',[t*.265,-.308,.01],[.074,.08,.079],hand]
  ]);
  const hair = (c=hairC) => haircut(headY,c,v,kind==='worker'||kind==='kid');
  if (kind === 'cat') {
    h = 0.6;
    const c = v % 2 ? '#ff9f43' : '#8a8a96';
    body = [
      ['ball', [0, 0.22, 0], [0.2, 0.18, 0.3], c],
      ['ball', [0, 0.42, 0.22], [0.19, 0.17, 0.17], c],
      ['cone', [-0.1, 0.58, 0.22], [0.06, 0.1, 0.05], c],
      ['cone', [0.1, 0.58, 0.22], [0.06, 0.1, 0.05], c],
      ['ball', [-0.065, 0.44, 0.37], [0.04, 0.05, 0.02], '#1d2430'],
      ['ball', [0.065, 0.44, 0.37], [0.04, 0.05, 0.02], '#1d2430'],
      ['ball', [0, 0.38, 0.38], [0.03, 0.02, 0.02], '#ff7aa0'],
      ['ball', [0, 0.25, 0.26], [0.12, 0.1, 0.08], '#ffffff'],
      ...[-1, 1].flatMap((s) => [['rbox', [s * 0.1, 0.05, 0.15], [0.07, 0.12, 0.07], c], ['rbox', [s * 0.1, 0.05, -0.15], [0.07, 0.12, 0.07], c]]),
    ];
    arms = [['rbox', [0, 0.18, 0.02], [0.06, 0.36, 0.06], c, [0.5, 0, 0]]];
  } else if (kind === 'dog') {
    h = 0.75;
    const c = v % 2 ? '#e8c48a' : '#ffffff';
    body = [
      ['ball', [0, 0.3, 0], [0.22, 0.2, 0.34], c],
      ['ball', [0, 0.55, 0.26], [0.2, 0.19, 0.2], c],
      ['ball', [0, 0.5, 0.44], [0.1, 0.08, 0.1], c],
      ['ball', [0, 0.53, 0.53], [0.045, 0.04, 0.03], '#1d2430'],
      ['ball', [-0.17, 0.55, 0.24], [0.06, 0.14, 0.09], '#8a5a30', [0, 0, 0.3]],
      ['ball', [0.17, 0.55, 0.24], [0.06, 0.14, 0.09], '#8a5a30', [0, 0, -0.3]],
      ['ball', [-0.08, 0.62, 0.42], [0.035, 0.045, 0.02], '#1d2430'],
      ['ball', [0.08, 0.62, 0.42], [0.035, 0.045, 0.02], '#1d2430'],
      ['torus', [0, 0.42, 0.24], [0.15, 0.15, 0.2], '#ff4a5a', [Math.PI / 2, 0, 0]],
      ...[-1, 1].flatMap((s) => [['rbox', [s * 0.11, 0.08, 0.18], [0.08, 0.16, 0.08], c], ['rbox', [s * 0.11, 0.08, -0.18], [0.08, 0.16, 0.08], c]]),
    ];
    arms = [['rbox', [0, 0.38, -0.36], [0.06, 0.2, 0.06], c, [-0.6, 0, 0]]];
  } else if (kind === 'baby') {
    h = 0.75;
    const c = v % 2 ? '#ffc0dc' : '#a8dcff';
    body = [
      ['ball', [0, 0.22, 0], [0.2, 0.22, 0.18], c],
      ...portrait(.56,skin,true,.76),
      ['ball', [0, 0.72, 0], [0.14, 0.08, 0.14], '#ffe08a'],
      ['ball', [0, 0.49, 0.203], [0.06, 0.04, 0.03], '#ff6a8a'],
      ['ball', [-0.08, 0.02, 0.06], [0.07, 0.06, 0.09], skin],
      ['ball', [0.08, 0.02, 0.06], [0.07, 0.06, 0.09], skin],
    ];
    arms = [
      ['ball', [-0.19, -0.06, 0], [0.06, 0.12, 0.06], c],
      ['ball', [0.19, -0.06, 0], [0.06, 0.12, 0.06], c],
    ];
  } else {
    let top = shirt,
      bot = '#4a5878',
      hat = [],
      extra = [],
      hairP = hair(),
      armC = shirt,
      sc = 1;
    if (kind === 'grandma') {
      top = '#b08ad8';
      bot = '#7a5aa8';
      hairP = [...hair('#e8e8f0'), ['ball', [0, headY + 0.3, -0.1], [0.14, 0.12, 0.14], '#e8e8f0']];
      extra = [
        ['torus', [-0.1, headY + 0.003, fz + 0.022], [0.076, 0.076, 0.034], '#4a3a3a'],
        ['torus', [0.1, headY + 0.003, fz + 0.022], [0.076, 0.076, 0.034], '#4a3a3a'],
        ['rbox', [0, 0.52, 0.16], [0.2, 0.3, 0.03], '#f4e8ff'],
      ];
      armC = top;
    } else if (kind === 'chef') {
      top = '#ffffff';
      bot = '#3a3a46';
      hat = [
        ['cyl', [0, headY + 0.3, -0.02], [0.2, 0.2, 0.2], '#ffffff'],
        ['ball', [0, headY + 0.45, -0.02], [0.27, 0.14, 0.27], '#ffffff'],
      ];
      extra = [['rbox', [0, 0.5, 0.16], [0.06, 0.28, 0.02], '#ff5a4a']];
      armC = top;
    } else if (kind === 'nurse') {
      top = '#ff9ccc';
      bot = '#ff9ccc';
      hat = [['rbox', [0, headY + 0.303, 0.152], [0.303, 0.16, 0.182], '#ffffff'], ['rbox', [0, headY + .303, .251], [.096,.03,.012], '#ff4a5a'], ['box',[0,headY+.303,.252],[.03,.096,.013],'#ff4a5a']];
      armC = top;
    } else if (kind === 'patient') {
      top = '#9fd4ff';
      bot = '#9fd4ff';
      extra = [['rbox', [0, 0.66, 0.15], [0.3, 0.06, 0.02], '#ffffff']];

      armC = top;
    } else if (kind === 'kid') {
      sc = 0.82;
      bot = '#3a5ac8';
      extra = [['rbox', [0, 0.5, -0.22], [0.34, 0.34, 0.16], ['#ff6a5a', '#ffb02e', '#4ac06a'][v % 3]]];
    } else if (kind === 'teacher') {
      top = '#4a9a7a';
      bot = '#3a3a52';
      extra = [
        ['torus', [-0.1, headY + 0.003, fz + 0.022], [0.076, 0.076, 0.034], '#2a2a3a'],
        ['torus', [0.1, headY + 0.003, fz + 0.022], [0.076, 0.076, 0.034], '#2a2a3a'],
      ];
      hairP = [...hair('#2a1e18'), ['ball', [0, headY + 0.32, -0.12], [0.12, 0.1, 0.12], '#2a1e18']];
      armC = top;
    } else if (kind === 'bride') {
      top = '#ffffff';
      bot = '#ffffff';
      hairP = [...hair('#5a3422'), ['ball', [0, headY + 0.12, -0.16], [0.36, 0.42, 0.2], '#f4f8ff'], ['torus', [0, headY + 0.26, 0], [0.18, 0.18, 0.12], '#ffd6ea', [Math.PI / 2, 0, 0]]];
      extra = [['cone', [0, 0.18, 0], [0.38, 0.5, 0.34], '#ffffff'], ['ball', [0, 0.46, 0.2], [0.1, 0.1, 0.08], '#ff7aa8']];
      armC = top;
    } else if (kind === 'bellhop') {
      top = '#d8323a';
      bot = '#2a2a3a';
      hat = [['cyl', [0, headY + 0.3, 0], [0.17, 0.16, 0.17], '#d8323a'], ['cyl', [0, headY + 0.39, 0], [0.18, 0.02, 0.18], '#ffcf3a']];
      extra = [0, 1, 2].map((k) => ['ball', [0, 0.62 - k * 0.12, 0.16], [0.03, 0.03, 0.02], '#ffcf3a']);
      armC = top;
    } else if (kind === 'anchor' || kind === 'boss') {
      top = kind === 'anchor' ? '#3a6ad8' : '#3a3a4a';
      bot = '#2a2a36';
      extra = [['rbox', [0, 0.54, 0.16], [0.08, 0.3, 0.02], kind === 'anchor' ? '#ffcf3a' : '#e8344a'], ['rbox', [0, 0.62, 0.155], [0.18, 0.12, 0.02], '#ffffff']];
      if (kind === 'anchor') hairP = [...hair('#2a1a14'), ['ball', [0, headY - 0.05, -0.12], [0.33, 0.38, 0.2], '#2a1a14']];
      armC = top;
    } else if (kind === 'cameraman') {
      top = armC = '#6a7a8a';
      extra = [['rbox', [0.3, 0.86, 0], [0.2, 0.2, 0.42], '#2a2a32'], ['cyl', [0.3, 0.86, 0.26], [0.07, 0.12, 0.07], '#4ab0ff', [Math.PI / 2, 0, 0]]];
    } else if (kind === 'cleaner') {
      top = armC = '#ffb02e';
      bot = '#3a6ac8';
      extra = [['rbox', [-0.12, 0.52, 0.16], [0.05, 0.4, 0.02], '#3a6ac8'], ['rbox', [0.12, 0.52, 0.16], [0.05, 0.4, 0.02], '#3a6ac8']];
    } else if (kind === 'worker') {
      extra = v % 2 ? [['rbox', [0, 0.54, 0.16], [0.07, 0.28, 0.02], '#2a3a6a']] : [['rbox', [0, 0.7, 0.155], [0.2, 0.06, 0.02], '#ffffff']];
      bot = ['#4a5878', '#3a3a48', '#6a5a4a'][v % 3];
      if (v % 3 === 1) hairP = [...hair(), ['ball', [0, headY - 0.06, -0.1], [0.32, 0.36, 0.2], hairC]];
    }
    const capColor = kind === 'kid' && v%2 ? '#ffbe1a' :
      kind === 'cleaner' ? '#fff8e4' : kind === 'cameraman' ? '#273658' : null;
    if (capColor || kind === 'patient') {
      hairP = hairP.slice(0,4);
      if (capColor) {
        hairP.shift();
        hat = cap(headY,capColor);
      } else {
        hat = [[coat,[0,headY+.148,0],[.666,.093,.552],'#fffef8',[0,0,-.084]]];
      }
    }
    if (kind === 'teacher' || kind === 'grandma')
      extra.push(['box',[0,headY+.009,.277],[.061,.018,.016],'#503441']);
    if (kind === 'worker') {
      extra.push(['box',[.123,.486,.166],[.1,.079,.018],'#fffbf0'],
        ['box',[.123,.513,.179],[.1,.024,.012],'#176aa9']);
    }
    if (kind === 'kid') for (const t of sides)
      extra.push([coat,[t*.153,.51,.146],[.057,.308,.055],'#ed4c49']);
    body = [...outfit(top, bot, ['worker','kid','teacher','boss','anchor','grandma'].includes(kind)), ...portrait(headY,skin,null), ...hairP, ...hat, ...extra];
    if (sc !== 1) body = body.map(([g, p, s, c, r]) => [g, p.map((q) => q * sc), s.map((q) => q * sc), c, r]);
    arms = armPair(armC, skin).map(([g, p, s, c, r]) => [g, p.map((q) => q * sc), s.map((q) => q * sc), c, r]);
    h = 1.25 * sc;
  }
  // lift so feet are at y = 0
  const lift = kind === 'cat' || kind === 'dog' ? 0 : .06;
  const lo = (L) => L.map(([g, p, sc, ...r]) => [g === 'ball' && Math.max(...sc) < 0.13 ? 'lowball' : g, p, sc, ...r]);
  const person = !['baby','cat','dog'].includes(kind);
  const size = kind === 'kid' ? .82 : 1;
  const raise = parts => lo(parts).map(([g,p,...r])=>[g,[p[0],p[1]+lift,p[2]],...r]);
  // Expressions bracket the shared model. Switching the draw range costs no
  // extra draw calls, and each resident can change expression independently.
  const base = portrait(headY,skin,null).length;
  const expression = happy => person ? portrait(headY,skin,happy,size).slice(base).map(
    ([g,p,d,...r])=>[g,[p[0],p[1]+headY*(size-1),p[2]],d,...r]) : [];
  const worry = expression(false), smile = expression(true);
  const bodyGeo = merge(raise([...worry,...body,...smile]));
  const geo = {body:bodyGeo, arms:merge(lo(arms)), h, sh: person ? .651*size+lift : kind==='baby'?.45:.3};
  if (person) {
    const count = bodyGeo.attributes.position.count;
    const first = merge(worry).attributes.position.count;
    const last = merge(smile).attributes.position.count;
    geo.safe = new T.BufferGeometry();
    for(const [key,attr] of Object.entries(bodyGeo.attributes)) geo.safe.setAttribute(key,attr);
    bodyGeo.setDrawRange(0,count-last);
    geo.safe.setDrawRange(first,count-first);
  }
  civCache.set(key, geo);
  return geo;
}
// small crowd person for the street / plaza (one merged geometry, shirt tinted per instance)
export function crowdGeo(v = 0) {
  const skin=skins[v%4], y=.98;
  const parts = [
    ...outfit(TINT,['#355491','#543b72','#184b6e','#3e375e'][v],true)
      .map(([g,p,d,c,r])=>[g,[p[0],p[1]+.06,p[2]],d,c,r]),
    ...portrait(y,skin,true),
    ...haircut(y,hairTones[v],v,true).slice(v===2?1:0,v===2?4:undefined)
  ];
  for(const t of sides){
    const wave=v%2===0 || t===1;
    parts.push(
      [coat,[t*.321,wave?.855:.605,0],[.127,.364,.153],TINT,[0,0,wave?-t*.59:t*.53]],
      ['lowball',[t*.425,wave?1.022:.43,.014],[.079,.088,.085],skin]
    );
  }
  if(v===0 || v===3) parts.push(['box',[0,.485,.156],[.411,.072,.016],'#fff8df']);
  if(v===2) parts.push(...cap(y,'#ffba27'));
  return merge(parts);
}
