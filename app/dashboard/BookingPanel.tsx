'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import type { Booking, BookingStatus } from '@/lib/types';
import { errText, fmtDateTime, fmtTime, money } from '@/lib/format';
import { useBusiness } from './context';

export const BOOKING_SELECT = 'id, starts_at, ends_at, price, status, notes, service:services(name), client:clients(name, email, phone), invoice:invoices(id)';
const LABEL: Record<BookingStatus, string> = { confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };

export default function BookingPanel({ b: initial, onChange, onClose }: { b: Booking; onChange: () => void; onClose?: () => void }) {
  const { business } = useBusiness();
  // keep our own copy so the panel stays open (and current) even if the parent list no longer contains this booking
  const [b, setB] = useState<Booking>(initial);
  useEffect(() => { setB(initial); }, [initial]);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const invoiceId = b.invoice?.[0]?.id;

  async function setStatus(status: BookingStatus) {
    setBusy(true); setErr('');
    const { data, error } = await supabase().from('bookings').update({ status }).eq('id', b.id).select(BOOKING_SELECT).single();
    if (error) setErr(errText(error)); else { setB(data as unknown as Booking); onChange(); }
    setBusy(false);
  }
  async function invoice() {
    if (invoiceId) { router.push(`/dashboard/invoices/${invoiceId}`); return; }
    setBusy(true); setErr('');
    const { data, error } = await supabase().rpc('create_invoice_for_booking', { p_booking: b.id });
    if (error) { setErr(errText(error)); setBusy(false); return; }
    router.push(`/dashboard/invoices/${data}`);
  }

  return (
    <div className="card stack">
      <div className="row between">
        <h3>{b.service?.name}</h3>
        <span className={`badge ${b.status}`}>{LABEL[b.status]}</span>
      </div>
      <p>{fmtDateTime(b.starts_at, business.timezone)} – {fmtTime(b.ends_at, business.timezone)} · {money(b.price, business.currency)}</p>
      <div className="small">
        <div><b>{b.client?.name}</b></div>
        <div><a href={`mailto:${b.client?.email}`}>{b.client?.email}</a>{b.client?.phone ? ` · ${b.client.phone}` : ''}</div>
        {b.notes && <p className="muted" style={{ marginTop: 6 }}>“{b.notes}”</p>}
      </div>
      {err && <div className="alert">{err}</div>}
      <div className="row" style={{ gap: 8 }}>
        {b.status !== 'completed' && <button className="btn sm" disabled={busy} onClick={() => setStatus('completed')}>Mark completed</button>}
        {(b.status === 'completed' || invoiceId) && <button className="btn amber sm" disabled={busy} onClick={invoice}>{invoiceId ? 'View invoice' : 'Create invoice'}</button>}
        {b.status === 'confirmed' && <button className="btn ghost sm" disabled={busy} onClick={() => setStatus('no_show')}>No-show</button>}
        {b.status === 'confirmed' && <button className="btn danger sm" disabled={busy} onClick={() => confirm('Cancel this booking? The time slot becomes free again.') && setStatus('cancelled')}>Cancel booking</button>}
        {b.status !== 'confirmed' && !invoiceId && <button className="btn ghost sm" disabled={busy} onClick={() => setStatus('confirmed')}>Reset to confirmed</button>}
        {onClose && <button className="btn ghost sm" onClick={onClose}>Close</button>}
      </div>
    </div>
  );
}
