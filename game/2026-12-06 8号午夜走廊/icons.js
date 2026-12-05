// icons.js —— 极简恐怖 UI 图标（复古灯泡血量、手电电量、极简 ↩ / →、实心金星）

export function renderIcon(name, size = 18) {
  const base = `width="${size}" height="${size}" viewBox="0 0 24 24"`;
  const s = `${base} fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"`;
  switch (name) {
    case 'star-fill':
      return `<svg ${base} fill="currentColor" stroke="none"><path d="M12 2.2l3 6.1 6.7 1-4.8 4.7 1.1 6.7L12 17.5l-6 3.2 1.1-6.7-4.8-4.7 6.7-1L12 2.2z"/></svg>`;
    case 'star-empty':
      return `<svg ${s}><path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.8l1-6.1-4.4-4.3 6.1-.9L12 3z"/></svg>`;
    case 'bulb-on':
      return `<svg ${s}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.2 1.4 1.3 2.4h5c.1-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3z" fill="currentColor" fill-opacity="0.28"/><path d="M12 7v4m-2-2h4" stroke-width="1.6"/></svg>`;
    case 'bulb-off':
      return `<svg ${s}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.2 1.4 1.3 2.4h5c.1-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3z"/></svg>`;
    case 'flashlight':
      return `<svg ${s}><path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><line x1="6" y1="6" x2="18" y2="6"/><line x1="12" y1="12" x2="12" y2="14"/></svg>`;
    case 'sound-on':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>`;
    case 'sound-off':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;
    case 'uturn':
      return `<svg ${base} fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`;
    case 'forward':
      return `<svg ${base} fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
    case 'close':
      return `<svg ${s}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    default:
      return '';
  }
}
