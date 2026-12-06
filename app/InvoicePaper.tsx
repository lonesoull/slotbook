import type { InvoiceItem } from '@/lib/types';
import { fmtDate, money } from '@/lib/format';

export type PaperData = {
  number: string; issue_date: string; due_date: string; items: InvoiceItem[]; subtotal: number; tax_rate: number;
  tax: number; total: number; currency: string; status: string; paid_at?: string | null;
  business: { name: string; email?: string | null; phone?: string | null; address?: string | null; tax_label: string };
  client: { name: string; email: string } | null;
};

/** The printable invoice, shared by the owner's view and the client's public link. */
export default function InvoicePaper({ d }: { d: PaperData }) {
  return (
    <div className="paper">
      <div className="top">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>{d.business.name}</h1>
          <div className="small muted">
            {d.business.address && <div>{d.business.address}</div>}
            {[d.business.email, d.business.phone].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', fontWeight: 600 }}>Invoice</div>
          <div><b>{d.number}</b></div>
          <div className="small muted">Issued {fmtDate(d.issue_date)} · Due {fmtDate(d.due_date)}</div>
          {d.status === 'paid' && <div style={{ marginTop: 6 }}><span className="badge paid">PAID{d.paid_at ? ` · ${fmtDate(d.paid_at)}` : ''}</span></div>}
          {d.status === 'void' && <div style={{ marginTop: 6 }}><span className="badge void">VOID</span></div>}
        </div>
      </div>
      <div style={{ marginBottom: 24 }}>
        <div className="small muted">Bill to</div>
        <b>{d.client?.name}</b><div className="small">{d.client?.email}</div>
      </div>
      <table>
        <thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr></thead>
        <tbody>{d.items.map((it, i) => (
          <tr key={i}><td>{it.description}</td><td className="num">{it.qty}</td><td className="num">{money(it.unit_price, d.currency)}</td>
            <td className="num">{money(Math.round(it.qty * it.unit_price * 100) / 100, d.currency)}</td></tr>))}
        </tbody>
      </table>
      <div className="tot" style={{ marginTop: 16 }}>
        <div><span>Subtotal</span><span>{money(d.subtotal, d.currency)}</span></div>
        {Number(d.tax_rate) > 0 && <div><span>{d.business.tax_label} ({Number(d.tax_rate)}%)</span><span>{money(d.tax, d.currency)}</span></div>}
        <div className="grand"><span>Total</span><span>{money(d.total, d.currency)}</span></div>
      </div>
      <p className="small muted" style={{ marginTop: 32 }}>Thank you for your business.</p>
    </div>
  );
}
