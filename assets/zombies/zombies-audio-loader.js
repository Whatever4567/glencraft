(function (W) {
  'use strict';
  if (!W || W.__glxZombiesAudio) return;

  var D = W.document || null;
  var MAX_VOICES = 12;
  var FADE = 2.5;

  // Number of variants behind every event. Audio files are numbered _01; box, crossbow and perks _1.
  var COUNTS = { 'zombie_male_growl': 8, 'zombie_male_breath': 8, 'zombie_male_moan_distant': 8, 'zombie_male_snarl_close': 8, 'zombie_male_attack_scream': 8, 'zombie_male_pain': 8, 'zombie_male_death_gurgle': 8, 'zombie_female_growl': 8, 'zombie_female_breath': 8, 'zombie_female_moan_distant': 8, 'zombie_female_snarl_close': 8, 'zombie_female_attack_scream': 8, 'zombie_female_pain': 8, 'zombie_female_death_gurgle': 8, 'zombie_brute_growl': 5, 'zombie_brute_breath': 5, 'zombie_brute_moan_distant': 5, 'zombie_brute_snarl_close': 5, 'zombie_brute_attack_scream': 5, 'zombie_brute_pain': 5, 'zombie_brute_death_gurgle': 5, 'zombie_runner_growl': 5, 'zombie_runner_breath': 5, 'zombie_runner_moan_distant': 5, 'zombie_runner_snarl_close': 5, 'zombie_runner_attack_scream': 5, 'zombie_runner_pain': 5, 'zombie_runner_death_gurgle': 5, 'zombie_crawler_growl': 5, 'zombie_crawler_breath': 5, 'zombie_crawler_moan_distant': 5, 'zombie_crawler_snarl_close': 5, 'zombie_crawler_attack_scream': 5, 'zombie_crawler_pain': 5, 'zombie_crawler_death_gurgle': 5, 'hellhound_bark': 8, 'hellhound_snarl': 6, 'hellhound_pant': 4, 'hellhound_bite_snap': 5, 'hellhound_yelp': 6, 'hellhound_death': 5, 'hellhound_spawn': 3, 'gore_bullet_flesh': 8, 'gore_headshot': 6, 'gore_limb_tear': 5, 'gore_melee_hit': 6, 'barricade_rip': 6, 'barricade_repair': 5, 'gun1_fire': 4, 'gun1_pap_fire': 4, 'gun2_fire': 5, 'gun2_pap_fire': 5, 'gun1_reload': 2, 'gun2_reload': 2, 'amb_drone_loop': 1, 'amb_flicker_buzz_loop': 1, 'amb_wind_loop': 1, 'lava_crackle_loop': 1, 'amb_distant_scream': 6, 'amb_glass_crunch': 5, 'amb_far_bang': 6, 'round_start': 2, 'round_end': 2, 'dog_round_start': 2, 'dog_round_end': 2, 'game_over': 2, 'music_tension_loop': 1, 'pack_a_punch_jingle': 2, 'pack_a_punch_upgrade': 2, 'powerup_pickup': 2, 'points_gain': 3, 'buy_confirm': 3, 'buy_denied': 3, 'perk_drink': 2, 'perks/perk_ironclad_idle_loop': 1, 'perks/perk_ironclad_buy': 1, 'perks/perk_slick_hands_idle_loop': 1, 'perks/perk_slick_hands_buy': 1, 'perks/perk_hair_trigger_idle_loop': 1, 'perks/perk_hair_trigger_buy': 1, 'perks/perk_revive_core_idle_loop': 1, 'perks/perk_revive_core_buy': 1, 'perks/perk_highland_stride_idle_loop': 1, 'perks/perk_highland_stride_buy': 1, 'perks/perk_shock_pulse_idle_loop': 1, 'perks/perk_packhorse_idle_loop': 1, 'perks/perk_packhorse_buy': 1, 'perks/perk_bareknuckle_idle_loop': 1, 'perks/perk_bareknuckle_buy': 1, 'perks/perk_hawkeye_idle_loop': 1, 'perks/perk_hawkeye_buy': 1, 'perks/perk_staticflux_idle_loop': 1, 'perks/perk_staticflux_buy': 1, 'perks/perk_frostweb_idle_loop': 1, 'perks/perk_frostweb_buy': 1, 'perks/perk_everafter_idle_loop': 1, 'perks/perk_everafter_buy': 1, 'perks/perk_shock_pulse_buy': 1, 'box/spin': 3, 'box/lid_creak': 3, 'box/lid_close': 2, 'box/cycle_tick': 4, 'box/reveal_choir': 3, 'box/teddy_laugh': 3, 'box/teddy_shake': 3, 'box/fly_off': 3, 'box/land_thud': 3, 'crossbow/draw_release': 4, 'crossbow/flight': 4, 'crossbow/impact': 4, 'crossbow/burn_loop': 3, 'crossbow/burn_scream_male': 2, 'crossbow/burn_scream_female': 2 };
  var CACHE_BUDGET = 64 * 1024 * 1024;
  var VARIANTS = Object.create(null);
  Object.keys(COUNTS).forEach(function (key) {
    var list = [], side = key.indexOf('/') >= 0;
    for (var i = 1; i <= COUNTS[key]; i++) {
      if (/_loop$/.test(key) && COUNTS[key] === 1) list.push(key);
      else list.push(key + '_' + (side ? i : (i < 10 ? '0' + i : '' + i)));
    }
    VARIANTS[key] = list;
  });
  var V3_ALIASES = Object.assign(Object.create(null), {"zombie_brute_attack_scream_02":"zombie_brute_attack_scream_01","zombie_brute_attack_scream_03":"zombie_brute_attack_scream_01","zombie_brute_attack_scream_04":"zombie_brute_attack_scream_01","zombie_brute_attack_scream_05":"zombie_brute_attack_scream_01","zombie_brute_breath_01":"zombie_brute_growl_01","zombie_brute_breath_02":"zombie_brute_growl_01","zombie_brute_breath_03":"zombie_brute_growl_01","zombie_brute_breath_04":"zombie_brute_growl_01","zombie_brute_breath_05":"zombie_brute_growl_01","zombie_brute_death_gurgle_01":"zombie_brute_growl_01","zombie_brute_death_gurgle_02":"zombie_brute_growl_01","zombie_brute_death_gurgle_03":"zombie_brute_growl_01","zombie_brute_death_gurgle_04":"zombie_brute_growl_01","zombie_brute_death_gurgle_05":"zombie_brute_growl_01","zombie_brute_growl_02":"zombie_brute_growl_01","zombie_brute_growl_03":"zombie_brute_growl_01","zombie_brute_growl_04":"zombie_brute_growl_01","zombie_brute_growl_05":"zombie_brute_growl_01","zombie_brute_moan_distant_01":"zombie_brute_growl_01","zombie_brute_moan_distant_02":"zombie_brute_growl_01","zombie_brute_moan_distant_03":"zombie_brute_growl_01","zombie_brute_moan_distant_04":"zombie_brute_growl_01","zombie_brute_moan_distant_05":"zombie_brute_growl_01","zombie_brute_pain_01":"zombie_brute_snarl_close_01","zombie_brute_pain_02":"zombie_brute_snarl_close_01","zombie_brute_pain_03":"zombie_brute_snarl_close_01","zombie_brute_pain_04":"zombie_brute_snarl_close_01","zombie_brute_pain_05":"zombie_brute_snarl_close_01","zombie_brute_snarl_close_02":"zombie_brute_snarl_close_01","zombie_brute_snarl_close_03":"zombie_brute_snarl_close_01","zombie_brute_snarl_close_04":"zombie_brute_snarl_close_01","zombie_brute_snarl_close_05":"zombie_brute_snarl_close_01","zombie_female_attack_scream_03":"zombie_female_attack_scream_01","zombie_female_attack_scream_04":"zombie_female_attack_scream_02","zombie_female_attack_scream_05":"zombie_female_attack_scream_01","zombie_female_attack_scream_06":"zombie_female_attack_scream_02","zombie_female_attack_scream_07":"zombie_female_attack_scream_01","zombie_female_attack_scream_08":"zombie_female_attack_scream_02","zombie_female_breath_03":"zombie_female_breath_01","zombie_female_breath_04":"zombie_female_breath_02","zombie_female_breath_05":"zombie_female_breath_01","zombie_female_breath_06":"zombie_female_breath_02","zombie_female_breath_07":"zombie_female_breath_01","zombie_female_breath_08":"zombie_female_breath_02","zombie_female_death_gurgle_02":"zombie_female_death_gurgle_01","zombie_female_death_gurgle_03":"zombie_female_death_gurgle_01","zombie_female_death_gurgle_04":"zombie_female_death_gurgle_01","zombie_female_death_gurgle_05":"zombie_female_death_gurgle_01","zombie_female_death_gurgle_06":"zombie_female_death_gurgle_01","zombie_female_death_gurgle_07":"zombie_female_death_gurgle_01","zombie_female_death_gurgle_08":"zombie_female_death_gurgle_01","zombie_female_growl_02":"zombie_female_growl_01","zombie_female_growl_03":"zombie_female_growl_01","zombie_female_growl_04":"zombie_female_growl_01","zombie_female_growl_05":"zombie_female_growl_01","zombie_female_growl_06":"zombie_female_growl_01","zombie_female_growl_07":"zombie_female_growl_01","zombie_female_growl_08":"zombie_female_growl_01","zombie_female_moan_distant_05":"zombie_female_moan_distant_01","zombie_female_moan_distant_06":"zombie_female_moan_distant_02","zombie_female_moan_distant_07":"zombie_female_moan_distant_03","zombie_female_moan_distant_08":"zombie_female_moan_distant_04","zombie_female_pain_02":"zombie_female_pain_01","zombie_female_pain_03":"zombie_female_pain_01","zombie_female_pain_04":"zombie_female_pain_01","zombie_female_pain_05":"zombie_female_pain_01","zombie_female_pain_06":"zombie_female_pain_01","zombie_female_pain_07":"zombie_female_pain_01","zombie_female_pain_08":"zombie_female_pain_01","zombie_female_snarl_close_04":"zombie_female_snarl_close_01","zombie_female_snarl_close_05":"zombie_female_snarl_close_02","zombie_female_snarl_close_06":"zombie_female_snarl_close_03","zombie_female_snarl_close_07":"zombie_female_snarl_close_01","zombie_female_snarl_close_08":"zombie_female_snarl_close_02","zombie_male_attack_scream_03":"zombie_male_attack_scream_01","zombie_male_attack_scream_04":"zombie_male_attack_scream_02","zombie_male_attack_scream_05":"zombie_male_attack_scream_01","zombie_male_attack_scream_06":"zombie_male_attack_scream_02","zombie_male_attack_scream_07":"zombie_male_attack_scream_01","zombie_male_attack_scream_08":"zombie_male_attack_scream_02","zombie_male_breath_03":"zombie_male_breath_01","zombie_male_breath_04":"zombie_male_breath_02","zombie_male_breath_05":"zombie_male_breath_01","zombie_male_breath_06":"zombie_male_breath_02","zombie_male_breath_07":"zombie_male_breath_01","zombie_male_breath_08":"zombie_male_breath_02","zombie_male_death_gurgle_02":"zombie_male_death_gurgle_01","zombie_male_death_gurgle_03":"zombie_male_death_gurgle_01","zombie_male_death_gurgle_04":"zombie_male_death_gurgle_01","zombie_male_death_gurgle_05":"zombie_male_death_gurgle_01","zombie_male_death_gurgle_06":"zombie_male_death_gurgle_01","zombie_male_death_gurgle_07":"zombie_male_death_gurgle_01","zombie_male_death_gurgle_08":"zombie_male_death_gurgle_01","zombie_male_growl_03":"zombie_male_growl_01","zombie_male_growl_04":"zombie_male_growl_02","zombie_male_growl_05":"zombie_male_growl_01","zombie_male_growl_06":"zombie_male_growl_02","zombie_male_growl_07":"zombie_male_growl_01","zombie_male_growl_08":"zombie_male_growl_02","zombie_male_moan_distant_05":"zombie_male_moan_distant_01","zombie_male_moan_distant_06":"zombie_male_moan_distant_02","zombie_male_moan_distant_07":"zombie_male_moan_distant_03","zombie_male_moan_distant_08":"zombie_male_moan_distant_04","zombie_male_pain_02":"zombie_male_pain_01","zombie_male_pain_03":"zombie_male_pain_01","zombie_male_pain_04":"zombie_male_pain_01","zombie_male_pain_05":"zombie_male_pain_01","zombie_male_pain_06":"zombie_male_pain_01","zombie_male_pain_07":"zombie_male_pain_01","zombie_male_pain_08":"zombie_male_pain_01","zombie_male_snarl_close_04":"zombie_male_snarl_close_01","zombie_male_snarl_close_05":"zombie_male_snarl_close_02","zombie_male_snarl_close_06":"zombie_male_snarl_close_03","zombie_male_snarl_close_07":"zombie_male_snarl_close_01","zombie_male_snarl_close_08":"zombie_male_snarl_close_02","zombie_runner_attack_scream_01":"zombie_male_attack_scream_01","zombie_runner_attack_scream_02":"zombie_male_attack_scream_02","zombie_runner_attack_scream_03":"zombie_male_attack_scream_01","zombie_runner_attack_scream_04":"zombie_male_attack_scream_02","zombie_runner_attack_scream_05":"zombie_male_attack_scream_01","zombie_runner_breath_01":"zombie_male_breath_01","zombie_runner_breath_02":"zombie_male_breath_02","zombie_runner_breath_03":"zombie_male_breath_01","zombie_runner_breath_04":"zombie_male_breath_02","zombie_runner_breath_05":"zombie_male_breath_01","zombie_runner_death_gurgle_01":"zombie_male_death_gurgle_01","zombie_runner_death_gurgle_02":"zombie_male_death_gurgle_01","zombie_runner_death_gurgle_03":"zombie_male_death_gurgle_01","zombie_runner_death_gurgle_04":"zombie_male_death_gurgle_01","zombie_runner_death_gurgle_05":"zombie_male_death_gurgle_01","zombie_runner_growl_01":"zombie_male_growl_01","zombie_runner_growl_02":"zombie_male_growl_02","zombie_runner_growl_03":"zombie_male_growl_01","zombie_runner_growl_04":"zombie_male_growl_02","zombie_runner_growl_05":"zombie_male_growl_01","zombie_runner_moan_distant_01":"zombie_male_moan_distant_01","zombie_runner_moan_distant_02":"zombie_male_moan_distant_02","zombie_runner_moan_distant_03":"zombie_male_moan_distant_03","zombie_runner_moan_distant_04":"zombie_male_moan_distant_04","zombie_runner_moan_distant_05":"zombie_male_moan_distant_01","zombie_runner_pain_01":"zombie_male_pain_01","zombie_runner_pain_02":"zombie_male_pain_01","zombie_runner_pain_03":"zombie_male_pain_01","zombie_runner_pain_04":"zombie_male_pain_01","zombie_runner_pain_05":"zombie_male_pain_01","zombie_runner_snarl_close_01":"zombie_male_snarl_close_01","zombie_runner_snarl_close_02":"zombie_male_snarl_close_02","zombie_runner_snarl_close_03":"zombie_male_snarl_close_03","zombie_runner_snarl_close_04":"zombie_male_snarl_close_01","zombie_runner_snarl_close_05":"zombie_male_snarl_close_02"});
  function v3Name(name) { return V3_ALIASES[name] || name; }
  Object.keys(VARIANTS).forEach(function (key) {
    var seen = Object.create(null);
    VARIANTS[key] = VARIANTS[key].map(v3Name).filter(function (n) {
      if (seen[n]) return false;
      seen[n] = true; return true;
    });
  });
  var LOOP_FILES = {
    zombies_tension_bed_loop: 'music_tension_loop',
    lava_crackle_loop: 'lava_crackle_loop',
    flicker_buzz_loop: 'amb_flicker_buzz_loop'
  };
  var AMB_BED = { drone: 'amb_drone_loop', wind: 'amb_wind_loop' };

  var GUNS = {
    '212': 'pistol', 'pistol': 'pistol', 'gun1': 'pistol', 'it.pistol': 'pistol', 'highland pistol': 'pistol',
    '213': 'rifle', 'musket': 'rifle', 'rifle': 'rifle', 'gun2': 'rifle', 'it.musket': 'rifle',
    'highland rifle': 'rifle', 'highland musket': 'rifle'
  };
  var CROSSBOW_IDS = Object.create(null);
  ['crossbow', '4014', 'xb_banishment', 'reiver crossbow', 'reiver cataclysm', 'it.crossbow', 'firebolt'].forEach(function (k) { CROSSBOW_IDS[k] = true; });
  var PERKS = Object.assign(Object.create(null), {
    ironclad: 'ironclad', ironheart: 'ironclad', juggernaut: 'ironclad', juggernog: 'ironclad', jugg: 'ironclad',
    ironbark: 'ironclad', packhorse: 'packhorse', bareknuckle: 'bareknuckle',
    slickhands: 'slick_hands', quickhand: 'slick_hands', sleight: 'slick_hands', speedcola: 'slick_hands',
    frostweb: 'frostweb',
    twinshot: 'hair_trigger', doublefire: 'hair_trigger', doubletap: 'hair_trigger',
    hairtrigger: 'hair_trigger', hawkeye: 'hawkeye',
    revivecore: 'revive_core', revive: 'revive_core', quickrevive: 'revive_core',
    secondwind: 'revive_core', everafter: 'everafter',
    highlandstride: 'highland_stride', staminup: 'highland_stride', stamina: 'highland_stride',
    shockpulse: 'shock_pulse', shockproof: 'shock_pulse', staticflux: 'staticflux',
    drink: 'drink'
  });

  var VOICES = ['male', 'female', 'brute', 'runner', 'crawler'];
  var ZOMBIE_EVENTS = ['growl', 'breath', 'moan_distant', 'snarl_close', 'attack_scream', 'pain', 'death_gurgle'];
  var ZOMBIES = Object.assign(Object.create(null), {
    growl: 'growl', breath: 'breath', moan_distant: 'moan_distant', moan: 'moan_distant',
    snarl_close: 'snarl_close', snarl: 'snarl_close', attack_scream: 'attack_scream', attack: 'attack_scream',
    scream: 'attack_scream', sprint: 'attack_scream', pain: 'pain', hit: 'pain', hurt: 'pain',
    death_gurgle: 'death_gurgle', death: 'death_gurgle', die: 'death_gurgle',
    groan: '@ambient', brute: '@ambient', crawler: '@ambient', shriek: 'attack_scream'
  });
  var KIND_VOICE = Object.assign(Object.create(null), { brute: 'brute', crawler: 'crawler', shriek: 'runner', sprint: 'runner' });
  var DOGS = Object.assign(Object.create(null), {
    bark: 'bark', snarl: 'snarl', pant: 'pant', bite_snap: 'bite_snap', bite: 'bite_snap', lunge: 'bite_snap',
    attack: 'bite_snap', yelp: 'yelp', pain: 'yelp', hit: 'yelp', death: 'death', spawn: 'spawn'
  });
  var GORE = Object.assign(Object.create(null), {
    bullet_flesh: 'bullet_flesh', flesh: 'bullet_flesh', bullet: 'bullet_flesh', hit: 'bullet_flesh',
    headshot: 'headshot', limb_tear: 'limb_tear', limb: 'limb_tear', tear: 'limb_tear',
    melee_hit: 'melee_hit', melee: 'melee_hit', knife: 'melee_hit'
  });
  var BARRICADE = Object.assign(Object.create(null), {
    rip: 'barricade_rip', barricade_rip: 'barricade_rip', tear: 'barricade_rip', break: 'barricade_rip',
    repair: 'barricade_repair', barricade_repair: 'barricade_repair', rebuild: 'barricade_repair', fix: 'barricade_repair'
  });
  var AMBIENT = Object.assign(Object.create(null), {
    distant_scream: 'amb_distant_scream', scream: 'amb_distant_scream',
    glass_crunch: 'amb_glass_crunch', glass: 'amb_glass_crunch',
    far_bang: 'amb_far_bang', bang: 'amb_far_bang'
  });
  var BOX = Object.assign(Object.create(null), {
    lid_creak: 'lid_creak', open: 'lid_creak', lidcreak: 'lid_creak',
    spin: 'spin', spinmusic: 'spin',
    cycle_tick: 'cycle_tick', cycletick: 'cycle_tick', tick: 'cycle_tick',
    reveal: 'reveal', finalreveal: 'reveal', reveal_choir: 'reveal', land: 'reveal',
    teddy_laugh: 'teddy_laugh', laugh: 'teddy_laugh', bearlaugh: 'teddy_laugh',
    teddy_shake: 'teddy_shake', shake: 'teddy_shake',
    fly_off: 'fly_off', flyoff: 'fly_off', move: 'fly_off',
    land_thud: 'land_thud', landthud: 'land_thud', arrive: 'land_thud',
    lid_close: 'lid_close', lidclose: 'lid_close', close: 'lid_close'
  });
  var BOX_FILES = {
    lid_creak: 'box/lid_creak', spin: 'box/spin', cycle_tick: 'box/cycle_tick', reveal: 'box/reveal_choir',
    teddy_laugh: 'box/teddy_laugh', teddy_shake: 'box/teddy_shake', fly_off: 'box/fly_off',
    land_thud: 'box/land_thud', lid_close: 'box/lid_close'
  };
  // Mystery Box cue clock from the box animation, in ms from purchase.
  var BOX_OPEN = 1400, BOX_SPIN = 5500, BOX_OFFER = 4500;
  var BOX_TICKS = [1400, 1499, 1603, 1715, 1834, 1961, 2096, 2240, 2393, 2556, 2730, 2915, 3112, 3322, 3545, 3783, 4036, 4306, 4594, 4900, 5400, 5900, 6400];
  var CROSSBOW = Object.assign(Object.create(null), {
    draw: 'draw_release', draw_release: 'draw_release', release: 'draw_release', fire: 'draw_release',
    flight: 'flight', impact: 'impact', hit: 'impact', burn_scream: 'burn_scream', scream: 'burn_scream'
  });
  var MAX_DOG_VOICES = 3, DOG_COOLDOWN = 140, MAX_BURNS = 3;
  var lastDog = -1e9, dogPending = [];

  var baseOverride = null;
  var audio = null, external = null;
  var hpf = null, comp = null, lpf = null, master = null, limiter = null;
  var buses = {}, modeGain = null;
  var buffers = Object.create(null), loading = Object.create(null), fallback = Object.create(null);
  var voices = [], loops = Object.create(null);
  var packedBytes = Object.create(null), usedAt = Object.create(null), cacheBytes = 0, useClock = 0;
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
    packedBytes = Object.create(null); usedAt = Object.create(null); cacheBytes = 0;
    loading = Object.create(null);
    fallback = Object.create(null);
  }
  function url(name) {
    name = v3Name(name);
    var embedded = W.__glxZombiesAudioData;
    if (embedded) {
      var short = name.slice(name.lastIndexOf('/') + 1);
      if (typeof embedded[name] === 'string') return embedded[name];
      if (name.indexOf('/') >= 0 && typeof embedded[short] === 'string') return embedded[short];
    }
    var b = base();
    if (name.indexOf('/') >= 0) {
      // box/, perks/ and crossbow/ sit beside the audio/ folder.
      if (/(^|\/)audio\/$/.test(b)) b = b.slice(0, -6);
    }
    return b + name + '.ogg';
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
    name = v3Name(name);
    base();
    if (buffers[name]) { usedAt[name] = ++useClock; return Promise.resolve({ buffer: buffers[name] }); }
    if (fallback[name]) return Promise.resolve({ fallback: true });
    if (loading[name]) return loading[name];
    var u = url(name), version = pathVersion;
    if (!buildGraph() || typeof W.fetch !== 'function' || !audio.decodeAudioData) {
      fallback[name] = true;
      return Promise.resolve({ fallback: true });
    }
    var context = audio;
    var stored = packedBytes[name];
    var p = (stored ? Promise.resolve(stored) : Promise.resolve().then(function () {
      return W.fetch((typeof u === 'string' && /\.ogg$/.test(u) ? u + '?v=1.2.420' : u));
    }).then(function (r) {
      if (!r || !r.ok) throw new Error('Audio load failed: ' + u);
      return r.arrayBuffer();
    })).then(function (data) {
      if (context !== audio || version !== pathVersion) return null;
      // Keep the small encoded file so an evicted sound can be decoded again without the network.
      packedBytes[name] = data;
      return decode(data && typeof data.slice === 'function' ? data.slice(0) : data);
    }).then(function (buffer) {
      if (version !== pathVersion) return null;
      if (!buffer) return null;
      buffers[name] = buffer;
      usedAt[name] = ++useClock;
      cacheBytes += bufferBytes(buffer);
      evict(name);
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

  function bufferBytes(b) { return (b.length || 0) * (b.numberOfChannels || 1) * 4; }
  function evict(keep) {
    var budget = W.__glxZombiesAudioCacheMB > 0 ? W.__glxZombiesAudioCacheMB * 1048576 : CACHE_BUDGET;
    if (cacheBytes <= budget) return;
    var busy = Object.create(null);
    voices.forEach(function (v) { if (v.source && v.source.buffer) busy[v.file || v.name] = 1; });
    Object.keys(buffers).filter(function (n) {
      return n !== keep && !busy[n] && n !== AMB_BED.drone && n !== AMB_BED.wind && n !== 'music_tension_loop';
    }).sort(function (a, b) { return (usedAt[a] || 0) - (usedAt[b] || 0); }).forEach(function (n) {
      if (cacheBytes <= budget * 0.85) return;
      cacheBytes -= bufferBytes(buffers[n]);
      delete buffers[n]; delete usedAt[n];
    });
  }

  // Low-priority background decoding, one file at a time.
  var warmQueue = [], warmSet = Object.create(null), warming = false;
  function warm(name) {
    if (!name || buffers[name] || loading[name] || fallback[name] || warmSet[name]) return;
    warmSet[name] = 1; warmQueue.push(name);
    if (warmQueue.length > 80) delete warmSet[warmQueue.shift()];
    if (!warming) pumpWarm();
  }
  function pumpWarm() {
    if (!warmQueue.length || disabled()) { warming = false; return; }
    warming = true;
    var n = warmQueue.shift(); delete warmSet[n];
    load(n).then(function () { pumpWarm(); }, function () { warming = false; });
  }
  function clearWarm() { warmQueue = []; warmSet = Object.create(null); }

  // Pick a variant: never the one just used for this event.
  function pick(list, key) {
    base();
    var last = lastVariant[key], all = [], ready = [];
    for (var i = 0; i < list.length; i++) {
      if (list.length > 1 && list[i] === last) continue;
      all.push(list[i]);
      if (buffers[list[i]]) ready.push(list[i]);
    }
    if (!all.length) all = list;
    // Use a decoded clip when one is ready so the sound is never late.
    var from = ready.length ? ready : all;
    var name = from[Math.floor(Math.random() * from.length)];
    if (active && audio && list.length > 1) {
      var missing = list.filter(function (n) { return !buffers[n] && n !== name; });
      if (missing.length && (ready.length < 3 || Math.random() < 0.25)) warm(missing[Math.floor(Math.random() * missing.length)]);
    }
    lastVariant[key] = name;
    return name;
  }
  function variants(key) { return VARIANTS[key] || null; }
  function jitterRate(amount) { var a = amount == null ? 0.05 : amount; return 1 + (Math.random() * 2 - 1) * a; }
  function jitterGain(dbAmount) { var a = dbAmount == null ? 2.5 : dbAmount; return Math.pow(10, (Math.random() * 2 - 1) * a / 20); }
  function sfx(key, o, opts) {
    var list = variants(key);
    if (!list) return no();
    var name = pick(list, key);
    o.file = name;
    o.rate = o.fixedRate ? (o.rate || 1) : (o.rate || 1) * jitterRate(o.pitch);
    o.volume = vol(opts, o.volume == null ? 0.7 : o.volume) * jitterGain(o.level);
    return play(name, opts ? positional(opts, o) : o);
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
    var V3D = W.__glxZombiesAcousticsV3;
    if (v.v3entry && V3D && typeof V3D.releaseSpatial === 'function') {
      V3D.releaseSpatial(v.v3entry);
      v.v3entry = null;
    }
    (v.nodes || []).forEach(function (n) { try { n.disconnect(); } catch (_) {} });
    v.nodes = [];
  }
  function remove(v) {
    var i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    if (v.loop && loops[v.key || v.name] === v) delete loops[v.key || v.name];
    if (v.onFinish) { var f = v.onFinish; v.onFinish = null; f(v); }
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
    if (v.extra) {
      try { v.extra.stop(); } catch (_) {}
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
    if (v.loop && v.bus) return v.bus;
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
    var V3C = W.__glxZombiesAcousticsV3;
    if (V3C && typeof V3C.voiceCount === 'function' && V3C.voiceCount() > 0) {
      voices.slice().forEach(function (v) {
        if (v.source && !v.done && v.endAt != null && audio && audio.currentTime >= v.endAt + 0.05) finish(v);
      });
      while (voices.length + V3C.voiceCount() >= MAX_VOICES) {
        if (V3C.makeRoomForLegacy(priority)) continue;
        var shared = voices.filter(function (v) { return (!v.loop || v.stealable) && !v.done; });
        shared.sort(function (a, b) {
          if (a.stopping !== b.stopping) return a.stopping ? -1 : 1;
          if (a.priority !== b.priority) return a.priority - b.priority;
          return a.id - b.id;
        });
        var sharedVictim = shared[0];
        if (!sharedVictim || (sharedVictim.priority > priority && !sharedVictim.stopping)) return false;
        finish(sharedVictim);
      }
      return true;
    }
    return reserveLegacy(priority);
  }
  function reserveLegacy(priority) {
    var activeVoices = voices.slice();
    activeVoices.forEach(function (v) {
      if (v.source && !v.done && v.endAt != null && audio && audio.currentTime >= v.endAt + 0.05) finish(v);
    });
    if (voices.length < MAX_VOICES) return true;
    // Background loops are retained. Steal the lowest-priority, oldest effect.
    var candidates = voices.filter(function (v) { return (!v.loop || v.stealable) && !v.done; });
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
      rate: o.rate || 1, duck: !!o.duck, musical: !!o.musical, nodes: [],
      kind: o.kind || '', file: o.file || LOOP_FILES[name] || name,
      key: o.key || name, bus: o.bus || null, stealable: !!o.stealable, onFinish: o.onFinish || null
    };
    if (data.buffer && audio && chains.length) {
      var src = audio.createBufferSource();
      src.buffer = data.buffer;
      src.loop = !!isLoop;
      src.playbackRate.value = v.rate;
      v.source = src;
      v.gain = gainNode(isLoop ? 0 : v.volume, null);
      src.connect(v.gain);
      if (data.layer) {
        var ex = audio.createBufferSource(), lg = gainNode(data.layerGain || 0.7, v.gain);
        ex.buffer = data.layer; ex.loop = true; ex.connect(lg);
        v.extra = ex; v.nodes.push(ex, lg);
      }
      var end = v.gain;
      if (o.cutoff && audio.createBiquadFilter) {
        var cf = audio.createBiquadFilter();
        cf.type = 'lowpass'; cf.frequency.value = o.cutoff; cf.Q.value = 0.5;
        end.connect(cf); end = cf; v.nodes.push(cf); v.cutoff = cf;
      }
      if (!isLoop && distanceFilterNeeded(o) && audio.createBiquadFilter) {
        var f = audio.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = Math.max(900, 9000 * (0.25 + 0.75 * distanceGain(o.dist)));
        f.Q.value = 0.5;
        end.connect(f); end = f; v.nodes.push(f);
      }
      var V3R = W.__glxZombiesAcousticsV3, v3route = null;
      if (V3R && typeof V3R.routeVoice === 'function') {
        try { v3route = V3R.routeVoice(audio, o, v); } catch (_) { v3route = null; }
      }
      if (v3route && v3route.input && v3route.output) {
        end.connect(v3route.input); end = v3route.output; v.nodes.push(v3route.input, v3route.output);
        v.v3entry = v3route.entry;
        o = { pan: 0 };
      }
      if (o.pan && audio.createStereoPanner) {
        var pan = audio.createStereoPanner();
        pan.pan.value = clamp(o.pan, -1, 1);
        end.connect(pan); end = pan; v.nodes.push(pan);
      }
      end.connect(buses[busFor(v)]);
      v.nodes.push(src, v.gain);
      voices.push(v);
      if (isLoop) loops[v.key] = v;
      src.onended = function () { finish(v); };
      try {
        var when = o.at != null && o.at > audio.currentTime ? o.at : audio.currentTime;
        v.startAt = when;
        src.start(when);
        if (v.extra) v.extra.start(when);
        if (!isLoop) v.endAt = when + (data.buffer.duration || 0) / v.rate;
      } catch (e) {
        finish(v);
        return null;
      }
    } else {
      if (typeof W.Audio !== 'function') return null;
      var media;
      try { media = new W.Audio(url(name === 'dark_town_ambience_loop' ? AMB_BED.drone : v.file)); } catch (_) { return null; }
      media.preload = 'auto';
      media.loop = !!isLoop;
      try { media.playbackRate = v.rate; } catch (_) {}
      if (external && external.registerMedia) external.registerMedia(media);
      else media.__glxZombieMedia = true;
      v.media = media;
      voices.push(v);
      if (isLoop) loops[v.key] = v;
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
    var V3M = W.__glxZombiesAcousticsV3;
    if (V3M && v.name === 'zombies_tension_bed_loop' && typeof V3M.replacesTensionBed === 'function' && V3M.replacesTensionBed()) value = 0;
    cancel(v.lavaTimer); v.lavaTimer = null;
    if (v.gain) ramp(v.gain.gain, value, seconds);
    if (v.media) {
      v.tween = { from: v.level, to: value, start: now(), ms: Math.max(1, seconds * 1000) };
      ensureHtmlFade();
    } else v.level = value;
    v.target = value;
  }
  var pendingLoops = Object.create(null);
  function loadBed() {
    return Promise.all([load(AMB_BED.drone), load(AMB_BED.wind)]).then(function (r) {
      var d = r[0], w = r[1];
      if (!d) return null;
      if (d.buffer && w && w.buffer) return { buffer: d.buffer, layer: w.buffer, layerGain: 0.75 };
      if (d.buffer) return d;
      if (w && w.buffer) return w;
      return d;
    });
  }
  function startLoop(name, o) {
    o = o || {};
    var key = o.key || name;
    if (!active || disabled()) return Promise.resolve(false);
    if (loops[key] && !loops[key].done) {
      loops[key].stopping = false;
      cancel(loops[key].stopTimer);
      loops[key].stopTimer = null;
      return Promise.resolve(true);
    }
    if (pendingLoops[key]) return pendingLoops[key];
    var gen = generation;
    var src = name === 'dark_town_ambience_loop' ? loadBed() : load(o.file || LOOP_FILES[name] || name);
    var p = src.then(function (data) {
      if (pendingLoops[key] === p) delete pendingLoops[key];
      if (!data || gen !== generation || !active || disabled()) return false;
      if (loops[key] && !loops[key].done) return true;
      if (o.wanted && !o.wanted()) return false;
      var pri = o.priority == null ? 10 : o.priority;
      if (!reserve(pri)) return false;
      var v = createVoice(name, data, {
        priority: pri, volume: 1, key: key, file: o.file || (name === 'dark_town_ambience_loop' ? AMB_BED.drone : LOOP_FILES[name]),
        bus: o.bus, stealable: o.stealable, onFinish: o.onFinish, cutoff: o.cutoff, rate: o.rate, kind: o.kind
      }, true);
      if (!v) return false;
      if (o.level) loopLevel(v, o.level(), o.fade == null ? 0.4 : o.fade);
      else loopLevel(v, name === 'lava_crackle_loop' ? lava : (gameOver && name === 'zombies_tension_bed_loop' ? 0 : 1), name === 'lava_crackle_loop' ? 0.8 : 0);
      return true;
    });
    pendingLoops[key] = p;
    return p;
  }

  function checkDisabled() {
    if (!disabled()) return false;
    if (active || exiting || voices.length || poll !== null) shutdown();
    return true;
  }

  function play(name, o) {
    name = v3Name(name);
    o = o || {};
    if (checkDisabled() || !active) return Promise.resolve(false);
    syncState();
    if (held) return Promise.resolve(false);
    var gen = generation, requested = now();
    function start(data) {
      if (!data || gen !== generation || !active || checkDisabled() || held) return false;
      var late = now() - requested;
      if (o.at != null) {
        if (audio && audio.currentTime > o.at + 0.08) return false;
      } else if (late > (o.maxDelay || (o.duck ? 2000 : 900))) return false;
      if (o.group) {
        voices.slice().forEach(function (v) {
          if (!v.loop && v.group === o.group && (o.at == null || v.startAt == null || v.startAt <= o.at)) stopVoice(v, 0.08);
        });
      }
      if (o.beforeStart && !o.beforeStart()) return false;
      if (!reserve(o.priority == null ? 2 : o.priority)) return false;
      var made = createVoice(name, data, o, false);
      if (made && o.onStart) o.onStart(made);
      return !!made;
    }
    base();
    if (buffers[name] && audio && audio.state !== 'closed') return Promise.resolve(start({ buffer: buffers[name] }));
    if (fallback[name]) return Promise.resolve(start({ fallback: true }));
    return load(name).then(start);
  }

  function hardStop() {
    var V3H = W.__glxZombiesAcousticsV3;
    if (V3H && typeof V3H.stop === 'function') V3H.stop();
    generation++;
    resetExtras();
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
    tickExtras();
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
    if (options && Object.prototype.hasOwnProperty.call(options, 'autoWire')) autoWire = !!options.autoWire;
    if (options && Object.prototype.hasOwnProperty.call(options, 'ambienceOneShots')) ambientShots = !!options.ambienceOneShots;
    buildGraph();
    initialized = true;
    installListeners();
    if (audio && audio.state === 'suspended' && !held) safePromise(audio.resume());
    var order = preloadOrder();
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
          if (!v.loop || (v.name !== 'dark_town_ambience_loop' && v.name !== 'zombies_tension_bed_loop' && v.name !== 'lava_crackle_loop')) finish(v);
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
    resetExtras();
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
    lava = 0; flicker = 0;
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

  function preloadOrder() {
    var first = [AMB_BED.drone, AMB_BED.wind, 'music_tension_loop'];
    var keys = ['gun1_fire', 'gun2_fire', 'round_start', 'gore_bullet_flesh', 'gore_headshot', 'gore_melee_hit',
      'zombie_male_growl', 'zombie_female_growl', 'zombie_runner_growl', 'zombie_male_pain', 'zombie_female_pain',
      'zombie_runner_pain', 'zombie_male_death_gurgle', 'zombie_female_death_gurgle', 'zombie_runner_death_gurgle',
      'zombie_male_attack_scream', 'zombie_female_attack_scream', 'zombie_runner_attack_scream',
      'zombie_male_moan_distant', 'zombie_female_moan_distant', 'zombie_runner_moan_distant',
      'zombie_male_breath', 'zombie_female_breath', 'zombie_runner_breath',
      'zombie_male_snarl_close', 'zombie_female_snarl_close', 'zombie_runner_snarl_close',
      'barricade_rip', 'barricade_repair', 'gun1_reload', 'gun2_reload', 'buy_confirm', 'buy_denied', 'points_gain',
      'round_end', 'powerup_pickup', 'box/lid_creak', 'box/spin', 'box/cycle_tick', 'box/reveal_choir'];
    var out = first.slice();
    keys.forEach(function (k) {
      var l = variants(k);
      if (!l) return;
      var n = /^gun[12]_fire$/.test(k) ? l.length : Math.min(l.length, /^box\//.test(k) || /round|powerup/.test(k) ? 1 : 2);
      var start = Math.floor(Math.random() * l.length);
      for (var i = 0; i < n; i++) out.push(l[(start + i) % l.length]);
    });
    return out;
  }
  var warmedSets = Object.create(null);
  function warmSetOf(prefix) {
    if (warmedSets[prefix] === pathVersion) return;
    warmedSets[prefix] = pathVersion;
    Object.keys(VARIANTS).forEach(function (k) {
      if (k.indexOf(prefix) === 0) {
        var l = VARIANTS[k];
        warm(l[Math.floor(Math.random() * l.length)]);
      }
    });
  }

  function isCrossbow(id) {
    if (id && typeof id === 'object') {
      if (id.cls === 'crossbow' || id.kind === 'crossbow') return true;
      id = id.id != null ? id.id : id.key;
    }
    if (id == null) return false;
    if (CROSSBOW_IDS[String(id).toLowerCase()]) return true;
    var V = W.__glxZombiesV2, s = V && V.session, d = s && s.guns && s.guns.defs && s.guns.defs[id];
    return !!(d && d.cls === 'crossbow');
  }
  // The v2 gameplay layer reports every gun by its 212/213 profile; look at what is actually held.
  function heldCrossbow(id) {
    var V = W.__glxZombiesV2, s = V && V.session;
    if (!s || !s.c || !s.guns || !s.guns.defs) return false;
    var d = s.guns.defs[s.c.gunId];
    return !!(d && d.cls === 'crossbow' && String(d.profile) === String(id));
  }
  function gun(id) {
    if (id && typeof id === 'object') id = id.id != null ? id.id : id.key;
    if (id == null) return null;
    var k = String(id).toLowerCase();
    if (Object.prototype.hasOwnProperty.call(GUNS, k)) return GUNS[k];
    var V = W.__glxZombiesV2, s = V && V.session, d = s && s.guns && s.guns.defs && s.guns.defs[id];
    return d && d.profile ? GUNS[String(d.profile)] || null : null;
  }
  function vol(o, baseVol) { return baseVol * (o && o.volume != null ? unit(o.volume) : 1); }
  function positional(o, out) {
    o = o || {};
    if (o.dist != null) {
      out.dist = o.dist;
      out.volume *= distanceGain(o.dist);
    }
    if (o.pan != null) out.pan = o.pan;
    if (o.x != null) { out.x = o.x; out.y = o.y; out.z = o.z; }
    if (o.mob || o.zombie || o.entity || o.dog) out.mob = o.mob || o.zombie || o.entity || o.dog;
    if (o.at) out.at = o.at;
    return out;
  }
  function no() { return Promise.resolve(false); }
  function ready() { return !checkDisabled() && active; }
  function countKind(kind) {
    var n = 0;
    for (var i = 0; i < voices.length; i++) if (!voices[i].done && voices[i].kind === kind) n++;
    return n;
  }
  function mobOf(o) { return o && (o.mob || o.zombie || o.entity || o.dog); }
  function isDead(m) { return !!(m && typeof m === 'object' && (m.dead || m.alive === false || (m.hp != null && m.hp <= 0))); }
  function audible(o) { return distanceGain(o.dist == null ? 0 : o.dist) > 0.015; }

  function sting(key, volume, rate, priority) {
    return sfx(key, { volume: volume, priority: priority || 9, group: 'round', duck: true, musical: true, rate: rate || 1, pitch: 0.015, level: 1 });
  }
  function playRoundStart(roundNum) {
    var n = Number(roundNum) || 1;
    if (n >= 3) warmSetOf('zombie_crawler_');
    if (n >= 4) warmSetOf('zombie_brute_');
    if (n % 5 === 4) warmSetOf('hellhound_');
    return sting('round_start', 0.85, n >= 10 ? 0.97 : 1);
  }
  function playRoundEnd(roundNum) { return sting('round_end', 0.8); }
  function playDogRoundStart(roundNum) {
    var n = Number(roundNum) || 5;
    warmSetOf('hellhound_');
    return sting('dog_round_start', 0.85, n >= 15 ? 0.97 : 1);
  }
  function playDogRoundEnd(roundNum) { return sting('dog_round_end', 0.8); }
  function playGameOver() {
    if (checkDisabled() || !active) return no();
    gameOver = true;
    var V3O = W.__glxZombiesAcousticsV3;
    if (V3O && typeof V3O.stop === 'function') V3O.stop();
    resetExtras();
    voices.slice().forEach(function (v) {
      if (!v.loop || v.stealable) stopVoice(v, 0.25);
    });
    if (loops.zombies_tension_bed_loop) loopLevel(loops.zombies_tension_bed_loop, 0, 1.2);
    if (loops.dark_town_ambience_loop) loopLevel(loops.dark_town_ambience_loop, 0.45, 1.2);
    if (loops.lava_crackle_loop) loopLevel(loops.lava_crackle_loop, 0, 1.2);
    return sting('game_over', 0.9, 1, 10);
  }

  // Stable voice per mob.
  var mobVoices = typeof WeakMap === 'function' ? new WeakMap() : null, idVoices = Object.create(null), idCount = 0;
  function lookOf(m) {
    var r = m && (m.root || m.g);
    return String((r && r.userData && r.userData.variety) || (m && (m.look || m.variety)) || '').toLowerCase();
  }
  function voiceFor(opts, kind) {
    var model = mobOf(opts);
    var V3G = W.__glxZombiesAcousticsV3;
    if (model && typeof model === 'object' && V3G && typeof V3G.voiceSetFor === 'function') {
      var root = model.root || model.g;
      if (root && ((root.userData && root.userData.variety) || /^glx-zombie-/.test(String(root.name || '')))) {
        return V3G.voiceSetFor(model, kind);
      }
    }
    var want = opts && opts.voice != null ? String(opts.voice).toLowerCase() : '';
    if (VOICES.indexOf(want) >= 0) return want;
    var m = mobOf(opts);
    if (m != null) {
      var obj = typeof m === 'object';
      var known = obj ? (mobVoices ? mobVoices.get(m) : m.__muzicVoice) : idVoices[m];
      if (known) return known;
      var v;
      var k = obj ? String(m.kind || '').toLowerCase() : '';
      var look = obj ? lookOf(m) : '';
      if (k === 'brute' || k === 'crawler') v = k;
      else if (look === 'waitress' || look === 'female_runner' || look.indexOf('female') >= 0) v = 'female';
      else if (k === 'runner') v = 'male';
      else if (look === 'mechanic' || look === 'townsman') v = 'male';
      else if (KIND_VOICE[kind]) v = KIND_VOICE[kind];
      else v = 'male';
      if (obj) { if (mobVoices) mobVoices.set(m, v); else m.__muzicVoice = v; }
      else {
        if (++idCount > 256) { idVoices = Object.create(null); idCount = 1; }
        idVoices[m] = v;
      }
      return v;
    }
    return KIND_VOICE[kind] || ('male');
  }
  var lastEvent = Object.create(null);
  function gate(key, ms) {
    var t = now();
    if (lastEvent[key] != null && t >= lastEvent[key] && t - lastEvent[key] < ms) return false;
    lastEvent[key] = t;
    return true;
  }
  var ZPRI = { growl: 2, breath: 1, moan_distant: 1, snarl_close: 4, attack_scream: 4, pain: 3, death_gurgle: 4 };
  var ZVOL = { growl: 0.7, breath: 0.5, moan_distant: 0.85, snarl_close: 0.72, attack_scream: 0.75, pain: 0.62, death_gurgle: 0.72 };

  function playZombie(kind, opts) {
    opts = opts || {};
    // v3 acoustics: cadence, gender-matched Clydebank voices (falls through when v3 is off).
    var V3Z = W.__glxZombiesAcousticsV3;
    if (V3Z && typeof V3Z.handleZombie === 'function') {
      var v3r = V3Z.handleZombie(kind, opts);
      if (v3r !== undefined) return v3r;
    }
    var k = String(kind || '').toLowerCase();
    var ev = ZOMBIES[k];
    if (!ev || !active || checkDisabled()) return no();
    var mob = mobOf(opts);
    if (ev !== 'death_gurgle' && (isDead(mob) || opts.dead)) return no();
    var dist = opts.dist == null ? 0 : Number(opts.dist);
    if (!audible(opts)) return no();
    if (ev === '@ambient') {
      var r = Math.random();
      if (dist > 14) ev = r < 0.75 ? 'moan_distant' : 'growl';
      else if (dist < 5) ev = r < 0.45 ? 'breath' : r < 0.8 ? 'snarl_close' : 'growl';
      else ev = r < 0.6 ? 'growl' : r < 0.85 ? 'breath' : 'moan_distant';
    }
    var voice = voiceFor(opts, k);
    var t = now();
    var reactive = ev === 'pain' || ev === 'death_gurgle' || ev === 'attack_scream';
    if (reactive) { if (!gate('z_' + ev, ev === 'pain' ? 160 : 120)) return no(); }
    else if (t - lastZombie < 110) return no();
    var pri = ZPRI[ev];
    var zs = voices.filter(function (v) { return !v.done && v.kind === 'zombie'; });
    if (zs.length >= 4) {
      zs.sort(function (a, b) { return a.priority - b.priority || a.volume - b.volume; });
      if (pri < 3 || zs[0].priority > pri) return no();
      finish(zs[0]);
    }
    if (!reactive) lastZombie = t;
    return sfx('zombie_' + voice + '_' + ev, { volume: ZVOL[ev], priority: pri, kind: 'zombie' }, opts);
  }

  function dogVoices() {
    return voices.filter(function (v) { return !v.done && !v.loop && v.kind === 'dog'; });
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
  var DPRI = { bark: 3, snarl: 3, pant: 1, bite_snap: 4, yelp: 3, death: 4, spawn: 5 };
  var DVOL = { bark: 0.76, snarl: 0.68, pant: 0.5, bite_snap: 0.78, yelp: 0.62, death: 0.76, spawn: 0.8 };
  function playHellhound(kind, opts) {
    opts = opts || {};
    if (typeof kind !== 'string') return no();
    var k = kind.toLowerCase(), ev = DOGS[k];
    if (!ev || checkDisabled() || !active) return no();
    syncState();
    if (held) return no();
    if (ev !== 'death' && (isDead(mobOf(opts)) || opts.dead)) return no();
    if (!audible(opts)) return no();
    var t = now();
    if (ev === 'spawn') { if (!gate('dog_spawn', 700)) return no(); }
    else if (t >= lastDog && t - lastDog < DOG_COOLDOWN) return no();
    var priority = DPRI[ev];
    var o = positional(opts, {
      volume: vol(opts, DVOL[ev]) * jitterGain(), rate: jitterRate(), priority: priority, kind: 'dog'
    });
    var current = dogVoices().length;
    if (current >= MAX_DOG_VOICES && !dogVictim(priority, o.volume)) return no();
    if (current + dogPending.length >= MAX_DOG_VOICES && current < MAX_DOG_VOICES) return no();
    var key = 'hellhound_' + ev, name = pick(variants(key), key);
    o.file = name;
    if (ev !== 'spawn') lastDog = t;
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
    var p = play(name, o).then(done, function (err) { done(false); throw err; });
    if (k === 'lunge') {
      // v1 lunge: a snarl under the bite.
      sfx('hellhound_snarl', { volume: 0.45, priority: 2, kind: 'dog_layer' }, opts);
    }
    return p;
  }
  var playZombieDog = playHellhound;

  function playGore(kind, opts) {
    opts = opts || {};
    var ev = GORE[String(kind || '').toLowerCase()];
    if (!ev || !ready() || !audible(opts)) return no();
    if (!gate('g_' + ev, ev === 'bullet_flesh' ? 45 : 90)) return no();
    if (countKind('gore') >= 3) {
      var old = voices.filter(function (v) { return v.kind === 'gore' && !v.done; })[0];
      if (old) finish(old);
    }
    return sfx('gore_' + ev, { volume: ev === 'bullet_flesh' ? 0.5 : 0.65, priority: ev === 'bullet_flesh' ? 2 : 3, kind: 'gore' }, opts);
  }
  function playBarricade(kind, opts) {
    opts = opts || {};
    var key = BARRICADE[String(kind || '').toLowerCase()];
    if (!key || !ready() || !audible(opts)) return no();
    if (!gate(key, key === 'barricade_rip' ? 220 : 150)) return no();
    if (countKind('barricade') >= 2) return no();
    return sfx(key, { volume: 0.65, priority: 2, kind: 'barricade' }, opts);
  }
  function playAmbienceOneShot(kind, opts) {
    opts = opts || {};
    var key = kind == null ? ['amb_distant_scream', 'amb_glass_crunch', 'amb_far_bang'][Math.floor(Math.random() * 3)] : AMBIENT[String(kind).toLowerCase()];
    if (!key || !ready() || gameOver) return no();
    if (countKind('ambient') >= 1) return no();
    var o = { volume: key === 'amb_glass_crunch' ? 0.35 : 0.45, priority: 0, kind: 'ambient' };
    if (opts.pan == null && key === 'amb_glass_crunch') o.pan = (Math.random() * 2 - 1) * 0.7;
    return sfx(key, o, opts);
  }

  function playGunFire(gunId, opts) {
    opts = opts || {};
    var V3F = W.__glxZombiesAcousticsV3;
    if (V3F && typeof V3F.handleGun === 'function') {
      var fireOpts = Object.assign({}, opts);
      fireOpts.fallback = function () { return playGunFireLegacy(gunId, opts); };
      if (V3F.handleGun(gunId, 'fire', fireOpts)) return Promise.resolve(true);
    }
    return playGunFireLegacy(gunId, opts);
  }
  function playGunFireLegacy(gunId, opts) {
    opts = opts || {};
    if (isCrossbow(gunId) || heldCrossbow(gunId)) {
      var shot = playCrossbow('draw', opts);
      playCrossbow('flight', { volume: opts.volume, dist: opts.dist, pan: opts.pan });
      return shot;
    }
    var g = gun(gunId);
    if (!g) return no();
    var pap = !!(opts.pap || opts.packed);
    var key = (g === 'pistol' ? 'gun1' : 'gun2') + (pap ? '_pap_fire' : '_fire');
    if (pap && opts.genericPap) key = 'gun2_pap_fire';
    if (!ready()) return no();
    return sfx(key, { volume: g === 'pistol' ? 0.68 : 0.78, priority: 6, kind: 'gun', level: 2 }, opts);
  }
  function playGunReload(gunId, opts) {
    opts = opts || {};
    var V3L = W.__glxZombiesAcousticsV3;
    if (V3L && typeof V3L.handleGun === 'function') {
      var reloadOpts = Object.assign({}, opts);
      reloadOpts.fallback = function () { return playGunReloadLegacy(gunId, opts); };
      if (V3L.handleGun(gunId, 'reload', reloadOpts)) return Promise.resolve(true);
    }
    return playGunReloadLegacy(gunId, opts);
  }
  function playGunReloadLegacy(gunId, opts) {
    opts = opts || {};
    var g = gun(gunId);
    if (!g && isCrossbow(gunId)) g = 'rifle';
    if (!g || !ready()) return no();
    var nominal = g === 'pistol' ? 1.6 : 2.4;
    var rate = 1;
    if (opts.duration > 0) rate = clamp(nominal / Number(opts.duration), 0.5, 2);
    return sfx(g === 'pistol' ? 'gun1_reload' : 'gun2_reload', {
      volume: 0.65, priority: 4, group: 'reload', rate: rate, fixedRate: opts.duration > 0
    }, opts);
  }

  // ---------- Mystery Box ----------
  var nextSpin = null;
  function spinFile() {
    if (!nextSpin) nextSpin = pick(variants('box/spin'), 'box/spin');
    return nextSpin;
  }
  function mysteryBoxMusicMs() {
    var f = spinFile(), b = buffers[f];
    return b && b.duration > 0 ? Math.round(b.duration * 1000) : BOX_SPIN;
  }
  var BOX_CFG = {
    lid_creak: { volume: 0.7, priority: 6, group: 'box-lid' },
    spin: { volume: 0.75, priority: 7, group: 'box', duck: true, musical: true, fixedRate: true, level: 1 },
    cycle_tick: { volume: 0.55, priority: 3, kind: 'tick' },
    reveal: { volume: 0.72, priority: 7, group: 'box-reveal', duck: true, musical: true, pitch: 0.015, level: 1 },
    teddy_laugh: { volume: 0.75, priority: 7, group: 'box-teddy', duck: true },
    teddy_shake: { volume: 0.7, priority: 6, group: 'box-shake' },
    fly_off: { volume: 0.75, priority: 7, group: 'box-fly' },
    land_thud: { volume: 0.8, priority: 7, group: 'box-land' },
    lid_close: { volume: 0.6, priority: 5, group: 'box-lid' }
  };
  function boxOpts(phase, at) {
    var c = BOX_CFG[phase], o = {};
    for (var k in c) o[k] = c[k];
    o.kind = c.kind || 'box';
    if (at != null) o.at = at;
    return o;
  }
  function stopGroup(g, s) { voices.slice().forEach(function (v) { if (v.group === g) stopVoice(v, s == null ? 0.08 : s); }); }
  function playMysteryBox(phase, opts) {
    var p = BOX[String(phase == null ? '' : phase).toLowerCase()];
    if (!p || !ready()) return no();
    opts = opts || {};
    var o = boxOpts(p);
    if (p === 'spin') {
      var f = spinFile(); nextSpin = null;
      o.file = f; o.rate = 1; o.volume = vol(opts, o.volume) * jitterGain(1);
      warmSetOf('box/');
      return play(f, positional(opts, o));
    }
    if (p === 'lid_creak') { warm(spinFile()); warmSetOf('box/'); }
    if (p === 'cycle_tick') {
      var ticks = voices.filter(function (v) { return v.kind === 'tick' && !v.done; });
      if (ticks.length >= 2) finish(ticks[0]);
    }
    if (p === 'teddy_laugh') { stopGroup('box', 0.1); stopGroup('box-reveal', 0.05); }
    if (p === 'reveal') stopGroup('box', 0.12);
    if (p === 'fly_off') stopGroup('box-shake', 0.15);
    return sfx(BOX_FILES[p], o, opts);
  }

  var seq = null;
  var lastSeq = null;
  function stopMysteryBoxSequence() {
    var s = seq || lastSeq;
    if (!s) return false;
    seq = null; lastSeq = null;
    cancel(s.timer);
    s.voices.forEach(function (v) { stopVoice(v, 0.08); });
    return true;
  }
  function boxPlan(isTeddy, spinMs) {
    var scale = spinMs / BOX_SPIN, reveal = BOX_OPEN + spinMs;
    var plan = [['lid_creak', 0], ['spin', BOX_OPEN]];
    BOX_TICKS.forEach(function (t, i) { plan.push(['cycle_tick', BOX_OPEN + Math.round((t - BOX_OPEN) * scale), i]); });
    if (isTeddy) {
      plan.push(['teddy_laugh', reveal], ['teddy_shake', reveal + 1200], ['fly_off', reveal + 2400], ['land_thud', reveal + 4820]);
    } else plan.push(['reveal', reveal]);
    plan.sort(function (a, b) { return a[1] - b[1]; });
    return plan;
  }
  function playMysteryBoxSequence(isTeddy, opts) {
    opts = opts || {};
    if (!ready()) return no();
    syncState();
    if (held || !buildGraph()) return no();
    stopMysteryBoxSequence();
    var s = { timer: null, voices: [], gen: generation, items: [], i: 0 };
    seq = s; lastSeq = s;
    var spin = spinFile(); nextSpin = null;
    var pre = [['lid_creak', 0], ['spin', 0], ['cycle_tick', 0], ['cycle_tick', 0]].concat(isTeddy ?
      [['teddy_laugh'], ['teddy_shake'], ['fly_off'], ['land_thud']] : [['reveal']]);
    var chosen = Object.create(null), tickFiles = [];
    pre.forEach(function (c) {
      var ph = c[0], key = BOX_FILES[ph];
      if (ph === 'spin') chosen.spin = spin;
      else if (ph === 'cycle_tick') tickFiles.push(pick(variants(key), key));
      else chosen[ph] = pick(variants(key), key);
    });
    var files = Object.keys(chosen).map(function (k) { return chosen[k]; }).concat(tickFiles);
    return Promise.all(files.map(load)).then(function (res) {
      if (seq !== s || s.gen !== generation || !active || checkDisabled()) return false;
      var data = Object.create(null);
      files.forEach(function (f, i) { data[f] = res[i]; });
      if (!audio || !data[spin] || !data[spin].buffer) { seq = null; return false; }
      var spinMs = data[spin].buffer.duration > 0 ? Math.round(data[spin].buffer.duration * 1000) : BOX_SPIN;
      var plan = boxPlan(!!isTeddy, spinMs);
      var t0 = audio.currentTime + 0.03;
      s.t0 = t0;
      s.items = plan.map(function (c) {
        var f = c[0] === 'cycle_tick' ? tickFiles[c[2] % tickFiles.length] : chosen[c[0]];
        return { phase: c[0], file: f, data: data[f], at: t0 + c[1] / 1000, ms: c[1] };
      });
      s.plan = s.items.map(function (it) { return { phase: it.phase, ms: it.ms, file: it.file, at: it.at }; });
      lastSeqPlan = s.plan;
      function pump() {
        s.timer = null;
        if (seq !== s || s.gen !== generation || !active || !audio) return;
        var horizon = audio.currentTime + 0.25;
        while (s.i < s.items.length && s.items[s.i].at <= horizon) {
          var it = s.items[s.i++];
          if (!it.data || !it.data.buffer) continue;
          var o = boxOpts(it.phase, it.at);
          o.file = it.file;
          o.rate = o.fixedRate ? 1 : jitterRate(o.pitch);
          o.volume = vol(opts, o.volume) * jitterGain(o.level);
          positional(opts, o);
          if (it.phase === 'cycle_tick') {
            var tk = voices.filter(function (v) { return v.kind === 'tick' && !v.done; });
            if (tk.length >= 2) finish(tk[0]);
          }
          if (!reserve(o.priority)) continue;
          var v = createVoice(it.file, it.data, o, false);
          if (v) s.voices.push(v);
        }
        s.voices = s.voices.filter(function (v) { return !v.done; });
        if (s.i < s.items.length) s.timer = later(pump, 60);
        else seq = null;
      }
      pump();
      return true;
    });
  }
  var lastSeqPlan = null;
  function mysteryBoxCues(isTeddy) {
    return boxPlan(!!isTeddy, mysteryBoxMusicMs()).map(function (c) { return { phase: c[0], ms: c[1], index: c[2] == null ? -1 : c[2] }; });
  }

  // Optional studio stings for perk tiers and Pack-a-Punch tiers. A sting is requested only when it is
  // listed here as installed, so a sting that has not shipped yet never causes a missing-file request.
  var OPTIONAL_STINGS = Object.assign(Object.create(null), {
    perk_tier2_upgrade: 'perks/perk_tier2_upgrade',
    perk_tier3_max_upgrade: 'perks/perk_tier3_max_upgrade',
    pap_tier1_upgrade: 'perks/pap_tier1_upgrade',
    pap_tier2_upgrade: 'perks/pap_tier2_upgrade',
    pap_tier3_upgrade: 'perks/pap_tier3_upgrade',
    pap_tier4_upgrade: 'perks/pap_tier4_upgrade',
    pap_tier5_upgrade: 'perks/pap_tier5_upgrade'
  });
  function playOptionalSting(name) {
    var file = OPTIONAL_STINGS[name];
    if (!file || !ready()) return false;
    play(file, { volume: 0.78, priority: 7, group: 'perk', duck: true, musical: true, bus: 'jingle' });
    return true;
  }

  function playPackAPunch(phase, tier) {
    if (!ready()) return no();
    if (phase === 'jingle' && tier > 0 && playOptionalSting('pap_tier' + tier + '_upgrade')) return true;
    if (phase === 'jingle') return sfx('pack_a_punch_jingle', { volume: 0.78, priority: 7, group: 'pap', duck: true, musical: true, pitch: 0.015, level: 1 });
    if (phase === 'upgrade') { warmSetOf('gun1_pap'); warmSetOf('gun2_pap'); return sfx('pack_a_punch_upgrade', { volume: 0.78, priority: 7, group: 'pap-upgrade', duck: true, pitch: 0.02, level: 1 }); }
    return no();
  }
  function perkKey(perkId) {
    if (perkId && typeof perkId === 'object') perkId = perkId.id != null ? perkId.id : perkId.name;
    var key = String(perkId || '').toLowerCase().replace(/[^a-z]/g, '');
    if (key.indexOf('perk') === 0) key = key.slice(4);
    return PERKS[key] || null;
  }
  function playPerk(perkId) {
    var p = perkKey(perkId);
    if (!p || !ready()) return no();
    if (p === 'drink') return sfx('perk_drink', { volume: 0.7, priority: 5, group: 'drink' });
    return sfx('perks/perk_' + p + '_buy', { volume: 0.76, priority: 7, group: 'perk', duck: true, musical: true, pitch: 0, level: 1 });
  }

  // ---------- positional loops ----------
  var flicker = 0, machine = Object.create(null), machineManual = Object.create(null);
  function setFlickerBuzz(v) {
    flicker = unit(v);
    if (checkDisabled() || !active || gameOver) return flicker;
    var l = loops.flicker_buzz_loop;
    if (l && !l.done) {
      loopLevel(l, flicker * 0.5, 0.5);
      if (flicker === 0) l.lavaTimer = later(function () { l.lavaTimer = null; if (flicker === 0) finish(l); }, 550);
    } else if (flicker > 0) {
      startLoop('flicker_buzz_loop', { priority: 1, stealable: true, level: function () { return flicker * 0.5; }, wanted: function () { return flicker > 0 && !gameOver; }, fade: 0.5 });
    }
    return flicker;
  }
  function machineLevel(p) { return (machine[p] || 0) * 0.55; }
  function machineCutoff(p) { return 1200 + 5800 * (machine[p] || 0); }
  function applyMachine(p, value) {
    machine[p] = value;
    var key = 'perk_machine_' + p, l = loops[key];
    if (checkDisabled() || !active || gameOver) return;
    if (l && !l.done) {
      loopLevel(l, machineLevel(p), 0.3);
      if (l.cutoff) ramp(l.cutoff.frequency, machineCutoff(p), 0.3);
      if (value === 0) l.lavaTimer = later(function () { l.lavaTimer = null; if (!machine[p]) finish(l); }, 350);
    } else if (value > 0) {
      var running = Object.keys(loops).filter(function (k) { return k.indexOf('perk_machine_') === 0; });
      if (running.length >= 2) {
        running.sort(function (a, b) { return (machine[a.slice(13)] || 0) - (machine[b.slice(13)] || 0); });
        var weak = running[0];
        if ((machine[weak.slice(13)] || 0) >= value) return;
        finish(loops[weak]);
      }
      var file = 'perks/perk_' + p + '_idle_loop';
      startLoop(key, { key: key, file: file, priority: 1, stealable: true, bus: 'jingle', cutoff: machineCutoff(p),
        level: function () { return machineLevel(p); }, wanted: function () { return machine[p] > 0 && !gameOver; }, fade: 0.4 });
      warm(variants('perks/perk_' + p + '_buy')[0]);
    }
  }
  function setPerkMachineProximity(perkId, value) {
    var p = perkKey(perkId);
    if (!p || p === 'drink') return 0;
    machineManual[p] = true;
    var v = unit(value);
    applyMachine(p, v);
    return v;
  }

  // ---------- crossbow ----------
  function burnScreamFile(m, opts) {
    var voice = opts && opts.voice ? String(opts.voice).toLowerCase() : (m != null ? voiceFor({ mob: m }) : (Math.random() < 0.5 ? 'male' : 'female'));
    return 'crossbow/burn_scream_' + (voice === 'female' ? 'female' : 'male');
  }
  function playCrossbow(kind, opts) {
    opts = opts || {};
    var ev = CROSSBOW[String(kind || '').toLowerCase()];
    if (!ev || !ready() || !audible(opts)) return no();
    if (ev === 'burn_scream') return sfx(burnScreamFile(mobOf(opts), opts), { volume: 0.7, priority: 3, kind: 'zombie' }, opts);
    if (ev === 'draw_release') warmSetOf('crossbow/');
    if (ev === 'impact') stopGroup('xbow-flight', 0.06);
    var cfg = ev === 'draw_release' ? { volume: 0.75, priority: 6, kind: 'gun' } :
      ev === 'flight' ? { volume: 0.5, priority: 2, group: 'xbow-flight', kind: 'xbow' } :
      { volume: 0.7, priority: 4, kind: 'xbow' };
    return sfx('crossbow/' + ev, cfg, opts);
  }

  var burns = [], burnSerial = 0;
  function findMob(id) {
    if (id && typeof id === 'object') return id;
    var c = shellCtx, list = c && c.game && c.game.zombies;
    if (list) for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
    return null;
  }
  function burnDist(b) {
    var c = shellCtx, r = b.mob && (b.mob.root || b.mob.g), pl = c && c.player && c.player.position;
    if (r && r.position && pl) return Math.hypot(r.position.x - pl.x, r.position.z - pl.z);
    return b.dist == null ? 0 : b.dist;
  }
  function burnLevel(b) { return 0.5 * distanceGain(burnDist(b)); }
  function burnIndex(id) {
    for (var i = 0; i < burns.length; i++) if (burns[i].id === id || (burns[i].mob && burns[i].mob === id)) return i;
    return -1;
  }
  function startBurn(b) {
    b.file = pick(variants('crossbow/burn_loop'), 'crossbow/burn_loop');
    startLoop(b.key, { key: b.key, file: b.file, priority: 1, stealable: true, bus: 'sfx', kind: 'burn', rate: jitterRate(),
      level: function () { return burnLevel(b); }, wanted: function () { return b.on && b.slot && !gameOver; }, fade: 0.25 });
  }
  function arrangeBurns() {
    burns.sort(function (a, b) { return burnDist(a) - burnDist(b); });
    burns.forEach(function (b, i) {
      var slot = i < MAX_BURNS;
      if (slot && !b.slot) { b.slot = true; startBurn(b); }
      else if (!slot && b.slot) { b.slot = false; if (loops[b.key]) stopVoice(loops[b.key], 0.2); }
    });
  }
  function setBurning(mobId, on, opts) {
    if (mobId == null) return false;
    var i = burnIndex(mobId);
    if (!on) {
      if (i < 0) return false;
      var b = burns.splice(i, 1)[0];
      b.on = false;
      if (loops[b.key]) stopVoice(loops[b.key], 0.3);
      arrangeBurns();
      return true;
    }
    if (!ready() || gameOver) return false;
    if (i >= 0) return true;
    var mob = findMob(mobId);
    var nb = { id: mobId, mob: mob, on: true, slot: false, key: 'burn_' + (++burnSerial), dist: opts && opts.dist,
      voice: opts && opts.voice, screamAt: now() + 300 + Math.random() * 900 };
    burns.push(nb);
    arrangeBurns();
    return true;
  }
  function tickBurns() {
    if (!burns.length) return;
    var t = now();
    for (var i = burns.length - 1; i >= 0; i--) {
      var b = burns[i];
      if (b.mob && (isDead(b.mob) || (b.mob.root && b.mob.root.parent === null))) { setBurning(b.id, false); continue; }
      var l = loops[b.key];
      if (l && !l.done) {
        var lv = burnLevel(b);
        if (Math.abs(lv - (l.target || 0)) > 0.03) loopLevel(l, lv, 0.25);
      } else if (b.slot && !pendingLoops[b.key] && voices.length < MAX_VOICES - 1) startBurn(b);
      if (t >= b.screamAt) {
        b.screamAt = t + 2200 + Math.random() * 3000;
        var d = burnDist(b);
        if (b.slot && distanceGain(d) > 0.05 && !(b.mob && b.mob.kind === 'dog') && gate('burn_scream', 1200)) {
          playCrossbow('burn_scream', { mob: b.mob || b.id, dist: d, voice: b.voice });
        }
      }
    }
  }

  function throttled(key, ms) {
    var t = now();
    if (lastUi[key] != null && t - lastUi[key] < ms) return true;
    lastUi[key] = t;
    return false;
  }
  function playPoints() {
    if (!active || checkDisabled() || throttled('points', 65)) return no();
    return sfx('points_gain', { volume: 0.38, priority: 1 });
  }
  function playBuy() { return ready() ? sfx('buy_confirm', { volume: 0.7, priority: 5 }) : no(); }
  function playDenied() {
    if (!active || checkDisabled() || throttled('denied', 180)) return no();
    return sfx('buy_denied', { volume: 0.65, priority: 3 });
  }
  function playPowerup() { return ready() ? sfx('powerup_pickup', { volume: 0.75, priority: 6, duck: true, pitch: 0.02, level: 1 }) : no(); }

  // ---------- background behaviour ----------
  var ambientShots = true, nextAmbient = 0, autoWire = true, shellCtx = null;
  function resetExtras() {
    if (seq) { cancel(seq.timer); seq = null; }
    lastSeq = null; flicker = 0;
    burns.forEach(function (b) { b.on = false; });
    burns = [];
    machine = Object.create(null);
    machineManual = Object.create(null);
    nextAmbient = 0;
    clearWarm();
  }
  function tickExtras() {
    if (!active || held || gameOver || disabled()) return;
    var t = now();
    if (ambientShots && !W.__noZombiesAmbientShots) {
      if (!nextAmbient) nextAmbient = t + 9000 + Math.random() * 12000;
      else if (t >= nextAmbient) {
        nextAmbient = t + 14000 + Math.random() * 22000;
        if (voices.length < MAX_VOICES - 3 && !lastDuck) playAmbienceOneShot(null);
      }
    }
    tickBurns();
  }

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
      lava: lava, paused: held, flicker: flicker, burning: burns.length,
      burnVoices: voices.filter(function (v) { return v.kind === 'burn'; }).length,
      cacheMB: Math.round(cacheBytes / 104857.6) / 10, version: 2,
      masterVolume: levels.master, ambienceLevel: levels.ambience, musicLevel: levels.music,
      polling: poll !== null, contextState: audio ? audio.state : 'none',
      errors: errors.slice()
    };
  }

  var api = {
    init: init, setModeActive: setModeActive, playOptionalSting: playOptionalSting,
    optionalStings: function () { return Object.keys(OPTIONAL_STINGS); },
    playRoundStart: playRoundStart, playRoundEnd: playRoundEnd, playGameOver: playGameOver,
    playDogRoundStart: playDogRoundStart, playDogRoundEnd: playDogRoundEnd,
    playZombieDog: playZombieDog,
    playZombie: playZombie, playGunFire: playGunFire, playGunReload: playGunReload,
    playMysteryBox: playMysteryBox, playPackAPunch: playPackAPunch, playPerk: playPerk,
    version: 2,
    playHellhound: playHellhound, playGore: playGore, playBarricade: playBarricade,
    playAmbienceOneShot: playAmbienceOneShot, setFlickerBuzz: function (v) { flickerManual = true; return setFlickerBuzz(v); },
    setPerkMachineProximity: setPerkMachineProximity,
    mysteryBoxMusicMs: mysteryBoxMusicMs, playMysteryBoxSequence: playMysteryBoxSequence,
    stopMysteryBoxSequence: stopMysteryBoxSequence, mysteryBoxCues: mysteryBoxCues,
    lastMysteryBoxSequence: function () { return lastSeqPlan ? lastSeqPlan.slice() : null; },
    playCrossbow: playCrossbow, setBurning: setBurning,
    setAmbienceOneShots: function (on) { ambientShots = !!on; return ambientShots; },
    setAutoWire: function (on) { autoWire = !!on; return autoWire; },
    playPoints: playPoints, playBuy: playBuy, playDenied: playDenied, playPowerup: playPowerup,
    setLavaProximity: setLavaProximity,
    setAmbienceLevel: setAmbienceLevel, setMusicLevel: setMusicLevel, setMasterVolume: setMasterVolume,
    stopAll: stopAll, status: status, setBasePath: setBasePath,
    setPaused: setPaused, setMuted: setMuted, attach: attach,
    dispose: function () {
      unsubs.forEach(function (u) { try { u(); } catch (_) {} });
      unsubs = [];
      disposeGraph();
      shellCtx = null; watch = null;
      explicitPaused = false;
      lava = 0;
      lastUi = Object.create(null);
    }
  };

  api.v3Bridge = {
    base: base,
    buses: function () { return { context: audio, sfx: buses.sfx, music: buses.music }; },
    status: function () { return { active: active, disabled: disabled(), paused: held, gameOver: gameOver }; },
    count: function () { return voices.filter(function (v) { return !v.done; }).length; },
    lowest: function () {
      var list = voices.filter(function (v) { return (!v.loop || v.stealable) && !v.done; });
      list.sort(function (a, b) {
        if (a.stopping !== b.stopping) return a.stopping ? -1 : 1;
        if (a.priority !== b.priority) return a.priority - b.priority;
        return a.id - b.id;
      });
      return list.length ? { id: list[0].id, priority: list[0].stopping ? 0 : list[0].priority } : null;
    },
    remove: function (id) { voices.slice().forEach(function (v) { if (v.id === id) finish(v); }); },
    tension: function (replaced) {
      var v = loops.zombies_tension_bed_loop;
      if (v && !v.done) loopLevel(v, replaced || gameOver ? 0 : 1, replaced ? 1.5 : 0.5);
    },
    fire: playGunFireLegacy,
    reload: playGunReloadLegacy
  };
  // ---------- automatic gameplay sounds ----------
  var watch = null;
  function distTo(c, p) {
    var pl = c && c.player && c.player.position;
    if (!pl || !p) return 0;
    return Math.hypot(p.x - pl.x, p.z - pl.z);
  }
  function panTo(c, p) {
    var pl = c && c.player;
    if (!pl || !pl.position || !p || typeof pl.yaw !== 'number') return 0;
    var dx = p.x - pl.position.x, dz = p.z - pl.position.z, d = Math.hypot(dx, dz);
    if (d < 0.5) return 0;
    return clamp((Math.cos(pl.yaw) * dx - Math.sin(pl.yaw) * dz) / d * 0.7, -0.7, 0.7);
  }
  function at(c, p, extra) {
    var o = extra || {};
    o.dist = distTo(c, p); o.pan = panTo(c, p);
    if (p && typeof p.x === 'number') { o.x = p.x; o.y = p.y; o.z = p.z; }
    return o;
  }
  function mobPos(e) { var r = e && (e.root || e.g); return r && r.position; }
  function v2Session(c) {
    var V = W.__glxZombiesV2, s = V && V.session;
    return s && (!c || s.c === c) ? s : null;
  }
  function onHit(ev) {
    if (!autoWire || !active || !ev || !ev.entity || !shellCtx) return;
    var e = ev.entity, p = mobPos(e);
    if (!p) return;
    var d = distTo(shellCtx, p);
    if (watch) watch.hit[e.id] = now();
    if (isCrossbow(ev.id) || isCrossbow(ev.key)) return;
    var o = { dist: d * 0.6, pan: panTo(shellCtx, p) };
    if (ev.headshot) playGore('headshot', o);
    else if (ev.packed && e.kind !== 'dog' && Math.random() < 0.18) playGore('limb_tear', o);
    else playGore('bullet_flesh', o);
  }
  function observe(c) {
    if (!autoWire || !c || !c.game || !c.player || !c.player.position) return;
    var t = now();
    if (!watch || watch.c !== c) watch = { c: c, mobs: typeof WeakMap === 'function' ? new WeakMap() : null, boards: null, hit: Object.create(null), melee: 0, slow: 0, round: c.game.round, first: true };
    if (!watch.mobs) return;
    var s2 = v2Session(c);
    var melee = c.meleeAnim > watch.melee + 0.01;
    watch.melee = c.meleeAnim || 0;
    var list = c.game.zombies || [];
    var ZA = W.__glxZombiesAni, info = ZA && typeof ZA.zombieInfo === 'function' && (!ZA.enabled || ZA.enabled());
    for (var i = 0; i < list.length; i++) {
      var e = list[i], p = mobPos(e);
      if (!p) continue;
      var st = watch.mobs.get(e), dog = e.kind === 'dog';
      if (!st) {
        st = { hp: e.hp, dead: !!e.dead, atk: false, swing: e.attackAnim || 0, close: false, painAt: 0 };
        watch.mobs.set(e, st);
        if (dog && !watch.first && !e.dead && !s2) playHellhound('spawn', at(c, p, { mob: e }));
        continue;
      }
      if (st.dead) continue;
      var d = distTo(c, p);
      if (e.dead) {
        st.dead = true;
        if (melee && d < 3.2) playGore('melee_hit', at(c, p));
        if (!dog) playZombie('death_gurgle', at(c, p, { mob: e }));
        continue;
      }
      if (e.hp < st.hp) {
        if (melee && d < 3.2 && !(watch.hit[e.id] && t - watch.hit[e.id] < 150)) playGore('melee_hit', at(c, p));
        if (t > st.painAt && !e.v2burn) {
          st.painAt = t + 900 + Math.random() * 900;
          if (dog) playHellhound('yelp', at(c, p, { mob: e }));
          else playZombie('pain', at(c, p, { mob: e }));
        }
      }
      st.hp = e.hp;
      var attacking = false;
      if (d < 8) {
        if (info) { var zi = ZA.zombieInfo(e); attacking = !!(zi && zi.attacking); }
        if ((e.attackAnim || 0) > st.swing + 0.01) attacking = true;
        st.swing = e.attackAnim || 0;
      }
      if (attacking && !st.atk && !dog) playZombie('attack_scream', at(c, p, { mob: e }));
      st.atk = attacking;
      if (!st.close && d < 4 && !dog) { st.close = true; if (Math.random() < 0.5) playZombie('snarl_close', at(c, p, { mob: e })); }
      else if (st.close && d > 8) st.close = false;
      if (dog && d < 10 && !st.pantAt) st.pantAt = t + 1500 + Math.random() * 2000;
      if (dog && st.pantAt && t > st.pantAt) { st.pantAt = t + 4000 + Math.random() * 4000; if (d < 10) playHellhound('pant', at(c, p, { mob: e })); }
    }
    var wins = s2 && s2.world && s2.world.barriers ? s2.world.barriers : (c.models && typeof c.models.windows === 'function' ? c.models.windows() : null);
    if (wins) {
      var newRound = c.game.round !== watch.round;
      if (!watch.boards || watch.wins !== wins) {
        watch.boards = Object.create(null); watch.wins = wins;
        for (var id0 in wins) watch.boards[id0] = wins[id0].boards;
      } else {
        for (var id in wins) {
          var w = wins[id], was = watch.boards[id];
          if (was === w.boards) continue;
          watch.boards[id] = w.boards;
          if (was == null || !w.data) continue;
          if (w.boards < was) playBarricade('rip', at(c, w.data));
          else if (!newRound) playBarricade('repair', at(c, w.data));
        }
      }
    }
    watch.round = c.game.round;
    if (s2) {
      var live = s2.burns || [];
      for (var j = 0; j < live.length; j++) if (live[j].e && burnIndex(live[j].e) < 0) setBurning(live[j].e, true);
      for (var q = burns.length - 1; q >= 0; q--) {
        var bb = burns[q];
        if (bb.mob && bb.auto && !bb.mob.v2burn) setBurning(bb.id, false);
      }
      for (j = 0; j < live.length; j++) { var ix = live[j].e ? burnIndex(live[j].e) : -1; if (ix >= 0) burns[ix].auto = true; }
    }
    watch.first = false;
    if (t - watch.slow < 200) return;
    watch.slow = t;
    var pl = c.player.position, A = c.layout;
    var perks = s2 && s2.world && s2.world.perks ? s2.world.perks : (A && A.perks);
    if (perks && perks.length) {
      var best = Object.create(null);
      for (var k = 0; k < perks.length; k++) {
        var pk = perks[k], key = perkKey(pk.id);
        if (!key || key === 'drink') continue;
        var dd = Math.hypot(pk.x - pl.x, pk.z - pl.z) + Math.abs((pk.y || 0) - pl.y) * 2;
        var prox = dd >= 9 ? 0 : Math.round(Math.pow(1 - Math.max(0, dd - 1.5) / 7.5, 1.5) * 20) / 20;
        if (!(best[key] >= prox)) best[key] = prox;
      }
      for (var mk in best) {
        if (machineManual[mk]) continue;
        if (best[mk] !== (machine[mk] || 0) || (best[mk] > 0 && !loops['perk_machine_' + mk] && !pendingLoops['perk_machine_' + mk] && voices.length < MAX_VOICES - 2)) applyMachine(mk, best[mk]);
      }
    }
    if (A && !flickerManual) {
      var near = Infinity;
      if (A.streetlamps) for (var n = 0; n < A.streetlamps.length; n += 2) {
        var l = A.streetlamps[n];
        near = Math.min(near, Math.hypot(l.x - pl.x, l.z - pl.z) + Math.abs((l.y || 0) - pl.y));
      }
      if (A.mysteryBoxes) near = Math.min(near, Math.hypot(pl.x, pl.z - 25.3) + Math.max(0, Math.abs(pl.y - 3) - 3));
      var fz = near >= 10 ? 0 : Math.round((1 - near / 10) * 10) / 10;
      if (fz !== flicker) setFlickerBuzz(fz);
    }
    var hk = Object.keys(watch.hit);
    if (hk.length > 64) watch.hit = Object.create(null);
  }
  var flickerManual = false;

  function boxCue(name) {
    return function (d) {
      d = d || {};
      if (name === 'vanish') return;
      if (name === 'finalReveal') {
        var B = W.__glxZombiesBox;
        try { if (B && B.info && B.info().phase === 'bear') return; } catch (_) {}
      }
      return playMysteryBox(name, d.dist != null || d.volume != null ? d : undefined);
    };
  }

  // Optional adapter for Grook's separate Zombies shell. Registration is inert.
  var module = {
    init: function (ctx) {
      if (disabled()) return;
      shellCtx = ctx || null; watch = null;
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
          hellhound: function (d) { return playHellhound(d && d.kind, d); },
          mysteryBox: function (d) { return playMysteryBox(d.phase, d.dist != null || d.volume != null ? d : undefined); },
          packAPunch: function (d) { return playPackAPunch(d.phase, d.tier); },
          perk: function (d) { return playPerk(d.id); },
          points: function () { return playPoints(); },
          buy: function () { return playBuy(); },
          denied: function () { return playDenied(); },
          powerup: function () { return playPowerup(); },
          gore: function (d) { return playGore(d.kind, d); },
          barricade: function (d) { return playBarricade(d.kind, d); },
          ambience: function (d) { return playAmbienceOneShot(d.kind, d); },
          crossbow: function (d) { return playCrossbow(d.kind || d.phase, d); },
          arrow_impact: function (d, c) {
            var cc = c || shellCtx;
            return playCrossbow('impact', d.at && cc ? at(cc, d.at) : {});
          },
          fire_burn_loop: function (d) {
            // Per-mob burn loops are followed from the v2 session in update().
            if (d && d.phase === 'stop') burns.slice().forEach(function (b) { if (b.auto) setBurning(b.id, false); });
          },
          lightning_strike: function (d, c) {
            var cc = c || shellCtx;
            return playHellhound('spawn', d.at && cc ? at(cc, d.at) : {});
          }
        };
        ['lidCreak', 'cycleTick', 'finalReveal', 'lidClose', 'bearLaugh', 'shake', 'flyOff', 'vanish', 'landThud'].forEach(function (n) {
          cues['mysteryBox.' + n] = boxCue(n);
        });
        var V = W.__glxZombiesV2, P = V && V.data && V.data.PERKS;
        if (P) Object.keys(P).forEach(function (id) {
          var def = P[id];
          if (def && def.jingleId && perkKey(id)) cues[def.jingleId] = function (d) { return playPerk((d && d.id) || id); };
        });
        Object.keys(cues).forEach(function (k) { a.register('muzic.' + k, cues[k]); });
      }
      var owner = (ctx && ctx.api) || W.__glxZombies;
      if (owner && owner.on) {
        unsubs.push(owner.on('mode:pause', function () { setPaused(true); }));
        unsubs.push(owner.on('mode:resume', function () { setPaused(false); }));
        unsubs.push(owner.on('mode:gameover', function () { playGameOver(); }));
        unsubs.push(owner.on('gun:pack', function () { playPackAPunch('upgrade'); }));
        unsubs.push(owner.on('gun:equip', function (ev) {
          voices.slice().forEach(function (v) { if (v.group === 'reload') stopVoice(v, 0.08); });
          if (ev && isCrossbow(ev.id)) warmSetOf('crossbow/');
        }));
        unsubs.push(owner.on('gun:hit', onHit));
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
      if (!held && !gameOver) {
        shellCtx = ctx;
        try { observe(ctx); } catch (err) {
          if (errors.length < 20) errors.push('auto: ' + String(err && err.message || err));
          autoWire = false;
        }
      }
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
