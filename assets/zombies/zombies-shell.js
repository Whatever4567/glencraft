(function (W) {
  'use strict';
  const D = W.document;

  // Required early inclusion in <head>: records detached music/ambience players and private audio contexts.
  // Frankie: "You won't hear glencraft theme playing in zombies".
  const self = D.currentScript;
  if (self && self.hasAttribute('data-glx-zombies-track')) {
    if (W.__glxZombiesAudioTrack) return;
    const track = {contexts: new Set(), media: new Set()};
    W.__glxZombiesAudioTrack = track;
    ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
      const Original = W[name];
      if (!Original) return;
      const Wrapped = new Proxy(Original, {
        construct(target, args, newTarget) {
          const c = Reflect.construct(target, args, newTarget === Wrapped ? target : newTarget);
          track.contexts.forEach(function (old) { if (old.state === 'closed') track.contexts.delete(old); });
          track.contexts.add(c);
          return c;
        }
      });
      W[name] = Wrapped;
    });
    const HP = W.HTMLMediaElement && W.HTMLMediaElement.prototype;
    if (HP && HP.play) {
      const play = HP.play, refs = new WeakMap();
      const registry = typeof W.FinalizationRegistry === 'function'
        ? new W.FinalizationRegistry(function (ref) { track.media.delete(ref); }) : null;
      HP.play = function () {
        if (!this.__glxZombieMedia && !refs.has(this)) {
          const m = this;
          const ref = typeof W.WeakRef === 'function' && registry ? new W.WeakRef(m) : {deref: function () { return m; }};
          refs.set(m, ref);
          track.media.add(ref);
          if (registry) registry.register(m, ref);
        }
        return play.apply(this, arguments);
      };
    }
    return;
  }

  if (W.__glxZombies) return;
  // v1.2.402 Zombies update. Off switches: ?oldZombiesMap=1 (old ground spawn),
  // ?noZombiesArms=1, ?noTapFire=1, ?noZombiesArt=1. Same names on window.
  const Z402 = {
    version: '1.2.402',
    oldMap: /[?&]oldZombiesMap=1/.test(W.location.search) || !!W.__oldZombiesMap,
    noArms: /[?&]noZombiesArms=1/.test(W.location.search) || !!W.__noZombiesArms,
    noTapFire: /[?&]noTapFire=1/.test(W.location.search) || !!W.__noTapFire,
    noArt: /[?&]noZombiesArt=1/.test(W.location.search) || !!W.__noZombiesArt
  };
  W.__glxZombies402 = Z402;
  // game.html still carries GAME_VERSION 1.2.401 in its const; the Zombies release
  // version is shown on the version tag until the next full game.html release.
  (function showVersion(){ const t=D.getElementById('verTag'); if(t)t.textContent=Z402.version;
    else W.setTimeout(showVersion,500); })();

  const ORDER = ['earth', 'streetview', 'skulpter', 'modelz', 'animations', 'visualz', 'muzic', 'bugz', 'dezign'];
  const GUN_DEFS = {
    pistol: {id: 212, key: 'pistol', name: 'Highland pistol', dmg: 7, range: 36, rate: 0.25, mag: 12, rl: 1.6, kick: 0.035, reserve: 60},
    rifle: {id: 213, key: 'rifle', name: 'Highland rifle', dmg: 20, range: 72, rate: 0.12, mag: 5, rl: 2.4, kick: 0.08, reserve: 40, autoFire: true},
    raygun: {id: 214, key: 'raygun', name: 'Clyde Ray Gun', dmg: 120, range: 60, rate: 0.45, mag: 20, rl: 2.2, kick: 0.06, reserve: 160}
  };
  const modules = new Map();
  const listeners = new Map();
  const saved = {restores: []};
  let state = 'menu'; // menu | loading | playing | paused | gameover
  let ctx = null, session = 0, overlay = null, button = null;
  let zombieAudio = null;

  function active() { return state !== 'menu'; }
  function safe(label, fn) {
    try { return fn(); }
    catch (e) { console.error('[Zombies] ' + label, e); return undefined; }
  }
  function emit(type, data) {
    const ev = Object.assign({type: type}, data || {});
    const set = listeners.get(type);
    if (set) Array.from(set).forEach(fn => safe('event ' + type, () => fn(ev, ctx)));
    const all = listeners.get('*');
    if (all) Array.from(all).forEach(fn => safe('event *', () => fn(ev, ctx)));
    return ev;
  }
  function on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => { const s = listeners.get(type); if (s) s.delete(fn); };
  }
  function patch(obj, key, value) {
    if (!obj) return;
    const own = Object.prototype.hasOwnProperty.call(obj, key);
    const previous = obj[key];
    obj[key] = value;
    saved.restores.push(function () {
      if (obj[key] === value) {
        if (own) obj[key] = previous;
        else delete obj[key];
      }
    });
  }
  function listen(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    saved.restores.push(() => target.removeEventListener(type, fn, options));
  }
  function settings() {
    const s = typeof SET !== 'undefined' && SET ? SET : {};
    return {
      sfx: s.sfx == null ? 0.8 : Math.max(0, Math.min(1, +s.sfx || 0)),
      music: s.music == null ? 0.6 : Math.max(0, Math.min(1, +s.music || 0)),
      fov: +s.fov || 75,
      sensitivity: (+s.sens || 1.8) / 1.8
    };
  }
  function isPhone() {
    return /Android|iPhone|iPad|Mobile/i.test(W.navigator.userAgent || '') ||
      (typeof touchMode !== 'undefined' && !!touchMode);
  }
  function el(tag, cls, text) {
    const e = D.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const style = el('style');
  style.id = 'glx-zombies-style';
  style.textContent = [
    'html body #menu #scr-title #glxZombiesBtn:not(#hmA):not(#hmB):not(#hmC){box-sizing:border-box;display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;width:100%;min-height:48px;margin:0;padding:5px 12px;border:2px solid #ff302b!important;border-radius:10px!important;background:linear-gradient(180deg,#b30d0d 0%,#720505 55%,#310000 100%)!important;background-image:linear-gradient(180deg,#b30d0d 0%,#720505 55%,#310000 100%)!important;color:#ff3430!important;-webkit-text-fill-color:#ff3430!important;box-shadow:0 0 14px rgba(255,0,0,.65),inset 0 0 12px rgba(0,0,0,.85)!important;cursor:pointer;touch-action:manipulation;text-transform:uppercase}',
    'html body #menu #scr-title #glxZombiesBtn b{font:900 24px/1.05 GlenBold,Impact,"Arial Black",sans-serif;letter-spacing:.16em;color:#ff8a80!important;-webkit-text-fill-color:#ff8a80!important;text-shadow:0 2px 0 #170000,0 0 8px rgba(255,40,30,.8)}',
    'html body #menu #scr-title #glxZombiesBtn small{margin-top:2px;font:700 10px/1.1 system-ui,sans-serif;letter-spacing:.12em;color:#ffd6cc!important;-webkit-text-fill-color:#ffd6cc!important}',
    'html body #menu #scr-title #glxZombiesBtn:focus-visible,html body #menu #scr-title #glxZombiesBtn.focus{outline:3px solid #fff!important;outline-offset:2px;filter:brightness(1.25)}',
    '@media (max-height:500px){html body #menu #scr-title #glxZombiesBtn:not(#hmA):not(#hmB):not(#hmC){min-height:44px;padding:2px 8px}html body #menu #scr-title #glxZombiesBtn b{font-size:21px}}',
    'html body.glx-zombies-active>#menu,html body.glx-zombies-active>#hud,html body.glx-zombies-active>:not(#touch):not(#glxZombiesEditorUI):not(#glxZombiesRoot):not(#glx-zombies-root):not(script):not(style):not(link){display:none!important}',
    '#glxZombiesRoot{position:fixed;inset:0;z-index:2147483000;background:#100605;overflow:hidden;color:#eee;font-family:GlenBold,Impact,Arial,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}',
    '#glxZombiesRoot canvas{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '#glxZombiesHud{position:absolute;inset:0;pointer-events:none}',
    '#glxZombiesHud button,#glxZombiesHud [data-z-control]{pointer-events:auto}',
    '#glxZombiesRoot button{touch-action:manipulation}',
    '#glxZombiesRoot .gz-fallback{position:absolute;inset:0;pointer-events:none;text-shadow:0 2px 3px #000}',
    '#glxZombiesRoot .gz-round{position:absolute;left:max(18px,env(safe-area-inset-left));top:12px;font-size:42px;line-height:1;color:#ed231c}',
    '#glxZombiesRoot .gz-points{position:absolute;left:max(18px,env(safe-area-inset-left));top:58px;font-size:23px;color:#fff}',
    '#glxZombiesRoot .gz-ammo{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);text-align:center;font-size:22px;white-space:nowrap;background:rgba(20,0,0,.7);padding:4px 10px;border-radius:6px}',
    '#glxZombiesRoot .gz-cross{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:26px}',
    '#glxZombiesRoot .gz-actions{position:absolute;top:max(10px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));display:flex;gap:8px}',
    '#glxZombiesRoot .gz-actions button,#glxZombiesRoot .gz-panel button,#glxZombiesRoot .gz-touch button{background:rgba(50,0,0,.85);border:1px solid #d32c25;color:#fff;border-radius:6px;min-width:48px;min-height:44px;padding:5px 10px;font:700 15px system-ui,sans-serif}',
    '#glxZombiesRoot .gz-touch{position:absolute;right:14px;bottom:76px;display:grid;grid-template-columns:repeat(3,64px);gap:8px}',
    '#glxZombiesRoot .gz-stick{position:absolute;left:20px;bottom:24px;width:116px;height:116px;border:2px solid rgba(255,255,255,.45);border-radius:50%;background:rgba(0,0,0,.25)}',
    '#glxZombiesRoot .gz-panel{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(10,0,0,.8);pointer-events:auto;font-size:32px;color:#ef3028;text-align:center;padding:20px}',
    '#glxZombiesNotice{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483000;background:#350505;color:#fff;padding:12px 18px;border:1px solid #d32c25;border-radius:6px;font:600 14px system-ui,sans-serif}'
  ].join('\n');
  (D.head || D.documentElement).appendChild(style);

  // ---------- Audio isolation ----------
  // Entering Zombies pauses the Glencraft theme and all overworld ambience (wind, rain, birds).
  // Only the dedicated Zombies audio context may play until the player returns to the main menu.
  let audioState = null;
  function stopNormalAudio() {
    const a = {media: new Map(), contexts: new Map(), patchesStart: saved.restores.length};
    audioState = a;
    const HP = W.HTMLMediaElement && W.HTMLMediaElement.prototype;
    const AP = (W.AudioContext || W.webkitAudioContext || {}).prototype;
    const nativeSuspend = AP && AP.suspend;
    const nativeResume = AP && AP.resume;

    function silenceMedia(m, initial) {
      if (!m || m.__glxZombieMedia) return;
      try {
        const playing = !m.paused && !m.ended;
        if (!a.media.has(m)) a.media.set(m, {resume: playing, src: m.getAttribute ? m.getAttribute('src') : null});
        else if (playing) a.media.get(m).resume = true;
        if (initial || playing) m.pause();
      } catch (_) {}
    }
    a.silenceMedia = silenceMedia;

    if (HP && HP.play) {
      const original = HP.play;
      patch(HP, 'play', function () {
        if (active() && !this.__glxZombieMedia) {
          const rec = a.media.get(this) || {resume: false};
          const ost = W.__mainOst;
          const players = ost && ost.players ? Object.values(ost.players) : [];
          if (this.loop || (typeof music !== 'undefined' && this === music) || players.some(p => p && p.a === this)) rec.resume = true;
          a.media.set(this, rec);
          try { this.pause(); } catch (_) {}
          return Promise.resolve();
        }
        return original.apply(this, arguments);
      });
    }

    const media = new Set(Array.from(D.querySelectorAll('audio,video')));
    if (typeof music !== 'undefined' && music) media.add(music);
    if (typeof tvVideo !== 'undefined' && tvVideo) media.add(tvVideo);
    if (W.__glxZombiesAudioTrack) W.__glxZombiesAudioTrack.media.forEach(ref => {
      const m = ref.deref();
      if (m) media.add(m); else W.__glxZombiesAudioTrack.media.delete(ref);
    });
    const ost = W.__mainOst;
    if (ost && ost.players) Object.keys(ost.players).forEach(k => { const p = ost.players[k]; if (p && p.a) media.add(p.a); });
    media.forEach(m => {
      if (m && typeof m.pause === 'function') silenceMedia(m, !!m.paused === false);
    });
    // The soundtrack interval calls its private tick(), so final integration gates that function directly.
    if (W.__music && typeof W.__music.play === 'function') {
      const pm = W.__music;
      const original = pm.play;
      patch(pm, 'play', function (name, m) {
        if (active()) {
          if (m) { silenceMedia(m, true); const r = a.media.get(m); if (r) r.resume = true; a.pendingMusic = Array.prototype.slice.call(arguments); }
          return;
        }
        return original.apply(this, arguments);
      });
    }

    function silenceContext(c) {
      if (!c || c.__glxZombieContext || c.state === 'closed') return;
      if (!a.contexts.has(c)) a.contexts.set(c, c.state);
      if (c.state !== 'suspended' && nativeSuspend) {
        try { const p = nativeSuspend.call(c); if (p && p.catch) p.catch(() => {}); } catch (_) {}
      }
    }
    a.silenceContext = silenceContext;
    if (AP && nativeResume) {
      patch(AP, 'resume', function () {
        if (active() && !this.__glxZombieContext) {
          if (!a.contexts.has(this)) a.contexts.set(this, this.state);
          a.contexts.set(this, 'running');
          silenceContext(this);
          return Promise.resolve();
        }
        return nativeResume.apply(this, arguments);
      });
    }
    if (typeof AC !== 'undefined' && AC) silenceContext(AC);
    const track = W.__glxZombiesAudioTrack;
    if (track) track.contexts.forEach(silenceContext);

    // Prevent newly created normal contexts from becoming audible.
    ['AudioContext', 'webkitAudioContext'].forEach(name => {
      const Original = W[name];
      if (!Original) return;
      const Wrapped = new Proxy(Original, {
        construct(target, args, newTarget) {
          const c = Reflect.construct(target, args, newTarget === Wrapped ? target : newTarget);
          if (active() && !a.creatingZombie) silenceContext(c);
          return c;
        }
      });
      patch(W, name, Wrapped);
    });

    if (W.speechSynthesis) {
      const ss = W.speechSynthesis;
      try { if (ss.cancel) ss.cancel(); } catch (_) {}
      if (ss.speak) {
        const speak = ss.speak;
        patch(ss, 'speak', function () { if (active()) return; return speak.apply(this, arguments); });
      }
    }
    listen(D, 'play', function (e) {
      if (active() && e.target && !e.target.__glxZombieMedia && typeof e.target.pause === 'function') silenceMedia(e.target, true);
    }, true);

    a.restoreContexts = function () {
      a.contexts.forEach((previous, c) => {
        if (c.state === 'closed') return;
        try {
          const fn = previous === 'running' ? nativeResume : previous === 'suspended' ? nativeSuspend : null;
          if (fn) { const p = fn.call(c); if (p && p.catch) p.catch(() => {}); }
        } catch (_) {}
      });
    };
  }

  function createZombieAudio() {
    const Original = W.AudioContext || W.webkitAudioContext;
    if (!Original) return;
    let c;
    try {
      // Construct through the unwrapped prototype-compatible path.
      if (audioState) audioState.creatingZombie = true;
      c = new Original();
    } finally { if (audioState) audioState.creatingZombie = false; }
    c.__glxZombieContext = true;
    const out = c.createGain(); out.connect(c.destination);
    const sfx = c.createGain(), mus = c.createGain();
    sfx.connect(out); mus.connect(out);
    zombieAudio = {context: c, output: out, sfx: sfx, music: mus, buffers: new Map(), sources: new Set(), cues: new Map()};
    updateAudioVolume();
    try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
  }
  function updateAudioVolume() {
    if (!zombieAudio) return;
    const s = settings();
    zombieAudio.sfx.gain.value = s.sfx;
    zombieAudio.music.gain.value = s.music;
  }
  function loadBuffer(url, za) {
    za = za || zombieAudio;
    if (!za) return Promise.resolve(null);
    if (!za.buffers.has(url)) {
      za.buffers.set(url, W.fetch(url).then(r => {
        if (!r.ok) throw new Error('Audio ' + r.status + ': ' + url);
        return r.arrayBuffer();
      }).then(b => za.context.decodeAudioData(b)));
    }
    return za.buffers.get(url);
  }
  const audio = {
    get context() { return zombieAudio ? zombieAudio.context : null; },
    get sfx() { return zombieAudio ? zombieAudio.sfx : null; },
    get music() { return zombieAudio ? zombieAudio.music : null; },
    preload(url) { return loadBuffer(url).catch(e => { safe('audio load', () => { throw e; }); return null; }); },
    play(url, opts) {
      opts = opts || {};
      const za = zombieAudio;
      if (!active() || !za) return Promise.resolve(null);
      return loadBuffer(url, za).then(buffer => {
        if (!buffer || zombieAudio !== za || !active() || za.context.state === 'closed') return null;
        const src = za.context.createBufferSource(), gain = za.context.createGain();
        src.buffer = buffer; src.loop = !!opts.loop;
        gain.gain.value = opts.volume == null ? 1 : opts.volume;
        src.connect(gain); gain.connect(opts.bus === 'music' ? za.music : za.sfx);
        za.sources.add(src);
        src.onended = () => { za.sources.delete(src); try { src.disconnect(); gain.disconnect(); } catch (_) {} };
        src.start(za.context.currentTime + Math.max(0, opts.delay || 0));
        return src;
      }).catch(e => { console.error('[Zombies] audio', e); return null; });
    },
    register(name, fn) { if (zombieAudio) { zombieAudio.cues.set(name, fn); return true; } return false; },
    cue(name, data) {
      if (!active() || !zombieAudio) return false;
      const fn = zombieAudio.cues.get(name);
      if (fn) { fn(data || {}, ctx); return true; }
      return false;
    },
    registerMedia(media) {
      if (media && active() && zombieAudio) {
        media.__glxZombieMedia = true;
        if (!zombieAudio.media) zombieAudio.media = new Set();
        zombieAudio.media.add(media);
      }
      return media;
    }
  };
  function restoreAudio() {
    const za = zombieAudio;
    zombieAudio = null;
    if (za) {
      try { za.output.gain.value = 0; za.output.disconnect(); } catch (_) {}
      za.sources.forEach(s => { try { s.stop(); } catch (_) {} });
      if (za.media) za.media.forEach(m => { try { m.pause(); m.__glxZombieMedia = false; } catch (_) {} });
      try { const p = za.context.close(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    }
  }
  function restoreNormalAudio(a) {
    if (!a) return;
    a.restoreContexts();
    a.media.forEach((rec, m) => {
      if (!rec.resume || !m) return;
      if (m.src === '' || (m.getAttribute && rec.src !== null && !m.getAttribute('src'))) return;
      try { const p = m.play(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    });
    // The normal soundtrack owns the main-menu theme and decides what should play next.
    const ost = W.__mainOst;
    if (ost && typeof ost.tick === 'function') safe('restore menu music', () => ost.tick());
  }

  // ---------- Isolated gun adapter ----------
  function resolveGun(id) {
    if (id == null) return ctx && ctx.guns ? ctx.gunId : 212;
    if (id === 212 || id === '212' || id === 'pistol' || id === 'PISTOL') return 212;
    if (id === 213 || id === '213' || id === 'rifle' || id === 'musket' || id === 'MUSKET') return 213;
    if (id === 214 || id === '214' || id === 'raygun' || id === 'ray') return 214;
    throw new Error('Unknown Glencraft gun: ' + id);
  }
  function defs() {
    const out = {};
    Object.keys(GUN_DEFS).forEach(k => {
      const base = GUN_DEFS[k];
      const live = typeof GUN !== 'undefined' && GUN[base.id] ? GUN[base.id] : {};
      const d = Object.assign({}, base);
      ['dmg', 'range', 'rate', 'mag', 'rl', 'kick'].forEach(p => { if (typeof live[p] === 'number') d[p] = live[p]; });
      out[base.id] = d;
    });
    return out;
  }
  function gunSound(id, kind) {
    const d = GUN_DEFS[id === 212 ? 'pistol' : id === 214 ? 'raygun' : 'rifle'];
    if (audio.cue('gun.' + kind, {id: id, key: d.key})) return;
    const base = 'assets/guns/', q = '?g1129';
    if (kind === 'fire') audio.play(base + 'gun_' + (id === 214 ? 'rifle' : d.key) + '_shot.mp3' + q, {volume: id === 212 ? 0.85 : 1});
    else if (kind === 'dry') audio.play(base + 'gun_dry.mp3' + q, {volume: 0.9});
    else if (kind === 'reload') {
      if (id === 212 || id === 214) audio.play(base + 'gun_pistol_reload.mp3' + q, {volume: 0.9});
      else {
        const t = ctx.weapons[id].reloadTotal;
        audio.play(base + 'gun_rifle_bolt.mp3' + q, {volume: .8});
        audio.play(base + 'gun_rifle_load.mp3' + q, {volume: .8, delay: t * .45});
        audio.play(base + 'gun_rifle_bolt.mp3' + q, {volume: .8, delay: Math.max(.3, t - .5)});
      }
    }
  }

  // Procedural Clyde Ray Gun matching the reference sheet: red bulb body, cream/gold
  // frame, wooden grip, glowing green cell and coil fins. Pack-a-Punch turns it
  // red/black with red cell and fins (see pack()).
  function makeRayGun(T) {
    const g = new T.Group(); g.name = 'glx-clyde-ray-gun';
    const mats = {
      bulb: new T.MeshStandardMaterial({color: 0xb3202a, roughness: .32, metalness: .15}),
      frame: new T.MeshStandardMaterial({color: 0xe8dcc0, roughness: .45, metalness: .35}),
      gold: new T.MeshStandardMaterial({color: 0xc9962e, roughness: .3, metalness: .75}),
      wood: new T.MeshStandardMaterial({color: 0x6e3b1e, roughness: .7, metalness: 0}),
      dark: new T.MeshStandardMaterial({color: 0x1c1e22, roughness: .5, metalness: .5}),
      glow: new T.MeshStandardMaterial({color: 0x1d5c2a, emissive: 0x2dff5e, emissiveIntensity: 2.2, roughness: .3})
    };
    g.userData.rayMats = mats;
    const add = (geo, mat, x, y, z, rx, ry, rz) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z);
      m.rotation.set(rx || 0, ry || 0, rz || 0); m.frustumCulled = false; g.add(m); return m;
    };
    // Barrel points -z. Bulb at the back, coils toward the muzzle.
    const bulb = add(new T.SphereGeometry(.055, 18, 14), mats.bulb, 0, .01, .10); bulb.scale.set(.85, 1, 1.45);
    add(new T.CylinderGeometry(.02, .026, .035, 14), mats.gold, 0, .01, .185, Math.PI/2);
    add(new T.BoxGeometry(.052, .075, .15), mats.frame, 0, 0, -.005);
    add(new T.CylinderGeometry(.021, .021, .012, 16), mats.dark, .028, -.005, -.01, 0, 0, Math.PI/2);
    add(new T.TorusGeometry(.026, .006, 8, 20), mats.gold, 0, -.062, .015);
    const grip = add(new T.BoxGeometry(.034, .115, .05), mats.wood, 0, -.085, .055); grip.rotation.x = .28;
    add(new T.BoxGeometry(.04, .02, .056), mats.gold, 0, -.145, .072);
    // Green cell on top in a gold cage.
    add(new T.CylinderGeometry(.02, .02, .11, 14), mats.glow, 0, .062, .01, Math.PI/2);
    [-.045, .01, .065].forEach(z => add(new T.TorusGeometry(.024, .005, 8, 18), mats.gold, 0, .062, z));
    // Coil fins along the barrel with glow rings between them.
    add(new T.CylinderGeometry(.017, .017, .17, 12), mats.dark, 0, .012, -.155, Math.PI/2);
    for (let i = 0; i < 6; i++) {
      const z = -.095 - i * .024, r = .036 - i * .0012;
      add(new T.CylinderGeometry(r, r, .007, 20), mats.gold, 0, .012, z, Math.PI/2);
      if (i < 5) add(new T.TorusGeometry(.02, .0045, 8, 18), mats.glow, 0, .012, z - .012);
    }
    add(new T.CylinderGeometry(.012, .04, .045, 18), mats.gold, 0, .012, -.255, Math.PI/2);
    const muzzle = new T.Object3D(); muzzle.position.set(0, .012, -.29); g.add(muzzle);
    g.userData.muzzle = muzzle; g.userData.gun = 214; g.userData.raygun = true;
    const rig = new T.Group(); rig.name = 'ray-rig';
    // animateGun moves userData.rig; keep model parts under it like the other guns.
    const parts = g.children.slice(); parts.forEach(o => rig.add(o)); g.add(rig);
    g.userData.rig = rig;
    return g;
  }

  // First-person arms for Zombies, in the same style as survival __fpa (linen
  // sleeves, skin hands with fingers, two-bone reach to the grip). The survival
  // rig itself is bound to the survival camera/globals and cannot run here, so
  // these arms are driven by Zombies state: aim blend, recoil, reload, bob.
  function makeArms(c) {
    const T = c.THREE;
    const skin = new T.MeshStandardMaterial({color: 0xd4a07a, roughness: .62, metalness: .02});
    const cv = D.createElement('canvas'); cv.width = cv.height = 128;
    const gg = cv.getContext('2d'); gg.fillStyle = '#efe7d8'; gg.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 700; i++) { const v = 200 + Math.random() * 40 | 0;
      gg.fillStyle = 'rgba(' + v + ',' + (v-8) + ',' + (v-20) + ',.35)';
      gg.fillRect(Math.random()*128, Math.random()*128, 1 + Math.random()*2, 1); }
    const fabric = new T.CanvasTexture(cv); fabric.wrapS = fabric.wrapT = T.RepeatWrapping;
    const sleeve = new T.MeshStandardMaterial({map: fabric, roughness: .9});
    function limb(r0, r1, mat) {
      const geo = new T.CylinderGeometry(r1, r0, 1, 10, 1); geo.translate(0, .5, 0);
      const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 3; return m;
    }
    function hand(side) {
      const h = new T.Group();
      const palm = new T.Mesh(new T.BoxGeometry(.062, .085, .026), skin);
      palm.position.y = .04; palm.frustumCulled = false; palm.renderOrder = 3; h.add(palm);
      for (let i = 0; i < 4; i++) {
        const f = limb(.0075, .006, skin);
        f.position.set((i - 1.5) * .019, .082, .004); f.scale.y = .052;
        f.rotation.x = 1.55; h.add(f);
      }
      const th = limb(.0085, .007, skin);
      th.position.set(side * .034, .025, .012); th.scale.y = .05;
      th.rotation.set(.8, 0, side * .8); h.add(th);
      return h;
    }
    function arm(side) {
      const a = new T.Group();
      const up = limb(.062, .052, sleeve), fo = limb(.047, .032, skin), cuff = limb(.056, .052, sleeve);
      const el = new T.Mesh(new T.SphereGeometry(.052, 12, 9), sleeve);
      el.frustumCulled = false; el.renderOrder = 3;
      const h = hand(side);
      a.add(up, el, fo, cuff, h);
      a.userData = {side: side, up: up, el: el, fo: fo, cuff: cuff, h: h};
      return a;
    }
    const root = new T.Group(); root.name = 'glx-zombies-arms';
    const R = arm(1), L = arm(-1); root.add(R, L);
    c.viewCamera.add(root);
    const V = (x,y,z) => new T.Vector3(x,y,z), Y = V(0,1,0), q = new T.Quaternion(), dv = V(0,0,0);
    function aim(m, from, to) {
      m.position.copy(from); dv.subVectors(to, from);
      const len = Math.max(.001, dv.length()); m.scale.y = len;
      q.setFromUnitVectors(Y, dv.divideScalar(len)); m.quaternion.copy(q);
    }
    function solve(a, S, Tgt) {
      const LU = .34, LF = .33, p = a.userData;
      const d = Tgt.clone().sub(S); let len = d.length();
      const mx = LU + LF - .01;
      if (len > mx) { S = Tgt.clone().addScaledVector(d, -mx / len); d.multiplyScalar(mx / len); len = mx; }
      const dir = d.clone().normalize();
      const ca = Math.max(-1, Math.min(1, (LU*LU + len*len - LF*LF) / (2 * LU * len)));
      const sa = Math.sqrt(Math.max(0, 1 - ca * ca));
      let perp = V(a.userData.side * .65, -1, .3);
      perp.sub(dir.clone().multiplyScalar(perp.dot(dir)));
      if (perp.lengthSq() < 1e-6) perp = V(a.userData.side, -1, 0);
      perp.normalize();
      const E = S.clone().addScaledVector(dir, LU * ca).addScaledVector(perp, LU * sa);
      aim(p.up, S, E); p.el.position.copy(E); aim(p.fo, E, Tgt);
      const fdir = Tgt.clone().sub(E).normalize();
      p.cuff.position.copy(E); p.cuff.scale.y = .09;
      q.setFromUnitVectors(Y, fdir); p.cuff.quaternion.copy(q);
      p.h.position.copy(Tgt);
      p.h.quaternion.copy(q); p.h.rotateX(-1.15);
    }
    return {
      root: root,
      update(c, dt) {
        if (Z402.noArms) { root.visible = false; return; }
        if (c.viewMode) { root.visible = false; return; }
        root.visible = true;
        const id = c.gunId, v = c.viewmodels[id], w = c.weapons[id];
        if (!v || !w) return;
        const hp = v.holder.position;
        const aimB = c.aimBlend || 0;
        const bob = c.player.moving ? Math.sin(c.time * 9) * .008 : Math.sin(c.time * 1.7) * .003;
        const dip = w.reloadLeft > 0 ? Math.sin(Math.min(1, 1 - w.reloadLeft / w.reloadTotal) * Math.PI) : 0;
        const kick = (w.recoil || 0) * .035;
        const gripR = V(hp.x + .01, hp.y - .055 + bob - dip * .03, hp.z + .055 + kick);
        solve(R, V(.21, -.38, .06), gripR);
        // Left hand: foregrip on rifle/ray gun, support under pistol when aiming/reloading.
        const two = id !== 212 || aimB > .25 || dip > 0;
        L.visible = two;
        if (two) {
          const fore = id === 212 ? V(hp.x - .035, hp.y - .075 + bob - dip * .12, hp.z + .03 + kick)
            : V(hp.x - .015, hp.y - .045 + bob, hp.z - (id === 214 ? .10 : .17) + kick);
          solve(L, V(-.19, -.37, .04), fore);
        }
      }
    };
  }

  function makeGuns(c) {
    const T = c.THREE;
    c.weaponDefs = defs();
    c.gunId = 212;
    c.weapons = {};
    c.viewmodels = {};
    c.viewScene = new T.Scene();
    c.viewCamera = new T.PerspectiveCamera(settings().fov, W.innerWidth / Math.max(1, W.innerHeight), 0.01, 10);
    c.viewScene.add(c.viewCamera);
    c.viewScene.add(new T.HemisphereLight(0xffd8b8, 0x302020, 1.2));
    const light = new T.DirectionalLight(0xffffff, 0.8); light.position.set(1, 2, 3); c.viewScene.add(light);
    c.targets = new Set();
    c.occluders = new Set();
    const ray = new T.Raycaster();

    [212, 213, 214].forEach(id => {
      const d = c.weaponDefs[id];
      c.weapons[id] = {id: id, key: d.key, name: d.name, owned: id !== 214, ammo: d.mag, reserve: d.reserve,
        capacity: d.mag, damage: d.dmg, range: d.range, rate: d.rate, reloadDuration: d.rl,
        cooldown: 0, reloadLeft: 0, reloadTotal: d.rl, packed: false, recoil: 0, autoReload: 0, autoFire: !!d.autoFire};
      const holder = new T.Group();
      holder.name = 'glx-zombies-' + d.key;
      holder.position.set(id === 212 ? .27 : .30, id === 212 ? -.145 : -.18, id === 212 ? -.34 : -.32);
      holder.rotation.y = id === 212 ? .28 : .08;
      const model = id === 214 ? makeRayGun(T) : makeItemMesh(id);
      model.rotation.set(0, 0, 0);
      model.position.set(0, 0, 0);
      model.visible = true;
      if (model.userData.rig) model.userData.rig.visible = true;
      holder.add(model);
      holder.visible = id === c.gunId;
      c.viewCamera.add(holder);
      c.viewmodels[id] = {holder: holder, model: model};
      if (id !== 214 && W.__c322 && W.__c322.load) safe('load gun', () => W.__c322.load(d.key));
    });

    function prepare(id) {
      const v = c.viewmodels[id], n = c.weaponDefs[id].key, C = W.__c322;
      if (!v || !C || id === 214) return;
      const u = v.model.userData;
      if (!u.c322 && C.ok && C.ok[n] && C.swap) {
        try {
          const materials = new Map();
          C.swap(v.model);
          v.model.traverse(o => {
            if (!o.material) return;
            const clone = m => {
              if (!materials.has(m)) {
              const copy = m.clone();
              // The GLB metals render almost black without an environment map.
              // Keep the original textures readable without changing shared normal-game materials.
              if (copy.isMeshStandardMaterial) {
                copy.metalness = Math.min(copy.metalness, .15);
                copy.roughness = .65;
                if (copy.map && copy.emissive) {
                  copy.emissive.setRGB(.45, .45, .45);
                  copy.emissiveMap = copy.map;
                  copy.needsUpdate = true;
                }
              }
              materials.set(m, copy);
            }
              return materials.get(m);
            };
            o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
          });
          v.materials = Array.from(materials.values());
          v.model.visible = true;
          if (u.rig) u.rig.visible = true;
          c.viewCamera.updateMatrixWorld(true);
          emit('gun:ready', {id: id, key: n, viewmodel: v});
        } catch (e) {
          console.error('[Zombies] gun model', e);
          throw e;
        }
      }
    }

    function visibleChain(o, stop) {
      for (let p = o; p; p = p.parent) {
        if (!p.visible) return false;
        if (p === stop) return true;
      }
      return false;
    }
    function trace(origin, direction, range) {
        if (c.traceCustom) return c.traceCustom(origin, direction, range);
      c.scene.updateMatrixWorld(true);
      ray.set(origin, direction);
      ray.near = 0; ray.far = range;
      const roots = Array.from(c.occluders).concat(c.targets);
      let hits = [];
      roots.forEach(root => {
        if (!root || !visibleChain(root, c.scene)) return;
        const found = ray.intersectObject(root, true);
        for (let i = 0; i < found.length; i++) {
          if (visibleChain(found[i].object, c.scene)) { hits.push(found[i]); break; }
        }
      });
      // Include head meshes even if a body's first mesh is not the intended classification:
      // the nearest actual surface determines the hit.
      hits.sort((a, b) => a.distance - b.distance);
      let hit = null;
      for (const h of hits) {
        let entity = null, head = false;
        for (let p = h.object; p; p = p.parent) {
          if (p.userData && p.userData.head) head = true;
          if (p.userData && p.userData.glxZombie) { entity = p.userData.glxZombie; break; }
        }
        if (entity && (entity.dead || entity.alive === false)) continue;
        hit = {object: h.object, entity: entity, headshot: !!entity && head, distance: h.distance, point: h.point.clone()};
        break;
      }
      if (typeof c.blockShot === 'function') {
        const b = c.blockShot(origin, direction, hit ? hit.distance : range);
        if (b && (!hit || b.distance < hit.distance)) hit = b;
      }
      return hit;
    }

    const api = {
      ids: Object.freeze({PISTOL: 212, MUSKET: 213, RIFLE: 213, RAYGUN: 214}),
      get current() { return c.gunId; },
      snapshot(id) {
        const w = c.weapons[resolveGun(id)];
        return Object.assign({}, w, {reloading: w.reloadLeft > 0,
          reloadProgress: w.reloadLeft > 0 ? 1 - w.reloadLeft / w.reloadTotal : 0});
      },
      all() { return [api.snapshot(212), api.snapshot(213), api.snapshot(214)]; },
      viewmodel(id) { return c.viewmodels[resolveGun(id)]; },
      setTargets(list) { c.targets = new Set(list || []); },
      addOccluder(o) { if (o) c.occluders.add(o); },
      removeOccluder(o) { c.occluders.delete(o); },
      equip(id) {
        id = resolveGun(id);
        if (!c.weapons[id] || !c.weapons[id].owned) return false;
        if (id === c.gunId) return true;
        const old = c.weapons[c.gunId];
        old.reloadLeft = 0; old.autoReload = 0;
        c.gunId = id;
        [212, 213, 214].forEach(k => { c.viewmodels[k].holder.visible = k === id; });
        emit('gun:equip', {id: id, weapon: api.snapshot(id)});
        return true;
      },
      toggle() { const owned = [212, 213, 214].filter(k => c.weapons[k].owned);
        const i = owned.indexOf(c.gunId); return api.equip(owned[(i + 1) % owned.length]); },
      reload(id) {
        if (state !== 'playing') return false;
        id = resolveGun(id);
        const w = c.weapons[id];
        if (!w || id !== c.gunId || w.reloadLeft > 0 || w.ammo >= w.capacity || w.reserve <= 0) return false;
        w.reloadTotal = w.reloadDuration * (c.player.reloadMultiplier || 1);
        w.reloadLeft = w.reloadTotal;
        w.autoReload = 0;
        gunSound(id, 'reload');
        emit('gun:reload', {id: id, weapon: api.snapshot(id)});
        return true;
      },
      fire() {
        if (state !== 'playing' || ctx !== c) return null;
        const id = c.gunId, w = c.weapons[id], d = c.weaponDefs[id];
        if (w.cooldown > 0 || w.reloadLeft > 0) return null;
        if (w.ammo <= 0) {
          if (!api.reload(id)) { gunSound(id, 'dry'); emit('gun:dry', {id: id}); }
          w.cooldown = .25;
          return null;
        }
        w.ammo--;
        w.cooldown = w.rate;
        w.recoil = 1;
        c.camera.updateMatrixWorld(true);
        const origin = c.camera.getWorldPosition(new T.Vector3());
        const direction = c.camera.getWorldDirection(new T.Vector3()).normalize();
        const hit = trace(origin, direction, w.range);
        const result = {id: id, key: d.key, origin: origin, direction: direction, hit: hit,
          entity: hit && hit.entity || null, headshot: !!(hit && hit.headshot),
          damage: hit && hit.entity ? w.damage * (hit.headshot ? c.player.headshotMultiplier : 1) : 0,
          packed: w.packed, muzzle: c.viewmodels[id].model.userData.muzzle || null};
        c.player.pitch = Math.min(1.5, c.player.pitch + d.kick * .35);
        gunSound(id, 'fire');
        if (w.ammo === 0 && w.reserve > 0) w.autoReload = .25;
        emit('gun:fire', result);
        if (result.entity) emit('gun:hit', result);
        return result;
      },
      pack(id) {
        const w = c.weapons[resolveGun(id)];
        if (w.packed) return false;
        w.packed = true;
        w.name = w.id === 212 ? 'Hellfire Highland Pistol' : w.id === 214 ? 'Clyde Ray Gun Mk II' : 'Inferno Highland Rifle';
        if (w.id === 214) { const m = c.viewmodels[214].model.userData.rayMats;
          if (m) { m.bulb.color.setHex(0x2a0505); m.bulb.emissive = new T.Color(0x7a0d08);
            m.frame.color.setHex(0x241016); m.gold.color.setHex(0x3a3f46);
            m.glow.emissive.setHex(0xff2a18); m.glow.color.setHex(0x5c140d); } }
        w.damage *= 2;
        w.capacity *= 2;
        w.range *= 1.25;
        w.ammo = w.capacity;
        w.reserve = c.weaponDefs[w.id].reserve * 2;
        w.reloadLeft = 0;
        emit('gun:pack', {id: w.id, weapon: api.snapshot(w.id), viewmodel: c.viewmodels[w.id]});
        return true;
      },
      refill(id) {
        const ids = id == null ? [212, 213, 214] : [resolveGun(id)];
        ids.forEach(k => {
          const w = c.weapons[k];
          w.ammo = w.capacity;
          w.reserve = c.weaponDefs[k].reserve * (w.packed ? 2 : 1);
          w.reloadLeft = 0; w.autoReload = 0;
        });
        emit('gun:refill', {weapons: api.all()});
      },
      update(dt, animate) {
        [212, 213, 214].forEach(id => {
          prepare(id);
          const w = c.weapons[id];
          w.cooldown = Math.max(0, w.cooldown - dt);
          if (w.reloadLeft > 0) {
            w.reloadLeft -= dt;
            if (w.reloadLeft <= 0) {
              const take = Math.min(w.capacity - w.ammo, w.reserve);
              w.ammo += take; w.reserve -= take; w.reloadLeft = 0;
              emit('gun:reloaded', {id: id, weapon: api.snapshot(id)});
            }
          } else if (w.autoReload > 0) {
            w.autoReload -= dt;
            if (w.autoReload <= 0) { w.autoReload = 0; if (id === c.gunId) api.reload(id); }
          }
          w.recoil *= Math.exp(-dt * (id === 212 ? 12 : 6));
          if (animate) animateGun(id);
        });
      },
      animate: animateGun
    };
    function animateGun(id) {
      const w = c.weapons[id], v = c.viewmodels[id], u = v.model.userData;
      const f = w.reloadLeft > 0 ? 1 - w.reloadLeft / w.reloadTotal : 0;
      const dip = w.reloadLeft > 0 ? Math.sin(Math.min(1, f * 1.15) * Math.PI) : 0;
      if (u.rig) {
        u.rig.position.set(0, -.12 * dip, w.recoil * (id === 212 ? .05 : .09));
        u.rig.rotation.set(w.recoil * (id === 212 ? .45 : .25) - .54 * dip, 0, .5 * dip);
      }
    }
    return api;
  }


  function attachPlayerBody(c) {
    const T = c.THREE;
    try {
      let src = null;
      try { if (typeof worldModel !== 'undefined' && worldModel) src = worldModel; } catch (_) {}
      if (!src && typeof buildPlayerModel === 'function') {
        src = buildPlayerModel(false);
        try { if (typeof dressModel === 'function') dressModel(src); } catch (_) {}
      }
      if (!src) return;
      const body = src.clone(true);
      body.name = 'glx-zombies-player';
      body.visible = false;
      body.traverse(o => { o.frustumCulled = false; });
      c.scene.add(body);
      c.body3p = body;
      const gun = c.viewmodels[c.gunId] && c.viewmodels[c.gunId].model.clone(true);
      if (gun) {
        gun.position.set(0.28, 1.15, 0.35);
        gun.rotation.set(-0.2, Math.PI, 0);
        gun.scale.setScalar(1);
        body.add(gun);
        c.gun3p = gun;
        c.gun3p.visible = false;
      }
    } catch (e) { console.error('[Zombies] player body', e); }
  }

  // ---------- Movement and controls ----------
  function inPlaying() { return state === 'playing' && !!ctx; }
  function updateCamera(c, dt) {
    const p = c.player;
    const mode = c.viewMode || 0;
    if (!mode) {
      c.camera.position.set(p.position.x, p.position.y + p.eye, p.position.z);
      c.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    } else {
      const dist = 4.2;
      const back = mode === 2 ? -1 : 1;
      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
      const fx = -Math.sin(p.yaw) * cp, fy = sp, fz = -Math.cos(p.yaw) * cp;
      c.camera.position.set(
        p.position.x - fx * dist * back,
        p.position.y + p.eye + 0.35 - fy * dist * back,
        p.position.z - fz * dist * back
      );
      c.camera.lookAt(p.position.x, p.position.y + p.eye * 0.85, p.position.z);
    }
    if (c.body3p) {
      c.body3p.visible = mode !== 0;
      c.body3p.position.copy(p.position);
      c.body3p.rotation.y = p.yaw;
    }
    if (c.fpArms) c.fpArms.visible = mode === 0;
    if (c.viewmodels) Object.keys(c.viewmodels).forEach(key => {
      const id = Number(key);
      const v = c.viewmodels[id];
      if (!v) return;
      if (mode !== 0) v.holder.visible = false;
      else v.holder.visible = id === c.gunId;
    });
    if (c.gun3p) c.gun3p.visible = mode !== 0;
    c.camera.updateMatrixWorld(true);
  }
  function cycleZombieView(c) {
    c.viewMode = ((c.viewMode || 0) + 1) % 3;
  }
  function move(c, dt) {
    const p = c.player, k = c.input.keys, input = c.input;
    let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + input.moveY;
    let r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + input.moveX;
    const len = Math.hypot(f, r);
    if (len > 1) { f /= len; r /= len; }
    p.sprinting = !p.crouching && !!(k.ShiftLeft || k.ShiftRight || input.sprint || input.autoSprint) && f > 0;
    const speed = p.speed * (p.crouching ? .5 : p.sprinting ? 1.5 : 1);
    const eye = p.crouching ? 1.0 : 1.62;
    p.eye += (eye - p.eye) * (1 - Math.exp(-14 * dt));
    const nx = p.position.x + (-Math.sin(p.yaw) * f + Math.cos(p.yaw) * r) * speed * dt;
    const nz = p.position.z + (-Math.cos(p.yaw) * f - Math.sin(p.yaw) * r) * speed * dt;

    const before = p.position.clone();
    if (c.map && typeof c.map.movePlayer === 'function') {
      c.map.movePlayer(c, nx, nz, dt);
    } else {
      const tryMove = (x, z) => {
        if (c.map && typeof c.map.canMove === 'function' && !c.map.canMove(x, z, p)) return false;
        p.position.x = x; p.position.z = z; return true;
      };
      if (!tryMove(nx, nz)) { if (!tryMove(nx, p.position.z)) tryMove(p.position.x, nz); }
    }
    let ground = 0;
    if (c.map && typeof c.map.heightAt === 'function') ground = c.map.heightAt(p.position.x, p.position.z);
    if (input.jump && p.grounded) { p.vy = 6.2; p.grounded = false; }
    input.jump = false;
    p.vy -= 18 * dt;
    p.position.y += p.vy * dt;
    if (p.position.y <= ground) { p.position.y = ground; p.vy = 0; p.grounded = true; }
    p.moving = Math.hypot(p.position.x - before.x, p.position.z - before.z) > .0001;
  }

  // One mapping table drives both the shared Glencraft controller and real gamepads.
  const BUTTONS = {
    bJump:0, bB:1, bCraft:2, bY:3, bLB:4, bRB:5, bPlace:6, bMine:7, bPause:9, bSprint:10, bDown:11
  };
  const BUTTON_NAMES = {0:'A',1:'B',2:'X',3:'Y',4:'LB',5:'RB',6:'LT',7:'RT',9:'Menu',10:'LS',11:'RS'};
  const ACTION_NAMES = {
    jump:'Jump', use:'Use', swap:'Swap', tactical:'Stun', lethal:'Frag',
    aim:'Aim', fire:'Fire', pause:'Pause', sprint:'Sprint', crouch:'Crouch', melee:'Melee'
  };
  const TACTICAL = {0:'jump',1:'melee',2:'use',3:'swap',4:'tactical',5:'lethal',6:'aim',7:'fire',9:'pause',10:'sprint',11:'crouch'};
  const LAYOUTS = {
    tactical: TACTICAL,
    default: Object.assign({}, TACTICAL, {1:'crouch',11:'melee'})
  };
  const LAYOUT_KEY = 'glencraft.zombies.buttonLayout';
  let buttonLayout = 'tactical';
  try {
    const v = W.localStorage.getItem(LAYOUT_KEY);
    if (v && Object.prototype.hasOwnProperty.call(LAYOUTS, v)) buttonLayout = v;
    else if (v) W.localStorage.setItem(LAYOUT_KEY, buttonLayout);
  } catch (_) {}

  function actionFor(button) { return LAYOUTS[buttonLayout][button] || null; }

  function renderControlLabels() {
    const c = ctx;
    const mapping = LAYOUTS[buttonLayout];
    D.querySelectorAll('[data-z-layout]').forEach(b => {
      const on = b.getAttribute('data-z-layout') === buttonLayout;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    D.querySelectorAll('.gz-control-legend').forEach(n => {
      const names = button => button === 10 ? 'L3' : button === 11 ? 'R3' : BUTTON_NAMES[button];
      const order = [6,7,4,5,0,1,2,3,10,11,9];
      const html = order.map(b => '<span><b>' + names(b) + '</b> ' +
        (mapping[b] === 'use' ? 'Reload / hold Use' : ACTION_NAMES[mapping[b]]) + '</span>').join('');
      if (n.innerHTML !== html) n.innerHTML = html;
    });
    // The survival controller stays exactly as it is. Only the pause-menu legend changes with the layout.
  }

  function setButtonLayout(name) {
    if (!Object.prototype.hasOwnProperty.call(LAYOUTS, name)) return false;
    if (ctx && ctx.clearInput) ctx.clearInput();
    buttonLayout = name;
    try { W.localStorage.setItem(LAYOUT_KEY, name); } catch (_) {}
    if (ctx) {
      // A button still held during the switch must be released before it acts again.
      const pads = W.navigator.getGamepads ? W.navigator.getGamepads() : [];
      const pad = pads && Array.prototype.find.call(pads, q => q && q.connected !== false);
      ctx.input.padPrev = pad ? Array.prototype.map.call(pad.buttons, q => !!(q && (q.pressed || q.value > .5))) : [];
      ctx.input.padBlocked = ctx.input.padPrev.slice();
      updateViewControls(ctx, 0);
    }
    renderControlLabels();
    emit('controls:layout', {layout: name});
    return true;
  }

  const CONTROL_SETTINGS =
    '<div class="gz-control-settings" role="group" aria-label="Zombies controls">' +
    '<div class="gz-control-title">ZOMBIES CONTROLS</div>' +
    '<div class="gz-control-options">' +
    '<button type="button" data-z-layout="tactical" aria-pressed="false">Tactical</button>' +
    '<button type="button" data-z-layout="default" aria-pressed="false">Default</button>' +
    '</div><div class="gz-control-legend"></div></div>';

  function mountSharedTouch(c) {
    const touch = D.getElementById('touch');
    if (!touch) throw new Error('Glencraft touch controller is missing');
    if (c.phone && typeof setupTouch === 'function' && typeof touchReady !== 'undefined' && !touchReady) {
      setupTouch(); touchReady = true;
    }
    c.sharedTouch = {element:touch, hadTouch:D.body.classList.contains('touch'), pad:false};
    if (c.phone) D.body.classList.add('touch');
    // The survival DOWN (fly) button is the crouch button in Zombies.
    const dn = D.getElementById('bDown');
    if (dn && !dn.dataset.zLabel) { dn.dataset.zLabel = dn.innerHTML; dn.textContent = 'CROUCH'; }
    if (dn) { const st = dn.style; st.setProperty('width','50px','important'); st.setProperty('height','50px','important'); st.setProperty('border-radius','50%','important'); st.setProperty('background','rgba(9,10,12,.72)','important'); st.setProperty('background-image','none','important'); st.setProperty('border','1.5px solid rgba(255,255,255,.3)','important'); st.setProperty('font-size','10px','important'); }
    // Survival lifts the controller above the hotbar and status pips. Keep that same lift
    // while those survival elements are hidden, so the controller stays in the same place.
    const matchSurvivalLift = () => {
      const vw = W.innerWidth;
      const sl = Math.min(50, (vw - 72) / 9);
      const fw = Math.min(vw - 16, 9 * sl + 8 * 4 + 14);
      const pip = Math.max(9, Math.min(16, Math.floor((fw / 2 - 22) / 10)));
      const xp = D.getElementById('xpBar');
      const xpOn = !!(xp && xp.style.display !== 'none' && getComputedStyle(xp).display !== 'none');
      // The survival placer hides the xp bar with the hotbar, so remember whether it was on.
      const lift = (c.sharedTouch.xpOn ? 9 : 0) + 2 + pip + 4;
      touch.style.setProperty('--statH', lift + 'px');
    };
    const xp0 = D.getElementById('xpBar');
    c.sharedTouch.xpOn = !!(xp0 && xp0.style.display !== 'none');
    if (!c.sharedTouch.xpOn) {
      // Before a survival world has placed the status bar, the xp bar is part of the normal survival HUD.
      c.sharedTouch.xpOn = true;
    }
    matchSurvivalLift();
    W.addEventListener('resize', matchSurvivalLift);
    c.addCleanup(() => {
      W.removeEventListener('resize', matchSurvivalLift);
      touch.style.removeProperty('--statH');
      if (!c.sharedTouch.hadTouch) D.body.classList.remove('touch');
    });
    renderControlLabels();
  }

  function heldAction(c, action, prefix) {
    const held = c.input.held;
    if (!held) return false;
    for (const [source, h] of held) if (h.action === action && (!prefix || source.indexOf(prefix) === 0)) return true;
    return false;
  }
  function syncHeld(c) {
    const i = c.input;
    i.touchFire = heldAction(c,'fire','touch:');
    i.padFire = heldAction(c,'fire','pad:');
    i.aim = heldAction(c,'aim') || !!i.touchAim;
  }
  function setTouchMode(c, pad) {
    if (!c.sharedTouch || c.sharedTouch.pad === pad) return;
    c.sharedTouch.pad = pad;
    syncControlVisibility(c);
    if (W.__zombiesUI && W.__zombiesUI.setInput) W.__zombiesUI.setInput(pad ? 'controller' : 'touch');
  }
  function syncControlVisibility(c) {
    const visible = !!c.phone && state === 'playing' && !(c.sharedTouch && c.sharedTouch.pad);
    D.body.classList.toggle('glx-zombies-touch-visible', visible);
  }

  function pressAction(c, source, button, touch) {
    const action = actionFor(button);
    if (!action) return;
    const i = c.input;
    if (action === 'pause') {
      if (state === 'paused') api.resume(); else if (state === 'playing') api.pause();
      return;
    }
    if (!inPlaying()) return;
    if (i.held.has(source)) releaseAction(c,source,true);
    const h = {button:button,action:action,start:W.performance.now(),used:false};
    i.held.set(source,h);
    switch (action) {
      case 'fire': c.guns.fire(); break;
      case 'aim':
        // Touch toggles aim so the right thumb remains free to look around.
        if (touch) i.touchAim = !i.touchAim;
        break;
      case 'jump': i.jump = true; c.player.crouching = false; break;
      case 'swap': c.guns.toggle(); break;
      case 'tactical': case 'lethal':
        if (c.gameplay && c.gameplay.throwGrenade) c.gameplay.throwGrenade(action);
        break;
      case 'melee':
        if (c.gameplay && c.gameplay.melee) c.gameplay.melee();
        break;
      case 'crouch':
        c.player.crouching = !c.player.crouching;
        if (c.player.crouching) i.sprint = false;
        break;
      case 'sprint':
        i.sprint = !i.sprint;
        if (i.sprint) c.player.crouching = false;
        break;
      case 'use':
        // With nothing in reach, reload immediately. Otherwise tap reloads and hold uses.
        h.target = c.gameplay && c.gameplay.prompt;
        if (!h.target) { h.reloaded = true; c.guns.reload(); }
        break;
    }
    syncHeld(c);
  }

  function releaseAction(c, source, cancelled) {
    const i = c.input, h = i.held && i.held.get(source);
    if (!h) return;
    i.held.delete(source);
    if (h.action === 'use' && !cancelled && inPlaying()) {
      if (!h.used && !h.reloaded) {
        if (W.performance.now() - h.start >= 300 && h.target) {
          // A short tap and a hold are separated even when rendering frames are slow.
          activateUse(c,h);
        } else c.guns.reload();
      }
      if (h.used) api.interact('release');
    } else if (h.action === 'use' && h.used) api.interact('release');
    if (source.indexOf('touch:') === 0) {
      const id = Number(source.slice(6));
      try {
        Object.keys(BUTTONS).forEach(k => {
          if (BUTTONS[k] === h.button) { const b = D.getElementById(k); if (b) b.classList.remove('prs'); }
        });
        const elx = c.sharedTouch && c.sharedTouch.captures && c.sharedTouch.captures.get(id);
        if (elx) {
          c.sharedTouch.captures.delete(id);
          if (elx.hasPointerCapture && elx.hasPointerCapture(id)) elx.releasePointerCapture(id);
        }
      } catch (_) {}
    }
    syncHeld(c);
  }

  function activateUse(c,h) {
    h.used = true;
    const p = c.gameplay && c.gameplay.prompt;
    // Don't buy a different item if the player looked away while holding.
    if (!p || !h.target || p.type !== h.target.type || p.id !== h.target.id) return;
    h.active = true;
    api.interact('press');
  }

  function updateViewControls(c,dt) {
    const i = c.input;
    if (inPlaying() && i.held) {
      for (const h of i.held.values()) {
        if (h.action !== 'use') continue;
        if (!h.used && h.target && W.performance.now() - h.start >= 300) activateUse(c,h);
        else if (h.active) api.interact('hold',dt);
      }
    }
    const target = inPlaying() && i.aim ? 1 : 0;
    c.aimBlend = c.aimBlend || 0;
    c.aimBlend = dt ? c.aimBlend + (target-c.aimBlend)*(1-Math.exp(-18*dt)) : target;
    if (Math.abs(c.aimBlend-target)<.002) c.aimBlend=target;
    const base = c.baseFov || settings().fov;
    const fov = base + (Math.min(base,52)-base)*c.aimBlend;
    if (Math.abs(c.camera.fov-fov)>.001) { c.camera.fov=fov; c.camera.updateProjectionMatrix(); }
    if (c.viewmodels) [212,213,214].forEach(id => {
      const v=c.viewmodels[id]; if(!v)return;
      const asp=(c.viewCamera&&c.viewCamera.aspect)||1, hy=id===212?-.145:-.18, hz=id===212?-.34:-.32;
      const hx=(id===212?.27:.30)*(c.viewCamera&&asp<2.05?asp/2.05:1);
      const a=c.aimBlend;
      const ap=id===212?[.02133,-.08083,-.26,.004677]:(id===213?[-.01317,-.08383,-.3783,0]:null);
      const adsX=ap?ap[0]:0, adsY=ap?ap[1]:(id===212?-.045:-.065), adsZ=ap?ap[2]:hz, adsRx=ap?ap[3]:0;
      const melee=c.meleeAnim>0?Math.sin((1-c.meleeAnim/.22)*Math.PI):0;
      const bob402 = (c.player.moving ? Math.sin((c.time||0)*9)*.008 : Math.sin((c.time||0)*1.7)*.003) * (1 - .75*a);
      v.holder.position.set(hx*(1-a)+adsX*a-.08*melee, hy+(adsY-hy)*a + bob402, hz+(adsZ-hz)*a);
      v.holder.rotation.set(adsRx*a-.35*melee,(id===212?.28:.08)*(1-a),.45*melee);
    });
  }

  function pollPad(c, dt) {
    const pads = W.navigator.getGamepads ? W.navigator.getGamepads() : [];
    let pad = null;
    // Prefer a controller that is actively being used, then retain the previous one.
    for (let j=0;pads&&j<pads.length;j++) {
      const q=pads[j]; if(!q||q.connected===false)continue;
      if(!pad)pad=q;
      if(c.input.padIndex===q.index && !padActive(pad))pad=q;
      if(padActive(q)){pad=q;break;}
    }
    const input=c.input;
    if(!pad){
      if(input.padUsed){
        Array.from(input.held.keys()).filter(k=>k.indexOf('pad:')===0).forEach(k=>releaseAction(c,k,true));
        input.padX=0;input.padY=0;input.sprint=false;input.padUsed=false;input.padPrev=[];
        syncMovement(c);
      }
      return;
    }
    if(input.padIndex!=null&&input.padIndex!==pad.index){
      Array.from(input.held.keys()).filter(k=>k.indexOf('pad:')===0).forEach(k=>releaseAction(c,k,true));
      input.padPrev=[];input.padBlocked=[];
    }
    input.padIndex=pad.index;
    const b=i=>!!(pad.buttons[i]&&(pad.buttons[i].pressed||pad.buttons[i].value>.5));
    const dz=v=>Math.abs(v||0)>.15?v:0;
    if(padActive(pad)){input.padUsed=true;setTouchMode(c,true);}
    const count=Math.max(pad.buttons.length,input.padPrev.length);
    for(let i=0;i<count;i++){
      const now=b(i),before=!!input.padPrev[i];
      if(!now){
        if(input.padBlocked)input.padBlocked[i]=false;
        releaseAction(c,'pad:'+i,false);
        continue;
      }
      if(input.padBlocked&&input.padBlocked[i])continue;
      if(before)continue;
      if(state==='paused'||state==='gameover'){
        if(i===9&&state==='paused')api.resume();
        else{
          const root=D.getElementById('glx-zombies-root');
          const scope=root&&root.querySelector(state==='paused'?'[data-gz="pauseOverlay"]':'[data-gz="over"]');
          const list=scope?Array.from(scope.querySelectorAll('button')):[];
          if(list.length){
            const at=list.indexOf(D.activeElement);
            if(i===12||i===14||i===13||i===15){
              const step=i===12||i===14?-1:1;
              list[(at+step+list.length)%list.length].focus({preventScroll:true});
            }else if(i===0){
              (list[at]||list[0]).click();
            }else if(i===1&&state==='paused')api.resume();
          }
        }
      }else if(state==='playing')pressAction(c,'pad:'+i,i,false);
    }
    if(state==='playing'&&input.padUsed){
      input.padX=dz(pad.axes[0]);input.padY=-dz(pad.axes[1]);
      const slow=input.aim?.6:1;
      c.player.yaw-=dz(pad.axes[2])*2.5*dt*slow;
      c.player.pitch=Math.max(-1.5,Math.min(1.5,c.player.pitch-dz(pad.axes[3])*2*dt*slow));
      if((beforeMoving(c))&&!input.padX&&!input.padY)input.sprint=false;
      syncMovement(c);
    }
    input.padPrev=Array.prototype.map.call(pad.buttons,(q,i)=>b(i));
    c.lastPadMoving=!!(input.padX||input.padY);
  }
  function padActive(p){
    return Array.prototype.some.call(p.buttons||[],q=>q&&(q.pressed||q.value>.5))||
      Array.prototype.slice.call(p.axes||[],0,4).some(v=>Math.abs(v||0)>.35);
  }
  function beforeMoving(c){return !!c.lastPadMoving;}
  // Auto-sprint on touch: pushing the movement stick strongly forward sprints.
  // Raw deflection is measured from the stick centre so the threshold matches the thumb travel.
  let stickOrigin = null;
  function updateAutoSprint(c, e) {
    const i = c.input;
    if (!stickOrigin) return;
    const dx = e.clientX - stickOrigin.x, dy = e.clientY - stickOrigin.y;
    const R = 56, raw = Math.min(1, Math.hypot(dx, dy) / R), fwd = -dy / R;
    const forward = fwd > 0 && fwd >= Math.abs(dx / R) * 1.2;
    if (i.autoSprint) {
      if (!forward || raw < 0.62 || c.player.crouching) i.autoSprint = false;
    } else if (forward && raw >= 0.76 && fwd >= 0.7 && !c.player.crouching) {
      i.autoSprint = true;
    }
  }
  function syncMovement(c){
    const i=c.input;
    i.moveX=Math.max(-1,Math.min(1,(i.touchX||0)+(i.padX||0)));
    i.moveY=Math.max(-1,Math.min(1,(i.touchY||0)+(i.padY||0)));
  }

  function installInput(c) {
    const input = c.input;
    input.held = new Map();
    let look = null, stick = null;
    const shared = c.sharedTouch && c.sharedTouch.element;
    const tapPointers = new Map(); // pointerId -> {x,y,look:boolean}
    c.tapPointers402 = tapPointers;
    if (c.sharedTouch) c.sharedTouch.captures = new Map();
    const resetStick = () => {
      if (stick && W.__glxSharedJoystick) W.__glxSharedJoystick.reset();
      stick = null; input.touchX = 0; input.touchY = 0;
    };
    const control = action => {
      if (action === 'exit') { api.exit(); return; }
      if (action === 'pause') { if (state === 'paused') api.resume(); else api.pause(); return; }
      if (action === 'resume') { api.resume(); return; }
      if (!inPlaying()) return;
      if (action === 'reload') c.guns.reload();
      else if (action === 'switch') c.guns.toggle();
      else if (action === 'jump') input.jump = true;
      else if (action === 'interact') api.interact('press');
      else if (action === 'fire') c.guns.fire();
      else if (action === 'melee' && c.gameplay) c.gameplay.melee();
      else if ((action === 'tactical' || action === 'lethal') && c.gameplay) c.gameplay.throwGrenade(action);
      else if (action === 'crouch') c.player.crouching = !c.player.crouching;
    };
    c.control = control;

    function clear() {
      input.keys = {}; input.mouseFire = false; input.touchFire = false; input.padFire = false; input.tapFire = false; tapPointers.clear();
      input.moveX = 0; input.moveY = 0; input.touchX = 0; input.touchY = 0; input.padX = 0; input.padY = 0;
      input.sprint = false; input.interactHeld = false; input.aim = false; input.touchAim = false; input.jump = false;
      if (input.held) input.held.clear();
      if (c.sharedTouch) {
        if (c.sharedTouch.captures) c.sharedTouch.captures.forEach((node,id) => {
          try { if (node.hasPointerCapture(id)) node.releasePointerCapture(id); } catch (_) {}
        });
        if (c.sharedTouch.captures) c.sharedTouch.captures.clear();
        c.sharedTouch.element.querySelectorAll('.prs,.on').forEach(b => b.classList.remove('prs','on'));
      }
      resetStick(); look = null; input.autoSprint = false;
      c.lastPadMoving = false;
    }
    c.clearInput = clear;
    listen(W, 'blur', function () { input.tapFire = false; input.mouseFire = false; tapPointers.clear(); });

    const events = ['keydown','keyup','keypress','mousedown','mouseup','mousemove','click','dblclick',
      'contextmenu','wheel','pointerdown','pointermove','pointerup','pointercancel',
      'touchstart','touchmove','touchend','touchcancel','pointerlockchange','pointerlockerror'];
    events.forEach(type => listen(W, type, function (e) {
      if (!active() || ctx !== c) return;
      const target = e.target;
      // v1.2.428: the map editor UI and its keys must receive input; the shell otherwise swallows every event.
      if (W.__glxZombiesEditor && W.__glxZombiesEditor.active && target && target.closest && target.closest('#glxZombiesEditorUI')) return;
      if (W.__glxZombiesEditor && W.__glxZombiesEditor.active && type === 'keydown' && state === 'playing' && W.__glxZombiesEditor.handleKey && W.__glxZombiesEditor.handleKey(e)) {
        e.preventDefault(); e.stopImmediatePropagation(); return;
      }
      const layoutButton = type === 'click' && target && target.closest && target.closest('[data-z-layout]');
      if (layoutButton) {
        setButtonLayout(layoutButton.getAttribute('data-z-layout'));
        e.preventDefault(); e.stopImmediatePropagation(); return;
      }
      if (type !== 'keydown' && type !== 'keyup' && type !== 'keypress' && type !== 'pointerlockchange' && shared) {
        const onShared = target && target.closest && target.closest('#touch') === shared;
        const pointer = type.indexOf('pointer') === 0;
        const id = e.pointerId;
        const ending = type === 'pointerup' || type === 'pointercancel';
        const tracked = pointer && ((stick && stick.id === id) || (look && look.id === id) || input.held.has('touch:' + id));
        if (e.pointerType === 'touch' && (type === 'pointerdown')) {
          setTouchMode(c,false);
          if (!c.phone) { c.phone = true; syncControlVisibility(c); }
        }
        if (onShared || tracked) {
          if (type === 'pointerdown' && inPlaying()) {
            const btn = target.closest('button');
            if (btn && btn.id === 'bCam') {
              cycleZombieView(c);
            } else if (btn && Object.prototype.hasOwnProperty.call(BUTTONS,btn.id)) {
              try { btn.setPointerCapture(id); c.sharedTouch.captures.set(id,btn); } catch (_) {}
              c.input.padUsed = c.input.padUsed && !!(input.padX||input.padY);
              pressAction(c,'touch:'+id,BUTTONS[btn.id],true);
              if (state==='playing') btn.classList.add('prs');
            } else if (!btn && target.id === 'stickZone') {
              if (!stick && W.__glxSharedJoystick) {
                stick={id:id}; stickOrigin={x:e.clientX,y:e.clientY}; W.__glxSharedJoystick.down(e);
              }
            } else if (!btn && (target.id === 'lookZone' || target.id === 'rStick' || target.closest('#rStick'))) {
              if(!look){look={id:id,x:e.clientX,y:e.clientY};try{target.setPointerCapture(id);}catch(_){}}
              // Touching, tapping or dragging the look area only turns the camera.
              // Shooting on touch comes only from the dedicated Fire button.
            }
          } else if(type==='pointermove' && inPlaying()){
            if(stick&&stick.id===id){
              const v=W.__glxSharedJoystick.move(e);
              input.touchX=v.x;input.touchY=-v.y;
              if(Math.hypot(v.x,v.y)<.15)input.sprint=false;
              updateAutoSprint(c,e);
              syncMovement(c);
            }else if(look&&look.id===id){
              const tp=tapPointers.get(id);
              if(tp&&!tp.look&&Math.hypot(e.clientX-tp.x,e.clientY-tp.y)>16){
                tp.look=true;
                if(!Array.from(tapPointers.values()).some(q=>!q.look))input.tapFire=false;
              }
              const st=typeof SET!=='undefined'&&SET?SET:{};
              const k=.0036*(st.sens==null?1.8:+st.sens)*(st.tlook||1)*(input.aim?.65:1);
              let samples=null;
              try { samples = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (_) { samples = null; }
              if (!samples || !samples.length) samples=[e];
              for (let si=0; si<samples.length; si++) {
                const ce=samples[si];
                const dx=ce.clientX-look.x, dy=ce.clientY-look.y;
                // Slow drags stay precise; quick swipes gain up to 60% so a fast flick turns further.
                const g=1+Math.min(.6, Math.hypot(dx,dy)/40);
                api.look(dx*k*g, dy*k*g*.85);
                look.x=ce.clientX; look.y=ce.clientY;
              }
            }
          }else if(ending){
            if(stick&&stick.id===id){
              W.__glxSharedJoystick.up(e);stick=null;stickOrigin=null;
              input.touchX=0;input.touchY=0;input.sprint=false;input.autoSprint=false;syncMovement(c);
            }
            if(look&&look.id===id)look=null;
            if(tapPointers.delete(id)&&!Array.from(tapPointers.values()).some(q=>!q.look))input.tapFire=false;
            c.input.touchFire=input.tapFire;
            releaseAction(c,'touch:'+id,type==='pointercancel');
          }
          if(e.cancelable && type!=='mousemove')e.preventDefault();
          e.stopImmediatePropagation();return;
        }
        if(ending && onShared){e.stopImmediatePropagation();return;}
      }
      if (type !== 'keydown' && type !== 'keyup' && type !== 'keypress' && type !== 'pointerlockchange' && target && target.closest && target.closest('#glx-zombies-root')) return;
      const inside = overlay && (target === overlay || (target instanceof W.Node && overlay.contains(target)));
      // Other module-owned HUD elements receive events after the shell's delegated controls.
      // Stop the event before it reaches normal game handlers; dispatch UI actions below.
      if (type === 'pointerlockchange') {
        if (D.pointerLockElement !== c.canvas && input.wasLocked && state === 'playing') api.pause();
        input.wasLocked = D.pointerLockElement === c.canvas;
        e.stopImmediatePropagation(); return;
      }
      if (type === 'keydown' || type === 'keyup' || type === 'keypress') {
        const code = e.code;
        if (type === 'keydown') {
          if (code === 'Escape' || code === 'KeyP') {
            if (!e.repeat) { if (state === 'playing') api.pause(); else if (state === 'paused') api.resume(); }
          } else if (inPlaying()) {
            input.keys[code] = true;
            if (!e.repeat) {
              if (code === 'KeyR') c.guns.reload();
              if (c.guns.equipSlot) {
                if (code === 'Digit1') c.guns.equipSlot(0);
                if (code === 'Digit2') c.guns.equipSlot(1);
                if (code === 'Digit3') c.guns.equipSlot(2);
              } else {
              if (code === 'Digit1') c.guns.equip(212);
              if (code === 'Digit2') c.guns.equip(213);
              if (code === 'Digit3') c.guns.equip(214);
              }
              if (code === 'KeyQ') c.guns.toggle();
              if (code === 'Space') input.jump = true;
              if (code === 'KeyF' || code === 'KeyE') { input.interactHeld = true; api.interact('press'); }
              if (code === 'KeyG') control('lethal');
              if (code === 'KeyT') control('tactical');
              if (code === 'KeyV') control('melee');
              if (code === 'KeyC' || code === 'ControlLeft') control('crouch');
            }
          }
        } else if (type === 'keyup') {
          input.keys[code] = false;
          if (code === 'KeyF' || code === 'KeyE') { input.interactHeld = false; api.interact('release'); }
        }
        if (code === 'Space' || code.indexOf('Arrow') === 0) e.preventDefault();
      }
      // Keyboard activation and accessibility clicks do not generate pointerdown.
      if (inside && type === 'click' && e.detail === 0) {
        const btn = target.closest && target.closest('[data-z-action]');
        if (btn) { control(btn.getAttribute('data-z-action')); e.preventDefault(); e.stopImmediatePropagation(); return; }
      }
      if (inside && type === 'pointerdown') {
        const btn = target.closest && target.closest('[data-z-action]');
        if (btn) {
          const action = btn.getAttribute('data-z-action');
          control(action);
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (target === c.canvas && inPlaying() && e.pointerType === 'mouse') {
          if (c.canvas.requestPointerLock) {
            try {
              const p = c.canvas.requestPointerLock();
              if (p && p.catch) p.catch(() => {});
            } catch (_) {}
          }
        }
      }
      if (type === 'pointermove' && inPlaying() && e.pointerType === 'mouse' && D.pointerLockElement === c.canvas) {
        const k = .0022 * settings().sensitivity * (input.aim ? .65 : 1);
        api.look((e.movementX || 0) * k, (e.movementY || 0) * k);
      }
      if (type === 'mousedown' && target === c.canvas && e.button === 2 && inPlaying()) { input.aim = true; }
      if (type === 'mouseup' && e.button === 2) { input.aim = false; syncHeld(c); }
      if (type === 'mousedown' && target === c.canvas && e.button === 0 && inPlaying()) {
        input.mouseFire = true; c.guns.fire();
      }
      if (type === 'mouseup' && e.button === 0) input.mouseFire = false;
      if ((type === 'pointerup' || type === 'pointercancel') && tapPointers.delete(e.pointerId) &&
          !Array.from(tapPointers.values()).some(q => !q.look)) input.tapFire = false;
      if (type === 'wheel' && inPlaying()) c.guns.toggle();
      if (type === 'contextmenu') e.preventDefault();

      // Prevent normal Glencraft listeners from receiving Zombies input.
      // Custom HUD controls remain usable through the shell's focused dispatch.
      if (inside && target && target !== c.canvas) {
        const custom = target.closest && target.closest('#glxZombiesHud');
        if (custom && !(target.closest && target.closest('.gz-fallback'))) {
          deliverCustom(e, target);
        }
      }
      e.stopImmediatePropagation();
    }, {capture: true, passive: false}));

    // Custom HUD handlers should be registered with ctx.onHud(selector, type, fn).
    function deliverCustom(e, target) {
      c.hudHandlers.forEach(h => {
        if (h.type !== e.type) return;
        const match = target.closest && target.closest(h.selector);
        if (match) safe('HUD input', () => h.fn(e, match));
      });
    }
    listen(W, 'blur', clear, false);
    listen(D, 'visibilitychange', () => { if (D.hidden && state === 'playing') api.pause(); }, false);
    listen(W, 'resize', () => resize(c), false);
  }

  function resize(c) {
    if (!c || !c.renderer) return;
    const w = Math.max(1, W.innerWidth), h = Math.max(1, W.innerHeight);
    c.renderer.setPixelRatio(Math.min(W.devicePixelRatio || 1, c.phone ? 1.5 : 2));
    c.renderer.setSize(w, h, false);
    c.camera.aspect = w / h; c.camera.updateProjectionMatrix();
    c.viewCamera.aspect = w / h; c.viewCamera.updateProjectionMatrix();
    ORDER.forEach(name => { const m = modules.get(name); if (m && m.resize) safe(name + '.resize', () => m.resize(c, w, h)); });
  }

  function buttonFor(action, text) {
    const b = el('button', '', text);
    b.type = 'button';
    b.setAttribute('data-z-action', action);
    return b;
  }
  function buildHud(c) {
    const h = c.hud;
    const fallback = el('div', 'gz-fallback');
    const round = el('div', 'gz-round', '1');
    const points = el('div', 'gz-points', '500');
    const ammo = el('div', 'gz-ammo', '');
    fallback.appendChild(el('div', 'gz-cross', '+'));
    fallback.appendChild(round); fallback.appendChild(points); fallback.appendChild(ammo);
    const actions = el('div', 'gz-actions');
    actions.appendChild(buttonFor('pause', 'Pause'));
    actions.appendChild(buttonFor('exit', 'Main menu'));
    fallback.appendChild(actions);
    h.appendChild(fallback);
    c.fallbackHud = fallback;
    c.fallbackUpdate = function () {
      if (!fallback.parentNode || fallback.style.display === 'none') return;
      const w = c.guns.snapshot();
      const values = [String(c.game.round), String(c.game.points), w.name + '  ' + w.ammo + ' / ' + w.reserve + (w.reloading ? '  RELOADING' : '')];
      [round, points, ammo].forEach((node, i) => { if (node.textContent !== values[i]) node.textContent = values[i]; });
    };
  }
  function panel(c, title, resume) {
    if (c.panel) { c.panel.remove(); c.panel = null; }
    if (!title) return null;
    const p = el('div', 'gz-panel');
    p.appendChild(el('div', '', title));
    if (resume) {
      const setting = el('div'); setting.innerHTML = CONTROL_SETTINGS; p.appendChild(setting.firstChild);
      p.appendChild(buttonFor('resume', 'Resume'));
      W.queueMicrotask(renderControlLabels);
    }
    p.appendChild(buttonFor('exit', 'Main menu'));
    c.hud.appendChild(p); c.panel = p;
    return p;
  }

  // ---------- Lifecycle ----------
  function missing() { return ORDER.filter(n => !modules.has(n)); }
  function notice(text) {
    const old = D.getElementById('glxZombiesNotice'); if (old) old.remove();
    const n = el('div', '', text); n.id = 'glxZombiesNotice'; n.setAttribute('role', 'status');
    D.body.appendChild(n);
    W.setTimeout(() => n.remove(), 3500);
  }

  async function enter(options) {
    options = options || {};
    if (active()) return false;
    if (typeof started !== 'undefined' && started) { notice('Return to the main menu before starting Zombies.'); return false; }
    if (!options.allowIncomplete && missing().length) {
      notice('Zombies is not ready yet.');
      return false;
    }
    const T = W.THREE || (typeof THREE !== 'undefined' ? THREE : null);
    if (!T || typeof makeItemMesh !== 'function') { notice('Glencraft is still loading.'); return false; }

    const token = ++session;
    state = 'loading';
    try {
      saved.screen = typeof screen !== 'undefined' ? screen : 'title';
      saved.menuHidden = !!(D.getElementById('menu') && D.getElementById('menu').classList.contains('hidden'));
      saved.focus = D.activeElement;
      stopNormalAudio();
      createZombieAudio();
      D.body.classList.add('glx-zombies-active');
      if (D.pointerLockElement && D.exitPointerLock) D.exitPointerLock();
      if (typeof keys !== 'undefined') Object.keys(keys).forEach(k => { keys[k] = false; });

      overlay = el('div'); overlay.id = 'glxZombiesRoot';
      const canvas = el('canvas'); canvas.id = 'glxZombiesCanvas'; canvas.tabIndex = 0;
      const hud = el('div'); hud.id = 'glxZombiesHud';
      overlay.appendChild(canvas); overlay.appendChild(hud); D.body.appendChild(overlay);
      if (!Z402.noArt) {
        // Painterly CAYDE look: one static 256px canvas tile (canvas weave +
        // visible brush strokes) as a soft-light overlay. No shader pass, no
        // per-frame cost; off with ?noZombiesArt=1.
        const pc = D.createElement('canvas'); pc.width = pc.height = 256;
        const pg = pc.getContext('2d');
        pg.fillStyle = 'rgba(128,110,92,1)'; pg.fillRect(0,0,256,256);
        for (let i=0;i<260;i++){ const x=Math.random()*256,y=Math.random()*256,l=18+Math.random()*46;
          const warm=Math.random()>.45;
          pg.strokeStyle=warm?'rgba(255,190,130,'+(.05+Math.random()*.10)+')':'rgba(70,84,110,'+(.05+Math.random()*.10)+')';
          pg.lineWidth=2+Math.random()*5; pg.lineCap='round';
          pg.beginPath(); pg.moveTo(x,y); pg.lineTo(x+l,y+(Math.random()-.5)*10); pg.stroke(); }
        for (let y=0;y<256;y+=2){ pg.fillStyle='rgba(0,0,0,.05)'; pg.fillRect(0,y,256,1); }
        for (let x=0;x<256;x+=2){ pg.fillStyle='rgba(255,255,255,.04)'; pg.fillRect(x,0,1,256); }
        const art = el('div'); art.id = 'glxZombiesArt402';
        art.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:5;' +
          'background-image:url(' + pc.toDataURL() + ');background-size:256px 256px;' +
          'mix-blend-mode:soft-light;opacity:.85';
        overlay.appendChild(art);
        const vig = el('div');
        vig.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6;' +
          'background:radial-gradient(ellipse at center,transparent 58%,rgba(26,10,4,.42) 100%)';
        overlay.appendChild(vig);
      }
      const phone = isPhone();
      const renderer = new T.WebGLRenderer({canvas: canvas, antialias: !phone, powerPreference: 'high-performance'});
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = Z402.noArt ? 1.05 : 1.14;
      const sc = new T.Scene();
      sc.background = new T.Color(0x160906);
      sc.fog = new T.Fog(0x160906, 12, phone ? 65 : 110);
      const cam = new T.PerspectiveCamera(settings().fov, W.innerWidth / Math.max(1, W.innerHeight), .05, 180);
      sc.add(cam);

      const c = ctx = {
        api: api, THREE: T, scene: sc, camera: cam, renderer: renderer, canvas: canvas,
        root: overlay, hud: hud, phone: phone, signal: new W.AbortController(),
        map: null, layout: null, textures: null, shared: {}, initialized: [],
        last: 0, time: 0, hudHandlers: [], cleanups: [],
        game: {round: 1, points: 500, kills: 0, perks: [], prompt: ''},
        player: {position: new T.Vector3(0, 0, 0), yaw: 0, pitch: 0, eye: 1.62, vy: 0,
          grounded: true, health: 100, maxHealth: 100, speed: 4.2, moving: false,
          sprinting: false, reloadMultiplier: 1, headshotMultiplier: 2},
        input: {keys: {}, moveX: 0, moveY: 0, mouseFire: false, touchFire: false, padFire: false, tapFire: false,
          jump: false, sprint: false, interactHeld: false, padPrev: [], padUsed: false},
        audio: audio
      };
      c.addCleanup = fn => { c.cleanups.push(fn); };
      c.onHud = (selector, type, fn) => {
        const h = {selector: selector, type: type, fn: fn};
        c.hudHandlers.push(h);
        return () => { const i = c.hudHandlers.indexOf(h); if (i >= 0) c.hudHandlers.splice(i, 1); };
      };
      c.defaultLight = new T.HemisphereLight(0xffb080, 0x201010, .8);
      sc.add(c.defaultLight);

      // Block remaining normal-game rendering and take over the existing single frame loop.
      saved.sceneVisible = typeof scene !== 'undefined' ? scene.visible : undefined;
      if (typeof scene !== 'undefined') scene.visible = false;
      if (typeof renderer !== 'undefined') {
        const normalRenderer = getNormalRenderer();
        if (normalRenderer) {
          const originalRender = normalRenderer.render;
          patch(normalRenderer, 'render', function () { if (active()) return; return originalRender.apply(this, arguments); });
        }
      }
      if (typeof frame === 'function') {
        saved.frame = frame;
        const redirected = function (now) { return api.hostFrame(now); };
        frame = redirected;
        saved.redirected = redirected;
      }

      c.baseFov = c.camera.fov;
      c.guns = makeGuns(c);
    c.arms402 = makeArms(c);
    attachPlayerBody(c);
      buildHud(c);
      mountSharedTouch(c);
      installInput(c);
      resize(c);
      panel(c, 'LOADING ZOMBIES…', false);

      for (const name of ORDER) {
        const m = modules.get(name);
        if (!m) continue;
        c.initialized.push(name);
        if (m.init) await m.init(c);
        if (token !== session || ctx !== c) return false;
      }
      if (c.map && typeof c.map === 'object') {
        if (c.map.object && !c.map.object.parent) sc.add(c.map.object);
        const spawn = c.map.spawn;
        if (spawn) {
          const pos = spawn.position || spawn;
          if (Array.isArray(pos)) c.player.position.set(pos[0], pos[1], pos[2]);
          else c.player.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
          c.player.yaw = spawn.yaw || 0;
        }
      }
      c.defaultLight.visible = !(modules.get('visualz'));
      if (modules.has('dezign') && modules.get('dezign').customHud !== false) c.fallbackHud.style.display = 'none';
      panel(c, null);
      state = 'playing';
      c.last = 0;
      syncControlVisibility(c);
      for (const name of ORDER) {
        const m = modules.get(name);
        if (m && m.start) await m.start(c);
        if (token !== session || ctx !== c) return false;
      }
      emit('mode:start', {});
      return true;
    } catch (e) {
      console.error('[Zombies] enter failed', e);
      if (token === session) {
        await exitMode();
        notice('Zombies could not start. You are back at the main menu.');
      }
      return false;
    }
  }

  function getNormalRenderer() { return typeof renderer !== 'undefined' ? renderer : null; }

  function renderFrame(c, now) {
    const dt = c.last ? Math.min(.05, Math.max(0, (now - c.last) / 1000)) : 0;
    c.last = now;
    pollPad(c, dt);
    if (state === 'playing') {
      c.time += dt;
      move(c, dt);
      updateCamera(c, dt);
      const anim = modules.get('animations');
      c.guns.update(dt, !(anim && anim.updateGun));
      const i = c.input;
      if (c.arms402) safe('arms402', () => c.arms402.update(c, dt));
      if (i.mouseFire || i.touchFire || i.padFire || i.tapFire) {
        const w = c.weapons[c.gunId];
        // Semi-automatic weapons fire once per press; repeat only while autoFire is enabled.
        if (w.autoFire || c.player.autoFire) c.guns.fire();
      }
      if (i.interactHeld) api.interact('hold', dt);
      if (c.meleeAnim > 0) c.meleeAnim = Math.max(0,c.meleeAnim-dt);
      updateViewControls(c,dt);
      for (const name of ORDER) {
        const m = modules.get(name);
        if (m && m.update) m.update(c, dt, c.time);
        if (ctx !== c) return;
        if (state !== 'playing') break;
      }
      if (anim && anim.updateGun) anim.updateGun(c, dt);
      updateCamera(c, dt);
    }
    if (ctx !== c) return;
    // Custom HUD updates must also reflect pause/game-over transitions.
    const dz = modules.get('dezign');
    if (dz && dz.renderHud) dz.renderHud(c, dt);
    c.fallbackUpdate();
    syncControlVisibility(c);
    if (c.phone) renderControlLabels();
    c.renderer.autoClear = true;
    c.renderer.render(c.scene, c.camera);
    c.renderer.autoClear = false;
    c.renderer.clearDepth();
    c.renderer.render(c.viewScene, c.viewCamera);
    c.renderer.autoClear = true;
  }

  function enforceAudioIsolation() {
    const a = audioState;
    if (!active() || !a) return;
    const t = W.performance.now();
    if (t - (a.lastCheck || 0) < 250) return;
    a.lastCheck = t;
    const track = W.__glxZombiesAudioTrack;
    if (track) {
      track.media.forEach(ref => {
        const m = ref.deref();
        if (!m) track.media.delete(ref);
        else if (!m.__glxZombieMedia && !m.paused) a.silenceMedia(m, true);
      });
      track.contexts.forEach(c => {
        if (!c.__glxZombieContext && c.state !== 'closed' && c.state !== 'suspended') a.silenceContext(c);
      });
    }
    const ost = W.__mainOst;
    if (ost && ost.players) Object.values(ost.players).forEach((p) => {
      if (p && p.a && !p.a.paused) a.silenceMedia(p.a, true);
    });
    a.contexts.forEach((_previous, c) => {
      if (c.state !== 'closed' && c.state !== 'suspended') a.silenceContext(c);
    });
    if (typeof AC !== 'undefined' && AC && AC.state !== 'closed' && AC.state !== 'suspended') a.silenceContext(AC);
  }

  let frameError = false;
  function hostFrame(now) {
    if (!active()) {
      // Should only occur if an already queued callback survives restoration.
      if (typeof frame === 'function' && frame !== hostFrame) return frame(now);
      return;
    }
    enforceAudioIsolation();
    W.requestAnimationFrame(function (t) {
      if (active()) hostFrame(t);
      else if (typeof frame === 'function') frame(t);
    });
    if (ctx && ctx.guns && state !== 'loading' && !frameError) {
      try { renderFrame(ctx, now); }
      catch (e) {
        frameError = true;
        console.error('[Zombies] frame failed', e);
        api.pause();
        panel(ctx, 'ZOMBIES ENCOUNTERED AN ERROR', false);
      }
    }
  }

  async function exitMode() {
    if (!active()) return false;
    const c = ctx;
    session++;
    if (c && c.clearInput) safe('clear input', () => c.clearInput());
    D.body.classList.remove('glx-zombies-touch-visible');
    emit('mode:exit', {});
    if (c) {
      try { c.signal.abort(); } catch (_) {}
      for (const name of c.initialized.slice().reverse()) {
        const m = modules.get(name);
        if (m && m.dispose) safe(name + '.dispose', () => m.dispose(c));
      }
      c.cleanups.splice(0).reverse().forEach(fn => safe('cleanup', fn));
      // Map, model and gun resources are shared or module-owned; modules dispose only what they own.
      // The shell releases cloned gun materials and the dedicated WebGL context.
      if (c.viewmodels) Object.keys(c.viewmodels).forEach(id => {
        const v = c.viewmodels[id];
        (v.materials || []).forEach(m => safe('gun material', () => m.dispose()));
      });
      if (c.renderer) {
        safe('renderer', () => {
          c.renderer.dispose();
          if (c.renderer.forceContextLoss) c.renderer.forceContextLoss();
        });
      }
      [c.scene, c.viewScene].forEach(s => { if (s) while (s.children.length) s.remove(s.children[0]); });
    }
    restoreAudio();
    if (overlay) overlay.remove();
    overlay = null; ctx = null;
    if (D.pointerLockElement && D.exitPointerLock) D.exitPointerLock();
    D.body.classList.remove('glx-zombies-active');
    state = 'menu';
    frameError = false;

    if (saved.redirected && typeof frame === 'function' && frame === saved.redirected) {
      frame = saved.frame;
    }
    if (typeof scene !== 'undefined' && saved.sceneVisible !== undefined) scene.visible = saved.sceneVisible;
    saved.restores.splice(0).reverse().forEach(fn => safe('restore', fn));

    const menu = D.getElementById('menu');
    if (typeof showScreen === 'function') showScreen('title');
    else if (menu) menu.classList.remove('hidden');
    if (typeof last !== 'undefined') last = W.performance.now();
    if (typeof keys !== 'undefined') Object.keys(keys).forEach(k => { keys[k] = false; });
    const a = audioState; audioState = null;
    restoreNormalAudio(a);
    mount();
    if (button && button.focus) { try { button.focus({preventScroll: true}); } catch (_) {} }
    saved.frame = null; saved.redirected = null; saved.sceneVisible = undefined;
    return true;
  }

  const api = {
    version: 1,
    get active() { return active(); },
    get state() { return state; },
    get context() { return ctx; },
    audio: audio,
    definitions: function () { return defs(); },
    register(name, mod) {
      name = String(name).replace(/^zombies-/, '');
      if (ORDER.indexOf(name) < 0) throw new Error('Unknown Zombies module: ' + name);
      if (!mod || typeof mod !== 'object') throw new Error('Invalid Zombies module');
      if (active()) throw new Error('Cannot replace Zombies modules during a session');
      if (modules.has(name)) throw new Error('Zombies module already registered: ' + name);
      modules.set(name, mod);
      return mod;
    },
    unregister(name) {
      if (active()) return false;
      return modules.delete(String(name).replace(/^zombies-/, ''));
    },
    getModule(name) { return modules.get(String(name).replace(/^zombies-/, '')) || null; },
    missing: missing,
    on: on, emit: emit,
    enter: enter, exit: exitMode,
    hostFrame: hostFrame,
    pause() {
      if (state !== 'playing' || !ctx) return;
      state = 'paused';
      ctx.clearInput();
      if (D.pointerLockElement && D.exitPointerLock) D.exitPointerLock();
      const dz = modules.get('dezign');
      if (dz && dz.showPause) dz.showPause(ctx); else panel(ctx, 'PAUSED', true);
      syncControlVisibility(ctx);
      renderControlLabels();
      emit('mode:pause', {});
    },
    resume() {
      if (state !== 'paused' || !ctx || frameError) return;
      state = 'playing'; ctx.last = 0;
      panel(ctx, null);
      const dz = modules.get('dezign');
      if (dz && dz.hideOverlay) dz.hideOverlay(ctx);
      renderControlLabels();
      syncControlVisibility(ctx);
      emit('mode:resume', {});
    },
    gameOver(summary) {
      if (!ctx || !active() || state === 'gameover') return;
      state = 'gameover'; ctx.clearInput();
      if (D.pointerLockElement && D.exitPointerLock) D.exitPointerLock();
      const dz = modules.get('dezign');
      if (dz && dz.showGameOver) dz.showGameOver(ctx, summary || Object.assign({}, ctx.game));
      else panel(ctx, 'GAME OVER', false);
      syncControlVisibility(ctx);
      emit('mode:gameover', {summary: summary || Object.assign({}, ctx.game)});
    },
    interact(phase, dt) {
      if (!ctx || state !== 'playing') return;
      const b = modules.get('bugz');
      if (b && b.interact) return b.interact(ctx, phase || 'press', dt || 0);
      return null;
    },
    control(action) { if (ctx && ctx.control) ctx.control(action); },
    controlSettings: CONTROL_SETTINGS,
    get buttonLayout() { return buttonLayout; },
    setButtonLayout: setButtonLayout,
    refreshControls: renderControlLabels,
    look(dx, dy) {
      if (!inPlaying()) return;
      ctx.player.yaw -= dx; ctx.player.pitch = Math.max(-1.5, Math.min(1.5, ctx.player.pitch - dy));
    }
  };

  function mount() {
    if (!D.body) return;
    const play = D.getElementById('playBtn');
    const parent = (play && play.parentElement) || D.getElementById('m65btns') || D.querySelector('#scr-title .titlecol');
    if (!parent) return;
    if (!button) {
      button = el('button');
      button.type = 'button';
      button.id = 'glxZombiesBtn';
      button.setAttribute('data-testid', 'title-zombies-button');
      button.setAttribute('aria-label', 'Zombies');
      button.appendChild(el('b', '', 'ZOMBIES'));
      button.appendChild(el('small', '', 'Survive the rounds'));
      button.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        enter();
      });
    }
    if (button.parentElement !== parent) {
      if (play && play.parentElement === parent) parent.insertBefore(button, play.nextSibling);
      else parent.appendChild(button);
    }
  }

  W.__glxZombies = api;
  const queued = W.__glxZombiesQueue || [];
  queued.splice(0).forEach(item => api.register(item[0], item[1]));
  mount();
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mount, {once: true});
  W.addEventListener('load', mount, {once: true});
})(window);
