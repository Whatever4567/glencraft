/* ===================== GLX-SANDNIGHTOST (v1.2.214): original night / choose-a-game bed =====================
   One original ambient piece, "Afterheat" (music/sand/afterheat.ogg), plays in two places:
   1) Sand Island / the Egypt sand realm, and the pyramid desert, at night only.
      Daytime sand keeps the existing desert tune (GLX-C258). The main soundtrack
      already waits in this zone; that is unchanged.
   2) The Choose a game screen (#scr-pick), before Glencraft or GlenTheftAuto is chosen.
      It fades out when the player picks Glencraft (the normal Glencraft title / OST takes
      over) or GlenTheftAuto (the GTA menu / Firth in Grey loading theme takes over).
      It does not play on the Glencraft main menu, the GTA loading screen, or in the city.
   Streamed with a single <audio> element. Never decoded into memory.
   Off (night hook): window.__noSandNightOst = 1 (or ?nosandnightost).
   Off (choose-a-game hook): window.__noPickOst = 1 (or ?nopickost).
   Helpers: window.__sandNightOst. */
(function sandNightOst(WIN) {
  const qs = (typeof location !== 'undefined' && location.search) || '';
  const sandOff = !!(WIN.__noSandNightOst || /[?&]nosandnightost\b/.test(qs));
  const pickOff = !!(WIN.__noPickOst || /[?&]nopickost\b/.test(qs));
  const off = !!(sandOff && pickOff);
  const U = WIN.__sandNightOst = {
    on: off ? 0 : 1, off: off ? 1 : 0, sandOff: sandOff ? 1 : 0, pickOff: pickOff ? 1 : 0,
    state: 'idle', err: null, ver: '1.2.214', src: 'music/sand/afterheat.ogg',
    a: null, holdsDesert: 0, where: '', screen: ''
  };
  if (off) return;

  const SRC = U.src;
  const FADE_IN = 1.6;
  const FADE_OUT = 1.4;
  const FADE_OUT_QUICK = 0.85;
  let audio = null;
  let want = 0;
  let fade = { from: 0, to: 0, t0: 0, dur: 0, running: 0 };
  let gestureBound = 0;
  let lastWhere = '';

  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  function userVol() {
    try {
      if (typeof SET !== 'undefined' && SET && SET.music != null) {
        const v = +SET.music;
        if (v === v && v >= 0) return Math.max(0, Math.min(1, v)) * 0.58;
      }
    } catch (_) {}
    return 0.42;
  }

  function ensureAudio() {
    if (audio) return audio;
    const a = document.createElement('audio');
    a.id = 'sandNightOstAudio';
    a.setAttribute('data-testid', 'sand-night-ost-audio');
    a.preload = 'none';
    a.loop = true;
    a.playsInline = true;
    a.setAttribute('playsinline', '');
    a.setAttribute('webkit-playsinline', '');
    a.volume = 0;
    a.src = SRC;
    a.style.display = 'none';
    try { (document.body || document.documentElement).appendChild(a); } catch (_) {}
    a.addEventListener('error', () => { if (!U.err) U.err = 'audio error'; U.state = 'error'; });
    audio = a;
    U.a = a;
    return a;
  }

  function preload() {
    try {
      const a = ensureAudio();
      if (a.preload !== 'auto') {
        a.preload = 'auto';
        try { a.load(); } catch (_) {}
      }
    } catch (e) { if (!U.err) U.err = String(e); }
  }

  function applyVol(v) {
    try { if (audio) audio.volume = Math.max(0, Math.min(1, v * userVol())); } catch (_) {}
  }

  function startFade(to, dur) {
    const a = ensureAudio();
    let from = 0;
    try { from = a.volume / Math.max(0.001, userVol()); } catch (_) {}
    if (!(from > 0)) from = 0;
    fade = { from: from, to: to, t0: now(), dur: Math.max(0.05, dur), running: 1 };
  }

  function tickFade() {
    if (!fade.running) return;
    const u = Math.min(1, (now() - fade.t0) / (fade.dur * 1000));
    const v = fade.from + (fade.to - fade.from) * u;
    applyVol(v);
    if (u >= 1) {
      fade.running = 0;
      if (fade.to <= 0.001) {
        try { if (audio && !audio.paused) audio.pause(); } catch (_) {}
        want = 0;
        U.state = 'idle';
        U.where = '';
        applyVol(0);
      }
    }
  }

  function tryPlay() {
    const a = ensureAudio();
    try {
      const p = a.play();
      if (p && p.catch) p.catch(() => { U.state = 'blocked'; });
    } catch (_) { U.state = 'blocked'; }
  }

  function startTheme() {
    preload();
    want = 1;
    U.state = 'playing';
    const a = ensureAudio();
    try {
      if (a.paused || a.ended) tryPlay();
    } catch (_) {}
    startFade(1, FADE_IN);
  }

  function stopTheme(quick) {
    if (!audio && !want) { U.state = 'idle'; U.where = ''; return; }
    want = 0;
    U.state = 'fading';
    startFade(0, quick ? FADE_OUT_QUICK : FADE_OUT);
  }

  function bindGesture() {
    if (gestureBound || typeof document === 'undefined') return;
    gestureBound = 1;
    const go = () => {
      try { if (want && audio && audio.paused) tryPlay(); } catch (_) {}
    };
    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => {
      try { document.addEventListener(ev, go, { passive: true, capture: true }); } catch (_) {}
    });
  }

  function hiddenTab() {
    try { return document.visibilityState === 'hidden'; } catch (_) { return false; }
  }

  function onVis() {
    try {
      if (hiddenTab()) {
        if (audio && !audio.paused) { try { audio.pause(); } catch (_) {} }
      } else if (want) {
        tryPlay();
      }
    } catch (_) {}
  }

  function pickOn() {
    try {
      const el = document.getElementById('scr-pick');
      return !!(el && el.classList && el.classList.contains('on'));
    } catch (_) { return false; }
  }

  function inGtaWorld() {
    try {
      const G = WIN.__gta1524;
      if (G && (G.choice === 'gta' || G.active || G.paused)) return 1;
    } catch (_) {}
    try {
      if (document.body && document.body.classList.contains('gta1524')) return 1;
    } catch (_) {}
    try {
      const on = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains('on')); };
      if (on('scr-gta') || on('scr-gta-load')) return 1;
      const pz = document.getElementById('gtaPause');
      if (pz && pz.classList.contains('on')) return 1;
    } catch (_) {}
    return 0;
  }

  function inSand() {
    try {
      const D = typeof DIM !== 'undefined' && DIM ? DIM.cur : null;
      if (D === 'egypt') return 1;
    } catch (_) {}
    try {
      if (WIN.__mainOst && WIN.__mainOst.zone === 'sand') return 1;
    } catch (_) {}
    try {
      const c = WIN.__c258;
      if (c && typeof c.inArea === 'function' && c.inArea()) {
        if ((c.sand | 0) >= 3 || c.want || (+c.mix || 0) > 0.05) return 1;
      }
    } catch (_) {}
    return 0;
  }

  function isNightNow() {
    try { if (typeof isNight !== 'undefined' && isNight) return 1; } catch (_) {}
    try { if (typeof daylight === 'number' && daylight < 0.15) return 1; } catch (_) {}
    return 0;
  }

  function worldStarted() {
    try { return typeof started !== 'undefined' && !!started; } catch (_) { return false; }
  }

  function danceOn() {
    try { return !!(WIN.__c259 && WIN.__c259.on); } catch (_) { return false; }
  }

  function sandNightOk() {
    if (sandOff) return 0;
    if (!worldStarted()) return 0;
    if (pickOn()) return 0;
    if (inGtaWorld()) return 0;
    if (danceOn()) return 0;
    return !!(inSand() && isNightNow());
  }

  function wantWhere() {
    if (hiddenTab()) return '';
    if (userVol() < 0.01) return '';
    if (!pickOff && pickOn()) return 'pick';
    if (sandNightOk()) return 'sand';
    return '';
  }

  function updateHolds() {
    U.holdsDesert = sandNightOk() ? 1 : 0;
  }

  function sync(name) {
    if (name) U.screen = name;
    updateHolds();
    const where = wantWhere();
    U.where = where || U.where;
    if (where) {
      lastWhere = where;
      U.where = where;
      preload();
      if (!want || U.state === 'idle' || U.state === 'fading' || U.state === 'blocked') startTheme();
    } else if (want || (audio && !audio.paused) || U.state === 'playing' || U.state === 'fading') {
      const quick = (name === 'gta' || name === 'gta-load' || inGtaWorld());
      if (want || U.state === 'playing' || (audio && !audio.paused)) stopTheme(quick);
    }
  }

  function hookShowScreen() {
    if (typeof showScreen !== 'function' || showScreen.__sandNightOst) return false;
    const orig = showScreen;
    const wrapped = function (name) {
      const r = orig.apply(this, arguments);
      try {
        U.screen = name;
        sync(name);
      } catch (e) { if (!U.err) U.err = String(e); }
      return r;
    };
    wrapped.__sandNightOst = 1;
    try { if (orig.__gta1524) wrapped.__gta1524 = orig.__gta1524; } catch (_) {}
    try { if (orig.__gtaLoadOst) wrapped.__gtaLoadOst = orig.__gtaLoadOst; } catch (_) {}
    try { WIN.showScreen = wrapped; } catch (_) {}
    try { showScreen = wrapped; } catch (_) {}
    return !!(WIN.showScreen && WIN.showScreen.__sandNightOst);
  }

  bindGesture();
  try { document.addEventListener('visibilitychange', onVis); } catch (_) {}
  try {
    setInterval(function () {
      tickFade();
      hookShowScreen();
      updateHolds();
      const where = wantWhere();
      if (where) {
        lastWhere = where;
        U.where = where;
        if (!want || (audio && audio.paused && U.state !== 'blocked')) startTheme();
      } else if (want || U.state === 'playing') {
        const quick = inGtaWorld();
        stopTheme(quick);
      }
    }, 200);
  } catch (e) { U.err = String(e); }

  U.start = startTheme;
  U.stop = stopTheme;
  U.preload = preload;
  U.sync = sync;
  U.wantWhere = wantWhere;
  U.inSand = inSand;
  U.isNightNow = isNightNow;
})(typeof window !== 'undefined' ? window : this);
