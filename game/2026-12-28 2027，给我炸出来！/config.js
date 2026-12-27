// 2027 跨年水晶雪球 V4 · 视觉令牌、年份礼花球与城市配置
// 配色基调：暮蓝夜空 × 炉火琥珀金 × 奶油暖白（零冷青霓虹、零死黑）
(function (global) {
  'use strict';

  const SAVE_KEY = 'ny2027_v43_save'; // V4.3 独立存档键（静音键沿用 audio.js 的 ny2027_v4_muted）

  // 年份球（2017 → 2027）：高通透宝石色，温暖层次分明
  const BALL_LEVELS = [
    { year: 2017, color: '#58b8ff', core: '#b8e4ff', rim: '#8bd3ff', radius: 0.255, score: 10 },
    { year: 2018, color: '#ff8cb8', core: '#ffd4e6', rim: '#ffb3d0', radius: 0.295, score: 20 },
    { year: 2019, color: '#47d9b0', core: '#b7f5e2', rim: '#7fe8c9', radius: 0.340, score: 35 },
    { year: 2020, color: '#ffae4a', core: '#ffe2b3', rim: '#ffc87a', radius: 0.388, score: 55 },
    { year: 2021, color: '#b48bff', core: '#e3d1ff', rim: '#ceb0ff', radius: 0.435, score: 85,  shell: 0 },
    { year: 2022, color: '#ff6d78', core: '#ffc7cb', rim: '#ff969e', radius: 0.482, score: 120, shell: 1 },
    { year: 2023, color: '#6ec6ff', core: '#d4efff', rim: '#9fd8ff', radius: 0.528, score: 170, shell: 2 },
    { year: 2024, color: '#ff7eb0', core: '#ffd4e5', rim: '#ffabcb', radius: 0.576, score: 240, shell: 3 },
    { year: 2025, color: '#ffcc4f', core: '#fff1bf', rim: '#ffdd84', radius: 0.625, score: 340, shell: 4 },
    { year: 2026, color: '#ff9248', core: '#ffd8b8', rim: '#ffb480', radius: 0.672, score: 480, shell: 5 },
    { year: 2027, color: '#fff3c4', core: '#ffffff', rim: '#ffd978', radius: 0.720, score: 2027 }
  ];

  const LEVEL_BY_YEAR = {};
  BALL_LEVELS.forEach(function (l) { LEVEL_BY_YEAR[l.year] = l; });

  // 6 种专属 3D 立体烟花定义（对应 2021–2026）
  const SHELLS = [
    { year: 2021, name: '樱花雨',   short: '清周围',   color: '#ff9cc8', accent: '#fff0f6', desc: '炸开周围低阶球' },
    { year: 2022, name: '心心相吸', short: '合一对',   color: '#ff5d7a', accent: '#ffd699', desc: '吸合最近一对同年球' },
    { year: 2023, name: '蝶舞',     short: '升2颗',    color: '#9dbdff', accent: '#ffbde0', desc: '蝶翼点化升级 2 颗球' },
    { year: 2024, name: '火凤凰',   short: '清竖列',   color: '#ff8a3d', accent: '#ffe18a', desc: '直冲云霄清空竖列' },
    { year: 2025, name: '金龙巡游', short: '波浪扫',   color: '#ffd052', accent: '#fff5d1', desc: '金龙蜿蜒波浪清扫' },
    { year: 2026, name: '银河瀑布', short: '净低阶',   color: '#c9a6ff', accent: '#ffeec9', desc: '星瀑倾泻净化低阶' }
  ];

  // 4 座可切换 3D 城市（首站悉尼做到发朋友圈级精致）
  const CITIES = [
    {
      id: 'sydney',
      index: 0,
      name: '悉尼',
      subtitle: '海港歌剧院与大桥',
      wish: '愿海风捎去星光，每一个心愿都有温暖回响',
      skyTop: '#0b1838',
      skyMid: '#183264',
      skyHorizon: '#3c4575',
      horizonGlow: '#c98055',
      waterDeep: '#0f2042',
      waterGlow: '#4f3a52',
      accent: '#ffd37d',
      accent2: '#f7b292',
      snowTint: '#9fb2d4',
      scoreMult: 1,
      shakeBonusCombo: 4,
      landmarkTitle: '悉尼港 · 2027'
    },
    {
      id: 'shanghai',
      index: 1,
      name: '上海',
      subtitle: '东方明珠与外滩',
      wish: '愿浦江灯火长明，新岁前路灿烂、心中有光',
      skyTop: '#101638',
      skyMid: '#24295c',
      skyHorizon: '#5f3b64',
      horizonGlow: '#d98452',
      waterDeep: '#121b3b',
      waterGlow: '#61384d',
      accent: '#ffbf69',
      accent2: '#ff8da1',
      snowTint: '#aaaec9',
      scoreMult: 1.5, // 上海烟花得分加倍特色
      shakeBonusCombo: 4,
      landmarkTitle: '外滩 · 2027'
    },
    {
      id: 'paris',
      index: 2,
      name: '巴黎',
      subtitle: '塞纳河与铁塔',
      wish: '愿琥珀灯影温柔，爱与浪漫常伴你的每一天',
      skyTop: '#11183c',
      skyMid: '#29295e',
      skyHorizon: '#63436b',
      horizonGlow: '#de9a6d',
      waterDeep: '#141c40',
      waterGlow: '#664055',
      accent: '#f7c88a',
      accent2: '#ffa8ba',
      snowTint: '#b0b3cf',
      scoreMult: 1,
      shakeBonusCombo: 4,
      centerPull: true, // 巴黎微微向中间聚拢的温柔坡度
      landmarkTitle: '巴黎 · 2027'
    },
    {
      id: 'tokyo',
      index: 3,
      name: '东京',
      subtitle: '暖橙铁塔与樱夜',
      wish: '愿冬夜樱雪轻舞，来年繁花似锦、所遇皆春',
      skyTop: '#12173a',
      skyMid: '#2d285c',
      skyHorizon: '#6d446e',
      horizonGlow: '#e08e72',
      waterDeep: '#141a3d',
      waterGlow: '#653b54',
      accent: '#ffb5c8',
      accent2: '#ffd485',
      snowTint: '#b8b2cf',
      scoreMult: 1,
      shakeBonusCombo: 3, // 东京三连补摇雪球
      sakuraPetals: true,
      landmarkTitle: '东京塔 · 2027'
    }
  ];

  // 水晶雪球内部物理坐标系（单位：Three.js 世界单位，雪球中心在 (0, GLOBE_CY, 0)）
  const GLOBE = {
    cx: 0,
    cy: 2.16,       // 水晶球中心 Y（抬高使底部浑圆雪垫稳稳承托最低排球，零遮挡！）
    cz: 0,
    radius: 2.28,   // 外玻璃球半径
    innerR: 2.06,   // 可容纳球的物理内壁半径
    topOpenY: 3.52, // 敞口/危险线 Y（球体心在 topOpenY 以下算入罐）
    dropY: 4.02,    // 待落球悬浮高度
    baseBottomY: -0.92,
    fuseFull: 12,   // 金丝引线满充次数
    maxShake: 3,    // 摇雪球初始次数
    dangerLimit: 3.2 // 超线容忍秒数
  };

  global.NY_CONFIG = {
    SAVE_KEY: SAVE_KEY,
    BALL_LEVELS: BALL_LEVELS,
    LEVEL_BY_YEAR: LEVEL_BY_YEAR,
    SHELLS: SHELLS,
    CITIES: CITIES,
    GLOBE: GLOBE
  };
})(window);
