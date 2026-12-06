'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import InvoicePaper, { type PaperData } from '../../InvoicePaper';

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void } } }

function loadScript(src: string) {
  return new Promise<boolean>((res) => {
    if (document.querySelector(`script[src="${src}"]`)) return res(true);
    const s = document.createElement('script'); s.src = src; s.onload = () => res(true); s.onerror = () => res(false);
    document.body.appendChild(s);
  });
}

export default function PublicInvoice() {
  const { token } = useParams<{ token: string }>();
  const [inv, setInv] = useState<PaperData | null | undefined>(undefined);
  const [payEnabled, setPayEnabled] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase().rpc('get_public_invoice', { p_token: token });
    setInv((data as PaperData) || null);
  }, [token]);
  useEffect(() => {
    load();
    fetch('/api/pay/status').then((r) => r.json()).then((j) => setPayEnabled(!!j.enabled)).catch(() => {});
  }, [load]);

  async function pay() {
    setBusy(true); setMsg(null);
    const ok = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    const r = await fetch('/api/pay/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const o = await r.json();
    if (!ok || !r.ok || !window.Razorpay) { setMsg({ ok: false, t: o.error || 'Could not start payment.' }); setBusy(false); return; }
    const rz = new window.Razorpay({
      key: o.key_id, order_id: o.order_id, amount: o.amount, currency: o.currency, name: o.name, description: o.description,
      prefill: o.prefill, theme: { color: '#0F1B2D' },
      modal: { ondismiss: () => setBusy(false) },
      handler: async (resp: Record<string, string>) => {
        const v = await fetch('/api/pay/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, ...resp }) });
        const j = await v.json();
        setMsg(v.ok ? { ok: true, t: 'Payment received. Thank you!' } : { ok: false, t: j.error || 'Payment could not be verified.' });
        setBusy(false); load();
      },
    });
    rz.open();
  }

  if (inv === undefined) return <div className="empty" style={{ paddingTop: 120 }}>Loading…</div>;
  if (inv === null) return <div className="wrap" style={{ paddingTop: 100 }}><h1>Invoice not found</h1><p className="muted">This link may be wrong, or the invoice hasn’t been sent yet.</p></div>;

  return (
    <main className="wrap" style={{ maxWidth: 860, padding: '28px 20px 60px' }}>
      <div className="row between no-print" style={{ marginBottom: 16 }}>
        <span className="small muted">Invoice from {inv.business.name}</span>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn ghost sm" onClick={() => window.print()}>Download PDF</button>
          {inv.status === 'sent' && payEnabled && inv.currency === 'INR' && <button className="btn amber sm" onClick={pay} disabled={busy}>{busy ? 'Opening…' : 'Pay now'}</button>}
        </div>
      </div>
      {msg && <div className={`no-print ${msg.ok ? 'alert ok' : 'alert'}`} style={{ marginBottom: 14 }}>{msg.t}</div>}
      <InvoicePaper d={inv} />
      {inv.status === 'sent' && (!payEnabled || inv.currency !== 'INR') && (
        <p className="small muted no-print" style={{ textAlign: 'center', marginTop: 16 }}>Please pay {inv.business.name} using the details they’ve shared with you.</p>
      )}
    </main>
  );
}
