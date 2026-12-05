// rules.js —— 《8号午夜走廊 3D》10 夜完整战役 + 24 种 3D 空间与玩偶异常库

export const ANOMALIES = [
  // —— A. 机械玩偶心理恐怖异常（11种） ——
  {
    id: 'bear_stare',
    category: 'doll',
    tier: 1,
    title: '发条熊转头死盯',
    reveal: '发条熊的眼窝变黑并转头死死盯着你！',
    scareChar: 'bear',
  },
  {
    id: 'bear_tilt',
    category: 'doll',
    tier: 1,
    title: '发条熊歪头凝视',
    reveal: '发条熊的头诡异地歪斜了近 30 度！',
    scareChar: 'bear',
  },
  {
    id: 'bear_jaw',
    category: 'doll',
    tier: 1,
    title: '发条熊裂颚露齿',
    reveal: '发条熊的机械下颚大张，露出了双排金属齿！',
    scareChar: 'bear',
  },
  {
    id: 'bear_gone',
    category: 'doll',
    tier: 1,
    title: '发条熊凭空消失',
    reveal: '展柜里的发条熊不见了，底座上只剩三道红爪痕！',
    scareChar: 'bear',
  },
  {
    id: 'press_glass',
    category: 'doll',
    tier: 1,
    title: '玩偶紧贴玻璃柜',
    reveal: '发条熊冲到玻璃最前面，举起双爪按在玻璃上！',
    scareChar: 'bear',
  },
  {
    id: 'extra_puppet',
    category: 'doll',
    tier: 1,
    title: '多出第四只木偶',
    reveal: '陈列柜里多出了一只不该存在的紫泪木偶！',
    scareChar: 'puppet',
  },
  {
    id: 'rabbit_ear',
    category: 'doll',
    tier: 2,
    title: '折耳兔断耳垂落',
    reveal: '折耳兔的一只长耳朵折断垂落并冒出红点！',
    scareChar: 'rabbit',
  },
  {
    id: 'fox_patch',
    category: 'doll',
    tier: 2,
    title: '独眼狐掀开眼罩',
    reveal: '独眼狐的金边眼罩不见了，露出两只猩红发光眼！',
    scareChar: 'fox',
  },
  {
    id: 'dark_trio',
    category: 'doll',
    tier: 2,
    title: '玩偶全员黑化',
    reveal: '三只机械玩偶同时变成深暗外壳与发光黑瞳！',
    scareChar: 'bear',
  },
  {
    id: 'giant_bear',
    category: 'doll',
    tier: 1,
    title: '发条熊异常巨化',
    reveal: '展柜中央的发条熊离奇膨胀变大，礼帽顶到柜顶！',
    scareChar: 'bear',
  },
  {
    id: 'turned_away',
    category: 'doll',
    tier: 2,
    title: '玩偶集体背过身',
    reveal: '展柜里的三只玩偶全都转过去背对着你面壁！',
    scareChar: 'puppet',
  },

  // —— B. 3D 走廊纵深与环境诡异异常（13种） ——
  {
    id: 'door_blocker',
    category: 'env',
    tier: 1,
    title: '黑影熊堵在门口',
    reveal: '走廊尽头逃生门正前方站着一只黑影发条熊！',
    scareChar: 'bear',
  },
  {
    id: 'floating_table',
    category: 'env',
    tier: 1,
    title: '披萨圆桌离地悬空',
    reveal: '右前方的 3D 披萨圆桌整个浮在半空中！',
    scareChar: 'rabbit',
  },
  {
    id: 'vent_eyes',
    category: 'env',
    tier: 2,
    title: '通风管道亮红眼',
    reveal: '头顶 3D 金属通风口里亮起了一双猩红发光眼睛！',
    scareChar: 'fox',
  },
  {
    id: 'lights_out',
    category: 'env',
    tier: 1,
    title: '走廊顶灯全灭',
    reveal: '头顶日光灯全部熄灭了，走廊陷入异常漆黑！',
    scareChar: 'bear',
  },
  {
    id: 'poster_cry',
    category: 'env',
    tier: 1,
    title: '海报笑脸流黑泪',
    reveal: '右墙海报里的笑脸变成了黑眼流泪与 HELP ME！',
    scareChar: 'puppet',
  },
  {
    id: 'neon_run',
    category: 'env',
    tier: 1,
    title: '霓虹招牌变 RUN',
    reveal: '右墙的 PIZZA 霓虹灯箱变成了猩红的 RUN!!',
    scareChar: 'fox',
  },
  {
    id: 'sign_upside',
    category: 'env',
    tier: 2,
    title: '尽头编号牌倒挂',
    reveal: '走廊尽头门上的 EXIT 编号牌上下 180° 倒挂了！',
    scareChar: 'puppet',
  },
  {
    id: 'pizza_eye',
    category: 'env',
    tier: 1,
    title: '桌上的披萨睁眼',
    reveal: '圆桌披萨中央鼓起了一颗巨大的发光机械红眼！',
    scareChar: 'rabbit',
  },
  {
    id: 'cam_watch',
    category: 'env',
    tier: 2,
    title: '监控转头死盯你',
    reveal: '右上角 3D 安保摄像头转过来正对着你狂闪红灯！',
    scareChar: 'fox',
  },
  {
    id: 'footprints',
    category: 'env',
    tier: 1,
    title: '地板出现机油脚印',
    reveal: '棋盘瓷砖地板上多出一串黑色大熊机油脚印！',
    scareChar: 'bear',
  },
  {
    id: 'red_light',
    category: 'env',
    tier: 1,
    title: '走廊顶灯红光警报',
    reveal: '头顶日光灯变成了诡异的暗红色警报光！',
    scareChar: 'bear',
  },
  {
    id: 'door_smile',
    category: 'env',
    tier: 2,
    title: '出口门多出笑脸',
    reveal: '走廊尽头的逃生铁门正中多出一张惨白机械笑脸！',
    scareChar: 'puppet',
  },
  {
    id: 'mirror_hall',
    category: 'env',
    tier: 2,
    title: '整条走廊左右镜像',
    reveal: '整条 3D 走廊左右镜像翻转——展柜跑到右边去了！',
    scareChar: 'bear',
  },
];

