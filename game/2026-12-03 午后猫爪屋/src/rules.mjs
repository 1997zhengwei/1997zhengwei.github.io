// 存档与成长：呼噜值 → 等级（每升一级换一个新项圈颜色）
export const SAVE_KEY = 'purrfect-cozy-v2';
export const need = lv => 70 + lv * 20;               // 从 lv 升到 lv+1 需要的呼噜值

export function levelOf(total) {
  let lv = 1, rest = total;
  while (rest >= need(lv)) { rest -= need(lv); lv++; }
  return { lv, frac: rest / need(lv) };
}

export function fresh() {
  return { total: 0, done: {}, seen: {}, vol: { sfx: .85, purr: .8, music: .45, amb: .55 }, firstVisit: true };
}
export function load(storage = globalThis.localStorage) {
  try {
    const s = JSON.parse(storage.getItem(SAVE_KEY) || 'null');
    if (s && Number.isFinite(s.total)) { const f = fresh(); return { ...f, ...s, vol: { ...f.vol, ...(s.vol || {}) }, done: s.done || {}, seen: s.seen || {} }; }
  } catch {}
  return fresh();
}
export function save(state, storage = globalThis.localStorage) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
}
