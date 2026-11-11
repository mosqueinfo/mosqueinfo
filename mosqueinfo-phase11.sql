-- Mosque Info · Phase 11: a short code for every mosque.
-- Run in Supabase → SQL Editor after phases 1–10. Safe to run more than once.
--
-- Each mosque gets a 6-character code such as K7M2QX. It is the mosque's short web address
-- (mosqueinfo.zeoez.io/K7M2QX) and the code a TV asks for at mosqueinfo.zeoez.io/tv.
-- Letters and digits that look alike (0/O, 1/I/L) are left out so codes are easy to read and type.

alter table public.mosques add column if not exists code text;

create or replace function public.new_mosque_code()
returns text language plpgsql volatile set search_path = '' as $$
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

create or replace function public.set_mosque_code()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.code is null or new.code = '' then new.code := public.new_mosque_code(); end if;
  new.code := upper(new.code);
  return new;
end $$;

drop trigger if exists mosques_set_code on public.mosques;
create trigger mosques_set_code before insert on public.mosques
  for each row execute function public.set_mosque_code();

-- codes for the mosques already added
update public.mosques set code = public.new_mosque_code() where code is null;

alter table public.mosques alter column code set not null;
create unique index if not exists mosques_code_key on public.mosques (code);
alter table public.mosques drop constraint if exists mosques_code_format;
alter table public.mosques add constraint mosques_code_format check (code ~ '^[A-Z0-9]{6}$');
