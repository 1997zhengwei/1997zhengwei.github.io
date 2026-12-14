// Everything you see in 警笛别追了.
import {boardwalk,beacon,shadow,spill,wheel} from './boardwalk.mjs';
import * as THREE from 'three';
import { applyCartoonGrade } from './grade.mjs';
import {gear,landmark,grounds,speedPad} from './outer.mjs';
import {ITEMS} from './rules.mjs';
import {addRing,makeWeather,asphaltGeometry} from './ringroad.mjs';
import { onBend,pads,BOUND, LINES, RW, buildings, circles, blocks, ramps, lamps, deco, tallestBetween } from './city.mjs';
import { inkSize, mat, mesh, rbox, tex, playerCar, copCar, building, tree, fountain, lamp, ramp, prop, pickup, container, crane, windmill, barn, silo, palm, lifeguard, shack, bleachers, pier, scarecrow, prop2 } from './models.mjs';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TIER = ['#dfe9ff', '#4fb8ff', '#ff9a2e', '#c65bff'];

export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8fd3ff');
  applyCartoonGrade(renderer, scene, { exposure: .98, envIntensity: .26 });
  scene.fog = new THREE.Fog('#a8dcff', 170, 420);
  const intro=boardwalk(renderer,scene.environment);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 700);
  const hemi = new THREE.HemisphereLight('#f2f8ff', '#c9b28a', 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.055;
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 10; sc.far = 260; scene.add(sun, sun.target);

  // ---------- the town ----------
  const town = new THREE.Group(); scene.add(town);
  const sea = mesh(new THREE.PlaneGeometry(1400, 1400), mat('#4fb2e8', 0.15, 0.1), 0, -1.2, 0, false); sea.rotation.x = -Math.PI / 2; town.add(sea);
  const ride=wheel();ride.position.set(75,-.5,BOUND+10);ride.rotation.y=Math.PI;town.add(ride);
  town.add(mesh(new THREE.BoxGeometry(21,1.5,10),mat('#e39850'),75,-.55,BOUND+10));
  const surface=tex(256,256,c=>{
    c.fillStyle='#495871';c.fillRect(0,0,256,256);
    for(let i=0;i<1100;i++){c.fillStyle=i%2?'#1c28442b':'#8ab2d72b';c.fillRect((Math.sin(i*12.363)*12345%1+1)*128,(Math.cos(i*27.11)*6358%1+1)*128,2,2)}
  },true);
  surface.repeat.set(40,40);
  const asphalt = mesh(asphaltGeometry(), new THREE.MeshStandardMaterial({map:surface,roughness:.91,vertexColors:true}), 0, 0, 0, false); asphalt.rotation.x = -Math.PI / 2; asphalt.receiveShadow = true; town.add(asphalt);
  addRing(town);
  const weather=makeWeather(scene);
  // Seawall with a railing.
  for (const [x, z, w, d] of [[0, BOUND + 3, BOUND * 2 + 12, 6], [0, -BOUND - 3, BOUND * 2 + 12, 6], [BOUND + 3, 0, 6, BOUND * 2], [-BOUND - 3, 0, 6, BOUND * 2]]) {
    town.add(mesh(new THREE.BoxGeometry(w, 2.4, d), mat('#e9e4da', 0.7), x, -0.4, z));
    town.add(mesh(new THREE.BoxGeometry(w > d ? w : 0.4, 1.4, w > d ? 0.4 : d), mat('#ffffff', 0.5), x + (w > d ? 0 : Math.sign(x) * 2.6), 1.5, z + (w > d ? Math.sign(z) * 2.6 : 0)));
  }
  // Colour-coded curb stripes wrap the four sides of every city block.
  const kerb=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,.27,.38),mat('#ffffff'),blocks.length*96);
  let count=0;
  for(const b of blocks){
    const color=({snow:'#24b8dd',air:'#12c8a3',rock:'#ef6425',fair:'#ed2466',beach:'#06c5cd',port:'#ff9417',park:'#15c892',stadium:'#386df6',plaza:'#feaa17',farm:'#efb114'})[b.type]||'#f84140';
    for(let i=0;i<24;i++)for(const side of [0,1,2,3]){
      const off=.75+i*1.5,x=side<2?b.x0+off:side===2?b.x0:b.x1,z=side>=2?b.z0+off:side?b.z0:b.z1;
      if(onBend(x,z,8.5))continue;
      kerb.setMatrixAt(count,new THREE.Matrix4().makeRotationY(side<2?0:Math.PI/2).setPosition(x,.19,z));
      kerb.setColorAt(count++,new THREE.Color(i%2?'#fffef2':color));
    }
  }
  // Batch markings by neighbourhood so the GPU can skip distant roads entirely.
  function batch(source,n){
    const bins=new Map(),m=new THREE.Matrix4(),color=new THREE.Color();
    for(let i=0;i<n;i++){
      source.getMatrixAt(i,m);
      const k=Math.floor(m.elements[12]/100)*16+Math.floor(m.elements[14]/100);
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(i);
    }
    for(const indices of bins.values()){
      const tile=new THREE.InstancedMesh(source.geometry,source.material,indices.length);
      indices.forEach((id,i)=>{
        source.getMatrixAt(id,m);tile.setMatrixAt(i,m);
        if(source.instanceColor){source.getColorAt(id,color);tile.setColorAt(i,color)}
      });
      tile.receiveShadow=true;tile.computeBoundingSphere();town.add(tile);
    }
  }
  batch(kerb,count);
  // Lane dashes and crossings.
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.05, 3), mat('#fff6d6', 0.6), 2600); let di = 0; const M = new THREE.Matrix4();
  for (const L of LINES) for (let k = -BOUND + 2; k < BOUND; k += 7) {
    if (LINES.some(m => Math.abs(m - k) < RW + 2)) continue;
    if(onBend(L,k))continue;
    M.makeTranslation(L, 0.03, k); dash.setMatrixAt(di++, M);
    M.makeRotationY(Math.PI / 2).setPosition(k, 0.03, L); dash.setMatrixAt(di++, M);
  }
  batch(dash,di);
  const zebra = new THREE.InstancedMesh(new THREE.BoxGeometry(2.65, 0.05, .69), mat('#ffffff', 0.6), LINES.length**2*44); let zi = 0;
  for (const X of LINES) for (const Z of LINES) for (const [dx, dz, rot] of [[RW + 2.5, 0, 0], [-RW - 2.5, 0, 0], [0, RW + 2.5, 1], [0, -RW - 2.5, 1]]) for (let k = -5; k <= 5; k++) {
    const x = X + dx + (rot ? k * 1.3 : 0), z = Z + dz + (rot ? 0 : k * 1.3);
    if(onBend(x,z,8.5))continue;
    if (Math.abs(x) > BOUND - 1 || Math.abs(z) > BOUND - 1) continue;
    if (rot) M.makeRotationY(Math.PI / 2).setPosition(x, 0.03, z); else M.makeTranslation(x, 0.03, z);
    zebra.setMatrixAt(zi++, M);
  }
  batch(zebra,zi);
  // Blocks: a curb, then lawn / plaza tiles / parking lot / courtyard.
  const lotTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#6b7282'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, 46); for (let x = 0; x < w; x += 32) g.fillRect(x, h - 46, 3, 46); }, true);
  const tileTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#efe4d0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2d3b8'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32); }, true);
  const portTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.fillRect(0, 60, w, 6); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, 0, 4, h); g.fillRect(0, 0, w, 4); }, true);
  const cropTex = tex(64, 64, (g, w, h) => { g.fillStyle = '#b7884f'; g.fillRect(0, 0, w, h); g.fillStyle = '#7cc15a'; for (let y = 0; y < h; y += 16) g.fillRect(0, y + 3, w, 9); g.fillStyle = '#9bd36e'; for (let y = 0; y < h; y += 16) for (let x = 2; x < w; x += 8) g.fillRect(x, y + 5, 4, 5); }, true);
  const trackTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#5bbf6a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9604a'; g.lineWidth = 42; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.38, h * 0.4, 0, 0, 7); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; for (const k of [-14, 0, 14]) { g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.38 + k, h * 0.4 + k, 0, 0, 7); g.stroke(); } g.strokeStyle = '#ffffff88'; g.lineWidth = 3; g.strokeRect(w * 0.3, h * 0.3, w * 0.4, h * 0.4); });
  const skateTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#c9c4bb'; g.fillRect(0, 0, w, h); const cs = ['#ff6b9a', '#3a7bff', '#ffd23f', '#7cf2a5', '#b46bff']; for (let k = 0; k < 14; k++) { g.fillStyle = cs[k % 5] + 'aa'; g.beginPath(); g.arc((k * 73) % w, (k * 41) % h, 14 + (k % 3) * 10, 0, 7); g.fill(); } g.strokeStyle = '#2b2b33'; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 200); g.quadraticCurveTo(128, 120, 226, 200); g.stroke(); });
  // A sandy beach all along the south coast.
  const ground=grounds(),pad=speedPad();
  for(const q of pads){const o=pad.clone();o.position.set(q.x,.11,q.z);o.rotation.y=q.side?Math.PI/2:0;town.add(o)}
  const sand = mesh(new THREE.PlaneGeometry(BOUND * 2 + 6, BOUND - LINES[LINES.length-1] - RW + 3), mat('#f1d9a6', 0.95), 0, 0.05, (BOUND + LINES[LINES.length-1] + RW) / 2 + 1.5, false); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; town.add(sand);
  for (const b of blocks) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    town.add(mesh(rbox(w, 0.3, d, 0.12), mat('#d9d4c8', 0.8), cx, 0.15, cz, false));
    let top;
    const rep = (tx, a, b2) => { const c = tx.clone(); c.needsUpdate = true; c.repeat.set(a, b2); return new THREE.MeshStandardMaterial({ map: c, roughness: 0.8 }); };
    if(b.area)top=ground[b.type];else if (b.type === 'park' || b.type === 'lake' || b.type === 'farm') top = mat(b.type === 'farm' ? '#9ccf6a' : '#86cf6a', 0.9);
    else if (b.type === 'plaza') top = rep(tileTex, w / 8, d / 8);
    else if (b.type === 'lot') top = rep(lotTex, w / 16, 1);
    else if (b.type === 'port') top = rep(portTex, w / 12, d / 12);
    else if (b.type === 'field') top = rep(cropTex, 1, d / 6);
    else if (b.type === 'beach') top = mat('#f1d9a6', 0.95);
    else if (b.type === 'stadium') top = new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.8 });
    else if (b.type === 'skate') top = rep(skateTex, 1, 1);
    else top = mat('#cfc9bb', 0.85);
    const s = mesh(new THREE.PlaneGeometry(w - 5, d - 5), top, cx, 0.31, cz, false); s.rotation.x = -Math.PI / 2; s.receiveShadow = true; town.add(s);
    if (b.type === 'park') for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 4 + (k * 7) % 12; town.add(mesh(new THREE.IcosahedronGeometry(0.9 + (k % 3) * 0.3, 0), mat(['#5bb36a', '#ff9ec7', '#ffd166'][k % 3], 0.7), cx + Math.cos(a) * r, 0.7, cz + Math.sin(a) * r)); }
  }
  const MAKE = { lodge:landmark,hangar:landmark,jet:landmark,house: building, container, barn, lifeguard, shack, stand: bleachers };
  for (const b of buildings) town.add((MAKE[b.kind] || building)(b));
  const spinners = [];
  for (const c of circles) {
    let o = landmark(c);
    if (c.kind === 'tree') { o = tree(); o.rotation.y = c.x; }
    if (c.kind === 'palm') { o = palm(); o.rotation.y = c.x * 3; }
    if (c.kind === 'fountain') o = fountain(c.r);
    if (c.kind === 'silo') o = silo(c.r);
    if (c.kind === 'windmill') { o = windmill(); o.rotation.y = -Math.PI / 4; spinners.push(o.userData.spin); }
    if (c.kind === 'lake') {
      o = new THREE.Group();
      o.add(mesh(new THREE.CylinderGeometry(c.r + 1.2, c.r + 1.6, 0.6, 40), mat('#d8c9a0', 0.9), 0, 0.3, 0, false));
      o.add(mesh(new THREE.CylinderGeometry(c.r, c.r, 0.5, 40), mat('#4fb2e8', 0.08, 0.15), 0, 0.42, 0, false));
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (let n = 0; n < 3; n++) o.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4 + n * 0.3, 4), mat('#5a8f3e'), Math.cos(a) * (c.r - 0.4) + n * 0.2, 1.1, Math.sin(a) * (c.r - 0.4))); }
      for (let k = 0; k < 4; k++) o.add(mesh(new THREE.CircleGeometry(1.4, 12).rotateX(-Math.PI / 2), mat('#5bb36a', 0.7), Math.cos(k * 1.7) * 6, 0.7, Math.sin(k * 1.7) * 6, false));
    }
    if (o) { o.position.set(c.x, 0.3, c.z); town.add(o); }
  }
  for (const d of deco) {
    if (d.kind === 'crane') town.add(crane(d));
    if (d.kind === 'scarecrow') { const o = scarecrow(); o.position.set(d.x, 0.3, d.z); town.add(o); }
    if (d.kind === 'pier') { const o = pier(); o.position.set(d.x, 0.3, d.z); town.add(o); }
    if (d.kind === 'track') for (const s of [-1, 1]) { const o = mesh(rbox(1.2, 6, 1.2, 0.3), mat('#ffffff', 0.5), d.x + s * (d.w / 2 - 6), 3.3, d.z + d.d / 2 - 8); town.add(o); o.add(mesh(new THREE.BoxGeometry(5, 3, 0.3), mat('#2b2b33', 0.4), 0, 4.5, 0)); }
  }
  for (const l of lamps) { const o = lamp(); o.position.set(l.x, 0.3, l.z); o.rotation.y = Math.atan2(-l.x, -l.z) + Math.PI / 2; town.add(o); }
  for (const r of ramps) town.add(ramp(r));
  // Distant islands and hills so the horizon is not empty.
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, r = 560 + (k % 3) * 40; town.add(mesh(new THREE.ConeGeometry(40 + (k % 4) * 12, 30 + (k % 3) * 14, 7), mat(k % 2 ? '#7cc19a' : '#93cfa8', 0.9), Math.cos(a) * r, 0, Math.sin(a) * r, false)); }

  // ---------- dynamic things ----------
  // Static scenery only has to be drawn within the camera and shadow radius.
  const scenery=town.children.filter(o=>!o.isInstancedMesh && Math.max(Math.abs(o.position.x),Math.abs(o.position.z))<BOUND && (o.position.x||o.position.z) && o!==sand);
  town.updateMatrixWorld(true);
  const dynamic=new Set([ride,...spinners.map(o=>o.parent)]);
  for(const root of scenery)if(!dynamic.has(root))root.traverse(o=>{o.matrixAutoUpdate=false});
  const closeTo=(p,x,z)=>Math.abs(p.x-x)<92 && Math.abs(p.z-z)<92;
  const duck=gear('duck');duck.scale.setScalar(1.55);
  const armor=mesh(new THREE.TorusGeometry(2.86,.16,6,28).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:'#c28cff'}),0,0,0,false);
  const ice=mesh(rbox(4.1,3.4,6,.55,1),new THREE.MeshBasicMaterial({color:'#31dfff',transparent:true,opacity:.54,depthWrite:false}),0,1.53,0,false);
  ice.add(new THREE.LineSegments(new THREE.EdgesGeometry(ice.geometry,32),new THREE.LineBasicMaterial({color:'#caffff'})));
  scene.add(duck,armor);
  const propObjs = new Map(), pickupObjs = new Map(), copObjs = new Map(), flying = [];
  const cars=new Map(),pool=[],stash=[];
  let S = null, player = null, puddleObjs = [];
  function bindRun(s, meta) {
    S = s;
    if (player) scene.remove(player);
    if(!cars.has(meta.car)){
    player = playerCar(meta.car, meta.paint); cars.set(meta.car,player);shadow(player);
    // Neon underglow in the car's own colour, and a bubble for the bathtub's shield.
    const gc = new THREE.Color(player.userData.glow);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: gc, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.scale.set(2.2, 1, 3.4); glow.position.y = 0.08; glow.renderOrder = 2; player.add(glow); player.userData.underglow = glow;
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(3.4, 28, 18), new THREE.MeshStandardMaterial({ color: '#bff0ff', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, emissive: '#6fd8ff', emissiveIntensity: 0.25, depthWrite: false }));
    bubble.position.y = 1.6; bubble.visible = false; player.add(bubble); player.userData.bubble = bubble;
    }
    player=cars.get(meta.car);player.userData.setPaint(meta.paint);scene.add(player);
    for (const [, o] of copObjs){scene.remove(o);pool.push(o)} copObjs.clear();
    for (const [, o] of pickupObjs){scene.remove(o);stash.push(o)} pickupObjs.clear();
    for (const q of s.props) { let o = propObjs.get(q.id); if (!o) { o = q.kind==='present'?landmark(q):['bale', 'umbrella', 'ball', 'crate', 'fence'].includes(q.kind) ? prop2(q.kind) : prop(q.kind); propObjs.set(q.id, o); scene.add(o); } o.position.set(q.x, 0.3, q.z); o.rotation.set(0, q.x * 3, 0); o.visible = true; }
    shake=steep=0;for(const q of [...sparks,...puffs])q.life=0; flying.length = 0;
    marks.count = 0; markN = 0;
    snap();
  }
  // Particles: sparks, smoke puffs, skid marks.
  const SP = 300, PF = 120, MK = 500;
  const sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ toneMapped: false }), SP); sparkMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SP * 3), 3); sparkMesh.frustumCulled = false; scene.add(sparkMesh);
  const puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }), PF); puffMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PF * 3), 3); puffMesh.frustumCulled = false; scene.add(puffMesh);
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2b2b33', transparent: true, opacity: 0.45, depthWrite: false }), MK); marks.count = 0; marks.frustumCulled = false; scene.add(marks); let markN = 0;
  const sparks = Array.from({ length: SP }, () => ({ life: 0, p: v3(), v: v3(), c: new THREE.Color() })), puffs = Array.from({ length: PF }, () => ({ life: 0, max: 1, p: v3(), v: v3(), s: 1, c: new THREE.Color() }));
  let si = 0, pi = 0; const Q = new THREE.Quaternion(), SC = v3(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const spark = (p, v, c, life = 0.5) => { const s = sparks[si = (si + 1) % SP]; s.life = life; s.p.copy(p); s.v.copy(v); s.c.set(c); };
  const puff = (p, v, size = 1, life = 1, c = '#ffffff') => { const s = puffs[pi = (pi + 1) % PF]; s.life = s.max = life; s.p.copy(p); s.v.copy(v); s.s = size; s.c.set(c); };
  function skid(x, z, a) { M.compose(v3(x, 0.06, z), Q.setFromAxisAngle(v3(0, 1, 0), a), SC.set(1, 1, 1)); marks.setMatrixAt(markN % MK, M); markN++; marks.count = Math.min(MK, markN); marks.instanceMatrix.needsUpdate = true; }

  function place(o, c) {
    o.position.set(c.x, c.h || 0, c.z);
    const slip = c.drift ? c.drift * -0.3 : 0;
    o.rotation.set(0, c.a + slip, 0);
    if (c.wrecked > 0) { o.rotation.z = Math.min(Math.PI * 0.9, (3 - c.wrecked) * 3); o.position.y = Math.sin(Math.min(1, (3 - c.wrecked) * 2) * Math.PI) * 2; }
    if (c.spin > 0) o.rotation.y += c.spin * 9;
    if (c.air) o.rotation.x = -Math.max(-0.4, Math.min(0.4, c.vh * 0.03));
    const sp = Math.hypot(c.vx, c.vz);
    for (const w of o.userData.wheels) w.rotation.x += sp * 0.02;
    o.userData.flame.visible = c.boost > 0;
  }
  function event(e) {
    if (!S) return;
    const p = S.player;
    switch (e.type) {
      case 'wreck': { const at = v3(e.x, 1.5, e.z); for (let k = 0; k < 18; k++) spark(at, v3((Math.random() - 0.5) * 16, 6 + Math.random() * 10, (Math.random() - 0.5) * 16), k % 2 ? '#ffd23f' : '#ff6a00', 0.8); for (let k = 0; k < 10; k++) puff(at.clone().add(v3(0, 1, 0)), v3((Math.random() - 0.5) * 4, 3 + Math.random() * 3, (Math.random() - 0.5) * 4), 1.6, 1.6, '#555561'); shake = Math.max(shake, Math.hypot(e.x - p.x, e.z - p.z) < 30 ? 0.8 : 0.3); break; }
      case 'bash': case 'copcrash': { const at = v3(e.x, 1.2, e.z); for (let k = 0; k < 10; k++) spark(at, v3((Math.random() - 0.5) * 10, 3 + Math.random() * 5, (Math.random() - 0.5) * 10), '#ffe066', 0.4); if (e.type === 'bash') shake = Math.max(shake, 0.6); break; }
      case 'wall': if (e.id === 0 || e.id === undefined) shake = Math.max(shake, 0.4); break;
      case 'hurt': if (e.why === 'cop') shake = Math.max(shake, 0.5); break;
      case 'smash': { const o = propObjs.get(e.id); if (o) flying.push({ o, v: v3(e.vx * 0.8 + (Math.random() - 0.5) * 4, 7 + e.sp * 0.25, e.vz * 0.8 + (Math.random() - 0.5) * 4), w: v3(Math.random() * 8, Math.random() * 8, Math.random() * 8), t: 1.4 }); if (e.kind === 'hydrant') for (let k = 0; k < 14; k++) spark(v3(e.x, 1, e.z), v3((Math.random() - 0.5) * 3, 12 + Math.random() * 5, (Math.random() - 0.5) * 3), '#8fdcff', 1.2); for (let k = 0; k < 4; k++) puff(v3(e.x, 0.8, e.z), v3((Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3), 0.9, 0.7, '#e9e4da'); break; }
      case 'shatter':case 'guard':case 'pad':
        for(let i=0;i<18;i++)spark(v3(e.x??p.x,.8,e.z??p.z),v3(Math.sin(i*4)*10,Math.random()*9,Math.cos(i*4)*10),e.type==='guard'?'#c08aff':'#42fffc',.6);
        break;
      case 'pickup': { for (let k = 0; k < 10; k++) spark(v3(e.x, 1.5, e.z), v3((Math.random() - 0.5) * 6, 4 + Math.random() * 4, (Math.random() - 0.5) * 6), ITEMS[e.kind]?.color || (e.kind === 'coin' ? '#ffd23f' : e.kind === 'nitro' ? '#5bb5ff' : '#7cf2a5'), 0.5); break; }
      case 'boost': for (let k = 0; k < 14; k++) spark(player.localToWorld(v3(0, 1, -2.5)), v3((Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8), TIER[e.tier], 0.45); break;
      case 'boing': for (let k = 0; k < 12; k++) spark(v3(e.x, 1.5, e.z), v3((Math.random() - 0.5) * 10, 4 + Math.random() * 4, (Math.random() - 0.5) * 10), '#bff0ff', 0.6); shake = Math.max(shake, 0.4); break;
      case 'skill': if (e.kind === 'emp') { for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; spark(v3(p.x, 1, p.z), v3(Math.cos(a) * 34, 2, Math.sin(a) * 34), k % 2 ? '#b46bff' : '#2bffd5', 0.9); } shake = 0.6; }
        if (e.kind === 'rocket') for (let k = 0; k < 16; k++) puff(v3(p.x, 0.6, p.z), v3((Math.random() - 0.5) * 6, 2, (Math.random() - 0.5) * 6), 1.3, 0.9, '#ffb36a');
        if (e.kind === 'shield' || e.kind === 'magnet') for (let k = 0; k < 20; k++) spark(v3(p.x, 2, p.z), v3((Math.random() - 0.5) * 8, 5 + Math.random() * 4, (Math.random() - 0.5) * 8), e.kind === 'shield' ? '#bff0ff' : '#ffd23f', 0.6);
        if (e.kind === 'horn') { for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; spark(v3(p.x, 1.2, p.z), v3(Math.cos(a) * 26, 1, Math.sin(a) * 26), '#ffd23f', 0.6); } shake = 0.5; } if (e.kind === 'bounce') for (let k = 0; k < 8; k++) puff(v3(p.x, 0.5, p.z), v3((Math.random() - 0.5) * 5, 1, (Math.random() - 0.5) * 5), 1.2, 0.8); break;
      case 'land': if (e.id === 0) { for (let k = 0; k < 6; k++) puff(v3(p.x, 0.5, p.z), v3((Math.random() - 0.5) * 6, 1, (Math.random() - 0.5) * 6), 1, 0.7); shake = Math.max(shake, 0.4); } break;
      case 'slip': { const c = S.cops.find(c => c.id === e.id); if (c) for (let k = 0; k < 6; k++) spark(v3(c.x, 0.6, c.z), v3((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6), '#ff9ec7', 0.6); break; }
    }
  }
  let shake = 0, steep = 0;
  const camPos = v3(0, 40, 60), camLook = v3(), heading = { a: Math.PI };
  function resize() { const w = canvas.clientWidth || 400, h = canvas.clientHeight || 580; inkSize(w,h);renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 58 : 48; camera.updateProjectionMatrix(); }
  // Fixed-direction camera (always looking north, a little tilted) so the joystick means the same
  // thing all the time. It leads toward where you are going so you can see what is coming.
  const lead = v3();
  function follow(dt, instant) {
    const p = S.player, sp = Math.hypot(p.vx, p.vz);
    let near=100;
    for(const c of S.cops)if(!c.wrecked)near=Math.min(near,Math.hypot(p.x-c.x,p.z-c.z));
    const danger=Math.max(0,1-near/45),ahead=.28-danger*.16;
    lead.lerp(v3(p.vx*ahead,0,p.vz*ahead-1.5).clampLength(0,7),instant?1:1-Math.exp(-dt*3.5));
    const tall=camera.aspect<.59?1.04:1;
    let back=(23+sp*.10+danger*4)*tall,up=(26+sp*.095+danger*5)*tall;
    const fx = p.x + lead.x, fz = p.z + lead.z;
    const top = tallestBetween(fx, fz + back, p.x, p.z);
    const needSteep = top > 0 ? 1 : 0;
    steep += (needSteep - steep) * (instant ? 1 : 1 - Math.exp(-dt * (needSteep ? 6 : 1.5)));
    back = back + (9 - back) * steep; up = up + (Math.max(up, top + 16) - up) * steep;
    const want = v3(fx, up, fz + back), look = v3(fx, 0, fz);
    const k = instant ? 1 : 1 - Math.exp(-dt * 5);
    camPos.lerp(want, k); camLook.lerp(look, instant ? 1 : 1 - Math.exp(-dt * 7));
    camera.position.copy(camPos);
    if (shake > 0) { shake = Math.max(0, shake - dt * 2); camera.position.add(v3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)); }
    camera.lookAt(camLook);
  }
  function snap() { if (S) { lead.set(0, 0, -3); follow(0, true); } }

  function take(pool,kind,make){
    const i=pool.findIndex(o=>o.name===kind);
    if(i!==-1)return pool.splice(i,1)[0];
    const o=make(kind);o.name=kind;return o;
  }
  function alerts(el){
    let n=0,dist=1e3;
    const p=S.player;
    for(const c of S.cops){
      if(c.wrecked)continue;
      const d=Math.hypot(c.x-p.x,c.z-p.z);dist=Math.min(dist,d);
      const a=v3(c.x,1.6,c.z).project(camera);
      if(d>105 || (a.z<1 && Math.abs(a.x)<.94 && Math.abs(a.y)<.91))continue;
      const x=c.x-p.x,y=c.z-p.z,w=canvas.clientWidth/2-19,h=canvas.clientHeight/2-104;
      const k=Math.min(w/(Math.abs(x)||.001),h/(Math.abs(y)||.001));
      const b=el.children[n++]||el.appendChild(document.createElement('i'));
      b.style.transform='translate('+Math.round(x*k)+'px,'+Math.round(y*k)+'px) rotate('+Math.atan2(y,x)+'rad)';
      b.classList.toggle('hot',d<36);
    }
    while(el.children.length>n)el.lastChild.remove();
    el.style.setProperty('--alarm',String(Math.max(0,1-dist/23)));
  }
  function draw(dt, now, mode) {
    ride.userData.tick(now);
    if (!S) return;
    const p = S.player;
    weather(p,now,S.area);
    place(player, p);
    for(const o of scenery)o.visible=closeTo(p,o.position.x,o.position.z);
    armor.visible=S.armor;
    armor.position.set(p.x,player.position.y+.65,p.z);
    duck.visible=!!S.decoy;
    if(S.decoy){duck.position.set(S.decoy.x,.42+.3*Math.sin(now*7),S.decoy.z);duck.rotation.y=now*3}
    const u = player.userData;
    for (const sp of u.spin) { if (sp.ax === 'y') sp.o.rotation.y += dt * sp.sp; else if (sp.ax === 'bob') sp.o.position.y += Math.sin(now * sp.sp) * 0.004; else if (sp.ax === 'wave') sp.o.rotation.y = Math.sin(now * sp.sp) * 0.5; }
    u.underglow.material.opacity = 0.4 + Math.sin(now * 4) * 0.12 + (p.boost > 0 ? 0.3 : 0);
    u.bubble.visible = p.shield > 0; if (p.shield > 0) { u.bubble.scale.setScalar(1 + Math.sin(now * 8) * 0.04); u.bubble.rotation.y += dt; }
    if(p.dash>0 && Math.random()<.7)for(let i=0;i<4;i++)spark(player.localToWorld(v3(Math.random()*3-1.5,.48,-1.8)),v3(Math.random()*5-2.5,5,1),i%2?'#3cdc44':'#c2ec33',.52);
    if(p.spec.skill==='bounce' && p.air && p.h>1)for(let i=0;i<2;i++)spark(v3(p.x,p.h,p.z),v3(Math.random()*3,1,Math.random()*3),'#ffbb11',.2);
    if (S.magnet > 0 && Math.random() < 0.5) { const a = Math.random() * Math.PI * 2; spark(v3(p.x + Math.cos(a) * 14, 1, p.z + Math.sin(a) * 14), v3(-Math.cos(a) * 20, 1, -Math.sin(a) * 20), '#ffd23f', 0.6); }
    for (const sp of spinners) sp.rotation.z += dt * 1.5;
    if (p.drift && !p.air && Math.random() < 0.8) for (const s of [-1, 1]) { const w = player.localToWorld(v3(s * 1.1, 0, -1.4)); skid(w.x, w.z, p.a); }
    if (p.drift && Math.random() < 0.5) for (const s of [-1, 1]) spark(player.localToWorld(v3(s * 1.1, 0.3, -1.6)), v3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3), TIER[p.tier], 0.3);
    if (p.hp < p.maxHp * 0.35 && Math.random() < 0.3) puff(player.localToWorld(v3(0, 2, 1.5)), v3(0, 2, 0), 0.7, 1, '#6b6b75');
    if (p.boost > 0 && Math.random() < 0.6) spark(player.localToWorld(v3(0, 1, -2.8)), v3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2), Math.random() < 0.5 ? '#ffd23f' : '#ff7a1f', 0.3);
    // Police.
    const seen = new Set();
    for (const c of S.cops) {
      seen.add(c.id);
      let o = copObjs.get(c.id); if (!o) { o = take(pool,c.kind,k=>beacon(copCar(k))); copObjs.set(c.id, o); scene.add(o); }
      place(o, c);
      if(!o.userData.ice){o.userData.ice=ice.clone();o.add(o.userData.ice)}
      o.userData.ice.visible=c.frozen>0&&!c.wrecked;
      const on = Math.sin(now * 14 + c.id) > 0;
      const dead = c.wrecked || c.stun > 0;
      o.userData.flash(on?1:-1,dead);
      if(c.spin>0){skid(c.x,c.z,c.a+c.spin*9);if(Math.random()<.4)puff(v3(c.x,.6,c.z),v3(0,2,0),1,.55,'#ffb6dd')}
      if (c.stun > 0 && Math.random() < 0.3) spark(v3(c.x, 2.5, c.z), v3((Math.random() - 0.5) * 3, 2, (Math.random() - 0.5) * 3), '#2bffd5', 0.4);
      if (c.wrecked > 0 && Math.random() < 0.5) puff(v3(c.x, 1.5, c.z), v3((Math.random() - 0.5), 3, (Math.random() - 0.5)), 1.2, 1.4, Math.random() < 0.3 ? '#ff8a3d' : '#4a4a55');
      if (c.drift && Math.random() < 0.5) { const w = o.localToWorld(v3(1, 0, -1.4)); skid(w.x, w.z, c.a); }
    }
    for (const [id, o] of copObjs) if (!seen.has(id)) { scene.remove(o);pool.push(o); copObjs.delete(id); }
    // Props: fly off when hit, come back later.
    for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.t -= dt; f.v.y -= 30 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.x += f.w.x * dt; f.o.rotation.z += f.w.z * dt; if (f.t <= 0) { f.o.visible = false; flying.splice(i, 1); } }
    for (const q of S.props) { const o = propObjs.get(q.id); if(q.down<=0&&!closeTo(p,q.x,q.z)){o.visible=false;continue} if (o && q.down <= 0 && !o.visible) { o.visible = true; o.position.set(q.x, 0.3, q.z); o.rotation.set(0, q.x * 3, 0); } }
    // Pickups.
    const live = new Set();
    for (const q of S.pickups) { if(!closeTo(p,q.x,q.z))continue;live.add(q); let o = pickupObjs.get(q); if (!o) { o = take(stash,q.kind,gear); pickupObjs.set(q, o); scene.add(o); } o.position.set(q.x, 0.3 + Math.sin(now * 3 + q.x) * 0.25, q.z); o.rotation.y = now * 2.5; }
    for (const [q, o] of pickupObjs) if (!live.has(q)) { scene.remove(o);stash.push(o); pickupObjs.delete(q); }
    // Ice cream puddles.
    while (puddleObjs.length < S.puddles.length) {const o=spill();scene.add(o);puddleObjs.push(o)}
    puddleObjs.forEach((o, i) => { const q = S.puddles[i]; o.visible = !!q; if (q) { o.position.set(q.x, 0.08, q.z); o.scale.setScalar(Math.min(1, q.t / 1.5,(9-q.t)*6)*(1+.035*Math.sin(q.t*10))); } });
    // Particles.
    for (let i = 0; i < SP; i++) { const s = sparks[i]; if (s.life > 0) { s.life -= dt; s.v.y -= 22 * dt; s.p.addScaledVector(s.v, dt); M.compose(s.p, Q.identity(), SC.setScalar(Math.max(0.1, Math.min(1.5, s.life * 3)))); sparkMesh.setMatrixAt(i, M); sparkMesh.setColorAt(i, s.c); } else sparkMesh.setMatrixAt(i, hide); }
    sparkMesh.instanceMatrix.needsUpdate = true; sparkMesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < PF; i++) { const s = puffs[i]; if (s.life > 0) { s.life -= dt; s.p.addScaledVector(s.v, dt); const k = 1 - s.life / s.max; M.compose(s.p, Q.identity(), SC.setScalar(s.s * (0.5 + k * 1.5))); puffMesh.setMatrixAt(i, M); puffMesh.setColorAt(i, s.c); } else puffMesh.setMatrixAt(i, hide); }
    puffMesh.instanceMatrix.needsUpdate = true; puffMesh.instanceColor.needsUpdate = true;
    // Camera and sun.
    follow(dt);
    sun.position.set(p.x + 40, 90, p.z + 30); sun.target.position.set(p.x, 0, p.z); sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  // ---------- garage turntable ----------
  const gScene = new THREE.Scene(); gScene.background = new THREE.Color('#d9f0ff');
  const gCam = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  gScene.add(new THREE.HemisphereLight('#ffffff', '#b8d4e6', 1.4));
  const gSun = new THREE.DirectionalLight('#fff3dc', 2.4); gSun.position.set(6, 12, 8); gSun.castShadow = true; gScene.add(gSun);
  const table = mesh(new THREE.CylinderGeometry(5, 5.4, 0.6, 48), mat('#ffffff', 0.45), 0, -0.3, 0); gScene.add(table);
  table.add(mesh(new THREE.TorusGeometry(5.05, 0.15, 8, 48).rotateX(Math.PI / 2), mat('#3a7bff', 0.4), 0, 0.3, 0, false));
  const garageCars = new Map();
  let gCar = null, gAngle = 0.7, gDrag = 0;
  return {
    screenPoint(x,z){
      const p=v3(x,2.5,z).project(camera);
      return p.z<1 && Math.abs(p.x)<.82 && p.y<.6 && p.y>-.78 ? [(p.x+1)*50,(1-p.y)*50] : null;
    },
    renderer, camera, resize, bindRun, draw, event, snap, alerts,preview:intro.choose,title:(dt,t)=>intro.draw(dt,t,camera.aspect),
    setQuality(q) { renderer.setPixelRatio([1.1,1.55,2][q]); const size = q === 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } resize(); },
    garageCar(id, paint) {
      if (!garageCars.has(id)) garageCars.set(id, playerCar(id, paint));
      const next = garageCars.get(id);
      if (next !== gCar) {
        if (gCar) gScene.remove(gCar);
        gCar = next;
        gScene.add(gCar);
      }
      gCar.userData.setPaint(paint);
      gScene.environment = scene.environment;
      gScene.environmentIntensity = 0.5;
    },
    drawGarage(dt) {
      gAngle += dt * 0.5 + gDrag; gDrag *= 0.9; if (gCar) gCar.rotation.y = gAngle;
      const w = canvas.clientWidth || 400, h = canvas.clientHeight || 580; gCam.aspect = w / h; gCam.fov = w / h < 0.8 ? 46 : 36; gCam.updateProjectionMatrix();
      gCam.position.set(0, 8, gCar===garageCars.get("icecream")?23:17.5); gCam.lookAt(0, -1.7, 0); renderer.render(gScene, gCam);
    },
    spinGarage(dx) { gDrag += dx * 0.0025; }
  };
}
