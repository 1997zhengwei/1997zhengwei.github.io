// The three rooms of 玩具车闯全屋 v0.1. One toy-track circuit per room, threaded over the
// real furniture. Units: the toy car is about 1.2 long, a dining table top sits at y = 10.
// Node y is the deck height (furniture top + 0.3). `gap` on a node = no track from it to the next.
import { loopNodes } from './track.mjs';

export const ROOMS = [
  {
    id: 'kitchen', name: '厨房', laps: 3, need: 0, pay: 1, aiTop: 0.91,
    width: 6.0, track: '#3aa0ff', rail: '#ffd23f',
    floor: '#f4ead8', floorTiles: ['#f6eedf', '#ece0ca'], wall: '#fbf6ec', accent: '#7cc6a6', box: [-62, 62, -46, 46], wallH: 52,
    windows: [{ wall: 'back', x: 27.5, y: 29, w: 24, h: 13 }, { wall: 'left', z: -8, y: 24, w: 26, h: 18 }],
    nodes: [
      { p: [-6, 10.3, 5] }, { p: [6, 10.3, 5] }, { p: [11.7, 10.3, 3.25] }, { p: [13.5, 10.4, -1.2] },
      { p: [13.5, 10.6, -7] }, { p: [12.5, 12.2, -15] }, { p: [11.5, 13.8, -25] }, { p: [13.26, 13.8, -30.84] },
      { p: [17.5, 13.8, -32.6] }, { p: [23.5, 13.8, -32.6], gap: true }, { p: [31.5, 13.8, -32.6] }, { p: [37.5, 13.8, -32] },
      { p: [42.5, 13.8, -25] }, { p: [43, 11, -18.5] }, { p: [42, 5, -9] }, { p: [39, 0.3, -2] },
      { p: [32, 0.3, 1] }, { p: [18, 0.3, 1] }, { p: [-18, 0.3, 1] }, { p: [-30, 0.3, 1.5] },
      { p: [-37.2, 0.3, 3.9] }, { p: [-39.5, 0.6, 9.5] }, { p: [-37.2, 2.4, 15.2] }, { p: [-31, 5.6, 17.6] },
      { p: [-25.5, 7.8, 17.5] }, { p: [-21, 9.6, 15.2] }, { p: [-17.5, 10.3, 12] }, { p: [-13, 10.3, 7.5] }
    ],
    pads: [{ at: [4, 0.4] }, { at: [8, 0.45] }, { at: [17, 0.3] }],
    obstacles: [
      { at: [0, 0.55], d: 1.77, kind: 'mug', r: 0.7, h: 1.6 },
      { at: [10, 0.85], d: -1.64, kind: 'mug', r: 0.7, h: 1.6 },
      { at: [17, 0.62], d: 1.77, kind: 'block', r: 0.6, h: 1.2 },
      { at: [17, 0.82], d: -1.77, kind: 'block', r: 0.6, h: 1.2 },
      { at: [18, 0.5], d: 0.27, kind: 'apple', r: 0.6, h: 1.2 },
      { at: [27, 0.35], d: -1.64, kind: 'mug', r: 0.7, h: 1.6 }
    ],
    coins: [{ at: [0, 0.05], d: -1.36, n: 5 }, { at: [10, 0.2], d: 1.09, n: 4 }, { at: [17, 0.05], d: 0.0, n: 6 }, { at: [25, 0.2], d: 0.0, n: 4 }],
    hazards: [{ kind: 'cat', at: [11, 0.6], every: 4.2 }],
    props: [
      { type: 'wainscot', box: [-62, 62, -46, 46], h: 13, color: '#cdeee0' },
      { type: 'table', x: 0, z: 0, w: 34, d: 22, h: 10, color: '#d9945c' },
      { type: 'tableset', x: 0, z: 0 }, { type: 'bowl', x: -9, z: -4.5 }, { type: 'cereal', x: 2, z: 5, color: '#ff6b4a' },
      { type: 'pendant', x: 0, z: -2, y: 25, top: 52 },
      { type: 'counter', x: -5, z: -35, w: 100, d: 18, h: 13.5, color: '#f6f1e6', base: '#7cc6a6', sink: [27.5, -33, 7, 9] },
      { type: 'backsplash', x: -5, z: -45.9, y: 13.5, w: 100, h: 9 },
      { type: 'cabinets', x: -24, z: -43, w: 62, y: 33 }, { type: 'pans', x: -30, z: -46, y: 31.5, w: 22 },
      { type: 'microwave', x: -8, z: -40 }, { type: 'toaster', x: -18, z: -38 }, { type: 'board', x: -29, z: -38 }, { type: 'kettle', x: -39, z: -39 },
      { type: 'mixer', x: -49, z: -39 }, { type: 'crock', x: 5, z: -41 }, { type: 'jar', x: 12, z: -42 }, { type: 'dishrack', x: 21, z: -41 },
      { type: 'fridge', x: 53, z: -37, w: 11, d: 14, h: 32, color: '#e4eef5' },
      { type: 'stove', x: 58, z: 4, w: 8, d: 24 },
      { type: 'stool', x: -25.5, z: 17.5, h: 6.1 }, { type: 'stool', x: 9, z: 20, h: 7.5 },
      { type: 'door', x: 32, z: 45.6, rot: Math.PI }, { type: 'clock', x: -6, z: 45.9, y: 33, rot: Math.PI },
      { type: 'wallshelf', x: 10, z: 45.9, y: 24, w: 16, rot: Math.PI }, { type: 'hutch', x: -42, z: 41, w: 18, rot: Math.PI },
      { type: 'curtains', x: -62, z: -8, y: 24, w: 26, h: 18 }, { type: 'bin', x: -55, z: 32 }, { type: 'petbowl', x: -48, z: 27 },
      { type: 'plant', x: -55, z: -38, h: 12, y: 13.5 }, { type: 'plant', x: 48, z: 38, h: 16 },
      { type: 'cat', x: 40, z: -41.5, yBase: 13.5 }
    ]
  },
  {
    id: 'living', name: '客厅', laps: 2, need: 4, pay: 1.3, aiTop: 1.0,
    width: 6.0, track: '#2fc4a3', rail: '#ff6fa8',
    floor: '#cfe0d4', wall: '#fbf3e7', accent: '#f2b84b', box: [-72, 72, -56, 50], wallH: 56,
    windows: [{ wall: 'back', x: 0, y: 34, w: 40, h: 16 }, { wall: 'right', z: 30, y: 26, w: 22, h: 20 }],
    nodes: [
      { p: [-6, 8.3, 2] }, { p: [6, 8.3, 2] }, { p: [10.5, 8.3, 2], gap: true }, { p: [19, 5.8, 2] },
      { p: [25, 2.2, 3.5] }, { p: [30.5, 0.3, 9] }, { p: [33, 0.3, 15] }, { p: [33, 0.3, 19.5] },
      ...loopNodes([33, 0.3, 22], [0, 0, 1], 6.5, 7), { p: [26, 0.3, 25] },
      { p: [26, 0.3, 31] }, { p: [33, 0.3, 38] }, { p: [44, 0.3, 39] }, { p: [52, 0.3, 33] },
      { p: [53, 0.3, 22] }, { p: [50, 0.3, 10] }, { p: [44, 0.3, 0] }, { p: [40, 0.3, -12] },
      { p: [36, 3, -23] }, { p: [32, 12.6, -33] }, { p: [24, 10.8, -39] },
      { p: [8, 11.3, -39] }, { p: [-8, 10.8, -39] }, { p: [-22, 11.3, -39] }, { p: [-31, 13.7, -36] },
      { p: [-38.5, 9.6, -29.5] }, { p: [-42, 2.2, -19] }, { p: [-42, 0.3, -8] }, { p: [-36, 0.3, 1] },
      { p: [-27, 2.6, 2] }, { p: [-17, 7.4, 2] }
    ],
    pads: [{ at: [0, 0.55] }, { at: [6, 0.3] }, { at: [25, 0.5] }],
    obstacles: [
      { at: [19, 0.5], d: 1.64, kind: 'ball', r: 0.8, h: 1.6 },
      { at: [22, 0.5], d: -1.5, kind: 'toycar', r: 0.7, h: 1.1 },
      { at: [28, 0.5], d: 1.77, kind: 'popcorn', r: 0.7, h: 1.4 },
      { at: [30, 0.5], d: -1.77, kind: 'remote', r: 0.6, h: 0.8 },
      { at: [36, 0.4], d: 1.64, kind: 'book', r: 0.7, h: 1.0 }
    ],
    coins: [{ at: [0, 0.1], d: 0.0, n: 5 }, { at: [19, 0.2], d: -1.64, n: 5 }, { at: [28, 0.1], d: 0.0, n: 6 }, { at: [35, 0.1], d: 0.0, n: 5 }],
    hazards: [{ kind: 'vacuum', at: [20, 0.5], every: 5 }],
    props: [
      { type: 'sofa', x: 0, z: -42, w: 66, d: 18, h: 10.5, color: '#5d8fd6' },
      { type: 'coffee', x: 0, z: 2, w: 24, d: 16, h: 8, color: '#a8724a' },
      { type: 'tvstand', x: 65, z: 0, w: 10, d: 38, h: 12, color: '#7b5a44' },
      { type: 'rug', x: 4, z: 6, w: 70, d: 46, color: '#f4c6c0' },
      { type: 'books', x: -27, z: 2, h: 1.3 }, { type: 'books', x: -17, z: 2, h: 5.6 },
      { type: 'shelf', x: -64, z: -20, w: 8, d: 30, h: 40, color: '#c98a55' },
      { type: 'plant', x: -62, z: 36, h: 18 }, { type: 'lamp', x: 64, z: -44, h: 34 },
      { type: 'pillow', x: -56, z: 34, y: 1.6, color: '#ffd166' },
      { type: 'wainscot', box: [-72, 72, -56, 50], h: 12, color: '#f7dcc4' },
      { type: 'curtains', x: 0, z: -56, y: 34, w: 40, h: 16, rot: -Math.PI / 2 }, { type: 'curtains', x: 72, z: 30, y: 26, w: 22, h: 20, rot: Math.PI },
      { type: 'pendant', x: 0, z: 4, y: 40, top: 56 }, { type: 'clock', x: -20, z: 49.9, y: 34, rot: Math.PI },
      { type: 'wallshelf', x: 20, z: 49.9, y: 28, w: 18, rot: Math.PI }, { type: 'plant', x: 62, z: -48, h: 16 }, { type: 'door', x: -40, z: 49.6, rot: Math.PI }, { type: 'mugset', x: -6, z: 7 }, { type: 'frame', x: 0, z: -55 }
    ]
  },
  {
    id: 'bedroom', name: '卧室', laps: 3, need: 10, pay: 1.6, aiTop: 1.03,
    width: 6.0, track: '#9b6bff', rail: '#3fd6a2',
    floor: '#e3d6ee', wall: '#eef1fb', accent: '#ff9ec7', box: [-60, 52, -56, 40], wallH: 50,
    windows: [{ wall: 'back', x: 30, y: 28, w: 22, h: 18 }, { wall: 'left', z: 10, y: 26, w: 20, h: 18 }],
    night: true,
    nodes: [
      { p: [16, 0.3, 20] }, { p: [0, 0.3, 20] }, { p: [-14, 0.3, 22] }, { p: [-26, 0.3, 18] },
      { p: [-30.5, 6, 9.5] }, { p: [-26.5, 12.4, 1.5] }, { p: [-24, 12.6, -4] }, { p: [-22, 12.3, -14] },
      { p: [-18, 12.3, -26] }, { p: [-11, 12.3, -33] }, { p: [-3, 12.3, -36], gap: true }, { p: [3.5, 13.3, -39.5] },
      { p: [12, 13.3, -42] }, { p: [18.5, 12.2, -40] }, { p: [24, 5, -34] }, { p: [30, 0.3, -26] },
      { p: [33, 0.3, -12] }, { p: [32, 0.3, 2] }, { p: [31, 0.3, 13] }, { p: [26, 0.3, 19.5] }
    ],
    pads: [{ at: [7, 0.45], kind: 'bounce' }, { at: [9, 0.35] }, { at: [1, 0.5] }, { at: [2, 0.6] }],
    obstacles: [
      { at: [1, 0.25], d: -1.77, kind: 'slipper', r: 0.8, h: 0.9 },
      { at: [7, 0.4], d: 1.77, kind: 'book', r: 0.7, h: 1.0 },
      { at: [16, 0.3], d: 1.64, kind: 'block', r: 0.6, h: 1.2 },
      { at: [16, 0.7], d: -1.64, kind: 'block', r: 0.6, h: 1.2 },
      { at: [17, 0.5], d: 0.41, kind: 'duck', r: 0.6, h: 1.2 }
    ],
    coins: [{ at: [0, 0.2], d: 0.0, n: 5 }, { at: [7, 0.1], d: -1.64, n: 5 }, { at: [12, 0.3], d: 0.0, n: 4 }, { at: [16, 0.05], d: 0.0, n: 6 }],
    hazards: [{ kind: 'lights', every: 11, length: 3.4 }],
    props: [
      { type: 'bed', x: -20, z: -25, w: 40, d: 50, h: 12, color: '#7fb3ff', sheet: '#ffffff' },
      { type: 'nightstand', x: 9, z: -43, w: 10, d: 10, h: 13, color: '#c98a55' },
      { type: 'nightlamp', x: 11.5, z: -47.6, y: 13 }, { type: 'toybox', x: -42, z: 20, color: '#ff6b6b' },
      { type: 'castle', x: 42, z: -2 }, { type: 'rug', x: 6, z: 16, w: 50, d: 26, color: '#ffe08a' },
      { type: 'wardrobe', x: -52, z: -46, w: 14, d: 12, h: 40, color: '#e8c39e' }, { type: 'plant', x: 46, z: 34, h: 14 },
      { type: 'pillow', x: -28, z: -44, color: '#ffffff' }, { type: 'pillow', x: -12, z: -44, color: '#ffe3f0' },
      { type: 'slippers', x: 6, z: 30 }, { type: 'stars', x: 0, z: -55 },
      { type: 'wainscot', box: [-60, 52, -56, 40], h: 12, color: '#d9d1f2' },
      { type: 'curtains', x: 30, z: -56, y: 28, w: 22, h: 18, rot: -Math.PI / 2 }, { type: 'curtains', x: -60, z: 10, y: 26, w: 20, h: 18 },
      { type: 'pendant', x: 2, z: 0, y: 36, top: 50 }, { type: 'clock', x: 20, z: 39.9, y: 32, rot: Math.PI },
      { type: 'wallshelf', x: -20, z: 39.9, y: 26, w: 18, rot: Math.PI }, { type: 'door', x: 36, z: 39.6, rot: Math.PI }
    ]
  },
  {
    id: 'bathroom', name: '浴室', laps: 3, need: 18, pay: 1.9, aiTop: 1.05,
    width: 6.0, track: '#ff8fc8', rail: '#5cc8ff',
    floor: '#e6f3f7', floorTiles: ['#f4fbfe', '#cfe9f3'], wall: '#fdeef5', accent: '#5cc8ff', box: [-55, 55, -45, 45], wallH: 48,
    windows: [{ wall: 'back', x: 14, y: 30, w: 16, h: 12, frosted: true }],
    nodes: [
      { p: [-36, 13.3, -33.5] }, { p: [-26, 13.3, -33.5] }, { p: [-17.5, 13.3, -32.8], gap: true }, { p: [-11, 7.9, -27.2] },
      { p: [-3.5, 7.7, -22.5] }, { p: [6, 0.3, -16] }, { p: [17, 0.3, -14] }, { p: [25.5, 5.2, -10.5] },
      { p: [31, 10.7, -7] }, { p: [36, 6.4, -3] }, { p: [41, 6.0, 4] }, { p: [41, 6.0, 18] },
      { p: [38, 6.4, 26] }, { p: [31, 10.7, 29] }, { p: [26, 5.4, 30] }, { p: [18, 0.3, 30] },
      { p: [5, 0.3, 30] }, { p: [-10, 0.3, 30] }, { p: [-24, 1.3, 30] }, { p: [-37, 1.3, 29] },
      { p: [-45, 1.3, 23] }, { p: [-46, 0.6, 12] }, { p: [-44, 0.3, 0] }, { p: [-41, 3.5, -10] },
      { p: [-43, 9, -19] }, { p: [-45, 12.8, -25.5] }, { p: [-43.5, 13.3, -31] }, { p: [-40, 13.3, -33.3] }
    ],
    pads: [{ at: [1, 0.45] }, { at: [6, 0.35] }, { at: [17, 0.2] }],
    zones: [{ at: [9, 0.35], len: 30, kind: 'water' }, { at: [16, 0.25], len: 7, d: -1.5, w: 2.8, kind: 'soap' }, { at: [22, 0.3], len: 6, d: 1.6, w: 2.6, kind: 'soap' }, { at: [5, 0.2], len: 5, d: 1.7, w: 2.4, kind: 'soap' }],
    obstacles: [
      { at: [10, 0.6], d: 1.7, kind: 'duck', r: 0.6, h: 1.2 },
      { at: [11, 0.55], d: -1.7, kind: 'duck', r: 0.6, h: 1.2 },
      { at: [6, 0.65], d: -1.7, kind: 'bottle', r: 0.6, h: 1.8 },
      { at: [21, 0.5], d: -1.6, kind: 'soapbar', r: 0.7, h: 0.8 },
      { at: [0, 0.6], d: 1.7, kind: 'bottle', r: 0.6, h: 1.8 }
    ],
    coins: [{ at: [0, 0.1], d: -0.6, n: 4 }, { at: [11, 0.05], d: 0, n: 6 }, { at: [16, 0.6], d: 1.4, n: 4 }, { at: [24, 0.1], d: 0, n: 4 }],
    hazards: [{ kind: 'shower', at: [19, 0.4], every: 6.5, len: 2.4, push: -1 }],
    props: [
      { type: 'tiles', box: [-55, 55, -45, 45], h: 16 },
      { type: 'vanity', x: -34, z: -36.5, w: 36, d: 17, h: 13, basin: [-41, -41.5] },
      { type: 'tub', x: 41, z: 10, w: 22, d: 52, h: 9 },
      { type: 'toilet', x: 42, z: -36 },
      { type: 'shower', x: -41, z: 30, w: 24, d: 26 },
      { type: 'towelrack', x: -55, z: -8, y: 22 },
      { type: 'rug', x: 4, z: 8, w: 18, d: 11, color: '#ffc2dc' },
      { type: 'basket', x: 8, z: 41 },
      { type: 'stepstool', x: -11, z: -27, h: 7.5 },
      { type: 'wallshelf', x: -4, z: -44.9, y: 26, w: 14 },
      { type: 'plant', x: 20, z: -40, h: 12 },
      { type: 'tubducks', x: 41, z: 10 },
      { type: 'clock', x: -20, z: 44.9, y: 32, rot: Math.PI }, { type: 'door', x: 28, z: 44.6, rot: Math.PI }
    ]
  },
  {
    id: 'garage', name: '车库', laps: 3, need: 27, pay: 2.2, aiTop: 1.08,
    width: 6.0, track: '#ffb21e', rail: '#3d3d48',
    floor: '#cfcac0', wall: '#efeae0', accent: '#ff6b4a', box: [-70, 70, -55, 55], wallH: 50,
    windows: [{ wall: 'left', z: -30, y: 30, w: 20, h: 12 }, { wall: 'right', z: 10, y: 30, w: 20, h: 12 }],
    nodes: [
      { p: [34, 0.3, 44] }, { p: [20, 0.3, 44] }, { p: [2, 0.3, 44] }, { p: [-16, 0.3, 44] },
      { p: [-32, 0.3, 43] }, { p: [-45, 0.3, 39] }, { p: [-53, 0.8, 30] }, { p: [-56, 3.6, 19] },
      { p: [-55, 7.6, 10] }, { p: [-52, 9.5, 4] }, { p: [-44, 9.5, 0.3] }, { p: [-36, 9.5, 0] },
      { p: [-29.5, 9.5, 0], gap: true }, { p: [-21.5, 9.3, 0] }, { p: [-15.5, 9.6, 0] }, { p: [-9, 14.1, 0] },
      { p: [3, 14.1, 0] }, { p: [8, 12.1, 0] }, { p: [12.5, 9.3, 0] }, { p: [21, 9.3, 0], gap: true },
      { p: [29, 8.3, 0] }, { p: [39.5, 8.3, 0] }, { p: [45, 4.2, 2] }, { p: [50.5, 0.3, 8] },
      { p: [54, 0.3, 16] }, { p: [54, 0.3, 30] }, { p: [50, 0.3, 39] }, { p: [43, 0.3, 44] }
    ],
    pads: [{ at: [0, 0.5] }, { at: [11, 0.35] }, { at: [18, 0.6] }],
    zones: [{ at: [24, 0.3], len: 9, d: 0.3, w: 3.4, kind: 'oil' }, { at: [4, 0.4], len: 7, d: 1.6, w: 2.8, kind: 'oil' }, { at: [1, 0.6], len: 6, d: -1.7, w: 2.6, kind: 'oil' }],
    obstacles: [
      { at: [1, 0.25], d: 1.7, kind: 'can', r: 0.7, h: 1.6 },
      { at: [3, 0.5], d: -1.7, kind: 'cone', r: 0.7, h: 2 },
      { at: [25, 0.75], d: -1.7, kind: 'cone', r: 0.7, h: 2 },
      { at: [6, 0.4], d: 1.6, kind: 'can', r: 0.7, h: 1.6 }
    ],
    coins: [{ at: [0, 0.15], d: 0, n: 5 }, { at: [16, 0.1], d: 0, n: 5 }, { at: [24, 0.6], d: -1.6, n: 4 }, { at: [8, 0.3], d: 0, n: 4 }],
    hazards: [{ kind: 'gate', at: [2, 0.5], every: 3.4 }],
    props: [
      { type: 'wainscot', box: [-70, 70, -55, 55], h: 10, color: '#bdb7ab' },
      { type: 'sportscar', x: 0, z: 0 },
      { type: 'toolcab', x: -38, z: 0, w: 20, d: 14, h: 9.2, color: '#e9503f' },
      { type: 'toolcab', x: 33, z: 0, w: 12, d: 10, h: 8, color: '#3a7bff' },
      { type: 'workbench', x: -20, z: -49, w: 40, d: 10, h: 13 },
      { type: 'metalshelf', x: 32, z: -50, w: 26, d: 8, h: 30 },
      { type: 'tires', x: 60, z: -42 }, { type: 'tires', x: -61, z: -42 },
      { type: 'drum', x: 63, z: -22 }, { type: 'drum', x: 63, z: -14, color: '#3a7bff' },
      { type: 'bike', x: -64, z: -12 },
      { type: 'garagedoor', x: 0, z: 54.6, w: 70, h: 36, rot: Math.PI },
      { type: 'tubes', y: 49 },
      { type: 'cones', x: 63, z: 50 }, { type: 'paintcans', x: -63, z: 50 },
      { type: 'ladder', x: 68, z: 28 },
      { type: 'stain', x: 10, z: 22, s: 6 }, { type: 'stain', x: -30, z: -20, s: 4 }
    ]
  },
];
export const roomById = id => ROOMS.find(r => r.id === id);
