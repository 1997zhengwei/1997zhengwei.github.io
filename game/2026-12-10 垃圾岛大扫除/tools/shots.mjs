// Screenshot scenarios for ?dev&shot=NAME (headless Chrome, see tools/shoot.sh).
// Each sets the scene up with the fake clock, then pauses so the frame stays put.
import { ZONES, STATIONS, PLOTS, GATES } from '../src/world.mjs';
export function run(name, api) {
  const s = api.s;
  const done = () => {
    api.view.render();
    api.pause(true);
    document.title = 'READY';
  };
  const near = (zi, k = 0.5, a = 0.6) => [ZONES[zi].x + Math.cos(a) * ZONES[zi].r * k, ZONES[zi].z + Math.sin(a) * ZONES[zi].r * k];
  if (name === 'title') {
    api.step(1500);
    return done();
  }
  api.go();
  const clearUI = () => api.hideUI();
  switch (name) {
    case 'onboarding':
      api.step(400);
      break;
    case 'suck': {
      // mow a stripe through the thick carpet on the way to the first station
      api.step(100);
      api.drive(0.5, 150, 2600);
      clearUI();
      api.fill(0.9);
      s.combo = 42;
      api.step(250, { x: 0.05, z: -1 });
      break;
    }
    case 'overload': {
      api.step(100);
      api.drive(0, 150, 1400);
      api.teleport(-20, 112, 2.5);
      api.fill(1.3);
      for (let i = 0; i < 60 && s.truck.tip < 0.6 && s.truck.down <= 0; i++) api.step(1000 / 30, { x: Math.cos(i * 0.13), z: Math.sin(i * 0.13) });
      s.truck.tip = 0.8;
      s.truck.sway = 0.3;
      api.step(200, { x: Math.cos(8), z: Math.sin(8) });
      clearUI();
      s.truck.tip = 0.8;
      api.step(60, { x: Math.cos(8), z: Math.sin(8) });
      break;
    }
    case 'tip': {
      api.step(100);
      api.teleport(-20, 112, 2.5);
      api.fill(1.4);
      api.step(500, { x: 1, z: 0 });
      clearUI();
      api.tip();
      api.step(650);
      break;
    }
    case 'dump': {
      api.step(100);
      api.drive(0, 150, 1600);
      api.fill(1.25);
      s.combo = 55;
      api.drive(STATIONS[0].px, STATIONS[0].pz, 3000);
      api.step(200);
      clearUI();
      api.dump();
      for (let i = 0; i < 60 && s.dump && !s.dump.paid; i++) api.step(100);
      api.step(800);
      break;
    }
    case 'before': {
      api.openAll();
      api.teleport(-80, 96, -2.2);
      api.step(600, { x: -0.5, z: -0.6 });
      api.view.focus(-100, 72, 62, 99);
      api.step(2500);
      clearUI();
      break;
    }
    case 'after': {
      api.openAll();
      api.teleport(-80, 96, -2.2);
      api.step(600, { x: -0.5, z: -0.6 });
      api.cleanZone(1);
      api.buildAll(1);
      api.step(3400);
      api.view.focus(-100, 72, 62, 99);
      api.step(2500);
      clearUI();
      break;
    }
    case 'buildmenu': {
      api.cleanZone(0);
      api.step(3000);
      api.give(900);
      api.buildMenu();
      break;
    }
    case 'resort': {
      api.cleanZone(0);
      api.step(200);
      api.buildAll(0);
      api.give(300);
      api.teleport(22, 112, -Math.PI / 2);
      api.step(3500);
      api.view.focus(-2, 106, 50, 99);
      api.view.setYaw(1.2);
      api.step(2500);
      clearUI();
      break;
    }
    case 'map': {
      api.openAll();
      api.cleanZone(0);
      api.cleanZone(2);
      api.cleanZone(1, 60);
      api.step(300);
      api.map();
      break;
    }
    case 'gate': {
      const g = GATES[0];
      api.teleport(g.x0 + 6, g.z0 + 3, -2.0);
      api.step(700, { x: -0.9, z: -0.4 });
      clearUI();
      break;
    }
  }
  done();
}
