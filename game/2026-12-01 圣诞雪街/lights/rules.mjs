// rules.mjs —— 点亮圣诞街 v2：一笔挂满整条街的灯
// 从配电箱出发，一笔经过所有挂钩（每个只挂一次），按门牌 1→2→3… 依次接上小屋，最后接上圣诞树。
// 雪松树篱挡住的两格之间不能拉线；雪人、冰场所在的格子没有挂钩。
// 关卡由固定种子生成：先随机走出一条覆盖所有挂钩的路线（保证有解），再沿路线放小屋，
// 只在「不是这条路线相邻两步」的格子之间种树篱。纯逻辑，node 可直接跑。

const SPECS = [
  { name: '松木灯屋', w: 3, h: 3, houses: 1, fence: 0.00, rocks: 0, seed: 3 },
  { name: '雪松街口', w: 3, h: 4, houses: 1, fence: 0.12, rocks: 0, seed: 21 },
  { name: '冬夜集市', w: 4, h: 4, houses: 2, fence: 0.16, rocks: 0, seed: 45 },
  { name: '山坡邮局', w: 4, h: 4, houses: 2, fence: 0.2, rocks: 1, seed: 58 },
  { name: '冰河巷', w: 4, h: 5, houses: 3, fence: 0.2, rocks: 1, seed: 71 },
  { name: '钟楼广场', w: 5, h: 5, houses: 3, fence: 0.2, rocks: 2, seed: 95 },
  { name: '姜饼胡同', w: 5, h: 5, houses: 3, fence: 0.26, rocks: 1, seed: 112 },
  { name: '驯鹿车站', w: 5, h: 6, houses: 4, fence: 0.24, rocks: 2, seed: 131 },
  { name: '铃铛桥', w: 5, h: 6, houses: 4, fence: 0.3, rocks: 2, seed: 149 },
  { name: '星光坡道', w: 6, h: 6, houses: 4, fence: 0.28, rocks: 2, seed: 167 },
  { name: '暖炉老街', w: 6, h: 6, houses: 5, fence: 0.3, rocks: 3, seed: 181 },
  { name: '圣诞大道', w: 6, h: 6, houses: 6, fence: 0.32, rocks: 2, seed: 197 },
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const edgeKey = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
const gridNeighbors = (w, h, i) => {
  const x = i % w, y = (i / w) | 0, out = [];
  if (x > 0) out.push(i - 1); if (x < w - 1) out.push(i + 1); if (y > 0) out.push(i - w); if (y < h - 1) out.push(i + w);
  return out;
};

/** 随机走一条经过全部空格的路线（Warnsdorff：优先走后续出路最少的格子） */
function tour(w, h, blocked, rnd) {
  const N = w * h, free = N - blocked.size;
  for (let attempt = 0; attempt < 600; attempt++) {
    const seen = new Uint8Array(N); blocked.forEach(b => { seen[b] = 1; });
    let cur; do cur = Math.floor(rnd() * N); while (blocked.has(cur));
    const path = [cur]; seen[cur] = 1;
    while (path.length < free) {
      const opts = gridNeighbors(w, h, cur).filter(j => !seen[j]);
      if (!opts.length) break;
      const deg = j => gridNeighbors(w, h, j).filter(k => !seen[k]).length;
      const low = Math.min(...opts.map(deg)), best = opts.filter(j => deg(j) === low);
      cur = best[Math.floor(rnd() * best.length)]; seen[cur] = 1; path.push(cur);
    }
    if (path.length === free) return path;
  }
  return null;
}

function build(spec) {
  const { w, h } = spec, N = w * h, rnd = mulberry(spec.seed * 7919 + w * 31 + h);
  let blocked, solution = null;
  while (!solution) {
    blocked = new Set();
    while (blocked.size < spec.rocks) {
      const x = 1 + Math.floor(rnd() * (w - 2)), y = 1 + Math.floor(rnd() * (h - 2));
      blocked.add(y * w + x);
    }
    solution = tour(w, h, blocked, rnd);
  }
  const free = solution.length, start = solution[0], end = solution[free - 1];
  // 小屋沿路线大致均匀分布（不放在起点、终点，也不紧挨着彼此）
  const houses = [];
  for (let k = 1; k <= spec.houses; k++) {
    const jitter = Math.round((rnd() - 0.5) * Math.max(0, free / (spec.houses + 1) - 2));
    let at = Math.round((k * (free - 1)) / (spec.houses + 1)) + jitter;
    at = Math.max(2, Math.min(free - 3, at));
    while (houses.includes(solution[at]) || houses.includes(solution[at - 1])) at++;
    houses.push(solution[Math.min(free - 2, at)]);
  }
  const onPath = new Set(); for (let i = 1; i < free; i++) onPath.add(edgeKey(solution[i - 1], solution[i]));
  const walls = new Set();
  for (let i = 0; i < N; i++) for (const j of gridNeighbors(w, h, i)) {
    if (j < i || blocked.has(i) || blocked.has(j)) continue;
    const k = edgeKey(i, j); if (!onPath.has(k) && rnd() < spec.fence) walls.add(k);
  }
  const neighbors = Array.from({ length: N }, (_, i) => blocked.has(i) ? [] : gridNeighbors(w, h, i).filter(j => !blocked.has(j) && !walls.has(edgeKey(i, j))));
  const kind = Array(N).fill('pole');
  blocked.forEach(b => { kind[b] = 'rock'; });
  kind[start] = 'start'; kind[end] = 'tree'; houses.forEach(c => { kind[c] = 'house'; });
  return { ...spec, houses, N, free, start, end, rocks: [...blocked], walls: [...walls], neighbors, kind, solution };
}

export const levels = SPECS.map(build);

export const begin = level => ({ path: [level.start], won: false, hints: 0 });
export const litHouses = (level, state) => level.houses.filter(c => state.path.includes(c)).length;
export const nextHouse = (level, state) => level.houses[litHouses(level, state)];
export const adjacent = (level, a, b) => {
  const dx = Math.abs((a % level.w) - (b % level.w)), dy = Math.abs(((a / level.w) | 0) - ((b / level.w) | 0));
  return dx + dy === 1;
};

/**
 * 把灯线拉到格子 to。返回 {state, event}：
 * wire 挂上普通挂钩 / house 接上小屋 / win 接上圣诞树 / undo 退回上一格
 * idle 无事 / repeat 已经挂过 / blocked 树篱挡住 / order 门牌顺序不对 / early 还有挂钩没挂就去接树
 */
export function grow(level, state, to) {
  if (state.won || to < 0 || level.kind[to] === 'rock') return { state, event: 'idle' };
  const path = state.path, from = path[path.length - 1];
  if (to === from) return { state, event: 'idle' };
  if (to === path[path.length - 2]) return { state: { ...state, path: path.slice(0, -1) }, event: 'undo' };
  if (!adjacent(level, from, to)) return { state, event: 'idle' };
  if (path.includes(to)) return { state, event: 'repeat' };
  if (!level.neighbors[from].includes(to)) return { state, event: 'blocked' };
  if (level.kind[to] === 'house' && nextHouse(level, state) !== to) return { state, event: 'order' };
  if (to === level.end && path.length !== level.free - 1) return { state, event: 'early' };
  const next = { ...state, path: [...path, to] };
  if (to === level.end) { next.won = true; return { state: next, event: 'win' }; }
  return { state: next, event: level.kind[to] === 'house' ? 'house' : 'wire' };
}
/** 按住已经挂过的挂钩：把后面的灯线收回来 */
export function trimTo(level, state, cell) {
  const at = state.path.indexOf(cell);
  if (at < 0 || state.won || at === state.path.length - 1) return state;
  return { ...state, path: state.path.slice(0, at + 1) };
}
export function undo(level, state) {
  if (state.path.length < 2 || state.won) return state;
  return { ...state, path: state.path.slice(0, -1) };
}

/**
 * 从当前灯线出发找一条能走完的路线。
 * 返回完整路线；走不通返回 null；搜索太久返回 undefined。
 */
export function complete(level, path, budget = 120000) {
  const N = level.N, seen = new Uint8Array(N);
  for (const r of level.rocks) seen[r] = 1;
  for (const c of path) seen[c] = 1;
  const cur = [...path];
  let houseIdx = level.houses.filter(c => path.includes(c)).length, nodes = 0;
  const queue = new Int16Array(N);
  const viable = () => {
    const head = cur[cur.length - 1];
    let left = 0;
    for (let u = 0; u < N; u++) {
      if (seen[u]) continue;
      left++;
      if (u === level.end) continue;
      let d = 0; for (const v of level.neighbors[u]) if (!seen[v] || v === head) d++;
      if (d < 2) return false;
    }
    // 剩下的空挂钩必须和当前线头连成一片
    const mark = new Uint8Array(N); let qh = 0, qt = 0, reached = 0;
    queue[qt++] = head; mark[head] = 1;
    while (qh < qt) {
      const u = queue[qh++];
      for (const v of level.neighbors[u]) if (!seen[v] && !mark[v]) { mark[v] = 1; reached++; queue[qt++] = v; }
    }
    return reached === left;
  };
  const dfs = () => {
    if (++nodes > budget) throw new Error('budget');
    const head = cur[cur.length - 1];
    if (cur.length === level.free) return head === level.end;
    if (!viable()) return false;
    const last = cur.length === level.free - 1;
    const opts = level.neighbors[head].filter(v => !seen[v] && (v === level.end ? last : !last)
      && (level.kind[v] !== 'house' || v === level.houses[houseIdx]));
    const onward = v => level.neighbors[v].filter(k => !seen[k]).length;
    opts.sort((a, b) => onward(a) - onward(b));
    for (const v of opts) {
      seen[v] = 1; cur.push(v); const isHouse = level.kind[v] === 'house'; if (isHouse) houseIdx++;
      if (dfs()) return true;
      seen[v] = 0; cur.pop(); if (isHouse) houseIdx--;
    }
    return false;
  };
  try { return dfs() ? cur : null; } catch { return undefined; }
}

/**
 * 提示：返回 {keep, next}。keep = 应该保留到第几格（之后的线收回），next = 下一步该挂的格子。
 * 先看当前灯线还能不能走通；走不通就往回退，直到能走通为止。
 */
export function hint(level, state) {
  for (let keep = state.path.length; keep >= 1; keep--) {
    const prefix = state.path.slice(0, keep);
    let done = complete(level, prefix, 60000);
    if (done === undefined) {
      const matches = prefix.every((c, i) => level.solution[i] === c);
      done = matches ? level.solution : null;
    }
    if (done) return { keep, next: done[keep] };
  }
  return { keep: 1, next: level.solution[1] };
}

/** 星级：不用提示三星，用一次两星，更多一星 */
export const score = (level, state) => (state.hints === 0 ? 3 : state.hints === 1 ? 2 : 1);
