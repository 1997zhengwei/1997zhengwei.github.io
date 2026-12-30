'use strict';
// 《礼花传送带：拆碎 2026》· V3.0 真 3D 跨年派对版 · 核心规则引擎（零 DOM 依赖）
// 涵盖：8 关 13x13/14x14 新年巨幅像素画、开局 2026 烦恼铭牌击碎事件、3D 排队/泊位动画钩子、+12s 合理真三星评定

const COLORS = [
  { id: 0, name: '红', full: '中国红', hex: 0xfc2f52, css: '#fc2f52', dark: '#a3102e', light: '#ff96a8' },
  { id: 1, name: '金', full: '鎏金黄', hex: 0xffbe18, css: '#ffbe18', dark: '#a86800', light: '#fff0a6' },
  { id: 2, name: '青', full: '天青蓝', hex: 0x16c2f5, css: '#16c2f5', dark: '#096a9c', light: '#9eeaff' },
  { id: 3, name: '紫', full: '瑞气紫', hex: 0x9b52ff, css: '#9b52ff', dark: '#5420ad', light: '#d7b8ff' },
  { id: 4, name: '绿', full: '翡翠绿', hex: 0x18d686, css: '#18d686', dark: '#0c784a', light: '#9bffd4' }
];

const WILD_COLOR = 9; // 黄金巨龙彩虹花车王（全色通杀！）

// 开局 2 秒可选的「2026 烦恼铭牌」（焊在 3D 雕塑正中央，轰成漫天烟花并写进 2027 战报明信片！）
const WORRY_STAMPS = [
  { id: 'overtime', title: '无尽加班', sub: '2027 准点下班加薪!', badge: 'KPI退散' },
  { id: 'alarm',    title: '早八闹钟', sub: '2027 每天自然醒!',   badge: '睡饱饱' },
  { id: 'badluck',  title: '水逆退散', sub: '2027 锦鲤全附体!',   badge: '欧皇降临' },
  { id: 'wallet',   title: '钱包空空', sub: '2027 暴富滚滚来!',   badge: '财源广进' }
];

const QUIPS = [
  '红包拿来!', '好运+1!', '水逆退散!', '暴富啦!', '新年大吉!', '烦恼清零!', '2027发财!', '太爽啦!'
];

const MILESTONES = [
  { at: 15, text: '连发 ×15 · 鸿运当头!' },
  { at: 32, text: '连发 ×32 · 财源滚滚!' },
  { at: 55, text: '连发 ×55 · 烟花满城!' },
  { at: 85, text: '连发 ×85 · 喜气冲天!' }
];

const FORTUNES_2027 = [
  '上上签 · 2027 鸿运当头，万事皆胜意',
  '暴富签 · 金元宝滚滚来，钱包鼓到合不上',
  '锦鲤签 · 每一发礼花都正中你的心愿',
  '醒狮签 · 烦恼全退散，新年一路开挂',
  '满堂签 · 所遇皆良人，所行皆坦途'
];

