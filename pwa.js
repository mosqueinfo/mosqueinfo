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

  /* pull down to refresh (the installed app has no reload button, and iPhone has no pull-to-refresh of its own) */
  (function () {
    var view = document.getElementById('view'); if (!view) return;
    var ind = document.createElement('div'); ind.id = 'ptr';
    ind.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.00 1.50 L15.08 4.58 L19.42 4.58 L19.42 8.92 L22.50 12.00 L19.42 15.08 L19.42 19.42 L15.08 19.42 L12.00 22.50 L8.92 19.42 L4.58 19.42 L4.58 15.08 L1.50 12.00 L4.58 8.92 L4.58 4.58 L8.92 4.58Z"/><circle cx="12" cy="12" r="4.2" fill="#fff"/><path d="M13.6 9.4a3 3 0 1 0 0 5.2 2.4 2.4 0 1 1 0-5.2z"/></svg>';
    document.body.appendChild(ind);
    var y0 = null, d = 0, busy = false, MAX = 90, GO = 64;
    function blocked() { return busy || S.view === 'tv' || document.querySelector('#modal.on') || document.body.classList.contains('m-map') || view.scrollTop > 0; }
    function show(px, spin) { ind.style.transform = 'translate(-50%,' + px + 'px) rotate(' + (spin ? 0 : px * 4) + 'deg)'; ind.style.opacity = Math.min(1, px / GO); ind.classList.toggle('spin', !!spin); ind.classList.toggle('ready', px >= GO); }
    view.addEventListener('touchstart', function (e) { y0 = blocked() || e.touches.length > 1 ? null : e.touches[0].clientY; d = 0; ind.style.transition = 'none'; }, { passive: true });
    view.addEventListener('touchmove', function (e) {
      if (y0 == null) return;
      var dy = e.touches[0].clientY - y0;
      if (dy <= 0 || view.scrollTop > 0) { if (d) show(0); y0 = dy <= 0 ? y0 : null; d = 0; return; }
      d = Math.min(MAX, dy * 0.5); show(d);
      if (e.cancelable) e.preventDefault(); // stop the page bouncing while pulling
    }, { passive: false });
    view.addEventListener('touchend', function () {
      if (y0 == null) return; y0 = null; ind.style.transition = '';
      if (d < GO) { show(0); d = 0; return; }
      busy = true; show(GO, true);
      var done = function () { busy = false; show(0); d = 0; };
      try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }); } catch (e) {} // also pick up a new version
      (A.reload ? Promise.resolve(A.reload()) : Promise.resolve(location.reload())).then(function () { setTimeout(done, 300); }, done);
    });
  })();

  function act(a) {
    if (a === 'pwainstall') { install(); return true; }
    if (a === 'pwaios') { iosSteps('push'); return true; }
    if (a === 'pwahide') { ls('mf_pwa_hide', '1'); A.render(); return true; }
    return false;
  }
  window.MF_PWA = { isIOS: isIOS, isAndroid: isAndroid, standalone: standalone, canInstall: canInstall, banner: banner, accountCard: accountCard, iosSteps: iosSteps, insets: insets, act: act };
})();
