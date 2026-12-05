// game.js —— 午夜监控室：镇压混音 v0.3.1（10夜完整版：花屏/幻影/窜房/限电/选关）

import {
  CHARACTERS,
  CHAR_MAP,
  LEVELS,
  TRACK_FAMILIES,
  formatNightClock,
  getThreatStage,
  createGameState,
  evaluateStage,
  placeCharacter,
  removeCharacter,
  toggleMidnight,
  tapSlot,
  stepGame,
  getStarCount,
  getNextTargetHint,
} from './rules.js';
import { createBeatboxAudio } from './audio.js';
import { renderCharacterSVG, renderIcon } from './art.js';

const PROGRESS_KEY = 'midnight-cam-beatbox-v3-progress';

const el = {
  app: document.getElementById('app'),
  levelBadge: document.getElementById('levelBadge'),
  modeToggleBtn: document.getElementById('modeToggleBtn'),
  muteBtn: document.getElementById('muteBtn'),
  hudStats: document.getElementById('hudStats'),
  clockChip: document.getElementById('clockChip'),
  clockText: document.getElementById('clockText'),
  scoreText: document.getElementById('scoreText'),
  timeText: document.getElementById('timeText'),
  powerDots: document.getElementById('powerDots'),
  progressStrip: document.getElementById('progressStrip'),
  starBarFill: document.getElementById('starBarFill'),
  starM1: document.getElementById('starM1'),
  starM2: document.getElementById('starM2'),
  starM3: document.getElementById('starM3'),
  synergyPill: document.getElementById('synergyPill'),
  batteryPill: document.getElementById('batteryPill'),
  rateText: document.getElementById('rateText'),
  stageWrap: document.getElementById('stageWrap'),
  stageCanvas: document.getElementById('stageCanvas'),
  flashOverlay: document.getElementById('flashOverlay'),
  blackoutOverlay: document.getElementById('blackoutOverlay'),
  stageBannerText: document.getElementById('stageBannerText'),
  floatLayer: document.getElementById('floatLayer'),
  slotsGrid: document.getElementById('slotsGrid'),
  guidePill: document.getElementById('guidePill'),
  midnightBtn: document.getElementById('midnightBtn'),
  midnightIcon: document.getElementById('midnightIcon'),
  midnightBtnText: document.getElementById('midnightBtnText'),
  shuffleBtn: document.getElementById('shuffleBtn'),
  clearStageBtn: document.getElementById('clearStageBtn'),
  dockGrid: document.getElementById('dockGrid'),
  dragGhost: document.getElementById('dragGhost'),
  levelOverlay: document.getElementById('levelOverlay'),
  levelList: document.getElementById('levelList'),
  closeLevelBtn: document.getElementById('closeLevelBtn'),
  jumpscareOverlay: document.getElementById('jumpscareOverlay'),
  jumpscareArt: document.getElementById('jumpscareArt'),
  jumpscareSub: document.getElementById('jumpscareSub'),
  skipJumpscareBtn: document.getElementById('skipJumpscareBtn'),
  resultOverlay: document.getElementById('resultOverlay'),
  resultBadge: document.getElementById('resultBadge'),
  resultTitle: document.getElementById('resultTitle'),
  resultStars: document.getElementById('resultStars'),
  resultScore: document.getElementById('resultScore'),
  resultHint: document.getElementById('resultHint'),
  resultMeta: document.getElementById('resultMeta'),
  retryBtn: document.getElementById('retryBtn'),
  nextLevelBtn: document.getElementById('nextLevelBtn'),
  openLevelsFromResultBtn: document.getElementById('openLevelsFromResultBtn'),
};

const audio = createBeatboxAudio();
const canvasCtx = el.stageCanvas.getContext('2d');

let state = createGameState({ mode: 'challenge', levelIndex: 0 });
let selectedCharId = null;
let dragState = null;
let rafId = null;
let lastFrameTs = 0;
let jumpscareTimer = null;
let beatEnergy = 0;
let guideDismissed = false;
let prevStarLit = 0;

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
  el.midnightIcon.innerHTML = renderIcon('tape', 16);
  el.shuffleBtn.innerHTML = renderIcon('shuffle', 16);
  el.clearStageBtn.innerHTML = renderIcon('trash', 16);
  el.closeLevelBtn.innerHTML = renderIcon('close', 15);
  el.starM1.innerHTML = renderIcon('star-empty', 13);
  el.starM2.innerHTML = renderIcon('star-empty', 13);
  el.starM3.innerHTML = renderIcon('star-empty', 13);
  updateMuteButton();
}

