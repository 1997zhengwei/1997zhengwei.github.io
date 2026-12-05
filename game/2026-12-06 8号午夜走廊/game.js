// game.js —— 暗黑电影感交互、极简灯泡/手电电量 HUD、监控滤镜转场、断电贴脸+拉回红圈揭晓

import {
  ANOMALY_MAP,
  LEVELS,
  createGameState,
  submitDecision,
  stepTimer,
  continueAfterReveal,
  getStarCount,
  getNextTargetHint,
} from './rules.js';
import { createCorridor3D } from './scene3d.js';
import { renderIcon } from './icons.js';
import { createCorridorAudio } from './audio.js';

const PROGRESS_KEY = 'exit8-midnight-3d-v2-progress';
const BATTERY_CELLS = 8;

const el = {
  app: document.getElementById('app'),
  levelBadge: document.getElementById('levelBadge'),
  muteBtn: document.getElementById('muteBtn'),
  roomText: document.getElementById('roomText'),
  bulbsWrap: document.getElementById('bulbsWrap'),
  batteryHud: document.getElementById('batteryHud'),
  batIco: document.getElementById('batIco'),
  batCells: document.getElementById('batCells'),
  corridorStage: document.getElementById('corridorStage'),
  corridorViewport: document.getElementById('corridorViewport'),
  cctvTransition: document.getElementById('cctvTransition'),
  cctvTag: document.getElementById('cctvTag'),
  firstHint: document.getElementById('firstHint'),
  floatLayer: document.getElementById('floatLayer'),
  anomalyCircle: document.getElementById('anomalyCircle'),
  revealLine: document.getElementById('revealLine'),
  revealText: document.getElementById('revealText'),
  continueRevealBtn: document.getElementById('continueRevealBtn'),
  btnBack: document.getElementById('btnBack'),
  btnForward: document.getElementById('btnForward'),
  iconBack: document.getElementById('iconBack'),
  iconForward: document.getElementById('iconForward'),
  levelOverlay: document.getElementById('levelOverlay'),
  levelList: document.getElementById('levelList'),
  closeLevelBtn: document.getElementById('closeLevelBtn'),
  resultOverlay: document.getElementById('resultOverlay'),
  resultBadge: document.getElementById('resultBadge'),
  resultTitle: document.getElementById('resultTitle'),
  resultStars: document.getElementById('resultStars'),
  resultScore: document.getElementById('resultScore'),
  resultHint: document.getElementById('resultHint'),
  archiveBox: document.getElementById('archiveBox'),
  archiveTags: document.getElementById('archiveTags'),
  retryBtn: document.getElementById('retryBtn'),
  nextLevelBtn: document.getElementById('nextLevelBtn'),
  openLevelsBtn: document.getElementById('openLevelsBtn'),
};

const audio = createCorridorAudio();
const scene3d = createCorridor3D(el.corridorViewport, {
  onJointClick: () => audio.sfx.jointClick(),
});

let state = createGameState({ levelIndex: 0 });
let rafId = null;
let lastTs = 0;
let lockInput = false;
const timers = new Set();
let pickerOpenedAt = null;
let pausedTime = 0;
let lastHeartbeatSec = -1;
let tutorialDone = false; // 提示文字只在第一次出现

function schedule(fn, ms) {
  timers.add({ fn, due: performance.now() - pausedTime + ms });
}

function clearAllTimers() {
  timers.clear();
}

function readProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { best: {} };
    const parsed = JSON.parse(raw);
    return { best: parsed.best && typeof parsed.best === 'object' ? parsed.best : {} };
  } catch {
    return { best: {} };
  }
}

function saveProgress(levelIndex, score, stars) {
  const prog = readProgress();
  const prev = prog.best[levelIndex] || { score: 0, stars: 0 };
  prog.best[levelIndex] = {
    score: Math.max(prev.score, Math.round(score)),
    stars: Math.max(prev.stars, stars),
  };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
  } catch {
    // ignore
  }
}

