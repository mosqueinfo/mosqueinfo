-- Mosque Info · Phase 12: abuse limits and tighter guards.
-- Run in Supabase → SQL Editor after phases 1–11. Safe to run more than once.
-- Run this BEFORE redeploying the read-timetable and email-code edge functions (they call the new functions below).
--
-- What it does:
--  1. ocr_take_slot(): atomic rate limit for the AI timetable reader (per IP per hour, per IP per day, global per day).
--  2. rate_events + rate_take() / rate_count(): small atomic rate-limit log used by the email-code function
--     (sends per IP, wrong-code lockout per email). Cleared daily by pg_cron.
--  3. login_code_take(): uses up one try of an email sign-in code atomically (no more parallel guessing past 5 tries).
--  4. Reviews: a trigger limits new reviews (10 per mosque per hour, 300 per hour across the app).
--  5. Photo bucket: size/type limits enforced on the bucket, and uploads limited to 30 per mosque per hour
--     (500 per hour overall). Committees and super admins are not limited.
--  6. guard_mosque_update: committees can no longer change code or added_by; times_updated_at,
--     times_confirmed_at and checkup_sent_at are set only by the server (triggers, confirm_times, notify function).
--  7. new_mosque_code: security definer so its uniqueness check sees every mosque.
--  8. committee_requests: email is always the signed-in account's own; lat/lng forced to numbers.
--  9. admin_mosque_adders(): who added each mosque, for the admin console's Mosques list.

-- ---------- 1. AI timetable reader: atomic rate limit ----------
create index if not exists ocr_calls_ip_time_idx on public.ocr_calls (ip, created_at desc);

create or replace function public.ocr_take_slot(p_ip text, p_mosque uuid,
  p_per_hour int default 20, p_per_day_ip int default 40, p_per_day int default 500)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('mf_ocr_calls'));
  if (select count(*) from public.ocr_calls where ip = p_ip and created_at > now() - interval '1 hour') >= p_per_hour
     or (select count(*) from public.ocr_calls where ip = p_ip and created_at > now() - interval '1 day') >= p_per_day_ip
     or (select count(*) from public.ocr_calls where created_at > now() - interval '1 day') >= p_per_day then
    return false;
  end if;
  insert into public.ocr_calls (ip, mosque_id) values (p_ip, p_mosque);
  return true;
end $$;
revoke all on function public.ocr_take_slot(text, uuid, int, int, int) from public, anon, authenticated;
grant execute on function public.ocr_take_slot(text, uuid, int, int, int) to service_role;

-- ---------- 2. Generic rate-limit log (service role only) ----------
create table if not exists public.rate_events (
  id bigint generated always as identity primary key,
  kind text not null,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_idx on public.rate_events (kind, key, created_at desc);
alter table public.rate_events enable row level security;  -- no policies: only the service role can use it
revoke all on public.rate_events from anon, authenticated;

-- Records one event and returns true, or returns false (records nothing) if p_max events already happened in the window.
create or replace function public.rate_take(p_kind text, p_key text, p_max int, p_window interval)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('mf_rate:' || p_kind || ':' || p_key));
  if (select count(*) from public.rate_events where kind = p_kind and key = p_key and created_at > now() - p_window) >= p_max then
    return false;
  end if;
  insert into public.rate_events (kind, key) values (p_kind, p_key);
  return true;
end $$;

create or replace function public.rate_count(p_kind text, p_key text, p_window interval)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.rate_events where kind = p_kind and key = p_key and created_at > now() - p_window;
$$;

create or replace function public.rate_log(p_kind text, p_key text)
returns void language sql security definer set search_path = '' as $$
  insert into public.rate_events (kind, key) values (p_kind, p_key);
$$;

revoke all on function public.rate_take(text, text, int, interval) from public, anon, authenticated;
revoke all on function public.rate_count(text, text, interval) from public, anon, authenticated;
revoke all on function public.rate_log(text, text) from public, anon, authenticated;
grant execute on function public.rate_take(text, text, int, interval) to service_role;
grant execute on function public.rate_count(text, text, interval) to service_role;
grant execute on function public.rate_log(text, text) to service_role;

select cron.schedule('mf-clear-rate-events', '23 3 * * *', $$delete from public.rate_events where created_at < now() - interval '2 days'$$)
where not exists (select 1 from cron.job where jobname = 'mf-clear-rate-events');

-- ---------- 3. Email sign-in codes: use up one try atomically ----------
-- Returns the stored hash and the tries used so far (including this one), or no row if the code is
-- missing, expired or already out of tries. Parallel requests can never get more than 5 tries in total.
create or replace function public.login_code_take(p_email text)
returns table (code_hash text, attempts int) language sql security definer set search_path = '' as $$
  update public.login_codes c set attempts = c.attempts + 1
   where c.email = p_email and c.attempts < 5 and c.expires_at > now()
  returning c.code_hash, c.attempts;
$$;
revoke all on function public.login_code_take(text) from public, anon, authenticated;
grant execute on function public.login_code_take(text) to service_role;

-- ---------- 4. Reviews: throttle new rows ----------
create index if not exists reviews_time_idx on public.reviews (created_at desc);

