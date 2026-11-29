// v5 rain realism shots. TAG=v5-before or v5-after. Stays below the snow line (Y < SEA+30). Waits ~30s of rain so the 15s storm ramp can finish.
export default async function ({page, setup, outDir}) {
  const TAG = process.env.TAG || 'v5';
  const log = (...a) => console.log('LAB', ...a);
  const SEA0 = await page.evaluate(() => (typeof SEA === 'number' ? SEA : 41));
  const snowY = SEA0 + 30;
  log('SEA', SEA0, 'snowY', snowY, 'ver', await page.evaluate(() => GAME_VERSION));

  await page.evaluate(() => {
    try { flying = false; if (MODE) { MODE.fly = false; MODE.noDamage = true; } camMode = 0; } catch (_) {}
    try { const h = document.getElementById('hotbar'); if (h) h.style.display = 'none'; } catch (_) {}
    try { if (held) held.visible = false; } catch (_) {}
  });

  const spot = (cx, cz, rad, want) => page.evaluate(({cx, cz, rad, want, snowY, SEA0}) => {
    const S = want === 'stone'
      ? new Set([T.STONE, T.COBBLE, T.STONEBRICK, T.MOSSYBRICK, T.BRICK, T.DARKSTONE, T.COBBLESTONE].filter(v => v !== undefined))
      : new Set([T.GRASS, T.DIRT, T.PEAT, T.MUD, T.SAND].filter(v => v !== undefined));
    const top = (x, z) => { for (let y = H - 2; y > 0; y--) { const b = world[(x * H + y) * D + z]; if (b && !(LEAFY && LEAFY[b]) && PLANT[b] !== 1) return [y, b]; } return [0, 0]; };
    let best = null, bestFlat = -1;
    for (let r = 0; r <= rad; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = cx + dx, z = cz + dz; if (x < 3 || z < 3 || x >= W - 3 || z >= D - 3) continue;
      const [y, b] = top(x, z);
      if (!S.has(b) || y + 1 >= snowY || y < SEA0) continue;
      let flat = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const t = top(x + i, z + j); if (t[0] === y && S.has(t[1])) flat++; }
      if (flat >= (want === 'stone' ? 12 : 16) && flat > bestFlat) { bestFlat = flat; best = [x, y + 1, z, b, flat]; if (flat >= 22) return best; }
    }
    return best;
  }, {cx, cz, rad, want, snowY, SEA0});

  const stand = (s, yaw, pitch) => page.evaluate(({s, yaw, pitch, snowY}) => {
    P.x = s[0] + 0.5; P.z = s[2] + 0.5; P.y = Math.min(s[1] + 0.05, snowY - 1.05); P.vy = 0; P.yaw = yaw; P.pitch = pitch;
    try { paused = false; menuOpen = false; flying = false; } catch (_) {}
  }, {s, yaw, pitch, snowY});

  const rainOn = async () => {
    await page.evaluate(() => {
      try { dayClock = CYCLE * 0.3; } catch (_) {}
      try { __c164.force('heavy'); weather.pending = null; weather.dark = Math.max(weather.dark || 0, 0.55); } catch (_) {}
      try { window.__wetHold = 1; if (typeof __setWet === 'function') __setWet(1); } catch (_) {}
      try { if (window.__rain1471 && typeof __rain1471.wet === 'number') __rain1471.wet = Math.max(__rain1471.wet, 0.85); } catch (_) {}
    });
  };

  const info = () => page.evaluate(snowY => {
    const r = window.__rain1440 && __rain1440.info ? __rain1440.info() : null;
    const s = window.__rain1471 && __rain1471.info ? __rain1471.info() : null;
    const v4 = window.__rain1480 && __rain1480.info ? __rain1480.info() : null;
    const v5 = window.__rain1490 && __rain1490.info ? __rain1490.info() : null;
    const pudApi = window.__rainPuddles || null;
    const sky = (typeof skyUniforms !== 'undefined' && skyUniforms && skyUniforms.top) ? [+skyUniforms.top.value.r.toFixed(3), +skyUniforms.top.value.g.toFixed(3), +skyUniforms.top.value.b.toFixed(3)] : null;
    return {
      ver: typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : null,
      w: weather && weather.type, pos: [+P.x.toFixed(1), +P.y.toFixed(1), +P.z.toFixed(1)],
      snowy: !!(window.__snowWx && __snowWx()), snowY, below: P.y < snowY,
      fog: scene.fog && [Math.round(scene.fog.near), Math.round(scene.fog.far), scene.fog.color && '#'+scene.fog.color.getHexString()],
      sky, sky1490: v5 && v5.sky, hook: v5 && v5.hook,
      r, s, v4, v5, pudApi: pudApi && {n: (pudApi.list||[]).length, rev: pudApi.rev, wet: pudApi.wet, level: pudApi.level, hit: pudApi.isPuddle && pudApi.list[0] ? pudApi.isPuddle(pudApi.list[0].x, pudApi.list[0].z) : null},
      pud: window.__rain1440 && __rain1440.puddleAt ? __rain1440.puddleAt().slice(0, 6) : null,
      err: (window.__rain1440 && __rain1440.err) || (window.__rain1471 && __rain1471.err) || (window.__rain1490 && __rain1490.err) || null
    };
  }, snowY);

  const shot = async n => {
    const p = `${outDir}/${TAG}-${n}.png`;
    await page.screenshot({path: p});
    const i = await info();
    log('shot', p, JSON.stringify(i));
    return i;
  };

  const gp = await spot(setup.sp[0], setup.sp[2], 80, 'ground') || await spot(setup.sp[0], setup.sp[2], 140, 'ground');
  log('ground', JSON.stringify(gp));
  if (!gp) throw new Error('no ground spot below snow line');

  await stand(gp, 0.7, -0.18);
  await rainOn();
  await page.waitForTimeout(30000);
  const i0 = await info();
  if (i0.snowy || !i0.below) log('WARN snow-or-high', JSON.stringify(i0));
  await shot('wide');

  await stand(gp, 0.55, -0.28);
  await page.waitForTimeout(2500);
  await shot('drops');

  await stand(gp, 0.6, -0.95);
  await page.waitForTimeout(5000);
  await shot('splashes');

  await stand(gp, 2.0, -0.72);
  await page.waitForTimeout(2000);
  await shot('wet');

  const aim = await page.evaluate(snowY => {
    const L = [];
    try { if (window.__rain1440 && __rain1440.puddleAt) for (const q of __rain1440.puddleAt()) L.push({x:q[0], y:q[1], z:q[2], r:q[3]}); } catch (_) {}
    try { if (window.__rainPuddles && __rainPuddles.list) for (const q of __rainPuddles.list) L.push(q); } catch (_) {}
    let b = null, bd = 1e9;
    for (const q of L) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > 1.2 && d < bd) { bd = d; b = q; } }
    if (!b) return null;
    const dx = b.x - P.x, dz = b.z - P.z, dy = b.y - (P.y + 1.55);
    P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    P.y = Math.min(P.y, snowY - 1.05); P.vy = 0;
    return [{x:+b.x.toFixed(2), y:+b.y.toFixed(2), z:+b.z.toFixed(2), r:b.r}, +bd.toFixed(2), +P.y.toFixed(2)];
  }, snowY);
  log('aim', JSON.stringify(aim));
  if (!aim) { await stand(gp, 2.1, -0.85); }
  await page.waitForTimeout(3000);
  await shot('puddles');

  // stone floor if a castle is in reach and below the snow line
  let st = null;
  const cs = (setup.castles && setup.castles.length) ? setup.castles : [];
  for (const c of cs) { st = await spot(c[1], c[2], 60, 'stone'); if (st) break; }
  if (!st) st = await spot(setup.sp[0], setup.sp[2], 100, 'stone');
  log('stone', JSON.stringify(st));
  if (st) {
    await stand(st, 0.6, -0.2); await rainOn(); await page.waitForTimeout(8000); await shot('castle-wide');
    await stand(st, 0.6, -0.95); await page.waitForTimeout(4000); await shot('castle-splashes');
  }
}