function updateMuteButton() {
  const muted = audio.isMuted();
  el.muteBtn.innerHTML = renderIcon(muted ? 'sound-off' : 'sound-on', 15);
  el.muteBtn.setAttribute('aria-pressed', String(muted));
}

function syncAudioFromState() {
  const activeIds = state.slots
    .filter((s) => s.charId && !s.muted)
    .map((s) => s.charId);
  const turbo = state.mode === 'challenge' && Boolean(state.level.mechanics.turboBpm);
  audio.syncStage(activeIds, state.midnight, turbo);
}

function spawnFloatText(text, xPct = 50, yPct = 46, color = '#ffd166') {
  const node = document.createElement('div');
  node.className = 'float-text';
  node.textContent = text;
  node.style.left = `${xPct}%`;
  node.style.top = `${yPct}%`;
  node.style.color = color;
  el.floatLayer.appendChild(node);
  setTimeout(() => node.remove(), 900);
}

function triggerScreenShake() {
  el.app.classList.remove('shake');
  void el.app.offsetWidth;
  el.app.classList.add('shake');
}

function triggerCameraFlash() {
  el.flashOverlay.classList.remove('active');
  void el.flashOverlay.offsetWidth;
  el.flashOverlay.classList.add('active');
}

function startSession({ mode = state.mode, levelIndex = state.levelIndex } = {}) {
  clearTimeout(jumpscareTimer);
  jumpscareTimer = null;
  selectedCharId = null;
  prevStarLit = 0;

  state = createGameState({
    mode,
    levelIndex,
    seed: (Date.now() ^ (levelIndex * 9973)) >>> 0,
  });
  el.app.dataset.mode = mode;
  el.app.classList.toggle('theme-midnight', false);
  el.app.classList.toggle('theme-day', true);
  el.jumpscareOverlay.classList.add('hidden');
  el.resultOverlay.classList.add('hidden');
  setLevelSelectorVisible(false);
  el.blackoutOverlay.classList.add('hidden');

  if (mode === 'freeplay') {
    state.phase = 'active';
    el.levelBadge.textContent = '自由监听台';
    el.modeToggleBtn.textContent = '回夜班';
    el.hudStats.classList.add('hidden');
    el.progressStrip.classList.add('hidden');
    el.shuffleBtn.classList.remove('hidden');
    el.stageBannerText.textContent = 'LIVE · 拖放玩偶自由混音 · 点画面静音 · 一键黑化';
  } else {
    el.levelBadge.textContent = `第${state.level.id}夜 ▾`;
    el.modeToggleBtn.textContent = '自由监听';
    el.hudStats.classList.remove('hidden');
    el.progressStrip.classList.remove('hidden');
    el.shuffleBtn.classList.add('hidden');
    el.batteryPill.classList.toggle('hidden', !state.level.mechanics.powerSave);
    el.stageBannerText.textContent = `LIVE · ${state.level.subtitle}`;
    positionStarMarkers();
  }

  buildSlotsDOM();
  buildDockDOM();
  updateHUD();
  updateMidnightButton();
  updateGuide();
  syncAudioFromState();
}

function setLevelSelectorVisible(visible) {
  el.levelOverlay.classList.toggle('hidden', !visible);
  for (const child of el.app.children) {
    if (child !== el.levelOverlay) child.inert = visible;
  }
  lastFrameTs = 0;
}

function openLevelSelector() {
  audio.stop();
  el.resultOverlay.classList.add('hidden');
  const prog = readProgress();
  el.levelList.innerHTML = '';
  LEVELS.forEach((lv, idx) => {
    const rec = prog.best[idx] || { stars: 0, score: 0 };
    let starsHtml = '';
    for (let i = 0; i < 3; i++) {
      starsHtml += `<span class="${i < rec.stars ? '' : 'empty'}">${renderIcon(i < rec.stars ? 'star-fill' : 'star-empty', 12)}</span>`;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `level-item ${state.mode === 'challenge' && state.levelIndex === idx ? 'current' : ''}`;
    btn.innerHTML = `
      <div class="level-item-top">
        <span>第 ${lv.id} 夜</span>
        <span class="level-item-tag">${lv.badge}</span>
      </div>
      <div class="level-item-stars">${starsHtml}</div>
    `;
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.sfx.tap();
      startSession({ mode: 'challenge', levelIndex: idx });
    });
    el.levelList.appendChild(btn);
  });
  setLevelSelectorVisible(true);
  el.closeLevelBtn.focus();
}

