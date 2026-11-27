import * as React from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, testConnection } from '@/lib/firebase';
import { backupAndStripDemoRecordsFromLocalStorage } from '@/lib/demoCleanup';
import {
  resolveOrBootstrapUser,
  subscribeErpCollections,
  subscribePublicBranding,
} from '@/services/firestoreErp';
import { useErpStore } from '@/store/useErpStore';
import { toast } from 'sonner';

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const setAuthUser = useErpStore((s) => s.setAuthUser);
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

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubscribeCollections) {
        unsubscribeCollections();
        unsubscribeCollections = null;
      }

      if (!fbUser) {
        clearAuthUser(null);
        return;
      }

      try {
        await testConnection();
        const resolved = await resolveOrBootstrapUser(fbUser);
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
        clearAuthUser(msg);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeCollections) {
        unsubscribeCollections();
      }
    };
  }, [
    clearAuthUser,
    hydrateSettingsFromFirestore,
    setAllUsers,
    setAuthUser,
    setCollectionData,
    setDataLoaded,
    setUserRecord,
  ]);

  return <>{children}</>;
}
