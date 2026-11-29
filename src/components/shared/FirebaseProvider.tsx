import * as React from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { enableNetwork } from 'firebase/firestore';
import { auth, db, isFirestoreOfflineError, testConnection } from '@/lib/firebase';
import { backupAndStripDemoRecordsFromLocalStorage } from '@/lib/demoCleanup';
import {
  resolveOrBootstrapUser,
  subscribeErpCollections,
  subscribePublicBranding,
} from '@/services/firestoreErp';
import { useErpStore } from '@/store/useErpStore';
import { toast } from 'sonner';

function formatAuthSyncError(err: unknown): string {
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (isFirestoreOfflineError(err)) {
    return 'Could not reach Cloud Firestore. Please check your internet connection or VPN/firewall, then click Retry Connection.';
  }
  try {
    const parsed = JSON.parse(rawMsg) as { error?: string; path?: string };
    if (parsed?.error) {
      if (isFirestoreOfflineError(parsed.error)) {
        return 'Could not reach Cloud Firestore. Please check your internet connection or VPN/firewall, then click Retry Connection.';
      }
      return `Unable to load your account (${parsed.path ?? 'profile'}): ${parsed.error}`;
    }
  } catch {
    // Plain error string
  }
  return rawMsg;
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const setAuthUser = useErpStore((s) => s.setAuthUser);
  const setAuthLoading = useErpStore((s) => s.setAuthLoading);
  const setUserRecord = useErpStore((s) => s.setUserRecord);
  const setAllUsers = useErpStore((s) => s.setAllUsers);
  const clearAuthUser = useErpStore((s) => s.clearAuthUser);
  const hydratePublicBranding = useErpStore((s) => s.hydratePublicBranding);
  const hydrateSettingsFromFirestore = useErpStore((s) => s.hydrateSettingsFromFirestore);
  const setCollectionData = useErpStore((s) => s.setCollectionData);
  const setDataLoaded = useErpStore((s) => s.setDataLoaded);

  // Run Firestore boot connection check + public branding sync + safe legacy demo cleanup
  React.useEffect(() => {
    void testConnection();
    const unsubPublicBranding = subscribePublicBranding((docData) => {
      hydratePublicBranding(docData);
    });
    const result = backupAndStripDemoRecordsFromLocalStorage();
    if (result.backedUp && result.removedDemoCount > 0) {
      toast.info(
        `Cleaned ${result.removedDemoCount} demo records safely (local backup preserved).`
      );
    }
    return () => {
      unsubPublicBranding();
    };
  }, [hydratePublicBranding]);

  React.useEffect(() => {
    let unsubscribeCollections: (() => void) | null = null;
    let disposed = false;

    const cleanupCollections = () => {
      if (unsubscribeCollections) {
        unsubscribeCollections();
        unsubscribeCollections = null;
      }
    };

    const syncUser = async (fbUser: User | null) => {
      cleanupCollections();

      if (!fbUser) {
        clearAuthUser(null);
        return;
      }

      try {
        await enableNetwork(db).catch(() => undefined);
        await testConnection();
        const resolved = await resolveOrBootstrapUser(fbUser);
        if (disposed) return;

        if (!resolved) {
          await signOut(auth).catch(() => undefined);
          clearAuthUser(
            'Your email is not authorized for an active Growmore Academy account yet. Ask the Super Admin to add your teacher email first.'
          );
          return;
        }

        setAuthUser(resolved.session, resolved.userRecord);

        unsubscribeCollections = subscribeErpCollections(resolved.userRecord, {
          onSettings: (docData) => hydrateSettingsFromFirestore(docData),
          onStudents: (students) => setCollectionData({ students }),
          onTeachers: (staff) => setCollectionData({ staff }),
          onUsers: (allUsers) => setAllUsers(allUsers),
          onUserRecordUpdate: (nextUserRecord) => setUserRecord(nextUserRecord),
          onAttendance: (studentAttendance) => setCollectionData({ studentAttendance }),
          onFeeLedger: (feeLedger) => setCollectionData({ feeLedger }),
          onComplaints: (disciplineRecords) => setCollectionData({ disciplineRecords }),
          onNotices: (notices) => setCollectionData({ notices }),
          onAuditLogs: (auditLogs) => setCollectionData({ auditLogs }),
          onReady: () => setDataLoaded(true),
        });
      } catch (err: unknown) {
        if (disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === 'ACCOUNT_INACTIVE') {
          await signOut(auth).catch(() => undefined);
          clearAuthUser('This account has been deactivated by the Super Admin.');
          return;
        }
        if (msg === 'EMAIL_NOT_VERIFIED') {
          await signOut(auth).catch(() => undefined);
          clearAuthUser(
            'Please verify your email address or sign in with Google to access Growmore Academy.'
          );
          return;
        }
        clearAuthUser(formatAuthSyncError(err));
      }
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      void syncUser(fbUser);
    });

    const handleRetrySync = () => {
      if (auth.currentUser) {
        setAuthLoading();
        void syncUser(auth.currentUser);
      }
    };

    const handleBrowserOnline = () => {
      if (auth.currentUser && !useErpStore.getState().isAuthenticated) {
        setAuthLoading();
        void syncUser(auth.currentUser);
      } else {
        void enableNetwork(db).catch(() => undefined);
      }
    };

    window.addEventListener('growmore:retry-sync', handleRetrySync);
    window.addEventListener('online', handleBrowserOnline);

    return () => {
      disposed = true;
      window.removeEventListener('growmore:retry-sync', handleRetrySync);
      window.removeEventListener('online', handleBrowserOnline);
      unsubscribeAuth();
      cleanupCollections();
    };
  }, [
    clearAuthUser,
    hydrateSettingsFromFirestore,
    setAllUsers,
    setAuthLoading,
    setAuthUser,
    setCollectionData,
    setDataLoaded,
    setUserRecord,
  ]);

  return <>{children}</>;
}
