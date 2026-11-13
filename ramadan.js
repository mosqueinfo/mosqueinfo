// Times check-up for committees, Janazah notices, and Ramadan mode (Taraweeh, Khatm-ul-Quran, Itikaf, special nights, Sehri/Iftar alerts).
(function () {
  'use strict';
  var A = window.MF_APP, API = window.MF_API;
  if (!A) return;
  var S = A.state, t = A.t, esc = A.esc, L = A.L, U = window.MF_UTIL;
  var PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'];
  function $(id) { return document.getElementById(id); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function today() { return U && U.today ? U.today() : new Date().toISOString().slice(0, 10); }
  function addDays(n) { var d = new Date(today() + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); } // local date, not UTC
  function dayWord(iso) { return iso === today() ? t('jz_today') : iso === addDays(1) ? t('jz_tomorrow') : esc(A.fdate(iso, { weekday: 'short', day: 'numeric', month: 'short' })); }

  /* ---------------- Hijri calendar and the Ramadan season ---------------- */
  function hijri(d) { // shared with the header date (i18n.js): checks the phone's numbers, falls back to the tabular calendar
    try { return window.MF_HIJRI && window.MF_HIJRI.parts ? window.MF_HIJRI.parts(d || new Date()) : { y: 0, m: 0, d: 0 }; } catch (e) { return { y: 0, m: 0, d: 0 }; }
  }
  // 'on' in Ramadan, 'soon' from mid-Sha'ban so plans can be seen in advance; '?ramadan=1' or mf_ram_test previews it
  function season() {
    try { if (/[?&]ramadan=1/.test(location.search)) sessionStorage.setItem('mf_ram_test', '1'); if (sessionStorage.getItem('mf_ram_test') === '1') return 'on'; } catch (e) {}
    if (ls('mf_ram_test') === '1') return 'on';
    var h = hijri(); return h.m === 9 ? 'on' : (h.m === 8 && h.d >= 15) ? 'soon' : '';
  }
  function planYear() { var h = hijri(); return h.m <= 9 ? h.y : h.y + 1; } // the Ramadan being planned
  function ramDay() { var h = hijri(); return h.m === 9 ? h.d : null; }
  function hasPlan(m) { var r = m.ramadan; return !!(r && (r.taraweeh || r.khatm || r.itikaf || r.nights || r.note)); }

  /* ---------------- Janazah: public ---------------- */
  function jzWhen(j) {
    return j.after ? t('jz_after', { p: t('p_' + j.after) }) + (j.time ? ' (' + A.T12(j.time) + ')' : '') : t('jz_at', { time: A.T12(j.time) });
  }
  function upcomingJz(m) { return (m.janazah || []).filter(function (j) { return j.date >= today(); }); }
  function janazahCards(m) {
    var l = upcomingJz(m); if (!l.length) return '';
    return l.map(function (j) {
      return '<div class="jzcard"><div class="jzh"><span class="jzi" aria-hidden="true">۞</span><div><b>' + t('jz_title') + '</b><div class="jzw">' + dayWord(j.date) + ' · ' + jzWhen(j) + '</div></div></div>' +
        (j.deceased ? '<p class="jzd" dir="auto">' + esc(j.deceased) + '</p>' : '') +
        (j.burial ? '<div class="jzb">' + A.icon.pin + '<span dir="auto">' + esc(j.burial) + '</span></div>' : '') +
        (j.note ? '<p class="sub" dir="auto">' + esc(j.note) + '</p>' : '') + '<p class="jzdua">' + t('jz_dua') + '</p></div>';
    }).join('');
  }
  function jzToday() { var out = []; S.list.forEach(function (m) { upcomingJz(m).forEach(function (j) { if (j.date === today()) out.push({ m: m, j: j }); }); }); return out; }

  /* ---------------- Ramadan: public ---------------- */
  function parasTxt(p) { return p ? t('rm_paras', { n: '<bdi>' + String(p).replace(/\.0$/, '') + '</bdi>' }) : ''; }
  function ramadanCard(m) {
    var s = season(); if (!s || !hasPlan(m)) return '';
    var r = m.ramadan, rows = '';
    if (r.taraweeh) rows += '<div class="rmr"><span>' + t('rm_taraweeh') + '</span><b>' + A.T12(r.taraweeh) + '</b>' + (r.rakats || r.paras ? '<span class="sub">' + [r.rakats ? t('rm_rakats', { n: '<bdi>' + r.rakats + '</bdi>' }) : '', parasTxt(r.paras)].filter(Boolean).join(' · ') + '</span>' : '') + '</div>';
    if (r.khatm) rows += '<div class="rmr"><span>' + t('rm_khatm') + '</span><b>' + esc(A.fdate(r.khatm, { weekday: 'short', day: 'numeric', month: 'short' })) + '</b><span class="sub">' + t('rm_khatm_b') + '</span></div>';
    if (r.itikaf) rows += '<div class="rmr"><span>' + t('rm_itikaf') + '</span><p dir="auto">' + esc(r.itikaf) + '</p></div>';
    if (r.nights) rows += '<div class="rmr"><span>' + t('rm_nights') + '</span><p dir="auto">' + esc(r.nights) + '</p></div>';
    if (r.note) rows += '<p class="sub" dir="auto">' + esc(r.note) + '</p>';
    var d = ramDay();
    return '<div class="rmcard"><div class="rmh"><span class="rmmoon" aria-hidden="true">☪</span><b>' + (s === 'on' && d ? t('rm_day', { n: '<bdi>' + d + '</bdi>' }) : t('rm_soon')) + '</b></div>' + rows + '</div>';
  }
  function mosqueBlocks(m) { return janazahCards(m) + ramadanCard(m); }
  function homeBanners() {
    var h = '', jz = jzToday();
    if (jz.length) h += '<button type="button" class="jzban" data-act="jzopen"><span class="jzi">۞</span><span><b>' + (jz.length === 1 ? t('jz_banner1') : t('jz_banner', { n: '<bdi>' + jz.length + '</bdi>' })) + '</b><span class="sub">' + jz.slice(0, 2).map(function (x) { return esc(L(x.m.name)) + ' · ' + jzWhen(x.j); }).join(' · ') + '</span></span></button>';
    var s = season();
    if (s && S.list.some(hasPlan)) h += '<button type="button" class="rmban" data-act="rmopen"><span class="rmmoon">☪</span><span><b>' + (s === 'on' ? (ramDay() ? t('rm_banner_on', { n: '<bdi>' + ramDay() + '</bdi>' }) : t('rm_mubarak')) : t('rm_banner_soon')) + '</b><span class="sub">' + t('rm_banner_b') + '</span></span></button>';
    return h;
  }
  function tvRow(m) { var r = m && m.ramadan; return season() === 'on' && r && r.taraweeh ? r : null; }
  function hcLine(m) { var r = tvRow(m); return r ? '<div class="hc-tw">☪ ' + esc(t('rm_taraweeh')) + ' <b>' + A.T12(r.taraweeh) + '</b>' + (r.rakats ? ' · ' + t('rm_rakats', { n: r.rakats }) : '') + '</div>' : ''; }
  function tickerItems(m) {
    var out = [];
    upcomingJz(m).forEach(function (j) { out.push('۞ ' + t('jz_title') + ' · ' + dayWord(j.date) + ' ' + jzWhen(j).replace(/<[^>]+>/g, '') + (j.deceased ? ' · ' + esc(j.deceased) : '')); });
    var r = m.ramadan; if (season() && r && r.khatm) out.push('☪ ' + t('rm_khatm') + ' · ' + esc(A.fdate(r.khatm, { day: 'numeric', month: 'short' })));
    return out;
  }

  var RV = { tab: 'taraweeh' };
  function view(v) {
    if (v === 'janazah') {
      var l = []; S.list.forEach(function (m) { upcomingJz(m).forEach(function (j) { l.push({ m: m, j: j }); }); });
      l.sort(function (a, b) { return a.j.date < b.j.date ? -1 : a.j.date > b.j.date ? 1 : (S.loc ? A.dist(a.m) - A.dist(b.m) : 0); });
      var h = '<div class="hhead"><div><button type="button" class="link back" data-act="xback">‹ ' + t('back') + '</button><h1>' + t('jz_title') + '</h1></div></div><div class="sec">';
      if (!l.length) return h + '<div class="empty">' + t('jz_none') + '</div></div>';
      return h + l.map(function (x) { return '<button type="button" class="rmrow" data-act="open" data-id="' + x.m.id + '"><b>' + esc(L(x.m.name)) + '</b><span class="sub">' + esc(L(x.m.area) || '') + (S.loc ? ' · ' + A.kmTxt(x.m) : '') + '</span><span class="jzw">' + dayWord(x.j.date) + ' · ' + jzWhen(x.j) + '</span>' + (x.j.deceased ? '<span dir="auto">' + esc(x.j.deceased) + '</span>' : '') + '</button>'; }).join('') + '<p class="jzdua">' + t('jz_dua') + '</p></div>';
    }
    var s = season(), list = S.list.filter(hasPlan);
    var h2 = '<div class="hhead"><div><button type="button" class="link back" data-act="xback">‹ ' + t('back') + '</button><h1>' + t('rm_title') + '</h1><div class="sub">' + (s === 'on' && ramDay() ? t('rm_day', { n: '<bdi>' + ramDay() + '</bdi>' }) : t('rm_soon')) + '</div></div></div>';
    h2 += '<div class="tabs">' + [['taraweeh', 'rm_taraweeh'], ['khatm', 'rm_khatm_tab'], ['itikaf', 'rm_itikaf_tab']].map(function (x) { return '<button type="button" class="' + (RV.tab === x[0] ? 'on' : '') + '" data-act="rmtab" data-v="' + x[0] + '">' + t(x[1]) + '</button>'; }).join('') + '</div><div class="sec">';
    function row(m, right, sub) { return '<button type="button" class="rmrow" data-act="open" data-id="' + m.id + '"><span class="rmrl"><b>' + esc(L(m.name)) + '</b><span class="sub">' + esc(L(m.area) || '') + (S.loc ? ' · ' + A.kmTxt(m) : '') + '</span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span><span class="rmrr">' + right + '</span></button>'; }
    var near = function (a, b) { return S.loc ? A.dist(a) - A.dist(b) : 0; };
    if (RV.tab === 'taraweeh') {
      var tw = list.filter(function (m) { return m.ramadan.taraweeh; }).sort(function (a, b) { return a.ramadan.taraweeh < b.ramadan.taraweeh ? -1 : a.ramadan.taraweeh > b.ramadan.taraweeh ? 1 : near(a, b); });
      h2 += tw.length ? tw.map(function (m) { var r = m.ramadan; return row(m, '<b>' + A.T12(r.taraweeh) + '</b>', [r.rakats ? t('rm_rakats', { n: '<bdi>' + r.rakats + '</bdi>' }) : '', parasTxt(r.paras)].filter(Boolean).join(' · ')); }).join('') : '<div class="empty">' + t('rm_none') + '</div>';
    } else if (RV.tab === 'khatm') {
      var kh = list.filter(function (m) { return m.ramadan.khatm; }).sort(function (a, b) { return a.ramadan.khatm < b.ramadan.khatm ? -1 : a.ramadan.khatm > b.ramadan.khatm ? 1 : near(a, b); });
      h2 += '<p class="hint" style="margin-top:0">' + t('rm_khatm_hint') + '</p>' + (kh.length ? kh.map(function (m) { return row(m, '<b>' + esc(A.fdate(m.ramadan.khatm, { weekday: 'short', day: 'numeric', month: 'short' })) + '</b>', m.ramadan.taraweeh ? t('rm_taraweeh') + ' ' + A.T12(m.ramadan.taraweeh) : ''); }).join('') : '<div class="empty">' + t('rm_none') + '</div>');
    } else {
      var it = list.filter(function (m) { return m.ramadan.itikaf || m.ramadan.nights; }).sort(near);
      h2 += it.length ? it.map(function (m) { var r = m.ramadan; return '<button type="button" class="rmrow" data-act="open" data-id="' + m.id + '"><b>' + esc(L(m.name)) + '</b><span class="sub">' + esc(L(m.area) || '') + '</span>' + (r.itikaf ? '<span><b>' + t('rm_itikaf') + ':</b> <span dir="auto">' + esc(r.itikaf) + '</span></span>' : '') + (r.nights ? '<span><b>' + t('rm_nights') + ':</b> <span dir="auto">' + esc(r.nights) + '</span></span>' : '') + '</button>'; }).join('') : '<div class="empty">' + t('rm_none') + '</div>';
    }
    return h2 + '</div>';
  }

  /* ---------------- committee: times check-up ---------------- */
  function checkupBanner(m) {
    var d = m.times_updated_at ? Math.floor((Date.now() - new Date(m.times_updated_at)) / 864e5) : null;
    if (d != null && d < 14) return '';
    return '<div class="notice warn ckup"><div><b>' + (d == null ? t('ck_never') : t('ck_t', { n: '<bdi>' + d + '</bdi>' })) + '</b><div>' + t('ck_b') + '</div>' +
      '<div class="row" style="margin-top:8px"><button type="button" class="btn s g" data-act="ckok" data-id="' + m.id + '">✓ ' + t('ck_yes') + '</button><button type="button" class="btn s o" data-act="ckupd">' + t('ck_update') + '</button></div></div></div>';
  }

  /* ---------------- committee: Janazah notice ---------------- */
  function janazahEditor(m) {
    var l = upcomingJz(m);
    var h = '<div class="sec jzed"><h3 class="h3">۞ ' + t('jz_post') + '</h3><p class="hint" style="margin-top:0">' + t('jz_post_hint') + '</p>';
    if (l.length) h += l.map(function (j) { return '<div class="eidadm"><div><b>' + dayWord(j.date) + ' · ' + jzWhen(j) + '</b>' + (j.deceased ? '<div class="sub" dir="auto">' + esc(j.deceased) + '</div>' : '') + '</div><button type="button" class="btn s r" data-act="jzdel" data-id="' + esc(j.id) + '">' + t('remove') + '</button></div>'; }).join('');
    h += '<form class="f" data-rform="janazah" data-id="' + m.id + '">' +
      '<div class="two"><label>' + t('date') + '<select name="date"><option value="' + today() + '">' + t('jz_today') + '</option><option value="' + addDays(1) + '">' + t('jz_tomorrow') + '</option><option value="' + addDays(2) + '">' + esc(A.fdate(addDays(2), { weekday: 'short', day: 'numeric', month: 'short' })) + '</option></select></label>' +
      '<label>' + t('jz_after_l') + '<select name="after"><option value="">' + t('jz_set_time') + '</option>' + PR.map(function (p) { return '<option value="' + p + '"' + (p === 'asr' ? ' selected' : '') + '>' + t('jz_after', { p: t('p_' + p) }) + '</option>'; }).join('') + '</select></label></div>' +
      '<label>' + t('jz_time_l') + '<input type="time" name="time"></label>' +
      '<label>' + t('jz_name_l') + '<input name="deceased" maxlength="120" dir="auto" placeholder="' + esc(t('jz_name_ph')) + '"></label>' +
      '<label>' + t('jz_burial_l') + '<input name="burial" maxlength="160" dir="auto" placeholder="' + esc(t('jz_burial_ph')) + '"></label>' +
      '<label>' + t('jz_note_l') + '<input name="note" maxlength="300" dir="auto"></label>' +
      '<button class="btn g">' + t('jz_send') + '</button><p class="hint">' + t('jz_send_hint') + '</p></form></div>';
    return h;
  }

  /* ---------------- committee: Ramadan plan ---------------- */
  function ramadanEditor(m) {
    var y = planYear(), r = (m.ramadan && m.ramadan.year === y) ? m.ramadan : {};
    function opt(v, cur) { return '<option value="' + v + '"' + (String(cur || '') === String(v) ? ' selected' : '') + '>' + (v ? v : '–') + '</option>'; }
    return '<div class="sec"><h3 class="h3">☪ ' + t('rm_plan', { y: '<bdi>' + y + '</bdi>' }) + '</h3><p class="hint" style="margin-top:0">' + t('rm_plan_hint') + '</p>' +
      '<form class="f" data-rform="ramadan" data-id="' + m.id + '" data-y="' + y + '">' +
      '<div class="two"><label>' + t('rm_taraweeh_l') + '<input type="time" name="taraweeh" value="' + (r.taraweeh || '') + '"></label>' +
      '<label>' + t('rm_rakats_l') + '<select name="rakats">' + ['', 8, 12, 20].map(function (v) { return opt(v, r.rakats); }).join('') + '</select></label></div>' +
      '<div class="two"><label>' + t('rm_paras_l') + '<select name="paras">' + ['', 0.5, 1, 1.5, 2, 3, 5, 10].map(function (v) { return opt(v, r.paras); }).join('') + '</select></label>' +
      '<label>' + t('rm_khatm_l') + '<input type="date" name="khatm" value="' + (r.khatm || '') + '"></label></div>' +
      '<label>' + t('rm_itikaf_l') + '<textarea name="itikaf" rows="2" maxlength="300" dir="auto" placeholder="' + esc(t('rm_itikaf_ph')) + '">' + esc(r.itikaf || '') + '</textarea></label>' +
      '<label>' + t('rm_nights_l') + '<textarea name="nights" rows="2" maxlength="400" dir="auto" placeholder="' + esc(t('rm_nights_ph')) + '">' + esc(r.nights || '') + '</textarea></label>' +
      '<label>' + t('rm_note_l') + '<input name="note" maxlength="300" dir="auto" value="' + esc(r.note || '') + '"></label>' +
      '<button class="btn g">' + t('rm_save') + '</button><p class="hint">' + t('rm_eid_hint') + '</p></form></div>';
  }

  /* ---------------- account: Sehri / Iftar alerts ---------------- */
  function alertsBlock() {
    if (!S.user) return '';
    var r = (S.settings && S.settings.ramadan) || {}, home = window.MF_TV && window.MF_TV.homeId() && A.byId(window.MF_TV.homeId());
    return '<h3 class="h3 sp">☪ ' + t('rm_alerts') + '</h3><div class="acard"><form class="f" data-rform="alerts">' +
      '<label>' + t('rm_sehri_alert') + '<select name="sehri">' + [['', 'rm_off'], ['15', ''], ['30', ''], ['45', ''], ['60', '']].map(function (x) { return '<option value="' + x[0] + '"' + (String(r.sehri || '') === x[0] ? ' selected' : '') + '>' + (x[1] ? t(x[1]) : t('acc_min_before', { n: x[0] })) + '</option>'; }).join('') + '</select></label>' +
      '<label class="chk"><input type="checkbox" name="iftar"' + (r.iftar ? ' checked' : '') + '> ' + t('rm_iftar_alert') + '</label>' +
      '<p class="hint" style="margin:0">' + (home ? t('rm_alerts_hint', { m: esc(L(home.name)) }) : t('rm_alerts_nohome')) + '</p><button class="btn o">' + t('acc_save_settings') + '</button></form></div>';
  }

  /* ---------------- events ---------------- */
  async function refreshAdmin(msg) { await A.refreshMine(); await A.reloadList(); A.toast(msg); A.render(); }
  function act(a, b) {
    var id = b.getAttribute('data-id'), v = b.getAttribute('data-v');
    switch (a) {
      case 'rmopen': A.go('ramadan'); return true;
      case 'jzopen': A.go('janazah'); return true;
      case 'rmtab': RV.tab = v; A.render(); return true;
      case 'ckok': API.confirmTimes(id).then(function () { return refreshAdmin(t('ck_done')); }, function (e) { A.toast(esc(e.message)); }); return true;
      case 'ckupd': { var f = document.querySelector('[data-form="times"] input[type=time]'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return true; }
      case 'jzdel': if (!confirm(t('jz_del_q'))) return true; API.deleteJanazah(id).then(function () { return refreshAdmin(t('jz_deleted')); }, function (e) { A.toast(esc(e.message)); }); return true;
    }
    return false;
  }
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('[data-rform]'); if (!f) return; e.preventDefault();
    var k = f.getAttribute('data-rform'), d = new FormData(f), btn = f.querySelector('button:not([type=button])');
    function val(n) { return String(d.get(n) || '').trim(); }
    if (btn) btn.disabled = true;
    try {
      if (k === 'janazah') {
        var after = val('after'), time = val('time');
        if (!after && !time) { A.toast(t('jz_need_when')); return; }
        await API.saveJanazah(f.getAttribute('data-id'), { date: val('date'), after: after || null, time: time || null, deceased: val('deceased'), burial: val('burial'), note: val('note') });
        f.reset(); await refreshAdmin(t('jz_sent'));
      } else if (k === 'ramadan') {
        await API.saveRamadan(f.getAttribute('data-id'), { year: +f.getAttribute('data-y'), taraweeh: val('taraweeh'), rakats: +val('rakats') || null, paras: +val('paras') || null, khatm: val('khatm'), itikaf: val('itikaf'), nights: val('nights'), note: val('note') });
        await refreshAdmin(t('rm_saved'));
      } else if (k === 'alerts') {
        S.settings = S.settings || {}; S.settings.ramadan = { sehri: +val('sehri') || null, iftar: d.get('iftar') === 'on' };
        try { localStorage.setItem('mf_settings', JSON.stringify(S.settings)); } catch (er) {}
        if (S.user && API.saveSettings) await API.saveSettings(S.settings);
        A.toast(t('rm_alerts_saved'));
      }
    } catch (er) { A.toast(esc((er && er.message) || t('err_generic'))); }
    finally { if (btn) btn.disabled = false; }
  });

  window.MF_RAM = { season: season, hijri: hijri, mosqueBlocks: mosqueBlocks, homeBanners: homeBanners, view: view, checkupBanner: checkupBanner, janazahEditor: janazahEditor, ramadanEditor: ramadanEditor, alertsBlock: alertsBlock, tvRow: tvRow, hcLine: hcLine, tickerItems: tickerItems, act: act };
})();
