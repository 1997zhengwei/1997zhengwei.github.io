// 撑住大桥 camera targets — pure (used by the view and by tools/audit.mjs).
// World: X along the bridge, Y up (sea at 0), Z toward the camera.
export const PLAZA = { x: 0, z: 36 };
// portrait 3/4 view: the hero under the broken deck in the lower-middle, queue on the left, safe side on the right
export function gameCam(hx = 0, hy = 2, flying = false, pull = 0) {
  const fx = flying ? hx * 0.85 : 0;
  const fy = flying ? Math.max(0, hy - 3) * 0.6 : 0;
  return [
    [-8.4 + fx, 9.2 + fy + pull * 2, 15.8 + pull * 5],
    [0.5 + fx, 3.9 + fy, 1.0],
  ];
}
// the news shot: closer on the hero and the repaired deck, crowd on the right
export function endCam() {
  return [
    [-7.8, 7.4, 17.5],
    [1.8, 1.9, 1.5],
  ];
}
export function plazaCam() {
  return [
    [PLAZA.x + 0.3, 2.6, PLAZA.z + 13.5],
    [PLAZA.x, 0.9, PLAZA.z - 3],
  ];
}
