-- =====================================================================
-- Mosque Info - database schema (Supabase / Postgres)
-- Run once in: Supabase dashboard > SQL Editor > New query > Run
-- Roles: visitor (anonymous), committee admin (one or more mosques), super admin
-- =====================================================================

-- ---------- 1. Access tables ----------
create table public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.mosques (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name_en text not null check (char_length(name_en) between 2 and 120),
  name_ur text check (char_length(name_ur) <= 120),
  area_en text check (char_length(area_en) <= 120),
  area_ur text check (char_length(area_ur) <= 120),
  address_en text check (char_length(address_en) <= 300),
  address_ur text check (char_length(address_ur) <= 300),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  google_place_id text unique,
  timezone text not null default 'Asia/Kolkata',  -- local time zone of the mosque (IANA name)
  phone text check (char_length(phone) <= 30),
  women_section boolean not null default false,
  wudu_area boolean not null default false,
  parking boolean not null default false,
  wheelchair_access boolean not null default false,
  air_conditioned boolean not null default false,
  status text not null default 'pending' check (status in ('pending','verified','suspended')),
  verified_at timestamptz,
  times_updated_at timestamptz,
  created_at timestamptz not null default now()
);
create index mosques_status_idx on public.mosques (status);
create index mosques_location_idx on public.mosques (lat, lng);

create table public.mosque_admins (
  user_id uuid not null references auth.users(id) on delete cascade,
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, mosque_id)
);
create index mosque_admins_mosque_idx on public.mosque_admins (mosque_id);

-- ---------- 2. Helper functions ----------
create or replace function public.is_super()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

create or replace function public.is_mosque_admin(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mosque_admins
    where user_id = auth.uid() and mosque_id = p_mosque
  );
$$;

create or replace function public.mosque_is_verified(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mosques where id = p_mosque and status = 'verified');
$$;

-- ---------- 3. Mosque content tables ----------
create table public.prayer_times (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  prayer text not null check (prayer in ('fajr','dhuhr','asr','maghrib','isha','jumuah')),
  shift smallint not null default 1 check (shift between 1 and 4),  -- extra Jumuah shifts
  azan time not null,
  jamat time not null,
  jamat2 time,                                                      -- optional second jamat
  effective_from date not null default ((now() at time zone 'Asia/Kolkata')::date),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (mosque_id, prayer, shift, effective_from)
);
create index prayer_times_lookup_idx on public.prayer_times (mosque_id, prayer, effective_from desc);

-- Times in force today (supports scheduled future changes; keeps history)
create view public.current_prayer_times with (security_invoker = true) as
select distinct on (mosque_id, prayer, shift)
       id, mosque_id, prayer, shift, azan, jamat, jamat2, effective_from, created_at
from public.prayer_times
where effective_from <= (now() at time zone 'Asia/Kolkata')::date
order by mosque_id, prayer, shift, effective_from desc, created_at desc;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  title_en text not null check (char_length(title_en) between 2 and 120),
  title_ur text check (char_length(title_ur) <= 120),
  details_en text check (char_length(details_en) <= 500),
  details_ur text check (char_length(details_ur) <= 500),
  event_date date not null,
  event_time time,
  created_at timestamptz not null default now()
);
create index events_mosque_date_idx on public.events (mosque_id, event_date);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  body_en text not null check (char_length(body_en) between 2 and 400),
  body_ur text check (char_length(body_ur) <= 400),
  pinned boolean not null default false,
  expires_on date,
  created_at timestamptz not null default now()
);
create index announcements_mosque_idx on public.announcements (mosque_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  moderated_by uuid references auth.users(id),
  moderated_at timestamptz
);
create index comments_mosque_status_idx on public.comments (mosque_id, status, created_at desc);

