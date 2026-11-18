-- Mosque Info · Phase 14: donation fixes (privacy, abuse limits, checks).
-- Run in Supabase → SQL Editor AFTER phase 13 and mosqueinfo-demo-masjid.sql. Safe to run more than once.
-- Run it BEFORE deploying the matching donate.js / admin console (they send checked_rev and call donation_quote).
--
--  1. donation_receipt(p_id, p_device): full details (name, "in the name of", UTR) only for super admins, the
--     masjid's committee, the signed-in user who gave it, or the phone that made it (p_device). Anyone else gets a
--     short version: no UTR, no "in the name of", name only if the donor chose to show it. Old 1-argument version dropped.
--     donation_feed no longer hands out donation ids, and hides "in the name of" when the donor hid their name.
--  2. make_donation limits for UPI donations: phone id must be 16+ characters; 5 per phone and 5 per internet address
--     an hour; per masjid at most 20 unchecked UPI donations an hour and 60 waiting in all; one unchecked donation can
--     hold at most half of what is still needed of an item / of the floor (or all of it when that is worth ₹25,000 or
--     less). Remaining quantities are read under a lock. Restoring a cancelled donation re-checks what is left.
--  3. Labels for materials and sqft are always built here; a donor's own label only for plain amounts (80 characters).
--  4. guard_donation: confirmed_by / confirmed_at are set here when a donation is confirmed; entered_by never changes.
--  5. Receipt numbers no longer cut off after 9999.
--  6. donation_settings.details_rev / checked_rev: turning donations on needs the version of the payment details
--     the super admin looked at (checked_rev = details_rev), else 'details_changed'.
--  7. A committee editing an approved appeal (title, details, target, area, rate, musalla size, photo), or adding /
--     changing a material (name, unit, rate, photo, more quantity) sends the appeal back to the super admin.
--  8. Demo masjids stay hidden from visitors everywhere (mosque_is_verified, donations_on, donation_info,
--     donation_totals, donation_feed, donation_receipt, mosque_summaries); only a super admin can set mosques.demo.
--  9. donation_quote(p_mosque, p_lines): the server's price for a basket before the donor pays (nothing saved).
-- 10. Several UPI references for one donation (paid in parts): p_utr "UTR1,UTR2,…" → utr + utr_more.

-- =============================== columns and tables ===============================
alter table public.donation_settings add column if not exists details_rev integer not null default 0;
alter table public.donation_settings add column if not exists checked_rev integer;
alter table public.donations add column if not exists utr_more text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'donations_utr_more_check') then
    alter table public.donations add constraint donations_utr_more_check check (utr_more ~ '^[0-9A-Za-z ]{0,200}$');
  end if;
end $$;

-- internet addresses of recent UPI donations, hashed; nobody can read this table (no policies)
create table if not exists public.donation_hits (
  ip_hash   text not null,
  mosque_id uuid,
  at        timestamptz not null default now()
);
create index if not exists donation_hits_ip_idx on public.donation_hits (ip_hash, at);
create index if not exists donation_hits_at_idx on public.donation_hits (at);
alter table public.donation_hits enable row level security;
revoke all on public.donation_hits from anon, authenticated;

-- =============================== demo masjids (8) ===============================
-- A demo masjid is seen only by super admins and its own committee (same rule as the mosques_read policy).
create or replace function public.mosque_visible(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mosques m
                 where m.id = p_mosque and (not m.demo or public.is_super() or public.is_mosque_admin(m.id)));
$$;
revoke all on function public.mosque_visible(uuid) from public, anon, authenticated;

create or replace function public.mosque_is_verified(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mosques m
                 where m.id = p_mosque and m.status = 'verified'
                   and (not m.demo or public.is_super() or public.is_mosque_admin(m.id)));
$$;

create or replace function public.mosque_summaries()
returns table (mosque_id uuid, rating_avg numeric, rating_count integer, votes jsonb)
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
  where m.status = 'verified' and (not m.demo or public.is_super() or public.is_mosque_admin(m.id));
$$;