function positionStarMarkers() {
  const maxS = state.level.stars[2];
  el.starM1.style.left = `${Math.min(96, (state.level.stars[0] / maxS) * 100)}%`;
  el.starM2.style.left = `${Math.min(96, (state.level.stars[1] / maxS) * 100)}%`;
  el.starM3.style.left = '98%';
  [el.starM1, el.starM2, el.starM3].forEach((m) => {
    m.dataset.lit = 'false';
    m.classList.remove('lit');
    m.innerHTML = renderIcon('star-empty', 13);
  });
}

function buildSlotsDOM() {
  el.slotsGrid.innerHTML = '';
  el.slotsGrid.classList.toggle('cols-5', state.slots.length === 5);

  for (const slot of state.slots) {
    const div = document.createElement('div');
    div.className = 'stage-slot';
    div.dataset.slotIndex = String(slot.index);
    div.addEventListener('click', (e) => {
      if (e.target.closest('.slot-remove')) return;
      handleSlotClick(slot.index);
    });
    el.slotsGrid.appendChild(div);
  }
  renderSlots();
}

function renderSlots() {
  const nodes = el.slotsGrid.children;
  for (let i = 0; i < state.slots.length; i++) {
    const slot = state.slots[i];
    const node = nodes[i];
    if (!node) continue;

    const threat = state.mode === 'challenge' ? getThreatStage(slot) : 0;
    const hasPhantom = !slot.charId && Boolean(slot.phantomCharId);

    node.classList.toggle('occupied', Boolean(slot.charId));
    node.classList.toggle('overloaded', slot.overloaded && !slot.jammed);
    node.classList.toggle('muted', slot.muted);
    node.classList.toggle('threat-1', threat === 1 && !slot.jammed);
    node.classList.toggle('threat-2', threat === 2 && !slot.jammed);
    node.classList.toggle('has-phantom', hasPhantom);

    if (!slot.charId) {
      if (hasPhantom) {
        const pSig = `phantom-${slot.phantomCharId}`;
        if (node.dataset.rendered !== pSig) {
          node.dataset.rendered = pSig;
          node.innerHTML = `
            <span class="cam-tag">${slot.camId}</span>
            <span class="phantom-badge">幻影干扰</span>
            <div class="slot-art phantom-wrap">${renderCharacterSVG(slot.phantomCharId, { midnight: true, threat: 2 })}</div>
            <div class="slot-name" style="color:#d8b4fe">切勿点击</div>
          `;
        }
      } else if (node.dataset.rendered !== 'empty') {
        node.dataset.rendered = 'empty';
        node.innerHTML = `
          <span class="cam-tag">${slot.camId}</span>
          <div class="slot-empty-hint">
            <span class="slot-plus">+</span>
            <span>无信号</span>
          </div>
        `;
      }
      continue;
    }

    const ch = CHAR_MAP[slot.charId];
    const renderSig = `${slot.charId}-${state.midnight ? 1 : 0}-${threat}-${slot.jammed ? 1 : 0}-${state.mode}-${slot.muted}`;
    if (node.dataset.rendered !== renderSig) {
      node.dataset.rendered = renderSig;
      node.innerHTML = `
        <span class="cam-tag">${slot.camId}</span>
        <button type="button" class="slot-remove" aria-label="切断监控">${renderIcon('close', 10)}</button>
        ${
          slot.jammed
            ? `<div class="static-jam-veil">
                 <span class="static-jam-title">信号花屏</span>
                 <span class="static-jam-sub">点此修复</span>
               </div>`
            : slot.overloaded
              ? '<span class="slot-alert-badge">闪光驱离!</span>'
              : threat === 2
                ? '<span class="slot-alert-badge" style="background:#ea580c">正在逼近</span>'
                : ''
        }
        <div class="slot-art">${renderCharacterSVG(slot.charId, { midnight: state.midnight, threat })}</div>
        <div class="slot-name">${ch.shortName}</div>
        ${
          state.mode === 'challenge'
            ? `<div class="slot-heat-bar"><div class="slot-heat-fill" style="width:${Math.round(slot.heat)}%"></div></div>`
            : `<div class="slot-name" style="color:var(--accent-gold);font-size:9px">${slot.muted ? '已静音' : TRACK_FAMILIES[ch.family].label}</div>`
        }
      `;
      const rmBtn = node.querySelector('.slot-remove');
      if (rmBtn) {
        rmBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          audio.unlock();
          if (removeCharacter(state, i).ok) {
            audio.sfx.remove();
            renderSlots();
            renderDockState();
            syncAudioFromState();
            updateHUD();
          }
        });
      }
    } else if (state.mode === 'challenge') {
      const fill = node.querySelector('.slot-heat-fill');
      if (fill) fill.style.width = `${Math.round(slot.heat)}%`;
    }
  }
}

