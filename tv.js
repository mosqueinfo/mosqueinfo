// Mosque TV screen: /tv/<mosque-slug>?lang=both|en|ur&theme=auto|light|dark&alert=5&silence=1&hijri=0&sun=1&fast=ramadan|always|off
// A full-screen, self-updating display for a TV in the mosque: live clock, Gregorian and Hijri date, today's
// azan and jamat times, the next jamat with a countdown, a full-screen countdown just before jamat,
// a scrolling line of announcements, events and Eid times, and a QR code for the times on a phone.
(function () {
  'use strict';
  var A = window.MF_APP, API = window.MF_API, D = window.MF_I18N, U = window.MF_UTIL;
  if (!A) return;
  var S = A.state, esc = A.esc;
  var T = { m: null, o: null, tick: null, slow: null, shift: null, detail: null, wake: null, qr: '', idle: null, last: '' };
  var PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var AR = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', jumuah: 'الجمعة', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };

  /* ---------------- options (from the link) ---------------- */
  var THEMES = ['auto', 'light', 'dark'], ARCHES = ['wide', 'pointed', 'square', 'round'];
  function lsg(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function opts() {
    var q = (location.hash.split('?')[1] || location.search.replace(/^\?/, '')), p = {};
    q.split('&').forEach(function (kv) { var a = kv.split('='); if (a[0]) p[decodeURIComponent(a[0])] = decodeURIComponent(a[1] || ''); });
    function n(v, d, lo, hi) { v = parseInt(v, 10); return isNaN(v) ? d : Math.max(lo, Math.min(hi, v)); }
    return {
      lang: ['en', 'ur', 'both'].indexOf(p.lang) >= 0 ? p.lang : 'both',
      theme: THEMES.indexOf(p.theme) >= 0 ? p.theme : (THEMES.indexOf(lsg('mf_tv_theme')) >= 0 ? lsg('mf_tv_theme') : 'light'), // link first, then this TV's own choice; light by default
      alert: n(p.alert, 5, 0, 15), silence: p.silence !== '0', hijri: n(p.hijri, 0, -2, 2), sun: p.sun !== '0', fast: ['ramadan', 'off'].indexOf(p.fast) >= 0 ? p.fast : 'always', arch: ARCHES.indexOf(p.arch) >= 0 ? p.arch : (ARCHES.indexOf(lsg('mf_tv_arch')) >= 0 ? lsg('mf_tv_arch') : 'wide'), home: p.home === '1'
    };
  }
  function tl(lang, k, v) { var d = D[lang] || D.en, s = d[k] != null ? d[k] : (D.en[k] != null ? D.en[k] : k); if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }
  function tx(k, v) { return T.o.lang === 'ur' ? tl('ur', k, v) : tl('en', k, v); }                 // main text
  function bothP(k, pk) { // same as both(), with the prayer name in each language
    function one(lang) { return tl(lang, k, { p: tl(lang, 'p_' + pk) }); }
    if (T.o.lang === 'both') return '<span class="tv-en">' + one('en') + '</span><span class="tv-ur" dir="rtl">' + one('ur') + '</span>';
    return '<span class="tv-' + T.o.lang + '"' + (T.o.lang === 'ur' ? ' dir="rtl"' : '') + '>' + one(T.o.lang) + '</span>';
  }
  function both(k, v) { // English with Urdu underneath (both), or one language
    if (T.o.lang === 'both') return '<span class="tv-en">' + tl('en', k, v) + '</span><span class="tv-ur" dir="rtl">' + tl('ur', k, v) + '</span>';
    return '<span class="tv-' + T.o.lang + '"' + (T.o.lang === 'ur' ? ' dir="rtl"' : '') + '>' + tl(T.o.lang, k, v) + '</span>';
  }

  /* ---------------- time in the mosque's time zone ---------------- */
  function nowIn(tz) {
    var d = new Date(), f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour12: false }).formatToParts(d), o = {};
    f.forEach(function (p) { o[p.type] = p.value; });
    var h = +o.hour % 24;
    return { d: d, iso: o.year + '-' + o.month + '-' + o.day, wd: o.weekday, h: h, mi: +o.minute, s: +o.second, sec: h * 3600 + +o.minute * 60 + +o.second };
  }
  function secOf(hm) { if (!hm) return null; var p = hm.split(':'); return +p[0] * 3600 + +p[1] * 60; }
  function t12(hm) { if (!hm) return '–'; var p = hm.split(':'), h = +p[0], ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + ':' + p[1] + '<small>' + ap + '</small>'; }
  function mmss(s) { s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60), r = s % 60; return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); }
  function mmssL(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); }
  function dur(s) { var m = Math.ceil(s / 60); if (m < 60) return tx('in_min', { n: m }); var h = Math.floor(m / 60), r = m % 60; return r ? tx('in_hm', { h: h, m: r }) : tx('in_h', { h: h }); }

  function rows(now) {
    var m = T.m, fri = now.wd === 'Fri', l = [];
    PR.forEach(function (k) {
      var x = m.times[k] || {};
      if (k === 'dhuhr' && fri && m.times.jumuah && m.times.jumuah.jamat) x = m.times.jumuah;
      l.push({ k: k === 'dhuhr' && fri && m.times.jumuah && m.times.jumuah.jamat ? 'jumuah' : k, azan: x.azan, jamat: x.jamat, jamat2: x.jamat2, jamat3: x.jamat3 });
    });
    return l;
  }
  function hmOf(d) { return new Intl.DateTimeFormat('en-GB', { timeZone: T.m.tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(/^24/, '00'); }
  function addM(hm, m) { if (!hm) return null; var x = (secOf(hm) / 60 + m + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
  function calc(now) { // astronomical times at the mosque (Karachi method, Hanafi Asr) for the Today panel
    if (!window.adhan) return null;
    if (T.calc && T.calc.iso === now.iso) return T.calc;
    try {
      var a = window.adhan, p = a.CalculationMethod.Karachi(); p.madhab = a.Madhab.Hanafi;
      var pt = new a.PrayerTimes(new a.Coordinates(T.m.lat, T.m.lng), new Date(now.iso + 'T12:00:00'), p);
      var sun = { fajr: hmOf(pt.fajr), sunrise: hmOf(pt.sunrise), noon: hmOf(pt.dhuhr), sunset: hmOf(pt.maghrib) };
      sun.iso = now.iso; T.calc = sun; return sun;
    } catch (e) { return null; }
  }
  function sunrise(now) { var c = calc(now); return c ? c.sunrise : null; }
  function ramadan(now) {
    try { var d = new Date(now.iso + 'T12:00:00'); d.setDate(d.getDate() + T.o.hijri); return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric' }).format(d) === '9'; } catch (e) { return false; }
  }
  function ramDay(now) { try { var d = new Date(now.iso + 'T12:00:00'); d.setDate(d.getDate() + T.o.hijri); return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric' }).format(d); } catch (e) { return ''; } }
  function extra(now, l) { // rows of the Today panel
    var c = calc(now); if (!c) return null;
    var mg = l[3] || {}, is = l[4] || {}, ram = ramadan(now), fast = T.o.fast === 'always' || (T.o.fast === 'ramadan' && ram);
    var mk = [['tv_mk_rise', c.sunrise, addM(c.sunrise, 20)], ['tv_mk_zawal', addM(c.noon, -10), c.noon], ['tv_mk_set', addM(c.sunset, -20), c.sunset]];
    var inMk = -1; mk.forEach(function (w, i) { var a = secOf(w[1]), b = secOf(w[2]); if (now.sec >= a && now.sec < b) inMk = i; });
    var j = T.m.times.jumuah || {};
    var rows = [];
    rows.push({ k: 'tv_sunrise', t: c.sunrise, icon: 'rise' });
    rows.push({ k: 'tv_ishraq', t: addM(c.sunrise, 20), from: true, icon: 'sun' });
    if (j.jamat) rows.push({ k: 'p_jumuah', t: j.jamat, more: [j.jamat2, j.jamat3].filter(Boolean), azan: j.azan, today: now.wd === 'Fri', icon: 'mosque' });
    rows.push({ k: 'tv_sunset', t: c.sunset, icon: 'set' });
    var tw = window.MF_RAM && window.MF_RAM.tvRow(T.m); if (tw) rows.push({ k: 'tv_taraweeh', t: tw.taraweeh, icon: 'moon' });
    rows.push({ k: 'tv_awwabin', t: mg.jamat && secOf(addM(mg.jamat, 10)) > secOf(c.sunset) ? addM(mg.jamat, 10) : addM(c.sunset, 10), until: is.azan || null, icon: 'star' });
    return { c: c, rows: rows, mk: mk, inMk: inMk, ram: fast, isRam: ram, day: ram ? ramDay(now) : '', sehri: c.fajr, iftar: c.sunset };
  }
  function state(now) {
    var l = rows(now), next = null, live = null, azanNow = null;
    l.forEach(function (x, i) {
      var js = secOf(x.jamat), as = secOf(x.azan);
      if (js != null && js > now.sec && !next) next = { i: i, x: x, s: js - now.sec, tom: false };
      if (js != null && now.sec >= js && now.sec - js < 12 * 60) live = x;                          // jamat in progress (about 12 min)
      if (as != null && now.sec >= as && now.sec - as < 3 * 60 && (js == null || now.sec < js)) azanNow = x;
    });
    if (!next && l[0].jamat) next = { i: 0, x: l[0], s: 86400 - now.sec + secOf(l[0].jamat), tom: true };
    var alert = next && T.o.alert && !next.tom && next.s <= T.o.alert * 60 ? next : null;
    return { l: l, next: next, live: live, azanNow: azanNow, alert: alert };
  }

  /* ---------------- dates ---------------- */
  function greg(now) { return new Date(now.iso + 'T12:00:00').toLocaleDateString(T.o.lang === 'ur' ? 'ur-u-nu-latn' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
  function hijri(now, lang) {
    try {
      var d = new Date(now.iso + 'T12:00:00'); d.setDate(d.getDate() + T.o.hijri);
      return new Intl.DateTimeFormat((lang === 'ur' ? 'ur' : 'en') + '-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d).replace(/\s*AH$/, '').replace(/\s*ہجری$/, '') + (lang === 'ur' ? ' ہجری' : ' AH');
    } catch (e) { return ''; }
  }

  /* ---------------- the scrolling line ---------------- */
  function sd(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString(T.o.lang === 'ur' ? 'ur-u-nu-latn' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return iso; } }
  function lv(o) { return o ? (T.o.lang === 'ur' ? (o.ur || o.en) : (o.en || o.ur)) || '' : ''; }
  function tickerItems(now) {
    var out = [], d = T.detail || {}, m = T.m;
    (d.announcements || []).forEach(function (a) { var s = lv(a.body); if (s) out.push('📢 ' + esc(s)); });
    (m.eid || []).forEach(function (e) {
      var days = Math.round((new Date(e.date) - new Date(now.iso)) / 864e5); if (days < 0 || days > 30) return;
      out.push('☾ ' + tx(e.kind === 'eid_fitr' ? 'eid_fitr' : 'eid_adha') + ' · ' + esc(sd(e.date)) + ': ' + e.jamats.map(function (j) { return t12(j).replace(/<\/?small>/g, ' ').trim(); }).join(', ') + (e.place ? ' · ' + esc(e.place) : ''));
    });
    if (window.MF_RAM) window.MF_RAM.tickerItems(m).forEach(function (s) { out.push(s); });
    (m.upcoming || []).forEach(function (u) { out.push('🕒 ' + tx('tv_change', { date: esc(sd(u.from)), p: tx('p_' + u.prayer), time: t12(u.jamat).replace(/<\/?small>/g, ' ').trim() })); });
    (d.events || []).slice(0, 4).forEach(function (e) { out.push('📅 ' + esc(lv(e.title)) + ' · ' + esc(sd(e.date)) + (e.time ? ' ' + t12(e.time).replace(/<\/?small>/g, ' ').trim() : '')); });
    return out;
  }

  /* ---------------- drawing ---------------- */
  function themeNow(now, l, sr) { // automatic: dark from Maghrib azan until sunrise
    if (T.o.theme !== 'auto') return T.o.theme;
    var mg = secOf((l[3] && l[3].azan) || (l[3] && l[3].jamat)), up = secOf(sr) || secOf(l[0] && l[0].jamat) || 6 * 3600;
    return mg != null && (now.sec >= mg || now.sec < up) ? 'dark' : 'light';
  }
  function view() {
    if (!T.m) return '<div class="tv"><div class="mload" role="status" aria-label="' + esc(tx('loading')) + '"><span class="moonld"></span></div></div>';
    var now = nowIn(T.m.tz), st = state(now), sr = sunrise(now), o = T.o, th = themeNow(now, st.l, sr);
    var exk0 = o.sun ? extra(now, st.l) : null; T.last = JSON.stringify([st.next && st.next.i, st.next && st.next.tom, !!st.alert, st.live && st.live.k, st.azanNow && st.azanNow.k, now.iso, sr, th, exk0 && exk0.inMk]);
    var nm = o.lang === 'ur' && T.m.name.ur ? T.m.name.ur : T.m.name.en;
    var h = '<div class="tv tva tva-' + (th === 'green' || th === 'black' ? 'dark tva-' + th : th) + ' tva-s-wide tva-st-' + o.arch + (o.lang === 'ur' ? ' tv-rtl' : '') + '" id="tvroot"><div class="tva-band" aria-hidden="true"></div>';
    // header
    h += '<header class="tva-head"><div class="tva-name"><div class="tva-mn"' + (o.lang === 'ur' ? ' dir="rtl"' : '') + '>' + esc(nm) + '</div>' +
      (o.lang === 'both' && T.m.name.ur ? '<div class="tva-mnu" dir="rtl">' + esc(T.m.name.ur) + '</div>' : '<div class="tva-area">' + esc(A.L(T.m.area) || '') + '</div>') + '</div>' +
      '<div class="tva-clock"><span id="tvclk"></span><span class="tva-ss"><span id="tvsec"></span><span id="tvap"></span></span></div>' +
      '<div class="tva-dates"><div class="tva-g">' + esc(greg(now)) + '</div><div class="tva-h">' + esc(hijri(now, o.lang === 'ur' ? 'ur' : 'en')) + '</div>' +
      (o.lang === 'both' ? '<div class="tva-hu" dir="rtl">' + esc(hijri(now, 'ur')) + '</div>' : '') + '</div></header>';
    // five prayer arches, and the Today panel beside them
    var ex = o.sun ? extra(now, st.l) : null;
    h += '<main class="tva-main' + (ex ? '' : ' tva-nopanel') + '"><div class="tva-row">' + st.l.map(function (x) {
      var isNext = st.next && !st.next.tom && x === st.l[st.next.i], isTom = st.next && st.next.tom && x === st.l[0], isLive = st.live === x;
      var c = '<section class="ar' + (isNext ? ' on' : '') + (isTom ? ' tom' : '') + (isLive ? ' live' : '') + '"><div class="ar-in">';
      c += isNext ? '<div class="ar-tag">' + esc(tx('tv_next')) + '</div>' : isTom ? '<div class="ar-tag ar-tag2">' + esc(tx('tomorrow')) + '</div>' : '<div class="ar-tag ar-blank"></div>';
      c += '<div class="ar-n">' + both('p_' + x.k) + '</div>' + (o.lang === 'en' ? '<div class="ar-ar" dir="rtl" lang="ar">' + AR[x.k] + '</div>' : '');
      c += '<div class="ar-rule"><i></i></div>';
      c += '<div class="ar-a"><span class="ar-lab">' + esc(tx('azan')) + '</span> ' + t12(x.azan) + '</div>';
      c += '<div class="ar-lab ar-jl">' + esc(tx('jamat')) + '</div><div class="ar-j">' + t12(x.jamat) + '</div>';
      c += '<div class="ar-x">' + (x.jamat2 ? esc(tx('jamat2')) + ' ' + t12(x.jamat2) : '') + (x.jamat3 ? '<br>' + esc(tx('jamat3')) + ' ' + t12(x.jamat3) : '') + '</div>';
      if (isNext || isTom) c += '<div class="ar-cd" id="tvcd"></div>';
      return c + '</div></section>';
    }).join('') + '</div>';
    if (ex) {
      var I = { moon: 'M12 3a7 7 0 1 0 9 9 7.5 7.5 0 0 1-9-9z', rise: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4M5 9l2 2M19 9l-2 2', sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4', set: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 12V8M9 10l3 3 3-3', star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z', mosque: 'M12 3c-.6 2-5 3.7-5 8h10c0-4.3-4.4-6-5-8zM4 12h16v8h-5v-3a3 3 0 0 0-6 0v3H4z' };
      function ic(n) { return '<svg class="tp-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[n] + '"/></svg>'; }
      h += '<aside class="tva-panel"><div class="tp-head">' + both('tv_today') + '</div>';
      if (ex.ram) h += '<div class="tp-ram"><div class="tp-rt"><svg class="tp-cres" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.2A9 9 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2z"/></svg><span>' + (ex.isRam ? esc(tx('tv_ramadan')) + ' · ' + esc(tx('tv_ram_day', { n: ex.day })) : esc(tx('tv_fasting'))) + '</span></div><div class="tp-rr"><div><span class="tp-rl">' + both('tv_sehri') + '</span><b>' + t12(ex.sehri) + '</b></div><div class="tp-if"><span class="tp-rl">' + both('tv_iftar') + '</span><b>' + t12(ex.iftar) + '</b></div></div><div class="tp-rc" id="tvfast"></div></div>';
      h += '<div class="tp-list">' + ex.rows.map(function (r) {
        // every item has the same lines (icon, name, time, note) so the times sit on one line across the strip
        var sub = '';
        if (r.from) sub = esc(tx('tv_onwards'));
        if (r.until) sub = esc(tx('tv_until')) + ' ' + t12(r.until);
        if (r.k === 'p_jumuah') sub = (r.azan ? esc(tx('azan')) + ' ' + t12(r.azan) : '') + (r.more.length ? (r.azan ? ' · ' : '') + r.more.map(t12).join(', ') : '');
        return '<div class="tp-row' + (r.today ? ' tp-hi' : '') + '">' + ic(r.icon) + '<div class="tp-l"><div class="tp-n">' + both(r.k) + '</div></div><div class="tp-t">' + t12(r.t) + '</div><div class="tp-s">' + (sub || '&nbsp;') + '</div></div>';
      }).join('') + '</div>';
      h += '<div class="tp-mk' + (ex.inMk >= 0 ? ' now' : '') + '"><div class="tp-mkh">' + (ex.inMk >= 0 ? esc(tx('tv_now_makruh')) : esc(tx('tv_makruh'))) + '</div>' +
        ex.mk.map(function (w, i) { return '<div class="tp-mkr' + (i === ex.inMk ? ' on' : '') + '"><span>' + esc(tx(w[0])) + '</span><span>' + t12(w[1]).replace(/<small>.*?<\/small>/, '') + '–' + t12(w[2]) + '</span></div>'; }).join('') + '</div>';
      h += '</aside>';
    }
    h += '</main>';
    // footer
    var items = tickerItems(now);
    if (!navigator.onLine || S.offline) items.unshift('⚠ ' + esc(tx('tv_offline')));
    h += '<footer class="tva-foot' + (o.home ? ' tva-foot-home' : '') + '"><div class="tva-tick">' + (items.length ? '<div class="tv-tr" style="--dur:' + Math.max(25, items.join(' ').length / 6) + 's"><span>' + items.join('<i>✦</i>') + '</span><span aria-hidden="true">' + items.join('<i>✦</i>') + '</span></div>' : '<div class="tv-quiet">' + esc(tx('tv_scan')) + '</div>') + '</div>' +
      (o.home ? '<div class="tva-qr tva-qr0">' + ZZ + '</div>' : '<div class="tva-qr"><div class="tva-qrc" id="tvqr">' + T.qr + '</div><span>' + esc(tx('tv_scan')) + ZZ + '</span></div>') + '</footer><div class="tva-band tva-band-b" aria-hidden="true"></div>';
    // popups: the whole screen blurs and a card appears in the middle
    function pop(cls, inner) { return '<div class="tva-over ' + cls + '"><div class="tva-pop"><div class="tva-mi">' + inner + '</div></div></div>'; }
    var sil = o.silence ? '<div class="tva-sil">' + both('tv_silence') + '</div>' : '';
    if (st.alert) h += pop('tva-alert', '<div class="tva-kick">' + esc(tx('jamat')) + '</div><div class="tva-op">' + bothP('tv_jamat_of', st.alert.x.k) + '</div><div class="tva-big" id="tvbig"></div>' + sil);
    else if (st.live) h += pop('tva-prog', '<div class="tva-kick">' + both('p_' + st.live.k) + '</div><div class="tva-op">' + both('tv_progress') + '</div><div class="tva-big tva-dim" id="tvclk2"></div>' + sil);
    else if (st.azanNow) h += pop('tva-azanp', '<div class="tva-kick">' + esc(tx('azan')) + '</div><div class="tva-op tva-opbig">' + bothP('tv_azan_now', st.azanNow.k) + '</div><div class="ar-rule tva-rule"><i></i></div><div class="tva-sub">' + bothP('tv_jamat_at', st.azanNow.k).replace(/\{t\}/g, t12(st.azanNow.jamat)) + '</div><div class="tva-mid" id="tvazcd"></div>');
    h += panel(o) + '</div>';
    setTimeout(fit, 0);
    setTimeout(tick, 0);
    return h;
  }
  var ZZ = '<img class="tva-zz" src="icons/zeoez.svg" alt="zeoez">';
  var SWC = { light: '#efe7d6', auto: 'linear-gradient(135deg,#efe7d6 50%,#0a1120 50%)', dark: '#0a1120', green: '#0b3f20', black: '#000' };
  var SHP = { // outlines of the four card shapes, drawn on the TV's style buttons
    wide: 'M3 54V24A19 19 0 0 1 41 24V54Z',
    pointed: 'M3 54V26C3 15 12 8 22 2C32 8 41 15 41 26V54Z',
    square: 'M3 4H41V54H3Z',
    round: 'M14 3H30A11 11 0 0 1 41 14V43A11 11 0 0 1 30 54H14A11 11 0 0 1 3 43V14A11 11 0 0 1 14 3Z'
  };
  function panel(o) { // shown on a tap, mouse move or any remote key: colours, arch style, full screen
    var at = A.t, b = function (k, v, inner, cls) { return '<button type="button" class="tvo-b ' + (cls || '') + (o[k] === v ? ' on' : '') + '" data-act="tvset" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (o[k] === v) + '">' + inner + '</button>'; };
    return '<div class="tvo" role="toolbar" aria-label="' + esc(at('tvl_title')) + '">' +
      (o.home ? '<button type="button" class="tvo-b tvo-x" data-act="tvback">‹ ' + esc(at('back')) + '</button>' : '') +
      '<div class="tvo-g"><span class="tvo-l">' + esc(at('tvl_btn')) + '</span><div class="tvo-r">' + THEMES.map(function (k) { return b('theme', k, '<i style="background:' + SWC[k] + '"></i><span>' + esc(at('tvl_' + k)) + '</span>', 'tvo-sw'); }).join('') + '</div></div>' +
      '<div class="tvo-g"><span class="tvo-l">' + esc(at('tv_style')) + '</span><div class="tvo-r">' + ARCHES.map(function (k) { return b('arch', k, '<svg viewBox="0 0 44 56" aria-hidden="true"><path d="' + SHP[k] + '"/></svg><span>' + esc(at('tv_st_' + k)) + '</span>', 'tvo-ar'); }).join('') + '</div></div>' +
      '<div class="tvo-g tvo-gfs"><button type="button" class="tvo-b tvo-fs" data-act="tvfull">⛶ <span>' + esc(tx('tv_full')) + '</span></button></div></div>';
  }
  function showPanel(ms) { if (S.view !== 'tv') return; document.body.classList.add('tv-ptr'); clearTimeout(T.idle); T.idle = setTimeout(function () { if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.tvo')) { showPanel(ms); return; } document.body.classList.remove('tv-ptr'); }, ms || 6000); }
  document.addEventListener('keydown', function (e) { // TV remote: any key shows the options; OK on the screen moves into them
    if (S.view !== 'tv') return;
    var inP = document.activeElement && document.activeElement.closest && document.activeElement.closest('.tvo');
    if (!document.body.classList.contains('tv-ptr') || !inP) { var f = document.querySelector('.tvo .tvo-b.on') || document.querySelector('.tvo .tvo-b'); if (f && (e.key === 'Enter' || /^Arrow/.test(e.key))) { e.preventDefault(); f.focus(); } }
    else if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) { // move between the buttons with the arrows
      var bs = [].slice.call(document.querySelectorAll('.tvo .tvo-b')), i = bs.indexOf(document.activeElement), rtl = document.documentElement.dir === 'rtl';
      var step = (e.key === 'ArrowRight' || e.key === 'ArrowDown') !== rtl ? 1 : -1; var n = bs[(i + step + bs.length) % bs.length]; if (n) { e.preventDefault(); n.focus(); }
    }
    showPanel(8000);
  });
  function fit() { // keep clear of the notch and home bar; on screens wider than 16:9 (a phone held sideways) keep the TV layout at 16:9 and centre it
    var r = document.getElementById('tvroot'); if (!r) return;
    var ins = window.MF_PWA ? window.MF_PWA.insets() : { t: 0, r: 0, b: 0, l: 0 };
    var w = window.innerWidth, hh = window.innerHeight, aw = w - ins.l - ins.r, ah = hh - ins.t - ins.b;
    var z = Math.min(aw / w, aw / ah > 16 / 9 ? ah * 16 / 9 / w : 1);
    var bg = getComputedStyle(r).backgroundColor;
    if (z < 0.999 || ins.t || ins.b) {
      r.style.zoom = z; r.style.right = 'auto'; r.style.bottom = 'auto'; r.style.width = '100vw';
      r.style.height = (ah / z) + 'px'; r.style.top = (ins.t / z) + 'px'; r.style.left = ((ins.l + (aw - w * z) / 2) / z) + 'px';
      r.classList.add('tv-fit'); document.documentElement.style.background = bg;
    } else if (r.classList.contains('tv-fit')) { r.style.zoom = ''; r.style.right = r.style.bottom = r.style.width = r.style.height = r.style.left = r.style.top = ''; r.classList.remove('tv-fit'); document.documentElement.style.background = ''; }
    var mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = bg; // status bar matches the screen
  }
  window.addEventListener('resize', function () { if (S.view === 'tv') fit(); });
  document.addEventListener('touchstart', function () { // a tap shows the Back and Full screen buttons for a few seconds
    showPanel(6000);
  }, { passive: true });
  function tick() {
    if (!T.m || S.view !== 'tv') return;
    var now = nowIn(T.m.tz), st = state(now);
    var sr = sunrise(now), exk = T.o.sun ? extra(now, st.l) : null, key = JSON.stringify([st.next && st.next.i, st.next && st.next.tom, !!st.alert, st.live && st.live.k, st.azanNow && st.azanNow.k, now.iso, sr, themeNow(now, st.l, sr), exk && exk.inMk]);
    if (key !== T.last) { A.render(); return; }                               // something changed: redraw everything
    var hh = now.h % 12 || 12, clk = hh + ':' + String(now.mi).padStart(2, '0');
    var e = document.getElementById('tvclk'); if (e) e.textContent = clk;
    e = document.getElementById('tvsec'); if (e) e.textContent = String(now.s).padStart(2, '0');
    e = document.getElementById('tvap'); if (e) e.textContent = now.h >= 12 ? 'PM' : 'AM';
    e = document.getElementById('tvclk2'); if (e) e.textContent = clk;
    e = document.getElementById('tvcd'); if (e && st.next) e.textContent = st.next.s <= 3600 ? mmss(st.next.s) : dur(st.next.s);
    e = document.getElementById('tvbig'); if (e && st.alert) e.textContent = mmss(st.alert.s);
    e = document.getElementById('tvazcd'); if (e && st.azanNow) { var js = secOf(st.azanNow.jamat) - now.sec; e.textContent = js > 0 ? mmss(js) : ''; }
    e = document.getElementById('tvfast'); if (e && exk) { var ss = secOf(exk.sehri), is2 = secOf(exk.iftar); e.textContent = now.sec < ss ? tx('tv_sehri_in', { t: mmssL(ss - now.sec) }) : now.sec < is2 ? tx('tv_iftar_in', { t: mmssL(is2 - now.sec) }) : ''; }
  }

  /* ---------------- start / stop ---------------- */
  function loadAdhan() { if (window.adhan || !T.o.sun) return; var s = document.createElement('script'); s.src = 'lib/adhan.umd.min.js'; s.onload = function () { if (S.view === 'tv') A.render(); }; document.head.appendChild(s); }
  function makeQR() {
    var url = A.base() + '/m/' + T.m.slug;
    A.loadQR().then(function () { var q = window.qrcode(0, 'M'); q.addData(url); q.make(); T.qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); var e = document.getElementById('tvqr'); if (e) e.innerHTML = T.qr; }).catch(function () {});
  }
  async function refresh() { // new times, announcements and events, every 15 minutes
    T.lastRef = Date.now();
    try { var d = await API.detail(T.m.id); T.detail = d; } catch (e) {}
    try { await A.reloadList(); var m = A.byId(T.m.id); if (m) T.m = m; } catch (e) {}
    if (S.view === 'tv') A.render();
  }
  async function keepAwake() { // stop the screen sleeping: the Wake Lock API where the browser has it, otherwise a tiny silent video playing in a loop
    if (window.top !== window || document.visibilityState !== 'visible') return;
    try { if ('wakeLock' in navigator && !T.wake) { T.wake = await navigator.wakeLock.request('screen'); T.wake.addEventListener('release', function () { T.wake = null; if (S.view === 'tv') setTimeout(keepAwake, 1000); }); return; } if (T.wake) return; } catch (e) {}
    try {
      if (T.vid) { T.vid.play().catch(function () {}); return; }
      var c = document.createElement('canvas'); c.width = c.height = 2; var x = c.getContext('2d');
      if (!c.captureStream) return;
      var v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
      v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:.01;bottom:0;left:0;pointer-events:none';
      v.srcObject = c.captureStream(1); document.body.appendChild(v); T.vid = v;
      T.vdraw = setInterval(function () { x.fillStyle = Date.now() % 2 ? '#000' : '#010101'; x.fillRect(0, 0, 2, 2); }, 1000);
      v.play().catch(function () {});
    } catch (e) {}
  }
  function start(m) {
    var same = T.m && T.m.id === m.id;
    T.m = m; T.o = opts();
    if (same && T.tick) return;
    stop(true);
    T.tick = setInterval(tick, 1000);
    T.slow = setInterval(refresh, 15 * 60000);
    T.shift = setInterval(function () { var r = document.getElementById('tvroot'); if (r) r.style.transform = 'translate(' + (Math.round(Math.random() * 8) - 4) + 'px,' + (Math.round(Math.random() * 8) - 4) + 'px)'; }, 3 * 60000); // avoids screen burn-in
    API.detail(m.id).then(function (d) { T.detail = d; if (S.view === 'tv') A.render(); }, function () {});
    loadAdhan(); makeQR(); keepAwake();
  }
  function stop(keep) {
    clearInterval(T.tick); clearInterval(T.slow); clearInterval(T.shift); T.tick = T.slow = T.shift = null;
    if (T.wake) { var wk = T.wake; T.wake = null; try { wk.release(); } catch (e) {} }
    if (T.vid) { clearInterval(T.vdraw); try { T.vid.pause(); T.vid.remove(); } catch (e) {} T.vid = null; }
    if (!keep) document.body.classList.remove('tvmode');
    if (!keep) { document.documentElement.style.background = ''; var mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = '#ffffff'; }
  }
  // TV switched off at night and on again before Fajr (or the internet comes back): fetch fresh times straight away,
  // redraw for the new day and keep the screen awake again
  function wake() { if (S.view !== 'tv' || !T.m) return; keepAwake(); T.last = null; A.render(); if (!T.lastRef || Date.now() - T.lastRef > 60000) refresh(); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') wake(); });
  window.addEventListener('online', wake);
  window.addEventListener('pageshow', function (e) { if (e.persisted) wake(); });
  (function () { var lastBeat = Date.now(); setInterval(function () { var n = Date.now(); if (n - lastBeat > 120000) wake(); lastBeat = n; }, 30000); })(); // the TV slept (timers paused)
  document.addEventListener('mousemove', function () { // show the cursor and Full screen button briefly
    showPanel(5000);
  });

  /* ---------------- committee: settings and link ---------------- */
  function tvLink(m, f) {
    var q = [];
    if (f.lang !== 'both') q.push('lang=' + f.lang); if (f.theme !== 'light') q.push('theme=' + f.theme);
    if (+f.alert !== 5) q.push('alert=' + f.alert); if (!f.silence) q.push('silence=0'); if (+f.hijri) q.push('hijri=' + f.hijri); if (!f.sun) q.push('sun=0'); if (f.fast && f.fast !== 'always') q.push('fast=' + f.fast); if (f.arch && f.arch !== 'wide') q.push('arch=' + f.arch);
    return A.base() + '/tv/' + m.slug + (q.length ? '?' + q.join('&') : '');
  }
  function formVals(fm) { var d = new FormData(fm); return { lang: d.get('lang'), theme: d.get('theme'), alert: d.get('alert'), silence: d.get('silence') === 'on', hijri: d.get('hijri'), sun: d.get('sun') === 'on', fast: d.get('fast'), arch: d.get('arch') }; }
  function adminCard(m) {
    var t = A.t, sel = function (n, list, v) { return '<select name="' + n + '">' + list.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; };
    var f = { lang: 'both', theme: 'light', alert: 5, silence: true, hijri: 0, sun: true, fast: 'always', arch: 'wide' };
    return '<div class="sec"><h3 class="h3">📺 ' + t('tv_title') + '</h3><p class="hint" style="margin-top:0">' + t('tv_b') + '</p><form class="f tvform" data-tvform="' + m.id + '">' +
      '<div class="two"><label>' + t('tv_lang') + sel('lang', [['both', t('tv_lang_both')], ['en', 'English'], ['ur', 'اردو']], f.lang) + '</label>' +
      '<label>' + t('tv_theme') + sel('theme', [['auto', t('tvl_auto')], ['light', t('tvl_light')], ['dark', t('tvl_dark')]], f.theme) + '</label></div>' +
      '<div class="two"><label>' + t('tv_alert') + sel('alert', [[0, t('tv_alert_off')], [3, t('tv_alert_n', { n: 3 })], [5, t('tv_alert_n', { n: 5 })], [10, t('tv_alert_n', { n: 10 })]], f.alert) + '</label>' +
      '<label>' + t('tv_hijri') + sel('hijri', [[-2, '−2'], [-1, '−1'], [0, '0'], [1, '+1'], [2, '+2']], f.hijri) + '</label></div>' +
      '<label>' + t('tv_style') + sel('arch', [['wide', t('tv_st_wide')], ['framed', t('tv_st_framed')], ['niche', t('tv_st_niche')]], f.arch) + '</label>' +
      '<label>' + t('tv_fast') + sel('fast', [['always', t('tv_fast_always')], ['ramadan', t('tv_fast_ramadan')], ['off', t('tv_fast_off')]], f.fast) + '</label>' +
      '<label class="cb"><input type="checkbox" name="silence" checked> ' + t('tv_silence_opt') + '</label><label class="cb"><input type="checkbox" name="sun" checked> ' + t('tv_sun_opt') + '</label>' +
      '<div class="tvlink" id="tvlink-' + m.id + '">' + esc(tvLink(m, f)) + '</div>' +
      '<div class="row"><button type="button" class="btn g" data-act="tvopen" data-id="' + m.id + '">' + t('tv_open') + '</button><button type="button" class="btn o" data-act="tvcopy" data-id="' + m.id + '">' + t('tv_copy') + '</button></div>' +
      '<p class="hint">' + t('tv_how') + '</p></form></div>';
  }
  function linkFor(id) { var fm = document.querySelector('[data-tvform="' + id + '"]'), m = A.byId(id); return fm && m ? tvLink(m, formVals(fm)) : ''; }
  document.addEventListener('change', function (e) {
    var fm = e.target.closest && e.target.closest('[data-tvform]'); if (!fm) return;
    var id = fm.getAttribute('data-tvform'), el = document.getElementById('tvlink-' + id); if (el) el.textContent = linkFor(id);
  });
  function act(a, b) {
    var id = b.getAttribute('data-id');
    switch (a) {
      case 'tvfull': { var el = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch (e) {} keepAwake(); return true; }
      case 'tvset': { // a colour or arch picked on the TV itself: remembered on this TV
        var sk = b.getAttribute('data-k'), sv = b.getAttribute('data-v'); T.o[sk] = sv; lss('mf_tv_' + sk, sv);
        var rx = new RegExp('([?&])' + sk + '=[^&]*&?'); if (rx.test(location.hash)) history.replaceState(null, '', location.hash.replace(rx, '$1').replace(/[?&]$/, ''));
        A.render(); showPanel(8000); var nb = document.querySelector('.tvo [data-k="' + sk + '"][data-v="' + sv + '"]'); if (nb) nb.focus(); return true; }
      case 'tvback': { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} A.go('saved'); return true; }
      case 'hcfull': { var hm = A.byId(id); if (!hm) return true; A.go('tv-' + hm.slug + '?home=1'); var de = document.documentElement; try { (de.requestFullscreen || de.webkitRequestFullscreen).call(de); } catch (e) {} return true; }
      case 'hcpick': pickHome(); return true;
      case 'hcchoose': setHome(id); A.closeModal(); A.render(); A.toast(A.t('hc_set_done')); return true;
      case 'hcset': { if (homeId() === id) return true; setHome(id); A.closeModal(); A.render(); A.toast(A.t('hc_set_done')); return true; }
      case 'hctv': { var tm = A.byId(id); if (tm) showOnTv(tm); return true; }
      case 'tvlook': { // update the picked button, the link and the preview in place (no jump to the top)
        var lk = look(), k = b.getAttribute('data-k'); lk[k] = b.getAttribute('data-v'); lss('mf_tv_look', JSON.stringify(lk)); var lm = A.byId(id); if (!lm) return true;
        [].forEach.call(document.querySelectorAll('[data-act="tvlook"][data-k="' + k + '"]'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        var nl = shareLink(lm), a2 = document.querySelector('a.tvurl-l'); if (a2) { a2.href = nl; a2.innerHTML = urlHtml(nl); }
        var fr = document.querySelector('.tvprev iframe'); if (fr) { fr.src = prevSrc(lm, lk); fitPrev(); } else showOnTv(lm);
        return true; }
      case 'hccopy': { var hl = shareLink(A.byId(id)); try { navigator.clipboard.writeText(hl).then(function () { A.toast(A.t('tv_copied')); }, function () { A.toast(esc(hl)); }); } catch (e) { A.toast(esc(hl)); } return true; }
      case 'hcshare': { var sm = A.byId(id); try { navigator.share({ title: A.L(sm.name), url: shareLink(sm) }); } catch (e) {} return true; }
      case 'tvopen': { var u = linkFor(id), m = A.byId(id); if (!m) return true; var q = u.split('?')[1]; A.go('tv-' + m.slug + (q ? '?' + q : '')); return true; }
      case 'tvcopy': { var l = linkFor(id); try { navigator.clipboard.writeText(l).then(function () { A.toast(A.t('tv_copied')); }, function () { A.toast(esc(l)); }); } catch (e) { A.toast(esc(l)); } return true; }
    }
    return false;
  }

  /* ---------------- the same times on phones: map card and mosque page ---------------- */
  var dayCache = {}, adhanAsked = false;
  function phoneTimes(m) {
    if (!window.adhan) { if (!adhanAsked) { adhanAsked = true; var sc = document.createElement('script'); sc.src = 'lib/adhan.umd.min.js'; sc.onload = function () { A.render(); }; document.head.appendChild(sc); } return null; }
    var now = nowIn(m.tz), st = (window.MF_SETTINGS && window.MF_SETTINGS()) || {}, key = m.id + now.iso + (st.method || '');
    if (dayCache[key]) return { now: now, d: dayCache[key] };
    try {
      var a = window.adhan, p = (a.CalculationMethod[st.method] || a.CalculationMethod.Karachi)(); p.madhab = st.asr === 'shafi' ? a.Madhab.Shafi : a.Madhab.Hanafi;
      var pt = new a.PrayerTimes(new a.Coordinates(m.lat, m.lng), new Date(now.iso + 'T12:00:00'), p);
      var f = function (d) { return new Intl.DateTimeFormat('en-GB', { timeZone: m.tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(/^24/, '00'); };
      var c = { fajr: f(pt.fajr), sunrise: f(pt.sunrise), noon: f(pt.dhuhr), sunset: f(pt.maghrib) };
      // when each namaz may be prayed: start of its waqt and when it ends (Isha runs until the next Fajr)
      var nx = new a.PrayerTimes(new a.Coordinates(m.lat, m.lng), new Date(new Date(now.iso + 'T12:00:00').getTime() + 864e5), p);
      c.waqt = { fajr: [f(pt.fajr), f(pt.sunrise)], dhuhr: [f(pt.dhuhr), f(pt.asr)], asr: [f(pt.asr), f(pt.maghrib)], maghrib: [f(pt.maghrib), f(pt.isha)], isha: [f(pt.isha), f(nx.fajr)] };
      c.waqt.jumuah = c.waqt.dhuhr;
      try { var hd = new Date(now.iso + 'T12:00:00'); c.ram = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric' }).format(hd) === '9'; c.day = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric' }).format(hd); } catch (e) {}
      dayCache[key] = c; return { now: now, d: c };
    } catch (e) { return null; }
  }
  function ph12(hm) { return A.T12(hm); }
  function phDur(s) { var t = A.t, m = Math.ceil(s / 60); if (m < 60) return t('in_min', { n: m }); var h = Math.floor(m / 60), r = m % 60; return r ? t('in_hm', { h: h, m: r }) : t('in_h', { h: h }); }
  var CRES = '<svg class="fx-cres" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.2A9 9 0 1 0 20.8 15 7.2 7.2 0 0 1 14.5 3.2z"/></svg>';
  function addMs(hm, mm) { var x = (secOf(hm) / 60 + mm + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
  function fastLine(m) { // map card: one compact line
    var r = phoneTimes(m); if (!r) return '';
    var t = A.t, c = r.d;
    return '<div class="fx-line">' + CRES + '<span>' + (c.ram ? esc(t('tv_ramadan')) + ' ' + esc(c.day) + ' · ' : '') + esc(t('tv_sehri')) + ' <b>' + ph12(c.fajr) + '</b> · ' + esc(t('tv_iftar')) + ' <b>' + ph12(c.sunset) + '</b></span></div>';
  }
  function dayBlock(m) { // mosque page: Sehri/Iftar box and the day's other times
    var r = phoneTimes(m); if (!r) return '';
    var t = A.t, c = r.d, now = r.now, ss = secOf(c.fajr), is = secOf(c.sunset);
    var cd = now.sec < ss ? t('fx_sehri_in', { t: phDur(ss - now.sec) }) : now.sec < is ? t('fx_iftar_in', { t: phDur(is - now.sec) }) : '';
    var mg = m.times.maghrib || {}, ish = m.times.isha || {};
    var mk = [['tv_mk_rise', c.sunrise, addMs(c.sunrise, 20)], ['tv_mk_zawal', addMs(c.noon, -10), c.noon], ['tv_mk_set', addMs(c.sunset, -20), c.sunset]];
    var h = '<div class="fx"><div class="fx-box"><div class="fx-h">' + CRES + '<span>' + (c.ram ? esc(t('tv_ramadan')) + ' · ' + esc(t('tv_ram_day', { n: c.day })) : esc(t('tv_fasting'))) + '</span></div>' +
      '<div class="fx-rr"><div><span>' + esc(t('tv_sehri')) + '</span><b>' + ph12(c.fajr) + '</b></div><div class="fx-if"><span>' + esc(t('tv_iftar')) + '</span><b>' + ph12(c.sunset) + '</b></div></div>' +
      (cd ? '<div class="fx-cd">' + cd + '</div>' : '') + '</div>';
    var rows = [['tv_sunrise', ph12(c.sunrise)], ['tv_ishraq', esc(t('tv_from_s')) + ' ' + ph12(addMs(c.sunrise, 20))], ['tv_sunset', ph12(c.sunset)], ['tv_awwabin', ph12(mg.jamat && secOf(addMs(mg.jamat, 10)) > secOf(c.sunset) ? addMs(mg.jamat, 10) : addMs(c.sunset, 10)) + (ish.azan ? ' – ' + ph12(ish.azan) : '')]];
    h += '<div class="fx-list">' + rows.map(function (x) { return '<div class="fx-row"><span>' + esc(t(x[0])) + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
    h += '<div class="fx-mk"><div class="fx-mkh">' + esc(t('tv_makruh')) + '</div>' + mk.map(function (w) { var on = now.sec >= secOf(w[1]) && now.sec < secOf(w[2]); return '<div class="fx-row' + (on ? ' on' : '') + '"><span>' + esc(t(w[0])) + '</span><b>' + ph12(w[1]) + ' – ' + ph12(w[2]) + '</b></div>'; }).join('') + '</div>';
    return h + '<p class="fx-note">' + esc(t('fx_note')) + '</p></div>';
  }

  /* ---------------- "My masjid" card on the Following tab: the TV screen in a phone-sized card ---------------- */
  function homeLink(m) { return A.base() + '/tv/' + m.slug + '?home=1'; }
  function look() { var l = {}; try { l = JSON.parse(lsg('mf_tv_look') || '{}') || {}; } catch (e) {} return { theme: THEMES.indexOf(l.theme) >= 0 ? l.theme : 'light', arch: ARCHES.indexOf(l.arch) >= 0 ? l.arch : 'wide' }; }
  function shareLink(m) { // short link the TV opens: site/tv/CODE (+ the colours picked on the phone)
    var l = look(), q = []; if (l.theme !== 'light') q.push('theme=' + l.theme); if (l.arch !== 'wide') q.push('arch=' + l.arch);
    return A.base() + '/tv/' + (m.code || m.slug) + (q.length ? '?' + q.join('&') : ''); }
  function homeCard(m) {
    var t = A.t, now = nowIn(m.tz), r = phoneTimes(m), c = r && r.d, fri = now.wd === 'Fri', l = [];
    PR.forEach(function (k) { var x = m.times[k] || {}, j = k === 'dhuhr' && fri && m.times.jumuah && m.times.jumuah.jamat; l.push({ k: j ? 'jumuah' : k, x: j ? m.times.jumuah : x }); });
    var nx = -1, ns = 0; l.forEach(function (p, i) { var js = secOf(p.x.jamat); if (nx < 0 && js != null && js > now.sec) { nx = i; ns = js - now.sec; } });
    var tom = false; if (nx < 0 && l[0].x.jamat) { nx = 0; tom = true; ns = 86400 - now.sec + secOf(l[0].x.jamat); }
    var mg = secOf(l[3].x.azan || l[3].x.jamat), up = c ? secOf(c.sunrise) : secOf(l[0].x.jamat) || 6 * 3600;
    var dark = mg != null && (now.sec >= mg || now.sec < up);
    var hh = now.h % 12 || 12, clk = hh + ':' + String(now.mi).padStart(2, '0') + '<small>' + (now.h >= 12 ? 'PM' : 'AM') + '</small>';
    var hj = ''; try { hj = new Intl.DateTimeFormat((S.lang === 'ur' ? 'ur' : 'en') + '-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long' }).format(new Date(now.iso + 'T12:00:00')); } catch (e) {}
    var np = nx >= 0 ? l[nx] : null;
    var h = '<div class="hc ' + (dark ? 'hc-dark' : 'hc-light') + '"><div class="hc-band" aria-hidden="true"></div>' +
      '<div class="hc-head"><div class="hc-nm"><b>' + esc(A.L(m.name)) + '</b><span>' + esc(A.L(m.area) || '') + (hj ? ' · ' + esc(hj) : '') + '</span></div><div class="hc-clk">' + clk + '</div></div>' +
      (np ? '<div class="hc-next"><span class="hc-nl">' + esc(t('hc_next')) + '</span><b>' + esc(t('p_' + np.k)) + ' ' + A.T12(np.x.jamat) + '</b><span class="hc-in">' + (tom ? esc(t('tomorrow')) : phDur(ns)) + '</span></div>' : '') +
      '<div class="hc-row">' + l.map(function (p, i) {
        return '<div class="hc-ar' + (i === nx && !tom ? ' on' : '') + '"><span class="hc-p">' + esc(t('p_' + p.k)) + '</span><i></i><b>' + (p.x.jamat ? A.T12(p.x.jamat, false) : '–') + '</b><span class="hc-az">' + (p.x.azan ? esc(t('azan')) + ' ' + A.T12(p.x.azan, false) : '') + '</span></div>';
      }).join('') + '</div>' +
      (c ? '<div class="hc-fx">' + CRES + '<span>' + (c.ram ? esc(t('tv_ramadan')) + ' ' + esc(c.day) + ' · ' : '') + esc(t('tv_sehri')) + ' <b>' + ph12(c.fajr) + '</b></span><span>' + esc(t('tv_iftar')) + ' <b>' + ph12(c.sunset) + '</b></span></div>' : '') + (window.MF_RAM ? window.MF_RAM.hcLine(m) : '') +
      '<div class="hc-btns"><button type="button" class="hc-b" data-act="hcfull" data-id="' + m.id + '">' + SVGI.full + esc(t('hc_full')) + '</button><button type="button" class="hc-b" data-act="hctv" data-id="' + m.id + '">' + SVGI.tv + esc(t('hc_tv')) + '</button><button type="button" class="hc-b hc-o" data-act="open" data-id="' + m.id + '">' + esc(t('hc_details')) + '</button></div></div>';
    return h;
  }
  var SVGI = {
    full: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M120-120v-200h80v120h120v80H120Zm520 0v-80h120v-120h80v200H640ZM120-640v-200h200v80H200v120h-80Zm640 0v-120H640v-80h200v200h-80Z"/></svg>',
    home: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M240-200h120v-240h240v240h120v-360L480-760 240-560v360Zm-80 80v-480l320-240 320 240v480H520v-240h-80v240H160Zm320-350Z"/></svg>',
    tv: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M320-120v-80h80v-80H160q-33 0-56.5-23.5T80-360v-400q0-33 23.5-56.5T160-840h640q33 0 56.5 23.5T880-760v400q0 33-23.5 56.5T800-280H560v80h80v80H320ZM160-360h640v-400H160v400Zm0 0v-400 400Z"/></svg>'
  };
  /* one "My masjid" per person (kept on this device); the rest of Following stays in the table */
  function homeId() { try { return localStorage.getItem('mf_home') || null; } catch (e) { return null; } }
  function setHome(id) {
    try { if (id) localStorage.setItem('mf_home', id); else localStorage.removeItem('mf_home'); } catch (e) {}
    if (S.settings) { S.settings.home = id || null; if (S.user && window.MF_API && window.MF_API.saveSettings) window.MF_API.saveSettings(S.settings).catch(function () {}); } // same My masjid on every phone once signed in
  }
  function homeCards(list) {
    if (!list.length) return '';
    var hid = homeId(), m = list.filter(function (x) { return x.id === hid; })[0] || list[0];
    return '<div class="hcs-h">' + esc(A.t('hc_title')) + (list.length > 1 ? '<button type="button" class="hc-chg" data-act="hcpick">' + esc(A.t('hc_change')) + '</button>' : '') + '</div><div class="hcs">' + homeCard(m) + '</div>' +
      (list.length > 1 ? '<div class="hcs-h hcs-h2">' + esc(A.t('hc_following', { n: list.length })) + '</div>' : '');
  }
  function homeToggle(id) {
    var on = homeId() === id;
    return '<button type="button" class="hc-tg' + (on ? ' on' : '') + '" data-act="hcset" data-id="' + id + '">' + SVGI.home + '<span><b>' + esc(A.t(on ? 'hc_is_mine' : 'hc_make_mine')) + '</b><small>' + esc(A.t('hc_mine_hint')) + '</small></span></button>';
  }
  function pickHome() {
    var t = A.t, hid = homeId(), l = A.state.list.filter(function (m) { return window.MF_ACC && window.MF_ACC.isFollowing(m.id); });
    if (!l.some(function (m) { return m.id === hid; }) && l[0]) hid = l[0].id;
    A.modal('<h2>' + esc(t('hc_pick')) + '</h2><p class="sub">' + esc(t('hc_mine_hint')) + '</p><div class="hc-pick">' +
      l.map(function (m) { return '<button type="button" class="hc-opt' + (m.id === hid ? ' on' : '') + '" data-act="hcchoose" data-id="' + m.id + '"><i></i><span><b>' + esc(A.L(m.name)) + '</b><small>' + esc(A.L(m.area) || '') + '</small></span></button>'; }).join('') +
      '</div><div class="mbtns"><button type="button" class="btn s" data-act="closemodal">' + esc(t('c_close')) + '</button></div>');
  }
  var TVB = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>'
  };
  function urlHtml(u) { return esc(u.replace(/^https?:\/\//, '')).replace(/\//g, '/<wbr>').replace(/\?/, '<wbr>?'); }
  function prevSrc(m, lk) { // the real TV screen, shown small, in the colours picked here
    return location.pathname.replace(/[^\/]*$/, '') + '#tv-' + m.slug + '?preview=1' + (lk.theme !== 'light' ? '&theme=' + lk.theme : '') + (lk.arch !== 'wide' ? '&arch=' + lk.arch : '');
  }
  function prevHtml(m, lk) { return '<div class="tvprev" aria-hidden="true"><div class="tvprev-tv"><iframe src="' + esc(prevSrc(m, lk)) + '" tabindex="-1" title="" loading="lazy"></iframe></div><div class="tvprev-st"></div></div>'; }
  function fitPrev() { [].forEach.call(document.querySelectorAll('.tvprev-tv'), function (b) { var f = b.querySelector('iframe'); if (f) f.style.transform = 'scale(' + (b.clientWidth / 1280) + ')'; }); }
  window.addEventListener('resize', fitPrev);
  function showOnTv(m) {
    var t = A.t, link = shareLink(m), lk = look(), bare = function (u) { return u.replace(/^https?:\/\//, ''); };
    var host = bare(String((window.MF_CONFIG || {}).SITE_URL || location.origin)).replace(/\/$/, '');
    var SW = { auto: 'linear-gradient(135deg,#efe7d6 50%,#0a1120 50%)', light: '#efe7d6', dark: '#0a1120', green: '#0b3f20', black: '#000' };
    A.modal('<h2>' + esc(t('hc_tv_t')) + '</h2><p class="sub">' + esc(A.L(m.name)) + '</p>' +
      (m.code ? '<div class="tvsteps"><div class="tvst"><span class="tvn">1</span><div><p>' + esc(t('tvc_open')) + '</p><div class="tvurl" dir="ltr">' + esc(host) + '/tv</div></div></div>' +
        '<div class="tvst"><span class="tvn">2</span><div><p>' + esc(t('tvc_type')) + '</p><div class="tvcode" aria-label="' + esc(m.code.split('').join(' ')) + '">' + esc(m.code) + '</div></div></div></div>' +
        '<p class="tvor">' + esc(t('tvc_or_link')) + '</p>' : '') +
      '<a class="tvurl tvurl-l" dir="ltr" href="' + esc(link) + '" target="_blank" rel="noopener">' + urlHtml(link) + '</a>' +
      '<div class="hc-acts hc-eq"><button type="button" class="btn" data-act="hccopy" data-id="' + m.id + '">' + TVB.copy + esc(t('copy_link')) + '</button>' + (navigator.share ? '<button type="button" class="btn" data-act="hcshare" data-id="' + m.id + '">' + TVB.share + esc(t('share')) + '</button>' : '') + '</div>' +
      '<h3 class="tvlh">' + esc(t('tvl_title')) + '</h3>' + prevHtml(m, lk) + '<h4 class="tvlh2">' + esc(t('tvl_btn')) + '</h4><div class="tvsw">' + THEMES.map(function (k) { return '<button type="button" class="' + (lk.theme === k ? 'on' : '') + '" data-act="tvlook" data-k="theme" data-v="' + k + '" data-id="' + m.id + '" aria-pressed="' + (lk.theme === k) + '"><i style="background:' + SW[k] + '"></i>' + esc(t('tvl_' + k)) + '</button>'; }).join('') + '</div>' +
      '<h4 class="tvlh2">' + esc(t('tv_style')) + '</h4><div class="tvsw tvsw-t">' + ARCHES.map(function (k) { return '<button type="button" class="' + (lk.arch === k ? 'on' : '') + '" data-act="tvlook" data-k="arch" data-v="' + k + '" data-id="' + m.id + '" aria-pressed="' + (lk.arch === k) + '"><svg viewBox="0 0 44 56" aria-hidden="true"><path d="' + SHP[k] + '"/></svg><span>' + esc(t('tv_st_' + k)) + '</span></button>'; }).join('') + '</div>' +
      '<p class="sub tvlhint">' + esc(t('tvl_hint')) + '</p>' +
      '<ol class="hc-steps"><li><b>' + esc(t('hc_s1t')) + '</b> ' + esc(t('hc_s1')) + '</li><li><b>' + esc(t('hc_s2t')) + '</b> ' + esc(t('hc_s2')) + '</li><li><b>' + esc(t('hc_s3t')) + '</b> ' + esc(t('hc_s3')) + '</li></ol>' +
      '<p class="sub">' + esc(t('hc_note')) + '</p>');
    fitPrev();
  }


  window.MF_TV = { waqt: function (m) { var r = phoneTimes(m); return r && r.d.waqt ? r.d.waqt : null; }, homeCards: homeCards, homeId: homeId, setHome: setHome, homeToggle: homeToggle, fastLine: fastLine, dayBlock: dayBlock, view: view, start: start, stop: stop, adminCard: adminCard, act: act, _state: function () { return T.m ? state(nowIn(T.m.tz)) : null; } };
})();
