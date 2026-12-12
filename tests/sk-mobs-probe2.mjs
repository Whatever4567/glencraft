import {launch, open, boot, stage, pin, close, saveUrl, log} from './sk-mobs-lib.mjs';
import {mkdirSync} from 'node:fs';
const URL0 = process.env.URL || 'http://127.0.0.1:15620/game.html?glen=1';
const OUT = process.env.OUT || '/var/tmp/sk/mobs-work/probe2';
mkdirSync(OUT, {recursive: true});
const browser = await launch();
try {
  const {page, errs} = await open(browser, URL0);
  log('boot', JSON.stringify(await boot(page)));
  log('stage', JSON.stringify(await stage(page, ['sheep', 'pig', 'haggis'])));
  log('wool', JSON.stringify(await page.evaluate(() => window.__stage.map(a => a.__wool))));
  for (let i = 0; i < 3; i++) { await pin(page, i, 4, 0); await page.waitForTimeout(1500);
    for (const yd of [90, 35, 0, -60, 180]) { const r = await close(page, i, yd, 1.25, 0.3); await saveUrl(r.url, `${OUT}/${['sheep', 'pig', 'haggis'][i]}-${yd}.jpg`); log(i, yd, JSON.stringify(r.stats)); } }
  log('errs', JSON.stringify(errs.slice(0, 5)));
} catch (e) { log('FATAL', String(e && e.stack || e)); }
await browser.close();
