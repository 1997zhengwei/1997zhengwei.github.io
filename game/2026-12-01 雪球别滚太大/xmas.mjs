// 圣诞道具与 8 段通关庆祝动画。所有模型都用 scene.mjs 传进来的小工具（kit）现场拼出来。
const TAU = Math.PI * 2;
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const pop = x => { x = Math.min(1, Math.max(0, x)); return x < .7 ? ease(x / .7) * 1.12 : 1.12 - .12 * ease((x - .7) / .3); };

// —— 驯鹿：棕色身子、浅色肚皮、鹿角、红鼻子 ——
export function reindeer(kit, parent, x, z, angle, s = 1, rudolph = false) {
  const {add, group, rod, bead, ball, peg, cone} = kit;
  const deer = group(parent, x, 0, z); deer.rotation.y = angle; deer.scale.setScalar(s);
  const fur = 0x9a5a35, pale = 0xe9c9a0, dark = 0x5b3424;
  add(deer, ball, fur, 0, .72, 0, .32, .27, .52);
  add(deer, ball, pale, 0, .62, .05, .24, .18, .38);
  const neck = rod(deer, fur, [0, .82, .38], [0, 1.12, .55], .1);
  const head = group(deer, 0, 1.18, .62);
  add(head, ball, fur, 0, 0, 0, .17, .16, .2);
  add(head, ball, pale, 0, -.05, .17, .1, .08, .11);
  bead(head, rudolph ? 0xff3b3b : dark, 0, -.02, .27, rudolph ? .06 : .045).material = kit.material(rudolph ? 0xff3b3b : dark, rudolph ? 1.4 : 0);
  for (const sd of [-1, 1]) {
    bead(head, 0x1d2233, sd * .085, .05, .14, .03);
    const ear = add(head, ball, fur, sd * .16, .07, -.04, .09, .04, .05); ear.rotation.z = sd * .5;
    rod(head, 0xd9b27c, [sd * .07, .12, -.03], [sd * .2, .38, -.08], .025);
    rod(head, 0xd9b27c, [sd * .2, .38, -.08], [sd * .3, .5, -.02], .022);
    rod(head, 0xd9b27c, [sd * .15, .27, -.06], [sd * .27, .32, .05], .02);
    rod(head, 0xd9b27c, [sd * .2, .38, -.08], [sd * .14, .52, -.14], .02);
  }
  const legs = [];
  for (const [lx, lz] of [[-.16, .3], [.16, .3], [-.16, -.3], [.16, -.3]]) {
    const leg = group(deer, lx, .58, lz);
    rod(leg, fur, [0, 0, 0], [0, -.48, 0], .055);
    add(leg, peg, dark, 0, -.5, 0, .065, .07, .065);
    legs.push(leg);
  }
  add(deer, ball, 0xffffff, 0, .84, -.5, .07, .07, .06);
  add(deer, peg, 0xc83c44, 0, .9, .3, .34, .06, .2).rotation.x = .3;
  bead(deer, kit.BRASS, 0, .86, .45, .06);
  deer.userData = {legs, head, neck};
  return deer;
}
// 驯鹿在跑：四条腿前后摆，头一点一点
export function gallop(deer, t, speed = 1) {
  const {legs, head} = deer.userData;
  legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 14 * speed + (i % 2 ? 0 : Math.PI) + (i > 1 ? .8 : 0)) * .55; });
  head.position.y = 1.18 + Math.sin(t * 14 * speed) * .03;
}
// 雪橇 + 两对驯鹿（领头的是红鼻子）
export function sleighTeam(kit, parent) {
  const team = kit.group(parent);
  kit.santaSleigh(team, 0, 0, Math.PI / 2);
  const santa = kit.group(team, 0, .5, -.25);
  kit.add(santa, kit.ball, 0xd23c3c, 0, .34, 0, .32, .34, .3);
  kit.add(santa, kit.ball, 0xffe0c8, 0, .74, .02, .2, .19, .19);
  kit.add(santa, kit.ball, 0xffffff, 0, .62, .14, .17, .15, .1);
  kit.add(santa, kit.cone, 0xd23c3c, 0, .98, -.02, .18, .32, .18).rotation.x = -.35;
  kit.bead(santa, 0xffffff, 0, 1.1, -.14, .07);
  kit.add(santa, kit.peg, 0xffffff, 0, .87, 0, .21, .05, .21);
  const deer = [];
  for (const [i, dz] of [[0, 1.6], [1, 2.75]]) for (const sd of [-1, 1]) deer.push(reindeer(kit, team, sd * .36, dz, 0, .78, i === 1 && sd === 1));
  for (const sd of [-1, 1]) kit.rod(team, kit.BRASS, [sd * .3, .55, .55], [sd * .36, .82, 2.6], .018);
  team.userData = {deer};
  return team;
}
// 姜饼人
export function gingerMan(kit, parent, x, z, s = 1) {
  const {add, group, bead, rod, ball} = kit;
  const man = group(parent, x, 0, z); man.scale.setScalar(s);
  const body = group(man, 0, 0, 0);
  const cookie = 0xc07a3e, icing = 0xfff8ee;
  add(body, ball, cookie, 0, .62, 0, .3, .36, .14);
  add(body, ball, cookie, 0, 1.12, 0, .24, .23, .13);
  for (const sd of [-1, 1]) {
    rod(body, cookie, [sd * .2, .8, 0], [sd * .5, .62, 0], .1);
    rod(body, cookie, [sd * .13, .36, 0], [sd * .22, .06, 0], .11);
    bead(body, 0x2b1a14, sd * .08, 1.16, .12, .03);
    rod(body, icing, [sd * .44, .69, .08], [sd * .5, .58, .08], .02);
    rod(body, icing, [sd * .17, .14, .09], [sd * .27, .14, .09], .02);
  }
  for (let i = 0; i < 5; i++) { const a = Math.PI * (.15 + i * .175); bead(body, icing, Math.cos(a) * .11, 1.05 - Math.sin(a) * .04 - .02, .12, .016); }
  for (const [y, c] of [[.78, 0xe2474b], [.6, 0x3aa58f], [.42, 0xe2474b]]) bead(body, c, 0, y, .13, .045);
  man.userData = {body};
  return man;
}

