// rules.mjs —— 烟囱投递员 v4（一局飞到底，越飞越难）
// 雪橇沿着弯弯的雪街一直往前飞，越飞越快、房子越来越密。左边的烟囱投左边，右边的投右边；
// 光圈缩到烟囱口时投 = 完美。送到 1 分，完美 2 分，金烟囱 ×2，狂欢 ×2。
// 火烟囱别投（投进去掉心，漏过去没事）；道具气球投中拿道具（没中不扣心）。
// 开局 3 颗心：投偏、扔空、漏掉一户各掉 1 颗；每送到若干户回 1 颗。心掉光结束。
// 每局 3 个小任务，完成奖励金币。得分 + 任务奖励变成金币，可以买雪橇和升级能力。纯逻辑，node 可直接跑。

export const FLIGHT = .62;       // 礼物飞行时间（秒）
export const PERFECT = .09;      // 完美窗口：±秒
export const GOOD = .21;         // 命中窗口：±秒
export const RANGE = .75;        // 提前多久开始显示光圈
export const COOLDOWN = .09;     // 同一侧两次投掷最短间隔
export const TRIPLE_GAP = 1.7;   // 三烟囱长屋里烟囱的间距
export const DOUBLE_GAP = 2.2;   // 双烟囱长屋：间距更大，更好按
export const DOUBLE_W = 4.6;
export const HOUSE_W = [2.6, 2.9, 3.2];
export const TRIPLE_W = 5.6;
export const MAIN = .21;         // chalet 的主烟囱在本地 x = w*0.21
export const BASE_SPEED = 5.8, MAX_SPEED = 12, ACCEL = .04;

// ---------- 道具气球 ----------
export const POWERS = {
  heart: { name: '加一颗心', secs: 0, color: 0xff5f7e },
  magic: { name: '神投手', secs: 8, color: 0xb98cff },
  rain: { name: '金币雨', secs: 10, color: 0xffc83d },
  slow: { name: '慢动作', secs: 6, color: 0x5ab6ff },
};
const POWER_IDS = Object.keys(POWERS);

// ---------- 每局任务 ----------
export const MISSIONS = [
  { id: 'deliver', text: n => '送到 ' + n + ' 户', n: [20, 35, 55], reward: [20, 35, 55], val: st => st.hits },
  { id: 'perfectRow', text: n => '完美连送 ' + n + ' 次', n: [4, 6, 9], reward: [20, 30, 45], val: st => st.bestPerfectRow },
  { id: 'gold', text: n => '送到 ' + n + ' 个金烟囱', n: [2, 3, 5], reward: [20, 30, 45], val: st => st.goldHits },
  { id: 'balloon', text: n => '打爆 ' + n + ' 个气球', n: [1, 2, 3], reward: [20, 30, 45], val: st => st.balloons },
  { id: 'dist', text: n => '飞到 ' + n + ' 米', n: [300, 550, 850], reward: [20, 35, 55], val: st => Math.floor(st.s) },
  { id: 'fever', text: n => '进入狂欢 ' + n + ' 次', n: [1, 1, 2], reward: [25, 30, 50], val: st => st.fevers },
  { id: 'dodge', text: n => '忍住不投 ' + n + ' 个火烟囱', n: [2, 3, 5], reward: [20, 30, 45], val: st => st.dodged },
  { id: 'triple', text: n => '长屋烟囱全中 ' + n + ' 次', n: [1, 1, 2], reward: [25, 30, 50], val: st => st.triples },
];

