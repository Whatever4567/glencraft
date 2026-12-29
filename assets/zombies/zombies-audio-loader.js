(function (W) {
  'use strict';
  if (!W || W.__glxZombiesAudio) return;

  var D = W.document || null;
  var MAX_VOICES = 12;
  var FADE = 2.5;
  var FILES = [
    'round_start', 'round_end', 'game_over',
    'zombie_groan_1', 'zombie_groan_2', 'zombie_groan_3',
    'zombie_snarl_1', 'zombie_snarl_2', 'zombie_sprint_1', 'zombie_sprint_2',
    'gun1_fire', 'gun1_reload', 'gun2_fire', 'gun2_reload',
    'gun_pap_fire', 'gun1_pap_fire', 'gun2_pap_fire',
    'mystery_box_jingle', 'mystery_box_laugh', 'pack_a_punch_jingle', 'pack_a_punch_upgrade',
    'perk_ironheart', 'perk_quickhand', 'perk_revive', 'perk_doublefire', 'perk_drink',
    'points_gain', 'buy_confirm', 'buy_denied', 'powerup_pickup',
    'lava_crackle_loop', 'dark_town_ambience_loop', 'zombies_tension_bed_loop',
    'dog_round_start', 'dog_round_end',
    'zombie_dog_bark_1', 'zombie_dog_bark_2', 'zombie_dog_snarl_1',
    'zombie_dog_lunge', 'zombie_dog_death',
    'zombie_brute_roar', 'zombie_crawler_hiss', 'zombie_runner_shriek'
  ];
  var GUNS = {
    '212': 'pistol', 'pistol': 'pistol', 'gun1': 'pistol', 'it.pistol': 'pistol', 'highland pistol': 'pistol',
    '213': 'rifle', 'musket': 'rifle', 'rifle': 'rifle', 'gun2': 'rifle', 'it.musket': 'rifle',
    'highland rifle': 'rifle', 'highland musket': 'rifle'
  };
  var PERKS = {
    ironheart: 'ironheart', juggernaut: 'ironheart', juggernog: 'ironheart', ironclad: 'ironheart',
    quickhand: 'quickhand', sleight: 'quickhand', speedcola: 'quickhand', swiftload: 'quickhand',
    revive: 'revive', quickrevive: 'revive', revivecore: 'revive',
    doublefire: 'doublefire', doubletap: 'doublefire', twinshot: 'doublefire',
    drink: 'drink'
  };
  var ZOMBIES = {
    groan: ['zombie_groan_1', 'zombie_groan_2', 'zombie_groan_3'],
    snarl: ['zombie_snarl_1', 'zombie_snarl_2'],
    sprint: ['zombie_sprint_1', 'zombie_sprint_2'],
    brute: ['zombie_brute_roar'],
    crawler: ['zombie_crawler_hiss'],
    shriek: ['zombie_runner_shriek']
  };
  var DOGS = Object.assign(Object.create(null), {
    bark: ['zombie_dog_bark_1', 'zombie_dog_bark_2'],
    snarl: ['zombie_dog_snarl_1'],
    lunge: ['zombie_dog_lunge'],
    death: ['zombie_dog_death']
  });
  var MAX_DOG_VOICES = 3, DOG_COOLDOWN = 140;
  var lastDog = -1e9, nextBark = 0, dogPending = [];

  var baseOverride = null;
  var audio = null, external = null;
  var hpf = null, comp = null, lpf = null, master = null, limiter = null;
  var buses = {}, modeGain = null;
  var buffers = Object.create(null), loading = Object.create(null), fallback = Object.create(null);
  var voices = [], loops = Object.create(null);
  var active = false, exiting = false, initialized = false;
  var generation = 0, pathVersion = 0, serial = 0;
  var poll = null, exitTimer = null, suspendTimer = null, fadeTimer = null;
  var explicitPaused = false, explicitMuted = false, held = false, gameOver = false;
  var levels = { master: 0.72, ambience: 0.75, music: 0.55 };
  var lava = 0, lastZombie = -1e9, lastVariant = Object.create(null), lastUi = Object.create(null);
  var modeLevel = 0, modeTransition = null;
  var unsubs = [];
  var errors = [];
  var lastLavaSample = 0;

  function now() { return Date.now(); }
  function clamp(v, a, b) {
    v = Number(v);
    if (!isFinite(v)) return a;
    return Math.max(a, Math.min(b, v));
  }
  function unit(v) { return clamp(v, 0, 1); }
  function later(fn, ms) { return W.setTimeout(fn, ms); }
  function cancel(id) { if (id !== null && id !== undefined) W.clearTimeout(id); return null; }
  function safePromise(p) { if (p && typeof p.catch === 'function') p.catch(function () {}); return p; }
  function truthy(v) {
    if (v === true || v === 1) return true;
    if (typeof v === 'string') {
      var s = v.toLowerCase();
      return s === '1' || s === 'true' || s === '';
    }
    return !!v;
  }
  function queryDisabled() {
    try {
      var q = W.location && W.location.search ? W.location.search.replace(/^\?/, '') : '';
      var parts = q.split('&');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var at = parts[i].indexOf('=');
        var k = at < 0 ? parts[i] : parts[i].slice(0, at);
        var v = at < 0 ? null : parts[i].slice(at + 1);
        try { k = decodeURIComponent(k); if (v !== null) v = decodeURIComponent(v); } catch (_) {}
        if (k.toLowerCase() !== 'nozombiesaudio') continue;
        if (v === null) return true;
        v = v.toLowerCase();
        if (v === '' || v === '1' || v === 'true') return true;
      }
    } catch (_) {}
    return false;
  }
  function disabled() {
    if (truthy(W.__noZombiesAudio) || queryDisabled()) return true;
    try {
      var ls = W.localStorage;
      if (ls) {
        var v = typeof ls.getItem === 'function' ? ls.getItem('glen_noZombiesAudio') : ls.glen_noZombiesAudio;
        if (v === '1') return true;
      }
    } catch (_) {}
    return false;
  }

  function normalizeBase(p) {
    p = p == null || p === '' ? 'assets/zombies/audio/' : String(p);
    return /\/$/.test(p) ? p : p + '/';
  }
  var currentBase = null;
  function base() {
    var b = baseOverride !== null ? normalizeBase(baseOverride) :
      normalizeBase(typeof W.__glxZombiesAudioBase === 'string' && W.__glxZombiesAudioBase ? W.__glxZombiesAudioBase : 'assets/zombies/audio/');
    if (currentBase !== b) {
      if (currentBase !== null) clearCache();
      currentBase = b;
    }
    return b;
  }
  function clearCache() {
    pathVersion++;
    buffers = Object.create(null);
    loading = Object.create(null);
    fallback = Object.create(null);
  }
  function url(name) {
    var embedded = W.__glxZombiesAudioData;
    if (embedded && typeof embedded[name] === 'string') return embedded[name];
    return base() + name + '.ogg';
  }

  function gameState() {
    var st = { paused: false, muted: false, sfx: 1, music: 1, scale: 1 };
    try {
      if (!external && typeof paused !== 'undefined' && paused) {
        try { if (typeof started === 'undefined' || started) st.paused = true; } catch (_) { st.paused = true; }
      }
    } catch (_) {}
    if (W.paused === true && !external) st.paused = true;
    if (W.__glxZombiesPaused) st.paused = true;
    if (W.__audioMuted || W.muted === true) st.muted = true;
    try {
      var s = typeof SET !== 'undefined' ? SET : W.SET;
      if (s) {
        if (s.muted || s.mute) st.muted = true;
        if (s.vol != null && isFinite(+s.vol) && +s.vol <= 0) st.muted = true;
        if (!external) {
          if (s.sfx != null && isFinite(+s.sfx)) st.sfx = unit(+s.sfx);
          if (s.music != null && isFinite(+s.music)) st.music = unit(+s.music);
          if (s.sfx != null && s.music != null && +s.sfx <= 0 && +s.music <= 0) st.muted = true;
        }
      }
    } catch (_) {}
    if (explicitPaused) st.paused = true;
    if (explicitMuted || levels.master <= 0) st.muted = true;
    st.hidden = !!(D && D.hidden);
    return st;
  }

  function ramp(param, value, seconds) {
    if (!param || !audio) return;
    var t = audio.currentTime;
    try {
      var cur = param.value;
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
      else {
        param.cancelScheduledValues(t);
        param.setValueAtTime(cur, t);
      }
      if (seconds > 0) param.linearRampToValueAtTime(value, t + seconds);
      else param.setValueAtTime(value, t);
    } catch (_) {
      param.value = value;
    }
  }
  function gainNode(value, dest) {
    var g = audio.createGain();
    g.gain.value = value;
    if (dest) g.connect(dest);
    return g;
  }
  function chain(destination) {
    var h = audio.createBiquadFilter();
    h.type = 'highpass'; h.frequency.value = 35; h.Q.value = 0.707;
    var c = audio.createDynamicsCompressor();
    c.threshold.value = -20; c.knee.value = 18; c.ratio.value = 4;
    c.attack.value = 0.004; c.release.value = 0.2;
    var l = audio.createBiquadFilter();
    l.type = 'lowpass'; l.frequency.value = 9000; l.Q.value = 0.5;
    var m = gainNode(levels.master);
    var lim = audio.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20;
    lim.attack.value = 0.001; lim.release.value = 0.1;
    var mode = gainNode(0);
    mode.connect(h); h.connect(c); c.connect(l); l.connect(m); m.connect(lim); lim.connect(destination);
    return { hpf: h, comp: c, lpf: l, master: m, limiter: lim, mode: mode };
  }
  var chains = [];

  function buildGraph() {
    if (audio && audio.state !== 'closed' && chains.length) return true;
    if (audio && audio.state === 'closed') {
      hardStop();
      audio = null;
      clearCache();
    }
    var C = W.AudioContext || W.webkitAudioContext;
    try {
      if (external && external.context && external.context.state !== 'closed') audio = external.context;
      else if (C) {
        // The Zombies shell silences unrelated contexts; never create a competing one.
        if (W.__glxZombies && W.__glxZombies.active && W.__glxZombies.context && W.__glxZombies.context.audio) {
          external = W.__glxZombies.context.audio;
          audio = external.context;
        }
        if (!audio) {
          audio = new C();
          audio.__glxZombieContext = true;
        }
      }
      if (!audio) return false;
      chains = [];
      if (external && external.sfx && external.music) {
        var sc = chain(external.sfx), mc = chain(external.music);
        chains.push(sc, mc);
        buses.sfx = gainNode(1, sc.mode);
        buses.ambience = gainNode(1, sc.mode);
        buses.music = gainNode(1, mc.mode);
        buses.jingle = gainNode(1, mc.mode);
      } else {
        var one = chain(audio.destination);
        chains.push(one);
        buses.sfx = gainNode(1, one.mode);
        buses.ambience = gainNode(1, one.mode);
        buses.music = gainNode(1, one.mode);
        buses.jingle = gainNode(1, one.mode);
      }
      hpf = chains[0].hpf; comp = chains[0].comp; lpf = chains[0].lpf;
      master = chains[0].master; limiter = chains[0].limiter; modeGain = chains[0].mode;
      return true;
    } catch (e) {
      errors.push(String(e && e.message || e));
      chains = []; audio = null; buses = {};
      return false;
    }
  }

  function decode(data) {
    return new Promise(function (resolve, reject) {
      try {
        var p = audio.decodeAudioData(data, resolve, reject);
        if (p && typeof p.then === 'function') p.then(resolve, reject);
      } catch (e) { reject(e); }
    });
  }
  function load(name) {
    base();
    if (buffers[name]) return Promise.resolve({ buffer: buffers[name] });
    if (fallback[name]) return Promise.resolve({ fallback: true });
    if (loading[name]) return loading[name];
    var u = url(name), version = pathVersion;
    if (!buildGraph() || typeof W.fetch !== 'function' || !audio.decodeAudioData) {
      fallback[name] = true;
      return Promise.resolve({ fallback: true });
    }
    var context = audio;
    var p = Promise.resolve().then(function () {
      return W.fetch(u);
    }).then(function (r) {
      if (!r || !r.ok) throw new Error('Audio load failed: ' + u);
      return r.arrayBuffer();
    }).then(function (data) {
      if (context !== audio || version !== pathVersion) return null;
      return decode(data);
    }).then(function (buffer) {
      if (version !== pathVersion) return null;
      if (!buffer) return null;
      buffers[name] = buffer;
      delete loading[name];
      return { buffer: buffer };
    }).catch(function (e) {
      if (version !== pathVersion) return null;
      delete loading[name];
      fallback[name] = true;
      errors.push(String(e && e.message || e));
      if (errors.length > 20) errors.shift();
      return { fallback: true };
    });
    loading[name] = p;
    return p;
  }

  function distanceGain(dist) {
    if (dist == null) return 1;
    dist = Number(dist);
    if (!isFinite(dist)) return 0;
    if (dist <= 3) return 1;
    var max = 42;
    if (dist >= max) return 0;
    var inv = 3 / (3 + 0.65 * (dist - 3));
    var tail = 1 - Math.pow((dist - 3) / (max - 3), 3);
    return unit(inv * tail);
  }

  function disconnect(v) {
    (v.nodes || []).forEach(function (n) { try { n.disconnect(); } catch (_) {} });
    v.nodes = [];
  }
  function remove(v) {
    var i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    if (v.loop && loops[v.name] === v) delete loops[v.name];
  }
  function finish(v) {
    if (!v || v.done) return;
    v.done = true;
    cancel(v.stopTimer);
    remove(v);
    if (v.media) {
      try { v.media.pause(); v.media.removeAttribute && v.media.removeAttribute('src'); } catch (_) {}
      v.media.onended = null; v.media.onerror = null;
    }
    if (v.source) {
      v.source.onended = null;
      try { v.source.stop(); } catch (_) {}
    }
    disconnect(v);
    updateDuck();
  }
  function stopVoice(v, seconds) {
    if (!v || v.done) return;
    if (!seconds || held) { finish(v); return; }
    v.stopping = true;
    if (v.gain) ramp(v.gain.gain, 0, seconds);
    v.fadeFrom = htmlValue(v);
    if (v.media) v.htmlTarget = 0;
    cancel(v.stopTimer);
    v.stopTimer = later(function () { finish(v); }, seconds * 1000 + 20);
  }

  function htmlValue(v) {
    return v.media ? Number(v.media.volume || 0) : 0;
  }
  function duckFactor(kind) {
    var duck = false;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i];
      if (!v.done && !v.stopping && v.duck) { duck = true; break; }
    }
    if (kind === 'music') return duck ? 0.38 : 1;
    if (kind === 'ambience') return duck ? 0.72 : 1;
    return 1;
  }
  var lastDuck = false;
  function updateDuck() {
    var d = duckFactor('music') < 1;
    if (d === lastDuck) return;
    lastDuck = d;
    applyMix(0.35);
  }
  function mixValues() {
    var g = gameState();
    var quiet = held || g.paused || g.hidden || g.muted;
    return {
      sfx: g.sfx,
      music: levels.music * g.music * duckFactor('music') * (quiet ? 0.25 : 1),
      ambience: levels.ambience * g.sfx * duckFactor('ambience') * (quiet ? 0.35 : 1),
      jingle: levels.music <= 0 ? 0 : g.music * Math.min(1, levels.music / 0.55),
      master: g.muted ? 0 : levels.master * (quiet ? 0.35 : 1)
    };
  }
  var applied = '';
  function applyMix(seconds) {
    var m = mixValues();
    var g = gameState();
    if (audio && chains.length) {
      chains.forEach(function (c) { if (c.master.gain.value !== m.master || seconds != null) ramp(c.master.gain, m.master, seconds == null ? 0.12 : seconds); });
      ramp(buses.sfx.gain, m.sfx, 0.05);
      ramp(buses.music.gain, m.music, seconds == null ? 0.12 : seconds);
      ramp(buses.ambience.gain, m.ambience, seconds == null ? 0.12 : seconds);
      if (buses.jingle) ramp(buses.jingle.gain, levels.music <= 0 ? 0 : g.music * Math.min(1, levels.music / 0.55), 0.1);
    }
    applied = JSON.stringify(m);
    updateHtml();
  }

  function modeValue() {
    if (!modeTransition) return modeLevel;
    var x = unit((now() - modeTransition.start) / (modeTransition.duration * 1000 || 1));
    return modeTransition.from + (modeTransition.to - modeTransition.from) * x;
  }
  function setModeGain(to, seconds) {
    var from = modeValue();
    modeLevel = to;
    modeTransition = seconds > 0 ? { from: from, to: to, start: now(), duration: seconds } : null;
    chains.forEach(function (c) {
      // Set the fade origin explicitly for browsers that report automation differently.
      var p = c.mode.gain, t = audio.currentTime;
      try {
        p.cancelScheduledValues(t);
        p.setValueAtTime(c.modeTracked == null ? p.value : from, t);
        if (seconds > 0) p.linearRampToValueAtTime(to, t + seconds);
        else p.setValueAtTime(to, t);
      } catch (_) { p.value = to; }
      c.modeTracked = to;
    });
    ensureHtmlFade();
  }

  function busFor(v) {
    if (v.loop) return v.name === 'zombies_tension_bed_loop' ? 'music' : 'ambience';
    return v.musical && buses.jingle ? 'jingle' : 'sfx';
  }

  function updateHtml() {
    if (fadeTimer === null) {
      var any = voices.some(function (v) { return v.media; });
      if (!any) return;
    }
    var m = mixValues();
    voices.forEach(function (v) {
      if (!v.media || v.done) return;
      var b = busFor(v);
      var target = v.stopping ? 0 : v.volume * m[b] * m.master * modeValue();
      if (v.loop) {
        // per-loop fade is advanced by the fallback timer
        target = modeValue() * m[b] * m.master * v.level;
      }
      v.media.volume = unit(target);
    });
  }
  function ensureHtmlFade() {
    if (fadeTimer !== null) return;
    if (!voices.some(function (v) { return v.media; })) return;
    fadeTimer = W.setInterval(function () {
      var moving = false, t = now();
      voices.slice().forEach(function (v) {
        if (!v.media || v.done) return;
        if (v.loop && v.tween) {
          var x = unit((t - v.tween.start) / v.tween.ms);
          v.level = v.tween.from + (v.tween.to - v.tween.from) * x;
          if (x >= 1) v.tween = null; else moving = true;
        }
        if (v.stopping && !v.loop) {
          v.volume *= 0.8;
          moving = true;
        }
      });
      if (modeTransition) {
        if (t - modeTransition.start < modeTransition.duration * 1000) moving = true;
        else modeTransition = null;
      }
      updateHtml();
      if (!moving || !voices.some(function (v) { return v.media; })) {
        W.clearInterval(fadeTimer); fadeTimer = null;
      }
    }, 40);
  }

  function reserve(priority) {
    var activeVoices = voices.slice();
    activeVoices.forEach(function (v) {
      if (v.source && !v.done && v.endAt != null && audio && audio.currentTime >= v.endAt + 0.05) finish(v);
    });
    if (voices.length < MAX_VOICES) return true;
    // Background loops are retained. Steal the lowest-priority, oldest effect.
    var candidates = voices.filter(function (v) { return !v.loop && !v.done; });
    candidates.sort(function (a, b) {
      if (a.stopping !== b.stopping) return a.stopping ? -1 : 1;
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.id - b.id;
    });
    var victim = candidates[0];
    if (!victim || victim.priority > priority && !victim.stopping) return false;
    finish(victim);
    return voices.length < MAX_VOICES;
  }

  function createVoice(name, data, o, isLoop) {
    var v = {
      id: ++serial, name: name, loop: !!isLoop, done: false, stopping: false,
      group: o.group || '', priority: o.priority == null ? 2 : o.priority,
      volume: o.volume == null ? 1 : o.volume, level: isLoop ? 0 : 1,
      rate: o.rate || 1, duck: !!o.duck, musical: !!o.musical, nodes: []
    };
    if (data.buffer && audio && chains.length) {
      var src = audio.createBufferSource();
      src.buffer = data.buffer;
      src.loop = !!isLoop;
      src.playbackRate.value = v.rate;
      v.source = src;
      v.gain = gainNode(isLoop ? 0 : v.volume, null);
      src.connect(v.gain);
      var end = v.gain;
      if (!isLoop && distanceFilterNeeded(o) && audio.createBiquadFilter) {
        var f = audio.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = Math.max(900, 9000 * (0.25 + 0.75 * distanceGain(o.dist)));
        f.Q.value = 0.5;
        end.connect(f); end = f; v.nodes.push(f);
      }
      if (o.pan && audio.createStereoPanner) {
        var pan = audio.createStereoPanner();
        pan.pan.value = clamp(o.pan, -1, 1);
        end.connect(pan); end = pan; v.nodes.push(pan);
      }
      end.connect(buses[busFor(v)]);
      v.nodes.push(src, v.gain);
      voices.push(v);
      if (isLoop) loops[name] = v;
      src.onended = function () { finish(v); };
      try {
        src.start(audio.currentTime);
        if (!isLoop) v.endAt = audio.currentTime + (data.buffer.duration || 0) / v.rate;
      } catch (e) {
        finish(v);
        return null;
      }
    } else {
      if (typeof W.Audio !== 'function') return null;
      var media;
      try { media = new W.Audio(url(name)); } catch (_) { return null; }
      media.preload = 'auto';
      media.loop = !!isLoop;
      try { media.playbackRate = v.rate; } catch (_) {}
      if (external && external.registerMedia) external.registerMedia(media);
      else media.__glxZombieMedia = true;
      v.media = media;
      voices.push(v);
      if (isLoop) loops[name] = v;
      media.onended = function () { finish(v); };
      media.onerror = function () { finish(v); };
      updateHtml();
      try {
        var p = media.play();
        if (p && p.catch) p.catch(function (e) {
          if (!e || e.name !== 'AbortError') finish(v);
        });
      } catch (_) { finish(v); return null; }
    }
    updateDuck();
    return v;
  }
  function distanceFilterNeeded(o) { return o.dist != null && Number(o.dist) > 12; }

  function loopLevel(v, value, seconds) {
    if (!v || v.done) return;
    cancel(v.lavaTimer); v.lavaTimer = null;
    if (v.gain) ramp(v.gain.gain, value, seconds);
    if (v.media) {
      v.tween = { from: v.level, to: value, start: now(), ms: Math.max(1, seconds * 1000) };
      ensureHtmlFade();
    } else v.level = value;
    v.target = value;
  }
  var pendingLoops = Object.create(null);
  function startLoop(name) {
    if (!active || disabled()) return Promise.resolve(false);
    if (loops[name] && !loops[name].done) {
      loops[name].stopping = false;
      cancel(loops[name].stopTimer);
      loops[name].stopTimer = null;
      return Promise.resolve(true);
    }
    if (pendingLoops[name]) return pendingLoops[name];
    var gen = generation;
    var p = load(name).then(function (data) {
      if (pendingLoops[name] === p) delete pendingLoops[name];
      if (!data || gen !== generation || !active || disabled()) return false;
      if (loops[name] && !loops[name].done) return true;
      if (!reserve(10)) return false;
      var v = createVoice(name, data, { priority: 10, volume: 1 }, true);
      if (!v) return false;
      loopLevel(v, name === 'lava_crackle_loop' ? lava : 1, name === 'lava_crackle_loop' ? 0.8 : 0);
      return true;
    });
    pendingLoops[name] = p;
    return p;
  }

  function checkDisabled() {
    if (!disabled()) return false;
    if (active || exiting || voices.length || poll !== null) shutdown();
    return true;
  }

  function play(name, o) {
    o = o || {};
    if (checkDisabled() || !active) return Promise.resolve(false);
    syncState();
    if (held) return Promise.resolve(false);
    var gen = generation, requested = now();
    function start(data) {
      if (!data || gen !== generation || !active || checkDisabled() || held) return false;
      var late = now() - requested;
      if (late > (o.maxDelay || (o.duck ? 1500 : 450))) return false;
      if (o.group) {
        voices.slice().forEach(function (v) {
          if (!v.loop && v.group === o.group) stopVoice(v, 0.08);
        });
      }
      if (o.beforeStart && !o.beforeStart()) return false;
      if (!reserve(o.priority == null ? 2 : o.priority)) return false;
      return !!createVoice(name, data, o, false);
    }
    base();
    if (buffers[name] && audio && audio.state !== 'closed') return Promise.resolve(start({ buffer: buffers[name] }));
    if (fallback[name]) return Promise.resolve(start({ fallback: true }));
    return load(name).then(start);
  }

  function hardStop() {
    generation++;
    voices.slice().forEach(finish);
    voices = [];
    loops = Object.create(null);
    pendingLoops = Object.create(null);
    if (fadeTimer !== null) { W.clearInterval(fadeTimer); fadeTimer = null; }
  }
  function stopPolling() {
    if (poll !== null) { W.clearInterval(poll); poll = null; }
    removeGesture();
  }
  var gestureInstalled = false;
  function unlock() {
    if (!active || disabled()) { removeGesture(); return; }
    if (audio && audio.state === 'suspended' && !held) safePromise(audio.resume());
  }
  function addGesture() {
    if (gestureInstalled || !W.addEventListener) return;
    gestureInstalled = true;
    W.addEventListener('pointerdown', unlock, true);
    W.addEventListener('keydown', unlock, true);
    W.addEventListener('touchend', unlock, true);
  }
  function removeGesture() {
    if (!gestureInstalled || !W.removeEventListener) return;
    gestureInstalled = false;
    W.removeEventListener('pointerdown', unlock, true);
    W.removeEventListener('keydown', unlock, true);
    W.removeEventListener('touchend', unlock, true);
  }

  function suspendOwned() {
    if (!audio || held === false) return;
    if (audio.state === 'running' && audio.suspend) {
      audio.__glxSuspendedByPack = true;
      safePromise(audio.suspend());
    }
  }
  function syncState() {
    if (checkDisabled()) return;
    var g = gameState();
    var shouldHold = !!(g.hidden || g.paused || g.muted);
    if (shouldHold !== held) {
      held = shouldHold;
      applyMix(0.15);
      if (held) {
        cancel(suspendTimer);
        voices.forEach(function (v) { if (v.media) { try { v.media.pause(); } catch (_) {} } });
        if (audio) {
          suspendTimer = later(function () {
            suspendTimer = null;
            suspendOwned();
          }, 180);
        }
      } else {
        cancel(suspendTimer); suspendTimer = null;
        if (audio && (active || exiting) && audio.state !== 'closed') {
          audio.__glxSuspendedByPack = false;
          if (audio.state === 'suspended' && audio.resume) safePromise(audio.resume());
        }
        voices.forEach(function (v) {
          if (v.media && !v.done) {
            try { safePromise(v.media.play()); } catch (_) {}
          }
        });
      }
    } else {
      var m = JSON.stringify(mixValues());
      if (m !== applied && (active || exiting)) applyMix(0.2);
    }
  }

  function init(options) {
    if (checkDisabled()) return Promise.resolve(false);
    if (options && options.audio && options.audio.context) attach(options.audio);
    if (options && options.basePath) setBasePath(options.basePath);
    buildGraph();
    initialized = true;
    installListeners();
    if (audio && audio.state === 'suspended' && !held) safePromise(audio.resume());
    var order = ['dark_town_ambience_loop', 'zombies_tension_bed_loop', 'gun1_fire', 'gun2_fire'].concat(FILES);
    var seen = Object.create(null);
    order = order.filter(function (n) { if (seen[n]) return false; seen[n] = 1; return true; });
    var index = 0, version = base() && pathVersion;
    function worker() {
      if (index >= order.length || disabled() || version !== pathVersion) return Promise.resolve();
      var n = order[index++];
      return load(n).then(worker);
    }
    // Limit parallel decoding to reduce memory spikes on phones.
    if (initPromise && initVersion === pathVersion && initContext === audio) return initPromise;
    initVersion = pathVersion; initContext = audio;
    var thisPromise = Promise.all([worker(), worker(), worker()]).then(function () {
      if (initPromise === thisPromise) initPromise = null;
      return !disabled();
    });
    initPromise = thisPromise;
    return initPromise;
  }
  var initPromise = null, initVersion = -1, initContext = null;

  function setBasePath(p) {
    var next = p == null || p === '' ? normalizeBase(W.__glxZombiesAudioBase || 'assets/zombies/audio/') : normalizeBase(p);
    if (base() === next) return currentBase;
    baseOverride = p == null || p === '' ? null : next;
    base();
    if (active) init();
    return currentBase;
  }

  function finishExit() {
    exitTimer = cancel(exitTimer);
    exiting = false;
    hardStop();
    stopPolling();
    suspendTimer = cancel(suspendTimer);
    setModeGain(0, 0);
    if (audio && !external && audio.state === 'running' && audio.suspend) {
      safePromise(audio.suspend());
      audio.__glxSuspendedByPack = true;
    }
    held = false;
    removeVisibility();
  }

  function setModeActive(on) {
    if (on) {
      if (checkDisabled()) return Promise.resolve(false);
      if (active) {
        startLoop('dark_town_ambience_loop');
        if (!gameOver) startLoop('zombies_tension_bed_loop');
        if (lava > 0) startLoop('lava_crackle_loop');
        return Promise.resolve(true);
      }
      var reenter = exiting;
      if (reenter) {
        voices.slice().forEach(function (v) {
          if (!v.loop) finish(v);
          else {
            v.stopping = false;
            cancel(v.stopTimer); v.stopTimer = null;
            loopLevel(v, v.name === 'lava_crackle_loop' ? lava : 1, 0.1);
          }
        });
        exitTimer = cancel(exitTimer);
        exiting = false;
      }
      active = true; gameOver = false;
      buildGraph();
      installListeners();
      var g = gameState();
      held = !!(g.hidden || g.paused || g.muted);
      if (audio && !held && audio.state === 'suspended') {
        audio.__glxSuspendedByPack = false;
        safePromise(audio.resume());
      }
      applyMix(0);
      setModeGain(1, FADE);
      addGesture();
      if (poll === null) poll = W.setInterval(syncState, 250);
      init();
      var starts = [startLoop('dark_town_ambience_loop'), startLoop('zombies_tension_bed_loop')];
      if (lava > 0) starts.push(startLoop('lava_crackle_loop'));
      return Promise.all(starts).then(function () { return active && !disabled(); });
    }
    if (!active) return Promise.resolve(false);
    active = false;
    generation++;
    pendingLoops = Object.create(null);
    stopPolling();
    if (held || !voices.length) {
      finishExit();
      return Promise.resolve(true);
    }
    exiting = true;
    setModeGain(0, FADE);
    voices.slice().forEach(function (v) { stopVoice(v, FADE); });
    ensureHtmlFade();
    exitTimer = later(finishExit, FADE * 1000 + 30);
    return Promise.resolve(true);
  }

  function stopAll() {
    hardStop();
    lava = 0;
    if (exiting) finishExit();
    return true;
  }
  function shutdown() {
    active = false; exiting = false;
    exitTimer = cancel(exitTimer);
    suspendTimer = cancel(suspendTimer);
    hardStop();
    stopPolling();
    removeVisibility();
    setModeGain(0, 0);
    if (audio && !external && audio.state === 'running' && audio.suspend) safePromise(audio.suspend());
    held = false;
  }

  var visibilityInstalled = false;
  function onVisibility() { syncState(); }
  function installListeners() {
    if (visibilityInstalled) return;
    visibilityInstalled = true;
    if (D && D.addEventListener) D.addEventListener('visibilitychange', onVisibility);
    if (W.addEventListener) {
      W.addEventListener('storage', onVisibility);
      W.addEventListener('pagehide', onPageHide);
      W.addEventListener('glx-zombies-pause', onPauseEvent);
      W.addEventListener('glx-zombies-resume', onResumeEvent);
    }
  }
  function removeVisibility() {
    if (!visibilityInstalled) return;
    visibilityInstalled = false;
    if (D && D.removeEventListener) D.removeEventListener('visibilitychange', onVisibility);
    if (W.removeEventListener) {
      W.removeEventListener('storage', onVisibility);
      W.removeEventListener('pagehide', onPageHide);
      W.removeEventListener('glx-zombies-pause', onPauseEvent);
      W.removeEventListener('glx-zombies-resume', onResumeEvent);
    }
  }
  function onPageHide() { shutdown(); }
  function onPauseEvent() { setPaused(true); }
  function onResumeEvent() { setPaused(false); }
  function setPaused(v) { explicitPaused = !!v; syncState(); return explicitPaused; }
  function setMuted(v) { explicitMuted = !!v; syncState(); return explicitMuted; }

  function gun(id) {
    if (id && typeof id === 'object') id = id.id != null ? id.id : id.key;
    if (id == null) return null;
    return GUNS[String(id).toLowerCase()] || null;
  }
  function vol(o, baseVol) { return baseVol * (o && o.volume != null ? unit(o.volume) : 1); }
  function positional(o, out) {
    o = o || {};
    if (o.dist != null) {
      out.dist = o.dist;
      out.volume *= distanceGain(o.dist);
    }
    if (o.pan != null) out.pan = o.pan;
    return out;
  }
  function no() { return Promise.resolve(false); }

  function playRoundStart(roundNum) {
    var n = Number(roundNum) || 1;
    var rate = n >= 10 ? 0.97 : 1;
    return play('round_start', { volume: 0.85, priority: 9, group: 'round', duck: true, musical: true, rate: rate });
  }
  function playRoundEnd(roundNum) {
    return play('round_end', { volume: 0.8, priority: 9, group: 'round', duck: true, musical: true });
  }
  function playDogRoundStart(roundNum) {
    var n = Number(roundNum) || 5;
    var rate = n >= 15 ? 0.97 : 1;
    return play('dog_round_start', { volume: 0.85, priority: 9, group: 'round', duck: true, musical: true, rate: rate });
  }
  function playDogRoundEnd(roundNum) {
    return play('dog_round_end', { volume: 0.8, priority: 9, group: 'round', duck: true, musical: true });
  }
  function playGameOver() {
    if (checkDisabled() || !active) return no();
    gameOver = true;
    voices.slice().forEach(function (v) {
      if (!v.loop) stopVoice(v, 0.25);
    });
    if (loops.zombies_tension_bed_loop) loopLevel(loops.zombies_tension_bed_loop, 0, 1.2);
    if (loops.dark_town_ambience_loop) loopLevel(loops.dark_town_ambience_loop, 0.45, 1.2);
    if (loops.lava_crackle_loop) loopLevel(loops.lava_crackle_loop, 0, 1.2);
    return play('game_over', { volume: 0.9, priority: 10, group: 'round', duck: true, musical: true });
  }

  function playZombie(kind, opts) {
    opts = opts || {};
    var list = ZOMBIES[String(kind || '').toLowerCase()];
    if (!list || !active || checkDisabled()) return no();
    var mob = opts.mob || opts.zombie || opts.entity;
    if (mob && (mob.dead || mob.alive === false || (mob.hp != null && mob.hp <= 0))) return no();
    if (opts.dead) return no();
    var dist = opts.dist == null ? 0 : opts.dist;
    if (distanceGain(dist) <= 0.015) return no();
    var t = now();
    var zombieVoices = voices.filter(function (v) { return !v.done && v.name.indexOf('zombie_') === 0 && v.name.indexOf('zombie_dog_') !== 0 && !v.loop; });
    if (t - lastZombie < 110) return no();
    if (zombieVoices.length >= 4) {
      if (kind !== 'snarl') return no();
      var far = zombieVoices.slice().sort(function (a, b) { return a.volume - b.volume; })[0];
      if (far.volume > 0.5 * distanceGain(dist)) return no();
      finish(far);
    }
    var choices = list.filter(function (n) { return n !== lastVariant[kind]; });
    var name = choices[Math.floor(Math.random() * choices.length)] || list[0];
    lastVariant[kind] = name;
    lastZombie = t;
    var rate = clamp(1 + (Math.random() * 2 - 1) * 0.08, 0.92, 1.08);
    return play(name, positional(opts, {
      volume: vol(opts, 0.72), rate: rate,
      priority: kind === 'snarl' ? 4 : kind === 'sprint' ? 3 :
        (ZOMBIES.brute === list || ZOMBIES.shriek === list) ? 4 : 2
    }));
  }

  function dogVoices() {
    return voices.filter(function (v) { return !v.done && !v.loop && v.name.indexOf('zombie_dog_') === 0; });
  }
  function dogVictim(priority, volume) {
    var list = dogVoices();
    list.sort(function (a, b) {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.volume - b.volume;
    });
    var v = list[0];
    if (v && (v.priority < priority || (priority >= 4 && v.priority === priority && v.volume < volume))) return v;
    return null;
  }

  function playZombieDog(kind, opts) {
    opts = opts || {};
    if (typeof kind !== 'string') return no();
    kind = kind.toLowerCase();
    var list = DOGS[kind];
    if (!list || checkDisabled() || !active) return no();
    syncState();
    if (held) return no();
    // A death cue is normally sent after the mob has already died.
    if (kind !== 'death') {
      var mob = opts.mob || opts.dog || opts.zombie || opts.entity;
      if (mob && (mob.dead || mob.alive === false || (mob.hp != null && mob.hp <= 0))) return no();
      if (opts.dead) return no();
    }
    var dist = opts.dist == null ? 0 : opts.dist;
    if (distanceGain(dist) <= 0.015) return no();
    var t = now();
    if (t >= lastDog && t - lastDog < DOG_COOLDOWN) return no();

    var priority = kind === 'lunge' || kind === 'death' ? 4 : 3;
    var o = positional(opts, {
      volume: vol(opts, kind === 'snarl' ? 0.68 : 0.76),
      rate: clamp(1 + (Math.random() * 2 - 1) * 0.08, 0.92, 1.08),
      priority: priority
    });
    var current = dogVoices().length;
    if (current >= MAX_DOG_VOICES && !dogVictim(priority, o.volume)) return no();
    if (current + dogPending.length >= MAX_DOG_VOICES && current < MAX_DOG_VOICES) return no();

    var name = kind === 'bark' ? list[nextBark] : list[0];
    if (kind === 'bark') nextBark = (nextBark + 1) % list.length;
    lastDog = t;

    var token = {};
    dogPending.push(token);
    o.beforeStart = function () {
      if (dogVoices().length < MAX_DOG_VOICES) return true;
      var victim = dogVictim(priority, o.volume);
      if (!victim) return false;
      finish(victim);
      return true;
    };
    function done(result) {
      var i = dogPending.indexOf(token);
      if (i >= 0) dogPending.splice(i, 1);
      return result;
    }
    return play(name, o).then(done, function (err) { done(false); throw err; });
  }

  function playGunFire(gunId, opts) {
    opts = opts || {};
    var g = gun(gunId);
    if (!g) return no();
    var pap = !!(opts.pap || opts.packed);
    var name = g === 'pistol' ? (pap ? 'gun1_pap_fire' : 'gun1_fire') : (pap ? 'gun2_pap_fire' : 'gun2_fire');
    if (pap && opts.genericPap) name = 'gun_pap_fire';
    var o = positional(opts, {
      volume: vol(opts, g === 'pistol' ? 0.68 : 0.78),
      priority: 6, rate: 1 + (Math.random() * 2 - 1) * 0.025
    });
    return play(name, o);
  }
  function playGunReload(gunId, opts) {
    opts = opts || {};
    var g = gun(gunId);
    if (!g) return no();
    var nominal = g === 'pistol' ? 1.6 : 2.4;
    var rate = 1;
    if (opts.duration > 0) rate = clamp(nominal / Number(opts.duration), 0.5, 2);
    return play(g === 'pistol' ? 'gun1_reload' : 'gun2_reload', {
      volume: vol(opts, 0.65), priority: 4, group: 'reload', rate: rate
    });
  }
  function playMysteryBox(phase) {
    if (phase === 'spin') return play('mystery_box_jingle', { volume: 0.75, priority: 7, group: 'box', duck: true, musical: true });
    if (phase === 'laugh') return play('mystery_box_laugh', { volume: 0.75, priority: 7, group: 'box', duck: true });
    return no();
  }
  function playPackAPunch(phase) {
    if (phase === 'jingle') return play('pack_a_punch_jingle', { volume: 0.78, priority: 7, group: 'pap', duck: true, musical: true });
    if (phase === 'upgrade') return play('pack_a_punch_upgrade', { volume: 0.78, priority: 7, group: 'pap-upgrade', duck: true });
    return no();
  }
  function playPerk(perkId) {
    var key = String(perkId || '').toLowerCase().replace(/[^a-z]/g, '');
    if (key.indexOf('perk') === 0) key = key.slice(4);
    var p = PERKS[key];
    if (!p) return no();
    if (p === 'drink') return play('perk_drink', { volume: 0.7, priority: 5, group: 'drink' });
    return play('perk_' + p, { volume: 0.76, priority: 7, group: 'perk', duck: true, musical: true });
  }
  function throttled(key, ms) {
    var t = now();
    if (lastUi[key] != null && t - lastUi[key] < ms) return true;
    lastUi[key] = t;
    return false;
  }
  function playPoints() {
    if (!active || checkDisabled() || throttled('points', 65)) return no();
    return play('points_gain', { volume: 0.38, priority: 1, rate: 1 + (Math.random() * 2 - 1) * 0.04 });
  }
  function playBuy() { return play('buy_confirm', { volume: 0.7, priority: 5 }); }
  function playDenied() {
    if (!active || checkDisabled() || throttled('denied', 180)) return no();
    return play('buy_denied', { volume: 0.65, priority: 3 });
  }
  function playPowerup() { return play('powerup_pickup', { volume: 0.75, priority: 6, duck: true }); }

  function setLavaProximity(v) {
    var next = unit(v);
    if (next === lava && (!active || next === 0 || loops.lava_crackle_loop || pendingLoops.lava_crackle_loop)) return lava;
    lava = next;
    if (checkDisabled() || !active || gameOver) return lava;
    var l = loops.lava_crackle_loop;
    if (l && !l.done) {
      loopLevel(l, lava, 0.8);
      if (lava === 0) {
        l.lavaTimer = later(function () {
          l.lavaTimer = null;
          if (lava === 0 && !l.done) finish(l);
        }, 850);
      }
    } else if (lava > 0) startLoop('lava_crackle_loop');
    return lava;
  }
  function setAmbienceLevel(v) { levels.ambience = unit(v); applyMix(0.25); return levels.ambience; }
  function setMusicLevel(v) { levels.music = unit(v); applyMix(0.25); return levels.music; }
  function setMasterVolume(v) {
    levels.master = unit(v);
    syncState();
    applyMix(0.1);
    return levels.master;
  }

  function attach(a) {
    if (!a || !a.context) return false;
    if (external === a && audio === a.context) return true;
    if (audio && audio !== a.context) disposeGraph();
    external = a;
    return buildGraph();
  }
  function disposeGraph() {
    shutdown();
    chains.forEach(function (c) {
      [c.mode, c.hpf, c.comp, c.lpf, c.master, c.limiter].forEach(function (n) { try { n.disconnect(); } catch (_) {} });
    });
    var old = audio;
    var wasExternal = !!external;
    audio = null; chains = []; buses = {};
    if (old && !wasExternal && old.close && old.state !== 'closed') safePromise(old.close());
    external = null;
    clearCache();
    initPromise = null;
    initialized = false;
  }

  function status() {
    return {
      initialized: initialized, active: active, exiting: exiting, disabled: disabled(),
      basePath: base(), voices: voices.length, maxVoices: MAX_VOICES,
      sfxVoices: voices.filter(function (v) { return !v.loop; }).length,
      playing: voices.map(function (v) { return v.name; }),
      loops: Object.keys(loops),
      loaded: Object.keys(buffers).length,
      fallback: Object.keys(fallback),
      lava: lava, paused: held,
      masterVolume: levels.master, ambienceLevel: levels.ambience, musicLevel: levels.music,
      polling: poll !== null, contextState: audio ? audio.state : 'none',
      errors: errors.slice()
    };
  }

  var api = {
    init: init, setModeActive: setModeActive,
    playRoundStart: playRoundStart, playRoundEnd: playRoundEnd, playGameOver: playGameOver,
    playDogRoundStart: playDogRoundStart, playDogRoundEnd: playDogRoundEnd,
    playZombieDog: playZombieDog,
    playZombie: playZombie, playGunFire: playGunFire, playGunReload: playGunReload,
    playMysteryBox: playMysteryBox, playPackAPunch: playPackAPunch, playPerk: playPerk,
    playPoints: playPoints, playBuy: playBuy, playDenied: playDenied, playPowerup: playPowerup,
    setLavaProximity: setLavaProximity,
    setAmbienceLevel: setAmbienceLevel, setMusicLevel: setMusicLevel, setMasterVolume: setMasterVolume,
    stopAll: stopAll, status: status, setBasePath: setBasePath,
    setPaused: setPaused, setMuted: setMuted, attach: attach,
    dispose: function () {
      unsubs.forEach(function (u) { try { u(); } catch (_) {} });
      unsubs = [];
      disposeGraph();
      explicitPaused = false;
      lava = 0;
      lastUi = Object.create(null);
    }
  };

  // Optional adapter for Grook's separate Zombies shell. Registration is inert.
  var module = {
    init: function (ctx) {
      if (disabled()) return;
      if (ctx && ctx.audio && ctx.audio.context) attach(ctx.audio);
      explicitPaused = false;
      var a = ctx && ctx.audio;
      if (a && a.register) {
        a.register('gun.fire', function (d, c) {
          var w = c && c.weapons && c.weapons[d.id];
          playGunFire(d.id, { pap: !!(d.pap || d.packed || (w && w.packed)) });
        });
        a.register('gun.reload', function (d, c) {
          var w = c && c.weapons && c.weapons[d.id];
          playGunReload(d.id, { duration: w && w.reloadTotal });
        });
        var cues = {
          roundStart: function (d) { return playRoundStart(d.round); },
          roundEnd: function (d) { return playRoundEnd(d.round); },
          gameOver: function () { return playGameOver(); },
          zombie: function (d) { return playZombie(d.kind, d); },
          dogRoundStart: function (d) { return playDogRoundStart(d && d.round); },
          dogRoundEnd: function (d) { return playDogRoundEnd(d && d.round); },
          zombieDog: function (d) { return playZombieDog(d && d.kind, d); },
          mysteryBox: function (d) { return playMysteryBox(d.phase); },
          packAPunch: function (d) { return playPackAPunch(d.phase); },
          perk: function (d) { return playPerk(d.id); },
          points: function () { return playPoints(); },
          buy: function () { return playBuy(); },
          denied: function () { return playDenied(); },
          powerup: function () { return playPowerup(); }
        };
        Object.keys(cues).forEach(function (k) { a.register('muzic.' + k, cues[k]); });
      }
      var owner = (ctx && ctx.api) || W.__glxZombies;
      if (owner && owner.on) {
        unsubs.push(owner.on('mode:pause', function () { setPaused(true); }));
        unsubs.push(owner.on('mode:resume', function () { setPaused(false); }));
        unsubs.push(owner.on('mode:gameover', function () { playGameOver(); }));
        unsubs.push(owner.on('gun:pack', function () { playPackAPunch('upgrade'); }));
        unsubs.push(owner.on('gun:equip', function () {
          voices.slice().forEach(function (v) { if (v.group === 'reload') stopVoice(v, 0.08); });
        }));
      }
      // Start the session promptly; sounds become available as they decode.
      init();
    },
    start: function () {
      if (disabled()) return;
      return setModeActive(true);
    },
    update: function (ctx) {
      if (!active || !ctx) return;
      var value = ctx.lavaProximity;
      if (value == null && ctx.visuals) value = ctx.visuals.lavaProximity;
      if (typeof value === 'number') { setLavaProximity(value); return; }
      // Sample the town layout at most four times per second, only while playing.
      var t = now();
      if (t - lastLavaSample < 250) return;
      lastLavaSample = t;
      var layout = ctx.layout, pos = ctx.player && ctx.player.position;
      if (layout && typeof layout.isLavaAt === 'function' && pos) {
        var best = Infinity;
        if (layout.isLavaAt(pos.x, pos.z)) best = 0;
        for (var r = 2; r <= 16 && best === Infinity; r += 2) {
          for (var k = 0; k < 12; k++) {
            var ang = k * Math.PI / 6;
            if (layout.isLavaAt(pos.x + Math.cos(ang) * r, pos.z + Math.sin(ang) * r)) { best = r; break; }
          }
        }
        var prox = best === Infinity ? 0 : Math.sqrt(1 - best / 18);
        prox = Math.round(prox * 20) / 20;
        if (Math.abs(prox - lava) >= 0.05 || (prox === 0 && lava !== 0)) setLavaProximity(prox);
      }
    },
    dispose: function () { api.dispose(); }
  };
  api.module = module;
  W.__glxZombiesAudio = api;
  try {
    if (W.__glxZombies && typeof W.__glxZombies.register === 'function') W.__glxZombies.register('muzic', module);
    else (W.__glxZombiesQueue = W.__glxZombiesQueue || []).push(['muzic', module]);
  } catch (_) {}

  api.outputChain = function () {
    return chains.map(function (c) {
      return [c.hpf.type, c.hpf.frequency.value, 'compressor', c.lpf.type, c.lpf.frequency.value, 'master'];
    });
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
