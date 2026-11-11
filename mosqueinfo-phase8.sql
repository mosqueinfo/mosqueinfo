-- Mosque Info phase 8: tools for the super admin console (/admin).
-- Run after phases 1-7. Every function checks public.is_super() first, so nobody else can call them usefully.

-- ---------- dashboard numbers ----------
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'users',            (select count(*) from auth.users),
    'users_7d',         (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'active_7d',        (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'blocked',          (select count(*) from auth.users where banned_until > now()),
    'mosques_verified', (select count(*) from public.mosques where status = 'verified'),
    'mosques_pending',  (select count(*) from public.mosques where status = 'pending'),
    'mosques_suspended',(select count(*) from public.mosques where status = 'suspended'),
    'committee_members',(select count(distinct user_id) from public.mosque_admins),
    'mosques_no_committee', (select count(*) from public.mosques m where m.status = 'verified' and not exists (select 1 from public.mosque_admins a where a.mosque_id = m.id)),
    'requests_pending', (select count(*) from public.committee_requests where status = 'pending'),
    'volunteers_pending', (select count(*) from public.volunteers where status = 'pending'),
    'follows',          (select count(*) from public.follows),
    'stale_times',      (select count(*) from public.mosques where status = 'verified' and (times_updated_at is null or times_updated_at < now() - interval '30 days'))
  );
end $$;

-- ---------- users ----------
create or replace function public.admin_users(p_q text default '', p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, name text, created_at timestamptz, last_sign_in_at timestamptz, blocked boolean,
               is_super boolean, committee int, follows int, volunteer text, has_password boolean, provider text, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(btrim(coalesce(p_q, '')));
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return query
  with f as (
    select u.* from auth.users u
    left join public.profiles p on p.id = u.id
    where q = '' or lower(u.email) like '%' || q || '%' or lower(coalesce(p.display_name, '')) like '%' || q || '%'
  )
  select f.id, f.email::text, p.display_name, f.created_at, f.last_sign_in_at, coalesce(f.banned_until > now(), false),
         exists (select 1 from public.app_admins s where s.user_id = f.id),
         (select count(*)::int from public.mosque_admins a where a.user_id = f.id),
         (select count(*)::int from public.follows w where w.user_id = f.id),
         (select v.status from public.volunteers v where v.user_id = f.id),
         coalesce((f.raw_user_meta_data->>'has_pw')::boolean, false) or f.encrypted_password is not null and f.encrypted_password <> '',
         coalesce(f.raw_app_meta_data->>'provider', 'email'),
         count(*) over ()
  from f left join public.profiles p on p.id = f.id
  order by f.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

create or replace function public.admin_user_detail(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'phone', (select p.phone from public.profiles p where p.id = p_user),
    'committee', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name_en, 'area', m.area_en)) from public.mosque_admins a join public.mosques m on m.id = a.mosque_id where a.user_id = p_user), '[]'::jsonb),
    'follows',   coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name_en)) from public.follows w join public.mosques m on m.id = w.mosque_id where w.user_id = p_user), '[]'::jsonb),
    'added',     coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name_en, 'status', m.status)) from public.mosques m where m.added_by = p_user), '[]'::jsonb),
    'requests',  coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'status', r.status, 'role', r.role, 'mosque', coalesce(m.name_en, r.new_mosque->>'name'), 'phone', r.phone) order by r.created_at desc) from public.committee_requests r left join public.mosques m on m.id = r.mosque_id where r.user_id = p_user), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_set_super(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  if p_on then
    insert into public.app_admins (user_id) values (p_user) on conflict do nothing;
  else
    if p_user = auth.uid() then raise exception 'You cannot remove your own super admin rights'; end if;
    delete from public.app_admins where user_id = p_user;
  end if;
end $$;

create or replace function public.admin_block_user(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  if p_user = auth.uid() then raise exception 'You cannot block yourself'; end if;
  if p_on and exists (select 1 from public.app_admins where user_id = p_user) then raise exception 'Remove super admin rights first'; end if;
  update auth.users set banned_until = case when p_on then 'infinity'::timestamptz else null end where id = p_user;
  if p_on then delete from auth.sessions where user_id = p_user; end if;   -- signs them out everywhere
end $$;

create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  if p_user = auth.uid() then raise exception 'Use Delete account on your own Account page instead'; end if;
  if exists (select 1 from public.app_admins where user_id = p_user) then raise exception 'Remove super admin rights first'; end if;
  update public.prayer_times set created_by = null where created_by = p_user;
  update public.comments set moderated_by = null where moderated_by = p_user;
  update public.time_suggestions set decided_by = null where decided_by = p_user;
  update public.committee_requests set decided_by = null where decided_by = p_user;
  delete from auth.users where id = p_user;
end $$;

-- ---------- committees: all members with their mosque ----------
create or replace function public.admin_committees()
returns table (mosque_id uuid, mosque text, area text, status text, user_id uuid, email text, name text, since timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return query select m.id, m.name_en, m.area_en, m.status, u.id, u.email::text, p.display_name, a.created_at, u.last_sign_in_at
    from public.mosque_admins a join public.mosques m on m.id = a.mosque_id join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    order by m.name_en, a.created_at;
end $$;

-- ---------- mosques waiting for approval, with who added them ----------
create or replace function public.admin_pending_mosques()
returns table (id uuid, name text, area text, address text, lat double precision, lng double precision, google_place_id text,
               created_at timestamptz, added_by uuid, added_email text, has_times boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Not allowed'; end if;
  return query select m.id, m.name_en, m.area_en, m.address_en, m.lat, m.lng, m.google_place_id, m.created_at, m.added_by, u.email::text,
      exists (select 1 from public.prayer_times t where t.mosque_id = m.id)
    from public.mosques m left join auth.users u on u.id = m.added_by
    where m.status = 'pending' order by m.created_at;
end $$;

revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_users(text, int, int) from public, anon;
revoke all on function public.admin_user_detail(uuid) from public, anon;
revoke all on function public.admin_set_super(uuid, boolean) from public, anon;
revoke all on function public.admin_block_user(uuid, boolean) from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon;
revoke all on function public.admin_committees() from public, anon;
revoke all on function public.admin_pending_mosques() from public, anon;
grant execute on function public.admin_stats(), public.admin_users(text, int, int), public.admin_user_detail(uuid),
  public.admin_set_super(uuid, boolean), public.admin_block_user(uuid, boolean), public.admin_delete_user(uuid),
  public.admin_committees(), public.admin_pending_mosques() to authenticated;
