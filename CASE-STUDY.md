# Case study: SlotBook, booking and invoicing for appointment businesses

**Type:** Studio project (portfolio) · **Built by:** Northlane Studio
**Live:** https://slotbook-northlane.vercel.app · **Code:** github.com/lonesoull/slotbook

## The problem
Small salons, tutors and clinics take bookings by phone and WhatsApp, double-book by accident, and chase payments by hand. Big booking platforms charge monthly fees and commission.

## What we built
- A **public booking page** for each business. Clients choose a service, a day and a free slot, any time of day.
- An **owner dashboard** with a weekly calendar, client list, services, opening hours and business settings.
- **Invoices** created from completed bookings, with automatic tax (GST/VAT), a shareable link, PDF download and **online payment via Razorpay**.

## How it's built
Next.js and TypeScript on Vercel. Supabase (PostgreSQL) for the database and logins. Razorpay for payments.

## Engineering highlights
- **Database-enforced security:** Row Level Security keeps each business's data private, and tests confirm one business can't read or change another's.
- **Double-booking is impossible:** a Postgres exclusion constraint rejects overlapping bookings, even when two clients book at the same moment.
- **Time-zone aware:** opening hours and slots are calculated in each business's local time, so it suits clients in India, the UK, the US and Australia.
- **Safe payments:** amounts always come from the database, and payments are verified with Razorpay's cryptographic signature before an invoice is marked paid.
- **Tested:** SQL tests cover booking rules, cross-business security and invoice maths.

## Adapting it for your business
It works for salons, tutors, clinics, studios, consultants, or any business that sells time. It can be extended with SMS/WhatsApp reminders, staff calendars, deposits or packages.
