-- =====================================================================
-- SlotBook database schema (Supabase / PostgreSQL)
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Safe to run on a fresh project. Every table is protected by Row Level Security.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------- Tables ----------------------------------------------------

create table public.businesses (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name           text not null check (length(name) between 2 and 80),
  slug           text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  kind           text not null default 'salon' check (kind in ('salon','tutor','clinic','studio','other')),
  timezone       text not null default 'Asia/Kolkata',
  currency       text not null default 'INR' check (currency in ('INR','USD','GBP','AUD','EUR')),
  email          text check (email is null or length(email) <= 120),
  phone          text check (phone is null or length(phone) <= 30),
  address        text check (address is null or length(address) <= 200),
  tax_rate       numeric(5,2) not null default 0 check (tax_rate between 0 and 50),
  tax_label      text not null default 'Tax' check (length(tax_label) <= 20),
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9]{1,8}$'),
  slot_step_min  int  not null default 30 check (slot_step_min in (10,15,20,30,60)),
  created_at     timestamptz not null default now(),
  constraint one_business_per_owner unique (owner_id)
);

create table public.opening_hours (
  business_id uuid not null references public.businesses(id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),   -- 0 = Sunday
  open_time   time not null,
  close_time  time not null,
  primary key (business_id, weekday),
  check (close_time > open_time)
);

create table public.services (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  name         text not null check (length(name) between 2 and 80),
  duration_min int  not null check (duration_min between 5 and 480),
  price        numeric(10,2) not null default 0 check (price >= 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
create index on public.services (business_id);

create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name        text not null check (length(name) between 2 and 80),
  email       text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone       text check (phone is null or length(phone) <= 30),
  created_at  timestamptz not null default now(),
  unique (business_id, email)
);

create table public.bookings (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id  uuid not null references public.services(id) on delete restrict,
  client_id   uuid not null references public.clients(id) on delete restrict,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  price       numeric(10,2) not null default 0,
  status      text not null default 'confirmed' check (status in ('confirmed','completed','cancelled','no_show')),
  notes       text check (notes is null or length(notes) <= 500),
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  -- The database itself refuses overlapping bookings: double-booking is impossible.
  constraint no_double_booking exclude using gist (
    business_id with =, tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('confirmed','completed'))
);
create index on public.bookings (business_id, starts_at);

create table public.invoices (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  booking_id   uuid unique references public.bookings(id) on delete set null,
  client_id    uuid not null references public.clients(id) on delete restrict,
  number       text not null,
  issue_date   date not null default current_date,
  due_date     date not null default current_date + 7,
  items        jsonb not null default '[]',   -- [{description, qty, unit_price}]
  tax_rate     numeric(5,2) not null default 0,
  subtotal     numeric(12,2) not null default 0,
  tax          numeric(12,2) not null default 0,
  total        numeric(12,2) not null default 0,
  currency     text not null default 'INR',
  status       text not null default 'draft' check (status in ('draft','sent','paid','void')),
  public_token uuid not null unique default gen_random_uuid(),
  paid_at      timestamptz,
  payment_ref  text,
  created_at   timestamptz not null default now(),
  unique (business_id, number)
);

-- ---------- Triggers --------------------------------------------------

-- Reject unknown time zones (e.g. typos) when a business is saved.
create or replace function public.check_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.timezone;
  return new;
exception when others then
  raise exception 'Unknown time zone: %', new.timezone;
end $$;
create trigger businesses_tz before insert or update of timezone on public.businesses
  for each row execute function public.check_timezone();

-- Invoice totals are always calculated by the database, never trusted from the browser.
create or replace function public.invoice_totals() returns trigger
language plpgsql set search_path = '' as $$
declare s numeric := 0; it jsonb;
begin
  if tg_op = 'UPDATE' and old.status = 'paid' and (new.items is distinct from old.items or new.tax_rate is distinct from old.tax_rate) then
    raise exception 'Paid invoices cannot be edited';
  end if;
  if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) = 0 or jsonb_array_length(new.items) > 50 then
    raise exception 'An invoice needs 1 to 50 items';
  end if;
  for it in select value from jsonb_array_elements(new.items) loop
    if coalesce(length(it->>'description'), 0) not between 1 and 200
       or (it->>'qty')::numeric <= 0 or (it->>'unit_price')::numeric < 0 then
      raise exception 'Invalid invoice item: %', it;
    end if;
    s := s + round((it->>'qty')::numeric * (it->>'unit_price')::numeric, 2);
  end loop;
  new.subtotal := s;
  new.tax      := round(s * new.tax_rate / 100, 2);
  new.total    := new.subtotal + new.tax;
  if new.status = 'paid' and new.paid_at is null then new.paid_at := now(); end if;
  return new;
end $$;
create trigger invoices_totals before insert or update on public.invoices
  for each row execute function public.invoice_totals();

-- ---------- Row Level Security: owners see only their own business -----