// 8 关大画幅中国新年主题分层像素雕塑（已校准 +12s 档三星时限与 ≤2 格最多占位）
const LEVELS = [
  {
    id: 1,
    name: '辞旧 2026',
    tag: '剥开外层 · 揭晓 2027 黄金舞池',
    subtitle: '点击亮起 3D 花车上轨道 · 剥开外层红金壳！',
    beltMax: 5,
    dockMax: 3,
    packSize: 10,
    starDock3: 1,
    par3Sec: 34,
    act: 0,
    grid: [
      '000000.111111',
      '022220.144441',
      '000020.141141',
      '022220.141141',
      '020000.144441',
      '000000.111111',
      '.............',
      '111111.000000',
      '111141.022220',
      '144441.020000',
      '141111.022220',
      '144441.020020',
      '111111.000000'
    ]
  },
  {
    id: 2,
    name: '招财大红包',
    tag: '剥开金封口 · 爆出翡翠钞',
    subtitle: '拆开红封皮与金封口 · 引爆内层黄金福袋！',
    beltMax: 5,
    dockMax: 3,
    packSize: 11,
    starDock3: 1,
    par3Sec: 33,
    act: 0,
    grid: [
      '.00000000000.',
      '0011111111100',
      '0001111111000',
      '0000111110000',
      '0044411144400',
      '0044221224400',
      '004221S122400',
      '0042211122400',
      '004422S224400',
      '0044422244400',
      '0044444444400',
      '0011111111100',
      '.00000000000.'
    ]
  },
  {
    id: 3,
    name: '祥瑞红灯笼',
    tag: '鎏金骨架 · 点亮满城灯火',
    subtitle: '层层剥开喜庆红灯笼 · 露青紫琉璃灯芯！',
    beltMax: 5,
    dockMax: 3,
    packSize: 12,
    starDock3: 1,
    par3Sec: 32,
    act: 0,
    grid: [
      '....111111....',
      '..0011111100..',
      '.000000000000.',
      '00022222222000',
      '00223333332200',
      '00233444433200',
      '002344S4443200',
      '0023444S443200',
      '00233444433200',
      '00223333332200',
      '00022222222000',
      '.000111111000.',
      '...11011011...',
      '...0..11..0...'
    ]
  },
  {
    id: 4,
    name: '福气小醒狮',
    tag: '喜庆舞狮头 · 迎春纳福',
    subtitle: '先拆红金狮鬃 · 解锁翠绿大眼与福珠！',
    beltMax: 5,
    dockMax: 3,
    packSize: 12,
    starDock3: 1,
    par3Sec: 33,
    act: 1,
    grid: [
      '.110011110011.',
      '11000333300011',
      '00033311333000',
      '00332222223300',
      '03224422442230',
      '03244422444230',
      '032244S4442230',
      '03222211222230',
      '003311S1113300',
      '00011144111000',
      '.000444444000.',
      '..1100000011..',
      '...11011011...',
      '....11..11....'
    ]
  },
  {
    id: 5,
    name: '喜庆大鞭炮',
    tag: '双串连响 · 炸走旧晦气',
    subtitle: '剥开双串红鞭炮 · 触发四重黄金连爆！',
    beltMax: 5,
    dockMax: 3,
    packSize: 12,
    starDock3: 1,
    par3Sec: 31,
    act: 1,
    grid: [
      '.....1111.....',
      '....111111....',
      '.000001100000.',
      '00333011022200',
      '003S301102S200',
      '00333011022200',
      '.000001100000.',
      '00444011033300',
      '004S401103S300',
      '00444011033300',
      '.000001100000.',
      '..0022114400..',
      '...00011000...',
      '......11......'
    ]
  },
  {
    id: 6,
    name: '聚宝金元宝',
    tag: '满堂金玉 · 暴富开运',
    subtitle: '外圈闪耀金元宝 · 内藏红玉翡翠满仓！',
    beltMax: 5,
    dockMax: 3,
    packSize: 13,
    starDock3: 1,
    par3Sec: 30,
    act: 1,
    grid: [
      '....111111....',
      '...11444411...',
      '..1144224411..',
      '11144200244111',
      '1114200S024111',
      '110020S0020011',
      '11033222233011',
      '11033444433011',
      '.110334433011.',
      '.111033330111.',
      '..1110000111..',
      '...11111111...',
      '....111111....'
    ]
  },
  {
    id: 7,
    name: '午夜大钟楼',
    tag: '五色齐聚 · 派对最高潮',
    subtitle: '五色多层钟楼 · 巧用 3D 泊位与 3 连合体！',
    beltMax: 5,
    dockMax: 3,
    packSize: 13,
    starDock3: 1,
    par3Sec: 33,
    act: 2,
    grid: [
      '.....3333.....',
      '....331133....',
      '...33111133...',
      '.111111111111.',
      '11222222222211',
      '12244444444221',
      '12440000004421',
      '124003S3300421',
      '1240033S300421',
      '12440000004421',
      '12244444444221',
      '11222222222211',
      '.111133331111.',
      '.333333333333.'
    ]
  },
  {
    id: 8,
    name: '盛世 2026',
    tag: '终极庆典 · 迎接黄金 2027！',
    subtitle: '拆碎全部五彩 2026 · 全场小人欢呼迎接 2027！',
    beltMax: 5,
    dockMax: 3,
    packSize: 14,
    starDock3: 1,
    par3Sec: 34,
    act: 2,
    grid: [
      '000000..111111',
      '033330..144441',
      '000030..142241',
      '033330..14S241',
      '030000..144441',
      '000000..111111',
      '..............',
      '222222..333333',
      '222202..311113',
      '200002..31S113',
      '202222..311113',
      '200002..314413',
      '222222..333333'
    ]
  }
];