function initIcons() {
  el.iconBack.innerHTML = renderIcon('uturn', 24);
  el.iconForward.innerHTML = renderIcon('forward', 26);
  el.batIco.innerHTML = renderIcon('flashlight', 14);
  el.closeLevelBtn.innerHTML = renderIcon('close', 15);
  el.batCells.innerHTML = Array.from({ length: BATTERY_CELLS }, () => '<span class="bat-cell"></span>').join('');
  updateMuteButton();
}

function updateMuteButton() {
  const muted = audio.isMuted();
  el.muteBtn.innerHTML = renderIcon(muted ? 'sound-off' : 'sound-on', 14);
  el.muteBtn.setAttribute('aria-pressed', String(muted));
}

function spawnFloat(text, color = '#d6a85a') {
  const div = document.createElement('div');
  div.className = 'float-text';
  div.textContent = text;
  div.style.color = color;
  el.floatLayer.appendChild(div);
  schedule(() => div.remove(), 1000);
}

function triggerShake() {
  el.app.classList.remove('shake');
  void el.app.offsetWidth;
  el.app.classList.add('shake');
}

function syncAudioMood() {
  const progressRatio = state.level.targetRooms > 0 ? state.roomNumber / state.level.targetRooms : 0;
  const nightBoost = ((state.level.id - 1) / 9) * 0.35;
  const tension = Math.min(1, progressRatio * 0.65 + nightBoost);
  audio.setMood({
    phase: state.phase,
    tension,
    nightId: state.level.id,
    urgent: state.phase === 'active' && state.timeLeft <= 4,
  });
}

function startLevel(levelIndex) {
  clearAllTimers();
  el.floatLayer.replaceChildren();
  if (pickerOpenedAt !== null) hideLevelSelector();
  lockInput = false;
  lastHeartbeatSec = -1;

  state = createGameState({
    levelIndex,
    seed: (Date.now() ^ ((levelIndex + 1) * 7919)) >>> 0,
  });

  el.levelOverlay.classList.add('hidden');
  el.resultOverlay.classList.add('hidden');
  el.revealLine.classList.add('hidden');
  el.anomalyCircle.classList.add('hidden');
  el.cctvTransition.classList.remove('show');

  scene3d.applyRoomState({ roomNumber: state.roomNumber, anomalyId: state.anomalyId, mods: state.level.mods });
  scene3d.setBatteryRatio(1);
  updateHUD();
}

function updateHUD() {
  syncAudioMood();
  el.levelBadge.textContent = `${state.level.shortName} ▾`;
  el.roomText.textContent = `${state.roomNumber}/${state.level.targetRooms}`;

  // 忽明忽暗的复古灯泡血量
  const remain = Math.max(0, state.maxMistakes - state.mistakes);
  let bulbsHtml = '';
  for (let i = 0; i < state.maxMistakes; i++) {
    const on = i < remain;
    bulbsHtml += `<span class="bulb-item ${on ? '' : 'off'}">${renderIcon(on ? 'bulb-on' : 'bulb-off', 16)}</span>`;
  }
  el.bulbsWrap.innerHTML = bulbsHtml;

  // 手电筒分段电池电量
  const ratio = state.phase === 'baseline' ? 1 : Math.max(0, Math.min(1, state.timeLeft / state.level.timePerRoom));
  scene3d.setBatteryRatio(ratio);
  const litCells = state.phase === 'baseline' ? BATTERY_CELLS : Math.ceil(ratio * BATTERY_CELLS);
  const urgent = state.phase === 'active' && state.timeLeft <= 4;
  el.batteryHud.classList.toggle('urgent', urgent);
  const cellNodes = el.batCells.children;
  for (let i = 0; i < cellNodes.length; i++) {
    cellNodes[i].classList.toggle('empty', i >= litCells);
  }

  // 提示文字只在第一次出现
  el.firstHint.classList.toggle('hidden', tutorialDone || state.phase !== 'baseline');
  el.btnBack.classList.toggle('muted-btn', state.phase === 'baseline');
  el.btnForward.classList.toggle('pulse-guide', state.phase === 'baseline');
}