function buildDockDOM() {
  el.dockGrid.innerHTML = '';
  for (const ch of CHARACTERS) {
    const fam = TRACK_FAMILIES[ch.family];
    const card = document.createElement('div');
    card.className = 'dock-card';
    card.dataset.charId = ch.id;
    card.innerHTML = `
      <div class="dock-art">${renderCharacterSVG(ch.id, { midnight: state.midnight, compact: true })}</div>
      <div class="dock-name">${ch.shortName}</div>
      <span class="dock-tag" style="background:${fam.color}">${fam.label}</span>
    `;
    card.addEventListener('pointerdown', (e) => onDockPointerDown(e, ch.id));
    el.dockGrid.appendChild(card);
  }
  renderDockState();
}

function renderDockState() {
  const onStageSet = new Set(state.slots.filter((s) => s.charId).map((s) => s.charId));
  const showGuideFirst =
    state.mode === 'challenge' &&
    state.levelIndex === 0 &&
    !guideDismissed &&
    onStageSet.size === 0;

  for (const card of el.dockGrid.children) {
    const id = card.dataset.charId;
    card.classList.toggle('on-stage', onStageSet.has(id));
    card.classList.toggle('selected', selectedCharId === id);
    card.classList.toggle('guide-target', showGuideFirst && id === 'bear');
    const artWrap = card.querySelector('.dock-art');
    if (artWrap && card.dataset.night !== String(state.midnight)) {
      card.dataset.night = String(state.midnight);
      artWrap.innerHTML = renderCharacterSVG(id, { midnight: state.midnight, compact: true });
    }
  }
}

function onDockPointerDown(e, charId) {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'jumpscare') return;
  audio.unlock();
  e.preventDefault();

  const startX = e.clientX;
  const startY = e.clientY;
  const session = state;
  let moved = false;

  const onMove = (mv) => {
    if (mv.pointerId !== e.pointerId || session !== state || !el.levelOverlay.classList.contains('hidden')) return;
    const dx = mv.clientX - startX;
    const dy = mv.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > 8) {
      moved = true;
      dragState = { charId };
      el.dragGhost.innerHTML = renderCharacterSVG(charId, { midnight: state.midnight });
      el.dragGhost.classList.remove('hidden');
    }
    if (moved) {
      el.dragGhost.style.left = `${mv.clientX}px`;
      el.dragGhost.style.top = `${mv.clientY}px`;
      highlightHoverSlot(mv.clientX, mv.clientY);
    }
  };

  const onUp = (up) => {
    if (up.pointerId !== e.pointerId) return;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    clearHoverSlots();
    el.dragGhost.classList.add('hidden');
    if (session !== state || !el.levelOverlay.classList.contains('hidden')) {
      dragState = null;
      return;
    }

    if (moved) {
      const slotIdx = findSlotAtPoint(up.clientX, up.clientY);
      if (slotIdx !== -1) {
        performPlace(slotIdx, charId);
      }
      dragState = null;
    } else {
      const emptySlot = state.slots.find((s) => !s.charId);
      const already = state.slots.find((s) => s.charId === charId);
      if (already) {
        handleSlotClick(already.index);
      } else if (emptySlot) {
        performPlace(emptySlot.index, charId);
      } else {
        selectedCharId = selectedCharId === charId ? null : charId;
        audio.sfx.tap();
        renderDockState();
        if (selectedCharId) {
          spawnFloatText('点任意监控画面替换玩偶', 50, 26, '#ffd166');
        }
      }
    }
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function findSlotAtPoint(x, y) {
  for (const node of el.slotsGrid.children) {
    const rect = node.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      return Number(node.dataset.slotIndex);
    }
  }
  return -1;
}

function highlightHoverSlot(x, y) {
  const idx = findSlotAtPoint(x, y);
  for (const node of el.slotsGrid.children) {
    node.classList.toggle('drop-hover', Number(node.dataset.slotIndex) === idx);
  }
}

