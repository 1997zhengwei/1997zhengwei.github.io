// SkyLeague maps — pure data (no DOM, no three): geometry constants, the five maps, their floor
// themes, sky palettes, lane / step / brick counts, solid obstacles (colliders) and gadgets.
// Rules, view, decor, check and audit all read the same data, so what you see is what collides.
export const W = 11; // walkable half width (character centre)
export const R_CHAR = 0.7; // character body radius
export const RAIL = 11.75; // edge rail on every floor (inner face just outside W + R_CHAR)
export const D = 19; // floor depth
export const L = 10; // stair run
export const H = 6; // rise per climb
export const SP = D + L;
export const TOP = 4;
export const TOPD = 18;
export const floorS = (f) => f * SP;
export const floorEnd = (f) => f * SP + D;
export const lanesFor = (n) => {
  const sp = 20 / n,
    hw = Math.min(1.3, sp / 2 - 0.05);
  return Array.from({ length: n }, (_, k) => ({ c: -10 + (k + 0.5) * sp, hw }));
};

// surface: pat 0 tiles, 1 cloud/snow, 2 stripes, 3 planks, 4 craters; a/b/c pattern colours,
// band = edge band beyond the rail, side = slab side colour, win = city windows on the side
const S = (pat, a, b, c, band, side, extra = {}) => ({ pat, a, b, c, band, side, ...extra });
const pal = (top, hor, sun, hs, hg) => ({ top, hor, sun, hs, hg });

const c = (x, s, r, kind, h = 2.4) => ({ type: 'cyl', x, s, r, kind, h });
const b = (x, s, hx, hs, kind, h = 1.2, rot = 0) => ({ type: 'box', x, s, hx, hs, kind, h, rot });

