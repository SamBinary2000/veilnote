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
  PostStatus,
  ServerPost,
  Visibility
} from './types';

export function App() {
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
        setActiveId((prev) => (prev && decoded.some((p) => p.id === prev) ? prev : decoded[0]?.id ?? null));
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
            document.title = next
              ? 'Daily Memes — Feed'
              : 'VeilNote — Incognito Blog';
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
      status: 'draft',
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

  async function handleSavePost(draft: {
    title: string;
    body: string;
    tags: string[];
    mood: string;
    visibility: Visibility;
    status: PostStatus;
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
          status: draft.status,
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
          status: draft.status,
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
      setBannerError(err instanceof Error ? err.message : 'Failed to save post');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePost(id: string) {
    const api = apiRef.current!;
    setBannerError(null);
    try {
      await api.deletePost(id);
      setPosts((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (activeId === id) {
          setActiveId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to delete post');
    }
  }

  const visiblePosts = useMemo(() => {
    if (!user) return [];
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (feedTab === 'mine' && p.authorId !== user.id) return false;
      if (feedTab === 'public' && (p.visibility !== 'public' || p.status !== 'published')) {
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
          onChangeApiBaseUrl={handleApiBaseChange}
          onRegister={handleRegister}
          onLogin={handleLogin}
          lockNotice={lockNotice}
        />
      </>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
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
        onChangeAutoLock={setAutoLockMinutes}
        onTriggerStealth={() => {
          setStealth(true);
          document.title = 'Daily Memes — Feed';
        }}
        onBurnSession={() => burnSession()}
      />

      {bannerError && (
        <div className="flex items-center justify-between border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          <span>{bannerError}</span>
          <button type="button" onClick={() => setBannerError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[290px_1fr]">
        <aside className="flex min-h-0 flex-col border-b border-slate-800 bg-slate-900/50 md:border-b-0 md:border-r">
          <div className="space-y-2.5 border-b border-slate-800 p-3.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateLocalDraft}
                className="flex-1 rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300"
              >
                + New Entry
              </button>
              <button
                type="button"
                onClick={() => refreshPosts()}
                disabled={loadingPosts}
                className="rounded-lg border border-slate-700 px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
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
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
            />

            <div className="grid grid-cols-2 rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFeedTab('mine')}
                className={`rounded-md py-1.5 font-medium ${
                  feedTab === 'mine' ? 'bg-slate-800 text-sky-300' : 'text-slate-400'
                }`}
              >
                My Vault
              </button>
              <button
                type="button"
                onClick={() => setFeedTab('public')}
                className={`rounded-md py-1.5 font-medium ${
                  feedTab === 'public' ? 'bg-slate-800 text-sky-300' : 'text-slate-400'
                }`}
              >
                Public Feed
              </button>
            </div>
          </div>

          <ul className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {visiblePosts.length === 0 ? (
              <li className="px-3 py-8 text-center text-xs text-slate-500">
                {loadingPosts ? 'Loading encrypted feed...' : 'No entries found in this view.'}
              </li>
            ) : (
              visiblePosts.map((post) => {
                const isActive = post.id === activeId;
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(post.id)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                        isActive
                          ? 'border-slate-700 bg-slate-800/90'
                          : 'border-transparent hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {post.locked ? '🔐 Locked Entry' : post.title.trim() || 'Untitled entry'}
                        </span>
                        <span className="text-[11px]">
                          {post.visibility === 'private' ? '🔒' : '🌐'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-code text-[10.5px] text-slate-400">
                        <span>
                          @{post.authorUsername} · {post.status}
                        </span>
                        <span>{post.expiresAt ? '⏱ TTL' : '∞'}</span>
                      </div>
                    </button>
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
          onSave={handleSavePost}
          onDelete={handleDeletePost}
        />
      </main>
    </div>
  );
}
export default App;