// ---------- 商店 ----------
export const SLEDS = [
  { id: 'wood', name: '木头雪橇', cost: 0, perk: '经典款，没有加成' },
  { id: 'mint', name: '薄荷雪橇', cost: 200, perk: '开局多 1 颗心' },
  { id: 'candy', name: '糖果雪橇', cost: 400, perk: '金币 ×1.25' },
  { id: 'gold', name: '金色雪橇', cost: 700, perk: '完美判定宽 25%' },
];
export const UPGRADES = [
  { id: 'glove', name: '暖手套', desc: '命中判定每级宽 10%', cost: [60, 150, 320] },
  { id: 'bell', name: '慢步铃铛', desc: '加速每级慢 15%', cost: [80, 180, 360] },
  { id: 'sack', name: '百宝袋', desc: '回心更快：6→5→5→4 户回 1 颗', cost: [90, 200, 400] },
  { id: 'party', name: '狂欢糖', desc: '进入狂欢所需连送每级少 2', cost: [80, 180, 360] },
];
export const newProfile = () => ({ coins: 0, best: 0, bestDist: 0, runs: 0, up: { glove: 0, bell: 0, sack: 0, party: 0 }, sleds: ['wood'], sled: 'wood' });
export function cleanProfile(p) {
  const base = newProfile();
  if (!p || typeof p !== 'object') return base;
  const num = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x) || 0)));
  const out = { coins: num(p.coins, 1e9), best: num(p.best, 1e9), bestDist: num(p.bestDist, 1e9), runs: num(p.runs, 1e9), up: {}, sleds: [], sled: 'wood' };
  for (const u of UPGRADES) out.up[u.id] = num(p.up?.[u.id], u.cost.length);
  out.sleds = SLEDS.filter(s => s.id === 'wood' || (Array.isArray(p.sleds) && p.sleds.includes(s.id))).map(s => s.id);
  out.sled = out.sleds.includes(p.sled) ? p.sled : 'wood';
  return out;
}
/** 买能力升级：返回 true 表示成功 */
export function buyUpgrade(p, id) {
  const u = UPGRADES.find(x => x.id === id), lv = p.up[id];
  if (!u || lv >= u.cost.length || p.coins < u.cost[lv]) return false;
  p.coins -= u.cost[lv]; p.up[id] = lv + 1; return true;
}
/** 买或换雪橇 */
export function useSled(p, id) {
  const s = SLEDS.find(x => x.id === id);
  if (!s) return false;
  if (!p.sleds.includes(id)) { if (p.coins < s.cost) return false; p.coins -= s.cost; p.sleds.push(id); }
  p.sled = id; return true;
}
/** 由存档算出本局数值 */
export function stats(p) {
  const u = p.up;
  return {
    good: GOOD * (1 + .1 * u.glove),
    perfect: PERFECT * (p.sled === 'gold' ? 1.25 : 1),
    accel: ACCEL * (1 - .15 * u.bell),
    regen: [6, 5, 5, 4][u.sack],
    fever: 10 - 2 * u.party,
    hearts: 3 + (p.sled === 'mint' ? 1 : 0),
    coin: p.sled === 'candy' ? 1.25 : 1,
  };
}

// ---------- 街道 ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 难度 0→1：大约飞 1800 米到顶 */
export const difficulty = s => Math.min(1, s / 1800);
/** 加时难度 0→1：1800 米之后继续变难（再提速、更密、更多火烟囱），约 3600 米到顶 */
export const overtime = s => Math.max(0, Math.min(1, (s - 1800) / 1800));

/** 弯道：跑道中线的横向偏移（米）。开头 40 米是直道，越往后弯越大 */
export function curveX(st, s) {
  const c = st.curve, amp = smooth(40, 180, s) * (1 + .7 * difficulty(s));
  return amp * (c.a1 * Math.sin(s / c.l1 + c.p1) + c.a2 * Math.sin(s / c.l2 + c.p2));
}
export function curveSlope(st, s) { return (curveX(st, s + .5) - curveX(st, s - .5)); }

