// dev helper: same-spot before/after screenshots (load in ?dev with await import('/tools/shot-dev.js'))
window.SHOT = (k) => {
  __g.pause(); __g.go();
  const s = __g.state;
  s.bird.t = 999; s.foot.t = 999; s.raidT = 999; s.cap = 300;
  s.t = Math.floor(s.t / 240) * 240 + 60;
  const open = (n) => { ['bridge','twig','boat','chain','ladder','slide'].slice(0, n).forEach((g) => (s.open[g] = true)); };
  const goto = (tx, tz, sec) => { for (let i = 0; i < sec * 30; i++) { const dx = tx - s.lead.x, dz = tz - s.lead.z, d = Math.hypot(dx, dz); if (d < 1) break; __g.tick(1 / 30, { x: dx / d, z: dz / d }); } };
  if (k === 'twig') { open(2); s.free = 70; __g.put(-21, -151); goto(-20, -176, 2.2); }
  if (k === 'compost') { open(4); s.free = 80; s.nests.find((n) => n.id === 'r4').owned = true;
    s.ground.push({ id: 9201, kind: 'sandwich', x: 40, z: -410, zone: 4 }, { id: 9202, kind: 'cheese', x: 46, z: -398, zone: 4 }, { id: 9203, kind: 'tomato', x: 34, z: -402, zone: 4 }, { id: 9204, kind: 'cake', x: 62, z: -400, zone: 4 });
    __g.put(30, -385); goto(40, -400, 1.4); goto(50, -414, 1.0); }
  if (k === 'battle') { open(3); s.free = 95; __g.put(-36, -298); goto(-58, -325, 1.2); __g.tick(1.0, {}); }
  if (k === 'kitchen') { open(5); s.free = 90; __g.put(12, -452); goto(12, -470, 1.5); goto(20, -500, 1.6); }
  if (k === 'kitchen2') { open(5); s.free = 160; __g.put(-6, -470); goto(-4, -488, 6); goto(-26, -494, 8); s.free = 160; }
  if (k === 'tree') { open(6); s.free = 150; __g.put(-12, -560); goto(-12, -580, 1.4); goto(-6, -590, 0.8); __g.tick(1.2, {}); }
  for (const id of ['hint', 'toast', 'reveal']) document.getElementById(id).hidden = true;
  document.getElementById('flash').classList.remove('on');
  document.querySelectorAll('.pop').forEach((e) => e.remove());
  __g.tick(0.05, {});
  return [s.lead.x.toFixed(0), s.lead.z.toFixed(0), s.free, !!s.battle];
};
'ok';
