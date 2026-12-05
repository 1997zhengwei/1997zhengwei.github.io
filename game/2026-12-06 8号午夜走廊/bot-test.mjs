// bot-test.mjs —— 《8号午夜走廊》数值与三星路线验证机器人（每项 300 局）
import {
  LEVELS,
  createGameState,
  submitDecision,
  stepTimer,
  continueAfterReveal,
  getStarCount,
} from './rules.js';

function simulate(levelIndex, profile, seed = 1) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  const state = createGameState({ levelIndex, seed });
  submitDecision(state, 'forward'); // 离开 0 号基准间

  // accuracy: 识破正确率, thinkRatio: 用掉本间倒计时的比例
  const cfg = {
    random: { acc: 0.5, minT: 0.15, maxT: 0.55 },       // 纯瞎猜
    careful: { acc: 0.92, minT: 0.55, maxT: 0.85 },     // 慢看仔细派（准但慢）
    sharp: { acc: 0.96, minT: 0.25, maxT: 0.5 },        // 敏锐老手（准且快）
    speedrun: { acc: 1.0, minT: 0.12, maxT: 0.3 },      // 极速火眼金睛
  }[profile];

  let steps = 0;
  while (state.phase === 'active' || state.phase === 'reveal') {
    steps++;
    if (steps > 60) break;

    if (state.phase === 'reveal') {
      continueAfterReveal(state);
      continue;
    }

    const spend = state.level.timePerRoom * (cfg.minT + rand() * (cfg.maxT - cfg.minT));
    let elapsed = 0;
    while (elapsed < spend && state.phase === 'active') {
      stepTimer(state, 0.1);
      elapsed += 0.1;
    }
    if (state.phase !== 'active') continue;

    const hasAnomaly = Boolean(state.anomalyId);
    const rightChoice = hasAnomaly ? 'back' : 'forward';
    const wrongChoice = hasAnomaly ? 'forward' : 'back';
    const choice = rand() < cfg.acc ? rightChoice : wrongChoice;
    submitDecision(state, choice);
  }

  const won = state.phase === 'won';
  const stars = won ? getStarCount(state.score, state.level) : 0;
  return { won, stars, score: Math.round(state.score), mistakes: state.mistakes };
}

const RUNS = 300;
console.log('=== 《8号午夜走廊》v0.2.2 数值验证（每项 300 局）===');
for (let li = 0; li < LEVELS.length; li++) {
  const lv = LEVELS[li];
  console.log(`\n[第${lv.id}夜 · ${lv.badge}] 星级线: ${lv.stars.join(' / ')}`);
  for (const profile of ['random', 'careful', 'sharp', 'speedrun']) {
    let winCnt = 0;
    let starSum = 0;
    let s3Cnt = 0;
    let scoreSum = 0;
    for (let r = 0; r < RUNS; r++) {
      const res = simulate(li, profile, li * 50000 + r * 41 + 9);
      if (res.won) winCnt++;
      starSum += res.stars;
      if (res.stars === 3) s3Cnt++;
      scoreSum += res.score;
    }
    console.log(
      `  ${profile.padEnd(9)} | 通关率 ${String(Math.round((winCnt / RUNS) * 100)).padStart(3)}% | 均星 ${(starSum / RUNS).toFixed(2)} | 三星率 ${String(Math.round((s3Cnt / RUNS) * 100)).padStart(3)}% | 均分 ${Math.round(scoreSum / RUNS)}`
    );
  }
}
