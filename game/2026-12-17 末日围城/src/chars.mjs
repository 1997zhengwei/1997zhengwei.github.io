// 撑住大桥 — 8 tall heroes (≈4.4 heads, long legs, broad shoulders, slim waist) in the
// SkyLeague blocky toy style (boxes baked to one instanced mesh per limb group + ink hull), and the
// chibi civilians (merged rounded parts) so the heroes look big and heroic next to them.
import * as T from 'three';
import { merge, TINT } from './kit.mjs';

const cube = roundCube(0.07);
function roundCube(rad, segments = 2) {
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
const toy = new T.MeshPhongMaterial({shininess:34,specular:0x242637});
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
  sh.uniforms.uW = { value: 0.014 };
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
  let shield=null,hammer=null;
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
        hammer=group(arm);
        box(hammer,0x763c22,0,-.78,.24,.092,.092,.83);
        box(hammer,0x96acc8,0,-.78,.602,.42,.5,.32);
        for(const t of [-1,1]) box(hammer,0xe2f0ff,0,-.78+t*.209,.602,.455,.085,.36);
        glow(hammer,0,-.78,.823,.89);
        box(hammer,cyan,0,-.78,.77,.14,.14,.02,.785);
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
  // Stretch the legs below the hip joint. Keep boots grounded and head proportions intact.
  body.scale.y = 1.065;
  head.scale.y /= body.scale.y;
  for(const leg of legs) leg.scale.y = 1.27;
  for(const arm of arms) arm.scale.y = 1.06;
  const rest = [];
  root.traverse((o) => {
    if (o.isGroup && o.children.some((q) => q.userData.c != null)) rest.push(o);
  });
  for (const g of rest) bake(g, statue);
  return { root, body, head, eyes, cape, legs, arms, wings, i, shield, hammer };
}
export function crowdGeo(v = 0) {
  const skin = ['#ffd2b0', '#f0b48a', '#c98a5e', '#ffdcc0'][v % 4];
  const hairC = ['#3a2a22', '#6a4428', '#1e1e28', '#a8642e'][v % 4];
  return merge([
    ['rbox', [0, 0.58, 0], [0.42, 0.42, 0.3], TINT],
    ['rbox', [0, 0.3, 0], [0.38, 0.2, 0.28], '#4a5878'],
    ['rbox', [-0.1, 0.12, 0], [0.15, 0.24, 0.18], '#3a4058'],
    ['rbox', [0.1, 0.12, 0], [0.15, 0.24, 0.18], '#3a4058'],
    ['ball', [0, 0.98, 0], [0.3, 0.29, 0.28], skin],
    ['ball', [0, 1.08, -0.04], [0.31, 0.24, 0.29], hairC],
    ['lowball', [-0.1, 1.0, 0.26], [0.05, 0.065, 0.03], '#1d2430'],
    ['lowball', [0.1, 1.0, 0.26], [0.05, 0.065, 0.03], '#1d2430'],
    ['lowball', [0, 0.88, 0.26], [0.07, 0.04, 0.03], '#7a2a2a'],
    ['rbox', [-0.3, 0.92, 0], [0.12, 0.34, 0.13], TINT, [0, 0, 0.5]],
    ['rbox', [0.3, 0.92, 0], [0.12, 0.34, 0.13], TINT, [0, 0, -0.5]],
    ['lowball', [-0.38, 1.1, 0], [0.075, 0.075, 0.075], skin],
    ['lowball', [0.38, 1.1, 0], [0.075, 0.075, 0.075], skin],
  ]);
}
