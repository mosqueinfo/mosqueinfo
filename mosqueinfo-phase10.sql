-- Mosque Info · Phase 10: adding a mosque step by step.
-- Run in Supabase → SQL Editor after phases 1–9. Safe to run more than once.
--
-- When someone adds a mosque from the map they now answer a few questions: times, facilities,
-- photos, phone, a note and their name. The mosque stays hidden ('pending') until a super admin
-- checks it. This phase lets them add photos to the mosque they just added, and keeps their note.

-- ---------- who added it, and their note for the reviewer ----------
alter table public.mosques add column if not exists contrib_name text check (char_length(contrib_name) <= 40);
alter table public.mosques add column if not exists contrib_note text check (char_length(contrib_note) <= 500);

-- ---------- photos for a mosque you added that is still waiting for approval ----------
drop policy if exists photos_submit on public.photos;
create policy photos_submit on public.photos for insert to anon, authenticated
  with check (
    status = 'pending'
    and split_part(path, '/', 1) = mosque_id::text
    and (public.mosque_is_verified(mosque_id) or public.vol_owns_pending(mosque_id)));

drop policy if exists mf_photos_upload on storage.objects;
create policy mf_photos_upload on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'mosque-photos'
    and (public.mosque_is_verified(public.safe_uuid((storage.foldername(name))[1]))
         or public.vol_owns_pending(public.safe_uuid((storage.foldername(name))[1]))));
