// 玩具近景：窗边的小木桌 + 一双猫爪；九种材质各自在 materials.mjs 里
import { T, add, group, geo, mat, canvasTex, damp, clamp, rand, fitDistance, speckle, dotTexture } from './kit.mjs?v=2.2.0';
import { MATERIALS } from './materials.mjs?v=2.2.0';

const ORANGE = '#f39a4a', CREAM = '#fff1d8';

function envMap(renderer) {
  // 一个暖色小房间当反射环境：让软泥、气泡、彩球有真实的高光
  const s = new T.Scene();
  const sky = new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, map: canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff6e6'); gr.addColorStop(.5, '#f3dcc0'); gr.addColorStop(1, '#a88466'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }) }));
  s.add(sky);
  const win = new T.Mesh(new T.PlaneGeometry(9, 7), new T.MeshBasicMaterial({ color: new T.Color(3.2, 2.9, 2.4) }));
  win.position.set(-6, 7, -12); win.lookAt(0, 0, 0); s.add(win);
  const win2 = new T.Mesh(new T.PlaneGeometry(5, 3), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.8) }));
  win2.position.set(10, 6, 6); win2.lookAt(0, 0, 0); s.add(win2);
  const pm = new T.PMREMGenerator(renderer); const rt = pm.fromScene(s, .04); pm.dispose();
  return rt.texture;
}

function backdrop() {
  // 背后虚化的房间：窗户的亮光 + 光斑
  return canvasTex(1024, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f7e6cf'); gr.addColorStop(1, '#efd2ad'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.filter = 'blur(28px)';
    g.fillStyle = '#fff8e6'; g.fillRect(w * .12, h * .08, w * .34, h * .62);
    g.fillStyle = '#cfe6f2'; g.fillRect(w * .15, h * .12, w * .28, h * .3);
    g.fillStyle = '#b9dcae'; g.fillRect(w * .15, h * .4, w * .28, h * .16);
    g.fillStyle = '#f4b6c3'; g.fillRect(w * .05, h * .05, w * .07, h * .75); g.fillRect(w * .46, h * .05, w * .07, h * .75);
    g.fillStyle = '#e9a7a4'; g.fillRect(w * .62, h * .48, w * .36, h * .3);
    g.fillStyle = '#7fbb7a'; g.beginPath(); g.arc(w * .9, h * .38, 70, 0, 7); g.fill();
    g.filter = 'none';
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h * .8, r = 10 + Math.random() * 34; const b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, 'rgba(255,240,205,.55)'); b.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
}
function woodTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d6a167'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? 'rgba(255,230,190,.18)' : 'rgba(150,95,45,.08)'; g.fillRect(0, i * h / 5, w, h / 5); g.fillStyle = 'rgba(120,70,30,.35)'; g.fillRect(0, i * h / 5, w, 3); }
    for (let k = 0; k < 160; k++) { g.strokeStyle = `rgba(140,85,40,${.04 + Math.random() * .08})`; g.lineWidth = 1 + Math.random() * 2.5; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * .01 + k) * 6); g.stroke(); }
    speckle(g, w, h, 2500, ['#8b5a2b', '#fff0d6'], .5, 1.4, .15);
  });
}

