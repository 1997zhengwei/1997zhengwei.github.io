// rules.js —— 午夜监控室：镇压混音 v0.3.1（10 夜完整版：花屏/幻影/窜房/限电机制）

export const TRACK_FAMILIES = {
  beat: { id: 'beat', label: '重拍', color: '#ff526f' },
  bass: { id: 'bass', label: '低频', color: '#38e8b0' },
  melody: { id: 'melody', label: '八音', color: '#ffd166' },
  fx: { id: 'fx', label: '电波', color: '#a78bfa' },
};

export const CHARACTERS = [
  {
    id: 'bear',
    name: '发条熊·阿邦',
    shortName: '阿邦',
    family: 'beat',
    role: '沉重底鼓',
    power: 16,
    heatRate: 5.5,
    coolAura: 1.5,
    accent: '#c26a3b',
    darkAccent: '#ff2e55',
    tagline: '低暴走稳重拍',
  },
  {
    id: 'rooster',
    name: '铁喙鸡·咕咚',
    shortName: '咕咚',
    family: 'beat',
    role: '急促铁鼓',
    power: 23,
    heatRate: 10.5,
    coolAura: 0,
    accent: '#eab308',
    darkAccent: '#ff6b35',
    tagline: '高频压制鼓点',
  },
  {
    id: 'rabbit',
    name: '折耳兔·蹦奇',
    shortName: '蹦奇',
    family: 'bass',
    role: '走廊低音',
    power: 18,
    heatRate: 6.5,
    coolAura: 0.8,
    accent: '#6d5ce8',
    darkAccent: '#38bdf8',
    tagline: '均衡脉冲贝斯',
  },
  {
    id: 'cat',
    name: '黑瞳猫·喵呜',
    shortName: '喵呜',
    family: 'bass',
    role: '深渊重低音',
    power: 25,
    heatRate: 12.0,
    coolAura: 0,
    accent: '#14b8a6',
    darkAccent: '#f43f5e',
    tagline: '午夜低频震慑',
  },
  {
    id: 'box',
    name: '发条偶·叮当',
    shortName: '叮当',
    family: 'melody',
    role: '催眠八音盒',
    power: 15,
    heatRate: 3.5,
    coolAura: 4.5,
    accent: '#ec4899',
    darkAccent: '#c084fc',
    tagline: '全场安抚降噪',
  },
  {
    id: 'fox',
    name: '独眼狐·赤尾',
    shortName: '赤尾',
    family: 'melody',
    role: '故障铜管',
    power: 24,
    heatRate: 10.0,
    coolAura: 0,
    accent: '#e11d48',
    darkAccent: '#fb923c',
    tagline: '狂暴主旋律',
  },
  {
    id: 'tv',
    name: '雪花屏·小噪',
    shortName: '小噪',
    family: 'fx',
    role: '监控杂音切片',
    power: 21,
    heatRate: 9.5,
    coolAura: 0,
    accent: '#0ea5e9',
    darkAccent: '#22d3ee',
    tagline: '全频干扰增幅',
  },
  {
    id: 'clown',
    name: '笑面偶·嘻哈',
    shortName: '嘻哈',
    family: 'fx',
    role: '诡异笑声拍手',
    power: 27,
    heatRate: 14.5,
    coolAura: 0,
    accent: '#9333ea',
    darkAccent: '#facc15',
    tagline: '极高危爆分王',
  },
];

export const CHAR_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