// 走廊切换时的 3D 行走/180°转身 + 监控画面滤镜过渡
function playWalkTransition(direction, nextRoomNum, afterSwap) {
  lockInput = true;
  scene3d.playWalk(direction);

  schedule(() => {
    audio.sfx.camStatic();
    el.cctvTag.textContent = `CAM-0${nextRoomNum} // REC`;
    el.cctvTransition.classList.add('show');
  }, 190);

  schedule(() => {
    afterSwap();
    el.cctvTransition.classList.remove('show');
    lockInput = false;
  }, 390);
}

/**
 * 核心恐怖高潮演出（看漏异常或超时）：
 * 灯瞬间一黑 -> 0.22s 后对应 3D 吉祥物突然出现在正前方贴脸 + 强震动音效
 * -> 非致命：镜头拉回异常处 + 画上醒目红圈 + 底部极简一行字说明！
 * -> 致命：惊吓后直接进入结算页。
 */
function runScareThenReveal(res) {
  lockInput = true;
  const charId = res.anomaly ? res.anomaly.scareChar : 'bear';

  // 1. 瞬间断电全黑
  scene3d.triggerBlackout();
  audio.sfx.powerCut();

  // 2. 灯一闪，那只吉祥物突然贴脸冲出 + 震动
  schedule(() => {
    scene3d.playJumpscare(charId);
    audio.sfx.jumpscare();
    triggerShake();
  }, 220);

  // 3. 惊吓结束后：致命直接结算；非致命拉回异常处画红圈 + 一行字说明
  schedule(() => {
    if (res.fatal) {
      state.phase = 'lost';
      lockInput = false;
      showResult(false, res.reasonText);
    } else {
      if (res.anomaly) {
        scene3d.focusAnomaly(res.anomaly.id);
      } else {
        scene3d.applyRoomState({ roomNumber: state.roomNumber, anomalyId: null, mods: state.level.mods });
      }
      el.revealText.textContent = res.anomaly ? res.anomaly.title : '刚才一切正常';
      el.revealLine.classList.remove('hidden');
      lockInput = false;
      updateHUD();
      if (res.anomaly) {
        // 等镜头拉近一小段后显示精准投影红圈
        schedule(() => {
          if (state.phase === 'reveal') {
            el.anomalyCircle.classList.remove('hidden');
          }
        }, 280);
      }
    }
  }, 1050);
}

function handleDecision(choice) {
  if (lockInput) return;
  if (state.phase !== 'baseline' && state.phase !== 'active') return;
  audio.unlock();

  const prevAnomaly = state.anomalyId ? ANOMALY_MAP[state.anomalyId] : null;
  const res = submitDecision(state, choice);
  if (!res.ok) return;

  if (res.action === 'baseline-warn') {
    audio.sfx.tap();
    return;
  }

  if (res.action === 'start-patrol') {
    audio.sfx.stepForward();
    playWalkTransition('forward', state.roomNumber, () => {
      scene3d.applyRoomState({ roomNumber: state.roomNumber, anomalyId: state.anomalyId, mods: state.level.mods });
      updateHUD();
    });
    return;
  }

  // 一旦完成首次判定，永久关闭引导提示文字
  tutorialDone = true;

  if (res.correct) {
    if (choice === 'back') audio.sfx.turnBack();
    else audio.sfx.stepForward();

    if (res.won) {
      updateHUD();
      showResult(true);
    } else {
      playWalkTransition(choice, state.roomNumber, () => {
        scene3d.applyRoomState({ roomNumber: state.roomNumber, anomalyId: state.anomalyId, mods: state.level.mods });
        updateHUD();
        if (res.hadAnomaly && prevAnomaly) {
          spawnFloat(prevAnomaly.title, '#d6a85a');
        }
      });
    }
    return;
  }

  // 判错了！
  if (res.missedAnomaly) {
    // 看漏异常往前走 -> 真正吓一跳（断电 -> 突然贴脸 -> 拉回异常画红圈 + 一行字）
    runScareThenReveal(res);
  } else {
    // 一切正常却疑神疑鬼回头
    triggerShake();
    audio.sfx.wrong();
    if (res.fatal) {
      showResult(false, '刚才一切正常，你疑神疑鬼回头了');
    } else {
      el.revealText.textContent = '刚才一切正常，没有异常';
      el.revealLine.classList.remove('hidden');
      updateHUD();
    }
  }
}