-- only a super admin can change status, slug, code, who added it, or the demo flag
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
    if new.demo is distinct from old.demo then
      raise exception 'Only a super admin can change the demo flag';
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

create or replace function public.donations_on(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.donation_settings where mosque_id = p_mosque and status = 'on' and not paused)
     and public.mosque_visible(p_mosque);
$$;

create or replace function public.donation_info(p_mosque uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('trust_name', s.trust_name, 'upi_id', s.upi_id, 'bank_name', s.bank_name,
                            'account_last4', s.account_last4, 'reg_no', s.reg_no, 'code', m.code)
  from public.donation_settings s join public.mosques m on m.id = s.mosque_id
  where s.mosque_id = p_mosque and s.status = 'on' and not s.paused
    and (not m.demo or public.is_super() or public.is_mosque_admin(m.id));
$$;

create or replace function public.donation_totals(p_mosque uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with l as (
    select dl.appeal_id, dl.item_id, coalesce(dl.qty, 0) qty, coalesce(dl.sqft, 0) sqft, dl.amount,
           case when d.status = 'confirmed' and d.source = 'app' then 'app'
                when d.status = 'confirmed' then 'off'
                else 'pend' end as k
    from public.donation_lines dl join public.donations d on d.id = dl.donation_id
    where d.mosque_id = p_mosque
      and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'))
  ), a as (
    select appeal_id, jsonb_build_object(
        'app',  coalesce(sum(amount) filter (where k = 'app'), 0),
        'off',  coalesce(sum(amount) filter (where k = 'off'), 0),
        'pend', coalesce(sum(amount) filter (where k = 'pend'), 0),
        'sqft', coalesce(sum(sqft) filter (where k <> 'pend'), 0),
        'sqft_pend', coalesce(sum(sqft) filter (where k = 'pend'), 0)) v
    from l group by appeal_id
  ), i as (
    select item_id, jsonb_build_object(
        'given', coalesce(sum(qty) filter (where k <> 'pend'), 0),
        'pend',  coalesce(sum(qty) filter (where k = 'pend'), 0)) v
    from l where item_id is not null group by item_id
  )
  select jsonb_build_object(
    'appeals', coalesce((select jsonb_object_agg(appeal_id, v) from a), '{}'::jsonb),
    'items',   coalesce((select jsonb_object_agg(item_id, v) from i), '{}'::jsonb),
    'count',   (select count(*) from public.donations d where d.mosque_id = p_mosque and d.status = 'confirmed'))
  where public.mosque_visible(p_mosque);
$$;

-- =============================== the feed and receipts (1) ===============================
-- no donation ids (they open receipts); "in the name of" only when the donor shows their name
drop function if exists public.donation_feed(uuid, integer);
create function public.donation_feed(p_mosque uuid, p_limit integer default 30)
returns table (name text, in_name_of text, source text, status text, total numeric, what text, appeal_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select case when d.show_name then nullif(d.donor_name, '') end, case when d.show_name then d.in_name_of end,
         d.source, d.status, d.total,
         (select string_agg(coalesce(dl.label, ''), ', ') from public.donation_lines dl where dl.donation_id = d.id),
         (select dl.appeal_id from public.donation_lines dl where dl.donation_id = d.id limit 1),
         d.created_at
  from public.donations d
  where d.mosque_id = p_mosque and public.donations_on(p_mosque)
    and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'))
  order by d.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;
revoke all on function public.donation_feed(uuid, integer) from public;
grant execute on function public.donation_feed(uuid, integer) to anon, authenticated;

drop function if exists public.donation_receipt(uuid);
create or replace function public.donation_receipt(p_id uuid, p_device text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d public.donations; own boolean; v jsonb;
begin
  select * into d from public.donations where id = p_id;
  if d.id is null then return null; end if;
  own := public.is_super() or public.is_mosque_admin(d.mosque_id)
          or (auth.uid() is not null and d.user_id = auth.uid())
          or (p_device is not null and char_length(p_device) >= 16 and d.device_id = p_device);
  if not own and not public.mosque_visible(d.mosque_id) then return null; end if;
  select jsonb_build_object(
    'id', d.id, 'receipt_no', d.receipt_no, 'status', d.status, 'source', d.source, 'total', d.total,
    'donor_name', case when own or d.show_name then d.donor_name end,
    'show_name', d.show_name,
    'in_name_of', case when own then d.in_name_of end,
    'utr', case when own then d.utr end, 'utr_more', case when own then d.utr_more end,
    'limited', not own,
    'created_at', d.created_at, 'confirmed_at', d.confirmed_at,
    'mosque_id', d.mosque_id, 'mosque', m.name_en, 'area', m.area_en,
    'trust_name', s.trust_name, 'upi_id', s.upi_id, 'bank_name', s.bank_name, 'account_last4', s.account_last4, 'reg_no', s.reg_no,
    'lines', (select jsonb_agg(jsonb_build_object('label', dl.label, 'amount', dl.amount, 'appeal', a.title, 'kind', a.kind, 'qty', dl.qty, 'sqft', dl.sqft,
                                     'item', i.name, 'unit', i.unit, 'units', i.units, 'rate', i.rate,
                                     'photo_path', coalesce(i.photo_path, case when i.id is null then a.photo_path end)) order by dl.amount desc)
              from public.donation_lines dl join public.donation_appeals a on a.id = dl.appeal_id
              left join public.donation_items i on i.id = dl.item_id where dl.donation_id = d.id))
  into v
  from public.mosques m left join public.donation_settings s on s.mosque_id = m.id
  where m.id = d.mosque_id;
  return v;
end $$;
revoke all on function public.donation_receipt(uuid, text) from public;
grant execute on function public.donation_receipt(uuid, text) to anon, authenticated;

-- =============================== limits and prices (2, 3, 9) ===============================
-- the caller's internet address, as a hash (null when not called through the API)
create or replace function public.request_ip_hash()
returns text language plpgsql stable set search_path = '' as $$
declare h json; ip text;
begin
  begin h := nullif(current_setting('request.headers', true), '')::json; exception when others then h := null; end;
  if h is null then return null; end if;
  ip := nullif(trim(coalesce(h->>'cf-connecting-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1))), '');
  return case when ip is null then null else md5('mosqueinfo-don:' || ip) end;
end $$;
revoke all on function public.request_ip_hash() from public, anon, authenticated;

-- why a UPI donation to this masjid can't be taken right now (null = fine)
create or replace function public.donation_limits(p_mosque uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare n_hour integer; n_all integer; n_ip integer; ip text := public.request_ip_hash();
begin
  select count(*) filter (where created_at > now() - interval '1 hour'), count(*) into n_hour, n_all
  from public.donations
  where mosque_id = p_mosque and source = 'app' and status = 'pending' and created_at > now() - interval '3 days';
  if n_hour >= 20 or n_all >= 60 then
    return 'Many donations to this masjid are waiting for the committee''s check. Please try again later.';
  end if;
  if ip is not null then
    select count(*) into n_ip from public.donation_hits where ip_hash = ip and at > now() - interval '1 hour';
    if n_ip >= 5 then return 'Too many donations from this internet connection in an hour. Please try later.'; end if;
  end if;
  return null;
end $$;
revoke all on function public.donation_limits(uuid) from public, anon, authenticated;

-- One unchecked UPI donation may hold at most half of what is still needed (rounded up),
-- or all of it when that is worth ₹25,000 or less.
create or replace function public.donation_hold_cap(p_left numeric, p_rate numeric)
returns numeric language sql immutable set search_path = '' as $$
  select case when p_left <= 0 then 0
              when p_left * p_rate <= 25000 then p_left
              else least(p_left, greatest(ceil(p_left / 2), floor(25000 / p_rate))) end;
$$;
revoke all on function public.donation_hold_cap(numeric, numeric) from public, anon, authenticated;

-- Prices a basket: [{appeal, item?, qty?, sqft?, mode?, amount?, label?}] → {total, lines:[{appeal, item, qty, sqft, label, amount}]}.
-- Amounts for materials and sqft come from the committee's rates, never from the phone. Raises an error if anything is wrong.
create or replace function public.donation_price(p_mosque uuid, p_lines jsonb, p_offline boolean, p_lock boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x jsonb; ap public.donation_appeals; it public.donation_items; aid uuid; iid uuid;
  amt numeric; q numeric; sq numeric; lbl text; lft numeric; cap numeric; k text; n numeric;
  used jsonb := '{}'::jsonb; outl jsonb := '[]'::jsonb; tot numeric := 0;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 60 then
    raise exception 'Nothing to donate';
  end if;
  for x in select * from jsonb_array_elements(p_lines) loop
    if jsonb_typeof(x) <> 'object' then raise exception 'Nothing to donate'; end if;
    ap := null; it := null; q := null; sq := null; amt := null; lbl := null;
    aid := public.safe_uuid(x->>'appeal');
    if p_lock then select * into ap from public.donation_appeals where id = aid and mosque_id = p_mosque for update;
    else select * into ap from public.donation_appeals where id = aid and mosque_id = p_mosque; end if;
    if ap.id is null then raise exception 'Unknown appeal'; end if;
    if not p_offline and ap.status <> 'live' then raise exception '"%" is not taking donations', ap.title; end if;

    if nullif(x->>'item', '') is not null then                                     -- materials
      iid := public.safe_uuid(x->>'item');
      if p_lock then select * into it from public.donation_items where id = iid and appeal_id = ap.id for update;
      else select * into it from public.donation_items where id = iid and appeal_id = ap.id; end if;
      if it.id is null then raise exception 'Unknown item'; end if;
      q := round((x->>'qty')::numeric, 2);
      if q is null or q <= 0 then raise exception 'Enter a quantity'; end if;
      k := 'i:' || it.id;
      select it.qty_needed - coalesce(sum(dl.qty), 0) into lft from public.donation_lines dl join public.donations d on d.id = dl.donation_id
        where dl.item_id = it.id and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'));
      n := coalesce((used->>k)::numeric, 0) + q;
      if n > lft then raise exception 'Only % % of % still needed', trim_scale(round(greatest(lft, 0), 2)), coalesce(it.units, it.unit), it.name; end if;
      cap := public.donation_hold_cap(lft, it.rate);
      if not p_offline and n > cap then
        raise exception 'Until the committee checks it, one donation can hold at most % % of %', trim_scale(round(cap, 2)), case when cap = 1 then it.unit else coalesce(it.units, it.unit) end, it.name;
      end if;
      used := jsonb_set(used, array[k], to_jsonb(n));
      amt := q * it.rate;
      lbl := trim_scale(q)::text || ' ' || case when q = 1 then it.unit else coalesce(it.units, it.unit) end || ' · ' || it.name;
    elsif ap.kind = 'area' and (x->>'sqft') is not null then                       -- sqft / musalla places
      sq := round((x->>'sqft')::numeric, 2);
      if sq is null or sq <= 0 then raise exception 'Enter the area'; end if;
      k := 'a:' || ap.id;
      select ap.area_sqft - coalesce(sum(dl.sqft), 0) into lft from public.donation_lines dl join public.donations d on d.id = dl.donation_id
        where dl.appeal_id = ap.id and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'));
      n := coalesce((used->>k)::numeric, 0) + sq;
      if n > lft then raise exception 'Only % sqft still free', trim_scale(round(greatest(lft, 0), 2)); end if;
      cap := public.donation_hold_cap(lft, ap.rate_sqft);
      if not p_offline and n > cap then
        raise exception 'Until the committee checks it, one donation can hold at most % sqft', trim_scale(round(cap, 2));
      end if;
      used := jsonb_set(used, array[k], to_jsonb(n));
      amt := sq * ap.rate_sqft;
      if x->>'mode' = 'mu' and ap.musalla_sqft > 0 and mod(sq, ap.musalla_sqft) = 0 then
        n := sq / ap.musalla_sqft;
        lbl := trim_scale(n)::text || ' musalla ' || case when n = 1 then 'place' else 'places' end || ' (' || trim_scale(sq)::text || ' sqft)';
      else
        lbl := trim_scale(sq)::text || ' sqft';
      end if;
    else                                                                            -- an amount
      amt := round((x->>'amount')::numeric, 2);
      lbl := nullif(left(trim(coalesce(x->>'label', '')), 80), '');
      if ap.kind = 'area' and p_offline and ap.rate_sqft > 0 and amt > 0 then       -- money towards the building counts as sqft
        sq := floor(amt / ap.rate_sqft);
        select least(sq, ap.area_sqft - coalesce(sum(dl.sqft), 0)) into sq from public.donation_lines dl join public.donations d on d.id = dl.donation_id
          where dl.appeal_id = ap.id and d.status <> 'rejected';
        if sq <= 0 then sq := null; end if;
      end if;
    end if;
    if amt is null or amt < 1 or amt > 10000000 then raise exception 'Enter an amount between ₹1 and ₹1,00,00,000'; end if;
    outl := outl || jsonb_build_array(jsonb_build_object('appeal', ap.id, 'item', it.id, 'qty', q, 'sqft', sq, 'label', lbl, 'amount', amt));
    tot := tot + amt;
  end loop;
  return jsonb_build_object('total', tot, 'lines', outl);
end $$;
revoke all on function public.donation_price(uuid, jsonb, boolean, boolean) from public, anon, authenticated;

-- What the donor will pay, checked before they see the QR. Nothing is saved or held.
create or replace function public.donation_quote(p_mosque uuid, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; e text;
begin
  if not public.donations_on(p_mosque) then return jsonb_build_object('error', 'This masjid is not taking donations'); end if;
  e := public.donation_limits(p_mosque);
  if e is not null then return jsonb_build_object('error', e); end if;
  begin
    r := public.donation_price(p_mosque, p_lines, false, false);
  exception when others then
    return jsonb_build_object('error', sqlerrm);
  end;
  return jsonb_build_object('total', r->'total', 'error', null,
    'lines', (select jsonb_agg(jsonb_build_object('appeal', l->'appeal', 'label', l->'label', 'amount', l->'amount')) from jsonb_array_elements(r->'lines') l));
end $$;
revoke all on function public.donation_quote(uuid, jsonb) from public;
grant execute on function public.donation_quote(uuid, jsonb) to anon, authenticated;

-- =============================== making a donation (2, 3, 5, 10) ===============================
create or replace function public.make_donation(p_mosque uuid, p_lines jsonb, p_source text, p_name text, p_show boolean,
                                                p_in_name text, p_utr text, p_device text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  did uuid; n integer; code text; seq integer; pr jsonb; e text; ip text; utrs text[];
  offline boolean := coalesce(p_source, 'app') <> 'app';
begin
  if offline then
    if not (public.is_super() or public.is_mosque_admin(p_mosque)) then raise exception 'Only the committee can record offline donations'; end if;
    if p_source not in ('cash', 'cheque', 'bank', 'kind') then raise exception 'Unknown source'; end if;
  else
    if not public.donations_on(p_mosque) then raise exception 'This masjid is not taking donations'; end if;
    if p_device is null or char_length(p_device) < 16 or char_length(p_device) > 64 then raise exception 'Please reload the page and try again'; end if;
  end if;

  perform set_config('mf.donating', '1', true);   -- lets this function past the settings guard (receipt number)
  -- one donation at a time per masjid: this row lock makes every check below see the donations made just before
  update public.donation_settings set receipt_seq = receipt_seq + 1 where mosque_id = p_mosque returning receipt_seq into seq;
  if seq is null then raise exception 'This masjid is not set up for donations'; end if;

  if not offline then
    select count(*) into n from public.donations where device_id = p_device and created_at > now() - interval '1 hour';
    if n >= 5 then raise exception 'Too many donations from this phone in an hour. Please try later.'; end if;
    e := public.donation_limits(p_mosque);
    if e is not null then raise exception '%', e; end if;
  end if;

  pr := public.donation_price(p_mosque, p_lines, offline, true);

  -- UPI references: "UTR1,UTR2,…" when paid in parts. The first is the main one.
  select array_agg(t) into utrs from (
    select left(regexp_replace(p, '[^0-9A-Za-z]', '', 'g'), 30) t
    from unnest(regexp_split_to_array(coalesce(p_utr, ''), '[,;]')) p) z
  where t <> '';
  select m.code into code from public.mosques m where m.id = p_mosque;
  insert into public.donations (mosque_id, receipt_no, source, status, donor_name, show_name, in_name_of, utr, utr_more, total, device_id, user_id, entered_by, confirmed_by, confirmed_at)
  values (p_mosque, coalesce(code, 'MI') || '-' || to_char(now(), 'YY') || '-' || lpad(seq::text, greatest(4, length(seq::text)), '0'),
          coalesce(p_source, 'app'), case when offline then 'confirmed' else 'pending' end,
          nullif(left(trim(p_name), 80), ''), coalesce(p_show, true), nullif(left(trim(p_in_name), 120), ''),
          utrs[1], nullif(left(array_to_string(utrs[2:7], ' '), 200), ''),
          (pr->>'total')::numeric, left(p_device, 64), auth.uid(),
          case when offline then auth.uid() end, case when offline then auth.uid() end, case when offline then now() end)
  returning id into did;

  insert into public.donation_lines (donation_id, appeal_id, item_id, qty, sqft, label, amount)
  select did, (l->>'appeal')::uuid, (l->>'item')::uuid, (l->>'qty')::numeric, (l->>'sqft')::numeric, l->>'label', (l->>'amount')::numeric
  from jsonb_array_elements(pr->'lines') l;

  if not offline then
    ip := public.request_ip_hash();
    if ip is not null then
      delete from public.donation_hits where at < now() - interval '1 day';
      insert into public.donation_hits (ip_hash, mosque_id) values (ip, p_mosque);
    end if;
  end if;
  perform set_config('mf.donating', '', true);
  return public.donation_receipt(did, p_device);
end $$;
revoke all on function public.make_donation(uuid, jsonb, text, text, boolean, text, text, text) from public;
grant execute on function public.make_donation(uuid, jsonb, text, text, boolean, text, text, text) to anon, authenticated;

-- =============================== guards (4, 6, 7) ===============================
-- the committee only confirms or rejects; amounts and lines never change after a donation is made.
-- confirmed_by / confirmed_at are stamped here; entered_by never changes. Restoring a cancelled donation
-- checks that what it gave is still needed.
create or replace function public.guard_donation()
returns trigger language plpgsql set search_path = '' as $$
declare l record; lft numeric;
begin
  if current_setting('mf.donating', true) = '1' then return new; end if;
  if not public.is_super() then
    if (new.mosque_id, new.receipt_no, new.source, new.total, new.donor_name, new.show_name, new.in_name_of, new.utr, new.utr_more, new.device_id, new.user_id, new.created_at)
       is distinct from (old.mosque_id, old.receipt_no, old.source, old.total, old.donor_name, old.show_name, old.in_name_of, old.utr, old.utr_more, old.device_id, old.user_id, old.created_at) then
      raise exception 'A donation can only be confirmed or rejected';
    end if;
  end if;
  new.entered_by := old.entered_by;
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    new.confirmed_by := auth.uid(); new.confirmed_at := now();
  else
    new.confirmed_by := old.confirmed_by; new.confirmed_at := old.confirmed_at;
  end if;
  if old.status = 'rejected' and new.status <> 'rejected' then
    -- same lock as make_donation, so a restore and a new donation can't both take the last bags
    perform 1 from public.donation_settings where mosque_id = new.mosque_id for update;
    for l in select dl.item_id, dl.appeal_id, dl.qty, dl.sqft from public.donation_lines dl where dl.donation_id = new.id loop
      if l.item_id is not null and l.qty is not null then
        select i.qty_needed - coalesce((select sum(dl.qty) from public.donation_lines dl join public.donations d on d.id = dl.donation_id
                 where dl.item_id = i.id and d.id <> new.id and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'))), 0)
          into lft from public.donation_items i where i.id = l.item_id;
        if l.qty > coalesce(lft, 0) then raise exception 'This can''t be restored: only % still needed of that material', trim_scale(round(greatest(lft, 0), 2)); end if;
      elsif l.sqft is not null then
        select a.area_sqft - coalesce((select sum(dl.sqft) from public.donation_lines dl join public.donations d on d.id = dl.donation_id
                 where dl.appeal_id = a.id and d.id <> new.id and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'))), 0)
          into lft from public.donation_appeals a where a.id = l.appeal_id;
        if lft is not null and l.sqft > lft then raise exception 'This can''t be restored: only % sqft still free', trim_scale(round(greatest(lft, 0), 2)); end if;
      end if;
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists donations_guard on public.donations;
create trigger donations_guard before update on public.donations
  for each row execute function public.guard_donation();

-- details_rev counts changes to the payment details; turning donations on needs the version that was checked.
-- Runs after donation_settings_guard (triggers run in name order).
create or replace function public.donation_settings_rev()
returns trigger language plpgsql set search_path = '' as $$
declare changed boolean;
begin
  if tg_op = 'INSERT' then
    new.details_rev := 0; new.checked_rev := case when public.is_super() then new.checked_rev end;
    return new;
  end if;
  changed := (new.trust_name, new.upi_id, new.bank_name, new.account_last4, new.reg_no)
             is distinct from (old.trust_name, old.upi_id, old.bank_name, old.account_last4, old.reg_no);
  new.details_rev := old.details_rev + case when changed then 1 else 0 end;
  if not public.is_super() then new.checked_rev := old.checked_rev; end if;
  if new.status = 'on' and old.status is distinct from 'on' and not changed
     and current_setting('mf.donating', true) is distinct from '1'
     and new.checked_rev is distinct from old.details_rev then
    raise exception 'details_changed';
  end if;
  return new;
end $$;
drop trigger if exists donation_settings_rev on public.donation_settings;
create trigger donation_settings_rev before insert or update on public.donation_settings
  for each row execute function public.donation_settings_rev();

-- New appeals wait for the super admin. A committee editing an approved appeal sends it back for a check.
-- The committee can close or reopen an approved appeal; only a super admin approves or hides.
create or replace function public.guard_donation_appeal()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_super() then
    if new.status = 'live' then new.approved := true; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then new.status := 'pending'; new.approved := false; new.admin_note := null; new.created_by := auth.uid(); return new; end if;
  new.approved := old.approved; new.admin_note := old.admin_note; new.mosque_id := old.mosque_id; new.kind := old.kind; new.created_by := old.created_by;
  if old.status = 'hidden' then new.status := 'hidden';
  elsif new.status not in ('live', 'closed', 'pending') then new.status := old.status;
  elsif new.status = 'live' and not old.approved then new.status := 'pending';
  end if;
  if old.approved and new.status <> 'hidden'
     and (new.title, new.details, new.target, new.area_sqft, new.rate_sqft, new.musalla_sqft, new.photo_path)
         is distinct from (old.title, old.details, old.target, old.area_sqft, old.rate_sqft, old.musalla_sqft, old.photo_path) then
    new.status := 'pending';
  end if;
  if new.status = 'pending' then new.approved := false; end if;
  return new;
end $$;
drop trigger if exists donation_appeals_guard on public.donation_appeals;
create trigger donation_appeals_guard before insert or update on public.donation_appeals
  for each row execute function public.guard_donation_appeal();

-- A committee adding a material to an approved appeal, or changing its name, unit, rate, photo, or asking for
-- more of it, sends the appeal back to the super admin. Lowering the quantity or deleting needs no check.
create or replace function public.review_donation_item()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_super() then return null; end if;
  if tg_op = 'INSERT' or new.appeal_id is distinct from old.appeal_id
     or (new.name, new.unit, new.units, new.rate, new.photo_path) is distinct from (old.name, old.unit, old.units, old.rate, old.photo_path)
     or new.qty_needed > old.qty_needed then
    update public.donation_appeals set status = 'pending' where id = new.appeal_id and approved and status <> 'hidden';
  end if;
  return null;
end $$;
drop trigger if exists donation_items_review on public.donation_items;
create trigger donation_items_review after insert or update on public.donation_items
  for each row execute function public.review_donation_item();
