'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import type { Invoice } from '@/lib/types';
import { fmtDate, money } from '@/lib/format';

const FILTERS = ['all', 'draft', 'sent', 'paid', 'void'] as const;

export default function Invoices() {
  const [list, setList] = useState<Invoice[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  useEffect(() => {
    supabase().from('invoices').select('*, client:clients(name, email)').order('created_at', { ascending: false })
      .then(({ data }) => setList((data || []) as Invoice[]));
  }, []);
  const shown = list.filter((i) => filter === 'all' || i.status === filter);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="page-head">
        <div><h1>Invoices</h1><p className="muted">Create invoices from completed bookings in the Calendar.</p></div>
        <div className="chips">{FILTERS.map((f) => <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {shown.length === 0 ? <div className="empty">No invoices here yet. Mark a booking as completed, then click “Create invoice”.</div> : (
          <table>
            <thead><tr><th>Number</th><th>Client</th><th>Issued</th><th>Due</th><th>Status</th><th className="num">Total</th></tr></thead>
            <tbody>{shown.map((i) => (
              <tr key={i.id}>
                <td><Link href={`/dashboard/invoices/${i.id}`}><b>{i.number}</b></Link></td>
                <td>{i.client?.name}</td>
                <td>{fmtDate(i.issue_date)}</td>
                <td>{fmtDate(i.due_date)}{i.status === 'sent' && i.due_date < today && <span className="badge no_show" style={{ marginLeft: 6 }}>Overdue</span>}</td>
                <td><span className={`badge ${i.status}`}>{i.status}</span></td>
                <td className="num">{money(i.total, i.currency)}</td>
              </tr>))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
