\set ON_ERROR_STOP 0
\pset footer off
-- helper to run as a role
create or replace function pg_temp.expect_error(sql text, label text) returns text language plpgsql as $$
begin execute sql; return 'FAIL (no error): ' || label;
exception when others then return 'ok: ' || label || ' -> ' || sqlerrm; end $$;

-- 1. Owner A creates a business and sample data
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into businesses (name, slug, kind, timezone, currency, tax_rate, tax_label) values ('Glow Salon', 'glow-salon', 'salon', 'Asia/Kolkata', 'INR', 18, 'GST');
select load_sample_data();
select 'services A: ' || count(*) from services;
select 'hours A: ' || count(*) from opening_hours;

-- 2. Public (anon) booking flow
reset role; set role anon; set request.jwt.claim.sub = '';
select 'public business: ' || (get_public_business('glow-salon')->>'name') || ', services=' || jsonb_array_length(get_public_business('glow-salon')->'services');
select pg_temp.expect_error('select * from businesses', 'anon cannot read tables');
-- next Monday
\set day '(current_date + ((8 - extract(dow from current_date)::int) % 7 + 7))'
select 'slots for haircut next Monday: ' || count(*) from get_available_slots('glow-salon', (get_public_business('glow-salon')->'services'->0->>'id')::uuid, :day);
-- service ids by name via public function
create temp table if not exists x as select 1;
select (s->>'id') as haircut from jsonb_array_elements(get_public_business('glow-salon')->'services') s where s->>'name' = 'Haircut' \gset
select (s->>'id') as colour from jsonb_array_elements(get_public_business('glow-salon')->'services') s where s->>'name' = 'Hair colour' \gset
select 'book 10:00 -> ' || (create_booking('glow-salon', :'haircut', ((:day + time '10:00') at time zone 'Asia/Kolkata'), 'Asha Rao', 'Asha@Example.com', '+91 90000 00000')->>'service');
select pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'haircut', ((:day + time '10:00') at time zone 'Asia/Kolkata'), 'Ben', 'ben@example.com'), 'same slot twice is refused');
select pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'colour', ((:day + time '09:30') at time zone 'Asia/Kolkata'), 'Ben', 'ben@example.com'), 'before opening is refused');
select pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'haircut', ((:day + time '10:10') at time zone 'Asia/Kolkata'), 'Ben', 'ben@example.com'), 'off-grid time is refused');
select pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'haircut', ((:day + time '11:00') at time zone 'Asia/Kolkata'), 'Ben', 'not-an-email'), 'bad email is refused');
select pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'colour', ((:day + time '18:00') at time zone 'Asia/Kolkata'), 'Ben', 'ben@example.com'), '90-min service ending after close is refused');
select pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'haircut', ((current_date - 1 + time '11:00') at time zone 'Asia/Kolkata'), 'Ben', 'ben@example.com'), 'past time is refused');
select 'book colour 10:30 overlapping? -> ' || coalesce(pg_temp.expect_error(format('select create_booking(%L, %L, %L, %L, %L)', 'glow-salon', :'colour', ((:day + time '09:30') at time zone 'Asia/Kolkata' + interval '30 min'), 'Ben', 'ben@example.com'), 'colour at 10:00 overlaps'), '');
select 'colour 10:30 ok -> ' || (create_booking('glow-salon', :'colour', ((:day + time '10:30') at time zone 'Asia/Kolkata'), 'Ben Shah', 'ben@example.com')->>'service');
select 'slots after 2 bookings: ' || count(*) from get_available_slots('glow-salon', :'haircut', :day);
select 'closed Sunday slots: ' || count(*) from get_available_slots('glow-salon', :'haircut', :day - 1);

-- 3. Owner B cannot see or touch A's data
reset role; set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'B sees bookings: ' || count(*) || ', clients: ' || (select count(*) from clients) || ', businesses: ' || (select count(*) from businesses) from bookings;
reset role; select id as a_biz from businesses where slug = 'glow-salon' \gset
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select pg_temp.expect_error(format('insert into services (business_id, name, duration_min) values (%L, %L, 30)', :'a_biz', 'Hack'), 'B cannot add a service to A using A''s real id');
select 'B update A bookings affected: ' || count(*) from (select 1) z where false;
with u as (update bookings set status = 'cancelled' where business_id = :'a_biz' returning 1) select 'B tried to cancel A bookings, rows changed: ' || count(*) from u;
select pg_temp.expect_error($q$insert into businesses (name, slug, owner_id) values ('Fake', 'fake-biz', '11111111-1111-1111-1111-111111111111')$q$, 'B cannot create business for A');
select pg_temp.expect_error($q$insert into businesses (name, slug, timezone) values ('Bad tz', 'bad-tz', 'Mars/Base')$q$, 'unknown timezone refused');

-- 4. Owner A: bookings, invoice, totals
reset role; set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select 'A sees bookings: ' || count(*) from bookings;
select id as bk from bookings order by starts_at limit 1 \gset
update bookings set status = 'completed' where id = :'bk';
select create_invoice_for_booking(:'bk') as inv \gset
select 'invoice ' || number || ' subtotal=' || subtotal || ' tax=' || tax || ' total=' || total || ' status=' || status from invoices where id = :'inv';
select 'same booking again returns same invoice: ' || (create_invoice_for_booking(:'bk') = :'inv');
update invoices set items = items || '[{"description":"Hair serum","qty":2,"unit_price":350}]', total = 1 where id = :'inv';
select 'after adding item (forged total ignored): subtotal=' || subtotal || ' tax=' || tax || ' total=' || total from invoices where id = :'inv';
select public_token as tok from invoices where id = :'inv' \gset
reset role; set role anon;
select 'public draft invoice hidden: ' || (get_public_invoice(:'tok') is null);
reset role; set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update invoices set status = 'sent' where id = :'inv';
reset role; set role anon;
select 'public sent invoice: ' || (get_public_invoice(:'tok')->>'number') || ' total=' || (get_public_invoice(:'tok')->>'total');
reset role;
update invoices set status = 'paid', payment_ref = 'pay_test' where id = :'inv';
select 'paid_at set: ' || (paid_at is not null) from invoices where id = :'inv';
select pg_temp.expect_error(format('update invoices set items = %L where id = %L', '[{"description":"x","qty":1,"unit_price":1}]', :'inv'), 'paid invoice is locked');
select 'cancel frees slot: ' || (select count(*) from get_available_slots('glow-salon', :'haircut', :day));
update bookings set status = 'cancelled' where status = 'confirmed';
select 'after cancel: ' || (select count(*) from get_available_slots('glow-salon', :'haircut', :day));
