'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errText } from '@/lib/format';

const ZONES = ['Asia/Kolkata', 'Europe/London', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Australia/Sydney', 'Australia/Melbourne', 'Australia/Perth', 'Asia/Dubai', 'Asia/Singapore', 'Europe/Berlin'];
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export default function Onboarding({ onDone }: { onDone: () => Promise<void> }) {
  const guessTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [f, setF] = useState({
    name: '', slug: '', kind: 'salon', currency: 'INR',
    timezone: ZONES.includes(guessTz) ? guessTz : 'Asia/Kolkata', tax_rate: '0', tax_label: 'GST', sample: true,
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: string, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase().from('businesses').insert({
      name: f.name.trim(), slug: f.slug, kind: f.kind, currency: f.currency, timezone: f.timezone,
      tax_rate: Number(f.tax_rate) || 0, tax_label: f.tax_label || 'Tax',
    });
    if (error) { setErr(errText(error)); setBusy(false); return; }
    if (f.sample) {
      const r = await supabase().rpc('load_sample_data');
      if (r.error) setErr(errText(r.error));
    }
    await onDone();
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <form className="card stack" style={{ width: '100%', maxWidth: 560 }} onSubmit={save}>
        <h1 style={{ fontSize: '1.6rem' }}>Set up your business</h1>
        <p className="muted">This takes one minute. You can change everything later in Settings.</p>
        <label className="f">Business name
          <input required minLength={2} maxLength={80} value={f.name} placeholder="Glow Salon"
            onChange={(e) => { set('name', e.target.value); if (!slugTouched) set('slug', slugify(e.target.value)); }} />
        </label>
        <label className="f">Your booking link
          <div className="row" style={{ gap: 0, marginTop: 5, flexWrap: 'nowrap' }}>
            <span className="small muted" style={{ padding: '9px 8px 9px 0', whiteSpace: 'nowrap' }}>…/b/</span>
            <input required pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" title="3–40 lowercase letters, numbers or dashes"
              value={f.slug} onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} style={{ flex: 1 }} />
          </div>
        </label>
        <div className="grid2">
          <label className="f">Type of business
            <select value={f.kind} onChange={(e) => set('kind', e.target.value)}>
              <option value="salon">Salon / barber</option><option value="tutor">Tutor / coach</option>
              <option value="clinic">Clinic / therapist</option><option value="studio">Studio / fitness</option><option value="other">Other</option>
            </select>
          </label>
          <label className="f">Currency
            <select value={f.currency} onChange={(e) => set('currency', e.target.value)}>
              {['INR', 'USD', 'GBP', 'AUD', 'EUR'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="f">Time zone
            <select value={f.timezone} onChange={(e) => set('timezone', e.target.value)}>
              {ZONES.map((z) => <option key={z}>{z}</option>)}
            </select>
          </label>
          <div className="row" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'nowrap' }}>
            <label className="f" style={{ flex: 1 }}>Tax name<input value={f.tax_label} maxLength={20} onChange={(e) => set('tax_label', e.target.value)} /></label>
            <label className="f" style={{ width: 90 }}>Rate %<input type="number" min={0} max={50} step="0.01" value={f.tax_rate} onChange={(e) => set('tax_rate', e.target.value)} /></label>
          </div>
        </div>
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={f.sample} onChange={(e) => set('sample', e.target.checked)} />
          Add example services and opening hours (Mon–Sat, 10:00–19:00) to get started
        </label>
        {err && <div className="alert">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create my booking page'}</button>
      </form>
    </main>
  );
}
