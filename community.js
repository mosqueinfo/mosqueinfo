// Community features: visitor reviews (stars + facility questions), photos, "update times from a photo"
// (AI reads the mosque timetable board), freshness of times, and the committee inbox.
(function () {
  'use strict';
  var A = window.MF_APP, S = A.state, t = A.t, esc = A.esc, L = A.L, API = window.MF_API, FAC = window.MF_FAC;
  var $ = function (id) { return document.getElementById(id); };
  var OCR = !!(window.MF_CONFIG || {}).OCR; // reading times from a photo of the board: off for now, typing only
  var PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'];
  var QUESTIONS = ['wheelchair_access', 'parking', 'bike_parking', 'women_section', 'wudu_area', 'clean_toilets', 'drinking_water', 'air_conditioned'];
  var FICON = { wheelchair_access: '♿', parking: '🚗', bike_parking: '🛵', women_section: '👩', wudu_area: '💧', clean_toilets: '🚻', drinking_water: '🚰', air_conditioned: '❄️' };
  var IC = {
    cam: '<svg class="ic" viewBox="0 -960 960 960"><path d="M479.5-267q72.5 0 121.5-49t49-121.5q0-72.5-49-121T479.5-607q-72.5 0-121 48.5t-48.5 121q0 72.5 48.5 121.5t121 49Zm0-60q-47.5 0-78.5-31.5t-31-79q0-47.5 31-78.5t78.5-31q47.5 0 79 31t31.5 78.5q0 47.5-31.5 79t-79 31.5ZM140-120q-24 0-42-18t-18-42v-513q0-23 18-41.5t42-18.5h147l73-87h240l73 87h147q23 0 41.5 18.5T880-693v513q0 24-18.5 42T820-120H140Zm0-60h680v-513H645l-73-87H388l-73 87H140v513Zm340-257Z"/></svg>',
    gal: '<svg class="ic" viewBox="0 -960 960 960"><path d="M345-377h391L609-548 506-413l-68-87-93 123Zm-85 177q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h560q24 0 42 18t18 42v560q0 24-18 42t-42 18H260Zm0-60h560v-560H260v560ZM140-80q-24 0-42-18t-18-42v-620h60v620h620v60H140Zm120-740v560-560Z"/></svg>',
    star: '<svg class="ic" viewBox="0 -960 960 960"><path d="m233-120 65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z"/></svg>',
    clock: '<svg class="ic" viewBox="0 -960 960 960"><path d="m612-292 56-56-148-148v-184h-80v216l172 172ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q133 0 226.5-93.5T800-480q0-133-93.5-226.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160Z"/></svg>',
    ai: '<svg class="ic" viewBox="0 -960 960 960"><path d="M80-745v-175h175v60H140v115H80Zm740 0v-115H705v-60h175v175h-60ZM80-40v-175h60v115h115v60H80Zm625 0v-60h115v-115h60v175H705ZM260-220h440v-520H260v520Zm0 60q-24 0-42-18t-18-42v-520q0-24 18-42t42-18h440q24 0 42 18t18 42v520q0 24-18 42t-42 18H260Zm110-410h220v-60H370v60Zm0 120h220v-60H370v60Zm0 120h220v-60H370v60ZM260-220v-520 520Z"/></svg>',
    close: '<svg class="ic" viewBox="0 -960 960 960"><path d="m249-207-42-42 231-231-231-231 42-42 231 231 231-231 42 42-231 231 231 231-42 42-231-231-231 231Z"/></svg>'
  };

  /* ---------------- helpers ---------------- */
  function hm12(h) { if (!h) return '–'; var p = h.split(':'), x = +p[0], s = x >= 12 ? 'PM' : 'AM'; x = x % 12 || 12; return '<bdi>' + x + ':' + p[1] + ' ' + s + '</bdi>'; }
  function days(ts) { return ts ? Math.floor((Date.now() - new Date(ts).getTime()) / 864e5) : null; }
  function ago(ts) { var d = days(ts); if (d == null) return ''; return d < 1 ? t('ago_today') : d === 1 ? t('ago_yesterday') : t('ago_days', { n: '<bdi>' + d + '</bdi>' }); }
  // How fresh are a mosque's times? ok: up to 2 weeks, warn: up to 45 days, old: older or never.
  function fresh(m) { var d = days(m.times_updated_at); return { d: d, lvl: d == null || d > 45 ? 'old' : d > 14 ? 'warn' : 'ok' }; }
  function freshLine(m) {
    var f = fresh(m), txt = f.d == null ? t('c_never') : t('updated', { when: ago(m.times_updated_at) });
    return '<span class="fr ' + f.lvl + '">' + (f.lvl === 'ok' ? '✓ ' : f.lvl === 'warn' ? '⚠ ' : '⚠ ') + txt + '</span>';
  }
  function freshBanner(m) {
    var f = fresh(m); if (f.lvl === 'ok') return '';
    return '<div class="notice ' + (f.lvl === 'old' ? 'err' : 'warn') + ' frb"><div><b>' + t(f.lvl === 'old' ? 'c_old_t' : 'c_warn_t', { n: f.d == null ? '?' : '<bdi>' + f.d + '</bdi>' }) + '</b><div>' + t('c_stale_b') + '</div>' +
      '<button type="button" class="btn s" data-act="ocr" data-who="visitor" data-id="' + m.id + '">' + (OCR ? IC.cam + t('c_photo_update') : t('act_update')) + '</button></div></div>';
  }
  function stars(avg, big) { var p = Math.max(0, Math.min(100, (avg || 0) / 5 * 100)); return '<span class="stars' + (big ? ' big' : '') + '" style="--p:' + p.toFixed(0) + '%" aria-label="' + (avg || 0) + ' / 5">★★★★★</span>'; }
  function ratingLine(m) {
    if (!m.rating || !m.rating.count) return '';
    return '<button type="button" class="rtl" data-act="tab" data-v="reviews"><b><bdi>' + m.rating.avg.toFixed(1) + '</bdi></b> ' + stars(m.rating.avg) + ' <span class="sub">(<bdi>' + m.rating.count + '</bdi>)</span></button>';
  }
  function facLabel(k) { return t('f_' + k); }
  async function compress(file, max, q) { // resize in the phone before upload (keeps uploads small and fast)
    max = max || 1600; q = q || 0.82;
    var img;
    try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { img = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = URL.createObjectURL(file); }); }
    var w = img.width, h = img.height, s = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) res(b); else rej(new Error('compress_failed')); }, 'image/jpeg', q); });
  }
  var MAX_PHOTO = 25 * 1024 * 1024; // raw file limit before resizing
  async function readPhoto(file, max, q) { // checked compress: returns a blob, or null after telling the user what to do
    if (file.type && !/^image\//.test(file.type)) { A.toast(t('c_bad_photo')); return null; }
    if (file.size > MAX_PHOTO) { A.toast(t('c_photo_big')); return null; }
    try { return await compress(file, max, q); }
    catch (e) { console.warn(e); A.toast(t('c_bad_photo')); return null; }
  }
  function b64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  function curTimes(m) { var o = {}; PR.forEach(function (p) { var x = m.times[p] || {}; o[p] = { azan: x.azan || '', jamat: x.jamat || '', jamat2: x.jamat2 || '', jamat3: x.jamat3 || '' }; }); return o; }
  function pn(k) { return t('p_' + k); }
  function fileBtns(name, multiple) {
    return '<div class="pickrow"><label class="btn">' + IC.cam + t('c_take') + '<input type="file" accept="image/*" capture="environment" data-cfile="' + name + '" hidden></label>' +
      '<label class="btn o">' + IC.gal + t('c_gallery') + '<input type="file" accept="image/*"' + (multiple ? ' multiple' : '') + ' data-cfile="' + name + '" hidden></label></div>';
  }

  /* ---------------- mosque page parts ---------------- */
  function strip(m, d) {
    var ph = (d && d.photos) || [];
    return '<div class="pstrip">' + ph.slice(0, 8).map(function (p) { return '<button type="button" class="pth" data-act="photo" data-u="' + esc(p.url) + '" data-c="' + esc(p.caption || '') + '"><img src="' + esc(p.url) + '" alt="' + esc(p.caption || t('c_photo')) + '" loading="lazy"></button>'; }).join('') +
      '<button type="button" class="pth add" data-act="addphotos" data-id="' + m.id + '">' + IC.cam + '<span>' + t(ph.length ? 'c_add_photos' : 'c_first_photo') + '</span></button></div>';
  }
  function facList(m) {
    var h = '<div class="facl">';
    QUESTIONS.forEach(function (k) {
      var v = (m.votes && m.votes[k]) || { yes: 0, no: 0 }, on = m.facilities[k], by = m.facBy && m.facBy[k], no = !on && v.no > v.yes && v.no >= 2;
      var cls = on ? 'yes' : no ? 'no' : 'unk', state = on ? (by === 'committee' ? t('c_by_committee') : t('c_by_visitors', { n: '<bdi>' + v.yes + '</bdi>' })) : no ? t('c_reported_no') : (v.yes || v.no) ? t('c_votes', { y: '<bdi>' + v.yes + '</bdi>', n: '<bdi>' + v.no + '</bdi>' }) : t('c_unknown');
      h += '<div class="fac ' + cls + '"><span class="fi">' + FICON[k] + '</span><span class="fn">' + facLabel(k) + '</span><span class="fs">' + (on ? '✓ ' : no ? '✗ ' : '') + state + '</span></div>';
    });
    return h + '</div>';
  }
  function reviewsTab(m, d) {
    if (d.loading) return '<div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div>';
    var dist = d.dist || [0, 0, 0, 0, 0], total = dist.reduce(function (a, b) { return a + b; }, 0), avg = m.rating && m.rating.avg;
    var h = '<div class="sec"><div class="rvsum"><div class="rvbig"><b><bdi>' + (avg ? avg.toFixed(1) : '–') + '</bdi></b>' + stars(avg, true) + '<span class="sub">' + t('c_ratings_n', { n: '<bdi>' + total + '</bdi>' }) + '</span></div><div class="rvbars">' +
      [5, 4, 3, 2, 1].map(function (s) { var c = dist[s - 1], w = total ? c / total * 100 : 0; return '<div><span><bdi>' + s + '</bdi></span><i><b style="width:' + w.toFixed(0) + '%"></b></i></div>'; }).join('') + '</div></div>' +
      '<button type="button" class="btn wide" data-act="review" data-id="' + m.id + '">' + IC.star + t('c_rate_visit') + '</button>' +
      '<h3 class="h3">' + t('c_facilities') + '</h3><p class="hint" style="margin:0 0 8px">' + t('c_fac_hint') + '</p>' + facList(m) +
      '<h3 class="h3">' + t('c_reviews') + '</h3>';
    h += (d.reviews || []).length ? d.reviews.map(function (r) {
      return '<div class="rv"><div class="rvh"><span class="av" style="background:#1a73e8">' + esc((r.name || '?')[0].toUpperCase()) + '</span><div><b dir="auto">' + esc(r.name) + '</b><div>' + (r.rating ? stars(r.rating) + ' ' : '') + '<span class="sub">' + ago(r.ts) + '</span></div></div></div><p dir="auto">' + esc(r.body || '') + '</p></div>';
    }).join('') : '<div class="empty">' + t('c_no_reviews') + '</div>';
    return h + '</div>';
  }
  function photosTab(m, d) {
    var ph = (d && d.photos) || [];
    return '<div class="sec"><button type="button" class="btn wide" data-act="addphotos" data-id="' + m.id + '">' + IC.cam + t('c_add_photos') + '</button>' +
      (ph.length ? '<div class="pgrid">' + ph.map(function (p) { return '<button type="button" data-act="photo" data-u="' + esc(p.url) + '" data-c="' + esc(p.caption || '') + '"><img src="' + esc(p.url) + '" alt="" loading="lazy"></button>'; }).join('') + '</div>' : '<div class="empty">' + t('c_no_photos') + '</div>') +
      '<p class="hint">' + t('c_photo_rule') + '</p></div>';
  }
  function timesExtra(m) {
    return '<div class="ocrcta"><span class="aiic">' + (OCR ? IC.ai : IC.clock) + '</span><div><b>' + t('c_board_q') + '</b><div class="sub">' + t(OCR ? 'c_board_b' : 'c_board_b2') + '</div>' +
      (OCR ? '<div class="row"><button type="button" class="btn s" data-act="ocr" data-who="visitor" data-id="' + m.id + '">' + IC.cam + t('c_photo_update') + '</button><button type="button" class="btn o s" data-act="ocr" data-who="visitor" data-manual="1" data-id="' + m.id + '">' + t('c_type_instead') + '</button></div>' : '<div class="row"><button type="button" class="btn s" data-act="ocr" data-who="visitor" data-manual="1" data-id="' + m.id + '">' + t('act_update') + '</button></div>') + '</div></div>';
  }

  /* ---------------- review modal ---------------- */
  var R = null;
  function openReview(id) {
    var m = A.byId(id); if (!m) return;
    R = { id: id, rating: 0, answers: {}, files: [], urls: [] };
    A.modal('<h2>' + t('c_rate_visit') + '</h2><p class="sub">' + esc(L(m.name)) + '</p><div id="rvform"></div>');
    drawReview();
  }
  function drawReview() {
    var box = $('rvform'); if (!box || !R) return;
    var h = '<div class="starpick" role="radiogroup">' + [1, 2, 3, 4, 5].map(function (s) { return '<button type="button" class="' + (s <= R.rating ? 'on' : '') + '" data-act="rstar" data-v="' + s + '" aria-label="' + s + '">★</button>'; }).join('') + '</div>' +
      '<p class="sub center">' + t('c_star_hint') + '</p><h3 class="h3">' + t('c_questions') + '</h3>';
    h += QUESTIONS.map(function (k) {
      var v = R.answers[k];
      return '<div class="q"><span>' + FICON[k] + ' ' + t('q_' + k) + '</span><div class="qa">' +
        [['yes', true], ['no', false], ['ns', null]].map(function (o) { var on = o[1] === null ? (k in R.answers && R.answers[k] === null) : v === o[1]; return '<button type="button" class="' + (on ? 'on' : '') + '" data-act="rans" data-k="' + k + '" data-v="' + o[0] + '">' + t('c_' + o[0]) + '</button>'; }).join('') + '</div></div>';
    }).join('');
    h += '<form class="f" data-cform="review" style="margin-top:14px"><label>' + t('c_text') + '<textarea name="body" rows="3" maxlength="1000" placeholder="' + esc(t('c_text_ph')) + '"></textarea></label>' +
      '<div><div class="sub" style="margin-bottom:6px">' + t('c_add_photos') + '</div>' + fileBtns('review', true) + '<div class="thumbs">' + R.urls.map(function (u, i) { return '<span><img src="' + u + '" alt=""><button type="button" data-act="rmthumb" data-i="' + i + '" aria-label="Remove">×</button></span>'; }).join('') + '</div></div>' +
      '<label>' + t('your_name') + '<input name="name" required maxlength="40" autocomplete="name"></label>' +
      '<p class="hint" style="margin:0">' + t('c_review_rule') + '</p><div class="row"><button class="btn">' + t('c_post') + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div></form>';
    var body = box.querySelector('textarea'), name = box.querySelector('input[name=name]'), keep = body ? { b: body.value, n: name.value } : null;
    box.innerHTML = h;
    if (keep) { box.querySelector('textarea').value = keep.b; box.querySelector('input[name=name]').value = keep.n; }
  }

  /* ---------------- photo upload modal ---------------- */
  var P = null;
  function openPhotos(id) {
    var m = A.byId(id); if (!m) return;
    P = { id: id, files: [], urls: [] };
    A.modal('<h2>' + t('c_add_photos') + '</h2><p class="sub">' + esc(L(m.name)) + '</p><div id="phform"></div>');
    drawPhotos();
  }
  function drawPhotos() {
    var box = $('phform'); if (!box || !P) return;
    var keep = box.querySelector('input[name=name]') ? { n: box.querySelector('input[name=name]').value, c: box.querySelector('input[name=caption]').value } : null;
    box.innerHTML = '<p class="hint" style="margin:0 0 10px">' + t('c_photo_ideas') + '</p>' + fileBtns('photos', true) +
      '<div class="thumbs">' + P.urls.map(function (u, i) { return '<span><img src="' + u + '" alt=""><button type="button" data-act="rmphoto" data-i="' + i + '" aria-label="Remove">×</button></span>'; }).join('') + '</div>' +
      '<form class="f" data-cform="photos"><label>' + t('c_caption') + '<input name="caption" maxlength="200"></label><label>' + t('your_name') + ' (' + t('c_optional') + ')<input name="name" maxlength="40" autocomplete="name"></label>' +
      '<p class="hint" style="margin:0">' + t('c_photo_rule') + '</p><div class="row"><button class="btn"' + (P.files.length ? '' : ' disabled') + '>' + t('c_upload_n', { n: '<bdi>' + P.files.length + '</bdi>' }) + '</button><button type="button" class="btn o" data-act="closemodal">' + t('cancel') + '</button></div>' +
      (OCR ? '<button type="button" class="link" data-act="ocr" data-who="visitor" data-id="' + P.id + '">' + IC.ai + ' ' + t('c_is_board') + '</button>' : '') + '</form>';
    if (keep) { box.querySelector('input[name=name]').value = keep.n; box.querySelector('input[name=caption]').value = keep.c; }
  }

  /* ---------------- update times from a photo (AI reader) ---------------- */
  var O = null;
  function openOcr(id, who, manual) {
    var m = A.byId(id); if (!m) return;
    if (A.timeGuessWarm) A.timeGuessWarm({ id: 'g' + m.id, lat: m.lat, lng: m.lng, tz: m.tz || 'Asia/Kolkata' });
    O = { id: id, who: who, step: manual ? 'result' : 'pick', blob: null, url: null, res: null, err: null, manual: !!manual, failed: false };
    A.modal('<h2>' + t(who === 'committee' ? 'c_ocr_t_admin' : 'c_ocr_t') + '</h2><p class="sub">' + esc(L(m.name)) + '</p><div id="ocrbox"></div>');
    drawOcr();
  }
  function drawOcr() {
    var box = $('ocrbox'); if (!box || !O) return;
    var m = A.byId(O.id), h = '';
    if (O.step === 'pick') {
      h = '<div class="ocrhow"><span class="aiic">' + IC.ai + '</span><div>' + t('c_ocr_how') + '</div></div>' + fileBtns('ocr', false) + '<p class="hint">' + t('c_ocr_tips') + '</p>' + '<button type="button" class="btn o wide ocrtype" data-act="ocrtype">' + t('c_type_instead') + '</button>';
    } else if (O.step === 'reading') {
      h = '<img class="ocrimg" src="' + O.url + '" alt=""><div class="jload"><span class="spin"></span>' + t('c_reading') + '</div>';
    } else {
      var r = O.res || {}, cur = curTimes(m), got = r.times || {}, ok = r.ok && r.is_timetable;
      h = O.manual ? (O.failed ? '<img class="ocrimg sm" src="' + O.url + '" alt="" data-act="photo" data-u="' + O.url + '"><div class="notice warn"><div>' + t('c_ocr_switch') + '</div></div>' : '<p class="hint" style="margin-top:0">' + t('c_type_hint') + '</p>') : '<img class="ocrimg sm" src="' + O.url + '" alt="" data-act="photo" data-u="' + O.url + '">';
      if (O.manual) {} else if (O.err || !ok) h += '<div class="notice err">' + (O.err ? esc(O.err) : t('c_not_board')) + '</div>';
      else h += '<div class="notice ' + (r.confidence === 'high' ? 'ok' : 'warn') + '"><div><b>' + t('c_conf_' + (r.confidence || 'low')) + '</b>' + (r.notes ? '<div class="sub">' + esc(r.notes) + '</div>' : '') + '</div></div>';
      h += '<form data-cform="ocr" data-gm="' + esc(O.id) + '"><div class="tgrid"><span></span><span class="gh">' + t('azan') + '</span><span class="gh">' + t('jamat') + '</span><span class="gh">' + t('jamat2') + '</span>';
      PR.forEach(function (p) { // every namaz: azan, jamat and an optional 2nd jamat; the time shown in the app now sits under the name
        var g = got[p] || {}, a = (ok && g.azan) || cur[p].azan, j = (ok && g.jamat) || cur[p].jamat, j2 = (ok && g.jamat2) || cur[p].jamat2;
        var ca = ok && g.azan && g.azan !== cur[p].azan, cj = ok && g.jamat && g.jamat !== cur[p].jamat, c2 = ok && g.jamat2 && g.jamat2 !== cur[p].jamat2;
        h += '<span class="gl">' + pn(p) + '<small class="now">' + t('c_now') + ' ' + (cur[p].jamat ? hm12(cur[p].jamat) : '–') + '</small></span><input type="time" name="' + p + '_azan" value="' + a + '" class="' + (ca ? 'chg' : '') + '"><input type="time" name="' + p + '_jamat" value="' + j + '" class="' + (cj ? 'chg' : '') + '"><input type="time" name="' + p + '_jamat2" value="' + (j2 || '') + '" class="' + (c2 ? 'chg' : '') + '" aria-label="' + pn(p) + ' ' + t('jamat2') + '">';
      });
      h += '</div><label class="fl">' + t('jumuah_3rd') + '<input type="time" name="jumuah_jamat3" value="' + (cur.jumuah.jamat3 || '') + '"></label><p class="hint">' + t('c_chg_hint') + '</p>';
      if (O.who === 'committee') h += '<div class="row"><button class="btn g">' + t('c_fill') + '</button>' + (OCR ? '<button type="button" class="btn o" data-act="ocrretry">' + t('c_retake') + '</button>' : '') + '</div>';
      else h += '<label class="fl">' + t('your_name') + ' (' + t('c_optional') + ')<input name="name" maxlength="40" autocomplete="name"></label><p class="hint">' + t(O.manual && !O.blob ? 'c_type_rule' : 'c_ocr_rule') + '</p><div class="row"><button class="btn g">' + t('c_send_committee') + '</button>' + (OCR ? '<button type="button" class="btn o" data-act="ocrretry">' + t(O.manual && !O.failed ? 'c_use_photo' : 'c_retake') + '</button>' : '') + '</div>';
      h += '</form>';
    }
    box.innerHTML = h;
  }
  async function runOcr(file) {
    var bl = await readPhoto(file, 1600, 0.85); if (!bl || !O) return; // stays on the pick step so another photo can be chosen
    O.step = 'reading'; O.err = null;
    O.blob = bl; O.url = URL.createObjectURL(O.blob); drawOcr();
    try { O.res = await API.readTimetable(await b64(O.blob), 'image/jpeg', O.id); }
    catch (e) { O.res = null; O.err = e && e.message === 'ocr_failed' ? t('c_ocr_failed') : ((e && e.message) || t('c_ocr_failed')); }
    O.step = 'result';
    if (O.err || !(O.res && O.res.ok && O.res.is_timetable)) { O.manual = true; O.failed = true; } // couldn't read it: type the times, the photo still goes along
    drawOcr();
  }
  function readGrid(f) {
    var d = new FormData(f), o = {};
    PR.forEach(function (p) { o[p] = { azan: String(d.get(p + '_azan') || ''), jamat: String(d.get(p + '_jamat') || ''), jamat2: String(d.get(p + '_jamat2') || '') }; });
    o.jumuah.jamat3 = String(d.get('jumuah_jamat3') || '');
    return o;
  }

  /* ---------------- committee inbox ---------------- */
  function inboxCount(a) { return a ? (a.suggestions || []).length + (a.photos || []).length + (a.reviews || []).length + (a.pending || []).length + (a.reports || []).length : 0; }
  function inboxHtml(a, m) {
    var cur = curTimes(m), today = window.MF_UTIL.today(), h = '<div class="sec">';
    if (!inboxCount(a)) h += '<div class="empty">' + t('c_inbox_empty') + '</div>';
    if ((a.suggestions || []).length) {
      h += '<h3 class="h3">' + IC.ai + ' ' + t('c_ib_times', { n: '<bdi>' + a.suggestions.length + '</bdi>' }) + '</h3>';
      a.suggestions.forEach(function (s) {
        var rows = PR.map(function (p) {
          var n = s.times[p] || {}, c = cur[p], n2 = 'jamat2' in n ? n.jamat2 : c.jamat2, n3 = 'jamat3' in n ? n.jamat3 : c.jamat3;
          var ch = (n.jamat && n.jamat !== c.jamat) || (n.azan && n.azan !== c.azan) || (n2 || '') !== (c.jamat2 || '') || (p === 'jumuah' && (n3 || '') !== (c.jamat3 || ''));
          var x = function (j2, j3) { return (j2 ? ' · ' + t('jamat2') + ' ' + hm12(j2) : '') + (p === 'jumuah' && j3 ? ' · ' + t('jamat3') + ' ' + hm12(j3) : ''); };
          return '<tr class="' + (ch ? 'chg' : '') + '"><td><b>' + pn(p) + '</b></td><td>' + hm12(c.azan) + ' / ' + hm12(c.jamat) + '<small>' + x(c.jamat2, c.jamat3) + '</small></td><td>' + hm12(n.azan || c.azan) + ' / <b>' + hm12(n.jamat || c.jamat) + '</b><small>' + x(n2, n3) + '</small></td></tr>';
        }).join('');
        h += '<div class="ib"><div class="ib-h">' + t('c_from_visitor', { name: esc(s.name || t('c_anon')) }) + ' · <span class="sub">' + ago(s.ts) + '</span></div>' +
          (s.url ? '<img class="ib-img" src="' + esc(s.url) + '" alt="" data-act="photo" data-u="' + esc(s.url) + '">' : '') +
          '<table class="cmp"><thead><tr><th>' + t('prayer') + '</th><th>' + t('c_now') + '</th><th>' + t('c_proposed') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
          '<label class="fl">' + t('applies_from') + '<input type="date" data-sgfrom="' + s.id + '" value="' + today + '" min="' + today + '"></label>' +
          '<div class="row"><button type="button" class="btn g" data-act="sgaccept" data-s="' + s.id + '">' + t('c_accept') + '</button><button type="button" class="btn o" data-act="sgedit" data-s="' + s.id + '">' + t('c_edit_first') + '</button><button type="button" class="btn r" data-act="sgreject" data-s="' + s.id + '">' + t('reject') + '</button></div></div>';
      });
    }
    if ((a.photos || []).length) {
      h += '<h3 class="h3">' + t('c_ib_photos', { n: '<bdi>' + a.photos.length + '</bdi>' }) + '</h3><div class="ibph">' + a.photos.map(function (p) {
        return '<div><img src="' + esc(p.url || '') + '" alt="" data-act="photo" data-u="' + esc(p.url || '') + '"><div class="sub" dir="auto">' + esc(p.caption || '') + (p.name ? ' · ' + esc(p.name) : '') + '</div><div class="row"><button type="button" class="btn s g" data-act="phok" data-p="' + p.id + '">' + t('approve') + '</button><button type="button" class="btn s r" data-act="phno" data-p="' + p.id + '">' + t('reject') + '</button></div></div>';
      }).join('') + '</div>';
    }
    if ((a.reviews || []).length) {
      h += '<h3 class="h3">' + t('c_ib_reviews', { n: '<bdi>' + a.reviews.length + '</bdi>' }) + '</h3><p class="hint" style="margin:0 0 8px">' + t('c_ib_reviews_hint') + '</p>' + a.reviews.map(function (r) {
        return '<div class="pend"><b dir="auto">' + esc(r.name) + '</b> ' + (r.rating ? stars(r.rating) : '') + ' <span class="sub">' + ago(r.ts) + '</span><p dir="auto">' + esc(r.body || '') + '</p><div class="row"><button type="button" class="btn s g" data-act="rvok" data-r="' + r.id + '">' + t('c_show') + '</button><button type="button" class="btn s r" data-act="rvno" data-r="' + r.id + '">' + t('c_hide') + '</button></div></div>';
      }).join('');
    }
    return h + '</div>';
  }
  async function decide(fn, msg) { try { await fn(); A.toast(msg); await A.reloadAdmin(); A.reloadList(); } catch (e) { A.toast(esc((e && e.message) || t('err_generic'))); } }
  function sgRows(s, m) { var cur = curTimes(m), rows = []; PR.forEach(function (p) { var n = s.times[p] || {}, az = n.azan || cur[p].azan, jm = n.jamat || cur[p].jamat; if (az && jm) rows.push({ prayer: p, azan: az, jamat: jm, jamat2: ('jamat2' in n ? n.jamat2 : cur[p].jamat2) || null, jamat3: p === 'jumuah' ? (('jamat3' in n ? n.jamat3 : cur[p].jamat3) || null) : null }); }); return rows; }

  /* ---------------- events ---------------- */
  function act(a, b) {
    var id = b.getAttribute('data-id');
    switch (a) {
      case 'review': openReview(id); return true;
      case 'rstar': R.rating = +b.getAttribute('data-v'); drawReview(); return true;
      case 'rans': { var k = b.getAttribute('data-k'), v = b.getAttribute('data-v'), val = v === 'yes' ? true : v === 'no' ? false : null; if (R.answers[k] === val && k in R.answers) delete R.answers[k]; else R.answers[k] = val; drawReview(); return true; }
      case 'rmthumb': R.files.splice(+b.getAttribute('data-i'), 1); R.urls.splice(+b.getAttribute('data-i'), 1); drawReview(); return true;
      case 'addphotos': openPhotos(id); return true;
      case 'rmphoto': P.files.splice(+b.getAttribute('data-i'), 1); P.urls.splice(+b.getAttribute('data-i'), 1); drawPhotos(); return true;
      case 'ocr': openOcr(id || (P && P.id), b.getAttribute('data-who') || 'visitor', !OCR || b.getAttribute('data-manual') === '1'); return true;
      case 'ocrtype': if (O) { O.manual = true; O.step = 'result'; O.res = null; O.err = null; O.blob = null; drawOcr(); } return true;
      case 'ocrretry': O.step = 'pick'; O.res = null; O.manual = false; O.failed = false; O.blob = null; drawOcr(); return true;
      case 'photo': A.modal('<div class="lb"><img src="' + esc(b.getAttribute('data-u')) + '" alt=""><p dir="auto">' + esc(b.getAttribute('data-c') || '') + '</p><button type="button" class="btn o" data-act="closemodal">' + t('c_close') + '</button></div>'); return true;
      case 'sgaccept': case 'sgreject': case 'sgedit': {
        var sid = b.getAttribute('data-s'), s = (S.adata.suggestions || []).filter(function (x) { return x.id === sid; })[0], m = A.byId(S.amid);
        if (!s || !m) return true;
        if (a === 'sgreject') { decide(function () { return API.decideSuggestion(sid, 'rejected'); }, t('c_rejected')); return true; }
        if (a === 'sgedit') { S.atab = 'times'; S.pendingSg = sid; A.render(); setTimeout(function () { A.fillTimes(s.times); }, 50); return true; }
        var from = (document.querySelector('[data-sgfrom="' + sid + '"]') || {}).value || window.MF_UTIL.today();
        decide(async function () { await API.saveTimes(S.amid, sgRows(s, m), from); await API.decideSuggestion(sid, 'accepted'); await A.refreshMine(); }, t('c_accepted'));
        return true;
      }
      case 'phok': case 'phno': decide(function () { return API.decidePhoto(b.getAttribute('data-p'), a === 'phok' ? 'approved' : 'rejected'); }, a === 'phok' ? t('c_photo_ok') : t('c_photo_no')); return true;
      case 'rvok': case 'rvno': decide(function () { return API.decideReview(b.getAttribute('data-r'), a === 'rvok' ? 'approved' : 'rejected'); }, a === 'rvok' ? t('c_review_ok') : t('c_review_no')); return true;
    }
    return false;
  }
  document.addEventListener('change', async function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-cfile'); if (!k) return;
    var files = [].slice.call(e.target.files || []); e.target.value = '';
    if (!files.length) return;
    if (k === 'ocr') { runOcr(files[0]); return; }
    var target = k === 'review' ? R : P; if (!target) return;
    for (var i = 0; i < files.length && target.files.length < 6; i++) { var bl = await readPhoto(files[i], 1600, 0.82); if (!bl) continue; target.files.push(bl); target.urls.push(URL.createObjectURL(bl)); } // a bad file is skipped, the rest still go in
    if (files.length && target.files.length >= 6) A.toast(t('c_max6'));
    if (k === 'review') drawReview(); else drawPhotos();
  });
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('[data-cform]'); if (!f) return; e.preventDefault();
    var k = f.getAttribute('data-cform'), btn = f.querySelector('button:not([type=button])'), d = new FormData(f);
    if (btn) btn.disabled = true;
    try {
      if (k === 'review') {
        if (!R.rating && !Object.keys(R.answers).some(function (x) { return R.answers[x] !== null; }) && !String(d.get('body') || '').trim()) { A.toast(t('c_need_something')); return; }
        var ans = {}; Object.keys(R.answers).forEach(function (x) { if (R.answers[x] !== null) ans[x] = R.answers[x]; });
        await API.submitReview(R.id, { rating: R.rating || null, answers: ans, body: String(d.get('body') || '').trim(), name: String(d.get('name') || '').trim(), photos: R.files });
        var hadText = String(d.get('body') || '').trim() || R.files.length;
        A.closeModal(); A.toast(hadText ? t('c_review_thanks_mod') : t('c_review_thanks')); R = null; await A.reloadList(); A.reloadDetail();
      } else if (k === 'photos') {
        await API.uploadPhotos(P.id, P.files, { caption: String(d.get('caption') || '').trim(), name: String(d.get('name') || '').trim() });
        A.closeModal(); A.toast(t('c_photos_thanks')); P = null;
      } else if (k === 'ocr') {
        var times = readGrid(f);
        if (O.who === 'committee') { A.closeModal(); A.fillTimes(times); A.toast(t('c_filled')); }
        else { await API.submitSuggestion(O.id, times, O.blob, String(d.get('name') || '').trim(), O.res ? { confidence: O.res.confidence, board_type: O.res.board_type, notes: O.res.notes, times: O.res.times } : null); A.closeModal(); A.toast(t('c_sent_committee')); }
        O = null;
      }
    } catch (err) { A.toast(err && err.message === 'already_reviewed' ? t('c_already') : esc((err && err.message) || t('err_generic'))); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  });

  window.MF_COMM = { compress: compress, act: act, strip: strip, ratingLine: ratingLine, freshLine: freshLine, freshBanner: freshBanner, fresh: fresh, reviewsTab: reviewsTab, photosTab: photosTab, timesExtra: timesExtra, facList: facList, inboxHtml: inboxHtml, inboxCount: inboxCount, stars: stars };
})();