function seededRng(seed) {
  let s = (seed >>> 0) || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function computePeelLayers(tiles, cols, rows) {
  const map = new Map();
  for (const t of tiles) map.set(t.y * cols + t.x, t);
  const rem = new Set(tiles.map(t => t.y * cols + t.x));
  let layer = 0;
  while (rem.size > 0) {
    const exposed = new Set();
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) { const k = y * cols + x; if (rem.has(k)) { exposed.add(k); break; } }
      for (let y = rows - 1; y >= 0; y--) { const k = y * cols + x; if (rem.has(k)) { exposed.add(k); break; } }
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) { const k = y * cols + x; if (rem.has(k)) { exposed.add(k); break; } }
      for (let x = cols - 1; x >= 0; x--) { const k = y * cols + x; if (rem.has(k)) { exposed.add(k); break; } }
    }
    if (!exposed.size) break;
    for (const k of exposed) { map.get(k).layer = layer; rem.delete(k); }
    layer++;
  }
  return layer;
}

function getExposedSet(state) {
  const { cols, rows, grid } = state;
  const exposed = new Set();
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) { const t = grid[y * cols + x]; if (t && t.alive) { if (!t.targeted) exposed.add(t); break; } }
    for (let y = rows - 1; y >= 0; y--) { const t = grid[y * cols + x]; if (t && t.alive) { if (!t.targeted) exposed.add(t); break; } }
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) { const t = grid[y * cols + x]; if (t && t.alive) { if (!t.targeted) exposed.add(t); break; } }
    for (let x = cols - 1; x >= 0; x--) { const t = grid[y * cols + x]; if (t && t.alive) { if (!t.targeted) exposed.add(t); break; } }
  }
  return exposed;
}

function findLineTarget(state, side, idx, cannonColor) {
  const { cols, rows, grid } = state;
  let first = null;
  if (side === 0) {
    if (idx < 0 || idx >= cols) return null;
    for (let y = rows - 1; y >= 0; y--) { const t = grid[y * cols + idx]; if (t && t.alive) { first = t; break; } }
  } else if (side === 1) {
    if (idx < 0 || idx >= rows) return null;
    for (let x = cols - 1; x >= 0; x--) { const t = grid[idx * cols + x]; if (t && t.alive) { first = t; break; } }
  } else if (side === 2) {
    if (idx < 0 || idx >= cols) return null;
    for (let y = 0; y < rows; y++) { const t = grid[y * cols + idx]; if (t && t.alive) { first = t; break; } }
  } else if (side === 3) {
    if (idx < 0 || idx >= rows) return null;
    for (let x = 0; x < cols; x++) { const t = grid[idx * cols + x]; if (t && t.alive) { first = t; break; } }
  }
  if (!first || first.targeted) return null;
  if (cannonColor === WILD_COLOR || first.star || first.color === cannonColor) return first;
  return null;
}

function countRemainingByColor(state) {
  const total = {};
  for (const t of state.tiles) {
    if (!t.alive || t.star) continue;
    total[t.color] = (total[t.color] || 0) + 1;
  }
  return total;
}

function getExposedColors(state) {
  const exp = getExposedSet(state);
  const colors = new Set();
  const counts = {};
  let hasStar = false;
  for (const t of exp) {
    if (t.star) hasStar = true;
    else { colors.add(t.color); counts[t.color] = (counts[t.color] || 0) + 1; }
  }
  return { colors, counts, hasStar, tiles: exp };
}

