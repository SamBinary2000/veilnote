interface StealthOverlayProps {
  visible: boolean;
  onResume: () => void;
}

export function StealthOverlay({ visible, onResume }: StealthOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-50 p-6 text-slate-800">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-7 shadow-lg">
        <span className="inline-block rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-slate-600">
          Reference Notes
        </span>
        <h1 className="mt-3 text-xl font-bold text-slate-900">
          HTTP Status Codes Quick Reference
        </h1>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-600">
          <li>
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
              200 OK
            </code>{' '}
            — Standard response for successful HTTP requests.
          </li>
          <li>
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
              204 No Content
            </code>{' '}
            — Request succeeded with no response body.
          </li>
          <li>
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
              401 Unauthorized
            </code>{' '}
            — Authentication is required or invalid.
          </li>
          <li>
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
              404 Not Found
            </code>{' '}
            — Requested resource could not be found.
          </li>
        </ul>
        <p className="mt-5 text-xs text-slate-500">
          Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5">Esc</kbd>{' '}
          twice or click below to return to your VeilNote session.
        </p>
        <button
          type="button"
          onClick={onResume}
          className="mt-4 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Resume Session
        </button>
      </div>
    </div>
  );
}
