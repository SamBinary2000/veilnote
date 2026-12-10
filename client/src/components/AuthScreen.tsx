import { useState, type FormEvent } from 'react';

interface AuthScreenProps {
  apiBaseUrl: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onChangeApiBaseUrl: (url: string) => void;
  onRegister: (input: { username: string; email: string; password: string }) => Promise<void>;
  onLogin: (input: { identifier: string; password: string }) => Promise<void>;
  lockNotice: string | null;
}

export function AuthScreen({
  apiBaseUrl,
  theme,
  onToggleTheme,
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
    <div
      className="flex min-h-screen items-center justify-center p-4 transition-colors"
      style={{ backgroundColor: 'var(--bg-shell)', color: 'var(--text-main)' }}
    >
      <div
        className="w-full max-w-md rounded-xl border p-7 shadow-xl"
        style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="grid h-10 w-10 place-items-center rounded-lg border text-lg font-bold"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-main)'
              }}
            >
              ◐
            </div>
            <div>
              <h1 className="font-editorial text-xl font-bold tracking-tight">
                VeilNote Incognito
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                RAM-only session · Zero cookies · Client-encrypted vault
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)'
            }}
            title={theme === 'dark' ? 'Switch to Ivory Light' : 'Switch to Espresso Dark'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>

        {lockNotice && (
          <div
            className="mt-4 rounded-lg border px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--pill-warn-bg)',
              borderColor: 'var(--pill-warn-border)',
              color: 'var(--pill-warn-fg)'
            }}
          >
            {lockNotice}
          </div>
        )}

        <div
          className="mt-5 grid grid-cols-2 rounded-lg border p-1 text-xs font-semibold"
          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className="rounded-md py-2 transition"
            style={
              mode === 'register'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : { color: 'var(--text-muted)' }
            }
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className="rounded-md py-2 transition"
            style={
              mode === 'login'
                ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                : { color: 'var(--text-muted)' }
            }
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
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
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)'
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="off"
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)'
                  }}
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Username or Email
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="ghost_writer or you@example.com"
                autoComplete="off"
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Password <span className="opacity-80">(also derives AES-256 key in RAM)</span>
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />
          </div>

          <div className="border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setShowApiConfig((v) => !v)}
              className="text-xs underline"
              style={{ color: 'var(--text-muted)' }}
            >
              {showApiConfig ? 'Hide API Endpoint' : 'Configure Vercel API Endpoint'}
            </button>
            {showApiConfig && (
              <div className="mt-2">
                <input
                  type="url"
                  value={apiBaseUrl}
                  onChange={(e) => onChangeApiBaseUrl(e.target.value)}
                  placeholder="https://veilnote-one.vercel.app"
                  className="w-full rounded-lg border px-3 py-2 font-code text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)'
                  }}
                />
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Held in RAM only (or set via <code>VITE_API_BASE_URL</code>).
                </p>
              </div>
            )}
          </div>

          {error && (
            <div
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-fg)'
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg py-2.5 text-sm font-bold transition disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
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
