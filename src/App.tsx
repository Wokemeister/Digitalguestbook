import {useEffect, useMemo, useState} from 'react';
import {Check, Copy, Search, Share2} from 'lucide-react';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {LightboxModal} from './components/LightboxModal.tsx';
import {NoteCard} from './components/NoteCard.tsx';
import {NoteComposer} from './components/NoteComposer.tsx';
import {ShareModal} from './components/ShareModal.tsx';
import {
  createGuestEntry,
  DEFAULT_WALL_SLUG,
  ensureFlagshipWall,
  getLikedEntryIds,
  saveLikedEntryIds,
  subscribeWallEntries,
  toggleEntryLike,
} from './services/guestbook.ts';
import type {CreateEntryInput, FilterTab, GuestEntry, Wall} from './types.ts';

function readHighlightedNoteId(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('note');
}

function PostscriptApp() {
  const highlightedNoteId = useMemo(() => readHighlightedNoteId(), []);

  const [wall, setWall] = useState<Wall | null>(null);
  const [entries, setEntries] = useState<GuestEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [lightboxEntry, setLightboxEntry] = useState<GuestEntry | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareTargetEntry, setShareTargetEntry] = useState<GuestEntry | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => getLikedEntryIds());

  useEffect(() => {
    let cancelled = false;
    async function initGuestbook() {
      setLoading(true);
      setLoadError(null);
      try {
        const flagship = await ensureFlagshipWall();
        if (!cancelled) {
          setWall(flagship);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to connect to the guestbook.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void initGuestbook();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!wall) return;
    const unsubscribe = subscribeWallEntries(
      DEFAULT_WALL_SLUG,
      (nextEntries) => {
        setEntries(nextEntries);
      },
      (err) => {
        setLoadError(err.message);
      },
    );
    return () => unsubscribe();
  }, [wall]);

  useEffect(() => {
    if (!highlightedNoteId || entries.length === 0) return;
    const target = document.getElementById(`note-${highlightedNoteId}`);
    if (target) {
      target.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }, [highlightedNoteId, entries]);

  const handleSubmitNote = async (input: CreateEntryInput) => {
    await createGuestEntry(DEFAULT_WALL_SLUG, input);
  };

  const handleToggleLike = (entry: GuestEntry) => {
    const alreadyLiked = likedIds.has(entry.id);
    const delta: 1 | -1 = alreadyLiked ? -1 : 1;

    const nextLiked = new Set(likedIds);
    if (alreadyLiked) {
      nextLiked.delete(entry.id);
    } else {
      nextLiked.add(entry.id);
    }
    setLikedIds(nextLiked);
    saveLikedEntryIds(nextLiked);

    setEntries((prev) =>
      prev.map((item) =>
        item.id === entry.id
          ? {...item, likesCount: Math.max(0, item.likesCount + delta)}
          : item,
      ),
    );
    if (lightboxEntry?.id === entry.id) {
      setLightboxEntry((prev) =>
        prev ? {...prev, likesCount: Math.max(0, prev.likesCount + delta)} : null,
      );
    }

    void toggleEntryLike(DEFAULT_WALL_SLUG, entry.id, delta);
  };

  const singleShareUrl = window.location.origin;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(singleShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const openShareDialog = (entry: GuestEntry | null) => {
    setShareTargetEntry(entry);
    setShareOpen(true);
  };

  const focusComposer = () => {
    const input = document.getElementById('guest-name');
    if (input) {
      input.scrollIntoView({behavior: 'smooth', block: 'center'});
      input.focus();
    }
  };

  const filteredEntries = useMemo(() => {
    let list = [...entries];
    if (filterTab === 'media') {
      list = list.filter((e) => Boolean(e.imageUrl));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (e) =>
          e.message.toLowerCase().includes(q) ||
          e.authorName.toLowerCase().includes(q) ||
          e.authorHandle.toLowerCase().includes(q),
      );
    }
    if (filterTab === 'top') {
      list.sort((a, b) => b.likesCount - a.likesCount || b.createdAtMs - a.createdAtMs);
    }
    return list;
  }, [entries, filterTab, searchQuery]);

  const mediaCount = useMemo(
    () => entries.filter((e) => Boolean(e.imageUrl)).length,
    [entries],
  );
  const totalLikes = useMemo(
    () => entries.reduce((sum, e) => sum + e.likesCount, 0),
    [entries],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#111113]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-black/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            Postscript
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5A5A62]"
          >
            <a
              href="#pinboard"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Guestbook
            </a>
            <a
              href="#sign-guestbook"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Sign Now
            </a>
            <button
              type="button"
              onClick={() => openShareDialog(null)}
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Share
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={focusComposer}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#111113] text-white hover:bg-[#27272B] transition-colors whitespace-nowrap shrink-0"
            >
              Sign Guestbook
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 space-y-6">
            <div className="h-10 w-72 rounded-xl bg-black/5 animate-pulse" />
            <div className="h-5 w-96 max-w-full rounded-lg bg-black/5 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
              <div className="h-64 rounded-2xl bg-black/5 animate-pulse" />
              <div className="h-64 rounded-2xl bg-black/5 animate-pulse" />
              <div className="h-64 rounded-2xl bg-black/5 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {/* Hero Split: Single-URL Guestbook Intro + Instant Sign Composer */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-10 lg:pt-14 lg:pb-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-between gap-8 py-2">
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5A5A62]">
                      <span>Open Digital Guestbook</span>
                      <span aria-hidden="true">·</span>
                      <span>No Login Required</span>
                    </div>

                    <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06] [text-wrap:balance]">
                      Leave your mark on the pinboard.
                    </h1>

                    <p className="text-base sm:text-lg leading-relaxed max-w-xl text-[#5A5A62]">
                      Drop a quick note, upload a photo, or draw a doodle right below. Share this
                      guestbook across X, Facebook, Instagram, Threads, Bluesky, and more.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openShareDialog(null)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-[#111113] text-white hover:bg-[#27272B] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share Everywhere</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-black/[0.1] hover:bg-black/[0.04] transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedLink ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <NoteComposer
                    wallTitle="the Guestbook"
                    isStudioTheme={false}
                    onSubmitNote={handleSubmitNote}
                  />
                </div>
              </div>
            </section>

            {/* Full-Width 3-Column Summary Strip */}
            <section className="border-y border-black/[0.08]">
              <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 grid grid-cols-3 gap-6">
                <div>
                  <div className="font-display text-2xl font-bold tabular-nums">
                    {entries.length}
                  </div>
                  <div className="text-xs text-[#5A5A62]">Notes pinned</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold tabular-nums">{mediaCount}</div>
                  <div className="text-xs text-[#5A5A62]">Photos &amp; sketches</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold tabular-nums">{totalLikes}</div>
                  <div className="text-xs text-[#5A5A62]">Total likes</div>
                </div>
              </div>
            </section>

            {/* Pinboard Controls + Masonry Grid */}
            <section id="pinboard" className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/[0.05] self-start">
                  {(
                    [
                      {id: 'all', label: 'All Notes'},
                      {id: 'media', label: 'With Photos'},
                      {id: 'top', label: 'Most Liked'},
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        filterTab === tab.id
                          ? 'bg-white text-[#111113] shadow-xs'
                          : 'text-[#5A5A62]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5A5A62]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notes or @handles..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-black/12 bg-white text-[#111113] placeholder:text-[#8E8E96] focus:outline-none focus:ring-2 focus:ring-[#E63E21]/30"
                  />
                </div>
              </div>

              {loadError && (
                <div
                  className="p-4 rounded-xl border border-[#E63E21]/30 bg-[#E63E21]/10 text-sm text-[#E63E21]"
                  role="alert"
                >
                  {loadError}
                </div>
              )}

              {filteredEntries.length === 0 ? (
                <div className="rounded-2xl border border-black/[0.08] p-12 text-center space-y-3">
                  <h3 className="font-display text-xl font-semibold">
                    {entries.length === 0 ? 'Be the first to sign' : 'No matching notes'}
                  </h3>
                  <p className="text-sm max-w-md mx-auto text-[#5A5A62]">
                    {entries.length === 0
                      ? 'Write a quick hello, upload a photo, or draw a sketch in the form above.'
                      : 'Try clearing your search filter or switching back to All Notes.'}
                  </p>
                </div>
              ) : (
                <div className="columns-1 md:columns-2 lg:columns-3 gap-6">
                  {wall &&
                    filteredEntries.map((entry) => (
                      <NoteCard
                        key={entry.id}
                        entry={entry}
                        wall={wall}
                        liked={likedIds.has(entry.id)}
                        highlighted={highlightedNoteId === entry.id}
                        isStudioTheme={false}
                        onToggleLike={handleToggleLike}
                        onOpenLightbox={setLightboxEntry}
                        onOpenShare={openShareDialog}
                      />
                    ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-black/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5A5A62]">
          <div>Postscript · Open digital guestbook with zero login required.</div>
          <div className="flex items-center gap-6 font-medium text-[#111113]">
            <button
              type="button"
              onClick={focusComposer}
              className="hover:underline underline-offset-4 whitespace-nowrap"
            >
              Sign Guestbook
            </button>
            <button
              type="button"
              onClick={() => openShareDialog(null)}
              className="hover:underline underline-offset-4 whitespace-nowrap"
            >
              Share Everywhere
            </button>
          </div>
        </div>
      </footer>

      {wall && (
        <>
          <LightboxModal
            entry={lightboxEntry}
            wall={wall}
            liked={lightboxEntry ? likedIds.has(lightboxEntry.id) : false}
            onClose={() => setLightboxEntry(null)}
            onToggleLike={handleToggleLike}
            onOpenShare={openShareDialog}
          />
          <ShareModal
            open={shareOpen}
            entry={shareTargetEntry}
            wall={wall}
            stats={{notesCount: entries.length, likesCount: totalLikes}}
            onClose={() => setShareOpen(false)}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PostscriptApp />
    </ErrorBoundary>
  );
}