function buildLanes(tiles, packSize, seed) {
  const rng = seededRng(seed);
  const byColor = new Map();
  for (const t of tiles) {
    if (t.star) continue;
    if (!byColor.has(t.color)) byColor.set(t.color, []);
    byColor.get(t.color).push(t);
  }

  const packs = [];
  let cid = 1;
  for (const [color, list] of byColor.entries()) {
    list.sort((a, b) => (a.layer - b.layer) || (a.y - b.y));
    let i = 0;
    while (i < list.length) {
      const rem = list.length - i;
      let take;
      if (rem <= packSize + 2) take = rem;
      else {
        const minP = Math.max(6, packSize - 3);
        const maxP = Math.min(packSize + 1, rem - 6);
        take = minP + Math.floor(rng() * Math.max(1, maxP - minP + 1));
      }
      const chunk = list.slice(i, i + take);
      const minLayer = chunk[0].layer;
      const avgLayer = chunk.reduce((a, b) => a + b.layer, 0) / chunk.length;
      packs.push({ id: cid++, color, ammo: take, maxAmmo: take, minLayer, avgLayer, wild: false });
      i += take;
    }
  }

  const outerPacks = packs.filter(p => p.minLayer === 0);
  const innerPacks = packs.filter(p => p.minLayer > 0).sort((a, b) => (a.minLayer - b.minLayer) || (a.avgLayer - b.avgLayer));
  outerPacks.sort((a, b) => (a.avgLayer - b.avgLayer) || ((a.id * 29 % 7) - (b.id * 29 % 7)));

  const lanes = [[], [], []];
  if (outerPacks.length) lanes[0].push(outerPacks.shift());
  const diffOuterIdx = outerPacks.findIndex(p => !lanes[0][0] || p.color !== lanes[0][0].color);
  if (diffOuterIdx >= 0) lanes[1].push(outerPacks.splice(diffOuterIdx, 1)[0]);
  else if (outerPacks.length) lanes[1].push(outerPacks.shift());

  if (innerPacks.length) lanes[2].push(innerPacks.shift());
  else if (outerPacks.length) lanes[2].push(outerPacks.shift());

  const rest = [...outerPacks, ...innerPacks];
  for (const p of rest) {
    let bestLane = 0, bestSc = 1e9;
    for (let l = 0; l < 3; l++) {
      const len = lanes[l].length;
      const last = lanes[l][len - 1];
      const samePen = last && last.color === p.color ? 1.5 : 0;
      const sc = len + samePen;
      if (sc < bestSc) { bestSc = sc; bestLane = l; }
    }
    lanes[bestLane].push(p);
  }
  return lanes;
}

function createLevel(levelIdx, seedOffset = 0) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIdx | 0));
  const def = LEVELS[idx];
  const rows = def.grid.length;
  const cols = def.grid[0].length;
  const tiles = [];
  const grid = new Array(rows * cols).fill(null);
  let uid = 1;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = def.grid[y][x];
      if (ch === '.' || ch === ' ') continue;
      const isStar = ch === 'S';
      const color = isStar ? -1 : Number(ch);
      const t = {
        uid: uid++, x, y, color, star: isStar, alive: true, targeted: false, layer: 0,
        face: !isStar && ((x * 5 + y * 11 + idx) % 17 === 0),
        quip: QUIPS[(uid + idx) % QUIPS.length]
      };
      tiles.push(t);
      grid[y * cols + x] = t;
    }
  }

  const maxLayer = computePeelLayers(tiles, cols, rows);
  const lanes = buildLanes(tiles, def.packSize, (idx + 1) * 977 + seedOffset);

  return {
    levelIdx: idx,
    id: def.id,
    name: def.name,
    tag: def.tag,
    subtitle: def.subtitle,
    act: def.act,
    cols, rows, maxLayer, tiles, grid,
    totalTiles: tiles.length,
    remainingTiles: tiles.length,
    beltMax: def.beltMax,
    dockMax: def.dockMax,
    starDock3: def.starDock3,
    par3Sec: def.par3Sec,
    belt: [],
    dock: new Array(def.dockMax).fill(null),
    lanes,
    fever: 0,
    feverReady: false,
    streak: 0,
    bestStreak: 0,
    merges: 0,
    starBlasts: 0,
    shotsFired: 0,
    launches: 0,
    rescues: 0,
    maxDockUsed: 0,
    wastedLaunches: 0,
    plaqueBroken: false, // 本关贴在雕塑上的 2026 烦恼铭牌是否已被轰碎（50% 拆解度触发！）
    stars: 3,
    state: 'play',
    nextCid: 600
  };
}

