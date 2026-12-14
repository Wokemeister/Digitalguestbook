import {useEffect, useState} from 'react';
import {Check, Copy, Download, ExternalLink, Share2, Smartphone, X} from 'lucide-react';
import type {GuestEntry, Wall} from '../types.ts';
import {
  exportSocialCardPng,
  renderSocialCardBlob,
  type SocialCardFormat,
} from '../utils/imageTools.ts';

interface ShareModalProps {
  open: boolean;
  entry: GuestEntry | null;
  wall: Wall;
  stats: {notesCount: number; likesCount: number};
  onClose: () => void;
}

export function ShareModal({open, entry, wall, stats, onClose}: ShareModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<SocialCardFormat | null>(null);
  const [nativeSharing, setNativeSharing] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const basePageUrl = `${window.location.origin}${window.location.pathname}`;
  const isCustomWall = wall.slug !== 'postscript';
  const wallParam = isCustomWall ? `wall=${encodeURIComponent(wall.slug)}` : '';
  const wallUrl = wallParam ? `${basePageUrl}?${wallParam}` : basePageUrl;

  const shareUrl = entry
    ? `${basePageUrl}?${wallParam ? `${wallParam}&` : ''}note=${encodeURIComponent(entry.id)}`
    : wallUrl;

  const shareText = entry
    ? `"${entry.message.slice(0, 140)}${entry.message.length > 140 ? '...' : ''}" — ${entry.authorName} on ${wall.title}`
    : `Leave a note, photo, or ink sketch on ${wall.title} — no login needed:`;

  const fullCaption = `${shareText}\n${shareUrl}`;

  const platforms = [
    {
      name: 'X (Twitter)',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`,
    },
    {
      name: 'Threads',
      href: `https://www.threads.net/intent/post?text=${encodeURIComponent(fullCaption)}`,
    },
    {
      name: 'Bluesky',
      href: `https://bsky.app/intent/compose?text=${encodeURIComponent(fullCaption)}`,
    },
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(fullCaption)}`,
    },
    {
      name: 'Telegram',
      href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
    },
    {
      name: 'Reddit',
      href: `https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(shareText)}`,
    },
  ];

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(fullCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCard = async (format: SocialCardFormat) => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    try {
      await exportSocialCardPng(entry, wall, format, stats);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share !== 'function' || nativeSharing) return;
    setNativeSharing(true);
    try {
      const blob = await renderSocialCardBlob(entry, wall, 'square', stats);
      const file = new File([blob], 'postscript-card.png', {type: 'image/png'});
      if (typeof navigator.canShare === 'function' && navigator.canShare({files: [file]})) {
        await navigator.share({
          title: 'Postscript Guestbook',
          text: shareText,
          url: shareUrl,
          files: [file],
        });
      } else {
        await navigator.share({
          title: 'Postscript Guestbook',
          text: shareText,
          url: shareUrl,
        });
      }
    } catch {
      // user cancelled or unsupported
    } finally {
      setNativeSharing(false);
    }
  };

  const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white text-[#111113] rounded-2xl border border-black/10 p-6 sm:p-7 space-y-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="share-modal-title" className="font-display text-2xl font-semibold tracking-tight">
              {entry ? 'Share this note' : 'Share guestbook'}
            </h2>
            <p className="text-sm text-[#5A5A62]">
              Post directly to social networks or export ready-to-post PNG cards for Instagram &amp; TikTok.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-lg text-[#5A5A62] hover:text-[#111113] hover:bg-black/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Direct Link & Copy Caption */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-black/12 bg-[#FCFBF8] p-2 pl-3.5">
            <span className="text-xs font-mono text-[#5A5A62] truncate flex-1">{shareUrl}</span>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#111113] text-white hover:bg-[#27272B] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCaption()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-black/12 hover:bg-black/[0.04] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedCaption ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCaption ? 'Caption Copied' : 'Copy Caption + Link'}</span>
            </button>

            {supportsNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                disabled={nativeSharing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-black/12 hover:bg-black/[0.04] transition-colors whitespace-nowrap shrink-0"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{nativeSharing ? 'Opening...' : 'Device Share Sheet'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Direct Social Platform Links */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-medium text-[#5A5A62]">Share directly to</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {platforms.map((platform) => (
              <a
                key={platform.name}
                href={platform.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold rounded-xl border border-black/10 bg-[#FCFBF8] hover:border-black/30 hover:bg-white transition-colors whitespace-nowrap"
              >
                <span className="truncate">{platform.name}</span>
                <ExternalLink className="w-3 h-3 text-[#6B6B73] shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* Instagram / TikTok Image Exports */}
        <div className="space-y-2.5 pt-2 border-t border-black/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-[#5A5A62]">
              Instagram, TikTok &amp; Visual Cards (PNG)
            </h3>
            <span className="text-[11px] font-mono text-[#6B6B73]">High-res export</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {id: 'square', label: 'Instagram Post', ratio: '1080 × 1080'},
                {id: 'story', label: 'IG Story / TikTok', ratio: '1080 × 1920'},
                {id: 'landscape', label: 'X / Facebook Card', ratio: '1200 × 675'},
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleDownloadCard(item.id)}
                disabled={downloadingFormat !== null}
                className="flex items-center justify-between gap-2 p-3 text-left rounded-xl border border-black/10 bg-[#FCFBF8] hover:border-[#E63E21] hover:bg-white transition-colors disabled:opacity-50"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#111113] truncate">
                    {downloadingFormat === item.id ? 'Rendering...' : item.label}
                  </div>
                  <div className="text-[11px] font-mono text-[#6B6B73]">{item.ratio}</div>
                </div>
                <Download className="w-4 h-4 text-[#E63E21] shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#6B6B73] pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5" />
            Tip: For Instagram Stories, download the Story PNG and add a Link sticker.
          </span>
        </div>
      </div>
    </div>
  );
}
