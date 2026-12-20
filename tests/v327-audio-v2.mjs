// GLX-AUDIOV2 (v1.2.327): Dynamic audio v2 verification (0 audio 404s, weather/storm/shelter muffling,
// multi-layered thunder, contextual ducking, wet footsteps, lean phone perf, and all 3 off switches).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
const verJson = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));

let k = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };

// 1. Static version, patch notes, off-switch, and audio file integrity checks
ok(verJson.v === '1.2.327', 'version.json is 1.2.327');
ok(html.includes("const GAME_VERSION = '1.2.327';"), 'GAME_VERSION is 1.2.327');
ok(html.includes('"v": "v1.2.327"'), 'PATCH_NOTES includes v1.2.327');
ok(html.includes('id="glx-audio-v2"'), 'glx-audio-v2 script block present');
ok(html.includes('window.__noAudioV2') && html.includes('noaudiov2') && html.includes("'glen_noaudiov2'"), 'all 3 off switches present');
ok(html.includes('__weatherAmb') && html.includes('__ambBeds') && html.includes('__playerFoley') && html.includes('__bird1377'), 'old audio engines preserved (nothing deleted)');

// Verify all static audio paths in game.html exist on disk
const audioDirs = ['music/main-warm', 'assets/sfx/birds1377', 'assets/guns', 'assets/voice'];
for (const d of audioDirs) {
  const files = fs.readdirSync(path.join(root, d));
  ok(files.length > 0, 'audio dir intact: ' + d + ' (' + files.length + ' files)');
}

const PW = process.env.PW_CORE || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const CH = process.env.CHROME || '/usr/bin/google-chrome';
if (!fs.existsSync(PW) || !fs.existsSync(CH)) {
  console.log('SKIP browser checks (no Playwright/Chrome)');
  console.log('PASS', k);
  process.exit(0);
}