create or replace function public.reviews_throttle()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_super() or public.is_mosque_admin(new.mosque_id) then return new; end if;
  perform pg_advisory_xact_lock(hashtext('mf_reviews'));
  if (select count(*) from public.reviews where mosque_id = new.mosque_id and created_at > now() - interval '1 hour') >= 10
     or (select count(*) from public.reviews where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Too many reviews right now. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists reviews_throttle on public.reviews;
create trigger reviews_throttle before insert on public.reviews
  for each row execute function public.reviews_throttle();

-- ---------- 5. Photo uploads: bucket limits + per-mosque throttle ----------
-- The app resizes photos to 1600 px JPEG before upload, so 3 MB is plenty.
update storage.buckets
   set file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp']
 where id = 'mosque-photos';

create or replace function public.photo_upload_ok(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_mosque is not null and (
    public.is_super() or public.is_mosque_admin(p_mosque)
    or ((select count(*) from storage.objects o
          where o.bucket_id = 'mosque-photos' and (storage.foldername(o.name))[1] = p_mosque::text
            and o.created_at > now() - interval '1 hour') < 30
        and (select count(*) from storage.objects o
              where o.bucket_id = 'mosque-photos' and o.created_at > now() - interval '1 hour') < 500));
$$;
grant execute on function public.photo_upload_ok(uuid) to anon, authenticated;

drop policy if exists mf_photos_upload on storage.objects;
create policy mf_photos_upload on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'mosque-photos'
    and (public.mosque_is_verified(public.safe_uuid((storage.foldername(name))[1]))
         or public.vol_owns_pending(public.safe_uuid((storage.foldername(name))[1])))
    and public.photo_upload_ok(public.safe_uuid((storage.foldername(name))[1])));

-- ---------- 6. Mosque guard ----------
-- "Trusted" = super admin, the service role (edge functions), a direct database session (SQL editor, pg_cron),
-- or our own server functions below, which set mf.server_touch for the length of their update.
create or replace function public.guard_mosque_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  trusted boolean := public.is_super() or auth.role() is null or auth.role() = 'service_role';
  touch boolean := coalesce(current_setting('mf.server_touch', true), '') = 'on';
begin
  if not trusted then
    if new.status is distinct from old.status
       or new.slug is distinct from old.slug
       or new.verified_at is distinct from old.verified_at then
      raise exception 'Only a super admin can change status or slug';
    end if;
    if new.code is distinct from old.code or new.added_by is distinct from old.added_by then
      raise exception 'Only a super admin can change the code or who added the mosque';
    end if;
    if not touch then -- server-managed stamps: keep the old values
      new.times_updated_at := old.times_updated_at;
      new.times_confirmed_at := old.times_confirmed_at;
      new.checkup_sent_at := old.checkup_sent_at;
    end if;
  end if;
  if new.status = 'verified' and old.status <> 'verified' then
    new.verified_at := now();
  end if;
  return new;
end $$;

create or replace function public.touch_times_updated()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('mf.server_touch', 'on', true);
  update public.mosques set times_updated_at = now() where id = new.mosque_id;
  perform set_config('mf.server_touch', '', true);
  return new;
end $$;

create or replace function public.confirm_times(p_mosque uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_super() or public.is_mosque_admin(p_mosque)) then raise exception 'Not allowed'; end if;
  perform set_config('mf.server_touch', 'on', true);
  update public.mosques set times_updated_at = now(), times_confirmed_at = now() where id = p_mosque;
  perform set_config('mf.server_touch', '', true);
end $$;
revoke all on function public.confirm_times(uuid) from public, anon;
grant execute on function public.confirm_times(uuid) to authenticated;

-- ---------- 7. Mosque codes: uniqueness check must see every row ----------
create or replace function public.new_mosque_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1);
    end loop;
    exit when not exists (select 1 from public.mosques m where m.code = c);
  end loop;
  return c;
end $$;

-- ---------------------------------------------------------------------------
-- Committee requests: the email always comes from the signed-in account, so a
-- requester can't type someone else's address to look like that person.
-- Also forces lat/lng in new_mosque to numbers (the admin screens build map links from them).
create or replace function public.committee_request_fill()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select u.email into new.email from auth.users u where u.id = new.user_id;
  if new.email is null then raise exception 'no account email'; end if;
  if new.new_mosque is not null then
    -- a numeric string becomes a number; anything else fails the cast and the insert is refused
    if new.new_mosque ? 'lat' and new.new_mosque->>'lat' is not null then
      new.new_mosque := jsonb_set(new.new_mosque, '{lat}', to_jsonb((new.new_mosque->>'lat')::double precision));
    end if;
    if new.new_mosque ? 'lng' and new.new_mosque->>'lng' is not null then
      new.new_mosque := jsonb_set(new.new_mosque, '{lng}', to_jsonb((new.new_mosque->>'lng')::double precision));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists committee_request_fill on public.committee_requests;
create trigger committee_request_fill before insert or update of email, new_mosque on public.committee_requests
  for each row execute function public.committee_request_fill();

-- ---------------------------------------------------------------------------
-- Who added each mosque (super admin only): the Mosques list in the admin console shows it.
create or replace function public.admin_mosque_adders()
returns table (mosque_id uuid, user_id uuid, email text, name text, contrib_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return query
  select m.id, m.added_by, u.email::text, p.display_name, m.contrib_name
  from public.mosques m
  left join auth.users u on u.id = m.added_by
  left join public.profiles p on p.id = m.added_by
  where m.added_by is not null or m.contrib_name is not null;
end $$;
revoke all on function public.admin_mosque_adders() from public, anon;
grant execute on function public.admin_mosque_adders() to authenticated;
