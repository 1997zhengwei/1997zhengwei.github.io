// node tools/check.mjs — two bots play the real rules and print the pacing:
//   careful: dodges warned birds / lightning, keeps the bunch modest, buys toughness and the guard early
//   greedy : grabs everything, fills the bunch, ignores warnings, buys capacity and helium first
// It prints time to the first lift, each new layer, sky-town milestones and the moon (finale).
import { create, step, goal, liftOf, ceilOf, capOf, placeOf, buy, upCost, liftedCount, LIFTS, LIFT, COLS, LAYERS, UPGRADES, layerAt, MOON } from '../src/rules.mjs';

const DT = 1 / 20;
const MIN = Number(process.env.MIN || 60);
const VERB = !!process.env.VERB;
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function run(kind, seed) {
  const s = create();
  s.R = mulberry(seed);
  const careful = kind === 'careful';
  const log = [];
  const mark = (what) => log.push([s.t, what]);
  let target = null,
    retT = 0,
    stuckT = 0,
    lastD = 1e9,
    avoid = null;
  const order = careful ? ['cap', 'guard', 'helium', 'tough', 'pump'] : ['cap', 'helium', 'cap', 'pump', 'tough', 'guard'];
  const firsts = {};
  while (s.t < MIN * 60) {
    // shopping
    for (const id of order) {
      const c = upCost(s, id);
      if (c != null && s.coins >= c + (careful ? 0 : 0)) {
        buy(s, id);
        mark(`买 ${UPGRADES.find((u) => u.id === id).name} Lv${s.up[id]}`);
      }
    }
    if ((retT -= DT) <= 0) {
      retT = 0.25;
      target = pick(s, careful);
    }
    const inp = drive(s, target, careful);
    // dodge
    if (careful) {
      for (const b of s.birds)
        if ((b.st === 'warn' || b.st === 'dive') && Math.hypot(b.x - s.p.x, b.z - s.p.z) < 14) {
          const dx = s.p.x - b.x,
            dz = s.p.z - b.z,
            d = Math.hypot(dx, dz) || 1;
          inp.x = dx / d;
          inp.z = dz / d;
          if (b.y > s.p.y + 2) inp.hold = true;
        }
      for (const st of s.storms)
        if (st.st !== 'idle' && Math.hypot(st.sx - s.p.x, st.sz - s.p.z) < 6) {
          const dx = s.p.x - st.sx,
            dz = s.p.z - st.sz,
            d = Math.hypot(dx, dz) || 1;
          inp.x = dx / d;
          inp.z = dz / d;
        }
    }
    step(s, DT, inp);
    if (process.env.DBG === kind && Math.floor(s.t / 20) !== Math.floor((s.t - DT) / 20)) {
      const G = goal(s);
      console.log(fmt(s.t), 'p', s.p.x.toFixed(0), s.p.y.toFixed(1), s.p.z.toFixed(0), 'C', ceilOf(s).toFixed(0), 'bunch', s.bunch.join(''), 'T', target && [target.x.toFixed(0), target.y.toFixed(0), target.z.toFixed(0), target.tie ? 'tie' : ''].join(','), 'goal', G && G.id, JSON.stringify(G && G.rem), 'coins', s.coins, 'ground', s.p.ground, 'hold', inp.hold);
    }
    for (const e of s.ev) {
      if (e.k === 'lift') {
        mark(`升空 #${e.n} ${LIFT[e.id].name}`);
        if (!firsts.lift) firsts.lift = s.t;
        if (e.n === 5) firsts.l5 = s.t;
        if (e.n === 10) firsts.l10 = s.t;
        if (e.id === 'clock') firsts.clock = s.t;
        if (e.n === LIFTS.length) firsts.all = s.t;
      }
      if (e.k === 'layer') {
        mark(`新层 ${LAYERS[e.i].name}`);
        firsts['layer' + e.i] = s.t;
      }
      if (e.k === 'moon') {
        mark('到月亮了!');
        firsts.moon = s.t;
      }
      if (e.k === 'rescue') mark(`救到 ${e.id}`);
    }
    s.ev.length = 0;
    if (firsts.moon && firsts.all) break;
  }
  return { s, log, firsts };
}

