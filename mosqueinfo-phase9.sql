-- Mosque Info phase 9: times check-up, Janazah notices, Ramadan mode.
-- Run after phases 1-8. Safe to run again.

-- ---------- 1. Times check-up ----------
alter table public.mosques add column if not exists times_confirmed_at timestamptz;
alter table public.mosques add column if not exists checkup_sent_at timestamptz;

-- "Yes, our times are still right": counts as a fresh update for visitors
create or replace function public.confirm_times(p_mosque uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_super() or public.is_mosque_admin(p_mosque)) then raise exception 'Not allowed'; end if;
  update public.mosques set times_updated_at = now(), times_confirmed_at = now() where id = p_mosque;
end $$;
revoke all on function public.confirm_times(uuid) from public, anon;
grant execute on function public.confirm_times(uuid) to authenticated;

-- live mosques whose times have not been touched for 25 days, at most one nudge every 10 days (used by the notify function)
create or replace function public.due_checkups()
returns table (mosque_id uuid, name text, slug text, timezone text, days int, user_id uuid)
language sql stable security definer set search_path = '' as $$
  select m.id, m.name_en, m.slug, m.timezone, coalesce(extract(day from now() - m.times_updated_at)::int, 999), a.user_id
  from public.mosques m join public.mosque_admins a on a.mosque_id = m.id
  where m.status = 'verified'
    and (m.times_updated_at is null or m.times_updated_at < now() - interval '25 days')
    and (m.checkup_sent_at is null or m.checkup_sent_at < now() - interval '10 days')
  order by m.times_updated_at nulls first
  limit 60;
$$;
revoke all on function public.due_checkups() from public, anon, authenticated;

-- ---------- 2. Janazah notices ----------
create table if not exists public.janazah (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  on_date date not null,
  after_prayer text check (after_prayer in ('fajr','dhuhr','asr','maghrib','isha','jumuah')),  -- "after Asr", or…
  at_time time,                                                                                 -- …a set time
  deceased text check (char_length(deceased) <= 120),        -- optional, as the family wishes
  burial text check (char_length(burial) <= 160),            -- e.g. "Burial at Hosur Road qabrastan"
  note text check (char_length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (after_prayer is not null or at_time is not null)
);
create index if not exists janazah_date_idx on public.janazah (on_date);
alter table public.janazah enable row level security;
drop policy if exists janazah_read on public.janazah;
create policy janazah_read on public.janazah for select
  using (public.mosque_is_verified(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists janazah_write on public.janazah;
create policy janazah_write on public.janazah for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

alter table public.notify_queue drop constraint if exists notify_queue_kind_check;
alter table public.notify_queue add constraint notify_queue_kind_check
  check (kind in ('times','event','announcement','eid','review','approved','janazah','checkup'));

create or replace function public.queue_janazah()
returns trigger language plpgsql security definer set search_path = '' as $$
declare whenx text;
begin
  whenx := case when new.after_prayer is not null
                then 'after ' || initcap(new.after_prayer) || coalesce(' (' || to_char(new.at_time, 'HH12:MI AM') || ')', '')
                else 'at ' || to_char(new.at_time, 'HH12:MI AM') end;
  insert into public.notify_queue (mosque_id, kind, title, body)
  select new.mosque_id, 'janazah', 'Namaz-e-Janaza · ' || m.name_en,
         coalesce(new.deceased || ' · ', '') ||
         case when new.on_date = (now() at time zone m.timezone)::date then 'Today ' when new.on_date = (now() at time zone m.timezone)::date + 1 then 'Tomorrow ' else to_char(new.on_date, 'Dy DD Mon ') end ||
         whenx || coalesce(' · ' || new.burial, '')
  from public.mosques m where m.id = new.mosque_id and m.status = 'verified';
  return new;
end $$;
drop trigger if exists janazah_notify on public.janazah;
create trigger janazah_notify after insert on public.janazah for each row execute function public.queue_janazah();

-- who hears about a Janazah: the mosque's followers, and everyone whose My masjid is within 3 km of it
create or replace function public.janazah_audience(p_mosque uuid)
returns table (user_id uuid) language sql stable security definer set search_path = '' as $$
  with c as (select lat, lng from public.mosques where id = p_mosque)
  select f.user_id from public.follows f where f.mosque_id = p_mosque
  union
  select p.id from public.profiles p
    join public.mosques h on h.id = public.safe_uuid(p.settings->>'home'), c
  where h.status = 'verified'
    and 6371 * 2 * asin(sqrt(power(sin(radians(h.lat - c.lat) / 2), 2) + cos(radians(c.lat)) * cos(radians(h.lat)) * power(sin(radians(h.lng - c.lng) / 2), 2))) <= 3;
$$;
revoke all on function public.janazah_audience(uuid) from public, anon, authenticated;

-- ---------- 3. Ramadan mode ----------
create table if not exists public.ramadan (
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  hijri_year int not null check (hijri_year between 1440 and 1500),
  taraweeh time,                                              -- start time
  rakats int check (rakats in (8, 12, 20)),
  paras numeric(3,1) check (paras between 0.5 and 10),        -- paras recited per night
  khatm_date date,                                            -- the night the Quran is completed (Gregorian date of that evening)
  itikaf text check (char_length(itikaf) <= 300),             -- registration notice
  nights text check (char_length(nights) <= 400),             -- Laylatul Qadr / odd-night programmes
  note text check (char_length(note) <= 300),
  updated_at timestamptz not null default now(),
  primary key (mosque_id, hijri_year)
);
alter table public.ramadan enable row level security;
drop policy if exists ramadan_read on public.ramadan;
create policy ramadan_read on public.ramadan for select
  using (public.mosque_is_verified(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists ramadan_write on public.ramadan;
create policy ramadan_write on public.ramadan for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- Sehri / Iftar alerts: the notify function reads profiles.settings.ramadan = {"sehri": 30, "iftar": true}
-- for people with a My masjid, and logs sends in reminder_log with prayer = 'sehri' / 'iftar'.
create or replace function public.ramadan_alert_users()
returns table (user_id uuid, settings jsonb, mosque_id uuid, lat double precision, lng double precision, timezone text, name text, slug text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.settings, h.id, h.lat, h.lng, h.timezone, h.name_en, h.slug
  from public.profiles p join public.mosques h on h.id = public.safe_uuid(p.settings->>'home')
  where h.status = 'verified' and (p.settings->'ramadan'->>'sehri' is not null or (p.settings->'ramadan'->>'iftar')::boolean);
$$;
revoke all on function public.ramadan_alert_users() from public, anon, authenticated;

grant execute on function public.due_checkups(), public.janazah_audience(uuid), public.ramadan_alert_users() to service_role;
