// 撑住大桥 — static data: 8 heroes (models from 摩天楼救援), 5 bridges, upgrades. Pure (node-runnable).

// one superpower per hero, re-mapped to bridge holding. cd = cooldown (s), dur = how long it lasts (s).
export const HEROES = [
  { id: 'falcon', name: '雷神', col: '#42bfff', power: 'ice', pname: '雷霆架桥', cd: 15, dur: 6, cost: 300 },
  { id: 'blaze', name: '钢铁侠', col: '#ff4438', power: 'slow', pname: '时空减速', cd: 16, dur: 5, cost: 220 },
  { id: 'rock', name: '绿巨人', col: '#74cf38', power: 'pillar', pname: '震地石柱', cd: 19, dur: 5, cost: 0 },
  { id: 'leaf', name: '森灵', col: '#00c7b1', power: 'vine', pname: '藤蔓绑桥', cd: 17, dur: 7, cost: 150 },
  { id: 'guard', name: '美国队长', col: '#2f62e0', power: 'shield', pname: '星盾护送', cd: 14, dur: 7, cost: 400 },
  { id: 'jet', name: '星翼', col: '#ff9a2e', power: 'jet', pname: '喷气托举', cd: 13, dur: 6, cost: 520 },
  { id: 'gale', name: '风铃', col: '#8fdc2a', power: 'wind', pname: '旋风送车', cd: 12, dur: 1.2, cost: 650 },
  { id: 'coil', name: '弹弹', col: '#ffc21a', power: 'strong', pname: '怪力爆发', cd: 18, dur: 6, cost: 80 },
];

// Keep model and save indices stable. Only the carousel follows price.
export const ORDER = HEROES.map((_,i)=>i).sort((a,b)=>HEROES[a].cost-HEROES[b].cost);
ORDER.forEach((id,i)=>Object.assign(HEROES[id],{
  rank:i+1, force:[100,106,113,121,130,140,152,168][i], recovery:100+5*i
}));

// vehicles: w = weight on the deck, len = length (m), v = cruise speed (m/s)
export const VEHICLES = {
  car: { w: 1, len: 2.3, v: 4.0, name: '小汽车' },
  van: { w: 1.4, len: 2.8, v: 3.8, name: '面包车' },
  bus: { w: 2.3, len: 4.6, v: 3.3, name: '大巴' },
  truck: { w: 3, len: 5.0, v: 3.0, name: '大卡车' },
  train: { w: 5, len: 15.5, v: 4.0, name: '火车' },
};

// 5 bridges in order. q = the vehicle queue, par = time for the ⏱ star, twist = what is new.
// slip0 = sag above which cars start to slide; slipK = how fast they slide; wind = sway amplitude.
const C = 'car',
  V = 'van',
  B = 'bus',
  K = 'truck';
export const STAGES = [
  { id: 'mist', name: '晨雾跨海桥', q: [C, C, C, V, C, C], par: 42, slip0: 0.26, slipK: 1.3, wind: 0, base: 0.55, twist: null, theme: 0 },
  { id: 'rain', name: '雨夜高架', q: [C, C, B, C, V, C, C, B, C, V, C, B], par: 43, slip0: 0.16, slipK: 2.2, wind: 0, base: 0.6, twist: 'rain', theme: 1 },
  { id: 'gale', name: '台风吊桥', q: [C, V, C, K, C, C, B, C, V, C, K, C, C, B, V, C], par: 65, slip0: 0.16, slipK: 2, wind: 0.68, base: 0.6, twist: 'wind', theme: 2 },
  { id: 'rail', name: '火车铁路桥', q: [C, C, V, C, K, C, C, V, B, C, 'train', C, C, B, C, V, C, K, C, C], par: 76, slip0: 0.14, slipK: 2.1, wind: 0, base: 0.65, twist: 'train', theme: 3 },
  { id: 'final', name: '巨型斜拉桥', q: [C, V, B, C, C, K, V, C, B, C, C, K, V, C, 'train', C, C, K, V, C, B, C, K, C], par: 80, slip0: 0.12, slipK: 2, wind: 0.65, base: 0.7, twist: 'all', theme: 4 },
];
export const TWIST_NAME = { rain: '雨天路滑', wind: '台风摇晃', train: '火车要一口气过', all: '全都来了' };

// upgrades: 3 levels each
export const UPGRADES = [
  { id: 'str', name: '大力气', cost: [90, 200, 360] },
  { id: 'rec', name: '回气快', cost: [80, 180, 320] },
  { id: 'fly', name: '飞得快', cost: [80, 180, 320] },
  { id: 'cd', name: '超能充能', cost: [100, 220, 380] },
];
