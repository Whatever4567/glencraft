/* ===================== GLX-GTA1524 (v1.2.222): GlenTheftAuto, a second game on the Glencraft engine =====================
   Game-select screen, then an original GlenTheftAuto menu, then a smooth (non-voxel) free-roam
   city from world/gta-clyde-glasgow.bin.gz (© OpenStreetMap contributors, ODbL; elevation:
   AWS Terrain Tiles). 4 m cells along the Clyde from Clydebank to Glasgow city centre
   (Broomielaw, George Square and the core grid). Nearby buildings/roads are meshed in
   tiles so a phone can drive the whole map; far terrain is a coarser heightfield.
   One car, Glencraft player on foot, no missions. Own play and pause menus, with a
   switch back to Glencraft (and a switch to GlenTheftAuto on Glencraft's pause).
   v1.2.218: RT accelerates, LT brakes or reverses, left stick steers (W/S + A/D or
   arrows on a keyboard; on-screen Accel / Brake on a phone). Early-beta jetpack is
   given at the start: A/RT or Space / jump up, LT or C / Down down, left stick moves.
   J or the Jetpack button toggles it. Off: window.__noGTA1524 = 1, or
   window.__noGtaJetpack = 1 (or ?nojetpack) for the jetpack only.
   v1.2.219: Clydebank–Glasgow streets get procedural sandstone facades, shop
   fronts, roofs and chimneys, road kerbs, pavements and markings, and instanced
   lamps, bins, bus stops, traffic lights, railings, trees and parked cars in the
   near tiles. Roads read as neutral grey tarmac and pavements, and the sky is a brighter overcast. Fog is lighter so the town stays readable from a jetpack. The OSM
   layout in world/gta-clyde-glasgow.bin.gz is unchanged. Off: window.__noGtaDetail = 1
   (or ?nogtadetail).
   v1.2.221: The GlenTheftAuto pause keeps its own look (city map, Resume,
   Switch to Glencraft, Quit to menu) and adds the useful settings from
   Glencraft — look and controller sensitivity, touch look speed, head
   bobbing, sound and music volume, field of view, and Phone / 4K graphics —
   styled as GTA controls, wired to the same SET / saveSet / applySet /
   chooseQuality logic. Soundtrack packs, world save, reset, teleport and
   other Glencraft-only world options stay off this menu. A gamepad can
   move through it and close it. Off: window.__noGTA1524 = 1.
   v1.2.222: buildings are the real OSM footprints from world/gta-buildings.bin.gz (exact
   outlines and courtyards, real heights from height= / building:levels, gabled / hipped
   roofs on simple plans) on one shared, per-building tinted facade kit. Collision uses the
   same footprints. Off: window.__noGtaSculpt = 1 (or ?nogtasculpt).
   Stats / helpers: window.__gta1524. */
