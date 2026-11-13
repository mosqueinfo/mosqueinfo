// Eid prayers, privacy and terms pages, account deletion, and the super admin's quick-add tools
// (add a mosque where you stand, then photograph its board; or import a spreadsheet).
(function () {
  'use strict';
  var A = window.MF_APP, API = window.MF_API, C = window.MF_CONFIG || {}, U = window.MF_UTIL;
  if (!A) return;
  var S = A.state, t = A.t, esc = A.esc, L = A.L;
  function $(id) { return document.getElementById(id); }
  var SOON_DAYS = 10, PAGE_DAYS = 30;
  function daysFrom(iso) { var a = new Date(U.today() + 'T00:00:00'), b = new Date(iso + 'T00:00:00'); return Math.round((b - a) / 864e5); }
  function kindName(k) { return t(k === 'eid_fitr' ? 'eid_fitr' : 'eid_adha'); }
  function when(iso) { var n = daysFrom(iso); return n === 0 ? t('eid_today') : n === 1 ? t('eid_tomorrow') : t('eid_in_days', { n: '<bdi>' + n + '</bdi>' }); }
  function chips(e) { return '<div class="ejs">' + e.jamats.map(function (j) { return '<span class="ej">' + A.T12(j) + '</span>'; }).join('') + '</div>'; }

  /* ---------------- Eid: public ---------------- */
  function upcoming(m, days) { return (m.eid || []).filter(function (e) { var n = daysFrom(e.date); return n >= 0 && n <= days; })[0]; }
  function eidSoon() { // the next Eid within 10 days, with every mosque that has times for it
    var best = null;
    S.list.forEach(function (m) { var e = upcoming(m, SOON_DAYS); if (e && (!best || e.date < best.date)) best = { date: e.date, kind: e.kind }; });
    if (!best) return null;
    best.items = [];
    S.list.forEach(function (m) { (m.eid || []).forEach(function (e) { if (e.date === best.date && e.kind === best.kind) best.items.push({ m: m, e: e }); }); });
    return best;
  }
  function hasSoonEid(m) { var s = eidSoon(); return !!(s && (m.eid || []).some(function (e) { return e.date === s.date && e.kind === s.kind; })); }
  function homeBanner() {
    var s = eidSoon(); if (!s) return '';
    return '<button type="button" class="eidban" data-act="eidopen"><span class="eidmoon">☾</span><span><b>' + t('eid_banner_t', { kind: kindName(s.kind), date: esc(A.fdate(s.date)) }) + '</b><span class="sub">' + when(s.date) + ' · ' + t('eid_banner_b', { n: '<bdi>' + s.items.length + '</bdi>' }) + '</span></span><span class="eidgo">' + t('eid_see') + '</span></button>';
  }
  function mosqueEid(m) {
    var e = upcoming(m, PAGE_DAYS); if (!e) return '';
    return '<div class="eidcard"><div class="eidh"><span class="eidmoon">☾</span><div><b>' + t('eid_title', { kind: kindName(e.kind) }) + '</b><div class="sub">' + esc(A.fdate(e.date, { weekday: 'long', day: 'numeric', month: 'long' })) + ' · ' + when(e.date) + '</div></div></div>' +
      chips(e) + (e.place ? '<div class="eidp">' + A.icon.pin + '<span dir="auto">' + esc(e.place) + '</span></div>' : '') + (e.note ? '<p class="sub" dir="auto">' + esc(e.note) + '</p>' : '') + '</div>';
  }
  function sheetLine(m) {
    var e = upcoming(m, SOON_DAYS); if (!e) return '';
    return '<div class="eidline">☾ ' + kindName(e.kind) + ' · ' + esc(A.fdate(e.date)) + ': ' + e.jamats.map(function (j) { return A.T12(j); }).join(', ') + '</div>';
  }
  function viewEid() {
    var s = eidSoon();
    var h = '<div class="hhead"><div><button type="button" class="link back" data-act="xback">‹ ' + t('back') + '</button><h1>' + (s ? t('eid_title', { kind: kindName(s.kind) }) : t('eid_chip')) + '</h1>' +
      (s ? '<div class="sub">' + esc(A.fdate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })) + ' · ' + when(s.date) + '</div>' : '') + '</div></div>';
    if (!s) return h + '<div class="empty">' + t('eid_none_public') + '</div>';
    var items = s.items.slice().sort(function (a, b) { return a.e.jamats[0] < b.e.jamats[0] ? -1 : a.e.jamats[0] > b.e.jamats[0] ? 1 : (S.loc ? A.dist(a.m) - A.dist(b.m) : 0); });
    h += '<div class="notice"><div>' + t('eid_moon') + '</div></div><div class="eidlist">';
    items.forEach(function (x) {
      var m = x.m, e = x.e;
      h += '<div class="eidrow"><button type="button" class="eidrb" data-act="open" data-id="' + m.id + '"><b>' + esc(L(m.name)) + '</b><span class="sub">' + esc(L(m.area)) + (S.loc ? ' · ' + A.kmTxt(m) : '') + '</span>' + chips(e) +
        (e.place ? '<span class="sub" dir="auto">' + esc(e.place) + '</span>' : '') + '</button>' +
        '<a class="pill pri sm" href="' + A.dirUrl(m.lat, m.lng, m.place_id) + '" target="_blank" rel="noopener">' + A.icon.dir + t('directions') + '</a></div>';
    });
    return h + '</div>';
  }

  /* ---------------- Eid: committee editor ---------------- */
  var editing = null; // entry being edited
  function eidEditor(m) {
    var list = m.eid || [], e = editing && editing.mosque_id === m.id ? editing : null;
    var js = (e && e.jamats) || [];
    var h = '<div class="sec"><h3 class="h3">☾ ' + t('eid_editor') + '</h3><p class="hint" style="margin-top:0">' + t('eid_editor_hint') + '</p>';
    h += list.length ? list.map(function (x) {
      return '<div class="eidadm"><div><b>' + kindName(x.kind) + ' · ' + esc(A.fdate(x.date)) + '</b><div class="sub">' + x.jamats.map(function (j) { return A.T12(j); }).join(', ') + (x.place ? ' · <span dir="auto">' + esc(x.place) + '</span>' : '') + '</div></div>' +
        '<div class="row"><button type="button" class="btn s o" data-act="eidedit" data-id="' + esc(x.id) + '">' + t('eid_edit') + '</button><button type="button" class="btn s r" data-act="eiddel" data-id="' + esc(x.id) + '">' + t('eid_delete') + '</button></div></div>';
    }).join('') : '<p class="sub">' + t('eid_none') + '</p>';
    h += '<form class="f eidform" data-xform="eid" data-id="' + m.id + '">' + (e ? '<input type="hidden" name="id" value="' + esc(e.id) + '">' : '') +
      '<div class="two"><label>' + t('eid_kind') + '<select name="kind"><option value="eid_fitr"' + (e && e.kind === 'eid_fitr' ? ' selected' : '') + '>' + t('eid_fitr') + '</option><option value="eid_adha"' + (e && e.kind === 'eid_adha' ? ' selected' : '') + '>' + t('eid_adha') + '</option></select></label>' +
      '<label>' + t('eid_date') + '<input type="date" name="date" required min="' + U.today() + '" value="' + esc((e && e.date) || '') + '"></label></div>' +
      '<div class="ejgrid">' + [0, 1, 2, 3].map(function (i) { return '<label>' + t('eid_jamat_n', { n: i + 1 }) + '<input type="time" name="j' + i + '"' + (i === 0 ? ' required' : '') + ' value="' + (js[i] || '') + '"></label>'; }).join('') + '</div>' +
      '<label>' + t('eid_place') + '<input name="place" maxlength="120" placeholder="' + esc(t('eid_place_ph')) + '" value="' + esc((e && e.place) || '') + '"></label>' +
      '<label>' + t('eid_note') + '<input name="note" maxlength="300" value="' + esc((e && e.note) || '') + '"></label>' +
      '<div class="row"><button class="btn g">' + t(e ? 'eid_update' : 'eid_save') + '</button>' + (e ? '<button type="button" class="btn o" data-act="eidnew">' + t('cancel') + '</button>' : '') + '</div></form></div>';
    return h;
  }
  async function afterAdminChange(msg) { await A.refreshMine(); await A.reloadList(); A.toast(msg); A.render(); }

  /* ---------------- Privacy and terms ---------------- */
  function who() { return esc(C.OPERATOR_NAME || 'the Mosque Info team'); }
  function mail() { return C.CONTACT_EMAIL ? '<a href="mailto:' + esc(C.CONTACT_EMAIL) + '">' + esc(C.CONTACT_EMAIL) + '</a>' : 'the contact email shown in the app'; }
  var UPDATED = '8 November 2026';
  function legal(kind) {
    var h = '<div class="hhead"><div><button type="button" class="link back" data-act="xback">‹ ' + t('back') + '</button><h1>' + t(kind === 'privacy' ? 'x_privacy' : 'x_terms') + '</h1><div class="sub">Last updated ' + UPDATED + '</div></div></div><div class="legal" dir="ltr" lang="en">';
    if (S.lang === 'ur') h += '<p class="notice">' + t('x_legal_en') + '</p>';
    if (kind === 'privacy') h += [
      ['Who we are', '<p>Mosque Info is run by ' + who() + '. It lists mosques with their azan and jamat times. Contact: ' + mail() + '.</p>'],
      ['Using the app without an account', '<p>You can see times, the map, Eid times and plan journeys without signing in. If you allow it, your phone\'s location is used <b>on your phone</b> to show the nearest mosques and plan journeys; we do not store your location on our servers. Map, search and route requests go to Google Maps.</p>'],
      ['When you sign in', '<ul><li>Your email address, and your name if you sign in with Google.</li><li>The mosques you follow, your reminder choices and your prayer settings.</li><li>A notification token for your phone, if you turn notifications on.</li><li>During a journey you start, the stops and planned leaving times, so we can send a "back on the road" reminder. They are cleared when the trip ends.</li></ul>'],
      ['Things you send us', '<ul><li><b>Comments</b>: the name you type and your message. Shown publicly only after the mosque committee approves them.</li><li><b>Reviews</b>: stars, yes/no answers and optional text. Stars and answers count straight away; text and photos appear after approval.</li><li><b>Photos</b>: shown after approval. Please avoid photos in which people can be recognised.</li><li><b>Timetable photos</b>: sent to Google\'s Gemini AI to read the times, then to the committee to check. We keep the network address of these requests for up to 30 days to stop abuse.</li><li><b>Committee requests</b>: name, email, mobile number, role and mosque. Seen only by the Mosque Info team; your mobile number is never shown publicly.</li></ul>'],
      ['Who handles the data for us', '<p>Supabase (database, sign-in and photo storage), Google (Maps, Google sign-in, Gemini AI, Firebase notifications) and our web host. They process data only to run the service. We do not sell your data or show advertising.</p>'],
      ['Your choices', '<ul><li>Unfollow a mosque or turn notifications off at any time in Account.</li><li><b>Delete your account</b> in Account: it removes your sign-in, follows, reminders and settings straight away.</li><li>To correct or remove something you posted, or for any other request about your data, write to ' + mail() + '.</li></ul>'],
      ['Age', '<p>Signing in is for people aged 18 and over. Anyone can view times without signing in.</p>'],
      ['Changes', '<p>If we change this policy we will update the date above, and tell signed-in users in the app if the change is important.</p>']
    ].map(sec).join('');
    else h += [
      ['About these terms', '<p>Mosque Info is run by ' + who() + '. By using it you agree to these terms. Contact: ' + mail() + '.</p>'],
      ['Prayer times', '<p>Times are entered by mosque committees and suggested by visitors. Times calculated by the app (for example along a journey, or for mosques not yet registered) are estimates. Times can change at short notice, so please confirm at the mosque. We are not responsible for a missed jamat or any loss caused by wrong or late information.</p>'],
      ['Your account', '<p>Use your own email and keep access to it safe. You are responsible for what is done from your account.</p>'],
      ['Mosque committees', '<p>Committee access is given only after we check a request. By asking for it you confirm you are authorised by the mosque, and you agree to keep the times and details correct and up to date, to moderate comments fairly, and not to misuse the platform or visitors\' information. We may remove access if this undertaking is broken.</p>'],
      ['What you may post', '<ul><li>Be respectful. No abuse, hate, sectarian or political attacks, or threats.</li><li>No advertising, spam, or collecting money in the app.</li><li>No personal details of other people, and no photos in which people can be recognised without their permission.</li><li>Post only what is true to the best of your knowledge.</li></ul><p>Committees approve comments, photos and review text for their mosque. We may remove any content or account that breaks these rules.</p>'],
      ['Your content', '<p>You keep ownership of what you post. You allow Mosque Info to show it in the app and in share links for as long as it is listed.</p>'],
      ['The service', '<p>The app is provided free and as it is. We may change or stop features. Links to Google Maps and WhatsApp are governed by those services\' own terms.</p>'],
      ['Law', '<p>These terms are governed by the laws of India. Courts in Bengaluru, Karnataka have jurisdiction.</p>']
    ].map(sec).join('');
    return h + '</div>';
  }
  function sec(x) { return '<h3 class="h3">' + x[0] + '</h3>' + x[1]; }
  function footer(signedIn) {
    return '<div class="lfoot"><a href="#privacy">' + t('x_privacy') + '</a> · <a href="#terms">' + t('x_terms') + '</a>' + (signedIn ? ' · <button type="button" class="link r" data-act="xdelete">' + t('x_delete') + '</button>' : '') + '</div>' + '<div class="ldev"><span>' + t('au_dev') + '</span><img src="icons/zeoez.svg" alt="zeoez"></div>';
  }

  /* ---------------- Super admin: quick add ---------------- */
  function surveyBanner(m) {
    if (S.survey !== m.id) return '';
    return '<div class="notice ok survey"><div><b>' + t('x_survey_t') + '</b><br>' + t('x_survey_b') + '<div class="row" style="margin-top:8px"><button type="button" class="btn s g" data-act="xnext">+ ' + t('x_next') + '</button><button type="button" class="btn s o" data-act="xsurveydone">' + t('x_done') + '</button></div></div></div>';
  }
  var CSV_COLS = ['name_en', 'name_ur', 'area_en', 'lat', 'lng', 'google_place_id', 'fajr_azan', 'fajr_jamat', 'dhuhr_azan', 'dhuhr_jamat', 'asr_azan', 'asr_jamat', 'maghrib_azan', 'maghrib_jamat', 'isha_azan', 'isha_jamat', 'jumuah_azan', 'jumuah_jamat', 'jumuah_jamat2'];
  var PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'];
  function parseCSV(text) {
    var rows = [], row = [], f = '', q = false;
    text = String(text).replace(/^﻿/, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); });
  }
  function toHM(v, prayer) { // "17:45", "5:45", "5:45 PM", "5.45" -> "17:45"; bare morning/evening hours guessed from the prayer
    v = String(v || '').trim().toUpperCase().replace('.', ':'); if (!v) return '';
    var m = v.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/); if (!m) return null;
    var h = +m[1], mi = +m[2]; if (h > 23 || mi > 59) return null;
    if (m[3] === 'PM' && h < 12) h += 12; if (m[3] === 'AM' && h === 12) h = 0;
    if (!m[3] && h < 12 && h >= 1 && ['asr', 'maghrib', 'isha'].indexOf(prayer) >= 0) h += 12;
    if (!m[3] && h >= 1 && h <= 4 && (prayer === 'dhuhr' || prayer === 'jumuah')) h += 12;
    return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
  }
  var CSVSTATE = null;
  function readCSV(text) {
    var rows = parseCSV(text); if (!rows.length) return { ok: [], bad: [] };
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); }), out = { ok: [], bad: [] };
    rows.slice(1).forEach(function (r, i) {
      var o = {}; head.forEach(function (h, j) { o[h] = String(r[j] == null ? '' : r[j]).trim(); });
      var why = [];
      if (!o.name_en) why.push(t('x_csv_noname'));
      var lat = parseFloat(o.lat), lng = parseFloat(o.lng);
      if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) why.push(t('x_csv_nolatlng'));
      var times = [];
      PR.forEach(function (p) {
        var az = toHM(o[p + '_azan'], p), jm = toHM(o[p + '_jamat'], p), j2 = p === 'jumuah' ? toHM(o.jumuah_jamat2, p) : '';
        if (az === null) why.push(t('x_csv_badtime', { c: p + '_azan' })); if (jm === null) why.push(t('x_csv_badtime', { c: p + '_jamat' })); if (j2 === null) why.push(t('x_csv_badtime', { c: 'jumuah_jamat2' }));
        if (az && jm) times.push({ prayer: p, azan: az, jamat: jm, jamat2: j2 || null });
        else if (az || jm) why.push(t('x_csv_half', { p: p })); // azan and jamat go together
        else if (j2) why.push(t('x_csv_half', { p: p }));
      });
      if (why.length) out.bad.push({ r: i + 2, why: why.join(', ') });
      else out.ok.push({ r: i + 2, m: { name_en: o.name_en, name_ur: o.name_ur || null, area_en: o.area_en || null, lat: lat, lng: lng, google_place_id: o.google_place_id || null }, times: times });
    });
    return out;
  }
  function csvModal() {
    var tpl = CSV_COLS.join(',') + '\nMasjid-e-Example,,Electronic City Phase 2,12.8399,77.6770,,05:10,05:30,12:15,13:00,16:20,16:45,17:50,17:55,19:10,19:30,12:45,13:30,14:15\n';
    A.modal('<h2>' + t('x_csv_t') + '</h2><p class="sub">' + t('x_csv_b') + '</p><p><a class="link" download="mosqueinfo-mosques.csv" href="data:text/csv;charset=utf-8,' + encodeURIComponent(tpl) + '">' + t('x_csv_tpl') + '</a></p>' +
      '<label class="fl">' + t('x_csv_file') + '<input type="file" accept=".csv,text/csv" data-xfile="csv"></label><div id="csvout"></div>' +
      '<div class="row"><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div>');
  }
  function drawCSV() {
    var o = $('csvout'); if (!o || !CSVSTATE) return;
    var r = CSVSTATE;
    o.innerHTML = '<p><b>' + (r.result ? t('x_csv_failed', { n: r.bad.length }) : t('x_csv_preview', { n: r.ok.length, b: r.bad.length })) + '</b></p>' +
      (r.bad.length ? '<div class="csvbad">' + r.bad.slice(0, r.result ? 200 : 12).map(function (b) { return '<div>' + t('x_csv_row', { r: b.r, why: esc(b.why) }) + '</div>'; }).join('') + '</div>' : '') +
      (r.ok.length ? '<button type="button" class="btn g wide" data-act="xcsvgo">' + t('x_csv_go', { n: r.ok.length }) + '</button>' : '');
  }
  async function importCSV(btn) {
    var r = CSVSTATE; if (!r || !r.ok.length) return; btn.disabled = true;
    var done = 0, fails = [], seen = {};
    function key(n, a) { return String(n || '').trim().toLowerCase().replace(/\s+/g, ' ') + '|' + String(a || '').trim().toLowerCase().replace(/\s+/g, ' '); }
    ((S.sup && S.sup.mosques) || []).forEach(function (m) { seen[key(m.name, m.area)] = 1; });
    (S.list || []).forEach(function (m) { seen[key(m.name && m.name.en, m.area && m.area.en)] = 1; if (m.place_id) seen['g:' + m.place_id] = 1; });
    for (var i = 0; i < r.ok.length; i++) {
      var x = r.ok[i], k = key(x.m.name_en, x.m.area_en), g = x.m.google_place_id ? 'g:' + x.m.google_place_id : '';
      if (seen[k] || (g && seen[g])) { fails.push({ r: x.r, why: t('x_csv_dup') }); continue; }
      var id = null;
      try {
        id = await API.addMosque(Object.assign({}, x.m, { status: 'pending' })); // published only once its times are saved
        if (x.times.length) await API.saveTimes(id, x.times, U.today());
        await API.setMosqueStatus(id, 'verified');
        seen[k] = 1; if (g) seen[g] = 1; done++; btn.textContent = done + ' / ' + r.ok.length;
      } catch (e) {
        console.error(e);
        fails.push({ r: x.r, why: (id ? t('x_csv_pending') + ' ' : '') + ((e && e.message) || t('err_generic')) });
        if (id) { seen[k] = 1; if (g) seen[g] = 1; }
      }
    }
    CSVSTATE = { ok: [], bad: fails, result: true };
    A.toast(t('x_csv_done', { n: done }) + (fails.length ? ' · ' + t('x_csv_failed', { n: fails.length }) : ''));
    await A.reloadList(); A.reloadSuper();
    if (fails.length) drawCSV(); else { CSVSTATE = null; A.closeModal(); }
  }

  /* ---------------- events ---------------- */
  function act(a, b) {
    var id = b.getAttribute('data-id');
    switch (a) {
      case 'eidopen': A.go('eid'); return true;
      case 'xback': if (history.length > 1) history.back(); else A.go('map'); return true;
      case 'eidedit': { var m = A.byId(S.amid); editing = m && (m.eid || []).filter(function (x) { return x.id === id; })[0]; if (editing) editing = Object.assign({ mosque_id: m.id }, editing); A.render(); var f = document.querySelector('[data-xform="eid"]'); if (f) f.scrollIntoView({ block: 'center' }); return true; }
      case 'eidnew': editing = null; A.render(); return true;
      case 'eiddel': API.deleteEid(id).then(function () { editing = null; return afterAdminChange(t('eid_deleted')); }, function (e) { A.toast(esc(e.message)); }); return true;
      case 'xdelete':
        A.modal('<h2>' + t('x_delete_t') + '</h2><p>' + t('x_delete_b') + '</p><div class="row"><button type="button" class="btn r" data-act="xdeleteyes">' + t('x_delete_yes') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div>');
        return true;
      case 'xdeleteyes':
        b.disabled = true;
        API.deleteAccount().then(async function () {
          if (window.MF_ACC && window.MF_ACC.signOutCleanup) await window.MF_ACC.signOutCleanup(false); // the server rows went with the account
          A.closeModal(); S.user = null; S.my = []; S.amid = null; S.adata = null; S.super = false; S.follows = {};
          if (window.MF_ACC) await window.MF_ACC.load(); A.go('account'); A.render(); A.toast(t('x_deleted'));
        }, function (e) { b.disabled = false; A.toast(esc(e.message)); });
        return true;
      case 'xloc':
        if (!navigator.geolocation) { A.toast(t('loc_fail')); return true; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition(function (p) {
          b.disabled = false; var f = b.closest('form'); if (!f) return;
          f.querySelector('[name=lat]').value = p.coords.latitude.toFixed(6); f.querySelector('[name=lng]').value = p.coords.longitude.toFixed(6);
          A.toast(t('x_loc_ok', { m: Math.round(p.coords.accuracy) }));
        }, function () { b.disabled = false; A.toast(t('loc_fail')); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
        return true;
      case 'xnext': S.survey = null; A.go('super'); setTimeout(function () { if (window.MF_ACC) window.MF_ACC.act('saddmosque', document.createElement('button')); }, 300); return true;
      case 'xsurveydone': S.survey = null; A.go('super'); return true;
      case 'xcsv': CSVSTATE = null; csvModal(); return true;
      case 'xcsvgo': importCSV(b); return true;
    }
    return false;
  }
  document.addEventListener('change', function (e) {
    if (e.target.getAttribute && e.target.getAttribute('data-xfile') === 'csv') {
      var file = e.target.files && e.target.files[0]; if (!file) return;
      var rd = new FileReader(); rd.onload = function () { CSVSTATE = readCSV(rd.result); drawCSV(); }; rd.readAsText(file);
    }
  });
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('[data-xform]'); if (!f) return; e.preventDefault();
    var d = new FormData(f), btn = f.querySelector('button:not([type=button])');
    function val(n) { return String(d.get(n) || '').trim(); }
    if (f.getAttribute('data-xform') === 'eid') {
      var js = [0, 1, 2, 3].map(function (i) { return val('j' + i); }).filter(Boolean);
      if (!js.length) { A.toast(t('eid_need_time')); return; }
      for (var i = 1; i < js.length; i++) if (A.toMin(js[i]) <= A.toMin(js[i - 1])) { A.toast(t('eid_order')); return; }
      if (btn) btn.disabled = true;
      try {
        await API.saveEid(f.getAttribute('data-id'), { id: val('id') || null, kind: val('kind'), date: val('date'), jamats: js, place: val('place'), note: val('note') });
        editing = null; await afterAdminChange(t('eid_saved'));
      } catch (x) { A.toast(esc(x.message)); if (btn) btn.disabled = false; }
    }
  });

  window.MF_EXTRA = { view: function (v) { return v === 'eid' ? viewEid() : legal(v); }, homeBanner: homeBanner, mosqueEid: mosqueEid, sheetLine: sheetLine, eidSoon: eidSoon, hasSoonEid: hasSoonEid, eidEditor: eidEditor, surveyBanner: surveyBanner, footer: footer, act: act, _readCSV: readCSV };
})();
