import { useEffect, useState } from 'react';
import type { ApiTelemetry } from '../lib/api';

interface PrivacyHudProps {
  username: string;
  apiBaseUrl: string;
  telemetry: ApiTelemetry;
  autoLockMinutes: number;
  secondsRemaining: number | null;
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
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-300 font-bold">
            ◐
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-slate-100">VeilNote</span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-code text-sky-300">
                @{username}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              RAM-only session · AES-256-GCM private vault · MongoDB Atlas
            </p>
          </div>
        </div>

        {/* Live Privacy HUD Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-code">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition ${
              zeroTraceOk
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
            title="Click to open live Privacy HUD details"
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            <span>
              {snapshot.cookies} cookies · {snapshot.localKeys + snapshot.sessionKeys} storage keys
            </span>
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-300">
            <span className="text-slate-400">Auto-lock:</span>
            <select
              value={autoLockMinutes}
              onChange={(e) => onChangeAutoLock(Number(e.target.value))}
              className="bg-transparent text-sky-300 outline-none"
              aria-label="Auto-lock inactivity timer"
            >
              <option value={1} className="bg-slate-900">1m</option>
              <option value={5} className="bg-slate-900">5m</option>
              <option value={15} className="bg-slate-900">15m</option>
              <option value={0} className="bg-slate-900">Off</option>
            </select>
            {secondsRemaining !== null && autoLockMinutes > 0 && (
              <span className="text-amber-300">({secondsRemaining}s)</span>
            )}
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerStealth}
            className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Stealth (Esc×2)
          </button>
          <button
            type="button"
            onClick={onBurnSession}
            className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            Burn Session
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid gap-3 border-t border-slate-800 bg-slate-950/90 px-4 py-3 text-xs font-code text-slate-300 sm:grid-cols-4">
          <div>
            <div className="text-slate-500">Client Storage Audit</div>
            <div className="mt-0.5">
              document.cookie: <span className="text-emerald-300">{snapshot.cookies}</span> |{' '}
              localStorage: <span className="text-emerald-300">{snapshot.localKeys}</span> |{' '}
              sessionStorage: <span className="text-emerald-300">{snapshot.sessionKeys}</span>
            </div>
          </div>
          <div>
            <div className="text-slate-500">Auth & Key Location</div>
            <div className="mt-0.5 text-sky-300">In-Memory React State Only (RAM)</div>
          </div>
          <div>
            <div className="text-slate-500">API Origin</div>
            <div className="mt-0.5 truncate text-slate-200" title={apiBaseUrl}>
              {apiBaseUrl || 'Not configured'}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Outbound Calls (This Tab)</div>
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
