import Link from 'next/link';
import Brand from './Brand';

const features = [
  ['Bookings 24/7', 'Clients pick a service and a free slot from your own booking link. No calls, no back-and-forth messages.'],
  ['No double-bookings', 'Opening hours, service length and existing bookings are checked by the database itself, so two people can never get the same slot.'],
  ['Invoices in one click', 'Turn a finished appointment into a numbered invoice with tax worked out for you. Share a link or print it as a PDF.'],
  ['Online payment', 'Clients pay invoices online through Razorpay (UPI, cards, netbanking), and the invoice marks itself as paid.'],
  ['Your clients in one place', 'Every person who books is saved with their contact details and visit history.'],
  ['Private by design', 'Each business sees only its own data, enforced with database-level security rules.'],
];

export default function Home() {
  return (
    <>
      <header className="wrap row between" style={{ height: 68 }}>
        <Brand />
        <nav className="row">
          <Link href="/login" className="btn ghost sm">Log in</Link>
          <Link href="/login?mode=signup" className="btn sm">Start free</Link>
        </nav>
      </header>
      <main>
        <section className="wrap hero">
          <p className="small" style={{ fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>
            For salons, tutors &amp; small studios
          </p>
          <h1>Fill your calendar. Get paid faster.</h1>
          <p>SlotBook gives your business a booking page clients can use any time, a clear weekly schedule, and invoices clients can pay online, all in one simple dashboard.</p>
          <div className="row" style={{ marginTop: 28 }}>
            <Link href="/login?mode=signup" className="btn amber">Create your booking page</Link>
            <Link href="/b/glow-salon" className="btn ghost">See a demo booking page</Link>
          </div>
        </section>
        <section className="wrap" style={{ paddingBottom: 64 }}>
          <div className="grid3">
            {features.map(([t, d]) => (
              <div key={t} className="card feature"><h3>{t}</h3><p className="muted">{d}</p></div>
            ))}
          </div>
        </section>
      </main>
      <footer className="wrap small muted" style={{ padding: '24px 20px 40px', borderTop: '1px solid var(--line)' }}>
        SlotBook is a portfolio project by <a href="https://northlanestudio.netlify.app">Northlane Studio</a>. Payments run in test mode, so no real money is charged.
      </footer>
    </>
  );
}
