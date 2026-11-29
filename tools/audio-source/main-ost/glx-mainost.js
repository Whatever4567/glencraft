/* GLX-MAINOST (v1.2.161): the Glencraft main soundtrack, Minecraft-style.
   Eleven original songs, each over 10 minutes (music/main/NN_*.ogg, Opus ~96 kbps), shuffled with no immediate
   repeat and a 3-4 minute silence between songs. Song 1 is the extended, re-arranged version of the title-screen
   launch theme (menu_theme, GLX-MENU1377), so the music starts at launch and carries on into the world without
   restarting. It fades out and waits in caves and Agartha (own cave pieces), the Nether (own piece) and the sand
   island / Egypt (GLX-C258 desert tune), then comes back where it left off.
   Streamed with plain <audio> elements (never decoded into memory), one file loaded at a time, nothing preloaded.
   Turn off: window.__noMainOst = 1 before load (or ?nomainost). The old modes (Calm, Classic, Hardcore, Album)
   and the menu theme are untouched when it is off. Launch handover: window.__noMainOstLaunch = 1 keeps the old
   menu theme on the title screen and starts the main soundtrack when the world loads instead. */
(function mainOst(WIN) {
  const U = WIN.__mainOst = {on: 0, off: 0, err: null, zone: 'menu', mood: '', song: null, cave: null, state: 'idle',
    plays: 0, gaps: 0, errors: 0, blocked: 0, bag: [], hist: [], gapLeft: 0, vol: 0, caveVol: 0, fades: 0, launch: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 240); };
  if (WIN.__mainOstOff) {
    U.off = 1;
    try { const b = document.querySelector('#ostSeg [data-ost="main"]'); if (b) b.remove(); } catch (_) {}
    return;
  }
  U.on = 1;
  const BASE = 'music/main/';
  const MAIN = /*MAIN_LIST*/[{id: 'glencraft_theme', file: 'glencraft_theme.ogg'}]/*END*/;
  const CAVES = /*CAVE_LIST*/{cave1: 'cave_deep.ogg', blue: 'cave_blue.ogg', purple: 'cave_purple.ogg', agartha: 'cave_agartha.ogg', hell: 'cave_hell.ogg'}/*END*/;
  const GAP_MIN = 180, GAP_MAX = 240;          // silence between songs, seconds
  const CAVE_GAP_MIN = 75, CAVE_GAP_MAX = 150; // silence between cave pieces
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => performance.now();
  const launchFirst = MAIN[0] && MAIN[0].id;

  function userVol() { try { return clamp(typeof SET !== 'undefined' && SET && SET.music != null ? SET.music : 0.7, 0, 1) * 0.72; } catch (_) { return 0.5; } }
  function hiddenTab() { try { return typeof document !== 'undefined' && document.visibilityState === 'hidden'; } catch (_) { return false; } }
  function modeOn() { try { return !!(WIN.__v1248 && WIN.__v1248.soundtrack && WIN.__v1248.soundtrack() === 'main'); } catch (_) { return false; } }

  // one streaming player per role: 'main' keeps its place while paused, 'cave' serves caves/Agartha/Nether
  function mk(role) {
    const P = {role, a: null, item: null, vol: 0, tgt: 0, playing: 0, seek: 0, gapAt: 0, wantPlay: 0, firstDone: 0};
    P.attach = (item) => {
      if (!P.a) {
        const a = new Audio();
        a.preload = 'none'; a.loop = false; a.volume = 0;
        a.addEventListener('ended', () => onEnded(P));
        a.addEventListener('error', () => onError(P));
        a.addEventListener('loadedmetadata', () => { try { if (P.seek > 0 && isFinite(a.duration) && P.seek < a.duration - 5) a.currentTime = P.seek; } catch (_) {} P.seek = 0; });
        P.a = a;
      }
      P.item = item;
      P.a.src = BASE + item.file;
      try { P.a.load(); } catch (_) {}
    };
    P.release = () => {
      try { if (P.a) { P.a.pause(); P.a.removeAttribute('src'); P.a.load(); } } catch (_) {}
      P.item = null; P.playing = 0; P.vol = 0; P.tgt = 0;
    };
    return P;
  }
  const M = mk('main'), C = mk('cave');
  U.players = {M, C};

  function pickNext() {
    if (!U.bag.length) {
      const last = U.hist.length ? U.hist[U.hist.length - 1] : null;
      let ids;
      ids = MAIN.map(s => s.id);
      for (let i = ids.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
      if (ids.length > 1 && ids[0] === last) { const t = ids[0]; ids[0] = ids[ids.length - 1]; ids[ids.length - 1] = t; }
      U.bag = ids;
    }
    return U.bag.shift();
  }
  function startMain(forceId) {
    let id = forceId;
    if (!id) {
      if (!U.hist.length && launchFirst) { id = launchFirst; U.launch = 1; U.bag = MAIN.map(s => s.id).filter(i => i !== launchFirst); for (let i = U.bag.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = U.bag[i]; U.bag[i] = U.bag[j]; U.bag[j] = t; } }
      else id = pickNext();
    } else { const k = U.bag.indexOf(id); if (k >= 0) U.bag.splice(k, 1); }
    const item = MAIN.find(s => s.id === id) || MAIN[0];
    U.hist.push(item.id); if (U.hist.length > 40) U.hist.shift();
    U.song = item.id; U.plays++;
    M.attach(item); M.vol = 1; M.tgt = 1; M.playing = 1; M.seek = 0; M.wantPlay = 1; M.gapAt = 0;
    U.state = 'playing';
    tryPlay(M);
  }
  function tryPlay(P) {
    if (!P.a || !P.item) return;
    try {
      const p = P.a.play();
      if (p && p.catch) p.catch(e => { U.blocked++; P.blockedAt = now(); if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') onError(P); });
    } catch (e) { ERR('play', e); }
  }
  function onEnded(P) {
    if (P === M) {
      M.playing = 0; M.item = null; U.song = null; U.state = 'gap'; U.gaps++; M.vol = 0; M.tgt = 0;
      M.gapAt = now() + (U.gapOverride != null ? U.gapOverride : rnd(GAP_MIN, GAP_MAX)) * 1000;
      try { M.a.removeAttribute('src'); M.a.load(); } catch (_) {}
    } else {
      C.playing = 0; C.item = null; U.cave = null; C.vol = 0; C.tgt = 0;
      C.gapAt = now() + (U.caveGapOverride != null ? U.caveGapOverride : rnd(CAVE_GAP_MIN, CAVE_GAP_MAX)) * 1000;
      try { C.a.removeAttribute('src'); C.a.load(); } catch (_) {}
    }
  }
  function onError(P) {
    U.errors++;
    const back = Math.min(300, 20 * U.errors);
    if (P === M) { M.playing = 0; M.item = null; U.song = null; U.state = 'gap'; M.vol = 0; M.tgt = 0; M.gapAt = now() + back * 1000; }
    else { C.playing = 0; C.item = null; U.cave = null; C.vol = 0; C.tgt = 0; C.gapAt = now() + back * 1000; }
  }

  // ---- zones: where are we? ----
  let zoneRaw = 'menu', zoneSince = 0, zoneCur = 'menu', moodNow = 'day';
  function readZone() {
    try {
      if (U.forceZone) return U.forceZone;
      if (typeof started !== 'undefined' && !started) return 'menu';
      const D = typeof DIM !== 'undefined' && DIM ? DIM.cur : null;
      if (D === 'hell') return 'nether';
      if (D === 'agartha') { moodNow = 'agartha'; return 'cave'; }
      if (D === 'egypt') return 'sand';
      const c258 = WIN.__c258;
      if (c258 && (c258.want || (+c258.mix || 0) > 0.05)) return 'sand';
      const m = WIN.__v1248 && WIN.__v1248.detectMood ? WIN.__v1248.detectMood() : 'day';
      moodNow = m;
      if (m === 'cave1' || m === 'blue' || m === 'purple' || m === 'hell') return 'cave';
      return 'world';
    } catch (e) { ERR('zone', e); return 'world'; }
  }
  function duckNow() {
    try {
      if (WIN.__v1251 && WIN.__v1251.songOn) return 1;      // the pop star's own song
      if (WIN.__c259 && WIN.__c259.on) return 1;            // Egyptian dance loop
      if (WIN.__vac && WIN.__vac()) return 1;               // vacuum
    } catch (_) {}
    return 0;
  }
  function caveKeyFor(zone) {
    if (zone === 'nether') return 'hell';
    return CAVES[moodNow] ? moodNow : 'cave1';
  }

  let last = now(), gestureBound = 0, caveMemo = null, caveEnterAt = 0, tickN = 0;
  function bindGesture() {
    if (gestureBound || typeof document === 'undefined') return; gestureBound = 1;
    const go = () => { try { if (M.wantPlay && M.a && M.a.paused && M.item) tryPlay(M); if (C.wantPlay && C.a && C.a.paused && C.item) tryPlay(C); } catch (_) {} };
    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => document.addEventListener(ev, go, {passive: true, capture: true}));
  }

  function slew(P, dt) {
    const fade = P.tgt > P.vol ? (P.fadeIn || 4) : (P.fadeOut || 3);
    const step = dt / Math.max(0.2, fade);
    if (P.vol < P.tgt) P.vol = Math.min(P.tgt, P.vol + step); else if (P.vol > P.tgt) P.vol = Math.max(P.tgt, P.vol - step);
    if (P.a) { try { P.a.volume = clamp(P.vol * P.vol * userVol(), 0, 1); } catch (_) {} }  // squared: a smoother, more natural fade
  }

  function tick() {
    try {
      const t = now(); const dt = Math.min(1, (t - last) / 1000); last = t; tickN++;
      if (!modeOn()) { stopAll(); return; }
      bindGesture();
      const raw = readZone();
      if (raw !== zoneRaw) { zoneRaw = raw; zoneSince = t; }
      // enter hush-zones quickly, return to the open world only after a few settled seconds
      const hushRaw = raw === 'cave' || raw === 'nether' || raw === 'sand';
      const hushCur = zoneCur === 'cave' || zoneCur === 'nether' || zoneCur === 'sand';
      if (raw !== zoneCur) {
        const settle = hushRaw ? 1400 : (hushCur ? 6000 : 0);
        if (t - zoneSince >= settle) { zoneCur = raw; if (raw === 'cave' || raw === 'nether') caveEnterAt = t; }
      }
      U.zone = zoneCur; U.mood = moodNow;
      const off = duckNow() || hiddenTab() || userVol() < 0.01;
      const inMain = (zoneCur === 'menu' || zoneCur === 'world');
      const inCave = (zoneCur === 'cave' || zoneCur === 'nether');

      // ---- main soundtrack ----
      const mainAllowed = inMain && !off;
      if (M.playing && M.item) {
        if (mainAllowed) {
          M.tgt = 1; M.fadeIn = 4; M.fadeOut = 3;
          if (M.a && M.a.paused && !M.a.ended) { M.wantPlay = 1; if (!M.blockedAt || t - M.blockedAt > 1500) tryPlay(M); }
        } else {
          M.tgt = 0; M.fadeOut = off && !(zoneCur === 'cave' || zoneCur === 'nether' || zoneCur === 'sand') ? 1.5 : 3;
          if (M.vol <= 0.002 && M.a && !M.a.paused) { try { M.seek = 0; M.a.pause(); } catch (_) {} U.fades++; }
        }
        U.state = M.a && !M.a.paused ? 'playing' : (mainAllowed ? 'starting' : 'paused');
      } else if (mainAllowed && M.vol <= 0.002) {
        U.state = 'gap';
        if (!M.gapAt && !U.hist.length) { startMain(); }                 // launch: song 1 right away
        else if (M.gapAt && t >= M.gapAt) { M.gapAt = 0; startMain(); }
        else if (!M.gapAt) { startMain(); }
      }
      U.gapLeft = M.gapAt ? Math.max(0, Math.round((M.gapAt - t) / 1000)) : 0;

      // ---- cave / Agartha / Nether pieces ----
      if (inCave && !off) {
        const key = caveKeyFor(zoneCur);
        if (C.playing && C.item) {
          if (C.item.key !== key && t - (C.startedAt || 0) > 45000 && t - zoneSince > 10000 && !C.switchTo) { C.switchTo = key; }
          if (C.switchTo) {
            C.tgt = 0; C.fadeOut = 3.5;
            if (C.vol <= 0.002) { const k = C.switchTo; C.switchTo = null; startCave(k, 0); }
          } else { C.tgt = 1; C.fadeIn = 5; if (C.a && C.a.paused && !C.a.ended && (!C.blockedAt || t - C.blockedAt > 1500)) tryPlay(C); }
        } else if (!C.playing) {
          if (!C.gapAt) C.gapAt = t + (caveEnterAt && t - caveEnterAt < 4000 ? rnd(5000, 14000) : 0);
          if (t >= C.gapAt) {
            C.gapAt = 0;
            let seek = 0;
            if (caveMemo && caveMemo.key === key && t - caveMemo.at < 180000) seek = caveMemo.time;
            startCave(key, seek);
          }
        }
      } else if (C.playing && C.item) {
        C.tgt = 0; C.fadeOut = 3.5;
        if (C.vol <= 0.002) {
          try { if (C.a && C.item) caveMemo = {key: C.item.key, time: C.a.currentTime || 0, at: t}; } catch (_) {}
          C.release(); U.cave = null; C.gapAt = 0; C.switchTo = null;
        }
      } else if (!inCave) { C.gapAt = 0; }
      if (!inCave && !C.playing && C.a && C.a.src) { try { C.release(); } catch (_) {} }

      slew(M, dt); slew(C, dt);
      U.vol = +M.vol.toFixed(3); U.caveVol = +C.vol.toFixed(3);
      if (!M.playing && M.a && M.vol <= 0.002 && !M.a.paused) { try { M.a.pause(); } catch (_) {} }
    } catch (e) { ERR('tick', e); }
  }
  function startCave(key, seek) {
    const file = CAVES[key] || CAVES.cave1;
    const item = {id: file.replace(/\.ogg$/, ''), file, key};
    U.cave = item.id;
    C.attach(item); C.vol = 0; C.tgt = 1; C.fadeIn = 5; C.playing = 1; C.seek = seek || 0; C.wantPlay = 1; C.startedAt = now();
    tryPlay(C);
  }
  function stopAll() {
    try {
      if (M.playing || M.a && M.a.src) { M.release(); U.song = null; M.wantPlay = 0; }
      if (C.playing || C.a && C.a.src) { C.release(); U.cave = null; C.wantPlay = 0; }
      U.state = 'off';
    } catch (_) {}
  }

  // ---- hooks for tests / the apply script ----
  U.tick = tick;
  U.skipTo = id => { M.release(); startMain(id); };
  U.status = () => ({state: U.state, zone: U.zone, song: U.song, cave: U.cave, vol: U.vol, caveVol: U.caveVol, gapLeft: U.gapLeft,
    t: M.a ? +(M.a.currentTime || 0).toFixed(1) : 0, paused: M.a ? M.a.paused : null, bag: U.bag.length, hist: U.hist.slice(-12), errors: U.errors, blocked: U.blocked});
  U.songs = MAIN.map(s => s.id);
  // one-time default: players still on the old default (Calm, or nothing chosen) move to the main soundtrack.
  // Anyone who picks another mode afterwards keeps it.
  try {
    if (!localStorage.getItem('glen_mainost_mig')) {
      localStorage.setItem('glen_mainost_mig', '1');
      const V = WIN.__v1248, cur = V && V.soundtrack && V.soundtrack();
      if (V && V.setSoundtrack && (!cur || cur === 'calm')) V.setSoundtrack('main');
    }
  } catch (e) { ERR('migrate', e); }
  try { setInterval(tick, 200); } catch (e) { ERR('init', e); }
})(window);
