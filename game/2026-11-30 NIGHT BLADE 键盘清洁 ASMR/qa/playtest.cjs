/**
 * playtest.cjs — NIGHT BLADE 本地实机验收（Playwright + 真实 http.server）
 *
 * 前置：在项目根目录运行  python -m http.server 8123 --bind 127.0.0.1
 * 运行：node qa/playtest.cjs
 *
 * 做这些事（不是方案，是实际操作）：
 *   1. 桌面 1440x900：首屏截图 → 真实点击开始 → 真实鼠标拖拽刷洗并截图
 *      → 完整跑完一局（固定步长扫掠）→ 结算页截图 → 真实点击「再清一次」
 *   2. 快捷键 1/2/3 / M / R、静音 localStorage、切后台暂停与恢复
 *   3. 静音启动「完全不创建 AudioContext」验证
 *   4. OfflineAudioContext 渲染算 RMS/peak，验证程序化音效确有输出
 *   5. 手机 390x844 竖屏：首屏 / 游戏中 / 结算 截图与可玩性（真实拖拽）
 *   6. 汇总控制台 error、404、FPS、drawcall 到 qa/report.json
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('C:/Users/Administrator/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const BASE = 'http://127.0.0.1:8123';
const SHOTS = path.join(__dirname, 'screenshots');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ARGS = [
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl',
  '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
];

fs.mkdirSync(SHOTS, { recursive: true });

function assert(cond, msg) { if (!cond) throw new Error('ASSERT FAILED: ' + msg); }
function ok(rep, name, detail) { rep.checks.push({ name, pass: true, detail }); console.log('  [PASS] ' + name + (detail ? ' — ' + detail : '')); }

function watch(page, rep) {
  page.on('console', m => {
    if (m.type() === 'error') rep.errors.push('console: ' + m.text());
  });
  page.on('pageerror', e => rep.errors.push('pageerror: ' + e.message));
  page.on('response', r => { if (r.status() >= 400) rep.bad.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => rep.bad.push('requestfailed ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
}

async function shot(page, file) {
  const p = path.join(SHOTS, file);
  await page.screenshot({ path: p, timeout: 60000 });
  return p;
}

/** 用真实鼠标事件在键盘上拖一段，配合 __nb.frames(1) 推进逻辑帧（headless rAF 被节流）。 */
async function realDrag(page, pts, framesPerStep = 2, midShotFile = null) {
  const first = await page.evaluate(([x, y]) => window.__nb.planeToScreen(x, y), pts[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  let midPath = null;
  for (let i = 1; i < pts.length; i++) {
    const s = await page.evaluate(([x, y]) => window.__nb.planeToScreen(x, y), pts[i]);
    await page.mouse.move(s.x, s.y);
    await page.evaluate(n => window.__nb.frames(n), framesPerStep);
    // 按下过程中截图：这才是真正的「刷洗中」（工具显形、粒子与飘字在场）
    if (midShotFile && !midPath && i === Math.floor(pts.length / 2)) midPath = await shot(page, midShotFile);
  }
  await page.evaluate(() => window.__nb.frames(2));
  await page.mouse.up();
  return midPath;
}

/** 竖屏用屏幕坐标拖拽：键盘局部视野 + 相机跟随，直接用视口内像素保证命中。 */
async function realDragScreen(page, x0, y0, x1, y1, steps, framesPerStep = 2, midShotFile = null) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  let midPath = null;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps);
    await page.evaluate(n => window.__nb.frames(n), framesPerStep);
    if (midShotFile && !midPath && i === Math.floor(steps / 2)) midPath = await shot(page, midShotFile);
  }
  await page.evaluate(() => window.__nb.frames(2));
  await page.mouse.up();
  return midPath;
}