function clearHoverSlots() {
  for (const node of el.slotsGrid.children) {
    node.classList.remove('drop-hover');
  }
}

function performPlace(slotIndex, charId) {
  const res = placeCharacter(state, slotIndex, charId);
  if (!res.ok) return;
  selectedCharId = null;
  audio.sfx.place();
  const ch = CHAR_MAP[charId];
  const xPct = ((slotIndex + 0.5) / state.slots.length) * 100;
  spawnFloatText(`CAM0${slotIndex + 1} · ${ch.shortName} 接入`, xPct, 38, TRACK_FAMILIES[ch.family].color);
  renderSlots();
  renderDockState();
  syncAudioFromState();
  updateHUD();
  updateGuide();
}

function handleSlotClick(slotIndex) {
  audio.unlock();
  if (selectedCharId) {
    performPlace(slotIndex, selectedCharId);
    return;
  }

  const res = tapSlot(state, slotIndex);
  const xPct = ((slotIndex + 0.5) / state.slots.length) * 100;

  if (!res.ok) {
    if (res.reason === 'low-battery') {
      audio.sfx.lowPower();
      spawnFloatText('手电电量不足！等红灯精准驱离', 50, 32, '#ff526f');
    }
    return;
  }

  if (res.action === 'phantom-trap') {
    audio.sfx.phantomTrap();
    triggerScreenShake();
    spawnFloatText('误点幻影！短暂黑屏干扰', xPct, 30, '#c084fc');
  } else if (res.action === 'fix-signal') {
    audio.sfx.fixSignal();
    spawnFloatText(`信号修复 +${res.bonus}`, xPct, 34, '#38bdf8');
  } else if (res.action === 'save') {
    audio.sfx.save(res.urgent);
    triggerCameraFlash();
    triggerScreenShake();
    const powerTip = state.level.mechanics.powerSave ? ' 回电!' : '';
    spawnFloatText(res.urgent ? `极限驱离 +${res.bonus}${powerTip}` : `铁门震退 +${res.bonus}${powerTip}`, xPct, 30, '#38e8b0');
    if (state.levelIndex === 0) guideDismissed = true;
    // 若触发了窜房事件
    const roamEv = state.events.find((e) => e.type === 'roam');
    if (roamEv) {
      audio.sfx.roam();
      spawnFloatText(`窜房 → CAM0${roamEv.to + 1}`, 50, 20, '#ffd166');
    }
  } else if (res.action === 'cool') {
    audio.sfx.cool();
    triggerCameraFlash();
    spawnFloatText(`手电照退 +${res.bonus || 70}`, xPct, 36, '#38bdf8');
  } else if (res.action === 'mute') {
    audio.sfx.tap();
    spawnFloatText(res.muted ? '已静音' : '恢复监听', xPct, 36, '#ffd166');
  } else {
    audio.sfx.tap();
  }

  state.events = [];
  renderSlots();
  renderDockState();
  syncAudioFromState();
  updateHUD();
  updateGuide();
}

function updateMidnightButton() {
  if (state.mode === 'freeplay') {
    el.midnightBtn.disabled = false;
    el.midnightBtn.classList.toggle('active', state.midnight);
    el.midnightBtnText.textContent = state.midnight ? '切回常规夜视监控' : '插入午夜磁带（全员黑化）';
    return;
  }
  el.midnightBtn.disabled = state.midnight;
  el.midnightBtn.classList.toggle('active', state.midnight);
  const bpmTag = state.level.mechanics.turboBpm ? ' 138BPM' : '';
  el.midnightBtnText.textContent = state.midnight
    ? `午夜黑化狂暴中${bpmTag}（镇压 ×1.85）`
    : `插入午夜磁带（主动黑化${bpmTag} ×1.85）`;
}

function updateGuide() {
  if (state.mode !== 'challenge' || state.levelIndex !== 0 || guideDismissed) {
    el.guidePill.classList.add('hidden');
    return;
  }
  const activeCount = state.slots.filter((s) => s.charId).length;
  const hasOverload = state.slots.some((s) => s.overloaded);
  if (hasOverload) {
    el.guidePill.textContent = '玩偶紧贴镜头了！快点它触发强光驱离！';
    el.guidePill.classList.remove('hidden');
  } else if (activeCount === 0) {
    el.guidePill.textContent = '点一下或拖动「阿邦」进监控，开启镇压节拍';
    el.guidePill.classList.remove('hidden');
  } else if (activeCount < 3) {
    el.guidePill.textContent = '再接入 2 个不同颜色频段的玩偶，触发多频催眠！';
    el.guidePill.classList.remove('hidden');
  } else {
    el.guidePill.classList.add('hidden');
  }
}

