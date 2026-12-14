// 摩天楼救援 camera targets — pure (used by the view and by tools/audit-clip.mjs).
// World: X = across the building, Y = up, Z = toward the camera (the open face is at z = DEPTH/2).
import { FH, DEPTH } from './rules.mjs';
export const PLAZA_X = -90;
export function gameCam(hx, hy, n = 0, pull = 0) {
  // the hero's floor fills ~40% of the portrait screen, half a floor shows above and below
  const d = 11.6 + Math.min(n, 8) * 0.4 + pull * 9;
  return [
    [hx * 0.5 + 1.7, hy + 3.9 + pull * 3, DEPTH / 2 + d],
    [hx * 0.84, hy + 2.45 + Math.min(n, 8) * 0.12, 0],
  ];
}
// the news shot: the hero hovering in front of the building, the cheering crowd below
export function endCam(N) {
  void N;
  return [
    [2.6, 6.4, 28.5],
    [0, 8.2, 6],
  ];
}
export function plazaCam(px) {
  return [
    [px + 0.3, 1.9, 9.6],
    [px, 0.3, 0],
  ];
}
