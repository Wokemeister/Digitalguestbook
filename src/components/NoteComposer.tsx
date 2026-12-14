import React, {useRef, useState} from 'react';
import {ImagePlus, Link2, PenTool, Send, X} from 'lucide-react';
import {
  AUTHOR_NAME_MAX,
  HANDLE_MAX,
  MESSAGE_MAX,
  type CardTone,
  type CreateEntryInput,
} from '../types.ts';
import {compressAndUploadImage, uploadDataUrl} from '../utils/imageTools.ts';
import {SketchPad} from './SketchPad.tsx';

interface NoteComposerProps {
  wallTitle: string;
  isStudioTheme: boolean;
  onSubmitNote: (input: CreateEntryInput) => Promise<void>;
}

const TONE_SWATCHES: {id: CardTone; label: string; hex: string}[] = [
  {id: 'paper', label: 'Paper', hex: '#FFFFFF'},
  {id: 'cream', label: 'Cream', hex: '#FBF8F1'},
  {id: 'mist', label: 'Mist', hex: '#F3F5F8'},
  {id: 'blush', label: 'Blush', hex: '#FAF3F2'},
  {id: 'sage', label: 'Sage', hex: '#F3F7F3'},
];

export function NoteComposer({
  wallTitle,
  isStudioTheme,
  onSubmitNote,
}: NoteComposerProps) {
  const [authorName, setAuthorName] = useState('');
  const [authorHandle, setAuthorHandle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [cardTone, setCardTone] = useState<CardTone>('paper');
  const [showSketchPad, setShowSketchPad] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingMedia(true);
    try {
      const uploadedUrl = await compressAndUploadImage(file);
      setImageUrl(uploadedUrl);
      setShowSketchPad(false);
      setShowLinkInput(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Tip: on static hosts, use Image URL instead.)`
          : 'Could not upload image.',
      );
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAttachSketch = async (dataUrl: string) => {
    setError(null);
    setUploadingMedia(true);
    try {
      const uploadedUrl = await uploadDataUrl(dataUrl);
      setImageUrl(uploadedUrl);
      setShowSketchPad(false);
      setShowLinkInput(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Tip: on static hosts, use URL instead.)`
          : 'Could not save sketch.',
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleAttachLink = () => {
    const trimmed = linkDraft.trim();
    if (!trimmed.startsWith('https://')) {
      setError('Image link must start with https://');
      return;
    }
    setError(null);
    setImageUrl(trimmed);
    setLinkDraft('');
    setShowLinkInput(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmitNote({
        authorName,
        authorHandle,
        message,
        imageUrl,
        cardTone,
      });
      setMessage('');
      setImageUrl('');
      setShowSketchPad(false);
      setSuccessNote(true);
      setTimeout(() => setSuccessNote(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish your note.');
    } finally {
      setSubmitting(false);
    }
  };

  const surfaceClasses = isStudioTheme
    ? 'bg-[#0C121E]/85 backdrop-blur-md border-white/14 text-zinc-100'
    : 'bg-white border-black/10 text-[#111113]';

  const inputClasses = isStudioTheme
    ? 'bg-[#070B13]/90 border-white/15 text-zinc-100 placeholder:text-zinc-400'
    : 'bg-[#FCFBF8] border-black/12 text-[#111113] placeholder:text-[#8E8E96]';

  return (
    <form
      id="sign-guestbook"
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-2xl border p-6 space-y-4 h-full flex flex-col justify-between ${surfaceClasses}`}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold tracking-tight">
            Sign {wallTitle}
          </h2>
          <span
            className={`text-xs font-mono tabular-nums ${
              isStudioTheme ? 'text-zinc-400' : 'text-[#6B6B73]'
            }`}
          >
            {message.length}/{MESSAGE_MAX}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="guest-name" className="sr-only">
              Your name
            </label>
            <input
              id="guest-name"
              type="text"
              required
              maxLength={AUTHOR_NAME_MAX}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name"
              className={`w-full px-3.5 py-2.5 text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#E63E21]/30 focus:border-[#E63E21] ${inputClasses}`}
            />
          </div>

          <div>
            <label htmlFor="guest-handle" className="sr-only">
              X handle (optional)
            </label>
            <input
              id="guest-handle"
              type="text"
              maxLength={HANDLE_MAX}
              value={authorHandle}
              onChange={(e) => setAuthorHandle(e.target.value)}
              placeholder="@handle (optional)"
              className={`w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#E63E21]/30 focus:border-[#E63E21] ${inputClasses}`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="guest-message" className="sr-only">
            Guestbook message
          </label>
          <textarea
            id="guest-message"
            required
            rows={4}
            maxLength={MESSAGE_MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Leave a message, memory, shout-out, or link..."
            className={`w-full px-3.5 py-3 text-sm leading-relaxed rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#E63E21]/30 focus:border-[#E63E21] resize-none ${inputClasses}`}
          />
        </div>

        {showSketchPad && (
          <SketchPad
            busy={uploadingMedia}
            onAttach={handleAttachSketch}
            onCancel={() => setShowSketchPad(false)}
          />
        )}

        {showLinkInput && (
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={linkDraft}
              onChange={(e) => setLinkDraft(e.target.value)}
              placeholder="https://... image link"
              className={`flex-1 px-3 py-2 text-xs font-mono rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#E63E21]/30 ${inputClasses}`}
            />
            <button
              type="button"
              onClick={handleAttachLink}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isStudioTheme
                  ? 'bg-white text-[#111113] hover:bg-zinc-200'
                  : 'bg-[#111113] text-white hover:bg-[#27272B]'
              }`}
            >
              Attach
            </button>
          </div>
        )}

        {imageUrl && (
          <div className="relative rounded-xl overflow-hidden border border-black/10 bg-black/5">
            <img
              src={imageUrl}
              alt="Attached guestbook preview"
              referrerPolicy="no-referrer"
              className="w-full max-h-48 object-cover"
            />
            <button
              type="button"
              onClick={() => setImageUrl('')}
              aria-label="Remove attached image"
              className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white hover:bg-black transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-1">
        {error && (
          <p className="text-xs font-medium text-[#E63E21]" role="alert">
            {error}
          </p>
        )}
        {successNote && (
          <p className="text-xs font-medium text-emerald-600" role="status">
            Pinned to the guestbook.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingMedia || submitting}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isStudioTheme
                  ? 'border-white/12 text-zinc-200 hover:bg-white/[0.06]'
                  : 'border-black/12 text-[#111113] hover:bg-black/[0.04]'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{uploadingMedia ? 'Uploading...' : 'Photo'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSketchPad((prev) => !prev);
                setShowLinkInput(false);
              }}
              disabled={uploadingMedia || submitting}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showSketchPad
                  ? 'border-[#E63E21] text-[#E63E21] bg-[#E63E21]/10'
                  : isStudioTheme
                    ? 'border-white/12 text-zinc-200 hover:bg-white/[0.06]'
                    : 'border-black/12 text-[#111113] hover:bg-black/[0.04]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Sketch</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowLinkInput((prev) => !prev);
                setShowSketchPad(false);
              }}
              disabled={uploadingMedia || submitting}
              title="Attach image by https:// URL"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showLinkInput
                  ? 'border-[#E63E21] text-[#E63E21] bg-[#E63E21]/10'
                  : isStudioTheme
                    ? 'border-white/12 text-zinc-200 hover:bg-white/[0.06]'
                    : 'border-black/12 text-[#111113] hover:bg-black/[0.04]'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>URL</span>
            </button>

            <div className="hidden sm:flex items-center gap-1 pl-2" title="Card finish">
              {TONE_SWATCHES.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => setCardTone(tone.id)}
                  aria-label={`${tone.label} card finish`}
                  className={`w-5 h-5 rounded-md border transition-transform ${
                    cardTone === tone.id
                      ? 'border-[#E63E21] scale-110 ring-2 ring-[#E63E21]/30'
                      : 'border-black/15 hover:scale-105'
                  }`}
                  style={{backgroundColor: tone.hex}}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingMedia}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#E63E21] text-white rounded-xl hover:bg-[#cf3419] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Pinning...' : 'Pin Note'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
