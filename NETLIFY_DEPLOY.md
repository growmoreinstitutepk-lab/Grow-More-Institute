# Free Netlify Deployment Guide — Al Miftah Academy ERP

## 1. Build Configuration
Netlify settings are pre-configured in `/netlify.toml` and `/public/_redirects`:
- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **SPA routing**: `/* -> /index.html (200)` handles React Router direct links and refreshes.
- **PWA Service Worker**: `/sw.js` is served with `Cache-Control: no-cache, no-store, must-revalidate` so updates activate cleanly.

## 2. Deploy to Netlify (Free Tier)
### Option A: Git-Connected Continuous Deploy
1. Push your repository to GitHub, GitLab, or Bitbucket.
2. Log in to Netlify → **Add new site** → **Import an existing project**.
3. Select the repository — Netlify reads `netlify.toml` automatically (`npm run build`, publish `dist`).
4. (Optional) Add `VITE_FIREBASE_*` environment variables in **Site configuration → Environment variables** if overriding `firebase-applet-config.json`.
5. Click **Deploy site**.

### Option B: Manual Drag & Drop / CLI
1. Run `npm install && npm run build` locally.
2. Upload the generated `dist/` folder in Netlify Drop or run `npx netlify-cli deploy --prod --dir=dist`.

## 3. Post-Deploy Firebase Checklist
1. Copy your Netlify domain (e.g., `al-miftah-academy.netlify.app`).
2. In **Firebase Console → Authentication → Settings → Authorized domains**, add that exact domain.
3. Open your live Netlify URL, sign in as `growmoreinstitute.pk@gmail.com`, configure classes in **Settings → Classes & Sections**, and verify real-time sync.
