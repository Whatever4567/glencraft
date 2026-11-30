/* ===================== GLX-PICKTUNE (v1.2.216): Choose a game menu tune =====================
   The player's original instrumental menu track (music/menu/choose_a_game.ogg) plays only
   on the Choose a game screen (#scr-pick). It does not play the Glencraft soundtrack or
   the GTA loading theme (Firth in Grey) there. The tune stops immediately when Glencraft
   or GlenTheftAuto is picked. The file is looped with a short crossfade so the hard cut
   at the end does not pop; the track itself is not remixed.
   Off: window.__noGTA1524 = 1, or window.__noPickTune = 1 (or ?nopicktune).
   Helpers: window.__pickTune. */
(function pickTune(WIN) {
  if (WIN.__noGTA1524) return;
  const qs = (typeof location !== 'undefined' && location.search) || '';
  const off = !!(WIN.__noPickTune || /[?&]nopicktune\b/.test(qs));
  const U = WIN.__pickTune = {
    on: off ? 0 : 1, off: off ? 1 : 0, state: 'idle', err: null,
    ver: '1.2.216', src: 'music/menu/choose_a_game.ogg', a: null
  };
  if (off) {
    U.stop = function () {};
    return;
  }

  const SRC = U.src;
  const XF = 0.22;
  const FADE_IN = 0.28;
  let slots = [null, null];
  let cur = 0;
  let want = 0;
  let fade = { from: 0, to: 0, t0: 0, dur: 0, running: 0, el: null, after: null };
  let gestureBound = 0;
  let xfadeArmed = 0;

  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  function userVol() {
    try {
      if (typeof SET !== 'undefined' && SET && SET.music != null) {
        const v = +SET.music;
        if (v === v && v >= 0) return Math.max(0, Math.min(1, v)) * 0.85;
      }
    } catch (_) {}
    return 0.7;
  }

  function applyVol(el, v) {
    try { if (el) el.volume = Math.max(0, Math.min(1, v * userVol())); } catch (_) {}
  }

  function makeEl(id) {
    const a = document.createElement('audio');
    a.id = id;
    a.setAttribute('data-testid', id === 'pickTuneAudio' ? 'pick-tune-audio' : 'pick-tune-audio-b');
    a.preload = 'auto';
    a.loop = false;
    a.playsInline = true;
    a.setAttribute('playsinline', '');
    a.setAttribute('webkit-playsinline', '');
    a.volume = 0;
    a.src = SRC;
    a.style.display = 'none';
    try { (document.body || document.documentElement).appendChild(a); } catch (_) {}
    a.addEventListener('error', () => { if (!U.err) U.err = 'audio error'; U.state = 'error'; });
    return a;
  }

  function ensure() {
    if (!slots[0]) {
      slots[0] = makeEl('pickTuneAudio');
      slots[1] = makeEl('pickTuneAudioB');
      U.a = slots[0];
    }
    return slots[0];
  }

  function tryPlay(el) {
    if (!el) return;
    try {
      const p = el.play();
      if (p && p.catch) p.catch(() => { U.state = 'blocked'; });
    } catch (_) { U.state = 'blocked'; }
  }

  function startFade(el, to, dur, after) {
    let from = 0;
    try { from = el.volume / Math.max(0.001, userVol()); } catch (_) {}
    if (!(from > 0)) from = 0;
    fade = { from: from, to: to, t0: now(), dur: Math.max(0.04, dur), running: 1, el: el, after: after || null };
  }

  function tickFade() {
    if (!fade.running || !fade.el) return;
    const u = Math.min(1, (now() - fade.t0) / (fade.dur * 1000));
    applyVol(fade.el, fade.from + (fade.to - fade.from) * u);
    if (u >= 1) {
      fade.running = 0;
      const after = fade.after;
      fade.after = null;
      if (fade.to <= 0.001) {
        try { fade.el.pause(); } catch (_) {}
        applyVol(fade.el, 0);
      }
      if (after) try { after(); } catch (_) {}
    }
  }

  function pickOn() {
    try {
      const el = document.getElementById('scr-pick');
      return !!(el && el.classList && el.classList.contains('on'));
    } catch (_) { return false; }
  }

  function silenceOthers() {
    try { if (typeof fadeMusic === 'function') fadeMusic(); } catch (_) {}
    try {
      const L = WIN.__gtaLoadOst;
      if (L && typeof L.stop === 'function' && L.state && L.state !== 'idle') L.stop(true);
    } catch (_) {}
    try {
      const S = WIN.__sandNightOst;
      if (S && typeof S.stop === 'function' && (S.where === 'pick' || (S.state && S.state !== 'idle' && pickOn()))) {
        if (!S.holdsDesert) S.stop(true);
      }
    } catch (_) {}
  }

  function stopNow() {
    want = 0;
    xfadeArmed = 0;
    fade.running = 0;
    fade.after = null;
    U.state = 'idle';
    slots.forEach((el) => {
      if (!el) return;
      try { el.pause(); el.currentTime = 0; } catch (_) {}
      applyVol(el, 0);
    });
  }

  function begin() {
    if (!pickOn()) return;
    ensure();
    silenceOthers();
    want = 1;
    xfadeArmed = 0;
    cur = 0;
    const el = slots[0], other = slots[1];
    try { if (other) { other.pause(); other.currentTime = 0; applyVol(other, 0); } } catch (_) {}
    try { el.currentTime = 0; } catch (_) {}
    applyVol(el, 0);
    U.state = 'playing';
    tryPlay(el);
    startFade(el, 1, FADE_IN, null);
  }

  function tickLoop() {
    if (!want || !pickOn()) return;
    const el = slots[cur];
    if (!el) return;
    let dur = 0, t = 0;
    try { dur = el.duration; t = el.currentTime; } catch (_) {}
    if (!(dur > 1) || !isFinite(dur)) return;
    if (xfadeArmed) return;
    if (t >= dur - XF) {
      xfadeArmed = 1;
      const next = 1 - cur;
      const nxt = slots[next];
      try { nxt.currentTime = 0; } catch (_) {}
      applyVol(nxt, 0);
      tryPlay(nxt);
      startFade(nxt, 1, XF, null);
      const leaving = el;
      const done = function () {
        try { leaving.pause(); leaving.currentTime = 0; } catch (_) {}
        applyVol(leaving, 0);
        cur = next;
        xfadeArmed = 0;
        U.a = slots[cur];
      };
      // fade out the ending copy in parallel
      const from = 1;
      const t0 = now();
      const par = function step() {
        if (!want) return;
        const u = Math.min(1, (now() - t0) / (XF * 1000));
        applyVol(leaving, from * (1 - u));
        if (u >= 1) done();
        else {
          try { requestAnimationFrame(step); } catch (_) { setTimeout(step, 16); }
        }
      };
      try { requestAnimationFrame(par); } catch (_) { setTimeout(par, 16); }
    }
  }

  function sync() {
    if (WIN.__noGTA1524) { stopNow(); return; }
    if (pickOn()) {
      silenceOthers();
      if (!want || U.state === 'idle' || U.state === 'blocked') begin();
      else if (want) {
        const el = slots[cur];
        try { if (el && el.paused) tryPlay(el); } catch (_) {}
      }
    } else if (want || U.state === 'playing') {
      stopNow();
    }
  }

  function bindClicks() {
    ['gtaPickGlen', 'gtaPickGta'].forEach((id) => {
      const b = document.getElementById(id);
      if (!b || b.__pickTune) return;
      b.__pickTune = 1;
      const stop = () => { try { stopNow(); } catch (_) {} };
      b.addEventListener('pointerdown', stop, true);
      b.addEventListener('click', stop, true);
    });
  }

  function bindGesture() {
    if (gestureBound || typeof document === 'undefined') return;
    gestureBound = 1;
    const go = () => { try { if (want && slots[cur] && slots[cur].paused) tryPlay(slots[cur]); } catch (_) {} };
    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) => {
      try { document.addEventListener(ev, go, { passive: true, capture: true }); } catch (_) {}
    });
  }

  function hookShowScreen() {
    if (typeof showScreen !== 'function' || showScreen.__pickTune) return false;
    const orig = showScreen;
    const wrapped = function (name) {
      if (name && name !== 'pick') try { stopNow(); } catch (_) {}
      const r = orig.apply(this, arguments);
      try { sync(); } catch (e) { if (!U.err) U.err = String(e); }
      return r;
    };
    wrapped.__pickTune = 1;
    try { if (orig.__gta1524) wrapped.__gta1524 = orig.__gta1524; } catch (_) {}
    try { if (orig.__gtaLoadOst) wrapped.__gtaLoadOst = orig.__gtaLoadOst; } catch (_) {}
    try { if (orig.__sandNightOst) wrapped.__sandNightOst = orig.__sandNightOst; } catch (_) {}
    try { WIN.showScreen = wrapped; } catch (_) {}
    try { showScreen = wrapped; } catch (_) {}
    return true;
  }

  bindGesture();
  try {
    setInterval(function () {
      hookShowScreen();
      bindClicks();
      tickFade();
      tickLoop();
      sync();
    }, 80);
  } catch (e) { U.err = String(e); }

  U.start = begin;
  U.stop = stopNow;
  U.sync = sync;
})(typeof window !== 'undefined' ? window : this);