create or replace function public.is_owner(b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.businesses where id = b and owner_id = (select auth.uid()))
$$;

alter table public.businesses    enable row level security;
alter table public.opening_hours enable row level security;
alter table public.services      enable row level security;
alter table public.clients       enable row level security;
alter table public.bookings      enable row level security;
alter table public.invoices      enable row level security;

create policy "owner manages business" on public.businesses for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner manages hours"    on public.opening_hours for all to authenticated
  using (public.is_owner(business_id)) with check (public.is_owner(business_id));
create policy "owner manages services" on public.services for all to authenticated
  using (public.is_owner(business_id)) with check (public.is_owner(business_id));
create policy "owner manages clients"  on public.clients for all to authenticated
  using (public.is_owner(business_id)) with check (public.is_owner(business_id));
create policy "owner manages bookings" on public.bookings for all to authenticated
  using (public.is_owner(business_id)) with check (public.is_owner(business_id));
create policy "owner manages invoices" on public.invoices for all to authenticated
  using (public.is_owner(business_id)) with check (public.is_owner(business_id));

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- ---------- Public functions (used by the booking page, no login) -------
-- The public never reads tables directly; these functions return only what they need.

create or replace function public.get_public_business(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', b.name, 'kind', b.kind, 'timezone', b.timezone, 'currency', b.currency,
    'address', b.address, 'phone', b.phone,
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name,
                   'duration_min', s.duration_min, 'price', s.price) order by s.price, s.name), '[]')
                 from public.services s where s.business_id = b.id and s.active),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('weekday', h.weekday,
                'open', to_char(h.open_time, 'HH24:MI'), 'close', to_char(h.close_time, 'HH24:MI')) order by h.weekday), '[]')
              from public.opening_hours h where h.business_id = b.id))
  from public.businesses b where b.slug = lower(p_slug)
$$;

create or replace function public.get_available_slots(p_slug text, p_service uuid, p_day date)
returns setof timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare biz public.businesses; svc public.services; h public.opening_hours;
        t timestamp; st timestamptz; en timestamptz; today date;
begin
  select * into biz from public.businesses where slug = lower(p_slug);
  if not found then return; end if;
  select * into svc from public.services where id = p_service and business_id = biz.id and active;
  if not found then return; end if;
  today := (now() at time zone biz.timezone)::date;
  if p_day < today or p_day > today + 60 then return; end if;
  select * into h from public.opening_hours where business_id = biz.id and weekday = extract(dow from p_day)::int;
  if not found then return; end if;
  t := p_day + h.open_time;
  while t + make_interval(mins => svc.duration_min) <= p_day + h.close_time loop
    st := t at time zone biz.timezone;                -- local wall-clock time -> exact instant
    en := st + make_interval(mins => svc.duration_min);
    if st > now() + interval '15 minutes' and not exists (
         select 1 from public.bookings bk
         where bk.business_id = biz.id and bk.status in ('confirmed','completed')
           and tstzrange(bk.starts_at, bk.ends_at, '[)') && tstzrange(st, en, '[)')) then
      return next st;
    end if;
    t := t + make_interval(mins => biz.slot_step_min);
  end loop;
end $$;

create or replace function public.create_booking(
  p_slug text, p_service uuid, p_start timestamptz,
  p_name text, p_email text, p_phone text default null, p_notes text default null)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare biz public.businesses; svc public.services; cid uuid; bid uuid; em text := lower(trim(p_email));
begin
  select * into biz from public.businesses where slug = lower(p_slug);
  if not found then raise exception 'Business not found'; end if;
  select * into svc from public.services where id = p_service and business_id = biz.id and active;
  if not found then raise exception 'Service not found'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'Please enter your name'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(em) > 120 then raise exception 'Please enter a valid email'; end if;
  if length(coalesce(p_notes, '')) > 500 then raise exception 'Notes are too long'; end if;
  -- the requested time must be one of the offered slots (inside opening hours, on the grid, in the future, free)
  if not exists (select 1 from public.get_available_slots(p_slug, p_service, (p_start at time zone biz.timezone)::date) s
                 where s = p_start) then
    raise exception 'That time is no longer available. Please pick another slot.';
  end if;
  -- simple abuse limit: max 3 upcoming bookings per email per business
  if (select count(*) from public.bookings bk join public.clients c on c.id = bk.client_id
      where bk.business_id = biz.id and c.email = em and bk.status = 'confirmed' and bk.starts_at > now()) >= 3 then
    raise exception 'You already have 3 upcoming bookings. Please contact the business directly.';
  end if;
  insert into public.clients (business_id, name, email, phone)
  values (biz.id, trim(p_name), em, nullif(trim(coalesce(p_phone, '')), ''))
  on conflict (business_id, email) do update
    set name = excluded.name, phone = coalesce(excluded.phone, public.clients.phone)
  returning id into cid;
  begin
    insert into public.bookings (business_id, service_id, client_id, starts_at, ends_at, price, notes)
    values (biz.id, svc.id, cid, p_start, p_start + make_interval(mins => svc.duration_min), svc.price,
            nullif(trim(coalesce(p_notes, '')), ''))
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'That time was just taken. Please pick another slot.';
  end;
  return jsonb_build_object('id', bid, 'starts_at', p_start,
    'ends_at', p_start + make_interval(mins => svc.duration_min), 'service', svc.name, 'business', biz.name);
