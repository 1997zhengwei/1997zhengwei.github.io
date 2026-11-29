/** 快速冒烟：检查首屏加载、控制台、404，并出一张调试截图。 */
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('C:/Users/Administrator/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

// 冒烟调试图单独放 debug/，不污染交付用的 screenshots/
const DEBUG = path.join(__dirname, 'debug');
fs.mkdirSync(DEBUG, { recursive: true });
const SHOT = path.join(DEBUG, '00-smoke.png');
const URL = 'http://127.0.0.1:8123/?dev';

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: [
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl',
      '--no-sandbox', '--disable-dev-shm-usage',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [], badResponses = [], logs = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'warning') logs.push('WARN ' + m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('response', r => { if (r.status() >= 400) badResponses.push(r.status() + ' ' + r.url()); });

  await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(3000);

  const before = await page.evaluate(() => ({
    hasNb: !!window.__nb,
    fatalVisible: document.getElementById('fatal').hidden === false,
    fatalMsg: document.getElementById('fatalMsg').textContent,
    dev: document.getElementById('dev').textContent,
    canvasSize: [document.getElementById('scene').width, document.getElementById('scene').height],
    introVisible: document.getElementById('intro').hidden === false,
    percent: document.getElementById('percent').textContent,
    ctxBeforeGesture: window.__nb ? window.__nb.audio.ready : null,
  }));

  await page.screenshot({ path: SHOT });

  await page.click('#startBtn');
  await page.waitForTimeout(2200);
  const after = await page.evaluate(() => ({
    ctxAfterGesture: window.__nb.audio.ready,
    dev: document.getElementById('dev').textContent,
    percent: document.getElementById('percent').textContent,
    introHidden: document.getElementById('intro').hidden === true,
  }));
  const GAME = path.join(DEBUG, '01-gameplay-debug.png');
  await page.screenshot({ path: GAME });

  console.log(JSON.stringify({ errors, badResponses, warnings: logs.slice(0, 6), before, after, shots: [SHOT, GAME] }, null, 2));
  await browser.close();
})().catch(e => { console.error('SMOKE FAILED:', e); process.exit(1); });
