'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Booking } from '@/lib/types';
import { addDays, dayKey, fmtDayLabel, fmtTime, weekdayOf } from '@/lib/format';
import { useBusiness } from '../context';
import BookingPanel, { BOOKING_SELECT } from '../BookingPanel';

export default function Calendar() {
  const { business } = useBusiness();
  const tz = business.timezone;
  const todayKey = dayKey(new Date(), tz);
  const thisMonday = addDays(todayKey, -((weekdayOf(todayKey) + 6) % 7));
  const [weekStart, setWeekStart] = useState(thisMonday);
  const [showCancelled, setShowCancelled] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [open, setOpen] = useState<Booking | null>(null);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const load = useCallback(async () => {
    // fetch a day either side, then group by the business's local day
    const from = new Date(addDays(weekStart, -1) + 'T00:00:00Z').toISOString();
    const to = new Date(addDays(weekStart, 8) + 'T00:00:00Z').toISOString();
    const { data } = await supabase().from('bookings').select(BOOKING_SELECT).gte('starts_at', from).lt('starts_at', to).order('starts_at');
    const list = (data || []) as unknown as Booking[];
    setBookings(list);
    setOpen((o) => (o ? list.find((b) => b.id === o.id) || null : null));
  }, [weekStart]);
  useEffect(() => { load(); }, [load]);

  const byDay = (k: string) => bookings.filter((b) => dayKey(new Date(b.starts_at), tz) === k && (showCancelled || (b.status !== 'cancelled')));
  const count = days.reduce((n, k) => n + byDay(k).filter((b) => b.status !== 'cancelled').length, 0);

  return (
    <>
      <div className="page-head">
        <div><h1>Calendar</h1><p className="muted">{fmtDayLabel(days[0], { day: 'numeric', month: 'long' })} – {fmtDayLabel(days[6], { day: 'numeric', month: 'long', year: 'numeric' })} · {count} bookings</p></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn ghost sm" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week">← Prev</button>
          <button className="btn ghost sm" onClick={() => setWeekStart(thisMonday)} disabled={weekStart === thisMonday}>This week</button>
          <button className="btn ghost sm" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week">Next →</button>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />Show cancelled</label>
        </div>
      </div>
      <div className="week">
        {days.map((k) => (
          <div key={k} className={`day ${k === todayKey ? 'today' : ''}`}>
            <h4>{fmtDayLabel(k)}</h4>
            {byDay(k).length === 0 && <div className="small muted">-</div>}
            {byDay(k).map((b) => (
              <button key={b.id} className={`slot ${b.status}`} onClick={() => setOpen(b)}>
                <b>{fmtTime(b.starts_at, tz)}</b> {b.client?.name}
                <div className="muted">{b.service?.name}</div>
              </button>
            ))}
          </div>
        ))}
      </div>
      {open && <div style={{ marginTop: 16, maxWidth: 560 }}><BookingPanel b={open} onChange={load} onClose={() => setOpen(null)} /></div>}
      <p className="small muted" style={{ marginTop: 16 }}>Times are shown in {tz}. Blue = confirmed, green = completed.</p>
    </>
  );
}
