/* ===================== GLX-GTA1524 (v1.2.218): GlenTheftAuto, a second game on the Glencraft engine =====================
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
    '#gtaPause .gtaPauseLogo{width:min(280px,46vw);height:auto;margin:4px 0 8px;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5))}',
    '#gtaPause .gtaTitle{margin-bottom:10px}',
    '#gtaMapWrap{position:relative;width:min(860px,92vw);height:min(48vh,420px);background:#0a1210;border:1px solid rgba(232,197,106,.4);border-radius:8px;overflow:hidden;touch-action:none;cursor:grab}',
    '#gtaMapWrap canvas,#gtaMapCanvas{display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important}',
    '#gtaMapTools{display:flex;gap:8px;margin:8px 0 12px}',
    '#gtaMapTools .gtaBtn{padding:8px 14px;font-size:16px;letter-spacing:.08em}',
    '#gtaPause .gtaMenuCol{width:min(420px,86vw)}',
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
      '</div>';
    (document.body || document.documentElement).appendChild(ov);
    $('gtaResume').addEventListener('click', () => gtaSetPause(false));
    $('gtaSwitchGlen').addEventListener('click', () => switchToGlencraft());
    $('gtaQuitMenu').addEventListener('click', () => quitToGtaMenu());
    $('gtaMapZoomIn').addEventListener('click', () => { mapView.z = Math.min(12, mapView.z * 1.4); drawPauseMap(); });
    $('gtaMapZoomOut').addEventListener('click', () => { mapView.z = Math.max(0.6, mapView.z / 1.4); drawPauseMap(); });
    hookPauseMapInput();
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
      case 1: return [0x3d, 0x6b, 0x32];
      case 2: case 3: return [0x2a, 0x2a, 0x2c];
      case 4: case 20: return [0x8a, 0x86, 0x80];
      case 5: case 6: return [0x2a, 0x5a, 0x7a];
      case 7: return [0x2d, 0x4a, 0x28];
      case 8: case 23: return [0x4a, 0x7a, 0x38];
      case 9: case 17: return [0xc2, 0xb2, 0x80];
      case 10: return [0x5a, 0x6a, 0x52];
      case 11: case 16: case 22: return [0x5c, 0x5c, 0x58];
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
  function isPath(s) { s = s & 127; return s === 4 || s === 20; }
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

  function buildGeomBoxes(boxes) {
    // boxes: {x,y,z,w,h,d} in metres, y = bottom
    const pos = [], nor = [], idx = [];
    let b = 0;
    function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz) {
      const i = pos.length / 3;
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      for (let k = 0; k < 4; k++) nor.push(nx, ny, nz);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    for (let i = 0; i < boxes.length; i++) {
      const o = boxes[i], x0 = o.x, y0 = o.y, z0 = o.z, x1 = o.x + o.w, y1 = o.y + o.h, z1 = o.z + o.d;
      quad(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, 0, 1, 0);
      quad(x0, y0, z1, x1, y0, z1, x1, y0, z0, x0, y0, z0, 0, -1, 0);
      quad(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, 0, 0, -1);
      quad(x0, y0, z1, x0, y1, z1, x1, y1, z1, x1, y0, z1, 0, 0, 1);
      quad(x0, y0, z1, x0, y0, z0, x0, y1, z0, x0, y1, z1, -1, 0, 0);
      quad(x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0, 1, 0, 0);
      b++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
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

  let group = null, carMesh = null, ground = null, bH = null, bG = null, surf = null, NX = 0, NZ = 0, mapL = null, nearGroup = null, lastTile = "";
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

  function meshRegion(x0, z0, x1, z1, dest) {
    const T3 = THREE, L = mapL, Lbt = L.bt, Lwl = L.wl, Ls = surf;
    const vis = new Uint8Array(NX * NZ);
    function surfaceBoxes(pred, yOff) {
      const boxes = [];
      vis.fill(0);
      greedy(NX, NZ, (ax, az, x, z) => {
        const i = z * NX + x, j = az * NX + ax;
        return pred(Ls[i]) && !bH[i] && ground[i] === ground[j];
      }, vis, (x, z, w, d) => {
        boxes.push({ x: x * CELL, y: ground[z * NX + x] + yOff, z: z * CELL, w: w * CELL, h: 0.08, d: d * CELL });
      }, x0, z0, x1, z1);
      return boxes;
    }
    const roadBoxes = surfaceBoxes(isRoad, 0.06);
    const pathBoxes = surfaceBoxes(isPath, 0.05);
    const railBoxes = surfaceBoxes(isRail, 0.05);
    G.nRoad += roadBoxes.length;
    if (roadBoxes.length) addMesh(buildGeomBoxes(roadBoxes), new T3.MeshLambertMaterial({ color: 0x2c2c30 }), dest);
    if (pathBoxes.length) addMesh(buildGeomBoxes(pathBoxes), new T3.MeshLambertMaterial({ color: 0x8a8680 }), dest);
    if (railBoxes.length) addMesh(buildGeomBoxes(railBoxes), new T3.MeshLambertMaterial({ color: 0x3a332c }), dest);
    const byKey = new Map();
    vis.fill(0);
    greedy(NX, NZ, (ax, az, x, z) => {
      const i = z * NX + x, j = az * NX + ax;
      return bH[i] && bH[i] === bH[j] && ground[i] === ground[j] && (Lbt[i] & 15) === (Lbt[j] & 15);
    }, vis, (x, z, w, d) => {
      const i = z * NX + x, ty = Lbt[i] | 0, key = (ty & 15) + ',' + (bH[i] > 12 ? 1 : 0);
      let arr = byKey.get(key); if (!arr) { arr = { ty, boxes: [], roofs: [] }; byKey.set(key, arr); }
      const y0 = ground[i], h = bH[i];
      arr.boxes.push({ x: x * CELL, y: y0, z: z * CELL, w: w * CELL, h: h, d: d * CELL });
      arr.roofs.push({ x: x * CELL, y: y0 + h, z: z * CELL, w: w * CELL, h: (Lbt[i] & 16) ? 1.6 : 0.35, d: d * CELL });
      G.nBuild++;
    }, x0, z0, x1, z1);
    byKey.forEach(pack => {
      if (pack.boxes.length) addMesh(buildGeomBoxes(pack.boxes), new T3.MeshLambertMaterial({ color: wallCol(pack.ty) }), dest);
      if (pack.roofs.length) addMesh(buildGeomBoxes(pack.roofs), new T3.MeshLambertMaterial({ color: roofCol(pack.ty) }), dest);
    });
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
      nearGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    nearGroup = new THREE.Group();
    nearGroup.name = 'gtaNear';
    const x0 = Math.max(0, (tx - TILER) * TS);
    const z0 = Math.max(0, (tz - TILER) * TS);
    const x1 = Math.min(NX, (tx + TILER + 1) * TS);
    const z1 = Math.min(NZ, (tz + TILER + 1) * TS);
    G.nBuild = 0; G.nRoad = 0;
    meshRegion(x0, z0, x1, z1, nearGroup);
    group.add(nearGroup);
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
    const tMat = new T3.MeshLambertMaterial({ color: 0x2d5a28 });
    const trMat = new T3.MeshLambertMaterial({ color: 0x5a3a1c });
    const tGeo = new T3.ConeGeometry(2.2, 6.5, 6);
    const trGeo = new T3.CylinderGeometry(0.28, 0.38, 2.2, 5);
    const treeGroup = new T3.Group(); treeGroup.name = 'gtaTrees';
    let tc = 0;
    for (let i = 0; i + 1 < trees.length && tc < 2200; i += 2) {
      const x = trees[i], z = trees[i + 1];
      if (x < 0 || z < 0 || x >= NX || z >= NZ) continue;
      if (bH[z * NX + x] || isRoad(Ls[z * NX + x]) || isWater(Ls[z * NX + x])) continue;
      const y = ground[z * NX + x];
      const trunk = new T3.Mesh(trGeo, trMat); trunk.position.set(x * CELL + 2, y + 1.1, z * CELL + 2);
      const cone = new T3.Mesh(tGeo, tMat); cone.position.set(x * CELL + 2, y + 5.2, z * CELL + 2);
      treeGroup.add(trunk, cone); tc++;
    }
    G.nTree = tc;
    group.add(treeGroup);

    // No floating in-world location signs. Place names live on the HUD / map only.
    carMesh = makeCar();
    group.add(carMesh);
    try { if (jpMesh && jpMesh.parent !== group) group.add(jpMesh); } catch (_) {}
    const hemi = new T3.HemisphereLight(0xc8d8f0, 0x3a4a30, 0.7);
    const sun = new T3.DirectionalLight(0xfff0d0, 0.85);
    sun.position.set(80, 160, 40);
    group.add(hemi, sun);
    try {
      scene.fog = new T3.Fog(0x8aa3b8, 280, 1100);
    } catch (_) {}
    scene.add(group);
    lastTile = '';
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
      lastTile = '';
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
      }
      return pr.apply(this, arguments);
    };
    w.__gta1524 = 1;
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
    0: [74, 106, 58], 1: [61, 107, 50], 2: [42, 42, 44], 3: [60, 60, 64],
    4: [138, 134, 128], 5: [42, 90, 122], 6: [50, 110, 150], 7: [45, 74, 40],
    8: [74, 122, 56], 11: [92, 92, 88], 12: [58, 51, 44], 16: [92, 92, 88],
    20: [138, 134, 128], 21: [90, 98, 72], 22: [92, 92, 88]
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
      hookPad();
      hookKeys(); hookOpenMenu(); hookTouchY();
      hookLandscapeForPick();
      injectTouchDrive();
      if (!caught && $('scr-pick') && !G.choice && !W.__noGTA1524) {
        showPickIfIdle();
        if (typeof showScreen === 'function' && showScreen.__gta1524) {
          caught = 1;
          clearInterval(iv);
          return;
        }
      }
    } catch (e) { G.err = String(e); }
    if (++n > 200) clearInterval(iv);
  }, 50);
})(typeof window !== 'undefined' ? window : this);
