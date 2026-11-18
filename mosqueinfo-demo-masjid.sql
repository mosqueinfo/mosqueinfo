-- Mosque Info · Demo masjid for testing (seen only by super admins).
-- Run in Supabase → SQL Editor AFTER phases 1–13. Safe to run more than once.
--
-- Creates "Demo Masjid (test)" with namaz times (incl. 2nd/3rd Jumah jamat), notices, events, a discussion,
-- Eid and Ramadan details, and donations switched on with three kinds of appeal (simple, by area, by materials)
-- plus some donations (UPI waiting for check, confirmed, cash, materials given).
-- Every super admin is made its committee, so you can try the committee tabs too.
--
-- Hidden: mosques get a "demo" flag. A demo masjid is not shown to visitors or committees of other masjids,
-- only to super admins and its own committee. To remove it, run the last statement at the bottom.

-- 1. the demo flag, and the read rule that hides demo masjids
alter table public.mosques add column if not exists demo boolean not null default false;
drop policy if exists mosques_read on public.mosques;
create policy mosques_read on public.mosques for select
  using ((status = 'verified' and not demo) or public.is_super() or public.is_mosque_admin(id));

-- donations: a demo masjid never appears in the public list of masjids taking donations
create or replace function public.donation_mosques()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select s.mosque_id from public.donation_settings s join public.mosques m on m.id = s.mosque_id
  where s.status = 'on' and not s.paused and (not m.demo or public.is_super() or public.is_mosque_admin(m.id));
$$;

-- 2. the demo masjid and its content
do $$
declare
  mid uuid; sup uuid; a_hall uuid; a_block uuid; a_carpet uuid; a_gen uuid; today date := (now() at time zone 'Asia/Kolkata')::date;
  i_cem uuid; i_brk uuid; i_fan uuid;
