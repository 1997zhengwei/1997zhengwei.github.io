// 2027 跨年水晶雪球 V4.2 · 界面小插画（内联 SVG）
// 统一画法：彩色平涂 + 深色粗边（#2a1630），颜色只取场景里已有的：暮蓝 / 酒红底座 / 鎏金 / 奶油雪白
(function (global) {
  'use strict';
  const INK = '#2a1630';

  // 跨年小灯笼（numStr = '24' / '25' / '26' / '27'）
  function lantern(numStr) {
    return '<svg viewBox="0 0 30 42" aria-hidden="true">' +
      '<ellipse class="l-glow" cx="15" cy="22" rx="17" ry="17" fill="rgba(255,186,80,.38)"/>' +
      '<path d="M15 0v6" stroke="' + INK + '" stroke-width="2"/>' +
      '<rect x="8" y="5" width="14" height="5" rx="1.5" fill="#a8344d" stroke="' + INK + '" stroke-width="2"/>' +
      '<ellipse class="l-body" cx="15" cy="21" rx="12" ry="11.5" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path class="l-shine" d="M7.5 17q2-5 6.5-6" stroke="#fff6cf" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<text class="l-num" x="15" y="25.4" text-anchor="middle">' + numStr + '</text>' +
      '<rect x="9" y="31" width="12" height="4" rx="1.5" fill="#a8344d" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M15 35v6" stroke="#ffc94f" stroke-width="2.6" stroke-linecap="round"/>' +
      '</svg>';
  }

  // 小雪花（摇雪球剩余次数）
  function flake() {
    const d = 'M10 2.5v15M3.5 6.2l13 7.6M3.5 13.8l13-7.6';
    return '<svg viewBox="0 0 20 20" aria-hidden="true">' +
      '<path d="' + d + '" stroke="' + INK + '" stroke-width="4.4" stroke-linecap="round"/>' +
      '<path d="' + d + '" stroke="#f4f8ff" stroke-width="2.1" stroke-linecap="round"/>' +
      '</svg>';
  }

  // 已点亮邮戳
  function stamp() {
    return '<svg class="cc-stamp" viewBox="0 0 44 44" aria-hidden="true">' +
      '<circle cx="22" cy="22" r="19.5" fill="rgba(168,52,77,.10)" stroke="#a8344d" stroke-width="2.2" stroke-dasharray="3.2 2"/>' +
      '<circle cx="22" cy="22" r="14.5" fill="none" stroke="#a8344d" stroke-width="1.4"/>' +
      '<text x="22" y="20" text-anchor="middle" font-size="7.4" font-weight="900" fill="#a8344d" font-family="Microsoft YaHei,PingFang SC,sans-serif">已点亮</text>' +
      '<text x="22" y="30" text-anchor="middle" font-size="9.5" font-weight="900" fill="#a8344d" font-family="Arial,sans-serif">2027</text>' +
      '</svg>';
  }

  // 双描边线条：先深色粗线再彩色细线（让细杆也有“深色粗边”）
  function line2(d, col, w) {
    return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w + 2.4) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function shape(d, fill, sw) {
    return '<path d="' + d + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="' + (sw || 1.8) + '" stroke-linejoin="round"/>';
  }

  const SKY = { sydney: ['#152b6c', '#4457ad'], shanghai: ['#2d1858', '#932d78'], paris: ['#301f64', '#744395'], tokyo: ['#402276', '#984f99'] };

  function backdrop(id) {
    const s = SKY[id] || SKY.sydney;
    return '<defs><linearGradient id="sky-' + id + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + s[0] + '"/><stop offset="1" stop-color="' + s[1] + '"/></linearGradient></defs>' +
      '<rect width="120" height="64" fill="url(#sky-' + id + ')"/>' +
      // 星星 + 弯月 + 一朵小烟花
      '<g fill="#fff3d4"><circle cx="14" cy="9" r=".9"/><circle cx="40" cy="6" r=".8"/><circle cx="62" cy="12" r=".9"/><circle cx="98" cy="6" r=".8"/><circle cx="112" cy="16" r=".8"/></g>' +
      '<path d="M108 4a7 7 0 1 0 6 10.5a5.6 5.6 0 1 1 -6 -10.5z" fill="#ffe1a0"/>' +
      '<g stroke="#ff9cc8" stroke-width="1.4" stroke-linecap="round"><path d="M60 22v-4M60 30v4M56 26h-4M64 26h4M57 23l-2.5-2.5M63 23l2.5-2.5M57 29l-2.5 2.5M63 29l2.5 2.5"/></g>' +
      '<rect y="47" width="120" height="17" fill="#13214a"/>' +
      '<g stroke="#ffc94f" stroke-width="1.2" opacity=".75"><path d="M14 52h10M40 56h8M78 53h12M98 58h9M22 60h6"/></g>';
  }

  function cityArt(id) {
    let g = '';
    if (id === 'sydney') {
      // 左：海港大桥；右：歌剧院风帆
      g += shape('M4 30h6v18H4zM48 30h6v18h-6z', '#3b445c');
      g += line2('M4 40h50', '#c2b9ae', 2.2);
      g += line2('M9 40Q29 12 49 40', '#ffc94f', 2.4);
      g += line2('M15 40v-10M22 40v-15M29 40v-17M36 40v-15M43 40v-10', '#ffc94f', 0.9);
      g += shape('M64 43h50v5H64z', '#3b445c');
      g += shape('M68 44Q71 30 84 24Q78 34 80 44z', '#fbf3e4');
      g += shape('M79 44Q85 22 100 18Q92 31 94 44z', '#fbf3e4');
      g += shape('M93 44Q99 30 112 28Q106 36 108 44z', '#fbf3e4');
      g += '<path d="M76 41h6M88 41h7M100 41h6" stroke="#ffc94f" stroke-width="1.6"/>';
    } else if (id === 'shanghai') {
      // 左：外滩钟楼；右：东方明珠
      g += shape('M6 30h14v18H6zM22 24h14v24H22zM38 32h12v16H38z', '#3b445c');
      g += shape('M24.5 24L29 15l4.5 9z', '#ffc94f');
      g += '<g fill="#ffcf7a"><rect x="9" y="34" width="3" height="3"/><rect x="14" y="34" width="3" height="3"/><rect x="25" y="29" width="3" height="3"/><rect x="30" y="29" width="3" height="3"/><rect x="25" y="36" width="3" height="3"/><rect x="30" y="36" width="3" height="3"/><rect x="41" y="36" width="3" height="3"/><rect x="45" y="36" width="3" height="3"/></g>';
      g += line2('M76 48L84 34M92 48L84 34M84 34V8', '#dccbc0', 1.6);
      g += shape('M84 28m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0', '#e6a0b4');
      g += shape('M84 15m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0', '#e6a0b4');
      g += shape('M84 8m-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0', '#ffc94f');
      g += line2('M84 6V1.5', '#ffc94f', 1);
    } else if (id === 'paris') {
      // 左：塞纳河拱桥；右：埃菲尔铁塔
      g += shape('M4 38h52v5h-6a7 7 0 0 0 -14 0h-4a7 7 0 0 0 -14 0H4z', '#fbf3e4');
      g += '<g fill="#ffe49e"><circle cx="10" cy="35" r="1.6"/><circle cx="23" cy="35" r="1.6"/><circle cx="36" cy="35" r="1.6"/><circle cx="49" cy="35" r="1.6"/></g>';
      g += shape('M72 47L81 26L83 8h2l2 18l9 21h-5Q84 36 77 47z', '#e8a95a');
      g += line2('M77 36h14M80 26h8', '#ffc94f', 1.6);
      g += '<circle cx="84" cy="7" r="1.8" fill="#fff3c4"/>';
    } else {
      // 左：鸟居 + 夜樱；右：东京塔
      g += line2('M14 48V28M34 48V28', '#d94f40', 2.6);
      g += line2('M8 26Q24 22 40 26', '#d94f40', 3);
      g += line2('M11 32h26', '#d94f40', 2);
      g += shape('M44 30a8 8 0 1 1 10 -6a6 6 0 1 1 -4 10a6 6 0 0 1 -6 -4z', '#ffb3c9');
      g += line2('M50 48V36', '#4b2f24', 1.6);
      g += shape('M73 47L81 24L83 8h2l2 16l8 23z', '#e86d4c');
      g += shape('M77 36h14l1 3H76zM80.5 25h7l.6 2.4h-8.2z', '#fbf3e4');
      g += '<path d="M78 33h12M81 22h6" stroke="#ffcf7a" stroke-width="1.4"/>';
    }
    return '<svg class="cc-art" viewBox="0 0 120 64" aria-hidden="true">' + backdrop(id) + g + '</svg>';
  }

  global.NY_UI_ART = { lantern, flake, stamp, cityArt };
})(window);