// 10 夜完整关卡：前 5 夜经典进阶，6-10 夜每夜解锁 FNAF 经典恐怖机制
export const LEVELS = [
  {
    id: 1,
    name: '第一夜 · 大厅监控',
    subtitle: '把 3 个不同频段放进监控，撑到 6:00 AM',
    badge: '入门',
    duration: 36,
    slots: 4,
    autoMidnightAt: 14,
    heatMult: 0.72,
    overloadGrace: 3.2,
    stars: [3600, 5200, 6800],
    mechanics: {},
  },
  {
    id: 2,
    name: '第二夜 · 走廊异动',
    subtitle: '后半夜全员黑化逼近，主动插午夜磁带可冲三星',
    badge: '黑化',
    duration: 40,
    slots: 4,
    autoMidnightAt: 18,
    heatMult: 0.92,
    overloadGrace: 2.7,
    stars: [4600, 6800, 9000],
    mechanics: {},
  },
  {
    id: 3,
    name: '第三夜 · 全频催眠',
    subtitle: '5 路监控全开，四频合一镇压效率最高',
    badge: '5监控',
    duration: 42,
    slots: 5,
    autoMidnightAt: 18,
    heatMult: 1.05,
    overloadGrace: 2.5,
    stars: [6800, 9800, 13200],
    mechanics: {},
  },
  {
    id: 4,
    name: '第四夜 · 高压断电',
    subtitle: '玩偶暴走加速，巧用「发条偶·叮当」安抚全场',
    badge: '高压',
    duration: 44,
    slots: 5,
    autoMidnightAt: 22,
    heatMult: 1.28,
    overloadGrace: 2.25,
    stars: [8200, 11800, 16200],
    mechanics: {},
  },
  {
    id: 5,
    name: '第五夜 · 终极 6:00 AM',
    subtitle: '全员狂暴凝视镜头，在断电前活到天亮',
    badge: '经典终夜',
    duration: 45,
    slots: 5,
    autoMidnightAt: 26,
    heatMult: 1.42,
    overloadGrace: 2.05,
    stars: [9600, 14000, 19200],
    mechanics: {},
  },
  {
    id: 6,
    name: '第六夜 · 信号雪花',
    subtitle: '监控会突然花屏！先点花屏修信号，再闪光驱离',
    badge: '雪花花屏',
    duration: 46,
    slots: 5,
    autoMidnightAt: 24,
    heatMult: 1.32,
    overloadGrace: 2.25,
    stars: [10200, 14800, 20200],
    mechanics: { staticJam: true },
  },
  {
    id: 7,
    name: '第七夜 · 幻影陷阱',
    subtitle: '空监控会闪现半透明幻影，千万别误点它！',
    badge: '幻影陷阱',
    duration: 46,
    slots: 5,
    autoMidnightAt: 24,
    heatMult: 1.38,
    overloadGrace: 2.15,
    stars: [10800, 15600, 21200],
    mechanics: { staticJam: true, phantom: true },
  },
  {
    id: 8,
    name: '第八夜 · 黑暗窜房',
    subtitle: '被闪光震退的玩偶会在黑暗里随机换房窜位！',
    badge: '黑暗窜房',
    duration: 48,
    slots: 5,
    autoMidnightAt: 26,
    heatMult: 1.45,
    overloadGrace: 2.05,
    stars: [11600, 16600, 22600],
    mechanics: { phantom: true, roaming: true },
  },
  {
    id: 9,
    name: '第九夜 · 限电危机',
    subtitle: '提前照手电耗电！忍到红灯瞬间精准驱离可回电',
    badge: '限电精准',
    duration: 48,
    slots: 5,
    autoMidnightAt: 28,
    heatMult: 1.5,
    overloadGrace: 2.0,
    stars: [12200, 17400, 23600],
    mechanics: { staticJam: true, powerSave: true },
  },
  {
    id: 10,
    name: '第十夜 · 魔鬼 138 BPM',
    subtitle: '花屏+幻影+窜房+限电全开！活过终极魔鬼夜',
    badge: '魔鬼终局',
    duration: 50,
    slots: 5,
    autoMidnightAt: 32,
    heatMult: 1.58,
    overloadGrace: 1.9,
    stars: [13200, 18800, 25500],
    mechanics: { staticJam: true, phantom: true, roaming: true, powerSave: true, turboBpm: true },
  },
];

export const STAGE_CONFIG = {
  maxStrikes: 2,
  midnightScoreMult: 1.85,
  midnightHeatMult: 1.45,
  coolTapAmount: 58,
  coolTapBonus: 140,
  perfectSaveBonus: 220,
  preCoolBonus: 70,
  fixSignalBonus: 55,
  comboStepSeconds: 4.5,
  // 限电模式参数
  earlyFlashBatteryCost: 18,
  overloadSaveBatteryGain: 12,
  batteryRegenPerSec: 3.5,
  phantomBlackoutDuration: 1.6,
};

export function formatNightClock(timeLeft, duration) {
  const ratio = Math.max(0, Math.min(1, 1 - timeLeft / Math.max(1, duration)));
  const totalMinutes = Math.floor(ratio * 360);
  const hourOffset = Math.floor(totalMinutes / 60);
  const displayHour = hourOffset === 0 ? 12 : hourOffset;
  if (hourOffset >= 6) return '6:00 AM';
  return `${displayHour}:00 AM`;
}

export function getThreatStage(slot) {
  if (!slot || !slot.charId) return 0;
  if (slot.overloaded) return 3;
  if (slot.heat >= 78) return 2;
  if (slot.heat >= 45) return 1;
  return 0;
}

