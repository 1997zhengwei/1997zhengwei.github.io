// node tools/calibrate.mjs [rounds] [skill] → prints NEEDS so a bot of that skill
// (default novice) opens ring i near CADENCE[i].
// For each fence in turn: block it, let the bot play until the target second, and take
// the median score at that moment as the fence's threshold.
import * as R from '../src/rules.mjs';
import { play } from './bot.mjs';
const N = Number(process.argv[2] || 24);
const SKILL = process.argv[3] || 'novice';
const saveTime = { ...R.TIME, gates: [...R.TIME.gates] };
for (let i = 0; i < R.NEEDS.length; i++) {
  for (let j = i; j < R.NEEDS.length; j++) R.NEEDS[j] = Infinity;
  R.TIME.start = R.CADENCE[i];
  R.TIME.gates.fill(0);
  R.TIME.landmark = 0;
  const scores = [];
  for (let k = 0; k < N; k++) scores.push(play(200 + k, SKILL).score);
  scores.sort((a, b) => a - b);
  R.NEEDS[i] = Math.round(scores[N >> 1]);
  console.error(`ring ${i} (${R.RINGS[i + 1].name}) at ${R.CADENCE[i]}s → ${R.NEEDS[i]}`);
}
Object.assign(R.TIME, saveTime);
console.log(JSON.stringify(R.NEEDS));
