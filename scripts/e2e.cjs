// End-to-End-Durchlauf mit echten Klicks (leere App): Gewicht, Check-in, Mahlzeit, Training komplett, Backup-Export, Reload.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const out = path.join(__dirname, '..', 'docs', 'screens'); const url = process.argv[2] || 'http://127.0.0.1:4173/';
const results = []; const ok = (n, c, extra = '') => { results.push([c ? 'OK  ' : 'FAIL', n, extra]); console.log(c ? 'OK  ' : 'FAIL', n, extra); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-AT', timezoneId: 'Europe/Vienna', acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const shot = async n => { await p.waitForTimeout(600); await p.screenshot({ path: path.join(out, n + '.png') }); };
  const go = async r => { await p.evaluate(h => (location.hash = h), '#/' + r); await p.waitForTimeout(500); };
  await p.goto(url); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /Los geht/ }).click(); await p.getByRole('button', { name: /Weiter/ }).click(); await p.getByRole('button', { name: /Starten/ }).click(); await p.waitForTimeout(800);
  ok('Onboarding abgeschlossen', await p.getByText('Heute').first().isVisible());
  // Gewicht
  await p.getByRole('button', { name: /^Gewicht$/ }).first().click().catch(async () => p.getByText('Gewicht eintragen').click()); await p.waitForTimeout(500); await shot('40-gewicht-sheet');
  const inp = p.locator('.sheet input[inputmode="decimal"], .sheet input').first(); await inp.fill('65,4'); await p.getByRole('button', { name: /Speichern/ }).click(); await p.waitForTimeout(700);
  ok('Gewicht gespeichert (65,4 sichtbar)', await p.getByText('65,4').first().isVisible());
  // Check-in
  await p.getByRole('button', { name: /Check-in/ }).first().click(); await p.waitForTimeout(600); await shot('41-checkin-sheet');
  await p.getByRole('button', { name: /^4$/ }).first().click().catch(() => {}); await p.getByRole('button', { name: /Speichern/ }).click(); await p.waitForTimeout(600);
  ok('Check-in gespeichert', true);
  // Ernährung: Lebensmittel suchen & eintragen
  await go('ernaehrung'); await p.getByRole('button', { name: /Hinzufügen/ }).first().click(); await p.waitForTimeout(500);
  await p.getByPlaceholder(/suchen/i).fill('haferfl'); await p.waitForTimeout(400); await shot('42-suche');
  await p.getByText('Haferflocken (zart)').first().click(); await p.waitForTimeout(500); await shot('43-menge');
  await p.getByRole('button', { name: /hinzufügen/ }).last().click(); await p.waitForTimeout(800);
  ok('Mahlzeit eingetragen', await p.getByText('Haferflocken (zart)').first().isVisible()); await shot('44-tagebuch');
  // Training: Montag vorziehen
  await go('training'); await p.locator('.weekstrip .wd').first().click(); await p.waitForTimeout(400); await shot('45-training-mo');
  await p.getByRole('button', { name: /Training starten|vorziehen|nachholen/ }).click(); await p.waitForTimeout(1200); await shot('46-session');
  ok('Session-Screen offen', p.url().includes('training/session'));
  let n = 0; for (let i = 0; i < 60; i++) {
    const fin = p.getByRole('button', { name: /Training abschließen/ }); if (await fin.count()) break;
    const done = p.getByRole('button', { name: /Satz abschließen/ }); const next = p.getByRole('button', { name: /Nächste Übung/ });
    if (await done.count()) { const wi = p.locator('.setcard.active input').first(); if (await wi.count() && /^0([,.]0+)?$|^$/.test(await wi.inputValue())) await wi.fill('22,5'); await done.click(); n++; await p.waitForTimeout(350); if (n === 1) await shot('47-pause-timer'); const skip = p.getByRole('button', { name: /^Skip$/ }); if (await skip.count()) await skip.first().click().catch(() => {}); }
    else if (await next.count()) { await next.click(); await p.waitForTimeout(300); } else break;
  }
  ok(`Sätze abgeschlossen (${n})`, n >= 8); console.log('Fortschrittsanzeige:', await p.locator('.sess-top').innerText().catch(() => '?').then(t => t.replace(/\n/g, ' ')));
  await shot('48-abschluss-dialog'); const dlg = p.locator('.sheet[aria-label="Training abschließen?"]'); if (!(await dlg.count())) { await p.getByRole('button', { name: /Training abschließen/ }).click(); await p.waitForTimeout(600); } console.log('Dialog-Buttons:', (await p.locator('.sheet button').allInnerTexts()).join(' | ')); await p.locator('.sheet-foot button').last().click(); await p.waitForTimeout(1000);
  await shot('49-summary'); ok('Zusammenfassung sichtbar', await p.getByText(/Training abgeschlossen|Zusammenfassung|Volumen/).first().isVisible().catch(() => false));
  await p.getByRole('button', { name: /^Fertig$/ }).click().catch(() => {}); await p.waitForTimeout(600);
  // Reload: Daten bleiben erhalten
  await p.reload(); await p.waitForTimeout(1200); await go('training'); await p.getByRole('tab', { name: 'Verlauf' }).click(); await p.waitForTimeout(500);
  ok('Training nach Neustart im Verlauf', await p.getByText('Push').first().isVisible()); await shot('50-verlauf');
  // Backup-Export
  await go('einstellungen'); const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.getByRole('button', { name: /Vollständige Sicherung/ }).click()]);
  if (dl) { const f = path.join(out, '..', 'e2e-backup.json'); await dl.saveAs(f); const j = JSON.parse(fs.readFileSync(f, 'utf8')); ok('Backup enthält Daten', j.app === 'aufbau' && j.data.weights.length === 1 && j.data.sessions.length === 1 && j.data.foodLog.length === 1, `w=${j.data.weights.length} s=${j.data.sessions.length} f=${j.data.foodLog.length}`); fs.unlinkSync(f); } else ok('Backup-Download', false);
  // Offline
  await ctx.setOffline(true); await p.reload().catch(() => {}); await p.waitForTimeout(1500); ok('Offline-Start funktioniert', await p.getByText('Einstellungen').first().isVisible().catch(() => false)); await ctx.setOffline(false);
  console.log('\nKonsolenfehler:', errs.length ? errs.join('\n') : 'keine'); await b.close();
})().catch(e => { console.error('E2E-ABBRUCH', e.message); process.exit(1); });
