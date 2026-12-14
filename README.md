# Postscript

An open, zero-login digital guestbook and social pinboard built for X, Facebook, Instagram, Threads, Bluesky, and the web. Anyone visiting your single link can leave messages, upload photos, draw ink sketches, like notes, and export PNG cards—with no login or API key required from visitors.

## Features

- **One Single Address**: Opens directly into the shared guestbook at `/`.
- **Zero-Login Participation**: Visitors only enter a name (and optional `@handle`) to post notes, photos, or hand-drawn sketches.
- **Likes & Multi-Platform Sharing**: Instant like counters, direct sharing to X, Facebook, Threads, Bluesky, LinkedIn, WhatsApp, Telegram, and Reddit, plus PNG card exports for Instagram Feed (`1080x1080`), Instagram/TikTok Stories (`1080x1920`), and X/Facebook (`1200x675`).
- **Persistent Cloud Database**: Backed by Firebase Firestore (Spark free tier) with hardened security rules (`firestore.rules`).

## Deploy 100% Free from GitHub (No Credit Card Required)

1. Push this repository to **GitHub**.
2. Create a free account at **render.com** (no credit card required).
3. Click **New +** -> **Blueprint** (or **Web Service**), connect your GitHub repository, and select the **Free** plan (`render.yaml` is already included).
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
4. Your live public guestbook URL (`https://your-app.onrender.com`) is ready to share on X, Facebook, and Instagram.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
