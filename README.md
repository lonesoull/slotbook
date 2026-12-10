# SlotBook

**Live: https://slotbook-northlane.vercel.app**

**Online booking and invoicing for salons, tutors and small studios.** A full-stack portfolio project by [Northlane Studio](https://northlanestudio.netlify.app).

- **Public booking page** (`/b/your-business`): clients choose a service, a day and a free time slot, then get an "Add to calendar" file.
- **Owner dashboard:** overview, weekly calendar, clients, services, opening hours and settings.
- **Invoices:** one click from a completed booking, with tax calculated automatically, a shareable client link, print/PDF, and online payment through Razorpay (test mode).
- **Security:** every business sees only its own data (Postgres Row Level Security), and the database itself makes double-booking impossible.

## Tech
Next.js (App Router, TypeScript) · Supabase (Postgres, Auth, RLS) · Razorpay · Vercel

```
app/                   pages (dashboard, public booking /b/[slug], public invoice /i/[token])
app/api/pay/*          server routes that create and verify Razorpay payments
lib/                   Supabase client, formatting, Razorpay helpers
supabase/schema.sql    the whole database: tables, security rules and booking logic
supabase/tests/        SQL tests (double-booking, security between businesses, invoice maths)
```

## Setup
1. **Database:** in Supabase, open **SQL Editor → New query**, paste all of `supabase/schema.sql` and click **Run**.
2. **Deploy:** in Vercel, **Add New → Project**, import this repo, and click **Deploy**. No settings are needed.
3. **Login emails:** in Supabase, go to **Authentication → URL Configuration**. Set **Site URL** to your Vercel address and add `https://slotbook-northlane.vercel.app/**` under **Redirect URLs**.
4. **Online payments (optional, test mode):** in Vercel, go to **Settings → Environment Variables** and add:
   - `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (Razorpay Dashboard → Test mode → API Keys)
   - `SUPABASE_SECRET_KEY` (Supabase → Project Settings → API Keys → secret key)

   Then redeploy. **Never commit these values.**

For a paying client, follow [CLIENT-SETUP.md](CLIENT-SETUP.md): each client gets their own database, site and payment keys.

## Run locally
```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
```

## Test the database
The SQL tests in `supabase/tests/test.sql` run against a local Postgres with a small mock of Supabase's `auth` schema. They check that:
- overlapping, off-hours, off-grid and past bookings are refused
- one business can't read or change another business's data
- invoice totals are calculated by the database, and paid invoices are locked
