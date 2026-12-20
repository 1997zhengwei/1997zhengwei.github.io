// 圣诞一巴掌抢豪车 · 手绘小图标（SVG，彩色填充 + 深色描边，商店/按钮/横幅共用）
(function(global){
 const S=(body,vb='0 0 32 32')=>`<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
 const glove=(c='#ffb84d',c2='#fff4dc')=>S(`
  <path d="M9 29c-3-2-5-6-5-10l1-5c1-2 3-1 3 1v3V6c0-2 3-2 3 0v8V4c0-2 3-2 3 0v10V5c0-2 3-2 3 0v10V8c0-2 3-2 3 0v11l2-3c1-2 4-1 3 1l-4 8c-2 3-4 4-7 4z" fill="${c}" stroke="#3a1606" stroke-width="1.8"/>
  <path d="M8 26h12" stroke="${c2}" stroke-width="3"/>
  <path d="M10 12v5M14 11v6M18 12v5" stroke="#0003" stroke-width="1.4"/>`);
 const I={
  glove,
  slap:S(`<path d="M10 29c-3-2-5-6-5-10l1-5c1-2 3-1 3 1v3V6c0-2 3-2 3 0v8V4c0-2 3-2 3 0v10V5c0-2 3-2 3 0v10V8c0-2 3-2 3 0v11l2-3c1-2 4-1 3 1l-4 8c-2 3-4 4-7 4z" fill="#fff" stroke="#5a0614" stroke-width="1.8"/><path d="M25 5l3-2M27 10l4-1M24 1l1-1" stroke="#ffe478" stroke-width="2.2"/>`),
  trap:S(`<ellipse cx="16" cy="22" rx="12" ry="5" fill="#a85a26" stroke="#3a1606" stroke-width="1.8"/>
   <path d="M5 21l3-7 3 6 3-7 2 7 3-7 2 7 3-6 3 7" fill="#f4d7a8" stroke="#3a1606" stroke-width="1.6"/>
   <circle cx="12" cy="23" r="1.3" fill="#fff"/><circle cx="20" cy="23" r="1.3" fill="#fff"/>`),
  boots:S(`<path d="M9 4h9v13l7 3c3 1 3 4 3 6v2H6V4z" fill="#38d8ff" stroke="#0a2e48" stroke-width="1.8"/>
   <path d="M6 24h22" stroke="#fff" stroke-width="2.4"/><path d="M9 9h9" stroke="#fff" stroke-width="2"/>
   <path d="M3 8l3-4M2 14l4-2" stroke="#b8f4ff" stroke-width="1.8"/>`),
  speed:S(`<path d="M10 4h8v13l7 3c3 1 3 4 3 6v2H7V4z" fill="#44f088" stroke="#08361a" stroke-width="1.8"/>
   <path d="M7 24h21" stroke="#fff" stroke-width="2.4"/>
   <path d="M1 12h6M2 17h5M3 22h4" stroke="#ffe46a" stroke-width="2.2"/>`),
  oil:S(`<path d="M16 3c4 6 9 11 9 17a9 9 0 0 1-18 0c0-6 5-11 9-17z" fill="#ffde38" stroke="#5a3a00" stroke-width="1.8"/>
   <path d="M12 19c0 3 2 5 4 5" stroke="#fff" stroke-width="2.2" fill="none"/>`),
  paint:S(`<path d="M6 11h17v15c0 2-2 3-3 3H9c-1 0-3-1-3-3z" fill="#8c46f0" stroke="#22104a" stroke-width="1.8"/>
   <ellipse cx="14.5" cy="11" rx="8.5" ry="2.6" fill="#ff5cb0" stroke="#22104a" stroke-width="1.6"/>
   <path d="M22 12c3 1 4 4 3 8" stroke="#ff5cb0" stroke-width="3" fill="none"/><path d="M8 4c3-2 11-2 13 0" stroke="#22104a" stroke-width="1.8" fill="none"/>
   <path d="M9 17h11" stroke="#fff8" stroke-width="2"/>`),
  wheel:S(`<circle cx="16" cy="16" r="13" fill="#ff8c28" stroke="#4a1800" stroke-width="1.8"/>
   <path d="M16 3v26M3 16h26M7 7l18 18M25 7L7 25" stroke="#fff" stroke-width="2"/>
   <path d="M16 3a13 13 0 0 1 9 4l-9 9z" fill="#ffd84a"/><path d="M29 16a13 13 0 0 1-4 9l-9-9z" fill="#e8283c"/><path d="M7 25a13 13 0 0 1-4-9h13z" fill="#38c8ff"/>
   <circle cx="16" cy="16" r="3" fill="#fff" stroke="#4a1800" stroke-width="1.6"/>`),
  crown:S(`<path d="M4 24L3 9l7 6 6-9 6 9 7-6-1 15z" fill="#ffc830" stroke="#5a3200" stroke-width="1.8"/>
   <path d="M5 27h22" stroke="#ffc830" stroke-width="3"/><circle cx="16" cy="18" r="2.2" fill="#e8283c"/><circle cx="9" cy="20" r="1.5" fill="#38c8ff"/><circle cx="23" cy="20" r="1.5" fill="#38c8ff"/>`),
  car:(c='#e63028',c2='#fff')=>S(`<path d="M2 21v-5.5q0-2 2-2.4l4.5-1 4-5.6h8.5l4.5 5.6 3 .7q1.8.5 1.8 2.6V21z" fill="${c}" stroke="#141020" stroke-width="1.6"/>
   <path d="M13.2 8.3h7.2l3.2 4.2H10.4z" fill="#bfe8ff" stroke="#141020" stroke-width="1.2"/><path d="M4 17.5h24" stroke="${c2}" stroke-width="1.8" opacity=".9"/><path d="M5 14.5h3" stroke="#fff8" stroke-width="1.6"/>
   <circle cx="9" cy="21.5" r="3.3" fill="#222" stroke="#fff" stroke-width="1.3"/><circle cx="23" cy="21.5" r="3.3" fill="#222" stroke="#fff" stroke-width="1.3"/>`,'1 4 30 22'),
  building:S(`<path d="M4 29V12l12-8 12 8v17z" fill="#28c878" stroke="#06361e" stroke-width="1.8"/>
   <path d="M9 29v-9h14v9" fill="#9fe8ff" stroke="#06361e" stroke-width="1.6"/><path d="M9 14h4M19 14h4" stroke="#ffe46a" stroke-width="2.4"/>`),
  bag:S(`<path d="M5 11h22l-2 17H7z" fill="#fff4dc" stroke="#5a0614" stroke-width="1.8"/><path d="M11 13V8a5 5 0 0 1 10 0v5" stroke="#5a0614" stroke-width="2" fill="none"/>
   <path d="M5 17h22" stroke="#e8283c" stroke-width="3"/><circle cx="16" cy="17" r="3" fill="#ffd84a" stroke="#5a0614" stroke-width="1.4"/>`),
  gift:S(`<rect x="4" y="12" width="24" height="16" rx="2" fill="#e8283c" stroke="#4a0610" stroke-width="1.8"/><rect x="3" y="9" width="26" height="5" rx="1.5" fill="#ff5a5a" stroke="#4a0610" stroke-width="1.6"/>
   <path d="M16 9v19" stroke="#ffd84a" stroke-width="4"/><path d="M16 9c-3-6-9-5-7-1 1 2 5 1 7 1 2 0 6 1 7-1 2-4-4-5-7 1z" fill="#ffd84a" stroke="#4a0610" stroke-width="1.4"/>`),
  home:S(`<path d="M3 15L16 4l13 11" stroke="#fff" stroke-width="3.2" fill="none"/><path d="M7 14v13h18V14" fill="#fff"/><path d="M13 27v-7h6v7" fill="#18b85c"/>`),
  lock:S(`<rect x="6" y="13" width="20" height="16" rx="3" fill="currentColor"/><path d="M10 13V9a6 6 0 0 1 12 0v4" stroke="currentColor" stroke-width="3.2" fill="none"/>`),
  unlock:S(`<rect x="6" y="13" width="20" height="16" rx="3" fill="currentColor"/><path d="M10 13V9a6 6 0 0 1 11-3" stroke="currentColor" stroke-width="3.2" fill="none"/>`),
  trophy:S(`<path d="M9 4h14v7a7 7 0 0 1-14 0z" fill="#ffc830" stroke="#5a3200" stroke-width="1.8"/><path d="M9 7H4c0 5 3 7 6 7M23 7h5c0 5-3 7-6 7" stroke="#ffc830" stroke-width="2.2" fill="none"/>
   <path d="M16 18v5M10 28h12l-1-5H11z" fill="#ffc830" stroke="#5a3200" stroke-width="1.8"/>`),
  sound:S(`<path d="M4 12h5l7-6v20l-7-6H4z" fill="#fff"/><path d="M20 11c2 2 2 8 0 10M24 7c4 4 4 14 0 18" stroke="#fff" stroke-width="2.4" fill="none"/>`),
  mute:S(`<path d="M4 12h5l7-6v20l-7-6H4z" fill="#fff"/><path d="M21 12l7 8M28 12l-7 8" stroke="#ff6a6a" stroke-width="2.6"/>`),
  thief:S(`<circle cx="16" cy="13" r="9" fill="#ffe0bc" stroke="#3a0a10" stroke-width="1.8"/><path d="M6 11h20v4H6z" fill="#1a1020"/><circle cx="12" cy="13" r="1.4" fill="#fff"/><circle cx="20" cy="13" r="1.4" fill="#fff"/>
   <path d="M7 29c1-5 5-7 9-7s8 2 9 7" fill="#e8283c" stroke="#3a0a10" stroke-width="1.8"/>`),
  star:S(`<path d="M16 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffd84a" stroke="#6a3a00" stroke-width="1.8"/>`),
  cash:S(`<rect x="2" y="8" width="28" height="16" rx="3" fill="#2ac85c" stroke="#06361e" stroke-width="1.8"/><circle cx="16" cy="16" r="5" fill="#bfffd0" stroke="#06361e" stroke-width="1.4"/><path d="M16 13v6" stroke="#06361e" stroke-width="1.8"/>`),
  floor:S(`<path d="M5 29V5h22v24z" fill="#3a6ad8" stroke="#0a1a48" stroke-width="1.8"/><path d="M5 13h22M5 21h22" stroke="#ffe46a" stroke-width="2.2"/><path d="M14 2l2-2 2 2" stroke="#fff" stroke-width="2"/><path d="M16 0v6" stroke="#fff" stroke-width="2"/>`)
 };
 global.SC_ICONS=I;
})(window);