// —— 猫爪 ——
function stripeTex() {
  return geo('armTex', () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = ORANGE; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dc7a33'; for (let i = 0; i < 4; i++) { g.globalAlpha = .7; g.beginPath(); g.ellipse(w * .5, 30 + i * 60, w * .26, 9, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }));
}
function makePaw(parent, side) {
  const sheen = { roughness: .9, sheen: .6, sheenColor: new T.Color('#ffc890'), sheenRoughness: .8 };
  const fur = new T.MeshPhysicalMaterial({ color: '#ffffff', map: stripeTex(), side: T.DoubleSide, ...sheen });
  const furPlain = new T.MeshPhysicalMaterial({ color: ORANGE, ...sheen });
  const cream = new T.MeshPhysicalMaterial({ color: '#ffe9c8', roughness: .9, sheen: .5, sheenColor: new T.Color('#ffffff'), sheenRoughness: .7 });
  const arm = add(parent, geo('arm', () => new T.CylinderGeometry(.17, .22, 1, 24, 1, true).translate(0, .5, 0)), fur, 0, 0, 0);
  const paw = group(parent); const pawIn = group(paw); pawIn.scale.setScalar(1.45);
  const base = add(pawIn, geo('pawBase', () => new T.SphereGeometry(1, 28, 20)), furPlain); base.scale.set(.25, .18, .28);
  const front = add(pawIn, geo('pawBase', () => new T.SphereGeometry(1, 28, 20)), cream, 0, .01, .13); front.scale.set(.24, .15, .19);
  const toes = [];
  for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .4; const t2 = add(pawIn, geo('toe', () => new T.SphereGeometry(1, 18, 12)), cream, Math.sin(a) * .17, .05 - Math.abs(i - 1.5) * .02, .2 + Math.cos(a) * .06); t2.scale.set(.075, .07, .08); toes.push(t2); }
  // 指缝的浅线
  for (let i = 0; i < 3; i++) { const a = (i - 1) * .4; const ln = add(pawIn, geo('toeGap', () => new T.BoxGeometry(.008, .02, .1)), mat('#e8c9a0'), Math.sin(a) * .17, .09, .22, false); ln.rotation.y = a; }
  const claws = [];
  for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .42; const c = add(pawIn, geo('claw', () => new T.ConeGeometry(.026, .13, 8).rotateX(Math.PI / 2 + .55)), mat('#fffaf2', { roughness: .3 }), Math.sin(a) * .21, -.08, Math.cos(a) * .27 + .07); c.scale.setScalar(.01); claws.push(c); }
  return { arm, paw, claws, toes, side, pos: new T.Vector3(side * 1.1, 1, 2.2), press: 0, lift: 0 };
}

