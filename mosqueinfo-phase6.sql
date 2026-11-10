-- Mosque Info · Phase 6: anyone signed in can add a mosque from the map; the super admin approves it.
-- Run in Supabase → SQL Editor after phases 1–5. Safe to run more than once.
--
-- A mosque added by a user stays hidden ('pending') until a super admin approves it.
-- The person who added it can fill in its times while it waits. Super admins get a notification.

-- ---------- any signed-in user may add a pending mosque (was: volunteers only) ----------
drop policy if exists mosques_vol_insert on public.mosques;
drop policy if exists mosques_user_insert on public.mosques;
create policy mosques_user_insert on public.mosques for insert to authenticated
  with check (status = 'pending' and added_by = (select auth.uid()));

-- the person who added a pending mosque may edit it and its times until it is approved
create or replace function public.vol_owns_pending(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mosques m where m.id = p_mosque and m.added_by = auth.uid() and m.status = 'pending');
$$;
grant execute on function public.vol_owns_pending(uuid) to authenticated;

-- no more than 10 new mosques per person per day (super admins are not limited)
create or replace function public.limit_pending_mosques()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and new.added_by is not null and not public.is_super() then
    if (select count(*) from public.mosques m
        where m.added_by = new.added_by and m.status = 'pending' and m.created_at > now() - interval '1 day') >= 10 then
      raise exception 'You have added 10 mosques today. Please wait for them to be approved.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists mosques_limit_pending on public.mosques;
create trigger mosques_limit_pending before insert on public.mosques
  for each row execute function public.limit_pending_mosques();

-- ---------- tell the super admins ----------
alter table public.notify_queue drop constraint if exists notify_queue_kind_check;
alter table public.notify_queue add constraint notify_queue_kind_check
  check (kind in ('times','event','announcement','eid','review'));

create or replace function public.queue_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and new.added_by is not null then
    insert into public.notify_queue (mosque_id, kind, title, body)
    values (new.id, 'review', 'New mosque to approve', new.name_en || coalesce(' · ' || new.area_en, '') || '. Tap to check it.');
  end if;
  return new;
end $$;
drop trigger if exists mosques_queue_review on public.mosques;
create trigger mosques_queue_review after insert on public.mosques
  for each row execute function public.queue_review();

-- super admins see these in their in-app notifications
drop policy if exists notify_read_review on public.notify_queue;
create policy notify_read_review on public.notify_queue for select to authenticated
  using (kind = 'review' and public.is_super());

-- ---------- tell the person who added a mosque when it is approved ----------
-- notify_queue rows with a user_id go to that one person only (push, email and in-app); others go to followers.
alter table public.notify_queue add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.notify_queue drop constraint if exists notify_queue_kind_check;
alter table public.notify_queue add constraint notify_queue_kind_check
  check (kind in ('times','event','announcement','eid','review','approved'));

drop policy if exists notify_read on public.notify_queue;
create policy notify_read on public.notify_queue for select to authenticated
  using (user_id is null and kind <> 'review'
         and exists (select 1 from public.follows f where f.mosque_id = notify_queue.mosque_id and f.user_id = (select auth.uid())));
drop policy if exists notify_read_own on public.notify_queue;
create policy notify_read_own on public.notify_queue for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.queue_approved()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'verified' and new.added_by is not null then
    -- they follow it from now on, so they also hear about time changes and events
    insert into public.follows (user_id, mosque_id) values (new.added_by, new.id) on conflict do nothing;
    insert into public.notify_queue (mosque_id, kind, title, body, user_id)
    values (new.id, 'approved', 'Your mosque is now on Mosque Info',
            new.name_en || ' has been approved and everyone can now see its namaz times. Thank you for adding it!', new.added_by);
  end if;
  return new;
end $$;
drop trigger if exists mosques_queue_approved on public.mosques;
create trigger mosques_queue_approved after update of status on public.mosques
  for each row execute function public.queue_approved();
