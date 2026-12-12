// Offline renders of GLX-PFOLEY in real Chrome (OfflineAudioContext), plus the old step sounds for A/B. Writes WAVs to /tmp/foley-previews.
import fs from 'node:fs';
const {default: pw} = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const html = fs.readFileSync('/tmp/foley/gc/game.html', 'utf8');
const mod = fs.readFileSync(process.argv[2] || '/tmp/foley/js/glx-playerfoley.js', 'utf8');
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('cut ' + a); return html.slice(i, j); };
const old = cut('function outNode(vol, pan) {', '/* GLX-HOME1224') + '\n' + cut('const REAL_MAT = {', 'const REAL_KINDS');
const OUT = '/tmp/foley-previews'; fs.mkdirSync(OUT, {recursive: true});
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.evaluate(() => { window.__noPlayerFoley = 1; });
await page.addScriptTag({content: mod});
await page.addScriptTag({content: 'var AC, master, noiseBuf; const clamp = (v, a, b) => Math.max(a, Math.min(b, v));\n' + old + '\nwindow.__oldStep = (ctx, t, mat, vol, kind) => { AC = ctx; master = ctx.__m; if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; } const _ct = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "currentTime"); const out = outNode(vol, 0); const m = mat; if (kind === "land") { realMat(t, m, out, 1, 0.6); thump(t, 60, 0.16, 0.55, out); grain(t, 260, 0.7, 0.1, 0.25, out, "lowpass"); } else if (kind === "jump") { realMat(t, m, out, 0.4, 0.22); grain(t + 0.01, 520, 0.6, 0.09, 0.12, out, "lowpass"); grain(t + 0.02, 1800, 0.7, 0.06, 0.04, out); } else realMat(t, m, out, 0.45, 0.32); };'});
const res = await page.evaluate(async () => {
  const U = window.__playerFoley, SR = 48000;
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  async function render(secs, fn) {
    const ctx = new OfflineAudioContext(2, Math.ceil(SR * secs), SR); ctx.__m = ctx.createGain(); ctx.__m.connect(ctx.destination);
    const E = U.Engine(ctx, ctx.__m, {max: 8, rand: rnd}); E.buf = await ctx.decodeAudioData(U.bankBytes());
    fn(E, ctx); const b = await ctx.startRendering();
    return {peak: E.peak, stolen: E.stolen, n: E.n, L: Array.from(b.getChannelData(0)), R: Array.from(b.getChannelData(1))};
  }
  const out = {};
  const surfs = ['grass', 'stone', 'wood', 'sand', 'snow', 'water'];
  for (const s of surfs) out['steps_' + s] = await render(7.2, (E) => { let t = 0.2; for (let i = 0; i < 8; i++, t += 0.43) E.step(s === 'water' ? 'sand' : s, 4.3, i & 1, t, {wade: s === 'water' ? 1 : 0}); t += 0.5; for (let i = 0; i < 10; i++, t += 0.34) E.step(s === 'water' ? 'sand' : s, 5.8, i & 1, t, {wade: s === 'water' ? 1 : 0}); });
  out.cloth_jingle = await render(5, (E) => { let t = 0.2; for (let i = 0; i < 6; i++, t += 0.36) E.play('cloth', t, 0.3, 1, 0, 0); t += 0.4; for (let i = 0; i < 6; i++, t += 0.3) E.play('jingle', t, 0.12, 1, 0, 0); });
  out.jump_land = await render(9, (E) => { let t = 0.3; for (const [s, im, air] of [['grass', 0.45, 0.62], ['stone', 0.45, 0.62], ['wood', 0.2, 0.4], ['sand', 0.7, 0.8], ['snow', 0.45, 0.62], ['stone', 1.0, 1.1]]) { E.jump(s, t, 0.2); E.land(s, im, t + air, {}); t += air + 0.9; } });
  // breathing: 14 s of sprint (exertion builds), then 9 s of recovery, same scheduler as the game loop
  out.breathing = await render(24, (E) => { let ex = 0, nb = 0.2, inh = 0; for (let t = 0; t < 24; t += 0.1) { ex = Math.max(0, Math.min(1, ex + (t < 14 ? 0.1 / 14 : -0.1 / 9))); if (ex > 0.18) { if (!nb || nb < t - 1) nb = t + 0.05; if (nb < t + 0.15) { const per = 1.6 - 0.88 * ex; E.breath(inh, nb, ex); nb += inh ? per * 0.52 : per * 0.48; inh = inh ? 0 : 1; } } else { nb = 0; inh = 0; } } });
  // the walk tour: grass, stone, wood, sand, snow, wading, then a sprint with breathing, a jump and a landing
  out.walk_tour = await render(26, (E) => { let t = 0.3, f = 0; for (const s of ['grass', 'stone', 'wood', 'sand', 'snow', 'water']) { for (let i = 0; i < 6; i++, t += 0.43) E.step(s === 'water' ? 'sand' : s, 4.3, f++ & 1, t, {wade: s === 'water' ? 1 : 0}); t += 0.15; }
    let ex = 0.3, nb = t, inh = 0; const t0 = t; for (; t < t0 + 9; t += 0.34) { E.step('grass', 5.8, f++ & 1, t, {}); ex = Math.min(1, ex + 0.34 / 14); if (t >= nb) { const per = 1.6 - 0.88 * ex; E.breath(inh, t, ex); nb = t + (inh ? per * 0.52 : per * 0.48); inh ^= 1; } }
    E.jump('grass', t, ex); E.land('stone', 0.5, t + 0.62, {}); t += 1.0; for (let i = 0; i < 4; i++, t += 0.43) E.step('stone', 4.3, f++ & 1, t, {}); const t1 = t; for (; t < t1 + 3.5; t += 0.1) { ex = Math.max(0, ex - 0.1 / 9); if (t >= nb && ex > 0.18) { const per = 1.6 - 0.88 * ex; E.breath(inh, t, ex); nb = t + (inh ? per * 0.52 : per * 0.48); inh ^= 1; } } });
  // A/B: the old steps (REAL_MAT) then the new ones, same SFX volume, walk then run
  out.ab_old_vs_new = await render(16, (E, ctx) => { let t = 0.3; for (const m of ['grass', 'stone', 'wood', 'sand']) { for (let i = 0; i < 4; i++, t += 0.43) window.__oldStep(ctx, t, m, i < 2 ? 0.7 : 0.9); t += 0.2; for (let i = 0; i < 4; i++, t += 0.43) E.step(m, i < 2 ? 4.3 : 5.8, i & 1, t, {}); t += 0.5; } });
  // levels: one old step vs one new step per surface (many takes, mean of loudest-50 ms RMS)
  out.lv = {};
  for (const m of ['grass', 'stone', 'wood', 'sand', 'snow']) {
    const a = await render(12, (E, ctx) => { for (let i = 0; i < 20; i++) window.__oldStep(ctx, 0.1 + i * 0.6, m === 'snow' ? 'dirt' : m, 0.7); });
    const b = await render(12, (E) => { for (let i = 0; i < 20; i++) E.step(m, 4.3, i & 1, 0.1 + i * 0.6, {}); });
    const lv = (r) => { const w = 2400, xs = []; for (let i = 0; i < 20; i++) { const o = Math.round((0.1 + i * 0.6) * SR); let best = 0; for (let j = o; j < o + 0.3 * SR; j += 240) { let s = 0; for (let k = j; k < j + w; k++) { const v = (r.L[k] + r.R[k]) / 2; s += v * v; } best = Math.max(best, s / w); } xs.push(10 * Math.log10(best + 1e-12)); } return xs.reduce((p, c) => p + c, 0) / xs.length; };
    out.lv[m] = {old: +lv(a).toFixed(1), neu: +lv(b).toFixed(1)}; }
  out.lvJump = {}; { const a = await render(6, (E, ctx) => { for (let i = 0; i < 5; i++) { window.__oldStep(ctx, 0.1 + i * 1.1, 'grass', 1, 'jump'); window.__oldStep(ctx, 0.7 + i * 1.1, 'grass', 0.6, 'land'); } }); const b = await render(6, (E) => { for (let i = 0; i < 5; i++) { E.jump('grass', 0.1 + i * 1.1, 0.2); E.land('grass', 0.45, 0.7 + i * 1.1, {}); } });
    const pk = r => { let p = 0, s = 0; for (let i = 0; i < r.L.length; i++) { const v = Math.abs(r.L[i]); p = Math.max(p, v); s += r.L[i] * r.L[i]; } return {peak: +(20 * Math.log10(p)).toFixed(1), rms: +(10 * Math.log10(s / r.L.length)).toFixed(1)}; }; out.lvJump = {old: pk(a), neu: pk(b)}; }
  for (const k in out) if (out[k].L) { out[k].L = Float32Array.from(out[k].L); out[k].R = Float32Array.from(out[k].R); }
  // ship as base64 to keep the transfer quick
  const enc = (f) => { const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const ret = {}; for (const k in out) ret[k] = out[k].L ? {peak: out[k].peak, stolen: out[k].stolen, n: out[k].n, L: enc(out[k].L), R: enc(out[k].R)} : out[k]; return ret;
});
await browser.close();
function wav(file, L, R, sr = 48000) { const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4); b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4); } fs.writeFileSync(file, b); }
const dec = s => new Float32Array(new Uint8Array(Buffer.from(s, 'base64')).buffer);
const summary = {};
for (const k in res) { if (res[k].L) { const L = dec(res[k].L), R = dec(res[k].R); wav(OUT + '/' + k + '.wav', L, R); let p = 0; for (const v of L) p = Math.max(p, Math.abs(v)); summary[k] = {peakDb: +(20 * Math.log10(p)).toFixed(1), maxVoices: res[k].peak, stolen: res[k].stolen, voicesPlayed: res[k].n}; } else summary[k] = res[k]; }
console.log(JSON.stringify(summary, null, 1));
fs.writeFileSync(OUT + '/metrics.json', JSON.stringify(summary, null, 1));
