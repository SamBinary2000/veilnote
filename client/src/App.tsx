import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { PostEditor } from './components/PostEditor';
import { PrivacyHud } from './components/PrivacyHud';
import { StealthOverlay } from './components/StealthOverlay';
import { ApiClient, getDefaultApiBase, type ApiTelemetry } from './lib/api';
import { decryptPrivatePost, encryptPrivatePost } from './lib/crypto';
import type {
  AuthUser,
  DecryptedPost,
  FeedTab,
  ServerPost,
  Visibility
} from './types';

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getDefaultApiBase());
  const [telemetry, setTelemetry] = useState<ApiTelemetry>({
    requestCount: 0,
    lastEndpoint: 'none',
    lastStatus: null
  });

  const apiRef = useRef<ApiClient | null>(null);
  if (!apiRef.current) {
    apiRef.current = new ApiClient(apiBaseUrl, setTelemetry);
  }

  const [user, setUser] = useState<AuthUser | null>(null);
  const [vaultPassphrase, setVaultPassphrase] = useState<string | null>(null);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  const [posts, setPosts] = useState<DecryptedPost[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [feedTab, setFeedTab] = useState<FeedTab>('mine');
  const [search, setSearch] = useState('');
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [stealth, setStealth] = useState(false);
  const lastEscRef = useRef<number>(0);

  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(5);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(5 * 60);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleApiBaseChange = useCallback((url: string) => {
    setApiBaseUrl(url);
    apiRef.current?.setBaseUrl(url);
  }, []);

  const burnSession = useCallback((notice?: string) => {
    apiRef.current?.setToken(null);
    setUser(null);
    setVaultPassphrase(null);
    setPosts([]);
    setActiveId(null);
    setBannerError(null);
    setStealth(false);
    setLockNotice(notice ?? 'Session burned. Auth token, vault key, and posts cleared from RAM.');
  }, []);

  const hydratePosts = useCallback(
    async (rawPosts: ServerPost[], passphrase: string | null): Promise<DecryptedPost[]> => {
      const result: DecryptedPost[] = [];
      for (const item of rawPosts) {
        if (item.visibility === 'private' && item.encryptedPayload) {
          if (!passphrase) {
            result.push({ ...item, locked: true });
            continue;
          }
          try {
            const decrypted = await decryptPrivatePost(item.encryptedPayload, passphrase);
            result.push({
              ...item,
              title: decrypted.title,
              body: decrypted.body,
              tags: decrypted.tags,
              locked: false
            });
          } catch {
            result.push({ ...item, locked: true });
          }
        } else {
          result.push({ ...item, locked: false });
        }
      }
      return result;
    },
    []
  );

  const refreshPosts = useCallback(
    async (passphraseOverride?: string) => {
      const api = apiRef.current;
      if (!api) return;
      setLoadingPosts(true);
      setBannerError(null);
      try {
        const { posts: raw } = await api.listPosts('all');
        const key = passphraseOverride ?? vaultPassphrase;
        const decoded = await hydratePosts(raw, key);
        setPosts(decoded);
        setActiveId((prev) =>
          prev && decoded.some((p) => p.id === prev) ? prev : decoded[0]?.id ?? null
        );
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Failed to load posts');
      } finally {
        setLoadingPosts(false);
      }
    },
    [hydratePosts, vaultPassphrase]
  );

  async function handleRegister(input: { username: string; email: string; password: string }) {
    const api = apiRef.current!;
    const res = await api.register(input);
    api.setToken(res.token);
    setUser(res.user);
    setVaultPassphrase(input.password);
    setLockNotice(null);
    await refreshPosts(input.password);
  }

  async function handleLogin(input: { identifier: string; password: string }) {
    const api = apiRef.current!;
    const res = await api.login(input);
    api.setToken(res.token);
    setUser(res.user);
    setVaultPassphrase(input.password);
    setLockNotice(null);
    await refreshPosts(input.password);
  }

  // Boss-key Esc×2 listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const now = Date.now();
        if (now - lastEscRef.current < 450) {
          setStealth((prev) => {
            const next = !prev;
            document.title = next ? 'Daily Memes — Feed' : 'VeilNote — Incognito Blog';
            return next;
          });
          lastEscRef.current = 0;
        } else {
          lastEscRef.current = now;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-lock inactivity countdown
  useEffect(() => {
    if (!user || autoLockMinutes <= 0) {
      setSecondsRemaining(null);
      return;
    }

    let remaining = autoLockMinutes * 60;
    setSecondsRemaining(remaining);

    const resetTimer = () => {
      remaining = autoLockMinutes * 60;
      setSecondsRemaining(remaining);
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    const interval = window.setInterval(() => {
      remaining -= 1;
      setSecondsRemaining(remaining);
      if (remaining <= 0) {
        burnSession('Session auto-locked due to inactivity. All RAM secrets were wiped.');
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      window.clearInterval(interval);
    };
  }, [user, autoLockMinutes, burnSession]);

  // Self-destruct live expiry check
  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      const nowMs = Date.now();
      setPosts((prev) =>
        prev.filter((p) => !p.expiresAt || new Date(p.expiresAt).getTime() > nowMs)
      );
    }, 5000);
    return () => window.clearInterval(interval);
  }, [user]);

  function handleCreateLocalDraft() {
    if (!user) return;
    const now = new Date().toISOString();
    const draft: DecryptedPost = {
      id: `local-${Date.now()}`,
      authorId: user.id,
      authorUsername: user.username,
      visibility: 'private',
      status: 'published',
      mood: 'quiet',
      tags: [],
      title: '',
      body: '',
      encryptedPayload: null,
      expiresAt: null,
      createdAt: now,
      updatedAt: now
    };
    setFeedTab('mine');
    setPosts((prev) => [draft, ...prev]);
    setActiveId(draft.id);
  }

  async function handleSaveAndPublish(draft: {
    title: string;
    body: string;
    tags: string[];
    mood: string;
    visibility: Visibility;
    ttlMinutes: number | null | 'keep';
  }) {
    if (!user || !activeId) return;
    const api = apiRef.current!;
    setSaving(true);
    setBannerError(null);

    try {
      let encryptedPayload: string | null = null;
      if (draft.visibility === 'private') {
        if (!vaultPassphrase) {
          throw new Error('Missing vault passphrase in RAM. Please sign in again.');
        }
        encryptedPayload = await encryptPrivatePost(
          { title: draft.title, body: draft.body, tags: draft.tags },
          vaultPassphrase
        );
      }

      const isLocalNew = activeId.startsWith('local-');
      let savedServerPost: ServerPost;
      if (isLocalNew) {
        const res = await api.createPost({
          visibility: draft.visibility,
          status: 'published',
          mood: draft.mood,
          tags: draft.tags,
          title: draft.title,
          body: draft.body,
          encryptedPayload,
          ttlMinutes: draft.ttlMinutes === 'keep' ? null : draft.ttlMinutes
        });
        savedServerPost = res.post;
      } else {
        const res = await api.updatePost(activeId, {
          visibility: draft.visibility,
          status: 'published',
          mood: draft.mood,
          tags: draft.tags,
          title: draft.title,
          body: draft.body,
          encryptedPayload,
          ttlMinutes: draft.ttlMinutes
        });
        savedServerPost = res.post;
      }

      const [hydrated] = await hydratePosts([savedServerPost], vaultPassphrase);
      setPosts((prev) => prev.map((p) => (p.id === activeId ? hydrated : p)));
      setActiveId(hydrated.id);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to save entry');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSidebarPost(post: DecryptedPost) {
    if (post.id.startsWith('local-')) {
      setPosts((prev) => {
        const next = prev.filter((p) => p.id !== post.id);
        if (activeId === post.id) {
          setActiveId(next[0]?.id ?? null);
        }
        return next;
      });
      return;
    }

    const api = apiRef.current!;
    setBannerError(null);
    try {
      await api.deletePost(post.id);
      setPosts((prev) => {
        const next = prev.filter((p) => p.id !== post.id);
        if (activeId === post.id) {
          setActiveId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to delete entry');
    }
  }

  const visiblePosts = useMemo(() => {
    if (!user) return [];
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (feedTab === 'mine' && p.authorId !== user.id) return false;
      if (feedTab === 'public' && p.visibility !== 'public') {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.authorUsername.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, user, feedTab, search]);

  const activePost = useMemo(
    () => posts.find((p) => p.id === activeId) || null,
    [posts, activeId]
  );

  if (!user) {
    return (
      <>
        <StealthOverlay
          visible={stealth}
          onResume={() => {
            setStealth(false);
            document.title = 'VeilNote — Incognito Blog';
          }}
        />
        <AuthScreen
          apiBaseUrl={apiBaseUrl}
          theme={theme}
          onToggleTheme={toggleTheme}
          onChangeApiBaseUrl={handleApiBaseChange}
          onRegister={handleRegister}
          onLogin={handleLogin}
          lockNotice={lockNotice}
        />
      </>
    );
  }

  return (
    <div
      className="flex h-screen flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-shell)', color: 'var(--text-main)' }}
    >
      <StealthOverlay
        visible={stealth}
        onResume={() => {
          setStealth(false);
          document.title = 'VeilNote — Incognito Blog';
        }}
      />

      <PrivacyHud
        username={user.username}
        apiBaseUrl={apiBaseUrl}
        telemetry={telemetry}
        autoLockMinutes={autoLockMinutes}
        secondsRemaining={secondsRemaining}
        theme={theme}
        onToggleTheme={toggleTheme}
        onChangeAutoLock={setAutoLockMinutes}
        onTriggerStealth={() => {
          setStealth(true);
          document.title = 'Daily Memes — Feed';
        }}
        onBurnSession={() => burnSession()}
      />

      {bannerError && (
        <div
          className="flex items-center justify-between border-b px-4 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'var(--danger-bg)',
            borderColor: 'var(--danger-border)',
            color: 'var(--danger-fg)'
          }}
        >
          <span>{bannerError}</span>
          <button type="button" onClick={() => setBannerError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[330px_1fr]">
        <aside
          className="flex min-h-0 flex-col border-b md:border-b-0 md:border-r"
          style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="space-y-3 border-b p-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateLocalDraft}
                className="flex-1 rounded-lg px-3.5 py-2.5 text-sm font-bold transition"
                style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
              >
                + New Entry
              </button>
              <button
                type="button"
                onClick={() => refreshPosts()}
                disabled={loadingPosts}
                className="rounded-lg border px-3 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
                title="Refresh from MongoDB"
              >
                {loadingPosts ? '...' : '↻'}
              </button>
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries, @author, #tag..."
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />

            <div
              className="grid grid-cols-2 rounded-lg border p-0.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setFeedTab('mine')}
                className="rounded-md py-1.5 transition"
                style={
                  feedTab === 'mine'
                    ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                My Vault
              </button>
              <button
                type="button"
                onClick={() => setFeedTab('public')}
                className="rounded-md py-1.5 transition"
                style={
                  feedTab === 'public'
                    ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                Public Feed
              </button>
            </div>
          </div>

          <ul className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {visiblePosts.length === 0 ? (
              <li
                className="px-3 py-8 text-center text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                {loadingPosts ? 'Loading encrypted feed...' : 'No entries found in this view.'}
              </li>
            ) : (
              visiblePosts.map((post) => {
                const isActive = post.id === activeId;
                const isOwner = post.authorId === user.id;
                return (
                  <li key={post.id}>
                    <div
                      className="group flex items-center gap-2 rounded-lg border px-3 py-2.5 transition"
                      style={
                        isActive
                          ? {
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--border-strong)',
                              color: 'var(--text-main)'
                            }
                          : {
                              backgroundColor: 'transparent',
                              borderColor: 'transparent',
                              color: 'var(--text-main)'
                            }
                      }
                    >
                      <button
                        type="button"
                        onClick={() => setActiveId(post.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold">
                            {post.locked ? '🔐 Locked Entry' : post.title.trim() || 'Untitled entry'}
                          </span>
                          <span className="text-xs">
                            {post.visibility === 'private' ? '🔒' : '🌐'}
                          </span>
                        </div>
                        <div
                          className="mt-1 flex items-center justify-between font-code text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span>
                            @{post.authorUsername}
                            {post.id.startsWith('local-') ? ' · unsaved' : ''}
                          </span>
                          <span>{post.expiresAt ? '⏱ TTL' : ''}</span>
                        </div>
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteSidebarPost(post);
                          }}
                          className="shrink-0 rounded-md p-1.5 opacity-60 transition hover:opacity-100"
                          style={{ color: 'var(--danger-fg)' }}
                          title={
                            post.id.startsWith('local-')
                              ? 'Discard unsaved entry'
                              : 'Remove from UI (stays archived in MongoDB)'
                          }
                          aria-label="Delete entry"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="h-4 w-4"
                            aria-hidden="true"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        <PostEditor
          post={activePost}
          isOwner={Boolean(activePost && activePost.authorId === user.id)}
          saving={saving}
          onSaveAndPublish={handleSaveAndPublish}
        />
      </main>
    </div>
  );
}
export default App;