export function createGameState({ mode = 'challenge', levelIndex = 0, seed = 1337 } = {}) {
  const level = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex))];
  const slotCount = mode === 'freeplay' ? 5 : level.slots;
  return {
    mode,
    levelIndex: level.id - 1,
    level,
    phase: 'ready', // ready | active | jumpscare | won | lost
    timeLeft: level.duration,
    elapsed: 0,
    score: 0,
    combo: 1,
    comboTimer: 0,
    midnight: false,
    midnightManual: false,
    strikes: 0,
    maxStrikes: STAGE_CONFIG.maxStrikes,
    battery: 100, // 限电模式备用手电电量 (0..100)
    blackoutTimer: 0, // 误点幻影触发的短暂黑屏干扰
    phantomCooldown: 5.5,
    jamCooldown: 6.0,
    rngState: seed >>> 0,
    saves: 0,
    signalsFixed: 0,
    phantomHits: 0,
    overloadsTriggered: 0,
    peakRate: 0,
    jumpscareCharId: null,
    slots: Array.from({ length: slotCount }, (_, idx) => ({
      index: idx,
      camId: `CAM 0${idx + 1}`,
      charId: null,
      heat: 0,
      overloaded: false,
      overloadTimer: 0,
      jammed: false,        // 信号花屏
      phantomCharId: null,  // 幻影玩偶 ID（仅在空槽闪现）
      phantomTimer: 0,
      muted: false,
      solo: false,
      pulse: 0,
    })),
    events: [],
  };
}

function nextRand(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 0xffffffff;
}

export function evaluateStage(state) {
  const activeSlots = state.slots.filter((s) => s.charId && !s.muted);
  if (activeSlots.length === 0) {
    return {
      activeCount: 0,
      uniqueFamilies: 0,
      synergyMult: 1,
      synergyLabel: '监控无信号',
      coolAura: 0,
      scorePerSec: 0,
      hasTvBoost: false,
    };
  }

  const familyCounts = {};
  let basePower = 0;
  let coolAura = 0;
  let hasTvBoost = false;

  for (const slot of activeSlots) {
    const ch = CHAR_MAP[slot.charId];
    if (!ch) continue;
    familyCounts[ch.family] = (familyCounts[ch.family] || 0) + 1;
    const dupScale = familyCounts[ch.family] === 1 ? 1 : 0.65;
    basePower += ch.power * dupScale;
    coolAura += ch.coolAura;
    if (ch.id === 'tv') hasTvBoost = true;
  }

  const uniqueFamilies = Object.keys(familyCounts).length;
  let synergyMult = 1;
  let synergyLabel = '单频监控';
  if (uniqueFamilies === 2) {
    synergyMult = 1.2;
    synergyLabel = '双频压制 ×1.2';
  } else if (uniqueFamilies === 3) {
    synergyMult = 1.48;
    synergyLabel = '三频催眠 ×1.48';
  } else if (uniqueFamilies >= 4) {
    synergyMult = 1.82;
    synergyLabel = '全频锁死 ×1.82';
  }

  if (hasTvBoost && uniqueFamilies >= 2) {
    synergyMult += 0.12;
  }

  const midnightMult = state.midnight ? STAGE_CONFIG.midnightScoreMult : 1;
  const comboMult = 1 + Math.min(0.6, (state.combo - 1) * 0.12);
  // 误点幻影黑屏期间镇压效率短暂减半
  const blackoutMult = state.blackoutTimer > 0 ? 0.5 : 1;
  const scorePerSec = basePower * synergyMult * midnightMult * comboMult * blackoutMult;

  return {
    activeCount: activeSlots.length,
    uniqueFamilies,
    synergyMult,
    synergyLabel,
    coolAura,
    scorePerSec,
    hasTvBoost,
  };
}

export function placeCharacter(state, slotIndex, charId) {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'jumpscare') {
    return { ok: false, reason: 'ended' };
  }
  if (!CHAR_MAP[charId]) return { ok: false, reason: 'invalid-char' };
  if (slotIndex < 0 || slotIndex >= state.slots.length) return { ok: false, reason: 'invalid-slot' };
  if (state.slots[slotIndex].charId === charId) return { ok: false, reason: 'already-in-slot' };

  if (state.phase === 'ready') {
    state.phase = 'active';
    state.events.push({ type: 'start' });
  }

  for (const s of state.slots) {
    if (s.charId === charId && s.index !== slotIndex) {
      s.charId = null;
      s.heat = 0;
      s.overloaded = false;
      s.overloadTimer = 0;
      s.jammed = false;
      s.muted = false;
      s.solo = false;
    }
  }

  const slot = state.slots[slotIndex];
  const replaced = slot.charId;
  slot.charId = charId;
  slot.heat = 0;
  slot.overloaded = false;
  slot.overloadTimer = 0;
  slot.jammed = false;
  slot.phantomCharId = null;
  slot.phantomTimer = 0;
  slot.muted = false;
  slot.pulse = 1;

  state.events.push({ type: 'place', slotIndex, charId, replaced });
  return { ok: true, slotIndex, charId, replaced };
}

