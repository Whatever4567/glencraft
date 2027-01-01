(function (W) {
  'use strict';
  // Glencraft Zombies v3: Clydebank voices, anti-spam cadence, HRTF 3D audio,
  // Clyde Shopping Centre wall occlusion / reflections / room reverb, zone music,
  // weapon-class gun sounds and richer perk purchase chimes.
  // Works with the supplied patched v2 loader. Audio is installed once, replacing the corresponding v2 files.
  if (W.__glxZombiesAcousticsV3 && W.__glxZombiesAcousticsV3.version) return;

  var SPEED = 343;
  function now() { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); }
  function wallClock() { return Date.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function truthy(v) { return v === true || v === 1 || v === '1' || v === 'true'; }
  function queryFlag(name) {
    try {
      var q = W.location && W.location.search ? W.location.search.replace(/^\?/, '') : '';
      var parts = q.split('&');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var at = parts[i].indexOf('=');
        var k = at < 0 ? parts[i] : parts[i].slice(0, at);
        var v = at < 0 ? null : parts[i].slice(at + 1);
        if (k.toLowerCase() !== name) continue;
        if (v === null) return true;
        v = v.toLowerCase();
        if (v === '' || v === '1' || v === 'true') return true;
      }
    } catch (_) {}
    return false;
  }
  function stored(key) {
    try {
      var ls = W.localStorage;
      if (!ls) return false;
      var v = typeof ls.getItem === 'function' ? ls.getItem(key) : ls[key];
      return v === '1' || v === 'true';
    } catch (_) { return false; }
  }
  function disabled() {
    return truthy(W.__noZombiesAcousticsV3) || queryFlag('nozombiesacousticsv3') ||
      stored('glen_noZombiesAcousticsV3') || stored('noZombiesAcousticsV3') || stored('__noZombiesAcousticsV3') ||
      truthy(W.__noZombiesAcoustics) || queryFlag('nozombiesacoustics') || stored('glen_noZombiesAcoustics');
  }
  function featureOff(name, storeKey) {
    return queryFlag(name) || stored(storeKey);
  }

  // ---------------------------------------------------------------- assets
  var CLYDEBANK = {
    male: {
      idle: ['clydebank_male_mutter_01', 'clydebank_male_mutter_02', 'clydebank_male_groan_01', 'clydebank_male_groan_02', 'clydebank_male_groan_corridor_01', 'clydebank_male_groan_corridor_02'],
      breath: ['clydebank_male_whisper_01', 'clydebank_male_whisper_02', 'clydebank_male_mutter_01'],
      snarl: ['clydebank_male_snarl_01', 'clydebank_male_snarl_02', 'clydebank_male_snarl_03'],
      attack: ['clydebank_male_attack_01', 'clydebank_male_sprint_call_01', 'clydebank_male_snarl_02'],
      pain: ['clydebank_male_pain_01', 'clydebank_male_snarl_01'],
      death: ['clydebank_male_death_01', 'clydebank_male_groan_02']
    },
    female: {
      idle: ['clydebank_female_moan_01', 'clydebank_female_moan_02', 'clydebank_female_mutter_01', 'clydebank_female_moan_corridor_01', 'clydebank_female_moan_corridor_02'],
      breath: ['clydebank_female_whisper_01', 'clydebank_female_whisper_02', 'clydebank_female_mutter_01'],
      snarl: ['clydebank_female_snarl_01', 'clydebank_female_snarl_02', 'clydebank_female_snarl_03'],
      attack: ['clydebank_female_attack_01', 'clydebank_female_sprint_call_01', 'clydebank_female_snarl_01'],
      pain: ['clydebank_female_pain_01', 'clydebank_female_snarl_03'],
      death: ['clydebank_female_death_01', 'clydebank_female_moan_02']
    },
    brute: {
      idle: ['clydebank_brute_growl_01', 'clydebank_brute_snarl_01'],
      breath: ['clydebank_brute_growl_01'],
      snarl: ['clydebank_brute_snarl_01', 'clydebank_brute_growl_01'],
      attack: ['clydebank_brute_roar_01', 'clydebank_brute_snarl_01'],
      pain: ['clydebank_brute_snarl_01'],
      death: ['clydebank_brute_growl_01']
    }
  };
  var V2_COUNTS = { male: 8, female: 8, brute: 5, runner: 5, crawler: 5 };
  var EVENT_ALIAS = {
    growl: 'growl', breath: 'breath', moan_distant: 'moan_distant', moan: 'moan_distant',
    snarl_close: 'snarl_close', snarl: 'snarl_close', attack_scream: 'attack_scream', attack: 'attack_scream',
    scream: 'attack_scream', sprint: 'attack_scream', pain: 'pain', hit: 'pain', hurt: 'pain',
    death_gurgle: 'death_gurgle', death: 'death_gurgle', die: 'death_gurgle',
    groan: '@ambient', brute: '@ambient', crawler: '@ambient', shriek: 'attack_scream'
  };
  var GUNS = {
    highland_pistol: 'pistol', pistol: 'pistol', highland_rifle: 'rifle', rifle: 'rifle',
    smg_dalmuir: 'smg', smg_mountblow: 'smg', mp_rampage: 'machinepistol',
    ar_duntocher: 'ar', ar_faifley: 'ar', br_hardgate: 'ar',
    lmg_ironworks: 'lmg', lmg_boghead: 'lmg',
    sg_coachman: 'shotgun', sg_clydeside: 'shotgun',
    sn_kilpatrick: 'sniper', mr_sylvania: 'marksman',
    rv_benlomond: 'revolver', raygun: 'raygun'
  };
  var GUN_IDS = { 4001: 'smg', 4002: 'smg', 4012: 'machinepistol', 4003: 'ar', 4004: 'ar', 4009: 'ar', 4005: 'lmg', 4010: 'lmg',
    4006: 'shotgun', 4007: 'shotgun', 4008: 'sniper', 4013: 'marksman', 4011: 'revolver', 4099: 'raygun', 214: 'raygun' };
  var GUN_FILES = {
    smg: { fire: 4, pap: 2, reload: 2, reloadBase: 'smg' },
    machinepistol: { fire: 2, pap: 2, papBase: 'smg', reload: 2, reloadBase: 'smg' },
    ar: { fire: 4, pap: 2, reload: 2 },
    lmg: { fire: 3, pap: 2, reload: 2 },
    shotgun: { fire: 4, pap: 2, reload: 3 },
    sniper: { fire: 3, pap: 2, reload: 2 },
    marksman: { fire: 2, pap: 2, papBase: 'sniper', reload: 2, reloadBase: 'sniper' },
    revolver: { fire: 3, pap: 2, reload: 2 },
    raygun: { fire: 4, pap: 2, reload: 2 }
  };
  var RELOAD_NOMINAL = { smg: 2.1, machinepistol: 1.8, ar: 2.4, lmg: 4.2, shotgun: 2.8, sniper: 3.0, marksman: 2.4, revolver: 2.6, raygun: 2.4 };
  var MUSIC = { concourse: 'music/zombies_concourse_hype', corridors: 'music/zombies_corridors_dread', horde: 'music/zombies_horde_overdrive' };

  // Installed paths. Each upgraded sound overwrites one existing file or adds a new weapon-class sound.
  var INSTALLED = {
    "audio/clydebank/clydebank_brute_growl_01": "audio/zombie_brute_growl_01",
    "audio/clydebank/clydebank_brute_roar_01": "audio/zombie_brute_attack_scream_01",
    "audio/clydebank/clydebank_brute_snarl_01": "audio/zombie_brute_snarl_close_01",
    "audio/clydebank/clydebank_female_attack_01": "audio/zombie_female_attack_scream_01",
    "audio/clydebank/clydebank_female_death_01": "audio/zombie_female_death_gurgle_01",
    "audio/clydebank/clydebank_female_moan_01": "audio/zombie_female_moan_distant_01",
    "audio/clydebank/clydebank_female_moan_02": "audio/zombie_female_moan_distant_02",
    "audio/clydebank/clydebank_female_moan_corridor_01": "audio/zombie_female_moan_distant_03",
    "audio/clydebank/clydebank_female_moan_corridor_02": "audio/zombie_female_moan_distant_04",
    "audio/clydebank/clydebank_female_mutter_01": "audio/zombie_female_growl_01",
    "audio/clydebank/clydebank_female_pain_01": "audio/zombie_female_pain_01",
    "audio/clydebank/clydebank_female_snarl_01": "audio/zombie_female_snarl_close_01",
    "audio/clydebank/clydebank_female_snarl_02": "audio/zombie_female_snarl_close_02",
    "audio/clydebank/clydebank_female_snarl_03": "audio/zombie_female_snarl_close_03",
    "audio/clydebank/clydebank_female_sprint_call_01": "audio/zombie_female_attack_scream_02",
    "audio/clydebank/clydebank_female_whisper_01": "audio/zombie_female_breath_01",
    "audio/clydebank/clydebank_female_whisper_02": "audio/zombie_female_breath_02",
    "audio/clydebank/clydebank_male_attack_01": "audio/zombie_male_attack_scream_01",
    "audio/clydebank/clydebank_male_death_01": "audio/zombie_male_death_gurgle_01",
    "audio/clydebank/clydebank_male_groan_01": "audio/zombie_male_moan_distant_01",
    "audio/clydebank/clydebank_male_groan_02": "audio/zombie_male_moan_distant_02",
    "audio/clydebank/clydebank_male_groan_corridor_01": "audio/zombie_male_moan_distant_03",
    "audio/clydebank/clydebank_male_groan_corridor_02": "audio/zombie_male_moan_distant_04",
    "audio/clydebank/clydebank_male_mutter_01": "audio/zombie_male_growl_01",
    "audio/clydebank/clydebank_male_mutter_02": "audio/zombie_male_growl_02",
    "audio/clydebank/clydebank_male_pain_01": "audio/zombie_male_pain_01",
    "audio/clydebank/clydebank_male_snarl_01": "audio/zombie_male_snarl_close_01",
    "audio/clydebank/clydebank_male_snarl_02": "audio/zombie_male_snarl_close_02",
    "audio/clydebank/clydebank_male_snarl_03": "audio/zombie_male_snarl_close_03",
    "audio/clydebank/clydebank_male_sprint_call_01": "audio/zombie_male_attack_scream_02",
    "audio/clydebank/clydebank_male_whisper_01": "audio/zombie_male_breath_01",
    "audio/clydebank/clydebank_male_whisper_02": "audio/zombie_male_breath_02",
    "music/zombies_concourse_hype": "audio/music_tension_loop"
  };
  var LEGACY_ALIASES = {"audio/zombie_brute_attack_scream_02":"audio/zombie_brute_attack_scream_01","audio/zombie_brute_attack_scream_03":"audio/zombie_brute_attack_scream_01","audio/zombie_brute_attack_scream_04":"audio/zombie_brute_attack_scream_01","audio/zombie_brute_attack_scream_05":"audio/zombie_brute_attack_scream_01","audio/zombie_brute_breath_01":"audio/zombie_brute_growl_01","audio/zombie_brute_breath_02":"audio/zombie_brute_growl_01","audio/zombie_brute_breath_03":"audio/zombie_brute_growl_01","audio/zombie_brute_breath_04":"audio/zombie_brute_growl_01","audio/zombie_brute_breath_05":"audio/zombie_brute_growl_01","audio/zombie_brute_death_gurgle_01":"audio/zombie_brute_growl_01","audio/zombie_brute_death_gurgle_02":"audio/zombie_brute_growl_01","audio/zombie_brute_death_gurgle_03":"audio/zombie_brute_growl_01","audio/zombie_brute_death_gurgle_04":"audio/zombie_brute_growl_01","audio/zombie_brute_death_gurgle_05":"audio/zombie_brute_growl_01","audio/zombie_brute_growl_02":"audio/zombie_brute_growl_01","audio/zombie_brute_growl_03":"audio/zombie_brute_growl_01","audio/zombie_brute_growl_04":"audio/zombie_brute_growl_01","audio/zombie_brute_growl_05":"audio/zombie_brute_growl_01","audio/zombie_brute_moan_distant_01":"audio/zombie_brute_growl_01","audio/zombie_brute_moan_distant_02":"audio/zombie_brute_growl_01","audio/zombie_brute_moan_distant_03":"audio/zombie_brute_growl_01","audio/zombie_brute_moan_distant_04":"audio/zombie_brute_growl_01","audio/zombie_brute_moan_distant_05":"audio/zombie_brute_growl_01","audio/zombie_brute_pain_01":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_pain_02":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_pain_03":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_pain_04":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_pain_05":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_snarl_close_02":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_snarl_close_03":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_snarl_close_04":"audio/zombie_brute_snarl_close_01","audio/zombie_brute_snarl_close_05":"audio/zombie_brute_snarl_close_01","audio/zombie_female_attack_scream_03":"audio/zombie_female_attack_scream_01","audio/zombie_female_attack_scream_04":"audio/zombie_female_attack_scream_02","audio/zombie_female_attack_scream_05":"audio/zombie_female_attack_scream_01","audio/zombie_female_attack_scream_06":"audio/zombie_female_attack_scream_02","audio/zombie_female_attack_scream_07":"audio/zombie_female_attack_scream_01","audio/zombie_female_attack_scream_08":"audio/zombie_female_attack_scream_02","audio/zombie_female_breath_03":"audio/zombie_female_breath_01","audio/zombie_female_breath_04":"audio/zombie_female_breath_02","audio/zombie_female_breath_05":"audio/zombie_female_breath_01","audio/zombie_female_breath_06":"audio/zombie_female_breath_02","audio/zombie_female_breath_07":"audio/zombie_female_breath_01","audio/zombie_female_breath_08":"audio/zombie_female_breath_02","audio/zombie_female_death_gurgle_02":"audio/zombie_female_death_gurgle_01","audio/zombie_female_death_gurgle_03":"audio/zombie_female_death_gurgle_01","audio/zombie_female_death_gurgle_04":"audio/zombie_female_death_gurgle_01","audio/zombie_female_death_gurgle_05":"audio/zombie_female_death_gurgle_01","audio/zombie_female_death_gurgle_06":"audio/zombie_female_death_gurgle_01","audio/zombie_female_death_gurgle_07":"audio/zombie_female_death_gurgle_01","audio/zombie_female_death_gurgle_08":"audio/zombie_female_death_gurgle_01","audio/zombie_female_growl_02":"audio/zombie_female_growl_01","audio/zombie_female_growl_03":"audio/zombie_female_growl_01","audio/zombie_female_growl_04":"audio/zombie_female_growl_01","audio/zombie_female_growl_05":"audio/zombie_female_growl_01","audio/zombie_female_growl_06":"audio/zombie_female_growl_01","audio/zombie_female_growl_07":"audio/zombie_female_growl_01","audio/zombie_female_growl_08":"audio/zombie_female_growl_01","audio/zombie_female_moan_distant_05":"audio/zombie_female_moan_distant_01","audio/zombie_female_moan_distant_06":"audio/zombie_female_moan_distant_02","audio/zombie_female_moan_distant_07":"audio/zombie_female_moan_distant_03","audio/zombie_female_moan_distant_08":"audio/zombie_female_moan_distant_04","audio/zombie_female_pain_02":"audio/zombie_female_pain_01","audio/zombie_female_pain_03":"audio/zombie_female_pain_01","audio/zombie_female_pain_04":"audio/zombie_female_pain_01","audio/zombie_female_pain_05":"audio/zombie_female_pain_01","audio/zombie_female_pain_06":"audio/zombie_female_pain_01","audio/zombie_female_pain_07":"audio/zombie_female_pain_01","audio/zombie_female_pain_08":"audio/zombie_female_pain_01","audio/zombie_female_snarl_close_04":"audio/zombie_female_snarl_close_01","audio/zombie_female_snarl_close_05":"audio/zombie_female_snarl_close_02","audio/zombie_female_snarl_close_06":"audio/zombie_female_snarl_close_03","audio/zombie_female_snarl_close_07":"audio/zombie_female_snarl_close_01","audio/zombie_female_snarl_close_08":"audio/zombie_female_snarl_close_02","audio/zombie_male_attack_scream_03":"audio/zombie_male_attack_scream_01","audio/zombie_male_attack_scream_04":"audio/zombie_male_attack_scream_02","audio/zombie_male_attack_scream_05":"audio/zombie_male_attack_scream_01","audio/zombie_male_attack_scream_06":"audio/zombie_male_attack_scream_02","audio/zombie_male_attack_scream_07":"audio/zombie_male_attack_scream_01","audio/zombie_male_attack_scream_08":"audio/zombie_male_attack_scream_02","audio/zombie_male_breath_03":"audio/zombie_male_breath_01","audio/zombie_male_breath_04":"audio/zombie_male_breath_02","audio/zombie_male_breath_05":"audio/zombie_male_breath_01","audio/zombie_male_breath_06":"audio/zombie_male_breath_02","audio/zombie_male_breath_07":"audio/zombie_male_breath_01","audio/zombie_male_breath_08":"audio/zombie_male_breath_02","audio/zombie_male_death_gurgle_02":"audio/zombie_male_death_gurgle_01","audio/zombie_male_death_gurgle_03":"audio/zombie_male_death_gurgle_01","audio/zombie_male_death_gurgle_04":"audio/zombie_male_death_gurgle_01","audio/zombie_male_death_gurgle_05":"audio/zombie_male_death_gurgle_01","audio/zombie_male_death_gurgle_06":"audio/zombie_male_death_gurgle_01","audio/zombie_male_death_gurgle_07":"audio/zombie_male_death_gurgle_01","audio/zombie_male_death_gurgle_08":"audio/zombie_male_death_gurgle_01","audio/zombie_male_growl_03":"audio/zombie_male_growl_01","audio/zombie_male_growl_04":"audio/zombie_male_growl_02","audio/zombie_male_growl_05":"audio/zombie_male_growl_01","audio/zombie_male_growl_06":"audio/zombie_male_growl_02","audio/zombie_male_growl_07":"audio/zombie_male_growl_01","audio/zombie_male_growl_08":"audio/zombie_male_growl_02","audio/zombie_male_moan_distant_05":"audio/zombie_male_moan_distant_01","audio/zombie_male_moan_distant_06":"audio/zombie_male_moan_distant_02","audio/zombie_male_moan_distant_07":"audio/zombie_male_moan_distant_03","audio/zombie_male_moan_distant_08":"audio/zombie_male_moan_distant_04","audio/zombie_male_pain_02":"audio/zombie_male_pain_01","audio/zombie_male_pain_03":"audio/zombie_male_pain_01","audio/zombie_male_pain_04":"audio/zombie_male_pain_01","audio/zombie_male_pain_05":"audio/zombie_male_pain_01","audio/zombie_male_pain_06":"audio/zombie_male_pain_01","audio/zombie_male_pain_07":"audio/zombie_male_pain_01","audio/zombie_male_pain_08":"audio/zombie_male_pain_01","audio/zombie_male_snarl_close_04":"audio/zombie_male_snarl_close_01","audio/zombie_male_snarl_close_05":"audio/zombie_male_snarl_close_02","audio/zombie_male_snarl_close_06":"audio/zombie_male_snarl_close_03","audio/zombie_male_snarl_close_07":"audio/zombie_male_snarl_close_01","audio/zombie_male_snarl_close_08":"audio/zombie_male_snarl_close_02","audio/zombie_runner_attack_scream_01":"audio/zombie_male_attack_scream_01","audio/zombie_runner_attack_scream_02":"audio/zombie_male_attack_scream_02","audio/zombie_runner_attack_scream_03":"audio/zombie_male_attack_scream_01","audio/zombie_runner_attack_scream_04":"audio/zombie_male_attack_scream_02","audio/zombie_runner_attack_scream_05":"audio/zombie_male_attack_scream_01","audio/zombie_runner_breath_01":"audio/zombie_male_breath_01","audio/zombie_runner_breath_02":"audio/zombie_male_breath_02","audio/zombie_runner_breath_03":"audio/zombie_male_breath_01","audio/zombie_runner_breath_04":"audio/zombie_male_breath_02","audio/zombie_runner_breath_05":"audio/zombie_male_breath_01","audio/zombie_runner_death_gurgle_01":"audio/zombie_male_death_gurgle_01","audio/zombie_runner_death_gurgle_02":"audio/zombie_male_death_gurgle_01","audio/zombie_runner_death_gurgle_03":"audio/zombie_male_death_gurgle_01","audio/zombie_runner_death_gurgle_04":"audio/zombie_male_death_gurgle_01","audio/zombie_runner_death_gurgle_05":"audio/zombie_male_death_gurgle_01","audio/zombie_runner_growl_01":"audio/zombie_male_growl_01","audio/zombie_runner_growl_02":"audio/zombie_male_growl_02","audio/zombie_runner_growl_03":"audio/zombie_male_growl_01","audio/zombie_runner_growl_04":"audio/zombie_male_growl_02","audio/zombie_runner_growl_05":"audio/zombie_male_growl_01","audio/zombie_runner_moan_distant_01":"audio/zombie_male_moan_distant_01","audio/zombie_runner_moan_distant_02":"audio/zombie_male_moan_distant_02","audio/zombie_runner_moan_distant_03":"audio/zombie_male_moan_distant_03","audio/zombie_runner_moan_distant_04":"audio/zombie_male_moan_distant_04","audio/zombie_runner_moan_distant_05":"audio/zombie_male_moan_distant_01","audio/zombie_runner_pain_01":"audio/zombie_male_pain_01","audio/zombie_runner_pain_02":"audio/zombie_male_pain_01","audio/zombie_runner_pain_03":"audio/zombie_male_pain_01","audio/zombie_runner_pain_04":"audio/zombie_male_pain_01","audio/zombie_runner_pain_05":"audio/zombie_male_pain_01","audio/zombie_runner_snarl_close_01":"audio/zombie_male_snarl_close_01","audio/zombie_runner_snarl_close_02":"audio/zombie_male_snarl_close_02","audio/zombie_runner_snarl_close_03":"audio/zombie_male_snarl_close_03","audio/zombie_runner_snarl_close_04":"audio/zombie_male_snarl_close_01","audio/zombie_runner_snarl_close_05":"audio/zombie_male_snarl_close_02"};

  // ---------------------------------------------------------------- state
  var ctxRef = null;           // zombies shell ctx
  var audio = null;            // AudioContext
  var out = { sfx: null, music: null };
  var buffers = Object.create(null), loading = Object.create(null);
  var activeVoices = [];       // positioned voices for occlusion updates
  var zombieVoices = [];       // currently sounding zombie vocals {end, pri, idle, src, gain}
  var mobState = typeof WeakMap === 'function' ? new WeakMap() : null;
  var mobStateById = Object.create(null);
  var lastIdleGlobal = -1e9, nextIdleGap = 1.6, lastReactGlobal = -1e9;
  var lastPick = Object.create(null);
  var listener = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, ok: false };
  var acoust = { walls: [], room: 'concourse', wet: 0.3, rt: 1.8, openness: 10, taps: [], lastProbe: 0, outdoor: false };
  var refl = null;             // reflection network
  var stats = { zombiePlayed: 0, zombieBlocked: 0, blockedReasons: {}, guns: 0, perks: 0, spatialized: 0, probes: 0 };
  var musicState = { tracks: {}, current: null, want: null, tensionSilenced: false };
  var installed = false;
  var MAX_VOICES = 12;
  var playing = [], generation = 0, over = false;
  var usedAt = Object.create(null), failedAt = Object.create(null), cacheClock = 0;
  var reloadGeneration = 0, lastWeapon = null;

  function bridge() {
    var A = W.__glxZombiesAudio;
    return A && A.v3Bridge ? A.v3Bridge : null;
  }
  function basePath() {
    var B = bridge();
    var b = B && B.base ? B.base() : typeof W.__glxZombiesAudioBase === 'string' && W.__glxZombiesAudioBase ? W.__glxZombiesAudioBase : 'assets/zombies/audio/';
    if (!/\/$/.test(b)) b += '/';
    if (/(^|\/)audio\/$/.test(b)) b = b.slice(0, -6);
    return b; // assets/zombies/
  }
  function installedPath(rel) {
    return INSTALLED[rel] || LEGACY_ALIASES[rel] || rel;
  }
  function assetUrl(rel) {
    var installed = installedPath(rel);
    var embedded = W.__glxZombiesAudioData;
    if (embedded) {
      var name = installed.indexOf('audio/') === 0 ? installed.slice(6) : installed;
      var short = installed.slice(installed.lastIndexOf('/') + 1);
      if (typeof embedded[name] === 'string') return embedded[name];
      if (typeof embedded[rel] === 'string') return embedded[rel];
      if (typeof embedded[short] === 'string') return embedded[short];
    }
    var B = bridge();
    var raw = B && B.base ? B.base() : typeof W.__glxZombiesAudioBase === 'string' && W.__glxZombiesAudioBase ? W.__glxZombiesAudioBase : 'assets/zombies/audio/';
    if (!/\/$/.test(raw)) raw += '/';
    if (!/(^|\/)audio\/$/.test(raw) && installed.indexOf('audio/') === 0) return raw + installed.slice(6) + '.ogg';
    return basePath() + installed + '.ogg';
  }
  function localUrl(u) {
    if (/^(data:audio\/|data:application\/octet-stream|blob:)/i.test(u)) return true;
    u = String(u).replace(/\\/g, '/').replace(/[\u0000-\u0020]/g, '');
    if (u.indexOf('//') === 0) u = ((W.location && W.location.protocol) || 'https:') + u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) {
      try {
        var url = new URL(u), L = W.location;
        return !!(L && url.protocol === L.protocol && url.host === L.host);
      } catch (_) { return false; }
    }
    return true;
  }

  function findContext() {
    var Z = W.__glxZombies;
    if (Z && Z.context && Z.context.audio && Z.context.audio.context) return Z.context.audio;
    if (ctxRef && ctxRef.audio && ctxRef.audio.context) return ctxRef.audio;
    return null;
  }
  function useContext(next) {
    if (audio === next) return;
    if (audio) stopSession(true);
    audio = next; refl = null; activeVoices = []; musicState.tracks = {};
    buffers = Object.create(null); loading = Object.create(null); usedAt = Object.create(null);
    failedAt = Object.create(null);
  }
  function refreshOutputs() {
    var a = findContext(), B = bridge(), bs = B && B.buses ? B.buses() : null;
    if (bs && bs.context === audio && bs.sfx && bs.music) {
      setOutputs(bs.sfx, bs.music);
    } else if (audio) {
      setOutputs(a && a.context === audio && a.sfx ? a.sfx : audio.destination,
                 a && a.context === audio && a.music ? a.music : audio.destination);
    }
  }
  function setOutputs(sfx, music) {
    if (out.sfx && out.sfx !== sfx && refl) {
      // The v2 mixer was built after the first direct call. Move shared reflections too.
      refl.taps.forEach(function (tap) { try { tap.g.disconnect(); } catch (_) {} tap.g.connect(sfx); });
      try { refl.wetGain.disconnect(); } catch (_) {}
      refl.wetGain.connect(sfx);
      playing.slice().forEach(function (v) {
        if (v.dest === out.sfx) {
          try { v.gain.disconnect(out.sfx); } catch (_) { return; }
          v.gain.connect(sfx); v.dest = sfx;
        }
        if (v.spatialOut && v.spatialDest === out.sfx) {
          try { v.spatialOut.disconnect(out.sfx); } catch (_) { return; }
          v.spatialOut.connect(sfx); v.spatialDest = sfx;
        }
      });
    }
    if (out.music && out.music !== music) {
      Object.keys(musicState.tracks).forEach(function (z) {
        var tr = musicState.tracks[z];
        try { tr.gain.disconnect(); tr.gain.connect(music); } catch (_) {}
      });
    }
    out.sfx = sfx; out.music = music;
  }
  function ensureAudio() {
    var a = findContext();
    if (a && a.context && a.context.state !== 'closed') {
      useContext(a.context);
      refreshOutputs();
      return true;
    }
    return false;
  }
  function available() {
    if (disabled()) return false;
    var BG = bridge();
    if (BG && BG.status && BG.status().gameOver) return false;
    var A = W.__glxZombiesAudio;
    if (A && typeof A.status === 'function') {
      var B = bridge();
      var st = B && B.status ? B.status() : A.status();
      if (st && (!st.active || st.disabled)) return false;
    }
    return !over;
  }
  function heldAudio() {
    var A = W.__glxZombiesAudio, B = bridge();
    var st = B && B.status ? B.status() : A && A.status ? A.status() : null;
    return !!(st && st.paused);
  }

  function trimCache(keep) {
    var total = 0;
    Object.keys(buffers).forEach(function (k) { total += byteSize(buffers[k]); });
    var budget = 40 * 1024 * 1024;
    if (total <= budget) return;
    var busy = Object.create(null);
    busy[keep] = 1;
    playing.forEach(function (v) { if (v.rel) busy[v.rel] = 1; });
    Object.keys(musicState.tracks).forEach(function (z) { busy[MUSIC[z]] = 1; });
    Object.keys(buffers).sort(function (a, b) { return (usedAt[a] || 0) - (usedAt[b] || 0); }).forEach(function (k) {
      if (total <= budget * 0.85 || busy[k]) return;
      total -= byteSize(buffers[k]); delete buffers[k]; delete usedAt[k];
    });
  }
  function byteSize(b) { return b ? (b.length || 0) * (b.numberOfChannels || 1) * 4 : 0; }

  function load(rel) {
    if (buffers[rel]) { usedAt[rel] = ++cacheClock; return Promise.resolve(buffers[rel]); }
    if (loading[rel]) return loading[rel];
    if (!audio) return Promise.resolve(null);
    var u = assetUrl(rel), context = audio, cache = loading;
    if (!localUrl(u)) { stats.externalBlocked = (stats.externalBlocked || 0) + 1; return Promise.resolve(null); }
    if (failedAt[rel] != null && now() - failedAt[rel] < 2000) return Promise.resolve(null);
    var fetcher = typeof W.fetch === 'function' ? W.fetch.bind(W) : null;
    if (!fetcher) return Promise.resolve(null);
    var p = Promise.resolve().then(function () { return fetcher((typeof u === 'string' && /\.ogg$/.test(u) ? u + '?v=1.2.411' : u)); }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(function (data) {
      return new Promise(function (resolve, reject) {
        var ret = context.decodeAudioData(data, resolve, reject);
        if (ret && typeof ret.then === 'function') ret.then(resolve, reject);
      });
    }).then(function (buf) {
      if (context !== audio || cache !== loading) return null;
      buffers[rel] = buf; usedAt[rel] = ++cacheClock;
      delete loading[rel]; delete failedAt[rel];
      trimCache(rel);
      return buf;
    }).catch(function () {
      if (cache[rel] === p) delete cache[rel];
      if (context === audio) failedAt[rel] = now();
      return null;
    });
    loading[rel] = p;
    return p;
  }

  // ---------------------------------------------------------------- geometry
  function colliders() {
    var m = ctxRef && ctxRef.map;
    return m && m.colliders && m.colliders.length ? m.colliders : null;
  }
  // Ray vs AABB (slab). Returns entry distance or -1.
  function rayBox(ox, oy, oz, dx, dy, dz, c, maxD) {
    var t0 = 0, t1 = maxD;
    var o = [ox, oy, oz], d = [dx, dy, dz];
    var mn = [c.minX, c.minY, c.minZ], mx = [c.maxX, c.maxY, c.maxZ];
    for (var k = 0; k < 3; k++) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < mn[k] || o[k] > mx[k]) return -1; }
      else {
        var a = (mn[k] - o[k]) / d[k], b = (mx[k] - o[k]) / d[k];
        if (a > b) { var tmp = a; a = b; b = tmp; }
        if (a > t0) t0 = a;
        if (b < t1) t1 = b;
        if (t0 > t1) return -1;
      }
    }
    return t0;
  }
  function solidForSound(c) {
    if (!c || c.disabled || c.rail) return false;
    return true;
  }
  // Count solid wall volumes crossed between two points (entry faces).
  function wallsBetween(a, b) {
    var cols = colliders();
    if (!cols) return 0;
    var dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    var len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return 0;
    dx /= len; dy /= len; dz /= len;
    var count = 0, seen = [];
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      if (!solidForSound(c)) continue;
      // cheap reject: bounding sphere vs segment
      var cx = (c.minX + c.maxX) / 2, cy = (c.minY + c.maxY) / 2, cz = (c.minZ + c.maxZ) / 2;
      var rad = Math.hypot(c.maxX - c.minX, c.maxY - c.minY, c.maxZ - c.minZ) / 2 + 0.01;
      var t = clamp((cx - a.x) * dx + (cy - a.y) * dy + (cz - a.z) * dz, 0, len);
      if (Math.hypot(cx - (a.x + dx * t), cy - (a.y + dy * t), cz - (a.z + dz * t)) > rad) continue;
      var hit = rayBox(a.x, a.y, a.z, dx, dy, dz, c, len);
      if (hit < 0) continue;
      // ignore the volume the source or listener is standing inside (e.g. floor slabs never count)
      if (hit <= 0.02) continue;
      if (c.maxY - c.minY < 0.6) continue; // thin horizontal slabs are floors/ceilings, not walls
      count++;
      seen.push(c);
      if (count >= 3) break;
    }
    return count;
  }
  function castHorizontal(p, dx, dz, maxD) {
    var cols = colliders();
    if (!cols) return maxD;
    var best = maxD;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      if (!solidForSound(c)) continue;
      if (p.y + 1.2 < c.minY || p.y + 0.6 > c.maxY) continue;
      if (c.maxY - c.minY < 0.6) continue;
      var hit = rayBox(p.x, p.y + 1.2, p.z, dx, 0, dz, c, best);
      if (hit > 0.05 && hit < best) best = hit;
    }
    return best;
  }
  var DIRS = [];
  for (var di = 0; di < 8; di++) DIRS.push([Math.sin(di * Math.PI / 4), Math.cos(di * Math.PI / 4)]);

  function classifyRoom(d) {
    // d: 8 distances (E, SE, S, SW, W, NW, N, NE) in listener space
    var sorted = d.slice().sort(function (a, b) { return a - b; });
    var mean = d.reduce(function (s, v) { return s + v; }, 0) / d.length;
    var axisX = (d[0] + d[4]) / 2, axisZ = (d[2] + d[6]) / 2;
    var narrow = Math.min(axisX, axisZ), wide = Math.max(axisX, axisZ);
    if (acoust.outdoor) return { room: 'outdoor', rt: 0.45, wet: 0.08, mean: mean };
    if (mean < 4.2 && wide < 9) return { room: 'shop', rt: 0.55, wet: 0.22, mean: mean };
    if (narrow < 7 && wide > narrow * 2.2) return { room: 'corridor', rt: 1.1, wet: 0.32, mean: mean };
    if (mean >= 7) return { room: 'concourse', rt: 2.0, wet: 0.38, mean: mean };
    return { room: 'concourse', rt: 1.6, wet: 0.32, mean: mean };
  }

  function makeIR(rt, seed) {
    var sr = audio.sampleRate;
    var n = Math.max(1, Math.floor(sr * Math.min(rt, 2.4)));
    var buf = audio.createBuffer(2, n, sr);
    var s = seed || 7;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; }
    for (var ch = 0; ch < 2; ch++) {
      var data = buf.getChannelData(ch);
      for (var i = 0; i < n; i++) {
        var t = i / sr;
        var env = Math.exp(-6.9 * t / rt);
        // tiled hall: bright early field, darker tail
        data[i] = rnd() * env;
      }
      // a few discrete early reflections from floor/ceiling
      [0.011, 0.019, 0.031, 0.043].forEach(function (dt, k) {
        var idx = Math.floor((dt + ch * 0.003) * sr);
        if (idx < n) data[idx] += (k % 2 ? -1 : 1) * 0.6 * Math.exp(-k * 0.4);
      });
    }
    return buf;
  }

  function buildReflectionNetwork() {
    if (!audio || refl) return;
    refl = { taps: [], conv: {}, wetGain: null, input: null };
    var input = audio.createGain();
    refl.input = input;
    for (var i = 0; i < 4; i++) {
      var dly = audio.createDelay(0.5);
      dly.delayTime.value = 0.02 + i * 0.01;
      var lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.6;
      var hs = audio.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 3000; hs.gain.value = 2.0;
      var g = audio.createGain(); g.gain.value = 0;
      var pan = audio.createStereoPanner ? audio.createStereoPanner() : null;
      input.connect(dly); dly.connect(lp); lp.connect(hs);
      if (pan) { hs.connect(pan); pan.connect(g); } else { hs.connect(g); }
      g.connect(out.sfx);
      refl.taps.push({ dly: dly, lp: lp, g: g, pan: pan });
    }
    var wet = audio.createGain(); wet.gain.value = 0.3;
    refl.wetGain = wet;
    wet.connect(out.sfx);
    ['shop', 'corridor', 'concourse', 'outdoor'].forEach(function (room) {
      var cv = audio.createConvolver();
      cv.buffer = makeIR(room === 'shop' ? 0.55 : room === 'corridor' ? 1.1 : room === 'concourse' ? 2.0 : 0.45, room.length * 31 + 5);
      var g = audio.createGain(); g.gain.value = room === 'concourse' ? 1 : 0;
      input.connect(cv); cv.connect(g); g.connect(wet);
      refl.conv[room] = g;
    });
  }

  function setTarget(param, value, tc) {
    if (!param || !audio) return;
    try {
      if (param.setTargetAtTime) param.setTargetAtTime(value, audio.currentTime, tc || 0.15);
      else param.value = value;
    } catch (_) { param.value = value; }
  }

  function probeRoom() {
    if (!listener.ok) return;
    var p = { x: listener.x, y: listener.y - 1.62, z: listener.z };
    var d = [];
    for (var i = 0; i < 8; i++) d.push(castHorizontal(p, DIRS[i][0], DIRS[i][1], 40));
    acoust.walls = d;
    // outdoor: beyond the mall shell (entrance arch x < -52) or no colliders
    var A = W.__glxZombiesTownAnchors;
    acoust.outdoor = !colliders() || (A && A.mall && (listener.x < A.mall.minX - 0.5));
    var r = classifyRoom(d);
    acoust.room = r.room; acoust.openness = r.mean;
    acoust.rt += (r.rt - acoust.rt) * 0.5;
    acoust.wet += (r.wet - acoust.wet) * 0.5;
    // nearest 4 reflecting walls -> early reflection taps
    var order = d.map(function (dist, idx) { return { dist: dist, idx: idx }; }).sort(function (a, b) { return a.dist - b.dist; });
    acoust.taps = order.slice(0, 4);
    stats.probes++;
    if (!refl) buildReflectionNetwork();
    if (!refl) return;
    refl.taps.forEach(function (tap, k) {
      var w = acoust.taps[k];
      var dist = w ? w.dist : 40;
      var delay = clamp(2 * dist / SPEED, 0.003, 0.45);
      var gain = dist >= 39 ? 0 : clamp(0.42 / (1 + dist * 0.12), 0.04, 0.4) * (acoust.room === 'outdoor' ? 0.35 : 1);
      setTarget(tap.dly.delayTime, delay, 0.2);
      setTarget(tap.g.gain, gain, 0.25);
      if (tap.pan && w) {
        // pan toward the reflecting wall relative to camera yaw
        var wx = DIRS[w.idx][0], wz = DIRS[w.idx][1];
        var rel = Math.cos(listener.yaw) * wx - Math.sin(listener.yaw) * wz;
        setTarget(tap.pan.pan, clamp(rel * 0.8, -1, 1), 0.2);
      }
      // tile/concrete: hard surfaces keep highs; longer paths lose some top
      setTarget(tap.lp.frequency, clamp(7000 - dist * 120, 2500, 7000), 0.3);
    });
    Object.keys(refl.conv).forEach(function (room) {
      setTarget(refl.conv[room].gain, room === acoust.room ? 1 : 0, 0.6);
    });
    setTarget(refl.wetGain.gain, acoust.wet, 0.6);
  }

  function occlusionFor(walls) {
    if (walls <= 0) return { cutoff: 18000, gain: 1 };
    if (walls === 1) return { cutoff: 1600, gain: Math.pow(10, -5 / 20) };
    return { cutoff: 650, gain: Math.pow(10, -11 / 20) };
  }

  // ---------------------------------------------------------------- listener
  function syncListener(c) {
    var pl = c && c.player;
    if (!pl || !pl.position) return;
    var eye = typeof pl.eye === 'number' ? pl.eye : 1.62;
    listener.x = pl.position.x; listener.y = pl.position.y + eye; listener.z = pl.position.z;
    listener.yaw = typeof pl.yaw === 'number' ? pl.yaw : 0;
    listener.pitch = typeof pl.pitch === 'number' ? pl.pitch : 0;
    listener.ok = true;
    if (!audio || !audio.listener) return;
    var L = audio.listener;
    var cp = Math.cos(listener.pitch), sp = Math.sin(listener.pitch);
    var fx = -Math.sin(listener.yaw) * cp, fy = sp, fz = -Math.cos(listener.yaw) * cp;
    var ux = Math.sin(listener.yaw) * sp, uy = cp, uz = Math.cos(listener.yaw) * sp;
    try {
      if (L.positionX) {
        var t = audio.currentTime;
        L.positionX.setTargetAtTime(listener.x, t, 0.03);
        L.positionY.setTargetAtTime(listener.y, t, 0.03);
        L.positionZ.setTargetAtTime(listener.z, t, 0.03);
        L.forwardX.setTargetAtTime(fx, t, 0.03);
        L.forwardY.setTargetAtTime(fy, t, 0.03);
        L.forwardZ.setTargetAtTime(fz, t, 0.03);
        L.upX.setTargetAtTime(ux, t, 0.03);
        L.upY.setTargetAtTime(uy, t, 0.03);
        L.upZ.setTargetAtTime(uz, t, 0.03);
      } else {
        if (L.setPosition) L.setPosition(listener.x, listener.y, listener.z);
        if (L.setOrientation) L.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    } catch (_) {}
  }

  function setPannerPos(p, x, y, z) {
    try {
      if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
      else if (p.setPosition) p.setPosition(x, y, z);
    } catch (_) {}
  }

  // ---------------------------------------------------------------- spatial routing for v2 voices
  function sourcePosFromOpts(o) {
    if (!o) return null;
    if (typeof o.x === 'number' && typeof o.z === 'number') return { x: o.x, y: (typeof o.y === 'number' ? o.y : 0) + 1.4, z: o.z };
    var m = o.mob || o.zombie || o.entity || o.dog;
    var r = m && typeof m === 'object' && (m.root || m.g);
    if (r && r.position) return { x: r.position.x, y: r.position.y + 1.4, z: r.position.z };
    if (m && typeof m === 'object' && m.position && typeof m.position.x === 'number') return { x: m.position.x, y: (m.position.y || 0) + 1.4, z: m.position.z };
    if (o.at && typeof o.at.x === 'number') return { x: o.at.x, y: (o.at.y || 0) + 1.0, z: o.at.z };
    // reconstruct from distance + stereo pan when no world position is known
    if (listener.ok && typeof o.dist === 'number' && typeof o.pan === 'number' && o.dist > 0.3) {
      var side = clamp(o.pan / 0.7, -1, 1);
      var ang = Math.asin(side);
      // assume in front; pan alone cannot tell front from back
      var yaw = listener.yaw - ang;
      var fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      return { x: listener.x + fx * o.dist, y: listener.y, z: listener.z + fz * o.dist, approx: true };
    }
    return null;
  }

  function makeSpatialChain(pos, o, dest) {
    var p = audio.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 3;
    p.rolloffFactor = 0.65;
    p.maxDistance = 60;
    setPannerPos(p, pos.x, pos.y, pos.z);
    var lp = audio.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.5;
    var og = audio.createGain(); og.gain.value = 1;
    p.connect(lp); lp.connect(og); og.connect(dest);
    var send = audio.createGain(); send.gain.value = 0.35;
    og.connect(send);
    if (!refl) buildReflectionNetwork();
    if (refl) send.connect(refl.input);
    var entry = { p: p, lp: lp, og: og, send: send, pos: pos, walls: -1, last: 0 };
    activeVoices.push(entry);
    stats.spatialized++;
    applyOcclusion(entry, true);
    return { input: p, entry: entry };
  }

  function applyOcclusion(v, initial) {
    if (!listener.ok) return;
    var walls = wallsBetween(listener, v.pos);
    if (walls !== v.walls || initial) {
      v.walls = walls;
      var oc = occlusionFor(walls);
      if (initial) {
        v.lp.frequency.value = oc.cutoff;
        v.og.gain.value = oc.gain;
        v.send.gain.value = walls > 0 ? 0.55 : 0.35;
      } else {
        setTarget(v.lp.frequency, oc.cutoff, 0.12);
        setTarget(v.og.gain, oc.gain, 0.12);
        setTarget(v.send.gain, walls > 0 ? 0.55 : 0.35, 0.2);
      }
    }
  }
  function releaseSpatial(v) {
    if (!v) return;
    v.dead = true;
    [v.p, v.lp, v.og, v.send].forEach(function (n) { try { n.disconnect(); } catch (_) {} });
    var i = activeVoices.indexOf(v);
    if (i >= 0) activeVoices.splice(i, 1);
  }

  function updateOcclusion() {
    if (!listener.ok) return;
    for (var i = activeVoices.length - 1; i >= 0; i--) {
      var v = activeVoices[i];
      if (v.dead) { activeVoices.splice(i, 1); continue; }
      applyOcclusion(v, false);
    }
  }

  // Hook called from the v2 loader when a voice has stereo pan / position info.
  // Hook called from the v2 loader for each voice. Returns {input, output} or null to keep v2 routing.
  function routeVoice(actx, o, v) {
    try {
      if (disabled() || featureOff('nozombies3d', 'glen_noZombies3D')) return null;
      if (!actx || !actx.createPanner) return null;
      if (audio !== actx) {
        useContext(actx);
      }
      refreshOutputs();
      if (v && v.loop) return null;
      var pos = sourcePosFromOpts(o);
      if (!pos && v && v.kind && /zombie|dog|gore|barricade/.test(v.kind) && o && typeof o.pan === 'number') pos = sourcePosFromOpts({ dist: o.dist, pan: o.pan });
      if (!pos) return null;
      var holder = actx.createGain();
      var chain = makeSpatialChain(pos, o, holder);
      try { chain.input.rolloffFactor = 0; } catch (_) {}
      chain.entry.legacy = true;
      return { input: chain.input, output: holder, entry: chain.entry };
    } catch (e) { return null; }
  }

  // ---------------------------------------------------------------- gender
  function lookOf(m) {
    if (!m || typeof m !== 'object') return '';
    var r = m.root || m.g;
    var visible = r && r.userData && r.userData.variety;
    if (!visible && r && r.name && /^glx-zombie-/.test(String(r.name))) visible = String(r.name).replace(/^glx-zombie-/, '');
    var look = visible || m.look || m.variety || m.gender || '';
    return String(look || '').toLowerCase();
  }
  function genderOf(look) {
    if (look === 'waitress' || look === 'woman' || look === 'f' || /(?:^|[_ -])(female|woman|girl)(?:$|[_ -])/.test(look)) return 'female';
    if (look === 'mechanic' || look === 'townsman' || look === 'walker' || look === 'runner' || look === 'm' ||
        /(?:^|[_ -])(male|man)(?:$|[_ -])/.test(look)) return 'male';
    return '';
  }
  function voiceSetFor(m, kind) {
    var k = m && typeof m === 'object' ? String(m.kind || '').toLowerCase() : '';
    var look = lookOf(m);
    if (m && typeof m === 'object') {
      var r = m.root || m.g;
      var visible = r && ((r.userData && r.userData.variety) || (r.name && /^glx-zombie-/.test(String(r.name))));
      if (visible) {
        var rendered = genderOf(look);
        if (rendered) return rendered;
        if (look === 'brute' || look === 'crawler') return look;
      }
      if (m.female === true || m.isFemale === true || String(m.gender || '').toLowerCase() === 'female') return 'female';
      if (m.female === false || m.isFemale === false || String(m.gender || '').toLowerCase() === 'male') return k === 'brute' ? 'brute' : 'male';
    }
    var explicit = genderOf(look);
    if (explicit === 'female') return 'female';
    if (k === 'brute' || look === 'brute') return 'brute';
    if (k === 'crawler' || look === 'crawler') return 'crawler';
    if (explicit) return explicit;
    return 'male';
  }

  // ---------------------------------------------------------------- cadence
  function stateFor(m) {
    if (m && typeof m === 'object') {
      if (!mobState) return m.__zv3 || (m.__zv3 = {});
      var s = mobState.get(m);
      if (!s) {
        s = { idleCd: 6 + Math.random() * 8, nextIdle: wallClock() + 1500 + Math.random() * 6000, nextReact: 0, reactCd: 2.5 + Math.random() * 1.5 };
        mobState.set(m, s);
      }
      return s;
    }
    var key = m == null ? 'anon' : String(m);
    return mobStateById[key] || (mobStateById[key] = { idleCd: 6 + Math.random() * 8, nextIdle: wallClock() + Math.random() * 5000, nextReact: 0, reactCd: 2.5 + Math.random() * 1.5 });
  }
  function finishPlaying(v) {
    if (!v || v.done) return;
    v.done = true;
    var i = playing.indexOf(v);
    if (i >= 0) playing.splice(i, 1);
    try { v.src.disconnect(); v.gain.disconnect(); } catch (_) {}
    if (v.send) { try { v.send.disconnect(); } catch (_) {} }
    releaseSpatial(v.entry);
    if (v.spatialOut && v.entry) { try { v.spatialOut.disconnect(); } catch (_) {} }
    if (v.slot) v.slot.end = 0;
  }
  function stopPlaying(v) {
    if (!v || v.done) return;
    try { v.src.onended = null; v.src.stop(); } catch (_) {}
    finishPlaying(v);
  }
  function pruneVoices() {
    var t = audio ? audio.currentTime : 0;
    playing.slice().forEach(function (v) {
      if (v.music) return;
      if (v.context !== audio || (v.endAt != null && t >= v.endAt + 0.1)) stopPlaying(v);
    });
    var n = now();
    zombieVoices = zombieVoices.filter(function (v) {
      return !v.cancelled && (v.voice ? !v.voice.done : v.end > n);
    });
  }
  function totalVoices() {
    pruneVoices();
    var B = bridge(), count = playing.length;
    if (B && B.count) count += B.count();
    else count += activeVoices.filter(function (v) { return v.legacy && !v.dead; }).length;
    return count;
  }
  function lowestV3(priority, strict) {
    var best = null;
    playing.forEach(function (v) {
      if (v.music || v.done) return;
      if (v.priority > priority || (strict && v.priority === priority)) return;
      if (!best || v.priority < best.priority || (v.priority === best.priority && v.order < best.order)) best = v;
    });
    return best;
  }
  function makeRoom(priority) {
    pruneVoices();
    var B = bridge();
    while (totalVoices() >= MAX_VOICES) {
      var victim = lowestV3(priority, false);
      var legacy = B && B.lowest ? B.lowest() : null;
      if (legacy && legacy.priority <= priority && (!victim || legacy.priority < victim.priority)) {
        B.remove(legacy.id);
      } else if (victim) {
        stopPlaying(victim);
      } else {
        // Pending zombie requests have not started yet; cancel one to make room.
        var pending = null;
        zombieVoices.forEach(function (z) { if (!z.voice && !z.cancelled && z.pri <= priority && !pending) pending = z; });
        if (!pending) return false;
        pending.cancelled = true;
        pruneVoices();
      }
    }
    return true;
  }
  function stopSlot(z) {
    if (!z) return;
    z.cancelled = true; z.end = 0;
    if (z.voice) stopPlaying(z.voice);
    else { try { z.src.stop(); } catch (_) {} }
  }
  function block(reason) {
    stats.zombieBlocked++;
    stats.blockedReasons[reason] = (stats.blockedReasons[reason] || 0) + 1;
    return Promise.resolve(false);
  }
  function pickNoRepeat(list, key) {
    if (!list || !list.length) return null;
    if (list.length === 1) return list[0];
    var n, guard = 0;
    do { n = list[Math.floor(Math.random() * list.length)]; guard++; } while (n === lastPick[key] && guard < 8);
    lastPick[key] = n;
    return n;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function chooseClip(set, ev, dist) {
    var group = ev === 'pain' ? 'pain' : ev === 'death_gurgle' ? 'death' : ev === 'attack_scream' ? 'attack' : ev === 'snarl_close' ? 'snarl' : ev === 'breath' ? 'breath' : 'idle';
    var list = CLYDEBANK[set] && (CLYDEBANK[set][group] || CLYDEBANK[set].idle);
    if (list && list.length) {
      if (dist <= 8 && group === 'idle') {
        var close = list.filter(function (n) { return n.indexOf('_corridor_') < 0; });
        if (close.length) list = close;
      }
      return 'audio/clydebank/' + pickNoRepeat(list, set + group + 'c');
    }
    var v2set = set === 'crawler' ? 'crawler' : 'male';
    var count = V2_COUNTS[v2set] || 5;
    return 'audio/zombie_' + v2set + '_' + ev + '_' + pad2(1 + Math.floor(Math.random() * count));
  }

  var voiceOrder = 0;
  function playBufferAt(buf, o) {
    var priority = o.priority == null ? 2 : o.priority;
    if (!makeRoom(priority)) return null;
    var src = audio.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = o.rate || 1;
    var g = audio.createGain();
    g.gain.value = o.gain == null ? 1 : o.gain;
    src.connect(g);
    var tail = g;
    var entry = null, holder = null, send = null;
    var dest = o.dest || out.sfx;
    if (o.pos && audio.createPanner && !featureOff('nozombies3d', 'glen_noZombies3D')) {
      holder = audio.createGain();
      var chain = makeSpatialChain(o.pos, o, holder);
      tail.connect(chain.input);
      holder.connect(dest);
      entry = chain.entry;
    } else {
      if (typeof o.pan === 'number' && audio.createStereoPanner) {
        var sp = audio.createStereoPanner(); sp.pan.value = clamp(o.pan, -1, 1);
        tail.connect(sp); sp.connect(dest);
      } else tail.connect(dest);
      if (o.room && !featureOff('nozombies3d', 'glen_noZombies3D')) {
        if (!refl) buildReflectionNetwork();
        if (refl) {
          send = audio.createGain(); send.gain.value = o.room;
          tail.connect(send); send.connect(refl.input);
        }
      }
    }
    var dur = buf.duration / (o.rate || 1);
    var v = { src: src, gain: g, entry: entry, spatialOut: holder, spatialDest: dest, dest: dest, send: send,
      priority: priority, kind: o.kind || '', rel: o.rel || '', context: audio, endAt: audio.currentTime + dur,
      done: false, order: ++voiceOrder, slot: o.slot || null };
    playing.push(v);
    src.onended = function () { finishPlaying(v); };
    try { src.start(); } catch (e) { finishPlaying(v); return null; }
    return { src: src, gain: g, dur: dur, entry: entry, voice: v };
  }

  function handleZombie(kind, opts, helpers) {
    if (disabled() || featureOff('nozombiescadence', 'glen_noZombiesCadence')) return undefined;
    opts = opts || {};
    var k = String(kind || '').toLowerCase();
    var ev = Object.prototype.hasOwnProperty.call(EVENT_ALIAS, k) ? EVENT_ALIAS[k] : null;
    if (!ev) return undefined;
    if (!ensureAudio()) return undefined;
    if (!available() || heldAudio()) return Promise.resolve(false);
    var mob = opts.mob || opts.zombie || opts.entity || null;
    if (mob && typeof mob === 'object' && mob.kind === 'dog') return undefined;
    var dead = mob && typeof mob === 'object' && (mob.dead || mob.alive === false || (mob.hp != null && mob.hp <= 0));
    if (ev !== 'death_gurgle' && (dead || opts.dead)) return Promise.resolve(false);
    var dist = opts.dist == null ? 0 : Number(opts.dist);
    if (!isFinite(dist)) dist = 0;
    if (dist >= 42) return Promise.resolve(false);

    // The game emits shriek/sprint periodically for runners; these are ambient calls, not melee attacks.
    var runnerAmbient = k === 'shriek' || k === 'sprint';
    if (runnerAmbient) ev = 'moan_distant';
    else if (ev === '@ambient') {
      var r = Math.random();
      if (dist > 18) ev = r < 0.8 ? 'moan_distant' : 'growl';
      else if (dist < 5) ev = r < 0.45 ? 'breath' : r < 0.8 ? 'growl' : 'moan_distant';
      else ev = r < 0.55 ? 'growl' : r < 0.8 ? 'moan_distant' : 'breath';
    }
    var reactive = ev === 'pain' || ev === 'death_gurgle' || ev === 'attack_scream' || ev === 'snarl_close';
    var idle = !reactive;
    var t = wallClock();
    var st = stateFor(mob);
    pruneVoices();
    if (ev === 'death_gurgle' && st.died) return block('already_dead');
    if (idle) {
      if (t < st.nextIdle) return block('mob_cooldown');
      if (dist > 18 && Math.random() > 0.45) { st.nextIdle = t + 2500 + Math.random() * 3000; return block('distant_sparse'); }
      if (t - lastIdleGlobal < nextIdleGap * 1000) return block('global_gap');
      if (zombieVoices.length >= 3) return block('voice_cap');
    } else {
      if (ev !== 'death_gurgle' && t < st.nextReact) return block('react_cooldown');
      if (ev !== 'death_gurgle' && t - lastReactGlobal < 350) return block('global_react_gap');
      if (zombieVoices.length >= 3) {
        var victim = null;
        var pri = ev === 'death_gurgle' ? 5 : ev === 'pain' ? 3 : 3;
        for (var i = 0; i < zombieVoices.length; i++) {
          var z = zombieVoices[i];
          if (z.pri < pri && (!victim || z.pri < victim.pri)) victim = z;
        }
        if (!victim) return block('voice_cap');
        stopSlot(victim); pruneVoices();
      }
    }
    var set = voiceSetFor(mob, k);
    if (!mob && opts.voice && V2_COUNTS[opts.voice]) {
      set = opts.voice === 'runner' ? 'male' : opts.voice;
    }
    var rel;
    if (runnerAmbient && CLYDEBANK[set]) {
      var runnerList = CLYDEBANK[set].attack;
      rel = 'audio/clydebank/' + pickNoRepeat(runnerList, set + 'runner');
    } else rel = chooseClip(set, ev, dist);
    var baseVol = { growl: 0.7, breath: 0.5, moan_distant: 0.85, snarl_close: 0.72, attack_scream: 0.78, pain: 0.62, death_gurgle: 0.72 }[ev] || 0.7;
    var vol = baseVol * (opts.volume != null ? clamp(+opts.volume, 0, 1) : 1);
    vol *= Math.pow(10, (Math.random() * 2 - 1) * 1.5 / 20);
    if (dist > 18) vol *= 0.7;
    var rate = 1 + (Math.random() * 2 - 1) * (set === 'female' ? 0.035 : 0.05);
    if (set === 'brute') rate *= 0.94;
    var pos = sourcePosFromOpts(opts);
    if (idle) {
      st.nextIdle = t + (6 + Math.random() * 8) * 1000 * (dist > 18 ? 1.5 : 1);
      lastIdleGlobal = t;
      nextIdleGap = 1.2 + Math.random();
    } else {
      st.nextReact = t + (2.5 + Math.random() * 1.5) * 1000;
      st.nextIdle = Math.max(st.nextIdle, t + 3000);
      if (ev !== 'death_gurgle') lastReactGlobal = t;
      if (ev === 'death_gurgle') {
        st.died = true;
        zombieVoices.slice().forEach(function (z) { if (mob && z.mob === mob) stopSlot(z); });
        pruneVoices();
      }
      if (runnerAmbient) st.nextReact = t + 4000;
    }
    if (!pos) {
      var dg = dist <= 3 ? 1 : Math.max(0, 3 / (3 + 0.65 * (dist - 3)));
      vol *= dg;
    }
    var slot = { end: now() + 4000, pri: ev === 'death_gurgle' ? 4 : reactive ? 3 : 1, idle: idle,
      mob: mob, cancelled: false, voice: null, src: { stop: function () {} } };
    zombieVoices.push(slot);
    var gen = generation, context = audio, requested = now();
    return load(rel).then(function (buf) {
      if (!buf || slot.cancelled || gen !== generation || context !== audio || disabled() || !available() || heldAudio()) {
        slot.end = 0; slot.cancelled = true; return false;
      }
      if (now() - requested > 900 || (ev !== 'death_gurgle' && mob && typeof mob === 'object' && (mob.dead || mob.alive === false))) {
        slot.end = 0; slot.cancelled = true; return false;
      }
      var livePos = mob ? sourcePosFromOpts({ mob: mob }) : null;
      var played = playBufferAt(buf, { rate: rate, gain: vol, pos: livePos || pos, pan: opts.pan,
        priority: ev === 'death_gurgle' ? 5 : reactive ? 3 : 1, kind: 'zombie', rel: rel, slot: slot });
      if (!played) { slot.end = 0; slot.cancelled = true; return false; }
      slot.voice = played.voice;
      slot.src = played.src;
      slot.end = now() + played.dur * 1000;
      stats.zombiePlayed++;
      stats.lastZombieClip = rel;
      stats.lastZombieVoice = set;
      return true;
    }, function () { slot.end = 0; slot.cancelled = true; return false; });
  }

  // ---------------------------------------------------------------- guns
  function gunClass(idOrKey, data) {
    var cands = [];
    if (data) { if (data.key) cands.push(data.key); if (data.id != null) cands.push(data.id); }
    if (idOrKey && typeof idOrKey === 'object') { if (idOrKey.key) cands.push(idOrKey.key); if (idOrKey.id != null) cands.push(idOrKey.id); }
    else if (idOrKey != null) cands.push(idOrKey);
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      var s = String(c).toLowerCase();
      if (GUNS[s]) return GUNS[s];
      if (GUN_IDS[s]) return GUN_IDS[s];
      var m = /^(smg|ar|lmg|sg|sn|br|rv|mp|mr)_/.exec(s);
      if (m) return { smg: 'smg', ar: 'ar', lmg: 'lmg', sg: 'shotgun', sn: 'sniper', br: 'ar', rv: 'revolver', mp: 'machinepistol', mr: 'marksman' }[m[1]];
    }
    return null;
  }
  var WEAPON_TONE = {
    smg_dalmuir: 0.96, smg_mountblow: 1.04, ar_duntocher: 0.97, ar_faifley: 1.03, br_hardgate: 1.0,
    lmg_ironworks: 0.96, lmg_boghead: 1.03, sg_coachman: 1.03, sg_clydeside: 0.96
  };
  function stopReloads() {
    reloadGeneration++;
    playing.slice().forEach(function (v) { if (v.kind === 'reload') stopPlaying(v); });
  }
  function weaponFiles(cls) {
    var def = GUN_FILES[cls], result = [];
    if (!def) return result;
    var i;
    for (i = 1; i <= def.fire; i++) result.push('audio/guns/' + cls + '_fire_' + pad2(i));
    for (i = 1; i <= def.pap; i++) result.push('audio/guns/' + (def.papBase || cls) + '_pap_fire_' + pad2(i));
    for (i = 1; i <= def.reload; i++) result.push('audio/guns/' + (def.reloadBase || cls) + '_reload_' + pad2(i));
    return result;
  }
  var warmingWeapon = null;
  var warmedWeapon = Object.create(null), warmedWeaponKey = null;
  function warmWeapon(c) {
    if (!c || c.gunId == null || disabled() || featureOff('nozombiesguns', 'glen_noZombiesGuns')) return;
    var w = c.weapons && c.weapons[c.gunId];
    var id = w && c.gunId != null ? { id: c.gunId, key: w.key } : c.gunId;
    var cls = gunClass(id);
    var token = String(c.gunId);
    if (lastWeapon !== null && lastWeapon !== token) stopReloads();
    lastWeapon = token;
    if (!cls || !GUN_FILES[cls]) return;
    var pap = !!(w && w.packed);
    var warmKey = token + ':' + pap + ':' + generation;
    if (warmedWeaponKey !== warmKey) {
      warmedWeaponKey = warmKey;
      warmedWeapon = Object.create(null);
    }
    if (warmingWeapon && warmingWeapon.context === audio) return;
    var all = weaponFiles(cls);
    var firing = all.filter(function (rel) {
      return rel.indexOf('_fire_') >= 0 && ((rel.indexOf('_pap_') >= 0) === pap);
    });
    var reloads = all.filter(function (rel) { return rel.indexOf('_reload_') >= 0; }).slice(0, 1);
    var list = firing.concat(reloads);
    var next = list.filter(function (rel) {
      return !warmedWeapon[rel] && !buffers[rel] && !loading[rel] &&
        (failedAt[rel] == null || now() - failedAt[rel] >= 2000);
    })[0];
    if (!next) return;
    warmedWeapon[next] = true;
    var tokenLoad = { context: audio };
    warmingWeapon = tokenLoad;
    load(next).then(function () { if (warmingWeapon === tokenLoad) warmingWeapon = null; });
  }

  function playGun(cls, action, data) {
    if (disabled() || featureOff('nozombiesguns', 'glen_noZombiesGuns')) return false;
    if (!ensureAudio() || !available() || heldAudio()) return false;
    var def = GUN_FILES[cls];
    if (!def) return false;
    if (action !== 'fire' && action !== 'reload') return false;
    data = data || {};
    var pap = !!(data.packed || data.pap);
    var group = action === 'reload' ? 'reload' : pap ? 'pap' : 'fire';
    var source = action === 'reload' ? (def.reloadBase || cls) : pap ? (def.papBase || cls) : cls;
    var suffix = action === 'reload' ? '_reload_' : pap ? '_pap_fire_' : '_fire_';
    var list = [];
    for (var i = 1; i <= def[group]; i++) list.push('audio/guns/' + source + suffix + pad2(i));
    var key = cls + '_' + group;
    var cached = list.filter(function (n) { return !!buffers[n]; });
    var choices = cached.length ? cached : list.slice();
    var fresh = choices.filter(function (n) { return n !== lastPick[key]; });
    if (fresh.length) choices = fresh;
    var rel = choices[Math.floor(Math.random() * choices.length)];
    lastPick[key] = rel;
    var rate = action === 'reload' ? 1 : (WEAPON_TONE[data.key] || 1) * (1 + (Math.random() * 2 - 1) * 0.025);
    if (action === 'reload' || action === 'fire') {
      if (action === 'reload' || playing.some(function (v) { return v.kind === 'reload'; })) stopReloads();
      else if (action === 'fire') reloadGeneration++;
    }
    var gen = generation, rg = reloadGeneration, context = audio, requested = now();
    function start(buf) {
      if (gen !== generation || context !== audio || disabled() || !available() || heldAudio()) return false;
      if (featureOff('nozombiesguns', 'glen_noZombiesGuns')) return false;
      if (action === 'reload' && rg !== reloadGeneration) return false;
      if (!buf) {
        if (typeof data.fallback === 'function') data.fallback();
        return false;
      }
      if (now() - requested > (action === 'fire' ? 250 : 900)) return false;
      var playRate = rate;
      if (action === 'reload' && Number(data.duration) > 0) playRate = clamp(buf.duration / Number(data.duration), 0.6, 1.8);
      var volume = data.volume != null ? clamp(+data.volume, 0, 1) : 1;
      var played = playBufferAt(buf, { rate: playRate, gain: (action === 'reload' ? 0.7 : 0.85) * volume,
        dest: out.sfx, priority: action === 'reload' ? 4 : 6, kind: action === 'reload' ? 'reload' : 'gun',
        room: action === 'reload' ? 0.12 : 0.3, rel: rel });
      if (played) {
        stats.guns++;
        stats.lastGunClip = rel;
        stats.lastGunClass = cls;
      }
      return !!played;
    }
    if (buffers[rel]) {
      usedAt[rel] = ++cacheClock;
      start(buffers[rel]);
    } else if (typeof data.fallback === 'function') {
      // Keep the first shot responsive while the selected weapon finishes loading.
      load(rel);
      data.fallback();
    } else {
      load(rel).then(start);
    }
    return true;
  }

  function handleGun(id, action, opts) {
    if (disabled() || featureOff('nozombiesguns', 'glen_noZombiesGuns')) return false;
    opts = opts || {};
    var Z = W.__glxZombies, c = ctxRef || (Z && Z.context) || {};
    var V = W.__glxZombiesV2, session = V && V.session;
    if (session && session.c) c = session.c;
    var heldId = c.gunId;
    var held = c.weapons && heldId != null ? c.weapons[heldId] : null;
    var defs = session && session.guns && session.guns.defs;
    if (!defs && V && V.data && Array.isArray(V.data.GUNS)) {
      defs = {};
      V.data.GUNS.forEach(function (g) { defs[g.id] = g; });
    }
    var direct = typeof id === 'object' && id ? (id.id != null ? id.id : id.key) : id;
    var target = direct;
    var currentDef = defs && heldId != null ? defs[heldId] : null;
    if (heldId != null && (direct == null || String(direct) === String(heldId) ||
        (currentDef && String(currentDef.profile) === String(direct)) ||
        (!currentDef && (direct === 212 || direct === 213 || direct === '212' || direct === '213')))) target = heldId;
    var def = defs ? defs[target] : null;
    var w = c.weapons && target != null ? c.weapons[target] : null;
    if ((def && def.cls === 'crossbow') || String(direct) === '4014' || direct === 'xb_banishment' || direct === 'crossbow') return false;
    var cls = def ? gunClass(def.key, def) : gunClass(target);
    if (!cls && w) cls = gunClass(w);
    if (!cls) cls = gunClass(id);
    if (!cls || !GUN_FILES[cls]) return false;
    var key = def && def.key || w && w.key || (typeof direct === 'string' ? direct : '');
    var data = { key: key, id: target, packed: !!(opts.packed || opts.pap || (w && w.packed)),
      duration: opts.duration || (w && (w.reloadTotal || w.reloadDuration)) || 0,
      volume: opts.volume, fallback: opts.fallback };
    return playGun(cls, action, data);
  }

  function playPerkChime() {
    if (disabled() || featureOff('nozombiesperkchime', 'glen_noZombiesPerkChime') || !ensureAudio() || !available() || heldAudio()) return false;
    var rel = 'audio/perks/perk_purchase_chime_' + pad2(1 + Math.floor(Math.random() * 2));
    if (rel === lastPick.perk) rel = rel.indexOf('01') >= 0 ? 'audio/perks/perk_purchase_chime_02' : 'audio/perks/perk_purchase_chime_01';
    lastPick.perk = rel;
    var gen = generation, context = audio, requested = now();
    load(rel).then(function (buf) {
      if (!buf || gen !== generation || context !== audio || disabled() || !available() || heldAudio() || now() - requested > 900) return;
      playing.slice().forEach(function (v) { if (v.kind === 'perk') stopPlaying(v); });
      var played = playBufferAt(buf, { gain: 0.28, dest: out.sfx, priority: 5, kind: 'perk', rel: rel });
      if (played) stats.perks++;
    });
    return true;
  }

  // ---------------------------------------------------------------- music
  function zoneFor(c) {
    var p = c && c.player && c.player.position;
    if (!p) return 'concourse';
    var round = c.game && c.game.round ? c.game.round : 1;
    var alive = 0;
    var zs = c.game && c.game.zombies ? c.game.zombies : [];
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z.dead) continue;
      var r = z.root || z.g;
      if (r && r.position && Math.hypot(r.position.x - p.x, r.position.z - p.z) < 14) alive++;
    }
    if (round >= 10 || alive >= 9) return 'horde';
    if (p.z <= 5.5 && (p.x < 0.4 || p.x > 11.6)) return 'corridors';
    if (p.y >= 3.5 && p.z <= 5.5) return 'corridors';
    return 'concourse';
  }
  function removeTrack(z) {
    var tr = musicState.tracks[z];
    if (!tr) return;
    tr.cancelled = true;
    if (tr.voice) stopPlaying(tr.voice);
    try { tr.gain.disconnect(); } catch (_) {}
    delete musicState.tracks[z];
  }
  function ensureTrack(zone) {
    var tr = musicState.tracks[zone];
    if (tr) return tr;
    var g = audio.createGain(); g.gain.value = 0;
    g.connect(out.music);
    tr = musicState.tracks[zone] = { gain: g, src: null, zone: zone, level: 0, cancelled: false, lastActive: audio.currentTime };
    var context = audio, gen = generation;
    load(MUSIC[zone]).then(function (buf) {
      if (tr.cancelled || gen !== generation || context !== audio || musicState.tracks[zone] !== tr) return;
      if (!buf || disabled() || !available()) { removeTrack(zone); return; }
      if (!makeRoom(10)) { removeTrack(zone); return; }
      var src = audio.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.loopStart = 0; src.loopEnd = buf.duration;
      src.connect(g);
      var v = { src: src, gain: g, priority: 10, music: true, kind: 'music', rel: MUSIC[zone],
        context: context, dest: g, done: false, order: ++voiceOrder };
      playing.push(v);
      try { src.start(); } catch (_) { finishPlaying(v); removeTrack(zone); return; }
      tr.src = src; tr.voice = v;
      setTarget(g.gain, musicState.want === zone ? 0.62 : 0, 5.0 / 3);
      tr.level = musicState.want === zone ? 0.62 : 0;
      updateTension();
    });
    return tr;
  }
  function musicReady() {
    if (disabled() || featureOff('nozombieszonemusic', 'glen_noZombiesZoneMusic')) return false;
    return Object.keys(musicState.tracks).some(function (z) {
      var tr = musicState.tracks[z];
      return !!tr.src && !tr.cancelled && tr.voice && !tr.voice.done;
    });
  }
  function updateTension() {
    var ready = musicReady();
    if (ready === musicState.tensionSilenced) return;
    musicState.tensionSilenced = ready;
    var B = bridge();
    if (B && B.tension) B.tension(ready);
  }
  function stopMusic() {
    Object.keys(musicState.tracks).forEach(removeTrack);
    musicState.current = null; musicState.want = null;
    updateTension();
  }
  function updateMusic(c) {
    if (featureOff('nozombieszonemusic', 'glen_noZombiesZoneMusic') || over) {
      if (Object.keys(musicState.tracks).length) stopMusic();
      return;
    }
    if (!ensureAudio()) return;
    var zone = zoneFor(c);
    musicState.want = zone;
    ensureTrack(zone);
    Object.keys(MUSIC).forEach(function (z) {
      var tr = musicState.tracks[z];
      if (!tr) return;
      if (z === zone) tr.lastActive = audio.currentTime;
      var wantedPlaying = musicState.tracks[zone] && musicState.tracks[zone].src;
      var target = z === zone ? 0.62 : 0;
      if (z !== zone && !wantedPlaying && tr.src) target = tr.level;
      if (tr.level !== target) {
        tr.level = target;
        setTarget(tr.gain.gain, target, 5.0 / 3);
      }
      if (z !== zone && wantedPlaying && audio.currentTime - tr.lastActive >= 5) removeTrack(z);
    });
    musicState.current = zone;
  }

  function disconnectReflections() {
    if (!refl) return;
    [refl.input, refl.wetGain].forEach(function (n) { try { n.disconnect(); } catch (_) {} });
    refl.taps.forEach(function (t) {
      [t.dly, t.lp, t.g, t.pan].forEach(function (n) { if (n) try { n.disconnect(); } catch (_) {} });
    });
    Object.keys(refl.conv).forEach(function (k) { try { refl.conv[k].disconnect(); } catch (_) {} });
    refl = null;
  }
  function stopSession(clearCache) {
    generation++;
    reloadGeneration++;
    zombieVoices.forEach(function (z) { z.cancelled = true; z.end = 0; });
    playing.slice().forEach(stopPlaying);
    playing = []; zombieVoices = [];
    Object.keys(musicState.tracks).forEach(removeTrack);
    musicState.current = null; musicState.want = null;
    updateTension();
    activeVoices.slice().forEach(releaseSpatial);
    activeVoices = [];
    if (clearCache) {
      disconnectReflections();
      buffers = Object.create(null); loading = Object.create(null);
      usedAt = Object.create(null); failedAt = Object.create(null);
      warmingWeapon = null;
    }
  }

  // ---------------------------------------------------------------- install
  var cuesRegistered = false, cueAudio = null, cueContext = null;
  var originalFire = null, originalReload = null;

  function originalGun(cls, action, data) {
    var A = W.__glxZombiesAudio;
    if (!A) return false;
    var B = bridge();
    data = data || {};
    var small = cls === 'smg' || cls === 'machinepistol' || cls === 'revolver' || cls === 'raygun';
    var id = small ? 212 : 213;
    if (action === 'fire') {
      var f = B && B.fire ? B.fire : originalFire ? originalFire.bind(A) : A.playGunFire && A.playGunFire.bind(A);
      return f ? f(id, { pap: !!(data.packed || data.pap) }) : false;
    }
    var r = B && B.reload ? B.reload : originalReload ? originalReload.bind(A) : A.playGunReload && A.playGunReload.bind(A);
    return r ? r(id, { duration: data.duration }) : false;
  }

  function registerGunCues(c) {
    var a = (c && c.audio) || (ctxRef && ctxRef.audio) || (W.__glxZombies && W.__glxZombies.context && W.__glxZombies.context.audio);
    if (!a || typeof a.register !== 'function') return;
    if (cuesRegistered && cueAudio === a && cueContext === a.context) return;
    var success = true;
    Object.keys(GUNS).forEach(function (key) {
      var cls = GUNS[key];
      if (cls === 'pistol' || cls === 'rifle') return;
      ['fire', 'reload'].forEach(function (action) {
        var result = a.register('muzic.gun_' + key + '_' + action, function (data, context) {
          if (context) ctxRef = context;
          data = data || {};
          var d = Object.assign({}, data);
          if (!d.key) d.key = key;
          if (disabled() || featureOff('nozombiesguns', 'glen_noZombiesGuns')) return originalGun(cls, action, d);
          var A = W.__glxZombiesAudio, B = bridge();
          var st = B && B.status ? B.status() : A && A.status ? A.status() : null;
          if (st && (!st.active || st.paused || st.disabled)) return false;
          d.fallback = function () { return originalGun(cls, action, data); };
          return playGun(cls, action, d);
        });
        if (result === false) success = false;
      });
    });
    cuesRegistered = success;
    cueAudio = a;
    cueContext = a.context || null;
  }

  function wrapApi() {
    var A = W.__glxZombiesAudio;
    if (!A || A.__v3Wrapped) return !!A;
    A.__v3Wrapped = true;
    originalFire = typeof A.playGunFire === 'function' ? A.playGunFire : null;
    originalReload = typeof A.playGunReload === 'function' ? A.playGunReload : null;
    if (!A.v3Bridge) {
      if (originalFire) {
        A.playGunFire = function (id, opts) {
          var self = this, args = arguments, o = Object.assign({}, opts || {});
          o.fallback = function () { return originalFire.apply(self, args); };
          if (handleGun(id, 'fire', o)) return Promise.resolve(true);
          return originalFire.apply(self, args);
        };
      }
      if (originalReload) {
        A.playGunReload = function (id, opts) {
          var self = this, args = arguments, o = Object.assign({}, opts || {});
          o.fallback = function () { return originalReload.apply(self, args); };
          if (handleGun(id, 'reload', o)) return Promise.resolve(true);
          return originalReload.apply(self, args);
        };
      }
    }
    var origPerk = A.playPerk;
    if (typeof origPerk === 'function') {
      A.playPerk = function (id) {
        var r = origPerk.apply(this, arguments);
        try {
          var k = String(id && typeof id === 'object' ? (id.id != null ? id.id : id.name || '') : id || '').toLowerCase();
          if (k !== 'drink' && !disabled() && !featureOff('nozombiesperkchime', 'glen_noZombiesPerkChime')) playPerkChime();
        } catch (_) {}
        return r;
      };
    }
    ['playGameOver', 'playRoundStart'].forEach(function (name) {
      var orig = A[name];
      if (typeof orig !== 'function') return;
      A[name] = function () {
        var r = orig.apply(this, arguments);
        if (name === 'playGameOver') {
          over = true;
          stopSession(false);
        } else over = false;
        return r;
      };
    });
    ['stopAll', 'dispose'].forEach(function (name) {
      var orig = A[name];
      if (typeof orig !== 'function') return;
      A[name] = function () {
        stopSession(name === 'dispose');
        if (name === 'dispose') { cuesRegistered = false; cueContext = null; }
        return orig.apply(this, arguments);
      };
    });
    if (typeof A.setModeActive === 'function') {
      var originalMode = A.setModeActive;
      A.setModeActive = function (on) {
        if (!on) stopSession(false);
        else if (over) over = false;
        return originalMode.apply(this, arguments);
      };
    }

    var mod = A.module;
    if (mod && typeof mod.update === 'function' && !mod.__v3Wrapped) {
      mod.__v3Wrapped = true;
      var origUpdate = mod.update;
      var lastProbe = -1e9, lastOcc = -1e9;
      mod.update = function (c) {
        var r = origUpdate.apply(this, arguments);
        try {
          if (c) ctxRef = c;
          registerGunCues(c);
          if (disabled()) {
            if (playing.length || Object.keys(musicState.tracks).length || activeVoices.length) stopSession(false);
            return r;
          }
          if (c && c.player && ensureAudio() && available()) {
            syncListener(c);
            var t = now();
            if (t - lastProbe > 150) { lastProbe = t; probeRoom(); }
            if (t - lastOcc > 125) { lastOcc = t; updateOcclusion(); warmWeapon(c); pruneVoices(); }
            updateMusic(c);
          }
        } catch (e) { stats.lastError = String(e && e.message || e); }
        return r;
      };
      var origInit = mod.init;
      if (typeof origInit === 'function') {
        mod.init = function (c) {
          var r = origInit.apply(this, arguments);
          try {
            ctxRef = c || ctxRef;
            over = false;
            lastWeapon = null;
            cuesRegistered = false;
            registerGunCues(c);
          } catch (e) { stats.lastError = String(e && e.message || e); }
          return r;
        };
      }
      var origStart = mod.start;
      if (typeof origStart === 'function') {
        mod.start = function (c) {
          over = false;
          if (c) ctxRef = c;
          var r = origStart.apply(this, arguments);
          registerGunCues(c || ctxRef);
          return r;
        };
      }
      var origDispose = mod.dispose;
      if (typeof origDispose === 'function') {
        mod.dispose = function () {
          stopSession(true);
          cuesRegistered = false; cueContext = null;
          return origDispose.apply(this, arguments);
        };
      }
    }
    return true;
  }

  var api = {
    version: 3,
    replacesTensionBed: musicReady,
    disabled: disabled,
    handleZombie: handleZombie,
    routeVoice: routeVoice,
    voiceSetFor: voiceSetFor,
    gunClass: gunClass,
    playGun: playGun,
    handleGun: handleGun,
    playPerkChime: playPerkChime,
    wallsBetween: wallsBetween,
    castHorizontal: castHorizontal,
    classifyRoom: classifyRoom,
    occlusionFor: occlusionFor,
    zoneFor: zoneFor,
    probeRoom: probeRoom,
    syncListener: syncListener,
    setContext: function (c) { ctxRef = c; },
    registerGunCues: registerGunCues,
    releaseSpatial: releaseSpatial,
    assetUrl: assetUrl,
    stop: function () { stopSession(false); },
    voiceCount: function () { pruneVoices(); return playing.length; },
    makeRoomForLegacy: function (priority) {
      pruneVoices();
      var B = bridge();
      while (playing.length + (B && B.count ? B.count() : 0) >= MAX_VOICES) {
        var victim = lowestV3(priority, false);
        var legacy = B && B.lowest ? B.lowest() : null;
        if (!victim || (legacy && legacy.priority <= victim.priority)) return false;
        stopPlaying(victim);
      }
      return true;
    },
    state: function () {
      pruneVoices();
      return {
        disabled: disabled(), room: acoust.room, rt60: Math.round(acoust.rt * 100) / 100, wet: Math.round(acoust.wet * 100) / 100,
        walls: acoust.walls.slice(), taps: acoust.taps.map(function (t) { return { dir: t.idx, dist: Math.round(t.dist * 100) / 100, delayMs: Math.round(2 * t.dist / SPEED * 1000) }; }),
        music: musicState.current, listener: { x: listener.x, y: listener.y, z: listener.z, yaw: listener.yaw, pitch: listener.pitch },
        activeSpatial: activeVoices.length, zombieVoices: zombieVoices.length,
        activeVoices: playing.length, totalVoices: totalVoices(), maxVoices: MAX_VOICES, stats: stats
      };
    },
    _acoust: acoust,
    _listener: listener
  };
  W.__glxZombiesAcousticsV3 = api;

  function install() {
    if (!installed && wrapApi()) installed = true;
    registerGunCues(ctxRef);
  }
  install();
  if ((!installed || !cuesRegistered) && W.setInterval) {
    var tries = 0;
    var iv = W.setInterval(function () {
      tries++; install();
      if ((installed && cuesRegistered) || tries > 80) W.clearInterval(iv);
    }, 250);
  }
  if (W.document && W.document.addEventListener) W.document.addEventListener('DOMContentLoaded', install);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