function showResult(won, failReason = '') {
  syncAudioMood();
  const score = Math.round(state.score);
  const stars = won ? getStarCount(score, state.level) : 0;

  if (won) {
    audio.sfx.win();
    saveProgress(state.levelIndex, score, stars);
  }

  el.resultBadge.textContent = won ? '6:00 AM 走出走廊' : '信号中断';
  el.resultBadge.classList.toggle('fail', !won);
  el.resultTitle.textContent = state.level.name;

  let starHtml = '';
  for (let i = 0; i < 3; i++) {
    starHtml += `<span class="${i < stars ? 'lit' : 'empty'}">${renderIcon(i < stars ? 'star-fill' : 'star-empty', 26)}</span>`;
  }
  el.resultStars.innerHTML = starHtml;
  el.resultScore.textContent = String(score);
  el.resultHint.textContent = won
    ? getNextTargetHint(score, state.level, state.mistakes)
    : failReason || '下次放慢手电仔细扫一遍展柜和墙面';

  if (state.spottedLog.length > 0) {
    el.archiveBox.classList.remove('hidden');
    el.archiveTags.innerHTML = state.spottedLog
      .map((item) => `<span class="archive-tag">#${item.room} ${item.title}</span>`)
      .join('');
  } else {
    el.archiveBox.classList.add('hidden');
  }

  const hasNext = won && state.levelIndex < LEVELS.length - 1;
  el.nextLevelBtn.classList.toggle('hidden', !hasNext);
  el.resultOverlay.classList.remove('hidden');
}

function openLevelSelector() {
  if (pickerOpenedAt !== null) return;
  pickerOpenedAt = performance.now();
  dragLook = null;
  audio.stop();
  el.resultOverlay.classList.add('hidden');
  for (const child of el.app.children) child.inert = child !== el.levelOverlay;
  const prog = readProgress();
  el.levelList.innerHTML = '';
  LEVELS.forEach((lv, idx) => {
    const rec = prog.best[idx] || { stars: 0 };
    let starsHtml = '';
    for (let i = 0; i < 3; i++) {
      starsHtml += `<span class="${i < rec.stars ? '' : 'empty'}">${renderIcon(i < rec.stars ? 'star-fill' : 'star-empty', 13)}</span>`;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `level-item ${state.levelIndex === idx ? 'current' : ''}`;
    btn.innerHTML = `
      <span class="level-item-name">第 ${lv.id} 夜</span>
      <span class="level-item-badge">${lv.badge}</span>
      <div class="level-item-stars">${starsHtml}</div>
    `;
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.sfx.tap();
      startLevel(idx);
    });
    el.levelList.appendChild(btn);
  });
  el.levelOverlay.classList.remove('hidden');
  el.closeLevelBtn.focus();
}

function hideLevelSelector() {
  pausedTime += performance.now() - pickerOpenedAt;
  pickerOpenedAt = null;
  lastTs = 0;
  el.levelOverlay.classList.add('hidden');
  for (const child of el.app.children) child.inert = false;
}

// 自由滑动画面环顾 3D 走廊
let dragLook = null;
el.corridorStage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.reveal-line')) return;
  audio.unlock();
  dragLook = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (!dragLook) return;
  const rect = el.corridorStage.getBoundingClientRect();
  const dx = (e.clientX - dragLook.x) / Math.max(1, rect.width);
  const dy = (e.clientY - dragLook.y) / Math.max(1, rect.height);
  dragLook.x = e.clientX;
  dragLook.y = e.clientY;
  scene3d.addLookDelta(dx, dy);
});

