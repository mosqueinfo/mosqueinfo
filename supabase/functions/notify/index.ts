// Supabase Edge Function: sends notifications through Firebase Cloud Messaging (FCM). Run every 5 minutes by pg_cron.
//  1. Queued updates (time changes, events, announcements) -> followers of that mosque
//  2. Jamat reminders ("Isha jamat in 15 min") for followers who asked for them
//  3. Trip check-ins ("Back on the road after Dhuhr? Update your trip") after each planned stop
//
// Secrets: FIREBASE_SERVICE_ACCOUNT (the whole service-account JSON), CRON_SECRET, SITE_URL
// Deploy:  supabase functions deploy notify --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const SA = JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT') ?? '{}');
const SITE = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '');
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const NAMES: Record<string, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', jumuah: 'Jumuah' };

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
  if (!tokens.length) return 0;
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
function localNow(tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute, fri: p.weekday === 'Fri' };
}
function hm12(hm: string) { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; }

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 });
  const out = { queued: 0, reminders: 0, trips: 0 };

  // housekeeping: the privacy policy promises timetable-photo request addresses are kept at most 30 days
  await db.from('ocr_calls').delete().lt('created_at', new Date(Date.now() - 30 * 86400_000).toISOString());

  // 1. queued updates
  const { data: q } = await db.from('notify_queue').select('*, mosques(slug)').is('sent_at', null).order('created_at').limit(50);
  for (const n of q ?? []) {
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
