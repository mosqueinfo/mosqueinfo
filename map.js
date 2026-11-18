// Map layer. Google Maps when a key is set, otherwise a drawn demo map with the same behaviour.
// The map is created once per visit and reused (one billable "map load").
(function () {
  'use strict';
  var C = window.MF_CONFIG || {};
  var impl = null, el = null, cb = {}, ready = null, list = [], selId = null, lang = (function () { try { return localStorage.getItem('mf_lang') === 'ur' ? 'ur' : 'en'; } catch (e) { return 'en'; } })(), every = [], me = null, bottomPad = 0, jdata = null;
  // first view: mosques within ~30 km of the city centre (not the whole country)
  function local(l) { var c = C.CITY_CENTER; if (!c) return l; var n = l.filter(function (m) { return Math.abs(m.lat - c.lat) < 0.07 && Math.abs(m.lng - c.lng) < 0.07; }); return n.length ? n : l; }
  function nameOf(m) { return (m.name && (m.name[lang] || m.name.en)) || ''; }
  var DOME = 'M12 4.2c-.5 1.9-5.4 3.6-5.4 8.3h10.8c0-4.7-4.9-6.4-5.4-8.3zM5.6 13.6h12.8v6.2h-4.1v-2.9a2.3 2.3 0 0 0-4.6 0v2.9H5.6z';

  var API = {
    ensure: function (container, callbacks) {
      if (ready) return ready;
      el = container; cb = callbacks || {};
      ready = (C.GOOGLE_MAPS_KEY ? loadGoogle().then(function () { impl = G; }) : Promise.resolve().then(function () { impl = Demo; }))
        .catch(function (e) { console.warn('Google Maps unavailable, using demo map:', e); impl = Demo; })
        .then(function () { impl.init(); impl.setMosques(list); if (selId) impl.select(selId, false); if (me) impl.showUser(me.lat, me.lng, true); if (jdata) impl.setJourney(jdata); });
      return ready;
    },
    setMosques: function (l) { list = l || []; if (impl) impl.setMosques(list); },
    // every listed mosque (not just the pins the current filter shows), so a listed mosque never shows as a red 'add' drop
    setAll: function (l) { every = l || []; if (impl && impl.drawPlaces) impl.drawPlaces(); },
    select: function (id, pan) { selId = id; if (impl) impl.select(id, pan); },
    // Google draws its map labels and place names in the language it was loaded with, so a switch after it has loaded needs a fresh page
    setLang: function (l) { var was = lang; lang = l; if (was !== l && window.google && window.google.maps && C.GOOGLE_MAPS_KEY) { setTimeout(function () { location.reload(); }, 150); return; } if (impl) impl.setMosques(list); },
    showUser: function (lat, lng, noPan) { me = { lat: lat, lng: lng }; if (impl) impl.showUser(lat, lng, noPan); },
    visible: function (l) { return impl ? impl.visible(l) : l; },
    fit: function (l) { if (impl && l.length) impl.fit(l); },
    isOurs: function (p) { return ours(p); },
    // Search Google for mosques by name or area ("Camp Belgaum" -> mosques in Camp, Belagavi). Results not on Mosque Info show as red drops marked "Add mosque".
    searchPlaces: async function (q) {
      if (impl !== G) { // demo map: search the sample Google places
        var s = q.toLowerCase(), any = /mosque|masjid/.test(s);
        return (window.MF_DEMO_PLACES || []).filter(function (p) { return any || ((p.name || '') + ' ' + (p.address || '')).toLowerCase().indexOf(s) >= 0; }).map(function (p) { return Object.assign({}, p); });
      }
      var lib = await google.maps.importLibrary('places'), named = /mosque|masjid|masjed|musjid|jama|juma|idgah|eidgah|musalla|dargah/i.test(q);
      var req = { textQuery: named ? q : 'mosques in ' + q, fields: ['id', 'displayName', 'location', 'formattedAddress'], includedType: 'mosque', maxResultCount: 20, language: lang === 'ur' ? 'ur' : 'en', region: 'in' };
      if (named && G.map && G.map.getBounds()) req.locationBias = G.map.getBounds(); // "Noorani Masjid": prefer the one near where the map is
      var res = await lib.Place.searchByText(req);
      var out = (res.places || []).filter(function (p) { return p.location; }).map(function (p) { return { place_id: p.id, name: p.displayName || '', address: p.formattedAddress || '', lat: p.location.lat(), lng: p.location.lng() }; });
      out.forEach(function (p) { if (!G.gp[p.place_id]) G.gp[p.place_id] = p; }); G.drawPlaces();
      return out;
    },
    // A place shared from Google Maps: find that Google place (by name, next to its location) so it gets its id, name and address
    findPlace: async function (name, lat, lng) {
      function d(p) { var k = Math.PI / 180, x = (p.lng - lng) * k * Math.cos(lat * k), y = (p.lat - lat) * k; return Math.sqrt(x * x + y * y) * 6371000; }
      var l = [];
      if (impl !== G) l = (window.MF_DEMO_PLACES || []).map(function (p) { return Object.assign({}, p); });
      else {
        var lib = await google.maps.importLibrary('places');
        var res = await lib.Place.searchByText({ textQuery: name || 'mosque', fields: ['id', 'displayName', 'location', 'formattedAddress'], locationBias: { center: { lat: lat, lng: lng }, radius: 300 }, maxResultCount: 5, language: lang === 'ur' ? 'ur' : 'en', region: 'in' });
        l = (res.places || []).filter(function (p) { return p.location; }).map(function (p) { return { place_id: p.id, name: p.displayName || '', address: p.formattedAddress || '', lat: p.location.lat(), lng: p.location.lng() }; });
      }
      var best = l.filter(function (p) { return d(p) < 250; }).sort(function (a, b) { return d(a) - d(b); })[0] || null;
      if (best && impl === G) { if (!G.gp[best.place_id]) G.gp[best.place_id] = best; G.drawPlaces(); }
      return best;
    },
    setLayer: function (o) { return impl ? impl.setLayer(o) : false; },
    setBottomPad: function (px) { bottomPad = px || 0; },
    // Journey layer: routes (selected one coloured by prayer period), mosque marks, start and end.
    setJourney: function (j) { jdata = j; if (impl) impl.setJourney(j); },
    fitPoints: function (pts) { if (impl && pts && pts.length) impl.fit(pts); },
    isGoogle: function () { return impl === G; },
    started: function () { return !!ready; }
  };

  /* ---------------- Google ---------------- */
  var GM = {};
  function loadGoogle() {
    return new Promise(function (res, rej) {
      var to = setTimeout(function () { rej(new Error('timeout')); }, 15000);
      window.__mfGmap = function () {
        Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('marker'), google.maps.importLibrary('core')]).then(function (r) {
          GM.Map = r[0].Map; GM.TrafficLayer = r[0].TrafficLayer; GM.Polyline = r[0].Polyline; GM.Marker = r[1].Marker;
          GM.Point = r[2].Point; GM.Size = r[2].Size; GM.LatLngBounds = r[2].LatLngBounds; GM.LatLng = r[2].LatLng;
          clearTimeout(to); res();
        }, rej);
      };
      var s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(C.GOOGLE_MAPS_KEY) + '&v=weekly&loading=async&callback=__mfGmap&region=IN&language=' + (lang === 'ur' ? 'ur' : 'en');
      s.async = true; s.onerror = function () { clearTimeout(to); rej(new Error('script error')); };
      document.head.appendChild(s);
    });
  }
  function svgUrl(s) { return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(s); }
  // Unselected: round green marker with a dome (like Google's place icons). Selected: big red pin, as in Google Maps.
  var ROUND = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.5" fill="#188038" stroke="#fff" stroke-width="2.5"/><g transform="translate(2 2)"><path fill="#fff" d="' + DOME + '"/></g></svg>');
  var PIN = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 36 50"><path d="M18 1.5C9 1.5 1.5 8.6 1.5 17.6 1.5 29.8 18 48.5 18 48.5s16.5-18.7 16.5-30.9C34.5 8.6 27 1.5 18 1.5z" fill="#ea4335" stroke="#b31412"/><g transform="translate(6 5.5)"><path fill="#fff" d="' + DOME + '"/></g></svg>');
  var PIN_G = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 36 50"><path d="M18 1.5C9 1.5 1.5 8.6 1.5 17.6 1.5 29.8 18 48.5 18 48.5s16.5-18.7 16.5-30.9C34.5 8.6 27 1.5 18 1.5z" fill="#188038" stroke="#0d652d"/><g transform="translate(6 5.5)"><path fill="#fff" d="' + DOME + '"/></g></svg>');
  // Google mosques that aren't on Mosque Info yet: red drop with a white + and an "Add mosque" label
  var RED = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="34" viewBox="0 0 24 34"><path d="M12 1C6 1 1 5.7 1 11.8 1 20 12 32.5 12 32.5S23 20 23 11.8C23 5.7 18 1 12 1z" fill="#ea4335" stroke="#b31412"/><path d="M12 7v9.6M7.2 11.8h9.6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>');
  // label under a red pin: says it can be added, with the name when zoomed in close
  function addTxt() { var D = window.MF_I18N || {}; return (D[lang] && D[lang].sa_add_mosque) || 'Add mosque'; }
  function gLabel(p, z) { var tx = z >= 16 && p.name ? p.name + ' · ' + addTxt() : z >= 14 ? '+ ' + addTxt() : null; return tx ? { text: tx, fontSize: '11px', fontWeight: '600', color: '#b31412', className: 'mf-lbl' } : null; }
  function hav(a, b) { var R = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r, x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function ours(p) { return (every.length ? every : list).some(function (m) { return (m.place_id && m.place_id === p.place_id) || hav(m, p) < 60; }); }
  function markSvg(k) {
    var fill = k.est ? '#fff' : k.color, stroke = k.stopNo ? '#202124' : (k.est ? k.color : '#fff'), txt = k.est ? k.color : '#fff';
    return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (k.stopNo ? 3.5 : 2.5) + '"/><text x="15" y="19.5" text-anchor="middle" font-family="Google Sans,Roboto,Arial" font-size="12" font-weight="700" fill="' + txt + '">' + (k.stopNo || k.letter) + '</text></svg>');
  }
  var START = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><circle cx="11" cy="11" r="8" fill="#fff" stroke="#202124" stroke-width="4"/></svg>');
  function icon(sel) { return sel ? { url: PIN_G, scaledSize: new GM.Size(36, 50), anchor: new GM.Point(18, 49), labelOrigin: new GM.Point(18, 60) } : { url: ROUND, scaledSize: new GM.Size(28, 28), anchor: new GM.Point(14, 14), labelOrigin: new GM.Point(14, 38) }; }
  var G = {
    map: null, mk: {}, meMk: null, fitted: false, traffic: null, moving: false,
    init: function () {
      var desk = window.innerWidth >= 900;
      G.map = new GM.Map(el, { center: C.CITY_CENTER || { lat: 12.97, lng: 77.59 }, zoom: 14, disableDefaultUI: true, zoomControl: desk, zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER }, clickableIcons: false, styles: [{ featureType: 'poi.place_of_worship', stylers: [{ visibility: 'off' }] }], gestureHandling: 'greedy' });
      G.map.addListener('click', function (e) {
        if (!e.placeId) { if (cb.onBlank) cb.onBlank(); return; }
        e.stop(); // keep Google's own info window closed; our sheet is used instead
        var m = list.filter(function (x) { return x.place_id === e.placeId; })[0];
        if (m) cb.onSelect(m.id); else cb.onPlace({ place_id: e.placeId, lat: e.latLng.lat(), lng: e.latLng.lng() });
      });
      G.map.addListener('dragend', function () { if (cb.onMove) cb.onMove(); });
      G.map.addListener('idle', function () { clearTimeout(G.nbT); G.nbT = setTimeout(G.nearby, 600); }); // show Google's mosques for wherever the map is
      G.map.addListener('zoom_changed', function () { G.labels(); if (G.fitted && cb.onMove && !G.moving) cb.onMove(); });
    },
    setMosques: function (l) {
      Object.keys(G.mk).forEach(function (k) { G.mk[k].setMap(null); }); G.mk = {};
      var b = new GM.LatLngBounds();
      l.forEach(function (m) {
        var sel = m.id === selId;
        var mk = new GM.Marker({ map: G.map, position: { lat: m.lat, lng: m.lng }, title: nameOf(m), icon: icon(sel), zIndex: sel ? 10 : 1,
          label: { text: nameOf(m), fontSize: '12px', fontWeight: '500', color: sel ? '#0d652d' : '#137333', className: 'mf-lbl' } });
        mk.addListener('click', function () { cb.onSelect(m.id); });
        G.mk[m.id] = mk; b.extend(mk.getPosition());
      });
      G.drawPlaces(); // a mosque just added to Mosque Info turns from red to green
      if (l.length && !G.fitted) { b = new GM.LatLngBounds(); local(l).forEach(function (m) { b.extend({ lat: m.lat, lng: m.lng }); }); G.moving = true; G.map.fitBounds(b, 60); G.fitted = true; setTimeout(function () { G.moving = false; }, 800); }
    },
    labels: function () { // hide names when zoomed out so they do not pile up
      var z = G.map.getZoom();
      Object.keys(G.gpm).forEach(function (id) { var p = G.gp[id]; G.gpm[id].setLabel(gLabel(p, z)); }); Object.keys(G.mk).forEach(function (k) { var m = list.filter(function (x) { return x.id === k; })[0]; if (!m) return;
        G.mk[k].setLabel(z >= 14 || k === selId ? { text: nameOf(m), fontSize: '12px', fontWeight: '500', color: k === selId ? '#0d652d' : '#137333', className: 'mf-lbl' } : null); });
    },
    select: function (id, pan) {
      Object.keys(G.mk).forEach(function (k) {
        var s = k === id, m = list.filter(function (x) { return x.id === k; })[0];
        G.mk[k].setIcon(icon(s)); G.mk[k].setZIndex(s ? 10 : 1);
      });
      G.labels(); // keep names hidden when zoomed out (the selected one always shows)
      if (pan && G.mk[id]) {
        G.moving = true;
        if (G.map.getZoom() < 15) G.map.setZoom(15);
        G.map.panTo(G.mk[id].getPosition()); if (bottomPad) G.map.panBy(0, bottomPad / 2);
        setTimeout(function () { G.moving = false; }, 800);
      }
    },
    // ---- mosques from Google for the area on screen: red until they are added to Mosque Info ----
    gp: {}, gpm: {}, seen: {}, nbT: null, nbN: 0,
    nearby: async function () {
      if (!G.map || jdata || G.nbN >= 120) return; // 120 searches per visit at most
      var z = G.map.getZoom(), c = G.map.getCenter(), b = G.map.getBounds();
      if (z < 12 || !c || !b) return;
      var ctr = { lat: c.lat(), lng: c.lng() }, ne = b.getNorthEast(), r = Math.round(Math.min(50000, Math.max(400, hav(ctr, { lat: ne.lat(), lng: ne.lng() }))));
      var key = ctr.lat.toFixed(z >= 15 ? 3 : 2) + ',' + ctr.lng.toFixed(z >= 15 ? 3 : 2) + ',' + z; // don't search the same view twice
      if (G.seen[key]) return; G.seen[key] = 1; G.nbN++;
      try {
        var lib = await google.maps.importLibrary('places');
        var res = await lib.Place.searchNearby({ fields: ['id', 'displayName', 'location', 'formattedAddress'], locationRestriction: { center: ctr, radius: r },
          includedPrimaryTypes: ['mosque'], maxResultCount: 20, rankPreference: lib.SearchNearbyRankPreference.DISTANCE, language: lang === 'ur' ? 'ur' : 'en', region: 'in' });
        (res.places || []).forEach(function (p) { if (p.location && !G.gp[p.id]) G.gp[p.id] = { place_id: p.id, name: p.displayName || '', address: p.formattedAddress || '', lat: p.location.lat(), lng: p.location.lng() }; });
        G.drawPlaces();
      } catch (e) { delete G.seen[key]; console.warn('nearby mosques', e); }
    },
    drawPlaces: function () {
      var z = G.map ? G.map.getZoom() : 0;
      Object.keys(G.gp).forEach(function (id) {
        var p = G.gp[id];
        if (ours(p)) { if (G.gpm[id]) { G.gpm[id].setMap(null); delete G.gpm[id]; } return; }
        if (G.gpm[id]) return;
        var mk = new GM.Marker({ map: G.map, position: { lat: p.lat, lng: p.lng }, title: p.name, zIndex: 0, icon: { url: RED, scaledSize: new GM.Size(22, 31), anchor: new GM.Point(11, 30), labelOrigin: new GM.Point(11, 40) },
          label: gLabel(p, z) });
        mk.addListener('click', function () { if (cb.onPlace) cb.onPlace({ place_id: p.place_id, name: p.name, address: p.address, lat: p.lat, lng: p.lng }); });
        G.gpm[id] = mk;
      });
    },
    showUser: function (lat, lng, noPan) {
      var url = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="11" fill="rgba(26,115,232,.2)"/><circle cx="12" cy="12" r="6.5" fill="#1a73e8" stroke="#fff" stroke-width="2.5"/></svg>');
      if (!G.meMk) G.meMk = new GM.Marker({ map: G.map, clickable: false, zIndex: 20, icon: { url: url, anchor: new GM.Point(12, 12) } });
      G.meMk.setPosition({ lat: lat, lng: lng });
      if (!noPan) { G.moving = true; G.map.panTo({ lat: lat, lng: lng }); if (G.map.getZoom() < 15) G.map.setZoom(15); setTimeout(function () { G.moving = false; }, 800); }
    },
    visible: function (l) { var b = G.map.getBounds(); return b ? l.filter(function (m) { return b.contains({ lat: m.lat, lng: m.lng }); }) : l; },
    fit: function (l) {
      if (l.length === 1) { G.map.setZoom(16); G.map.panTo({ lat: l[0].lat, lng: l[0].lng }); if (bottomPad) G.map.panBy(0, bottomPad / 2); return; }
      var b = new GM.LatLngBounds(); l.forEach(function (m) { b.extend({ lat: m.lat, lng: m.lng }); });
      G.moving = true; G.map.fitBounds(b, { top: 130, left: 40, right: 40, bottom: bottomPad + 40 }); setTimeout(function () { G.moving = false; }, 800);
    },
    jl: [],
    setJourney: function (j) {
      G.jl.forEach(function (o) { o.setMap(null); }); G.jl = [];
      if (!j) return;
      j.routes.forEach(function (r, i) {
        if (i === j.sel) return;
        var pl = new GM.Polyline({ map: G.map, path: r.path, strokeColor: '#9aa0a6', strokeOpacity: 0.95, strokeWeight: 6, zIndex: 1 });
        pl.addListener('click', function () { if (cb.onJRoute) cb.onJRoute(i); }); G.jl.push(pl);
      });
      var s = j.routes[j.sel];
      if (s) G.jl.push(new GM.Polyline({ map: G.map, path: s.path, strokeColor: '#ffffff', strokeWeight: 10, zIndex: 2, clickable: false }));
      j.segments.forEach(function (g) { G.jl.push(new GM.Polyline({ map: G.map, path: g.path, strokeColor: g.color, strokeWeight: 6, zIndex: 3, clickable: false })); });
      j.marks.forEach(function (k) {
        var mk = new GM.Marker({ map: G.map, position: { lat: k.lat, lng: k.lng }, title: k.name, zIndex: k.stopNo ? 40 : 30, icon: { url: markSvg(k), scaledSize: new GM.Size(30, 30), anchor: new GM.Point(15, 15) } });
        mk.addListener('click', function () { if (cb.onJMark) cb.onJMark(k.id); }); G.jl.push(mk);
      });
      if (j.origin) G.jl.push(new GM.Marker({ map: G.map, position: j.origin, clickable: false, zIndex: 50, icon: { url: START, anchor: new GM.Point(11, 11) } }));
      if (j.dest) G.jl.push(new GM.Marker({ map: G.map, position: j.dest, clickable: false, zIndex: 50, icon: { url: PIN, scaledSize: new GM.Size(32, 44), anchor: new GM.Point(16, 43) } }));
    },
    setLayer: function (o) {
      G.map.setMapTypeId(o.satellite ? 'hybrid' : 'roadmap');
      if (o.traffic) { if (!G.traffic) G.traffic = new GM.TrafficLayer(); G.traffic.setMap(G.map); } else if (G.traffic) G.traffic.setMap(null);
      return true;
    }
  };

  /* ---------------- Demo (drawn) ---------------- */
  var NS = 'http://www.w3.org/2000/svg';
  function mk(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  var Demo = {
    svg: null, world: null, pinsG: null, V: { k: 1, x: 0, y: 0 }, B: null,
    proj: function (lat, lng) { var B = Demo.B; return { x: (lng - B.w) / (B.e - B.w) * 1000, y: (B.n - lat) / (B.n - B.s) * 700 }; },
    init: function () {
      el.innerHTML = '';
      var svg = Demo.svg = mk('svg', { viewBox: '0 0 1000 700', preserveAspectRatio: 'xMidYMid meet', style: 'width:100%;height:100%;display:block;touch-action:none;cursor:grab;user-select:none;background:#f1efe9' }, el);
      // demo streets: a repeating pattern that pans with the map but keeps a normal size at any zoom
      var defs = mk('defs', {}, svg), pat = Demo.pat = mk('pattern', { id: 'mfgrid', patternUnits: 'userSpaceOnUse', width: 320, height: 320 }, defs);
      mk('rect', { width: 320, height: 320, fill: '#f1efe9' }, pat);
      mk('rect', { x: 34, y: 30, width: 110, height: 80, rx: 14, fill: '#cfe8cf' }, pat);
      mk('rect', { x: 196, y: 186, width: 92, height: 100, rx: 14, fill: '#cfe8cf' }, pat);
      mk('rect', { x: 200, y: 40, width: 70, height: 60, rx: 8, fill: '#e8e4dc' }, pat);
      ['M0 150 H320', 'M0 300 H320', 'M170 0 V320', 'M20 0 V320'].forEach(function (d, i) { mk('path', { d: d, stroke: '#e0dfdb', 'stroke-width': i === 0 ? 16 : 11, fill: 'none' }, pat); });
      ['M0 150 H320', 'M0 300 H320', 'M170 0 V320', 'M20 0 V320'].forEach(function (d, i) { mk('path', { d: d, stroke: i === 0 ? '#fde29b' : '#fff', 'stroke-width': i === 0 ? 11 : 7, fill: 'none' }, pat); });
      mk('rect', { x: -5000, y: -5000, width: 11000, height: 11000, fill: 'url(#mfgrid)' }, svg);
      var w = Demo.world = mk('g', {}, svg);
      Demo.pinsG = mk('g', {}, w); Demo.jg = mk('g', {}, w); Demo.jm = mk('g', {}, w);
      var note = document.createElement('div'); note.className = 'demo-note'; note.textContent = 'Demo map · Google Maps appears once the key is added'; el.appendChild(note);
      Demo.events();
    },
    setMosques: function (l) {
      if (!Demo.B) {
        var pts = l.concat(window.MF_DEMO_PLACES || []);
        if (!pts.length) return;
        var lats = pts.map(function (p) { return p.lat; }), lngs = pts.map(function (p) { return p.lng; }), pad = 0.004;
        Demo.B = { n: Math.max.apply(0, lats) + pad, s: Math.min.apply(0, lats) - pad, e: Math.max.apply(0, lngs) + pad, w: Math.min.apply(0, lngs) - pad };
      }
      var g = Demo.pinsG; while (g.firstChild) g.removeChild(g.firstChild);
      (window.MF_DEMO_PLACES || []).forEach(function (p) {
        if (ours(p)) return; // already on Mosque Info: shown green below
        var q = Demo.proj(p.lat, p.lng), pg = mk('g', { 'data-place': p.place_id, style: 'cursor:pointer' }, g); pg._p = q; pg._k = 'place';
        mk('path', { d: 'M0 0 C-7 -9 -10 -15 -10 -20 a10 10 0 1 1 20 0 C10 -15 7 -9 0 0z', fill: '#ea4335', stroke: '#b31412' }, pg);
        mk('path', { d: 'M0 -24.5v9M-4.5 -20h9', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, pg);
        var t = mk('text', { x: 0, y: 13, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 500, fill: '#b31412', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'Google Sans,Roboto,Arial' }, pg); t.textContent = p.name || 'Mosque';
        var t2 = mk('text', { x: 0, y: 26, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: '#b31412', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'Google Sans,Roboto,Arial' }, pg); t2.textContent = '+ ' + addTxt();
      });
      l.forEach(function (m) {
        var q = Demo.proj(m.lat, m.lng), pg = mk('g', { 'data-pin': m.id, style: 'cursor:pointer' }, g); pg._p = q; pg._k = 'pin';
        var round = mk('g', { 'class': 'rd' }, pg);
        mk('circle', { cx: 0, cy: 0, r: 13, fill: '#188038', stroke: '#fff', 'stroke-width': 2.5 }, round);
        mk('path', { d: DOME, fill: '#fff', transform: 'translate(-12 -12)' }, round);
        var pin = mk('g', { 'class': 'pn' }, pg);
        mk('ellipse', { cx: 0, cy: 0, rx: 8, ry: 3.5, fill: 'rgba(0,0,0,.25)' }, pin);
        mk('path', { d: 'M0 0 C-11 -14 -17 -24 -17 -32 a17 17 0 1 1 34 0 C17 -24 11 -14 0 0z', fill: '#188038', stroke: '#0d652d' }, pin);
        mk('path', { d: DOME, fill: '#fff', transform: 'translate(-12 -44)' }, pin);
        var t = mk('text', { x: 0, y: 30, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 500, fill: '#137333', stroke: '#fff', 'stroke-width': 3.5, 'paint-order': 'stroke', 'font-family': 'Google Sans,Roboto,Arial', 'class': 'pl' }, pg);
        t.textContent = nameOf(m);
      });
      if (me) Demo.showUser(me.lat, me.lng, true);
      Demo.apply();
      if (!Demo.fitted && l.length && el.getBoundingClientRect().width > 0) { Demo.fitted = true; Demo.fit(local(l)); }
    },
    apply: function () {
      if (!Demo.world) return;
      var V = Demo.V; Demo.world.setAttribute('transform', 'translate(' + V.x + ' ' + V.y + ') scale(' + V.k + ')');
      if (Demo.pat) Demo.pat.setAttribute('patternTransform', 'translate(' + (V.x % 320) + ' ' + (V.y % 320) + ')');
      var ctm = Demo.svg.getScreenCTM(), s = ctm && ctm.a > 0 ? ctm.a : 1, sc = 1 / (V.k * s); // pins keep the same size on screen, as on Google Maps
      [].forEach.call(Demo.jm.childNodes, function (g) { if (g._p) g.setAttribute('transform', 'translate(' + g._p.x + ' ' + g._p.y + ') scale(' + sc + ')'); });
      [].slice.call(Demo.pinsG.childNodes).forEach(function (g) { // copy: the selected pin is moved to the top while looping
        if (!g._p) return;
        g.setAttribute('transform', 'translate(' + g._p.x + ' ' + g._p.y + ') scale(' + sc + ')');
        if (g._k === 'pin') {
          var sel = g.getAttribute('data-pin') === selId;
          g.querySelector('.rd').style.display = sel ? 'none' : ''; g.querySelector('.pn').style.display = sel ? '' : 'none';
          var t = g.querySelector('.pl'); t.setAttribute('y', sel ? 16 : 30); t.setAttribute('fill', sel ? '#0d652d' : '#137333');
          if (sel) g.parentNode.appendChild(g);
        }
      });
      var boxes = [], ctm2 = Demo.svg.getScreenCTM(), sc2 = ctm2 && ctm2.a > 0 ? ctm2.a : 1;
      [].slice.call(Demo.pinsG.childNodes).reverse().forEach(function (g) { // selected pin is last, so it wins
        var t = g._k === 'pin' && g.querySelector('.pl'); if (!t) return;
        var x = (g._p.x * V.k + V.x) * sc2, y = (g._p.y * V.k + V.y) * sc2, w = t.textContent.length * 7 + 8;
        var bx = { x1: x - w / 2, x2: x + w / 2, y1: y + 6, y2: y + 26 };
        var hit = boxes.some(function (o) { return bx.x1 < o.x2 && bx.x2 > o.x1 && bx.y1 < o.y2 && bx.y2 > o.y1; });
        t.style.display = hit ? 'none' : ''; if (!hit) boxes.push(bx);
      });
    },
    // visible world rectangle (in projected units)
    view: function () {
      var r = el.getBoundingClientRect(), ctm = Demo.svg.getScreenCTM().inverse(), V = Demo.V;
      function w(x, y) { var p = Demo.svg.createSVGPoint(); p.x = x; p.y = y; p = p.matrixTransform(ctm); return { x: (p.x - V.x) / V.k, y: (p.y - V.y) / V.k }; }
      var a = w(r.left, r.top), b = w(r.right, r.bottom - bottomPad);
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    },
    focus: function (lat, lng, k) {
      var p = Demo.proj(lat, lng), V = Demo.V, v;
      V.k = k || Math.max(V.k, 25);
      // centre the point in the area above the sheet
      var r = el.getBoundingClientRect(), ctm = Demo.svg.getScreenCTM().inverse(), c = Demo.svg.createSVGPoint();
      c.x = r.left + r.width / 2; c.y = r.top + (r.height - bottomPad) / 2; c = c.matrixTransform(ctm);
      V.x = c.x - V.k * p.x; V.y = c.y - V.k * p.y; Demo.apply();
    },
    select: function (id, pan) { var m = list.filter(function (x) { return x.id === id; })[0]; if (m && pan) Demo.focus(m.lat, m.lng); else Demo.apply(); },
    showUser: function (lat, lng, noPan) {
      if (!Demo.B) return;
      var old = Demo.pinsG.querySelector('[data-me]'); if (old) old.parentNode.removeChild(old);
      var q = Demo.proj(lat, lng), g = mk('g', { 'data-me': '1' }, Demo.pinsG); g._p = q; g._k = 'me';
      mk('circle', { r: 16, fill: 'rgba(26,115,232,.18)' }, g); mk('circle', { r: 7, fill: '#1a73e8', stroke: '#fff', 'stroke-width': 3 }, g);
      if (!noPan) Demo.focus(lat, lng); else Demo.apply();
    },
    visible: function (l) {
      if (!Demo.B) return l; var v = Demo.view();
      return l.filter(function (m) { var p = Demo.proj(m.lat, m.lng); return p.x >= v.x1 && p.x <= v.x2 && p.y >= v.y1 && p.y <= v.y2; });
    },
    fit: function (l) {
      if (!Demo.B) return;
      if (l.length === 1) { Demo.focus(l[0].lat, l[0].lng, 30); return; }
      var ps = l.map(function (m) { return Demo.proj(m.lat, m.lng); });
      var x1 = Math.min.apply(0, ps.map(function (p) { return p.x; })), x2 = Math.max.apply(0, ps.map(function (p) { return p.x; }));
      var y1 = Math.min.apply(0, ps.map(function (p) { return p.y; })), y2 = Math.max.apply(0, ps.map(function (p) { return p.y; }));
      var v = Demo.view(), vw = (v.x2 - v.x1) * Demo.V.k, vh = (v.y2 - v.y1) * Demo.V.k;
      var k = Math.max(0.002, Math.min(40, Math.min(vw * 0.75 / Math.max(60, x2 - x1), vh * 0.6 / Math.max(60, y2 - y1))));
      var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
      var B = Demo.B, lat = B.n - cy / 700 * (B.n - B.s), lng = B.w + cx / 1000 * (B.e - B.w);
      Demo.focus(lat, lng, k);
    },
    setLayer: function () { return false; },
    setJourney: function (j) {
      [Demo.jg, Demo.jm].forEach(function (g) { while (g.firstChild) g.removeChild(g.firstChild); });
      if (!j) { Demo.apply(); return; }
      if (!Demo.B) { var all = [].concat.apply([], j.routes.map(function (r) { return r.path; })); Demo.B = { n: Math.max.apply(0, all.map(function (p) { return p.lat; })), s: Math.min.apply(0, all.map(function (p) { return p.lat; })), e: Math.max.apply(0, all.map(function (p) { return p.lng; })), w: Math.min.apply(0, all.map(function (p) { return p.lng; })) }; }
      function pts(path) { return path.map(function (p) { var q = Demo.proj(p.lat, p.lng); return q.x.toFixed(1) + ',' + q.y.toFixed(1); }).join(' '); }
      var base = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
      function line(path, a) { return mk('polyline', Object.assign({ points: pts(path) }, base, a), Demo.jg); }
      j.routes.forEach(function (r, i) {
        if (i === j.sel) return;
        line(r.path, { stroke: '#9aa0a6', 'stroke-width': 6 });
        line(r.path, { stroke: 'transparent', 'stroke-width': 22, 'data-jroute': i, style: 'cursor:pointer;pointer-events:stroke' });
      });
      var s = j.routes[j.sel];
      if (s) line(s.path, { stroke: '#fff', 'stroke-width': 10 });
      j.segments.forEach(function (g) { line(g.path, { stroke: g.color, 'stroke-width': 6 }); });
      (j.labels || []).forEach(function (l) {
        var q = Demo.proj(l.lat, l.lng), g = mk('g', {}, Demo.jm); g._p = q;
        var t = mk('text', { x: 0, y: -14, 'text-anchor': 'middle', 'font-size': 12, fill: '#5f6368', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'Google Sans,Roboto,Arial' }, g); t.textContent = l.text;
      });
      j.marks.forEach(function (k) {
        var q = Demo.proj(k.lat, k.lng), g = mk('g', { 'data-jmark': k.id, style: 'cursor:pointer' }, Demo.jm); g._p = q;
        mk('circle', { r: 12, fill: k.est ? '#fff' : k.color, stroke: k.stopNo ? '#202124' : (k.est ? k.color : '#fff'), 'stroke-width': k.stopNo ? 3.5 : 2.5 }, g);
        var t = mk('text', { x: 0, y: 4.5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: k.est ? k.color : '#fff', 'font-family': 'Google Sans,Roboto,Arial' }, g); t.textContent = k.stopNo || k.letter;
      });
      if (j.origin) { var o = Demo.proj(j.origin.lat, j.origin.lng), og = mk('g', {}, Demo.jm); og._p = o; mk('circle', { r: 8, fill: '#fff', stroke: '#202124', 'stroke-width': 4 }, og); }
      if (j.dest) { var d = Demo.proj(j.dest.lat, j.dest.lng), dg = mk('g', {}, Demo.jm); dg._p = d; mk('path', { d: 'M0 0 C-11 -14 -17 -24 -17 -32 a17 17 0 1 1 34 0 C17 -24 11 -14 0 0z', fill: '#ea4335', stroke: '#b31412' }, dg); mk('circle', { cx: 0, cy: -31, r: 6, fill: '#fff' }, dg); }
      Demo.apply();
    },
    zoomAt: function (f, px, py) { var V = Demo.V, nk = Math.max(0.002, Math.min(80, V.k * f)); f = nk / V.k; V.x = px - (px - V.x) * f; V.y = py - (py - V.y) * f; V.k = nk; Demo.apply(); },
    events: function () {
      var svg = Demo.svg, drag = null, moved = false, pts = {}, pinch = null;
      function pt(cx, cy) { var p = svg.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(svg.getScreenCTM().inverse()); }
      svg.addEventListener('pointerdown', function (e) {
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(pts);
        if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: Demo.V.k }; drag = null; moved = true; return; }
        drag = { x: e.clientX, y: e.clientY, vx: Demo.V.x, vy: Demo.V.y }; moved = false;
      });
      window.addEventListener('pointermove', function (e) {
        if (pts[e.pointerId]) pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(pts);
        if (pinch && ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), c = pt((a.x + b.x) / 2, (a.y + b.y) / 2); Demo.zoomAt(pinch.k * d / pinch.d / Demo.V.k, c.x, c.y); return; }
        if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (!moved) return;
        var s = svg.getScreenCTM().a; Demo.V.x = drag.vx + dx / s; Demo.V.y = drag.vy + dy / s; Demo.apply();
      });
      function up(e) {
        delete pts[e.pointerId];
        if (pinch) { if (Object.keys(pts).length < 2) { pinch = null; if (cb.onMove) cb.onMove(); } return; }
        var was = moved, started = !!drag; drag = null; moved = false; if (!started) return;
        if (was) { if (cb.onMove) cb.onMove(); return; }
        var jr = e.target.closest && e.target.closest('[data-jroute],[data-jmark]');
        if (jr && svg.contains(jr)) { if (jr.hasAttribute('data-jroute')) { if (cb.onJRoute) cb.onJRoute(+jr.getAttribute('data-jroute')); } else if (cb.onJMark) cb.onJMark(jr.getAttribute('data-jmark')); return; }
        var t = e.target.closest && e.target.closest('[data-pin],[data-place]');
        if (t && svg.contains(t)) {
          if (t.hasAttribute('data-pin')) cb.onSelect(t.getAttribute('data-pin'));
          else { var p = (window.MF_DEMO_PLACES || []).filter(function (x) { return x.place_id === t.getAttribute('data-place'); })[0]; if (p) cb.onPlace(p); }
        } else if (cb.onBlank) cb.onBlank();
      }
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      svg.addEventListener('wheel', function (e) { e.preventDefault(); var p = pt(e.clientX, e.clientY); Demo.zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y); clearTimeout(Demo._wt); Demo._wt = setTimeout(function () { if (cb.onMove) cb.onMove(); }, 300); }, { passive: false });
      var z = document.createElement('div'); z.className = 'zoom';
      z.innerHTML = '<button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button>';
      z.children[0].onclick = function () { Demo.zoomAt(1.4, 500, 350); }; z.children[1].onclick = function () { Demo.zoomAt(1 / 1.4, 500, 350); };
      el.appendChild(z);
    }
  };

  window.MF_MAP = API;
})();