export function removeCharacter(state, slotIndex) {
  if (slotIndex < 0 || slotIndex >= state.slots.length) return { ok: false };
  const slot = state.slots[slotIndex];
  if (!slot.charId) return { ok: false };
  const prev = slot.charId;
  slot.charId = null;
  slot.heat = 0;
  slot.overloaded = false;
  slot.overloadTimer = 0;
  slot.jammed = false;
  slot.muted = false;
  slot.solo = false;
  state.events.push({ type: 'remove', slotIndex, charId: prev });
  return { ok: true, charId: prev };
}

export function toggleMidnight(state, forceOn = null) {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'jumpscare') {
    return { ok: false };
  }
  if (state.mode === 'challenge') {
    if (state.midnight) return { ok: false, reason: 'already-midnight' };
    if (state.phase === 'ready') {
      state.phase = 'active';
      state.events.push({ type: 'start' });
    }
    state.midnight = true;
    state.midnightManual = true;
    state.events.push({ type: 'midnight', manual: true });
    return { ok: true, midnight: true };
  }
  state.midnight = forceOn === null ? !state.midnight : Boolean(forceOn);
  state.events.push({ type: 'midnight', manual: true, midnight: state.midnight });
  return { ok: true, midnight: state.midnight };
}

function performRoamSwap(state, slotIndex) {
  const fromSlot = state.slots[slotIndex];
  if (!fromSlot || !fromSlot.charId) return null;

  // 优先窜到空闲槽位；如果没有空闲槽位，与另一非过载槽位互换
  const emptyCandidates = state.slots.filter((s) => s.index !== slotIndex && !s.charId);
  let target = null;
  if (emptyCandidates.length > 0) {
    target = emptyCandidates[Math.floor(nextRand(state) * emptyCandidates.length)];
    target.charId = fromSlot.charId;
    target.heat = fromSlot.heat;
    target.overloaded = false;
    target.overloadTimer = 0;
    target.jammed = false;
    target.phantomCharId = null;
    target.phantomTimer = 0;
    fromSlot.charId = null;
    fromSlot.heat = 0;
    fromSlot.overloaded = false;
    fromSlot.overloadTimer = 0;
    fromSlot.jammed = false;
  } else {
    const swapCandidates = state.slots.filter((s) => s.index !== slotIndex && !s.overloaded);
    if (swapCandidates.length === 0) return null;
    target = swapCandidates[Math.floor(nextRand(state) * swapCandidates.length)];
    const tmpChar = target.charId;
    const tmpHeat = target.heat;
    const tmpJam = target.jammed;
    target.charId = fromSlot.charId;
    target.heat = fromSlot.heat;
    target.jammed = false;
    fromSlot.charId = tmpChar;
    fromSlot.heat = tmpHeat;
    fromSlot.jammed = tmpJam;
  }

  state.events.push({ type: 'roam', from: slotIndex, to: target.index, charId: target.charId });
  return target.index;
}

