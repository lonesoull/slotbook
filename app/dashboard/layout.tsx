'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import type { Business } from '@/lib/types';
import { BusinessContext } from './context';
import Onboarding from './Onboarding';

const NAV = [
  ['/dashboard', 'Overview'], ['/dashboard/bookings', 'Calendar'], ['/dashboard/invoices', 'Invoices'],
  ['/dashboard/clients', 'Clients'], ['/dashboard/services', 'Services'], ['/dashboard/hours', 'Opening hours'],
  ['/dashboard/settings', 'Settings'],
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<'loading' | 'onboarding' | 'ready'>('loading');
  const [business, setBusiness] = useState<Business | null>(null);
  const [email, setEmail] = useState('');

  const load = useCallback(async () => {
    const { data: { session } } = await supabase().auth.getSession();
    if (!session) { router.replace('/login'); return; }
    setEmail(session.user.email || '');
    const { data } = await supabase().from('businesses').select('*').maybeSingle();
    if (data) { setBusiness(data as Business); setState('ready'); } else setState('onboarding');
  }, [router]);

  useEffect(() => {
    load();
    const { data: sub } = supabase().auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') router.replace('/login'); });
    return () => sub.subscription.unsubscribe();
  }, [load, router]);

  if (state === 'loading') return <div className="empty" style={{ paddingTop: 120 }}>Loading…</div>;
  if (state === 'onboarding' || !business) return <Onboarding onDone={load} />;

  return (
    <BusinessContext.Provider value={{ business, reload: load, email }}>
      <div className="shell">
        <aside className="side no-print">
          <Link href="/dashboard" className="brand"><span className="brand-mark" aria-hidden="true">S</span>SlotBook</Link>
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className={`nav ${(href === '/dashboard' ? path === href : path.startsWith(href)) ? 'on' : ''}`}>{label}</Link>
          ))}
          <div className="foot">
            <div style={{ color: '#fff', fontWeight: 600 }}>{business.name}</div>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</div>
            <button onClick={() => supabase().auth.signOut()}>Log out</button>
          </div>
        </aside>
        <main className="main">{children}</main>
      </div>
    </BusinessContext.Provider>
  );
}
