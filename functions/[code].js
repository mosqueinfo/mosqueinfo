// Cloudflare Pages Function for one-segment addresses:
//   /tv      -> the app, which asks the TV for a masjid code
//   /K7M2QX  -> the app opened on that masjid, with a link preview (WhatsApp, Telegram, etc.)
// Everything else (files like /app.js) is passed straight through.
const PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'];
const NAMES = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', jumuah: 'Jumuah' };

function t12(v) { if (!v) return ''; const [h, m] = String(v).slice(0, 5).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); }
function esc(s) { return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function today() { return new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); } // India date

async function supabaseKeys(ctx) { // read the public URL and key from the site's own config.js
  const r = await ctx.env.ASSETS.fetch(new URL('/config.js', ctx.request.url));
  const txt = await r.text();
  const url = (txt.match(/SUPABASE_URL\s*:\s*'([^']+)'/) || [])[1], key = (txt.match(/SUPABASE_ANON_KEY\s*:\s*'([^']+)'/) || [])[1];
  return url && key ? { url, key } : null;
}

export async function onRequest(ctx) {
  const seg = String(ctx.params.code || '');
  const isTv = /^tv$/i.test(seg), isCode = /^[A-Za-z0-9]{6}$/.test(seg);
  if (!isTv && !isCode) return ctx.next();
  const page = await ctx.env.ASSETS.fetch(new URL('/', ctx.request.url));
  if (isTv) return new Response(page.body, { status: 200, headers: page.headers });

  const code = seg.toUpperCase(), origin = new URL(ctx.request.url).origin;
  let m = null, times = [];
  try {
    const k = await supabaseKeys(ctx);
    if (k) {
      const h = { apikey: k.key, Authorization: 'Bearer ' + k.key };
      const r = await fetch(`${k.url}/rest/v1/mosques?code=eq.${code}&status=eq.verified&select=id,slug,name_en,area_en&limit=1`, { headers: h });
      m = (await r.json())[0] || null;
      if (m) {
        const tr = await fetch(`${k.url}/rest/v1/prayer_times?mosque_id=eq.${m.id}&shift=eq.1&effective_from=lte.${today()}&select=prayer,jamat,effective_from&order=effective_from.desc`, { headers: h });
        const rows = await tr.json(), seen = {};
        (Array.isArray(rows) ? rows : []).forEach(x => { if (!seen[x.prayer]) seen[x.prayer] = x; });
        times = PR.filter(p => seen[p]).map(p => NAMES[p] + ' ' + t12(seen[p].jamat));
      }
    }
  } catch (e) { /* no preview, the app still opens */ }
  if (!m) return new Response(page.body, { status: 200, headers: page.headers });

  const title = `${m.name_en}${m.area_en ? ' · ' + m.area_en : ''} – namaz times`;
  const desc = times.length ? 'Jamat today: ' + times.join(' · ') + '. Live times, reminders and announcements on Mosque Info.' : 'Namaz and jamat times, reminders and announcements on Mosque Info.';
  const img = `${origin}/icons/og-card.png`, url = `${origin}/${code}`;
  const tags = `<meta property="og:type" content="website"><meta property="og:site_name" content="Mosque Info">` +
    `<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">` +
    `<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` +
    `<meta name="twitter:card" content="summary_large_image"><meta name="description" content="${esc(desc)}">`;
  const res = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title); } })
    .on('meta[property^="og:"], meta[name="twitter:card"], meta[name="description"]', { element(el) { el.remove(); } })
    .on('head', { element(el) { el.append(tags, { html: true }); } })
    .transform(new Response(page.body, { status: 200, headers: page.headers }));
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'public, max-age=300');
  return out;
}