export function tapSlot(state, slotIndex) {
  if (slotIndex < 0 || slotIndex >= state.slots.length) return { ok: false };
  const slot = state.slots[slotIndex];

  // 1. 误点幻影陷阱（空槽位里闪现的故障幻影）
  if (!slot.charId && slot.phantomCharId && state.mode === 'challenge' && state.phase === 'active') {
    const pChar = slot.phantomCharId;
    slot.phantomCharId = null;
    slot.phantomTimer = 0;
    state.phantomHits += 1;
    state.blackoutTimer = STAGE_CONFIG.phantomBlackoutDuration;
    state.combo = Math.max(1, state.combo - 1);
    state.events.push({ type: 'phantom-trap', slotIndex, charId: pChar });
    return { ok: true, action: 'phantom-trap' };
  }

  if (!slot.charId) return { ok: false };

  if (state.mode === 'freeplay') {
    slot.muted = !slot.muted;
    state.events.push({ type: 'mute-slot', slotIndex, muted: slot.muted });
    return { ok: true, action: 'mute', muted: slot.muted };
  }

  if (state.phase !== 'active') return { ok: false };

  // 2. 如果监控正在花屏，第一下先“修复信号”
  if (slot.jammed) {
    slot.jammed = false;
    state.signalsFixed += 1;
    state.score += STAGE_CONFIG.fixSignalBonus;
    state.events.push({ type: 'fix-signal', slotIndex, bonus: STAGE_CONFIG.fixSignalBonus });
    return { ok: true, action: 'fix-signal', bonus: STAGE_CONFIG.fixSignalBonus };
  }

  // 3. 过载紧贴镜头 -> 精准闪光驱离（限电模式下不耗电反而回电！）
  if (slot.overloaded) {
    const urgent = slot.overloadTimer <= state.level.overloadGrace * 0.45;
    const bonus = urgent ? STAGE_CONFIG.perfectSaveBonus : STAGE_CONFIG.coolTapBonus;
    const savedCharId = slot.charId;
    slot.overloaded = false;
    slot.overloadTimer = 0;
    slot.heat = 10;
    slot.pulse = 1;
    state.saves += 1;
    state.score += bonus;
    state.combo = Math.min(6, state.combo + 1);
    state.comboTimer = STAGE_CONFIG.comboStepSeconds;

    if (state.level.mechanics.powerSave) {
      state.battery = Math.min(100, state.battery + STAGE_CONFIG.overloadSaveBatteryGain);
    }

    state.events.push({
      type: 'save',
      slotIndex,
      charId: savedCharId,
      bonus,
      urgent,
    });

    // 第 8、10 夜：震退后黑暗窜房
    if (state.level.mechanics.roaming) {
      performRoamSwap(state, slotIndex);
    }

    return { ok: true, action: 'save', bonus, urgent };
  }

  // 4. 提前手电照退（限电模式下需消耗手电电量）
  if (slot.heat >= 35) {
    if (state.level.mechanics.powerSave) {
      if (state.battery < STAGE_CONFIG.earlyFlashBatteryCost) {
        state.events.push({ type: 'low-battery', slotIndex });
        return { ok: false, reason: 'low-battery' };
      }
      state.battery = Math.max(0, state.battery - STAGE_CONFIG.earlyFlashBatteryCost);
    }
    slot.heat = Math.max(0, slot.heat - STAGE_CONFIG.coolTapAmount);
    slot.pulse = 0.7;
    state.score += STAGE_CONFIG.preCoolBonus;
    state.saves += 1;
    state.events.push({ type: 'cool', slotIndex, charId: slot.charId, bonus: STAGE_CONFIG.preCoolBonus });
    return { ok: true, action: 'cool', bonus: STAGE_CONFIG.preCoolBonus };
  }

  slot.pulse = 0.5;
  state.events.push({ type: 'pet', slotIndex, charId: slot.charId });
  return { ok: true, action: 'pet' };
}

