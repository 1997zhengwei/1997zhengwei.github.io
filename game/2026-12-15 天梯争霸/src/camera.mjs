// SkyLeague camera targets — pure (used by the view and by tools/audit-clip.mjs).
// Returns [position, look-at] in world space (X = x, Y = h, Z = -s).
import { H, TOP, floorS } from './maps.mjs';
const MAXSTACK = 40;
export function raceCam(px, py, pz, n, climbing, intro = 0) {
  const tall = Math.min(1, n / MAXSTACK),
    climb = climbing ? 1 : 0;
  const dist = 12.5 + tall * 3.5 + climb * 1.5 + intro * 4;
  return [
    [px * 0.7, py + 15.5 + tall * 3.5 + climb * 1.5 + intro * 4, pz + dist],
    [px * 0.8, py + 0.6 + climb * 1.5, pz - 5.6],
  ];
}
export function lineupCam(cx, cz) {
  return [
    [cx * 0.6, 5.4, cz + 13.5],
    [cx * 0.75, 0.6, cz],
  ];
}
export function podiumCam() {
  const s0 = floorS(TOP);
  return [
    [0, TOP * H + 5.2, -(s0 - 6.5)],
    [0, TOP * H + 2.4, -(s0 + 10)],
  ];
}