// choose what to do next
function pick(s, careful) {
  const P = s.p;
  const G = goal(s);
  const C = ceilOf(s);
  const cnt = {};
  for (const c of s.bunch) cnt[c] = (cnt[c] || 0) + 1;
  if (G && G.kind === 'lift') {
    const o = G.o;
    const rem = G.rem;
    const needCols = Object.keys(rem).filter((c) => rem[c] > 0);
    const haveAll = needCols.every((c) => (cnt[c] || 0) >= rem[c]);
    const haveSome = needCols.some((c) => cnt[c] > 0);
    const full = s.bunch.length >= capOf(s);
    // after tying everything we hold for it, keep enough lift to be useful
    if (haveAll || (full && haveSome)) return { x: o.x + o.hw + 1.4, y: 0, z: o.z, tie: true };
    // collect: needed colours first, then anything that adds lift
    let best = null,
      bs = -1;
    const consider = (q, col, avail = true) => {
      if (!avail) return;
      if (q.y > C + 3 && q.y > P.y + 3) return;
      const needIt = rem[col] > 0 && (cnt[col] || 0) < rem[col];
      let v = needIt ? 6 + COLS[col].lift : COLS[col].lift * (careful ? 0.6 : 1.2);
      if (full) {
        const minL = Math.min(...s.bunch.map((c) => COLS[c].lift));
        if (!needIt && COLS[col].lift <= minL) return;
        if (needIt && COLS[col].lift < minL && !s.bunch.some((c) => !(rem[c] > 0) && COLS[c].lift <= COLS[col].lift)) return;
      }
      if (careful && !needIt && s.bunch.length >= Math.max(6, capOf(s) - 3)) v *= 0.3;
      const d = Math.hypot(q.x - P.x, q.z - P.z) + Math.abs(q.y - P.y) * 0.5;
      const sc = v / (d + 12);
      if (sc > bs) (bs = sc), (best = { x: q.x, y: q.y, z: q.z });
    };
    for (const o2 of s.spots) if (o2.t <= 0 && !(o2.anchor && s.lift[o2.anchor].st === 'rising')) consider(placeOf(s, o2), o2.col);
    for (const st of s.stalls)
      if (st.have > 0 && (!st.needLift || s.lift[st.needLift].st === 'sky')) {
        const q = placeOf(s, st);
        for (const c of new Set(st.cols)) consider({ x: q.x, y: q.y, z: q.z }, c);
      }
    for (const d of s.drift) consider(d, d.col);
    if (best) return best;
    return { x: o.x + o.hw + 1.4, y: 0, z: o.z, tie: true };
  }
  if (G && G.kind === 'moon') {
    if (C >= MOON.y - MOON.r - 1) return { x: MOON.x, y: MOON.y - MOON.r - 1, z: MOON.z };
    // not enough lift yet: grab the best balloons around
    let best = null,
      bs = -1;
    const minL = s.bunch.length >= capOf(s) ? Math.min(...s.bunch.map((c) => COLS[c].lift)) : 0;
    const consider = (q, col) => {
      if (q.y > C + 3 && q.y > P.y + 3) return;
      if (COLS[col].lift <= minL) return;
      const d = Math.hypot(q.x - P.x, q.z - P.z) + Math.abs(q.y - P.y) * 0.5;
      const sc = COLS[col].lift / (d + 12);
      if (sc > bs) (bs = sc), (best = { x: q.x, y: q.y, z: q.z });
    };
    for (const o2 of s.spots) if (o2.t <= 0) consider(placeOf(s, o2), o2.col);
    for (const st of s.stalls) if (st.have > 0 && (!st.needLift || s.lift[st.needLift].st === 'sky')) for (const c of new Set(st.cols)) consider(placeOf(s, st), c);
    if (best) return best;
    return { x: MOON.x, y: MOON.y - MOON.r - 1, z: MOON.z };
  }
  return { x: 0, y: 60, z: 0 };
}
function drive(s, T, careful) {
  const P = s.p;
  if (!T) return {};
  const dx = T.x - P.x,
    dz = T.z - P.z,
    d = Math.hypot(dx, dz);
  const inp = { x: 0, z: 0 };
  if (d > 0.6) {
    inp.x = dx / d;
    inp.z = dz / d;
  }
  // descend when we are above the target and close; jump when walking toward something above
  const dy = T.y - P.y;
  if (dy < -1.5 && d < 10 + Math.abs(dy) * 0.4) inp.hold = true;
  if (dy < -1.5 && T.tie && d < 18) inp.hold = true;
  if (P.ground && (dy > 1.2 || d > 0.6) && ceilOf(s) <= 0 && Math.random() < 0.05) inp.jump = true;
  if (P.ground && dy > 1.5 && Math.random() < 0.1) inp.jump = true;
  return inp;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const kind of ['careful', 'greedy']) {
  const { s, log, firsts } = run(kind, kind === 'careful' ? 7 : 11);
  console.log(`\n══ ${kind === 'careful' ? '稳健 bot' : '贪心 bot'} ══`);
  const show = VERB ? log : log.filter(([, w]) => !w.startsWith('买'));
  for (const [t, w] of show) console.log(`  ${fmt(t)}  ${w}`);
  console.log(`  —— 首次升空 ${firsts.lift ? fmt(firsts.lift) : '×'} | 到屋顶 ${firsts.layer1 ? fmt(firsts.layer1) : '×'} | 到云朵集市 ${firsts.layer3 ? fmt(firsts.layer3) : '×'} | 浮空岛 ${firsts.layer4 ? fmt(firsts.layer4) : '×'} | 高空 ${firsts.layer5 ? fmt(firsts.layer5) : '×'} | 星空 ${firsts.layer6 ? fmt(firsts.layer6) : '×'}`);
  console.log(`  —— 天空小镇 5 件 ${firsts.l5 ? fmt(firsts.l5) : '×'} | 10 件 ${firsts.l10 ? fmt(firsts.l10) : '×'} | 钟楼 ${firsts.clock ? fmt(firsts.clock) : '×'} | 全部 ${firsts.all ? fmt(firsts.all) : '×'} | 月亮(结局) ${firsts.moon ? fmt(firsts.moon) : '×'}`);
  console.log(`  —— 用时 ${fmt(s.t)} 升空 ${liftedCount(s)}/${LIFTS.length} 金币 ${s.coins} 星 ${s.stars} 破 ${s.stat.pops} 摔 ${s.stat.falls} 拿 ${s.stat.picks} 伙伴 ${s.rescued.length} 气球 ${s.bunch.length}/${capOf(s)} 浮力 ${liftOf(s).toFixed(0)} 升级 ${JSON.stringify(s.up)}`);
}
