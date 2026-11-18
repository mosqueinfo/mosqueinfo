// Cloudflare Pages Function: /api/gmaps?u=<Google Maps link>
// A shared Google Maps link is usually a short link (maps.app.goo.gl/...). The browser can't follow it
// (Google doesn't allow that from other sites), so we follow it here and return where it points:
//   { lat, lng, name, address }   (any of them can be missing)
// Only Google's own addresses (https, default port) are followed, so this can't be used to fetch anything else.

// Google's own domains only: google.com, google.<cc> or google.co(m).<cc> (e.g. google.co.in, google.com.sa).
// The suffix must end the host, so look-alikes such as google.ab.io or maps.google.xy.com are refused.
const OK_HOST = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|(www\.|maps\.|consent\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2}))$/i;
// https only, default port, no user:password@ part
function okUrl(u) { return u.protocol === 'https:' && !u.port && !u.username && !u.password && OK_HOST.test(u.hostname); }
const MAX_BODY = 400000;
// read at most MAX_BODY bytes of a page, then stop (a huge or endless reply can't tie the function up)
async function readCapped(r) {
  if (!r.body) return '';
  const rd = r.body.getReader(), dec = new TextDecoder(); let out = '', n = 0;
  while (n < MAX_BODY) { const { done, value } = await rd.read(); if (done) break; n += value.length; out += dec.decode(value, { stream: true }); }
  try { await rd.cancel(); } catch (e) { /* already closed */ }
  return out.slice(0, MAX_BODY);
}

function parse(u) {
  const o = {};
  let s = String(u);
  try { s = decodeURIComponent(s); } catch (e) { /* keep as is */ }
  const c = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|ll|destination|daddr|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (c) { o.lat = +c[1]; o.lng = +c[2]; }
  const p = s.match(/\/maps\/place\/([^\/@?]+)/), q = s.match(/[?&](?:q|query)=([^&]+)/);
  const raw = (p ? p[1] : (q ? q[1] : '')).replace(/\+/g, ' ').trim();
  if (raw && !/^-?\d+(\.\d+)?,/.test(raw)) {
    const parts = raw.split(',').map(x => x.trim()).filter(Boolean);
    o.name = parts[0];
    if (parts.length > 1) o.address = parts.slice(1).join(', ');
  }
  return o;
}

function json(o, status) {
  return new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': status && status !== 200 ? 'no-store' : 'public, max-age=86400' } });
}

export async function onRequestGet(ctx) {
  const input = new URL(ctx.request.url).searchParams.get('u') || '';
  let url;
  try { url = new URL(input); } catch (e) { return json({ error: 'bad link' }, 400); }
  if (url.protocol === 'http:' && OK_HOST.test(url.hostname)) url.protocol = 'https:'; // old http links still work
  if (!okUrl(url)) return json({ error: 'not a Google Maps link' }, 400);

  const headers = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36', 'Accept-Language': 'en-IN,en;q=0.8' };
  let out = parse(url.href);
  try {
    // follow the redirects one at a time, staying on Google
    for (let i = 0; i < 6; i++) {
      const r = await fetch(url.href, { redirect: 'manual', headers });
      const loc = r.headers.get('Location');
      if (r.status >= 300 && r.status < 400 && loc) {
        const next = new URL(loc, url);
        if (!okUrl(next)) break;
        if (/^consent\./i.test(next.hostname) && next.searchParams.get('continue')) { // cookie page: the real address is inside it
          const cont = new URL(next.searchParams.get('continue'));
          if (!okUrl(cont)) break;
          url = cont;
        } else url = next;
        out = Object.assign({}, filled(out), filled(parse(url.href)));
        if (out.lat != null && out.name) break;
        continue;
      }
      // the end of the chain: if the address had no location, read it from the page
      if (out.lat == null || !out.name) {
        const html = await readCapped(r);
        const c = html.match(/center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/) || html.match(/\[null,null,(-?\d+\.\d{4,}),(-?\d+\.\d{4,})\]/);
        if (c && out.lat == null) { out.lat = +c[1]; out.lng = +c[2]; }
        const t = html.match(/<meta\s+content="([^"]+)"\s+(?:property|itemprop)="(?:og:title|name)"/i) || html.match(/<meta\s+(?:property|itemprop)="(?:og:title|name)"\s+content="([^"]+)"/i);
        if (t && !out.name) {
          const parts = t[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').split(' · ');
          if (!/^google maps$/i.test(parts[0])) { out.name = parts[0].trim(); if (parts[1] && !out.address) out.address = parts[1].trim(); }
        }
      }
      break;
    }
  } catch (e) { /* return whatever we have */ }
  if (out.lat == null && !out.name) return json({ error: 'not found' }, 404);
  return json(out);
}

function filled(o) { const r = {}; Object.keys(o).forEach(k => { if (o[k] != null && o[k] !== '') r[k] = o[k]; }); return r; }
