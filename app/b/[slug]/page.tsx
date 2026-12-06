'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { addDays, dayKey, errText, fmtDayLabel, fmtTime, money, weekdayOf, WEEKDAYS } from '@/lib/format';

type PubService = { id: string; name: string; duration_min: number; price: number };
type PubBusiness = { name: string; kind: string; timezone: string; currency: string; address: string | null; phone: string | null;
  services: PubService[]; hours: { weekday: number; open: string; close: string }[] };
type Done = { id: string; starts_at: string; ends_at: string; service: string; business: string };

function icsFile(d: Done, address: string | null) {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SlotBook//EN', 'BEGIN:VEVENT', `UID:${d.id}@slotbook`,
    `DTSTAMP:${f(new Date().toISOString())}`, `DTSTART:${f(d.starts_at)}`, `DTEND:${f(d.ends_at)}`,
    `SUMMARY:${d.service} at ${d.business}`, address ? `LOCATION:${address}` : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  return URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
}

export default function BookingPage() {
  const { slug } = useParams<{ slug: string }>();
  const [biz, setBiz] = useState<PubBusiness | null | undefined>(undefined);
  const [service, setService] = useState<PubService | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => {
    supabase().rpc('get_public_business', { p_slug: slug }).then(({ data }) => setBiz((data as PubBusiness) || null));
  }, [slug]);

  const days = useMemo(() => {
    if (!biz) return [];
    const today = dayKey(new Date(), biz.timezone);
    return Array.from({ length: 21 }, (_, i) => addDays(today, i));
  }, [biz]);
  const openDays = new Set(biz?.hours.map((h) => h.weekday));

  useEffect(() => {
    if (!service || !day) return;
    setSlots(null); setSlot(null);
    supabase().rpc('get_available_slots', { p_slug: slug, p_service: service.id, p_day: day })
      .then(({ data, error }) => { if (error) setErr(errText(error)); setSlots((data as string[]) || []); });
  }, [service, day, slug]);

  async function book(e: React.FormEvent) {
    e.preventDefault(); if (!service || !slot) return;
    setBusy(true); setErr('');
    const { data, error } = await supabase().rpc('create_booking', {
      p_slug: slug, p_service: service.id, p_start: slot, p_name: form.name, p_email: form.email,
      p_phone: form.phone || null, p_notes: form.notes || null,
    });
    setBusy(false);
    if (error) {
      setErr(errText(error));
      if (/taken|available/i.test(error.message)) { setSlot(null); setDay((d) => d); setSlots(null);
        supabase().rpc('get_available_slots', { p_slug: slug, p_service: service.id, p_day: day }).then(({ data: s }) => setSlots((s as string[]) || [])); }
      return;
    }
    setDone(data as Done);
  }

  if (biz === undefined) return <div className="empty" style={{ paddingTop: 120 }}>Loading…</div>;
  if (biz === null) return <div className="wrap" style={{ paddingTop: 100 }}><h1>Booking page not found</h1><p className="muted">Check the link and try again.</p></div>;
  const tz = biz.timezone;
  const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <>
      <header className="pub-head">
        <div className="wrap" style={{ maxWidth: 760 }}>
          <h1>{biz.name}</h1>
          <p style={{ color: '#cfd6e2', marginTop: 6 }}>{[biz.address, biz.phone].filter(Boolean).join(' · ') || 'Book your appointment online'}</p>
        </div>
      </header>
      <main className="wrap" style={{ maxWidth: 760, padding: '28px 20px 60px' }}>
        {done ? (
          <div className="card stack">
            <h2>You’re booked ✓</h2>
            <p><b>{done.service}</b> at <b>{done.business}</b></p>
            <p>{fmtDayLabel(dayKey(new Date(done.starts_at), tz), { weekday: 'long', day: 'numeric', month: 'long' })}, {fmtTime(done.starts_at, tz)} – {fmtTime(done.ends_at, tz)}</p>
            <div className="row">
              <a className="btn ghost sm" href={icsFile(done, biz.address)} download="booking.ics">Add to calendar</a>
              <button className="btn ghost sm" onClick={() => { setDone(null); setService(null); setDay(null); setSlot(null); }}>Book another</button>
            </div>
            <p className="small muted">Need to change it? Contact {biz.name}{biz.phone ? ` on ${biz.phone}` : ''}.</p>
          </div>
        ) : (
          <div className="stack">
            <div className="steps">{!service ? <b>1. Service</b> : <span>1. Service ✓</span>}›{service && !slot ? <b>2. Time</b> : <span>2. Time{slot ? " ✓" : ""}</span>}›{slot ? <b>3. Your details</b> : <span>3. Your details</span>}</div>
            <section className="card stack">
              <h2>Choose a service</h2>
              {biz.services.length === 0 && <p className="muted">No services are available to book yet.</p>}
              <div className="stack">
                {biz.services.map((s) => (
                  <button key={s.id} className={`svc ${service?.id === s.id ? 'on' : ''}`} onClick={() => { setService(s); setErr(''); }} aria-pressed={service?.id === s.id}>
                    <div className="row between"><b>{s.name}</b><b>{Number(s.price) === 0 ? 'Free' : money(s.price, biz.currency)}</b></div>
                    <div className="small muted">{s.duration_min} minutes</div>
                  </button>
                ))}
              </div>
            </section>

            {service && (
              <section className="card stack">
                <h2>Pick a day</h2>
                <div className="chips">
                  {days.map((k) => (
                    <button key={k} className={`chip ${day === k ? 'on' : ''}`} disabled={!openDays.has(weekdayOf(k))} onClick={() => setDay(k)}>
                      {fmtDayLabel(k)}
                    </button>
                  ))}
                </div>
                {day && (
                  <>
                    <h3 style={{ marginTop: 8 }}>Available times</h3>
                    {slots === null ? <p className="muted">Checking…</p> : slots.length === 0 ? <p className="muted">No free times on this day. Please try another day.</p> : (
                      <div className="chips">
                        {slots.map((s) => <button key={s} className={`chip ${slot === s ? 'on' : ''}`} onClick={() => setSlot(s)}>{fmtTime(s, tz)}</button>)}
                      </div>
                    )}
                    {viewerTz !== tz && <p className="small muted">Times are in {tz} ({biz.name}’s local time).</p>}
                  </>
                )}
                <p className="small muted">Open {biz.hours.map((h) => `${WEEKDAYS[h.weekday].slice(0, 3)} ${h.open}–${h.close}`).join(', ') || 'by appointment'}.</p>
              </section>
            )}

            {service && slot && (
              <form className="card stack" onSubmit={book}>
                <h2>Your details</h2>
                <p className="small">{service.name} · {fmtDayLabel(day!, { weekday: 'long', day: 'numeric', month: 'long' })} at {fmtTime(slot, tz)}</p>
                <div className="grid2">
                  <label className="f">Name<input required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                  <label className="f">Email<input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
                  <label className="f">Phone (optional)<input type="tel" maxLength={30} autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
                </div>
                <label className="f">Anything we should know? (optional)<textarea rows={3} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
                {err && <div className="alert" role="alert">{err}</div>}
                <button className="btn amber" disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
              </form>
            )}
            {err && !slot && <div className="alert" role="alert">{err}</div>}
          </div>
        )}
        <p className="small muted" style={{ marginTop: 28, textAlign: 'center' }}>Powered by <a href="/">SlotBook</a></p>
      </main>
    </>
  );
}
