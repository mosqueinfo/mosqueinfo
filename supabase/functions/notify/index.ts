// Supabase Edge Function: sends notifications through Firebase Cloud Messaging (FCM). Run every 5 minutes by pg_cron.
//  1. Queued updates (time changes, events, announcements) -> followers of that mosque
//  2. Jamat reminders ("Isha jamat in 15 min") for followers who asked for them
//  3. Trip check-ins ("Back on the road after Dhuhr? Update your trip") after each planned stop
//  Also: "new mosque to approve" to super admins, and "your mosque is approved" (push + email) to the person who added it.
//
// Secrets: FIREBASE_SERVICE_ACCOUNT (the whole service-account JSON), CRON_SECRET, SITE_URL
// Email (optional) through an HTTPS API, since Edge Functions can't use SMTP ports. Either:
//   Zoho CPaaS (ZeptoMail): ZEPTO_TOKEN (the agent's send mail token), ZEPTO_API (default https://cpaas.zoho.in/v1.1/email
//   for Zoho India; use https://cpaas.zoho.com/v1.1/email for other regions), or
//   Brevo: BREVO_API_KEY.
//   Both need MAIL_FROM (a sender address the service has verified) and optionally MAIL_FROM_NAME (default "Mosque Info").
// Deploy:  supabase functions deploy notify --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as adhan from 'npm:adhan@4.4.3';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const SA = JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT') ?? '{}');
const SITE = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '');
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const NAMES: Record<string, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', jumuah: 'Jumah' };

// ---- Google OAuth token for FCM HTTP v1 (service-account JWT, signed with WebCrypto) ----
let cached: { token: string; exp: number } | null = null;
function b64url(data: ArrayBuffer | string) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = ''; bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function accessToken() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const pem = String(SA.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('FCM auth failed: ' + JSON.stringify(j));
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return cached.token;
}

async function tokensFor(userIds: string[]) {
  if (!userIds.length) return [] as { token: string }[];
  const { data } = await db.from('push_subscriptions').select('token').in('user_id', userIds);
  return data ?? [];
}
// Data-only messages: the app's service worker shows them, so the same payload works on web and in a future Android app.
async function send(tokens: { token: string }[], msg: { title: string; body: string; url: string; tag: string }) {
  if (!tokens.length || !SA.project_id) return 0;
  const at = await accessToken(); let sent = 0;
  for (const { token } of tokens) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${SA.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token, data: msg, webpush: { headers: { Urgency: 'high', TTL: '3600' }, fcm_options: { link: msg.url } }, android: { priority: 'high' } } }),
    });
    if (r.ok) { sent++; continue; }
    const err = await r.text();
    if (r.status === 404 || err.includes('UNREGISTERED') || err.includes('INVALID_ARGUMENT')) await db.from('push_subscriptions').delete().eq('token', token);
    else console.error('FCM error', r.status, err);
  }
  return sent;
}
function localNow(tz: string, at: Date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' })
    .formatToParts(at).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute, fri: p.weekday === 'Fri' };
}
function fmt(min: number) { const x = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; }
function hm12(hm: string) { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; }

// ---- email through Zoho CPaaS (ZeptoMail) or Brevo (skipped when neither is set up) ----
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
async function emailUser(userId: string, subject: string, text: string, url: string) {
  const zepto = Deno.env.get('ZEPTO_TOKEN'), key = Deno.env.get('BREVO_API_KEY'), from = Deno.env.get('MAIL_FROM');
  if (!(zepto || key) || !from) return;
  const { data } = await db.auth.admin.getUserById(userId);
  const to = data?.user?.email; if (!to) return;
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fc;padding:24px 12px;font-family:Roboto,Arial,sans-serif"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#137333;padding:18px 24px;color:#fff;font-size:20px;font-weight:600"><img src="${SITE}/icons/icon-192.png" width="36" height="36" alt="" style="vertical-align:middle;border-radius:9px;border:2px solid #fff;margin-right:10px">Mosque Info</td></tr>
<tr><td style="padding:26px 24px 8px;color:#1f1f1f"><p style="margin:0 0 8px;font-size:18px;font-weight:600">${esc(subject)}</p><p style="margin:0;font-size:15px;line-height:1.55;color:#444746">${esc(text)}</p></td></tr>
<tr><td style="padding:20px 24px 26px"><a href="${url}" style="display:inline-block;background:#137333;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px">Open in Mosque Info</a></td></tr>
<tr><td style="padding:14px 24px 22px;font-size:12.5px;color:#5f6368;border-top:1px solid #eef0f3">You follow this mosque now, so you'll hear when its times change. You can stop that from your Account page.</td></tr>
</table></td></tr></table>`;
  const name = Deno.env.get('MAIL_FROM_NAME') ?? 'Mosque Info';
  if (zepto) {
    const z = await fetch(Deno.env.get('ZEPTO_API') ?? 'https://cpaas.zoho.in/v1.1/email', {
      method: 'POST',
      headers: { Authorization: /^zoho-enczapikey/i.test(zepto) ? zepto : `Zoho-enczapikey ${zepto}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ from: { address: from, name }, to: [{ email_address: { address: to } }], subject, htmlbody: html, textbody: `${text}\n\n${url}` }),
    });
    if (!z.ok) console.error('email error (zepto)', z.status, await z.text());
    return;
  }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { email: from, name }, to: [{ email: to }], subject, htmlContent: html, textContent: `${text}\n\n${url}` }),
  });
  if (!r.ok) console.error('email error', r.status, await r.text());
}

