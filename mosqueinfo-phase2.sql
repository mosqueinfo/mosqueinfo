-- =====================================================================
-- Mosque Info – phase 2: visitor reviews, photos, timetable photo suggestions
-- Run AFTER mosqueinfo-schema.sql, in Supabase > SQL Editor.
-- =====================================================================

alter table public.mosques add column if not exists timezone text not null default 'Asia/Kolkata';

create or replace function public.safe_uuid(t text)
returns uuid language plpgsql immutable set search_path = '' as $$
begin return t::uuid; exception when others then return null; end $$;

-- ---------- Reviews: stars + yes/no facility answers + optional text ----------
-- Stars and answers count immediately. Written text is shown only after the committee approves it.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  rating smallint check (rating between 1 and 5),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  body text check (char_length(body) <= 1000),
  author_name text not null check (char_length(author_name) between 1 and 40),
  device_id text not null check (char_length(device_id) between 8 and 64),
  body_status text not null default 'none' check (body_status in ('none','pending','approved','rejected')),
  removed boolean not null default false,          -- only a super admin can remove a rating
  created_at timestamptz not null default now(),
  unique (mosque_id, device_id),                   -- one review per phone per mosque
  check (rating is not null or answers <> '{}'::jsonb or body is not null)
);
create index reviews_mosque_idx on public.reviews (mosque_id, body_status, created_at desc);

create or replace function public.reviews_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.body := nullif(btrim(coalesce(new.body, '')), '');
  new.body_status := case when new.body is null then 'none' else 'pending' end;
  new.removed := false;
  return new;
end $$;
create trigger reviews_insert before insert on public.reviews for each row execute function public.reviews_before_insert();

create or replace function public.reviews_guard_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super() then -- committees may only approve or reject the written text
    if new.rating is distinct from old.rating or new.answers is distinct from old.answers or new.body is distinct from old.body
       or new.removed is distinct from old.removed or new.mosque_id is distinct from old.mosque_id then
      raise exception 'Committees can only approve or reject review text';
    end if;
  end if;
  return new;
end $$;
create trigger reviews_guard before update on public.reviews for each row execute function public.reviews_guard_update();

alter table public.reviews enable row level security;
create policy reviews_submit on public.reviews for insert to anon, authenticated with check (public.mosque_is_verified(mosque_id));
create policy reviews_read on public.reviews for select
  using ((body_status = 'approved' and not removed) or public.is_super() or public.is_mosque_admin(mosque_id));
create policy reviews_moderate on public.reviews for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- Rating and visitor-reported facilities for every verified mosque (used by lists, map chips and filters)
create or replace function public.mosque_summaries()
returns table (mosque_id uuid, rating_avg numeric, rating_count int, votes jsonb)
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.reviews where not removed),
  rv as (select r.mosque_id, round(avg(r.rating)::numeric, 1) as avg_r, count(r.rating)::int as cnt from r group by r.mosque_id),
  a as (select r.mosque_id, kv.key,
               sum(case when kv.value = 'true'::jsonb then 1 else 0 end)::int as yes,
               sum(case when kv.value = 'false'::jsonb then 1 else 0 end)::int as no
        from r, jsonb_each(r.answers) kv group by r.mosque_id, kv.key),
  av as (select a.mosque_id, jsonb_object_agg(a.key, jsonb_build_object('yes', a.yes, 'no', a.no)) as votes from a group by a.mosque_id)
  select m.id, rv.avg_r, coalesce(rv.cnt, 0), coalesce(av.votes, '{}'::jsonb)
  from public.mosques m left join rv on rv.mosque_id = m.id left join av on av.mosque_id = m.id
  where m.status = 'verified';
$$;

create or replace function public.mosque_rating_dist(p_mosque uuid)
returns int[] language sql stable security definer set search_path = '' as $$
  select array[
    count(*) filter (where rating = 1), count(*) filter (where rating = 2), count(*) filter (where rating = 3),
    count(*) filter (where rating = 4), count(*) filter (where rating = 5)]::int[]
  from public.reviews where mosque_id = p_mosque and not removed;
$$;

-- ---------- Photos (mosque photos from visitors; shown after approval) ----------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  path text not null unique,                       -- storage path: <mosque_id>/<uuid>.jpg
  caption text check (char_length(caption) <= 200),
  uploader_name text check (char_length(uploader_name) <= 40),
  review_id uuid references public.reviews(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index photos_mosque_idx on public.photos (mosque_id, status, created_at desc);
alter table public.photos enable row level security;
create policy photos_submit on public.photos for insert to anon, authenticated
  with check (status = 'pending' and public.mosque_is_verified(mosque_id) and split_part(path, '/', 1) = mosque_id::text);
create policy photos_read on public.photos for select using (status = 'approved' or public.is_super() or public.is_mosque_admin(mosque_id));
create policy photos_moderate on public.photos for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));
create policy photos_delete on public.photos for delete to authenticated using (public.is_super() or public.is_mosque_admin(mosque_id));

-- ---------- Timetable photo suggestions (visitor photo -> AI reading -> committee accepts) ----------
create table public.time_suggestions (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  times jsonb not null check (jsonb_typeof(times) = 'object'),   -- {"fajr":{"azan":"05:10","jamat":"05:30"}, ...}
  photo_path text,
  ocr jsonb,                                                       -- what the AI read, for the committee to compare
  submitter_name text check (char_length(submitter_name) <= 40),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users(id),
  decided_at timestamptz
);
create index time_suggestions_idx on public.time_suggestions (mosque_id, status, created_at desc);
alter table public.time_suggestions enable row level security;
create policy ts_submit on public.time_suggestions for insert to anon, authenticated
  with check (status = 'pending' and decided_by is null and public.mosque_is_verified(mosque_id));
create policy ts_read on public.time_suggestions for select to authenticated using (public.is_super() or public.is_mosque_admin(mosque_id));
create policy ts_decide on public.time_suggestions for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));

create or replace function public.stamp_suggestion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then new.decided_by := auth.uid(); new.decided_at := now(); end if;
  return new;
end $$;
create trigger ts_stamp before update on public.time_suggestions for each row execute function public.stamp_suggestion();

-- ---------- Rate limit log for the AI timetable reader (written only by the edge function) ----------
create table public.ocr_calls (
  id bigint generated always as identity primary key,
  ip text,
  mosque_id uuid,
  created_at timestamptz not null default now()
);
create index ocr_calls_time_idx on public.ocr_calls (created_at desc);
alter table public.ocr_calls enable row level security;  -- no policies: only the service role can use it

-- ---------- Storage: private bucket; files readable only when approved (or by the mosque's committee) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mosque-photos', 'mosque-photos', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy mf_photos_upload on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'mosque-photos' and public.mosque_is_verified(public.safe_uuid((storage.foldername(name))[1])));
create policy mf_photos_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'mosque-photos' and (
    exists (select 1 from public.photos p where p.path = name and p.status = 'approved')
    or public.is_super()
    or public.is_mosque_admin(public.safe_uuid((storage.foldername(name))[1]))));
create policy mf_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'mosque-photos' and (public.is_super() or public.is_mosque_admin(public.safe_uuid((storage.foldername(name))[1]))));
