// 九种玩具：房间里的小摆件（也用来渲染玩具栏图标）
import { T, group, rbox, sphere, cyl, torus, add, mat, canvasTex, geo, roundedBoxGeo, speckle } from './kit.mjs?v=2.2.0';

export const TOYS = [
  { kind: 'card', name: '瓦楞纸板', color: '#d2a46c' },
  { kind: 'chalk', name: '粉笔板', color: '#5f8a74' },
  { kind: 'rope', name: '剑麻绳', color: '#d8b27c' },
  { kind: 'slime', name: '薄荷软泥', color: '#9fe0cf' },
  { kind: 'ball', name: '彩壳球', color: '#f5a3bd' },
  { kind: 'velvet', name: '绒布垫', color: '#d79ec0' },
  { kind: 'soap', name: '彩虹香皂', color: '#f6b9c4' },
  { kind: 'bubble', name: '气泡膜', color: '#bfe3e6' },
  { kind: 'sand', name: '动力沙', color: '#efc58e' },
];
export const RAINBOW = ['#f7a8c4', '#ffc49a', '#ffe48f', '#b5e8c4', '#a9d8f5', '#cdb8f3'];

const kraftTex = () => geo('kraftTex', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d4a56a'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 8) { g.fillStyle = x % 16 ? 'rgba(120,70,20,.10)' : 'rgba(255,230,190,.12)'; g.fillRect(x, 0, 4, h); }
  speckle(g, w, h, 500, ['#8a5a2a', '#f2d3a3'], .4, 1.2, .35);
}));
const sisalTex = () => geo('sisalTex', () => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#d9b680'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) { g.strokeStyle = 'rgba(130,90,40,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 3); g.stroke(); }
  for (let i = 0; i < 400; i++) { g.strokeStyle = Math.random() < .5 ? 'rgba(255,240,200,.4)' : 'rgba(120,80,30,.25)'; g.lineWidth = .6; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 1.5); g.stroke(); }
}, { repeat: [3, 2] }));

