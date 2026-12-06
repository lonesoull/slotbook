'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Service } from '@/lib/types';
import { errText, money } from '@/lib/format';
import { useBusiness } from '../context';

const blank = { name: '', duration_min: '30', price: '0' };

export default function Services() {
  const { business } = useBusiness();
  const [list, setList] = useState<Service[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase().from('services').select('*').order('active', { ascending: false }).order('name');
    setList((data || []) as Service[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const row = { name: form.name.trim(), duration_min: Number(form.duration_min), price: Number(form.price) };
    const q = editing ? supabase().from('services').update(row).eq('id', editing)
                      : supabase().from('services').insert({ ...row, business_id: business.id });
    const { error } = await q;
    if (error) { setErr(errText(error)); return; }
    setForm(blank); setEditing(null); load();
  }
  async function toggle(s: Service) {
    await supabase().from('services').update({ active: !s.active }).eq('id', s.id); load();
  }

  return (
    <>
      <div className="page-head"><div><h1>Services</h1><p className="muted">What clients can book, how long it takes and what it costs.</p></div></div>
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="card">
          {list.length === 0 ? <div className="empty">No services yet. Add your first one.</div> : (
            <table>
              <thead><tr><th>Service</th><th>Length</th><th className="num">Price</th><th /></tr></thead>
              <tbody>{list.map((s) => (
                <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                  <td>{s.name}{!s.active && <span className="badge" style={{ marginLeft: 6 }}>Hidden</span>}</td>
                  <td>{s.duration_min} min</td>
                  <td className="num">{money(s.price, business.currency)}</td>
                  <td className="num" style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn ghost sm" onClick={() => { setEditing(s.id); setForm({ name: s.name, duration_min: String(s.duration_min), price: String(s.price) }); }}>Edit</button>{' '}
                    <button className="btn ghost sm" onClick={() => toggle(s)}>{s.active ? 'Hide' : 'Show'}</button>
                  </td>
                </tr>))}
              </tbody>
            </table>
          )}
          <p className="small muted" style={{ marginTop: 10 }}>Hidden services stay on past bookings and invoices but can’t be booked.</p>
        </div>
        <form className="card stack" onSubmit={save}>
          <h2>{editing ? 'Edit service' : 'Add a service'}</h2>
          <label className="f">Name<input required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Haircut" /></label>
          <div className="grid2">
            <label className="f">Length (minutes)<input type="number" required min={5} max={480} step={5} value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} /></label>
            <label className="f">Price ({business.currency})<input type="number" required min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          </div>
          {err && <div className="alert">{err}</div>}
          <div className="row"><button className="btn">{editing ? 'Save changes' : 'Add service'}</button>
            {editing && <button type="button" className="btn ghost" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}</div>
        </form>
      </div>
    </>
  );
}
