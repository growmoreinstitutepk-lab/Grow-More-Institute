# Al Miftah Academy ERP — Production Architecture

## 1. System Overview
Al Miftah Academy ERP is a responsive, installable Progressive Web App (PWA) backed by Firebase Authentication and Cloud Firestore, with two role-scoped portals:

1. **Super Admin / Academy Owner Portal (`academy_owner`)** — Full oversight over Dashboard, Students, Attendance, Fee Management & Cash Desk, Complaints, Teachers, Reports, and Settings.
2. **Teacher Portal (`teacher`)** — Scoped to the teacher's `assignedClassIds` / `assignedSectionIds` and dynamically governed by `settings.teacherPermissions`.

## 2. Core Modules
- **Dashboard (`/dashboard`, `/teacher-portal`)**: Verified Quranic Ayat banner (`IslamicAyatBanner`), 4 quick actions, colorful KPI cards, Recharts visualizations derived strictly from live Firestore data, and empty states when no records exist.
- **Student Management (`/students`, `/students/:id`)**: Persistent **Grid View** and **List View** toggle, search/filter/sort, centered **Add / Edit Student** popup modal (`StudentFormModal`), unique Roll # validation per `(classId, sectionId)`, optional automatic initial billing, and 4-tab student profile + PDF/ID Card export.
- **Attendance Management (`/attendance`)**: Mobile-first tap-friendly status cards (`md:hidden`) and desktop roll-call table (`hidden md:block`), Roll # / Name sorting, Mark All Present/Absent, 4 color-coded statuses, deterministic Firestore document IDs (`${date}_${studentId}`), calendar matrix, and absent contact sheet.
- **Fee Management & Cash Desk (`/finance`, `/cash-desk`)**: Reconciled ledger formula (`Previous Dues + Current Charges - Discounts - Waivers - Payments`) in `src/lib/accounting.ts`, atomic Firestore `runTransaction` payments with `advanceBalance`, Cash / JazzCash / Easypaisa + Transaction Ref, printable & PDF receipts, and reversal controls.
- **Complaints Management (`/complaints`, `/discipline`)**: Categorized student complaints with priority and `Pending` → `In Progress` → `Resolved` tracking.
- **Teacher Management (`/teachers`, `/teachers/:id`, `/my-profile`)**: Faculty directory, class/section assignment, Firebase `teacherInvites` onboarding, and password reset email triggers (zero plaintext passwords in Firestore).
- **Reports Center (`/reports`)**: Student, Attendance, Fee, and Complaint reports with dynamic date ranges, Print, PDF, and CSV export.
- **Settings (`/settings`)**: Academy branding, Classes & Sections CRUD (plus Starter Classes quick setup), Teacher Permissions switches, Academy Notice publishing, PWA install button, JSON export, and safe local pre-cleanup backup/migration tools (`src/lib/demoCleanup.ts`).

## 3. Persistence, PWA & Hosting
- **Firebase**: `src/lib/firebase.ts`, `src/services/firestoreErp.ts`, `src/components/shared/FirebaseProvider.tsx`, and `firestore.rules`.
- **State Store**: Zustand (`src/store/useErpStore.ts`) holding authenticated session and real-time `onSnapshot` synced collections with zero demo seed data (`src/data/defaults.ts`).
- **PWA**: Configured via `vite-plugin-pwa` in `vite.config.ts`, icons in `public/`, `usePWAInstall`, `PWAInstallButton`, and `OnlineStatusBanner`.
- **Netlify**: Ready via `netlify.toml` and `public/_redirects`.
