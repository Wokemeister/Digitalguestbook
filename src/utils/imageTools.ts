import supabaseConfig from '../../supabase-config.json';
import type {GuestEntry, Wall} from '../types.ts';

export type SocialCardFormat = 'landscape' | 'square' | 'story';

const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
};

export function resolveAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/')) {
    const base = import.meta.env.BASE_URL || '/';
    return `${base.endsWith('/') ? base : `${base}/`}${url.slice(1)}`;
  }
  return url;
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = src;
  });
}

function randomFilename(ext: string): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${Date.now()}-${hex}.${ext}`;
}

export async function uploadDataUrl(dataUrl: string): Promise<string> {
  const match = /^data:(image\/(?:webp|png|jpeg|gif));base64,/.exec(dataUrl);
  if (!match) {
    throw new Error('Unsupported image format. Please use PNG, JPG, WebP, or GIF.');
  }

  const mimeType = match[1];
  const ext = MIME_TO_EXT[mimeType] || 'webp';

  if (supabaseConfig.url && supabaseConfig.publishableKey && supabaseConfig.bucket) {
    const blobRes = await fetch(dataUrl);
    const blob = await blobRes.blob();
    if (blob.size === 0 || blob.size > 4_000_000) {
      throw new Error('Image must be smaller than 4 MB.');
    }

    const filename = randomFilename(ext);
    const baseUrl = supabaseConfig.url.replace(/\/$/, '');
    const uploadEndpoint = `${baseUrl}/storage/v1/object/${supabaseConfig.bucket}/${filename}`;

    const headers: Record<string, string> = {
      apikey: supabaseConfig.publishableKey,
      'Content-Type': mimeType,
      'x-upsert': 'false',
    };
    if (supabaseConfig.publishableKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseConfig.publishableKey}`;
    }

    const response = await fetch(uploadEndpoint, {
      method: 'POST',
      headers,
      body: blob,
    });

    if (!response.ok) {
      let detail = 'Could not upload image to storage.';
      try {
        const errBody = (await response.json()) as {message?: string; error?: string};
        if (errBody.message) detail = errBody.message;
        else if (errBody.error) detail = errBody.error;
      } catch {
        // ignore json parse error
      }
      throw new Error(detail);
    }

    return `${baseUrl}/storage/v1/object/public/${supabaseConfig.bucket}/${filename}`;
  }

  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({dataUrl}),
  });

  if (!response.ok) {
    if (response.status === 404 || response.status === 405) {
      throw new Error(
        'Direct file upload needs the Node server (e.g. Render). On GitHub Pages, use the URL button to attach an https:// image link.',
      );
    }
    let message = 'Image upload failed.';
    try {
      const data = (await response.json()) as {error?: string};
      if (data.error) message = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  const data = (await response.json()) as {url: string};
  return data.url;
}

export async function compressAndUploadImage(file: File): Promise<string> {
  if (file.type === 'image/gif' && file.size <= 1_400_000) {
    const rawDataUrl = await readFileAsDataUrl(file);
    return uploadDataUrl(rawDataUrl);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const maxDimension = 1280;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let compressed = canvas.toDataURL('image/webp', 0.84);
  if (!compressed.startsWith('data:image/webp')) {
    compressed = canvas.toDataURL('image/jpeg', 0.86);
  }

  return uploadDataUrl(compressed);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export async function renderSocialCardBlob(
  entry: GuestEntry | null,
  wall: Wall,
  format: SocialCardFormat,
  stats?: {notesCount: number; likesCount: number},
): Promise<Blob> {
  const dimensions =
    format === 'story'
      ? {width: 1080, height: 1920}
      : format === 'square'
        ? {width: 1080, height: 1080}
        : {width: 1200, height: 675};

  const {width, height} = dimensions;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas export is not supported.');
  }

  // Warm archival paper background
  ctx.fillStyle = '#F7F6F2';
  ctx.fillRect(0, 0, width, height);

  const pad = format === 'story' ? 64 : 48;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = 'rgba(17, 17, 19, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pad, pad, cardW, cardH, 28);
  ctx.fill();
  ctx.stroke();

  const innerX = pad + 56;
  const innerRight = width - pad - 56;
  const innerW = innerRight - innerX;

  // Header brand + guestbook label
  ctx.fillStyle = '#E63E21';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('POSTSCRIPT', innerX, pad + 68);

  ctx.fillStyle = '#6B6B73';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(wall.title.slice(0, 38), innerX + 160, pad + 68);

  ctx.strokeStyle = 'rgba(17, 17, 19, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, pad + 96);
  ctx.lineTo(innerRight, pad + 96);
  ctx.stroke();

  if (entry) {
    const hasImage = Boolean(entry.imageUrl);
    let loadedImg: HTMLImageElement | null = null;
    if (hasImage) {
      try {
        loadedImg = await loadImage(resolveAssetUrl(entry.imageUrl));
      } catch {
        loadedImg = null;
      }
    }

    if (format === 'landscape') {
      const textMaxWidth = loadedImg ? 600 : innerW;
      ctx.fillStyle = '#111113';
      ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
      const lines = wrapLines(ctx, entry.message, textMaxWidth).slice(0, 7);
      let y = pad + 162;
      for (const line of lines) {
        ctx.fillText(line, innerX, y);
        y += 46;
      }

      if (loadedImg) {
        const boxW = 332;
        const boxH = 332;
        const boxX = innerRight - boxW;
        const boxY = pad + 124;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 18);
        ctx.clip();
        const scale = Math.max(boxW / loadedImg.width, boxH / loadedImg.height);
        ctx.drawImage(
          loadedImg,
          boxX + (boxW - loadedImg.width * scale) / 2,
          boxY + (boxH - loadedImg.height * scale) / 2,
          loadedImg.width * scale,
          loadedImg.height * scale,
        );
        ctx.restore();
      }
    } else {
      // Square (Instagram Feed) or Story (Instagram / TikTok Vertical)
      let currentY = pad + 148;
      if (loadedImg) {
        const boxW = innerW;
        const boxH = format === 'story' ? 760 : 410;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(innerX, currentY, boxW, boxH, 20);
        ctx.clip();
        const scale = Math.max(boxW / loadedImg.width, boxH / loadedImg.height);
        ctx.drawImage(
          loadedImg,
          innerX + (boxW - loadedImg.width * scale) / 2,
          currentY + (boxH - loadedImg.height * scale) / 2,
          loadedImg.width * scale,
          loadedImg.height * scale,
        );
        ctx.restore();
        currentY += boxH + 56;
      } else {
        currentY += format === 'story' ? 180 : 60;
      }

      ctx.fillStyle = '#111113';
      const fontSize = format === 'story' ? 42 : loadedImg ? 32 : 42;
      const lineHeight = Math.round(fontSize * 1.42);
      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const maxLines = loadedImg ? (format === 'story' ? 10 : 5) : 9;
      const lines = wrapLines(ctx, entry.message, innerW).slice(0, maxLines);
      for (const line of lines) {
        ctx.fillText(line, innerX, currentY);
        currentY += lineHeight;
      }
    }

    const dateLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(entry.createdAtMs || Date.now()));

    ctx.fillStyle = '#111113';
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(entry.authorName, innerX, height - pad - 64);

    const handlePart = entry.authorHandle ? `${entry.authorHandle} · ` : '';
    ctx.fillStyle = '#6B6B73';
    ctx.font = '400 18px "JetBrains Mono", monospace';
    ctx.fillText(
      `${handlePart}${dateLabel} · ${entry.likesCount} likes`,
      innerX,
      height - pad - 32,
    );
  } else {
    // Guestbook Invite Card (for Instagram Stories / Feed / X / Facebook)
    const headlineSize = format === 'story' ? 68 : format === 'square' ? 56 : 52;
    ctx.fillStyle = '#111113';
    ctx.font = `700 ${headlineSize}px "Bricolage Grotesque", system-ui, sans-serif`;
    const titleLines = wrapLines(ctx, 'Leave your mark on my guestbook.', innerW);
    let y = format === 'story' ? pad + 420 : format === 'square' ? pad + 290 : pad + 220;
    for (const line of titleLines) {
      ctx.fillText(line, innerX, y);
      y += Math.round(headlineSize * 1.15);
    }

    y += 28;
    ctx.fillStyle = '#5A5A62';
    const bodySize = format === 'story' ? 32 : 26;
    ctx.font = `400 ${bodySize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const subLines = wrapLines(
      ctx,
      'Drop a note, photo, or ink sketch. Open to everyone — no login or account required.',
      innerW,
    );
    for (const line of subLines) {
      ctx.fillText(line, innerX, y);
      y += Math.round(bodySize * 1.48);
    }

    ctx.fillStyle = '#E63E21';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    const summaryText = stats
      ? `${stats.notesCount} notes · ${stats.likesCount} likes`
      : 'Open Digital Guestbook';
    ctx.fillText(summaryText, innerX, height - pad - 72);

    ctx.fillStyle = '#6B6B73';
    ctx.font = '400 18px "JetBrains Mono", monospace';
    const wallSuffix = wall.slug !== 'postscript' ? `?wall=${wall.slug}` : '';
    const displayUrl = `${window.location.host}${window.location.pathname}${wallSuffix}`;
    ctx.fillText(displayUrl.slice(0, 62), innerX, height - pad - 38);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate PNG image.'));
    }, 'image/png');
  });
}

export async function exportSocialCardPng(
  entry: GuestEntry | null,
  wall: Wall,
  format: SocialCardFormat = 'landscape',
  stats?: {notesCount: number; likesCount: number},
): Promise<void> {
  const blob = await renderSocialCardBlob(entry, wall, format, stats);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const suffix = entry ? entry.id.slice(0, 6) : 'guestbook';
  link.download = `postscript-${format}-${suffix}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