begin
  select user_id into sup from public.app_admins order by created_at nulls last limit 1;
  if sup is null then raise exception 'Add yourself as a super admin (app_admins) first'; end if;
  -- act as that super admin, so the guards allow turning donations on and approving appeals
  perform set_config('request.jwt.claims', json_build_object('sub', sup, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', sup::text, true);

  select id into mid from public.mosques where slug = 'demo-masjid-test';
  if mid is not null then raise notice 'Demo masjid already exists (%). Nothing added.', mid; return; end if;

  insert into public.mosques (slug, name_en, area_en, address_en, lat, lng, phone, women_section, wudu_area, parking, wheelchair_access, air_conditioned, status, verified_at, times_updated_at, demo)
  values ('demo-masjid-test', 'Demo Masjid (test)', 'Electronic City (demo)', 'For testing only. Seen by super admins.', 12.8399, 77.6770, '+91 90000 00000', true, true, true, true, false, 'verified', now(), now(), true)
  returning id into mid;

  insert into public.mosque_admins (user_id, mosque_id) select user_id, mid from public.app_admins on conflict do nothing;

  -- namaz times (Hanafi Asr), Jumah with three jamats
  insert into public.prayer_times (mosque_id, prayer, shift, azan, jamat, jamat2, jamat3, effective_from) values
    (mid, 'fajr',    1, '05:10', '05:30', null, null, today),
    (mid, 'dhuhr',   1, '12:45', '13:15', null, null, today),
    (mid, 'asr',     1, '16:15', '16:30', null, null, today),
    (mid, 'maghrib', 1, '17:55', '18:00', null, null, today),
    (mid, 'isha',    1, '19:15', '19:30', '20:30', null, today),
    (mid, 'jumuah',  1, '12:30', '13:15', '13:45', '14:15', today);

  insert into public.announcements (mosque_id, body_en, pinned, expires_on) values
    (mid, 'Demo notice: Wudu area closed for cleaning on Saturday morning.', true, today + 14),
    (mid, 'Demo notice: Quran class for children after Asr, Monday to Thursday.', false, null);
  insert into public.events (mosque_id, title_en, details_en, event_date, event_time) values
    (mid, 'Demo: Bayan after Isha', 'Talk on the life of the Prophet ﷺ', today + 3, '20:00'),
    (mid, 'Demo: Blood donation camp', 'In the masjid hall, 9 am to 1 pm', today + 10, '09:00');
  insert into public.comments (mosque_id, author_name, body, status, moderated_by, moderated_at) values
    (mid, 'Imran', 'Is there parking for two-wheelers on Jumah?', 'approved', sup, now()),
    (mid, 'Committee', 'Yes, behind the madrasa building.', 'approved', sup, now()),
    (mid, 'Ayesha', 'Please add a ramp at the women''s entrance.', 'pending', null, null);
  insert into public.special_prayers (mosque_id, kind, on_date, jamats, place, note, created_by) values
    (mid, 'eid_fitr', date '2027-03-10', array['07:30','08:30']::time[], 'Masjid ground (demo)', 'Date depends on moon sighting', sup)
    on conflict do nothing;
  insert into public.ramadan (mosque_id, hijri_year, taraweeh, rakats, paras, khatm_date, itikaf, nights, note) values
    (mid, 1448, '20:15', 20, 1.5, date '2027-03-06', 'Register with the imam by 15 Ramadan', 'Odd nights: bayan after Taraweeh', 'Demo Ramadan details')
    on conflict do nothing;

  -- donations: switched on by the super admin
  insert into public.donation_settings (mosque_id, status, trust_name, upi_id, bank_name, account_last4, reg_no, contact_name, contact_phone, note, decided_by, decided_at)
  values (mid, 'on', 'Demo Masjid Trust (test)', 'demo.masjid@upi', 'Demo Bank', '0000', 'DEMO-0001', 'Demo treasurer', '+91 90000 00000', 'Test account. Do not pay.', sup, now());
  select id into a_gen from public.donation_appeals where mosque_id = mid and kind = 'simple' limit 1; -- the General fund made by phase 13

  insert into public.donation_appeals (mosque_id, kind, title, details, area_sqft, rate_sqft, musalla_sqft, status, sort)
    values (mid, 'area', 'First floor prayer hall (demo)', '4,000 sqft for 800 more musallis on Jumah', 4000, 2000, 5, 'live', 1) returning id into a_hall;
  insert into public.donation_appeals (mosque_id, kind, title, details, status, sort)
    values (mid, 'boq', 'Wudu khana & madrasa block (demo)', '2,400 sqft ground floor', 'live', 2) returning id into a_block;
  insert into public.donation_appeals (mosque_id, kind, title, details, target, status, sort)
    values (mid, 'simple', 'New carpets for the main hall (demo)', '68 rolls before Ramadan', 180000, 'live', 3) returning id into a_carpet;
  insert into public.donation_appeals (mosque_id, kind, title, details, target, status, sort)
    values (mid, 'simple', 'Water cooler (demo, waiting for approval)', 'Shows in Super admin → Donations → New appeals', 45000, 'pending', 4);

  insert into public.donation_items (appeal_id, mosque_id, category, subcat, name, spec, unit, units, rate, qty_needed, sort) values
    (a_block, mid, 'Civil work', 'Bricks & blocks', 'Red clay bricks', 'Standard 9 × 4 × 3 in', 'brick', 'bricks', 12, 150000, 1),
    (a_block, mid, 'Civil work', 'Bricks & blocks', 'Solid concrete blocks', '6 in', 'block', 'blocks', 48, 4000, 2),
    (a_block, mid, 'Civil work', 'Concrete', 'Cement', 'OPC 53 grade, 50 kg bag', 'bag', 'bags', 375, 2500, 3),
    (a_block, mid, 'Civil work', 'Concrete', 'M-sand', 'Plastering and concrete grade', 'tonne', 'tonnes', 1350, 320, 4),
    (a_block, mid, 'Civil work', 'Concrete', 'Jelly (20 mm aggregate)', 'For slab and beams', 'tonne', 'tonnes', 1150, 240, 5),
    (a_block, mid, 'Civil work', 'Steel', 'TMT steel bars 12 mm', 'Fe 550D', 'kg', 'kg', 68, 14000, 6),
    (a_block, mid, 'Flooring & paint', 'Flooring', 'Vitrified floor tiles', '2 × 2 ft', 'sqft', 'sqft', 55, 2400, 7),
    (a_block, mid, 'Flooring & paint', 'Paint', 'Exterior emulsion', '20 litre bucket', 'bucket', 'buckets', 6200, 18, 8),
    (a_block, mid, 'Doors & windows', 'Doors', 'Teak frame flush door', '7 × 3 ft', 'door', 'doors', 14500, 10, 9),
    (a_block, mid, 'Doors & windows', 'Windows', 'Aluminium sliding window', '4 × 4 ft', 'window', 'windows', 9800, 16, 10),
    (a_block, mid, 'Electrical', 'Lights & fans', 'LED tube light', '20 W', 'light', 'lights', 450, 80, 11),
    (a_block, mid, 'Electrical', 'Lights & fans', 'Ceiling fan', '1200 mm', 'fan', 'fans', 2900, 24, 12),
    (a_block, mid, 'Plumbing', 'Wudu area', 'Wudu tap', 'Brass, push type', 'tap', 'taps', 850, 40, 13),
    (a_block, mid, 'Plumbing', 'Pipes & tanks', 'Water tank', '2,000 litre', 'tank', 'tanks', 16500, 2, 14);
  select id into i_cem from public.donation_items where appeal_id = a_block and name = 'Cement';
  select id into i_brk from public.donation_items where appeal_id = a_block and name = 'Red clay bricks';
  select id into i_fan from public.donation_items where appeal_id = a_block and name = 'Ceiling fan';

  -- donations recorded by the committee (confirmed straight away)
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_block, 'item', i_cem, 'qty', 200)), 'kind', 'Al-Ameen Traders (demo)', true, null, null, null);
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_hall, 'amount', 500000)), 'cheque', 'Demo donor', false, null, null, null);
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_gen, 'amount', 23640)), 'cash', 'Jumah collection box', true, null, null, null);
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_carpet, 'amount', 60000)), 'bank', 'Demo family', true, null, null, null);
  -- donations made on the app (UPI): they wait for the committee's check
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_block, 'item', i_brk, 'qty', 1000), jsonb_build_object('appeal', a_block, 'item', i_fan, 'qty', 2)), 'app', 'Imran Pasha (demo)', true, 'his late father', '412345678901', 'demo-device-000000001');
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_hall, 'sqft', 10, 'label', '2 musalla places (10 sqft)')), 'app', 'Fatima (demo)', false, null, '412345678902', 'demo-device-000000002');
  perform public.make_donation(mid, jsonb_build_array(jsonb_build_object('appeal', a_carpet, 'amount', 2000)), 'app', 'Sameer (demo)', true, null, null, 'demo-device-000000003');
  -- one UPI donation already confirmed
  update public.donations set status = 'confirmed' where mosque_id = mid and donor_name = 'Sameer (demo)';

  insert into public.donation_updates (mosque_id, appeal_id, body) values
    (mid, a_block, 'Demo update: plinth beam finished. 200 cement bags used so far.');

  raise notice 'Demo masjid created: %', mid;
end $$;

-- To remove the demo masjid and everything in it, run:
-- delete from public.mosques where slug = 'demo-masjid-test';
