import {useEffect} from 'react';
import {Download, Heart, Share2, X} from 'lucide-react';
import type {GuestEntry, Wall} from '../types.ts';
import {exportSocialCardPng, resolveAssetUrl} from '../utils/imageTools.ts';

interface LightboxModalProps {
  entry: GuestEntry | null;
  wall: Wall;
  liked: boolean;
  onClose: () => void;
  onToggleLike: (entry: GuestEntry) => void;
  onOpenShare: (entry: GuestEntry) => void;
}

export function LightboxModal({
  entry,
  wall,
  liked,
  onClose,
  onToggleLike,
  onOpenShare,
}: LightboxModalProps) {
  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, onClose]);

  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image viewer"
        className="fixed top-5 right-5 p-2.5 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        className="max-w-4xl w-full bg-[#111113] text-white rounded-2xl border border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lg:col-span-3 bg-black flex items-center justify-center max-h-[75vh]">
          <img
            src={resolveAssetUrl(entry.imageUrl)}
            alt={`Artwork or photo from ${entry.authorName}`}
            referrerPolicy="no-referrer"
            className="w-full h-full max-h-[75vh] object-contain"
          />
        </div>

        <div className="lg:col-span-2 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs font-mono text-zinc-400">
              {wall.title} ·{' '}
              {new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric'}).format(
                new Date(entry.createdAtMs),
              )}
            </div>
            <p className="text-base leading-relaxed text-zinc-100 whitespace-pre-wrap">
              {entry.message}
            </p>
            <div>
              <div className="text-sm font-semibold text-white">{entry.authorName}</div>
              {entry.authorHandle && (
                <div className="text-xs font-mono text-zinc-400">{entry.authorHandle}</div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={() => onToggleLike(entry)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                liked
                  ? 'bg-[#E63E21] text-white'
                  : 'bg-white/10 text-zinc-200 hover:bg-white/15'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
              <span>{entry.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShare(entry);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/10 text-zinc-200 hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>

            <button
              type="button"
              onClick={() => void exportSocialCardPng(entry, wall, 'square')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/10 text-zinc-200 hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              PNG Card
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
