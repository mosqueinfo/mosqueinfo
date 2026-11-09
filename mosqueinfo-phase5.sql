-- Mosque Info · Phase 5: volunteers and the Google mosque worklist.
-- Run in Supabase → SQL Editor after phases 1–4.
--
-- Google's terms allow keeping only a place's ID, so the worklist stores Google place IDs and our own visit status;
-- names, addresses and locations are fetched from Google live on the volunteer's phone.

-- ---------- volunteers ----------
create table if not exists public.volunteers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text not null check (phone ~ '^\+?[0-9 ]{10,16}$'),
  area text check (char_length(area) <= 120),            -- where they can visit
  undertaking boolean not null check (undertaking),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  note text check (char_length(note) <= 300),            -- reason, shown to the volunteer
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.volunteers enable row level security;
create policy volunteers_read on public.volunteers for select to authenticated
  using (user_id = (select auth.uid()) or public.is_super());
create policy volunteers_apply on public.volunteers for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy volunteers_reapply on public.volunteers for update to authenticated   -- re-apply after a rejection
  using (user_id = (select auth.uid()) and status = 'rejected')
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy volunteers_decide on public.volunteers for update to authenticated
  using (public.is_super()) with check (public.is_super());
create policy volunteers_delete on public.volunteers for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_super());

create or replace function public.is_volunteer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.volunteers v where v.user_id = auth.uid() and v.status = 'approved');
$$;
grant execute on function public.is_volunteer() to anon, authenticated;

-- ---------- mosques added by volunteers stay hidden ('pending') until the super admin checks them ----------
alter table public.mosques add column if not exists added_by uuid references auth.users(id) on delete set null;

create or replace function public.vol_owns_pending(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_volunteer() and exists (
    select 1 from public.mosques m where m.id = p_mosque and m.added_by = auth.uid() and m.status = 'pending');
$$;
grant execute on function public.vol_owns_pending(uuid) to authenticated;

create policy mosques_vol_read on public.mosques for select to authenticated
  using (added_by = (select auth.uid()));
create policy mosques_vol_insert on public.mosques for insert to authenticated
  with check (public.is_volunteer() and status = 'pending' and added_by = (select auth.uid()));
create policy mosques_vol_update on public.mosques for update to authenticated
  using (public.vol_owns_pending(id))
  with check (status = 'pending' and added_by = (select auth.uid()));

create policy prayer_times_vol_read on public.prayer_times for select to authenticated
  using (public.vol_owns_pending(mosque_id));
create policy prayer_times_vol_write on public.prayer_times for all to authenticated
  using (public.vol_owns_pending(mosque_id))
  with check (public.vol_owns_pending(mosque_id));

-- ---------- worklist: Google place ID + visit status ----------
create table if not exists public.survey_places (
  google_place_id text primary key check (char_length(google_place_id) <= 300),
  status text not null default 'claimed' check (status in ('claimed','done','not_mosque','closed')),
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  mosque_id uuid references public.mosques(id) on delete set null,
  note text check (char_length(note) <= 300),
  updated_at timestamptz not null default now()
);
alter table public.survey_places enable row level security;
create policy survey_read on public.survey_places for select to authenticated
  using (public.is_volunteer() or public.is_super());
create policy survey_insert on public.survey_places for insert to authenticated
  with check (public.is_super() or (public.is_volunteer() and claimed_by = (select auth.uid())));
-- a volunteer may take over a place nobody holds, or one whose claim is over 2 days old
create policy survey_update on public.survey_places for update to authenticated
  using (public.is_super() or (public.is_volunteer() and (claimed_by is null or claimed_by = (select auth.uid())
         or (status = 'claimed' and claimed_at < now() - interval '48 hours'))))
  with check (public.is_super() or (public.is_volunteer() and claimed_by = (select auth.uid())));
create policy survey_delete on public.survey_places for delete to authenticated
  using (public.is_super() or (public.is_volunteer() and claimed_by = (select auth.uid()) and status = 'claimed'));

-- ---------- account deletion also tidies volunteer data ----------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  update public.prayer_times set created_by = null where created_by = uid;
  update public.comments set moderated_by = null where moderated_by = uid;
  update public.time_suggestions set decided_by = null where decided_by = uid;
  update public.committee_requests set decided_by = null where decided_by = uid;
  delete from public.survey_places where claimed_by = uid and status = 'claimed';
  delete from public.app_admins where user_id = uid;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
