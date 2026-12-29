(function glxZombiesUI(W) {
  'use strict';
  var D = W.document;
  if (!D || W.__zombiesUI) return;
  var params = new URLSearchParams(W.location ? W.location.search : '');
  if (params.get('noZombiesUi') === '1' || W.__noZombiesUi) {
    D.documentElement.classList.add('glx-zombies-disabled');
    var disable = function () {
      if (D.body) D.body.classList.add('glx-zombies-off');
      Array.prototype.forEach.call(D.querySelectorAll('.glx-zombies-menu,#glx-zombies-root,#glx-zombies-ui-css'), function (el) { el.remove(); });
    };
    disable();
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', disable, {once:true});
    return;
  }

  function svg(body, view, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="' + (view || '0 0 48 48') + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  var SKULL = '<path fill="currentColor" fill-rule="evenodd" d="M24 3C12 3 5 11 5 22c0 7 4 11 8 13l-1 10h7v-6h3v6h4v-6h3v6h7l-1-10c4-2 8-6 8-13C43 11 36 3 24 3ZM16 19c4 0 6 3 6 6s-3 4-6 4-5-2-5-5 2-5 5-5Zm16 0c3 0 5 2 5 5s-2 5-5 5-6-1-6-4 2-6 6-6Zm-8 13 4 6h-8l4-6Z"/>';
  var PISTOL = svg('<path fill="currentColor" fill-rule="evenodd" d="M20 8h73l2-3h5v4h12v12H65l-3 7h-9l-5 3-6 15H23l8-22-12-3Zm26 16-4 6h13l5-6Z"/><path d="M27 10v9m6-9v9m6-9v9" stroke="#171411" stroke-width="2"/>', '0 0 120 48');
  var MUSKET = svg('<path fill="currentColor" fill-rule="evenodd" d="M3 13 25 15l17 8 12-2 3-6h14l3 5h80v5h-47l-2 6H76l-5-4-9 1-5 10h-9l1-10-14 2-24 9H3Zm57 17-2 6h10l4-6Z"/><path d="M111 20v5m24-5v5M7 16l-1 18" stroke="#171411" stroke-width="2"/><path d="M96 20v-4h5v4m39-4v-4h4v4" fill="currentColor"/>', '0 0 160 48');
  var CREST = svg('<path d="M24 2 43 9v16c0 11-9 17-19 21C14 42 5 36 5 25V9Z" fill="#211b12" stroke="currentColor" stroke-width="2"/><path d="m24 10 3.8 8.6 9.4 1-7 6.5 1.9 9.3L24 30.7l-8.1 4.7 1.9-9.3-7-6.5 9.4-1Z" fill="currentColor"/>');
  var QUESTION = svg('<rect x="7" y="13" width="34" height="25" rx="1" fill="none" stroke="currentColor" stroke-width="3"/><path d="M7 21h34M20 16h8v10h-8z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M24 7V3m-15 7-4-4m34 4 4-4" stroke="currentColor" stroke-width="2"/>');
  var BARRIER = svg('<path d="m6 12 36-5 1 8L7 21Zm1 16 35-5 1 9L8 37Zm4 10 3-36m19-2-2 36" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>');
  var DOOR = svg('<path d="M12 44V5h25v39M8 44h33M18 11v27m13-27v27" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="29" cy="26" r="2" fill="currentColor"/>');
  var BOLT = '<path d="M27 4 10 27h12l-3 17 20-25H26Z" fill="currentColor"/>';

  var GUNS = {
    212: {id:212, key:'pistol', item:'IT.PISTOL', name:'Highland pistol', upgradedName:'Highland Reaper', mag:12, reserve:60, reloadMs:1600, damage:7, range:36, rate:0.25},
    213: {id:213, key:'musket', item:'IT.MUSKET', name:'Highland musket', upgradedName:'Highland Thunderbolt', mag:5, reserve:30, reloadMs:2400, damage:20, range:72, rate:1.0}
  };
  var PERKS = {
    juggernaut:{name:'Juggernaut Armor', description:'Max Health', color:'#ff5148', cost:2500, icon:'<path d="m24 5 15 7-2 21-13 10-13-10-2-21Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M21 14h6v7h7v6h-7v9h-6v-9h-7v-6h7Z" fill="currentColor"/>'},
    sleight:{name:'Sleight of Hand', description:'Speed Reload', color:'#55d98b', cost:3000, icon:'<path d="M38 20A15 15 0 0 0 11 14L7 20m0-11v12h12M10 29a15 15 0 0 0 27 5l4-6m0 11V27H29" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>'},
    quickrevive:{name:'Quick Revive', description:'Rise Again Faster', color:'#62c9ff', cost:1500, icon:'<path d="M20 5h8v15h15v8H28v15h-8V28H5v-8h15Z" fill="currentColor"/>'},
    doubletap:{name:'Double Tap', description:'Rapid Fire', color:'#ffc94d', cost:2000, icon:'<path d="m17 5-9 21h9l-3 17 17-25h-10l5-13Zm17 2-5 15h7l-8 19 16-23h-9l6-11Z" fill="currentColor"/>'}
  };
  var PERK_IDS = Object.keys(PERKS);
  var POWERS = {
    'INSTA-KILL':'#ff6b58',
    'DOUBLE POINTS':'#ffda55',
    'MAX AMMO':'#bce58b',
    'CARPENTER':'#75ceff'
  };
  var SCORES = {hit:10, kill:60, headshot:100, barrier:10};
  var DIGITS = {
    '0':'M23 4C9 2 5 18 6 36c0 21 6 31 17 29 14-2 15-22 13-40C35 10 31 3 21 5',
    '1':'M10 17 24 4c-2 20-3 42-2 62M10 66l24-2',
    '2':'M7 18C10 3 33 1 34 17c1 12-14 22-28 48 11-2 22-1 30-1',
    '3':'M8 8c15-7 28-3 26 9-1 9-10 14-17 15 17-2 22 11 17 23-5 13-21 12-28 4',
    '4':'M28 66c0-21 1-46 2-62C21 20 12 34 5 45l32-2',
    '5':'M34 5 10 7 7 32c16-7 30 1 28 17-2 16-19 20-29 11',
    '6':'M32 4C15 9 6 29 6 47c0 21 27 23 29 2 1-16-18-20-28-5',
    '7':'M5 6c11-1 22-1 31-2-8 19-16 39-21 62',
    '8':'M21 32C3 25 7 5 22 4c16 0 17 19-1 28C2 41 4 66 21 66c19 0 20-24-9-34',
    '9':'M34 23C32 3 8 1 6 18c-2 16 19 19 28 5 1 20-6 37-21 43',
    '+':'M20 20v30M6 35h29'
  };

  function safe(fn, fallback) { try { var v = fn(); return v === undefined ? fallback : v; } catch (_) { return fallback; } }
  function num(v, fallback) { var n = Number(v); return v !== null && v !== '' && isFinite(n) ? n : fallback; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(v) { return Math.round(num(v, 0)).toLocaleString('en-GB'); }
  function byId(id) { return D.getElementById(id); }
  function text(el, value) { value = String(value); if (el && el.textContent !== value) el.textContent = value; }
  function show(el, on) { if (el && el.hidden === !!on) el.hidden = !on; }
  function cls(el, name, on) { if (el && el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); }
  function attr(el, name, value) { value = String(value); if (el && el.getAttribute(name) !== value) el.setAttribute(name, value); }
  function anim(el, base) {
    var a = 'gz-' + base + '-a', b = 'gz-' + base + '-b';
    var useA = !el.classList.contains(a);
    el.classList.remove(a, b);
    el.classList.add(useA ? a : b);
  }
  function emit(name, detail) {
    var ev = new W.CustomEvent('glencraft-zombies-' + name, {bubbles:true, cancelable:true, detail:detail || {}});
    D.dispatchEvent(ev);
    return ev;
  }
  function gunId(v) {
    if (v && typeof v === 'object') {
      var raw = v.id !== undefined ? v.id : (v.itemId !== undefined ? v.itemId : v.key);
      var known = gunId(raw);
      return known !== null ? known : (raw !== undefined ? String(raw) : null);
    }
    var s = String(v === undefined || v === null ? '' : v).toLowerCase().replace(/^it\./, '');
    if (s === '212' || s === 'pistol' || s === 'highland pistol') return 212;
    if (s === '213' || s === 'musket' || s === 'rifle' || s === 'highland musket' || s === 'highland rifle') return 213;
    return s || null;
  }
  function nativeName(id) {
    var n = safe(function () { return typeof NAMES !== 'undefined' ? NAMES[id] : (W.NAMES && W.NAMES[id]); }, null);
    return typeof n === 'string' && n ? n : (GUNS[id] ? GUNS[id].name : String(id));
  }
  function normalizeGun(v, previous) {
    var obj = v && typeof v === 'object' ? v : {id:v};
    var id = gunId(obj), base = GUNS[id];
    var runtime = safe(function () { return typeof GUN !== 'undefined' ? GUN[id] : (W.GUN && W.GUN[id]); }, null);
    var g = previous ? Object.assign({}, previous) : {
      id:id, name:base ? nativeName(id) : String(obj.name || id || 'Weapon'),
      key:base ? base.key : 'custom',
      mag:runtime && runtime.mag || (base ? base.mag : 1),
      clip:runtime && runtime.mag || (base ? base.mag : 1),
      reserve:base ? base.reserve : 0,
      reloadMs:runtime && runtime.rl ? runtime.rl * 1000 : (base ? base.reloadMs : 1600),
      upgraded:false, upgradedName:base ? base.upgradedName : 'Upgraded Weapon'
    };
    ['name','upgradedName','kind'].forEach(function (k) { if (obj[k] !== undefined) g[k] = String(obj[k]); });
    ['mag','clip','reserve','reloadMs'].forEach(function (k) { if (obj[k] !== undefined) g[k] = ammo(obj[k]); });
    if (obj.ammo !== undefined && obj.clip === undefined) g.clip = ammo(obj.ammo);
    if (obj.upgraded !== undefined) g.upgraded = !!obj.upgraded;
    if (obj.packed !== undefined) g.upgraded = !!obj.packed;
    if (obj.pap !== undefined) g.upgraded = !!obj.pap;
    return g;
  }
  function ammo(v) { return v === Infinity ? Infinity : Math.max(0, Math.floor(num(v, 0))); }
  function ammoText(v) { return v === Infinity ? '\u221e' : fmt(v); }
  function icon(g) { return g && (g.id === 213 || g.key === 'musket' || g.kind === 'musket' || g.kind === 'rifle') ? MUSKET : PISTOL; }
  function gunName(g) { return g.upgraded ? g.upgradedName : g.name; }
  function perkId(v) {
    if (v && typeof v === 'object') v = v.id;
    var s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
    if (s === 'juggernautarmor' || s === 'jug' || s === 'maxhealth') return 'juggernaut';
    if (s === 'sleightofhand' || s === 'speedreload') return 'sleight';
    if (s === 'rapidfire') return 'doubletap';
    return PERKS[s] ? s : null;
  }

  var coarse = safe(function () { return W.matchMedia('(pointer:coarse)').matches; }, false);
  var root, refs = {}, active = false, over = false, paused = false, initialized = false;
  var lobby = !!D.querySelector('.lobby') && !byId('c');
  var S, prompt = null, hold = null, pool = [], poolIndex = 0;
  var timers = Object.create(null), demoTimers = [], powerTimers = Object.create(null);
  var inputMode = coarse ? 'touch' : 'keyboard';
  var padTimer = null, padPrev = [], previousFocus = null, addedBodyClass = false;
  var stickPointer = null, stickRect = null, lookPointer = null, lookX = 0, lookY = 0;
  var moving = false, firing = false, suppressPromptClick = false;
  var touchEnabled = true, controllerEnabled = true, returnFocus = null;

  function later(name, fn, ms) {
    cancel(name);
    timers[name] = W.setTimeout(function () { delete timers[name]; fn(); }, ms);
  }
  function cancel(name) { if (timers[name]) { W.clearTimeout(timers[name]); delete timers[name]; } }
  function clearAllTimers() {
    Object.keys(timers).forEach(cancel);
    Object.keys(powerTimers).forEach(function (k) { W.clearTimeout(powerTimers[k]); delete powerTimers[k]; });
    stopDemo();
  }
  function defaults() {
    return {
      round:1, points:500, hp:100, maxHp:100, perks:[], weapons:[normalizeGun(212),normalizeGun(213)],
      index:0, reloading:false, remaining:null, player:'Survivor', powers:Object.create(null),
      startedAt:Date.now(), stats:{kills:0,headshots:0,totalPoints:500,doors:0,mysteryRolls:0,packAPunches:0}
    };
  }
  function current() { return S.weapons[S.index] || null; }
  function playing() { return active && !over && !paused; }

  function menuMarkup() {
    return svg(SKULL,'0 0 48 48','gz-menu-skull') +
      '<span class="gz-menu-copy"><span class="gz-menu-title">ZOMBIES</span><span class="gz-menu-sub">Endless Undead Survival</span></span>' +
      svg('<path d="M10 7v34M18 5v35M26 7v33M34 5v35M5 33 41 13" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>','0 0 48 48','gz-menu-tally');
  }
  function makeMenu(id, extra) {
    var b = byId(id);
    if (!b) {
      b = D.createElement('button'); b.type = 'button'; b.id = id;
      b.className = 'glx-zombies-menu' + (extra ? ' ' + extra : '');
      b.innerHTML = menuMarkup();
    }
    if (!b.__gzBound) {
      b.__gzBound = true;
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (lobby) {
          var ev = emit('start', {source:'lobby', lobby:true, url:lobbyURL()});
          if (!ev.defaultPrevented) W.location.href = lobbyURL();
        } else enter({source:id === 'glxZombiesPause' ? 'pause' : id === 'glxZombiesStart' ? 'start' : 'title'});
      });
    }
    return b;
  }
  function lobbyURL() {
    var q = new URLSearchParams(W.location.search);
    q.delete('gta'); q.delete('nogtasplit1551'); q.set('glen','1'); q.set('zombies','1');
    return 'game.html?' + q.toString();
  }
  function mountMenus() {
    if(W.__glxZombiesIntegrated || !lobby){
      // In the game, the shell owns the single title-screen Zombies button.
      ['glxZombiesTitle','glxZombiesStart','glxZombiesPause'].forEach(function(id){var old=byId(id);if(old)old.remove();});
      return;
    }
    var row = D.querySelector('.lobby .pickCol > .row');
    if (row) { var lb=makeMenu('glxZombiesLobby','glx-zombies-lobby'); if(lb.parentNode!==row)row.appendChild(lb); }
    var title = D.querySelector('#m65btns') || D.querySelector('#scr-title .titlecol');
    if (title) {
      var b = makeMenu('glxZombiesTitle');
      if (b.parentNode !== title) {
        var play = byId('playBtn');
        if (play && play.parentNode === title) play.insertAdjacentElement('afterend', b);
        else title.appendChild(b);
      }
    }
    var start = byId('startBtn');
    if (start && !byId('glxZombiesStart')) {
      var sb = makeMenu('glxZombiesStart','gz-start');
      (start.closest('.btns') || start).insertAdjacentElement('afterend', sb);
    }
    var resume = byId('resumeBtn');
    if (resume && !byId('glxZombiesPause')) {
      var pb = makeMenu('glxZombiesPause','gz-pause-entry');
      (resume.closest('.btns') || resume).insertAdjacentElement('afterend', pb);
    }
  }

  function perkMarkup(id) {
    var p = PERKS[id];
    return '<div class="gz-perk" data-perk="' + id + '" role="img" aria-label="' + p.name + '" title="' + p.name + ' - ' + p.description + '" style="--pc:' + p.color + '">' +
      svg('<path d="m24 2 21 13v18L24 46 3 33V15Z" fill="#171512" stroke="currentColor" stroke-width="2.5"/><path d="m24 6 17 11v14L24 42 7 31V17Z" fill="none" stroke="currentColor" stroke-opacity=".3"/>','0 0 48 48','gz-perk-shape') +
      svg(p.icon,'0 0 48 48','gz-perk-icon') + '</div>';
  }
  function build() {
    if (root) return;
    root = D.createElement('div'); root.id = 'glx-zombies-root';
    root.setAttribute('aria-label','Zombies interface');
    root.innerHTML =
      '<div class="gz-look gz-touch" data-gz="look"></div>' +
      '<div class="gz-shade"></div><div class="gz-damage" data-gz="damage"></div><div class="gz-hitflash" data-gz="hitflash"></div><div class="gz-roundflash" data-gz="roundflash"></div>' +
      '<div class="gz-cross"><i></i></div>' +
      '<div class="gz-marker" data-gz="marker">' + svg('<path d="m5 5 7 7m12 0 7-7M5 31l7-7m12 0 7 7" stroke="currentColor" stroke-width="3" stroke-linecap="square"/>','0 0 36 36') + '</div>' +
      '<div class="gz-top"><div class="gz-powerups" data-gz="powerups"></div><div class="gz-banner" data-gz="banner"><span class="gz-banner-title" data-gz="bannerTitle"></span><span class="gz-banner-sub" data-gz="bannerSub">SURVIVE THE UNDEAD</span></div></div>' +
      '<button type="button" class="gz-pause" data-gz="pause" aria-label="Pause Zombies">II</button>' +
      '<div class="gz-stick gz-touch" data-gz="stick" aria-label="Move"><div class="gz-knob" data-gz="knob"></div></div>' +
      '<div class="gz-actions gz-touch"><div class="gz-sideactions"><button type="button" class="gz-tbtn" data-gz="sprint">SPRINT</button><button type="button" class="gz-tbtn" data-gz="jump">JUMP</button><button type="button" class="gz-tbtn" data-gz="aim">AIM</button></div><button type="button" class="gz-tbtn gz-fire" data-gz="fire">FIRE</button></div>' +
      '<div class="gz-left"><div class="gz-perks" data-gz="perks">' + PERK_IDS.map(perkMarkup).join('') + '</div>' +
      '<div class="gz-roundrow"><div class="gz-round" data-gz="round" role="img"></div><div class="gz-survival"><div class="gz-roundlabel">ROUND</div><div class="gz-remaining" data-gz="remaining" hidden></div><div class="gz-health"><span class="gz-healthtrack"><span class="gz-healthfill" data-gz="healthfill" style="display:block"></span></span><span data-gz="health">100</span></div></div></div></div>' +
      '<div class="gz-right"><div class="gz-scorewrap"><div class="gz-popups" data-gz="popups" aria-hidden="true"></div><div class="gz-score"><div class="gz-crest">' + CREST + '</div><div class="gz-scoretext"><span class="gz-player" data-gz="player">Survivor</span><span class="gz-points" data-gz="points">500</span></div></div></div>' +
      '<div class="gz-weapon" data-gz="weapon"><div class="gz-weapontop"><div class="gz-namegroup"><span class="gz-weaponname" data-gz="weaponName"></span><span class="gz-pap">PACK-A-PUNCH</span></div><button type="button" class="gz-reload" data-gz="reload"><span data-gz="reloadLabel">RELOAD</span><kbd data-gz="reloadKey">R</kbd></button></div>' +
      '<div class="gz-weaponmain"><div class="gz-weaponicon" data-gz="weaponIcon"></div><div class="gz-ammo" data-gz="ammo"><span class="gz-clip" data-gz="clip"></span><span class="gz-slash">/</span><span class="gz-reserve" data-gz="reserve"></span></div></div>' +
      '<div class="gz-reloadtrack"><div class="gz-reloadfill" data-gz="reloadFill"></div></div><div class="gz-slots" data-gz="slots"><button type="button" class="gz-slot" data-slot="0"><span class="gz-slot-icon"></span><span class="gz-slot-copy"><span class="gz-slot-name"></span><span class="gz-slot-ammo"></span></span></button><button type="button" class="gz-slot" data-slot="1"><span class="gz-slot-icon"></span><span class="gz-slot-copy"><span class="gz-slot-name"></span><span class="gz-slot-ammo"></span></span></button></div></div></div>' +
      '<div class="gz-promptwrap" data-gz="promptWrap" hidden><button type="button" class="gz-prompt" data-gz="prompt"><kbd class="gz-key" data-gz="promptKey">E</kbd><span class="gz-prompticon" data-gz="promptIcon"></span><span class="gz-promptcopy"><span class="gz-promptline"><span class="gz-promptlabel" data-gz="promptLabel"></span><span class="gz-cost" data-gz="promptCost"></span></span><span class="gz-promptsub" data-gz="promptSub"></span></span><span class="gz-barrier"><span class="gz-barrierfill" data-gz="barrierFill" style="display:block;width:100%"></span></span></button></div>' +
      '<div class="gz-overlay" data-gz="pauseOverlay" role="dialog" aria-modal="true" aria-label="Zombies paused" hidden><div class="gz-pausebody"><div class="gz-pausetitle">PAUSED</div><div class="gz-overactions"><button type="button" class="gz-big gz-primary" data-gz="resume">RESUME</button><button type="button" class="gz-big" data-gz="leave">MAIN MENU</button></div></div></div>' +
      '<div class="gz-overlay" data-gz="over" role="dialog" aria-modal="true" aria-labelledby="gzOverTitle" hidden><div class="gz-overbox">' + svg(SKULL,'0 0 48 48','gz-overskull') + '<h1 class="gz-overtitle" id="gzOverTitle">GAME OVER</h1><div class="gz-oversub" data-gz="overSub"></div><table><tbody data-gz="stats"></tbody></table><div class="gz-overactions"><button type="button" class="gz-big gz-primary" data-gz="replay">PLAY AGAIN</button><button type="button" class="gz-big" data-gz="menu">MAIN MENU</button></div></div></div></div>';
    Array.prototype.forEach.call(root.querySelectorAll('[data-gz]'), function (el) { refs[el.getAttribute('data-gz')] = el; });
    refs.credits = refs.promptCost;
    var labels = ['Rounds Survived','Total Kills','Headshots','Total Points','Doors Opened','Mystery Box Rolls','Pack-a-Punches','Time Survived'];
    refs.statValues = [];
    for (var i = 0; i < labels.length; i += 2) {
      var tr = D.createElement('tr');
      for (var j = i; j < i + 2; j++) {
        var th = D.createElement('th'), td = D.createElement('td');
        th.scope = 'row'; th.textContent = labels[j];
        if (j === 3) td.className = 'gz-gold';
        tr.appendChild(th); tr.appendChild(td); refs.statValues.push(td);
      }
      refs.stats.appendChild(tr);
    }
    for (var p = 0; p < 8; p++) {
      var pop = D.createElement('div'); pop.className = 'gz-pop';
      var val = D.createElement('span'), label = D.createElement('small');
      pop.appendChild(val); pop.appendChild(label); refs.popups.appendChild(pop);
      pool.push({el:pop,value:val,label:label});
    }
    refs.slot = Array.prototype.slice.call(root.querySelectorAll('.gz-slot'));
    refs.perk = {};
    PERK_IDS.forEach(function (id) { refs.perk[id] = root.querySelector('[data-perk="' + id + '"]'); });
    refs.power = {};
    Object.keys(POWERS).forEach(function (name) {
      var el = D.createElement('div'); el.className = 'gz-power'; el.hidden = true;
      el.style.setProperty('--pc', POWERS[name]);
      var title = D.createElement('span'); title.textContent = name;
      var count = D.createElement('b'); el.appendChild(title); el.appendChild(count);
      refs.powerups.appendChild(el); refs.power[name] = {el:el,count:count};
    });
    D.body.appendChild(root);
    bindControls();
  }

  function renderRound(animate) {
    var n = S.round, markup = '', width;
    function stroke(d) { return '<path class="gz-chalk" d="' + d + '"/><path class="gz-scratch" d="' + d + '"/>'; }
    if (n <= 5) {
      width = 112;
      markup = '<g>';
      var marks = ['M17 12 14 66','M40 10 39 67','M64 13 65 65','M89 10 91 66','M5 55 106 20'];
      for (var i = 0; i < n; i++) markup += stroke(marks[i]);
      markup += '</g>';
    } else {
      var digits = n > 99 ? '99+' : String(n);
      width = digits.length * 43 + 5;
      for (var k = 0; k < digits.length; k++) markup += '<g transform="translate(' + (k * 43) + ',0)">' + stroke(DIGITS[digits.charAt(k)]) + '</g>';
    }
    refs.round.innerHTML = svg(markup,'0 0 ' + width + ' 78');
    attr(refs.round,'aria-label','Round ' + n);
    attr(refs.round,'data-round',n);
    attr(refs.round,'data-kind',n <= 5 ? 'tally' : 'numeral');
    if (animate !== false) {
      anim(refs.round,'round'); anim(refs.roundflash,'flash');
      text(refs.bannerTitle,'ROUND ' + n); anim(refs.banner,'banner');
    } else {
      refs.round.classList.remove('gz-round-a','gz-round-b');
    }
  }
  function renderWeapon() {
    var g = current();
    show(refs.weapon,!!g);
    if (!g) return;
    text(refs.weaponName,gunName(g));
    var iconKey = (g.id === 213 || g.key === 'musket' || g.kind === 'musket' || g.kind === 'rifle') ? 'musket' : 'pistol';
    if (refs.weaponIcon.__gzIcon !== iconKey) { refs.weaponIcon.innerHTML = icon(g); refs.weaponIcon.__gzIcon = iconKey; }
    text(refs.clip,ammoText(g.clip)); text(refs.reserve,ammoText(g.reserve));
    cls(refs.weapon,'gz-upgraded',g.upgraded);
    cls(refs.weapon,'gz-empty',g.clip <= 0);
    cls(refs.weapon,'gz-low',g.clip > 0 && g.clip <= Math.max(1,Math.floor(g.mag * 0.25)));
    cls(refs.weapon,'gz-reloading',S.reloading);
    text(refs.reloadLabel,S.reloading ? 'RELOADING' : (g.clip <= 0 && g.reserve <= 0 ? 'NO AMMO' : 'RELOAD'));
    refs.slot.forEach(function (el,i) {
      var w = S.weapons[i]; show(el,!!w); if (!w) return;
      var key = icon(w) === MUSKET ? 'musket' : 'pistol';
      var ic = el.firstChild;
      if (ic.__gzIcon !== key) { ic.innerHTML = icon(w); ic.__gzIcon = key; }
      text(el.querySelector('.gz-slot-name'),gunName(w));
      text(el.querySelector('.gz-slot-ammo'),(i === S.index ? 'ACTIVE' : 'SWAP') + '  ' + ammoText(w.clip) + ' / ' + ammoText(w.reserve));
      cls(el,'gz-active',i === S.index); cls(el,'gz-pack',w.upgraded);
      attr(el,'aria-pressed',i === S.index ? 'true' : 'false');
      attr(el,'aria-label',(i === S.index ? 'Active weapon: ' : 'Swap to ') + gunName(w));
    });
  }
  function renderHealth() {
    var ratio = clamp(S.hp / S.maxHp,0,1);
    text(refs.health,Math.ceil(S.hp));
    refs.healthFill = refs.healthfill;
    refs.healthfill.style.transform = 'scaleX(' + ratio + ')';
    refs.damage.style.opacity = ratio >= .65 ? '0' : String((.65-ratio)/.65*.9+.1);
  }
  function renderInput() {
    if (!root) return;
    cls(root,'gz-is-touch',inputMode === 'touch');
    var touch = inputMode === 'touch';
    cls(root,'gz-modal',over || paused || !touchEnabled);
    text(refs.reloadKey,inputMode === 'controller' ? 'X' : 'R');
    show(refs.reloadKey,!touch);
    renderPrompt();
  }
  function setInput(mode) {
    if (inputMode === mode) return;
    inputMode = mode; renderInput();
  }

  function aliasType(t) {
    var s = String(t || 'custom').toLowerCase().replace(/[\s_-]/g,'');
    if (s === 'mysterybox' || s === 'box') return 'mystery';
    if (s === 'packapunch' || s === 'pap') return 'pap';
    if (s === 'rebuildbarrier') return 'barrier';
    if (s === 'opendoor') return 'door';
    if (s === 'perkmachine') return 'perk';
    if (s === 'wallweapon' || s === 'wallbuy') return 'wall';
    return s;
  }
  function normalizePrompt(c) {
    if (!c) return null;
    var p = typeof c === 'string' ? {type:c} : Object.assign({},c);
    p.type = aliasType(p.type);
    var defs = {
      barrier:{label:'Rebuild Barrier (+10)',cost:null},
      door:{label:'Open Door',cost:750},
      mystery:{label:'Mystery Box',cost:950},
      pap:{label:'Pack-a-Punch Machine',cost:5000},
      perk:{label:'Perk Machine',cost:2500},
      wall:{label:'Wall Weapon',cost:500},
      custom:{label:'Interact',cost:null}
    };
    var def = defs[p.type] || defs.custom;
    if (p.type === 'perk' && perkId(p.perk)) {
      var perk = PERKS[perkId(p.perk)];
      def = {label:perk.name,cost:perk.cost};
      p.perk = perkId(p.perk);
    }
    if (p.type === 'wall') {
      var wid = p.weapon !== undefined ? p.weapon : (p.id !== undefined ? p.id : 213);
      var wg = normalizeGun(wid);
      def = {label:wg.name,cost:wg.id === 212 ? 500 : 1000};
    }
    p.label = p.label !== undefined ? String(p.label) : (p.text !== undefined ? String(p.text) : def.label);
    p.cost = p.cost !== undefined ? (p.cost === null ? null : Math.max(0,num(p.cost,0))) : def.cost;
    p.state = String(p.state || 'idle').toLowerCase();
    if (p.type === 'mystery') {
      if (p.state === 'rolling') { p.label = c && c.label ? String(c.label) : 'Mystery Box'; p.cost = null; }
      if (p.state === 'offer') {
        var offered = p.weapon !== undefined ? normalizeGun(p.weapon) : current();
        p.label = c && c.label ? String(c.label) : 'Take ' + gunName(offered);
        p.cost = null;
      }
    }
    p.hold = p.hold !== undefined ? !!p.hold : p.type === 'barrier';
    p.holdMs = Math.max(100,num(p.holdMs !== undefined ? p.holdMs : p.durationMs,1000));
    return p;
  }
  function renderPrompt() {
    if (!root) return;
    show(refs.promptWrap,!!prompt && !over && !paused);
    if (!prompt) return;
    var p = prompt, poor = p.cost !== null && S.points < p.cost;
    var key = inputMode === 'touch' ? 'TAP' : inputMode === 'controller' ? 'X' : (p.key || 'E');
    if (p.hold) key = inputMode === 'touch' ? 'HOLD' : key;
    text(refs.promptKey,key);
    var label = p.label;
    if (p.type === 'barrier') {
      if (inputMode === 'touch') label = p.hold ? p.label.replace(/^Hold\s*/i,'Hold to ') : p.label;
      else label = (p.hold ? 'Hold ' : 'Press ') + p.label;
      if (inputMode === 'touch' && !p.hold) label = 'Tap to ' + p.label;
    }
    text(refs.promptLabel,label);
    text(refs.promptCost,p.cost !== null ? '[Cost: ' + String(p.cost) + ']' : '');
    show(refs.promptCost,p.cost !== null);
    var sub = p.subtitle || '';
    if (p.type === 'mystery' && p.state === 'rolling') {
      var rv = p.weapon !== undefined ? normalizeGun(p.weapon) : GUNS[212];
      sub = 'Rolling... ' + rv.name;
    } else if (p.type === 'mystery' && p.state === 'offer') sub = p.subtitle || 'Take your weapon before the box closes';
    else if (poor) sub = 'Need ' + fmt(p.cost - S.points) + ' more points';
    else if (!sub && p.type === 'perk' && PERKS[p.perk]) sub = PERKS[p.perk].description;
    else if (!sub && p.type === 'wall' && inputMode !== 'touch') sub = 'Wall Weapon';
    text(refs.promptSub,sub);
    var iconKey = p.type, markup = BARRIER;
    if (p.type === 'mystery') {
      if (p.weapon !== undefined) { var mg = normalizeGun(p.weapon); markup = icon(mg); iconKey += ':' + mg.id + ':' + mg.key; }
      else markup = QUESTION;
    } else if (p.type === 'door') markup = DOOR;
    else if (p.type === 'pap') markup = svg(BOLT);
    else if (p.type === 'perk') markup = svg((PERKS[p.perk] || PERKS.juggernaut).icon);
    else if (p.type === 'wall') { var wall = normalizeGun(p.weapon !== undefined ? p.weapon : (p.id !== undefined ? p.id : 213)); markup = icon(wall); iconKey += ':' + wall.id; }
    if (refs.promptIcon.__gzIcon !== iconKey) { refs.promptIcon.innerHTML = markup; refs.promptIcon.__gzIcon = iconKey; }
    cls(refs.prompt,'gz-poor',poor);
    cls(refs.prompt,'gz-holding-type',p.hold);
    cls(refs.prompt,'gz-box',p.type === 'mystery');
    cls(refs.prompt,'gz-machine',p.type === 'pap');
    cls(refs.prompt,'gz-rolling',p.type === 'mystery' && p.state === 'rolling');
    attr(refs.prompt,'aria-disabled',poor || p.disabled || p.state === 'rolling' ? 'true' : 'false');
  }
  function interactionDetail(phase, source) {
    var p = prompt || {};
    return {type:p.type, phase:phase, source:source || inputMode, cost:p.cost === undefined ? null : p.cost,
      id:p.id, weapon:p.weapon, perk:p.perk, state:p.state, affordable:!(p.cost !== null && p.cost !== undefined && S.points < p.cost)};
  }
  function canInteract(source) {
    if (!playing() || !prompt) return false;
    if (prompt.disabled || (prompt.type === 'mystery' && prompt.state === 'rolling')) return false;
    if (prompt.cost !== null && S.points < prompt.cost) {
      anim(refs.prompt,'deny');
      emit('denied',interactionDetail('denied',source));
      return false;
    }
    return true;
  }
  function beginHold(source) {
    if (hold || !canInteract(source)) return false;
    var p = prompt;
    hold = {source:source,started:Date.now(),completed:false};
    emit('interact',interactionDetail('start',source));
    if (!hold || prompt !== p) return true;
    if (!p.manual) {
      refs.barrierFill.style.transform = '';
      refs.barrierFill.style.setProperty('--gz-duration',p.holdMs + 'ms');
      anim(refs.barrierFill,'fill');
      later('hold',function () {
        if (!hold || !playing() || prompt !== p) return;
        hold.completed = true;
        setBarrierProgress(1);
        if (p.cost === null || S.points >= p.cost) emit('interact',interactionDetail('complete',source));
        else emit('denied',interactionDetail('denied',source));
      },p.holdMs);
    }
    return true;
  }
  function endHold(source) {
    if (!hold) return;
    if (source && hold.source !== source) return;
    var h = hold; hold = null; cancel('hold');
    if (!h.completed && prompt) emit('interact',interactionDetail('cancel',h.source));
    refs.barrierFill.classList.remove('gz-fill-a','gz-fill-b');
    refs.barrierFill.style.transform = 'scaleX(0)';
  }
  function interact(source) {
    if (!prompt || prompt.hold || !canInteract(source)) return false;
    emit('interact',interactionDetail(prompt.type === 'mystery' && prompt.state === 'offer' ? 'take' : 'complete',source));
    return true;
  }
  function setBarrierProgress(v) {
    if (!root) return;
    var n = clamp(num(v,0),0,1);
    refs.barrierFill.classList.remove('gz-fill-a','gz-fill-b');
    refs.barrierFill.style.transform = 'scaleX(' + n + ')';
  }

  function requestSwap(index) {
    if (!playing() || !S.weapons.length) return false;
    if (index === undefined || index === null) index = (S.index + 1) % S.weapons.length;
    index = Number(index);
    if (!S.weapons[index] || index === S.index) return false;
    var ev = emit('weapon-swap',{index:index,id:S.weapons[index].id,name:gunName(S.weapons[index]),previousIndex:S.index,source:inputMode});
    if (!ev.defaultPrevented) {
      setReloading(false); S.index = index; renderWeapon();
    }
    return true;
  }
  function requestReload() {
    if (!playing()) return false;
    var g = current();
    if (!g || S.reloading || g.clip >= g.mag || g.reserve <= 0) return false;
    var ev = emit('reload',{id:g.id,index:S.index,clip:g.clip,reserve:g.reserve,durationMs:g.reloadMs,source:inputMode});
    if (!ev.defaultPrevented) setReloading(true,g.reloadMs);
    return true;
  }

  function capture(el,e) { try { if (el.setPointerCapture && e.pointerId !== undefined) el.setPointerCapture(e.pointerId); } catch (_) {} }
  function setFire(on) {
    if (firing === on) return;
    firing = on; cls(refs.fire,'gz-pressed',on);
    var g = current(); emit('fire',{pressed:on,id:g ? g.id : null,source:inputMode});
  }
  function releaseControls() {
    if (!root) return;
    endHold();
    setFire(false);
    if (moving || stickPointer !== null) emit('move',{x:0,y:0});
    moving = false; stickPointer = null; lookPointer = null;
    refs.knob.style.transform = '';
    ['sprint','jump','aim','fire'].forEach(function (k) { cls(refs[k],'gz-pressed',false); });
    if (aiming) { aiming = false; emit('aim',{pressed:false}); }
    if (sprinting) { sprinting = false; emit('sprint',{pressed:false}); }
  }
  var aiming = false, sprinting = false;
  function bindHoldButton(el, down, up) {
    el.addEventListener('pointerdown',function (e) {
      if (!playing()) return;
      e.preventDefault(); capture(el,e); cls(el,'gz-pressed',true); down(e);
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) {
      el.addEventListener(type,function () { cls(el,'gz-pressed',false); up(); });
    });
  }
  function bindControls() {
    ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','touchmove','dblclick','contextmenu','wheel'].forEach(function (type) {
      root.addEventListener(type,function (e) { e.stopPropagation(); },{passive:type !== 'touchstart' && type !== 'touchend' ? true : false});
    });
    refs.slot.forEach(function (el,i) { el.addEventListener('click',function () { requestSwap(i); }); });
    refs.reload.addEventListener('click',requestReload);
    refs.prompt.addEventListener('pointerdown',function (e) {
      suppressPromptClick = false;
      if (prompt && prompt.hold) {
        e.preventDefault(); capture(refs.prompt,e); suppressPromptClick = true; beginHold('pointer');
      }
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) {
      refs.prompt.addEventListener(type,function () { endHold('pointer'); });
    });
    refs.prompt.addEventListener('click',function (e) {
      if (suppressPromptClick) { suppressPromptClick = false; return; }
      if (prompt && prompt.hold) {
        if (e.detail === 0) beginHold('button');
        return;
      }
      interact(inputMode);
    });
    refs.pause.addEventListener('click',function () { setPaused(true); });
    refs.resume.addEventListener('click',function () { setPaused(false); });
    refs.leave.addEventListener('click',mainMenu);
    refs.menu.addEventListener('click',mainMenu);
    refs.replay.addEventListener('click',replay);

    refs.stick.addEventListener('pointerdown',function (e) {
      if (!playing() || stickPointer !== null) return;
      e.preventDefault(); stickPointer = e.pointerId; capture(refs.stick,e);
      stickRect = refs.stick.getBoundingClientRect(); moveStick(e);
    });
    refs.stick.addEventListener('pointermove',function (e) { if (e.pointerId === stickPointer) moveStick(e); });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) {
      refs.stick.addEventListener(type,function (e) {
        if (e.pointerId !== stickPointer) return;
        stickPointer = null; moving = false; refs.knob.style.transform = '';
        emit('move',{x:0,y:0});
      });
    });
    refs.look.addEventListener('pointerdown',function (e) {
      if (!playing() || lookPointer !== null) return;
      lookPointer = e.pointerId; lookX = e.clientX; lookY = e.clientY; capture(refs.look,e);
    });
    refs.look.addEventListener('pointermove',function (e) {
      if (e.pointerId !== lookPointer || !playing()) return;
      var dx = e.clientX-lookX, dy = e.clientY-lookY; lookX=e.clientX; lookY=e.clientY;
      if (dx || dy) emit('look',{dx:dx,dy:dy});
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) {
      refs.look.addEventListener(type,function (e) { if (e.pointerId === lookPointer) lookPointer = null; });
    });
    bindHoldButton(refs.fire,function () { setFire(true); },function () { setFire(false); });
    bindHoldButton(refs.jump,function () { emit('jump',{pressed:true}); },function () {});
    bindHoldButton(refs.sprint,function () { sprinting=true; emit('sprint',{pressed:true}); },function () { if (sprinting) { sprinting=false; emit('sprint',{pressed:false}); } });
    bindHoldButton(refs.aim,function () { aiming=true; emit('aim',{pressed:true}); },function () { if (aiming) { aiming=false; emit('aim',{pressed:false}); } });
  }
  function moveStick(e) {
    if (!stickRect || !playing()) return;
    var radius = stickRect.width * .36;
    var x = (e.clientX-stickRect.left-stickRect.width/2)/radius;
    var y = (e.clientY-stickRect.top-stickRect.height/2)/radius;
    var len = Math.sqrt(x*x+y*y);
    if (len > 1) { x/=len; y/=len; }
    moving = true; refs.knob.style.transform = 'translate(' + Math.round(x*radius) + 'px,' + Math.round(y*radius) + 'px)';
    emit('move',{x:x,y:-y});
  }

  function enter(opts) {
    opts = opts || {};
    init();
    if (active) {
      if (opts.reset) resetState(opts);
      return true;
    }
    if (lobby) {
      var ev = emit('start',{source:opts.source || 'lobby',lobby:true,url:lobbyURL()});
      if (!ev.defaultPrevented) W.location.href=lobbyURL();
      return true;
    }
    build();
    previousFocus = D.activeElement;
    if (!opts.preserve) resetState(opts);
    active=true; over=false; paused=false;
    addedBodyClass=!D.body.classList.contains('glx-zombies-active');
    D.body.classList.add('glx-zombies-active');
    show(refs.over,false); show(refs.pauseOverlay,false);
    touchEnabled=opts.touchControls !== false;
    controllerEnabled=opts.controller !== false;
    if (opts.touch !== undefined) inputMode=opts.touch?'touch':'keyboard';
    renderAll();
    renderRound(opts.animate !== false);
    startController();
    emit('start',{source:opts.source || 'api',lobby:false,round:S.round,points:S.points});
    return true;
  }
  function exit(opts) {
    opts=opts || {};
    if (!active) return false;
    releaseControls();
    active=false; over=false; paused=false;
    clearAllTimers(); stopController();
    prompt=null;
    if (addedBodyClass || D.body.classList.contains('glx-zombies-active')) D.body.classList.remove('glx-zombies-active');
    addedBodyClass=false;
    root.className='';
    show(refs.over,false); show(refs.pauseOverlay,false); show(refs.promptWrap,false);
    clearEffects();
    S.powers=Object.create(null);
    Object.keys(refs.power).forEach(function(k){show(refs.power[k].el,false);});
    try {
      if (!opts.keepUrl && W.history && W.history.replaceState && W.location && /[?&]zombies=1(?:&|$)/.test(W.location.search)) {
        var q=new URLSearchParams(W.location.search); q.delete('zombies');
        W.history.replaceState(W.history.state,'',W.location.pathname+(q.toString()?'?'+q.toString():'')+(W.location.hash || ''));
      }
    } catch (_) {}
    if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
      try { previousFocus.focus({preventScroll:true}); } catch (_) {}
    }
    emit('exit',{reason:opts.reason || 'exit',round:S.round,points:S.points});
    return true;
  }
  function mainMenu() {
    var ev=emit('main-menu',{round:S.round});
    if (!ev.defaultPrevented) exit({reason:'main-menu'});
  }
  function replay() {
    if (!active) return enter({source:'replay'});
    var player=S.player;
    releaseControls(); clearAllTimers(); clearEffects();
    over=false; paused=false;
    resetState({playerName:player});
    show(refs.over,false); show(refs.pauseOverlay,false);
    renderAll(); renderRound(true);
    safe(function(){ if(D.activeElement && D.activeElement.blur) D.activeElement.blur(); });
    emit('replay',{round:1,points:S.points});
    return true;
  }
  function clearEffects() {
    if (!root) return;
    pool.forEach(function(p){p.el.className='gz-pop';});
    ['roundflash','hitflash','banner','round','marker'].forEach(function(k){
      if (k==='round') refs[k].className='gz-round';
      else if (k==='hitflash') refs[k].className='gz-hitflash';
      else if (k==='roundflash') refs[k].className='gz-roundflash';
      else refs[k].className='gz-'+k;
    });
  }
  function resetState(opts) {
    opts=opts || {};
    S=defaults(); prompt=null;
    if (opts.playerName) S.player=String(opts.playerName);
    if (opts.round !== undefined) S.round=Math.max(1,Math.floor(num(opts.round,1)));
    if (opts.points !== undefined) S.points=Math.max(0,Math.round(num(opts.points,500)));
    S.stats.totalPoints=S.points;
    if (Array.isArray(opts.loadout) && opts.loadout.length) S.weapons=opts.loadout.slice(0,2).map(function(g){return normalizeGun(g);});
    if (root) {
      clearEffects(); setReloading(false);
      Object.keys(powerTimers).forEach(function(k){W.clearTimeout(powerTimers[k]);delete powerTimers[k];});
      Object.keys(refs.power).forEach(function(k){show(refs.power[k].el,false);});
      PERK_IDS.forEach(function(k){cls(refs.perk[k],'gz-owned',false);});
      cls(refs.perks,'gz-has',false);
      if(active){renderAll();renderRound(opts.animate!==false);}
    }
  }
  function renderAll() {
    text(refs.points,fmt(S.points)); text(refs.player,S.player);
    text(refs.remaining,S.remaining === null ? '' : fmt(S.remaining)+' undead left');
    show(refs.remaining,S.remaining!==null);
    renderWeapon(); renderHealth(); renderInput();
  }
  function setRound(n,opts) {
    opts=opts||{};
    var next=Math.max(1,Math.floor(num(n,1)));
    if (!root) { S.round=next; return; }
    if (opts.remaining!==undefined) setRemaining(opts.remaining);
    if (next===S.round && !opts.force) return;
    S.round=next; renderRound(opts.animate!==false);
  }
  function setRemaining(n) {
    S.remaining=n===null?null:Math.max(0,Math.floor(num(n,0)));
    if(root){text(refs.remaining,S.remaining===null?'':fmt(S.remaining)+' undead left');show(refs.remaining,S.remaining!==null);}
  }
  function setWeapon(w,clip,reserve,opts) {
    opts=opts||{};
    var id=gunId(w);
    var index=-1;
    for(var i=0;i<S.weapons.length;i++)if(S.weapons[i].id===id){index=i;break;}
    var obj=w && typeof w==='object'?Object.assign({},w):{id:id};
    Object.keys(opts).forEach(function(k){obj[k]=opts[k];});
    if(clip!==undefined)obj.clip=clip;
    if(reserve!==undefined)obj.reserve=reserve;
    if(index<0){
      index=S.weapons.length<2?S.weapons.length:S.index;
      S.weapons[index]=normalizeGun(obj);
    }else S.weapons[index]=normalizeGun(obj,S.weapons[index]);
    if(S.index!==index && S.reloading)setReloading(false);
    S.index=index;
    if(root)renderWeapon();
    if(obj.reloading!==undefined)setReloading(!!obj.reloading,obj.reloadMs);
  }
  function setLoadout(guns,index) {
    if(!Array.isArray(guns))return;
    S.weapons=guns.slice(0,2).map(function(g){return normalizeGun(g);});
    S.index=clamp(Math.floor(num(index,0)),0,Math.max(0,S.weapons.length-1));
    setReloading(false);
    if(root)renderWeapon();
  }
  function setReloading(on,durationMs) {
    on=!!on;
    if(!root){S.reloading=on;return;}
    if(on===S.reloading)return;
    S.reloading=on;cancel('reload');
    refs.reloadFill.classList.remove('gz-fill-a','gz-fill-b');
    if(on){
      var g=current(),duration=Math.max(1,num(durationMs,g?g.reloadMs:1600));
      refs.reloadFill.style.setProperty('--gz-duration',duration+'ms');
      anim(refs.reloadFill,'fill');
      later('reload',function(){setReloading(false);},duration);
    }
    renderWeapon();
  }
  function setPoints(total) {
    var n=Math.max(0,Math.round(num(total,S.points)));
    if(n===S.points)return S.points;
    S.points=n;
    if(root){text(refs.points,fmt(n));if(prompt)renderPrompt();}
    return n;
  }
  function addPoints(delta,reason) {
    var r=String(reason||'').toLowerCase();
    if((delta===undefined||delta===null)&&SCORES[r])delta=SCORES[r];
    var d=Math.round(num(delta,0));
    if(!d)return S.points;
    var before=S.points;
    setPoints(before+d);
    d=S.points-before;
    if(d>0)S.stats.totalPoints+=d;
    if(r==='kill'||r==='headshot')S.stats.kills++;
    if(r==='headshot')S.stats.headshots++;
    if(root&&d){
      var p=pool[poolIndex],offset=poolIndex%3;
      poolIndex=(poolIndex+1)%pool.length;
      text(p.value,(d>0?'+':'')+fmt(d));
      text(p.label,r==='headshot'?'HEADSHOT':'');
      cls(p.el,'gz-head',r==='headshot');cls(p.el,'gz-spend',d<0);
      p.el.style.bottom=(offset*23)+'px';
      anim(p.el,'pop');
    }
    return S.points;
  }
  function setPerks(list) {
    var next=[];
    (Array.isArray(list)?list:[]).forEach(function(v){var id=perkId(v);if(id&&next.indexOf(id)<0)next.push(id);});
    var old=S.perks;S.perks=next;
    if(!root)return;
    PERK_IDS.forEach(function(id){
      var owned=next.indexOf(id)>=0;
      cls(refs.perk[id],'gz-owned',owned);
      if(owned&&old.indexOf(id)<0)anim(refs.perk[id],'perk');
    });
    cls(refs.perks,'gz-has',next.length>0);
  }
  function setPrompt(c) {
    var next=normalizePrompt(c);
    if(next&&prompt){
      var same=next.type===prompt.type&&next.id===prompt.id&&next.state===prompt.state&&next.hold===prompt.hold&&next.cost===prompt.cost&&next.perk===prompt.perk;
      if(!same)endHold();
    }else if(hold)endHold();
    prompt=next;
    if(root){
      renderPrompt();
      if(next&&next.progress!==undefined)setBarrierProgress(next.progress);
      else if(!hold && next && !next.manual) {
        refs.barrierFill.classList.remove('gz-fill-a','gz-fill-b');
        refs.barrierFill.style.transform='scaleX(0)';
      }
    }
  }
  function setHealth(hp,maxHp) {
    var before=S.hp;
    if(maxHp!==undefined)S.maxHp=Math.max(1,num(maxHp,S.maxHp));
    S.hp=clamp(num(hp,S.hp),0,S.maxHp);
    if(root){
      renderHealth();
      if(S.hp<before)anim(refs.hitflash,'flash');
    }
  }
  function triggerHitmarker(headshot) {
    if(!root||!active)return;
    cls(refs.marker,'gz-head',!!headshot);
    anim(refs.marker,'hit');
  }
  function setPowerup(type,seconds) {
    var name=String(type||'').toUpperCase().replace(/_/g,' ');
    if(name==='INSTA KILL'||name==='INSTAKILL')name='INSTA-KILL';
    if(!POWERS[name])return false;
    if(powerTimers[name]){W.clearTimeout(powerTimers[name]);delete powerTimers[name];}
    var duration=num(seconds,0);
    if(duration<=0){
      delete S.powers[name];
      if(root)show(refs.power[name].el,false);
      return true;
    }
    var end=Date.now()+duration*1000;
    S.powers[name]=end;
    function tick(){
      var left=Math.max(0,Math.ceil((end-Date.now())/1000));
      if(!left){setPowerup(name,0);return;}
      if(root){show(refs.power[name].el,true);text(refs.power[name].count,left+'s');}
      powerTimers[name]=W.setTimeout(tick,Math.min(1000,Math.max(1,end-Date.now())));
    }
    tick();return true;
  }
  function timeText(seconds) {
    var n=Math.max(0,Math.floor(num(seconds,0))),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;
    return (h?String(h)+':':'')+(m<10&&h?'0':'')+m+':'+(s<10?'0':'')+s;
  }
  function first(o,keys,fallback) {
    for(var i=0;i<keys.length;i++)if(o[keys[i]]!==undefined)return o[keys[i]];
    return fallback;
  }
  function unlockPointer() {
    try{if(D.pointerLockElement&&D.exitPointerLock)D.exitPointerLock();}catch(_){}
  }
  function showGameOver(stats) {
    stats=stats||{};
    if(!active)enter({source:'scoreboard',preserve:true});
    if(!root)return;
    releaseControls();stopDemo();unlockPointer();
    over=true;paused=false;
    cls(root,'gz-modal',true);
    var rounds=Math.max(0,Math.floor(num(first(stats,['roundsSurvived','rounds','round'],S.round),S.round)));
    text(refs.overSub,'You Survived '+rounds+' '+(rounds===1?'Round':'Rounds'));
    var time=first(stats,['timeSurvived','time','seconds'],(Date.now()-S.startedAt)/1000);
    var values=[
      fmt(rounds),fmt(first(stats,['totalKills','kills'],S.stats.kills)),
      fmt(first(stats,['headshots'],S.stats.headshots)),
      fmt(first(stats,['totalPoints','points','score'],S.stats.totalPoints)),
      fmt(first(stats,['doorsOpened','doors'],S.stats.doors)),
      fmt(first(stats,['mysteryBoxRolls','mysteryRolls'],S.stats.mysteryRolls)),
      fmt(first(stats,['packAPunches','upgrades'],S.stats.packAPunches)),
      typeof time==='string'&&!/^\d+(\.\d+)?$/.test(time)?time:timeText(time)
    ];
    refs.statValues.forEach(function(el,i){text(el,values[i]);});
    show(refs.pauseOverlay,false);show(refs.over,true);renderPrompt();
    refs.replay.focus({preventScroll:true});
  }
  function hideGameOver() {
    if(!root)return;
    over=false;show(refs.over,false);renderInput();
    if(root.contains(D.activeElement))D.activeElement.blur();
  }
  function setPaused(on) {
    on=!!on;
    if(!active||over||paused===on)return;
    releaseControls();paused=on;
    show(refs.pauseOverlay,on);renderInput();
    if(on){unlockPointer();refs.resume.focus({preventScroll:true});}
    else if(root.contains(D.activeElement))D.activeElement.blur();
    emit('pause',{paused:on});
  }

  function stopDemo(){demoTimers.forEach(function(t){W.clearTimeout(t);});demoTimers=[];}
  function demo() {
    stopDemo();
    if(!active)enter({source:'demo'});
    else{resetState();over=false;paused=false;show(refs.over,false);show(refs.pauseOverlay,false);renderAll();renderRound(true);}
    var steps=[
      [1000,function(){setRound(2);addPoints(10,'hit');triggerHitmarker(false);}],
      [1800,function(){setRound(3);addPoints(60,'kill');}],
      [2600,function(){setRound(4);addPoints(100,'headshot');triggerHitmarker(true);}],
      [3400,function(){setRound(5);setPrompt({type:'barrier'});setBarrierProgress(.5);}],
      [4600,function(){setRound(6);setPrompt({type:'door'});}],
      [5700,function(){setPoints(300);setPrompt({type:'door'});}],
      [6800,function(){setPoints(6500);setPrompt({type:'mystery',state:'rolling',weapon:212});}],
      [7500,function(){setPrompt({type:'mystery',state:'rolling',weapon:213});}],
      [8200,function(){addPoints(-950,'purchase');setPrompt({type:'mystery',state:'offer',weapon:213});}],
      [9300,function(){requestSwap(1);setPrompt({type:'pap'});}],
      [10400,function(){addPoints(-5000,'purchase');setWeapon(213,5,60,{upgraded:true,mag:5});setPerks(['juggernaut','sleight']);setHealth(200,200);}],
      [11500,function(){setPerks(PERK_IDS.slice());setPowerup('INSTA-KILL',10);setPowerup('DOUBLE POINTS',10);setPrompt({type:'perk',perk:'doubletap'});}],
      [12600,function(){setWeapon(213,1,60);setHealth(65,200);setPrompt({type:'wall',weapon:212});}],
      [13600,function(){setWeapon(213,0,60);}],
      [14300,function(){requestReload();}],
      [16900,function(){setWeapon(213,5,55);setPrompt(null);setRound(12);setPowerup('MAX AMMO',3);}],
      [18300,function(){showGameOver({roundsSurvived:12,totalKills:86,headshots:24,totalPoints:12450,doorsOpened:4,mysteryBoxRolls:3,packAPunches:1,timeSurvived:742});}]
    ];
    steps.forEach(function(s){demoTimers.push(W.setTimeout(s[0]===undefined?function(){}:s[1],s[0]));});
    return true;
  }

  function modalButtons() {
    if(over)return[refs.replay,refs.menu];
    if(paused)return[refs.resume,refs.leave];
    return[];
  }
  function moveFocus(delta) {
    var list=modalButtons();if(!list.length)return;
    var i=list.indexOf(D.activeElement);
    list[(i+delta+list.length)%list.length].focus({preventScroll:true});
  }
  function onKey(e) {
    if(!lobby && W.__glxZombies && W.__glxZombies.active)return;
    if(lobby){
      var lb=byId('glxZombiesLobby');
      if(lb&&(e.type==='keydown')){
        if(D.activeElement===lb&&(e.key==='Enter'||e.key===' ')){
          e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)lb.click();return;
        }
        var cards=Array.prototype.slice.call(D.querySelectorAll('.lobby .row .card'));
        if(D.activeElement===lb&&/^Arrow/.test(e.key)){
          e.preventDefault();e.stopImmediatePropagation();
          var target=(e.key==='ArrowLeft'||e.key==='ArrowUp')?cards[cards.length-1]:cards[0];
          if(target)target.focus();return;
        }
        if(((e.key==='ArrowRight'||e.key==='ArrowDown')&&D.activeElement===cards[cards.length-1]) ||
           ((e.key==='ArrowLeft'||e.key==='ArrowUp')&&D.activeElement===cards[0])){
          e.preventDefault();e.stopImmediatePropagation();lb.focus();return;
        }
      }
      return;
    }
    if(!active)return;
    var code=e.code||e.key,down=e.type==='keydown',handled=false;
    if(down)setInput('keyboard');
    if(over||paused){
      if(down&&(code==='ArrowLeft'||code==='ArrowUp'||code==='ArrowRight'||code==='ArrowDown'||code==='Tab')){
        moveFocus(code==='ArrowLeft'||code==='ArrowUp'||(code==='Tab'&&e.shiftKey)?-1:1);handled=true;
      }else if(down&&(code==='Enter'||code==='Space')){
        if(!e.repeat){var list=modalButtons();(list.indexOf(D.activeElement)>=0?D.activeElement:list[0]).click();}handled=true;
      }else if(code==='Escape'||code==='KeyP'){
        if(down&&!e.repeat&&paused)setPaused(false);handled=true;
      }else handled=true;
    }else if(code==='KeyE'||code==='KeyF'){
      if(prompt){
        handled=true;
        if(down&&!e.repeat){if(prompt.hold)beginHold('keyboard');else interact('keyboard');}
        if(!down)endHold('keyboard');
      }
    }else if(code==='KeyR'){
      handled=true;if(down&&!e.repeat)requestReload();
    }else if(code==='KeyQ'){
      handled=true;if(down&&!e.repeat)requestSwap();
    }else if(code==='Digit1'||code==='Digit2'){
      handled=true;if(down&&!e.repeat)requestSwap(code==='Digit1'?0:1);
    }else if(code==='Escape'||code==='KeyP'){
      handled=true;if(down&&!e.repeat)setPaused(true);
    }
    if(handled){e.preventDefault();e.stopImmediatePropagation();}
  }

  function pads(){return safe(function(){return W.navigator.getGamepads?Array.prototype.slice.call(W.navigator.getGamepads()||[]):[];},[]);}
  function controllerButton(index,down) {
    setInput('controller');
    if(over||paused){
      if(!down)return;
      if(index===14||index===12)moveFocus(-1);
      else if(index===15||index===13)moveFocus(1);
      else if(index===0){var list=modalButtons();(list.indexOf(D.activeElement)>=0?D.activeElement:list[0]).click();}
      else if((index===1||index===9)&&paused)setPaused(false);
      return;
    }
    if(index===2){
      if(down){if(prompt){if(prompt.hold)beginHold('controller');else interact('controller');}else requestReload();}
      else endHold('controller');
    }else if(index===3||index===5){if(down)requestSwap();}
    else if(index===1){if(down)requestReload();}
    else if(index===9){if(down)setPaused(true);}
    else if(index===0){if(down)emit('jump',{pressed:true});}
    else if(index===7)setFire(down);
  }
  function pollController() {
    if(!active||!controllerEnabled)return;
    var list=pads(),p=null;
    for(var i=0;i<list.length;i++)if(list[i]&&list[i].connected!==false){p=list[i];break;}
    if(!p){stopController();return;}
    for(var b=0;b<p.buttons.length;b++){
      var v=!!(p.buttons[b]&&(p.buttons[b].pressed||p.buttons[b].value>.5));
      if(v!==!!padPrev[b]){padPrev[b]=v;controllerButton(b,v);}
    }
  }
  function startController() {
    if(!controllerEnabled||padTimer||!active)return;
    var connected=pads().filter(function(p){return p&&p.connected!==false;});
    if(!connected.length)return;
    padPrev=Array.prototype.map.call(connected[0].buttons||[],function(b){return !!(b&&b.pressed);});
    padTimer=W.setInterval(pollController,50);
  }
  function stopController(){if(padTimer){W.clearInterval(padTimer);padTimer=null;}padPrev=[];}

  function readNativeWeapons() {
    return safe(function(){
      var defs=typeof GUN!=='undefined'?GUN:W.GUN;
      var mags=W.gunMag||(typeof gunMag!=='undefined'?gunMag:null);
      if(!defs||!mags)return null;
      var reserve=safe(function(){return typeof ammoCount==='function'?ammoCount():0;},0);
      var selected=safe(function(){return typeof selId!=='undefined'?Number(selId):212;},212);
      return {weapons:[212,213].map(function(id){
        var g=defs[id]||GUNS[id];
        return {id:id,name:nativeName(id),clip:num(mags[id],0),reserve:reserve,mag:g.mag||GUNS[id].mag,reloadMs:(g.rl||GUNS[id].reloadMs/1000)*1000};
      }),activeIndex:selected===213?1:0,reloading:!!safe(function(){return W.__pmag1359&&W.__pmag1359.ph&&W.__pmag1359.ph!=='idle';},false)};
    },null);
  }
  function syncNativeWeapons() {
    var data=readNativeWeapons();if(!data)return false;
    data.weapons.forEach(function(g){
      var old=S.weapons.filter(function(w){return w.id===g.id;})[0];
      if(old)g.upgraded=old.upgraded;
    });
    setLoadout(data.weapons,data.activeIndex);
    var el=byId('ammoHud');
    if(el&&/^Reloading/.test(el.textContent||'')){var g=current();setReloading(true,g.reloadMs);}
    return true;
  }

  var api={
    version:'1.0.0',enter:enter,exit:exit,isActive:function(){return active;},
    setRound:setRound,setWeapon:setWeapon,setLoadout:setLoadout,setReloading:setReloading,
    setPoints:setPoints,addPoints:addPoints,setPerks:setPerks,setPrompt:setPrompt,
    setBarrierProgress:setBarrierProgress,setHealth:setHealth,triggerHitmarker:triggerHitmarker,
    setPowerup:setPowerup,showGameOver:showGameOver,hideGameOver:hideGameOver,demo:demo,
    stopDemo:stopDemo,setRemaining:setRemaining,setPaused:setPaused,setInputMode:setInput,
    controllerButton:controllerButton,readNativeWeapons:readNativeWeapons,syncNativeWeapons:syncNativeWeapons,
    interact:interact,swapWeapon:requestSwap,reload:requestReload,
    guns:GUNS,perks:PERKS,scores:SCORES,
    getState:function(){return JSON.parse(JSON.stringify({active:active,over:over,paused:paused,round:S.round,points:S.points,hp:S.hp,maxHp:S.maxHp,perks:S.perks,weapons:S.weapons,activeIndex:S.index,reloading:S.reloading,prompt:prompt?{type:prompt.type,label:prompt.label,cost:prompt.cost,state:prompt.state}:null}));}
  };
  function init() {
    if(initialized||!D.body)return;
    initialized=true;
    mountMenus();
    W.addEventListener('keydown',onKey,true);
    W.addEventListener('keyup',onKey,true);
    W.addEventListener('pointerdown',function(e){if(active&&e.pointerType==='touch')setInput('touch');},true);
    W.addEventListener('gamepadconnected',function(){if(active)startController();});
    W.addEventListener('blur',function(){if(active)releaseControls();});
    if(!lobby&&params.get('zombies')==='1')enter({source:'url'});
  }
  S=defaults();
  W.__zombiesUI=api;
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
  if(!lobby)W.addEventListener('load',function(){if(initialized)mountMenus();},{once:true});
})(window);
