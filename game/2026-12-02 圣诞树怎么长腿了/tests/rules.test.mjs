import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, carriesLight, create, GRACE, inBeam, LEVELS, lightZ, loadSave, stars, start, torchAngle, unlocked, writeSave } from '../src/rules.mjs';
import { atPost, inSteam, secondsActive, STAMP_SECONDS } from '../src/second-route.mjs';

const dt = 1 / 120;
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('手电筒与地面扇形使用相同的半径、角度和连续时钟', () => {
  const s = create(3);
  s.beamTime = 4.75;
  const w = s.watchers[0];
  const a = torchAngle(w, s.beamTime);
  const visible = (radius, offset) => inBeam(w, s.beamTime,
    w.x + radius * Math.cos(a + offset), w.z + radius * Math.sin(a + offset));
  assert(visible(w.range - .001, w.half - .001));
  assert(!visible(w.range + .001, 0));
  assert(!visible(w.range - .001, -w.half - .001));
  start(s);
  assert.equal(s.beamTime, 4.75);
  advance(s, dt, true);
  assert.equal(s.t, dt);
  assert.equal(s.beamTime, 4.75 + dt);
});

test('松手立即停步，短暂松手保留暴露，持续藏好后恢复', () => {
  const s = create(0), w = s.watchers[0];
  start(s);
  w.phase = 'look'; w.left = 2;
  for (let i = 0; i < 23; i++) advance(s, dt, true);
  const distance = s.s, exposure = w.exposure;
  assert(exposure > 0 && exposure < GRACE);
  for (let i = 0; i < 5; i++) advance(s, dt, false);
  assert.equal(s.s, distance);
  assert.equal(w.exposure, exposure);
  for (let i = 0; i < 70; i++) advance(s, dt, false);
  assert.equal(w.exposure, 0);
  assert.equal(s.status, 'playing');
});

test('旧存档保留星级、静音和教学进度；八关通关后从第九家继续', () => {
  const storage = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } });
  try {
    assert.deepEqual(loadSave().stars, Array(15).fill(0));
    const old = { stars: [3, 2, 1, 2, 3, 1, 2, 3], muted: true, seenHint: true };
    storage.set('walking-tree-3d-v1', JSON.stringify(old));
    const save = loadSave();
    assert.deepEqual(save, { ...old, stars: [...old.stars, ...Array(7).fill(0)] });
    assert(unlocked(save, 8)); assert(!unlocked(save, 9));
    save.stars[8] = 2;
    writeSave(save);
    assert.deepEqual(loadSave(), save);
    assert.deepEqual(JSON.parse(storage.get('walking-tree-3d-v1')), old);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('信封脚垫拦住路线，松手时间连续才盖戳，终关要收集两枚', () => {
  const s = create(14);
  start(s);
  for (const fraction of s.lv.stamps) {
    const previousCount = s.stampCount;
    s.s = fraction * s.route.L - .001;
    advance(s, dt, true);
    assert(atPost(s));
    for (let i = 0; i < 22; i++) advance(s, dt, false);
    advance(s, dt, true);
    assert.equal(s.s, fraction * s.route.L);
    assert.equal(s.stampTime, 0);
    const events = [];
    for (let i = 0; i < Math.ceil(STAMP_SECONDS / dt) + 1; i++) {
      events.push(...advance(s, dt, false));
    }
    assert.equal(events.filter(e => e.e === 'stamp').length, 1);
    assert.equal(s.stampCount, previousCount + 1);
    assert(!atPost(s));
  }
  assert.equal(s.stampCount, 2);
});

test('布谷钟响时孩子会分心，巡逻锡兵仍会发现光里的树', () => {
  const s = create(14);
  const clock = s.lv.clock;
  s.beamTime = clock.period - clock.offset + .02;
  const [child, soldier] = s.watchers;
  child.phase = 'look'; child.left = 4;
  // Hold the route in the center of the moving beam to isolate the two watchers.
  s.route.at = () => {
    const a = torchAngle(soldier, s.beamTime);
    return { x: soldier.x + Math.cos(a), z: lightZ(soldier, s.beamTime) + Math.sin(a) };
  };
  start(s);
  for (let i = 0; i < Math.ceil(GRACE / dt) + 1; i++) advance(s, dt, true);
  assert(secondsActive(clock, s.beamTime) > 0);
  assert.equal(child.exposure, 0);
  assert.equal(s.status, 'caught'); assert.equal(s.caughtBy, 1);
});

test('蒸汽保护同时取决于圆圈边界和喷汽时间', () => {
  const s = create(10), zone = s.lv.steam;
  s.beamTime = zone.period - zone.offset + .1;
  assert(inSteam(s, { x: zone.x + zone.r - .001, z: zone.z }));
  assert(!inSteam(s, { x: zone.x + zone.r + .001, z: zone.z }));
  s.route.at = () => ({ x: zone.x, z: zone.z });
  s.watchers[0].phase = 'look'; s.watchers[0].left = 6;
  start(s);
  for (let i = 0; i < 40; i++) advance(s, dt, true);
  assert.equal(s.watchers[0].exposure, 0);
  s.beamTime += zone.duration;
  assert(!inSteam(s, zone));
  for (let i = 0; i < 40; i++) advance(s, dt, true);
  assert.equal(s.status, 'caught');
});

test('在温室小猫旁一直躲着，铃铛会吵醒侧门的孩子', () => {
  const s = create(12), child = s.watchers.find(w => w.type === 'door');
  s.route.at = () => s.lv.cat;
  child.left = child.total = 10;
  start(s);
  const events = [];
  for (let i = 0; i <= Math.ceil(s.lv.cat.fill / dt); i++) {
    events.push(...advance(s, dt, false));
  }
  assert(events.some(e => e.e === 'cat'));
  assert(events.some(e => e.e === 'rouse' && e.why === 'cat'));
  assert.equal(child.phase, 'warn');
});

for (const [i, level] of LEVELS.entries()) {
  test('第 ' + level.id + ' 关：看守提示可三星，固定短按不能绕过潜行', () => {
    let best = 0;
    for (let trial = 1; trial <= 100; trial++) {
      for (const tapping of [false, true]) {
        const rng = seeded(Math.imul(trial, 2654435761));
        const s = create(i, rng);
        s.beamTime = trial * .127;
        start(s);
        while (s.status === 'playing') {
          const p = s.route.at(s.s);
          const clear = inSteam(s, p) || s.watchers.every(w => carriesLight(w)
            ? !inBeam(w, s.beamTime, p.x, p.z)
            : w.phase === 'sleep' || secondsActive(level.clock, s.beamTime) > 0);
          const held = tapping ? s.t % .24 < .20 : clear && !atPost(s);
          advance(s, dt, held, rng);
        }
        assert.equal(s.status, tapping ? 'caught' : 'won', 'trial ' + trial);
        if (!tapping) {
          if (level.id <= 8) assert.equal(stars(s), 3);
          assert.equal(s.stampCount, level.stamps?.length ?? 0);
          best = Math.max(best, stars(s));
        }
      }
    }
    assert.equal(best, 3);
  });
}