function generate(st, until) {
  const g = st.gen, rnd = g.rnd;
  while (g.s < until) {
    const d = difficulty(g.s);
    if (g.s >= g.nextBalloon) {
      st.targets.push({ id: st.targets.length, house: -1, s: g.s, side: rnd() < .5 ? -1 : 1, kind: 'balloon', power: POWER_IDS[Math.floor(rnd() * POWER_IDS.length)], state: 'open' });
      g.nextBalloon = g.s + 110 + rnd() * 90; g.s += 3.4;
    }
    let side = rnd() < .5 ? -1 : 1;
    if (g.run >= 3 && side === g.lastSide) side = -side;
    g.run = side === g.lastSide ? g.run + 1 : 1; g.lastSide = side;
    // 长屋：约 120 米后先出现双烟囱；约 650 米后才慢慢出现三烟囱
    const multi = g.s > 120 && rnd() < lerp(.1, .24, d);
    const triple = multi && g.s > 650 && rnd() < smooth(650, 1500, g.s) * .7;
    const double = multi && !triple;
    const o = overtime(g.s);
    const fire = !multi && g.s > 160 && g.lastKind !== 'fire' && rnd() < lerp(.07, .16, d) + .08 * o;
    const kind = triple ? 'triple' : double ? 'double' : fire ? 'fire' : rnd() < lerp(.06, .15, d) ? 'gold' : 'normal';
    g.lastKind = kind;
    const w = triple ? TRIPLE_W : double ? DOUBLE_W : HOUSE_W[Math.floor(rnd() * HOUSE_W.length)];
    const locals = triple ? [w * MAIN, w * MAIN - TRIPLE_GAP, w * MAIN - TRIPLE_GAP * 2] : double ? [w * MAIN, w * MAIN - DOUBLE_GAP] : [w * MAIN];
    const offsets = locals.map(x => (side < 0 ? x : -x)).sort((a, b) => a - b);
    let center = g.s - offsets[0];
    const need = g.end[side] + .9 - (center - w / 2);
    if (need > 0) center += need;
    const house = { id: st.houses.length, side, kind, w, center, chimneys: [] };
    offsets.forEach((o, k) => {
      const t = { id: st.targets.length, house: house.id, s: center + o, side, kind, k, state: 'open' };
      st.targets.push(t); house.chimneys.push(t.id);
    });
    g.end[side] = center + w / 2;
    st.houses.push(house);
    const gap = [lerp(7.8, 4.2, d) - .9 * o, lerp(11, 6.4, d) - 1.8 * o];
    g.s = center + offsets[offsets.length - 1] + gap[0] + rnd() * (gap[1] - gap[0]);
  }
}

/** 按存档的最高分挑 3 个难度合适的任务 */
function pickMissions(p, rnd) {
  const tier = p.best < 60 ? 0 : p.best < 200 ? 1 : 2, pool = MISSIONS.slice(), out = [];
  while (out.length < 3) {
    const m = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    out.push({ id: m.id, text: m.text(m.n[tier]), n: m.n[tier], reward: m.reward[tier], done: false, now: 0 });
  }
  return out;
}
export function begin(profile, seed = (Math.random() * 1e9) | 0) {
  const p = cleanProfile(profile), k = stats(p), rnd = mulberry(seed);
  const st = {
    seed, profile: p, k, t: 0, s: 0, speed: BASE_SPEED, score: 0, combo: 0, bestCombo: 0, hits: 0, perfects: 0, misses: 0, passed: 0,
    hearts: k.hearts, maxHearts: k.hearts, heal: 0, status: 'active', gifts: [], giftId: 0, next: 0, cool: { '-1': 0, '1': 0 }, events: [],
    houses: [], targets: [], houseHits: {},
    goldHits: 0, balloons: 0, fevers: 0, dodged: 0, burns: 0, triples: 0, perfectRow: 0, bestPerfectRow: 0, bonus: 0,
    magic: 0, rain: 0, slow: 0, slowF: 1, hurtHouses: new Set(), graceUntil: 0, missions: pickMissions(p, rnd),
    curve: { a1: 4 + rnd() * 2, l1: 26 + rnd() * 10, p1: rnd() * 6.28, a2: 1.6 + rnd() * 1.2, l2: 11 + rnd() * 5, p2: rnd() * 6.28 },
    gen: { rnd, s: 18, end: { '-1': -99, '1': -99 }, lastSide: 0, run: 0, lastKind: '', nextBalloon: 80 + rnd() * 30 },
  };
  generate(st, 260);
  return st;
}
export const fever = st => st.combo >= st.k.fever;
/** 现在投，会比烟囱早/晚多少秒落下（负数=早，正数=晚） */
export const timing = (st, target) => (st.s + st.speed * FLIGHT - target.s) / st.speed;

/**
 * 某一侧现在该投的烟囱（光圈画在它上面）。
 * 先来先投：同一侧最早的、还能投进的烟囱优先，投完（或彻底错过）才轮到下一个，
 * 避免光圈提前跳到后面的烟囱、前一个被算成漏掉。
 * 火烟囱过了最佳时机就不再占着光圈，免得挡住后面正常烟囱的提示。
 */
