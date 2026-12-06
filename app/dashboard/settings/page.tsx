'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errText } from '@/lib/format';
import { useBusiness } from '../context';

export default function Settings() {
  const { business, reload } = useBusiness();
  const [f, setF] = useState({
    name: business.name, slug: business.slug, email: business.email || '', phone: business.phone || '',
    address: business.address || '', tax_rate: String(business.tax_rate), tax_label: business.tax_label,
    invoice_prefix: business.invoice_prefix, slot_step_min: String(business.slot_step_min),
  });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    const { error } = await supabase().from('businesses').update({
      name: f.name.trim(), slug: f.slug.trim().toLowerCase(), email: f.email.trim() || null, phone: f.phone.trim() || null,
      address: f.address.trim() || null, tax_rate: Number(f.tax_rate) || 0, tax_label: f.tax_label.trim() || 'Tax',
      invoice_prefix: f.invoice_prefix.trim().toUpperCase(), slot_step_min: Number(f.slot_step_min),
    }).eq('id', business.id);
    if (error) setMsg({ ok: false, t: errText(error) });
    else { setMsg({ ok: true, t: 'Saved.' }); await reload(); }
  }

  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p className="muted">Shown on your booking page and invoices.</p></div></div>
      <form className="card stack" style={{ maxWidth: 640 }} onSubmit={save}>
        <div className="grid2">
          <label className="f">Business name<input required minLength={2} maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
          <label className="f">Booking link (…/b/)<input required pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" value={f.slug} onChange={(e) => set('slug', e.target.value)} /></label>
          <label className="f">Email on invoices<input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></label>
          <label className="f">Phone<input value={f.phone} maxLength={30} onChange={(e) => set('phone', e.target.value)} /></label>
        </div>
        <label className="f">Address<input value={f.address} maxLength={200} onChange={(e) => set('address', e.target.value)} /></label>
        <div className="grid2">
          <label className="f">Tax name (e.g. GST, VAT)<input value={f.tax_label} maxLength={20} onChange={(e) => set('tax_label', e.target.value)} /></label>
          <label className="f">Tax rate %<input type="number" min={0} max={50} step="0.01" value={f.tax_rate} onChange={(e) => set('tax_rate', e.target.value)} /></label>
          <label className="f">Invoice number prefix<input pattern="[A-Za-z0-9]{1,8}" value={f.invoice_prefix} onChange={(e) => set('invoice_prefix', e.target.value)} /></label>
          <label className="f">Booking slots every
            <select value={f.slot_step_min} onChange={(e) => set('slot_step_min', e.target.value)}>
              {[10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </label>
        </div>
        <p className="small muted">Currency ({business.currency}) and time zone ({business.timezone}) are fixed after setup so existing invoices and bookings stay correct.</p>
        {msg && <div className={msg.ok ? 'alert ok' : 'alert'}>{msg.t}</div>}
        <div><button className="btn">Save settings</button></div>
      </form>
    </>
  );
}