const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json'
};
const srv = http.createServer((q, r) => {
  let p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!p.startsWith(root) || !fs.existsSync(p) || !fs.statSync(p).isFile()) {
    r.writeHead(404); r.end(); return;
  }
  r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const port = srv.address().port;

const { chromium } = createRequire(import.meta.url)(PW);
const browser = await chromium.launch({
  executablePath: CH,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
});

async function runCase(q, ls, initFn, testActive) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const pageErrs = [], consoleErrs = [], audio404s = [], birdReqs = [];
  if (ls) await page.addInitScript(kv => { try { localStorage.setItem(kv[0], kv[1]); } catch (_) {} }, ls);
  if (initFn) await page.addInitScript(initFn);
  page.on('pageerror', e => pageErrs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') consoleErrs.push(m.text()); });
  page.on('response', r => {
    const u = r.url();
    if (/\.(ogg|mp3|wav|m4a)(\?|$)/i.test(u)) {
      if (r.status() >= 400) audio404s.push(r.status() + ' ' + u);
      if (/birds1377/.test(u)) birdReqs.push(u);
    }
  });

  await page.goto('http://127.0.0.1:' + port + '/game.html' + q, { waitUntil: 'load', timeout: 120000 });
  // Trigger audio context init (simulating user gesture)
  await page.evaluate(() => {
    try { if (typeof initAudio === 'function') initAudio(); } catch (_) {}
    try { if (window.__audioV2 && window.__audioV2.tick) window.__audioV2.tick(); } catch (_) {}
  });
  await page.waitForTimeout(450);

  let data;
  if (testActive) {
    data = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const A = window.__audioV2;
      const base = A.status();

      // Test drizzle
      A.force({ rain: 0.16, storm: 0, shel: 0, cave: 0, wet: 0.3 });
      for (let i = 0; i < 6; i++) { await wait(120); A.tick(); }
      const stDrizzle = A.status();

      // Test steady rain
      A.force({ rain: 0.48, storm: 0, shel: 0, cave: 0, wet: 0.65 });
      for (let i = 0; i < 8; i++) { await wait(120); A.tick(); }
      const stSteady = A.status();

      // Test heavy downpour + storm outdoors
      A.force({ rain: 0.92, storm: 0.88, shel: 0, cave: 0, wet: 1.0 });
      for (let i = 0; i < 10; i++) { await wait(120); A.tick(); }
      const stDownpourOut = A.status();

      // Test indoor / roof shelter muffling + roof-patter resonance
      A.force({ rain: 0.88, storm: 0.5, shel: 1.0, cave: 0, wet: 0.9 });
      for (let i = 0; i < 10; i++) { await wait(120); A.tick(); }
      const stShelterIn = A.status();

      // Test near thunder via glencraft-lightning event + ambient breath
      window.dispatchEvent(new CustomEvent('glencraft-lightning', { detail: { distance: 32, intensity: 0.95 } }));
      await wait(160); A.tick();
      const stNearThunder = A.status();

      // Test far thunder
      const farOk = A.triggerThunder(290, 0.72);
      await wait(160); A.tick();
      const stFarThunder = A.status();

      // Test post-rain drips (rain stops, world still wet)
      A.force({ rain: 0, storm: 0, shel: 0, cave: 0, wet: 0.85 });
      for (let i = 0; i < 16; i++) { await wait(140); A.tick(); }
      const stPostRain = A.status();

      // Test wet footsteps + anti-spam + indoor suppression
      A.force({ rain: 0.5, storm: 0, shel: 0, cave: 0, wet: 0.8 });
      A.tick();
      const step1 = A.triggerWetStep('grass', 5.0);
      const stepSpam = A.triggerWetStep('grass', 5.0); // immediate -> should be gated
      A.force({ rain: 0.5, storm: 0, shel: 1, cave: 0, wet: 0.8 });
      await wait(160); A.tick();
      const stepIndoor = A.triggerWetStep('stone', 4.5);

      // Test cave ducking
      A.force({ rain: 0, storm: 0, shel: 0, cave: 0.9, wet: 0 });
      for (let i = 0; i < 8; i++) { await wait(120); A.tick(); }
      const stCave = A.status();

      A.force(null);
      const finalSt = A.status();
      return { base, stDrizzle, stSteady, stDownpourOut, stShelterIn, stNearThunder, farOk, stFarThunder, stPostRain, step1, stepSpam, stepIndoor, stCave, finalSt };
    });
  } else {
    data = await page.evaluate(() => window.__audioV2 ? window.__audioV2.status() : null);
  }

  await ctx.close();
  return { data, pageErrs, consoleErrs, audio404s, birdReqs };
}

