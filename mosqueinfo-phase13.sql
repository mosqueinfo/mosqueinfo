-- Mosque Info · Phase 13: donations.
-- Run in Supabase → SQL Editor after phases 1–12. Safe to run more than once.
--
-- Donations are OFF for every masjid. The committee asks for them (with the trust's UPI and bank
-- details); a super admin checks the account and turns them on. Money goes by UPI QR straight to
-- the trust's own account: Mosque Info never holds it. The committee confirms each UPI payment
-- against its bank messages, and records cash, cheques, bank transfers and materials given directly.
--
-- Appeals are of three kinds:
--   simple – an amount for one need (water cooler, monthly costs)
--   area   – a building sponsored per sqft, or per musalla place (= a few sqft)
--   boq    – a building's bill of quantities: bricks, cement, steel… people pick items and quantities
-- Every new appeal waits for the super admin before visitors see it.
-- A donation that is still waiting for the committee's check holds its quantities for 3 days.

-- =============================== tables ===============================
create table if not exists public.donation_settings (
  mosque_id     uuid primary key references public.mosques(id) on delete cascade,
  status        text not null default 'requested' check (status in ('requested', 'on', 'off', 'rejected')),
  trust_name    text not null check (char_length(trust_name) between 3 and 120),
  upi_id        text not null check (upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,40}$'),
  bank_name     text check (char_length(bank_name) <= 80),
  account_last4 text check (account_last4 ~ '^[0-9]{4}$'),
  reg_no        text check (char_length(reg_no) <= 80),
  contact_name  text check (char_length(contact_name) <= 80),
  contact_phone text check (char_length(contact_phone) <= 20),
  note          text check (char_length(note) <= 500),        -- the committee's note to the super admin
  admin_note    text check (char_length(admin_note) <= 500),  -- the super admin's reason (rejected / turned off)
  pending       jsonb,                                         -- new payment details waiting for the super admin
  paused        boolean not null default false,                -- the committee can pause donations themselves
  receipt_seq   integer not null default 0,
  requested_by  uuid default auth.uid(),
  requested_at  timestamptz not null default now(),
  decided_by    uuid,
  decided_at    timestamptz
);

create table if not exists public.donation_appeals (
  id           uuid primary key default gen_random_uuid(),
  mosque_id    uuid not null references public.mosques(id) on delete cascade,
  kind         text not null check (kind in ('simple', 'area', 'boq')),
  title        text not null check (char_length(title) between 3 and 120),
  details      text check (char_length(details) <= 600),
  target       numeric(14,2) check (target >= 0),          -- simple: 0 or empty = no target (general fund)
  area_sqft    numeric(12,2) check (area_sqft > 0),        -- area
  rate_sqft    numeric(12,2) check (rate_sqft > 0),
  musalla_sqft numeric(6,2)  check (musalla_sqft > 0),
  photo_path   text,
  status       text not null default 'pending' check (status in ('pending', 'live', 'hidden', 'closed')),
  approved     boolean not null default false,
  admin_note   text check (char_length(admin_note) <= 500),
  sort         integer not null default 0,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  check (kind <> 'area' or (area_sqft is not null and rate_sqft is not null))
);
create index if not exists donation_appeals_mosque_idx on public.donation_appeals (mosque_id, sort);

