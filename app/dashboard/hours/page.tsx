'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Hours } from '@/lib/types';
import { WEEKDAYS, errText } from '@/lib/format';
import { useBusiness } from '../context';

type Day = { open: boolean; from: string; to: string };
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

export default function OpeningHours() {
  const { business } = useBusiness();
  const [days, setDays] = useState<Day[]>(Array.from({ length: 7 }, () => ({ open: false, from: '10:00', to: '19:00' })));
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase().from('opening_hours').select('*').then(({ data }) => {
      const d = Array.from({ length: 7 }, () => ({ open: false, from: '10:00', to: '19:00' }));
      for (const h of (data || []) as Hours[]) d[h.weekday] = { open: true, from: h.open_time.slice(0, 5), to: h.close_time.slice(0, 5) };
      setDays(d);
    });
  }, []);
  const set = (i: number, p: Partial<Day>) => setDays((d) => d.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function save() {
    setBusy(true); setMsg(null);
    const bad = days.find((d) => d.open && d.to <= d.from);
    if (bad) { setMsg({ ok: false, t: 'Closing time must be after opening time.' }); setBusy(false); return; }
    const sb = supabase();
    const del = await sb.from('opening_hours').delete().eq('business_id', business.id);
    const rows = days.map((d, i) => ({ business_id: business.id, weekday: i, open_time: d.from, close_time: d.to })).filter((_, i) => days[i].open);
    const ins = rows.length ? await sb.from('opening_hours').insert(rows) : { error: null };
    const error = del.error || ins.error;
    setMsg(error ? { ok: false, t: errText(error) } : { ok: true, t: 'Saved. Your booking page now uses these hours.' });
    setBusy(false);
  }

  return (
    <>
      <div className="page-head"><div><h1>Opening hours</h1><p className="muted">Clients can only book inside these hours ({business.timezone}).</p></div></div>
      <div className="card stack" style={{ maxWidth: 560 }}>
        {ORDER.map((i) => (
          <div key={i} className="row" style={{ gap: 10 }}>
            <label className="row" style={{ width: 150, gap: 8 }}><input type="checkbox" checked={days[i].open} onChange={(e) => set(i, { open: e.target.checked })} />{WEEKDAYS[i]}</label>
            {days[i].open ? (<>
              <input type="time" value={days[i].from} onChange={(e) => set(i, { from: e.target.value })} aria-label={`${WEEKDAYS[i]} opens`} />
              <span className="muted">to</span>
              <input type="time" value={days[i].to} onChange={(e) => set(i, { to: e.target.value })} aria-label={`${WEEKDAYS[i]} closes`} />
            </>) : <span className="muted">Closed</span>}
          </div>
        ))}
        {msg && <div className={msg.ok ? 'alert ok' : 'alert'}>{msg.t}</div>}
        <div><button className="btn" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save hours'}</button></div>
      </div>
    </>
  );
}
