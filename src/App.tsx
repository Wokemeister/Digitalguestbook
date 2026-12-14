import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, Check, Copy, Search, Share2} from 'lucide-react';
import {CreateWallModal} from './components/CreateWallModal.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {LightboxModal} from './components/LightboxModal.tsx';
import {NoteCard} from './components/NoteCard.tsx';
import {NoteComposer} from './components/NoteComposer.tsx';
import {ShareModal} from './components/ShareModal.tsx';
import {
  createGuestEntry,
  DEFAULT_WALL_SLUG,
  ensureFlagshipWall,
  fetchWall,
  getLikedEntryIds,
  normalizeSlug,
  saveLikedEntryIds,
  subscribeWallEntries,
  toggleEntryLike,
} from './services/guestbook.ts';
import type {CreateEntryInput, FilterTab, GuestEntry, Wall} from './types.ts';
import {resolveAssetUrl} from './utils/imageTools.ts';

function readUrlParams(): {wallSlug: string; noteId: string | null} {
  const params = new URLSearchParams(window.location.search);
  const rawWall = params.get('wall');
  const rawNote = params.get('note');
  return {
    wallSlug: rawWall ? normalizeSlug(rawWall) || DEFAULT_WALL_SLUG : DEFAULT_WALL_SLUG,
    noteId: rawNote,
  };
}