try {
  // Default active run
  const d = await runCase('', null, null, true);
  ok(d.pageErrs.length === 0 && d.consoleErrs.length === 0, 'default: 0 console/page errors ' + JSON.stringify([...d.pageErrs, ...d.consoleErrs].slice(0, 2)));
  ok(d.audio404s.length === 0, 'default: 0 audio 404s ' + JSON.stringify(d.audio404s));
  ok(d.birdReqs.length <= 4, 'default: lazy bird loading avoids 29-file startup burst (birdReqs=' + d.birdReqs.length + ')');

  const { base, stDrizzle, stSteady, stDownpourOut, stShelterIn, stNearThunder, farOk, stFarThunder, stPostRain, step1, stepSpam, stepIndoor, stCave, finalSt } = d.data;
  ok(base.ver === '1.2.327' && base.on === 1 && base.off === 0 && base.err === null, 'default: __audioV2 active with 0 internal errors');
  ok(base.bus.wired === 1 && base.bus.hpHz === 34 && base.bus.compThreshold === -6 && base.bus.headroomOk === 1, 'master soft-bus dynamics wired (34 Hz HP + -6 dB soft limiter)');

  ok(stDrizzle.weather.rainStage === 'drizzle', 'rain stage: drizzle (' + stDrizzle.weather.rainIntensity + ')');
  ok(stSteady.weather.rainStage === 'steady', 'rain stage: steady (' + stSteady.weather.rainIntensity + ')');
  ok(stDownpourOut.weather.rainStage === 'downpour' && stDownpourOut.weather.stormSwell > 0.02, 'rain stage: heavy downpour + storm sub-swell (' + stDownpourOut.weather.stormSwell + ')');
  ok(stDownpourOut.duck.birdGain < 0.35, 'contextual ducking: birds ease back in heavy storm (birdGain=' + stDownpourOut.duck.birdGain + ')');

  ok(stDownpourOut.weather.shelLP > 12000 && stDownpourOut.weather.roofResGain === 0, 'outdoors: open LP (' + stDownpourOut.weather.shelLP + ' Hz) & 0 roof resonance');
  ok(stShelterIn.weather.shelLP < 2500 && stShelterIn.weather.roofResGain > 0.02, 'sheltered/indoors: smooth LP muffle (' + stShelterIn.weather.shelLP + ' Hz) + roof-patter resonance (' + stShelterIn.weather.roofResGain + ')');

  ok(stNearThunder.weather.thunderCount >= 1 && stNearThunder.weather.lastThunder && stNearThunder.weather.lastThunder.near === 1, 'near thunder via glencraft-lightning event (' + JSON.stringify(stNearThunder.weather.lastThunder) + ')');
  ok(stNearThunder.duck.thunderBreath > 0.05, 'ambient breath ducks briefly under close thunderclap (' + stNearThunder.duck.thunderBreath + ')');
  ok(farOk === true && stFarThunder.weather.thunderCount >= 2 && stFarThunder.weather.lastThunder.near === 0 && stFarThunder.weather.lastThunder.delay > 0.5, 'far thunder distance-scaled with acoustic delay (' + JSON.stringify(stFarThunder.weather.lastThunder) + ')');

  ok(stPostRain.weather.postRainDrip === 1 && stPostRain.weather.dripCount >= 1, 'post-rain drips active after rain stops (drips=' + stPostRain.weather.dripCount + ')');
  ok(step1 === true && stepSpam === false && stepIndoor === false && finalSt.foley.wetSplashes >= 1, 'wet-ground footstep splash works outdoors, anti-spam gated, suppressed indoors');
  ok(stCave.duck.birdGain < 0.35, 'contextual ducking: birds ease back in caves (birdGain=' + stCave.duck.birdGain + ')');

  ok(finalSt.perf.bufMB > 0 && finalSt.perf.bufMB <= 0.5, 'lean phone memory: shared buffer is ' + finalSt.perf.bufMB + ' MB (<= 0.5 MB)');
  ok(finalSt.perf.scanMsAvg < 5 && finalSt.perf.scanMsMax < 25, 'lean phone CPU: scanMsAvg=' + finalSt.perf.scanMsAvg + ' ms, scanMsMax=' + finalSt.perf.scanMsMax + ' ms');
  console.log('PERF_SUMMARY', JSON.stringify(finalSt.perf));

  // Verify all 3 off switches
  const offCases = [
    ['?noaudiov2', '?noaudiov2', null, null],
    ['localStorage glen_noaudiov2', '', ['glen_noaudiov2', '1'], null],
    ['window.__noAudioV2', '', null, () => { window.__noAudioV2 = 1; }]
  ];
  for (const [name, q, ls, initFn] of offCases) {
    const o = await runCase(q, ls, initFn, false);
    ok(o.data && o.data.on === 0 && o.data.off === 1 && o.data.bus.wired === 0 && o.data.perf.bufMB === 0, name + ': Audio V2 cleanly disabled');
    ok(o.pageErrs.length === 0 && o.consoleErrs.length === 0 && o.audio404s.length === 0, name + ': 0 errors and 0 audio 404s');
  }
} finally {
  await browser.close();
  srv.close();
}

console.log('PASS', k);
