// Hell-Modus, Tablet und Desktop (mit Demo-Daten).
const { chromium } = require('playwright'); const path = require('path');
const root = path.join(__dirname, '..'); const out = path.join(root, 'docs', 'screens'); const url = process.argv[2] || 'http://127.0.0.1:4173/';
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }], ['desktop', { width: 1280, height: 860 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, locale: 'de-AT', timezoneId: 'Europe/Vienna' }); const p = await ctx.newPage();
    p.on('console', m => m.type() === 'error' && errs.push(name + ': ' + m.text())); p.on('pageerror', e => errs.push(name + ': ' + e.message));
    const go = async r => { await p.evaluate(h => (location.hash = h), '#/' + r); await p.waitForTimeout(600); };
    await p.goto(url); await p.waitForTimeout(900); await p.getByRole('button', { name: /Los geht/ }).click(); await p.getByRole('button', { name: /Weiter/ }).click(); await p.getByRole('button', { name: /Starten/ }).click(); await p.waitForTimeout(900);
    await go('einstellungen'); await p.locator('input[type=file][accept*=json]').setInputFiles(path.join(root, 'docs', 'demo-backup.json')); await p.waitForTimeout(400); await p.getByRole('button', { name: /Ersetzen/ }).click(); await p.waitForTimeout(1200);
    if (name === 'phone') { await go('einstellungen'); await p.getByRole('tab', { name: 'Hell' }).click(); await p.waitForTimeout(500); for (const [r, n] of [['heute', 'light-heute'], ['training', 'light-training'], ['ernaehrung', 'light-ernaehrung'], ['fortschritt', 'light-fortschritt'], ['coach', 'light-coach']]) { await go(r); await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, n + '.png') }); } }
    else { await go('heute'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, name + '-heute.png') }); await go('fortschritt'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, name + '-fortschritt.png') }); }
    await ctx.close();
  }
  console.log(errs.length ? errs.join('\n') : 'keine Konsolenfehler'); await b.close();
})();
