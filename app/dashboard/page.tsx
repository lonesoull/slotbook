'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import type { Booking } from '@/lib/types';
import { addDays, dayKey, fmtDateTime, fmtTime, money } from '@/lib/format';
import { useBusiness } from './context';
import BookingPanel, { BOOKING_SELECT } from './BookingPanel';

export default function Overview() {
  const { business } = useBusiness();
  const tz = business.timezone;
  const [upcoming, setUpcoming] = useState<Booking[]>([]);
  const [stats, setStats] = useState({ today: 0, week: 0, unpaid: 0, unpaidCount: 0, paidMonth: 0, services: 0 });
  const [open, setOpen] = useState<Booking | null>(null);
  const [copied, setCopied] = useState(false);
  const link = typeof window !== 'undefined' ? `${window.location.origin}/b/${business.slug}` : '';

  const load = useCallback(async () => {
    const sb = supabase();
    const now = new Date();
    const todayKey = dayKey(now, tz);
    const [bk, inv, svc] = await Promise.all([
      sb.from('bookings').select(BOOKING_SELECT).gte('ends_at', now.toISOString())
        .lte('starts_at', new Date(Date.now() + 8 * 864e5).toISOString()).eq('status', 'confirmed').order('starts_at'),
      sb.from('invoices').select('total, status, paid_at'),
      sb.from('services').select('id', { count: 'exact', head: true }),
    ]);
    const list = (bk.data || []) as unknown as Booking[];
    setUpcoming(list);
    const weekEnd = addDays(todayKey, 7);
    const monthKey = todayKey.slice(0, 7);
    const invs = inv.data || [];
    setStats({
      today: list.filter((b) => dayKey(new Date(b.starts_at), tz) === todayKey).length,
      week: list.filter((b) => dayKey(new Date(b.starts_at), tz) < weekEnd).length,
      unpaid: invs.filter((i) => i.status === 'sent').reduce((s, i) => s + Number(i.total), 0),
      unpaidCount: invs.filter((i) => i.status === 'sent').length,
      paidMonth: invs.filter((i) => i.status === 'paid' && i.paid_at && dayKey(new Date(i.paid_at), tz).slice(0, 7) === monthKey)
        .reduce((s, i) => s + Number(i.total), 0),
      services: svc.count || 0,
    });
    setOpen((o) => (o ? list.find((b) => b.id === o.id) || null : null));
  }, [tz]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="page-head">
        <div><h1>Hello, {business.name}</h1><p className="muted">Here’s what’s coming up.</p></div>
      </div>
      <div className="card row between" style={{ marginBottom: 16 }}>
        <div>
          <h3>Your booking link</h3>
          <a href={`/b/${business.slug}`} target="_blank" rel="noreferrer">{link || `/b/${business.slug}`}</a>
          <p className="small muted">Share it on WhatsApp, Instagram, Google Business or your website.</p>
        </div>
        <button className="btn ghost sm" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? 'Copied ✓' : 'Copy link'}
        </button>
      </div>
      {stats.services === 0 && <div className="alert info" style={{ marginBottom: 16 }}>Add your first service in <Link href="/dashboard/services">Services</Link> so clients can book.</div>}
      <div className="grid4" style={{ marginBottom: 20 }}>
        <div className="card stat"><b>{stats.today}</b><span>Bookings today</span></div>
        <div className="card stat"><b>{stats.week}</b><span>Next 7 days</span></div>
        <div className="card stat"><b>{money(stats.unpaid, business.currency)}</b><span>Unpaid ({stats.unpaidCount} sent invoices)</span></div>
        <div className="card stat"><b>{money(stats.paidMonth, business.currency)}</b><span>Paid this month</span></div>
      </div>
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="row between" style={{ marginBottom: 8 }}><h2>Upcoming</h2><Link href="/dashboard/bookings" className="small">Open calendar →</Link></div>
          {upcoming.length === 0 ? <div className="empty">No upcoming bookings yet. Share your booking link to get the first one.</div> : (
            <table><tbody>
              {upcoming.slice(0, 12).map((b) => (
                <tr key={b.id} onClick={() => setOpen(b)} style={{ cursor: 'pointer', background: open?.id === b.id ? 'var(--accent-soft)' : undefined }}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(b.starts_at, tz)}<div className="small muted">until {fmtTime(b.ends_at, tz)}</div></td>
                  <td>{b.client?.name}<div className="small muted">{b.service?.name}</div></td>
                  <td className="num">{money(b.price, business.currency)}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
        <div>{open ? <BookingPanel b={open} onChange={load} onClose={() => setOpen(null)} /> :
          <div className="card empty">Select a booking to see details, mark it completed or create an invoice.</div>}</div>
      </div>
    </>
  );
}
