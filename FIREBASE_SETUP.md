# Firebase Setup Guide — Al Miftah Academy ERP

## 1. Provisioned Firebase Resources
This app is already connected to Firebase Authentication and Cloud Firestore via `firebase-applet-config.json` (and optionally `VITE_FIREBASE_*` environment variables on Netlify).

- **Bootstrap Academy Owner**: `growmoreinstitute.pk@gmail.com` is automatically provisioned as `academy_owner` on first Google or Email/Password sign-in.
- **Security Rules**: Hardened Firestore Security Rules live in `/firestore.rules` and are validated against `/firebase-blueprint.json`.

## 2. Authentication Providers (Firebase Console)
1. Open **Firebase Console** → **Authentication** → **Sign-in method**.
2. **Google Sign-In**: Enabled by default (`signInWithPopup`).
3. **Email/Password Sign-In**: Enable **Email/Password** in Firebase Console if you want teachers and admins to sign in with email + password in addition to Google Sign-In.

## 3. Authorized Domains (Required for Custom / Netlify Domains)
1. Open **Firebase Console** → **Authentication** → **Settings** → **Authorized domains**.
2. Keep `localhost` for local testing.
3. Click **Add domain** and add your deployed Netlify hostname (for example `your-site-name.netlify.app` or your custom domain).

## 4. Teacher Onboarding & Access Control
1. Sign in as the **Academy Owner** (`growmoreinstitute.pk@gmail.com`).
2. Go to **Teachers** → **Add Teacher**, enter the teacher's login email, assign their classes/sections, and save.
3. No passwords are stored in Firestore. Teachers can sign in directly with **Google Sign-In** using their invited email, or receive a Firebase password reset link from the Teachers page.
