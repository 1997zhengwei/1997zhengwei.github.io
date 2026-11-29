/**
 * test-rules.cjs — rules.js 的 Node 验收脚本
 *
 *   node test-rules.cjs
 *
 * 覆盖：固定种子复现、布局合法性、工具效率矩阵（错工具低效但不扣分）、
 *       完美清扫能到 100%、收尾门槛「残余真正清零」、单局 60–90 秒数据、
 *       reset 复现。所有断言跑完打印一行数据摘要，供 README 引用。
 */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const results = [];
function check(name, fn) {
  fn();
  results.push(name);
  console.log('  ok  ' + name);
}

/** 模拟真人：按住鼠标以有限速度做 Z 字形扫掠，每遍换一种工具。 */
function sweepBot(R, seed) {
  const state = R.createGame(seed);
  R.start(state);
  const dt = 1 / 60;
  const speedU = 7.2;              // u/s，约等于真人在 900px 宽键盘上的拖拽速度
  const stepU = speedU * dt;
  const tools = R.TOOL_IDS;
  let pass = 0, x = -0.4, y = 0.5, dir = 1;
  let toolSwitches = 0;
  while (!state.finished && state.elapsed < 300) {
    const tool = tools[pass % tools.length];
    R.tick(state, dt);
    R.applyStroke(state, { tool, x, y, dt, speed: speedU });
    x += dir * stepU;
    if (x > 15.4) { x = 15.4; y += 1; dir = -1; }
    else if (x < -0.4) { x = -0.4; y += 1; dir = 1; }
    if (y > 4.8) { y = 0.5; pass++; toolSwitches++; }
  }
  return { state, passes: pass, toolSwitches };
}

/** 完美清扫：对每处污渍用推荐工具在其中心反复擦拭，直到触发结算。 */
function perfectBot(R, seed) {
  const state = R.createGame(seed);
  R.start(state);
  const dt = 1 / 60;
  for (const s of state.stains) {
    if (state.finished) break;
    const tool = R.TOOL_FOR_KIND[s.kind];
    let guard = 0;
    while (s.amount > 0 && !state.finished && guard++ < 2000) {
      R.tick(state, dt);
      R.applyStroke(state, { tool, x: s.x, y: s.y, dt, speed: 7 });
    }
  }
  if (!state.finished) R.finalize(state);
  return state;
}

/** 造一个只含单个污渍的状态，用于效率对比。 */
function singleStainState(R, seed, kind) {
  const base = R.createGame(seed);
  const src = base.stains.find(s => s.kind === kind);
  assert.ok(src, `存在 ${kind} 污渍`);
  const one = { ...src };
  const st = R.createGame(seed);
  st.stains = [one];
  st.totalWeight = one.initial * one.weight;
  st.remainingWeight = one.amount * one.weight;
  st.cleanedCount = 0;
  R.start(st);
  return st;
}

function brushAt(R, state, tool, x, y, frames = 30) {
  const dt = 1 / 60;
  for (let i = 0; i < frames; i++) {
    R.tick(state, dt);
    R.applyStroke(state, { tool, x, y, dt, speed: 7 });
  }
  return state;
}

