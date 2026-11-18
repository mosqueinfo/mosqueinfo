// Offline support: keeps the app shell so the last viewed times still open without network.
importScripts('version.js');
var CACHE = 'mf-shell-' + self.MF_VERSION, EXT = 'mf-ext-1';
// third-party files the app needs offline: Google Fonts (Figtree, Outfit, Noto Naskh Arabic) and the pinned supabase-js
function extOk(u) { return u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com' || (u.hostname === 'cdn.jsdelivr.net' && /\/@supabase\/supabase-js@\d+\.\d+\.\d+/.test(u.pathname)); }
var SHELL = ['./', 'index.html', 'version.js', 'styles.css', 'config.js', 'i18n.js', 'data.js', 'map.js', 'app.js', 'journey.js', 'community.js', 'account.js', 'extras.js', 'volunteer.js', 'donate.js', 'tv.js', 'onboard.js', 'icon.svg', 'fonts/google-sans-400.woff2', 'fonts/google-sans-500.woff2', 'fonts/google-sans-700.woff2', 'manifest.webmanifest', 'moon.js', 'lib/adhan.umd.min.js', 'lib/qrcode.min.js', 'pwa.js', 'ramadan.js', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/badge-96.png', 'icons/zeoez.svg'];
// cache:'reload' skips the browser's HTTP cache, so no file from the last release slips into the new shell
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); })); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== EXT; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method === 'GET' && extOk(u)) { // cache first (these URLs don't change), refreshed in the background
    e.respondWith(caches.open(EXT).then(function (c) { return c.match(e.request).then(function (hit) {
      var net = fetch(e.request).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(e.request, r.clone()); return r; });
      if (hit) { net.catch(function () {}); return hit; } return net;
    }); }));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // never cache Supabase API or Google Maps calls
  if (u.pathname.indexOf('/api/') === 0) return; // our server lookups (Google Maps links) go straight to the network
  // Network first, cache fallback, so updates arrive immediately when online.
  // cache:'no-cache' asks the server every time, so a browser cache (e.g. a 4-hour CDN setting) can't hold back an update.
  e.respondWith(fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(function (r) {
    if (!r || !r.ok) return r;
    // a page reached through a redirect (e.g. /index.html -> /) can't be handed to the browser as is: it refuses it
    // and shows a broken page (this broke the TV preview). Hand over a clean copy instead.
    if (r.redirected && e.request.mode === 'navigate') r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
    // a page is stored once per path, without its query (shared links like /?maps=… would otherwise pile up, and keep the shared text)
    var key = e.request; if (e.request.mode === 'navigate' && u.search) key = u.origin + u.pathname;
    var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); return r;
  }).catch(function () {
    // offline: the saved copy of this file; for any page, the saved app page (works for /tv/CODE too).
    // A missing script, image or data file fails as a network error rather than getting the app page.
    var nav = e.request.mode === 'navigate';
    return caches.match(e.request, { ignoreSearch: nav }).then(function (r) { return r || (nav ? caches.match('./') : null); }).then(function (r) {
      if (r && r.redirected) r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
      return r || Response.error();
    });
  }));
});

// Push notifications via Firebase Cloud Messaging (jamat reminders, time changes, events from followed mosques)
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Mosque Info', body: e.data ? e.data.text() : '' }; }
  if (d.data && !d.title) d = d.data; // Firebase Cloud Messaging data message
  e.waitUntil(self.registration.showNotification(d.title || 'Mosque Info', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: d.tag, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  url = url.replace(/#super$/, '#console-approvals'); // approval alerts open the admin console on Approvals
  var abs = new URL(url, self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var c = cs.filter(function (x) { return x.url.indexOf(self.location.origin) === 0 && 'focus' in x; })[0];
    // an open app is moved to the page in place (navigate() fails for a page this worker does not control)
    if (c) return c.focus().then(function (w) { (w || c).postMessage({ mfnav: abs }); });
    return self.clients.openWindow(abs);
  }));
});
