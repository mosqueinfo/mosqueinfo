// Accounts and roles: sign-in (Google / email code), Account screen, follow & reminders, settings
// (Hanafi/Shafi'i Asr, calculation method), committee access requests, and the super admin panel.
(function () {
  'use strict';
  var A = window.MF_APP, S = A.state, t = A.t, esc = A.esc, L = A.L, API = window.MF_API, C = window.MF_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var METHODS = [['Karachi', 'Karachi (University of Islamic Sciences)'], ['MuslimWorldLeague', 'Muslim World League'], ['Egyptian', 'Egyptian General Authority'], ['UmmAlQura', 'Umm al-Qura, Makkah'], ['Dubai', 'Dubai'], ['Qatar', 'Qatar'], ['Kuwait', 'Kuwait'], ['MoonsightingCommittee', 'Moonsighting Committee'], ['NorthAmerica', 'ISNA (North America)'], ['Singapore', 'Singapore'], ['Turkey', 'Turkey (Diyanet)'], ['Tehran', 'Tehran']];
  var ROLES = ['Secretary', 'President', 'Imam', 'Muazzin', 'Trustee', 'Other'];
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function jp(s, d) { try { return JSON.parse(s) || d; } catch (e) { return d; } }
  var IC = {
    google: '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>',
    bell: '<svg class="ic" viewBox="0 -960 960 960"><path d="M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160ZM480-80q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80Z"/></svg>',
    bello: '<svg class="ic" viewBox="0 -960 960 960"><path d="M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160Zm320-302Zm0 422q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM300-260h360v-304q0-75-52.5-127.5T480-744q-75 0-127.5 52.5T300-564v304Z"/></svg>',
    shield: '<svg class="ic" viewBox="0 -960 960 960"><path d="M734.88-289Q753-308 753-333.88q0-25.88-18.12-44t-44-18.12Q665-396 646-377.88q-19 18.12-19 44T646-289q19 19 44.88 19 25.88 0 44-19ZM689.5-145q33.5 0 60.5-14t46-40q-26-14-51.96-21t-54-7q-28.04 0-54.54 7T584-199q19 26 45.5 40t60 14ZM480-80q-138-32-229-156.5T160-522v-239l320-120 320 120v270q-14-7-30-12.5t-30-7.5v-208l-260-96-260 96v197q0 76 24.5 140T307-269.5q38 48.5 84 80.5t89 46q6 12 18 27t20 23q-9 5-19 7.5T480-80Zm212.5 0Q615-80 560-135.5T505-267q0-78.43 54.99-133.72Q614.98-456 693-456q77 0 132.5 55.28Q881-345.43 881-267q0 76-55.5 131.5T692.5-80ZM480-479Z"/></svg>',
    mosque: '<svg class="ic" viewBox="0 -960 960 960"><path d="M40-120v-509q-18-11-29-27T0-692.13q0-20.12 20.5-49Q41-770 70-798q29 28 49.5 56.87 20.5 28.88 20.5 49Q140-672 129-656q-11 16-29 27v189h110v-102q0-24 18.5-43t47.5-19q-13-22-19.5-43t-6.5-40.62q0-37.38 17.5-69.88Q285-790 316-810l164-110 164 110q31 20 48.5 52.5t17.5 69.88q0 19.62-6.5 40.62-6.5 21-19.5 43 29 0 47.5 19t18.5 43v102h110v-189q-18-11-29-27t-11-36.13q0-20.12 20.5-49Q861-770 890-798q29 28 49.5 56.87 20.5 28.88 20.5 49Q960-672 949-656q-11 16-29 27.39V-120H530v-160q0-21.25-14.32-35.63Q501.35-330 480.18-330q-21.18 0-35.68 14.37Q430-301.25 430-280v160H40Zm356-482h168q36.21 0 61.11-24.75Q650-651.5 650-687.5q0-22.5-10.5-41.5t-27.29-30.58L480-848l-132.21 88.42Q331-748 320.5-729T310-687.5q0 36 24.89 60.75Q359.79-602 396-602ZM100-180h270v-100q0-45.83 32.12-77.92 32.12-32.08 78-32.08T558-357.92q32 32.09 32 77.92v100h270v-200H690v-162H270v162H100v200Zm380-362Zm0-60Zm0-2Z"/></svg>',
    gear: '<svg class="ic" viewBox="0 -960 960 960"><path d="m388-80-20-126q-19-7-40-19t-37-25l-118 54-93-164 108-79q-2-9-2.5-20.5T185-480q0-9 .5-20.5T188-521L80-600l93-164 118 54q16-13 37-25t40-18l20-127h184l20 126q19 7 40.5 18.5T669-710l118-54 93 164-108 77q2 10 2.5 21.5t.5 21.5q0 10-.5 21t-2.5 21l108 78-93 164-118-54q-16 13-36.5 25.5T592-206L572-80H388Zm48-60h88l14-112q33-8 62.5-25t53.5-41l106 46 40-72-94-69q4-17 6.5-33.5T715-480q0-17-2-33.5t-7-33.5l94-69-40-72-106 46q-23-26-52-43.5T538-708l-14-112h-88l-14 112q-34 7-63.5 24T306-642l-106-46-40 72 94 69q-4 17-6.5 33.5T245-480q0 17 2.5 33.5T254-413l-94 69 40 72 106-46q24 24 53.5 41t62.5 25l14 112Zm44-210q54 0 92-38t38-92q0-54-38-92t-92-38q-54 0-92 38t-38 92q0 54 38 92t92 38Zm0-130Z"/></svg>',
    chev: '<svg class="ic flip" viewBox="0 -960 960 960"><path d="M530-481 332-679l43-43 241 241-241 241-43-43 198-198Z"/></svg>',
    loc: '<svg class="ic" viewBox="0 -960 960 960"><path d="M450-42v-75q-137-14-228-105T117-450H42v-60h75q14-137 105-228t228-105v-75h60v75q137 14 228 105t105 228h75v60h-75q-14 137-105 228T510-117v75h-60Zm244.5-223.5Q784-355 784-480t-89.5-214.5Q605-784 480-784t-214.5 89.5Q176-605 176-480t89.5 214.5Q355-176 480-176t214.5-89.5Zm-321-108Q330-417 330-480t43.5-106.5Q417-630 480-630t106.5 43.5Q630-543 630-480t-43.5 106.5Q543-330 480-330t-106.5-43.5ZM544-416q26-26 26-64t-26-64q-26-26-64-26t-64 26q-26 26-26 64t26 64q26 26 64 26t64-26Zm-64-64Z"/></svg>'
  };

  /* ---------------- state: settings and follows ---------------- */
  S.settings = Object.assign({ asr: 'hanafi', method: 'Karachi', lead: 15 }, jp(ls('mf_settings'), {})); // defaults also in DEF_SETTINGS below
  S.follows = jp(ls('mf_follows'), null) || (function () { var o = {}; (S.saved || []).forEach(function (id) { o[id] = { notify_times: true, notify_events: true, reminders: {} }; }); return o; })();
  S.super = false; S.notifs = []; S.myReqs = [];
  window.MF_SETTINGS = function () { return S.settings; };
  function saveLocal() { ls('mf_settings', JSON.stringify(S.settings)); ls('mf_follows', JSON.stringify(S.follows)); }

  async function load() { // after start-up or a sign-in/sign-out
    if (!S.user) { S.super = false; S.notifs = []; S.myReqs = []; S.follows = jp(ls('mf_follows'), {}) || {}; return; }
    try { S.super = (await API.roles()).super; } catch (e) { S.super = false; }
    try {
      var local = jp(ls('mf_follows'), {}) || {}, server = await API.follows(), map = {};
      server.forEach(function (f) { map[f.mosque_id] = { notify_times: f.notify_times, notify_events: f.notify_events, reminders: f.reminders || {} }; });
      for (var id in local) if (!map[id] && A.byId(id)) { await API.setFollow(id, local[id]); map[id] = local[id]; } // keep what they followed before signing in
      S.follows = map; ls('mf_follows', '{}');
    } catch (e) { console.warn(e); }
    try { var pr = await API.getSettings(); if (pr && pr.settings && Object.keys(pr.settings).length) { S.settings = Object.assign(S.settings, pr.settings); if (pr.settings.home && S.follows[pr.settings.home]) ls('mf_home', pr.settings.home); else if (ls('mf_home') && S.follows[ls('mf_home')]) { S.settings.home = ls('mf_home'); API.saveSettings(S.settings).catch(function () {}); } } else await API.saveSettings(S.settings); } catch (e) {}
    try { S.notifs = await API.notifications(); } catch (e) { S.notifs = []; }
    try { S.myReqs = await API.myRequests(); } catch (e) { S.myReqs = []; }
  }
  async function afterSignIn() {
    S.user = await API.getUser(); await A.refreshMine(); S.amid = S.my[0] && S.my[0].id; S.adata = null; await load(); A.render(); if (S.view === 'admin' && S.amid && A.reloadAdmin) A.reloadAdmin();
    if (A.afterLogin) A.afterLogin(); // e.g. a #manage-… link opened while signed out
  }

  /* ---------------- follow ---------------- */
  function isFollowing(id) { return !!S.follows[id]; }
  async function follow(id) {
    var o = { notify_times: true, notify_events: true, reminders: {} }, first = !Object.keys(S.follows).length;
    S.follows[id] = o;
    if (window.MF_TV && (first || !window.MF_TV.homeId())) window.MF_TV.setHome(id);
    if (S.user) { try { await API.setFollow(id, o); } catch (e) { A.toast(esc(e.message)); } } else saveLocal();
    A.render(); openFollow(id, true);
  }
  function followOn(f) { return !!f && (f.notify_times !== false || f.notify_events !== false); }
  // a mosque's alerts in one plain line: "Alerts on · Reminder 15 min before" / "Alerts off"
  function followLine(f) {
    if (!followOn(f)) return t('fl_off');
    var r = (f && f.reminders) || {};
    return t('fl_on') + ' · ' + (r.lead ? t('acc_rem_s', { n: r.lead }) : t('fl_no_rem'));
  }
  // notifications on this phone: one clear status everywhere
  function phoneBanner(compact) {
    var ps = pushState();
    if (ps === 'demo' || ps === 'unconfigured') return '';
    if (ps === 'on') return compact ? '' : '<div class="pbar ok"><span class="pdot"></span><span>' + t('pb_on') + '</span></div>';
    if (ps === 'blocked') return '<div class="pbar warn"><div><b>' + t('pb_blocked_t') + '</b><span>' + t('pb_blocked_b') + '</span></div></div>';
    if (ps === 'unsupported') return '<div class="pbar warn"><div><b>' + t('pb_off_t') + '</b><span>' + t('acc_push_unsupported') + '</span></div></div>';
    if (ps === 'ios-install') return '<div class="pbar"><div><b>' + t('pb_off_t') + '</b><span>' + t('pb_ios_b') + '</span></div><button type="button" class="btn s" data-act="enablepush">' + t('pb_show') + '</button></div>';
    return '<div class="pbar"><div><b>' + t('pb_off_t') + '</b><span>' + t('pb_off_b') + '</span></div><button type="button" class="btn s" data-act="enablepush">' + t('pb_turn_on') + '</button></div>';
  }
  function openFollow(id, justFollowed) {
    var m = A.byId(id), f = S.follows[id]; if (!m || !f) return;
    var r = f.reminders || {}, lead = r.lead || 0, pr = r.prayers || PR;
    function sw(k, on, lab, sub) { return '<button type="button" class="srow" data-act="fset" data-k="' + k + '" data-id="' + id + '" role="switch" aria-checked="' + on + '"><span><b>' + lab + '</b><small>' + sub + '</small></span><i class="tog' + (on ? '' : ' off') + '"></i></button>'; }
    A.modal('<h2>' + (justFollowed ? t('acc_now_following') : esc(L(m.name))) + '</h2>' + (justFollowed ? '<p class="sub">' + esc(L(m.name)) + '</p>' : '<p class="sub">' + t('fs_saved_auto') + '</p>') +
      (S.user ? '' : '<div class="notice warn"><div>' + t('acc_follow_local') + '<br><button type="button" class="btn s" data-act="signin">' + t('acc_sign_in') + '</button></div></div>') +
      phoneBanner(true) +
      '<div class="fset">' + sw('times', f.notify_times !== false, t('acc_n_times'), t('fs_times_b')) + sw('events', f.notify_events !== false, t('acc_n_events'), t('fs_events_b')) + '</div>' +
      '<h3 class="fsh">' + t('acc_reminder') + '</h3><p class="sub" style="margin:0 0 8px">' + t('fs_rem_b') + '</p>' +
      '<div class="seg">' + [0, 5, 10, 15, 20, 30].map(function (v) { return '<button type="button" class="' + (lead === v ? 'on' : '') + '" data-act="flead" data-v="' + v + '" data-id="' + id + '">' + (v ? t('fs_min', { n: v }) : t('acc_off')) + '</button>'; }).join('') + '</div>' +
      (lead ? '<div class="prs">' + PR.map(function (p) { var on = pr.indexOf(p) >= 0; return '<button type="button" class="chipt' + (on ? ' on' : '') + '" data-act="fpr" data-v="' + p + '" data-id="' + id + '" aria-pressed="' + on + '">' + t('p_' + p) + '</button>'; }).join('') + '</div>' : '') +
      (window.MF_TV ? window.MF_TV.homeToggle(id) : '') +
      '<div class="row"><button type="button" class="btn" data-act="closemodal">' + t('acc_done') + '</button><button type="button" class="btn r" data-act="unfollow" data-id="' + id + '">' + t('acc_unfollow') + '</button></div>');
  }
  async function saveFollow(id, msg) {
    var f = S.follows[id]; if (!f) return;
    try { if (S.user) await API.setFollow(id, f); else saveLocal(); } catch (e) { A.toast(esc(e.message)); return; }
    A.render(); openFollow(id);
    if (followOn(f) && pushState() === 'off') A.toast(t('acc_turn_on_hint')); else if (msg) A.toast(msg);
  }

  /* ---------------- push notifications (Firebase Cloud Messaging) ---------------- */
  var FB = C.FIREBASE || {}, fbReady = null;
  function fbConfigured() { return !!(FB.apiKey && FB.projectId && FB.messagingSenderId && FB.appId && FB.vapidKey); }
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function firebaseMessaging() {
    if (!fbReady) fbReady = loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
      .then(function () { return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js'); })
      .then(function () { if (!window.firebase.apps.length) window.firebase.initializeApp({ apiKey: FB.apiKey, authDomain: FB.authDomain, projectId: FB.projectId, messagingSenderId: FB.messagingSenderId, appId: FB.appId }); return window.firebase.messaging(); });
    return fbReady;
  }
  function pushState() {
    if (API.mode === 'demo') return 'demo';
    if (window.MF_PWA && window.MF_PWA.isIOS && !window.MF_PWA.standalone()) return 'ios-install'; // iPhone: notifications only from the installed app (iOS 16.4+)
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) return 'unsupported';
    if (!fbConfigured()) return 'unconfigured';
    return Notification.permission === 'granted' && ls('mf_push') === '1' ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'off';
  }
  async function enablePush() {
    var st = pushState();
    if (st === 'demo') { A.toast(t('acc_push_demo')); return; }
    if (st === 'ios-install') { window.MF_PWA.iosSteps('push'); return; }
    if (st === 'unsupported') { A.toast(t('acc_push_unsupported')); return; }
    if (st === 'unconfigured') { A.toast(t('acc_push_unconfigured')); return; }
    try {
      if ((await Notification.requestPermission()) !== 'granted') { A.toast(t('acc_push_blocked')); A.render(); return; }
      var reg = (await navigator.serviceWorker.getRegistration()) || await navigator.serviceWorker.register('sw.js');
      var messaging = await firebaseMessaging();
      var token = await messaging.getToken({ vapidKey: FB.vapidKey, serviceWorkerRegistration: reg });
      if (!token) throw new Error('no token');
      await API.savePushSub(token); ls('mf_push', '1'); ls('mf_push_token', token); A.toast(t('acc_push_on')); A.render();
    } catch (e) { console.error(e); A.toast(t('acc_push_fail')); }
  }
  // before signing out (or after deleting the account): stop this phone getting the account's alerts and forget its settings
  var DEF_SETTINGS = { asr: 'hanafi', method: 'Karachi', lead: 15 };
  async function signOutCleanup(server) {
    if (server !== false && S.user) {
      var tok = ls('mf_push_token');
      try {
        if (!tok && ls('mf_push') === '1' && fbConfigured() && window.Notification && Notification.permission === 'granted' && 'serviceWorker' in navigator) { // turned on before the token was kept
          var reg = await navigator.serviceWorker.getRegistration();
          if (reg) tok = await (await firebaseMessaging()).getToken({ vapidKey: FB.vapidKey, serviceWorkerRegistration: reg });
        }
        if (tok) await API.removePushSub(tok);
      } catch (e) { console.warn(e); }
    }
    try { ['mf_push', 'mf_push_token', 'mf_settings'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
    S.settings = Object.assign({}, DEF_SETTINGS);
  }

  /* ---------------- Account screen ---------------- */
  function head(title) { return '<div class="hhead"><div><h1>' + title + '</h1></div><button class="lang" data-act="lang" aria-label="Language">' + (S.lang === 'ur' ? 'EN | <b class="u">اردو</b>' : '<b>EN</b> | <span class="u">اردو</span>') + '</button></div>'; }
  function signInBlock() {
    return '<div class="acard signin"><div class="acc-hero">' + IC.bell + '</div><b>' + t('acc_signin_t') + '</b><p class="sub">' + t('acc_signin_b') + '</p>' +
      '<button type="button" class="btn au-open" data-act="signin">' + t('acc_sign_in') + '</button></div>';
  }

  /* ---------------- full-screen sign-in ---------------- */
  var AU = null, auTimer = null;
  function openAuth(mode) {
    AU = { mode: mode || 'code', step: 'email', email: (AU && AU.email) || '', wait: 0, err: '', busy: false };
    var el = $('auth'); if (!el) { el = document.createElement('div'); el.id = 'auth'; el.className = 'auth'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); /* tapping outside does not close sign-in */ }
    drawAuth(); el.classList.add('on'); document.documentElement.classList.add('au-lock');
    setTimeout(function () { var f = el.querySelector('input'); if (f) f.focus(); }, 80);
  }
  function closeAuth() { var el = $('auth'); if (el) el.classList.remove('on'); document.documentElement.classList.remove('au-lock'); clearInterval(auTimer); AU = null; }
  function auErr(e) {
    var c = (e && (e.code || e.message)) || '';
    if (c === 'wait') return t('au_wait', { n: e.seconds || 60 });
    if (c === 'too_many') return t('au_too_many');
    if (c === 'wrong_code') return e.left ? t('au_wrong', { n: e.left }) : t('au_wrong_last');
    if (c === 'expired') return t('au_expired');
    if (c === 'bad_email') return t('au_bad_email');
    if (c === 'mail_failed' || c === 'mail_not_set') return t('au_mail_fail');
    if (c === 'demo_email') return t('au_demo_email');
    if (c === 'demo_google') return t('au_demo_google');
    if (/invalid login credentials/i.test(c)) return t('au_bad_pw');
    if (/at least|should be at least|weak/i.test(c)) return t('au_pw_short');
    return esc(c || t('err_generic'));
  }
  function startWait(n) {
    AU.wait = n; clearInterval(auTimer);
    auTimer = setInterval(function () { if (!AU) return clearInterval(auTimer); AU.wait--; var w = $('au-resend'); if (w) w.outerHTML = resendBtn(); if (AU.wait <= 0) clearInterval(auTimer); }, 1000);
  }
  function resendBtn() { return AU.wait > 0 ? '<span id="au-resend" class="au-muted">' + t('au_resend_in', { n: AU.wait }) + '</span>' : '<button type="button" id="au-resend" class="au-link" data-act="auresend">' + t('au_resend') + '</button>'; }
  function drawAuth() {
    var el = $('auth'); if (!el || !AU) return;
    var demo = API.mode === 'demo', g = C.GOOGLE_LOGIN && !demo, h = '';
    h += '<div class="au-top">' + (AU.step === 'profile' ? '<span style="height:44px"></span>' : '<button type="button" class="au-x" data-act="authclose" aria-label="' + t('c_close') + '">×</button>') + '</div><div class="au-body">';
    h += '<div class="au-brand"><img src="icons/icon-192.png" alt=""><div><b>MOSQUE INFO</b><span>' + t('au_tag') + '</span></div></div>';
    if (AU.gwait) { h += '<div class="au-wait"><span class="spin" aria-hidden="true"></span><p>' + t('au_signing_in') + '</p></div></div>'; el.innerHTML = '<div class="au-card">' + h + '</div>'; return; }
    if (AU.step === 'profile') {
      var pre = AU.pre || {};
      h += '<h2 class="au-h">' + t('au_prof_t') + '</h2><p class="au-sub">' + t('au_prof_b') + '</p>' +
        '<form class="au-f" data-aform="auprofile"><label>' + t('au_name') + ' *<input name="name" required minlength="2" maxlength="80" autocomplete="name" value="' + esc(pre.name || '') + '"></label>' +
        '<label><span>' + t('au_phone') + ' <span class="au-muted" style="display:inline">(' + t('c_optional') + ')</span></span><input name="phone" type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="+91 98xxx xxxxx" value="' + esc(pre.phone || '') + '"></label>' +
        (AU.err ? '<p class="au-err">' + AU.err + '</p>' : '') + '<button class="btn au-main">' + t('au_continue') + '</button><p class="au-muted au-center">' + t('au_phone_why') + '</p></form>';
    } else if (AU.step === 'setpw') {
      h += '<h2 class="au-h">' + t('au_setpw_t') + '</h2><p class="au-sub">' + t('au_setpw_b') + '</p>' +
        '<form class="au-f" data-aform="ausetpw"><label>' + t('au_new_pw') + '<span class="au-pw"><input name="pw" type="password" minlength="6" required autocomplete="new-password"><button type="button" class="au-eye" data-act="aueye">' + t('au_show') + '</button></span></label>' +
        (AU.err ? '<p class="au-err">' + AU.err + '</p>' : '') +
        '<button class="btn au-main">' + t('au_save_pw') + '</button><button type="button" class="au-link au-center" data-act="authskip">' + t('au_skip') + '</button></form>';
    } else {
      h += '<h2 class="au-h">' + t('au_welcome') + '</h2><p class="au-sub">' + t('acc_signin_b') + '</p>';
      if (AU.step === 'email' || AU.mode === 'pw') {
        h += '<div class="au-seg" role="tablist"><button type="button" role="tab" data-act="aumode" data-v="code"' + (AU.mode === 'code' ? ' class="on" aria-selected="true"' : '') + '>' + t('au_tab_code') + '</button><button type="button" role="tab" data-act="aumode" data-v="pw"' + (AU.mode === 'pw' ? ' class="on" aria-selected="true"' : '') + '>' + t('au_tab_pw') + '</button></div>';
      }
      if (AU.mode === 'pw') {
        h += '<form class="au-f" data-aform="aupw"><label>' + t('email') + '<input name="email" type="email" required autocomplete="email" value="' + esc(AU.email) + '"></label>' +
          '<label>' + t('au_password') + '<span class="au-pw"><input name="pw" type="password" required autocomplete="current-password"><button type="button" class="au-eye" data-act="aueye">' + t('au_show') + '</button></span></label>' +
          (AU.err ? '<p class="au-err">' + AU.err + '</p>' : '') +
          '<button class="btn au-main">' + t('acc_verify') + '</button><button type="button" class="au-link au-center" data-act="aumode" data-v="code">' + t('au_forgot') + '</button></form>';
      } else if (AU.step === 'email') {
        h += '<form class="au-f" data-aform="ausend"><label>' + t('email') + '<input name="email" type="email" required autocomplete="email" inputmode="email" value="' + esc(AU.email) + '"></label>' +
          (AU.err ? '<p class="au-err">' + AU.err + '</p>' : '') +
          '<button class="btn au-main">' + t('au_send_code') + '</button><p class="au-muted au-center">' + t('au_code_hint') + '</p></form>';
      } else {
        h += '<form class="au-f" data-aform="auverify"><p class="au-sent">' + t('au_sent_to', { email: '<b>' + esc(AU.email) + '</b>' }) + '</p>' +
          '<div class="au-otp" id="au-otp">' + [0, 1, 2, 3].map(function (i) { return '<input class="au-d" inputmode="numeric" pattern="[0-9]*" maxlength="1" aria-label="' + t('au_digit', { n: i + 1 }) + '"' + (i === 0 ? ' autocomplete="one-time-code"' : ' autocomplete="off"') + '>'; }).join('') + '</div>' +
          (AU.err ? '<p class="au-err au-center">' + AU.err + '</p>' : '') +
          '<button class="btn au-main">' + t('acc_verify') + '</button><div class="au-row">' + resendBtn() + '<button type="button" class="au-link" data-act="auchange">' + t('acc_change_email') + '</button></div>' +
          (demo ? '<p class="au-muted au-center">' + t('au_demo_code') + '</p>' : '') + '</form>';
      }
      if (g && (AU.step === 'email' || AU.mode === 'pw')) h += '<div class="or"><span>' + t('acc_or') + '</span></div>' + (C.GOOGLE_CLIENT_ID ? '<div id="gsi-btn" class="gsi-btn"></div>' : '<button type="button" class="btn gbtn" data-act="google">' + IC.google + t('acc_google') + '</button>');
      h += '<p class="legal-note">' + t('x_agree') + '</p>';
    }
    h += '</div><div class="au-foot"><div class="au-dev"><span>' + t('au_dev') + '</span><img src="icons/zeoez.svg" alt="zeoez"></div></div>';
    el.innerHTML = '<div class="au-card">' + h + '</div>';
    if ($('gsi-btn')) mountGsi();
  }
  /* Google's own button: the account chooser then names this site instead of the database address */
  var gsiLoad = null, gsiNonce = null;
  function loadGsi() { return gsiLoad || (gsiLoad = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = function () { gsiLoad = null; rej(new Error('gsi')); }; document.head.appendChild(s); })); }
  async function sha256(x) { var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)); return Array.from(new Uint8Array(b)).map(function (v) { return v.toString(16).padStart(2, '0'); }).join(''); }
  async function mountGsi() {
    try {
      await loadGsi(); var box = $('gsi-btn'); if (!box || !window.google || !google.accounts) return;
      var raw = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
      gsiNonce = raw;
      google.accounts.id.initialize({ client_id: C.GOOGLE_CLIENT_ID, nonce: await sha256(raw), ux_mode: 'popup', use_fedcm_for_button: true, callback: async function (r) {
        if (AU) { AU.gwait = true; AU.err = ''; drawAuth(); }
        S.authBusy = true;
        try { await API.signInGoogleToken(r.credential, gsiNonce); if (AU) AU.gwait = false; await auDone(); }
        catch (e) { if (AU) { AU.gwait = false; AU.err = auErr(e); drawAuth(); } }
        finally { S.authBusy = false; }
      } });
      google.accounts.id.renderButton(box, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'center', width: Math.min(box.offsetWidth || 340, 400) });
    } catch (e) { var b = $('gsi-btn'); if (b) b.outerHTML = '<button type="button" class="btn gbtn" data-act="google">' + IC.google + t('acc_google') + '</button>'; }
  }
  window.addEventListener('hashchange', function () { if (AU && AU.step !== 'profile') closeAuth(); });
  function otpVal() { return [].map.call(document.querySelectorAll('#au-otp .au-d'), function (i) { return i.value; }).join(''); }
  document.addEventListener('input', function (e) {
    var d = e.target; if (!d.classList || !d.classList.contains('au-d')) return;
    var v = d.value.replace(/\D/g, ''), all = [].slice.call(document.querySelectorAll('#au-otp .au-d')), i = all.indexOf(d);
    if (v.length > 1) { v.split('').slice(0, 4 - i).forEach(function (c, k) { all[i + k].value = c; }); var nx = all[Math.min(3, i + v.length)]; if (nx) nx.focus(); }
    else { d.value = v; if (v && all[i + 1]) all[i + 1].focus(); }
    if (otpVal().length === 4) { var f = d.closest('form'); if (f && !AU.busy) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
  });
  document.addEventListener('keydown', function (e) {
    var d = e.target; if (!d.classList || !d.classList.contains('au-d')) { if (e.key === 'Escape' && AU && AU.step !== 'profile') closeAuth(); return; }
    if (e.key === 'Backspace' && !d.value) { var p = d.previousElementSibling; if (p) { p.value = ''; p.focus(); e.preventDefault(); } }
  });
  async function auDone() {
    await afterSignIn(); A.toast(t('welcome'));
    await auNext();
  }
  async function auNext() {
    var need = false; try { need = await API.needsProfile(); } catch (e) {}
    if (need) { if (!AU) openAuth(); AU.step = 'profile'; AU.err = ''; try { AU.pre = await API.profileDraft(); } catch (e) { AU.pre = {}; } drawAuth(); var f0 = $('auth').querySelector('input'); if (f0) f0.focus(); return; }
    var off = false; try { off = localStorage.getItem('mf_pw_skip') === '1'; } catch (e) {}
    var has = true; try { has = await API.hasPassword(); } catch (e) {}
    if (!has && !off && AU) { AU.step = 'setpw'; AU.err = ''; drawAuth(); var f = $('auth').querySelector('input'); if (f) f.focus(); }
    else closeAuth();
  }
  // a signed-in user who never gave a name (old accounts, Google redirect) is asked once
  async function checkProfile() { if (!S.user || AU) return; try { if (await API.needsProfile()) { openAuth(); await auNext(); } } catch (e) {} }
  async function auSubmit(k, f) {
    var d = new FormData(f), btn = f.querySelector('button:not([type=button])'); function val(n) { return String(d.get(n) || '').trim(); }
    if (AU.busy) return; AU.busy = true; AU.err = ''; if (btn) btn.disabled = true;
    try {
      if (k === 'ausend') { AU.email = val('email').toLowerCase(); await API.sendEmailCode(AU.email); AU.step = 'code'; startWait(60); drawAuth(); var o = $('auth').querySelector('.au-d'); if (o) o.focus(); A.toast(t('au_code_sent_toast')); }
      else if (k === 'auverify') { var c = otpVal(); if (c.length !== 4) { AU.err = t('au_need4'); drawAuth(); return; } S.authBusy = true; try { await API.verifyEmailCode(AU.email, c); await auDone(); } finally { S.authBusy = false; } }
      else if (k === 'aupw') { AU.email = val('email').toLowerCase(); S.authBusy = true; try { await API.signIn(AU.email, d.get('pw')); await afterSignIn(); } finally { S.authBusy = false; } A.toast(t('welcome')); closeAuth(); }
      else if (k === 'auprofile') {
        var nm = val('name'), ph = val('phone').replace(/[^\d+ ]/g, '').trim();
        AU.pre = { name: nm, phone: val('phone') };
        if (nm.length < 2) { AU.err = t('au_name_need'); drawAuth(); return; }
        if (ph && !/^\+?[0-9 ]{8,16}$/.test(ph)) { AU.err = t('au_phone_bad'); drawAuth(); return; }
        await API.saveProfile({ name: nm, phone: ph || null }); S.user = await API.getUser(); A.render(); await auNext();
      }
      else if (k === 'ausetpw') { var pw = String(d.get('pw') || ''); if (pw.length < 6) { AU.err = t('au_pw_short'); drawAuth(); return; } await API.setPassword(pw); A.toast(t('au_pw_saved')); closeAuth(); }
    } catch (e) {
      if (!AU) return; AU.err = auErr(e);
      if (e && e.code === 'wait' && k === 'ausend') { AU.step = 'code'; startWait(e.seconds || 60); }
      if (e && e.code === 'expired') { AU.step = 'email'; }
      drawAuth();
      if (k === 'auverify') { var first = $('auth').querySelector('.au-d'); if (first) first.focus(); }
    } finally { if (AU) AU.busy = false; if (btn) btn.disabled = false; }
  }
  async function auResend() { if (!AU || AU.wait > 0) return; try { await API.sendEmailCode(AU.email); AU.err = ''; startWait(60); drawAuth(); A.toast(t('au_code_sent_toast')); } catch (e) { AU.err = auErr(e); if (e && e.seconds) startWait(e.seconds); drawAuth(); } }
  function pwCard() {
    return '<div class="acard"><p class="sub" style="margin-top:0">' + t('au_pw_card_b') + '</p><form class="f" data-aform="mypw"><label>' + t('au_new_pw') + '<input name="pw" type="password" minlength="6" required autocomplete="new-password"></label><button class="btn o">' + t('au_save_pw') + '</button></form></div>';
  }
  function settingsBlock() {
    var s = S.settings;
    return '<h3 class="h3 sp">' + IC.gear + ' ' + t('acc_settings') + '</h3><div class="acard"><form class="f" data-aform="settings">' +
      '<div><div class="sub" style="margin-bottom:6px">' + t('acc_asr') + '</div><div class="seg2">' + [['hanafi', 'acc_hanafi'], ['shafi', 'acc_shafi']].map(function (x) { return '<label><input type="radio" name="asr" value="' + x[0] + '"' + (s.asr === x[0] ? ' checked' : '') + '><span>' + t(x[1]) + '</span></label>'; }).join('') + '</div><p class="hint" style="margin:6px 0 0">' + t('acc_asr_hint') + '</p></div>' +
      '<label>' + t('acc_method') + '<select name="method">' + METHODS.map(function (m) { return '<option value="' + m[0] + '"' + (s.method === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>' + t('acc_lead') + '<select name="lead">' + [5, 10, 15, 20, 30].map(function (v) { return '<option value="' + v + '"' + (+s.lead === v ? ' selected' : '') + '>' + t('acc_min_before', { n: v }) + '</option>'; }).join('') + '</select></label>' +
      '<p class="hint" style="margin:0">' + t('acc_settings_hint') + '</p><button class="btn">' + t('acc_save_settings') + '</button></form></div>';
  }
  // Account: a short menu; each row opens its own page (#account-<page>). On a computer the menu and the page sit side by side.
  function sv(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
  var SI = {
    bell: sv('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    moon: sv('<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>'),
    users: sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
    sliders: sv('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
    key: sv('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>'),
    phone: sv('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
    shield: sv('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="m9 12 2 2 4-4"/>'),
    mosque: sv('<path d="M4 21V12a8 6 0 0 1 16 0v9M2 21h20M12 3v3M9 21v-4a3 3 0 0 1 6 0v4"/>'),
    doc: sv('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>')
  };
  function mli(page, ic, title, sub, right, cls) {
    var on = wideNow() && (S.apage || 'notifications') === page && page.indexOf('http') !== 0;
    return '<button type="button" class="mli' + (on ? ' on' : '') + '" data-act="apage" data-v="' + page + '"><span class="ic2' + (cls ? ' ' + cls : '') + '">' + SI[ic] + '</span><span class="t"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + (right || '') + '<span class="chv">›</span></button>';
  }
  function wideNow() { return window.matchMedia('(min-width: 900px)').matches; }
  function accountHtml() {
    if (!S.user) {
      var h0 = head(t('nav_account')) + signInBlock();
      if (window.MF_PWA) h0 += window.MF_PWA.accountCard();
      return '<div class="accout0">' + h0 + (window.MF_EXTRA ? window.MF_EXTRA.footer(false) : '') + '</div>';
    }
    var page = S.apage || '';
    if (wideNow()) return head(t('nav_account')) + '<div class="acc2"><div class="accmenu">' + accMenu() + '</div><div class="accpage">' + accPage(page || 'notifications') + '</div></div>';
    if (page) return '<button type="button" class="accback" data-act="apage" data-v="">‹ ' + t('nav_account') + '</button>' + accPage(page);
    return head(t('nav_account')) + accMenu();
  }
  function accMenu() {
    var u = S.user, my = S.my || [], ps = pushState(), s = S.settings || {}, r = s.ramadan || {};
    var ids = Object.keys(S.follows).filter(function (id) { return A.byId(id); });
    var anyRem = ids.some(function (id) { var f = S.follows[id]; return f.reminders && f.reminders.lead; });
    var h = '<div class="accp"><div class="pr"><span class="av4">' + esc((u.name || u.email)[0].toUpperCase()) + '</span><div style="min-width:0;flex:1"><b>' + esc(u.name || '') + '</b><div class="sub">' + esc(u.email) + '</div><div class="rolec">' +
      (S.super ? '<span class="rc sup">' + t('role_super') + '</span>' : '') + (my.length ? '<span class="rc com">' + t('role_committee') + '</span>' : '') + (!S.super && !my.length ? '<span class="rc">' + t('role_user') + '</span>' : '') + '</div></div></div>' +
      '<div class="st3"><div><b>' + ids.length + '</b><span>' + t('st_following') + '</span></div><div><b>' + (ps === 'on' ? t('st_on') : t('st_off')) + '</b><span>' + t('st_notifs') + '</span></div><div><b>' + (anyRem ? t('st_on') : t('st_off')) + '</b><span>' + t('st_reminders') + '</span></div></div></div>';
    if (S.super || my.length) {
      h += '<div class="grp">' + t('grp_manage') + '</div><div class="mgrp">';
      if (S.super) h += API.mode === 'demo'
        ? '<button type="button" class="mli" data-act="gosuper"><span class="ic2 sup">' + SI.shield + '</span><span class="t"><b>' + t('sa_console') + '</b><span>' + t('sa_console_b') + '</span></span><span class="chv">›</span></button>'
        : '<button type="button" class="mli" data-act="goconsole"><span class="ic2 sup">' + SI.shield + '</span><span class="t"><b>' + t('sa_console') + '</b><span>' + t('sa_console_b') + '</span></span><span class="chv">›</span></button>';
      my.forEach(function (m) { h += '<button type="button" class="mli" data-act="manage" data-id="' + m.id + '"><span class="ic2">' + SI.mosque + '</span><span class="t"><b>' + esc(L(m.name)) + '</b><span>' + t('acc_manage_b') + '</span></span><span class="chv">›</span></button>'; });
      h += '</div>';
    }
    h += '<div class="grp">' + t('grp_alerts') + '</div><div class="mgrp">' +
      mli('notifications', 'bell', t('acc_notifs'), ps === 'on' ? t('acc_rem_s', { n: s.lead || 15 }) : t('acc_push_t'), '<span class="pill2' + (ps === 'on' ? '' : ' off') + '">' + (ps === 'on' ? t('st_on') : t('st_off')) + '</span>') +
      mli('ramadan', 'moon', t('rm_alerts'), r.sehri || r.iftar ? [r.sehri ? t('rm_sehri_s', { n: r.sehri }) : '', r.iftar ? t('tv_iftar') : ''].filter(Boolean).join(' · ') : t('rm_off')) + '</div>';
    if (!my.length || S.myReqs.length) h += '<div class="grp">' + t('grp_help') + '</div><div class="mgrp">' + mli('committee', 'users', t('acc_committee'), S.myReqs.length ? t('st_' + S.myReqs[0].status) : t('acc_manage_short')) + '</div>';
    h += '<div class="grp">' + t('grp_app') + '</div><div class="mgrp">' +
      mli('prayer', 'sliders', t('acc_settings'), (s.asr === 'shafi' ? t('asr_shafi_s') : t('asr_hanafi_s')) + ' · ' + (s.method || 'Karachi')) +
      mli('password', 'key', t('au_pw_card'), t('au_pw_short_b')) +
      (window.MF_PWA && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches) ? mli('install', 'phone', t('pwa_install_t'), t('pwa_install_s')) : '') +
      mli('legal', 'doc', t('legal_t'), t('legal_s')) + '</div>' +
      '<button type="button" class="accout" data-act="logout">' + t('logout') + '</button>';
    return h;
  }
  function accPage(page) {
    var h = '<div class="hhead"><div><h1>' + ({ notifications: t('acc_notifs'), ramadan: t('rm_alerts'), committee: t('acc_committee'), prayer: t('acc_settings'), password: t('au_pw_card'), install: t('pwa_install_t'), legal: t('legal_t') }[page] || '') + '</h1></div></div>';
    var my = S.my || [];
    if (page === 'notifications') {
      var ps = pushState();
      h += '<div class="acard">' + (ps === 'on' ? '<div class="notice ok"><div>' + t('acc_push_on_s') + '</div></div>' : '<div class="pushrow"><div><b>' + t('acc_push_t') + '</b><div class="sub">' + t(ps === 'blocked' ? 'acc_push_blocked' : ps === 'unsupported' ? 'acc_push_unsupported' : ps === 'ios-install' ? 'pwa_ios_push' : 'acc_push_b') + '</div></div><button type="button" class="btn s" data-act="enablepush">' + t('acc_turn_on') + '</button></div>') + '</div>' +
        '<p class="hint">' + t('notif_hint') + '</p><h3 class="h3 sp">' + t('acc_recent') + '</h3><div class="acard">' +
        (S.notifs.length ? S.notifs.slice(0, 12).map(function (n) { return '<button type="button" class="nrow" data-act="' + (n.kind === 'review' ? 'gosuper' : n.kind === 'checkup' ? 'manage' : 'opennotif') + '" data-v="' + esc(n.slug || '') + '" data-id="' + esc(n.mosque_id || '') + '"><span class="nk ' + n.kind + '"></span><span><b>' + esc(n.title) + '</b><span class="sub">' + esc(n.body) + '</span></span></button>'; }).join('') : '<div class="sub" style="padding:8px 0">' + t('acc_no_notifs') + '</div>') + '</div>';
    } else if (page === 'ramadan') h += window.MF_RAM ? window.MF_RAM.alertsBlock().replace(/^<h3[^>]*>.*?<\/h3>/, '') : '';
    else if (page === 'committee') {
      h += '<div class="acard">' + S.myReqs.map(function (r) { var mn = r.mosque_id && A.byId(r.mosque_id) ? L(A.byId(r.mosque_id).name) : (r.new_mosque && r.new_mosque.name) || ''; return '<div class="reqs"><b>' + esc(mn) + '</b> <span class="st ' + r.status + '">' + t('st_' + r.status) + '</span>' + (r.note ? '<div class="sub">' + esc(r.note) + '</div>' : '') + '</div>'; }).join('') +
        '<p class="sub">' + t('acc_committee_b') + '</p><button type="button" class="btn s" data-act="request">' + t('acc_request') + '</button></div>';
      my.forEach(function (m) { h += '<button type="button" class="arow" data-act="manage" data-id="' + m.id + '"><span class="aico com">' + IC.mosque + '</span><span><b>' + t('acc_manage', { name: esc(L(m.name)) }) + '</b><span class="sub">' + t('acc_manage_b') + '</span></span>' + IC.chev + '</button>'; });
    } else if (page === 'prayer') h += settingsBlock().replace(/^<h3[^>]*>.*?<\/h3>/, '');
    else if (page === 'password') h += pwCard();
    else if (page === 'install') h += window.MF_PWA ? window.MF_PWA.accountCard() : '';
    else if (page === 'legal') h += (window.MF_EXTRA ? window.MF_EXTRA.footer(true) : '');
    return '<div class="accpage-in">' + h + '</div>';
  }

  /* ---------------- committee access request ---------------- */
  var Q = null;
  function openRequest(pre) {
    if (!S.user) { openAuth(); return; }
    Q = { mode: pre && pre.place ? 'new' : 'existing', mosque_id: (pre && pre.mosque_id) || '', lat: pre && pre.place ? pre.place.lat : null, lng: pre && pre.place ? pre.place.lng : null, place_id: pre && pre.place && pre.place.place_id && pre.place.place_id.indexOf('demo') !== 0 ? pre.place.place_id : null };
    A.modal('<h2>' + t('acc_request') + '</h2><p class="sub">' + t('acc_req_sub') + '</p><div id="reqbox"></div>');
    drawRequest();
  }
  function drawRequest() {
    var box = $('reqbox'); if (!box) return;
    var keep = {}; [].forEach.call(box.querySelectorAll('input,select,textarea'), function (i) { if (i.name && i.type !== 'radio' && i.type !== 'checkbox') keep[i.name] = i.value; else if (i.type === 'checkbox') keep[i.name] = i.checked; });
    var list = S.list.slice().sort(function (a, b) { return a.name.en.localeCompare(b.name.en); });
    var h = '<form class="f" data-aform="request"><label>' + t('acc_full_name') + '<input name="full_name" required maxlength="80" value="' + esc(S.user.name || '') + '"></label>' +
      '<div class="kv"><span>' + t('sa_account_email') + '</span><b>' + esc(S.user.email || '') + '</b></div>' +
      '<label>' + t('acc_mobile') + '<input name="phone" type="tel" required inputmode="tel" pattern="\\+?[0-9 ]{8,16}" placeholder="+91 98xxx xxxxx"></label>' +
      '<label>' + t('acc_role') + '<select name="role">' + ROLES.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label>' +
      '<div class="seg2">' + [['existing', 'acc_existing'], ['new', 'acc_new_mosque']].map(function (x) { return '<label><input type="radio" name="mode" value="' + x[0] + '" data-act="reqmode"' + (Q.mode === x[0] ? ' checked' : '') + '><span>' + t(x[1]) + '</span></label>'; }).join('') + '</div>';
    if (Q.mode === 'existing') h += '<label>' + t('mosque') + '<select name="mosque_id" required><option value="">' + t('acc_choose') + '</option>' + list.map(function (m) { return '<option value="' + m.id + '"' + (Q.mosque_id === m.id ? ' selected' : '') + '>' + esc(L(m.name)) + ' — ' + esc(L(m.area)) + '</option>'; }).join('') + '</select></label>';
    else h += '<label>' + t('mosque_name') + '<input name="m_name" required maxlength="120"></label><label>' + t('acc_area') + '<input name="m_area" maxlength="120"></label><label>' + t('address_en') + '<input name="m_address" maxlength="300"></label>' +
      '<div class="locbox"><button type="button" class="btn s o" data-act="reqloc">' + IC.loc + t('acc_use_loc') + '</button><span class="sub">' + (Q.lat != null ? t('acc_loc_set', { ll: '<bdi>' + (+Q.lat).toFixed(5) + ', ' + (+Q.lng).toFixed(5) + '</bdi>' }) : t('acc_loc_hint')) + '</span></div>';
    h += '<label class="cb und"><input type="checkbox" name="undertaking" required> <span>' + t('acc_undertaking') + '</span></label><p class="legal-note">' + t('x_und_terms') + '</p>' +
      '<div class="row"><button class="btn g">' + t('acc_send_req') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div></form>';
    box.innerHTML = h;
    Object.keys(keep).forEach(function (k) { var i = box.querySelector('[name="' + k + '"]'); if (!i) return; if (i.type === 'checkbox') i.checked = keep[k]; else if (k !== 'mosque_id') i.value = keep[k]; });
  }

  /* ---------------- super admin panel ---------------- */
  S.stab = 'requests'; S.sup = null; S.sq = '';
  async function loadSuper() { S.sup = null; A.render(); if (window.MF_VOL) window.MF_VOL.loadSuper(); if (window.MF_DON) window.MF_DON.loadSuper(); try { S.sup = await API.superData(); } catch (e) { S.sup = { error: (e && e.message) || t('err_generic') }; } if (S.view === 'super') A.render(); }
  function mName(id) { var m = S.sup && S.sup.mosques.filter(function (x) { return x.id === id; })[0]; return m ? m.name : id; }
  function superHtml() {
    if (!S.user || !S.super) return head(t('acc_super_panel')) + '<div class="sec"><div class="notice warn">' + t('acc_not_super') + '</div></div>';
    var d = S.sup, pend = d && d.requests ? d.requests.filter(function (r) { return r.status === 'pending'; }) : [];
    var h = '<div class="suptabs">' + '<div class="tabs">' + [['requests', 'sa_requests', pend.length], ['mosques', 'sa_mosques', 0], ['ratings', 'sa_ratings', 0]].concat(window.MF_DON ? [['donations', 'sa_donations', window.MF_DON.superCount()]] : []).map(function (x) { return '<button type="button" class="' + (S.stab === x[0] ? 'on' : '') + '" data-act="stab" data-v="' + x[0] + '">' + t(x[1]) + (x[2] ? '<span class="bdg"><bdi>' + x[2] + '</bdi></span>' : '') + '</button>'; }).join('') + '</div></div>';
    if (S.stab === 'donations' && window.MF_DON) return h + '<div class="sec">' + window.MF_DON.superTab() + '</div>';
    if (!d) return h + '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    if (d.error) return h + '<div class="sec"><div class="notice err">' + esc(d.error) + '</div></div>';
    h += '<div class="sec">';
    if (S.stab === 'volunteers' && window.MF_VOL) h += window.MF_VOL.superTab();
    else if (S.stab === 'requests') {
      if (!pend.length) h += '<div class="empty">' + t('sa_no_requests') + '</div>';
      pend.forEach(function (r) {
        var nm = r.new_mosque && typeof r.new_mosque === 'object' ? r.new_mosque : null, la = nm ? Number(nm.lat) : NaN, lo = nm ? Number(nm.lng) : NaN; // user-submitted JSON
        h += '<div class="ib"><div class="ib-h"><b>' + esc(r.name) + '</b> · ' + esc(r.role) + ' · <span class="sub">' + A.ago(r.ts) + '</span></div>' +
          '<div class="kv"><span>' + t('sa_account_email') + '</span><b>' + esc(r.email) + '</b><span>' + t('acc_mobile') + '</span><b><bdi>' + esc(r.phone) + '</bdi></b><span>' + t('mosque') + '</span><b>' +
          (nm ? '<span class="rc new">' + t('sa_new') + '</span> ' + esc(nm.name) + (nm.area ? ', ' + esc(nm.area) : '') + (isFinite(la) && isFinite(lo) ? '<br><a href="https://www.google.com/maps/search/?api=1&query=' + la + ',' + lo + '" target="_blank" rel="noopener">' + t('sa_check_map') + '</a>' : '') : esc(mName(r.mosque_id))) +
          '</b><span>' + t('sa_undertaking') + '</span><b class="ok">✓ ' + t('sa_accepted') + '</b></div>' +
          '<div class="row"><button type="button" class="btn g" data-act="sapprove" data-v="' + r.id + '">' + t('sa_approve') + '</button><button type="button" class="btn r" data-act="sreject" data-v="' + r.id + '">' + t('reject') + '</button></div>' +
          '<input class="rjn" data-rnote="' + r.id + '" maxlength="300" placeholder="' + esc(t('sa_reject_note')) + '"></div>';
      });
      var done = d.requests.filter(function (r) { return r.status !== 'pending'; }).slice(0, 10);
      if (done.length) h += '<h3 class="h3">' + t('sa_recent') + '</h3>' + done.map(function (r) { return '<div class="li">' + esc(r.name) + ' · ' + esc(r.new_mosque ? r.new_mosque.name : mName(r.mosque_id)) + ' <span class="st ' + r.status + '">' + t('st_' + r.status) + '</span></div>'; }).join('');
    } else if (S.stab === 'mosques') {
      h += '<div class="row" style="margin:0 0 10px"><input class="sq" id="sq" placeholder="' + esc(t('search_ph')) + '" value="' + esc(S.sq) + '"><button type="button" class="btn s" data-act="saddmosque">+ ' + t('sa_add_mosque') + '</button><button type="button" class="btn s o" data-act="xcsv">' + t('x_import') + '</button></div><div id="slist">' + mosqueList() + '</div>';
    } else {
      h += '<p class="hint" style="margin:0 0 8px">' + t('sa_ratings_hint') + '</p>' + d.reviews.map(function (r) {
        return '<div class="pend"><b dir="auto">' + esc(r.name) + '</b> ' + (r.rating ? window.MF_COMM.stars(r.rating) : '') + ' <span class="sub">· ' + esc(mName(r.mosque_id)) + ' · ' + A.ago(r.ts) + '</span>' + (r.body ? '<p dir="auto">' + esc(r.body) + '</p>' : '') + '<div class="row"><button type="button" class="btn s r" data-act="srmrating" data-v="' + r.id + '">' + t('sa_remove_rating') + '</button></div></div>';
      }).join('');
    }
    return h + '</div>';
  }
  function mosqueList() {
    var d = S.sup, q = S.sq.trim().toLowerCase();
    return d.mosques.filter(function (m) { return !q || (m.name + ' ' + (m.area || '')).toLowerCase().indexOf(q) >= 0; }).map(function (m) {
      var adm = d.admins.filter(function (a) { return a.mosque_id === m.id; });
      return '<div class="ib"><div class="ib-h"><b>' + esc(m.name) + '</b> <span class="st ' + m.status + '">' + t('st_' + m.status) + '</span><div class="sub">' + esc(m.area || '') + ' · ' + (m.updated ? t('updated', { when: A.ago(m.updated) }) : t('c_never')) + '</div></div>' +
        '<div class="adms">' + (adm.length ? adm.map(function (a) { return '<span class="admc">' + esc(a.email) + '<button type="button" data-act="srmadmin" data-m="' + m.id + '" data-u="' + a.user_id + '" aria-label="Remove">×</button></span>'; }).join('') : '<span class="sub">' + t('sa_no_admins') + '</span>') + '</div>' +
        '<div class="row"><input class="sq" data-addadm="' + m.id + '" type="email" placeholder="' + esc(t('sa_admin_email')) + '"><button type="button" class="btn s o" data-act="saddadmin" data-m="' + m.id + '">' + t('sa_add_admin') + '</button></div>' +
        '<div class="row">' + (m.status === 'verified' ? '<button type="button" class="btn s r" data-act="sstatus" data-m="' + m.id + '" data-v="suspended">' + t('sa_suspend') + '</button>' : '<button type="button" class="btn s g" data-act="sstatus" data-m="' + m.id + '" data-v="verified">' + t('sa_verify') + '</button>') +
        '<button type="button" class="btn s o" data-act="smanage" data-m="' + m.id + '">' + t('sa_manage') + '</button></div></div>';
    }).join('') || '<div class="empty">' + t('empty') + '</div>';
  }
  function addMosqueForm() {
    var c = S.loc || (window.MF_CONFIG && window.MF_CONFIG.CITY_CENTER) || { lat: '', lng: '' };
    A.modal('<h2>' + t('sa_add_mosque') + '</h2><form class="f" data-aform="addmosque"><label>' + t('mosque_name') + '<input name="name_en" required maxlength="120"></label><label>' + t('name_ur') + '<input name="name_ur" maxlength="120" dir="rtl" class="ur"></label><label>' + t('acc_area') + '<input name="area_en" maxlength="120"></label>' +
      '<button type="button" class="btn s o" data-act="xloc">' + t('x_use_here') + '</button><div class="two"><label>Latitude<input name="lat" required inputmode="decimal" value="' + c.lat + '"></label><label>Longitude<input name="lng" required inputmode="decimal" value="' + c.lng + '"></label></div><p class="hint" style="margin:0">' + t('sa_latlng_hint') + '</p>' +
      '<label>Google Place ID (' + t('c_optional') + ')<input name="google_place_id" maxlength="200"></label><div class="row"><button class="btn g">' + t('sa_add_mosque') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div></form>');
  }
  async function sdo(fn, msg) { try { await fn(); A.toast(msg); await loadSuper(); await A.reloadList(); } catch (e) { A.toast(e && e.message === 'no_such_user' ? t('sa_no_user') : esc((e && e.message) || t('err_generic'))); } }

  /* ---------------- events ---------------- */
  function act(a, b) {
    var id = b.getAttribute('data-id'), v = b.getAttribute('data-v');
    switch (a) {
      case 'demosignin': API.signInDemo(v).then(afterSignIn).then(function () { closeAuth(); A.toast(t('welcome')); }); return true;
      case 'google': API.signInGoogle().catch(function (e) { if (AU) { AU.err = auErr(e); drawAuth(); } else A.toast(auErr(e)); }); return true;
      case 'signin': openAuth(); return true;
      case 'authclose': closeAuth(); return true;
      case 'authskip': try { localStorage.setItem('mf_pw_skip', '1'); } catch (e) {} closeAuth(); return true;
      case 'aumode': if (AU) { AU.mode = v; AU.step = 'email'; AU.err = ''; drawAuth(); var f1 = $('auth').querySelector('input'); if (f1) f1.focus(); } return true;
      case 'auchange': if (AU) { AU.step = 'email'; AU.err = ''; drawAuth(); } return true;
      case 'auresend': auResend(); return true;
      case 'aueye': { var inp = b.parentNode.querySelector('input'); inp.type = inp.type === 'password' ? 'text' : 'password'; b.textContent = t(inp.type === 'password' ? 'au_show' : 'au_hide'); } return true;
      case 'goaccount': A.closeModal(); A.go('account'); return true;
      case 'gosuper': A.go('super'); return true;
      case 'goconsole': A.go('console'); return true;
      case 'manage': S.amid = id; S.atab = 'times'; S.adata = null; A.go('admin'); return true;
      case 'followopts': openFollow(id); return true;
      case 'fset': { var fs = S.follows[id]; if (!fs) return true; var key = b.getAttribute('data-k') === 'times' ? 'notify_times' : 'notify_events'; fs[key] = fs[key] === false; saveFollow(id, t('acc_saved')); if (fs[key] && pushState() === 'off') enablePush(); return true; }
      case 'flead': { var fl = S.follows[id]; if (!fl) return true; var ld = +v; fl.reminders = ld ? { lead: ld, prayers: (fl.reminders && fl.reminders.prayers) || PR } : {}; saveFollow(id, ld ? t('acc_rem_s', { n: ld }) : t('acc_rem_off')); if (ld && pushState() === 'off') enablePush(); return true; }
      case 'fpr': { var fp = S.follows[id]; if (!fp || !fp.reminders || !fp.reminders.lead) return true; var ps0 = (fp.reminders.prayers || PR).slice(), ix = ps0.indexOf(v); if (ix >= 0) { if (ps0.length > 1) ps0.splice(ix, 1); } else ps0.push(v); fp.reminders.prayers = PR.filter(function (p) { return ps0.indexOf(p) >= 0; }); saveFollow(id); return true; }
      case 'apage': S.apage = v || ''; if (wideNow()) A.render(); else A.go(v ? 'account-' + v : 'account'); return true;
      case 'ftog': { var f0 = S.follows[id]; if (!f0) return true; var on0 = f0.notify_times !== false || f0.notify_events !== false; f0.notify_times = !on0; f0.notify_events = !on0; A.render(); if (!on0 && pushState() === 'off') enablePush(); (S.user ? API.setFollow(id, f0) : Promise.resolve(saveLocal())).then(function () { A.toast(t(on0 ? 'rem_muted' : 'rem_unmuted')); }, function (e) { A.toast(esc(e.message)); }); return true; }
      case 'unfollow': delete S.follows[id]; if (window.MF_TV && window.MF_TV.homeId() === id) window.MF_TV.setHome(Object.keys(S.follows)[0] || null); (S.user ? API.setFollow(id, null) : Promise.resolve(saveLocal())).then(function () { A.closeModal(); A.render(); A.toast(t('acc_unfollowed')); }); return true;
      case 'enablepush': enablePush(); return true;
      case 'opennotif': if (v) A.go('m-' + v); return true;
      case 'request': openRequest(null); return true;
      case 'reqmode': Q.mode = b.value; drawRequest(); return true;
      case 'reqloc':
        if (!navigator.geolocation) { A.toast(t('loc_fail')); return true; }
        navigator.geolocation.getCurrentPosition(function (p) { Q.lat = p.coords.latitude; Q.lng = p.coords.longitude; drawRequest(); }, function () { A.toast(t('loc_fail')); }, { enableHighAccuracy: true, timeout: 10000 });
        return true;
      case 'stab': S.stab = v; A.render(); return true;
      case 'sapprove': sdo(function () { return API.approveRequest(v); }, t('sa_approved')); return true;
      case 'sreject': { var n = document.querySelector('[data-rnote="' + v + '"]'); if (n && !n.value.trim()) { n.focus(); A.toast(t('sa_reject_note')); return true; } sdo(function () { return API.rejectRequest(v, n ? n.value.trim() : ''); }, t('sa_rejected')); return true; }
      case 'sstatus': sdo(function () { return API.setMosqueStatus(b.getAttribute('data-m'), v); }, t('sa_status_saved')); return true;
      case 'saddadmin': { var mid = b.getAttribute('data-m'), inp = document.querySelector('[data-addadm="' + mid + '"]'); if (!inp || !inp.value.trim()) { if (inp) inp.focus(); return true; } sdo(function () { return API.addAdminByEmail(mid, inp.value.trim()); }, t('sa_admin_added')); return true; }
      case 'srmadmin': sdo(function () { return API.removeAdmin(b.getAttribute('data-m'), b.getAttribute('data-u')); }, t('sa_admin_removed')); return true;
      case 'srmrating': sdo(function () { return API.removeRating(v); }, t('sa_rating_removed')); return true;
      case 'saddmosque': addMosqueForm(); return true;
      case 'smanage': (async function () {
        var mid2 = b.getAttribute('data-m');
        try { var m = await API.getMosque(mid2); S.my = S.my.filter(function (x) { return x.id !== mid2; }).concat([m]); S.amid = mid2; S.atab = 'times'; S.adata = null; A.go('admin'); } catch (e) { A.toast(esc(e.message)); }
      })(); return true;
    }
    return false;
  }
  document.addEventListener('input', function (e) { if (e.target.id === 'sq') { S.sq = e.target.value; var l = $('slist'); if (l) l.innerHTML = mosqueList(); } });
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('[data-aform]'); if (!f) return; e.preventDefault();
    var k = f.getAttribute('data-aform');
    if (/^au/.test(k)) { auSubmit(k, f); return; }
    var d = new FormData(f), btn = f.querySelector('button:not([type=button])'); function val(n) { return String(d.get(n) || '').trim(); }
    if (btn) btn.disabled = true;
    try {
      if (k === 'mypw') { var np = String(d.get('pw') || ''); if (np.length < 6) { A.toast(t('au_pw_short')); return; } await API.setPassword(np); f.reset(); A.toast(t('au_pw_saved')); }
      else if (k === 'settings') {
        S.settings = Object.assign({}, S.settings, { asr: val('asr') || 'hanafi', method: val('method') || 'Karachi', lead: +val('lead') || 15 }); // keep home and ramadan
        saveLocal(); if (S.user) await API.saveSettings(S.settings);
        if (window.MF_JOURNEY && S.j && S.j.routes && S.j.routes.length) window.MF_JOURNEY.refresh();
        A.toast(t('acc_settings_saved'));
      } else if (k === 'follow') {
        var id = f.getAttribute('data-id'), lead = +val('lead'), prs = PR.filter(function (p) { return d.get('p_' + p) === 'on'; });
        var o = { notify_times: d.get('times') === 'on', notify_events: d.get('events') === 'on', reminders: lead ? { lead: lead, prayers: prs.length ? prs : PR } : {} };
        S.follows[id] = o; if (S.user) await API.setFollow(id, o); else saveLocal();
        A.closeModal(); A.render();
        if (S.user && (lead || o.notify_times || o.notify_events) && pushState() === 'off') A.toast(t('acc_turn_on_hint')); else A.toast(t('acc_saved'));
      } else if (k === 'request') {
        // the email is the signed-in account's (the account that gets access), never typed in
        var mode = val('mode') || Q.mode, r = { full_name: val('full_name'), email: (S.user && S.user.email) || '', phone: val('phone'), role: val('role'), undertaking: d.get('undertaking') === 'on' };
        if (!r.undertaking) { A.toast(t('acc_need_undertaking')); return; }
        if (mode === 'existing') { if (!val('mosque_id')) { A.toast(t('acc_choose')); return; } r.mosque_id = val('mosque_id'); }
        else { if (Q.lat == null) { A.toast(t('acc_loc_needed')); return; } r.new_mosque = { name: val('m_name'), area: val('m_area'), address: val('m_address'), lat: Q.lat, lng: Q.lng, place_id: Q.place_id }; }
        await API.submitRequest(r); A.closeModal(); S.myReqs = await API.myRequests(); A.render(); A.toast(t('acc_req_sent'));
      } else if (k === 'addmosque') {
        var lat = parseFloat(val('lat')), lng = parseFloat(val('lng'));
        if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) { A.toast(t('sa_bad_latlng')); return; }
        var nid = await API.addMosque({ name_en: val('name_en'), name_ur: val('name_ur') || null, area_en: val('area_en') || null, lat: lat, lng: lng, google_place_id: val('google_place_id') || null });
        A.closeModal(); A.toast(t('sa_mosque_added')); await A.reloadList();
        // straight to its times, so the board can be photographed while standing in the mosque
        var nm = await API.getMosque(nid); S.my = S.my.filter(function (x) { return x.id !== nid; }).concat([nm]); S.amid = nid; S.atab = 'times'; S.adata = null; S.survey = nid; A.go('admin');
      }
    } catch (err) { A.toast(esc((err && err.message) || t('err_generic'))); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  });

  window.MF_ACC = { phoneBanner: phoneBanner, followLine: followLine, pushState: pushState, checkProfile: checkProfile, openAuth: openAuth, closeAuth: closeAuth, signInBlock: signInBlock, act: act, load: load, afterSignIn: afterSignIn, accountHtml: accountHtml, superHtml: superHtml, loadSuper: loadSuper, isFollowing: isFollowing, follow: follow, openFollow: openFollow, openRequest: openRequest, signOutCleanup: signOutCleanup };
})();
