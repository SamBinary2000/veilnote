import { useState, type FormEvent } from 'react';

interface AuthScreenProps {
  apiBaseUrl: string;
  onChangeApiBaseUrl: (url: string) => void;
  onRegister: (input: { username: string; email: string; password: string }) => Promise<void>;
  onLogin: (input: { identifier: string; password: string }) => Promise<void>;
  lockNotice: string | null;
}

export function AuthScreen({
  apiBaseUrl,
  onChangeApiBaseUrl,
  onRegister,
  onLogin,
  lockNotice
}: AuthScreenProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showApiConfig, setShowApiConfig] = useState(!apiBaseUrl);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        await onRegister({ username: username.trim(), email: email.trim(), password });
      } else {
        await onLogin({ identifier: identifier.trim(), password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-sky-400/30 bg-sky-500/10 text-lg text-sky-300">
            ◐
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">VeilNote Incognito Blog</h1>
            <p className="text-xs text-slate-400">
              RAM-only session · Zero cookies · Client-encrypted private entries
            </p>
          </div>
        </div>

        {lockNotice && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {lockNotice}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-md py-2 transition ${
              mode === 'register' ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-md py-2 transition ${
              mode === 'login' ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Unique Username
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ghost_writer"
                  autoComplete="off"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="off"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Username or Email
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="ghost_writer or you@example.com"
                autoComplete="off"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Password <span className="text-slate-500">(also derives AES-256 vault key in RAM)</span>
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
            />
          </div>

          <div className="border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => setShowApiConfig((v) => !v)}
              className="text-xs text-slate-400 underline hover:text-slate-200"
            >
              {showApiConfig ? 'Hide API Endpoint' : 'Configure Vercel API Endpoint'}
            </button>
            {showApiConfig && (
              <div className="mt-2">
                <input
                  type="url"
                  value={apiBaseUrl}
                  onChange={(e) => onChangeApiBaseUrl(e.target.value)}
                  placeholder="https://your-veilnote-api.vercel.app"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-code text-sky-300 outline-none focus:border-sky-400"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Held in RAM only (or baked in via <code>VITE_API_BASE_URL</code> at build time).
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-sky-400 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50"
          >
            {loading
              ? 'Working...'
              : mode === 'register'
                ? 'Register & Start Incognito Session'
                : 'Sign In to RAM Session'}
          </button>
        </form>
      </div>
    </div>
  );
}
