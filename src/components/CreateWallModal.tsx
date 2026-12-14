import React, {useEffect, useState} from 'react';
import {X} from 'lucide-react';
import {
  HANDLE_MAX,
  HOST_NAME_MAX,
  SLUG_MAX,
  WALL_PROMPT_MAX,
  WALL_TITLE_MAX,
  type Wall,
} from '../types.ts';
import {createWall, normalizeSlug} from '../services/guestbook.ts';

interface CreateWallModalProps {
  open: boolean;
  initialSlug?: string;
  onClose: () => void;
  onCreated: (wall: Wall) => void;
}

export function CreateWallModal({
  open,
  initialSlug = '',
  onClose,
  onCreated,
}: CreateWallModalProps) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState(initialSlug);
  const [slugEdited, setSlugEdited] = useState(Boolean(initialSlug));
  const [hostName, setHostName] = useState('');
  const [hostHandle, setHostHandle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialSlug) {
      const clean = normalizeSlug(initialSlug);
      setSlug(clean);
      setSlugEdited(true);
    }
  }, [open, initialSlug]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (!slugEdited) {
      setSlug(normalizeSlug(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const wall = await createWall({
        slug,
        title,
        prompt:
          prompt.trim() ||
          'Leave a note, upload a photo, or leave a link below. No login required.',
        hostName,
        hostHandle,
        theme: 'studio',
      });
      onCreated(wall);
      setTitle('');
      setSlug('');
      setSlugEdited(false);
      setHostName('');
      setHostHandle('');
      setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your guestbook.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewSlug = normalizeSlug(slug) || 'your-name';
  const baseUrl = `${window.location.origin}${window.location.pathname}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-wall-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#0C121E] text-zinc-100 rounded-2xl border border-white/14 p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="create-wall-title"
              className="font-display text-2xl font-semibold tracking-tight text-white"
            >
              Create your own guestbook
            </h2>
            <p className="text-sm text-zinc-300">
              No login or key needed. Pick a link name and share it on X, Facebook, or Instagram.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="wall-title" className="block text-sm font-medium text-zinc-200">
              Guestbook title
            </label>
            <input
              id="wall-title"
              type="text"
              required
              maxLength={WALL_TITLE_MAX}
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Alex's Guestbook"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-white/15 bg-[#070B13] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#E63E21]/40 focus:border-[#E63E21]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="wall-slug" className="block text-sm font-medium text-zinc-200">
              Your personal link
            </label>
            <div className="flex items-center rounded-xl border border-white/15 bg-[#070B13] px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-[#E63E21]/40 focus-within:border-[#E63E21]">
              <span className="text-xs font-mono text-zinc-400 mr-1 select-none">?wall=</span>
              <input
                id="wall-slug"
                type="text"
                required
                maxLength={SLUG_MAX}
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(normalizeSlug(e.target.value));
                }}
                placeholder="alex"
                className="w-full text-sm font-mono bg-transparent text-white placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <p className="text-xs font-mono text-zinc-400 truncate">
              {baseUrl}?wall={previewSlug}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="host-name" className="block text-sm font-medium text-zinc-200">
                Your name
              </label>
              <input
                id="host-name"
                type="text"
                required
                maxLength={HOST_NAME_MAX}
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Alex"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-white/15 bg-[#070B13] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#E63E21]/40 focus:border-[#E63E21]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="host-handle" className="block text-sm font-medium text-zinc-200">
                Social handle (optional)
              </label>
              <input
                id="host-handle"
                type="text"
                maxLength={HANDLE_MAX}
                value={hostHandle}
                onChange={(e) => setHostHandle(e.target.value)}
                placeholder="@alex"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-white/15 bg-[#070B13] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#E63E21]/40 focus:border-[#E63E21]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="wall-prompt" className="block text-sm font-medium text-zinc-200">
              Welcome message (optional)
            </label>
            <textarea
              id="wall-prompt"
              rows={2}
              maxLength={WALL_PROMPT_MAX}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Say hello, drop a photo, or leave a link!"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-white/15 bg-[#070B13] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#E63E21]/40 focus:border-[#E63E21] resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-[#FF6B52] font-medium" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold bg-[#E63E21] text-white rounded-xl hover:bg-[#cf3419] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Creating...' : 'Create My Guestbook'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
