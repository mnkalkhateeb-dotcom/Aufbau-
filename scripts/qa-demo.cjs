// QA mit Demo-Daten: importiert docs/demo-backup.json über die Import-Funktion der App und fotografiert alle Hauptseiten.
const { chromium } = require('playwright'); const path = require('path');
const root = path.join(__dirname, '..'); const out = path.join(root, 'docs', 'screens'); const url = process.argv[2] || 'http://127.0.0.1:4173/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-AT', timezoneId: 'Europe/Vienna' });
  const p = await ctx.newPage(); const errs = []; p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text())); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const shot = async (n, full) => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(out, n + '.png') }); };
  const go = async r => { await p.evaluate(h => (location.hash = h), '#/' + r); await p.waitForTimeout(500); };
  const scrollTo = async y => { await p.evaluate(y => document.querySelector('.scroll').scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(400); };
  await p.goto(url); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /Los geht/ }).click(); await p.getByRole('button', { name: /Weiter/ }).click(); await p.getByRole('button', { name: /Starten/ }).click(); await p.waitForTimeout(1200);
  await go('einstellungen'); await p.locator('input[type=file][accept*=json]').setInputFiles(path.join(root, 'docs', 'demo-backup.json')); await p.waitForTimeout(500);
  await p.getByRole('button', { name: /Ersetzen/ }).click(); await p.waitForTimeout(1500);
  await go('heute'); await shot('20-heute-daten'); await scrollTo(700); await shot('21-heute-daten-2'); await scrollTo(1500); await shot('22-heute-daten-3');
  await go('training'); await shot('23-training-daten');
  await go('ernaehrung'); await p.getByRole('button', { name: 'Vortag' }).click(); await shot('24-ernaehrung-daten'); await scrollTo(600); await shot('25-ernaehrung-daten-2');
  await go('fortschritt'); await shot('26-fortschritt-gewicht'); await scrollTo(700); await shot('26b-fortschritt-gewicht-2');
  for (const [t, n] of [['Ernährung', '27-fortschritt-ernaehrung'], ['Training', '28-fortschritt-training'], ['Muskeln', '29-fortschritt-muskeln'], ['Körper', '30-fortschritt-koerper']]) { await go('fortschritt'); await p.getByRole('tab', { name: t, exact: true }).click(); await shot(n); }
  await go('coach'); await shot('31-coach'); await scrollTo(800); await shot('32-coach-2');
  await go('einstellungen'); await shot('33-einstellungen');
  console.log(errs.length ? errs.join('\n') : 'keine Konsolenfehler'); await b.close();
})();