export const ANOMALY_MAP = Object.fromEntries(ANOMALIES.map((a) => [a.id, a]));

// 10 夜完整递增战役（从 4 间入门一直打到 10 间零容错魔鬼廊）
export const LEVELS = [
  {
    id: 1,
    name: '第一夜 · 短廊试探',
    shortName: '第1夜',
    badge: '4间·入门',
    targetRooms: 4,
    timePerRoom: 15,
    maxMistakes: 2,
    maxTier: 1,
    anomalyChance: 0.6,
    mods: {},
    stars: [1100, 1650, 2150],
    subtitle: '正常前进，有异常立刻回头！连过 4 间',
  },
  {
    id: 2,
    name: '第二夜 · 细微凝视',
    shortName: '第2夜',
    badge: '5间·微异常',
    targetRooms: 5,
    timePerRoom: 14,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.6,
    mods: {},
    stars: [1450, 2150, 2800],
    subtitle: '解锁折耳、眼罩、背身等细微 3D 异常',
  },
  {
    id: 3,
    name: '第三夜 · 空间异变',
    shortName: '第3夜',
    badge: '6间·空间',
    targetRooms: 6,
    timePerRoom: 13.5,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.6,
    mods: {},
    stars: [1750, 2600, 3400],
    subtitle: '小心悬空桌、堵门黑影与通风口红眼！',
  },
  {
    id: 4,
    name: '第四夜 · 走廊深处',
    shortName: '第4夜',
    badge: '7间·进阶',
    targetRooms: 7,
    timePerRoom: 13,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.6,
    mods: {},
    stars: [2100, 3100, 4050],
    subtitle: '全 24 种 3D 异常随机出没，连过 7 间',
  },
  {
    id: 5,
    name: '第五夜 · 8号标准廊',
    shortName: '第5夜',
    badge: '8间·标准',
    targetRooms: 8,
    timePerRoom: 12.5,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.58,
    mods: {},
    stars: [2400, 3550, 4650],
    subtitle: '经典 8 号午夜走廊！盯紧展柜与右墙细节',
  },
  {
    id: 6,
    name: '第六夜 · 频闪电路',
    shortName: '第6夜',
    badge: '8间·频闪',
    targetRooms: 8,
    timePerRoom: 11.5,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.6,
    mods: { flicker: true },
    stars: [2450, 3600, 4700],
    subtitle: '走廊老旧电路偶发微闪，别被光影骗了！',
  },
  {
    id: 7,
    name: '第七夜 · 暗光手电',
    shortName: '第7夜',
    badge: '8间·暗光',
    targetRooms: 8,
    timePerRoom: 11.5,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.6,
    mods: { dimAmbience: true },
    stars: [2450, 3600, 4700],
    subtitle: '环境变暗！善用 3D 手电筒左右扫视检查',
  },
  {
    id: 8,
    name: '第八夜 · 极速心跳',
    shortName: '第8夜',
    badge: '9间·极速',
    targetRooms: 9,
    timePerRoom: 10,
    maxMistakes: 2,
    maxTier: 2,
    anomalyChance: 0.62,
    mods: { flicker: true },
    stars: [2700, 3950, 5150],
    subtitle: '每间仅 10 秒！靠直觉极速连闯 9 间',
  },
  {
    id: 9,
    name: '第九夜 · 8号零容错',
    shortName: '第9夜',
    badge: '8间·零容错',
    targetRooms: 8,
    timePerRoom: 11,
    maxMistakes: 1,
    maxTier: 2,
    anomalyChance: 0.62,
    mods: { dimAmbience: true },
    stars: [2700, 3900, 5000],
    subtitle: '硬核零容错噩梦！看走眼一次直接贴脸',
  },
  {
    id: 10,
    name: '第十夜 · 终极10号廊',
    shortName: '第10夜',
    badge: '10间·魔鬼',
    targetRooms: 10,
    timePerRoom: 10,
    maxMistakes: 1,
    maxTier: 2,
    anomalyChance: 0.64,
    mods: { dimAmbience: true, flicker: true },
    stars: [3400, 4900, 6250],
    subtitle: '10间+零容错+暗光频闪！终极火眼金睛试炼',
  },
];

