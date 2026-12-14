import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, {recursive: true});
}

const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
};

const EXT_TO_MIME: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
};

async function startServer() {
  const app = express();

  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.post('/api/uploads', (req, res) => {
    try {
      const {dataUrl} = req.body as {dataUrl?: unknown};
      if (typeof dataUrl !== 'string') {
        res.status(400).json({error: 'Invalid upload payload.'});
        return;
      }

      const match = /^data:(image\/(?:webp|png|jpeg|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({error: 'Unsupported image format. Please use PNG, JPG, WebP, or GIF.'});
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const ext = MIME_TO_EXT[mimeType];
      if (!ext) {
        res.status(400).json({error: 'Unsupported image type.'});
        return;
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > 1_500_000) {
        res.status(413).json({error: 'Image must be smaller than 1.5 MB.'});
        return;
      }

      const id = crypto.randomBytes(12).toString('hex');
      const filename = `${id}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, filename);
      fs.writeFileSync(targetPath, buffer);

      res.status(201).json({url: `/api/uploads/${filename}`});
    } catch {
      res.status(500).json({error: 'Failed to save uploaded image.'});
    }
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9]{24}\.(webp|png|jpg|jpeg|gif)$/.test(filename)) {
      res.status(404).json({error: 'Image not found.'});
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({error: 'Image not found.'});
      return;
    }

    const ext = path.extname(filename).slice(1).toLowerCase();
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(filePath);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isDev =
    process.env.APP_ENV === 'development' ||
    process.env.NODE_ENV === 'development' ||
    !fs.existsSync(path.join(distDir, 'index.html'));

  if (!isDev) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Postscript server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