async function main() {
  const R = await import(pathToFileURL(path.join(__dirname, 'rules.js')).href);

  console.log('NIGHT BLADE / rules.js 验收\n');

  // --- 1. 固定种子复现 ---
  check('固定种子：两次 createGame 的污渍布局完全一致', () => {
    const a = R.createGame(R.DEFAULT_SEED);
    const b = R.createGame(R.DEFAULT_SEED);
    assert.deepEqual(
      a.stains.map(s => [s.kind, s.x, s.y, s.r, s.initial]),
      b.stains.map(s => [s.kind, s.x, s.y, s.r, s.initial])
    );
    const c = R.createGame(R.DEFAULT_SEED + 1);
    assert.notDeepEqual(
      a.stains.map(s => s.x),
      c.stains.map(s => s.x)
    );
  });

  // --- 2. 布局与污渍合法 ---
  check('布局：键位/污渍数量与坐标范围合法', () => {
    assert.ok(R.KEYBOARD.keys.length >= 55, '至少 55 个键');
    const s = R.createGame(R.DEFAULT_SEED);
    assert.equal(s.stains.length, Object.values(R.STAIN_INFO).reduce((a, b) => a + b.count, 0));
    for (const st of s.stains) {
      assert.ok(st.x >= 0 && st.x <= R.KEYBOARD.keyAreaW);
      assert.ok(st.y >= 0 && st.y <= R.KEYBOARD.keyAreaD);
      assert.ok(st.amount > 0 && st.weight > 0);
    }
    assert.equal(R.nearestStain(s, 7.5, 2.5) !== null, true);
  });

  // --- 3. 效率矩阵：错工具低效但 > 0，且清洁度单调不减 ---
  check('效率矩阵：错工具只低效，不扣分、不失败', () => {
    const right = singleStainState(R, R.DEFAULT_SEED, 'fingerprint');
    const wrong = singleStainState(R, R.DEFAULT_SEED, 'fingerprint');
    const s = right.stains[0];
    brushAt(R, right, 'cloth', s.x, s.y, 30);
    brushAt(R, wrong, 'brush', s.x, s.y, 30);
    const gainRight = s.initial - right.stains[0].amount;
    const gainWrong = s.initial - wrong.stains[0].amount;
    assert.ok(gainRight > 0, '正确工具有效');
    assert.ok(gainWrong > 0, '错工具也有效（只是低效）');
    assert.ok(gainWrong < gainRight * 0.2, `错工具应低效 ≥5 倍，实际 ${(gainRight / gainWrong).toFixed(1)} 倍`);
    assert.equal(wrong.finished, false, '错工具不导致失败');
    assert.ok(R.cleanliness(wrong) > 0 && R.cleanliness(wrong) <= 1);
    // 单调性：连续擦拭清洁度不下降
    let prev = R.cleanliness(wrong);
    for (let i = 0; i < 60; i++) {
      R.applyStroke(wrong, { tool: 'cloth', x: s.x, y: s.y, dt: 1 / 60, speed: 5 });
      const cur = R.cleanliness(wrong);
      assert.ok(cur >= prev - 1e-9, '清洁度单调不减');
      prev = cur;
    }
  });

  // --- 4. 完美清扫到 100% + 真正清零 ---
  check('完美清扫：能清到 100%，所有污渍 amount === 0', () => {
    const st = perfectBot(R, R.DEFAULT_SEED);
    const sum = R.summary(st);
    assert.equal(st.finished, true);
    assert.equal(sum.percent, 100);
    assert.equal(sum.cleaned, sum.total);
    assert.equal(st.stains.filter(s => s.amount > 0).length, 0, '残余污渍被真正清零');
    assert.ok(Math.abs(R.cleanliness(st) - 1) < 1e-9);
  });

  // --- 5. 收尾门槛：确实发生在 <100% 且有残余被强制清零 ---
  check('收尾门槛：在门槛~100% 之间触发，残余被强制清零', () => {
    const st = perfectBot(R, R.DEFAULT_SEED);
    assert.ok(st.finishedAtCleanliness >= R.TARGET, '触发点不低于收尾门槛');
    assert.ok(st.finishedAtCleanliness < 1 - 1e-6, '触发点不是 100%（说明确有余量）');
    assert.ok(st.residualAtFinish > 0, `确有残余被清零，实际 ${st.residualAtFinish} 处`);
    assert.equal(st.finishedAtCleanliness >= R.TARGET && st.residualAtFinish > 0, true);
  });

  // --- 6. 单局时长（sweep bot），目标 60–90 秒 ---
  let sweep;
  check('单局时长：模拟真人扫掠落在 60–90 秒', () => {
    sweep = sweepBot(R, R.DEFAULT_SEED);
    const t = sweep.state.elapsed;
    assert.equal(sweep.state.finished, true, '扫掠机器人能完成一局');
    assert.equal(R.summary(sweep.state).percent, 100);
    assert.ok(t >= 60 && t <= 90, `期望 60–90 秒，实际 ${t.toFixed(1)} 秒`);
  });

  // --- 7. reset 复现 ---
  check('reset：重开后布局复现且计数归零', () => {
    const st = R.createGame(R.DEFAULT_SEED);
    const before = st.stains.map(s => [s.x, s.y, s.kind]);
    R.start(st);
    R.applyStroke(st, { tool: 'brush', x: 7, y: 2, dt: 1 / 60, speed: 7 });
    st.elapsed = 42;
    R.reset(st);
    assert.deepEqual(st.stains.map(s => [s.x, s.y, s.kind]), before);
    assert.equal(st.elapsed, 0);
    assert.equal(st.cleanedCount, 0);
    assert.equal(st.finished, false);
    assert.ok(Math.abs(R.cleanliness(st)) < 1e-9);
  });

  const perfect = perfectBot(R, R.DEFAULT_SEED);
  const s = R.createGame(R.DEFAULT_SEED);
  console.log('\n--- 数据摘要（写入 README） ---');
  console.log(`  污渍总数            : ${s.stains.length}（${R.KIND_IDS.map(k => `${R.STAIN_INFO[k].name} ${R.STAIN_INFO[k].count}`).join(' / ')}）`);
  console.log(`  完美清扫用时        : ${perfect.elapsed.toFixed(1)} s（理论最快，含收尾清零）`);
  console.log(`  真人扫掠机器人用时  : ${sweep.state.elapsed.toFixed(1)} s，工具切换 ${sweep.toolSwitches} 次`);
  console.log(`  收尾触发点          : ${(perfect.finishedAtCleanliness * 100).toFixed(2)} %`);
  console.log(`  触发时被清零残余    : ${perfect.residualAtFinish} 处`);
  console.log(`  最终清洁度          : ${R.summary(perfect).percent} %，清理 ${R.summary(perfect).cleaned}/${R.summary(perfect).total}`);
  console.log(`\n通过 ${results.length}/7 组断言。`);
}

main().catch(err => {
  console.error('\nFAILED:', err.message);
  process.exitCode = 1;
});
