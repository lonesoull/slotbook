'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import type { Invoice, InvoiceItem } from '@/lib/types';
import { errText, money } from '@/lib/format';
import InvoicePaper from '../../../InvoicePaper';
import { useBusiness } from '../../context';

export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const { business } = useBusiness();
  const [inv, setInv] = useState<Invoice | null>(null);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [due, setDue] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase().from('invoices').select('*, client:clients(name, email)').eq('id', id).maybeSingle();
    if (data) { setInv(data as Invoice); setItems((data as Invoice).items); setDue((data as Invoice).due_date); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (!inv) return <div className="empty">Loading invoice…</div>;
  const editable = inv.status === 'draft' || inv.status === 'sent';
  const publicUrl = typeof window !== 'undefined' ? `${window.location.origin}/i/${inv.public_token}` : '';
  const subtotal = items.reduce((s, it) => s + Math.round((Number(it.qty) || 0) * (Number(it.unit_price) || 0) * 100) / 100, 0);

  async function update(patch: Partial<Invoice>, okText: string) {
    setMsg(null);
    const { error } = await supabase().from('invoices').update(patch).eq('id', inv!.id);
    if (error) setMsg({ ok: false, t: errText(error) }); else { setMsg({ ok: true, t: okText }); load(); }
  }
  const setItem = (i: number, p: Partial<InvoiceItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const clean = items.map((it) => ({ description: it.description.trim(), qty: Number(it.qty), unit_price: Number(it.unit_price) }));

  return (
    <>
      <div className="page-head no-print">
        <div><Link href="/dashboard/invoices" className="small">← All invoices</Link><h1>Invoice {inv.number}</h1>
          <span className={`badge ${inv.status}`}>{inv.status}</span></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn ghost sm" onClick={() => window.print()}>Print / Save PDF</button>
          {inv.status === 'draft' && <button className="btn sm" onClick={() => update({ status: 'sent' }, 'Marked as sent. The client link now works.')}>Mark as sent</button>}
          {inv.status === 'sent' && <button className="btn sm" onClick={() => update({ status: 'paid', payment_ref: 'manual' }, 'Marked as paid.')}>Mark paid (cash/UPI)</button>}
          {editable && <button className="btn danger sm" onClick={() => confirm('Void this invoice? It stays in your records but can’t be paid.') && update({ status: 'void' }, 'Invoice voided.')}>Void</button>}
        </div>
      </div>

      {msg && <div className={`no-print ${msg.ok ? 'alert ok' : 'alert'}`} style={{ marginBottom: 14 }}>{msg.t}</div>}

      {(inv.status === 'sent' || inv.status === 'paid') && (
        <div className="card no-print row between" style={{ marginBottom: 16 }}>
          <div><h3>Client payment link</h3><a href={publicUrl} target="_blank" rel="noreferrer" className="small">{publicUrl}</a>
            <p className="small muted">Send it by WhatsApp or email. The client can view, download and pay the invoice.</p></div>
          <button className="btn ghost sm" onClick={() => { navigator.clipboard.writeText(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied ✓' : 'Copy link'}</button>
        </div>
      )}

      {editable && (
        <div className="card no-print stack" style={{ marginBottom: 16 }}>
          <h3>Edit items</h3>
          {items.map((it, i) => (
            <div key={i} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <input style={{ flex: 1, minWidth: 0 }} value={it.description} maxLength={200} onChange={(e) => setItem(i, { description: e.target.value })} aria-label="Description" />
              <input style={{ width: 70 }} type="number" min={0.01} step="0.01" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value as unknown as number })} aria-label="Quantity" />
              <input style={{ width: 110 }} type="number" min={0} step="0.01" value={it.unit_price} onChange={(e) => setItem(i, { unit_price: e.target.value as unknown as number })} aria-label="Unit price" />
              <button className="btn ghost sm" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Remove item">✕</button>
            </div>
          ))}
          <div className="row between">
            <button className="btn ghost sm" onClick={() => setItems([...items, { description: '', qty: 1, unit_price: 0 }])}>+ Add item</button>
            <span className="small muted">Subtotal {money(subtotal, inv.currency)} + {business.tax_label} {Number(inv.tax_rate)}% (calculated on save)</span>
          </div>
          <div className="row">
            <label className="f">Due date<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          </div>
          <div><button className="btn sm" disabled={clean.some((c) => !c.description || !(c.qty > 0) || !(c.unit_price >= 0))}
            onClick={() => update({ items: clean, due_date: due }, 'Invoice saved.')}>Save invoice</button></div>
        </div>
      )}

      <InvoicePaper d={{ ...inv, business: { name: business.name, email: business.email, phone: business.phone, address: business.address, tax_label: business.tax_label } }} />
    </>
  );
}