function nextRand(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 0xffffffff;
}

export function createGameState({ levelIndex = 0, seed = 2026 } = {}) {
  const level = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex))];
  return {
    levelIndex: level.id - 1,
    level,
    phase: 'baseline', // baseline | active | reveal | jumpscare | won | lost
    roomNumber: 0,
    timeLeft: level.timePerRoom,
    totalElapsed: 0,
    score: 0,
    highestScoredRoom: 0,
    streak: 0,
    maxStreak: 0,
    mistakes: 0,
    maxMistakes: level.maxMistakes,
    anomalyId: null,
    usedAnomalies: [],
    spottedLog: [],
    normalStreak: 0,
    anomalyStreak: 0,
    lastResult: null,
    rngState: seed >>> 0,
  };
}

export function rollNextRoom(state) {
  const lv = state.level;
  let forceAnomaly = false;
  let forceNormal = false;

  if (state.normalStreak >= 2) forceAnomaly = true;
  if (state.anomalyStreak >= 3) forceNormal = true;

  const isAnomaly = forceAnomaly
    ? true
    : forceNormal
      ? false
      : nextRand(state) < lv.anomalyChance;

  if (!isAnomaly) {
    state.anomalyId = null;
    state.normalStreak += 1;
    state.anomalyStreak = 0;
  } else {
    const eligible = ANOMALIES.filter(
      (a) => a.tier <= lv.maxTier && !state.usedAnomalies.includes(a.id)
    );
    const pool = eligible.length > 0 ? eligible : ANOMALIES.filter((a) => a.tier <= lv.maxTier);
    const pick = pool[Math.floor(nextRand(state) * pool.length)];
    state.anomalyId = pick.id;
    state.usedAnomalies.push(pick.id);
    state.anomalyStreak += 1;
    state.normalStreak = 0;
  }

  state.timeLeft = lv.timePerRoom;
  state.phase = 'active';
  return state.anomalyId;
}

export function startPatrolFromBaseline(state) {
  if (state.phase !== 'baseline') return { ok: false };
  state.roomNumber = 1;
  rollNextRoom(state);
  return { ok: true, roomNumber: state.roomNumber, anomalyId: state.anomalyId };
}

