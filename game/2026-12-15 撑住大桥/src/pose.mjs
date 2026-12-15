// 撑住大桥 — the holding pose, pure (used by the view and by tools/audit.mjs).
// The broken edge of the slab rests on the hero's gloves: we solve how far the hero must crouch
// (arms tilt back, body leans, legs splay into a lunge) so the glove tops touch the slab underside;
// once fully crouched, the rock under the feet is pushed down into the sea instead.
import { DECK_Y, THICK, HALF, HERO_SCALE, MAXDROP, clamp } from './rules.mjs';

const S = HERO_SCALE;
// rig numbers from chars.mjs (model units): shoulder pivot height / x, glove top distance from pivot,
// leg pivot height, foot bottom distance from leg pivot
const SH_Y = 1.76,
  SH_X = 0.5,
  ARM = 0.89,
  LEG_Y = 1.08,
  LEG = 1.065;
export const DW = 2.4; // half deck width (z): the slab's front face
export const ROCK_TOP = DECK_Y - THICK - S * (SH_Y + ARM * Math.cos(0.5) - (LEG_Y - LEG)) - 0.0; // tall pose fits exactly at sag 0

// underside of the tilted half-slab at x (the halves pivot at the stubs and are stretched to meet at x = 0)
export function underAt(x, sag) {
  const drop = sag * MAXDROP;
  const th = Math.atan2(drop, HALF);
  return DECK_Y - drop * (1 - Math.min(1, Math.abs(x) / HALF)) - THICK * Math.cos(th);
}
// joint angles for crouch c ∈ [0,1]
export function joints(c, heavy = false) {
  return {
    T: 0.5 + 0.38 * c, // arm tilt back from vertical (world)
    lean: 0.32 * c, // whole body leans forward
    a: 0.55 * c, // lunge: one leg forward, one back
    b: 0.12 + 0.3 * c, // legs splay outward
    az: 0.1, // arms open slightly
    sw: heavy ? 1.18 : 1,
  };
}
// glove top height above the feet, and the glove z offset from the root, for crouch c
function geom(c, heavy) {
  const j = joints(c, heavy);
  const cl = Math.cos(j.lean),
    sl = Math.sin(j.lean);
  const feet = (LEG_Y - LEG * Math.cos(j.a) * Math.cos(j.b)) * cl;
  const hand = SH_Y * cl + ARM * Math.cos(j.T) * Math.cos(j.az);
  const handZ = SH_Y * sl - ARM * Math.sin(j.T);
  return { j, feet, hand, handZ, h: S * (hand - feet) };
}
// full pose: root position, joint angles, rock top, crush (how far the rock is pushed down)
export function holdPose(sag, heavy = false) {
  const hx = S * (SH_X * (heavy ? 1.18 : 1) + ARM * Math.sin(0.1)); // glove x (either side)
  const under = underAt(hx, sag);
  const need = under - ROCK_TOP;
  let c = 0;
  let g = geom(0, heavy);
  if (need < g.h) {
    const g1 = geom(1, heavy);
    if (need <= g1.h) {
      c = 1;
      g = g1;
    } else {
      let lo = 0,
        hi = 1;
      for (let k = 0; k < 22; k++) {
        const m = (lo + hi) / 2;
        if (geom(m, heavy).h > need) lo = m;
        else hi = m;
      }
      c = (lo + hi) / 2;
      g = geom(c, heavy);
    }
  }
  const rock = c >= 1 ? under - g.h : ROCK_TOP; // fully crouched: the rock gives way
  const rootY = rock - S * g.feet;
  // gloves sit 0.15 inside the slab's front face; the head stays in front of it
  const rootZ = DW - 0.15 - S * g.handZ;
  const handTop = rootY + S * g.hand;
  return { c, j: g.j, rootY, rootZ, rock, crush: ROCK_TOP - rock, under, handTop, gap: under - handTop, hx };
}
export const clampC = (c) => clamp(c, 0, 1);
