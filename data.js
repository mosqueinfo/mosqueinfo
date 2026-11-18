// Data layer. Same interface for demo (sample data in this browser) and live (Supabase).
(function () {
  'use strict';
  var C = window.MF_CONFIG || {};
  var LIVE = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);

  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return iso(new Date()); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
  function hm(x) { return x ? String(x).slice(0, 5) : null; }
  function group(rows) { var g = {}; rows.forEach(function (r) { (g[r.mosque_id] = g[r.mosque_id] || []).push(r); }); return g; }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  // Turn DB rows into the shape the screens use.
  function shape(m, rows) {
    var td = today(), cur = {}, up = [];
    (rows || []).forEach(function (r) {
      var k = r.prayer + '#' + r.shift;
      if (r.effective_from <= td) {
        var c = cur[k];
        if (!c || r.effective_from > c.effective_from || (r.effective_from === c.effective_from && r.created_at > c.created_at)) cur[k] = r;
      } else up.push(r);
    });
    var times = {};
    Object.keys(cur).forEach(function (k) {
      var r = cur[k];
      if (r.shift === 1 || !times[r.prayer]) times[r.prayer] = { azan: hm(r.azan), jamat: hm(r.jamat), jamat2: hm(r.jamat2), jamat3: hm(r.jamat3) };
    });
    return {
      id: m.id, slug: m.slug, status: m.status,
      name: { en: m.name_en, ur: m.name_ur }, area: { en: m.area_en, ur: m.area_ur }, address: { en: m.address_en, ur: m.address_ur },
      lat: m.lat, lng: m.lng, phone: m.phone, place_id: m.google_place_id, tz: m.timezone || C.DEFAULT_TZ || 'Asia/Kolkata',
      facilities: { women_section: !!m.women_section, wudu_area: !!m.wudu_area, parking: !!m.parking, wheelchair_access: !!m.wheelchair_access, air_conditioned: !!m.air_conditioned },
      times_updated_at: m.times_updated_at, times: times,
      upcoming: up.sort(function (a, b) { return a.effective_from < b.effective_from ? -1 : 1; })
        .map(function (r) { return { prayer: r.prayer, azan: hm(r.azan), jamat: hm(r.jamat), from: r.effective_from }; })
    };
  }
  function evShape(e) { return { id: e.id, title: { en: e.title_en, ur: e.title_ur }, details: { en: e.details_en, ur: e.details_ur }, date: e.event_date, time: hm(e.event_time) }; }
  function cmShape(c) { return { id: c.id, name: c.author_name, body: c.body, ts: c.created_at, status: c.status }; }
  function anShape(a) { return { id: a.id, body: { en: a.body_en, ur: a.body_ur }, pinned: a.pinned, until: a.expires_on || null, ts: a.created_at }; }

  /* =================== LIVE (Supabase) =================== */
  var sb = null;
  var MCOLS = 'id,slug,status,name_en,name_ur,area_en,area_ur,address_en,address_ur,lat,lng,phone,google_place_id,timezone,women_section,wudu_area,parking,wheelchair_access,air_conditioned,times_updated_at';
  var TCOLS = 'mosque_id,prayer,shift,azan,jamat,jamat2,jamat3,effective_from,created_at';
  function chk(r) { if (r.error) throw new Error(r.error.message); return r.data; }
  async function all(build) { // page through results (Supabase returns max 1000 rows per call)
    var out = [], from = 0;
    for (;;) { var d = chk(await build().range(from, from + 999)); out = out.concat(d); if (d.length < 1000) return out; from += 1000; }
  }
  function loadSB() {
    return new Promise(function (res, rej) {
      if (window.supabase) return res();
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0';
      s.onload = res; s.onerror = function () { rej(new Error('Could not load Supabase')); };
      document.head.appendChild(s);
    });
  }
  var Live = {
    mode: 'live',
    init: async function () { await loadSB(); sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' } }); },
    listMosques: async function () {
      var ms = await all(function () { return sb.from('mosques').select(MCOLS).eq('status', 'verified').order('name_en'); });
      var cur = await all(function () { return sb.from('current_prayer_times').select(TCOLS); });
      var fut = await all(function () { return sb.from('prayer_times').select(TCOLS).gt('effective_from', today()); });
      var g = group(cur.concat(fut));
      return ms.map(function (m) { return shape(m, g[m.id]); });
    },
    detail: async function (id) {
      var ev = chk(await sb.from('events').select('*').eq('mosque_id', id).gte('event_date', today()).order('event_date').limit(30));
      var an = chk(await sb.from('announcements').select('*').eq('mosque_id', id).or('expires_on.is.null,expires_on.gte.' + today()).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(5));
      var cm = chk(await sb.from('comments').select('id,author_name,body,created_at,status').eq('mosque_id', id).eq('status', 'approved').order('created_at', { ascending: false }).limit(50));
      return { events: ev.map(evShape), announcements: an.map(anShape), comments: cm.map(cmShape) };
    },
    submitComment: async function (id, name, body) { chk(await sb.from('comments').insert({ mosque_id: id, author_name: name, body: body })); },
    submitReport: async function (id, prayer, message) { chk(await sb.from('time_reports').insert({ mosque_id: id, prayer: prayer || null, message: message })); },
    submitClaim: async function (c) { chk(await sb.from('claims').insert({ google_place_id: c.place_id || null, mosque_name: c.mosque_name, requester_name: c.name, requester_phone: c.phone, requester_role: c.role || null })); },
    signIn: async function (email, pw) { chk(await sb.auth.signInWithPassword({ email: email, password: pw })); },
    signOut: async function () { await sb.auth.signOut(); },
    getUser: async function () { var r = await sb.auth.getSession(); var s = r.data && r.data.session; return s ? { id: s.user.id, email: s.user.email, name: (s.user.user_metadata && (s.user.user_metadata.full_name || s.user.user_metadata.name)) || s.user.email.split('@')[0] } : null; },
    myMosques: async function () {
      var u = await Live.getUser(); if (!u) return [];
      var ids = chk(await sb.from('mosque_admins').select('mosque_id').eq('user_id', u.id)).map(function (x) { return x.mosque_id; });
      if (!ids.length) return [];
      var ms = chk(await sb.from('mosques').select(MCOLS).in('id', ids));
      var cur = chk(await sb.from('current_prayer_times').select(TCOLS).in('mosque_id', ids));
      var fut = chk(await sb.from('prayer_times').select(TCOLS).in('mosque_id', ids).gt('effective_from', today()));
      var g = group(cur.concat(fut));
      return ms.map(function (m) { return shape(m, g[m.id]); });
    },
    adminData: async function (id) {
      var cm = chk(await sb.from('comments').select('*').eq('mosque_id', id).in('status', ['pending', 'approved']).order('created_at', { ascending: false }).limit(200));
      var rp = chk(await sb.from('time_reports').select('*').eq('mosque_id', id).eq('resolved', false).order('created_at', { ascending: false }));
      var ev = chk(await sb.from('events').select('*').eq('mosque_id', id).gte('event_date', today()).order('event_date'));
      var an = chk(await sb.from('announcements').select('*').eq('mosque_id', id).or('expires_on.is.null,expires_on.gte.' + today()).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(50));
      return {
        notices: an.map(anShape),
        pending: cm.filter(function (c) { return c.status === 'pending'; }).map(cmShape),
        approved: cm.filter(function (c) { return c.status === 'approved'; }).map(cmShape),
        reports: rp.map(function (r) { return { id: r.id, prayer: r.prayer, message: r.message, ts: r.created_at }; }),
        events: ev.map(evShape)
      };
    },
    saveTimes: async function (id, rows, from) {
      var u = await Live.getUser();
      chk(await sb.from('prayer_times').upsert(rows.map(function (r) {
        return { mosque_id: id, effective_from: from, shift: 1, prayer: r.prayer, azan: r.azan, jamat: r.jamat, jamat2: r.jamat2 || null, jamat3: r.jamat3 || null, created_by: u && u.id };
      }), { onConflict: 'mosque_id,prayer,shift,effective_from' }));
    },
    moderate: async function (cid, status) { chk(await sb.from('comments').update({ status: status }).eq('id', cid)); },
    deleteComment: async function (cid) { chk(await sb.from('comments').delete().eq('id', cid)); },
    addEvent: async function (id, e) { chk(await sb.from('events').insert(Object.assign({ mosque_id: id }, e))); },
    deleteEvent: async function (eid) { chk(await sb.from('events').delete().eq('id', eid)); },
    addNotice: async function (id, n) { chk(await sb.from('announcements').insert(Object.assign({ mosque_id: id }, n))); },
    deleteNotice: async function (nid) { chk(await sb.from('announcements').delete().eq('id', nid)); },
    pinNotice: async function (nid, on) { chk(await sb.from('announcements').update({ pinned: !!on }).eq('id', nid)); },
    resolveReport: async function (rid) { chk(await sb.from('time_reports').update({ resolved: true }).eq('id', rid)); },
    saveDetails: async function (id, f) { chk(await sb.from('mosques').update(f).eq('id', id)); }
  };

  /* =================== DEMO (sample data, this browser only) =================== */
  var DKEY = 'mf_demo_v5', UKEY = 'mf_demo_user', DB = null, demoUser = null;
  function shift(t, m) { var p = t.split(':'), x = +p[0] * 60 + +p[1] + m; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
  function seed() {
    var base = { fajr: ['05:10', '05:30'], dhuhr: ['12:10', '12:45'], asr: ['16:10', '16:30'], maghrib: ['17:48', '17:53'], isha: ['19:05', '19:30'], jumuah: ['12:30', '13:15'] };
    var L = [
      ['masjid-e-noor', 'Masjid-e-Noor', 'مسجدِ نور', 'Electronic City Phase 1', 'الیکٹرانک سٹی فیز 1', 12.8452, 77.6602, 0, 'verified', [1, 1, 1, 0, 1]],
      ['al-falah-masjid', 'Al-Falah Masjid', 'مسجدِ الفلاح', 'Konappana Agrahara', 'کوناپنا اگرہارا', 12.8400, 77.6500, -2, 'verified', [0, 1, 0, 1, 0]],
      ['masjid-e-quba', 'Masjid-e-Quba', 'مسجدِ قبا', 'Neeladri Nagar', 'نیلادری نگر', 12.8350, 77.6700, 3, 'verified', [1, 1, 1, 1, 1]],
      ['jama-masjid-hosur-road', 'Jama Masjid Hosur Road', 'جامع مسجد ہوسور روڈ', 'Hosur Road', 'ہوسور روڈ', 12.8640, 77.6650, 15, 'verified', [1, 1, 1, 0, 0]],
      ['masjid-e-rahmath', 'Masjid-e-Rahmath', 'مسجدِ رحمت', 'Singasandra', 'سنگاسندرا', 12.8620, 77.6400, 20, 'verified', [0, 1, 0, 0, 0]],
      ['madina-masjid', 'Madina Masjid', 'مدینہ مسجد', 'Huskur', 'ہسکور', 12.8280, 77.6450, 30, 'verified', [0, 1, 1, 0, 0]],
      ['masjid-e-bilal', 'Masjid-e-Bilal', '', 'Doddathoguru', '', 12.8500, 77.6750, 5, 'pending', [0, 1, 0, 0, 0]],
      // along the Bengaluru – Chennai highway (for the journey planner demo); towns further east pray a little earlier
      ['masjid-e-hosur', 'Masjid-e-Hosur', 'مسجدِ ہوسور', 'Hosur', 'ہوسور', 12.7400, 77.8270, -1, 'verified', [1, 1, 1, 0, 0]],
      ['masjid-e-krishnagiri', 'Masjid-e-Krishnagiri', 'مسجدِ کرشناگری', 'Krishnagiri', 'کرشناگری', 12.5205, 78.2150, -3, 'verified', [0, 1, 1, 0, 0]],
      ['ambur-jama-masjid', 'Ambur Jama Masjid', 'جامع مسجد امبور', 'Ambur', 'امبور', 12.7915, 78.7150, -6, 'verified', [1, 1, 1, 1, 0]],
      ['masjid-e-vellore', 'Masjid-e-Vellore', 'مسجدِ ویلور', 'Vellore', 'ویلور', 12.9180, 79.1310, -8, 'verified', [1, 1, 1, 0, 1]],
      ['masjid-e-sriperumbudur', 'Masjid-e-Sriperumbudur', 'مسجدِ سری پیرمبدور', 'Sriperumbudur', 'سری پیرمبدور', 12.9690, 79.9430, -11, 'verified', [0, 1, 1, 0, 0]],
      ['masjid-e-chennai-central', 'Masjid-e-Chennai Central', 'مسجدِ چنئی سینٹرل', 'Chennai Central', 'چنئی سینٹرل', 13.0830, 80.2720, -12, 'verified', [1, 1, 0, 1, 1]]
    ];
    var ms = [], rows = [], past = addDays(-30), ts = new Date(Date.now() - 2 * 864e5).toISOString();
    L.forEach(function (x, i) {
      var id = 'm' + (i + 1);
      ms.push({ id: id, slug: x[0], name_en: x[1], name_ur: x[2] || null, area_en: x[3], area_ur: x[4] || null, address_en: x[3] + ', Bengaluru', address_ur: null,
        lat: x[5], lng: x[6], phone: '+91 80000 ' + String(i + 1).padStart(5, '0'), google_place_id: null, status: x[8], timezone: 'Asia/Kolkata',
        women_section: !!x[9][0], wudu_area: !!x[9][1], parking: !!x[9][2], wheelchair_access: !!x[9][3], air_conditioned: !!x[9][4],
        times_updated_at: new Date(Date.now() - (i === 4 ? 40 : 2 + i) * 864e5).toISOString() });
      Object.keys(base).forEach(function (p) {
        var off = x[7], keepMaghrib = p === 'maghrib' ? Math.round(off / 5) : off;
        rows.push({ mosque_id: id, prayer: p, shift: 1, azan: shift(base[p][0], p === 'maghrib' ? keepMaghrib : Math.round(off / 2)), jamat: shift(base[p][1], keepMaghrib),
          jamat2: (i === 0 && p === 'asr') ? '17:00' : (i === 0 && p === 'jumuah') ? '14:00' : null, effective_from: past, created_at: ts });
      });
    });
    rows.push({ mosque_id: 'm1', prayer: 'isha', shift: 1, azan: '19:15', jamat: '19:45', jamat2: null, effective_from: addDays(6), created_at: ts });
    function ev(m, t, d, tm, det) { return { id: 'e' + Math.random().toString(36).slice(2, 8), mosque_id: m, title_en: t, title_ur: null, details_en: det, details_ur: null, event_date: addDays(d), event_time: tm }; }
    var evs = [ev('m1', 'Weekly Dars-e-Quran', 1, '18:15', 'Tafseer session after Maghrib. Separate hall for women.'), ev('m1', 'Blood Donation Camp', 9, '09:00', 'With a local hospital. All blood groups welcome.'), ev('m1', 'Islamic Studies for Kids', 13, '10:00', 'Saturday classes for ages 6 to 12.'),
      ev('m3', 'Community Iftar & Dinner', 4, '19:45', 'Monthly gathering. Please register with the committee.'), ev('m4', 'Seerah Lecture', 3, '20:00', 'Guest speaker after Isha.')];
    var now = Date.now();
    var cms = [
      { id: 'c1', mosque_id: 'm1', author_name: 'Imran S.', body: 'Is there parking for Jumah? It gets crowded around 1 PM.', status: 'approved', created_at: new Date(now - 2 * 864e5).toISOString() },
      { id: 'c2', mosque_id: 'm1', author_name: 'Committee', body: 'Yes, overflow parking is behind the building. Please come 15 minutes early on Fridays.', status: 'approved', created_at: new Date(now - 2 * 864e5 + 36e5).toISOString() },
      { id: 'c3', mosque_id: 'm1', author_name: 'Farhan A.', body: 'Can the Isha jamat be 15 minutes later in summer?', status: 'pending', created_at: new Date(now - 5 * 36e5).toISOString() },
      { id: 'c4', mosque_id: 'm3', author_name: 'Sameer K.', body: 'JazakAllah for the iftar arrangements last month.', status: 'pending', created_at: new Date(now - 864e5).toISOString() }
    ];
    return {
      mosques: ms, times: rows, events: evs, comments: cms, claims: [],
      announcements: [{ id: 'a1', mosque_id: 'm1', body_en: 'Dars-e-Quran today after Maghrib. All welcome.', body_ur: 'آج مغرب کے بعد درسِ قرآن۔ سب مدعو ہیں۔', pinned: true, expires_on: null, created_at: new Date().toISOString() }],
      reports: [{ id: 'r1', mosque_id: 'm1', prayer: 'fajr', message: 'Fajr jamat was at 5:35 today, not 5:30.', resolved: false, created_at: new Date(now - 864e5).toISOString() }],
      users: [{ id: 'u0', email: 'aisha@demo.in', name: 'Aisha', mosques: [] }, { id: 'u1', email: 'noor@demo.in', name: 'Noor committee', password: 'demo123', mosques: ['m1'] }, { id: 'u2', email: 'quba@demo.in', name: 'Quba committee', password: 'demo123', mosques: ['m3'] }, { id: 'u3', email: 'bilal@demo.in', name: 'Bilal committee', password: 'demo123', mosques: ['m7'] }, { id: 'u9', email: 'admin@demo.in', name: 'Super admin', mosques: [], super: true }]
    };
  }
  function save() { try { localStorage.setItem(DKEY, JSON.stringify(DB)); } catch (e) {} }
  function delay(v) { return new Promise(function (r) { setTimeout(function () { r(v === undefined ? undefined : copy(v)); }, 120); }); }
  function mine(id) { if (!demoUser) throw new Error('Not signed in'); var u = DB.users.filter(function (x) { return x.id === demoUser.id; })[0]; var vm = DB.mosques.filter(function (x) { return x.id === id; })[0], vol = u && vm && vm.added_by === u.id && vm.status === 'pending'; /* whoever added a pending mosque may fill in its times */ if (!u || (!u.super && u.mosques.indexOf(id) < 0 && !vol)) throw new Error('Not allowed for this mosque'); }
  function mrow(id) { return DB.mosques.filter(function (m) { return m.id === id; })[0]; }
  var Demo = {
    mode: 'demo',
    init: async function () {
      try { DB = JSON.parse(localStorage.getItem(DKEY)); } catch (e) { DB = null; }
      if (!DB || !DB.mosques) { DB = seed(); save(); }
      try { demoUser = JSON.parse(localStorage.getItem(UKEY)); } catch (e) { demoUser = null; }
    },
    reset: function () { DB = seed(); save(); demoUser = null; try { localStorage.removeItem(UKEY); } catch (e) {} },
    listMosques: function () { var g = group(DB.times); return delay(DB.mosques.filter(function (m) { return m.status === 'verified'; }).map(function (m) { return shape(m, g[m.id]); })); },
    detail: function (id) {
      var td = today();
      return delay({
        events: DB.events.filter(function (e) { return e.mosque_id === id && e.event_date >= td; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : 1; }).map(evShape),
        announcements: DB.announcements.filter(function (a) { return a.mosque_id === id && (!a.expires_on || a.expires_on >= td); }).map(anShape),
        comments: DB.comments.filter(function (c) { return c.mosque_id === id && c.status === 'approved'; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).map(cmShape)
      });
    },
    submitComment: function (id, name, body) { DB.comments.push({ id: 'c' + Date.now(), mosque_id: id, author_name: name, body: body, status: 'pending', created_at: new Date().toISOString() }); save(); return delay(); },
    submitReport: function (id, prayer, message) { DB.reports.push({ id: 'r' + Date.now(), mosque_id: id, prayer: prayer || null, message: message, resolved: false, created_at: new Date().toISOString() }); save(); return delay(); },
    submitClaim: function (c) { DB.claims.push(Object.assign({ id: 'k' + Date.now(), status: 'new' }, c)); save(); return delay(); },
    signIn: function (email, pw) {
      var u = DB.users.filter(function (x) { return x.email === String(email).trim().toLowerCase() && x.password === pw; })[0];
      if (!u) return Promise.reject(new Error('Invalid login credentials'));
      demoUser = { id: u.id, email: u.email }; try { localStorage.setItem(UKEY, JSON.stringify(demoUser)); } catch (e) {}
      return delay();
    },
    signOut: function () { demoUser = null; try { localStorage.removeItem(UKEY); } catch (e) {} return delay(); },
    getUser: function () { if (!demoUser) return delay(null); var u = DB.users.filter(function (x) { return x.id === demoUser.id; })[0]; return delay(u ? { id: u.id, email: u.email, name: u.name } : null); },
    myMosques: function () {
      if (!demoUser) return delay([]);
      var u = DB.users.filter(function (x) { return x.id === demoUser.id; })[0], g = group(DB.times);
      return delay(DB.mosques.filter(function (m) { return u && u.mosques.indexOf(m.id) >= 0; }).map(function (m) { return shape(m, g[m.id]); }));
    },
    adminData: function (id) {
      mine(id); var td = today();
      var cm = DB.comments.filter(function (c) { return c.mosque_id === id; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
      return delay({
        notices: DB.announcements.filter(function (a) { return a.mosque_id === id && (!a.expires_on || a.expires_on >= td); }).sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || ((a.created_at || '') < (b.created_at || '') ? 1 : -1); }).map(anShape),
        pending: cm.filter(function (c) { return c.status === 'pending'; }).map(cmShape),
        approved: cm.filter(function (c) { return c.status === 'approved'; }).map(cmShape),
        reports: DB.reports.filter(function (r) { return r.mosque_id === id && !r.resolved; }).map(function (r) { return { id: r.id, prayer: r.prayer, message: r.message, ts: r.created_at }; }),
        events: DB.events.filter(function (e) { return e.mosque_id === id && e.event_date >= td; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : 1; }).map(evShape)
      });
    },
    saveTimes: function (id, rows, from) {
      mine(id); var ts = new Date().toISOString();
      rows.forEach(function (r) {
        DB.times = DB.times.filter(function (x) { return !(x.mosque_id === id && x.prayer === r.prayer && x.shift === 1 && x.effective_from === from); });
        DB.times.push({ mosque_id: id, prayer: r.prayer, shift: 1, azan: r.azan, jamat: r.jamat, jamat2: r.jamat2 || null, jamat3: r.jamat3 || null, effective_from: from, created_at: ts });
      });
      mrow(id).times_updated_at = ts; save(); return delay();
    },
    moderate: function (cid, status) { var c = DB.comments.filter(function (x) { return x.id === cid; })[0]; if (c) { mine(c.mosque_id); c.status = status; save(); } return delay(); },
    deleteComment: function (cid) { var c = DB.comments.filter(function (x) { return x.id === cid; })[0]; if (c) { mine(c.mosque_id); DB.comments = DB.comments.filter(function (x) { return x.id !== cid; }); save(); } return delay(); },
    addEvent: function (id, e) { mine(id); DB.events.push(Object.assign({ id: 'e' + Date.now(), mosque_id: id }, e)); save(); return delay(); },
    addNotice: function (id, n) { mine(id); DB.announcements.push(Object.assign({ id: 'a' + Date.now(), mosque_id: id, pinned: false, created_at: new Date().toISOString() }, n)); save(); return delay(); },
    deleteNotice: function (nid) { var n = DB.announcements.filter(function (x) { return x.id === nid; })[0]; if (n) { mine(n.mosque_id); DB.announcements = DB.announcements.filter(function (x) { return x.id !== nid; }); save(); } return delay(); },
    pinNotice: function (nid, on) { var n = DB.announcements.filter(function (x) { return x.id === nid; })[0]; if (n) { mine(n.mosque_id); n.pinned = !!on; save(); } return delay(); },
    deleteEvent: function (eid) { var e = DB.events.filter(function (x) { return x.id === eid; })[0]; if (e) { mine(e.mosque_id); DB.events = DB.events.filter(function (x) { return x.id !== eid; }); save(); } return delay(); },
    resolveReport: function (rid) { var r = DB.reports.filter(function (x) { return x.id === rid; })[0]; if (r) { mine(r.mosque_id); r.resolved = true; save(); } return delay(); },
    saveDetails: function (id, f) { mine(id); Object.assign(mrow(id), f); save(); return delay(); }
  };


  /* =================== Community: reviews, photos, timetable photos =================== */
  var FAC = ['women_section', 'wudu_area', 'parking', 'bike_parking', 'wheelchair_access', 'clean_toilets', 'drinking_water', 'air_conditioned'];
  var BUCKET = 'mosque-photos';
  // Facilities shown to users = set by the committee, or confirmed by visitors (at least 2 "yes" and twice as many yes as no).
  function withSummary(m, s) {
    s = s || {}; var votes = s.votes || {}, fac = {}, by = {};
    m.facCommittee = Object.assign({}, m.facilities);
    FAC.forEach(function (k) {
      var c = !!(m.facilities && m.facilities[k]), v = votes[k] || { yes: 0, no: 0 }, vis = v.yes >= 2 && v.yes >= 2 * v.no;
      fac[k] = c || vis; by[k] = c ? 'committee' : vis ? 'visitors' : null;
    });
    m.facilities = fac; m.facBy = by; m.votes = votes;
    m.rating = { avg: s.rating_avg != null ? +s.rating_avg : null, count: s.rating_count || 0 };
    return m;
  }
  function uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2); }
  function deviceId() { var v; try { v = localStorage.getItem('mf_device'); if (!v) { v = uid(); localStorage.setItem('mf_device', v); } } catch (e) { v = 'tmp-' + uid(); } return v; }
  function toDataUrl(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  function rvShape(r) { return { id: r.id, rating: r.rating, answers: r.answers || {}, body: r.body, name: r.author_name, ts: r.created_at, status: r.body_status }; }
  function sgShape(s) { return { id: s.id, times: s.times, photo: s.photo_path, ocr: s.ocr, name: s.submitter_name, ts: s.created_at }; }

  // ----- live -----
  async function signed(paths) {
    var out = {}; paths = paths.filter(Boolean); if (!paths.length) return out;
    var r = await sb.storage.from(BUCKET).createSignedUrls(paths, 3600);
    (r.data || []).forEach(function (x) { if (x.signedUrl) out[x.path] = x.signedUrl; });
    return out;
  }
  async function liveUpload(id, files, meta) {
    for (var i = 0; i < files.length; i++) {
      var path = id + '/' + uid() + '.jpg';
      chk(await sb.storage.from(BUCKET).upload(path, files[i], { contentType: 'image/jpeg', upsert: false }));
      chk(await sb.from('photos').insert({ mosque_id: id, path: path, caption: (meta && meta.caption) || null, uploader_name: (meta && meta.name) || null }));
    }
  }
  var liveList = Live.listMosques, liveDetail = Live.detail, liveAdmin = Live.adminData;
  Object.assign(Live, {
    listMosques: async function () {
      var base = await liveList(), sums = {};
      try { (chk(await sb.rpc('mosque_summaries')) || []).forEach(function (s) { sums[s.mosque_id] = s; }); } catch (e) { console.warn('summaries', e); }
      return base.map(function (m) { return withSummary(m, sums[m.id]); });
    },
    myMosques: (function (orig) { return async function () { return (await orig()).map(function (m) { return withSummary(m, null); }); }; })(Live.myMosques),
    detail: async function (id) {
      var d = await liveDetail(id);
      var rv = chk(await sb.from('reviews').select('id,rating,answers,body,author_name,created_at,body_status').eq('mosque_id', id).eq('body_status', 'approved').order('created_at', { ascending: false }).limit(50));
      var ph = chk(await sb.from('photos').select('id,path,caption,uploader_name,created_at').eq('mosque_id', id).eq('status', 'approved').order('created_at', { ascending: false }).limit(60));
      var urls = await signed(ph.map(function (x) { return x.path; }));
      var dist = chk(await sb.rpc('mosque_rating_dist', { p_mosque: id })) || [0, 0, 0, 0, 0];
      d.reviews = rv.map(rvShape); d.dist = dist;
      d.photos = ph.map(function (x) { return { id: x.id, url: urls[x.path], caption: x.caption, name: x.uploader_name }; }).filter(function (x) { return x.url; });
      return d;
    },
    submitReview: async function (id, r) {
      var res = await sb.from('reviews').insert({ mosque_id: id, rating: r.rating || null, answers: r.answers || {}, body: r.body || null, author_name: r.name, device_id: deviceId() });
      if (res.error) throw new Error(res.error.code === '23505' ? 'already_reviewed' : res.error.message);
      if (r.photos && r.photos.length) await liveUpload(id, r.photos, { name: r.name });
    },
    uploadPhotos: function (id, files, meta) { return liveUpload(id, files, meta); },
    readTimetable: async function (b64, mediaType, id) {
      var r = await sb.functions.invoke('read-timetable', { body: { image: b64, media_type: mediaType, mosque_id: id } });
      if (r.error) { var msg = 'ocr_failed'; try { var j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (e) {} throw new Error(msg); }
      return r.data;
    },
    submitSuggestion: async function (id, times, blob, name, ocr) {
      var path = null;
      if (blob) { path = id + '/ts-' + uid() + '.jpg'; chk(await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' })); }
      chk(await sb.from('time_suggestions').insert({ mosque_id: id, times: times, photo_path: path, ocr: ocr || null, submitter_name: name || null }));
    },
    adminData: async function (id) {
      var a = await liveAdmin(id);
      var sg = chk(await sb.from('time_suggestions').select('*').eq('mosque_id', id).eq('status', 'pending').order('created_at', { ascending: false }));
      var ph = chk(await sb.from('photos').select('*').eq('mosque_id', id).eq('status', 'pending').order('created_at', { ascending: false }));
      var rv = chk(await sb.from('reviews').select('*').eq('mosque_id', id).eq('body_status', 'pending').order('created_at', { ascending: false }));
      var urls = await signed(sg.map(function (s) { return s.photo_path; }).concat(ph.map(function (x) { return x.path; })));
      a.suggestions = sg.map(function (s) { var o = sgShape(s); o.url = urls[s.photo_path]; return o; });
      a.photos = ph.map(function (x) { return { id: x.id, url: urls[x.path], caption: x.caption, name: x.uploader_name, ts: x.created_at }; });
      a.reviews = rv.map(rvShape);
      return a;
    },
    decideSuggestion: async function (sid, status) { chk(await sb.from('time_suggestions').update({ status: status }).eq('id', sid)); },
    decidePhoto: async function (pid, status) { chk(await sb.from('photos').update({ status: status }).eq('id', pid)); },
    decideReview: async function (rid, status) { chk(await sb.from('reviews').update({ body_status: status }).eq('id', rid)); }
  });

  // ----- demo -----
  function svgUrl(s) { return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(s); }
  function demoFacade(a, b, v) {
    return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="#fdf6e3"/></linearGradient></defs><rect width="640" height="420" fill="url(#s)"/>' +
      '<rect y="330" width="640" height="90" fill="#cfc6b4"/><rect x="150" y="190" width="340" height="150" fill="' + b + '"/>' +
      '<path d="M320 70c-10 30-110 55-110 130h220c0-75-100-100-110-130z" fill="' + b + '"/><rect x="316" y="40" width="8" height="34" fill="#c9a227"/>' +
      (v ? '<rect x="95" y="110" width="30" height="230" fill="' + b + '"/><path d="M110 70l20 40h-40z" fill="#c9a227"/><rect x="515" y="110" width="30" height="230" fill="' + b + '"/><path d="M530 70l20 40h-40z" fill="#c9a227"/>' : '<rect x="520" y="90" width="34" height="250" fill="' + b + '"/><path d="M537 45l22 45h-44z" fill="#c9a227"/>') +
      '<path d="M285 340v-70a35 35 0 0 1 70 0v70z" fill="#5d4037"/><path d="M190 300v-40a18 18 0 0 1 36 0v40zM414 300v-40a18 18 0 0 1 36 0v40z" fill="#4e6e81"/></svg>');
  }
  function demoBoard(t) { // a timetable board with analog clocks, like many mosques have
    var P = [['fajr', 'FAJR', 'فجر'], ['dhuhr', 'ZUHR', 'ظہر'], ['asr', 'ASR', 'عصر'], ['maghrib', 'MAGHRIB', 'مغرب'], ['isha', 'ISHA', 'عشاء'], ['jumuah', 'JUMA', 'جمعہ']];
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420"><rect width="900" height="420" rx="18" fill="#5b3a1e"/><rect x="18" y="18" width="864" height="384" rx="10" fill="#0f4d2e"/>' +
      '<text x="450" y="70" text-anchor="middle" font-family="Georgia,serif" font-size="34" fill="#f5e6b8">PRAYER TIMES</text>';
    P.forEach(function (p, i) {
      var x = 85 + i * 146, y = 200, hm = (t[p[0]] && t[p[0]].jamat) || '12:00', h = +hm.split(':')[0] % 12, m = +hm.split(':')[1];
      var ah = (h + m / 60) * 30 * Math.PI / 180, am = m * 6 * Math.PI / 180;
      s += '<circle cx="' + x + '" cy="' + y + '" r="58" fill="#fffdf5" stroke="#c9a227" stroke-width="6"/>';
      for (var k = 0; k < 12; k++) { var a = k * 30 * Math.PI / 180; s += '<line x1="' + (x + 46 * Math.sin(a)) + '" y1="' + (y - 46 * Math.cos(a)) + '" x2="' + (x + 52 * Math.sin(a)) + '" y2="' + (y - 52 * Math.cos(a)) + '" stroke="#333" stroke-width="3"/>'; }
      s += '<line x1="' + x + '" y1="' + y + '" x2="' + (x + 28 * Math.sin(ah)) + '" y2="' + (y - 28 * Math.cos(ah)) + '" stroke="#111" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="' + x + '" y1="' + y + '" x2="' + (x + 44 * Math.sin(am)) + '" y2="' + (y - 44 * Math.cos(am)) + '" stroke="#111" stroke-width="3.5" stroke-linecap="round"/><circle cx="' + x + '" cy="' + y + '" r="5" fill="#b71c1c"/>' +
        '<text x="' + x + '" y="300" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="22" fill="#f5e6b8">' + p[1] + '</text>' +
        '<text x="' + x + '" y="336" text-anchor="middle" font-family="serif" font-size="26" fill="#f5e6b8">' + p[2] + '</text>';
    });
    return svgUrl(s + '</svg>');
  }
  function demoTimes(id) {
    var g = group(DB.times)[id] || [], m = mrow(id), sh = shape(m, g), out = {};
    ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'].forEach(function (p) { var x = sh.times[p] || {}; out[p] = { azan: x.azan || '', jamat: x.jamat || '' }; });
    return out;
  }
  function addMin(hm, n) { if (!hm) return hm; return shift(hm, n); }
  function seedCommunity() {
    var now = Date.now(), ago = function (d) { return new Date(now - d * 864e5).toISOString(); };
    function rv(id, m, rating, ans, body, name, d, st) { return { id: id, mosque_id: m, rating: rating, answers: ans, body: body, author_name: name, device_id: 'seed-' + id, body_status: body ? (st || 'approved') : 'none', removed: false, created_at: ago(d) }; }
    var Y = true, N = false;
    DB.reviews = [
      rv('v1', 'm1', 5, { wheelchair_access: Y, parking: Y, women_section: Y, wudu_area: Y, clean_toilets: Y }, 'Very clean wudu area and separate hall for sisters. Parking fills up on Fridays.', 'Arif K.', 6),
      rv('v2', 'm1', 4, { parking: Y, bike_parking: Y, women_section: Y, drinking_water: Y }, 'Jamat always starts on time. Good place to stop when travelling on Hosur Road.', 'Sana M.', 12),
      rv('v3', 'm1', 5, { wheelchair_access: Y, wudu_area: Y, air_conditioned: N }, null, 'Rashid', 20),
      rv('v4', 'm1', 4, { parking: N, bike_parking: Y }, 'The imam recites beautifully. Only street parking for cars.', 'Junaid', 30),
      rv('v5', 'm1', 3, { clean_toilets: N }, 'Toilets need more cleaning.', 'Visitor', 1, 'pending'),
      rv('v6', 'm3', 5, { wheelchair_access: Y, parking: Y, women_section: Y }, 'Spacious and well maintained.', 'Faisal', 9),
      rv('v7', 'm3', 4, { wheelchair_access: Y, parking: Y }, null, 'Nadeem', 15),
      rv('v8', 'm2', 4, { bike_parking: Y, parking: N }, 'Small but peaceful mosque.', 'Imran', 4),
      rv('v9', 'm2', 4, { bike_parking: Y, women_section: Y }, null, 'Ayesha', 8),
      rv('v10', 'm8', 5, { parking: Y, women_section: Y, clean_toilets: Y, drinking_water: Y }, 'Ideal stop on the Chennai highway, large car park.', 'Traveller', 3),
      rv('v11', 'm8', 4, { parking: Y, clean_toilets: Y }, null, 'Shoaib', 11)
    ];
    DB.photos = [
      { id: 'p1', mosque_id: 'm1', url: demoFacade('#bde0fe', '#f4f1ea', 1), caption: 'Main entrance', uploader_name: 'Arif K.', status: 'approved', created_at: ago(6) },
      { id: 'p2', mosque_id: 'm1', url: demoFacade('#ffd6a5', '#e9edc9', 0), caption: 'From the main road', uploader_name: 'Sana M.', status: 'approved', created_at: ago(12) },
      { id: 'p3', mosque_id: 'm1', url: demoBoard(demoTimes('m1')), caption: 'Timetable board', uploader_name: 'Rashid', status: 'approved', created_at: ago(20) },
      { id: 'p4', mosque_id: 'm3', url: demoFacade('#caf0f8', '#ffffff', 1), caption: '', uploader_name: 'Faisal', status: 'approved', created_at: ago(9) },
      { id: 'p5', mosque_id: 'm8', url: demoFacade('#e2ece9', '#fefae0', 0), caption: 'Car park on the left', uploader_name: 'Traveller', status: 'approved', created_at: ago(3) },
      { id: 'p6', mosque_id: 'm1', url: demoFacade('#d8e2dc', '#ffe5d9', 0), caption: 'New wudu area', uploader_name: 'Visitor', status: 'pending', created_at: ago(0.2) }
    ];
    var proposed = demoTimes('m1'); proposed.isha.jamat = '19:45'; proposed.isha.azan = '19:15'; proposed.fajr.jamat = '05:35';
    DB.suggestions = [{ id: 's1', mosque_id: 'm1', times: proposed, photo: demoBoard(proposed), ocr: { confidence: 'high', board_type: 'analog_clocks' }, submitter_name: 'Bilal (traveller)', status: 'pending', created_at: ago(0.1) }];
    save();
  }
  var demoInit = Demo.init, demoList = Demo.listMosques, demoDetail = Demo.detail, demoAdmin = Demo.adminData, demoMine = Demo.myMosques;
  function demoSummaries() {
    var s = {};
    DB.reviews.forEach(function (r) {
      if (r.removed) return; var x = s[r.mosque_id] = s[r.mosque_id] || { sum: 0, rating_count: 0, votes: {} };
      if (r.rating) { x.sum += r.rating; x.rating_count++; }
      Object.keys(r.answers || {}).forEach(function (k) { var v = x.votes[k] = x.votes[k] || { yes: 0, no: 0 }; if (r.answers[k] === true) v.yes++; else if (r.answers[k] === false) v.no++; });
    });
    Object.keys(s).forEach(function (k) { s[k].rating_avg = s[k].rating_count ? Math.round(s[k].sum / s[k].rating_count * 10) / 10 : null; });
    return s;
  }
  function wait(ms, v) { return new Promise(function (r) { setTimeout(function () { r(v === undefined ? undefined : copy(v)); }, ms); }); }
  async function demoPhotos(id, files, meta, extra) {
    for (var i = 0; i < files.length; i++) DB.photos.push(Object.assign({ id: 'p' + uid(), mosque_id: id, url: await toDataUrl(files[i]), caption: (meta && meta.caption) || '', uploader_name: (meta && meta.name) || '', status: 'pending', created_at: new Date().toISOString() }, extra || {}));
  }
  Object.assign(Demo, {
    init: async function () { await demoInit(); if (!DB.reviews) seedCommunity(); },
    reset: (function (orig) { return function () { orig(); seedCommunity(); }; })(Demo.reset),
    listMosques: async function () { var l = await demoList(), s = demoSummaries(); return l.map(function (m) { return withSummary(m, s[m.id]); }); },
    myMosques: async function () { return (await demoMine()).map(function (m) { return withSummary(m, null); }); },
    detail: async function (id) {
      var d = await demoDetail(id), dist = [0, 0, 0, 0, 0];
      DB.reviews.forEach(function (r) { if (r.mosque_id === id && r.rating && !r.removed) dist[r.rating - 1]++; });
      d.dist = dist;
      d.reviews = DB.reviews.filter(function (r) { return r.mosque_id === id && r.body_status === 'approved' && !r.removed; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).map(rvShape);
      d.photos = DB.photos.filter(function (p) { return p.mosque_id === id && p.status === 'approved'; }).map(function (p) { return { id: p.id, url: p.url, caption: p.caption, name: p.uploader_name }; });
      return copy(d);
    },
    submitReview: async function (id, r) {
      var dev = deviceId();
      if (DB.reviews.some(function (x) { return x.mosque_id === id && x.device_id === dev; })) throw new Error('already_reviewed');
      var body = (r.body || '').trim() || null;
      DB.reviews.push({ id: 'v' + uid(), mosque_id: id, rating: r.rating || null, answers: r.answers || {}, body: body, author_name: r.name, device_id: dev, body_status: body ? 'pending' : 'none', removed: false, created_at: new Date().toISOString() });
      if (r.photos && r.photos.length) await demoPhotos(id, r.photos, { name: r.name });
      save(); return wait(150);
    },
    uploadPhotos: async function (id, files, meta) { await demoPhotos(id, files, meta); save(); return wait(150); },
    readTimetable: async function (b64, mediaType, id) {
      // Demo only: pretends the AI read the board. The live version sends the photo to the AI reader.
      var t = demoTimes(id); t.isha.jamat = addMin(t.isha.jamat, 15); t.isha.azan = addMin(t.isha.azan, 10); t.fajr.jamat = addMin(t.fajr.jamat, 5);
      return wait(1600, { ok: true, is_timetable: true, board_type: 'analog_clocks', confidence: 'medium', notes: 'Demo: simulated reading. Once the backend is connected, the AI reads your actual photo.', times: t });
    },
    submitSuggestion: async function (id, times, blob, name, ocr) {
      DB.suggestions.push({ id: 's' + uid(), mosque_id: id, times: times, photo: blob ? await toDataUrl(blob) : null, ocr: ocr || null, submitter_name: name || null, status: 'pending', created_at: new Date().toISOString() });
      save(); return wait(150);
    },
    adminData: async function (id) {
      var a = await demoAdmin(id);
      a.suggestions = DB.suggestions.filter(function (s) { return s.mosque_id === id && s.status === 'pending'; }).map(function (s) { return { id: s.id, times: s.times, url: s.photo, ocr: s.ocr, name: s.submitter_name, ts: s.created_at }; });
      a.photos = DB.photos.filter(function (p) { return p.mosque_id === id && p.status === 'pending'; }).map(function (p) { return { id: p.id, url: p.url, caption: p.caption, name: p.uploader_name, ts: p.created_at }; });
      a.reviews = DB.reviews.filter(function (r) { return r.mosque_id === id && r.body_status === 'pending'; }).map(rvShape);
      return copy(a);
    },
    decideSuggestion: function (sid, status) { var s = DB.suggestions.filter(function (x) { return x.id === sid; })[0]; if (s) { mine(s.mosque_id); s.status = status; save(); } return wait(100); },
    decidePhoto: function (pid, status) { var p = DB.photos.filter(function (x) { return x.id === pid; })[0]; if (p) { mine(p.mosque_id); p.status = status; save(); } return wait(100); },
    decideReview: function (rid, status) { var r = DB.reviews.filter(function (x) { return x.id === rid; })[0]; if (r) { mine(r.mosque_id); r.body_status = status; save(); } return wait(100); }
  });
  window.MF_FAC = FAC;

  /* =================== Accounts, roles, follows, settings, notifications, committee requests, super admin =================== */
  function slugify(s) { return String(s || 'masjid').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'masjid'; }
  function here() { return location.origin + location.pathname; }
  async function codeFn(body) {
    var res = await fetch(C.SUPABASE_URL + '/functions/v1/email-code', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY }, body: JSON.stringify(body) });
    var j = {}; try { j = await res.json(); } catch (e) {}
    if (!res.ok) { var er = new Error(j.error || 'server'); er.code = j.error || 'server'; er.seconds = j.seconds; er.left = j.left; throw er; }
    return j;
  }
  Object.assign(Live, {
    signInGoogle: async function () { chk(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here() } })); },
    signInGoogleToken: async function (token, nonce) { chk(await sb.auth.signInWithIdToken({ provider: 'google', token: token, nonce: nonce })); },
    // 4-digit email codes come from the email-code edge function; it hands back a one-time token that becomes a normal session.
    sendEmailCode: async function (email) { await codeFn({ action: 'send', email: email }); },
    verifyEmailCode: async function (email, code) { var r = await codeFn({ action: 'verify', email: email, code: code }); chk(await sb.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' })); },
    setPassword: async function (pw) { chk(await sb.auth.updateUser({ password: pw, data: { has_pw: true } })); },
    needsProfile: async function () { var r = await sb.auth.getUser(); var u = r.data && r.data.user; return !!u && !(u.user_metadata && u.user_metadata.profile_done); },
    profileDraft: async function () { var r = await sb.auth.getUser(); var u = r.data && r.data.user, md = (u && u.user_metadata) || {}; var p = u ? (await sb.from('profiles').select('phone').eq('id', u.id).maybeSingle()).data : null; return { name: md.full_name || md.name || '', phone: (p && p.phone) || '' }; },
    saveProfile: async function (o) { var u = await Live.getUser(); if (!u) throw new Error('Sign in first'); chk(await sb.from('profiles').upsert({ id: u.id, display_name: o.name, phone: o.phone })); chk(await sb.auth.updateUser({ data: { full_name: o.name, name: o.name, phone: o.phone, profile_done: true } })); },
    hasPassword: async function () { var r = await sb.auth.getUser(); return !!(r.data && r.data.user && r.data.user.user_metadata && r.data.user.user_metadata.has_pw); },
    onAuth: function (cb) { if (!sb) return; sb.auth.onAuthStateChange(function (ev) { cb(ev); }); },
    roles: async function () { var r = await sb.rpc('is_super'); return { super: !r.error && r.data === true }; },
    follows: async function () { var u = await Live.getUser(); if (!u) return []; return chk(await sb.from('follows').select('mosque_id,notify_times,notify_events,reminders').eq('user_id', u.id)); },
    setFollow: async function (mid, o) {
      var u = await Live.getUser(); if (!u) throw new Error('Sign in first');
      if (!o) { chk(await sb.from('follows').delete().eq('user_id', u.id).eq('mosque_id', mid)); return; }
      chk(await sb.from('follows').upsert({ user_id: u.id, mosque_id: mid, notify_times: o.notify_times !== false, notify_events: o.notify_events !== false, reminders: o.reminders || {} }, { onConflict: 'user_id,mosque_id' }));
    },
    getSettings: async function () { var u = await Live.getUser(); if (!u) return null; var r = await sb.from('profiles').select('settings,display_name,phone').eq('id', u.id).maybeSingle(); return r.data || null; },
    saveSettings: async function (s) { var u = await Live.getUser(); if (!u) return; chk(await sb.from('profiles').update({ settings: s }).eq('id', u.id)); },
    notifications: async function () {
      var r = await sb.from('notify_queue').select('id,mosque_id,kind,title,body,created_at,mosques(slug)').order('created_at', { ascending: false }).limit(30);
      return (r.data || []).map(function (n) { return { id: n.id, mosque_id: n.mosque_id, kind: n.kind, title: n.title, body: n.body, ts: n.created_at, slug: n.mosques && n.mosques.slug }; });
    },
    savePushSub: async function (token) { chk(await sb.from('push_subscriptions').upsert({ token: token, platform: 'web' }, { onConflict: 'token' })); },
    removePushSub: async function (token) { await sb.from('push_subscriptions').delete().eq('token', token); },
    saveTrip: async function (stops) { var u = await Live.getUser(); if (!u) return; chk(await sb.from('trips').upsert({ user_id: u.id, stops: stops, active: true, started_at: new Date().toISOString() }, { onConflict: 'user_id' })); },
    endTrip: async function () { var u = await Live.getUser(); if (!u) return; await sb.from('trips').update({ active: false }).eq('user_id', u.id); },
    submitRequest: async function (r) { chk(await sb.from('committee_requests').insert(r)); },
    myRequests: async function () { return chk(await sb.from('committee_requests').select('id,status,mosque_id,new_mosque,created_at,note').order('created_at', { ascending: false })); },
    getMosque: async function (id) { // super admin: any mosque, with its times
      var m = chk(await sb.from('mosques').select(MCOLS).eq('id', id).single());
      var cur = chk(await sb.from('current_prayer_times').select(TCOLS).eq('mosque_id', id)), fut = chk(await sb.from('prayer_times').select(TCOLS).eq('mosque_id', id).gt('effective_from', today()));
      return withSummary(shape(m, cur.concat(fut)), null);
    },
    superData: async function () {
      var reqs = chk(await sb.from('committee_requests').select('*').order('created_at', { ascending: false }).limit(100));
      var ms = await all(function () { return sb.from('mosques').select(MCOLS).order('name_en'); });
      var adm = chk(await sb.rpc('admin_list')) || [];
      var rv = chk(await sb.from('reviews').select('id,mosque_id,rating,body,author_name,created_at,body_status').eq('removed', false).order('created_at', { ascending: false }).limit(60));
      return {
        requests: reqs.map(function (r) { return { id: r.id, user_id: r.user_id, name: r.full_name, email: r.email, phone: r.phone, role: r.role, mosque_id: r.mosque_id, new_mosque: r.new_mosque, status: r.status, note: r.note, ts: r.created_at }; }),
        mosques: ms.map(function (m) { return { id: m.id, slug: m.slug, name: m.name_en, area: m.area_en, status: m.status, lat: m.lat, lng: m.lng, updated: m.times_updated_at }; }),
        admins: adm.map(function (a) { return { mosque_id: a.mosque_id, user_id: a.user_id, email: a.email, name: a.display_name }; }),
        reviews: rv.map(function (r) { return { id: r.id, mosque_id: r.mosque_id, rating: r.rating, body: r.body, name: r.author_name, ts: r.created_at, status: r.body_status }; })
      };
    },
    approveRequest: async function (id) {
      var r = chk(await sb.from('committee_requests').select('*').eq('id', id).single()), mid = r.mosque_id;
      if (!mid) {
        var n = r.new_mosque || {};
        mid = chk(await sb.from('mosques').insert({ slug: slugify(n.name) + '-' + Math.random().toString(36).slice(2, 6), name_en: n.name, area_en: n.area || null, address_en: n.address || null, lat: +n.lat, lng: +n.lng, google_place_id: n.place_id || null, status: 'verified' }).select('id').single()).id;
      }
      var a = await sb.from('mosque_admins').insert({ user_id: r.user_id, mosque_id: mid });
      if (a.error && a.error.code !== '23505') throw new Error(a.error.message);
      chk(await sb.from('committee_requests').update({ status: 'approved', mosque_id: mid }).eq('id', id));
    },
    rejectRequest: async function (id, note) { chk(await sb.from('committee_requests').update({ status: 'rejected', note: note || null }).eq('id', id)); },
    setMosqueStatus: async function (id, status) { chk(await sb.from('mosques').update({ status: status }).eq('id', id)); },
    addMosque: async function (f) { return chk(await sb.from('mosques').insert(Object.assign({ slug: slugify(f.name_en) + '-' + Math.random().toString(36).slice(2, 6), status: 'verified' }, f)).select('id').single()).id; },
    addAdminByEmail: async function (mid, email) {
      var uidv = chk(await sb.rpc('find_user_by_email', { p_email: email }));
      if (!uidv) throw new Error('no_such_user');
      var a = await sb.from('mosque_admins').insert({ user_id: uidv, mosque_id: mid }); if (a.error && a.error.code !== '23505') throw new Error(a.error.message);
    },
    removeAdmin: async function (mid, uidv) { chk(await sb.from('mosque_admins').delete().eq('mosque_id', mid).eq('user_id', uidv)); },
    removeRating: async function (rid) { chk(await sb.from('reviews').update({ removed: true }).eq('id', rid)); }
  });

  function du() { return demoUser && DB.users.filter(function (x) { return x.id === demoUser.id; })[0]; }
  function needSuper() { var u = du(); if (!u || !u.super) throw new Error('Not allowed'); }
  function demoNotify(mid, kind, body) { var m = mrow(mid); if (!m || m.status !== 'verified') return; DB.notifs.unshift({ id: 'n' + uid(), mosque_id: mid, kind: kind, title: m.name_en, body: body, created_at: new Date().toISOString() }); }
  var demoSave = Demo.saveTimes, demoAddEvent = Demo.addEvent, demoInit2 = Demo.init;
  Object.assign(Demo, {
    init: async function () {
      await demoInit2();
      if (!DB.follows) {
        DB.follows = [{ user_id: 'u0', mosque_id: 'm1', notify_times: true, notify_events: true, reminders: { lead: 15, prayers: ['fajr', 'isha'] } }];
        DB.profiles = {};
        DB.notifs = [{ id: 'n1', mosque_id: 'm1', kind: 'times', title: 'Masjid-e-Noor', body: 'Namaz times change from ' + addDays(6).slice(5) + '. Tap to see the new times.', created_at: new Date(Date.now() - 2 * 36e5).toISOString() },
          { id: 'n2', mosque_id: 'm1', kind: 'event', title: 'Masjid-e-Noor', body: 'Weekly Dars-e-Quran · tomorrow after Maghrib', created_at: new Date(Date.now() - 864e5).toISOString() }];
        DB.requests = [
          { id: 'q1', user_id: 'u0', name: 'Yusuf Ahmed', email: 'yusuf@example.com', phone: '+91 98450 00001', role: 'Secretary', mosque_id: null, new_mosque: { name: 'Masjid-e-Ibrahim', area: 'Hebbagodi', address: 'Hebbagodi Main Rd, Bengaluru', lat: 12.8270, lng: 77.6810 }, status: 'pending', created_at: new Date(Date.now() - 5 * 36e5).toISOString() },
          { id: 'q2', user_id: 'u0', name: 'Abdul Rahman', email: 'abdul@example.com', phone: '+91 98450 00002', role: 'Imam', mosque_id: 'm6', new_mosque: null, status: 'pending', created_at: new Date(Date.now() - 864e5).toISOString() }];
        save();
      }
    },
    accounts: function () { return DB.users.map(function (u) { return { email: u.email, name: u.name, role: u.super ? 'super' : u.mosques.length ? 'committee' : (DB.volunteers || []).some(function (v) { return v.user_id === u.id && v.status === 'approved'; }) ? 'volunteer' : 'user' }; }); },
    signInDemo: function (email) { var u = DB.users.filter(function (x) { return x.email === email; })[0]; if (!u) return Promise.reject(new Error('No such demo account')); demoUser = { id: u.id, email: u.email }; try { localStorage.setItem(UKEY, JSON.stringify(demoUser)); } catch (e) {} return wait(150); },
    // demo: any listed demo email works with the code 1234
    sendEmailCode: function (email) { var u = DB.users.filter(function (x) { return x.email === String(email).trim().toLowerCase(); })[0]; if (!u) { var e = new Error('demo_email'); e.code = 'demo_email'; return Promise.reject(e); } return wait(300); },
    verifyEmailCode: function (email, code) { if (code !== '1234') { var e = new Error('wrong_code'); e.code = 'wrong_code'; e.left = 4; return Promise.reject(e); } return Demo.signInDemo(String(email).trim().toLowerCase()); },
    setPassword: function (pw) { var u = du(); if (u) { u.password = pw; save(); } return wait(150); },
    needsProfile: function () { var u = du(); return Promise.resolve(!!u && !u.profileDone && !u.super && !u.mosques.length); },
    profileDraft: function () { return Promise.resolve({ name: '', phone: '' }); },
    saveProfile: function (o) { var u = du(); if (u) { u.name = o.name; u.phone = o.phone; u.profileDone = true; save(); } return wait(150); },
    hasPassword: function () { var u = du(); return Promise.resolve(!!(u && u.password)); },
    signInGoogle: function () { var e = new Error('demo_google'); e.code = 'demo_google'; return Promise.reject(e); },
    roles: async function () { var u = du(); return { super: !!(u && u.super) }; },
    follows: async function () { var u = du(); return copy(u ? DB.follows.filter(function (f) { return f.user_id === u.id; }) : []); },
    setFollow: async function (mid, o) {
      var u = du(); if (!u) throw new Error('Sign in first');
      DB.follows = DB.follows.filter(function (f) { return !(f.user_id === u.id && f.mosque_id === mid); });
      if (o) DB.follows.push({ user_id: u.id, mosque_id: mid, notify_times: o.notify_times !== false, notify_events: o.notify_events !== false, reminders: o.reminders || {} });
      save(); return wait(80);
    },
    getSettings: async function () { var u = du(); return u ? copy(DB.profiles[u.id] || { settings: {} }) : null; },
    saveSettings: async function (s) { var u = du(); if (!u) return; DB.profiles[u.id] = Object.assign(DB.profiles[u.id] || {}, { settings: s }); save(); },
    notifications: async function () {
      var u = du(); if (!u) return [];
      var mine2 = DB.follows.filter(function (f) { return f.user_id === u.id; }).map(function (f) { return f.mosque_id; });
      return copy(DB.notifs.filter(function (n) { return mine2.indexOf(n.mosque_id) >= 0; }).slice(0, 30).map(function (n) { var m = mrow(n.mosque_id); return { id: n.id, mosque_id: n.mosque_id, kind: n.kind, title: n.title, body: n.body, ts: n.created_at, slug: m && m.slug }; }));
    },
    savePushSub: async function () { return wait(50); },
    removePushSub: async function () { return wait(50); },
    saveTrip: async function () { return wait(30); },
    endTrip: async function () { return wait(30); },
    submitRequest: async function (r) { var u = du(); if (!u) throw new Error('Sign in first'); DB.requests.unshift({ id: 'q' + uid(), user_id: u.id, name: r.full_name, email: r.email, phone: r.phone, role: r.role, mosque_id: r.mosque_id || null, new_mosque: r.new_mosque || null, status: 'pending', created_at: new Date().toISOString() }); save(); return wait(150); },
    myRequests: async function () { var u = du(); return copy(u ? DB.requests.filter(function (r) { return r.user_id === u.id; }).map(function (r) { return { id: r.id, status: r.status, mosque_id: r.mosque_id, new_mosque: r.new_mosque, created_at: r.created_at, note: r.note }; }) : []); },
    getMosque: async function (id) { needSuper(); var g = group(DB.times); return copy(withSummary(shape(mrow(id), g[id]), null)); },
    superData: async function () {
      needSuper();
      return copy({
        requests: DB.requests.map(function (r) { return Object.assign({ ts: r.created_at }, r); }),
        mosques: DB.mosques.map(function (m) { return { id: m.id, slug: m.slug, name: m.name_en, area: m.area_en, status: m.status, lat: m.lat, lng: m.lng, updated: m.times_updated_at }; }),
        admins: [].concat.apply([], DB.users.map(function (u) { return u.mosques.map(function (mid) { return { mosque_id: mid, user_id: u.id, email: u.email, name: u.name }; }); })),
        reviews: DB.reviews.filter(function (r) { return !r.removed; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).slice(0, 60).map(function (r) { return { id: r.id, mosque_id: r.mosque_id, rating: r.rating, body: r.body, name: r.author_name, ts: r.created_at, status: r.body_status }; })
      });
    },
    approveRequest: async function (id) {
      needSuper(); var r = DB.requests.filter(function (x) { return x.id === id; })[0]; if (!r) return;
      var mid = r.mosque_id;
      if (!mid) { var n = r.new_mosque; mid = 'm' + uid().slice(0, 8); DB.mosques.push({ id: mid, slug: slugify(n.name) + '-' + mid.slice(-4), name_en: n.name, name_ur: null, area_en: n.area, area_ur: null, address_en: n.address, address_ur: null, lat: +n.lat, lng: +n.lng, phone: null, google_place_id: null, status: 'verified', timezone: 'Asia/Kolkata', women_section: false, wudu_area: false, parking: false, wheelchair_access: false, air_conditioned: false, times_updated_at: null }); }
      var u = DB.users.filter(function (x) { return x.id === r.user_id; })[0];
      if (u && u.mosques.indexOf(mid) < 0) u.mosques.push(mid);
      r.status = 'approved'; r.mosque_id = mid; save(); return wait(150);
    },
    rejectRequest: async function (id, note) { needSuper(); var r = DB.requests.filter(function (x) { return x.id === id; })[0]; if (r) { r.status = 'rejected'; r.note = note || null; save(); } return wait(100); },
    setMosqueStatus: async function (id, st) { needSuper(); mrow(id).status = st; save(); return wait(100); },
    addMosque: async function (f) { needSuper(); var id = 'm' + uid().slice(0, 8); DB.mosques.push(Object.assign({ id: id, slug: slugify(f.name_en) + '-' + id.slice(-4), status: 'verified', timezone: 'Asia/Kolkata', women_section: false, wudu_area: false, parking: false, wheelchair_access: false, air_conditioned: false, times_updated_at: null, name_ur: null, area_ur: null, address_en: null, address_ur: null, phone: null, google_place_id: null }, f)); save(); return id; },
    addAdminByEmail: async function (mid, email) { needSuper(); var u = DB.users.filter(function (x) { return x.email.toLowerCase() === String(email).trim().toLowerCase(); })[0]; if (!u) throw new Error('no_such_user'); if (u.mosques.indexOf(mid) < 0) u.mosques.push(mid); save(); return wait(100); },
    removeAdmin: async function (mid, uidv) { needSuper(); var u = DB.users.filter(function (x) { return x.id === uidv; })[0]; if (u) u.mosques = u.mosques.filter(function (x) { return x !== mid; }); save(); return wait(100); },
    removeRating: async function (rid) { needSuper(); var r = DB.reviews.filter(function (x) { return x.id === rid; })[0]; if (r) { r.removed = true; save(); } return wait(100); },
    saveTimes: async function (id, rows, from) { var r = await demoSave(id, rows, from); demoNotify(id, 'times', from > today() ? 'Namaz times change from ' + from.slice(5) + '. Tap to see the new times.' : 'Namaz times have been updated. Tap to see the new times.'); save(); return r; },
    addEvent: async function (id, e) { var r = await demoAddEvent(id, e); demoNotify(id, 'event', e.title_en + ' · ' + e.event_date); save(); return r; }
  });

  /* =================== Eid prayers, account deletion =================== */
  // m.eid = upcoming Eid namaz entries: [{ id, kind, date, jamats: ['07:00', ...], place, note }]
  var EID_DAYS = 45;
  function eidShape(r) { return { id: r.id, mosque_id: r.mosque_id, kind: r.kind, date: r.on_date, jamats: (r.jamats || []).map(hm).filter(Boolean).sort(), place: r.place || '', note: r.note || '' }; }
  function attachEid(list, rows) {
    var g = group(rows.map(eidShape));
    (Array.isArray(list) ? list : [list]).forEach(function (m) { if (m) m.eid = (g[m.id] || []).sort(function (a, b) { return a.date < b.date ? -1 : 1; }); });
    return list;
  }
  ['listMosques', 'myMosques', 'getMosque'].forEach(function (fn) {
    var lf = Live[fn];
    if (lf) Live[fn] = async function (a) {
      var r = await lf.apply(Live, arguments); if (!r) return r;
      var ids = (Array.isArray(r) ? r : [r]).map(function (m) { return m.id; }); if (!ids.length) return r;
      function q() { return sb.from('special_prayers').select('*').gte('on_date', addDays(-1)).lte('on_date', addDays(EID_DAYS)); }
      var rows = fn === 'listMosques' ? await all(q) : chk(await q().in('mosque_id', ids));
      return attachEid(r, rows);
    };
    var df = Demo[fn];
    if (df) Demo[fn] = async function () { var r = await df.apply(Demo, arguments); return r ? attachEid(r, (DB.special || []).filter(function (x) { return x.on_date >= addDays(-1) && x.on_date <= addDays(EID_DAYS); })) : r; };
  });
  Object.assign(Live, {
    saveEid: async function (mid, e) {
      var u = await Live.getUser();
      var row = { mosque_id: mid, kind: e.kind, on_date: e.date, jamats: e.jamats, place: e.place || null, note: e.note || null, created_by: u && u.id };
      if (e.id) chk(await sb.from('special_prayers').update(row).eq('id', e.id));
      else chk(await sb.from('special_prayers').upsert(row, { onConflict: 'mosque_id,kind,on_date' }));
    },
    deleteEid: async function (id) { chk(await sb.from('special_prayers').delete().eq('id', id)); },
    deleteAccount: async function () { chk(await sb.rpc('delete_my_account')); await sb.auth.signOut(); }
  });
  var demoInit3 = Demo.init;
  Object.assign(Demo, {
    init: async function () {
      await demoInit3();
      if (!DB.special) { // sample Eid times so the feature can be seen in the demo
        var dd = addDays(6), ts = new Date().toISOString();
        DB.special = [
          { id: 's1', mosque_id: 'm1', kind: 'eid_adha', on_date: dd, jamats: ['07:00', '08:30'], place: 'Main hall and the open ground behind the mosque', note: 'Please bring your own prayer mat.', updated_at: ts },
          { id: 's2', mosque_id: 'm2', kind: 'eid_adha', on_date: dd, jamats: ['07:30'], place: '', note: '', updated_at: ts },
          { id: 's3', mosque_id: 'm3', kind: 'eid_adha', on_date: dd, jamats: ['06:45', '08:00', '09:15'], place: 'Eidgah, Neeladri Nagar', note: '', updated_at: ts },
          { id: 's4', mosque_id: 'm4', kind: 'eid_adha', on_date: dd, jamats: ['08:00'], place: '', note: 'Ladies’ jamat in the first-floor hall.', updated_at: ts }];
        save();
      }
    },
    saveEid: async function (mid, e) {
      mine(mid); DB.special = DB.special || [];
      var row = { mosque_id: mid, kind: e.kind, on_date: e.date, jamats: e.jamats, place: e.place || '', note: e.note || '', updated_at: new Date().toISOString() };
      var ex = DB.special.filter(function (x) { return e.id ? x.id === e.id : (x.mosque_id === mid && x.kind === e.kind && x.on_date === e.date); })[0];
      if (ex) Object.assign(ex, row); else DB.special.push(Object.assign({ id: 's' + uid().slice(0, 8) }, row));
      demoNotify(mid, 'eid', (e.kind === 'eid_fitr' ? 'Eid ul-Fitr' : 'Eid ul-Adha') + ' namaz ' + e.date.slice(5) + ': ' + e.jamats.join(', '));
      save(); return wait(120);
    },
    deleteEid: async function (id) { var x = (DB.special || []).filter(function (s) { return s.id === id; })[0]; if (x) { mine(x.mosque_id); DB.special = DB.special.filter(function (s) { return s.id !== id; }); save(); } return wait(80); },
    deleteAccount: async function () {
      var u = du(); if (!u) return;
      DB.follows = (DB.follows || []).filter(function (f) { return f.user_id !== u.id; });
      if (DB.profiles) delete DB.profiles[u.id];
      u.mosques = []; save(); return Demo.signOut();
    }
  });

  /* =================== Times check-up, Janazah notices, Ramadan =================== */
  // m.janazah = notices for today and the next 2 days: [{ id, date, after, time, deceased, burial, note }]
  // m.ramadan = this Ramadan's plan, or null: { year, taraweeh, rakats, paras, khatm, itikaf, nights, note }
  function hijriYear() { try { return +new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric' }).formatToParts(new Date()).filter(function (x) { return x.type === 'year'; })[0].value; } catch (e) { return 0; } }
  function jzShape(r) { return { id: r.id, mosque_id: r.mosque_id, date: r.on_date, after: r.after_prayer || null, time: hm(r.at_time), deceased: r.deceased || '', burial: r.burial || '', note: r.note || '' }; }
  function rmShape(r) { return r ? { year: r.hijri_year, taraweeh: hm(r.taraweeh), rakats: r.rakats || null, paras: r.paras != null ? +r.paras : null, khatm: r.khatm_date || null, itikaf: r.itikaf || '', nights: r.nights || '', note: r.note || '' } : null; }
  function attachRJ(list, jz, rm) {
    var gj = group(jz.map(jzShape)), gr = {}; rm.forEach(function (r) { gr[r.mosque_id] = rmShape(r); });
    (Array.isArray(list) ? list : [list]).forEach(function (m) { if (m) { m.janazah = (gj[m.id] || []).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }); m.ramadan = gr[m.id] || null; } });
    return list;
  }
  ['listMosques', 'myMosques', 'getMosque'].forEach(function (fn) {
    var lf = Live[fn];
    if (lf) Live[fn] = async function () {
      var r = await lf.apply(Live, arguments); if (!r) return r;
      var ids = (Array.isArray(r) ? r : [r]).map(function (m) { return m.id; }); if (!ids.length) return r;
      var hy = hijriYear();
      function qj() { return sb.from('janazah').select('*').gte('on_date', addDays(-1)).lte('on_date', addDays(2)); }
      function qr() { return sb.from('ramadan').select('*').in('hijri_year', [hy, hy + 1]); }
      var jz = [], rm = [];
      try { jz = fn === 'listMosques' ? await all(qj) : chk(await qj().in('mosque_id', ids)); } catch (e) {}
      try { rm = fn === 'listMosques' ? await all(qr) : chk(await qr().in('mosque_id', ids)); } catch (e) {}
      rm = rm.filter(function (x) { return x.hijri_year === hy; }).concat(rm.filter(function (x) { return x.hijri_year === hy + 1 && !rm.some(function (y) { return y.mosque_id === x.mosque_id && y.hijri_year === hy; }); }));
      return attachRJ(r, jz, rm);
    };
    var df = Demo[fn];
    if (df) Demo[fn] = async function () {
      var r = await df.apply(Demo, arguments); if (!r) return r;
      return attachRJ(r, (DB.janazah || []).filter(function (x) { return x.on_date >= addDays(-1) && x.on_date <= addDays(2); }), (DB.ramadan || []).filter(function (x) { return x.hijri_year >= hijriYear(); }));
    };
  });
  Object.assign(Live, {
    hijriYear: hijriYear,
    confirmTimes: async function (mid) { chk(await sb.rpc('confirm_times', { p_mosque: mid })); },
    saveJanazah: async function (mid, j) {
      var u = await Live.getUser();
      chk(await sb.from('janazah').insert({ mosque_id: mid, on_date: j.date, after_prayer: j.after || null, at_time: j.time || null, deceased: j.deceased || null, burial: j.burial || null, note: j.note || null, created_by: u && u.id }));
    },
    deleteJanazah: async function (id) { chk(await sb.from('janazah').delete().eq('id', id)); },
    saveRamadan: async function (mid, x) {
      chk(await sb.from('ramadan').upsert({ mosque_id: mid, hijri_year: x.year, taraweeh: x.taraweeh || null, rakats: x.rakats || null, paras: x.paras || null, khatm_date: x.khatm || null, itikaf: x.itikaf || null, nights: x.nights || null, note: x.note || null, updated_at: new Date().toISOString() }, { onConflict: 'mosque_id,hijri_year' }));
    }
  });
  var demoInit9 = Demo.init;
  Object.assign(Demo, {
    hijriYear: hijriYear,
    init: async function () {
      await demoInit9();
      if (!DB.janazah) { // a sample notice so the feature can be seen in the demo
        DB.janazah = [{ id: 'j1', mosque_id: 'm1', on_date: today(), after_prayer: 'asr', at_time: null, deceased: 'Haji Abdul Kareem Sahab', burial: 'Burial at Hosur Road qabrastan', note: '' }];
        DB.ramadan = [{ mosque_id: 'm1', hijri_year: hijriYear(), taraweeh: '20:15', rakats: 20, paras: 1.5, khatm_date: null, itikaf: 'Itikaf registration with the imam after Jumah. 15 places.', nights: 'Bayan after Taraweeh on the odd nights from the 21st.', note: '' },
          { mosque_id: 'm2', hijri_year: hijriYear(), taraweeh: '20:30', rakats: 20, paras: 1, khatm_date: null, itikaf: '', nights: '', note: '' },
          { mosque_id: 'm3', hijri_year: hijriYear(), taraweeh: '20:00', rakats: 8, paras: 3, khatm_date: null, itikaf: '', nights: 'Laylatul Qadr programme on the 27th night.', note: '' }];
        save();
      }
    },
    confirmTimes: async function (mid) { mine(mid); var m = mrow(mid); m.times_updated_at = new Date().toISOString(); m.times_confirmed_at = m.times_updated_at; save(); return wait(120); },
    saveJanazah: async function (mid, j) {
      mine(mid); DB.janazah = DB.janazah || [];
      DB.janazah.push({ id: 'j' + uid().slice(0, 8), mosque_id: mid, on_date: j.date, after_prayer: j.after || null, at_time: j.time || null, deceased: j.deceased || '', burial: j.burial || '', note: j.note || '' });
      demoNotify(mid, 'event', 'Namaz-e-Janaza ' + (j.deceased ? j.deceased + ' · ' : '') + (j.after ? 'after ' + j.after : 'at ' + j.time));
      save(); return wait(120);
    },
    deleteJanazah: async function (id) { var x = (DB.janazah || []).filter(function (s) { return s.id === id; })[0]; if (x) { mine(x.mosque_id); DB.janazah = DB.janazah.filter(function (s) { return s.id !== id; }); save(); } return wait(80); },
    saveRamadan: async function (mid, x) {
      mine(mid); DB.ramadan = DB.ramadan || [];
      var row = { mosque_id: mid, hijri_year: x.year, taraweeh: x.taraweeh || null, rakats: x.rakats || null, paras: x.paras || null, khatm_date: x.khatm || null, itikaf: x.itikaf || '', nights: x.nights || '', note: x.note || '' };
      var ex = DB.ramadan.filter(function (r) { return r.mosque_id === mid && r.hijri_year === x.year; })[0];
      if (ex) Object.assign(ex, row); else DB.ramadan.push(row);
      save(); return wait(120);
    }
  });

  /* =================== Volunteers and the Google mosque worklist =================== */
  // Only Google place IDs and our own visit status are stored; names and locations come from Google live.
  var STALE = 48 * 3600000;
  function svShape(r) { return { place_id: r.google_place_id, status: r.status, by: r.claimed_by, at: r.claimed_at, mosque_id: r.mosque_id, note: r.note }; }
  function volShape(v) { return { user_id: v.user_id, name: v.full_name, phone: v.phone, area: v.area, status: v.status, note: v.note, ts: v.created_at }; }
  Object.assign(Live, {
    volunteerMe: async function () { var u = await Live.getUser(); if (!u) return null; var r = chk(await sb.from('volunteers').select('*').eq('user_id', u.id).maybeSingle()); return r ? volShape(r) : null; },
    applyVolunteer: async function (f) {
      var u = await Live.getUser(), row = { user_id: u.id, full_name: f.name, phone: f.phone, area: f.area || null, undertaking: true, status: 'pending', note: null };
      var ex = await Live.volunteerMe();
      if (ex) chk(await sb.from('volunteers').update(row).eq('user_id', u.id)); else chk(await sb.from('volunteers').insert(row));
    },
    surveyStatus: async function (pids) {
      if (!pids.length) return {};
      var rows = chk(await sb.from('survey_places').select('*').in('google_place_id', pids)), out = {};
      var mids = rows.map(function (r) { return r.mosque_id; }).filter(Boolean), st = {};
      if (mids.length) chk(await sb.from('mosques').select('id,status').in('id', mids)).forEach(function (m) { st[m.id] = m.status; });
      rows.forEach(function (r) { var x = svShape(r); x.mstatus = r.mosque_id ? (st[r.mosque_id] || 'pending') : null; out[x.place_id] = x; });
      return out;
    },
    claimPlace: async function (pid) { var u = await Live.getUser(); chk(await sb.from('survey_places').upsert({ google_place_id: pid, status: 'claimed', claimed_by: u.id, claimed_at: new Date().toISOString(), mosque_id: null, note: null, updated_at: new Date().toISOString() }, { onConflict: 'google_place_id' })); },
    releasePlace: async function (pid) { chk(await sb.from('survey_places').delete().eq('google_place_id', pid).eq('status', 'claimed')); },
    markPlace: async function (pid, status) { var u = await Live.getUser(); chk(await sb.from('survey_places').upsert({ google_place_id: pid, status: status, claimed_by: u.id, claimed_at: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'google_place_id' })); },
    volAddMosque: async function (p) {
      var u = await Live.getUser();
      var row = chk(await sb.from('mosques').insert({ slug: slugify(p.name) + '-' + Math.random().toString(36).slice(2, 6), name_en: p.name, area_en: p.area || null, address_en: p.address || null, lat: p.lat, lng: p.lng, google_place_id: p.place_id, status: 'pending', added_by: u.id }).select(MCOLS).single());
      try { await sb.from('survey_places').update({ mosque_id: row.id, updated_at: new Date().toISOString() }).eq('google_place_id', p.place_id); } catch (e) {} // volunteers' worklist only
      return shape(row, []);
    },
    // details for a mosque you just added (still pending); the note fields need phase 10
    // short codes (phase 11): {mosque id: code}; empty if the column is not there yet
    codes: async function () { var rows = []; try { rows = await all(function () { return sb.from('mosques').select('id,code').order('id'); }); } catch (e) { return {}; } var o = {}; rows.forEach(function (x) { if (x.code) o[x.id] = x.code; }); return o; },
    updatePending: async function (id, f) {
      var r = await sb.from('mosques').update(f).eq('id', id);
      if (r.error && /contrib_/.test(r.error.message || '')) { var g = Object.assign({}, f); delete g.contrib_name; delete g.contrib_note; r = await sb.from('mosques').update(g).eq('id', id); }
      chk(r);
    },
    volFinish: async function (pid) { chk(await sb.from('survey_places').update({ status: 'done', updated_at: new Date().toISOString() }).eq('google_place_id', pid)); },
    volMyEntries: async function () {
      var u = await Live.getUser(); if (!u) return [];
      var ms = chk(await sb.from('mosques').select(MCOLS + ',added_by').eq('added_by', u.id).order('name_en'));
      if (!ms.length) return [];
      var g = group(chk(await sb.from('prayer_times').select(TCOLS).in('mosque_id', ms.map(function (m) { return m.id; }))));
      return ms.map(function (m) { return shape(m, g[m.id]); });
    },
    volSuper: async function () {
      var vs = chk(await sb.from('volunteers').select('*').order('created_at', { ascending: false }));
      var ms = chk(await sb.from('mosques').select(MCOLS + ',added_by').eq('status', 'pending').not('added_by', 'is', null).order('name_en'));
      var g = ms.length ? group(chk(await sb.from('prayer_times').select(TCOLS).in('mosque_id', ms.map(function (m) { return m.id; })))) : {};
      var sv = chk(await sb.from('survey_places').select('status'));
      var counts = {}; sv.forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
      return { volunteers: vs.map(volShape), entries: ms.map(function (m) { var x = shape(m, g[m.id]); x.added_by = m.added_by; return x; }), counts: counts };
    },
    decideVolunteer: async function (uidv, status, note) { chk(await sb.from('volunteers').update({ status: status, note: note || null, decided_at: new Date().toISOString() }).eq('user_id', uidv)); },
    verifyEntry: async function (mid) { chk(await sb.from('mosques').update({ status: 'verified' }).eq('id', mid)); },
    rejectEntry: async function (mid) { // the place goes back on the worklist
      var m = chk(await sb.from('mosques').select('google_place_id').eq('id', mid).single());
      chk(await sb.from('mosques').delete().eq('id', mid));
      if (m && m.google_place_id) chk(await sb.from('survey_places').delete().eq('google_place_id', m.google_place_id));
    }
  });
  function isVol(u) { return !!(u && (DB.volunteers || []).some(function (v) { return v.user_id === u.id && v.status === 'approved'; })); }
  function needVol() { var u = du(); if (!isVol(u)) throw new Error('Not allowed'); return u; }
  var demoInit4 = Demo.init;
  Object.assign(Demo, {
    init: async function () {
      await demoInit4();
      if (!DB.volunteers) {
        var ts = new Date().toISOString(), old = new Date(Date.now() - 864e5).toISOString();
        DB.users.push({ id: 'u5', email: 'zaid@demo.in', name: 'Zaid (volunteer)', mosques: [] }, { id: 'u6', email: 'farhan@demo.in', name: 'Farhan', mosques: [] }, { id: 'u7', email: 'imran@demo.in', name: 'Imran (volunteer)', mosques: [] });
        DB.volunteers = [
          { user_id: 'u5', full_name: 'Zaid Khan', phone: '+91 98450 11111', area: 'Electronic City, Hebbagodi', status: 'approved', note: null, created_at: old },
          { user_id: 'u7', full_name: 'Imran Pasha', phone: '+91 98450 33333', area: 'Bommasandra, Chandapura', status: 'approved', note: null, created_at: old },
          { user_id: 'u6', full_name: 'Farhan Ali', phone: '+91 98450 22222', area: 'Huskur', status: 'pending', note: null, created_at: ts }];
        // Imran has already visited one mosque; it waits for the super admin's check
        DB.mosques.push({ id: 'mv1', slug: 'masjid-e-bommasandra-v1', name_en: 'Masjid-e-Bommasandra', name_ur: null, area_en: 'Bommasandra', area_ur: null, address_en: null, address_ur: null, lat: 12.8170, lng: 77.6950, phone: null, google_place_id: 'demo-sv-3', status: 'pending', added_by: 'u7', timezone: 'Asia/Kolkata', women_section: false, wudu_area: false, parking: false, wheelchair_access: false, air_conditioned: false, times_updated_at: old });
        [['fajr', '05:12', '05:30'], ['dhuhr', '12:15', '13:00'], ['asr', '16:20', '16:45'], ['maghrib', '17:50', '17:55'], ['isha', '19:10', '19:30'], ['jumuah', '12:40', '13:20']].forEach(function (x) { DB.times.push({ mosque_id: 'mv1', prayer: x[0], shift: 1, azan: x[1], jamat: x[2], jamat2: null, jamat3: null, effective_from: addDays(-1), created_at: old }); });
        DB.survey = [
          { google_place_id: 'demo-sv-3', status: 'done', claimed_by: 'u7', claimed_at: old, mosque_id: 'mv1', note: null },
          { google_place_id: 'demo-sv-4', status: 'claimed', claimed_by: 'u7', claimed_at: ts, mosque_id: null, note: null },
          { google_place_id: 'demo-sv-6', status: 'not_mosque', claimed_by: 'u7', claimed_at: old, mosque_id: null, note: null }];
        save();
      }
    },
    volunteerMe: async function () { var u = du(); var v = u && (DB.volunteers || []).filter(function (x) { return x.user_id === u.id; })[0]; return v ? copy(volShape(v)) : null; },
    applyVolunteer: async function (f) {
      var u = du(); if (!u) throw new Error('Not signed in');
      DB.volunteers = (DB.volunteers || []).filter(function (x) { return x.user_id !== u.id; });
      DB.volunteers.push({ user_id: u.id, full_name: f.name, phone: f.phone, area: f.area || null, status: 'pending', note: null, created_at: new Date().toISOString() }); save(); return wait(120);
    },
    surveyStatus: async function (pids) {
      var out = {};
      (DB.survey || []).filter(function (r) { return pids.indexOf(r.google_place_id) >= 0; }).forEach(function (r) { var x = svShape(r), m = r.mosque_id && mrow(r.mosque_id); x.mstatus = m ? m.status : null; out[x.place_id] = x; });
      return wait(100, out);
    },
    claimPlace: async function (pid) {
      var u = needVol(), r = DB.survey.filter(function (x) { return x.google_place_id === pid; })[0];
      if (r && r.claimed_by && r.claimed_by !== u.id && !(r.status === 'claimed' && Date.now() - new Date(r.claimed_at) > STALE)) throw new Error('Another volunteer is visiting this mosque');
      if (r) Object.assign(r, { status: 'claimed', claimed_by: u.id, claimed_at: new Date().toISOString(), mosque_id: null }); else DB.survey.push({ google_place_id: pid, status: 'claimed', claimed_by: u.id, claimed_at: new Date().toISOString(), mosque_id: null, note: null });
      save(); return wait(100);
    },
    releasePlace: async function (pid) { var u = needVol(); DB.survey = DB.survey.filter(function (x) { return !(x.google_place_id === pid && x.claimed_by === u.id && x.status === 'claimed'); }); save(); return wait(80); },
    markPlace: async function (pid, status) { var u = needVol(); DB.survey = DB.survey.filter(function (x) { return x.google_place_id !== pid; }); DB.survey.push({ google_place_id: pid, status: status, claimed_by: u.id, claimed_at: new Date().toISOString(), mosque_id: null, note: null }); save(); return wait(80); },
    volAddMosque: async function (p) {
      var u = du(); if (!u) throw new Error('Sign in first'); var id = 'm' + uid().slice(0, 8);
      if (p.place_id && DB.mosques.some(function (m) { return m.google_place_id === p.place_id; })) throw new Error('duplicate key value violates unique constraint');
      var row = { id: id, slug: slugify(p.name) + '-' + id.slice(-4), name_en: p.name, name_ur: null, area_en: p.area || null, area_ur: null, address_en: p.address || null, address_ur: null, lat: p.lat, lng: p.lng, phone: null, google_place_id: p.place_id, status: 'pending', added_by: u.id, timezone: 'Asia/Kolkata', women_section: false, wudu_area: false, parking: false, wheelchair_access: false, air_conditioned: false, times_updated_at: null };
      DB.mosques.push(row); DB.survey.forEach(function (x) { if (x.google_place_id === p.place_id) x.mosque_id = id; }); save();
      return wait(100, shape(row, []));
    },
    codes: async function () { var o = {}, abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; DB.mosques.forEach(function (m) { var h = 0, c = ''; for (var i = 0; i < m.id.length; i++) h = (h * 31 + m.id.charCodeAt(i)) >>> 0; for (var j = 0; j < 6; j++) { c += abc[h % abc.length]; h = Math.floor(h / abc.length) + (j + 7) * 97; } o[m.id] = c; }); return o; },
    updatePending: async function (id, f) { var m = DB.mosques.filter(function (x) { return x.id === id; })[0]; if (m) Object.assign(m, f); save(); return wait(80); },
    volFinish: async function (pid) { needVol(); DB.survey.forEach(function (x) { if (x.google_place_id === pid) x.status = 'done'; }); save(); return wait(80); },
    volMyEntries: async function () { var u = du(); if (!u) return []; var g = group(DB.times); return wait(80, DB.mosques.filter(function (m) { return m.added_by === u.id; }).map(function (m) { return shape(m, g[m.id]); })); },
    volSuper: async function () {
      needSuper(); var g = group(DB.times), counts = {};
      (DB.survey || []).forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
      return wait(100, { volunteers: (DB.volunteers || []).map(volShape).sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }), entries: DB.mosques.filter(function (m) { return m.status === 'pending' && m.added_by; }).map(function (m) { var x = shape(m, g[m.id]); x.added_by = m.added_by; return x; }), counts: counts });
    },
    decideVolunteer: async function (uidv, status, note) { needSuper(); var v = DB.volunteers.filter(function (x) { return x.user_id === uidv; })[0]; if (v) { v.status = status; v.note = note || null; save(); } return wait(80); },
    verifyEntry: async function (mid) { needSuper(); var m = mrow(mid); m.status = 'verified'; if (m.added_by) { if (!DB.follows.some(function (f) { return f.user_id === m.added_by && f.mosque_id === mid; })) DB.follows.push({ user_id: m.added_by, mosque_id: mid, notify_times: true, notify_events: true, reminders: {} }); DB.notifs.unshift({ id: 'n' + uid(), mosque_id: mid, kind: 'approved', title: 'Your mosque is now on Mosque Info', body: m.name_en + ' has been approved and everyone can now see its namaz times. Thank you for adding it!', created_at: new Date().toISOString() }); } save(); return wait(80); },
    rejectEntry: async function (mid) { needSuper(); var m = mrow(mid); DB.mosques = DB.mosques.filter(function (x) { return x.id !== mid; }); DB.times = DB.times.filter(function (x) { return x.mosque_id !== mid; }); if (m && m.google_place_id) DB.survey = DB.survey.filter(function (x) { return x.google_place_id !== m.google_place_id; }); save(); return wait(80); }
  });
  Live.client = function () { return sb; }; // donate.js reads and writes its own tables
  window.MF_API = LIVE ? Live : Demo;
  window.MF_UTIL = { today: today, addDays: addDays };
  // Two unlisted "Google" mosques, only used by the demo map to show the claim flow.
  window.MF_DEMO_SURVEY = [
    ['demo-place-1', 'Masjid, Ananth Nagar', 'Ananth Nagar, Electronic City', 12.8525, 77.6540], ['demo-place-2', 'Mosque, Konappana Agrahara', 'Konappana Agrahara', 12.8315, 77.6590],
    ['demo-sv-3', 'Masjid-e-Bommasandra', 'Bommasandra Industrial Area', 12.8170, 77.6950], ['demo-sv-4', 'Masjid Chandapura', 'Chandapura, Anekal Road', 12.8020, 77.7050],
    ['demo-sv-5', 'Hebbagodi Jamia Masjid', 'Hebbagodi', 12.8290, 77.6850], ['demo-sv-6', 'Noor Islamic Centre', 'Kammasandra', 12.8380, 77.6830],
    ['demo-sv-7', 'Masjid-e-Aqsa', 'Doddanagamangala', 12.8560, 77.6720], ['demo-sv-8', 'Masjid Hosa Road', 'Hosa Road', 12.8790, 77.6630],
    ['demo-sv-9', 'Masjid-e-Ameen', 'Begur', 12.8740, 77.6260], ['demo-sv-10', 'Mosque, Huskur Gate', 'Huskur', 12.8240, 77.6390]
  ].map(function (x) { return { place_id: x[0], name: x[1], address: x[2], lat: x[3], lng: x[4] }; });
  window.MF_DEMO_PLACES = [{ place_id: 'demo-place-1', name: 'Masjid-e-Taqwa', address: 'Doddathogur, Electronic City Phase 1, Bengaluru', lat: 12.8525, lng: 77.6540 }, { place_id: 'demo-place-2', name: 'Masjid-e-Huda', address: 'Neeladri Road, Electronic City, Bengaluru', lat: 12.8315, lng: 77.6590 }];
  // Unregistered mosques Google would return along the demo highway routes ("times estimated").
  window.MF_DEMO_ROUTE_MOSQUES = [
    ['Mosque, Attibele', 12.7790, 77.7700], ['Mosque, Shoolagiri', 12.6570, 78.0120], ['Mosque, Kaveripattinam', 12.4230, 78.2190],
    ['Mosque, Vaniyambadi', 12.6830, 78.6200], ['Mosque, Pallikonda', 12.9050, 78.9420], ['Mosque, Ranipet', 12.9420, 79.3340],
    ['Mosque, Kaveripakkam', 12.9070, 79.4600], ['Mosque, Kanchipuram Road', 12.9600, 79.7000], ['Mosque, Poonamallee', 13.0480, 80.0950],
    ['Mosque, Hoskote', 13.0710, 77.7990], ['Mosque, Kolar', 13.1370, 78.1300], ['Mosque, Mulbagal', 13.1640, 78.3940],
    ['Mosque, Chittoor', 13.2170, 79.1000], ['Mosque, Tiruttani', 13.1760, 79.6130], ['Mosque, Tiruvallur', 13.1440, 79.9090]
  ].map(function (x, i) { return { place_id: 'demo-gm-' + i, name: x[0], lat: x[1], lng: x[2] }; });
})();