export function submitDecision(state, choice) {
  if (state.phase === 'baseline') {
    if (choice === 'forward') {
      return { ok: true, action: 'start-patrol', ...startPatrolFromBaseline(state) };
    }
    return {
      ok: true,
      action: 'baseline-warn',
      message: '0 号走廊永远是正常基准间，先记住画面，点「开始巡逻」！',
    };
  }

  if (state.phase !== 'active') return { ok: false };

  const hasAnomaly = Boolean(state.anomalyId);
  const anomaly = hasAnomaly ? ANOMALY_MAP[state.anomalyId] : null;
  const correct = (choice === 'back' && hasAnomaly) || (choice === 'forward' && !hasAnomaly);

  if (correct) {
    state.streak += 1;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;

    const timeRatio = Math.max(0, state.timeLeft / state.level.timePerRoom);
    const basePts = 320;
    const speedBonus = Math.round(timeRatio * 220);
    const streakBonus = Math.min(180, (state.streak - 1) * 35);
    // Room numbers advance in order, even after a retreat rerolls the anomaly.
    const gained = state.roomNumber > state.highestScoredRoom ? basePts + speedBonus + streakBonus : 0;
    state.highestScoredRoom = Math.max(state.highestScoredRoom, state.roomNumber);
    state.score += gained;

    if (anomaly) {
      state.spottedLog.push({
        room: state.roomNumber,
        id: anomaly.id,
        title: anomaly.title,
      });
    }

    const clearedRoom = state.roomNumber;
    const won = clearedRoom >= state.level.targetRooms;
    state.lastResult = {
      correct: true,
      choice,
      hadAnomaly: hasAnomaly,
      anomaly,
      gained,
      clearedRoom,
      won,
    };

    if (won) {
      if (state.mistakes === 0) {
        state.score += 450;
        state.lastResult.perfectBonus = 450;
      }
      state.phase = 'won';
    } else {
      state.roomNumber += 1;
      rollNextRoom(state);
    }
    return { ok: true, ...state.lastResult };
  }

  state.mistakes += 1;
  state.streak = 0;
  const fatal = state.mistakes >= state.maxMistakes;
  const missedAnomaly = hasAnomaly && choice === 'forward';

  state.lastResult = {
    correct: false,
    choice,
    hadAnomaly: hasAnomaly,
    missedAnomaly,
    anomaly,
    fatal,
    reasonText: missedAnomaly
      ? `你错过了异常：${anomaly.reveal}`
      : '刚才一切正常，你疑神疑鬼回头了！',
  };

  if (fatal) {
    state.phase = missedAnomaly ? 'jumpscare' : 'lost';
  } else {
    state.phase = 'reveal';
  }

  return { ok: true, ...state.lastResult };
}

export function stepTimer(state, dt) {
  if (state.phase !== 'active') return null;
  const clamped = Math.min(0.1, Math.max(0, dt));
  state.totalElapsed += clamped;
  state.timeLeft = Math.max(0, state.timeLeft - clamped);

  if (state.timeLeft <= 0) {
    state.mistakes += 1;
    state.streak = 0;
    const anomaly = state.anomalyId ? ANOMALY_MAP[state.anomalyId] : null;
    const fatal = state.mistakes >= state.maxMistakes;
    state.lastResult = {
      correct: false,
      timeout: true,
      hadAnomaly: Boolean(anomaly),
      anomaly,
      fatal,
      reasonText: anomaly
        ? `犹豫太久被偷袭！刚才的异常是：${anomaly.reveal}`
        : '在走廊犹豫太久，手电熄灭被黑暗吞噬了！',
    };
    state.phase = fatal ? 'jumpscare' : 'reveal';
    return { type: 'timeout', ...state.lastResult };
  }
  return null;
}

export function continueAfterReveal(state) {
  if (state.phase !== 'reveal') return { ok: false };
  if (state.roomNumber > 1) {
    state.roomNumber -= 1;
  }
  rollNextRoom(state);
  return { ok: true, roomNumber: state.roomNumber, anomalyId: state.anomalyId };
}

export function getStarCount(score, level) {
  const s = Math.round(score);
  if (s >= level.stars[2]) return 3;
  if (s >= level.stars[1]) return 2;
  if (s >= level.stars[0]) return 1;
  return 0;
}

export function getNextTargetHint(score, level, mistakes) {
  const s = Math.round(score);
  if (s < level.stars[0]) return `距离 1 星还差 ${level.stars[0] - s} 分`;
  if (s < level.stars[1]) return `距离 2 星还差 ${level.stars[1] - s} 分`;
  if (s < level.stars[2]) {
    return mistakes > 0
      ? `距离 3 星还差 ${level.stars[2] - s} 分（零失误额外 +450 分！）`
      : `距离 3 星还差 ${level.stars[2] - s} 分（判断再快一点即可三星！）`;
  }
  return '完美火眼金睛！已达成 3 星传奇通关';
}
