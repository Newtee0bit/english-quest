import { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { syncBidirectional } from '../lib/cloudSync';
import { useGame } from '../context/GameContext';

export function CloudSyncPanel() {
  const { state, importState } = useGame();
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <section className="guild-card p-5">
        <div className="flex items-start gap-3">
          <CloudOff className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <div>
            <h2 className="font-display text-lg font-bold">Cloud Sync (Optional)</h2>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Running in <strong>local-only mode</strong>. All progress, Vault cards, writings, and saved web items stay safely in your browser storage. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to enable cross-device sync (PC &lt;-&gt; Phone).
            </p>
          </div>
        </div>
      </section>
    );
  }

  const handleSync = async (uid: string) => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const merged = await syncBidirectional(uid, state);
      importState(merged);
      setLastSyncedAt(new Date().toLocaleTimeString());
      setStatus('Synced progress, Mistake Vault, writings, and saved library across devices.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cloud sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      if (authMode === 'magic') {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin },
        });
        if (otpErr) throw otpErr;
        setStatus('Magic link sent! Open the link in your email to sign in.');
      } else if (authMode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpErr) throw signUpErr;
        if (data.user && data.session) {
          await handleSync(data.user.id);
        } else {
          setStatus('Account created! Check your email to confirm before signing in.');
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        if (data.user) {
          await handleSync(data.user.id);
        }
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setStatus('Signed out. Local progress remains intact on this device.');
  };

  return (
    <section className="guild-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud className="h-5 w-5" style={{ color: 'var(--accent-teal)' }} />
          <h2 className="font-display text-lg font-bold">Cross-Device Cloud Sync</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ background: user ? 'var(--accent-sage-soft)' : 'var(--bg-surface-muted)', color: user ? 'var(--accent-sage)' : 'var(--text-muted)' }}>
          <ShieldCheck className="h-3.5 w-3.5" />
          {user ? 'RLS Connected' : 'Supabase Ready'}
        </span>
      </div>

      {user ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-xl p-3 text-xs" style={{ background: 'var(--bg-surface-muted)' }}>
            Signed in as <strong>{user.email}</strong>
            {lastSyncedAt && <span className="ml-2 opacity-75">· Last sync {lastSyncedAt}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => handleSync(user.id)} disabled={busy} className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> {busy ? 'Syncing...' : 'Sync Now'}
            </button>
            <button onClick={handleSignOut} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleAuthSubmit} className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['signin', 'Sign In'],
                ['signup', 'Create Account'],
                ['magic', 'Magic Link'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setAuthMode(m);
                  setError(null);
                  setStatus(null);
                }}
                className="rounded-full px-3 py-1 font-semibold"
                style={{
                  background: authMode === m ? 'var(--bg-sidebar)' : 'var(--bg-surface-muted)',
                  color: authMode === m ? '#f6d586' : 'var(--text-primary)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="rounded-xl border px-3 py-2 text-sm"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            {authMode !== 'magic' && (
              <input
                type="password"
                required
                minLength={6}
                autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="rounded-xl border px-3 py-2 text-sm"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            )}
          </div>

          <button disabled={busy} className="guild-btn-primary px-4 py-2 text-xs">
            {busy ? 'Working...' : authMode === 'magic' ? 'Send Magic Link' : authMode === 'signup' ? 'Sign Up & Sync' : 'Sign In & Sync'}
          </button>
        </form>
      )}

      {status && (
        <div className="mt-3 rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
          {status}
        </div>
      )}
      {error && (
        <div className="mt-3 rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
          {error}
        </div>
      )}
    </section>
  );
}