function updateHUD() {
  if (state.mode === 'freeplay') return;

  const evalInfo = evaluateStage(state);
  const scoreInt = Math.round(state.score);
  el.scoreText.textContent = String(scoreInt);
  el.clockText.textContent = formatNightClock(state.timeLeft, state.level.duration);
  el.timeText.textContent = `${Math.ceil(state.timeLeft)}s`;
  el.clockChip.classList.toggle('urgent', state.timeLeft <= 10 && state.phase === 'active');

  let dotsHtml = '';
  for (let i = 0; i < state.maxStrikes; i++) {
    const lost = i >= state.maxStrikes - state.strikes;
    dotsHtml += `<span class="power-dot ${lost ? 'lost' : ''}"></span>`;
  }
  el.powerDots.innerHTML = dotsHtml;

  const pct = Math.min(100, (scoreInt / state.level.stars[2]) * 100);
  el.starBarFill.style.width = `${pct}%`;

  const starsNow = getStarCount(scoreInt, state.level);
  [el.starM1, el.starM2, el.starM3].forEach((marker, idx) => {
    const isLit = starsNow >= idx + 1;
    if (marker.dataset.lit !== String(isLit)) {
      marker.dataset.lit = String(isLit);
      marker.classList.toggle('lit', isLit);
      marker.innerHTML = renderIcon(isLit ? 'star-fill' : 'star-empty', 13);
    }
  });
  if (starsNow > prevStarLit) {
    prevStarLit = starsNow;
    spawnFloatText(`镇压达成 ${starsNow} 星!`, 50, 22, '#ffd166');
  }

  el.synergyPill.textContent = state.midnight
    ? `${evalInfo.synergyLabel} · 午夜×1.85`
    : evalInfo.synergyLabel;
  el.synergyPill.classList.toggle('hot', evalInfo.uniqueFamilies >= 3 || state.midnight);

  if (state.level.mechanics.powerSave) {
    const bat = Math.round(state.battery);
    el.batteryPill.textContent = `手电 ${bat}%`;
    el.batteryPill.classList.toggle('low', bat < 25);
  }

  el.rateText.textContent = `+${Math.round(evalInfo.scorePerSec)}/秒`;
  el.blackoutOverlay.classList.toggle('hidden', state.blackoutTimer <= 0);
}

function processGameEvents(events) {
  for (const ev of events) {
    if (ev.type === 'midnight') {
      el.app.classList.toggle('theme-midnight', state.midnight);
      el.app.classList.toggle('theme-day', !state.midnight);
      audio.sfx.midnight(state.midnight);
      triggerScreenShake();
      spawnFloatText(state.midnight ? '午夜异动 · 全员黑化逼近!' : '恢复常规夜视监控', 50, 28, '#ff1f4b');
      el.stageBannerText.textContent = state.midnight
        ? state.mode === 'freeplay'
          ? 'LIVE · 午夜故障监听 · 点画面静音 · 再点按钮切回常规'
          : 'ALERT · 全员黑化狂暴！镇压 ×1.85 · 贴脸立刻闪光驱离'
        : state.mode === 'freeplay'
          ? 'LIVE · 拖放玩偶自由混音 · 点画面静音 · 一键黑化'
          : `LIVE · ${state.level.subtitle}`;
      renderSlots();
      renderDockState();
      updateMidnightButton();
      syncAudioFromState();
    } else if (ev.type === 'static-jam') {
      audio.sfx.staticJam();
      renderSlots();
    } else if (ev.type === 'phantom-spawn') {
      renderSlots();
    } else if (ev.type === 'overload') {
      audio.sfx.overload();
      renderSlots();
      updateGuide();
    } else if (ev.type === 'blast') {
      audio.sfx.blast();
      triggerScreenShake();
      spawnFloatText('玩偶撞击铁门! 备用电源 -50%', 50, 32, '#ff1f4b');
      renderSlots();
    } else if (ev.type === 'jumpscare') {
      showJumpscare(ev.charId);
    } else if (ev.type === 'win' || ev.type === 'lose-score') {
      showResult(ev.type === 'win');
    }
  }
}