export function candidate(st, side) {
  const lim = st.k.good * assist(st) * (powered(st, 'magic') ? 1.7 : 1);
  for (let i = st.next; i < st.targets.length; i++) {
    const tg = st.targets[i], e = timing(st, tg);
    if (e < -RANGE) break;
    if (tg.side !== side || tg.state !== 'open') continue;
    if (e > (tg.kind === 'fire' ? Math.min(.05, lim) : lim)) continue;
    return { target: tg, e };
  }
  return null;
}
/** 新手保护：开头 600 米命中判定宽 45%，之后慢慢收回到正常 */
export const assist = st => 1 + .45 * (1 - smooth(150, 600, st.s));
export const powered = (st, id) => st[id] > st.t;
export function grade(st, e) {
  const a = Math.abs(e), good = st.k.good * assist(st);
  if (powered(st, 'magic') && a <= good * 1.7) return 'perfect';   // 神投手：宽判定内都算完美
  return a <= st.k.perfect ? 'perfect' : a <= good ? 'good' : e < 0 ? 'early' : 'late';
}

/** 朝 side（-1 左 / 1 右）投一份礼物 */
export function toss(st, side) {
  if (st.status !== 'active' || st.cool[side] > 0) return null;
  st.cool[side] = COOLDOWN;   // 左右手各自冷却
  const c = candidate(st, side);
  const gift = { id: st.giftId++, side, t0: st.t, s0: st.s, v: st.speed, land: st.t + FLIGHT, landS: st.s + st.speed * FLIGHT, e: c ? c.e : null, target: c ? c.target.id : null };
  const gr = c ? grade(st, c.e) : 'empty';
  if (gr === 'perfect' || gr === 'good') { gift.grade = gr; c.target.state = 'claimed'; }
  else { gift.grade = 'miss'; gift.reason = gr; }
  st.gifts.push(gift);
  st.events.push({ type: 'throw', gift });
  return gift;
}

export const GRACE = .7;         // 扣心后的保护时间（秒）
/**
 * 失误：断连送，扣心。同一户人家最多扣 1 颗（投早再漏掉、双烟囱都漏，都只算一次）；
 * 扣心后 0.7 秒内不再扣心，避免一瞬间连掉两颗。
 */
function hurt(st, why, house = null) {
  const was = fever(st);
  st.combo = 0; st.perfectRow = 0;
  if (was) st.events.push({ type: 'feverEnd' });
  if ((house != null && house >= 0 && st.hurtHouses.has(house)) || st.t < st.graceUntil) {
    st.events.push({ type: 'spared', why });
    return;
  }
  if (house != null && house >= 0) st.hurtHouses.add(house);
  st.graceUntil = st.t + GRACE;
  st.hearts--;
  st.events.push({ type: 'hurt', why, hearts: st.hearts });
  if (st.hearts <= 0 && st.status === 'active') { st.status = 'ending'; st.events.push({ type: 'gameover' }); }
}
function applyPower(st, id) {
  const pw = POWERS[id];
  if (id === 'heart') st.hearts = Math.min(st.maxHearts + 1, st.hearts + 1);
  else st[id] = st.t + pw.secs;
  st.events.push({ type: 'power', power: id, name: pw.name, secs: pw.secs, hearts: st.hearts });
}
function resolve(st, g) {
  const aimed = g.target == null ? null : st.targets[g.target];
  if (g.grade === 'miss' && aimed && aimed.kind === 'balloon') {
    st.events.push({ type: 'miss', gift: g, reason: g.reason, target: aimed, soft: true });   // 气球没中不扣心
    return;
  }
  if (g.grade === 'miss') {
    st.misses++;
    st.events.push({ type: 'miss', gift: g, reason: g.reason, target: g.target == null ? null : st.targets[g.target] });
    hurt(st, 'miss', aimed ? aimed.house : null);
    return;
  }
  const tg = st.targets[g.target];
  tg.state = 'hit';
  if (tg.kind === 'fire') {   // 投进火烟囱：礼物烧掉
    st.burns++;
    st.events.push({ type: 'burn', gift: g, target: tg });
    hurt(st, 'burn', tg.house);
    return;
  }
  if (tg.kind === 'balloon') {
    st.balloons++; st.score += 1;
    st.events.push({ type: 'pop', gift: g, target: tg });
    applyPower(st, tg.power);
    return;
  }
  st.combo++; st.bestCombo = Math.max(st.bestCombo, st.combo); st.hits++;
  if (g.grade === 'perfect') { st.perfects++; st.perfectRow++; st.bestPerfectRow = Math.max(st.bestPerfectRow, st.perfectRow); }
  else st.perfectRow = 0;
  if (tg.kind === 'gold') st.goldHits++;
  const points = (g.grade === 'perfect' ? 2 : 1) * (tg.kind === 'gold' ? 2 : 1) * (fever(st) ? 2 : 1) * (powered(st, 'rain') ? 2 : 1);
  st.score += points;
  st.events.push({ type: 'hit', gift: g, target: tg, grade: g.grade, points, combo: st.combo });
  if (st.combo === st.k.fever) { st.fevers++; st.events.push({ type: 'fever' }); }
  if (tg.kind === 'triple' || tg.kind === 'double') {
    const need = tg.kind === 'triple' ? 3 : 2;
    const n = (st.houseHits[tg.house] || 0) + 1; st.houseHits[tg.house] = n;
    if (n === need) { st.triples++; st.score += need; st.events.push({ type: 'triple', target: tg, points: need, count: need }); }
  }
  if (st.hearts < st.maxHearts && ++st.heal >= st.k.regen) { st.heal = 0; st.hearts++; st.events.push({ type: 'heal', hearts: st.hearts }); }
}