window.addEventListener('pointerup', () => {
  dragLook = null;
});

function loop(ts) {
  rafId = requestAnimationFrame(loop);
  if (pickerOpenedAt !== null) return;
  const gameTime = ts - pausedTime;
  for (const timer of timers) {
    if (timer.due <= gameTime) {
      timers.delete(timer);
      timer.fn();
    }
  }
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.1, (ts - lastTs) / 1000);
  lastTs = ts;

  if (state.phase === 'active' && !lockInput) {
    const ev = stepTimer(state, dt);
    const sec = Math.ceil(state.timeLeft);
    if (sec <= 4 && sec >= 1 && sec !== lastHeartbeatSec) {
      lastHeartbeatSec = sec;
      audio.sfx.heartbeat();
    }
    if (ev && ev.type === 'timeout') {
      runScareThenReveal(ev);
    }
    updateHUD();
  }

  scene3d.update(dt, gameTime * 0.001);

  // 拉回异常聚焦态：实时追踪 3D 异常的屏幕位置画红圈
  if (state.phase === 'reveal' && !el.anomalyCircle.classList.contains('hidden')) {
    const pos = scene3d.getProjectedFocusScreenPct();
    el.anomalyCircle.style.left = `${pos.xPct}%`;
    el.anomalyCircle.style.top = `${pos.yPct}%`;
  }

}

el.btnBack.addEventListener('click', () => handleDecision('back'));
el.btnForward.addEventListener('click', () => handleDecision('forward'));

el.continueRevealBtn.addEventListener('click', () => {
  if (state.phase !== 'reveal' || lockInput) return;
  audio.unlock();
  audio.sfx.stepForward();
  el.revealLine.classList.add('hidden');
  el.anomalyCircle.classList.add('hidden');
  const targetNext = Math.max(1, state.roomNumber - 1);
  playWalkTransition('back', targetNext, () => {
    continueAfterReveal(state);
    lastHeartbeatSec = -1;
    scene3d.applyRoomState({ roomNumber: state.roomNumber, anomalyId: state.anomalyId, mods: state.level.mods });
    updateHUD();
  });
});

el.muteBtn.addEventListener('click', () => {
  audio.toggleMute();
  updateMuteButton();
});

el.levelBadge.addEventListener('click', () => {
  audio.unlock();
  audio.sfx.tap();
  openLevelSelector();
});

el.closeLevelBtn.addEventListener('click', () => {
  hideLevelSelector();
  if (state.phase === 'won' || state.phase === 'lost') {
    el.resultOverlay.classList.remove('hidden');
    el.openLevelsBtn.focus();
  } else {
    el.levelBadge.focus();
  }
  audio.unlock();
});

el.retryBtn.addEventListener('click', () => {
  audio.unlock();
  startLevel(state.levelIndex);
});

el.nextLevelBtn.addEventListener('click', () => {
  audio.unlock();
  startLevel(Math.min(LEVELS.length - 1, state.levelIndex + 1));
});

el.openLevelsBtn.addEventListener('click', openLevelSelector);

window.addEventListener('resize', () => scene3d.resize());

window.addEventListener('keydown', (e) => {
  if (pickerOpenedAt !== null) return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') handleDecision('back');
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === ' ') handleDecision('forward');
});

window.__EXIT8_MIDNIGHT_3D__ = {
  getState: () => state,
  startLevel,
  openLevelSelector,
  scene3d,
};

initIcons();
startLevel(0);
rafId = requestAnimationFrame(loop);

window.addEventListener('beforeunload', () => {
  if (rafId) cancelAnimationFrame(rafId);
  clearAllTimers();
  audio.stop();
  scene3d.dispose();
});
