import { useEffect, useState } from 'react';
import { renderMarkdown } from '../lib/markdown';
import type { DecryptedPost, PostStatus, ViewMode, Visibility } from '../types';

interface PostEditorProps {
  post: DecryptedPost | null;
  isOwner: boolean;
  saving: boolean;
  onSave: (draft: {
    title: string;
    body: string;
    tags: string[];
    mood: string;
    visibility: Visibility;
    status: PostStatus;
    ttlMinutes: number | null | 'keep';
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const TTL_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Keep current', value: 'keep' },
  { label: 'Never expire', value: 'none' },
  { label: 'Self-destruct in 10m', value: '10' },
  { label: 'Self-destruct in 1h', value: '60' },
  { label: 'Self-destruct in 24h', value: '1440' }
];

function formatCountdown(expiresAt: string | null): string | null {
  if (!expiresAt) return null;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const totalSec = Math.floor(diffMs / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${secs}s left`;
  return `${secs}s left`;
}

export function PostEditor({ post, isOwner, saving, onSave, onDelete }: PostEditorProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [mood, setMood] = useState('quiet');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [status, setStatus] = useState<PostStatus>('draft');
  const [ttlChoice, setTtlChoice] = useState<string>('keep');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [countdown, setCountdown] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    setTitle(post.title);
    setBody(post.body);
    setTagsRaw(post.tags.join(', '));
    setMood(post.mood);
    setVisibility(post.visibility);
    setStatus(post.status);
    setTtlChoice('keep');
    setViewMode(isOwner ? 'split' : 'read');
    setCountdown(formatCountdown(post.expiresAt));
  }, [post?.id, post?.updatedAt, isOwner]);

  useEffect(() => {
    if (!post?.expiresAt) {
      setCountdown(null);
      return;
    }
    const id = window.setInterval(() => {
      setCountdown(formatCountdown(post.expiresAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [post?.expiresAt]);

  if (!post) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
        Select an entry on the left or click <strong className="mx-1 text-slate-300">+ New Entry</strong>{' '}
        to write.
      </div>
    );
  }

  if (post.locked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-6">
          <h2 className="text-base font-semibold text-amber-300">Encrypted Private Entry</h2>
          <p className="mt-2 text-xs text-slate-300">
            This entry could not be decrypted with your current session password. Sign in with the
            password used when it was encrypted.
          </p>
        </div>
      </div>
    );
  }

  const parsedTags = tagsRaw
    .split(',')
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean);

  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const readMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

  async function handleSaveClick() {
    const ttlMinutes =
      ttlChoice === 'keep' ? 'keep' : ttlChoice === 'none' ? null : Number(ttlChoice);
    await onSave({
      title: title.trim() || 'Untitled entry',
      body,
      tags: parsedTags,
      mood,
      visibility,
      status,
      ttlMinutes
    });
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-slate-950">
      {/* Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 bg-slate-900/60 px-5 py-3.5">
        <div className="min-w-[220px] flex-1">
          <input
            type="text"
            value={title}
            disabled={!isOwner}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled entry..."
            className="w-full bg-transparent font-editorial text-2xl font-bold text-slate-100 outline-none placeholder:text-slate-600 disabled:opacity-90"
          />
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={tagsRaw}
              disabled={!isOwner}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="tags (comma separated)"
              className="min-w-[180px] flex-1 bg-transparent font-code text-slate-400 outline-none placeholder:text-slate-600"
            />
            <select
              value={mood}
              disabled={!isOwner}
              onChange={(e) => setMood(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-300 outline-none"
            >
              <option value="quiet">Quiet</option>
              <option value="focused">Focused</option>
              <option value="candid">Candid</option>
              <option value="reflective">Reflective</option>
              <option value="unfiltered">Unfiltered</option>
            </select>
            {countdown && (
              <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-code text-[11px] text-rose-300">
                ⏱ {countdown}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <>
              {/* Public vs Private Toggle */}
              <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    visibility === 'private'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🔒 Private (AES-GCM)
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    visibility === 'public'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🌐 Public
                </button>
              </div>

              {/* Draft / Published Toggle */}
              <button
                type="button"
                onClick={() => setStatus((s) => (s === 'published' ? 'draft' : 'published'))}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                  status === 'published'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                }`}
              >
                {status === 'published' ? 'Published' : 'Draft'}
              </button>

              {/* Self-destruct selector */}
              <select
                value={ttlChoice}
                onChange={(e) => setTtlChoice(e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-300 outline-none"
                aria-label="Self-destruct timer"
              >
                {TTL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
                {(['split', 'write', 'read'] as ViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`rounded-md px-2 py-1 capitalize ${
                      viewMode === mode ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveClick}
                className="rounded-md bg-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50"
              >
                {saving ? 'Syncing...' : 'Save to Cloud'}
              </button>

              {!post.id.startsWith('local-') && (
                <button
                  type="button"
                  onClick={() => onDelete(post.id)}
                  title="Soft-burns from UI while keeping archived in MongoDB"
                  className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                >
                  Burn / Hide
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Panes */}
      <div
        className={`grid min-h-0 flex-1 ${
          viewMode === 'split' && isOwner ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {isOwner && viewMode !== 'read' && (
          <div className="flex min-h-0 flex-col border-r border-slate-800">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write in Markdown...&#10;&#10;Private posts are encrypted with AES-256-GCM in your browser before being sent to MongoDB."
              className="flex-1 resize-none bg-slate-950 p-6 font-code text-sm leading-7 text-slate-100 outline-none placeholder:text-slate-600"
            />
            <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/60 px-5 py-2 font-code text-[11px] text-slate-400">
              <span>
                {words} {words === 1 ? 'word' : 'words'} · {readMinutes} min read
              </span>
              <span className={visibility === 'private' ? 'text-emerald-300' : 'text-sky-300'}>
                {visibility === 'private'
                  ? 'Client-side AES-256-GCM encrypted'
                  : 'Public Markdown entry'}
              </span>
            </div>
          </div>
        )}

        {(viewMode !== 'write' || !isOwner) && (
          <article className="overflow-y-auto bg-slate-950/60 px-8 py-7">
            <div className="mb-3 flex flex-wrap items-center gap-2 font-code text-xs text-slate-400">
              <span
                className={`rounded-full px-2 py-0.5 uppercase ${
                  visibility === 'private'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-sky-500/15 text-sky-300'
                }`}
              >
                {visibility}
              </span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 uppercase text-slate-300">
                {status}
              </span>
              <span>by @{post.authorUsername}</span>
              <span>· mood: {mood}</span>
            </div>

            <h1 className="font-editorial text-3xl font-bold text-slate-100">
              {title.trim() || 'Untitled entry'}
            </h1>

            {parsedTags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {parsedTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-code text-xs text-sky-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div
              className="markdown-preview mt-6 font-editorial text-base"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }}
            />
          </article>
        )}
      </div>
    </section>
  );
}