create table if not exists public.donation_items (
  id         uuid primary key default gen_random_uuid(),
  appeal_id  uuid not null references public.donation_appeals(id) on delete cascade,
  mosque_id  uuid not null references public.mosques(id) on delete cascade,
  category   text not null check (char_length(category) between 1 and 60),
  subcat     text check (char_length(subcat) <= 60),
  name       text not null check (char_length(name) between 1 and 80),
  spec       text check (char_length(spec) <= 120),
  unit       text not null check (char_length(unit) between 1 and 20),   -- bag
  units      text check (char_length(units) <= 20),                      -- bags
  rate       numeric(12,2) not null check (rate > 0),
  qty_needed numeric(14,2) not null check (qty_needed > 0),
  photo_path text,
  sort       integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists donation_items_appeal_idx on public.donation_items (appeal_id, sort);

create table if not exists public.donations (
  id           uuid primary key default gen_random_uuid(),
  mosque_id    uuid not null references public.mosques(id) on delete cascade,
  receipt_no   text,
  source       text not null default 'app' check (source in ('app', 'cash', 'cheque', 'bank', 'kind')),
  status       text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  donor_name   text check (char_length(donor_name) <= 80),
  show_name    boolean not null default true,
  in_name_of   text check (char_length(in_name_of) <= 120),
  utr          text check (utr ~ '^[0-9A-Za-z]{0,30}$'),
  total        numeric(14,2) not null default 0,
  device_id    text check (char_length(device_id) <= 64),
  user_id      uuid default auth.uid(),
  entered_by   uuid,
  confirmed_by uuid,
  confirmed_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists donations_mosque_idx on public.donations (mosque_id, created_at desc);
create index if not exists donations_device_idx on public.donations (device_id, created_at desc);

create table if not exists public.donation_lines (
  id          uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations(id) on delete cascade,
  appeal_id   uuid not null references public.donation_appeals(id) deferrable initially deferred,   -- an appeal or item people gave to can't be deleted
  item_id     uuid references public.donation_items(id) deferrable initially deferred,
  qty         numeric(14,2),
  sqft        numeric(12,2),
  label       text check (char_length(label) <= 160),
  amount      numeric(14,2) not null check (amount > 0)
);
create index if not exists donation_lines_donation_idx on public.donation_lines (donation_id);
create index if not exists donation_lines_appeal_idx on public.donation_lines (appeal_id);

create table if not exists public.donation_updates (
  id         uuid primary key default gen_random_uuid(),
  mosque_id  uuid not null references public.mosques(id) on delete cascade,
  appeal_id  uuid references public.donation_appeals(id) on delete set null,
  body       text not null check (char_length(body) between 3 and 600),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists donation_updates_mosque_idx on public.donation_updates (mosque_id, created_at desc);

-- =============================== helpers ===============================
create or replace function public.donations_on(p_mosque uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.donation_settings where mosque_id = p_mosque and status = 'on' and not paused);
$$;

create or replace function public.appeal_visible(p_appeal uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.donation_appeals a
                 where a.id = p_appeal and a.status in ('live', 'closed') and public.donations_on(a.mosque_id));
$$;

-- =============================== guards ===============================
-- A committee can ask (status 'requested') but only a super admin can turn donations on or off.
-- While on, new payment details go to "pending" for the super admin and the old ones stay in use.
-- The committee can pause and resume (paused) without asking.
create or replace function public.guard_donation_settings()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_super() or current_setting('mf.donating', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'requested'; new.pending := null; new.admin_note := null; new.receipt_seq := 0; new.paused := false;
    new.decided_by := null; new.decided_at := null; new.requested_by := auth.uid(); new.requested_at := now();
    return new;
  end if;
  new.receipt_seq := old.receipt_seq; new.admin_note := old.admin_note; new.decided_by := old.decided_by; new.decided_at := old.decided_at;
  if old.status = 'on' then
    new.status := 'on';
    if (new.trust_name, new.upi_id, new.bank_name, new.account_last4, new.reg_no)
       is distinct from (old.trust_name, old.upi_id, old.bank_name, old.account_last4, old.reg_no) then
      new.pending := jsonb_build_object('trust_name', new.trust_name, 'upi_id', new.upi_id, 'bank_name', new.bank_name,
                                        'account_last4', new.account_last4, 'reg_no', new.reg_no, 'at', now());
      new.trust_name := old.trust_name; new.upi_id := old.upi_id; new.bank_name := old.bank_name;
      new.account_last4 := old.account_last4; new.reg_no := old.reg_no;
    else
      new.pending := old.pending;
    end if;
  else
    -- requested, rejected or turned off by the super admin: any edit asks again; it never switches on
    new.status := 'requested'; new.pending := null;
    if old.status <> 'requested' then new.requested_at := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists donation_settings_guard on public.donation_settings;
create trigger donation_settings_guard before insert or update on public.donation_settings
  for each row execute function public.guard_donation_settings();

-- When donations are first turned on, the masjid gets a "General masjid fund" for any amount.
create or replace function public.ensure_general_fund()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'on' and not exists (select 1 from public.donation_appeals a where a.mosque_id = new.mosque_id and a.kind = 'simple' and coalesce(a.target, 0) = 0) then
    insert into public.donation_appeals (mosque_id, kind, title, details, status, approved, sort)
    values (new.mosque_id, 'simple', 'General masjid fund', 'Used wherever the committee needs it most', 'live', true, 1000);
  end if;
  return new;
end $$;
drop trigger if exists donation_settings_general on public.donation_settings;
create trigger donation_settings_general after insert or update of status on public.donation_settings
  for each row execute function public.ensure_general_fund();

-- New appeals wait for the super admin. The committee can close or reopen an approved appeal; only
-- a super admin approves or hides.
create or replace function public.guard_donation_appeal()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_super() then
    if new.status = 'live' then new.approved := true; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then new.status := 'pending'; new.approved := false; new.admin_note := null; new.created_by := auth.uid(); return new; end if;
  new.approved := old.approved; new.admin_note := old.admin_note; new.mosque_id := old.mosque_id; new.kind := old.kind;
  if old.status = 'hidden' then new.status := 'hidden';
  elsif new.status not in ('live', 'closed', 'pending') then new.status := old.status;
  elsif new.status = 'live' and not old.approved then new.status := 'pending';
  end if;
  return new;
end $$;
drop trigger if exists donation_appeals_guard on public.donation_appeals;
create trigger donation_appeals_guard before insert or update on public.donation_appeals
  for each row execute function public.guard_donation_appeal();

-- items always belong to their appeal's masjid
create or replace function public.stamp_donation_item()
returns trigger language plpgsql set search_path = '' as $$
begin
  select a.mosque_id into new.mosque_id from public.donation_appeals a where a.id = new.appeal_id;
  return new;
end $$;
drop trigger if exists donation_items_stamp on public.donation_items;
create trigger donation_items_stamp before insert or update on public.donation_items
  for each row execute function public.stamp_donation_item();

-- the committee only confirms or rejects; amounts and lines never change after a donation is made
create or replace function public.guard_donation()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_super() or current_setting('mf.donating', true) = '1' then return new; end if;
  if (new.mosque_id, new.receipt_no, new.source, new.total, new.donor_name, new.show_name, new.in_name_of, new.utr, new.device_id, new.user_id, new.created_at)
     is distinct from (old.mosque_id, old.receipt_no, old.source, old.total, old.donor_name, old.show_name, old.in_name_of, old.utr, old.device_id, old.user_id, old.created_at) then
    raise exception 'A donation can only be confirmed or rejected';
  end if;
  if new.status is distinct from old.status then new.confirmed_by := auth.uid(); new.confirmed_at := now(); end if;
  return new;
end $$;
drop trigger if exists donations_guard on public.donations;
create trigger donations_guard before update on public.donations
  for each row execute function public.guard_donation();

-- =============================== row level security ===============================
alter table public.donation_settings enable row level security;
alter table public.donation_appeals  enable row level security;
alter table public.donation_items    enable row level security;
alter table public.donations         enable row level security;
alter table public.donation_lines    enable row level security;
alter table public.donation_updates  enable row level security;

drop policy if exists ds_read on public.donation_settings;
create policy ds_read on public.donation_settings for select to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists ds_insert on public.donation_settings;
create policy ds_insert on public.donation_settings for insert to authenticated
  with check (public.is_super() or (public.is_mosque_admin(mosque_id) and public.mosque_is_verified(mosque_id)));
drop policy if exists ds_update on public.donation_settings;
create policy ds_update on public.donation_settings for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists ds_delete on public.donation_settings;
create policy ds_delete on public.donation_settings for delete to authenticated using (public.is_super());

drop policy if exists da_read on public.donation_appeals;
create policy da_read on public.donation_appeals for select
  using ((status in ('live', 'closed') and public.donations_on(mosque_id)) or public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists da_write on public.donation_appeals;
create policy da_write on public.donation_appeals for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));

drop policy if exists di_read on public.donation_items;
create policy di_read on public.donation_items for select
  using (public.appeal_visible(appeal_id) or public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists di_write on public.donation_items;
create policy di_write on public.donation_items for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id))
  with check (public.is_super() or public.is_mosque_admin((select a.mosque_id from public.donation_appeals a where a.id = appeal_id)));

-- visitors see donations only through the functions below (names hidden when asked, no UTRs)
drop policy if exists dn_read on public.donations;
create policy dn_read on public.donations for select to authenticated using (public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists dn_decide on public.donations;
create policy dn_decide on public.donations for update to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists dn_delete on public.donations;
create policy dn_delete on public.donations for delete to authenticated using (public.is_super());

drop policy if exists dl_read on public.donation_lines;
create policy dl_read on public.donation_lines for select to authenticated
  using (exists (select 1 from public.donations d where d.id = donation_id and (public.is_super() or public.is_mosque_admin(d.mosque_id))));

drop policy if exists du_read on public.donation_updates;
create policy du_read on public.donation_updates for select using (public.donations_on(mosque_id) or public.is_super() or public.is_mosque_admin(mosque_id));
drop policy if exists du_write on public.donation_updates;
create policy du_write on public.donation_updates for all to authenticated
  using (public.is_super() or public.is_mosque_admin(mosque_id)) with check (public.is_super() or public.is_mosque_admin(mosque_id));

-- =============================== numbers ===============================
-- Which masjids take donations (for the Donate button)
create or replace function public.donation_mosques()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select mosque_id from public.donation_settings where status = 'on' and not paused;
$$;

-- Where the money goes, shown to donors
create or replace function public.donation_info(p_mosque uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('trust_name', s.trust_name, 'upi_id', s.upi_id, 'bank_name', s.bank_name,
                            'account_last4', s.account_last4, 'reg_no', s.reg_no, 'code', m.code)
  from public.donation_settings s join public.mosques m on m.id = s.mosque_id
  where s.mosque_id = p_mosque and s.status = 'on' and not s.paused;
$$;

-- Totals per appeal (on app / offline / waiting), per material, and sqft taken.
-- "Waiting" counts UPI donations not yet checked, for 3 days.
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
    'count',   (select count(*) from public.donations d where d.mosque_id = p_mosque and d.status = 'confirmed'));
$$;

-- The latest donations, as visitors see them
create or replace function public.donation_feed(p_mosque uuid, p_limit integer default 30)
returns table (id uuid, name text, in_name_of text, source text, status text, total numeric, what text, appeal_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.id, case when d.show_name then nullif(d.donor_name, '') end, d.in_name_of, d.source, d.status, d.total,
         (select string_agg(coalesce(dl.label, ''), ', ') from public.donation_lines dl where dl.donation_id = d.id),
         (select dl.appeal_id from public.donation_lines dl where dl.donation_id = d.id limit 1),
         d.created_at
  from public.donations d
  where d.mosque_id = p_mosque and public.donations_on(p_mosque)
    and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'))
  order by d.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;

-- A receipt, opened by its id (a long random number that only the donor has)
create or replace function public.donation_receipt(p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', d.id, 'receipt_no', d.receipt_no, 'status', d.status, 'source', d.source, 'total', d.total,
    'donor_name', d.donor_name, 'in_name_of', d.in_name_of, 'utr', d.utr, 'created_at', d.created_at, 'confirmed_at', d.confirmed_at,
    'mosque_id', d.mosque_id, 'mosque', m.name_en, 'area', m.area_en,
    'trust_name', s.trust_name, 'upi_id', s.upi_id, 'bank_name', s.bank_name, 'account_last4', s.account_last4, 'reg_no', s.reg_no,
    'lines', (select jsonb_agg(jsonb_build_object('label', dl.label, 'amount', dl.amount, 'appeal', a.title, 'kind', a.kind, 'qty', dl.qty, 'sqft', dl.sqft,
                                     'item', i.name, 'unit', i.unit, 'units', i.units, 'rate', i.rate,
                                     'photo_path', coalesce(i.photo_path, case when i.id is null then a.photo_path end)) order by dl.amount desc)
              from public.donation_lines dl join public.donation_appeals a on a.id = dl.appeal_id
              left join public.donation_items i on i.id = dl.item_id where dl.donation_id = d.id))
  from public.donations d join public.mosques m on m.id = d.mosque_id left join public.donation_settings s on s.mosque_id = d.mosque_id
  where d.id = p_id;
$$;

-- =============================== making a donation ===============================
-- p_lines: [{appeal, item?, qty?, sqft?, amount?, label?}]. Amounts for materials and sqft are worked
-- out here from the committee's rates, never taken from the phone.
create or replace function public.make_donation(p_mosque uuid, p_lines jsonb, p_source text, p_name text, p_show boolean,
                                                p_in_name text, p_utr text, p_device text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x jsonb; ap public.donation_appeals; it public.donation_items;
  did uuid; tot numeric := 0; amt numeric; q numeric; sq numeric; lbl text; lft numeric; n integer; code text; seq integer;
  offline boolean := coalesce(p_source, 'app') <> 'app';
begin
  if offline then
    if not (public.is_super() or public.is_mosque_admin(p_mosque)) then raise exception 'Only the committee can record offline donations'; end if;
    if p_source not in ('cash', 'cheque', 'bank', 'kind') then raise exception 'Unknown source'; end if;
  else
    if not public.donations_on(p_mosque) then raise exception 'This masjid is not taking donations'; end if;
    select count(*) into n from public.donations where device_id = p_device and created_at > now() - interval '1 hour';
    if n >= 10 then raise exception 'Too many donations from this phone in an hour. Please try later.'; end if;
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 60 then raise exception 'Nothing to donate'; end if;

  perform set_config('mf.donating', '1', true);   -- lets this function past the guards (receipt number, total)
  update public.donation_settings set receipt_seq = receipt_seq + 1 where mosque_id = p_mosque returning receipt_seq into seq;
  if seq is null then raise exception 'This masjid is not set up for donations'; end if;
  select m.code into code from public.mosques m where m.id = p_mosque;
  insert into public.donations (mosque_id, receipt_no, source, status, donor_name, show_name, in_name_of, utr, device_id, user_id, entered_by, confirmed_by, confirmed_at)
  values (p_mosque, coalesce(code, 'MI') || '-' || to_char(now(), 'YY') || '-' || lpad(seq::text, 4, '0'),
          coalesce(p_source, 'app'), case when offline then 'confirmed' else 'pending' end,
          nullif(left(trim(p_name), 80), ''), coalesce(p_show, true), nullif(left(trim(p_in_name), 120), ''),
          nullif(regexp_replace(coalesce(p_utr, ''), '[^0-9A-Za-z]', '', 'g'), ''), left(p_device, 64), auth.uid(),
          case when offline then auth.uid() end, case when offline then auth.uid() end, case when offline then now() end)
  returning id into did;

  for x in select * from jsonb_array_elements(p_lines) loop
    select * into ap from public.donation_appeals where id = (x->>'appeal')::uuid and mosque_id = p_mosque;
    if ap.id is null then raise exception 'Unknown appeal'; end if;
    if not offline and ap.status <> 'live' then raise exception '"%" is not taking donations', ap.title; end if;
    q := null; sq := null; lbl := nullif(left(x->>'label', 160), '');
    if x ? 'item' and nullif(x->>'item', '') is not null then                     -- materials
      select * into it from public.donation_items where id = (x->>'item')::uuid and appeal_id = ap.id;
      if it.id is null then raise exception 'Unknown item'; end if;
      q := round((x->>'qty')::numeric, 2);
      if q is null or q <= 0 then raise exception 'Enter a quantity'; end if;
      select it.qty_needed - coalesce(sum(dl.qty), 0) into lft from public.donation_lines dl join public.donations d on d.id = dl.donation_id
        where dl.item_id = it.id and d.id <> did and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'));
      if q > lft then raise exception 'Only % % of % still needed', to_char(greatest(lft, 0), 'FM999999990.##'), coalesce(it.units, it.unit), it.name; end if;
      amt := q * it.rate;
      lbl := coalesce(lbl, trim(to_char(q, 'FM999999990.##')) || ' ' || case when q = 1 then it.unit else coalesce(it.units, it.unit) end || ' · ' || it.name);
    elsif ap.kind = 'area' and (x->>'sqft') is not null then                     -- sqft / musalla places
      sq := round((x->>'sqft')::numeric, 2);
      if sq is null or sq <= 0 then raise exception 'Enter the area'; end if;
      select ap.area_sqft - coalesce(sum(dl.sqft), 0) into lft from public.donation_lines dl join public.donations d on d.id = dl.donation_id
        where dl.appeal_id = ap.id and d.id <> did and (d.status = 'confirmed' or (d.status = 'pending' and d.created_at > now() - interval '3 days'));
      if sq > lft then raise exception 'Only % sqft still free', to_char(greatest(lft, 0), 'FM999999990.##'); end if;
      amt := sq * ap.rate_sqft;
      lbl := coalesce(lbl, trim(to_char(sq, 'FM999999990.##')) || ' sqft');
    else                                                                          -- an amount
      amt := round((x->>'amount')::numeric, 2);
      if ap.kind = 'area' and offline and ap.rate_sqft > 0 then                   -- money towards the building counts as sqft
        sq := floor(amt / ap.rate_sqft);
        select least(sq, ap.area_sqft - coalesce(sum(dl.sqft), 0)) into sq from public.donation_lines dl join public.donations d on d.id = dl.donation_id
          where dl.appeal_id = ap.id and d.id <> did and d.status <> 'rejected';
        if sq <= 0 then sq := null; end if;
      end if;
    end if;
    if amt is null or amt < 1 or amt > 10000000 then raise exception 'Enter an amount between ₹1 and ₹1,00,00,000'; end if;
    insert into public.donation_lines (donation_id, appeal_id, item_id, qty, sqft, label, amount)
    values (did, ap.id, it.id, q, sq, lbl, amt);
    tot := tot + amt; it := null;
  end loop;
  update public.donations set total = tot where id = did;
  perform set_config('mf.donating', '', true);
  return public.donation_receipt(did);
end $$;
revoke all on function public.make_donation(uuid, jsonb, text, text, boolean, text, text, text) from public;
grant execute on function public.make_donation(uuid, jsonb, text, text, boolean, text, text, text) to anon, authenticated;

-- A donor's own receipts on this phone
create or replace function public.my_donations(p_device text)
returns table (id uuid, receipt_no text, mosque text, total numeric, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.id, d.receipt_no, m.name_en, d.total, d.status, d.created_at
  from public.donations d join public.mosques m on m.id = d.mosque_id
  where d.device_id = p_device and char_length(p_device) >= 16 and d.source = 'app'
  order by d.created_at desc limit 50;
$$;

-- =============================== photos ===============================
-- Appeal and material photos are public; only the masjid's committee can add them, in its own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('donation-photos', 'donation-photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists don_photos_upload on storage.objects;
create policy don_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'donation-photos' and (public.is_super() or public.is_mosque_admin(public.safe_uuid((storage.foldername(name))[1]))));
drop policy if exists don_photos_delete on storage.objects;
create policy don_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'donation-photos' and (public.is_super() or public.is_mosque_admin(public.safe_uuid((storage.foldername(name))[1]))));
