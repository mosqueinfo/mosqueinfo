-- =====================================================================
-- Mosque Info – phase 3: user accounts, follow & notifications, committee requests, super admin tools
-- Run AFTER mosqueinfo-schema.sql and mosqueinfo-phase2.sql.
-- Then in Authentication > Sign In / Providers: turn ON "Allow new users to sign up", enable Email,
-- and enable Google (see README). Accounts give no admin rights by themselves; rights come only from
-- mosque_admins (committee) and app_admins (super admin).
-- =====================================================================

-- ---------- Profiles (one per signed-in person) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  phone text check (char_length(phone) <= 20),
  settings jsonb not null default '{}'::jsonb,       -- {"asr":"hanafi","method":"Karachi","lead":15,"lang":"en"}
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy profiles_self on public.profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_super on public.profiles for select to authenticated using (public.is_super());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Follow a mosque (updates, events, jamat reminders) ----------
create table public.follows (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  notify_times boolean not null default true,
  notify_events boolean not null default true,
  reminders jsonb not null default '{}'::jsonb,       -- {"lead":15,"prayers":["fajr","isha"]}; empty = no reminders
  created_at timestamptz not null default now(),
  primary key (user_id, mosque_id)
);
create index follows_mosque_idx on public.follows (mosque_id);
alter table public.follows enable row level security;
create policy follows_self on public.follows for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- Firebase Cloud Messaging tokens (one per phone/browser; also usable by a future Android app) ----------
create table public.push_subscriptions (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  platform text not null default 'web' check (platform in ('web','android','ios')),
  created_at timestamptz not null default now()
);
create index push_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy push_self on public.push_subscriptions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- Trips in progress (for "Back on the road? Update your trip" notifications) ----------
create table public.trips (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  stops jsonb not null default '[]'::jsonb,       -- [{"mosque_id": "...", "name": "...", "leave_at": "2026-11-09T07:40:00Z", "notified": false}]
  started_at timestamptz not null default now(),
  active boolean not null default true
);
alter table public.trips enable row level security;
create policy trips_self on public.trips for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- Notification queue: filled automatically, sent by the "notify" edge function ----------
create table public.notify_queue (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  kind text not null check (kind in ('times','event','announcement')),
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notify_queue_unsent_idx on public.notify_queue (sent_at) where sent_at is null;
create index notify_queue_mosque_idx on public.notify_queue (mosque_id, created_at desc);
alter table public.notify_queue enable row level security;
-- followers can read the notifications of mosques they follow (in-app notification list)
create policy notify_read on public.notify_queue for select to authenticated
  using (exists (select 1 from public.follows f where f.mosque_id = notify_queue.mosque_id and f.user_id = (select auth.uid())));

create or replace function public.queue_times_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select distinct n.mosque_id, min(n.effective_from) as eff from new_rows n group by n.mosque_id loop
    insert into public.notify_queue (mosque_id, kind, title, body)
    select r.mosque_id, 'times', m.name_en,
           case when r.eff > (now() at time zone m.timezone)::date
                then 'Namaz times change from ' || to_char(r.eff, 'DD Mon') || '. Tap to see the new times.'
                else 'Namaz times have been updated. Tap to see the new times.' end
    from public.mosques m where m.id = r.mosque_id and m.status = 'verified';
  end loop;
  return null;
end $$;
create trigger prayer_times_notify after insert on public.prayer_times
referencing new table as new_rows for each statement execute function public.queue_times_change();
create trigger prayer_times_notify_upd after update on public.prayer_times
referencing new table as new_rows for each statement execute function public.queue_times_change();

create or replace function public.queue_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notify_queue (mosque_id, kind, title, body)
  select new.mosque_id, 'event', m.name_en, new.title_en || ' · ' || to_char(new.event_date, 'Dy DD Mon') || coalesce(' ' || to_char(new.event_time, 'HH12:MI AM'), '')
  from public.mosques m where m.id = new.mosque_id and m.status = 'verified';
  return new;
end $$;
create trigger events_notify after insert on public.events for each row execute function public.queue_event();

create or replace function public.queue_announcement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notify_queue (mosque_id, kind, title, body)
  select new.mosque_id, 'announcement', m.name_en, left(new.body_en, 180)
  from public.mosques m where m.id = new.mosque_id and m.status = 'verified';
  return new;
end $$;
create trigger announcements_notify after insert on public.announcements for each row execute function public.queue_announcement();

-- jamat reminders already sent (so nobody gets the same reminder twice)
create table public.reminder_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  prayer text not null,
  day date not null,
  primary key (user_id, mosque_id, prayer, day)
);
alter table public.reminder_log enable row level security;   -- service role only

-- ---------- Committee access requests (approved by the super admin) ----------
create table public.committee_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  full_name text not null check (char_length(full_name) between 2 and 80),
  email text not null check (char_length(email) between 5 and 120),
  phone text not null check (phone ~ '^\+?[0-9 ]{8,16}$'),
  role text not null check (char_length(role) between 2 and 60),
  mosque_id uuid references public.mosques(id) on delete set null,   -- an existing mosque, or…
  new_mosque jsonb,                                                   -- …a new one: {"name","area","address","lat","lng","place_id"}
  undertaking boolean not null check (undertaking),                   -- "I will not give false information or misuse the platform"
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  check (mosque_id is not null or new_mosque is not null)
);
create index committee_requests_status_idx on public.committee_requests (status, created_at desc);
alter table public.committee_requests enable row level security;
create policy cr_submit on public.committee_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and undertaking);
create policy cr_read on public.committee_requests for select to authenticated using (user_id = (select auth.uid()) or public.is_super());
create policy cr_decide on public.committee_requests for update to authenticated using (public.is_super()) with check (public.is_super());
create trigger cr_stamp before update on public.committee_requests for each row execute function public.stamp_suggestion();

-- ---------- Super admin helpers ----------
create or replace function public.find_user_by_email(p_email text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return (select id from auth.users where lower(email) = lower(btrim(p_email)) limit 1);
end $$;

create or replace function public.admin_list()
returns table (mosque_id uuid, user_id uuid, email text, display_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return query select a.mosque_id, a.user_id, u.email::text, p.display_name
    from public.mosque_admins a join auth.users u on u.id = a.user_id left join public.profiles p on p.id = a.user_id;
end $$;

revoke execute on function public.find_user_by_email(text) from anon;
revoke execute on function public.admin_list() from anon;

-- ---------- Schedule the notify function every 5 minutes (run after deploying it; see README) ----------
-- create extension if not exists pg_cron; create extension if not exists pg_net;
-- select cron.schedule('masjid-notify', '*/5 * * * *', $$
--   select net.http_post(
--     url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/notify',
--     headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'YOUR_CRON_SECRET'),
--     body := '{}'::jsonb);
-- $$);
