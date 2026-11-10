-- Mosque Info phase 7: 4-digit email sign-in codes.
-- Run after phases 1-6. Only the email-code edge function (service role) reads or writes this table.
create table if not exists public.login_codes (
  email      text primary key,
  code_hash  text not null,
  expires_at timestamptz not null,
  attempts   int not null default 0,
  sends      int not null default 1,
  window_start timestamptz not null default now(),
  sent_at    timestamptz not null default now()
);
alter table public.login_codes enable row level security;
-- No policies on purpose: the browser can never read codes. The edge function uses the service role.
revoke all on public.login_codes from anon, authenticated;

-- Clear out old rows once a day (pg_cron is already on from phase 3).
select cron.schedule('mf-clear-login-codes', '17 3 * * *', $$delete from public.login_codes where expires_at < now() - interval '1 day'$$)
where not exists (select 1 from cron.job where jobname = 'mf-clear-login-codes');
