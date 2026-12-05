// art.js —— 午夜监控室老旧机械玩偶矢量渲染（支持逼近/黑瞳/裂颚恐怖变形）

export function renderIcon(name, size = 18) {
  const base = `width="${size}" height="${size}" viewBox="0 0 24 24"`;
  const s = `${base} fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
  switch (name) {
    case 'star-fill':
      return `<svg ${base} fill="currentColor" stroke="none"><path d="M12 2.2l3 6.1 6.7 1-4.8 4.7 1.1 6.7L12 17.5l-6 3.2 1.1-6.7-4.8-4.7 6.7-1L12 2.2z"/></svg>`;
    case 'star-empty':
      return `<svg ${s}><path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.8l1-6.1-4.4-4.3 6.1-.9L12 3z"/></svg>`;
    case 'sound-on':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>`;
    case 'sound-off':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;
    case 'tape':
      return `<svg ${s}><rect x="2" y="5" width="20" height="14" rx="2.5"/><circle cx="8" cy="12" r="2.2"/><circle cx="16" cy="12" r="2.2"/><line x1="10.2" y1="12" x2="13.8" y2="12"/><path d="M6 19l1.5-3h9L18 19"/></svg>`;
    case 'flash':
      return `<svg ${base} fill="currentColor" stroke="none"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>`;
    case 'shuffle':
      return `<svg ${s}><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`;
    case 'trash':
      return `<svg ${s}><polyline points="3 6 5 6 21 6"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`;
    case 'close':
      return `<svg ${s}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    case 'cam':
      return `<svg ${s}><rect x="2" y="6" width="14" height="12" rx="2"/><polygon points="16 10 22 7 22 17 16 14 16 10"/></svg>`;
    default:
      return '';
  }
}

/**
 * 渲染复古机械玩偶（含 4 档逼近恐怖变形）
 * @param {string} charId
 * @param {object} opts
 * @param {boolean} opts.midnight 是否进入午夜黑化
 * @param {number} opts.threat 0=常规监控, 1=黑瞳歪头逼近, 2=裂颚警告, 3=过载贴脸
 * @param {boolean} opts.compact 是否底部托盘头像
 */
