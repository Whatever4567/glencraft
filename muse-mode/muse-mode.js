/* Glencraft Muse Mode (Grook / Meta AI): centred menu stack + Muse badge.
   Additive overlay only. In this Muse build the PLAY IN MUSE MODE button
   marks that you are already in Muse Mode; on the main Glencraft site the
   same button links here. */
(function () {
  'use strict';
  if (window.__glencraftMuseMode) return;
  window.__glencraftMuseMode = { ver: 'muse-2', applied: 0 };

  function badge(parent) {
    if (!parent || parent.querySelector(':scope > .muse-badge')) return;
    var b = document.createElement('div');
    b.className = 'muse-badge';
    b.setAttribute('data-testid', 'muse-mode-badge');
    b.innerHTML = 'Muse Mode<small>Updated by Meta AI</small>';
    var logo = parent.querySelector('.glogo');
    if (logo && logo.nextSibling) parent.insertBefore(b, logo.nextSibling);
    else parent.appendChild(b);
  }

  function museButton() {
    var b = document.getElementById('museModeBtn');
    if (b) return b;
    b = document.createElement('button');
    b.id = 'museModeBtn';
    b.className = 'tile';
    b.setAttribute('data-testid', 'title-muse-mode-button');
    b.innerHTML = 'Play in Muse Mode<small>Updated by Meta AI</small>';
    var inMuse = /glencraft-muse/.test(location.pathname);
    b.title = inMuse ? 'You are playing the Muse Mode edition, updated by Meta AI'
                     : 'Play the Muse Mode edition, updated by Meta AI';
    b.addEventListener('click', function () {
      if (inMuse) { var play = document.getElementById('playBtn'); if (play) play.click(); }
      else location.href = 'https://whatever4567.github.io/glencraft-muse/';
    });
    return b;
  }

  var ORDER = [
    /^play( game)?$/i,
    /^play in muse mode/i,
    /^zombies$/i,
    /^map editor$/i,
    /^creator mode$/i,
    /^settings$/i,
    /^patch notes$/i
  ];
  function rank(el) {
    var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    for (var i = 0; i < ORDER.length; i++) if (ORDER[i].test(t)) return i;
    return 99;
  }

  function apply() {
    var title = document.getElementById('scr-title');
    if (title) {
      var col = title.querySelector('.titlecol') || title;
      if (/glencraft-muse/.test(location.pathname)) badge(col);
      var box = document.getElementById('m65btns');
      var play = document.getElementById('playBtn');
      if (box && play && play.parentNode === box) {
        var mb = museButton();
        if (mb.parentNode !== box) box.insertBefore(mb, play.nextSibling);
        // Stable reorder of known menu buttons into the approved stack.
        var kids = Array.prototype.slice.call(box.children);
        var sorted = kids.slice().sort(function (a, b) { return rank(a) - rank(b); });
        var changed = sorted.some(function (el, i) { return el !== kids[i]; });
        if (changed) sorted.forEach(function (el) { box.appendChild(el); });
        window.__glencraftMuseMode.applied = 1;
      }
    }
    var inMuse = /glencraft-muse/.test(location.pathname);
    if (inMuse) ['scr-boot', 'scr-loading'].forEach(function (id) {
      var scr = document.getElementById(id);
      if (scr) badge(scr);
    });
    // New Glencraft logo on every menu panel.
    document.querySelectorAll('.ovl .panel, .npanel').forEach(function (panel) {
      if (!panel.querySelector(':scope > .muse-logo')) {
        var lg = document.createElement('div');
        lg.className = 'muse-logo';
        panel.insertBefore(lg, panel.firstChild);
      }
    });
    var credit = document.getElementById('glx344credit');
    if (credit && /glencraft-muse/.test(location.pathname) && credit.textContent.indexOf('Muse Mode') === -1) {
      credit.textContent = credit.textContent + ' · Muse Mode by Meta AI';
    }
  }

  function boot() {
    apply();
    var tries = 0;
    var iv = setInterval(function () {
      apply();
      if (++tries > 240) clearInterval(iv); // ~2min of late menu scripts
    }, 500);
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () { apply(); });
      var title = document.getElementById('scr-title');
      if (title) obs.observe(title, { childList: true, subtree: true });
      setTimeout(function () { obs.disconnect(); }, 180000);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