export function roomToy(kind) {
  const g = new T.Group();
  if (kind === 'card') {
    // 波浪形瓦楞猫抓板
    const top = add(g, roundedBoxGeo(1.3, .16, .62, .05), new T.MeshStandardMaterial({ map: kraftTex(), roughness: .95 }), 0, .1, 0);
    for (let i = 0; i < 3; i++) rbox(g, 0, .03, -.24 + i * .24, 1.28, .06, .1, '#b8844b', .02);
    rbox(g, -.66, .14, 0, .06, .26, .64, '#e7d2b0', .03); rbox(g, .66, .14, 0, .06, .26, .64, '#e7d2b0', .03);
    const deco = sphere(g, .4, .23, .12, .07, .07, .07, '#ff9aa8'); deco.castShadow = true;
    top.rotation.z = .04;
  } else if (kind === 'chalk') {
    // 小画架黑板
    const frame = rbox(g, 0, .72, 0, .9, .74, .07, '#d9a873', .03);
    add(g, new T.PlaneGeometry(.78, .62), mat('#3f6b58', { roughness: .95 }), 0, .72, .038);
    const doodle = canvasTex(256, 200, (c, w, h) => { c.strokeStyle = 'rgba(255,255,240,.85)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(80, 110, 34, 0, 7); c.stroke(); c.beginPath(); c.moveTo(56, 84); c.lineTo(62, 58); c.lineTo(76, 78); c.moveTo(104, 84); c.lineTo(98, 58); c.lineTo(84, 78); c.stroke(); c.strokeStyle = 'rgba(255,190,210,.9)'; c.beginPath(); c.moveTo(150, 140); c.quadraticCurveTo(190, 60, 220, 140); c.stroke(); c.fillStyle = 'rgba(255,240,170,.9)'; c.font = 'bold 40px sans-serif'; c.fillText('✿', 170, 70); });
    add(g, new T.PlaneGeometry(.78, .62), new T.MeshBasicMaterial({ map: doodle, transparent: true }), 0, .72, .041, false);
    for (const s of [-1, 1]) { const leg = rbox(g, s * .36, .5, .12, .05, 1.0, .05, '#c99560', .02); leg.rotation.x = -.18; }
    const back = rbox(g, 0, .5, -.22, .05, 1.0, .05, '#c99560', .02); back.rotation.x = .3;
    rbox(g, 0, .37, .07, .82, .04, .1, '#c99560', .015);
    for (let i = 0; i < 3; i++) cyl(g, -.25 + i * .12, .41, .08, .018, .018, .1, RAINBOW[i * 2], 8).rotation.z = Math.PI / 2;
  } else if (kind === 'rope') {
    // 剑麻柱猫爬架
    rbox(g, 0, .06, 0, .95, .12, .95, '#f0dcc4', .05);
    add(g, geo('sisalPost', () => new T.CylinderGeometry(.17, .17, 1.5, 24)), new T.MeshStandardMaterial({ map: sisalTex(), roughness: 1 }), 0, .87, 0);
    rbox(g, 0, 1.66, 0, .9, .1, .9, '#f0dcc4', .05);
    const cushion = rbox(g, 0, 1.74, 0, .8, .08, .8, '#f3b3c3', .04);
    // 吊着的小绒球
    const str = cyl(g, .38, 1.43, .38, .006, .006, .4, '#f5efe6', 4); str.castShadow = false;
    sphere(g, .38, 1.22, .38, .07, .07, .07, '#9fd9e8');
    cyl(g, 0, 1.0, 0, .175, .175, .04, '#a77a45', 24); cyl(g, 0, .45, 0, .175, .175, .04, '#a77a45', 24);
  } else if (kind === 'slime') {
    // 小木凳上一只玻璃碗，装着软泥
    cyl(g, 0, .28, 0, .36, .36, .06, '#d8a56d', 28);
    for (let i = 0; i < 3; i++) { const a = i * 2.09; const l = cyl(g, Math.cos(a) * .24, .13, Math.sin(a) * .24, .03, .03, .26, '#c18f5b', 8); }
    const bowl = add(g, geo('bowl', () => { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new T.Vector2(.08 + Math.sin(t * 1.5) * .26, t * .22)); } return new T.LatheGeometry(pts, 28); }), mat('#e8f6f6', { physical: true, roughness: .08, transmission: 0, transparent: true, opacity: .45, clearcoat: 1, side: T.DoubleSide }), 0, .31, 0);
    const blob = sphere(g, 0, .47, 0, .27, .1, .27, '#a6e5d2'); blob.material = mat('#a6e5d2', { physical: true, roughness: .18, clearcoat: 1, clearcoatRoughness: .1 });
    sphere(g, .06, .54, -.04, .1, .05, .1, '#c7f2e4').material = blob.material;
  } else if (kind === 'ball') {
    const tex = canvasTex(256, 128, (c, w, h) => { RAINBOW.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * w / 6, 0, w / 6 + 1, h); }); c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 18; i++) { c.beginPath(); c.arc(Math.random() * w, 20 + Math.random() * 88, 4, 0, 7); c.fill(); } });
    const b = add(g, geo('ballGeo', () => new T.SphereGeometry(.34, 32, 24)), new T.MeshPhysicalMaterial({ map: tex, roughness: .3, clearcoat: .8 }), 0, .34, 0);
    b.rotation.z = .5;
  } else if (kind === 'velvet') {
    const cush = rbox(g, 0, .13, 0, 1.0, .24, .8, '#d89cc0', .11, 6);
    cush.material = mat('#d89cc0', { physical: true, roughness: .9, sheen: 1, sheenColor: new T.Color('#ffe1f0'), sheenRoughness: .4 });
    for (const [x, z] of [[-.5, -.4], [.5, -.4], [-.5, .4], [.5, .4]]) sphere(g, x, .14, z, .05, .05, .05, '#f6e2a8');
    sphere(g, 0, .26, 0, .06, .02, .06, '#c47fa6');
  } else if (kind === 'soap') {
    // 木托盘上的彩虹香皂
    rbox(g, 0, .04, 0, .9, .08, .6, '#d6a66f', .03);
    RAINBOW.forEach((c, i) => rbox(g, 0, .12 + i * .045, 0, .56, .05, .34, c, .02));
    sphere(g, .32, .13, .18, .05, .05, .05, '#ffffff').material = mat('#ffffff', { transparent: true, opacity: .7, roughness: .1 });
    sphere(g, .36, .16, .12, .035, .035, .035, '#ffffff').material = mat('#ffffff', { transparent: true, opacity: .7, roughness: .1 });
  } else if (kind === 'bubble') {
    // 拆开的快递箱，气泡膜溢出来
    const box = new T.MeshStandardMaterial({ map: kraftTex(), roughness: .95 });
    add(g, roundedBoxGeo(.8, .44, .6, .02), box, 0, .22, 0);
    for (const s of [-1, 1]) { const flap = add(g, roundedBoxGeo(.8, .02, .3, .01), box, 0, .45, s * .38); flap.rotation.x = s * -.9; flap.position.y = .5; }
    const film = mat('#d9f1f2', { physical: true, roughness: .12, transparent: true, opacity: .75, clearcoat: 1 });
    const sheet = add(g, roundedBoxGeo(.72, .03, .7, .012), film, .05, .5, .15); sheet.rotation.set(.5, .1, .1);
    const bub = geo('roomBub', () => new T.SphereGeometry(.045, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const m = add(sheet, bub, film, -.29 + i * .115, .012, -.29 + j * .115, false); }
  } else if (kind === 'sand') {
    rbox(g, 0, .09, 0, 1.0, .18, .76, '#d9a56b', .04);
    const sand = rbox(g, 0, .17, 0, .88, .06, .64, '#f2cf9a', .03);
    const col = ['#f7b3c6', '#b8e4ca', '#a7d3f0', '#ffe39a'];
    for (let i = 0; i < 9; i++) sphere(g, -.32 + (i % 3) * .3 + Math.random() * .06, .21, -.2 + Math.floor(i / 3) * .2, .1, .05, .08, col[i % 4]);
    const sh = cyl(g, .38, .28, .2, .02, .02, .34, '#f28c9e', 8); sh.rotation.z = .9;
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.castShadow !== false; o.receiveShadow = true; } });
  return g;
}
