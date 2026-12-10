// Erzeugt PNG-Icons aus dem Logo (Playwright/Chromium).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const out = path.join(__dirname, '..', 'public', 'icons');
const mark = (bg, pad, rx) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3df0b9"/><stop offset="1" stop-color="#12a97d"/></linearGradient></defs>${bg ? `<rect width="64" height="64" fill="#0b0d0f"/>` : ''}<g transform="translate(${pad} ${pad}) scale(${(64 - 2 * pad) / 64})"><rect width="64" height="64" rx="${rx}" fill="url(#g)"/><path d="M17 47 L32 15 L47 47" fill="none" stroke="#04211a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M22.5 37.5 H41.5" stroke="#04211a" stroke-width="6.5" stroke-linecap="round"/></g></svg>`;
(async () => {
  const b = await chromium.launch(); const jobs = [['icon-192.png', 192, mark(false, 0, 17)], ['icon-512.png', 512, mark(false, 0, 17)], ['icon-maskable-512.png', 512, mark(true, 9, 17)], ['apple-touch-icon.png', 180, mark(true, 0, 0).replace('rx="0"', 'rx="0"')]];
  for (const [name, size, svg] of jobs) { const p = await b.newPage({ viewport: { width: size, height: size } }); await p.setContent(`<body style="margin:0;background:transparent">${svg}</body>`); await p.screenshot({ path: path.join(out, name), omitBackground: name !== 'apple-touch-icon.png' && name !== 'icon-maskable-512.png' }); await p.close(); }
  await b.close(); console.log('ok');
})();
