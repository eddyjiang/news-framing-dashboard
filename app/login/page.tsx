'use client';
import { useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';

function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const from = searchParams.get('from') || '/';

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const password = inputRef.current?.value ?? '';
    setLoading(true);
    setError('');

    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, from }),
    });

    if (res.ok) {
      router.replace(from);
    } else {
      setError('Wrong password.');
      setLoading(false);
      inputRef.current?.select();
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-2">
            News Framing Dashboard
          </p>
          <h1 className="text-2xl font-bold text-text tracking-tight">
            Enter password to continue
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            ref={inputRef}
            type="password"
            placeholder="Password"
            autoFocus
            required
            className="w-full px-4 py-3 rounded-xl border border-border bg-surface text-text text-sm outline-none focus:border-text/30 transition-colors placeholder:text-faint"
            style={{ caretColor: '#111118' }}
          />
          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-3 rounded-xl bg-text text-bg text-sm font-semibold transition-opacity disabled:opacity-40"
          >
            {loading ? 'Checking…' : 'Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
