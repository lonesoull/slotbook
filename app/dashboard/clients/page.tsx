'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmtDate, money } from '@/lib/format';
import { useBusiness } from '../context';

type Row = { id: string; name: string; email: string; phone: string | null; created_at: string;
  bookings: { starts_at: string; status: string; price: number }[] };

export default function Clients() {
  const { business } = useBusiness();
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    supabase().from('clients').select('id, name, email, phone, created_at, bookings(starts_at, status, price)').order('name')
      .then(({ data }) => setRows((data || []) as Row[]));
  }, []);

  const shown = rows.filter((r) => (r.name + r.email + (r.phone || '')).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="page-head">
        <div><h1>Clients</h1><p className="muted">{rows.length} people have booked with you.</p></div>
        <input placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 260 }} aria-label="Search clients" />
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {shown.length === 0 ? <div className="empty">{rows.length ? 'No matches.' : 'Clients appear here automatically when they book.'}</div> : (
          <table>
            <thead><tr><th>Name</th><th>Contact</th><th className="num">Visits</th><th>Last booking</th><th className="num">Spent</th></tr></thead>
            <tbody>{shown.map((r) => {
              const done = r.bookings.filter((b) => b.status === 'completed');
              const last = r.bookings.filter((b) => b.status !== 'cancelled').map((b) => b.starts_at).sort().pop();
              return (
                <tr key={r.id}>
                  <td><b>{r.name}</b><div className="small muted">since {fmtDate(r.created_at)}</div></td>
                  <td><a href={`mailto:${r.email}`}>{r.email}</a><div className="small muted">{r.phone || ''}</div></td>
                  <td className="num">{done.length}</td>
                  <td>{last ? fmtDate(last) : '-'}</td>
                  <td className="num">{money(done.reduce((s, b) => s + Number(b.price), 0), business.currency)}</td>
                </tr>);
            })}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
