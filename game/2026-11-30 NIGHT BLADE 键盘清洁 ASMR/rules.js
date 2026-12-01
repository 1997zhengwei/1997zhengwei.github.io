/**
 * rules.js — NIGHT BLADE / 暗黑电竞键盘 ASMR 深度清洁
 * 纯逻辑层：无任何 DOM / WebAudio / Three.js / Date / Math.random 依赖。
 *
 * 浏览器：<script type="module"> 直接 import。
 * Node  ：package.json 声明 "type":"module"，test-rules.cjs 用 await import() 加载。
 *
 * 坐标约定（渲染层与逻辑层共用）：
 *   键盘平面坐标以「键区左上角」为原点，单位为 u（1u = 一个标准键帽间距）。
 *   x ∈ [0, 15]，y ∈ [0, 5]，y 向下为行数增加。
 *   game.js 用 raycaster 命中机身平面后把世界坐标反算成该平面坐标。
 */

/* ------------------------------------------------------------------ *
 * 常量与配置
 * ------------------------------------------------------------------ */

export const DEFAULT_SEED = 20261130;   // 固定种子：布局与污渍完全可复现
export const TARGET = 0.985;            // 清洁度达到此值后进入收尾：一道扫光把最后零星的残渍带走 → 100%
export const LEFTOVER_HINT = 0.93;      // 到这个清洁度后，剩下的几处会闪光提示（让玩家自己把最后几粒找出来）
export const CLEAN_RATE = 2.35;         // 每秒清洁强度基数（正确工具 / 完全命中）
export const SPEED_REF = 9;             // 移动速度参考值（u/s），用于「刷得越快越有效」
export const TICK_MAX_DT = 0.25;        // 单帧最大步长，防止切后台回来时间跳变

export const TOOL_IDS = ['brush', 'cloth', 'blower'];

export const TOOLS = {
  brush:  { id: 'brush',  name: '软毛刷',       sub: '灰尘 / 碎屑 / 毛发',   key: '1', radius: 1.05, color: '#e8c98a' },
  cloth:  { id: 'cloth',  name: '超细纤维布',   sub: '指纹 / 咖啡渍',        key: '2', radius: 0.98, color: '#7fd7e8' },
  blower: { id: 'blower', name: '气吹',         sub: '键缝浮尘',             key: '3', radius: 1.62, color: '#c6a3ff' },
};

export const KIND_IDS = ['dust', 'crumb', 'hair', 'fingerprint', 'coffee', 'seamDust'];

export const STAIN_INFO = {
  dust:        { name: '灰尘',     tool: 'brush',  color: '#dcd6c6', weight: 1.00, count: 42, r: [0.10, 0.21] },
  crumb:       { name: '碎屑',     tool: 'brush',  color: '#cfa66b', weight: 1.20, count: 20, r: [0.09, 0.17] },
  hair:        { name: '毛发',     tool: 'brush',  color: '#efe9df', weight: 1.40, count: 7,  r: [0.26, 0.46] },
  fingerprint: { name: '指纹',     tool: 'cloth',  color: '#b3c6d1', weight: 1.80, count: 12, r: [0.30, 0.52] },
  coffee:      { name: '咖啡渍',   tool: 'cloth',  color: '#834a26', weight: 2.20, count: 6,  r: [0.34, 0.62] },
  seamDust:    { name: '键缝浮尘', tool: 'blower', color: '#d3cbb6', weight: 0.70, count: 28, r: [0.09, 0.18] },
};

/** 工具 × 污渍 效率矩阵。错工具效率 > 0（只低效，不扣分、不失败）。 */
export const EFFICIENCY = {
  brush:  { dust: 1.00, crumb: 1.00, hair: 1.00, fingerprint: 0.10, coffee: 0.06, seamDust: 0.16 },
  cloth:  { dust: 0.14, crumb: 0.10, hair: 0.08, fingerprint: 1.00, coffee: 1.00, seamDust: 0.05 },
  blower: { dust: 0.26, crumb: 0.20, hair: 0.10, fingerprint: 0.02, coffee: 0.02, seamDust: 1.00 },
};

/** 推荐工具（用于首屏引导与低效提示）。 */
export const TOOL_FOR_KIND = Object.fromEntries(
  KIND_IDS.map(k => [k, STAIN_INFO[k].tool])
);

/* ------------------------------------------------------------------ *
 * 键盘布局（65% 紧凑布局，原创 NIGHT BLADE 造型）
 * 每项：[键帽字符, 占位宽度 u]
 * ------------------------------------------------------------------ */