export function renderCharacterSVG(charId, { midnight = false, threat = 0, compact = false } = {}) {
  const eerie = midnight || threat >= 1;
  const feral = midnight || threat >= 2;
  const critical = threat >= 3;

  const stroke = '#0b0812';
  const headTilt = critical
    ? 'rotate(-8 60 64)'
    : threat === 2
      ? 'rotate(7 60 64)'
      : threat === 1
        ? 'rotate(-4 60 64)'
        : '';

  // 经典吉祥物恐怖眼窝：常规略显呆滞机械眼；逼近/午夜变为漆黑空洞眼窝 + 针尖白/红发光瞳孔
  const renderEyes = (lx, rx, y, r = 6.8, glow = '#ff2a55') => {
    if (critical) {
      return `
        <circle cx="${lx}" cy="${y}" r="${r + 2.4}" fill="#050308"/>
        <circle cx="${rx}" cy="${y}" r="${r + 2.4}" fill="#050308"/>
        <circle cx="${lx}" cy="${y}" r="3.4" fill="#ff1f4b"/>
        <circle cx="${rx}" cy="${y}" r="3.4" fill="#ff1f4b"/>
        <circle cx="${lx}" cy="${y}" r="1.4" fill="#ffffff"/>
        <circle cx="${rx}" cy="${y}" r="1.4" fill="#ffffff"/>
      `;
    }
    if (eerie) {
      const pupilColor = midnight ? glow : '#f8fafc';
      return `
        <circle cx="${lx}" cy="${y}" r="${r + 1.8}" fill="#06040a"/>
        <circle cx="${rx}" cy="${y}" r="${r + 1.8}" fill="#06040a"/>
        <circle cx="${lx}" cy="${y}" r="2.2" fill="${pupilColor}"/>
        <circle cx="${rx}" cy="${y}" r="2.2" fill="${pupilColor}"/>
      `;
    }
    // 常规态：复古塑料外壳感 + 上眼睑微垂（自带一点诡异盯人感）
    return `
      <circle cx="${lx}" cy="${y}" r="${r}" fill="#e2e8f0" stroke="${stroke}" stroke-width="2"/>
      <circle cx="${rx}" cy="${y}" r="${r}" fill="#e2e8f0" stroke="${stroke}" stroke-width="2"/>
      <circle cx="${lx}" cy="${y + 0.6}" r="${r * 0.45}" fill="#140c1f"/>
      <circle cx="${rx}" cy="${y + 0.6}" r="${r * 0.45}" fill="#140c1f"/>
      <circle cx="${lx - 1.2}" cy="${y - 1.4}" r="1.4" fill="#fff"/>
      <circle cx="${rx - 1.2}" cy="${y - 1.4}" r="1.4" fill="#fff"/>
      <path d="M${lx - r} ${y - 2} Q${lx} ${y - 5} ${lx + r} ${y - 2}" fill="none" stroke="${stroke}" stroke-width="2.2"/>
      <path d="M${rx - r} ${y - 2} Q${rx} ${y - 5} ${rx + r} ${y - 2}" fill="none" stroke="${stroke}" stroke-width="2.2"/>
    `;
  };

  // 机械分裂下颚 + 金属内骨骼齿
  const renderJaw = (y, w = 26) => {
    if (critical) {
      return `
        <rect x="${60 - w / 2 - 2}" y="${y - 6}" width="${w + 4}" height="20" rx="4" fill="#07040c" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M${60 - w / 2 + 2} ${y - 6}v7m5-7v7m5-7v7m5-7v7m5-7v7" stroke="#e2e8f0" stroke-width="2.4"/>
        <path d="M${60 - w / 2 + 4} ${y + 14}v-7m5 7v-7m5 7v-7m5 7v-7" stroke="#cbd5e1" stroke-width="2.4"/>
        <rect x="${60 - w / 2 + 3}" y="${y + 1}" width="${w - 6}" height="5" rx="2" fill="#334155" opacity="0.7"/>
      `;
    }
    if (feral) {
      return `
        <rect x="${60 - w / 2}" y="${y - 4}" width="${w}" height="13" rx="3" fill="#08040e" stroke="${stroke}" stroke-width="2"/>
        <path d="M${60 - w / 2 + 3} ${y - 4}v5m5-5v5m5-5v5m5-5v5" stroke="#e2e8f0" stroke-width="2.1"/>
        <path d="M${60 - w / 2 + 5} ${y + 9}v-4m5 4v-4m5 4v-4" stroke="#cbd5e1" stroke-width="2.1"/>
      `;
    }
    return `
      <rect x="${60 - w / 2}" y="${y - 2}" width="${w}" height="8" rx="3" fill="#181224" stroke="${stroke}" stroke-width="1.8"/>
      <path d="M${60 - w / 2 + 4} ${y - 2}v4m6-4v4m6-4v4" stroke="#cbd5e1" stroke-width="1.8"/>
    `;
  };

  // 机械关节接缝与破损裂纹
  const mechSeams = `
    <path d="M36 74 L43 87 M84 74 L77 87" stroke="${stroke}" stroke-width="2" opacity="0.65"/>
    <circle cx="38" cy="103" r="2.6" fill="#64748b" stroke="${stroke}" stroke-width="1.4"/>
    <circle cx="82" cy="103" r="2.6" fill="#64748b" stroke="${stroke}" stroke-width="1.4"/>
    ${
      feral
        ? `<path d="M40 42 L48 50 L45 57 M79 44 L73 53" stroke="${stroke}" stroke-width="2.2" fill="none"/>`
        : ''
    }
  `;

  let bodyMarkup = '';

  switch (charId) {
    case 'bear': {
      const fur = midnight ? '#592929' : '#9c5633';
      const muzzle = midnight ? '#361a1e' : '#cfa078';
      bodyMarkup = `
        <rect x="33" y="89" width="54" height="44" rx="14" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
        <ellipse cx="60" cy="113" rx="15" ry="14" fill="${muzzle}"/>
        <polygon points="48,93 60,99 48,105" fill="#111827" stroke="${stroke}" stroke-width="1.8"/>
        <polygon points="72,93 60,99 72,105" fill="#111827" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="60" cy="99" r="3" fill="#ff2a55"/>
        <g transform="${headTilt}">
          <circle cx="31" cy="40" r="13" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <circle cx="31" cy="40" r="6" fill="${muzzle}"/>
          <circle cx="89" cy="40" r="13" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <circle cx="89" cy="40" r="6" fill="${muzzle}"/>
          <rect x="26" y="34" width="68" height="58" rx="20" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <ellipse cx="60" cy="74" rx="22" ry="14" fill="${muzzle}" stroke="${stroke}" stroke-width="2"/>
          <ellipse cx="60" cy="65" rx="7.5" ry="4.5" fill="#0b0812"/>
          ${renderEyes(45, 75, 55, 6.8, '#ff2a55')}
          ${renderJaw(76, 26)}
          <g transform="${feral ? 'translate(5,-2) rotate(12 60 28)' : ''}">
            <rect x="43" y="10" width="34" height="22" rx="3" fill="#14111f" stroke="${stroke}" stroke-width="2.6"/>
            <rect x="43" y="24" width="34" height="4.5" fill="#ff2a55"/>
            <rect x="35" y="29" width="50" height="6" rx="2.5" fill="#14111f" stroke="${stroke}" stroke-width="2.4"/>
          </g>
        </g>
        ${mechSeams}
      `;
      break;
    }

    case 'rooster': {
      const fur = midnight ? '#6b3b14' : '#d49a1e';
      const crest = midnight ? '#dc2626' : '#e11d48';
      bodyMarkup = `
        <rect x="34" y="89" width="52" height="44" rx="14" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
        <path d="M44 92 L76 92 L69 116 L51 116 Z" fill="#e2e8f0" stroke="${stroke}" stroke-width="2"/>
        <circle cx="60" cy="105" r="7" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/>
        <g transform="${headTilt}">
          <path d="M46 34 C46 15, 56 15, 57 26 C60 11, 70 13, 69 27 C76 18, 82 24, 76 36 Z" fill="${crest}" stroke="${stroke}" stroke-width="2.8"/>
          <rect x="28" y="34" width="64" height="58" rx="22" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <path d="M24 60 A36 36 0 0 1 96 60" fill="none" stroke="#334155" stroke-width="5"/>
          <rect x="17" y="51" width="12" height="22" rx="4" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/>
          <rect x="91" y="51" width="12" height="22" rx="4" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/>
          ${renderEyes(46, 74, 56, 6.5, '#fb923c')}
          <polygon points="48,68 72,68 60,84" fill="#ea580c" stroke="${stroke}" stroke-width="2.2"/>
          ${feral ? '<rect x="52" y="72" width="16" height="8" rx="2" fill="#07040c"/><path d="M55 72v5m5-5v5m5-5v5" stroke="#fff" stroke-width="1.8"/>' : ''}
        </g>
        ${mechSeams}
      `;
      break;
    }

    case 'rabbit': {
      const fur = midnight ? '#322063' : '#5e4ec7';
      const inner = midnight ? '#0e7490' : '#a78bfa';
      bodyMarkup = `
        <rect x="35" y="89" width="50" height="44" rx="14" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
        <rect x="46" y="96" width="28" height="26" rx="8" fill="${inner}" opacity="0.8"/>
        <polygon points="48,93 60,99 48,105" fill="#e11d48" stroke="${stroke}" stroke-width="1.8"/>
        <polygon points="72,93 60,99 72,105" fill="#e11d48" stroke="${stroke}" stroke-width="1.8"/>
        <g transform="${headTilt}">
          <rect x="33" y="4" width="16" height="42" rx="7" fill="${fur}" stroke="${stroke}" stroke-width="3" transform="rotate(-8 41 36)"/>
          <rect x="37" y="10" width="8" height="28" rx="3" fill="${inner}" transform="rotate(-8 41 36)"/>
          <rect x="71" y="6" width="16" height="40" rx="7" fill="${fur}" stroke="${stroke}" stroke-width="3" transform="${feral ? 'rotate(24 79 36)' : 'rotate(9 79 36)'}"/>
          <rect x="75" y="12" width="8" height="26" rx="3" fill="${inner}" transform="${feral ? 'rotate(24 79 36)' : 'rotate(9 79 36)'}"/>
          <rect x="28" y="37" width="64" height="54" rx="19" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <ellipse cx="60" cy="75" rx="19" ry="12" fill="#cbd5e1"/>
          <polygon points="55,66 65,66 60,72" fill="#0b0812"/>
          ${renderEyes(46, 74, 56, 6.5, '#22d3ee')}
          ${renderJaw(77, 24)}
        </g>
        ${mechSeams}
      `;
      break;
    }

    case 'cat': {
      const fur = midnight ? '#114440' : '#1b9c8e';
      const belly = midnight ? '#0f172a' : '#99f6e4';
      bodyMarkup = `
        <rect x="34" y="89" width="52" height="44" rx="14" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
        <ellipse cx="60" cy="112" rx="14" ry="13" fill="${belly}"/>
        <g transform="${headTilt}">
          <polygon points="27,48 33,15 54,36" fill="${fur}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="93,48 87,15 66,36" fill="${fur}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
          <rect x="26" y="34" width="68" height="56" rx="21" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <path d="M16 65 L32 67 M16 73 L32 72 M104 65 L88 67 M104 73 L88 72" stroke="#f43f5e" stroke-width="2.4" stroke-linecap="round"/>
          ${renderEyes(45, 75, 56, 6.6, '#f43f5e')}
          <polygon points="56,66 64,66 60,71" fill="#0b0812"/>
          ${renderJaw(77, 24)}
        </g>
        ${mechSeams}
      `;
      break;
    }

    case 'box': {
      const face = midnight ? '#221830' : '#e5e7eb';
      const tear = midnight ? '#a855f7' : '#7c3aed';
      bodyMarkup = `
        <circle cx="22" cy="102" r="8" fill="none" stroke="#eab308" stroke-width="3.6"/>
        <circle cx="98" cy="102" r="8" fill="none" stroke="#eab308" stroke-width="3.6"/>
        <rect x="38" y="89" width="44" height="44" rx="12" fill="#111827" stroke="${stroke}" stroke-width="3"/>
        <line x1="40" y1="100" x2="80" y2="100" stroke="#e2e8f0" stroke-width="3"/>
        <line x1="40" y1="112" x2="80" y2="112" stroke="#e2e8f0" stroke-width="3"/>
        <line x1="40" y1="124" x2="80" y2="124" stroke="#e2e8f0" stroke-width="3"/>
        <g transform="${headTilt}">
          <ellipse cx="60" cy="60" rx="29" ry="32" fill="${face}" stroke="${stroke}" stroke-width="3"/>
          <!-- 经典木偶泪痕与红腮 -->
          <path d="M44 61v17M76 61v17" stroke="${tear}" stroke-width="3.4" stroke-linecap="round"/>
          <circle cx="38" cy="67" r="5" fill="#e11d48" opacity="0.85"/>
          <circle cx="82" cy="67" r="5" fill="#e11d48" opacity="0.85"/>
          ${renderEyes(46, 74, 54, 6.5, '#e879f9')}
          ${renderJaw(76, 24)}
        </g>
      `;
      break;
    }

    case 'fox': {
      const fur = midnight ? '#631929' : '#c8344b';
      const cream = midnight ? '#241424' : '#e2c5c8';
      bodyMarkup = `
        <rect x="34" y="89" width="52" height="44" rx="14" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
        <polygon points="46,90 74,90 60,124" fill="${cream}"/>
        <g transform="${headTilt}">
          <polygon points="24,52 30,10 54,36" fill="${fur}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="96,52 90,10 66,36" fill="${fur}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
          <path d="M24 58 Q24 34 60 34 Q96 34 96 58 Q96 86 60 92 Q24 86 24 58 Z" fill="${fur}" stroke="${stroke}" stroke-width="3"/>
          <path d="M28 66 Q44 62 60 72 Q76 62 92 66 Q86 86 60 91 Q34 86 28 66 Z" fill="${cream}"/>
          ${renderEyes(45, 75, 55, 6.5, '#fb923c')}
          ${feral ? '' : '<path d="M67 47 L85 51 L83 64 L66 61 Z" fill="#0f172a" stroke="#eab308" stroke-width="2"/><line x1="28" y1="45" x2="88" y2="53" stroke="#0f172a" stroke-width="2.5"/>'}
          <ellipse cx="60" cy="68" rx="6" ry="4" fill="#0b0812"/>
          ${renderJaw(79, 25)}
        </g>
        ${mechSeams}
      `;
      break;
    }

    case 'tv': {
      const shell = midnight ? '#1e293b' : '#334155';
      const screen = '#050810';
      bodyMarkup = `
        <rect x="38" y="90" width="44" height="42" rx="10" fill="#1e293b" stroke="${stroke}" stroke-width="3"/>
        <circle cx="52" cy="105" r="2.8" fill="#22d3ee"/>
        <circle cx="60" cy="105" r="2.8" fill="#ffd166"/>
        <circle cx="68" cy="105" r="2.8" fill="#ff2a55"/>
        <g transform="${headTilt}">
          <line x1="46" y1="34" x2="32" y2="12" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
          <line x1="74" y1="34" x2="88" y2="12" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
          <circle cx="32" cy="12" r="4" fill="#ff2a55"/>
          <circle cx="88" cy="12" r="4" fill="#22d3ee"/>
          <rect x="20" y="32" width="80" height="60" rx="12" fill="${shell}" stroke="${stroke}" stroke-width="3"/>
          <rect x="29" y="40" width="62" height="44" rx="7" fill="${screen}" stroke="#475569" stroke-width="2"/>
          ${
            eerie
              ? `
                <line x1="31" y1="49" x2="89" y2="49" stroke="#ff2a55" stroke-width="2" opacity="0.55"/>
                <line x1="31" y1="71" x2="89" y2="71" stroke="#22d3ee" stroke-width="2" opacity="0.55"/>
                <circle cx="45" cy="57" r="5" fill="#ff2a55"/>
                <circle cx="75" cy="57" r="5" fill="#ff2a55"/>
                <circle cx="45" cy="57" r="2" fill="#fff"/>
                <circle cx="75" cy="57" r="2" fill="#fff"/>
                <path d="M42 74 L50 68 L60 75 L70 68 L78 74" fill="none" stroke="#22d3ee" stroke-width="2.8"/>
              `
              : `
                <circle cx="45" cy="57" r="4.5" fill="#38e8b0"/>
                <circle cx="75" cy="57" r="4.5" fill="#38e8b0"/>
                <line x1="46" y1="71" x2="74" y2="71" stroke="#38e8b0" stroke-width="2.8" stroke-linecap="round"/>
              `
          }
        </g>
      `;
      break;
    }

    case 'clown': {
      const hat = midnight ? '#4c1d95' : '#7e22ce';
      const face = midnight ? '#1f142b' : '#f1f5f9';
      bodyMarkup = `
        <rect x="34" y="89" width="52" height="44" rx="14" fill="${hat}" stroke="${stroke}" stroke-width="3"/>
        <circle cx="60" cy="105" r="4.5" fill="#ff2a55"/>
        <circle cx="60" cy="120" r="4.5" fill="#ffd166"/>
        <g transform="${headTilt}">
          <path d="M36 42 Q20 14 48 24 Q60 28 60 36 Z" fill="${hat}" stroke="${stroke}" stroke-width="2.8"/>
          <path d="M84 42 Q100 14 72 24 Q60 28 60 36 Z" fill="#be123c" stroke="${stroke}" stroke-width="2.8"/>
          <circle cx="29" cy="21" r="5.5" fill="#ffd166" stroke="${stroke}" stroke-width="2"/>
          <circle cx="91" cy="21" r="5.5" fill="#22d3ee" stroke="${stroke}" stroke-width="2"/>
          <circle cx="60" cy="62" r="30" fill="${face}" stroke="${stroke}" stroke-width="3"/>
          ${renderEyes(47, 73, 55, 6.4, '#facc15')}
          <circle cx="60" cy="65" r="5.5" fill="#e11d48" stroke="${stroke}" stroke-width="2"/>
          ${renderJaw(77, 28)}
        </g>
        ${mechSeams}
      `;
      break;
    }

    default:
      bodyMarkup = `<circle cx="60" cy="70" r="30" fill="#888"/>`;
  }

  const vb = compact ? '12 4 96 92' : '8 2 104 134';
  const alertFrame = critical
    ? `<rect x="10" y="4" width="100" height="130" rx="12" fill="none" stroke="#ff1f4b" stroke-width="4" stroke-dasharray="10 6"/>`
    : '';

  return `
    <svg class="char-svg" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${bodyMarkup}
      ${alertFrame}
    </svg>
  `;
}
