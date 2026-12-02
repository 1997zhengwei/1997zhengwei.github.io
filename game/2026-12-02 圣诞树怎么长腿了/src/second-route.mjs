// The second delivery route. Positions use the same room coordinates as the first eight.
const door = (wall, at, sleep, look, warn = 1) => ({ type: 'door', wall, at, sleep, look, warn });
const sentry = (x, z, travel, base, rate, phase = 0) => ({
  type: 'soldier', x, z, travel, base, rate, phaseOffset: phase,
  amp: .96, w1: .77, w2: 1.48, half: .25, range: 5.85,
});

export const SECOND_ROUTE = [
  {
    id: 9, name: '布谷钟屋', theme: 'green', time: 34, speed: 1.04, par: [15, 7],
    hint: '布谷鸟报时时，孩子会转头看钟。',
    route: [[-.8,2.5],[.55,1.45],[.95,.15],[-.65,-.85],[-1.27,-2.2],[-.45,-3.28],[1.13,-3.6]], target: [2.12,-4.5],
    watchers: [door('back',-.6,[1.8,2.5],[2.1,2.8])],
    clock: { x:-2.27, z:-4.86, period:6.1, duration:1.95, offset:2.8 },
    cookies: [.29,.63,.85], props: ['sofaL','windowR','lampR'],
  },
  {
    id: 10, name: '锡兵哨所', theme: 'red', time: 33, speed: 1.08, par: [24, 10],
    hint: '锡兵一边巡逻一边转灯，等金色扇光扫过再走。',
    route: [[1.35,2.45],[.55,1.3],[-.8,.42],[.12,-.72],[1.24,-1.56],[.38,-2.65],[-1.17,-3.55]], target: [-2.16,-4.5],
    watchers: [sentry(-2.35,-1.25,1.5,.05,.84)],
    cookies: [.22,.54,.81], props: ['windowR','toyboxR','rugNone'],
  },
  {
    id: 11, name: '姜饼厨房', theme: 'brown', time: 34, speed: 1.08, par: [22, 10],
    hint: '铜壶冒汽时，走进薄荷色圆圈就能藏住树。',
    route: [[-1.05,2.52],[-.6,1.35],[.1,.25],[1.02,-.58],[.6,-1.48],[-.45,-2.45],[-1.23,-3.52]], target: [-2.2,-4.52],
    watchers: [door('back',1.5,[1.85,2.55],[2.05,2.75],.98)],
    steam: { x:.6, z:-.59, r:1.52, period:5.55, duration:2.85, offset:2.2 },
    cookies: [.23,.52,.83], props: ['fireL','windowR','lampL'],
  },
  {
    id: 12, name: '玩具邮局', theme: 'blue', time: 35, speed: 1.08, par: [20, 9],
    hint: '到信封脚垫上松手，等红章落下再出发。',
    route: [[1.48,2.48],[.12,1.4],[-1.12,.48],[-.55,-.88],[.93,-1.65],[.13,-2.7],[-1.15,-3.49]], target: [-2.15,-4.48],
    watchers: [door('right',-2.4,[2.35,3.1],[1.55,2.05])],
    stamps: [.43], cookies: [.24,.68,.86], props: ['windowL','shelfBack','lampR'],
  },
  {
    id: 13, name: '冬夜温室', theme: 'green', time: 42, speed: 1.07, par: [21, 9],
    hint: '借雾穿过手电光。别在猫身边躲太久，它会吵醒门里的孩子。',
    route: [[1.8,2.43],[.84,1.35],[-.55,.58],[-.88,-.7],[.3,-1.42],[1.12,-2.55],[1.27,-3.6]], target: [2.2,-4.48],
    watchers: [{type:'torch',x:-2.42,z:-4.32,base:.73,amp:.9,w1:.7,w2:1.42,half:.32,range:7.5},
      door('left',-1.7,[3.1,3.9],[1.35,1.75],1.05)],
    steam: { x:-.47, z:-.53, r:1.53, period:5.7, duration:2.6, offset:1.8 },
    cat: { x:1.83,z:-1.85,r:1.22,fill:1.35 },
    cookies: [.25,.57,.85], props: ['windowR','rugNone'],
  },
  {
    id: 14, name: '发条车站', theme: 'red', time: 39, speed: 1.13, par: [26, 12],
    hint: '先在站台盖戳，过铁轨时留意车灯和锡兵。',
    route: [[-1.4,2.48],[-.2,1.65],[1.05,.65],[.38,-.45],[-.83,-1.25],[-1.32,-2.25],[-.3,-3.12],[1.07,-3.58]], target: [2.12,-4.53],
    watchers: [sentry(2.48,-.94,1.24,Math.PI,.72,1.1)],
    train: { cx:-.16,cz:-.63,rx:1.75,rz:1.02,speed:1.58,cars:3,start:.32 },
    stamps: [.27], cookies: [.18,.53,.79], props: ['windowL','lampL','rugNone'],
  },
  {
    id: 15, name: '星夜钟楼', theme: 'gold', time: 46, speed: 1.12, par: [23, 11],
    hint: '集齐两枚邮戳送出最后一份礼。钟声能引开孩子，锡兵仍在巡逻。',
    route: [[1.45,2.5],[.1,1.65],[-1.28,.85],[-.4,-.05],[.97,-.84],[.45,-1.75],[-1.11,-2.46],[-.6,-3.35],[1.02,-3.62]], target: [2.08,-4.55],
    watchers: [door('back',-.36,[2.8,3.7],[1.5,1.95]),sentry(-2.5,-1.32,1.14,.02,.8,2.3)],
    clock: { x:-2.28,z:-4.84,period:6.1,duration:2.1,offset:2.6 },
    stamps: [.24,.75], cookies: [.15,.45,.68,.91], props:['windowR','lampR','rugRound'],
  },
];

// A positive value is the remaining length of the audible/visible window.
export function secondsActive(cycle, t) {
  if (!cycle) return 0;
  const phase = (t + cycle.offset) % cycle.period;
  return Math.max(0, cycle.duration - phase);
}

export function inSteam(s, p) {
  const zone = s.lv.steam;
  return !!zone && secondsActive(zone, s.beamTime) > 0 &&
    Math.hypot(p.x - zone.x, p.z - zone.z) <= zone.r;
}

export function atPost(s) {
  const stop = s.lv.stamps?.[s.stampCount];
  return stop !== undefined && s.s >= stop * s.route.L;
}
export const STAMP_SECONDS = .85;