export function advance(st, dt) {
  if (st.status === 'done') return;
  st.t += dt; st.cool[-1] = Math.max(0, st.cool[-1] - dt); st.cool[1] = Math.max(0, st.cool[1] - dt);
  // 慢动作平滑进出，避免速度突变让光圈时机跳一下
  const want = powered(st, 'slow') ? .65 : 1;
  st.slowF += Math.max(-dt * .6, Math.min(dt * .6, want - st.slowF));
  if (st.status === 'active') st.speed = Math.min(MAX_SPEED + 3 * overtime(st.s), BASE_SPEED + st.k.accel * st.t) * st.slowF;
  st.s += st.speed * dt;
  generate(st, st.s + 260);
  while (st.gifts.length && st.gifts[0].land <= st.t) resolve(st, st.gifts.shift());
  if (st.status === 'active') {
    for (let i = st.next; i < st.targets.length; i++) {
      const tg = st.targets[i], e = timing(st, tg);
      if (e <= st.k.good * assist(st) * (powered(st, 'magic') ? 1.7 : 1)) break;
      if (tg.state !== 'open') continue;
      tg.state = 'passed';
      if (tg.kind === 'fire') { st.dodged++; st.events.push({ type: 'dodge', target: tg }); continue; }
      if (tg.kind === 'balloon') { st.events.push({ type: 'balloonGone', target: tg }); continue; }
      st.passed++; st.events.push({ type: 'pass', target: tg }); hurt(st, 'pass', tg.house);
      if (st.status !== 'active') break;
    }
    while (st.next < st.targets.length && timing(st, st.targets[st.next]) > st.k.good * 1.8 + .4) st.next++;
    for (const m of st.missions) {
      if (m.done) continue;
      m.now = Math.min(m.n, MISSIONS.find(x => x.id === m.id).val(st));
      if (m.now >= m.n) { m.done = true; st.bonus += m.reward; st.events.push({ type: 'mission', mission: m }); }
    }
  }
  if (st.status === 'ending' && !st.gifts.length) {
    st.status = 'done';
    st.coins = Math.round(st.score * st.k.coin) + st.bonus;
    st.events.push({ type: 'done' });
  }
}
/** 一局结束后把成绩写进存档，返回 {coins, record} */
export function settle(p, st) {
  const record = st.score > p.best;
  p.coins += st.coins || 0; p.runs++;
  p.best = Math.max(p.best, st.score); p.bestDist = Math.max(p.bestDist, Math.floor(st.s));
  return { coins: st.coins || 0, record };
}

/** 模拟一局：decide(state, side) 为真就往那边投。测试用 */
export function simulate(profile, decide, seed = 1, limit = 900, step = 1 / 60) {
  const st = begin(profile, seed);
  while (st.status !== 'done' && st.t < limit) {
    for (const side of [-1, 1]) if (decide(st, side)) toss(st, side);
    advance(st, step); st.events.length = 0;
  }
  return st;
}
