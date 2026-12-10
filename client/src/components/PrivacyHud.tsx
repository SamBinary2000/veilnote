import { useEffect, useState } from 'react';
import type { ApiTelemetry } from '../lib/api';

interface PrivacyHudProps {
  username: string;
  apiBaseUrl: string;
  telemetry: ApiTelemetry;
  autoLockMinutes: number;
  secondsRemaining: number | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onChangeAutoLock: (minutes: number) => void;
  onTriggerStealth: () => void;
  onBurnSession: () => void;
}

interface StorageSnapshot {
  cookies: number;
  localKeys: number;
  sessionKeys: number;
}

function readStorageSnapshot(): StorageSnapshot {
  const cookies = document.cookie
    ? document.cookie.split(';').filter((part) => part.trim().length > 0).length
    : 0;
  let localKeys = 0;
  let sessionKeys = 0;
  try {
    localKeys = window.localStorage.length;
    sessionKeys = window.sessionStorage.length;
  } catch {
    localKeys = 0;
    sessionKeys = 0;
  }
  return { cookies, localKeys, sessionKeys };
}

export function PrivacyHud({
  username,
  apiBaseUrl,
  telemetry,
  autoLockMinutes,
  secondsRemaining,
  theme,
  onToggleTheme,
  onChangeAutoLock,
  onTriggerStealth,
  onBurnSession
}: PrivacyHudProps) {
  const [expanded, setExpanded] = useState(false);
  const [snapshot, setSnapshot] = useState<StorageSnapshot>(() => readStorageSnapshot());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSnapshot(readStorageSnapshot());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const zeroTraceOk =
    snapshot.cookies === 0 && snapshot.localKeys === 0 && snapshot.sessionKeys === 0;

  return (
    <header
      className="border-b"
      style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        {/* Left: Brand + User */}
        <div className="flex items-center gap-2.5">
          <div
            className="grid h-8 w-8 place-items-center rounded-lg border font-bold text-sm"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-main)'
            }}
          >
            ◐
          </div>
          <div className="flex items-center gap-2">
            <span className="font-editorial text-base font-bold tracking-tight">VeilNote</span>
            <span
              className="rounded-md border px-2 py-0.5 font-code text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)'
              }}
            >
              @{username}
            </span>
          </div>
        </div>

        {/* Center: Single Compact Privacy + Auto-lock Pill */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-1 font-code text-xs font-medium transition"
          style={
            zeroTraceOk
              ? {
                  backgroundColor: 'var(--pill-ok-bg)',
                  borderColor: 'var(--pill-ok-border)',
                  color: 'var(--pill-ok-fg)'
                }
              : {
                  backgroundColor: 'var(--pill-warn-bg)',
                  borderColor: 'var(--pill-warn-border)',
                  color: 'var(--pill-warn-fg)'
                }
          }
          title="Click to inspect Privacy HUD and Auto-lock timer"
        >
          <span className="h-2 w-2 rounded-full bg-current" />
          <span>
            {snapshot.cookies} cookies · {snapshot.localKeys + snapshot.sessionKeys} keys
            {autoLockMinutes > 0 && secondsRemaining !== null ? ` · ${secondsRemaining}s` : ''}
          </span>
          <span className="opacity-75">▾</span>
        </button>

        {/* Right: Theme + Cute Boss-Key + Burn Session */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)'
            }}
            title={theme === 'dark' ? 'Switch to Ivory Light theme' : 'Switch to Espresso Dark theme'}
            aria-label="Toggle Light or Dark theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          <button
            type="button"
            onClick={onTriggerStealth}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)'
            }}
            title="Hide screen with random meme (or press Esc twice)"
            aria-label="Quick disguise (Esc twice)"
          >
            🎭
          </button>

          <button
            type="button"
            onClick={onBurnSession}
            className="rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-fg)'
            }}
          >
            Burn Session
          </button>
        </div>
      </div>

      {expanded && (
        <div
          className="grid gap-3 border-t px-4 py-3 font-code text-xs sm:grid-cols-4"
          style={{
            backgroundColor: 'var(--bg-shell)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)'
          }}
        >
          <div>
            <div className="font-semibold" style={{ color: 'var(--text-main)' }}>
              Client Storage Audit
            </div>
            <div className="mt-0.5">
              cookies: {snapshot.cookies} · local: {snapshot.localKeys} · session:{' '}
              {snapshot.sessionKeys}
            </div>
          </div>

          <div>
            <div className="font-semibold" style={{ color: 'var(--text-main)' }}>
              Auto-Lock Timer
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <select
                value={autoLockMinutes}
                onChange={(e) => onChangeAutoLock(Number(e.target.value))}
                className="rounded border px-2 py-0.5 outline-none"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
                aria-label="Auto-lock inactivity timer"
              >
                <option value={1}>1 min</option>
                <option value={5}>5 min</option>
                <option value={15}>15 min</option>
                <option value={0}>Off</option>
              </select>
              {secondsRemaining !== null && autoLockMinutes > 0 && (
                <span>({secondsRemaining}s left)</span>
              )}
            </div>
          </div>

          <div>
            <div className="font-semibold" style={{ color: 'var(--text-main)' }}>
              API Origin (RAM)
            </div>
            <div className="mt-0.5 truncate" title={apiBaseUrl}>
              {apiBaseUrl || 'Not configured'}
            </div>
          </div>

          <div>
            <div className="font-semibold" style={{ color: 'var(--text-main)' }}>
              Outbound Calls
            </div>
            <div className="mt-0.5">
              {telemetry.requestCount} calls · last: {telemetry.lastEndpoint} (
              {telemetry.lastStatus ?? '-'})
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