export function makeCloseup(renderer, sound, hooks) {
  const scene = new T.Scene();
  scene.background = new T.Color('#f3e2c9');
  scene.environment = envMap(renderer); scene.environmentIntensity = .38;
  const camera = new T.PerspectiveCamera(34, 1, .05, 60);
  const hemiL = new T.HemisphereLight('#fff2e0', '#b88b62', .62); hemiL.layers.enable(1); scene.add(hemiL);
  const key = new T.DirectionalLight('#ffe0b0', 2.5); key.position.set(-4, 9, -3); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 25 }); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 4;
  key.layers.enable(1); key.shadow.camera.layers.enable(1); scene.add(key);
  const rim = new T.DirectionalLight('#d9e4ff', .45); rim.position.set(5, 4, 6); rim.layers.enable(1); scene.add(rim);
  const back = add(scene, new T.PlaneGeometry(30, 18), new T.MeshBasicMaterial({ map: backdrop(), toneMapped: false }), 0, 5, -9, false); back.receiveShadow = false;
  const table = add(scene, new T.PlaneGeometry(14, 11), new T.MeshStandardMaterial({ map: woodTex(), roughness: .55, envMapIntensity: .4 }), 0, 0, 0, false);
  table.rotation.x = -Math.PI / 2;
  const spot = add(scene, new T.PlaneGeometry(9, 6), new T.MeshBasicMaterial({ map: dotTexture(128, .2), transparent: true, opacity: .18, color: '#fff0c8', blending: T.AdditiveBlending, depthWrite: false }), -1.5, .005, -1.5, false);
  spot.rotation.x = -Math.PI / 2;

  // 桌上的小摆件：毛线球、马克杯、小饼干
  const props = group(scene);
  { const yarn = add(props, geo('pYarn', () => new T.SphereGeometry(.34, 28, 20)), new T.MeshStandardMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#9cc9e6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 3; for (let i = -8; i < 30; i++) { g.beginPath(); g.moveTo(i * 12, 0); g.lineTo(i * 12 + 50, h); g.stroke(); } g.strokeStyle = 'rgba(60,110,150,.3)'; for (let i = -8; i < 30; i++) { g.beginPath(); g.moveTo(i * 12 + 5, h); g.lineTo(i * 12 + 60, 0); g.stroke(); } }), roughness: 1 }), -3.1, .34, -2.4);
    const th = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-2.85, .05, -2.2), new T.Vector3(-2.4, .01, -1.6), new T.Vector3(-2.8, .01, -1.0), new T.Vector3(-2.3, .01, -.4)]), 30, .018, 6), mat('#9cc9e6')); th.castShadow = true; props.add(th);
    const mug = group(props, 3.0, 0, -2.3);
    add(mug, geo('pMug', () => new T.CylinderGeometry(.3, .27, .62, 32)), mat('#fff6ea', { roughness: .4 }), 0, .31, 0);
    add(mug, geo('pMugT', () => new T.CircleGeometry(.27, 32).rotateX(-Math.PI / 2)), mat('#a8663d', { roughness: .2 }), 0, .56, 0, false);
    add(mug, geo('pMugH', () => new T.TorusGeometry(.14, .045, 10, 20)), mat('#fff6ea', { roughness: .4 }), .3, .32, 0);
    add(mug, geo('pMugB', () => new T.TorusGeometry(.3, .03, 8, 32).rotateX(Math.PI / 2)), mat('#f4a7b4'), 0, .45, 0);
    const plate = group(props, 3.3, 0, -.6);
    add(plate, geo('pPlate', () => new T.CylinderGeometry(.45, .38, .05, 32)), mat('#fdf6ee', { roughness: .4 }), 0, .03, 0);
    for (const [x, z, c] of [[-.12, .05, '#e7b26f'], [.14, -.06, '#d99a59'], [.02, .18, '#e7b26f']]) { const ck = add(plate, geo('pCookie', () => new T.CylinderGeometry(.16, .16, .05, 20)), mat(c, { roughness: .9 }), x, .08, z); ck.rotation.set(.1, 0, .15); add(plate, geo('pChip', () => new T.SphereGeometry(.025, 6, 4)), mat('#5b3a2a'), x + .04, .11, z); }
  }
  const stage = group(scene);
  const pawsRoot = group(scene);
  const paws = [makePaw(pawsRoot, -1), makePaw(pawsRoot, 1)];
  pawsRoot.traverse(o => o.layers.set(1));   // 猫爪在第 1 层：投影照常，但最后单独画在最上面

  // —— 粒子：碎屑、皂屑、沙粒、粉笔灰 ——
  const parts = [];
  function spawn(mesh, p, v, opt = {}) {
    mesh.position.copy(p); mesh.castShadow = opt.shadow ?? true; scene.add(mesh);
    if (mesh.material) mesh.material.userData.o0 = mesh.material.opacity;
    parts.push({ m: mesh, v: v.clone(), spin: opt.spin || new T.Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), life: opt.life ?? 6, g: opt.g ?? 9, floor: opt.floor ?? 0, rest: false, fade: opt.fade ?? 1.2, drag: opt.drag ?? .4, grow: opt.grow || 0 });
    if (parts.length > 260) { const o = parts.shift(); scene.remove(o.m); }
  }
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt;
      if (!p.rest) {
        p.v.y -= p.g * dt; p.v.multiplyScalar(1 - p.drag * dt); p.m.position.addScaledVector(p.v, dt);
        p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt; p.m.rotation.z += p.spin.z * dt;
        const fl = typeof p.floor === 'function' ? p.floor(p.m.position) : p.floor;
        if (p.m.position.y < fl) { p.m.position.y = fl; if (Math.abs(p.v.y) < 1.2 || p.g < 1) { p.rest = true; } else { p.v.y *= -.25; p.v.x *= .5; p.v.z *= .5; p.spin.multiplyScalar(.4); } }
      }
      if (p.grow) p.m.scale.multiplyScalar(1 + p.grow * dt);
      if (p.life < p.fade) { const m = p.m.material; if (m) { m.transparent = true; m.opacity = Math.max(0, p.life / p.fade) * (m.userData.o0 ?? 1); } }
      if (p.life <= 0) { scene.remove(p.m); parts.splice(i, 1); }
    }
  }
  function clearParts() { for (const p of parts) scene.remove(p.m); parts.length = 0; }

  // —— 当前材质 ——
  let M = null, kind = null, W = 1, H = 1;
  const ctx = {
    scene, stage, camera, sound, spawn, renderer,
    purr: (n, p) => { const s = p ? toScreen(p) : [W / 2, H / 2]; hooks.purr(n, s[0], s[1]); },
    heart: (p, ch) => { const s = toScreen(p); hooks.heart(s[0], s[1], ch); },
    say: t => hooks.say(t),
    shake: v => { camS.shake = v; },
  };
  function toScreen(p) { const v = p.clone().project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  const camS = { pos: new T.Vector3(0, 6, 5), look: new T.Vector3(0, 0, 0), shake: 0 };
  function frame() {
    if (!M) return;
    const c = M.cam; const dir = new T.Vector3(...c.dir).normalize(), look = new T.Vector3(...c.look);
    const portrait = H > W * 1.05;
    camera.fov = portrait ? 40 : 32; camera.aspect = W / H; camera.updateProjectionMatrix();
    const pts = c.pts.map(p => new T.Vector3(...p));
    const d = fitDistance(camera, look, dir, pts, { mx: portrait ? .03 : .12, top: (portrait ? 84 : 80) / H, bottom: (portrait ? 120 : 96) / H });
    camS.pos.copy(look).addScaledVector(dir, d); camS.look.copy(look);
    camera.position.copy(camS.pos); camera.lookAt(camS.look);
  }

  // —— 输入 ——
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const P = { down: false, id: null, x: 0, y: 0, hit: null, t0: 0, moved: 0, side: 1, speed: 0 };
  function raycast(x, y) {
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(M.surfaces, false)[0] || null;
  }
  let hoverHit = null, hoverSide = 1;
  function pointer(type, x, y, e) {
    if (!M) return;
    if (type === 'down') {
      if (P.down) return;
      P.down = true; P.id = e.pointerId; P.x = x; P.y = y; P.t0 = performance.now(); P.moved = 0;
      P.side = x < W / 2 ? -1 : 1; P.hit = raycast(x, y); P.speed = 0;
      M.down?.(P.hit); sound.setPlaying(true);
    } else if (type === 'move') {
      if (P.down && e.pointerId !== P.id) return;
      P.moved += Math.hypot(x - P.x, y - P.y); P.x = x; P.y = y;
      if (!P.down && e.pointerType === 'mouse') { hoverHit = raycast(x, y); hoverSide = x < W / 2 ? -1 : 1; }
    } else if (type === 'up') {
      if (e.pointerId !== P.id) return;
      const tap = P.moved < 12 && performance.now() - P.t0 < 350;
      const h = raycast(x, y) || P.hit;
      if (tap && h) M.tap?.(h);
      M.up?.(h); P.down = false; P.hit = null; sound.rubStop(); sound.setPlaying(false);
      if (e.pointerType !== 'mouse') hoverHit = null;
    }
  }

  // —— 进度、完成、换新 ——
  let finishing = 0, purrAcc = 0, heartT = 0;
  function checkDone() {
    const p = M.progress(); hooks.progress(p);
    if (!finishing && p >= (M.threshold ?? 1)) {
      finishing = M.finishTime ?? 1.4; M.finish?.(); sound.ev.renew(); hooks.complete(kind);
      ctx.purr(10, new T.Vector3(0, .8, 0)); ctx.heart(new T.Vector3(0, 1.2, 0), '✨');
      hooks.say(M.doneText || '好舒服呀');
    }
  }
  function renew(manual) {
    if (!M) return;
    if (manual) { sound.ev.renew(); ctx.purr(2); }
    M.reset(); clearParts(); hooks.progress(M.progress()); finishing = 0;
  }
  function update(dt, t) {
    if (!M) return;
    if (P.down) {
      const h = raycast(P.x, P.y);
      if (h) {
        const prevP = P.hit?.point;
        const dist = prevP ? h.point.distanceTo(prevP) : 0;
        P.speed = damp(P.speed, dist / Math.max(dt, .001), 14, dt);
        if (prevP && dist > .0008 && dist < 1.2) M.stroke(P.hit, h, P.speed, dt);
        else M.hold?.(h, dt);
        P.hit = h;
        const amt = clamp(P.speed / 4, 0, 1);
        sound.rub(kind, amt);
        purrAcc += amt * dt * (M.purrRate ?? 1.4);
        if (purrAcc > .6) { hooks.purr(purrAcc); purrAcc = 0; }
        heartT -= dt; if (amt > .25 && heartT < 0) { heartT = 1 + Math.random() * .8; ctx.heart(h.point.clone().add(new T.Vector3(0, .5, 0))); }
      } else { P.speed = damp(P.speed, 0, 10, dt); sound.rub(kind, 0); }
    }
    M.update(dt, t);
    if (finishing > 0) { finishing -= dt; if (finishing <= 0) renew(false); }
    else if (P.down || M.alwaysCheck) checkDone();
    updateParts(dt);
    updatePaws(dt, t);
    camera.position.copy(camS.pos); if (camS.shake > 0) { camS.shake -= dt; camera.position.x += Math.sin(t * 60) * camS.shake * .03; }
    camera.lookAt(camS.look);
  }

  // 爪子：按住的那只伸到手指下；另一只歇在画面下方
  const ndcV = new T.Vector3(), shoulderY = .75;
  const up = new T.Vector3(0, 1, 0), right = new T.Vector3(), down = new T.Vector3(), fwd = new T.Vector3();
  function updatePaws(dt, t) {
    camera.getWorldDirection(fwd); right.crossVectors(fwd, up).normalize(); down.crossVectors(right, fwd).multiplyScalar(-1);
    const flatF = fwd.clone().setY(0).normalize();
    for (const pw of paws) {
      const mine = P.down ? P.side === pw.side : hoverSide === pw.side;
      const hit = mine ? (P.down ? P.hit : hoverHit) : null;
      let target;
      if (hit) {
        const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : up;
        const pressing = P.down && mine;
        pw.press = damp(pw.press, pressing ? 1 : 0, 18, dt);
        target = hit.point.clone().addScaledVector(n, (M.pawOffset ?? .12) + .1 + (1 - pw.press) * .45);
      } else {
        pw.press = damp(pw.press, 0, 10, dt);
        target = camS.look.clone().addScaledVector(right, pw.side * (M.restSpread ?? 1.3)).addScaledVector(flatF, -(M.restBack ?? 1.5));
        target.y = (M.restY ?? .7) + Math.sin(t * 1.6 + pw.side) * .03;
      }
      const k = hit ? 20 : 8;
      pw.pos.x = damp(pw.pos.x, target.x, k, dt); pw.pos.y = damp(pw.pos.y, target.y, k, dt); pw.pos.z = damp(pw.pos.z, target.z, k, dt);
      pw.paw.position.copy(pw.pos);
      const sq = 1 - pw.press * .14; pw.paw.scale.set(1 + pw.press * .07, sq, 1 + pw.press * .07);
      // 肩膀在画面下方外面
      ndcV.set(pw.side * .42, -1.25, .5).unproject(camera); const rd = ndcV.sub(camera.position).normalize();
      const shoulder = camera.position.clone().addScaledVector(rd, (shoulderY - camera.position.y) / rd.y);
      const dir = pw.pos.clone().sub(shoulder); const len = dir.length();
      pw.arm.position.copy(shoulder); pw.arm.scale.set(1, Math.max(.1, len - .1), 1); pw.arm.quaternion.setFromUnitVectors(up, dir.normalize());
      const flat = dir.clone().setY(0).normalize();
      pw.paw.rotation.set(0, Math.atan2(flat.x, flat.z), 0); pw.paw.rotateX(-.12 - pw.press * .08);
      const claw = (M.claws && P.down && mine) ? 1 : 0;
      pw.lift = damp(pw.lift, claw, 12, dt);
      for (const c of pw.claws) c.scale.setScalar(.01 + pw.lift * .99);
    }
  }

  function enter(k) {
    if (M) exit();
    kind = k; M = MATERIALS[k](ctx); finishing = 0;
    frame(); hooks.progress(M.progress());
    for (const pw of paws) { pw.pos.copy(camS.look).add(new T.Vector3(pw.side * 1.4, 2.5, 2.5)); }
  }
  function exit() { if (!M) return; M.dispose?.(); stage.clear(); clearParts(); M = null; P.down = false; sound.rubStop(); sound.setPlaying(false); }
  function resize(w, h) { W = w; H = h; frame(); }
  // 两遍渲染：先画桌子和材质，再清掉深度单独画猫爪
  function render(renderer) {
    camera.layers.set(0); renderer.render(scene, camera);
    const ac = renderer.autoClear, bg = scene.background, su = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; scene.background = null; renderer.shadowMap.autoUpdate = false;
    renderer.clearDepth(); camera.layers.set(1); renderer.render(scene, camera);
    renderer.autoClear = ac; scene.background = bg; renderer.shadowMap.autoUpdate = su; camera.layers.set(0);
  }
  return { scene, camera, render, enter, exit, resize, update, pointer, renew: () => renew(true), get kind() { return kind; }, get M() { return M; }, toScreen, paws, P };
}