export function stepGame(state, dt) {
  state.events = [];
  if (state.phase !== 'active') return state.events;

  const clampedDt = Math.min(0.1, Math.max(0, dt));
  state.elapsed += clampedDt;

  if (state.mode === 'freeplay') {
    for (const s of state.slots) {
      if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - clampedDt * 3);
    }
    return state.events;
  }

  state.timeLeft = Math.max(0, state.timeLeft - clampedDt);

  if (state.blackoutTimer > 0) {
    state.blackoutTimer = Math.max(0, state.blackoutTimer - clampedDt);
  }

  if (state.level.mechanics.powerSave && state.battery < 100) {
    state.battery = Math.min(100, state.battery + STAGE_CONFIG.batteryRegenPerSec * clampedDt);
  }

  if (!state.midnight && state.timeLeft <= state.level.autoMidnightAt) {
    state.midnight = true;
    state.events.push({ type: 'midnight', manual: false });
  }

  if (state.combo > 1) {
    state.comboTimer -= clampedDt;
    if (state.comboTimer <= 0) {
      state.combo = Math.max(1, state.combo - 1);
      state.comboTimer = STAGE_CONFIG.comboStepSeconds;
    }
  }

  const evalInfo = evaluateStage(state);
  if (evalInfo.scorePerSec > state.peakRate) {
    state.peakRate = evalInfo.scorePerSec;
  }
  state.score += evalInfo.scorePerSec * clampedDt;

  // 机制：监控花屏干扰（第 6、7、9、10 夜）
  if (state.level.mechanics.staticJam) {
    state.jamCooldown -= clampedDt;
    if (state.jamCooldown <= 0) {
      const candidates = state.slots.filter((s) => s.charId && !s.jammed && s.heat >= 55);
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(nextRand(state) * candidates.length)];
        pick.jammed = true;
        state.events.push({ type: 'static-jam', slotIndex: pick.index });
        state.jamCooldown = state.midnight ? 5.2 : 7.5;
      } else {
        state.jamCooldown = 1.8;
      }
    }
  }

  // 机制：空监控幻影陷阱（第 7、8、10 夜）
  if (state.level.mechanics.phantom) {
    for (const s of state.slots) {
      if (s.phantomCharId) {
        s.phantomTimer -= clampedDt;
        if (s.phantomTimer <= 0) {
          s.phantomCharId = null;
          s.phantomTimer = 0;
        }
      }
    }
    state.phantomCooldown -= clampedDt;
    if (state.phantomCooldown <= 0) {
      const empties = state.slots.filter((s) => !s.charId && !s.phantomCharId);
      if (empties.length > 0) {
        const pickSlot = empties[Math.floor(nextRand(state) * empties.length)];
        const pickChar = CHARACTERS[Math.floor(nextRand(state) * CHARACTERS.length)];
        pickSlot.phantomCharId = pickChar.id;
        pickSlot.phantomTimer = 4.0;
        state.events.push({ type: 'phantom-spawn', slotIndex: pickSlot.index, charId: pickChar.id });
        state.phantomCooldown = state.midnight ? 5.5 : 7.5;
      } else {
        state.phantomCooldown = 2.5;
      }
    }
  }

  const activeCount = evalInfo.activeCount;
  const globalHeatMult =
    state.level.heatMult * (state.midnight ? STAGE_CONFIG.midnightHeatMult : 1);

  for (const slot of state.slots) {
    if (slot.pulse > 0) slot.pulse = Math.max(0, slot.pulse - clampedDt * 3.5);
    if (!slot.charId) continue;

    const ch = CHAR_MAP[slot.charId];
    if (slot.overloaded) {
      slot.overloadTimer -= clampedDt;
      if (slot.overloadTimer <= 0) {
        state.strikes += 1;
        slot.overloaded = false;
        slot.overloadTimer = 0;
        slot.jammed = false;
        slot.heat = 25;
        state.combo = 1;
        state.events.push({
          type: 'blast',
          slotIndex: slot.index,
          charId: slot.charId,
          strikes: state.strikes,
        });
        if (state.strikes >= state.maxStrikes) {
          state.phase = 'jumpscare';
          state.jumpscareCharId = slot.charId;
          state.events.push({
            type: 'jumpscare',
            slotIndex: slot.index,
            charId: slot.charId,
          });
          return state.events;
        }
      }
    } else {
      const crowdFactor = 0.88 + activeCount * 0.05;
      const netHeatRate = Math.max(
        1.2,
        ch.heatRate * globalHeatMult * crowdFactor - evalInfo.coolAura
      );
      slot.heat = Math.min(100, slot.heat + netHeatRate * clampedDt);
      if (slot.heat >= 100) {
        slot.overloaded = true;
        slot.overloadTimer = state.level.overloadGrace;
        state.overloadsTriggered += 1;
        state.events.push({
          type: 'overload',
          slotIndex: slot.index,
          charId: slot.charId,
        });
      }
    }
  }

  if (state.timeLeft <= 0) {
    const stars = getStarCount(state.score, state.level);
    state.phase = stars >= 1 ? 'won' : 'lost';
    state.events.push({
      type: state.phase === 'won' ? 'win' : 'lose-score',
      score: Math.round(state.score),
      stars,
    });
  }

  return state.events;
}

export function getStarCount(score, level) {
  const s = Math.round(score);
  if (s >= level.stars[2]) return 3;
  if (s >= level.stars[1]) return 2;
  if (s >= level.stars[0]) return 1;
  return 0;
}

export function getNextTargetHint(score, level) {
  const s = Math.round(score);
  if (s < level.stars[0]) {
    return `距离 1 星还差 ${level.stars[0] - s} 镇压值`;
  }
  if (s < level.stars[1]) {
    return `距离 2 星还差 ${level.stars[1] - s} 镇压值`;
  }
  if (s < level.stars[2]) {
    return `距离 3 星还差 ${level.stars[2] - s} 镇压值`;
  }
  return '已达 3 星镇压巅峰！试试挑战更高夜数或魔鬼终局';
}
