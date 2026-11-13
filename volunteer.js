// Volunteers: apply, then work through Google's mosques near them that are not yet on Mosque Info.
// A volunteer claims a mosque, visits it, photographs the timetable board, and sends it for checking.
// Their entries stay hidden until the super admin verifies them.
// Only Google place IDs and our visit status are stored; names and locations are fetched from Google each time.
(function () {
  'use strict';
  var A = window.MF_APP, API = window.MF_API, C = window.MF_CONFIG || {}, U = window.MF_UTIL;
  if (!A) return;
  var S = A.state, t = A.t, esc = A.esc, L = A.L;
  var STALE = 48 * 3600000;
  var V = { uid: null, me: undefined, center: null, radius: 2000, places: null, status: {}, loading: false, err: null, entry: null, pid: null, entries: [], filter: 'todo', sup: null };

  function hav(a, b) { var R = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r, x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function km(m) { return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km'; }
  function syncUser() { var id = S.user && S.user.id; if (id !== V.uid) { V.uid = id; V.me = undefined; V.places = null; V.status = {}; V.entry = null; V.entries = []; V.filter = 'todo'; V.sup = null; } }
  async function loadMe() {
    syncUser(); if (!S.user) { V.me = null; return; }
    try { V.me = await API.volunteerMe(); } catch (e) { V.me = null; }
    if (V.me && V.me.status === 'approved') { try { V.entries = await API.volMyEntries(); } catch (e) {} }
    A.render();
  }
  function isVol() { syncUser(); return !!(V.me && V.me.status === 'approved'); }

  /* ---------------- Account card and application ---------------- */
  function accountCard() {
    syncUser();
    if (V.me === undefined) { V.me = null; loadMe(); return ''; }
    var v = V.me, h = '<h3 class="h3 sp">' + t('v_title') + '</h3>';
    if (v && v.status === 'approved') return h + '<button type="button" class="arow" data-act="vopen"><span class="aico vol">' + A.icon.search + '</span><span><b>' + t('v_worklist') + '</b><span class="sub">' + t('v_worklist_b') + '</span></span><span class="chev">›</span></button>';
    h += '<div class="acard">';
    if (v && v.status === 'pending') h += '<div class="reqs"><b>' + t('v_request') + '</b> <span class="st pending">' + t('st_pending') + '</span></div><p class="sub">' + t('v_pending_b') + '</p>';
    else if (v && v.status === 'suspended') h += '<div class="reqs"><b>' + t('v_request') + '</b> <span class="st suspended">' + t('v_suspended') + '</span></div>' + (v.note ? '<p class="sub">' + esc(v.note) + '</p>' : '');
    else {
      if (v && v.status === 'rejected') h += '<div class="reqs"><b>' + t('v_request') + '</b> <span class="st rejected">' + t('st_rejected') + '</span>' + (v.note ? '<div class="sub">' + esc(v.note) + '</div>' : '') + '</div>';
      h += '<p class="sub">' + t('v_invite') + '</p><button type="button" class="btn s o" data-act="vapply">' + t('v_apply') + '</button>';
    }
    return h + '</div>';
  }
  function applyModal() {
    A.modal('<h2>' + t('v_apply') + '</h2><p class="sub">' + t('v_apply_b') + '</p><form class="f" data-vform="apply">' +
      '<label>' + t('acc_full_name') + '<input name="name" required minlength="2" maxlength="80" value="' + esc((S.user && S.user.name) || '') + '"></label>' +
      '<label>' + t('acc_mobile') + '<input name="phone" type="tel" required pattern="\\+?[0-9 ]{10,16}" placeholder="+91 98xxx xxxxx"></label>' +
      '<label>' + t('v_area') + '<input name="area" maxlength="120" placeholder="' + esc(t('v_area_ph')) + '"></label>' +
      '<label class="cb und"><input type="checkbox" name="und" required> <span>' + t('v_undertaking') + '</span></label>' +
      '<div class="row"><button class="btn g">' + t('v_send') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div></form>');
  }

  /* ---------------- Finding Google's mosques ---------------- */
  async function googleNearby(center, radius) {
    if (API.mode === 'demo') {
      await new Promise(function (r) { setTimeout(r, 250); });
      return (window.MF_DEMO_SURVEY || []).filter(function (p) { return hav(center, p) <= radius; });
    }
    if (!C.GOOGLE_MAPS_KEY) throw new Error(t('v_need_maps'));
    await A.ensureMap();
    for (var i = 0; i < 40 && !(window.google && google.maps && google.maps.importLibrary); i++) await new Promise(function (r) { setTimeout(r, 250); });
    var lib = await google.maps.importLibrary('places');
    var res = await lib.Place.searchNearby({
      fields: ['id', 'displayName', 'location', 'formattedAddress'],
      locationRestriction: { center: center, radius: radius },
      includedPrimaryTypes: ['mosque'], maxResultCount: 20,
      rankPreference: lib.SearchNearbyRankPreference.DISTANCE
    });
    return (res.places || []).map(function (p) { return { place_id: p.id, name: p.displayName || '', address: p.formattedAddress || '', lat: p.location.lat(), lng: p.location.lng() }; });
  }
  function here(then) {
    function fallback() { V.center = S.loc || C.CITY_CENTER || { lat: 12.8452, lng: 77.6602 }; A.toast(t('v_using_center')); then(); }
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(function (p) { V.center = { lat: p.coords.latitude, lng: p.coords.longitude }; S.loc = V.center; then(); }, fallback, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  }
  async function search() {
    V.loading = true; V.err = null; A.render();
    try {
      var ps = await googleNearby(V.center, V.radius);
      ps.forEach(function (p) { p.d = hav(V.center, p); });
      V.places = ps.sort(function (a, b) { return a.d - b.d; });
      V.status = await API.surveyStatus(ps.map(function (p) { return p.place_id; }));
      V.entries = await API.volMyEntries();
    } catch (e) { console.error(e); V.err = (e && e.message) || t('err_generic'); }
    V.loading = false; A.render();
  }
  function stateOf(p) {
    var reg = S.list.filter(function (m) { return m.place_id === p.place_id; })[0];
    if (reg) return { k: 'listed', m: reg };
    var s = V.status[p.place_id];
    if (!s) return { k: 'todo' };
    if (s.status === 'done') return { k: s.mstatus === 'verified' ? 'listed' : 'waiting', s: s };
    if (s.status === 'not_mosque' || s.status === 'closed') return { k: 'skip', s: s };
    var mine = s.by === V.uid, stale = Date.now() - new Date(s.at).getTime() > STALE;
    if (mine) return { k: 'mine', s: s };
    return stale ? { k: 'todo', s: s } : { k: 'other', s: s };
  }

  /* ---------------- Screens ---------------- */
  function head(title, sub) { return '<div class="hhead"><div><button type="button" class="link back" data-act="' + (V.entry ? 'vback' : 'goaccount') + '">‹ ' + t('back') + '</button><h1>' + title + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div></div>'; }
  function view() {
    syncUser();
    if (!S.user) return head(t('v_worklist')) + '<div class="sec"><div class="notice warn"><div>' + t('acc_signin_first') + '</div></div><button type="button" class="btn" data-act="signin">' + t('acc_sign_in') + '</button></div>';
    if (V.me === undefined) { V.me = null; loadMe(); return head(t('v_worklist')) + '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>'; }
    if (V.entry) return entryView(); // anyone filling in the times of a mosque they just added
    if (!isVol()) return head(t('v_worklist')) + '<div class="sec"><div class="notice warn"><div>' + t('v_not_vol') + '</div></div><button type="button" class="btn" data-act="goaccount">' + t('nav_account') + '</button></div>';
    return V.entry ? entryView() : listView();
  }
  function listView() {
    var h = head(t('v_worklist'), t('v_sub'));
    h += '<div class="vbar"><button type="button" class="btn" data-act="vsearch">' + A.icon.loc + t(V.places ? 'v_search_again' : 'v_search') + '</button>' +
      '<select class="sel" data-act="vradius" aria-label="' + esc(t('v_radius')) + '">' + [1000, 2000, 5000].map(function (r) { return '<option value="' + r + '"' + (V.radius === r ? ' selected' : '') + '>' + t('v_within', { n: r / 1000 }) + '</option>'; }).join('') + '</select></div>';
    if (V.loading) return h + '<div class="empty"><span class="spin"></span> ' + t('v_searching') + '</div>';
    if (V.err) h += '<div class="sec"><div class="notice err"><div>' + esc(V.err) + '</div></div></div>';
    if (V.places) {
      var rows = V.places.map(function (p) { return { p: p, st: stateOf(p) }; });
      var cnt = {}; rows.forEach(function (r) { cnt[r.st.k] = (cnt[r.st.k] || 0) + 1; });
      var F = [['todo', 'v_f_todo', (cnt.todo || 0) + (cnt.mine || 0)], ['waiting', 'v_f_waiting', cnt.waiting || 0], ['listed', 'v_f_listed', cnt.listed || 0], ['other', 'v_f_other', (cnt.other || 0) + (cnt.skip || 0)]];
      h += '<div class="chips">' + F.map(function (f) { return '<button type="button" class="chip' + (V.filter === f[0] ? ' on' : '') + '" data-act="vfilter" data-v="' + f[0] + '">' + t(f[1]) + ' <bdi>' + f[2] + '</bdi></button>'; }).join('') + '</div>';
      var show = rows.filter(function (r) { return V.filter === 'todo' ? (r.st.k === 'todo' || r.st.k === 'mine') : V.filter === 'other' ? (r.st.k === 'other' || r.st.k === 'skip') : r.st.k === V.filter; })
        .sort(function (a, b) { return (a.st.k === 'mine' ? 0 : 1) - (b.st.k === 'mine' ? 0 : 1) || a.p.d - b.p.d; });
      h += '<div class="vlist">' + (show.length ? show.map(rowHtml).join('') : '<div class="empty">' + t(V.filter === 'todo' ? 'v_all_done' : 'v_none') + '</div>') + '</div>';
      if (V.places.length >= 20) h += '<p class="hint" style="margin:0 16px 12px">' + t('v_max20') + '</p>';
      if (API.mode !== 'demo') h += '<p class="gattr">Places data © Google</p>';
    } else h += '<div class="sec"><div class="notice"><div>' + t('v_how') + '</div></div></div>';
    if (V.entries.length) {
      h += '<h3 class="h3 sp" style="margin:16px">' + t('v_your_entries', { n: V.entries.length }) + '</h3><div class="vlist">' + V.entries.map(function (m) {
        var live = m.status === 'verified';
        return '<div class="vrow"><div class="vb"><b>' + esc(L(m.name)) + '</b><span class="sub">' + esc(L(m.area) || '') + '</span></div><span class="st ' + (live ? 'verified' : 'pending') + '">' + t(live ? 'v_live' : 'v_waiting') + '</span>' +
          (live ? '' : '<button type="button" class="btn s o" data-act="vcontinue" data-id="' + m.id + '">' + t('eid_edit') + '</button>') + '</div>';
      }).join('') + '</div>';
    }
    return h;
  }
  function rowHtml(r) {
    var p = r.p, k = r.st.k, pid = esc(p.place_id);
    var dir = 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lng + '&destination_place_id=' + encodeURIComponent(p.place_id);
    var badge = { todo: '', mine: '<span class="st vmine">' + t('v_s_mine') + '</span>', waiting: '<span class="st pending">' + t('v_waiting') + '</span>', listed: '<span class="st verified">' + t('v_s_listed') + '</span>', other: '<span class="st">' + t('v_s_other') + '</span>', skip: '<span class="st">' + t(r.st.s && r.st.s.status === 'closed' ? 'v_s_closed' : 'v_s_notmosque') + '</span>' }[k];
    var h = '<div class="vrow' + (k === 'mine' ? ' mine' : '') + '"><div class="vb"><b>' + esc(p.name) + '</b><span class="sub">' + esc(p.address) + ' · ' + km(p.d) + '</span>' + (badge ? '<div>' + badge + '</div>' : '') + '</div>';
    var acts = '<a class="pill sm" href="' + dir + '" target="_blank" rel="noopener">' + A.icon.dir + t('directions') + '</a>';
    if (k === 'todo') acts += '<button type="button" class="btn s" data-act="vclaim" data-v="' + pid + '">' + t('v_claim') + '</button>';
    if (k === 'mine') {
      var cont = r.st.s && r.st.s.mosque_id;
      acts += '<button type="button" class="btn s g" data-act="' + (cont ? 'vcontinue' : 'vadd') + '" data-v="' + pid + '"' + (cont ? ' data-id="' + esc(cont) + '"' : '') + '>' + t(cont ? 'v_continue' : 'v_add') + '</button>' +
        '<button type="button" class="btn s o" data-act="vmark" data-v="' + pid + '" data-s="not_mosque">' + t('v_notmosque') + '</button>' +
        '<button type="button" class="btn s o" data-act="vmark" data-v="' + pid + '" data-s="closed">' + t('v_closed') + '</button>' +
        (cont ? '' : '<button type="button" class="link" data-act="vrelease" data-v="' + pid + '">' + t('v_release') + '</button>');
    }
    if (k === 'listed' && r.st.m) acts += '<button type="button" class="btn s o" data-act="open" data-id="' + r.st.m.id + '">' + t('open_page') + '</button>';
    return h + '<div class="vacts">' + acts + '</div></div>';
  }
  function entryView() {
    var m = V.entry, P = A.P.concat(['jumuah']);
    var h = head(esc(L(m.name)), esc(L(m.area) || ''));
    h += '<div class="sec"><div class="notice"><div>' + t('v_entry_note') + '</div></div>' +
      '<button type="button" class="btn o wide" data-act="ocr" data-who="committee" data-id="' + m.id + '">' + A.icon.camera + t('c_read_photo') + '</button></div>' +
      '<form class="sec" data-xform="vtimes" data-id="' + m.id + '"><div class="tgrid"><span></span><span class="gh">' + t('azan') + '</span><span class="gh">' + t('jamat') + '</span><span class="gh">' + t('jamat2') + '</span>' +
      P.map(function (k) { var x = m.times[k] || {}; return '<span class="gl">' + A.pn(k) + '</span><input type="time" name="' + k + '_azan" value="' + (x.azan || '') + '"' + (k === 'jumuah' ? '' : ' required') + '><input type="time" name="' + k + '_jamat" value="' + (x.jamat || '') + '"' + (k === 'jumuah' ? '' : ' required') + '><input type="time" name="' + k + '_jamat2" value="' + (x.jamat2 || '') + '">'; }).join('') +
      '</div><p class="hint">' + t('v_entry_hint') + '</p><button class="btn g wide">' + t('v_submit') + '</button></form>';
    return h;
  }
  async function openEntry(m, pid) {
    S.my = S.my.filter(function (x) { return x.id !== m.id; }).concat([m]); // lets the photo reader find it
    V.entry = m; V.pid = pid; A.render(); var v = document.getElementById('view'); if (v) v.scrollTop = 0;
  }

  /* ---------------- anyone can add a Google mosque from the map; the super admin approves it ---------------- */
  async function fetchPlace(p, done) {
    if (!p || p.name || p.fetching) return; p.fetching = true;
    try {
      if (!p.place_id || String(p.place_id).indexOf('demo') === 0 || !(window.google && google.maps && google.maps.importLibrary)) return;
      var lib = await google.maps.importLibrary('places'), pl = new lib.Place({ id: p.place_id });
      await pl.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      p.name = pl.displayName || ''; p.address = pl.formattedAddress || '';
      if (pl.location) { p.lat = pl.location.lat(); p.lng = pl.location.lng(); }
      if (done) done();
    } catch (e) { /* the form still works without the name */ } finally { p.fetching = false; }
  }
  function addPlace(p) {
    if (!p) return;
    if (!S.user) { A.toast(t('ap_signin')); if (window.MF_ACC) window.MF_ACC.openAuth(); else A.go('account'); return; }
    var sup = !!S.super, area = String(p.address || '').split(',').slice(0, 2).join(',').trim();
    startWiz(p, area); return; // everyone adds step by step; super admins' go live straight away
    A.modal('<h2>' + t('ap_add') + '</h2><p class="sub">' + t(sup ? 'ap_sub_super' : 'ap_sub_user') + '</p>' +
      '<form class="f" data-xform="addplace"><label>' + t('mosque_name') + '<input name="name" required maxlength="120" value="' + esc(p.name || '') + '"></label>' +
      '<label>' + t('acc_area') + '<input name="area" maxlength="120" value="' + esc(area) + '"></label>' +
      '<div class="row"><button class="btn g">' + t('ap_add') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div>' +
      '<p class="hint" style="margin:6px 0 0">' + t('ap_committee_q') + ' <button type="button" class="link" data-act="claim">' + t('ap_committee') + '</button></p></form>');
    V.adding = p;
  }


  /* ---------------- Add a mosque: one question at a time ---------------- */
  var FAC = ['women_section', 'wudu_area', 'parking', 'wheelchair_access', 'air_conditioned'];
  function startWiz(p, area) {
    V.wiz = { p: p, i: 0, busy: false, files: [], d: { name: p.name || '', name_ur: '', area: area || '', address: p.address || '', tmode: null, times: {}, fac: {}, phone: '', note: '', cname: (S.user && S.user.name) || '' } };
    if (A.timeGuessWarm) A.timeGuessWarm({ id: 'g', lat: p.lat, lng: p.lng, tz: 'Asia/Kolkata' });
    A.closeModal(); A.go('survey');
  }
  function wizSteps() {
    var w = V.wiz, l = ['name', 'area', 'timesq'];
    if (w.d.tmode === 'type') l.push('times');
    FAC.forEach(function (k) { l.push('fac:' + k); });
    return l.concat(['photos', 'phone', 'note', 'you', 'review']);
  }
  function wizField(lab, inner, hint) { return '<label class="wz-f"><span>' + lab + '</span>' + inner + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
  function wizView() {
    var w = V.wiz, d = w.d;
    if (w.done) {
      return '<div class="wz wz-done"><div class="wz-dua" lang="ar" dir="rtl">جَزَاكَ ٱللَّٰهُ خَيْرًا</div><div class="wz-tr">Jazākallāhu khayran</div><p class="wz-mean">' + t('wz_dua_mean') + '</p>' +
        '<div class="wz-card"><b>' + esc(d.name) + '</b><p>' + t(w.live ? 'wz_live_msg' : 'wz_review_msg') + '</p>' + (w.warn ? '<p class="wz-warn">' + esc(w.warn) + '</p>' : '') + '</div>' +
        (w.live && w.mid ? '<button type="button" class="btn wide" data-act="wizopen">' + t('wz_open') + '</button><button type="button" class="btn o wide" data-act="wizexit" style="margin-top:10px">' + t('wz_back_map') + '</button></div>' : '<button type="button" class="btn wide" data-act="wizexit">' + t('wz_back_map') + '</button></div>');
    }
    var steps = wizSteps(), id = steps[w.i] || 'review', n = steps.length, pct = Math.round((w.i + 1) / n * 100), body = '', q = '', foot = 'next', skip = false;
    if (id === 'name') { q = t('wz_q_name'); body = wizField(t('mosque_name'), '<input name="name" required maxlength="120" value="' + esc(d.name) + '">') + wizField(t('wz_name_ur'), '<input name="name_ur" dir="rtl" lang="ur" maxlength="120" value="' + esc(d.name_ur) + '">'); }
    else if (id === 'area') { q = t('wz_q_area'); body = wizField(t('acc_area'), '<input name="area" maxlength="120" value="' + esc(d.area) + '">', t('wz_area_h')) + wizField(t('wz_address'), '<textarea name="address" rows="3" maxlength="300">' + esc(d.address) + '</textarea>') + '<p class="wz-pin">' + A.icon.pin + t('wz_pin') + '</p>'; }
    else if (id === 'timesq') { q = t('wz_q_times'); foot = null;
      body = '<p class="wz-sub">' + t('wz_times_sub') + '</p><div class="wz-ch">' + [['type', 'wz_times_yes'], ['skip', 'wz_times_no']].map(function (c) { return '<button type="button" class="wz-opt' + (d.tmode === c[0] ? ' on' : '') + '" data-act="wiztm" data-v="' + c[0] + '">' + t(c[1]) + '</button>'; }).join('') + '</div>'; }
    else if (id === 'times') { q = t('wz_q_times2');
      body = '<div class="tgrid wz-tg"><span></span><span class="gh">' + t('azan') + '</span><span class="gh">' + t('jamat') + '</span>' + A.P.concat(['jumuah']).map(function (k) { var x = d.times[k] || {}; return '<span class="gl">' + A.pn(k) + '</span><input type="time" name="' + k + '_azan" value="' + esc(x.azan || '') + '" aria-label="' + esc(A.pn(k) + ' ' + t('azan')) + '"><input type="time" name="' + k + '_jamat" value="' + esc(x.jamat || '') + '" aria-label="' + esc(A.pn(k) + ' ' + t('jamat')) + '">'; }).join('') + '</div><p class="wz-sub">' + t('wz_times_part') + '</p>'; skip = true; }
    else if (id.indexOf('fac:') === 0) { var k = id.slice(4); q = t('wz_q_' + k); foot = null;
      body = '<div class="wz-ch">' + [['yes', 'wz_yes'], ['no', 'wz_no'], ['unk', 'wz_unsure']].map(function (c) { return '<button type="button" class="wz-opt' + (d.fac[k] === c[0] ? ' on' : '') + '" data-act="wizfac" data-k="' + k + '" data-v="' + c[0] + '">' + t(c[1]) + '</button>'; }).join('') + '</div>'; }
    else if (id === 'photos') { q = t('wz_q_photos'); skip = true;
      body = '<p class="wz-sub">' + t('wz_photos_sub') + '</p><div class="wz-ph">' + w.files.map(function (f, i) { return '<span class="wz-th"><img src="' + f.url + '" alt=""><button type="button" data-act="wizrmph" data-v="' + i + '" aria-label="' + esc(t('remove')) + '">×</button></span>'; }).join('') +
        (w.files.length < 5 ? '<label class="wz-add">' + A.icon.camera + '<span>' + t('wz_add_ph') + '</span><input type="file" accept="image/*" multiple data-wizfile hidden></label>' : '') + '</div><p class="hint">' + t('c_photo_rule') + '</p>'; }
    else if (id === 'phone') { q = t('wz_q_phone'); skip = true; body = wizField(t('wz_phone'), '<input name="phone" type="tel" inputmode="tel" maxlength="20" value="' + esc(d.phone) + '">', t('wz_phone_h')); }
    else if (id === 'note') { q = t('wz_q_note'); skip = true; body = wizField(t('wz_note'), '<textarea name="note" rows="4" maxlength="500" placeholder="' + esc(t('wz_note_ph')) + '">' + esc(d.note) + '</textarea>'); }
    else if (id === 'you') { q = t('wz_q_you'); body = wizField(t('wz_your_name'), '<input name="cname" maxlength="40" value="' + esc(d.cname) + '">', t('wz_you_h')); }
    else if (id === 'review') { q = t('wz_q_review'); foot = 'submit';
      // only prayers with both azan and jamat are saved (azan is required in the database), so list exactly those
      var tn = A.P.concat(['jumuah']).filter(function (k) { return d.times[k] && d.times[k].azan && d.times[k].jamat; });
      var half = A.P.concat(['jumuah']).filter(function (k) { var x = d.times[k]; return x && !!x.azan !== !!x.jamat; });
      var fy = FAC.filter(function (k) { return d.fac[k] === 'yes'; });
      function row(lab, val, go) { return '<button type="button" class="wz-rv" data-act="wizgo" data-v="' + go + '"><span>' + lab + '</span><b>' + val + '</b><i>' + t('edit') + '</i></button>'; }
      body = '<div class="wz-card">' + row(t('mosque_name'), esc(d.name) + (d.name_ur ? ' · <bdi lang="ur">' + esc(d.name_ur) + '</bdi>' : ''), 'name') + row(t('acc_area'), esc(d.area || '—'), 'area') +
        row(t('wz_times'), (tn.length ? tn.map(function (k) { return A.pn(k) + ' ' + A.T12(d.times[k].jamat); }).join(', ') : t('wz_none')) + (half.length ? '<small class="wz-warn">' + t('wz_need_both', { p: half.map(function (k) { return A.pn(k); }).join(', ') }) + '</small>' : ''), 'timesq') +
        row(t('wz_facilities'), fy.length ? fy.map(function (k) { return t('f_' + k); }).join(', ') : t('wz_none'), 'fac:' + FAC[0]) +
        row(t('wz_photos'), w.files.length ? String(w.files.length) : t('wz_none'), 'photos') + row(t('wz_phone'), esc(d.phone || '—'), 'phone') +
        row(t('wz_note'), esc(d.note || '—'), 'note') + row(t('wz_your_name'), esc(d.cname || '—'), 'you') + '</div><p class="hint">' + t(S.super ? 'wz_submit_h_sup' : 'wz_submit_h') + '</p>'; }
    return '<div class="wz"><div class="wz-top"><button type="button" class="iconbtn" data-act="wizback" aria-label="' + esc(t('back')) + '">' + A.icon.back + '</button><div class="wz-bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div><button type="button" class="link" data-act="wizexit">' + t('cancel') + '</button></div>' +
      '<p class="wz-k">' + t('wz_adding', { n: esc(d.name || t('wz_new')) }) + '</p><h1 class="wz-q">' + q + '</h1>' +
      '<form class="wz-form" data-xform="wiz" novalidate data-glat="' + w.p.lat + '" data-glng="' + w.p.lng + '">' + body +
      (foot ? '<div class="wz-foot">' + (skip ? '<button type="button" class="btn o" data-act="wizskip">' + t('wz_skip') + '</button>' : '') + '<button class="btn' + (foot === 'submit' ? ' g' : '') + '"' + (w.busy ? ' disabled' : '') + '>' + t(foot === 'submit' ? (w.busy ? 'wz_sending' : S.super ? 'wz_submit_sup' : 'wz_submit') : 'wz_next') + '</button></div>' : '') +
      '</form></div>';
  }
  function wizRead(f) { // keep what was typed on this screen
    var w = V.wiz, d = w.d, fd = new FormData(f);
    ['name', 'name_ur', 'area', 'address', 'phone', 'note', 'cname'].forEach(function (k) { if (fd.has(k)) d[k] = String(fd.get(k) || '').trim(); });
    if (fd.has('fajr_azan')) A.P.concat(['jumuah']).forEach(function (k) { d.times[k] = { azan: String(fd.get(k + '_azan') || ''), jamat: String(fd.get(k + '_jamat') || '') }; });
  }
  function wizMove(by) { var w = V.wiz; w.i = Math.max(0, Math.min(wizSteps().length - 1, w.i + by)); A.render(); var v = document.getElementById('view'); if (v) v.scrollTop = 0; window.scrollTo(0, 0); }
  async function wizSubmit() {
    var w = V.wiz, d = w.d, p = w.p; if (w.busy) return; w.busy = true; A.render();
    try {
      var m = S.super
        ? { id: await API.addMosque({ name_en: d.name, area_en: d.area || null, lat: p.lat, lng: p.lng, google_place_id: p.place_id || null }) }
        : await API.volAddMosque({ place_id: p.place_id || null, name: d.name, area: d.area, address: d.address || null, lat: p.lat, lng: p.lng });
      w.mid = m.id; w.live = !!S.super;
      var f = { name_ur: d.name_ur || null, address_en: d.address || null, phone: d.phone || null, contrib_name: d.cname || null, contrib_note: d.note || null };
      FAC.forEach(function (k) { f[k] = d.fac[k] === 'yes'; });
      try { await API.updatePending(m.id, f); } catch (e) { w.warn = t('wz_part_fail'); }
      var rows = A.P.concat(['jumuah']).filter(function (k) { return d.times[k] && d.times[k].azan && d.times[k].jamat; }).map(function (k) { return { prayer: k, azan: d.times[k].azan, jamat: d.times[k].jamat, jamat2: null }; });
      if (rows.length) { try { await API.saveTimes(m.id, rows, U.today()); } catch (e) { w.warn = t('wz_part_fail'); } }
      if (w.files.length) { try { var bl = []; for (var i = 0; i < w.files.length; i++) bl.push(window.MF_COMM ? await window.MF_COMM.compress(w.files[i].file) : w.files[i].file); await API.uploadPhotos(m.id, bl, { name: d.cname || null }); } catch (e) { w.warn = t('wz_photo_fail'); } }
      if (w.live) { try { await A.reloadList(); } catch (e) {} }
      w.busy = false; w.done = true; A.render(); window.scrollTo(0, 0);
    } catch (x) {
      w.busy = false; A.render();
      A.toast(/duplicate|unique/i.test(x.message || '') ? t('ap_exists') : esc(x.message || t('err_generic')));
    }
  }
  function wizAct(a, b) {
    var w = V.wiz; if (!w) return false; var v = b.getAttribute('data-v');
    var f = document.querySelector('form[data-xform="wiz"]'); if (f && a !== 'wizexit') wizRead(f);
    switch (a) {
      case 'wizback': if (w.done) { wizExit(); return true; } if (w.i === 0) { wizExit(); return true; } wizMove(-1); return true;
      case 'wizexit': wizExit(); return true;
      case 'wizopen': { var om = A.byId(w.mid); V.wiz = null; if (om) A.go('m-' + om.slug); else A.go('map'); return true; }
      case 'wizskip': wizMove(1); return true;
      case 'wiztm': w.d.tmode = v; if (v !== 'type') w.d.times = {}; wizMove(1); return true;
      case 'wizfac': w.d.fac[b.getAttribute('data-k')] = v; wizMove(1); return true;
      case 'wizrmph': var x = w.files.splice(+v, 1)[0]; if (x) URL.revokeObjectURL(x.url); A.render(); return true;
      case 'wizgo': w.i = Math.max(0, wizSteps().indexOf(v)); A.render(); return true;
    }
    return false;
  }
  function wizExit() { var w = V.wiz; if (w) w.files.forEach(function (f) { URL.revokeObjectURL(f.url); }); V.wiz = null; A.go('map'); }
  document.addEventListener('change', function (e) {
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-wizfile') || !V.wiz) return;
    var w = V.wiz; Array.prototype.slice.call(e.target.files || []).slice(0, 5 - w.files.length).forEach(function (fl) { w.files.push({ file: fl, url: URL.createObjectURL(fl) }); }); A.render();
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-xform="wiz"]'); if (!f || !V.wiz) return; e.preventDefault();
    wizRead(f); var w = V.wiz, d = w.d, id = wizSteps()[w.i];
    if (id === 'name' && d.name.length < 2) { A.toast(t('wz_need_name')); return; }
    if (id === 'times') { var bad = A.P.concat(['jumuah']).filter(function (k) { var x = d.times[k]; return x && x.azan && x.jamat && A.toMin(x.jamat) < A.toMin(x.azan); })[0]; if (bad) { A.toast(t('time_order', { p: A.pn(bad) })); return; } }
    if (id === 'review') { wizSubmit(); return; }
    wizMove(1);
  });

  /* ---------------- Super admin tab ---------------- */
  async function loadSuper() { V.sup = null; try { V.sup = await API.volSuper(); } catch (e) { V.sup = { error: (e && e.message) || t('err_generic') }; } if (S.view === 'super') A.render(); }
  function superCount() { var d = V.sup; return d && !d.error ? d.entries.length + d.volunteers.filter(function (v) { return v.status === 'pending'; }).length : 0; }
  function vname(uid) { var v = V.sup && V.sup.volunteers.filter(function (x) { return x.user_id === uid; })[0]; return v ? v.name : t('v_by_user_name'); }
  function superTab() {
    var d = V.sup;
    if (!d) { loadSuper(); return '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>'; }
    if (d.error) return '<div class="notice err"><div>' + esc(d.error) + '</div></div>';
    var c = d.counts || {}, h = '<div class="vstat"><span><b><bdi>' + (c.done || 0) + '</bdi></b>' + t('v_c_done') + '</span><span><b><bdi>' + (c.claimed || 0) + '</bdi></b>' + t('v_c_claimed') + '</span><span><b><bdi>' + ((c.not_mosque || 0) + (c.closed || 0)) + '</bdi></b>' + t('v_c_skip') + '</span></div>';
    h += '<h3 class="h3">' + t('v_to_check', { n: d.entries.length }) + '</h3>';
    h += d.entries.length ? d.entries.map(function (m) {
      var P = A.P.concat(['jumuah']);
      return '<div class="ib"><div class="ib-h"><b>' + esc(L(m.name)) + '</b> · <span class="sub">' + esc(L(m.area) || '') + '</span></div><div class="sub">' + t('v_by', { n: esc(vname(m.added_by)) }) + (m.times_updated_at ? ' · ' + A.ago(m.times_updated_at) : '') + '</div>' +
        '<table class="pt sm"><tbody>' + P.filter(function (k) { return m.times[k]; }).map(function (k) { return '<tr><td>' + A.pn(k) + '</td><td>' + A.T12(m.times[k].azan) + '</td><td><b>' + A.T12(m.times[k].jamat) + '</b></td></tr>'; }).join('') + '</tbody></table>' +
        (Object.keys(m.times).length ? '' : '<p class="sub">' + t('v_no_times') + '</p>') +
        '<a class="link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + m.lat + ',' + m.lng + (m.place_id ? '&query_place_id=' + encodeURIComponent(m.place_id) : '') + '">' + t('sa_check_map') + '</a>' +
        '<div class="row"><button type="button" class="btn g" data-act="vverify" data-id="' + m.id + '">' + t('v_verify') + '</button><button type="button" class="btn o" data-act="smanage" data-m="' + m.id + '">' + t('v_fix') + '</button><button type="button" class="btn r" data-act="vrejentry" data-id="' + m.id + '">' + t('reject') + '</button></div></div>';
    }).join('') : '<p class="sub">' + t('v_nothing') + '</p>';
    var pend = d.volunteers.filter(function (v) { return v.status === 'pending'; }), rest = d.volunteers.filter(function (v) { return v.status !== 'pending'; });
    h += '<h3 class="h3">' + t('v_apps', { n: pend.length }) + '</h3>' + (pend.length ? pend.map(function (v) {
      return '<div class="ib"><div class="ib-h"><b>' + esc(v.name) + '</b> · <span class="sub">' + A.ago(v.ts) + '</span></div><div class="kv"><span>' + t('acc_mobile') + '</span><b><bdi>' + esc(v.phone) + '</bdi></b><span>' + t('v_area') + '</span><b>' + esc(v.area || '–') + '</b><span>' + t('sa_undertaking') + '</span><b class="ok">✓ ' + t('sa_accepted') + '</b></div>' +
        '<div class="row"><button type="button" class="btn g" data-act="vdecide" data-v="approved" data-id="' + esc(v.user_id) + '">' + t('sa_approve') + '</button><button type="button" class="btn r" data-act="vdecide" data-v="rejected" data-id="' + esc(v.user_id) + '">' + t('reject') + '</button></div><input class="rjn" data-vnote="' + esc(v.user_id) + '" maxlength="300" placeholder="' + esc(t('sa_reject_note')) + '"></div>';
    }).join('') : '<p class="sub">' + t('v_no_apps') + '</p>');
    if (rest.length) h += '<h3 class="h3">' + t('v_team') + '</h3>' + rest.map(function (v) {
      return '<div class="li vteam"><span><b>' + esc(v.name) + '</b> <span class="sub">' + esc(v.area || '') + '</span></span><span class="st ' + v.status + '">' + t(v.status === 'approved' ? 'v_active' : v.status === 'suspended' ? 'v_suspended' : 'st_rejected') + '</span>' +
        (v.status === 'approved' ? '<button type="button" class="link r" data-act="vdecide" data-v="suspended" data-id="' + esc(v.user_id) + '">' + t('v_suspend') + '</button>' : v.status === 'suspended' ? '<button type="button" class="link" data-act="vdecide" data-v="approved" data-id="' + esc(v.user_id) + '">' + t('v_restore') + '</button>' : '') + '</div>';
    }).join('');
    return h;
  }

  /* ---------------- events ---------------- */
  async function run(fn, msg, after) { try { await fn(); if (msg) A.toast(msg); if (after) await after(); } catch (e) { A.toast(esc((e && e.message) || t('err_generic'))); } A.render(); }
  async function refresh() { V.status = await API.surveyStatus((V.places || []).map(function (p) { return p.place_id; })); V.entries = await API.volMyEntries(); }
  function act(a, b) {
    if (a.indexOf('wiz') === 0 && wizAct(a, b)) return true;
    var v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
    var place = V.places && V.places.filter(function (p) { return p.place_id === v; })[0];
    switch (a) {
      case 'vopen': A.go('survey'); return true;
      case 'addplace': addPlace(S.place); return true;
      case 'vapply': applyModal(); return true;
      case 'vsearch': here(search); return true;
      case 'vradius': V.radius = +b.value || 2000; if (V.center) search(); return true;
      case 'vfilter': V.filter = v; A.render(); return true;
      case 'vclaim': run(function () { return API.claimPlace(v); }, t('v_claimed'), refresh); return true;
      case 'vrelease': run(function () { return API.releasePlace(v); }, null, refresh); return true;
      case 'vmark': run(function () { return API.markPlace(v, b.getAttribute('data-s')); }, t('v_marked'), refresh); return true;
      case 'vadd':
        if (!place) return true; b.disabled = true;
        API.volAddMosque({ place_id: place.place_id, name: place.name, address: place.address, area: String(place.address || '').split(',')[0], lat: place.lat, lng: place.lng })
          .then(function (m) { return openEntry(m, place.place_id); }, function (e) { b.disabled = false; A.toast(esc(e.message)); });
        return true;
      case 'vcontinue': {
        var m = V.entries.filter(function (x) { return x.id === id; })[0];
        if (m) openEntry(m, m.place_id || v); return true;
      }
      case 'vback': V.entry = null; A.render(); return true;
      case 'vverify': run(function () { return API.verifyEntry(id); }, t('v_verified'), async function () { await loadSuper(); await A.reloadList(); }); return true;
      case 'vrejentry': run(function () { return API.rejectEntry(id); }, t('v_rejected_entry'), loadSuper); return true;
      case 'vdecide': {
        var n = document.querySelector('[data-vnote="' + id + '"]'), note = n ? n.value.trim() : '';
        if (v === 'rejected' && n && !note) { n.focus(); A.toast(t('sa_reject_note')); return true; }
        run(function () { return API.decideVolunteer(id, v, note); }, t('v_decided'), loadSuper); return true;
      }
    }
    return false;
  }
  document.addEventListener('change', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-act') === 'vradius') act('vradius', e.target); });
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('[data-vform], [data-xform="vtimes"], [data-xform="addplace"]'); if (!f) return; e.preventDefault();
    var d = new FormData(f), btn = f.querySelector('button:not([type=button])');
    function val(n) { return String(d.get(n) || '').trim(); }
    if (btn) btn.disabled = true;
    try {
      if (f.getAttribute('data-xform') === 'addplace') {
        var p = V.adding || {}, info = { place_id: p.place_id || null, name: val('name'), area: val('area'), address: p.address || null, lat: p.lat, lng: p.lng };
        try {
          if (S.super) { // goes live straight away, then on to its times
            var nid = await API.addMosque({ name_en: info.name, area_en: info.area || null, lat: info.lat, lng: info.lng, google_place_id: info.place_id });
            A.closeModal(); A.toast(t('sa_mosque_added')); await A.reloadList();
            var nm = await API.getMosque(nid); S.my = S.my.filter(function (x) { return x.id !== nid; }).concat([nm]); S.amid = nid; S.atab = 'times'; S.adata = null; A.go('admin');
          } else {
            var m = await API.volAddMosque(info);
            A.closeModal(); A.toast(t('ap_added'));
            await openEntry(m, isVol() ? info.place_id : null); A.go('survey');
          }
        } catch (x) {
          A.toast(/duplicate|unique/i.test(x.message || '') ? t('ap_exists') : esc(x.message)); if (btn) btn.disabled = false;
        }
        return;
      }
      if (f.getAttribute('data-vform') === 'apply') {
        await API.applyVolunteer({ name: val('name'), phone: val('phone'), area: val('area') });
        A.closeModal(); A.toast(t('v_applied')); await loadMe();
      } else {
        var rows = [];
        A.P.concat(['jumuah']).forEach(function (p) { var az = val(p + '_azan'), jm = val(p + '_jamat'); if (az && jm) rows.push({ prayer: p, azan: az, jamat: jm, jamat2: val(p + '_jamat2') || null }); });
        var bad = rows.filter(function (r) { return A.toMin(r.jamat) < A.toMin(r.azan) || (r.jamat2 && A.toMin(r.jamat2) <= A.toMin(r.jamat)); })[0];
        if (bad) { A.toast(t('time_order', { p: A.pn(bad.prayer) })); if (btn) btn.disabled = false; return; }
        var mid = f.getAttribute('data-id');
        await API.saveTimes(mid, rows, U.today());
        if (V.pid) await API.volFinish(V.pid);
        V.entry = null;
        if (!isVol()) { A.toast(t('ap_sent')); A.go('map'); return; } // users go back to the map
        await refresh(); V.filter = 'waiting'; A.toast(t('v_sent')); A.render();
      }
    } catch (x) { A.toast(esc(x.message)); if (btn) btn.disabled = false; }
  });

  // The volunteer programme is retired: anyone signed in adds mosques from the map, and the super admin approves them.
  window.MF_VOL = { fetchPlace: fetchPlace, addPlace: addPlace, view: function () { return V.wiz ? wizView() : V.entry ? entryView() : ''; }, accountCard: function () { return ''; }, act: act, isVol: function () { return false; }, superTab: function () { return ''; }, superCount: function () { return 0; }, loadSuper: function () {} };
})();
