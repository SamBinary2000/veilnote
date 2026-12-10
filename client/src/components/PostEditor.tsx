import { useEffect, useState } from 'react';
import { renderMarkdown } from '../lib/markdown';
import type { DecryptedPost, ViewMode, Visibility } from '../types';

interface PostEditorProps {
  post: DecryptedPost | null;
  isOwner: boolean;
  saving: boolean;
  onSaveAndPublish: (draft: {
    title: string;
    body: string;
    tags: string[];
    mood: string;
    visibility: Visibility;
    ttlMinutes: number | null | 'keep';
  }) => Promise<void>;
}

const TTL_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '⏱ Keep current', value: 'keep' },
  { label: '⏱ No expiry', value: 'none' },
  { label: '⏱ 10m TTL', value: '10' },
  { label: '⏱ 1h TTL', value: '60' },
  { label: '⏱ 24h TTL', value: '1440' }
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

export function PostEditor({ post, isOwner, saving, onSaveAndPublish }: PostEditorProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [mood, setMood] = useState('quiet');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [ttlChoice, setTtlChoice] = useState<string>('keep');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [menuOpen, setMenuOpen] = useState(false);
  const [countdown, setCountdown] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    setTitle(post.title);
    setBody(post.body);
    setTagsRaw(post.tags.join(', '));
    setMood(post.mood);
    setVisibility(post.visibility);
    setTtlChoice(post.id.startsWith('local-') ? 'none' : 'keep');
    setViewMode(isOwner ? 'split' : 'read');
    setMenuOpen(false);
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
      <div
        className="flex flex-1 items-center justify-center p-8 text-sm"
        style={{ color: 'var(--text-muted)' }}
      >
        Select an entry on the left or click <strong className="mx-1">+ New Entry</strong> to write.
      </div>
    );
  }

  if (post.locked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <div
          className="max-w-md rounded-xl border p-6"
          style={{
            backgroundColor: 'var(--pill-warn-bg)',
            borderColor: 'var(--pill-warn-border)',
            color: 'var(--pill-warn-fg)'
          }}
        >
          <h2 className="text-base font-semibold">Encrypted Private Entry</h2>
          <p className="mt-2 text-xs">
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

  async function handlePublishClick() {
    const ttlMinutes =
      ttlChoice === 'keep' ? 'keep' : ttlChoice === 'none' ? null : Number(ttlChoice);
    await onSaveAndPublish({
      title: title.trim() || 'Untitled entry',
      body,
      tags: parsedTags,
      mood,
      visibility,
      ttlMinutes
    });
  }

  return (
    <section
      className="flex min-h-0 flex-1 flex-col"
      style={{ backgroundColor: 'var(--bg-shell)', color: 'var(--text-main)' }}
    >
      {/* Clean Single-Row Studio Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3"
        style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="min-w-[200px] flex-1">
          <input
            type="text"
            value={title}
            disabled={!isOwner}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled entry..."
            className="w-full bg-transparent font-editorial text-xl font-bold outline-none disabled:opacity-90"
            style={{ color: 'var(--text-main)' }}
          />
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={tagsRaw}
              disabled={!isOwner}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="#tags (comma separated)"
              className="min-w-[160px] flex-1 bg-transparent font-code text-xs outline-none"
              style={{ color: 'var(--text-muted)' }}
            />
            {countdown && (
              <span
                className="rounded-md border px-2 py-0.5 font-code text-xs font-medium"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-fg)'
                }}
              >
                ⏱ {countdown}
              </span>
            )}
          </div>
        </div>

        {isOwner && (
          <div className="relative flex flex-wrap items-center gap-1.5">
            {/* Public vs Private */}
            <div
              className="inline-flex rounded-lg border p-0.5 text-xs"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className="rounded-md px-2.5 py-1 font-semibold transition"
                style={
                  visibility === 'private'
                    ? {
                        backgroundColor: 'var(--private-bg)',
                        color: 'var(--private-fg)'
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                🔒 Private
              </button>
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className="rounded-md px-2.5 py-1 font-semibold transition"
                style={
                  visibility === 'public'
                    ? {
                        backgroundColor: 'var(--public-bg)',
                        color: 'var(--public-fg)'
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                🌐 Public
              </button>
            </div>

            {/* Self-Destruct Timer */}
            <select
              value={ttlChoice}
              onChange={(e) => setTtlChoice(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
              aria-label="Self-destruct timer"
            >
              {TTL_OPTIONS.filter((opt) => !(post.id.startsWith('local-') && opt.value === 'keep')).map(
                (opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                )
              )}
            </select>

            {/* View Switch */}
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as ViewMode)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
              aria-label="Editor view mode"
            >
              <option value="split">Split</option>
              <option value="write">Write</option>
              <option value="read">Read</option>
            </select>

            {/* More Options (Mood) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
                aria-label="More post options"
              >
                •••
              </button>
              {menuOpen && (
                <div
                  className="absolute right-0 z-20 mt-1.5 w-44 rounded-lg border p-3 shadow-lg"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-main)'
                  }}
                >
                  <label className="block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    Mood
                    <select
                      value={mood}
                      onChange={(e) => setMood(e.target.value)}
                      className="mt-1.5 w-full rounded border px-2 py-1 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-main)'
                      }}
                    >
                      <option value="quiet">Quiet</option>
                      <option value="focused">Focused</option>
                      <option value="candid">Candid</option>
                      <option value="reflective">Reflective</option>
                      <option value="unfiltered">Unfiltered</option>
                    </select>
                  </label>
                </div>
              )}
            </div>

            {/* Merged Save & Publish */}
            <button
              type="button"
              disabled={saving}
              onClick={handlePublishClick}
              className="rounded-lg px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
            >
              {saving ? 'Saving...' : 'Save & Publish'}
            </button>
          </div>
        )}
      </div>

      {/* Panes */}
      <div
        className={`grid min-h-0 flex-1 ${
          viewMode === 'split' && isOwner ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {isOwner && viewMode !== 'read' && (
          <div
            className="flex min-h-0 flex-col border-r"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write in Markdown...&#10;&#10;Nothing leaves this tab until you click Save & Publish. Private entries are AES-256-GCM encrypted in your browser first."
              className="flex-1 resize-none p-6 font-code text-sm leading-7 outline-none"
              style={{ backgroundColor: 'var(--bg-shell)', color: 'var(--text-main)' }}
            />
            <div
              className="flex items-center justify-between border-t px-5 py-2 font-code text-xs"
              style={{
                backgroundColor: 'var(--bg-bar)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)'
              }}
            >
              <span>
                {words} {words === 1 ? 'word' : 'words'} · {readMinutes} min read
              </span>
              <span>
                {visibility === 'private'
                  ? '🔒 Client-side AES-256-GCM'
                  : '🌐 Public Markdown'}
              </span>
            </div>
          </div>
        )}

        {(viewMode !== 'write' || !isOwner) && (
          <article
            className="overflow-y-auto px-8 py-7"
            style={{ backgroundColor: 'var(--bg-shell)' }}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2 font-code text-xs">
              <span
                className="rounded-md border px-2 py-0.5 font-semibold uppercase"
                style={
                  visibility === 'private'
                    ? {
                        backgroundColor: 'var(--private-bg)',
                        borderColor: 'var(--private-border)',
                        color: 'var(--private-fg)'
                      }
                    : {
                        backgroundColor: 'var(--public-bg)',
                        borderColor: 'var(--public-border)',
                        color: 'var(--public-fg)'
                      }
                }
              >
                {visibility}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                @{post.authorUsername} · {mood}
              </span>
            </div>

            <h1 className="font-editorial text-3xl font-bold" style={{ color: 'var(--text-main)' }}>
              {title.trim() || 'Untitled entry'}
            </h1>

            {parsedTags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {parsedTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border px-2 py-0.5 font-code text-xs"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }}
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
