// bot-test.mjs —— 10 夜完整版数值与机制验证机器人（每项 200 局，共 8000 局）
import {
  CHARACTERS,
  LEVELS,
  createGameState,
  placeCharacter,
  toggleMidnight,
  tapSlot,
  stepGame,
  getStarCount,
} from './rules.js';

function simulate(levelIndex, profile, seed = 1) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  const state = createGameState({ mode: 'challenge', levelIndex, seed });
  const slots = state.slots.length;

  let lineup = [];
  if (profile === 'random') {
    const pool = [...CHARACTERS];
    for (let i = 0; i < slots; i++) {
      const pick = pool.splice(Math.floor(rand() * pool.length), 1)[0];
      lineup.push(pick.id);
    }
  } else if (profile === 'novice') {
    lineup = ['bear', 'rabbit', 'box', 'tv', 'rooster'].slice(0, slots);
  } else if (profile === 'pro-cool') {
    lineup = ['rooster', 'cat', 'box', 'clown', 'fox'].slice(0, slots);
  } else if (profile === 'pro-burst') {
    lineup = ['rooster', 'cat', 'fox', 'clown', 'tv'].slice(0, slots);
  }

  placeCharacter(state, 0, lineup[0]);
  let placed = 1;
  let nextActionAt = profile === 'random' ? 0.9 : profile === 'novice' ? 0.55 : 0.25;
  const tapDelays = new Map();

  const dt = 0.05;
  while (state.phase === 'active') {
    if (placed < lineup.length && state.elapsed >= nextActionAt) {
      // 找一个空槽放进去（兼容窜房机制）
      const empty = state.slots.find((sl) => !sl.charId);
      if (empty) {
        placeCharacter(state, empty.index, lineup[placed]);
        placed += 1;
      }
      nextActionAt = state.elapsed + (profile === 'random' ? 0.8 + rand() * 1.4 : profile === 'novice' ? 0.55 : 0.25);
    }

    if ((profile === 'pro-cool' || profile === 'pro-burst') && placed === lineup.length && !state.midnight && state.elapsed >= 4.0) {
      toggleMidnight(state, true);
    }

    for (const slot of state.slots) {
      // 随机乱玩可能会误点空槽幻影
      if (!slot.charId && slot.phantomCharId && profile === 'random' && rand() < 0.04) {
        tapSlot(state, slot.index);
        continue;
      }

      if (!slot.charId) {
        tapDelays.delete(slot.index);
        continue;
      }

      // 处理监控花屏（第 6、7、9、10 夜）
      if (slot.jammed) {
        const key = `jam-${slot.index}`;
        if (!tapDelays.has(key)) {
          const delay = profile === 'random' ? 2.5 : profile === 'novice' ? 0.9 : 0.35;
          tapDelays.set(key, state.elapsed + delay);
        }
        if (state.elapsed >= tapDelays.get(key)) {
          tapSlot(state, slot.index);
          tapDelays.delete(key);
        }
        continue;
      } else {
        tapDelays.delete(`jam-${slot.index}`);
      }

      // 处理红灯过载拍停
      if (slot.overloaded) {
        if (!tapDelays.has(slot.index)) {
          let delay;
          if (profile === 'random') {
            delay = rand() < 0.35 ? 1.2 + rand() * 2.5 : 99;
          } else if (profile === 'novice') {
            delay = 0.85 + rand() * 1.35;
          } else {
            delay = 0.32 + rand() * 0.52;
          }
          tapDelays.set(slot.index, state.elapsed + delay);
        }
        if (state.elapsed >= tapDelays.get(slot.index)) {
          tapSlot(state, slot.index);
          tapDelays.delete(slot.index);
        }
      } else {
        tapDelays.delete(slot.index);
      }
    }

    stepGame(state, dt);
    if (state.elapsed > 120) break;
  }

  const won = state.phase === 'won';
  const stars = won ? getStarCount(state.score, state.level) : 0;
  return { won, stars, score: Math.round(state.score), saves: state.saves };
}

const RUNS = 200;
console.log('=== 午夜监控室：镇压混音 v0.3.1（10夜 × 200局）===');
for (let li = 0; li < LEVELS.length; li++) {
  const lv = LEVELS[li];
  console.log(`\n[第${lv.id}夜 · ${lv.badge}] 目标: ${lv.stars.join(' / ')}`);
  for (const profile of ['random', 'novice', 'pro-cool', 'pro-burst']) {
    let winCnt = 0;
    let starSum = 0;
    let threeStarCnt = 0;
    let scoreSum = 0;
    for (let r = 0; r < RUNS; r++) {
      const res = simulate(li, profile, li * 10000 + r * 37 + 7);
      if (res.won) winCnt++;
      starSum += res.stars;
      if (res.stars === 3) threeStarCnt++;
      scoreSum += res.score;
    }
    const avgScore = Math.round(scoreSum / RUNS);
    const avgStar = (starSum / RUNS).toFixed(2);
    const winPct = Math.round((winCnt / RUNS) * 100);
    const s3Pct = Math.round((threeStarCnt / RUNS) * 100);
    console.log(`  ${profile.padEnd(10)} | 通关率 ${String(winPct).padStart(3)}% | 均星 ${avgStar} | 三星率 ${String(s3Pct).padStart(3)}% | 均分 ${avgScore}`);
  }
}
