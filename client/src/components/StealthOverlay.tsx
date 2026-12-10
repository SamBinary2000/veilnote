import { useCallback, useEffect, useState } from 'react';

interface StealthOverlayProps {
  visible: boolean;
  onResume: () => void;
}

interface MemeItem {
  title: string;
  subreddit: string;
  url: string;
  isFallback?: boolean;
  topText?: string;
  bottomText?: string;
  emoji?: string;
}

type Topic = 'memes' | 'ProgrammerHumor' | 'wholesomememes';

const FALLBACK_MEMES: MemeItem[] = [
  {
    title: 'When the code compiles on the very first try',
    subreddit: 'ProgrammerHumor',
    url: '',
    isFallback: true,
    topText: 'CODE COMPILES ON FIRST TRY',
    bottomText: 'WAIT... WHAT DID I BREAK?',
    emoji: '🤨'
  },
  {
    title: 'Me explaining why I needed 4 monitors',
    subreddit: 'memes',
    url: '',
    isFallback: true,
    topText: 'WORKS ON MY MACHINE',
    bottomText: 'WE SHIP MY LAPTOP THEN',
    emoji: '💻'
  },
  {
    title: 'Friday 4:59 PM deployments',
    subreddit: 'ProgrammerHumor',
    url: '',
    isFallback: true,
    topText: 'GIT PUSH --FORCE',
    bottomText: 'HAVE A GREAT WEEKEND',
    emoji: '🔥'
  },
  {
    title: 'Deleting one unused line of CSS',
    subreddit: 'ProgrammerHumor',
    url: '',
    isFallback: true,
    topText: 'FIXED A TYPO IN CSS',
    bottomText: 'WHY IS THE NAVBAR IN THE FOOTER',
    emoji: '🫠'
  },
  {
    title: 'Just checking one thing before bed',
    subreddit: 'wholesomememes',
    url: '',
    isFallback: true,
    topText: 'GOING TO SLEEP EARLY TONIGHT',
    bottomText: '3 AM: STILL DEBUGGING A SEMICOLON',
    emoji: '🦉'
  }
];

function pickRandomFallback(excludeTitle?: string): MemeItem {
  const pool = FALLBACK_MEMES.filter((m) => m.title !== excludeTitle);
  return pool[Math.floor(Math.random() * pool.length)] || FALLBACK_MEMES[0];
}

export function StealthOverlay({ visible, onResume }: StealthOverlayProps) {
  const [topic, setTopic] = useState<Topic>('memes');
  const [queue, setQueue] = useState<MemeItem[]>([]);
  const [current, setCurrent] = useState<MemeItem>(() => pickRandomFallback());
  const [loading, setLoading] = useState(false);

  const fetchBatch = useCallback(async (selectedTopic: Topic) => {
    setLoading(true);
    try {
      const res = await fetch(`https://meme-api.com/gimme/${selectedTopic}/6`, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      });
      if (!res.ok) throw new Error('Meme API unavailable');
      const data = (await res.json()) as {
        memes?: Array<{
          title?: string;
          subreddit?: string;
          url?: string;
          nsfw?: boolean;
          spoiler?: boolean;
        }>;
      };
      const clean = (data.memes || [])
        .filter((m) => m.url && !m.nsfw && !m.spoiler && /\.(png|jpe?g|gif|webp)$/i.test(m.url))
        .map((m) => ({
          title: m.title || 'Random Meme',
          subreddit: m.subreddit || selectedTopic,
          url: m.url!
        }));

      if (clean.length > 0) {
        setCurrent(clean[0]);
        setQueue(clean.slice(1));
      } else {
        setCurrent((prev) => pickRandomFallback(prev.title));
      }
    } catch {
      setCurrent((prev) => pickRandomFallback(prev.title));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    if (queue.length > 0) {
      setCurrent(queue[0]);
      setQueue((prev) => prev.slice(1));
    } else {
      void fetchBatch(topic);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function handleNextMeme() {
    if (queue.length > 0) {
      setCurrent(queue[0]);
      setQueue((prev) => prev.slice(1));
      return;
    }
    void fetchBatch(topic);
  }

  function handleTopicChange(nextTopic: Topic) {
    setTopic(nextTopic);
    setQueue([]);
    void fetchBatch(nextTopic);
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-neutral-950 p-4 text-neutral-100">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-lg" aria-hidden="true">😂</span>
            <span className="text-sm font-bold tracking-tight">Daily Memes</span>
            <span className="rounded-full bg-neutral-800 px-2 py-0.5 font-code text-[11px] text-amber-300">
              r/{current.subreddit}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-neutral-950 p-1 text-xs">
            {(['memes', 'ProgrammerHumor', 'wholesomememes'] as Topic[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTopicChange(t)}
                className={`rounded-md px-2 py-1 transition ${
                  topic === t
                    ? 'bg-neutral-800 font-medium text-amber-300'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {t === 'ProgrammerHumor' ? 'Dev' : t === 'wholesomememes' ? 'Wholesome' : 'All'}
              </button>
            ))}
          </div>
        </div>

        {/* Meme Stage */}
        <div className="p-4">
          <p className="mb-3 text-sm font-semibold text-neutral-100">{current.title}</p>

          <div className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-xl border border-neutral-800 bg-black">
            {current.isFallback ? (
              <div className="flex w-full flex-col items-center justify-between gap-6 bg-gradient-to-br from-indigo-950 via-neutral-900 to-amber-950 p-6 text-center">
                <p className="font-black uppercase tracking-wide text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] text-xl sm:text-2xl">
                  {current.topText}
                </p>
                <div className="text-7xl select-none">{current.emoji}</div>
                <p className="font-black uppercase tracking-wide text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] text-xl sm:text-2xl">
                  {current.bottomText}
                </p>
              </div>
            ) : (
              <img
                src={current.url}
                alt={current.title}
                referrerPolicy="no-referrer"
                onError={() => setCurrent((prev) => pickRandomFallback(prev.title))}
                className="max-h-[58vh] w-auto object-contain"
              />
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-neutral-800 bg-neutral-900/80 px-4 py-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleNextMeme}
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-neutral-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            {loading ? 'Loading...' : '🎲 Next Random Meme'}
          </button>

          <button
            type="button"
            onClick={onResume}
            className="rounded-lg px-2.5 py-1.5 text-[11px] text-neutral-500 transition hover:bg-neutral-800 hover:text-neutral-300"
            title="Or press Esc twice"
          >
            Esc × 2
          </button>
        </div>
      </div>
    </div>
  );
}
