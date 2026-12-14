// 摩天楼救援 — static data: 8 heroes, 6 buildings, upgrades. Pure (node-runnable).

// one superpower per hero. cd = cooldown in seconds.
export const HEROES = [
  { id: 'falcon', name: '雷神', col: '#248afa', power: 'freeze', pname: '雷霆万钧', cd: 15 },
  { id: 'blaze', name: '钢铁侠', col: '#dc2334', power: 'flight', pname: '喷射飞行', cd: 17 },
  { id: 'rock', name: '绿巨人', col: '#329f42', power: 'rage', pname: '狂暴变身', cd: 11 },
  { id: 'leaf', name: '森灵', col: '#00c7b1', power: 'vine', pname: '万藤牵引', cd: 13 },
  { id: 'guard', name: '美国队长', col: '#2f62e0', power: 'disc', pname: '回旋飞盾', cd: 15 },
  { id: 'jet', name: '星翼', col: '#ff9a2e', power: 'jet', pname: '音速升空', cd: 13 },
  { id: 'gale', name: '风铃', col: '#8fdc2a', power: 'wind', pname: '飓风转移', cd: 15 },
  { id: 'coil', name: '弹弹', col: '#ffc21a', power: 'strong', pname: '极限超载', cd: 15 },
];

// Hero indices are permanent save/model IDs. Only this list controls progression.
export const ORDER = [5,4,1,3,7,2,6,0];
const prices = [0,0,150,220,300,400,520,650];
const tips = [
  '本层和下两层，灭火清障',
  '5秒自由飞，上下拖动换层',
  '7秒双倍负重，破障跳层',
  '拉回同层所有人，背满为止',
  '击碎同层障碍，接回两人',
  '带人直升四层',
  '一键送上飞机，空手退火',
  '7秒多背4人，负重不减速'
];
ORDER.forEach((id,rank)=>Object.assign(HEROES[id],{rank,cost:prices[rank],tip:tips[id]}));
export const freeRoster = () => HEROES.map(h=>Number(h.cost===0));
export const nextLocked = owned => ORDER.find(id=>!owned[id]);

// civilian kinds: special ones give the ★ bonus when you deliver them yourself
export const KINDS = {
  worker: { name: '上班族' },
  grandma: { name: '奶奶', special: true },
  baby: { name: '宝宝', special: true },
  cat: { name: '猫咪', special: true },
  dog: { name: '狗狗' },
  chef: { name: '厨师' },
  nurse: { name: '护士' },
  patient: { name: '病人', special: true },
  kid: { name: '小学生' },
  teacher: { name: '老师', special: true },
  bride: { name: '新娘', special: true },
  bellhop: { name: '门童' },
  anchor: { name: '主播', special: true },
  cameraman: { name: '摄像' },
  boss: { name: '老板' },
  cleaner: { name: '擦窗工' },
};

// hazard: one new thing per building
const [apt,hosp,school,hotel,tv,sky] = [
  { id: 'apt', name: '公寓楼', floors: 4, I: 18, grace: 6, waveLimit: 0, dropEvery: Infinity, holeChance: 0, hazard: null, specials: ['baby', 'grandma'], extras: ['worker', 'worker', 'dog', 'chef'], theme: 0 },
  { id: 'hosp', name: '医院', floors: 6, I: 13, grace: 3, waveLimit: 0, dropEvery: 8, holeChance: 0, hazard: 'gas', specials: ['patient', 'grandma'], extras: ['nurse', 'nurse', 'worker', 'chef'], theme: 1 },
  { id: 'school', name: '学校', floors: 8, I: 11.5, grace: 3, waveLimit: 1, dropEvery: 5.5, holeChance: 0, hazard: 'wet', specials: ['teacher', 'baby'], extras: ['kid', 'kid', 'kid', 'worker'], theme: 2 },
  { id: 'hotel', name: '酒店', floors: 10, I: 8.8, hazard: 'elevator', specials: ['bride', 'grandma', 'dog'], extras: ['bellhop', 'chef', 'worker', 'worker'], theme: 3 },
  { id: 'tv', name: '电视塔', floors: 12, I: 7.9, hazard: 'glass', specials: ['anchor', 'cat', 'baby'], extras: ['cameraman', 'worker', 'worker', 'boss'], theme: 4 },
  { id: 'sky', name: '摩天大楼', floors: 13, I: 7.6, hazard: 'wind', specials: ['baby', 'grandma', 'cat', 'boss'], extras: ['worker', 'worker', 'cleaner', 'dog', 'chef'], theme: 5 },
];
export const BUILDINGS = [
  {...apt,name:'入门公寓',tutorial:true},
  {...apt,id:'garden',name:'花园公寓',floors:5,I:15,grace:4},
  hosp,
  {...hosp,id:'ward',name:'住院楼',floors:7,I:12,grace:1,dropEvery:6,waveLimit:1},
  school,
  {...school,id:'campus',name:'教学楼',floors:9,I:11.2,grace:3,waveLimit:1,dropEvery:4.8,holeChance:.15},
  hotel,
  {...hotel,id:'suite',name:'云端酒店',floors:11,I:8.3},
  tv, sky
];
export const LEGACY_STAGES=[0,2,4,6,8,9];
export const HAZARD_NAME = { gas: '燃气管', wet: '湿滑地板', elevator: '坠落电梯', glass: '爆裂玻璃', wind: '高空大风' };

// upgrades: 3 levels each
export const UPGRADES = [
  { id: 'cap', name: '背得多', cost: [100, 220, 400] },
  { id: 'speed', name: '跑得快', cost: [80, 180, 320] },
  { id: 'cd', name: '超能充能', cost: [90, 200, 350] },
  { id: 'bag', name: '大气垫', cost: [120, 240, 400] },
];
