// Installing on phones (iOS and Android), and behaving well once installed:
// install prompt on Android, Add to Home Screen steps on iPhone/iPad, notifications on iPhone only after
// installing, safe areas, refresh when the app comes back to the front, and home-screen shortcuts.
(function () {
  'use strict';
  var A = window.MF_APP, S = A.state, t = A.t, esc = A.esc;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  var ua = navigator.userAgent || '';
  var isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  var deferred = null;

  var root = document.documentElement;
  root.classList.toggle('ios', isIOS);
  root.classList.toggle('android', isAndroid);
  root.classList.toggle('standalone', standalone());
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) root.classList.add('nofs'); // iPhone has no full screen for web pages

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; rerender(); });
  window.addEventListener('appinstalled', function () { deferred = null; ls('mf_installed', '1'); rerender(); A.toast(esc(t('pwa_done'))); });
  function rerender() { if (S.view === 'home' || S.view === 'account') A.render && A.render(); }

  function canInstall() { return !standalone() && (!!deferred || isIOS); }
  function install() {
    if (isIOS) { iosSteps(); return; }
    if (deferred) { deferred.prompt(); deferred.userChoice.then(function (c) { if (c && c.outcome === 'accepted') ls('mf_installed', '1'); deferred = null; rerender(); }); return; }
    A.modal('<h2>' + esc(t('pwa_t')) + '</h2><p>' + esc(t('pwa_other')) + '</p><div class="mbtns"><button type="button" class="btn s" data-act="closemodal">' + esc(t('c_close')) + '</button></div>');
  }
  var SHARE = '<svg class="pw-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l4 4-1.4 1.4L13 6.8V15h-2V6.8L9.4 8.4 8 7z"/><path d="M6 10h3v2H7v8h10v-8h-2v-2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1z"/></svg>';
  var ADD = '<svg class="pw-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h14V5zm6 3h2v3h3v2h-3v3h-2v-3H8v-2h3z"/></svg>';
  function iosSteps(why) {
    A.modal('<h2>' + esc(t('pwa_ios_t')) + '</h2>' + (why === 'push' ? '<div class="notice info"><div>' + esc(t('pwa_ios_push')) + '</div></div>' : '<p class="sub">' + esc(t('pwa_why')) + '</p>') +
      '<ol class="pw-steps"><li>' + SHARE + '<span>' + esc(t('pwa_ios_1')) + '</span></li><li>' + ADD + '<span>' + esc(t('pwa_ios_2')) + '</span></li><li><img src="icons/apple-touch-icon.png" alt="" class="pw-app"><span>' + esc(t('pwa_ios_3')) + '</span></li></ol>' +
      '<p class="sub">' + esc(t('pwa_ios_keep')) + '</p><div class="mbtns"><button type="button" class="btn s" data-act="closemodal">' + esc(t('c_close')) + '</button></div>');
  }

  /* home list banner (dismissible) and the Account card */
  function banner() {
    if (!canInstall() || ls('mf_pwa_hide')) return '';
    return '<div class="pw-ban"><img src="icons/icon-192.png" alt=""><div class="pw-tx"><b>' + esc(t('pwa_t')) + '</b><div class="sub">' + esc(t('pwa_b')) + '</div>' +
      '<button type="button" class="btn s" data-act="pwainstall">' + esc(t(isIOS ? 'pwa_how' : 'pwa_install')) + '</button></div><button type="button" class="pw-x" data-act="pwahide" aria-label="' + esc(t('c_close')) + '">×</button></div>';
  }
  function accountCard() {
    if (!canInstall()) return '';
    return '<div class="acard cta pw-acc"><img src="icons/icon-192.png" alt=""><div><b>' + esc(t('pwa_t')) + '</b><div class="sub">' + esc(t('pwa_b')) + '</div><button type="button" class="btn s" data-act="pwainstall">' + esc(t(isIOS ? 'pwa_how' : 'pwa_install')) + '</button></div></div>';
  }

  /* the app may sit open for days on a phone: refresh the data when it comes back to the front */
  var hiddenAt = 0, day = new Date().toDateString();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    var newDay = new Date().toDateString() !== day;
    if (S.view === 'tv') { if (newDay) location.reload(); return; }
    if (newDay || (hiddenAt && Date.now() - hiddenAt > 20 * 60 * 1000)) { day = new Date().toDateString(); if (A.reload) A.reload(); }
  });

  /* safe areas (notch, home bar) as numbers, for the TV screen */
  function insets() {
    var p = document.getElementById('pw-probe');
    if (!p) { p = document.createElement('div'); p.id = 'pw-probe'; document.body.appendChild(p); }
    var cs = getComputedStyle(p);
    return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  }

  /* ---------- the moon: used for every loading indicator ---------- */
  var MID = 0;
  function moonD(p) { // lit part of the moon for phase p (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter)
    p = ((p % 1) + 1) % 1; if (p < 0.015 || p > 0.985) return 'M16 16Z';
    var rx = Math.abs(Math.cos(p * 2 * Math.PI)) * 11, w = p < 0.5, sw = w ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1);
    return 'M16 5A11 11 0 0 ' + (w ? 1 : 0) + ' 16 27A' + rx.toFixed(2) + ' 11 0 0 ' + sw + ' 16 5Z';
  }
  function moonSvg() { // dark disc, glowing lit part, craters only on the lit part
    var id = 'mc' + (++MID);
    return '<svg viewBox="0 0 32 32" class="msvg" aria-hidden="true"><defs><clipPath id="' + id + '"><path class="mclip" d="M16 16Z"/></clipPath></defs>' +
      '<circle cx="16" cy="16" r="11" class="mdark"/><path class="mlit" d="M16 16Z"/>' +
      '<g clip-path="url(#' + id + ')" class="mcr"><circle cx="12.5" cy="12" r="2.4"/><circle cx="19.5" cy="18.5" r="3"/><circle cx="13.5" cy="20.5" r="1.5"/><circle cx="20" cy="11" r="1.2"/><circle cx="9.6" cy="16.6" r="1"/></g></svg>';
  }
  function setMoon(el, p) { var d = moonD(p); var a = el.querySelector('.mlit'), b = el.querySelector('.mclip'); if (a) a.setAttribute('d', d); if (b) b.setAttribute('d', d); }
  (function loop() { // every .moonld on screen waxes and wanes together
    function f(now) {
      var els = document.querySelectorAll('.moonld');
      for (var i = 0; i < els.length; i++) { if (!els[i].firstChild) els[i].innerHTML = moonSvg(); setMoon(els[i], now / 2600); }
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  })();
  var PTR = {};
  /* pull down to refresh (the installed app has no reload button, and iPhone has no pull-to-refresh of its own).
     The indicator is the moon: it waxes from new to full as you pull, then runs through its phases while the app reloads.
     On the map, pull down on the search bar or the chips (dragging the map itself still moves the map). */
  (function () {
    var view = document.getElementById('view'); if (!view) return;
    var ind = document.createElement('div'); ind.id = 'ptr'; ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = moonSvg();
    document.body.appendChild(ind);
    var raf = 0;
    function moon(p) { setMoon(ind, p); }
    function cycle() { var t0 = performance.now(); (function f(now) { moon(0.5 + (now - t0) / 2600); raf = requestAnimationFrame(f); })(t0); }
    var y0 = null, x0 = 0, d = 0, busy = false, MAX = 110, GO = 70, onMap = false;
    function blocked(t) {
      if (busy || S.view === 'tv' || document.querySelector('#modal.on')) return true;
      onMap = document.body.classList.contains('m-map');
      if (onMap) { var top = document.getElementById('mtop'); return !top || !top.contains(t) || (t.closest && t.closest('input,#msug')); }
      return !view.contains(t) || view.scrollTop > 0;
    }
    function show(px) {
      var p = Math.min(1, px / GO);
      ind.classList.add('on'); ind.classList.toggle('map', onMap);
      ind.style.opacity = px > 4 ? Math.min(1, px / 30) : 0; ind.style.transform = 'translateX(-50%) scale(' + (0.7 + 0.3 * p) + ')';
      moon(0.02 + p * 0.48);
      ind.classList.toggle('ready', px >= GO);
    }
    function hide() { cancelAnimationFrame(raf); ind.style.opacity = 0; ind.classList.remove('run', 'ready'); setTimeout(function () { if (!busy) ind.classList.remove('on'); }, 250); }
    document.addEventListener('touchstart', function (e) { y0 = e.touches.length > 1 || blocked(e.target) ? null : e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; }, { passive: true, capture: true });
    document.addEventListener('touchmove', function (e) {
      if (y0 == null) return;
      var dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (!d && Math.abs(dx) > Math.abs(dy)) { y0 = null; return; } // sideways swipe (e.g. scrolling the chips): not a pull
      if (dy <= 0 || (!onMap && view.scrollTop > 0)) { if (d) hide(); y0 = dy <= 0 ? y0 : null; d = 0; return; }
      d = Math.min(MAX, dy * 0.55); show(d);
      if (e.cancelable) e.preventDefault(); // stop the page bouncing while pulling
    }, { passive: false, capture: true });
    document.addEventListener('touchend', function () {
      if (y0 == null) return; y0 = null;
      if (d < GO) { hide(); d = 0; return; }
      go();
    }, { capture: true });
    function go() { // also used by the refresh button on the map
      if (busy) return; onMap = document.body.classList.contains('m-map');
      busy = true; ind.classList.add('on', 'run'); ind.classList.toggle('map', onMap); cycle(); ind.style.opacity = 1; ind.style.transform = 'translateX(-50%) scale(1)';
      var done = function () { busy = false; d = 0; hide(); };
      try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }); } catch (e) {} // also pick up a new version
      (A.reload ? Promise.resolve(A.reload()) : Promise.resolve(location.reload())).then(function () { setTimeout(done, 500); }, done);
    }
    PTR.go = go;
  })();

  function act(a) {
    if (a === 'refresh') { if (PTR.go) PTR.go(); return true; }
    if (a === 'pwainstall') { install(); return true; }
    if (a === 'pwaios') { iosSteps('push'); return true; }
    if (a === 'pwahide') { ls('mf_pwa_hide', '1'); A.render(); return true; }
    return false;
  }
  window.MF_PWA = { isIOS: isIOS, isAndroid: isAndroid, standalone: standalone, canInstall: canInstall, banner: banner, accountCard: accountCard, iosSteps: iosSteps, insets: insets, act: act };
})();
