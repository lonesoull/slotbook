# Setting up SlotBook for a paying client

Use this when a client buys a booking system. Each client gets **their own copy**: their own database, website and payment keys. Their customers' data and money never touch your accounts.

Time: about 1 hour, plus whatever customisation they paid for.

## 1. Copy the code
1. On GitHub, open `slotbook` → **Use this template** (or **Fork**) → name it `slotbook-<client>`.
   - If "Use this template" isn't shown: **Settings → General → tick "Template repository"** first.
2. Edit `app/page.tsx` and `app/layout.tsx`. Replace the "portfolio project by Northlane Studio" and "test mode" lines with the client's own text.

## 2. Their database (Supabase)
Best practice: the **client creates the Supabase account** and invites you as a member, so they own it from day one.
1. New project, region close to their customers (Mumbai for India, London for UK, Sydney for AU, US East for US).
2. **SQL Editor → New query** → paste all of `supabase/schema.sql` → **Run**.
3. **Project Settings → API Keys**: copy the **Project URL** and the **publishable key**. These are public and safe.

## 3. Their website (Vercel)
1. Vercel → **Add New → Project** → import `slotbook-<client>`.
2. Before deploying, add **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`: their Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: their publishable key
   
   **Without these, the copy would use YOUR demo database.** Don't skip this step.
3. Deploy. Optional: **Settings → Domains** → add their domain (e.g. `book.theirsalon.com`).

## 4. Login emails
Supabase → **Authentication → URL Configuration**:
- **Site URL** = their Vercel address or custom domain
- **Redirect URLs** = the same address followed by `/**`

## 5. Online payments (only if they paid for it)
- **India:** the client creates their **own Razorpay account**, completes KYC and switches to Live mode. They add the keys themselves in Vercel → Environment Variables:
  `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `SUPABASE_SECRET_KEY` (from their Supabase).
  Then redeploy. Payments go straight to **their** bank account.
- Never ask a client to send you secret keys over chat or email. Share your screen with them while they paste the keys in.
- **US/UK/AU clients** usually want Stripe. That's a paid extra: quote 2–3 days to add a Stripe checkout alongside Razorpay.

## 6. Set up their business
Sign up on their site with the client's email (or let them do it on a call), then fill in:
- Settings: name, booking link (slug), time zone, currency, tax rate (GST 18% India / VAT 20% UK / GST 10% AU / 0 US unless they say otherwise)
- Opening hours and services (name, duration, price)
- Make a test booking, mark it completed, create the invoice, then **cancel the test booking**.

## 7. Handover checklist
- [ ] Client is **Owner** of the Supabase project, Vercel project and GitHub repo (transfer them if you created them)
- [ ] You've removed your own access if they want that
- [ ] Live link + booking link sent
- [ ] Short "how to use it" note: the overview, calendar, marking bookings complete, invoices and sharing the booking link
- [ ] 14-day free fixes window starts