function showJumpscare(charId) {
  audio.stop();
  audio.sfx.jumpscare();
  triggerScreenShake();
  const ch = CHAR_MAP[charId] || CHARACTERS[0];
  el.jumpscareArt.innerHTML = renderCharacterSVG(ch.id, { midnight: true, threat: 3 });
  el.jumpscareSub.textContent = `「${ch.name}」冲破保安室，监控信号彻底中断！`;
  el.jumpscareOverlay.classList.remove('hidden');

  clearTimeout(jumpscareTimer);
  jumpscareTimer = setTimeout(() => {
    if (state.phase === 'jumpscare') {
      state.phase = 'lost';
      el.jumpscareOverlay.classList.add('hidden');
      showResult(false, true);
    }
  }, 1900);
}

function showResult(won, fromJumpscare = false) {
  audio.stop();
  const score = Math.round(state.score);
  const stars = won ? getStarCount(score, state.level) : 0;

  if (won) {
    audio.sfx.win();
    saveProgress(state.levelIndex, score, stars);
  } else {
    audio.sfx.fail();
  }

  el.resultBadge.textContent = won ? '6:00 AM 天亮存活' : fromJumpscare ? '备用电源耗尽' : '镇压值未达标';
  el.resultBadge.classList.toggle('fail', !won);
  el.resultTitle.textContent = state.level.name;

  let starHtml = '';
  for (let i = 0; i < 3; i++) {
    starHtml += `<span class="${i < stars ? 'lit' : 'empty'}">${renderIcon(i < stars ? 'star-fill' : 'star-empty', 28)}</span>`;
  }
  el.resultStars.innerHTML = starHtml;
  el.resultScore.textContent = String(score);
  el.resultHint.textContent = fromJumpscare
    ? '提示：先点花屏修信号再闪光驱离，带「发条偶·叮当」可全队安抚'
    : getNextTargetHint(score, state.level);

  const extraMeta = [];
  extraMeta.push(`驱离 ${state.saves} 次`);
  if (state.signalsFixed > 0) extraMeta.push(`修信号 ${state.signalsFixed} 次`);
  if (state.phantomHits > 0) extraMeta.push(`误点幻影 ${state.phantomHits} 次`);
  extraMeta.push(`峰值 +${Math.round(state.peakRate)}/秒`);
  el.resultMeta.textContent = extraMeta.join(' · ');

  const hasNext = won && state.levelIndex < LEVELS.length - 1;
  el.nextLevelBtn.classList.toggle('hidden', !hasNext);
  el.resultOverlay.classList.remove('hidden');
}

function drawStageCanvas(ts) {
  const rect = el.stageWrap.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (el.stageCanvas.width !== w || el.stageCanvas.height !== h) {
    el.stageCanvas.width = w;
    el.stageCanvas.height = h;
  }

  canvasCtx.clearRect(0, 0, w, h);
  const activeCount = state.slots.filter((s) => s.charId && !s.muted).length;
  const barCount = 24;
  const barW = w / barCount;
  const t = ts * 0.004;

  const beamGrad = canvasCtx.createRadialGradient(w * 0.5, 0, w * 0.04, w * 0.5, h * 0.68, w * 0.72);
  if (state.midnight) {
    beamGrad.addColorStop(0, `rgba(255, 31, 75, ${0.22 + beatEnergy * 0.14})`);
    beamGrad.addColorStop(0.6, `rgba(34, 211, 238, ${0.06 + beatEnergy * 0.05})`);
    beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    beamGrad.addColorStop(0, `rgba(56, 232, 176, ${0.14 + beatEnergy * 0.1})`);
    beamGrad.addColorStop(0.6, `rgba(14, 165, 233, ${0.05 + beatEnergy * 0.04})`);
    beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  canvasCtx.fillStyle = beamGrad;
  canvasCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < barCount; i++) {
    const wave = Math.abs(Math.sin(t + i * 0.55));
    const amp = activeCount === 0 ? 0.05 : 0.14 + (activeCount / 5) * 0.36 * wave + beatEnergy * 0.2;
    const bh = Math.min(h * 0.34, h * amp);
    canvasCtx.fillStyle = state.midnight
      ? i % 2 === 0
        ? 'rgba(255, 31, 75, 0.22)'
        : 'rgba(34, 211, 238, 0.2)'
      : i % 2 === 0
        ? 'rgba(56, 232, 176, 0.18)'
        : 'rgba(255, 209, 102, 0.16)';
    canvasCtx.fillRect(i * barW + 2 * dpr, h - bh, Math.max(2, barW - 4 * dpr), bh);
  }
}