(function (W) {
  if (W.__noGTA1524) return;
  if (W.__gta1524 && W.__gta1524._installed) return;
  const CELL = 4;
  const LOAD = [
    'assets/gta/load-01.jpg',
    'assets/gta/load-02.jpg',
    'assets/gta/load-03.jpg',
    'assets/gta/load-04.jpg'
  ];
  const G = {
    _installed: 1, on: 1, active: 0, choice: null, ready: 0, inCar: 0,
    source: 'world/gta-clyde-glasgow.bin.gz', places: [], spawn: null, err: null,
    car: { x: 0, y: 0, z: 0, yaw: 0, speed: 0, steer: 0 }, lockCam: null,
    nBuild: 0, nRoad: 0, nTree: 0,
    jetpack: { has: 0, on: 0 },
    padUI: { accel: 0, brake: 0, up: 0, down: 0 }
  };
  W.__gta1524 = G;

  const qs = new URLSearchParams((W.location && W.location.search) || '');
  const autoGta = qs.get('gta') === '1' || qs.get('gta') === 'true';
  if (qs.get('nojetpack') === '1' || qs.get('nojetpack') === 'true') W.__noGtaJetpack = 1;
  if (qs.get('nogtadetail') === '1' || qs.get('nogtadetail') === 'true') W.__noGtaDetail = 1;
  if (qs.get('nogtasculpt') === '1' || qs.get('nogtasculpt') === 'true') W.__noGtaSculpt = 1;

  function $(id) { return document.getElementById(id); }
  function readyTHREE() { return typeof THREE !== 'undefined' && typeof scene !== 'undefined' && scene; }

  const style = document.createElement('style');
  style.id = 'gta1524-css';
  style.textContent = [
    '#scr-pick,#scr-gta,#scr-gta-load{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;z-index:5;overflow:auto}',
    '#scr-pick.on,#scr-gta.on,#scr-gta-load.on{display:flex}',
    '#scr-pick{background:radial-gradient(120% 90% at 50% 30%,#1a2838 0%,#07090d 72%);padding:24px 16px}',
    '#scr-gta{background:radial-gradient(90% 80% at 50% 20%,#2a3a4a 0%,#0a0c10 70%);padding:20px 16px}',
    '#scr-gta-load{background:#05060a;padding:0}',
    '.gtaPickRow{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;align-items:stretch;width:min(560px,94vw)}',
    '.gtaCard{appearance:none;border:2px solid rgba(255,220,160,.28);background:rgba(8,12,18,.82);color:#f4efe6;border-radius:12px;padding:10px 12px 12px;width:min(250px,90vw);min-height:48px;cursor:pointer;text-align:center;font:inherit;display:flex;flex-direction:column;align-items:center;gap:6px;box-shadow:0 8px 18px rgba(0,0,0,.4)}',
    '.gtaCard:hover,.gtaCard:focus,.gtaCard.focus,.gtaCard:focus-visible{border-color:#e8c56a;outline:2px solid var(--acc,#e8c56a);outline-offset:2px}',
    '.gtaCard img{width:auto;height:64px;max-width:100%;object-fit:contain;border-radius:6px;display:block}',
    '.gtaCard b{font-size:clamp(15px,2.2vw,18px);letter-spacing:.06em;text-transform:uppercase}',
    '.gtaCard small{opacity:.8;font-size:12px;letter-spacing:.04em}',
    '@media (orientation:portrait),(max-width:700px){.gtaPickRow{flex-direction:column;align-items:stretch;width:min(420px,94vw)}.gtaCard{width:100%;flex-direction:row;text-align:left;padding:12px 14px;gap:12px;min-height:64px}.gtaCard img{height:52px;width:52px;object-fit:cover;flex:0 0 52px}}',
    'html:has(#scr-pick.on) #glenRotate,html:has(#scr-gta.on) #glenRotate,html:has(#scr-gta-load.on) #glenRotate{display:none!important;pointer-events:none!important}',
    '.gtaTitle{font:900 clamp(18px,2.2vw,24px)/1.2 system-ui,sans-serif;color:#f3ead0;letter-spacing:.18em;text-transform:uppercase;margin:0 0 16px}',
    'html.noGTA1524 #scr-pick{display:none!important;opacity:0!important}',
    '#scr-gta .gtaLogo{width:min(720px,92vw);height:auto;margin:0 0 28px;filter:drop-shadow(0 10px 18px rgba(0,0,0,.55))}',
    '.gtaMenuCol{display:flex;flex-direction:column;gap:12px;width:min(420px,86vw)}',
    '.gtaBtn{appearance:none;border:1px solid rgba(255,220,160,.35);background:linear-gradient(180deg,#3a2a14,#1a1208);color:#f6e6c0;font:800 20px/1.2 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;padding:16px 18px;border-radius:10px;cursor:pointer}',
    '.gtaBtn:hover,.gtaBtn:focus{border-color:#f0d078;color:#fff6d8}',
    '.gtaBtn.back{background:transparent;border-color:rgba(255,255,255,.2);color:#d8d0c4;font-weight:600;letter-spacing:.08em}',
    '.gtaAttr{margin-top:22px;color:#9aa3ad;font:12px/1.4 system-ui,sans-serif;opacity:.85;text-align:center}',
    '#gtaLoadImg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#05060a}',
    '#gtaLoadBarWrap{position:absolute;left:8%;right:8%;bottom:11%;height:8px;background:rgba(0,0,0,.55);border:1px solid rgba(255,220,160,.35);border-radius:6px;overflow:hidden}',
    '#gtaLoadBar{display:block;height:100%;width:8%;background:linear-gradient(90deg,#c9a44a,#f3e0a0)}',
    '#gtaLoadTip{position:absolute;left:8%;bottom:14.5%;color:#f3ead0;font:700 14px/1.3 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-shadow:0 2px 8px #000}',
    '#gtaHud{display:none;position:fixed;left:12px;bottom:12px;z-index:40;color:#f3ead0;font:600 13px/1.35 system-ui,sans-serif;text-shadow:0 2px 6px #000;pointer-events:none}',
    'body.gta1524 #gtaHud{display:block}',
    'body.gta1524 #hotbar,body.gta1524 #hpRow,body.gta1524 #hearts,body.gta1524 #foodBar,body.gta1524 #xpBar,body.gta1524 #debug,body.gta1524 #itemName{display:none !important;visibility:hidden !important}',
    'body.gta1524 #pause,body.gta1524 #pause.ovl{display:none !important;visibility:hidden !important;opacity:0 !important;pointer-events:none !important}',
    '#pause.titleMode #gtaSwitchFromGlen{display:none !important}',
    '#gtaHud{left:12px;bottom:176px}',
    '#gtaMini{display:none;position:fixed;left:12px;bottom:12px;z-index:45;width:148px;height:148px;box-sizing:border-box;border:2px solid rgba(232,197,106,.85);border-radius:6px;overflow:hidden;background:#0a1210;box-shadow:0 8px 22px rgba(0,0,0,.55)}',
    'body.gta1524 #gtaMini{display:block}',
    'body.gta1524.gtaPaused #gtaMini{display:none}',
    '#gtaMini canvas,#gtaMiniCanvas{display:block!important;position:absolute!important;inset:auto!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important}',
    '#gtaPause{display:none;position:fixed;inset:0;z-index:200;flex-direction:column;align-items:center;justify-content:flex-start;padding:18px 16px 24px;box-sizing:border-box;background:radial-gradient(90% 80% at 50% 10%,#2a3a4a 0%,#0a0c10 72%);overflow:auto}',
    '#gtaPause.on{display:flex}',
    '#gtaPause .gtaPauseLogo{flex:0 0 auto;width:min(280px,46vw);height:auto;margin:4px 0 8px;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5))}',
    '#gtaPause .gtaTitle{margin-bottom:10px}',
    '#gtaMapWrap{position:relative;flex:0 0 auto;width:min(860px,92vw);height:min(48vh,420px);background:#0a1210;border:1px solid rgba(232,197,106,.4);border-radius:8px;overflow:hidden;touch-action:none;cursor:grab}',
    '#gtaMapWrap canvas,#gtaMapCanvas{display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important}',
    '#gtaMapTools{display:flex;flex:0 0 auto;gap:8px;margin:8px 0 12px}',
    '#gtaMapTools .gtaBtn{padding:8px 14px;font-size:16px;letter-spacing:.08em}',
    '#gtaPause .gtaMenuCol{flex:0 0 auto;width:min(420px,86vw)}',
    '#gtaSet{flex:0 0 auto;width:min(520px,92vw);margin:14px 0 8px;display:flex;flex-direction:column;gap:10px}',
    '#gtaSetTabs{display:flex;gap:8px;flex-wrap:wrap}',
    '#gtaSetTabs .gtaBtn{flex:1;padding:10px 12px;font-size:14px;letter-spacing:.08em;min-height:44px}',
    '#gtaSetTabs .gtaBtn.on{border-color:#f0d078;background:linear-gradient(180deg,#5a3e1a,#2a1a0c);color:#fff6d8}',
    '.gtaSetPane{display:none;flex-direction:column;gap:8px}',
    '.gtaSetPane.on{display:flex}',
    '.gtaSetRow{display:flex;flex-direction:column;gap:4px;color:#f3ead0;font:600 14px/1.3 system-ui,sans-serif}',
    '.gtaSetRow>span{display:flex;justify-content:space-between;align-items:baseline;letter-spacing:.06em;text-transform:uppercase}',
    '.gtaSetRow b{font-weight:800;color:#f0d078}',
    '.gtaSetRow input[type=range]{width:100%;min-height:44px;accent-color:#e8c56a}',
    '.gtaSeg{display:flex;flex-wrap:wrap;gap:8px}',
    '.gtaSeg .gtaBtn{padding:10px 12px;font-size:14px;letter-spacing:.08em;min-height:44px;min-width:64px}',
    '.gtaSeg .gtaBtn.on{border-color:#f0d078;background:linear-gradient(180deg,#5a3e1a,#2a1a0c);color:#fff6d8}',
    '.gtaHint{margin:6px 0 0;color:#c8c0b4;font:13px/1.45 system-ui,sans-serif;text-align:center;max-width:520px}',
    '#gtaPause .gtaBtn.focus{outline:2px solid #f0d078;outline-offset:2px;border-color:#f0d078}',
    '.gtaSetRow.focus{outline:2px solid #f0d078;outline-offset:2px;border-radius:8px}',
    '#gtaPad{display:none;position:fixed;right:10px;bottom:16px;z-index:50;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none}',
    'body.gta1524 #gtaPad.show{display:flex;pointer-events:auto}',
    '.gtaPadBtn{appearance:none;min-width:74px;min-height:52px;padding:8px 12px;border-radius:12px;border:1px solid rgba(232,197,106,.7);background:rgba(12,14,18,.72);color:#f3ead0;font:800 13px/1.15 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;pointer-events:auto;-webkit-user-select:none;user-select:none;touch-action:none}',
    '.gtaPadBtn:active,.gtaPadBtn.held{background:rgba(232,197,106,.35);color:#fff6d8}',
    '.gtaPadBtn.jpToggle{min-width:92px;background:rgba(20,40,28,.78)}',
    '.gtaPadBtn.jpToggle.on{border-color:#8fd89a}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(style);

  function injectGtaScreens() {
    const menu = $('menu');
    if (!menu) return;
    if (!$('scr-gta')) {
      const gta = document.createElement('div');
      gta.id = 'scr-gta'; gta.className = 'scr'; gta.setAttribute('data-testid', 'gta-menu-screen');
      gta.innerHTML = '<img class="gtaLogo" alt="GlenTheftAuto" src="assets/gta/logo-wide.jpg">' +
        '<div class="gtaMenuCol">' +
        '<button type="button" class="gtaBtn" id="gtaStart" data-testid="gta-start">Play</button>' +
        '<button type="button" class="gtaBtn back" id="gtaBack" data-testid="gta-back">Back to games</button>' +
        '</div>' +
        '<div class="gtaAttr">An original city on the Glencraft engine. No missions — just the streets of Clydebank and Glasgow.</div>';
      menu.appendChild(gta);
    }
    if (!$('scr-gta-load')) {
      const load = document.createElement('div');
      load.id = 'scr-gta-load'; load.className = 'scr'; load.setAttribute('data-testid', 'gta-loading-screen');
      load.innerHTML = '<img id="gtaLoadImg" alt="" src="assets/gta/load-01.jpg">' +
        '<div id="gtaLoadTip">Loading Clydebank</div>' +
        '<div id="gtaLoadBarWrap"><i id="gtaLoadBar"></i></div>';
      menu.appendChild(load);
    }
    if (!$('gtaHud')) {
      const hud = document.createElement('div');
      hud.id = 'gtaHud';
      hud.innerHTML = '<div id="gtaHudPlace">Clydebank</div><div id="gtaHudHint">WASD move · F or Y enter car · J jetpack · mouse look</div>';
      document.body.appendChild(hud);
      injectTouchDrive();
    }
  }

  function holdBtn(el, setter) {
    if (!el) return;
    const down = ev => { try { ev.preventDefault(); ev.stopPropagation(); } catch (_) {} setter(1); el.classList.add('held'); };
    const up = ev => { try { ev.preventDefault(); ev.stopPropagation(); } catch (_) {} setter(0); el.classList.remove('held'); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', ev => { if (el.classList.contains('held')) up(ev); });
  }

  function injectTouchDrive() {
    if ($('gtaPad')) return;
    const d = document.createElement('div');
    d.id = 'gtaPad';
    d.innerHTML = '<button type="button" class="gtaPadBtn" data-gta="car" id="gtaAccel">Accel</button>' +
      '<button type="button" class="gtaPadBtn" data-gta="car" id="gtaBrake">Brake</button>' +
      '<button type="button" class="gtaPadBtn" data-gta="jp" id="gtaJpUp">Up</button>' +
      '<button type="button" class="gtaPadBtn" data-gta="jp" id="gtaJpDown">Down</button>' +
      '<button type="button" class="gtaPadBtn jpToggle" data-gta="jpT" id="gtaJpToggle">Jetpack</button>';
    document.body.appendChild(d);
    holdBtn($('gtaAccel'), v => { G.padUI.accel = v; });
    holdBtn($('gtaBrake'), v => { G.padUI.brake = v; });
    holdBtn($('gtaJpUp'), v => { G.padUI.up = v; });
    holdBtn($('gtaJpDown'), v => { G.padUI.down = v; });
    const tog = $('gtaJpToggle');
    if (tog) tog.addEventListener('pointerdown', ev => {
      try { ev.preventDefault(); ev.stopPropagation(); } catch (_) {}
      toggleJetpack();
    });
  }

  function wantTouchPad() {
    try {
      if (typeof padConnected !== 'undefined' && padConnected) return 0;
    } catch (_) {}
    try { if (typeof touchMode !== 'undefined' && touchMode) return 1; } catch (_) {}
    try { if (W.matchMedia && W.matchMedia('(pointer: coarse)').matches) return 1; } catch (_) {}
    return ('ontouchstart' in W) ? 1 : 0;
  }

  function syncTouchPad() {
    const el = $('gtaPad');
    if (!el) return;
    const show = !!(G.active && wantTouchPad());
    el.classList.toggle('show', show);
    const inCar = !!G.inCar;
    const jp = !!(G.jetpack && G.jetpack.has && !W.__noGtaJetpack);
    el.querySelectorAll('[data-gta="car"]').forEach(b => { b.style.display = inCar ? '' : 'none'; });
    el.querySelectorAll('[data-gta="jp"]').forEach(b => { b.style.display = (!inCar && jp) ? '' : 'none'; });
    const tog = $('gtaJpToggle');
    if (tog) {
      tog.style.display = jp ? '' : 'none';
      tog.classList.toggle('on', !!(G.jetpack && G.jetpack.on));
    }
  }

  function injectUI() {
    const menu = $('menu');
    if (menu && !$('scr-pick')) {
    const pick = document.createElement('div');
    pick.id = 'scr-pick'; pick.className = 'scr'; pick.setAttribute('data-testid', 'game-select-screen');
    pick.innerHTML = '<div class="gtaTitle">Choose a game</div>' +
      '<div class="gtaPickRow">' +
      '<button type="button" class="gtaCard" id="gtaPickGlen" data-testid="pick-glencraft">' +
      '<img alt="Glencraft" src="assets/ui/logo-glencraft-blocky-gold.webp">' +
      '<b>Glencraft</b><small>Scottish survival</small></button>' +
      '<button type="button" class="gtaCard" id="gtaPickGta" data-testid="pick-glentheftauto">' +
      '<img alt="GlenTheftAuto" src="assets/gta/logo-badge.jpg">' +
      '<b>GlenTheftAuto</b><small>Clydebank to Glasgow</small></button>' +
      '</div>' +
      '<div class="gtaAttr">Clydebank–Glasgow map data © OpenStreetMap contributors (ODbL)</div>';
    menu.appendChild(pick);
    }
    injectGtaScreens();
    bindPickClicks();
    hookLandscapeForPick();
    showPickIfIdle();
    injectGtaPause();
    injectMiniMap();
    ensureGlenPauseSwitch();
    hookSetPause();
    hookPadPause();
    hookPad();
  }

  function bindPickClicks() {
    const glen = $('gtaPickGlen'), gta = $('gtaPickGta'), back = $('gtaBack'), start = $('gtaStart');
    if (glen && !glen.__gtaBound) {
      glen.__gtaBound = 1;
      glen.addEventListener('click', () => { G.choice = 'glen'; if (typeof showScreen === 'function') showScreen('title'); try { if (typeof playMusic === 'function') playMusic(); } catch (_) {} });
    }
    if (gta && !gta.__gtaBound) {
      gta.__gtaBound = 1;
      gta.addEventListener('click', () => { G.choice = 'gta'; injectGtaScreens(); if (typeof showScreen === 'function') showScreen('gta'); });
    }
    if (back && !back.__gtaBound) {
      back.__gtaBound = 1;
      back.addEventListener('click', () => { G.choice = null; if (typeof showScreen === 'function') showScreen('pick'); });
    }
    if (start && !start.__gtaBound) {
      start.__gtaBound = 1;
      start.addEventListener('click', () => { startCity(); });
    }
  }

  function showPickIfIdle() {
    if (W.__noGTA1524 || G.choice) return false;
    if (!$('menu') || !$('scr-pick')) return false;
    if (typeof showScreen === 'function') {
      if (typeof screen !== 'undefined' && screen !== 'boot' && screen !== 'title' && screen !== 'pick') return false;
      try { showScreen('pick'); releasePortraitForSelect(); return true; } catch (_) {}
    }
    try {
      const boot = $('scr-boot'), title = $('scr-title'), pick = $('scr-pick');
      if (boot) boot.classList.remove('on');
      if (title) title.classList.remove('on');
      if (pick) pick.classList.add('on');
    } catch (_) {}
    releasePortraitForSelect();
    return true;
  }

  function selectAllowsPortrait() {
    if (W.__noGTA1524) return false;
    if (G.active) return false;
    try {
      const on = (id) => { const el = $(id); return !!(el && el.classList.contains('on')); };
      if (on('scr-pick') || on('scr-gta') || on('scr-gta-load')) return true;
      if (!G.choice && !on('scr-title') && !on('scr-worlds') && !on('scr-create') && !on('scr-loading')) return true;
    } catch (_) {}
    return false;
  }

  function releasePortraitForSelect() {
    if (!selectAllowsPortrait()) return;
    try {
      const U = W.__glenLandscape;
      if (U) U.blocked = false;
      const el = $('glenRotate');
      if (el) { el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); }
      try { document.documentElement.classList.remove('glen-portrait-lock'); } catch (_) {}
      try {
        const o = (W.screen && (W.screen.orientation || W.screen.mozOrientation)) || null;
        if (o && o.unlock) o.unlock();
      } catch (_) {}
      try {
        if (typeof music !== 'undefined' && music && !music.paused && typeof fadeMusic === 'function') fadeMusic();
      } catch (_) {}
    } catch (_) {}
  }

  function hookLandscapeForPick() {
    if (W.__noGTA1524) return false;
    const U = W.__glenLandscape;
    if (!U) { releasePortraitForSelect(); return false; }
    if (!U.__gtaPickPort && typeof U.sync === 'function' && !U.sync.__gtaPickPort) {
      const orig = U.sync;
      const wrapped = function () {
        const r = orig.apply(this, arguments);
        try { if (selectAllowsPortrait()) releasePortraitForSelect(); } catch (_) {}
        return r;
      };
      wrapped.__gtaPickPort = 1;
      U.sync = wrapped;
    }
    if (typeof U.requestLock === 'function' && !U.requestLock.__gtaPickPort) {
      const origL = U.requestLock;
      const wrappedL = function () {
        if (selectAllowsPortrait()) { releasePortraitForSelect(); return; }
        return origL.apply(this, arguments);
      };
      wrappedL.__gtaPickPort = 1;
      U.requestLock = wrappedL;
    }
    U.__gtaPickPort = 1;
    releasePortraitForSelect();
    return true;
  }

  function hideGlenPause() {
    if (!G.active) return;
    try {
      const pz = $('pause');
      if (pz) { pz.classList.add('hidden'); pz.style.setProperty('display', 'none', 'important'); }
    } catch (_) {}
  }

  function restoreGlenPause() {
    try {
      const pz = $('pause');
      if (pz) {
        pz.style.removeProperty('display');
        // Leave class hidden/shown to Glencraft setPause; just drop our !important pin.
      }
    } catch (_) {}
  }

  function injectGtaPause() {
    if ($('gtaPause')) return;
    const ov = document.createElement('div');
    ov.id = 'gtaPause';
    ov.setAttribute('data-testid', 'gta-pause-menu');
    ov.innerHTML =
      '<img class="gtaPauseLogo" alt="GlenTheftAuto" src="assets/gta/logo-badge.jpg">' +
      '<div class="gtaTitle">Paused</div>' +
      '<div id="gtaMapWrap" data-testid="gta-pause-map">' +
      '<canvas id="gtaMapCanvas" data-testid="gta-pause-map-canvas"></canvas></div>' +
      '<div class="gtaMapTools">' +
      '<button type="button" class="gtaBtn" id="gtaMapZoomIn" data-testid="gta-map-zoom-in">Zoom in</button>' +
      '<button type="button" class="gtaBtn" id="gtaMapZoomOut" data-testid="gta-map-zoom-out">Zoom out</button>' +
      '</div>' +
      '<div class="gtaMenuCol">' +
      '<button type="button" class="gtaBtn" id="gtaResume" data-testid="gta-pause-resume">Resume</button>' +
      '<button type="button" class="gtaBtn" id="gtaSwitchGlen" data-testid="gta-pause-switch-glencraft">Switch to Glencraft</button>' +
      '<button type="button" class="gtaBtn back" id="gtaQuitMenu" data-testid="gta-pause-quit">Quit to menu</button>' +
      '</div>' +
      '<div id="gtaSet" data-testid="gta-pause-settings">' +
      '<div class="gtaTitle">Settings</div>' +
      '<div id="gtaSetTabs">' +
      '<button type="button" class="gtaBtn on" data-tab="controls" data-testid="gta-settings-tab-controls">Controls</button>' +
      '<button type="button" class="gtaBtn" data-tab="audio" data-testid="gta-settings-tab-audio">Audio</button>' +
      '<button type="button" class="gtaBtn" data-tab="video" data-testid="gta-settings-tab-video">Graphics</button>' +
      '</div>' +
      '<div class="gtaSetPane on" data-tab="controls">' +
      '<label class="gtaSetRow" data-k="sens"><span>Look sensitivity (touch / mouse)<b id="gtaSensV"></b></span>' +
      '<input type="range" id="gtaSens" min="0.3" max="5" step="0.1" data-testid="gta-settings-look-sensitivity"></label>' +
      '<label class="gtaSetRow" data-k="pad"><span>Controller sensitivity<b id="gtaPadV"></b></span>' +
      '<input type="range" id="gtaPadSens" min="0.3" max="5" step="0.1" data-testid="gta-settings-controller-sensitivity"></label>' +
      '<div class="gtaSetRow"><span>Touch look speed</span><div class="gtaSeg" id="gtaTlSeg">' +
      [0.5, 0.75, 1, 1.5, 2].map(v => '<button type="button" class="gtaBtn" data-v="' + v + '" data-testid="gta-settings-tlook-' + v + '">' + v + 'x</button>').join('') +
      '</div></div>' +
      '<div class="gtaSetRow"><span>Head bobbing</span><div class="gtaSeg" id="gtaBobSeg">' +
      '<button type="button" class="gtaBtn" data-bob="1" data-testid="gta-settings-bob-on">On</button>' +
      '<button type="button" class="gtaBtn" data-bob="0" data-testid="gta-settings-bob-off">Off</button></div></div>' +
      '</div>' +
      '<div class="gtaSetPane" data-tab="audio">' +
      '<label class="gtaSetRow" data-k="sfx"><span>Sound effects volume<b id="gtaSfxV"></b></span>' +
      '<input type="range" id="gtaSfxVol" min="0" max="1" step="0.05" data-testid="gta-settings-sfx-volume"></label>' +
      '<label class="gtaSetRow" data-k="music"><span>Music volume<b id="gtaMusV"></b></span>' +
      '<input type="range" id="gtaMusVol" min="0" max="1" step="0.05" data-testid="gta-settings-music-volume"></label>' +
      '</div>' +
      '<div class="gtaSetPane" data-tab="video">' +
      '<label class="gtaSetRow" data-k="fov"><span>Field of view<b id="gtaFovV"></b></span>' +
      '<input type="range" id="gtaFov" min="60" max="100" step="1" data-testid="gta-settings-fov"></label>' +
      '<div class="gtaSetRow"><span>Graphics</span><div class="gtaSeg" id="gtaQSeg">' +
      '<button type="button" class="gtaBtn" data-q="phone" data-testid="gta-settings-quality-phone">Phone</button>' +
      '<button type="button" class="gtaBtn" data-q="4k" data-testid="gta-settings-quality-4k">4K UHD</button></div></div>' +
      '</div>' +
      '<p class="gtaHint" id="gtaPauseHint" data-testid="gta-pause-hint">Start or B resumes. D-pad moves, A selects, left/right adjusts sliders. Y or F enter the car. RT accelerates, LT brakes. A, RT or Space for the jetpack.</p>' +
      '</div>';
    (document.body || document.documentElement).appendChild(ov);
    $('gtaResume').addEventListener('click', () => gtaSetPause(false));
    $('gtaSwitchGlen').addEventListener('click', () => switchToGlencraft());
    $('gtaQuitMenu').addEventListener('click', () => quitToGtaMenu());
    $('gtaMapZoomIn').addEventListener('click', () => { mapView.z = Math.min(12, mapView.z * 1.4); drawPauseMap(); });
    $('gtaMapZoomOut').addEventListener('click', () => { mapView.z = Math.max(0.6, mapView.z / 1.4); drawPauseMap(); });
    hookPauseMapInput();
    bindGtaSettings();
  }

  const GTA_SLIDERS = [
    ['gtaSens', 'sens', 'gtaSensV', v => Number(v).toFixed(1)],
    ['gtaPadSens', 'pad', 'gtaPadV', v => Number(v).toFixed(1)],
    ['gtaSfxVol', 'sfx', 'gtaSfxV', v => Math.round(v * 100) + '%'],
    ['gtaMusVol', 'music', 'gtaMusV', v => Math.round(v * 100) + '%'],
    ['gtaFov', 'fov', 'gtaFovV', v => Math.round(v) + '\u00b0']
  ];
  let gtaFocus = 0;
  let gtaSetTab = 'controls';

  function gtaHasSet() {
    return typeof SET !== 'undefined' && SET;
  }

  function gtaShowTab(k) {
    gtaSetTab = k || 'controls';
    const ov = $('gtaSet');
    if (!ov) return;
    ov.querySelectorAll('#gtaSetTabs .gtaBtn').forEach(b => b.classList.toggle('on', b.dataset.tab === gtaSetTab));
    ov.querySelectorAll('.gtaSetPane').forEach(p => p.classList.toggle('on', p.dataset.tab === gtaSetTab));
  }

  function gtaSyncSettings() {
    if (!gtaHasSet()) return;
    GTA_SLIDERS.forEach(([el, k, lab, fmt]) => {
      const input = $(el), out = $(lab);
      if (!input) return;
      const v = SET[k];
      if (v == null) return;
      input.value = v;
      if (out) out.textContent = fmt(v);
    });
    const tlook = (SET.tlook == null ? 1 : Number(SET.tlook));
    document.querySelectorAll('#gtaTlSeg .gtaBtn').forEach(b => b.classList.toggle('on', Number(b.dataset.v) === tlook));
    document.querySelectorAll('#gtaBobSeg .gtaBtn').forEach(b => b.classList.toggle('on', Number(b.dataset.bob) === Number(SET.bob)));
    let q = '4k';
    try { if (typeof QUALITY !== 'undefined' && QUALITY) q = QUALITY; } catch (_) {}
    document.querySelectorAll('#gtaQSeg .gtaBtn').forEach(b => b.classList.toggle('on', b.dataset.q === q));
    gtaShowTab(gtaSetTab);
  }

  function gtaApplySet() {
    try { if (typeof applySet === 'function') applySet(); } catch (_) {}
    try { if (typeof saveSet === 'function') saveSet(); } catch (_) {}
    try {
      if (typeof camera !== 'undefined' && camera && SET && SET.fov) {
        camera.fov = SET.fov;
        if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
      }
    } catch (_) {}
  }

  function bindGtaSettings() {
    if (bindGtaSettings._on) return;
    const box = $('gtaSet');
    if (!box) return;
    bindGtaSettings._on = 1;
    GTA_SLIDERS.forEach(([el, k, lab, fmt]) => {
      const input = $(el);
      if (!input || input.__gtaSet) return;
      input.__gtaSet = 1;
      input.addEventListener('input', () => {
        if (!gtaHasSet()) return;
        SET[k] = Number(input.value);
        const out = $(lab);
        if (out) out.textContent = fmt(SET[k]);
        gtaApplySet();
      });
    });
    document.querySelectorAll('#gtaTlSeg .gtaBtn').forEach(b => {
      if (b.__gtaSet) return;
      b.__gtaSet = 1;
      b.addEventListener('click', () => {
        if (!gtaHasSet()) return;
        SET.tlook = Number(b.dataset.v);
        try { if (typeof saveSet === 'function') saveSet(); } catch (_) {}
        gtaSyncSettings();
      });
    });
    document.querySelectorAll('#gtaBobSeg .gtaBtn').forEach(b => {
      if (b.__gtaSet) return;
      b.__gtaSet = 1;
      b.addEventListener('click', () => {
        if (!gtaHasSet()) return;
        SET.bob = Number(b.dataset.bob);
        try { if (typeof saveSet === 'function') saveSet(); } catch (_) {}
        gtaSyncSettings();
      });
    });
    document.querySelectorAll('#gtaQSeg .gtaBtn').forEach(b => {
      if (b.__gtaSet) return;
      b.__gtaSet = 1;
      b.addEventListener('click', () => {
        const q = b.dataset.q;
        try {
          if (typeof chooseQuality === 'function') return chooseQuality(q);
        } catch (_) {}
        try { localStorage.setItem('glen_q', q); } catch (_) {}
        try { location.reload(); } catch (_) {}
      });
    });
    box.querySelectorAll('#gtaSetTabs .gtaBtn').forEach(b => {
      if (b.__gtaSet) return;
      b.__gtaSet = 1;
      b.addEventListener('click', ev => { ev.preventDefault(); gtaShowTab(b.dataset.tab); gtaRefocus(); });
    });
    gtaSyncSettings();
  }

  function gtaPauseItems() {
    const ov = $('gtaPause');
    if (!ov) return [];
    return [...ov.querySelectorAll('button, input')].filter(el => {
      const pane = el.closest('.gtaSetPane');
      if (pane && !pane.classList.contains('on')) return false;
      return true;
    });
  }

  function gtaRefocus() {
    const items = gtaPauseItems();
    if (!items.length) return;
    if (gtaFocus < 0) gtaFocus = 0;
    if (gtaFocus >= items.length) gtaFocus = items.length - 1;
    items.forEach((el, i) => {
      const on = i === gtaFocus;
      if (el.tagName === 'INPUT') {
        const row = el.closest('.gtaSetRow');
        if (row) row.classList.toggle('focus', on);
      } else el.classList.toggle('focus', on);
    });
    try { items[gtaFocus].scrollIntoView({ block: 'nearest' }); } catch (_) {}
  }

  function gtaPadPause(dir, adj, act) {
    const items = gtaPauseItems();
    if (!items.length) return;
    if (dir) { gtaFocus = (gtaFocus + dir + items.length) % items.length; gtaRefocus(); }
    const el = items[gtaFocus];
    if (!el) return;
    if (adj && el.tagName === 'INPUT') {
      try { if (adj > 0) el.stepUp(2); else el.stepDown(2); } catch (_) {}
      el.dispatchEvent(new Event('input'));
    }
    if (act && el.tagName === 'BUTTON') el.click();
  }

  function hookPadPause() {
    if (typeof padPause !== 'function' || padPause.__gta1524) return false;
    const orig = padPause;
    const wrapped = function (dir, adj, act) {
      if (!W.__noGTA1524 && G.active && (G.paused || (typeof paused !== 'undefined' && paused))) {
        return gtaPadPause(dir, adj, act);
      }
      return orig.apply(this, arguments);
    };
    wrapped.__gta1524 = 1;
    W.padPause = wrapped;
    try { padPause = wrapped; } catch (_) {}
    return true;
  }


  function injectMiniMap() {
    if ($('gtaMini')) return;
    const el = document.createElement('div');
    el.id = 'gtaMini';
    el.setAttribute('data-testid', 'gta-minimap');
    el.innerHTML = '<canvas id="gtaMiniCanvas" width="148" height="148"></canvas>';
    (document.body || document.documentElement).appendChild(el);
  }

  function ensureGlenPauseSwitch() {
    if (W.__noGTA1524) return;
    const btns = document.querySelector('#pause .btns');
    if (!btns) return;
    let b = $('gtaSwitchFromGlen');
    if (b && b.parentElement !== btns) {
      try { b.remove(); } catch (_) {}
      b = null;
    }
    if (!b) {
      b = document.createElement('button');
      b.id = 'gtaSwitchFromGlen';
      b.className = 'btn alt';
      b.setAttribute('data-testid', 'pause-switch-glentheftauto');
      b.textContent = 'Switch to GlenTheftAuto';
      const after = $('resumeBtn');
      if (after && after.parentElement === btns) after.after(b);
      else {
        const settings = btns.querySelector('#settingsBtn, [data-testid="pause-settings"], button');
        const resume = $('resumeBtn');
        if (resume && resume.nextSibling) resume.after(b);
        else btns.appendChild(b);
      }
    }
    if (!b.__gta1524) {
      b.__gta1524 = 1;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); switchToGtaFromGlen(); });
    }
  }

  function hookSetPause() {
    if (typeof setPause !== 'function' || setPause.__gta1524) return false;
    const orig = setPause;
    const wrapped = function (on) {
      if (!W.__noGTA1524 && G.active) {
        hideGlenPause();
        return gtaSetPause(!!on);
      }
      try { const ov = $('gtaPause'); if (ov) ov.classList.remove('on'); } catch (_) {}
      try { document.body.classList.remove('gtaPaused'); } catch (_) {}
      const r = orig.apply(this, arguments);
      try { if (on) ensureGlenPauseSwitch(); } catch (_) {}
      return r;
    };
    wrapped.__gta1524 = 1;
    try { if (orig.__gta1524) {} } catch (_) {}
    W.setPause = wrapped;
    try { setPause = wrapped; } catch (_) {}
    return true;
  }

  function gtaSetPause(on) {
    if (on && !G.active) return;
    try { paused = !!on; } catch (_) {}
    G.paused = !!on;
    const ov = $('gtaPause');
    if (ov) ov.classList.toggle('on', !!on);
    try { document.body.classList.toggle('gtaPaused', !!on); } catch (_) {}
    hideGlenPause();
    if (on) {
      try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
      try { menuOpen = false; } catch (_) {}
      try { bindGtaSettings(); gtaSyncSettings(); gtaFocus = 0; gtaRefocus(); } catch (_) {}
      centerMapOnPlayer();
      drawPauseMap();
      try { requestAnimationFrame(() => { centerMapOnPlayer(); drawPauseMap(); }); } catch (_) {}
    } else if (G.active) {
      try { if (!touchMode && typeof canvas !== 'undefined' && canvas) canvas.requestPointerLock(); } catch (_) {}
    }
  }

  function leaveGtaVisuals() {
    G.active = 0;
    G.paused = 0;
    try { restoreGlenSky(); } catch (_) {}
    try { if (group) group.visible = false; } catch (_) {}
    try { if (typeof blockGroup !== 'undefined' && blockGroup) blockGroup.visible = true; } catch (_) {}
    try { document.body.classList.remove('gta1524', 'gtaPaused'); } catch (_) {}
    try { const ov = $('gtaPause'); if (ov) ov.classList.remove('on'); } catch (_) {}
    restoreGlenPause();
    try { started = false; paused = false; menuOpen = false; dead = false; } catch (_) {}
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
    try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = true; } catch (_) {}
    G.inCar = 0;
  }

  function quitToGtaMenu() {
    leaveGtaVisuals();
    G.choice = 'gta';
    G.ready = G.ready || (group ? 1 : 0);
    try { if (typeof showScreen === 'function') showScreen('gta'); } catch (_) {}
  }

  function switchToGlencraft() {
    leaveGtaVisuals();
    G.choice = 'glen';
    try { if (typeof showScreen === 'function') showScreen('title'); } catch (_) {}
  }

  function switchToGtaFromGlen() {
    try { paused = false; started = false; menuOpen = false; } catch (_) {}
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
    G.choice = 'gta';
    try {
      if (G.ready && group) startCity();
      else if (typeof showScreen === 'function') showScreen('gta');
    } catch (e) {
      G.err = String(e && e.message || e);
      try { if (typeof showScreen === 'function') showScreen('gta'); } catch (_) {}
    }
    if (G.active) hideGlenPause();
    else restoreGlenPause();
  }

  function hookPad() {
    try {
      const c = W.__c309 || (W.__c309 = {});
      if (c.yBtn && c.yBtn.__gta1524) return true;
      const prev = c.yBtn;
      const yb = function () {
        // Consume Y whenever GlenTheftAuto is the active game so Glencraft
        // inventory / crafting never opens on pad Y. pollPadCar still toggles the car.
        if (G.active) return true;
        return prev ? prev.apply(this, arguments) : false;
      };
      yb.__gta1524 = 1;
      c.yBtn = yb;
    } catch (_) {}
    return true;
  }

  let _yPrev = 0;
  function pollPadCar() {
    if (!G.active || G.paused) { _yPrev = 0; return; }
    try {
      if (typeof paused !== 'undefined' && paused) { _yPrev = 0; return; }
    } catch (_) {}
    let pressed = 0;
    try {
      if (typeof pickPad === 'function') {
        const gp = pickPad();
        const b = gp && gp.buttons && gp.buttons[3];
        pressed = !!(b && (b.pressed || b.value > 0.4));
      }
    } catch (_) {}
    if (pressed && !_yPrev) toggleCar();
    _yPrev = pressed;
  }

  function hookShowScreen() {
    if (typeof showScreen !== 'function' || showScreen.__gta1524) return false;
    const orig = showScreen;
    const wrapped = function (name) {
      if (!W.__noGTA1524 && !G.choice && (name === 'title' || name === 'boot')) {
        if (autoGta) { G.choice = 'gta'; startCity(); return; }
        name = 'pick';
      }
      return orig.call(this, name);
    };
    wrapped.__gta1524 = 1;
    W.showScreen = wrapped;
    try { showScreen = wrapped; } catch (_) {}
    return true;
  }

  let loadTimer = 0, loadI = 0;
  function setLoad(p, tip) {
    const bar = $('gtaLoadBar'), t = $('gtaLoadTip'), img = $('gtaLoadImg');
    if (bar) bar.style.width = Math.max(4, Math.min(100, p | 0)) + '%';
    if (t && tip) t.textContent = tip;
    if (img && !loadTimer) {
      loadTimer = setInterval(() => {
        loadI = (loadI + 1) % LOAD.length;
        img.src = LOAD[loadI];
      }, 1800);
    }
  }
  function stopLoad() { if (loadTimer) { clearInterval(loadTimer); loadTimer = 0; } }

  function elevM(h) {
    const y = (h | 0) - 42;
    if (y <= 35) return Math.max(0, y * 4);
    return 140 + (y - 35) * 8;
  }
  function bhM(bh) { return Math.max(3, (bh | 0) * 3); }

  function colOf(s) {
    switch (s & 127) {
      case 1: return [0x5a, 0x8a, 0x48];
      case 2: case 3: case 11: return [0x3e, 0x40, 0x46];
      case 4: case 20: return [0x9c, 0x9e, 0xa2];
      case 5: case 6: return [0x2a, 0x5a, 0x7a];
      case 7: return [0x46, 0x68, 0x3c];
      case 8: case 23: return [0x62, 0x94, 0x4a];
      case 9: case 17: return [0xc2, 0xb2, 0x80];
      case 10: return [0x5a, 0x6a, 0x52];
      case 16: case 22: return [0x9c, 0x9e, 0xa2];
      case 12: return [0x3a, 0x33, 0x2c];
      case 13: return [0x4a, 0x6a, 0x3a];
      case 14: case 24: return [0x6e, 0x6a, 0x32];
      case 15: case 25: return [0x5a, 0x6a, 0x3a];
      case 18: return [0x6a, 0x5a, 0x42];
      case 21: return [0x5a, 0x62, 0x48];
      case 26: return [0x5a, 0x4a, 0x32];
      default: return [0x4a, 0x6a, 0x3a];
    }
  }
  function isRoad(s) { s = s & 127; return s === 2 || s === 3 || s === 11; }
  function isPath(s) { s = s & 127; return s === 4 || s === 16 || s === 20 || s === 22; }
  function isWater(s) { s = s & 127; return s === 5 || s === 6; }
  function isRail(s) { return (s & 127) === 12; }
  function wallCol(ty) {
    switch (ty & 15) {
      case 1: return 0xd4c4a8;
      case 2: return 0xc4b8a0;
      case 3: return 0x9aa0a4;
      case 4: return 0x8a6a58;
      case 5: return 0x8a8c86;
      case 6: return 0xc2b08a;
      case 7: return 0x9a9a92;
      case 8: return 0x7a5a3a;
      case 9: return 0xe0d4c0;
      case 10: return 0x7a6a58;
      default: return 0xc8bca8;
    }
  }
  function roofCol(ty) {
    const pitched = ty & 16;
    const t = ty & 15;
    if (t === 4 || t === 5 || t === 3 || t === 7) return 0x5a5c60;
    return pitched ? 0x3a3a44 : 0x6a3a32;
  }

  function addMesh(geo, mat, group) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false; m.receiveShadow = false;
    group.add(m);
    return m;
  }

  // Greedy rectangles of equal key on an NX x NZ grid, optional window [x0,x1) x [z0,z1).
  function greedy(NX, NZ, same, visit, emit, x0, z0, x1, z1) {
    if (x0 == null) { x0 = 0; z0 = 0; x1 = NX; z1 = NZ; }
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const i = z * NX + x;
      if (visit[i] || !same(x, z, x, z)) continue;
      let w = 1;
      while (x + w < x1 && !visit[z * NX + x + w] && same(x, z, x + w, z)) w++;
      let d = 1, ok = true;
      while (z + d < z1 && ok) {
        for (let k = 0; k < w; k++) {
          const j = (z + d) * NX + x + k;
          if (visit[j] || !same(x, z, x + k, z + d)) { ok = false; break; }
        }
        if (ok) d++;
      }
      for (let zz = 0; zz < d; zz++) for (let xx = 0; xx < w; xx++) visit[(z + zz) * NX + x + xx] = 1;
      emit(x, z, w, d);
    }
  }

  function buildGeomBoxes(boxes, uvS) {
    // boxes: {x,y,z,w,h,d} in metres, y = bottom
    // uvS: {u, v} world-metres per texture repeat (defaults 8 m × 12 m for facades)
    const us = 1 / ((uvS && uvS.u) || 8);
    const vs = 1 / ((uvS && uvS.v) || 12);
    const pos = [], nor = [], uv = [], idx = [];
    function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, u0, v0, u1, v1, u2, v2, u3, v3) {
      const i = pos.length / 3;
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      for (let k = 0; k < 4; k++) nor.push(nx, ny, nz);
      uv.push(u0, v0, u1, v1, u2, v2, u3, v3);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    for (let i = 0; i < boxes.length; i++) {
      const o = boxes[i], x0 = o.x, y0 = o.y, z0 = o.z, x1 = o.x + o.w, y1 = o.y + o.h, z1 = o.z + o.d;
      const uA = x0 * us, uB = x1 * us, wA = z0 * us, wB = z1 * us;
      const v0 = 0, v1 = (y1 - y0) * vs;
      quad(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, 0, 1, 0, uA, wA, uB, wA, uB, wB, uA, wB);
      quad(x0, y0, z1, x1, y0, z1, x1, y0, z0, x0, y0, z0, 0, -1, 0, uA, wB, uB, wB, uB, wA, uA, wA);
      quad(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, 0, 0, -1, uA, v0, uB, v0, uB, v1, uA, v1);
      quad(x0, y0, z1, x0, y1, z1, x1, y1, z1, x1, y0, z1, 0, 0, 1, uA, v0, uA, v1, uB, v1, uB, v0);
      quad(x0, y0, z1, x0, y0, z0, x0, y1, z0, x0, y1, z1, -1, 0, 0, wB, v0, wA, v0, wA, v1, wB, v1);
      quad(x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0, 1, 0, 0, wA, v0, wB, v0, wB, v1, wA, v1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  function detailOn() { return !W.__noGtaDetail; }

  const GTA_OVERCAST_VERT = [
    'varying vec3 vDir;',
    'void main(){',
    '  vDir = normalize(position);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');
  const GTA_OVERCAST_FRAG = [
    'uniform vec3 top, hor;',
    'uniform float dark;',
    'varying vec3 vDir;',
    'void main(){',
    '  vec3 d = normalize(vDir);',
    '  float h = clamp(d.y, -0.2, 1.0);',
    '  vec3 c = mix(hor, top, pow(max(h, 0.0), 0.55));',
    '  gl_FragColor = vec4(c * (1.0 - dark), 1.0);',
    '}'
  ].join('\n');

  function findSkyDome() {
    try { if (typeof skyDome !== 'undefined' && skyDome && skyDome.material) return skyDome; } catch (_) {}
    if (G._skyDome && G._skyDome.material) return G._skyDome;
    try {
      if (typeof scene === 'undefined' || !scene) return null;
      let found = null;
      scene.traverse(function (o) {
        if (found || !o || !o.isMesh || !o.material) return;
        const mat = o.material;
        const u = mat.uniforms;
        if (u && u.top && u.hor && (u.texK || u.sunK) && mat.side === THREE.BackSide) {
          found = o; G._skyDome = o;
        }
      });
      return found;
    } catch (_) { return null; }
  }

  function hideGtaSkyOverlays(hide) {
    try {
      if (typeof scene === 'undefined' || !scene) return;
      scene.traverse(function (o) {
        if (!o || !(o.isMesh || o.isPoints || o.isSprite)) return;
        if (o === G._overcast || o.name === 'gtaOvercast' || o.__gtaKeepGeo) return;
        const n = o.name || '';
        const mat = o.material;
        const u = mat && mat.uniforms;
        // Glen's own skyDome (renderOrder -10, top/hor/sunK) must be hidden too:
        // after the sunset plate is off it is what paints the street sky black at night.
        const isGlenDome = !!(u && u.top && u.hor && (u.sunK || u.texK) && !u.uSky &&
          mat.side === THREE.BackSide && o.renderOrder <= 0);
        const overlay = isGlenDome || n === 'sky1312-sunset-plate' || n === 'cl1316-cumulus' || n === 'nsky' ||
          /^sky\d+/.test(n) || /^cl\d+-/.test(n) || /sunset-plate|storm-dome|cumulus/i.test(n) ||
          !!(u && (u.uSky || u.uCl) && mat.side === THREE.BackSide && o.renderOrder > -30 && o.renderOrder <= 0);
        if (!overlay) return;
        if (o.__gtaSkyPrev === undefined) o.__gtaSkyPrev = o.visible;
        o.visible = hide ? false : o.__gtaSkyPrev;
        try {
          if (u && u.uAlpha) {
            if (o.__gtaSkyPrevAlpha === undefined) o.__gtaSkyPrevAlpha = u.uAlpha.value;
            u.uAlpha.value = hide ? 0 : o.__gtaSkyPrevAlpha;
          }
        } catch (_) {}
      });
    } catch (_) {}
  }

  function ensureGtaSkyDome() {
    let mesh = G._overcast;
    if (!mesh) {
      const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
        uniforms: {
          top: { value: new THREE.Color(0xd2dbe3) },
          hor: { value: new THREE.Color(0xe8eef2) },
          dark: { value: 0 }
        },
        vertexShader: GTA_OVERCAST_VERT,
        fragmentShader: '/* GTA_OVERCAST */\n' + GTA_OVERCAST_FRAG
      });
      try { mat.toneMapped = false; } catch (_) {}
      mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
      mesh.frustumCulled = false;
      // After Glen's skyDome (-10) so we still win if a hide misses one frame;
      // before world geometry (0) so the city is not covered.
      mesh.renderOrder = -5;
      mesh.name = 'gtaOvercast';
      mesh.__gtaKeepGeo = 1;
      mesh.onBeforeRender = function (r, sc, cam) {
        if (!(G.active && detailOn())) { this.visible = false; return; }
        hideGtaSkyOverlays(true);
        try { if (cam && cam.position) this.position.copy(cam.position); } catch (_) {}
        try {
          if (cam && cam.far < 2500) {
            cam.far = 4000;
            if (cam.updateProjectionMatrix) cam.updateProjectionMatrix();
          }
          const far = (cam && cam.far) || 4000;
          const s = Math.min(Math.max(far * 0.35, 200), 1400);
          this.scale.set(s, s, s);
          this.visible = true;
        } catch (_) {}
        try {
          if (sc) {
            if (!G._savedBg) G._savedBg = sc.background;
            sc.background = (sc.background && sc.background.isColor) ? sc.background : new THREE.Color(0xd8dee4);
            sc.background.setHex(0xd8dee4);
          }
        } catch (_) {}
        try { if (r && r.setClearColor) r.setClearColor(0xd8dee4, 1); } catch (_) {}
        try {
          const u = this.material && this.material.uniforms;
          if (u) {
            if (u.top && u.top.value && u.top.value.setHex) u.top.value.setHex(0xd2dbe3);
            if (u.hor && u.hor.value && u.hor.value.setHex) u.hor.value.setHex(0xe8eef2);
            if (u.dark) u.dark.value = 0;
          }
        } catch (_) {}
      };
      try { scene.add(mesh); } catch (_) { return null; }
      G._overcast = mesh;
    }
    mesh.visible = true;
    return mesh;
  }

  function applyGtaOvercast() {
    // Hide Glen's textured sunset plate *and* the built-in skyDome. The plate
    // was the smudgy reddish street sky; the dome is a dark night gradient that
    // appeared as a near-black street sky once the plate was hidden.
    hideGtaSkyOverlays(true);
    try {
      const plate = (typeof scene !== 'undefined' && scene && scene.getObjectByName('sky1312-sunset-plate')) || G._skyPlate;
      if (plate) {
        G._skyPlate = plate;
        plate.visible = false;
        const u = plate.material && plate.material.uniforms;
        if (u && u.uAlpha) u.uAlpha.value = 0;
      }
    } catch (_) {}
    try {
      const dome = findSkyDome();
      if (dome && dome !== G._overcast) {
        if (dome.__gtaSkyPrev === undefined) dome.__gtaSkyPrev = dome.visible;
        dome.visible = false;
        // Drop any earlier shader patch / follow so it cannot cover our dome.
        try {
          if (dome.__gtaFollow) { dome.onBeforeRender = null; dome.__gtaFollow = 0; }
        } catch (_) {}
        try { dome.scale.setScalar(1); } catch (_) {}
      }
    } catch (_) {}
    try {
      if (typeof scene !== 'undefined' && scene) {
        if (!G._savedBg) G._savedBg = scene.background;
        scene.background = (scene.background && scene.background.isColor)
          ? scene.background : new THREE.Color(0xd8dee4);
        scene.background.setHex(0xd8dee4);
      }
    } catch (_) {}
    try { hookLateFog(); } catch (_) {}
    ensureGtaSkyDome();
  }

  function restoreGlenSky() {
    try { if (G._overcast) { scene.remove(G._overcast); G._overcast = null; } } catch (_) {}
    try {
      const mesh = G._skyPlate || (typeof scene !== 'undefined' && scene && scene.getObjectByName('sky1312-sunset-plate'));
      if (mesh && mesh.material && mesh.material.__gtaOrigFrag) {
        mesh.material.fragmentShader = mesh.material.__gtaOrigFrag;
        mesh.material.__gtaOrigFrag = null;
        mesh.material.needsUpdate = true;
      }
    } catch (_) {}
    hideGtaSkyOverlays(false);
    const mesh = findSkyDome();
    if (!mesh || !mesh.material) return;
    const mat = mesh.material;
    try {
      if (mat.__gtaOrigFrag) {
        mat.fragmentShader = mat.__gtaOrigFrag;
        mat.__gtaOrigFrag = null;
        if (mat.__gtaOrigVert) { mat.vertexShader = mat.__gtaOrigVert; mat.__gtaOrigVert = null; }
        mat.needsUpdate = true;
      }
      try { mesh.scale.setScalar(1); } catch (_) {}
      try { if (mesh.__gtaFollow) { mesh.onBeforeRender = null; mesh.__gtaFollow = 0; } } catch (_) {}
      try { if (typeof scene !== 'undefined' && scene && G._savedBg !== undefined) { scene.background = G._savedBg; G._savedBg = undefined; } } catch (_) {}
    } catch (_) {}
  }

  function applyGtaFog() {
    if (!detailOn() || !G.active) return;
    try {
      if (typeof CYCLE === 'number' && CYCLE > 0) dayClock = CYCLE * 0.22;
      if (typeof weather !== 'undefined' && weather) { weather.type = 'clear'; weather.dark = 0; }
    } catch (_) {}
    if (typeof scene === 'undefined' || !scene) return;
    const near = 720, far = 2800, col = 0xd0d4d8;
    try {
      if (!scene.fog) scene.fog = new THREE.Fog(col, near, far);
      else { scene.fog.near = near; scene.fog.far = far; try { scene.fog.color.setHex(col); } catch (_) {} }
      try { if (scene.background && scene.background.setHex) scene.background.setHex(col); } catch (_) {}
    } catch (_) {}
    try {
      if (typeof camera !== 'undefined' && camera && camera.far < 3500) {
        camera.far = 4000;
        if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
      }
    } catch (_) {}
    try {
      if (typeof hemi !== 'undefined' && hemi) {
        hemi.color.setHex(0xf2f4f6);
        if (hemi.groundColor) hemi.groundColor.setHex(0x6e7074);
        hemi.intensity = 1.0;
      }
    } catch (_) {}
    try {
      if (typeof sunL !== 'undefined' && sunL) {
        sunL.color.setHex(0xfff6ee);
        sunL.intensity = 0.7;
      }
    } catch (_) {}
    try {
      const su = getSkyUniforms();
      if (su) {
        if (su.texK) su.texK.value = 0;
        if (su.dark) su.dark.value = 0;
        if (su.sunK) su.sunK.value = 0.12;
        if (su.nb) su.nb.value = 1;
        if (su.wts && su.wts.value) {
          if (su.wts.value.set) su.wts.value.set(1, 0, 0);
          else { su.wts.value.x = 1; su.wts.value.y = 0; su.wts.value.z = 0; }
        }
        if (su.top && su.top.value && su.top.value.setHex) su.top.value.setHex(0xc8d2da);
        if (su.hor && su.hor.value && su.hor.value.setHex) su.hor.value.setHex(0xe4e8ec);
        lockGtaSky(su);
      }
    } catch (_) {}
    try { if (G._gtaHemi) { G._gtaHemi.color.setHex(0xf2f4f6); G._gtaHemi.groundColor.setHex(0x6e7074); G._gtaHemi.intensity = 0.95; } } catch (_) {}
    try { if (typeof renderer !== 'undefined' && renderer && renderer.setClearColor) renderer.setClearColor(col, 1); } catch (_) {}
    try { applyGtaOvercast(); } catch (_) {}
    lockGtaFog();
  }

  // Later Glencraft / AGU wraps keep writing fog.far = 150. Keep the getters
  // pinned while GlenTheftAuto is active so the draw and the tests both see the long fog.
  function lockGtaFog() {
    if (typeof scene === 'undefined' || !scene || !scene.fog || scene.fog.__gtaLock) return;
    const fog = scene.fog;
    let near = 720, far = 2800;
    try {
      Object.defineProperty(fog, 'near', {
        configurable: true, enumerable: true,
        get() { return (G.active && detailOn()) ? 720 : near; },
        set(v) { near = +v; }
      });
      Object.defineProperty(fog, 'far', {
        configurable: true, enumerable: true,
        get() { return (G.active && detailOn()) ? 2800 : far; },
        set(v) { far = +v; }
      });
      fog.__gtaLock = 1;
    } catch (_) {}
  }

  function getSkyUniforms() {
    try { if (typeof skyUniforms !== 'undefined' && skyUniforms && skyUniforms.texK) return skyUniforms; } catch (_) {}
    try {
      if (G._skyUni && G._skyUni.texK) return G._skyUni;
      if (typeof scene === 'undefined' || !scene) return null;
      let found = null;
      scene.traverse(function (o) {
        if (found || !o || !o.material) return;
        const mats = o.material.isMaterial ? [o.material] : (o.material.length ? o.material : []);
        for (let i = 0; i < mats.length; i++) {
          const u = mats[i] && mats[i].uniforms;
          if (u && u.texK && u.top && u.hor) { found = u; G._skyUni = u; return; }
        }
      });
      return found;
    } catch (_) { return null; }
  }

  function lockGtaSky(su) {
    try {
      su = su || getSkyUniforms();
      if (!su || !su.texK || su.texK.__gtaLock) return;
      const u = su.texK;
      let v = 0;
      Object.defineProperty(u, 'value', {
        configurable: true, enumerable: true,
        get() { return (G.active && detailOn()) ? 0 : v; },
        set(x) { v = +x; }
      });
      u.__gtaLock = 1;
    } catch (_) {}
  }

  function hookLateFog() {
    if (typeof renderer === 'undefined' || !renderer || typeof renderer.render !== 'function') return;
    if (renderer.render.__gtaFogLate) return;
    const pr = renderer.render;
    const w = function () {
      try { if (G.active) applyGtaFog(); } catch (_) {}
      return pr.apply(this, arguments);
    };
    w.__gtaFogLate = 1;
    try { if (pr.__gta1524) w.__gta1524 = pr.__gta1524; } catch (_) {}
    renderer.render = w;
  }

  function hookUpdateSky() {
    if (typeof updateSky !== 'function' || updateSky.__gtaFog) return true;
    const orig = updateSky;
    const wrapped = function () {
      const r = orig.apply(this, arguments);
      try { if (G.active) applyGtaFog(); } catch (_) {}
      return r;
    };
    wrapped.__gtaFog = 1;
    try { updateSky = wrapped; } catch (_) {}
    try { W.updateSky = wrapped; } catch (_) {}
    return true;
  }

  function hash01(x, z, s) {
    let n = ((x | 0) * 374761393 + (z | 0) * 668265263 + ((s || 0) | 0) * 1274126177) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function texFromCanvas(c, wrap) {
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 2;
    t.needsUpdate = true;
    return t;
  }

  function fillNoise(ctx, x, y, w, h, rgb, amt, seed) {
    const img = ctx.getImageData(x, y, w, h), d = img.data;
    for (let i = 0, p = 0; i < w * h; i++, p += 4) {
      const n = ((hash01((i % w) + seed, (i / w) | 0, seed) - 0.5) * amt) | 0;
      d[p] = Math.max(0, Math.min(255, rgb[0] + n));
      d[p + 1] = Math.max(0, Math.min(255, rgb[1] + n));
      d[p + 2] = Math.max(0, Math.min(255, rgb[2] + n));
      d[p + 3] = 255;
    }
    ctx.putImageData(img, x, y);
  }

  function drawWindow(ctx, x, y, w, h, lit, seed) {
    ctx.fillStyle = '#cfc6b8';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#8a8378';
    ctx.fillRect(x - 2, y + h, w + 4, 3);
    if (lit) {
      const r = 220 + ((seed * 30) | 0), g = 180 + ((seed * 20) | 0), b = 90;
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
    } else ctx.fillStyle = (seed > 0.55) ? '#2a3340' : '#1c222c';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(40,36,30,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y); ctx.lineTo(x + w * 0.5, y + h);
    ctx.moveTo(x, y + h * 0.45); ctx.lineTo(x + w, y + h * 0.45);
    ctx.stroke();
    if (lit) {
      ctx.fillStyle = 'rgba(255,230,160,0.18)';
      ctx.fillRect(x, y, w, h);
    }
  }

  function drawFacadePanel(ctx, x, y, w, h, rgb, seed) {
    fillNoise(ctx, x, y, w, h, rgb, 18, (seed * 1000) | 0);
    const floors = 4, bays = 2;
    const fh = h / floors, bw = w / bays;
    // stone courses
    ctx.fillStyle = 'rgba(60,50,40,0.18)';
    for (let i = 1; i < floors; i++) ctx.fillRect(x, y + i * fh - 1, w, 2);
    ctx.fillStyle = 'rgba(255,245,230,0.07)';
    for (let i = 0; i < 8; i++) ctx.fillRect(x, y + ((i + 0.3) * h / 8), w, 1);
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const wx = x + b * bw + bw * 0.22, wy = y + f * fh + fh * 0.28;
      const ww = bw * 0.56, wh = fh * 0.48;
      const lit = hash01(b + (seed * 10) | 0, f, seed * 17) > 0.62;
      drawWindow(ctx, wx, wy, ww, wh, lit, hash01(f, b, seed * 9));
    }
    // drainpipe
    ctx.fillStyle = 'rgba(40,40,44,0.7)';
    ctx.fillRect(x + w - 5, y, 3, h);
  }

  function makeFacadeTex(rgb, seed) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    drawFacadePanel(ctx, 0, 0, 256, 512, rgb, seed);
    drawFacadePanel(ctx, 256, 0, 256, 512, [rgb[0] - 6, rgb[1] - 4, rgb[2] - 2], seed + 1.7);
    return texFromCanvas(c, 1);
  }

  function makeShopTex() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const signs = ['#6a1c1c', '#1c3a6a', '#1c5a38', '#5a3a14', '#3a1c4a', '#4a4a4a'];
    for (let i = 0; i < 4; i++) {
      const x = i * 128;
      fillNoise(ctx, x, 0, 128, 256, [90, 78, 68], 12, 20 + i);
      // fascia
      ctx.fillStyle = signs[i % signs.length];
      ctx.fillRect(x, 8, 128, 36);
      ctx.fillStyle = '#f0e6c8';
      ctx.font = 'bold 16px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(['CRAIGS', 'BOOTS', "McKAY'S", 'CAFE'][i], x + 64, 32);
      // glass
      ctx.fillStyle = '#1a2430';
      ctx.fillRect(x + 8, 52, 72, 140);
      ctx.fillStyle = 'rgba(160,200,220,0.18)';
      ctx.fillRect(x + 8, 52, 72, 140);
      ctx.strokeStyle = '#d8d0c4';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 8, 52, 72, 140);
      // door
      ctx.fillStyle = '#3a2a1c';
      ctx.fillRect(x + 88, 70, 32, 122);
      ctx.fillStyle = '#7a90a0';
      ctx.fillRect(x + 94, 80, 20, 50);
      // stall riser
      ctx.fillStyle = '#b8aaa0';
      ctx.fillRect(x, 192, 128, 64);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let k = 0; k < 4; k++) ctx.fillRect(x + 4 + k * 30, 200, 24, 48);
    }
    return texFromCanvas(c, 1);
  }

  function makeAsphaltTex() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    fillNoise(ctx, 0, 0, 256, 256, [122, 124, 130], 10, 11);
    for (let i = 0; i < 500; i++) {
      const x = hash01(i, 11, 1) * 256, y = hash01(i, 11, 2) * 256;
      const l = (hash01(i, 11, 3) - 0.45) * 28;
      const a = 0.28 + hash01(i, 11, 4) * 0.25;
      ctx.fillStyle = 'rgba(' + Math.round(122 + l) + ',' + Math.round(124 + l) + ',' + Math.round(130 + l) + ',' + a + ')';
      ctx.fillRect(x, y, 1 + hash01(i, 5, 11) * 2.2, 1 + hash01(i, 6, 11));
    }
    // faint roller marks
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 8; y < 256; y += 32) ctx.fillRect(0, y, 256, 1);
    return texFromCanvas(c, 1);
  }

  function makeTileTex(rgb, grout, slab, seed) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    fillNoise(ctx, 0, 0, 256, 256, rgb, 14, seed);
    if (slab) {
      ctx.strokeStyle = grout;
      ctx.lineWidth = 2;
      for (let i = 0; i <= 256; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke(); }
      for (let j = 0; j <= 256; j += 32) { ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(256, j); ctx.stroke(); }
    } else {
      // asphalt grain already from noise; faint darker blotches
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      for (let i = 0; i < 30; i++) {
        const x = hash01(i, seed, 1) * 256, y = hash01(i, seed, 2) * 256;
        ctx.fillRect(x, y, 8 + hash01(i, 3, seed) * 20, 4);
      }
    }
    return texFromCanvas(c, 1);
  }

  function makeRoofTex(rgb) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    fillNoise(ctx, 0, 0, 256, 256, rgb, 16, 7);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 256; y += 10) {
      ctx.beginPath();
      const off = (y / 10) % 2 === 0 ? 0 : 8;
      ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
      for (let x = off; x < 256; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 10); ctx.stroke();
      }
    }
    return texFromCanvas(c, 1);
  }

  function makeDetailMats() {
    if (G._dm) return G._dm;
    const T3 = THREE;
    const blond = makeFacadeTex([212, 196, 168], 1.1);
    const reds = makeFacadeTex([138, 106, 88], 2.3);
    const grey = makeFacadeTex([154, 158, 162], 3.7);
    const brick = makeFacadeTex([122, 90, 70], 4.9);
    const shop = makeShopTex();
    const asphalt = makeAsphaltTex();
    const pave = makeTileTex([200, 202, 208], 'rgba(168,170,176,0.5)', 1, 22);
    const slate = makeRoofTex([132, 136, 144]);
    const clay = makeRoofTex([176, 92, 78]);
    const mk = (map, col) => new T3.MeshLambertMaterial({ map: map, color: col || 0xffffff });
    const mkRoof = (map, em) => new T3.MeshLambertMaterial({ map: map, color: 0xffffff, emissive: em });
    G._dm = {
      wall: {
        1: mk(blond), 2: mk(blond, 0xf0e8dc), 6: mk(blond, 0xe8d8c0), 9: mk(blond, 0xfff6ea),
        4: mk(reds), 8: mk(reds, 0xd0b8a0), 10: mk(brick),
        3: mk(grey), 5: mk(grey, 0xe0e0dc), 7: mk(grey, 0xd0d0cc),
        0: mk(blond, 0xe8e0d4)
      },
      shop: mk(shop),
      road: new T3.MeshBasicMaterial({ map: asphalt, color: 0xffffff }),
      path: new T3.MeshBasicMaterial({ map: pave, color: 0xffffff }),
      rail: new T3.MeshLambertMaterial({ color: 0x3a332c }),
      roofSlate: mkRoof(slate, 0x222228),
      roofClay: mkRoof(clay, 0x2a1410),
      kerb: new T3.MeshLambertMaterial({ color: 0xc8c4bc }),
      mark: new T3.MeshLambertMaterial({ color: 0xe8e0b0 }),
      markStop: new T3.MeshLambertMaterial({ color: 0xf2f2f0 })
    };
    return G._dm;
  }

  function facadeStyle(ty) {
    const t = ty & 15;
    if (G._dm.wall[t]) return t;
    return 0;
  }

  function addInstanced(geo, mat, items, dest, cap) {
    const n = Math.min(items.length, cap || items.length);
    if (!n || !geo || typeof THREE === 'undefined') return 0;
    geo.userData.shared = 1;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.userData.sharedGeo = 1;
    mesh.frustumCulled = true;
    mesh.castShadow = false; mesh.receiveShadow = false;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const o = items[i];
      p.set(o.x, o.y, o.z);
      e.set(0, o.ry || 0, 0);
      q.setFromEuler(e);
      s.set(o.sx || 1, o.sy || 1, o.sz || 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (o.col != null && mesh.setColorAt) {
        if (!addInstanced._c) addInstanced._c = new THREE.Color();
        mesh.setColorAt(i, addInstanced._c.setHex(o.col));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    dest.add(mesh);
    return n;
  }

  function makeLampGeo() {
    if (G._geo && G._geo.lamp) return G._geo.lamp;
    const T3 = THREE;
    const g = new T3.CylinderGeometry(0.12, 0.15, 4.6, 6);
    // bake a simple lamp as one cylinder; head added as second instanced mesh
    g.userData.shared = 1;
    G._geo = G._geo || {};
    G._geo.lamp = g;
    G._geo.lampHead = new T3.BoxGeometry(0.9, 0.24, 0.5);
    G._geo.lampHead.userData.shared = 1;
    G._geo.bin = new T3.BoxGeometry(0.42, 0.7, 0.42);
    G._geo.bin.userData.shared = 1;
    G._geo.bus = new T3.BoxGeometry(2.6, 2.4, 0.12);
    G._geo.bus.userData.shared = 1;
    G._geo.busPost = new T3.CylinderGeometry(0.06, 0.06, 3.2, 6);
    G._geo.busPost.userData.shared = 1;
    G._geo.lightHead = new T3.BoxGeometry(0.35, 1.1, 0.35);
    G._geo.lightHead.userData.shared = 1;
    G._geo.lightPost = new T3.CylinderGeometry(0.08, 0.1, 3.6, 6);
    G._geo.lightPost.userData.shared = 1;
    G._geo.rail = new T3.BoxGeometry(1.6, 0.9, 0.08);
    G._geo.rail.userData.shared = 1;
    G._geo.chimney = new T3.BoxGeometry(0.7, 1.4, 0.55);
    G._geo.chimney.userData.shared = 1;
    G._geo.treeCanopy = new T3.SphereGeometry(2.3, 7, 5);
    G._geo.treeCanopy.userData.shared = 1;
    G._geo.treeTrunk = new T3.CylinderGeometry(0.22, 0.32, 2.4, 5);
    G._geo.treeTrunk.userData.shared = 1;
    // cheap parked car: body + cabin baked as one box group via merge-like manual geo — two instanced parts
    G._geo.carBody = new T3.BoxGeometry(4.1, 0.7, 1.7);
    G._geo.carBody.userData.shared = 1;
    G._geo.carCabin = new T3.BoxGeometry(1.8, 0.6, 1.55);
    G._geo.carCabin.userData.shared = 1;
    return G._geo.lamp;
  }

  function buildTitanCrane(dest, C) {
    if (!C || !C.bbox || typeof THREE === 'undefined') return;
    const bb = C.bbox, lat = 55.8964, lon = -4.4093;
    const fx = (lon - bb[1]) / (bb[3] - bb[1]), fz = (bb[2] - lat) / (bb[2] - bb[0]);
    if (fx < 0 || fx > 1 || fz < 0 || fz > 1) return;
    let x = fx * NX * CELL, z = fz * NZ * CELL, y = heightAt(x, z);
    const ix0 = Math.max(0, Math.min(NX - 1, Math.round(x / CELL)));
    const iz0 = Math.max(0, Math.min(NZ - 1, Math.round(z / CELL)));
    if (!ground || cellWater(ix0, iz0) || y < 3) {
      let best = null, bestD = 1e9;
      for (let r = 1; r <= 70 && !best; r++) {
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const ix = ix0 + dx, iz = iz0 + dz;
          if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) continue;
          if (cellWater(ix, iz) || (surf && isRoad(surf[iz * NX + ix]))) continue;
          const yy = ground ? ground[iz * NX + ix] : 0;
          if (yy < 3) continue;
          const d = dx * dx + dz * dz;
          if (d < bestD) { bestD = d; best = { ix: ix, iz: iz, yy: yy }; }
        }
      }
      if (best) { x = best.ix * CELL + 2; z = best.iz * CELL + 2; y = best.yy; }
    }
    const T3 = THREE, g = new T3.Group();
    g.name = 'TitanCrane';
    const steel = new T3.MeshLambertMaterial({ color: 0x9a6a28 });
    const dark = new T3.MeshLambertMaterial({ color: 0x3a3a38 });
    const leg = new T3.BoxGeometry(2.2, 46, 2.2);
    const l1 = new T3.Mesh(leg, steel); l1.position.set(x - 4, y + 23, z - 4);
    const l2 = new T3.Mesh(leg, steel); l2.position.set(x + 4, y + 23, z - 4);
    const l3 = new T3.Mesh(leg, steel); l3.position.set(x - 4, y + 23, z + 4);
    const l4 = new T3.Mesh(leg, steel); l4.position.set(x + 4, y + 23, z + 4);
    const boom = new T3.Mesh(new T3.BoxGeometry(52, 2.4, 3.2), steel);
    boom.position.set(x + 10, y + 47, z);
    const house = new T3.Mesh(new T3.BoxGeometry(10, 6, 7), dark);
    house.position.set(x, y + 50, z);
    const jib = new T3.Mesh(new T3.BoxGeometry(2, 1.6, 28), steel);
    jib.position.set(x + 32, y + 46, z);
    g.add(l1, l2, l3, l4, boom, house, jib);
    dest.add(g);
    G.titan = { x: x, y: y, z: z };
  }

  function buildGrid(gNX, gNZ, step, hAt, colorAt, yLift) {
    const NX = Math.floor((gNX - 1) / step) + 1, NZ = Math.floor((gNZ - 1) / step) + 1;
    const pos = new Float32Array(NX * NZ * 3);
    const col = new Float32Array(NX * NZ * 3);
    const nor = new Float32Array(NX * NZ * 3);
    let p = 0, c = 0;
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const x = Math.min(gNX - 1, ix * step), z = Math.min(gNZ - 1, iz * step);
      const y = hAt(x, z) + (yLift || 0);
      pos[p++] = x * CELL; pos[p++] = y; pos[p++] = z * CELL;
      const rgb = colorAt(x, z);
      col[c++] = rgb[0] / 255; col[c++] = rgb[1] / 255; col[c++] = rgb[2] / 255;
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const i = iz * NX + ix;
      const i0 = Math.max(0, ix - 1) + iz * NX, i1 = Math.min(NX - 1, ix + 1) + iz * NX;
      const j0 = ix + Math.max(0, iz - 1) * NX, j1 = ix + Math.min(NZ - 1, iz + 1) * NX;
      const dx = pos[i1 * 3] - pos[i0 * 3], dy = pos[i1 * 3 + 1] - pos[i0 * 3 + 1], dz = pos[i1 * 3 + 2] - pos[i0 * 3 + 2];
      const ex = pos[j1 * 3] - pos[j0 * 3], ey = pos[j1 * 3 + 1] - pos[j0 * 3 + 1], ez = pos[j1 * 3 + 2] - pos[j0 * 3 + 2];
      let nx = dy * ez - dz * ey, ny = dz * ex - dx * ez, nz = dx * ey - dy * ex;
      const len = Math.hypot(nx, ny, nz) || 1;
      nor[i * 3] = nx / len; nor[i * 3 + 1] = ny / len; nor[i * 3 + 2] = nz / len;
    }
    const idx = [];
    for (let iz = 0; iz < NZ - 1; iz++) for (let ix = 0; ix < NX - 1; ix++) {
      const a = iz * NX + ix, b = a + 1, c2 = a + NX, d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  function makeCar() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.7, 1.85), new THREE.MeshLambertMaterial({ color: 0x1a3a2a }));
    body.position.y = 0.55;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 1.65), new THREE.MeshLambertMaterial({ color: 0x1c1c22 }));
    cabin.position.set(-0.25, 1.15, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), new THREE.MeshLambertMaterial({ color: 0x8ab0c8, transparent: true, opacity: 0.45 }));
    glass.position.set(-0.15, 1.2, 0);
    const bumpF = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 1.85), new THREE.MeshLambertMaterial({ color: 0x111111 }));
    bumpF.position.set(2.15, 0.38, 0);
    const bumpR = bumpF.clone(); bumpR.position.x = -2.15;
    g.add(body, cabin, glass, bumpF, bumpR);
    const wt = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 10);
    [[1.35, 0.32, 0.95], [1.35, 0.32, -0.95], [-1.35, 0.32, 0.95], [-1.35, 0.32, -0.95]].forEach(p => {
      const w = new THREE.Mesh(wg, wt); w.rotation.z = Math.PI / 2; w.position.set(p[0], p[1], p[2]); g.add(w);
    });
    g.userData.isCar = 1;
    return g;
  }

  function makeLabel(text) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(8,10,14,0.72)';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = 'rgba(232,197,106,0.85)';
    ctx.lineWidth = 4; ctx.strokeRect(3, 3, 506, 90);
    ctx.fillStyle = '#f3ead0';
    ctx.font = 'bold 42px system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 50, 480);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 5.25), mat);
    return m;
  }

  let group = null, carMesh = null, ground = null, bH = null, bG = null, surf = null, NX = 0, NZ = 0, mapL = null, nearGroup = null, lastTile = "", farRoadGroup = null, lastFarKey = "";
  let _getB, _setB, _solid, _hurt, _updatePlayer, _groundTop;

  function hookPhysics() {
    if (hookPhysics._on) return;
    if (typeof getB !== 'function') return;
    hookPhysics._on = 1;
    _getB = getB; _setB = setB; _solid = solid;
    try { _groundTop = typeof groundTop === 'function' ? groundTop : null; } catch (_) {}
    const AIR = (typeof T !== 'undefined' && T.AIR) || 0;
    const WAT = (typeof T !== 'undefined' && T.WATER) || 8;
    const STN = (typeof T !== 'undefined' && T.STONE) || 1;
    const gB = function (x, y, z) {
      if (!G.active) return _getB.apply(this, arguments);
      const k = sample(x, y, z);
      return k === 0 ? AIR : k === 8 ? WAT : STN;
    };
    const sB = function (x, y, z, v) {
      if (!G.active) return _setB.apply(this, arguments);
    };
    const sol = function (x, y, z) {
      if (!G.active) return _solid.apply(this, arguments);
      if (y < 0) return true;
      const b = sample(x, y, z);
      return b !== 0 && b !== 8;
    };
    const gT = function (x, z) {
      if (!G.active) return _groundTop ? _groundTop.apply(this, arguments) : 0;
      return heightAt(x, z);
    };
    try { getB = gB; setB = sB; solid = sol; if (_groundTop) groundTop = gT; } catch (_) {}
    W.getB = gB; W.setB = sB; W.solid = sol;
    if (typeof hurt === 'function') {
      _hurt = hurt;
      const h = function () { if (G.active) return; return _hurt.apply(this, arguments); };
      try { hurt = h; } catch (_) {}
    }
    if (typeof updatePlayer === 'function') {
      _updatePlayer = updatePlayer;
      const up = function (dt, mx, mz) {
        if (G.active && G.inCar) { drive(dt, mx, mz); return 0; }
        if (G.active && jetpackActive()) return jetpackFly(dt, mx, mz);
        if (G.active) return gtaWalk(dt, mx, mz);
        return _updatePlayer.apply(this, arguments);
      };
      try { updatePlayer = up; } catch (_) {}
    }
  }

  function heightAt(x, z) { return heightAtInterp(x, z); }
  function heightAtCell(ix, iz) {
    if (!ground) return 0;
    ix = Math.max(0, Math.min(NX - 1, ix | 0));
    iz = Math.max(0, Math.min(NZ - 1, iz | 0));
    return ground[iz * NX + ix];
  }
  function heightAtInterp(x, z) {
    if (!ground) return 0;
    const gx = x / CELL, gz = z / CELL;
    const x0 = Math.floor(gx), z0 = Math.floor(gz);
    const fx = gx - x0, fz = gz - z0;
    return heightAtCell(x0, z0) * (1 - fx) * (1 - fz)
      + heightAtCell(x0 + 1, z0) * fx * (1 - fz)
      + heightAtCell(x0, z0 + 1) * (1 - fx) * fz
      + heightAtCell(x0 + 1, z0 + 1) * fx * fz;
  }
  function terrainBlocked(x, z, y) {
    if (x < 8 || z < 8 || x >= NX * CELL - 8 || z >= NZ * CELL - 8) return true;
    const g = heightAtInterp(x, z);
    if (g - y > 4.2) return true;
    const ix = Math.max(0, Math.min(NX - 1, Math.floor(x / CELL)));
    const iz = Math.max(0, Math.min(NZ - 1, Math.floor(z / CELL)));
    const bh = bH[iz * NX + ix] | 0;
    if (bh && (y + 0.35) < g + bh && (y + 1.65) > g + 0.15) return true;
    return false;
  }
  function gtaWalk(dt, mx, mz) {
    if (typeof P === 'undefined' || !P || !ground) return 0;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let dx = rx * mx + fx * mz, dz = rz * mx + fz * mz;
    const len = Math.hypot(dx, dz); if (len > 1) { dx /= len; dz /= len; }
    let sp = 5.4;
    try {
      if ((typeof sprinting !== 'undefined' && sprinting) || (typeof keys !== 'undefined' && (keys.ShiftLeft || keys.ShiftRight))) sp = 8;
    } catch (_) {}
    try { if (jumpReq && P.onGround) { P.vy = 7.4; P.onGround = false; jumpReq = false; } } catch (_) {}
    const step = sp * Math.max(0, dt || 0);
    let tx = P.x + dx * step, tz = P.z + dz * step;
    if (terrainBlocked(tx, tz, P.y)) {
      if (!terrainBlocked(tx, P.z, P.y)) tz = P.z;
      else if (!terrainBlocked(P.x, tz, P.y)) tx = P.x;
      else { tx = P.x; tz = P.z; }
    }
    P.x = tx; P.z = tz;
    const gnd = heightAtInterp(P.x, P.z);
    P.vy = (P.vy || 0) - 24 * dt;
    if (P.vy < -42) P.vy = -42;
    P.y += P.vy * dt;
    if (P.y <= gnd + 0.02) { P.y = gnd + 0.02; P.vy = 0; P.onGround = true; }
    else P.onGround = false;
    if (P.y < gnd) { P.y = gnd + 0.02; P.vy = 0; P.onGround = true; }
    return Math.hypot(dx, dz) * step;
  }
  function sample(x, y, z) {
    if (!ground) return 0;
    if (x < 0 || z < 0 || x >= NX * CELL || z >= NZ * CELL) return 1;
    const ix = Math.max(0, Math.min(NX - 1, Math.floor(x / CELL)));
    const iz = Math.max(0, Math.min(NZ - 1, Math.floor(z / CELL)));
    const i = iz * NX + ix;
    const Gnd = ground[i] | 0;
    const water = isWater(surf[i]);
    if (y < Gnd) return 1;
    const bh = bH[i];
    if (bh && y < Gnd + bh) return 1;
    if (water && y < Gnd + 1) return 8;
    return 0;
  }

  function nearestRoad(ix, iz) {
    let best = null, bd = 1e9;
    const r = 40;
    for (let z = Math.max(0, iz - r); z <= Math.min(NZ - 1, iz + r); z++)
      for (let x = Math.max(0, ix - r); x <= Math.min(NX - 1, ix + r); x++) {
        if (!isRoad(surf[z * NX + x]) || bH[z * NX + x]) continue;
        const d = (x - ix) * (x - ix) + (z - iz) * (z - iz);
        if (d < bd) { bd = d; best = [x, z]; }
      }
    return best || [ix, iz];
  }

  function findPlace(name) {
    const n = (name || '').toLowerCase();
    let p = G.places.find(q => q[0].toLowerCase() === n);
    if (!p) p = G.places.find(q => q[0].toLowerCase().indexOf(n) >= 0);
    return p || null;
  }

  function gotoPlace(name, opts) {
    const p = findPlace(name);
    if (!p) return null;
    const road = nearestRoad(p[1], p[2]);
    const x = road[0] * CELL + CELL * 0.5, z = road[1] * CELL + CELL * 0.5, y = heightAt(x, z);
    placePlayer(x, y, z, opts && opts.yaw);
    if (opts && opts.car !== false) placeCar(x + 6, y, z + 2, opts && opts.yaw);
    setPlaceHud(p[0]);
    lastTile = '';
    try { refreshNear(); } catch (_) {}
    return { name: p[0], x, y, z };
  }

  function placePlayer(x, y, z, yaw) {
    try {
      P.x = x; P.y = y + 0.02; P.z = z; P.vy = 0; P.onGround = true;
      if (yaw != null) P.yaw = yaw;
    } catch (_) {}
  }
  function placeCar(x, y, z, yaw) {
    G.car.x = x; G.car.y = y; G.car.z = z; G.car.yaw = yaw || 0; G.car.speed = 0; G.car.steer = 0;
    if (carMesh) { carMesh.position.set(x, y, z); carMesh.rotation.y = G.car.yaw; }
  }

  function setPlaceHud(name) {
    const el = $('gtaHudPlace');
    if (el) el.textContent = name || nearestPlaceName();
  }
  function nearestPlaceName() {
    if (!G.places.length || typeof P === 'undefined') return 'Clydebank';
    let best = G.places[0], bd = 1e15;
    for (let i = 0; i < G.places.length; i++) {
      const p = G.places[i], dx = p[1] * CELL - P.x, dz = p[2] * CELL - P.z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = p; }
    }
    return best[0];
  }

  function padTrigger(gp, rt) {
    if (!gp || !gp.buttons) return 0;
    const b = gp.buttons[rt ? 7 : 6];
    if (!b) return 0;
    const v = (typeof b.value === 'number') ? b.value : (b.pressed ? 1 : 0);
    return v > 0.02 ? (v > 1 ? 1 : v) : 0;
  }

  function padBtn(gp, i) {
    const b = gp && gp.buttons && gp.buttons[i];
    return !!(b && (b.pressed || b.value > 0.4));
  }

  // RT (or W / Up / on-screen Accel) accelerates; LT (or S / Down / Brake) brakes
  // or reverses; left stick X (or A/D / touch stick) steers. Stick Y is not throttle.
  function drive(dt, mx, mz) {
    const keysObj = (typeof keys !== 'undefined') ? keys : {};
    let th = 0, st = 0, brake = 0;
    if (keysObj.KeyW || keysObj.ArrowUp) th += 1;
    if (keysObj.KeyS || keysObj.ArrowDown) brake = Math.max(brake, 1);
    if (G.padUI && G.padUI.accel) th += 1;
    if (G.padUI && G.padUI.brake) brake = Math.max(brake, 1);
    let gp = null;
    try { if (typeof pickPad === 'function') gp = pickPad(); } catch (_) {}
    if (gp) {
      th += padTrigger(gp, 1);
      brake = Math.max(brake, padTrigger(gp, 0));
    }
    // Steer from the already-combined mx (keys A/D + pad lx + touch stick) when given,
    // otherwise from keys / left stick X only — never from stick Y.
    if (mx != null && Math.abs(mx) > 0.12) st = -mx;
    else {
      if (keysObj.KeyA || keysObj.ArrowLeft) st += 1;
      if (keysObj.KeyD || keysObj.ArrowRight) st -= 1;
      try { if (gp && Math.abs(gp.axes[0] || 0) > 0.15) st += -(gp.axes[0] || 0); } catch (_) {}
    }
    if (th > 1) th = 1; if (th < -1) th = -1;
    if (st > 1) st = 1; if (st < -1) st = -1;
    if (brake > 1) brake = 1;
    const c = G.car;
    if (brake > 0.05) {
      if (c.speed > 1.2) {
        c.speed -= 38 * brake * dt;
        if (c.speed < 0) c.speed = 0;
      } else if (c.speed < -0.4) {
        c.speed += 38 * brake * dt;
        if (c.speed > 0) c.speed = 0;
      } else {
        c.speed -= 12 * brake * dt;
      }
    } else if (th > 0.02) {
      c.speed += 18 * th * dt;
    } else {
      c.speed *= Math.pow(0.08, dt);
    }
    c.speed = Math.max(-12, Math.min(28, c.speed));
    const turn = st * Math.max(0.45, 1 - Math.abs(c.speed) / 42) * 1.7 * (c.speed === 0 ? (th ? 1 : 0) : Math.sign(c.speed));
    c.yaw += turn * dt;
    c.steer = st;
    const nx = c.x + Math.sin(c.yaw) * c.speed * dt;
    const nz = c.z + Math.cos(c.yaw) * c.speed * dt;
    const gnd = heightAt(nx, nz);
    const hit = sample(nx, gnd + 0.8, nz) === 1 && bH[Math.max(0, Math.min(NZ - 1, Math.floor(nz / CELL))) * NX + Math.max(0, Math.min(NX - 1, Math.floor(nx / CELL)))];
    if (!hit && nx > 8 && nz > 8 && nx < NX * CELL - 8 && nz < NZ * CELL - 8) { c.x = nx; c.z = nz; }
    else c.speed *= 0.3;
    c.y = heightAt(c.x, c.z);
    if (carMesh) { carMesh.position.set(c.x, c.y, c.z); carMesh.rotation.y = c.yaw; }
    try {
      P.x = c.x; P.y = c.y + 0.9; P.z = c.z; P.yaw = c.yaw; P.vy = 0; P.onGround = true;
    } catch (_) {}
    chaseCam();
  }

  function jetpackAllowed() { return !W.__noGtaJetpack; }

  function jetpackActive() {
    return !!(G.jetpack && G.jetpack.has && G.jetpack.on && jetpackAllowed() && !G.inCar);
  }

  function giveJetpack() {
    if (!jetpackAllowed()) { G.jetpack.has = 0; G.jetpack.on = 0; return; }
    G.jetpack.has = 1;
    G.jetpack.on = 1;
    try { makeJetpackMesh(); } catch (_) {}
  }

  function toggleJetpack() {
    if (!G.active || !jetpackAllowed()) return;
    if (!G.jetpack.has) G.jetpack.has = 1;
    G.jetpack.on = G.jetpack.on ? 0 : 1;
    syncHint();
    syncTouchPad();
  }

  let jpMesh = null;
  function makeJetpackMesh() {
    if (jpMesh || typeof THREE === 'undefined') return;
    const g = new THREE.Group();
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.18), new THREE.MeshLambertMaterial({ color: 0x2a2e36 }));
    pack.position.set(0, 0.15, 0.28);
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 8), new THREE.MeshLambertMaterial({ color: 0x1a1c22 }));
    const c2 = c1.clone();
    c1.position.set(-0.1, -0.2, 0.28); c2.position.set(0.1, -0.2, 0.28);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.16, 8), new THREE.MeshBasicMaterial({ color: 0xffa060 }));
    const glow2 = glow.clone();
    glow.position.set(-0.1, -0.38, 0.28); glow2.position.set(0.1, -0.38, 0.28);
    g.add(pack, c1, c2, glow, glow2);
    g.userData.isJetpack = 1;
    g.visible = false;
    jpMesh = g;
    try { if (group) group.add(jpMesh); else if (typeof scene !== 'undefined' && scene) scene.add(jpMesh); } catch (_) {}
  }

  function updateJetpackMesh() {
    if (!jpMesh || typeof P === 'undefined' || !P) return;
    const on = jetpackActive();
    jpMesh.visible = !!(on && !G.inCar && !G.lockCam);
    if (!jpMesh.visible) return;
    const back = 0.28, yaw = P.yaw || 0;
    jpMesh.position.set(P.x + Math.sin(yaw) * back, P.y + 1.15, P.z + Math.cos(yaw) * back);
    jpMesh.rotation.y = yaw;
    const flame = jpMesh.children[3], flame2 = jpMesh.children[4];
    const thrusting = !!(G.padUI && G.padUI.up) || (typeof keys !== 'undefined' && (keys.Space || keys.KeyQ));
    if (flame) flame.visible = thrusting || (P.vy || 0) > 1;
    if (flame2) flame2.visible = flame ? flame.visible : false;
  }

  function jetpackFly(dt, mx, mz) {
    if (typeof P === 'undefined' || !P || !ground) return 0;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let dx = rx * (mx || 0) + fx * (mz || 0), dz = rz * (mx || 0) + fz * (mz || 0);
    const len = Math.hypot(dx, dz); if (len > 1) { dx /= len; dz /= len; }
    let up = 0;
    const keysObj = (typeof keys !== 'undefined') ? keys : {};
    if (keysObj.Space || keysObj.KeyQ || keysObj.KeyR) up += 1;
    if (keysObj.KeyC || keysObj.ControlLeft || keysObj.ControlRight) up -= 1;
    if (G.padUI && G.padUI.up) up += 1;
    if (G.padUI && G.padUI.down) up -= 1;
    try {
      if (typeof jumpReq !== 'undefined' && jumpReq) { up += 1; jumpReq = false; }
    } catch (_) {}
    let gp = null;
    try { if (typeof pickPad === 'function') gp = pickPad(); } catch (_) {}
    if (gp) {
      if (padBtn(gp, 0)) up += 1;
      up += padTrigger(gp, 1);
      up -= padTrigger(gp, 0);
    }
    if (up > 1) up = 1; if (up < -1) up = -1;
    const sp = 16;
    const step = sp * Math.max(0, dt || 0);
    let tx = P.x + dx * step, tz = P.z + dz * step;
    if (terrainBlocked(tx, tz, P.y)) {
      if (!terrainBlocked(tx, P.z, P.y)) tz = P.z;
      else if (!terrainBlocked(P.x, tz, P.y)) tx = P.x;
      else { tx = P.x; tz = P.z; }
    }
    P.x = tx; P.z = tz;
    const gnd = heightAtInterp(P.x, P.z);
    if (up > 0.05) P.vy = 14 * up;
    else if (up < -0.05) P.vy = 14 * up;
    else P.vy = (P.vy || 0) * Math.pow(0.25, dt) - 1.6 * dt;
    P.y += (P.vy || 0) * dt;
    if (P.y > gnd + 420) { P.y = gnd + 420; P.vy = 0; }
    if (P.y <= gnd + 0.02) { P.y = gnd + 0.02; P.vy = 0; P.onGround = true; }
    else P.onGround = false;
    updateJetpackMesh();
    return Math.hypot(dx, dz) * step;
  }

  function syncHint() {
    if (G.inCar) setHint('RT or W accelerate · LT brake / reverse · stick steers · F or Y exit');
    else if (jetpackActive()) setHint('Jetpack on · A/RT or Space up · LT or C down · stick moves · J toggle · F or Y enter car');
    else setHint('WASD move · F or Y enter car · J jetpack · mouse look');
  }

  function chaseCam() {
    if (typeof camera === 'undefined' || !camera) return;
    const c = G.car;
    const back = 7.5, up = 3.2;
    const cx = c.x - Math.sin(c.yaw) * back;
    const cz = c.z - Math.cos(c.yaw) * back;
    camera.position.set(cx, c.y + up, cz);
    camera.lookAt(c.x + Math.sin(c.yaw) * 6, c.y + 1.2, c.z + Math.cos(c.yaw) * 6);
    camera.updateMatrixWorld(true);
  }

  function toggleCar() {
    if (!G.active) return;
    if (G.inCar) {
      G.inCar = 0;
      placePlayer(G.car.x + Math.cos(G.car.yaw) * 2.4, G.car.y, G.car.z - Math.sin(G.car.yaw) * 2.4, G.car.yaw);
      try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = true; } catch (_) {}
      syncHint();
    } else {
      const d = Math.hypot((P.x - G.car.x), (P.z - G.car.z));
      if (d < 5) {
        G.inCar = 1;
        try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = false; } catch (_) {}
        syncHint();
      }
    }
  }
  function setHint(s) { const el = $('gtaHudHint'); if (el) el.textContent = s; }

  function hookKeys() {
    if (hookKeys._on) return;
    hookKeys._on = 1;
    document.addEventListener('keydown', (e) => {
      if (!G.active) return;
      if (e.code === 'KeyF' || e.code === 'KeyY') {
        if (!e.repeat) toggleCar();
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyJ') {
        if (!e.repeat) toggleJetpack();
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyE') {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
  }

  function hookOpenMenu() {
    if (typeof openMenu !== 'function' || openMenu.__gta1524) return true;
    const orig = openMenu;
    const wrapped = function (open) {
      try { if (open && G.active) return; } catch (_) {}
      return orig.apply(this, arguments);
    };
    wrapped.__gta1524 = 1;
    try { openMenu = wrapped; } catch (_) {}
    try { W.openMenu = wrapped; } catch (_) {}
    return true;
  }

  function hookTouchY() {
    const b = document.querySelector('[data-testid="touch-y-button"]') || document.getElementById('bY');
    if (!b || b.__gta1524y) return false;
    b.__gta1524y = 1;
    const go = (e) => {
      if (!G.active) return;
      try { e.preventDefault(); e.stopImmediatePropagation(); } catch (_) {}
      try { if (!e.repeat) toggleCar(); } catch (_) {}
    };
    b.addEventListener('pointerdown', go, true);
    b.addEventListener('click', go, true);
    return true;
  }

  function hookCamera() {
    if (typeof scene === 'undefined' || !scene || scene.__gta1524cam) return;
    const ob = scene.onBeforeRender;
    scene.onBeforeRender = function () {
      if (ob) { try { ob.apply(this, arguments); } catch (_) {} }
      if (G.active && arguments[2] === camera) {
        try { if (detailOn()) applyGtaOvercast(); } catch (_) {}
        try {
          if (G.lockCam) {
            const L = G.lockCam;
            camera.position.set(L.x, L.y, L.z);
            camera.lookAt(L.lx, L.ly, L.lz);
            camera.updateMatrixWorld(true);
            hideViewmodel();
          } else if (G.inCar) chaseCam();
        } catch (_) {}
      }
    };
    scene.__gta1524cam = 1;
  }

  function hideVoxels() {
    try { if (typeof blockGroup !== 'undefined' && blockGroup) blockGroup.visible = false; } catch (_) {}
  }


  const TS = 64, TILER = 3; // 256 m tiles, keep a 7-tile window (~1.8 km) for phone RAM/GPU

  function gtaLoad() {
    if (G._map) return Promise.resolve(G._map);
    if (G._loading) return G._loading;
    const url = G.source;
    G._loading = (async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error('map ' + r.status);
      let buf = new Uint8Array(await r.arrayBuffer());
      if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      const hl = buf[0] | (buf[1] << 8) | (buf[2] << 16) | (buf[3] << 24);
      const hdr = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl)));
      const nX = hdr.NX || hdr.N, nZ = hdr.NZ || hdr.N, NN = nX * nZ, o = 4 + hl;
      const L = {};
      hdr.layers.forEach((k, i) => { L[k] = buf.subarray(o + i * NN, o + (i + 1) * NN); });
      G._map = Object.assign(hdr, { L, NX: nX, NZ: nZ });
      return G._map;
    })();
    G._loading.catch(e => { console.warn('GTA map failed', e); G._loading = null; });
    return G._loading;
  }

  function collectRoadBoxes(x0, z0, x1, z1, step) {
    step = step || 1;
    x0 = Math.max(0, x0); z0 = Math.max(0, z0);
    x1 = Math.min(NX, x1); z1 = Math.min(NZ, z1);
    const boxes = [];
    const W = Math.ceil((x1 - x0) / step), H = Math.ceil((z1 - z0) / step);
    const visit = new Uint8Array(Math.max(1, W * H));
    function at(x, z) {
      const ix = x0 + x * step, iz = z0 + z * step;
      return cellRoad(ix, iz);
    }
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (visit[i] || !at(x, z)) continue;
      let w = 1;
      while (x + w < W && !visit[z * W + x + w] && at(x + w, z)) w++;
      let d = 1, ok = true;
      while (z + d < H && ok) {
        for (let k = 0; k < w; k++) {
          const j = (z + d) * W + x + k;
          if (visit[j] || !at(x + k, z + d)) { ok = false; break; }
        }
        if (ok) d++;
      }
      for (let zz = 0; zz < d; zz++) for (let xx = 0; xx < w; xx++) visit[(z + zz) * W + x + xx] = 1;
      boxes.push({ x: x0 + x * step, z: z0 + z * step, w: w * step, d: d * step });
    }
    return boxes;
  }

  function boxesToRoadPolys(boxes, step) {
    step = step || 1;
    const plazas = [], nodes = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i], mw = Math.min(b.w, b.d), mwM = Math.max(b.w, b.d);
      // Wide, not-long-and-thin areas stay as plaza slabs (car parks).
      if (mw >= 5 * step && mwM / mw < 2.6) { plazas.push(b); continue; }
      nodes.push({ cx: b.x + b.w * 0.5, cz: b.z + b.d * 0.5, w: b.w, d: b.d });
    }
    const own = new Map();
    function bump(x, z, i) {
      const k = (x / step | 0) + ',' + (z / step | 0);
      let a = own.get(k); if (!a) { a = []; own.set(k, a); }
      a.push(i);
    }
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], x0 = n.cx - n.w * 0.5, z0 = n.cz - n.d * 0.5;
      for (let z = z0; z < z0 + n.d; z += step) for (let x = x0; x < x0 + n.w; x += step) bump(x, z, i);
    }
    const adj = new Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) adj[i] = [];
    const seen = new Set();
    function link(i, j) {
      if (i === j) return;
      const k = i < j ? i + ',' + j : j + ',' + i;
      if (seen.has(k)) return;
      seen.add(k);
      adj[i].push(j); adj[j].push(i);
    }
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], x0 = n.cx - n.w * 0.5, z0 = n.cz - n.d * 0.5;
      for (let z = z0 - step; z < z0 + n.d + step; z += step)
        for (let x = x0 - step; x < x0 + n.w + step; x += step) {
          const a = own.get((x / step | 0) + ',' + (z / step | 0));
          if (!a) continue;
          for (let k = 0; k < a.length; k++) link(i, a[k]);
        }
    }
    const deg = adj.map(a => a.length);
    const used = new Set();
    function ekey(a, b) { return a < b ? a + ',' + b : b + ',' + a; }
    function walk(start, nxt) {
      const path = [start, nxt];
      used.add(ekey(start, nxt));
      let prev = start, cur = nxt;
      for (let guard = 0; guard < 8000; guard++) {
        const opts = [];
        const list = adj[cur];
        for (let k = 0; k < list.length; k++) {
          const j = list[k];
          if (j !== prev && !used.has(ekey(cur, j))) opts.push(j);
        }
        if (deg[cur] !== 2 && cur !== start) break;
        if (!opts.length) break;
        const px = nodes[prev].cx, pz = nodes[prev].cz, cx = nodes[cur].cx, cz = nodes[cur].cz;
        const vx = cx - px, vz = cz - pz;
        let best = opts[0], bestS = -1e15;
        for (let k = 0; k < opts.length; k++) {
          const n = nodes[opts[k]];
          const s = vx * (n.cx - cx) + vz * (n.cz - cz);
          if (s > bestS) { bestS = s; best = opts[k]; }
        }
        used.add(ekey(cur, best));
        path.push(best);
        prev = cur; cur = best;
      }
      return path;
    }
    const chains = [];
    for (let i = 0; i < nodes.length; i++) if (deg[i] !== 2) {
      for (let k = 0; k < adj[i].length; k++) {
        const j = adj[i][k];
        if (!used.has(ekey(i, j))) chains.push(walk(i, j));
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let k = 0; k < adj[i].length; k++) {
        const j = adj[i][k];
        if (!used.has(ekey(i, j))) chains.push(walk(i, j));
      }
    }
    const polys = [];
    for (let c = 0; c < chains.length; c++) {
      const ch = chains[c];
      if (ch.length < 2) continue;
      const pts = [];
      for (let k = 0; k < ch.length; k++) {
        const nd = nodes[ch[k]];
        pts.push({ x: nd.cx * CELL, z: nd.cz * CELL, boxHw: Math.min(nd.w, nd.d) * CELL * 0.5 });
      }
      polys.push(pts);
    }
    return { polys: polys, plazas: plazas };
  }

  function isStaircase(pts) {
    if (pts.length < 4) return false;
    let turns = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const ax = pts[i].x - pts[i - 1].x, az = pts[i].z - pts[i - 1].z;
      const bx = pts[i + 1].x - pts[i].x, bz = pts[i + 1].z - pts[i].z;
      const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
      if ((ax * bx + az * bz) / (la * lb) < 0.35) turns++;
    }
    return turns >= Math.max(2, (pts.length - 2) * 0.4);
  }

  function laplacianPts(pts, iters, k) {
    for (let t = 0; t < iters; t++) {
      if (pts.length < 3) break;
      const np = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1];
        np.push({ x: (1 - k) * b.x + k * 0.5 * (a.x + c.x), z: (1 - k) * b.z + k * 0.5 * (a.z + c.z), boxHw: b.boxHw });
      }
      np.push(pts[pts.length - 1]);
      pts = np;
    }
    return pts;
  }

  function simplifyPts(pts, eps) {
    if (pts.length <= 3) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = 1; keep[pts.length - 1] = 1;
    function rec(a, b) {
      let maxd = -1, mid = -1;
      const ax = pts[a].x, az = pts[a].z, bx = pts[b].x, bz = pts[b].z;
      const lx = bx - ax, lz = bz - az, ll = Math.hypot(lx, lz) || 1;
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((pts[i].x - ax) * lz - (pts[i].z - az) * lx) / ll;
        if (d > maxd) { maxd = d; mid = i; }
      }
      if (maxd > eps && mid >= 0) { keep[mid] = 1; rec(a, mid); rec(mid, b); }
    }
    rec(0, pts.length - 1);
    const out = [];
    for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
    return out;
  }

  function smoothRoadPoly(pts, step) {
    if (pts.length < 2) return pts;
    let p = pts;
    if (isStaircase(p)) p = laplacianPts(p, 3, 0.6);
    else if (p.length > 2) p = laplacianPts(p, 1, 0.35);
    return simplifyPts(p, Math.max(1.6, (step || 1) * 1.8));
  }

  function measureHalfWidths(pts) {
    const hw = new Array(pts.length);
    const maxR = 16;
    function ray(px, pz, nx, nz) {
      let last = 1.6;
      for (let d = 0.8; d <= maxR; d += 0.8) {
        const ix = Math.floor((px + nx * d) / CELL), iz = Math.floor((pz + nz * d) / CELL);
        if (!cellRoad(ix, iz)) return last;
        last = d;
      }
      return last;
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1;
      tx /= L; tz /= L;
      const measured = (ray(pts[i].x, pts[i].z, -tz, tx) + ray(pts[i].x, pts[i].z, tz, -tx)) * 0.5;
      hw[i] = Math.max(2.4, pts[i].boxHw || 0, Math.min(maxR, measured + 0.4));
    }
    // blur widths so the ribbon edge stays smooth
    for (let t = 0; t < 2; t++) {
      const c = hw.slice();
      for (let i = 1; i < hw.length - 1; i++) hw[i] = 0.25 * c[i - 1] + 0.5 * c[i] + 0.25 * c[i + 1];
    }
    return hw;
  }

  function appendRibbon(pos, nor, uv, idx, pts, hw, yLift, uvS, widthScale, widthAdd) {
    const n = pts.length;
    if (n < 2) return;
    const tx = new Array(n), tz = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      tx[i] = dx / L; tz[i] = dz / L;
    }
    let dist = 0;
    const base = pos.length / 3;
    const sc = widthScale == null ? 1 : widthScale, add = widthAdd || 0;
    for (let i = 0; i < n; i++) {
      if (i) dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const w = Math.max(0.08, hw[i] * sc + add);
      const nx = -tz[i], nz = tx[i];
      const y = heightAt(pts[i].x, pts[i].z) + yLift;
      pos.push(pts[i].x + nx * w, y, pts[i].z + nz * w, pts[i].x - nx * w, y, pts[i].z - nz * w);
      nor.push(0, 1, 0, 0, 1, 0);
      const u = dist / (uvS || 8);
      uv.push(u, 0, u, 1);
      if (i) {
        const a = base + (i - 1) * 2, b = a + 1, c = base + i * 2, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }

  function geoFromBuffers(pos, nor, uv, idx) {
    if (idx.length < 3) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  function meshRoadRibbons(x0, z0, x1, z1, step, dest, opt) {
    opt = opt || {};
    const boxes = collectRoadBoxes(x0, z0, x1, z1, step);
    const packed = boxesToRoadPolys(boxes, step);
    const dm = makeDetailMats();
    const roads = packed.polys;
    const dressed = [];
    for (let i = 0; i < roads.length; i++) {
      const pts = smoothRoadPoly(roads[i], step);
      if (pts.length < 2) continue;
      let len = 0;
      for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      if (len < 5) continue;
      dressed.push({ pts: pts, hw: measureHalfWidths(pts), len: len });
    }
    const rPos = [], rNor = [], rUv = [], rIdx = [];
    const kPos = [], kNor = [], kUv = [], kIdx = [];
    const pPos = [], pNor = [], pUv = [], pIdx = [];
    const mPos = [], mNor = [], mUv = [], mIdx = [];
    let nKerb = 0, nPave = 0, nMark = 0;
    for (let i = 0; i < dressed.length; i++) {
      const d = dressed[i];
      appendRibbon(rPos, rNor, rUv, rIdx, d.pts, d.hw, opt.yLift || 0.07, 8, 1, 0.15);
    }
    if (opt.kerbs !== false) {
      for (let i = 0; i < dressed.length; i++) {
        const d = dressed[i], pts = d.pts, hw = d.hw, n = pts.length;
        const left = [], right = [], lhw = [], rhw = [];
        for (let k = 0; k < n; k++) {
          const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
          let tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1;
          tx /= L; tz /= L;
          const nx = -tz, nz = tx, off = hw[k] + 0.12;
          left.push({ x: pts[k].x + nx * off, z: pts[k].z + nz * off });
          right.push({ x: pts[k].x - nx * off, z: pts[k].z - nz * off });
          lhw.push(0.16); rhw.push(0.16);
        }
        appendRibbon(kPos, kNor, kUv, kIdx, left, lhw, (opt.yLift || 0.07) + 0.09, 2, 1, 0);
        appendRibbon(kPos, kNor, kUv, kIdx, right, rhw, (opt.yLift || 0.07) + 0.09, 2, 1, 0);
        nKerb += 2;
        if (opt.pave !== false) {
          const pl = [], pr = [], ph = [];
          let okL = 0, okR = 0;
          for (let k = 0; k < n; k++) {
            const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
            let tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1;
            tx /= L; tz /= L;
            const nx = -tz, nz = tx, off = hw[k] + 1.0;
            const lx = pts[k].x + nx * off, lz = pts[k].z + nz * off;
            const rx = pts[k].x - nx * off, rz = pts[k].z - nz * off;
            const ixL = Math.floor(lx / CELL), izL = Math.floor(lz / CELL);
            const ixR = Math.floor(rx / CELL), izR = Math.floor(rz / CELL);
            if (!cellBld(ixL, izL) && !cellWater(ixL, izL)) { pl.push({ x: lx, z: lz }); okL++; }
            else if (pl.length) pl.push({ x: lx, z: lz });
            if (!cellBld(ixR, izR) && !cellWater(ixR, izR)) { pr.push({ x: rx, z: rz }); okR++; }
            else if (pr.length) pr.push({ x: rx, z: rz });
            ph.push(0.85);
          }
          if (okL > n * 0.4 && pl.length >= 2) { appendRibbon(pPos, pNor, pUv, pIdx, pl, ph, (opt.yLift || 0.07) - 0.01, 4, 1, 0); nPave++; }
          if (okR > n * 0.4 && pr.length >= 2) { appendRibbon(pPos, pNor, pUv, pIdx, pr, ph, (opt.yLift || 0.07) - 0.01, 4, 1, 0); nPave++; }
        }
        if (opt.marks !== false && d.len >= 16) {
          // dashed centre line on roads wide enough for two lanes
          let midW = 0;
          for (let k = 0; k < hw.length; k++) midW += hw[k];
          midW /= hw.length;
          if (midW >= 3.2) {
            let acc = 0, dash = 3.2, gap = 2.6, on = 1, sx = pts[0].x, sz = pts[0].z;
            for (let k = 1; k < n; k++) {
              let rem = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
              const dx = (pts[k].x - pts[k - 1].x) / (rem || 1), dz = (pts[k].z - pts[k - 1].z) / (rem || 1);
              let x = pts[k - 1].x, z = pts[k - 1].z;
              while (rem > 0.05) {
                const need = (on ? dash : gap) - acc;
                const take = Math.min(rem, need);
                x += dx * take; z += dz * take;
                acc += take; rem -= take;
                if (acc >= (on ? dash : gap) - 0.001) {
                  if (on) {
                    const p0 = { x: sx, z: sz }, p1 = { x: x, z: z };
                    appendRibbon(mPos, mNor, mUv, mIdx, [p0, p1], [0.09, 0.09], (opt.yLift || 0.07) + 0.025, 4, 1, 0);
                    nMark++;
                  }
                  on = 1 - on; acc = 0; sx = x; sz = z;
                }
              }
            }
          }
        }
      }
    }
    // plaza slabs (car parks) — rectangular, mid-grey asphalt, slightly raised
    const plazaBoxes = [];
    for (let i = 0; i < packed.plazas.length; i++) {
      const b = packed.plazas[i];
      const y = heightAt((b.x + b.w * 0.5) * CELL, (b.z + b.d * 0.5) * CELL);
      plazaBoxes.push({ x: b.x * CELL, y: y + (opt.yLift || 0.07) - 0.02, z: b.z * CELL, w: b.w * CELL, h: 0.08, d: b.d * CELL });
    }
    const roadGeo = geoFromBuffers(rPos, rNor, rUv, rIdx);
    if (roadGeo) addMesh(roadGeo, dm.road, dest);
    if (plazaBoxes.length) addMesh(buildGeomBoxes(plazaBoxes, { u: 8, v: 8 }), dm.road, dest);
    if (opt.kerbs !== false) {
      const kg = geoFromBuffers(kPos, kNor, kUv, kIdx);
      if (kg) addMesh(kg, dm.kerb, dest);
      const pg = geoFromBuffers(pPos, pNor, pUv, pIdx);
      if (pg) addMesh(pg, dm.path, dest);
      const mg = geoFromBuffers(mPos, mNor, mUv, mIdx);
      if (mg) addMesh(mg, dm.mark, dest);
    }
    G.nRoad = (G.nRoad || 0) + dressed.length + packed.plazas.length;
    if (opt.kerbs !== false) {
      G.nKerb = (G.nKerb || 0) + nKerb;
      G.nMark = (G.nMark || 0) + nMark;
    }
    return { dressed: dressed, plazas: packed.plazas, boxes: boxes };
  }


  // ---- v1.2.222: real OSM building footprints (world/gta-buildings.bin.gz) ----
  // Exact polygon outlines with real heights (height= / building:levels) where OSM has them,
  // type defaults otherwise, gabled/hipped roofs, one shared facade kit tinted per building.
  // Off: window.__noGtaSculpt = 1 (or ?nogtasculpt) falls back to the 4 m raster boxes.
  G.bldSource = 'world/gta-buildings.bin.gz';
  function sculptOn() { return !W.__noGtaSculpt && !!G._bld; }
  function bldLoad() {
    if (W.__noGtaSculpt) return Promise.resolve(null);
    if (G._bldP) return G._bldP;
    G._bldP = fetch(G.bldSource).then(r => { if (!r.ok) throw new Error('buildings ' + r.status); return r.arrayBuffer(); }).then(async ab => {
      let buf = new Uint8Array(ab);
      if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
      const hl = dv.getUint32(0, true);
      const hdr = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl)));
      let o = 4 + hl;
      const ol = dv.getUint32(o, true); o += 4;
      const offs = new Uint32Array(ol / 4);
      for (let i = 0; i < offs.length; i++) offs[i] = dv.getUint32(o + i * 4, true);
      o += ol;
      hdr.offs = offs;
      hdr.dv = new DataView(buf.buffer, buf.byteOffset + o, buf.byteLength - o);
      hdr.cache = new Map();
      G._bld = hdr; G.nBldReal = hdr.n;
      return hdr;
    }).catch(e => { console.warn('GTA buildings failed', e); G._bld = null; return null; });
    return G._bldP;
  }
  function bldTile(ti, noCache) {
    const B = G._bld; if (!B || ti < 0 || ti >= B.offs.length - 1) return [];
    let arr = B.cache.get(ti); if (arr) return arr;
    arr = [];
    const dv = B.dv, q = B.q; let o = B.offs[ti]; const end = B.offs[ti + 1];
    while (o < end) {
      const b = { cls: dv.getUint8(o), roof: dv.getUint8(o + 1), flags: dv.getUint8(o + 2), h: dv.getUint16(o + 4, true) / 10, mh: dv.getUint16(o + 6, true) / 10,
        col: [dv.getUint8(o + 8), dv.getUint8(o + 9), dv.getUint8(o + 10)], rings: [], id: ti * 4096 + arr.length };
      const nr = dv.getUint8(o + 3);
      o += 12;
      for (let r = 0; r < nr; r++) {
        const n = dv.getUint16(o, true); let x = dv.getUint16(o + 2, true), z = dv.getUint16(o + 4, true); o += 6;
        const p = new Float32Array(n * 2); p[0] = x * q; p[1] = z * q;
        for (let i = 1; i < n; i++) { x += dv.getInt16(o, true); z += dv.getInt16(o + 2, true); o += 4; p[i * 2] = x * q; p[i * 2 + 1] = z * q; }
        b.rings.push(p);
      }
      arr.push(b);
    }
    if (!noCache) { if (B.cache.size > 200) B.cache.clear(); B.cache.set(ti, arr); }
    return arr;
  }
  function bldBase(b) {
    const p = b.rings[0]; let m = 1e9;
    for (let i = 0; i < p.length; i += 2) m = Math.min(m, heightAt(p[i], p[i + 1]));
    return m;
  }
  // Collision / minimap: rasterise the real footprints into bH (cell centres, even-odd, holes respected).
  function rasterBuildings() {
    const B = G._bld; if (!B || !bH) return;
    bH.fill(0);
    const xs = [];
    let n = 0;
    for (let ti = 0; ti < B.offs.length - 1; ti++) {
      const arr = bldTile(ti, true);
      for (let k = 0; k < arr.length; k++) {
        const b = arr[k]; if (b.mh > 2.5) continue;
        const o = b.rings[0];
        let zmin = 1e9, zmax = -1e9;
        for (let i = 1; i < o.length; i += 2) { if (o[i] < zmin) zmin = o[i]; if (o[i] > zmax) zmax = o[i]; }
        const h = Math.max(1, Math.min(255, Math.round(b.h)));
        const iz0 = Math.max(0, Math.ceil(zmin / CELL - 0.5)), iz1 = Math.min(NZ - 1, Math.floor(zmax / CELL - 0.5));
        for (let iz = iz0; iz <= iz1; iz++) {
          const cz = (iz + 0.5) * CELL; xs.length = 0;
          for (let r = 0; r < b.rings.length; r++) {
            const p = b.rings[r], m = p.length;
            for (let i = 0; i < m; i += 2) {
              const j = (i + 2) % m, za = p[i + 1], zb = p[j + 1];
              if ((za <= cz) !== (zb <= cz)) xs.push(p[i] + (cz - za) / (zb - za) * (p[j] - p[i]));
            }
          }
          xs.sort((a, c) => a - c);
          for (let i = 0; i + 1 < xs.length; i += 2) {
            const ix0 = Math.max(0, Math.ceil(xs[i] / CELL - 0.5)), ix1 = Math.min(NX - 1, Math.floor(xs[i + 1] / CELL - 0.5));
            for (let ix = ix0; ix <= ix1; ix++) { const c = iz * NX + ix; if (h > bH[c]) bH[c] = h; }
          }
        }
        n++;
      }
    }
    G.nBldRaster = n;
  }
  // Shared kit: five facade families, tinted per building through vertex colours.
  const KIT_FAM = { 0: 'sand', 1: 'red', 2: 'harl', 3: 'brick', 4: 'grey', 5: 'shed', 6: 'sand', 7: 'harl', 8: 'shed', 9: 'sand' };
  const KIT_BASE = { sand: [214, 198, 170], red: [150, 104, 86], harl: [238, 236, 230], brick: [140, 96, 76], grey: [184, 186, 188], shed: [255, 255, 255] };
  function kitMats() {
    if (G._kit) return G._kit;
    const T3 = THREE;
    const mk = (map) => new T3.MeshLambertMaterial({ map: map || null, color: 0xffffff, vertexColors: true });
    G._kit = {
      wall: {
        sand: mk(makeFacadeTex(KIT_BASE.sand, 1.1)), red: mk(makeFacadeTex(KIT_BASE.red, 2.3)),
        harl: mk(makeFacadeTex(KIT_BASE.harl, 6.1)), brick: mk(makeFacadeTex(KIT_BASE.brick, 4.9)),
        grey: mk(makeFacadeTex(KIT_BASE.grey, 3.7)), shed: mk(null)
      },
      roofPitch: new T3.MeshLambertMaterial({ color: 0x3a3e46, vertexColors: true }),
      roofFlat: new T3.MeshLambertMaterial({ color: 0x303236, vertexColors: true })
    };
    return G._kit;
  }
  // Minimum-area bounding rectangle of a footprint; returns its 4 corners when the footprint
  // fills >= 80% of it (so long tenement blocks with small jogs still get a pitched roof).
  function bldRect(o) {
    const n = o.length / 2; if (n < 4) return null;
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += o[i * 2] * o[j * 2 + 1] - o[j * 2] * o[i * 2 + 1]; }
    area = Math.abs(area) / 2;
    let best = null;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ex = o[j * 2] - o[i * 2], ez = o[j * 2 + 1] - o[i * 2 + 1], L = Math.hypot(ex, ez);
      if (L < 0.5) continue;
      const ux = ex / L, uz = ez / L;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (let k = 0; k < n; k++) {
        const a = o[k * 2] * ux + o[k * 2 + 1] * uz, c = -o[k * 2] * uz + o[k * 2 + 1] * ux;
        if (a < a0) a0 = a; if (a > a1) a1 = a; if (c < b0) b0 = c; if (c > b1) b1 = c;
      }
      const ar = (a1 - a0) * (b1 - b0);
      if (!best || ar < best.ar) best = { ar, ux, uz, a0, a1, b0, b1 };
    }
    if (!best || area < best.ar * 0.8) return null;
    const { ux, uz, a0, a1, b0, b1 } = best, P2 = (a, c) => [a * ux - c * uz, a * uz + c * ux];
    return [].concat(P2(a0, b0), P2(a1, b0), P2(a1, b1), P2(a0, b1));
  }
  function meshPolyBuildings(x0, z0, x1, z1, dest) {
    const T3 = THREE, kit = kitMats(), dm = makeDetailMats();
    const packs = {}, roofP = { p: [], c: [] }, roofF = { p: [], c: [] }, shopP = { p: [], uv: [] };
    const chims = [];
    G._polyChims = chims;
    const ptx = Math.floor(((typeof P !== 'undefined' && P) ? P.x : 0) / (CELL * TS));
    const ptz = Math.floor(((typeof P !== 'undefined' && P) ? P.z : 0) / (CELL * TS));
    const B = G._bld, tw = B.tilesX;
    const tx0 = Math.floor(x0 / TS), tx1 = Math.ceil(x1 / TS), tz0 = Math.floor(z0 / TS), tz1 = Math.ceil(z1 / TS);
    let nB = 0, nReal = 0;
    function tri(dst, ax, ay, az, bx, by, bz, cx, cy, cz, wx, wy, wz, r, g, bl, uvs) {
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const flip = nx * wx + ny * wy + nz * wz < 0;
      if (flip) dst.p.push(ax, ay, az, cx, cy, cz, bx, by, bz); else dst.p.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      if (dst.c) for (let k = 0; k < 3; k++) dst.c.push(r, g, bl);
      if (dst.uv && uvs) { if (flip) dst.uv.push(uvs[0], uvs[1], uvs[4], uvs[5], uvs[2], uvs[3]); else dst.uv.push(uvs[0], uvs[1], uvs[2], uvs[3], uvs[4], uvs[5]); }
    }
    function quad(dst, a, b, c, d, w, col, uv) {
      // a,b,c,d corners [x,y,z] in order around the quad; uv 8 numbers matching
      tri(dst, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], w[0], w[1], w[2], col[0], col[1], col[2], uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]);
      tri(dst, a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], w[0], w[1], w[2], col[0], col[1], col[2], uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]);
    }
    for (let tz = tz0; tz < tz1; tz++) for (let tx = tx0; tx < tx1; tx++) {
      if (tx < 0 || tz < 0 || tx >= tw || tz >= B.tilesZ) continue;
      const near = Math.max(Math.abs(tx - ptx), Math.abs(tz - ptz)) <= 1;
      const arr = bldTile(tz * tw + tx);
      for (let k = 0; k < arr.length; k++) {
        const b = arr[k];
        const fam = (b.flags & 2) ? 'harl' : (KIT_FAM[b.cls] || 'sand');
        const base = KIT_BASE[fam], j = 0.92 + hash01(b.id & 4095, b.id >> 12, 41) * 0.1;
        const col = [Math.min(1, b.col[0] / base[0] * j), Math.min(1, b.col[1] / base[1] * j), Math.min(1, b.col[2] / base[2] * j)];
        let pk = packs[fam]; if (!pk) pk = packs[fam] = { p: [], c: [], uv: [] };
        const g0 = bldBase(b), y0 = g0 - 0.6 + (b.mh > 2.5 ? b.mh + 0.6 : 0), top = g0 + Math.max(2.5, b.h);
        const o = b.rings[0], n = o.length / 2;
        // roof form: gabled / hipped on near-rectangles, flat elsewhere
        let ridge = null;
        const rect = (b.roof && b.rings.length === 1) ? bldRect(o) : null;
        if (rect) {
          const o = rect;
          const L0 = Math.hypot(o[2] - o[0], o[3] - o[1]), L1 = Math.hypot(o[4] - o[2], o[5] - o[3]);
          const s = L0 >= L1 ? 0 : 1, sh = Math.min(L0, L1), lg = Math.max(L0, L1);
          if (sh > 3 && sh < 24) {
            const P0 = s ? 1 : 0; // ridge parallel to edge P0->P0+1
            const pi = i => [o[((P0 + i) % 4) * 2], o[((P0 + i) % 4) * 2 + 1]];
            const A = pi(0), Bp = pi(1), Cp = pi(2), D = pi(3);
            const m1 = [(Bp[0] + Cp[0]) / 2, (Bp[1] + Cp[1]) / 2], m2 = [(D[0] + A[0]) / 2, (D[1] + A[1]) / 2];
            const rh = Math.min(sh * 0.42, 4.5);
            let r1 = m1, r2 = m2;
            if (b.roof >= 2 && lg > sh) {
              const t = (sh / 2) / lg;
              r1 = [m1[0] + (m2[0] - m1[0]) * t, m1[1] + (m2[1] - m1[1]) * t];
              r2 = [m2[0] + (m1[0] - m2[0]) * t, m2[1] + (m1[1] - m2[1]) * t];
            }
            ridge = { A, B: Bp, C: Cp, D, r1, r2, m1, m2, rh, hip: b.roof >= 2, sh };
          }
        }
        const wallTop = ridge ? top - ridge.rh : top;
        // walls (all rings); ground floor shop fronts on road-facing tenement / retail edges
        for (let r = 0; r < b.rings.length; r++) {
          const p = b.rings[r], m = p.length / 2; let u = 0;
          for (let i = 0; i < m; i++) {
            const ax = p[i * 2], az = p[i * 2 + 1], bx = p[((i + 1) % m) * 2], bz = p[((i + 1) % m) * 2 + 1];
            const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
            const nx = (bz - az) / L, nz = -(bx - ax) / L;
            const v1 = (wallTop - g0) / 12, v0 = (y0 - g0) / 12, u1 = u + L / 12;
            quad(pk, [ax, y0, az], [bx, y0, bz], [bx, wallTop, bz], [ax, wallTop, az], [nx, 0, nz], col, [u, v0, u1, v0, u1, v1, u, v1]);
            if (near && r === 0 && L > 4 && (b.cls === 0 || b.cls === 1 || b.cls === 4) && b.h >= 5.5) {
              const mx = (ax + bx) / 2, mz = (az + bz) / 2;
              let road = false;
              for (let d = 3; d <= 11 && !road; d += 4) {
                const ix = Math.floor((mx + nx * d) / CELL), iz = Math.floor((mz + nz * d) / CELL);
                if (cellRoad(ix, iz)) road = true;
              }
              if (road) {
                const ox = nx * 0.07, oz = nz * 0.07, sy = g0 + 3.2;
                quad(shopP, [ax + ox, g0 - 0.3, az + oz], [bx + ox, g0 - 0.3, bz + oz], [bx + ox, sy, bz + oz], [ax + ox, sy, az + oz], [nx, 0, nz], [1, 1, 1], [0, 0, L / 8, 0, L / 8, 1, 0, 1]);
              }
            }
            u = u1;
          }
        }
        if (ridge) {
          const R = ridge, yT = wallTop, yR = top;
          const A = [R.A[0], yT, R.A[1]], Bq = [R.B[0], yT, R.B[1]], Cq = [R.C[0], yT, R.C[1]], D = [R.D[0], yT, R.D[1]];
          const r1 = [R.r1[0], yR, R.r1[1]], r2 = [R.r2[0], yR, R.r2[1]];
          const rc = [0.9 + hash01(b.id & 4095, 3, 7) * 0.1, 0.9, 0.92];
          const cx = (R.A[0] + R.C[0]) / 2, cz = (R.A[1] + R.C[1]) / 2;
          const up = (P1, P2) => { const mx = (P1[0] + P2[0]) / 2 - cx, mz = (P1[2] + P2[2]) / 2 - cz; return [mx, Math.hypot(mx, mz) * 1.2 + 0.1, mz]; };
          // long slopes A-B side and C-D side
          quad(roofP, A, Bq, r1, r2, up(A, Bq), rc);
          quad(roofP, Cq, D, r2, r1, up(Cq, D), rc);
          if (R.hip) {
            tri(roofP, Bq[0], Bq[1], Bq[2], Cq[0], Cq[1], Cq[2], r1[0], r1[1], r1[2], ...up(Bq, Cq), rc[0], rc[1], rc[2]);
            tri(roofP, D[0], D[1], D[2], A[0], A[1], A[2], r2[0], r2[1], r2[2], ...up(D, A), rc[0], rc[1], rc[2]);
          } else {
            const m1 = [R.m1[0], yR, R.m1[1]], m2 = [R.m2[0], yR, R.m2[1]];
            const g1 = up(Bq, Cq), g2 = up(D, A);
            const lB = Math.hypot(Cq[0] - Bq[0], Cq[2] - Bq[2]) / 12;
            tri(pk, Bq[0], Bq[1], Bq[2], Cq[0], Cq[1], Cq[2], m1[0], m1[1], m1[2], g1[0], 0, g1[2], col[0], col[1], col[2], [0, (yT - g0) / 12, lB, (yT - g0) / 12, lB / 2, (yR - g0) / 12]);
            tri(pk, D[0], D[1], D[2], A[0], A[1], A[2], m2[0], m2[1], m2[2], g2[0], 0, g2[2], col[0], col[1], col[2], [0, (yT - g0) / 12, lB, (yT - g0) / 12, lB / 2, (yR - g0) / 12]);
            // chimney stacks on gable ends of tenements and houses
            if (near && chims.length < 350 && (b.cls <= 3) && R.sh > 5) {
              const t = 0.1;
              chims.push({ x: m1[0] + (m2[0] - m1[0]) * t, y: yR + 0.4, z: m1[2] + (m2[2] - m1[2]) * t });
              chims.push({ x: m2[0] + (m1[0] - m2[0]) * t, y: yR + 0.4, z: m2[2] + (m1[2] - m2[2]) * t });
            }
          }
        } else {
          // flat roof: triangulated footprint (holes kept)
          const contour = [], holes = [];
          for (let i = 0; i < o.length; i += 2) contour.push(new T3.Vector2(o[i], o[i + 1]));
          for (let r = 1; r < b.rings.length; r++) { const h = [], p = b.rings[r]; for (let i = 0; i < p.length; i += 2) h.push(new T3.Vector2(p[i], p[i + 1])); holes.push(h); }
          let faces = null;
          try { faces = T3.ShapeUtils.triangulateShape(contour, holes); } catch (_) { faces = null; }
          if (faces) {
            const all = contour.concat(...holes), rc = [0.85 + hash01(b.id & 4095, 5, 9) * 0.15, 0.86, 0.88];
            for (let f = 0; f < faces.length; f++) {
              const a = all[faces[f][0]], c = all[faces[f][1]], d = all[faces[f][2]];
              tri(roofF, a.x, top, a.y, c.x, top, c.y, d.x, top, d.y, 0, 1, 0, rc[0], rc[1], rc[2]);
            }
          }
        }
        nB++; if (b.flags & 1) nReal++;
      }
    }
    function emit(pack, mat, uvOn) {
      if (!pack.p.length) return;
      const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.Float32BufferAttribute(pack.p, 3));
      if (pack.c) g.setAttribute('color', new T3.Float32BufferAttribute(pack.c, 3));
      if (uvOn && pack.uv && pack.uv.length) g.setAttribute('uv', new T3.Float32BufferAttribute(pack.uv, 2));
      g.computeVertexNormals();
      addMesh(g, mat, dest);
    }
    Object.keys(packs).forEach(f => emit(packs[f], kit.wall[f], f !== 'shed'));
    roofP.uv = null; emit(roofP, kit.roofPitch, false);
    emit(roofF, kit.roofFlat, false);
    shopP.c = null; emit(shopP, dm.shop, true);
    G.nBuild = nB; G.nBuildRealH = nReal;
  }

  function meshRegion(x0, z0, x1, z1, dest) {
    const T3 = THREE, L = mapL, Lbt = L.bt, Ls = surf;
    const vis = new Uint8Array(NX * NZ);
    const fancy = detailOn();
    const dm = fancy ? makeDetailMats() : null;
    function surfaceBoxes(pred, yOff, h) {
      const boxes = [];
      vis.fill(0);
      greedy(NX, NZ, (ax, az, x, z) => {
        const i = z * NX + x, j = az * NX + ax;
        return pred(Ls[i]) && !bH[i] && ground[i] === ground[j];
      }, vis, (x, z, w, d) => {
        boxes.push({ x: x * CELL, y: ground[z * NX + x] + yOff, z: z * CELL, w: w * CELL, h: h || 0.08, d: d * CELL });
      }, x0, z0, x1, z1);
      return boxes;
    }
    const roadPack = fancy ? meshRoadRibbons(x0, z0, x1, z1, 1, dest, { kerbs: true, pave: true, marks: true, yLift: 0.11 }) : null;
    const roadBoxes = roadPack ? roadPack.boxes.map(b => ({ x: b.x * CELL, z: b.z * CELL, w: b.w * CELL, d: b.d * CELL, y: heightAt((b.x + b.w * 0.5) * CELL, (b.z + b.d * 0.5) * CELL) + 0.08 })) : surfaceBoxes(isRoad, 0.06, 0.08);
    if (!fancy) {
      G.nRoad += roadBoxes.length;
      if (roadBoxes.length) addMesh(buildGeomBoxes(roadBoxes, { u: 8, v: 8 }), new T3.MeshLambertMaterial({ color: 0x7a7c82 }), dest);
    }
    const pathBoxes = surfaceBoxes(isPath, 0.05, 0.07);
    const railBoxes = surfaceBoxes(isRail, 0.05, 0.07);
    if (pathBoxes.length) addMesh(buildGeomBoxes(pathBoxes, { u: 4, v: 4 }), fancy ? dm.path : new T3.MeshLambertMaterial({ color: 0xc0beb8 }), dest);
    if (railBoxes.length) addMesh(buildGeomBoxes(railBoxes), fancy ? dm.rail : new T3.MeshLambertMaterial({ color: 0x3a332c }), dest);
    const byKey = new Map();
    const allBuild = [];
    G._polyChims = null;
    if (sculptOn()) { try { meshPolyBuildings(x0, z0, x1, z1, dest); } catch (e) { console.warn('GTA sculpt mesh', e); } }
    else {
    vis.fill(0);
    greedy(NX, NZ, (ax, az, x, z) => {
      const i = z * NX + x, j = az * NX + ax;
      return bH[i] && bH[i] === bH[j] && ground[i] === ground[j] && (Lbt[i] & 15) === (Lbt[j] & 15);
    }, vis, (x, z, w, d) => {
      const i = z * NX + x, ty = Lbt[i] | 0, key = (ty & 15) + ',' + (bH[i] > 12 ? 1 : 0);
      let arr = byKey.get(key); if (!arr) { arr = { ty, boxes: [], roofs: [] }; byKey.set(key, arr); }
      const y0 = ground[i], h = bH[i];
      const box = { x: x * CELL, y: y0, z: z * CELL, w: w * CELL, h: h, d: d * CELL, cx: x, cz: z, cw: w, cd: d, ty: ty };
      arr.boxes.push(box);
      arr.roofs.push({ x: x * CELL, y: y0 + h, z: z * CELL, w: w * CELL, h: (Lbt[i] & 16) ? 1.6 : 0.35, d: d * CELL, pitched: !!(Lbt[i] & 16) });
      allBuild.push(box);
      G.nBuild++;
    }, x0, z0, x1, z1);
    byKey.forEach(pack => {
      const st = facadeStyle(pack.ty);
      const wallMat = fancy && dm.wall[st] ? dm.wall[st] : new T3.MeshLambertMaterial({ color: wallCol(pack.ty) });
      const roofMat = fancy ? ((pack.ty & 16) || (pack.ty & 15) === 1 || (pack.ty & 15) === 2 || (pack.ty & 15) === 6 || (pack.ty & 15) === 9 ? dm.roofSlate : dm.roofClay) : new T3.MeshLambertMaterial({ color: roofCol(pack.ty) });
      if (pack.boxes.length) addMesh(buildGeomBoxes(pack.boxes, { u: 12, v: 12 }), wallMat, dest);
      if (pack.roofs.length) addMesh(buildGeomBoxes(pack.roofs, { u: 4, v: 4 }), roofMat, dest);
    });
    }
    if (fancy) dressRegion(x0, z0, x1, z1, dest, allBuild, roadBoxes, dm);
  }

  function cellRoad(x, z) {
    if (x < 0 || z < 0 || x >= NX || z >= NZ) return false;
    const i = z * NX + x;
    return isRoad(surf[i]) && !bH[i];
  }
  function cellWater(x, z) {
    if (x < 0 || z < 0 || x >= NX || z >= NZ) return false;
    return isWater(surf[z * NX + x]);
  }
  function cellBld(x, z) {
    if (x < 0 || z < 0 || x >= NX || z >= NZ) return false;
    return !!bH[z * NX + x];
  }

  function dressRegion(x0, z0, x1, z1, dest, buildings, roadBoxes, dm) {
    makeLampGeo();
    const Ls = surf;
    const kerbs = [], pavs = [], marks = [], shops = [];
    const lamps = [], lampHeads = [], bins = [], busP = [], busS = [], lights = [], lightH = [];
    const rails = [], chims = [], cars = [], cabins = [], trunks = [], canopies = [];
    const dirs = [[1, 0, 0], [-1, 0, Math.PI], [0, 1, Math.PI / 2], [0, -1, -Math.PI / 2]];

    // Kerbs, pavements and centre-line dashes now follow the smooth road ribbons.
    // Keep the old run-length helper only as a no-op fallback if ribbons were skipped.
    const skipGridKerbs = true;
    function emitKerbRuns(alongX, sign) {
      if (skipGridKerbs) return;
      if (alongX) {
        for (let z = z0; z < z1; z++) {
          let x = x0;
          while (x < x1) {
            while (x < x1 && !(cellRoad(x, z) && !cellRoad(x, z + sign))) x++;
            if (x >= x1) break;
            const xS = x, y = ground[z * NX + x];
            while (x < x1 && cellRoad(x, z) && !cellRoad(x, z + sign) && ground[z * NX + x] === y) x++;
            const w = (x - xS) * CELL;
            const wz = z * CELL + (sign > 0 ? CELL - 0.22 : 0);
            kerbs.push({ x: xS * CELL, y: y + 0.1, z: wz, w: w, h: 0.16, d: 0.22 });
            const nz = z + sign;
            if (!cellBld(xS, nz) && !cellWater(xS, nz) && !(nz >= 0 && nz < NZ && isPath(Ls[nz * NX + xS]))) {
              pavs.push({ x: xS * CELL, y: y + 0.05, z: z * CELL + (sign > 0 ? CELL : -1.7), w: w, h: 0.07, d: 1.7 });
            }
          }
        }
      } else {
        for (let x = x0; x < x1; x++) {
          let z = z0;
          while (z < z1) {
            while (z < z1 && !(cellRoad(x, z) && !cellRoad(x + sign, z))) z++;
            if (z >= z1) break;
            const zS = z, y = ground[z * NX + x];
            while (z < z1 && cellRoad(x, z) && !cellRoad(x + sign, z) && ground[z * NX + x] === y) z++;
            const d = (z - zS) * CELL;
            const wx = x * CELL + (sign > 0 ? CELL - 0.22 : 0);
            kerbs.push({ x: wx, y: y + 0.1, z: zS * CELL, w: 0.22, h: 0.16, d: d });
            const nx = x + sign;
            if (!cellBld(nx, zS) && !cellWater(nx, zS) && !(nx >= 0 && nx < NX && isPath(Ls[zS * NX + nx]))) {
              pavs.push({ x: x * CELL + (sign > 0 ? CELL : -1.7), y: y + 0.05, z: zS * CELL, w: 1.7, h: 0.07, d: d });
            }
          }
        }
      }
    }
    emitKerbRuns(1, 1); emitKerbRuns(1, -1); emitKerbRuns(0, 1); emitKerbRuns(0, -1);

    // Lamps, bins, bus stops, parked cars still walk the road edges, but only every few cells.
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      if (!cellRoad(x, z)) continue;
      const i = z * NX + x, y = ground[i];
      const wx = x * CELL, wz = z * CELL;
      for (let d = 0; d < 4; d++) {
        const dx = dirs[d][0], dz = dirs[d][1], ry = dirs[d][2];
        const nx = x + dx, nz = z + dz;
        if (cellRoad(nx, nz)) continue;
        const h = hash01(x, z, 11 + d);
        const midX = wx + CELL * 0.5 + dx * 1.7, midZ = wz + CELL * 0.5 + dz * 1.7, midY = y;
        if (h > 0.72 && lamps.length < 500 && (x + z) % 6 === 0) {
          lamps.push({ x: midX, y: midY + 2.2, z: midZ, ry: ry });
          lampHeads.push({ x: midX + Math.sin(ry) * 0.15, y: midY + 4.35, z: midZ + Math.cos(ry) * 0.15, ry: ry });
        } else if (h > 0.64 && h <= 0.72 && bins.length < 160 && (x + z) % 6 === 1) {
          bins.push({ x: midX, y: midY + 0.4, z: midZ, ry: ry });
        } else if (h > 0.965 && busP.length < 28 && (x % 16 === 0)) {
          busP.push({ x: midX, y: midY + 1.6, z: midZ, ry: ry });
          busS.push({ x: midX + Math.sin(ry) * 0.2, y: midY + 2.4, z: midZ + Math.cos(ry) * 0.2, ry: ry });
        }
        if (h > 0.32 && h < 0.5 && canopies.length < 900 && (x + z) % 10 === 3 && !cellBld(nx, nz) && !cellWater(nx, nz)) {
          const tx = midX + dx * 1.4, tz = midZ + dz * 1.4, sc = 0.7 + h * 0.5;
          trunks.push({ x: tx, y: midY + 1.2 * sc, z: tz, sy: sc, sx: sc, sz: sc });
          canopies.push({ x: tx, y: midY + 3.6 * sc, z: tz, sx: sc, sy: sc, sz: sc });
        }
        if (h > 0.10 && h < 0.28 && cars.length < 280 && (x + z) % 7 === 2 && !cellBld(nx, nz)) {
          const cx = wx + CELL * 0.5 + dx * 2.4, cz = wz + CELL * 0.5 + dz * 2.4;
          const col = [0x8a1c1c, 0x1c3a6a, 0xc8c8cc, 0x1c1c1c, 0x2a5a38, 0xb8a030][(x + z + d) % 6];
          cars.push({ x: cx, y: midY + 0.5, z: cz, ry: ry + Math.PI / 2, col: col });
          cabins.push({ x: cx, y: midY + 1.05, z: cz, ry: ry + Math.PI / 2 });
        }
      }
      // traffic light at a T or cross junction
      let arms = 0;
      for (let d = 0; d < 4; d++) if (cellRoad(x + dirs[d][0], z + dirs[d][1])) arms++;
      if (arms >= 3 && lights.length < 80 && hash01(x, z, 44) > 0.55 && (x + z) % 3 === 0) {
        lights.push({ x: wx + 1.2, y: y + 1.8, z: wz + 1.2 });
        lightH.push({ x: wx + 1.2, y: y + 3.9, z: wz + 1.2 });
      }
      // railings along water
      for (let d = 0; d < 4; d++) {
        if (!cellWater(x + dirs[d][0], z + dirs[d][1])) continue;
        if (rails.length >= 500) break;
        if ((x + z + d) % 2) continue;
        rails.push({
          x: wx + CELL * 0.5 + dirs[d][0] * 1.8,
          y: y + 0.55,
          z: wz + CELL * 0.5 + dirs[d][1] * 1.8,
          ry: dirs[d][2]
        });
      }
    }

    // Dashed centre lines on long, narrow road rectangles (fallback if ribbons off)
    for (let i = 0; !skipGridKerbs && i < roadBoxes.length; i++) {
      const b = roadBoxes[i], long = Math.max(b.w, b.d), short = Math.min(b.w, b.d);
      if (long < 14 || short < 6 || short > 18) continue;
      const alongX = b.w >= b.d;
      const dash = 3.2, gap = 2.4, step = dash + gap, thick = 0.16;
      if (alongX) {
        const zc = b.z + b.d * 0.5 - thick * 0.5;
        for (let x = b.x + 1; x + dash < b.x + b.w - 1; x += step)
          marks.push({ x: x, y: b.y + 0.03, z: zc, w: dash, h: 0.025, d: thick });
      } else {
        const xc = b.x + b.w * 0.5 - thick * 0.5;
        for (let z = b.z + 1; z + dash < b.z + b.d - 1; z += step)
          marks.push({ x: xc, y: b.y + 0.03, z: z, w: thick, h: 0.025, d: dash });
      }
    }

    // Parked cars along the edges of wide bays / car parks, leaving a centre aisle
    for (let i = 0; i < roadBoxes.length && cars.length < 280; i++) {
      const b = roadBoxes[i], short = Math.min(b.w, b.d);
      if (short < 16) continue;
      const alongX = b.w >= b.d;
      const edges = alongX ? [b.z + 2.8, b.z + b.d - 2.8] : [b.x + 2.8, b.x + b.w - 2.8];
      const ry = alongX ? 0 : Math.PI / 2;
      for (let e = 0; e < edges.length && cars.length < 280; e++) {
        if (alongX) {
          for (let x = b.x + 3; x + 4 < b.x + b.w && cars.length < 280; x += 6.2) {
            if (hash01(x | 0, edges[e] | 0, 19) < 0.2) continue;
            const y = heightAt(x, edges[e]);
            const col = [0x8a1c1c, 0x1c3a6a, 0xc8c8cc, 0x1c1c1c, 0x2a5a38, 0xb8a030][(x | 0) % 6];
            cars.push({ x: x, y: y + 0.5, z: edges[e], ry: ry, col: col });
            cabins.push({ x: x, y: y + 1.05, z: edges[e], ry: ry });
          }
        } else {
          for (let z = b.z + 3; z + 4 < b.z + b.d && cars.length < 280; z += 6.2) {
            if (hash01(edges[e] | 0, z | 0, 19) < 0.2) continue;
            const y = heightAt(edges[e], z);
            const col = [0x8a1c1c, 0x1c3a6a, 0xc8c8cc, 0x1c1c1c, 0x2a5a38, 0xb8a030][(z | 0) % 6];
            cars.push({ x: edges[e], y: y + 0.5, z: z, ry: ry, col: col });
            cabins.push({ x: edges[e], y: y + 1.05, z: z, ry: ry });
          }
        }
      }
    }

    // Shop fronts on road-facing walls (look up to 3 cells out past pavement)
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.h >= 5.5) {
        for (let d = 0; d < 4; d++) {
          const dx = dirs[d][0], dz = dirs[d][1];
          let facesRoad = false;
          if (dx !== 0) {
            const xx0 = dx > 0 ? b.cx + b.cw : b.cx - 1;
            for (let step = 0; step < 3 && !facesRoad; step++) {
              const xx = xx0 + dx * step;
              for (let zz = b.cz; zz < b.cz + b.cd; zz++) if (cellRoad(xx, zz)) { facesRoad = true; break; }
            }
          } else {
            const zz0 = dz > 0 ? b.cz + b.cd : b.cz - 1;
            for (let step = 0; step < 3 && !facesRoad; step++) {
              const zz = zz0 + dz * step;
              for (let xx = b.cx; xx < b.cx + b.cw; xx++) if (cellRoad(xx, zz)) { facesRoad = true; break; }
            }
          }
          // large retail footprints also get courtyard shop fronts
          if (!facesRoad && b.w * b.d > 400) {
            let blocked = false;
            if (dx !== 0) {
              const xx = dx > 0 ? b.cx + b.cw : b.cx - 1;
              for (let zz = b.cz; zz < b.cz + b.cd; zz++) if (cellBld(xx, zz) || cellWater(xx, zz)) { blocked = true; break; }
            } else {
              const zz = dz > 0 ? b.cz + b.cd : b.cz - 1;
              for (let xx = b.cx; xx < b.cx + b.cw; xx++) if (cellBld(xx, zz) || cellWater(xx, zz)) { blocked = true; break; }
            }
            if (!blocked) facesRoad = true;
          }
          if (!facesRoad) continue;
          const depth = 0.32, ht = Math.min(3.4, Math.max(3.0, b.h * 0.45));
          if (dx !== 0) {
            shops.push({
              x: dx > 0 ? b.x + b.w : b.x - depth, y: b.y, z: b.z,
              w: depth, h: ht, d: b.d
            });
          } else {
            shops.push({
              x: b.x, y: b.y, z: dz > 0 ? b.z + b.d : b.z - depth,
              w: b.w, h: ht, d: depth
            });
          }
        }
      }
      if (chims.length < 350 && b.w * b.d > 80 && hash01(b.cx, b.cz, 90) > 0.55) {
        const n = b.w * b.d > 220 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          chims.push({
            x: b.x + b.w * (0.3 + 0.4 * k + hash01(b.cx, k, 3) * 0.15),
            y: b.y + b.h + 0.9,
            z: b.z + b.d * (0.35 + hash01(k, b.cz, 5) * 0.3)
          });
        }
      }
    }

    // Near trees from the OSM tree list
    const trees = G._treeCells;
    if (trees && trees.length) {
      for (let i = 0; i + 1 < trees.length && canopies.length < 900; i += 2) {
        const cx = trees[i], cz = trees[i + 1];
        if (cx < x0 || cz < z0 || cx >= x1 || cz >= z1) continue;
        if (bH[cz * NX + cx] || isRoad(Ls[cz * NX + cx]) || isWater(Ls[cz * NX + cx])) continue;
        const y = ground[cz * NX + cx];
        const jitter = hash01(cx, cz, 2);
        const px = cx * CELL + 1.2 + jitter * 1.6, pz = cz * CELL + 1.2 + hash01(cx, cz, 3) * 1.6;
        const sc = 0.75 + hash01(cx, cz, 4) * 0.55;
        trunks.push({ x: px, y: y + 1.2 * sc, z: pz, sy: sc, sx: sc, sz: sc });
        canopies.push({ x: px, y: y + 3.6 * sc, z: pz, sx: sc, sy: sc, sz: sc });
      }
    }

    if (!skipGridKerbs) {
      if (kerbs.length > 8000) kerbs.length = 8000;
      if (pavs.length > 6000) pavs.length = 6000;
      if (kerbs.length) addMesh(buildGeomBoxes(kerbs, { u: 2, v: 1 }), dm.kerb, dest);
      if (pavs.length) addMesh(buildGeomBoxes(pavs, { u: 4, v: 4 }), dm.path, dest);
      if (marks.length) addMesh(buildGeomBoxes(marks), dm.mark, dest);
      G.nKerb = kerbs.length;
      G.nMark = marks.length;
    }
    if (shops.length) addMesh(buildGeomBoxes(shops, { u: 8, v: 3.2 }), dm.shop, dest);

    const steel = new THREE.MeshLambertMaterial({ color: 0x6a7076 });
    const black = new THREE.MeshLambertMaterial({ color: 0x222226 });
    const lampMat = new THREE.MeshLambertMaterial({ color: 0xfff4d0, emissive: 0x665522 });
    const binMat = new THREE.MeshLambertMaterial({ color: 0x2c4a38 });
    const busMat = new THREE.MeshLambertMaterial({ color: 0xc0b8a0 });
    const reds = new THREE.MeshLambertMaterial({ color: 0x8a2a1c, emissive: 0x3a0808 });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x7a8088 });
    const chimMat = new THREE.MeshLambertMaterial({ color: 0x8a5a48 });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a3a1c });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x3a7a34 });
    const carCols = [0x8a1c1c, 0x1c3a6a, 0xc8c8cc, 0x1c1c1c, 0x2a5a38, 0xb8a030];
    const carMat = new THREE.MeshLambertMaterial({ color: 0x3a4a5a });
    const cabinMat = new THREE.MeshLambertMaterial({ color: 0x1c1c22 });

    G.nLamp = addInstanced(G._geo.lamp, steel, lamps, dest, 700);
    addInstanced(G._geo.lampHead, lampMat, lampHeads, dest, 700);
    G.nBin = addInstanced(G._geo.bin, binMat, bins, dest, 220);
    addInstanced(G._geo.busPost, steel, busP, dest, 40);
    G.nBus = addInstanced(G._geo.bus, busMat, busS, dest, 40);
    addInstanced(G._geo.lightPost, steel, lights, dest, 80);
    G.nLight = addInstanced(G._geo.lightHead, reds, lightH, dest, 80);
    G.nRail = addInstanced(G._geo.rail, railMat, rails, dest, 500);
    if (G._polyChims) for (let k = 0; k < G._polyChims.length && chims.length < 350; k++) chims.push(G._polyChims[k]);
    G.nChimney = addInstanced(G._geo.chimney, chimMat, chims, dest, 350);
    G.nParked = addInstanced(G._geo.carBody, carMat, cars, dest, 280);
    addInstanced(G._geo.carCabin, cabinMat, cabins, dest, 280);
    addInstanced(G._geo.treeTrunk, trunkMat, trunks, dest, 900);
    G.nTreeNear = addInstanced(G._geo.treeCanopy, leafMat, canopies, dest, 900);
    G.nShop = shops.length;
    if (!skipGridKerbs) { G.nKerb = kerbs.length; G.nMark = marks.length; }
  }

  function refreshNear() {
    if (!G.active || !mapL || !group) return;
    const px = (typeof P !== 'undefined' && P) ? P.x : 0;
    const pz = (typeof P !== 'undefined' && P) ? P.z : 0;
    const tx = Math.floor(px / (CELL * TS));
    const tz = Math.floor(pz / (CELL * TS));
    const key = tx + ',' + tz;
    if (key === lastTile) return;
    lastTile = key;
    if (nearGroup) {
      group.remove(nearGroup);
      nearGroup.traverse(o => {
        if (o.geometry && !o.geometry.userData.shared && !o.userData.sharedGeo) o.geometry.dispose();
      });
    }
    nearGroup = new THREE.Group();
    nearGroup.name = 'gtaNear';
    const x0 = Math.max(0, (tx - TILER) * TS);
    const z0 = Math.max(0, (tz - TILER) * TS);
    const x1 = Math.min(NX, (tx + TILER + 1) * TS);
    const z1 = Math.min(NZ, (tz + TILER + 1) * TS);
    G.nBuild = 0; G.nRoad = 0; G.nKerb = 0; G.nMark = 0;
    meshRegion(x0, z0, x1, z1, nearGroup);
    group.add(nearGroup);
    try { refreshFarRoads(px, pz); } catch (_) {}
  }

  function refreshFarRoads(px, pz) {
    if (!detailOn() || !group || typeof THREE === 'undefined') return;
    const cx = Math.floor((px || 0) / CELL), cz = Math.floor((pz || 0) / CELL);
    const q = 128;
    const key = (Math.floor(cx / q) * q) + ',' + (Math.floor(cz / q) * q);
    if (key === lastFarKey) return;
    lastFarKey = key;
    if (farRoadGroup) {
      group.remove(farRoadGroup);
      farRoadGroup.traverse(o => {
        if (o.geometry && !o.geometry.userData.shared && !o.userData.sharedGeo) o.geometry.dispose();
      });
    }
    farRoadGroup = new THREE.Group();
    farRoadGroup.name = 'gtaFarRoads';
    const half = 640;
    meshRoadRibbons(cx - half, cz - half, cx + half, cz + half, 2, farRoadGroup, { kerbs: false, pave: false, marks: false, yLift: 0.05 });
    group.add(farRoadGroup);
  }

  function buildCity(C) {
    NX = C.NX || C.N; NZ = C.NZ || C.N;
    const L = C.L, Lh = L.h, Ls = L.s, Lbh = L.bh, Lwl = L.wl;
    mapL = L;
    ground = new Uint16Array(NX * NZ);
    bH = new Uint8Array(NX * NZ);
    bG = new Uint16Array(NX * NZ);
    surf = Ls;
    for (let i = 0; i < NX * NZ; i++) {
      const g = Math.max(1, Math.round(elevM(Lh[i])));
      ground[i] = g;
      if (Lbh[i]) bH[i] = Math.max(1, Math.round(bhM(Lbh[i])));
    }
    if (sculptOn()) { try { rasterBuildings(); } catch (e) { console.warn('GTA sculpt raster', e); } }
    G.places = (C.places || []).slice();
    const T3 = THREE;
    group = new T3.Group();
    group.name = 'GlenTheftAutoCity';

    // whole-map terrain at 16 m, cheap enough for a 2 GB phone; streets stay 4 m in the near tiles
    const terr = buildGrid(NX, NZ, 4, (x, z) => ground[z * NX + x], (x, z) => colOf(Ls[z * NX + x]), 0);
    addMesh(terr, new T3.MeshLambertMaterial({ vertexColors: true }), group);

    // whole-map water at 8 m (the Clyde is a landmark from far away)
    const waterBoxes = [];
    const wvis = new Uint8Array(NX * NZ);
    greedy(NX, NZ, (x0, z0, x, z) => isWater(Ls[z * NX + x]) && isWater(Ls[z0 * NX + x0]) && (x % 2 === 0) && (z % 2 === 0), wvis, (x, z, w, d) => {
      const i = z * NX + x;
      const wl = Lwl ? Math.max(ground[i] - 1, Math.round(elevM(Lwl[i]))) : ground[i] - 0.4;
      waterBoxes.push({ x: x * CELL, y: wl - 0.6, z: z * CELL, w: Math.max(2, w) * CELL, h: 0.8, d: Math.max(2, d) * CELL });
    });
    if (waterBoxes.length) {
      addMesh(buildGeomBoxes(waterBoxes), new T3.MeshPhongMaterial({ color: 0x2a6a88, transparent: true, opacity: 0.82, shininess: 40 }), group);
    }

    const trees = C.trees || [];
    G._treeCells = trees;
    const treeGroup = new T3.Group(); treeGroup.name = 'gtaTrees';
    let tc = 0;
    if (detailOn()) {
      makeLampGeo();
      const farTrunks = [], farCanopies = [];
      for (let i = 0; i + 1 < trees.length && farCanopies.length < 350; i += 18) {
        const x = trees[i], z = trees[i + 1];
        if (x < 0 || z < 0 || x >= NX || z >= NZ) continue;
        if (bH[z * NX + x] || isRoad(Ls[z * NX + x]) || isWater(Ls[z * NX + x])) continue;
        const y = ground[z * NX + x], px = x * CELL + 2, pz = z * CELL + 2;
        const sc = 1.15;
        farTrunks.push({ x: px, y: y + 1.3, z: pz, sx: sc, sy: sc, sz: sc });
        farCanopies.push({ x: px, y: y + 4.2, z: pz, sx: sc * 1.2, sy: sc * 1.2, sz: sc * 1.2 });
      }
      const trunkMat = new T3.MeshLambertMaterial({ color: 0x5a3a1c });
      const leafMat = new T3.MeshLambertMaterial({ color: 0x2d5a28 });
      addInstanced(G._geo.treeTrunk, trunkMat, farTrunks, treeGroup, 350);
      tc = addInstanced(G._geo.treeCanopy, leafMat, farCanopies, treeGroup, 350);
    } else {
      const tMat = new T3.MeshLambertMaterial({ color: 0x3a7a34 });
      const trMat = new T3.MeshLambertMaterial({ color: 0x5a3a1c });
      const tGeo = new T3.ConeGeometry(2.2, 6.5, 6);
      const trGeo = new T3.CylinderGeometry(0.28, 0.38, 2.2, 5);
      for (let i = 0; i + 1 < trees.length && tc < 2200; i += 2) {
        const x = trees[i], z = trees[i + 1];
        if (x < 0 || z < 0 || x >= NX || z >= NZ) continue;
        if (bH[z * NX + x] || isRoad(Ls[z * NX + x]) || isWater(Ls[z * NX + x])) continue;
        const y = ground[z * NX + x];
        const trunk = new T3.Mesh(trGeo, trMat); trunk.position.set(x * CELL + 2, y + 1.1, z * CELL + 2);
        const cone = new T3.Mesh(tGeo, tMat); cone.position.set(x * CELL + 2, y + 5.2, z * CELL + 2);
        treeGroup.add(trunk, cone); tc++;
      }
    }
    G.nTree = tc;
    group.add(treeGroup);
    try { if (detailOn()) buildTitanCrane(group, C); } catch (_) {}

    // No floating in-world location signs. Place names live on the HUD / map only.
    carMesh = makeCar();
    group.add(carMesh);
    try { if (jpMesh && jpMesh.parent !== group) group.add(jpMesh); } catch (_) {}
    const hemi = new T3.HemisphereLight(0xf2f4f6, 0x6e7074, 0.95);
    const sun = new T3.DirectionalLight(0xfff6ee, 0.7);
    sun.position.set(80, 220, 40);
    G._gtaHemi = hemi; G._gtaSun = sun;
    group.add(hemi, sun);
    try {
      // Lighter, longer fog so streets stay readable from a jetpack (was 280–1100).
      scene.fog = new T3.Fog(0xd2c2ae, detailOn() ? 720 : 280, detailOn() ? 2800 : 1100);
      if (typeof renderer !== 'undefined' && renderer) renderer.setClearColor(0xd2c2ae, 1);
    } catch (_) {}
    scene.add(group);
    lastTile = ''; lastFarKey = '';
    refreshNear();
    buildMapImage();
  }

  function faceLabels() { /* in-world signs removed */ }

  async function startCity() {
    try {
      if (G.ready && group) {
        G.choice = 'gta';
        try { group.visible = true; } catch (_) {}
        G.active = 1;
        enterPlay();
        return;
      }
      if (G.active) { enterPlay(); return; }
      G.choice = 'gta';
      if (typeof showScreen === 'function') showScreen('gta-load');
      setLoad(8, 'Loading Clydebank and Glasgow');
      await new Promise(r => setTimeout(r, 40));
      const C = await gtaLoad();
      try { await bldLoad(); } catch (_) {}
      setLoad(35, 'Raising the streets');
      await new Promise(r => setTimeout(r, 20));
      if (!readyTHREE()) throw new Error('THREE not ready');
      hookPhysics();
      hookCamera();
      hideVoxels();
      setLoad(55, 'Placing buildings');
      await new Promise(r => setTimeout(r, 20));
      buildCity(C);
      setLoad(85, 'Parking the car');
      const shop = findPlace('Clyde Shopping Centre') || findPlace('Clydebank') || G.places[2];
      const road = nearestRoad(shop[1], shop[2]);
      const x = road[0] * CELL + 2, z = road[1] * CELL + 2, y = heightAt(x, z);
      let yaw = 0;
      if (isRoad(surf[road[1] * NX + Math.min(NX - 1, road[0] + 1)])) yaw = Math.PI / 2;
      G.spawn = { x, y, z, yaw, place: shop[0] };
      placeCar(x, y, z, yaw);
      placePlayer(x + 3.5, y, z + 1.2, yaw);
      G.active = 1; G.ready = 1;
      lastTile = ''; lastFarKey = '';
      try { refreshNear(); } catch (_) {}
      enterPlay();
      setLoad(100, 'Ready');
      setTimeout(stopLoad, 400);
    } catch (e) {
      G.err = String(e && e.message || e);
      console.warn('GlenTheftAuto failed', e);
      const tip = $('gtaLoadTip');
      if (tip) tip.textContent = 'Could not load the city';
    }
  }

  function clearHands() {
    try { selId = 0; heldId = -1; } catch (_) {}
    try { if (typeof setHeld === 'function') setHeld(0); } catch (_) {}
    try { if (typeof inv !== 'undefined' && inv && typeof T !== 'undefined' && T.DIRT != null) inv[T.DIRT] = 0; } catch (_) {}
    try {
      const el = $('itemName');
      if (el) { el.textContent = ''; el.style.display = 'none'; }
    } catch (_) {}
    try {
      if (typeof camera !== 'undefined' && camera && camera.children) {
        for (let i = 0; i < camera.children.length; i++) camera.children[i].visible = false;
      }
    } catch (_) {}
    try {
      if (typeof scene !== 'undefined' && scene) scene.traverse(o => {
        if (o.userData && (o.userData.fpArm1259 || o.userData.fpVm1259 || o.userData.fpGrip1259)) o.visible = false;
      });
    } catch (_) {}
  }

  function enterPlay() {
    try { started = true; paused = false; dead = false; menuOpen = false; } catch (_) {}
    try { if (typeof showScreen === 'function') showScreen('none'); } catch (_) {}
    try { document.body.classList.remove('inmenu'); document.body.classList.add('gta1524'); } catch (_) {}
    try { if (typeof food !== 'undefined') food = 20; } catch (_) {}
    try { if (typeof weather !== 'undefined' && weather) weather.type = 'clear'; } catch (_) {}
    hideVoxels();
    clearHands();
    setPlaceHud(G.spawn && G.spawn.place || 'Clydebank');
    try { if (typeof P !== 'undefined') W.P = P; } catch (_) {}
    try { hookUpdateSky(); hookLateFog(); applyGtaFog(); } catch (_) {}
    giveJetpack();
    syncHint();
    syncTouchPad();
    try { if (!document.pointerLockElement && typeof canvas !== 'undefined' && canvas && !((typeof touchMode !== 'undefined') && touchMode)) canvas.requestPointerLock(); } catch (_) {}
    hookFrameLabels();
  }

  let labelHooked = 0;
  function hookFrameLabels() {
    if (labelHooked || typeof renderer === 'undefined' || !renderer || !renderer.render) return;
    const pr = renderer.render;
    if (pr.__gta1524) { labelHooked = 1; return; }
    const w = function () {
      if (G.active) {
        try { hideGlenPause(); } catch (_) {}
        try { refreshNear(); } catch (_) {}
        try { clearHands(); } catch (_) {}
        try { if (typeof food !== 'undefined') food = 20; } catch (_) {}
        try { setPlaceHud(); } catch (_) {}
        try { pollPadCar(); } catch (_) {}
        try { if (G.paused) drawPauseMap(); else drawMiniMap(); } catch (_) {}
        try { updateJetpackMesh(); } catch (_) {}
        try { syncTouchPad(); } catch (_) {}
        try { hookUpdateSky(); hookLateFog(); applyGtaFog(); } catch (_) {}
      }
      return pr.apply(this, arguments);
    };
    w.__gta1524 = 1;
    try { if (pr.__gtaFogLate) w.__gtaFogLate = pr.__gtaFogLate; } catch (_) {}
    try { Object.keys(pr).forEach(k => { if (!(k in w)) try { w[k] = pr[k]; } catch (_) {} }); } catch (_) {}
    renderer.render = w;
    labelHooked = 1;
  }

  function hideViewmodel() {
    try { heldId = -1; selId = 0; } catch (_) {}
    try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = false; } catch (_) {}
    try {
      if (typeof camera !== 'undefined' && camera && camera.children) {
        for (let i = 0; i < camera.children.length; i++) camera.children[i].visible = false;
      }
    } catch (_) {}
    try {
      scene.traverse(o => {
        if (o.userData && (o.userData.fpArm1259 || o.userData.fpVm1259 || o.userData.fpGrip1259)) o.visible = false;
      });
    } catch (_) {}
  }

  G.player = function () { try { return P; } catch (_) { return null; } };
  G.detailOn = detailOn;
  G.dressStats = function () {
    return { nBuild: G.nBuild, nRoad: G.nRoad, nLamp: G.nLamp || 0, nParked: G.nParked || 0, nTreeNear: G.nTreeNear || 0, nKerb: G.nKerb || 0, nShop: G.nShop || 0, nMark: G.nMark || 0, nChimney: G.nChimney || 0, nBin: G.nBin || 0, titan: G.titan || null };
  };
  G.start = startCity;
  G.gotoPlace = gotoPlace;
  G.toggleCar = toggleCar;
  G.toggleJetpack = toggleJetpack;
  G.giveJetpack = giveJetpack;
  G.drive = drive;
  G.jetpackFly = jetpackFly;
  G.padTrigger = padTrigger;
  G.findPlace = findPlace;
  G.heightAt = function (x, z) { return heightAt(x, z); };
  G.setCam = function (x, y, z, lx, ly, lz) {
    G.inCar = 0;
    G.lockCam = { x: x, y: y, z: z, lx: lx, ly: ly, lz: lz };
    if (typeof camera === 'undefined') return;
    camera.position.set(x, y, z);
    camera.lookAt(lx, ly, lz);
    camera.updateMatrixWorld(true);
    hideViewmodel();
  };
  G.clearCam = function () { G.lockCam = null; };

  /* ---------- maps from the existing OSM bake (not a photo texture) ---------- */
  let mapImg = null, mapW = 0, mapH = 0, mapStep = 2;
  const mapView = { z: 2.4, cx: 0, cz: 0, drag: 0, dx: 0, dy: 0 };
  const palS = {
    0: [74, 106, 58], 1: [61, 107, 50], 2: [122, 124, 130], 3: [122, 124, 130],
    4: [192, 190, 184], 5: [42, 90, 122], 6: [50, 110, 150], 7: [45, 74, 40],
    8: [74, 122, 56], 11: [122, 124, 130], 12: [58, 51, 44], 16: [184, 182, 176],
    20: [192, 190, 184], 21: [90, 98, 72], 22: [184, 182, 176]
  };

  function buildMapImage() {
    if (!ground || !surf || !NX) return;
    mapStep = NX > 3000 ? 2 : 1;
    mapW = Math.ceil(NX / mapStep);
    mapH = Math.ceil(NZ / mapStep);
    const cv = document.createElement('canvas');
    cv.width = mapW; cv.height = mapH;
    const ctx = cv.getContext('2d');
    const im = ctx.createImageData(mapW, mapH);
    const d = im.data;
    let gmin = 1e9, gmax = 0;
    for (let i = 0; i < ground.length; i++) { const g = ground[i]; if (g < gmin) gmin = g; if (g > gmax) gmax = g; }
    const gr = (gmax - gmin) || 1;
    for (let z = 0; z < mapH; z++) {
      const iz = Math.min(NZ - 1, z * mapStep);
      for (let x = 0; x < mapW; x++) {
        const ix = Math.min(NX - 1, x * mapStep);
        const i = iz * NX + ix;
        const s = (surf[i] & 127);
        let c = palS[s] || palS[0];
        if (bH[i]) c = [190, 118, 98];
        const sh = 0.78 + 0.22 * ((ground[i] - gmin) / gr);
        const o = (z * mapW + x) * 4;
        d[o] = Math.min(255, c[0] * sh);
        d[o + 1] = Math.min(255, c[1] * sh);
        d[o + 2] = Math.min(255, c[2] * sh);
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    mapImg = cv;
  }

  function worldToMap(x, z) {
    return { x: (x / CELL) / mapStep, y: (z / CELL) / mapStep };
  }

  function centerMapOnPlayer() {
    if (typeof P === 'undefined' || !P) { mapView.cx = mapW / 2; mapView.cz = mapH / 2; return; }
    const p = worldToMap(P.x, P.z);
    mapView.cx = p.x; mapView.cz = p.y;
  }

  function drawPauseMap() {
    const cv = $('gtaMapCanvas');
    if (!cv || !mapImg) return;
    const wrap = $('gtaMapWrap');
    const laid = !!(wrap && wrap.clientWidth >= 40 && wrap.clientHeight >= 40);
    if (!laid) {
      try { requestAnimationFrame(drawPauseMap); } catch (_) {}
      return;
    }
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0a1210';
    ctx.fillRect(0, 0, w, h);
    const sc = mapView.z * (w / mapW);
    const sx = w / 2 - mapView.cx * sc;
    const sy = h / 2 - mapView.cz * sc;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mapImg, sx, sy, mapW * sc, mapH * sc);
    if (typeof P !== 'undefined' && P) {
      const p = worldToMap(P.x, P.z);
      const px = sx + p.x * sc, py = sy + p.y * sc;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(P.yaw || 0);
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(8, 10); ctx.lineTo(0, 5); ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fillStyle = '#e01818';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawMiniMap() {
    const cv = $('gtaMiniCanvas');
    if (!cv || !mapImg || !G.active || G.paused) return;
    const S = 148;
    if (cv.width !== S) { cv.width = S; cv.height = S; }
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0a1210';
    ctx.fillRect(0, 0, S, S);
    if (typeof P === 'undefined' || !P) return;
    const p = worldToMap(P.x, P.z);
    const mpp = 1.15; // px per map-pixel (~9 m at step 2) so nearby streets read clearly
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, S, S); ctx.clip();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(-(P.yaw || 0));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mapImg, -p.x * mpp, -p.y * mpp, mapW * mpp, mapH * mpp);
    ctx.restore();
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fillStyle = '#e01818';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(232,197,106,.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, S - 2, S - 2);
  }

  function hookPauseMapInput() {
    const wrap = $('gtaMapWrap');
    if (!wrap || wrap.__gtaMap) return;
    wrap.__gtaMap = 1;
    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      const f = e.deltaY > 0 ? 0.86 : 1.16;
      mapView.z = Math.max(0.6, Math.min(12, mapView.z * f));
      drawPauseMap();
    }, { passive: false });
    const down = (e) => {
      mapView.drag = 1;
      mapView.dx = e.clientX;
      mapView.dy = e.clientY;
      wrap.style.cursor = 'grabbing';
      try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
    };
    const move = (e) => {
      if (!mapView.drag) return;
      const wrapW = wrap.clientWidth || 800;
      const sc = mapView.z * (wrapW / (mapW || 1));
      mapView.cx -= (e.clientX - mapView.dx) / Math.max(0.001, sc);
      mapView.cz -= (e.clientY - mapView.dy) / Math.max(0.001, sc);
      mapView.dx = e.clientX; mapView.dy = e.clientY;
      drawPauseMap();
    };
    const up = () => { mapView.drag = 0; wrap.style.cursor = 'grab'; };
    wrap.addEventListener('pointerdown', down);
    wrap.addEventListener('pointermove', move);
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
  }

  // If the title menu is already on screen, hookShowScreen alone will not
  // move the player: it only wraps later showScreen('title') calls, and the
  // main game already opened the title before this IIFE ran. Replay title
  // once the hook and #scr-pick exist so the hook can send them to pick.
  // Never pull someone out of a world (screen === 'none') or off loading /
  // create / worlds / settings.
  function catchTitleIfWaiting() {
    return showPickIfIdle();
  }

  function boot() {
    injectUI();
    hookShowScreen();
    hookSetPause();
    hookPadPause();
    hookPad();
    hookKeys(); hookOpenMenu(); hookTouchY();
    hookLandscapeForPick();
    catchTitleIfWaiting();
    if (autoGta && typeof showScreen === 'function' && typeof screen !== 'undefined' && (screen === 'title' || screen === 'pick' || screen === 'boot')) {
      G.choice = 'gta'; startCity();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { boot(); } catch (e) { G.err = String(e); } });
  else try { boot(); } catch (e) { G.err = String(e); }
  // showScreen is defined later in this file; retry until it exists
  let n = 0, caught = 0;
  const iv = setInterval(() => {
    try {
      injectUI();
      hookShowScreen();
      hookSetPause();
      hookPadPause();
      hookPad();
      hookKeys(); hookOpenMenu(); hookTouchY();
      hookLandscapeForPick();
      injectTouchDrive();
      hookUpdateSky();
      hookLateFog();
      if (G.active) { try { applyGtaFog(); } catch (_) {} }
      if (!caught && $('scr-pick') && !G.choice && !W.__noGTA1524) {
        showPickIfIdle();
        if (typeof showScreen === 'function' && showScreen.__gta1524) {
          caught = 1;
        }
      }
    } catch (e) { G.err = String(e); }
    if (!G.active && ++n > 200 && caught) clearInterval(iv);
  }, 50);
})(typeof window !== 'undefined' ? window : this);
