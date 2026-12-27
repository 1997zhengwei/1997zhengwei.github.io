// 2027 跨年水晶雪球 V4.2 · 主控入口（单指零打断操控、UI 绑定、音频联动、首局小手引导与存档）
(function () {
  'use strict';

  const cfg = window.NY_CONFIG;
  const audio = window.NY_AUDIO;
  const G = cfg.GLOBE;
  const UI = window.NY_UI_ART; // 明信片插画 / 邮戳 / 灯笼 等内联 SVG（见 ui-art.js）

  // ===== 存档（V4.2 独立键名；首次进入时只读继承 V4.1 的最高分与邮戳，绝不改写/清除旧存档） =====
  let save = { city: 0, best: 0, stamps: 0, coachDrop: false, coachFire: false };
  try {
    let raw = JSON.parse(localStorage.getItem(cfg.SAVE_KEY) || localStorage.getItem('ny2027_v42_save') || 'null');
    if (!raw) {
      const old = JSON.parse(localStorage.getItem('ny2027_v41_save') || 'null');
      if (old && typeof old === 'object') raw = { city: old.city | 0, best: old.best | 0, stamps: old.stamps | 0 };
    }
    if (raw && typeof raw === 'object') Object.assign(save, raw);
  } catch (_) {}
  function persist() {
    try { localStorage.setItem(cfg.SAVE_KEY, JSON.stringify(save)); } catch (_) {}
  }

  // ===== DOM 缓存 =====
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const skyTint = $('sky-tint');
  const floatLayer = $('float-layer');
  const countdownNum = $('countdown-num');
  const btnSound = $('btn-sound');
  const icoOn = $('ico-sound-on');
  const icoOff = $('ico-sound-off');
  const btnCity = $('btn-city');
  const cityNameEl = $('city-name');
  const cityDotsEl = $('city-dots');
  const lanternsEl = $('lanterns');
  const marqueeSub = $('marquee-sub');
  const scoreChip = $('score-chip');
  const scoreVal = $('score-val');
  const modePill = $('mode-pill');
  const coachLayer = $('coach-layer');
  const coachHand = $('coach-hand');
  const coachTrail = $('coach-trail');
  const coachTap = coachHand.querySelector('.coach-tap');
  const hudTop = document.querySelector('.hud-top');
  const hudBottom = $('hud-bottom');
  const hudCancel = $('hud-cancel');
  const btnFuse = $('btn-fuse');
  const fuseRing = $('fuse-ring');
  const btnFire = $('btn-fire');
  const btnShake = $('btn-shake');
  const shakeFlakes = $('shake-flakes');
  const btnCancel = $('btn-cancel');
  const btnConfirmMode = $('btn-confirm-mode');
  const confirmModeLabel = $('confirm-mode-label');
  const finaleBanner = $('finale-banner');
  const finaleCity = $('finale-city');
  const btnSkipFinale = $('btn-skip-finale');
  const modalCity = $('modal-city');
  const cityList = $('city-list');
  const btnCloseCity = $('btn-close-city');
  const btnBackPlay = $('btn-back-play');
  const modalResult = $('modal-result');
  const pcStampEl = modalResult.querySelector('.pc-stamp');
  const pcStampYear = $('pc-stamp-year');
  const pcKicker = $('pc-kicker');
  const pcTitle = $('pc-title');
  const pcMedal = $('pc-medal');
  const pcWish = $('pc-wish');
  const pcScore = $('pc-score');
  const pcBest = $('pc-best');
  const pcShots = $('pc-shots');
  const pcEncore = $('pc-encore');
  const btnReplay = $('btn-replay');
  const btnNextCity = $('btn-next-city');

  // ===== 图形化 HUD 部件构建 =====
  // 4 盏小灯笼（2024/2025/2026/2027）
  const lanternEls = [2024, 2025, 2026, 2027].map((y) => {
    const el = document.createElement('i');
    el.className = 'lantern';
    el.innerHTML = UI.lantern(String(y).slice(2));
    lanternsEl.appendChild(el);
    return el;
  });
  // 金丝引线 12 格充能环
  const ringSegs = [];
  (function buildRing() {
    const n = G.fuseFull, cx = 22, cy = 22, r = 19.5, gap = 0.12;
    let html = '';
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2 + gap;
      const a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 - gap;
      const p = (a) => (cx + Math.cos(a) * r).toFixed(2) + ' ' + (cy + Math.sin(a) * r).toFixed(2);
      html += '<path class="seg" d="M' + p(a0) + 'A' + r + ' ' + r + ' 0 0 1 ' + p(a1) + '"/>';
    }
    fuseRing.innerHTML = html;
    fuseRing.querySelectorAll('.seg').forEach((s) => ringSegs.push(s));
  })();
  // 摇雪球 3 颗小雪花
  const flakeEls = [];
  for (let i = 0; i < G.maxShake; i++) {
    shakeFlakes.insertAdjacentHTML('beforeend', UI.flake());
    flakeEls.push(shakeFlakes.lastElementChild);
  }

  // ===== 飘字 + 连击徽章 + 飞向灯笼的金光 =====
  const floatPops = [];
  function popText(text, worldX, worldY, color) {
    const sc = sceneApi.worldToClient(worldX, worldY, 0.25);
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.textContent = text;
    if (color) el.style.color = color;
    el.style.left = Math.max(48, Math.min(window.innerWidth - 48, sc.x)) + 'px';
    el.style.top = Math.max(96, Math.min(window.innerHeight - 70, sc.y)) + 'px';
    floatLayer.appendChild(el);
    floatPops.push({ el, y0: parseFloat(el.style.top), t: 0, dur: 0.92 });
  }

  // V4.2 特效 #7：连击小徽章（2连奶油 → 3连流金 → 4连+暖珊瑚橙红）
  function popComboBadge(combo, worldX, worldY) {
    const sc = sceneApi.worldToClient(worldX, worldY, 0.25);
    const el = document.createElement('div');
    el.className = 'combo-badge ' + (combo >= 4 ? 'c4' : combo === 3 ? 'c3' : 'c2');
    el.textContent = combo + ' 连击!';
    el.style.left = Math.max(58, Math.min(window.innerWidth - 58, sc.x + 26)) + 'px';
    el.style.top = Math.max(100, Math.min(window.innerHeight - 80, sc.y - 24)) + 'px';
    floatLayer.appendChild(el);
    floatPops.push({ el, y0: parseFloat(el.style.top), t: 0, dur: 1.05 });
  }

  // V4.2 特效 #9：合出新高年份时一道金光从雪球飞向顶部对应灯笼并叮咚点亮 + 波浪亮灯
  const flyingOrbs = [];
  function flyToLantern(worldX, worldY, lanternIdx) {
    const targetEl = lanternEls[Math.max(0, Math.min(3, lanternIdx))];
    if (!targetEl) return;
    const start = sceneApi.worldToClient(worldX, worldY, 0.25);
    const rect = targetEl.getBoundingClientRect();
    const endX = rect.left + rect.width * 0.5;
    const endY = rect.top + rect.height * 0.5;
    const orb = document.createElement('div');
    orb.className = 'lantern-orb';
    orb.style.left = start.x + 'px';
    orb.style.top = start.y + 'px';
    document.body.appendChild(orb);
    flyingOrbs.push({
      el: orb, sx: start.x, sy: start.y, ex: endX, ey: endY,
      t: 0, dur: 0.54, idx: lanternIdx
    });
  }

  let pillTimer = 0;
  function showPill(text, dur, isDanger) {
    modePill.textContent = text;
    modePill.classList.add('show');
    modePill.classList.toggle('danger', !!isDanger);
    pillTimer = dur || 1.8;
  }
  function hidePill() {
    modePill.classList.remove('show', 'danger');
    pillTimer = 0;
  }

  // ===== 交互状态（零打断单指操控） =====
  const uiState = {
    mode: 'drop',       // drop | fire | fuse
    previewBall: null,
    swipeOrigin: null,
    fuseFirst: null,
    fuseHover: null
  };

  let sceneApi = null;

  // 创建规则实例并接入音频/粒子/小人反应
  const rules = new window.NY_RULES.GameRules({
    onDrop: () => {
      if (audio) audio.drop();
      if (!save.coachDrop) { save.coachDrop = true; persist(); }
    },
    onClink: (lvl, intensity) => {
      if (audio) audio.clink(lvl, intensity);
    },
    onMerge: (info) => {
      if (audio) audio.merge(info.year, info.combo);
      const col = cfg.LEVEL_BY_YEAR[info.year].color;
      // 特效 #6：合成暖金柔光核 + 扩散光环 + 小星星与暖色彩纸（随年份放大）
      sceneApi.spawnMergeBurst(info.x, info.y, 0.14, col, info.year - 2017);
      sceneApi.spawnSparks(info.x, info.y, 0.12, col, info.isNewHigh ? 24 : 14);
      popText('+' + info.pts, info.x, info.y + 0.34, info.isNewHigh ? '#ffd978' : '#fff7e6');
      // 特效 #7：连击徽章（奶油 → 金 → 暖珊瑚红）
      if (info.combo >= 2) {
        popComboBadge(info.combo, info.x, info.y + 0.45);
      }
      if (info.isNewHigh && info.year >= 2021) {
        const sx = (info.year % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 0.9);
        const sy = 5.0 + Math.random() * 0.7;
        sceneApi.spawnBurst(sx, sy, -3.5, info.year >= 2024 ? 7 : info.year - 2021, col, 0.88);
        if (audio) audio.fireworkBoom(false);
        sceneApi.cheerCrowd(sx, sy, -3.5, 2.2, false);
        sceneApi.triggerCamShake(0.08);
        // 特效 #1 & #9：小镇彩灯与窗灯从左到右波浪点亮一遍！
        sceneApi.triggerLightWave();
        if (info.year >= 2024) {
          flyToLantern(info.x, info.y, info.year - 2024);
          showPill('点亮 ' + info.year + ' · 小镇灯火更亮了！', 1.8);
        }
      } else if (info.combo >= 2) {
        sceneApi.cheerCrowd(info.x, info.y + 1.0, 0, 1.1, false);
      }
    },
    onFever: () => {
      showPill('三连狂热 · 得分 ×2！', 1.8);
      sceneApi.triggerCamShake(0.10);
      sceneApi.triggerLightWave();
    },
    onFuseFull: () => {
      showPill('金丝引线已满充！', 1.6);
    },
    onShakeRefill: () => {
      popText('摇雪球 +1', 1.45, 2.5, '#e8d8ff');
    },
    onPopSpark: (x, y, col, n) => {
      sceneApi.spawnSparks(x, y, 0.14, col, n || 14);
      sceneApi.spawnMergeBurst(x, y, 0.14, col, 2);
    },
    onLaunch: (L) => {
      if (audio) audio.fireworkLaunch();
      showPill(cfg.SHELLS[L.kind].name + ' · 升空！', 0.9);
      if (!save.coachFire) { save.coachFire = true; save.coachDrop = true; persist(); }
    },
    onDetonate: (info) => {
      if (audio) {
        audio.fireworkBoom(info.kind >= 3);
        audio.crowdCheer(info.kind >= 3);
      }
      sceneApi.spawnBurst(info.x, info.y, -3.2, info.kind, info.shell.color, 1.24);
      sceneApi.spawnBurst(info.x + (info.x > 0 ? -2.2 : 2.2), info.y - 0.5, -3.8, 7, '#ffd778', 0.78);
      // 特效 #13：放烟花触发全套欢呼（指天/拥抱/抛帽+爱心星星）
      sceneApi.cheerCrowd(info.x, info.y, -3.2, 2.8, true);
      sceneApi.triggerCamShake(0.14);
      popText(info.shell.name + ' +' + info.gain, info.x * 0.45, 4.45, '#ffe082');
      exitMode();
    },
    onFuseStart: () => {
      if (audio) audio.fuseWire();
      showPill('金丝点火！', 0.7);
    },
    onFuseEnd: (F, cleared) => {
      if (audio) audio.fireworkBoom(false);
      sceneApi.triggerCamShake(0.14);
      // 特效 #15：终点合体冒一圈璀璨金光环+彩纸
      sceneApi.spawnMergeBurst(F.b.x, F.b.y, 0.16, '#ffd66b', 6);
      sceneApi.cheerCrowd(F.b.x, F.b.y + 1.0, 0, 1.8, false);
      if (cleared > 0) popText('炸开 ' + cleared + ' 颗 +' + cleared * 35, 0, 3.5, '#ffd978');
      exitMode();
    },
    onShake: () => {
      if (audio) audio.shakeGlobe();
      sceneApi.triggerCamShake(0.12);
      showPill('摇啊摇 · 雪花飞舞！', 1.2);
    },
    onNewYear: () => {
      // 倒数 3-2-1 结束后在 scene.js 零点时刻正式奏响跨年钟声与孔明灯
      enterFinaleUi();
    },
    onShowEnd: () => {
      openResultCard(true);
    },
    onGameOver: () => {
      openResultCard(false);
    }
  });

  // ===== 初始化 3D 场景 =====
  const initialCityIdx = Math.max(0, Math.min(cfg.CITIES.length - 1, save.city | 0));
  rules.reset(initialCityIdx);
  sceneApi = window.NY_SCENE.createGameScene(canvas, rules.city);

  // V4.2 特效 #17：绑定跨年 3-2-1 暖金大倒数动画
  sceneApi.setCountdownHandler((num) => {
    if (num > 0) {
      countdownNum.textContent = String(num);
      countdownNum.classList.remove('pop');
      void countdownNum.offsetWidth;
      countdownNum.classList.add('pop');
    } else {
      countdownNum.classList.remove('pop');
      finaleBanner.classList.add('show');
    }
  });

  const previewMode = (() => { try { return new URLSearchParams(location.search).get('preview') || ''; } catch (_) { return ''; } })();
  // ?mute=1：测试/录屏用，直接打开游戏自己的静音开关（写入 audio.js 的静音键，不动玩家存档）
  try { if (new URLSearchParams(location.search).get('mute') === '1' && audio && !audio.muted) audio.toggle(); } catch (_) {}

  // 开场两朵柔和暖金欢迎烟花
  if (!previewMode) {
    setTimeout(() => {
      if (rules.state === 'play') {
        sceneApi.spawnBurst(-2.2, 5.2, -4.0, 7, '#ffd778', 0.85);
        sceneApi.spawnBurst(2.4, 5.4, -4.4, 0, '#ff9cc8', 0.72);
        sceneApi.cheerCrowd(0, 5.2, -4.0, 2.2);
      }
    }, 350);
  }

  function updateSoundIcon() {
    const m = audio ? audio.muted : false;
    icoOn.style.display = m ? 'none' : 'block';
    icoOff.style.display = m ? 'block' : 'none';
    btnSound.classList.toggle('muted', m);
  }
  updateSoundIcon();

  function exitMode() {
    uiState.mode = 'drop';
    uiState.previewBall = null;
    uiState.swipeOrigin = null;
    uiState.fuseFirst = null;
    uiState.fuseHover = null;
    hudBottom.style.display = rules.state === 'play' ? 'grid' : 'none';
    hudCancel.style.display = 'none';
  }

  function enterFinaleUi(showTitleNow) {
    exitMode();
    finaleCity.textContent = rules.city.name + ' · 新年快乐';
    if (showTitleNow) finaleBanner.classList.add('show');
    else finaleBanner.classList.remove('show');
    btnSkipFinale.classList.add('show');
    if (hudTop) hudTop.style.opacity = '0';
    hudBottom.style.display = 'none';
    hudCancel.style.display = 'none';
  }

  // ===== HUD 刷新（只在值变化时写 DOM） =====
  let lastLit = -1, lastScore = -1, lastCharge = -1, lastShake = -1, lastArmed = null, lastSub = '';
  function refreshHud() {
    const c = rules.city;
    if (cityNameEl.textContent !== c.name) cityNameEl.textContent = c.name;
    const dots = cityDotsEl.children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('active', i === rules.cityIdx);
      dots[i].classList.toggle('done', !!(save.stamps & (1 << i)) && i !== rules.cityIdx);
    }

    // 小灯笼：每到 2024/2025/2026/2027 亮一盏，亮起时弹一下 + 光晕
    const litCount = (rules.state === 'finale' || rules.won) ? 4 : Math.max(0, Math.min(4, rules.highest - 2023));
    if (litCount !== lastLit) {
      lanternEls.forEach((el, i) => {
        const on = i < litCount;
        if (on && !el.classList.contains('lit') && lastLit >= 0) {
          el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
          setTimeout(() => el.classList.remove('pop'), 760);
        }
        el.classList.toggle('lit', on);
      });
      lastLit = litCount;
    }

    let sub, cls = '';
    if (rules.danger > 0.05) {
      sub = '超线 ' + Math.max(0, G.dangerLimit - rules.danger).toFixed(1) + 's'; cls = 'danger';
    } else if (rules.feverTimer > 0) {
      sub = '狂热 ×2 · ' + Math.ceil(rules.feverTimer) + 's'; cls = 'fever';
    } else {
      sub = litCount >= 4 ? '跨年快乐！' : '合到 ' + (2024 + litCount);
    }
    if (sub + cls !== lastSub) {
      marqueeSub.textContent = sub;
      marqueeSub.classList.toggle('danger', cls === 'danger');
      marqueeSub.classList.toggle('fever', cls === 'fever');
      lastSub = sub + cls;
    }

    if (rules.score !== lastScore) {
      scoreVal.textContent = rules.score;
      if (lastScore >= 0 && rules.score > lastScore) {
        scoreChip.classList.remove('bump'); void scoreChip.offsetWidth; scoreChip.classList.add('bump');
      }
      lastScore = rules.score;
    }

    // 金丝引线：12 格充能环
    if (rules.charge !== lastCharge) {
      ringSegs.forEach((s, i) => s.classList.toggle('on', i < rules.charge));
      btnFuse.classList.toggle('full', rules.charge >= G.fuseFull);
      btnFuse.classList.toggle('dim', rules.charge < G.fuseFull);
      lastCharge = rules.charge;
    }

    // 放烟花：罐里有可发射球时发光呼吸，否则安静暗态
    const armed = rules.balls.some(b => rules.canLaunchBall(b));
    if (armed !== lastArmed) {
      btnFire.classList.toggle('armed', armed);
      lastArmed = armed;
    }

    // 摇雪球：3 颗小雪花 = 剩余次数
    if (rules.shakeLeft !== lastShake) {
      flakeEls.forEach((f, i) => f.classList.toggle('off', i >= rules.shakeLeft));
      btnShake.classList.toggle('dim', rules.shakeLeft <= 0);
      lastShake = rules.shakeLeft;
    }

    if (uiState.mode === 'fire') {
      confirmModeLabel.textContent = uiState.previewBall ? ('发射 ' + uiState.previewBall.year + ' 烟花') : '点选 2021+ 球';
    } else if (uiState.mode === 'fuse') {
      confirmModeLabel.textContent = uiState.fuseFirst ? ('再点另一颗 ' + uiState.fuseFirst.year) : '点选一对同年球';
    }
  }

  // ===== 明信片结算 =====
  function fillResultCard(won, stats) {
    const c = rules.city;
    pcStampYear.textContent = won ? '2027' : String(rules.highest);
    pcKicker.textContent = won ? 'NEW YEAR POSTCARD' : 'SO CLOSE';
    pcTitle.textContent = won ? (c.name + ' · 跨年快乐') : '水晶球装满啦';
    pcWish.textContent = won ? c.wish : ('最高合到 ' + rules.highest + '，还差 ' + (2027 - rules.highest) + ' 步就能点亮 ' + c.name + ' 的 2027 烟花大秀！');
    pcScore.textContent = stats.score;
    pcBest.textContent = stats.best + (stats.isNew ? '!' : '');
    // 烟花数 = 本场实际发射次数；名字列表按发射顺序去重，二者同源（rules.encore 每次发射 push 一次）
    pcShots.textContent = stats.encore.length;
    const uniq = Array.from(new Set(stats.encore)).map(y => cfg.SHELLS[y - 2021].name);
    pcEncore.innerHTML = '';
    if (uniq.length) {
      pcEncore.append('本场烟花：');
      const b = document.createElement('b');
      b.textContent = uniq.join(' · ');
      pcEncore.appendChild(b);
    } else {
      pcEncore.textContent = '小镇坐标：' + c.subtitle;
    }
    const nextIdx = (rules.cityIdx + 1) % cfg.CITIES.length;
    btnNextCity.textContent = '下一站 · ' + cfg.CITIES[nextIdx].name;
    // V4.2 特效 #21：已点亮城市显示金色纪念章 + 邮戳“咚”地盖下去！
    if (pcMedal) pcMedal.classList.toggle('show', !!won);
    if (pcStampEl) {
      pcStampEl.classList.remove('slam');
      void pcStampEl.offsetWidth;
      if (won) {
        pcStampEl.classList.add('slam');
        if (audio) setTimeout(() => audio.stampThump(), 180);
      }
    }
  }

  function openResultCard(won) {
    finaleBanner.classList.remove('show');
    btnSkipFinale.classList.remove('show');
    countdownNum.classList.remove('pop');
    if (hudTop) hudTop.style.opacity = '1';
    hudBottom.style.display = 'none';
    hudCancel.style.display = 'none';
    // 预览模式（?preview=...）只演示，不写入邮戳 / 最高分
    if (won && !previewMode) save.stamps = (save.stamps || 0) | (1 << rules.cityIdx);
    const isNew = !previewMode && rules.score > save.best;
    if (!previewMode) { save.best = Math.max(save.best, rules.score); persist(); }
    fillResultCard(won, { score: rules.score, best: Math.max(save.best, rules.score), isNew, encore: rules.encore.slice() });
    modalResult.classList.add('open');
  }

  function startCity(idx) {
    cancelGesture();
    while (floatPops.length) floatPops.pop().el.remove();
    uiState.rescue = null;
    modalCity.classList.remove('open');
    modalResult.classList.remove('open');
    finaleBanner.classList.remove('show');
    btnSkipFinale.classList.remove('show');
    countdownNum.classList.remove('pop');
    if (skyTint) skyTint.style.opacity = '0';
    while (flyingOrbs.length) { flyingOrbs.pop().el.remove(); }
    if (hudTop) hudTop.style.opacity = '1';
    if (audio) { audio.setFinale(false); audio.setFever(false); }
    save.city = idx;
    persist();
    rules.reset(idx);
    exitMode();
    hidePill();
    sceneApi.setCity(rules.city);
    sceneApi.spawnBurst(-2.0, 5.2, -4.0, 7, rules.city.accent, 0.85);
    sceneApi.cheerCrowd(0, 5.2, -4.0, 1.8);
    refreshHud();
  }

  // ===== 城市面板：4 张小明信片（迷你地标插画 + 城市名 + 已点亮邮戳） =====
  function openCityModal() {
    if (rules.state !== 'play' || activePid !== null) return;
    const confirm = $('city-confirm');
    confirm.hidden = true;
    confirm.onclick = null;
    const perks = ['经典合成', '烟花得分 ×1.5', '球向中心聚拢', '三连合成补一次摇晃'];
    cityList.innerHTML = '';
    cfg.CITIES.forEach((c, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'city-card' + (i === rules.cityIdx ? ' current' : '');
      const stamped = !!(save.stamps & (1 << i));
      btn.innerHTML = UI.cityArt(c.id) +
        '<span class="cc-name">' + c.name + '</span>' +
        '<span class="cc-sub">' + c.subtitle + '</span>' +
        '<span class="cc-perk">' + perks[i] + '</span>' +
        (i === rules.cityIdx ? '<span class="cc-tag">当前</span>' : '') +
        (stamped ? UI.stamp() : '');
      btn.addEventListener('click', () => {
        if (i === rules.cityIdx) { modalCity.classList.remove('open'); return; }
        if (!(rules.drops || rules.launches || rules.merges || rules.shakeLeft < G.maxShake || rules.activeLaunch || rules.activeFuse)) {
          startCity(i);
          return;
        }
        for (const el of cityList.children) el.classList.toggle('selected', el === btn);
        confirm.textContent = '结束本局，去' + c.name + '重开';
        confirm.hidden = false;
        confirm.onclick = () => startCity(i);
        confirm.scrollIntoView({block:'nearest'});
      });
      cityList.appendChild(btn);
    });
    modalCity.classList.add('open');
  }

  // ===== 按钮事件绑定 =====
  btnSound.addEventListener('click', () => {
    if (audio) { audio.unlock(); audio.toggle(); updateSoundIcon(); }
  });
  btnCity.addEventListener('click', openCityModal);
  btnCloseCity.addEventListener('click', () => modalCity.classList.remove('open'));
  btnBackPlay.addEventListener('click', () => modalCity.classList.remove('open'));
  btnSkipFinale.addEventListener('click', () => rules.finishShow());
  btnReplay.addEventListener('click', () => startCity(rules.cityIdx));
  btnNextCity.addEventListener('click', () => startCity((rules.cityIdx + 1) % cfg.CITIES.length));

  btnFuse.addEventListener('click', () => {
    if (audio) audio.unlock();
    if (rules.state !== 'play' || activePid !== null || rules.activeLaunch || rules.activeFuse || rules.shakeTimer > 0) return;
    if (rules.charge < G.fuseFull) { showPill('再合成 ' + (G.fuseFull - rules.charge) + ' 次充满引线', 1.5); return; }
    if (!rules.hasAnyPairable()) { showPill('罐内暂无可连的同年球', 1.5); return; }
    uiState.mode = 'fuse';
    uiState.fuseFirst = null;
    uiState.fuseHover = null;
    hudBottom.style.display = 'none';
    hudCancel.style.display = 'grid';
    showPill('点选两颗相同年份的球', 2.2);
    refreshHud();
  });

  btnFire.addEventListener('click', () => {
    if (audio) audio.unlock();
    if (rules.state !== 'play' || activePid !== null || rules.activeLaunch || rules.activeFuse || rules.shakeTimer > 0) return;
    if (!rules.balls.some(b => rules.canLaunchBall(b))) {
      showPill('合出 2021+ 就能放烟花', 1.5);
      return;
    }
    uiState.mode = 'fire';
    uiState.previewBall = null;
    hudBottom.style.display = 'none';
    hudCancel.style.display = 'grid';
    showPill('点选 2021–2026 球预览发射', 2.2);
    refreshHud();
  });

  btnShake.addEventListener('click', () => {
    if (audio) audio.unlock();
    if (rules.state !== 'play' || activePid !== null || rules.activeLaunch || rules.activeFuse || rules.shakeTimer > 0) return;
    if (rules.shakeLeft <= 0) { showPill('连续合成 ' + rules.city.shakeBonusCombo + ' 次补充摇雪球', 1.6); return; }
    rules.triggerShake(Math.random() < 0.5 ? -1 : 1);
    refreshHud();
  });

  btnCancel.addEventListener('click', () => { exitMode(); hidePill(); refreshHud(); });

  btnConfirmMode.addEventListener('click', () => {
    if (uiState.mode === 'fire' && uiState.previewBall) rules.launchBall(uiState.previewBall);
  });

  // ===== 单指零打断核心手势 =====
  function findBallAt(wx, wy, pad) {
    let hit = null, best = Infinity;
    for (const b of rules.balls) {
      const d = Math.hypot(b.x - wx, b.y - wy);
      if (d <= b.r + (pad || 0.22) && d < best) { best = d; hit = b; }
    }
    return hit;
  }

  let activePid = null;
  let downStart = null;
  let downBall = null;
  let swipingShell = false;
  function cancelGesture() {
    if (activePid !== null && canvas.hasPointerCapture(activePid)) canvas.releasePointerCapture(activePid);
    activePid = null;
    downStart = downBall = null;
    swipingShell = false;
    uiState.previewBall = uiState.fuseHover = uiState.fuseFirst = null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (audio) audio.unlock();
    if (rules.state === 'finale') { rules.finishShow(); return; }
    if (rules.state !== 'play' || activePid !== null || rules.activeLaunch || rules.activeFuse || modalCity.classList.contains('open')) return;
    activePid = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    const wp = sceneApi.clientToWorld(e.clientX, e.clientY);
    downStart = { consumed: rules.shakeTimer > 0 || uiState.mode !== "drop", cx: e.clientX, cy: e.clientY, wx: wp.x, wy: wp.y };
    swipingShell = false;
    downBall = findBallAt(wp.x, wp.y, 0.24);

    if (uiState.mode === 'fire') {
      if (downBall && rules.canLaunchBall(downBall)) {
        uiState.previewBall = downBall;
        showPill(rules.describeLaunch(downBall), 3.0);
        refreshHud();
      }
      return;
    }

    if (uiState.mode === 'fuse') {
      if (!downBall) return;
      if (uiState.fuseFirst && downBall !== uiState.fuseFirst && downBall.year === uiState.fuseFirst.year) {
        uiState.fuseHover = downBall;
        rules.triggerFuse(uiState.fuseFirst, downBall);
        return;
      }
      if (rules.pairable(downBall)) {
        uiState.fuseFirst = downBall;
        uiState.fuseHover = null;
        showPill('已选 ' + downBall.year + '，再点另一颗同年球', 2.4);
        refreshHud();
      } else {
        showPill('这颗球没有同年伙伴', 1.2);
      }
      return;
    }

    if (!downBall || !rules.canLaunchBall(downBall)) rules.setAimX(wp.x);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePid || !downStart) return;
    const wp = sceneApi.clientToWorld(e.clientX, e.clientY);
    const dyPx = downStart.cy - e.clientY;

    if (uiState.mode === 'fuse') {
      if (!uiState.fuseFirst) return;
      const h = findBallAt(wp.x, wp.y, 0.26);
      uiState.fuseHover = h && h !== uiState.fuseFirst && h.year === uiState.fuseFirst.year ? h : null;
      return;
    }

    if (uiState.mode === 'fire') {
      if (uiState.previewBall && dyPx < -26) {
        uiState.previewBall = null;
        showPill('已取消预览，点选球发射', 1.2);
      }
      return;
    }

    if (rules.shakeTimer > 0) {
      rules.setShakeTilt((e.clientX - downStart.cx) / 90);
      return;
    }

    if (downBall && rules.canLaunchBall(downBall) && dyPx >= 28) {
      downStart.consumed = true;
      swipingShell = true;
      uiState.previewBall = downBall;
      showPill(rules.describeLaunch(downBall) + ' · 松手发射', 3.0);
      return;
    }
    if (swipingShell && dyPx < 16) {
      swipingShell = false;
      uiState.previewBall = null;
      showPill('已划回取消', 0.9);
      return;
    }

    if (!downStart.consumed) rules.setAimX(wp.x);
  });

  function finishPointer(e) {
    if (e.pointerId !== activePid) return;
    const wp = sceneApi.clientToWorld(e.clientX, e.clientY);
    const dyPx = downStart ? downStart.cy - e.clientY : 0;

    if (swipingShell && uiState.previewBall) {
      if (dyPx >= 28) rules.launchBall(uiState.previewBall);
      else showPill('已取消发射', 0.9);
      uiState.previewBall = null;
      swipingShell = false;
    } else if (downStart && !downStart.consumed && uiState.mode === 'drop' && rules.state === 'play' && rules.shakeTimer <= 0) {
      rules.setAimX(wp.x);
      rules.dropBall(wp.x);
    }

    activePid = null;
    downStart = null;
    downBall = null;
    refreshHud();
  }

  canvas.addEventListener('pointerup', finishPointer);
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, e => {
      if (e.pointerId !== activePid) return;
      cancelGesture();
      hidePill();
      refreshHud();
    });
  }
  window.addEventListener('blur', () => { if (activePid !== null) cancelGesture(); });

  // ===== 首局引导：场景里的半透明小手 =====
  // 阶段 A（还没落过球）：小手在待落球下方左右滑一下；
  // 阶段 B：小手按住罐里一颗 2021+ 球往上划，留下一道金色轨迹。
  // 第一次落球后只保留阶段 B；第一次放烟花后彻底不再出现（存档 coachFire）。
  let coachT = 0;
  function updateCoach(dt) {
    const modalOpen = modalCity.classList.contains('open') || modalResult.classList.contains('open');
    const shell = rules.balls.find(b => rules.canLaunchBall(b));
    const wantDrop = !save.coachDrop;
    const active = rules.danger <= .05 && !save.coachFire && !previewMode && rules.state === 'play' && uiState.mode === 'drop' &&
      !modalOpen && activePid === null && rules.shakeTimer <= 0 && !rules.activeLaunch && !rules.activeFuse &&
      (wantDrop || shell);
    if (!active) {
      if (coachLayer.style.display !== 'none') coachLayer.style.display = 'none';
      coachT = 0;
      return;
    }
    if (coachLayer.style.display === 'none') coachLayer.style.display = '';
    const SWAY = wantDrop ? 1.5 : 0;     // 左右滑时长
    const SWIPE = shell ? 1.9 : 0;       // 上划时长
    const period = SWAY + SWIPE + 0.5;
    coachT = (coachT + dt) % period;
    const t = coachT;
    let hx = 0, hy = 0, op = 0, sc = 1, trailH = 0, trailOp = 0, tapOp = 0, tapSc = 1;
    if (t < SWAY) {
      const aim = sceneApi.worldToClient(rules.aimX, G.dropY - 0.25, 0);
      const k = t / SWAY;
      hx = aim.x + Math.sin(k * Math.PI * 2) * 46;
      hy = aim.y + 18;
      op = Math.min(1, k * 6, (1 - k) * 6) * 0.82;
    } else if (t < SWAY + SWIPE) {
      const p = sceneApi.worldToClient(shell.x, shell.y, 0);
      const k = (t - SWAY) / SWIPE;
      const press = Math.min(1, k / 0.22);          // 移入并按下
      const up = Math.max(0, Math.min(1, (k - 0.3) / 0.45)); // 往上划
      const ease = 1 - Math.pow(1 - up, 2);
      // 指尖按在球的下半部，露出年份数字
      const pr = Math.abs(sceneApi.worldToClient(shell.x, shell.y - shell.r * 0.9, 0).y - p.y);
      hx = p.x + 10;
      hy = p.y + pr - ease * 72;
      sc = k < 0.3 ? 1 - 0.12 * press : 0.9;
      op = Math.min(1, press * 2, (1 - k) * 5) * 0.85;
      tapOp = k > 0.16 && k < 0.42 ? 1 - Math.abs(k - 0.29) / 0.13 : 0;
      tapSc = 0.6 + (k - 0.16) * 3;
      trailH = ease * 72;
      trailOp = up > 0 ? Math.min(1, (1 - k) * 4) : 0;
      coachTrail.style.left = (p.x + 4) + 'px';
      coachTrail.style.top = (p.y + pr - trailH) + 'px';
    }
    // 指尖（SVG 左上约 16,6）对准目标点
    coachHand.style.transform = 'translate(' + (hx - 16).toFixed(1) + 'px,' + (hy - 6).toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
    coachHand.style.opacity = op.toFixed(3);
    coachTap.style.opacity = Math.max(0, tapOp).toFixed(3);
    coachTap.style.transform = 'scale(' + Math.max(0.4, tapSc).toFixed(3) + ')';
    coachTrail.style.height = trailH.toFixed(1) + 'px';
    coachTrail.style.opacity = trailOp.toFixed(3);
  }

  // ===== 主循环 =====
  let lastT = performance.now();
  const tray = $('next-tray'), orb = $('next-orb'), rescue = $('rescue'), arrow = $('rescue-pointer');
  function updateGuidance() {
    const play = rules.state === 'play' && !previewMode && uiState.mode === 'drop';
    const warn = play && rules.danger > .05 && !rules.activeLaunch && !rules.activeFuse &&
      !uiState.previewBall && rules.shakeTimer <= 0;
    if (!warn) uiState.rescue = null;
    else if (!rules.canLaunchBall(uiState.rescue)) uiState.rescue = rules.rescueBall();
    const b = uiState.rescue;
    let tip = '';
    if (warn) {
      if (b) tip = '上划 ' + b.year + ' 放烟花救场';
      else if (rules.charge >= G.fuseFull && rules.hasAnyPairable()) tip = '点引线，连两颗同年球';
      else if (rules.shakeLeft > 0 && rules.shakeCooldown <= 0) tip = '点摇雪球，摇开拥挤的球';
    }
    rescue.hidden = !tip || modePill.classList.contains('show');
    if (rescue.textContent !== tip) rescue.textContent = tip;
    arrow.hidden = !b;
    if (b) {
      const p = sceneApi.worldToClient(b.x,b.y+b.r,0);
      arrow.style.transform = 'translate(' + Math.round(p.x-10) + 'px,' + Math.round(p.y-24) + 'px)';
    }
    tray.hidden = !play || !!tip || !!uiState.previewBall || modePill.classList.contains('show');
    if (!tray.hidden && orb.textContent !== String(rules.soonYear)) {
      const lvl = cfg.LEVEL_BY_YEAR[rules.soonYear];
      orb.style.setProperty('--jewel', lvl.color);
      orb.style.setProperty('--core', lvl.core);
      orb.textContent = lvl.year;
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;

    if (!document.hidden && !modalCity.classList.contains('open')) {
      if (audio) {
        audio.setFever(rules.state === 'play' && rules.feverTimer > 0);
        audio.tick(dt);
      }
      rules.update(dt);
      if (uiState.fuseFirst && !rules.balls.includes(uiState.fuseFirst)) {
        uiState.fuseFirst = uiState.fuseHover = null;
        if (uiState.mode === 'fuse') showPill('球已合成，请重新选择', 1.2);
      }
      if (uiState.previewBall && !rules.balls.includes(uiState.previewBall)) {
        uiState.previewBall = null;
        if (swipingShell || uiState.mode === 'fire') showPill('球已合成', 1.2);
      }
      updateGuidance();
      sceneApi.sync(rules, uiState, dt);
      refreshHud();
      updateCoach(dt);

      // V4.2 特效 #12：烟花炸开时天空边缘极轻柔短暂染色（严控上限 0.22 防过曝泛白）
      if (skyTint) {
        const fl = sceneApi.getFlash();
        if (fl.intensity > 0.04) {
          skyTint.style.setProperty('--tint-col', fl.color);
          skyTint.style.opacity = Math.min(0.22, fl.intensity * 0.22).toFixed(3);
        } else if (skyTint.style.opacity !== '0') {
          skyTint.style.opacity = '0';
        }
      }

      // V4.2 特效 #9：飞向顶部小灯笼的暖金光粒动画
      for (let i = flyingOrbs.length - 1; i >= 0; i--) {
        const o = flyingOrbs[i];
        o.t += dt;
        const k = Math.min(1, o.t / o.dur);
        const ease = 1 - Math.pow(1 - k, 2.2);
        const cx = o.sx + (o.ex - o.sx) * ease + Math.sin(k * Math.PI) * 34;
        const cy = o.sy + (o.ey - o.sy) * ease - Math.sin(k * Math.PI) * 38;
        o.el.style.left = cx.toFixed(1) + 'px';
        o.el.style.top = cy.toFixed(1) + 'px';
        o.el.style.transform = 'scale(' + (1.15 - k * 0.45).toFixed(2) + ')';
        if (k >= 1) {
          o.el.remove();
          flyingOrbs.splice(i, 1);
          const lEl = lanternEls[o.idx];
          if (lEl) {
            lEl.classList.remove('pop'); void lEl.offsetWidth; lEl.classList.add('pop');
            setTimeout(() => lEl.classList.remove('pop'), 760);
          }
          if (audio) audio.lanternChime(o.idx);
        }
      }

      if (pillTimer > 0) {
        pillTimer -= dt;
        if (pillTimer <= 0) hidePill();
      }

      for (let i = floatPops.length - 1; i >= 0; i--) {
        const p = floatPops[i];
        p.t += dt;
        const k = p.t / p.dur;
        if (k >= 1) { p.el.remove(); floatPops.splice(i, 1); continue; }
        p.el.style.top = (p.y0 - k * 42) + 'px';
        p.el.style.opacity = String(1 - Math.pow(k, 1.8));
      }
    }
  }
  refreshHud();
  requestAnimationFrame(loop);

  // ===== 仅用于预览 / 自动化 QA 的辅助接口 =====
  // 预览用一致的示例数据：4 次发射 = 4 种烟花名，烟花数与列表一致
  const DEMO_ENCORE = [2021, 2022, 2024, 2025];
  const triggerFinaleDemo = (startAtPeak) => {
    rules.encore = DEMO_ENCORE.slice();
    rules.launches = DEMO_ENCORE.length;
    rules.highest = 2027;
    rules.score = Math.max(rules.score, 2888);
    rules.state = 'finale';
    rules.won = true;
    rules.finaleTime = startAtPeak ? 2.42 : 0;
    enterFinaleUi(!!startAtPeak);
  };

  // ?preview=finale|finale-peak|postcard（仅显式携带时生效）
  if (previewMode === 'finale') {
    triggerFinaleDemo(false);
  } else if (previewMode === 'finale-peak') {
    triggerFinaleDemo(true);
  } else if (previewMode === 'postcard') {
    // 同步直接出卡：不经过终场计时，也不写入玩家存档
    rules.encore = DEMO_ENCORE.slice();
    rules.launches = DEMO_ENCORE.length;
    rules.highest = 2027;
    rules.score = 2888;
    rules.won = true;
    rules.state = 'over';
    hudBottom.style.display = 'none';
    fillResultCard(true, { score: rules.score, best: Math.max(save.best, rules.score), isNew: false, encore: rules.encore.slice() });
    modalResult.classList.add('open');
  }

  window.__V4_DEBUG__ = {
    getState: () => ({
      city: rules.city.id,
      cityIdx: rules.cityIdx,
      state: rules.state,
      score: rules.score,
      highest: rules.highest,
      ballCount: rules.balls.length,
      drops: rules.drops,
      merges: rules.merges,
      launches: rules.launches,
      charge: rules.charge,
      shakeLeft: rules.shakeLeft,
      stats: sceneApi.getStats()
    }),
    getBallsScreen: () => rules.balls.map(b => ({
      id: b.id, year: b.year, wx: b.x, wy: b.y,
      screen: sceneApi.worldToClient(b.x, b.y, 0)
    })),
    dropAt: (x) => rules.dropBall(x),
    previewBall: (year) => {
      const b = rules.balls.find(q => q.year === year && rules.canLaunchBall(q));
      if (b) { uiState.previewBall = b; showPill(rules.describeLaunch(b) + ' · 松手发射', 3.0); }
      return !!b;
    },
    launchYear: (year) => {
      const b = rules.balls.find(q => q.year === year && rules.canLaunchBall(q));
      if (b) return rules.launchBall(b);
      return false;
    },
    triggerShake: () => rules.triggerShake(1),
    switchCity: (idx) => startCity(idx),
    triggerFinale: triggerFinaleDemo,
    showResult: () => rules.finishShow(),
    popText: (t, x, y) => popText(t, x, y),
    popCombo: (n) => popComboBadge(n || 3, 0, 2.2),
    triggerFever: () => { rules.feverTimer = 6.5; sceneApi.triggerLightWave(); showPill('三连狂热 · 得分 ×2！', 1.8); },
    triggerDanger: (sec) => { rules.danger = sec || 1.2; },
    triggerLightWave: () => sceneApi.triggerLightWave(),
    spawnLanterns: () => sceneApi.spawnSkyLanterns(36),
    setCoachSeen: () => { save.coachDrop = true; save.coachFire = true; persist(); }
  };
})();
