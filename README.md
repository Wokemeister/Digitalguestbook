# Postscript

An open, zero-login digital guestbook and social pinboard built for X, Facebook, Instagram, Threads, Bluesky, and the web. Anyone visiting your single link can leave messages, attach images, draw ink sketches, like notes, and export PNG cards—with no login or API key required from visitors.

## Deploy 100% Free Directly on GitHub Pages

Do **not** point GitHub Pages to the raw source branch (`Deploy from a branch`), because the browser cannot run uncompiled `.tsx` files directly. Instead, use the included GitHub Actions workflow (`.github/workflows/pages.yml`):

1. Make sure all files (`package.json`, `index.html`, `src/`, `.github/`) are at the **root** of your GitHub repository (not inside an extra subfolder).
2. In your GitHub repo, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push a commit (or click **Actions → Deploy Postscript to GitHub Pages → Run workflow**). GitHub will build `dist/` and publish your live site automatically.

## Deploy Full-Stack Free on Render (Enables Direct Photo/Sketch File Uploads)

1. Push this repository to **GitHub**.
2. Create a free account at **render.com** (no credit card required).
3. Click **New + → Blueprint**, connect your GitHub repository, and select the **Free** plan (`render.yaml` is already included).

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