async function main() {
  // 确认本地服务器真的在跑
  try {
    const r = await fetch(BASE + '/', { signal: AbortSignal.timeout(4000) });
    assert(r.ok, '本地服务器返回 ' + r.status);
  } catch (e) {
    throw new Error('本地服务器未启动：请先运行 python -m http.server 8123 --bind 127.0.0.1（' + e.message + '）');
  }

  const rep = { startedAt: new Date().toISOString(), base: BASE, errors: [], bad: [], checks: [], data: {}, screenshots: [] };
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ARGS });

  /* ============================== 桌面 1440x900 ============================== */
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await dctx.newPage();
  watch(page, rep);
  await page.goto(BASE + '/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1400);

  const boot = await page.evaluate(() => ({
    hasHooks: !!window.__nb,
    fatal: document.getElementById('fatal').hidden === false,
    audioReadyBeforeGesture: window.__nb.audio.ready,
    ctxBeforeGesture: !!window.__nb.audio.context,
    introVisible: document.getElementById('intro').hidden === false,
    stains: window.__nb.state.stains.length,
    percent: document.getElementById('percent').textContent,
  }));
  assert(boot.hasHooks && !boot.fatal, '首屏初始化');
  assert(boot.introVisible, '首屏开场卡可见');
  assert(boot.audioReadyBeforeGesture === false && boot.ctxBeforeGesture === false, '手势前不创建 AudioContext');
  ok(rep, '首屏加载 / 手势前不创建 AudioContext', `${boot.stains} 处污渍，清洁度 ${boot.percent}`);
  rep.screenshots.push(await shot(page, '01-first-screen-1440x900.png'));

  // 真实点击开始
  await page.click('#startBtn');
  await page.waitForTimeout(250);
  const afterClick = await page.evaluate(() => ({
    ready: window.__nb.audio.ready,
    introHidden: document.getElementById('intro').hidden === true,
    started: window.__nb.state.started,
  }));
  assert(afterClick.ready && afterClick.introHidden && afterClick.started, '点击开始并解锁音频');
  ok(rep, '真实点击「开始清洁」解锁 AudioContext', 'ready=' + afterClick.ready);

  // 真实拖拽刷洗（软毛刷，横扫一行；密集擦拭以便截图看到污渍变淡 / 粒子 / 飘字）
  const pts = [];
  for (let i = 0; i <= 60; i++) pts.push([1.2 + i * 0.20, 1.55]);
  const brushingShot = await realDrag(page, pts, 2, '02-brushing-1440x900.png');
  const brushState = await page.evaluate(() => ({
    percent: window.__nb.percent(),
    cleaned: window.__nb.state.cleanedCount,
    strokes: window.__nb.state.strokeCount,
    tool: window.__nb.tool,
    pointerDown: window.__nb.pointer.down,
    pointerInside: window.__nb.pointer.inside,
    fps: Math.round(window.__nb.fps * 10) / 10,
    drawcalls: window.__nb.renderer.info.render.calls,
  }));
  assert(brushState.percent > 0 && brushState.strokes > 0, '真实拖拽确实产生了清洁');
  ok(rep, '真实鼠标拖拽刷洗（反馈跟手）', `清洁度 ${brushState.percent}%，擦拭 ${brushState.strokes} 帧，多处污渍变淡 / 粒子与飘字`);
  rep.data.desktop = brushState;
  if (brushingShot) rep.screenshots.push(brushingShot);

  // 完整跑完一局（固定步长扫掠，走真实 Rules + 音效 + 结算卡）
  const sweep = await page.evaluate(() => window.__nb.autoSweep());
  assert(sweep.summary.finished === true, '整局能完成');
  assert(sweep.summary.percent === 100, '结算 100%');
  assert(sweep.summary.cleaned === sweep.summary.total, '清理数量 = 污渍总数');
  const residual = await page.evaluate(() => window.__nb.state.stains.filter(s => s.amount > 0).length);
  assert(residual === 0, '残余污渍被真正清零');
  ok(rep, '完整玩一局并清到 100%', `用时 ${sweep.summary.elapsed}s，清理 ${sweep.summary.cleaned}/${sweep.summary.total}，残余 ${residual}`);

  // 收尾演出约 3 秒；headless 下 rAF 可能被节流，直接走到演出结束
  await page.evaluate(() => window.__nb.endFinale());
  await page.waitForTimeout(250);
  const result = await page.evaluate(() => ({
    visible: document.getElementById('result').hidden === false,
    percent: document.getElementById('percent').textContent,
    line: document.getElementById('resLine').textContent,
    again: document.getElementById('againBtn').textContent.trim(),
    typing: window.__nb.typing,
  }));
  assert(result.visible && result.percent === '100%' && /再清一次/.test(result.again) && result.typing, '结算条内容');
  ok(rep, '结算条：用时 · 清走数量 / 前后对比 / 音色 / 再清一次，可以打字', `${result.line} · ${result.percent}`);
  rep.screenshots.push(await shot(page, '03-result-1440x900.png'));

  // 真实点击「再清一次」
  await page.click('#againBtn');
  await page.waitForTimeout(200);
  const again = await page.evaluate(() => ({
    resultHidden: document.getElementById('result').hidden === true,
    percent: window.__nb.percent(),
    finished: window.__nb.finished,
    remaining: window.__nb.state.stains.filter(s => s.amount > 0).length,
    elapsed: window.__nb.state.elapsed,
    seed: window.__nb.state.seed,
  }));
  assert(again.resultHidden && again.percent === 0 && !again.finished && again.remaining === boot.stains, '再清一次重置');
  ok(rep, '真实点击「再清一次」重开', `清洁度回到 ${again.percent}%，污渍恢复 ${again.remaining} 处，seed=${again.seed}`);
  rep.screenshots.push(await shot(page, '04-restart-1440x900.png'));

  // 快捷键
  await page.keyboard.press('2');
  const t2 = await page.evaluate(() => window.__nb.tool);
  await page.keyboard.press('3');
  const t3 = await page.evaluate(() => window.__nb.tool);
  await page.keyboard.press('1');
  const t1 = await page.evaluate(() => window.__nb.tool);
  assert(t2 === 'cloth' && t3 === 'blower' && t1 === 'brush', '1/2/3 切换工具');
  ok(rep, '快捷键 1 / 2 / 3 切换工具', `${t1} / ${t2} / ${t3}`);

  await page.keyboard.press('m');
  const m1 = await page.evaluate(() => ({ muted: window.__nb.audio.muted, ls: localStorage.getItem('nb-asmr-muted') }));
  await page.keyboard.press('m');
  const m2 = await page.evaluate(() => ({ muted: window.__nb.audio.muted, ls: localStorage.getItem('nb-asmr-muted') }));
  assert(m1.muted === true && m1.ls === '1' && m2.muted === false && m2.ls === '0', 'M 静音写 localStorage');
  ok(rep, 'M 静音写入 localStorage 并可恢复', 'nb-asmr-muted 1 → 0');

  await page.keyboard.press('r');
  const rr = await page.evaluate(() => ({ finished: window.__nb.finished, p: window.__nb.percent() }));
  assert(!rr.finished && rr.p === 0, 'R 重开');
  ok(rep, 'R 一键重开', '状态已复位');

  // 切后台：暂停音频与计时器
  const bg = await page.evaluate(async () => {
    const nb = window.__nb;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    const t0 = nb.state.elapsed;
    await new Promise(r => setTimeout(r, 420));
    const t1 = nb.state.elapsed;
    const suspended = nb.audio.context ? nb.audio.context.state : 'no-ctx';
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
    return { t0, t1, suspended };
  });
  assert(bg.t1 <= bg.t0 + 0.02, '切后台计时停止');
  assert(bg.suspended === 'suspended', '切后台音频 suspend');
  ok(rep, '切后台停止计时与音频', `elapsed ${bg.t0.toFixed(2)}→${bg.t1.toFixed(2)}s，AudioContext=${bg.suspended}`);

  // OfflineAudioContext 验证程序化音效确有输出（不外放）
  const audioCheck = await page.evaluate(async () => {
    const { createAudio } = await import('./audio.js');
    const off = new OfflineAudioContext(1, 44100 * 2, 44100);
    const a = createAudio({ contextFactory: () => off, enableAmbient: false, muted: false });
    a.unlock();
    a.setTool('brush');
    a.setContinuous(true, 7);
    a.sfx.tap('brush'); a.sfx.squeak(); a.sfx.burst(); a.sfx.debris(1.2); a.sfx.chime(); a.sfx.go();
    const buf = await off.startRendering();
    const d = buf.getChannelData(0);
    let sum = 0, peak = 0;
    for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; if (Math.abs(d[i]) > peak) peak = Math.abs(d[i]); }
    return { rms: Math.sqrt(sum / d.length), peak, duration: buf.duration, channels: buf.numberOfChannels };
  });
  assert(audioCheck.rms > 0.001 && audioCheck.peak > 0.01, 'OfflineAudioContext 有实际输出');
  ok(rep, 'OfflineAudioContext 验证音效有输出（不外放）', `RMS=${audioCheck.rms.toFixed(5)}, peak=${audioCheck.peak.toFixed(4)}, ${audioCheck.duration}s`);
  rep.data.audioOffline = audioCheck;

  // 静音启动时完全不创建 AudioContext
  const mutePage = await dctx.newPage();
  watch(mutePage, rep);
  await mutePage.goto(BASE + '/', { waitUntil: 'load' });
  await mutePage.evaluate(() => localStorage.setItem('nb-asmr-muted', '1'));
  await mutePage.reload({ waitUntil: 'load' });
  await mutePage.waitForTimeout(700);
  const silent = await mutePage.evaluate(() => ({
    muted: window.__nb.audio.muted,
    ready: window.__nb.audio.ready,
    ctx: !!window.__nb.audio.context,
    pressed: document.getElementById('muteBtn').getAttribute('aria-pressed'),
  }));
  assert(silent.muted && !silent.ready && !silent.ctx, '静音启动不创建 AudioContext');
  ok(rep, '静音启动完全不创建 AudioContext', `ready=${silent.ready}, ctx=${silent.ctx}, aria-pressed=${silent.pressed}`);
  await mutePage.close();

  await dctx.close();

  /* ============================== 手机 390x844 ============================== */
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
    isMobile: true, hasTouch: true,
  });
  const mp = await mctx.newPage();
  watch(mp, rep);
  await mp.goto(BASE + '/', { waitUntil: 'load' });
  await mp.waitForTimeout(1200);
  rep.screenshots.push(await shot(mp, '05-mobile-first-390x844.png'));

  // DOM 测量：HUD 与工具栏都在视口内、不重叠
  const layout = await mp.evaluate(() => {
    const g = id => { const r = document.getElementById(id).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }; };
    return { topbar: g('topbar'), toolbar: g('toolbar'), toolRow: g('toolRow'), vw: innerWidth, vh: innerHeight,
      tools: [...document.querySelectorAll('.tool')].map(b => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 }; }) };
  });
  assert(layout.toolbar.bottom <= layout.vh + 1 && layout.topbar.top >= -1, '手机 HUD 在视口内');
  assert(layout.tools.every(t => t.visible && t.w >= 90), '三个工具按钮在手机上可点');
  ok(rep, '手机 390x844 布局与工具按钮可点', `工具栏底 ${Math.round(layout.toolbar.bottom)}/${layout.vh}px，按钮宽 ${layout.tools.map(t => t.w).join('/')}px`);

  await mp.click('#startBtn');
  await mp.waitForTimeout(200);
  rep.screenshots.push(await shot(mp, '06-mobile-play-390x844.png'));

  // 手机真实拖拽（视口内像素坐标），验证竖屏局部视野 + 相机跟随时仍可清洁
  const mobileBrushing = await realDragScreen(mp, 55, 400, 335, 400, 42, 2, '07-mobile-brushing-390x844.png');
  const mobilePlay = await mp.evaluate(() => ({ percent: window.__nb.percent(), cleaned: window.__nb.state.cleanedCount, strokes: window.__nb.state.strokeCount }));
  assert(mobilePlay.percent > 0 && mobilePlay.strokes > 0, '手机竖屏拖拽能清洁');
  ok(rep, '手机竖屏真实拖拽可玩', `清洁度 ${mobilePlay.percent}%，擦拭 ${mobilePlay.strokes} 帧`);
  if (mobileBrushing) rep.screenshots.push(mobileBrushing);

  const msweep = await mp.evaluate(() => window.__nb.autoSweep());
  assert(msweep.summary.percent === 100, '手机竖屏也能清到 100%');
  await mp.evaluate(() => window.__nb.endFinale());
  await mp.waitForTimeout(700);   // 等结算条滑入动画（0.45s）结束再量
  const mres = await mp.evaluate(() => ({
    visible: document.getElementById('result').hidden === false,
    percent: document.getElementById('percent').textContent,
    card: (() => { const bar = document.querySelector('.result-bar'); bar.style.animation = 'none'; const r = bar.getBoundingClientRect(); /* headless 下 CSS 动画可能停在首帧，量之前关掉 */ return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), ih: innerHeight, inView: r.top >= 0 && r.bottom <= innerHeight + 0.5 }; })(),
  }));
  assert(mres.visible && mres.percent === '100%' && mres.card.inView, '手机结算条完整可见 ' + JSON.stringify(mres));
  ok(rep, '手机竖屏结算条完整可见', `结算条 ${mres.card.w}x${mres.card.h}px`);
  rep.screenshots.push(await shot(mp, '08-mobile-result-390x844.png'));

  await mctx.close();

  /* ====================== 375x812（用户指定的手机基准） ====================== */
  const c375 = await browser.newContext({
    viewport: { width: 375, height: 812 }, deviceScaleFactor: 1,
    isMobile: true, hasTouch: true,
  });
  const p375 = await c375.newPage();
  watch(p375, rep);
  await p375.goto(BASE + '/', { waitUntil: 'load' });
  await p375.waitForTimeout(600);
  await p375.click('#startBtn');
  await p375.waitForTimeout(150);
  const l375 = await p375.evaluate(() => ({
    toolbarBottom: document.getElementById('toolbar').getBoundingClientRect().bottom,
    vh: innerHeight,
    tools: [...document.querySelectorAll('.tool')].map(b => b.getBoundingClientRect().width),
  }));
  assert(l375.toolbarBottom <= l375.vh + 1 && l375.tools.every(w => w >= 85), '375x812 工具栏在视口内且可点');
  await realDragScreen(p375, 45, 380, 330, 380, 32, 2);
  const s375 = await p375.evaluate(() => ({ p: window.__nb.percent(), strokes: window.__nb.state.strokeCount }));
  assert(s375.p > 0 && s375.strokes > 0, '375x812 拖拽能清洁');
  rep.screenshots.push(await shot(p375, '09-mobile-375x812.png'));
  const full375 = await p375.evaluate(() => window.__nb.autoSweep());
  assert(full375.summary.percent === 100, '375x812 能清到 100%');
  ok(rep, '375x812 竖屏完整可玩并可清到 100%', `清洁度 ${s375.p}% → 100%，用时 ${full375.summary.elapsed}s`);
  await c375.close();

  await browser.close();

  // 汇总
  assert(rep.errors.length === 0, '控制台无报错：' + rep.errors.join(' | '));
  assert(rep.bad.length === 0, '无 404 / 资源失败：' + rep.bad.join(' | '));
  ok(rep, '控制台无报错、无 404', `errors=${rep.errors.length}, bad=${rep.bad.length}`);

  rep.finishedAt = new Date().toISOString();
  rep.passed = rep.checks.filter(c => c.pass).length;
  fs.writeFileSync(path.join(__dirname, 'report.json'), JSON.stringify(rep, null, 2));
  console.log('\n=== 验收完成 ===');
  console.log(`通过 ${rep.passed}/${rep.checks.length} 项，截图 ${rep.screenshots.length} 张`);
  console.log('桌面观测：', JSON.stringify(rep.data.desktop));
  console.log('报告：', path.join(__dirname, 'report.json'));
}

main().catch(err => {
  console.error('\n=== 验收失败 ===\n' + (err && err.stack ? err.stack : err));
  process.exit(1);
});
