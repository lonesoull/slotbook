# How SlotBook works (so you can explain it to clients)

## The pitch
"SlotBook is a booking and invoicing system for appointment businesses. Clients book themselves from a link. The owner manages everything from a dashboard. Completed appointments turn into invoices that clients can pay online. Security and booking rules are enforced in the database, so they can't be bypassed."

## The three parts
1. **Frontend (Next.js):** the pages people see. The dashboard and booking page talk to the database directly using the public key.
2. **Database (Supabase / Postgres):** stores everything and enforces the rules. This is where the important logic lives.
3. **Payment routes (Next.js API routes):** small pieces of server code that hold secret keys and talk to Razorpay.

## Key ideas to explain in interviews
- **Row Level Security (RLS):** every table has a rule: "you can only see rows that belong to your business". Even if someone edited the browser code, the database would refuse. I tested it by having business B try to read, add to and cancel business A's data. All of it was refused.
- **No double-booking, guaranteed:** an *exclusion constraint* on the bookings table means Postgres itself rejects overlapping bookings, even if two people click "Book" at the same moment.
- **Public functions instead of public tables:** the booking page can't read tables. It calls three functions (`get_public_business`, `get_available_slots`, `create_booking`) that return only what's needed and validate everything.
- **Slots are calculated in the business's time zone:** opening hours like "10:00–19:00" mean local time, so a London salon and a Mumbai salon both work correctly.
- **Never trust the browser with money:** invoice totals are recalculated by a database trigger, and the payment amount is read from the database on the server.
- **Payment verification:** Razorpay signs each payment. The server checks that signature with the secret key (HMAC-SHA256), confirms the order matches the invoice, and only then marks it paid.
- **Abuse limits:** the public booking function validates names and emails and allows at most 3 upcoming bookings per email.

## What to practise
1. Run `supabase/schema.sql` in your Supabase project, sign up, and go through the whole flow: create the business, book from the public page, mark it completed, create the invoice, mark it sent, then open the client link.
2. Change a service's price and book again. The new price is used, and old invoices stay the same.
3. Try to book the same slot twice in two browser tabs. The second one is refused.

## How to sell it
Gigs it matches: "booking system for my salon/clinic", "appointment scheduling app", "client portal", "invoice system", "Supabase/Next.js developer", "MVP for a SaaS idea".
Pitch: "I built SlotBook [link]: online booking, a dashboard, invoices and Razorpay payments, with database-level security. I can build or adapt something like this for your business."