end $$;

create or replace function public.get_public_invoice(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'number', i.number, 'issue_date', i.issue_date, 'due_date', i.due_date, 'items', i.items,
    'subtotal', i.subtotal, 'tax_rate', i.tax_rate, 'tax', i.tax, 'total', i.total, 'currency', i.currency,
    'status', i.status, 'paid_at', i.paid_at,
    'business', jsonb_build_object('name', b.name, 'email', b.email, 'phone', b.phone, 'address', b.address, 'tax_label', b.tax_label),
    'client', jsonb_build_object('name', c.name, 'email', c.email))
  from public.invoices i
  join public.businesses b on b.id = i.business_id
  join public.clients c on c.id = i.client_id
  where i.public_token = p_token and i.status in ('sent','paid')
$$;

-- ---------- Owner helpers (run with the owner's own permissions) ---------

create or replace function public.create_invoice_for_booking(p_booking uuid) returns uuid
language plpgsql volatile security invoker set search_path = '' as $$
declare bk record; biz public.businesses; n int; num text; inv uuid; yr text := to_char(current_date, 'YYYY');
begin
  select b.*, s.name as service_name into bk
  from public.bookings b join public.services s on s.id = b.service_id where b.id = p_booking;
  if not found then raise exception 'Booking not found'; end if;
  select id into inv from public.invoices where booking_id = p_booking;
  if found then return inv; end if;
  select * into biz from public.businesses where id = bk.business_id;
  perform pg_advisory_xact_lock(hashtext('invoice-number-' || biz.id));
  select coalesce(max(split_part(number, '-', 3)::int), 0) + 1 into n
    from public.invoices where business_id = biz.id and number like biz.invoice_prefix || '-' || yr || '-%';
  num := biz.invoice_prefix || '-' || yr || '-' || lpad(n::text, 4, '0');
  insert into public.invoices (business_id, booking_id, client_id, number, items, tax_rate, currency)
  values (biz.id, bk.id, bk.client_id, num,
          jsonb_build_array(jsonb_build_object(
            'description', bk.service_name || ' (' || to_char(bk.starts_at at time zone biz.timezone, 'DD Mon YYYY, HH24:MI') || ')',
            'qty', 1, 'unit_price', bk.price)),
          biz.tax_rate, biz.currency)
  returning id into inv;
  return inv;
end $$;

create or replace function public.load_sample_data() returns void
language plpgsql volatile security invoker set search_path = '' as $$
declare biz public.businesses; m numeric;
begin
  select * into biz from public.businesses where owner_id = (select auth.uid());
  if not found then raise exception 'Create your business first'; end if;
  m := case biz.currency when 'INR' then 1 else 0.02 end;   -- rough price scale for non-INR demos
  if not exists (select 1 from public.services where business_id = biz.id) then
    if biz.kind = 'tutor' then
      insert into public.services (business_id, name, duration_min, price) values
        (biz.id, 'Free trial lesson', 30, 0), (biz.id, 'Maths, 1 hour', 60, round(800*m, 2)),
        (biz.id, 'Physics, 1 hour', 60, round(800*m, 2)), (biz.id, 'Exam prep, 90 min', 90, round(1200*m, 2));
    else
      insert into public.services (business_id, name, duration_min, price) values
        (biz.id, 'Haircut', 30, round(500*m, 2)), (biz.id, 'Beard trim', 20, round(250*m, 2)),
        (biz.id, 'Hair spa', 60, round(1200*m, 2)), (biz.id, 'Hair colour', 90, round(2500*m, 2));
    end if;
  end if;
  if not exists (select 1 from public.opening_hours where business_id = biz.id) then
    insert into public.opening_hours (business_id, weekday, open_time, close_time)
    select biz.id, d, '10:00', '19:00' from generate_series(1, 6) d;   -- Monday to Saturday
  end if;
end $$;

-- Who may call what
revoke execute on all functions in schema public from public, anon;
grant execute on function public.get_public_business(text)                 to anon, authenticated;
grant execute on function public.get_available_slots(text, uuid, date)     to anon, authenticated;
grant execute on function public.create_booking(text, uuid, timestamptz, text, text, text, text) to anon, authenticated;
grant execute on function public.get_public_invoice(uuid)                  to anon, authenticated;
grant execute on function public.create_invoice_for_booking(uuid)          to authenticated;
grant execute on function public.load_sample_data()                        to authenticated;
grant execute on function public.is_owner(uuid)                            to authenticated;