function computeLiveStars(state, elapsedSec = 0) {
  if (!state) return 3;
  if (state.rescues > 0) return 1;
  const dockOk = state.maxDockUsed <= state.starDock3 && state.wastedLaunches === 0;
  const timeOk = elapsedSec <= (state.par3Sec || 33);
  if (dockOk && timeOk) return 3;
  if (state.maxDockUsed <= state.dockMax && elapsedSec <= (state.par3Sec || 33) * 1.9) return 2;
  return 1;
}

function checkDockMerge(state) {
  const byColor = new Map();
  for (let i = 0; i < state.dock.length; i++) {
    const c = state.dock[i];
    if (!c || c.wild) continue;
    if (!byColor.has(c.color)) byColor.set(c.color, []);
    byColor.get(c.color).push(i);
  }
  for (const [col, indices] of byColor.entries()) {
    if (indices.length >= 3) {
      const keepIdx = indices[0];
      let totalAmmo = 0;
      const mergedSlots = indices.slice(0, 3);
      for (const slot of mergedSlots) {
        totalAmmo += state.dock[slot].ammo;
        state.dock[slot] = null;
      }
      const superCannon = {
        id: state.nextCid++, color: WILD_COLOR,
        ammo: totalAmmo + 5, maxAmmo: totalAmmo + 5, wild: true
      };
      state.dock[keepIdx] = superCannon;
      state.merges++;
      return { slot: keepIdx, cannon: superCannon, mergedSlots, color: col };
    }
  }
  return null;
}

function retireObsoleteCannons(state) {
  const remByCol = countRemainingByColor(state);
  const hasStar = state.tiles.some(t => t.alive && t.star);
  const retired = [];
  for (let i = 0; i < state.dock.length; i++) {
    const c = state.dock[i];
    if (!c || c.wild) continue;
    if (!remByCol[c.color]) { retired.push({ from: 'dock', slot: i, cannon: c }); state.dock[i] = null; }
  }
  for (let l = 0; l < state.lanes.length; l++) {
    while (state.lanes[l].length) {
      const top = state.lanes[l][0];
      if (!top.wild && !remByCol[top.color]) retired.push({ from: 'lane', lane: l, cannon: state.lanes[l].shift() });
      else break;
    }
  }
  for (let i = state.belt.length - 1; i >= 0; i--) {
    const c = state.belt[i];
    if (!c.wild && !remByCol[c.color] && state.remainingTiles > 0 && !hasStar) {
      retired.push({ from: 'belt', cannon: c });
      state.belt.splice(i, 1);
    }
  }
  return retired;
}

function launchFromLane(state, laneIdx) {
  if (state.state !== 'play') return null;
  if (state.belt.length >= state.beltMax) return { error: 'belt_full' };
  const lane = state.lanes[laneIdx];
  if (!lane || !lane.length) return null;
  if (state.belt.some(c => c.u < 0.036)) return { error: 'entry_busy' };

  const cannon = lane.shift();
  const rider = { ...cannon, u: 0, fireCd: 0, recoil: 0, firedThisLap: 0, enterT: 0, enterFrom: { kind: 'lane', idx: laneIdx } };
  state.belt.push(rider);
  state.launches++;
  return { ok: true, cannon: rider, from: 'lane', laneIdx };
}

function launchFromDock(state, slotIdx) {
  if (state.state !== 'play') return null;
  if (state.belt.length >= state.beltMax) return { error: 'belt_full' };
  const cannon = state.dock[slotIdx];
  if (!cannon) return null;
  if (state.belt.some(c => c.u < 0.036)) return { error: 'entry_busy' };

  state.dock[slotIdx] = null;
  const rider = { ...cannon, u: 0, fireCd: 0, recoil: 0, firedThisLap: 0, enterT: 0, enterFrom: { kind: 'dock', idx: slotIdx } };
  state.belt.push(rider);
  state.launches++;
  return { ok: true, cannon: rider, from: 'dock', slotIdx };
}

