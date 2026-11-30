// 烟囱投递员 v3（无尽模式）规则测试：node test-rules.mjs
import assert from 'node:assert/strict';
import * as R from './rules.mjs';

function random(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function gauss(rnd) { return Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()); }
const perfectBot = (st, side) => { const c = R.candidate(st, side); return c && c.target.kind !== 'fire' && c.e >= 0 && c.e < .05; };
const shaky = (sd, lapse, seed) => {
  const rnd = random(seed), plan = {};
  return (st, side) => {
    const c = R.candidate(st, side); if (!c) return false;
    const id = c.target.id;
    if (!(id in plan)) plan[id] = c.target.kind === 'fire' ? (rnd() < .08 ? gauss(rnd) * sd : 99) : rnd() < lapse * st.speed / 6 ? 99 : gauss(rnd) * sd * (.8 + st.speed / 30);
    if (c.e >= plan[id]) { plan[id] = 99; return true; }
    return false;
  };
};
const fresh = R.newProfile();
const maxed = { ...R.newProfile(), up: { glove: 3, bell: 3, sack: 3, party: 3 }, sleds: ['wood', 'mint', 'candy', 'gold'], sled: 'mint' };

// 1. 街道生成：烟囱按距离排好，同侧房子不重叠，越往后越密
{
  const st = R.simulate(fresh, perfectBot, 42, 260);
  for (let k = 1; k < st.targets.length; k++) assert(st.targets[k].s > st.targets[k - 1].s, 'targets sorted');
  for (const side of [-1, 1]) {
    const hs = st.houses.filter(h => h.side === side);
    for (let k = 1; k < hs.length; k++) assert(hs[k].center - hs[k].w / 2 >= hs[k - 1].center + hs[k - 1].w / 2 + .85, 'no overlap');
  }
  const early = st.houses.filter(h => h.center < 300).length, late = st.houses.filter(h => h.center > 1500 && h.center < 1800).length;
  assert(late > early * 1.3, 'gets denser ' + early + ' → ' + late);
  assert(Math.abs(R.curveX(st, 20)) < 1e-6, 'starts straight');
  const firstDouble = st.houses.find(h => h.kind === 'double'), firstTriple = st.houses.find(h => h.kind === 'triple');
  assert(firstDouble && firstDouble.center > 110 && firstDouble.chimneys.length === 2, 'doubles come first');
  assert(!firstTriple || firstTriple.center > 640, 'triples only later');
  assert(st.houses.filter(h => h.kind === 'triple').length > 0, 'triples appear eventually');
  assert(Math.max(...[300, 600, 900, 1200].map(s => Math.abs(R.curveX(st, s)))) > 2, 'has bends');
}
// 2. 理想玩家不掉心、速度封顶；不投的玩家很快掉光心；乱投更快结束
{
  const top = R.simulate(fresh, perfectBot, 5, 240);
  assert.equal(top.misses, 0); assert.equal(top.passed, 0); assert.equal(top.hits, top.perfects);
  assert.equal(top.status, 'active'); assert(top.speed > R.MAX_SPEED && top.speed <= R.MAX_SPEED + 3, 'keeps speeding up after 1800 m');
  const idle = R.simulate(fresh, () => false, 5);
  assert.equal(idle.status, 'done'); assert.equal(idle.score, 0); assert(idle.t < 15, 'idle ends fast ' + idle.t);
  const spam = R.simulate(fresh, () => true, 5);
  assert.equal(spam.status, 'done'); assert(spam.t < 8, 'spam ends fast ' + spam.t);
}
// 2b. 火烟囱、气球、任务
{
  const st = R.simulate(fresh, perfectBot, 21, 200);
  assert(st.targets.some(t => t.kind === 'fire'), 'has fire chimneys');
  assert(st.dodged > 0 && st.burns === 0, 'perfect bot dodges fire');
  assert(st.balloons > 0, 'pops balloons');
  assert(st.missions.length === 3 && new Set(st.missions.map(m => m.id)).size === 3);
  // 故意投火烟囱：掉心
  const b = R.begin(fresh, 21);
  let burned = false;
  for (let i = 0; i < 40000 && !burned; i++) {
    for (const side of [-1, 1]) { const c = R.candidate(b, side); if (c && c.e >= 0 && c.e < .03) R.toss(b, side); }
    R.advance(b, 1 / 120);
    if (b.events.some(e => e.type === 'burn')) { burned = true; assert(b.events.some(e => e.type === 'hurt' && e.why === 'burn')); }
    b.events.length = 0;
  }
  assert(burned, 'throwing into fire burns');
  // 道具：神投手让宽判定也算完美；慢动作降速；金币雨翻倍
  const m = R.begin(fresh, 4); m.s = 800; m.t = 10; m.magic = 20; m.hearts = 999; m.targets.forEach(t => { t.state = 'hit'; });
  assert.equal(R.grade(m, m.k.good * 1.5), 'perfect');
  m.magic = 0; assert.equal(R.grade(m, m.k.good * 1.5), 'late');
  m.slow = 30; for (let i = 0; i < 120; i++) R.advance(m, 1 / 60);
  assert(m.slowF < .7 && m.speed < (R.BASE_SPEED + m.k.accel * m.t) * .7, 'slow power');
  // 任务完成会加奖励金币
  const done = R.simulate(fresh, perfectBot, 8, 120);
  const finished = done.missions.filter(x => x.done);
  assert.equal(done.bonus, finished.reduce((a, x) => a + x.reward, 0));
}
// 2c. 光圈一变绿（或金）就投：永远不会投偏、也不会漏户（含双烟囱、三烟囱挨得很近的情况）
{
  let throws = 0, bad = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const st = R.begin(fresh, seed); st.hearts = 1e9;
    while (st.t < 150) {
      for (const side of [-1, 1]) {
        const c = R.candidate(st, side);
        if (!c || c.target.kind === 'fire') continue;
        const g = R.grade(st, c.e);
        if (g === 'good' || g === 'perfect') { if (R.toss(st, side)) throws++; }
      }
      R.advance(st, 1 / 60);
      bad += st.events.filter(e => (e.type === 'miss' && !e.soft) || e.type === 'pass').length;
      st.events.length = 0;
    }
  }
  assert(throws > 2000); assert.equal(bad, 0, 'green ring must always be safe');
}
// 3. 计分：送到 1、完美 2、金烟囱 ×2、狂欢 ×2
{
  const st = R.begin(fresh, 9);
  let guard = 0;
  while (guard++ < 40000) {
    for (const side of [-1, 1]) if (perfectBot(st, side)) R.toss(st, side);
    R.advance(st, 1 / 120);
    const hit = st.events.find(e => e.type === 'hit');
    if (hit) {
      const want = 2 * (hit.target.kind === 'gold' ? 2 : 1) * (hit.combo >= st.k.fever ? 2 : 1) * (R.powered(st, 'rain') ? 2 : 1);
      assert.equal(hit.points, want);
    }
    st.events.length = 0;
    if (st.hits >= 40) break;
  }
  assert(st.hits >= 40);
}
// 4. 掉心与回心
{
  const st = R.begin(fresh, 3);
  assert.equal(st.hearts, 3);
  st.targets.forEach(t => { if (t.side === 1) t.state = 'hit'; });
  R.toss(st, 1); for (let i = 0; i < 90; i++) R.advance(st, 1 / 120);
  assert.equal(st.hearts, 2, 'empty throw costs a heart');
  assert(st.events.some(e => e.type === 'hurt'));
  const mint = R.begin({ ...fresh, sleds: ['wood', 'mint'], sled: 'mint' }, 3);
  assert.equal(mint.hearts, 4);
}
// 4b. 一户人家最多扣 1 颗心：先投早（扣 1），同一个烟囱接着漏掉（不再扣）
{
  const st = R.begin(fresh, 12);
  const first = st.targets.find(t => t.kind === 'normal' || t.kind === 'gold');
  let guard = 0;
  while (R.timing(st, first) < -.4 && guard++ < 20000) R.advance(st, 1 / 120);
  R.toss(st, first.side);                                  // 太早：落空
  for (let i = 0; i < 240; i++) R.advance(st, 1 / 120);    // 接着这个烟囱也错过
  const hurts = st.events.filter(e => e.type === 'hurt');
  assert.equal(first.state, 'passed');
  assert.equal(hurts.length, 1, 'one house costs at most one heart');
  assert.equal(st.hearts, 2);
  // 双烟囱两个都漏：只扣 1 颗
  const d = R.begin(fresh, 12); d.hearts = 99;
  const dbl = (() => { R.simulate; let g = 0; while (!d.houses.some(h => h.kind === 'double') && g++ < 400) R.advance(d, .5); return d.houses.find(h => h.kind === 'double'); })();
  if (dbl) {
    const before = { ...d }; d.hurtHouses = new Set(); d.events.length = 0;
    // 把它之前的烟囱都标成已送达，只看这户
    d.targets.forEach(t => { if (t.house !== dbl.id) t.state = 'hit'; });
    const h0 = d.hearts; d.graceUntil = 0;
    while (d.targets[dbl.chimneys[1]].state === 'open') R.advance(d, 1 / 60);
    assert.equal(h0 - d.hearts, 1, 'double house missed entirely costs one heart');
    void before;
  }
  // 扣心后的保护时间：0.7 秒内第二次失误不扣
  const g = R.begin(fresh, 3); g.targets.forEach(t => { t.state = 'hit'; });
  R.toss(g, 1); R.toss(g, -1);
  for (let i = 0; i < 90; i++) R.advance(g, 1 / 120);
  assert.equal(g.hearts, 2, 'grace period after a hit');
}
// 5. 商店：买升级、买雪橇、钱不够、存档清洗
{
  const p = R.newProfile(); p.coins = 100;
  assert(R.buyUpgrade(p, 'glove')); assert.equal(p.up.glove, 1); assert.equal(p.coins, 40);
  assert(!R.useSled(p, 'gold')); assert.equal(p.sled, 'wood');
  p.coins = 999; assert(R.useSled(p, 'gold')); assert.equal(p.sled, 'gold'); assert.equal(p.coins, 999 - 700);
  assert(R.useSled(p, 'wood')); assert.equal(p.coins, 299, 'switching back is free');
  p.coins = 9999; for (let i = 0; i < 5; i++) R.buyUpgrade(p, 'bell');
  assert.equal(p.up.bell, 3, 'max level 3');
  const k = R.stats({ ...p, sled: 'gold' }); assert(k.perfect < k.good);
  const dirty = R.cleanProfile({ coins: -5, up: { glove: 9 }, sleds: ['hack', 'mint'], sled: 'hack' });
  assert.equal(dirty.coins, 0); assert.equal(dirty.up.glove, 3); assert.deepEqual(dirty.sleds, ['wood', 'mint']); assert.equal(dirty.sled, 'wood');
  const st = R.simulate(fresh, shaky(.08, .02, 11), 11);
  const before = { ...p }; const r = R.settle(p, st);
  assert.equal(p.coins, before.coins + st.coins); assert.equal(r.coins, st.coins);
}
// 6. 难度曲线：模拟不同手稳程度的玩家
for (const [label, prof] of [['新手存档', fresh], ['满级存档', maxed]]) {
  const rows = [];
  for (const sd of [.06, .1, .13]) {
    const T = [], S = [];
    for (let run = 0; run < 24; run++) { const st = R.simulate(prof, shaky(sd, .03, run * 97 + 1), run + 1); T.push(st.t); S.push(st.score); }
    T.sort((a, b) => a - b); S.sort((a, b) => a - b);
    rows.push('手抖' + sd + 's 存活中位 ' + T[12].toFixed(0) + ' 秒、得分 ' + S[12]);
    if (prof === fresh && sd === .1) { assert(T[12] > 55 && T[12] < 160, 'casual run length ' + T[12]); assert(S[12] >= 60, 'casual earns coins'); }
  }
  console.log(label + ' · ' + rows.join(' · '));
}
console.log('delivery ok');
