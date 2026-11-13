// Journey planner: pick From / To / travel mode, see routes like Google Maps, and see every mosque along
// the way coloured by the prayer period you will be in when you reach it. Add mosques as stops and open
// the whole trip in Google Maps.
(function () {
  'use strict';
  var A = window.MF_APP, S = A.state, t = A.t, esc = A.esc, L = A.L, MAP = window.MF_MAP, C = window.MF_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var TZ = C.DEFAULT_TZ || 'Asia/Kolkata';
  var ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var PCOL = { fajr: '#7e57c2', dhuhr: '#e8a200', asr: '#e8710a', maghrib: '#d81b60', isha: '#3949ab', none: '#9aa0a6' };
  var PLET = { fajr: 'F', dhuhr: 'D', jumuah: 'J', asr: 'A', maghrib: 'M', isha: 'I', none: '·' };
  var SPEED = { DRIVING: 55, TWO_WHEELER: 40, WALKING: 4.8 }; // demo average km/h
  var RAD = { DRIVING: 2, TWO_WHEELER: 1, WALKING: 0.5 };     // "Auto" distance from route, km
  var GMODE = { DRIVING: 'driving', TWO_WHEELER: 'two-wheeler', WALKING: 'walking' };
  var MAX_STOPS = 8; // Google Maps allows 10 stops including start and end
  var J = S.j = { active: false, from: null, to: null, mode: 'DRIVING', depart: null, routes: [], ri: 0, stops: [], stopMins: 20, radius: 'auto', showEst: true, est: {}, loading: false, error: null, picking: null, q: '', sugg: [], focus: null, res: null, token: null };

  var IC = {
    car: '<svg class="ic" viewBox="0 -960 960 960"><path d="M200-204v54q0 12.75-8.62 21.37Q182.75-120 170-120h-20q-12.75 0-21.37-8.63Q120-137.25 120-150v-324l85-256q5-14 16.5-22t26.5-8h464q15 0 26.5 8t16.5 22l85 256v324q0 12.75-8.62 21.37Q822.75-120 810-120h-21q-13 0-21-8.63-8-8.62-8-21.37v-54H200Zm3-330h554l-55-166H258l-55 166Zm-23 60v210-210Zm105.76 160q23.24 0 38.74-15.75Q340-345.5 340-368q0-23.33-15.75-39.67Q308.5-424 286-424q-23.33 0-39.67 16.26Q230-391.47 230-368.24q0 23.24 16.26 38.74 16.27 15.5 39.5 15.5ZM675-314q23.33 0 39.67-15.75Q731-345.5 731-368q0-23.33-16.26-39.67Q698.47-424 675.24-424q-23.24 0-38.74 16.26-15.5 16.27-15.5 39.5 0 23.24 15.75 38.74Q652.5-314 675-314Zm-495 50h600v-210H180v210Z"/></svg>',
    bike: '<svg class="ic" viewBox="0 -960 960 960"><path d="M157-200q-65 0-111-45.5T0-357q0-66 45.5-111.5T156-514l-47-36H0v-50h181l99 60 159-60h140l-78-100h-89v-60h119l86 111 129-64v104h-98l85 110q17-7 34-10.5t35-3.5q66 0 112 45.5T960-356q0 66-46 111t-112 45q-65 0-110.5-45.5T646-356q0-30 10-57t30-49l-35-45-146 223H395l-81-73q0 66-45.5 111.5T157-200Zm0-60q41 0 69-28.5t28-68.5q0-40-28-68.5T157-454q-40 0-68.5 28T60-357q0 41 28.5 69t68.5 28Zm294-280-173 65 173-65h150-150Zm351 280q41 0 69.5-28t28.5-68q0-41-28.5-69.5T802-454q-40 0-68 28.5T706-356q0 40 28 68t68 28Zm-329-84 128-196H451l-173 65 139 131h56Z"/></svg>',
    walk: '<svg class="ic" viewBox="0 -960 960 960"><path d="m278-40 116-586-101 43v133h-61v-173l192-81q14-6 29.5-7.5T484-710q17 3 29.5 11t20.5 20l42 66q31 48 77.5 75.5T753-510v60q-70-2-123.5-30.5T533-568l-38 152 92 83v293h-60v-240l-108-98-79 338h-62Zm210.5-735.5Q467-797 467-827t21.5-51.5Q510-900 540-900t51.5 21.5Q613-857 613-827t-21.5 51.5Q570-754 540-754t-51.5-21.5Z"/></svg>',
    swap: '<svg class="ic" viewBox="0 -960 960 960"><path d="M323-450v-316L202-645l-42-42 193-193 193 193-42 42-121-121v316h-60ZM607-80 414-273l42-42 121 121v-316h60v316l121-121 42 42L607-80Z"/></svg>',
    back: '<svg class="ic flip" viewBox="0 -960 960 960"><path d="m274-450 248 248-42 42-320-320 320-320 42 42-248 248h526v60H274Z"/></svg>',
    loc: '<svg class="ic" viewBox="0 -960 960 960"><path d="M450-42v-75q-137-14-228-105T117-450H42v-60h75q14-137 105-228t228-105v-75h60v75q137 14 228 105t105 228h75v60h-75q-14 137-105 228T510-117v75h-60Zm244.5-223.5Q784-355 784-480t-89.5-214.5Q605-784 480-784t-214.5 89.5Q176-605 176-480t89.5 214.5Q355-176 480-176t214.5-89.5Zm-321-108Q330-417 330-480t43.5-106.5Q417-630 480-630t106.5 43.5Q630-543 630-480t-43.5 106.5Q543-330 480-330t-106.5-43.5ZM544-416q26-26 26-64t-26-64q-26-26-64-26t-64 26q-26 26-26 64t26 64q26 26 64 26t64-26Zm-64-64Z"/></svg>',
    pin: '<svg class="ic" viewBox="0 -960 960 960"><path d="M529.5-510.5Q550-531 550-560t-20.5-49.5Q509-630 480-630t-49.5 20.5Q410-589 410-560t20.5 49.5Q451-490 480-490t49.5-20.5ZM480-159q133-121 196.5-219.5T740-552q0-118-75.5-193T480-820q-109 0-184.5 75T220-552q0 75 65 173.5T480-159Zm0 79Q319-217 239.5-334.5T160-552q0-150 96.5-239T480-880q127 0 223.5 89T800-552q0 100-79.5 217.5T480-80Zm0-480Z"/></svg>',
    mosque: '<svg class="ic" viewBox="0 -960 960 960"><path d="M40-120v-509q-18-11-29-27T0-692.13q0-20.12 20.5-49Q41-770 70-798q29 28 49.5 56.87 20.5 28.88 20.5 49Q140-672 129-656q-11 16-29 27v189h110v-102q0-24 18.5-43t47.5-19q-13-22-19.5-43t-6.5-40.62q0-37.38 17.5-69.88Q285-790 316-810l164-110 164 110q31 20 48.5 52.5t17.5 69.88q0 19.62-6.5 40.62-6.5 21-19.5 43 29 0 47.5 19t18.5 43v102h110v-189q-18-11-29-27t-11-36.13q0-20.12 20.5-49Q861-770 890-798q29 28 49.5 56.87 20.5 28.88 20.5 49Q960-672 949-656q-11 16-29 27.39V-120H530v-160q0-21.25-14.32-35.63Q501.35-330 480.18-330q-21.18 0-35.68 14.37Q430-301.25 430-280v160H40Zm356-482h168q36.21 0 61.11-24.75Q650-651.5 650-687.5q0-22.5-10.5-41.5t-27.29-30.58L480-848l-132.21 88.42Q331-748 320.5-729T310-687.5q0 36 24.89 60.75Q359.79-602 396-602ZM100-180h270v-100q0-45.83 32.12-77.92 32.12-32.08 78-32.08T558-357.92q32 32.09 32 77.92v100h270v-200H690v-162H270v162H100v200Zm380-362Zm0-60Zm0-2Z"/></svg>',
    nav: '<svg class="ic" viewBox="0 -960 960 960"><path d="m190-120-30-30 320-730 320 730-30 30-290-132-290 132Z"/></svg>',
    clock: '<svg class="ic" viewBox="0 -960 960 960"><path d="m627-287 45-45-159-160v-201h-60v225l174 181ZM480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-82 31.5-155t86-127.5Q252-817 325-848.5T480-880q82 0 155 31.5t127.5 86Q817-708 848.5-635T880-480q0 82-31.5 155t-86 127.5Q708-143 635-111.5T480-80Zm0-400Zm0 340q140 0 240-100t100-240q0-140-100-240T480-820q-140 0-240 100T140-480q0 140 100 240t240 100Z"/></svg>'
  };
  var MODES = [['DRIVING', 'j_car', IC.car], ['TWO_WHEELER', 'j_bike', IC.bike], ['WALKING', 'j_walk', IC.walk]];

  /* ---------------- time zones and prayer times ---------------- */
  var fmts = {};
  function fmt(tz, o) { var k = tz + JSON.stringify(o); return fmts[k] || (fmts[k] = new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: tz }, o))); }
  function parts(ms, tz) {
    var o = {}; fmt(tz, { hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' })
      .formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd: o.weekday };
  }
  function offset(ms, tz) { var p = parts(ms, tz); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; }
  function zoned(y, m, d, hm, tz) { // wall-clock time at the mosque -> instant
    var h = hm.split(':'), g = Date.UTC(y, m - 1, d, +h[0], +h[1]), o = offset(g, tz), r = g - o, o2 = offset(r, tz);
    return o2 === o ? r : g - o2;
  }
  function clockP(ms, tz) { return fmt(tz || TZ, { hour: 'numeric', minute: '2-digit' }).format(new Date(ms)); }
  function range(a, b, tz) { return '<bdi>' + clockP(a, tz) + ' – ' + clockP(b, tz) + '</bdi>'; }
  function clock(ms, tz) { return '<bdi>' + fmt(tz || TZ, { hour: 'numeric', minute: '2-digit' }).format(new Date(ms)) + '</bdi>'; }
  function hm12(h) { if (!h) return ''; var p = h.split(':'), x = +p[0], s = x >= 12 ? 'PM' : 'AM'; x = x % 12 || 12; return '<bdi>' + x + ':' + p[1] + ' ' + s + '</bdi>'; }
  function dur(ms) { var m = Math.round(ms / 60000), h = Math.floor(m / 60); m = m % 60; return h ? t('j_hm', { h: '<bdi>' + h + '</bdi>', m: '<bdi>' + m + '</bdi>' }) : t('j_m', { m: '<bdi>' + m + '</bdi>' }); }
  function km(m) { var k = m / 1000; return '<bdi>' + (k < 10 ? k.toFixed(1) : Math.round(k)) + '</bdi>'; }

  var adhanP = null, calcCache = {};
  function loadAdhan() {
    if (window.adhan) return Promise.resolve();
    if (!adhanP) adhanP = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'lib/adhan.umd.min.js'; s.onload = res; s.onerror = function () { adhanP = null; rej(new Error(t('j_calc_fail'))); }; document.head.appendChild(s); });
    return adhanP;
  }
  // Calculated times (University of Islamic Sciences, Karachi; Hanafi Asr), as used widely in India.
  function calcDay(lat, lng, y, m, d) {
    var st0 = (window.MF_SETTINGS && window.MF_SETTINGS()) || {}, k = lat.toFixed(2) + ',' + lng.toFixed(2) + ',' + y + '-' + m + '-' + d + ',' + (st0.method || 'Karachi') + ',' + (st0.asr || 'hanafi');
    if (calcCache[k]) return calcCache[k];
    var a = window.adhan, st = (window.MF_SETTINGS && window.MF_SETTINGS()) || {}, p = (a.CalculationMethod[st.method] || a.CalculationMethod.Karachi)(); p.madhab = st.asr === 'shafi' ? a.Madhab.Shafi : a.Madhab.Hanafi;
    var x = new a.PrayerTimes(new a.Coordinates(lat, lng), new Date(y, m - 1, d), p);
    return (calcCache[k] = { fajr: +x.fajr, sunrise: +x.sunrise, dhuhr: +x.dhuhr, asr: +x.asr, maghrib: +x.maghrib, isha: +x.isha });
  }
  // Prayer boundaries at a place on the local day of `ms`. Registered mosques use their own azan times.
  function bounds(lat, lng, ms, tz, m) {
    var p = parts(ms, tz), b = Object.assign({}, calcDay(lat, lng, p.y, p.m, p.d));
    if (m && m.times) ORDER.forEach(function (k) { var x = m.times[k]; if (x && x.azan) b[k] = zoned(p.y, p.m, p.d, x.azan, tz); });
    b.fri = p.wd === 'Fri'; b.y = p.y; b.mo = p.m; b.d = p.d;
    return b;
  }
  function classify(b, ms) { return ms >= b.isha ? 'isha' : ms >= b.maghrib ? 'maghrib' : ms >= b.asr ? 'asr' : ms >= b.dhuhr ? 'dhuhr' : ms >= b.sunrise ? 'none' : ms >= b.fajr ? 'fajr' : 'isha'; }
  function period(lat, lng, ms, tz, m) { var b = bounds(lat, lng, ms, tz, m), k = classify(b, ms); return { k: k, name: k === 'dhuhr' && b.fri ? 'jumuah' : k, b: b }; }
  function nextAzan(per) { var i = ORDER.indexOf(per.k), b = per.b; if (per.k === 'none') return { k: 'dhuhr', ms: b.dhuhr }; if (i >= 0 && i < 4) return { k: ORDER[i + 1], ms: b[ORDER[i + 1]] }; return null; }
  function jamatInfo(c, ms, per) {
    if (!c.m || per.k === 'none') return null;
    if (per.k === 'isha' && ms < per.b.fajr) return null; // after midnight: yesterday's Isha
    var key = per.name === 'jumuah' && c.m.times.jumuah && c.m.times.jumuah.jamat ? 'jumuah' : per.k, x = c.m.times[key];
    if (!x || !x.jamat) return null;
    var j1 = zoned(per.b.y, per.b.mo, per.b.d, x.jamat, c.tz);
    if (ms <= j1) return { state: 'catch', wait: j1 - ms, at: x.jamat };
    if (ms <= j1 + 10 * 60000) return { state: 'started', at: x.jamat };
    if (x.jamat2) { var j2 = zoned(per.b.y, per.b.mo, per.b.d, x.jamat2, c.tz); if (ms <= j2) return { state: 'catch2', wait: j2 - ms, at: x.jamat2 }; }
    return { state: 'after', at: x.jamat };
  }

  /* ---------------- geometry ---------------- */
  function hav(a, b) { var R = 6371000, r = Math.PI / 180, x = (b.lat - a.lat) * r, y = (b.lng - a.lng) * r, h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(h)); }
  function prep(r) { // distance and travel time at every point of the route
    var p = r.path, d = 0, i; p[0].d = 0;
    for (i = 1; i < p.length; i++) { d += hav(p[i - 1], p[i]); p[i].d = d; }
    r.len = d || 1;
    var steps = (r.steps || []).filter(function (s) { return s.path && s.path.length > 1; });
    if (steps.length) {
      var sd = [0], st = [0];
      steps.forEach(function (s) { var l = 0; for (var k = 1; k < s.path.length; k++) l += hav(s.path[k - 1], s.path[k]); sd.push(sd[sd.length - 1] + l); st.push(st[st.length - 1] + (s.ms || 0)); });
      var scale = r.len / (sd[sd.length - 1] || r.len), ts = r.durationMs / (st[st.length - 1] || r.durationMs), j = 0;
      p.forEach(function (q) { var x = q.d / scale; while (j < sd.length - 2 && sd[j + 1] < x) j++; var seg = sd[j + 1] - sd[j] || 1; q.t = (st[j] + Math.min(1, Math.max(0, (x - sd[j]) / seg)) * (st[j + 1] - st[j])) * ts; });
    } else p.forEach(function (q) { q.t = q.d / r.len * r.durationMs; });
    var la = p.map(function (q) { return q.lat; }), ln = p.map(function (q) { return q.lng; });
    r.bb = { n: Math.max.apply(0, la), s: Math.min.apply(0, la), e: Math.max.apply(0, ln), w: Math.min.apply(0, ln) };
    return r;
  }
  function near(r, lat, lng, rad) { // closest point of the route, if within rad metres
    var dl = rad / 111000 + 0.01, b = r.bb;
    if (lat > b.n + dl || lat < b.s - dl || lng > b.e + dl * 1.1 || lng < b.w - dl * 1.1) return null;
    var kx = Math.cos(lat * Math.PI / 180) * 111320, ky = 110540, p = r.path, best = Infinity, out = null;
    for (var i = 0; i < p.length - 1; i++) {
      var ax = (p[i].lng - lng) * kx, ay = (p[i].lat - lat) * ky, bx = (p[i + 1].lng - lng) * kx, by = (p[i + 1].lat - lat) * ky;
      var vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, u = l2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / l2)) : 0;
      var px = ax + u * vx, py = ay + u * vy, dd = px * px + py * py;
      if (dd < best) { best = dd; out = { off: Math.sqrt(dd), d: p[i].d + u * (p[i + 1].d - p[i].d), t: p[i].t + u * (p[i + 1].t - p[i].t) }; }
    }
    return out && out.off <= rad ? out : null;
  }
  function densify(pts, stepM) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(hav(a, b) / stepM));
      for (var k = 0; k < n; k++) out.push({ lat: a.lat + (b.lat - a.lat) * k / n, lng: a.lng + (b.lng - a.lng) * k / n });
    }
    out.push({ lat: pts[pts.length - 1].lat, lng: pts[pts.length - 1].lng });
    return out;
  }

  /* ---------------- routing: demo ---------------- */
  var TOWN = { ecity: [12.8452, 77.6602], silkboard: [12.9177, 77.6238], hosur: [12.7409, 77.8253], shoolagiri: [12.6564, 78.0108], krishnagiri: [12.5186, 78.2137], vaniyambadi: [12.6826, 78.6203], ambur: [12.7904, 78.7166], pallikonda: [12.905, 78.942], vellore: [12.9165, 79.1325], ranipet: [12.9416, 79.3332], kaveripakkam: [12.907, 79.46], sriperumbudur: [12.9675, 79.9419], poonamallee: [13.0473, 80.0945], chennai: [13.0827, 80.2707], hoskote: [13.0707, 77.7982], kolar: [13.1367, 78.1292], mulbagal: [13.1636, 78.3935], chittoor: [13.2172, 79.1003], tiruttani: [13.1757, 79.6131], tiruvallur: [13.1439, 79.9086] };
  var CHAINS = [
    { label: 'via NH 48 · Krishnagiri, Vellore', f: 1.06, towns: ['ecity', 'hosur', 'shoolagiri', 'krishnagiri', 'vaniyambadi', 'ambur', 'pallikonda', 'vellore', 'ranipet', 'kaveripakkam', 'sriperumbudur', 'poonamallee', 'chennai'] },
    { label: 'via Kolar, Chittoor', f: 1.12, towns: ['ecity', 'silkboard', 'hoskote', 'kolar', 'mulbagal', 'chittoor', 'tiruttani', 'tiruvallur', 'poonamallee', 'chennai'] }
  ];
  var DEMO_PLACES = [['Electronic City, Bengaluru', 'ecity'], ['Hosur', 'hosur'], ['Krishnagiri', 'krishnagiri'], ['Vellore', 'vellore'], ['Chennai Central', 'chennai'], ['Kolar', 'kolar'], ['Chittoor', 'chittoor'], ['Sriperumbudur', 'sriperumbudur']]
    .map(function (x) { return { label: x[0], sub: 'Demo place', lat: TOWN[x[1]][0], lng: TOWN[x[1]][1] }; });
  function demoRoutes(from, to, mode) {
    function pt(k) { return { lat: TOWN[k][0], lng: TOWN[k][1] }; }
    var routes = [], sp = SPEED[mode] * 1000 / 3600000; // metres per ms
    CHAINS.forEach(function (c) {
      var a = pt(c.towns[0]), z = pt(c.towns[c.towns.length - 1]), fwd = hav(from, a) < 25000 && hav(to, z) < 25000, rev = hav(from, z) < 25000 && hav(to, a) < 25000;
      if (!fwd && !rev) return;
      var towns = c.towns.map(pt); if (rev) towns.reverse();
      towns[0] = { lat: from.lat, lng: from.lng }; towns[towns.length - 1] = { lat: to.lat, lng: to.lng };
      var path = densify(towns, 800), r = { path: path, label: c.label };
      var len = 0; for (var i = 1; i < path.length; i++) len += hav(path[i - 1], path[i]);
      r.distanceM = len * c.f; r.durationMs = r.distanceM / sp; routes.push(r);
    });
    if (!routes.length) { // any other pair: two plausible curves
      [0.12, -0.2].forEach(function (bend, i) {
        var mid = { lat: (from.lat + to.lat) / 2 - (to.lng - from.lng) * bend, lng: (from.lng + to.lng) / 2 + (to.lat - from.lat) * bend }, pts = [];
        for (var s = 0; s <= 24; s++) { var u = s / 24, v = 1 - u; pts.push({ lat: v * v * from.lat + 2 * v * u * mid.lat + u * u * to.lat, lng: v * v * from.lng + 2 * v * u * mid.lng + u * u * to.lng }); }
        var path = densify(pts, 400), len = 0; for (var k = 1; k < path.length; k++) len += hav(path[k - 1], path[k]);
        routes.push({ path: path, label: t('j_route_n', { n: i + 1 }), distanceM: len * 1.2, durationMs: len * 1.2 / sp * (i ? 1.08 : 1) });
      });
    }
    routes.sort(function (a, b) { return a.durationMs - b.durationMs; });
    return routes;
  }

  /* ---------------- routing: Google (live) ---------------- */
  function ll(p) { return { lat: typeof p.lat === 'function' ? p.lat() : p.lat, lng: typeof p.lng === 'function' ? p.lng() : p.lng }; }
  async function gRoutes(from, to, mode) {
    var lib = await google.maps.importLibrary('routes');
    var res = await lib.Route.computeRoutes({
      // Routes library: a location is a {lat, lng} or a Place, never {placeId: …}
      origin: { lat: +from.lat, lng: +from.lng }, destination: to.lat != null ? { lat: +to.lat, lng: +to.lng } : new (await google.maps.importLibrary('places')).Place({ id: to.place_id }),
      travelMode: mode, computeAlternativeRoutes: true, region: 'in',
      fields: ['path', 'durationMillis', 'distanceMeters', 'description', 'legs']
    });
    return (res.routes || []).map(function (r) {
      var steps = [];
      (r.legs || []).forEach(function (lg) { (lg.steps || []).forEach(function (s) { steps.push({ path: (s.path || []).map(ll), ms: s.staticDurationMillis || s.durationMillis || 0 }); }); });
      return { path: (r.path || []).map(ll), steps: steps, distanceM: r.distanceMeters, durationMs: r.durationMillis, label: r.description ? 'via ' + r.description : '' };
    }).filter(function (r) { return r.path.length > 1 && r.durationMs; });
  }
  function encode(pts) { // Google encoded polyline
    var out = '', pl = 0, pg = 0;
    function enc(v) { v = v < 0 ? ~(v << 1) : v << 1; var s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); }
    pts.forEach(function (p) { var a = Math.round(p.lat * 1e5), g = Math.round(p.lng * 1e5); out += enc(a - pl) + enc(g - pg); pl = a; pg = g; });
    return out;
  }
  // Google mosques along the route (Places API "Search along route"), up to 4 searches along long trips.
  async function gAlong(r) {
    var step = Math.max(1, Math.floor(r.path.length / 700)), pts = r.path.filter(function (p, i) { return i % step === 0; }).concat([r.path[r.path.length - 1]]), poly = encode(pts);
    var n = Math.min(4, Math.max(1, Math.ceil(r.len / 120000))), seen = {}, out = [];
    for (var i = 0; i < n; i++) {
      var o = r.path[Math.floor(i * (r.path.length - 1) / n)];
      var resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': C.GOOGLE_MAPS_KEY, 'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.shortFormattedAddress' },
        body: JSON.stringify({ textQuery: 'mosque', includedType: 'mosque', pageSize: 20, searchAlongRouteParameters: { polyline: { encodedPolyline: poly } }, routingParameters: { origin: { latitude: o.lat, longitude: o.lng } } })
      });
      if (!resp.ok) break;
      var data = await resp.json();
      (data.places || []).forEach(function (p) { if (seen[p.id] || !p.location) return; seen[p.id] = 1; out.push({ place_id: p.id, name: (p.displayName && p.displayName.text) || 'Mosque', addr: p.shortFormattedAddress || '', lat: p.location.latitude, lng: p.location.longitude }); });
    }
    return out;
  }
  async function gSuggest(q) {
    var lib = await google.maps.importLibrary('places');
    if (!J.token) J.token = new lib.AutocompleteSessionToken();
    var c = S.loc || C.CITY_CENTER;
    var r = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: J.token, includedRegionCodes: ['in'], locationBias: c ? { lat: c.lat, lng: c.lng } : undefined });
    return (r.suggestions || []).filter(function (s) { return s.placePrediction; }).slice(0, 6).map(function (s) {
      var p = s.placePrediction;
      return { label: p.mainText ? p.mainText.text : p.text.text, sub: p.secondaryText ? p.secondaryText.text : '', pred: p };
    });
  }
  async function gResolve(s) {
    var place = s.pred.toPlace();
    await place.fetchFields({ fields: ['location', 'displayName'] });
    J.token = null;
    return { label: s.label, lat: place.location.lat(), lng: place.location.lng(), place_id: place.id };
  }

  /* ---------------- planning ---------------- */
  function live() { return MAP.isGoogle(); }
  function here() {
    return new Promise(function (res, rej) {
      if (S.loc) return res({ lat: S.loc.lat, lng: S.loc.lng });
      if (!live()) return res({ lat: C.CITY_CENTER.lat, lng: C.CITY_CENTER.lng }); // demo: Electronic City
      if (!navigator.geolocation) return rej(new Error(t('j_loc_needed')));
      navigator.geolocation.getCurrentPosition(function (p) { S.loc = { lat: p.coords.latitude, lng: p.coords.longitude }; res(S.loc); }, function () { rej(new Error(t('j_loc_needed'))); }, { timeout: 10000, maximumAge: 60000 });
    });
  }
  async function where(p) { if (!p.me) return p; var h = await here(); return { me: true, label: p.label, lat: h.lat, lng: h.lng }; }
  var planSeq = 0; // only the newest plan() may write its result (tapping Car then Walk quickly)
  async function plan(keepStops) {
    var seq = ++planSeq;
    if (!J.from || !J.to) { render(); return; }
    J.loading = true; J.error = null; J.routes = []; J.res = null; J.stops = keepStops ? keepStops.slice() : []; J.ri = 0; J.focus = null; S.sheet = 'peek';
    MAP.setJourney(null); render();
    var routes = [], est = {}, err = null, from, to;
    try {
      from = await where(J.from); to = await where(J.to);
      await loadAdhan();
      routes = live() ? await gRoutes(from, to, J.mode) : demoRoutes(from, to, J.mode);
      if (seq !== planSeq) return;
      if (!routes.length) throw new Error(t('j_noroute'));
      routes.forEach(prep);
      if (!live()) routes.forEach(function (r, i) { est[i] = window.MF_DEMO_ROUTE_MOSQUES || []; });
      else est[0] = await gAlong(routes[0]).catch(function () { return []; });
    } catch (e) { if (seq !== planSeq) return; console.error(e); err = (e && e.message) || t('err_generic'); routes = []; }
    if (seq !== planSeq) return; // a newer plan() started meanwhile
    if (from) J.a = from; if (to) J.b = to;
    J.routes = routes; J.est = est; J.error = err;
    J.loading = false;
    analyse(); draw(true); render();
  }
  function analyse() {
    var r = J.routes[J.ri];
    if (!r || !window.adhan) { J.res = null; return; }
    if (!J.arriveBy) { analyseAt(r, J.depart ? +J.depart : Date.now()); return; }
    // Arrive by: start from the plain estimate, then move departure earlier by however late the plan
    // (including jamat waits at stops) arrives, and re-check, since waits change with the time.
    var target = +J.arriveBy, dep = target - r.durationMs - J.stops.length * J.stopMins * 60000;
    analyseAt(r, dep);
    for (var i = 0; i < 3; i++) {
      var over = J.res.arrive - target;
      if (over <= 0 && over > -60000) break;
      dep -= over; analyseAt(r, dep);
    }
    if (J.res.arrive > target) { dep -= J.res.arrive - target; analyseAt(r, dep); } // never plan to arrive late
  }
  function analyseAt(r, dep) {
    var rad = (J.radius === 'auto' ? RAD[J.mode] : +J.radius) * 1000, cands = [];
    S.list.forEach(function (m) { var n = near(r, m.lat, m.lng, rad); if (n) cands.push({ id: m.id, m: m, est: false, name: L(m.name), sub: L(m.area), lat: m.lat, lng: m.lng, tz: m.tz || TZ, off: n.off, d: n.d, tt: n.t }); });
    if (J.showEst) (J.est[J.ri] || []).forEach(function (g) {
      if (S.list.some(function (m) { return (m.place_id && m.place_id === g.place_id) || hav(m, g) < 150; })) return; // already registered
      var n = near(r, g.lat, g.lng, rad); if (n) cands.push({ id: g.place_id, est: true, name: g.name, sub: g.addr || '', lat: g.lat, lng: g.lng, tz: TZ, off: n.off, d: n.d, tt: n.t, place_id: g.place_id });
    });
    cands.sort(function (a, b) { return a.tt - b.tt; });
    J.stops = J.stops.filter(function (id) { return cands.some(function (c) { return c.id === id; }); });
    var delay = 0, waits = [], no = 0;
    cands.forEach(function (c) {
      c.arrive = dep + c.tt + delay;
      c.per = period(c.lat, c.lng, c.arrive, c.tz, c.m);
      c.info = jamatInfo(c, c.arrive, c.per);
      c.stopNo = 0;
      if (J.stops.indexOf(c.id) >= 0) {
        c.stopNo = ++no;
        var wait = c.info && (c.info.state === 'catch' || c.info.state === 'catch2') && c.info.wait <= 45 * 60000 ? c.info.wait : 0; // wait for jamat if it is close
        c.delay = wait + J.stopMins * 60000; delay += c.delay; waits.push({ tt: c.tt, delay: c.delay });
      }
    });
    // colour the road by the prayer period at each point (calculated times; stops push later points back)
    var segs = [], cur = null, lastD = -1e9, lastK = null, wi = 0, acc = 0;
    r.path.forEach(function (p) {
      while (wi < waits.length && waits[wi].tt <= p.t) { acc += waits[wi].delay; wi++; }
      var ms = dep + p.t + acc, k = lastK, nm;
      if (p.d - lastD >= 1500 || lastK === null) { var pr = period(p.lat, p.lng, ms, TZ); k = pr.k; nm = pr.name; lastD = p.d; lastK = k; cur && (cur.nm = cur.nm || nm); }
      if (!cur || cur.k !== k) { if (cur) cur.path.push(p); cur = { k: k, nm: nm || k, color: PCOL[k], path: [p], start: ms, d0: p.d }; segs.push(cur); }
      else cur.path.push(p);
      cur.end = ms; cur.d1 = p.d;
    });
    J.res = { cands: cands, segs: segs, depart: dep, arrive: dep + r.durationMs + delay, delay: delay };
  }
  function draw(fit) {
    if (!J.routes.length) { MAP.setJourney(null); return; }
    var res = J.res || { cands: [], segs: [] };
    MAP.setJourney({
      routes: J.routes.map(function (r) { return { path: r.path }; }), sel: J.ri,
      segments: res.segs.map(function (s) { return { path: s.path, color: s.color }; }),
      marks: res.cands.map(function (c) { return { id: c.id, lat: c.lat, lng: c.lng, color: PCOL[c.per.k], letter: PLET[c.per.name], est: c.est, stopNo: c.stopNo, name: c.name }; }),
      origin: J.a, dest: J.b
    });
    if (fit) MAP.fitPoints(J.routes[J.ri].path.filter(function (p, i) { return i % 20 === 0; }).concat([J.b]));
  }
  function startUrl() {
    var u = 'https://www.google.com/maps/dir/?api=1';
    if (J.a && !J.from.me) u += '&origin=' + J.a.lat + ',' + J.a.lng;
    u += '&destination=' + J.b.lat + ',' + J.b.lng + (J.b.place_id && live() ? '&destination_place_id=' + encodeURIComponent(J.b.place_id) : '');
    var st = J.res ? J.res.cands.filter(function (c) { return c.stopNo; }) : [];
    if (st.length) u += '&waypoints=' + encodeURIComponent(st.map(function (c) { return c.lat.toFixed(6) + ',' + c.lng.toFixed(6); }).join('|'));
    return u + '&travelmode=' + GMODE[J.mode];
  }


  /* ---------------- live trip: keeps the plan up to date after stops and delays ---------------- */
  // The trip is saved on the phone, so it survives closing the app. When the app is open it follows your position
  // (or you tap "I'm here" / "Leaving now"), recalculates arrival and prayer time at every remaining stop, and suggests
  // another mosque when a stop no longer fits the prayer you planned it for.
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  J.trip = lsGet('mf_trip');
  function startTrip() {
    var r = J.routes[J.ri], res = J.res; if (!r || !res) return;
    var step = Math.max(1, Math.ceil(r.path.length / 2500)), path = r.path.filter(function (q, i) { return i % step === 0 || i === r.path.length - 1; }).map(function (q) { return [+q.lat.toFixed(5), +q.lng.toFixed(5), Math.round(q.t), Math.round(q.d)]; });
    var plan = {};
    res.cands.forEach(function (c) { if (c.stopNo) plan[c.id] = { arrive: c.arrive, k: c.per.k, name: c.per.name, state: c.info ? c.info.state : null, delay: c.delay || 0 }; });
    J.trip = {
      from: J.from, to: J.to, mode: J.mode, a: J.a, b: J.b, label: r.label, durationMs: r.durationMs, distanceM: r.distanceM, path: path,
      depart: res.depart, startedAt: Date.now(), stopMins: J.stopMins, stops: J.stops.slice(), plan: plan, done: [], at: null, arrivedAt: null, curT: 0,
      cands: res.cands.map(function (c) { return { id: c.id, est: c.est, name: c.name, sub: c.sub, lat: c.lat, lng: c.lng, tt: c.tt, d: c.d, off: c.off }; }),
      sim: live() ? null : { t: 0, late: 0 }
    };
    lsSet('mf_trip', J.trip); syncTrip(); J.view = 'trip';
    setTimeout(function () { render(); }, 400);
  }
  function tripRoute() { var T = J.trip; return prepStored(T); }
  function prepStored(T) {
    if (T._r) return T._r;
    var p = T.path.map(function (x) { return { lat: x[0], lng: x[1], t: x[2], d: x[3] }; }), la = p.map(function (q) { return q.lat; }), ln = p.map(function (q) { return q.lng; });
    T._r = { path: p, durationMs: T.durationMs, distanceM: T.distanceM, label: T.label, len: p[p.length - 1].d, bb: { n: Math.max.apply(0, la), s: Math.min.apply(0, la), e: Math.max.apply(0, ln), w: Math.min.apply(0, ln) } };
    return T._r;
  }
  function delayFor(x) { var w = x.info && (x.info.state === 'catch' || x.info.state === 'catch2') && x.info.wait <= 45 * 60000 ? x.info.wait : 0; return w + J.trip.stopMins * 60000; }
  function tripAnalyse() {
    var T = J.trip; if (!T || !window.adhan) return null;
    var now = T.sim ? T.depart + T.sim.t + T.sim.late * 60000 : Date.now(), curT = T.sim ? T.sim.t : (T.curT || 0), base = now;
    if (T.at && T.done.indexOf(T.at) < 0) { // waiting at a stop: later stops start from the planned departure
      var atc = T.cands.filter(function (c) { return c.id === T.at; })[0];
      if (atc) { curT = atc.tt; var p0 = T.plan[T.at]; base = Math.max(now, (T.arrivedAt || now) + (p0 ? p0.delay : T.stopMins * 60000)); }
    }
    var delay = 0, no = 0, view = [];
    T.cands.forEach(function (c) {
      if (c.tt < curT - 30000 && c.id !== T.at) return; // already passed
      var m = c.est ? null : A.byId(c.id), x = Object.assign({}, c, { m: m, tz: (m && m.tz) || TZ });
      x.arrive = c.id === T.at ? (T.arrivedAt || now) : base + (c.tt - curT) + delay;
      x.per = period(x.lat, x.lng, x.arrive, x.tz, m); x.info = jamatInfo(x, x.arrive, x.per);
      if (T.stops.indexOf(c.id) >= 0 && T.done.indexOf(c.id) < 0) { x.stopNo = ++no; if (c.id !== T.at) { x.delay = delayFor(x); delay += x.delay; } }
      view.push(x);
    });
    var stops = view.filter(function (x) { return x.stopNo; });
    stops.forEach(function (x) {
      var pl = T.plan[x.id]; x.planned = pl; if (!pl) return;
      x.late = Math.round((x.arrive - pl.arrive) / 60000);
      var hadJamat = pl.state === 'catch' || pl.state === 'catch2', hasJamat = x.info && (x.info.state === 'catch' || x.info.state === 'catch2' || x.info.state === 'started');
      x.alert = x.per.k !== pl.k ? 'period' : (hadJamat && !hasJamat ? 'jamat' : null);
      if (x.alert) { // another mosque on the way that still fits the planned prayer
        var best = null;
        view.forEach(function (y) {
          if (y.stopNo || y.id === T.at || y.per.k !== pl.k) return;
          var score = Math.abs(y.tt - x.tt) - (y.info && (y.info.state === 'catch' || y.info.state === 'catch2') ? 1800000 : 0) + (y.est ? 900000 : 0);
          if (!best || score < best.score) best = { y: y, score: score };
        });
        x.alt = best && best.y;
      }
    });
    var res = { now: now, curT: curT, view: view, stops: stops, arrive: base + (tripRoute().durationMs - curT) + delay };
    res.late = stops.length && stops[0].late != null ? stops[0].late : Math.round((res.arrive - (T.depart + T.durationMs + Object.keys(T.plan).reduce(function (s, k) { return s + T.plan[k].delay; }, 0))) / 60000);
    return res;
  }
  function tripUrl(res) {
    var T = J.trip, u = 'https://www.google.com/maps/dir/?api=1&destination=' + T.b.lat + ',' + T.b.lng, st = res.stops.filter(function (x) { return x.id !== T.at; });
    if (st.length) u += '&waypoints=' + encodeURIComponent(st.map(function (x) { return x.lat.toFixed(6) + ',' + x.lng.toFixed(6); }).join('|'));
    return u + '&travelmode=' + GMODE[T.mode];
  }
  function syncTrip() { // lets the server send "Back on the road?" notifications after each stop
    var r = tripAnalyse(); if (!r || !A.state.user || !window.MF_API.saveTrip) return;
    window.MF_API.saveTrip(r.stops.map(function (x) { return { mosque_id: x.id, name: x.name, leave_at: new Date(x.arrive + (x.delay || 0)).toISOString() }; })).catch(function () {});
  }
  var lastAlerts = '';
  function tripHtml() {
    var T = J.trip, r = tripAnalyse();
    if (!r) return '<div class="jpeek"><div class="mload" role="status" aria-label="' + t('loading') + '"><span class="moonld"></span></div></div>';
    var alerts = r.stops.filter(function (x) { return x.alert; }).map(function (x) { return x.id + x.alert; }).join(',');
    if (alerts && alerts !== lastAlerts) { A.toast(t('t_changed')); try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {} }
    lastAlerts = alerts;
    var late = r.late, lateTxt = Math.abs(late) < 5 ? '<span class="ok">' + t('t_on_time') + '</span>' : late > 0 ? '<span class="warn">' + t('t_late', { n: dur(late * 60000) }) + '</span>' : '<span class="ok">' + t('t_early', { n: dur(-late * 60000) }) + '</span>';
    var h = '<div class="jpeek"><div class="tbar"><div><b>' + t('t_in_progress') + '</b><div class="sub">' + esc(T.to.label || t('j_your_loc')) + ' · ' + t('j_arrive_at', { time: clock(r.arrive) }) + '</div></div><div class="tlate">' + lateTxt + '</div></div>';
    if (T.offRoute) h += '<div class="notice warn"><div>' + t('t_off_route') + '<br><button type="button" class="btn s" data-act="treplan">' + t('t_replan') + '</button></div></div>';
    if (!r.stops.length) h += '<div class="jhint">' + t('t_no_stops_left') + '</div>';
    r.stops.forEach(function (x, i) {
      var col = PCOL[x.per.k], at = T.at === x.id;
      h += '<div class="tstop' + (x.alert ? ' alert' : '') + '"><span class="jmk stop" style="--c:' + col + '">' + x.stopNo + '</span><div class="jrb"><div class="jrn">' + esc(x.name) + '</div>' +
        '<div class="jrt">' + (at ? '<b>' + t('t_here') + '</b>' : '<b>' + t('j_arrive') + ' ' + clock(x.arrive, x.tz) + '</b>' + (x.late != null && Math.abs(x.late) >= 5 ? ' <span class="sub">(' + t(x.late > 0 ? 't_x_late' : 't_x_early', { n: dur(Math.abs(x.late) * 60000) }) + ')</span>' : '')) + ' · ' + groupName(x.per.name) + '</div>';
      if (x.alert === 'period') h += '<div class="talert">⚠ ' + t('t_now_period', { was: groupName(x.planned.name), now: groupName(x.per.name) }) + '</div>';
      else if (x.alert === 'jamat') h += '<div class="talert">⚠ ' + t('t_miss_jamat') + '</div>';
      else if (x.info && (x.info.state === 'catch' || x.info.state === 'catch2')) h += '<div class="jri"><span class="ok">' + t('j_catch', { time: hm12(x.info.at), w: dur(x.info.wait) }) + '</span></div>';
      if (x.alt) h += '<div class="talt">' + t('t_try', { name: esc(x.alt.name), p: groupName(x.alt.per.name), time: clock(x.alt.arrive, x.alt.tz) }) + '<div class="row"><button type="button" class="btn s g" data-act="tswap" data-id="' + esc(x.id) + '" data-v="' + esc(x.alt.id) + '">' + t('t_swap') + '</button><button type="button" class="btn s o" data-act="tkeep" data-id="' + esc(x.id) + '">' + t('t_keep') + '</button></div></div>';
      if (i === 0) h += '<div class="row">' + (at ? '<button type="button" class="btn s" data-act="tleave" data-id="' + esc(x.id) + '">' + t('t_leaving') + '</button>' : '<button type="button" class="btn s o" data-act="there" data-id="' + esc(x.id) + '">' + t('t_im_here') + '</button>') + '</div>';
      h += '</div></div>';
    });
    h += '<div class="jcta"><a class="pill pri" data-act="treopen" href="' + tripUrl(r) + '" target="_blank" rel="noopener">' + IC.nav + t('t_reopen') + '</a><button type="button" class="pill" data-act="tend">' + t('t_end') + '</button></div>';
    if (T.sim) h += '<div class="tdemo"><span class="sub">' + t('t_demo') + '</span><div class="row"><button type="button" class="btn s o" data-act="tsim" data-v="drive">' + t('t_demo_drive') + '</button><button type="button" class="btn s o" data-act="tsim" data-v="late">' + t('t_demo_late') + '</button></div></div>';
    h += '<p class="hint">' + t('t_how') + '</p></div>';
    return h;
  }
  function tripDraw() {
    var T = J.trip, r = tripAnalyse(), route = tripRoute(); if (!r) return;
    MAP.setJourney({ routes: [{ path: route.path }], sel: 0, segments: [], marks: r.view.filter(function (x) { return x.stopNo || x.alert || (r.stops.some(function (s) { return s.alt && s.alt.id === x.id; })); }).map(function (x) { return { id: x.id, lat: x.lat, lng: x.lng, color: PCOL[x.per.k], letter: PLET[x.per.name], est: x.est, stopNo: x.stopNo, name: x.name }; }), origin: T.a, dest: T.b });
  }
  function openTrip() {
    if (!J.trip) return;
    J.active = true; J.view = 'trip'; J.from = J.trip.from; J.to = J.trip.to; J.mode = J.trip.mode; J.a = J.trip.a; J.b = J.trip.b;
    S.mode = 'journey'; S.sheet = 'peek'; MAP.setMosques([]);
    loadAdhan().then(function () { tripDraw(); MAP.fitPoints(tripRoute().path.filter(function (q, i) { return i % 20 === 0; })); render(); watch(); });
    render();
  }
  var watchId = null, tick = null;
  function watch() { // follow the phone's position while the app is open (live mode)
    if (tick) clearInterval(tick);
    tick = setInterval(function () { if (J.trip && J.view === 'trip' && S.sheet !== 'full') render(); }, 60000);
    if (!live() || !navigator.geolocation || watchId !== null) return;
    watchId = navigator.geolocation.watchPosition(function (pos) {
      var T = J.trip; if (!T) return;
      var p = { lat: pos.coords.latitude, lng: pos.coords.longitude }, n = near(tripRoute(), p.lat, p.lng, 3000);
      T.offRoute = !n; if (n && n.t > (T.curT || 0)) T.curT = n.t;
      var next = (tripAnalyse() || { stops: [] }).stops[0];
      if (next && hav(p, next) < 250 && T.at !== next.id) { T.at = next.id; T.arrivedAt = Date.now(); }
      else if (T.at && T.done.indexOf(T.at) < 0) { var c = T.cands.filter(function (x) { return x.id === T.at; })[0]; if (c && hav(p, c) > 500) { T.done.push(T.at); T.at = null; syncTrip(); } }
      lsSet('mf_trip', T); if (J.view === 'trip') { tripDraw(); render(); }
    }, function () {}, { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 });
  }
  function tripAct(a, b) {
    var T = J.trip, id = b.getAttribute('data-id'), v = b.getAttribute('data-v');
    if (!T) return false;
    switch (a) {
      case 'there': T.at = id; T.arrivedAt = T.sim ? T.depart + T.sim.t + T.sim.late * 60000 : Date.now(); if (T.sim) { var c = T.cands.filter(function (x) { return x.id === id; })[0]; if (c) { T.sim.t = c.tt; T.arrivedAt = T.depart + c.tt + T.sim.late * 60000; } } break;
      case 'tleave': {
        var r = tripAnalyse(), x = r && r.stops.filter(function (s) { return s.id === id; })[0];
        if (T.sim && x) { var stayed = T.plan[id] ? T.plan[id].delay : T.stopMins * 60000; T.sim.late += Math.max(0, Math.round(((x.arrive + stayed) - (T.depart + T.sim.t + T.sim.late * 60000)) / 60000)); } // demo: a stop lasts at least its planned time; extra delay pressed while there is kept
        T.done.push(id); T.at = null; syncTrip(); break;
      }
      case 'tswap': { var i = T.stops.indexOf(id); if (i >= 0) T.stops[i] = v; else T.stops.push(v);
        var rr = tripAnalyse(), nx = rr && rr.view.filter(function (y) { return y.id === v; })[0];
        if (nx) T.plan[v] = { arrive: nx.arrive, k: nx.per.k, name: nx.per.name, state: nx.info ? nx.info.state : null, delay: delayFor(nx) };
        delete T.plan[id]; A.toast(t('t_swapped')); syncTrip(); break; }
      case 'tkeep': { var rk = tripAnalyse(), xk = rk && rk.view.filter(function (y) { return y.id === id; })[0]; if (xk) T.plan[id] = { arrive: xk.arrive, k: xk.per.k, name: xk.per.name, state: xk.info ? xk.info.state : null, delay: delayFor(xk) }; break; }
      case 'tsim': if (T.sim) { if (v === 'drive') T.sim.t = Math.min(T.durationMs, T.sim.t + 3600000); else T.sim.late += 20; } break;
      case 'treopen': syncTrip(); return true; // the link opens Google Maps with the updated stops
      case 'treplan': { J.from = { me: true }; var left = T.stops.filter(function (s) { return T.done.indexOf(s) < 0; }); endTrip(true); plan(left); return true; }
      case 'tend': endTrip(); return true;
      default: return false;
    }
    lsSet('mf_trip', T); tripDraw(); render(); return true;
  }
  function endTrip(keepPanel) {
    J.trip = null; J.view = null; lsSet('mf_trip', null); lastAlerts = '';
    if (watchId !== null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; }
    if (tick) { clearInterval(tick); tick = null; }
    if (window.MF_API.endTrip && A.state.user) window.MF_API.endTrip().catch(function () {});
    if (!keepPanel) { A.toast(t('t_ended')); exit(); }
  }
  /* ---------------- rendering ---------------- */
  function render() { A.renderMapUI(); }
  function placeLabel(p, which) { if (!p) return '<span class="ph">' + t(which === 'from' ? 'j_choose_from' : 'j_choose_to') + '</span>'; return esc(p.me ? t('j_your_loc') : p.label); }
  function renderTop() {
    var on = J.active && (S.mapOn || A.wide());
    document.body.classList.toggle('journey', on);
    var tb = $('tripbar');
    if (tb) { var showBar = J.trip && !on && (S.mapOn || A.wide()); tb.className = showBar ? 'on' : ''; tb.innerHTML = showBar ? '<button type="button" data-act="jtrip"><span class="spin2"></span><span><b>' + t('t_in_progress') + '</b><span class="sub">' + esc((J.trip.to && J.trip.to.label) || '') + ' · ' + t('t_tap_update') + '</span></span></button>' : ''; }
    var top = $('jtop');
    if (!on) { top.innerHTML = ''; renderPick(); return; }
    top.innerHTML = '<div class="jcard"><div class="jl1"><button type="button" class="mic" data-act="jexit" aria-label="' + esc(t('back')) + '">' + IC.back + '</button>' +
      '<div class="jfields"><button type="button" class="jf" data-act="jpick" data-v="from"><span class="jd o"></span><span class="jtx">' + placeLabel(J.from, 'from') + '</span></button>' +
      '<button type="button" class="jf" data-act="jpick" data-v="to"><span class="jd d"></span><span class="jtx">' + placeLabel(J.to, 'to') + '</span></button></div>' +
      '<button type="button" class="mic" data-act="jswap" aria-label="' + esc(t('j_swap')) + '">' + IC.swap + '</button></div>' +
      '<div class="jmodes">' + MODES.map(function (x) { return '<button type="button" class="jm' + (J.mode === x[0] ? ' on' : '') + '" data-act="jmode" data-v="' + x[0] + '" aria-label="' + esc(t(x[1])) + '">' + x[2] + '<span>' + t(x[1]) + '</span></button>'; }).join('') +
      '<button type="button" class="jleave" data-act="jtime">' + IC.clock + '<span class="jlv">' + whenLabel() + '</span><span class="jdd">▾</span></button></div></div>';
    renderPick();
  }
  // "Leave now" / "Depart at" / "Arrive by" with a day and a time, like Google Maps
  function dayStart(off) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + off); return d; }
  function whenLabel() {
    var w = J.arriveBy || J.depart; if (!w) return t('j_leave_now');
    var d = new Date(+w), off = Math.round((dayStart(0).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / -864e5);
    var day = off === 0 ? '' : off === 1 ? t('j_tomorrow') + ' ' : fmt(TZ, { weekday: 'short', day: 'numeric', month: 'short' }).format(d) + ' ';
    return (J.arriveBy ? t('j_arrive_by') : t('j_depart_at')) + ' ' + day + clockP(+w);
  }
  function renderTime(p) {
    var T2 = J.tsel, days = [];
    for (var i = 0; i < 7; i++) days.push('<button type="button" class="jday' + (T2.day === i ? ' on' : '') + '" data-act="jtday" data-v="' + i + '">' + (i === 0 ? t('j_today') : i === 1 ? t('j_tomorrow') : esc(fmt(TZ, { weekday: 'short', day: 'numeric' }).format(dayStart(i)))) + '</button>');
    p.className = 'on jtime';
    p.innerHTML = '<div class="jph"><button type="button" class="mic" data-act="jpickclose" aria-label="' + esc(t('back')) + '">' + IC.back + '</button><b class="jpt">' + t('j_when') + '</b></div>' +
      '<div class="jtw"><div class="jseg">' + [['now', 'j_leave_now'], ['depart', 'j_depart_at'], ['arrive', 'j_arrive_by']].map(function (x) { return '<button type="button" class="' + (T2.mode === x[0] ? 'on' : '') + '" data-act="jtmode" data-v="' + x[0] + '">' + t(x[1]) + '</button>'; }).join('') + '</div>' +
      (T2.mode === 'now' ? '<p class="hint">' + t('j_now_hint') + '</p>' :
        '<div class="jdays">' + days.join('') + '</div><label class="jwhen">' + t(T2.mode === 'arrive' ? 'j_arrive_by' : 'j_depart_at') + '<input type="time" id="jtt" value="' + T2.time + '"></label>') +
      '<button type="button" class="btn wide" data-act="jtdone">' + t('x_done') + '</button></div>';
  }
  function renderPick() {
    var p = $('jpick');
    if (!J.picking) { p.className = ''; p.innerHTML = ''; return; }
    if (J.picking === 'time') { renderTime(p); return; }
    if (p.classList.contains('jtime')) { p.classList.remove('jtime'); p.innerHTML = ''; }
    var first = !p.classList.contains('on');
    p.className = 'on';
    if (first) {
      p.innerHTML = '<div class="jph"><button type="button" class="mic" data-act="jpickclose" aria-label="' + esc(t('back')) + '">' + IC.back + '</button><input id="jq" type="search" autocomplete="off" enterkeyhint="search" placeholder="' + esc(t(J.picking === 'from' ? 'j_choose_from' : 'j_choose_to')) + '"></div><div id="jlist"></div>';
      setTimeout(function () { var q = $('jq'); if (q) q.focus(); }, 30);
    }
    renderList();
  }
  function renderList() {
    var box = $('jlist'); if (!box) return;
    var h = '<button type="button" class="sg" data-act="jset" data-i="me"><span class="sg-i me">' + IC.loc + '</span><span class="sg-b"><span class="sg-n">' + t('j_your_loc') + '</span></span></button>';
    h += J.sugg.map(function (s, i) { return '<button type="button" class="sg" data-act="jset" data-i="' + i + '"><span class="sg-i' + (s.mosque ? ' pin' : '') + '">' + (s.mosque ? IC.mosque : IC.pin) + '</span><span class="sg-b"><span class="sg-n">' + esc(s.label) + '</span><span class="sub">' + esc(s.sub || '') + '</span></span></button>'; }).join('');
    if (!live()) h += '<p class="hint">' + t('j_demo_places') + '</p>';
    box.innerHTML = h;
  }
  var sugT = null;
  function suggest(q) {
    q = (q || '').trim().toLowerCase();
    var ms = S.list.filter(function (m) { return q && [m.name.en, m.name.ur, m.area.en].join(' ').toLowerCase().indexOf(q) >= 0; }).slice(0, 4)
      .map(function (m) { return { label: L(m.name), sub: L(m.area), lat: m.lat, lng: m.lng, place_id: m.place_id, mosque: true }; });
    if (!live()) { J.sugg = ms.concat(DEMO_PLACES.filter(function (p) { return !q || p.label.toLowerCase().indexOf(q) >= 0; })); renderList(); return; }
    J.sugg = ms; renderList();
    clearTimeout(sugT); if (q.length < 2) return;
    sugT = setTimeout(function () { gSuggest(q).then(function (g) { J.sugg = ms.concat(g); renderList(); }, function (e) { console.warn(e); }); }, 250);
  }
  function groupName(k) { return k === 'none' ? t('j_none') : t('p_' + k); }
  function sheetHtml() {
    if (J.trip && J.view === 'trip') return tripHtml();
    var h = '<div class="jpeek">';
    if (J.loading) return h + '<div class="jload"><span class="spin"></span>' + t('j_finding') + '</div></div>';
    if (J.error) return h + '<div class="notice err">' + esc(J.error) + '</div></div>';
    if (!J.routes.length) return h + '<div class="jhint">' + t('j_choose') + '</div></div>';
    var res = J.res || { cands: [], segs: [], depart: Date.now(), arrive: Date.now() };
    h += '<div class="jroutes">' + J.routes.map(function (r, i) {
      return '<button type="button" class="jr' + (i === J.ri ? ' on' : '') + '" data-act="jroute" data-v="' + i + '"><b>' + dur(r.durationMs) + '</b><span>' + km(r.distanceM) + ' ' + t('km_u') + '</span><span class="sub">' + (i === 0 ? t('j_fastest') + ' · ' : '') + esc(r.label || '') + '</span></button>';
    }).join('') + '</div>';
    var total = Math.max(1, res.arrive - res.depart);
    h += '<div class="jtl" aria-label="' + esc(t('j_timeline')) + '">' + res.segs.map(function (s) {
      var w = Math.max(0.5, (s.end - s.start) / total * 100), nm = PLET[s.nm] && s.k !== 'none' ? groupName(s.nm) : '';
      return '<span style="flex:' + w.toFixed(2) + ' 1 0;background:' + s.color + '">' + (w > 13 ? nm : '') + '</span>';
    }).join('') + '</div>';
    h += '<div class="jtimes"><span>' + clock(res.depart) + '</span><span>' + clock(res.arrive) + '</span></div>';
    var keys = []; res.segs.forEach(function (s) { if (keys.length && keys[keys.length - 1].k === s.k) keys[keys.length - 1].end = s.end; else keys.push({ k: s.k, nm: s.nm, start: s.start, end: s.end }); });
    h += '<div class="jleg">' + keys.map(function (k) { return '<span><i style="background:' + PCOL[k.k] + '"></i>' + groupName(k.nm) + ' ' + range(k.start, k.end) + '</span>'; }).join('') + '</div>';
    var nStops = res.cands.filter(function (c) { return c.stopNo; }).length;
    h += '<div class="jsum">' + t('j_mosques_n', { n: '<b><bdi>' + res.cands.length + '</bdi></b>' }) + ' · ' + t('j_arrive_at', { time: clock(res.arrive) }) + (res.delay ? ' <span class="sub">(' + t('j_incl_stops', { d: dur(res.delay) }) + ')</span>' : '') + '</div>';
    h += '<div class="jcta"><a class="pill pri" data-act="jstart" href="' + startUrl() + '" target="_blank" rel="noopener">' + IC.nav + t('j_start') + '</a><button type="button" class="pill" data-act="sheetfull">' + IC.mosque + t('j_see_list') + '</button></div>';
    h += '<div class="jstops sub">' + (nStops ? t('j_stops_n', { n: '<bdi>' + nStops + '</bdi>' }) : t('j_no_stops')) + '</div></div>';
    // full list
    h += '<div class="jfull"><div class="jset"><label>' + t('j_dist') + '<select data-jset="radius">' + [['auto', t('j_auto', { km: RAD[J.mode] })], ['0.5', '0.5 km'], ['1', '1 km'], ['2', '2 km'], ['5', '5 km']].map(function (o) { return '<option value="' + o[0] + '"' + (String(J.radius) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>' + t('j_stop_time') + '<select data-jset="stopMins">' + [10, 15, 20, 30, 45].map(function (v) { return '<option value="' + v + '"' + (J.stopMins === v ? ' selected' : '') + '>' + t('j_m', { m: v }) + '</option>'; }).join('') + '</select></label>' +
      '<label class="cb"><input type="checkbox" data-jset="showEst"' + (J.showEst ? ' checked' : '') + '>' + t('j_show_est') + '</label></div>';
    if (!res.cands.length) h += '<div class="empty">' + t('j_none_found') + '</div>';
    var g = null;
    res.cands.forEach(function (c) {
      if (!g || g.k !== c.per.k) {
        if (g) h += '</div>';
        g = { k: c.per.k };
        h += '<div class="jg"><div class="jgh" style="--c:' + PCOL[c.per.k] + '"><i></i><b>' + groupName(c.per.name) + '</b><span class="sub">' + t('j_from_time', { time: clock(c.arrive, c.tz) }) + '</span></div>';
      }
      h += row(c);
    });
    if (g) h += '</div>';
    var st1 = (window.MF_SETTINGS && window.MF_SETTINGS()) || {};
    h += '<p class="hint">' + t('j_note', { m: esc(st1.method || 'Karachi'), asr: t(st1.asr === 'shafi' ? 'acc_shafi' : 'acc_hanafi') }) + '</p></div>';
    return h;
  }
  function row(c) {
    var col = PCOL[c.per.k], i = c.info, txt;
    if (c.est) txt = '<span class="jest">' + t('j_estimated') + '</span>';
    else if (c.per.k === 'none') { var nx = nextAzan(c.per); txt = t('j_between', { p: t('p_' + nx.k), time: clock(nx.ms, c.tz) }); }
    else if (!i) txt = '';
    else if (i.state === 'catch') txt = '<span class="ok">' + t('j_catch', { time: hm12(i.at), w: dur(i.wait) }) + '</span>';
    else if (i.state === 'catch2') txt = '<span class="ok">' + t('j_catch2', { time: hm12(i.at), w: dur(i.wait) }) + '</span>';
    else if (i.state === 'started') txt = '<span class="warn">' + t('j_started', { time: hm12(i.at) }) + '</span>';
    else { var n2 = nextAzan(c.per); txt = t('j_after', { time: hm12(i.at) }) + (n2 ? ' · ' + t('j_before', { p: t('p_' + n2.k), time: clock(n2.ms, c.tz) }) : ''); }
    return '<div class="jrow' + (J.focus === c.id ? ' focus' : '') + '" data-jrow="' + esc(c.id) + '"><span class="jmk' + (c.est ? ' est' : '') + (c.stopNo ? ' stop' : '') + '" style="--c:' + col + '">' + (c.stopNo || PLET[c.per.name]) + '</span>' +
      '<div class="jrb"><div class="jrn">' + esc(c.name) + '</div><div class="sub">' + esc(c.sub) + '</div>' +
      '<div class="jrt"><b>' + t('j_arrive') + ' ' + clock(c.arrive, c.tz) + '</b> · ' + km(c.d) + ' ' + t('km_u') + ' · ' + t('j_off', { d: km(c.off) }) + '</div>' + (txt ? '<div class="jri">' + txt + '</div>' : '') + (c.m && window.MF_COMM && window.MF_COMM.fresh(c.m).lvl !== 'ok' ? '<div class="jri">' + window.MF_COMM.freshLine(c.m) + '</div>' : '') + (c.m && c.m.rating && c.m.rating.count ? '<div class="jri">' + window.MF_COMM.stars(c.m.rating.avg) + ' <bdi>' + c.m.rating.avg.toFixed(1) + '</bdi> · ' + ['parking', 'women_section', 'wheelchair_access'].filter(function (k) { return c.m.facilities[k]; }).map(function (k) { return t('f_' + k); }).join(' · ') + '</div>' : '') + '</div>' +
      '<button type="button" class="jadd' + (c.stopNo ? ' on' : '') + '" data-act="jstop" data-id="' + esc(c.id) + '">' + (c.stopNo ? '✓ ' + t('j_stop_n', { n: c.stopNo }) : '+ ' + t('j_add')) + '</button></div>';
  }

  /* ---------------- actions ---------------- */
  function open(dest) {
    J.active = true; if (!J.from) J.from = { me: true };
    if (dest) J.to = dest;
    S.mode = 'journey'; S.sheet = 'peek'; S.sel = null; S.place = null; S.showArea = false;
    MAP.select(null); MAP.setMosques([]);
    if (!S.mapOn && !A.wide()) { location.hash = 'map'; }
    if (J.to) plan(); else { J.picking = 'to'; suggest(''); render(); }
  }
  function exit() {
    J.view = null;
    J.active = false; J.picking = null; J.routes = []; J.res = null; J.error = null; J.stops = [];
    MAP.setJourney(null); S.mode = null; S.sheet = null;
    MAP.setMosques(S.list); render();
  }
  async function setPicked(i) {
    var which = J.picking, v;
    try {
      if (i === 'me') v = { me: true };
      else { var s = J.sugg[+i]; if (!s) return; v = s.pred ? await gResolve(s) : { label: s.label, lat: s.lat, lng: s.lng, place_id: s.place_id }; }
    } catch (e) { A.toast(t('err_generic')); return; }
    J[which] = v; J.picking = null; J.sugg = [];
    if (which === 'from' && !J.to) { J.picking = 'to'; suggest(''); render(); return; }
    plan();
  }
  function act(a, b) {
    if (tripAct(a, b)) return true;
    var v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
    switch (a) {
      case 'jopen': open(null); return true;
      case 'jto': { var m = A.byId(id); if (m) open({ label: L(m.name), lat: m.lat, lng: m.lng, place_id: m.place_id }); return true; }
      case 'jexit': exit(); return true;
      case 'jpick': J.picking = v; J.sugg = []; suggest(''); render(); return true;
      case 'jpickclose': J.picking = null; render(); return true;
      case 'jtime': { var w = J.arriveBy || J.depart, base = w ? new Date(+w) : new Date(Date.now() + 15 * 60000);
        J.tsel = { mode: J.arriveBy ? 'arrive' : J.depart ? 'depart' : 'now', day: Math.max(0, Math.round((new Date(base.getFullYear(), base.getMonth(), base.getDate()) - dayStart(0)) / 864e5)), time: ('0' + base.getHours()).slice(-2) + ':' + ('0' + base.getMinutes()).slice(-2) };
        J.picking = 'time'; render(); return true; }
      case 'jtmode': J.tsel.mode = b.getAttribute('data-v'); renderPick(); return true;
      case 'jtday': J.tsel.day = +b.getAttribute('data-v'); renderPick(); return true;
      case 'jtdone': { var ts = J.tsel, tt = $('jtt'); if (tt && tt.value) ts.time = tt.value;
        if (ts.mode === 'now') { J.depart = null; J.arriveBy = null; }
        else { var d = dayStart(ts.day), hm = ts.time.split(':'); d.setHours(+hm[0], +hm[1], 0, 0); if (ts.mode === 'arrive') { J.arriveBy = d; J.depart = null; } else { J.depart = d; J.arriveBy = null; } }
        J.picking = null; analyse(); draw(false); render(); return true; }
      case 'jset': setPicked(b.getAttribute('data-i')); return true;
      case 'jswap': var f = J.from; J.from = J.to; J.to = f; plan(); return true;
      case 'jmode': if (J.mode !== v) { J.mode = v; plan(); } return true;
      case 'jroute': J.ri = +v; J.stops = []; (async function () {
        if (live() && !J.est[J.ri]) { J.loading = true; render(); J.est[J.ri] = await gAlong(J.routes[J.ri]).catch(function () { return []; }); J.loading = false; }
        analyse(); draw(false); render();
      })(); return true;
      case 'jstart': startTrip(); return true;
      case 'jtrip': openTrip(); return true;
      case 'jstop': {
        var k = J.stops.indexOf(id);
        if (k >= 0) J.stops.splice(k, 1);
        else if (J.stops.length >= MAX_STOPS) { A.toast(t('j_max', { n: MAX_STOPS })); return true; }
        else J.stops.push(id);
        analyse(); draw(false); render(); return true;
      }
    }
    return false;
  }
  function onMark(id) {
    J.focus = id; S.sheet = 'full'; render();
    setTimeout(function () { var el = document.querySelector('[data-jrow="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 360);
  }
  function onRoute(i) { act('jroute', { getAttribute: function (n) { return n === 'data-v' ? String(i) : null; } }); }

  document.addEventListener('input', function (e) { if (e.target.id === 'jq') suggest(e.target.value); });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'jtt' && J.tsel) { J.tsel.time = e.target.value; return; }
    var k = e.target.getAttribute && e.target.getAttribute('data-jset'); if (!k) return;
    if (k === 'showEst') J.showEst = e.target.checked; else if (k === 'stopMins') J.stopMins = +e.target.value; else J.radius = e.target.value;
    analyse(); draw(false); render();
  });
  document.addEventListener('keydown', function (e) { if (e.target.id === 'jq' && e.key === 'Enter' && J.sugg.length) { e.preventDefault(); setPicked('0'); } });

  window.MF_JOURNEY = { openTrip: openTrip, hasTrip: function () { return !!J.trip; }, refresh: function () { if (J.trip && J.view === 'trip') { tripDraw(); render(); return; } analyse(); draw(false); render(); }, act: act, sheetHtml: sheetHtml, renderTop: renderTop, onMark: onMark, onRoute: onRoute, open: open, exit: exit, state: J,
    _test: { period: period, bounds: bounds, zoned: zoned, loadAdhan: loadAdhan } };
})();
