// Mosque Info: 4-digit email sign-in codes.
// POST {action:'send', email}            -> emails a 4-digit code (valid 10 minutes)
// POST {action:'verify', email, code}    -> {token_hash}; the app exchanges it for a session with auth.verifyOtp
// Guards: 1 code per 60 s per email, 5 codes per hour per email, 5 wrong tries per code (then it is void).
// Deploy with "Verify JWT" OFF (people call it before they are signed in).
// Secrets used: ZEPTO_TOKEN (+ optional ZEPTO_API) or BREVO_API_KEY, MAIL_FROM, MAIL_FROM_NAME, optional SITE_URL, CODE_PEPPER (any long random text).
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const SITE = (Deno.env.get('SITE_URL') ?? 'https://mosqueinfo.zeoez.io').replace(/\/$/, '');
const PEPPER = Deno.env.get('CODE_PEPPER') ?? Deno.env.get('CRON_SECRET') ?? '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function sha(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
}
function code4() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 10000).padStart(4, '0'); }
const okEmail = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e);

async function sendMail(to: string, code: string) {
  const zepto = Deno.env.get('ZEPTO_TOKEN'), key = Deno.env.get('BREVO_API_KEY'), from = Deno.env.get('MAIL_FROM');
  if (!(zepto || key) || !from) throw new Error('mail_not_set');
  const name = Deno.env.get('MAIL_FROM_NAME') ?? 'Mosque Info';
  const subject = `${code} is your Mosque Info sign-in code`;
  const digits = code.split('').map((d) => `<td style="width:52px;height:62px;background:#e6f4ea;border:1px solid #b7dfc2;border-radius:12px;font-size:32px;font-weight:700;color:#0d5c2a;text-align:center;font-family:'Roboto Mono',Consolas,monospace">${d}</td><td style="width:10px"></td>`).join('');
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fc;padding:24px 12px;font-family:Roboto,Arial,sans-serif"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#137333;padding:18px 24px;color:#fff;font-size:20px;font-weight:700;letter-spacing:1px"><img src="${SITE}/icons/icon-192.png" width="36" height="36" alt="" style="vertical-align:middle;border-radius:9px;border:2px solid #fff;margin-right:10px">MOSQUE INFO</td></tr>
<tr><td style="padding:26px 24px 6px;color:#1f1f1f"><p style="margin:0 0 6px;font-size:18px;font-weight:600">Your sign-in code</p><p style="margin:0;font-size:15px;line-height:1.5;color:#444746">Enter this code in Mosque Info to sign in as ${to}.</p></td></tr>
<tr><td align="center" style="padding:20px 24px 6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table><p style="margin:12px 0 0;font-size:13px;color:#5f6368">The code expires in 10 minutes.</p></td></tr>
<tr><td style="padding:16px 24px 20px;font-size:13px;line-height:1.5;color:#5f6368;border-top:1px solid #eef0f3;margin-top:14px">Didn't ask for this? Ignore this email; nobody can sign in without the code.</td></tr>
<tr><td style="padding:12px 24px 18px;font-size:12px;color:#80868b;background:#fafafa">Developed by <img src="${SITE}/icons/zeoez.png" height="14" alt="zeoez" style="vertical-align:-2px"> · support@zeoez.io · WhatsApp 98866 94940</td></tr>
</table></td></tr></table>`;
  const text = `Your Mosque Info sign-in code is ${code}. It expires in 10 minutes.`;
  if (zepto) {
    const r = await fetch(Deno.env.get('ZEPTO_API') ?? 'https://cpaas.zoho.in/v1.1/email', {
      method: 'POST',
      headers: { Authorization: /^zoho-enczapikey/i.test(zepto) ? zepto : `Zoho-enczapikey ${zepto}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ from: { address: from, name }, to: [{ email_address: { address: to } }], subject, htmlbody: html, textbody: text }),
    });
    if (!r.ok) { console.error('zepto', r.status, await r.text()); throw new Error('mail_failed'); }
    return;
  }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': key!, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { email: from, name }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
  });
  if (!r.ok) { console.error('brevo', r.status, await r.text()); throw new Error('mail_failed'); }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let body: { action?: string; email?: string; code?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!okEmail(email)) return json({ error: 'bad_email' }, 400);
  const now = Date.now();
  const { data: row } = await db.from('login_codes').select('*').eq('email', email).maybeSingle();

  if (body.action === 'send') {
    if (row && now - Date.parse(row.sent_at) < 60_000) return json({ error: 'wait', seconds: Math.ceil((60_000 - (now - Date.parse(row.sent_at))) / 1000) }, 429);
    const fresh = !row || now - Date.parse(row.window_start) > 3_600_000;
    const sends = fresh ? 1 : row.sends + 1;
    if (sends > 5) return json({ error: 'too_many' }, 429);
    const code = code4();
    const rec = { email, code_hash: await sha(`${email}:${code}:${PEPPER}`), expires_at: new Date(now + 600_000).toISOString(), attempts: 0, sends, window_start: fresh ? new Date(now).toISOString() : row.window_start, sent_at: new Date(now).toISOString() };
    const up = await db.from('login_codes').upsert(rec);
    if (up.error) { console.error(up.error); return json({ error: 'server' }, 500); }
    try { await sendMail(email, code); } catch (e) { return json({ error: (e as Error).message }, 502); }
    return json({ ok: true });
  }

  if (body.action === 'verify') {
    const code = String(body.code ?? '').replace(/\D/g, '');
    if (!row || Date.parse(row.expires_at) < now || row.attempts >= 5) return json({ error: 'expired' }, 400);
    if (code.length !== 4 || (await sha(`${email}:${code}:${PEPPER}`)) !== row.code_hash) {
      await db.from('login_codes').update({ attempts: row.attempts + 1 }).eq('email', email);
      return json({ error: 'wrong_code', left: Math.max(0, 4 - row.attempts) }, 400);
    }
    await db.from('login_codes').delete().eq('email', email);
    // Make sure the account exists (first sign-in creates it), then mint a one-time login token without sending any email.
    const cu = await db.auth.admin.createUser({ email, email_confirm: true });
    if (cu.error && !/already|registered|exists/i.test(cu.error.message)) { console.error(cu.error); return json({ error: 'server' }, 500); }
    const gl = await db.auth.admin.generateLink({ type: 'magiclink', email });
    if (gl.error || !gl.data?.properties?.hashed_token) { console.error(gl.error); return json({ error: 'server' }, 500); }
    return json({ token_hash: gl.data.properties.hashed_token });
  }
  return json({ error: 'bad_action' }, 400);
});
