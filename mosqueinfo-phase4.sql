-- Mosque Info · Phase 4: Eid prayers, a third Jumu'ah jamat, and account deletion.
-- Run in Supabase → SQL Editor after phase 1, 2 and 3.

-- ---------- 1. Third Jumu'ah jamat ----------
alter table public.prayer_times add column if not exists jamat3 time;   -- used for Jumu'ah only

create or replace view public.current_prayer_times with (security_invoker = true) as
select distinct on (mosque_id, prayer, shift)
       id, mosque_id, prayer, shift, azan, jamat, jamat2, effective_from, created_at, jamat3
from public.prayer_times
where effective_from <= (now() at time zone 'Asia/Kolkata')::date
order by mosque_id, prayer, shift, effective_from desc, created_at desc;

-- ---------- 2. Eid prayers ----------
create table if not exists public.special_prayers (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  kind text not null check (kind in ('eid_fitr', 'eid_adha')),
  on_date date not null,
  jamats time[] not null check (cardinality(jamats) between 1 and 5),
  place text check (char_length(place) <= 120),          -- e.g. "Eidgah ground behind the mosque"
  note text check (char_length(note) <= 300),            -- e.g. "Bring your own prayer mat"
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (mosque_id, kind, on_date)
);
create index if not exists special_prayers_date_idx on public.special_prayers (on_date);
alter table public.special_prayers enable row level security;

create policy special_read on public.special_prayers for select
  using (public.mosque_is_verified(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
create policy special_write on public.special_prayers for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- followers are told when Eid times are added or changed
alter table public.notify_queue drop constraint if exists notify_queue_kind_check;
alter table public.notify_queue add constraint notify_queue_kind_check check (kind in ('times','event','announcement','eid'));

create or replace function public.queue_eid()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.jamats = old.jamats and new.on_date = old.on_date and coalesce(new.place,'') = coalesce(old.place,'') then
    return new;
  end if;
  insert into public.notify_queue (mosque_id, kind, title, body)
  select new.mosque_id, 'eid', m.name_en,
         (case new.kind when 'eid_fitr' then 'Eid ul-Fitr' else 'Eid ul-Adha' end) || ' namaz ' ||
         to_char(new.on_date, 'Dy DD Mon') || ': ' ||
         (select string_agg(to_char(j, 'HH12:MI AM'), ', ' order by j) from unnest(new.jamats) j) ||
         coalesce(' · ' || new.place, '')
  from public.mosques m where m.id = new.mosque_id and m.status = 'verified';
  return new;
end $$;
drop trigger if exists special_prayers_notify on public.special_prayers;
create trigger special_prayers_notify before insert or update on public.special_prayers
for each row execute function public.queue_eid();

-- ---------- 3. Delete my account (required by Google Play and good practice) ----------
-- Removes the signed-in user. Follows, reminders, push tokens, trips, profile and committee links are deleted
-- by cascade; records that only note who approved something keep the record and drop the name.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  update public.prayer_times set created_by = null where created_by = uid;
  update public.comments set moderated_by = null where moderated_by = uid;
  update public.time_suggestions set decided_by = null where decided_by = uid;
  update public.committee_requests set decided_by = null where decided_by = uid;
  delete from public.app_admins where user_id = uid;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