const GAP = 0.12;                       // 键帽间隙（u）
const ROW_DEFS = [
  [['ESC', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['⌫', 2]],
  [['TAB', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5]],
  [['CAPS', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['ENTER', 2.25]],
  [['SHIFT', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['SHIFT', 2.75]],
  [['CTRL', 1.25], ['ALT', 1.25], ['SPACE', 6.25], ['ALT', 1.25], ['FN', 1.25], ['◀', 1], ['▼', 1], ['▶', 1]],
];

function buildKeys() {
  const keys = [];
  ROW_DEFS.forEach((row, r) => {
    let x = 0;
    row.forEach(([label, u], c) => {
      keys.push({
        id: `k${r}_${c}`,
        row: r, col: c,
        x, y: r,
        u,                       // 占位宽（u）
        w: u - GAP,              // 键帽实际宽（u）
        d: 1 - GAP,              // 键帽实际深（u）
        cx: x + u / 2,           // 键帽中心
        cy: r + 0.5,
        label,
      });
      x += u;
    });
  });
  return keys;
}

export const KEYBOARD = {
  gap: GAP,
  rows: ROW_DEFS.length,
  keyAreaW: 15,        // 键区宽（u）
  keyAreaD: 5,         // 键区深 = 行数（u）
  // 机身包围盒，使用同一套「键盘平面坐标」（原点 = 键区左上角）
  bodyLeft: -0.9, bodyRight: 19.3,
  bodyTop: -0.75, bodyBottom: 5.75,
  centerX: 9.2, centerY: 2.5,     // 机身中心：plane → three local 的换算基准
  bodyW: 20.2, bodyD: 6.5,
  oled:  { x: 15.5, y: -0.35, w: 2.5, d: 1.2 },
  knob:  { x: 18.6, y: 0.25, r: 0.55 },
  plate: { x: 15.4, y: 1.25, w: 3.6, d: 0.85 },
  keys: buildKeys(),
};

/* ------------------------------------------------------------------ *
 * 可复现随机数
 * ------------------------------------------------------------------ */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ *
 * 污渍生成
 * ------------------------------------------------------------------ */

/**
 * 生成一个确定性的污渍集合。
 * 每个污渍：{ id, kind, x, y, r, rot, variant, amount, initial, weight, cleaned, seam }
 */
export function generateStains(seed = DEFAULT_SEED) {
  const rnd = mulberry32(seed);
  const keys = KEYBOARD.keys;
  const stains = [];
  let id = 0;

  for (const kind of KIND_IDS) {
    const info = STAIN_INFO[kind];
    const seam = kind === 'seamDust';
    for (let i = 0; i < info.count; i++) {
      const key = keys[Math.floor(rnd() * keys.length)];
      const r = info.r[0] + rnd() * (info.r[1] - info.r[0]);
      let x, y;
      if (seam) {
        // 键缝：沿键帽右边缘或下边缘，落在缝隙里
        if (rnd() < 0.58) {
          x = key.x + key.u - GAP * 0.42 + (rnd() - 0.5) * 0.06;
          y = key.cy + (rnd() - 0.5) * 0.62;
        } else {
          x = key.cx + (rnd() - 0.5) * (key.w * 0.75);
          y = key.y + key.d + GAP * 0.45 + (rnd() - 0.5) * 0.06;
        }
      } else {
        const spread = kind === 'coffee' || kind === 'fingerprint' ? 0.62 : 0.74;
        x = key.cx + (rnd() - 0.5) * key.w * spread;
        y = key.cy + (rnd() - 0.5) * key.d * spread;
      }
      x = Math.max(0.08, Math.min(KEYBOARD.keyAreaW - 0.08, x));
      y = Math.max(0.08, Math.min(KEYBOARD.keyAreaD - 0.08, y));
      const initial = 0.92 + rnd() * 0.28;
      stains.push({
        id: id++,
        kind,
        x, y, r,
        rot: rnd() * Math.PI * 2,
        variant: Math.floor(rnd() * 4),
        amount: initial,
        initial,
        weight: info.weight,
        cleaned: false,
        seam,
      });
    }
  }
  return stains;
}

/* ------------------------------------------------------------------ *
 * 游戏状态
 * ------------------------------------------------------------------ */

export function createGame(seed = DEFAULT_SEED) {
  const s = Number(seed) >>> 0;
  const stains = generateStains(s);
  const totalWeight = stains.reduce((a, b) => a + b.initial * b.weight, 0);
  return {
    seed: s,
    stains,
    started: false,
    finished: false,
    elapsed: 0,
    cleanedCount: 0,
    strokeCount: 0,
    totalWeight,
    remainingWeight: totalWeight,
    finishedAtCleanliness: 0,   // 触发清零那一刻的清洁度（用于测试断言）
    residualAtFinish: 0,        // 被强制清零的残余污渍数（用于测试断言）
  };
}

/** 就地重置为一局新游戏（保持同一 seed → 布局复现）。 */
export function reset(state, seed = state.seed) {
  const next = createGame(seed);
  Object.keys(next).forEach(k => { state[k] = next[k]; });
  return state;
}

export function start(state) {
  state.started = true;
  return state;
}

export function cleanliness(state) {
  if (state.totalWeight <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - state.remainingWeight / state.totalWeight));
}

export function percent(state) {
  return Math.round(cleanliness(state) * 100);
}

export function summary(state) {
  return {
    elapsed: Math.round(state.elapsed * 10) / 10,
    cleaned: state.cleanedCount,
    total: state.stains.length,
    percent: state.finished ? 100 : percent(state),
    finished: state.finished,
  };
}

export function remainingStains(state) {
  return state.stains.filter(s => s.amount > 0);
}

/* ------------------------------------------------------------------ *
 * 时间推进
 * ------------------------------------------------------------------ */

/** 只累计用时；没有倒计时，不产生失败。dt 由渲染层传入，切后台时不调用。 */
export function tick(state, dt) {
  if (!state.started || state.finished) return [];
  state.elapsed += Math.max(0, Math.min(dt, TICK_MAX_DT));
  return [];
}

/* ------------------------------------------------------------------ *
 * 清洁动作
 * ------------------------------------------------------------------ */

/**
 * 一次擦拭/刷扫/吹气。
 * @param {object} state
 * @param {{tool:string,x:number,y:number,dt:number,speed:number}} stroke
 *        tool  工具 id；x,y 键盘平面坐标（u）；dt 本帧秒数；speed 移动速度（u/s）
 * @returns {Array} 事件：{type:'progress'} / {type:'clean',stain,...} / {type:'complete',summary}
 */
export function applyStroke(state, stroke) {
  if (state.finished || !state.started) return [];
  const { tool, x, y } = stroke;
  const spec = TOOLS[tool];
  if (!spec) return [];

  const dt = Math.max(0, Math.min(stroke.dt || 0, TICK_MAX_DT));
  if (dt <= 0) return [];
  const speed = Math.max(0, stroke.speed || 0);
  const speedFactor = 0.55 + 0.45 * Math.min(1, speed / SPEED_REF);
  const power = CLEAN_RATE * dt * speedFactor;
  const eff = EFFICIENCY[tool];

  const events = [];
  let removed = 0;
  state.strokeCount++;

  for (const s of state.stains) {
    if (s.amount <= 0) continue;
    const dx = s.x - x, dy = s.y - y;
    // 污渍自身半径的一半计入命中范围，让大污渍边缘也能被带到
    const R = spec.radius * (stroke.reach || 1) + s.r * 0.5;   // reach：竖屏时工具作用范围放大
    const d2 = dx * dx + dy * dy;
    if (d2 > R * R) continue;

    const t = 1 - Math.sqrt(d2) / R;          // 0..1
    const falloff = t * t * (3 - 2 * t);      // smoothstep 衰减
    const delta = power * eff[s.kind] * falloff;
    if (delta <= 0) continue;

    const before = s.amount;
    s.amount = Math.max(0, before - delta);
    const used = before - s.amount;
    state.remainingWeight -= used * s.weight;
    removed += used;

    if (s.amount <= 0 && !s.cleaned) {
      s.cleaned = true;
      state.cleanedCount++;
      events.push({ type: 'clean', stain: s, tool, x: s.x, y: s.y });
    }
  }

  if (removed > 0) events.unshift({ type: 'progress', amount: removed, percent: percent(state) });

  // 达到收尾门槛后把残余污渍真正清零（渲染层用扫光演出把它们一处处带走）
  const c = cleanliness(state);
  if (c >= TARGET) events.push(...finalize(state, c));
  return events;
}

/** 把剩余污渍全部清零，并把清洁度锁定为 100%。 */
export function finalize(state, atCleanliness = cleanliness(state)) {
  if (state.finished) return [];
  const events = [];
  let residual = 0;
  for (const s of state.stains) {
    if (s.amount > 0) {
      s.amount = 0;
      residual++;
      if (!s.cleaned) {
        s.cleaned = true;
        state.cleanedCount++;
      }
      events.push({ type: 'clean', stain: s, tool: 'final', x: s.x, y: s.y });
    }
  }
  state.remainingWeight = 0;
  state.finished = true;
  state.finishedAtCleanliness = atCleanliness;
  state.residualAtFinish = residual;
  events.push({ type: 'complete', summary: summary(state) });
  return events;
}

/** 返回离给定坐标最近且仍可见的污渍（首屏引导用）。 */
export function nearestStain(state, x, y) {
  let best = null, bestD = Infinity;
  for (const s of state.stains) {
    if (s.amount <= 0) continue;
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}
