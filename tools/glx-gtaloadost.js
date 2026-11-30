/* ===================== GLX-GTALOADOST (v1.2.211): original loading theme for GlenTheftAuto =====================
   One original cinematic piece, "Firth in Grey", plays on the GlenTheftAuto loading screen
   (#scr-gta-load) while the Clydebank–Glasgow city is built. It fades out when loading
   finishes and the city starts. No in-car radio in this version.
   The Glencraft main soundtrack plays only in Glencraft. It is silent on the
   choose-a-game screen and in every GlenTheftAuto screen (play menu, loading,
   city, and pause). It comes back when the player switches to Glencraft.
   Off: window.__noGtaLoadOst = 1 (or ?nogtaloadost). That silences this theme only;
   the duck of the main soundtrack in GlenTheftAuto still applies.
   Helpers: window.__gtaLoadOst. */
(function gtaLoadOst(WIN) {
  const qsOff = typeof location !== 'undefined' && /[?&]nogtaloadost\b/.test(location.search);
  const off = !!(WIN.__noGtaLoadOst || qsOff);
  const U = WIN.__gtaLoadOst = {
    on: off ? 0 : 1, off: off ? 1 : 0, duck: 0, state: 'idle',
    err: null, ver: '1.2.211', src: 'music/gta/firth_in_grey.ogg', a: null
  };
  // Duck hook stays available even when the theme itself is off, so the main OST
  // does not play over GlenTheftAuto.
  function gtaContext() {
    try {
      const G = WIN.__gta1524;
      if (G && (G.choice === 'gta' || G.active || G.paused)) return 1;
    } catch (_) {}
    try {
      const name = U.screen;
      if (name === 'pick' || name === 'gta' || name === 'gta-load') return 1;
    } catch (_) {}
    try {
      const on = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains('on')); };
      if (on('scr-pick') || on('scr-gta') || on('scr-gta-load')) return 1;
      const pz = document.getElementById('gtaPause');
      if (pz && pz.classList.contains('on')) return 1;
      if (document.body && document.body.classList.contains('gta1524')) return 1;
    } catch (_) {}
    return 0;
  }
  U.shouldDuck = function () {
    try { if (gtaContext()) return 1; } catch (_) {}
    return U.duck || 0;
  };
  if (off) return;

  const SRC = U.src;
  const FADE_IN = 0.45;
  const FADE_OUT = 2.0;
  let audio = null;
  let want = 0;
  let fade = { from: 0, to: 0, t0: 0, dur: 0, running: 0 };
  let gestureBound = 0;
  let hookTries = 0;
  let lastScreen = '';

  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  function userVol() {
    try {
      if (typeof SET !== 'undefined' && SET && SET.music != null) {
        const v = +SET.music;
        if (v === v && v >= 0) return Math.max(0, Math.min(1, v)) * 0.85;
      }
    } catch (_) {}
    return 0.6;
  }

  function ensureAudio() {
    if (audio) return audio;
    const a = document.createElement('audio');
    a.id = 'gtaLoadOstAudio';
    a.setAttribute('data-testid', 'gta-load-ost-audio');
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
    if (off) return;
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
    if (!audio && !want) { U.state = 'idle'; return; }
    want = 0;
    U.state = 'fading';
    startFade(0, quick ? 0.35 : FADE_OUT);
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

  function loadScreenOn() {
    try {
      const el = document.getElementById('scr-gta-load');
      return !!(el && el.classList && el.classList.contains('on'));
    } catch (_) { return false; }
  }

  function sync(name) {
    let G = null;
    try { G = WIN.__gta1524; } catch (_) {}
    const onLoad = (name === 'gta-load') || loadScreenOn();
    let onGtaMenu = (name === 'gta');
    try {
      const m = document.getElementById('scr-gta');
      const pz = document.getElementById('gtaPause');
      if (m && m.classList.contains('on')) onGtaMenu = 1;
      if (pz && pz.classList.contains('on')) onGtaMenu = 1;
    } catch (_) {}
    const inGta = !!(G && (G.choice === 'gta' || G.active));
    U.duck = (inGta || gtaContext()) ? 1 : 0;
    if (name === 'gta' || onLoad || (inGta && !onLoad && name !== 'gta-load')) preload();
    if (onLoad || onGtaMenu) {
      if (!want || U.state === 'idle' || U.state === 'fading' || U.state === 'blocked') startTheme();
    } else if (want || (audio && !audio.paused) || U.state === 'playing') {
      stopTheme(false);
    }
  }

  function hookShowScreen() {
    if (typeof showScreen !== 'function' || showScreen.__gtaLoadOst) return false;
    const orig = showScreen;
    const wrapped = function (name) {
      const r = orig.apply(this, arguments);
      try {
        lastScreen = name;
        U.screen = name;
        sync(name);
      } catch (e) { if (!U.err) U.err = String(e); }
      return r;
    };
    wrapped.__gtaLoadOst = 1;
    // Keep the GlenTheftAuto hook marker so catchTitleIfWaiting still sees it.
    try { if (orig.__gta1524) wrapped.__gta1524 = orig.__gta1524; } catch (_) {}
    try { WIN.showScreen = wrapped; } catch (_) {}
    try { showScreen = wrapped; } catch (_) {}
    return !!(WIN.showScreen && WIN.showScreen.__gtaLoadOst);
  }

  function hookStart() {
    try {
      const G = WIN.__gta1524;
      if (!G || typeof G.start !== 'function' || G.start.__gtaLoadOst) return false;
      const orig = G.start;
      const wrapped = function () {
        try { U.duck = 1; startTheme(); } catch (_) {}
        return orig.apply(this, arguments);
      };
      wrapped.__gtaLoadOst = 1;
      G.start = wrapped;
      return true;
    } catch (_) { return false; }
  }

  bindGesture();
  try { document.addEventListener('visibilitychange', onVis); } catch (_) {}
  try { setInterval(function () {
    tickFade();
    hookShowScreen();
    hookStart();
    hookTries++;
    // Catch load-screen changes even if a later wrap replaced showScreen.
    U.duck = gtaContext() ? 1 : 0;
    if (loadScreenOn()) {
      if (!want || (audio && audio.paused && U.state !== 'blocked')) startTheme();
    } else {
      let onMenu = lastScreen === 'gta';
      try {
        const m = document.getElementById('scr-gta');
        const pz = document.getElementById('gtaPause');
        if ((m && m.classList.contains('on')) || (pz && pz.classList.contains('on'))) onMenu = 1;
      } catch (_) {}
      if (onMenu) {
        if (!want || (audio && audio.paused && U.state !== 'blocked')) startTheme();
      } else if (want && lastScreen !== 'gta-load') {
        let G = null;
        try { G = WIN.__gta1524; } catch (_) {}
        if (G && G.active && !loadScreenOn()) stopTheme(false);
        else if (!gtaContext() || (G && G.active)) {
          if (G && G.active && !loadScreenOn()) stopTheme(false);
          else if (!gtaContext()) stopTheme(false);
        }
      }
    }
  }, 200); } catch (e) { U.err = String(e); }

  U.start = startTheme;
  U.stop = stopTheme;
  U.preload = preload;
  U.sync = sync;
})(typeof window !== 'undefined' ? window : this);
