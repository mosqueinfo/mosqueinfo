// Mosque Info – screens and behaviour.
(function () {
  'use strict';
  var C = window.MF_CONFIG || {}, API = window.MF_API, D = window.MF_I18N, MAP = window.MF_MAP, U = window.MF_UTIL;
  var P = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var $ = function (id) { return document.getElementById(id); };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function jp(s, d) { try { return JSON.parse(s) || d; } catch (e) { return d; } }

  var S = {
    lang: ls('mf_lang') === 'ur' ? 'ur' : 'en', view: 'home', list: [], sel: null, tab: 'times', q: '', filter: 'all', loc: null,
    saved: jp(ls('mf_saved'), []), user: null, my: [], amid: null, atab: 'times', adata: null, detail: null,
    mapOn: false, peekH: 0, lastOff: null, place: null, mq: '', mchip: null, mode: null, prevMode: null, results: null, sheet: null, sugOpen: false, showArea: false, layersOpen: false, layer: { satellite: false, traffic: false }, loading: true, offline: false, error: null, justPosted: false
  };
  var wide = window.matchMedia('(min-width: 900px)'), suppressClick = false;

  /* ---------- helpers ---------- */
  function t(k, v) { var d = D[S.lang] || D.en, s = d[k] != null ? d[k] : (D.en[k] != null ? D.en[k] : k); if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function L(o) { return o ? (o[S.lang] || o.en || '') : ''; }
  function toMin(h) { if (!h) return null; var p = h.split(':'); return +p[0] * 60 + +p[1]; }
  function t12(h, ap) { if (!h) return '–'; var p = h.split(':'), x = +p[0], s = x >= 12 ? 'PM' : 'AM'; x = x % 12 || 12; return x + ':' + p[1] + (ap === false ? '' : ' ' + s); }
  function T12(h, ap) { return '<bdi>' + t12(h, ap) + '</bdi>'; }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function pn(k) { return t('p_' + k); }
  function more(x) { return (x && x.jamat2 ? '<div class="sub">' + t('jamat2') + ' ' + T12(x.jamat2) + '</div>' : '') + (x && x.jamat3 ? '<div class="sub">' + t('jamat3') + ' ' + T12(x.jamat3) + '</div>' : ''); }
  function locale() { return S.lang === 'ur' ? 'ur-u-nu-latn' : 'en-IN'; }
  function cap(x) { return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }
  function fdate(isoD, o) { try { return new Date(isoD + 'T00:00:00').toLocaleDateString(locale(), o || { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return isoD; } }
  function day(m, d) {
    var fri = (d || new Date()).getDay() === 5;
    return P.map(function (k) {
      if (k === 'dhuhr' && fri && m.times.jumuah && m.times.jumuah.jamat) return Object.assign({ k: 'jumuah' }, m.times.jumuah);
      return Object.assign({ k: k }, m.times[k] || {});
    });
  }
  function nextJ(m) {
    var n = nowMin(), l = day(m);
    for (var i = 0; i < l.length; i++) { var j = toMin(l[i].jamat); if (j != null && j > n) return { i: i, it: l[i], mins: j - n, tom: false }; }
    var l2 = day(m, new Date(Date.now() + 864e5)), j0 = toMin(l2[0].jamat);
    return { i: 0, it: l2[0], mins: j0 == null ? null : 1440 - n + j0, tom: true };
  }
  function inTxt(x) { if (x == null) return ''; if (x < 1) return t('now'); if (x < 60) return t('in_min', { n: '<bdi>' + x + '</bdi>' }); var h = Math.floor(x / 60), r = x % 60; return r ? t('in_hm', { h: '<bdi>' + h + '</bdi>', m: '<bdi>' + r + '</bdi>' }) : t('in_h', { h: '<bdi>' + h + '</bdi>' }); }
  function dist(m) {
    if (!S.loc) return null; var R = 6371, r = Math.PI / 180, a = (m.lat - S.loc.lat) * r, b = (m.lng - S.loc.lng) * r;
    var h = Math.pow(Math.sin(a / 2), 2) + Math.cos(S.loc.lat * r) * Math.cos(m.lat * r) * Math.pow(Math.sin(b / 2), 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function kmTxt(m) { var d = dist(m); return d == null ? '' : t('km', { n: '<bdi>' + (d < 10 ? d.toFixed(1) : Math.round(d)) + '</bdi>' }); }
  function ago(ts) { if (!ts) return ''; var d = Math.floor((Date.now() - new Date(ts).getTime()) / 864e5); return d < 1 ? t('ago_today') : d === 1 ? t('ago_yesterday') : t('ago_days', { n: '<bdi>' + d + '</bdi>' }); }
  function agoShort(ts) { var s = (Date.now() - new Date(ts).getTime()) / 1000; if (s < 3600) return t('ago_min', { n: '<bdi>' + Math.max(1, Math.round(s / 60)) + '</bdi>' }); if (s < 86400) return t('ago_hr', { n: '<bdi>' + Math.round(s / 3600) + '</bdi>' }); return ago(ts); }
  function byId(id) { return S.list.concat(S.my).filter(function (m) { return m.id === id; })[0]; }
  function bySlug(s) { return S.list.concat(S.my).filter(function (m) { return m.slug === s; })[0]; }
  function base() { return (C.SITE_URL || location.origin).replace(/\/$/, ''); }
  function mLink(m) { return base() + (m.code ? '/' + m.code : '/m/' + m.slug); }
  function dirUrl(lat, lng, pid) { return 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng + (pid ? '&destination_place_id=' + encodeURIComponent(pid) : ''); }
  function waText(m) {
    var d = day(m);
    return '🕌 ' + L(m.name) + (L(m.area) ? ', ' + L(m.area) : '') + '\n' + t('wa_today') + ': ' +
      d.map(function (x) { return pn(x.k) + ' ' + t12(x.jamat); }).join(' · ') + '\n' + t('wa_live') + ': ' + mLink(m) + '\n' + t('wa_all') + ': ' + base();
  }

  // Times image card for WhatsApp / share sheet (falls back to a wa.me text link)
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fitTxt(c, s, max) { if (c.measureText(s).width <= max) return s; while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
  async function shareCard(m) {
    try { await Promise.all(['700', '500', '400'].map(function (w) { return document.fonts.load(w + ' 40px "Google Sans"'); })); } catch (x) { }
    var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
    var F = '"Google Sans", system-ui, sans-serif', ur = S.lang === 'ur';
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#16803d'); g.addColorStop(1, '#0b3f20'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 4; rr(c, W - 300, -120, 420, 520, 200); c.stroke();
    c.direction = ur ? 'rtl' : 'ltr'; c.textAlign = ur ? 'right' : 'left'; var X = ur ? W - 80 : 80;
    c.fillStyle = '#fbf1d9'; c.font = '500 34px ' + F; c.fillText('🕌  ' + t('wa_today'), X, 130);
    c.fillStyle = '#fff'; c.font = '700 68px ' + F; c.fillText(fitTxt(c, L(m.name), W - 160), X, 225);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '400 36px ' + F; c.fillText(fitTxt(c, L(m.area) || '', W - 160), X, 282);
    var d = day(m), nx = nextJ(m), y = 350;
    d.forEach(function (x) {
      var on = nx && !nx.tom && nx.it.k === x.k; c.fillStyle = on ? '#fbf1d9' : 'rgba(255,255,255,.1)'; rr(c, 60, y, W - 120, 130, 30); c.fill();
      c.fillStyle = on ? '#0b3f20' : '#fff'; c.textAlign = ur ? 'right' : 'left'; c.font = '500 46px ' + F; c.fillText(pn(x.k), X + (ur ? -20 : 20), y + 82);
      c.textAlign = ur ? 'left' : 'right'; c.font = '700 58px ' + F; c.fillText(t12(x.jamat), ur ? 100 : W - 100, y + 86);
      y += 148;
    });
    c.textAlign = 'center'; c.direction = 'ltr'; c.fillStyle = '#fff'; c.font = '500 36px ' + F; c.fillText(mLink(m).replace(/^https?:\/\//, ''), W / 2, H - 120);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '400 28px ' + F; c.fillText('Mosque Info · by zeoez', W / 2, H - 70);
    return await new Promise(function (r) { cv.toBlob(r, 'image/png'); });
  }
  async function shareWa(m) {
    var url = 'https://wa.me/?text=' + encodeURIComponent(mLink(m)); // card picture + link only
    if (navigator.canShare && navigator.share) {
      try {
        var b = await shareCard(m), f = b && new File([b], (m.code || m.slug || 'mosque') + '-times.png', { type: 'image/png' });
        if (f && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: mLink(m) }); return; }
      } catch (x) { if (x && x.name === 'AbortError') return; }
    }
    window.open(url, '_blank', 'noopener');
  }
  // Follow (replaces the old Save): followers get updates, events and jamat reminders
  function isSaved(id) { return window.MF_ACC ? window.MF_ACC.isFollowing(id) : S.saved.indexOf(id) >= 0; }
  function toggleSave(id) { if (!window.MF_ACC) return; if (isSaved(id)) window.MF_ACC.openFollow(id); else window.MF_ACC.follow(id); }
  function toast(msg) { var e = $('toast'); e.innerHTML = msg; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { e.classList.remove('on'); }, 2800); }
  function errMsg(e) { return esc((e && e.message) || t('err_generic')); }

  var ICON = {
    flag: '<svg class="ic" viewBox="0 -960 960 960"><path d="M200-120v-680h343l19 86h238v370H544l-19-85H260v309h-60Zm300-452Zm86 146h134v-250H510l-19-86H260v251h272l14 85Z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    search: '<svg class="ic" viewBox="0 -960 960 960"><path d="M796-121 533-384q-30 26-70 40.5T378-329q-108 0-183-75t-75-181q0-106 75-181t182-75q106 0 180.5 75T632-585q0 43-14 83t-42 75l264 262-44 44ZM377-389q81 0 138-57.5T572-585q0-81-57-138.5T377-781q-82 0-139.5 57.5T180-585q0 81 57.5 138.5T377-389Z"/></svg>',
    dir: '<svg class="ic" viewBox="0 -960 960 960"><path d="M320-360h60v-130h184v85l116-115-116-116v86H350q-13 0-21.5 8.5T320-520v160ZM480-77q-12 0-23.5-4T437-93L93-437q-8-8-12-19.5T77-480q0-12 4-23.5T93-523l344-344q8-8 19.5-12t23.5-4q12 0 23.5 4t19.5 12l344 344q8 8 12 19.5t4 23.5q0 12-4 23.5T867-437L523-93q-8 8-19.5 12T480-77Z"/></svg>',
    share: '<svg class="ic" viewBox="0 -960 960 960"><path d="M686-80q-47.5 0-80.75-33.25T572-194q0-8 5-34L278-403q-16.28 17.34-37.64 27.17Q219-366 194-366q-47.5 0-80.75-33T80-480q0-48 33.25-81T194-594q24 0 45 9.3 21 9.29 37 25.7l301-173q-2-8-3.5-16.5T572-766q0-47.5 33.25-80.75T686-880q47.5 0 80.75 33.25T800-766q0 47.5-33.25 80.75T686-652q-23.27 0-43.64-9Q622-670 606-685L302-516q3 8 4.5 17.5t1.5 18q0 8.5-1 16t-3 15.5l303 173q16-15 36.09-23.5 20.1-8.5 43.07-8.5Q734-308 767-274.75T800-194q0 47.5-33.25 80.75T686-80Zm.04-60q22.96 0 38.46-15.54 15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5Zm-492-286q22.96 0 38.46-15.54 15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5ZM724.5-727.54q15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5 22.96 0 38.46-15.54ZM686-194ZM194-480Zm492-286Z"/></svg>',
    call: '<svg class="ic" viewBox="0 -960 960 960"><path d="M795-120q-116 0-236.5-56T335-335Q232-438 176-558.5T120-795q0-19.29 12.86-32.14Q145.71-840 165-840h140q14 0 24 10t14 25l26.93 125.64Q372-665 369.5-653.5t-10.73 19.73L259-533q26 44 55 82t64 72q37 38 78 69.5t86 55.5l95-98q10-11 23.15-15 13.15-4 25.85-2l119 26q15 4 25 16.04 10 12.05 10 26.96v135q0 19.29-12.86 32.14Q814.29-120 795-120ZM229-588l81-82-23-110H180q2 42 13.5 88.5T229-588Zm369 363q41 19 89 31t93 14v-107l-103-21-79 83ZM229-588Zm369 363Z"/></svg>',
    save: '<svg class="ic" viewBox="0 -960 960 960"><path d="M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160Zm320-302Zm0 422q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM300-260h360v-304q0-75-52.5-127.5T480-744q-75 0-127.5 52.5T300-564v304Z"/></svg>',
    saved: '<svg class="ic" viewBox="0 -960 960 960"><path d="M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160ZM480-80q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM120-566q0-90 40-165t107-125l36 48q-56 42-89.5 104.5T180-566h-60Zm660 0q0-75-33.5-137.5T657-808l36-48q67 50 107 125t40 165h-60Z"/></svg>',
    back: '<svg class="ic flip" viewBox="0 -960 960 960"><path d="m274-450 248 248-42 42-320-320 320-320 42 42-248 248h526v60H274Z"/></svg>',
    loc: '<svg class="ic" viewBox="0 -960 960 960"><path d="M450-42v-75q-137-14-228-105T117-450H42v-60h75q14-137 105-228t228-105v-75h60v75q137 14 228 105t105 228h75v60h-75q-14 137-105 228T510-117v75h-60Zm244.5-223.5Q784-355 784-480t-89.5-214.5Q605-784 480-784t-214.5 89.5Q176-605 176-480t89.5 214.5Q355-176 480-176t214.5-89.5Zm-321-108Q330-417 330-480t43.5-106.5Q417-630 480-630t106.5 43.5Q630-543 630-480t-43.5 106.5Q543-330 480-330t-106.5-43.5ZM544-416q26-26 26-64t-26-64q-26-26-64-26t-64 26q-26 26-26 64t26 64q26 26 64 26t64-26Zm-64-64Z"/></svg>',
    check: '<svg class="ic" viewBox="0 -960 960 960"><path d="M378-246 154-470l43-43 181 181 384-384 43 43-427 427Z"/></svg>',
    copy: '<svg class="ic" viewBox="0 -960 960 960"><path d="M300-200q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h440q24 0 42 18t18 42v560q0 24-18 42t-42 18H300Zm0-60h440v-560H300v560ZM180-80q-24 0-42-18t-18-42v-620h60v620h500v60H180Zm120-180v-560 560Z"/></svg>',
    more: '<svg class="ic" viewBox="0 -960 960 960"><path d="M207.86-432Q188-432 174-446.14t-14-34Q160-500 174.14-514t34-14Q228-528 242-513.86t14 34Q256-460 241.86-446t-34 14Zm272 0Q460-432 446-446.14t-14-34Q432-500 446.14-514t34-14Q500-528 514-513.86t14 34Q528-460 513.86-446t-34 14Zm272 0Q732-432 718-446.14t-14-34Q704-500 718.14-514t34-14Q772-528 786-513.86t14 34Q800-460 785.86-446t-34 14Z"/></svg>',
    chat: '<svg class="ic" viewBox="0 -960 960 960"><path d="M240-399h313v-60H240v60Zm0-130h480v-60H240v60Zm0-130h480v-60H240v60ZM80-80v-740q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240L80-80Zm134-220h606v-520H140v600l74-80Zm-74 0v-520 520Z"/></svg>',
    map: '<svg class="ic" viewBox="0 -960 960 960"><path d="m612-120-263-93-179 71q-17 9-33.5-1T120-173v-558q0-13 7.5-23t19.5-15l202-71 263 92 178-71q17-8 33.5 1.5T840-788v565q0 11-7.5 19T814-192l-202 72Zm-34-75v-505l-196-66v505l196 66Zm60 0 142-47v-512l-142 54v505Zm-458-12 142-54v-505l-142 47v512Zm458-493v505-505Zm-316-66v505-505Z"/></svg>',
    mega: '<svg class="ic" viewBox="0 -960 960 960"><path d="M730-450v-60h150v60H730Zm50 290-121-90 36-48 121 90-36 48Zm-82-503-36-48 118-89 36 48-118 89ZM210-200v-160h-70q-24.75 0-42.37-17.63Q80-395.25 80-420v-120q0-24.75 17.63-42.38Q115.25-600 140-600h180l200-120v480L320-360h-50v160h-60Zm250-146v-268l-124 74H140v120h196l124 74Zm100 0v-268q27 24 43.5 58.5T620-480q0 41-16.5 75.5T560-346ZM300-480Z"/></svg>',
    clock: '<svg class="ic" viewBox="0 -960 960 960"><path d="m627-287 45-45-159-160v-201h-60v225l174 181ZM480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-82 31.5-155t86-127.5Q252-817 325-848.5T480-880q82 0 155 31.5t127.5 86Q817-708 848.5-635T880-480q0 82-31.5 155t-86 127.5Q708-143 635-111.5T480-80Zm0-400Zm0 340q140 0 240-100t100-240q0-140-100-240T480-820q-140 0-240 100T140-480q0 140 100 240t240 100Z"/></svg>',
    pin: '<svg class="ic" viewBox="0 -960 960 960"><path d="M529.5-510.5Q550-531 550-560t-20.5-49.5Q509-630 480-630t-49.5 20.5Q410-589 410-560t20.5 49.5Q451-490 480-490t49.5-20.5ZM480-159q133-121 196.5-219.5T740-552q0-118-75.5-193T480-820q-109 0-184.5 75T220-552q0 75 65 173.5T480-159Zm0 79Q319-217 239.5-334.5T160-552q0-150 96.5-239T480-880q127 0 223.5 89T800-552q0 100-79.5 217.5T480-80Zm0-480Z"/></svg>',
    mosque: '<svg class="ic" viewBox="0 -960 960 960"><path d="M40-120v-509q-18-11-29-27T0-692.13q0-20.12 20.5-49Q41-770 70-798q29 28 49.5 56.87 20.5 28.88 20.5 49Q140-672 129-656q-11 16-29 27v189h110v-102q0-24 18.5-43t47.5-19q-13-22-19.5-43t-6.5-40.62q0-37.38 17.5-69.88Q285-790 316-810l164-110 164 110q31 20 48.5 52.5t17.5 69.88q0 19.62-6.5 40.62-6.5 21-19.5 43 29 0 47.5 19t18.5 43v102h110v-189q-18-11-29-27t-11-36.13q0-20.12 20.5-49Q861-770 890-798q29 28 49.5 56.87 20.5 28.88 20.5 49Q960-672 949-656q-11 16-29 27.39V-120H530v-160q0-21.25-14.32-35.63Q501.35-330 480.18-330q-21.18 0-35.68 14.37Q430-301.25 430-280v160H40Zm356-482h168q36.21 0 61.11-24.75Q650-651.5 650-687.5q0-22.5-10.5-41.5t-27.29-30.58L480-848l-132.21 88.42Q331-748 320.5-729T310-687.5q0 36 24.89 60.75Q359.79-602 396-602ZM100-180h270v-100q0-45.83 32.12-77.92 32.12-32.08 78-32.08T558-357.92q32 32.09 32 77.92v100h270v-200H690v-162H270v162H100v200Zm380-362Zm0-60Zm0-2Z"/></svg>',
    route: '<svg class="ic" viewBox="0 -960 960 960"><path d="M245-165.53Q200-211.06 200-275v-349q-35-13-57.5-41.26-22.5-28.27-22.5-64.41Q120-776 152.5-808t78-32q45.5 0 77.5 32.14t32 78.05q0 35.81-22.5 64.31T260-624v349q0 39.19 27.5 67.09Q315-180 355.5-180t67.5-27.91q27-27.9 27-67.09v-410q0-65 45-110t110-45q65 0 110 45t45 110v349q35 13 57.5 41.36Q840-266.27 840-230q0 45-32.08 77.5Q775.83-120 730-120q-45 0-77.5-32.5T620-230q0-36.3 22.5-65.15Q665-324 700-336v-349q0-40-27.5-67.5T605-780q-40 0-67.5 27.5T510-685v410q0 63.94-45 109.47T355-120q-65 0-110-45.53ZM230.5-680q20.5 0 35-15t14.5-35.5q0-20.5-14.37-35Q251.25-780 230-780q-20 0-35 14.37-15 14.38-15 35.63 0 20 15 35t35.5 15Zm500 500q20.5 0 35-15t14.5-35.5q0-20.5-14.37-35Q751.25-280 730-280q-20 0-35 14.37-15 14.38-15 35.63 0 20 15 35t35.5 15ZM230-730Zm500 500Z"/></svg>',
    camera: '<svg class="ic" viewBox="0 -960 960 960"><path d="M479.5-267q72.5 0 121.5-49t49-121.5q0-72.5-49-121T479.5-607q-72.5 0-121 48.5t-48.5 121q0 72.5 48.5 121.5t121 49Zm0-60q-47.5 0-78.5-31.5t-31-79q0-47.5 31-78.5t78.5-31q47.5 0 79 31t31.5 78.5q0 47.5-31.5 79t-79 31.5ZM140-120q-24 0-42-18t-18-42v-513q0-23 18-41.5t42-18.5h147l73-87h240l73 87h147q23 0 41.5 18.5T880-693v513q0 24-18.5 42T820-120H140Zm0-60h680v-513H645l-73-87H388l-73 87H140v513Zm340-257Z"/></svg>',
    woman: '<svg class="ic" viewBox="0 -960 960 960"><path d="M420-80v-220H300l102-328q8-25 30-38.5t48-13.5q26 0 48 13.5t30 38.5l102 328H540v220H420Zm8.5-675.42q-21.5-21.42-21.5-51.5t21.42-51.58q21.42-21.5 51.5-21.5t51.58 21.42q21.5 21.42 21.5 51.5t-21.42 51.58q-21.42 21.5-51.5 21.5t-51.58-21.42Z"/></svg>',
    parking: '<svg class="ic" viewBox="0 -960 960 960"><path d="M240-120v-720h288q98 0 165 67t67 165q0 98-67 165t-165 67H360v256H240Zm120-376h168q48 0 80-32t32-80q0-48-32-80t-80-32H360v224Z"/></svg>',
    accessible: '<svg class="ic" viewBox="0 -960 960 960"><path d="M430.5-755.5Q409-777 409-807t21.5-51.5Q452-880 482-880t51.5 21.5Q555-837 555-807t-21.5 51.5Q512-734 482-734t-51.5-21.5ZM696-80v-209H482q-30 0-51-21t-21-51v-247q0-30 21-51t51-21q23 0 39 9t38 35q42 49 92 82t109 35v60q-51 0-105-25t-104-67v183h133q30 0 51 21t21 51v216h-60Zm-300 0q-83 0-139.5-56.5T200-276q0-68 49.5-125.5T380-468v61q-54 5-86.5 44.5T261-276q0 58 38.5 97t96.5 39q47 0 87-32.5t44-86.5h61q-8 80-66 129.5T396-80Z"/></svg>',
    moon: '<svg class="ic" viewBox="0 -960 960 960"><path d="M480-120q-150 0-255-105T120-480q0-150 105-255t255-105q8 0 17 .5t23 1.5q-36 32-56 79t-20 99q0 90 63 153t153 63q52 0 99-18.5t79-51.5q1 12 1.5 19.5t.5 14.5q0 150-105 255T480-120Zm0-60q109 0 190-67.5T771-406q-25 11-53.67 16.5Q688.67-384 660-384q-114.69 0-195.34-80.66Q384-545.31 384-660q0-24 5-51.5t18-62.5q-98 27-162.5 109.5T180-480q0 125 87.5 212.5T480-180Zm-4-297Z"/></svg>',
    person: '<svg class="ic" viewBox="0 -960 960 960"><path d="M372-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42ZM160-160v-94q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v94H160Zm60-60h520v-34q0-16-9.5-30.5T707-306q-64-31-117-42.5T480-360q-57 0-111 11.5T252-306q-14 7-23 21.5t-9 30.5v34Zm324.5-346.5Q570-592 570-631t-25.5-64.5Q519-721 480-721t-64.5 25.5Q390-670 390-631t25.5 64.5Q441-541 480-541t64.5-25.5ZM480-631Zm0 411Z"/></svg>',
    close: '<svg class="ic" viewBox="0 -960 960 960"><path d="m249-207-42-42 231-231-231-231 42-42 231 231 231-231 42 42-231 231 231 231-42 42-231-231-231 231Z"/></svg>'
  };
  var NAV = [ // [route, label, icon, active icon] (Material Symbols)
    ['map', 'nav_map', 'm612-120-263-93-179 71q-17 9-33.5-1T120-173v-558q0-13 7.5-23t19.5-15l202-71 263 92 178-71q17-8 33.5 1.5T840-788v565q0 11-7.5 19T814-192l-202 72Zm-34-75v-505l-196-66v505l196 66Zm60 0 142-47v-512l-142 54v505Zm-458-12 142-54v-505l-142 47v512Zm458-493v505-505Zm-316-66v505-505Z', 'm612-120-263-93-179 71q-17 9-33.5-1T120-173v-558q0-13 7.5-23t19.5-15l202-71 263 92 178-71q17-8 33.5 1.5T840-788v565q0 11-7.5 19T814-192l-202 72Zm-34-75v-505l-196-66v505l196 66Z'],
    ['home', 'nav_list', 'M377-198v-60h463v60H377Zm0-252v-60h463v60H377Zm0-253v-60h463v60H377ZM189-161q-28.05 0-48.02-19Q121-199 121-227.5t19.5-48q19.5-19.5 48-19.5t47.5 19.98q19 19.97 19 48.02 0 27.23-19.39 46.61Q216.23-161 189-161Zm0-252q-28.05 0-48.02-19.5Q121-452 121-480t19.98-47.5Q160.95-547 189-547q27.23 0 46.61 19.5Q255-508 255-480t-19.39 47.5Q216.23-413 189-413Zm-48.5-272.5Q121-705 121-733t19.5-47.5Q160-800 188-800t47.5 19.5Q255-761 255-733t-19.5 47.5Q216-666 188-666t-47.5-19.5Z', 'M377-198v-60h463v60H377Zm0-252v-60h463v60H377Zm0-253v-60h463v60H377ZM189-161q-28.05 0-48.02-19Q121-199 121-227.5t19.5-48q19.5-19.5 48-19.5t47.5 19.98q19 19.97 19 48.02 0 27.23-19.39 46.61Q216.23-161 189-161Zm0-252q-28.05 0-48.02-19.5Q121-452 121-480t19.98-47.5Q160.95-547 189-547q27.23 0 46.61 19.5Q255-508 255-480t-19.39 47.5Q216.23-413 189-413Zm-48.5-272.5Q121-705 121-733t19.5-47.5Q160-800 188-800t47.5 19.5Q255-761 255-733t-19.5 47.5Q216-666 188-666t-47.5-19.5Z'],
    ['saved', 'nav_following', 'M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160Zm320-302Zm0 422q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM300-260h360v-304q0-75-52.5-127.5T480-744q-75 0-127.5 52.5T300-564v304Z', 'M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160ZM480-80q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80Z'],
    ['console', 'nav_admin', 'M480-80q-139-35-229.5-159.5T160-516v-244l320-120 320 120v244q0 152-90.5 276.5T480-80Zm0-84q104-33 172-132t68-220v-189l-240-90-240 90v189q0 121 68 220t172 132Zm0-316Z', 'M480-80q-139-35-229.5-159.5T160-516v-244l320-120 320 120v244q0 152-90.5 276.5T480-80Z'],
    ['account', 'nav_account', 'M222-255q63-44 125-67.5T480-346q71 0 133.5 23.5T739-255q44-54 62.5-109T820-480q0-145-97.5-242.5T480-820q-145 0-242.5 97.5T140-480q0 61 19 116t63 109Zm160.5-234.5Q343-529 343-587t39.5-97.5Q422-724 480-724t97.5 39.5Q617-645 617-587t-39.5 97.5Q538-450 480-450t-97.5-39.5ZM480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-155.5t86-127Q252-817 325-848.5T480-880q83 0 155.5 31.5t127 86q54.5 54.5 86 127T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480-80Zm107.5-76Q640-172 691-212q-51-36-104-55t-107-19q-54 0-107 19t-104 55q51 40 103.5 56T480-140q55 0 107.5-16Zm-52-375.5Q557-553 557-587t-21.5-55.5Q514-664 480-664t-55.5 21.5Q403-621 403-587t21.5 55.5Q446-510 480-510t55.5-21.5ZM480-587Zm0 374Z', 'M222-255q63-40 124.5-60.5T480-336q72 0 134 20.5T739-255q44-54 62.5-109T820-480q0-145-97.5-242.5T480-820q-145 0-242.5 97.5T140-480q0 61 19 116t63 109Zm160.5-234.5Q343-529 343-587t39.5-97.5Q422-724 480-724t97.5 39.5Q617-645 617-587t-39.5 97.5Q538-450 480-450t-97.5-39.5ZM480-80q-84 0-157-31.5t-127-86Q142-252 111-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Z']
  ];
  var TVI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>';
  function byCode(c) { c = String(c || '').toUpperCase(); return c.length === 6 ? S.list.filter(function (m) { return m.code === c; })[0] : null; }
  // TV pairing: open mosqueinfo.zeoez.io/tv on the TV and type the masjid's 6-character code
  function viewTvPair() {
    var last = byCode(ls('mf_tv_code')), host = String(C.SITE_URL || location.origin).replace(/^https?:\/\//, '');
    return '<div class="tvp"><div class="tvp-in"><img src="icons/icon-192.png" alt="" class="tvp-logo"><h1>' + t('tvp_t') + '</h1><p>' + t('tvp_b') + '</p>' +
      (S.tvBad ? '<p class="tvp-err">' + t('tvp_bad', { c: esc(S.tvBad) }) + '</p>' : '') +
      '<form data-tvpair autocomplete="off"><label class="vh" for="tvcode">' + t('tvp_label') + '</label><input id="tvcode" name="code" maxlength="6" autocapitalize="characters" spellcheck="false" inputmode="text" placeholder="ABC123" aria-describedby="tvp-h"><button class="btn">' + t('tvp_go') + '</button></form>' +
      '<p class="tvp-h" id="tvp-h">' + t('tvp_where', { h: esc(host) }) + '</p>' +
      (last ? '<button type="button" class="tvp-last" data-act="tvlast">' + t('tvp_last', { n: esc(L(last.name)) }) + '</button>' : '') + '</div></div>';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f.hasAttribute || !f.hasAttribute('data-tvpair')) return; e.preventDefault();
    var c = String(f.code.value || '').replace(/\s/g, '').toUpperCase(), m = byCode(c);
    if (!m) { S.tvBad = c || '?'; render(); var i = $('tvcode'); if (i) { i.value = ''; i.focus(); } return; }
    S.tvBad = null; ls('mf_tv_code', c); history.replaceState(null, '', '/#tv-' + m.slug); applyRoute();
  });
  function langBtn() { return '<button class="lang" data-act="lang" aria-label="Language">' + (S.lang === 'ur' ? 'EN | <b class="u">اردو</b>' : '<b>EN</b> | <span class="u">اردو</span>') + '</button>'; }

  /* ---------- routing ---------- */
  function readRoute() {
    var h = (function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } })(location.hash.replace(/^#/, '')), pm = location.pathname.match(/\/m\/([a-z0-9-]+)/), tvp = location.pathname.match(/\/tv\/([a-z0-9-]+)/);
    if (h === 'mytv') { // home-screen shortcut: My masjid on the TV screen
      var hm = byId(ls('mf_home')) || S.list.filter(function (x) { return isSaved(x.id); })[0];
      if (hm) { history.replaceState(null, '', '#tv-' + hm.slug + '?home=1'); return { view: 'tv', slug: hm.slug }; }
      return { view: 'home', filter: 'saved' };
    }
    // the website and the installed app both open on the map
    var pth = location.pathname.replace(/\/+$/, '');
    if (!h && /^\/tv$/i.test(pth)) return { view: 'tvpair' };
    var tcode = !h && pth.match(/^\/tv\/([A-Za-z0-9]{6})$/), mcode = !h && pth.match(/^\/([A-Za-z0-9]{6})$/);
    if (tcode || mcode) { var cm = byCode((tcode || mcode)[1]); if (cm) { history.replaceState(null, '', '/#' + (tcode ? 'tv-' : 'm-') + cm.slug + (tcode && location.search.length > 1 ? location.search : '')); return tcode ? { view: 'tv', slug: cm.slug } : { view: 'mosque', slug: cm.slug }; } if (!S.loading) return { view: 'tvpair', bad: (tcode || mcode)[1] }; }
    if (h.indexOf('tv-') === 0) return { view: 'tv', slug: h.slice(3).split('?')[0] };
    if (!h && tvp) return { view: 'tv', slug: tvp[1] };
    if (h.indexOf('m-') === 0) return { view: 'mosque', slug: h.slice(2) };
    if (h.indexOf('give-') === 0 || h.indexOf('receipt-') === 0) return { view: 'give' }; // donations (donate.js)
    if (h.indexOf('manage-') === 0) { var mg = h.slice(7).match(/^([0-9a-z-]{36}|m\d+)(?:-(\w+))?$/i); if (mg) return { view: 'manage', id: mg[1], tab: mg[2] }; } // from the standalone admin console
    if (h.indexOf('poster-') === 0) return { view: 'poster', slug: h.slice(7) };
    if (h === 'admin') return { view: 'admin' };
    if (h === 'account') { S.apage = ''; return { view: 'account' }; }
    if (h.indexOf('account-') === 0) { S.apage = h.slice(8); return { view: 'account' }; }
    if (h === 'super') return { view: 'super' };
    if (h === 'console' || h.indexOf('console-') === 0) { // #console-approvals opens the admin console on that tab (used by notifications)
      if (h !== 'console') { S.ctab = h.slice(8); history.replaceState(null, '', '#console'); }
      return { view: window.MF_API && window.MF_API.mode === 'demo' ? 'super' : 'console' }; // demo: the built-in panel
    }
    if (h === 'eid' || h === 'privacy' || h === 'terms' || h === 'ramadan' || h === 'janazah' || h === 'survey') return { view: h };
    if (h.indexOf('checkup-') === 0) { S.amid = h.slice(8); S.atab = 'times'; S.adata = null; history.replaceState(null, '', '#admin'); return { view: 'admin' }; }
    if (h === 'trip') return { view: 'home', map: true, trip: true };
    if (h === 'map') return { view: 'home', map: true };
    if (h === 'list') return { view: 'home' };
    if (h === 'saved') return { view: 'home', filter: 'saved' };
    if (!h && pm) return { view: 'mosque', slug: pm[1] };
    return { view: 'home', map: true, dflt: true }; // the map is the opening screen (on desktop: list beside the map)
  }
  function applyRoute() {
    var r = readRoute();
    S.view = r.view;
    if (r.filter) S.filter = r.filter;
    if (r.view === 'home') S.lastBase = r.map ? 'map' : (r.filter === 'saved' ? 'saved' : 'list');
    if (r.view === 'mosque' || r.view === 'poster') {
      var m = bySlug(r.slug);
      if (!m) { S.view = 'home'; if (!S.loading) toast(t('not_found')); }
      else {
        if (S.sel !== m.id || r.view === 'mosque') { S.sel = m.id; S.tab = S.tab && S.detail && S.detail.id === m.id ? S.tab : 'times'; }
        if (r.view === 'mosque') loadDetail(m);
        MAP.select(m.id, true);
      }
    }
    if (r.view === 'give') { if (window.MF_DON) window.MF_DON.open(); else S.view = 'home'; }
    if (r.view === 'manage') { // the #manage-… entry is replaced (not stacked), so Back leaves instead of reopening it
      S.view = 'home';
      if (S.user) openAdmin(r.id, r.tab, true);
      else { S.afterLogin = r; history.replaceState(null, '', '#account'); applyRoute(); } // reopened after sign-in (MF_APP.afterLogin)
    }
    if (r.view === 'tv') { var tm = bySlug(r.slug); if (!tm) { S.view = 'home'; if (!S.loading) toast(t('not_found')); } else { S.sel = tm.id; if (window.MF_TV) window.MF_TV.start(tm); } }
    if (r.view !== 'tv' && window.MF_TV) window.MF_TV.stop();
    document.body.classList.toggle('tvmode', S.view === 'tv');
    document.body.classList.toggle('tvpairing', S.view === 'tvpair'); if (r.view === 'tvpair') { S.tvBad = r.bad || null; setTimeout(function () { var i = $('tvcode'); if (i) i.focus(); }, 300); }
    if (r.view === 'admin' && S.user && S.amid && !S.adata) loadAdmin();
    if (r.view === 'super' && window.MF_ACC && S.user) window.MF_ACC.loadSuper();
    if (r.view === 'account' && window.MF_ACC && S.user) { API.notifications().then(function (n) { S.notifs = n; if (S.view === 'account') render(); }, function () {}); }
    setMap(!!r.map);
    if (r.trip && window.MF_JOURNEY && window.MF_JOURNEY.hasTrip()) setTimeout(function () { window.MF_JOURNEY.openTrip(); }, 0);
    render();
    var v = wide.matches && S.view === 'mosque' ? document.querySelector('#dpane .dpi') : $('view'); if (v) v.scrollTop = 0;
  }
  function go(h) { if ((location.hash || '#') === '#' + h) applyRoute(); else location.hash = h; }

  /* ---------- map (Google Maps style) ---------- */
  var MCHIPS = [['journey', 'j_plan'], ['soon', 'chip_soon'], ['women_section', 'f_women_section'], ['parking', 'f_parking'], ['wheelchair_access', 'f_wheelchair_access'], ['saved', 'chip_saved']];
  function chipOk(m, c) { if (!c) return true; if (c === 'soon') { var n = nextJ(m); return n.mins != null && n.mins <= 60; } if (c === 'saved') return isSaved(m.id); if (c === 'eid') return !!(window.MF_EXTRA && window.MF_EXTRA.hasSoonEid(m)); return !!(m.facilities && m.facilities[c]); }
  function qOk(m, q) { q = (q || '').trim().toLowerCase(); return !q || [m.name.en, m.name.ur, m.area.en, m.area.ur, m.address.en].join(' ').toLowerCase().indexOf(q) >= 0; }
  function sortD(l) { return l.slice().sort(function (a, b) { return S.loc ? dist(a) - dist(b) : a.name.en.localeCompare(b.name.en); }); }
  function mapPins() {
    var l = S.list.filter(function (m) { return chipOk(m, S.mchip); });
    if (S.results && (S.mode === 'results' || S.prevMode === 'results')) { var ids = S.results.map(function (m) { return m.id; }); l = l.filter(function (m) { return ids.indexOf(m.id) >= 0; }); }
    return l;
  }
  function ensureMap() {
    return MAP.ensure($('map'), {
      onJRoute: function (i) { if (window.MF_JOURNEY) window.MF_JOURNEY.onRoute(i); },
      onJMark: function (id) { if (window.MF_JOURNEY) window.MF_JOURNEY.onMark(id); },
      onSelect: function (id) { if (S.mode === 'journey') return; var m = byId(id); if (m) go('m-' + m.slug); }, // one masjid page everywhere
      onPlace: function (p) {
        if (S.mode === 'journey') return;
        S.place = p;
        if (window.MF_VOL) window.MF_VOL.fetchPlace(p, function () { if (S.place === p) renderMapUI(); }); // fills in the name and address from Google
        if (split()) { if (window.MF_VOL) window.MF_VOL.addPlace(p); else claimForm(); return; }
        if (S.mode === 'results') S.prevMode = 'results';
        S.mode = 'place'; S.sheet = 'peek'; S.sel = null; MAP.select(null); hideSug(); renderMapUI();
      },
      onBlank: function () { if (split()) return; hideSug(); if (S.sheet === 'full') { S.sheet = 'peek'; renderMapUI(); } },
      onMove: function () { if (!S.mapOn) return; S.showArea = true; renderArea(); }
    });
  }
  function openSheet(id, fromMap) {
    var m = byId(id); if (!m) return;
    if (S.mode === 'results') S.prevMode = 'results'; else if (!fromMap) S.prevMode = null;
    S.mode = 'mosque'; S.sel = id; S.place = null; S.sheet = 'peek'; S.showArea = false; hideSug();
    renderMapUI();
    (ensureMap() || Promise.resolve()).then(function () { MAP.select(id, true); });
  }
  function closeSheet(animated) {
    var sh = $('sheet');
    if (animated !== false && sh.classList.contains('on') && !(S.prevMode === 'results' && (S.mode === 'mosque' || S.mode === 'place'))) {
      sh.style.transform = 'translateY(' + sh.clientHeight + 'px)'; S.lastOff = null;
      setTimeout(function () { closeSheet(false); }, 230); return;
    }
    if ((S.mode === 'mosque' || S.mode === 'place') && S.prevMode === 'results') { S.mode = 'results'; S.prevMode = null; S.sheet = 'peek'; }
    else { S.mode = null; S.sheet = null; S.prevMode = null; }
    S.sel = null; S.place = null; MAP.select(null); renderMapUI();
  }
  function showResults(l) {
    S.results = l; S.mode = 'results'; S.prevMode = null; S.sel = null; S.place = null; S.sheet = 'peek'; S.showArea = false;
    MAP.select(null); MAP.setMosques(mapPins()); hideSug(); renderMapUI(); MAP.fit(l);
  }
  // Search our mosques and Google's at the same time: ours show green with their jamat, Google's red with "tap to add"
  async function runSearch(q) {
    S.mq = q; S.gres = []; S.gload = !S.mchip;
    var l = sortD(S.list.filter(function (m) { return qOk(m, q) && chipOk(m, S.mchip); }));
    showResults(l);
    if (S.mchip) return; // filters like "women's section" only apply to mosques on Mosque Info
    var g = [];
    try { g = await MAP.searchPlaces(q); } catch (e) { console.warn('google search', e); }
    if (S.mq !== q || S.mode !== 'results') return; // a newer search or another screen took over
    g.forEach(function (p) { // a Google result that is already on Mosque Info shows as ours
      var m = S.list.filter(function (x) { return x.place_id === p.place_id || (Math.abs(x.lat - p.lat) < 0.0005 && Math.abs(x.lng - p.lng) < 0.0005); })[0];
      if (m && l.indexOf(m) < 0) l.push(m);
    });
    S.results = sortD(l); S.gres = g.filter(function (p) { return !MAP.isOurs(p); }); S.gload = false;
    MAP.setMosques(mapPins()); renderMapUI();
    var pts = S.results.concat(S.gres); if (pts.length) MAP.fit(pts);
  }
  function resetSearch() {
    S.mq = ''; S.mode = null; S.results = null; S.sheet = null; S.sel = null; S.place = null; S.prevMode = null; S.mchip = null; S.showArea = false;
    $('mq').value = ''; MAP.select(null); MAP.setMosques(mapPins()); hideSug(); renderMapUI();
  }
  /* ---------- a masjid shared or pasted from Google Maps ----------
     Android (installed app): Google Maps > Share > Mosque Info opens /?url=..&text=..
     Any phone: paste the link in the search box, or open /?maps=<link>.
     Already on Mosque Info: its page opens (Follow saves it). Not yet: the "Add this mosque" sheet, filled in. */
  var MAPS_RE = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|(?:www\.|maps\.)?google\.[a-z.]{2,8}\/maps|maps\.google\.[a-z.]{2,8})[^\s<>"']*/i;
  function mapsUrlIn(s) { var m = String(s || '').match(MAPS_RE); return m ? m[0].replace(/[).,;]+$/, '') : null; }
  function parseMaps(u) {
    var o = {}, s = String(u); try { s = decodeURIComponent(s); } catch (e) {}
    var c = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|ll|destination|daddr|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (c) { o.lat = +c[1]; o.lng = +c[2]; }
    var n = s.match(/\/maps\/place\/([^\/@?]+)/), q = s.match(/[?&](?:q|query)=([^&]+)/);
    n = n ? n[1] : (q ? q[1] : '');
    n = n.replace(/\+/g, ' ').trim();
    if (n && !/^-?\d+(\.\d+)?,/.test(n)) o.name = n.split(',')[0].trim();
    return o;
  }
  function metres(a, b) { var k = Math.PI / 180, x = (b.lng - a.lng) * k * Math.cos(a.lat * k), y = (b.lat - a.lat) * k; return Math.sqrt(x * x + y * y) * 6371000; }
  function nameKey(s) { return String(s || '').toLowerCase().replace(/\b(masjid|masjide|masjid-e|mosque|musjid|jama|jamia|juma|e)\b|[^a-z0-9]/g, ''); }
  function sameName(a, b) { a = nameKey(a); b = nameKey(b); return !!a && !!b && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0); }
  async function openMapsLink(raw, hint) {
    var u = mapsUrlIn(raw); if (!u) { toast(t('gm_bad')); return; }
    toast(t('gm_finding'));
    var p = parseMaps(u);
    if (p.lat == null || !p.name) { // short links (maps.app.goo.gl) are opened on our server to see where they lead
      try { var r = await fetch('/api/gmaps?u=' + encodeURIComponent(u)); if (r.ok) { var j = await r.json(); if (p.lat == null && j.lat != null) { p.lat = +j.lat; p.lng = +j.lng; } if (!p.name && j.name) p.name = j.name; if (j.address) p.address = j.address; } } catch (e) {}
    }
    if (!p.name && hint) p.name = hint;
    if (p.lat == null && p.name) { try { var sr = (await MAP.searchPlaces(p.name + (p.address ? ', ' + p.address : '')))[0]; if (sr) { p.lat = sr.lat; p.lng = sr.lng; } } catch (e) {} } // a link with only a name: ask Google where it is
    if (p.lat == null) { toast(t('gm_fail')); return; }
    var g = null; try { g = await MAP.findPlace(p.name, p.lat, p.lng); } catch (e) {}
    if (g) { p.place_id = g.place_id; if (!p.address) p.address = g.address; if (!p.name) p.name = g.name; }
    var m = S.list.filter(function (x) { return x.lat != null && ((p.place_id && x.place_id === p.place_id) || metres(p, x) < 60 || (metres(p, x) < 300 && (sameName(x.name.en, p.name) || (g && sameName(x.name.en, g.name))))); })
      .sort(function (a, b) { return metres(p, a) - metres(p, b); })[0];
    if (m) { go('m-' + m.slug); toast(t('gm_found')); return; }
    var gp = g ? Object.assign({}, g, { name: g.name || p.name }) : { place_id: '', name: p.name || '', address: p.address || '', lat: p.lat, lng: p.lng };
    go('map');
    setTimeout(function () {
      S.results = null; S.gres = [gp]; S.mq = ''; S.prevMode = null; S.place = gp; S.mode = 'place'; S.sheet = 'peek'; S.sel = null;
      (ensureMap() || Promise.resolve()).then(function () { MAP.select(null); MAP.fit([gp]); renderMapUI(); });
    }, 350);
  }
  function linkFrom(sp) { // /?maps=<link> or the Android share sheet (/?title=..&text=..&url=..)
    var raw = sp.get('maps') || [sp.get('url'), sp.get('text')].filter(Boolean).join(' ');
    var u = mapsUrlIn(raw); if (!u && !sp.get('maps')) return null;
    var hint = (sp.get('title') || String(sp.get('text') || '').replace(u || '', '')).split('\n')[0].trim();
    return { raw: raw, hint: hint };
  }
  function sharedLink() {
    var sh = linkFrom(new URLSearchParams(location.search));
    if (sh) { history.replaceState(null, '', location.pathname + location.hash); S.gmDone = sh.raw; }
    return sh || S.gmPending || null;
  }
  // the installed app is already open: Android hands it the shared place here instead of reloading it
  if ('launchQueue' in window) try {
    window.launchQueue.setConsumer(function (lp) {
      try { var sh = lp && lp.targetURL && linkFrom(new URL(lp.targetURL).searchParams); if (!sh || sh.raw === S.gmDone) return; if (S.booting !== false) { S.gmPending = sh; return; } S.gmDone = sh.raw; openMapsLink(sh.raw, sh.hint); } catch (e) {}
    });
  } catch (e) {}
  async function pasteMaps() {
    var txt = '';
    try { txt = await navigator.clipboard.readText(); } catch (e) {}
    if (mapsUrlIn(txt)) { $('mq').value = ''; $('mq').blur(); hideSug(); openMapsLink(txt); return; }
    $('mq').focus(); toast(t('gm_paste_here'));
  }
  function searchArea() {
    var vis = MAP.visible(S.list.filter(function (m) { return chipOk(m, S.mchip); }));
    S.mq = ''; $('mq').value = ''; S.results = null; MAP.setMosques(mapPins());
    showResults(sortD(vis));
  }
  function split() { return wide.matches && !S.mapOn; } // desktop list + map side by side
  function setMap(on) {
    S.mapOn = !!on;
    document.body.classList.toggle('m-map', S.mapOn);
    if (S.mapOn || wide.matches) { ensureMap(); if (S.mode !== 'journey') MAP.setMosques(S.mapOn ? mapPins() : S.list); }
    renderNav(); renderMapUI();
  }
  function renderMapUI() {
    if (!$('mq')) return;
    $('mq').placeholder = t('search_ph');
    if (document.activeElement !== $('mq')) $('mq').value = S.mq;
    $('mlang').innerHTML = S.lang === 'ur' ? 'EN' : '<span class="u">اردو</span>';
    var av = $('mavatar'); if (av) av.innerHTML = S.user ? esc((S.user.name || S.user.email || '?')[0].toUpperCase()) : ICON.person;
    var active = !!(S.mode || S.mq);
    $('mback').hidden = !active; $('msic').hidden = active; $('mclear').hidden = !$('mq').value;
    $('mchips').innerHTML = (window.MF_EXTRA && window.MF_EXTRA.eidSoon() ? [['eid', 'eid_chip']] : []).concat(MCHIPS).map(function (c) { return '<button type="button" class="mchip' + (S.mchip === c[0] ? ' on' : '') + (c[0] === 'journey' ? ' jchip' : '') + '" data-act="mchip" data-v="' + c[0] + '">' + (S.mchip === c[0] ? ICON.check : ({ journey: ICON.route, eid: ICON.moon, soon: ICON.clock, women_section: ICON.woman, parking: ICON.parking, wheelchair_access: ICON.accessible, saved: ICON.save })[c[0]] || '') + t(c[1]) + '</button>'; }).join('');
    $('jbtnl').textContent = t('j_journey');
    renderTip();
    renderArea(); renderSheet(); renderLayers(); renderSug();
    if (window.MF_JOURNEY) window.MF_JOURNEY.renderTop();
  }
  function renderTip() { // one-time introduction to the journey planner
    var tip = $('jtip'), show = (S.mapOn || wide.matches) && !S.mode && !ls('mf_jtip') && !S.loading;
    if (!show) { tip.className = ''; tip.innerHTML = ''; return; }
    tip.className = 'on';
    tip.innerHTML = '<div class="tip-new">' + t('j_new') + '</div><b>' + t('j_tip_t') + '</b><p>' + t('j_tip_b') + '</p><div class="row"><button type="button" class="btn" data-act="jtiptry">' + t('j_try') + '</button><button type="button" class="btn o" data-act="jtipclose">' + t('j_gotit') + '</button></div>';
  }
  function renderArea() { var b = $('marea'); b.innerHTML = ICON.search + t('search_area'); b.hidden = !(S.showArea && S.mapOn && S.sheet !== 'full'); }
  function renderSug() {
    var box = $('msug'), q = ($('mq').value || '').trim();
    if (!S.sugOpen || !S.mapOn) { box.className = ''; box.innerHTML = ''; return; }
    var l = q ? sortD(S.list.filter(function (m) { return qOk(m, q); })).slice(0, 6) : S.list.filter(function (m) { return isSaved(m.id); }).slice(0, 5);
    var h = '';
    if (q && mapsUrlIn(q)) { box.className = 'on'; box.innerHTML = '<button type="button" class="sg" data-act="gmopen"><span class="sg-i pin">' + ICON.pin + '</span><span class="sg-b"><span class="sg-n">' + t('gm_open') + '</span><span class="sub">' + t('gm_open_sub') + '</span></span></button>'; return; }
    if (!q) h += '<button type="button" class="sg" data-act="gmpaste"><span class="sg-i gml">' + ICON.pin + '</span><span class="sg-b"><span class="sg-n">' + t('gm_paste') + '</span><span class="sub">' + t('gm_paste_sub') + '</span></span></button>';
    if (q) h += '<button type="button" class="sg" data-act="msearch"><span class="sg-i">' + ICON.search + '</span><span class="sg-b"><span class="sg-n">' + t('search_for', { q: esc(q) }) + '</span></span></button>';
    else if (l.length) h += '<div class="sg-h">' + t('chip_saved') + '</div>';
    h += l.map(function (m) { return '<button type="button" class="sg" data-act="mpick" data-id="' + m.id + '"><span class="sg-i pin">' + ICON.pin + '</span><span class="sg-b"><span class="sg-n">' + esc(L(m.name)) + '</span><span class="sub">' + esc(L(m.area)) + (S.loc ? ' · ' + kmTxt(m) : '') + '</span></span></button>'; }).join('');
    if (!h) { box.className = ''; box.innerHTML = ''; return; }
    box.className = 'on'; box.innerHTML = h;
  }
  function hideSug() { S.sugOpen = false; renderSug(); }
  function renderSheet() {
    var sh = $('sheet');
    if (!S.mode || (!S.mapOn && !(wide.matches && S.mode === 'journey'))) { sh.className = ''; sh.innerHTML = ''; sh.style.transform = ''; MAP.setBottomPad(0); document.documentElement.style.setProperty('--sheet-h', '0px'); document.body.classList.remove('sheet-on', 'sheet-full'); return; }
    var h = '<div class="grab" data-drag data-act="sheettoggle" role="button" aria-label="Expand"><span></span></div>';
    if (S.mode === 'journey') h += window.MF_JOURNEY ? window.MF_JOURNEY.sheetHtml() : '';
    else if (S.mode === 'mosque' && byId(S.sel)) h += sheetMosque(byId(S.sel));
    else if (S.mode === 'place' && S.place) {
      h += '<div class="sh-head" data-drag><div class="sh-t" data-act="sheettoggle"><h2>' + (S.place.name ? esc(S.place.name) : t('not_listed_t')) + '</h2><div class="sub">' + (S.place.name ? esc(S.place.address || '') : '') + '</div></div><button type="button" class="sh-x" data-act="closesheet" aria-label="Close">' + ICON.close + '</button></div>' +
        '<p class="sh-note">' + t('ap_hint') + '</p>' +
        '<div class="sh-acts"><button type="button" class="pill pri g" data-act="addplace">' + ICON.mosque + t('ap_add') + '</button><button type="button" class="pill" data-act="claim">' + t('ap_committee') + '</button><a class="pill" href="' + dirUrl(S.place.lat, S.place.lng, S.place.place_id && S.place.place_id.indexOf('demo') !== 0 ? S.place.place_id : null) + '" target="_blank" rel="noopener">' + ICON.dir + t('directions') + '</a></div>';
    } else {
      var l = (S.results || []).filter(function (m) { return chipOk(m, S.mchip); }), gl = S.mq && !S.mchip ? (S.gres || []) : [];
      h += '<div class="sh-head" data-drag><div class="sh-t" data-act="sheettoggle"><h2>' + ((l.length + gl.length) === 1 ? t('results_1') : t('results_n', { n: '<bdi>' + (l.length + gl.length) + '</bdi>' })) + '</h2>' + (S.mq ? '<div class="sub">“' + esc(S.mq) + '”</div>' : (S.mchip ? '<div class="sub">' + t(S.mchip === 'eid' ? 'eid_chip' : (MCHIPS.filter(function (c) { return c[0] === S.mchip; })[0] || [0, ''])[1]) + '</div>' : '')) + '</div><button type="button" class="sh-x" data-act="mback" aria-label="Close">' + ICON.close + '</button></div>';
      h += l.length ? '<div class="res-list">' + l.map(function (m) {
        var n = nextJ(m);
        return '<div class="res" data-act="mpick" data-id="' + m.id + '"><div class="res-b"><div class="res-n">' + esc(L(m.name)) + '</div><div class="sub">' + esc(L(m.area)) + (S.loc ? ' · ' + kmTxt(m) : '') + '</div>' +
          (S.mchip === 'eid' && window.MF_EXTRA ? window.MF_EXTRA.sheetLine(m) : n.mins != null ? '<div class="sh-open"><span class="g">' + t('x_jamat', { p: pn(n.it.k) }) + ' ' + T12(n.it.jamat) + '</span> · ' + (n.tom ? t('tomorrow') + ' · ' : '') + inTxt(n.mins) + '</div>' : '') +
          '</div><a class="rdir" href="' + dirUrl(m.lat, m.lng, m.place_id) + '" target="_blank" rel="noopener" aria-label="' + esc(t('directions')) + '">' + ICON.dir + '</a></div>';
      }).join('') + '</div>' : '';
      if (gl.length) h += '<div class="res-list g">' + gl.map(function (p) {
        return '<div class="res" data-act="gpick" data-v="' + esc(p.place_id) + '"><span class="gdrop"></span><div class="res-b"><div class="res-n">' + esc(p.name) + '</div><div class="sub">' + esc(p.address) + '</div><div class="sh-open"><span class="r">' + t('g_not_added') + '</span></div></div>' +
          '<a class="rdir" href="' + dirUrl(p.lat, p.lng, p.place_id) + '" target="_blank" rel="noopener" aria-label="' + esc(t('directions')) + '">' + ICON.dir + '</a></div>';
      }).join('') + '</div>';
      if (S.gload) h += '<div class="empty sm">' + t('g_searching') + '</div>';
      else if (!l.length && !gl.length) h += '<div class="empty">' + t('no_results') + '</div>';
    }
    if (S.mode === 'mosque') h += '<button type="button" class="peekmore" data-act="sheetfull"><svg class="ic" viewBox="0 -960 960 960"><path d="M480-554 283-357l-43-43 240-240 240 240-43 43-197-197Z"/></svg>' + t('more_details') + '</button>';
    var wasOn = sh.classList.contains('on'), st = sh.scrollTop;
    if (wide.matches) S.sheet = 'full'; // desktop: the card opens fully beside the map, never as a small peek
    sh.className = 'on ' + (S.sheet || 'peek'); sh.innerHTML = h;
    layoutSheet(!wasOn);
    if (S.sheet === 'full') sh.scrollTop = st;
  }
  // Bottom sheet geometry: the sheet is as tall as the map and slides with translateY,
  // so it can follow the finger smoothly. "peek" shows the header, buttons and the top of today's times.
  function peekHeight() {
    var sh = $('sheet'), top = sh.getBoundingClientRect().top - sh.scrollTop, a = sh.querySelector('.sh-acts'), r = sh.querySelectorAll('.res');
    var jp = sh.querySelector('.jpeek'); if (jp) return Math.round(jp.getBoundingClientRect().bottom - top + 6);
    if (a && S.mode === 'mosque') return Math.round(a.getBoundingClientRect().bottom - top + 92);
    if (a) return Math.round(a.getBoundingClientRect().bottom - top + 8);
    if (r.length) return Math.round(r[Math.min(1, r.length - 1)].getBoundingClientRect().bottom - top + 28);
    return Math.min(sh.scrollHeight, 220);
  }
  function layoutSheet(fromHidden) {
    var sh = $('sheet'), H = sh.clientHeight;
    sh.style.transition = 'none'; sh.style.transform = 'translateY(0px)';
    S.peekH = Math.min(peekHeight(), Math.round(H * 0.62));
    var off = S.sheet === 'full' ? 0 : H - S.peekH;
    sh.style.transform = 'translateY(' + (fromHidden ? H : (S.lastOff != null ? S.lastOff : off)) + 'px)';
    void sh.offsetHeight; sh.style.transition = '';
    sh.style.transform = 'translateY(' + off + 'px)'; S.lastOff = off;
    sh.style.setProperty('--peek', S.peekH + 'px');
    var vis = S.sheet === 'full' || wide.matches ? 0 : S.peekH;
    MAP.setBottomPad(vis); document.documentElement.style.setProperty('--sheet-h', vis + 'px');
    document.body.classList.add('sheet-on'); document.body.classList.toggle('sheet-full', S.sheet === 'full' && !wide.matches);
    if (fromHidden && S.mode === 'mosque' && !ls('mf_sheet_hint')) { ls('mf_sheet_hint', '1'); setTimeout(nudgeSheet, 650); }
  }
  function nudgeSheet() { // one-time hint that the card can be pulled up
    var sh = $('sheet'); if (!sh.classList.contains('peek')) return;
    var off = sh.clientHeight - S.peekH;
    sh.style.transform = 'translateY(' + (off - 80) + 'px)';
    setTimeout(function () { sh.style.transform = 'translateY(' + off + 'px)'; }, 480);
    toast(t('swipe_hint'));
  }
  function sheetMosque(m) {
    var n = nextJ(m), l = day(m), fri = new Date().getDay() === 5, fac = Object.keys(m.facilities || {}).filter(function (k) { return m.facilities[k]; });
    var h = '<div class="sh-head" data-drag><div class="sh-t" data-act="sheettoggle"><h2>' + esc(L(m.name)) + '</h2>' + (window.MF_COMM && m.rating && m.rating.count ? '<div class="sh-rt"><span>' + m.rating.avg.toFixed(1) + '</span> ' + window.MF_COMM.stars(m.rating.avg) + ' <span class="sub">(<bdi>' + m.rating.count + '</bdi>)</span></div>' : '') + '<div class="sh-cat">' + t('mosque') + ' · ' + esc(L(m.area)) + (S.loc ? ' · ' + kmTxt(m) : '') + '</div></div><button type="button" class="sh-x" data-act="closesheet" aria-label="Close">' + ICON.close + '</button></div>';
    if (n.mins != null) h += '<div class="sh-open"><span class="g">' + t('x_jamat', { p: pn(n.it.k) }) + ' ' + T12(n.it.jamat) + '</span> · ' + (n.tom ? t('tomorrow') + ' · ' : '') + inTxt(n.mins) + '</div>';
    if (window.MF_EXTRA) h += window.MF_EXTRA.sheetLine(m);
    if (window.MF_TV) h += window.MF_TV.fastLine(m);
    h += '<div class="sh-ver">' + (window.MF_COMM ? window.MF_COMM.freshLine(m) : ICON.check + t('verified')) + '</div>';
    h += '<div class="sh-acts"><a class="pill pri" href="' + dirUrl(m.lat, m.lng, m.place_id) + '" target="_blank" rel="noopener">' + ICON.dir + t('directions') + '</a>' +
      '<button type="button" class="pill tvp-pill" data-act="hctv" data-id="' + m.id + '">' + TVI + t('act_tv') + '</button>' +
      (m.phone ? '<a class="pill" href="tel:' + esc(m.phone.replace(/\s/g, '')) + '">' + ICON.call + t('call') + '</a>' : '') +
      '<button type="button" class="pill" data-act="save" data-id="' + m.id + '">' + (isSaved(m.id) ? ICON.saved : ICON.save) + (isSaved(m.id) ? t('saved') : t('save')) + '</button>' +
      '<a class="pill" data-act="wacard" data-id="' + m.id + '" href="https://wa.me/?text=' + encodeURIComponent(mLink(m)) + '" target="_blank" rel="noopener">' + ICON.share + t('share') + '</a>' +
      '<button type="button" class="pill" data-act="jto" data-id="' + m.id + '">' + ICON.route + t('j_journey') + '</button>' +
      '<button type="button" class="pill" data-act="' + (S.sheet === 'full' ? 'open' : 'sheetfull') + '" data-id="' + m.id + '">' + ICON.clock + t('prayer_times') + '</button></div>';
    var w2 = wq(m);
    h += '<div class="sh-more"><h3 class="h3">' + t('today_times') + '</h3>' + ptHead(true) +
      l.map(function (x, i) { return '<tr class="' + (n.i === i ? 'nx' : '') + '"><td><b>' + pn(x.k) + '</b></td>' + wS(w2, x.k) + '<td>' + T12(x.azan) + '</td><td><b>' + T12(x.jamat) + '</b>' + more(x) + '</td>' + wE(w2, x.k) + '</tr>'; }).join('') +
      (!fri && m.times.jumuah && m.times.jumuah.jamat ? '<tr><td><b>' + pn('jumuah') + '</b><div class="sub">' + t('fridays') + '</div></td>' + wS(w2, 'jumuah') + '<td>' + T12(m.times.jumuah.azan) + '</td><td><b>' + T12(m.times.jumuah.jamat) + '</b>' + more(m.times.jumuah) + '</td>' + wE(w2, 'jumuah') + '</tr>' : '') + '</tbody></table>' +
      (fac.length ? '<div class="facs">' + fac.map(function (f) { return '<span>' + t('f_' + f) + '</span>'; }).join('') + '</div>' : '') +
      (L(m.address) ? '<div class="sh-row">' + ICON.pin + '<span>' + esc(L(m.address)) + '</span></div>' : '') +
      (m.phone ? '<div class="sh-row">' + ICON.call + '<bdi>' + esc(m.phone) + '</bdi></div>' : '') +
      '<div class="sh-row link-row"><button type="button" class="link" data-act="open" data-id="' + m.id + '">' + t('open_page') + '</button><button type="button" class="link" data-act="report" data-id="' + m.id + '">' + t('report_wrong') + '</button></div></div>';
    return h;
  }
  function renderLayers() {
    var p = $('layers');
    if (!S.layersOpen) { p.className = ''; p.innerHTML = ''; return; }
    p.className = 'on';
    p.innerHTML = '<div class="ly-h"><b>' + t('layers_t') + '</b><button type="button" class="sh-x" data-act="layers" aria-label="Close">' + ICON.close + '</button></div><div class="ly-row">' +
      [['default', 'map_default', !S.layer.satellite], ['satellite', 'map_satellite', S.layer.satellite], ['traffic', 'map_traffic', S.layer.traffic]].map(function (x) {
        return '<button type="button" class="ly' + (x[2] ? ' on' : '') + '" data-act="layer" data-v="' + x[0] + '"><span class="ly-i ' + x[0] + '"></span>' + t(x[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="ly-key"><span><i class="k-g"></i>' + t('lg_ours') + '</span><span><i class="k-r"></i>' + t('lg_google') + '</span></div>' +
      (MAP.isGoogle() ? '' : '<p class="sub">' + t('layers_demo') + '</p>');
  }
  function locate(then) {
    if (!navigator.geolocation) { toast(t('loc_fail')); return; }
    toast(t('loc_finding'));
    navigator.geolocation.getCurrentPosition(function (p) {
      S.loc = { lat: p.coords.latitude, lng: p.coords.longitude };
      MAP.showUser(S.loc.lat, S.loc.lng);
      $('toast').classList.remove('on');
      if (then) then(); render();
    }, function () { if (S.km) { S.km = null; render(); } toast(t('loc_fail')); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  /* ---------- data ---------- */
  async function loadList() {
    try {
      S.list = await API.listMosques();
      try { var cd = API.codes ? await API.codes() : {}; S.list.forEach(function (m) { if (cd[m.id]) m.code = cd[m.id]; }); } catch (e) {} // short codes (phase 11)
      ls('mf_cache', JSON.stringify(S.list)); S.offline = false;
    }
    catch (e) { console.error(e); S.list = jp(ls('mf_cache'), []); S.offline = true; }
    S.loading = false; MAP.setAll(S.list); MAP.setMosques(S.list);
    if (window.MF_DON) window.MF_DON.refresh().then(function () { if (!S.booting) render(); }); // which masjids take donations
  }
  async function loadDetail(m) {
    if (S.detail && S.detail.id === m.id && !S.detail.stale) return;
    var mine = S.detail = { id: m.id, loading: true, events: [], announcements: [], comments: [] }, d2;
    try { var d = await API.detail(m.id); d2 = Object.assign({ id: m.id }, d); }
    catch (e) { d2 = { id: m.id, error: true, events: [], announcements: [], comments: [] }; }
    if (S.detail !== mine) return; // another masjid was opened meanwhile; keep its data
    S.detail = d2;
    if (S.view === 'mosque' && S.sel === m.id) render();
  }
  async function loadAdmin() {
    if (!S.amid) return;
    var amid = S.amid, ad; S.adata = null; render();
    try { ad = await API.adminData(amid); } catch (e) { ad = { error: errMsg(e) }; }
    if (S.amid !== amid) return; // the committee switched masjid meanwhile; that load fills S.adata
    S.adata = ad;
    if (S.view === 'admin') render();
  }
  async function refreshMine() {
    try {
      var my = await API.myMosques();
      // a super admin editing any mosque keeps it open after saving
      if (S.amid && S.super && API.getMosque && !my.some(function (x) { return x.id === S.amid; })) { try { my = my.concat([await API.getMosque(S.amid)]); } catch (x) {} }
      S.my = my;
    } catch (e) { S.my = []; }
  }

  /* ---------- render ---------- */
  // Admin tab: the admin console, loaded once and kept while you move around the app
  function consoleFrame(on) {
    var f = $('cframe');
    if (on && !f) { f = document.createElement('div'); f.id = 'cframe'; f.innerHTML = '<iframe src="admin/?embed=1' + (S.ctab ? '#' + encodeURIComponent(S.ctab) : '') + '" title="Admin"></iframe>'; $('panel').insertBefore(f, $('view')); S.ctab = ''; }
    else if (on && S.ctab) { try { f.querySelector('iframe').contentWindow.location.hash = S.ctab; } catch (e) {} S.ctab = ''; }
    if (f) f.hidden = !on;
    document.body.classList.toggle('v-console', !!on);
  }
  function render() {
    var ml = $('mapload'); if (ml) ml.hidden = !S.loading;
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ur' ? 'rtl' : 'ltr';
    var h = '';
    if (S.view === 'mosque' && byId(S.sel)) h = viewMosque(byId(S.sel));
    else if (S.view === 'give' && window.MF_DON) h = window.MF_DON.view();
    else if (S.view === 'admin') h = viewAdmin();
    else if (S.view === 'account' && window.MF_ACC) h = window.MF_ACC.accountHtml();
    else if (S.view === 'super' && window.MF_ACC) h = window.MF_ACC.superHtml();
    else if (S.view === 'console' && !S.super && window.MF_ACC) h = window.MF_ACC.superHtml();
    else if (S.view === 'tv' && window.MF_TV) h = window.MF_TV.view();
    else if (S.view === 'tvpair') h = viewTvPair();
    else if (S.view === 'survey' && window.MF_VOL && window.MF_VOL.view()) h = window.MF_VOL.view(); // times for a mosque the user just added
    else if ((S.view === 'ramadan' || S.view === 'janazah') && window.MF_RAM) h = window.MF_RAM.view(S.view);
    else if ((S.view === 'eid' || S.view === 'privacy' || S.view === 'terms') && window.MF_EXTRA) h = window.MF_EXTRA.view(S.view);
    else h = viewHome();
    if (S.booting) h = '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>'; // opening: just the loader
    var live = S.view === 'console' && S.super && window.MF_API && window.MF_API.mode !== 'demo';
    consoleFrame(live);
    // desktop: a mosque opens in its own pane on the right; the list stays on the left
    var pane = !S.booting && wide.matches && S.view === 'mosque' && byId(S.sel);
    $('dpane').hidden = !pane; $('dpane').innerHTML = pane ? '<div class="dpi">' + h + '</div>' : '';
    document.body.classList.toggle('dpane-on', !!pane);
    if (pane) h = viewHome();
    if (!live) $('view').innerHTML = h;
    document.body.classList.toggle('v-wide', S.view === 'console' || S.view === 'account' || S.view === 'admin' || S.view === 'super' || S.view === 'give' || (S.view === 'home' && S.filter === 'saved'));
    renderNav(); renderMapUI(); renderPoster();
  }
  function renderNav() {
    var cur = S.mapOn ? 'map' : S.view === 'mosque' ? (S.lastBase === 'map' ? 'map' : S.lastBase === 'saved' ? 'saved' : 'home') : (S.view === 'console' || S.view === 'super') ? 'console' : S.view === 'survey' ? 'map' : (S.view === 'admin' || S.view === 'account' || S.view === 'super' || S.view === 'privacy' || S.view === 'terms') ? 'account' : (S.view === 'home' && S.filter === 'saved') ? 'saved' : 'home';
    $('nav').innerHTML = '<span class="nlogo" aria-hidden="true"><img src="icons/icon-192.png" alt=""></span>' + NAV.filter(function (n) { return n[0] !== 'console' || S.super; }).map(function (n) { return '<button type="button" class="' + (n[0] === cur ? 'on' : '') + (n[0] === 'map' ? ' nav-map' : '') + '" data-act="nav" data-v="' + n[0] + '"><span class="nvi"><svg viewBox="0 -960 960 960"><path d="' + (n[0] === cur ? n[3] : n[2]) + '"/></svg></span><span class="nvl">' + t(n[1]) + '</span></button>'; }).join('') + '<span class="ndev" title="Developed by zeoez"><img src="icons/zeoez.svg" alt="zeoez"></span>';
  }

  /* ----- Home (option C: timetable grid) ----- */
  function filtered() {
    var q = S.q.trim().toLowerCase();
    var l = S.list.filter(function (m) {
      if (q && [m.name.en, m.name.ur, m.area.en, m.area.ur].join(' ').toLowerCase().indexOf(q) < 0) return false;
      if (S.filter === 'saved' && !isSaved(m.id)) return false;
      if (S.filter === 'soon') { var n = nextJ(m); if (n.mins == null || n.mins > 60) return false; }
      if (S.km && S.loc && dist(m) > S.km) return false;
      if (S.city && cityOf(m) !== S.city) return false;
      return true;
    });
    return l.sort(function (a, b) { if (S.loc) return dist(a) - dist(b); return a.name.en.localeCompare(b.name.en); });
  }
  function viewHome() {
    if (S.filter === 'saved') return viewFollowing();
    var chips = [['near', S.loc ? t('chip_near_on') : t('chip_near')], ['soon', t('chip_soon')]];
    return helloHead() + heroCard() +
      '<div class="search">' + ICON.search + '<input id="q" type="search" autocomplete="off" placeholder="' + esc(t('search_ph')) + '" value="' + esc(S.q) + '"></div>' +
      '<div class="chips">' + chips.map(function (c) { var on = c[0] === 'near' ? !!S.loc : S.filter === c[0]; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="chip" data-v="' + c[0] + '">' + (c[0] === 'near' ? ICON.loc : '') + c[1] + '</button>'; }).join('') + '</div>' +
      (S.offline ? '<div class="notice warn">' + t('offline') + '</div>' : '') +
      (API.mode === 'demo' ? '<div class="notice demo">' + t('demo_note') + '</div>' : '') +
      (window.MF_EXTRA ? window.MF_EXTRA.homeBanner() : '') + (window.MF_RAM ? window.MF_RAM.homeBanners() : '') +
      // at most one promo at a time, so the list stays near the top: install first, then the journey planner
      ((window.MF_PWA && window.MF_PWA.banner()) || (ls('mf_jpromo') ? '' : '<div class="jpromo"><span class="jpi">' + ICON.route + '</span><div><b>' + t('j_promo_t') + '</b><div class="sub">' + t('j_promo_b') + '</div><button type="button" class="btn s" data-act="jopen">' + t('j_plan') + '</button></div><button type="button" class="iconbtn" data-act="jpromoclose" aria-label="Close">' + ICON.close + '</button></div>')) +
      '<div id="tbl">' + tableHtml() + '</div>';
  }
  function hijriTxt() { return window.MF_HIJRI ? window.MF_HIJRI(new Date(), S.lang) : ''; }
  function helloHead(title) {
    var dl = new Date().toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' }), nm = S.user && S.user.name ? String(S.user.name).split(' ')[0] : '';
    return '<div class="hello"><div><h1>' + (title || (nm ? t('hello_n', { n: esc(nm) }) : t('hello'))) + '</h1><div class="sub">' + esc(dl) + (hijriTxt() ? ' · ' + esc(hijriTxt()) : '') + '</div></div>' + langBtn() + '</div>';
  }
  // the person's own masjid: the one picked as My masjid, else the first they follow, else the nearest
  function myMasjid() {
    var hid = window.MF_TV && window.MF_TV.homeId ? window.MF_TV.homeId() : null, m = hid && byId(hid);
    if (!m) m = S.list.filter(function (x) { return isSaved(x.id); })[0];
    return m || null;
  }
  function ring(mins) {
    var f = mins == null ? 0 : Math.max(0.04, Math.min(1, mins / 120)), c = 157;
    var big = mins == null ? '–' : mins < 60 ? String(mins) : Math.floor(mins / 60) + 'h', sm = mins == null ? '' : mins < 60 ? t('min_s') : (mins % 60 ? (mins % 60) + 'm' : '');
    return '<svg class="ring" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="5"/><circle cx="30" cy="30" r="25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - f)).toFixed(1) + '" transform="rotate(-90 30 30)"/><text x="30" y="' + (sm ? 30 : 34) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="Figtree,sans-serif">' + big + '</text>' + (sm ? '<text x="30" y="42" text-anchor="middle" font-size="8.5" fill="#fff" opacity=".85" font-family="Figtree,sans-serif">' + sm + '</text>' : '') + '</svg>';
  }
  function tvCard(m) { return '<button type="button" class="tvcard" data-act="hctv" data-id="' + m.id + '"><span class="tvi">' + TVI + '</span><span class="tvt"><b>' + t('tvc_t') + '</b><span>' + (m.code ? t('tvc_b', { c: '<b class="mono">' + esc(m.code) + '</b>' }) : t('tvc_b0')) + '</span></span><span class="chv">›</span></button>'; }
  function heroCard() {
    var m = myMasjid();
    if (!m) {
      if (S.loading || !S.list.length) return '';
      return '<div class="hero empty" data-act="nav" data-v="saved"><div class="k" style="color:var(--greend)">' + t('hc_title') + '</div><b style="font-size:16px">' + t('hero_pick') + '</b><div class="sub">' + t('hero_pick_b') + '</div></div>';
    }
    var n = nextJ(m), l = day(m), fri = new Date().getDay() === 5, w = window.MF_TV && window.MF_TV.waqt ? window.MF_TV.waqt(m) : null, j = m.times.jumuah || {};
    var big = n.it && n.it.jamat ? T12(n.it.jamat).replace(/\s?(AM|PM)/, '<small>$1</small>') : '–';
    return '<div class="hero" data-act="open" data-id="' + m.id + '"><div class="hk"><div class="k">' + t('hc_title') + ' · ' + esc(L(m.name)) + '</div><button type="button" class="hero-tv" data-act="hctv" data-id="' + m.id + '">' + TVI + t('act_tv') + '</button></div>' +
      '<div class="hr"><div><div style="font-size:12.5px;opacity:.88">' + t('next_jamat') + ' · ' + (n.it ? pn(n.tom ? n.it.k : (n.it.k === 'dhuhr' && fri && j.jamat ? 'jumuah' : n.it.k)) : '') + (n.tom ? ' · ' + t('tomorrow') : '') + '</div><div class="big">' + big + '</div></div>' + ring(n.mins) + '</div>' +
      '<div class="ht">' + l.map(function (x, i) { return '<div class="' + (i === n.i && !n.tom ? 'nx' : '') + '"><span>' + pn(x.k) + '</span><b>' + T12(x.jamat, false) + '</b></div>'; }).join('') + '</div>' +
      '<div class="hfx">' + (w ? '<span>' + t('tv_sehri') + ' <b>' + T12(w.fajr[0]) + '</b></span><span>' + t('tv_iftar') + ' <b>' + T12(w.maghrib[0]) + '</b></span>' : '') + (j.jamat ? '<span>' + pn('jumuah') + ' <b>' + T12(j.jamat) + '</b></span>' : '') + '</div></div>';
  }
  function mrow(m) {
    var n = nextJ(m), fr = window.MF_COMM ? window.MF_COMM.fresh(m) : { lvl: 'ok' }, soon = n.mins != null && n.mins <= 60 && !n.tom;
    return '<button type="button" class="mrow' + (S.view === 'mosque' && S.sel === m.id ? ' cur' : '') + '" data-act="open" data-id="' + m.id + '"><span class="dt' + (fr.lvl !== 'ok' ? ' warn' : '') + '"></span><span class="t"><b>' + esc(L(m.name)) + '</b><span class="sub">' + esc(L(m.area) || '') + (S.loc ? ' · ' + kmTxt(m) : '') + (fr.lvl !== 'ok' ? ' · ⚠ ' + (fr.d == null ? t('c_never_s') : t('c_upd_short', { n: '<bdi>' + fr.d + '</bdi>' })) : '') + '</span></span>' +
      '<span class="r' + (soon ? ' soon' : '') + '"><span>' + (soon ? inTxt(n.mins) : n.it ? pn(n.it.k) + (n.tom ? ' · ' + t('tomorrow') : '') : '') + '</span><b>' + (n.it ? T12(n.it.jamat) : '–') + '</b></span></button>';
  }
  // the town or city a mosque is in, read from its address (falls back to its area)
  var STATES = /^(india|karnataka|tamil nadu|kerala|maharashtra|telangana|andhra pradesh|uttar pradesh|madhya pradesh|west bengal|gujarat|rajasthan|bihar|delhi|goa|punjab|haryana|odisha|jharkhand|assam|chhattisgarh|uttarakhand|jammu and kashmir|himachal pradesh)$/i;
  function cityOf(m) {
    if (m._city !== undefined) return m._city;
    var a = String((m.address && m.address.en) || '').split(',').map(function (x) { return x.replace(/\b\d{6}\b/g, '').trim(); }).filter(function (x) { return x && !/\d/.test(x) && !STATES.test(x); });
    var c = a.length > 1 ? a[a.length - 1] : ''; // a lone area name is not a city
    c = c.replace(/^bangalore$/i, 'Bengaluru');
    m._city = c; return c;
  }
  function cities() { var o = {}; S.list.forEach(function (m) { var c = cityOf(m); if (c) o[c] = (o[c] || 0) + 1; }); return Object.keys(o).sort(); }
  function filterBar() {
    var cs = cities(), kms = [1, 3, 5, 10];
    return '<div class="fbar"><label class="fsel"><span class="vh">' + t('f_distance') + '</span><select data-fsel="km">' +
      '<option value="">' + t('f_any_dist') + '</option>' + kms.map(function (k) { return '<option value="' + k + '"' + (S.km === k ? ' selected' : '') + '>' + t('f_within', { n: k }) + '</option>'; }).join('') + '</select></label>' +
      (cs.length > 1 ? '<label class="fsel"><span class="vh">' + t('f_city') + '</span><select data-fsel="city"><option value="">' + t('f_all_cities') + '</option>' + cs.map(function (c) { return '<option value="' + esc(c) + '"' + (S.city === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' : '') +
      ((S.km || S.city) ? '<button type="button" class="fclear" data-act="fclear">' + t('f_clear') + '</button>' : '') + '</div>';
  }
  document.addEventListener('change', function (e) {
    var sel = e.target; if (!sel || !sel.getAttribute || !sel.getAttribute('data-fsel')) return;
    if (sel.getAttribute('data-fsel') === 'km') { S.km = sel.value ? +sel.value : null; if (S.km && !S.loc) { locate(); return; } }
    else S.city = sel.value || '';
    render();
  });
  function tableHtml() {
    if (S.loading) return '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    var l = filtered();
    if (!l.length) return (S.filter === 'saved' ? '' : filterBar()) + '<div class="empty">' + (S.filter === 'saved' ? t('empty_saved') : t('empty')) + '</div>';
    return (S.filter === 'saved' ? '' : filterBar()) + '<div class="secrow"><h2>' + (S.loc ? t('sec_nearby') : t('sec_mosques')) + ' <span class="sub">· ' + l.length + '</span></h2><button type="button" data-act="nav" data-v="map">' + t('see_map') + '</button></div>' +
      '<div class="mlist">' + l.map(mrow).join('') + '</div>';
  }
  var BELLF = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8zM10 20a2 2 0 0 0 4 0z"/></svg>';
  var BELLO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
  var MOSQ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V12a8 6 0 0 1 16 0v9M2 21h20M12 3v3M9 21v-4a3 3 0 0 1 6 0v4"/></svg>';
  function viewFollowing() {
    var ids = Object.keys(S.follows || {}).filter(function (id) { return byId(id); }), m = myMasjid();
    var h = helloHead(t('nav_following'));
    if (S.loading) return h + '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    if (!ids.length) return h + '<div class="empty">' + t('empty_saved') + '</div>';
    var left = '', right = '';
    if (m) {
      var n = nextJ(m), l = day(m), w = window.MF_TV && window.MF_TV.waqt ? window.MF_TV.waqt(m) : null, now = new Date(), hh = now.getHours() % 12 || 12;
      left += '<div class="mmcard"><div class="hd"><div><div class="kk">' + t('hc_title') + '</div><div class="nm">' + esc(L(m.name)) + '</div><div class="sub">' + esc(L(m.area) || '') + '</div></div><div class="clk">' + hh + ':' + String(now.getMinutes()).padStart(2, '0') + '<small>' + (now.getHours() >= 12 ? 'PM' : 'AM') + '</small></div></div>' +
        '<div class="gr">' + l.map(function (x, i) { return '<div class="' + (i === n.i && !n.tom ? 'nx' : '') + '">' + pn(x.k) + '<b>' + T12(x.jamat, false) + '</b></div>'; }).join('') + '</div>' +
        '<div class="fx2"><span>' + t('next_jamat') + ' <b>' + (n.it ? pn(n.it.k) + ' ' + T12(n.it.jamat) : '–') + '</b> · ' + (n.tom ? t('tomorrow') : inTxt(n.mins)) + '</span>' + (w ? '<span>' + t('tv_sehri') + ' <b>' + T12(w.fajr[0]) + '</b> · ' + t('tv_iftar') + ' <b>' + T12(w.maghrib[0]) + '</b></span>' : '') + '</div>' +
        (window.MF_RAM ? window.MF_RAM.hcLine(m) : '') +
        '<div class="bt3"><button type="button" data-act="hcfull" data-id="' + m.id + '">' + t('hc_full') + '</button><button type="button" data-act="hctv" data-id="' + m.id + '">' + t('hc_tv') + '</button>' + (ids.length > 1 ? '<button type="button" data-act="hcpick">' + t('hc_change') + '</button>' : '') + '</div></div>';
    }
    left += (window.MF_RAM ? window.MF_RAM.homeBanners() : '');
    right += '<div class="secrow"><h2>' + t('acc_following_n', { n: '<bdi>' + ids.length + '</bdi>' }) + '</h2></div>' + (window.MF_ACC ? window.MF_ACC.phoneBanner() : '') + '<div class="mlist">' + ids.map(function (id) {
      var x = byId(id), f = S.follows[id] || {}, r = f.reminders || {}, on = f.notify_times !== false || f.notify_events !== false;
      return '<div class="frow2"><span class="ic2">' + MOSQ + '</span><div class="t"><button type="button" class="fnm" data-act="open" data-id="' + id + '"><b>' + esc(L(x.name)) + '</b></button>' +
        '<button type="button" class="rem' + (r.lead && on ? ' on' : '') + (on ? '' : ' dim') + '" data-act="followopts" data-id="' + id + '">' + (r.lead && on ? BELLF : BELLO) + (window.MF_ACC ? window.MF_ACC.followLine(f) : '') + '<span class="rem-e">' + t('fl_change') + '</span></button></div>' +
        '<button type="button" class="tog' + (on ? '' : ' off') + '" data-act="ftog" data-id="' + id + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(t('acc_notifs')) + '"></button></div>';
    }).join('') + '</div><p class="fnote">' + t('fol_note') + '</p>';
    return h + '<div class="fol2"><div>' + left + '</div><div>' + right + '</div></div>';
  }

  /* ----- Mosque page (option A) + Share (option B) ----- */
  document.addEventListener('scroll', function (e) {
    var el = e.target; if (!el || !el.querySelector || S.view !== 'mosque') return;
    var bar = el.querySelector(':scope > .mtop') || (el.firstElementChild && el.firstElementChild.classList && el.firstElementChild.classList.contains('mtop') ? el.firstElementChild : null);
    if (bar) bar.classList.toggle('stuck', el.scrollTop > 64);
  }, true);
  function viewMosque(m) {
    var d = S.detail && S.detail.id === m.id ? S.detail : { loading: true, events: [], announcements: [], comments: [] };
    var fac = Object.keys(m.facilities || {}).filter(function (k) { return m.facilities[k]; });
    var up = (m.upcoming || []).filter(function (u) { return u.from <= U.addDays(14); });
    var pn2 = wide.matches, comm = window.MF_COMM, n = nextJ(m), rt = m.rating && m.rating.count;
    var tel = m.phone ? esc(m.phone.replace(/\s/g, '')) : '';
    var h = '<div class="mtop"><button type="button" class="iconbtn" data-act="back" aria-label="' + esc(t(pn2 ? 'c_close' : 'back')) + '">' + (pn2 ? ICON.close : ICON.back) + '</button>' +
      '<div class="mbar" aria-hidden="true"><b>' + esc(L(m.name)) + '</b>' + (n.mins != null ? '<span>' + pn(n.it.k) + ' ' + T12(n.it.jamat) + ' · ' + inTxt(n.mins) + '</span>' : '') + '</div>' + (pn2 ? '' : langBtn()) + '</div><div class="gm">';
    // 1. header card: who, where, next jamat, main actions
    h += '<section class="gc gh"><h1>' + esc(L(m.name)) + '</h1>' +
      '<div class="g-sub">' + t('mosque') + ' · ' + esc(L(m.area)) + (S.loc ? ' · ' + kmTxt(m) : '') + '</div>' +
      gOpen(n) +
      // main actions; the rest wait behind More (it opens in place, not as a popup)
      '<div class="g-pills">' +
      '<a class="gp pri" href="' + dirUrl(m.lat, m.lng, m.place_id) + '" target="_blank" rel="noopener">' + ICON.dir + t('directions') + '</a>' +
      '<button type="button" class="gp" data-act="save" data-id="' + m.id + '">' + (isSaved(m.id) ? ICON.saved : ICON.save) + (isSaved(m.id) ? t('saved') : t('save')) + '</button>' +
      '<a class="gp" data-act="wacard" data-id="' + m.id + '" href="https://wa.me/?text=' + encodeURIComponent(mLink(m)) + '" target="_blank" rel="noopener">' + ICON.share + t('share') + '</a>' +
      (m.phone ? '<a class="gp" href="tel:' + tel + '">' + ICON.call + t('call') + '</a>' : '<button type="button" class="gp" data-act="hctv" data-id="' + m.id + '">' + TVI + t('act_tv') + '</button>') +
      '<button type="button" class="gp" data-act="gmore" aria-expanded="' + (S.gmore ? 'true' : 'false') + '" aria-controls="g-more">' + ICON.more + t('g_more') + '</button></div>' +
      '<div class="g-pills g-pills2" id="g-more"' + (S.gmore ? '' : ' hidden') + '>' +
      '<button type="button" class="gp" data-act="viewmap" data-id="' + m.id + '">' + ICON.map + t('on_map') + '</button>' +
      (m.phone ? '<button type="button" class="gp" data-act="hctv" data-id="' + m.id + '">' + TVI + t('act_tv') + '</button>' : '') +
      (comm ? '<button type="button" class="gp" data-act="ocr" data-who="visitor" data-id="' + m.id + '">' + ICON.clock + t('g_update_short') + '</button>' : '') +
      '<button type="button" class="gp" data-act="report" data-id="' + m.id + '">' + ICON.flag + t('g_report_short') + '</button></div>' + (window.MF_DON ? window.MF_DON.mosqueStrip(m) : '') + '</section>';
    // jump strip: stays at the top while scrolling the long page
    h += '<nav class="g-jump"><button type="button" data-act="gojump" data-v="g-times">' + t('g_times') + '</button>' +
      (comm ? '<button type="button" data-act="gojump" data-v="g-photos">' + t('tab_photos') + '</button>' : '') +
      '<button type="button" data-act="gojump" data-v="g-talk">' + t('tab_talk') + '</button>' +
      (window.MF_DON && window.MF_DON.isOn(m.id) ? '<button type="button" data-act="gojump" data-v="g-donate">' + t('a_donations') + '</button>' : '') + '</nav>';
    // 2. namaz times
    h += timesCard(m, up);
    if (window.MF_DON) h += window.MF_DON.mosqueCard(m); // what the masjid needs (only when donations are on)
    // 3. notices (time-sensitive, so before the day's other times): announcements, Janaza, Ramadan, Eid
    var nt = (d.announcements || []).map(function (a) { return '<div class="notice ann">' + ICON.mega + '<span>' + esc(L(a.body)) + '</span></div>'; }).join('') +
      (window.MF_RAM ? window.MF_RAM.mosqueBlocks(m) : '') + (window.MF_EXTRA ? window.MF_EXTRA.mosqueEid(m) : '');
    if (nt) h += '<section class="gc"><h2 class="gt">' + t('g_notices') + '</h2>' + nt + '</section>';
    // 4. today: Sehri / Iftar, sun times, makruh
    if (window.MF_TV) { var db = window.MF_TV.dayBlock(m); if (db) h += '<section class="gc g-today"><h2 class="gt">' + t('g_today') + '</h2>' + db + '<details class="g-info"><summary>' + ICON.info + t('g_howto') + '</summary><p>' + t('fx_note') + '</p></details></section>'; }
    // 5. facilities (address, phone and the TV are already in the header)
    if (fac.length) h += '<section class="gc g-fac2"><h2 class="gt">' + t('c_facilities') + '</h2><div class="facs">' + fac.map(function (f) { return '<span>' + t('f_' + f) + '</span>'; }).join('') + '</div></section>';
    // 7. photos, events, discussion: one card each
    if (comm) h += '<section class="gc g-com" id="g-photos"><h2 class="gt">' + t('tab_photos') + '</h2>' + (d.loading ? '' : comm.strip(m, d)) + '</section>';
    if (!d.loading && d.events.length) h += '<section class="gc g-com"><h2 class="gt">' + t('tab_events') + '</h2>' + eventsTab(d) + '</section>';
    h += '<section class="gc g-com" id="g-talk"><h2 class="gt">' + t('tab_talk') + '</h2>' + talkTab(m, d) + '</section>';
    return h + '</div>';
  }
  // Namaz times: one table with Start, Azan, Jamat and End for every namaz
  // the minute tick: redraw only the times and next-jamat line, so a half-typed comment, open details and scroll stay put
  function refreshTimes() {
    var m = byId(S.sel); if (!m) return;
    var up = (m.upcoming || []).filter(function (u) { return u.from <= U.addDays(14); }), html = timesCard(m, up), og = gOpen(nextJ(m));
    document.querySelectorAll('.g-times').forEach(function (el) {
      var open = el.querySelector('details[open]'), tmp = document.createElement('div'); tmp.innerHTML = html;
      var nw = tmp.firstElementChild; if (open && nw.querySelector('details')) nw.querySelector('details').open = true; el.replaceWith(nw);
    });
    document.querySelectorAll('.gh .g-open').forEach(function (el) { if (og) el.outerHTML = og; else el.remove(); });
  }
  function gOpen(n) { return n.mins != null ? '<div class="g-open"><b>' + (n.tom ? cap(t('tomorrow')) + ' · ' : '') + pn(n.it.k) + ' ' + t('jamat') + ' ' + T12(n.it.jamat) + '</b> · ' + inTxt(n.mins) + '</div>' : ''; }
  function timesCard(m, up) {
    var n = nextJ(m), l = day(m), fri = new Date().getDay() === 5, w = wq(m);
    var none = P.every(function (k) { return !m.times[k] || !m.times[k].jamat; });
    var tm = function (h) { return h ? '<bdi>' + t12(h, false) + '<small>' + (+h.split(':')[0] >= 12 ? 'PM' : 'AM') + '</small></bdi>' : '–'; };
    var h = '<section class="gc g-times" id="g-times"><div class="gt-row"><h2 class="gt">' + t('g_times') + '</h2><span class="g-day">' + (window.MF_COMM ? window.MF_COMM.freshLine(m) : esc(fdate(U.today()))) + '</span></div>';
    (up || []).forEach(function (u) { h += '<div class="g-up">' + t('upcoming_change', { prayer: pn(u.prayer), time: T12(u.jamat), date: esc(fdate(u.from)) }) + '</div>'; });
    if (none) return h + '<div class="tc-none">' + t('no_times_t') + (window.MF_COMM ? ' <button type="button" class="link" data-act="ocr" data-who="visitor" data-id="' + m.id + '">' + t('act_update') + '</button>' : '') + '</div></section>';
    var row = function (k, x, cls, sub) {
      var j2 = [x.jamat2 && ['jamat2', x.jamat2], x.jamat3 && ['jamat3', x.jamat3]].filter(Boolean).map(function (j) { return '<small class="j2" title="' + esc(t(j[0]) + ' ' + T12(j[1])) + '"><span class="sr">' + t(j[0]) + ' </span>+' + t12(j[1], false) + '</small>'; }).join('');
      return '<tr class="' + cls + '"><th scope="row">' + pn(k) + (sub ? '<small>' + sub + '</small>' : '') + '</th><td class="g-w">' + (w && w[k] ? tm(w[k][0]) : '–') + '</td><td>' + tm(x.azan) + '</td><td class="g-j"><b>' + tm(x.jamat) + '</b>' + j2 + '</td><td class="g-w">' + (w && w[k] ? tm(w[k][1]) : '–') + '</td></tr>';
    };
    h += '<table class="g-tbl"><thead><tr><th scope="col">' + t('prayer') + '</th><th scope="col">' + t('w_start') + '</th><th scope="col">' + t('azan') + '</th><th scope="col">' + t('jamat') + '</th><th scope="col">' + t('w_end') + '</th></tr></thead><tbody>' +
      l.map(function (x, i) { return row(x.k, x, n.i === i ? 'nx' : (!n.tom && i < n.i ? 'past' : '')); }).join('') +
      (!fri && m.times.jumuah && m.times.jumuah.jamat ? row('jumuah', m.times.jumuah, 'ju', t('fridays')) : '') + '</tbody></table>';
    var hasJ2 = l.some(function (x) { return x.jamat2; }) || (m.times.jumuah && m.times.jumuah.jamat2);
    if (w || hasJ2) h += '<details class="g-info"><summary>' + ICON.info + t('g_howto') + '</summary>' + (hasJ2 ? '<p>' + t('g_j2_note') + '</p>' : '') + (w ? '<p>' + t('w_note') + '</p>' : '') + '</details>';
    return h + '</section>';
  }
  // Starts / Ends columns come from the prayer-time calculation for the mosque's location
  function wq(m) { return window.MF_TV && window.MF_TV.waqt ? window.MF_TV.waqt(m) : null; }
  function wT(h) { return '<bdi>' + t12(h, false) + '<small>' + (+h.split(':')[0] >= 12 ? 'PM' : 'AM') + '</small></bdi>'; }
  function wS(w, k) { return '<td class="wq">' + (w && w[k] ? wT(w[k][0]) : '–') + '</td>'; }
  function wE(w, k) { return '<td class="wq">' + (w && w[k] ? wT(w[k][1]) : '–') + '</td>'; }
  function ptHead(sm) { return '<table class="pt wqt' + (sm ? ' sm' : '') + '"><thead><tr><th>' + t('prayer') + '</th><th class="wq">' + t('w_start') + '</th><th>' + t('azan') + '</th><th>' + t('jamat') + '</th><th class="wq">' + t('w_end') + '</th></tr></thead><tbody>'; }
  function timesTab(m, fac) { // "Details" tab: Ramadan, Eid, Janaza, facilities, address, the day's times, TV, update and report
    var w = wq(m);
    var h = '<div class="sec">' + (window.MF_RAM ? window.MF_RAM.mosqueBlocks(m) : '') + (window.MF_EXTRA ? window.MF_EXTRA.mosqueEid(m) : '');
    if (fac.length) h += '<h3 class="h3 tt">' + t('c_facilities') + '</h3><div class="facs">' + fac.map(function (f) { return '<span>' + t('f_' + f) + '</span>'; }).join('') + '</div>';
    if (L(m.address) || m.phone) h += '<div class="mrows">' + (L(m.address) ? '<a class="sh-row" href="' + dirUrl(m.lat, m.lng, m.place_id) + '" target="_blank" rel="noopener">' + ICON.pin + '<span>' + esc(L(m.address)) + '</span></a>' : '') +
      (m.phone ? '<a class="sh-row" href="tel:' + esc(m.phone.replace(/\s/g, '')) + '">' + ICON.call + '<bdi>' + esc(m.phone) + '</bdi></a>' : '') + '</div>';
    if (window.MF_TV) h += window.MF_TV.dayBlock(m);
    if (w) h += '<p class="hint wqn">' + t('w_note') + '</p>';
    h += '<div class="tvtop0">' + tvCard(m) + '</div>';
    if (window.MF_COMM) h += window.MF_COMM.timesExtra(m);
    h += '<button type="button" class="link" data-act="report" data-id="' + m.id + '">' + t('report_wrong') + '</button></div>';
    return h;
  }
  function evRow(e, del) {
    return '<div class="ev"><div class="evd"><b><bdi>' + new Date(e.date + 'T00:00:00').getDate() + '</bdi></b><span>' + esc(fdate(e.date, { month: 'short' })) + '</span></div><div class="evb"><h4>' + esc(L(e.title)) + '</h4><div class="sub">' + esc(fdate(e.date, { weekday: 'long' })) + (e.time ? ' · ' + T12(e.time) : '') + '</div>' + (L(e.details) ? '<div class="sub">' + esc(L(e.details)) + '</div>' : '') +
      (del ? '<button type="button" class="btn s r" data-act="delev" data-e="' + e.id + '">' + t('delete') + '</button>' : '') + '</div></div>';
  }
  function eventsTab(d) {
    if (d.loading) return '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    return '<div class="sec">' + (d.events.length ? d.events.map(function (e) { return evRow(e); }).join('') : '<div class="empty">' + t('no_events') + '</div>') + '</div>';
  }
  function cmRow(c) {
    var cols = ['#1a73e8', '#188038', '#d93025', '#e37400', '#9334e6', '#00897b'], i = (c.name || '?').charCodeAt(0) % cols.length;
    return '<div class="cm"><span class="av" style="background:' + cols[i] + '">' + esc((c.name || '?')[0].toUpperCase()) + '</span><div><b dir="auto">' + esc(c.name) + '</b> <span class="sub">· ' + agoShort(c.ts) + '</span><p dir="auto">' + esc(c.body) + '</p></div></div>';
  }
  function talkTab(m, d) {
    var h = '<div class="sec"><div class="notice warn">' + t('talk_rule') + '</div>';
    if (S.justPosted) { h += '<div class="notice ok">' + t('talk_thanks') + '</div>'; S.justPosted = false; }
    h += '<form class="f" data-form="comment"><label>' + t('your_name') + '<input name="name" required maxlength="40" autocomplete="name"></label><label>' + t('comment') + '<textarea name="body" rows="3" required maxlength="500"></textarea></label><button class="btn">' + t('submit_approval') + '</button></form>';
    h += '<h3 class="h3">' + t('discussion') + '</h3>';
    if (d.loading) h += '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    else h += d.comments.length ? d.comments.map(cmRow).join('') : '<div class="empty">' + t('no_comments') + '</div>';
    return h + '</div>';
  }

  /* ----- Committee admin (option A) ----- */
  var ICON_MQ = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V11l8-6 8 6v10"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/></svg>';
  function viewAdmin() {
    if (!S.user) return '<div class="hhead"><div><h1>' + t('committee') + '</h1></div>' + langBtn() + '</div><div class="sec"><div class="notice warn"><div>' + t('acc_signin_first') + '</div></div></div>' + (window.MF_ACC ? window.MF_ACC.signInBlock() : '');
    if (!S.my.length) return '<div class="hhead"><h1>' + t('committee') + '</h1>' + langBtn() + '</div><div class="sec"><div class="notice warn"><div>' + t('acc_not_committee') + '</div></div><div class="row"><button type="button" class="btn" data-act="request">' + t('acc_request') + '</button><button type="button" class="btn o" data-act="goaccount">' + t('nav_account') + '</button></div></div>';
    var m = byId(S.amid) || S.my[0], a = S.adata;
    var nIn = window.MF_COMM ? window.MF_COMM.inboxCount(a) : 0;
    var h = '<div class="ahead"><span class="aic">' + ICON_MQ + '</span><div><div class="an">' + esc(L(m.name)) + '</div><div class="as">' + t('committee_admin') + ' · ' + esc(S.user.email) + '</div></div>' + langBtn() + '</div>';
    if (S.my.length > 1) h += '<div class="sec tight"><select class="sel" data-act="pickmosque">' + S.my.map(function (x) { return '<option value="' + x.id + '"' + (x.id === m.id ? ' selected' : '') + '>' + esc(L(x.name)) + '</option>'; }).join('') + '</select></div>';
    if (m.status !== 'verified') h += '<div class="notice warn">' + t('pending_verify') + '</div>';
    h += '<div class="tabs">' + [['times', 'a_times', 0], ['inbox', 'c_inbox', nIn], ['events', 'a_events', 0], ['ramadan', 'a_ramadan', 0]].concat(window.MF_DON ? [['donate', 'a_donations', window.MF_DON.adminCount(m.id)]] : [], [['details', 'a_details', 0]]).map(function (x) {
      return '<button type="button" class="' + (S.atab === x[0] ? 'on' : '') + '" data-act="atab" data-v="' + x[0] + '">' + t(x[1]) + (x[2] ? '<span class="bdg"><bdi>' + x[2] + '</bdi></span>' : '') + '</button>'; }).join('') + '</div>';
    if (S.atab === 'times') h += aTimes(m);
    else if (S.atab === 'donate' && window.MF_DON) h += window.MF_DON.adminTab(m);
    else if (!a) h += '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    else if (a.error) h += '<div class="sec"><div class="notice err">' + a.error + '</div></div>';
    else if (S.atab === 'events') h += aNotices(a) + (window.MF_RAM ? window.MF_RAM.janazahEditor(m) : '') + aEvents(a);
    else if (S.atab === 'ramadan' && window.MF_RAM) h += window.MF_RAM.ramadanEditor(m);
    else if (S.atab === 'inbox') h += window.MF_COMM.inboxHtml(a, m) + (a.pending.length || a.approved.length ? '<div class="ibsec"><h3 class="h3 sp">' + t('a_comments') + '</h3>' + aComments(a) + '</div>' : '') + (a.reports.length ? '<div class="ibsec"><h3 class="h3 sp">' + t('a_reports') + '</h3>' + aReports(a) + '</div>' : '');
    else if (S.atab === 'comments') h += aComments(a);
    else if (S.atab === 'reports') h += aReports(a);
    else h += aDetails(m) + (window.MF_TV ? window.MF_TV.adminCard(m) : '');
    h += '<div class="sec abtns"><button type="button" class="btn o" data-act="goaccount">' + t('nav_account') + '</button>' + (m.status === 'verified' ? '<button type="button" class="btn o" data-act="open" data-id="' + m.id + '">' + t('public_page') + '</button><button type="button" class="btn o" data-act="poster" data-id="' + m.id + '">' + t('qr_poster') + '</button>' : '') + '</div>';
    return '<div class="cmv">' + h + '</div>';
  }
  function aTimes(m) {
    var rows = P.concat(['jumuah']).map(function (k) {
      var x = m.times[k] || {};
      return '<span class="gl">' + pn(k) + '</span><input type="time" name="' + k + '_azan" value="' + (x.azan || '') + '"' + (k === 'jumuah' ? '' : ' required') + '><input type="time" name="' + k + '_jamat" value="' + (x.jamat || '') + '"' + (k === 'jumuah' ? '' : ' required') + '><input type="time" name="' + k + '_jamat2" value="' + (x.jamat2 || '') + '">';
    }).join('');
    var h = (window.MF_EXTRA ? window.MF_EXTRA.surveyBanner(m) : '') + (window.MF_RAM ? window.MF_RAM.checkupBanner(m) : '') + (C.OCR ? '<div class="sec tight"><button type="button" class="btn o wide" data-act="ocr" data-who="committee" data-id="' + m.id + '">' + ICON.camera + t('c_read_photo') + '</button></div>' : '') + '<form class="sec" data-form="times" data-gm="' + m.id + '"><label class="fl">' + t('applies_from') + '<input type="date" name="from" required min="' + U.today() + '" value="' + U.today() + '"></label>' +
      '<div class="tgrid"><span></span><span class="gh">' + t('azan') + '</span><span class="gh">' + t('jamat') + '</span><span class="gh">' + t('jamat2') + '</span>' + rows + '</div>' +
      '<label class="fl">' + t('jumuah_3rd') + '<input type="time" name="jumuah_jamat3" value="' + ((m.times.jumuah && m.times.jumuah.jamat3) || '') + '"></label>' +
      '<p class="hint">' + t('times_hint') + (m.times_updated_at ? ' ' + t('last_updated', { when: ago(m.times_updated_at) }) : '') + '</p><button class="btn wide">' + t('save_times') + '</button></form>';
    if (window.MF_EXTRA) h += window.MF_EXTRA.eidEditor(m);
    if ((m.upcoming || []).length) h += '<div class="sec"><h3 class="h3">' + t('scheduled') + '</h3>' + m.upcoming.map(function (u) { return '<div class="li">' + esc(fdate(u.from)) + ' · ' + pn(u.prayer) + ' ' + t('jamat') + ' ' + T12(u.jamat) + '</div>'; }).join('') + '</div>';
    return h;
  }
  function aNotices(a) {
    var ns = a.notices || [];
    return '<form class="sec f" data-form="notice"><h3 class="h3">' + t('n_add') + '</h3><p class="hint" style="margin-top:0">' + t('n_hint') + '</p><label>' + t('n_msg') + '<textarea name="body_en" rows="2" required minlength="2" maxlength="400"></textarea></label><label>' + t('n_msg_ur') + '<textarea name="body_ur" rows="2" maxlength="400" dir="rtl" class="ur"></textarea></label>' +
      '<div class="two"><label>' + t('n_until') + '<input type="date" name="expires_on" min="' + U.today() + '"></label><label class="cb nt-pin"><input type="checkbox" name="pinned"> ' + t('n_pin') + '</label></div><button class="btn">' + t('n_post') + '</button></form>' +
      '<div class="sec"><h3 class="h3">' + t('n_live') + '</h3>' + (ns.length ? ns.map(function (n) {
        return '<div class="nt' + (n.pinned ? ' pin' : '') + '"><p dir="auto">' + (n.pinned ? '<span class="ntp">' + t('n_pinned') + '</span> ' : '') + esc(L(n.body)) + '</p><div class="sub">' + (n.until ? t('n_shows_until', { date: esc(fdate(n.until)) }) : t('n_no_end')) + '</div><div class="row"><button type="button" class="btn s o" data-act="pinnt" data-n="' + n.id + '" data-v="' + (n.pinned ? '' : '1') + '">' + t(n.pinned ? 'n_unpin' : 'n_pin_it') + '</button><button type="button" class="btn s r" data-act="delnt" data-n="' + n.id + '">' + t('delete') + '</button></div></div>';
      }).join('') : '<div class="empty">' + t('n_none') + '</div>') + '</div>';
  }
  function aEvents(a) {
    return '<form class="sec f" data-form="event"><h3 class="h3">' + t('add_event') + '</h3><label>' + t('title_en') + '<input name="title_en" required maxlength="120"></label><label>' + t('title_ur') + '<input name="title_ur" maxlength="120" dir="rtl" class="ur"></label>' +
      '<div class="two"><label>' + t('date') + '<input type="date" name="event_date" required min="' + U.today() + '"></label><label>' + t('time_opt') + '<input type="time" name="event_time"></label></div>' +
      '<label>' + t('details_en') + '<textarea name="details_en" rows="2" maxlength="500"></textarea></label><label>' + t('details_ur') + '<textarea name="details_ur" rows="2" maxlength="500" dir="rtl" class="ur"></textarea></label><button class="btn">' + t('add_event') + '</button></form>' +
      '<div class="sec"><h3 class="h3">' + t('upcoming_events') + '</h3>' + (a.events.length ? a.events.map(function (e) { return evRow(e, true); }).join('') : '<div class="empty">' + t('no_events') + '</div>') + '</div>';
  }
  function aComments(a) {
    var h = '<div class="sec"><p class="hint" style="margin-top:0">' + t('approve_rule') + '</p><h3 class="h3">' + t('waiting', { n: '<bdi>' + a.pending.length + '</bdi>' }) + '</h3>';
    h += a.pending.length ? a.pending.map(function (c) { return '<div class="pend">' + cmRow(c) + '<div class="row"><button type="button" class="btn g" data-act="approve" data-c="' + c.id + '">' + ICON.check + t('approve') + '</button><button type="button" class="btn r" data-act="reject" data-c="' + c.id + '">' + t('reject') + '</button></div></div>'; }).join('') : '<div class="empty">' + t('nothing_pending') + '</div>';
    if (a.approved.length) h += '<h3 class="h3">' + t('published') + '</h3>' + a.approved.map(function (c) { return cmRow(c) + '<button type="button" class="btn s r" data-act="delcm" data-c="' + c.id + '">' + t('remove') + '</button>'; }).join('');
    return h + '</div>';
  }
  function aReports(a) {
    return '<div class="sec">' + (a.reports.length ? a.reports.map(function (r) { return '<div class="pend"><b>' + (r.prayer ? pn(r.prayer) : t('general')) + '</b> <span class="sub">· ' + agoShort(r.ts) + '</span><p dir="auto">' + esc(r.message) + '</p><div class="row"><button type="button" class="btn s" data-act="atab" data-v="times">' + t('update_times') + '</button><button type="button" class="btn s o" data-act="resolve" data-r="' + r.id + '">' + t('mark_resolved') + '</button></div></div>'; }).join('') : '<div class="empty">' + t('no_reports') + '</div>') + '</div>';
  }
  function aDetails(m) {
    var f = m.facCommittee || m.facilities || {};
    return '<form class="sec f" data-form="details"><label>' + t('name_ur') + '<input name="name_ur" value="' + esc(m.name.ur || '') + '" maxlength="120" dir="rtl" class="ur"></label><label>' + t('area_ur') + '<input name="area_ur" value="' + esc(m.area.ur || '') + '" maxlength="120" dir="rtl" class="ur"></label>' +
      '<label>' + t('address_en') + '<input name="address_en" value="' + esc(m.address.en || '') + '" maxlength="300"></label><label>' + t('address_ur') + '<input name="address_ur" value="' + esc(m.address.ur || '') + '" maxlength="300" dir="rtl" class="ur"></label>' +
      '<label>' + t('phone') + '<input name="phone" type="tel" value="' + esc(m.phone || '') + '" maxlength="30"></label><fieldset><legend>' + t('facilities') + '</legend>' +
      ['women_section', 'wudu_area', 'parking', 'wheelchair_access', 'air_conditioned'].map(function (k) { return '<label class="cb"><input type="checkbox" name="' + k + '"' + (f[k] ? ' checked' : '') + '> ' + t('f_' + k) + '</label>'; }).join('') +
      '</fieldset><p class="hint">' + t('details_hint') + '</p><button class="btn">' + t('save_details') + '</button></form>';
  }

  /* ----- QR poster (option D, English on top) ----- */
  var qrLib = null;
  function loadQR() {
    if (qrLib) return qrLib;
    qrLib = new Promise(function (res, rej) { if (window.qrcode) return res(); var s = document.createElement('script'); s.src = 'lib/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    return qrLib;
  }
  function renderPoster() {
    var p = $('poster');
    if (S.view !== 'poster' || !byId(S.sel)) { p.style.display = 'none'; p.innerHTML = ''; return; }
    var m = byId(S.sel), url = mLink(m);
    p.style.display = 'block';
    p.innerHTML = '<div class="ptools"><button type="button" class="btn o" data-act="back">' + ICON.back + t('back') + '</button><button type="button" class="btn" data-act="print">' + t('print') + '</button></div>' +
      '<div class="sheet"><div class="pen">' + esc(m.name.en) + '</div>' + (m.name.ur ? '<div class="pur" dir="rtl">' + esc(m.name.ur) + '</div>' : '') + '<div class="prule"></div>' +
      '<div class="pscan">SCAN FOR NAMAZ TIMES</div><div class="pscanu" dir="rtl">نماز کے اوقات کے لیے اسکین کریں</div><div id="qrbox" class="pqr">' + t('loading') + '</div><div class="purl">' + esc(url.replace(/^https?:\/\//, '')) + '</div>' +
      '<div class="pfoot">Find all mosques near you: ' + esc(base().replace(/^https?:\/\//, '')) + '</div></div>';
    loadQR().then(function () {
      var q = window.qrcode(0, 'M'); q.addData(url); q.make();
      var box = $('qrbox'); if (box) box.innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
    }, function () { var box = $('qrbox'); if (box) box.textContent = 'QR could not load – check internet'; });
  }

  /* ----- modal ----- */
  // Forms open as a full page (never a pop-up): a top bar with a back button, the form below.
  // Leaving a form you have typed in asks first, and the phone's back button closes the page.
  var pgDirty = false;
  function modal(h) {
    var open = $('modal').classList.contains('on');
    $('mbox').innerHTML = '<div class="pg-top"><button type="button" class="iconbtn" data-act="closemodal" aria-label="' + esc(t('back')) + '">' + ICON.back + '</button></div><div class="pg-body">' + h + '</div>';
    if (!open) { pgDirty = false; $('modal').classList.add('on'); document.documentElement.classList.add('pg-lock'); try { history.pushState({ mfpage: 1 }, ''); } catch (e) {} }
    $('modal').scrollTop = 0;
    if (wide.matches) { var f = $('mbox').querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea'); if (f) setTimeout(function () { f.focus(); }, 50); }
  }
  function closeModal() { $('modal').classList.remove('on'); $('mbox').innerHTML = ''; pgDirty = false; document.documentElement.classList.remove('pg-lock'); }
  function askClose(viaBack) {
    if (!$('modal').classList.contains('on')) return;
    if (pgDirty && !window.confirm(t('pg_discard'))) { if (viaBack) try { history.pushState({ mfpage: 1 }, ''); } catch (e) {} return; }
    closeModal();
    if (!viaBack && history.state && history.state.mfpage) { pgSkip = true; history.back(); }
  }
  var pgSkip = false;
  window.addEventListener('popstate', function () { if (pgSkip) { pgSkip = false; return; } if ($('modal').classList.contains('on')) askClose(true); });
  document.addEventListener('input', function (e) { if (e.target && e.target.closest && e.target.closest('#mbox')) pgDirty = true; }, true);
  document.addEventListener('submit', function (e) { if (e.target && e.target.closest && e.target.closest('#mbox')) pgDirty = false; }, true);
  function reportForm(m) {
    modal('<h2>' + t('report_title') + '</h2><p class="sub">' + esc(L(m.name)) + '</p><form class="f" data-form="report" data-id="' + m.id + '"><label>' + t('which_prayer') + '<select name="prayer"><option value="">' + t('general') + '</option>' + P.concat(['jumuah']).map(function (k) { return '<option value="' + k + '">' + pn(k) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + t('whats_wrong') + '<textarea name="message" rows="3" required maxlength="300" placeholder="' + esc(t('report_ph')) + '"></textarea></label><div class="row"><button class="btn">' + t('send') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div></form>');
  }
  function claimForm() {
    modal('<h2>' + t('claim_title') + '</h2><p class="sub">' + t('claim_sub') + '</p><form class="f" data-form="claim"><label>' + t('mosque_name') + '<input name="mosque_name" required maxlength="120"></label><label>' + t('your_name') + '<input name="name" required maxlength="80" autocomplete="name"></label>' +
      '<label>' + t('phone') + '<input name="phone" type="tel" required maxlength="30" autocomplete="tel"></label><label>' + t('your_role') + '<input name="role" maxlength="60" placeholder="' + esc(t('role_ph')) + '"></label><div class="row"><button class="btn g">' + t('send_request') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div></form>');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', async function (e) {
    if (suppressClick) { e.preventDefault(); return; }
    if (e.target.closest('a[href]') && !e.target.closest('a[data-act]')) return;
    var b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
    var a = b.getAttribute('data-act'), id = b.getAttribute('data-id'), v = b.getAttribute('data-v');
    switch (a) {
      case 'lang': S.lang = S.lang === 'en' ? 'ur' : 'en'; ls('mf_lang', S.lang); MAP.setLang(S.lang); render(); return;
      case 'nav':
        if (v === 'map') { S.filter = 'all'; go('map'); return; }
        if (v === 'saved') { S.filter = 'saved'; go('saved'); return; }
        if (v === 'home') { S.filter = 'all'; go('list'); return; }
        if (v === 'account') { go('account'); return; }
        if (v === 'console') { go('console'); return; }
        return;
      case 'chip':
        if (v === 'near') { if (S.loc) { S.loc = null; S.km = null; render(); } else locate(); return; }
        S.filter = S.filter === v ? 'all' : v; if (v === 'saved' && S.filter === 'saved') go('saved'); else if (location.hash === '#saved') go('list'); else render(); return;
      case 'tvlast': { var lm = byCode(ls('mf_tv_code')); if (lm) { history.replaceState(null, '', '/#tv-' + lm.slug); applyRoute(); } return; }
      case 'fclear': S.km = null; S.city = ''; render(); return;
      case 'open': { var m = byId(id); if (m) go('m-' + m.slug); return; }
      case 'back': if (S.view === 'poster') { var pm = byId(S.sel); go(S.user && S.my.some(function (x) { return x.id === S.sel; }) ? 'admin' : (pm ? 'm-' + pm.slug : '')); } else go(S.lastBase || 'map'); return;
      case 'tab': S.tab = v; render(); return;
      case 'wqtog': S.wqOn = !S.wqOn; render(); return;
      case 'save': toggleSave(id); render(); return;
      case 'gmore': { S.gmore = !S.gmore; var gm = $('g-more'); if (gm) gm.hidden = !S.gmore; b.setAttribute('aria-expanded', S.gmore ? 'true' : 'false'); return; }
      case 'gojump': { var tg = document.getElementById(b.getAttribute('data-v')); if (tg) tg.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      case 'viewmap': if (split()) { S.sel = id; MAP.select(id, true); } else { go('map'); setTimeout(function () { S.sel = id; MAP.select(id, true); openSheet(id, true); }, 350); } return;
      case 'closesheet': closeSheet(); return;
      case 'jtipclose': ls('mf_jtip', '1'); renderTip(); return;
      case 'jtiptry': case 'jopen': ls('mf_jtip', '1'); ls('mf_jpromo', '1'); renderTip(); if (window.MF_JOURNEY) window.MF_JOURNEY.open(null); return;
      case 'jpromoclose': ls('mf_jpromo', '1'); render(); return;
      case 'sheetfull': S.sheet = 'full'; renderMapUI(); return;
      case 'sheettoggle': S.sheet = S.sheet === 'full' ? 'peek' : 'full'; renderMapUI(); if (S.sheet === 'peek' && S.sel) MAP.select(S.sel, true); return;
      case 'gpick': { // a Google mosque from the search results: its "add this mosque" sheet
        var gp = (S.gres || []).filter(function (x) { return x.place_id === v; })[0]; if (!gp) return;
        S.place = gp; S.prevMode = 'results'; S.mode = 'place'; S.sheet = 'peek'; S.sel = null; MAP.select(null); MAP.fit([gp]); renderMapUI(); return;
      }
      case 'mpick': { var mp = byId(id); if (mp) { S.mq = L(mp.name); $('mq').value = S.mq; $('mq').blur(); go('m-' + mp.slug); } return; }
      case 'msearch': { var qq = $('mq').value.trim(); $('mq').blur(); if (mapsUrlIn(qq)) { $('mq').value = ''; openMapsLink(qq); return; } if (qq) runSearch(qq); return; }
      case 'gmopen': { var gq = $('mq').value.trim(); $('mq').value = ''; $('mq').blur(); hideSug(); openMapsLink(gq); return; }
      case 'gmpaste': pasteMaps(); return;
      case 'mback': if (S.mode === 'mosque' && S.prevMode === 'results') closeSheet(); else resetSearch(); return;
      case 'mclear': $('mq').value = ''; S.sugOpen = true; $('mq').focus(); renderMapUI(); return;
      case 'mchip': if (v === 'journey') { ls('mf_jtip', '1'); if (window.MF_JOURNEY) window.MF_JOURNEY.open(null); return; } S.mchip = S.mchip === v ? null : v; if (S.mchip) { S.results = sortD(S.list.filter(function (m) { return chipOk(m, S.mchip) && qOk(m, S.mode === 'results' ? S.mq : ''); })); showResults(S.results); } else if (S.mq) runSearch(S.mq); else resetSearch(); return;
      case 'marea': searchArea(); return;
      case 'layers': S.layersOpen = !S.layersOpen; renderLayers(); return;
      case 'layer': {
        if (v === 'traffic') S.layer.traffic = !S.layer.traffic; else S.layer.satellite = v === 'satellite';
        if (!MAP.setLayer(S.layer)) { S.layer = { satellite: false, traffic: false }; toast(t('layers_demo')); }
        renderLayers(); return;
      }
      case 'copylink': { var m2 = byId(id); try { await navigator.clipboard.writeText(mLink(m2)); toast(t('copied')); } catch (x) { toast(esc(mLink(m2))); } return; }
      case 'wacard': e.preventDefault(); shareWa(byId(id)); return;
      case 'nativeshare': { shareWa(byId(id)); return; } // same as WhatsApp: the times card plus the link
      case 'report': reportForm(byId(id)); return;
      case 'claim': if (window.MF_ACC) window.MF_ACC.openRequest({ place: S.place }); return;
      case 'closemodal': askClose(); return;
      case 'atab': S.atab = v; render(); return;
      case 'logout': if (window.MF_ACC && window.MF_ACC.signOutCleanup) { try { await window.MF_ACC.signOutCleanup(); } catch (e) { console.error(e); } } await API.signOut(); S.user = null; S.my = []; S.amid = null; S.adata = null; S.super = false; if (window.MF_ACC) await window.MF_ACC.load(); go('account'); render(); toast(t('logged_out')); return;
      case 'resetdemo': if (API.reset) { API.reset(); S.user = null; S.my = []; S.amid = null; S.adata = null; S.detail = null; await loadList(); render(); toast(t('demo_reset')); } return;
      case 'poster': { var m4 = byId(id); if (m4) go('poster-' + m4.slug); return; }
      case 'print': try { window.print(); } catch (x) { toast(t('print_fail')); } return;
      case 'approve': case 'reject': await adminDo(function () { return API.moderate(b.getAttribute('data-c'), a === 'approve' ? 'approved' : 'rejected'); }, a === 'approve' ? t('approved_msg') : t('rejected_msg')); return;
      case 'delcm': await adminDo(function () { return API.deleteComment(b.getAttribute('data-c')); }, t('removed_msg')); return;
      case 'delnt': if (!window.confirm(t('n_del_q'))) return; await adminDo(function () { return API.deleteNotice(b.getAttribute('data-n')); }, t('n_deleted')); return;
      case 'pinnt': await adminDo(function () { return API.pinNotice(b.getAttribute('data-n'), !!b.getAttribute('data-v')); }, t(b.getAttribute('data-v') ? 'n_pinned_msg' : 'n_unpinned_msg')); return;
      case 'delev': if (!window.confirm(t('ev_del_q'))) return; await adminDo(function () { return API.deleteEvent(b.getAttribute('data-e')); }, t('event_deleted')); return;
      case 'resolve': await adminDo(function () { return API.resolveReport(b.getAttribute('data-r')); }, t('resolved_msg')); return;
      default: if (window.MF_DON && window.MF_DON.act(a, b, e)) return; if (window.MF_PWA && window.MF_PWA.act(a, b, e)) return; if (window.MF_TV && window.MF_TV.act(a, b, e)) return; if (window.MF_EXTRA && window.MF_EXTRA.act(a, b, e)) return; if (window.MF_RAM && window.MF_RAM.act(a, b, e)) return; if (window.MF_VOL && window.MF_VOL.act(a, b, e)) return; if (window.MF_ACC && window.MF_ACC.act(a, b, e)) return; if (window.MF_COMM && window.MF_COMM.act(a, b, e)) return; if (window.MF_JOURNEY) window.MF_JOURNEY.act(a, b, e);
    }
  });
  async function adminDo(fn, msg) {
    try { await fn(); toast(msg); S.detail = null; await loadAdmin(); }
    catch (e) { toast(errMsg(e)); }
  }
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-act="pickmosque"]')) { S.amid = e.target.value; S.atab = 'times'; loadAdmin(); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') { S.q = e.target.value; $('tbl').innerHTML = tableHtml(); }
  });
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
    var k = f.getAttribute('data-form'), d = new FormData(f), btn = f.querySelector('button:not([type=button])');
    function val(n) { return String(d.get(n) || '').trim(); }
    if (btn) btn.disabled = true;
    try {
      if (k === 'login') {
        await API.signIn(val('email'), d.get('pw'));
        S.user = await API.getUser(); await refreshMine(); S.amid = S.my[0] && S.my[0].id; S.atab = 'times';
        toast(t('welcome')); render(); loadAdmin();
      } else if (k === 'comment') {
        var last = +ls('mf_last_comment') || 0;
        if (Date.now() - last < 60000) { toast(t('wait_minute')); return; }
        await API.submitComment(S.sel, val('name'), val('body')); ls('mf_last_comment', String(Date.now()));
        S.justPosted = true; render();
      } else if (k === 'report') {
        await API.submitReport(f.getAttribute('data-id'), val('prayer'), val('message')); pgDirty = false; askClose(); toast(t('report_thanks'));
      } else if (k === 'claim') {
        await API.submitClaim({ place_id: S.place && S.place.place_id, mosque_name: val('mosque_name'), name: val('name'), phone: val('phone'), role: val('role') });
        pgDirty = false; askClose(); if (S.mapOn) closeSheet(); else S.place = null; toast(t('claim_thanks'));
      } else if (k === 'times') {
        var rows = [];
        P.concat(['jumuah']).forEach(function (p) { var az = val(p + '_azan'), jm = val(p + '_jamat'); if (az && jm) rows.push({ prayer: p, azan: az, jamat: jm, jamat2: val(p + '_jamat2') || null, jamat3: p === 'jumuah' ? (val('jumuah_jamat3') || null) : null }); });
        var bad = rows.filter(function (r) { return toMin(r.jamat) < toMin(r.azan) || (r.jamat2 && toMin(r.jamat2) <= toMin(r.jamat)) || (r.jamat3 && (!r.jamat2 || toMin(r.jamat3) <= toMin(r.jamat2))); })[0];
        if (bad) { toast(t('time_order', { p: pn(bad.prayer) })); return; }
        // an azan before the prayer's start time is almost always a typo: warn once, save if pressed again
        var wm = byId(S.amid) || (S.my || []).filter(function (x) { return x.id === S.amid; })[0], ww = wm ? wq(wm) : null;
        var early = ww && rows.filter(function (r) { var st = ww[r.prayer === 'jumuah' ? 'dhuhr' : r.prayer]; return st && st[0] && toMin(r.azan) < toMin(st[0]) - 1; })[0];
        var wkey = JSON.stringify(rows);
        if (early && S.azWarn !== wkey) { S.azWarn = wkey; toast(pn(early.prayer) + ': ' + t('t_azan_early', { start: T12((ww[early.prayer === 'jumuah' ? 'dhuhr' : early.prayer])[0]) })); return; }
        S.azWarn = null;
        var from = val('from');
        await API.saveTimes(S.amid, rows, from);
        if (S.pendingSg && API.decideSuggestion) { try { await API.decideSuggestion(S.pendingSg, 'accepted'); } catch (x) {} S.pendingSg = null; loadAdmin(); }
        await refreshMine(); await loadList();
        toast(from === U.today() ? t('times_saved') : t('times_scheduled', { date: esc(fdate(from)) })); render();
      } else if (k === 'notice') {
        await API.addNotice(S.amid, { body_en: val('body_en'), body_ur: val('body_ur') || null, expires_on: val('expires_on') || null, pinned: d.get('pinned') === 'on' });
        S.detail = null; toast(t('n_posted')); await loadAdmin();
      } else if (k === 'event') {
        await API.addEvent(S.amid, { title_en: val('title_en'), title_ur: val('title_ur') || null, event_date: val('event_date'), event_time: val('event_time') || null, details_en: val('details_en') || null, details_ur: val('details_ur') || null });
        S.detail = null; toast(t('event_added')); await loadAdmin();
      } else if (k === 'details') {
        var fd = { name_ur: val('name_ur') || null, area_ur: val('area_ur') || null, address_en: val('address_en') || null, address_ur: val('address_ur') || null, phone: val('phone') || null };
        ['women_section', 'wudu_area', 'parking', 'wheelchair_access', 'air_conditioned'].forEach(function (x) { fd[x] = d.get(x) === 'on'; });
        await API.saveDetails(S.amid, fd); await refreshMine(); await loadList(); toast(t('details_saved')); render();
      }
    } catch (err) { toast(k === 'login' ? t('login_fail') : errMsg(err)); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  });
  // tapping outside a form no longer closes it
  $('msearch').addEventListener('submit', function (e) { e.preventDefault(); var q = $('mq').value.trim(); $('mq').blur(); if (mapsUrlIn(q)) { $('mq').value = ''; hideSug(); openMapsLink(q); return; } if (q) runSearch(q); else hideSug(); });
  $('mq').addEventListener('paste', function () { setTimeout(function () { var q = $('mq').value.trim(); if (mapsUrlIn(q)) { $('mq').value = ''; $('mq').blur(); hideSug(); openMapsLink(q); } }, 0); }); // a pasted Google Maps link opens straight away
  $('mq').addEventListener('focus', function () { S.sugOpen = true; renderSug(); });
  $('mq').addEventListener('input', function () { $('mclear').hidden = !$('mq').value; S.sugOpen = true; renderSug(); });
  $('mq').addEventListener('blur', function () { setTimeout(hideSug, 150); });
  $('msug').addEventListener('mousedown', function (e) { e.preventDefault(); });
  (function () { // the sheet follows the finger, then settles on peek / full / closed (like Google Maps)
    var sh = $('sheet'), d = null;
    sh.addEventListener('pointerdown', function (e) {
      if (!S.mode || e.button > 0) return;
      var onTop = !!e.target.closest('.grab,.sh-head');
      if (S.sheet === 'full' && !onTop) return; // in full view the content scrolls; drag from the top bar
      d = { id: e.pointerId, y: e.clientY, x: e.clientX, H: sh.clientHeight, start: S.sheet === 'full' ? 0 : sh.clientHeight - S.peekH, moved: false, last: e.clientY, lt: Date.now(), v: 0, off: null };
    });
    sh.addEventListener('pointermove', function (e) {
      if (!d || e.pointerId !== d.id) return;
      var dy = e.clientY - d.y, dx = e.clientX - d.x;
      if (!d.moved) {
        if (Math.abs(dy) < 6) return;
        if (Math.abs(dx) > Math.abs(dy)) { d = null; return; } // horizontal: let the buttons row scroll
        d.moved = true; sh.style.transition = 'none'; try { sh.setPointerCapture(e.pointerId); } catch (x) {}
      }
      var off = d.start + dy; if (off < 0) off = off / 4; // gentle resistance past the top
      sh.style.transform = 'translateY(' + off + 'px)'; d.off = off;
      var now = Date.now(); d.v = (e.clientY - d.last) / Math.max(1, now - d.lt); d.last = e.clientY; d.lt = now;
    });
    function end(e) {
      if (!d || e.pointerId !== d.id) return;
      var x = d; d = null; if (!x.moved) return;
      suppressClick = true; setTimeout(function () { suppressClick = false; }, 60);
      sh.style.transition = '';
      var peekOff = x.H - S.peekH, off = x.off == null ? x.start : x.off, v = x.v, target;
      if (v < -0.45) target = 'full';
      else if (v > 0.45) target = (x.start > 0 || off > peekOff) ? 'close' : 'peek';
      else if (off < peekOff * 0.5) target = 'full';
      else if (off > peekOff + S.peekH * 0.4) target = 'close';
      else target = 'peek';
      if (target === 'close' && S.mode === 'journey') target = 'peek';
      if (target === 'close') { S.lastOff = null; closeSheet(); return; }
      S.lastOff = off; S.sheet = target;
      sh.classList.toggle('full', target === 'full'); sh.classList.toggle('peek', target === 'peek');
      if (target === 'peek') sh.scrollTop = 0;
      renderSheet(); renderArea();
      if (target === 'peek' && S.sel) MAP.select(S.sel, true);
    }
    sh.addEventListener('pointerup', end); sh.addEventListener('pointercancel', end);
  })();
  window.addEventListener('hashchange', applyRoute);
  (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(function () { setMap(S.mapOn); render(); });
  $('locbtn').addEventListener('click', function () { locate(); });

  /* ---------- start ---------- */
  async function init() {
    // until the data and sign-in are ready, show only the loader (not the list) for whatever page is being opened
    S.booting = true;
    var r0 = readRoute(); if (r0.map) { S.view = 'home'; S.lastBase = 'map'; setMap(true); } else if (r0.view && r0.view !== 'home') S.view = r0.view; else if (r0.filter === 'saved') S.filter = 'saved';
    render();
    try { await API.init(); } catch (e) { console.error(e); S.error = true; }
    await loadList();
    try { S.user = await API.getUser(); } catch (e) { S.user = null; }
    if (S.user) { await refreshMine(); S.amid = S.my[0] && S.my[0].id; }
    if (window.MF_ACC) { try { await window.MF_ACC.load(); window.MF_ACC.checkProfile(); } catch (e) { console.error(e); } }
    if (API.onAuth && !S.error) try { API.onAuth(function (ev) { if (S.authBusy) return; /* the sign-in screen is handling it */ if ((ev === 'SIGNED_IN' && !S.user) || (ev === 'SIGNED_OUT' && S.user)) window.MF_ACC.afterSignIn().then(function () { window.MF_ACC.checkProfile(); }); }); } catch (e) { console.error(e); }
    MAP.setLang(S.lang);
    S.booting = false;
    var shared = sharedLink();
    applyRoute();
    if (shared) openMapsLink(shared.raw, shared.hint);
    if (wide.matches && S.view !== 'tv') ensureMap();
    setInterval(function () { if (S.view === 'tv') return; if (S.view === 'home' && $('tbl')) $('tbl').innerHTML = tableHtml(); else if (S.view === 'mosque') refreshTimes(); if (S.sheet !== 'full') renderMapUI(); }, 60000);
    if ('serviceWorker' in navigator && window.top === window) navigator.serviceWorker.addEventListener('message', function (e) { // a tapped notification while the app is already open
      var u = e.data && e.data.mfnav; if (!u) return;
      try { var x = new URL(u, location.href); if (x.origin !== location.origin) return; if (x.pathname === location.pathname || x.pathname === '/') { var hh = x.hash.replace(/^#/, ''); if (x.pathname !== location.pathname) history.replaceState(null, '', '/'); go(hh); } else location.href = x.href; } catch (er) {}
    });
    if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) { try { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {}); var hadSW = !!navigator.serviceWorker.controller, swReloaded = false; navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadSW && !swReloaded && S.view !== 'tv' && !document.querySelector('#auth.on, form:focus-within')) { swReloaded = true; location.reload(); } }); } catch (e) {} }
  }

  /* ---------- typing namaz times: an empty box starts at a likely time, so it only needs a small change ---------- */
  var G_OFF = { fajr: 15, dhuhr: 25, asr: 15, maghrib: 2, isha: 15, jumuah: 25 };   // azan after the start of the waqt
  var G_GAP = { fajr: 20, dhuhr: 15, asr: 15, maghrib: 5, isha: 15, jumuah: 30 };   // jamat after the azan
  var G_DEF = { fajr: '05:00', dhuhr: '12:20', asr: '15:50', maghrib: '18:10', isha: '19:25', jumuah: '12:20' }; // until the calculation is ready
  function gLoc(f) {
    if (f && f.getAttribute('data-glat')) return { id: 'g', lat: +f.getAttribute('data-glat'), lng: +f.getAttribute('data-glng'), tz: 'Asia/Kolkata' };
    var id = f && (f.getAttribute('data-gm') || f.getAttribute('data-id')), m = id && (byId(id) || S.my.filter(function (x) { return x.id === id; })[0]);
    if (m && m.lat != null) return { id: 'g' + m.id, lat: m.lat, lng: m.lng, tz: m.tz || 'Asia/Kolkata' };
    var c = C.CITY_CENTER || { lat: 12.97, lng: 77.59 }; return { id: 'gc', lat: c.lat, lng: c.lng, tz: 'Asia/Kolkata' };
  }
  function hm(min, step) { min = ((min % 1440) + 1440) % 1440; if (step > 1) min = Math.ceil(min / step) * step; return ('0' + Math.floor(min / 60) % 24).slice(-2) + ':' + ('0' + min % 60).slice(-2); }
  function timeGuess(inp) {
    var mt = /^(fajr|dhuhr|asr|maghrib|isha|jumuah)_(azan|jamat)$/.exec(inp.name || ''); if (!mt) return null;
    var k = mt[1], f = inp.form, step = k === 'maghrib' ? 1 : 5;
    var az = f && f.elements[k + '_azan'] && f.elements[k + '_azan'].value;
    if (mt[2] === 'jamat' && az) return hm(toMin(az) + G_GAP[k], step);
    var l = gLoc(f), w = window.MF_TV && window.MF_TV.waqt ? window.MF_TV.waqt(l) : null;
    var st = w && w[k] && w[k][0] ? w[k][0] : G_DEF[k];
    var azm = toMin(st) + G_OFF[k]; if (k === 'jumuah' && azm < 12 * 60 + 30) azm = 12 * 60 + 30;
    return hm(azm + (mt[2] === 'jamat' ? G_GAP[k] : 0), step);
  }
  function fillGuess(e) {
    var inp = e.target; if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'time' || inp.value) return;
    var g = timeGuess(inp); if (!g) return;
    inp.value = g; inp.classList.add('guessed'); inp.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // when the keyboard opens, bring the box being typed in into view
  document.addEventListener('focusin', function (e) {
    var el = e.target; if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.type === 'checkbox' || el.type === 'radio') return;
    setTimeout(function () { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} }, 350);
  });
  document.addEventListener('pointerdown', fillGuess, true);
  document.addEventListener('focusin', fillGuess, true);
  document.addEventListener('change', function (e) { if (e.target && e.target.classList && e.target.classList.contains('guessed')) e.target.classList.remove('guessed'); }, true);
  function timeGuessWarm(l) { if (window.MF_TV && window.MF_TV.waqt) try { window.MF_TV.waqt(l || gLoc(null)); } catch (e) {} } // loads the calculation early
  async function openAdmin(id, tab, replace) {
    try { var m = await API.getMosque(id); if (!m) return; S.my = S.my.filter(function (x) { return x.id !== id; }).concat([m]); S.amid = id; S.atab = tab || 'times'; S.adata = null; if (replace) { history.replaceState(null, '', '#admin'); applyRoute(); } else go('admin'); }
    catch (e) { toast(esc(e.message || t('err_generic'))); }
  }
  window.MF_APP = { afterLogin: function () { var r = S.afterLogin; S.afterLogin = null; if (r && S.user) openAdmin(r.id, r.tab, true); }, byCode: byCode, timeGuessWarm: timeGuessWarm, openAdmin: openAdmin, reload: async function () { try { await loadList(); if (S.user) await refreshMine(); } catch (e) {} render(); }, base: base, bySlug: bySlug, loadQR: function () { return loadQR(); }, ensureMap: function () { return ensureMap(); }, P: P, T12: T12, fdate: fdate, kmTxt: kmTxt, dist: dist, dirUrl: dirUrl, pn: pn, icon: ICON, toMin: toMin, locate: function (f) { locate(f); }, reloadSuper: function () { if (window.MF_ACC) window.MF_ACC.loadSuper(); }, state: S, t: t, esc: esc, L: L, toast: toast, byId: byId, go: function (h) { go(h); }, ago: function (ts) { return agoShort(ts); }, renderMapUI: function () { renderMapUI(); }, wide: function () { return wide.matches; },
    modal: function (h) { modal(h); }, closeModal: function () { closeModal(); }, render: function () { render(); },
    reloadAdmin: function () { return loadAdmin(); }, refreshMine: function () { return refreshMine(); },
    reloadList: async function () { await loadList(); render(); },
    reloadDetail: function () { var m = byId(S.sel); if (m) { S.detail = null; loadDetail(m); } },
    fillTimes: function (times) { // committee: put times read from a photo into the form; they still press Save
      var f = document.querySelector('form[data-xform="vtimes"]') || document.querySelector('form[data-form="times"]'); if (!f) return;
      Object.keys(times || {}).forEach(function (p) { ['azan', 'jamat', 'jamat2', 'jamat3'].forEach(function (k) { var i = f.querySelector('input[name="' + p + '_' + k + '"]'), v = times[p] && times[p][k]; if (i && v && i.value !== v) { i.value = v; i.classList.add('chg'); } }); });
      f.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } };
  init();
})();
