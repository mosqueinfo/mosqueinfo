// Supabase Edge Function: read a mosque prayer timetable from a photo.
// Handles analog clock boards, digital displays, printed sheets and handwritten boards.
//
// Uses Google Gemini (key from aistudio.google.com).
// Deploy:  supabase secrets set GEMINI_API_KEY=AIza...
//          supabase functions deploy read-timetable --no-verify-jwt
// Optional secrets: OCR_MODEL (default gemini-flash-latest, or pin e.g. a specific gemini-x.y-flash),
//                   OCR_HOURLY_PER_IP (20), OCR_DAILY_TOTAL (500)
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const MODEL = Deno.env.get('OCR_MODEL') ?? 'gemini-flash-latest';
const PER_IP = Number(Deno.env.get('OCR_HOURLY_PER_IP') ?? 20);
const PER_DAY = Number(Deno.env.get('OCR_DAILY_TOTAL') ?? 500);
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah'] as const;
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// Gemini response schema (OpenAPI subset)
const slot = {
  type: 'OBJECT',
  properties: {
    azan: { type: 'STRING', description: 'Azan time as HH:MM in 24-hour time, or "" if not shown or unreadable' },
    jamat: { type: 'STRING', description: 'Jamat (iqamah) time as HH:MM in 24-hour time, or "" if not shown or unreadable' },
  },
  required: ['azan', 'jamat'],
};
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    is_timetable: { type: 'BOOLEAN', description: 'false if the photo does not show a prayer timetable' },
    board_type: { type: 'STRING', enum: ['analog_clocks', 'digital', 'printed', 'handwritten', 'other'] },
    confidence: { type: 'STRING', enum: ['high', 'medium', 'low'] },
    times: { type: 'OBJECT', properties: Object.fromEntries(PRAYERS.map((p) => [p, slot])), required: [...PRAYERS] },
    notes: { type: 'STRING', description: 'Short note about anything unclear, in plain English' },
  },
  required: ['is_timetable', 'board_type', 'confidence', 'times', 'notes'],
};
const PROMPT = `This photo was taken inside a mosque. It may show the mosque's prayer timetable: a board of analog clock faces
(one clock per prayer, sometimes a second row for azan), a digital display, a printed sheet, or a handwritten board.
Labels may be in English, Urdu, Arabic, Hindi or a regional Indian language, for example:
Fajr / فجر, Zuhr or Dhuhr / ظہر, Asr / عصر, Maghrib / مغرب, Isha / عشاء, Jumuah or Juma / جمعہ.

Read the time shown for each prayer.
- Analog clocks: read the hour hand and the minute hand carefully; the short hand is the hour.
- Convert every time to 24-hour HH:MM using the order of prayers: Fajr is early morning, Dhuhr around midday,
  Asr in the afternoon, Maghrib at sunset, Isha in the evening, Jumuah around midday on Friday.
- If only one time is shown for a prayer it is normally the jamat time: put it in "jamat" and leave "azan" as "".
  Use "azan" only when the board labels a time as azan or adhan.
- Use "" for anything you cannot read clearly. Do not invent times.
- Set is_timetable to false if this is not a prayer timetable.
Reply only with the JSON described by the schema.`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
function clean(v: unknown) {
  const s = String(v ?? '').trim().replace('.', ':');
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return '';
  const out = m[1].padStart(2, '0') + ':' + m[2];
  return HM.test(out) ? out : '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try {
    const { image, media_type, mosque_id } = await req.json();
    if (typeof image !== 'string' || image.length < 1000) return json({ error: 'No image' }, 400);
    if (image.length > 6_000_000) return json({ error: 'Image too large' }, 413);
    const mt = ['image/jpeg', 'image/png', 'image/webp'].includes(media_type) ? media_type : 'image/jpeg';

    // simple abuse protection: per-IP hourly limit and a global daily cap
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
    const hourAgo = new Date(Date.now() - 3600_000).toISOString(), dayAgo = new Date(Date.now() - 86400_000).toISOString();
    const [{ count: mine }, { count: all }] = await Promise.all([
      db.from('ocr_calls').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', hourAgo),
      db.from('ocr_calls').select('id', { count: 'exact', head: true }).gte('created_at', dayAgo),
    ]);
    if ((mine ?? 0) >= PER_IP || (all ?? 0) >= PER_DAY) return json({ error: 'Too many requests. Please try again later.' }, 429);
    await db.from('ocr_calls').insert({ ip, mosque_id: mosque_id ?? null });

    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')!, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [
          { inline_data: { mime_type: mt, data: image } },
          { text: PROMPT },
        ] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0, maxOutputTokens: 2048 },
      }),
    });
    if (!r.ok) { console.error('AI error', r.status, await r.text()); return json({ error: 'Could not read the photo right now.' }, 502); }
    const data = await r.json();
    const txt = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
    let out: any;
    try { out = JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim()); } catch { console.error('Bad AI reply', txt.slice(0, 300)); return json({ error: 'Could not read the photo.' }, 502); }

    const times: Record<string, { azan: string; jamat: string }> = {};
    for (const p of PRAYERS) times[p] = { azan: clean(out.times?.[p]?.azan), jamat: clean(out.times?.[p]?.jamat) };
    // sanity check: daily jamat times should increase through the day
    const seq = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p) => times[p].jamat).filter(Boolean);
    const ordered = seq.every((v, i) => i === 0 || v > seq[i - 1]);
    const found = Object.values(times).some((t) => t.azan || t.jamat);
    return json({
      ok: true,
      is_timetable: !!out.is_timetable && found,
      board_type: out.board_type ?? 'other',
      confidence: ordered ? (out.confidence ?? 'low') : 'low',
      notes: String(out.notes ?? '').slice(0, 300) + (ordered ? '' : ' Times are not in the usual order; please check.'),
      times,
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong.' }, 500);
  }
});