-- "Report wrong time" from visitors
create table public.time_reports (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  prayer text check (prayer in ('fajr','dhuhr','asr','maghrib','isha','jumuah')),
  message text not null check (char_length(message) between 1 and 300),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index time_reports_mosque_idx on public.time_reports (mosque_id, resolved);

-- "Claim / suggest this mosque" requests
create table public.claims (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid references public.mosques(id) on delete set null,
  google_place_id text,
  mosque_name text not null check (char_length(mosque_name) between 2 and 120),
  requester_name text not null check (char_length(requester_name) between 2 and 80),
  requester_phone text not null check (char_length(requester_phone) between 6 and 30),
  requester_role text check (char_length(requester_role) <= 60),
  status text not null default 'new' check (status in ('new','approved','rejected')),
  created_at timestamptz not null default now()
);

-- ---------- 4. Triggers ----------
-- Committee admins cannot change verification status or the public link
create or replace function public.guard_mosque_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super() then
    if new.status is distinct from old.status
       or new.slug is distinct from old.slug
       or new.verified_at is distinct from old.verified_at then
      raise exception 'Only a super admin can change status or slug';
    end if;
  end if;
  if new.status = 'verified' and old.status <> 'verified' then
    new.verified_at := now();
  end if;
  return new;
end $$;
create trigger mosques_guard before update on public.mosques
for each row execute function public.guard_mosque_update();

-- Stamp "times last updated"
create or replace function public.touch_times_updated()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.mosques set times_updated_at = now() where id = new.mosque_id;
  return new;
end $$;
create trigger prayer_times_touch after insert or update on public.prayer_times
for each row execute function public.touch_times_updated();

-- Record who moderated a comment
create or replace function public.stamp_moderation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    new.moderated_by := auth.uid();
    new.moderated_at := now();
  end if;
  return new;
end $$;
create trigger comments_moderation before update on public.comments
for each row execute function public.stamp_moderation();

-- ---------- 5. Nearby search (straight-line distance, km) ----------
create or replace function public.nearby_mosques(p_lat double precision, p_lng double precision, p_radius_km double precision default 15)
returns table (id uuid, slug text, name_en text, name_ur text, area_en text, area_ur text,
               lat double precision, lng double precision, distance_km double precision)
language sql stable security invoker set search_path = '' as $$
  select * from (
    select m.id, m.slug, m.name_en, m.name_ur, m.area_en, m.area_ur, m.lat, m.lng,
           6371 * acos(least(1, greatest(-1,
             cos(radians(p_lat)) * cos(radians(m.lat)) * cos(radians(m.lng) - radians(p_lng))
             + sin(radians(p_lat)) * sin(radians(m.lat))))) as distance_km
    from public.mosques m
    where m.status = 'verified'
  ) t
  where t.distance_km <= p_radius_km
  order by t.distance_km
  limit 50;
$$;

-- ---------- 6. Row Level Security ----------
alter table public.app_admins     enable row level security;
alter table public.mosques        enable row level security;
alter table public.mosque_admins  enable row level security;
alter table public.prayer_times   enable row level security;
alter table public.events         enable row level security;
alter table public.announcements  enable row level security;
alter table public.comments       enable row level security;
alter table public.time_reports   enable row level security;
alter table public.claims         enable row level security;

-- app_admins: only the super admin can see their own row; changes via SQL editor only
create policy app_admins_self on public.app_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- mosques
create policy mosques_read on public.mosques for select
  using (status = 'verified' or public.is_super() or public.is_mosque_admin(id));
create policy mosques_insert on public.mosques for insert to authenticated
  with check (public.is_super());
create policy mosques_update on public.mosques for update to authenticated
  using (public.is_super() or public.is_mosque_admin(id))
  with check (public.is_super() or public.is_mosque_admin(id));
create policy mosques_delete on public.mosques for delete to authenticated
  using (public.is_super());

-- mosque_admins
create policy mosque_admins_read on public.mosque_admins for select to authenticated
  using (user_id = (select auth.uid()) or public.is_super());
create policy mosque_admins_write on public.mosque_admins for all to authenticated
  using (public.is_super()) with check (public.is_super());

-- prayer_times
create policy prayer_times_read on public.prayer_times for select
  using (public.mosque_is_verified(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
create policy prayer_times_write on public.prayer_times for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- events
create policy events_read on public.events for select
  using (public.mosque_is_verified(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
create policy events_write on public.events for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- announcements
create policy announcements_read on public.announcements for select
  using (public.mosque_is_verified(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
create policy announcements_write on public.announcements for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- comments: public sees approved only; anyone may submit a pending comment
create policy comments_read on public.comments for select
  using ((status = 'approved' and public.mosque_is_verified(mosque_id))
         or public.is_super() or public.is_mosque_admin(mosque_id));
create policy comments_submit on public.comments for insert to anon, authenticated
  with check (status = 'pending' and moderated_by is null and public.mosque_is_verified(mosque_id));
create policy comments_moderate on public.comments for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));
create policy comments_remove on public.comments for delete to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id));

-- time_reports
create policy time_reports_submit on public.time_reports for insert to anon, authenticated
  with check (resolved = false and public.mosque_is_verified(mosque_id));
create policy time_reports_read on public.time_reports for select to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id));
create policy time_reports_update on public.time_reports for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- claims: anyone may submit; only super admin reads or decides
create policy claims_submit on public.claims for insert to anon, authenticated
  with check (status = 'new');
create policy claims_read on public.claims for select to authenticated
  using (public.is_super());
create policy claims_decide on public.claims for update to authenticated
  using (public.is_super()) with check (public.is_super());

-- If you already ran an earlier version of this script, add the time zone column with:
--    alter table public.mosques add column if not exists timezone text not null default 'Asia/Kolkata';

-- ---------- 7. AFTER running this script ----------
-- a) Make yourself super admin (create your user first in Authentication > Users):
--    insert into public.app_admins (user_id)
--    select id from auth.users where email = 'YOUR_NEW_GMAIL@gmail.com';
--
-- b) Add a mosque (replace values), then verify it:
--    insert into public.mosques (slug, name_en, area_en, lat, lng, status)
--    values ('masjid-e-noor', 'Masjid-e-Noor', 'Electronic City Phase 1', 12.8452, 77.6602, 'verified');
--
-- c) Give a committee login access to its mosque
--    (create the committee user in Authentication > Users first):
--    insert into public.mosque_admins (user_id, mosque_id)
--    select u.id, m.id from auth.users u, public.mosques m
--    where u.email = 'COMMITTEE_EMAIL' and m.slug = 'masjid-e-noor';
