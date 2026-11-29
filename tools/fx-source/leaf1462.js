/* ===================== GLX-LEAF1462 (v1.2.168): ambient falling leaf motes near leafy canopies.
   Does not change leaf-block rendering, pine sprigs, heather, or grass. Leaves stay solid.
   Flakes flutter (sine sway + spin), drift with damping, and ease out as they fade.
   Respects Settings > Disable foliage, Fast graphics, Performance mode, and phone caps.
   Off: window.__noLeafFall1462 = 1 before load, or localStorage glen_leaf1462 = 'off'. ===================== */
(function leaf1462(WIN) {
  const U = WIN.__leaf1462 = {err: null, on: 0, cap: 0, live: 0, emit: 0, scans: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 300); };
  try {
    if (WIN.__noLeafFall1462 || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_leaf1462') === 'off')) {
      U.off = 1; return;
    }
  } catch (_) {}
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') { U.err = 'missing scene'; return; }

  const PH = (typeof touchMode !== 'undefined' && touchMode) || (typeof QUALITY !== 'undefined' && QUALITY === 'phone');
  const FAST = (typeof PERF !== 'undefined' && PERF) || (typeof GFX !== 'undefined' && GFX === 'fast');
  /* Fast / Performance: no ambient motes (chop flakes still work via PART1461). Phone Fancy: 20. Otherwise 40. */
  const CAP = FAST ? 0 : (PH ? 20 : 40);
  U.cap = CAP;
  if (!CAP) { U.on = 1; U.skipped = 'fast'; return; }

  const RING = PH ? 16 : 22;
  const RATE = PH ? 1.6 : 2.8; /* flakes per second when trees are nearby */
  let geo = (typeof leafFlakeGeo !== 'undefined' && leafFlakeGeo) ? leafFlakeGeo : null;
  let tex = (typeof leafFlakeTex !== 'undefined' && leafFlakeTex) ? leafFlakeTex : null;
  if (!geo) {
    geo = new THREE.CircleGeometry(0.11, 5);
  }
  if (!tex) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, '#9bd25a'); gr.addColorStop(0.7, '#5f9a34'); gr.addColorStop(1, '#3d6e22');
      g.fillStyle = gr; g.beginPath();
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(32 + Math.cos(a) * 31, 32 + Math.sin(a) * 31); }
      g.fill();
      g.strokeStyle = 'rgba(40,70,20,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 4); g.lineTo(32, 58); g.stroke();
      tex = new THREE.CanvasTexture(c);
    } catch (e) { ERR('tex', e); }
  }
  function makeMat() {
    const m = new THREE.MeshLambertMaterial({
      map: tex || null, color: 0x9ec46a, side: THREE.DoubleSide,
      transparent: true, opacity: 1, alphaTest: 0.05, depthWrite: false
    });
    m.userData = {l1462: 1};
    return m;
  }
  const pool = [];
  const live = U.list = [];
  function acquire() {
    let s = pool.pop();
    if (s) { s.m.visible = true; s.m.scale.set(1, 1, 1); s.mat.opacity = 1; s.mat.color.setHex(0x9ec46a); return s; }
    const mat = makeMat();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return {m: mesh, mat: mat, vx: 0, vy: 0, vz: 0, life: 0, max: 0, age: 0, ph: 0, w1: 0, w2: 0, amp: 0, spinX: 0, spinY: 0, spinZ: 0, term: 0};
  }
  function recyc(s) {
    s.m.visible = false;
    s.mat.opacity = 0;
    s.life = 0;
    pool.push(s);
  }

  /* Preallocated probe slots for canopy samples (no per-scan allocations). */
  const PX = new Float32Array(24), PY = new Float32Array(24), PZ = new Float32Array(24);
  let nSrc = 0, scanT = 0, emitAcc = 0, windA = 0, windX = 0.35, windZ = 0.15;

  function allowed() {
    try { if (typeof SET !== 'undefined' && SET && SET.noFoliage) return false; } catch (_) {}
    try { if (typeof DIM !== 'undefined' && DIM.cur) return false; } catch (_) {}
    try { if (typeof caveK === 'number' && caveK > 0.55) return false; } catch (_) {}
    try { if (!started || (typeof paused !== 'undefined' && paused)) return false; } catch (_) {}
    return true;
  }

  function isLeafAt(x, y, z) {
    try {
      if (typeof getB !== 'function') return false;
      const b = getB(x, y, z);
      if (typeof LEAFY !== 'undefined' && LEAFY[b]) return true;
      if (typeof T !== 'undefined' && (b === T.LEAVES || b === T.BLOSSOM || b === 9 || b === 134)) return true;
    } catch (_) {}
    return false;
  }

  function scan() {
    U.scans++;
    nSrc = 0;
    if (typeof P === 'undefined' || typeof getB !== 'function') return;
    const cx = P.x, cy = P.y, cz = P.z;
    const R = RING;
    const yLo = Math.floor(cy - 4), yHi = Math.floor(cy + 16);
    const consider = (x, z) => {
      if (nSrc >= 24) return;
      for (let y = yHi; y >= yLo; y--) {
        if (isLeafAt(x, y, z) && !isLeafAt(x, y + 1, z)) {
          PX[nSrc] = x + 0.5; PY[nSrc] = y - 0.2; PZ[nSrc] = z + 0.5;
          nSrc++;
          return;
        }
      }
    };
    /* Tight grid first so a tree beside the player is not missed, then a wider ring. */
    const ix = Math.floor(cx), iz = Math.floor(cz);
    for (let dx = -6; dx <= 6 && nSrc < 24; dx += 2) {
      for (let dz = -6; dz <= 6 && nSrc < 24; dz += 2) consider(ix + dx, iz + dz);
    }
    for (let i = 0; i < 24 && nSrc < 24; i++) {
      const a = (i * 2.39996) + (U.scans * 0.17);
      const r = 7 + (i * 17 % R);
      consider(Math.floor(cx + Math.cos(a) * r), Math.floor(cz + Math.sin(a) * r));
    }
    U.srcs = nSrc;
  }

  function spawn() {
    if (!nSrc || live.length >= CAP) return;
    const s = acquire();
    const i = (Math.random() * nSrc) | 0;
    const m = s.m;
    m.position.set(PX[i] + (Math.random() - 0.5) * 0.7, PY[i] + Math.random() * 0.2, PZ[i] + (Math.random() - 0.5) * 0.7);
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    const tint = 0.86 + Math.random() * 0.2;
    s.mat.color.setRGB(0.55 * tint, 0.72 * tint, 0.32 * tint);
    s.mat.opacity = 0;
    s.vx = windX * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 0.5;
    s.vz = windZ * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 0.5;
    s.vy = -0.15 - Math.random() * 0.25;
    s.term = -0.55 - Math.random() * 0.35;
    s.max = s.life = 4.2 + Math.random() * 2.8;
    s.age = 0;
    s.ph = Math.random() * 6.283;
    s.w1 = 2.1 + Math.random() * 1.4;
    s.w2 = 1.5 + Math.random() * 1.2;
    s.amp = 0.45 + Math.random() * 0.4;
    s.spinX = (Math.random() - 0.5) * 2.4;
    s.spinY = 1.2 + Math.random() * 1.8;
    s.spinZ = (Math.random() - 0.5) * 1.8;
    m.visible = true;
    m.scale.setScalar(1.05 + Math.random() * 0.5);
    live.push(s);
    U.emit++;
  }

  function tick(dt) {
    if (!allowed()) {
      if (live.length) { for (let i = live.length - 1; i >= 0; i--) recyc(live[i]); live.length = 0; }
      U.live = 0;
      return;
    }
    dt = dt > 0.1 ? 0.1 : dt;
    if (dt <= 0) return;
    windA += dt * 0.15;
    windX = 0.28 + Math.sin(windA) * 0.22;
    windZ = 0.12 + Math.cos(windA * 0.7) * 0.18;
    scanT -= dt;
    if (scanT <= 0) { scanT = PH ? 0.7 : 0.45; scan(); }
    emitAcc += dt * (nSrc ? RATE * Math.min(1, 0.55 + nSrc / 10) : 0);
    while (emitAcc >= 1 && live.length < CAP) { emitAcc--; spawn(); }
    if (emitAcc > 4) emitAcc = 4;
    const damp = Math.exp(-1.15 * dt);
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i], m = s.m, pos = m.position;
      s.age += dt;
      s.life -= dt;
      s.vx = s.vx * damp + windX * 0.35 * dt;
      s.vz = s.vz * damp + windZ * 0.35 * dt;
      s.vy += -2.15 * dt;
      if (s.vy < s.term) s.vy = s.term;
      /* flutter: two-frequency sway, slightly lifts as the flake banks */
      const swayX = Math.sin(s.age * s.w1 + s.ph) * s.amp;
      const swayZ = Math.cos(s.age * s.w2 + s.ph * 0.8) * s.amp * 0.72;
      const bank = Math.sin(s.age * s.w1 + s.ph);
      s.vy += bank * 0.35 * dt;
      pos.x += (s.vx + swayX) * dt;
      pos.y += s.vy * dt;
      pos.z += (s.vz + swayZ) * dt;
      m.rotation.x += (s.spinX + bank * 0.8) * dt;
      m.rotation.y += s.spinY * dt;
      m.rotation.z += (s.spinZ + Math.cos(s.age * s.w2) * 0.6) * dt;
      /* ease-in at the start, ease-out at the end */
      let a = 1;
      if (s.age < 0.45) { const t = s.age / 0.45; a = t * t * (3 - 2 * t); }
      else if (s.life < 1.35) { const t = s.life > 0 ? s.life / 1.35 : 0; a = t * t * (3 - 2 * t); }
      s.mat.opacity = a;
      /* settle / recycle if we hit ground or finished */
      let dead = s.life <= 0;
      if (!dead && typeof solid === 'function') {
        try {
          const bx = Math.floor(pos.x), by = Math.floor(pos.y), bz = Math.floor(pos.z);
          /* Drift through the canopy; only settle on real ground, not leaf or plant blocks. */
          if (solid(bx, by, bz) && !isLeafAt(bx, by, bz)) {
            let plant = false;
            try { if (typeof PLANT !== 'undefined' && typeof getB === 'function' && PLANT[getB(bx, by, bz)] === 1) plant = true; } catch (_) {}
            if (!plant) {
              pos.y = by + 0.04;
              s.vy = 0; s.vx *= 0.4; s.vz *= 0.4;
              s.life = Math.min(s.life, 0.5);
            }
          }
        } catch (_) {}
      }
      if (dead) { recyc(s); live.splice(i, 1); }
    }
    U.live = live.length;
  }
  U.tick = tick;

  try {
    const us = updateSky;
    updateSky = function (dt) {
      const r = us.apply(this, arguments);
      try { if (U.cap) tick(Math.min(0.1, +dt || 0.016)); } catch (e) { ERR('tick', e); }
      return r;
    };
  } catch (e) { ERR('wrap', e); }
  try { for (let i = 0; i < CAP; i++) recyc(acquire()); } catch (e) { ERR('warm', e); }

  U.on = 1;
})(typeof window !== 'undefined' ? window : this);