function launchFeverKing(state) {
  if (state.state !== 'play' || !state.feverReady) return null;
  if (state.belt.length >= state.beltMax) return { error: 'belt_full' };
  if (state.belt.some(c => c.u < 0.036)) return { error: 'entry_busy' };

  state.fever = 0;
  state.feverReady = false;
  const king = {
    id: state.nextCid++, color: WILD_COLOR, ammo: 16, maxAmmo: 16, wild: true,
    u: 0, fireCd: 0, recoil: 0, firedThisLap: 0, enterT: 0, enterFrom: { kind: 'fever', idx: 0 }
  };
  state.belt.push(king);
  state.launches++;
  return { ok: true, cannon: king, from: 'fever' };
}

function resolveTileHit(state, tile) {
  if (!tile || !tile.alive) return { cleared: [] };
  const cleared = [];

  function destroyOne(t) {
    if (!t || !t.alive) return;
    t.alive = false; t.targeted = false;
    state.remainingTiles--;
    cleared.push(t);
  }

  destroyOne(tile);
  let starTriggered = false;
  if (tile.star) {
    starTriggered = true;
    state.starBlasts++;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tile.x + dx, ny = tile.y + dy;
        if (nx < 0 || nx >= state.cols || ny < 0 || ny >= state.rows) continue;
        const nb = state.grid[ny * state.cols + nx];
        if (nb && nb.alive) destroyOne(nb);
      }
    }
  }

  state.streak++;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  if (!state.feverReady) {
    state.fever = Math.min(100, state.fever + (starTriggered ? 20 : 2.3));
    if (state.fever >= 100) state.feverReady = true;
  }

  let plaqueJustBroke = false;
  if (!state.plaqueBroken && (state.totalTiles - state.remainingTiles) >= state.totalTiles * 0.45) {
    state.plaqueBroken = true;
    plaqueJustBroke = true;
  }

  const retired = retireObsoleteCannons(state);
  if (state.remainingTiles <= 0) {
    state.state = 'win';
    state.stars = computeLiveStars(state);
  }
  return { cleared, starTriggered, retired, plaqueJustBroke };
}

function finishCannonLap(state, cannon) {
  const bIdx = state.belt.indexOf(cannon);
  if (bIdx >= 0) state.belt.splice(bIdx, 1);

  if (cannon.firedThisLap === 0 && state.remainingTiles > 0) state.wastedLaunches++;
  if (cannon.ammo <= 0 || state.remainingTiles <= 0) {
    state.stars = computeLiveStars(state);
    return { action: 'empty', cannon };
  }

  const remByCol = countRemainingByColor(state);
  if (!cannon.wild && !remByCol[cannon.color] && !state.tiles.some(t => t.alive && t.star)) {
    state.stars = computeLiveStars(state);
    return { action: 'empty', cannon };
  }

  const freeSlot = state.dock.indexOf(null);
  if (freeSlot === -1) {
    const sameSlots = [];
    for (let i = 0; i < state.dock.length; i++) {
      if (state.dock[i] && !state.dock[i].wild && !cannon.wild && state.dock[i].color === cannon.color) sameSlots.push(i);
    }
    if (sameSlots.length >= 2) {
      const keep = sameSlots[0];
      const totalAmmo = cannon.ammo + state.dock[sameSlots[0]].ammo + state.dock[sameSlots[1]].ammo + 5;
      state.dock[sameSlots[0]] = null;
      state.dock[sameSlots[1]] = null;
      const superCannon = { id: state.nextCid++, color: WILD_COLOR, ammo: totalAmmo, maxAmmo: totalAmmo, wild: true };
      state.dock[keep] = superCannon;
      state.merges++;
      state.stars = computeLiveStars(state);
      return { action: 'merge', slot: keep, cannon: superCannon, mergedSlots: sameSlots, color: cannon.color };
    }
    state.maxDockUsed = state.dockMax;
    state.stars = computeLiveStars(state);
    state.state = 'lost';
    return { action: 'jam', cannon };
  }

  state.dock[freeSlot] = {
    id: cannon.id, color: cannon.color, ammo: cannon.ammo, maxAmmo: cannon.maxAmmo, wild: cannon.wild
  };
  const merged = checkDockMerge(state);
  const nowUsed = state.dock.filter(Boolean).length;
  if (nowUsed > state.maxDockUsed) state.maxDockUsed = nowUsed;
  state.stars = computeLiveStars(state);
  return { action: merged ? 'merge' : 'dock', slot: merged ? merged.slot : freeSlot, cannon: merged ? merged.cannon : state.dock[freeSlot], merged, color: cannon.color, wasted: cannon.firedThisLap === 0 };
}

