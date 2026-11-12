// First time the app opens: a short welcome that asks for location and notifications,
// one screen at a time, so first-time users know what the app does and the browser prompts make sense.
(function () {
  'use strict';
  var A = window.MF_APP, S = A.state, t = A.t, esc = A.esc;
  var KEY = 'mf_welcome', step = 0, el = null;
  function seen() { if (navigator.webdriver || window.top !== window) return true; try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } }
  function mark() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }
  function pushSt() { return window.MF_ACC && window.MF_ACC.pushState ? window.MF_ACC.pushState() : 'unsupported'; }
  function needNotif() { var ps = pushSt(); return ps === 'off' && window.Notification && Notification.permission === 'default'; }
  function needLoc() { return !!navigator.geolocation && !S.loc; }
  function steps() { var l = ['hello']; if (needLoc()) l.push('loc'); if (needNotif()) l.push('notif'); return l; }
  var ICO = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
    tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
  };
  function draw() {
    var l = steps(), id = l[Math.min(step, l.length - 1)], h = '';
    var dots = l.length > 1 ? '<div class="ob-dots">' + l.map(function (x, i) { return '<i class="' + (i === step ? 'on' : '') + '"></i>'; }).join('') + '</div>' : '';
    if (id === 'hello') {
      h = '<img class="ob-logo" src="icons/icon-192.png" alt=""><h1>' + t('ob_hello_t') + '</h1><p class="ob-p">' + t('ob_hello_b') + '</p>' +
        '<ul class="ob-l"><li>' + ICO.find + '<span><b>' + t('ob_f1_t') + '</b>' + t('ob_f1_b') + '</span></li><li>' + ICO.bell + '<span><b>' + t('ob_f2_t') + '</b>' + t('ob_f2_b') + '</span></li><li>' + ICO.tv + '<span><b>' + t('ob_f3_t') + '</b>' + t('ob_f3_b') + '</span></li></ul>' +
        '<div class="ob-f">' + dots + '<button type="button" class="btn" data-ob="next">' + t('ob_start') + '</button></div>';
    } else if (id === 'loc') {
      h = '<div class="ob-ic">' + ICO.pin + '</div><h1>' + t('ob_loc_t') + '</h1><p class="ob-p">' + t('ob_loc_b') + '</p>' +
        '<div class="ob-f">' + dots + '<button type="button" class="btn" data-ob="loc">' + t('ob_loc_btn') + '</button><button type="button" class="btn o" data-ob="next">' + t('ob_not_now') + '</button></div>';
    } else {
      h = '<div class="ob-ic">' + ICO.bell + '</div><h1>' + t('ob_not_t') + '</h1><p class="ob-p">' + t('ob_not_b') + '</p>' +
        '<div class="ob-f">' + dots + '<button type="button" class="btn" data-ob="notif">' + t('ob_not_btn') + '</button><button type="button" class="btn o" data-ob="next">' + t('ob_not_now') + '</button></div>';
    }
    el.innerHTML = '<div class="ob-card" role="dialog" aria-modal="true" aria-label="' + esc(t('ob_hello_t')) + '">' + h + '</div>';
  }
  function next() { step++; if (step >= steps().length) finish(); else draw(); }
  function finish() { mark(); if (el) { el.remove(); el = null; } A.render(); }
  function open() {
    if (el) return;
    el = document.createElement('div'); el.id = 'welcome'; document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ob]'); if (!b) return;
      var a = b.getAttribute('data-ob');
      if (a === 'next') next();
      else if (a === 'loc') { if (A.locate) A.locate(); next(); }           // the browser asks now; the list sorts by distance once it answers
      else if (a === 'notif') {
        try { Notification.requestPermission().then(function (p) { if (p === 'granted') A.toast(t('ob_not_ok')); }); } catch (x) {}
        next();
      }
    });
    step = 0; draw();
  }
  // shown once, on the first real visit (not on the TV screen or a shared TV link)
  function maybe() {
    if (seen() || S.view === 'tv' || /^\/tv\b/i.test(location.pathname) || document.body.classList.contains('tvmode')) return;
    setTimeout(function () { if (!seen() && S.view !== 'tv') open(); }, 600);
  }
  window.MF_ONBOARD = { open: function () { step = 0; open(); }, maybe: maybe };
  if (document.readyState === 'complete') maybe(); else window.addEventListener('load', maybe);
})();