function PostscriptApp() {
  const initial = useMemo(() => readUrlParams(), []);
  const [activeSlug, setActiveSlug] = useState<string>(initial.wallSlug);
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(initial.noteId);

  const [wall, setWall] = useState<Wall | null>(null);
  const [entries, setEntries] = useState<GuestEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [wallNotFound, setWallNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [lightboxEntry, setLightboxEntry] = useState<GuestEntry | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareTargetEntry, setShareTargetEntry] = useState<GuestEntry | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => getLikedEntryIds());

  useEffect(() => {
    const onPopState = () => {
      const next = readUrlParams();
      setActiveSlug(next.wallSlug);
      setHighlightedNoteId(next.noteId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToWall = (slug: string, noteId: string | null = null) => {
    const clean = normalizeSlug(slug) || DEFAULT_WALL_SLUG;
    const url = new URL(window.location.href);
    if (clean === DEFAULT_WALL_SLUG) {
      url.searchParams.delete('wall');
    } else {
      url.searchParams.set('wall', clean);
    }
    if (noteId) {
      url.searchParams.set('note', noteId);
    } else {
      url.searchParams.delete('note');
    }
    window.history.pushState({}, '', url.toString());
    setActiveSlug(clean);
    setHighlightedNoteId(noteId);
    setWallNotFound(false);
    setLoadError(null);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  useEffect(() => {
    let cancelled = false;
    async function loadWall() {
      setLoading(true);
      setWallNotFound(false);
      setLoadError(null);
      try {
        let loadedWall: Wall | null = null;
        if (activeSlug === DEFAULT_WALL_SLUG) {
          loadedWall = await ensureFlagshipWall();
        } else {
          loadedWall = await fetchWall(activeSlug);
        }
        if (cancelled) return;
        if (!loadedWall) {
          setWall(null);
          setWallNotFound(true);
        } else {
          setWall(loadedWall);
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
    void loadWall();
    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  useEffect(() => {
    if (!wall) {
      setEntries([]);
      return;
    }
    const unsubscribe = subscribeWallEntries(
      wall.slug,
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
    if (!wall) return;
    await createGuestEntry(wall.slug, input);
  };

  const handleToggleLike = (entry: GuestEntry) => {
    if (!wall) return;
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

    void toggleEntryLike(wall.slug, entry.id, delta);
  };

  const handleWallCreated = (createdWall: Wall) => {
    setCreateModalOpen(false);
    navigateToWall(createdWall.slug);
  };

  const isCustomWall = activeSlug !== DEFAULT_WALL_SLUG;
  const basePageUrl = `${window.location.origin}${window.location.pathname}`;
  const currentWallUrl = isCustomWall
    ? `${basePageUrl}?wall=${encodeURIComponent(activeSlug)}`
    : basePageUrl;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentWallUrl);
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

  const backgroundSrc = resolveAssetUrl('/assets/aistudio/guestbook_a5dca2c7.jpg');

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060A12] text-zinc-100">
      {/* Full-viewport atmospheric backdrop with measured contrast scrim */}
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        <img
          src={backgroundSrc}
          alt=""
          className="w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060A12]/80 via-[#070B14]/75 to-[#05080F]/92" />
      </div>

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="relative z-10 border-b border-white/10 bg-[#070B13]/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="./"
            onClick={(e) => {
              e.preventDefault();
              navigateToWall(DEFAULT_WALL_SLUG);
            }}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Postscript
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-300"
          >
            <a
              href="#pinboard"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Guestbook
            </a>
            <a
              href="#sign-guestbook"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Sign Now
            </a>
            <button
              type="button"
              onClick={() => openShareDialog(null)}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Share
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-white text-[#111113] hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0"
            >
              Create Your Own
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 space-y-6">
            <div className="h-10 w-72 rounded-xl bg-white/10 animate-pulse" />
            <div className="h-5 w-96 max-w-full rounded-lg bg-white/10 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
              <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
              <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
              <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
            </div>
          </div>
        ) : wallNotFound ? (
          <section className="max-w-2xl mx-auto px-4 sm:px-8 py-24 text-center space-y-6">
            <p className="text-xs font-mono text-zinc-400">?wall={activeSlug}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              This guestbook hasn&apos;t been claimed yet
            </h1>
            <p className="text-base leading-relaxed text-zinc-300">
              Anyone can create a free personal guestbook here with zero login or API key. Claim
              this link now and share it on X, Facebook, or Instagram.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-5 py-2.5 text-sm font-semibold bg-[#E63E21] text-white rounded-xl hover:bg-[#cf3419] transition-colors whitespace-nowrap shrink-0"
              >
                Claim This Guestbook
              </button>
              <button
                type="button"
                onClick={() => navigateToWall(DEFAULT_WALL_SLUG)}
                className="px-5 py-2.5 text-sm font-medium rounded-xl border border-white/20 text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                Back to Main Guestbook
              </button>
            </div>
          </section>
        ) : wall ? (
          <>
            {/* Hero Split: Guestbook Intro + Instant Sign Composer */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-10 lg:pt-14 lg:pb-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-between gap-8 py-2">
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-300 tracking-wide">
                      <span>
                        {isCustomWall ? `Hosted by ${wall.hostName}` : 'Open Digital Guestbook'}
                      </span>
                      {isCustomWall && wall.hostHandle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{wall.hostHandle}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>No Login Required</span>
                    </div>

                    <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06] text-white [text-wrap:balance]">
                      {isCustomWall ? wall.title : 'Leave your mark on the pinboard.'}
                    </h1>

                    <p className="text-base sm:text-lg leading-relaxed max-w-xl text-zinc-200">
                      {isCustomWall
                        ? wall.prompt
                        : 'Drop a quick note, upload a photo, or create your own personal guestbook in one click. Share across X, Facebook, Instagram, Threads, and more.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openShareDialog(null)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-[#E63E21] text-white hover:bg-[#cf3419] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share Everywhere</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-white/20 bg-[#0C121E]/70 backdrop-blur-sm text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedLink ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCreateModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Create your own</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <NoteComposer
                    wallTitle={isCustomWall ? wall.title : 'the Guestbook'}
                    isStudioTheme={true}
                    onSubmitNote={handleSubmitNote}
                  />
                </div>
              </div>
            </section>

            {/* Full-Width 3-Column Summary Strip */}
            <section className="border-y border-white/10 bg-[#070B13]/65 backdrop-blur-md">
              <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 grid grid-cols-3 gap-6">
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    {entries.length}
                  </div>
                  <div className="text-xs text-zinc-300">Notes pinned</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    {mediaCount}
                  </div>
                  <div className="text-xs text-zinc-300">Photos &amp; sketches</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-white tabular-nums">
                    {totalLikes}
                  </div>
                  <div className="text-xs text-zinc-300">Total likes</div>
                </div>
              </div>
            </section>

            {/* Pinboard Controls + Masonry Grid */}
            <section id="pinboard" className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0C121E]/85 backdrop-blur-md border border-white/10 self-start">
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
                          ? 'bg-white text-[#111113]'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notes or @handles..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-white/15 bg-[#0C121E]/85 backdrop-blur-md text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#E63E21]/40"
                  />
                </div>
              </div>

              {loadError && (
                <div
                  className="p-4 rounded-xl border border-[#E63E21]/40 bg-[#E63E21]/15 text-sm text-red-200"
                  role="alert"
                >
                  {loadError}
                </div>
              )}

              {filteredEntries.length === 0 ? (
                <div className="rounded-2xl border border-white/12 bg-[#0C121E]/80 backdrop-blur-md p-12 text-center space-y-3">
                  <h3 className="font-display text-xl font-semibold text-white">
                    {entries.length === 0 ? 'Be the first to sign' : 'No matching notes'}
                  </h3>
                  <p className="text-sm max-w-md mx-auto text-zinc-300">
                    {entries.length === 0
                      ? 'Write a quick hello, attach an image, or draw a sketch in the form above.'
                      : 'Try clearing your search filter or switching back to All Notes.'}
                  </p>
                </div>
              ) : (
                <div className="columns-1 md:columns-2 lg:columns-3 gap-6">
                  {filteredEntries.map((entry) => (
                    <NoteCard
                      key={entry.id}
                      entry={entry}
                      wall={wall}
                      liked={likedIds.has(entry.id)}
                      highlighted={highlightedNoteId === entry.id}
                      isStudioTheme={true}
                      onToggleLike={handleToggleLike}
                      onOpenLightbox={setLightboxEntry}
                      onOpenShare={openShareDialog}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-[#070B13]/75 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-300">
          <div>Postscript · Open digital guestbooks with zero login required.</div>
          <div className="flex items-center gap-6 font-medium text-white">
            <button
              type="button"
              onClick={focusComposer}
              className="hover:underline underline-offset-4 whitespace-nowrap"
            >
              Sign Guestbook
            </button>
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="hover:underline underline-offset-4 whitespace-nowrap"
            >
              Create Your Own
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

      <CreateWallModal
        open={createModalOpen}
        initialSlug={wallNotFound ? activeSlug : ''}
        onClose={() => setCreateModalOpen(false)}
        onCreated={handleWallCreated}
      />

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