function rescueJam(state) {
  if (state.state !== 'lost') return null;
  let totalAmmo = 0, cleared = 0;
  for (let i = 0; i < state.dock.length && cleared < 2; i++) {
    if (state.dock[i]) { totalAmmo += state.dock[i].ammo; state.dock[i] = null; cleared++; }
  }
  const king = {
    id: state.nextCid++, color: WILD_COLOR,
    ammo: Math.max(12, Math.min(22, totalAmmo)),
    maxAmmo: Math.max(12, Math.min(22, totalAmmo)), wild: true
  };
  state.dock[0] = king;
  state.rescues++;
  state.stars = computeLiveStars(state);
  state.state = 'play';
  return king;
}

function trackToEdge(u, cols, rows) {
  const perim = 2 * (cols + rows);
  const d = ((u % 1) + 1) % 1 * perim;
  if (d < cols) return { side: 0, idx: Math.min(cols - 1, Math.floor(d)), frac: d / cols };
  if (d < cols + rows) { const s = d - cols; return { side: 1, idx: Math.max(0, rows - 1 - Math.floor(s)), frac: s / rows }; }
  if (d < 2 * cols + rows) { const s = d - cols - rows; return { side: 2, idx: Math.max(0, cols - 1 - Math.floor(s)), frac: s / cols }; }
  const s = d - 2 * cols - rows;
  return { side: 3, idx: Math.min(rows - 1, Math.floor(s)), frac: s / rows };
}

function stepBelt(state, dt, speed = 0.172, immediateResolve = false) {
  const events = [];
  if (state.state !== 'play') return events;
  const snapshot = state.belt.slice();
  for (const c of snapshot) {
    if (!state.belt.includes(c)) continue;
    // 发车入轨平滑漂移动画（前 0.22s 从 3D 排队车道/泊位丝滑飘入轨道起点！）
    if (c.enterT !== undefined && c.enterT < 1) {
      c.enterT = Math.min(1, c.enterT + dt * 4.5);
    }
    c.u += dt * speed;
    c.fireCd = Math.max(0, c.fireCd - dt);
    c.recoil = Math.max(0, c.recoil - dt * 7.5);

    if (c.u >= 1) {
      const res = finishCannonLap(state, c);
      events.push({ type: 'lap', ...res });
      continue;
    }

    if (c.ammo > 0 && c.fireCd <= 0) {
      const edge = trackToEdge(c.u, state.cols, state.rows);
      const target = findLineTarget(state, edge.side, edge.idx, c.color);
      if (target) {
        c.ammo--;
        c.firedThisLap++;
        c.recoil = 1;
        c.fireCd = c.wild ? 0.068 : 0.102;
        state.shotsFired++;
        target.targeted = true;
        events.push({ type: 'fire', cannon: c, target, side: edge.side });
        if (immediateResolve) {
          const hitRes = resolveTileHit(state, target);
          events.push({ type: 'hit', target, ...hitRes });
        }
        if (c.ammo <= 0) {
          events.push({ type: 'empty_mid', cannon: c });
          const idxNow = state.belt.indexOf(c);
          if (idxNow >= 0) state.belt.splice(idxNow, 1);
        }
      }
    }
  }
  return events;
}

if (typeof module !== 'undefined') {
  module.exports = {
    COLORS, WILD_COLOR, WORRY_STAMPS, LEVELS, QUIPS, MILESTONES, FORTUNES_2027,
    createLevel, launchFromLane, launchFromDock, launchFeverKing,
    stepBelt, resolveTileHit, getExposedColors, countRemainingByColor,
    trackToEdge, rescueJam, computeLiveStars
  };
}