// constant-time string compare (the cron secret must not leak through response timing)
function sameSecret(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? '';
  if (!secret || !sameSecret(req.headers.get('x-cron-secret') ?? '', secret)) return new Response('forbidden', { status: 403 });
  const out = { queued: 0, reminders: 0, trips: 0 };

  // housekeeping: the privacy policy promises timetable-photo request addresses are kept at most 30 days
  await db.from('ocr_calls').delete().lt('created_at', new Date(Date.now() - 30 * 86400_000).toISOString());

  // 1. queued updates
  const { data: q } = await db.from('notify_queue').select('*, mosques(slug)').is('sent_at', null).order('created_at').limit(50);
  for (const n of q ?? []) {
    if (n.user_id) { // for one person only, e.g. "your mosque is approved": push and email
      const url = n.kind === 'checkup' ? `${SITE}/#checkup-${n.mosque_id}` : `${SITE}/m/${n.mosques?.slug ?? ''}`;
      out.queued += await send(await tokensFor([n.user_id]), { title: n.title, body: n.body, url, tag: `${n.kind}-${n.mosque_id}` });
      await emailUser(n.user_id, n.title, n.body, url);
      await db.from('notify_queue').update({ sent_at: new Date().toISOString() }).eq('id', n.id);
      continue;
    }
    if (n.kind === 'janazah') { // followers, and everyone whose My masjid is within 3 km
      const { data: au } = await db.rpc('janazah_audience', { p_mosque: n.mosque_id });
      out.queued += await send(await tokensFor((au ?? []).map((x: { user_id: string }) => x.user_id)), { title: n.title, body: n.body, url: `${SITE}/m/${n.mosques?.slug ?? ''}`, tag: `janazah-${n.id}` });
      await db.from('notify_queue').update({ sent_at: new Date().toISOString() }).eq('id', n.id);
      continue;
    }
    if (n.kind === 'review') { // a user added a mosque: tell the super admins
      const { data: ad } = await db.from('app_admins').select('user_id');
      out.queued += await send(await tokensFor((ad ?? []).map((x) => x.user_id)), { title: n.title, body: n.body, url: `${SITE}/#console-approvals`, tag: `review-${n.mosque_id}` });
      await db.from('notify_queue').update({ sent_at: new Date().toISOString() }).eq('id', n.id);
      continue;
    }
    // Eid times go to every follower who wants either kind of update
    let fq = db.from('follows').select('user_id').eq('mosque_id', n.mosque_id);
    fq = n.kind === 'eid' ? fq.or('notify_times.eq.true,notify_events.eq.true') : fq.eq(n.kind === 'times' ? 'notify_times' : 'notify_events', true);
    const { data: f } = await fq;
    out.queued += await send(await tokensFor((f ?? []).map((x) => x.user_id)), { title: n.title, body: n.body, url: `${SITE}/m/${n.mosques?.slug ?? ''}`, tag: `${n.kind}-${n.mosque_id}` });
    await db.from('notify_queue').update({ sent_at: new Date().toISOString() }).eq('id', n.id);
  }

  // 2. jamat reminders
  const { data: fl } = await db.from('follows').select('user_id, mosque_id, reminders, mosques(name_en, slug, timezone, status)').neq('reminders', '{}');
  const byMosque = new Map<string, NonNullable<typeof fl>>();
  for (const f of fl ?? []) { if (f.mosques?.status !== 'verified') continue; const a = byMosque.get(f.mosque_id) ?? []; a.push(f); byMosque.set(f.mosque_id, a); }
  for (const [mid, list] of byMosque) {
    const { data: t } = await db.from('current_prayer_times').select('prayer, jamat').eq('mosque_id', mid).eq('shift', 1);
    const now = localNow(list[0].mosques!.timezone || 'Asia/Kolkata');
    const jam: Record<string, string> = {}; (t ?? []).forEach((r) => { jam[r.prayer] = String(r.jamat).slice(0, 5); });
    for (const f of list) {
      const lead = Number(f.reminders?.lead ?? 15), want: string[] = f.reminders?.prayers ?? PRAYERS;
      for (const p of want) {
        const key = p === 'dhuhr' && now.fri && jam.jumuah ? 'jumuah' : p, hm = jam[key];
        if (!hm) continue;
        const [h, m] = hm.split(':').map(Number), due = h * 60 + m - lead;
        if (now.min < due || now.min >= due + 6) continue;
        const { error } = await db.from('reminder_log').insert({ user_id: f.user_id, mosque_id: mid, prayer: key, day: now.day });
        if (error) continue; // already reminded today
        out.reminders += await send(await tokensFor([f.user_id]), { title: `${NAMES[key]} jamat in ${lead} min`, body: `${f.mosques!.name_en} · ${hm12(hm)}`, url: `${SITE}/m/${f.mosques!.slug}`, tag: `rem-${mid}-${key}` });
      }
    }
  }

  // 4. monthly times check-up for committees (daytime only, at most every 10 days per mosque)
  const { data: due } = await db.rpc('due_checkups');
  const nudged = new Set<string>();
  for (const d of (due ?? []) as { mosque_id: string; name: string; slug: string; timezone: string; days: number; user_id: string }[]) {
    const now = localNow(d.timezone || 'Asia/Kolkata');
    if (now.min < 10 * 60 || now.min > 19 * 60) continue;
    const body = d.days >= 999 ? `Please check ${d.name}'s namaz times and confirm they are right.` : `${d.name}'s times were last updated ${d.days} days ago. Still right? Tap to confirm or update them.`;
    await db.from('notify_queue').insert({ mosque_id: d.mosque_id, kind: 'checkup', title: 'Are your namaz times still right?', body, user_id: d.user_id });
    nudged.add(d.mosque_id);
  }
  if (nudged.size) await db.from('mosques').update({ checkup_sent_at: new Date().toISOString() }).in('id', [...nudged]);

  // 5. Ramadan: Sehri and Iftar alerts for people who turned them on, at their My masjid's location
  const { data: ra } = await db.rpc('ramadan_alert_users');
  for (const u of (ra ?? []) as { user_id: string; settings: Record<string, any>; mosque_id: string; lat: number; lng: number; timezone: string; name: string; slug: string }[]) {
    const tz = u.timezone || 'Asia/Kolkata', now = localNow(tz);
    let month = '';
    try { month = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: tz, month: 'numeric' }).format(new Date()); } catch { continue; }
    if (month !== '9') continue;
    const m = (adhan.CalculationMethod as any)[u.settings?.method] ? (adhan.CalculationMethod as any)[u.settings.method]() : adhan.CalculationMethod.Karachi();
    const pt = new adhan.PrayerTimes(new adhan.Coordinates(u.lat, u.lng), new Date(now.day + 'T12:00:00'), m);
    const mins = (d: Date) => { const x = localNow(tz, d); return x.min; };
    const fajr = mins(pt.fajr), sunset = mins(pt.maghrib), lead = Number(u.settings?.ramadan?.sehri ?? 0);
    const jobs: [string, number, string, string][] = [];
    if (lead > 0) jobs.push(['sehri', fajr - lead, `Sehri ends in ${lead} min`, `Sehri ends at ${hm12(fmt(fajr))} · ${u.name}`]);
    if (u.settings?.ramadan?.iftar) jobs.push(['iftar', sunset, 'Iftar time', `It's time to open your fast · ${u.name}`]);
    for (const [key, at, title, body] of jobs) {
      if (now.min < at || now.min >= at + 6) continue;
      const { error } = await db.from('reminder_log').insert({ user_id: u.user_id, mosque_id: u.mosque_id, prayer: key, day: now.day });
      if (error) continue;
      out.reminders += await send(await tokensFor([u.user_id]), { title, body, url: `${SITE}/m/${u.slug}`, tag: `${key}-${now.day}` });
    }
  }

  // 3. trip check-ins: ~10 minutes after the planned departure from each stop
  const { data: trips } = await db.from('trips').select('*').eq('active', true);
  for (const tr of trips ?? []) {
    const stops = (tr.stops ?? []) as { name: string; leave_at: string; notified?: boolean }[];
    let changed = false;
    for (const s of stops) {
      const due = new Date(s.leave_at).getTime() + 10 * 60_000;
      if (s.notified || Date.now() < due || Date.now() > due + 3 * 3600_000) continue;
      out.trips += await send(await tokensFor([tr.user_id]), { title: 'Back on the road?', body: `After ${s.name}: tap to update your trip. Arrival times at your next mosques may have changed.`, url: `${SITE}/#trip`, tag: 'trip' });
      s.notified = true; changed = true;
    }
    const lastDue = stops.length ? new Date(stops[stops.length - 1].leave_at).getTime() + 6 * 3600_000 : 0;
    if (changed || Date.now() > lastDue) await db.from('trips').update({ stops, active: Date.now() <= lastDue }).eq('user_id', tr.user_id);
  }
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
});
