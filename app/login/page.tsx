'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Brand from '../Brand';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('mode') === 'signup') setMode('signup');
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace('/dashboard'); });
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const sb = supabase().auth;
    if (mode === 'signup') {
      const { data, error } = await sb.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/dashboard` } });
      if (error) setMsg({ ok: false, text: error.message });
      else if (data.session) router.replace('/dashboard');
      else setMsg({ ok: true, text: 'Check your inbox and click the confirmation link, then log in.' });
    } else {
      const { error } = await sb.signInWithPassword({ email, password });
      if (error) setMsg({ ok: false, text: error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message });
      else router.replace('/dashboard');
    }
    setBusy(false);
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ marginBottom: 20 }}><Brand /></div>
        <form className="card stack" onSubmit={submit}>
          <h1 style={{ fontSize: '1.5rem' }}>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
          <label className="f">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="f">Password<input type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === 'signup' && <span className="small muted" style={{ fontWeight: 400 }}>At least 8 characters.</span>}
          </label>
          {msg && <div className={msg.ok ? 'alert ok' : 'alert'} role="status">{msg.text}</div>}
          <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}</button>
          <p className="small muted" style={{ textAlign: 'center' }}>
            {mode === 'signup' ? 'Already have an account? ' : 'New to SlotBook? '}
            <button type="button" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setMsg(null); }}
              style={{ background: 'none', border: 0, color: 'var(--blue)', font: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}>
              {mode === 'signup' ? 'Log in' : 'Create an account'}
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}
