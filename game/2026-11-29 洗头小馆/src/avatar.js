// avatar.js —— 形象数据 + Q 版正脸头像（SVG）。闭着眼睛笑，像在享受洗头。
import { COLORS } from './hair.js';

export const SKINS = [
  { rgb: [0.97, 0.82, 0.72], hex: '#f8d5c0' },
  { rgb: [0.93, 0.74, 0.64], hex: '#efbea4' },
  { rgb: [0.8, 0.6, 0.46], hex: '#cc9b78' },
  { rgb: [0.58, 0.41, 0.3], hex: '#93684c' },
];
export const AGES = { teen: '少年', young: '青年', mid: '中年', elder: '长辈' };
export const GLASSES = { none: '不戴', round: '圆框', square: '方框', gold: '金丝', sun: '墨镜' };
export const DEFAULT_PROFILE = { gender: 'f', age: 'young', skin: 1, glasses: 'none', style: 'long', color: 'brown' };

export function grayOf(p) { return p.age === 'elder' ? 0.72 : p.age === 'mid' ? 0.14 : 0; }
export function recedeOf(p) { return p.gender === 'm' ? (p.age === 'elder' ? 0.9 : p.age === 'mid' ? 0.3 : 0) : 0; }

const hex = n => '#' + n.toString(16).padStart(6, '0');
function mix(a, b, t) {
  const pa = [a >> 16, (a >> 8) & 255, a & 255], pb = [b >> 16, (b >> 8) & 255, b & 255];
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function hairHex(p) {
  const C = COLORS[p.color] || COLORS.brown;
  let base = parseInt(mix(C.base, C.tip, 0.55).slice(1), 16);
  const g = grayOf(p);
  if (g) base = parseInt(mix(base, 0xcfcfcf, g * 0.8).slice(1), 16);
  return hex(base);
}

export function avatarSVG(p) {
  const skin = SKINS[p.skin] || SKINS[1];
  const hair = hairHex(p), dark = mix(parseInt(hair.slice(1), 16), 0x000000, 0.25);
  const shirt = p.gender === 'f' ? '#f3b9c6' : '#a8c9e8';
  const s = p.style;
  let back = '', front = '', extra = '';
  if (s === 'long') back = `<path d="M31 52 Q29 18 60 17 Q91 18 89 52 L93 106 Q60 114 27 106 Z" fill="${hair}"/>`;
  if (s === 'waves') back = `<path d="M31 50 Q28 17 60 16 Q92 17 89 50 Q97 60 90 70 Q98 82 90 92 Q97 102 88 108 Q60 116 32 108 Q23 102 30 92 Q22 82 30 70 Q23 60 31 50 Z" fill="${hair}"/>`;
  if (s === 'bob') back = `<path d="M30 52 Q30 17 60 17 Q90 17 90 52 L91 80 Q60 88 29 80 Z" fill="${hair}"/>`;
  if (s === 'curly') back = [[34, 34], [46, 24], [60, 20], [74, 24], [86, 34], [30, 48], [90, 48], [31, 62], [89, 62]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="${hair}"/>`).join('');
  if (s === 'long' || s === 'waves') front = `<path d="M35 52 Q38 25 62 23 Q86 25 86 52 Q76 37 58 38 Q45 40 35 52 Z" fill="${hair}"/><path d="M58 38 Q66 30 80 34" stroke="${dark}" stroke-width="1.2" fill="none" opacity=".5"/>`;
  if (s === 'bob') front = `<path d="M34 52 Q35 21 60 21 Q85 21 86 52 L81 46 L74 51 L66 45 L58 51 L50 45 L42 51 Z" fill="${hair}"/>`;
  if (s === 'short') front = `<path d="M35 49 Q36 22 60 20 Q85 22 86 48 Q80 33 66 35 Q52 30 43 40 Z" fill="${hair}"/><path d="M60 20 Q70 16 76 22" stroke="${hair}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  if (s === 'buzz') front = `<path d="M36 47 Q38 25 60 24 Q82 25 84 47 Q60 37 36 47 Z" fill="${hair}" opacity=".85"/>`;
  if (s === 'curly') front = [[42, 36], [52, 30], [64, 29], [76, 35], [47, 42], [70, 41]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${hair}"/>`).join('');
  if (s === 'afro') back = [[30, 30], [44, 16], [60, 12], [76, 16], [90, 30], [22, 46], [98, 46], [22, 64], [98, 64], [38, 22], [82, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="${hair}"/>`).join('');
  if (s === 'afro') front = [[40, 34], [52, 28], [66, 27], [79, 33], [46, 40], [73, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${hair}"/>`).join('');
  if (s === 'mohawk') front = `<path d="M54 40 L52 8 L57 16 L60 4 L63 16 L68 8 L66 40 Z" fill="${hair}"/>`;
  if (s === 'm') front = `<path d="M37 47 Q38 24 60 22 Q82 24 83 47 Q80 40 74 40 L71 34 Q66 40 60 44 Q54 40 49 34 L46 40 Q40 40 37 47 Z" fill="${hair}"/>`;
  if (s === 'combover') front = `<path d="M35 60 Q33 44 40 40 Q38 52 41 62 Z M85 58 Q87 44 80 40 Q82 52 79 62 Z" fill="${hair}"/><path d="M37 44 Q50 26 84 36 M38 41 Q52 24 83 33 M40 38 Q55 22 80 30" stroke="${hair}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  if (s === 'three') front = `<path d="M52 31 Q50 16 44 12 Q40 10 41 15 M60 30 Q61 12 66 8 Q71 6 70 11 M67 31 Q72 18 78 17 Q82 17 80 21" stroke="${hair}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  if (s === 'ring') front = `<path d="M35 58 Q33 44 40 40 Q38 52 41 62 Z M85 58 Q87 44 80 40 Q82 52 79 62 Z" fill="${hair}"/>`;
  if (s === 'ring' || s === 'bald' || s === 'three' || s === 'combover') extra += `<ellipse cx="52" cy="34" rx="8" ry="4" fill="#fff" opacity=".45" transform="rotate(-20 52 34)"/>`;
  const female = p.gender === 'f';
  const brows = female ? `<path d="M45 52 Q50 49 55 51 M65 51 Q70 49 75 52" stroke="${dark}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M44 52 Q50 48 56 51 M64 51 Q70 48 76 52" stroke="${dark}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  const eyes = `<path d="M46 60 Q50.5 64 55 60 M65 60 Q69.5 64 74 60" stroke="#4a3426" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    (female ? `<path d="M46 60 L44 58.5 M55 60 L57 58.5 M65 60 L63 58.5 M74 60 L76 58.5" stroke="#4a3426" stroke-width="1.2" stroke-linecap="round"/>` : '');
  let age = '';
  if (p.age === 'elder') age = `<path d="M47 41 Q60 38 73 41 M49 45 Q60 43 71 45" stroke="#000" stroke-opacity=".14" stroke-width="1.2" fill="none"/><path d="M42 61 l-3 1 M42 64 l-3 2 M78 61 l3 1 M78 64 l3 2" stroke="#000" stroke-opacity=".18" stroke-width="1"/>`;
  if (p.age === 'mid') age = `<path d="M49 43 Q60 41 71 43" stroke="#000" stroke-opacity=".1" stroke-width="1.1" fill="none"/>`;
  let gl = '';
  if (p.glasses !== 'none') {
    const c = p.glasses === 'gold' ? '#c9982f' : '#2a2422', fill = p.glasses === 'sun' ? '#2a2630' : 'rgba(255,255,255,.15)';
    gl = p.glasses === 'square'
      ? `<rect x="42" y="54" width="16" height="12" rx="3" fill="${fill}" stroke="${c}" stroke-width="2"/><rect x="62" y="54" width="16" height="12" rx="3" fill="${fill}" stroke="${c}" stroke-width="2"/><path d="M58 59 h4" stroke="${c}" stroke-width="2"/>`
      : `<circle cx="50.5" cy="60" r="8" fill="${fill}" stroke="${c}" stroke-width="${p.glasses === 'gold' ? 1.4 : 2}"/><circle cx="69.5" cy="60" r="8" fill="${fill}" stroke="${c}" stroke-width="${p.glasses === 'gold' ? 1.4 : 2}"/><path d="M58.5 59 Q60 57.5 61.5 59" stroke="${c}" stroke-width="1.6" fill="none"/>`;
  }
  const face = p.age === 'teen' ? 'rx="22" ry="25"' : 'rx="23" ry="27"';
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="58" fill="#f7e8da"/>
    <clipPath id="av-clip"><circle cx="60" cy="60" r="58"/></clipPath>
    <g clip-path="url(#av-clip)">
      ${back}
      <path d="M22 122 Q24 96 60 94 Q96 96 98 122 Z" fill="${shirt}"/>
      <rect x="52" y="78" width="16" height="18" rx="6" fill="${skin.hex}"/>
      <circle cx="37" cy="61" r="5" fill="${skin.hex}"/><circle cx="83" cy="61" r="5" fill="${skin.hex}"/>
      <ellipse cx="60" cy="58" ${face} fill="${skin.hex}"/>
      ${age}${extra}${front}${brows}${eyes}
      <circle cx="45" cy="68" r="4" fill="#ff9c8a" opacity=".35"/><circle cx="75" cy="68" r="4" fill="#ff9c8a" opacity=".35"/>
      <path d="M55 72 Q60 76.5 65 72" stroke="#a5523e" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${gl}
    </g>
  </svg>`;
}
