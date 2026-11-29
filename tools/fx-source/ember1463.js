/* ===================== GLX-EMBER1463 (v1.2.168): small rising embers from lit torches.
   Does not change the flame sprites, the flicker, or the torch point lights.
   Embers rise with buoyancy, a little turbulence, flicker, and an eased fade.
   Fewer on phones, Fast graphics and Performance mode. Off: window.__noEmber1463 = 1
   before load, or localStorage glen_ember1463 = 'off'. ===================== */
(function ember1463(WIN) {
  const U = WIN.__ember1463 = {err: null, on: 0, cap: 0, live: 0, emit: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 300); };
  try {
    if (WIN.__noEmber1463 || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_ember1463') === 'off')) {
      U.off = 1; return;
    }
  } catch (_) {}
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') { U.err = 'missing scene'; return; }

  const PH = (typeof touchMode !== 'undefined' && touchMode) || (typeof QUALITY !== 'undefined' && QUALITY === 'phone');
  const FAST = (typeof PERF !== 'undefined' && PERF) || (typeof GFX !== 'undefined' && GFX === 'fast');
  const CAP = FAST ? (PH ? 10 : 16) : (PH ? 24 : 48);
  U.cap = CAP;

  let tex = null;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,250,210,1)');
    gr.addColorStop(0.28, 'rgba(255,180,60,0.95)');
    gr.addColorStop(0.55, 'rgba(255,90,20,0.55)');
    gr.addColorStop(1, 'rgba(80,10,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    tex = new THREE.CanvasTexture(c);
  } catch (e) { ERR('tex', e); }

  const tmp = new THREE.Vector3();
  const pool = [];
  const live = U.list = [];
  function make() {
    const mat = new THREE.SpriteMaterial({
      map: tex, color: 0xffc878, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: true
    });
    mat.userData = {e1463: 1};
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.07, 0.07, 1);
    sp.frustumCulled = false;
    sp.renderOrder = 5;
    scene.add(sp);
    return {m: sp, mat: mat, vx: 0, vy: 0, vz: 0, life: 0, max: 0, age: 0, ph: 0, flick: 0, size: 0.1};
  }
  function acquire() {
    const s = pool.pop();
    if (s) { s.m.visible = true; return s; }
    return make();
  }
  function recyc(s) {
    s.m.visible = false;
    s.mat.opacity = 0;
    s.life = 0;
    pool.push(s);
  }

  function heldPos(out) {
    try {
      if (typeof T === 'undefined' || typeof selId === 'undefined' || selId !== T.TORCH) return false;
      if (WIN.__uw) return false;
      if (typeof handLight !== 'undefined' && handLight && handLight.intensity > 0.04) {
        handLight.getWorldPosition(out);
        if (out.lengthSq() > 0.0001) return true;
      }
      if (typeof camera === 'undefined') return false;
      let dx = 0, dy = 0, dz = 1;
      try { if (typeof lookDir === 'function') { const d = lookDir(); dx = d[0]; dy = d[1] || 0; dz = d[2]; } } catch (_) {}
      out.set(camera.position.x + dx * 0.42, camera.position.y - 0.22 + dy * 0.2, camera.position.z + dz * 0.42);
      return true;
    } catch (_) { return false; }
  }

  const SRCX = new Float32Array(12), SRCY = new Float32Array(12), SRCZ = new Float32Array(12);
  let nSrc = 0, scanT = 0, emitAcc = 0;

  function scan() {
    nSrc = 0;
    if (heldPos(tmp) && nSrc < 12) {
      SRCX[nSrc] = tmp.x; SRCY[nSrc] = tmp.y + 0.04; SRCZ[nSrc] = tmp.z; nSrc++;
    }
    try {
      if (typeof torchLights !== 'undefined' && torchLights && torchLights.length) {
        for (let i = 0; i < torchLights.length && nSrc < 12; i++) {
          const l = torchLights[i];
          if (!l || l.intensity < 0.05) continue;
          if (l.userData && l.userData.on === 0) continue;
          const p = l.position;
          SRCX[nSrc] = p.x; SRCY[nSrc] = p.y + 0.22; SRCZ[nSrc] = p.z; nSrc++;
        }
      }
    } catch (_) {}
    U.srcs = nSrc;
  }

  function spawn() {
    if (!nSrc || live.length >= CAP) return;
    const s = acquire();
    const i = (Math.random() * nSrc) | 0;
    const m = s.m;
    m.position.set(SRCX[i] + (Math.random() - 0.5) * 0.08, SRCY[i] + Math.random() * 0.06, SRCZ[i] + (Math.random() - 0.5) * 0.08);
    s.vx = (Math.random() - 0.5) * 0.18;
    s.vz = (Math.random() - 0.5) * 0.18;
    s.vy = 0.35 + Math.random() * 0.35;
    s.max = s.life = 1.05 + Math.random() * 0.85;
    s.age = 0;
    s.ph = Math.random() * 6.283;
    s.flick = 9 + Math.random() * 8;
    s.size = 0.08 + Math.random() * 0.055;
    s.mat.color.setRGB(1, 0.82, 0.42);
    s.mat.opacity = 0;
    m.visible = true;
    m.scale.set(s.size, s.size, 1);
    live.push(s);
    U.emit++;
  }

  function tick(dt) {
    try { if (!started || (typeof paused !== 'undefined' && paused)) { U.live = live.length; return; } } catch (_) {}
    try { if (typeof DIM !== 'undefined' && DIM.cur) return; } catch (_) {}
    dt = dt > 0.1 ? 0.1 : dt;
    if (dt <= 0) return;
    scanT -= dt;
    if (scanT <= 0) { scanT = 0.25; scan(); }
    /* a few embers per nearby flame, fewer on phones */
    const rate = nSrc * (FAST ? 1.1 : (PH ? 1.8 : 2.6));
    emitAcc += dt * rate;
    while (emitAcc >= 1 && live.length < CAP) { emitAcc--; spawn(); }
    if (emitAcc > 3) emitAcc = 3;
    const now = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.001;
    const drag = Math.exp(-1.6 * dt);
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i], m = s.m, pos = m.position;
      s.age += dt;
      s.life -= dt;
      /* upward buoyancy with a soft terminal speed, plus light turbulence */
      s.vy += 1.55 * dt;
      if (s.vy > 0.95) s.vy = 0.95 + (s.vy - 0.95) * 0.4;
      const tw = now * 1.7 + s.ph;
      s.vx += Math.sin(tw * 2.3) * 0.55 * dt;
      s.vz += Math.cos(tw * 1.9 + 0.4) * 0.55 * dt;
      s.vx *= drag; s.vz *= drag;
      pos.x += s.vx * dt;
      pos.y += s.vy * dt;
      pos.z += s.vz * dt;
      /* flicker + eased fade (in at the start, out over the last half) */
      const fl = 0.72 + 0.28 * Math.sin(now * s.flick + s.ph);
      let a = 1;
      if (s.age < 0.08) a = s.age / 0.08;
      else if (s.life < s.max * 0.55) {
        const t = s.life > 0 ? s.life / (s.max * 0.55) : 0;
        a = t * t * (3 - 2 * t);
      }
      s.mat.opacity = a * fl;
      const cool = 1 - a;
      s.mat.color.setRGB(1, 0.82 - 0.45 * cool, 0.42 - 0.36 * cool);
      const sz = s.size * (0.9 + 0.2 * fl) * (0.65 + 0.35 * a);
      m.scale.set(sz, sz * (1.05 + 0.15 * fl), 1);
      if (s.life <= 0) { recyc(s); live.splice(i, 1); }
    }
    U.live = live.length;
  }
  U.tick = tick;

  try {
    const us = updateSky;
    updateSky = function (dt) {
      const r = us.apply(this, arguments);
      try { tick(Math.min(0.1, +dt || 0.016)); } catch (e) { ERR('tick', e); }
      return r;
    };
  } catch (e) { ERR('wrap', e); }
  try { for (let i = 0; i < CAP; i++) recyc(acquire()); } catch (e) { ERR('warm', e); }

  U.on = 1;
})(typeof window !== 'undefined' ? window : this);