function loop(ts) {
  if (!el.levelOverlay.classList.contains('hidden')) {
    rafId = requestAnimationFrame(loop);
    return;
  }
  if (!lastFrameTs) lastFrameTs = ts;
  const dt = Math.min(0.1, (ts - lastFrameTs) / 1000);
  lastFrameTs = ts;

  beatEnergy = Math.max(0, beatEnergy - dt * 3.2);

  if (state.phase === 'active') {
    const events = stepGame(state, dt);
    if (events.length > 0) {
      processGameEvents(events);
    }
    if (state.mode === 'challenge') {
      updateHUD();
      renderSlots();
    }
  }

  drawStageCanvas(ts);
  rafId = requestAnimationFrame(loop);
}

audio.setOnBeat(() => {
  beatEnergy = 1;
  for (let i = 0; i < state.slots.length; i++) {
    const slot = state.slots[i];
    const node = el.slotsGrid.children[i];
    if (!node || !slot.charId || slot.muted) continue;
    node.classList.add('beat-bounce');
    setTimeout(() => node.classList.remove('beat-bounce'), 120);
  }
});

el.levelBadge.addEventListener('click', () => {
  audio.unlock();
  audio.sfx.tap();
  openLevelSelector();
});

el.closeLevelBtn.addEventListener('click', () => {
  setLevelSelectorVisible(false);
  if (state.phase === 'won' || state.phase === 'lost') {
    el.resultOverlay.classList.remove('hidden');
    el.openLevelsFromResultBtn.focus();
  } else {
    el.levelBadge.focus();
    if (state.phase === 'active') audio.start();
  }
});

el.muteBtn.addEventListener('click', () => {
  audio.toggleMute();
  updateMuteButton();
});

el.modeToggleBtn.addEventListener('click', () => {
  audio.unlock();
  audio.sfx.tap();
  const nextMode = state.mode === 'challenge' ? 'freeplay' : 'challenge';
  startSession({ mode: nextMode, levelIndex: state.levelIndex });
});

el.midnightBtn.addEventListener('click', () => {
  audio.unlock();
  const res = toggleMidnight(state);
  if (res.ok) {
    processGameEvents(state.events);
    state.events = [];
  }
});

el.clearStageBtn.addEventListener('click', () => {
  audio.unlock();
  let removed = false;
  for (let i = 0; i < state.slots.length; i++) {
    if (removeCharacter(state, i).ok) removed = true;
  }
  if (removed) {
    audio.sfx.remove();
    renderSlots();
    renderDockState();
    syncAudioFromState();
    updateHUD();
    updateGuide();
  }
});

el.shuffleBtn.addEventListener('click', () => {
  if (state.mode !== 'freeplay') return;
  audio.unlock();
  const pool = [...CHARACTERS].sort(() => Math.random() - 0.5).slice(0, state.slots.length);
  pool.forEach((ch, idx) => placeCharacter(state, idx, ch.id));
  audio.sfx.place();
  renderSlots();
  renderDockState();
  syncAudioFromState();
  spawnFloatText('随机监听频段!', 50, 32, '#ffd166');
});

el.skipJumpscareBtn.addEventListener('click', () => {
  if (state.phase !== 'jumpscare') return;
  clearTimeout(jumpscareTimer);
  state.phase = 'lost';
  el.jumpscareOverlay.classList.add('hidden');
  showResult(false, true);
});

el.retryBtn.addEventListener('click', () => {
  audio.unlock();
  startSession({ mode: 'challenge', levelIndex: state.levelIndex });
});

el.nextLevelBtn.addEventListener('click', () => {
  audio.unlock();
  const nextIdx = Math.min(LEVELS.length - 1, state.levelIndex + 1);
  startSession({ mode: 'challenge', levelIndex: nextIdx });
});

el.openLevelsFromResultBtn.addEventListener('click', openLevelSelector);

window.__MIDNIGHT_CAM_BEATBOX__ = {
  getState: () => state,
  startLevel: (idx) => startSession({ mode: 'challenge', levelIndex: idx }),
  startFreeplay: () => startSession({ mode: 'freeplay', levelIndex: state.levelIndex }),
  openLevelSelector,
  audio,
};

initIcons();
startSession({ mode: 'challenge', levelIndex: 0 });
rafId = requestAnimationFrame(loop);

window.addEventListener('beforeunload', () => {
  if (rafId) cancelAnimationFrame(rafId);
  clearTimeout(jumpscareTimer);
  audio.stop();
});