export const MAPS = [
  {
    id: 'sky',
    rk: 0.99, // rival speed scale, evens out the maps
    name: '天空城',
    floors: ['城市屋顶', '云层', '彩虹', '飞艇甲板', '月亮奖台'],
    lanes: [8, 6, 5, 4],
    steps: [9, 10, 11, 12],
    spots: [6, 5, 4, 3],
    layout: 'grid',
    thick: [80, 2.6, 1.4, 1.8, 3],
    rail: '#ffffff',
    surf: [
      S(0, '#eecca3', '#dbb38c', '#8c6652', '#80a094', '#e8b48f', { win: 1 }),
      S(1, '#e6f2ff', '#b3d1fa', '#ffffff', '#e0edff', '#ebf2ff'),
      S(2, '#ffe0e8', '#ffffff', '#ff90a8', '#fff7fb', '#fff2fa', { rain: 1 }),
      S(3, '#cc874d', '#b87540', '#6b4021', '#8c5430', '#9e6138'),
      S(4, '#f7e8a8', '#e8d890', '#d8c682', '#f0e0a0', '#e6d699'),
    ],
    pal: [
      pal('#2f8ff0', '#bfe8ff', '#fff0cc', '#a8dcff', '#d9c7a8'),
      pal('#3d9cff', '#eaf8ff', '#fff6e0', '#cfeaff', '#e9eef8'),
      pal('#6f86ff', '#ffe1f1', '#fff0dc', '#d6d2ff', '#ffd9e8'),
      pal('#5b4fc9', '#ffc58f', '#ffd49a', '#b9a8ff', '#f0b48a'),
      pal('#10164a', '#5a4bb0', '#dfe6ff', '#8090ff', '#6a5aa8'),
    ],
    night: [0, 0, 0, 0, 1],
    bg: 'city',
    obstacles: [[], [], [], [], []],
    gadgets: {},
  },
  {
    id: 'candy',
    name: '糖果工厂',
    floors: ['巧克力车间', '薄荷糖层', '棉花糖云', '饼干屋顶', '蛋糕奖台'],
    lanes: [7, 6, 5, 4],
    steps: [9, 10, 11, 12],
    spots: [6, 5, 4, 3],
    layout: 'scatter',
    thick: [60, 2.2, 2.2, 1.8, 3],
    rail: '#ff7aa8',
    surf: [
      S(0, '#8a5534', '#9c6440', '#4a2a18', '#ffd1e3', '#f7a8c8'),
      S(2, '#9ff0d2', '#ffffff', '#ff8fb8', '#ffffff', '#8fe0c8'),
      S(1, '#ffe3f2', '#c9e2ff', '#ffffff', '#fff0f8', '#ffd0e8'),
      S(0, '#f2c07a', '#e8ae62', '#a8703a', '#ffe2b0', '#d89a58'),
      S(4, '#fff1f6', '#ffd6e6', '#ff9ec4', '#ffffff', '#ffc2da'),
    ],
    pal: [
      pal('#ff8fc7', '#ffe3f1', '#fff2e0', '#ffd1ea', '#e8b898'),
      pal('#8fc8ff', '#e6fff6', '#fffaf0', '#c9fff0', '#ffd6e8'),
      pal('#b58fff', '#ffe8fb', '#fff4f0', '#ead6ff', '#ffd9f0'),
      pal('#ff7f9e', '#ffd9a8', '#ffe2b8', '#ffc2d8', '#f2b07a'),
      pal('#5a2a8a', '#ff9ec4', '#ffe0f0', '#d49aff', '#a85a9a'),
    ],
    night: [0, 0, 0, 0, 0.4],
    bg: 'candy',
    obstacles: [[c(-4.2, 9.5, 0.85, 'lolli', 2.8), c(5.2, 13, 0.85, 'lolli', 2.8)], [c(0, 11, 0.6, 'cane'), c(-7.2, 14, 0.6, 'cane')], [c(6.5, 9, 0.85, 'lolli', 2.8)], [c(-3, 12, 0.6, 'cane'), c(3.6, 8, 0.6, 'cane')], []],
    gadgets: {
      // conveyor belts: strips across the floor, pushing sideways
      belts: [[{ s0: 7, s1: 9.2, dir: 1 }], [{ s0: 6.2, s1: 8.4, dir: -1 }, { s0: 14.4, s1: 16.4, dir: 1 }], [{ s0: 12.2, s1: 14.4, dir: -1 }], [{ s0: 5.6, s1: 7.8, dir: 1 }, { s0: 13.4, s1: 15.4, dir: -1 }], []],
      // marshmallow pads: hop forward
      pads: [[{ x: -8, s: 4 }], [{ x: 7.5, s: 4 }, { x: -3.6, s: 11.2 }], [{ x: -8, s: 5 }, { x: 2.5, s: 5.5 }], [{ x: 7.5, s: 10 }], []],
    },
  },
  {
    id: 'pirate',
    rk: 1.01, // rival speed scale, evens out the maps
    name: '海盗船',
    floors: ['底层甲板', '炮台甲板', '船长室顶', '桅杆横梁', '瞭望台'],
    lanes: [6, 5, 4, 4],
    steps: [9, 10, 11, 11],
    spots: [6, 5, 4, 3],
    layout: 'sides',
    thick: [40, 2.2, 2.2, 1.8, 3],
    rail: '#5a3218',
    surf: [
      S(3, '#d6a06a', '#c48f5a', '#6b4021', '#7a4626', '#6b3d22'),
      S(3, '#b87a48', '#a86c3c', '#5a3418', '#6b3d22', '#5e331d'),
      S(3, '#c9895a', '#b5784c', '#6a3a20', '#8a2a24', '#7a2a24'),
      S(3, '#a0703e', '#8f6236', '#4a2a14', '#5e331d', '#4e2a16'),
      S(0, '#ffd86a', '#f2c24a', '#b8862a', '#e0b040', '#8a5a2a'),
    ],
    pal: [
      pal('#2a9df0', '#bff0ff', '#fff4d8', '#a8e4ff', '#c8b890'),
      pal('#2f8ae8', '#d6f6ff', '#fff0d0', '#b8e8ff', '#c8a880'),
      pal('#4a78e0', '#ffe2b8', '#ffe0b0', '#c8d0ff', '#d8a070'),
      pal('#5a4ab8', '#ffae7a', '#ffc890', '#b0a0f0', '#c08060'),
      pal('#141c4a', '#3a5aa8', '#e0e8ff', '#7a90ff', '#4a5a90'),
    ],
    night: [0, 0, 0, 0.1, 1],
    bg: 'sea',
    obstacles: [[b(-4.5, 10, 0.75, 0.75, 'crate'), b(5, 14, 0.75, 0.75, 'crate')], [c(0, 10.5, 0.55, 'mast', 9), b(-7.5, 15.5, 0.7, 0.7, 'crate')], [c(0, 10.5, 0.55, 'mast', 9), b(7, 6, 0.7, 0.7, 'barrel')], [c(0, 10.5, 0.55, 'mast', 9)], []],
    gadgets: {
      sway: [0.9, 1.2, 1.5, 1.8, 0], // the ship rolls: a sideways pull that swings left and right
      booms: [null, { len: 4.8, w: 0.6 }, { len: 4.8, w: -0.7 }, { len: 4.8, w: 0.8 }, null],
    },
  },
  {
    id: 'ice',
    rk: 0.96, // rival speed scale, evens out the maps
    name: '冰雪山峰',
    floors: ['雪松坡', '冰湖', '雪原', '冰瀑', '山巅'],
    lanes: [8, 5, 5, 3],
    steps: [9, 10, 10, 11],
    spots: [6, 5, 4, 3],
    layout: 'scatter',
    thick: [40, 3, 2.4, 3, 4],
    rail: '#8ab8e0',
    surf: [
      S(1, '#f4f8ff', '#d2e4f8', '#ffffff', '#e8f2ff', '#a8c4e0'),
      S(0, '#cfeaff', '#b4daf6', '#86b6e0', '#e8f4ff', '#9ab4d0'),
      S(1, '#f6faff', '#d8e8fa', '#ffffff', '#eef6ff', '#a8c4e0'),
      S(0, '#c4e4ff', '#a8d2f6', '#7aa8d8', '#e8f4ff', '#8aa8c8'),
      S(4, '#f4f8ff', '#e2ecf8', '#c8d8ec', '#ffffff', '#b8cce0'),
    ],
    pal: [
      pal('#4aa8f0', '#e8f8ff', '#fffaf0', '#d0ecff', '#d8e0e8'),
      pal('#3a90e8', '#dcf2ff', '#fff6e8', '#c8e6ff', '#c8d8e8'),
      pal('#3a70d0', '#e0eaff', '#fff0e0', '#c0d8ff', '#c0d0e8'),
      pal('#2a4aa8', '#a8e8d8', '#e8f4ff', '#a0c8ff', '#8aa0c8'),
      pal('#0c1440', '#3a8a8a', '#dff0ff', '#80b0ff', '#4a6a90'),
    ],
    night: [0, 0, 0, 0.3, 1],
    bg: 'snow',
    obstacles: [[c(-5, 9, 0.9, 'pine', 3.2), c(6, 13, 0.9, 'pine', 3.2), c(-1, 15, 0.7, 'rock', 1.2)], [c(-6.5, 12, 0.9, 'pine', 3.2), c(4, 7, 0.7, 'rock', 1.2)], [c(5.5, 11, 0.9, 'pine', 3.2), c(-4, 14, 0.9, 'pine', 3.2)], [c(-2, 9, 0.7, 'rock', 1.2), c(7, 13, 0.9, 'pine', 3.2)], []],
    gadgets: {
      ice: [0, 1, 0, 1, 0], // slippery floors: hard to stop
      snow: [0, 1, 1, 1, 0], // snowballs roll down from the far end
    },
  },
  {
    id: 'space',
    rk: 0.965, // rival speed scale, evens out the maps
    name: '太空站',
    floors: ['发射平台', '环形舱', '能源层', '对接口', '星空奖台'],
    lanes: [7, 6, 4, 3],
    steps: [9, 10, 11, 12],
    spots: [6, 5, 4, 3],
    layout: 'grid',
    thick: [30, 2.2, 2.2, 2.2, 3],
    rail: '#ffcc33',
    surf: [
      S(0, '#c8d0dc', '#b4bcc8', '#5a6474', '#ffcc33', '#8a94a4'),
      S(2, '#dfe8f4', '#9ab8e8', '#ffffff', '#ffcc33', '#7a8aa4'),
      S(0, '#4a5470', '#3c4660', '#8ad8ff', '#ffcc33', '#2a3248'),
      S(2, '#c8d0dc', '#ff9a5a', '#ffffff', '#ffcc33', '#8a94a4'),
      S(4, '#e88a5a', '#d8784a', '#c0683a', '#f0a070', '#a85a3a'),
    ],
    pal: [
      pal('#0a1030', '#3a4a90', '#eef2ff', '#8a9aff', '#5a6a9a'),
      pal('#0a0c2a', '#4a3a90', '#eef2ff', '#a090ff', '#5a5a9a'),
      pal('#0a0a24', '#2a5a8a', '#eef6ff', '#80b8ff', '#4a6a9a'),
      pal('#08081e', '#5a2a7a', '#fff0f8', '#c090ff', '#6a4a8a'),
      pal('#050512', '#3a2a5a', '#fff0e8', '#ff9a8a', '#6a3a5a'),
    ],
    night: [1, 1, 1, 1, 1],
    bg: 'space',
    obstacles: [[b(-4, 11, 0.9, 0.6, 'console'), b(5.5, 8, 0.9, 0.6, 'console')], [b(6, 13, 0.9, 0.6, 'console'), c(-5, 9, 0.7, 'tank', 2.2)], [c(4, 10, 0.7, 'tank', 2.2), b(-6, 14, 0.9, 0.6, 'console')], [b(3.4, 12, 1.2, 0.6, 'console')], []],
    gadgets: {
      lowg: 1, // low gravity: bumps throw farther, falls float longer
      portals: [[{ a: { x: -8.5, s: 6 }, b: { x: 8.5, s: 15.5 } }], [{ a: { x: 8.5, s: 3 }, b: { x: -8.5, s: 15.5 } }], [{ a: { x: -8.5, s: 3.2 }, b: { x: 8.5, s: 15.5 } }], [{ a: { x: 8.5, s: 3.2 }, b: { x: -8.5, s: 15.5 } }], []],
    },
  },
];
export const MAP = Object.fromEntries(MAPS.map((m) => [m.id, m]));
export const mapIndex = (id) => Math.max(0, MAPS.findIndex((m) => m.id === id));
// colliders on a floor, with s in absolute course coordinates
export function collidersFor(map, f) {
  return (map.obstacles[f] || []).map((o) => ({ ...o, s: floorS(f) + o.s }));
}
