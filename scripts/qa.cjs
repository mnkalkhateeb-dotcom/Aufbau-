// QA-Durchlauf: Onboarding + alle Tabs, Screenshots nach docs/screens (leerer Zustand).
const { chromium } = require('playwright'); const path = require('path');
const out = process.argv[2] || path.join(__dirname, '..', 'docs', 'screens'); const url = process.argv[3] || 'http://127.0.0.1:4173/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-AT', timezoneId: 'Europe/Vienna' });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text())); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const shot = async n => { await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, n + '.png') }); };
  await p.goto(url); await p.waitForTimeout(1200); await shot('00-onboarding-1');
  await p.getByRole('button', { name: /Los geht/ }).click(); await shot('01-onboarding-2');
  await p.getByRole('button', { name: /Weiter/ }).click(); await p.getByRole('button', { name: /Starten/ }).click(); await p.waitForTimeout(1500);
  for (const [r, n] of [['heute', '10-heute'], ['training', '11-training'], ['ernaehrung', '12-ernaehrung'], ['fortschritt', '13-fortschritt'], ['coach', '14-coach'], ['einstellungen', '15-einstellungen']]) { await p.evaluate(h => (location.hash = h), '#/' + r); await shot(n); }
  console.log(errs.length ? errs.join('\n') : 'keine Konsolenfehler'); await b.close();
})();
