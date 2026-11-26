# Al Miftah Academy ERP — Production Feature Checklist

- [x] **Zero Demo Data**: All seeded students, teachers, attendance, fee ledger, complaints, notices, and hardcoded demo dates removed; clean `0`-record empty states across every view.
- [x] **Safe Local Cleanup & Backup**: Legacy `localStorage` (`al_miftah_erp_v2`) backed up before stripping identifiable demo records while preserving any user-created custom records.
- [x] **Firebase Auth & RBAC**: Google Sign-In, Email/Password login, Password Reset email, bootstrap `academy_owner` (`growmoreinstitute.pk@gmail.com`), and `teacherInvites` email linking.
- [x] **Real-Time Cloud Firestore + Security Rules**: Live `onSnapshot` listeners, atomic `runTransaction` fee payments, deterministic attendance IDs, and deployed `firestore.rules`.
- [x] **Centered Add / Edit Student Modal**: Popup `Dialog` modal accessible from sidebar, dashboard, Teacher Portal, Students Directory, and Student Profile.
- [x] **Responsive & Mobile-First Attendance**: Zero horizontal overflow across viewports; tap-friendly mobile attendance cards + desktop table.
- [x] **Installable PWA**: `vite-plugin-pwa`, Web App Manifest, PNG/SVG icons, `PWAInstallButton`, and `OnlineStatusBanner`.
- [x] **Free Netlify Hosting Ready**: `netlify.toml`, `public/_redirects`, `.env.example`, `FIREBASE_SETUP.md`, and `NETLIFY_DEPLOY.md`.
