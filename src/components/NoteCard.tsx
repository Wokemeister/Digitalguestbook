import {useState} from 'react';
import {Check, Download, Heart, ImageOff, Link2, Share2} from 'lucide-react';
import type {CardTone, GuestEntry, Wall} from '../types.ts';
import {exportSocialCardPng, resolveAssetUrl} from '../utils/imageTools.ts';

interface NoteCardProps {
  entry: GuestEntry;
  wall: Wall;
  liked: boolean;
  highlighted: boolean;
  isStudioTheme: boolean;
  onToggleLike: (entry: GuestEntry) => void;
  onOpenLightbox: (entry: GuestEntry) => void;
  onOpenShare: (entry: GuestEntry) => void;
}

const LIGHT_TONES: Record<CardTone, string> = {
  paper: 'bg-white border-black/[0.08]',
  cream: 'bg-[#FBF8F1] border-black/[0.08]',
  mist: 'bg-[#F3F5F8] border-black/[0.08]',
  blush: 'bg-[#FAF3F2] border-black/[0.08]',
  sage: 'bg-[#F3F7F3] border-black/[0.08]',
};

const DARK_TONES: Record<CardTone, string> = {
  paper: 'bg-[#0C121E]/85 backdrop-blur-md border-white/12',
  cream: 'bg-[#141418]/85 backdrop-blur-md border-white/12',
  mist: 'bg-[#0D1624]/85 backdrop-blur-md border-white/12',
  blush: 'bg-[#181216]/85 backdrop-blur-md border-white/12',
  sage: 'bg-[#0E1814]/85 backdrop-blur-md border-white/12',
};

export function NoteCard({
  entry,
  wall,
  liked,
  highlighted,
  isStudioTheme,
  onToggleLike,
  onOpenLightbox,
  onOpenShare,
}: NoteCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);
  const [exporting, setExporting] = useState(false);

  const isCustomWall = wall.slug !== 'postscript';
  const noteUrl = `${window.location.origin}${window.location.pathname}?${
    isCustomWall ? `wall=${encodeURIComponent(wall.slug)}&` : ''
  }note=${encodeURIComponent(entry.id)}`;

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(entry.createdAtMs));

  const cardStyle = isStudioTheme
    ? DARK_TONES[entry.cardTone]
    : LIGHT_TONES[entry.cardTone];

  const handleCopyPermalink = async () => {
    try {
      await navigator.clipboard.writeText(noteUrl);
      setCopiedNote(true);
      setTimeout(() => setCopiedNote(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportSocialCardPng(entry, wall, 'square');
    } finally {
      setExporting(false);
    }
  };

  return (
    <article
      id={`note-${entry.id}`}
      className={`break-inside-avoid mb-6 rounded-2xl border transition-all duration-150 ${cardStyle} ${
        highlighted ? 'ring-2 ring-[#E63E21]' : ''
      }`}
    >
      {entry.imageUrl && (
        <div className="p-2 pb-0">
          {!imgFailed ? (
            <button
              type="button"
              onClick={() => onOpenLightbox(entry)}
              className="group relative block w-full overflow-hidden rounded-xl bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E63E21]"
            >
              <img
                src={resolveAssetUrl(entry.imageUrl)}
                alt={`Guestbook image shared by ${entry.authorName}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-auto max-h-96 object-cover transition-transform duration-200 group-hover:scale-[1.015]"
                loading="lazy"
              />
            </button>
          ) : (
            <div
              className={`w-full h-44 rounded-xl flex flex-col items-center justify-center gap-2 border ${
                isStudioTheme
                  ? 'bg-white/[0.03] border-white/10 text-zinc-400'
                  : 'bg-black/[0.03] border-black/5 text-[#6B6B73]'
              }`}
            >
              <ImageOff className="w-5 h-5" />
              <span className="text-xs font-medium">Image attached by {entry.authorName}</span>
            </div>
          )}
        </div>
      )}

      <div className="p-5 space-y-4">
        <p
          className={`text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
            isStudioTheme ? 'text-zinc-100' : 'text-[#111113]'
          }`}
        >
          {entry.message}
        </p>

        <div
          className={`pt-3 border-t flex items-center justify-between gap-3 ${
            isStudioTheme ? 'border-white/[0.08]' : 'border-black/[0.06]'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`text-sm font-semibold truncate ${
                isStudioTheme ? 'text-zinc-100' : 'text-[#111113]'
              }`}
            >
              {entry.authorName}
            </p>
            <div
              className={`flex items-center gap-1.5 text-xs font-mono truncate ${
                isStudioTheme ? 'text-zinc-400' : 'text-[#6B6B73]'
              }`}
            >
              {entry.authorHandle && (
                <>
                  <span className="truncate">{entry.authorHandle}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="whitespace-nowrap">{formattedDate}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleLike(entry)}
              aria-pressed={liked}
              aria-label={liked ? 'Unlike note' : 'Like note'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                liked
                  ? 'text-[#E63E21] bg-[#E63E21]/10'
                  : isStudioTheme
                    ? 'text-zinc-300 hover:bg-white/[0.06]'
                    : 'text-[#5A5A62] hover:bg-black/[0.05]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
              <span>{entry.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenShare(entry)}
              title="Share to X, Facebook, Instagram, and more"
              aria-label="Share note"
              className={`p-2 rounded-lg transition-colors ${
                isStudioTheme
                  ? 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                  : 'text-[#6B6B73] hover:text-[#111113] hover:bg-black/[0.05]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => void handleCopyPermalink()}
              title="Copy link to note"
              aria-label="Copy link to note"
              className={`p-2 rounded-lg transition-colors ${
                copiedNote
                  ? 'text-emerald-600'
                  : isStudioTheme
                    ? 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                    : 'text-[#6B6B73] hover:text-[#111113] hover:bg-black/[0.05]'
              }`}
            >
              {copiedNote ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => void handleExportPng()}
              disabled={exporting}
              title="Download PNG card"
              aria-label="Download PNG card"
              className={`p-2 rounded-lg transition-colors ${
                isStudioTheme
                  ? 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                  : 'text-[#6B6B73] hover:text-[#111113] hover:bg-black/[0.05]'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