// —— 通关庆祝：8 段，各 4.6 秒左右 ——
export const CELEBRATIONS = [
  {title: '圣诞树点亮了！', kind: 'tree'},
  {title: '姜饼人跳起舞来！', kind: 'ginger'},
  {title: '极光与驯鹿！', kind: 'aurora'},
  {title: '礼物从天而降！', kind: 'gifts'},
  {title: '风雪化成大雪花！', kind: 'flake'},
  {title: '钟声齐鸣！', kind: 'bells'},
  {title: '圣诞老人来送礼！', kind: 'santa'},
  {title: 'Merry Christmas!', kind: 'finale'},
];

export function makeCelebration(kit, scene, kind, ctx) {
  const {T, add, group, bead, rod, ball, peg, jewel, cone, plane, glowTex} = kit;
  const root = group(scene);
  const me = ctx.me;                  // {x,z} 玩家位置
  const sparks = [];                  // 自带的发光火花 {mesh,vx,vy,vz,life,ttl}
  const sparkMat = c => new T.MeshBasicMaterial({color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false});
  const halo = (parent, color, size, y = 0) => {
    const sp = new T.Sprite(new T.SpriteMaterial({map: glowTex, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending}));
    sp.scale.setScalar(size); sp.position.y = y; parent.add(sp); return sp;
  };
  function burstAt(x, y, z, colors, n = 36, speed = 5, ttl = 1.3, size = .09) {
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - u * u), v = speed * (.6 + Math.random() * .5);
      const mesh = new T.Mesh(ball, sparkMat(colors[i % colors.length]));
      mesh.position.set(x, y, z); mesh.scale.setScalar(size); root.add(mesh);
      sparks.push({mesh, vx: Math.cos(a) * r * v, vy: u * v + 1.2, vz: Math.sin(a) * r * v, life: 0, ttl: ttl * (.7 + Math.random() * .5)});
    }
  }
  const COLORS = [0xffd36b, 0xff6f61, 0x7fe3c4, 0xfff1c4, 0x8fb6ff, 0xff9ee0];
  let step = () => {};
  const at = (x, z) => [x, z];

  if (kind === 'tree') {
    const tree = group(root, 0, 0, -2.6);
    kit.pine(tree, 0, 0, 1, 0x1f7a5e, false);
    tree.scale.setScalar(.01);
    const bulbs = [];
    for (let i = 0; i < 34; i++) {
      const k = i / 34, h = .35 + k * 1.75, r = (1 - k) * .72 + .1, a = i * 2.4;
      const b = bead(tree, COLORS[i % COLORS.length], Math.cos(a) * r, h, Math.sin(a) * r, .07);
      b.material = sparkMat(COLORS[i % COLORS.length]); b.visible = false;
      const g = halo(b, COLORS[i % COLORS.length], 4.2); g.visible = false;
      bulbs.push({b, g, k});
    }
    const star = group(tree, 0, 2.35, 0);
    add(star, jewel, kit.BRASS, 0, 0, 0, .28, .42, .16, 1.2);
    const starGlow = halo(star, 0xffe28a, 0); star.scale.setScalar(0);
    step = t => {
      tree.scale.setScalar(2.35 * pop(t / 1.0));
      tree.rotation.y = t * .25;
      for (const q of bulbs) { const on = t > 1.0 + q.k * 1.5; q.b.visible = on; q.g.visible = on; if (on) q.g.material.opacity = .5 + .4 * Math.sin(t * 6 + q.k * 20); }
      const st = t - 2.6; star.scale.setScalar(pop(st / .5)); star.rotation.y = t * 2.4;
      starGlow.scale.setScalar(st > 0 ? 3.2 + Math.sin(t * 5) * .5 : 0);
      if (st > 0 && !star.userData.done) { star.userData.done = true; burstAt(0, 5.6, -2.6, [0xffe28a, 0xfff6d0], 60, 6, 1.6, .1); }
    };
  } else if (kind === 'ginger') {
    const men = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU, man = gingerMan(kit, root, me.x + Math.cos(a) * 2.4, me.z + Math.sin(a) * 2.1, 1.5);
      man.rotation.y = -a + Math.PI / 2; man.scale.setScalar(.01); men.push({man, a, d: i * .12});
    }
    step = t => {
      for (const {man, a, d} of men) {
        const k = t - .3 - d; man.scale.setScalar(1.5 * pop(k / .5));
        const hop = Math.max(0, Math.sin((t - d) * 7.5));
        man.position.y = hop * .55;
        man.userData.body.rotation.z = Math.sin(t * 7.5 + d * 9) * .25;
        man.rotation.y = -a + Math.PI / 2 + (t > 2.4 ? (t - 2.4) * 5 : 0);
        const r = 2.4 + Math.sin(t * 2) * .25;
        man.position.x = me.x + Math.cos(a + t * .6) * r; man.position.z = me.z + Math.sin(a + t * .6) * r * .88;
      }
      if (t > 3.3 && !root.userData.boom) { root.userData.boom = true; burstAt(me.x, 2.2, me.z, [0xc07a3e, 0xfff8ee, 0xe2474b, 0x3aa58f], 70, 6); }
    };
  } else if (kind === 'aurora') {
    const curtain = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: {time: {value: 0}, fade: {value: 0}},
      vertexShader: 'varying vec2 vUv;uniform float time;void main(){vUv=uv;vec3 p=position;p.z+=sin(p.x*.35+time*1.3)*1.4+sin(p.x*.9-time)*.4;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform float time,fade;void main(){float band=smoothstep(0.,.35,vUv.y)*smoothstep(1.,.45,vUv.y);float ray=.55+.45*sin(vUv.x*60.+time*2.)*sin(vUv.x*23.-time);vec3 c=mix(vec3(.15,1.,.6),vec3(.65,.35,1.),vUv.y);gl_FragColor=vec4(c*band*ray*fade*.85,1.);}',
    });
    const sheets = [];
    for (const [z, y, w] of [[-8.5, 3.6, 30], [-6.5, 4.6, 26], [-10, 5.2, 30]]) {
      const m = new T.Mesh(new T.PlaneGeometry(w, 7, 80, 1), curtain);
      m.position.set(0, y, z); m.rotation.x = -.55; root.add(m); sheets.push(m);
    }
    const team = sleighTeam(kit, root); team.scale.setScalar(.9);
    step = t => {
      curtain.uniforms.time.value = t; curtain.uniforms.fade.value = Math.min(1, t / 1.2);
      const k = (t - .9) / 3.2;
      team.visible = k > 0 && k < 1;
      team.position.set(-15 + k * 30, 2.6 + Math.sin(k * Math.PI) * 2.2, -4.5 - Math.sin(k * Math.PI) * 1.2);
      team.rotation.set(0, Math.PI / 2, -.12 + Math.cos(k * Math.PI) * .18);
      team.userData.deer.forEach(d => gallop(d, t, 1.3));
      if (team.visible && Math.random() < .5) burstAt(team.position.x - 1.2, team.position.y + .5, team.position.z, [0xfff1c4, 0x9ff7d8], 2, 1, .9, .07);
    };
  } else if (kind === 'gifts') {
    const boxes = [];
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * TAU, d = 1 + Math.random() * 5.5;
      const g = group(root, Math.cos(a) * d, 12 + i * .9, Math.sin(a) * d * .85);
      kit.gift(g, 0, 0, 1.2 + Math.random() * .6, [0xe2474b, 0x3aa58f, 0xf5b840, 0x5b8fe0, 0xc95fb5][i % 5], i % 2 ? kit.BRASS : 0xffffff, Math.random() * 3);
      boxes.push({g, vy: 0, landed: false, opened: false, t0: .1 + i * .17});
    }
    step = (t, dt) => {
      for (const b of boxes) {
        if (t < b.t0) { b.g.visible = false; continue; }
        b.g.visible = !b.opened;
        if (!b.landed) { b.vy -= 22 * dt; b.g.position.y = Math.max(0, b.g.position.y + b.vy * dt); b.g.rotation.y += dt * 3; if (b.g.position.y <= 0) { b.landed = true; b.land = t; } }
        else if (!b.opened) {
          const k = t - b.land; b.g.scale.set(1 + Math.sin(k * 18) * .12 * Math.exp(-k * 4), 1 - Math.sin(k * 18) * .12 * Math.exp(-k * 4), 1);
          if (k > .55) { b.opened = true; burstAt(b.g.position.x, .8, b.g.position.z, COLORS, 26, 5.2, 1.2, .08); ctx.sound?.('pop'); }
        }
      }
    };
  } else if (kind === 'flake') {
    const flake = group(root, 0, 3.0, -1.6);
    const iceMat = c => kit.material(c, .9);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, arm = group(flake); arm.rotation.z = a;
      rod(arm, 0xbfefff, [0, 0, 0], [0, 2.6, 0], .09).material = iceMat(0xbfefff);
      for (const [y, l] of [[1, .7], [1.7, .55], [2.25, .35]]) for (const sd of [-1, 1]) rod(arm, 0xe8fbff, [0, y, 0], [sd * l, y + l * .7, 0], .06).material = iceMat(0xe8fbff);
    }
    add(flake, jewel, 0xe8fbff, 0, 0, 0, .45, .45, .2, 1);
    halo(flake, 0x9fe8ff, 0);
    flake.rotation.x = -.55; flake.scale.setScalar(.01);
    const motes = [];
    for (let i = 0; i < 140; i++) {
      const m = new T.Mesh(ball, sparkMat(i % 3 ? 0xdff7ff : 0x9fe8ff)); m.scale.setScalar(.1 + Math.random() * .07); root.add(m);
      motes.push({m, a: Math.random() * TAU, r: 6 + Math.random() * 6, y: Math.random() * 6, sp: 1.5 + Math.random() * 1.5});
    }
    step = t => {
      const k = Math.min(1, t / 1.3);
      for (const q of motes) {
        const r = q.r * (1 - ease(k)) + .2, a = q.a + t * q.sp;
        q.m.position.set(Math.cos(a) * r, 3.4 * ease(k) + q.y * (1 - k) * .6, -1.2 + Math.sin(a) * r * .8);
        q.m.visible = t < 1.6;
      }
      flake.scale.setScalar(1.25 * pop((t - 1.2) / .6));
      flake.rotation.z = t * .8;
      flake.children.at(-1).scale.setScalar(t > 1.2 ? 2.6 + Math.sin(t * 4) * .4 : 0);
      if (t > 4.1 && !root.userData.shatter) { root.userData.shatter = true; burstAt(0, 3.4, -1.2, [0xe8fbff, 0x9fe8ff, 0xffffff], 90, 8, 1.4, .09); flake.visible = false; }
    };
  } else if (kind === 'bells') {
    const bells = [];
    for (const [x, d] of [[-3.4, 0], [0, .35], [3.4, .7]]) {
      const pivot = group(root, x, 6.2, -2.2);
      const bell = group(pivot, 0, -1.6, 0);
      add(bell, kit.bellShell, 0xf2b53a, 0, 0, 0, 2.4, 2.4, 2.4, .35);
      bead(bell, 0xa56239, 0, -.85, 0, .25);
      rod(pivot, 0xb0313f, [0, 0, 0], [0, -1.0, 0], .08);
      add(pivot, kit.ball, 0xe2474b, 0, -.95, .25, .35, .25, .15);
      halo(bell, 0xffd36b, 0);
      pivot.scale.setScalar(.01); bells.push({pivot, bell, d, rang: -1});
    }
    const rings = [];
    step = t => {
      for (const b of bells) {
        b.pivot.scale.setScalar(pop((t - b.d) / .5));
        b.pivot.rotation.z = Math.sin((t - b.d) * 4.2) * .45 * Math.min(1, (t - b.d));
        const ringNow = Math.floor(((t - b.d) * 4.2) / Math.PI);
        if (t > b.d + .5 && ringNow !== b.rang) {
          b.rang = ringNow;
          const r = new T.Mesh(kit.ring, sparkMat(0xffd36b)); r.position.set(b.pivot.position.x, .1, -2.2); r.scale.setScalar(.5); root.add(r); rings.push({r, t0: t});
        }
        b.bell.children.at(-1).scale.setScalar(t > b.d + .4 ? 3 + Math.sin(t * 8) : 0);
      }
      for (const q of rings) { const k = t - q.t0; q.r.scale.setScalar(.5 + k * 9); q.r.material.opacity = Math.max(0, 1 - k / 1.1); }
    };
  } else if (kind === 'santa') {
    const team = sleighTeam(kit, root); team.scale.setScalar(1.25);
    const drops = [];
    step = (t, dt) => {
      const k = (t - .2) / 3.0;
      team.visible = k > 0 && k < 1;
      team.position.set(15 - k * 30, 3.4 + Math.sin(k * Math.PI) * 1.6, -2.5);
      team.rotation.set(0, -Math.PI / 2, .1);
      team.userData.deer.forEach(d => gallop(d, t, 1.4));
      if (team.visible && drops.length < 9 && k > drops.length * .1 + .05) {
        const g = group(root, team.position.x, team.position.y, team.position.z + 1);
        kit.gift(g, 0, 0, 1.3, [0xe2474b, 0x3aa58f, 0xf5b840][drops.length % 3], kit.BRASS, drops.length);
        drops.push({g, vy: 2, vz: 1.2 + Math.random(), opened: false});
      }
      if (team.visible && Math.random() < .6) burstAt(team.position.x + 1.6, team.position.y + .4, team.position.z, [0xfff1c4, 0xffd36b], 2, .8, .8, .07);
      for (const d of drops) {
        if (d.opened) continue;
        d.vy -= 16 * dt; d.g.position.y += d.vy * dt; d.g.position.z += d.vz * dt; d.g.rotation.x += dt * 4;
        if (d.g.position.y <= 0) { d.opened = true; d.g.visible = false; burstAt(d.g.position.x, .6, d.g.position.z, COLORS, 28, 5, 1.1, .08); ctx.sound?.('pop'); }
      }
    };
  } else {
    // 终章：烟花 + 所有选手围过来欢呼 + 大星星
    const star = group(root, 0, 5.2, -4.2);
    add(star, jewel, kit.BRASS, 0, 0, 0, .9, 1.4, .5, 1.3);
    halo(star, 0xffe28a, 0); star.scale.setScalar(0);
    const shells = [];
    for (let i = 0; i < 9; i++) shells.push({t0: .3 + i * .42, x: (Math.random() - .5) * 16, z: -1 - Math.random() * 5, y: 3.6 + Math.random() * 2.2, c: [COLORS[i % 6], COLORS[(i + 2) % 6]], done: false});
    step = t => {
      for (const s of shells) if (!s.done && t > s.t0) { s.done = true; burstAt(s.x, s.y, s.z, s.c, 70, 7.5, 1.6, .1); ctx.sound?.('boom'); }
      star.scale.setScalar(pop((t - 1.2) / .7)); star.rotation.y = t * 1.5;
      star.children.at(-1).scale.setScalar(t > 1.2 ? 7 + Math.sin(t * 4) * 1.5 : 0);
      ctx.gather?.(t);
    };
  }

  return {
    update(t, dt) {
      step(t, dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]; p.life += dt;
        if (p.life > p.ttl) { root.remove(p.mesh); p.mesh.material.dispose(); sparks.splice(i, 1); continue; }
        p.vy -= 5.5 * dt; p.vx *= .985; p.vz *= .985;
        p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
        p.mesh.material.opacity = 1 - p.life / p.ttl;
      }
    },
    dispose() { root.removeFromParent(); root.traverse(m => { if (m.isMesh && m.material?.isShaderMaterial) m.material.dispose(); }); },
  };
}
